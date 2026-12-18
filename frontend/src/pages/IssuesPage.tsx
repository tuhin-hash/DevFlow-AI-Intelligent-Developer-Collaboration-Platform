import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, MessageSquare, History, X, Bug } from "lucide-react";
import { api } from "../services/api";
import type {
  Issue,
  IssueDetail,
  IssuePriority,
  IssueSeverity,
  IssueStatus,
  Project,
  User,
} from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { ListSkeleton } from "../components/Skeleton";
import { useToast } from "../context/ToastContext";

export function IssuesPage() {
  const { showToast } = useToast();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [severity, setSeverity] = useState<IssueSeverity>("moderate");
  const [projectId, setProjectId] = useState<number>(0);
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const [selectedIssue, setSelectedIssue] = useState<IssueDetail | null>(null);
  const [commentText, setCommentText] = useState("");
  const [commenting, setCommenting] = useState(false);

  const loadIssues = async () => {
    try {
      const data = await api.listIssues({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        project_id: projectFilter ? Number(projectFilter) : undefined,
      });
      setIssues(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load issues", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    Promise.all([api.listProjects(), api.listUsers()])
      .then(([projData, userData]) => {
        setProjects(projData);
        setUsers(userData);
        if (projData.length > 0) setProjectId(projData[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadIssues();
  }, [debouncedSearch, statusFilter, priorityFilter, projectFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      showToast("Please create or select a project first", "error");
      return;
    }
    setSaving(true);
    try {
      await api.createIssue({
        title,
        description,
        priority,
        severity,
        project_id: projectId,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      showToast("Issue reported successfully", "success");
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      await loadIssues();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create issue", "error");
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (issueId: number) => {
    try {
      const detail = await api.getIssue(issueId);
      setSelectedIssue(detail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load issue details", "error");
    }
  };

  const handleStatusChange = async (issueId: number, newStatus: IssueStatus) => {
    try {
      await api.updateIssue(issueId, { status: newStatus });
      showToast(`Status updated to ${newStatus.replace("_", " ")}`, "success");
      await loadIssues();
      if (selectedIssue && selectedIssue.id === issueId) {
        const detail = await api.getIssue(issueId);
        setSelectedIssue(detail);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update status", "error");
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !commentText.trim()) return;
    setCommenting(true);
    try {
      await api.addIssueComment(selectedIssue.id, commentText.trim());
      setCommentText("");
      const detail = await api.getIssue(selectedIssue.id);
      setSelectedIssue(detail);
      await loadIssues();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add comment", "error");
    } finally {
      setCommenting(false);
    }
  };

  const openCount = useMemo(() => issues.filter((i) => i.status === "open").length, [issues]);
  const inProgressCount = useMemo(
    () => issues.filter((i) => i.status === "in_progress").length,
    [issues]
  );
  const resolvedCount = useMemo(
    () => issues.filter((i) => i.status === "resolved" || i.status === "closed").length,
    [issues]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Intelligent Issue Tracker</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Track bugs, assign owners, and audit status transitions across projects
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="devflow-btn-primary">
          <Plus className="w-4 h-4" />
          Report Issue
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="devflow-card p-4">
          <span className="text-xs text-[#94A3B8]">Open</span>
          <p className="text-2xl font-bold text-amber-300 mt-1">{openCount}</p>
        </div>
        <div className="devflow-card p-4">
          <span className="text-xs text-[#94A3B8]">In Progress</span>
          <p className="text-2xl font-bold text-indigo-300 mt-1">{inProgressCount}</p>
        </div>
        <div className="devflow-card p-4">
          <span className="text-xs text-[#94A3B8]">Resolved / Closed</span>
          <p className="text-2xl font-bold text-emerald-300 mt-1">{resolvedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="devflow-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search issues..."
            className="devflow-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="devflow-input"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="devflow-input"
          aria-label="Filter by priority"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="devflow-input"
          aria-label="Filter by project"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <ListSkeleton rows={4} />
      ) : issues.length === 0 ? (
        <div className="devflow-card p-10 text-center space-y-2">
          <Bug className="w-10 h-10 text-[#94A3B8] mx-auto" />
          <h3 className="text-lg font-semibold text-[#F8FAFC]">No matching issues</h3>
          <p className="text-sm text-[#94A3B8]">Try adjusting your filters or report a new issue.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {issues.map((issue) => (
            <div
              key={issue.id}
              onClick={() => openDetail(issue.id)}
              className="devflow-card p-4 hover:border-slate-700 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-start gap-2">
                  <span className="text-xs font-mono text-[#94A3B8] shrink-0 mt-0.5">#{issue.id}</span>
                  <h3 className="font-semibold text-[#F8FAFC] line-clamp-2">{issue.title}</h3>
                </div>
                <p className="text-xs text-[#94A3B8] line-clamp-1">{issue.description}</p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8] pt-1">
                  <span>{issue.project_name}</span>
                  <span>•</span>
                  <span>Assignee: {issue.assignee_name || "Unassigned"}</span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    {issue.comments_count}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#94A3B8]">Priority:</span>
                <StatusBadge value={issue.priority} />
                <span className="text-[11px] text-[#94A3B8] ml-1">Severity:</span>
                <StatusBadge value={issue.severity} />
                <StatusBadge value={issue.status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Issue Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="devflow-card max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">Report New Issue</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-title">
                  Title
                </label>
                <input
                  id="issue-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="devflow-input"
                  placeholder="JWT refresh endpoint returns 500 on expired token"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-desc">
                  Description
                </label>
                <textarea
                  id="issue-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="devflow-input"
                  placeholder="Steps to reproduce, expected vs actual behavior..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-proj">
                    Project
                  </label>
                  <select
                    id="issue-proj"
                    value={projectId}
                    onChange={(e) => setProjectId(Number(e.target.value))}
                    className="devflow-input"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-assignee">
                    Assignee
                  </label>
                  <select
                    id="issue-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="devflow-input"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-prio">
                    Priority
                  </label>
                  <select
                    id="issue-prio"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as IssuePriority)}
                    className="devflow-input"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="issue-sev">
                    Severity
                  </label>
                  <select
                    id="issue-sev"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as IssueSeverity)}
                    className="devflow-input"
                  >
                    <option value="minor">Minor</option>
                    <option value="moderate">Moderate</option>
                    <option value="major">Major</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="devflow-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="devflow-btn-primary">
                  {saving ? "Submitting..." : "Create Issue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue Detail Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="devflow-card max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-mono text-[#94A3B8]">
                  #{selectedIssue.id} • {selectedIssue.project_name}
                </span>
                <h2 className="text-xl font-bold text-[#F8FAFC] mt-1">{selectedIssue.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedIssue(null)}
                className="text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge value={selectedIssue.status} />
              <StatusBadge value={selectedIssue.priority} />
              <StatusBadge value={selectedIssue.severity} />
              <select
                value={selectedIssue.status}
                onChange={(e) => handleStatusChange(selectedIssue.id, e.target.value as IssueStatus)}
                className="ml-auto rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-1.5 text-xs text-[#F8FAFC]"
                aria-label="Update issue status"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <p className="text-sm text-[#F8FAFC]/90 bg-[#0B1120] p-4 rounded-lg border border-slate-800 whitespace-pre-wrap">
              {selectedIssue.description}
            </p>

            {/* Comments */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#F97316]" />
                Comments ({selectedIssue.comments.length})
              </h3>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {selectedIssue.comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 text-sm">
                    <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-1">
                      <span className="font-medium text-[#F8FAFC]">{c.author_name}</span>
                      <span>{new Date(c.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-[#F8FAFC]/90">{c.content}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="devflow-input flex-1"
                />
                <button type="submit" disabled={commenting} className="devflow-btn-primary">
                  Post
                </button>
              </form>
            </div>

            {/* History */}
            {selectedIssue.history.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#6366F1]" />
                  Change History
                </h3>
                <div className="space-y-1.5 text-xs text-[#94A3B8]">
                  {selectedIssue.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between">
                      <span>
                        <strong className="text-[#F8FAFC]">{h.changed_by_name}</strong> changed{" "}
                        {h.field_name} from <code>{h.old_value ?? "none"}</code> to{" "}
                        <code>{h.new_value ?? "none"}</code>
                      </span>
                      <span>{new Date(h.created_at).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
