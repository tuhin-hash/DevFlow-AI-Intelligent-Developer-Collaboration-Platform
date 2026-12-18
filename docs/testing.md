# Testing Guide – DevFlow AI

## Backend Tests (Pytest)
```powershell
cd D:\capgemini\backend
.\.venv\Scripts\pytest -v
```

Covers:
- User registration, login, JWT validation, and role authorization
- Project CRUD and member assignment
- Issue CRUD, filtering, status transitions, comments, and history
- Analytics calculations against real database records
- Ollama AI integration, response validation, and fallback handling

## Frontend Tests (Vitest + React Testing Library)
```powershell
cd D:\capgemini\frontend
npm test -- --run
npm run build
```
