"""Project management CRUD and member assignment routes."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import Project, ProjectMember, User
from app.schemas.schemas import ProjectCreate, ProjectMemberOut, ProjectOut, ProjectUpdate
from app.services.activity_service import log_activity

router = APIRouter(prefix="/projects", tags=["Projects"])


def serialize_project(project: Project) -> ProjectOut:
    """Convert Project ORM object with issues and members into ProjectOut schema."""
    total_issues = len(project.issues)
    resolved_issues = sum(1 for i in project.issues if i.status in ("resolved", "closed"))
    progress_percent = round((resolved_issues / total_issues) * 100, 1) if total_issues > 0 else 0.0

    members = [
        ProjectMemberOut(
            id=m.id,
            user_id=m.user.id,
            full_name=m.user.full_name,
            email=m.user.email,
            role=m.user.role,
            role_in_project=m.role_in_project,
            avatar_color=m.user.avatar_color,
        )
        for m in project.members
        if m.user is not None
    ]

    return ProjectOut(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status,
        deadline=project.deadline,
        owner_id=project.owner_id,
        owner_name=project.owner.full_name if project.owner else "Unknown",
        total_issues=total_issues,
        resolved_issues=resolved_issues,
        progress_percent=progress_percent,
        members=members,
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def _sync_members(db: Session, project: Project, member_ids: List[int]) -> None:
    """Replace project member assignments cleanly, ensuring owner stays included."""
    unique_ids = set(member_ids)
    unique_ids.add(project.owner_id)

    db.query(ProjectMember).filter(ProjectMember.project_id == project.id).delete()
    valid_users = db.query(User).filter(User.id.in_(unique_ids)).all()
    for user in valid_users:
        role_in_proj = "owner" if user.id == project.owner_id else "contributor"
        db.add(
            ProjectMember(
                project_id=project.id,
                user_id=user.id,
                role_in_project=role_in_proj,
            )
        )


@router.get("", response_model=List[ProjectOut])
def list_projects(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> List[ProjectOut]:
    """List all projects with calculated progress and assigned members."""
    projects = (
        db.query(Project)
        .options(
            joinedload(Project.owner),
            joinedload(Project.issues),
            joinedload(Project.members).joinedload(ProjectMember.user),
        )
        .order_by(Project.created_at.desc())
        .all()
    )
    return [serialize_project(p) for p in projects]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectOut:
    """Create a new project and assign team members."""
    project = Project(
        name=payload.name.strip(),
        description=payload.description.strip(),
        status=payload.status,
        deadline=payload.deadline,
        owner_id=current_user.id,
    )
    db.add(project)
    db.flush()

    _sync_members(db, project, payload.member_ids)
    log_activity(
        db,
        user_id=current_user.id,
        action_type="project_created",
        entity_type="project",
        entity_id=project.id,
        description=f"created project {project.name}",
    )
    db.commit()

    created = (
        db.query(Project)
        .options(
            joinedload(Project.owner),
            joinedload(Project.issues),
            joinedload(Project.members).joinedload(ProjectMember.user),
        )
        .filter(Project.id == project.id)
        .first()
    )
    return serialize_project(created)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> ProjectOut:
    """Fetch a single project by ID."""
    project = (
        db.query(Project)
        .options(
            joinedload(Project.owner),
            joinedload(Project.issues),
            joinedload(Project.members).joinedload(ProjectMember.user),
        )
        .filter(Project.id == project_id)
        .first()
    )
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return serialize_project(project)


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectOut:
    """Update project details, status, deadline, or assigned members."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    if current_user.role != "admin" and project.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only project owners or admins can update this project",
        )

    if payload.name is not None:
        project.name = payload.name.strip()
    if payload.description is not None:
        project.description = payload.description.strip()
    if payload.status is not None:
        project.status = payload.status
    if payload.deadline is not None:
        project.deadline = payload.deadline
    if payload.member_ids is not None:
        _sync_members(db, project, payload.member_ids)

    log_activity(
        db,
        user_id=current_user.id,
        action_type="project_updated",
        entity_type="project",
        entity_id=project.id,
        description=f"updated project {project.name}",
    )
    db.commit()

    updated = (
        db.query(Project)
        .options(
            joinedload(Project.owner),
            joinedload(Project.issues),
            joinedload(Project.members).joinedload(ProjectMember.user),
        )
        .filter(Project.id == project.id)
        .first()
    )
    return serialize_project(updated)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    """Delete a project (admin or project owner only)."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    if current_user.role != "admin" and project.owner_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only project owners or admins can delete this project",
        )

    proj_name = project.name
    db.delete(project)
    log_activity(
        db,
        user_id=current_user.id,
        action_type="project_deleted",
        entity_type="project",
        entity_id=project_id,
        description=f"deleted project {proj_name}",
    )
    db.commit()
