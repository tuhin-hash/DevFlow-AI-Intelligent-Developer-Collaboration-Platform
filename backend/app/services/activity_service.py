"""Helper service for recording workspace activities."""

from typing import Optional
from sqlalchemy.orm import Session

from app.models.models import Activity


def log_activity(
    db: Session,
    user_id: int,
    action_type: str,
    entity_type: str,
    entity_id: Optional[int],
    description: str,
) -> Activity:
    """Add an activity entry to the current database session."""
    activity = Activity(
        user_id=user_id,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        description=description,
    )
    db.add(activity)
    return activity
