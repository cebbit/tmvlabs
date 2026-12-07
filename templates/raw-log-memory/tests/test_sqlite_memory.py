"""Tests for SQLiteMemoryStore, EntityCard, and AgentMemoryToolkit."""
from __future__ import annotations

import socket
import sqlite3
import urllib.request

import pytest

from raw_log_memory import (
    AgentMemoryToolkit,
    EventNotFoundError,
    InvalidEntityError,
    SQLiteMemoryStore,
)


def test_append_only_schema_and_immutability() -> None:
    store = SQLiteMemoryStore(":memory:")
    try:
        for forbidden in ("update_event", "delete_event", "remove_event", "clear"):
            assert not hasattr(store, forbidden)

        ev = store.append_event(
            entity_id="client:1",
            source="avito",
            role="user",
            text="Нужен iPhone 15 Pro 256GB",
            meta={"chat_id": "a1", "priority": 1},
        )
        assert ev.id == 1
        assert ev.entity_id == "client:1"
        assert ev.source == "avito"
        assert ev.role == "user"
        assert ev.meta == {"chat_id": "a1", "priority": 1}
        assert '"chat_id":"a1"' in ev.meta_json

        # Direct SQL UPDATE and DELETE must be rejected by DB triggers.
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            store._conn.execute("UPDATE memory_events SET text = 'edited' WHERE id = ?", (ev.id,))

        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            store._conn.execute("DELETE FROM memory_events WHERE id = ?", (ev.id,))

        # Original event stays untouched.
        recent = store.get_recent("client:1")
        assert len(recent) == 1
        assert recent[0].text == "Нужен iPhone 15 Pro 256GB"
    finally:
        store.close()


def test_zero_llm_or_network_calls_on_write_and_read(monkeypatch: pytest.MonkeyPatch) -> None:
    def _forbid_network(*args, **kwargs):
        raise AssertionError("Network / LLM call is forbidden during log write/read")

    monkeypatch.setattr(socket, "create_connection", _forbid_network)
    monkeypatch.setattr(urllib.request, "urlopen", _forbid_network)

    with SQLiteMemoryStore(":memory:") as store:
        ev = store.append_event("order:10", "crm", "event", "Принят на замену дисплея A2848")
        hits = store.search_log("order:10", "A2848")
        assert [h.event.id for h in hits] == [ev.id]


def test_russian_search_yo_case_and_morphology() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        e1 = store.append_event("c:ru", "avito", "user", "Есть чёрный чехол и защитная плёнка?")
        e2 = store.append_event("c:ru", "crm", "event", "Требуется замена экрана и аккумулятора")
        e3 = store.append_event("c:ru", "crm", "event", "Поставили новое стекло на дисплее")

        # yo/e folding and case-insensitivity directly in FTS5
        yo_hits = store.search_log("c:ru", "ЧЕРНЫЙ пленка")
        assert [h.event.id for h in yo_hits] == [e1.id]
        assert yo_hits[0].match_mode == "fts"

        # Case-ending inflection handled via Russian stem fallback
        morph_hits = store.search_log("c:ru", "замену экрана")
        assert e2.id in [h.event.id for h in morph_hits]

        # Prefix match on Russian root
        bat_hits = store.search_log("c:ru", "аккумулятор")
        assert [h.event.id for h in bat_hits] == [e2.id]

        # Inflected form "дисплей" finds "дисплее"
        disp_hits = store.search_log("c:ru", "дисплей")
        assert [h.event.id for h in disp_hits] == [e3.id]


