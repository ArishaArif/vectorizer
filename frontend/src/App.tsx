import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ApiError,
  fetchConfig,
  fetchSourceImage,
  requestExport,
  uploadImage,
} from "./api/client";

import {
  getCurrentUser,
  login,
  logout,
  register,
  type AuthUser,
} from "./api/auth";

import LandingPage from "./components/LandingPage";
import SignIn from "./components/SignIn";
import SignUp from "./components/SignUp";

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

type Screen = "landing" | "signin" | "signup" | "workspace";

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: "wipe", label: "Wipe" },
  { id: "split", label: "Side by side" },
  { id: "vector", label: "Vector only" },
];

export function App() {
  const [screen, setScreen] = useState<Screen>("landing");

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authNotice, setAuthNotice] = useState("");

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [sourceImageUrl, setSourceImageUrl] = useState<string | null>(null);

  const [engineId, setEngineId] = useState("vtracer");
  const [params, setParams] = useState<ParamValues>({});
  const [mode, setMode] = useState<ViewMode>("wipe");

  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Restore an existing authenticated session.
  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;

        if (currentUser) {
          setUser(currentUser);
          setScreen("workspace");
        }
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load vectorization configuration.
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
          error instanceof ApiError
            ? error.message
            : "Could not reach the server.",
        );
      });

    return () => controller.abort();
  }, []);

  // Authentication handlers.
  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      const response = await login(email, password);

      setUser(response.user);
      setAuthNotice("");
      setScreen("workspace");
    },
    [],
  );

  const handleSignUp = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await register(name, email, password);

      setAuthNotice(
        response.message || "Account created successfully. You can now sign in.",
      );

      setScreen("signin");
    },
    [],
  );

  const handleLogout = useCallback(() => {
    logout();

    setUser(null);
    setUpload(null);
    setSourceImageUrl(null);
    setUploadError(null);
    setExportError(null);
    setExporting(null);
    setAuthNotice("");

    setScreen("landing");
  }, []);

  const { result, tracing, error: traceError } = useDebouncedPreview(
    upload?.job_id ?? null,
    engineId,
    params,
  );

  // Display SVG through an image element for isolation.
  const vectorUrl = useMemo(() => {
    if (!result?.svg) return null;

    return URL.createObjectURL(
      new Blob([result.svg], { type: "image/svg+xml" }),
    );
  }, [result?.svg]);

  const previousUrl = useRef<string | null>(null);

  useEffect(() => {
    const stale = previousUrl.current;
    previousUrl.current = vectorUrl;

    if (stale) URL.revokeObjectURL(stale);
  }, [vectorUrl]);

  useEffect(
    () => () => {
      if (previousUrl.current) {
        URL.revokeObjectURL(previousUrl.current);
      }
    },
    [],
  );

  // Load the original image using the authenticated API.
  useEffect(() => {
    if (!upload?.job_id) {
      setSourceImageUrl(null);
      return;
    }

    const controller = new AbortController();
    let active = true;
    let objectUrl: string | null = null;

    fetchSourceImage(upload.job_id, false, controller.signal)
      .then((url) => {
        objectUrl = url;

        if (active) {
          setSourceImageUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;

        setUploadError(
          error instanceof ApiError
            ? error.message
            : "Could not load the original image.",
        );
      });

    return () => {
      active = false;
      controller.abort();

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [upload?.job_id]);

  // Image upload.
  const handleFile = useCallback(async (file: File) => {
    setUploading(true);
    setUploadError(null);
    setExportError(null);

    try {
      setUpload(await uploadImage(file));
    } catch (error) {
      setUploadError(
        error instanceof ApiError
          ? error.message
          : "Upload failed. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }, []);

  const engine = config?.engines.find(
    (candidate) => candidate.id === engineId,
  );

  // Engine selection.
  const handleEngineChange = useCallback(
    (id: string) => {
      const next = config?.engines.find(
        (candidate) => candidate.id === id,
      );

      if (!next) return;

      setEngineId(id);
      setParams(defaultsFor(next));
    },
    [config],
  );

  // Preset selection.
  const handlePreset = useCallback(
    (preset: Preset) => {
      const target = config?.engines.find(
        (candidate) => candidate.id === preset.engine,
      );

      if (!target) return;

      setEngineId(target.id);
      setParams(mergeParams(target, preset.params));
    },
    [config],
  );

  // Export.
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
          error instanceof ApiError
            ? error.message
            : "Export failed. Please try again.",
        );
      } finally {
        setExporting(null);
      }
    },
    [upload, engineId, params],
  );

  const reset = useCallback(() => {
    if (engine) {
      setParams(defaultsFor(engine));
    }
  }, [engine]);

  // Prevent unauthenticated access while restoring a session.
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B12] text-sm text-slate-400">
        Loading Vector AI...
      </div>
    );
  }

  // Landing page.
  if (screen === "landing") {
    return (
      <LandingPage
        onStart={() => {
          setAuthNotice("");
          setScreen("signup");
        }}
        onSignIn={() => {
          setAuthNotice("");
          setScreen("signin");
        }}
      />
    );
  }

  // Sign in.
  if (screen === "signin") {
    return (
      <>
        {authNotice && (
          <div
            role="status"
            className="fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border border-emerald-800 bg-emerald-950 px-4 py-3 text-center text-sm text-emerald-300 shadow-lg"
          >
            {authNotice}
          </div>
        )}

        <SignIn
          onBack={() => {
            setAuthNotice("");
            setScreen("landing");
          }}
          onSignUp={() => {
            setAuthNotice("");
            setScreen("signup");
          }}
          onContinue={handleSignIn}
        />
      </>
    );
  }

  // Sign up.
  if (screen === "signup") {
    return (
      <SignUp
        onBack={() => setScreen("landing")}
        onSignIn={() => setScreen("signin")}
        onContinue={handleSignUp}
      />
    );
  }

  // Workspace is only rendered for authenticated users.
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080B12] text-slate-400">
        Please sign in to continue.
      </div>
    );
  }

  if (configError) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 p-6">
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
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6 text-cyan-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 20c6-2 8-10 16-16"
            />
            <rect
              x="2"
              y="18"
              width="4"
              height="4"
              rx="1"
              fill="currentColor"
              stroke="none"
            />
            <rect
              x="18"
              y="2"
              width="4"
              height="4"
              rx="1"
              fill="currentColor"
              stroke="none"
            />
          </svg>

          <h1 className="text-base font-semibold tracking-tight text-slate-100">
            Vector AI
          </h1>

          {upload && (
            <span className="ml-2 truncate text-sm text-slate-500">
              {upload.filename} · {upload.width}×{upload.height}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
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
                setSourceImageUrl(null);
                setUploadError(null);
                setExportError(null);
              }}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              New image
            </button>
          )}

          <span className="hidden max-w-40 truncate text-xs text-slate-400 sm:block">
            {user.email}
          </span>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Sign out
          </button>
        </div>
      </header>

      {!config ? (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
          Loading...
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
              rasterUrl={sourceImageUrl ?? ""}
              vectorUrl={vectorUrl}
              width={upload.width}
              height={upload.height}
              mode={mode}
              tracing={tracing}
            />
          </div>

          <aside className="flex w-[340px] shrink-0 flex-col border-l border-slate-800 bg-slate-950">
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5">
              {(traceError || exportError || uploadError) && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-950/60 px-3 py-2.5 text-sm text-red-300 ring-1 ring-red-900"
                >
                  {traceError ?? exportError ?? uploadError}
                </p>
              )}

              <ControlPanel
                engines={config.engines}
                presets={config.presets}
                engineId={engineId}
                params={params}
                onEngineChange={handleEngineChange}
                onParamChange={(key, value) =>
                  setParams((current) => ({
                    ...current,
                    [key]: value,
                  }))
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