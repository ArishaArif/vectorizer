"""FastAPI application: JSON API plus the built single-page frontend."""

from __future__ import annotations
from .api.auth_routes import router as auth_router

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .api.routes import router
from .config import settings
from .services import jobs, tracing

log = logging.getLogger("vectorizer")


async def _cleanup_loop() -> None:
    """Periodically drop job directories that have outlived their TTL."""
    while True:
        try:
            await asyncio.sleep(settings.cleanup_interval_seconds)
            removed = await asyncio.to_thread(jobs.sweep)
            if removed:
                log.info("Removed %d expired job(s)", removed)
        except asyncio.CancelledError:
            raise
        except Exception:  # a sweep failure must not kill the loop
            log.exception("Job cleanup failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.jobs_dir.mkdir(parents=True, exist_ok=True)
    jobs.sweep()  # clear anything left over from a previous run
    task = asyncio.create_task(_cleanup_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
        tracing.shutdown()


app = FastAPI(
    title="Vectorizer",
    description="Convert bitmap images into scalable vector graphics.",
    version="0.1.0",
    lifespan=lifespan,
)

if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

app.include_router(router)
app.include_router(auth_router)


def _mount_frontend(application: FastAPI) -> None:
    """Serve the built SPA, falling back to index.html for client-side routes."""
    static_dir = settings.static_dir or Path(__file__).parent / "static"
    index = static_dir / "index.html"
    if not index.is_file():
        log.warning("No built frontend at %s; serving API only", static_dir)
        return

    assets = static_dir / "assets"
    if assets.is_dir():
        application.mount("/assets", StaticFiles(directory=assets), name="assets")

    @application.get("/{path:path}", include_in_schema=False)
    async def spa(path: str) -> FileResponse:
        candidate = (static_dir / path).resolve()
        if path and candidate.is_file() and candidate.is_relative_to(static_dir.resolve()):
            return FileResponse(candidate)
        if path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(index)


_mount_frontend(app)
