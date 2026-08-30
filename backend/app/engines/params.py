"""Parameter schemas, clamping and presets for both tracing engines.

This module is the single source of truth: the frontend fetches these specs from
``GET /api/config`` and renders its controls from them, so there is no parallel
TypeScript copy to drift out of sync.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

# How a parameter behaves when the same settings are applied to a downscaled
# preview instead of the full-resolution source:
#   "area"   - measured in square pixels (speckle filters); scale by ratio**2
#   "length" - measured in pixels;                          scale by ratio
#   None     - resolution independent (angles, colour counts, tolerances)
Scaling = Literal["area", "length"] | None


@dataclass(frozen=True)
class ParamSpec:
    key: str
    label: str
    type: Literal["int", "float", "enum", "bool"]
    default: Any
    help: str = ""
    min: float | None = None
    max: float | None = None
    step: float | None = None
    options: list[dict[str, str]] = field(default_factory=list)
    scaling: Scaling = None

    def clamp(self, value: Any) -> Any:
        """Coerce an untrusted value into this spec's domain."""
        if self.type == "bool":
            return bool(value)
        if self.type == "enum":
            allowed = {o["value"] for o in self.options}
            return value if value in allowed else self.default
        try:
            number = float(value)
        except (TypeError, ValueError):
            return self.default
        if number != number:  # NaN
            return self.default
        if self.min is not None:
            number = max(self.min, number)
        if self.max is not None:
            number = min(self.max, number)
        return int(round(number)) if self.type == "int" else number

    def scaled(self, value: Any, ratio: float) -> Any:
        """Apply `value` to an image scaled by `ratio` so results look alike."""
        if self.scaling is None or ratio >= 1.0:
            return value
        factor = ratio * ratio if self.scaling == "area" else ratio
        scaled = value * factor
        if self.type == "int":
            # Never round a non-zero filter down to zero: that would make the
            # preview noisier than the export instead of matching it.
            return max(1, int(round(scaled))) if value > 0 else 0
        return max(self.min, scaled) if self.min is not None else scaled


def _enum(*pairs: tuple[str, str]) -> list[dict[str, str]]:
    return [{"value": v, "label": l} for v, l in pairs]


VTRACER_PARAMS: list[ParamSpec] = [
    ParamSpec(
        key="colormode", label="Colour mode", type="enum", default="color",
        options=_enum(("color", "Colour"), ("binary", "Black & white")),
        help="Trace full colour layers, or a single black shape.",
    ),
    ParamSpec(
        key="mode", label="Curve fitting", type="enum", default="spline",
        options=_enum(("spline", "Smooth curves"), ("polygon", "Straight lines"), ("pixel", "Pixel exact")),
        help="Smooth curves suit photos and logos; pixel exact preserves blocky art.",
    ),
    ParamSpec(
        key="hierarchical", label="Layer stacking", type="enum", default="stacked",
        options=_enum(("stacked", "Stacked"), ("cutout", "Cutout")),
        help="Stacked paints layers over each other; cutout punches holes instead.",
    ),
    ParamSpec(
        key="filter_speckle", label="Despeckle", type="int", default=4,
        min=0, max=128, step=1, scaling="area",
        help="Discard shapes smaller than this many pixels.",
    ),
    ParamSpec(
        key="color_precision", label="Colour precision", type="int", default=8,
        min=1, max=8, step=1,
        help="Bits of colour kept per channel. Higher means more distinct colours.",
    ),
    ParamSpec(
        key="layer_difference", label="Gradient step", type="int", default=16,
        min=0, max=256, step=1,
        help="Minimum colour distance between stacked layers.",
    ),
    ParamSpec(
        key="corner_threshold", label="Corner threshold", type="int", default=60,
        min=0, max=180, step=1,
        help="Angles sharper than this stay as corners rather than curves.",
    ),
    ParamSpec(
        key="length_threshold", label="Segment length", type="float", default=4.0,
        min=3.5, max=10.0, step=0.1, scaling="length",
        help="Shortest path segment that will be produced.",
    ),
    ParamSpec(
        key="splice_threshold", label="Splice threshold", type="int", default=45,
        min=0, max=180, step=1,
        help="Angle at which adjacent curves are spliced into one.",
    ),
    ParamSpec(
        key="path_precision", label="Path precision", type="int", default=8,
        min=0, max=8, step=1,
        help="Decimal places kept in path coordinates. Lower means smaller files.",
    ),
]

