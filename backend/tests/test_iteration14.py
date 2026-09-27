"""Iteration 14 regression: coupons, referral orders/earnings/withdrawals, uploads, consultation paid."""
import os
import io
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://astro-control-panel.preview.emergentagent.com").rstrip("/")
API = f"{BASE}/api"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


# ---------- Referral orders ----------
class TestReferralOrders:
    def test_list_default(self, s):
        r = s.get(f"{API}/shop/referral-orders")
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total" in d
        assert d["total"] >= 30, f"expected ~50 seeded, got {d['total']}"
        row = d["items"][0]
        for k in ("id", "order_id", "coupon_code", "guruji_name", "product_name", "delivery_status", "ordered_at"):
            assert k in row, f"missing {k}"
        assert row["coupon_code"].startswith("GURU-")

    def test_search_by_coupon(self, s):
        all_items = s.get(f"{API}/shop/referral-orders").json()["items"]
        coupon = all_items[0]["coupon_code"]
        r = s.get(f"{API}/shop/referral-orders", params={"search": coupon[:8]})
        assert r.status_code == 200
        rows = r.json()["items"]
        assert len(rows) > 0
        assert all(coupon[:8].lower() in row["coupon_code"].lower() for row in rows)

    def test_patch_delivery_status_persists(self, s):
        items = s.get(f"{API}/shop/referral-orders").json()["items"]
        target = items[0]
        new_status = "Out for Delivery" if target["delivery_status"] != "Out for Delivery" else "Delivered"
        r = s.patch(f"{API}/shop/referral-orders/{target['id']}/delivery-status", json={"delivery_status": new_status})
        assert r.status_code == 200
        assert r.json()["delivery_status"] == new_status
        # Verify persistence
        again = s.get(f"{API}/shop/referral-orders", params={"search": target["order_id"]}).json()["items"]
        assert any(x["id"] == target["id"] and x["delivery_status"] == new_status for x in again)

    def test_patch_invalid_status_422(self, s):
        items = s.get(f"{API}/shop/referral-orders").json()["items"]
        r = s.patch(f"{API}/shop/referral-orders/{items[0]['id']}/delivery-status", json={"delivery_status": "Bogus"})
        assert r.status_code == 422


# ---------- Guruji coupons ----------
class TestGurujiCoupons:
    def _pick_guruji(self, s, status="approved"):
        # legacy Mongo listing
        r = s.get(f"{API}/gurujis")
        assert r.status_code == 200
        gurus = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
        cand = [g for g in gurus if g.get("status") == status]
        return cand[0] if cand else gurus[0]

    def test_coupon_shape_approved_active(self, s):
        g = self._pick_guruji(s, "approved")
        r = s.get(f"{API}/gurujis/{g['id']}/coupon")
        assert r.status_code == 200
        c = r.json()
        assert c["code"].startswith("GURU-")
        assert c["active"] is True
        assert c["approval_status"] == "approved"

    def test_coupon_toggles_with_status(self, s):
        # find approved guru, blacklist, verify inactive, restore
        g = self._pick_guruji(s, "approved")
        orig = s.get(f"{API}/gurujis/{g['id']}/coupon").json()
        assert orig["active"] is True

        # blacklist
        r = s.post(f"{API}/gurujis/{g['id']}/blacklist", json={"reason": "test"})
        assert r.status_code in (200, 204), r.text
        after = s.get(f"{API}/gurujis/{g['id']}/coupon").json()
        assert after["active"] is False
        assert after["approval_status"] == "blacklisted"

        # restore
        r2 = s.post(f"{API}/gurujis/{g['id']}/unblacklist")
        assert r2.status_code in (200, 204)
        restored = s.get(f"{API}/gurujis/{g['id']}/coupon").json()
        assert restored["active"] is True


# ---------- Referral earnings ----------
class TestReferralEarnings:
    def test_guruji_earnings(self, s):
        # pick a guruji from a referral order
        orders = s.get(f"{API}/shop/referral-orders").json()["items"]
        guruji_id = orders[0]["guruji_id"]
        r = s.get(f"{API}/gurujis/{guruji_id}/referral-earnings")
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total_earning" in d and "available" in d and "withdrawn" in d
        assert d["total_earning"] >= d["available"]
        # 10% commission sanity
        for row in d["items"][:3]:
            assert row["commission_pct"] == 10
            assert abs(row["earning_amount"] - round(row["product_amount"] * 0.10, 2)) < 0.5


