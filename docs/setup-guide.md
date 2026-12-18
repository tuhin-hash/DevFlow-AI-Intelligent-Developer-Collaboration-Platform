# Setup Guide – DevFlow AI

## Prerequisites
- Python 3.11+
- Node.js 20+ and npm
- PostgreSQL 15+ (optional; SQLite is used automatically as development fallback)
- Ollama (optional; enables local LLM code review and debugging)

## Environment Variables
Copy `.env.example` to `.env` at the project root (or `backend/.env`) and adjust values as needed.

## Backend Installation (D:\ Drive)
```powershell
cd D:\capgemini\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Frontend Installation
```powershell
cd D:\capgemini\frontend
npm install
npm run dev
```

## Demo Credentials
When seeded on first startup, the following demo accounts are available:
- **Admin**: `alex.mercer@devflow.ai` / `Admin@123`
- **Developer**: `priya.sharma@devflow.ai` / `Dev@123`
