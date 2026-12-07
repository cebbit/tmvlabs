"""Unified store protocol and read-only agent toolkit interface."""
from __future__ import annotations

from typing import Any, Mapping, Protocol, Sequence, runtime_checkable

from .models import (
    ContextWindow,
    EntityCard,
    InvalidEntityError,
    MemoryEvent,
    SearchHit,
    validate_entity_id,
    validate_int,
)

READ_ONLY_TOOL_NAMES = ("search_log", "get_recent", "get_context")


@runtime_checkable
class MemoryStore(Protocol):
    """Unified storage interface implemented by SQLite and Postgres adapters."""

    def append_event(
        self,
        entity_id: str,
        source: str,
        role: str,
        text: str,
        meta: Mapping[str, Any] | None = None,
        ts: str | None = None,
    ) -> MemoryEvent:
        """Append one raw event without LLM calls. Must be strictly append-only."""
        ...

    def search_log(
        self,
        entity_id: str,
        query: str,
        limit: int = 10,
        source: str | None = None,
        role: str | None = None,
    ) -> list[SearchHit]:
        """Full-text search with substring/fuzzy fallback strictly within entity_id."""
        ...

    def get_recent(
        self,
        entity_id: str,
        limit: int = 20,
        before_id: int | None = None,
        source: str | None = None,
        role: str | None = None,
    ) -> list[MemoryEvent]:
        """Return latest events for entity_id in chronological order."""
        ...

    def get_context(
        self,
        entity_id: str,
        event_id: int,
        window_before: int = 3,
        window_after: int = 3,
        include_card: bool = True,
    ) -> ContextWindow:
        """Return anchor event with surrounding events strictly within entity_id."""
        ...

    def get_entity_card(self, entity_id: str) -> EntityCard | None:
        """Return lightweight structured card for entity_id if present."""
        ...

    def upsert_entity_card(
        self,
        entity_id: str,
        *,
        display_name: str = "",
        summary: str = "",
        tags: Sequence[str] = (),
        facts: Mapping[str, Any] | None = None,
        updated_at: str | None = None,
    ) -> EntityCard:
        """Create or update lightweight entity card without touching memory_events."""
        ...


