"""End-to-end Pytest integration tests for DevFlow AI backend."""

import os
import tempfile
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Use an isolated temporary SQLite database for tests
_test_db_fd, _test_db_path = tempfile.mkstemp(suffix=".db")
os.close(_test_db_fd)
TEST_DATABASE_URL = f"sqlite:///{_test_db_path}"

from app.db.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

test_engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def _register_and_headers(client: TestClient, email: str, role: str = "developer") -> dict:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Engineer",
            "email": email,
            "password": "Password123!",
            "role": role,
        },
    )
    assert resp.status_code == 201
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_register_login_and_me(client: TestClient):
    headers = _register_and_headers(client, "alice@devflow.ai", role="admin")

    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@devflow.ai"
    # Public signup must always assign developer role (prevents privilege escalation)
    assert me_resp.json()["role"] == "developer"

    # Non-admin cannot promote roles
    user_id = me_resp.json()["id"]
    role_resp = client.put(
        f"/api/v1/auth/users/{user_id}/role",
        headers=headers,
        json={"role": "admin"},
    )
    assert role_resp.status_code == 403

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@devflow.ai", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@devflow.ai", "password": "wrong"},
    )
    assert bad_login.status_code == 401

    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401


def test_project_crud_and_authorization(client: TestClient):
    owner_headers = _register_and_headers(client, "owner@devflow.ai", role="developer")
    other_headers = _register_and_headers(client, "other@devflow.ai", role="developer")

    create_resp = client.post(
        "/api/v1/projects",
        headers=owner_headers,
        json={
            "name": "API Gateway",
            "description": "Core routing service",
            "status": "active",
            "deadline": "2027-01-30",
            "member_ids": [],
        },
    )
    assert create_resp.status_code == 201
    proj_id = create_resp.json()["id"]

    list_resp = client.get("/api/v1/projects", headers=owner_headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    # Non-owner developer cannot delete
    forbidden = client.delete(f"/api/v1/projects/{proj_id}", headers=other_headers)
    assert forbidden.status_code == 403

    # Owner can update and delete
    update_resp = client.put(
        f"/api/v1/projects/{proj_id}",
        headers=owner_headers,
        json={"status": "completed"},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["status"] == "completed"

    del_resp = client.delete(f"/api/v1/projects/{proj_id}", headers=owner_headers)
    assert del_resp.status_code == 204


def test_issue_lifecycle_and_analytics(client: TestClient):
    headers = _register_and_headers(client, "dev@devflow.ai", role="developer")

    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "name": "Analytics Core",
            "description": "Metrics engine",
            "status": "active",
            "member_ids": [],
        },
    ).json()

    issue_resp = client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Fix division by zero in metrics",
            "description": "Empty project causes ZeroDivisionError",
            "priority": "high",
            "severity": "major",
            "project_id": proj["id"],
            "assignee_id": None,
        },
    )
    assert issue_resp.status_code == 201
    issue_id = issue_resp.json()["id"]

    # Update status to resolved
    upd = client.put(
        f"/api/v1/issues/{issue_id}",
        headers=headers,
        json={"status": "resolved"},
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "resolved"

    # Add comment
    cmt = client.post(
        f"/api/v1/issues/{issue_id}/comments",
        headers=headers,
        json={"content": "Added guard for total == 0."},
    )
    assert cmt.status_code == 201

    detail = client.get(f"/api/v1/issues/{issue_id}", headers=headers).json()
    assert len(detail["comments"]) == 1
    assert len(detail["history"]) == 1

    # Verify real database analytics
    analytics = client.get("/api/v1/analytics/overview", headers=headers).json()
    assert analytics["total_projects"] == 1
    assert analytics["total_issues"] == 1
    assert analytics["resolved_issues"] == 1
    assert analytics["task_completion_percentage"] == 100.0

    activities = client.get("/api/v1/activities", headers=headers).json()
    assert len(activities) >= 3


def test_ai_code_review_and_debug_fallback(client: TestClient, monkeypatch):
    headers = _register_and_headers(client, "ai@devflow.ai", role="developer")

    # Point Ollama to an unreachable port to verify graceful fallback
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:19999")
    from app.core.config import get_settings

    get_settings.cache_clear()

    review = client.post(
        "/api/v1/ai/code-review",
        headers=headers,
        json={
            "language": "python",
            "code": 'query = f"SELECT * FROM users WHERE id = {uid}"',
        },
    )
    assert review.status_code == 200
    body = review.json()
    assert body["is_fallback"] is True
    assert len(body["issues"]) >= 1
    assert "do not guarantee correctness" in body["disclaimer"].lower()

    debug = client.post(
        "/api/v1/ai/debug",
        headers=headers,
        json={
            "language": "python",
            "error_message": "TypeError: 'NoneType' object is not subscriptable",
            "stack_trace": "line 10",
            "code_snippet": "return row['id']",
        },
    )
    assert debug.status_code == 200
    assert debug.json()["is_fallback"] is True
    assert len(debug.json()["possible_fixes"]) >= 1

    history = client.get("/api/v1/ai/history", headers=headers)
    assert history.status_code == 200
    assert len(history.json()) == 2


def test_ai_ollama_valid_and_malformed_responses(client: TestClient, monkeypatch):
    import httpx

    headers = _register_and_headers(client, "ollama@devflow.ai", role="developer")

    class FakeResponse:
        def __init__(self, payload: dict):
            self._payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class FakeClientValid:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url):
            return FakeResponse({"models": [{"name": "llama3.2:latest"}]})

        async def post(self, url, json=None):
            return FakeResponse(
                {
                    "response": '{"overall_assessment": "Clean code", "quality_score": 90, "issues": [], "suggested_improvements": ["Add docstring"], "improved_code": "def f(): pass"}'
                }
            )

    monkeypatch.setattr(httpx, "AsyncClient", FakeClientValid)
    status_resp = client.get("/api/v1/ai/status", headers=headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["available"] is True
    assert "llama3.2:latest" in status_resp.json()["models"]

    review_resp = client.post(
        "/api/v1/ai/code-review",
        headers=headers,
        json={"language": "python", "code": "def f(): pass", "model": "llama3.2:latest"},
    )
    assert review_resp.status_code == 200
    assert review_resp.json()["is_fallback"] is False
    assert review_resp.json()["quality_score"] == 90

    class FakeClientMalformed(FakeClientValid):
        async def post(self, url, json=None):
            return FakeResponse({"response": "NOT VALID JSON AT ALL"})

    monkeypatch.setattr(httpx, "AsyncClient", FakeClientMalformed)
    malformed_resp = client.post(
        "/api/v1/ai/code-review",
        headers=headers,
        json={"language": "python", "code": "eval(user_input)"},
    )
    assert malformed_resp.status_code == 200
    assert malformed_resp.json()["is_fallback"] is True


def test_auth_duplicate_email_and_invalid_token(client: TestClient):
    _register_and_headers(client, "dup@devflow.ai")
    dup = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Dup User", "email": "dup@devflow.ai", "password": "Password123!"},
    )
    assert dup.status_code == 400

    bad_token = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_token.status_code == 401


