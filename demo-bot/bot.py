"""Bilingual Telegram demo audit bot for TMV Labs."""
from __future__ import annotations

import asyncio
from html import escape
import logging
import os

import aiohttp
from aiogram import Bot, Dispatcher, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import BotCommand, CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from audit_engine import build_audit, format_telegram_report, get_niches, get_pains, get_volumes
from event_log import record_event

router = Router()
logger = logging.getLogger(__name__)


def detect_lang(start_arg: str | None, language_code: str | None) -> str:
    arg = (start_arg or "").strip().lower()
    if arg.startswith("/start "):
        arg = arg.split(maxsplit=1)[1]
    if arg in ("ru", "en"):
        return arg
    return "ru" if (language_code or "").lower().startswith(("ru", "uk", "be", "kk")) else "en"


def _button(text: str, data: str) -> InlineKeyboardButton:
    if len(data.encode("utf-8")) > 64:
        raise ValueError("callback_data exceeds Telegram limit")
    return InlineKeyboardButton(text=text, callback_data=data)


def kb_niches(lang: str) -> InlineKeyboardMarkup:
    rows = [[_button(label, f"n:{lang}:{key}")] for key, label in get_niches(lang)]
    rows.append([_button("Switch to English" if lang == "ru" else "Русская версия", f"lang:{'en' if lang == 'ru' else 'ru'}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_pains(lang: str, niche_key: str) -> InlineKeyboardMarkup:
    rows = [[_button(label, f"p:{lang}:{niche_key}:{key}")] for key, label in get_pains(lang)]
    rows.append([_button("← Назад к выбору ниши" if lang == "ru" else "← Back to business", f"back:{lang}:n")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_volumes(lang: str, niche_key: str, pain_key: str) -> InlineKeyboardMarkup:
    rows = [[_button(label, f"v:{lang}:{niche_key}:{pain_key}:{key}")] for key, label, _ in get_volumes(lang)]
    rows.append([_button("← Назад к выбору задачи" if lang == "ru" else "← Back to bottleneck", f"n:{lang}:{niche_key}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_result(lang: str, niche_key: str, pain_key: str, vol_key: str, tg_url: str, sent: bool = False) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text="Написать Максиму в Telegram" if lang == "ru" else "Message Maxim on Telegram", url=tg_url)],
        [_button(("Расчёт передан" if lang == "ru" else "Estimate sent") if sent else ("Передать мой расчёт Максиму" if lang == "ru" else "Send my estimate to Maxim"), "noop" if sent else f"lead:{lang}:{niche_key}:{pain_key}:{vol_key}")],
        [_button("Пройти расчёт заново" if lang == "ru" else "Start over", f"back:{lang}:n")],
    ])


def format_lead_card(res, user_name: str, user_handle: str) -> str:
    heading = "Новый лид из демо-аудита TMV Labs" if res.lang == "ru" else "New TMV Labs demo audit lead"
    sender = "От" if res.lang == "ru" else "From"
    return f"<b>{heading}</b>\n{sender}: {escape(user_name)} ({escape(user_handle)})\n\n{escape(res.brief_text)}"


def _step(lang: str, number: int) -> str:
    ru = ("Какая у тебя ниша?", "Что сейчас отнимает больше всего времени или денег?", "Сколько примерно обращений приходит в день?")
    en = ("What kind of business do you run?", "Where do you lose the most time or leads?", "Roughly how many inquiries arrive each day?")
    return f"<b>{'Шаг' if lang == 'ru' else 'Step'} {number} {'из' if lang == 'ru' else 'of'} 3.</b> {(ru if lang == 'ru' else en)[number - 1]}"


async def _start(message: Message, lang: str) -> None:
    user_id = getattr(message.from_user, "id", None)
    record_event(user_id, "user", f"start lang={lang}", {"step": "start", "lang": lang})
    intro = ("<b>Демо-аудит автоматизации за 30 секунд (TMV Labs)</b>\n\nОтветь на 3 вопроса кнопками: покажу подходящий формат, оценку экономии времени и бюджет.\n\n" if lang == "ru" else "<b>30-second workflow audit (TMV Labs)</b>\n\nPick three answers to get a suggested solution, an illustrative time-saving estimate, and a starting budget.\n\n")
    await message.answer(intro + _step(lang, 1), reply_markup=kb_niches(lang))


@router.message(CommandStart())
async def on_start(message: Message) -> None:
    parts = (message.text or "").split(maxsplit=1)
    arg = parts[1].strip().lower() if len(parts) == 2 else None
    await _start(message, detect_lang(arg, getattr(message.from_user, "language_code", None)))


@router.message(Command("en"))
async def on_en(message: Message) -> None:
    await _start(message, "en")


@router.message(Command("ru"))
async def on_ru(message: Message) -> None:
    await _start(message, "ru")


async def _deliver_pulse(card: str) -> bool:
    token = os.getenv("BOT_TOKEN", "").strip()
    owner = os.getenv("OWNER_TELEGRAM_ID", "").strip()
    if not token or not owner:
        return False
    try:
        timeout = aiohttp.ClientTimeout(total=10)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.post(f"https://api.telegram.org/bot{token}/sendMessage", json={"chat_id": owner, "text": card, "parse_mode": "HTML"}) as response:
                if response.status != 200:
                    logger.error("Pulse lead delivery failed with HTTP %s", response.status)
                    return False
                payload = await response.json()
                return bool(payload.get("ok"))
    except (aiohttp.ClientError, asyncio.TimeoutError, ValueError):
        logger.error("Pulse lead delivery failed")
        return False


@router.callback_query()
async def on_callback(cb: CallbackQuery, bot: Bot) -> None:
    data = cb.data or ""
    parts = data.split(":")
    user_id = getattr(cb.from_user, "id", None)
    try:
        if data == "noop":
            await cb.answer()
            return
        if len(parts) == 2 and parts[0] == "lang" and parts[1] in ("ru", "en"):
            lang = parts[1]
            record_event(user_id, "user", f"switch_lang lang={lang}", {"step": "lang", "lang": lang})
            await cb.message.edit_text(_step(lang, 1), reply_markup=kb_niches(lang))
        elif len(parts) == 3 and parts[0] == "back" and parts[1] in ("ru", "en") and parts[2] == "n":
            lang = parts[1]
            record_event(user_id, "user", f"restart lang={lang}", {"step": "back", "lang": lang})
            await cb.message.edit_text(_step(lang, 1), reply_markup=kb_niches(lang))
        elif len(parts) == 3 and parts[0] == "n" and parts[1] in ("ru", "en") and parts[2] in dict(get_niches(parts[1])):
            lang, niche = parts[1:]
            record_event(user_id, "user", f"niche={niche} lang={lang}", {"step": "niche", "lang": lang, "niche": niche})
            await cb.message.edit_text(_step(lang, 2), reply_markup=kb_pains(lang, niche))
        elif len(parts) == 4 and parts[0] == "p" and parts[1] in ("ru", "en") and parts[2] in dict(get_niches(parts[1])) and parts[3] in dict(get_pains(parts[1])):
            lang, niche, pain = parts[1:]
            record_event(user_id, "user", f"niche={niche} pain={pain} lang={lang}", {"step": "pain", "lang": lang, "niche": niche, "pain": pain})
            await cb.message.edit_text(_step(lang, 3), reply_markup=kb_volumes(lang, niche, pain))
        elif len(parts) == 5 and parts[0] in ("v", "lead") and parts[1] in ("ru", "en"):
            lang, niche, pain, volume = parts[1:]
            res = build_audit(niche, pain, volume, lang)
            if parts[0] == "v":
                record_event(
                    user_id,
                    "event",
                    f"audit_shown niche={niche} pain={pain} volume={volume} lang={lang}",
                    {"step": "result", "lang": lang, "niche": niche, "pain": pain, "volume": volume, "saved_hours_month": res.saved_hours_month},
                )
                await cb.message.edit_text(format_telegram_report(res), reply_markup=kb_result(lang, niche, pain, volume, res.tg_url), disable_web_page_preview=True)
            else:
                user = cb.from_user
                name = user.full_name if user else "Client"
                handle = f"@{user.username}" if user and user.username else f"id:{user.id if user else '?'}"
                card = format_lead_card(res, name, handle)
                delivered = await _deliver_pulse(card)
                owner_id = os.getenv("OWNER_CHAT_ID", "").strip()
                if not delivered and owner_id:
                    try:
                        await bot.send_message(int(owner_id), card)
                        delivered = True
                    except Exception:
                        logger.error("Fallback lead delivery failed")
                record_event(
                    user_id,
                    "event",
                    f"lead_{'delivered' if delivered else 'failed'} niche={niche} pain={pain} volume={volume} lang={lang}",
                    {"step": "lead", "lang": lang, "niche": niche, "pain": pain, "volume": volume, "delivered": delivered},
                )
                if delivered:
                    await cb.message.edit_reply_markup(reply_markup=kb_result(lang, niche, pain, volume, res.tg_url, sent=True))
                    await cb.answer("Расчёт передан Максиму" if lang == "ru" else "Estimate sent to Maxim", show_alert=True)
                else:
                    logger.error("Lead delivery failed on all channels")
                    await cb.answer("Не удалось передать расчёт. Напиши @cebbit напрямую." if lang == "ru" else "Could not send your estimate. Please contact @cebbit directly.", show_alert=True)
                return
        else:
            await cb.answer("Кнопка устарела. Начни заново: /start" if (getattr(cb.from_user, "language_code", "") or "").startswith("ru") else "This button has expired. Start again: /start", show_alert=True)
            return
    except (ValueError, TypeError, AttributeError):
        await cb.answer("Кнопка устарела. Начни заново: /start", show_alert=True)
        return
    await cb.answer()


async def main() -> None:
    token = os.getenv("TMVLABS_DEMO_BOT_TOKEN", "").strip()
    if not token:
        raise RuntimeError("Set TMVLABS_DEMO_BOT_TOKEN before starting the bot.")
    bot = Bot(token=token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands([BotCommand(command="start", description="Start workflow audit"), BotCommand(command="en", description="English"), BotCommand(command="ru", description="Русский")])
    await bot.set_my_commands([BotCommand(command="start", description="Начать демо-аудит"), BotCommand(command="ru", description="Русский"), BotCommand(command="en", description="English")], language_code="ru")
    dp = Dispatcher()
    dp.include_router(router)
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
