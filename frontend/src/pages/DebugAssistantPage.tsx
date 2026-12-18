import React, { useEffect, useState } from "react";
import { Terminal, Wrench, CheckCircle2 } from "lucide-react";
import { api } from "../services/api";
import type { AIStatusResponse, DebugAssistantResponse } from "../types";
import { useToast } from "../context/ToastContext";

export function DebugAssistantPage() {
  const { showToast } = useToast();
  const [language, setLanguage] = useState("python");
  const [errorMessage, setErrorMessage] = useState("TypeError: 'NoneType' object is not subscriptable");
  const [stackTrace, setStackTrace] = useState(
    'File "app/services/analytics.py", line 42, in get_metrics\n    return row["total"]'
  );
  const [codeSnippet, setCodeSnippet] = useState(
    `def get_metrics(db, project_id):\n    row = db.execute("SELECT total FROM stats WHERE id = :id", {"id": project_id}).first()\n    return row["total"]`
  );
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const [selectedModel, setSelectedModel] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DebugAssistantResponse | null>(null);

  useEffect(() => {
    api
      .getAIStatus()
      .then((status) => {
        setAiStatus(status);
        setSelectedModel(status.models[0] || status.default_model);
      })
      .catch(() => {});
  }, []);

  const handleDebug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!errorMessage.trim()) {
      showToast("Please enter an error message", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await api.debugAssistant({
        language,
        error_message: errorMessage,
        stack_trace: stackTrace,
        code_snippet: codeSnippet,
        model: selectedModel || undefined,
      });
      setResult(res);
      showToast(
        res.is_fallback ? "Ollama offline — heuristic debugging guide ready" : "Debugging analysis complete",
        res.is_fallback ? "info" : "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Debugging analysis failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F8FAFC]">AI Debugging Assistant</h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Diagnose stack traces, identify root causes, and get step-by-step remediation guidance
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleDebug} className="devflow-card p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="dbg-lang">
                Language
              </label>
              <select
                id="dbg-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="devflow-input"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="java">Java</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="dbg-model">
                Model
              </label>
              <select
                id="dbg-model"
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
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="dbg-error">
              Error Message
            </label>
            <input
              id="dbg-error"
              required
              value={errorMessage}
              onChange={(e) => setErrorMessage(e.target.value)}
              className="devflow-input font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="dbg-trace">
              Stack Trace
            </label>
            <textarea
              id="dbg-trace"
              rows={4}
              value={stackTrace}
              onChange={(e) => setStackTrace(e.target.value)}
              className="devflow-input font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5" htmlFor="dbg-code">
              Code Snippet
            </label>
            <textarea
              id="dbg-code"
              rows={6}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              className="devflow-input font-mono text-xs"
            />
          </div>

          <button type="submit" disabled={loading} className="devflow-btn-primary w-full">
            <Wrench className="w-4 h-4" />
            {loading ? "Diagnosing Error..." : "Analyze & Suggest Fix"}
          </button>
        </form>

        <div className="devflow-card p-5 space-y-4">
          {!result ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center space-y-3 text-[#94A3B8]">
              <Terminal className="w-10 h-10 text-[#F97316]" />
              <p className="text-sm max-w-sm">
                Paste an error message, stack trace, and code snippet to receive a structured
                debugging diagnosis.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#F8FAFC]">Error Explanation</h2>
                <p className="text-sm text-[#F8FAFC]/90 mt-1">{result.error_explanation}</p>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  Likely Causes
                </h3>
                <ul className="list-disc list-inside space-y-1 text-xs text-[#F8FAFC]/90">
                  {result.likely_causes.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  Debugging Steps
                </h3>
                <ol className="list-decimal list-inside space-y-1 text-xs text-[#F8FAFC]/90">
                  {result.debugging_steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                  Possible Fixes
                </h3>
                <ul className="space-y-1 text-xs text-emerald-300">
                  {result.possible_fixes.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {result.corrected_code && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5">
                    Corrected Code
                  </h3>
                  <pre className="p-3 rounded-lg bg-[#0B1120] border border-slate-800 text-xs font-mono text-emerald-300 whitespace-pre-wrap break-words overflow-x-auto">
                    {result.corrected_code}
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
