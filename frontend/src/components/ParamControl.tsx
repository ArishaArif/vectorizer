import type { ParamSpec } from "../lib/types";

interface Props {
  spec: ParamSpec;
  value: string | number | boolean;
  onChange: (value: string | number | boolean) => void;
}

/** Renders one control from its backend-supplied spec. */
export function ParamControl({ spec, value, onChange }: Props) {
  if (spec.type === "enum") {
    return (
      <label className="block">
        <span className="text-sm font-medium text-slate-200">{spec.label}</span>
        <select
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
        >
          {spec.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {spec.help && <p className="mt-1 text-xs leading-relaxed text-slate-500">{spec.help}</p>}
      </label>
    );
  }

  if (spec.type === "bool") {
    return (
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-800 accent-emerald-500"
        />
        <span>
          <span className="text-sm font-medium text-slate-200">{spec.label}</span>
          {spec.help && <span className="block text-xs leading-relaxed text-slate-500">{spec.help}</span>}
        </span>
      </label>
    );
  }

  const numeric = Number(value);
  const decimals = spec.type === "float" ? 2 : 0;

  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-slate-200">{spec.label}</span>
        <span className="font-mono text-xs tabular-nums text-slate-400">
          {numeric.toFixed(decimals)}
        </span>
      </span>
      <input
        type="range"
        min={spec.min ?? 0}
        max={spec.max ?? 100}
        step={spec.step ?? 1}
        value={numeric}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 w-full accent-emerald-500"
      />
      {spec.help && <p className="mt-1 text-xs leading-relaxed text-slate-500">{spec.help}</p>}
    </label>
  );
}
