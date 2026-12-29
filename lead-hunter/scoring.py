import re

from salary import normalize

PROFILES = {
    "ai_agents": r"\b(?:ai|ии|llms?|rag|gpt\w*|chatgpt|openai|langchain|langgraph|agentic|ml engineer|нейросет\w*|искусственн\w+ интеллект\w*)\b",
    "bots_messengers": r"\b(?:aiogram|telegram|телеграм\w*|whatsapp|messenger\w*|мессенджер\w*|(?:chat[ -]?)?bots?|(?:чат[ -]?)?бот(?:а|ов|ы)?|tg[ -]?бот\w*)\b",
    "crm_automation": r"\b(?:crm|amocrm|битрикс\w*|bitrix\w*|n8n|zapier|автоматизаци\w*|automation|salesforce|hubspot|make\.com|rpa)\b",
    # A hyphen is a word boundary in both "paid bi-weekly" and "BI-разработчик".
    "parsers_analytics": (r"\b(?:парс(?:инг|ер)\w*|scrap(?:e|ers?|ing)|crawlers?|etl|dwh|аналитик\w*|аналитическ\w*|"
                          r"data (?:engineer\w*|analyst\w*|science)|analytics|дашборд\w*|dashboard\w*|"
                          r"(?:power )?bi(?![-‐‑](?:weekly|monthly|annual(?:ly)?)\b))\b"),
    "sites_mvp": r"\b(?:сайт\w*|лендинг\w*|landing|web(?:site|flow|app)?s?|веб\w*|mvp|tilda|wordpress|full[ -]?stack|front[ -]?end|react|next\.?js)\b",
}
ENTERPRISE = re.compile(
    r"\b(?:сбер\w*|sber\w*|яндекс\w*|yandex\w*|втб|vtb|т[ -]?банк|т[ -]?банка|тинькофф|t[ -]?bank|"
    r"мтс|mts|вк|вконтакте|vk|nvidia|gitlab|red hat|thomson reuters|reddit|bybit|fix price|s7|"
    r"cloud\.ru|гк|гнивц|группа компаний)\b", re.I)
AGENCY = re.compile(
    r"\b(?:a\.team|lemon\.io|dataannotation|code4ai|top selection|newhr|vital partners|hireway|рекрутер(?=\s))\b", re.I)
CONTRACT = re.compile(r"\b(?:contract(?:or|ing)?|part[ -]?time|freelanc\w*|проектная|проектно|проектн\w* (?:работ\w*|сотрудничеств\w*|занятост\w*|договор\w*)|фриланс\w*|ип|b2b(?![ -]+(?:saas\b|sales|marketing|продаж\w*|маркетинг\w*))|гпх|частичная занятость)\b", re.I)
NOISE = re.compile(
    r"\b(?:стаж[её]р\w*|стажиров\w*|intern(?:ship)?|журналист\w*|journalist|водител\w*|driver|"
    r"курьер\w*|courier|бухгалтер\w*|accountant|тестирование (?:сайтов|ботов)|только iphone|"
    r"тестировщик\w* (?:сайтов|мобильных)|(?:copy|content) writer|creative strategist|ai trainer|"
    r"prompt engineering & evaluation|support coordinator|technical support engineer|customer support|"
    r"qa (?:lead|engineer|automation)|application security|security researcher|дизайнер рекламных креативов)\b", re.I)


def score_vacancy(v):
    if not v.salary_currency:
        normalize(v)
    v.match_reasons = []
    v.category, v.score = "", 0
    title = v.title.lower()
    details = " ".join([*v.tags, v.employment_type, v.source_category, v.description_snippet]).lower()
    text = title + " " + details
    v.is_enterprise = bool(ENTERPRISE.search(v.company))
    v.is_contract = v.is_contract or bool(CONTRACT.search(text))
    if NOISE.search(title):
        return v
    if re.search(r"копирайтер|copywriter", title) and not re.search(
            r"\b(?:ai|ии|llm)\b[ -]?(?:engineer|разработ|инженер)|langchain|langgraph|разработка ии\b", text):
        return v
    if re.search(r"(?:колл|кол|контакт|call|contact)[ -]?(?:центр|cent[er]{2})", title) and not re.search(
            r"автоматизац|automat|чат[ -]?бот|voicebot|chatbot", text):
        return v
    matches = []
    for category, pattern in PROFILES.items():
        primary = set(re.findall(pattern, title))
        secondary = set(re.findall(pattern, details)) - primary
        if primary or secondary:
            points = (50 if primary else 30) + min(15, 5 * (len(primary | secondary) - 1))
            matches.append((points, category, sorted(primary) + sorted(secondary)))
    if not matches:
        return v
    points, v.category, hits = max(matches, key=lambda item: item[0])
    v.match_reasons.append(", ".join(hits[:3]))
    for condition, bonus, reason in [(v.is_remote, 5, "удалённо"),
                                     (v.is_contract, 20, "проектная работа"),
                                     (v.salary_currency, 10, "указана ставка"),
                                     (v.is_enterprise, -25, "крупная компания"),
                                     (AGENCY.search(v.company), -15, "агентство/биржа")]:
        if condition:
            points += bonus
            v.match_reasons.append(f"{reason} {bonus:+d}")
    v.score = min(100, max(0, points))
    return v
