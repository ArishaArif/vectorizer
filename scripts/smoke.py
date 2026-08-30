#!/usr/bin/env python3
"""Black-box smoke test against a running Vectorizer instance.

Generates its own fixtures, then exercises upload, preview on both engines,
result caching, all three export formats, and the error paths — over HTTP only,
so it works against a container, a dev server or a deployment.

    python scripts/smoke.py [--base-url http://localhost:8080]

Requires Pillow (already a backend dependency). Exits non-zero on any failure.
"""

from __future__ import annotations

import argparse
import io
import json
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

from PIL import Image, ImageDraw, ImageFilter

MAGIC = {"svg": b"<svg", "pdf": b"%PDF-", "eps": b"%!PS-Adobe"}

# Target is usually localhost, which must not go through any configured proxy.
_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

failures: list[str] = []


def check(label: str, ok: bool, detail: str = "") -> None:
    print(f"  {'PASS' if ok else 'FAIL'}  {label}{' — ' + detail if detail else ''}")
    if not ok:
        failures.append(label)


def fixtures() -> dict[str, bytes]:
    """A flat-colour logo, a soft gradient, and black-on-white line art."""
    logo = Image.new("RGB", (1200, 800), "white")
    draw = ImageDraw.Draw(logo)
    draw.ellipse([80, 80, 560, 560], fill=(217, 45, 45))
    draw.rectangle([640, 160, 1120, 640], fill=(30, 90, 205))
    draw.polygon([(300, 620), (480, 760), (120, 760)], fill=(250, 190, 40))

    photo = Image.new("RGB", (800, 600))
    pixels = photo.load()
    for y in range(600):
        for x in range(800):
            pixels[x, y] = (int(255 * x / 800), int(255 * y / 600), 128)
    photo = photo.filter(ImageFilter.GaussianBlur(3))

    art = Image.new("RGB", (700, 500), "white")
    art_draw = ImageDraw.Draw(art)
    for i in range(8):
        art_draw.arc(
            [50 + i * 12, 50 + i * 10, 650 - i * 12, 450 - i * 10],
            0, 300, fill=(0, 0, 0), width=4,
        )

    out: dict[str, bytes] = {}
    for name, image, fmt in [
        ("logo.png", logo, "PNG"), ("photo.jpg", photo, "JPEG"), ("lineart.png", art, "PNG")
    ]:
        buffer = io.BytesIO()
        image.save(buffer, format=fmt)
        out[name] = buffer.getvalue()
    return out


def upload(base: str, name: str, payload: bytes) -> dict:
    boundary = "----vectorizer-smoke"
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; '
        f'filename="{name}"\r\nContent-Type: application/octet-stream\r\n\r\n'
    ).encode() + payload + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(
        f"{base}/api/uploads", data=body, method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    return json.load(_opener.open(request, timeout=120))


def post(base: str, path: str, payload: dict):
    request = urllib.request.Request(
        base + path, data=json.dumps(payload).encode(), method="POST",
        headers={"Content-Type": "application/json"},
    )
    return _opener.open(request, timeout=180)


def status(call) -> int:
    try:
        return call().status
    except urllib.error.HTTPError as exc:
        return exc.code


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://localhost:8080")
    base = parser.parse_args().base_url.rstrip("/")

    health = json.load(_opener.open(f"{base}/api/health", timeout=30))
    print(f"=== {base} ===")
    check("health ok", health["status"] == "ok", str(health["engines"]))
    engines = [name for name, ready in health["engines"].items() if ready]

    for name, payload in fixtures().items():
        print(f"\n=== {name} ===")
        meta = upload(base, name, payload)
        job = meta["job_id"]
        print(f"  {meta['width']}x{meta['height']} -> preview "
              f"{meta['preview_width']}x{meta['preview_height']} "
              f"(ratio {meta['preview_ratio']:.3f})")

        for engine in engines:
            body = json.load(post(base, f"/api/jobs/{job}/preview",
                                  {"engine": engine, "params": {}}))
            ET.fromstring(body["svg"])  # raises unless well-formed XML
            stats = body["stats"]
            check(f"preview/{engine}", stats["paths"] > 0 and "<path" in body["svg"],
                  f"{stats['paths']} paths, {stats['colors']} colours, "
                  f"{stats['bytes_optimized']}B in {stats['duration_ms']}ms")

            again = json.load(post(base, f"/api/jobs/{job}/preview",
                                   {"engine": engine, "params": {}}))
            check(f"cache/{engine}", again["cached"] and again["svg"] == body["svg"])

            for fmt, magic in MAGIC.items():
                response = post(base, f"/api/jobs/{job}/export",
                                {"engine": engine, "params": {}, "format": fmt})
                data = response.read()
                # A legitimately simple image yields a legitimately small file,
                # so assert the format is right and the content is real rather
                # than imposing an arbitrary size floor.
                valid = data.startswith(magic)
                if fmt == "svg":
                    ET.fromstring(data.decode())
                    valid = valid and b"<path" in data
                else:
                    valid = valid and len(data) > 400
                check(f"export/{engine}/{fmt}", valid, f"{len(data)}B")

    print("\n=== error handling ===")
    missing = "0" * 32
    check("expired job -> 404",
          status(lambda: post(base, f"/api/jobs/{missing}/preview", {"engine": "vtracer"})) == 404)
    check("path traversal -> 404",
          status(lambda: _opener.open(f"{base}/api/jobs/..%2F..%2Fetc%2Fpasswd/source")) == 404)
    check("non-image upload -> 400",
          status(lambda: upload(base, "notes.txt", b"definitely not an image")) == 400)
    check("svg upload -> 400",
          status(lambda: upload(base, "x.svg", b'<svg xmlns="http://www.w3.org/2000/svg"/>')) == 400)

    if failures:
        print(f"\nFAILURES: {', '.join(failures)}")
        return 1
    print("\nALL CHECKS PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
