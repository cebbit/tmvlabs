import ssl
from email.message import Message
from io import BytesIO
from urllib.error import HTTPError, URLError

import pytest

import http_client
from sources import ALL, facancy, geekjob, habr, public_cards, telegram, wwr


def test_telegram(fixture):
    a, b = telegram.parse(fixture("telegram_channel.html"))
    assert (a.source, a.external_id, a.title) == ("telegram", "vacanciesbest/341", "AI Engineer & Python")
    assert a.company == "A & B" and a.url == "https://t.me/vacanciesbest/341"
    assert a.published_at == "2026-12-27T18:08:52+00:00" and a.is_remote
    assert (a.salary_min, a.salary_max, a.salary_currency) == (180000, 260000, "RUB")
    assert a.contact == "@alice_hiring"
    assert (b.title, b.company, b.contact, b.published_at) == ("Data Engineer", "@vacanciesbest", "", "")


def test_telegram_contact_label_after_mention():
    assert telegram._contact(["Компания @acme_team. Отклик:", "@alice_hiring"], "jobs404") == "@alice_hiring"


def test_telegram_channels(fixture, monkeypatch):
    monkeypatch.delenv("TELEGRAM_CHANNELS", raising=False)
    assert telegram.channels() == ["vacanciesbest", "remoteit", "job_python", "jobs404", "datasciencejobs",
                                   "it_vakansii_jobs", "normrabota", "digital_hr", "nlp_jobs"]
    monkeypatch.setenv("TELEGRAM_CHANNELS", "@broken, vacanciesbest, VacanciesBest,remoteit")
    delays, urls = [], []
    monkeypatch.setattr(telegram.time, "sleep", delays.append)

    def request(url):
        urls.append(url)
        name = url.rsplit("/", 1)[1]
        if name == "broken":
            raise TimeoutError()
        return fixture("telegram_channel.html").replace("vacanciesbest", name)

    rows = list(telegram.fetch(request))
    assert urls == ["https://t.me/s/" + key for key in ("broken", "vacanciesbest", "remoteit")]
    assert delays == [0.4, 0.4]
    assert len({v.external_id for v in rows}) == 4
    assert rows[-1].company == "@remoteit"


def test_habr(fixture):
    a, b = habr.parse(fixture("habr.html"))
    assert (a.external_id, a.title, a.company) == ("10001", "Data Engineer", "Top Selection")
    assert a.salary_raw == "от 190 000 до 200 000 ₽"
    assert a.location == "Москва" and a.is_remote and a.tags == ["ETL", "SQL"]
    assert a.published_at == "2026-12-28T10:00:00+03:00"
    assert a.url == "https://career.habr.com/vacancies/10001"
    assert not b.is_remote and not b.salary_raw and b.title == "AI Engineer"


def test_geekjob(fixture):
    calls = []

    def get(url, params):
        calls.append(params["page"])
        return fixture("geekjob.json" if len(calls) == 1 else "geekjob2.json")

    a, b = geekjob.fetch(get)
    assert calls == [1, 2]
    assert (a.external_id, a.company, a.title) == ("gj1", "Fox & Co", "Telegram Bot Developer")
    assert a.url == "https://geekjob.ru/vacancy/gj1"
    assert a.salary_min == 150000 and a.salary_max is None and a.is_remote
    assert b.location == "Пермь" and not b.is_remote and b.salary_max == 170000


def test_facancy(fixture):
    v, = facancy.parse(fixture("facancy.html"))
    assert (v.external_id, v.title, v.company, v.salary_raw) == ("44", "Разработчик сайтов", "Студия", "2500-3300 €")
    assert v.url == "https://facancy.ru/vacancies/web-studio"
    assert v.description_snippet == "Проектная работа"


def test_rss(fixture):
    a, b, c, d = wwr.parse(fixture("wwr.xml"))
    assert (a.company, a.title, a.source_category, a.employment_type) == ("A & B", "AI Engineer: Agents", "Programming", "Contract")
    assert a.published_at.endswith("GMT") and a.is_remote and a.location == "Worldwide"
    assert a.url.endswith("a-b-ai?ref=jobs&n=5")
    assert a.salary_raw == "$55-$125/hr" and a.salary_period == "hr"
    assert not b.salary_raw and b.employment_type == "Full-time"
    assert c.salary_max == 10000 and c.salary_period == "mo"
    assert d.salary_min == 75000 and d.salary_period == "yr"


def test_public_cards(fixture):
    body = fixture("public.html")
    a, = public_cards.parse(body, "budu")
    b, = public_cards.parse(body, "hirify")
    assert a.title == "SMM-менеджер" and a.company == 'ООО "ЧАБАККО"' and a.salary_max == 120000
    assert b.external_id == "1675975" and b.is_remote and b.salary_max == 253000


