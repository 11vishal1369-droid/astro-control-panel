"""Regression tests for dashboard and Gurujis APIs, filters, persistence, and approval workflows."""

import os
from datetime import datetime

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
    """Direct DB access is used only to restore seeded records mutated by lifecycle tests."""
    mongo_url = os.environ.get("MONGO_URL") or backend_env.get("MONGO_URL")
    db_name = os.environ.get("DB_NAME") or backend_env.get("DB_NAME")
    if not mongo_url or not db_name:
        pytest.fail("MONGO_URL/DB_NAME unavailable; cannot safely restore seeded test state")
    client = MongoClient(mongo_url)
    yield client[db_name]
    client.close()


def api_get(api_client, path, **params):
    return api_client.get(f"{BASE_URL}/api{path}", params=params, timeout=30)


def api_post(api_client, path, payload=None):
    return api_client.post(f"{BASE_URL}/api{path}", json=payload, timeout=30)


def assert_iso_datetime(value):
    assert isinstance(value, str) and value
    datetime.fromisoformat(value.replace("Z", "+00:00"))


def assert_guruji_base(g):
    required = {
        "id", "photo", "name", "phone", "aadhaar_number", "aadhaar_image",
        "cert_image", "specialty", "registered_at", "status",
        "rate_chat", "rate_call", "rate_video", "aadhaar_approved", "cert_approved",
    }
    assert required <= set(g)
    assert all(isinstance(g[key], str) and g[key] for key in (
        "id", "photo", "name", "phone", "aadhaar_number", "aadhaar_image",
        "cert_image", "specialty",
    ))
    assert all(isinstance(g[key], int) and g[key] > 0 for key in ("rate_chat", "rate_call", "rate_video"))
    assert_iso_datetime(g["registered_at"])
    assert "_id" not in g


# Dashboard regression coverage retained from previous iterations.
class TestDashboardRegression:
    def test_dashboard_contract(self, api_client):
        response = api_get(api_client, "/dashboard", preset="30d")
        assert response.status_code == 200
        data = response.json()
        assert set(data) == {
            "range_label", "start_date", "end_date", "totals", "trend",
            "top_gurujis", "recent_consultations", "topic_split",
        }
        assert data["range_label"] == "Last 30 days"
        assert data["trend"] and len(data["top_gurujis"]) == 5
        assert all(data["totals"][key] > 0 for key in (
            "users", "gurujis", "consultations", "earnings", "complaints",
        ))

    @pytest.mark.parametrize(
        "params",
        [
            {"start_date": "not-a-date", "end_date": "2026-01-31"},
            {"start_date": "2026-01-31", "end_date": "2026-01-01"},
            {"preset": "nonsense"},
        ],
    )
    def test_dashboard_validation_regression(self, api_client, params):
        response = api_get(api_client, "/dashboard", **params)
        assert response.status_code == 422
        assert response.json().get("detail")


# Pending registration contracts and date validation/filtering.
class TestPendingGurujis:
    def test_pending_seed_contract(self, api_client):
        response = api_get(api_client, "/gurujis/pending")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 8
        assert len(data["items"]) == 8
        for g in data["items"]:
            assert_guruji_base(g)
            assert g["status"] == "pending"

    def test_pending_date_range_filters_inclusively(self, api_client):
        all_response = api_get(api_client, "/gurujis/pending")
        assert all_response.status_code == 200
        rows = all_response.json()["items"]
        newest_day = rows[0]["registered_at"][:10]
        response = api_get(
            api_client, "/gurujis/pending", start_date=newest_day, end_date=newest_day
        )
        assert response.status_code == 200
        data = response.json()
        expected = [r for r in rows if r["registered_at"][:10] == newest_day]
        assert data["total"] == len(expected)
        assert {r["id"] for r in data["items"]} == {r["id"] for r in expected}
        assert all(r["registered_at"][:10] == newest_day for r in data["items"])

    @pytest.mark.parametrize(
        "params",
        [
            {"start_date": "bad", "end_date": "2026-07-30"},
            {"start_date": "2026-07-30", "end_date": "31-07-2026"},
            {"start_date": "2026-07-31", "end_date": "2026-07-01"},
        ],
    )
    def test_pending_invalid_ranges_return_422(self, api_client, params):
        response = api_get(api_client, "/gurujis/pending", **params)
        assert response.status_code == 422
        assert isinstance(response.json().get("detail"), str)


