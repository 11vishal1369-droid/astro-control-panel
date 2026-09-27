"""Deterministic dummy datasets returned by the API when a Firestore
collection has no real documents yet.

Firestore is NEVER written to — this is a read-side, view-only fallback.
Once the mobile apps start writing real documents into a collection,
these rows automatically stop appearing for that collection.
"""
from __future__ import annotations

import random
from typing import Any, Dict, List

from datetime import datetime, timedelta, timezone

_NOW = datetime.now(timezone.utc)


def _ago(rng: random.Random, max_days: int, max_hours: int = 23) -> str:
    return (_NOW - timedelta(
        days=rng.randint(0, max_days),
        hours=rng.randint(0, max_hours),
        minutes=rng.randint(0, 59),
    )).isoformat()


# ---------------------------------------------------------------- pools
USER_FIRST = [
    "Aarav", "Priya", "Rohan", "Ishita", "Kabir", "Ananya", "Vihaan", "Sara",
    "Nikhil", "Meera", "Aditya", "Riya", "Karan", "Diya", "Arjun", "Devika",
    "Sahil", "Tanvi", "Manish", "Kavya", "Varun", "Shreya", "Amitabh", "Nandini",
    "Harsh", "Pooja", "Rahul", "Sneha", "Vikram", "Aarti", "Gaurav", "Lakshmi",
]
USER_LAST = [
    "Sharma", "Patel", "Verma", "Rao", "Singh", "Nair", "Gupta", "Fernandes",
    "Menon", "Chatterjee", "Kulkarni", "Deshmukh", "Malhotra", "Kapoor", "Reddy", "Iyer",
]

GURUJI_NAMES = [
    ("Pandit Rakesh Joshi", "Vedic Astrology"),
    ("Acharya Meera Iyer", "Tarot & Numerology"),
    ("Guru Devendra Nath", "Palmistry"),
    ("Acharya Vandana Kapoor", "Vastu Shastra"),
    ("Guru Yashwant Bhat", "Nadi Astrology"),
    ("Pandit Harivansh Ojha", "Kundli & Matchmaking"),
    ("Acharya Sanchita Ray", "Reiki & Healing"),
    ("Guru Bhavesh Modi", "Face Reading"),
    ("Acharya Radhika Sinha", "Tarot"),
    ("Pandit Ramesh Iyengar", "Prashna Kundli"),
    ("Acharya Nikhil Bhardwaj", "Vedic Astrology"),
    ("Guru Prakash Mishra", "Numerology"),
    ("Pandit Alok Shastri", "KP Astrology"),
    ("Acharya Divya Nambiar", "Tarot"),
    ("Guru Sameer Kher", "Palmistry"),
    ("Pandit Suresh Bhatt", "Vedic Astrology"),
    ("Acharya Nirmala Trivedi", "Tarot"),
    ("Guru Ashwin Bhargav", "Numerology"),
]

