import os
import tempfile

# Point the app at a throwaway SQLite DB before it is imported
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"
os.environ["ENVIRONMENT"] = "test"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


def make_user(email="ama@example.com", password="secret123"):
    """A signed-in client that sends its CSRF token automatically."""
    c = TestClient(app)
    r = c.post("/api/auth/register", json={"email": email, "password": password})
    assert r.status_code == 202, r.text
    r = c.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    c.headers["X-CSRF-Token"] = r.json()["csrf_token"]
    return c


@pytest.fixture
def client():
    return make_user()
