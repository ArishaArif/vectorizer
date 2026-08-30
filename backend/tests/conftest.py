"""Shared fixtures.

The data directory is redirected before `app.config` is imported, because
settings are resolved once at module import.
"""

from __future__ import annotations

import io
import os
import tempfile

_TEMP_DATA = tempfile.mkdtemp(prefix="vectorizer-tests-")
os.environ.setdefault("VECTORIZER_DATA_DIR", _TEMP_DATA)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

from app.main import app  # noqa: E402


def _png(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


@pytest.fixture(scope="session")
def color_image() -> Image.Image:
    """Flat-colour artwork: three regions on white."""
    image = Image.new("RGB", (240, 160), "white")
    draw = ImageDraw.Draw(image)
    draw.ellipse([16, 16, 112, 112], fill=(217, 45, 45))
    draw.rectangle([132, 30, 224, 130], fill=(30, 90, 205))
    return image


@pytest.fixture(scope="session")
def line_image() -> Image.Image:
    """Black-and-white line art."""
    image = Image.new("RGB", (200, 140), "white")
    draw = ImageDraw.Draw(image)
    draw.ellipse([20, 20, 180, 120], outline=(0, 0, 0), width=6)
    draw.line([20, 70, 180, 70], fill=(0, 0, 0), width=4)
    return image


@pytest.fixture(scope="session")
def color_png(color_image: Image.Image) -> bytes:
    return _png(color_image)


@pytest.fixture(scope="session")
def line_png(line_image: Image.Image) -> bytes:
    return _png(line_image)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def job_id(client, color_png: bytes) -> str:
    response = client.post(
        "/api/uploads", files={"file": ("art.png", color_png, "image/png")}
    )
    assert response.status_code == 200
    return response.json()["job_id"]