@pytest.mark.parametrize("source", ALL)
def test_no_silent_csr_success(source, monkeypatch):
    monkeypatch.setenv("TELEGRAM_CHANNELS", "vacanciesbest")
    with pytest.raises((ValueError, KeyError)):
        list(ALL[source](lambda *args: "<html><body>Loading</body></html>"))


def test_url(monkeypatch):
    def open_url(req, timeout):
        assert req.full_url.endswith("?q=AI+%26+ML&type=all")
        assert timeout == 15 and "TMV Labs" in req.get_header("User-agent")
        body = BytesIO("Привет".encode())
        body.headers = Message()
        return body

    monkeypatch.setattr(http_client, "urlopen", open_url)
    assert http_client.get("https://example.org", {"q": "AI & ML", "type": "all"}) == "Привет"


@pytest.mark.parametrize("error", [TimeoutError(), URLError(ssl.SSLError()), HTTPError("url", 503, "bad", {}, BytesIO())], ids=["timeout", "tls", "http503"])
def test_retries(monkeypatch, error):
    delays = []
    monkeypatch.setattr(http_client.time, "sleep", delays.append)

    def fail(*args, **kwargs):
        raise error

    monkeypatch.setattr(http_client, "urlopen", fail)
    with pytest.raises(http_client.FetchError):
        http_client.get("https://example.org")
    assert delays == [1.5, 3]


def test_habr_nested():
    a, = habr.parse("""<article><header><a href="/companies/a">Team</a>
        <a href="/vacancies/984">AI Engineer</a></header><time datetime="2026-12-27"></time>
        <p class="salary">от 150 000 ₽</p><a href="?city=1">Уфа</a>
        <a href="?skills=1">LLM</a></article>""")
    assert (a.salary_min, a.published_at, a.location, a.tags) == (150000, "2026-12-27", "Уфа", ["LLM"])


def test_rss_salary_fields(fixture):
    body = fixture("wwr.xml").replace("Perks $1 or $3", "Salary: up to $120,000")
    body = body.replace("<description>Pay $3K-$10K/mo</description>", "<salary>$55-$125/hr</salary>")
    _, b, c, _ = wwr.parse(body)
    assert b.salary_max == 120000 and b.salary_min is None
    assert c.salary_min == 55 and c.salary_period == "hr"


def test_habr_market_estimate_is_not_salary():
    v, = habr.parse("""<article><a href="/companies/a"><img></a><a href="/companies/a">Agency</a>
        <a href="/vacancies/66">AI</a><div class="salary"><h4>Зарплата не указана</h4>
        Похожие специалисты получают 230 000 - 400 000 ₽</div>
        <div class="card__city">Москва</div><a href="/vacancies/skills/etl">ETL</a></article>""")
    assert v.company == "Agency" and v.location == "Москва" and v.tags == ["ETL"]
    assert not v.salary_raw and not v.salary_currency


def test_geekjob_parttime():
    v, = geekjob.parse('{"pagecount":1,"data":[{"id":"abc","position":"AI","parttime":true,"salary":"103K — 246.5K ₽"}]}')[0]
    assert v.employment_type == "part-time" and v.salary_max == 246500


def test_geekjob_resumes_after_failure(fixture):
    def get(url, params):
        if params["page"] == 2:
            raise TimeoutError("timeout")
        if params["page"] == 3:
            return fixture("geekjob2.json")
        return fixture("geekjob.json").replace('"pagecount":2', '"pagecount":3')

    rows = geekjob.fetch(get)
    assert next(rows).external_id == "gj1"
    assert next(rows).external_id == "gj2"
    with pytest.raises(ValueError, match="2/3"):
        next(rows)


@pytest.mark.parametrize("source", ALL)
def test_probe(fixture, source):
    from probe import inspect_source
    file = {"habr": "habr.html", "geekjob": "geekjob.json", "facancy": "facancy.html",
            "wwr": "wwr.xml", "telegram": "telegram_channel.html"}.get(source, "public.html")
    ok, text = inspect_source(source, lambda *args: fixture(file))
    assert ok and "карточек" in text and "company" in text


