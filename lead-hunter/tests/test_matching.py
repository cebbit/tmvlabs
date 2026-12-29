from dataclasses import replace
from datetime import datetime, timezone

import pytest

from models import Vacancy
from pitch import generate_pitch
from salary import normalize, parse_salary, salary_stats
from scanner import parse_published_at
from scoring import score_vacancy
from sources import public_cards


@pytest.mark.parametrize("raw", ["Sun, 16 Jun 2024 18:08:52 +0000", "Sun, 16 Jun 2024 18:08:52 GMT",
                                 "2024-06-16T21:08:52+03:00", "2024-06-16T18:08:52Z", "2024-06-16 18:08:52"])
def test_published_utc(raw):
    assert parse_published_at(raw) == datetime(2024, 6, 16, 18, 8, 52, tzinfo=timezone.utc)


def test_unknown_and_date_only():
    assert parse_published_at("2024-06-16") == datetime(2024, 6, 16, tzinfo=timezone.utc)
    for raw in (None, "", "???", "2024-02-31"):
        assert parse_published_at(raw) is None


@pytest.mark.parametrize("raw,minimum,maximum,currency,period", [
    ("от 220 000 до 330 000 ₽", 220000, 330000, "RUB", "mo"),
    ("от 200 тыс. руб.", 200000, None, "RUB", "mo"),
    ("до 99\u00a0000 руб.", None, 99000, "RUB", "mo"),
    ("$55-$125/hr", 55, 125, "USD", "hr"),
    ("$3K-$10K/mo", 3000, 10000, "USD", "mo"),
    ("$75,000-$165,000", 75000, 165000, "USD", "yr"),
    ("2500-3300 €", 2500, 3300, "EUR", "mo"),
    ("€2.5k - €4k per month", 2500, 4000, "EUR", "mo"),
    ("$15/hour", 15, 15, "USD", "hr"),
    ("500 USD/mo", 500, 500, "USD", "mo"),
    ("$10,000/yr", 10000, 10000, "USD", "yr"),
    ("20 000 ₽/мес", 20000, 20000, "RUB", "mo"),
    ("$1/$3. Compensation $120,000 per year", 120000, 120000, "USD", "yr"),
])
def test_pay(raw, minimum, maximum, currency, period):
    s = parse_salary(raw)
    assert (s.minimum, s.maximum, s.currency, s.period) == (minimum, maximum, currency, period)


@pytest.mark.parametrize("raw", ["$1/$3", "$1", "$3", "$14/hr", "$499/mo", "19999 ₽/мес",
                                 "$9,999/yr", "$2000-$1000/mo", "2026", "3 года опыта", ""])
def test_invalid_pay(raw):
    assert not parse_salary(raw).currency


def test_ad_spend_before_salary(sample):
    text = "Manage $50,000 per month in ad spend. Salary: $120,000 per year."
    vacancy = normalize(replace(sample, description_snippet=text))
    assert vacancy.salary_raw == "$120,000 per year"
    assert (vacancy.salary_min, vacancy.salary_max, vacancy.salary_currency, vacancy.salary_period) == (
        120000, 120000, "USD", "yr")


def test_ad_spend_across_platforms_is_not_salary():
    text = "Manage ad spend across Google, Meta and TikTok of $50k/month"
    salary = parse_salary(text, description=True)
    assert salary.minimum is None
    assert not salary.raw


def test_hirify_salary_after_ad_spend():
    body = '<a href="/jobs/123-ai"><h2>AI Engineer</h2>Manage $50k/month in ad spend. Salary: $120k/year</a>'
    vacancy, = public_cards.hirify(lambda url: body)
    assert vacancy.salary_raw == "$120k/year"
    assert vacancy.salary_min == 120000.0


