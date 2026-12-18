# DevFlow AI – Technical Interview Preparation Guide

## 1. Project Introduction & Problem Statement
**DevFlow AI** is an industry-style developer collaboration platform combining project management, issue tracking, database-driven engineering analytics, and local LLM-powered code review and debugging.

**Problem Solved:** Engineering teams often rely on disconnected tools for tracking work, reviewing code, and diagnosing failures, while cloud AI tools introduce API costs and source-code privacy concerns. DevFlow AI unifies these workflows and runs AI inference locally via Ollama with deterministic fallback when offline.

---

## 2. System Architecture & Technology Choices

- **Architecture:** Decoupled Client–Server Layered Architecture:
  - **Presentation (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS + Recharts.
  - **API Layer (`backend/app/api/routes/`)**: FastAPI routers (`auth`, `projects`, `issues`, `ai`, `analytics`, `activities`) with Pydantic v2 validation.
  - **Service Layer (`backend/app/services/`)**: `ai_service.py` (Ollama async client + fallback) and `activity_service.py` (audit logging).
  - **Data Layer (`backend/app/models/`, `backend/app/db/`)**: SQLAlchemy 2.0 ORM + Alembic migrations targeting PostgreSQL (primary) and SQLite (dev fallback).
- **Why React + TypeScript?** Component reusability, strict compile-time type safety matching backend Pydantic schemas, and code-splitting via `React.lazy` + Vite `manualChunks`.
- **Why FastAPI?** Native async I/O (`httpx` for non-blocking Ollama calls), automatic OpenAPI/Swagger docs, and Pydantic v2 schema validation.
- **Why PostgreSQL (with SQLite Fallback)?** Strict relational integrity, concurrent transactional writes, and rich indexing in production, while SQLite (with `PRAGMA foreign_keys=ON`) enables zero-config local development and fast isolated Pytest runs.

---

## 3. Core Engineering Implementations

### JWT Authentication & RBAC
- Passwords are salted and hashed with `bcrypt` in `backend/app/core/security.py`.
- `POST /api/v1/auth/login` issues an `HS256` JWT containing `sub` (user ID), `role`, and `exp`.
- `get_current_user` validates the bearer token and active user status; `require_admin` enforces admin-only access (e.g., `PUT /api/v1/auth/users/{user_id}/role`).
- Public `/auth/register` always assigns `role="developer"` to prevent privilege escalation.
- In production (`APP_ENV=production`), `Settings.validate_production_security` blocks startup if `JWT_SECRET_KEY` is still the dev default or shorter than 32 characters.

### SQLAlchemy Relationships & Alembic Migrations
- 8 normalized tables: `users`, `projects`, `project_members`, `issues`, `issue_comments`, `issue_history`, `activities`, `ai_review_history`.
- Composite index `ix_issues_status_priority` and unique constraint `uq_project_member` on `(project_id, user_id)`.
- Cascade rules (`ondelete="CASCADE"` for owned projects/comments/history, `ondelete="SET NULL"` for `issues.assignee_id`).
- Alembic manages versioned schema evolution (`5808362bc4ee_initial_schema.py`) and supports both SQLite and PostgreSQL (`alembic upgrade head --sql` verified).

### Ollama Integration, Validation & Heuristic Fallback
- `check_ollama_status()` queries `GET /api/tags` to detect installed local models (e.g., `llama3.2:3b`).
- `run_code_review()` and `run_debug_assistant()` send structured JSON-schema prompts with `format: "json"` and `keep_alive: "10m"` via `httpx.AsyncClient`.
- `_extract_json_block()` strips markdown fences and parses JSON; Pydantic validates every field.
- On `ReadTimeout`, connection failure, or malformed JSON, `_heuristic_code_review()` / `_heuristic_debug_assistant()` returns structured static analysis with `is_fallback=True` and an explicit advisory disclaimer.

### Testing Strategy & Security Considerations
- **Backend (Pytest):** 9 integration tests using an isolated temporary SQLite database covering auth, RBAC, CRUD, filtering, analytics math, mocked Ollama valid/malformed responses, and offline fallback.
- **Frontend (Vitest + RTL):** 4 component/flow tests verifying login, error toasts, navigation, project creation, AI code review, and AI debugger.
- **Security:** Never execute user-submitted code; strict CORS allowlist; parameterized ORM queries prevent SQL injection; secrets excluded via `.gitignore`.

### Challenges & Solutions
1. **Challenge:** `C:\` drive had only `0.24 GB` free space. **Solution:** Stored Python `.venv`, pip cache, and npm cache on `D:\capgemini`.
2. **Challenge:** Cold-start Ollama inference timed out at `45s`. **Solution:** Tuned timeout to `90s`, added `keep_alive: "10m"`, and preserved explicit fallback reporting.
3. **Challenge:** Initial frontend bundle exceeded `500 kB`. **Solution:** Added `React.lazy` route splitting and Vite `manualChunks`, reducing the entry chunk to `19.76 kB`.

---

## 4. 30 Technical Interview Questions & Answers

1. **Q: How does DevFlow AI handle authentication end-to-end?**
   **A:** Passwords are hashed with `bcrypt`. On login, FastAPI issues a signed `HS256` JWT stored by the React client and sent in `Authorization: Bearer <token>` headers, validated per request by `get_current_user`.

2. **Q: How did you prevent privilege escalation during user registration?**
   **A:** `UserRegister` omits `role` and `POST /auth/register` hardcodes `role="developer"`. Only an authenticated admin can change roles via `PUT /auth/users/{id}/role` guarded by `require_admin`.

3. **Q: Why did you use `bcrypt` directly instead of `passlib`?**
   **A:** Newer `bcrypt` versions on Python 3.13/3.14 have compatibility warnings/breakages with unmaintained `passlib` wrappers; calling `bcrypt.hashpw` and `bcrypt.checkpw` directly is cleaner and dependency-light.

4. **Q: How do you protect production deployments from default secrets?**
   **A:** A Pydantic `@model_validator(mode="after")` in `Settings` raises a `ValueError` at startup if `APP_ENV == "production"` and `JWT_SECRET_KEY` is unchanged or under 32 characters.

5. **Q: How does SQLAlchemy enforce foreign keys in SQLite?**
   **A:** SQLite disables foreign key checks by default, so `session.py` registers an `@event.listens_for(Engine, "connect")` hook that runs `PRAGMA foreign_keys=ON` on every SQLite connection.

6. **Q: What happens when a user assigned to an issue is deleted vs. when a project is deleted?**
   **A:** `issues.assignee_id` uses `ondelete="SET NULL"` so the issue history is preserved, whereas `issues.project_id` uses `ondelete="CASCADE"` so deleting a project cleans up its issues.

7. **Q: Why use Alembic if `Base.metadata.create_all()` already creates tables?**
   **A:** `create_all()` cannot alter existing tables in production. Alembic tracks versioned migrations (`alembic_version`) so schema changes can be upgraded or rolled back safely.

8. **Q: How do you avoid N+1 query problems in `/projects` and `/issues`?**
   **A:** Both endpoints use SQLAlchemy `joinedload(...)` eager loading for `owner`, `members`, `reporter`, `assignee`, and `comments`.

9. **Q: How does issue status auditing work?**
   **A:** `PUT /issues/{id}` compares incoming fields against current values and inserts a row into `issue_history` (`field_name`, `old_value`, `new_value`, `changed_by_id`) within the same transaction.

10. **Q: How are analytics metrics calculated?**
    **A:** `GET /analytics/overview` aggregates counts, completion percentage, 7-day created/resolved trends, severity distribution, and per-developer workload directly from database records—never hardcoded.

11. **Q: Why use `async def` for Ollama routes while CRUD routes are synchronous `def`?**
    **A:** Ollama inference makes network calls via `httpx.AsyncClient` that can take seconds, so `async def` avoids blocking the event loop; synchronous SQLAlchemy routes run in FastAPI's threadpool.

12. **Q: How do you handle malformed JSON from a local LLM?**
    **A:** We request `format: "json"`, strip optional markdown code fences with `_extract_json_block()`, validate against Pydantic schemas, and catch `JSONDecodeError`/validation errors to trigger the heuristic fallback.

13. **Q: What does the heuristic fallback do when Ollama is offline?**
    **A:** `_heuristic_code_review` scans for patterns like SQL string interpolation, `eval`/`exec`, TypeScript `any`, unawaited `res.json()`, and bare `except:` clauses, returning structured findings with `is_fallback=True`.

14. **Q: How do you prevent LLM cold-start timeouts without hiding errors?**
    **A:** We increased the timeout to `90s` and pass `keep_alive: "10m"` to keep the model warm, while still surfacing `is_fallback=True` and the exact exception type if a timeout occurs.

15. **Q: Is user-submitted code ever executed on the server?**
    **A:** Never. Submitted code is treated strictly as untrusted text passed inside a prompt and stored truncated (`[:4000]`) in `ai_review_history`.

16. **Q: How is project deletion protected?**
    **A:** On the backend, `DELETE /projects/{id}` checks `current_user.role == "admin" or project.owner_id == current_user.id` (returning `403` otherwise). On the frontend, `ConfirmDialog` requires explicit confirmation.

17. **Q: How did you reduce the frontend bundle size?**
    **A:** By lazy-loading route pages with `React.lazy` + `Suspense` and configuring Vite `manualChunks` for `react-vendor`, `charts-vendor`, and `icons-vendor`, shrinking the entry chunk from `693 kB` to `19.76 kB`.

18. **Q: How did you optimize the Issue Tracker search input?**
    **A:** Added a `250ms` debounce effect before updating `debouncedSearch` so typing doesn't trigger an API call per keystroke, and memoized status counts with `useMemo`.

19. **Q: How does the frontend handle expired or invalid JWTs?**
    **A:** On mount, `AuthProvider` calls `GET /auth/me`. If it returns `401`, `setStoredToken(null)` clears `localStorage` and `ProtectedRoute` redirects to `/login`.

20. **Q: How do you test backend endpoints without polluting the dev database?**
    **A:** `tests/test_api.py` overrides FastAPI's `get_db` dependency to use an isolated temporary SQLite file (`tempfile.mkstemp`) and resets tables before every test.

21. **Q: How do you test Ollama integration in CI where no GPU/Ollama is running?**
    **A:** Using `monkeypatch.setattr(httpx, "AsyncClient", ...)` to simulate both valid Ollama JSON responses and malformed outputs, plus an unreachable port test for fallback behavior.

22. **Q: How do you test React components that use Recharts in jsdom?**
    **A:** `src/test/setup.ts` mocks `globalThis.ResizeObserver`, and `App.test.tsx` stubs `globalThis.fetch` to test authenticated flows, error toasts, and user interactions via React Testing Library.

23. **Q: Why use a `uq_project_member` unique constraint?**
    **A:** It guarantees at the database level that the same developer cannot be added twice to the same project, even under concurrent requests.

24. **Q: How is CORS configured securely?**
    **A:** `CORSMiddleware` uses an explicit `CORS_ORIGINS` list from environment settings (no `*` wildcard with `allow_credentials=True`) and restricts allowed methods and headers.

25. **Q: Why is demo seeding disabled in production?**
    **A:** `seed_database()` exits immediately if `APP_ENV == "production"` so well-known demo passwords (`Admin@123`, `Dev@123`) are never created in a live environment.

26. **Q: How does `ProjectsPage` compute project progress?**
    **A:** `serialize_project` calculates `(resolved_issues / total_issues) * 100` where `resolved_issues` counts issues in `"resolved"` or `"closed"` status.

27. **Q: How is activity tracking kept consistent with mutations?**
    **A:** `log_activity(db, ...)` adds the `Activity` record to the same SQLAlchemy `Session` before `db.commit()`, so if the main operation fails and rolls back, no orphan activity is logged.

28. **Q: How do you verify PostgreSQL compatibility if PostgreSQL isn't running locally?**
    **A:** Running `alembic upgrade head --sql` with `DATABASE_URL=postgresql+psycopg://...` validates PostgreSQL dialect DDL generation, paired with `docker-compose.postgres.yml` for containerized testing.

29. **Q: What happens if a user requests an AI model that isn't installed in Ollama?**
    **A:** `_resolve_model` prefers the requested model if explicitly chosen, and otherwise falls back to the first model detected by `GET /api/tags` before falling back to `OLLAMA_DEFAULT_MODEL`.

30. **Q: What would you add next to scale DevFlow AI for 10,000+ concurrent users?**
    **A:** Run PostgreSQL with PgBouncer connection pooling, move LLM inference to an async worker queue (Celery/Redis) with WebSocket progress updates, and add Redis caching for `/analytics/overview`.
