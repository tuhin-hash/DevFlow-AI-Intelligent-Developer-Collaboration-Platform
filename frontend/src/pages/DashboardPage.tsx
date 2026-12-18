import { useEffect, useState } from "react";
import {
  FolderKanban,
  Users,
  Bug,
  CheckCircle2,
  Clock,
  TrendingUp,
  Activity as ActivityIcon,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from "recharts";
import { api } from "../services/api";
import type { ActivityItem, AnalyticsOverview } from "../types";
import { CardSkeleton, ListSkeleton } from "../components/Skeleton";
import { useToast } from "../context/ToastContext";

const SEVERITY_COLORS = ["#94A3B8", "#38BDF8", "#F97316", "#F43F5E"];

export function DashboardPage() {
  const { showToast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [overviewData, activityData] = await Promise.all([
          api.getAnalyticsOverview(),
          api.listActivities(10),
        ]);
        if (active) {
          setAnalytics(overviewData);
          setActivities(activityData);
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : "Failed to load dashboard", "error");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Developer Analytics Dashboard</h1>
          <p className="text-sm text-[#94A3B8] mt-1">Loading real-time workspace metrics...</p>
        </div>
        <CardSkeleton count={4} />
        <ListSkeleton rows={4} />
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="devflow-card p-8 text-center text-[#94A3B8]">
        Unable to load analytics data. Please verify the backend service is running.
      </div>
    );
  }

  const kpis = [
    {
      label: "Total Projects",
      value: analytics.total_projects,
      sub: `${analytics.total_developers} active developers`,
      icon: FolderKanban,
      color: "text-[#6366F1]",
      bg: "bg-[#6366F1]/15",
    },
    {
      label: "Total Issues",
      value: analytics.total_issues,
      sub: `${analytics.pending_issues} pending resolution`,
      icon: Bug,
      color: "text-[#F97316]",
      bg: "bg-[#F97316]/15",
    },
    {
      label: "Resolved Issues",
      value: analytics.resolved_issues,
      sub: `${analytics.task_completion_percentage}% completion rate`,
      icon: CheckCircle2,
      color: "text-emerald-400",
      bg: "bg-emerald-500/15",
    },
    {
      label: "Team Developers",
      value: analytics.total_developers,
      sub: "Active engineering contributors",
      icon: Users,
      color: "text-sky-400",
      bg: "bg-sky-500/15",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#F8FAFC]">Developer Analytics Dashboard</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Database-driven engineering velocity, issue distribution, and team workload
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-800 text-xs text-[#94A3B8]">
          <TrendingUp className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Completion: {analytics.task_completion_percentage}%</span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="devflow-card p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                  {kpi.label}
                </p>
                <p className="text-3xl font-bold text-[#F8FAFC] mt-2">{kpi.value}</p>
                <p className="text-xs text-[#94A3B8] mt-1">{kpi.sub}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${kpi.bg} ${kpi.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="devflow-card p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-[#F8FAFC] mb-4">Weekly Issue Activity</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.weekly_activity}>
                <defs>
                  <linearGradient id="createdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F97316" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F97316" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111827",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="created"
                  name="Created"
                  stroke="#F97316"
                  fillOpacity={1}
                  fill="url(#createdGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#6366F1"
                  fillOpacity={1}
                  fill="url(#resolvedGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="devflow-card p-5">
          <h2 className="text-base font-semibold text-[#F8FAFC] mb-4">Issue Severity Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.severity_distribution}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {analytics.severity_distribution.map((_, index) => (
                    <Cell key={index} fill={SEVERITY_COLORS[index % SEVERITY_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111827",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="devflow-card p-5">
          <h2 className="text-base font-semibold text-[#F8FAFC] mb-4">Developer Workload</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.developer_workload}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111827",
                    borderColor: "#334155",
                    borderRadius: "8px",
                    color: "#F8FAFC",
                  }}
                />
                <Legend />
                <Bar dataKey="assigned" name="Assigned" fill="#F97316" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved" name="Resolved" fill="#6366F1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="devflow-card p-5">
          <h2 className="text-base font-semibold text-[#F8FAFC] mb-4">Project Progress</h2>
          <div className="space-y-4">
            {analytics.project_progress.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">No projects created yet.</p>
            ) : (
              analytics.project_progress.map((proj) => (
                <div key={proj.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#F8FAFC] truncate">{proj.name}</span>
                    <span className="text-xs text-[#94A3B8]">
                      {proj.resolved}/{proj.total} issues ({proj.progress}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F97316] to-[#6366F1] transition-all"
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="devflow-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <ActivityIcon className="w-4 h-4 text-[#F97316]" />
          <h2 className="text-base font-semibold text-[#F8FAFC]">Recent Workspace Activity</h2>
        </div>
        {activities.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">No recent activity recorded.</p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {activities.map((item) => (
              <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0 mt-0.5"
                    style={{ backgroundColor: item.user_avatar_color || "#6366F1" }}
                  >
                    {item.user_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm text-[#F8FAFC]">
                      <span className="font-medium">{item.user_name}</span>{" "}
                      <span className="text-[#94A3B8]">{item.description}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-[#94A3B8] shrink-0">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(item.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
