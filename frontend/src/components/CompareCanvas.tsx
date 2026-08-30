import { useCallback, useEffect, useRef, useState } from "react";

export type ViewMode = "wipe" | "split" | "vector";

interface Props {
  rasterUrl: string;
  vectorUrl: string | null;
  width: number;
  height: number;
  mode: ViewMode;
  tracing: boolean;
}

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 16;

/**
 * Before/after viewer. The raster sits underneath and the traced SVG is layered
 * over it, clipped to the divider position in wipe mode. Zoom and pan apply to
 * both layers together so they stay registered pixel for pixel.
 */
export function CompareCanvas({
  rasterUrl,
  vectorUrl,
  width,
  height,
  mode,
  tracing,
}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [divider, setDivider] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [fitted, setFitted] = useState(false);

  const fit = useCallback(() => {
    const element = frame.current;
    if (!element || !width || !height) return;
    const padding = 48;
    const scale = Math.min(
      (element.clientWidth - padding) / width,
      (element.clientHeight - padding) / height,
      1,
    );
    setZoom(scale > 0 ? scale : 1);
    setOffset({ x: 0, y: 0 });
  }, [width, height]);

  // Fit once per image, then leave the user's zoom alone.
  useEffect(() => {
    setFitted(false);
  }, [rasterUrl]);

  useEffect(() => {
    if (fitted) return;
    fit();
    setFitted(true);
  }, [fit, fitted]);

  useEffect(() => {
    const onResize = () => fit();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fit]);

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault();
    const factor = Math.exp(-event.deltaY / 400);
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current * factor)));
  };

  const onPointerDownPan = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const base = { ...offset };
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      setOffset({
        x: base.x + (moveEvent.clientX - startX),
        y: base.y + (moveEvent.clientY - startY),
      });
    };
    const onUp = () => {
      element.releasePointerCapture(event.pointerId);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", onUp);
    };
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", onUp);
  };

  const onDividerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const element = frame.current;
    if (!element) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);

    const apply = (clientX: number) => {
      const bounds = element.getBoundingClientRect();
      const ratio = ((clientX - bounds.left) / bounds.width) * 100;
      setDivider(Math.min(100, Math.max(0, ratio)));
    };
    apply(event.clientX);

    const onMove = (moveEvent: PointerEvent) => apply(moveEvent.clientX);
    const onUp = () => {
      handle.releasePointerCapture(event.pointerId);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
  };

  const transform = `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`;
  const layerStyle: React.CSSProperties = {
    width,
    height,
    transform,
    transformOrigin: "center center",
  };

  if (mode === "split") {
    return (
      <div ref={frame} className="relative flex h-full w-full gap-px overflow-hidden bg-slate-950">
        {[
          { label: "Original", url: rasterUrl },
          { label: "Vector", url: vectorUrl },
        ].map((pane) => (
          <div key={pane.label} className="relative flex-1 overflow-hidden">
            <div className="checkerboard absolute inset-0 flex items-center justify-center">
              {pane.url && (
                <img
                  src={pane.url}
                  alt={pane.label}
                  draggable={false}
                  style={layerStyle}
                  className="max-w-none select-none object-contain"
                />
              )}
            </div>
            <span className="absolute left-3 top-3 rounded bg-slate-950/80 px-2 py-1 text-xs font-medium text-slate-300 ring-1 ring-white/10">
              {pane.label}
            </span>
          </div>
        ))}
        {tracing && <TracingBadge />}
      </div>
    );
  }

  return (
    <div
      ref={frame}
      onWheel={onWheel}
      onPointerDown={onPointerDownPan}
      className="checkerboard relative h-full w-full cursor-grab overflow-hidden active:cursor-grabbing"
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <img
          src={rasterUrl}
          alt="Original"
          draggable={false}
          style={layerStyle}
          className="max-w-none select-none"
        />
      </div>

      {vectorUrl && (
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={
            mode === "wipe"
              ? { clipPath: `inset(0 0 0 ${divider}%)` }
              : undefined
          }
        >
          <img
            src={vectorUrl}
            alt="Vectorized"
            draggable={false}
            style={layerStyle}
            className="max-w-none select-none"
          />
        </div>
      )}

      {mode === "wipe" && vectorUrl && (
        <div
          onPointerDown={onDividerDown}
          role="separator"
          aria-label="Comparison divider"
          aria-valuenow={Math.round(divider)}
          className="absolute inset-y-0 z-10 flex w-6 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
          style={{ left: `${divider}%` }}
        >
          <div className="h-full w-px bg-white/70 shadow-[0_0_8px_rgba(0,0,0,0.6)]" />
          <div className="absolute flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 shadow-lg">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
              <path d="M9.5 7 5 12l4.5 5V7Zm5 0v10l4.5-5-4.5-5Z" />
            </svg>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg bg-slate-950/80 p-1 text-xs text-slate-300 ring-1 ring-white/10">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z / 1.4))}
          className="h-7 w-7 rounded hover:bg-white/10"
          aria-label="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={fit}
          className="h-7 min-w-14 rounded px-2 tabular-nums hover:bg-white/10"
          title="Fit to window"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.4))}
          className="h-7 w-7 rounded hover:bg-white/10"
          aria-label="Zoom in"
        >
          +
        </button>
      </div>

      {tracing && <TracingBadge />}
    </div>
  );
}

function TracingBadge() {
  return (
    <div className="absolute right-3 top-3 flex items-center gap-2 rounded-full bg-slate-950/85 px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-white/10">
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
      Tracing…
    </div>
  );
}
