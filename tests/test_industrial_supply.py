"""Real named source housing; never mislabel omitted terminals as complete PSU."""
import gzip,hashlib,importlib.util,json,tempfile,unittest,zipfile,io,subprocess,sys,os
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];FOLDER=ROOT/'catalogue/industrial-candidates/lrs15024'
spec=importlib.util.spec_from_file_location('lrs15024',FOLDER/'generate_lrs15024.py');model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
class SupplyTests(unittest.TestCase):
    def test_original_source_and_primary_dimension_reference(self):
        m,p=model.checked_inputs();self.assertEqual(m['source_license'],'GPL-3.0-or-later');self.assertFalse(m['runtime_admitted']);self.assertEqual(p['source_definition'][2:5],[159,97,30]);self.assertEqual(p['tap_pilot_radius_mm'],1.25)
        ref=json.loads((FOLDER/'official-dimension-reference.json').read_text());self.assertEqual(ref['dimensions_mm'],[159,97,30]);self.assertEqual(ref['mechanical_page'],4);self.assertFalse(ref['drawing_artwork_redistribution_claimed'])
    @unittest.skipUnless(importlib.util.find_spec('cadquery'),'Pinned offline CAD SDK required')
    def test_actual_perforated_housing_and_exact_source_rebuild(self):
        with tempfile.TemporaryDirectory() as a,tempfile.TemporaryDirectory() as b:
            one=model.generate(a);_,parameters=model.checked_inputs();second_body,_=model.build(parameters);self.assertEqual(hashlib.sha256(model.stable_step(second_body)).hexdigest(),one['brep_sha256'])
            files={f.name:f.read_bytes() for f in Path(a).iterdir()};self.assertEqual(files,{f.name:f.read_bytes() for f in (FOLDER/'generated').iterdir()})
            self.assertEqual(one['body_bounds_native_mm'],[159,97,30]);self.assertEqual(one['brep_solids'],6);self.assertTrue(one['brep_valid']);self.assertEqual(one['source_grill_holes'],495);self.assertFalse(one['runtime_admitted']);self.assertFalse(one['capabilities']['complete_device_geometry']);self.assertFalse(one['capabilities']['verified_terminal_locations']);self.assertIn('HOUSING ONLY',one['limitations']);self.assertIn('NOT DIN',one['limitations']);self.assertGreater(one['native_lines'],500);self.assertGreater(one['mesh_triangles'],5000)
            import cadquery as cq
            step=Path(a)/'readback.step';step.write_bytes(gzip.decompress(files['LRS15024-mechanical-body.step.gz']));physical=cq.importers.importStep(str(step)).val()
            # First top-face source perforation is truly absent material;
            # the adjacent authored web remains physical, not a drawn circle.
            gx=-131.5/2+.5*131.5/22+3.25;gy=-91/2+.5*91/18+3
            self.assertFalse(physical.isInside((gx,gy,29.75),1e-6));self.assertTrue(physical.isInside((gx,gy+2.5,29.75),1e-6));step.unlink()
            native=json.loads(files[one['native_catalog_id']+'.mwc']);mesh=json.loads(gzip.decompress(files[one['native_catalog_id']+'.mesh.json.gz']));self.assertEqual(native['id'],mesh['native_catalog_id'])
            for actual,wanted in zip(mesh['bounds_mm']['max'],[79.5,48.5,30]):self.assertAlmostEqual(actual,wanted,places=5)
            bundle=files[one['corresponding_source_file']];self.assertEqual(hashlib.sha256(bundle).hexdigest(),one['corresponding_source_sha256'])
            with tempfile.TemporaryDirectory() as fresh:
                with zipfile.ZipFile(io.BytesIO(bundle)) as z:
                    self.assertIn('scripts/LICENSE.Apache-2.0.txt',z.namelist());self.assertIn(b'Apache License',z.read('scripts/LICENSE.Apache-2.0.txt'));self.assertTrue(z.read('scripts/compile_detailed_models.py').startswith(b'# SPDX-License-Identifier: Apache-2.0'));z.extractall(fresh)
                entry=Path(fresh)/FOLDER.relative_to(ROOT)/'generate_lrs15024.py';out=Path(fresh)/'result'
                subprocess.run([sys.executable,str(entry),'--output',str(out)],cwd=fresh,check=True,stdout=subprocess.DEVNULL)
                self.assertEqual(files,{f.name:f.read_bytes() for f in out.iterdir()})
if __name__=='__main__':unittest.main()
