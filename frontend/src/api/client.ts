
import type {
  AppConfig,
  ExportFormat,
  ParamValues,
  PreviewResult,
  UploadResult,
} from "../lib/types";

/** Error carrying the backend's human-readable `detail` message. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const TOKEN_KEY = "vector_ai_token";

/** Attach the current user's authentication token to protected requests. */
function authHeaders(
  headers: Record<string, string> = {},
): Record<string, string> {
  const token = sessionStorage.getItem(TOKEN_KEY);

  return {
    ...headers,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function failure(response: Response): Promise<never> {
  let detail = `Request failed (${response.status})`;

  try {
    const body = await response.json();
    if (typeof body?.detail === "string") detail = body.detail;
  } catch {
    // A non-JSON error body is not worth surfacing verbatim.
  }

  throw new ApiError(detail, response.status);
}

export async function fetchConfig(signal?: AbortSignal): Promise<AppConfig> {
  const response = await fetch("/api/config", { signal });

  if (!response.ok) return failure(response);

  return response.json();
}

export async function uploadImage(
  file: File,
  signal?: AbortSignal,
): Promise<UploadResult> {
  const body = new FormData();
  body.append("file", file);

  const response = await fetch("/api/uploads", {
    method: "POST",
    headers: authHeaders(),
    body,
    signal,
  });

  if (!response.ok) return failure(response);

  return response.json();
}

export async function requestPreview(
  jobId: string,
  engine: string,
  params: ParamValues,
  signal?: AbortSignal,
): Promise<PreviewResult> {
  const response = await fetch(`/api/jobs/${jobId}/preview`, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ engine, params }),
    signal,
  });

  if (!response.ok) return failure(response);

  return response.json();
}

export async function requestExport(
  jobId: string,
  engine: string,
  params: ParamValues,
  format: ExportFormat,
  signal?: AbortSignal,
): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(`/api/jobs/${jobId}/export`, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ engine, params, format }),
    signal,
  });

  if (!response.ok) return failure(response);

  const disposition = response.headers.get("content-disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);

  return {
    blob: await response.blob(),
    filename: match?.[1] ?? `vectorized.${format}`,
  };
}

/** Fetch the original image with authentication and return a browser-safe URL. */
export async function fetchSourceImage(
  jobId: string,
  preview = false,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch(
    `/api/jobs/${jobId}/source${preview ? "?preview=true" : ""}`,
    {
      headers: authHeaders(),
      signal,
    },
  );

  if (!response.ok) return failure(response);

  const blob = await response.blob();

  return URL.createObjectURL(blob);
}
