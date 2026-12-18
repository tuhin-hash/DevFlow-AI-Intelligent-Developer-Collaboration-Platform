"""Authentication and user management routes."""

from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_admin,
    verify_password,
)
from app.db.session import get_db
from app.models.models import User
from app.schemas.schemas import (
    AuthResponse,
    UserLogin,
    UserOut,
    UserRegister,
    UserRoleUpdate,
    UserUpdate,
)
from app.services.activity_service import log_activity

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegister, db: Session = Depends(get_db)) -> AuthResponse:
    """Register a new user account and return a JWT token."""
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower(),
        hashed_password=hash_password(payload.password),
        role="developer",
        avatar_color="#6366F1",
    )
    db.add(user)
    db.flush()
    log_activity(
        db,
        user_id=user.id,
        action_type="user_registered",
        entity_type="user",
        entity_id=user.id,
        description=f"joined DevFlow AI as {user.role}",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=str(user.id), role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthResponse)
def login_user(payload: UserLogin, db: Session = Depends(get_db)) -> AuthResponse:
    """Authenticate user credentials and issue a JWT token."""
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    token = create_access_token(subject=str(user.id), role=user.role)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Return the currently authenticated user's profile."""
    return UserOut.model_validate(current_user)


@router.put("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserOut:
    """Update the current user's profile details."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.avatar_color is not None:
        current_user.avatar_color = payload.avatar_color

    log_activity(
        db,
        user_id=current_user.id,
        action_type="profile_updated",
        entity_type="user",
        entity_id=current_user.id,
        description="updated their profile settings",
    )
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/users", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> List[UserOut]:
    """List active users for project and issue assignment."""
    users = db.query(User).filter(User.is_active.is_(True)).order_by(User.full_name.asc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.put("/users/{user_id}/role", response_model=UserOut)
def update_user_role(
    user_id: int,
    payload: UserRoleUpdate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
) -> UserOut:
    """Update a user's RBAC role (admin only)."""
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    target.role = payload.role
    log_activity(
        db,
        user_id=admin_user.id,
        action_type="role_updated",
        entity_type="user",
        entity_id=target.id,
        description=f"updated role for {target.full_name} to {payload.role}",
    )
    db.commit()
    db.refresh(target)
    return UserOut.model_validate(target)
