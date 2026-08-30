"""SVG optimization via scour, plus the stats the UI reports."""

from __future__ import annotations

from scour import scour

from ..engines.base import count_colors, count_paths

# scour's own option object, tuned to be lossless for our output: we strip
# metadata and shorten numbers but never merge or reorder paths, because that
# would change how stacked colour layers composite.
_OPTIONS = scour.parse_args(
    [
        "--enable-id-stripping",
        "--enable-comment-stripping",
        "--remove-metadata",
        "--strip-xml-prolog",
        "--no-line-breaks",
        "--set-precision=5",
        "--indent=none",
    ]
)


def optimize(svg: str) -> tuple[str, int, int]:
    """Return (optimized_svg, bytes_before, bytes_after).

    Optimization is best-effort: if scour cannot parse a result we keep the
    original rather than failing a conversion the user already waited for.
    """
    before = len(svg.encode("utf-8"))
    try:
        cleaned = scour.scourString(svg, _OPTIONS)
    except Exception:
        return svg, before, before
    if not cleaned or "<svg" not in cleaned:
        return svg, before, before
    return cleaned, before, len(cleaned.encode("utf-8"))


def describe(svg: str) -> tuple[int, int]:
    """Return (path count, distinct fill colours)."""
    return count_paths(svg), count_colors(svg)
