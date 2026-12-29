import json
from urllib.parse import quote

from sources.common import clean, from_record

URL = "https://geekjob.ru/json/find/vacancy"


def parse(body):
    obj = json.loads(body)
    data = obj.get("data", obj)
    if isinstance(data, dict):
        rows = next((data[k] for k in ("vacancies", "vacancy", "items", "list", "result", "results", "docs")
                     if isinstance(data.get(k), list)), None)
    else:
        rows = data
    if not isinstance(rows, list):
        raise ValueError("Geekjob: отсутствует список вакансий")
    blocks = (obj, data, obj.get("pagination"), obj.get("meta"))
    count = next((int(d["pagecount"]) for d in blocks if isinstance(d, dict) and "pagecount" in d), None)
    if count is None or count < 0 or (rows and not count):
        raise ValueError("Geekjob: отсутствует корректный pagecount")
    results = []
    for row in rows:
        key = clean(row.get("id") or row.get("_id"))
        results.append(from_record("geekjob", row, key, "https://geekjob.ru/vacancy/" + quote(key, safe="")))
    return results, count


def fetch(get):
    first, pages = parse(get(URL, {"page": 1}))
    yield from first
    errors = []
    for page in range(2, pages + 1):
        try:
            rows, _ = parse(get(URL, {"page": page}))
        except Exception as exc:
            errors.append(f"страница {page}/{pages}: {exc}")
            continue
        yield from rows
    if errors:
        raise ValueError("Geekjob, " + ", ".join(errors))
