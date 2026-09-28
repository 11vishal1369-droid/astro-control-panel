from fastapi import FastAPI, APIRouter, Query, HTTPException, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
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
    "cert":    "https://images.unsplash.com/photo-1606326608606-aa0b62935f2b?crop=entropy&cs=srgb&fm=jpg&q=80&w=600",
    "product1":"https://picsum.photos/seed/mala/400/400",
    "product2":"https://picsum.photos/seed/yantra/400/400",
    "product3":"https://picsum.photos/seed/gems/400/400",
    "product4":"https://picsum.photos/seed/vedic/400/400",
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


def _gen_coupon_code(rng: random.Random) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "GURU-" + "".join(rng.choice(alphabet) for _ in range(6))


async def _ensure_guruji_coupon(guruji: dict) -> dict:
    existing = await db.guruji_coupons.find_one({"guruji_id": guruji["id"]}, {"_id": 0})
    if existing:
        return existing
    rng = random.Random()
    while True:
        code = _gen_coupon_code(rng)
        if not await db.guruji_coupons.find_one({"code": code}, {"_id": 0}):
            break
    active = guruji.get("status") == "approved"
    doc = {
        "id": str(uuid.uuid4()),
        "code": code,
        "guruji_id": guruji["id"],
        "guruji_name": guruji.get("name", ""),
        "active": active,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.guruji_coupons.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}


async def _set_guruji_coupon_active(guruji_id: str, active: bool):
    await db.guruji_coupons.update_one({"guruji_id": guruji_id}, {"$set": {"active": active}})


