import unittest

from scripts.fetch_friend_feeds import parse_html_index


class ParseHtmlIndexTests(unittest.TestCase):
    friend = {"name": "Example Blog", "site": "https://blog.example.com/"}

    def parse(self, html):
        return parse_html_index(html.encode("utf-8"), self.friend)

    def test_title_span_before_time_ignores_decorative_arrow(self):
        posts = self.parse('''
            <a href="/2026/11/23/itml11/">
                <span class="journal-meta">机器学习概论 · 11</span>
                <span class="journal-title">聚类<em>分析</em></span>
                <span class="journal-date"><time datetime="2026-11-23">2026-11-23</time>
                    <span aria-hidden="true">↗</span></span>
            </a>
        ''')
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]["title"], "聚类分析")
        self.assertEqual(posts[0]["published"], "2026-11-23T00:00:00+00:00")
        self.assertEqual(posts[0]["url"], "https://blog.example.com/2026/11/23/itml11/")

    def test_archive_heading_uses_machine_readable_time(self):
        posts = self.parse('''
            <a href="/2026/11/23/itml11/">
                <article>
                    <time datetime="2026-11-23 12:00">2026年11月23日</time>
                    <h2>11 · 聚类分析</h2>
                    <p>Article excerpt</p>
                </article>
            </a>
        ''')
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]["title"], "11 · 聚类分析")
        self.assertEqual(posts[0]["published"], "2026-11-23T12:00:00+00:00")

    def test_legacy_date_and_title_text(self):
        posts = self.parse('<a href="/2026/11/23/legacy/">2026-11-23 A dated post</a>')
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]["title"], "A dated post")
        self.assertEqual(posts[0]["published"], "2026-11-23T00:00:00+00:00")

    def test_decorative_arrow_alone_is_discarded(self):
        posts = self.parse('<a href="/2026/11/23/post/">2026-11-23 <span aria-hidden="true">↗</span></a>')
        self.assertEqual(posts, [])


if __name__ == "__main__":
    unittest.main()
