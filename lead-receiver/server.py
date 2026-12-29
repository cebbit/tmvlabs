"""Small HTTP receiver for TMV Labs contact forms."""

import hashlib
import html
import json
import os
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


MAX_BODY = 8192
TELEGRAM_TIMEOUT = 10
DELIVERY_TIMEOUT = 12
DEFAULT_ORIGINS = "https://tmvlabs.ru,https://www.tmvlabs.ru,https://labs.tmvshot.app"


def escaped_limit(value, limit):
    result = []
    length = 0
    for char in value.replace("\u2014", "-"):
        escaped = html.escape(char)
        if length + len(escaped) > limit:
            result.append("...")
            break
        result.append(escaped)
        length += len(escaped)
    return "".join(result)


def telegram_text(lead):
    page = lead["page"]
    try:
        host = urllib.parse.urlsplit(page).hostname if page else None
    except ValueError:
        host = None
    heading = f'<b>Заявка с сайта ({lead["lang"].upper()})</b>'
    if host:
        heading += f' ({escaped_limit(host, 240)})'
    lines = [
        heading,
        f'<b>Имя:</b> {escaped_limit(lead["name"], 300)}',
        f'<b>Контакт:</b> {escaped_limit(lead["contact"], 400)}',
        '<b>Задача:</b>',
        escaped_limit(lead["task"], 2250),
    ]
    if page:
        lines.append(f'<b>Страница:</b> {escaped_limit(page, 400)}')
    return "\n".join(lines)


def send_telegram(token, chat_id, message):
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = json.dumps({
        "chat_id": chat_id,
        "text": message,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }).encode("utf-8")
    request = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=TELEGRAM_TIMEOUT) as response:
        result = json.load(response)
    if result.get("ok") is not True:
        raise ValueError("Telegram rejected the message")


def append_jsonl(path, record):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as file:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")
        file.flush()
        os.fsync(file.fileno())


class LeadService:
    def __init__(self, token, chat_id, log_path, allowed_origins, sender=send_telegram,
                 storage=append_jsonl, clock=time.monotonic):
        self.token = token
        self.chat_id = chat_id
        self.log_path = log_path
        self.consent_path = Path(log_path).with_suffix(".consent.jsonl")
        self.allowed_origins = set(allowed_origins)
        self.sender = sender
        self.storage = storage
        self.clock = clock
        self.lock = threading.Lock()
        self.storage_lock = threading.Lock()
        self.ip_requests = defaultdict(deque)
        self.global_requests = deque()
        self.duplicates = {}
        self.in_flight = {}

    def ip_limited(self, ip):
        now = self.clock()
        with self.lock:
            if len(self.ip_requests) > 1000:
                self.ip_requests = defaultdict(deque, {
                    address: events for address, events in self.ip_requests.items()
                    if events and events[-1] > now - 900
                })
            recent = self.ip_requests[ip]
            while recent and recent[0] <= now - 900:
                recent.popleft()
            if len(recent) >= 5:
                return True
            recent.append(now)
            return False

    def global_limited(self):
        now = self.clock()
        with self.lock:
            while self.global_requests and self.global_requests[0] <= now - 3600:
                self.global_requests.popleft()
            if len(self.global_requests) >= 30:
                return True
            self.global_requests.append(now)
            return False

    def begin_delivery(self, key):
        now = self.clock()
        with self.lock:
            self.duplicates = {item: seen for item, seen in self.duplicates.items()
                               if seen > now - 120}
            if key in self.duplicates:
                return "duplicate", None
            inflight = self.in_flight.get(key)
            if inflight is not None:
                return "wait", inflight
            inflight = {"event": threading.Event(), "delivered": False}
            self.in_flight[key] = inflight
            return "send", inflight

    def finish_delivery(self, key, inflight, delivered):
        now = self.clock()
        with self.lock:
            inflight["delivered"] = delivered
            if delivered:
                self.duplicates[key] = now
            if self.in_flight.get(key) is inflight:
                del self.in_flight[key]
            inflight["event"].set()

    def submit(self, data, ip):
        if data.get("website", "") != "":
            return 400, {"ok": False, "error": "form_blocked"}
        if data.get("consent") is not True:
            return 400, {"ok": False, "error": "consent_required"}
        if not self.token or not self.chat_id:
            return 503, {"ok": False, "error": "not_configured"}
        if self.ip_limited(ip):
            return 429, {"ok": False, "error": "rate_limited"}

        fields = []
        lead = {"consent": True, "consent_at": datetime.now(timezone.utc).isoformat(),
                "consent_version": "2026-12-29"}
        for field, minimum, maximum in (("name", 1, 120), ("contact", 2, 160), ("task", 3, 2000)):
            value = data.get(field)
            if not isinstance(value, str) or not minimum <= len(value.strip()) <= maximum:
                fields.append(field)
            else:
                lead[field] = value.strip()
        if fields:
            return 400, {"ok": False, "error": "validation_error", "fields": fields}
        lead["lang"] = data.get("lang") if data.get("lang") in ("ru", "en") else "ru"
        page = data.get("page")
        lead["page"] = "".join(c for c in page if unicodedata.category(c) != "Cc").strip()[:240] if isinstance(page, str) else ""

        key = (lead["contact"].lower(), lead["task"].lower())
        state, inflight = self.begin_delivery(key)
        if state == "duplicate":
            return 200, {"ok": True, "duplicate": True}
        if state == "wait":
            return self.wait_for_delivery(inflight)

        if self.global_limited():
            self.finish_delivery(key, inflight, False)
            return 429, {"ok": False, "error": "rate_limited"}

        lead_id = uuid.uuid4().hex
        # A socket timeout does not bound DNS or a slow multi-read response.
        # Keep the slot until the actual outcome, even if the HTTP caller times out.
        worker = threading.Thread(target=self.deliver, args=(key, inflight, lead_id, lead, ip), daemon=True)
        try:
            worker.start()
        except RuntimeError:
            self.finish_delivery(key, inflight, False)
            return 503, {"ok": False, "error": "delivery_failed"}
        return self.wait_for_delivery(inflight, lead_id)

    @staticmethod
    def wait_for_delivery(inflight, lead_id=None):
        if not inflight["event"].wait(timeout=DELIVERY_TIMEOUT):
            return 504, {"ok": False, "error": "delivery_pending"}
        if inflight.get("storage_failed"):
            return 503, {"ok": False, "error": "storage_failed"}
        if not inflight["delivered"]:
            return 502, {"ok": False, "error": "delivery_failed"}
        if lead_id is None:
            return 200, {"ok": True, "duplicate": True}
        return 200, {"ok": True, "id": lead_id}

    def deliver(self, key, inflight, lead_id, lead, ip):
        delivered = False
        # Persist proof before the external side effect. Never duplicate contact or task
        # in the receipt. The lead ID links it to the notification and final log entry.
        receipt = {field: lead[field] for field in ("lang", "consent", "consent_at", "consent_version")}
        receipt["lead_id"] = lead_id
        try:
            with self.storage_lock:
                self.storage(self.consent_path, receipt)
            try:
                self.sender(self.token, self.chat_id, telegram_text(lead) + f"\nID: {lead_id}")
                delivered = True
            except Exception:
                pass
            record = {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "lead_id": lead_id,
                **lead,
                "ip_hash": hashlib.sha256(ip.encode("utf-8")).hexdigest(),
                "delivered": delivered,
                "error": None if delivered else "telegram_delivery_failed",
            }
            with self.storage_lock:
                self.storage(self.log_path, record)
        except Exception as exc:
            inflight["storage_failed"] = not delivered
            sys.stderr.write(f"tmvlabs-leads: storage error ({type(exc).__name__}) for lead {lead_id}\n")
            sys.stderr.flush()
        finally:
            self.finish_delivery(key, inflight, delivered)


