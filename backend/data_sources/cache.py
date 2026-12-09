"""Simple file-based JSON cache with TTL in seconds.

Named TTL constants (use these instead of raw numbers):
  TTL_LIVE       =   60   —  1 minute  (live scores)
  TTL_TODAY      = 3600   —  1 hour    (today's matches)
  TTL_COMPLETED  = 86400  — 24 hours   (completed matches)
  TTL_HISTORICAL = 365 * 86400  — 1 year  (historical data, never changes)
"""
import json, hashlib, os, threading, time
from pathlib import Path

_DIR = Path(__file__).parent.parent / "cache"
_DIR.mkdir(exist_ok=True)

# Named TTL constants (seconds)
TTL_LIVE       = 60
TTL_TODAY      = 3600
TTL_COMPLETED  = 86400
TTL_HISTORICAL = 365 * 86400

_MAX_CACHE_AGE_SECS = 30 * 86400  # 30 days — files older than this are pruned


def _paths(ns: str, key: str):
    h = hashlib.md5(f"{ns}|{key}".encode()).hexdigest()  # full 32-char hash
    base = _DIR / f"{ns}_{h}"
    return base.with_suffix(".json"), base.with_suffix(".meta.json")


def get(ns: str, key: str, ttl: int = TTL_COMPLETED):
    data_p, meta_p = _paths(ns, key)
    if not data_p.exists():
        return None
    if not meta_p.exists():
        return None
    try:
        ts = json.loads(meta_p.read_text(encoding="utf-8")).get("ts", 0)
        if time.time() - ts > ttl:
            return None
        return json.loads(data_p.read_text(encoding="utf-8"))
    except (OSError, ValueError, AttributeError):
        # Unreadable or corrupted file: treat it as a miss. The caller fetches
        # fresh data and put() overwrites the broken file.
        return None


def _write_atomic(path: Path, text: str) -> None:
    # Write to a temporary file first, then swap it in with one rename, so no
    # reader (or second writer) ever sees a half-written file.
    tmp = path.with_name(f"{path.name}.{os.getpid()}.{threading.get_ident()}.tmp")
    tmp.write_text(text, encoding="utf-8")
    os.replace(tmp, path)


def put(ns: str, key: str, data):
    data_p, meta_p = _paths(ns, key)
    _write_atomic(data_p, json.dumps(data, ensure_ascii=False))
    _write_atomic(meta_p, json.dumps({"ts": time.time()}))


def _cleanup():
    """Remove cache files older than 30 days. Runs once on module import."""
    try:
        now = time.time()
        removed = 0
        for meta_file in _DIR.glob("*.meta.json"):
            try:
                ts = json.loads(meta_file.read_text(encoding="utf-8")).get("ts", 0)
                if now - ts > _MAX_CACHE_AGE_SECS:
                    data_file = Path(str(meta_file).replace(".meta.json", ".json"))
                    if data_file.exists():
                        data_file.unlink(missing_ok=True)
                    meta_file.unlink(missing_ok=True)
                    removed += 1
            except Exception:
                continue
        if removed > 0:
            import logging
            logging.getLogger(__name__).info("Cache cleanup: removed %d expired files", removed)
    except Exception:
        pass


_cleanup()
