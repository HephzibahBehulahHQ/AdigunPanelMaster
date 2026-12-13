"""Source licensing versions must preserve the independently recorded geometry."""
from pathlib import Path
import gzip,hashlib,json,unittest,zipfile
ROOT=Path(__file__).resolve().parents[1]
class IndustrialLicenseMigrationTests(unittest.TestCase):
    def test_versioned_identity_changes_only_source_licensing_not_physical_geometry(self):
        migration=json.loads((ROOT/'docs/industrial-sources/SUPPORT_CODE_LICENSE_MIGRATION.json').read_text())
        for name,row in migration['models'].items():
            with self.subTest(model=name):
                folder=ROOT/'catalogue/industrial-candidates'/name/'generated';receipt=json.loads((folder/'candidate.json').read_text());identity=receipt['native_catalog_id']
                self.assertEqual(identity,row['new_id']);self.assertNotEqual(identity,row['old_id']);self.assertFalse(receipt['runtime_admitted'])
                native=json.loads((folder/(identity+'.mwc')).read_text());mesh=json.loads(gzip.decompress((folder/(identity+'.mesh.json.gz')).read_bytes()))
                geometry={'width':native['width'],'height':native['height'],'skin':native['skin'],'vertices':mesh['vertices'],'triangles':mesh['triangles']}
                self.assertEqual(hashlib.sha256(json.dumps(geometry,sort_keys=True,separators=(',',':')).encode()).hexdigest(),row['geometry_sha256'])
                bundle=folder/receipt['corresponding_source_file'];self.assertEqual(hashlib.sha256(bundle.read_bytes()).hexdigest(),row['new_bundle_sha256'])
                with zipfile.ZipFile(bundle) as archive:
                    self.assertIn(b'Apache License',archive.read('scripts/LICENSE.Apache-2.0.txt'))
                    for support in ['compile_detailed_models.py','detailed_model_policy.py']:self.assertTrue(archive.read('scripts/'+support).startswith(b'# SPDX-License-Identifier: Apache-2.0'))
                    prefix='catalogue/industrial-candidates/'+name+'/'
                    self.assertIn(b'GPL-3.0-or-later',archive.read(prefix+'generate_'+name+'.py'))
                    self.assertIn(b'GNU GENERAL PUBLIC LICENSE',archive.read(prefix+'upstream/COPYING'))
if __name__=='__main__':unittest.main()
