import html
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import quote

import http_client
from models import MAX_AGE_DAYS, ROOT, age_cutoff, parse_published_at
from salary import parse_salary
from scoring import score_vacancy
from sources import ALL, SOURCES
from sources.telegram import personal_contact
from storage import Storage

REPORT = ROOT / "reports/latest-scan.md"


def nice(text):
    return " ".join(str(text).split()).replace("—", "-").replace("–", "-")


def pay(v):
    return v.salary_raw if v.salary_currency else ""


def card(v):
    label = " · ".join(filter(None, [v.title, v.company]))
    info = " · ".join(filter(None, [pay(v), v.location, "We Work Remotely" if v.source == "wwr" else v.source]))
    lines = [f'<b>#{v.id} · {v.score}/100</b> <a href="{html.escape(v.url)}">{html.escape(nice(label))}</a>',
             html.escape(nice(info)), html.escape(nice(", ".join(v.match_reasons)))]
    if v.contact:
        lines.append("Контакт: " + html.escape(nice(v.contact)))
    return "\n".join(filter(None, lines))


DIGEST_LIMIT = 7
CATEGORIES = {
    "ai_agents": "ИИ-агенты", "bots_messengers": "Боты и мессенджеры",
    "crm_automation": "CRM и автоматизация", "parsers_analytics": "Парсеры и аналитика",
    "sites_mvp": "Сайты и MVP",
}
PLATFORMS = {
    "habr": "Хабр Карьера", "geekjob": "Geekjob", "facancy": "Facancy",
    "wwr": "We Work Remotely", "budu": "БУДУ", "hirify": "Hirify",
}
FOOTER = "<i>Портфолио для заходов: tmvlabs.ru · labs.tmvshot.app</i>"


def _field(value):
    text = re.sub(r"\bпульт\b", "панель", nice(value or ""), flags=re.I)
    text = re.sub(r"(?<!\w)(?:\+(?:5|10|20)|-15)(?!\w)", "", text)
    return html.escape(" ".join(text.split()))


def _platform(v):
    if v.source == "telegram":
        channel = re.match(r"https?://t\.me/(?:s/)?(\w+)/", v.url, re.I)
        if channel:
            return "@" + channel[1]
        if "/" in v.external_id:
            return "@" + v.external_id.partition("/")[0].lstrip("@")
        return v.company if v.company.startswith("@") else "Telegram"
    return PLATFORMS.get(v.source, v.source)


PILOTS = {
    "ai_agents": "проверить ответы агента на реальных вопросах",
    "bots_messengers": "собрать бота для приёма заявок",
    "crm_automation": "связать форму заявки с CRM",
    "parsers_analytics": "собрать первый отчёт по одному источнику",
    "sites_mvp": "запустить страницу с приёмом заявок",
}


def _angle(v, contact, salary):
    task = PILOTS.get(v.category, "проверить одну задачу")
    if contact:
        return f"Можно написать напрямую и предложить {task}."
    if v.is_contract:
        return f"Рассматривают проектную работу, предложите {task} за 1-2 недели."
    if salary:
        return "По ставке можно сравнить расходы на найм со стоимостью пилота на 1-2 недели."
    return f"Пока ищут специалиста, предложите {task} за 1-2 недели."


def _digest_card(v, number, contact):
    platform = _field(_platform(v))
    title = _field(v.title)
    company = _field(v.company)
    salary = _field(pay(v) or (v.salary_raw if parse_salary(v.salary_raw).currency else ""))
    heading = f"<b>{number}. {_field(CATEGORIES.get(v.category, 'Разработка'))}</b>"
    if salary:
        heading += f" · <b>{salary}</b>"
    url = html.escape(re.sub(r"—|\bпульт\b", lambda m: quote(m[0]), v.url, flags=re.I))
    link = f'<a href="{url}"><b>{title}</b></a>'
    if company and company.casefold() not in title.casefold() and company.casefold() not in (
            platform.casefold(), v.source.casefold(), platform.lstrip("@").casefold()):
        link += f" · {company}"
    info = [platform]
    if v.is_remote:
        info.append("удалёнка")
    if v.is_contract:
        info.append("контракт/проект")
    if contact:
        info.append(f"Контакт: <b>{contact}</b>")
    angle = _angle(v, contact, salary)
    return "\n".join([heading, link, " · ".join(info), f"<i>Угол захода:</i> {angle}"])


