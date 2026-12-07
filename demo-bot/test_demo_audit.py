"""Tests for both TMV Labs demo audit languages and Telegram keyboards."""
from pathlib import Path
from dataclasses import replace
from types import SimpleNamespace
import asyncio

import pytest
from audit_engine import (
    NICHES, PAINS, VOLUMES, EN_NICHES, EN_PAINS, EN_VOLUMES,
    build_audit, format_telegram_report, get_niches, get_pains, get_volumes,
)
from bot import detect_lang, format_lead_card, kb_niches, kb_pains, kb_volumes, kb_result
import bot as demo_bot


@pytest.mark.parametrize("lang,niches,pains,volumes,currency", [
    ("ru", NICHES, PAINS, VOLUMES, "₽"),
    ("en", EN_NICHES, EN_PAINS, EN_VOLUMES, "$"),
])
def test_all_150_combinations(lang, niches, pains, volumes, currency):
    assert get_niches(lang) is niches
    assert get_pains(lang) is pains
    assert get_volumes(lang) is volumes
    count = 0
    for niche, _ in niches:
        for pain, _ in pains:
            for volume, _, _ in volumes:
                res = build_audit(niche, pain, volume, lang)
                report = format_telegram_report(res)
                for output in (report, res.brief_text, res.tg_url, *res.steps):
                    assert "\u2014" not in output
                    assert "tmv" + "1301" not in output
                assert res.lang == lang
                assert res.tg_url.startswith("https://t.me/cebbit?text=")
                assert res.saved_hours_month >= 8
                assert len(res.steps) == 3
                assert len(report) < 1400
                assert currency in report
                count += 1
    assert count == 75


@pytest.mark.parametrize("arg,code,expected", [
    ("en", "ru", "en"), ("ru", "en", "ru"),
    ("/start en", "ru", "en"), ("/start ru", "en", "ru"),
    (None, "ru", "ru"), (None, "uk", "ru"), (None, "be", "ru"),
    (None, "kk", "ru"), (None, "en", "en"), (None, "de", "en"),
    (None, None, "en"), (None, "ru-RU", "ru"), (None, "ru_RU", "ru"),
])
def test_detect_lang(arg, code, expected):
    assert detect_lang(arg, code) == expected


def test_lead_card_escapes_user_and_brief():
    res = build_audit("shop", "night", "low")
    card = format_lead_card(res, '<script>&"Max"', '<a>&"x"')
    assert "<script>" not in card
    assert "<a>" not in card
    assert "&lt;script&gt;&amp;&quot;Max&quot;" in card
    assert "&lt;a&gt;&amp;&quot;x&quot;" in card
    assert "&lt;script&gt;" in format_lead_card(replace(res, brief_text="<script>"), "A", "B")
    assert "&lt;script&gt;" in format_telegram_report(replace(res, proof_case="<script>"))


def test_lead_callback_success_and_failure(monkeypatch):
    class FakeMessage:
        def __init__(self):
            self.reply_markup = None

        async def edit_reply_markup(self, reply_markup):
            self.reply_markup = reply_markup

    class FakeCallback:
        data = "lead:en:shop:night:low"
        from_user = SimpleNamespace(full_name="<Max>", username="max")

        def __init__(self):
            self.message = FakeMessage()
            self.alert = None

        async def answer(self, text=None, show_alert=False):
            self.alert = (text, show_alert)

    class FakeBot:
        def __init__(self):
            self.sent = []

        async def send_message(self, chat_id, text):
            self.sent.append((chat_id, text))

    async def pulse_ok(card):
        assert "&lt;Max&gt;" in card
        return True

    monkeypatch.setattr(demo_bot, "_deliver_pulse", pulse_ok)
    cb, tg_bot = FakeCallback(), FakeBot()
    asyncio.run(demo_bot.on_callback(cb, tg_bot))
    assert cb.alert == ("Estimate sent to Maxim", True)
    assert cb.message.reply_markup.inline_keyboard[1][0].callback_data == "noop"
    assert not tg_bot.sent

    async def pulse_fail(card):
        return False

    monkeypatch.setattr(demo_bot, "_deliver_pulse", pulse_fail)
    monkeypatch.delenv("OWNER_CHAT_ID", raising=False)
    cb = FakeCallback()
    asyncio.run(demo_bot.on_callback(cb, tg_bot))
    assert cb.message.reply_markup is None
    assert "@cebbit" in cb.alert[0]
    assert cb.alert[1] is True

    monkeypatch.setenv("OWNER_CHAT_ID", "123")
    cb = FakeCallback()
    asyncio.run(demo_bot.on_callback(cb, tg_bot))
    assert tg_bot.sent[-1][0] == 123
    assert cb.message.reply_markup.inline_keyboard[1][0].callback_data == "noop"

    cb = FakeCallback()
    cb.data = "lead:en:bad:night:low"
    asyncio.run(demo_bot.on_callback(cb, tg_bot))
    assert cb.alert[1] is True


def test_keyboard_callback_limits():
    for lang in ("ru", "en"):
        keyboards = [kb_niches(lang)]
        for niche, _ in get_niches(lang):
            keyboards.append(kb_pains(lang, niche))
            for pain, _ in get_pains(lang):
                keyboards.append(kb_volumes(lang, niche, pain))
                for volume, _, _ in get_volumes(lang):
                    res = build_audit(niche, pain, volume, lang)
                    keyboards.append(kb_result(lang, niche, pain, volume, res.tg_url))
                    keyboards.append(kb_result(lang, niche, pain, volume, res.tg_url, sent=True))
        for keyboard in keyboards:
            for row in keyboard.inline_keyboard:
                for button in row:
                    if button.callback_data is not None:
                        assert len(button.callback_data.encode("utf-8")) <= 64


