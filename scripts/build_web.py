"""Compile the actual pinned PanelMaster C application to WebAssembly.

Called after source/SDK integrity checks by build_native.py --platform web.
No sibling-product sources, application services or production publisher used.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / 'vendor/panelmaster'
SDK = Path(sys.argv[1])
OUT = ROOT / 'frontend/native'
OUT.mkdir(exist_ok=True)
subprocess.run([sys.executable, 'build.py', 'statics'], cwd=VENDOR, check=True)
# Explicit derivative adapter: retain the original sources untouched, suppress
# the upstream startup mark, and set our own window title through build macros.
main = (VENDOR / 'src/main.c').read_text()
old = 'OG.RenderBackground = &RenderBackground;'
if main.count(old) != 1:
    raise SystemExit('Upstream background adapter anchor changed')
adapter = ROOT / '.work/panelmaster_web_main.c'
adapter.write_text(main.replace(old, 'OG.RenderBackground = NULL;'))
include = ['include', 'statics', 'origami/include', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
source_dirs = ['src', 'statics', 'origami/src', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
sources = [str(p) for d in source_dirs for p in sorted((VENDOR / d).glob('*.c')) if p != VENDOR / 'src/main.c']
command = ['emcc', '-O2', '-I'+str(SDK/'src')]
command += ['-I'+str(VENDOR/d) for d in include]
command += ['-DPROJECT_TITLE="AdigunPanel Master"', '-DPROJECT_VERSION="BETA1_3_1"', '-DOG_ZOOM_SPEED=0.02f', '-DOG_MIN_PANEL_SIZE=10', '-DROOT="."']
command += sources + [str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
command += ['-sUSE_GLFW=3', '-sASYNCIFY', '-sALLOW_MEMORY_GROWTH=1', '-sFORCE_FILESYSTEM=1', '-sEXPORTED_RUNTIME_METHODS=["FS","ccall","cwrap"]', '-sEXIT_RUNTIME=0']
for folder in ['data', 'components', 'titleBlocks']:
    command += ['--preload-file', f'{VENDOR/folder}@/panelmaster/{folder}']
command += ['-o', str(OUT/'engine.js')]
subprocess.run(command, cwd=VENDOR, check=True)
(OUT/'index.html').write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AdigunPanel Master native CAD</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0B1220;color:#F8FAFC;font:14px system-ui}canvas{width:100%;height:100%;display:block}#status{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}</style></head><body><canvas id="canvas" tabindex="0" oncontextmenu="event.preventDefault()" aria-label="Native CAD drawing canvas"></canvas><div id="status" role="status">AdigunPanel Master · Loading native CAD…</div><script>var Module={canvas:document.getElementById('canvas'),printErr:console.error,onRuntimeInitialized:function(){document.getElementById('status').hidden=true;},onAbort:function(){document.getElementById('status').textContent='Native CAD failed to start. Please reload.';}};</script><script src="engine.js"></script></body></html>''')
source_commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
manifest = {'kind':'panelmaster-webassembly','source_commit':source_commit,'upstream_revision':'4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1','scope':'Development browser build; not complete service/release acceptance','files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file() and p.name!='build.json'}}
(OUT/'build.json').write_text(json.dumps(manifest, indent=2)+'\n')
print('Built actual PanelMaster browser candidate:', OUT)
