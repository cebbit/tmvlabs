"""Core data models, validation, and normalization helpers for raw-log memory."""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import re
from types import MappingProxyType
from typing import Any, Mapping, Sequence


class RawLogMemoryError(Exception):
    """Base error for raw-log agent memory."""


class InvalidEntityError(RawLogMemoryError, ValueError):
    """Raised when entity_id is empty, malformed, or violates tenant scope."""


class AppendOnlyViolationError(RawLogMemoryError):
    """Raised when code attempts to mutate or delete append-only log records."""


class EventNotFoundError(RawLogMemoryError, LookupError):
    """Raised when an event_id does not exist within the requested entity_id."""


_WORD_RE = re.compile(r"[0-9a-zа-я]+", flags=re.UNICODE)
_SPLIT_ALNUM_RE = re.compile(r"[0-9]+|[a-zа-я]+", flags=re.UNICODE)
_NON_ALNUM_RE = re.compile(r"[^0-9a-zа-я]+", flags=re.UNICODE)


def utc_now_iso() -> str:
    """Return current UTC timestamp in compact ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def format_timestamp(value: Any) -> str:
    """Normalize datetime or ISO string timestamp into string."""
    if value is None:
        return utc_now_iso()
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("ts must be a non-empty ISO-8601 string")
        return cleaned
    raise TypeError("ts must be a string or datetime")


def validate_entity_id(entity_id: Any) -> str:
    """Validate strict non-empty partition key entity_id."""
    if not isinstance(entity_id, str):
        raise InvalidEntityError("entity_id must be a non-empty string")
    cleaned = entity_id.strip()
    if not cleaned:
        raise InvalidEntityError("entity_id must be a non-empty string")
    return cleaned


def validate_required_label(value: Any, field_name: str) -> str:
    """Validate non-empty metadata fields such as source and role."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{field_name} must be a non-empty string")
    return value.strip()


def validate_int(value: Any, field_name: str, *, min_value: int = 0, max_value: int | None = None) -> int:
    """Validate integer parameter while rejecting booleans."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{field_name} must be an integer")
    if value < min_value:
        raise ValueError(f"{field_name} must be >= {min_value}")
    if max_value is not None and value > max_value:
        raise ValueError(f"{field_name} must be <= {max_value}")
    return value


def normalize_text(text: str) -> str:
    """Casefold text and fold Cyrillic yo/e for consistent Russian search."""
    return text.casefold().replace("ё", "е")


def compact_alnum(text: str) -> str:
    """Remove punctuation and whitespace from normalized text."""
    return _NON_ALNUM_RE.sub("", normalize_text(text))


def tokenize_alnum(text: str) -> list[str]:
    """Extract normalized alphanumeric tokens (Latin, Cyrillic, digits)."""
    return _WORD_RE.findall(normalize_text(text))


def split_alpha_digit_tokens(text: str) -> list[str]:
    """Split normalized text into contiguous digit and letter chunks."""
    return _SPLIT_ALNUM_RE.findall(normalize_text(text))


def serialize_meta(meta: Mapping[str, Any] | None) -> str:
    """Serialize metadata mapping to deterministic JSON object string."""
    if meta is None:
        return "{}"
    if not isinstance(meta, Mapping):
        raise TypeError("meta must be a mapping or None")
    return json.dumps(dict(meta), ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def deserialize_meta(raw: Any) -> dict[str, Any]:
    """Deserialize JSON string or mapping into plain dict."""
    if raw is None or raw == "":
        return {}
    if isinstance(raw, Mapping):
        return dict(raw)
    if isinstance(raw, str):
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("meta_json must decode to a JSON object")
        return parsed
    raise TypeError("meta_json must be a JSON string or mapping")


def deserialize_tags(raw: Any) -> tuple[str, ...]:
    """Deserialize tags JSON array or sequence into deduplicated tuple of strings."""
    if raw is None or raw == "":
        return ()
    if isinstance(raw, str):
        parsed = json.loads(raw)
    else:
        parsed = raw
    if not isinstance(parsed, Sequence) or isinstance(parsed, (str, bytes)):
        raise ValueError("tags must be a sequence of strings")
    seen: list[str] = []
    for item in parsed:
        if not isinstance(item, str):
            raise ValueError("each tag must be a string")
        cleaned = item.strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    return tuple(seen)


def _freeze_mapping(data: Mapping[str, Any] | None) -> Mapping[str, Any]:
    return MappingProxyType(dict(data or {}))


@dataclass(frozen=True)
class MemoryEvent:
    """Single immutable append-only event belonging to one entity_id."""

    id: int
    ts: str
    entity_id: str
    source: str
    role: str
    text: str
    meta: Mapping[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        object.__setattr__(self, "meta", _freeze_mapping(self.meta))

    @property
    def meta_json(self) -> str:
        return serialize_meta(self.meta)

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "ts": self.ts,
            "entity_id": self.entity_id,
            "source": self.source,
            "role": self.role,
            "text": self.text,
            "meta": dict(self.meta),
        }


@dataclass(frozen=True)
class SearchHit:
    """Search match returned by search_log with match provenance."""

    event: MemoryEvent
    score: float
    match_mode: str
    snippet: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "event": self.event.to_dict(),
            "score": round(float(self.score), 6),
            "match_mode": self.match_mode,
            "snippet": self.snippet,
        }


@dataclass(frozen=True)
class EntityCard:
    """Lightweight structured entity card stored separately from raw events."""

    entity_id: str
    display_name: str = ""
    summary: str = ""
    tags: tuple[str, ...] = ()
    facts: Mapping[str, Any] = field(default_factory=dict)
    updated_at: str = ""

    def __post_init__(self) -> None:
        object.__setattr__(self, "tags", deserialize_tags(self.tags))
        object.__setattr__(self, "facts", _freeze_mapping(self.facts))

    def to_dict(self) -> dict[str, Any]:
        return {
            "entity_id": self.entity_id,
            "display_name": self.display_name,
            "summary": self.summary,
            "tags": list(self.tags),
            "facts": dict(self.facts),
            "updated_at": self.updated_at,
        }


@dataclass(frozen=True)
class ContextWindow:
    """Surrounding events for an anchor event strictly within one entity_id."""

    entity_id: str
    anchor: MemoryEvent
    before: tuple[MemoryEvent, ...] = ()
    after: tuple[MemoryEvent, ...] = ()
    card: EntityCard | None = None

    @property
    def events(self) -> tuple[MemoryEvent, ...]:
        return self.before + (self.anchor,) + self.after

    def to_dict(self) -> dict[str, Any]:
        return {
            "entity_id": self.entity_id,
            "anchor": self.anchor.to_dict(),
            "before": [ev.to_dict() for ev in self.before],
            "after": [ev.to_dict() for ev in self.after],
            "events": [ev.to_dict() for ev in self.events],
            "card": self.card.to_dict() if self.card is not None else None,
        }
