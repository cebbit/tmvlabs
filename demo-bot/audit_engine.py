"""Deterministic 30-second automation audit engine for TMV Labs funnel.

Matches the 5 Avito offers and tmvlabs.ru pricing. Uses transparent calculation
formulas (no invented percentages or unverified claims) and contains no em-dashes.
"""
from __future__ import annotations
from dataclasses import dataclass
from urllib.parse import quote

NICHES: list[tuple[str, str]] = [
    ("shop", "Магазин / розница"),
    ("service", "Сервис / автосервис"),
    ("salon", "Услуги / салон / студия"),
    ("mp", "Селлер WB / Ozon"),
    ("other", "Другой малый бизнес"),
]

PAINS: list[tuple[str, str]] = [
    ("night", "Ночные заявки и медленный ответ"),
    ("prices", "Ручное обновление прайсов и Авито"),
    ("booking", "Запись, статусы заказов и отзывы"),
    ("crm", "Хаос в заявках и нет мини-CRM"),
    ("max_tg", "Нужен бот в MAX + Telegram"),
]

VOLUMES: list[tuple[str, str, int]] = [
    ("low", "До 10 обращений в день", 7),
    ("mid", "10-50 обращений в день", 25),
    ("high", "50+ обращений в день", 65),
]

NICHE_MAP = dict(NICHES)
PAIN_MAP = dict(PAINS)
VOLUME_MAP = {k: (label, daily) for k, label, daily in VOLUMES}


@dataclass(frozen=True)
class AuditResult:
    niche_label: str
    pain_label: str
    volume_label: str
    offer_title: str
    proof_case: str
    budget: str
    timeline: str
    saved_hours_month: int
    hours_formula: str
    steps: tuple[str, str, str]
    tg_url: str
    brief_text: str