def test_models_skus_and_typos_15_pro_256() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        e_exact_gb = store.append_event(
            "shop:1", "avito", "user", "Интересует iPhone 15 Pro 256 ГБ натуральный титан"
        )
        e_joined = store.append_event(
            "shop:1", "avito", "user", "Есть айфон 15pro256gb без ремонта?"
        )
        e_en_gb = store.append_event(
            "shop:1", "telegram", "assistant", "В наличии iPhone 15 Pro 256GB, гарантия магазина."
        )
        e_wrong_model = store.append_event(
            "shop:1", "avito", "user", "Почём iPhone 14 Pro 128GB б/у?"
        )
        e_price_noise = store.append_event(
            "shop:1", "crm", "event", "Ремонт pro серии: цена 25600 руб, срок 150 минут"
        )
        e_sku = store.append_event(
            "shop:1", "crm", "event", "Поступил дисплейный модуль арт. A2848 оригинал"
        )

        # Standard model query hits FTS5 for exact tokens and fallback for joined forms
        hits = store.search_log("shop:1", "15 pro 256", limit=10)
        hit_ids = [h.event.id for h in hits]
        assert e_exact_gb.id in hit_ids
        assert e_joined.id in hit_ids
        assert e_en_gb.id in hit_ids
        assert hits[0].event.id == e_exact_gb.id
        assert hits[0].match_mode == "fts"
        # Wrong model / storage / unrelated prices must NOT match
        assert e_wrong_model.id not in hit_ids
        assert e_price_noise.id not in hit_ids

        # Typo "15 prp 256" and "15 pr0 256" still find 15 Pro 256, never 14 Pro 128
        typo_hits = store.search_log("shop:1", "15 prp 256", limit=10)
        typo_ids = [h.event.id for h in typo_hits]
        assert e_exact_gb.id in typo_ids
        assert e_en_gb.id in typo_ids
        assert e_wrong_model.id not in typo_ids
        assert all(h.match_mode == "fallback" for h in typo_hits)

        zero_typo_ids = [h.event.id for h in store.search_log("shop:1", "15 pr0 256", limit=10)]
        assert e_en_gb.id in zero_typo_ids
        assert e_wrong_model.id not in zero_typo_ids

        # Joined query "15pro 256"
        joined_query_ids = [h.event.id for h in store.search_log("shop:1", "15pro 256", limit=10)]
        assert e_exact_gb.id in joined_query_ids
        assert e_joined.id in joined_query_ids
        assert e_wrong_model.id not in joined_query_ids

        # SKU with hyphen "A-2848" matches "A2848"
        sku_hits = store.search_log("shop:1", "A-2848")
        assert [h.event.id for h in sku_hits] == [e_sku.id]


def test_fts5_special_characters_and_operators_safe() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        ev = store.append_event("c:safe", "avito", "user", "iPhone 15-pro/256: not near OR test")
        for nasty_query in (
            '"unclosed quote',
            "iPhone 15-pro/256: (test)*",
            "OR NOT NEAR AND",
            "*** --- :::",
            "   ",
            "15^pro+256?",
        ):
            res = store.search_log("c:safe", nasty_query)
            assert isinstance(res, list)
        assert [h.event.id for h in store.search_log("c:safe", "15-pro/256")] == [ev.id]


def test_strict_entity_id_isolation_all_operations() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        # Interleave events from client_a and client_b so global IDs are mixed.
        a1 = store.append_event("client_a", "avito", "user", "Привет, ищу 15 pro 256")
        b1 = store.append_event("client_b", "avito", "user", "Секретная скидка для VIP 15 pro 256")
        a2 = store.append_event("client_a", "avito", "assistant", "Есть в наличии за прайс")
        b2 = store.append_event("client_b", "avito", "assistant", "Подтвердили VIP резерв")
        a3 = store.append_event("client_a", "avito", "user", "Отлично, приеду в 18:00")
        b3 = store.append_event("client_b", "avito", "user", "Номер договора B-999")
        a4 = store.append_event("client_a", "avito", "assistant", "Ждём вас в ПроГаджет")

        store.upsert_entity_card("client_a", display_name="Иван", tags=["retail"])
        store.upsert_entity_card("client_b", display_name="Пётр VIP", tags=["vip"])

        # search_log never leaks client_b into client_a
        a_search = store.search_log("client_a", "15 pro 256")
        assert [h.event.id for h in a_search] == [a1.id]
        assert store.search_log("client_a", "VIP") == []
        assert store.search_log("client_a", "B-999") == []

        # get_recent strictly returns client_a events in chronological order
        a_recent = store.get_recent("client_a", limit=10)
        assert [e.id for e in a_recent] == [a1.id, a2.id, a3.id, a4.id]
        assert all(e.entity_id == "client_a" for e in a_recent)

        # get_context around a3 (id=5) must skip interleaved b2 (id=4) and b3 (id=6)
        ctx = store.get_context("client_a", a3.id, window_before=2, window_after=2)
        assert [e.id for e in ctx.before] == [a1.id, a2.id]
        assert ctx.anchor.id == a3.id
        assert [e.id for e in ctx.after] == [a4.id]
        assert all(e.entity_id == "client_a" for e in ctx.events)
        assert ctx.card is not None and ctx.card.display_name == "Иван"

        # Requesting client_b's event_id under client_a must fail without leaking existence
        with pytest.raises(EventNotFoundError):
            store.get_context("client_a", b2.id)

        # Invalid/empty entity_id rejected everywhere
        for bad in ("", "   ", None):
            with pytest.raises(InvalidEntityError):
                store.search_log(bad, "test")  # type: ignore[arg-type]
            with pytest.raises(InvalidEntityError):
                store.get_recent(bad)  # type: ignore[arg-type]
            with pytest.raises(InvalidEntityError):
                store.append_event(bad, "avito", "user", "hi")  # type: ignore[arg-type]


