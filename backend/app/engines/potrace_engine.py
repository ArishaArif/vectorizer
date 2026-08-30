"""Potrace-backed engine.

Potrace only traces bilevel bitmaps, so colour support is built here: the image
is quantized to a palette, each palette entry becomes a 1-bit mask, and every
mask is traced separately. Potrace wraps its paths in a single ``<g>`` carrying
the coordinate flip, so stacking layers is a matter of re-emitting each group
with its own fill, largest area first.
"""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image

from ..config import settings
from .base import TraceError, TraceResult

POTRACE_BIN = "potrace"

_GROUP_RE = re.compile(r"<g\b[^>]*>(.*?)</g>", re.DOTALL | re.IGNORECASE)
_TRANSFORM_RE = re.compile(r'transform\s*=\s*"([^"]*)"', re.IGNORECASE)


def potrace_available() -> bool:
    return shutil.which(POTRACE_BIN) is not None


def _run_potrace(pbm: bytes, params: dict[str, Any]) -> str:
    argv = [
        POTRACE_BIN,
        "--svg",
        "--output", "-",
        "--turdsize", str(int(params["turdsize"])),
        "--alphamax", f"{float(params['alphamax']):.4f}",
        "--opttolerance", f"{float(params['opttolerance']):.4f}",
        "--turnpolicy", str(params["turnpolicy"]),
        "-",
    ]
    try:
        proc = subprocess.run(
            argv, input=pbm, capture_output=True,
            timeout=settings.trace_timeout_seconds,
        )
    except FileNotFoundError as exc:
        raise TraceError("The potrace binary is not installed") from exc
    except subprocess.TimeoutExpired as exc:
        raise TraceError("Potrace timed out") from exc

    if proc.returncode != 0:
        detail = proc.stderr.decode("utf-8", "replace").strip() or "unknown error"
        raise TraceError(f"Potrace failed: {detail}")
    return proc.stdout.decode("utf-8", "replace")


def _layers(image: Image.Image, colors: int) -> list[tuple[str, Image.Image, int]]:
    """Split into (hex colour, 1-bit mask, pixel count), largest area first."""
    quantized = image.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
    palette = quantized.getpalette() or []
    counts = quantized.getcolors(maxcolors=256) or []

    out: list[tuple[str, Image.Image, int]] = []
    for count, index in sorted(counts, key=lambda c: c[0], reverse=True):
        r, g, b = palette[index * 3: index * 3 + 3] or (0, 0, 0)
        # Potrace traces black-on-white, so this entry's pixels become black.
        lut = [0 if value == index else 255 for value in range(256)]
        mask = quantized.point(lut, mode="L").convert("1", dither=Image.Dither.NONE)
        out.append((f"#{r:02x}{g:02x}{b:02x}", mask, count))
    return out


def _to_pbm(mask: Image.Image) -> bytes:
    from io import BytesIO

    buffer = BytesIO()
    mask.save(buffer, format="PPM")  # Pillow writes P4 (PBM) for mode "1"
    return buffer.getvalue()


class PotraceEngine:
    name = "potrace"

    def trace(self, image_path: Path, params: dict[str, Any]) -> TraceResult:
        with Image.open(image_path) as opened:
            image = opened.convert("RGBA")
            width, height = image.size
            # Potrace has no notion of transparency; composite onto white.
            flat = Image.new("RGB", image.size, (255, 255, 255))
            flat.paste(image, mask=image.split()[3])

        if params.get("invert"):
            from PIL import ImageOps

            flat = ImageOps.invert(flat)

        groups: list[str] = []
        transform = ""
        for color, mask, _count in _layers(flat, int(params["colors"])):
            svg = _run_potrace(_to_pbm(mask), params)
            match = _GROUP_RE.search(svg)
            if match is None or not match.group(1).strip():
                continue  # this colour produced no shapes worth keeping
            if not transform:
                found = _TRANSFORM_RE.search(match.group(0))
                transform = found.group(1) if found else ""
            groups.append(
                f'<g transform="{transform}" fill="{color}" stroke="none">'
                f"{match.group(1).strip()}</g>"
            )

        if not groups:
            raise TraceError("Potrace produced no shapes; try lowering Despeckle")

        body = "\n".join(groups)
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" '
            f'height="{height}" viewBox="0 0 {width} {height}">\n{body}\n</svg>'
        )
        return TraceResult(svg=svg, width=width, height=height)
