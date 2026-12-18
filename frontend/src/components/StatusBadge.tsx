const STATUS_STYLES: Record<string, string> = {
  open: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  in_progress: "bg-[#6366F1]/20 text-indigo-300 border-[#6366F1]/40",
  resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  closed: "bg-slate-700/40 text-slate-300 border-slate-600/50",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  on_hold: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  completed: "bg-[#6366F1]/20 text-indigo-300 border-[#6366F1]/40",
  low: "bg-slate-700/40 text-slate-300 border-slate-600/50",
  medium: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  high: "bg-[#F97316]/15 text-orange-300 border-[#F97316]/40",
  critical: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  minor: "bg-slate-700/40 text-slate-300 border-slate-600/50",
  moderate: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  major: "bg-[#F97316]/15 text-orange-300 border-[#F97316]/40",
  admin: "bg-[#F97316]/20 text-orange-300 border-[#F97316]/40",
  developer: "bg-[#6366F1]/20 text-indigo-300 border-[#6366F1]/40",
};

export function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const style = STATUS_STYLES[normalized] || "bg-slate-700/40 text-slate-300 border-slate-600/50";
  const label = value.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${style}`}
    >
      {label}
    </span>
  );
}
