from fastapi import FastAPI, APIRouter, Query, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta, date
import random


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection (kept ready for future real data)
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------------------- MOCK DATA GENERATION ----------------------
# Deterministic-ish mock data spanning the last 12 months.
# The dashboard supports filtering by date range.

_random = random.Random(42)

def _generate_daily_series(days: int = 400):
    """Generate a per-day synthetic series covering the last `days` days."""
    today = datetime.now(timezone.utc).date()
    series = []
    for i in range(days):
        d = today - timedelta(days=(days - 1 - i))
        # gentle upward trend + weekday seasonality + noise
        base_users = 20 + i * 0.6
        weekday_boost = 1.25 if d.weekday() in (5, 6) else 1.0
        new_users = int(base_users * weekday_boost + _random.randint(-6, 12))
        new_gurujis = max(0, int(new_users * 0.06 + _random.randint(-1, 2)))
        consultations = int(new_users * 2.4 * weekday_boost + _random.randint(-10, 20))
        # earnings in INR (₹): each consultation avg 320 INR
        earnings = int(consultations * (280 + _random.randint(-40, 90)))
        complaints = max(0, int(consultations * 0.014 + _random.randint(-1, 2)))
        series.append({
            "date": d.isoformat(),
            "new_users": max(0, new_users),
            "new_gurujis": new_gurujis,
            "consultations": max(0, consultations),
            "earnings": max(0, earnings),
            "complaints": complaints,
        })
    return series


_DAILY = _generate_daily_series(400)

_RECENT_CONSULTATIONS = [
    {"id": "CN-10241", "user": "Aarav Sharma",   "guruji": "Pandit Rakesh Joshi",   "topic": "Career",       "duration_min": 24, "amount": 720,  "status": "Completed",  "at": "2 min ago"},
    {"id": "CN-10240", "user": "Priya Patel",    "guruji": "Acharya Meera Iyer",    "topic": "Love & Marriage","duration_min": 41,"amount": 1240, "status": "Completed",  "at": "12 min ago"},
    {"id": "CN-10239", "user": "Rohan Verma",    "guruji": "Guru Devendra Nath",    "topic": "Business",     "duration_min": 15, "amount": 450,  "status": "Refunded",   "at": "34 min ago"},
    {"id": "CN-10238", "user": "Ishita Rao",     "guruji": "Pandit Rakesh Joshi",   "topic": "Health",       "duration_min": 33, "amount": 990,  "status": "Completed",  "at": "1 hr ago"},
    {"id": "CN-10237", "user": "Kabir Singh",    "guruji": "Acharya Vandana Kapoor","topic": "Family",       "duration_min": 19, "amount": 570,  "status": "Ongoing",    "at": "1 hr ago"},
    {"id": "CN-10236", "user": "Ananya Nair",    "guruji": "Guru Yashwant Bhat",    "topic": "Career",       "duration_min": 27, "amount": 810,  "status": "Completed",  "at": "2 hr ago"},
    {"id": "CN-10235", "user": "Vihaan Gupta",   "guruji": "Acharya Meera Iyer",    "topic": "Finance",      "duration_min": 22, "amount": 660,  "status": "Completed",  "at": "3 hr ago"},
    {"id": "CN-10234", "user": "Sara Fernandes", "guruji": "Pandit Rakesh Joshi",   "topic": "Marriage",     "duration_min": 55, "amount": 1650, "status": "Completed",  "at": "4 hr ago"},
]

_TOP_GURUJIS = [
    {"name": "Pandit Rakesh Joshi",    "specialty": "Vedic Astrology",   "rating": 4.9, "consultations": 1284, "earnings": 384000, "status": "Online"},
    {"name": "Acharya Meera Iyer",     "specialty": "Tarot & Numerology","rating": 4.8, "consultations": 1102, "earnings": 331000, "status": "Consult"},
    {"name": "Guru Devendra Nath",     "specialty": "Palmistry",         "rating": 4.7, "consultations": 968,  "earnings": 289000, "status": "Online"},
    {"name": "Acharya Vandana Kapoor", "specialty": "Vastu",             "rating": 4.7, "consultations": 812,  "earnings": 243000, "status": "Offline"},
    {"name": "Guru Yashwant Bhat",     "specialty": "Nadi Astrology",    "rating": 4.6, "consultations": 741,  "earnings": 221000, "status": "Online"},
]


class DashboardResponse(BaseModel):
    range_label: str
    start_date: str
    end_date: str
    totals: dict
    trend: List[dict]
    top_gurujis: List[dict]
    recent_consultations: List[dict]
    topic_split: List[dict]