def test_production_jwt_secret_guard():
    from app.core.config import Settings

    with pytest.raises(ValueError):
        Settings(APP_ENV="production", JWT_SECRET_KEY="devflow-ai-local-dev-secret-change-in-production")

    prod_ok = Settings(APP_ENV="production", JWT_SECRET_KEY="a" * 32)
    assert prod_ok.APP_ENV == "production"


def test_issue_filtering_and_error_handling(client: TestClient):
    headers = _register_and_headers(client, "filter@devflow.ai")
    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={"name": "FilterProj", "description": "Testing filters", "status": "active", "member_ids": []},
    ).json()

    client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Critical Auth Bug",
            "description": "Token validation fails",
            "priority": "critical",
            "severity": "critical",
            "project_id": proj["id"],
            "assignee_id": None,
        },
    )
    client.post(
        "/api/v1/issues",
        headers=headers,
        json={
            "title": "Minor UI Polish",
            "description": "Button spacing",
            "priority": "low",
            "severity": "minor",
            "project_id": proj["id"],
            "assignee_id": None,
        },
    )

    crit = client.get("/api/v1/issues?priority=critical&search=Auth", headers=headers).json()
    assert len(crit) == 1
    assert crit[0]["title"] == "Critical Auth Bug"

    not_found = client.get("/api/v1/issues/99999", headers=headers)
    assert not_found.status_code == 404

    proj_not_found = client.get("/api/v1/projects/99999", headers=headers)
    assert proj_not_found.status_code == 404


def test_analytics_with_multiple_records(client: TestClient):
    h1 = _register_and_headers(client, "u1@devflow.ai")
    h2 = _register_and_headers(client, "u2@devflow.ai")
    u1_id = client.get("/api/v1/auth/me", headers=h1).json()["id"]

    p1 = client.post(
        "/api/v1/projects",
        headers=h1,
        json={"name": "Proj A", "description": "Desc A", "status": "active", "member_ids": []},
    ).json()
    p2 = client.post(
        "/api/v1/projects",
        headers=h2,
        json={"name": "Proj B", "description": "Desc B", "status": "active", "member_ids": []},
    ).json()

    i1 = client.post(
        "/api/v1/issues",
        headers=h1,
        json={"title": "Issue 1", "description": "Desc 1", "priority": "high", "severity": "major", "project_id": p1["id"], "assignee_id": u1_id},
    ).json()
    client.post(
        "/api/v1/issues",
        headers=h1,
        json={"title": "Issue 2", "description": "Desc 2", "priority": "low", "severity": "minor", "project_id": p1["id"], "assignee_id": u1_id},
    )
    client.post(
        "/api/v1/issues",
        headers=h2,
        json={"title": "Issue 3", "description": "Desc 3", "priority": "critical", "severity": "critical", "project_id": p2["id"], "assignee_id": None},
    )

    client.put(f"/api/v1/issues/{i1['id']}", headers=h1, json={"status": "resolved"})

    overview = client.get("/api/v1/analytics/overview", headers=h1).json()
    assert overview["total_projects"] == 2
    assert overview["total_developers"] == 2
    assert overview["total_issues"] == 3
    assert overview["resolved_issues"] == 1
    assert overview["pending_issues"] == 2
    assert overview["task_completion_percentage"] == 33.3
