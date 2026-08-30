import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  fetchConfig,
  requestExport,
  sourceUrl,
  uploadImage,
} from "./api/client";
import { CompareCanvas, type ViewMode } from "./components/CompareCanvas";
import { ControlPanel } from "./components/ControlPanel";
import { Dropzone } from "./components/Dropzone";
import { ExportBar } from "./components/ExportBar";
import { StatsBar } from "./components/StatsBar";
import { useDebouncedPreview } from "./hooks/useDebouncedPreview";
import { defaultsFor, mergeParams } from "./lib/params";
import type {
  AppConfig,
  ExportFormat,
  ParamValues,
  Preset,
  UploadResult,
} from "./lib/types";

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: "wipe", label: "Wipe" },
  { id: "split", label: "Side by side" },
  { id: "vector", label: "Vector only" },
];

export function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [engineId, setEngineId] = useState("vtracer");
  const [params, setParams] = useState<ParamValues>({});
  const [mode, setMode] = useState<ViewMode>("wipe");
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchConfig(controller.signal)
      .then((loaded) => {
        setConfig(loaded);
        const first = loaded.engines[0];
        if (first) {
          setEngineId(first.id);
          setParams(defaultsFor(first));
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setConfigError(
          error instanceof ApiError ? error.message : "Could not reach the server.",
        );
      });
    return () => controller.abort();
  }, []);

  const { result, tracing, error: traceError } = useDebouncedPreview(
    upload?.job_id ?? null,
    engineId,
    params,
  );

  // The traced SVG is shown through an <img>, which sandboxes it: no scripts and
  // no external references, unlike inlining the markup into the document.
  const vectorUrl = useMemo(() => {
    if (!result?.svg) return null;
    return URL.createObjectURL(new Blob([result.svg], { type: "image/svg+xml" }));
  }, [result?.svg]);

  const previousUrl = useRef<string | null>(null);
  useEffect(() => {
    const stale = previousUrl.current;
    previousUrl.current = vectorUrl;
    if (stale) URL.revokeObjectURL(stale);
  }, [vectorUrl]);
  useEffect(() => () => {
    if (previousUrl.current) URL.revokeObjectURL(previousUrl.current);
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setUploading(true);
    setUploadError(null);
    setExportError(null);
    try {
      setUpload(await uploadImage(file));
    } catch (error) {
      setUploadError(
        error instanceof ApiError ? error.message : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }, []);

  const engine = config?.engines.find((candidate) => candidate.id === engineId);

  const handleEngineChange = useCallback(
    (id: string) => {
      const next = config?.engines.find((candidate) => candidate.id === id);
      if (!next) return;
      setEngineId(id);
      setParams(defaultsFor(next));
    },
    [config],
  );

  const handlePreset = useCallback(
    (preset: Preset) => {
      const target = config?.engines.find((c) => c.id === preset.engine);
      if (!target) return;
      setEngineId(target.id);
      setParams(mergeParams(target, preset.params));
    },
    [config],
  );

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!upload) return;
      setExporting(format);
      setExportError(null);
      try {
        const { blob, filename } = await requestExport(
          upload.job_id,
          engineId,
          params,
          format,
        );
        const href = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = href;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(href);
      } catch (error) {
        setExportError(
          error instanceof ApiError ? error.message : "Export failed. Please try again.",
        );
      } finally {
        setExporting(null);
      }
    },
    [upload, engineId, params],
  );

  const reset = useCallback(() => {
    if (engine) setParams(defaultsFor(engine));
  }, [engine]);

  if (configError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <p className="rounded-lg bg-red-950/60 px-5 py-4 text-sm text-red-300 ring-1 ring-red-900">
          {configError}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-950">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-800 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 20c6-2 8-10 16-16" />
            <rect x="2" y="18" width="4" height="4" rx="1" fill="currentColor" stroke="none" />
            <rect x="18" y="2" width="4" height="4" rx="1" fill="currentColor" stroke="none" />
          </svg>
          <h1 className="text-base font-semibold tracking-tight text-slate-100">Vectorizer</h1>
          {upload && (
            <span className="ml-2 truncate text-sm text-slate-500">
              {upload.filename} · {upload.width}×{upload.height}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {upload && (
            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 text-xs">
              {VIEW_MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMode(option.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    mode === option.id
                      ? "bg-slate-700 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {upload && (
            <button
              type="button"
              onClick={() => {
                setUpload(null);
                setUploadError(null);
                setExportError(null);
              }}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              New image
            </button>
          )}
        </div>
      </header>

      {!config ? (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
          Loading…
        </div>
      ) : !upload ? (
        <main className="flex-1 overflow-auto">
          <Dropzone
            onFile={handleFile}
            busy={uploading}
            error={uploadError}
            maxBytes={config.limits.max_upload_bytes}
            acceptedTypes={config.limits.accepted_types}
          />
        </main>
      ) : (
        <main className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1">
            <CompareCanvas
              rasterUrl={sourceUrl(upload.job_id)}
              vectorUrl={vectorUrl}
              width={upload.width}
              height={upload.height}
              mode={mode}
              tracing={tracing}
            />
          </div>

          <aside className="flex w-[340px] shrink-0 flex-col border-l border-slate-800 bg-slate-950">
            {/* Settings scroll; the stats and download actions stay pinned so the
                primary action is never below the fold on a short window. */}
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
              {(traceError || exportError) && (
                <p role="alert" className="rounded-lg bg-red-950/60 px-3 py-2.5 text-sm text-red-300 ring-1 ring-red-900">
                  {traceError ?? exportError}
                </p>
              )}

              <ControlPanel
                engines={config.engines}
                presets={config.presets}
                engineId={engineId}
                params={params}
                onEngineChange={handleEngineChange}
                onParamChange={(key, value) =>
                  setParams((current) => ({ ...current, [key]: value }))
                }
                onPresetSelect={handlePreset}
                onReset={reset}
              />
            </div>

            <div className="flex shrink-0 flex-col gap-4 border-t border-slate-800 bg-slate-900/40 p-5">
              <StatsBar stats={result?.stats ?? null} />
              <ExportBar
                onExport={handleExport}
                pending={exporting}
                disabled={!result}
              />
            </div>
          </aside>
        </main>
      )}
    </div>
  );
}
