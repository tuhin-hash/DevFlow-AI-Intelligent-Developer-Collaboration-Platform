"""Database-driven developer analytics routes."""

from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import Issue, Project, User
from app.schemas.schemas import AnalyticsOverviewOut

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=AnalyticsOverviewOut)
def get_analytics_overview(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> AnalyticsOverviewOut:
    """Compute real-time engineering metrics directly from the database."""
    projects = db.query(Project).all()
    users = db.query(User).filter(User.is_active.is_(True)).all()
    issues = db.query(Issue).all()

    total_projects = len(projects)
    total_developers = len(users)
    total_issues = len(issues)
    resolved_issues = sum(1 for i in issues if i.status in ("resolved", "closed"))
    pending_issues = total_issues - resolved_issues
    completion_pct = round((resolved_issues / total_issues) * 100, 1) if total_issues > 0 else 0.0

    # Severity distribution
    severities = ["minor", "moderate", "major", "critical"]
    severity_distribution = [
        {"name": sev, "count": sum(1 for i in issues if i.severity == sev)}
        for sev in severities
    ]

    # Weekly activity (last 7 days)
    today = datetime.now(timezone.utc).date()
    weekly_activity = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        created_count = sum(
            1 for i in issues if i.created_at and i.created_at.date() == day
        )
        resolved_count = sum(
            1
            for i in issues
            if i.status in ("resolved", "closed")
            and i.updated_at
            and i.updated_at.date() == day
        )
        weekly_activity.append(
            {
                "day": day.strftime("%a"),
                "created": created_count,
                "resolved": resolved_count,
            }
        )

    # Project progress
    project_progress = []
    for proj in projects:
        proj_issues = [i for i in issues if i.project_id == proj.id]
        proj_total = len(proj_issues)
        proj_resolved = sum(1 for i in proj_issues if i.status in ("resolved", "closed"))
        proj_pct = round((proj_resolved / proj_total) * 100, 1) if proj_total > 0 else 0.0
        project_progress.append(
            {
                "name": proj.name,
                "total": proj_total,
                "resolved": proj_resolved,
                "progress": proj_pct,
            }
        )

    # Developer workload
    developer_workload = []
    for u in users:
        assigned = [i for i in issues if i.assignee_id == u.id]
        resolved_by_u = sum(1 for i in assigned if i.status in ("resolved", "closed"))
        developer_workload.append(
            {
                "name": u.full_name.split(" ")[0],
                "assigned": len(assigned),
                "resolved": resolved_by_u,
            }
        )

    return AnalyticsOverviewOut(
        total_projects=total_projects,
        total_developers=total_developers,
        total_issues=total_issues,
        resolved_issues=resolved_issues,
        pending_issues=pending_issues,
        task_completion_percentage=completion_pct,
        severity_distribution=severity_distribution,
        weekly_activity=weekly_activity,
        project_progress=project_progress,
        developer_workload=developer_workload,
    )
