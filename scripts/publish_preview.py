"""Publish an already tested development package through the existing branch publisher.

CI-only: exact source lease, no force push, no DNS/provider/availability changes.
"""
from pathlib import Path
import hashlib
import json
import os
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
site=ROOT/'.work/release-artifact/site'
report=json.loads((ROOT/'.work/release-artifact/browser-report.json').read_text())
receipt=json.loads((site/'release.json').read_text())
source=os.environ['SOURCE_SHA']
subprocess.run(['node','scripts/verify-panel-account-preview.mjs',str(site)],cwd=ROOT,check=True)
if not report.get('passed') or not report.get('native_runtime_initialized'):
    raise SystemExit('No passing actual native browser acceptance report')
if receipt['source_commit']!=source or receipt['native_build']['source_commit']!=source:
    raise SystemExit('Package source does not match the authorized main candidate')
for name,digest in receipt['files'].items():
    p=site/name
    if not p.resolve().is_relative_to(site.resolve()) or hashlib.sha256(p.read_bytes()).hexdigest()!=digest:
        raise SystemExit('Package integrity mismatch')
if (site/'CNAME').read_bytes()!=(ROOT/'CNAME').read_bytes():
    raise SystemExit('CNAME must remain unchanged')
subprocess.run(['git','fetch','origin','main'],cwd=ROOT,check=True)
observed=subprocess.check_output(['git','rev-parse','FETCH_HEAD'],cwd=ROOT,text=True).strip()
if observed!=source:
    raise SystemExit('Main advanced; refusing a stale publication')
for p in site.iterdir():
    target=ROOT/p.name
    if p.is_dir():shutil.copytree(p,target,dirs_exist_ok=True)
    else:shutil.copy2(p,target)
paths=[p.name for p in site.iterdir()]
subprocess.run(['git','add','--',*paths],cwd=ROOT,check=True)
subprocess.run(['git','-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','commit','-m',f'Publish verified development interface from {source}'],cwd=ROOT,check=True)
subprocess.run(['git','push','origin','HEAD:main'],cwd=ROOT,check=True)
# GITHUB_TOKEN pushes do not implicitly start legacy Pages builds.
subprocess.run(['gh','api','--method','POST','repos/HephzibahBehulahHQ/AdigunPanelMaster/pages/builds','--jq','{status,url}'],cwd=ROOT,check=True)
