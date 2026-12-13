"""Exact licensed PZEM-021 body conversion: no terminal or cutout inventions."""
import gzip,hashlib,importlib.util,json,tempfile,unittest,zipfile,io,subprocess,sys,os
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'catalogue/industrial-candidates/pzem021'
spec=importlib.util.spec_from_file_location('pzem021',FOLDER/'generate_pzem021.py');model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
class MeterTests(unittest.TestCase):
    def test_source_and_dimension_identity(self):
        m,p=model.checked_inputs();self.assertEqual(m['source_license'],'GPL-3.0-or-later');self.assertFalse(m['runtime_admitted']);self.assertEqual(p['body_mm'],[84.6,44.7,24.4]);self.assertEqual(p['epsilon_mm'],1/128)
    @unittest.skipUnless(importlib.util.find_spec('cadquery'),'Pinned offline CAD SDK required')
    def test_real_body_bezel_tabs_and_deterministic_conversion(self):
        _,p=model.checked_inputs();body=model.build(p)
        self.assertTrue(body.isValid());self.assertEqual(len(body.Solids()),3)
        # Source tabs remain separate solids; do not bridge the authored gaps.
        self.assertTrue(body.isInside((0,0,-10),1e-6));self.assertTrue(body.isInside((40,0,1),1e-6));self.assertFalse(body.isInside((0,0,1),1e-6));self.assertFalse(body.isInside((50,0,0),1e-6))
        with tempfile.TemporaryDirectory() as a,tempfile.TemporaryDirectory() as b:
            one=model.generate(a);two=model.generate(b);self.assertEqual(one,two)
            files={f.name:f.read_bytes() for f in Path(a).iterdir()};self.assertEqual(files,{f.name:f.read_bytes() for f in Path(b).iterdir()});self.assertEqual(files,{f.name:f.read_bytes() for f in (FOLDER/'generated').iterdir()})
            self.assertEqual(one['body_bounds_native_mm'],[89.6,49.6,24.4]);self.assertEqual(one['brep_solids'],3);self.assertFalse(one['runtime_admitted']);self.assertFalse(one['capabilities']['verified_cutouts']);self.assertFalse(one['capabilities']['verified_terminal_locations'])
            self.assertGreater(one['native_lines'],20);self.assertGreater(one['mesh_triangles'],100)
            native=json.loads(files[one['native_catalog_id']+'.mwc']);mesh=json.loads(gzip.decompress(files[one['native_catalog_id']+'.mesh.json.gz']))
            self.assertEqual(mesh['native_catalog_id'],native['id']);
            for actual,wanted in zip(mesh['bounds_mm']['max'],[44.8,24.8,24.4]):self.assertAlmostEqual(actual,wanted,places=5)
            bundle=files[one['corresponding_source_file']];self.assertEqual(hashlib.sha256(bundle).hexdigest(),one['corresponding_source_sha256'])
            # Rebuild from the exported corresponding source alone, not this tree.
            with tempfile.TemporaryDirectory() as fresh:
                with zipfile.ZipFile(io.BytesIO(bundle)) as z:
                    self.assertIn('scripts/LICENSE.Apache-2.0.txt',z.namelist());self.assertIn(b'Apache License',z.read('scripts/LICENSE.Apache-2.0.txt'));self.assertTrue(z.read('scripts/compile_detailed_models.py').startswith(b'# SPDX-License-Identifier: Apache-2.0'));z.extractall(fresh)
                entry=Path(fresh)/FOLDER.relative_to(ROOT)/'generate_pzem021.py';fresh_out=Path(fresh)/'result'
                subprocess.run([sys.executable,str(entry),'--output',str(fresh_out)],cwd=fresh,check=True,stdout=subprocess.DEVNULL)
                self.assertEqual(files,{f.name:f.read_bytes() for f in fresh_out.iterdir()})
if __name__=='__main__':unittest.main()
