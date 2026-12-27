"""HTTP API."""

from __future__ import annotations

import re

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
)

from ..config import settings
from ..db_models import User
from ..engines import params as param_schema
from ..engines.base import TraceError
from ..engines.potrace_engine import potrace_available
from ..models import (
    ExportRequest,
    PreviewResponse,
    TraceRequest,
    UploadResponse,
)
from ..services import images, jobs, tracing
from ..services.export import ExportError, MEDIA_TYPES, render
from .auth_routes import get_current_user

router = APIRouter(prefix="/api")

_SAFE_STEM = re.compile(r"[^A-Za-z0-9._-]+")


def _load(job_id: str, user: User) -> jobs.Job:
    try:
        job = jobs.get(job_id)
    except jobs.JobNotFound:
        raise HTTPException(
            status_code=404,
            detail="This upload has expired. Please upload the image again.",
        ) from None

    if job.meta.get("owner_id") != user.id:
        raise HTTPException(
            status_code=404,
            detail="Upload not found.",
        )

    return job


def _safe_stem(filename: str) -> str:
    stem = _SAFE_STEM.sub("-", filename.rsplit(".", 1)[0]).strip("-")
    return stem[:60] or "vectorized"


@router.get("/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "engines": {
            "vtracer": True,
            "potrace": potrace_available(),
        },
    }


@router.get("/config")
async def config() -> dict[str, object]:
    """Engine and preset definitions plus upload limits, for the UI to render."""
    return {
        **param_schema.schema(),
        "limits": {
            "max_upload_bytes": settings.max_upload_bytes,
            "max_dimension": settings.max_dimension,
            "accepted_types": sorted(set(images.ACCEPTED_FORMATS.values())),
        },
    }


@router.post("/uploads", response_model=UploadResponse)
async def upload(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
) -> UploadResponse:
    raw = await file.read()

    try:
        normalized = images.normalize_upload(raw)
    except images.InvalidImage as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    preview, ratio = images.downscale(
        normalized.image,
        settings.preview_max_edge,
    )

    job = jobs.create(
        {
            "filename": file.filename or "image",
            "format": normalized.source_format,
            "width": normalized.width,
            "height": normalized.height,
            "preview_width": preview.width,
            "preview_height": preview.height,
            "preview_ratio": ratio,
            "owner_id": user.id,
        }
    )

    images.save_png(normalized.image, job.source_path)
    images.save_png(preview, job.preview_path)

    normalized.image.close()
    preview.close()

    return UploadResponse(
        job_id=job.id,
        filename=job.meta["filename"],
        format=normalized.source_format,
        width=normalized.width,
        height=normalized.height,
        preview_width=job.meta["preview_width"],
        preview_height=job.meta["preview_height"],
        preview_ratio=ratio,
    )


@router.get("/jobs/{job_id}/source")
async def source(
    job_id: str,
    preview: bool = Query(False),
    user: User = Depends(get_current_user),
) -> Response:
    job = _load(job_id, user)
    path = job.preview_path if preview else job.source_path

    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Image no longer available.",
        )

    return Response(
        content=path.read_bytes(),
        media_type="image/png",
        headers={"Cache-Control": "private, max-age=3600"},
    )


@router.post(
    "/jobs/{job_id}/preview",
    response_model=PreviewResponse,
)
async def preview(
    job_id: str,
    request: TraceRequest,
    user: User = Depends(get_current_user),
) -> PreviewResponse:
    job = _load(job_id, user)

    try:
        outcome = await tracing.run(
            job,
            request.engine,
            request.params,
            preview=True,
        )
    except TraceError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    return PreviewResponse(
        svg=outcome.svg,
        engine=request.engine,
        params=outcome.params,
        stats=outcome.stats,
        cached=outcome.cached,
    )


@router.post("/jobs/{job_id}/export")
async def export(
    job_id: str,
    request: ExportRequest,
    user: User = Depends(get_current_user),
) -> Response:
    job = _load(job_id, user)

    try:
        outcome = await tracing.run(
            job,
            request.engine,
            request.params,
            preview=False,
        )
        payload = render(outcome.svg, request.format)

    except TraceError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    except ExportError as exc:
        raise HTTPException(
            status_code=500,
            detail=str(exc),
        ) from exc

    name = (
        f"{_safe_stem(job.meta.get('filename', 'image'))}."
        f"{request.format}"
    )

    return Response(
        content=payload,
        media_type=MEDIA_TYPES[request.format],
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "X-Trace-Paths": str(outcome.stats.paths),
            "X-Trace-Colors": str(outcome.stats.colors),
            "X-Trace-Duration-Ms": str(outcome.stats.duration_ms),
        },
    )