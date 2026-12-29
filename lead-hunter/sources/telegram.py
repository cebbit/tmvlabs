"""Read public Telegram previews, without a Telegram account or Bot API."""
import logging
import os
import re
import time

from lxml import html

from models import ROOT
from salary import parse_salary
from sources.common import clean, make

BASE = "https://t.me/s/"
CONFIG = ROOT / "config/telegram_channels.txt"
USERNAME = r"[A-Za-z][A-Za-z0-9_]{3,31}"
MENTION = re.compile(rf"(?<![\w.+-])@{USERNAME}(?!\w)")
CONTACT_TOKEN = re.compile(
    rf"(?P<mention>{MENTION.pattern})"
    r"|\b(?P<channel>канал\w*|channel\b|подпис\w*|наш\s+тг\b)"
    r"|\b(?P<contact>контакт\w*|отклик\w*|пишите|писать|связ\w*|резюме|обраща\w*|"
    r"рекрутер\w*|менеджер\w*|contact|apply|dm|reach\s+out|hr)\b", re.I,
)
COMPANY = re.compile(r"^(?:компания|работодатель|company|employer)\s*[:\-–—]\s*(.+)", re.I)
SYSTEM = {"@telegram", "@durov", "@botfather", "@jobs", "@support", "@username", "@admin"}


def channels():
    raw = os.getenv("TELEGRAM_CHANNELS", "").strip()
    names = raw.split(",") if raw else CONFIG.read_text(encoding="utf-8").splitlines()
    result = {}
    for name in names:
        name = name.strip().lstrip("@")
        if re.fullmatch(USERNAME, name):
            result.setdefault(name.lower(), name)
    if not result:
        raise ValueError("Telegram: нет каналов для чтения")
    return list(result.values())


def _contact(lines, channel):
    first = last = ""
    marked = False
    label = None
    for line in lines:
        role, label = label, None
        tokens = list(CONTACT_TOKEN.finditer(line))
        if tokens and line.endswith(":") and tokens[-1].lastgroup in ("contact", "channel"):
            label = tokens[-1].lastgroup
        for index, token in enumerate(tokens):
            # Маркер относится к следующему упоминанию, даже если в строке их несколько.
            if token.lastgroup != "mention":
                role = token.lastgroup
                continue
            name = token.group()
            key = name.lower()
            marked = marked or role is not None
            is_channel = role == "channel"
            if is_channel:
                role = None
            if key == "@" + channel.lower() or key.endswith("bot") or key in SYSTEM:
                continue
            if is_channel:
                continue
            # Подпись вроде @alice_hiring (HR) действует только в том же предложении.
            if role == "contact" or (
                label is None and index == len(tokens) - 2 and tokens[-1].lastgroup == "contact"
                and not re.search(r"[.!?]", line[token.end():tokens[-1].start()])
            ):
                return name
            first = first or name
            last = name
    return last if marked else first


def personal_contact(v):
    """Older scans could save a labelled channel as the only contact."""
    contact = (v.contact or "").strip()
    if not contact or v.source != "telegram":
        return contact
    channel = v.external_id.partition("/")[0].lstrip("@")
    if contact.casefold() == "@" + channel.casefold():
        return ""
    if contact.casefold() in v.description_snippet.casefold():
        if not _contact(v.description_snippet.splitlines(), channel):
            return ""
    return contact


ROLE_LABEL = re.compile(
    r"^(?:вакансия|позиция|роль|кто нужен|ищем|должность|vacancy|position|role)\s*:\s*", re.I)
INTRO = re.compile(
    r"^(?:всем привет|привет всем|добрый день|коллеги|друзья|они уже здесь|что[- ]то вкусное|"
    r"в команду|(?:(?:новая|горячая) )?вакансия|vacancy|позиция|должность|роль|кто нужен|position|role|"
    r"(?:мы )?ищем(?: (?:к себе )?в команду)?|нам нужен|требуется)\b[\s,.:!?\-–—]*", re.I)
NON_TITLE = re.compile(
    r"^(?:https?://|t\.me/|подборка вакансий\b|(?:грейд|grade|уровень|зарплата|оклад|вилка|бюджет|salary|контакты?|"
    r"отклик|канал|формат|локация|занятость|график|опыт|стек|условия|задачи|требования|"
    r"обязанности|о нас|пишите|подписывайтесь)\b)", re.I)
