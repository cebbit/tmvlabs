"""Only polling and explicit --send require aiogram or credentials."""
import asyncio
import os
import re

from models import ROOT
from pitch import generate_pitch
from scanner import card, digest, scan, stats_text
from storage import Storage

HELP = ("TMV Labs · Поиск проектов\n"
        "/scan - обновить вакансии\n/top - подборка\n/salaries - ставки\n"
        "/saved - в работе\n/pitch 12 - текст для вакансии №12")


def allowed_ids(raw):
    values = re.split(r"[\s,]+", raw.strip())
    if not values or not all(re.fullmatch(r"-?[1-9]\d*", value) for value in values):
        raise ValueError("Задай ALLOWED_CHAT_IDS числовыми ID чатов через запятую")
    return frozenset(map(int, values))


def allowed(event, ids):
    message = getattr(event, "message", event)
    return getattr(getattr(message, "chat", None), "id", None) in ids


def read_env(path):
    env = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.strip().removeprefix("export ").partition("=")
            if sep and not key.startswith("#"):
                env[key.strip()] = re.split(r"\s+#", value.strip(), 1)[0].strip("'\" ")
    return env


def settings():
    env = read_env(ROOT / ".env")
    env.update(os.environ)
    token = env.get("BOT_TOKEN", "").strip()
    if not token:
        raise ValueError("Задай BOT_TOKEN в .env или окружении")
    return token, allowed_ids(env.get("ALLOWED_CHAT_IDS", ""))


def dependency():
    try:
        import aiogram
        if aiogram.__version__.split(".")[0] == "3":
            return aiogram
    except ImportError:
        pass
    raise RuntimeError("Нужен aiogram 3. Установи зависимости через python3 -m pip install -r requirements.txt")


def keyboard(v):
    types = dependency().types
    button = types.InlineKeyboardButton
    return types.InlineKeyboardMarkup(inline_keyboard=[
        [button(text="В работу", callback_data=f"saved:{v.id}"),
         button(text="Заход", callback_data=f"pitch:{v.id}")],
        [button(text="Пропустить", callback_data=f"skipped:{v.id}"),
         button(text="Открыть", url=v.url)]])


def dispatcher(db, ids):
    aiogram = dependency()
    from aiogram.filters import Command, CommandObject

    dp = aiogram.Dispatcher()
    busy = asyncio.Lock()

    async def authorized(event):
        return allowed(event, ids)

    dp.message.filter(authorized)
    dp.callback_query.filter(authorized)

    async def show(message, items):
        if not items:
            await message.answer("В подборке пока пусто. Запусти /scan.")
        for item in items:
            text = card(item)
            if len(text.encode("utf-16-le")) > 8192:
                text = f"#{item.id} · Длинное описание. Открой вакансию по ссылке."
            await message.answer(text, parse_mode="HTML", disable_web_page_preview=True,
                                 reply_markup=keyboard(item))

    @dp.message(Command("start", "scan", "top", "saved", "salaries", "pitch"))
    async def handle(message, command: CommandObject):
        name = command.command
        if name == "start":
            await message.answer(HELP)
        elif name == "scan":
            if busy.locked():
                await message.answer("Сбор уже идёт.")
                return
            async with busy:
                await message.answer("Проверяю площадки.")
                run = await asyncio.to_thread(scan, db=db)
                await message.answer(run.summary())
                await show(message, [v for v in run.leads if v.status == "new"][:5])
        elif name in ("top", "saved"):
            await show(message, db.get_top(limit=5, status="saved" if name == "saved" else "new"))
        elif name == "salaries":
            await message.answer(stats_text(db.get_salary_stats()))
        elif name == "pitch":
            arg = (command.args or "").strip()
            v = db.get_by_id(int(arg)) if re.fullmatch(r"[1-9]\d{0,17}", arg) else None
            await message.answer(generate_pitch(v) if v else "Проверь номер вакансии. Пример /pitch 12")

    @dp.callback_query()
    async def action(callback):
        match = re.fullmatch(r"(saved|skipped|pitch):([1-9]\d{0,17})", callback.data or "")
        item = db.get_by_id(int(match[2])) if match else None
        if not item:
            await callback.answer("Вакансия не найдена")
        elif match[1] == "pitch":
            await callback.answer()
            await callback.message.answer(generate_pitch(item))
        else:
            db.set_status(item.id, match[1])
            label = "В работе" if match[1] == "saved" else "Пропущено"
            await callback.answer(label)
            text = f"#{item.id} · {label}"
            if len(item.title) <= 500:
                text += "\n" + item.title
            await callback.message.edit_text(text, parse_mode=None)

    return dp


async def send_pulse(token, chat_id, text):
    aiogram = dependency()
    try:
        async with aiogram.Bot(token=token) as client:
            await client.send_message(chat_id, text, parse_mode="HTML", disable_web_page_preview=True)
    except Exception as exc:
        raise RuntimeError(f"Пульс: {type(exc).__name__}. Проверь доступ, токен и сеть.") from None


async def run_bot(db=None, *, send=False):
    aiogram = dependency()
    token, ids = settings()
    db = db or Storage()
    try:
        async with aiogram.Bot(token=token) as client:
            if send:
                text = digest(db.get_top())
                for chat_id in sorted(ids):
                    await client.send_message(chat_id, text, parse_mode="HTML", disable_web_page_preview=True)
            else:
                await dispatcher(db, ids).start_polling(client, close_bot_session=False)
    except Exception as exc:
        raise RuntimeError(f"Telegram: {type(exc).__name__}. Проверь доступ, токен и сеть.") from None
