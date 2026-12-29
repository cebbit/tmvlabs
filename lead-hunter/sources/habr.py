import re
from urllib.parse import urlsplit

from lxml import html

from sources.common import clean, first, make, node_text

BASE = "https://career.habr.com"
PATTERN = re.compile(r"^/vacancies/(\d+)/?$")


def _container(link):
    """An inner header can omit the salary and skills. Stop at the feed boundary."""
    previous = None
    for el in link.iterancestors():
        if el.tag == "article" or "vacancy-card" in el.get("class", "").split():
            return el
        if el.tag in ("body", "html", "main"):
            break
        ids = {urlsplit(x).path.rstrip("/") for x in el.xpath('.//a/@href[contains(.,"/vacancies/")]')
               if PATTERN.fullmatch(urlsplit(x).path)}
        if len(ids) > 1:
            break
        previous = el
    return previous


def _parse_card(card, link, key):
    company = first(card.xpath('.//a[contains(@href,"/companies/") and normalize-space()]'))
    company = company or first(card.xpath('.//*[contains(@class,"__company")]'))
    text = node_text(card)
    salary = ""
    if not re.search(r"зарплата не указана|похожие специалисты получают", text, re.I):
        salary = first(card.xpath('.//*[contains(@class,"salary")]'))
        if not salary:
            salary = next((clean(s) for s in card.itertext() if re.search(r"\d.*[₽$€]", s)), "")
    cities = card.xpath('.//a[contains(@href,"city") or contains(@href,"locations")]')
    location = ", ".join(map(node_text, cities)) or first(card.xpath(
        './/*[contains(@class,"location") or contains(@class,"__city") or contains(@class,"__place")]'))
    if not location:
        location = first(card.xpath('.//*[contains(@class,"__meta")]'))
    tags = card.xpath('.//a[contains(@href,"skills") or contains(@class,"skill") or contains(@class,"tag")]')
    if not tags:
        tags = card.xpath('.//*[contains(@class,"__skills")]//*[self::a or self::span][not(.//a or .//span)]')
    dates = card.xpath(".//time/@datetime")
    title = first(card.xpath('.//*[contains(@class,"__title")]')) or node_text(link)
    return make("habr", key, title, company, BASE + "/vacancies/" + key,
                salary=salary, location=location, remote=bool(re.search(r"удал[её]н|\bremote\b", text, re.I)),
                tags=list(map(node_text, tags)),
                date=dates[0] if dates else first(card.xpath('.//time | .//*[contains(@class,"__date")]')))


def parse(body):
    root = html.fromstring(body)
    result = {}
    for link in root.xpath('//a[contains(@href,"/vacancies/")]'):
        match = PATTERN.fullmatch(urlsplit(link.get("href")).path)
        if not match or not node_text(link) or match[1] in result:
            continue
        card = _container(link)
        if card is not None:
            result[match[1]] = _parse_card(card, link, match[1])
    if not result and not re.search(r"Найдено 0 вакансий|Вакансий не найдено", node_text(root), re.I):
        raise ValueError("Не найдены карточки Хабра")
    return list(result.values())


def fetch(get):
    return parse(get(BASE + "/vacancies", {"q": "AI", "type": "all"}))