@pytest.mark.parametrize("text,expected", [
    ("@vacanciesbest @support @apply_bot", ""),
    ("@VacanciesBest @telegram @apply_bot<br>Пишите @first_person или @second_person", "@first_person"),
    ("Канал компании @acme_news<br>Для отклика пишите @alice_hiring", "@alice_hiring"),
    ("Канал компании @acme_news<br>@alice_hiring", "@alice_hiring"),
    ("Наш ТГ @acme_news, резюме отправляйте @alice_hiring", "@alice_hiring"),
    ("@first_person<br>Пишите @second_person", "@second_person"),
    ("@first_person<br>Apply via @apply_bot or @alice_hiring", "@alice_hiring"),
    ("@first_person<br>@alice_hiring (HR)", "@alice_hiring"),
    ("@first_person<br>@acme_team. HR", "@first_person"),
    ("@first_person<br>@acme_team! HR", "@first_person"),
    ("@first_person<br>@acme_team? HR", "@first_person"),
    ("@acme_team Отклик:<br>@alice_hiring", "@alice_hiring"),
    ("@acme_team Канал:<br>@acme_news<br>@alice_hiring", "@alice_hiring"),
    ("@first_person<br>Отклик:<br>@alice_hiring<br>@other_person", "@alice_hiring"),
    ("@first_person, contact @alice_hiring, channel @acme_news", "@alice_hiring"),
    ("@first_person<br>@second_person", "@first_person"),
    ("@first_person<br>Подписывайтесь на @acme_news<br>@second_person", "@second_person"),
    ("Основной канал @acme_news", ""),
    ("hr@example.com", ""),
])
def test_telegram_personal_contact(text, expected):
    body = f"""<div class="tgme_widget_message_wrap" data-post="vacanciesbest/25">
               <div class="tgme_widget_message_text">#vacancy<br>{'AI ' * 80}<br>{text}</div></div>"""
    vacancy, = telegram.parse(body)
    assert vacancy.contact == expected and 105 <= len(vacancy.title) <= 110


@pytest.mark.parametrize("intro", [
    "Они уже здесь", "🔥 Новая вакансия!", "Грейд: Middle+", "Что-то вкусное",
    "Всем привет!", "Ищем в команду", "Горячая вакансия", "Подборка вакансий",
    "#вакансия #remote", "У нас отличные новости для вас", "Открыт набор в команду",
])
def test_telegram_headline_skips_intro(intro):
    assert telegram._headline([intro, "Компания: ACME", "Python-разработчик", "Зарплата: 200 000 ₽"]) == "Python-разработчик"


@pytest.mark.parametrize("label", ["Вакансия", "Позиция", "Роль", "Кто нужен", "Ищем"])
def test_telegram_explicit_role_wins(label):
    post = f"""<div class="tgme_widget_message_wrap" data-post="jobs404/23">
      <div class="tgme_widget_message_text">Привет всем!<br>Ищем разработчика<br>
      Грейд: Middle+<br>💼 <b>{label}:</b> AI Engineer #remote<br>Отклик: @alice_hiring</div></div>"""
    v, = telegram.parse(post)
    assert v.title == "AI Engineer" and v.contact == "@alice_hiring"


def test_telegram_no_role_or_inline_role():
    assert telegram._headline(["Они уже здесь!", "Грейд: Middle+", "#вакансия", "Зарплата: 120 000 ₽"]) == ""
    assert telegram._headline(["Ищем в команду Data Engineer"]) == "Data Engineer"
    assert telegram._headline(["🔥 Новая вакансия: CRM-аналитик"]) == "CRM-аналитик"
    assert telegram._headline(["Роль:", "Грейд: Middle+", "DevOps Engineer"]) == "DevOps Engineer"


@pytest.mark.parametrize("intro", [
    "Ищем: в команду", "🔥 Вакансия: 🔥 Новая вакансия!", "Вакансия: Middle+",
    "Подборка вакансий для разработчиков", "Ищем: вас!",
])
def test_telegram_empty_labels(intro):
    assert telegram._headline([intro, "Remote AI Engineer"]) == "Remote AI Engineer"


@pytest.mark.parametrize("intro", [
    "Вакансия: удалённо", "Позиция: удаленно", "Роль: remote", "Кто нужен: офис", "Ищем: гибрид",
    "Вакансия: full-time", "Позиция: part-time", "Роль: контракт", "Ищем: проект",
])
def test_telegram_skips_work_conditions(intro):
    assert telegram._headline([intro, "Python-разработчик"]) == "Python-разработчик"
    assert telegram._headline([intro]) == ""


@pytest.mark.parametrize("lines,expected", [
    (["Вакансия: Remote Python Developer"], "Remote Python Developer"),
    (["Вакансия - AI Engineer", "Позиция: Python-разработчик"], "Python-разработчик"),
    (["Вакансия: Ищем в команду Python-разработчика"], "Python-разработчика"),
    (["Тестировщик ПО", "Работа с Telegram API"], "Тестировщик ПО"),
])
def test_telegram_role_priority(lines, expected):
    assert telegram._headline(lines) == expected
