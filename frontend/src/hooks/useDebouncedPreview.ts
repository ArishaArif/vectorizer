import { useEffect, useRef, useState } from "react";
import { ApiError, requestPreview } from "../api/client";
import type { ParamValues, PreviewResult } from "../lib/types";

interface PreviewState {
  result: PreviewResult | null;
  tracing: boolean;
  error: string | null;
}

/**
 * Re-traces whenever the engine or parameters change.
 *
 * Each run supersedes the one before it: the in-flight request is aborted so a
 * slow trace from an earlier slider position can never overwrite a newer one.
 * The previous result stays on screen while the next is computed, which keeps
 * dragging a slider visually continuous instead of flashing empty.
 */
export function useDebouncedPreview(
  jobId: string | null,
  engine: string,
  params: ParamValues,
  delayMs = 300,
): PreviewState {
  const [state, setState] = useState<PreviewState>({
    result: null,
    tracing: false,
    error: null,
  });
  const controller = useRef<AbortController | null>(null);

  // Params is a fresh object on every render, so key the effect on its content.
  const signature = JSON.stringify({ jobId, engine, params });

  useEffect(() => {
    if (!jobId) {
      setState({ result: null, tracing: false, error: null });
      return;
    }

    setState((previous) => ({ ...previous, tracing: true, error: null }));
    const timer = window.setTimeout(() => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;

      requestPreview(jobId, engine, params, current.signal)
        .then((result) => {
          if (!current.signal.aborted) {
            setState({ result, tracing: false, error: null });
          }
        })
        .catch((error: unknown) => {
          if (current.signal.aborted) return;
          const message =
            error instanceof ApiError ? error.message : "Could not trace this image.";
          setState((previous) => ({ ...previous, tracing: false, error: message }));
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, delayMs]);

  useEffect(() => () => controller.current?.abort(), []);

  return state;
}