def test_invalid_inputs_and_source_copy():
    for lang in ("bad", "", None):
        with pytest.raises(ValueError):
            build_audit("shop", "night", "low", lang)
        with pytest.raises(ValueError):
            get_niches(lang)
    for keys in (("unknown", "night", "low"), ("shop", "unknown", "low"), ("shop", "night", "unknown")):
        with pytest.raises(ValueError):
            build_audit(*keys)
    for source in Path(__file__).parent.glob("*.py"):
        text = source.read_text()
        assert "\u2014" not in text
        assert "tmv" + "1301" not in text


def test_event_log_disabled_by_default(monkeypatch, tmp_path):
    import event_log

    monkeypatch.delenv(event_log.ENV_LOG_DB_PATH, raising=False)
    event_log.reset_event_logger()
    assert event_log.record_event(101, "user", "start lang=ru", {"step": "start"}) is False
    assert list(tmp_path.iterdir()) == []


def test_event_log_append_only_funnel_and_isolation(monkeypatch, tmp_path):
    import sqlite3
    import event_log

    db_path = tmp_path / "demo_events.sqlite3"
    monkeypatch.setenv(event_log.ENV_LOG_DB_PATH, str(db_path))
    event_log.reset_event_logger()

    class FakeMsg:
        def __init__(self, user_id, text="/start ru"):
            self.text = text
            self.from_user = SimpleNamespace(id=user_id, language_code="ru", full_name="Test", username="tester")
            self.answered = []
            self.edited = []
            self.reply_markup = None

        async def answer(self, text, reply_markup=None):
            self.answered.append((text, reply_markup))

        async def edit_text(self, text, reply_markup=None, disable_web_page_preview=False):
            self.edited.append((text, reply_markup))

        async def edit_reply_markup(self, reply_markup=None):
            self.reply_markup = reply_markup

    class FakeCb:
        def __init__(self, user_id, data):
            self.data = data
            self.from_user = SimpleNamespace(id=user_id, language_code="ru", full_name="Test", username="tester")
            self.message = FakeMsg(user_id)
            self.alert = None

        async def answer(self, text=None, show_alert=False):
            self.alert = (text, show_alert)

    async def pulse_ok(card):
        return True

    monkeypatch.setattr(demo_bot, "_deliver_pulse", pulse_ok)

    try:
        # User 101 passes full funnel; user 202 starts in EN
        asyncio.run(demo_bot.on_start(FakeMsg(101, "/start ru")))
        asyncio.run(demo_bot.on_callback(FakeCb(101, "n:ru:shop"), SimpleNamespace()))
        asyncio.run(demo_bot.on_callback(FakeCb(101, "p:ru:shop:night"), SimpleNamespace()))
        asyncio.run(demo_bot.on_callback(FakeCb(101, "v:ru:shop:night:mid"), SimpleNamespace()))
        asyncio.run(demo_bot.on_callback(FakeCb(101, "lead:ru:shop:night:mid"), SimpleNamespace()))
        asyncio.run(demo_bot.on_start(FakeMsg(202, "/start en")))

        assert db_path.exists()
        store = event_log._get_store()
        from raw_log_memory import AgentMemoryToolkit

        tk101 = AgentMemoryToolkit(store, bound_entity_id="tg:101")
        recent_101 = tk101.get_recent(limit=10)
        assert len(recent_101) == 5
        assert [ev.meta["step"] for ev in recent_101] == ["start", "niche", "pain", "result", "lead"]
        assert recent_101[-1].meta["delivered"] is True
        assert all(ev.entity_id == "tg:101" for ev in recent_101)
        assert tk101.search_log(query="lead_delivered")[0].event.id == recent_101[-1].id

        tk202 = AgentMemoryToolkit(store, bound_entity_id="tg:202")
        recent_202 = tk202.get_recent(limit=10)
        assert len(recent_202) == 1
        assert recent_202[0].meta == {"step": "start", "lang": "en"}

        # Missing user_id must be skipped instead of merging into a shared bucket
        assert event_log.record_event(None, "user", "anon_step", {"step": "anon"}) is False

        # Secret keys must be stripped before writing
        assert event_log.record_event(101, "event", "meta_check", {"step": "test", "bot_token": "SECRET"}) is True
        latest = tk101.get_recent(limit=1)[0]
        assert "bot_token" not in latest.meta

        # Append-only trigger blocks direct SQL UPDATE/DELETE
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            store._conn.execute("DELETE FROM memory_events WHERE id = 1")
    finally:
        event_log.reset_event_logger()


def test_event_log_failure_never_breaks_bot_handlers(monkeypatch):
    import event_log

    class BrokenStore:
        def append_event(self, **kwargs):
            raise RuntimeError("read-only filesystem")

    monkeypatch.setattr(event_log, "_get_store", lambda: BrokenStore())

    class FakeMsg:
        text = "/start ru"
        from_user = SimpleNamespace(id=303, language_code="ru")

        def __init__(self):
            self.sent = []

        async def answer(self, text, reply_markup=None):
            self.sent.append(text)

    msg = FakeMsg()
    asyncio.run(demo_bot.on_start(msg))
    assert len(msg.sent) == 1
    assert "TMV Labs" in msg.sent[0]

