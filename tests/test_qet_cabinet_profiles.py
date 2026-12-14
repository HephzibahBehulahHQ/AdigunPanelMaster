"""Check detailed cabinet profiles without promoting schematic units into mm."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('qet_profiles',ROOT/'scripts/compile_qet_cabinet_profiles.py')
compiler=importlib.util.module_from_spec(spec);spec.loader.exec_module(compiler)


class QetCabinetProfiles(unittest.TestCase):
    def test_matched_profiles_preserve_real_bounds_and_source(self):
        with tempfile.TemporaryDirectory() as output:
            report=compiler.compile_bank(output)
            self.assertEqual(len(report['accepted']),21)
            self.assertEqual(len(report['accepted'])+len(report['deferred']),75)
            self.assertEqual(len({p['id'] for p in report['accepted']}),21)
            for row in report['accepted']:
                profile=json.loads((Path(output)/row['file']).read_bytes())
                material=profile['adigun_detailed_source']['identity_material']
                dimensions=material['dimension_record']
                self.assertEqual((profile['width'],profile['height']),(dimensions['widthMm'],dimensions['heightMm']))
                self.assertEqual(material['qet_sha256'],row['source_sha256'])
                points=profile['skin']['points']
                self.assertGreaterEqual(len(points),20)
                self.assertTrue(all(abs(p['x'])<=profile['width']/2+.001 and abs(p['y'])<=profile['height']/2+.001 for p in points))
                for line in profile['skin']['LOD'][0]['lines']:
                    self.assertNotEqual(line['A'],line['B'])
                    self.assertTrue(0<=line['A']<len(points) and 0<=line['B']<len(points))
                for capability in ('verified_cutouts','verified_terminal_locations','electrical_execution'):
                    self.assertIs(profile['adigun_detailed_source'][capability],False)
            rejected={p['order_code'] for p in report['deferred']}
            self.assertIn('285-141',rejected,'A depth-axis drawing cannot silently become a front height')
