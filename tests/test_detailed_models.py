"""Actual source BRep/projection/mesh checks; CAD SDK is an offline optional gate."""
import gzip
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from scripts.compile_detailed_models import MANIFEST, compile_models, source_bytes

SDK_AVAILABLE = importlib.util.find_spec('cadquery') is not None


class DetailedSourceIntegrityTests(unittest.TestCase):
    def test_exact_pinned_source_assets_and_explicit_limits(self):
        manifest = json.loads(MANIFEST.read_text())
        self.assertEqual(len(manifest['parts']), 4)
        self.assertEqual(len({p['category'] for p in manifest['parts']}), 4)
        for part in manifest['parts']:
            raw = source_bytes(MANIFEST, part)
            self.assertTrue(raw.startswith(b'ISO-10303-21;'))
            self.assertEqual(part['license'], 'CC-BY-3.0')
            self.assertFalse(part['capabilities']['manufacturer_exact_geometry'])
            self.assertFalse(part['capabilities']['native_placement_tested'])
            self.assertFalse(part['capabilities']['verified_cutouts'])
            self.assertFalse(part['capabilities']['verified_terminal_locations'])
            self.assertTrue(part['source_history_author'])

    def test_changed_source_fingerprint_is_rejected(self):
        manifest = json.loads(MANIFEST.read_text())
        part = dict(manifest['parts'][0])
        part['source_sha256'] = '0'*64
        with self.assertRaisesRegex(ValueError, 'fingerprint'):
            source_bytes(MANIFEST, part)


@unittest.skipUnless(SDK_AVAILABLE, 'Install the separate pinned offline CAD converter requirements')
class DetailedConversionTests(unittest.TestCase):
    def test_actual_detailed_fronts_and_3d_meshes_are_repeatable(self):
        with tempfile.TemporaryDirectory() as first, tempfile.TemporaryDirectory() as second:
            a = compile_models(first)
            b = compile_models(second)
            self.assertEqual(a, b)
            checked = MANIFEST.parent/'generated'
            self.assertTrue(checked.is_dir(), 'Checked generated bank is required')
            self.assertEqual({p.name:p.read_bytes() for p in Path(first).iterdir()}, {p.name:p.read_bytes() for p in checked.iterdir()})
            first, second = Path(first), Path(second)
            self.assertEqual({p.name:p.read_bytes() for p in first.iterdir()}, {p.name:p.read_bytes() for p in second.iterdir()})
            manifest = json.loads(MANIFEST.read_text())
            for record, source in zip(a['parts'], manifest['parts']):
                native = json.loads((first/record['native_file']).read_text())
                mesh = json.loads(gzip.decompress((first/record['mesh_source_file']).read_bytes()))
                self.assertGreater(record['native_points'], 20, 'Detailed assets must not collapse to four-point boxes')
                self.assertGreater(record['native_lines'], 20)
                self.assertGreater(record['mesh_triangles'], 100)
                self.assertAlmostEqual(native['width'], source['reviewed_model_bounds_mm'][0], places=4)
                self.assertAlmostEqual(native['height'], source['reviewed_model_bounds_mm'][1], places=4)
                self.assertEqual(mesh['units'], 'mm')
                self.assertEqual(mesh['bounds_mm']['min'][2], 0)
                self.assertEqual(mesh['provenance']['source_to_native_translation_mm'], native['adigun_detailed_source']['source_to_native_translation_mm'])
                for axis, key in [(0, 'x'), (1, 'y')]:
                    native_values = [p[key] for p in native['skin']['points']]
                    self.assertLessEqual(abs(min(native_values)-min(v[axis] for v in mesh['vertices'])), .11)
                    self.assertLessEqual(abs(max(native_values)-max(v[axis] for v in mesh['vertices'])), .11)
                self.assertEqual(mesh['native_catalog_id'], native['id'])
                self.assertEqual(mesh['provenance']['source_sha256'], source['source_sha256'])
                self.assertTrue(all(0 <= i < len(mesh['vertices']) for tri in mesh['triangles'] for i in tri))
                for axis in range(3):
                    values = [v[axis] for v in mesh['vertices']]
                    self.assertLessEqual(abs(min(values)-mesh['bounds_mm']['min'][axis]), .11)
                    self.assertLessEqual(abs(max(values)-mesh['bounds_mm']['max'][axis]), .11)
                self.assertNotIn('cutout', native, 'No estimated physical cutout may become a native cutout')
                for lod in native['skin']['LOD']:
                    self.assertTrue(all(0 <= line[k] < len(native['skin']['points']) for line in lod['lines'] for k in ['A','B']))
                self.assertIn('CC-BY-3.0', (first/'CC-BY-3.0.txt').read_text())


if __name__ == '__main__':
    unittest.main()
