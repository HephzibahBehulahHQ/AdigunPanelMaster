"""Integrity-checked numeric trace export; receipts are not authenticated attestations."""
import csv
import hashlib
from io import StringIO
import json
import math
import re
import rfc8785
from engines.verification import VerificationScenario
from engines.verification import verify_design
from engines.editing import design_digest
from schemas.electrical import ElectricalDesign

FIELDS=('time_s','level','duty_command','duty_running','x04','standby_running','alarm_latched')


def checked_receipt(value: dict, expected_design_sha256: str | None = None) -> dict:
    source=json.dumps(value,ensure_ascii=False,allow_nan=False)
    if len(source.encode('utf-8'))>8*1024*1024:
        raise ValueError('Verification receipt exceeds 8 MiB')
    report=json.loads(source)
    if set(report)!={'format','design_sha256','graph_sha256','coverage','assumptions','result','receipt_sha256'} or report['format']!='adigun-drainage-verification-v1':
        raise ValueError('Unsupported verification receipt')
    for key in ('design_sha256','graph_sha256','receipt_sha256'):
        if not isinstance(report[key],str) or not re.fullmatch('[0-9a-f]{64}',report[key]):
            raise ValueError('Invalid receipt fingerprint')
    if expected_design_sha256 is not None and report['design_sha256']!=expected_design_sha256:
        raise ValueError('Receipt does not belong to the current source')
    result=report['result']
    if not isinstance(result,dict) or set(result)!={'model','graph_revision','scenario','trace','failures','passed'} or result['model']!='educational-drainage-v1':
        raise ValueError('Invalid verification result')
    scenario=VerificationScenario.model_validate(result['scenario'])
    tick=round(scenario.step_s*1_000_000)
    count=round(scenario.duration_s*1_000_000)//tick+1
    rows=result['trace']
    if not isinstance(rows,list) or len(rows)!=count or not 1<=len(rows)<=10001:
        raise ValueError('Trace sample count differs from the declared clock')
    for index,row in enumerate(rows):
        if not isinstance(row,dict) or set(row)!=set(FIELDS):
            raise ValueError('Invalid trace fields')
        if type(row['time_s']) not in (int,float) or row['time_s']!=index*tick/1_000_000:
            raise ValueError('Trace time differs from the declared clock')
        if type(row['level']) not in (int,float) or not math.isfinite(row['level']) or not 0<=row['level']<=1:
            raise ValueError('Invalid normalised process level')
        if any(type(row[key]) is not bool for key in FIELDS[2:]):
            raise ValueError('Trace states must be booleans')
    if not isinstance(result['failures'],list) or len(result['failures'])>3 or type(result['passed']) is not bool or result['passed']!=(len(result['failures'])==0):
        raise ValueError('Invalid scoped failure summary')
    expected=hashlib.sha256(rfc8785.dumps({k:v for k,v in report.items() if k!='receipt_sha256'})).hexdigest()
    if expected!=report['receipt_sha256']:
        raise ValueError('Verification receipt content hash mismatch')
    return report


def replay_receipt(value: dict, design: ElectricalDesign) -> dict:
    report=checked_receipt(value,design_digest(design))
    fresh=verify_design(design,VerificationScenario.model_validate(report['result']['scenario']),report['design_sha256'])
    if fresh['receipt_sha256']!=report['receipt_sha256']:
        raise ValueError('Receipt does not reproduce from the supplied source and model')
    return fresh


def trace_csv(value: dict, expected_design_sha256: str | None = None) -> bytes:
    report=checked_receipt(value,expected_design_sha256)
    out=StringIO(newline='')
    writer=csv.writer(out,lineterminator='\n')
    writer.writerow(FIELDS)
    for row in report['result']['trace']:
        writer.writerow([rfc8785.dumps(row[key]).decode('ascii') if key in FIELDS[:2] else str(int(row[key])) for key in FIELDS])
    return out.getvalue().encode('utf-8')
