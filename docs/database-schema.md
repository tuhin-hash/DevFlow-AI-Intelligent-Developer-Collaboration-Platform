# Database Schema – DevFlow AI

## Tables & Relationships

1. **`users`**: `id` (PK), `full_name`, `email` (unique, indexed), `hashed_password`, `role` (`admin` | `developer`), `avatar_color`, `is_active`, `created_at`, `updated_at`.
2. **`projects`**: `id` (PK), `name`, `description`, `status` (`active` | `on_hold` | `completed`), `deadline`, `owner_id` (FK -> `users.id`), `created_at`, `updated_at`.
3. **`project_members`**: `id` (PK), `project_id` (FK -> `projects.id`), `user_id` (FK -> `users.id`), `role_in_project`, `joined_at`. Unique constraint on `(project_id, user_id)`.
4. **`issues`**: `id` (PK), `title`, `description`, `status` (`open` | `in_progress` | `resolved` | `closed`), `priority` (`low` | `medium` | `high` | `critical`), `severity` (`minor` | `moderate` | `major` | `critical`), `project_id` (FK -> `projects.id`), `reporter_id` (FK -> `users.id`), `assignee_id` (FK -> `users.id`, nullable), `created_at`, `updated_at`.
5. **`issue_comments`**: `id` (PK), `issue_id` (FK -> `issues.id`), `author_id` (FK -> `users.id`), `content`, `created_at`.
6. **`issue_history`**: `id` (PK), `issue_id` (FK -> `issues.id`), `changed_by_id` (FK -> `users.id`), `field_name`, `old_value`, `new_value`, `created_at`.
7. **`activities`**: `id` (PK), `user_id` (FK -> `users.id`), `action_type`, `entity_type`, `entity_id`, `description`, `created_at`.
8. **`ai_review_history`**: `id` (PK), `user_id` (FK -> `users.id`), `mode` (`code_review` | `debug_assistant`), `language`, `model_used`, `input_snippet`, `response_json`, `status` (`success` | `fallback` | `error`), `created_at`.

## PostgreSQL Reproducible Setup & Migration Verification

1. Start PostgreSQL 16 using the provided Compose file:
   ```powershell
   docker compose -f docker-compose.postgres.yml up -d
   ```
2. Point `DATABASE_URL` to PostgreSQL and apply Alembic migrations:
   ```powershell
   $env:DATABASE_URL="postgresql+psycopg://postgres:devflow_local_pg@localhost:5432/devflow_ai"
   cd backend
   .\.venv\Scripts\alembic.exe upgrade head
   ```
3. To inspect the exact PostgreSQL DDL offline without a running server:
   ```powershell
   $env:DATABASE_URL="postgresql+psycopg://postgres:postgres@localhost:5432/devflow_ai"
   .\.venv\Scripts\alembic.exe upgrade head --sql
   ```
