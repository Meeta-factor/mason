import base64
import json
import unittest

import test_bridge  # Configure the same Android Python source path.
from theme import import_theme


def parse(text):
    return json.loads(import_theme(base64.b64encode(text.encode())))


class ThemeTests(unittest.TestCase):
    def test_custom_palette(self):
        data = parse("""\ufeffversion: 1
colors:
  background: "#FFFFFF"
  forward: '#074ABC' # 正向
  reverse: "#833309"
  highlight: "#dc3b73"
  accent: "#004472"
""")
        self.assertEqual(data["colors"], dict(plot="#ffffff", forward="#074abc", reverse="#833309",
                                              highlight="#dc3b73", accent="#004472"))

    def test_partial(self):
        self.assertEqual(parse('colors: {accent: "#111111"}'), {"colors": {"accent": "#111111"}})

    def test_invalid_palette(self):
        for text in ("", "colors: {}", "colors: []", "colors: {accent: red}",
                     'colors: {accent: "#123456", accent: "#ffffff"}',
                     'version: 2\ncolors: {reverse: "#112233"}',
                     'colors: {typo: "#000000"}', "colors: [", "colors:\n  accent: #3562D5",
                     'colors: {accent: !!python/object "#fff000"}', "a" * 16385):
            with self.subTest(text=text[:80]):
                self.assertIn("error", parse(text))

    def test_node_labels(self):
        for mode in ("all", "ports", "none"):
            self.assertEqual(parse("node_labels: " + mode), {"nodeLabels": mode})
        for bad in ("false", "invalid", "{}", "[]", ""):
            self.assertIn("error", parse("node_labels: " + bad))
        self.assertEqual(parse('node_labels: ports\ncolors: {forward: "#123456"}'),
                         {"nodeLabels": "ports", "colors": {"forward": "#123456"}})
