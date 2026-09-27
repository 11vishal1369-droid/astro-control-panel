"""
Firebase-backed API router. Replaces the old MongoDB reads with real Firestore
queries. Returns raw Firestore document fields (plus `id`) so no field mapping
is imposed on the mobile-app team.

Every list endpoint accepts:
  - `search` — case-insensitive substring match on common name/phone/id fields
  - `status` — case-insensitive equality on the `status`/`state` field
  - `start_date` / `end_date` — ISO date filter against common timestamp fields
  - `page` / `page_size` — client-side pagination

Firestore has no native full-text search, so we fetch and filter in memory.
This is fine while collections are small; when they grow past ~10k rows we
should switch to explicit indexed queries and cursor pagination.
"""
from __future__ import annotations

import logging
import os
from datetime import datetime, timezone, date
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from firebase_admin import auth as fb_auth
from pydantic import BaseModel, EmailStr

from dummy_data import get_dummy_docs
from firebase_service import (
    BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_SECRET,
    collection_count,
    doc_to_dict,
    get_current_user,
    get_firestore,
    init_firebase,
    is_placeholder,
    require_admin,
)

log = logging.getLogger(__name__)

fb_router = APIRouter(prefix="/api", tags=["firebase"])

# Field names we try when searching / sorting. Firestore is schemaless and
# different collections may use different casings — we probe several.
NAME_FIELDS  = ("name", "displayName", "display_name", "fullName", "full_name", "customer_name", "sender_name", "guruji_name", "user_name", "title")
PHONE_FIELDS = ("phone", "phoneNumber", "phone_number", "mobile", "contact", "customer_phone", "sender_phone")
ID_FIELDS    = ("id", "uid", "orderId", "order_id", "ticketId", "ticket_id", "productId", "product_id", "sessionId", "session_id", "transactionId", "transaction_id")
DATE_FIELDS  = ("createdAt", "created_at", "created", "createdOn", "created_on", "orderedAt", "ordered_at", "timestamp", "date", "startedAt", "started_at", "sentAt", "sent_at")
STATUS_FIELDS = ("status", "state", "delivery_status", "deliveryStatus", "payment_status", "paymentStatus")


def _first_present(row: Dict[str, Any], fields) -> Optional[Any]:
    for f in fields:
        if f in row and row[f] not in (None, ""):
            return row[f]
    return None


def _matches_search(row: Dict[str, Any], needle: str) -> bool:
    n = needle.lower().strip()
    if not n:
        return True
    for f in NAME_FIELDS + PHONE_FIELDS + ID_FIELDS + ("email",):
        v = row.get(f)
        if v is not None and n in str(v).lower():
            return True
    # last-ditch: also try the doc id itself (already stored under "id")
    if row.get("id") and n in str(row["id"]).lower():
        return True
    return False


def _matches_status(row: Dict[str, Any], status: Optional[str]) -> bool:
    if not status or status.lower() == "all":
        return True
    s = status.lower().strip()
    for f in STATUS_FIELDS:
        v = row.get(f)
        if v is not None and str(v).lower() == s:
            return True
    return False


def _matches_date_range(row: Dict[str, Any], start: Optional[date], end: Optional[date]) -> bool:
    if not start and not end:
        return True
    v = _first_present(row, DATE_FIELDS)
    if v is None:
        return False  # date filter set but doc has no timestamp — exclude
    try:
        if isinstance(v, (int, float)):
            # Firestore epoch millis or seconds
            dt = datetime.fromtimestamp(v / 1000 if v > 10**12 else v, tz=timezone.utc)
        else:
            dt = datetime.fromisoformat(str(v).replace("Z", "+00:00"))
    except Exception:
        return False
    d = dt.date()
    if start and d < start:
        return False
    if end and d > end:
        return False
    return True


def _parse_date(s: Optional[str]) -> Optional[date]:
    if not s:
        return None
    try:
        return date.fromisoformat(s[:10])
    except Exception:
        raise HTTPException(status_code=422, detail=f"Invalid date: {s}. Use YYYY-MM-DD.")


