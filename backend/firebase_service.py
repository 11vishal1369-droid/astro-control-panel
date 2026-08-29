"""
Firebase service layer for the Admin Panel backend.

This module owns:
  - Firebase Admin SDK initialisation (service-account or env-var driven).
  - A cached Firestore client that talks to the project's *named* database
    ("default"), not the standard "(default)".
  - A cached Storage bucket handle.
  - Two FastAPI dependencies: `get_current_user` (verifies a Firebase ID
    token) and `require_admin` (also enforces the admin custom claim).

Credentials are loaded from ONE of the following, in order:
  1. `FIREBASE_SERVICE_ACCOUNT_JSON`  — raw JSON string (production/Docker friendly)
  2. `GOOGLE_APPLICATION_CREDENTIALS` — path to a JSON file
  3. individual `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`
     (handy for platforms that only allow scalar secrets)

The service account file/JSON is never returned to callers.
"""
from __future__ import annotations

import json
import logging
import os
from functools import lru_cache
from typing import Any, Dict, Optional

from fastapi import Depends, Header, HTTPException, status
import firebase_admin
from firebase_admin import auth as fb_auth, credentials, storage as fb_storage
from google.cloud import firestore as gfs

log = logging.getLogger(__name__)

FIREBASE_PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "astrology-app-91739")
FIRESTORE_DATABASE_ID = os.environ.get("FIRESTORE_DATABASE_ID", "default")
FIREBASE_STORAGE_BUCKET = os.environ.get("FIREBASE_STORAGE_BUCKET", "astrology-app-91739.firebasestorage.app")

# Env-secret guarding the one-shot bootstrap-admin endpoint.
BOOTSTRAP_ADMIN_SECRET = os.environ.get("BOOTSTRAP_ADMIN_SECRET", "")
BOOTSTRAP_ADMIN_EMAIL = os.environ.get("FIREBASE_BOOTSTRAP_ADMIN_EMAIL", "")


def _load_credential() -> credentials.Base:
    raw_json = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
    if raw_json:
        try:
            info = json.loads(raw_json)
        except json.JSONDecodeError as e:
            raise RuntimeError("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON") from e
        return credentials.Certificate(info)

    path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if path and os.path.exists(path):
        return credentials.Certificate(path)

    project = os.environ.get("FIREBASE_PROJECT_ID")
    client_email = os.environ.get("FIREBASE_CLIENT_EMAIL")
    private_key = os.environ.get("FIREBASE_PRIVATE_KEY")
    if project and client_email and private_key:
        # env vars often escape newlines as literal '\n' — normalise.
        info = {
            "type": "service_account",
            "project_id": project,
            "client_email": client_email,
            "private_key": private_key.replace("\\n", "\n"),
            "token_uri": "https://oauth2.googleapis.com/token",
        }
        return credentials.Certificate(info)

    raise RuntimeError(
        "No Firebase credentials found. Set FIREBASE_SERVICE_ACCOUNT_JSON, "
        "GOOGLE_APPLICATION_CREDENTIALS, or FIREBASE_PROJECT_ID+FIREBASE_CLIENT_EMAIL+FIREBASE_PRIVATE_KEY."
    )


def init_firebase() -> None:
    if firebase_admin._apps:
        return
    cred = _load_credential()
    firebase_admin.initialize_app(cred, {
        "projectId": FIREBASE_PROJECT_ID,
        "storageBucket": FIREBASE_STORAGE_BUCKET,
    })
    log.info("Firebase Admin SDK initialised for project=%s", FIREBASE_PROJECT_ID)


@lru_cache(maxsize=1)
def get_firestore() -> gfs.Client:
    init_firebase()
    return gfs.Client(
        project=FIREBASE_PROJECT_ID,
        credentials=_load_credential().get_credential(),
        database=FIRESTORE_DATABASE_ID,
    )


@lru_cache(maxsize=1)
def get_storage_bucket():
    init_firebase()
    return fb_storage.bucket(FIREBASE_STORAGE_BUCKET)


