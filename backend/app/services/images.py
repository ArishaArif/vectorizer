"""Upload validation and normalization."""

from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

from ..config import settings

# Pillow format names we accept, mapped to the MIME type we report back.
ACCEPTED_FORMATS = {
    "PNG": "image/png",
    "JPEG": "image/jpeg",
    "WEBP": "image/webp",
    "BMP": "image/bmp",
    "GIF": "image/gif",
    "TIFF": "image/tiff",
}

# Guard against decompression bombs; Pillow warns above half this value.
Image.MAX_IMAGE_PIXELS = settings.max_pixels


class InvalidImage(ValueError):
    """The upload is not an image we are willing to process."""


@dataclass(frozen=True)
class NormalizedImage:
    image: Image.Image
    source_format: str
    width: int
    height: int


def normalize_upload(raw: bytes) -> NormalizedImage:
    """Decode, validate and normalize an uploaded file.

    Trusts the decoded bytes rather than the client-supplied content type, and
    strips metadata by rebuilding the image rather than copying it.
    """
    if not raw:
        raise InvalidImage("The uploaded file is empty.")
    if len(raw) > settings.max_upload_bytes:
        limit = settings.max_upload_bytes // (1024 * 1024)
        raise InvalidImage(f"File is larger than the {limit} MB limit.")

    try:
        with Image.open(io.BytesIO(raw)) as probe:
            image_format = probe.format or ""
            if image_format not in ACCEPTED_FORMATS:
                raise InvalidImage(
                    f"Unsupported image format: {image_format or 'unrecognised'}. "
                    f"Supported: {', '.join(sorted(ACCEPTED_FORMATS))}."
                )
            probe.load()
            # Honour EXIF orientation, then drop the metadata with it.
            oriented = ImageOps.exif_transpose(probe) or probe
            width, height = oriented.size
            if width < 2 or height < 2:
                raise InvalidImage("Image is too small to vectorize.")
            if max(width, height) > settings.max_dimension:
                raise InvalidImage(
                    f"Image is larger than {settings.max_dimension}px on its longest edge."
                )
            if width * height > settings.max_pixels:
                raise InvalidImage("Image has too many pixels to process.")

            # Rebuild as RGBA so downstream engines see one predictable shape.
            clean = Image.new("RGBA", (width, height))
            clean.paste(oriented.convert("RGBA"))
    except InvalidImage:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise InvalidImage("The file could not be read as an image.") from exc
    except Image.DecompressionBombError as exc:
        raise InvalidImage("Image is too large to process safely.") from exc

    return NormalizedImage(
        image=clean, source_format=image_format, width=width, height=height
    )


def downscale(image: Image.Image, max_edge: int) -> tuple[Image.Image, float]:
    """Return a copy no larger than `max_edge`, plus the ratio applied."""
    longest = max(image.size)
    if longest <= max_edge:
        return image.copy(), 1.0
    ratio = max_edge / longest
    size = (max(1, round(image.width * ratio)), max(1, round(image.height * ratio)))
    return image.resize(size, Image.Resampling.LANCZOS), ratio


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=False)
