from fastapi import FastAPI, APIRouter, Query, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import uuid
import logging
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta, date
import random


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ================= MOCK TIME SERIES FOR DASHBOARD ==================
_random = random.Random(42)

def _generate_daily_series(days: int = 400):
    today = datetime.now(timezone.utc).date()
    series = []
    for i in range(days):
        d = today - timedelta(days=(days - 1 - i))
        base_users = 20 + i * 0.6
        weekday_boost = 1.25 if d.weekday() in (5, 6) else 1.0
        new_users = int(base_users * weekday_boost + _random.randint(-6, 12))
        new_gurujis = max(0, int(new_users * 0.06 + _random.randint(-1, 2)))
        consultations = int(new_users * 2.4 * weekday_boost + _random.randint(-10, 20))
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


# ================= SEED DATA FOR GURUJIS ==================
UNSPLASH = {
    "male1":   "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "male2":   "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "male3":   "https://images.unsplash.com/photo-1552058544-f2b08422138a?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "male4":   "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "male5":   "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "male6":   "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "female1": "https://images.unsplash.com/photo-1580489944761-15a19d654956?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "female2": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "female3": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "female4": "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "aadhaar": "https://images.unsplash.com/photo-1554224155-6726b3ff858f?crop=entropy&cs=srgb&fm=jpg&q=80&w=600",
    "pan":     "https://images.unsplash.com/photo-1616077167555-53155f88fe58?crop=entropy&cs=srgb&fm=jpg&q=80&w=600",
    "cert":    "https://images.unsplash.com/photo-1606326608606-aa0b62935f2b?crop=entropy&cs=srgb&fm=jpg&q=80&w=600",
    "product1":"https://images.unsplash.com/photo-1518709268805-4e9042af9f23?crop=entropy&cs=srgb&fm=jpg&q=80&w=300",
    "product2":"https://images.unsplash.com/photo-1602928321679-560bb453f190?crop=entropy&cs=srgb&fm=jpg&q=80&w=300",
    "product3":"https://images.unsplash.com/photo-1610488294211-46e5f70b0223?crop=entropy&cs=srgb&fm=jpg&q=80&w=300",
    "product4":"https://images.unsplash.com/photo-1571079570759-18c87ec8f2b8?crop=entropy&cs=srgb&fm=jpg&q=80&w=300",
    "user1":   "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "user2":   "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "user3":   "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "user4":   "https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
}

USER_NAMES = [
    ("Aarav Sharma", "user1"), ("Priya Patel", "user2"), ("Rohan Verma", "user3"),
    ("Ishita Rao", "user4"), ("Kabir Singh", "user1"), ("Ananya Nair", "user2"),
    ("Vihaan Gupta", "user3"), ("Sara Fernandes", "user4"), ("Nikhil Menon", "user1"),
    ("Meera Chatterjee", "user2"), ("Aditya Kulkarni", "user3"), ("Riya Deshmukh", "user4"),
    ("Karan Malhotra", "user1"), ("Diya Kapoor", "user2"), ("Arjun Reddy", "user3"),
]

REVIEW_MESSAGES = [
    "Excellent guidance — his predictions came true. Very calm and patient.",
    "Very knowledgeable and to the point. Would consult again.",
    "Helped me with my career confusion. Thank you Guruji!",
    "Good session, though I expected slightly more depth.",
    "Truly a blessing. Feeling much clearer after the reading.",
    "Amazing consultation, felt very reassured.",
    "Insightful and honest. Recommended.",
    "Not bad, but the session felt rushed.",
    "Explained everything about my kundli in detail. 10/10.",
    "Great vibes and very positive person.",
]

PRODUCTS = [
    ("Rudraksha Mala 108 Beads", "product1", 1499),
    ("Panchmukhi Yantra (Copper)", "product2", 2299),
    ("Sphatik Shiv Lingam",        "product3", 3499),
    ("Vedic Astrology Book Set",   "product4", 899),
    ("Copper Kalash for Puja",     "product2", 1199),
    ("Handmade Brass Diya (Pair)", "product1", 649),
]

CITIES = [
    "MG Road, Bengaluru 560001",
    "Andheri West, Mumbai 400058",
    "Sector 18, Noida 201301",
    "Anna Nagar, Chennai 600040",
    "Salt Lake, Kolkata 700091",
    "Banjara Hills, Hyderabad 500034",
    "Aundh, Pune 411007",
    "C-Scheme, Jaipur 302001",
]