ROLE = re.compile(
    r"\b(?:разработчик\w*|программист\w*|инженер\w*|аналитик\w*|архитектор\w*|дизайнер\w*|"
    r"менеджер\w*|специалист\w*|интегратор\w*|автоматизатор\w*|маркетолог\w*|руководител\w*|"
    r"тимлид\w*|девопс\w*|тестировщик\w*|tester|developer|engineer|analyst|architect|designer|manager|specialist|"
    r"scientist|consultant|lead|devops|qa|cto|sre|backend|frontend|full[ -]?stack)\b", re.I)
EMPTY_ROLE = re.compile(
    r"(?:(?:junior|middle|senior|джун|мидл|сеньор)[+]?|вас|тебя|кого мы ищем|"
    r"remote|удал[её]н(?:ка|но)|офис|гибрид|full-time|part-time|контракт|проект)", re.I)
SPECIALTY = re.compile(
    r"\b(?:ai|ml|llm|ии|bi|crm|python|java|golang|php|react|javascript|1с|n8n|etl|sql|"
    r"telegram|боты?|веб|сайт\w*|mvp|парсинг|автоматизаци\w*)\b", re.I)


def _headline(lines):
    role = fallback = ""
    for raw in lines:
        line = re.sub(r"(?<!\w)#\w+", "", MENTION.sub("", raw))
        line = re.sub(r"^[^\w]+", "", clean(line))
        # A labelled role further down outranks even a plausible first line.
        labelled = False
        while line:
            label = ROLE_LABEL.match(line)
            prefix = label or INTRO.match(line)
            if not prefix:
                break
            labelled = labelled or bool(label)
            line = re.sub(r"^[^\w]+", "", line[prefix.end():])
        line = line.strip(" |,.:;!?-–—")
        if (not re.search(r"[^\W\d_]", line) or COMPANY.match(line) or NON_TITLE.match(line)
                or EMPTY_ROLE.fullmatch(line)):
            continue
        title = line[:110].rstrip()
        if labelled:
            return title
        if not role and ROLE.search(line):
            role = title
        if not fallback and SPECIALTY.search(line):
            fallback = title
    return role or fallback


def parse(body, channel=None):
    doc = html.fromstring(body)
    wraps = doc.find_class("tgme_widget_message_wrap")
    if not wraps:
        raise ValueError("Telegram: нет разметки публичных постов")
    rows = []
    for wrap in wraps:
        post = wrap.xpath("string(.//@data-post)")
        match = re.fullmatch(rf"({USERNAME})/([0-9]+)", post)
        nodes = wrap.find_class("tgme_widget_message_text")
        if not match or not nodes or (channel and channel.lower() != match[1].lower()):
            continue
        name, number = match.groups()
        node = nodes[0]
        for br in node.iter("br"):
            br.tail = "\n" + (br.tail or "")
        lines = list(filter(None, map(clean, node.text_content().splitlines())))
        title = _headline(lines)
        if not title:
            continue
        company = next((m[1] for line in lines if (m := COMPANY.match(re.sub(r"^[^\w]+", "", line)))),
                       "@" + name)
        text = "\n".join(lines)
        vacancy = make("telegram", f"{name.lower()}/{number}", title, company, f"https://t.me/{post}",
                       salary=parse_salary(text, description=True).raw, description=text,
                       date=wrap.xpath("string(.//time/@datetime)"),
                       remote=bool(re.search(r"удал[её]н|\bremote\b", text, re.I)))
        vacancy.contact = _contact(lines, name)
        rows.append(vacancy)
    return rows


def fetch(get):
    succeeded = False
    for index, channel in enumerate(channels()):
        if index:
            time.sleep(0.4)
        try:
            rows = parse(get(BASE + channel), channel)
        except Exception as exc:
            logging.warning("Telegram @%s: %s", channel, type(exc).__name__)
            continue
        succeeded = True
        yield from rows
    if not succeeded:
        raise ValueError("Telegram: не удалось прочитать ни одного канала")
