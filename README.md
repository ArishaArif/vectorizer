# Vectorizer

A self-hostable web tool that converts bitmap images into scalable vector graphics.
Upload a PNG or JPEG, tune the tracing with live visual feedback, and download SVG,
PDF or EPS.

Runs as a single container. No account, no database, no external services — uploads
live in a job directory that expires on a timer.

![Vectorizer comparing a bitmap against its traced vector](docs/screenshot.png)

## Features

- **Two tracing engines**, selectable per job:
  - **VTracer** — full-colour tracing. Best for photographs, gradients and complex art.
  - **Potrace** — palette-based tracing with very clean outlines. Best for logos and line art.
- **Live preview.** Moving a slider re-traces a downscaled copy in tens of milliseconds,
  so you tune against what you see instead of waiting on full-resolution runs.
- **Before/after comparison** with a draggable wipe divider, a side-by-side mode, and
  zoom/pan.
- **Presets** for logos, line art, photos, sketches and pixel art.
- **SVG, PDF and EPS export**, re-traced at full resolution and run through an
  SVG optimizer that typically saves 20–45%.

## Quick start

```bash
docker compose up --build
```

Then open <http://localhost:8080>. Set `VECTORIZER_PORT` to use a different port.

To build and run without compose:

```bash
docker build -t vectorizer .
docker run -p 8080:8080 -v vectorizer-data:/data vectorizer
```

## Development

```bash
docker compose --profile dev up
```

The API runs on :8080 with auto-reload, and Vite serves the UI on
<http://localhost:5173> proxying `/api` to the backend.

Running the pieces directly instead:

```bash
# Backend — needs the potrace binary and libcairo2 on the host
cd backend
pip install -e '.[dev]'
VECTORIZER_DATA_DIR=./data uvicorn app.main:app --reload --port 8080

# Frontend
cd frontend
npm install
npm run dev
```

## How it works

```
upload ──► normalize (Pillow)  ──► source.png    (full resolution)
                               └─► preview.png   (longest edge 512px)

slider change ──► debounce 300ms ──► trace preview.png ──► optimize ──► browser
Export        ──► trace source.png ──────────────────────► optimize ──► SVG/PDF/EPS
```

Each upload gets a directory under `/data/jobs/<id>/` holding the normalized source,
the downscaled preview, and a cache of traced results keyed by engine and parameters.
A background sweep deletes directories past `VECTORIZER_JOB_TTL_MINUTES`.

**Why two resolutions.** Tracing a 4000px photo takes seconds; tracing a 512px copy takes
tens of milliseconds. Previews trace the small copy so tuning feels immediate, and Export
re-runs the same settings against the original. Settings measured in pixels — Despeckle,
Segment length — are scaled by the resize ratio (squared, for the area-based ones) so the
preview predicts the export rather than merely resembling it.

**Parameter definitions live in one place.** `backend/app/engines/params.py` declares every
control's type, range, help text and scaling behaviour. The frontend fetches that schema
from `GET /api/config` and renders its controls from it, so there is no parallel TypeScript
copy to drift out of sync.

**Potrace colour support is built here.** Potrace only traces bilevel bitmaps, so the image
is quantized to a palette, each palette entry becomes a 1-bit mask, and every mask is traced
separately. The layers are stacked largest-area-first so big regions sit behind small ones.

### Known behaviours

- **Previews of anti-aliased line art can look noisier than the export.** Downscaling
  introduces intermediate tones, and a high colour count turns each soft edge into several
  thin bands. The Line art preset (2 colours) collapses them; the full-resolution export is
  unaffected either way.
- **Vectorizing a photograph produces a large file.** That is inherent — a photo becomes
  hundreds of stacked colour regions. Raise Gradient step or lower Colour precision for a
  smaller, flatter result.

## API

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/api/health` | Liveness, and which engines are available |
| `GET`  | `/api/config` | Engine schemas, presets and upload limits |
| `POST` | `/api/uploads` | multipart image → job id and geometry |
| `GET`  | `/api/jobs/{id}/source` | The uploaded raster (`?preview=true` for the small copy) |
| `POST` | `/api/jobs/{id}/preview` | `{engine, params}` → SVG plus statistics |
| `POST` | `/api/jobs/{id}/export` | `{engine, params, format}` → `svg` \| `pdf` \| `eps` |

Interactive docs are at `/docs` on a running instance.

```bash
JOB=$(curl -s -F file=@logo.png localhost:8080/api/uploads | jq -r .job_id)
curl -s -X POST localhost:8080/api/jobs/$JOB/export \
  -H 'Content-Type: application/json' \
  -d '{"engine":"potrace","params":{"colors":6},"format":"svg"}' -o logo.svg
```

## Configuration

All settings are environment variables prefixed with `VECTORIZER_`.

| Variable | Default | Meaning |
|---|---|---|
| `VECTORIZER_DATA_DIR` | `/data` | Where job directories are written |
| `VECTORIZER_JOB_TTL_MINUTES` | `60` | How long an upload survives |
| `VECTORIZER_CLEANUP_INTERVAL_SECONDS` | `300` | How often expired jobs are swept |
| `VECTORIZER_MAX_UPLOAD_BYTES` | `20971520` | Upload size limit (20 MB) |
| `VECTORIZER_MAX_DIMENSION` | `8000` | Longest-edge limit in pixels |
| `VECTORIZER_PREVIEW_MAX_EDGE` | `512` | Longest edge of the preview copy |
| `VECTORIZER_MAX_CONCURRENT_TRACES` | CPU count | Traces allowed to run at once |
| `VECTORIZER_TRACE_TIMEOUT_SECONDS` | `120` | Per-trace timeout |
| `VECTORIZER_CORS_ORIGINS` | *(empty)* | JSON list of allowed origins |

## Tests

```bash
cd backend && pytest                      # 94 tests: API, engines, params, jobs, output
cd frontend && npm run lint && npm run build

python scripts/smoke.py                   # black-box API check against a running instance

cd frontend                               # browser check against a running instance
npm i -D playwright && npx playwright install chromium
node scripts/ui-smoke.mjs
```

Both smoke scripts generate their own fixtures and take an optional base URL, so they work
against a container, a dev server or a deployment.

## Building behind a TLS-inspecting proxy

If your network re-terminates TLS, supply the proxy's root certificate so npm and pip can
verify their registries:

```bash
docker build --secret id=extra_ca_cert,src=/path/to/corporate-ca.crt -t vectorizer .
```

Without the secret the build behaves normally.

## Licensing

This project's own code is available under the MIT licence.

The container image installs **[Potrace](https://potrace.sourceforge.net/)**, which is
licensed under the **GPL v2**. Vectorizer invokes it as a separate process and does not link
against it, but the image redistributes the binary — so if you distribute the image, the GPL's
obligations apply to that component, including making its source available. Potrace's source
is at <https://potrace.sourceforge.net/#downloading>. To build an image without it, remove
`potrace` from the `apt-get install` line in the `Dockerfile`; the VTracer engine and every
export format keep working, and `/api/health` will report `potrace: false`.

[VTracer](https://github.com/visioncortex/vtracer) is MIT-licensed.