def build_audit(niche_key: str, pain_key: str, volume_key: str) -> AuditResult:
    if niche_key not in NICHE_MAP:
        raise ValueError(f"Unknown niche: {niche_key}")
    if pain_key not in PAIN_MAP:
        raise ValueError(f"Unknown pain: {pain_key}")
    if volume_key not in VOLUME_MAP:
        raise ValueError(f"Unknown volume: {volume_key}")

    niche_label = NICHE_MAP[niche_key]
    pain_label = PAIN_MAP[pain_key]
    volume_label, daily = VOLUME_MAP[volume_key]

    if pain_key == "prices":
        offer_title = "Автообновление цен на Авито и сайте из прайса поставщика"
        proof_case = "Работает каждый час в магазине ПроГаджет по API Авито с защитой от ошибок в прайсе."
        budget = "от 24 880 ₽"
        timeline = "от 5 дней"
        mins_per_day = 45 if volume_key == "low" else (90 if volume_key == "mid" else 150)
        saved_hours = round(mins_per_day * 26 / 60)
        hours_formula = f"~{mins_per_day} мин/день ручной сверки цен x 26 рабочих дней"
        steps = (
            "Подключаем прайс поставщика (Excel, Google Таблицы, Telegram или API).",
            "Настраиваем формулу наценки, округление и защиту от аномалий.",
            "Включаем автообновление цен и утреннюю сводку в Telegram.",
        )
    elif pain_key == "max_tg":
        offer_title = "Связка чат-ботов для MAX и Telegram в одном окне"
        proof_case = "Работает вживую в ПроГаджет: заявки из MAX и Telegram падают в единый чат без потерь."
        budget = "от 19 880 ₽ (с ИИ от 44 880 ₽)"
        timeline = "3-5 дней"
        mins_each = 4
        saved_hours = max(8, round(daily * mins_each * 26 / 60))
        hours_formula = f"{daily} обращений/день x {mins_each} мин на типовой ответ x 26 дней"
        steps = (
            "Собираем каталог, ответы по прайсу и приём заявок для MAX и Telegram.",
            "Настраиваем единый чат сотрудников со статусами заявок.",
            "Передаём сервер, код и все доступы на тебя.",
        )
    elif pain_key == "booking" or (pain_key == "night" and niche_key in ("service", "salon") and volume_key != "high"):
        offer_title = "Бот для сервиса и записи: прайс, статусы и умные отзывы"
        proof_case = "Опыт собственного сервисного центра и CRM (TMV Hub): клиенты сами видят цену и статус."
        budget = "от 19 880 ₽ (с ИИ и базой от 44 880 ₽)"
        timeline = "3-5 дней"
        mins_each = 5
        saved_hours = max(10, round(daily * mins_each * 26 / 60))
        hours_formula = f"{daily} обращений/день x {mins_each} мин на расчёт и запись x 26 дней"
        steps = (
            "Загружаем прайс-калькулятор по услугам и слоты онлайн-записи.",
            "Подключаем напоминания о визите и проверку статуса заказа.",
            "Включаем сбор отзывов: 5* на Яндекс и 2ГИС, негатив лично владельцу.",
        )
    elif pain_key == "crm" or volume_key == "high":
        offer_title = "Комплексная система: ИИ-бот + прайсы + мини-CRM + сводка владельцу"
        proof_case = "Аналогичная система работает в ПроГаджет: приём заявок, учёт и утренняя сводка в Telegram."
        budget = "от 44 880 ₽ (прототип от 4 880 ₽)"
        timeline = "от 7 дней"
        mins_each = 5
        saved_hours = max(18, round(daily * mins_each * 26 / 60))
        hours_formula = f"{daily} обращений/день x {mins_each} мин на обработку и учёт x 26 дней"
        steps = (
            "Объединяем заявки с сайта, Авито, Telegram и MAX в единый поток.",
            "Настраиваем ИИ-помощника по прайсу и лёгкую мини-CRM по заказам.",
            "Запускаем утреннюю сводку владельцу с кнопками согласования в Telegram.",
        )
    else:
        offer_title = "ИИ-бот для Авито, Telegram и MAX: ответы клиентам 24/7"
        proof_case = "Каждый день работает в магазине и сервисе ПроГаджет: ночные заявки не уходят конкурентам."
        budget = "от 4 880 ₽ за прототип, запуск от 19 880 ₽"
        timeline = "прототип 1-2 дня, запуск 3-5 дней"
        mins_each = 4
        saved_hours = max(8, round(daily * mins_each * 26 / 60))
        hours_formula = f"{daily} обращений/день x {mins_each} мин на первичный ответ x 26 дней"
        steps = (
            "Загружаем твой прайс, условия, адрес и частые вопросы клиентов.",
            "Настраиваем мгновенный черновик ответа и уведомление тебе в Telegram.",
            "Сложные и спорные вопросы бот не выдумывает, а переводит на человека.",
        )

    brief_text = (
        f"Привет! Прошёл демо-аудит TMV Labs:\n"
        f"- Ниша: {niche_label}\n"
        f"- Главная боль: {pain_label}\n"
        f"- Объём: {volume_label}\n"
        f"- Подходящий формат: {offer_title} ({budget}, {timeline})\n"
        f"Хочу разобрать схему под мой бизнес."
    )
    tg_url = f"https://t.me/tmv1301?text={quote(brief_text)}"

    return AuditResult(
        niche_label=niche_label,
        pain_label=pain_label,
        volume_label=volume_label,
        offer_title=offer_title,
        proof_case=proof_case,
        budget=budget,
        timeline=timeline,
        saved_hours_month=saved_hours,
        hours_formula=hours_formula,
        steps=steps,
        tg_url=tg_url,
        brief_text=brief_text,
    )


def format_telegram_report(res: AuditResult) -> str:
    steps_txt = "\n".join(f"{i}. {s}" for i, s in enumerate(res.steps, 1))
    return (
        f"<b>Персональный план автоматизации (TMV Labs)</b>\n\n"
        f"<b>Вводные:</b> {res.niche_label} | {res.pain_label} | {res.volume_label}\n\n"
        f"<b>Лучший старт:</b> {res.offer_title}\n"
        f"<b>Ориентир по экономии:</b> ~{res.saved_hours_month} ч/мес ({res.hours_formula})\n"
        f"<b>Бюджет и срок:</b> {res.budget}, {res.timeline}\n\n"
        f"<b>План запуска (3 шага):</b>\n{steps_txt}\n\n"
        f"<i>{res.proof_case}</i>\n"
        f"Все доступы, сервер и код оформляются на тебя."
    )
