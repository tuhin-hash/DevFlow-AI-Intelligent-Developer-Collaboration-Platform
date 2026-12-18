export type UserRole = "admin" | "developer";

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_color: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type ProjectStatus = "active" | "on_hold" | "completed";

export interface ProjectMember {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  role: UserRole;
  role_in_project: string;
  avatar_color: string;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  deadline: string | null;
  owner_id: number;
  owner_name: string;
  total_issues: number;
  resolved_issues: number;
  progress_percent: number;
  members: ProjectMember[];
  created_at: string;
  updated_at: string;
}

export type IssueStatus = "open" | "in_progress" | "resolved" | "closed";
export type IssuePriority = "low" | "medium" | "high" | "critical";
export type IssueSeverity = "minor" | "moderate" | "major" | "critical";

export interface IssueComment {
  id: number;
  issue_id: number;
  author_id: number;
  author_name: string;
  author_avatar_color: string;
  content: string;
  created_at: string;
}

export interface IssueHistoryItem {
  id: number;
  issue_id: number;
  changed_by_id: number;
  changed_by_name: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface Issue {
  id: number;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  severity: IssueSeverity;
  project_id: number;
  project_name: string;
  reporter_id: number;
  reporter_name: string;
  assignee_id: number | null;
  assignee_name: string | null;
  comments_count: number;
  created_at: string;
  updated_at: string;
}

export interface IssueDetail extends Issue {
  comments: IssueComment[];
  history: IssueHistoryItem[];
}

export interface AIStatusResponse {
  available: boolean;
  base_url: string;
  models: string[];
  default_model: string;
  message: string;
}

export interface CodeReviewFinding {
  title: string;
  category: string;
  severity: string;
  explanation: string;
  suggestion: string;
}

export interface CodeReviewResponse {
  overall_assessment: string;
  quality_score: number;
  issues: CodeReviewFinding[];
  suggested_improvements: string[];
  improved_code: string;
  model_used: string;
  is_fallback: boolean;
  disclaimer: string;
}

export interface DebugAssistantResponse {
  error_explanation: string;
  likely_causes: string[];
  debugging_steps: string[];
  possible_fixes: string[];
  corrected_code: string;
  model_used: string;
  is_fallback: boolean;
  disclaimer: string;
}

export interface AnalyticsOverview {
  total_projects: number;
  total_developers: number;
  total_issues: number;
  resolved_issues: number;
  pending_issues: number;
  task_completion_percentage: number;
  severity_distribution: { name: string; count: number }[];
  weekly_activity: { day: string; created: number; resolved: number }[];
  project_progress: { name: string; progress: number; total: number; resolved: number }[];
  developer_workload: { name: string; assigned: number; resolved: number }[];
}

export interface ActivityItem {
  id: number;
  user_id: number;
  user_name: string;
  user_avatar_color: string;
  action_type: string;
  entity_type: string;
  entity_id: number | null;
  description: string;
  created_at: string;
}
