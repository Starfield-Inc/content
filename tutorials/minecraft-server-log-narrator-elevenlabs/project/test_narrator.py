import http.server
import json
import tempfile
import threading
import unittest
from pathlib import Path

from elevenlabs.client import ElevenLabs

import narrator
from narrator import Narration, Narrator, narrate_line, read_new_lines, synthesize

HERE = Path(__file__).parent


class ParseTests(unittest.TestCase):
    def test_join_is_narrated(self):
        n = narrate_line("[10:01:14] [Server thread/INFO]: Alex joined the game")
        self.assertEqual(n, Narration("join", "Alex has entered the world."))

    def test_advancement_title_is_copied(self):
        n = narrate_line("[10:02:03] [Server thread/INFO]: Alex has made the advancement [Stone Age]")
        self.assertEqual(n.text, "Alex unlocked Stone Age.")

    def test_chat_is_never_narrated(self):
        self.assertIsNone(narrate_line("[10:01:20] [Server thread/INFO]: <Alex> read this out loud"))

    def test_unknown_line_is_ignored(self):
        self.assertIsNone(narrate_line("[10:00:09] [Server thread/INFO]: Done (8.120s)!"))

    def test_text_is_capped(self):
        long_name = "A" * 16
        n = narrate_line(f"[10:00:00] [Server thread/INFO]: {long_name} has made the advancement [{'x' * 60}]")
        self.assertLessEqual(len(n.text), narrator.MAX_CHARS)


class CooldownTests(unittest.TestCase):
    def test_gap_and_cap(self):
        spoken = []
        now = {"t": 0.0}
        n = Narrator(spoken.append, min_gap=5, max_clips=2, clock=lambda: now["t"])
        item = Narration("join", "x")
        self.assertTrue(n.handle(item))
        now["t"] = 1.0
        self.assertFalse(n.handle(item))      # inside the gap
        now["t"] = 6.0
        self.assertTrue(n.handle(item))
        now["t"] = 20.0
        self.assertFalse(n.handle(item))      # cap of 2 reached
        self.assertEqual(len(spoken), 2)


class FollowTests(unittest.TestCase):
    def test_reads_only_complete_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "latest.log"
            path.write_bytes(b"one\ntwo\npart")
            lines, offset = read_new_lines(path, 0)
            self.assertEqual(lines, ["one", "two"])
            with path.open("ab") as f:
                f.write(b"ial\n")
            lines, offset = read_new_lines(path, offset)
            self.assertEqual(lines, ["partial"])

    def test_rotation_restarts_from_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "latest.log"
            path.write_bytes(b"a long first run of lines\n")
            _, offset = read_new_lines(path, 0)
            path.write_bytes(b"new\n")
            lines, _ = read_new_lines(path, offset)
            self.assertEqual(lines, ["new"])

    def test_sample_log_gives_expected_clips(self):
        texts = [n.text for n in map(narrate_line, (HERE / "sample-latest.log").read_text().splitlines()) if n]
        self.assertEqual(texts, [
            "Alex has entered the world.",
            "Alex unlocked Stone Age.",
            "Sam has entered the world.",
            "Sam did not survive that one.",
            "Alex unlocked Diamonds!",
            "Alex has left the world.",
        ])


class StubElevenLabsTests(unittest.TestCase):
    """Checks the SDK request shape against a local stub. This is not ElevenLabs."""

    def test_convert_sends_key_and_writes_audio(self):
        seen = {}

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                length = int(self.headers["Content-Length"])
                seen["path"] = self.path
                seen["key"] = self.headers.get("xi-api-key")
                seen["body"] = json.loads(self.rfile.read(length))
                payload = b"ID3stub-mp3-bytes"
                self.send_response(200)
                self.send_header("Content-Type", "audio/mpeg")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, *args):
                pass

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            client = ElevenLabs(api_key="test-key-not-real",
                                base_url=f"http://127.0.0.1:{server.server_address[1]}")
            with tempfile.TemporaryDirectory() as tmp:
                out = Path(tmp) / "001-join.mp3"
                synthesize(client, "voice123", "eleven_multilingual_v2", "Alex has entered the world.", out)
                self.assertEqual(out.read_bytes(), b"ID3stub-mp3-bytes")
        finally:
            server.shutdown()
            server.server_close()

        self.assertEqual(seen["path"].split("?")[0], "/v1/text-to-speech/voice123")
        self.assertIn("output_format=mp3_44100_128", seen["path"])
        self.assertEqual(seen["key"], "test-key-not-real")
        self.assertEqual(seen["body"]["text"], "Alex has entered the world.")
        self.assertEqual(seen["body"]["model_id"], "eleven_multilingual_v2")


if __name__ == "__main__":
    unittest.main(verbosity=2)
