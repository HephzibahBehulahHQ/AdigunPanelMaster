"""Review mechanical geometry separately from runtime/electrical admission."""
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
import subprocess
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'catalogue/industrial-candidates/pcb-relay'
spec = importlib.util.spec_from_file_location('pcb_relay_candidate', SOURCE / 'build_geometry.py')
model = importlib.util.module_from_spec(spec)
spec.loader.exec_module(model)


class PCBRelayCandidate(unittest.TestCase):
    def test_source_dimensions_and_five_pins_are_pinned_without_runtime_admission(self):
        params = model.checked_parameters()
        self.assertEqual([params[k] for k in ['L', 'W', 'H', 'pinpadh']], [19.6, 15.4, 15.5, 3.5])
        self.assertEqual(params['rim'], [.5, .5, .38])
        self.assertEqual(params['pin'], [[0, 0, 'rect', .3, 1], [2, 6, 'rect', .5, .5],
                                        [14.2, 6, 'rect', 1, .3], [14.2, -6, 'rect', 1, .3],
                                        [2, -6, 'rect', .5, .5]])
        self.assertIs(json.loads((SOURCE / 'source-manifest.json').read_text())['runtime_admitted'], False)

    def test_modified_upstream_source_is_rejected(self):
        original = model.HERE
        try:
            with tempfile.TemporaryDirectory() as tmp:
                target = Path(tmp) / 'candidate'
                shutil.copytree(SOURCE, target)
                path = target / 'upstream/relay_tht.py'
                path.write_bytes(path.read_bytes() + b'\n# altered\n')
                model.HERE = target
                with self.assertRaisesRegex(ValueError, 'Pinned relay source changed'):
                    model.checked_parameters()
        finally:
            model.HERE = original

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned geometry SDK required')
    def test_display_filter_removes_only_exact_coordinate_duplicates(self):
        import cadquery as cq
        display_spec = importlib.util.spec_from_file_location('relay_display', SOURCE / 'convert_display.py')
        display = importlib.util.module_from_spec(display_spec)
        display_spec.loader.exec_module(display)
        points = [cq.Vector(0, 0, 0), cq.Vector(1, 0, 0), cq.Vector(1, 0, 0),
                  cq.Vector(0, 1, 0), cq.Vector(0, 1e-9, 0)]
        original = [(0, 1, 2), (0, 1, 3), (0, 1, 4)]
        kept, audit = display.source_triangles(points, original)
        self.assertEqual(kept, original[1:])
        self.assertEqual(audit['exact_repeated_coordinate_zero_area_triangles'], 1)
        # A distinct nonzero triangle may not be silently collapsed by rounding.
        with self.assertRaisesRegex(ValueError, 'Rounded source triangle degenerates'):
            display.weld([[0, 0, 0], [1, 0, 0], [0, 0, 0]], [(0, 1, 2)])

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned geometry SDK required')
    def test_actual_housing_and_five_separate_pins_have_source_extents(self):
        shape, report = model.build()
        self.assertTrue(shape.isValid())
        self.assertEqual(len(shape.Solids()), 6)
        self.assertEqual(report['pin_solids'], 5)
        for actual, expected in zip(report['bounds_mm']['size'], [19.6, 15.4, 19]):
            self.assertAlmostEqual(actual, expected, places=6)
        self.assertAlmostEqual(report['bounds_mm']['min'][2], -3.4, places=6)
        self.assertAlmostEqual(report['bounds_mm']['max'][2], 15.6, places=6)
        pins = sorted(shape.Solids(), key=lambda solid: solid.Volume())[:5]
        actual = sorted((round(pin.Center().x, 6), round(pin.Center().y, 6)) for pin in pins)
        self.assertEqual(actual, [(0, 0), (2, -6), (2, 6), (14.2, -6), (14.2, 6)])
        self.assertIs(report['runtime_admitted'], False)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned geometry SDK required')
    def test_step_roundtrip_retains_six_valid_solids_and_volume(self):
        import cadquery as cq
        shape, _ = model.build()
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'relay.step'
            shape.exportStep(str(path), write_pcurves=False)
            restored = cq.importers.importStep(str(path)).val()
        self.assertTrue(restored.isValid())
        self.assertEqual(len(restored.Solids()), 6)
        self.assertAlmostEqual(restored.Volume(), shape.Volume(), places=5)

    @unittest.skipUnless(importlib.util.find_spec('cadquery'), 'Pinned geometry SDK required')
    def test_complete_corresponding_source_reproduces_every_generated_byte(self):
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
            result = subprocess.run([sys.executable, str(root / 'catalogue/industrial-candidates/pcb-relay/generate_pcb_relay.py'), '--output', str(output)], cwd=root, env=os.environ.copy(), capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual({p.name for p in output.iterdir()}, {p.name for p in generated.iterdir()})
            for path in output.iterdir():
                self.assertEqual(path.read_bytes(), (generated / path.name).read_bytes(), path.name)
        audit = receipt['provenance']['source_pole_triangle_audit']
        self.assertEqual(audit['source_triangles'], audit['retained_triangles'] + audit['exact_repeated_coordinate_zero_area_triangles'])
        self.assertEqual(audit['nonzero_surface_area_removed_mm2'], 0)


if __name__ == '__main__':
    unittest.main()
