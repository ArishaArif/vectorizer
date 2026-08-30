export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
}

export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** Percentage saved by optimization, or null when there was nothing to save. */
export function savings(before: number, after: number): number | null {
  if (before <= 0 || after >= before) return null;
  return Math.round(((before - after) / before) * 100);
}