# Approved Guruji listing, full profile, reviews, orders, and consultation history.
class TestApprovedGurujiData:
    @pytest.fixture(scope="class")
    @classmethod
    def approved_rows(cls, api_client):
        response = api_get(api_client, "/gurujis")
        assert response.status_code == 200
        return response.json()["items"]

    def test_approved_seed_contract(self, api_client, approved_rows):
        response = api_get(api_client, "/gurujis")
        data = response.json()
        assert data["total"] == 10
        assert len(approved_rows) == 10
        for g in approved_rows:
            assert_guruji_base(g)
            assert g["status"] == "approved"
            for key in ("total_earnings", "total_consultations", "review_count"):
                assert isinstance(g[key], int) and g[key] >= 0
            assert isinstance(g["avg_rating"], (int, float))
            assert 0 <= g["avg_rating"] <= 5

    def test_full_profile_and_wallet_totals(self, api_client, approved_rows):
        guruji_id = approved_rows[0]["id"]
        response = api_get(api_client, f"/gurujis/{guruji_id}")
        assert response.status_code == 200
        g = response.json()
        assert g["id"] == guruji_id
        assert g["status"] == "approved"
        for key in (
            "total_earnings", "total_paid", "total_unpaid", "total_consultations", "review_count"
        ):
            assert isinstance(g[key], int) and g[key] >= 0
        assert g["total_earnings"] == g["total_paid"] + g["total_unpaid"]
        assert isinstance(g["avg_rating"], (int, float)) and 0 <= g["avg_rating"] <= 5
        assert "_id" not in g

    def test_reviews_contract(self, api_client, approved_rows):
        guruji_id = approved_rows[0]["id"]
        response = api_get(api_client, f"/gurujis/{guruji_id}/reviews")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == len(data["items"]) > 0
        for review in data["items"]:
            assert review["guruji_id"] == guruji_id
            assert isinstance(review["user_name"], str) and review["user_name"]
            assert isinstance(review["user_avatar"], str) and review["user_avatar"]
            assert isinstance(review["rating"], int) and 1 <= review["rating"] <= 5
            assert isinstance(review["message"], str) and review["message"]
            assert_iso_datetime(review["at"])
            assert "_id" not in review

    def test_orders_contract_and_date_filter(self, api_client, approved_rows):
        guruji_id = approved_rows[0]["id"]
        response = api_get(api_client, f"/gurujis/{guruji_id}/orders")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == len(data["items"]) > 0
        for order in data["items"]:
            assert order["guruji_id"] == guruji_id
            assert order["order_id"].startswith("ORD-")
            assert isinstance(order["product_name"], str) and order["product_name"]
            assert isinstance(order["product_image"], str) and order["product_image"]
            assert isinstance(order["amount"], int) and order["amount"] > 0
            assert order["payment_mode"] in {"PAID", "COD"}
            assert order["status"] in {"Delivered", "Shipped", "Processing"}
            assert isinstance(order["address"], str) and order["address"]
            assert_iso_datetime(order["ordered_at"])
        target_day = data["items"][0]["ordered_at"][:10]
        filtered = api_get(
            api_client, f"/gurujis/{guruji_id}/orders",
            start_date=target_day, end_date=target_day,
        )
        assert filtered.status_code == 200
        assert filtered.json()["items"]
        assert all(o["ordered_at"][:10] == target_day for o in filtered.json()["items"])

    @pytest.mark.parametrize("consult_type", ["all", "chat", "call", "video"])
    def test_guruji_consultations_type_filter_and_formula(self, api_client, approved_rows, consult_type):
        guruji_id = approved_rows[0]["id"]
        response = api_get(
            api_client, f"/gurujis/{guruji_id}/consultations", type=consult_type
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == len(data["items"])
        if consult_type == "all":
            assert data["items"]
        for row in data["items"]:
            assert row["guruji_id"] == guruji_id
            assert row["type"] in {"chat", "call", "video"}
            if consult_type != "all":
                assert row["type"] == consult_type
            assert row["amount"] == row["duration_min"] * row["per_minute_rate"]
            assert isinstance(row["paid"], bool)
            assert_iso_datetime(row["started_at"])

    def test_guruji_consultations_date_filter(self, api_client, approved_rows):
        guruji_id = approved_rows[0]["id"]
        all_rows = api_get(api_client, f"/gurujis/{guruji_id}/consultations").json()["items"]
        assert all_rows
        target_day = all_rows[0]["started_at"][:10]
        response = api_get(
            api_client, f"/gurujis/{guruji_id}/consultations",
            start_date=target_day, end_date=target_day,
        )
        assert response.status_code == 200
        assert response.json()["items"]
        assert all(r["started_at"][:10] == target_day for r in response.json()["items"])


# Global approved-only consultation activity and paid-state persistence.
class TestConsultationActivity:
    def test_only_approved_gurujis_and_totals(self, api_client):
        approved = api_get(api_client, "/gurujis").json()["items"]
        approved_ids = {g["id"] for g in approved}
        response = api_get(api_client, "/consultations", type="all")
        assert response.status_code == 200
        data = response.json()
        rows, totals = data["items"], data["totals"]
        assert rows
        assert all(r["guruji_id"] in approved_ids for r in rows)
        assert totals["total"] == len(rows)
        assert totals["amount"] == sum(r["amount"] for r in rows)
        assert totals["paid"] == sum(r["amount"] for r in rows if r["paid"])
        assert totals["unpaid"] == sum(r["amount"] for r in rows if not r["paid"])
        assert totals["amount"] == totals["paid"] + totals["unpaid"]
        assert all(r["amount"] == r["duration_min"] * r["per_minute_rate"] for r in rows)

    @pytest.mark.parametrize("consult_type", ["chat", "call", "video"])
    def test_global_type_filter(self, api_client, consult_type):
        response = api_get(api_client, "/consultations", type=consult_type)
        assert response.status_code == 200
        data = response.json()
        assert data["items"]
        assert data["totals"]["total"] == len(data["items"])
        assert all(r["type"] == consult_type for r in data["items"])

    def test_global_date_filter(self, api_client):
        rows = api_get(api_client, "/consultations").json()["items"]
        target_day = rows[0]["started_at"][:10]
        response = api_get(
            api_client, "/consultations", start_date=target_day, end_date=target_day
        )
        assert response.status_code == 200
        data = response.json()
        assert data["items"]
        assert all(r["started_at"][:10] == target_day for r in data["items"])

    def test_paid_toggle_persists_and_updates_totals(self, api_client):
        before = api_get(api_client, "/consultations").json()
        row = before["items"][0]
        original = row["paid"]
        target = not original
        try:
            update = api_post(api_client, f"/consultations/{row['id']}/paid", {"paid": target})
            assert update.status_code == 200
            assert update.json() == {"ok": True, "paid": target}
            after = api_get(api_client, "/consultations").json()
            changed = next(r for r in after["items"] if r["id"] == row["id"])
            assert changed["paid"] is target
            direction = 1 if target else -1
            assert after["totals"]["paid"] == before["totals"]["paid"] + direction * row["amount"]
            assert after["totals"]["unpaid"] == before["totals"]["unpaid"] - direction * row["amount"]
        finally:
            restore = api_post(api_client, f"/consultations/{row['id']}/paid", {"paid": original})
            assert restore.status_code == 200

    def test_paid_toggle_unknown_id_returns_404(self, api_client):
        response = api_post(api_client, "/consultations/TEST_unknown_consult/paid", {"paid": True})
        assert response.status_code == 404
        assert response.json()["detail"] == "Consultation not found"

    @pytest.mark.parametrize("bad_type", ["voice", "CHAT", ""])
    def test_invalid_consultation_type_returns_422(self, api_client, bad_type):
        response = api_get(api_client, "/consultations", type=bad_type)
        assert response.status_code == 422
        assert response.json().get("detail")


# Document toggles must round-trip through Mongo-backed profile reads.
class TestDocumentPersistence:
    @pytest.mark.parametrize(
        ("doc_type", "field"),
        [("aadhaar", "aadhaar_approved"), ("certification", "cert_approved")],
    )
    def test_document_toggle_persists(self, api_client, doc_type, field):
        guruji = api_get(api_client, "/gurujis").json()["items"][0]
        original = guruji[field]
        target = not original
        try:
            update = api_post(
                api_client, f"/gurujis/{guruji['id']}/documents/{doc_type}", {"approved": target}
            )
            assert update.status_code == 200
            assert update.json() == {"ok": True, "doc_type": doc_type, "approved": target}
            persisted = api_get(api_client, f"/gurujis/{guruji['id']}")
            assert persisted.status_code == 200
            assert persisted.json()[field] is target
        finally:
            restore = api_post(
                api_client, f"/gurujis/{guruji['id']}/documents/{doc_type}", {"approved": original}
            )
            assert restore.status_code == 200


# Approval/rejection lifecycle; seeded status is restored after verification.
class TestRegistrationDecisions:
    def test_approve_moves_pending_to_approved(self, api_client, mongo_db):
        before_pending = api_get(api_client, "/gurujis/pending").json()
        before_approved = api_get(api_client, "/gurujis").json()
        candidate = before_pending["items"][-1]
        original = mongo_db.gurujis.find_one({"id": candidate["id"]})
        try:
            response = api_post(api_client, f"/gurujis/{candidate['id']}/approve")
            assert response.status_code == 200
            assert response.json() == {"ok": True, "status": "approved"}
            after_pending = api_get(api_client, "/gurujis/pending").json()
            after_approved = api_get(api_client, "/gurujis").json()
            assert after_pending["total"] == before_pending["total"] - 1
            assert candidate["id"] not in {g["id"] for g in after_pending["items"]}
            assert after_approved["total"] == before_approved["total"] + 1
            assert candidate["id"] in {g["id"] for g in after_approved["items"]}
        finally:
            restore_fields = {
                key: original[key] for key in (
                    "status", "aadhaar_approved", "cert_approved", "registered_at"
                )
            }
            mongo_db.gurujis.update_one(
                {"id": candidate["id"]},
                {"$set": restore_fields, "$unset": {"approved_at": ""}},
            )

    def test_reject_removes_pending_and_never_enters_activity(self, api_client, mongo_db):
        before_pending = api_get(api_client, "/gurujis/pending").json()
        before_approved = api_get(api_client, "/gurujis").json()
        candidate = before_pending["items"][-2]
        original = mongo_db.gurujis.find_one({"id": candidate["id"]})
        try:
            response = api_post(api_client, f"/gurujis/{candidate['id']}/reject")
            assert response.status_code == 200
            assert response.json() == {"ok": True, "status": "rejected"}
            after_pending = api_get(api_client, "/gurujis/pending").json()
            after_approved = api_get(api_client, "/gurujis").json()
            consultations = api_get(api_client, "/consultations").json()["items"]
            assert after_pending["total"] == before_pending["total"] - 1
            assert candidate["id"] not in {g["id"] for g in after_pending["items"]}
            assert after_approved["total"] == before_approved["total"]
            assert candidate["id"] not in {g["id"] for g in after_approved["items"]}
            assert candidate["id"] not in {r["guruji_id"] for r in consultations}
        finally:
            mongo_db.gurujis.update_one(
                {"id": candidate["id"]},
                {"$set": {"status": original["status"]}, "$unset": {"rejected_at": ""}},
            )

    @pytest.mark.parametrize("action", ["approve", "reject"])
    def test_unknown_guruji_decision_returns_404(self, api_client, action):
        response = api_post(api_client, f"/gurujis/TEST_unknown_guruji/{action}")
        assert response.status_code == 404
        assert response.json()["detail"] == "Guruji not found"

    @pytest.mark.parametrize("action", ["approve", "reject"])
    def test_non_pending_guruji_decision_returns_409(self, api_client, action):
        approved = api_get(api_client, "/gurujis").json()["items"][0]
        response = api_post(api_client, f"/gurujis/{approved['id']}/{action}")
        assert response.status_code == 409
        detail = response.json().get("detail")
        assert isinstance(detail, str)
        assert "current status is approved" in detail
        persisted = api_get(api_client, f"/gurujis/{approved['id']}")
        assert persisted.status_code == 200
        assert persisted.json()["status"] == "approved"
