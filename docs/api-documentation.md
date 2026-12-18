# API Documentation – DevFlow AI

Base URL: `/api/v1`

## Authentication (`/auth`)
- `POST /auth/register` – Register a new user account.
- `POST /auth/login` – Authenticate and receive a JWT access token.
- `GET /auth/me` – Get the current authenticated user's profile.
- `PUT /auth/me` – Update current user's profile details.
- `GET /auth/users` – List users for project/issue assignment.

## Projects (`/projects`)
- `GET /projects` – List all accessible projects with progress metrics.
- `POST /projects` – Create a new project.
- `GET /projects/{project_id}` – Get project details, members, and issues.
- `PUT /projects/{project_id}` – Update project details/status/members.
- `DELETE /projects/{project_id}` – Delete a project (Admin or Owner).

## Issues (`/issues`)
- `GET /issues` – List issues with search, status, priority, severity, and project filters.
- `POST /issues` – Create a new issue.
- `GET /issues/{issue_id}` – Get issue details, comments, and change history.
- `PUT /issues/{issue_id}` – Update issue fields, assignee, or status (logs history).
- `POST /issues/{issue_id}/comments` – Add a comment to an issue.

## AI Assistant (`/ai`)
- `GET /ai/status` – Check Ollama availability and list installed local models.
- `POST /ai/code-review` – Analyze code (Python, JS, TS, Java) for bugs, security, and quality.
- `POST /ai/debug` – Analyze error messages, stack traces, and code snippets.
- `GET /ai/history` – Retrieve recent AI review & debugging history for the current user.

## Analytics & Activity (`/analytics`, `/activities`)
- `GET /analytics/overview` – Database-driven KPIs, severity distribution, weekly activity, project progress, and developer workload.
- `GET /activities` – Recent platform activity feed.
