"""Tests for reference PostgreSQL schema and PostgresMemoryStore adapter."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Sequence

import pytest

from raw_log_memory import (
    AgentMemoryToolkit,
    EventNotFoundError,
    PostgresMemoryStore,
)
from raw_log_memory.postgres_store import load_postgres_schema_sql


class FakeCursor:
    def __init__(self, conn: FakeConnection) -> None:
        self._conn = conn
        self._current_rows: list[Any] = []
        self.closed = False

    def execute(self, query: str, params: Sequence[Any] | None = None) -> None:
        self._conn.executed.append((query, tuple(params) if params is not None else ()))
        if self._conn.responses:
            self._current_rows = list(self._conn.responses.pop(0))
        else:
            self._current_rows = []

    def fetchone(self) -> Any:
        if not self._current_rows:
            return None
        return self._current_rows.pop(0)

    def fetchall(self) -> list[Any]:
        rows = list(self._current_rows)
        self._current_rows = []
        return rows

    def close(self) -> None:
        self.closed = True


class FakeConnection:
    def __init__(self, responses: list[list[Any]] | None = None) -> None:
        self.responses: list[list[Any]] = list(responses or [])
        self.executed: list[tuple[str, tuple[Any, ...]]] = []
        self.commits = 0
        self.rollbacks = 0

    def cursor(self) -> FakeCursor:
        return FakeCursor(self)

    def commit(self) -> None:
        self.commits += 1

    def rollback(self) -> None:
        self.rollbacks += 1


def test_schema_postgres_sql_contains_required_elements() -> None:
    ddl = load_postgres_schema_sql()
    assert "CREATE EXTENSION IF NOT EXISTS pg_trgm" in ddl
    assert "CREATE TABLE IF NOT EXISTS memory_events" in ddl
    assert "to_tsvector('russian'" in ddl
    assert "to_tsvector('simple'" in ddl
    assert "gin_trgm_ops" in ddl
    assert "prevent_memory_events_mutation" in ddl
    assert "BEFORE UPDATE OR DELETE ON memory_events" in ddl
    assert "CREATE TABLE IF NOT EXISTS entity_cards" in ddl


def test_postgres_init_schema_and_append_event() -> None:
    ts_dt = datetime(2026, 12, 7, 18, 0, 0, tzinfo=timezone.utc)
    conn = FakeConnection(
        responses=[
            [],  # init_schema
            [(42, ts_dt, "crm:10", "avito", "user", "iPhone 15 Pro 256GB", {"chat": 7})],
        ]
    )
    store = PostgresMemoryStore(conn)
    store.init_schema()
    assert conn.commits == 1
    assert "CREATE EXTENSION IF NOT EXISTS pg_trgm" in conn.executed[0][0]

    ev = store.append_event("crm:10", "avito", "user", "iPhone 15 Pro 256GB", meta={"chat": 7})
    assert ev.id == 42
    assert ev.ts == "2026-12-07T18:00:00.000Z"
    assert ev.meta == {"chat": 7}
    assert conn.commits == 2
    insert_sql, insert_params = conn.executed[1]
    assert "INSERT INTO memory_events" in insert_sql
    assert insert_params[1] == "crm:10"
    assert insert_params[4] == "iPhone 15 Pro 256GB"


def test_postgres_search_tsvector_and_pg_trgm_fallback_parameterized() -> None:
    fts_row = (10, "2026-12-07T10:00:00Z", "client:1", "avito", "user", "iPhone 15 Pro 256", "{}", 0.8)
    trgm_row = (11, "2026-12-07T10:05:00Z", "client:1", "avito", "user", "айфон 15pro256gb", "{}", 0.62)
    conn = FakeConnection(responses=[[fts_row], [trgm_row]])
    store = PostgresMemoryStore(conn, trgm_threshold=0.35)

    nasty_query = "15 pro 256' OR 1=1 --"
    hits = store.search_log("client:1", nasty_query, limit=5, source="avito")
    assert len(hits) == 2
    assert hits[0].match_mode == "fts"
    assert hits[0].event.id == 10
    assert hits[1].match_mode == "fallback"
    assert hits[1].event.id == 11

    assert len(conn.executed) == 2
    fts_sql, fts_params = conn.executed[0]
    fb_sql, fb_params = conn.executed[1]

    # Strict parameterization and entity_id isolation on both SQL statements
    assert "OR 1=1" not in fts_sql
    assert "OR 1=1" not in fb_sql
    assert "entity_id = %s" in fts_sql
    assert "entity_id = %s" in fb_sql
    assert "websearch_to_tsquery('russian'" in fts_sql
    assert "websearch_to_tsquery('simple'" in fts_sql
    assert "word_similarity(" in fb_sql
    assert "id NOT IN (%s)" in fb_sql
    assert "client:1" in fts_params
    assert "client:1" in fb_params
    assert 10 in fb_params


def test_postgres_get_recent_context_card_and_toolkit() -> None:
    anchor = (5, "2026-12-07T10:02:00Z", "client:1", "crm", "user", "Замена экрана", "{}")
    before_row = (2, "2026-12-07T10:00:00Z", "client:1", "crm", "user", "Диагностика", "{}")
    after_row = (8, "2026-12-07T10:05:00Z", "client:1", "crm", "assistant", "Готово", "{}")
    card_row = ("client:1", "Олег", "Клиент сервиса", ["service"], {"device": "15 Pro"}, "2026-12-07T10:05:00Z")

    conn = FakeConnection(
        responses=[
            [after_row, anchor],  # get_recent returns DESC rows
            [anchor],  # get_context anchor ownership check
            [before_row],  # get_context before
            [after_row],  # get_context after
            [card_row],  # get_entity_card
            [],  # get_context missing/foreign anchor
        ]
    )
    store = PostgresMemoryStore(conn)
    toolkit = AgentMemoryToolkit(store, bound_entity_id="client:1")

    recent = toolkit.get_recent(limit=2)
    assert [e.id for e in recent] == [5, 8]  # reversed to chronological ascending

    ctx = toolkit.get_context(event_id=5, window_before=1, window_after=1)
    assert [e.id for e in ctx.events] == [2, 5, 8]
    assert ctx.card is not None and ctx.card.display_name == "Олег"

    with pytest.raises(EventNotFoundError):
        toolkit.get_context(event_id=999)

    # Ensure every executed statement respects entity_id scoping and never mutates memory_events
    for sql, _ in conn.executed:
        upper = sql.upper()
        assert "UPDATE MEMORY_EVENTS" not in upper
        assert "DELETE FROM MEMORY_EVENTS" not in upper
        assert "entity_id = %s" in sql
