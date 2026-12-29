"""Optional boards: require machine-readable cards in the actual HTTP response."""
import re
from urllib.parse import urlsplit

from lxml import html

from salary import parse_salary
from sources.common import first, make, node_text

BOARDS = {
    "budu": ("https://budu.jobs/vacancies", re.compile(r"/vacancy/([\da-fA-F-]{36})/?")),
    "hirify": ("https://hirify.me/", re.compile(r"/jobs/(\d+)-[^/]+/?")),
}


def parse(body, source):
    url, pattern = BOARDS[source]
    host = urlsplit(url).hostname
    cards = {}
    for link in html.fromstring(body).xpath("//a[@href]"):
        target = urlsplit(link.get("href"))
        match = pattern.fullmatch(target.path)
        if not match or target.hostname not in (None, host):
            continue
        title = first(link.xpath('.//*[@itemprop="title" or self::h1 or self::h2 or self::h3 or self::h4]'))
        if not title:
            title = first(link.xpath('.//*[contains(translate(@class,"TITLE","title"),"title")]'))
        if not title:
            continue
        company = first(link.xpath('.//*[@itemprop="hiringOrganization" or contains(translate(@class,"COMPANY","company"),"company")]'))
        text = node_text(link)
        salary = first(link.xpath('.//*[contains(translate(@class,"SALARY","salary"),"salary")]'))
        cards[match[1]] = make(source, match[1], title, company, "https://" + host + target.path,
                               salary=salary or parse_salary(text, description=True).raw, description=text,
                               remote=bool(re.search(r"удал[её]н|\bremote\b", text, re.I)),
                               date=next(iter(link.xpath(".//time/@datetime")), ""))
    if not cards:
        raise ValueError(f"{source}: HTTP-ответ без распознаваемых карточек, источник пропущен")
    return list(cards.values())


def budu(get):
    return parse(get(BOARDS["budu"][0]), "budu")


def hirify(get):
    return parse(get(BOARDS["hirify"][0]), "hirify")
