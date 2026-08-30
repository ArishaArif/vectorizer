# syntax=docker/dockerfile:1

# ---------- Stage 1: build the single-page frontend ----------
FROM node:22-alpine AS frontend

WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./

# Optional: behind a TLS-inspecting corporate proxy, supply the proxy's root
# certificate so npm and pip can verify their registries:
#   docker build --secret id=extra_ca_cert,src=/path/to/ca.crt .
# Without the secret this is a no-op and the build behaves normally.
RUN --mount=type=secret,id=extra_ca_cert,target=/run/secrets/extra_ca_cert \
    if [ -s /run/secrets/extra_ca_cert ]; then \
        cp /run/secrets/extra_ca_cert /usr/local/share/extra-ca.crt; \
        npm config set cafile /usr/local/share/extra-ca.crt; \
    fi; \
    npm ci

COPY frontend/ ./
RUN npm run build


# ---------- Stage 2: runtime ----------
# vtracer ships manylinux wheels for CPython 3.11, so no Rust toolchain is
# needed here. If a future version drops that wheel, add a `rust:1-slim` stage
# that runs `pip wheel vtracer` and install the result instead.
FROM python:3.11-slim AS runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    VECTORIZER_DATA_DIR=/data

# potrace: the bilevel tracing engine, invoked as a subprocess.
# libcairo2: required by cairosvg for the PDF and EPS exports.
RUN apt-get update \
    && apt-get install -y --no-install-recommends potrace libcairo2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies from pyproject before copying the source, so editing
# application code does not invalidate the dependency layer.
COPY backend/pyproject.toml ./
RUN --mount=type=secret,id=extra_ca_cert,target=/run/secrets/extra_ca_cert \
    python -c "import tomllib; deps = tomllib.load(open('pyproject.toml','rb'))['project']['dependencies']; open('/tmp/requirements.txt','w').write('\n'.join(deps))" \
    && if [ -s /run/secrets/extra_ca_cert ]; then export PIP_CERT=/run/secrets/extra_ca_cert; fi \
    && pip install --no-cache-dir -r /tmp/requirements.txt \
    && rm /tmp/requirements.txt

COPY backend/app ./app
COPY --from=frontend /build/dist ./app/static

RUN useradd --system --uid 10001 --home-dir /app --no-create-home app \
    && mkdir -p /data \
    && chown -R app:app /data /app

USER app
VOLUME ["/data"]
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/api/health', timeout=4).status == 200 else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
