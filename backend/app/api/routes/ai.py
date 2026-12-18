"""AI Code Reviewer and Debugging Assistant API routes."""

import json
from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.models import AIReviewHistory, User
from app.schemas.schemas import (
    AIReviewHistoryOut,
    AIStatusOut,
    CodeReviewOut,
    CodeReviewRequest,
    DebugAssistantOut,
    DebugAssistantRequest,
)
from app.services.activity_service import log_activity
from app.services.ai_service import check_ollama_status, run_code_review, run_debug_assistant

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


@router.get("/status", response_model=AIStatusOut)
async def ai_status(_: User = Depends(get_current_user)) -> AIStatusOut:
    """Check local Ollama availability and installed models."""
    return await check_ollama_status()


@router.post("/code-review", response_model=CodeReviewOut)
async def code_review(
    payload: CodeReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CodeReviewOut:
    """Analyze submitted source code using local Ollama LLM with fallback."""
    result = await run_code_review(payload.language, payload.code, payload.model)

    db.add(
        AIReviewHistory(
            user_id=current_user.id,
            mode="code_review",
            language=payload.language,
            model_used=result.model_used,
            input_snippet=payload.code[:4000],
            response_json=json.dumps(result.model_dump()),
            status="fallback" if result.is_fallback else "success",
        )
    )
    log_activity(
        db,
        user_id=current_user.id,
        action_type="ai_code_review",
        entity_type="ai_review",
        entity_id=None,
        description=f"ran AI code review ({payload.language}) using {result.model_used}",
    )
    db.commit()
    return result


@router.get("/history", response_model=List[AIReviewHistoryOut])
def ai_history(
    limit: int = Query(15, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[AIReviewHistoryOut]:
    """Return recent AI review and debugging history for the current user."""
    records = (
        db.query(AIReviewHistory)
        .filter(AIReviewHistory.user_id == current_user.id)
        .order_by(AIReviewHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    return [AIReviewHistoryOut.model_validate(r) for r in records]


@router.post("/debug", response_model=DebugAssistantOut)
async def debug_assistant(
    payload: DebugAssistantRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DebugAssistantOut:
    """Diagnose error messages, stack traces, and code snippets."""
    result = await run_debug_assistant(
        payload.language,
        payload.error_message,
        payload.stack_trace,
        payload.code_snippet,
        payload.model,
    )

    db.add(
        AIReviewHistory(
            user_id=current_user.id,
            mode="debug_assistant",
            language=payload.language,
            model_used=result.model_used,
            input_snippet=f"{payload.error_message}\n{payload.stack_trace}"[:4000],
            response_json=json.dumps(result.model_dump()),
            status="fallback" if result.is_fallback else "success",
        )
    )
    log_activity(
        db,
        user_id=current_user.id,
        action_type="ai_debug",
        entity_type="ai_review",
        entity_id=None,
        description=f"ran AI debugging assistant ({payload.language})",
    )
    db.commit()
    return result


@router.get("/history", response_model=List[AIReviewHistoryOut])
def ai_history(
    limit: int = Query(15, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[AIReviewHistoryOut]:
    """Return recent AI review and debugging history for the current user."""
    records = (
        db.query(AIReviewHistory)
        .filter(AIReviewHistory.user_id == current_user.id)
        .order_by(AIReviewHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    return [AIReviewHistoryOut.model_validate(r) for r in records]