def list_with_filters(
    name: str,
    *,
    search: Optional[str],
    status: Optional[str],
    start_date: Optional[str],
    end_date: Optional[str],
    page: int,
    page_size: int,
    extra_filter=None,
) -> Dict[str, Any]:
    """Fetch all non-placeholder docs, filter, sort by date desc, paginate."""
    db = get_firestore()
    s_date = _parse_date(start_date)
    e_date = _parse_date(end_date)

    source: List[Dict[str, Any]] = [
        doc_to_dict(snap)
        for snap in db.collection(name).stream()
        if not is_placeholder(snap)
    ]
    if not source:
        # View-only demo fallback: Firestore untouched, disappears automatically
        # once the mobile apps write real documents into this collection.
        source = get_dummy_docs(name)

    docs: List[Dict[str, Any]] = []
    for row in source:
        if extra_filter and not extra_filter(row):
            continue
        if not _matches_search(row, search or ""):
            continue
        if not _matches_status(row, status):
            continue
        if not _matches_date_range(row, s_date, e_date):
            continue
        docs.append(row)

    # sort newest first if a date field exists
    docs.sort(key=lambda r: str(_first_present(r, DATE_FIELDS) or ""), reverse=True)

    total = len(docs)
    start_i = (page - 1) * page_size
    return {
        "items": docs[start_i:start_i + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


# ============================================================================
# AUTH ENDPOINTS
# ============================================================================
@fb_router.post("/auth/verify")
async def auth_verify(user: Dict[str, Any] = Depends(get_current_user)):
    return {
        "uid": user["uid"],
        "email": user.get("email"),
        "email_verified": user.get("email_verified", False),
        "name": user.get("name"),
        "picture": user.get("picture"),
        "is_admin": bool(user.get("admin")),
        "provider": user.get("firebase", {}).get("sign_in_provider"),
    }


class BootstrapBody(BaseModel):
    email: EmailStr
    secret: Optional[str] = None


@fb_router.post("/auth/bootstrap-admin")
async def bootstrap_admin(body: BootstrapBody):
    init_firebase()
    email = body.email.lower()

    authorised = False
    if BOOTSTRAP_ADMIN_SECRET and (body.secret or "") == BOOTSTRAP_ADMIN_SECRET:
        authorised = True
    elif BOOTSTRAP_ADMIN_EMAIL and email == BOOTSTRAP_ADMIN_EMAIL.lower():
        try:
            existing_admin = False
            page = fb_auth.list_users(max_results=1000)
            for u in page.iterate_all():
                claims = u.custom_claims or {}
                if claims.get("admin") is True and (u.email or "").lower() != email:
                    existing_admin = True
                    break
            if existing_admin:
                raise HTTPException(status_code=403, detail="An admin already exists — use the secret or an existing admin to grant more admins.")
            authorised = True
        except HTTPException:
            raise
        except Exception as e:
            log.warning("Failed to list users for bootstrap: %s", e)
            authorised = False

    if not authorised:
        raise HTTPException(status_code=403, detail="Not authorised. Provide the correct secret or use the bootstrap email.")

    try:
        user = fb_auth.get_user_by_email(email)
    except fb_auth.UserNotFoundError:
        raise HTTPException(status_code=404, detail=f"No Firebase Auth user found for {email}. Please sign up first on the admin login page.")

    fb_auth.set_custom_user_claims(user.uid, {"admin": True})
    return {"ok": True, "uid": user.uid, "email": email, "claim": {"admin": True},
            "note": "User must sign out and sign back in for the new claim to take effect."}


@fb_router.post("/auth/grant-admin", dependencies=[Depends(require_admin)])
async def grant_admin(body: BootstrapBody):
    init_firebase()
    try:
        user = fb_auth.get_user_by_email(body.email.lower())
    except fb_auth.UserNotFoundError:
        raise HTTPException(status_code=404, detail="User not found")
    fb_auth.set_custom_user_claims(user.uid, {"admin": True})
    return {"ok": True, "uid": user.uid, "email": body.email.lower()}


@fb_router.post("/auth/revoke-admin", dependencies=[Depends(require_admin)])
async def revoke_admin(body: BootstrapBody, current: Dict[str, Any] = Depends(require_admin)):
    init_firebase()
    email = body.email.lower()
    if (current.get("email") or "").lower() == email:
        raise HTTPException(status_code=400, detail="Cannot revoke your own admin claim from here.")
    try:
        user = fb_auth.get_user_by_email(email)
    except fb_auth.UserNotFoundError:
        raise HTTPException(status_code=404, detail="User not found")
    fb_auth.set_custom_user_claims(user.uid, {"admin": False})
    return {"ok": True, "uid": user.uid, "email": email}


# ============================================================================
# DASHBOARD (Firestore-backed counts)
# ============================================================================
COLLECTION_NAMES = {
    "users": "users",
    "gurujis": "gurujis",
    "sessions": "sessions",
    "orders": "orders",
    "products": "products",
    "wallet_transactions": "wallet transactions",
    "support": "Support",
    "notifications": "Notifications",
    "puja_inquiries": "puja_inquiries",
}


@fb_router.get("/dashboard", dependencies=[Depends(require_admin)])
async def firebase_dashboard():
    counts = {k: collection_count(v) for k, v in COLLECTION_NAMES.items()}
    total_earnings = 0.0
    try:
        db = get_firestore()
        for doc in db.collection(COLLECTION_NAMES["wallet_transactions"]).stream():
            if is_placeholder(doc):
                continue
            data = doc.to_dict() or {}
            amt = data.get("amount") or data.get("total") or 0
            try:
                total_earnings += float(amt)
            except (TypeError, ValueError):
                pass
    except Exception as e:
        log.warning("earnings aggregation failed: %s", e)

    demo_data = False
    if all(v == 0 for v in counts.values()):
        # View-only demo fallback while Firestore is empty.
        demo_data = True
        counts = {k: len(get_dummy_docs(v)) for k, v in COLLECTION_NAMES.items()}
        total_earnings = sum(
            float(r.get("amount") or 0)
            for r in get_dummy_docs(COLLECTION_NAMES["wallet_transactions"])
            if r.get("status") == "success"
        )

    return {
        "counts": counts,
        "kpis": [
            {"key": "users",          "label": "Total Users",           "value": counts["users"]},
            {"key": "gurujis",        "label": "Total Gurujis",         "value": counts["gurujis"]},
            {"key": "sessions",       "label": "Total Consultations",   "value": counts["sessions"]},
            {"key": "orders",         "label": "Total Orders",          "value": counts["orders"]},
            {"key": "products",       "label": "Products",              "value": counts["products"]},
            {"key": "wallet_txns",    "label": "Wallet Transactions",   "value": counts["wallet_transactions"]},
            {"key": "support",        "label": "Support Tickets",       "value": counts["support"]},
            {"key": "notifications",  "label": "Notifications",         "value": counts["notifications"]},
            {"key": "earnings",       "label": "Total Earnings (INR)",  "value": round(total_earnings, 2)},
        ],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "empty_state": all(v == 0 for v in counts.values()),
        "demo_data": demo_data,
    }


# ============================================================================
# COLLECTION LIST ENDPOINTS — with search, status, and date-range filters
# ============================================================================
def _std_params(
    search: Optional[str] = Query(None, description="Case-insensitive substring on name/phone/email/id fields"),
    status: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=1000),
):
    return {"search": search, "status": status, "start_date": start_date, "end_date": end_date, "page": page, "page_size": page_size}


@fb_router.get("/fb/users", dependencies=[Depends(require_admin)])
async def fb_list_users(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["users"], **params)


@fb_router.get("/fb/gurujis", dependencies=[Depends(require_admin)])
async def fb_list_gurujis(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["gurujis"], **params)


@fb_router.get("/fb/sessions", dependencies=[Depends(require_admin)])
async def fb_list_sessions(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["sessions"], **params)


@fb_router.get("/fb/orders", dependencies=[Depends(require_admin)])
async def fb_list_orders(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["orders"], **params)


@fb_router.get("/fb/products", dependencies=[Depends(require_admin)])
async def fb_list_products(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["products"], **params)


@fb_router.get("/fb/wallet-transactions", dependencies=[Depends(require_admin)])
async def fb_list_wallet_transactions(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["wallet_transactions"], **params)


@fb_router.get("/fb/support", dependencies=[Depends(require_admin)])
async def fb_list_support(
    params: dict = Depends(_std_params),
    audience: Optional[str] = Query(None, description="Filter to 'user' or 'guruji' if the doc has an `audience` field"),
):
    extra = None
    if audience and audience in ("user", "guruji"):
        extra = lambda r: str(r.get("audience", "")).lower() == audience  # noqa: E731
    return list_with_filters(COLLECTION_NAMES["support"], **params, extra_filter=extra)


@fb_router.get("/fb/notifications", dependencies=[Depends(require_admin)])
async def fb_list_notifications(params: dict = Depends(_std_params)):
    return list_with_filters(COLLECTION_NAMES["notifications"], **params)


# Puja inquiries submitted from the User App's "Book Your Puja" flow.
# No dummy fallback — empty until real users submit inquiries.
PUJA_SEARCH_FIELDS = ("user_name", "userName", "name", "phone", "phoneNumber", "user_phone",
                      "puja_name", "pujaName", "puja", "puja_type", "pujaType", "type", "inquiry_id", "inquiryId")


@fb_router.get("/fb/puja-inquiries", dependencies=[Depends(require_admin)])
async def fb_list_puja_inquiries(
    search: Optional[str] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=1000),
):
    db = get_firestore()
    s_date = _parse_date(start_date)
    e_date = _parse_date(end_date)
    docs: List[Dict[str, Any]] = []
    for snap in db.collection(COLLECTION_NAMES["puja_inquiries"]).stream():
        if is_placeholder(snap):
            continue
        row = doc_to_dict(snap)
        if search:
            n = search.lower().strip()
            if not any(n in str(row.get(f, "")).lower() for f in PUJA_SEARCH_FIELDS if row.get(f) is not None):
                continue
        if not _matches_date_range(row, s_date, e_date):
            continue
        docs.append(row)
    docs.sort(key=lambda r: str(_first_present(r, DATE_FIELDS) or ""), reverse=True)
    total = len(docs)
    start_i = (page - 1) * page_size
    return {"items": docs[start_i:start_i + page_size], "total": total, "page": page, "page_size": page_size}


