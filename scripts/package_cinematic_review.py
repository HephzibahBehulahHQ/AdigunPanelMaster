"""Package the reviewed local frontend with the existing verified native snapshot.
Private review only: production still compiles native source through existing CI.
"""
from pathlib import Path
import hashlib,json,os,shutil,subprocess
ROOT=Path(__file__).resolve().parents[1]
site=ROOT/'.work/site-source'
site.mkdir(parents=True,exist_ok=True)
dist=site/'dist'
if dist.exists():shutil.rmtree(dist)
dist.mkdir()
for name in ['index.html','app.js','app.css','attribution.html','cinematic.js','cinematic.css','cinematic-native.js']:
 shutil.copy2(ROOT/'frontend'/name,dist/name)
(dist/'bridge').mkdir()
for name in ['studio-toolbar-layout.js','studio-toolbar-layout.css']:
 shutil.copy2(ROOT/'frontend/bridge'/name,dist/'bridge'/name)
for name in ['assets','public','notices']:
 shutil.copytree(ROOT/name,dist/name,copy_function=os.link)
build=json.loads((ROOT/'native/build.json').read_text())
if build['kind']!='panelmaster-webassembly' or build['entrypoint']!=build['source_commit']+'/index.html':raise SystemExit('Invalid existing snapshot')
for name,digest in build['files'].items():
 path=ROOT/'native'/build['source_commit']/name
 if path.parent!=ROOT/'native'/build['source_commit'] or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise SystemExit('Existing native snapshot mismatch')
(dist/'native').mkdir()
shutil.copytree(ROOT/'native'/build['source_commit'],dist/'native'/build['source_commit'],copy_function=os.link)
shutil.copy2(ROOT/'native/build.json',dist/'native/build.json')
(site/'.openai').mkdir(exist_ok=True)
(site/'.openai/hosting.json').write_text(json.dumps({'project_id':'appgprj_6b24824d6e2c8191adb2c056cf84b7bd','static':{'directory':'dist'}},indent=2)+'\n')
revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
receipt={'product':'AdigunPanelMaster','productSourceCommit':revision,'nativeSnapshotSourceCommit':build['source_commit'],'scope':'Private frontend review with unchanged existing actual native snapshot; production recompiled by normal CI, no service activation.','files':{str(p.relative_to(dist)):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(dist.rglob('*'))if p.is_file()}}
(site/'candidate.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps({'directory':str(site),'sourceCommit':revision,'nativeSnapshot':build['source_commit'],'files':len(receipt['files'])}))
