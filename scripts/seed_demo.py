"""Create (or reset) the judges' test account with sample data.

Usage:
    DEMO_EMAIL=judge@daymark.app DEMO_PASSWORD='...' python -m scripts.seed_demo
"""
import os
import sys

from app.database import SessionLocal
from app.models import Task, TaskList, User
from app.security import hash_password

SAMPLE = {
    "Work": [("Prepare ATF demo video", False), ("Write README", True), ("Deploy to Render", True)],
    "Personal": [("Buy groceries", False), ("Call mum", True), ("Gym at 6pm", False)],
    "Reading": [("Finish chapter 4", False)],
}


def main():
    email = os.environ.get("DEMO_EMAIL", "judge@daymark.app").strip().lower()
    password = os.environ.get("DEMO_PASSWORD")
    if not password or len(password) < 8:
        sys.exit("Set DEMO_PASSWORD (at least 8 characters).")

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            db.delete(user)  # wipes its lists, tasks and sessions too
            db.commit()
        user = User(email=email, password_hash=hash_password(password))
        db.add(user)
        db.flush()
        for name, tasks in SAMPLE.items():
            tl = TaskList(user_id=user.id, name=name)
            db.add(tl)
            db.flush()
            db.add_all(Task(list_id=tl.id, title=t, is_completed=done) for t, done in tasks)
        db.commit()
        print(f"Demo account ready: {email}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
