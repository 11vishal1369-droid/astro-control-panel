"""Regression tests for the dashboard API, date filtering, response contracts, and input validation."""

import os
from datetime import date

import pytest
import requests
from dotenv import dotenv_values


frontend_env = dotenv_values("/app/frontend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL is missing")
BASE_URL = base_url.rstrip("/")


@pytest.fixture(scope="session")
def api_client():
    session = requests.Session()
    session.headers.update({"Accept": "application/json"})
    yield session
    session.close()


def get_dashboard(api_client, **params):
    return api_client.get(f"{BASE_URL}/api/dashboard", params=params, timeout=20)


def assert_dashboard_contract(data):
    assert set(data) == {
        "range_label",
        "start_date",
        "end_date",
        "totals",
        "trend",
        "top_gurujis",
        "recent_consultations",
        "topic_split",
    }
    assert isinstance(data["range_label"], str) and data["range_label"]
    date.fromisoformat(data["start_date"])
    date.fromisoformat(data["end_date"])

    totals = data["totals"]
    for key in ("users", "gurujis", "consultations", "earnings", "complaints"):
        assert isinstance(totals[key], int)
        assert totals[key] >= 0
    assert isinstance(totals["deltas"], dict)

    assert isinstance(data["trend"], list)
    assert len(data["top_gurujis"]) == 5
    assert all(isinstance(row["rating"], (int, float)) for row in data["top_gurujis"])
    assert all(isinstance(row["earnings"], int) for row in data["top_gurujis"])
    assert len(data["recent_consultations"]) > 0
    assert all(row["status"] in {"Completed", "Ongoing", "Refunded"} for row in data["recent_consultations"])
    assert {row["topic"] for row in data["topic_split"]} == {
        "Career", "Marriage", "Finance", "Health", "Family"
    }
    assert sum(row["value"] for row in data["topic_split"]) == 100


class TestDashboardAPI:
    """Dashboard endpoint success responses and filter behavior."""

    def test_api_root(self, api_client):
        response = api_client.get(f"{BASE_URL}/api/", timeout=20)
        assert response.status_code == 200
        assert response.json() == {"message": "AstroTalk Admin API"}

    def test_dashboard_without_params(self, api_client):
        response = get_dashboard(api_client)
        assert response.status_code == 200
        data = response.json()
        assert_dashboard_contract(data)
        assert data["range_label"] == "All Time"
        assert data["trend"]
        assert all(data["totals"][key] > 0 for key in ("users", "gurujis", "consultations", "earnings", "complaints"))

    def test_all_time_has_nonzero_totals(self, api_client):
        response = get_dashboard(api_client, preset="all_time")
        assert response.status_code == 200
        data = response.json()
        assert_dashboard_contract(data)
        assert data["range_label"] == "All Time"
        assert all(data["totals"][key] > 0 for key in ("users", "gurujis", "consultations", "earnings", "complaints"))

    def test_today_totals_are_smaller_than_all_time(self, api_client):
        all_time = get_dashboard(api_client, preset="all_time")
        today = get_dashboard(api_client, preset="today")
        assert all_time.status_code == today.status_code == 200
        all_data, today_data = all_time.json(), today.json()
        assert today_data["range_label"] == "Today"
        assert len(today_data["trend"]) == 1
        for key in ("users", "gurujis", "consultations", "earnings", "complaints"):
            assert today_data["totals"][key] < all_data["totals"][key]

    @pytest.mark.parametrize(
        ("preset", "expected_label", "expected_max_days"),
        [("7d", "Last 7 days", 7), ("30d", "Last 30 days", 30), ("90d", "Last 90 days", 90)],
    )
    def test_rolling_presets(self, api_client, preset, expected_label, expected_max_days):
        response = get_dashboard(api_client, preset=preset)
        assert response.status_code == 200
        data = response.json()
        assert_dashboard_contract(data)
        assert data["range_label"] == expected_label
        assert 1 <= len(data["trend"]) <= expected_max_days
        assert all(data["start_date"] <= row["date"] <= data["end_date"] for row in data["trend"])

    def test_custom_date_range(self, api_client):
        start_date, end_date = "2026-01-01", "2026-01-31"
        response = get_dashboard(api_client, start_date=start_date, end_date=end_date)
        assert response.status_code == 200
        data = response.json()
        assert_dashboard_contract(data)
        assert data["range_label"] == "2026-01-01 to 2026-01-31"
        assert data["start_date"] == start_date
        assert data["end_date"] == end_date
        assert data["trend"]
        assert all(start_date <= row["date"] <= end_date for row in data["trend"])
    def test_custom_range_delta_compares_immediately_previous_period(self, api_client):
        january = get_dashboard(api_client, start_date="2026-01-01", end_date="2026-01-31")
        december = get_dashboard(api_client, start_date="2025-12-01", end_date="2025-12-31")
        assert january.status_code == december.status_code == 200
        january_data, december_data = january.json(), december.json()
        current = january_data["totals"]["consultations"]
        previous = december_data["totals"]["consultations"]
        expected_delta = round(((current - previous) / previous) * 100, 1)
        assert january_data["totals"]["deltas"]["consultations"] == expected_delta


class TestDashboardInputValidation:
    """Dashboard query parameters reject malformed or contradictory filters."""

    def test_invalid_date_returns_validation_error(self, api_client):
        response = get_dashboard(api_client, start_date="not-a-date", end_date="2026-01-31")
        assert response.status_code == 422
        assert "detail" in response.json()

    def test_reversed_date_range_returns_validation_error(self, api_client):
        response = get_dashboard(api_client, start_date="2026-01-31", end_date="2026-01-01")
        assert response.status_code == 422
        assert "detail" in response.json()

    def test_unknown_preset_returns_validation_error(self, api_client):
        response = get_dashboard(api_client, preset="nonsense")
        assert response.status_code == 422
        assert "detail" in response.json()
