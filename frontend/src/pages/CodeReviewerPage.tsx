import React, { useEffect, useState } from "react";
import { Code2, Sparkles, AlertTriangle, CheckCircle2, Cpu } from "lucide-react";
import { api } from "../services/api";
import type { AIStatusResponse, CodeReviewResponse } from "../types";
import { StatusBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";

const SAMPLE_CODE: Record<string, string> = {
  python: `def get_user_orders(db, user_id):
    query = f"SELECT * FROM orders WHERE user_id = {user_id}"
    rows = db.execute(query).fetchall()
    result = []
    for i in range(len(rows)):
        result.append(rows[i])
    return result`,
  javascript: `async function fetchUserData(userId) {
  const res = await fetch('/api/users/' + userId);
  const data = res.json();
  return data;
}`,
  typescript: `export function calculateDiscount(price: number, discount: any) {
  return price - price * discount;
}`,
  java: `public String buildQuery(String username) {
    return "SELECT * FROM users WHERE username = '" + username + "'";
}`,
};

export function CodeReviewerPage() {
  const { showToast } = useToast();
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(SAMPLE_CODE.python);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CodeReviewResponse | null>(null);

  useEffect(() => {
    api
      .getAIStatus()
      .then((status) => {
        setAiStatus(status);
        if (status.models.length > 0) {
          setSelectedModel(status.models[0]);
        } else {
          setSelectedModel(status.default_model);
        }
      })
      .catch(() => {});
  }, []);

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
    setCode(SAMPLE_CODE[lang] || "");
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      showToast("Please paste code to review", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await api.reviewCode({
        language,
        code,
        model: selectedModel || undefined,
      });
      setResult(res);
      showToast(
        res.is_fallback
          ? "Ollama offline — heuristic fallback review generated"
          : "AI code review completed",
        res.is_fallback ? "info" : "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Code review failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">AI Code Reviewer</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Local LLM analysis for bugs, security vulnerabilities, performance, and maintainability
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-800 text-xs whitespace-nowrap shrink-0">
          <Cpu className={`w-3.5 h-3.5 ${aiStatus?.available ? "text-emerald-400" : "text-amber-400"}`} />
          <span className="text-[#94A3B8]">
            {aiStatus?.available
              ? `Ollama Online (${aiStatus.models.length} models)`
              : "Ollama Offline (Fallback Ready)"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAnalyze} className="devflow-card p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="review-lang">
                Language
              </label>
              <select
                id="review-lang"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="devflow-input"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="java">Java</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="review-model">
                Ollama Model
              </label>
              <select
                id="review-model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="devflow-input h-[42px] truncate"
              >
                {aiStatus && aiStatus.models.length > 0 ? (
                  aiStatus.models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))
                ) : (
                  <option value={aiStatus?.default_model || "llama3.2"}>
                    {aiStatus?.default_model || "llama3.2"} (auto-fallback)
                  </option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="review-code">
              Source Code
            </label>
            <textarea
              id="review-code"
              rows={14}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="devflow-input font-mono text-xs leading-relaxed"
              placeholder="Paste your code here..."
            />
          </div>

          <button type="submit" disabled={loading} className="devflow-btn-primary w-full">
            <Sparkles className="w-4 h-4" />
            {loading ? "Analyzing Code..." : "Run AI Code Review"}
          </button>
        </form>

        <div className="devflow-card p-5 space-y-4">
          {!result ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center space-y-3 text-[#94A3B8]">
              <Code2 className="w-10 h-10 text-[#6366F1]" />
              <p className="text-sm max-w-sm">
                Select a language, paste your code, and run an AI review to inspect bugs, security
                risks, and refactoring suggestions.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-[#F8FAFC]">Review Summary</h2>
                  <p className="text-xs text-[#94A3B8]">
                    Model: {result.model_used} {result.is_fallback ? "(Fallback Heuristic)" : ""}
                  </p>
                </div>
                <div className="px-3 py-1 rounded-lg bg-[#6366F1]/20 border border-[#6366F1]/40 text-indigo-300 text-sm font-bold">
                  Score: {result.quality_score}/100
                </div>
              </div>

              <p className="text-sm text-[#F8FAFC]/90">{result.overall_assessment}</p>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Detected Issues ({result.issues.length})
                </h3>
                {result.issues.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#F8FAFC] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#F97316]" />
                        {item.title}
                      </span>
                      <StatusBadge value={item.severity} />
                    </div>
                    <p className="text-xs text-[#94A3B8]">{item.explanation}</p>
                    <p className="text-xs text-emerald-300">Fix: {item.suggestion}</p>
                  </div>
                ))}
              </div>

              {result.suggested_improvements.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Suggested Improvements
                  </h3>
                  <ul className="space-y-1 text-xs text-[#F8FAFC]/90">
                    {result.suggested_improvements.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.improved_code && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Improved Code Example
                  </h3>
                  <pre className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words overflow-x-auto">
                    {result.improved_code}
                  </pre>
                </div>
              )}

              <p className="text-[11px] text-[#94A3B8] italic pt-2 border-t border-slate-800">
                {result.disclaimer}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
