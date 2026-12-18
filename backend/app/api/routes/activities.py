"""Workspace activity feed routes."""

from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import Activity, User
from app.schemas.schemas import ActivityOut

router = APIRouter(prefix="/activities", tags=["Activities"])


@router.get("", response_model=List[ActivityOut])
def list_activities(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> List[ActivityOut]:
    """Return the most recent workspace activities."""
    items = (
        db.query(Activity)
        .options(joinedload(Activity.user))
        .order_by(Activity.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        ActivityOut(
            id=a.id,
            user_id=a.user_id,
            user_name=a.user.full_name if a.user else "Unknown",
            user_avatar_color=a.user.avatar_color if a.user else "#6366F1",
            action_type=a.action_type,
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            description=a.description,
            created_at=a.created_at,
        )
        for a in items
    ]
