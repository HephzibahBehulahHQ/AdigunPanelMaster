"""Admission metadata cannot silently enable production industrial geometry."""
import json,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import industrial_source_policy as policy
from stage_industrial_validation import stage

class AdmissionPolicyTests(unittest.TestCase):
    def test_exact_sources_remain_pending(self):
        for pin in policy.pinned_models():
            checked=policy.checked_candidate(pin)
            self.assertFalse(checked['assessment']['runtime_admitted'])
            self.assertFalse(checked['receipt']['runtime_admitted'])
    def test_forged_passes_do_not_admit(self):
        report=json.loads((policy.BASE/'runtime-assessment.json').read_text())
        report['models'][0]['runtime_admitted']=True
        for gate in report['models'][0]['gates'].values():
            gate.update(status='passed',github_run_id=1,source_commit='a'*40)
        original=Path.read_text
        def read(path,*a,**kw):
            return json.dumps(report) if path==policy.BASE/'runtime-assessment.json' else original(path,*a,**kw)
        with patch.object(Path,'read_text',read):
            with self.assertRaisesRegex(ValueError,'not been adopted'):
                policy.reviewed_assessment(policy.pinned_models()[0])
    def test_isolated_output_is_not_production_index(self):
        with tempfile.TemporaryDirectory(prefix='apm-industrial-validation-') as directory:
            out=Path(directory);manifest=stage(out)
            self.assertFalse(manifest['production_runtime_admitted'])
            self.assertEqual(len(manifest['models']),3)
            self.assertFalse((out/'native-index.json').exists())
            self.assertFalse((out/'detailed-models.json').exists())
            companion=json.loads((out/'adigun-model-sources.json').read_text())
            self.assertEqual(len(companion['models']),3)
            self.assertEqual(len(companion['bundles']),3)
            with self.assertRaisesRegex(ValueError,'empty isolated'):
                stage(out)

if __name__=='__main__':unittest.main()
