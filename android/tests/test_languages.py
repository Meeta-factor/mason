"""Language-independent model data and Japanese CSV compatibility."""
import base64
import json
import unittest

from test_bridge import run
from bridge import export_csv, import_csv, normalize_indices


class LanguageTests(unittest.TestCase):
    def test_kana_ports(self):
        self.assertEqual(normalize_indices('センサー_{1}'), 'センサー1')
        edges = [['センサー₁', 'でぐち', 'G'], ['入力', 'でぐち', 'H']]
        result = run(edges, '入力、センサー_1', 'でぐち')
        self.assertEqual(result['sources'], ['入力', 'センサー1'])
        self.assertEqual([e['value'] for e in result['entries']], ['H', 'G'])
        model = dict(src='入力,センサー_1', dst='でぐち', edges=edges)
        csv = json.loads(export_csv(json.dumps(model)))['csv']
        data = json.loads(import_csv(base64.b64encode(csv.encode())))
        self.assertEqual({k: data[k] for k in model}, model)

    def test_japanese_header(self):
        csv = '始点,終点,ゲイン\n入力,モーター,G1\n入力,モーター,G2\n'
        data = json.loads(import_csv(base64.b64encode(csv.encode())))
        self.assertEqual(data['edges'], [['入力', 'モーター', 'G1'], ['入力', 'モーター', 'G2']])
