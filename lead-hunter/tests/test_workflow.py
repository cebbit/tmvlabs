import json
import sqlite3
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from xml.etree import ElementTree as ET

import pytest

import cli
import scanner
from scanner import digest, report_path, scan
from scoring import score_vacancy
from storage import Storage


def test_storage(db, sample):
    sample = score_vacancy(replace(sample, salary_raw="$50/hr", tags=["SQL"]))
    assert db.upsert_vacancies([sample, sample]) == (1, 0)
    key = sample.id
    assert db.get_by_id(key) == sample
    assert db.set_status(key, "saved")
    other = replace(sample, source="wwr", title="Data Engineer")
    updated = replace(sample, title="New AI")
    assert db.upsert_vacancies([other, updated]) == (1, 1)
    db = Storage(db.path)
    assert db.get_by_id(key).status == "saved" and db.get_by_id(key).title == "New AI"
    assert db.get_top(status="saved") == [updated]
    assert db.get_top("ai_agents") == [other] and db.get_top("sites_mvp") == []
    assert db.get_salary_stats()[0]["count"] == 2
    assert db.set_status(key, "skipped") and db.get_salary_stats()[0]["count"] == 1
    assert db.set_status(key, "contacted") and not db.set_status(987654, "new")
    with pytest.raises(ValueError):
        db.set_status(key, "delete")


def test_dry_workflow(fixture, work, db, monkeypatch, capsys):
    monkeypatch.setenv("TELEGRAM_CHANNELS", "vacanciesbest")

    def get(url, params=None):
        if "t.me/s/" in url:
            return fixture("telegram_channel.html")
        if "habr" in url:
            assert params == {"q": "AI", "type": "all"}
            return fixture("habr.html")
        if "geekjob" in url:
            return fixture("geekjob.json" if params["page"] == 1 else "geekjob2.json")
        if "facancy" in url:
            return fixture("facancy.html")
        assert "weworkremotely" in url
        return fixture("wwr.xml")

    path = work / "latest.md"
    run = scan(report=path, db=db, get=get, max_age_days=0)
    assert not run.errors and run.inserted == 11
    assert run.counts == {"habr": 2, "geekjob": 2, "facancy": 1, "wwr": 4, "telegram": 2}
    assert "AI Engineer" in path.read_text() and "We Work Remotely" in path.read_text()
    assert run.leads[0].is_contract
    key = db.get_top()[0].id
    db.set_status(key, "saved")
    again = scan(report=path, db=db, get=get, max_age_days=0)
    assert (again.inserted, again.updated) == (0, 11)
    assert db.get_by_id(key).status == "saved"
    monkeypatch.setattr(cli, "Storage", lambda: db)
    for args, expected in [(["pitch", str(key)], "@cebbit"), (["salaries"], "медиана"),
                           (["top", "--category", "sites_mvp", "--limit", "1"], "https://"),
                           (["digest", "--dry-run"], "<b>"), (["digest"], "<b>")]:
        assert cli.main(args) == 0
        assert expected in capsys.readouterr().out
    assert cli.main(["pitch", "99999"]) == 2
    with pytest.raises(SystemExit):
        cli.main(["scan"])
    with pytest.raises(SystemExit):
        cli.main(["digest", "--dry-run", "--send"])


def test_partial_run_and_dedup(fixture, work, db):
    def get(url, params=None):
        if "habr" in url:
            raise TimeoutError("bad")
        if "facancy" in url:
            return fixture("facancy.html")
        if params["page"] == 2:
            raise TimeoutError("bad page")
        body = json.loads(fixture("geekjob.json"))
        body["data"] *= 2
        body["data"].append({"id": 9, "position": "Курьер AI"})
        return json.dumps(body)

    run = scan(["habr", "geekjob", "facancy"], work / "partial.md", db=db, get=get)
    assert run.inserted == 2 and set(run.errors) == {"habr", "geekjob"}
    assert "страница 2/2" in run.markdown()
    with db.connect() as conn:
        row = conn.execute("SELECT * FROM scan_runs").fetchone()
        assert row["inserted"] == 2 and json.loads(row["errors"]) == run.errors


@pytest.mark.parametrize("name", ["../outside.md", "/etc/systemd/system/test.service", "README.md", "cli.py"])
def test_scope(name):
    with pytest.raises(ValueError):
        report_path(name)


