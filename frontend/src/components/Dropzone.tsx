import { useCallback, useEffect, useRef, useState } from "react";
import { formatBytes } from "../lib/format";

interface Props {
  onFile: (file: File) => void;
  maxBytes: number;
  acceptedTypes: string[];
  busy: boolean;
  error: string | null;
}

export function Dropzone({ onFile, maxBytes, acceptedTypes, busy, error }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const accept = acceptedTypes.join(",");

  const handle = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      // Catch the two obvious problems here so an oversized file never leaves
      // the browser; the backend re-validates everything regardless.
      if (file.size > maxBytes) {
        setLocalError(`"${file.name}" is ${formatBytes(file.size)} — the limit is ${formatBytes(maxBytes)}.`);
        return;
      }
      if (acceptedTypes.length && !acceptedTypes.includes(file.type)) {
        setLocalError(`${file.type || "That file type"} is not supported.`);
        return;
      }
      setLocalError(null);
      onFile(file);
    },
    [acceptedTypes, maxBytes, onFile],
  );

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? [])[0];
      if (file) handle(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handle]);

  const message = error ?? localError;

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="w-full max-w-xl">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handle(event.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-dashed px-8 py-16 transition ${
            dragging
              ? "border-emerald-400 bg-emerald-400/5"
              : "border-slate-700 bg-slate-900/50 hover:border-slate-500 hover:bg-slate-900"
          } ${busy ? "cursor-wait opacity-60" : "cursor-pointer"}`}
        >
          <svg viewBox="0 0 24 24" className="h-12 w-12 text-slate-500" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
          <div className="text-center">
            <p className="text-base font-medium text-slate-100">
              {busy ? "Uploading…" : "Drop an image here"}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              or click to browse — you can also paste from the clipboard
            </p>
          </div>
          <p className="text-xs text-slate-500">
            PNG, JPEG, WEBP, BMP, GIF or TIFF · up to {formatBytes(maxBytes)}
          </p>
        </button>

        {message && (
          <p role="alert" className="mt-4 rounded-lg bg-red-950/60 px-4 py-3 text-sm text-red-300 ring-1 ring-red-900">
            {message}
          </p>
        )}

        <input
          ref={input}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(event) => {
            handle(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