class AgentMemoryToolkit:
    """Strict read-only interface exposing 3 agent tools + lightweight entity card.

    This facade intentionally exposes zero mutating methods so an LLM agent can
    inspect history and entity cards without modifying or deleting memory.
    """

    def __init__(
        self,
        store: MemoryStore,
        *,
        bound_entity_id: str | None = None,
        max_limit: int = 50,
        max_window: int = 20,
    ) -> None:
        self._store = store
        self._bound_entity_id = (
            validate_entity_id(bound_entity_id) if bound_entity_id is not None else None
        )
        self._max_limit = validate_int(max_limit, "max_limit", min_value=1, max_value=500)
        self._max_window = validate_int(max_window, "max_window", min_value=0, max_value=100)

    @property
    def bound_entity_id(self) -> str | None:
        return self._bound_entity_id

    def _resolve_entity_id(self, entity_id: str | None) -> str:
        if self._bound_entity_id is not None:
            if entity_id is not None:
                candidate = validate_entity_id(entity_id)
                if candidate != self._bound_entity_id:
                    raise InvalidEntityError(
                        "Cross-entity access denied: toolkit is bound to a single entity_id"
                    )
            return self._bound_entity_id
        return validate_entity_id(entity_id)

    def search_log(
        self,
        entity_id: str | None = None,
        query: str = "",
        *,
        limit: int = 10,
        source: str | None = None,
        role: str | None = None,
    ) -> list[SearchHit]:
        resolved_entity = self._resolve_entity_id(entity_id)
        if not isinstance(query, str):
            raise ValueError("query must be a string")
        checked_limit = validate_int(limit, "limit", min_value=1, max_value=self._max_limit)
        return self._store.search_log(
            resolved_entity,
            query,
            limit=checked_limit,
            source=source,
            role=role,
        )

    def get_recent(
        self,
        entity_id: str | None = None,
        limit: int = 20,
        *,
        before_id: int | None = None,
        source: str | None = None,
        role: str | None = None,
    ) -> list[MemoryEvent]:
        resolved_entity = self._resolve_entity_id(entity_id)
        checked_limit = validate_int(limit, "limit", min_value=1, max_value=self._max_limit)
        checked_before = (
            validate_int(before_id, "before_id", min_value=1) if before_id is not None else None
        )
        return self._store.get_recent(
            resolved_entity,
            limit=checked_limit,
            before_id=checked_before,
            source=source,
            role=role,
        )

    def get_context(
        self,
        entity_id: str | None = None,
        event_id: int | None = None,
        *,
        window_before: int = 3,
        window_after: int = 3,
        include_card: bool = True,
    ) -> ContextWindow:
        resolved_entity = self._resolve_entity_id(entity_id)
        checked_event_id = validate_int(event_id, "event_id", min_value=1)
        checked_before = validate_int(
            window_before, "window_before", min_value=0, max_value=self._max_window
        )
        checked_after = validate_int(
            window_after, "window_after", min_value=0, max_value=self._max_window
        )
        if not isinstance(include_card, bool):
            raise ValueError("include_card must be a boolean")
        return self._store.get_context(
            resolved_entity,
            checked_event_id,
            window_before=checked_before,
            window_after=checked_after,
            include_card=include_card,
        )

    def get_entity_card(self, entity_id: str | None = None) -> EntityCard | None:
        resolved_entity = self._resolve_entity_id(entity_id)
        return self._store.get_entity_card(resolved_entity)

    def get_tool_definitions(self) -> list[dict[str, Any]]:
        """Return OpenAI/Anthropic/Gemini-friendly schemas for the 3 read-only tools."""
        needs_entity = self._bound_entity_id is None
        entity_prop = {
            "entity_id": {
                "type": "string",
                "description": "Strict tenant/client/order identifier.",
            }
        }

        def _schema(props: dict[str, Any], required: list[str]) -> dict[str, Any]:
            full_props = dict(entity_prop) if needs_entity else {}
            full_props.update(props)
            full_req = (["entity_id"] if needs_entity else []) + required
            return {
                "type": "object",
                "properties": full_props,
                "required": full_req,
                "additionalProperties": False,
            }

        return [
            {
                "name": "search_log",
                "description": (
                    "Read-only full-text and fuzzy search across raw history events "
                    "for one entity_id (models, SKUs, Russian text, exact terms)."
                ),
                "parameters": _schema(
                    {
                        "query": {"type": "string", "description": "Search text, model, or SKU."},
                        "limit": {
                            "type": "integer",
                            "minimum": 1,
                            "maximum": self._max_limit,
                            "default": 10,
                        },
                        "source": {"type": "string", "description": "Optional source filter."},
                        "role": {"type": "string", "description": "Optional role filter."},
                    },
                    ["query"],
                ),
            },
            {
                "name": "get_recent",
                "description": (
                    "Read-only fetch of recent chronological events for one entity_id, "
                    "optionally with its lightweight entity card."
                ),
                "parameters": _schema(
                    {
                        "limit": {
                            "type": "integer",
                            "minimum": 1,
                            "maximum": self._max_limit,
                            "default": 20,
                        },
                        "before_id": {"type": "integer", "minimum": 1},
                        "source": {"type": "string"},
                        "role": {"type": "string"},
                        "include_card": {"type": "boolean", "default": False},
                    },
                    [],
                ),
            },
            {
                "name": "get_context",
                "description": (
                    "Read-only fetch of neighboring events before and after event_id "
                    "strictly inside the same entity_id, plus lightweight entity card."
                ),
                "parameters": _schema(
                    {
                        "event_id": {"type": "integer", "minimum": 1},
                        "window_before": {
                            "type": "integer",
                            "minimum": 0,
                            "maximum": self._max_window,
                            "default": 3,
                        },
                        "window_after": {
                            "type": "integer",
                            "minimum": 0,
                            "maximum": self._max_window,
                            "default": 3,
                        },
                        "include_card": {"type": "boolean", "default": True},
                    },
                    ["event_id"],
                ),
            },
        ]

    def call_tool(self, name: str, arguments: Mapping[str, Any] | None = None) -> dict[str, Any]:
        """Dispatch one allowlisted read-only tool call and return JSON-ready dict."""
        if name not in READ_ONLY_TOOL_NAMES:
            raise ValueError(f"Unsupported read-only tool: {name!r}")
        if arguments is None:
            args: dict[str, Any] = {}
        elif isinstance(arguments, Mapping):
            args = dict(arguments)
        else:
            raise ValueError("arguments must be a mapping")

        if name == "search_log":
            allowed = {"entity_id", "query", "limit", "source", "role"}
            unknown = set(args) - allowed
            if unknown:
                raise ValueError(f"Unexpected arguments for search_log: {sorted(unknown)}")
            if "query" not in args:
                raise ValueError("search_log requires 'query'")
            resolved_entity = self._resolve_entity_id(args.get("entity_id"))
            hits = self.search_log(
                resolved_entity,
                args["query"],
                limit=args.get("limit", 10),
                source=args.get("source"),
                role=args.get("role"),
            )
            return {
                "entity_id": resolved_entity,
                "query": args["query"],
                "hits": [hit.to_dict() for hit in hits],
            }

        if name == "get_recent":
            allowed = {"entity_id", "limit", "before_id", "source", "role", "include_card"}
            unknown = set(args) - allowed
            if unknown:
                raise ValueError(f"Unexpected arguments for get_recent: {sorted(unknown)}")
            include_card = args.get("include_card", False)
            if not isinstance(include_card, bool):
                raise ValueError("include_card must be a boolean")
            resolved_entity = self._resolve_entity_id(args.get("entity_id"))
            events = self.get_recent(
                resolved_entity,
                limit=args.get("limit", 20),
                before_id=args.get("before_id"),
                source=args.get("source"),
                role=args.get("role"),
            )
            result: dict[str, Any] = {
                "entity_id": resolved_entity,
                "events": [ev.to_dict() for ev in events],
            }
            if include_card:
                card = self.get_entity_card(resolved_entity)
                result["card"] = card.to_dict() if card is not None else None
            return result

        # get_context
        allowed = {"entity_id", "event_id", "window_before", "window_after", "include_card"}
        unknown = set(args) - allowed
        if unknown:
            raise ValueError(f"Unexpected arguments for get_context: {sorted(unknown)}")
        if "event_id" not in args:
            raise ValueError("get_context requires 'event_id'")
        resolved_entity = self._resolve_entity_id(args.get("entity_id"))
        window = self.get_context(
            resolved_entity,
            args["event_id"],
            window_before=args.get("window_before", 3),
            window_after=args.get("window_after", 3),
            include_card=args.get("include_card", True),
        )
        return window.to_dict()