def test_digest(sample):
    v = score_vacancy(replace(sample, title="AI — <x> & '🚀'", company='A "B"',
                              url="https://example.org/?a=1&b=2", id=42))
    body = digest([replace(v, title="🚀" * 5000)] + [v] * 100)
    assert len(body.encode("utf-16-le")) <= 8192
    assert "&lt;x&gt;" in body and "&amp;b=2" in body and "&quot;B&quot;" in body
    assert "—" not in body and "42/100" not in body and "#42" not in body
    assert ET.fromstring("<root>" + body + "</root>").find("a").attrib["href"] == v.url


def test_no_fake_salary_in_output(sample, db, monkeypatch, capsys):
    v = score_vacancy(replace(sample, salary_raw="$1"))
    db.upsert_vacancies([v])
    monkeypatch.setattr(cli, "Storage", lambda: db)
    assert cli.main(["top"]) == 0
    assert "$1" not in capsys.readouterr().out + digest([v])


def test_max_age(work, db, sample, monkeypatch, capsys):
    now = datetime.now(timezone.utc)
    dates = ["2023-04-01T12:05:00Z", "Sun, 16 Jun 2024 18:08:52 +0000",
             (now - timedelta(days=13)).isoformat(), "", (now - timedelta(days=15)).isoformat()]
    rows = [replace(sample, source="wwr" if date else "geekjob", external_id=str(i), published_at=date,
                    title=f"AI Engineer {i}", salary_raw="$55/hr" if i in (0, 1, 4) else "")
            for i, date in enumerate(dates)]
    monkeypatch.setitem(scanner.ALL, "wwr", lambda get: rows)
    monkeypatch.setattr(cli, "Storage", lambda: db)
    args = ["scan", "--live", "--report", str(work / "out.md"), "--sources", "wwr"]
    assert cli.main(args) == 0
    assert {v.external_id for v in db.get_top(max_age_days=0)} == {"2", "3"}
    assert cli.main(args + ["--max-age-days", "0"]) == 0
    assert len(db.get_top(max_age_days=0)) == 5
    assert {v.external_id for v in db.get_top(limit=2)} == {"2", "3"}
    assert {v.external_id for v in db.get_unsent_for_pulse(2)} == {"2", "3"}
    assert cli.main(["digest", "--only-new"]) == 0
    preview = capsys.readouterr().out
    assert "AI Engineer 3" in preview and "AI Engineer 0" not in preview and "AI Engineer 1" not in preview
    assert cli.main(["digest", "--only-new", "--max-age-days", "0"]) == 0
    assert "AI Engineer 1" in capsys.readouterr().out
    with pytest.raises(SystemExit):
        cli.main(["scan", "--live", "--max-age-days", "-1"])


def test_legacy_migration_and_rescan(work, sample):
    from storage import SCHEMA

    path = work / "legacy.db"
    legacy = SCHEMA.replace("contact TEXT DEFAULT '', sent_to_pulse_at TEXT DEFAULT '',", "")
    with sqlite3.connect(path) as conn:
        conn.executescript(legacy)
        conn.execute("""INSERT INTO vacancies (id,source,external_id,title,url,tags,match_reasons,score,status)
                        VALUES (12,'habr','42','AI','https://example.org','[]','[]',50,'saved')""")
        assert not {"contact", "sent_to_pulse_at"} & {r[1] for r in conn.execute("PRAGMA table_info(vacancies)")}
    db = Storage(path)
    old = db.get_by_id(12)
    assert old.status == "saved" and old.contact == old.sent_to_pulse_at == ""
    assert db.get_unsent_for_pulse(1) == []
    db.set_status(12, "new")
    db.mark_sent_to_pulse([12])
    stamp = db.get_by_id(12).sent_to_pulse_at
    assert stamp
    db = Storage(path)
    assert db.upsert_vacancies([replace(sample, score=80, contact="@alice_hiring")]) == (0, 1)
    assert db.get_by_id(12).contact == "@alice_hiring"
    assert db.get_by_id(12).sent_to_pulse_at == stamp and db.get_unsent_for_pulse(15) == []


