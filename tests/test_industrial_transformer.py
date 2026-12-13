"""Named GPL transformer candidate: real body, no fabricated terminal solids."""
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'catalogue/industrial-candidates/ccm300'
spec=importlib.util.spec_from_file_location('industrial_ccm300',FOLDER/'generate_ccm300.py')
model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
SDK=importlib.util.find_spec('cadquery') is not None


class IndustrialSourceTests(unittest.TestCase):
    def test_exact_explicit_licensed_parameters_and_keepout(self):
        manifest,p=model.checked_inputs()
        self.assertEqual(manifest['source_license'],'GPL-3.0-or-later')
        self.assertEqual(manifest['source_copyright'],'Chris Palmer, 2018')
        self.assertFalse(manifest['runtime_admitted'])
        self.assertEqual(p['model'],'CCM300')
        self.assertEqual(p['nominal_total_height_mm'],120)
        self.assertEqual(p['lamination_height_mm'],106)
        self.assertEqual(p['nominal_terminal_keepout_height_mm'],14)
        self.assertEqual(p['mounting_clearance_diameter_mm'],5.3)

    def test_authored_parameter_cannot_silently_change_source_model(self):
        import shutil
        with tempfile.TemporaryDirectory() as directory:
            destination=Path(directory)/'model';shutil.copytree(FOLDER,destination,ignore=shutil.ignore_patterns('generated','__pycache__'))
            p=json.loads((destination/'parameters.json').read_text());p['core_width_mm']=121
            (destination/'parameters.json').write_text(json.dumps(p))
            with patch.object(model,'HERE',destination):
                with self.assertRaisesRegex(ValueError,'Parameter differs'):
                    model.checked_inputs()


@unittest.skipUnless(SDK,'Requires separately pinned offline CAD SDK')
class IndustrialBodyTests(unittest.TestCase):
    def test_actual_brep_projection_mesh_and_deterministic_source(self):
        with tempfile.TemporaryDirectory() as first,tempfile.TemporaryDirectory() as second:
            a=model.generate(first);b=model.generate(second)
            self.assertEqual(a,b)
            actual={p.name:p.read_bytes() for p in Path(first).iterdir()}
            self.assertEqual(actual,{p.name:p.read_bytes() for p in Path(second).iterdir()})
            self.assertEqual(actual,{p.name:p.read_bytes() for p in (FOLDER/'generated').iterdir()})
            self.assertEqual(a['body_bounds_native_mm'],[120,106,88])
            self.assertEqual(a['brep_solids'],1);self.assertTrue(a['brep_valid'])
            self.assertFalse(a['runtime_admitted'])
            self.assertFalse(a['capabilities']['complete_device_geometry'])
            self.assertFalse(a['capabilities']['electrical_execution'])
            self.assertGreater(a['native_points'],20);self.assertGreater(a['native_lines'],20)
            self.assertGreater(a['mesh_triangles'],500)
            native=json.loads(actual[a['native_catalog_id']+'.mwc'])
            mesh=json.loads(gzip.decompress(actual[a['native_catalog_id']+'.mesh.json.gz']))
            self.assertEqual(native['id'],mesh['native_catalog_id'])
            self.assertEqual(native['adigun_detailed_source']['license'],'GPL-3.0-or-later')
            self.assertAlmostEqual(native['width'],120,places=4);self.assertAlmostEqual(native['height'],106,places=4)
            self.assertNotIn('cutout',native)
            bundle=native['adigun_detailed_source']['corresponding_source_bundle']
            self.assertTrue(bundle['requires_project_export_companion'])
            self.assertEqual(hashlib.sha256(actual[bundle['file']]).hexdigest(),bundle['sha256'])
            self.assertEqual(bundle['sha256'],a['corresponding_source_sha256'])
            import zipfile,io
            with zipfile.ZipFile(io.BytesIO(actual[bundle['file']])) as archive:
                self.assertIn('catalogue/industrial-candidates/ccm300/generate_ccm300.py',archive.namelist())
                self.assertIn('scripts/LICENSE.Apache-2.0.txt',archive.namelist())
                self.assertIn(b'Apache License',archive.read('scripts/LICENSE.Apache-2.0.txt'))
                self.assertTrue(archive.read('scripts/compile_detailed_models.py').startswith(b'# SPDX-License-Identifier: Apache-2.0'))
                self.assertIn('catalogue/industrial-candidates/ccm300/upstream/COPYING',archive.namelist())
                self.assertTrue(all(not p.startswith('/') and '..' not in p.split('/') for p in archive.namelist()))
                # Corresponding source can rebuild independently of the working
                # repository's other code/data, using the declared offline SDK.
                import subprocess,sys
                with tempfile.TemporaryDirectory() as source_root:
                    archive.extractall(source_root)
                    rebuilt=Path(source_root)/'rebuilt'
                    generator=Path(source_root)/'catalogue/industrial-candidates/ccm300/generate_ccm300.py'
                    subprocess.run([sys.executable,str(generator),'--output',str(rebuilt)],check=True,stdout=subprocess.DEVNULL,timeout=90,cwd=source_root)
                    self.assertEqual(actual,{p.name:p.read_bytes() for p in rebuilt.iterdir()})
            self.assertAlmostEqual(mesh['bounds_mm']['max'][1],53,places=4)
            self.assertTrue(all(v[1]<=53.00001 for v in mesh['vertices']),'Keepout must not masquerade as invented terminal geometry')
            self.assertEqual(a['nominal_device_envelope_native_mm']['max'][1],67)
            self.assertEqual(len(a['terminal_keepout_boxes_native_mm']),2)
            for k in a['terminal_keepout_boxes_native_mm']:self.assertEqual(k['min'][1],53);self.assertEqual(k['max'][1],67)
            self.assertEqual(hashlib.sha256(gzip.decompress(actual['CCM300-mechanical-body.step.gz'])).hexdigest(),a['brep_sha256'])
            self.assertTrue(all(0<=i<len(mesh['vertices']) for tri in mesh['triangles'] for i in tri))


if __name__=='__main__':unittest.main()
