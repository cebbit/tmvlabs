"""Parse quoted pay without converting currencies or time bases."""
import re
from collections import defaultdict
from dataclasses import dataclass
from statistics import median
from typing import Optional

CURRENCY = r"(?:USD|EUR|RUR|RUB|руб(?:лей|ля)?\.?|[₽$€])"
NUMBER = r"(?:\d{1,3}(?:[ ,]\d{3})+|\d+)(?:[.,]\d{1,2})?(?:\s*[kк]| *тыс\.?)?"
PERIOD = r"(?:hr?s?|hours?|hourly|mo(?:nth)?s?|monthly|yrs?|years?|yearly|annually|annum|час\w*|мес\w*\.?|год\w*)"
PATTERN = re.compile(
    rf"(?<![\w.,])(?:(?P<bound>от|до|from|up to)\s+)?"
    rf"(?P<c1>{CURRENCY})? *(?P<a>{NUMBER}) *(?P<c2>{CURRENCY})?"
    rf"(?: *(?:[-–—−]|to\b|до\b) *(?P<c3>{CURRENCY})? *(?P<b>{NUMBER}) *(?P<c4>{CURRENCY})?)?"
    rf"(?: *(?:/|per\b|a\b|в\b)? *(?P<p>{PERIOD})(?!\w))?", re.I)
MINIMUM = {"USD": {"hr": 15, "mo": 500, "yr": 10000},
           "EUR": {"hr": 15, "mo": 500, "yr": 10000},
           "RUB": {"hr": 1, "mo": 20000, "yr": 1}}
PAY = re.compile(r"\b(?:salary|compensation|pay|rate|hourly|annual|base|"
                 r"оплата|зарплата|оклад|ставка|вилка|доход)\b", re.I)
BUSINESS = re.compile(r"\b(?:spend|budgets?|revenue|arr|mrr|funding|raised|valuation|"
                      r"бюджет\w*|оборот\w*|выручк\w*|рекламн\w*)\b", re.I)
LABEL = rf"(?:{PAY.pattern}|{BUSINESS.pattern})"
FRAGMENT_BREAK = re.compile(r"[\n;!?]|\.(?!\d)")
NEXT_AMOUNT = re.compile(rf"\+|\b(?:and|but|with|plus|и|но)\b|"
                         rf"(?=(?:{PAY.pattern} +)?{LABEL} *(?::|of\b|is\b|[$€₽]|\d))", re.I)


@dataclass(frozen=True)
class Salary:
    raw: str = ""
    minimum: Optional[float] = None
    maximum: Optional[float] = None
    currency: str = ""
    period: str = ""


def _number(text):
    parts = re.split(r"[kк]|тыс", text.lower())
    digits = re.sub(r",(?=\d{3}\b)", "", parts[0].replace(" ", ""))
    return float(digits.replace(",", ".")) * (1000 if len(parts) > 1 else 1)


def _context(match, previous_end):
    # Keep "in ad spend. Salary: ..." in separate fragments even within 40 chars.
    text = match.string
    before = FRAGMENT_BREAK.split(text[max(0, match.start() - 40):match.start()])[-1]
    after = FRAGMENT_BREAK.split(text[match.end():match.end() + 40], 1)[0]
    # Separate adjacent quotes but keep a shared label across "$5k/mo - $10k/mo".
    if previous_end and previous_end >= match.start() - len(before):
        between = text[previous_end:match.start()]
        boundary = NEXT_AMOUNT.search(between + match[0])
        if boundary:
            before = between[boundary.end():]
    if re.search(CURRENCY, after, re.I):
        after = NEXT_AMOUNT.split(after, 1)[0]
    return before + " " + after


def parse_salary(text, *, description=False):
    text = text or ""
    if description:
        text = "\n".join(" ".join(line.split()) for line in text.splitlines())
        text = re.sub(rf"({LABEL}:?)\n+(?={CURRENCY}|\d|from\b|up to\b|от\b|до\b)", r"\1 ", text, flags=re.I)
    else:
        text = " ".join(text.split())
    previous_end = 0
    fallback = Salary()
    for match in PATTERN.finditer(text):
        symbols = [match[k].lower() for k in ("c1", "c2", "c3", "c4") if match[k]]
        currencies = {"USD" if c in ("$", "usd") else "EUR" if c in ("€", "eur")
                      else "RUB" for c in symbols}
        if len(currencies) != 1:
            continue
        context = _context(match, previous_end) if description else ""
        previous_end = match.end()
        if BUSINESS.search(context):
            continue
        currency = currencies.pop()
        low = _number(match["a"])
        high = _number(match["b"]) if match["b"] else low
        if match["b"] and re.search(r"[kк]|тыс", match["b"], re.I) and low < 1000 and high >= 1000:
            low *= 1000
        period = (match["p"] or "").lower()
        explicit = bool(PAY.search(context)) or period == "hourly"
        if not period and re.search(r"\bhourly\b", context, re.I):
            period = "hourly"
        if period.startswith(("h", "час")):
            unit = "hr"
        elif period.startswith(("y", "ann", "год")):
            unit = "yr"
        elif period:
            unit = "mo"
        else:
            if description and not (match["b"] or match["bound"] or explicit):
                continue
            unit = "yr" if currency != "RUB" and low >= 10000 else "mo"
        if low < MINIMUM[currency][unit] or high < low or high > 1e10:
            continue
        bound = (match["bound"] or "").lower()
        if not match["b"]:
            if bound in ("до", "up to"):
                low = None
            elif bound in ("от", "from"):
                high = None
        salary = Salary(match[0].strip(), low, high, currency, unit)
        if not description or explicit:
            return salary
        if not fallback.currency:
            fallback = salary
    return fallback


def normalize(vacancy):
    salary = parse_salary(vacancy.salary_raw)
    if not salary.currency:
        salary = parse_salary(vacancy.description_snippet, description=True)
        if salary.currency:
            vacancy.salary_raw = salary.raw
    vacancy.salary_min, vacancy.salary_max = salary.minimum, salary.maximum
    vacancy.salary_currency, vacancy.salary_period = salary.currency, salary.period
    return vacancy


def salary_stats(vacancies):
    groups = defaultdict(list)
    for v in vacancies:
        bounds = [x for x in (v.salary_min, v.salary_max) if x is not None]
        if v.salary_currency and v.salary_period and bounds:
            groups[v.category, v.salary_currency, v.salary_period].append(bounds)
    return [dict(category=k[0], currency=k[1], period=k[2], count=len(values),
                 minimum=min(map(min, values)), maximum=max(map(max, values)),
                 median=median(median(pair) for pair in values))
            for k, values in sorted(groups.items())]