@pytest.mark.parametrize("text,expected", [
    ("Equipment $800/mo. Compensation: $90,000 per year.", "$90,000 per year"),
    ("Budget: $15,000/mo, pay: $60/hr", "$60/hr"),
    ("Revenue $500k/year and base salary $110k/year", "$110k/year"),
    ("Rate: $55/hr; manage a budget of $10,000/mo", "$55/hr"),
    ("Бюджет 500 000 ₽/мес\nОклад 120 000 ₽/мес", "120 000 ₽/мес"),
    ("$900/month equipment allowance. Вилка: 150 000-200 000 ₽", "150 000-200 000 ₽"),
    ("$750/mo. $100,000 annual salary", "$100,000"),
    ("$2000/mo Salary: $5000/mo", "$5000/mo"),
    ("Manage $50k/mo in ad spend Salary: $120k/year", "$120k/year"),
    ("Salary: $120,000 per year and manage a budget of $50,000 per month.", "$120,000 per year"),
    ("$5k/month in ad spend and a salary of $100k/year", "$100k/year"),
    ("$5k/month in ad spend\nSalary\n$100k/year", "$100k/year"),
    ("Salary:\n$120,000", "$120,000"),
    ("$800/mo and $55/hr hourly rate", "$55/hr"),
    ("$750/mo. Salary: $3/hr", "$750/mo"),
    ("Remote work for $70/hr", "$70/hr"),
])
def test_description_prefers_pay(text, expected):
    assert parse_salary(text, description=True).raw == expected


@pytest.mark.parametrize("text", [
    "Manage $50,000 per month in ad spend",
    "Annual budget: $100,000-$200,000",
    "Budget: $5k/month - $10k/month",
    "Budget\n$5000/month",
    "$5000/month for ads and marketing spend",
    "Revenue from subscriptions is $40k/month",
    "Revenue growth rate: $100,000 per year",
    "Manage an ad budget of 10 accounts at $1,000/month",
    "$1,000,000/year ARR", "MRR: $20,000 per month",
    "Raised $500k-$800k", "Funding from $100,000", "Valuation: up to $800k",
    "Рекламные расходы 120 000 ₽ в месяц", "Оборот от 300 000 ₽",
    "200 000 ₽/мес выручки", "Управление бюджетом 100 000 ₽/мес",
])
def test_description_ignores_business_amounts(text):
    assert not parse_salary(text, description=True).currency


def test_hourly_rate_in_description():
    salary = parse_salary("Annual budget $50k per year. Hourly rate: $65", description=True)
    assert (salary.minimum, salary.period) == (65, "hr")


def test_stats(sample):
    rows = [normalize(replace(sample, category="ai_agents", salary_raw=s))
            for s in ["$30-$70/hr", "$60/hr", "$990/mo", "до 130 000 ₽", "$3"]]
    rows.append(replace(rows[0], category="sites_mvp"))
    stats = salary_stats(rows)
    assert len(stats) == 4
    assert next(r for r in stats if r["count"] == 2) == dict(
        category="ai_agents", currency="USD", period="hr", minimum=30, maximum=70, median=55, count=2)


@pytest.mark.parametrize("title,category", [
    ("Инженер ИИ", "ai_agents"), ("LLM Agent Developer", "ai_agents"),
    ("Telegram чат-бот", "bots_messengers"), ("Разработчик Битрикс24", "crm_automation"),
    ("Парсинг данных", "parsers_analytics"), ("Data Engineer", "parsers_analytics"),
    ("BI-разработчик", "parsers_analytics"), ("ETL / BI", "parsers_analytics"),
    ("AI-powered CRM", "ai_agents"), ("Bot Developer", "bots_messengers"),
    ("Сайт для MVP", "sites_mvp"), ("Full-stack developer", "sites_mvp"),
])
def test_profiles(sample, title, category):
    v = score_vacancy(replace(sample, title=title))
    assert v.category == category and 0 < v.score <= 100 and v.match_reasons


