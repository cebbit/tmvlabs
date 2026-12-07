-- Reference PostgreSQL schema for TMV Labs raw append-only agent memory.
-- Requires PostgreSQL 12+ and pg_trgm extension.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS memory_events (
    id BIGSERIAL PRIMARY KEY,
    ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    entity_id TEXT NOT NULL CHECK (length(btrim(entity_id)) > 0),
    source TEXT NOT NULL CHECK (length(btrim(source)) > 0),
    role TEXT NOT NULL CHECK (length(btrim(role)) > 0),
    text TEXT NOT NULL,
    meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    search_tsv TSVECTOR GENERATED ALWAYS AS (
        to_tsvector('russian', replace(replace(text, 'ё', 'е'), 'Ё', 'Е'))
        || to_tsvector('simple', replace(replace(text, 'ё', 'е'), 'Ё', 'Е'))
    ) STORED
);

CREATE INDEX IF NOT EXISTS idx_memory_events_entity_id_id
    ON memory_events (entity_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_memory_events_entity_source_role_id
    ON memory_events (entity_id, source, role, id DESC);

CREATE INDEX IF NOT EXISTS idx_memory_events_search_tsv
    ON memory_events USING GIN (search_tsv);

CREATE INDEX IF NOT EXISTS idx_memory_events_text_trgm
    ON memory_events USING GIN (
        lower(replace(replace(text, 'ё', 'е'), 'Ё', 'Е')) gin_trgm_ops
    );

CREATE OR REPLACE FUNCTION prevent_memory_events_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'memory_events is append-only: % is forbidden', TG_OP;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgname = 'trg_memory_events_no_update_delete'
          AND tgrelid = 'memory_events'::regclass
    ) THEN
        CREATE TRIGGER trg_memory_events_no_update_delete
        BEFORE UPDATE OR DELETE ON memory_events
        FOR EACH ROW
        EXECUTE FUNCTION prevent_memory_events_mutation();
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS entity_cards (
    entity_id TEXT PRIMARY KEY CHECK (length(btrim(entity_id)) > 0),
    display_name TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    facts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
