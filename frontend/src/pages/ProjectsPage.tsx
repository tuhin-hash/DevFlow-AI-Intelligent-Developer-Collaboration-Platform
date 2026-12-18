import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Calendar, Users, FolderKanban, X } from "lucide-react";
import { api } from "../services/api";
import type { Project, ProjectStatus, User } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CardSkeleton } from "../components/Skeleton";
import { useToast } from "../context/ToastContext";

export function ProjectsPage() {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [deadline, setDeadline] = useState("");
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    try {
      const [projData, userData] = await Promise.all([api.listProjects(), api.listUsers()]);
      setProjects(projData);
      setUsers(userData);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load projects", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingProject(null);
    setName("");
    setDescription("");
    setStatus("active");
    setDeadline("");
    setMemberIds([]);
    setModalOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setName(project.name);
    setDescription(project.description);
    setStatus(project.status);
    setDeadline(project.deadline ? project.deadline.slice(0, 10) : "");
    setMemberIds(project.members.map((m) => m.user_id));
    setModalOpen(true);
  };

  const toggleMember = (userId: number) => {
    setMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        status,
        deadline: deadline || null,
        member_ids: memberIds,
      };
      if (editingProject) {
        await api.updateProject(editingProject.id, payload);
        showToast("Project updated", "success");
      } else {
        await api.createProject(payload);
        showToast("Project created", "success");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save project", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteProject(deleteTarget.id);
      showToast("Project deleted", "success");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete project", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Projects</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Manage engineering initiatives, team assignments, and delivery deadlines
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="devflow-btn-primary">
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {loading ? (
        <CardSkeleton count={3} />
      ) : projects.length === 0 ? (
        <div className="devflow-card p-10 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-[#94A3B8] mx-auto" />
          <h3 className="text-lg font-semibold text-[#F8FAFC]">No projects yet</h3>
          <p className="text-sm text-[#94A3B8]">Create your first project to start tracking issues.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((project) => (
            <div key={project.id} className="devflow-card p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-base text-[#F8FAFC] leading-snug">
                    {project.name}
                  </h3>
                  <StatusBadge value={project.status} />
                </div>
                <p className="text-sm text-[#94A3B8] line-clamp-2">{project.description}</p>

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs text-[#94A3B8]">
                    <span>Progress</span>
                    <span>
                      {project.resolved_issues}/{project.total_issues} issues ({project.progress_percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#6366F1]"
                      style={{ width: `${project.progress_percent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-[#94A3B8]">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {project.members.length}
                  </span>
                  {project.deadline && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {project.deadline.slice(0, 10)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(project)}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-[#94A3B8] hover:text-white"
                    aria-label={`Edit ${project.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[#94A3B8] hover:text-rose-400"
                    aria-label={`Delete ${project.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="devflow-card max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F8FAFC]">
                {editingProject ? "Edit Project" : "Create Project"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#94A3B8] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="proj-name">
                  Project Name
                </label>
                <input
                  id="proj-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="devflow-input"
                  placeholder="Cloud Gateway Modernization"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="proj-desc">
                  Description
                </label>
                <textarea
                  id="proj-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="devflow-input"
                  placeholder="Describe project scope and goals..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="proj-status">
                    Status
                  </label>
                  <select
                    id="proj-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                    className="devflow-input"
                  >
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="proj-deadline">
                    Deadline
                  </label>
                  <input
                    id="proj-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="devflow-input"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#94A3B8] mb-2">Assign Developers</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
                  {users.map((u) => (
                    <label
                      key={u.id}
                      className="flex items-center gap-2.5 p-2 rounded-lg bg-[#0B1120] border border-slate-800 cursor-pointer hover:border-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={memberIds.includes(u.id)}
                        onChange={() => toggleMember(u.id)}
                        className="accent-[#F97316]"
                      />
                      <span className="text-xs text-[#F8FAFC] truncate">{u.full_name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="devflow-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="devflow-btn-primary">
                  {saving ? "Saving..." : editingProject ? "Save Changes" : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All associated issues will also be removed.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
