"""Intelligent issue tracker routes with filtering, comments, and history."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import Issue, IssueComment, IssueHistory, Project, User
from app.schemas.schemas import (
    IssueCommentCreate,
    IssueCommentOut,
    IssueCreate,
    IssueDetailOut,
    IssueHistoryOut,
    IssueOut,
    IssueUpdate,
)
from app.services.activity_service import log_activity

router = APIRouter(prefix="/issues", tags=["Issues"])


def serialize_issue(issue: Issue) -> IssueOut:
    """Serialize an Issue ORM object to IssueOut."""
    return IssueOut(
        id=issue.id,
        title=issue.title,
        description=issue.description,
        status=issue.status,
        priority=issue.priority,
        severity=issue.severity,
        project_id=issue.project_id,
        project_name=issue.project.name if issue.project else "Unknown",
        reporter_id=issue.reporter_id,
        reporter_name=issue.reporter.full_name if issue.reporter else "Unknown",
        assignee_id=issue.assignee_id,
        assignee_name=issue.assignee.full_name if issue.assignee else None,
        comments_count=len(issue.comments),
        created_at=issue.created_at,
        updated_at=issue.updated_at,
    )


@router.get("", response_model=List[IssueOut])
def list_issues(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    priority: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    project_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> List[IssueOut]:
    """List issues with optional search and attribute filters."""
    query = db.query(Issue).options(
        joinedload(Issue.project),
        joinedload(Issue.reporter),
        joinedload(Issue.assignee),
        joinedload(Issue.comments),
    )

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(or_(Issue.title.ilike(pattern), Issue.description.ilike(pattern)))
    if status_filter:
        query = query.filter(Issue.status == status_filter)
    if priority:
        query = query.filter(Issue.priority == priority)
    if severity:
        query = query.filter(Issue.severity == severity)
    if project_id:
        query = query.filter(Issue.project_id == project_id)

    issues = query.order_by(Issue.created_at.desc()).all()
    return [serialize_issue(i) for i in issues]


@router.post("", response_model=IssueOut, status_code=status.HTTP_201_CREATED)
def create_issue(
    payload: IssueCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueOut:
    """Create a new issue under an existing project."""
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    if payload.assignee_id is not None:
        assignee = db.query(User).filter(User.id == payload.assignee_id).first()
        if not assignee:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found")

    issue = Issue(
        title=payload.title.strip(),
        description=payload.description.strip(),
        status="open",
        priority=payload.priority,
        severity=payload.severity,
        project_id=payload.project_id,
        reporter_id=current_user.id,
        assignee_id=payload.assignee_id,
    )
    db.add(issue)
    db.flush()

    log_activity(
        db,
        user_id=current_user.id,
        action_type="issue_created",
        entity_type="issue",
        entity_id=issue.id,
        description=f"reported issue #{issue.id}: {issue.title}",
    )
    db.commit()

    created = (
        db.query(Issue)
        .options(
            joinedload(Issue.project),
            joinedload(Issue.reporter),
            joinedload(Issue.assignee),
            joinedload(Issue.comments),
        )
        .filter(Issue.id == issue.id)
        .first()
    )
    return serialize_issue(created)


@router.get("/{issue_id}", response_model=IssueDetailOut)
def get_issue(
    issue_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> IssueDetailOut:
    """Return full issue details including comments and change history."""
    issue = (
        db.query(Issue)
        .options(
            joinedload(Issue.project),
            joinedload(Issue.reporter),
            joinedload(Issue.assignee),
            joinedload(Issue.comments).joinedload(IssueComment.author),
            joinedload(Issue.history).joinedload(IssueHistory.changed_by),
        )
        .filter(Issue.id == issue_id)
        .first()
    )
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    base = serialize_issue(issue)
    comments = [
        IssueCommentOut(
            id=c.id,
            issue_id=c.issue_id,
            author_id=c.author_id,
            author_name=c.author.full_name if c.author else "Unknown",
            author_avatar_color=c.author.avatar_color if c.author else "#6366F1",
            content=c.content,
            created_at=c.created_at,
        )
        for c in sorted(issue.comments, key=lambda x: x.created_at)
    ]
    history = [
        IssueHistoryOut(
            id=h.id,
            issue_id=h.issue_id,
            changed_by_id=h.changed_by_id,
            changed_by_name=h.changed_by.full_name if h.changed_by else "Unknown",
            field_name=h.field_name,
            old_value=h.old_value,
            new_value=h.new_value,
            created_at=h.created_at,
        )
        for h in sorted(issue.history, key=lambda x: x.created_at, reverse=True)
    ]

    return IssueDetailOut(**base.model_dump(), comments=comments, history=history)


@router.put("/{issue_id}", response_model=IssueOut)
def update_issue(
    issue_id: int,
    payload: IssueUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueOut:
    """Update issue fields and record changes in issue_history."""
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    tracked_fields = ["title", "description", "status", "priority", "severity", "assignee_id"]
    for field in tracked_fields:
        new_val = getattr(payload, field)
        if new_val is not None:
            old_val = getattr(issue, field)
            if str(old_val) != str(new_val):
                db.add(
                    IssueHistory(
                        issue_id=issue.id,
                        changed_by_id=current_user.id,
                        field_name=field,
                        old_value=str(old_val) if old_val is not None else None,
                        new_value=str(new_val),
                    )
                )
                setattr(issue, field, new_val.strip() if isinstance(new_val, str) else new_val)

    log_activity(
        db,
        user_id=current_user.id,
        action_type="issue_updated",
        entity_type="issue",
        entity_id=issue.id,
        description=f"updated issue #{issue.id} ({issue.status})",
    )
    db.commit()

    updated = (
        db.query(Issue)
        .options(
            joinedload(Issue.project),
            joinedload(Issue.reporter),
            joinedload(Issue.assignee),
            joinedload(Issue.comments),
        )
        .filter(Issue.id == issue.id)
        .first()
    )
    return serialize_issue(updated)


@router.post("/{issue_id}/comments", response_model=IssueCommentOut, status_code=status.HTTP_201_CREATED)
def add_comment(
    issue_id: int,
    payload: IssueCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueCommentOut:
    """Add a comment to an issue."""
    issue = db.query(Issue).filter(Issue.id == issue_id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found")

    comment = IssueComment(
        issue_id=issue.id,
        author_id=current_user.id,
        content=payload.content.strip(),
    )
    db.add(comment)
    db.flush()

    log_activity(
        db,
        user_id=current_user.id,
        action_type="comment_added",
        entity_type="issue",
        entity_id=issue.id,
        description=f"commented on issue #{issue.id}",
    )
    db.commit()
    db.refresh(comment)

    return IssueCommentOut(
        id=comment.id,
        issue_id=comment.issue_id,
        author_id=comment.author_id,
        author_name=current_user.full_name,
        author_avatar_color=current_user.avatar_color,
        content=comment.content,
        created_at=comment.created_at,
    )