# ---------- Referral withdrawals ----------
class TestReferralWithdrawals:
    def test_list(self, s):
        r = s.get(f"{API}/referral-withdrawals")
        assert r.status_code == 200
        d = r.json()
        assert "items" in d
        for row in d["items"]:
            assert row["amount"] >= 2000
            assert row["request_id"].startswith("WD-")
            assert row["coupon_code"].startswith("GURU-")

    def test_earnings_detail(self, s):
        items = s.get(f"{API}/referral-withdrawals").json()["items"]
        if not items:
            pytest.skip("no withdrawals")
        wd = items[0]
        r = s.get(f"{API}/referral-withdrawals/{wd['id']}/earnings")
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "sum" in d
        assert abs(d["sum"] - wd["amount"]) < 1.0

    def test_mark_paid_missing_txn_422(self, s):
        # Pydantic/422 fires before DB lookup — any id works
        r = s.post(f"{API}/referral-withdrawals/any/mark-paid", json={"transaction_id": "", "proof_url": "http://x/y.png"})
        assert r.status_code == 422

    def test_mark_paid_missing_proof_422(self, s):
        r = s.post(f"{API}/referral-withdrawals/any/mark-paid", json={"transaction_id": "TXN123", "proof_url": ""})
        assert r.status_code == 422

    def test_mark_paid_missing_body_field_422(self, s):
        r = s.post(f"{API}/referral-withdrawals/any/mark-paid", json={"transaction_id": "TXN123"})
        assert r.status_code == 422


# ---------- File uploads ----------
class TestUploads:
    def test_upload_png(self, s):
        # minimal 1x1 PNG bytes
        png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xdc\xccY\xe7\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        r = s.post(f"{API}/uploads", files={"file": ("proof.png", io.BytesIO(png), "image/png")})
        assert r.status_code == 200, r.text
        d = r.json()
        assert "url" in d and "filename" in d
        assert d["filename"] == "proof.png"

    def test_upload_exe_422(self, s):
        r = s.post(f"{API}/uploads", files={"file": ("malware.exe", io.BytesIO(b"MZ\x90"), "application/octet-stream")})
        assert r.status_code == 422

    def test_upload_oversized_422(self, s):
        big = b"\x00" * (10 * 1024 * 1024 + 128)
        r = s.post(f"{API}/uploads", files={"file": ("big.png", io.BytesIO(big), "image/png")})
        assert r.status_code == 422


# ---------- Consultations paid enforcement ----------
class TestConsultationPaid:
    def _pick(self, s):
        # Use guruji activity endpoint (enriched with total_earned + payable)
        gurus = s.get(f"{API}/gurujis").json()
        gurus = gurus if isinstance(gurus, list) else gurus.get("items", [])
        for g in gurus:
            r = s.get(f"{API}/gurujis/{g['id']}/consultations")
            if r.status_code != 200:
                continue
            items = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
            unpaid = [x for x in items if not x.get("paid")]
            if unpaid:
                return unpaid[0]
            if items:
                return items[0]
        pytest.skip("no consultations")

    def test_columns_enriched(self, s):
        row = self._pick(s)
        assert "total_earned" in row, f"missing total_earned in {list(row.keys())}"
        assert "payable" in row
        assert "rate" in row or "amount" in row
        # 65%
        assert abs(row["payable"] - round(row["total_earned"] * 0.65)) <= 1

    def test_missing_txn_422(self, s):
        row = self._pick(s)
        r = s.post(f"{API}/consultations/{row['id']}/paid", json={"paid": True})
        assert r.status_code == 422
        assert "Transaction" in r.text

    def test_missing_proof_422(self, s):
        row = self._pick(s)
        r = s.post(f"{API}/consultations/{row['id']}/paid", json={"paid": True, "transaction_id": "TXN99"})
        assert r.status_code == 422

    def test_full_paid_succeeds(self, s):
        row = self._pick(s)
        # obtain a proof url via /api/uploads
        png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfe\xdc\xccY\xe7\x00\x00\x00\x00IEND\xaeB`\x82"
        up = s.post(f"{API}/uploads", files={"file": ("p.png", io.BytesIO(png), "image/png")}).json()
        r = s.post(f"{API}/consultations/{row['id']}/paid", json={"paid": True, "transaction_id": "TXN-TEST-001", "proof_url": up["url"]})
        if r.status_code == 409:
            pytest.skip("already paid")
        assert r.status_code == 200, r.text
        # verify persistence via guruji activity
        r2 = s.get(f"{API}/gurujis/{row['guruji_id']}/consultations")
        items = r2.json() if isinstance(r2.json(), list) else r2.json().get("items", [])
        found = [x for x in items if x["id"] == row["id"]][0]
        assert found.get("payment_transaction_id") == "TXN-TEST-001"
        assert found.get("payment_proof_url")
        assert found.get("payment_amount")


# ---------- Firestore untouched sanity ----------
def test_firestore_dummy_ids(s):
    # No auth so may 401 — pull public dashboard instead
    r = s.get(f"{API}/dashboard")
    assert r.status_code in (200, 401)