USER_PHOTOS = [
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
    "https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?crop=entropy&cs=srgb&fm=jpg&q=80&w=100",
]
GURUJI_PHOTOS = [
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1552058544-f2b08422138a?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1580489944761-15a19d654956?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?crop=entropy&cs=srgb&fm=jpg&q=80&w=400",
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

PRODUCT_POOL = [
    ("Rudraksha Mala 108 Beads", "Malas & Rosaries", 1499, ["Standard"], "mala"),
    ("Panchmukhi Yantra (Copper)", "Yantras & Idols", 2299, ["4x4 in", "6x6 in"], "yantra"),
    ("Sphatik Shiv Lingam", "Yantras & Idols", 3499, ["Small", "Medium", "Large"], "gems"),
    ("Vedic Astrology Book Set", "Books & Guides", 899, ["1 Volume", "3 Volume Set"], "vedic"),
    ("Copper Kalash for Puja", "Puja Essentials", 1199, ["500 ml", "1 L"], "mala"),
    ("Handmade Brass Diya (Pair)", "Puja Essentials", 649, ["Standard"], "yantra"),
    ("Certified Yellow Sapphire", "Gemstones", 12499, ["2 ct", "3 ct", "5 ct"], "gems"),
    ("Ruby (Manik) — Certified", "Gemstones", 15999, ["2 ct", "3 ct"], "gems"),
    ("Cotton Puja Dhoti", "Apparel", 799, ["S", "M", "L", "XL"], "vedic"),
    ("Emerald (Panna) — Certified", "Gemstones", 18499, ["3 ct", "5 ct"], "gems"),
    ("Seven Mukhi Rudraksha", "Malas & Rosaries", 2499, ["Standard"], "mala"),
    ("Shree Yantra (Brass)", "Yantras & Idols", 1999, ["3x3 in", "5x5 in"], "yantra"),
    ("Hanuman Chalisa (Pocket)", "Books & Guides", 199, ["Hindi", "English"], "vedic"),
    ("Gomti Chakra Set (11 pcs)", "Puja Essentials", 499, ["Standard"], "mala"),
    ("Navgraha Idol Set", "Yantras & Idols", 4999, ["Brass"], "yantra"),
    ("Red Coral (Moonga)", "Gemstones", 9999, ["4 ct", "6 ct"], "gems"),
    ("Meditation Kurta (Cotton)", "Apparel", 1299, ["M", "L", "XL"], "vedic"),
    ("Parad Shivling (Mercury)", "Yantras & Idols", 5999, ["Small", "Medium"], "yantra"),
    ("Sandalwood Mala", "Malas & Rosaries", 1099, ["Standard"], "mala"),
    ("Numerology Guide Book", "Books & Guides", 549, ["Paperback"], "vedic"),
    ("Camphor (Kapoor) 250g", "Puja Essentials", 299, ["Standard"], "mala"),
    ("Blue Sapphire (Neelam)", "Gemstones", 21999, ["3 ct", "5 ct"], "gems"),
    ("Pearl (Moti) — Certified", "Gemstones", 7999, ["5 ct", "7 ct"], "gems"),
    ("Copper Puja Thali Set", "Puja Essentials", 1599, ["6-inch", "8-inch"], "yantra"),
]

DELIVERY_STATUSES = ["Order Placed", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered", "Cancelled", "Returned"]

USER_COMPLAINTS = [
    "Payment deducted but consultation did not start.",
    "Guruji disconnected the call within 2 minutes.",
    "Refund not received for cancelled order.",
    "Unable to recharge wallet via UPI.",
    "Kundli PDF not downloading.",
    "App crashes when starting a video call.",
    "Wrong product delivered in my order.",
    "Chat history missing after app update.",
]
GURUJI_COMPLAINTS = [
    "Payout for last week not credited.",
    "Unable to update my rate per minute.",
    "Customer abused during chat — need action.",
    "Profile photo change not reflecting.",
    "Call quality poor on my end since update.",
    "My documents were rejected without reason.",
    "Session ended but minutes not counted.",
    "Need help changing my bank account details.",
]

NOTIF_POOL = [
    ("user", "Welcome to ExpertKundli", "Get your first consultation at 20% off."),
    ("user", "New Feature: Video Calls", "Face-to-face consultations are now live."),
    ("user", "Weekend Offer", "Flat ₹100 off on all kundli reports this weekend."),
    ("user", "Wallet Cashback", "Recharge ₹500+ and get 5% cashback instantly."),
    ("user", "Festive Sale Live", "Up to 40% off on gemstones and malas."),
    ("user", "Rate Your Session", "Loved your consultation? Rate your guruji."),
    ("user", "New: Matchmaking Reports", "Detailed kundli matching now available."),
    ("guruji", "Payout Schedule Updated", "Weekly payouts move to Fridays."),
    ("guruji", "Rating Boost Tips", "5 tips to grow your rating this month."),
    ("guruji", "New Rate Card", "You can now set separate video call rates."),
    ("guruji", "Document Reminder", "Keep your KYC documents up to date."),
    ("guruji", "Peak Hours Alert", "Evenings 7–11 PM see 3x more calls."),
    ("guruji", "Weekly Summary", "Your weekly performance report is ready."),
    ("guruji", "Policy Update", "Please review the updated cancellation policy."),
]

SPECIALTIES = [s for _, s in GURUJI_NAMES]


def _phone(rng: random.Random) -> str:
    return f"+91 {rng.randint(70000, 99999)} {rng.randint(10000, 99999)}"


def _img(seed_word: str) -> str:
    return f"https://picsum.photos/seed/{seed_word}/400/400"


# ---------------------------------------------------------------- builders
def _build_users() -> List[Dict[str, Any]]:
    rng = random.Random(1101)
    users = []
    for i in range(48):
        name = f"{USER_FIRST[i % len(USER_FIRST)]} {USER_LAST[(i * 7 + 3) % len(USER_LAST)]}"
        email = f"{name.split()[0].lower()}.{name.split()[1].lower()}{i}@example.com"
        users.append({
            "id": f"dummy-user-{i + 1:03d}",
            "name": name,
            "phone": _phone(rng),
            "email": email,
            "photo": USER_PHOTOS[i % len(USER_PHOTOS)],
            "createdAt": _ago(rng, 400),
            "wallet_balance": rng.randint(0, 5000),
            "status": "blocked" if i % 16 == 15 else "active",
        })
    return users


def _build_gurujis() -> List[Dict[str, Any]]:
    rng = random.Random(2202)
    gurujis = []
    for i, (name, specialty) in enumerate(GURUJI_NAMES):
        consults = rng.randint(120, 2400)
        rate_chat = rng.randint(12, 28)
        approved = i < 14
        gurujis.append({
            "id": f"dummy-guru-{i + 1:03d}",
            "name": name,
            "phone": _phone(rng),
            "photo": GURUJI_PHOTOS[i % len(GURUJI_PHOTOS)],
            "specialty": specialty,
            "status": "approved" if approved else "pending",
            "avg_rating": round(rng.uniform(3.8, 4.9), 1) if approved else None,
            "review_count": rng.randint(40, 900) if approved else 0,
            "total_consultations": consults if approved else 0,
            "total_earnings": consults * rate_chat * rng.randint(18, 32) if approved else 0,
            "rate_chat": rate_chat,
            "rate_call": rate_chat + rng.randint(8, 18),
            "rate_video": rate_chat + rng.randint(22, 40),
            "createdAt": _ago(rng, 300 if approved else 14),
        })
    return gurujis


def _build_sessions(users, gurujis) -> List[Dict[str, Any]]:
    rng = random.Random(3303)
    approved = [g for g in gurujis if g["status"] == "approved"]
    sessions = []
    for i in range(84):
        u = rng.choice(users)
        g = rng.choice(approved)
        ctype = rng.choices(["chat", "call", "video"], weights=[5, 4, 2])[0]
        duration = rng.randint(6, 55)
        rate = g.get(f"rate_{ctype}") or 20
        sessions.append({
            "id": f"dummy-session-{i + 1:03d}",
            "sessionId": f"SES-{100000 + i}",
            "user_name": u["name"],
            "user_phone": u["phone"],
            "guruji_name": g["name"],
            "type": ctype,
            "duration_min": duration,
            "per_minute_rate": rate,
            "amount": duration * rate,
            "status": rng.choices(["Completed", "Cancelled", "Scheduled"], weights=[7, 1, 2])[0],
            "startedAt": _ago(rng, 90),
        })
    return sessions


def _build_orders(users, gurujis) -> List[Dict[str, Any]]:
    rng = random.Random(4404)
    approved = [g for g in gurujis if g["status"] == "approved"]
    orders = []
    for i in range(46):
        kind = rng.choices(["user", "guruji"], weights=[7, 3])[0]
        customer = rng.choice(users) if kind == "user" else rng.choice(approved)
        p = rng.choice(PRODUCT_POOL)
        qty = rng.randint(1, 3)
        delivery = rng.choices(DELIVERY_STATUSES, weights=[1, 2, 2, 2, 2, 8, 1, 1])[0]
        orders.append({
            "id": f"dummy-order-{i + 1:03d}",
            "order_id": f"ORD-{50000 + i}",
            "customer_kind": kind,
            "customer_name": customer["name"],
            "customer_phone": customer["phone"],
            "product_id": f"PRD-{1000 + PRODUCT_POOL.index(p) + 1}",
            "product_name": p[0],
            "product_image": _img(p[4]),
            "quantity": qty,
            "unit_price": p[2],
            "total_amount": p[2] * qty,
            "size": rng.choice(p[3]),
            "payment_status": rng.choices(["Paid", "Cash on Delivery"], weights=[7, 3])[0],
            "delivery_status": delivery,
            "delivery_address": rng.choice(CITIES),
            "ordered_at": _ago(rng, 90),
        })
    return orders


def _build_products() -> List[Dict[str, Any]]:
    rng = random.Random(5505)
    products = []
    for i, (name, cat, price, sizes, seed_word) in enumerate(PRODUCT_POOL):
        products.append({
            "id": f"dummy-product-{i + 1:03d}",
            "product_id": f"PRD-{1000 + i + 1}",
            "name": name,
            "images": [_img(seed_word)],
            "price": price,
            "sizes": sizes,
            "description": f"Authentic {name.lower()} — quality checked and energised on request.",
            "category": cat,
            "active": True,
            "created_at": _ago(rng, 300),
        })
    return products


def _build_wallet(users) -> List[Dict[str, Any]]:
    rng = random.Random(6606)
    txns = []
    for i in range(60):
        u = rng.choice(users)
        txns.append({
            "id": f"dummy-txn-{i + 1:03d}",
            "transactionId": f"TXN{rng.randint(10**11, 10**12 - 1)}",
            "user_name": u["name"],
            "phone": u["phone"],
            "type": rng.choices(["credit", "debit"], weights=[6, 4])[0],
            "amount": rng.choice([99, 149, 199, 249, 299, 499, 999, 1499, 2499]),
            "status": rng.choices(["success", "pending", "failed"], weights=[88, 7, 5])[0],
            "createdAt": _ago(rng, 120),
        })
    return txns


def _build_support(users, gurujis) -> List[Dict[str, Any]]:
    rng = random.Random(7707)
    approved = [g for g in gurujis if g["status"] == "approved"]
    tickets = []
    for i in range(18):
        is_user = i % 2 == 0
        sender = rng.choice(users) if is_user else rng.choice(approved)
        created = _ago(rng, 40)
        tickets.append({
            "id": f"dummy-ticket-{i + 1:03d}",
            "ticket_id": f"TK-{100000 + i}",
            "audience": "user" if is_user else "guruji",
            "sender_name": sender["name"],
            "sender_phone": sender["phone"],
            "description": rng.choice(USER_COMPLAINTS if is_user else GURUJI_COMPLAINTS),
            "status": rng.choices(["Open", "In Progress", "Closed"], weights=[4, 3, 5])[0],
            "created_at": created,
            "last_message_at": created,
        })
    return tickets


def _build_notifications() -> List[Dict[str, Any]]:
    rng = random.Random(8808)
    notifs = []
    for i, (audience, title, message) in enumerate(NOTIF_POOL):
        notifs.append({
            "id": f"dummy-notif-{i + 1:03d}",
            "notification_id": f"NT-{200000 + i}",
            "audience": audience,
            "title": title,
            "message": message,
            "image": None,
            "link": None,
            "recipients": rng.randint(150, 4800) if audience == "user" else rng.randint(10, 60),
            "delivery_status": "Sent",
            "sent_by": "Aditya Rao",
            "sent_at": _ago(rng, 30),
        })
    return notifs


# ---------------------------------------------------------------- registry
_users = _build_users()
_gurujis = _build_gurujis()

_DUMMY: Dict[str, List[Dict[str, Any]]] = {
    "users": _users,
    "gurujis": _gurujis,
    "sessions": _build_sessions(_users, _gurujis),
    "orders": _build_orders(_users, _gurujis),
    "products": _build_products(),
    "wallet transactions": _build_wallet(_users),
    "Support": _build_support(_users, _gurujis),
    "Notifications": _build_notifications(),
    # puja_inquiries intentionally omitted — NO dummy data; populated by the User App.
}


def get_dummy_docs(collection_name: str) -> List[Dict[str, Any]]:
    """Return a copy of the dummy rows for a Firestore collection name,
    or an empty list when no dummy set exists for it."""
    return [dict(r) for r in _DUMMY.get(collection_name, [])]
