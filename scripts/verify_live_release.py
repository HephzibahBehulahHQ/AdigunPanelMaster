"""Verify the expected public development package with normal TLS validation."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

origin='https://adigunpanelmaster.hephzibahbehulah.com/'
source=os.environ['SOURCE_SHA']
if len(source)!=40 or any(c not in '0123456789abcdef' for c in source):
    raise SystemExit('Invalid expected source SHA')
receipt=None
for attempt in range(40):
    try:
        with urllib.request.urlopen(origin+'release.json?v='+source,timeout=20) as response:
            candidate=json.load(response)
        if candidate.get('source_commit')==source:
            receipt=candidate
            break
    except (urllib.error.URLError,ValueError) as error:
        print('Waiting for expected live release:',type(error).__name__,flush=True)
    time.sleep(3)
if receipt is None:
    raise SystemExit('Expected source receipt did not become live')
if receipt['native_build']['source_commit']!=source:
    raise SystemExit('Native build source differs from release source')
def check(item):
    name,digest=item
    # Receipt paths are data: restrict them to the same public origin.
    parsed=urllib.parse.urlsplit(name)
    if parsed.scheme or parsed.netloc or name.startswith('/') or '..' in name.split('/'):
        raise ValueError('Unsafe release receipt path')
    with urllib.request.urlopen(origin+urllib.parse.quote(name)+'?v='+source,timeout=45) as response:
        actual=hashlib.sha256(response.read()).hexdigest()
    if actual!=digest:
        raise ValueError('Live package byte mismatch: '+name)
    return name
with ThreadPoolExecutor(max_workers=4) as pool:
    checked=list(pool.map(check,receipt['files'].items()))
report={'url':origin,'source_commit':source,'verified_files':len(checked),'failed_files':[],
        'tls':'Default certificate validation; no bypass','scope':'Live package bytes; browser task verification is a separate step'}
out=Path(__file__).resolve().parents[1]/'.work/live-readback-report.json'
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
