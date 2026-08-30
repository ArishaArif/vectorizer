import type { ExportFormat } from "../lib/types";

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: "svg", label: "SVG", hint: "Scalable vector for web and design tools" },
  { id: "pdf", label: "PDF", hint: "Vector PDF for documents and print" },
  { id: "eps", label: "EPS", hint: "PostScript for legacy print workflows" },
];

interface Props {
  onExport: (format: ExportFormat) => void;
  pending: ExportFormat | null;
  disabled: boolean;
}

export function ExportBar({ onExport, pending, disabled }: Props) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Download
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {FORMATS.map((format) => (
          <button
            key={format.id}
            type="button"
            title={format.hint}
            disabled={disabled || pending !== null}
            onClick={() => onExport(format.id)}
            className="rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            {pending === format.id ? "…" : format.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        Exports re-trace the image at full resolution, so they can take a few seconds.
      </p>
    </div>
  );
}
