"""
Probe: does this project actually have Firestore, or are the 'collections'
sitting in Realtime Database instead?
"""
import os, json
os.environ.setdefault("GOOGLE_APPLICATION_CREDENTIALS", "/app/backend/firebase-service-account.json")

import firebase_admin
from firebase_admin import credentials, firestore, db as rtdb, auth as fb_auth

cred = credentials.Certificate(os.environ["GOOGLE_APPLICATION_CREDENTIALS"])
app = firebase_admin.initialize_app(cred, {
    "databaseURL": "https://astrology-app-91739-default-rtdb.asia-southeast1.firebasedatabase.app",
    "storageBucket": "astrology-app-91739.firebasestorage.app",
})

print("=" * 60)
print("A) Try Firestore named databases via Admin API")
print("=" * 60)
try:
    from google.cloud import firestore_admin_v1
    client = firestore_admin_v1.FirestoreAdminClient(credentials=cred.get_credential())
    parent = "projects/astrology-app-91739"
    dbs = client.list_databases(parent=parent)
    for d in dbs.databases:
        print(f"  DB name={d.name}  type={d.type_}  location={d.location_id}")
except Exception as e:
    print(f"  ERR: {e}")

print()
print("=" * 60)
print("B) Realtime Database — enumerate top-level keys")
print("=" * 60)
try:
    root = rtdb.reference("/").get(shallow=True)
    if isinstance(root, dict):
        print(f"  Found {len(root)} top-level keys: {list(root.keys())}")
        for key in list(root.keys())[:20]:
            try:
                # shallow get to see if it's a dict of docs
                sub = rtdb.reference(f"/{key}").get(shallow=True)
                if isinstance(sub, dict):
                    print(f"    {key}: {len(sub)} entries (keys sample: {list(sub.keys())[:5]})")
                else:
                    print(f"    {key}: {type(sub).__name__} = {str(sub)[:80]}")
            except Exception as ke:
                print(f"    {key}: ERR {ke}")
    else:
        print(f"  Root is not a dict: {type(root).__name__} = {str(root)[:200]}")
except Exception as e:
    print(f"  ERR: {e}")

print()
print("=" * 60)
print("C) Firebase Auth users")
print("=" * 60)
try:
    users = list(fb_auth.list_users(max_results=1000).iterate_all())
    print(f"  {len(users)} users")
    for u in users[:20]:
        print(f"    uid={u.uid}  email={u.email}  claims={u.custom_claims or {}}")
except Exception as e:
    print(f"  ERR: {e}")
