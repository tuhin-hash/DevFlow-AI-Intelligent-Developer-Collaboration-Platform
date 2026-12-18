import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Cpu, Lock, Mail, User as UserIcon, ArrowRight, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"developer" | "admin">("developer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
        showToast("Welcome back to DevFlow AI", "success");
      } else {
        await register(fullName, email, password, role);
        showToast("Account created successfully", "success");
      }
      navigate("/");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setMode("login");
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#0B1120] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F97316] to-[#6366F1] flex items-center justify-center mx-auto shadow-lg shadow-orange-500/20">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[#F8FAFC] tracking-tight">DevFlow AI</h1>
          <p className="text-sm text-[#94A3B8]">
            Intelligent Developer Collaboration & Local AI Platform
          </p>
        </div>

        <div className="devflow-card p-6 sm:p-7 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0B1120] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "login"
                  ? "bg-[#111827] text-[#F8FAFC] shadow"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`py-2 rounded-md text-sm font-medium transition-colors ${
                mode === "register"
                  ? "bg-[#111827] text-[#F8FAFC] shadow"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="full-name">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                  <input
                    id="full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Sharma"
                    className="devflow-input pl-10"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="email">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="developer@devflow.ai"
                  className="devflow-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="devflow-input pl-10"
                />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="role">
                  Role
                </label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as "developer" | "admin")}
                  className="devflow-input"
                >
                  <option value="developer">Developer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            )}

            <button type="submit" disabled={submitting} className="devflow-btn-primary w-full">
              <span>{submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#6366F1]" />
              <span>Demo Credentials (Click to autofill)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("alex.mercer@devflow.ai", "Admin@123")}
                className="text-left p-2.5 rounded-lg bg-[#0B1120] hover:bg-slate-800/80 border border-slate-800 transition-colors"
              >
                <span className="block text-xs font-semibold text-[#F97316]">Admin Demo</span>
                <span className="block text-[11px] text-[#94A3B8] truncate">alex.mercer@devflow.ai</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("priya.sharma@devflow.ai", "Dev@123")}
                className="text-left p-2.5 rounded-lg bg-[#0B1120] hover:bg-slate-800/80 border border-slate-800 transition-colors"
              >
                <span className="block text-xs font-semibold text-[#6366F1]">Developer Demo</span>
                <span className="block text-[11px] text-[#94A3B8] truncate">priya.sharma@devflow.ai</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
