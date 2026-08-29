import os
os.environ.setdefault("GOOGLE_APPLICATION_CREDENTIALS", "/app/backend/firebase-service-account.json")

from google.cloud import firestore as gfs
from firebase_admin import credentials

cred = credentials.Certificate(os.environ["GOOGLE_APPLICATION_CREDENTIALS"])

# Try direct google.cloud.firestore Client
print("Attempt 1: google.cloud.firestore.Client(project=..., database='(default)')")
try:
    client = gfs.Client(project="astrology-app-91739", credentials=cred.get_credential(), database="(default)")
    cols = list(client.collections())
    print(f"  Found {len(cols)} collections: {[c.id for c in cols]}")
    for c in cols:
        docs = list(c.limit(3).stream())
        print(f"  {c.id}: {len(docs)} sample docs")
        for d in docs:
            data = d.to_dict() or {}
            print(f"    - {d.id}: fields={list(data.keys())[:15]}")
except Exception as e:
    print(f"  ERR: {type(e).__name__}: {e}")

print()
print("Attempt 2: literal 'default' (no parens)")
try:
    client = gfs.Client(project="astrology-app-91739", credentials=cred.get_credential(), database="default")
    cols = list(client.collections())
    print(f"  Found {len(cols)} collections: {[c.id for c in cols]}")
except Exception as e:
    print(f"  ERR: {type(e).__name__}: {e}")
