"""Reference PostgreSQL (tsvector + pg_trgm) adapter for raw append-only agent memory."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Mapping, Protocol, Sequence

from .models import (
    ContextWindow,
    EntityCard,
    EventNotFoundError,
    MemoryEvent,
    SearchHit,
    deserialize_meta,
    deserialize_tags,
    format_timestamp,
    normalize_text,
    serialize_meta,
    tokenize_alnum,
    utc_now_iso,
    validate_entity_id,
    validate_int,
    validate_required_label,
)
from .sqlite_store import _escape_like, _make_snippet

SCHEMA_POSTGRES_PATH = Path(__file__).resolve().parent / "schema_postgres.sql"


class DBAPICursor(Protocol):
    def execute(self, query: str, params: Sequence[Any] | None = None) -> Any: ...
    def fetchone(self) -> Any: ...
    def fetchall(self) -> list[Any]: ...
    def close(self) -> Any: ...


class DBAPIConnection(Protocol):
    def cursor(self) -> DBAPICursor: ...
    def commit(self) -> Any: ...
    def rollback(self) -> Any: ...


def load_postgres_schema_sql() -> str:
    """Return reference PostgreSQL DDL from schema_postgres.sql."""
    return SCHEMA_POSTGRES_PATH.read_text(encoding="utf-8")


class PostgresMemoryStore:
    """Reference Postgres adapter using tsvector (russian + simple) and pg_trgm fallback.

    Accepts any DB-API 2.0 connection (psycopg v3, psycopg2, or test double)
    so this template has zero mandatory third-party dependencies at import time.
    """

    def __init__(
        self,
        conn: DBAPIConnection,
        *,
        trgm_threshold: float = 0.3,
    ) -> None:
        if not isinstance(trgm_threshold, (int, float)) or isinstance(trgm_threshold, bool):
            raise ValueError("trgm_threshold must be a float in (0, 1]")
        if not (0.0 < float(trgm_threshold) <= 1.0):
            raise ValueError("trgm_threshold must be in (0, 1]")
        self._conn = conn
        self._trgm_threshold = float(trgm_threshold)

    def init_schema(self) -> None:
        """Apply idempotent schema_postgres.sql (extensions, tables, indexes, triggers)."""
        ddl = load_postgres_schema_sql()
        cur = self._conn.cursor()
        try:
            cur.execute(ddl)
            self._conn.commit()
        except Exception:
            self._conn.rollback()
            raise
        finally:
            cur.close()

    @staticmethod
    def _tuple_to_event(row: Sequence[Any]) -> MemoryEvent:
        return MemoryEvent(
            id=int(row[0]),
            ts=format_timestamp(row[1]),
            entity_id=str(row[2]),
            source=str(row[3]),
            role=str(row[4]),
            text=str(row[5]),
            meta=deserialize_meta(row[6]),
        )

    @staticmethod
    def _tuple_to_card(row: Sequence[Any]) -> EntityCard:
        return EntityCard(
            entity_id=str(row[0]),
            display_name=str(row[1]),
            summary=str(row[2]),
            tags=deserialize_tags(row[3]),
            facts=deserialize_meta(row[4]),
            updated_at=format_timestamp(row[5]),
        )

    @staticmethod
    def _build_filter_clause(
        entity_id: str,
        source: str | None = None,
        role: str | None = None,
    ) -> tuple[str, list[Any]]:
        clauses = ["entity_id = %s"]
        params: list[Any] = [entity_id]
        if source is not None:
            clauses.append("source = %s")
            params.append(validate_required_label(source, "source"))
        if role is not None:
            clauses.append("role = %s")
            params.append(validate_required_label(role, "role"))
        return " AND ".join(clauses), params

    def append_event(
        self,
        entity_id: str,
        source: str,
        role: str,
        text: str,
        meta: Mapping[str, Any] | None = None,
        ts: str | None = None,
    ) -> MemoryEvent:
        """Append one raw event into PostgreSQL with 0 LLM calls."""
        clean_entity = validate_entity_id(entity_id)
        clean_source = validate_required_label(source, "source")
        clean_role = validate_required_label(role, "role")
        if not isinstance(text, str):
            raise TypeError("text must be a string")
        event_ts = format_timestamp(ts) if ts is not None else utc_now_iso()
        meta_json = serialize_meta(meta)

        cur = self._conn.cursor()
        try:
            cur.execute(
                """
                INSERT INTO memory_events (ts, entity_id, source, role, text, meta_json)
                VALUES (%s, %s, %s, %s, %s, %s::jsonb)
                RETURNING id, ts, entity_id, source, role, text, meta_json
                """,
                (event_ts, clean_entity, clean_source, clean_role, text, meta_json),
            )
            row = cur.fetchone()
            self._conn.commit()
        except Exception:
            self._conn.rollback()
            raise
        finally:
            cur.close()

        if row is None:
            raise RuntimeError("INSERT INTO memory_events did not return a row")
        return self._tuple_to_event(row)

    def search_log(
        self,
        entity_id: str,
        query: str,
        limit: int = 10,
        source: str | None = None,
        role: str | None = None,
    ) -> list[SearchHit]:
        """Search events strictly inside entity_id using tsvector + pg_trgm fallback."""
        clean_entity = validate_entity_id(entity_id)
        checked_limit = validate_int(limit, "limit", min_value=1, max_value=500)
        if not isinstance(query, str):
            raise ValueError("query must be a string")
        query_norm = normalize_text(query).strip()
        if not query_norm:
            return []

        tokens = tokenize_alnum(query_norm)
        where_sql, filter_params = self._build_filter_clause(clean_entity, source, role)
        hits: list[SearchHit] = []
        seen_ids: list[int] = []

        cur = self._conn.cursor()
        try:
            # 1) Primary full-text query using both russian and simple configs.
            cur.execute(
                f"""
                WITH q AS (
                    SELECT (
                        websearch_to_tsquery('russian', %s)
                        || websearch_to_tsquery('simple', %s)
                    ) AS tsq
                )
                SELECT e.id, e.ts, e.entity_id, e.source, e.role, e.text, e.meta_json,
                       ts_rank_cd(e.search_tsv, q.tsq) AS score
                FROM memory_events AS e, q
                WHERE {where_sql}
                  AND e.search_tsv @@ q.tsq
                ORDER BY score DESC, e.id DESC
                LIMIT %s
                """,
                (query_norm, query_norm, *filter_params, checked_limit),
            )
            for row in cur.fetchall():
                event = self._tuple_to_event(row)
                score = float(row[7]) if len(row) > 7 and row[7] is not None else 1.0
                hits.append(
                    SearchHit(
                        event=event,
                        score=score,
                        match_mode="fts",
                        snippet=_make_snippet(event.text, tokens),
                    )
                )
                seen_ids.append(event.id)

            # 2) Substring + pg_trgm fallback when tsvector returned fewer than limit.
            if len(hits) < checked_limit:
                remaining = checked_limit - len(hits)
                like_pattern = f"%{_escape_like(query_norm)}%"
                exclude_sql = ""
                exclude_params: list[Any] = []
                if seen_ids:
                    placeholders = ", ".join(["%s"] * len(seen_ids))
                    exclude_sql = f" AND id NOT IN ({placeholders})"
                    exclude_params = list(seen_ids)

                cur.execute(
                    f"""
                    SELECT id, ts, entity_id, source, role, text, meta_json,
                           GREATEST(
                               word_similarity(%s, lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е'))),
                               CASE
                                   WHEN lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е')) LIKE %s ESCAPE '\\'
                                   THEN 0.95
                                   ELSE 0.0
                               END
                           ) AS score
                    FROM memory_events
                    WHERE {where_sql}{exclude_sql}
                      AND (
                          lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е')) LIKE %s ESCAPE '\\'
                          OR word_similarity(%s, lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е'))) >= %s
                      )
                    ORDER BY score DESC, id DESC
                    LIMIT %s
                    """,
                    (
                        query_norm,
                        like_pattern,
                        *filter_params,
                        *exclude_params,
                        like_pattern,
                        query_norm,
                        self._trgm_threshold,
                        remaining,
                    ),
                )
                for row in cur.fetchall():
                    event = self._tuple_to_event(row)
                    if event.id in seen_ids:
                        continue
                    score = float(row[7]) if len(row) > 7 and row[7] is not None else 0.5
                    hits.append(
                        SearchHit(
                            event=event,
                            score=score,
                            match_mode="fallback",
                            snippet=_make_snippet(event.text, tokens),
                        )
                    )
                    seen_ids.append(event.id)
        finally:
            cur.close()

        return hits[:checked_limit]

    def get_recent(
        self,
        entity_id: str,
        limit: int = 20,
        before_id: int | None = None,
        source: str | None = None,
        role: str | None = None,
    ) -> list[MemoryEvent]:
        """Return up to limit most recent events for entity_id in chronological order."""
        clean_entity = validate_entity_id(entity_id)
        checked_limit = validate_int(limit, "limit", min_value=1, max_value=500)
        where_sql, params = self._build_filter_clause(clean_entity, source, role)
        if before_id is not None:
            checked_before = validate_int(before_id, "before_id", min_value=1)
            where_sql = f"{where_sql} AND id < %s"
            params.append(checked_before)

        cur = self._conn.cursor()
        try:
            cur.execute(
                f"""
                SELECT id, ts, entity_id, source, role, text, meta_json
                FROM memory_events
                WHERE {where_sql}
                ORDER BY id DESC
                LIMIT %s
                """,
                (*params, checked_limit),
            )
            rows = cur.fetchall()
        finally:
            cur.close()

        events = [self._tuple_to_event(row) for row in rows]
        events.reverse()
        return events

    def get_context(
        self,
        entity_id: str,
        event_id: int,
        window_before: int = 3,
        window_after: int = 3,
        include_card: bool = True,
    ) -> ContextWindow:
        """Return anchor event and neighbors strictly within entity_id."""
        clean_entity = validate_entity_id(entity_id)
        checked_event_id = validate_int(event_id, "event_id", min_value=1)
        checked_before = validate_int(window_before, "window_before", min_value=0, max_value=100)
        checked_after = validate_int(window_after, "window_after", min_value=0, max_value=100)
        if not isinstance(include_card, bool):
            raise ValueError("include_card must be a boolean")

        cur = self._conn.cursor()
        try:
            cur.execute(
                """
                SELECT id, ts, entity_id, source, role, text, meta_json
                FROM memory_events
                WHERE id = %s AND entity_id = %s
                """,
                (checked_event_id, clean_entity),
            )
            anchor_row = cur.fetchone()
            if anchor_row is None:
                raise EventNotFoundError(
                    f"Event {checked_event_id} not found for entity_id={clean_entity!r}"
                )

            before_rows: list[Any] = []
            if checked_before > 0:
                cur.execute(
                    """
                    SELECT id, ts, entity_id, source, role, text, meta_json
                    FROM memory_events
                    WHERE entity_id = %s AND id < %s
                    ORDER BY id DESC
                    LIMIT %s
                    """,
                    (clean_entity, checked_event_id, checked_before),
                )
                before_rows = cur.fetchall()

            after_rows: list[Any] = []
            if checked_after > 0:
                cur.execute(
                    """
                    SELECT id, ts, entity_id, source, role, text, meta_json
                    FROM memory_events
                    WHERE entity_id = %s AND id > %s
                    ORDER BY id ASC
                    LIMIT %s
                    """,
                    (clean_entity, checked_event_id, checked_after),
                )
                after_rows = cur.fetchall()
        finally:
            cur.close()

        card = self.get_entity_card(clean_entity) if include_card else None
        return ContextWindow(
            entity_id=clean_entity,
            anchor=self._tuple_to_event(anchor_row),
            before=tuple(self._tuple_to_event(row) for row in reversed(before_rows)),
            after=tuple(self._tuple_to_event(row) for row in after_rows),
            card=card,
        )

    def get_entity_card(self, entity_id: str) -> EntityCard | None:
        """Fetch lightweight structured card for entity_id."""
        clean_entity = validate_entity_id(entity_id)
        cur = self._conn.cursor()
        try:
            cur.execute(
                """
                SELECT entity_id, display_name, summary, tags_json, facts_json, updated_at
                FROM entity_cards
                WHERE entity_id = %s
                """,
                (clean_entity,),
            )
            row = cur.fetchone()
        finally:
            cur.close()
        return self._tuple_to_card(row) if row is not None else None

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
        clean_entity = validate_entity_id(entity_id)
        if not isinstance(display_name, str) or not isinstance(summary, str):
            raise TypeError("display_name and summary must be strings")
        clean_tags = deserialize_tags(tags)
        tags_json = json.dumps(list(clean_tags), ensure_ascii=False, separators=(",", ":"))
        facts_json = serialize_meta(facts)
        card_ts = format_timestamp(updated_at) if updated_at is not None else utc_now_iso()

        cur = self._conn.cursor()
        try:
            cur.execute(
                """
                INSERT INTO entity_cards (entity_id, display_name, summary, tags_json, facts_json, updated_at)
                VALUES (%s, %s, %s, %s::jsonb, %s::jsonb, %s)
                ON CONFLICT (entity_id) DO UPDATE SET
                    display_name = EXCLUDED.display_name,
                    summary = EXCLUDED.summary,
                    tags_json = EXCLUDED.tags_json,
                    facts_json = EXCLUDED.facts_json,
                    updated_at = EXCLUDED.updated_at
                RETURNING entity_id, display_name, summary, tags_json, facts_json, updated_at
                """,
                (clean_entity, display_name, summary, tags_json, facts_json, card_ts),
            )
            row = cur.fetchone()
            self._conn.commit()
        except Exception:
            self._conn.rollback()
            raise
        finally:
            cur.close()

        if row is not None:
            return self._tuple_to_card(row)
        return EntityCard(
            entity_id=clean_entity,
            display_name=display_name,
            summary=summary,
            tags=clean_tags,
            facts=deserialize_meta(facts_json),
            updated_at=card_ts,
        )
