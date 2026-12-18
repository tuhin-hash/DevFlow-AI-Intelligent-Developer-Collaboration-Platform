import React, { useState } from "react";
import { Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api } from "../services/api";
import { StatusBadge } from "../components/StatusBadge";

const AVATAR_COLORS = ["#F97316", "#6366F1", "#10B981", "#0EA5E9", "#EC4899"];

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [avatarColor, setAvatarColor] = useState(user?.avatar_color || "#6366F1");
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({ full_name: fullName, avatar_color: avatarColor });
      await refreshUser();
      showToast("Profile updated", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update profile", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F8FAFC]">User Profile</h1>
        <p className="text-sm text-[#94A3B8] mt-1">Manage your DevFlow AI account details</p>
      </div>

      <div className="devflow-card p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold text-white"
            style={{ backgroundColor: avatarColor }}
          >
            {fullName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-[#F8FAFC]">{user.email}</p>
            <div className="mt-1">
              <StatusBadge value={user.role} />
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="prof-name">
              Full Name
            </label>
            <input
              id="prof-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="devflow-input"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#94A3B8] mb-2">Avatar Accent</span>
            <div className="flex gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`w-8 h-8 rounded-full border-2 transition-transform ${
                    avatarColor === c ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <button type="submit" disabled={saving} className="devflow-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
