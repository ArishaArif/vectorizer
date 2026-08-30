"""End-to-end coverage of the HTTP surface."""

from __future__ import annotations

import io
import xml.etree.ElementTree as ET

import pytest
from PIL import Image

ENGINES = ["vtracer", "potrace"]


def test_health_reports_both_engines(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["engines"] == {"vtracer": True, "potrace": True}


def test_config_describes_engines_presets_and_limits(client):
    body = client.get("/api/config").json()
    assert {engine["id"] for engine in body["engines"]} == set(ENGINES)
    assert body["presets"]
    assert body["limits"]["max_upload_bytes"] > 0
    for engine in body["engines"]:
        assert engine["params"], engine["id"]
        for spec in engine["params"]:
            assert {"key", "label", "type", "default"} <= set(spec)


def test_upload_reports_geometry_and_preview_ratio(client, color_png):
    body = client.post(
        "/api/uploads", files={"file": ("art.png", color_png, "image/png")}
    ).json()
    assert (body["width"], body["height"]) == (240, 160)
    # Smaller than the preview cap, so it is used at full size.
    assert body["preview_ratio"] == 1.0


def test_large_upload_is_downscaled_for_preview(client):
    big = Image.new("RGB", (1600, 900), "white")
    big.paste(Image.new("RGB", (400, 400), (200, 30, 30)), (100, 100))
    buffer = io.BytesIO()
    big.save(buffer, format="PNG")

    body = client.post(
        "/api/uploads", files={"file": ("big.png", buffer.getvalue(), "image/png")}
    ).json()
    assert max(body["preview_width"], body["preview_height"]) == 512
    assert body["preview_ratio"] == pytest.approx(512 / 1600, rel=1e-3)


@pytest.mark.parametrize("engine", ENGINES)
def test_preview_returns_valid_svg(client, job_id, engine):
    response = client.post(
        f"/api/jobs/{job_id}/preview", json={"engine": engine, "params": {}}
    )
    assert response.status_code == 200
    body = response.json()

    ET.fromstring(body["svg"])
    assert "<path" in body["svg"]
    assert body["stats"]["paths"] > 0
    assert body["stats"]["bytes_optimized"] > 0
    assert body["cached"] is False


@pytest.mark.parametrize("engine", ENGINES)
def test_identical_request_is_served_from_cache(client, job_id, engine):
    payload = {"engine": engine, "params": {}}
    first = client.post(f"/api/jobs/{job_id}/preview", json=payload).json()
    second = client.post(f"/api/jobs/{job_id}/preview", json=payload).json()

    assert second["cached"] is True
    assert second["svg"] == first["svg"]


def test_preview_echoes_normalized_parameters(client, job_id):
    body = client.post(
        "/api/jobs/" + job_id + "/preview",
        json={"engine": "vtracer", "params": {"filter_speckle": 9999}},
    ).json()
    assert body["params"]["filter_speckle"] == 128
    assert "color_precision" in body["params"]


def test_changing_a_parameter_changes_the_result(client, job_id):
    coarse = client.post(
        f"/api/jobs/{job_id}/preview",
        json={"engine": "potrace", "params": {"colors": 2}},
    ).json()
    fine = client.post(
        f"/api/jobs/{job_id}/preview",
        json={"engine": "potrace", "params": {"colors": 12}},
    ).json()
    assert fine["stats"]["colors"] > coarse["stats"]["colors"]


@pytest.mark.parametrize("engine", ENGINES)
@pytest.mark.parametrize(
    "fmt,magic",
    [("svg", b"<svg"), ("pdf", b"%PDF-"), ("eps", b"%!PS-Adobe")],
)
def test_export_produces_each_format(client, job_id, engine, fmt, magic):
    response = client.post(
        f"/api/jobs/{job_id}/export",
        json={"engine": engine, "params": {}, "format": fmt},
    )
    assert response.status_code == 200
    assert response.content.startswith(magic)
    assert len(response.content) > 200
    assert f'filename="art.{fmt}"' in response.headers["content-disposition"]


def test_export_traces_the_full_resolution_source(client):
    """Export must use the original, not the downscaled preview copy."""
    big = Image.new("RGB", (1200, 800), "white")
    big.paste(Image.new("RGB", (600, 400), (20, 120, 220)), (200, 200))
    buffer = io.BytesIO()
    big.save(buffer, format="PNG")
    job = client.post(
        "/api/uploads", files={"file": ("big.png", buffer.getvalue(), "image/png")}
    ).json()

    svg = client.post(
        f"/api/jobs/{job['job_id']}/export",
        json={"engine": "vtracer", "params": {}, "format": "svg"},
    ).content.decode()
    root = ET.fromstring(svg)
    assert root.get("width", "").startswith("1200")


def test_unknown_export_format_is_rejected(client, job_id):
    response = client.post(
        f"/api/jobs/{job_id}/export",
        json={"engine": "vtracer", "params": {}, "format": "dwg"},
    )
    assert response.status_code == 422


def test_unknown_engine_is_rejected(client, job_id):
    response = client.post(
        f"/api/jobs/{job_id}/preview", json={"engine": "crayon", "params": {}}
    )
    assert response.status_code == 422


def test_source_image_is_retrievable_at_both_sizes(client, job_id):
    full = client.get(f"/api/jobs/{job_id}/source")
    preview = client.get(f"/api/jobs/{job_id}/source", params={"preview": True})
    assert full.status_code == preview.status_code == 200
    assert full.headers["content-type"] == "image/png"


def test_expired_job_returns_a_helpful_404(client):
    response = client.post(
        "/api/jobs/" + "0" * 32 + "/preview", json={"engine": "vtracer", "params": {}}
    )
    assert response.status_code == 404
    assert "upload the image again" in response.json()["detail"].lower()


@pytest.mark.parametrize("job_id", ["../../etc/passwd", "..%2F..%2Fetc", "short", "x" * 40])
def test_malformed_job_ids_are_refused(client, job_id):
    assert client.get(f"/api/jobs/{job_id}/source").status_code == 404


def test_svg_upload_is_refused(client):
    response = client.post(
        "/api/uploads",
        files={"file": ("evil.svg", b'<svg xmlns="http://www.w3.org/2000/svg"/>', "image/svg+xml")},
    )
    assert response.status_code == 400


def test_non_image_upload_is_refused(client):
    response = client.post(
        "/api/uploads", files={"file": ("notes.txt", b"just text", "text/plain")}
    )
    assert response.status_code == 400


def test_empty_upload_is_refused(client):
    response = client.post("/api/uploads", files={"file": ("empty.png", b"", "image/png")})
    assert response.status_code == 400


def test_oversized_image_is_refused(client, monkeypatch):
    from app.services import images

    monkeypatch.setattr(images.settings, "max_dimension", 100)
    buffer = io.BytesIO()
    Image.new("RGB", (400, 400), "white").save(buffer, format="PNG")
    response = client.post(
        "/api/uploads", files={"file": ("big.png", buffer.getvalue(), "image/png")}
    )
    assert response.status_code == 400
    assert "longest edge" in response.json()["detail"]


def test_upload_larger_than_the_byte_limit_is_refused(client, monkeypatch):
    from app.services import images

    monkeypatch.setattr(images.settings, "max_upload_bytes", 512)
    buffer = io.BytesIO()
    Image.new("RGB", (300, 300), (10, 20, 30)).save(buffer, format="PNG")
    response = client.post(
        "/api/uploads", files={"file": ("big.png", buffer.getvalue(), "image/png")}
    )
    assert response.status_code == 400


def test_exif_orientation_is_applied(client):
    """A rotated JPEG must be stored upright, or the trace comes out sideways."""
    image = Image.new("RGB", (200, 100), "white")
    buffer = io.BytesIO()
    exif = Image.Exif()
    exif[274] = 6  # rotate 90 degrees clockwise
    image.save(buffer, format="JPEG", exif=exif)

    body = client.post(
        "/api/uploads", files={"file": ("rotated.jpg", buffer.getvalue(), "image/jpeg")}
    ).json()
    assert (body["width"], body["height"]) == (100, 200)
