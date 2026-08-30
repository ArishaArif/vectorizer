export type ParamType = "int" | "float" | "enum" | "bool";

export interface ParamOption {
  value: string;
  label: string;
}

/** Mirrors `ParamSpec` in backend/app/engines/params.py, fetched at runtime. */
export interface ParamSpec {
  key: string;
  label: string;
  type: ParamType;
  default: string | number | boolean;
  help: string;
  min: number | null;
  max: number | null;
  step: number | null;
  options: ParamOption[];
  scaling: "area" | "length" | null;
}

export interface EngineSpec {
  id: string;
  label: string;
  description: string;
  params: ParamSpec[];
}

export type ParamValues = Record<string, string | number | boolean>;

export interface Preset {
  id: string;
  label: string;
  description: string;
  engine: string;
  params: ParamValues;
}

export interface AppConfig {
  engines: EngineSpec[];
  presets: Preset[];
  limits: {
    max_upload_bytes: number;
    max_dimension: number;
    accepted_types: string[];
  };
}

export interface UploadResult {
  job_id: string;
  filename: string;
  format: string;
  width: number;
  height: number;
  preview_width: number;
  preview_height: number;
  preview_ratio: number;
}

export interface TraceStats {
  paths: number;
  colors: number;
  bytes_raw: number;
  bytes_optimized: number;
  duration_ms: number;
  traced_width: number;
  traced_height: number;
}

export interface PreviewResult {
  svg: string;
  engine: string;
  params: ParamValues;
  stats: TraceStats;
  cached: boolean;
}

export type ExportFormat = "svg" | "pdf" | "eps";
