from pathlib import Path
from tempfile import mkdtemp

import pytest

from models import ROOT, Vacancy
from storage import Storage


@pytest.fixture
def work():
    path = ROOT / ".local"
    path.mkdir(exist_ok=True)
    return Path(mkdtemp(dir=path))


@pytest.fixture
def db(work):
    return Storage(work / "leads.sqlite3")


@pytest.fixture
def sample():
    return Vacancy("habr", "42", "AI Engineer", "ACME", "https://career.habr.com/vacancies/42")


@pytest.fixture
def fixture():
    return lambda name: (Path(__file__).parent / "fixtures" / name).read_text(encoding="utf-8")
