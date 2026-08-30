import { formatBytes, formatCount, formatDuration, savings } from "../lib/format";
import type { TraceStats } from "../lib/types";

export function StatsBar({ stats }: { stats: TraceStats | null }) {
  if (!stats) {
    return (
      <div className="grid grid-cols-3 gap-3 text-center text-xs text-slate-600">
        {["Paths", "Colours", "Size"].map((label) => (
          <div key={label} className="rounded-lg bg-slate-900/60 px-2 py-3">
            <div className="font-mono text-base text-slate-700">—</div>
            <div className="mt-0.5">{label}</div>
          </div>
        ))}
      </div>
    );
  }

  const saved = savings(stats.bytes_raw, stats.bytes_optimized);
  const cells = [
    { label: "Paths", value: formatCount(stats.paths) },
    { label: "Colours", value: formatCount(stats.colors) },
    { label: "Size", value: formatBytes(stats.bytes_optimized) },
  ];

  return (
    <div>
      <div className="grid grid-cols-3 gap-3 text-center">
        {cells.map((cell) => (
          <div key={cell.label} className="rounded-lg bg-slate-900/60 px-2 py-3">
            <div className="font-mono text-base text-slate-100 tabular-nums">{cell.value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{cell.label}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">
        Traced in {formatDuration(stats.duration_ms)}
        {saved !== null && <> · {saved}% smaller after optimizing</>}
      </p>
    </div>
  );
}
