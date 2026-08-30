"""VTracer-backed engine: full-colour tracing via the Rust bindings."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import vtracer
from PIL import Image

from .base import TraceError, TraceResult


class VTracerEngine:
    name = "vtracer"

    def trace(self, image_path: Path, params: dict[str, Any]) -> TraceResult:
        with Image.open(image_path) as im:
            width, height = im.size

        try:
            svg = vtracer.convert_raw_image_to_svg(
                image_path.read_bytes(),
                img_format="png",
                colormode=params["colormode"],
                hierarchical=params["hierarchical"],
                mode=params["mode"],
                filter_speckle=int(params["filter_speckle"]),
                color_precision=int(params["color_precision"]),
                layer_difference=int(params["layer_difference"]),
                corner_threshold=int(params["corner_threshold"]),
                length_threshold=float(params["length_threshold"]),
                splice_threshold=int(params["splice_threshold"]),
                path_precision=int(params["path_precision"]),
            )
        except Exception as exc:  # the Rust binding surfaces bare exceptions
            raise TraceError(f"VTracer failed: {exc}") from exc

        if not svg or "<svg" not in svg:
            raise TraceError("VTracer produced no vector output")
        return TraceResult(svg=svg, width=width, height=height)
