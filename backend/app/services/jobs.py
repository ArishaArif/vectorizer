"""Job storage: one directory per upload, with a param-keyed result cache.

Deliberately filesystem-only so the MVP needs no database. This module is the
seam where Postgres plus object storage would slot in later: nothing outside it
knows where bytes actually live.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ..config import settings

SOURCE_NAME = "source.png"
PREVIEW_NAME = "preview.png"
META_NAME = "meta.json"
CACHE_DIR = "cache"

# Job ids are generated here and used as path segments, so anything that does
# not look like one we minted is rejected before touching the filesystem.
_ID_LENGTH = 32


class JobNotFound(KeyError):
    """No live job directory for the requested id."""


@dataclass(frozen=True)
class Job:
    id: str
    root: Path
    meta: dict[str, Any]

    @property
    def source_path(self) -> Path:
        return self.root / SOURCE_NAME

    @property
    def preview_path(self) -> Path:
        return self.root / PREVIEW_NAME

    @property
    def preview_ratio(self) -> float:
        return float(self.meta.get("preview_ratio", 1.0))


def _valid_id(job_id: str) -> bool:
    return len(job_id) == _ID_LENGTH and all(c in "0123456789abcdef" for c in job_id)


def new_id() -> str:
    return uuid.uuid4().hex


def create(meta: dict[str, Any]) -> Job:
    job_id = new_id()
    root = settings.jobs_dir / job_id
    (root / CACHE_DIR).mkdir(parents=True, exist_ok=True)
    payload = {**meta, "id": job_id, "created_at": time.time()}
    (root / META_NAME).write_text(json.dumps(payload), encoding="utf-8")
    return Job(id=job_id, root=root, meta=payload)


def get(job_id: str) -> Job:
    if not _valid_id(job_id):
        raise JobNotFound(job_id)
    root = settings.jobs_dir / job_id
    meta_file = root / META_NAME
    if not meta_file.is_file():
        raise JobNotFound(job_id)
    try:
        meta = json.loads(meta_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise JobNotFound(job_id) from exc
    return Job(id=job_id, root=root, meta=meta)


def cache_key(engine: str, params: dict[str, Any], target: str) -> str:
    blob = json.dumps(
        {"engine": engine, "params": params, "target": target}, sort_keys=True
    )
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:24]


def cache_read(job: Job, key: str) -> str | None:
    path = job.root / CACHE_DIR / f"{key}.svg"
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def cache_write(job: Job, key: str, svg: str) -> None:
    directory = job.root / CACHE_DIR
    directory.mkdir(parents=True, exist_ok=True)
    # Write-then-rename so a concurrent reader never sees a partial file.
    temporary = directory / f".{key}.tmp"
    try:
        temporary.write_text(svg, encoding="utf-8")
        temporary.replace(directory / f"{key}.svg")
    except OSError:
        temporary.unlink(missing_ok=True)


def sweep(ttl_minutes: int | None = None) -> int:
    """Delete job directories past their TTL. Returns how many were removed."""
    ttl = (ttl_minutes if ttl_minutes is not None else settings.job_ttl_minutes) * 60
    cutoff = time.time() - ttl
    removed = 0
    if not settings.jobs_dir.is_dir():
        return 0
    for entry in settings.jobs_dir.iterdir():
        if not entry.is_dir():
            continue
        meta_file = entry / META_NAME
        try:
            created = (
                json.loads(meta_file.read_text(encoding="utf-8")).get("created_at")
                if meta_file.is_file()
                else entry.stat().st_mtime
            )
        except (OSError, json.JSONDecodeError):
            created = None
        if created is None or float(created) < cutoff:
            shutil.rmtree(entry, ignore_errors=True)
            removed += 1
    return removed