@pytest.mark.parametrize("title", ["Стажёр AI", "Стажер Web", "Журналист про AI", "Копирайтер с ChatGPT",
                                   "Колл-центр CRM", "Оператор кол-центра AI", "Водитель AI",
                                   "Курьер CRM", "Бухгалтер BI", "Бариста", "Intern AI"])
def test_reject(sample, title):
    assert score_vacancy(replace(sample, title=title, salary_raw="$55/hr")).score == 0


@pytest.mark.parametrize("title", [
    "Тестирование сайтов", "Тестирование ботов", "Удалённо (только iPhone)",
    "Тестировщик сайтов", "Ищу тестировщика сайтов", "Тестировщик мобильных приложений",
    "Copy Writer", "Content Writer", "Creative Strategist", "Python Coding AI Trainer",
    "AI Prompt Engineering & Evaluation", "Client Relations Support Coordinator",
    "Technical Support Engineer", "Customer Support", "QA Lead", "FullStack QA Engineer",
    "QA Automation Engineer", "Application Security", "AI Security Researcher",
    "Дизайнер рекламных креативов с AI", "Copywriter / Dubai Engineer",
])
def test_noise_overrides_profile_hits(sample, title):
    v = score_vacancy(replace(sample, title=title, tags=["AI", "CRM"],
                              description_snippet="BI dashboards, paid bi-weekly"))
    assert (v.score, v.category, v.match_reasons) == (0, "", [])


@pytest.mark.parametrize("text", [
    "paid bi-weekly", "Paid bi‑weekly", "bi-monthly payments",
    "email billing Netlify fulfillment xCRM MVPs SaaSy robotics capital",
])
def test_short_keywords_do_not_match_fragments(sample, text):
    v = score_vacancy(replace(sample, title="Coordinator", description_snippet=text))
    assert v.score == 0 and not v.category


def test_support_coordinator_pay_frequency(sample):
    v = score_vacancy(replace(sample, title="Client Relations Support Coordinator (CRSC)",
                              source_category="Customer Support", description_snippet="paid bi-weekly"))
    assert v.score == 0 and not v.category


@pytest.mark.parametrize("title", ["Копирайтер / AI Engineer", "Автоматизация колл-центра"])
def test_noise_exceptions(sample, title):
    assert score_vacancy(replace(sample, title=title)).score > 0


@pytest.mark.parametrize("company", ["Сбер", "Сбербанк", "Яндекс", "ВТБ", "Т-Банк", "МТС", "ВК", "NVIDIA",
                                     "GitLab", "Red Hat", "Thomson Reuters", "Reddit", "Bybit", "Fix Price",
                                     "S7 Airlines", "Cloud.ru", "ГК Альфа", "ГНИВЦ", "Группа компаний Альфа"])
def test_enterprise(sample, company):
    v = score_vacancy(replace(sample, company=company))
    assert v.is_enterprise and v.score == score_vacancy(sample).score - 25
    assert "крупная компания -25" in v.match_reasons


@pytest.mark.parametrize("company", [
    "A.Team", "Lemon.io", "DataAnnotation.tech", "Code4AI", "Top Selection", "NEWHR",
    "Vital Partners", "Hireway", "Рекрутер Анна", "Hireway / Top Selection",
])
def test_agency_penalty(sample, company):
    v = score_vacancy(replace(sample, company=company))
    assert not v.is_enterprise and v.category == "ai_agents"
    assert 0 < v.score == score_vacancy(sample).score - 15
    assert v.match_reasons.count("агентство/биржа -15") == 1


@pytest.mark.parametrize("company", ["S70", "CloudXru", "ЛогКом", "A-Team", "LemonXio", "Рекрутеры"])
def test_company_name_boundaries(sample, company):
    v = score_vacancy(replace(sample, company=company, description_snippet="Hireway, Reddit"))
    assert not v.is_enterprise and v.score == score_vacancy(sample).score


