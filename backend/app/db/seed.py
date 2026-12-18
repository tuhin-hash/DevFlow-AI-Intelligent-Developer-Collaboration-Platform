"""Idempotent demonstration seed data for DevFlow AI."""

from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models.models import (
    Activity,
    Issue,
    IssueComment,
    IssueHistory,
    Project,
    ProjectMember,
    User,
)


def seed_database(db: Session) -> None:
    """Populate realistic demo users, projects, issues, and activities in non-production environments."""
    if get_settings().APP_ENV.lower() == "production":
        return
    if db.query(User).count() > 0:
        return

    now = datetime.now(timezone.utc)

    admin = User(
        full_name="Alex Mercer",
        email="alex.mercer@devflow.ai",
        hashed_password=hash_password("Admin@123"),
        role="admin",
        avatar_color="#F97316",
    )
    dev1 = User(
        full_name="Priya Sharma",
        email="priya.sharma@devflow.ai",
        hashed_password=hash_password("Dev@123"),
        role="developer",
        avatar_color="#6366F1",
    )
    dev2 = User(
        full_name="Rohan Verma",
        email="rohan.verma@devflow.ai",
        hashed_password=hash_password("Dev@123"),
        role="developer",
        avatar_color="#10B981",
    )
    dev3 = User(
        full_name="Ananya Nair",
        email="ananya.nair@devflow.ai",
        hashed_password=hash_password("Dev@123"),
        role="developer",
        avatar_color="#0EA5E9",
    )
    db.add_all([admin, dev1, dev2, dev3])
    db.flush()

    proj1 = Project(
        name="Cloud Gateway Modernization",
        description="Zero-trust API gateway with JWT verification, rate limiting, and observability.",
        status="active",
        deadline="2027-02-15",
        owner_id=admin.id,
    )
    proj2 = Project(
        name="FinTech Settlement Engine",
        description="Idempotent payment settlement microservice with PostgreSQL advisory locks.",
        status="active",
        deadline="2027-03-01",
        owner_id=dev1.id,
    )
    proj3 = Project(
        name="Developer Telemetry Portal",
        description="Real-time engineering velocity and incident analytics dashboard.",
        status="completed",
        deadline="2026-12-10",
        owner_id=admin.id,
    )
    db.add_all([proj1, proj2, proj3])
    db.flush()

    db.add_all(
        [
            ProjectMember(project_id=proj1.id, user_id=admin.id, role_in_project="owner"),
            ProjectMember(project_id=proj1.id, user_id=dev1.id, role_in_project="lead"),
            ProjectMember(project_id=proj1.id, user_id=dev2.id, role_in_project="contributor"),
            ProjectMember(project_id=proj2.id, user_id=dev1.id, role_in_project="owner"),
            ProjectMember(project_id=proj2.id, user_id=dev3.id, role_in_project="contributor"),
            ProjectMember(project_id=proj3.id, user_id=admin.id, role_in_project="owner"),
            ProjectMember(project_id=proj3.id, user_id=dev2.id, role_in_project="contributor"),
        ]
    )

    issues = [
        Issue(
            title="JWT refresh endpoint returns 500 on expired token",
            description="When an expired refresh token is submitted, decode raises ExpiredSignatureError instead of returning HTTP 401.",
            status="in_progress",
            priority="critical",
            severity="critical",
            project_id=proj1.id,
            reporter_id=admin.id,
            assignee_id=dev1.id,
            created_at=now - timedelta(days=3),
        ),
        Issue(
            title="Add sliding-window rate limiter to /auth/login",
            description="Protect login endpoint against credential stuffing attacks.",
            status="open",
            priority="high",
            severity="major",
            project_id=proj1.id,
            reporter_id=dev2.id,
            assignee_id=dev2.id,
            created_at=now - timedelta(days=2),
        ),
        Issue(
            title="Optimize PostgreSQL connection pool sizing",
            description="Tune SQLAlchemy pool_size and max_overflow for burst traffic.",
            status="resolved",
            priority="medium",
            severity="moderate",
            project_id=proj1.id,
            reporter_id=dev1.id,
            assignee_id=dev1.id,
            created_at=now - timedelta(days=5),
        ),
        Issue(
            title="Idempotency key collision under concurrent retries",
            description="Two simultaneous settlement requests bypass initial check before insert.",
            status="open",
            priority="critical",
            severity="critical",
            project_id=proj2.id,
            reporter_id=dev3.id,
            assignee_id=dev3.id,
            created_at=now - timedelta(days=1),
        ),
        Issue(
            title="Export weekly velocity report as CSV",
            description="Allow engineering managers to download weekly analytics metrics.",
            status="resolved",
            priority="low",
            severity="minor",
            project_id=proj3.id,
            reporter_id=admin.id,
            assignee_id=dev2.id,
            created_at=now - timedelta(days=4),
        ),
        Issue(
            title="Fix dark-mode contrast on severity pie chart tooltip",
            description="Ensure tooltip text remains #F8FAFC on #111827 background.",
            status="closed",
            priority="low",
            severity="minor",
            project_id=proj3.id,
            reporter_id=dev2.id,
            assignee_id=dev2.id,
            created_at=now - timedelta(days=6),
        ),
    ]
    db.add_all(issues)
    db.flush()

    db.add(
        IssueComment(
            issue_id=issues[0].id,
            author_id=dev1.id,
            content="Reproduced locally. Adding explicit ExpiredSignatureError handler returning 401.",
        )
    )
    db.add(
        IssueHistory(
            issue_id=issues[0].id,
            changed_by_id=dev1.id,
            field_name="status",
            old_value="open",
            new_value="in_progress",
        )
    )

    db.add_all(
        [
            Activity(
                user_id=admin.id,
                action_type="project_created",
                entity_type="project",
                entity_id=proj1.id,
                description="created project Cloud Gateway Modernization",
                created_at=now - timedelta(days=5),
            ),
            Activity(
                user_id=dev1.id,
                action_type="issue_updated",
                entity_type="issue",
                entity_id=issues[0].id,
                description="moved issue #1 to In Progress",
                created_at=now - timedelta(days=2),
            ),
            Activity(
                user_id=dev3.id,
                action_type="issue_created",
                entity_type="issue",
                entity_id=issues[3].id,
                description="reported critical issue in FinTech Settlement Engine",
                created_at=now - timedelta(days=1),
            ),
        ]
    )

    db.commit()