async def _seed_gurujis():
    """Idempotent dummy seed. Only inserts if collections empty."""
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
    # Auto-generate coupon for every guruji (idempotent). Approved => active.
    async for g in db.gurujis.find({}, {"_id": 0, "id": 1, "name": 1, "status": 1}):
        await _ensure_guruji_coupon(g)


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
    existing = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "status": 1, "name": 1})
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
    # Activate coupon (create if missing)
    await _ensure_guruji_coupon({"id": guruji_id, "name": existing.get("name", ""), "status": "approved"})
    await _set_guruji_coupon_active(guruji_id, True)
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
async def toggle_document(guruji_id: str, doc_type: Literal["aadhaar", "certification"], body: DocToggle):
    field_map = {"aadhaar": "aadhaar_approved", "certification": "cert_approved"}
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
    await _set_guruji_coupon_active(guruji_id, False)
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
    await _set_guruji_coupon_active(guruji_id, True)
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
        # match by name / phone / email / coupon code
        coupon_matches = [c["guruji_id"] async for c in db.guruji_coupons.find(
            {"code": {"$regex": re.escape(search), "$options": "i"}}, {"guruji_id": 1, "_id": 0}
        )]
        q["$or"] = [
            {"name":  {"$regex": re.escape(search), "$options": "i"}},
            {"phone": {"$regex": re.escape(search)}},
            {"email": {"$regex": re.escape(search), "$options": "i"}},
        ]
        if coupon_matches:
            q["$or"].append({"id": {"$in": coupon_matches}})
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

    # Compute per-consultation Payable (65%) totals
    payable_total   = round(g["total_earnings"] * GURUJI_PAYABLE_PCT / 100)
    payable_paid    = round(g["total_paid"]     * GURUJI_PAYABLE_PCT / 100)
    payable_unpaid  = round(g["total_unpaid"]   * GURUJI_PAYABLE_PCT / 100)
    g["payable_total"]  = payable_total
    g["payable_paid"]   = payable_paid
    g["payable_unpaid"] = payable_unpaid

    # Attach coupon + referral wallet summary
    coupon = await db.guruji_coupons.find_one({"guruji_id": guruji_id}, {"_id": 0})
    g["coupon"] = coupon
    refs = [e async for e in db.referral_earnings.find({"guruji_id": guruji_id}, {"_id": 0})]
    total_ref = round(sum(e["earning_amount"] for e in refs), 2)
    available_ref = round(sum(e["earning_amount"] for e in refs if not e.get("withdrawn_in")), 2)
    withdrawn_ref = round(total_ref - available_ref, 2)
    g["referral_total"]     = total_ref
    g["referral_available"] = available_ref
    g["referral_withdrawn"] = withdrawn_ref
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
    type: str = Query("all"),
    search: Optional[str] = Query(None),
):
    """Guruji activity feed.
    `type` can be one of: all | chat | call | video | referral.
    When `type == 'referral'` we return referral EARNINGS instead of consultations.
    """
    s, e = _validate_range(start_date, end_date)
    if type == "referral":
        q: dict = {"guruji_id": guruji_id}
        if search:
            q["$or"] = [
                {"user_name":    {"$regex": re.escape(search), "$options": "i"}},
                {"product_name": {"$regex": re.escape(search), "$options": "i"}},
                {"product_id":   {"$regex": re.escape(search), "$options": "i"}},
                {"coupon_code":  {"$regex": re.escape(search), "$options": "i"}},
                {"order_ref_id": {"$regex": re.escape(search), "$options": "i"}},
            ]
        q.update(_date_query("created_at", s, e))
        rows = await db.referral_earnings.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
        return {"kind": "referral", "items": rows, "total": len(rows),
                "referral_total_earning": round(sum(r["earning_amount"] for r in rows), 2)}
    q = {"guruji_id": guruji_id}
    if type in ("chat", "call", "video"):
        q["type"] = type
    if search:
        q["$or"] = [
            {"user_name":  {"$regex": re.escape(search), "$options": "i"}},
            {"consult_id": {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("started_at", s, e))
    rows = [_enrich_consult(r) for r in await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(1000)]
    return {"kind": "consultation", "items": rows, "total": len(rows)}


GURUJI_PAYABLE_PCT = 65  # fixed: guruji gets 65% of Total Earned (consultation)


def _enrich_consult(r: dict) -> dict:
    amt = r.get("amount", 0)
    r["total_earned"] = amt
    r["payable"] = round(amt * GURUJI_PAYABLE_PCT / 100)
    return r


@api_router.get("/consultations")
async def all_consultations(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    type: CONSULT_FILTER = "all",
    search: Optional[str] = Query(None),
):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if type != "all":
        q["type"] = type
    if search:
        q["$or"] = [
            {"guruji_name": {"$regex": re.escape(search), "$options": "i"}},
            {"user_name":   {"$regex": re.escape(search), "$options": "i"}},
            {"consult_id":  {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("started_at", s, e))
    approved_ids = [g["id"] async for g in db.gurujis.find({"status": "approved"}, {"id": 1, "_id": 0})]
    if search:
        # keep other and constraints
        q = {"$and": [q, {"guruji_id": {"$in": approved_ids}}]}
    else:
        q["guruji_id"] = {"$in": approved_ids}
    rows = [_enrich_consult(r) for r in await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(2000)]
    totals = {
        "total": len(rows),
        "amount":       sum(r["total_earned"] for r in rows),
        "total_earned": sum(r["total_earned"] for r in rows),
        "payable":      sum(r["payable"] for r in rows),
        "paid":         sum(r["payable"] for r in rows if r.get("paid")),
        "unpaid":       sum(r["payable"] for r in rows if not r.get("paid")),
    }
    return {"items": rows, "totals": totals}


class PaidToggle(BaseModel):
    paid: bool
    transaction_id: Optional[str] = None
    proof_url: Optional[str] = None


@api_router.post("/consultations/{consult_id}/paid")
async def set_paid(consult_id: str, body: PaidToggle):
    """Mark a consultation Paid / Unpaid.
    When paid=True, transaction_id AND proof_url are BOTH required.
    """
    if body.paid:
        if not (body.transaction_id and body.transaction_id.strip()):
            raise HTTPException(status_code=422, detail="Transaction ID is required to mark paid")
        if not (body.proof_url and body.proof_url.strip()):
            raise HTTPException(status_code=422, detail="Payment proof is required to mark paid")

    row = await db.consultations.find_one({"id": consult_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="Consultation not found")
    _enrich_consult(row)
    now_iso = datetime.now(timezone.utc).isoformat()

    if body.paid:
        update = {
            "paid": True,
            "payment_paid_at": now_iso,
            "payment_transaction_id": body.transaction_id.strip(),
            "payment_proof_url": body.proof_url.strip(),
            "payment_amount": row["payable"],
            "payment_total_earned": row["total_earned"],
        }
    else:
        update = {
            "paid": False,
            "payment_paid_at": None,
            "payment_transaction_id": None,
            "payment_proof_url": None,
        }
    await db.consultations.update_one({"id": consult_id}, {"$set": update})
    return {"ok": True, **update}


# ============================================================================
# EXTENDED DOMAIN: Users, Kundlis, Schedules, Payments, Payouts, Content, Bank
# ============================================================================

USER_SEED = [
    ("Aarav Sharma",     "+91 98765 41201", "aarav.sharma@example.com",   "user1"),
    ("Priya Patel",      "+91 90876 33211", "priya.patel@example.com",    "user2"),
    ("Rohan Verma",      "+91 91234 78654", "rohan.verma@example.com",    "user3"),
    ("Ishita Rao",       "+91 87654 33221", "ishita.rao@example.com",     "user4"),
    ("Kabir Singh",      "+91 99887 11205", "kabir.singh@example.com",    "user1"),
    ("Ananya Nair",      "+91 88776 55234", "ananya.nair@example.com",    "user2"),
    ("Vihaan Gupta",     "+91 90000 78122", "vihaan.gupta@example.com",   "user3"),
    ("Sara Fernandes",   "+91 91876 22011", "sara.fernandes@example.com", "user4"),
    ("Nikhil Menon",     "+91 98999 12234", "nikhil.menon@example.com",   "user1"),
    ("Meera Chatterjee", "+91 97776 22001", "meera.c@example.com",        "user2"),
    ("Aditya Kulkarni",  "+91 90987 65432", "aditya.k@example.com",       "user3"),
    ("Riya Deshmukh",    "+91 98700 55887", "riya.d@example.com",         "user4"),
    ("Karan Malhotra",   "+91 89901 11223", "karan.m@example.com",        "user1"),
    ("Diya Kapoor",      "+91 90112 33445", "diya.kapoor@example.com",    "user2"),
    ("Arjun Reddy",      "+91 98123 45678", "arjun.reddy@example.com",    "user3"),
    ("Devika Pillai",    "+91 97455 89012", "devika.p@example.com",       "user4"),
    ("Sahil Choudhary",  "+91 98220 14567", "sahil.c@example.com",        "user1"),
    ("Tanvi Bhatt",      "+91 90041 77823", "tanvi.bhatt@example.com",    "user2"),
    ("Manish Tiwari",    "+91 98870 33445", "manish.t@example.com",       "user3"),
    ("Kavya Reddy",      "+91 97654 22109", "kavya.r@example.com",        "user4"),
    ("Varun Malhotra",   "+91 96543 88712", "varun.m@example.com",        "user1"),
    ("Shreya Kulkarni",  "+91 98111 45678", "shreya.k@example.com",       "user2"),
    ("Amitabh Sen",      "+91 99002 34561", "amitabh.sen@example.com",    "user3"),
    ("Nandini Rao",      "+91 97890 12345", "nandini.r@example.com",      "user4"),
    ("Harsh Vardhan",    "+91 96455 78901", "harsh.v@example.com",        "user1"),
    ("Pooja Sharma",     "+91 98765 90876", "pooja.s@example.com",        "user2"),
    ("Rahul Nair",       "+91 97321 65409", "rahul.nair@example.com",     "user3"),
    ("Sneha Iyer",       "+91 98877 66554", "sneha.i@example.com",        "user4"),
    ("Vikram Chatterjee","+91 96123 44321", "vikram.c@example.com",       "user1"),
    ("Aarti Deshmukh",   "+91 95432 10987", "aarti.d@example.com",        "user2"),
]

BIRTH_CITIES = ["Mumbai","Delhi","Bengaluru","Pune","Kolkata","Chennai","Hyderabad","Ahmedabad","Jaipur","Lucknow"]
BANK_NAMES = ["HDFC Bank","ICICI Bank","State Bank of India","Axis Bank","Kotak Mahindra"]

BANNER_SEED_USER = [
    {"title": "Live Consultations 24/7", "subtitle": "Speak to a Guruji instantly", "image": "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200", "cta": "Talk Now", "link": "app://consult"},
    {"title": "Free Kundli Match",       "subtitle": "Check compatibility today", "image": "https://images.unsplash.com/photo-1608889825205-eebdb9fc5806?w=1200", "cta": "Match Now", "link": "app://kundli/matching"},
    {"title": "Rudraksha Sale — 30% off","subtitle": "Authentic 108-bead malas",   "image": "https://picsum.photos/seed/rudraksha-sale/1200/400", "cta": "Shop", "link": "app://shop"},
]
BANNER_SEED_GURUJI = [
    {"title": "Payout Runs Every Friday", "subtitle": "See your wallet for details", "image": "https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=1200", "cta": "View Wallet", "link": "gapp://wallet"},
    {"title": "Onboarding Best Practices","subtitle": "Improve your rating fast", "image": "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1200", "cta": "Read Guide", "link": "gapp://help"},
]

LANGUAGE_SEED = [
    {"code": "en", "name": "English", "native_name": "English",  "enabled": True},
    {"code": "hi", "name": "Hindi",   "native_name": "हिन्दी",    "enabled": True},
    {"code": "mr", "name": "Marathi", "native_name": "मराठी",    "enabled": False},
]
TRANSLATION_SEED_KEYS = [
    ("home.title", {"en": "Home", "hi": "होम", "mr": "मुख्यपृष्ठ"}),
    ("home.consult_now", {"en": "Consult Now", "hi": "अभी परामर्श लें", "mr": "आता सल्ला घ्या"}),
    ("kundli.title", {"en": "Kundli", "hi": "कुंडली", "mr": "कुंडली"}),
    ("kundli.matching", {"en": "Kundli Matching", "hi": "कुंडली मिलान", "mr": "कुंडली जुळणी"}),
    ("wallet.balance", {"en": "Wallet Balance", "hi": "वॉलेट बैलेंस", "mr": "वॉलेट शिल्लक"}),
]


async def _seed_extras():
    """Idempotent dummy seed for users, kundlis, schedules, banners, languages."""
    now = datetime.now(timezone.utc)
    rng = random.Random(4242)

    # Users
    if await db.users.count_documents({}) == 0:
        for i, (name, phone, email, av) in enumerate(USER_SEED):
            reg = now - timedelta(days=rng.randint(5, 400))
            wallet_balance = rng.randint(50, 5000)
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "name": name,
                "phone": phone,
                "email": email,
                "photo": UNSPLASH[av],
                "registered_at": reg.isoformat(),
                "wallet_balance": wallet_balance,
            })

    users = await db.users.find({}, {"_id": 0}).to_list(1000)

    # Bank details on approved gurujis
    async for g in db.gurujis.find({"status": "approved", "bank_account": {"$exists": False}}):
        await db.gurujis.update_one({"id": g["id"]}, {"$set": {
            "bank_account": f"XXXX{rng.randint(1000,9999)}{rng.randint(1000,9999)}",
            "bank_ifsc": f"{rng.choice(['HDFC','ICIC','SBIN','UTIB','KKBK'])}0{rng.randint(100000,999999)}",
            "bank_holder": g["name"],
            "bank_name": rng.choice(BANK_NAMES),
            "upi_id": f"{g['name'].split()[-1].lower()}@paytm",
        }})

    gurujis = await db.gurujis.find({"status": "approved"}, {"_id": 0}).to_list(1000)

    # Kundlis + Kundli payments
    if await db.kundlis.count_documents({}) == 0 and users:
        for _ in range(90):
            u = rng.choice(users)
            kind = rng.choices(["kundli", "matching"], weights=[6, 4])[0]
            created = now - timedelta(days=rng.randint(0, 180), hours=rng.randint(0, 23))
            amount = 149 if kind == "kundli" else 249
            data = {
                "id": str(uuid.uuid4()),
                "user_id": u["id"],
                "user_name": u["name"],
                "user_phone": u["phone"],
                "type": kind,
                "created_at": created.isoformat(),
                "amount": amount,
                "pdf_url": None,  # generated client-side on demand
            }
            if kind == "kundli":
                data.update({
                    "person": {
                        "name": u["name"],
                        "dob": (now - timedelta(days=rng.randint(6000, 15000))).date().isoformat(),
                        "birth_time": f"{rng.randint(0,23):02d}:{rng.randint(0,59):02d}",
                        "birth_city": rng.choice(BIRTH_CITIES),
                    }
                })
            else:
                data.update({
                    "male": {
                        "name": f"{u['name'].split()[0]} (Groom)",
                        "dob": (now - timedelta(days=rng.randint(8000, 14000))).date().isoformat(),
                        "birth_time": f"{rng.randint(0,23):02d}:{rng.randint(0,59):02d}",
                        "birth_city": rng.choice(BIRTH_CITIES),
                    },
                    "female": {
                        "name": f"{u['name'].split()[0]} (Bride)",
                        "dob": (now - timedelta(days=rng.randint(7500, 13000))).date().isoformat(),
                        "birth_time": f"{rng.randint(0,23):02d}:{rng.randint(0,59):02d}",
                        "birth_city": rng.choice(BIRTH_CITIES),
                    },
                })
            await db.kundlis.insert_one(data)
            await db.kundli_payments.insert_one({
                "id": str(uuid.uuid4()),
                "payment_id": f"KP-{rng.randint(100000,999999)}",
                "user_id": u["id"],
                "user_name": u["name"],
                "user_phone": u["phone"],
                "kundli_id": data["id"],
                "kundli_type": kind,
                "amount": amount,
                "payment_status": rng.choices(["success", "failed", "refunded"], weights=[92, 5, 3])[0],
                "transaction_id": f"TXN{rng.randint(10**11, 10**12-1)}",
                "created_at": created.isoformat(),
            })

    # Attach user_id to existing consultations (link by user_name)
    async for c in db.consultations.find({"user_id": {"$exists": False}}):
        matched = next((u for u in users if u["name"] == c.get("user_name")), None)
        if matched:
            await db.consultations.update_one({"id": c["id"]}, {"$set": {"user_id": matched["id"], "user_phone": matched["phone"]}})

    # Schedules (future + recent)
    if await db.schedules.count_documents({}) == 0 and users and gurujis:
        for i in range(60):
            u = rng.choice(users); g = rng.choice(gurujis)
            future = rng.random() < 0.55
            when = now + timedelta(days=rng.randint(1, 30), hours=rng.randint(0, 23)) if future else now - timedelta(days=rng.randint(0, 25), hours=rng.randint(0, 23))
            ctype = rng.choices(["chat", "call", "video"], weights=[5, 4, 3])[0]
            duration = rng.randint(15, 60)
            fee = duration * g[f"rate_{ctype}"]
            status = "Scheduled" if future else rng.choices(["Completed", "Cancelled"], weights=[7, 3])[0]
            await db.schedules.insert_one({
                "id": str(uuid.uuid4()),
                "schedule_id": f"SC-{rng.randint(100000,999999)}",
                "user_id": u["id"], "user_name": u["name"], "user_phone": u["phone"], "user_photo": u["photo"],
                "guruji_id": g["id"], "guruji_name": g["name"], "guruji_phone": g["phone"], "guruji_photo": g["photo"],
                "type": ctype,
                "scheduled_at": when.isoformat(),
                "duration_min": duration,
                "fee": fee,
                "payment_status": rng.choice(["Paid", "Pending"]),
                "status": status,
                "notes": rng.choice(["", "Follow-up session", "First-time consult", "", "Career query"]),
            })

    # Attach payout metadata to consultations (all consultations already have `paid` bool)
    async for c in db.consultations.find({"payout_id": {"$exists": False}}):
        g_match = next((g for g in gurujis if g["id"] == c["guruji_id"]), None)
        await db.consultations.update_one({"id": c["id"]}, {"$set": {
            "payout_id": f"PO-{c.get('consult_id','')[3:] if c.get('consult_id') else uuid.uuid4().hex[:6]}",
            "guruji_phone_snapshot": g_match["phone"] if g_match else "",
        }})

    # App config
    if await db.app_config.count_documents({}) == 0:
        await db.app_config.insert_one({"id": "commission", "commission_pct": 30, "updated_at": now.isoformat()})

    # Banners
    if await db.banners.count_documents({}) == 0:
        for i, b in enumerate(BANNER_SEED_USER):
            await db.banners.insert_one({"id": str(uuid.uuid4()), "app": "user", "order": i, "enabled": True, "created_at": now.isoformat(), **b})
        for i, b in enumerate(BANNER_SEED_GURUJI):
            await db.banners.insert_one({"id": str(uuid.uuid4()), "app": "guruji", "order": i, "enabled": True, "created_at": now.isoformat(), **b})

    # Languages + Translations
    if await db.languages.count_documents({}) == 0:
        for l in LANGUAGE_SEED:
            await db.languages.insert_one({"id": str(uuid.uuid4()), **l})
    if await db.translations.count_documents({}) == 0:
        for k, vals in TRANSLATION_SEED_KEYS:
            await db.translations.insert_one({"id": str(uuid.uuid4()), "key": k, "values": vals, "updated_at": now.isoformat()})

    # Notification history seed
    if await db.notifications.count_documents({}) == 0:
        for i, (aud, title, msg) in enumerate([
            ("users",   "Welcome to AstroTalk", "Get your first consultation at 20% off."),
            ("users",   "New Feature: Video Calls", "Face-to-face consultations are now live."),
            ("gurujis", "Payout schedule updated", "Weekly payouts move to Fridays."),
            ("gurujis", "Rating boost tips",       "5 tips to grow your rating this month."),
        ]):
            sent = now - timedelta(days=(4 - i), hours=rng.randint(1, 20))
            recipients = await db.users.count_documents({}) if aud == "users" else await db.gurujis.count_documents({"status": "approved"})
            await db.notifications.insert_one({
                "id": str(uuid.uuid4()),
                "notification_id": f"NT-{rng.randint(100000,999999)}",
                "audience": aud, "title": title, "message": msg,
                "image": None, "link": None,
                "recipients": recipients, "delivery_status": "Sent",
                "sent_by": "Aditya Rao",
                "sent_at": sent.isoformat(),
            })

    # Orders — link to user_id (already have orders per guruji; add per-user)
    if await db.user_orders.count_documents({}) == 0 and users:
        products = [
            ("Rudraksha Mala 108 Beads", "product1", 1499),
            ("Panchmukhi Yantra (Copper)","product2", 2299),
            ("Sphatik Shiv Lingam",       "product3", 3499),
            ("Vedic Astrology Book Set",  "product4", 899),
        ]
        order_seq = 20000
        for u in users:
            for _ in range(rng.randint(1, 4)):
                p = rng.choice(products)
                ordered = now - timedelta(days=rng.randint(1, 120))
                order_seq += 1
                await db.user_orders.insert_one({
                    "id": str(uuid.uuid4()),
                    "order_id": f"ORD-{order_seq}",
                    "user_id": u["id"], "user_name": u["name"],
                    "product_name": p[0], "product_image": UNSPLASH[p[1]], "amount": p[2],
                    "payment_mode": rng.choice(["PAID", "COD"]),
                    "status": rng.choices(["Delivered", "Shipped", "Processing"], weights=[6, 2, 2])[0],
                    "address": rng.choice(CITIES),
                    "ordered_at": ordered.isoformat(),
                })


@app.on_event("startup")
async def on_startup_extras():
    await _seed_extras()
    await _seed_support()
    await _seed_shop()
    await _seed_referral()
    await _seed_pricing()
    await _seed_muhurt_payments()


# ==================== USERS ====================
@api_router.get("/users")
async def list_users(search: Optional[str] = Query(None),
                     start_date: Optional[str] = Query(None),
                     end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if search:
        q["$or"] = [{"name": {"$regex": re.escape(search), "$options": "i"}},
                    {"phone": {"$regex": re.escape(search)}}]
    q.update(_date_query("registered_at", s, e))
    rows = await db.users.find(q, {"_id": 0}).sort("registered_at", -1).to_list(1000)
    return {"items": rows, "total": len(rows)}


@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    u = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    return u


@api_router.get("/users/{user_id}/kundlis")
async def user_kundlis(user_id: str, kundli_type: str = Query("all"),
                        start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {"user_id": user_id}
    if kundli_type in ("kundli", "matching"):
        q["type"] = kundli_type
    q.update(_date_query("created_at", s, e))
    rows = await db.kundlis.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


@api_router.get("/users/{user_id}/consultations")
async def user_consultations(user_id: str, type: CONSULT_FILTER = "all",
                              start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {"user_id": user_id}
    if type != "all":
        q["type"] = type
    q.update(_date_query("started_at", s, e))
    rows = await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


@api_router.get("/users/{user_id}/orders")
async def user_orders(user_id: str, start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {"user_id": user_id}
    q.update(_date_query("ordered_at", s, e))
    rows = await db.user_orders.find(q, {"_id": 0}).sort("ordered_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


@api_router.get("/users/{user_id}/wallet")
async def user_wallet(user_id: str, start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None),
                       type: CONSULT_FILTER = "all"):
    u = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    s, e = _validate_range(start_date, end_date)
    tx = []
    # kundli deductions
    q_k = {"user_id": user_id}
    q_k.update(_date_query("created_at", s, e))
    async for k in db.kundlis.find(q_k, {"_id": 0}):
        tx.append({
            "id": k["id"], "at": k["created_at"], "amount": k["amount"],
            "reason": "Kundli Matching" if k["type"] == "matching" else "Kundli",
            "category": "kundli",
        })
    # consultation deductions
    q_c = {"user_id": user_id}
    if type != "all":
        q_c["type"] = type
    q_c.update(_date_query("started_at", s, e))
    async for c in db.consultations.find(q_c, {"_id": 0}):
        tx.append({
            "id": c["id"], "at": c["started_at"], "amount": c["amount"],
            "reason": f"{c['type'].title()} with {c['guruji_name']}",
            "category": c["type"],
        })
    tx.sort(key=lambda x: x["at"], reverse=True)
    return {"balance": u.get("wallet_balance", 0),
            "total_spent": sum(t["amount"] for t in tx),
            "items": tx, "total": len(tx)}


# ==================== KUNDLIS (LIST) ====================
@api_router.get("/kundlis")
async def list_kundlis(search: Optional[str] = Query(None),
                        kundli_type: str = Query("all"),
                        start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if kundli_type in ("kundli", "matching"):
        q["type"] = kundli_type
    if search:
        q["$or"] = [{"user_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"user_phone": {"$regex": re.escape(search)}}]
    q.update(_date_query("created_at", s, e))
    rows = await db.kundlis.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"items": rows, "total": len(rows)}


@api_router.get("/kundlis/{kundli_id}")
async def get_kundli(kundli_id: str):
    k = await db.kundlis.find_one({"id": kundli_id}, {"_id": 0})
    if not k:
        raise HTTPException(status_code=404, detail="Kundli not found")
    return k


# ==================== SCHEDULES ====================
@api_router.get("/schedules")
async def list_schedules(search: Optional[str] = Query(None),
                          type: CONSULT_FILTER = "all",
                          status: Optional[str] = Query("all"),
                          start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None),
                          sort_by: str = Query("date_desc"),
                          page: int = Query(1, ge=1),
                          page_size: int = Query(25, ge=5, le=200)):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if type != "all":
        q["type"] = type
    if status and status != "all":
        q["status"] = status
    if search:
        q["$or"] = [{"user_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"guruji_name": {"$regex": re.escape(search), "$options": "i"}}]
    q.update(_date_query("scheduled_at", s, e))
    sort_map = {"date_desc": ("scheduled_at", -1), "date_asc": ("scheduled_at", 1),
                "user":     ("user_name", 1), "guruji":   ("guruji_name", 1)}
    field, direction = sort_map.get(sort_by, ("scheduled_at", -1))
    total = await db.schedules.count_documents(q)
    rows = await db.schedules.find(q, {"_id": 0}).sort(field, direction).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


# ==================== SERVICE PRICING (Kundli / Matching / Muhurt) ====================
# Central price config. The User App MUST read prices from here — never hard-code.
# Old transactions keep their original amount; only NEW charges use the new price.
SERVICE_PRICING_SEED = [
    {"id": "kundli",           "name": "Kundli",           "price": 51},
    {"id": "kundli_matching",  "name": "Kundli Matching",  "price": 51},
    {"id": "muhurt_checking",  "name": "Muhurt Checking",  "price": 51},
]
SERVICE_IDS = {s["id"] for s in SERVICE_PRICING_SEED}


async def _seed_pricing():
    """Idempotent: ensure the three service price records exist (default ₹51)."""
    now = datetime.now(timezone.utc).isoformat()
    for s in SERVICE_PRICING_SEED:
        if not await db.service_pricing.find_one({"id": s["id"]}, {"_id": 0}):
            await db.service_pricing.insert_one({**s, "updated_at": now, "updated_by": "system"})


async def _seed_muhurt_payments():
    """Idempotent dummy Muhurt Checking payments so the filter has data."""
    if await db.kundli_payments.count_documents({"kundli_type": "muhurt"}) > 0:
        return
    users = await db.users.find({}, {"_id": 0}).to_list(200)
    if not users:
        return
    rng = random.Random(9191)
    now = datetime.now(timezone.utc)
    pricing = await db.service_pricing.find_one({"id": "muhurt_checking"}, {"_id": 0}) or {"price": 51}
    for _ in range(25):
        u = rng.choice(users)
        created = now - timedelta(days=rng.randint(0, 60), hours=rng.randint(0, 23), minutes=rng.randint(0, 59))
        await db.kundli_payments.insert_one({
            "id": str(uuid.uuid4()),
            "payment_id": f"MP-{rng.randint(100000, 999999)}",
            "user_id": u["id"],
            "user_name": u["name"],
            "user_phone": u["phone"],
            "kundli_type": "muhurt",
            "amount": pricing["price"],
            "payment_status": rng.choices(["success", "failed", "refunded"], weights=[92, 5, 3])[0],
            "transaction_id": f"TXN{rng.randint(10**11, 10**12 - 1)}",
            "created_at": created.isoformat(),
        })


@api_router.get("/pricing")
async def get_pricing():
    """Public read — the User App fetches current prices from here."""
    rows = await db.service_pricing.find({}, {"_id": 0}).to_list(10)
    rows.sort(key=lambda r: ["kundli", "kundli_matching", "muhurt_checking"].index(r["id"]))
    return {"items": rows, "prices": {r["id"]: r["price"] for r in rows}}


class PriceUpdate(BaseModel):
    price: float


@api_router.patch("/pricing/{service_id}")
async def update_price(service_id: str, body: PriceUpdate):
    if service_id not in SERVICE_IDS:
        raise HTTPException(status_code=404, detail="Unknown service")
    if body.price is None or body.price <= 0 or body.price > 1_000_000:
        raise HTTPException(status_code=422, detail="Price must be between ₹1 and ₹10,00,000")
    res = await db.service_pricing.update_one(
        {"id": service_id},
        {"$set": {"price": body.price, "updated_at": datetime.now(timezone.utc).isoformat(), "updated_by": "admin"}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Service not configured")
    row = await db.service_pricing.find_one({"id": service_id}, {"_id": 0})
    return {"ok": True, "service": row}


class ServiceChargeBody(BaseModel):
    service: Literal["kundli", "kundli_matching", "muhurt_checking"]
    user_id: str


@api_router.post("/pricing/charge")
async def charge_service(body: ServiceChargeBody):
    """Creates a payment record for a service purchase.
    The amount ALWAYS comes from the central pricing config — any client-sent
    amount is ignored, so an outdated User App can never charge a stale price."""
    pricing = await db.service_pricing.find_one({"id": body.service}, {"_id": 0})
    if not pricing:
        raise HTTPException(status_code=404, detail="Service not configured")
    user = await db.users.find_one({"id": body.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    now = datetime.now(timezone.utc)
    type_map = {"kundli": "kundli", "kundli_matching": "matching", "muhurt_checking": "muhurt"}
    doc = {
        "id": str(uuid.uuid4()),
        "payment_id": f"KP-{random.randint(100000, 999999)}",
        "user_id": user["id"],
        "user_name": user["name"],
        "user_phone": user["phone"],
        "kundli_type": type_map[body.service],
        "amount": pricing["price"],
        "payment_status": "success",
        "transaction_id": f"TXN{random.randint(10**11, 10**12 - 1)}",
        "created_at": now.isoformat(),
    }
    await db.kundli_payments.insert_one(doc)
    doc.pop("_id", None)
    return {"ok": True, "payment": doc, "charged_price": pricing["price"]}


# ==================== PAYMENTS ====================
@api_router.get("/payments/kundlis")
async def kundli_payments(search: Optional[str] = Query(None),
                           kundli_type: str = Query("all"),
                           start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if kundli_type in ("kundli", "matching", "muhurt"):
        q["kundli_type"] = kundli_type
    if search:
        q["$or"] = [{"user_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"user_phone": {"$regex": re.escape(search)}},
                    {"payment_id": {"$regex": re.escape(search), "$options": "i"}},
                    {"transaction_id": {"$regex": re.escape(search), "$options": "i"}}]
    q.update(_date_query("created_at", s, e))
    rows = await db.kundli_payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    totals = {"total": len(rows), "amount": sum(r["amount"] for r in rows if r["payment_status"] == "success")}
    return {"items": rows, "totals": totals}


@api_router.get("/payments/consultations")
async def consultation_payments(search: Optional[str] = Query(None),
                                 type: CONSULT_FILTER = "all",
                                 start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    cfg = await db.app_config.find_one({"id": "commission"}, {"_id": 0}) or {"commission_pct": 30}
    commission_pct = cfg["commission_pct"]
    q = {}
    if type != "all":
        q["type"] = type
    if search:
        q["$or"] = [{"user_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"user_phone": {"$regex": re.escape(search)}},
                    {"guruji_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"consult_id": {"$regex": re.escape(search), "$options": "i"}}]
    q.update(_date_query("started_at", s, e))
    rows_raw = await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(2000)
    rows = []
    for r in rows_raw:
        platform_commission = int(r["amount"] * commission_pct / 100)
        guruji_amount = r["amount"] - platform_commission
        rows.append({**r,
                     "platform_commission": platform_commission,
                     "guruji_amount": guruji_amount,
                     "payment_status": "success"})
    return {"items": rows,
            "totals": {"total": len(rows),
                       "amount_paid": sum(r["amount"] for r in rows),
                       "guruji_amount": sum(r["guruji_amount"] for r in rows),
                       "platform_commission": sum(r["platform_commission"] for r in rows)},
            "commission_pct": commission_pct}


# ==================== PAYOUTS ====================
@api_router.get("/payouts")
async def list_payouts(search: Optional[str] = Query(None),
                        payout_status: str = Query("all"),
                        guruji_id: Optional[str] = Query(None),
                        start_date: Optional[str] = Query(None), end_date: Optional[str] = Query(None)):
    s, e = _validate_range(start_date, end_date)
    cfg = await db.app_config.find_one({"id": "commission"}, {"_id": 0}) or {"commission_pct": 30}
    commission_pct = cfg["commission_pct"]
    approved_ids = [g["id"] async for g in db.gurujis.find({"status": "approved"}, {"id": 1, "_id": 0})]
    q = {"guruji_id": {"$in": approved_ids}}
    if guruji_id:
        q["guruji_id"] = guruji_id
    if payout_status == "paid":
        q["paid"] = True
    elif payout_status == "unpaid":
        q["paid"] = False
    if search:
        q["$or"] = [{"guruji_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"user_name": {"$regex": re.escape(search), "$options": "i"}},
                    {"payout_id": {"$regex": re.escape(search), "$options": "i"}},
                    {"guruji_phone_snapshot": {"$regex": re.escape(search)}}]
    q.update(_date_query("started_at", s, e))
    rows_raw = await db.consultations.find(q, {"_id": 0}).sort("started_at", -1).to_list(2000)
    rows = []
    for r in rows_raw:
        platform_commission = int(r["amount"] * commission_pct / 100)
        guruji_amount = r["amount"] - platform_commission
        rows.append({
            "id": r["id"],
            "payout_id": r.get("payout_id"),
            "consult_id": r.get("consult_id"),
            "guruji_id": r["guruji_id"],
            "guruji_name": r["guruji_name"],
            "guruji_phone": r.get("guruji_phone_snapshot", ""),
            "user_name": r.get("user_name"),
            "type": r["type"],
            "duration_min": r["duration_min"],
            "amount": r["amount"],
            "guruji_amount": guruji_amount,
            "platform_commission": platform_commission,
            "started_at": r["started_at"],
            "payout_status": "Paid" if r.get("paid") else "Unpaid",
            "payout_paid_at": r.get("payout_paid_at"),
            "marked_paid_by": r.get("marked_paid_by"),
            "payout_reference": r.get("payout_reference"),
        })
    totals = {"total": len(rows),
              "paid":   sum(r["guruji_amount"] for r in rows if r["payout_status"] == "Paid"),
              "unpaid": sum(r["guruji_amount"] for r in rows if r["payout_status"] == "Unpaid")}
    return {"items": rows, "totals": totals, "commission_pct": commission_pct}


class MarkPaidBody(BaseModel):
    paid: bool
    admin_name: Optional[str] = "Aditya Rao"
    reference: Optional[str] = None


@api_router.post("/payouts/{consult_id}/mark-paid")
async def mark_payout_paid(consult_id: str, body: MarkPaidBody):
    now_iso = datetime.now(timezone.utc).isoformat()
    update = {"paid": body.paid}
    if body.paid:
        update.update({"payout_paid_at": now_iso, "marked_paid_by": body.admin_name,
                       "payout_reference": body.reference or f"UPI-{uuid.uuid4().hex[:10].upper()}"})
    else:
        update.update({"payout_paid_at": None, "marked_paid_by": None, "payout_reference": None})
    res = await db.consultations.update_one({"id": consult_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Consultation not found")
    # Audit trail
    await db.audit_log.insert_one({
        "id": str(uuid.uuid4()),
        "at": now_iso,
        "actor": body.admin_name,
        "action": "PAYOUT_MARKED_PAID" if body.paid else "PAYOUT_UNMARKED",
        "entity": "consultation",
        "entity_id": consult_id,
    })
    return {"ok": True, "paid": body.paid, "payout_paid_at": update.get("payout_paid_at"), "reference": update.get("payout_reference")}


# ==================== CONFIG ====================
class CommissionUpdate(BaseModel):
    commission_pct: int


@api_router.get("/config/commission")
async def get_commission():
    cfg = await db.app_config.find_one({"id": "commission"}, {"_id": 0})
    if not cfg:
        return {"commission_pct": 30}
    return cfg


@api_router.patch("/config/commission")
async def update_commission(body: CommissionUpdate):
    if body.commission_pct < 0 or body.commission_pct > 90:
        raise HTTPException(status_code=422, detail="commission_pct must be between 0 and 90")
    await db.app_config.update_one({"id": "commission"},
                                    {"$set": {"commission_pct": body.commission_pct,
                                              "updated_at": datetime.now(timezone.utc).isoformat()}},
                                    upsert=True)
    return {"ok": True, "commission_pct": body.commission_pct}


# ==================== BANNERS ====================
class BannerBody(BaseModel):
    title: str
    subtitle: Optional[str] = ""
    image: str
    cta: Optional[str] = ""
    link: Optional[str] = ""
    enabled: bool = True


@api_router.get("/content/banners")
async def list_banners(app: Literal["user", "guruji"] = Query(...)):
    rows = await db.banners.find({"app": app}, {"_id": 0}).sort("order", 1).to_list(200)
    return {"items": rows, "total": len(rows)}


@api_router.post("/content/banners")
async def create_banner(app: Literal["user", "guruji"], body: BannerBody):
    count = await db.banners.count_documents({"app": app})
    doc = {"id": str(uuid.uuid4()), "app": app, "order": count,
           "created_at": datetime.now(timezone.utc).isoformat(), **body.model_dump()}
    await db.banners.insert_one(doc)
    doc.pop("_id", None)
    return doc


class BannerPatch(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    image: Optional[str] = None
    cta: Optional[str] = None
    link: Optional[str] = None
    enabled: Optional[bool] = None
    order: Optional[int] = None


@api_router.patch("/content/banners/{banner_id}")
async def update_banner(banner_id: str, body: BannerPatch):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    res = await db.banners.update_one({"id": banner_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Banner not found")
    return {"ok": True}


@api_router.delete("/content/banners/{banner_id}")
async def delete_banner(banner_id: str):
    res = await db.banners.delete_one({"id": banner_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Banner not found")
    return {"ok": True}


# ==================== NOTIFICATIONS ====================
@api_router.get("/content/notifications")
async def list_notifications(audience: Optional[str] = Query(None)):
    q = {}
    if audience in ("users", "gurujis"):
        q["audience"] = audience
    rows = await db.notifications.find(q, {"_id": 0}).sort("sent_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


class NotificationSend(BaseModel):
    audience: Literal["users", "gurujis"]
    title: str
    message: str
    image: Optional[str] = None
    link: Optional[str] = None
    sent_by: Optional[str] = "Aditya Rao"


@api_router.post("/content/notifications/send")
async def send_notification(body: NotificationSend):
    now_iso = datetime.now(timezone.utc).isoformat()
    recipients = (await db.users.count_documents({})) if body.audience == "users" else (await db.gurujis.count_documents({"status": "approved"}))
    doc = {
        "id": str(uuid.uuid4()),
        "notification_id": f"NT-{uuid.uuid4().hex[:8].upper()}",
        "audience": body.audience, "title": body.title, "message": body.message,
        "image": body.image, "link": body.link,
        "recipients": recipients, "delivery_status": "Sent",
        "sent_by": body.sent_by, "sent_at": now_iso,
    }
    await db.notifications.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ==================== LANGUAGES ====================
class LanguageBody(BaseModel):
    code: str
    name: str
    native_name: str
    enabled: bool = True


@api_router.get("/content/languages")
async def list_languages():
    rows = await db.languages.find({}, {"_id": 0}).sort("code", 1).to_list(100)
    return {"items": rows, "total": len(rows)}


@api_router.post("/content/languages")
async def add_language(body: LanguageBody):
    if await db.languages.find_one({"code": body.code}):
        raise HTTPException(status_code=409, detail="Language code already exists")
    doc = {"id": str(uuid.uuid4()), **body.model_dump()}
    await db.languages.insert_one(doc)
    doc.pop("_id", None)
    return doc


class LanguagePatch(BaseModel):
    enabled: Optional[bool] = None
    name: Optional[str] = None
    native_name: Optional[str] = None


@api_router.patch("/content/languages/{code}")
async def update_language(code: str, body: LanguagePatch):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    res = await db.languages.update_one({"code": code}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Language not found")
    return {"ok": True}


@api_router.get("/content/translations")
async def list_translations():
    rows = await db.translations.find({}, {"_id": 0}).sort("key", 1).to_list(2000)
    return {"items": rows, "total": len(rows)}


class TranslationUpsert(BaseModel):
    key: str
    values: dict


@api_router.post("/content/translations")
async def upsert_translation(body: TranslationUpsert):
    await db.translations.update_one(
        {"key": body.key},
        {"$set": {"values": body.values, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return {"ok": True}


@api_router.delete("/content/translations/{key}")
async def delete_translation(key: str):
    await db.translations.delete_one({"key": key})
    return {"ok": True}


# ============================================================================
# SUPPORT & HELP (User Support + Guruji Support)
# ============================================================================
TICKET_STATUSES = ["Open", "In Progress", "Closed"]

USER_COMPLAINTS = [
    "Payment deducted but consultation didn't start.",
    "Guruji disconnected within 5 minutes — need refund.",
    "Kundli PDF is not downloading on my phone.",
    "Ordered a Rudraksha mala 8 days ago — no update.",
    "Wallet balance is not updating after recharge of ₹500.",
    "I want to change my registered mobile number.",
    "How do I cancel my upcoming scheduled consultation?",
    "The Guruji was rude — please review the recording.",
    "OTP is not being received on my mobile.",
    "App keeps crashing during video consultations.",
]
GURUJI_COMPLAINTS = [
    "My payout for last week's payouts hasn't reached my bank yet.",
    "A user gave a 1-star rating without any explanation.",
    "How do I upload a new profile photo? The button doesn't work.",
    "My schedule shows a slot I never made available.",
    "Please update my bank IFSC — I've changed branches.",
    "Video call quality drops after 10 minutes.",
    "I need to update my per-minute rate for video sessions.",
    "A chat consultation was marked completed but I never joined.",
    "Certification upload is stuck at 90%.",
    "How can I go offline temporarily for 2 days?",
]

ADMIN_REPLY_TEMPLATES = [
    "Hi, thanks for reaching out. We're looking into this and will get back within 24 hrs.",
    "We've raised this with the finance team. Your refund is being processed and should reflect in 3-5 business days.",
    "Could you please share a screenshot? That'll help us investigate faster.",
    "This has now been resolved from our end — please check and confirm.",
    "Apologies for the inconvenience. We've credited ₹100 to your wallet as a goodwill gesture.",
]


async def _seed_support():
    """Seed support tickets and message history if empty."""
    if await db.support_tickets.count_documents({}) > 0:
        return
    rng = random.Random(9911)
    now = datetime.now(timezone.utc)

    users = await db.users.find({}, {"_id": 0}).to_list(100)
    gurujis = await db.gurujis.find({"status": "approved"}, {"_id": 0}).to_list(100)

    def _mk_ticket(sender_kind, sender):
        created = now - timedelta(days=rng.randint(0, 40), hours=rng.randint(0, 20), minutes=rng.randint(0, 59))
        pool = USER_COMPLAINTS if sender_kind == "user" else GURUJI_COMPLAINTS
        desc = rng.choice(pool)
        status = rng.choices(TICKET_STATUSES, weights=[5, 3, 4])[0]
        ticket_id = str(uuid.uuid4())
        ticket = {
            "id": ticket_id,
            "ticket_id": f"TK-{rng.randint(100000, 999999)}",
            "audience": sender_kind,  # user | guruji
            "sender_id": sender["id"],
            "sender_name": sender["name"],
            "sender_phone": sender.get("phone", ""),
            "sender_photo": sender.get("photo", ""),
            "description": desc,
            "status": status,
            "created_at": created.isoformat(),
            "last_message_at": created.isoformat(),
        }
        # messages
        msgs = [{
            "id": str(uuid.uuid4()),
            "ticket_id": ticket_id,
            "author": "sender",
            "author_name": sender["name"],
            "text": desc,
            "at": created.isoformat(),
        }]
        n_replies = rng.randint(0, 4)
        cursor = created
        for _ in range(n_replies):
            cursor = cursor + timedelta(hours=rng.randint(1, 20))
            side = rng.choice(["admin", "sender"])
            if side == "admin":
                msgs.append({
                    "id": str(uuid.uuid4()),
                    "ticket_id": ticket_id,
                    "author": "admin",
                    "author_name": "Aditya Rao",
                    "text": rng.choice(ADMIN_REPLY_TEMPLATES),
                    "at": cursor.isoformat(),
                })
            else:
                msgs.append({
                    "id": str(uuid.uuid4()),
                    "ticket_id": ticket_id,
                    "author": "sender",
                    "author_name": sender["name"],
                    "text": rng.choice([
                        "Thanks, waiting for update.",
                        "Please help urgently.",
                        "Okay, but the issue is still there.",
                        "Yes, I've attached the screenshot in email.",
                        "Got it, thanks for the quick response!",
                    ]),
                    "at": cursor.isoformat(),
                })
        ticket["last_message_at"] = msgs[-1]["at"]
        if status == "Closed":
            ticket["closed_at"] = (datetime.fromisoformat(msgs[-1]["at"]) + timedelta(hours=1)).isoformat()
        return ticket, msgs

    ticket_docs, msg_docs = [], []
    for u in users:
        for _ in range(rng.randint(0, 2)):
            t, ms = _mk_ticket("user", u)
            ticket_docs.append(t)
            msg_docs.extend(ms)
    for g in gurujis:
        for _ in range(rng.randint(0, 2)):
            t, ms = _mk_ticket("guruji", g)
            ticket_docs.append(t)
            msg_docs.extend(ms)

    if ticket_docs:
        await db.support_tickets.insert_many(ticket_docs)
    if msg_docs:
        await db.ticket_messages.insert_many(msg_docs)


# ============================================================================
# SHOP: Products, Categories, Orders, Coupons
# ============================================================================
CATEGORY_SEED = [
    ("Malas & Rosaries", "Prayer beads, rudraksha, sphatik malas"),
    ("Yantras & Idols",   "Sacred yantras, deity idols, brass items"),
    ("Books & Guides",    "Astrology & vedic reference books"),
    ("Puja Essentials",   "Diyas, kalash, incense, ghee items"),
    ("Gemstones",         "Certified natural gemstones"),
    ("Apparel",           "Dhoti, kurta, meditation wear"),
]

PRODUCT_SEED = [
    ("Rudraksha Mala 108 Beads", "Malas & Rosaries", 1499, ["Standard"], "Authentic 5-mukhi Rudraksha mala with 108 beads plus guru bead. Energised on request."),
    ("Panchmukhi Yantra (Copper)","Yantras & Idols", 2299, ["4x4 in", "6x6 in"], "Hand-etched copper Panchmukhi Yantra for prosperity and protection."),
    ("Sphatik Shiv Lingam",       "Yantras & Idols", 3499, ["Small", "Medium", "Large"], "Natural crystal (sphatik) Shiv Lingam. Comes with a wooden base."),
    ("Vedic Astrology Book Set",  "Books & Guides",  899,  ["1 Volume", "3 Volume Set"], "Introduction to Vedic astrology. Beginner to advanced coverage."),
    ("Copper Kalash for Puja",    "Puja Essentials", 1199, ["500 ml", "1 L"], "Pure copper kalash with lid, ideal for daily puja."),
    ("Handmade Brass Diya (Pair)","Puja Essentials", 649,  ["Standard"], "Traditional brass diyas — a pair, hand-polished."),
    ("Certified Yellow Sapphire", "Gemstones",       12499,["2 ct", "3 ct", "5 ct"], "Lab-certified yellow sapphire (Pukhraj) — 100% natural."),
    ("Ruby (Manik) — Certified",  "Gemstones",       15999,["2 ct", "3 ct"], "Lab-certified natural Burmese ruby."),
    ("Cotton Puja Dhoti",         "Apparel",         799,  ["S", "M", "L", "XL"], "Pure cotton dhoti for daily puja, unstitched."),
]

COUPON_SEED = [
    ("WELCOME10",  "percent", 10, 500, 200, 500),
    ("FIRSTORDER", "percent", 20, 1000, 400, 1000),
    ("FLAT100",    "fixed",   100, 500, None, 2000),
    ("FESTIVE25",  "percent", 25, 1500, 750, 300),
    ("MALA50",     "fixed",   50, 300, None, 5000),
]

# The five central delivery statuses used across Admin Panel, User App and Guruji App.
DELIVERY_STATUSES = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"]


async def _seed_shop():
    """Idempotent dummy seed for shop categories, products, orders, coupons."""
    now = datetime.now(timezone.utc)
    rng = random.Random(7331)

    # Categories
    if await db.product_categories.count_documents({}) == 0:
        for i, (name, desc) in enumerate(CATEGORY_SEED):
            await db.product_categories.insert_one({
                "id": str(uuid.uuid4()),
                "name": name,
                "description": desc,
                "created_at": (now - timedelta(days=365 - i * 10)).isoformat(),
            })

    # Products (shop_products - the master shop catalog)
    if await db.shop_products.count_documents({}) == 0:
        prod_seq = 1000
        image_map = {
            "Malas & Rosaries":  UNSPLASH["product1"],
            "Yantras & Idols":   UNSPLASH["product2"],
            "Books & Guides":    UNSPLASH["product4"],
            "Puja Essentials":   UNSPLASH["product1"],
            "Gemstones":         UNSPLASH["product3"],
            "Apparel":           UNSPLASH["product4"],
        }
        for name, cat, price, sizes, desc in PRODUCT_SEED:
            prod_seq += 1
            await db.shop_products.insert_one({
                "id": str(uuid.uuid4()),
                "product_id": f"PRD-{prod_seq}",
                "name": name,
                "images": [image_map.get(cat, UNSPLASH["product1"])],
                "price": price,
                "sizes": sizes,
                "description": desc,
                "category": cat,
                "created_at": (now - timedelta(days=rng.randint(30, 300))).isoformat(),
                "active": True,
            })

    # Global orders (shop_orders — union of user + guruji orders)
    if await db.shop_orders.count_documents({}) == 0:
        products = await db.shop_products.find({}, {"_id": 0}).to_list(100)
        users = await db.users.find({}, {"_id": 0}).to_list(100)
        gurujis = await db.gurujis.find({"status": "approved"}, {"_id": 0}).to_list(100)
        order_seq = 50000
        for _ in range(80):
            customer_kind = rng.choices(["user", "guruji"], weights=[7, 3])[0]
            customer = rng.choice(users) if customer_kind == "user" else rng.choice(gurujis)
            product = rng.choice(products)
            qty = rng.randint(1, 3)
            ordered = now - timedelta(days=rng.randint(0, 90), hours=rng.randint(0, 23))
            payment_status = rng.choices(["Paid", "Cash on Delivery"], weights=[7, 3])[0]
            delivery = rng.choices(DELIVERY_STATUSES, weights=[3, 2, 9, 1, 1])[0]
            # tracking history: linear progression Ordered -> Out for Delivery -> Delivered
            progress = ["Ordered", "Out for Delivery", "Delivered"]
            idx = progress.index(delivery) if delivery in progress else 0
            history = []
            cursor = ordered
            for step in progress[:idx + 1]:
                history.append({"status": step, "at": cursor.isoformat()})
                cursor = cursor + timedelta(hours=rng.randint(6, 30))
            if delivery in ("Cancelled", "Returned"):
                history.append({"status": delivery, "at": cursor.isoformat()})
            order_seq += 1
            await db.shop_orders.insert_one({
                "id": str(uuid.uuid4()),
                "order_id": f"ORD-{order_seq}",
                "customer_kind": customer_kind,
                "customer_id": customer["id"],
                "customer_name": customer["name"],
                "customer_phone": customer.get("phone", ""),
                "product_id": product["product_id"],
                "product_name": product["name"],
                "product_image": product["images"][0] if product["images"] else "",
                "quantity": qty,
                "unit_price": product["price"],
                "total_amount": product["price"] * qty,
                "size": rng.choice(product["sizes"]) if product["sizes"] else "",
                "payment_status": payment_status,
                "delivery_status": delivery,
                "delivery_address": rng.choice(CITIES),
                "ordered_at": ordered.isoformat(),
                "tracking_history": history,
            })

    # Coupons
    if await db.coupons.count_documents({}) == 0:
        for code, ctype, val, min_order, max_disc, usage_limit in COUPON_SEED:
            start = now - timedelta(days=rng.randint(5, 60))
            expiry = now + timedelta(days=rng.randint(15, 120))
            await db.coupons.insert_one({
                "id": str(uuid.uuid4()),
                "code": code,
                "discount_type": ctype,
                "discount_value": val,
                "min_order_amount": min_order,
                "max_discount": max_disc,
                "start_date": start.date().isoformat(),
                "expiry_date": expiry.date().isoformat(),
                "usage_limit": usage_limit,
                "used_count": rng.randint(0, min(50, usage_limit - 1)),
                "active": True,
                "created_at": start.isoformat(),
            })


async def _migrate_broken_images():
    """Idempotent: replace any known-broken Unsplash image URLs that were seeded
    into shop_products and banners in prior runs with the current working ones.
    Runs on every startup — safe because it only rewrites the exact broken URLs.
    """
    broken_to_new = {
        # old product1 -- Unsplash 404
        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?crop=entropy&cs=srgb&fm=jpg&q=80&w=300": UNSPLASH["product1"],
        # old product3 -- now Unsplash 404
        "https://images.unsplash.com/photo-1610488294211-46e5f70b0223?crop=entropy&cs=srgb&fm=jpg&q=80&w=300": UNSPLASH["product3"],
        # old product4 -- Unsplash 404
        "https://images.unsplash.com/photo-1571079570759-18c87ec8f2b8?crop=entropy&cs=srgb&fm=jpg&q=80&w=300": UNSPLASH["product4"],
        # old Rudraksha banner -- Unsplash 404
        "https://images.unsplash.com/photo-1620065692460-f16a7ac9f8f1?w=1200":                                    "https://picsum.photos/seed/rudraksha-sale/1200/400",
        # transient intermediate URLs (in case they got persisted between deploys)
        "https://images.unsplash.com/photo-1602928321679-560bb453f190?crop=entropy&cs=srgb&fm=jpg&q=80&w=300":     UNSPLASH["product1"],
        "https://images.unsplash.com/photo-1602928321679-560bb453f190?w=1200":                                    "https://picsum.photos/seed/rudraksha-sale/1200/400",
    }
    # shop products (images is an array of strings)
    async for p in db.shop_products.find({}, {"id": 1, "images": 1}):
        imgs = p.get("images") or []
        new_imgs = [broken_to_new.get(u, u) for u in imgs]
        if new_imgs != imgs:
            await db.shop_products.update_one({"id": p["id"]}, {"$set": {"images": new_imgs}})
    # banners are all in a single `banners` collection with an `app` discriminator
    async for b in db.banners.find({}, {"id": 1, "image": 1}):
        new_url = broken_to_new.get(b.get("image"))
        if new_url:
            await db.banners.update_one({"id": b["id"]}, {"$set": {"image": new_url}})


@app.on_event("startup")
async def on_startup_wipe_mock_data():
    # Dummy-data seeding is currently enabled for the admin panel demo.
    # Set WIPE_LEGACY_MONGO_SEED=1 to restore the wipe-everything behaviour.
    if os.environ.get("WIPE_LEGACY_MONGO_SEED") != "1":
        return
    mock_collections = [
        "users", "gurujis", "consultations", "kundlis", "reviews",
        "wallet_transactions", "payouts", "banners",
        "support_tickets", "ticket_messages",
        "shop_products", "product_categories", "shop_orders", "coupons",
        "content_notifications", "banners_user", "banners_guruji",
    ]
    for name in mock_collections:
        try:
            await db[name].delete_many({})
        except Exception as e:
            logging.getLogger(__name__).warning("wipe %s failed: %s", name, e)
    logging.getLogger(__name__).info("Legacy MongoDB mock data wiped (%d collections)", len(mock_collections))


# ==================== SUPPORT ENDPOINTS ====================
@api_router.get("/support/tickets")
async def list_tickets(
    audience: Literal["user", "guruji"] = Query(...),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query("all"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=1000),
):
    s, e = _validate_range(start_date, end_date)
    q = {"audience": audience}
    if status and status != "all":
        q["status"] = status
    if search:
        q["$or"] = [
            {"sender_name": {"$regex": re.escape(search), "$options": "i"}},
            {"sender_phone": {"$regex": re.escape(search)}},
            {"ticket_id": {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("created_at", s, e))
    total = await db.support_tickets.count_documents(q)
    rows = await db.support_tickets.find(q, {"_id": 0}).sort("last_message_at", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


@api_router.get("/support/tickets/{ticket_id}")
async def get_ticket(ticket_id: str):
    t = await db.support_tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    msgs = await db.ticket_messages.find({"ticket_id": ticket_id}, {"_id": 0}).sort("at", 1).to_list(500)
    return {"ticket": t, "messages": msgs}


class TicketReplyBody(BaseModel):
    text: str
    admin_name: Optional[str] = "Aditya Rao"


@api_router.post("/support/tickets/{ticket_id}/reply")
async def reply_ticket(ticket_id: str, body: TicketReplyBody):
    t = await db.support_tickets.find_one({"id": ticket_id}, {"_id": 0})
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if t.get("status") == "Closed":
        raise HTTPException(status_code=409, detail="This ticket is closed")
    now_iso = datetime.now(timezone.utc).isoformat()
    msg = {
        "id": str(uuid.uuid4()),
        "ticket_id": ticket_id,
        "author": "admin",
        "author_name": body.admin_name,
        "text": body.text.strip(),
        "at": now_iso,
    }
    if not msg["text"]:
        raise HTTPException(status_code=422, detail="Message cannot be empty")
    await db.ticket_messages.insert_one(msg)
    await db.support_tickets.update_one(
        {"id": ticket_id},
        {"$set": {"last_message_at": now_iso, "status": "In Progress" if t["status"] == "Open" else t["status"]}},
    )
    msg.pop("_id", None)
    return msg


class TicketStatusBody(BaseModel):
    status: Literal["Open", "In Progress", "Closed"]


@api_router.patch("/support/tickets/{ticket_id}/status")
async def update_ticket_status(ticket_id: str, body: TicketStatusBody):
    upd = {"status": body.status}
    if body.status == "Closed":
        upd["closed_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.support_tickets.update_one({"id": ticket_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return {"ok": True, "status": body.status}


# ==================== SHOP: CATEGORIES ====================
class CategoryBody(BaseModel):
    name: str
    description: Optional[str] = ""


@api_router.get("/shop/categories")
async def list_categories():
    rows = await db.product_categories.find({}, {"_id": 0}).sort("name", 1).to_list(200)
    # attach product counts
    for r in rows:
        r["product_count"] = await db.shop_products.count_documents({"category": r["name"]})
    return {"items": rows, "total": len(rows)}


@api_router.post("/shop/categories")
async def create_category(body: CategoryBody):
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="Name cannot be empty")
    if await db.product_categories.find_one({"name": name}):
        raise HTTPException(status_code=409, detail="Category already exists")
    doc = {
        "id": str(uuid.uuid4()),
        "name": name,
        "description": body.description or "",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.product_categories.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.delete("/shop/categories/{category_id}")
async def delete_category(category_id: str):
    cat = await db.product_categories.find_one({"id": category_id}, {"_id": 0})
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")
    in_use = await db.shop_products.count_documents({"category": cat["name"]})
    if in_use > 0:
        raise HTTPException(status_code=409, detail=f"Cannot delete — {in_use} product(s) still use this category. Reassign them first.")
    await db.product_categories.delete_one({"id": category_id})
    return {"ok": True}


# ==================== SHOP: PRODUCTS ====================
class ProductBody(BaseModel):
    name: str
    images: List[str] = []
    price: float
    sizes: List[str] = []
    description: Optional[str] = ""
    category: str
    active: bool = True


@api_router.get("/shop/products")
async def list_products(
    search: Optional[str] = Query(None),
    category: Optional[str] = Query("all"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=1000),
):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if category and category != "all":
        q["category"] = category
    if search:
        q["name"] = {"$regex": re.escape(search), "$options": "i"}
    q.update(_date_query("created_at", s, e))
    total = await db.shop_products.count_documents(q)
    rows = await db.shop_products.find(q, {"_id": 0}).sort("created_at", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


@api_router.get("/shop/products/{product_id}")
async def get_product(product_id: str):
    p = await db.shop_products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    return p


@api_router.post("/shop/products")
async def create_product(body: ProductBody):
    if not body.name.strip():
        raise HTTPException(status_code=422, detail="Name is required")
    if body.price < 0:
        raise HTTPException(status_code=422, detail="Price must be >= 0")
    # verify category exists
    if not await db.product_categories.find_one({"name": body.category}):
        raise HTTPException(status_code=422, detail="Category does not exist")
    # atomic counter — deleting a product does NOT recycle IDs
    counter = await db.counters.find_one_and_update(
        {"_id": "shop_product_seq"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True,
    ) or {"seq": 1}
    seq = int(counter.get("seq", 1))
    # ensure we start above the seeded PRD-1001..1009 range
    if seq < 1010:
        seq = 1010
        await db.counters.update_one({"_id": "shop_product_seq"}, {"$set": {"seq": seq}}, upsert=True)
    doc = {
        "id": str(uuid.uuid4()),
        "product_id": f"PRD-{seq}",
        "created_at": datetime.now(timezone.utc).isoformat(),
        **body.model_dump(),
    }
    await db.shop_products.insert_one(doc)
    doc.pop("_id", None)
    return doc


class ProductPatch(BaseModel):
    name: Optional[str] = None
    images: Optional[List[str]] = None
    price: Optional[float] = None
    sizes: Optional[List[str]] = None
    description: Optional[str] = None
    category: Optional[str] = None
    active: Optional[bool] = None


@api_router.patch("/shop/products/{product_id}")
async def update_product(product_id: str, body: ProductPatch):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if "category" in upd and not await db.product_categories.find_one({"name": upd["category"]}):
        raise HTTPException(status_code=422, detail="Category does not exist")
    res = await db.shop_products.update_one({"id": product_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"ok": True}


@api_router.delete("/shop/products/{product_id}")
async def delete_product(product_id: str):
    res = await db.shop_products.delete_one({"id": product_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"ok": True}


# ==================== SHOP: ORDERS ====================
@api_router.get("/shop/orders")
async def list_shop_orders(
    search: Optional[str] = Query(None),
    customer_kind: Optional[str] = Query("all"),
    payment_status: Optional[str] = Query("all"),
    delivery_status: Optional[str] = Query("all"),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=5, le=1000),
):
    s, e = _validate_range(start_date, end_date)
    q = {}
    if customer_kind and customer_kind != "all":
        q["customer_kind"] = customer_kind
    if payment_status and payment_status != "all":
        q["payment_status"] = payment_status
    if delivery_status and delivery_status != "all":
        q["delivery_status"] = delivery_status
    if search:
        q["$or"] = [
            {"customer_name": {"$regex": re.escape(search), "$options": "i"}},
            {"customer_phone": {"$regex": re.escape(search)}},
            {"order_id": {"$regex": re.escape(search), "$options": "i"}},
            {"product_name": {"$regex": re.escape(search), "$options": "i"}},
            {"product_id": {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("ordered_at", s, e))
    total = await db.shop_orders.count_documents(q)
    rows = await db.shop_orders.find(q, {"_id": 0}).sort("ordered_at", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


@api_router.get("/shop/orders/{order_id}")
async def get_shop_order(order_id: str):
    o = await db.shop_orders.find_one({"id": order_id}, {"_id": 0})
    if not o:
        raise HTTPException(status_code=404, detail="Order not found")
    return o


# ==================== SHOP: COUPONS ====================
class CouponBody(BaseModel):
    code: str
    discount_type: Literal["percent", "fixed"]
    discount_value: float
    min_order_amount: Optional[float] = None
    max_discount: Optional[float] = None
    start_date: str
    expiry_date: str
    usage_limit: Optional[int] = None
    active: bool = True


@api_router.get("/shop/coupons")
async def list_coupons():
    rows = await db.coupons.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return {"items": rows, "total": len(rows)}


@api_router.post("/shop/coupons")
async def create_coupon(body: CouponBody):
    code = body.code.strip().upper()
    if not code:
        raise HTTPException(status_code=422, detail="Code required")
    if await db.coupons.find_one({"code": code}):
        raise HTTPException(status_code=409, detail="Coupon code already exists")
    doc = {
        "id": str(uuid.uuid4()),
        "used_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
        **body.model_dump(),
        "code": code,
    }
    await db.coupons.insert_one(doc)
    doc.pop("_id", None)
    return doc


class CouponPatch(BaseModel):
    discount_type: Optional[Literal["percent", "fixed"]] = None
    discount_value: Optional[float] = None
    min_order_amount: Optional[float] = None
    max_discount: Optional[float] = None
    start_date: Optional[str] = None
    expiry_date: Optional[str] = None
    usage_limit: Optional[int] = None
    active: Optional[bool] = None


@api_router.patch("/shop/coupons/{coupon_id}")
async def update_coupon(coupon_id: str, body: CouponPatch):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    res = await db.coupons.update_one({"id": coupon_id}, {"$set": upd})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Coupon not found")
    return {"ok": True}


@api_router.delete("/shop/coupons/{coupon_id}")
async def delete_coupon(coupon_id: str):
    res = await db.coupons.delete_one({"id": coupon_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Coupon not found")
    return {"ok": True}


# ============================================================================
# REFERRAL / COUPON ORDERS / WITHDRAWALS / FILE UPLOADS
# ============================================================================
REFERRAL_COMMISSION_PCT = 10  # fixed 10% — enforced server-side


async def _seed_referral():
    """Idempotent dummy referral data (coupon orders in shop_orders, earnings, withdrawal requests)."""
    if await db.referral_earnings.count_documents({}) > 0:
        return
    coupons = [c async for c in db.guruji_coupons.find({"active": True}, {"_id": 0})]
    users = await db.users.find({}, {"_id": 0}).to_list(200)
    products = await db.shop_products.find({}, {"_id": 0}).to_list(50)
    if not coupons or not users or not products:
        return
    rng = random.Random(4711)
    now = datetime.now(timezone.utc)
    STATUSES = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"]
    ref_seq = 70000
    for _ in range(50):
        u = rng.choice(users); c = rng.choice(coupons); p = rng.choice(products)
        qty = rng.randint(1, 2)
        total = int(p["price"] * qty)
        commission = round(total * REFERRAL_COMMISSION_PCT / 100, 2)
        ref_seq += 1
        ordered_at = now - timedelta(days=rng.randint(1, 90), hours=rng.randint(0, 23))
        order_id = str(uuid.uuid4())
        earning_id = str(uuid.uuid4())
        delivery = rng.choices(STATUSES, weights=[3, 2, 9, 1, 1])[0]
        # Coupon orders are written into the SAME central shop_orders collection.
        await db.shop_orders.insert_one({
            "id": order_id,
            "order_id": f"REF-{ref_seq}",
            "customer_kind": "user",
            "customer_id": u["id"], "customer_name": u["name"], "customer_phone": u["phone"],
            "user_id": u["id"], "user_name": u["name"], "user_phone": u["phone"],
            "coupon_code": c["code"],
            "guruji_id": c["guruji_id"], "guruji_name": c["guruji_name"],
            "product_id": p.get("product_id"), "product_name": p["name"],
            "product_image": (p.get("images") or [""])[0],
            "product_price": p["price"],
            "size": rng.choice(p.get("sizes") or ["Standard"]),
            "product_size": rng.choice(p.get("sizes") or ["Standard"]),
            "quantity": qty,
            "unit_price": p["price"],
            "total_amount": total,
            "payment_status": rng.choices(["Paid", "Cash on Delivery"], weights=[7, 3])[0],
            "delivery_status": delivery,
            "delivery_address": rng.choice(CITIES),
            "ordered_at": ordered_at.isoformat(),
            "tracking_history": [{"status": "Ordered", "at": ordered_at.isoformat()}] + (
                [{"status": delivery, "at": (ordered_at + timedelta(hours=rng.randint(6, 48))).isoformat()}] if delivery != "Ordered" else []),
            "earning_id": earning_id,
        })
        await db.referral_earnings.insert_one({
            "id": earning_id,
            "order_id": order_id, "order_ref_id": f"REF-{ref_seq}",
            "guruji_id": c["guruji_id"], "guruji_name": c["guruji_name"],
            "coupon_code": c["code"],
            "user_id": u["id"], "user_name": u["name"],
            "product_id": p.get("product_id"), "product_name": p["name"],
            "product_amount": total,
            "commission_pct": REFERRAL_COMMISSION_PCT,
            "earning_amount": commission,
            "created_at": ordered_at.isoformat(),
            "withdrawn_in": None,
        })

    # Create ~6 withdrawal requests: mix of paid + unpaid
    from collections import defaultdict
    all_earnings = [e async for e in db.referral_earnings.find({}, {"_id": 0})]
    by_guru = defaultdict(list)
    for e in all_earnings:
        by_guru[e["guruji_id"]].append(e)
    wd_seq = 80000
    for guruji_id, es in by_guru.items():
        if len(es) < 2:
            continue
        pick_k = min(rng.randint(2, min(5, len(es))), len(es))
        earnings_pick = rng.sample(es, k=pick_k)
        total_wd = round(sum(e["earning_amount"] for e in earnings_pick), 2)
        if total_wd < 2000:
            continue
        wd_seq += 1
        wd_id = str(uuid.uuid4())
        is_paid = rng.random() < 0.35
        req_date = (now - timedelta(days=rng.randint(3, 30))).isoformat()
        paid_at = (now - timedelta(days=rng.randint(0, 2))).isoformat() if is_paid else None
        await db.referral_withdrawals.insert_one({
            "id": wd_id,
            "request_id": f"WD-{wd_seq}",
            "guruji_id": guruji_id,
            "guruji_name": es[0]["guruji_name"],
            "coupon_code": es[0]["coupon_code"],
            "amount": total_wd,
            "earning_ids": [e["id"] for e in earnings_pick],
            "status": "Paid" if is_paid else "Unpaid",
            "request_date": req_date,
            "paid_at": paid_at,
            "transaction_id": (f"TXN{rng.randint(10**11, 10**12-1)}" if is_paid else None),
            "proof_url": (f"https://picsum.photos/seed/proof-{wd_seq}/800/600" if is_paid else None),
        })
        if is_paid:
            await db.referral_earnings.update_many(
                {"id": {"$in": [e["id"] for e in earnings_pick]}},
                {"$set": {"withdrawn_in": wd_id}},
            )


# ---------------------------------------------------------------- COUPONS
@api_router.get("/gurujis/{guruji_id}/coupon")
async def get_guruji_coupon(guruji_id: str):
    g = await db.gurujis.find_one({"id": guruji_id}, {"_id": 0, "name": 1, "status": 1})
    if not g:
        raise HTTPException(status_code=404, detail="Guruji not found")
    coupon = await _ensure_guruji_coupon({"id": guruji_id, "name": g.get("name", ""), "status": g.get("status", "pending")})
    coupon["approval_status"] = g.get("status", "pending")
    return coupon


# ---------------------------------------------------------------- REFERRAL ORDERS
# NOTE: referral ("coupon code") orders are NOT a separate order system.
# They live in the SAME central `shop_orders` collection, just with a
# `coupon_code` + guruji fields set. This endpoint is a filtered view.
REF_DELIVERY = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"]


@api_router.get("/shop/referral-orders")
async def list_referral_orders(
    search: Optional[str] = Query(None),
    delivery_status: Optional[str] = Query("all"),
    guruji_id: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=5, le=1000),
):
    s, e = _validate_range(start_date, end_date)
    q: dict = {"coupon_code": {"$exists": True, "$ne": None}}
    if delivery_status and delivery_status != "all":
        q["delivery_status"] = delivery_status
    if guruji_id:
        q["guruji_id"] = guruji_id
    if search:
        q["$or"] = [
            {"customer_name": {"$regex": re.escape(search), "$options": "i"}},
            {"user_name":     {"$regex": re.escape(search), "$options": "i"}},
            {"coupon_code":   {"$regex": re.escape(search), "$options": "i"}},
            {"guruji_name":   {"$regex": re.escape(search), "$options": "i"}},
            {"product_name":  {"$regex": re.escape(search), "$options": "i"}},
            {"order_id":      {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("ordered_at", s, e))
    total = await db.shop_orders.count_documents(q)
    rows = await db.shop_orders.find(q, {"_id": 0}).sort("ordered_at", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    # normalise customer fields for the coupon-orders view
    for r in rows:
        r.setdefault("user_name", r.get("customer_name", ""))
        r.setdefault("user_phone", r.get("customer_phone", ""))
        r.setdefault("product_price", r.get("unit_price", 0))
        r.setdefault("product_size", r.get("size", ""))
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


class DeliveryStatusBody(BaseModel):
    delivery_status: Literal["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"]


@api_router.patch("/shop/orders/{order_id}/delivery-status")
async def update_order_delivery_status(order_id: str, body: DeliveryStatusBody):
    """Central delivery-status update — one record, reflected in Admin Panel,
    User App and Guruji App. Appends to tracking history."""
    now_iso = datetime.now(timezone.utc).isoformat()
    res = await db.shop_orders.update_one(
        {"id": order_id},
        {"$set": {"delivery_status": body.delivery_status},
         "$push": {"tracking_history": {"status": body.delivery_status, "at": now_iso}}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"ok": True, "delivery_status": body.delivery_status}


@api_router.patch("/shop/referral-orders/{order_id}/delivery-status")
async def update_referral_order_status(order_id: str, body: DeliveryStatusBody):
    """Same central record as /shop/orders — kept as an alias for the coupon-orders tab."""
    return await update_order_delivery_status(order_id, body)


# ---------------------------------------------------------------- REFERRAL EARNINGS
@api_router.get("/gurujis/{guruji_id}/referral-earnings")
async def guruji_referral_earnings(
    guruji_id: str,
    search: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
):
    s, e = _validate_range(start_date, end_date)
    q: dict = {"guruji_id": guruji_id}
    if search:
        q["$or"] = [
            {"user_name":    {"$regex": re.escape(search), "$options": "i"}},
            {"product_name": {"$regex": re.escape(search), "$options": "i"}},
            {"product_id":   {"$regex": re.escape(search), "$options": "i"}},
            {"coupon_code":  {"$regex": re.escape(search), "$options": "i"}},
            {"order_ref_id": {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("created_at", s, e))
    rows = await db.referral_earnings.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return {
        "items": rows,
        "total": len(rows),
        "total_earning":  round(sum(r["earning_amount"] for r in rows), 2),
        "available":      round(sum(r["earning_amount"] for r in rows if not r.get("withdrawn_in")), 2),
        "withdrawn":      round(sum(r["earning_amount"] for r in rows if r.get("withdrawn_in")), 2),
    }


# ---------------------------------------------------------------- REFERRAL WITHDRAWALS
@api_router.get("/referral-withdrawals")
async def list_referral_withdrawals(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query("all"),
    guruji_id: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=5, le=1000),
):
    s, e = _validate_range(start_date, end_date)
    q: dict = {}
    if status and status != "all":
        q["status"] = status
    if guruji_id:
        q["guruji_id"] = guruji_id
    if search:
        q["$or"] = [
            {"guruji_name":  {"$regex": re.escape(search), "$options": "i"}},
            {"request_id":   {"$regex": re.escape(search), "$options": "i"}},
            {"coupon_code":  {"$regex": re.escape(search), "$options": "i"}},
        ]
    q.update(_date_query("request_date", s, e))
    total = await db.referral_withdrawals.count_documents(q)
    rows = await db.referral_withdrawals.find(q, {"_id": 0}).sort("request_date", -1).skip((page - 1) * page_size).limit(page_size).to_list(page_size)
    totals = {
        "total":  total,
        "paid":   sum(r["amount"] for r in rows if r["status"] == "Paid"),
        "unpaid": sum(r["amount"] for r in rows if r["status"] != "Paid"),
    }
    return {"items": rows, "total": total, "page": page, "page_size": page_size, "totals": totals}


class WithdrawalPaidBody(BaseModel):
    transaction_id: str
    proof_url: str


@api_router.post("/referral-withdrawals/{wd_id}/mark-paid")
async def mark_withdrawal_paid(wd_id: str, body: WithdrawalPaidBody):
    if not body.transaction_id.strip():
        raise HTTPException(status_code=422, detail="Transaction ID is required")
    if not body.proof_url.strip():
        raise HTTPException(status_code=422, detail="Payment proof is required")
    wd = await db.referral_withdrawals.find_one({"id": wd_id}, {"_id": 0})
    if not wd:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")
    if wd["status"] == "Paid":
        raise HTTPException(status_code=409, detail="Already marked paid")
    now_iso = datetime.now(timezone.utc).isoformat()
    await db.referral_withdrawals.update_one({"id": wd_id}, {"$set": {
        "status": "Paid",
        "transaction_id": body.transaction_id.strip(),
        "proof_url": body.proof_url.strip(),
        "paid_at": now_iso,
    }})
    # Mark included earnings as withdrawn (clears them from Guruji's available balance)
    await db.referral_earnings.update_many(
        {"id": {"$in": wd.get("earning_ids", [])}},
        {"$set": {"withdrawn_in": wd_id}},
    )
    return {"ok": True, "status": "Paid", "paid_at": now_iso}


@api_router.get("/referral-withdrawals/{wd_id}/earnings")
async def withdrawal_earnings_detail(wd_id: str):
    wd = await db.referral_withdrawals.find_one({"id": wd_id}, {"_id": 0})
    if not wd:
        raise HTTPException(status_code=404, detail="Withdrawal request not found")
    rows = await db.referral_earnings.find({"id": {"$in": wd.get("earning_ids", [])}}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return {"withdrawal": wd, "items": rows, "total": len(rows), "sum": round(sum(r["earning_amount"] for r in rows), 2)}


# ---------------------------------------------------------------- FILE UPLOADS
ALLOWED_UPLOAD_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"}


@api_router.post("/uploads")
async def upload_file(file: UploadFile = File(...)):
    """Upload a payment-proof image or PDF to Firebase Storage and return its public URL."""
    filename = file.filename or "file"
    ext = os.path.splitext(filename)[1].lower() or ".bin"
    if ext not in ALLOWED_UPLOAD_EXT:
        raise HTTPException(status_code=422, detail=f"Unsupported file type {ext}. Allowed: {sorted(ALLOWED_UPLOAD_EXT)}")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=422, detail="File too large (max 10 MB)")
    try:
        from firebase_service import get_storage_bucket
        bucket = get_storage_bucket()
        blob_name = f"admin-uploads/{uuid.uuid4().hex}{ext}"
        blob = bucket.blob(blob_name)
        blob.upload_from_string(content, content_type=file.content_type or "application/octet-stream")
        blob.make_public()
        return {"url": blob.public_url, "path": blob_name, "filename": filename}
    except Exception as ex:
        logging.getLogger(__name__).exception("Firebase Storage upload failed, falling back to local disk")
        # Fallback: save to /app/backend/uploads and serve via /api/uploads/<name>
        os.makedirs("/app/backend/uploads", exist_ok=True)
        blob_name = f"{uuid.uuid4().hex}{ext}"
        with open(f"/app/backend/uploads/{blob_name}", "wb") as f:
            f.write(content)
        base = os.environ.get("PUBLIC_BACKEND_URL", "")
        return {"url": f"{base}/api/uploads/{blob_name}", "path": blob_name, "filename": filename, "warning": str(ex)[:200]}


@api_router.get("/uploads/{filename}")
async def get_upload(filename: str):
    """Local-disk fallback path — served when Firebase Storage upload wasn't available."""
    from fastapi.responses import FileResponse
    path = f"/app/backend/uploads/{filename}"
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path)


# ==================== FIREBASE ROUTER ====================
# Mounted BEFORE api_router so any overlapping paths (e.g. /api/dashboard,
# /api/users) are served by the Firestore-backed handlers first. The old
# MongoDB routes only handle paths the Firebase router doesn't define.
try:
    from firebase_router import fb_router  # noqa: E402
    from firebase_service import init_firebase  # noqa: E402
    init_firebase()
    app.include_router(fb_router)
    logging.getLogger(__name__).info("Firebase router mounted")
except Exception as _fb_err:  # pragma: no cover - startup diagnostic
    logging.getLogger(__name__).error("Firebase router NOT mounted: %s", _fb_err)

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