PENDING_GURUJIS = [
    {"name": "Pandit Suresh Bhatt",    "photo": UNSPLASH["male3"],   "phone": "+91 98452 21134", "specialty": "Vedic Astrology"},
    {"name": "Acharya Nirmala Trivedi","photo": UNSPLASH["female2"], "phone": "+91 98204 87621", "specialty": "Tarot"},
    {"name": "Guru Ashwin Bhargav",    "photo": UNSPLASH["male4"],   "phone": "+91 90045 12987", "specialty": "Numerology"},
    {"name": "Pandit Harish Rao",      "photo": UNSPLASH["male5"],   "phone": "+91 91765 33412", "specialty": "Palmistry"},
    {"name": "Acharya Kavita Deshpande","photo":UNSPLASH["female3"], "phone": "+91 99885 21207", "specialty": "Vastu Shastra"},
    {"name": "Guru Manas Ghosh",       "photo": UNSPLASH["male6"],   "phone": "+91 98304 11298", "specialty": "Nadi Astrology"},
    {"name": "Acharya Poonam Saluja",  "photo": UNSPLASH["female4"], "phone": "+91 97854 66713", "specialty": "Face Reading"},
    {"name": "Pandit Vinay Deshmukh",  "photo": UNSPLASH["male1"],   "phone": "+91 89765 33280", "specialty": "Kundli & Match"},
]

APPROVED_GURUJIS = [
    {"name": "Pandit Rakesh Joshi",    "photo": UNSPLASH["male1"],   "phone": "+91 98456 21345", "specialty": "Vedic Astrology",    "rate_chat": 18, "rate_call": 30, "rate_video": 55},
    {"name": "Acharya Meera Iyer",     "photo": UNSPLASH["female1"], "phone": "+91 98211 76432", "specialty": "Tarot & Numerology", "rate_chat": 20, "rate_call": 35, "rate_video": 60},
    {"name": "Guru Devendra Nath",     "photo": UNSPLASH["male2"],   "phone": "+91 90032 88712", "specialty": "Palmistry",          "rate_chat": 15, "rate_call": 25, "rate_video": 45},
    {"name": "Acharya Vandana Kapoor", "photo": UNSPLASH["female2"], "phone": "+91 99871 22415", "specialty": "Vastu",              "rate_chat": 22, "rate_call": 38, "rate_video": 65},
    {"name": "Guru Yashwant Bhat",     "photo": UNSPLASH["male3"],   "phone": "+91 91230 55887", "specialty": "Nadi Astrology",     "rate_chat": 19, "rate_call": 32, "rate_video": 58},
    {"name": "Pandit Harivansh Ojha",  "photo": UNSPLASH["male4"],   "phone": "+91 98332 87614", "specialty": "Kundli & Match",     "rate_chat": 16, "rate_call": 28, "rate_video": 50},
    {"name": "Acharya Sanchita Ray",   "photo": UNSPLASH["female3"], "phone": "+91 97445 61128", "specialty": "Reiki & Healing",    "rate_chat": 25, "rate_call": 42, "rate_video": 70},
    {"name": "Guru Bhavesh Modi",      "photo": UNSPLASH["male5"],   "phone": "+91 89765 12930", "specialty": "Face Reading",       "rate_chat": 14, "rate_call": 24, "rate_video": 42},
    {"name": "Acharya Radhika Sinha",  "photo": UNSPLASH["female4"], "phone": "+91 99887 44210", "specialty": "Tarot",              "rate_chat": 21, "rate_call": 36, "rate_video": 62},
    {"name": "Pandit Ramesh Iyengar",  "photo": UNSPLASH["male6"],   "phone": "+91 98761 24580", "specialty": "Prashna Kundli",     "rate_chat": 17, "rate_call": 29, "rate_video": 52},
]

CONSULT_TYPES = ["chat", "call", "video"]


def _rand_aadhaar(rng: random.Random) -> str:
    return f"{rng.randint(1000,9999)} {rng.randint(1000,9999)} {rng.randint(1000,9999)}"


def _rand_pan(rng: random.Random) -> str:
    letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    return "".join(rng.choice(letters) for _ in range(5)) + f"{rng.randint(1000,9999)}" + rng.choice(letters)