def _filter_series_between(s: Optional[date], e: Optional[date]):
    if s is None and e is None:
        return _DAILY
    out = []
    for row in _DAILY:
        d = date.fromisoformat(row["date"])
        if s and d < s:
            continue
        if e and d > e:
            continue
        out.append(row)
    return out


def _parse_date(value: Optional[str], field: str) -> Optional[date]:
    if value is None:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"{field} must be an ISO date YYYY-MM-DD")


ALLOWED_PRESETS = {"all_time", "today", "7d", "30d", "90d"}


@api_router.get("/")
async def root():
    return {"message": "AstroTalk Admin API"}


@api_router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard(
    start_date: Optional[str] = Query(None, description="ISO date YYYY-MM-DD"),
    end_date: Optional[str] = Query(None, description="ISO date YYYY-MM-DD"),
    preset: Optional[str] = Query(None, description="all_time | today | 7d | 30d | 90d"),
):
    if preset is not None and preset not in ALLOWED_PRESETS:
        raise HTTPException(
            status_code=422,
            detail=f"preset must be one of {sorted(ALLOWED_PRESETS)}",
        )

    s_date = _parse_date(start_date, "start_date")
    e_date = _parse_date(end_date, "end_date")

    if s_date and e_date and s_date > e_date:
        raise HTTPException(status_code=422, detail="start_date must be <= end_date")

    today = datetime.now(timezone.utc).date()
    if preset == "all_time":
        s_date, e_date = None, None
        range_label = "All Time"
    elif preset == "today":
        s_date, e_date = today, today
        range_label = "Today"
    elif preset == "7d":
        s_date, e_date = today - timedelta(days=6), today
        range_label = "Last 7 days"
    elif preset == "30d":
        s_date, e_date = today - timedelta(days=29), today
        range_label = "Last 30 days"
    elif preset == "90d":
        s_date, e_date = today - timedelta(days=89), today
        range_label = "Last 90 days"
    else:
        if s_date and e_date:
            range_label = f"{s_date.isoformat()} to {e_date.isoformat()}"
        else:
            range_label = "All Time"

    filtered = _filter_series_between(s_date, e_date)

    totals = {
        "users": sum(r["new_users"] for r in filtered) + 4820,
        "gurujis": sum(r["new_gurujis"] for r in filtered) + 128,
        "consultations": sum(r["consultations"] for r in filtered),
        "earnings": sum(r["earnings"] for r in filtered),
        "complaints": sum(r["complaints"] for r in filtered),
    }

    # deltas vs immediately preceding equivalent window (relative to s_date)
    deltas = {}
    if s_date and e_date:
        window_days = (e_date - s_date).days + 1
        prev_end = s_date - timedelta(days=1)
        prev_start = prev_end - timedelta(days=window_days - 1)
        prev = _filter_series_between(prev_start, prev_end)

        def _sum(arr, k):
            return sum(r[k] for r in arr) or 1

        deltas = {
            "users":         round(((_sum(filtered, "new_users")     - _sum(prev, "new_users"))     / _sum(prev, "new_users"))     * 100, 1),
            "gurujis":       round(((_sum(filtered, "new_gurujis")   - _sum(prev, "new_gurujis"))   / _sum(prev, "new_gurujis"))   * 100, 1),
            "consultations": round(((_sum(filtered, "consultations") - _sum(prev, "consultations")) / _sum(prev, "consultations")) * 100, 1),
            "earnings":      round(((_sum(filtered, "earnings")      - _sum(prev, "earnings"))      / _sum(prev, "earnings"))      * 100, 1),
            "complaints":    round(((_sum(filtered, "complaints")    - _sum(prev, "complaints"))    / _sum(prev, "complaints"))    * 100, 1),
        }
    else:
        # All Time — no meaningful previous window
        deltas = {"users": None, "gurujis": None, "consultations": None, "earnings": None, "complaints": None}

    totals["deltas"] = deltas

    # downsample trend to at most ~60 points for chart clarity
    step = max(1, len(filtered) // 60)
    trend = filtered[::step]

    topic_split = [
        {"topic": "Career",   "value": 32},
        {"topic": "Marriage", "value": 24},
        {"topic": "Finance",  "value": 18},
        {"topic": "Health",   "value": 14},
        {"topic": "Family",   "value": 12},
    ]

    return DashboardResponse(
        range_label=range_label,
        start_date=(s_date.isoformat() if s_date else _DAILY[0]["date"]),
        end_date=(e_date.isoformat() if e_date else _DAILY[-1]["date"]),
        totals=totals,
        trend=trend,
        top_gurujis=_TOP_GURUJIS,
        recent_consultations=_RECENT_CONSULTATIONS,
        topic_split=topic_split,
    )


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
