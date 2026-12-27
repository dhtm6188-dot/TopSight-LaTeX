"""No network access. Exercise policy checks against synthetic text."""
import json, secrets, unittest, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import assistant as a


class Restrictions(unittest.TestCase):
    def setUp(self):
        self.cfg = {"key": secrets.token_hex(24)}

    def test_unique(self):
        with self.assertRaises(a.AIError):
            a.parse_reply(
                json.dumps({"reply": "a", "edits": [{"find": "Q", "replace": "R"}]}),
                "QQ",
                "start",
                "page",
                self.cfg,
            )

    def test_keys_not_reflected(self):
        with self.assertRaises(a.AIError):
            a.guard("unexpected " + self.cfg["key"], self.cfg)

    def test_redirect_unsupported_urls(self):
        for address in [
            "http://example.test/v1",
            "https://name@example.test/v1",
            "https://example.test/v1?key=test",
            "data:,test",
            "file:///tmp",
        ]:
            with self.assertRaises(a.AIError):
                a.endpoint(address)

    def test_read_only(self):
        answer = a.parse_reply(
            json.dumps({"reply": "a", "edits": [{"find": "Q", "replace": "R"}]}),
            "Q",
            "ask",
            "file",
            self.cfg,
        )
        self.assertEqual(answer["source"], "Q")

    def test_unsafe(self):
        for new in [r"\input{file}", r"\openin", r"\write", r"\special{new}"]:
            with self.assertRaises(a.AIError):
                a.parse_reply(
                    json.dumps(
                        {"reply": "a", "edits": [{"find": "Q", "replace": new}]}
                    ),
                    "Q",
                    "start",
                    "file",
                    self.cfg,
                )

    def test_session_binding(self):
        sid = secrets.token_hex(24)
        original = a.configure(
            sid,
            dict(url="https://example.test/v1", key=self.cfg["key"], model="vision"),
        )
        self.assertNotIn(self.cfg["key"], json.dumps(original))
        with self.assertRaises(a.AIError):
            a.configure(
                sid,
                dict(url="https://other.example.test/v1", model="vision", reuse=True),
            )
        a.dispatch(sid, "forget", {})
        self.assertNotIn(sid, a._sessions)


if __name__ == "__main__":
    unittest.main()