async def _seed_gurujis():
    """Idempotent seed. Only inserts if collections empty."""
    if await db.gurujis.count_documents({}) > 0:
        return

    rng = random.Random(1337)
    now = datetime.now(timezone.utc)

    # Pending gurujis (recent registrations)
    for i, g in enumerate(PENDING_GURUJIS):
        gid = str(uuid.uuid4())
        registered_at = now - timedelta(days=i, hours=rng.randint(0, 20))
        await db.gurujis.insert_one({
            "id": gid,
            "name": g["name"],
            "photo": g["photo"],
            "phone": g["phone"],
            "specialty": g["specialty"],
            "aadhaar_number": _rand_aadhaar(rng),
            "aadhaar_image": UNSPLASH["aadhaar"],
            "aadhaar_approved": False,
            "pan_number": _rand_pan(rng),
            "pan_image": UNSPLASH["pan"],
            "pan_approved": False,
            "cert_image": UNSPLASH["cert"],
            "cert_approved": False,
            "rate_chat": rng.randint(12, 22),
            "rate_call": rng.randint(22, 40),
            "rate_video": rng.randint(40, 65),
            "status": "pending",
            "registered_at": registered_at.isoformat(),
        })

    # Approved gurujis
    approved_ids = []
    for i, g in enumerate(APPROVED_GURUJIS):
        gid = str(uuid.uuid4())
        approved_ids.append((gid, g))
        registered_at = now - timedelta(days=rng.randint(60, 400))
        await db.gurujis.insert_one({
            "id": gid,
            "name": g["name"],
            "photo": g["photo"],
            "phone": g["phone"],
            "specialty": g["specialty"],
            "aadhaar_number": _rand_aadhaar(rng),
            "aadhaar_image": UNSPLASH["aadhaar"],
            "aadhaar_approved": True,
            "pan_number": _rand_pan(rng),
            "pan_image": UNSPLASH["pan"],
            "pan_approved": True,
            "cert_image": UNSPLASH["cert"],
            "cert_approved": True,
            "rate_chat": g["rate_chat"],
            "rate_call": g["rate_call"],
            "rate_video": g["rate_video"],
            "status": "approved",
            "registered_at": registered_at.isoformat(),
            "approved_at": (registered_at + timedelta(days=1)).isoformat(),
        })

    # Reviews
    reviews_bulk = []
    for gid, g in approved_ids:
        n = rng.randint(4, 9)
        for _ in range(n):
            u = rng.choice(USER_NAMES)
            reviews_bulk.append({
                "id": str(uuid.uuid4()),
                "guruji_id": gid,
                "user_name": u[0],
                "user_avatar": UNSPLASH[u[1]],
                "rating": rng.choice([3, 4, 4, 4, 5, 5, 5, 5]),
                "message": rng.choice(REVIEW_MESSAGES),
                "at": (now - timedelta(days=rng.randint(1, 120))).isoformat(),
            })
    if reviews_bulk:
        await db.reviews.insert_many(reviews_bulk)

    # Orders (for approved gurujis)
    orders_bulk = []
    order_seq = 90210
    for gid, g in approved_ids:
        for _ in range(rng.randint(2, 5)):
            p = rng.choice(PRODUCTS)
            ordered = now - timedelta(days=rng.randint(1, 90))
            status = rng.choices(["Delivered", "Shipped", "Processing"], weights=[6, 2, 2])[0]
            order_seq += 1
            orders_bulk.append({
                "id": str(uuid.uuid4()),
                "order_id": f"ORD-{order_seq}",
                "guruji_id": gid,
                "product_name": p[0],
                "product_image": UNSPLASH[p[1]],
                "amount": p[2],
                "payment_mode": rng.choice(["PAID", "COD"]),
                "status": status,
                "address": rng.choice(CITIES),
                "ordered_at": ordered.isoformat(),
            })
    if orders_bulk:
        await db.orders.insert_many(orders_bulk)

    # Consultations (across last 90 days)
    consults_bulk = []
    consult_seq = 10000
    for gid, g in approved_ids:
        n = rng.randint(18, 45)
        for _ in range(n):
            c_type = rng.choices(CONSULT_TYPES, weights=[5, 4, 2])[0]
            duration = rng.randint(6, 55)
            rate = g[f"rate_{c_type}"]
            amount = duration * rate
            started = now - timedelta(days=rng.randint(0, 90), hours=rng.randint(0, 23), minutes=rng.randint(0, 59))
            paid = rng.random() < 0.65  # 65% already paid
            u = rng.choice(USER_NAMES)
            consult_seq += 1
            consults_bulk.append({
                "id": str(uuid.uuid4()),
                "consult_id": f"CN-{consult_seq}",
                "guruji_id": gid,
                "guruji_name": g["name"],
                "guruji_photo": g["photo"],
                "user_name": u[0],
                "user_avatar": UNSPLASH[u[1]],
                "type": c_type,
                "duration_min": duration,
                "per_minute_rate": rate,
                "amount": amount,
                "paid": paid,
                "started_at": started.isoformat(),
            })
    if consults_bulk:
        await db.consultations.insert_many(consults_bulk)


