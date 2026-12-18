import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import App from "../App";

describe("DevFlow AI Frontend", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, "", "/");
    vi.restoreAllMocks();
  });

  it("renders login page when unauthenticated and supports switching to register", async () => {
    render(<App />);
    expect(await screen.findByText("DevFlow AI")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /sign in/i }).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole("button", { name: /register/i }));
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
  });

  it("renders dashboard, navigation, projects, issues, and AI reviewer when authenticated", async () => {
    localStorage.setItem("devflow_access_token", "fake-jwt-token");

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return new Response(
          JSON.stringify({
            id: 1,
            full_name: "Alex Mercer",
            email: "alex.mercer@devflow.ai",
            role: "admin",
            avatar_color: "#F97316",
            is_active: true,
            created_at: "2026-12-01T00:00:00Z",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/analytics/overview")) {
        return new Response(
          JSON.stringify({
            total_projects: 3,
            total_developers: 4,
            total_issues: 8,
            resolved_issues: 5,
            pending_issues: 3,
            task_completion_percentage: 62.5,
            severity_distribution: [{ name: "major", count: 4 }],
            weekly_activity: [{ day: "Mon", created: 2, resolved: 1 }],
            project_progress: [{ name: "Core API", progress: 75, total: 4, resolved: 3 }],
            developer_workload: [{ name: "Alex", assigned: 3, resolved: 2 }],
          }),
          { status: 200 }
        );
      }
      if (url.includes("/activities")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.endsWith("/projects")) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              name: "Core API",
              description: "Backend services",
              status: "active",
              deadline: "2027-01-15",
              owner_id: 1,
              owner_name: "Alex Mercer",
              total_issues: 4,
              resolved_issues: 3,
              progress_percent: 75,
              members: [],
              created_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-01T00:00:00Z",
            },
          ]),
          { status: 200 }
        );
      }
      if (url.endsWith("/auth/users")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("/issues")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.endsWith("/ai/status")) {
        return new Response(
          JSON.stringify({
            available: false,
            base_url: "http://127.0.0.1:11434",
            models: [],
            default_model: "llama3.2",
            message: "Offline",
          }),
          { status: 200 }
        );
      }
      if (url.endsWith("/ai/code-review")) {
        return new Response(
          JSON.stringify({
            overall_assessment: "SQL injection risk detected.",
            quality_score: 55,
            issues: [
              {
                title: "SQL Injection",
                category: "security",
                severity: "critical",
                explanation: "String interpolation in SQL query.",
                suggestion: "Use parameterized queries.",
              },
            ],
            suggested_improvements: ["Use bound parameters"],
            improved_code: "db.execute('SELECT * FROM orders WHERE user_id = :id', {'id': user_id})",
            model_used: "heuristic-fallback",
            is_fallback: true,
            disclaimer: "AI-generated reviews are advisory and do not guarantee correctness.",
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    vi.stubGlobal("fetch", mockFetch);

    render(<App />);

    expect(await screen.findByText("Total Projects")).toBeInTheDocument();
    expect(screen.getByText("Developer Analytics Dashboard")).toBeInTheDocument();

    // Navigate to Projects
    await userEvent.click(screen.getByRole("link", { name: /projects/i }));
    expect(await screen.findByText("Core API")).toBeInTheDocument();

    // Navigate to AI Code Reviewer and run review
    await userEvent.click(screen.getByRole("link", { name: /ai code reviewer/i }));
    expect(await screen.findByRole("heading", { name: "AI Code Reviewer" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /run ai code review/i }));

    await waitFor(() => {
      expect(screen.getByText("SQL injection risk detected.")).toBeInTheDocument();
    });
  });
});
