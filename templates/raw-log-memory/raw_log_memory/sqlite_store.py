"""SQLite FTS5 + substring/typo fallback implementation of append-only agent memory."""
from __future__ import annotations

import json
import math
from pathlib import Path
import sqlite3
import threading
from typing import Any, Mapping, Sequence

from .models import (
    ContextWindow,
    EntityCard,
    EventNotFoundError,
    MemoryEvent,
    SearchHit,
    compact_alnum,
    deserialize_meta,
    deserialize_tags,
    format_timestamp,
    normalize_text,
    serialize_meta,
    split_alpha_digit_tokens,
    tokenize_alnum,
    utc_now_iso,
    validate_entity_id,
    validate_int,
    validate_required_label,
)

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS memory_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    entity_id TEXT NOT NULL CHECK (length(trim(entity_id)) > 0),
    source TEXT NOT NULL CHECK (length(trim(source)) > 0),
    role TEXT NOT NULL CHECK (length(trim(role)) > 0),
    text TEXT NOT NULL,
    meta_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_memory_events_entity_id_id
    ON memory_events (entity_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_memory_events_entity_source_role_id
    ON memory_events (entity_id, source, role, id DESC);

CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_update
BEFORE UPDATE ON memory_events
BEGIN
    SELECT RAISE(ABORT, 'memory_events is append-only: UPDATE is forbidden');
END;

CREATE TRIGGER IF NOT EXISTS trg_memory_events_no_delete
BEFORE DELETE ON memory_events
BEGIN
    SELECT RAISE(ABORT, 'memory_events is append-only: DELETE is forbidden');
END;

CREATE VIRTUAL TABLE IF NOT EXISTS memory_events_fts USING fts5(
    text,
    tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS trg_memory_events_ai
AFTER INSERT ON memory_events
BEGIN
    INSERT INTO memory_events_fts(rowid, text)
    VALUES (NEW.id, replace(replace(NEW.text, 'ё', 'е'), 'Ё', 'Е'));
END;

CREATE TABLE IF NOT EXISTS entity_cards (
    entity_id TEXT PRIMARY KEY CHECK (length(trim(entity_id)) > 0),
    display_name TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    facts_json TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
);
"""


def _damerau_levenshtein_bounded(a: str, b: str, max_dist: int) -> int:
    """Compute Damerau-Levenshtein distance up to max_dist (+1 if exceeded)."""
    if a == b:
        return 0
    la, lb = len(a), len(b)
    if abs(la - lb) > max_dist:
        return max_dist + 1
    if la == 0:
        return lb
    if lb == 0:
        return la

    prev2 = list(range(lb + 1))
    prev1 = [0] * (lb + 1)
    curr = [0] * (lb + 1)

    for i in range(1, la + 1):
        curr[0] = i
        row_min = i
        ca = a[i - 1]
        for j in range(1, lb + 1):
            cb = b[j - 1]
            cost = 0 if ca == cb else 1
            best = min(
                prev1[j] + 1 if i > 1 else prev2[j] + 1,
                curr[j - 1] + 1,
                (prev1[j - 1] if i > 1 else prev2[j - 1]) + cost,
            )
            if i > 1 and j > 1 and ca == b[j - 2] and a[i - 2] == cb:
                trans = prev2[j - 2] + 1
                if trans < best:
                    best = trans
            curr[j] = best
            if best < row_min:
                row_min = best
        if row_min > max_dist:
            return max_dist + 1
        if i == 1:
            prev1 = curr[:]
        else:
            prev2, prev1 = prev1, curr[:]
        curr = [0] * (lb + 1)

    return prev1[lb] if la >= 1 else prev2[lb]


def _trigrams(word: str) -> set[str]:
    padded = f"  {word} "
    return {padded[i : i + 3] for i in range(len(padded) - 2)}


def _trigram_dice(a: str, b: str) -> float:
    ta, tb = _trigrams(a), _trigrams(b)
    if not ta or not tb:
        return 0.0
    return (2.0 * len(ta & tb)) / (len(ta) + len(tb))


def _common_prefix_len(a: str, b: str) -> int:
    limit = min(len(a), len(b))
    idx = 0
    while idx < limit and a[idx] == b[idx]:
        idx += 1
    return idx


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _build_fts_query(tokens: Sequence[str]) -> str:
    parts: list[str] = []
    for tok in tokens:
        if tok.isdigit():
            parts.append(f'"{tok}"')
        elif len(tok) >= 3:
            parts.append(f'"{tok}"*')
        else:
            parts.append(f'"{tok}"')
    return " AND ".join(parts)


def _make_snippet(text: str, query_tokens: Sequence[str], max_len: int = 180) -> str:
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_len:
        return cleaned
    norm_cleaned = normalize_text(cleaned)
    pos = -1
    for tok in query_tokens:
        idx = norm_cleaned.find(tok)
        if idx != -1 and (pos == -1 or idx < pos):
            pos = idx
    if pos == -1:
        return cleaned[: max_len - 3].rstrip() + "..."
    start = max(0, pos - max_len // 3)
    end = min(len(cleaned), start + max_len)
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(cleaned) else ""
    return f"{prefix}{cleaned[start:end].strip()}{suffix}"


def _match_single_word_token(
    qtok: str,
    text_norm: str,
    text_words: Sequence[str],
    text_sub_words: Sequence[str],
    text_digits: set[str],
) -> float:
    """Score how well one query token matches normalized event text (0.0 .. 1.0)."""
    if qtok.isdigit():
        # Digits (model numbers, storage sizes, order IDs) require exact numeric chunk match.
        return 1.0 if qtok in text_digits else 0.0

    # Check direct match against full words and alpha/digit sub-tokens.
    candidates = text_words if text_words == text_sub_words else (*text_words, *text_sub_words)
    if qtok in candidates:
        return 1.0

    # Mixed alphanumeric token like "15pro" or "256gb": allow exact split match ("15" + "pro").
    sub_parts = split_alpha_digit_tokens(qtok)
    if len(sub_parts) > 1:
        sub_scores: list[float] = []
        for part in sub_parts:
            if part.isdigit():
                sub_scores.append(1.0 if part in text_digits else 0.0)
            else:
                sub_scores.append(
                    _match_single_word_token(part, text_norm, text_words, text_sub_words, text_digits)
                )
        if all(s > 0.0 for s in sub_scores):
            return 0.92 * (sum(sub_scores) / len(sub_scores))

    # Substring containment for non-digit tokens >= 3 chars (SKUs, stems like "экран" in "экрана").
    if len(qtok) >= 3 and qtok in text_norm:
        return 0.9

    # Morphological prefix match for longer words (especially Russian case endings).
    best = 0.0
    for cand in candidates:
        if cand.isdigit():
            continue
        if len(qtok) >= 3 and cand.startswith(qtok):
            best = max(best, 0.88)
            continue
        if len(cand) >= 4 and qtok.startswith(cand) and (len(qtok) - len(cand)) <= 3:
            best = max(best, 0.84)
            continue
        if len(qtok) >= 5 and len(cand) >= 5:
            pref = _common_prefix_len(qtok, cand)
            min_len = min(len(qtok), len(cand))
            if pref >= max(4, min_len - 2) and abs(len(qtok) - len(cand)) <= 3:
                best = max(best, 0.82)
                continue

        # Bounded Damerau-Levenshtein for short/medium typos (e.g. "prp" -> "pro", "pr0" -> "pro").
        if len(qtok) >= 3 and len(cand) >= 3:
            max_dist = 1 if min(len(qtok), len(cand)) <= 5 else 2
            dist = _damerau_levenshtein_bounded(qtok, cand, max_dist)
            if dist <= max_dist:
                sim = 1.0 - (dist / max(len(qtok), len(cand)))
                best = max(best, 0.72 * sim + 0.15)
                continue

        # Trigram similarity for longer Russian/Latin words with typos.
        if len(qtok) >= 5 and len(cand) >= 5:
            dice = _trigram_dice(qtok, cand)
            if dice >= 0.58:
                best = max(best, 0.75 * dice)

    return best


def _score_fallback_text(query_norm: str, query_compact: str, query_tokens: Sequence[str], text: str) -> float:
    """Compute fallback relevance score in [0.0, 1.0] for one candidate text."""
    text_norm = normalize_text(text)
    text_compact = compact_alnum(text)
    text_words = tokenize_alnum(text)
    text_sub_tokens = split_alpha_digit_tokens(text)
    text_digits = {tok for tok in text_sub_tokens if tok.isdigit()}
    text_sub_words = [tok for tok in text_sub_tokens if not tok.isdigit()]

    # Pure numeric tokens in the query must all match exact numeric chunks (prevents 15 <-> 14).
    required_digits = [tok for tok in query_tokens if tok.isdigit()]
    for dtok in required_digits:
        if dtok not in text_digits:
            return 0.0

    # Compact exact phrase match (e.g. "15 pro 256" <-> "15Pro256GB", "A-2848" <-> "A2848").
    if len(query_compact) >= 3 and query_compact in text_compact:
        if query_norm in text_norm:
            return 0.98
        return 0.94

    if not query_tokens:
        return 0.9 if query_norm and query_norm in text_norm else 0.0

    scores = [
        _match_single_word_token(tok, text_norm, text_words, text_sub_words, text_digits)
        for tok in query_tokens
    ]
    matched_count = sum(1 for s in scores if s > 0.0)
    if matched_count == 0:
        return 0.0

    required_matches = len(query_tokens) if len(query_tokens) <= 2 else math.ceil(len(query_tokens) * 0.7)
    if matched_count < required_matches:
        return 0.0

    coverage = matched_count / len(query_tokens)
    avg_matched = sum(s for s in scores if s > 0.0) / matched_count
    bonus = 0.08 if matched_count == len(query_tokens) else 0.0
    return min(0.95, 0.55 * coverage + 0.37 * avg_matched + bonus)


class SQLiteMemoryStore:
    """Append-only raw event store backed by SQLite FTS5 + substring/typo fallback."""

    def __init__(
        self,
        db_path: str | Path = ":memory:",
        *,
        fallback_scan_limit: int = 5000,
    ) -> None:
        self._db_path = str(db_path)
        self._fallback_scan_limit = validate_int(
            fallback_scan_limit, "fallback_scan_limit", min_value=1, max_value=100000
        )
        self._lock = threading.RLock()
        if self._db_path != ":memory:":
            Path(self._db_path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(self._db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        with self._lock:
            self._configure_connection()
            self._conn.executescript(_SCHEMA_SQL)
            self._conn.commit()

    def _configure_connection(self) -> None:
        self._conn.execute("PRAGMA busy_timeout = 5000")
        self._conn.execute("PRAGMA foreign_keys = ON")
        if self._db_path != ":memory:":
            self._conn.execute("PRAGMA journal_mode = WAL")
            self._conn.execute("PRAGMA synchronous = NORMAL")

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def __enter__(self) -> SQLiteMemoryStore:
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()

    @staticmethod
    def _row_to_event(row: sqlite3.Row) -> MemoryEvent:
        return MemoryEvent(
            id=int(row["id"]),
            ts=str(row["ts"]),
            entity_id=str(row["entity_id"]),
            source=str(row["source"]),
            role=str(row["role"]),
            text=str(row["text"]),
            meta=deserialize_meta(row["meta_json"]),
        )

    @staticmethod
    def _row_to_card(row: sqlite3.Row) -> EntityCard:
        return EntityCard(
            entity_id=str(row["entity_id"]),
            display_name=str(row["display_name"]),
            summary=str(row["summary"]),
            tags=deserialize_tags(row["tags_json"]),
            facts=deserialize_meta(row["facts_json"]),
            updated_at=str(row["updated_at"]),
        )

    def append_event(
        self,
        entity_id: str,
        source: str,
        role: str,
        text: str,
        meta: Mapping[str, Any] | None = None,
        ts: str | None = None,
    ) -> MemoryEvent:
        """Insert a raw immutable event with 0 LLM calls."""
        clean_entity = validate_entity_id(entity_id)
        clean_source = validate_required_label(source, "source")
        clean_role = validate_required_label(role, "role")
        if not isinstance(text, str):
            raise TypeError("text must be a string")
        event_ts = format_timestamp(ts) if ts is not None else utc_now_iso()
        meta_json = serialize_meta(meta)

        with self._lock:
            cur = self._conn.execute(
                """
                INSERT INTO memory_events (ts, entity_id, source, role, text, meta_json)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (event_ts, clean_entity, clean_source, clean_role, text, meta_json),
            )
            event_id = int(cur.lastrowid)
            self._conn.commit()

        return MemoryEvent(
            id=event_id,
            ts=event_ts,
            entity_id=clean_entity,
            source=clean_source,
            role=clean_role,
            text=text,
            meta=deserialize_meta(meta_json),
        )

    def _build_filter_clause(
        self,
        entity_id: str,
        source: str | None = None,
        role: str | None = None,
        alias: str = "",
    ) -> tuple[str, list[Any]]:
        prefix = f"{alias}." if alias else ""
        clauses = [f"{prefix}entity_id = ?"]
        params: list[Any] = [entity_id]
        if source is not None:
            clauses.append(f"{prefix}source = ?")
            params.append(validate_required_label(source, "source"))
        if role is not None:
            clauses.append(f"{prefix}role = ?")
            params.append(validate_required_label(role, "role"))
        return " AND ".join(clauses), params

    def search_log(
        self,
        entity_id: str,
        query: str,
        limit: int = 10,
        source: str | None = None,
        role: str | None = None,
    ) -> list[SearchHit]:
        """Search events strictly inside entity_id via FTS5 + substring/typo fallback."""
        clean_entity = validate_entity_id(entity_id)
        checked_limit = validate_int(limit, "limit", min_value=1, max_value=500)
        if not isinstance(query, str):
            raise ValueError("query must be a string")
        query_norm = normalize_text(query).strip()
        if not query_norm:
            return []

        tokens = tokenize_alnum(query_norm)
        query_compact = compact_alnum(query_norm)
        hits: list[SearchHit] = []
        seen_ids: set[int] = set()

        where_sql, filter_params = self._build_filter_clause(clean_entity, source, role, alias="e")

        with self._lock:
            # 1) Primary FTS5 search strictly scoped to entity_id.
            if tokens:
                fts_match = _build_fts_query(tokens)
                try:
                    rows = self._conn.execute(
                        f"""
                        SELECT e.id, e.ts, e.entity_id, e.source, e.role, e.text, e.meta_json,
                               bm25(memory_events_fts) AS rank
                        FROM memory_events_fts
                        JOIN memory_events AS e ON e.id = memory_events_fts.rowid
                        WHERE memory_events_fts MATCH ? AND {where_sql}
                        ORDER BY rank ASC, e.id DESC
                        LIMIT ?
                        """,
                        (fts_match, *filter_params, checked_limit),
                    ).fetchall()
                except sqlite3.OperationalError:
                    rows = []

                for row in rows:
                    event = self._row_to_event(row)
                    raw_rank = float(row["rank"])
                    score = 1.0 / (1.0 + max(0.0, raw_rank))
                    hits.append(
                        SearchHit(
                            event=event,
                            score=score,
                            match_mode="fts",
                            snippet=_make_snippet(event.text, tokens),
                        )
                    )
                    seen_ids.add(event.id)

            if len(hits) >= checked_limit:
                return hits[:checked_limit]

            # 2) Substring + typo fallback strictly scoped to entity_id.
            plain_where, plain_params = self._build_filter_clause(clean_entity, source, role)
            candidates_by_id: dict[int, MemoryEvent] = {}

            # Fast SQL LIKE pre-pass for ASCII/numeric fragments beyond recent scan window.
            ascii_probes = [t for t in tokens if t.isascii() and len(t) >= 3]
            if ascii_probes:
                probe = max(ascii_probes, key=len)
                like_rows = self._conn.execute(
                    f"""
                    SELECT id, ts, entity_id, source, role, text, meta_json
                    FROM memory_events
                    WHERE {plain_where}
                      AND lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е')) LIKE ? ESCAPE '\\'
                    ORDER BY id DESC
                    LIMIT ?
                    """,
                    (*plain_params, f"%{_escape_like(probe)}%", checked_limit * 10),
                ).fetchall()
                for row in like_rows:
                    ev_id = int(row["id"])
                    if ev_id not in seen_ids:
                        candidates_by_id[ev_id] = self._row_to_event(row)

            recent_rows = self._conn.execute(
                f"""
                SELECT id, ts, entity_id, source, role, text, meta_json
                FROM memory_events
                WHERE {plain_where}
                ORDER BY id DESC
                LIMIT ?
                """,
                (*plain_params, self._fallback_scan_limit),
            ).fetchall()
            for row in recent_rows:
                ev_id = int(row["id"])
                if ev_id not in seen_ids and ev_id not in candidates_by_id:
                    candidates_by_id[ev_id] = self._row_to_event(row)

        scored_fallback: list[SearchHit] = []
        for event in candidates_by_id.values():
            score = _score_fallback_text(query_norm, query_compact, tokens, event.text)
            if score > 0.0:
                scored_fallback.append(
                    SearchHit(
                        event=event,
                        score=score,
                        match_mode="fallback",
                        snippet=_make_snippet(event.text, tokens),
                    )
                )

        scored_fallback.sort(key=lambda item: (item.score, item.event.id), reverse=True)
        remaining = checked_limit - len(hits)
        hits.extend(scored_fallback[:remaining])
        return hits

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
            where_sql = f"{where_sql} AND id < ?"
            params.append(checked_before)

        with self._lock:
            rows = self._conn.execute(
                f"""
                SELECT id, ts, entity_id, source, role, text, meta_json
                FROM memory_events
                WHERE {where_sql}
                ORDER BY id DESC
                LIMIT ?
                """,
                (*params, checked_limit),
            ).fetchall()

        events = [self._row_to_event(row) for row in rows]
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
        """Return anchor event and neighboring events strictly within entity_id."""
        clean_entity = validate_entity_id(entity_id)
        checked_event_id = validate_int(event_id, "event_id", min_value=1)
        checked_before = validate_int(window_before, "window_before", min_value=0, max_value=100)
        checked_after = validate_int(window_after, "window_after", min_value=0, max_value=100)
        if not isinstance(include_card, bool):
            raise ValueError("include_card must be a boolean")

        with self._lock:
            anchor_row = self._conn.execute(
                """
                SELECT id, ts, entity_id, source, role, text, meta_json
                FROM memory_events
                WHERE id = ? AND entity_id = ?
                """,
                (checked_event_id, clean_entity),
            ).fetchone()
            if anchor_row is None:
                raise EventNotFoundError(
                    f"Event {checked_event_id} not found for entity_id={clean_entity!r}"
                )

            before_rows: list[sqlite3.Row] = []
            if checked_before > 0:
                before_rows = self._conn.execute(
                    """
                    SELECT id, ts, entity_id, source, role, text, meta_json
                    FROM memory_events
                    WHERE entity_id = ? AND id < ?
                    ORDER BY id DESC
                    LIMIT ?
                    """,
                    (clean_entity, checked_event_id, checked_before),
                ).fetchall()

            after_rows: list[sqlite3.Row] = []
            if checked_after > 0:
                after_rows = self._conn.execute(
                    """
                    SELECT id, ts, entity_id, source, role, text, meta_json
                    FROM memory_events
                    WHERE entity_id = ? AND id > ?
                    ORDER BY id ASC
                    LIMIT ?
                    """,
                    (clean_entity, checked_event_id, checked_after),
                ).fetchall()

            card = self.get_entity_card(clean_entity) if include_card else None

        before_events = tuple(self._row_to_event(row) for row in reversed(before_rows))
        after_events = tuple(self._row_to_event(row) for row in after_rows)
        return ContextWindow(
            entity_id=clean_entity,
            anchor=self._row_to_event(anchor_row),
            before=before_events,
            after=after_events,
            card=card,
        )

    def get_entity_card(self, entity_id: str) -> EntityCard | None:
        """Fetch lightweight structured card for entity_id."""
        clean_entity = validate_entity_id(entity_id)
        with self._lock:
            row = self._conn.execute(
                """
                SELECT entity_id, display_name, summary, tags_json, facts_json, updated_at
                FROM entity_cards
                WHERE entity_id = ?
                """,
                (clean_entity,),
            ).fetchone()
        return self._row_to_card(row) if row is not None else None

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

        with self._lock:
            self._conn.execute(
                """
                INSERT INTO entity_cards (entity_id, display_name, summary, tags_json, facts_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(entity_id) DO UPDATE SET
                    display_name = excluded.display_name,
                    summary = excluded.summary,
                    tags_json = excluded.tags_json,
                    facts_json = excluded.facts_json,
                    updated_at = excluded.updated_at
                """,
                (clean_entity, display_name, summary, tags_json, facts_json, card_ts),
            )
            self._conn.commit()

        return EntityCard(
            entity_id=clean_entity,
            display_name=display_name,
            summary=summary,
            tags=clean_tags,
            facts=deserialize_meta(facts_json),
            updated_at=card_ts,
        )
