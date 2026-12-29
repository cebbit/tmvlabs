import argparse
import asyncio
import os
import re
import sqlite3
import sys
from contextlib import contextmanager, nullcontext
from pathlib import Path

import bot
from models import MAX_AGE_DAYS, ROOT
from pitch import generate_pitch
from scanner import DIGEST_LIMIT, REPORT, build_digest, pay, scan, stats_text
from scoring import PROFILES
from sources import ALL
from storage import Storage

PULSE_ENV = Path("/opt/pulse-bot/.env")


def load_pulse_env(path=PULSE_ENV):
    try:
        primary = bot.read_env(Path(path))
    except PermissionError:
        # systemd can supply a root-readable EnvironmentFile to User=pulse.
        if Path(path) != PULSE_ENV:
            raise
        primary = {}
    sources = [primary, os.environ]

    def first(*keys):
        return next((value for env in sources for key in keys if (value := env.get(key, "").strip())), "")

    tokens = ("PULSE_BOT_TOKEN", "BOT_TOKEN", "TELEGRAM_BOT_TOKEN")
    chats = ("PULSE_CHAT_ID", "OWNER_TELEGRAM_ID", "TELEGRAM_CHAT_ID")
    if not first(*tokens) or not first(*chats):
        sources.append(bot.read_env(ROOT / ".env"))
    token, chat = first(*tokens), first(*chats)
    if not token or not re.fullmatch(r"-?[1-9]\d*", chat):
        raise ValueError("Задай токен Пульса и один числовой ID чата")
    return token, int(chat)


@contextmanager
def pulse_lock(db):
    import fcntl

    # Never lock the SQLite file itself: on macOS this also blocks database reads.
    with db.path.with_suffix(".pulse.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError("Отправка в Пульс уже идёт") from None
        yield


def pulse_digest(db, args):
    with pulse_lock(db) if args.send else nullcontext():
        if args.action == "pulse-run" or args.only_new:
            rows = db.iter_unsent_for_pulse(max_age_days=args.max_age_days)
        else:
            rows = db.get_top(limit=args.limit, max_age_days=args.max_age_days)
        text, shown = build_digest(rows, limit=args.limit)
        if not args.send:
            print(text)
        elif shown:
            token, chat = load_pulse_env(args.pulse_env)
            asyncio.run(bot.send_pulse(token, chat, text))
            db.mark_sent_to_pulse(shown)


def main(argv=None):
    parser = argparse.ArgumentParser(description="TMV Labs Lead Hunter")
    commands = parser.add_subparsers(dest="action", required=True)
    live = commands.add_parser("scan")
    live.add_argument("--live", action="store_true", required=True)
    live.add_argument("--sources", nargs="+", metavar="SOURCE", help=", ".join(ALL))
    live.add_argument("--report", default=REPORT)
    top = commands.add_parser("top")
    top.add_argument("--category", choices=PROFILES)
    top.add_argument("--limit", default=15, type=int)
    commands.add_parser("salaries")
    commands.add_parser("pitch").add_argument("id", type=int)
    digest = commands.add_parser("digest")
    digest.add_argument("--only-new", action="store_true")
    pulse = commands.add_parser("pulse-run")
    for command in (live, top, digest, pulse):
        command.add_argument("--max-age-days", type=int, default=MAX_AGE_DAYS, help="14 дней, 0 отключает фильтр")
    for command in (digest, pulse):
        command.add_argument("--limit", default=DIGEST_LIMIT, type=int)
        command.add_argument("--pulse-env", type=Path, default=PULSE_ENV)
        mode = command.add_mutually_exclusive_group()
        mode.add_argument("--dry-run", action="store_true")
        mode.add_argument("--send", action="store_true")
    commands.add_parser("bot")
    args = parser.parse_args(argv)
    if getattr(args, "limit", 1) < 1:
        parser.error("--limit должен быть положительным")
    if getattr(args, "max_age_days", 0) < 0:
        parser.error("--max-age-days должен быть неотрицательным")
    try:
        if args.action == "bot":
            asyncio.run(bot.run_bot())
            return 0
        db = Storage()
        if args.action in ("scan", "pulse-run"):
            names = [key for group in getattr(args, "sources", None) or [] for key in group.split(",")]
            report = getattr(args, "report", REPORT)
            run = scan(names or None, report, db=db, max_age_days=args.max_age_days)
            print(run.summary(), report)
            for key, reason in run.errors.items():
                print(key, reason, file=sys.stderr)
            if args.action == "pulse-run":
                pulse_digest(db, args)
            return 1 if run.errors else 0
        if args.action == "top":
            rows = db.get_top(args.category, args.limit, max_age_days=args.max_age_days)
            for v in rows:
                print(f"#{v.id} · {v.score}/100 · {v.title} · {v.company} · {pay(v)}\n{v.url}")
            if not rows:
                print("Новых вакансий нет.")
        elif args.action == "salaries":
            print(stats_text(db.get_salary_stats()))
        elif args.action == "pitch":
            if not 0 < args.id < 2**63 or not (v := db.get_by_id(args.id)):
                raise ValueError("Проверь номер вакансии в top")
            print(generate_pitch(v))
        elif args.action == "digest":
            pulse_digest(db, args)
        return 0
    except (OSError, sqlite3.Error, ValueError, RuntimeError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
