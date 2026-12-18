# System Architecture – DevFlow AI

## 1. Architectural Style
DevFlow AI follows a decoupled **Client–Server Layered Architecture**:

- **Presentation Layer (`frontend/`)**: React + TypeScript SPA built with Vite and Tailwind CSS. Uses a centralized API client with JWT bearer token injection, protected routing, and Recharts for data visualization.
- **API & Application Layer (`backend/app/api/`)**: FastAPI routers organized by domain (`auth`, `projects`, `issues`, `ai`, `analytics`, `activities`), enforcing Pydantic v2 request/response schemas and role-based access control (RBAC).
- **Service & AI Layer (`backend/app/services/`)**: Business logic, analytics aggregation queries, activity logging, and Ollama HTTP client with structured prompt engineering, JSON schema validation, timeout handling, and graceful fallback.
- **Data Access Layer (`backend/app/models/`, `backend/app/db/`)**: SQLAlchemy 2.0 declarative models with normalized foreign keys, indexes, and transactional session management. Supports PostgreSQL in production and SQLite for local development.

## 2. Security Boundaries
- Passwords hashed with `bcrypt` via `passlib` / `bcrypt`.
- Stateless JWT tokens signed with `HS256` and configurable expiration.
- Role-based guards (`admin`, `developer`) on sensitive mutations.
- Strict CORS origin allowlist.
- User-submitted code for AI review is treated strictly as untrusted text input and never executed.
