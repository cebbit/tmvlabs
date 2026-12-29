import re
from urllib.parse import urlsplit

from lxml import html

from models import Vacancy
from salary import normalize, parse_salary


def clean(value):
    if isinstance(value, dict):
        value = value.get("name") or value.get("title") or value.get("value")
    if isinstance(value, list):
        return ", ".join(filter(None, map(clean, value)))
    s = " ".join(str(value or "").split())
    return "" if s in ("?", "-", "—", "null") else s


def plain(value):
    text = clean(value)
    if re.search(r"</?\w+[^>]*>", text):
        root = html.fragment_fromstring(text, create_parent=True)
        return clean(" ".join(root.xpath(".//text()[not(parent::script or parent::style)]")))
    return text


def truth(value):
    return clean(value).lower() in {"true", "1", "да", "yes", "remote"}


def money(value):
    if not isinstance(value, dict):
        return clean(value)
    for key in ("text", "formatted", "raw"):
        if value.get(key):
            return clean(value[key])
    low = value.get("from") or value.get("min") or value.get("value")
    high = value.get("to") or value.get("max")
    if not (low or high):
        return ""
    parts = [f"от {low}" if low else "", f"до {high}" if high else "",
             clean(value.get("currency")), clean(value.get("period"))]
    return " ".join(filter(None, parts))


def make(source, key, title, company, url, *, salary="", location="", remote=False,
         tags=None, description="", date="", kind="", section=""):
    key, title, url = clean(key), clean(title), clean(url)
    if not key or not title or not url or urlsplit(url).scheme != "https" or not urlsplit(url).hostname:
        raise ValueError(f"{source}: некорректный ID, заголовок или ссылка")
    if isinstance(tags, str):
        tags = re.split(r"[,;]", tags)
    tags = list(dict.fromkeys(filter(None, map(clean, tags or []))))
    location = clean(location)
    remote = truth(remote) or bool(re.search(r"удал[её]н|\bremote\b", location, re.I))
    description = plain(description)
    if not salary:
        salary = parse_salary(description, description=True).raw
    snippet = description if len(description) <= 800 else description[:801].rsplit(" ", 1)[0]
    return normalize(Vacancy(source, key, title, clean(company), url, money(salary),
                             is_remote=remote, tags=tags, description_snippet=snippet,
                             published_at=clean(date), location=location,
                             employment_type=clean(kind), source_category=clean(section)))


def from_record(source, row, key, url):
    kind = clean(row.get("employment") or row.get("type"))
    if truth(row.get("parttime")) or truth(row.get("partTime")):
        kind = "part-time"
    return make(source, key, row.get("position") or row.get("title"), row.get("company"), url,
                salary=row.get("salary"), location=row.get("city") or row.get("location"),
                remote=row.get("remote") or row.get("isRemote") or row.get("is_remote"),
                tags=row.get("skills") or row.get("tags"), description=row.get("description"),
                date=row.get("published_at") or row.get("publishedAt") or row.get("date"),
                kind=kind, section=row.get("category"))


def node_text(node):
    return clean(" ".join(node.itertext()))


def first(nodes):
    return node_text(nodes[0]) if nodes else ""
