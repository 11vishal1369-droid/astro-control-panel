"""Post-fix smoke tests: Firebase health, protected dashboard, bootstrap-admin."""
import os

import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL is missing")
BASE_URL = base_url.rstrip("/")


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# --- Firebase Admin SDK connectivity ---
def test_fb_health(client):
    r = client.get(f"{BASE_URL}/api/fb/health", timeout=60)
    assert r.status_code == 200, r.text[:500]
    data = r.json()
    print("fb/health:", data)
    assert "connected" in str(data).lower()
    assert data.get("database_id") == "default", data


# --- Protected route must reject missing token ---
def test_dashboard_requires_auth(client):
    r = client.get(f"{BASE_URL}/api/dashboard", timeout=60)
    assert r.status_code == 401, f"{r.status_code}: {r.text[:500]}"
    body = r.json()
    print("dashboard 401 body:", body)
    assert "bearer" in str(body).lower()


def test_dashboard_invalid_token(client):
    r = client.get(
        f"{BASE_URL}/api/dashboard",
        headers={"Authorization": "Bearer not-a-real-token"},
        timeout=60,
    )
    print("invalid token:", r.status_code, r.text[:300])
    assert r.status_code == 401, r.text[:500]


# --- Bootstrap admin with non-existent Firebase Auth user ---
def test_bootstrap_admin_no_user(client):
    r = client.post(
        f"{BASE_URL}/api/auth/bootstrap-admin",
        json={"email": "vgajare65@gmail.com"},
        timeout=60,
    )
    print("bootstrap:", r.status_code, r.text[:500])
    # Two valid outcomes depending on whether the Firebase Auth user exists:
    #   404 -> no such user yet (must sign up first)
    #   200 -> user exists and gets the admin claim (bootstrap email match)
    assert r.status_code in (200, 404), f"{r.status_code}: {r.text[:500]}"
    body = r.json()
    if r.status_code == 404:
        detail = str(body.get("detail", body))
        assert "No Firebase Auth user found for vgajare65@gmail.com" in detail
        assert "sign up first" in detail.lower()
    else:
        assert body.get("ok") is True, body
        assert body.get("email") == "vgajare65@gmail.com", body
        assert body.get("claim", {}).get("admin") is True, body
        assert isinstance(body.get("uid"), str) and body["uid"], body
