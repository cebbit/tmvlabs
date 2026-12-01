"""Standalone Telegram mini-bot: 30-second automation demo audit for TMV Labs.

Env vars (never hardcoded):
  TMVLABS_DEMO_BOT_TOKEN  Telegram bot token from BotFather
  OWNER_CHAT_ID           Optional Telegram chat ID of Maxim for instant lead cards
"""
from __future__ import annotations
import asyncio
import logging
import os
from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import CommandStart
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from audit_engine import NICHES, PAINS, VOLUMES, build_audit, format_telegram_report

router = Router()


def kb_niches() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=label, callback_data=f"n:{key}")]
            for key, label in NICHES
        ]
    )


def kb_pains(niche_key: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=label, callback_data=f"p:{niche_key}:{key}")]
        for key, label in PAINS
    ]
    rows.append([InlineKeyboardButton(text="← Назад к выбору ниши", callback_data="back:n")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_volumes(niche_key: str, pain_key: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=label, callback_data=f"v:{niche_key}:{pain_key}:{key}")]
        for key, label, _ in VOLUMES
    ]
    rows.append([InlineKeyboardButton(text="← Назад к выбору задачи", callback_data=f"n:{niche_key}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def kb_result(niche_key: str, pain_key: str, vol_key: str, tg_url: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Написать Максиму в Telegram", url=tg_url)],
            [InlineKeyboardButton(text="Передать мой расчёт Максиму", callback_data=f"lead:{niche_key}:{pain_key}:{vol_key}")],
            [InlineKeyboardButton(text="Пройти расчёт заново", callback_data="back:n")],
        ]
    )


@router.message(CommandStart())
async def on_start(message: Message) -> None:
    await message.answer(
        "<b>Демо-аудит автоматизации за 30 секунд (TMV Labs)</b>\n\n"
        "Ответь на 3 вопроса кнопками: покажу, какой бот окупится быстрее всего, "
        "сколько часов в месяц он сэкономит и сколько стоит запуск.\n\n"
        "<b>Шаг 1 из 3.</b> Какая у тебя ниша?",
        reply_markup=kb_niches(),
    )


@router.callback_query(F.data == "back:n")
async def on_back_niche(cb: CallbackQuery) -> None:
    await cb.message.edit_text(
        "<b>Шаг 1 из 3.</b> Какая у тебя ниша?",
        reply_markup=kb_niches(),
    )
    await cb.answer()


@router.callback_query(F.data.startswith("n:"))
async def on_niche(cb: CallbackQuery) -> None:
    niche_key = cb.data.split(":", 1)[1]
    await cb.message.edit_text(
        "<b>Шаг 2 из 3.</b> Что сейчас отнимает больше всего времени или денег?",
        reply_markup=kb_pains(niche_key),
    )
    await cb.answer()


@router.callback_query(F.data.startswith("p:"))
async def on_pain(cb: CallbackQuery) -> None:
    _, niche_key, pain_key = cb.data.split(":", 2)
    await cb.message.edit_text(
        "<b>Шаг 3 из 3.</b> Сколько примерно обращений приходит в день?",
        reply_markup=kb_volumes(niche_key, pain_key),
    )
    await cb.answer()


@router.callback_query(F.data.startswith("v:"))
async def on_volume(cb: CallbackQuery) -> None:
    _, niche_key, pain_key, vol_key = cb.data.split(":", 3)
    res = build_audit(niche_key, pain_key, vol_key)
    await cb.message.edit_text(
        format_telegram_report(res),
        reply_markup=kb_result(niche_key, pain_key, vol_key, res.tg_url),
        disable_web_page_preview=True,
    )
    await cb.answer()


@router.callback_query(F.data.startswith("lead:"))
async def on_send_lead(cb: CallbackQuery, bot: Bot) -> None:
    _, niche_key, pain_key, vol_key = cb.data.split(":", 3)
    res = build_audit(niche_key, pain_key, vol_key)
    owner_id = os.getenv("OWNER_CHAT_ID", "").strip()
    user = cb.from_user
    handle = f"@{user.username}" if user and user.username else f"id:{user.id if user else '?'}"
    name = (user.full_name if user else "Клиент")
    if owner_id:
        card = (
            f"<b>Новый лид из демо-аудита TMV Labs</b>\n"
            f"От: {name} ({handle})\n\n"
            f"{res.brief_text}"
        )
        try:
            await bot.send_message(int(owner_id), card)
        except Exception as exc:
            logging.exception("Failed to send lead card: %s", exc)
    await cb.answer("Расчёт отправлен Максиму!", show_alert=True)


async def main() -> None:
    token = os.getenv("TMVLABS_DEMO_BOT_TOKEN", "").strip()
    if not token:
        raise RuntimeError("Set TMVLABS_DEMO_BOT_TOKEN before starting the bot.")
    bot = Bot(token=token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dp = Dispatcher()
    dp.include_router(router)
    await dp.start_polling(bot)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
