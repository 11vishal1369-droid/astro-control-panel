"""Create or remove one isolated Support ticket for browser smoke testing."""

import argparse
import uuid
from datetime import datetime, timezone

from dotenv import dotenv_values
from pymongo import MongoClient


parser = argparse.ArgumentParser()
parser.add_argument("action", choices=["seed", "cleanup"])
parser.add_argument("--ticket-id")
args = parser.parse_args()
env = dotenv_values("/app/backend/.env")
client = MongoClient(env["MONGO_URL"])
db = client[env["DB_NAME"]]

if args.action == "seed":
    suffix = uuid.uuid4().hex[:8]
    ticket_id = f"TEST_UI_TICKET_{suffix}"
    now = datetime.now(timezone.utc).isoformat()
    ticket = {
        "id": ticket_id,
        "ticket_id": f"TK-UI-{suffix}",
        "audience": "user",
        "sender_id": f"TEST_UI_USER_{suffix}",
        "sender_name": f"TEST UI Support {suffix}",
        "sender_phone": f"TESTPHONE{suffix}",
        "sender_photo": "",
        "description": "TEST UI support lifecycle",
        "status": "Open",
        "created_at": now,
        "last_message_at": now,
    }
    message = {
        "id": f"TEST_UI_MSG_{suffix}",
        "ticket_id": ticket_id,
        "author": "sender",
        "author_name": ticket["sender_name"],
        "text": ticket["description"],
        "at": now,
    }
    db.support_tickets.insert_one(ticket)
    db.ticket_messages.insert_one(message)
    print(f"{ticket_id}|{ticket['sender_name']}")
else:
    if not args.ticket_id or not args.ticket_id.startswith("TEST_UI_TICKET_"):
        raise SystemExit("A TEST_UI_TICKET_ id is required for cleanup")
    db.ticket_messages.delete_many({"ticket_id": args.ticket_id})
    db.support_tickets.delete_one({"id": args.ticket_id})
    print(f"cleaned:{args.ticket_id}")

client.close()
