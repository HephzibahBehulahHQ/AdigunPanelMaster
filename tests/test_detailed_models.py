"""Actual source BRep/projection/mesh checks; CAD SDK is an offline optional gate."""
import gzip
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from scripts.compile_detailed_models import MANIFEST, compile_models, source_bytes
from scripts.detailed_model_policy import runtime_allowed
from unittest.mock import patch
import scripts.stage_detailed_models as staging

SDK_AVAILABLE = importlib.util.find_spec('cadquery') is not None


class DetailedSourceIntegrityTests(unittest.TestCase):
    def test_exact_pinned_source_assets_and_explicit_limits(self):
        manifest = json.loads(MANIFEST.read_text())
        self.assertEqual(len(manifest['parts']), 4)
        self.assertEqual(len({p['category'] for p in manifest['parts']}), 4)
        for part in manifest['parts']:
            if runtime_allowed(part):
                raw = source_bytes(MANIFEST, part)
                self.assertTrue(raw.startswith(b'ISO-10303-21;'))
            else:
                with self.assertRaisesRegex(ValueError, 'Quarantined'):
                    source_bytes(MANIFEST, part)
                self.assertFalse((MANIFEST.parent/'sources/freecad'/part['file']).exists())
            self.assertEqual(part['license'], 'CC-BY-3.0')
            self.assertFalse(part['capabilities']['manufacturer_exact_geometry'])
            self.assertFalse(part['capabilities']['native_placement_tested'])
            self.assertFalse(part['capabilities']['verified_cutouts'])
            self.assertFalse(part['capabilities']['verified_terminal_locations'])
            self.assertTrue(part['source_history_author'])
            self.assertEqual(runtime_allowed(part),part['id'] in {'EZ9F16110','DIN-rail'})
            if not runtime_allowed(part):self.assertIn('All rights reserved',part['license_review_note'])

    def test_quarantined_sources_cannot_be_staged(self):
        for source in ['IRM-60-ST','LAY37-emergency-button']:
            with tempfile.TemporaryDirectory() as directory:
                fake=Path(directory)/'generated';fake.mkdir()
                (fake/'detailed-models.json').write_text(json.dumps({'format':'adigun-detailed-catalogue-v1','parts':[{'source_id':source,'runtime_distribution':'allowed'}]}))
                with patch.object(staging,'GENERATED',fake):
                    with self.assertRaisesRegex(ValueError,'Quarantined'):
                        staging.stage_detailed_models(Path(directory)/'web',Path(directory)/'native')

    def test_staging_removes_only_stale_derived_detailed_files(self):
        with tempfile.TemporaryDirectory() as directory:
            web=Path(directory)/'web';native=Path(directory)/'native';web.mkdir();native.mkdir()
            stale_mesh=web/('APM_DETAIL_'+'0'*40+'.mesh.json');stale_part=native/('APM_DETAIL_'+'0'*40+'.mwc')
            stale_mesh.write_text('stale');stale_part.write_text('stale');(web/'keep.txt').write_text('keep')
            staging.stage_detailed_models(web,native)
            self.assertFalse(stale_mesh.exists());self.assertFalse(stale_part.exists());self.assertTrue((web/'keep.txt').exists())
            self.assertEqual(len(list(web.glob('APM_DETAIL_*.mesh.json'))),2)
            self.assertEqual(len(list(native.glob('APM_DETAIL_*.mwc'))),2)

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
            self.assertEqual({p['source_id'] for p in a['parts']},{'EZ9F16110','DIN-rail'})
            source_by_id={p['id']:p for p in manifest['parts']}
            for record in a['parts']:
                source=source_by_id[record['source_id']]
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