def _message(cards, contacts):
    label = f"Свежих сильных находок: {len(cards)}"
    if contacts:
        label += f" · с прямым контактом: {contacts}"
    header = f"🔎 <b>Вакансии · TMV Labs</b>\n<i>{label}</i>"
    return "\n\n".join([header, *(cards or ["Нет новых карточек для показа."]), FOOTER])


def digest(vacancies, *, limit=DIGEST_LIMIT):
    return build_digest(vacancies, limit=limit)[0]


def build_digest(vacancies, *, limit=DIGEST_LIMIT):
    if limit is not None and limit < 1:
        raise ValueError("Лимит должен быть положительным")
    cards, shown = [], []
    contacts = 0
    for v in vacancies:
        contact = _field(personal_contact(v))
        item = _digest_card(v, len(cards) + 1, contact)
        candidate = _message([*cards, item], contacts + bool(contact))
        if len(candidate.encode("utf-16-le")) > 4096 * 2:
            continue
        cards.append(item)
        shown.append(v.id)
        contacts += bool(contact)
        if len(shown) == limit:
            break
    return _message(cards, contacts), shown


def stats_text(stats):
    lines = [f"{r['category']} · {r['currency']}/{r['period']} · {r['minimum']:g}-{r['maximum']:g}"
             f" · медиана {r['median']:g} · {r['count']} шт." for r in stats]
    return "\n".join(lines) or "Пока нет ставок для сравнения."


def md(value):
    return re.sub(r"([\\*_\[\]\x60|#])", r"\\\1", html.escape(nice(value), quote=False))


@dataclass
class ScanRun:
    started_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat(timespec="seconds"))
    counts: dict = field(default_factory=dict)
    errors: dict = field(default_factory=dict)
    inserted: int = 0
    updated: int = 0
    leads: list = field(default_factory=list)

    def summary(self):
        message = f"Новых {self.inserted}, обновлено {self.updated}."
        if self.errors:
            message += " Ошибки у " + ", ".join(self.errors) + "."
        return message

    def markdown(self):
        lines = ["# TMV Labs Lead Hunter", "", self.started_at, "", self.summary(), "", "## Источники", ""]
        for source, count in self.counts.items():
            detail = " · " + md(self.errors[source]) if source in self.errors else ""
            lines.append(f"- {source} · получено {count}{detail}")
        lines += ["", "## Вакансии этого прогона", ""]
        for v in self.leads:
            link = v.url.replace(">", "%3E").replace("<", "%3C")
            fields = [f"#{v.id}", f"{v.score}/100", f"[{md(v.title)}](<{link}>)", md(v.company),
                      md(pay(v)), md(v.location), md(v.published_at), v.category,
                      "We Work Remotely" if v.source == "wwr" else v.source,
                      v.status, md(", ".join(v.match_reasons))]
            lines.append("- " + " · ".join(filter(None, fields)))
        return "\n".join(lines) + "\n"


def report_path(path):
    path = (ROOT / Path(path)).resolve()
    if ROOT not in path.parents or path.suffix.lower() != ".md" or path == ROOT / "README.md":
        raise ValueError("Для отчёта выбери отдельный .md внутри lead-hunter")
    return path


def scan(sources=None, report=REPORT, *, db=None, get=http_client.get, max_age_days=MAX_AGE_DAYS):
    cutoff = age_cutoff(max_age_days)
    path = report_path(report)
    names = list(dict.fromkeys(sources if sources is not None else SOURCES))
    if not names or set(names) - ALL.keys():
        raise ValueError("Нужен хотя бы один известный источник")
    db = db or Storage()
    run = ScanRun()
    unique = {}
    for name in names:
        run.counts[name] = 0
        try:
            for v in ALL[name](get):
                run.counts[name] += 1
                if cutoff and (date := parse_published_at(v.published_at)) and date < cutoff:
                    continue
                if score_vacancy(v).score > 0:
                    unique[v.source, v.external_id] = v
        except Exception as exc:
            run.errors[name] = f"{type(exc).__name__}: {exc}"
    run.leads = sorted(unique.values(), key=lambda v: v.score, reverse=True)
    run.inserted, run.updated = db.upsert_vacancies(run.leads)
    db.record_scan(run)
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as tmp:
        tmp.write(run.markdown())
    Path(tmp.name).replace(path)
    return run
