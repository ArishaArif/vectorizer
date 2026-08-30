"""Orchestrates a trace: parameter handling, concurrency, caching, stats."""

from __future__ import annotations

import asyncio
import time
import weakref
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from typing import Any

from ..config import settings
from ..engines import params as param_schema
from ..engines.base import TraceError
from ..engines.potrace_engine import PotraceEngine
from ..engines.vtracer_engine import VTracerEngine
from ..models import TraceStats
from . import jobs
from .jobs import Job
from .optimize import describe, optimize

ENGINES = {
    VTracerEngine.name: VTracerEngine(),
    PotraceEngine.name: PotraceEngine(),
}

# Tracing is CPU-bound: VTracer's Rust core and the potrace subprocess both run
# outside the GIL, so threads give real parallelism. The semaphore keeps a burst
# of slider drags queued instead of thrashing every core at once.
#
# Both are created lazily and rebuilt after `shutdown()`, so the application can
# go through more than one lifespan in a single process. The semaphore is bound
# to the running loop, so it is tracked per loop rather than created at import.
_executor: ThreadPoolExecutor | None = None
_gates: "weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Semaphore]" = (
    weakref.WeakKeyDictionary()
)


def _pool() -> ThreadPoolExecutor:
    global _executor
    if _executor is None:
        _executor = ThreadPoolExecutor(
            max_workers=settings.max_concurrent_traces, thread_name_prefix="trace"
        )
    return _executor


def _gate() -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    gate = _gates.get(loop)
    if gate is None:
        gate = asyncio.Semaphore(settings.max_concurrent_traces)
        _gates[loop] = gate
    return gate


@dataclass(frozen=True)
class TraceOutcome:
    svg: str
    params: dict[str, Any]
    stats: TraceStats
    cached: bool


def shutdown() -> None:
    """Release the worker pool; a later trace transparently builds a new one."""
    global _executor
    pool, _executor = _executor, None
    if pool is not None:
        pool.shutdown(wait=False, cancel_futures=True)


async def run(job: Job, engine_name: str, raw_params: dict[str, Any] | None,
              preview: bool) -> TraceOutcome:
    """Trace a job, either its downscaled preview or the full-resolution source."""
    if engine_name not in ENGINES:
        raise TraceError(f"Unknown engine: {engine_name}")

    # Normalize once; this is what we cache on and echo back to the client.
    params = param_schema.normalize(engine_name, raw_params)
    target = "preview" if preview else "source"
    key = jobs.cache_key(engine_name, params, target)

    started = time.perf_counter()
    image_path = job.preview_path if preview else job.source_path
    if not image_path.is_file():
        raise TraceError("The uploaded image is no longer available.")

    cached = jobs.cache_read(job, key)
    if cached is not None:
        paths, colors = describe(cached)
        size = len(cached.encode("utf-8"))
        return TraceOutcome(
            svg=cached,
            params=params,
            stats=TraceStats(
                paths=paths, colors=colors, bytes_raw=size, bytes_optimized=size,
                duration_ms=int((time.perf_counter() - started) * 1000),
                traced_width=0, traced_height=0,
            ),
            cached=True,
        )

    # The user tunes against full-resolution intent, so pixel-denominated
    # settings are scaled down to match when we trace the smaller preview.
    effective = (
        param_schema.scale_for_ratio(engine_name, params, job.preview_ratio)
        if preview
        else params
    )

    engine = ENGINES[engine_name]
    loop = asyncio.get_running_loop()
    async with _gate():
        result = await loop.run_in_executor(
            _pool(), engine.trace, image_path, effective
        )

    svg, raw_bytes, optimized_bytes = optimize(result.svg)
    jobs.cache_write(job, key, svg)
    paths, colors = describe(svg)

    return TraceOutcome(
        svg=svg,
        params=params,
        stats=TraceStats(
            paths=paths,
            colors=colors,
            bytes_raw=raw_bytes,
            bytes_optimized=optimized_bytes,
            duration_ms=int((time.perf_counter() - started) * 1000),
            traced_width=result.width,
            traced_height=result.height,
        ),
        cached=False,
    )
