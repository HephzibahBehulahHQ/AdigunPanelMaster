"""Package the local browser candidate at the production root /#studio route.

Does not publish, alter CNAME, enable service flags or claim acceptance.
"""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'frontend'
manifest=source/'native/build.json'
if not manifest.exists():
    raise SystemExit('Compile and verify the actual browser CAD before packaging')
build=json.loads(manifest.read_text())
if build.get('kind')!='panelmaster-webassembly':
    raise SystemExit('Unexpected native build manifest')
for name,digest in build['files'].items():
    path=source/'native'/name
    if path.parent!=source/'native' or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
        raise SystemExit('Native build integrity mismatch')
site=ROOT/'.work/site'
if site.exists():shutil.rmtree(site)
site.mkdir(parents=True)
for name in ['panelmaster.webmanifest','panel-192.png','panel-512.png','index.html','app.css','app.js','attribution.html','cinematic.js','cinematic-native.js','cinematic.css']:
    shutil.copy2(source/name,site/name)
(site/'bridge').mkdir()
for name in ['studio-toolbar-layout.js','studio-toolbar-layout.css']:
    shutil.copy2(source/'bridge'/name,site/'bridge'/name)
# Keep every compiled engine/data/index set under one immutable source path.
# Old cached HTML/engine files cannot be mixed with a newer WASM payload.
native=site/'native'
native.mkdir()
if len(build['source_commit'])!=40 or any(c not in '0123456789abcdef' for c in build['source_commit']):
    raise SystemExit('Invalid native source identity')
shutil.copytree(source/'native',native/build['source_commit'])
entry={**build,'entrypoint':build['source_commit']+'/index.html'}
(native/'build.json').write_text(json.dumps(entry,indent=2)+'\n')
shutil.copytree(ROOT/'assets',site/'assets')
shutil.copytree(ROOT/'public',site/'public')
# Expose the canonical product status at its standard URL; keep legacy public paths.
shutil.copytree(ROOT/'public/.well-known',site/'.well-known')
notices=site/'notices'
notices.mkdir()
for original,name in [
 (ROOT/'vendor/panelmaster/LICENSE','PanelMaster-Apache-2.0.txt'),
 (ROOT/'.work/raylib-sdk/LICENSE','raylib.txt'),
 (ROOT/'vendor/panelmaster/libs/cjson/cJSON.h','cJSON.txt'),
 (ROOT/'vendor/panelmaster/libs/ttf2mesh/ttf2mesh.h','ttf2mesh.txt'),
 (ROOT/'docs/licenses/IBM-Plex-OFL.txt','IBM-Plex-OFL.txt'),
]:
 shutil.copy2(original,notices/name)
shutil.copy2(ROOT/'CNAME',site/'CNAME')
(site/'.nojekyll').write_text('')
# Version the leaf native adapter before its importing cinematic entry module.
# All filenames follow the actual packaged bytes, never an unrelated cache label.
leaf='cinematic-native.js'
leaf_target='cinematic-native.'+hashlib.sha256((site/leaf).read_bytes()).hexdigest()[:12]+'.js'
(site/leaf).rename(site/leaf_target)
cinematic=(site/'cinematic.js').read_text().replace('./cinematic-native.js','./'+leaf_target)
(site/'cinematic.js').write_text(cinematic)
# Fingerprint actual bytes so a refreshed HTML document selects matching assets.
html=(site/'index.html').read_text()
services=json.loads((ROOT/'product.config.json').read_text())['features']
if services['accounts']['enabled'] or services['accounts']['guestAccess']['enabled'] or services['projects']['cloudSaving']:
    raise SystemExit('This package is only reviewed for an opt-in staging page')
for name in ['app.css','app.js','bridge/studio-toolbar-layout.css','bridge/studio-toolbar-layout.js','cinematic.css','cinematic.js']:
    digest=hashlib.sha256((site/name).read_bytes()).hexdigest()[:12]
    target=Path(name).stem+'.'+digest+Path(name).suffix
    (site/name).rename(site/target)
    html=html.replace('./'+name,'./'+target)
(site/'index.html').write_text(html.replace('<head>', '<head><meta name="studio-package" content="1">'))
# Keep the normal entry and installed app unchanged. Only the dedicated
# opt-in page loads the staging client. Never package production credentials.
preview=html.replace('<head>', '<head><meta name="robots" content="noindex,nofollow">')
account=(source/'panel-account.mjs').read_text()
preview_files={'account-preview.html'}
for module in ['panel-account-client.mjs','panel-projects.mjs','panel-account-panel.mjs','panel-account.css']:
    data=(source/module).read_bytes()
    if module=='panel-account-client.mjs':
        endpoint=b'/functions/v1/adigunpanelmaster-accounts'
        if data.count(endpoint)!=1: raise SystemExit('Unexpected account client')
        data=data.replace(endpoint,endpoint+b'-stage')
    dest=Path(module).stem+'.'+hashlib.sha256(data).hexdigest()[:12]+Path(module).suffix
    preview_files.add(dest)
    (site/dest).write_bytes(data)
    account=account.replace('./'+module,'./'+dest)
    if module.endswith('.css'):
        preview=preview.replace('</head>',f'<link rel="stylesheet" href="./{dest}"></head>')
entry='panel-account.'+hashlib.sha256(account.encode()).hexdigest()[:12]+'.mjs'
preview_files.add(entry)
(site/entry).write_text(account)
(site/'account-preview.html').write_text(preview.replace('</body>',f'<script type="module" src="./{entry}"></script></body>'))
revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
# Only immutable application resources, never runtime URLs or user content.
offline = [str(p.relative_to(site)) for p in sorted(site.rglob('*')) if p.is_file()
           and (p.parent == site or p.is_relative_to(native) or p.is_relative_to(site/'assets/brand'))
           and p.name not in preview_files and p.name not in {'.nojekyll', 'CNAME'}]
worker = (source/'studio-worker.js').read_text().replace('/* STUDIO_RELEASE */ null',
    json.dumps({'id': revision, 'files': offline}))
(site/'studio-worker.js').write_text(worker)
receipt={'source_commit':revision,'native_build':build,'availability':'development-preview','services':{'accounts':False,'trial':False,'bot':False},'opt_in_account_preview':{'path':'account-preview.html#studio','provider':'adigunpanelmaster-accounts-stage','real_email_verified':False},'files':{str(p.relative_to(site)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(site.rglob('*')) if p.is_file()}}
(site/'release.json').write_text(json.dumps(receipt,indent=2)+'\n')
print('Packaged root landing and /#studio candidate:',site)
