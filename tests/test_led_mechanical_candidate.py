"""Mechanical source audit only: does not admit a runtime or electrical model."""
import importlib.util
import json
import hashlib
import os
import subprocess
import sys
import zipfile
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'catalogue/industrial-candidates/led-indicator'
spec = importlib.util.spec_from_file_location('led_mechanical_candidate', SOURCE / 'build_geometry.py')
model = importlib.util.module_from_spec(spec)
spec.loader.exec_module(model)


class LEDMechanicalCandidate(unittest.TestCase):
    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_round_source_families_retain_flange_flat_and_full_leads(self):
        for family in ['LED3mm', 'LED5mm', 'LED8mm', 'LED10mm']:
            with self.subTest(family=family):
                shape, review = model.build(family)
                _, diameter, rim_d, _, height, pitch, thickness = model.parameters(family)
                self.assertTrue(shape.isValid())
                self.assertEqual(len(shape.Solids()), 3)
                self.assertAlmostEqual(review['bounds_mm']['max'][0], diameter / 2 + 1 / 128, places=6)
                self.assertAlmostEqual(review['bounds_mm']['size'][1], rim_d, places=6)
                self.assertAlmostEqual(review['bounds_mm']['min'][2], -5, places=6)
                self.assertAlmostEqual(review['bounds_mm']['max'][2], height, places=6)
                leads = sorted(shape.Solids(), key=lambda s: s.Volume())[:2]
                centres = sorted(s.Center().x for s in leads)
                self.assertAlmostEqual(centres[1] - centres[0], pitch, places=6)
                for lead in leads:
                    self.assertAlmostEqual(lead.Volume(), thickness * thickness * 5, places=6)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_geometry_roundtrips_with_separate_leads(self):
        import cadquery as cq
        shape, review = model.build()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'candidate.step'
            shape.exportStep(str(path), write_pcurves=False)
            restored = cq.importers.importStep(str(path)).val()
        self.assertTrue(restored.isValid())
        self.assertEqual(len(restored.Solids()), 3)
        self.assertAlmostEqual(restored.Volume(), shape.Volume(), places=5)
        self.assertAlmostEqual(restored.BoundingBox().zlen, review['bounds_mm']['size'][2], places=6)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_lead_parameter_changes_only_full_lead_extent(self):
        short, _ = model.build(lead_mm=2)
        long, _ = model.build(lead_mm=8)
        self.assertAlmostEqual(long.BoundingBox().zmin - short.BoundingBox().zmin, -6, places=6)
        self.assertAlmostEqual(long.BoundingBox().zmax, short.BoundingBox().zmax, places=6)
        self.assertAlmostEqual(long.Volume() - short.Volume(), 2 * .4 * .4 * 6, places=6)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_unsupported_geometry_and_invalid_lead_choices_reject(self):
        for lead in [True, float('nan'), float('inf'), -.1, 0, 51, '5']:
            with self.subTest(lead=lead), self.assertRaises(ValueError):
                model.build(lead_mm=lead)
        for options in [{'family': 'LED5x2mm'}, {'right_angle': True}, {'solder': True}]:
            with self.subTest(options=options), self.assertRaises(ValueError):
                model.build(**options)

    def test_pinned_source_tampering_rejects(self):
        original = model.HERE
        with tempfile.TemporaryDirectory() as tmp:
            copied = Path(tmp)
            for path in SOURCE.rglob('*'):
                if path.is_file():
                    target = copied / path.relative_to(SOURCE)
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(path.read_bytes())
            (copied / 'raw/leds.scad').write_text('LED5mm = ["LED5mm", 50, 59, 11, 90, 25.4, 4];')
            try:
                model.HERE = copied
                with self.assertRaisesRegex(ValueError, 'Pinned LED source changed'):
                    model.parameters()
            finally:
                model.HERE = original

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_standalone_corresponding_source_rebuilds_every_generated_byte(self):
        generated = SOURCE / 'generated'
        receipt = json.loads((generated / 'candidate.json').read_text())
        archive = generated / receipt['corresponding_source_file']
        self.assertEqual(hashlib.sha256(archive.read_bytes()).hexdigest(), receipt['corresponding_source_sha256'])
        with tempfile.TemporaryDirectory() as tmp:
            root, output = Path(tmp) / 'source', Path(tmp) / 'output'
            root.mkdir()
            with zipfile.ZipFile(archive) as source:
                self.assertFalse(any(n.startswith('/') or '..' in n.split('/') for n in source.namelist()))
                source.extractall(root)
            result = subprocess.run([sys.executable, str(root / 'catalogue/industrial-candidates/led-indicator/generate_led_indicator.py'), '--output', str(output)], cwd=root, env=os.environ.copy(), capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual({p.name for p in output.iterdir()}, {p.name for p in generated.iterdir()})
            for path in output.iterdir():
                self.assertEqual(path.read_bytes(), (generated / path.name).read_bytes(), path.name)
        audit = receipt['provenance']['source_pole_triangle_audit']
        self.assertEqual(audit['source_triangles'], audit['retained_triangles'] + audit['exact_repeated_coordinate_zero_area_triangles'])
        self.assertEqual(audit['nonzero_surface_area_removed_mm2'], 0)

    def test_candidate_remains_outside_runtime_admission(self):
        manifest = json.loads((SOURCE / 'source-manifest.json').read_text())
        self.assertIs(manifest['runtime_admitted'], False)
        self.assertEqual(manifest['license'], 'GPL-3.0-or-later')
        self.assertEqual(len(manifest['files']), 5)


if __name__ == '__main__':
    unittest.main()
