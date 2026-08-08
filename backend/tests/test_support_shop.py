"""Public API tests for Support & Help, Shop CRUD/filtering, and core endpoint regressions."""

import os
import uuid
from datetime import datetime, timezone

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient


frontend_env = dotenv_values("/app/frontend/.env")
backend_env = dotenv_values("/app/backend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL is missing")
BASE_URL = base_url.rstrip("/")


@pytest.fixture(scope="session")
def api_client():
    session = requests.Session()
    session.headers.update({"Accept": "application/json", "Content-Type": "application/json"})
    yield session
    session.close()


@pytest.fixture(scope="session")
def mongo_db():
    mongo_url = os.environ.get("MONGO_URL") or backend_env.get("MONGO_URL")
    db_name = os.environ.get("DB_NAME") or backend_env.get("DB_NAME")
    if not mongo_url or not db_name:
        pytest.fail("MONGO_URL/DB_NAME unavailable; isolated Support fixtures cannot be created")
    client = MongoClient(mongo_url)
    yield client[db_name]
    client.close()


def api(api_client, method, path, **kwargs):
    return api_client.request(method, f"{BASE_URL}/api{path}", timeout=30, **kwargs)


def assert_iso(value):
    assert isinstance(value, str) and value
    datetime.fromisoformat(value.replace("Z", "+00:00"))


@pytest.fixture
def isolated_ticket(mongo_db):
    unique = uuid.uuid4().hex[:10]
    ticket_id = f"TEST_TICKET_{unique}"
    external_id = f"TK-TEST-{unique}"
    created = "2026-06-10T08:00:00+00:00"
    ticket = {
        "id": ticket_id,
        "ticket_id": external_id,
        "audience": "user",
        "sender_id": f"TEST_USER_{unique}",
        "sender_name": f"TEST Support User {unique}",
        "sender_phone": f"+91TEST{unique}",
        "sender_photo": "",
        "description": "TEST isolated support issue",
        "status": "Open",
        "created_at": created,
        "last_message_at": created,
    }
    messages = [
        {
            "id": f"TEST_MSG_LATE_{unique}",
            "ticket_id": ticket_id,
            "author": "sender",
            "author_name": ticket["sender_name"],
            "text": "TEST later message",
            "at": "2026-06-10T09:00:00+00:00",
        },
        {
            "id": f"TEST_MSG_EARLY_{unique}",
            "ticket_id": ticket_id,
            "author": "sender",
            "author_name": ticket["sender_name"],
            "text": "TEST initial message",
            "at": created,
        },
    ]
    mongo_db.support_tickets.insert_one(ticket)
    mongo_db.ticket_messages.insert_many(messages)
    yield ticket
    mongo_db.ticket_messages.delete_many({"ticket_id": ticket_id})
    mongo_db.support_tickets.delete_one({"id": ticket_id})


