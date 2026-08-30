"""Job directory lifecycle, caching and expiry."""

from __future__ import annotations

import json
import time

import pytest

from app.services import jobs


def test_job_ids_are_opaque_hex():
    generated = jobs.new_id()
    assert len(generated) == 32
    assert jobs._valid_id(generated)


@pytest.mark.parametrize(
    "candidate",
    ["", "..", "../../etc/passwd", "a" * 31, "a" * 33, "g" * 32, "ABCDEF" + "0" * 26],
)
def test_path_traversal_and_malformed_ids_are_rejected(candidate):
    assert not jobs._valid_id(candidate)
    with pytest.raises(jobs.JobNotFound):
        jobs.get(candidate)


def test_create_then_get_roundtrips_metadata():
    created = jobs.create({"filename": "art.png", "preview_ratio": 0.5})
    loaded = jobs.get(created.id)
    assert loaded.meta["filename"] == "art.png"
    assert loaded.preview_ratio == 0.5
    assert "created_at" in loaded.meta


def test_cache_key_depends_on_engine_params_and_target():
    base = jobs.cache_key("vtracer", {"a": 1}, "preview")
    assert base != jobs.cache_key("potrace", {"a": 1}, "preview")
    assert base != jobs.cache_key("vtracer", {"a": 2}, "preview")
    assert base != jobs.cache_key("vtracer", {"a": 1}, "source")


def test_cache_key_is_stable_across_key_order():
    assert jobs.cache_key("vtracer", {"a": 1, "b": 2}, "preview") == jobs.cache_key(
        "vtracer", {"b": 2, "a": 1}, "preview"
    )


def test_cache_read_write_roundtrip():
    job = jobs.create({"filename": "x.png"})
    assert jobs.cache_read(job, "missing") is None
    jobs.cache_write(job, "k", "<svg/>")
    assert jobs.cache_read(job, "k") == "<svg/>"


def test_cache_write_leaves_no_temporary_files():
    job = jobs.create({"filename": "x.png"})
    jobs.cache_write(job, "k", "<svg/>")
    leftovers = [p.name for p in (job.root / jobs.CACHE_DIR).iterdir() if p.name.startswith(".")]
    assert leftovers == []


def test_sweep_removes_expired_jobs_and_keeps_fresh_ones():
    stale = jobs.create({"filename": "old.png"})
    fresh = jobs.create({"filename": "new.png"})

    # Backdate the stale job past any sane TTL.
    meta = json.loads((stale.root / jobs.META_NAME).read_text())
    meta["created_at"] = time.time() - 7200
    (stale.root / jobs.META_NAME).write_text(json.dumps(meta))

    jobs.sweep(ttl_minutes=60)

    assert not stale.root.exists()
    assert fresh.root.exists()
    with pytest.raises(jobs.JobNotFound):
        jobs.get(stale.id)


def test_sweep_discards_directories_with_unreadable_metadata():
    orphan = jobs.settings.jobs_dir / jobs.new_id()
    orphan.mkdir(parents=True, exist_ok=True)
    (orphan / jobs.META_NAME).write_text("{ not json")

    jobs.sweep(ttl_minutes=60)
    assert not orphan.exists()
