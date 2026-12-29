import importlib.util
import io
import json
import tempfile
import threading
import unittest
from contextlib import redirect_stderr
from datetime import datetime, timezone
from email.message import Message
from unittest.mock import patch
from pathlib import Path


SPEC = importlib.util.spec_from_file_location("lead_server", Path(__file__).with_name("server.py"))
server_module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(server_module)


class LeadReceiverTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.log_path = Path(self.tmp.name) / "nested" / "leads.jsonl"
        self.messages = []
        self.now = [1000]
        self.service = server_module.LeadService(
            "test-token", "123", self.log_path,
            ["https://tmvlabs.ru", "https://labs.tmvshot.app"],
            sender=lambda token, chat, message: self.messages.append((token, chat, message)),
            clock=lambda: self.now[0],
        )
        self.handler_class = server_module.handler_for(self.service)

    def request(self, method="POST", path="/api/lead", data=None, headers=None, raw=None, peer="127.0.0.1"):
        body = raw if raw is not None else json.dumps(data if data is not None else self.lead()).encode()
        handler = self.handler_class.__new__(self.handler_class)
        handler.path = path
        handler.client_address = (peer, 12345)
        handler.rfile = io.BytesIO(body)
        handler.wfile = io.BytesIO()
        handler.headers = Message()
        for key, value in (headers or {}).items():
            handler.headers[key] = value
        if method == "POST" and "Content-Length" not in handler.headers:
            handler.headers["Content-Length"] = str(len(body))
        response_headers = {}
        handler.send_response = lambda status: setattr(handler, "status", status)
        handler.send_header = lambda key, value: response_headers.__setitem__(key, value)
        handler.end_headers = lambda: None
        getattr(handler, "do_" + method)()
        payload = handler.wfile.getvalue()
        return handler.status, response_headers, json.loads(payload) if payload else None

    def lead(self, **changes):
        return {"name": "Max", "contact": "@max", "task": "Build a site", "lang": "ru",
                "page": "https://tmvlabs.ru/", "consent": True, **changes}

    def records(self):
        return [json.loads(line) for line in self.log_path.read_text().splitlines()] if self.log_path.exists() else []

    def test_health(self):
        status, headers, body = self.request("GET", "/api/lead/health")
        self.assertEqual((status, body), (200, {"ok": True}))
        self.assertEqual(headers["Vary"], "Origin")

    def test_ru_submit_and_jsonl(self):
        status, _, body = self.request(data=self.lead())
        self.assertEqual(status, 200)
        self.assertTrue(body["id"])
        self.assertIn("Заявка с сайта (RU)", self.messages[0][2])
        self.assertEqual(self.records()[0]["lead_id"], body["id"])
        self.assertTrue(self.records()[0]["delivered"])
        self.assertEqual(len(self.records()[0]["ip_hash"]), 64)

    def test_en_submit_and_escaping(self):
        data = self.lead(name="<Max & Co>", contact='"@test"', task="Do <script> \u2014 now",
                         lang="en", page="https://labs.tmvshot.app/en/?a=1&b=2")
        status, _, _ = self.request(data=data)
        self.assertEqual(status, 200)
        message = self.messages[0][2]
        self.assertIn("Заявка с сайта (EN)", message)
        self.assertIn("labs.tmvshot.app", message)
        self.assertIn("&lt;Max &amp; Co&gt;", message)
        self.assertIn("&lt;script&gt;", message)
        self.assertIn("&amp;b=2", message)
        self.assertNotIn("<script>", message)
        self.assertNotIn("\u2014", message)

    def test_cors_and_options(self):
        allowed = {"Origin": "https://tmvlabs.ru"}
        status, headers, _ = self.request("OPTIONS", headers=allowed)
        self.assertEqual(status, 204)
        self.assertEqual(headers["Access-Control-Allow-Origin"], allowed["Origin"])
        self.assertEqual(headers["Vary"], "Origin")
        status, headers, _ = self.request(headers=allowed)
        self.assertEqual(status, 200)
        self.assertEqual(headers["Access-Control-Allow-Origin"], allowed["Origin"])
        status, headers, _ = self.request(headers={"Origin": "https://evil.example"})
        self.assertEqual(status, 403)
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        status, _, _ = self.request("OPTIONS", headers={"Origin": "https://evil.example"})
        self.assertEqual(status, 403)
        self.assertEqual(len(self.messages), 1)

    def test_honeypot(self):
        for website in (" spam ", "https://tmvlabs.ru", " ", 1, ["url"], True):
            status, _, body = self.request(data=self.lead(website=website))
            self.assertEqual((status, body), (400, {"ok": False, "error": "form_blocked"}))
        self.assert_no_attempt()
        self.assertEqual(self.request(data=self.lead(website=""))[0], 200)

    def assert_no_attempt(self):
        self.assertFalse(self.messages)
        self.assertFalse(self.log_path.exists())
        self.assertFalse(self.service.consent_path.exists())
        self.assertFalse(self.service.in_flight)
        self.assertFalse(self.service.duplicates)
        self.assertFalse(self.service.ip_requests)
        self.assertFalse(self.service.global_requests)

    def test_explicit_boolean_consent_only(self):
        missing = self.lead()
        del missing["consent"]
        for data in [missing] + [self.lead(consent=v) for v in (False, "true", 1, None, [], {})]:
            status, _, body = self.request(data=data)
            self.assertEqual((status, body), (400, {"ok": False, "error": "consent_required"}))
        self.assert_no_attempt()

    def test_consent_recorded_in_utc(self):
        before = datetime.now(timezone.utc)
        self.assertEqual(self.request()[0], 200)
        record, = self.records()
        self.assertIs(record["consent"], True)
        self.assertTrue(record["consent_version"])
        self.assertLessEqual(before, datetime.fromisoformat(record["consent_at"]))
        self.assertLessEqual(record["consent_at"], record["timestamp"])

    def test_pending_delivery_keeps_slot_and_confirms_late_duplicate(self):
        self.assertLess(server_module.TELEGRAM_TIMEOUT, server_module.DELIVERY_TIMEOUT)
        release = threading.Event()

        def delayed_sender(*args):
            release.wait(timeout=5)
            self.messages.append(args)

        self.service.sender = delayed_sender
        with patch.object(server_module, "DELIVERY_TIMEOUT", 0.02):
            try:
                for _ in range(2):
                    status, _, body = self.request()
                    self.assertEqual((status, body), (504, {"ok": False, "error": "delivery_pending"}))
                slot, = self.service.in_flight.values()
            finally:
                release.set()
        self.assertTrue(slot["event"].wait(timeout=2))
        self.assertEqual(self.request()[2], {"ok": True, "duplicate": True})
        self.assertEqual(len(self.messages), 1)
        self.assertEqual(len(self.records()), 1)

    def test_validation_and_invalid_json(self):
        status, _, body = self.request(data=self.lead(name=" ", contact="x", task="no"))
        self.assertEqual(status, 400)
        self.assertEqual(body["fields"], ["name", "contact", "task"])
        for raw in (b"{", b"[]", b"null"):
            self.assertEqual(self.request(raw=raw)[0], 400)

    def test_oversize(self):
        status, _, _ = self.request(raw=b"x" * 8193)
        self.assertEqual(status, 413)
        self.assertEqual(self.records(), [])

    def test_duplicate_window(self):
        self.assertEqual(self.request()[0], 200)
        status, _, body = self.request(data=self.lead(contact="@MAX", task="BUILD A SITE"))
        self.assertEqual((status, body), (200, {"ok": True, "duplicate": True}))
        self.assertEqual(len(self.messages), 1)
        self.now[0] += 121
        self.assertEqual(self.request()[0], 200)
        self.assertEqual(len(self.messages), 2)

    def test_per_ip_rate_limit(self):
        for index in range(5):
            self.assertEqual(self.request(data=self.lead(task=f"New task {index}"),
                                          headers={"X-Real-IP": "192.0.2.1"})[0], 200)
        status, _, body = self.request(data=self.lead(task="Another task"),
                                       headers={"X-Real-IP": "192.0.2.1"})
        self.assertEqual((status, body["error"]), (429, "rate_limited"))
        self.assertEqual(len(self.messages), 5)

    def test_telegram_failure_is_logged(self):
        self.service.sender = lambda *_: (_ for _ in ()).throw(RuntimeError("secret test-token"))
        status, _, body = self.request()
        self.assertEqual((status, body), (502, {"ok": False, "error": "delivery_failed"}))
        self.assertFalse(self.records()[0]["delivered"])
        self.assertEqual(self.records()[0]["error"], "telegram_delivery_failed")
        self.assertNotIn("test-token", json.dumps(self.records()[0]))

    def test_global_rate_limit(self):
        for index in range(35):
            status, _, _ = self.request(
                data=self.lead(name=" "),
                headers={"X-Real-IP": f"198.51.100.{index}"},
            )
            self.assertEqual(status, 400)
        for index in range(30):
            self.assertEqual(self.request(data=self.lead(task=f"New task {index}"),
                                          headers={"X-Forwarded-For": f"192.0.2.{index}, 10.0.0.1"})[0], 200)
        status, _, body = self.request(data=self.lead(task="Last task"),
                                       headers={"X-Real-IP": "198.51.100.200"})
        self.assertEqual((status, body["error"]), (429, "rate_limited"))

    def test_missing_configuration_and_storage_failure(self):
        self.service.token = None
        self.assertEqual(self.request()[0], 503)
        self.service.token = "test-token"
        self.service.storage = lambda *_: (_ for _ in ()).throw(OSError("disk full"))
        err = io.StringIO()
        with redirect_stderr(err):
            status, _, body = self.request()
        self.assertEqual((status, body), (503, {"ok": False, "error": "storage_failed"}))
        self.assertFalse(self.messages)
        self.assertFalse(self.service.duplicates)
        self.assertIn("storage error", err.getvalue())

    def test_consent_survives_final_log_failure(self):
        def fail_final(path, record):
            if path == self.log_path:
                raise OSError("disk full")
            server_module.append_jsonl(path, record)

        self.service.storage = fail_final
        with redirect_stderr(io.StringIO()):
            status, _, body = self.request()
        self.assertEqual(status, 200)
        receipt = json.loads(self.service.consent_path.read_text())
        self.assertEqual(body["id"], receipt["lead_id"])
        self.assertIn(body["id"], self.messages[0][2])
        self.assertIs(receipt["consent"], True)
        self.assertNotIn("contact", receipt)
        self.assertNotIn("task", receipt)
        self.assertTrue(self.request()[2]["duplicate"])
        self.assertEqual(len(self.messages), 1)

    def test_concurrent_success_is_delivered_and_logged_once(self):
        started = threading.Event()
        waiting = threading.Event()
        original_wait = self.service.wait_for_delivery

        def sender(*args):
            started.set()
            if not waiting.wait(timeout=3):
                raise RuntimeError("duplicate never arrived")
            self.messages.append(args)

        def wait(slot, lead_id=None):
            if lead_id is None:
                waiting.set()
            return original_wait(slot, lead_id)

        self.service.sender = sender
        self.service.wait_for_delivery = wait
        results = []
        first = threading.Thread(target=lambda: results.append(self.request()))
        first.start()
        self.assertTrue(started.wait(timeout=2))
        status, _, body = self.request()
        first.join(timeout=4)
        self.assertEqual((status, body), (200, {"ok": True, "duplicate": True}))
        self.assertEqual(results[0][0], 200)
        self.assertEqual(len(self.messages), 1)
        self.assertEqual(len(self.records()), 1)
        self.assertEqual(len(self.service.global_requests), 1)
        self.assertEqual(len(self.service.consent_path.read_text().splitlines()), 1)

    def test_concurrent_duplicate_reflects_real_outcome(self):
        started = threading.Event()
        release = threading.Event()

        def failing_sender(*_):
            started.set()
            release.wait(timeout=5)
            raise RuntimeError("telegram down")

        self.service.sender = failing_sender
        results = {}

        def run(slot):
            results[slot] = self.service.submit(self.lead(), "192.0.2.10")

        t1 = threading.Thread(target=run, args=("first",))
        t2 = threading.Thread(target=run, args=("second",))
        t1.start()
        self.assertTrue(started.wait(timeout=2))
        t2.start()
        release.set()
        t1.join(timeout=5)
        t2.join(timeout=5)
        self.assertEqual(results["first"][0], 502)
        self.assertEqual(results["second"][0], 502)

    def test_untrusted_peer_cannot_spoof_ip(self):
        for index in range(5):
            status, _, _ = self.request(
                data=self.lead(task=f"Task {index}"),
                headers={"X-Real-IP": f"198.51.100.{index}"},
                peer="203.0.113.9",
            )
            self.assertEqual(status, 200)
        status, _, body = self.request(
            data=self.lead(task="Task 6"),
            headers={"X-Real-IP": "198.51.100.99"},
            peer="203.0.113.9",
        )
        self.assertEqual((status, body["error"]), (429, "rate_limited"))

    def test_message_length_and_bad_page(self):
        data = self.lead(name="&" * 120, contact="&" * 160, task="&" * 2000,
                         page="https://[bad-url")
        self.assertEqual(self.request(data=data)[0], 200)
        message = self.messages[0][2]
        self.assertLessEqual(len(message), 3800)
        self.assertNotIn("\u2014", message)


if __name__ == "__main__":
    unittest.main()