def handler_for(service):
    class LeadHandler(BaseHTTPRequestHandler):
        def respond(self, status, payload=None):
            body = json.dumps(payload).encode("utf-8") if payload is not None else b""
            self.send_response(status)
            self.send_header("Vary", "Origin")
            origin = self.headers.get("Origin")
            if origin in service.allowed_origins:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
                self.send_header("Access-Control-Max-Age", "86400")
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if body:
                self.wfile.write(body)

        def origin_allowed(self):
            origin = self.headers.get("Origin")
            return origin is None or origin in service.allowed_origins

        def do_GET(self):
            if self.path == "/api/lead/health":
                self.respond(200, {"ok": True})
            else:
                self.respond(404, {"ok": False, "error": "not_found"})

        def do_OPTIONS(self):
            if self.path != "/api/lead":
                self.respond(404, {"ok": False, "error": "not_found"})
            elif not self.origin_allowed():
                self.respond(403, {"ok": False, "error": "origin_forbidden"})
            else:
                self.respond(204)

        def do_POST(self):
            if self.path != "/api/lead":
                self.respond(404, {"ok": False, "error": "not_found"})
                return
            if not self.origin_allowed():
                self.respond(403, {"ok": False, "error": "origin_forbidden"})
                return
            try:
                length = int(self.headers.get("Content-Length", ""))
            except ValueError:
                length = -1
            if length > MAX_BODY:
                self.respond(413, {"ok": False, "error": "payload_too_large"})
                return
            if length < 0 or self.headers.get("Transfer-Encoding"):
                self.respond(400, {"ok": False, "error": "invalid_json"})
                return
            body = self.rfile.read(min(length, MAX_BODY + 1))
            if len(body) != length:
                self.respond(400, {"ok": False, "error": "invalid_json"})
                return
            try:
                data = json.loads(body)
            except (UnicodeDecodeError, json.JSONDecodeError):
                data = None
            if not isinstance(data, dict):
                self.respond(400, {"ok": False, "error": "invalid_json"})
                return
            peer = self.client_address[0]
            if peer in ("127.0.0.1", "::1"):
                ip = self.headers.get("X-Real-IP") or self.headers.get("X-Forwarded-For", "").split(",")[0].strip() or peer
            else:
                ip = peer
            status, payload = service.submit(data, ip)
            self.respond(status, payload)

        def log_message(self, format, *args):
            pass

    return LeadHandler


def main():
    service = LeadService(
        os.environ.get("BOT_TOKEN") or os.environ.get("TELEGRAM_BOT_TOKEN"),
        os.environ.get("OWNER_TELEGRAM_ID") or os.environ.get("RADAR_TELEGRAM_CHAT_ID"),
        os.environ.get("LEADS_LOG_PATH", "/srv/tmvlabs-leads/leads.jsonl"),
        [origin.strip() for origin in os.environ.get("ALLOWED_ORIGINS", DEFAULT_ORIGINS).split(",") if origin.strip()],
    )
    Path(service.log_path).parent.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "8795"))), handler_for(service))
    server.serve_forever()


if __name__ == "__main__":
    main()