@app.on_event("startup")
async def on_startup():
    await _seed_gurujis()


# ==================== HELPERS ====================
def _clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


def _parse_date(value: Optional[str], field: str) -> Optional[date]:
    if value is None:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=422, detail=f"{field} must be an ISO date YYYY-MM-DD")


def _date_query(field: str, s: Optional[date], e: Optional[date]) -> dict:
    q = {}
    if s:
        q.setdefault(field, {})["$gte"] = s.isoformat()
    if e:
        q.setdefault(field, {})["$lte"] = e.isoformat() + "T23:59:59.999999+00:00"
    return q


ALLOWED_PRESETS = {"all_time", "today", "7d", "30d", "90d"}


# ==================== DASHBOARD ====================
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


_TOP_GURUJIS = [
    {"name": "Pandit Rakesh Joshi",    "specialty": "Vedic Astrology",   "rating": 4.9, "consultations": 1284, "earnings": 384000, "status": "Online"},
    {"name": "Acharya Meera Iyer",     "specialty": "Tarot & Numerology","rating": 4.8, "consultations": 1102, "earnings": 331000, "status": "Consult"},
    {"name": "Guru Devendra Nath",     "specialty": "Palmistry",         "rating": 4.7, "consultations": 968,  "earnings": 289000, "status": "Online"},
    {"name": "Acharya Vandana Kapoor", "specialty": "Vastu",             "rating": 4.7, "consultations": 812,  "earnings": 243000, "status": "Offline"},
    {"name": "Guru Yashwant Bhat",     "specialty": "Nadi Astrology",    "rating": 4.6, "consultations": 741,  "earnings": 221000, "status": "Online"},
]

