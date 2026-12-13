import csv
import hashlib
import io
import json
import subprocess
import unittest
import rfc8785
from engines.drainage import reference_graph
from engines.verification import verify_design
from engines.verification_artifacts import checked_receipt,replay_receipt,trace_csv
from schemas.electrical import make_electrical_design


class VerificationArtifactTests(unittest.TestCase):
    def test_numeric_csv_matches_browser_and_requires_content_integrity_or_replay(self):
        for contact in ('NO','NC'):
            design=make_electrical_design(reference_graph(contact));receipt=verify_design(design)
            before=json.dumps(receipt)
            output=trace_csv(receipt,receipt['design_sha256'])
            rows=list(csv.DictReader(io.StringIO(output.decode())))
            self.assertEqual(len(rows),121)
            at_trip=next(row for row in rows if row['time_s']=='6')
            self.assertEqual(at_trip['x04'],'1' if contact=='NO' else '0')
            self.assertEqual(at_trip['standby_running'],'0' if contact=='NO' else '1')
            self.assertEqual(replay_receipt(receipt,design),receipt)
            with self.assertRaises(ValueError):trace_csv(receipt,'0'*64)
            tampered=json.loads(before);tampered['result']['trace'][0]['level']=0.9
            with self.assertRaises(ValueError):checked_receipt(tampered)
            forged=json.loads(json.dumps(tampered));forged['receipt_sha256']=hashlib.sha256(rfc8785.dumps({k:v for k,v in forged.items() if k!='receipt_sha256'})).hexdigest()
            checked_receipt(forged)
            with self.assertRaises(ValueError):replay_receipt(forged,design)
            run=subprocess.run(['node','tests/verification_artifacts.cjs'],input=json.dumps({
                'receipt':receipt,'design':design.model_dump(mode='json'),'forged':forged}),capture_output=True,text=True,check=True)
            self.assertEqual(run.stdout.encode(),output)
            self.assertEqual(json.dumps(receipt),before)
