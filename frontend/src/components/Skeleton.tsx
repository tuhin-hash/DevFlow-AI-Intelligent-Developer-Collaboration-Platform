export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="devflow-card p-5 animate-pulse space-y-3">
          <div className="h-3.5 w-24 bg-slate-800 rounded" />
          <div className="h-7 w-16 bg-slate-800 rounded" />
          <div className="h-3 w-32 bg-slate-800/70 rounded" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="devflow-card p-4 animate-pulse flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-1/3 bg-slate-800 rounded" />
            <div className="h-3 w-2/3 bg-slate-800/70 rounded" />
          </div>
          <div className="h-6 w-20 bg-slate-800 rounded-full" />
        </div>
      ))}
    </div>
  );
}
