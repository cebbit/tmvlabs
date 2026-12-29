import json
import sqlite3
from contextlib import closing, contextmanager
from dataclasses import asdict, fields
from itertools import islice
from pathlib import Path

from models import MAX_AGE_DAYS, ROOT, Vacancy, age_cutoff, parse_published_at
from salary import salary_stats

STATUSES = ("new", "saved", "skipped", "contacted")
COLUMNS = [f.name for f in fields(Vacancy) if f.name not in {"id", "status", "sent_to_pulse_at"}]
LIST_FIELDS = ("tags", "match_reasons")
FLAGS = ("is_remote", "is_contract", "is_enterprise")
SCHEMA = """
CREATE TABLE IF NOT EXISTS vacancies (
    id INTEGER PRIMARY KEY, source TEXT NOT NULL, external_id TEXT NOT NULL,
    title TEXT NOT NULL, company TEXT, url TEXT NOT NULL, salary_raw TEXT,
    salary_min REAL, salary_max REAL, salary_currency TEXT, salary_period TEXT,
    is_remote INTEGER, is_contract INTEGER, tags TEXT, description_snippet TEXT,
    published_at TEXT, category TEXT, score INTEGER CHECK (score BETWEEN 0 AND 100),
    is_enterprise INTEGER, match_reasons TEXT, location TEXT,
    source_category TEXT, employment_type TEXT,
    contact TEXT DEFAULT '', sent_to_pulse_at TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','saved','skipped','contacted')),
    last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(source, external_id)
);
CREATE INDEX IF NOT EXISTS by_status_score ON vacancies(status, score DESC, id DESC);
CREATE TABLE IF NOT EXISTS scan_runs (
    id INTEGER PRIMARY KEY, started_at TEXT, finished_at TEXT DEFAULT CURRENT_TIMESTAMP,
    sources TEXT, counts TEXT, inserted INTEGER, updated INTEGER, errors TEXT
);
"""
UPSERT = (f"INSERT INTO vacancies ({','.join(COLUMNS)}) VALUES ({','.join(':'+k for k in COLUMNS)}) "
          "ON CONFLICT(source,external_id) DO UPDATE SET " +
          ",".join(f"{key}=excluded.{key}" for key in COLUMNS if key not in ("source", "external_id")) +
          ",last_seen=CURRENT_TIMESTAMP")


def _vacancy(row):
    if row is None:
        return None
    obj = dict(row)
    obj.pop("last_seen")
    for key in LIST_FIELDS:
        obj[key] = json.loads(obj[key])
    for key in FLAGS:
        obj[key] = bool(obj[key])
    return Vacancy(**obj)


class Storage:
    def __init__(self, path=ROOT / "data/leads.sqlite3"):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as conn:
            conn.executescript(SCHEMA)
            conn.execute("BEGIN IMMEDIATE")
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(vacancies)")}
            for name in ("contact", "sent_to_pulse_at"):
                if name not in columns:
                    conn.execute(f"ALTER TABLE vacancies ADD COLUMN {name} TEXT DEFAULT ''")

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.path, timeout=15)) as conn, conn:
            conn.row_factory = sqlite3.Row
            yield conn

    def upsert_vacancies(self, vacancies):
        unique = {(v.source, v.external_id): v for v in vacancies}
        inserted = 0
        with self.connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            for key, v in unique.items():
                old = conn.execute("SELECT id,status,sent_to_pulse_at FROM vacancies "
                                   "WHERE source=? AND external_id=?", key).fetchone()
                obj = asdict(v)
                for name in LIST_FIELDS:
                    obj[name] = json.dumps(obj[name], ensure_ascii=False)
                cursor = conn.execute(UPSERT, obj)
                if old:
                    v.id, v.status, v.sent_to_pulse_at = old
                else:
                    v.id, v.status, v.sent_to_pulse_at = cursor.lastrowid, "new", ""
                    inserted += 1
        return inserted, len(unique) - inserted

    def get_top(self, category=None, limit=15, status="new", *, max_age_days=MAX_AGE_DAYS):
        query = "SELECT * FROM vacancies WHERE status=?"
        args = [status]
        if category:
            query += " AND category=?"
            args.append(category)
        rows = self._ranked(query, args, max_age_days if status == "new" else 0)
        return list(islice(rows, limit))

    def get_unsent_for_pulse(self, limit, min_score=50, *, max_age_days=MAX_AGE_DAYS):
        return list(islice(self.iter_unsent_for_pulse(min_score, max_age_days=max_age_days), limit))

    def iter_unsent_for_pulse(self, min_score=50, *, max_age_days=MAX_AGE_DAYS):
        query = "SELECT * FROM vacancies WHERE status='new' AND sent_to_pulse_at='' AND score>=?"
        return self._ranked(query, [min_score], max_age_days)

    def _ranked(self, query, args, max_age_days):
        cutoff = age_cutoff(max_age_days)
        with self.connect() as conn:
            rows = conn.execute(query + " ORDER BY score DESC, id DESC", args).fetchall()
        # Release the read lock before a caller can stop early and write.
        for row in rows:
            if cutoff and (date := parse_published_at(row["published_at"])) and date < cutoff:
                continue
            yield _vacancy(row)

    def mark_sent_to_pulse(self, ids):
        with self.connect() as conn:
            conn.executemany("UPDATE vacancies SET sent_to_pulse_at=CURRENT_TIMESTAMP "
                             "WHERE id=? AND sent_to_pulse_at=''", ((key,) for key in ids))

    def get_by_id(self, vacancy_id):
        with self.connect() as conn:
            return _vacancy(conn.execute("SELECT * FROM vacancies WHERE id=?", (vacancy_id,)).fetchone())

    def set_status(self, vacancy_id, status):
        if status not in STATUSES:
            raise ValueError("Неизвестный статус")
        with self.connect() as conn:
            return bool(conn.execute("UPDATE vacancies SET status=? WHERE id=?", (status, vacancy_id)).rowcount)

    def get_salary_stats(self):
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM vacancies WHERE salary_currency != '' AND status != 'skipped'").fetchall()
        return salary_stats(_vacancy(row) for row in rows)

    def record_scan(self, run):
        with self.connect() as conn:
            conn.execute("INSERT INTO scan_runs(started_at,sources,counts,inserted,updated,errors) VALUES(?,?,?,?,?,?)",
                         (run.started_at, json.dumps(list(run.counts)), json.dumps(run.counts),
                          run.inserted, run.updated, json.dumps(run.errors, ensure_ascii=False)))