POTRACE_PARAMS: list[ParamSpec] = [
    ParamSpec(
        key="colors", label="Colours", type="int", default=6,
        min=2, max=32, step=1,
        help="Palette size. Each colour is traced as its own stacked layer.",
    ),
    ParamSpec(
        key="turdsize", label="Despeckle", type="int", default=2,
        min=0, max=100, step=1, scaling="area",
        help="Drop specks smaller than this many pixels.",
    ),
    ParamSpec(
        key="alphamax", label="Corner smoothing", type="float", default=1.0,
        min=0.0, max=1.334, step=0.01,
        help="0 keeps every corner sharp; 1.334 rounds everything.",
    ),
    ParamSpec(
        key="opttolerance", label="Curve tolerance", type="float", default=0.2,
        min=0.0, max=1.0, step=0.01,
        help="How far an optimised curve may drift from the traced outline.",
    ),
    ParamSpec(
        key="turnpolicy", label="Turn policy", type="enum", default="minority",
        options=_enum(
            ("black", "Black"), ("white", "White"), ("left", "Left"),
            ("right", "Right"), ("minority", "Minority"), ("majority", "Majority"),
        ),
        help="How ambiguous pixel junctions are resolved.",
    ),
    ParamSpec(
        key="invert", label="Invert", type="bool", default=False,
        help="Trace light areas instead of dark ones.",
    ),
]

ENGINES: dict[str, list[ParamSpec]] = {
    "vtracer": VTRACER_PARAMS,
    "potrace": POTRACE_PARAMS,
}

ENGINE_META: dict[str, dict[str, str]] = {
    "vtracer": {
        "label": "VTracer",
        "description": "Full-colour tracing. Best for photographs, gradients and complex art.",
    },
    "potrace": {
        "label": "Potrace",
        "description": "Palette-based tracing with very clean outlines. Best for logos and line art.",
    },
}


def specs(engine: str) -> dict[str, ParamSpec]:
    if engine not in ENGINES:
        raise KeyError(engine)
    return {spec.key: spec for spec in ENGINES[engine]}


def defaults(engine: str) -> dict[str, Any]:
    return {spec.key: spec.default for spec in ENGINES[engine]}


def normalize(engine: str, raw: dict[str, Any] | None) -> dict[str, Any]:
    """Fill in defaults and clamp every supplied value; ignore unknown keys."""
    raw = raw or {}
    return {key: spec.clamp(raw[key]) if key in raw else spec.default
            for key, spec in specs(engine).items()}


def scale_for_ratio(engine: str, params: dict[str, Any], ratio: float) -> dict[str, Any]:
    """Adapt already-normalized params to an image resized by `ratio`."""
    by_key = specs(engine)
    return {key: by_key[key].scaled(value, ratio) for key, value in params.items()}


PRESETS: list[dict[str, Any]] = [
    {
        "id": "logo",
        "label": "Logo",
        "description": "Flat colour marks with crisp edges.",
        "engine": "potrace",
        "params": {"colors": 6, "turdsize": 4, "alphamax": 1.0, "opttolerance": 0.2},
    },
    {
        "id": "line-art",
        "label": "Line art",
        "description": "Two-tone drawings and inked illustrations.",
        "engine": "potrace",
        "params": {"colors": 2, "turdsize": 2, "alphamax": 1.2, "opttolerance": 0.3},
    },
    {
        "id": "photo",
        "label": "Photo",
        "description": "Photographs and shaded artwork with many colours.",
        "engine": "vtracer",
        "params": {"colormode": "color", "mode": "spline", "color_precision": 8,
                   "layer_difference": 24, "filter_speckle": 4},
    },
    {
        "id": "sketch",
        "label": "Sketch",
        "description": "Pencil and pen drawings reduced to a single colour.",
        "engine": "vtracer",
        "params": {"colormode": "binary", "mode": "spline", "filter_speckle": 8,
                   "corner_threshold": 60},
    },
    {
        "id": "pixel-art",
        "label": "Pixel art",
        "description": "Keeps hard pixel edges instead of smoothing them away.",
        "engine": "vtracer",
        "params": {"colormode": "color", "mode": "pixel", "filter_speckle": 0,
                   "color_precision": 8, "layer_difference": 0},
    },
]


def schema() -> dict[str, Any]:
    """Machine-readable description of every engine, served to the frontend."""
    return {
        "engines": [
            {
                "id": engine,
                **ENGINE_META[engine],
                "params": [asdict(spec) for spec in ENGINES[engine]],
            }
            for engine in ENGINES
        ],
        "presets": [
            {**preset, "params": normalize(preset["engine"], preset["params"])}
            for preset in PRESETS
        ],
    }