# --------------------------------------------------------------------------- auth deps
async def get_current_user(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    """
    FastAPI dependency: extracts the Bearer token and verifies it.
    Returns the decoded token dict (uid, email, custom claims, etc).
    """
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    token = authorization.split(None, 1)[1].strip()
    try:
        init_firebase()
        decoded = fb_auth.verify_id_token(token, check_revoked=False)
    except fb_auth.ExpiredIdTokenError:
        raise HTTPException(status_code=401, detail="Token expired")
    except (fb_auth.InvalidIdTokenError, fb_auth.RevokedIdTokenError):
        raise HTTPException(status_code=401, detail="Invalid token")
    except Exception as e:
        log.warning("Token verification failed: %s", e)
        raise HTTPException(status_code=401, detail="Invalid token") from e
    return decoded


async def require_admin(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """
    Enforces the `admin: true` custom claim OR bootstrap email match.
    """
    if user.get("admin") is True:
        return user
    email = (user.get("email") or "").lower()
    if BOOTSTRAP_ADMIN_EMAIL and email == BOOTSTRAP_ADMIN_EMAIL.lower():
        # user is the bootstrap admin, allow (they should still run /auth/bootstrap-admin to get the claim)
        return user
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")


# --------------------------------------------------------------------------- helpers
PLACEHOLDER_DOC_IDS = {"placeholder", "_init"}


def doc_to_dict(doc) -> Dict[str, Any]:
    """Convert a Firestore DocumentSnapshot into a plain JSON-serialisable dict,
    always including `id` (the Firestore document ID). Skips placeholder init docs."""
    data = doc.to_dict() or {}
    # Firestore returns google.cloud.firestore_v1.base_document.DocumentReference etc.
    # Coerce timestamps/datetimes/refs to primitives for JSON.
    return {"id": doc.id, **_normalise(data)}


def is_placeholder(doc) -> bool:
    if doc.id in PLACEHOLDER_DOC_IDS:
        return True
    data = doc.to_dict() or {}
    return set(data.keys()) == {"init"}


def _normalise(v: Any) -> Any:
    from datetime import datetime, date
    if v is None or isinstance(v, (str, int, float, bool)):
        return v
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if hasattr(v, "isoformat"):  # google.api_core.datetime_helpers.DatetimeWithNanoseconds
        try:
            return v.isoformat()
        except Exception:
            return str(v)
    if isinstance(v, dict):
        return {str(k): _normalise(val) for k, val in v.items()}
    if isinstance(v, list):
        return [_normalise(x) for x in v]
    # DocumentReference or GeoPoint etc.
    if hasattr(v, "path"):
        return {"_ref": v.path}
    return str(v)


def collection_count(name: str) -> int:
    """Efficient aggregation count, minus placeholder docs."""
    db = get_firestore()
    try:
        snap = db.collection(name).count().get()
        n = int(snap[0][0].value)
    except Exception as e:
        log.warning("count() failed for %s, falling back: %s", name, e)
        n = sum(1 for _ in db.collection(name).select([]).stream())
    # subtract the known placeholder if it exists (best-effort, single read)
    try:
        placeholder = db.collection(name).document("placeholder").get()
        if placeholder.exists:
            n -= 1
    except Exception:
        pass
    return max(0, n)


def list_collection(
    name: str,
    *,
    page: int = 1,
    page_size: int = 25,
    order_by: Optional[str] = None,
    descending: bool = True,
) -> Dict[str, Any]:
    """Simple paginated list. Skips placeholder docs. Uses in-memory sort
    when order_by is provided but the field may be missing on many docs."""
    db = get_firestore()
    q = db.collection(name)
    if order_by:
        try:
            direction = gfs.Query.DESCENDING if descending else gfs.Query.ASCENDING
            q = q.order_by(order_by, direction=direction)
        except Exception:
            pass
    # Firestore SDK doesn't have easy offset — we fetch (page*page_size) then slice
    # For an empty/very small dataset this is fine. For >10k rows this needs cursor pagination.
    limit = page * page_size
    docs = [d for d in q.limit(limit + 1).stream() if not is_placeholder(d)]
    total = collection_count(name)
    start = (page - 1) * page_size
    items = [doc_to_dict(d) for d in docs[start:start + page_size]]
    return {"items": items, "total": total, "page": page, "page_size": page_size}
