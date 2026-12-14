"""Review mechanical geometry separately from runtime/electrical admission."""
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import unittest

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


if __name__ == '__main__':
    unittest.main()
