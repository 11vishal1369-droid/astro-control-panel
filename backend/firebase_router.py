"""
Firebase-backed API router. Replaces the old MongoDB reads with real Firestore
queries. Kept intentionally close to the existing response shape (each endpoint
returns `{items, total, page, page_size}` — the same envelope the frontend already
consumes). Fields on each item are the raw Firestore document fields (plus `id`).

Auth model:
  - `/auth/verify` and `/auth/bootstrap-admin` are unauthenticated at the route
    level but validate tokens internally.
  - Every other route requires a valid Firebase ID token WITH `admin: true`
    custom claim (via `require_admin`).
"""
from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Header, Query, Body
from firebase_admin import auth as fb_auth
from pydantic import BaseModel, EmailStr

from firebase_service import (
    BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_SECRET,
    collection_count,
    doc_to_dict,
    get_current_user,
    get_firestore,
    init_firebase,
    is_placeholder,
    list_collection,
    require_admin,
)

log = logging.getLogger(__name__)

fb_router = APIRouter(prefix="/api", tags=["firebase"])


# ============================================================================
# AUTH ENDPOINTS
# ============================================================================
@fb_router.post("/auth/verify")
async def auth_verify(user: Dict[str, Any] = Depends(get_current_user)):
    """
    Verify the bearer token and return sanitised user info.
    The frontend calls this once on login to determine admin status.
    """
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
    secret: Optional[str] = None  # optional if the email matches FIREBASE_BOOTSTRAP_ADMIN_EMAIL


@fb_router.post("/auth/bootstrap-admin")
async def bootstrap_admin(body: BootstrapBody):
    """
    One-shot admin grant. Two ways to authorise this call:
      1. The `secret` field matches env var `BOOTSTRAP_ADMIN_SECRET`, OR
      2. `body.email` matches env var `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` AND no admin
         yet exists in the project (so nobody can silently upgrade themselves after
         admins have been provisioned).
    """
    init_firebase()
    email = body.email.lower()

    authorised = False
    if BOOTSTRAP_ADMIN_SECRET and (body.secret or "") == BOOTSTRAP_ADMIN_SECRET:
        authorised = True
    elif BOOTSTRAP_ADMIN_EMAIL and email == BOOTSTRAP_ADMIN_EMAIL.lower():
        # Check whether any admin already exists. We iterate all users (fine
        # for small projects) and abort if one already has the admin claim.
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
    """Existing admins can promote other users to admin (no secret required)."""
    init_firebase()
    try:
        user = fb_auth.get_user_by_email(body.email.lower())
    except fb_auth.UserNotFoundError:
        raise HTTPException(status_code=404, detail="User not found")
    fb_auth.set_custom_user_claims(user.uid, {"admin": True})
    return {"ok": True, "uid": user.uid, "email": body.email.lower()}


@fb_router.post("/auth/revoke-admin", dependencies=[Depends(require_admin)])
async def revoke_admin(body: BootstrapBody, current: Dict[str, Any] = Depends(require_admin)):
    """Admins can demote other users. Cannot demote themselves."""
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
    "wallet_transactions": "wallet transactions",  # note the space
    "support": "Support",
    "notifications": "Notifications",
}


@fb_router.get("/dashboard", dependencies=[Depends(require_admin)])
async def firebase_dashboard():
    """Real Firestore counts + zeroed-out KPIs when data is absent."""
    counts = {k: collection_count(v) for k, v in COLLECTION_NAMES.items()}
    # Earnings: sum wallet_transactions.amount if the field exists.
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
    }


# ============================================================================
# COLLECTION LIST ENDPOINTS
# Each returns {items, total, page, page_size} with items being raw Firestore
# docs (plus `id`). No field renaming — the frontend consumes them as-is.
# ============================================================================
def _paginate(coll_name: str, page: int, page_size: int, order_by: Optional[str] = None):
    return list_collection(coll_name, page=page, page_size=page_size, order_by=order_by)


@fb_router.get("/fb/users", dependencies=[Depends(require_admin)])
async def fb_list_users(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["users"], page, page_size)


@fb_router.get("/fb/gurujis", dependencies=[Depends(require_admin)])
async def fb_list_gurujis(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["gurujis"], page, page_size)


@fb_router.get("/fb/sessions", dependencies=[Depends(require_admin)])
async def fb_list_sessions(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["sessions"], page, page_size)


@fb_router.get("/fb/orders", dependencies=[Depends(require_admin)])
async def fb_list_orders(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["orders"], page, page_size)


@fb_router.get("/fb/products", dependencies=[Depends(require_admin)])
async def fb_list_products(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["products"], page, page_size)


@fb_router.get("/fb/wallet-transactions", dependencies=[Depends(require_admin)])
async def fb_list_wallet_transactions(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["wallet_transactions"], page, page_size)


@fb_router.get("/fb/support", dependencies=[Depends(require_admin)])
async def fb_list_support(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["support"], page, page_size)


@fb_router.get("/fb/notifications", dependencies=[Depends(require_admin)])
async def fb_list_notifications(page: int = Query(1, ge=1), page_size: int = Query(25, ge=1, le=200)):
    return _paginate(COLLECTION_NAMES["notifications"], page, page_size)


# ============================================================================
# GENERIC DOC READ / UPDATE (used by the existing UI for detail views)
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
    """Public health endpoint. Does NOT require auth — used by Docker healthcheck."""
    try:
        init_firebase()
        db = get_firestore()
        # Cheap read: list collections
        _ = list(db.collections())
        return {"ok": True, "firebase": "connected", "database_id": os.environ.get("FIRESTORE_DATABASE_ID", "default")}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Firebase unreachable: {e}")
