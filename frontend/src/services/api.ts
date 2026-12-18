import type {
  ActivityItem,
  AIStatusResponse,
  AnalyticsOverview,
  AuthResponse,
  CodeReviewResponse,
  DebugAssistantResponse,
  Issue,
  IssueDetail,
  IssuePriority,
  IssueSeverity,
  IssueStatus,
  Project,
  ProjectStatus,
  User,
} from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1";

const TOKEN_KEY = "devflow_access_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d: { msg?: string }) => d.msg).join(", ")
          : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (full_name: string, email: string, password: string, role: "admin" | "developer" = "developer") =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ full_name, email, password, role }),
    }),

  getMe: () => request<User>("/auth/me"),

  updateMe: (payload: { full_name?: string; avatar_color?: string }) =>
    request<User>("/auth/me", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listUsers: () => request<User[]>("/auth/users"),

  // Projects
  listProjects: () => request<Project[]>("/projects"),

  createProject: (payload: {
    name: string;
    description: string;
    status: ProjectStatus;
    deadline: string | null;
    member_ids: number[];
  }) =>
    request<Project>("/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProject: (
    id: number,
    payload: {
      name?: string;
      description?: string;
      status?: ProjectStatus;
      deadline?: string | null;
      member_ids?: number[];
    }
  ) =>
    request<Project>(`/projects/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: number) =>
    request<void>(`/projects/${id}`, {
      method: "DELETE",
    }),

  // Issues
  listIssues: (params?: {
    search?: string;
    status?: string;
    priority?: string;
    severity?: string;
    project_id?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);
    if (params?.status) query.set("status", params.status);
    if (params?.priority) query.set("priority", params.priority);
    if (params?.severity) query.set("severity", params.severity);
    if (params?.project_id) query.set("project_id", String(params.project_id));
    const qs = query.toString();
    return request<Issue[]>(`/issues${qs ? `?${qs}` : ""}`);
  },

  getIssue: (id: number) => request<IssueDetail>(`/issues/${id}`),

  createIssue: (payload: {
    title: string;
    description: string;
    priority: IssuePriority;
    severity: IssueSeverity;
    project_id: number;
    assignee_id: number | null;
  }) =>
    request<Issue>("/issues", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateIssue: (
    id: number,
    payload: {
      title?: string;
      description?: string;
      status?: IssueStatus;
      priority?: IssuePriority;
      severity?: IssueSeverity;
      assignee_id?: number | null;
    }
  ) =>
    request<Issue>(`/issues/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  addIssueComment: (issueId: number, content: string) =>
    request<IssueDetail["comments"][number]>(`/issues/${issueId}/comments`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),

  // AI
  getAIStatus: () => request<AIStatusResponse>("/ai/status"),

  reviewCode: (payload: { language: string; code: string; model?: string }) =>
    request<CodeReviewResponse>("/ai/code-review", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  debugAssistant: (payload: {
    error_message: string;
    stack_trace: string;
    code_snippet: string;
    language: string;
    model?: string;
  }) =>
    request<DebugAssistantResponse>("/ai/debug", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Analytics & Activities
  getAnalyticsOverview: () => request<AnalyticsOverview>("/analytics/overview"),

  listActivities: (limit = 20) => request<ActivityItem[]>(`/activities?limit=${limit}`),
};