# ============================================================================
# GENERIC DOC READ / UPDATE
# ============================================================================
@fb_router.get("/fb/collections/{name}/{doc_id}", dependencies=[Depends(require_admin)])
async def fb_get_doc(name: str, doc_id: str):
    if name not in set(COLLECTION_NAMES.values()):
        raise HTTPException(status_code=404, detail="Unknown collection")
    db = get_firestore()
    snap = db.collection(name).document(doc_id).get()
    if not snap.exists:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc_to_dict(snap)


class DocUpdate(BaseModel):
    fields: Dict[str, Any]


@fb_router.patch("/fb/collections/{name}/{doc_id}", dependencies=[Depends(require_admin)])
async def fb_update_doc(name: str, doc_id: str, body: DocUpdate):
    if name not in set(COLLECTION_NAMES.values()):
        raise HTTPException(status_code=404, detail="Unknown collection")
    db = get_firestore()
    ref = db.collection(name).document(doc_id)
    if not ref.get().exists:
        raise HTTPException(status_code=404, detail="Document not found")
    ref.set(body.fields, merge=True)
    return doc_to_dict(ref.get())


# ============================================================================
# HEALTH
# ============================================================================
@fb_router.get("/fb/health")
async def fb_health():
    try:
        init_firebase()
        db = get_firestore()
        _ = list(db.collections())
        return {"ok": True, "firebase": "connected", "database_id": os.environ.get("FIRESTORE_DATABASE_ID", "default")}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Firebase unreachable: {e}")