def test_lightweight_entity_card_independent_of_raw_log() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        ev = store.append_event("crm:55", "crm", "event", "Создан заказ на ремонт")
        assert store.get_entity_card("crm:55") is None

        card1 = store.upsert_entity_card(
            "crm:55",
            display_name="Мария",
            summary="iPhone 15 Pro, замена экрана",
            tags=["repair", "urgent", "repair"],
            facts={"device": "iPhone 15 Pro", "warranty": True},
        )
        assert card1.tags == ("repair", "urgent")
        assert card1.facts == {"device": "iPhone 15 Pro", "warranty": True}

        card2 = store.upsert_entity_card(
            "crm:55",
            display_name="Мария К.",
            summary="Готов к выдаче",
            tags=["ready"],
            facts={"device": "iPhone 15 Pro", "status": "ready"},
        )
        assert card2.summary == "Готов к выдаче"
        loaded = store.get_entity_card("crm:55")
        assert loaded == card2

        # Raw log stayed untouched
        recent = store.get_recent("crm:55")
        assert [e.id for e in recent] == [ev.id]

        ctx_no_card = store.get_context("crm:55", ev.id, include_card=False)
        assert ctx_no_card.card is None


def test_read_only_agent_toolkit_contract_and_bound_scope() -> None:
    with SQLiteMemoryStore(":memory:") as store:
        a1 = store.append_event("client_a", "telegram", "user", "Сколько стоит замена экрана 15 pro 256?")
        store.append_event("client_b", "telegram", "user", "Чужой запрос 15 pro 256")
        store.upsert_entity_card("client_a", display_name="Дмитрий", facts={"channel": "telegram"})

        toolkit = AgentMemoryToolkit(store, bound_entity_id="client_a")

        # Strictly read-only: no mutating methods exposed
        for forbidden in ("append_event", "upsert_entity_card", "delete_event", "update_event", "store"):
            assert not hasattr(toolkit, forbidden)

        defs = toolkit.get_tool_definitions()
        assert [d["name"] for d in defs] == ["search_log", "get_recent", "get_context"]
        for d in defs:
            assert "entity_id" not in d["parameters"]["properties"]

        # Valid read-only calls without passing entity_id
        search_res = toolkit.call_tool("search_log", {"query": "15 pro 256"})
        assert search_res["entity_id"] == "client_a"
        assert len(search_res["hits"]) == 1
        assert search_res["hits"][0]["event"]["id"] == a1.id

        recent_res = toolkit.call_tool("get_recent", {"limit": 5, "include_card": True})
        assert len(recent_res["events"]) == 1
        assert recent_res["card"]["display_name"] == "Дмитрий"

        ctx_res = toolkit.call_tool("get_context", {"event_id": a1.id})
        assert ctx_res["anchor"]["id"] == a1.id
        assert ctx_res["card"]["display_name"] == "Дмитрий"

        # Bound toolkit blocks cross-entity attempts
        with pytest.raises(InvalidEntityError):
            toolkit.call_tool("search_log", {"entity_id": "client_b", "query": "15 pro 256"})

        # Unsupported or mutating tool names rejected
        with pytest.raises(ValueError):
            toolkit.call_tool("append_event", {"text": "hack"})
        with pytest.raises(ValueError):
            toolkit.call_tool("search_log", {"query": "test", "limit": True})
        with pytest.raises(ValueError):
            toolkit.call_tool("search_log", {"query": "test", "unexpected": 1})


def test_filters_pagination_and_file_persistence(tmp_path) -> None:
    db_file = tmp_path / "memory.sqlite3"
    with SQLiteMemoryStore(db_file) as store:
        e1 = store.append_event("e:1", "avito", "user", "Первое сообщение по 15 pro 256")
        e2 = store.append_event("e:1", "telegram", "assistant", "Ответ в телеграме 15 pro 256")
        e3 = store.append_event("e:1", "avito", "assistant", "Ответ на авито 15 pro 256")

        avito_only = store.search_log("e:1", "15 pro 256", source="avito")
        assert {h.event.id for h in avito_only} == {e1.id, e3.id}

        user_only = store.get_recent("e:1", role="user")
        assert [e.id for e in user_only] == [e1.id]

        page = store.get_recent("e:1", limit=2, before_id=e3.id)
        assert [e.id for e in page] == [e1.id, e2.id]

    # Reopen from disk and verify persistence + immutability triggers remain active
    with SQLiteMemoryStore(db_file) as reopened:
        assert len(reopened.get_recent("e:1")) == 3
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            reopened._conn.execute("DELETE FROM memory_events WHERE id = 1")
