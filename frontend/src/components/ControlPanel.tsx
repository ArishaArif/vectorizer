import { ParamControl } from "./ParamControl";
import { matchesPreset } from "../lib/params";
import type { EngineSpec, ParamValues, Preset } from "../lib/types";

interface Props {
  engines: EngineSpec[];
  presets: Preset[];
  engineId: string;
  params: ParamValues;
  onEngineChange: (id: string) => void;
  onParamChange: (key: string, value: string | number | boolean) => void;
  onPresetSelect: (preset: Preset) => void;
  onReset: () => void;
}

export function ControlPanel({
  engines,
  presets,
  engineId,
  params,
  onEngineChange,
  onParamChange,
  onPresetSelect,
  onReset,
}: Props) {
  const engine = engines.find((candidate) => candidate.id === engineId);
  if (!engine) return null;

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Preset
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const active =
              preset.engine === engineId && matchesPreset(params, preset.params);
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => onPresetSelect(preset)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Engine
        </h2>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-800/70 p-1">
          {engines.map((candidate) => (
            <button
              key={candidate.id}
              type="button"
              onClick={() => onEngineChange(candidate.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                candidate.id === engineId
                  ? "bg-slate-700 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {candidate.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">{engine.description}</p>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Settings
          </h2>
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
          >
            Reset
          </button>
        </div>
        <div className="flex flex-col gap-5">
          {engine.params.map((spec) => (
            <ParamControl
              key={spec.key}
              spec={spec}
              value={params[spec.key] ?? spec.default}
              onChange={(value) => onParamChange(spec.key, value)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