@pytest.mark.parametrize("token,chat", [("PULSE_BOT_TOKEN", "PULSE_CHAT_ID"), ("BOT_TOKEN", "OWNER_TELEGRAM_ID"),
                                        ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID")])
def test_pulse_env(work, monkeypatch, token, chat):
    monkeypatch.setattr(cli, "ROOT", work)
    monkeypatch.setattr(cli, "os", SimpleNamespace(environ={}))
    path = work / "pulse.env"
    with pytest.raises(ValueError):
        cli.load_pulse_env(path)
    (work / ".env").write_text(f"{token}=local\n{chat}=12\n")
    assert cli.load_pulse_env(path) == ("local", 12)
    cli.os.environ.update({token: "env", chat: "23"})
    assert cli.load_pulse_env(path) == ("env", 23)
    path.write_text(f"export {token}='example' # test\n{chat}=\"-100123\"\n")
    assert cli.load_pulse_env(path) == ("example", -100123)
    path.write_text(f"{chat}=12,23\n")
    with pytest.raises(ValueError):
        cli.load_pulse_env(path)


def test_only_new_limits_and_failure(db, sample, monkeypatch, capsys):
    monkeypatch.setattr(cli, "Storage", lambda: db)
    monkeypatch.setattr(cli, "load_pulse_env", lambda path: ("fake", 123))
    sent = []

    async def transport(token, chat, text):
        sent.append(text)
        if len(sent) == 1:
            raise RuntimeError("timeout")

    monkeypatch.setattr(cli.bot, "send_pulse", transport)
    small = replace(sample, score=50, contact="@alice_hiring")
    low = replace(sample, score=49, external_id="low")
    huge = replace(sample, score=99, external_id="huge", title="🚀" * 3000)
    db.upsert_vacancies([small, low, huge])
    assert db.get_unsent_for_pulse(10) == [huge, small]
    args = ["digest", "--only-new"]
    assert cli.main(args + ["--dry-run"]) == 0
    assert "Контакт: <b>@alice_hiring</b>" in capsys.readouterr().out and sent == []
    assert cli.main(args + ["--send"]) == 2
    assert db.get_unsent_for_pulse(10) == [huge, small]
    assert cli.main(args + ["--send"]) == 0
    assert len(sent) == 2 and sent[1].startswith("🔎 <b>Вакансии · TMV Labs</b>")
    assert db.get_by_id(small.id).sent_to_pulse_at
    assert db.get_unsent_for_pulse(10) == [huge]
    assert not db.get_by_id(low.id).sent_to_pulse_at
    assert cli.main(args + ["--send"]) == 0 and len(sent) == 2


def test_pulse_digest_marks_only_shown_when_queue_exceeds_limit(db, sample, monkeypatch):
    rows = [replace(sample, external_id=str(i), title=f"AI Engineer {i}", score=90 - i)
            for i in range(10)]
    db.upsert_vacancies(rows)
    monkeypatch.setattr(cli, "load_pulse_env", lambda path: ("fake", 123))
    send = AsyncMock()
    monkeypatch.setattr(cli.bot, "send_pulse", send)
    args = SimpleNamespace(action="pulse-run", send=True, limit=2, max_age_days=0, pulse_env=None)

    # The digest stops after two cards while the query still has eight rows.
    cli.pulse_digest(db, args)

    send.assert_awaited_once_with("fake", 123, digest(rows[:2]))
    assert all(db.get_by_id(v.id).sent_to_pulse_at for v in rows[:2])
    assert db.get_unsent_for_pulse(10, max_age_days=0) == rows[2:]


def test_pulse_run_offline(fixture, sample, db, work, monkeypatch, capsys):
    monkeypatch.setattr(cli, "Storage", lambda: db)
    monkeypatch.setattr(cli, "REPORT", work / "scan.md")
    monkeypatch.setenv("TELEGRAM_CHANNELS", "vacanciesbest")
    monkeypatch.setattr(scanner, "SOURCES", {"telegram": scanner.ALL["telegram"]})
    body = fixture("telegram_channel.html").replace("2026-12-27", "2023-01-01")
    monkeypatch.setattr(cli, "scan", lambda *a, **kw: scan(*a, **kw, get=lambda url: body))
    env = work / "pulse.env"
    env.write_text("PULSE_BOT_TOKEN=123456:TEST\nPULSE_CHAT_ID=-100123\n")
    sent = []

    class Client:
        def __init__(self, token):
            assert token == "123456:TEST"

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def send_message(self, chat, text, **options):
            assert options["parse_mode"] == "HTML" and chat == -100123
            sent.append(text)

    monkeypatch.setattr(cli.bot, "dependency", lambda: SimpleNamespace(Bot=Client))
    assert cli.main(["pulse-run", "--dry-run"]) == 0
    preview = capsys.readouterr().out
    assert "Data Engineer" in preview and "alice_hiring" not in preview and not sent
    args = ["pulse-run", "--limit", "7", "--max-age-days", "0", "--pulse-env", str(env), "--send"]
    assert cli.main(args) == 0
    assert len(sent) == 1 and "AI Engineer &amp; Python" in sent[0] and "Контакт: <b>@alice_hiring</b>" in sent[0]
    assert "—" not in sent[0] and "–" not in sent[0]
    assert "Контакт:" not in digest([sample])
    assert "Контакт: <b>&lt;&amp;</b>" in digest([replace(sample, contact="<&")])
    assert (work / "scan.md").is_file() and not db.get_unsent_for_pulse(15, max_age_days=0)
    monkeypatch.setattr(cli, "load_pulse_env", lambda path: pytest.fail("empty digest needs no token"))
    assert cli.main(args) == 0 and cli.main(["digest", "--only-new", "--send"]) == 0
    assert len(sent) == 1


def test_pulse_concurrent_launch_and_oversize_queue(db, sample, monkeypatch, capsys):
    monkeypatch.setattr(cli, "Storage", lambda: db)
    monkeypatch.setattr(cli, "load_pulse_env", lambda path: ("fake", 123))
    rows = [replace(sample, score=90, title="🚀" * 3000, external_id=str(i)) for i in range(15)]
    candidate = replace(sample, score=50)
    db.upsert_vacancies(rows + [candidate])
    sent = []
    args = ["digest", "--only-new", "--send"]

    async def transport(token, chat, text):
        sent.append(text)
        assert cli.main(args) == 2
        assert "уже идёт" in capsys.readouterr().err
        assert not db.get_by_id(candidate.id).sent_to_pulse_at

    monkeypatch.setattr(cli.bot, "send_pulse", transport)
    assert cli.main(args) == 0
    assert len(sent) == 1 and "AI Engineer" in sent[0]
    assert db.get_by_id(candidate.id).sent_to_pulse_at
    assert len(db.get_unsent_for_pulse(20)) == 15


def test_pulse_systemd_environment(monkeypatch):
    def read_env(path):
        assert path == cli.PULSE_ENV
        raise PermissionError()

    monkeypatch.setattr(cli.bot, "read_env", read_env)
    monkeypatch.setattr(cli, "os", SimpleNamespace(environ={"BOT_TOKEN": "test", "OWNER_TELEGRAM_ID": "345"}))
    assert cli.load_pulse_env() == ("test", 345)


def test_pulse_systemd_templates():
    from configparser import ConfigParser
    from models import ROOT

    service = ConfigParser()
    timer = ConfigParser()
    name = "tmvlabs-lead-hunter-digest"
    service.read(ROOT / (name + ".service"))
    timer.read(ROOT / (name + ".timer"))
    unit = service["Service"]
    assert unit["User"] == "pulse" and unit["Type"] == "oneshot"
    assert unit["EnvironmentFile"] == str(cli.PULSE_ENV)
    base = "/opt/tmvlabs-lead-hunter"
    assert unit["Group"] == "pulse" and unit["WorkingDirectory"] == base
    assert unit["ReadWritePaths"] == f"{base}/data {base}/reports"
    assert unit["ExecStart"] == f"{base}/.venv/bin/python {base}/cli.py pulse-run --send --limit 7"
    assert timer["Timer"]["Unit"] == name + ".service"
    assert timer["Timer"]["OnCalendar"] == "*-*-* 09:30:00 Europe/Moscow"
    assert timer["Timer"].getboolean("Persistent")


def test_digest_layout_and_count(sample):
    row = replace(sample, id=1, title='AI Engineer <R&D>', category='ai_agents',
                  company='A "B"', salary_raw='180 000 — 230 000 ₽', is_remote=True,
                  is_contract=True, contact="@hr_123", score=90,
                  match_reasons=["удалённо +5", "проект +20", "ставка +10", "агентство -15"])
    rows = [replace(row, id=i, contact=row.contact if i in (1, 8) else "") for i in range(1, 10)]
    text, shown = scanner.build_digest(iter(rows))
    assert shown == list(range(1, 8))
    header, first, *others, footer = text.split("\n\n")
    assert header == "🔎 <b>Вакансии · TMV Labs</b>\n<i>Свежих сильных находок: 7 · с прямым контактом: 1</i>"
    assert first.splitlines()[:3] == [
        "<b>1. ИИ-агенты</b> · <b>180 000 - 230 000 ₽</b>",
        f'<a href="{row.url}"><b>AI Engineer &lt;R&amp;D&gt;</b></a> · A &quot;B&quot;',
        "Хабр Карьера · удалёнка · контракт/проект · Контакт: <b>@hr_123</b>",
    ]
    assert len(first.splitlines()) == 4 and "<i>Угол захода:</i>" in first and "напрямую" in first
    assert "проектную работу" in others[0] and "Контакт:" not in others[0]
    assert footer == "<i>Портфолио для заходов: tmvlabs.ru · labs.tmvshot.app</i>"
    assert all(x not in text.lower() for x in ("—", "пульт", "+5", "+10", "+20", "-15", "/100"))
    assert "с прямым контактом" not in digest(rows[1:3])
    assert "расходы на найм" in digest([replace(row, contact="", is_contract=False)])


@pytest.mark.parametrize("category,label,source,platform", [
    ("bots_messengers", "Боты и мессенджеры", "telegram", "@VacanciesBest"),
    ("sites_mvp", "Сайты и MVP", "wwr", "We Work Remotely"),
    ("parsers_analytics", "Парсеры и аналитика", "geekjob", "Geekjob"),
    ("crm_automation", "CRM и автоматизация", "facancy", "Facancy"),
])
def test_digest_labels_and_dedup(sample, category, label, source, platform):
    row = replace(sample, source=source, category=category, company=platform.lower(),
                  url="https://t.me/VacanciesBest/23" if source == "telegram" else sample.url)
    text = digest([row])
    assert f"<b>1. {label}</b>\n" in text and f"\n{platform}\n" in text
    assert "</a> ·" not in text
    assert "</a> ·" not in digest([replace(row, title="Engineer at ACME", company="Acme")])
    assert "</a> · ACME" in digest([replace(row, company="ACME")])


def test_digest_full_html_budget_and_bad_input(sample):
    row = replace(sample, title="Пульт — AI +20 +10 -15 +5", contact="<a&b>", company="😃" * 820)
    text, shown = scanner.build_digest([replace(row, id=i) for i in range(7)])
    assert 0 < len(shown) < 7 and len(text.encode("utf-16-le")) <= 8192
    assert text.count("<a href=") == len(shown) and f"с прямым контактом: {len(shown)}" in text
    assert all(x not in text.lower() for x in ("—", "пульт", "+5", "+10", "+20", "-15"))
    ET.fromstring("<root>" + text + "</root>")


def test_digest_cli_limit(db, monkeypatch, sample, capsys):
    monkeypatch.setattr(cli, "Storage", lambda: db)
    db.upsert_vacancies([replace(sample, external_id=str(i), score=55) for i in range(10)])
    for args in (["digest"], ["digest", "--only-new"]):
        for options, count in [([], 7), (["--limit", "2"], 2)]:
            assert cli.main(args + ["--dry-run"] + options) == 0
            assert capsys.readouterr().out.count("<a href=") == count
    with pytest.raises(SystemExit):
        cli.main(["pulse-run", "--dry-run", "--limit", "0"])


def test_digest_legacy_channel_is_not_personal_contact(sample):
    v = replace(sample, source="telegram", external_id="jobs404/45", url="https://t.me/jobs404/45",
                description_snippet="AI Engineer. Основной канал @company_news", contact="@company_news")
    for row in (v, replace(v, contact="@Jobs404")):
        text = digest([row])
        assert "Контакт:" not in text and "с прямым контактом" not in text
    updated = replace(v, description_snippet="Канал @company_news. Отклик: @alex_hiring", contact="@alex_hiring")
    assert "Контакт: <b>@alex_hiring</b>" in digest([updated])


def test_project_angles_are_specific_to_the_work(sample):
    rows = [replace(sample, category=category, is_contract=True) for category in scanner.CATEGORIES]
    angles = [line for line in digest(rows).splitlines() if line.startswith("<i>Угол захода:</i>")]
    assert len(set(angles)) == 5
    assert all("1-2 недели" in line for line in angles)
