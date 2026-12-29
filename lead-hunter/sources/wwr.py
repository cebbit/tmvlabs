from urllib.parse import urlsplit
from xml.etree import ElementTree

from sources.common import clean, make

URL = "https://weworkremotely.com/remote-jobs.rss"


def parse(body):
    root = ElementTree.fromstring(body)
    if root.find("channel") is None:
        raise ValueError("WWR: отсутствует канал RSS")
    result = []
    for item in root.findall("./channel/item"):
        fields = {e.tag.split("}")[-1]: clean(e.text) for e in item}
        company, sep, title = fields["title"].partition(":")
        if not sep:
            title, company = company, fields.get("company", "")
        url = fields["link"]
        path = urlsplit(url)
        if path.hostname not in ("weworkremotely.com", "www.weworkremotely.com"):
            raise ValueError("WWR: неизвестный домен вакансии")
        result.append(make("wwr", path.path.rstrip("/").split("/")[-1], title, company, url,
                           remote=True, salary=fields.get("salary"), description=fields.get("description"),
                           location=fields.get("region"), date=fields.get("pubDate"),
                           kind=fields.get("type"), section=fields.get("category")))
    return result


def fetch(get):
    return parse(get(URL))
