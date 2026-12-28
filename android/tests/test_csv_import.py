"""Exercise the same CSV parser used by the Android document picker."""
import base64
import csv
import json
import unittest

from test_bridge import ROOT, run
from bridge import import_csv


def parse(raw):
    return json.loads(import_csv(base64.b64encode(raw).decode('ascii')))


class CsvImportTests(unittest.TestCase):
    def test_all_repository_csvs(self):
        catalog = json.loads((ROOT / 'android/app/src/main/assets/examples.json').read_text())
        for path in (ROOT / 'mason/tikz').glob('*.csv'):
            with self.subTest(path=path.name):
                parsed = parse(path.read_bytes())
                self.assertNotIn('error', parsed)
                self.assertEqual(parsed['edges'], catalog[path.stem]['edges'])
                case = catalog[path.stem]
                self.assertEqual(run(parsed['edges'], case['src'], case['dst'])['text'],
                                 run(case['edges'], case['src'], case['dst'])['text'])

    def test_encodings_and_aliases(self):
        text = '增益,终点,说明,起点\r\n"G1/(s+1)",输出,"a,b",输入\r\n'
        for encoding in ('utf-8-sig', 'gb18030', 'utf-16'):
            with self.subTest(encoding=encoding):
                model = parse(text.encode(encoding))
                self.assertEqual(model['edges'], [['输入', '输出', 'G1/(s+1)']])
                self.assertEqual((model['src'], model['dst']), ('输入', '输出'))
        model = parse(b'from,to,weight\r\nR,C,2\r\n')
        self.assertEqual(run(model['edges'], model['src'], model['dst'])['text'], '2')

    def test_feedback_requires_output_choice(self):
        model = parse(b'start,end,gain\nR,x,1\nx,C,G\nC,x,-H\n')
        self.assertEqual(model['src'], 'R')
        self.assertEqual(model['dst'], '')
        self.assertEqual(run(model['edges'], 'R', 'C')['text'], 'G/(G*H + 1)')

    def test_order_and_mimo(self):
        model = parse(b'u,v,G\nR2,C2,G22\nR2,C1,G12\nR1,C2,G21\nR1,C1,G11\n')
        self.assertEqual((model['src'], model['dst']), ('R2,R1', 'C2,C1'))
        self.assertEqual([e['value'] for e in run(model['edges'], model['src'], model['dst'])['entries']],
                         ['G22','G21','G12','G11'])

    def test_parallel_rows(self):
        model = parse(b'start,end,gain\nR1,C,G1\nR_1,C,G2\n')
        self.assertEqual(model['edges'], [['R1', 'C', 'G1'], ['R_1', 'C', 'G2']])
        self.assertEqual((model['src'], model['dst']), ('R1', 'C'))
        self.assertEqual(run(model['edges'], model['src'], model['dst'])['text'], 'G1 + G2')

    def test_bad_rows_and_safety(self):
        cases = [b'', b'from,to\nR,C\n', b'start,end,gain,G\nR,C,1,2\n',
                 b'start,end,gain\nR,C,1,2\n', b'start,end,gain\nR,C,\n',
                 b'start,end,gain\nR,C,"unclosed\n', b'\0\0',
                 b'start,end,gain\nR,C,__import__(x)\n',
                 b'x' * (256 * 1024 + 1),
                 b'start,end,gain\n' + b''.join(f'R{i},C,1\n'.encode() for i in range(33))]
        for raw in cases:
            with self.subTest(raw=raw[:55]):
                self.assertIn('error', parse(raw))
