# DevFlow AI – Intelligent Developer Collaboration Platform

DevFlow AI is a full-stack, AI-powered developer collaboration, project management, issue tracking, and engineering analytics platform built with **React + TypeScript + Tailwind CSS**, **FastAPI + SQLAlchemy**, **PostgreSQL / SQLite**, and **local Ollama LLMs**.

## Problem Statement

Modern engineering teams juggle fragmented tools for project planning, issue tracking, code reviews, debugging, and velocity analytics—while often relying on paid cloud AI APIs that raise privacy and cost concerns. DevFlow AI unifies project collaboration, structured issue workflows, database-driven engineering analytics, and **privacy-first local AI assistance** (Code Reviewer & Debugging Assistant) in one cohesive platform.

## Key Features

- **Authentication & RBAC**: JWT authentication, secure password hashing (`bcrypt`), Admin and Developer roles, protected routes, and profile management.
- **Project Management**: Full CRUD for projects, developer assignments, deadlines, status tracking, and progress calculation.
- **Intelligent Issue Tracker**: Bug & task reporting, priority/severity classification, `Open` → `In Progress` → `Resolved` → `Closed` workflow, comments, audit history, and search/filtering.
- **AI Code Reviewer (Local Ollama)**: Multi-language static & semantic review (Python, JavaScript, TypeScript, Java) with structured JSON output (bugs, security, performance, maintainability, improved examples) and graceful fallback when Ollama is offline.
- **AI Debugging Assistant (Local Ollama)**: Root-cause analysis for error messages, stack traces, and code snippets with step-by-step debugging guidance.
- **Developer Analytics Dashboard**: Real database-driven metrics & Recharts visualizations (severity distribution, weekly activity, project progress, developer workload).
- **Activity Feed**: Real-time audit log of project updates, issue transitions, and user actions.

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend**: Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic-ready schema
- **Database**: PostgreSQL (primary) / SQLite (development fallback)
- **AI Engine**: Ollama Local REST API (automatic model detection, configurable model selection, zero mandatory paid APIs)
- **Testing**: Pytest, React Testing Library, Vitest, FastAPI TestClient

## Architecture Overview

See [docs/architecture.md](docs/architecture.md) for the full system architecture, data flow, and security model.

```text
React + TypeScript (Vite) ──HTTP/JSON (JWT)──▶ FastAPI REST API ──▶ SQLAlchemy ORM ──▶ PostgreSQL / SQLite
                                                       │
                                                       └──▶ Ollama Local API (127.0.0.1:11434)
```

## Screenshots

![DevFlow AI Preview](docs/screenshots/devflow-ai-preview.png)

## Installation & Quick Start

See [docs/setup-guide.md](docs/setup-guide.md) for detailed instructions.

### 1. Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```

## Demo Credentials (Local Development Only)

> Demo accounts are seeded automatically only when `APP_ENV` is not `production`.

- **Admin**: `alex.mercer@devflow.ai` / `Admin@123`
- **Developer**: `priya.sharma@devflow.ai` / `Dev@123`

## API Documentation

- Interactive Swagger UI: `http://127.0.0.1:8000/docs`
- Detailed reference: [docs/api-documentation.md](docs/api-documentation.md)

## Testing

See [docs/testing.md](docs/testing.md) for full details.

```powershell
# Backend integration tests (9 tests)
cd backend
.\.venv\Scripts\pytest.exe tests -v

# Frontend unit & component tests (4 tests) + production build
cd frontend
npm test -- --run
npm run build
```

## Known Limitations

- **PostgreSQL Runtime**: Tested locally against SQLite (`devflow_ai.db`) with SQLAlchemy 2.0 + `psycopg` configured for PostgreSQL via `DATABASE_URL`.
- **AI Advisory Output**: Local LLM code reviews and debugging suggestions depend on the installed Ollama model (e.g. `llama3.2:3b`) and fall back to static heuristics when Ollama is offline; outputs are advisory and do not guarantee correctness.
- **Single-Node Scope**: Designed for single-instance deployment without distributed WebSocket pub/sub.

## Future Improvements

- Real-time WebSocket notifications for issue comments and AI review completion
- GitHub PR webhook integration for automated pull request reviews
- Alembic migration scripts for multi-environment PostgreSQL deployments
- Role-based team workspaces and sprint velocity forecasting
