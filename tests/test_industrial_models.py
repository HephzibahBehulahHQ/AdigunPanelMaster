"""Pinned mechanical assets/source staging; real native browser checks are separate."""
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest.mock import patch

from scripts import stage_industrial_models as industrial
from scripts.stage_detailed_models import stage_detailed_models

class IndustrialSourceTests(unittest.TestCase):
    def test_complete_source_bank_appends_without_replacing_existing_models(self):
        with tempfile.TemporaryDirectory() as tmp:
            web,preload=Path(tmp)/'web',Path(tmp)/'native'
            stage_detailed_models(web,preload)
            originals={p.name:p.read_bytes() for p in preload.glob('*.mwc')}
            bank=industrial.stage_industrial_models(web,preload)
            self.assertEqual(len(bank['models']),2)
            self.assertEqual(len(json.loads((web/'detailed-models.json').read_text())['parts']),4)
            self.assertEqual(len(json.loads((preload/'native-index.json').read_text())['parts']),4)
            self.assertLess(sum(m['source_bytes'] for m in bank['models']),industrial.MAX_SOURCE)
            for name,data in originals.items():self.assertEqual((preload/name).read_bytes(),data)
            for model in bank['models']:
                row=model['descriptor'];self.assertEqual(industrial.sha((preload/(row['catalog_id']+'.mwc')).read_bytes()),row['native_sha256'])
                self.assertEqual(industrial.sha((web/'model-sources'/model['source_file']).read_bytes()),row['bundle_sha256'])
                self.assertEqual((preload/'model-sources'/model['source_file']).read_bytes(),(web/'model-sources'/model['source_file']).read_bytes(),'Source bytes also preload with the native engine for network-free preservation')
                self.assertEqual(industrial.sha(model['notice_text'].encode()),row['notice_sha256'])
            before={p.name:p.read_bytes() for p in (web/'model-sources').iterdir()}
            with self.assertRaisesRegex(ValueError,'Duplicate'):industrial.stage_industrial_models(web,preload)
            self.assertEqual({p.name:p.read_bytes() for p in (web/'model-sources').iterdir()},before,'Rejected duplicate staging retains existing source downloads')

    def test_unreviewed_body_and_modified_source_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'collection';shutil.copytree(industrial.COLLECTION,root)
            review=root/'runtime-review.json'
            with patch.object(industrial,'COLLECTION',root),patch.object(industrial,'REVIEW',review):
                value=json.loads(review.read_text());value['models'].append(dict(value['models'][0],folder='lrs15024'))
                review.write_text(json.dumps(value))
                with self.assertRaisesRegex(ValueError,'two explicitly'):industrial.reviewed_models()
                shutil.copy2(industrial.ROOT/'catalogue/industrial-candidates/runtime-review.json',review)
                first=json.loads(review.read_text())['models'][0];path=root/first['folder']/'generated'/(first['native_catalog_id']+'.mwc')
                path.write_bytes(path.read_bytes()+b' ')
                with self.assertRaisesRegex(ValueError,'asset changed'):industrial.reviewed_models()

    @unittest.skipUnless(importlib.util.find_spec('cadquery'),'Pinned source SDK is required in source-geometry CI')
    def test_current_generators_reproduce_every_checked_derived_byte(self):
        for slug in ['ccm300','pzem021']:
            folder=industrial.COLLECTION/slug
            module_name='generate_'+slug
            spec=importlib.util.spec_from_file_location(module_name,folder/(module_name+'.py'))
            module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
            with tempfile.TemporaryDirectory() as tmp:
                generated=Path(tmp);receipt=module.generate(generated)
                expected=json.loads((folder/'generated/candidate.json').read_text())
                self.assertEqual(json.loads(json.dumps(receipt)),expected)
                self.assertFalse(receipt['runtime_admitted'],'Source-generation snapshot must not invent native/hardware acceptance')
                for path in generated.iterdir():self.assertEqual(path.read_bytes(),(folder/'generated'/path.name).read_bytes(),path.name)

if __name__=='__main__':unittest.main()
