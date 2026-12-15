"""Mechanical source review, not native/runtime or electrical admission."""
import importlib.util
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import tempfile
import subprocess
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'catalogue/industrial-candidates/micro-rocker'
spec = importlib.util.spec_from_file_location('micro_rocker_candidate', SOURCE / 'build_geometry.py')
model = importlib.util.module_from_spec(spec)
spec.loader.exec_module(model)


class RockerMechanicalCandidate(unittest.TestCase):
    def test_source_flange_actuator_and_two_terminal_tuples_are_pinned(self):
        row = model.parameters()
        self.assertEqual(row[:13], ['micro_rocker', 'Rocker Switch 10x15', 8.8, 13.9,
                                  10.5, 15, 1.5, 8.2, 14, 9.3, 2, .8, 3])
        self.assertEqual(row[13], [[[7, 3.5, .8, 1.75, 6.8], 7.6, 0, 0, 0],
                                   [[7, 3.5, .8, 1.75, 6.8], 7.6, 0, 5.1, 0]])

    def test_modified_upstream_source_is_rejected(self):
        original = model.HERE
        try:
            with tempfile.TemporaryDirectory() as tmp:
                target = Path(tmp) / 'candidate'
                shutil.copytree(SOURCE, target)
                path = target / 'raw/spades.scad'
                path.write_bytes(path.read_bytes() + b'\n// altered\n')
                model.HERE = target
                with self.assertRaisesRegex(ValueError, 'Pinned rocker source changed'):
                    model.parameters()
        finally:
            model.HERE = original

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_actual_curved_actuator_and_perforated_terminals_have_source_dimensions(self):
        shape, report = model.build()
        self.assertTrue(shape.isValid())
        self.assertEqual(len(shape.Solids()), 4)
        for actual, wanted in zip(report['bounds_mm']['size'], [10.5, 15, 21.4]):
            self.assertAlmostEqual(actual, wanted, places=6)
        self.assertAlmostEqual(report['bounds_mm']['min'][2], -16.9, places=6)
        self.assertAlmostEqual(report['bounds_mm']['max'][2], 4.5, places=6)
        pins = sorted(shape.Solids(), key=lambda s: s.Volume())[:2]
        expected = (6.8 * .6 + 3.5 * 7 - (3.5 / 4) ** 2 / 2 - math.pi * (.875 ** 2)) * .8
        for pin in pins:
            self.assertAlmostEqual(pin.Volume(), expected, places=6)
            holes = [edge for edge in pin.Edges() if edge.geomType() == 'CIRCLE']
            self.assertEqual(len(holes), 2)
            for edge in holes:
                self.assertAlmostEqual(edge.radius(), .875, places=6)
        centres = sorted(pin.Center().y for pin in pins)
        self.assertAlmostEqual(centres[1] - centres[0], 5.1, places=6)
        self.assertIs(report['runtime_admitted'], False)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_step_roundtrip_retains_four_valid_source_solids_and_volume(self):
        import cadquery as cq
        shape, _ = model.build()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'switch.step'
            shape.exportStep(str(path), write_pcurves=False)
            restored = cq.importers.importStep(str(path)).val()
        self.assertTrue(restored.isValid())
        self.assertEqual(len(restored.Solids()), 4)
        self.assertAlmostEqual(restored.Volume(), shape.Volume(), places=5)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned source SDK required')
    def test_standalone_source_reproduces_all_generated_bytes(self):
        generated = SOURCE / 'generated'
        receipt = json.loads((generated / 'candidate.json').read_text())
        archive = generated / receipt['corresponding_source_file']
        self.assertEqual(hashlib.sha256(archive.read_bytes()).hexdigest(), receipt['corresponding_source_sha256'])
        with tempfile.TemporaryDirectory() as tmp:
            root, output = Path(tmp) / 'source', Path(tmp) / 'output'
            root.mkdir()
            with zipfile.ZipFile(archive) as bundle:
                self.assertFalse(any(n.startswith('/') or '..' in n.split('/') for n in bundle.namelist()))
                bundle.extractall(root)
            result = subprocess.run([sys.executable, str(root / 'catalogue/industrial-candidates/micro-rocker/generate_micro_rocker.py'), '--output', str(output)], cwd=root, env=os.environ.copy(), capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual({p.name for p in output.iterdir()}, {p.name for p in generated.iterdir()})
            for path in output.iterdir():
                self.assertEqual(path.read_bytes(), (generated / path.name).read_bytes(), path.name)
        audit = receipt['provenance']['source_pole_triangle_audit']
        self.assertEqual(audit['source_triangles'], audit['retained_triangles'] + audit['exact_repeated_coordinate_zero_area_triangles'])
        self.assertEqual(audit['nonzero_surface_area_removed_mm2'], 0)


if __name__ == '__main__':
    unittest.main()
