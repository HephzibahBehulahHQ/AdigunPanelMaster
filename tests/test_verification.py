import hashlib
import json
import subprocess
import unittest
import rfc8785
from engines.drainage import reference_graph
from engines.verification import VerificationScenario, verify_design
from engines.editing import ContactEdit, ContactEditor, design_digest
from schemas.electrical import make_electrical_design
from schemas.graph import Citation, DesignGraph


class ScopedVerificationTests(unittest.TestCase):
    def test_computed_failure_fix_undo_source_fingerprints_and_integrity(self):
        design=make_electrical_design(reference_graph('NO'))
        before=design.model_dump_json()
        bad=verify_design(design,expected_design_sha256=design_digest(design))
        self.assertFalse(bad['result']['passed'])
        self.assertEqual(len(bad['result']['trace']),121)
        self.assertEqual(bad['design_sha256'],design_digest(design))
        self.assertEqual(bad['graph_sha256'],design.bindings.graph_sha256)
        payload={k:v for k,v in bad.items() if k!='receipt_sha256'}
        self.assertEqual(bad['receipt_sha256'],hashlib.sha256(rfc8785.dumps(payload)).hexdigest())
        editor=ContactEditor(design)
        change=ContactEdit(wire_id='W_X04',expected_contact='NO',contact='NC',citation=Citation(
            document='Explicit reviewed reference requirement',clause='REQ-14',locator='NC correction in the educational control model'))
        approved=editor.approve(editor.preview(change,design_digest(design)).proposal_sha256)
        good=verify_design(approved)
        self.assertTrue(good['result']['passed'])
        self.assertNotEqual(bad['design_sha256'],good['design_sha256'])
        self.assertNotEqual(bad['result']['trace'],good['result']['trace'])
        restored=editor.undo(design_digest(approved))
        self.assertFalse(verify_design(restored)['result']['passed'])
        self.assertEqual(design.model_dump_json(),before)
        with self.assertRaises(ValueError):verify_design(approved,expected_design_sha256=design_digest(design))

    def test_bounded_clock_and_out_of_scope_models_do_not_get_green_results(self):
        for data in ({'step_s':0},{'step_s':0.0000001},{'step_s':0.123456789},
                     {'duration_s':12,'step_s':0.000001},{'step_s':True},{'duration_s':float('inf')},
                     {'inflow_per_s':2},{'unknown':1}):
            with self.assertRaises(ValueError):VerificationScenario.model_validate(data)
        for mutate in [lambda g:g['components'].append({**g['components'][0],'id':'EXTRA'}),
                       lambda g:g['components'][2].update(kind='terminal'),
                       lambda g:g['plc_tags'][0].update(expected_contact='NO'),
                       lambda g:g['plc_tags'][0].update(address='Other'),
                       lambda g:g['wires'][0]['source'].update(terminal='95')]:
            data=reference_graph().model_dump(mode='json');mutate(data)
            design=make_electrical_design(DesignGraph.model_validate(data))
            with self.assertRaises(ValueError):verify_design(design)
        for scenario in (VerificationScenario(duration_s=2),VerificationScenario(duration_s=6.2),
                         VerificationScenario(initial_level=0,inflow_per_s=0)):
            self.assertFalse(verify_design(make_electrical_design(reference_graph()),scenario)['result']['passed'])

    def test_browser_matches_every_clock_row_failure_and_receipt_fingerprint(self):
        cases=[]
        for contact in ('NO','NC'):
            for args in ({},{'step_s':0.2,'inflow_per_s':0.03},{'duration_s':6.2},
                         {'duration_s':1.000001,'step_s':0.3,'trip_at_s':0.6},
                         {'duration_s':0.01,'step_s':0.000001,'trip_at_s':0,'failover_limit_s':0},
                         {'initial_level':0,'inflow_per_s':0}):
                design=make_electrical_design(reference_graph(contact));scenario=VerificationScenario(**args)
                cases.append({'design':design.model_dump(mode='json'),'scenario':scenario.model_dump(mode='json')})
        result=subprocess.run(['node','tests/drainage_verification.cjs'],input=json.dumps({'cases':cases}),
                              capture_output=True,text=True,check=True)
        browser=json.loads(result.stdout)
        for row,receipt in zip(cases,browser,strict=True):
            design=make_electrical_design(DesignGraph.model_validate(row['design']['graph']))
            self.assertEqual(receipt,verify_design(design,VerificationScenario(**row['scenario'])))
