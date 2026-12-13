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
main = main.replace(old, 'OG.RenderBackground = NULL;')
resource_line = 'sprintf(componentsLibrariePath, "%s%s/data/component_library.mwl", GetApplicationDirectory(), ROOT);'
if main.count(resource_line) != 1:
    raise SystemExit('Upstream component-library adapter anchor changed')
main = main.replace(resource_line, 'snprintf(componentsLibrariePath, sizeof(componentsLibrariePath), "/panelmaster/data/component_library.mwl");')
# Desktop owns its blocking loop. In a browser the original frame body must
# yield to the event loop; Emscripten invokes it once per animation frame.
loop_start = main.index('    while (true) {')
loop_end = main.index('    OG_Free();', loop_start)
loop = main[loop_start:loop_end]
if loop.count('if (OG_UpdateFrame()) break;') != 1 or loop.count('if (OG_RenderFrame()) break;') != 1:
    raise SystemExit('Upstream frame adapter anchors changed')
body = loop[loop.index('{')+1:loop.rindex('}')]
body = body.replace('if (OG_UpdateFrame()) break;', 'if (OG_UpdateFrame()) return;').replace('if (OG_RenderFrame()) break;', 'if (OG_RenderFrame()) return;')
main = main[:loop_start] + '    emscripten_set_main_loop(adigun_web_frame, 0, 1);\n\n' + main[loop_end:]
main = main.replace('int main(int argc, char **argv){', 'static void adigun_web_frame(void) {' + body + '}\n\nint main(int argc, char **argv){')
adapter.write_text(main)
include = ['include', 'statics', 'origami/include', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
source_dirs = ['src', 'statics', 'origami/src', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
sources = [str(p) for d in source_dirs for p in sorted((VENDOR / d).glob('*.c')) if p != VENDOR / 'src/main.c']
# Browser resource paths are virtual filesystem paths, not executable paths.
for filename, expected in [('loader.c', 2), ('sidepanel.c', 3)]:
    original = VENDOR/'src'/filename
    code = original.read_text()
    resource_prefix = '"%s%s/data/%s", GetApplicationDirectory(), ROOT,'
    if code.count(resource_prefix) != expected:
        raise SystemExit('Upstream resource adapter anchor changed: '+filename)
    derived = ROOT/'.work'/('web_'+filename)
    derived.write_text(code.replace(resource_prefix, '"/panelmaster/data/%s",'))
    sources[sources.index(str(original))] = str(derived)
command = ['emcc', '-O2', '-I'+str(SDK/'src')]
command += ['-I'+str(VENDOR/d) for d in include]
command += ['-DPROJECT_TITLE="AdigunPanel Master"', '-DPROJECT_VERSION="BETA1_3_1"', '-DOG_ZOOM_SPEED=0.02f', '-DOG_MIN_PANEL_SIZE=10', '-DROOT="."']
command += sources + [str(ROOT/'frontend/bridge/cad.c'), str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
command += ['-sUSE_GLFW=3', '-sASYNCIFY', '-sALLOW_MEMORY_GROWTH=1', '-sFORCE_FILESYSTEM=1', '-sEXPORTED_RUNTIME_METHODS=["FS","ccall","cwrap"]', '-sEXIT_RUNTIME=0']
for folder in ['data', 'components', 'titleBlocks']:
    command += ['--preload-file', f'{VENDOR/folder}@/panelmaster/{folder}']
# The public upstream library names two extensible subpaths that are flat
# in the public example distribution. Mount aliases to the same verified bytes.
for name in ['DinRiel.mwc','WireDuct_25mm.mwc']:
    command += ['--preload-file',f'{VENDOR/"components/dist"/name}@/panelmaster/components/dist/extensibles/{name}']
command += ['-o', str(OUT/'engine.js')]
subprocess.run(command, cwd=VENDOR, check=True)
(OUT/'index.html').write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AdigunPanel Master native CAD</title><link rel="icon" href="/assets/brand/hephzibah-behulah-official.jpg"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#0B1220;color:#F8FAFC;font:14px system-ui}body{display:grid;grid-template-rows:40px minmax(0,1fr)}nav{display:flex;align-items:center;gap:12px;padding:4px 10px;border-bottom:1px solid #30475a}button{background:#101e30;color:#F8FAFC;border:1px solid #30475a;padding:6px 10px;border-radius:4px}[hidden]{display:none!important}canvas{width:100%;height:100%;display:block;min-height:0}nav span{font-size:11px;color:#a9bdce}#status{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}</style></head><body><nav><button id="example" disabled>Open native cabinet example</button><button id="snapshot" disabled>Export geometry JSON</button><span id="action-status" role="status">Native specialist interface: English</span></nav><canvas id="canvas" tabindex="0" oncontextmenu="event.preventDefault()" aria-label="Native CAD drawing canvas"></canvas><div id="status" role="status">AdigunPanel Master · Loading native CAD…</div><script>var Module={canvas:document.getElementById('canvas'),printErr:console.error,onRuntimeInitialized:function(){Module.cadReady=true;document.getElementById('status').hidden=true;document.getElementById('example').disabled=false;document.getElementById('snapshot').disabled=false;},onAbort:function(){document.getElementById('status').textContent='Native CAD failed to start. Please reload.';}};</script><script src="engine.js"></script><script>window.addEventListener('beforeunload',function(event){if(Module.cadReady&&Module._pm_has_work()){event.preventDefault();event.returnValue='';}});document.getElementById('example').onclick=function(){var ok=Module.ccall('pm_load_example','number',[],[]);document.getElementById('action-status').textContent=ok?'Native cabinet loaded · mm':'Example not loaded: drawing may already be open';};document.getElementById('snapshot').onclick=function(){var json=Module.ccall('pm_snapshot','string',[],[]);var blob=new Blob([json],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='adigunpanelmaster-geometry.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);};</script></body></html>''')
source_commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
manifest = {'kind':'panelmaster-webassembly','source_commit':source_commit,'upstream_revision':'4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1','scope':'Development browser build; not complete service/release acceptance','files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file() and p.name!='build.json'}}
(OUT/'build.json').write_text(json.dumps(manifest, indent=2)+'\n')
print('Built actual PanelMaster browser candidate:', OUT)
