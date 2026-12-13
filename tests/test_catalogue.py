import hashlib
import json
from pathlib import Path
import unittest
from engines.catalogue import compile_terminal_catalogue

ROOT = Path(__file__).resolve().parents[1]


class SourceCatalogueTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = (ROOT/'catalogue/sources/wago-mapped-terminals.json').read_bytes()
        cls.rows = json.loads(cls.raw)
        cls.source = {'repository': 'HephzibahBehulahHQ/adigunEplanAI',
                      'commit': '9c285ef47a73afc70505aa1c5f508f542a0ca82d',
                      'path': 'packages/component-library/wago-mapped-terminal-batch.json',
                      'blob_sha1': 'f0cd6d9cba2eb039edeebf1acb29554027425a11',
                      'file_sha256': hashlib.sha256(cls.raw).hexdigest()}

    def test_exact_source_and_every_generated_native_bounds(self):
        blob = hashlib.sha1(b'blob '+str(len(self.raw)).encode()+b'\0'+self.raw).hexdigest()
        self.assertEqual(blob, self.source['blob_sha1'])
        files = compile_terminal_catalogue(self.rows, self.source)
        manifest = json.loads(files['catalogue.json'])
        self.assertEqual(len(manifest['parts']), 766)
        self.assertEqual(len(files), 768)
        index = json.loads(files['native-index.json'])['parts']
        for offset, part in enumerate(manifest['parts']):
            body = json.loads(files[part['file']])
            self.assertEqual(index[offset], {'id': body['id'], 'file': part['file'],
                'label': 'WAGO '+part['order_code'], 'width': body['width'], 'height': body['height']})
            self.assertEqual(hashlib.sha256(files[part['file']]).hexdigest(), part['sha256'])
            self.assertEqual(body['id'], part['native_catalog_id'])
            self.assertLessEqual(len(part['file']), 100)
            points = body['skin']['points']
            self.assertEqual(max(p['x'] for p in points)-min(p['x'] for p in points), part['width_mm'])
            self.assertEqual(max(p['y'] for p in points)-min(p['y'] for p in points), part['height_mm'])
            self.assertEqual(body['skin']['LOD'][0]['lines'], [{'A': i, 'B': (i+1) % 4} for i in range(4)])
            self.assertEqual(body['adigun_catalogue']['source_record'], part['source_record'])

    def test_source_revision_and_dimensions_version_native_identity(self):
        row = dict(self.rows[0]); first = compile_terminal_catalogue([row], self.source)
        self.assertEqual(first, compile_terminal_catalogue([row], self.source))
        row['widthMm'] += .1
        changed = compile_terminal_catalogue([row], self.source)
        self.assertNotEqual(set(first), set(changed))
        revision = {**self.source, 'commit': 'f'*40}
        self.assertNotEqual(set(first), set(compile_terminal_catalogue([self.rows[0]], revision)))
        self.assertEqual(json.loads(self.raw)[0], self.rows[0])

    def test_reject_invalid_geometry_duplicates_and_unattributed_source(self):
        for bad in (True, '4', 0, -1, float('nan'), float('inf')):
            with self.assertRaises(ValueError):
                compile_terminal_catalogue([{**self.rows[0], 'widthMm': bad}], self.source)
        with self.assertRaises(ValueError):
            compile_terminal_catalogue([self.rows[0], self.rows[0]], self.source)
        with self.assertRaises(ValueError):
            compile_terminal_catalogue([self.rows[0]], {})
        with self.assertRaises(ValueError):
            compile_terminal_catalogue([{**self.rows[0], 'unknown_rating': 99}], self.source)
