import json
from urllib.parse import quote

from lxml import html

from sources.common import clean, from_record

URL = "https://facancy.ru/vacancies"


def parse(body):
    scripts = html.fromstring(body).xpath('//script[@id="__NEXT_DATA__"]/text()')
    if not scripts:
        raise ValueError("Facancy: отсутствует __NEXT_DATA__")
    rows = json.loads(scripts[0])["props"]["pageProps"]["vacancies"]
    if isinstance(rows, dict):
        rows = rows.get("data", rows.get("items"))
    if not isinstance(rows, list):
        raise ValueError("Facancy: нет массива vacancies")
    results = []
    for row in rows:
        slug = clean(row.get("slug")).strip("/")
        if not slug:
            raise ValueError("Facancy: отсутствует slug")
        results.append(from_record("facancy", row, row.get("id"), URL + "/" + quote(slug)))
    return results


def fetch(get):
    return parse(get(URL))
