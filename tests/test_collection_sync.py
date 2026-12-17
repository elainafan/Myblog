"""Offline regression checks for the public collection and feed snapshots."""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import URLError

from scripts import fetch_friend_feeds as feeds
from scripts import sync_bangumi as bangumi


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.output = Path(folder.name) / "data.json"

    def run_script(self, module, *args):
        argv = [module.__file__, "--output", str(self.output), *args]
        with patch.object(sys, "argv", argv), redirect_stderr(StringIO()), redirect_stdout(StringIO()):
            return module.main()

    def test_incomplete_or_overlapping_collections_preserve_existing_file(self):
        def page(total, *ids):
            return {"total": total, "data": [
                {"subject_id": n, "subject": {"id": n}, "subject_type": 2, "type": 2}
                for n in ids
            ]}

        self.output.write_bytes(b"previous snapshot")
        for last in [page(3), page(3, 2), page(4, 3), page(3, 3, 4), {}, URLError("offline")]:
            with self.subTest(last=last), patch.object(bangumi.time, "sleep"), \
                    patch.object(bangumi, "fetch_json", side_effect=[page(3, 1, 2), last] * 3):
                self.assertEqual(self.run_script(bangumi), 1)
                self.assertEqual(self.output.read_bytes(), b"previous snapshot")

    def test_retry_starts_from_the_first_page(self):
        item = {"subject_id": 42, "subject": {"id": 42}, "subject_type": 2}
        pages = [URLError("timeout"), {"total": 1, "data": [item]}]
        with patch.object(bangumi.time, "sleep"), patch.object(bangumi, "fetch_json", side_effect=pages):
            self.assertEqual(self.run_script(bangumi), 0)
        self.assertEqual(json.loads(self.output.read_text())["data"][0]["subject_id"], 42)

    def test_feeds_noop_outage_recovery_and_opt_out(self):
        config = self.output.with_suffix(".yaml")
        source = ("friends:\n  - name: Sample\n    site: https://example.org/\n"
                  "    feed: https://example.org/feed.xml\n")
        config.write_text(source)
        feed = (b"<rss><channel><item><title>Test</title><link>https://example.org/test/</link>"
                b"<pubDate>2026-01-01</pubDate></item></channel></rss>")

        def refresh():
            self.assertEqual(self.run_script(feeds, "--friends", str(config)), 0)
            return json.loads(self.output.read_text())

        with patch.object(feeds, "fetch_text", return_value=feed):
            first = refresh()
            self.assertEqual(len(first["posts"]), 1)
            self.assertEqual(refresh(), first)
        with patch.object(feeds, "fetch_text", side_effect=URLError("offline")):
            stale = refresh()
            self.assertEqual(stale["posts"], first["posts"])
            self.assertEqual(stale["friends"][0]["status"], "warning")
            self.assertEqual(refresh(), stale)
        with patch.object(feeds, "fetch_text", return_value=feed):
            self.assertEqual(refresh()["warnings"], [])
        config.write_text(source + "    circle: false\n")
        with patch.object(feeds, "fetch_text") as get:
            self.assertEqual(refresh()["posts"], [])
            get.assert_not_called()
