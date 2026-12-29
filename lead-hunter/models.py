from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Optional

ROOT = Path(__file__).resolve().parent
MAX_AGE_DAYS = 14


def parse_published_at(raw):
    value = (raw or "").strip()
    if not value:
        return None
    try:
        try:
            date = datetime.fromisoformat(value[:-1] + "+00:00" if value.endswith("Z") else value)
        except ValueError:
            date = parsedate_to_datetime(value)
        if date.tzinfo is None:
            date = date.replace(tzinfo=timezone.utc)
        return date.astimezone(timezone.utc)
    except (ValueError, TypeError, OverflowError):
        return None


def age_cutoff(days):
    if days < 0:
        raise ValueError("--max-age-days должен быть неотрицательным")
    if days:
        try:
            return datetime.now(timezone.utc) - timedelta(days=days)
        except OverflowError:
            return None


@dataclass
class Vacancy:
    source: str
    external_id: str
    title: str
    company: str
    url: str
    salary_raw: str = ""
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: str = ""
    salary_period: str = ""
    is_remote: bool = False
    is_contract: bool = False
    tags: list[str] = field(default_factory=list)
    description_snippet: str = ""
    published_at: str = ""
    category: str = ""
    score: int = 0
    is_enterprise: bool = False
    match_reasons: list[str] = field(default_factory=list)
    location: str = ""
    source_category: str = ""
    employment_type: str = ""
    id: Optional[int] = None
    status: str = "new"
    contact: str = ""
    sent_to_pulse_at: str = ""