@pytest.mark.parametrize("kind", ["Contract", "part-time", "проектная", "ИП", "B2B", "B2B SaaSy"])
def test_bonuses(sample, kind):
    base = score_vacancy(sample).score
    v = score_vacancy(replace(sample, employment_type=kind, salary_raw="$15/hr"))
    assert v.is_contract and v.score == base + 30
    assert score_vacancy(replace(sample, salary_raw="$3")).score == base


@pytest.mark.parametrize("title", ["AI Engineer B2B SaaS", "Проектный менеджер CRM"])
def test_not_contract(sample, title):
    assert not score_vacancy(replace(sample, title=title)).is_contract


@pytest.mark.parametrize("source,domain", [("wwr", "labs.tmvshot.app"), ("habr", "tmvlabs.ru")])
def test_pitch(sample, source, domain):
    for title in ("AI — RAG", "AI " * 2000):
        v = score_vacancy(replace(sample, title=title, source=source))
        pitch = generate_pitch(v)
        assert 3 <= len(pitch.splitlines()) <= 4
        assert "—" not in pitch and domain in pitch and "@cebbit" in pitch and len(pitch) < 500


def test_pitch_support_with_hr_call():
    v = Vacancy("habr", "1", "AI-инженер для автоматизации поддержки", "ACME", "", category="ai_agents",
                description_snippet="Нужно готовить ответы на тикеты. Этап отбора: созвон с HR.")
    pitch = generate_pitch(v)
    assert "ответ по истории обращения" in pitch and "запись звонка" not in pitch


@pytest.mark.parametrize("title,description,offer", [
    ("AI для поддержки", "Анализ звонков и сверка счетов", "ответ по истории обращения"),
    ("AI для заявок", "Поддержка и тикеты", "входящие заявки"),
    ("AI Engineer", "Тикеты. Этап отбора: видеозвонок с рекрутером", "ответ по истории обращения"),
    ("AI Engineer", "Нужен саппорт", "ответ по истории обращения"),
    ("AI Engineer", "Этап отбора: созвон с HR", "ответ в ваших документах"),
    ("AI Engineer", "Видеозвонок с рекрутером", "ответ в ваших документах"),
    ("AI Engineer", "Анализ звонков с клиентами", "запись звонка"),
    ("AI Engineer", "Sales call transcription", "запись звонка"),
])
def test_pitch_task_priority(sample, title, description, offer):
    v = replace(sample, category="ai_agents", title=title, description_snippet=description)
    assert offer in generate_pitch(v)


@pytest.mark.parametrize("category,hints", [
    ("ai_agents", ["calls", "invoices", "поддержка", "заявки", "RAG"]),
    ("bots_messengers", ["запись", "заказ", "поддержка", "оплата", "Telegram"]),
    ("crm_automation", ["дубликаты", "payment", "просрочка", "распределение", "CRM"]),
    ("parsers_analytics", ["цены", "остатки", "отзывы", "реклама", "ETL"]),
    ("sites_mvp", ["каталог", "portal", "booking", "MVP", "сайт"]),
])
@pytest.mark.parametrize("lang,domain,duration", [
    ("ru", "https://tmvlabs.ru", "1-2 недели"), ("en", "https://labs.tmvshot.app", "1-2 weeks"),
])
def test_pitch_variants(sample, category, hints, lang, domain, duration):
    variants = set()
    for hint in hints:
        v = replace(sample, category=category, description_snippet=hint, title="Пульт — Seamless Game-Changer")
        text = generate_pitch(v, lang)
        assert text == generate_pitch(v, lang)
        assert text.endswith("?") and text.count("?") == 1
        assert duration in text and domain in text and "@cebbit" in text and "TMV Labs" in text
        assert not any(word in text.lower() for word in
                       ("—", "пульт", "leverage", "seamless", "game-changer", "в рамках данного предложения"))
        variants.add(text)
    assert len(variants) == 5
