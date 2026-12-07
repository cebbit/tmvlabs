"""Isolated opt-in append-only event logging for TMV Labs demo audit bot.

Logging stays disabled unless TMVLABS_DEMO_EVENT_LOG_DB is set so prod
deployments with ProtectSystem=strict are never impacted unless opted in.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path
import sys
import threading
from typing import Any, Mapping

logger = logging.getLogger(__name__)

ENV_LOG_DB_PATH = "TMVLABS_DEMO_EVENT_LOG_DB"
_FORBIDDEN_META_KEYS = frozenset({"token", "bot_token", "secret", "password", "api_key", "env"})

_lock = threading.RLock()
_cached_path: str | None = None
_cached_store: Any = None
_import_warned = False


def _load_sqlite_store_cls():
    global _import_warned
    try:
        from raw_log_memory import SQLiteMemoryStore

        return SQLiteMemoryStore
    except ImportError:
        template_dir = Path(__file__).resolve().parent.parent / "templates" / "raw-log-memory"
        if template_dir.is_dir():
            str_dir = str(template_dir)
            if str_dir not in sys.path:
                sys.path.insert(0, str_dir)
            try:
                from raw_log_memory import SQLiteMemoryStore

                return SQLiteMemoryStore
            except ImportError:
                pass
        if not _import_warned:
            logger.warning("raw_log_memory package unavailable; demo event log disabled")
            _import_warned = True
        return None


def _get_store():
    global _cached_path, _cached_store
    raw_path = os.getenv(ENV_LOG_DB_PATH, "").strip()
    if not raw_path:
        return None

    with _lock:
        if _cached_store is not None and _cached_path == raw_path:
            return _cached_store
        if _cached_store is not None:
            try:
                _cached_store.close()
            except Exception:
                pass
            _cached_store = None
            _cached_path = None

        store_cls = _load_sqlite_store_cls()
        if store_cls is None:
            return None
        _cached_store = store_cls(raw_path)
        _cached_path = raw_path
        return _cached_store


def reset_event_logger() -> None:
    """Close and clear cached SQLite store (used in tests and shutdown)."""
    global _cached_path, _cached_store
    with _lock:
        if _cached_store is not None:
            try:
                _cached_store.close()
            except Exception:
                pass
        _cached_store = None
        _cached_path = None


def _sanitize_meta(meta: Mapping[str, Any] | None) -> dict[str, Any]:
    if not meta:
        return {}
    return {
        str(k): v
        for k, v in meta.items()
        if str(k).strip().lower() not in _FORBIDDEN_META_KEYS
    }


def record_event(
    user_id: int | str | None,
    role: str,
    text: str,
    meta: Mapping[str, Any] | None = None,
) -> bool:
    """Append one non-secret funnel event with 0 LLM calls. Never raises."""
    try:
        store = _get_store()
        if store is None:
            return False
        if user_id is None or not str(user_id).strip():
            return False
        entity_id = f"tg:{str(user_id).strip()}"
        store.append_event(
            entity_id=entity_id,
            source="demo-bot",
            role=role,
            text=text,
            meta=_sanitize_meta(meta),
        )
        return True
    except Exception as exc:
        logger.warning("Demo event log skipped: %s", exc)
        return False
