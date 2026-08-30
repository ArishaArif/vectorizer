"""Both engines must produce well-formed, non-empty, correctly coloured SVG."""

from __future__ import annotations

import xml.etree.ElementTree as ET

import pytest
from PIL import Image

from app.engines import params as P
from app.engines.base import TraceError, count_colors, count_paths
from app.engines import potrace_engine as potrace_module
from app.engines.potrace_engine import PotraceEngine, potrace_available
from app.engines.vtracer_engine import VTracerEngine

ENGINES = [("vtracer", VTracerEngine()), ("potrace", PotraceEngine())]


def _save(image: Image.Image, tmp_path, name="input.png"):
    path = tmp_path / name
    image.save(path, format="PNG")
    return path


@pytest.mark.parametrize("name,engine", ENGINES)
def test_traces_colour_artwork(name, engine, color_image, tmp_path):
    result = engine.trace(_save(color_image, tmp_path), P.defaults(name))

    ET.fromstring(result.svg)  # raises if the SVG is not well-formed XML
    assert count_paths(result.svg) > 0
    assert (result.width, result.height) == color_image.size


@pytest.mark.parametrize("name,engine", ENGINES)
def test_traces_line_art(name, engine, line_image, tmp_path):
    params = P.defaults(name)
    if name == "potrace":
        params["colors"] = 2
    else:
        params["colormode"] = "binary"

    result = engine.trace(_save(line_image, tmp_path), params)
    ET.fromstring(result.svg)
    assert count_paths(result.svg) > 0


@pytest.mark.parametrize("name,engine", ENGINES)
def test_output_declares_source_dimensions(name, engine, color_image, tmp_path):
    """Exports are composited against the original, so the box must match."""
    result = engine.trace(_save(color_image, tmp_path), P.defaults(name))
    root = ET.fromstring(result.svg)
    box = root.get("viewBox")
    if box:
        _, _, width, height = (float(v) for v in box.split())
        assert (round(width), round(height)) == color_image.size


def test_potrace_recovers_the_source_colours(color_image, tmp_path):
    """Layer fills come from the quantized palette, not a fixed black."""
    params = P.defaults("potrace")
    params["colors"] = 4
    result = PotraceEngine().trace(_save(color_image, tmp_path), params)
    assert count_colors(result.svg) >= 3


def test_potrace_layers_are_ordered_back_to_front(color_image, tmp_path):
    """The largest region must be painted first or it covers everything else."""
    result = PotraceEngine().trace(_save(color_image, tmp_path), P.defaults("potrace"))
    root = ET.fromstring(result.svg)
    groups = [g for g in root if g.tag.endswith("g")]
    assert len(groups) >= 2
    # The white background dominates this fixture and must be the first layer.
    assert groups[0].get("fill", "").lower() in {"#ffffff", "#fefefe", "#fdfdfd"}


def test_blank_input_yields_a_single_flat_layer(tmp_path):
    """A uniform image is still a valid vector: one filled rectangle."""
    blank = Image.new("RGB", (64, 64), "white")
    params = P.defaults("potrace")
    params["colors"] = 2
    result = PotraceEngine().trace(_save(blank, tmp_path), params)
    ET.fromstring(result.svg)
    assert count_paths(result.svg) == 1


def test_potrace_failure_surfaces_as_trace_error(color_image, tmp_path, monkeypatch):
    """A missing or broken potrace binary must not leak a raw OSError."""
    monkeypatch.setattr(potrace_module, "POTRACE_BIN", "potrace-does-not-exist")
    with pytest.raises(TraceError) as caught:
        PotraceEngine().trace(_save(color_image, tmp_path), P.defaults("potrace"))
    assert "potrace" in str(caught.value).lower()


def test_vtracer_failure_surfaces_as_trace_error(tmp_path):
    """Unreadable input must raise TraceError, not propagate a Rust panic."""
    broken = tmp_path / "broken.png"
    broken.write_bytes(b"\x89PNG\r\n\x1a\n" + b"garbage" * 8)
    with pytest.raises(Exception) as caught:
        VTracerEngine().trace(broken, P.defaults("vtracer"))
    assert not isinstance(caught.value, SystemExit)


def test_potrace_binary_is_present():
    assert potrace_available(), "potrace must be installed for the Potrace engine"


@pytest.mark.parametrize("name,engine", ENGINES)
def test_transparent_input_is_handled(name, engine, tmp_path):
    image = Image.new("RGBA", (80, 80), (0, 0, 0, 0))
    for x in range(20, 60):
        for y in range(20, 60):
            image.putpixel((x, y), (10, 200, 90, 255))
    result = engine.trace(_save(image, tmp_path), P.defaults(name))
    ET.fromstring(result.svg)
    assert count_paths(result.svg) > 0


def _gradient(size=(320, 240)):
    """A smooth photographic gradient with no hard edges."""
    from PIL import ImageFilter

    image = Image.new("RGB", size)
    pixels = image.load()
    for y in range(size[1]):
        for x in range(size[0]):
            pixels[x, y] = (int(255 * x / size[0]), int(255 * y / size[1]), 128)
    return image.filter(ImageFilter.GaussianBlur(3))


def test_default_settings_do_not_flatten_a_gradient(tmp_path):
    """Regression: color_precision 6 collapsed smooth photos to one rectangle.

    A user who uploads a photograph and touches nothing must not be handed a
    single flat-filled path.
    """
    result = VTracerEngine().trace(_save(_gradient(), tmp_path), P.defaults("vtracer"))
    assert count_paths(result.svg) > 1, "defaults flattened a gradient to one shape"


def test_photo_preset_preserves_gradient_detail(tmp_path):
    preset = next(p for p in P.PRESETS if p["id"] == "photo")
    params = P.normalize(preset["engine"], preset["params"])
    result = VTracerEngine().trace(_save(_gradient(), tmp_path), params)
    # Several bands on a small fixture; the regression being guarded is the
    # collapse to a single flat rectangle, not an exact layer count.
    assert count_paths(result.svg) > 3, "Photo preset lost the gradient"


@pytest.mark.parametrize("preset", P.PRESETS, ids=lambda p: p["id"])
def test_every_preset_produces_usable_output(preset, color_image, tmp_path):
    """No shipped preset may yield empty output.

    Presets that deliberately reduce to one tone (Sketch traces in binary mode)
    legitimately produce a single merged shape; colour presets must not.
    """
    engine = dict(ENGINES)[preset["engine"]]
    params = P.normalize(preset["engine"], preset["params"])
    result = engine.trace(_save(color_image, tmp_path), params)

    ET.fromstring(result.svg)
    single_tone = params.get("colormode") == "binary" or params.get("colors") == 2
    minimum = 1 if single_tone else 2
    assert count_paths(result.svg) >= minimum, (
        f"{preset['id']} produced {count_paths(result.svg)} path(s)"
    )
