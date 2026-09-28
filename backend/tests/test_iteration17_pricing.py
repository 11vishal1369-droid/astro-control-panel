"""Iteration 17: Update Pricing + Muhurt payments tests."""
import os
import requests
import pytest

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
if not BASE_URL:
    # fallback to frontend env file
    with open("/app/frontend/.env") as f:
        for ln in f:
            if ln.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = ln.split("=", 1)[1].strip().rstrip("/")
                break

API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def sess():
    return requests.Session()


# --- GET /api/pricing ---
def test_get_pricing_three_services(sess):
    r = sess.get(f"{API}/pricing", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert "items" in data and "prices" in data
    assert len(data["items"]) == 3
    ids = [it["id"] for it in data["items"]]
    assert ids == ["kundli", "kundli_matching", "muhurt_checking"]
    for it in data["items"]:
        assert it["price"] > 0
        assert "name" in it


# --- PATCH validation ---
def test_patch_price_negative(sess):
    r = sess.patch(f"{API}/pricing/kundli", json={"price": -5}, timeout=10)
    assert r.status_code == 422


def test_patch_price_zero(sess):
    r = sess.patch(f"{API}/pricing/kundli", json={"price": 0}, timeout=10)
    assert r.status_code == 422


def test_patch_unknown_service(sess):
    r = sess.patch(f"{API}/pricing/unknown_svc", json={"price": 100}, timeout=10)
    assert r.status_code == 404


# --- PATCH one service does not affect others ---
def test_patch_kundli_isolates(sess):
    # snapshot
    before = sess.get(f"{API}/pricing").json()["prices"]
    r = sess.patch(f"{API}/pricing/kundli", json={"price": 61}, timeout=10)
    assert r.status_code == 200
    after = sess.get(f"{API}/pricing").json()["prices"]
    assert after["kundli"] == 61
    assert after["kundli_matching"] == before["kundli_matching"]
    assert after["muhurt_checking"] == before["muhurt_checking"]
    # restore
    r2 = sess.patch(f"{API}/pricing/kundli", json={"price": 51}, timeout=10)
    assert r2.status_code == 200
    assert sess.get(f"{API}/pricing").json()["prices"]["kundli"] == 51


# --- POST /api/pricing/charge uses server-side price only ---
def test_charge_uses_server_price_and_old_untouched(sess):
    # get a user
    users_r = sess.get(f"{API}/users?page=1&page_size=1", timeout=10)
    assert users_r.status_code == 200
    items = users_r.json().get("items") or users_r.json().get("users") or []
    if not items:
        pytest.skip("no users available")
    uid = items[0]["id"]

    # Set kundli price to 61, then charge muhurt (should still be 51)
    sess.patch(f"{API}/pricing/kundli", json={"price": 61})
    # Charge muhurt_checking - should use 51
    r = sess.post(f"{API}/pricing/charge", json={"service": "muhurt_checking", "user_id": uid, "amount": 999999}, timeout=10)
    assert r.status_code == 200
    p = r.json()["payment"]
    assert p["amount"] == 51
    assert p["kundli_type"] == "muhurt"
    muhurt_txn = p["transaction_id"]

    # Now charge kundli - should use 61
    r2 = sess.post(f"{API}/pricing/charge", json={"service": "kundli", "user_id": uid}, timeout=10)
    assert r2.status_code == 200
    kundli_p = r2.json()["payment"]
    assert kundli_p["amount"] == 61
    kundli_txn = kundli_p["transaction_id"]

    # Restore kundli price
    sess.patch(f"{API}/pricing/kundli", json={"price": 51})

    # Old kundli 61 charge should keep amount 61
    all_r = sess.get(f"{API}/payments/kundlis?kundli_type=kundli", timeout=10).json()
    row = next((x for x in all_r["items"] if x["transaction_id"] == kundli_txn), None)
    assert row is not None
    assert row["amount"] == 61

    # Muhurt filter includes our record
    mu = sess.get(f"{API}/payments/kundlis?kundli_type=muhurt", timeout=10).json()
    assert any(x["transaction_id"] == muhurt_txn for x in mu["items"])


def test_charge_unknown_service(sess):
    r = sess.post(f"{API}/pricing/charge", json={"service": "bogus", "user_id": "x"}, timeout=10)
    assert r.status_code == 422  # pydantic Literal validation


def test_charge_unknown_user(sess):
    r = sess.post(f"{API}/pricing/charge", json={"service": "kundli", "user_id": "nonexistent"}, timeout=10)
    assert r.status_code == 404


# --- kundli_payments filters ---
def test_payments_kundlis_type_filters(sess):
    all_r = sess.get(f"{API}/payments/kundlis?kundli_type=all", timeout=10).json()
    k = sess.get(f"{API}/payments/kundlis?kundli_type=kundli", timeout=10).json()
    m = sess.get(f"{API}/payments/kundlis?kundli_type=matching", timeout=10).json()
    mu = sess.get(f"{API}/payments/kundlis?kundli_type=muhurt", timeout=10).json()

    kc = len(k["items"])
    mc = len(m["items"])
    muc = len(mu["items"])
    ac = len(all_r["items"])

    # Muhurt rows all labelled muhurt
    for row in mu["items"]:
        assert row["kundli_type"] == "muhurt"
        assert row["payment_id"].startswith("MP-") or row["payment_id"].startswith("KP-")

    # sum matches all
    assert kc + mc + muc == ac
    print(f"counts kundli={kc} matching={mc} muhurt={muc} all={ac}")
    # spec target
    assert muc >= 25
    assert kc >= 50
    assert mc >= 30


# --- Firestore untouched ---
def test_fb_dummy_ids(sess):
    for ep in ["/fb/users", "/fb/gurujis"]:
        r = sess.get(f"{API}{ep}", timeout=10)
        if r.status_code == 200:
            data = r.json()
            items = data.get("items") or data.get("users") or data.get("gurujis") or []
            if items:
                assert any(str(it.get("id", "")).startswith("dummy-") for it in items[:5])
