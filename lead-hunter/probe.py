"""Inspect first responses without writing to SQLite or sending anything."""
import json
from concurrent.futures import ThreadPoolExecutor
from xml.etree import ElementTree

from lxml import html

from http_client import get
from sources import facancy, geekjob, habr, public_cards, telegram, wwr

URLS = {
    "habr": habr.BASE + "/vacancies",
    "geekjob": geekjob.URL,
    "facancy": facancy.URL,
    "wwr": wwr.URL,
    "telegram": telegram.BASE,
    **{name: value[0] for name, value in public_cards.BOARDS.items()},
    "jobster": "https://jobster.pro/",
    "getmatch": "https://getmatch.ru/vacancies",
}
PARAMS = {"habr": {"q": "AI", "type": "all"}, "geekjob": {"page": 1}}


def inspect_source(name, request=get):
    details = []
    try:
        url = telegram.BASE + telegram.channels()[0] if name == "telegram" else URLS[name]
        body = request(url, PARAMS.get(name))
        if name == "geekjob":
            details.append("JSON " + ", ".join(json.loads(body).keys()))
            rows, count = geekjob.parse(body)
            details.append(f"страниц {count}")
        elif name == "wwr":
            item = ElementTree.fromstring(body).find("./channel/item")
            if item is not None:
                details.append("RSS " + ", ".join(e.tag for e in item))
            rows = wwr.parse(body)
        else:
            doc = html.fromstring(body)
            details.append(f"ссылок {len(doc.xpath('//a[@href]'))}")
            details.append(f"JobPosting {body.count('JobPosting')}")
            details.append("__NEXT_DATA__ " + str(len(doc.xpath('//script[@id="__NEXT_DATA__"]'))))
            if name == "habr":
                rows = habr.parse(body)
            elif name == "telegram":
                rows = telegram.parse(body)
            elif name == "facancy":
                rows = facancy.parse(body)
            elif name in public_cards.BOARDS:
                rows = public_cards.parse(body, name)
            else:
                candidates = doc.xpath('//a[contains(@href,"/vacanc") or contains(@href,"/job/")]/@href')
                return True, f"{name} · {' · '.join(details)} · примеры путей {candidates[:3]}"
        details.append(f"карточек {len(rows)}")
        for field in ("title", "company", "url", "salary_raw", "location", "is_remote", "tags", "published_at"):
            details.append(f"{field} {sum(bool(getattr(v, field)) for v in rows)}/{len(rows)}")
        if rows:
            details.append(rows[0].url)
        return bool(rows), f"{name} · {' · '.join(details)}"
    except Exception as exc:
        details.append(f"{type(exc).__name__}: {exc}")
        return False, f"{name} · {' · '.join(details)}"


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(inspect_source, URLS))
    for _, line in results:
        print(line)
    raise SystemExit(int(not all(ok for ok, _ in results)))
