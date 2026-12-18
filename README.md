# DevFlow AI – Intelligent Developer Collaboration Platform

DevFlow AI is a full-stack, AI-powered developer collaboration, project management, issue tracking, and engineering analytics platform built with **React + TypeScript + Tailwind CSS**, **FastAPI + SQLAlchemy 2.0**, **PostgreSQL / SQLite + Alembic**, and **local Ollama LLMs**.

## Problem Statement

Modern engineering teams juggle fragmented tools for project planning, issue tracking, code reviews, debugging, and velocity analytics—while often relying on paid cloud AI APIs that raise privacy and cost concerns. DevFlow AI unifies project collaboration, structured issue workflows, database-driven engineering analytics, and **privacy-first local AI assistance** in one cohesive platform.

## Key Features

- **Authentication & RBAC**: `HS256` JWT authentication, `bcrypt` password hashing, `admin` / `developer` roles, protected routes, admin-only role management, and profile customization.
- **Project Management**: Full CRUD for projects, developer member assignments, deadlines, status tracking (`active`, `on_hold`, `completed`), and real-time completion progress.
- **Intelligent Issue Tracker**: Bug & task reporting, priority/severity classification, `open` → `in_progress` → `resolved` → `closed` transitions, comments, `issue_history` audit trail, and debounced search/filtering.
- **AI Code Reviewer (Local Ollama)**: Multi-language static & semantic analysis (Python, JavaScript, TypeScript, Java) with structured JSON validation, advisory disclaimer, and deterministic heuristic fallback when Ollama is offline.
- **AI Debugging Assistant (Local Ollama)**: Root-cause analysis for error messages, stack traces, and code snippets with step-by-step remediation guidance.
- **Developer Analytics Dashboard**: Real database-driven KPIs and Recharts visualizations (severity distribution, weekly activity, project progress, developer workload) plus workspace activity feed.

## System Architecture

```mermaid
flowchart LR
    UI["React + TypeScript SPA (Vite + Tailwind + Recharts)"]
    API["FastAPI REST API (Pydantic v2 + JWT RBAC)"]
    SVC["Service Layer (AI Service + Activity Logger)"]
    DB[("PostgreSQL / SQLite (SQLAlchemy 2.0 + Alembic)")]
    LLM["Ollama Local LLM (127.0.0.1:11434)"]

    UI -- "HTTPS / JSON + Bearer JWT" --> API
    API --> SVC
    API --> DB
    SVC -- "Async httpx + JSON Schema" --> LLM
    SVC -. "Heuristic Fallback (Offline / Timeout)" .-> API
```

## Database ER Diagram

```mermaid
erDiagram
    users ||--o{ projects : owns
    users ||--o{ project_members : joins
    projects ||--o{ project_members : has
    projects ||--o{ issues : contains
    users ||--o{ issues : reports
    users ||--o{ issues : assigned_to
    issues ||--o{ issue_comments : has
    users ||--o{ issue_comments : writes
    issues ||--o{ issue_history : tracks
    users ||--o{ activities : logs
    users ||--o{ ai_review_history : requests
```

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite (code-split chunks), Tailwind CSS, Recharts, Lucide React
- **Backend**: Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `bcrypt`, `python-jose`, `httpx`
- **Database**: PostgreSQL 16 (via `psycopg`) / SQLite (development fallback with `PRAGMA foreign_keys=ON`)
- **AI Engine**: Ollama Local REST API (`llama3.2:3b` auto-detected, `keep_alive: 10m`, zero mandatory paid APIs)
- **Testing**: Pytest, FastAPI `TestClient`, Vitest, React Testing Library

## Screenshots

![DevFlow AI Preview](docs/screenshots/devflow-ai-preview.png)

## Installation & Quick Start

See [docs/setup-guide.md](docs/setup-guide.md) and [docs/database-schema.md](docs/database-schema.md) for full details.

### 1. Backend Setup (SQLite Fallback)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Optional PostgreSQL 16 Setup (Docker)
```powershell
docker compose -f docker-compose.postgres.yml up -d
$env:DATABASE_URL="postgresql+psycopg://postgres:devflow_local_pg@localhost:5432/devflow_ai"
cd backend
.\.venv\Scripts\alembic.exe upgrade head
```

### 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```

## Demo Credentials (Local Development Only)

> Demo accounts are seeded automatically only when `APP_ENV` is not `production`.

- **Admin**: `alex.mercer@devflow.ai` / `Admin@123`
- **Developer**: `priya.sharma@devflow.ai` / `Dev@123`

## API Examples

### Authenticate & Obtain JWT
```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alex.mercer@devflow.ai","password":"Admin@123"}'
```

### Run AI Code Review
```bash
curl -X POST http://127.0.0.1:8000/api/v1/ai/code-review \
  -H "Authorization: Bearer <YOUR_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"language":"python","code":"def f(db, uid): return db.execute(f\"SELECT * FROM users WHERE id={uid}\")"}'
```

- Interactive Swagger UI: `http://127.0.0.1:8000/docs`
- Full API reference: [docs/api-documentation.md](docs/api-documentation.md)

## Testing & Performance Benchmarks

```powershell
# Backend integration tests (9 tests)
cd backend
.\.venv\Scripts\pytest.exe tests -v

# Frontend unit & component tests (4 tests) + production build
cd frontend
npm test -- --run
npm run build
```

- **Backend Test Suite**: `9 passed` (auth, RBAC, project/issue CRUD, analytics, AI valid/malformed/fallback).
- **Frontend Test Suite**: `4 passed` (auth flows, error handling, navigation, project creation, AI reviewer & debugger).
- **API Latency (10-run average via TestClient)**: `/health` `2.98 ms`, `/projects` `9.03 ms`, `/issues` `8.89 ms`, `/analytics/overview` `8.88 ms`, `/activities` `7.47 ms`.
- **Frontend Bundle**: Entry chunk `19.76 kB` (`6.52 kB` gzip) with lazy-loaded route chunks and split vendor bundles (`react-vendor`, `charts-vendor`, `icons-vendor`).

## Interview Preparation

See [docs/interview-preparation.md](docs/interview-preparation.md) for a complete architectural walkthrough and 30 technical interview questions & answers based on this codebase.

## Known Limitations & Future Improvements

- **PostgreSQL Runtime**: Tested locally with SQLite (`devflow_ai.db`) and verified PostgreSQL DDL generation via `alembic upgrade head --sql`; live PostgreSQL execution requires Docker or a local PostgreSQL server.
- **AI Advisory Output**: Local LLM reviews depend on the installed Ollama model (e.g., `llama3.2:3b`); cold-start model loading can take longer on CPU-only machines before warming up.
- **Future Improvements**: WebSocket real-time notifications, GitHub PR webhook integration, and sprint velocity forecasting.
