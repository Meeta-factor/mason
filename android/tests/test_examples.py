"""Check the bundled models against CSV sources and independent node equations."""
import csv
import json
import random
from pathlib import Path
import unittest
import sympy as sp

from test_bridge import ROOT, run
from bridge import gain

CASES = json.loads((ROOT / "android/app/src/main/assets/examples.json").read_text("utf-8"))


INVALID = json.loads(Path(__file__).with_name("invalid_examples.json").read_text("utf8"))


class ExampleTests(unittest.TestCase):
    def test_catalog(self):
        self.assertEqual(sum("error" not in c for c in CASES.values()), 40)
        self.assertEqual(sum("error" in c for c in INVALID.values()), 8)
        self.assertFalse(any("error" in c for c in CASES.values()))
        for item in CASES.values():
            self.assertEqual(len(item["title"]), 3)
            self.assertEqual(len(item["description"]), 3)
        for csv_path in (ROOT / "mason/tikz").glob("*.csv"):
            with self.subTest(csv=csv_path.name), csv_path.open(encoding="utf-8-sig") as f:
                rows = csv.reader(f)
                self.assertEqual(next(rows), ["start", "end", "gain"])
                self.assertEqual([row for row in rows if row], CASES[csv_path.stem]["edges"])

    def test_all_examples(self):
        # Input ports inject a unit signal into the node equation, including
        # ports such as Pref1 which also receive internal feedback.
        for key, case in (CASES | INVALID).items():
            with self.subTest(example=key):
                result = run(case["edges"], case["src"], case["dst"])
                if "error" in case:
                    self.assertIn(case["error"], result.get("error", ""))
                    continue
                self.assertNotIn("error", result)
                sources, sinks = case["src"].split(","), case["dst"].split(",")
                channels = [(o, i) for o in sinks for i in sources]
                self.assertEqual([(e["dst"], e["src"]) for e in result["entries"]], channels)
                self.assertTrue(all("待核对" not in e["check"] for e in result["entries"]))
                if key == "load":
                    self.assertEqual(len(channels), 20)
                    self.assertEqual(len(result["loops"]), 8)
                if key == "loop3":
                    self.assertIn([1, 2, 3], result["groups"])
                if key == "shannonMatrix":
                    self.assertEqual(result["entries"][1]["value"], "G12")
                if key == "matrix":
                    self.assertEqual(result["entries"][1]["value"], "G21")
                self.check_nodes(case, result, channels)

    def check_nodes(self, case, result, channels):
        edges = [(a, b, gain(value)) for a, b, value in case["edges"]]
        index = {node: i for i, node in enumerate(sorted({v for a, b, _ in edges for v in (a, b)}))}
        variables = sorted({s for _, _, g in edges for s in g.free_symbols}, key=str)
        scope = {str(s): s for s in variables}
        values = [sp.sympify(e["value"], locals=scope) for e in result["entries"]]
        delta = sp.sympify(result["delta"], locals=scope)
        rng = random.Random(475)
        for _ in range(2):
            numbers = {s: sp.Rational(rng.randint(1, 15), 17) for s in variables}
            system = sp.eye(len(index))
            for a, b, weight in edges:
                system[index[b], index[a]] -= weight.xreplace(numbers)
            self.assertEqual(system.det(), delta.xreplace(numbers))
            response = system.inv()
            for (out, inp), value in zip(channels, values):
                self.assertEqual(response[index[out], index[inp]], value.xreplace(numbers), (out, inp))


if __name__ == "__main__":
    unittest.main()
