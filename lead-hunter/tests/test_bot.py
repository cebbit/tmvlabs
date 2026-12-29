import asyncio
from dataclasses import replace
from types import SimpleNamespace

import pytest

import bot
from scoring import score_vacancy


@pytest.mark.parametrize("bad", ["", "0", "1,all", "*", "1.2", "-"])
def test_fail_closed(bad):
    with pytest.raises(ValueError):
        bot.allowed_ids(bad)


def test_allowed():
    ids = bot.allowed_ids("123, -100123")
    assert ids == {123, -100123}
    assert not bot.allowed(SimpleNamespace(message=None), ids)
    assert not bot.allowed(SimpleNamespace(chat=SimpleNamespace(id=12)), ids)


def test_aiogram_dispatch(db, sample, monkeypatch):
    aiogram = pytest.importorskip("aiogram")
    v = score_vacancy(sample)
    db.upsert_vacancies([v])
    outputs = []

    async def transport(self, method, **kwargs):
        outputs.append(method)

    monkeypatch.setattr(aiogram.Bot, "__call__", transport)

    async def walk():
        dp = bot.dispatcher(db, {123})
        async with aiogram.Bot("123456:TEST") as client:
            async def event(chat, text, button=False):
                user = {"id": chat, "is_bot": False, "first_name": "Guest"}
                msg = {"message_id": 1, "date": 1700000000, "chat": {"id": chat, "type": "private"},
                       "from": user, "text": text}
                if button:
                    data = {"callback_query": {"id": "query", "from": user, "message": msg,
                                               "data": text, "chat_instance": "a"}}
                else:
                    data = {"message": msg}
                update = aiogram.types.Update.model_validate({"update_id": 101, **data})
                await dp.feed_update(client, update)

            for cmd in ["/start", "/scan", "/top", "/saved", "/salaries", "/pitch 1"]:
                await event(124, cmd)
            await event(124, "saved:1", True)
            assert not outputs and db.get_by_id(1).status == "new"
            await event(123, "/start")
            assert "/scan" in outputs[-1].text
            monkeypatch.setattr(bot, "scan", lambda db: SimpleNamespace(
                leads=db.get_top(), summary=lambda: "Новых 1"))
            await event(123, "/scan")
            assert outputs[-2].text == "Новых 1" and "ACME" in outputs[-1].text
            await event(123, "/top")
            assert outputs[-1].reply_markup.inline_keyboard[1][1].url == v.url
            await event(123, "saved:1", True)
            assert db.get_by_id(1).status == "saved"
            await event(123, "/saved")
            assert "ACME" in outputs[-1].text
            await event(123, "/salaries")
            assert "ставок" in outputs[-1].text
            db.upsert_vacancies([replace(v, title="AI " * 5000)])
            for text, button in [("/pitch 1", False), ("pitch:1", True)]:
                await event(123, text, button)
                assert "@cebbit" in outputs[-1].text and len(outputs[-1].text) < 500
            await event(123, "skipped:1", True)
            assert db.get_by_id(1).status == "skipped" and len(outputs[-1].text) < 4096

    asyncio.run(walk())


def test_send_only_allowed(db, sample, monkeypatch):
    aiogram = pytest.importorskip("aiogram")
    db.upsert_vacancies([score_vacancy(sample)])
    sent = []

    async def transport(self, method, **kwargs):
        sent.append((method.chat_id, method.text))

    monkeypatch.setattr(aiogram.Bot, "__call__", transport)
    monkeypatch.setattr(bot, "settings", lambda: ("123456:TEST", {-100123, 123}))
    asyncio.run(bot.run_bot(db, send=True))
    assert [row[0] for row in sent] == [-100123, 123]
    assert all("AI Engineer" in row[1] for row in sent)
