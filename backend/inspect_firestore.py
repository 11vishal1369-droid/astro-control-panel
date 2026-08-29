"""
Read-only Firebase inspection utility.

Purpose: connect via Firebase Admin SDK and enumerate every existing collection,
report document counts, and print a representative schema (field names + types)
for each collection — WITHOUT writing anything.

Run:  python -m app.inspect_firestore   (or)  python /app/backend/inspect_firestore.py
"""
import os
import json
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict

os.environ.setdefault("GOOGLE_APPLICATION_CREDENTIALS", "/app/backend/firebase-service-account.json")

import firebase_admin  # noqa: E402
from firebase_admin import credentials, firestore, auth as fb_auth  # noqa: E402


def _init():
    if not firebase_admin._apps:
        cred_path = os.environ["GOOGLE_APPLICATION_CREDENTIALS"]
        firebase_admin.initialize_app(credentials.Certificate(cred_path))
    # NOTE: this project uses a NAMED Firestore database called "default"
    # (created via console with that exact name) — not the standard "(default)".
    from google.cloud import firestore as gfs
    return gfs.Client(
        project=os.environ.get("FIREBASE_PROJECT_ID", "astrology-app-91739"),
        credentials=credentials.Certificate(os.environ["GOOGLE_APPLICATION_CREDENTIALS"]).get_credential(),
        database=os.environ.get("FIRESTORE_DATABASE_ID", "default"),
    )


def _type_of(v: Any) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, int):
        return "int"
    if isinstance(v, float):
        return "float"
    if isinstance(v, str):
        return "str"
    if isinstance(v, list):
        inner = {_type_of(x) for x in v[:5]}
        return f"list<{'|'.join(sorted(inner)) or 'any'}>"
    if isinstance(v, dict):
        return "map"
    return type(v).__name__


def inspect_collection(db, name: str, sample: int = 5) -> Dict[str, Any]:
    coll = db.collection(name)
    # Count via aggregation (efficient)
    try:
        count_snapshot = coll.count().get()
        total = int(count_snapshot[0][0].value)
    except Exception:
        # Fallback: stream just IDs
        total = sum(1 for _ in coll.select([]).stream())

    schema: Dict[str, Counter] = defaultdict(Counter)
    samples = []
    docs = list(coll.limit(sample).stream())
    for doc in docs:
        d = doc.to_dict() or {}
        samples.append({"id": doc.id, "fields": list(d.keys()), "preview": {k: _preview(v) for k, v in list(d.items())[:12]}})
        for k, v in d.items():
            schema[k][_type_of(v)] += 1

    return {
        "count": total,
        "sample_ids": [d.id for d in docs],
        "field_types": {k: dict(v) for k, v in schema.items()},
        "samples": samples,
    }


def _preview(v: Any):
    if isinstance(v, (str, int, float, bool)) or v is None:
        return v if not (isinstance(v, str) and len(v) > 80) else v[:80] + "…"
    if hasattr(v, "isoformat"):
        return v.isoformat()
    if isinstance(v, list):
        return [_preview(x) for x in v[:3]] + (["…"] if len(v) > 3 else [])
    if isinstance(v, dict):
        return {k: _preview(vv) for k, vv in list(v.items())[:6]}
    return str(type(v).__name__)


def main():
    db = _init()
    # discover collections
    print("=" * 80)
    print("FIREBASE CONNECTION")
    print("=" * 80)
    project = firebase_admin.get_app().project_id
    print(f"project_id: {project}")

    print()
    print("=" * 80)
    print("COLLECTIONS (root-level)")
    print("=" * 80)
    colls = sorted(db.collections(), key=lambda c: c.id)
    print(f"Found {len(colls)} collections: {[c.id for c in colls]}")
    print()

    report = {}
    for c in colls:
        print(f"---- Collection: {c.id} ----")
        try:
            info = inspect_collection(db, c.id, sample=3)
            report[c.id] = info
            print(f"  count: {info['count']}")
            print(f"  field_types:")
            for k, types in info["field_types"].items():
                print(f"    {k}: {types}")
            print(f"  sample_ids: {info['sample_ids']}")
            for s in info["samples"][:2]:
                print(f"    - id={s['id']}: {json.dumps(s['preview'], indent=6, default=str)[:600]}")
        except Exception as e:
            print(f"  ERROR: {e}")
            report[c.id] = {"error": str(e)}
        print()

    print()
    print("=" * 80)
    print("FIREBASE AUTH USERS")
    print("=" * 80)
    try:
        page = fb_auth.list_users(max_results=1000)
        users = list(page.iterate_all())
        print(f"Total auth users: {len(users)}")
        for u in users[:15]:
            claims = u.custom_claims or {}
            print(f"  uid={u.uid}  email={u.email}  disabled={u.disabled}  claims={claims}")
    except Exception as e:
        print(f"  ERROR listing users: {e}")

    Path("/tmp/firestore_report.json").write_text(json.dumps(report, indent=2, default=str))
    print("\nWritten full report to /tmp/firestore_report.json")


if __name__ == "__main__":
    main()