_RECENT_CONSULTATIONS_MOCK = [
    {"id": "CN-10241", "user": "Aarav Sharma",   "guruji": "Pandit Rakesh Joshi",   "topic": "Career",       "duration_min": 24, "amount": 720,  "status": "Completed",  "at": "2 min ago"},
    {"id": "CN-10240", "user": "Priya Patel",    "guruji": "Acharya Meera Iyer",    "topic": "Love & Marriage","duration_min": 41,"amount": 1240, "status": "Completed",  "at": "12 min ago"},
    {"id": "CN-10239", "user": "Rohan Verma",    "guruji": "Guru Devendra Nath",    "topic": "Business",     "duration_min": 15, "amount": 450,  "status": "Refunded",   "at": "34 min ago"},
    {"id": "CN-10238", "user": "Ishita Rao",     "guruji": "Pandit Rakesh Joshi",   "topic": "Health",       "duration_min": 33, "amount": 990,  "status": "Completed",  "at": "1 hr ago"},
    {"id": "CN-10237", "user": "Kabir Singh",    "guruji": "Acharya Vandana Kapoor","topic": "Family",       "duration_min": 19, "amount": 570,  "status": "Ongoing",    "at": "1 hr ago"},
    {"id": "CN-10236", "user": "Ananya Nair",    "guruji": "Guru Yashwant Bhat",    "topic": "Career",       "duration_min": 27, "amount": 810,  "status": "Completed",  "at": "2 hr ago"},
    {"id": "CN-10235", "user": "Vihaan Gupta",   "guruji": "Acharya Meera Iyer",    "topic": "Finance",      "duration_min": 22, "amount": 660,  "status": "Completed",  "at": "3 hr ago"},
    {"id": "CN-10234", "user": "Sara Fernandes", "guruji": "Pandit Rakesh Joshi",   "topic": "Marriage",     "duration_min": 55, "amount": 1650, "status": "Completed",  "at": "4 hr ago"},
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


@api_router.get("/")
async def root():
    return {"message": "AstroTalk Admin API"}


@api_router.get("/dashboard", response_model=DashboardResponse)
async def get_dashboard(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    preset: Optional[str] = Query(None),
):
    if preset is not None and preset not in ALLOWED_PRESETS:
        raise HTTPException(status_code=422, detail=f"preset must be one of {sorted(ALLOWED_PRESETS)}")
    s_date = _parse_date(start_date, "start_date")
    e_date = _parse_date(end_date, "end_date")
    if s_date and e_date and s_date > e_date:
        raise HTTPException(status_code=422, detail="start_date must be <= end_date")

    today = datetime.now(timezone.utc).date()
    if preset == "all_time":
        s_date, e_date, range_label = None, None, "All Time"
    elif preset == "today":
        s_date, e_date, range_label = today, today, "Today"
    elif preset == "7d":
        s_date, e_date, range_label = today - timedelta(days=6), today, "Last 7 days"
    elif preset == "30d":
        s_date, e_date, range_label = today - timedelta(days=29), today, "Last 30 days"
    elif preset == "90d":
        s_date, e_date, range_label = today - timedelta(days=89), today, "Last 90 days"
    else:
        range_label = f"{s_date.isoformat()} to {e_date.isoformat()}" if s_date and e_date else "All Time"

    filtered = _filter_series_between(s_date, e_date)
    totals = {
        "users": sum(r["new_users"] for r in filtered) + 4820,
        "gurujis": sum(r["new_gurujis"] for r in filtered) + 128,
        "consultations": sum(r["consultations"] for r in filtered),
        "earnings": sum(r["earnings"] for r in filtered),
        "complaints": sum(r["complaints"] for r in filtered),
    }
    if s_date and e_date:
        window_days = (e_date - s_date).days + 1
        prev = _filter_series_between(s_date - timedelta(days=window_days), s_date - timedelta(days=1))
        def _s(arr, k): return sum(r[k] for r in arr) or 1
        deltas = {
            "users":         round(((_s(filtered, "new_users")     - _s(prev, "new_users"))     / _s(prev, "new_users"))     * 100, 1),
            "gurujis":       round(((_s(filtered, "new_gurujis")   - _s(prev, "new_gurujis"))   / _s(prev, "new_gurujis"))   * 100, 1),
            "consultations": round(((_s(filtered, "consultations") - _s(prev, "consultations")) / _s(prev, "consultations")) * 100, 1),
            "earnings":      round(((_s(filtered, "earnings")      - _s(prev, "earnings"))      / _s(prev, "earnings"))      * 100, 1),
            "complaints":    round(((_s(filtered, "complaints")    - _s(prev, "complaints"))    / _s(prev, "complaints"))    * 100, 1),
        }
    else:
        deltas = {"users": None, "gurujis": None, "consultations": None, "earnings": None, "complaints": None}
    totals["deltas"] = deltas
    step = max(1, len(filtered) // 60)
    trend = filtered[::step]
    topic_split = [
        {"topic": "Career", "value": 32}, {"topic": "Marriage", "value": 24},
        {"topic": "Finance", "value": 18}, {"topic": "Health", "value": 14},
        {"topic": "Family", "value": 12},
    ]
    return DashboardResponse(
        range_label=range_label,
        start_date=(s_date.isoformat() if s_date else _DAILY[0]["date"]),
        end_date=(e_date.isoformat() if e_date else _DAILY[-1]["date"]),
        totals=totals, trend=trend, top_gurujis=_TOP_GURUJIS,
        recent_consultations=_RECENT_CONSULTATIONS_MOCK, topic_split=topic_split,
    )


# ==================== GURUJIS ====================
def _validate_range(start_date, end_date):
    s = _parse_date(start_date, "start_date")
    e = _parse_date(end_date, "end_date")
    if s and e and s > e:
        raise HTTPException(status_code=422, detail="start_date must be <= end_date")
    return s, e


@api_router.get("/gurujis/pending")
async def list_pending(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
):
    s, e = _validate_range(start_date, end_date)
    q = {"status": "pending"}
    q.update(_date_query("registered_at", s, e))
    rows = await db.gurujis.find(q, {"_id": 0}).sort("registered_at", -1).to_list(1000)
    return {"items": rows, "total": len(rows)}


@api_router.post("/gurujis/{guruji_id}/approve")
async def approve_guruji(guruji_id: str):
    existing = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "status": 1})
    if not existing:
        raise HTTPException(status_code=404, detail="Guruji not found")
    if existing.get("status") != "pending":
        raise HTTPException(status_code=409, detail=f"Cannot approve — current status is {existing.get('status')}")
    res = await db.gurujis.update_one(
        {"id": guruji_id, "status": "pending"},
        {"$set": {
            "status": "approved",
            "aadhaar_approved": True,
            "cert_approved": True,
            "approved_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    if res.modified_count == 0:
        raise HTTPException(status_code=409, detail="Status changed concurrently; refresh and retry")
    return {"ok": True, "status": "approved"}


@api_router.post("/gurujis/{guruji_id}/reject")
async def reject_guruji(guruji_id: str):
    existing = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "status": 1})
    if not existing:
        raise HTTPException(status_code=404, detail="Guruji not found")
    if existing.get("status") != "pending":
        raise HTTPException(status_code=409, detail=f"Cannot reject — current status is {existing.get('status')}")
    res = await db.gurujis.update_one(
        {"id": guruji_id, "status": "pending"},
        {"$set": {"status": "rejected", "rejected_at": datetime.now(timezone.utc).isoformat()}},
    )
    if res.modified_count == 0:
        raise HTTPException(status_code=409, detail="Status changed concurrently; refresh and retry")
    return {"ok": True, "status": "rejected"}


class DocToggle(BaseModel):
    approved: bool


@api_router.post("/gurujis/{guruji_id}/documents/{doc_type}")
async def toggle_document(guruji_id: str, doc_type: Literal["aadhaar", "pan", "certification"], body: DocToggle):
    field_map = {"aadhaar": "aadhaar_approved", "pan": "pan_approved", "certification": "cert_approved"}
    res = await db.gurujis.update_one({"id": guruji_id}, {"$set": {field_map[doc_type]: body.approved}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Guruji not found")
    return {"ok": True, "doc_type": doc_type, "approved": body.approved}


@api_router.post("/gurujis/{guruji_id}/blacklist")
async def blacklist_guruji(guruji_id: str):
    existing = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "status": 1})
    if not existing:
        raise HTTPException(status_code=404, detail="Guruji not found")
    if existing.get("status") != "approved":
        raise HTTPException(status_code=409, detail=f"Only approved gurujis can be blacklisted (current: {existing.get('status')})")
    res = await db.gurujis.update_one(
        {"id": guruji_id, "status": "approved"},
        {"$set": {"status": "blacklisted", "blacklisted_at": datetime.now(timezone.utc).isoformat()}},
    )
    if res.modified_count == 0:
        raise HTTPException(status_code=409, detail="Status changed concurrently; refresh and retry")
    return {"ok": True, "status": "blacklisted"}


@api_router.post("/gurujis/{guruji_id}/unblacklist")
async def unblacklist_guruji(guruji_id: str):
    existing = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "status": 1})
    if not existing:
        raise HTTPException(status_code=404, detail="Guruji not found")
    if existing.get("status") != "blacklisted":
        raise HTTPException(status_code=409, detail=f"Guruji is not blacklisted (current: {existing.get('status')})")
    res = await db.gurujis.update_one(
        {"id": guruji_id, "status": "blacklisted"},
        {"$set": {"status": "approved"}, "$unset": {"blacklisted_at": ""}},
    )
    if res.modified_count == 0:
        raise HTTPException(status_code=409, detail="Status changed concurrently; refresh and retry")
    return {"ok": True, "status": "approved"}


