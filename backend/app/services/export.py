"""Render an SVG into the downloadable output formats."""

from __future__ import annotations

import cairosvg

MEDIA_TYPES = {
    "svg": "image/svg+xml",
    "pdf": "application/pdf",
    "eps": "application/postscript",
}


class ExportError(RuntimeError):
    """The SVG could not be converted into the requested format."""


def render(svg: str, fmt: str) -> bytes:
    if fmt == "svg":
        return svg.encode("utf-8")

    writer = {"pdf": cairosvg.svg2pdf, "eps": cairosvg.svg2eps}.get(fmt)
    if writer is None:
        raise ExportError(f"Unsupported export format: {fmt}")

    try:
        return writer(bytestring=svg.encode("utf-8"))
    except Exception as exc:
        raise ExportError(f"Could not produce {fmt.upper()}: {exc}") from exc
