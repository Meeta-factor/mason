"""Run with Python 3.12, SymPy and NetworkX, without installing the desktop UI."""
import json
from pathlib import Path
import sys
import unittest

import sympy as sp

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "android/app/src/main/python"))
import mobile_core
mobile_core.__path__.append(str(ROOT / "mason"))
from bridge import solve


def run(edges, src="R", dst="C", verify=True):
    payload = dict(src=src, dst=dst, edges=edges, verify=verify)
    return json.loads(solve(json.dumps(payload)))


class OfflineTests(unittest.TestCase):
    def test_negative_feedback(self):
        result = run([["R", "x", "1"], ["x", "C", "G"], ["C", "x", "-H"]])
        self.assertEqual(result["text"], "G/(G*H + 1)")
        self.assertEqual(result["entries"][0]["check"], "两种算法一致")
        self.assertEqual(result["entries"][0]["latex"], result["latex"])
        self.assertEqual(result["deltaTex"], "G H + 1")
        self.assertEqual(result["entries"][0]["paths"][0]["deltaTex"], "1")
        self.assertEqual(result["loops"][0]["gainTex"], "- G H")
        self.assertIn(r"\frac", result["latex"])

    def test_two_feedback_loops(self):
        result = run([["R", "a", "G1"], ["a", "b", "G2"], ["b", "C", "G3"],
                      ["b", "a", "-H1"], ["C", "b", "-H2"]])
        self.assertEqual(result["delta"], "G2*H1 + G3*H2 + 1")
        self.assertEqual(result["groups"], [])

    def test_non_touching(self):
        result = run([["R", "x", "1"], ["x", "y", "G1"], ["y", "C", "G2"],
                      ["x", "x", "-A"], ["y", "y", "-B"]])
        self.assertEqual(result["groups"], [[1, 2]])
        self.assertEqual(result["delta"], "A*B + A + B + 1")

    def test_second_order(self):
        result = run([["R", "x", "1"], ["x", "C", "10/(s*(s+2))"], ["C", "x", "-1"]])
        s = sp.Symbol("s")
        self.assertEqual(sp.cancel(sp.sympify(result["text"]) - 10/(s**2 + 2*s + 10)), 0)

    def test_matrix_order(self):
        result = run([["R1", "C1", "G11"], ["R1", "C2", "G12"],
                      ["R2", "C1", "G21"], ["R2", "C2", "G22"]], "R1,R2", "C1,C2")
        self.assertEqual([e["value"] for e in result["entries"]], ["G11", "G21", "G12", "G22"])

        self.assertIn(r"\begin{matrix}", result["latex"])
        self.assertEqual(result["entries"][1]["latex"], "G_{21}")

    def test_typeset_path_and_cofactor(self):
        result = run([["R", "C", "G1/(s^2+1)"], ["x", "x", "-H2"]])
        path = result["entries"][0]["paths"][0]
        self.assertEqual(path["gainTex"], r"\frac{G_{1}}{s^{2} + 1}")
        self.assertEqual(path["deltaTex"], "H_{2} + 1")

    def test_disconnected(self):
        result = run([["a", "c", "2"], ["b", "d", "3"]], "a，b", "c,d")
        self.assertEqual([e["value"] for e in result["entries"]], ["2", "0", "0", "3"])

    def test_subscript_syntax(self):
        result = run([["R_1", "x_{in}", "G_{12}/(s+1)"], ["x_in", "C12", "H_{1b}"],
                      ["C₁₂", "x_in", "-K₂"]], "R₁", "C_{12}")
        self.assertEqual(result["sources"], ["R1"])
        self.assertEqual(result["entries"][0]["paths"][0]["nodes"], ["R1", "x_in", "C12"])
        for fragment in ("G_{12}", "H_{1b}", "K_{2}"):
            self.assertIn(fragment, result["latex"])
        self.assertEqual(run([["R", "C", "G12+G₁₂+G_12+G_{12}"]])["text"], "4*G12")
        self.assertIn("重复", run([["R1", "C", "G"], ["R_1", "C", "H"]], "R₁")["error"])

    def test_invalid_subscript(self):
        for token in ("G_{}", "G_{a+b}", "G_{12", "G_{1}2", "G_{__import__(x)}", "G_{1}/0"):
            with self.subTest(token=token):
                self.assertIn("error", run([["R", "C", token]]))

    def test_no_eval(self):
        for raw in ["a.b", "eval(2)", "G[0]", "1/0", "2^10000", "1e9999", ""]:
            with self.subTest(raw=raw):
                self.assertIn("error", run([["R", "C", raw]]))

    def test_exact_rational(self):
        self.assertEqual(run([["R", "C", "0.25*s^2"]])["text"], "s**2/4")

    def test_duplicate_edge(self):
        self.assertIn("重复", run([["R", "C", "G"], ["R", "C", "H"]])["error"])

    def test_singular(self):
        self.assertIn("Δ", run([["R", "C", "1"], ["C", "C", "1"]])["error"])

    def test_reverse_edge(self):
        result = run([["R", "C", "1"], ["C", "R", "-2"]])
        self.assertEqual(result["text"], "1/3")
        self.assertIn("跳过复核", result["entries"][0]["check"])


if __name__ == "__main__":
    unittest.main()
