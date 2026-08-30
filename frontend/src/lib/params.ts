import type { EngineSpec, ParamValues } from "./types";

export function defaultsFor(engine: EngineSpec): ParamValues {
  return Object.fromEntries(engine.params.map((spec) => [spec.key, spec.default]));
}

/** Merge preset values over defaults, dropping keys the engine does not accept. */
export function mergeParams(engine: EngineSpec, overrides: ParamValues): ParamValues {
  const base = defaultsFor(engine);
  for (const [key, value] of Object.entries(overrides)) {
    if (key in base) base[key] = value;
  }
  return base;
}

export function matchesPreset(current: ParamValues, preset: ParamValues): boolean {
  return Object.entries(preset).every(([key, value]) => current[key] === value);
}
