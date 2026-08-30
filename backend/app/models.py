"""Request and response schemas for the HTTP API."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

ExportFormat = Literal["svg", "pdf", "eps"]


class UploadResponse(BaseModel):
    job_id: str
    filename: str
    format: str
    width: int
    height: int
    preview_width: int
    preview_height: int
    preview_ratio: float


class TraceRequest(BaseModel):
    engine: str = "vtracer"
    params: dict[str, Any] = Field(default_factory=dict)


class ExportRequest(TraceRequest):
    format: ExportFormat = "svg"


class TraceStats(BaseModel):
    paths: int
    colors: int
    bytes_raw: int
    bytes_optimized: int
    duration_ms: int
    traced_width: int
    traced_height: int


class PreviewResponse(BaseModel):
    svg: str
    engine: str
    params: dict[str, Any]
    stats: TraceStats
    cached: bool = False


class ErrorResponse(BaseModel):
    detail: str
