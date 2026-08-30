"""Common contract and helpers shared by the tracing engines."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

_PATH_RE = re.compile(r"<path\b", re.IGNORECASE)
_FILL_RE = re.compile(r'fill\s*=\s*"([^"]*)"', re.IGNORECASE)


class TraceError(RuntimeError):
    """Raised when an engine cannot produce a vector result."""


@dataclass(frozen=True)
class TraceResult:
    svg: str
    width: int
    height: int


class Engine(Protocol):
    name: str

    def trace(self, image_path: Path, params: dict[str, Any]) -> TraceResult:
        """Vectorize `image_path` using already-normalized `params`."""
        ...


def count_paths(svg: str) -> int:
    return len(_PATH_RE.findall(svg))


def count_colors(svg: str) -> int:
    fills = {m.lower() for m in _FILL_RE.findall(svg)}
    fills.discard("none")
    return len(fills)
