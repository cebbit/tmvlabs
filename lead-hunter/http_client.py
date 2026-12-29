import time
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

AGENT = "TMV Labs Lead Hunter/1.0 (+https://tmvlabs.ru)"
MAX_BYTES = 16 * 1024 * 1024


class FetchError(RuntimeError):
    pass


def get(url, params=None, *, timeout=15, retries=2):
    if params:
        url += ("&" if "?" in url else "?") + urlencode(params, doseq=True)
    request = Request(url, headers={"User-Agent": AGENT, "Accept-Encoding": "identity"})
    for attempt in range(retries + 1):
        try:
            with urlopen(request, timeout=timeout) as response:
                body = response.read(MAX_BYTES + 1)
                if len(body) > MAX_BYTES:
                    raise FetchError("Ответ больше 16 МиБ")
                return body.decode(response.headers.get_content_charset() or "utf-8-sig")
        except (OSError, HTTPException) as exc:
            permanent = isinstance(exc, HTTPError) and exc.code < 500 and exc.code not in (408, 429)
            if isinstance(exc, HTTPError):
                exc.close()
            if permanent or attempt == retries:
                raise FetchError(f"{urlsplit(url).hostname}: {exc}") from exc
            time.sleep(1.5 * 2**attempt)