# Support audience isolation, filters, pagination, detail ordering, reply, and close lifecycle.
class TestSupportTickets:
    def test_audience_lists_are_disjoint_and_pagination_contract(self, api_client):
        user_response = api(api_client, "GET", "/support/tickets", params={"audience": "user", "page": 1, "page_size": 5})
        guruji_response = api(api_client, "GET", "/support/tickets", params={"audience": "guruji", "page": 1, "page_size": 5})
        assert user_response.status_code == guruji_response.status_code == 200
        users, gurujis = user_response.json(), guruji_response.json()
        for data, audience in ((users, "user"), (gurujis, "guruji")):
            assert data["page"] == 1 and data["page_size"] == 5
            assert data["total"] >= len(data["items"]) > 0
            assert len(data["items"]) <= 5
            assert all(row["audience"] == audience and "_id" not in row for row in data["items"])
        assert {row["id"] for row in users["items"]}.isdisjoint({row["id"] for row in gurujis["items"]})

    @pytest.mark.parametrize("field", ["sender_name", "sender_phone", "ticket_id"])
    def test_search_by_supported_fields(self, api_client, field):
        source = api(api_client, "GET", "/support/tickets", params={"audience": "user", "page_size": 200}).json()["items"][0]
        term = source[field]
        response = api(api_client, "GET", "/support/tickets", params={"audience": "user", "search": term, "page_size": 200})
        assert response.status_code == 200
        data = response.json()
        assert data["items"] and any(row["id"] == source["id"] for row in data["items"])
        assert all(term.lower() in " ".join([row["sender_name"], row["sender_phone"], row["ticket_id"]]).lower() for row in data["items"])

    @pytest.mark.parametrize("term", ["+91", "(", "["])
    def test_support_search_escapes_regex_metacharacters(self, api_client, term):
        response = api(
            api_client,
            "GET",
            "/support/tickets",
            params={"audience": "user", "search": term, "page_size": 1000},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["page"] == 1 and data["page_size"] == 1000
        assert data["total"] == len(data["items"])
        if term == "+91":
            assert data["items"], "Seeded +91 phone search should return matching support tickets"
            assert all("+91" in row["sender_phone"] for row in data["items"])

    def test_status_and_inclusive_date_filters(self, api_client):
        source = api(api_client, "GET", "/support/tickets", params={"audience": "guruji", "page_size": 200}).json()["items"][0]
        day = source["created_at"][:10]
        response = api(
            api_client,
            "GET",
            "/support/tickets",
            params={"audience": "guruji", "status": source["status"], "start_date": day, "end_date": day, "page_size": 200},
        )
        assert response.status_code == 200
        rows = response.json()["items"]
        assert rows and source["id"] in {row["id"] for row in rows}
        assert all(row["audience"] == "guruji" and row["status"] == source["status"] and row["created_at"][:10] == day for row in rows)

    def test_detail_messages_are_chronological(self, api_client, isolated_ticket):
        response = api(api_client, "GET", f"/support/tickets/{isolated_ticket['id']}")
        assert response.status_code == 200
        data = response.json()
        assert data["ticket"]["id"] == isolated_ticket["id"]
        assert [m["text"] for m in data["messages"]] == ["TEST initial message", "TEST later message"]
        assert [m["at"] for m in data["messages"]] == sorted(m["at"] for m in data["messages"])
        assert all("_id" not in m for m in data["messages"])

    def test_reply_transitions_open_to_in_progress_then_close_blocks_reply(self, api_client, isolated_ticket):
        text = "TEST admin lifecycle reply"
        reply = api(api_client, "POST", f"/support/tickets/{isolated_ticket['id']}/reply", json={"text": text, "admin_name": "TEST Admin"})
        assert reply.status_code == 200
        message = reply.json()
        assert message["text"] == text and message["author"] == "admin" and message["author_name"] == "TEST Admin"
        assert_iso(message["at"])

        detail = api(api_client, "GET", f"/support/tickets/{isolated_ticket['id']}").json()
        assert detail["ticket"]["status"] == "In Progress"
        assert detail["messages"][-1]["id"] == message["id"]

        close = api(api_client, "PATCH", f"/support/tickets/{isolated_ticket['id']}/status", json={"status": "Closed"})
        assert close.status_code == 200 and close.json() == {"ok": True, "status": "Closed"}
        closed = api(api_client, "GET", f"/support/tickets/{isolated_ticket['id']}").json()["ticket"]
        assert closed["status"] == "Closed"
        assert_iso(closed["closed_at"])

        blocked = api(api_client, "POST", f"/support/tickets/{isolated_ticket['id']}/reply", json={"text": "TEST must be rejected"})
        assert blocked.status_code == 409
        assert "closed" in blocked.json()["detail"].lower()


# Shop categories seed contract, CRUD, duplicate guard, and in-use deletion guard.
class TestShopCategories:
    def test_seeded_categories_have_counts(self, api_client):
        response = api(api_client, "GET", "/shop/categories")
        assert response.status_code == 200
        data = response.json()
        seeded = {"Malas & Rosaries", "Yantras & Idols", "Books & Guides", "Puja Essentials", "Gemstones", "Apparel"}
        assert seeded <= {row["name"] for row in data["items"]}
        assert data["total"] == len(data["items"])
        assert all(isinstance(row["product_count"], int) and row["product_count"] >= 0 and "_id" not in row for row in data["items"])

    def test_create_duplicate_and_delete_category(self, api_client):
        name = f"TEST_Category_{uuid.uuid4().hex[:8]}"
        created_id = None
        try:
            created = api(api_client, "POST", "/shop/categories", json={"name": name, "description": "TEST category"})
            assert created.status_code == 200
            doc = created.json(); created_id = doc["id"]
            assert doc["name"] == name and doc["description"] == "TEST category" and "_id" not in doc
            listed = api(api_client, "GET", "/shop/categories").json()["items"]
            assert any(row["id"] == created_id and row["product_count"] == 0 for row in listed)
            duplicate = api(api_client, "POST", "/shop/categories", json={"name": name})
            assert duplicate.status_code == 409
            deleted = api(api_client, "DELETE", f"/shop/categories/{created_id}")
            assert deleted.status_code == 200 and deleted.json() == {"ok": True}
            created_id = None
        finally:
            if created_id:
                api(api_client, "DELETE", f"/shop/categories/{created_id}")

    def test_category_delete_is_blocked_while_product_references_it(self, api_client):
        name = f"TEST_Guarded_{uuid.uuid4().hex[:8]}"
        category_id = product_id = None
        try:
            category = api(api_client, "POST", "/shop/categories", json={"name": name}).json()
            category_id = category["id"]
            product = api(api_client, "POST", "/shop/products", json={"name": "TEST guarded product", "images": [], "price": 1, "sizes": [], "category": name, "active": True})
            assert product.status_code == 200
            product_id = product.json()["id"]
            blocked = api(api_client, "DELETE", f"/shop/categories/{category_id}")
            assert blocked.status_code == 409 and "product" in blocked.json()["detail"].lower()
        finally:
            if product_id:
                api(api_client, "DELETE", f"/shop/products/{product_id}")
            if category_id:
                api(api_client, "DELETE", f"/shop/categories/{category_id}")


# Product list filters and full create-update-read-delete persistence lifecycle.
class TestShopProducts:
    def test_search_category_date_and_pagination_filters(self, api_client):
        all_response = api(api_client, "GET", "/shop/products", params={"page": 1, "page_size": 5})
        assert all_response.status_code == 200
        all_data = all_response.json()
        assert all_data["page"] == 1 and all_data["page_size"] == 5 and len(all_data["items"]) == 5
        source = all_data["items"][0]
        day = source["created_at"][:10]
        filtered = api(api_client, "GET", "/shop/products", params={"search": source["name"], "category": source["category"], "start_date": day, "end_date": day, "page_size": 200})
        assert filtered.status_code == 200
        rows = filtered.json()["items"]
        assert rows and source["id"] in {row["id"] for row in rows}
        assert all(source["name"].lower() in row["name"].lower() and row["category"] == source["category"] and row["created_at"][:10] == day for row in rows)

    def test_crud_persistence_and_unknown_category_validation(self, api_client):
        category = api(api_client, "GET", "/shop/categories").json()["items"][0]["name"]
        product_id = None
        payload = {"name": f"TEST Product {uuid.uuid4().hex[:8]}", "images": ["https://example.test/test.jpg"], "price": 123.5, "sizes": ["M"], "description": "TEST product", "category": category, "active": True}
        try:
            unknown = api(api_client, "POST", "/shop/products", json={**payload, "category": "TEST_UNKNOWN_CATEGORY"})
            assert unknown.status_code == 422
            created = api(api_client, "POST", "/shop/products", json=payload)
            assert created.status_code == 200
            doc = created.json(); product_id = doc["id"]
            assert doc["name"] == payload["name"] and doc["price"] == payload["price"] and doc["category"] == category
            assert isinstance(doc["product_id"], str) and doc["product_id"].startswith("PRD-")
            fetched = api(api_client, "GET", f"/shop/products/{product_id}")
            assert fetched.status_code == 200 and fetched.json()["description"] == "TEST product"

            bad_patch = api(api_client, "PATCH", f"/shop/products/{product_id}", json={"category": "TEST_UNKNOWN_CATEGORY"})
            assert bad_patch.status_code == 422
            patch = api(api_client, "PATCH", f"/shop/products/{product_id}", json={"name": payload["name"] + " Updated", "price": 222, "active": False})
            assert patch.status_code == 200 and patch.json() == {"ok": True}
            updated = api(api_client, "GET", f"/shop/products/{product_id}").json()
            assert updated["name"].endswith(" Updated") and updated["price"] == 222 and updated["active"] is False

            deleted = api(api_client, "DELETE", f"/shop/products/{product_id}")
            assert deleted.status_code == 200 and deleted.json() == {"ok": True}
            assert api(api_client, "GET", f"/shop/products/{product_id}").status_code == 404
            product_id = None
        finally:
            if product_id:
                api(api_client, "DELETE", f"/shop/products/{product_id}")

    def test_generated_product_ids_remain_unique_after_deletion(self, api_client, mongo_db):
        category = api(api_client, "GET", "/shop/categories").json()["items"][0]["name"]
        created_ids = []
        payload = {"images": [], "price": 10, "sizes": [], "description": "TEST ID uniqueness", "category": category, "active": True}
        try:
            first = api(api_client, "POST", "/shop/products", json={**payload, "name": f"TEST ID A {uuid.uuid4().hex[:6]}"})
            second = api(api_client, "POST", "/shop/products", json={**payload, "name": f"TEST ID B {uuid.uuid4().hex[:6]}"})
            assert first.status_code == second.status_code == 200
            created_ids.extend([first.json()["id"], second.json()["id"]])
            first_number = int(first.json()["product_id"].removeprefix("PRD-"))
            second_number = int(second.json()["product_id"].removeprefix("PRD-"))
            assert first_number >= 1010
            assert second_number > first_number
            assert first.json()["product_id"] != second.json()["product_id"]

            assert api(api_client, "DELETE", f"/shop/products/{created_ids[0]}").status_code == 200
            created_ids.pop(0)
            third = api(api_client, "POST", "/shop/products", json={**payload, "name": f"TEST ID C {uuid.uuid4().hex[:6]}"})
            assert third.status_code == 200
            created_ids.append(third.json()["id"])
            third_number = int(third.json()["product_id"].removeprefix("PRD-"))
            assert third_number > second_number
            assert third.json()["product_id"] != second.json()["product_id"], "Deleting a product caused reuse of an existing product_id"
            counter = mongo_db.counters.find_one({"_id": "shop_product_seq"})
            assert counter and counter["seq"] >= third_number
        finally:
            for product_id in created_ids:
                api(api_client, "DELETE", f"/shop/products/{product_id}")



# Shop order supported searches/filters and detail tracking history contract.
class TestShopOrders:
    @pytest.mark.parametrize("field", ["customer_name", "customer_phone", "order_id", "product_name"])
    def test_order_search_fields(self, api_client, field):
        source = api(api_client, "GET", "/shop/orders", params={"page_size": 200}).json()["items"][0]
        term = source[field]
        response = api(api_client, "GET", "/shop/orders", params={"search": term, "page_size": 200})
        assert response.status_code == 200
        rows = response.json()["items"]
        assert rows and source["id"] in {row["id"] for row in rows}
        assert all(term.lower() in " ".join(str(row[k]) for k in ("customer_name", "customer_phone", "order_id", "product_name", "product_id")).lower() for row in rows)

    @pytest.mark.parametrize("term", ["+91", "(", "["])
    def test_order_search_escapes_regex_metacharacters(self, api_client, term):
        response = api(api_client, "GET", "/shop/orders", params={"search": term, "page_size": 1000})
        assert response.status_code == 200
        data = response.json()
        assert data["page"] == 1 and data["page_size"] == 1000
        assert data["total"] == len(data["items"])
        if term == "+91":
            assert data["items"], "Seeded +91 phone search should return matching orders"
            assert all("+91" in row["customer_phone"] for row in data["items"])

    def test_combined_filters_pagination_and_order_detail(self, api_client):
        source = api(api_client, "GET", "/shop/orders", params={"page_size": 200}).json()["items"][0]
        day = source["ordered_at"][:10]
        response = api(api_client, "GET", "/shop/orders", params={"customer_kind": source["customer_kind"], "payment_status": source["payment_status"], "delivery_status": source["delivery_status"], "start_date": day, "end_date": day, "page": 1, "page_size": 5})
        assert response.status_code == 200
        data = response.json(); rows = data["items"]
        assert data["page"] == 1 and data["page_size"] == 5 and rows
        assert all(row["customer_kind"] == source["customer_kind"] and row["payment_status"] == source["payment_status"] and row["delivery_status"] == source["delivery_status"] and row["ordered_at"][:10] == day for row in rows)

        detail = api(api_client, "GET", f"/shop/orders/{source['id']}")
        assert detail.status_code == 200
        order = detail.json()
        assert order["id"] == source["id"] and order["tracking_history"]
        assert all(set(step) == {"status", "at"} and isinstance(step["status"], str) for step in order["tracking_history"])
        assert [step["at"] for step in order["tracking_history"]] == sorted(step["at"] for step in order["tracking_history"])
        assert all(datetime.fromisoformat(step["at"].replace("Z", "+00:00")) for step in order["tracking_history"])


# Coupon list and full create-uppercase-duplicate-update-delete persistence lifecycle.
class TestShopCoupons:
    def test_coupon_crud_and_uppercase_duplicate_guard(self, api_client):
        code_raw = f"test{uuid.uuid4().hex[:8]}"
        coupon_id = None
        payload = {"code": code_raw, "discount_type": "percent", "discount_value": 12, "min_order_amount": 100, "max_discount": 50, "start_date": "2026-08-01", "expiry_date": "2026-12-31", "usage_limit": 10, "active": True}
        try:
            before = api(api_client, "GET", "/shop/coupons")
            assert before.status_code == 200 and before.json()["total"] == len(before.json()["items"])
            created = api(api_client, "POST", "/shop/coupons", json=payload)
            assert created.status_code == 200
            doc = created.json(); coupon_id = doc["id"]
            assert doc["code"] == code_raw.upper() and doc["used_count"] == 0 and doc["active"] is True
            duplicate = api(api_client, "POST", "/shop/coupons", json={**payload, "code": code_raw.upper()})
            assert duplicate.status_code == 409
            listed = api(api_client, "GET", "/shop/coupons").json()["items"]
            assert any(row["id"] == coupon_id for row in listed)
            patch = api(api_client, "PATCH", f"/shop/coupons/{coupon_id}", json={"active": False, "discount_value": 15})
            assert patch.status_code == 200 and patch.json() == {"ok": True}
            updated = next(row for row in api(api_client, "GET", "/shop/coupons").json()["items"] if row["id"] == coupon_id)
            assert updated["active"] is False and updated["discount_value"] == 15
            deleted = api(api_client, "DELETE", f"/shop/coupons/{coupon_id}")
            assert deleted.status_code == 200 and deleted.json() == {"ok": True}
            assert all(row["id"] != coupon_id for row in api(api_client, "GET", "/shop/coupons").json()["items"])
            coupon_id = None
        finally:
            if coupon_id:
                api(api_client, "DELETE", f"/shop/coupons/{coupon_id}")


# Existing endpoint smoke contracts guard the new feature drop from broad regressions.
class TestExistingEndpointRegression:
    @pytest.mark.parametrize(
        ("path", "params", "expected_key"),
        [
            ("/dashboard", {"preset": "30d"}, "totals"),
            ("/users", {}, "items"),
            ("/gurujis", {}, "items"),
            ("/schedules", {"page_size": 5}, "items"),
            ("/payments/kundlis", {}, "items"),
            ("/payments/consultations", {}, "items"),
            ("/payouts", {}, "items"),
            ("/content/banners", {"app": "user"}, "items"),
            ("/content/notifications", {}, "items"),
        ],
    )
    def test_existing_endpoint_smoke(self, api_client, path, params, expected_key):
        response = api(api_client, "GET", path, params=params)
        assert response.status_code == 200
        data = response.json()
        assert expected_key in data
        assert data[expected_key]
