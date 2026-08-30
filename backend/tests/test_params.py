"""Parameter clamping, scaling and preset integrity."""

from __future__ import annotations

import pytest

from app.engines import params as P


def test_defaults_cover_every_spec():
    for engine in P.ENGINES:
        assert set(P.defaults(engine)) == {s.key for s in P.ENGINES[engine]}


def test_normalize_clamps_out_of_range_values():
    result = P.normalize("vtracer", {"filter_speckle": 10_000, "color_precision": -5})
    assert result["filter_speckle"] == 128
    assert result["color_precision"] == 1


def test_normalize_rejects_unknown_enum_and_extra_keys():
    result = P.normalize("vtracer", {"mode": "hovercraft", "not_a_param": 1})
    assert result["mode"] == "spline"
    assert "not_a_param" not in result


@pytest.mark.parametrize("junk", [None, "abc", float("nan"), {}, []])
def test_normalize_survives_garbage(junk):
    assert P.normalize("potrace", {"colors": junk})["colors"] == 6


def test_area_parameters_scale_quadratically():
    params = P.normalize("potrace", {"turdsize": 16})
    assert P.scale_for_ratio("potrace", params, 0.5)["turdsize"] == 4


def test_length_parameters_scale_linearly():
    params = P.normalize("vtracer", {"length_threshold": 8.0})
    assert P.scale_for_ratio("vtracer", params, 0.5)["length_threshold"] == 4.0


def test_scaling_never_silently_disables_a_filter():
    """A tiny preview must not become noisier than the export it previews."""
    params = P.normalize("potrace", {"turdsize": 2})
    assert P.scale_for_ratio("potrace", params, 0.05)["turdsize"] == 1


def test_zero_filter_stays_zero():
    params = P.normalize("potrace", {"turdsize": 0})
    assert P.scale_for_ratio("potrace", params, 0.25)["turdsize"] == 0


def test_full_size_ratio_is_a_no_op():
    params = P.normalize("vtracer", None)
    assert P.scale_for_ratio("vtracer", params, 1.0) == params


def test_resolution_independent_params_are_untouched():
    params = P.normalize("vtracer", {"corner_threshold": 60})
    assert P.scale_for_ratio("vtracer", params, 0.25)["corner_threshold"] == 60


def test_presets_reference_real_engines_and_params():
    for preset in P.PRESETS:
        assert preset["engine"] in P.ENGINES
        known = set(P.defaults(preset["engine"]))
        assert set(preset["params"]) <= known, preset["id"]


def test_schema_presets_are_fully_normalized():
    """The UI compares its state against presets, so they must be complete."""
    for preset in P.schema()["presets"]:
        assert set(preset["params"]) == set(P.defaults(preset["engine"]))


def test_unknown_engine_raises():
    with pytest.raises(KeyError):
        P.normalize("crayon", {})
