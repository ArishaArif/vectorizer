"""SVG optimization and the export formats."""

from __future__ import annotations

import xml.etree.ElementTree as ET

import pytest

from app.services.export import ExportError, render
from app.services.optimize import describe, optimize

SAMPLE = (
    '<?xml version="1.0"?>\n'
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" '
    'viewBox="0 0 100 100">\n'
    "  <!-- a comment that carries no meaning -->\n"
    "  <metadata>generator noise</metadata>\n"
    '  <g fill="#ff0000"><path id="p1" d="M10.123456789 10.98765432 '
    'L90.5 10.5 L90.5 90.5 Z"/></g>\n'
    '  <g fill="#0000ff"><path d="M20 20 L40 20 L40 40 Z"/></g>\n'
    "</svg>\n"
)


def test_optimize_shrinks_output_and_keeps_it_valid():
    optimized, before, after = optimize(SAMPLE)
    assert after < before
    ET.fromstring(optimized)


def test_optimize_strips_comments_and_metadata():
    optimized, _, _ = optimize(SAMPLE)
    assert "a comment that carries no meaning" not in optimized
    assert "generator noise" not in optimized


def test_optimize_preserves_every_path_and_colour():
    """Layers composite by order and fill, so neither may be dropped."""
    optimized, _, _ = optimize(SAMPLE)
    assert describe(optimized)[0] == describe(SAMPLE)[0] == 2
    assert "#f00" in optimized or "#ff0000" in optimized
    assert "#00f" in optimized or "#0000ff" in optimized


def test_optimize_returns_input_unchanged_when_it_cannot_parse():
    broken = "<svg><path d='M0 0' ></svg"
    result, before, after = optimize(broken)
    assert result == broken
    assert before == after


def test_describe_counts_paths_and_fills():
    assert describe(SAMPLE) == (2, 2)


@pytest.mark.parametrize(
    "fmt,magic",
    [("svg", b"<svg"), ("pdf", b"%PDF-"), ("eps", b"%!PS-Adobe")],
)
def test_render_emits_the_right_container(fmt, magic):
    optimized, _, _ = optimize(SAMPLE)
    payload = render(optimized, fmt)
    assert payload.startswith(magic)
    assert len(payload) > 200


def test_render_rejects_unknown_formats():
    with pytest.raises(ExportError):
        render(SAMPLE, "dwg")


def test_render_reports_a_clear_error_for_unusable_svg():
    with pytest.raises(ExportError):
        render("this is not svg at all", "pdf")
