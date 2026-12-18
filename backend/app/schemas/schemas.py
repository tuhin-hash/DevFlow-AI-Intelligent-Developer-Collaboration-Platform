"""Pydantic v2 request and response schemas for DevFlow AI."""

from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field


UserRole = Literal["admin", "developer"]
ProjectStatus = Literal["active", "on_hold", "completed"]
IssueStatus = Literal["open", "in_progress", "resolved", "closed"]
IssuePriority = Literal["low", "medium", "high", "critical"]
IssueSeverity = Literal["minor", "moderate", "major", "critical"]


class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserRoleUpdate(BaseModel):
    role: UserRole


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    avatar_color: Optional[str] = Field(None, pattern=r"^#[0-9A-Fa-f]{6}$")


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    avatar_color: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProjectMemberOut(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    role: str
    role_in_project: str
    avatar_color: str


class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    description: str = Field(..., min_length=3, max_length=2000)
    status: ProjectStatus = "active"
    deadline: Optional[str] = None
    member_ids: List[int] = Field(default_factory=list)


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=160)
    description: Optional[str] = Field(None, min_length=3, max_length=2000)
    status: Optional[ProjectStatus] = None
    deadline: Optional[str] = None
    member_ids: Optional[List[int]] = None


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str
    status: str
    deadline: Optional[str]
    owner_id: int
    owner_name: str
    total_issues: int
    resolved_issues: int
    progress_percent: float
    members: List[ProjectMemberOut]
    created_at: datetime
    updated_at: datetime


class IssueCommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class IssueCommentOut(BaseModel):
    id: int
    issue_id: int
    author_id: int
    author_name: str
    author_avatar_color: str
    content: str
    created_at: datetime


class IssueHistoryOut(BaseModel):
    id: int
    issue_id: int
    changed_by_id: int
    changed_by_name: str
    field_name: str
    old_value: Optional[str]
    new_value: Optional[str]
    created_at: datetime


class IssueCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=3, max_length=5000)
    priority: IssuePriority = "medium"
    severity: IssueSeverity = "moderate"
    project_id: int
    assignee_id: Optional[int] = None


class IssueUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=200)
    description: Optional[str] = Field(None, min_length=3, max_length=5000)
    status: Optional[IssueStatus] = None
    priority: Optional[IssuePriority] = None
    severity: Optional[IssueSeverity] = None
    assignee_id: Optional[int] = None


class IssueOut(BaseModel):
    id: int
    title: str
    description: str
    status: str
    priority: str
    severity: str
    project_id: int
    project_name: str
    reporter_id: int
    reporter_name: str
    assignee_id: Optional[int]
    assignee_name: Optional[str]
    comments_count: int
    created_at: datetime
    updated_at: datetime


class IssueDetailOut(IssueOut):
    comments: List[IssueCommentOut]
    history: List[IssueHistoryOut]


class AIStatusOut(BaseModel):
    available: bool
    base_url: str
    models: List[str]
    default_model: str
    message: str


class CodeReviewRequest(BaseModel):
    language: Literal["python", "javascript", "typescript", "java"]
    code: str = Field(..., min_length=1, max_length=25000)
    model: Optional[str] = None


class CodeReviewFinding(BaseModel):
    title: str
    category: str
    severity: str
    explanation: str
    suggestion: str


class CodeReviewOut(BaseModel):
    overall_assessment: str
    quality_score: int
    issues: List[CodeReviewFinding]
    suggested_improvements: List[str]
    improved_code: str
    model_used: str
    is_fallback: bool
    disclaimer: str


class DebugAssistantRequest(BaseModel):
    language: Literal["python", "javascript", "typescript", "java"] = "python"
    error_message: str = Field(..., min_length=1, max_length=4000)
    stack_trace: str = Field("", max_length=15000)
    code_snippet: str = Field("", max_length=15000)
    model: Optional[str] = None


class DebugAssistantOut(BaseModel):
    error_explanation: str
    likely_causes: List[str]
    debugging_steps: List[str]
    possible_fixes: List[str]
    corrected_code: str
    model_used: str
    is_fallback: bool
    disclaimer: str


class AIReviewHistoryOut(BaseModel):
    id: int
    mode: str
    language: str
    model_used: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AnalyticsOverviewOut(BaseModel):
    total_projects: int
    total_developers: int
    total_issues: int
    resolved_issues: int
    pending_issues: int
    task_completion_percentage: float
    severity_distribution: List[dict]
    weekly_activity: List[dict]
    project_progress: List[dict]
    developer_workload: List[dict]


class ActivityOut(BaseModel):
    id: int
    user_id: int
    user_name: str
    user_avatar_color: str
    action_type: str
    entity_type: str
    entity_id: Optional[int]
    description: str
    created_at: datetime