@api_router.get("/gurujis/blacklisted")
async def list_blacklisted():
    rows = await db.gurujis.find({"status": "blacklisted"}, {"_id": 0}).sort("blacklisted_at", -1).to_list(1000)
    for r in rows:
        agg = await db.consultations.aggregate([
            {"$match": {"guruji_id": r["id"]}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}, "count": {"$sum": 1}}},
        ]).to_list(1)
        r["total_earnings"] = agg[0]["total"] if agg else 0
        r["total_consultations"] = agg[0]["count"] if agg else 0
    return {"items": rows, "total": len(rows)}


@api_router.get("/gurujis")
async def list_gurujis(search: Optional[str] = Query(None)):
    q = {"status": "approved"}
    if search:
        q["name"] = {"$regex": search, "$options": "i"}
    rows = await db.gurujis.find(q, {"_id": 0}).sort("name", 1).to_list(1000)
    # attach aggregates
    for r in rows:
        agg = await db.consultations.aggregate([
            {"$match": {"guruji_id": r["id"]}},
            {"$group": {"_id": None, "total": {"$sum": "$amount"}, "count": {"$sum": 1}}},
        ]).to_list(1)
        r["total_earnings"] = agg[0]["total"] if agg else 0
        r["total_consultations"] = agg[0]["count"] if agg else 0
        rev = await db.reviews.aggregate([
            {"$match": {"guruji_id": r["id"]}},
            {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
        ]).to_list(1)
        r["avg_rating"] = round(rev[0]["avg"], 1) if rev else 0
        r["review_count"] = rev[0]["count"] if rev else 0
    return {"items": rows, "total": len(rows)}


@api_router.get("/gurujis/{guruji_id}")
async def get_guruji(guruji_id: str):
    g = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0})
    if not g:
        raise HTTPException(status_code=404, detail="Guruji not found")

    agg = await db.consultations.aggregate([
        {"$match": {"guruji_id": guruji_id}},
        {"$group": {"_id": None,
                    "total": {"$sum": "$amount"},
                    "paid":  {"$sum": {"$cond": ["$paid", "$amount", 0]}},
                    "unpaid":{"$sum": {"$cond": ["$paid", 0, "$amount"]}},
                    "count": {"$sum": 1}}},
    ]).to_list(1)
    if agg:
        g["total_earnings"] = agg[0]["total"]
        g["total_paid"]     = agg[0]["paid"]
        g["total_unpaid"]   = agg[0]["unpaid"]
        g["total_consultations"] = agg[0]["count"]
    else:
        g.update({"total_earnings": 0, "total_paid": 0, "total_unpaid": 0, "total_consultations": 0})

    rev = await db.reviews.aggregate([
        {"$match": {"guruji_id": guruji_id}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]).to_list(1)
    g["avg_rating"]   = round(rev[0]["avg"], 1) if rev else 0
    g["review_count"] = rev[0]["count"] if rev else 0
    return g


@api_router.get("/gurujis/{guruji_id}/reviews")
async def guruji_reviews(guruji_id: str):
    rows = await db.reviews.find({"guruji_id": guruji_id}, {"_id": 0}).sort("at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


@api_router.get("/gurujis/{guruji_id}/orders")
async def guruji_orders(
    guruji_id: str,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
):
    s, e = _validate_range(start_date, end_date)
    q = {"guruji_id": guruji_id}
    q.update(_date_query("ordered_at", s, e))
    rows = await db.orders.find(q, {"_id": 0}).sort("ordered_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


CONSULT_FILTER = Literal["all", "chat", "call", "video"]


@api_router.get("/gurujis/{guruji_id}/consultations")
async def guruji_consultations(
    guruji_id: str,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    type: CONSULT_FILTER = "all",
):
    s, e = _validate_range(start_date, end_date)
    q = {"guruji_id": guruji_id}
    if type != "all":
        q["type"] = type
    q.update(_date_query("started_at", s, e))
    rows = await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(1000)
    return {"items": rows, "total": len(rows)}


@api_router.get("/consultations")
async def all_consultations(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    type: CONSULT_FILTER = "all",
):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if type != "all":
        q["type"] = type
    q.update(_date_query("started_at", s, e))
    # only from approved gurujis
    approved_ids = [g["id"] async for g in db.gurujis.find({"status": "approved"}, {"id": 1, "_id": 0})]
    q["guruji_id"] = {"$in": approved_ids}
    rows = await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(2000)
    totals = {
        "total": len(rows),
        "amount": sum(r["amount"] for r in rows),
        "paid": sum(r["amount"] for r in rows if r.get("paid")),
        "unpaid": sum(r["amount"] for r in rows if not r.get("paid")),
    }
    return {"items": rows, "totals": totals}


class PaidToggle(BaseModel):
    paid: bool


@api_router.post("/consultations/{consult_id}/paid")
async def set_paid(consult_id: str, body: PaidToggle):
    res = await db.consultations.update_one({"id": consult_id}, {"$set": {"paid": body.paid}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Consultation not found")
    return {"ok": True, "paid": body.paid}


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
