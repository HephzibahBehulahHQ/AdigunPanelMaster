"""Compile the actual pinned PanelMaster C application to WebAssembly.

Called after source/SDK integrity checks by build_native.py --platform web.
No sibling-product sources, application services or production publisher used.
"""
from pathlib import Path
from native_edit_build_adapters import adapt_contextmenus, adapt_workspace, adapt_saver
import hashlib
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / 'vendor/panelmaster'
SDK = Path(sys.argv[1])
OUT = ROOT / 'frontend/native'
OUT.mkdir(exist_ok=True)
from stage_detailed_models import stage_detailed_models
detailed_assets = stage_detailed_models(OUT, ROOT/'.work/detailed-native')
catalogue_assets = Path(subprocess.check_output([sys.executable, str(ROOT/'scripts/build_catalogue.py')], cwd=ROOT, text=True).strip())
subprocess.run([sys.executable, 'build.py', 'statics'], cwd=VENDOR, check=True)
# Explicit derivative adapter: retain the original sources untouched, suppress
# the upstream startup mark, and set our own window title through build macros.
main = (VENDOR / 'src/main.c').read_text()
# requestAnimationFrame owns web pacing. A second native FPS wait before
# raylib polls input can lose press transitions delivered during an async wait.
fps_anchor='    OG_Init(PROJECT_TITLE, 60);'
if main.count(fps_anchor)!=1:
    raise SystemExit('Upstream browser frame pacing anchor changed')
main=main.replace(fps_anchor,'    OG_Init(PROJECT_TITLE, 0); /* requestAnimationFrame owns browser pacing. */')
old = 'OG.RenderBackground = &RenderBackground;'
if main.count(old) != 1:
    raise SystemExit('Upstream background adapter anchor changed')
adapter = ROOT / '.work/panelmaster_web_main.c'
main = main.replace(old, 'OG.RenderBackground = NULL;').replace('    MenuBar();','    /* Product-owned floating HUD replaces the desktop menu strip. */')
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
body = body.replace('if (OG_UpdateFrame()) break;', 'pm_native_input_observe(0); pm_wide_view_tick(); pm_native_panels_tick(); if (OG_UpdateFrame()) return; pm_native_input_observe(1);').replace('if (OG_RenderFrame()) break;', 'if (OG_RenderFrame()) return;')
main = main[:loop_start] + '    emscripten_set_main_loop(adigun_web_frame, 0, 1);\n\n' + main[loop_end:]
main = main.replace('int main(int argc, char **argv){', 'extern void pm_wide_view_tick(void);\nextern void pm_native_panels_tick(void);\nextern void pm_native_input_observe(int);\nextern int pm_assembly_mode_active(void);\nstatic void adigun_web_frame(void) {' + body + '}\n\nint main(int argc, char **argv){')
adapter.write_text(main)
include = ['include', 'statics', 'origami/include', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
source_dirs = ['src', 'statics', 'origami/src', 'origami/statics', 'libs/cjson', 'libs/pdfgen', 'libs/ttf2mesh', 'libs/dxfout', 'libs/svg']
sources = [str(p) for d in source_dirs for p in sorted((VENDOR / d).glob('*.c')) if p != VENDOR / 'src/main.c']
# raylib applies custom factors when BeginBlendMode enters RL_BLEND_CUSTOM.
# Configure them first: the initial equation is otherwise zero (invalid WebGL).
# Keep the pinned upstream file exact and adapt only the browser build copy.
original = VENDOR/'src/utils.c'
code = original.read_text()
blend_anchor = '    BeginBlendMode(BLEND_CUSTOM);\n    rlSetBlendFactors(RL_ONE, RL_ZERO, RL_FUNC_ADD);'
if code.count(blend_anchor) != 1:
    raise SystemExit('Upstream polygon blend adapter anchor changed')
derived = ROOT/'.work/web_utils.c'
derived.write_text(code.replace(blend_anchor,
    '    rlSetBlendFactors(RL_ONE, RL_ZERO, RL_FUNC_ADD);\n    BeginBlendMode(BLEND_CUSTOM);'))
sources[sources.index(str(original))] = str(derived)
# Browser resource paths are virtual filesystem paths, not executable paths.
for filename, expected in [('loader.c', 2), ('sidepanel.c', 3)]:
    original = VENDOR/'src'/filename
    code = original.read_text()
    resource_prefix = '"%s%s/data/%s", GetApplicationDirectory(), ROOT,'
    if code.count(resource_prefix) != expected:
        raise SystemExit('Upstream resource adapter anchor changed: '+filename)
    derived = ROOT/'.work'/('web_'+filename)
    code=code.replace(resource_prefix, '"/panelmaster/data/%s",')
    if filename=='sidepanel.c':
        drop_anchor='    Vector2 workspaceMousePos = OG_GetMouseViewportPosition(workspace);'
        if code.count(drop_anchor)!=1: raise SystemExit('Native palette projection anchor changed')
        code=code.replace(drop_anchor,(ROOT/'frontend/bridge/assembly-palette-resolve.inc').read_text().rstrip())
        code=code.replace('static void DraggingComponentState(OG_Viewport *v){','extern int pm_assembly_native_palette_point(const char*, Vector2*);\nstatic void DraggingComponentState(OG_Viewport *v){')
        code+='\nvoid AdigunSidePanelTab(int tab){if(tab>=0 && tab<3)activeTab=tab;}\n'
        for anchor in ['static void ComponentsUpdate(OG_Viewport *v){','static void ComponentsRenderOverlay(OG_Viewport *v){','void Inspector(OG_Viewport *v, mu_Context *ctx){','static void Update(OG_Viewport *v){']:
            if code.count(anchor)!=1:raise SystemExit('Upstream persistent panel callback anchor changed: '+anchor)
        code=code.replace('static void Update(OG_Viewport *v){','static void Update(OG_Viewport *v){\n    if(v->hidden)return;',1)
        code+='\n'+(ROOT/'frontend/bridge/native-panels-sidepanel.inc').read_text()
    derived.write_text(code)
    sources[sources.index(str(original))] = str(derived)
for filename in ['workspace.c','treeview.c']:
    original=VENDOR/'src'/filename
    code=original.read_text()
    if filename=='workspace.c':
        update_anchor='static void Update(OG_Viewport *v){'
        if code.count(update_anchor)!=1: raise SystemExit('Workspace input ownership anchor changed')
        code=code.replace(update_anchor,'extern int pm_assembly_mode_active(void);\n'+update_anchor+'\n    if(pm_assembly_mode_active())return;')
        start=code.index('    // Draw camera zoom and offset')
        end=code.index('    if (currentState == OFFSET_TOOL_MODE_STATE)',start)
        code=code[:start]+code[end:]
        code=code.replace('#define DEFAULT_ZOOM 0.48f','#define DEFAULT_ZOOM 1.0f')
        code=code.replace('    DrawViewportGrid(v, inspectorSettings.gridSpacing, GRID_C, !inspectorSettings.enableGrid);','    pm_draw_grid(v);')
        code=code.replace('#define DEFAULT_ZOOM 1.0f','#define DEFAULT_ZOOM 1.0f\nextern void pm_draw_grid(OG_Viewport*);')
    else:
        code+='\nvoid AdigunTreePanelTab(int tab){if(tab>=0 && tab<3)activeTab=tab;}\n'
    if filename=='workspace.c':
        anchor='static void Update(OG_Viewport *v){'
        if code.count(anchor)!=1:raise SystemExit('Upstream annotation workspace input anchor changed')
        code=code.replace(anchor,anchor+'\n    if(pm_annotation_mode_active())return;',1)
        code='extern int pm_annotation_mode_active(void);\n'+code
        code=adapt_workspace(code,ROOT/'frontend/bridge')
    derived=ROOT/'.work'/('web_'+filename)
    derived.write_text(code)
    sources[sources.index(str(original))]=str(derived)
# Compose original static context actions and source-instance RGB persistence.
for filename,adapter_fn in [('contextmenus.c',adapt_contextmenus),('saver.c',adapt_saver)]:
    original=VENDOR/'src'/filename
    derived=ROOT/'.work'/('web_'+filename)
    derived.write_text(adapter_fn(original.read_text(),ROOT/'frontend/bridge'))
    sources[sources.index(str(original))]=str(derived)
# Keep floating native panels above the canvas without stealing its input focus.
original=VENDOR/'origami/src/origami.c'
code=original.read_text()
old_draw="""    // FOR EACH VIEWPORT
    for (OG_Viewport *v = OG.viewports.head; v != NULL; v = v->next){
        if (v->hidden) continue;
        DrawViewport(v);
    }"""
new_draw="""    // Draw canvas, floating editors, then modal/context UI. Input ordering stays native.
    for(int layer=0;layer<3;layer++){
        for(OG_Viewport *v=OG.viewports.head;v!=NULL;v=v->next){
            if(v->hidden)continue;
            int floating=strcmp(v->title, "Workspace_SidePanel")==0 || strcmp(v->title, "Workspace_TreeView")==0||strcmp(v->title,"Adigun_NativePalette")==0||strcmp(v->title,"Adigun_NativeInspector")==0;
            int modal=v->isModal || (v->container && v->container->layout->viewport->isModal) || strcmp(v->title,"ContextMenu")==0;
            int group=modal?2:(floating?1:0);
            if(group==layer)DrawViewport(v);
        }
    }"""
if code.count(old_draw)!=1:raise SystemExit('Upstream viewport draw adapter anchor changed')
# The pinned web WindowShouldClose() yields through emscripten_sleep(12)
# and always returns false. RAF owns this loop; never yield between native
# input dispatch and EndDrawing/PollInputEvents.
close_anchor='    return WindowShouldClose();'
if code.count(close_anchor)!=3:
    raise SystemExit('Upstream browser close-loop adapter anchor changed')
code=code.replace(close_anchor,'    return false; /* Browser RAF owns lifecycle; no nested Asyncify wait. */')
fixed_anchor='if (OG_MouseInViewport(v, true, false, false)){'
if code.count(fixed_anchor)!=1:raise SystemExit('Upstream native fixed-panel movement anchor changed')
code=code.replace(fixed_anchor,'if (!pm_native_panel_fixed(v) && OG_MouseInViewport(v, true, false, false)){',1)
exit_anchor='    // VIEWPORT EXIT\n    if (IsKeyPressed(KEY_ESCAPE)){'
if code.count(exit_anchor)!=1:raise SystemExit('Upstream native fixed workspace exit anchor changed')
code=code.replace(exit_anchor,'    // VIEWPORT EXIT\n    if (IsKeyPressed(KEY_ESCAPE) && strcmp(v->title, \"Workspace\") && strcmp(v->title, \"Workspace_Main\") && !pm_native_panel_fixed(v)){',1)
code='#include \"origami.h\"\nextern int pm_native_panel_fixed(OG_Viewport*);\n'+code
derived=ROOT/'.work/web_origami.c'
derived.write_text(code.replace(old_draw,new_draw))
sources[sources.index(str(original))]=str(derived)
# Lifecycle hooks assign new IDs on real native creation/duplication and retire
# deleted objects before allocator addresses can be reused. Vendor stays exact.
original=VENDOR/'src/surfaces.c'
code=original.read_text()
create_anchor='    newSurface->tree->lastInsertedSurface = newSurface;\n    return newSurface;'
delete_anchor='    free(s->id);\n    free(s->name);\n    free(s);'
if code.count(create_anchor)!=1 or code.count(delete_anchor)!=1:
    raise SystemExit('Upstream native identity lifecycle anchors changed')
code=code.replace(create_anchor,create_anchor.replace('    return newSurface;', '    pm_identity_created(newSurface);\n    return newSurface;'))
code=code.replace(delete_anchor,'    pm_identity_deleted(s);\n'+delete_anchor)
code='#include "surfaces.h"\nextern void pm_identity_created(Surface*);\nextern void pm_identity_deleted(Surface*);\n'+code
derived=ROOT/'.work/web_surfaces.c';derived.write_text(code)
sources[sources.index(str(original))]=str(derived)
# Initialize PDF metadata and use each page's margins in the original renderer.
original=VENDOR/'src/documentation.c'
code=original.read_text()
if code.count('    struct pdf_info info;')!=1:raise SystemExit('Upstream PDF metadata anchor changed')
code=code.replace('    struct pdf_info info;', '    struct pdf_info info = {0};')
a=code.index('bool ExportDoc2PDF(');b=code.index('bool ExportSurface2SVG(',a)
section=code[a:b]
if section.count('mainDocument.selectedPage->frame.')!=8:raise SystemExit('Upstream PDF page margin anchors changed')
code=code[:a]+section.replace('mainDocument.selectedPage->frame.','p->frame.')+code[b:]
derived=ROOT/'.work/web_documentation.c';derived.write_text(code)
sources[sources.index(str(original))]=str(derived)
# Retain measured native input/callback evidence when interaction acceptance fails.
original=VENDOR/'src/documenteditor.c';code=original.read_text()
input_anchor='static void CanvasUpdate(OG_Viewport *v){'
if code.count(input_anchor)!=1:raise SystemExit('Upstream document input trace anchor changed')
code='extern void pm_document_input_tick(int,int,int);\n'+code.replace(input_anchor,input_anchor+'\n    pm_document_input_tick(IsMouseButtonPressed(MOUSE_LEFT_BUTTON),OG_IsMouseButtonPressed(v,MOUSE_LEFT_BUTTON),currentState);')
derived=ROOT/'.work/web_documenteditor.c';derived.write_text(code)
sources[sources.index(str(original))]=str(derived)
command = ['emcc', '-O2', '-I'+str(SDK/'src')]
command += ['-I'+str(VENDOR/d) for d in include]
command += ['-DADIGUN_EDIT_TINT_PERSISTENCE=1', '-DPROJECT_TITLE="AdigunPanel Master"', '-DPROJECT_VERSION="BETA1_3_1"', '-DOG_ZOOM_SPEED=0.02f', '-DOG_MIN_PANEL_SIZE=10', '-DROOT="."']
command += ['-DOG_BG_C=(Color){7,14,31,255}','-DOG_VIEWPORT_BG_C=(Color){7,14,31,255}','-DOG_VIEWPORT_TITLE_C=(Color){11,25,42,255}','-DOG_CMD_BAR_C=(Color){11,25,42,255}','-DOG_TEXT_C=(Color){225,239,247,255}','-DOG_HIGHLIGHT_C=(Color){34,211,238,255}']
command += sources + [str(ROOT/'frontend/bridge/cad.c'),str(ROOT/'frontend/bridge/wide.c'),str(ROOT/'frontend/bridge/native-panels.c'),str(ROOT/'frontend/bridge/native-edit-tools.c'),str(ROOT/'frontend/bridge/drawing-annotation-input.c'),str(ROOT/'frontend/bridge/identities.c'),str(ROOT/'frontend/bridge/layout.c'),str(ROOT/'frontend/bridge/catalogue.c'), str(ROOT/'frontend/bridge/populated-cabinet.c'),str(ROOT/'frontend/bridge/document.c'),str(ROOT/'frontend/bridge/native-input-observer.c'),str(ROOT/'frontend/bridge/detailed-models.c'),str(ROOT/'frontend/bridge/assembly-definition.c'), str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
command += ['-sUSE_GLFW=3', '-sASYNCIFY', '-sALLOW_MEMORY_GROWTH=1', '-sFORCE_FILESYSTEM=1', '-sEXPORTED_RUNTIME_METHODS=["FS","ccall","cwrap"]', '-sEXIT_RUNTIME=0']
for folder in ['data', 'components', 'titleBlocks']:
    command += ['--preload-file', f'{VENDOR/folder}@/panelmaster/{folder}']
# The public upstream library names two extensible subpaths that are flat
# in the public example distribution. Mount aliases to the same verified bytes.
for name in ['DinRiel.mwc','WireDuct_25mm.mwc']:
    command += ['--preload-file',f'{VENDOR/"components/dist"/name}@/panelmaster/components/dist/extensibles/{name}']
command += ['--preload-file', f'{catalogue_assets}@/panelmaster/components/catalogue']
command += ['--preload-file', f'{detailed_assets}@/panelmaster/components/detailed']
command += ['-o', str(OUT/'engine.js')]
subprocess.run(command, cwd=VENDOR, check=True)
# Own, reviewable native host files; original vendor UI remains the actual canvas.
for source_name, target_name in [('index.html', 'index.html'), ('frame.css', 'frame.css'), ('frame.js', 'frame.js'), ('package.js', 'project-package.js'), ('graph-review.js', 'graph-review.js'), ('review-panel.js', 'review-panel.js'), ('electrical-design.js', 'electrical-design.js'), ('electrical-project.js', 'electrical-project.js'), ('contact-editor.js', 'contact-editor.js'), ('contact-panel.js', 'contact-panel.js'), ('topology-editor.js', 'topology-editor.js'), ('topology-panel.js', 'topology-panel.js'), ('connections.js', 'connections.js'), ('connections-panel.js', 'connections-panel.js'), ('starter.js', 'starter.js'), ('layout-tools.js', 'layout-tools.js'), ('assignment-editor.js', 'assignment-editor.js'), ('assignment-panel.js', 'assignment-panel.js'), ('drainage-verification.js', 'drainage-verification.js'), ('verification-artifacts.js', 'verification-artifacts.js'), ('engineering-workflow.js', 'engineering-workflow.js'), ('engineering-workflow.css', 'engineering-workflow.css'), ('drainage-reference.json', 'drainage-reference.json'), ('source-catalogue.js', 'source-catalogue.js'), ('source-catalogue.css', 'source-catalogue.css'), ('panel-coordinator.js', 'panel-coordinator.js'), ('cabinet-views.js', 'cabinet-views.js'), ('document-package.js', 'document-package.js'), ('model-source-storage.js', 'model-source-storage.js'), ('document-panel.js', 'document-panel.js'), ('document-panel.css', 'document-panel.css'), ('detailed-models.js', 'detailed-models.js'), ('detailed-models-renderer.js', 'detailed-models-renderer.js'), ('detailed-models.css', 'detailed-models.css'), ('native-inventory.js', 'native-inventory.js'), ('native-inventory-panel.js', 'native-inventory-panel.js'), ('native-inventory.css', 'native-inventory.css'), ('live-assembly.js', 'live-assembly.js'), ('assembly-storage.js', 'assembly-storage.js'), ('authored-plate.js', 'authored-plate.js'), ('plate-storage.js', 'plate-storage.js'), ('live-assembly-renderer.js', 'live-assembly-renderer.js'), ('live-assembly-native-panels.js', 'live-assembly-native-panels.js'), ('live-assembly-panel.js', 'live-assembly-panel.js'), ('live-assembly-entry.js', 'live-assembly-entry.js'), ('live-assembly.css', 'live-assembly.css'), ('vendor/earcut/earcut.js', 'earcut.js'), ('vendor/earcut/LICENSE', 'earcut-LICENSE.txt'), ('vendor/earcut/PROVENANCE.json', 'earcut-PROVENANCE.json'), ('native-panels.js', 'native-panels.js'), ('native-edit-tools.js', 'native-edit-tools.js'), ('drawing-annotation-model.js', 'drawing-annotation-model.js'), ('drawing-annotations.js', 'drawing-annotations.js'), ('drawing-annotations.css', 'drawing-annotations.css'), ('editor-toolstrip.js', 'editor-toolstrip.js'), ('editor-toolstrip.css', 'editor-toolstrip.css'), ('native-workspace-menu.js', 'native-workspace-menu.js'), ('native-workspace-menu.css', 'native-workspace-menu.css')]:
    (OUT/target_name).write_bytes((ROOT/'frontend/bridge'/source_name).read_bytes())

(OUT/'source-catalogue.json').write_bytes((catalogue_assets/'catalogue.json').read_bytes())
source_commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
manifest = {'kind':'panelmaster-webassembly','source_commit':source_commit,'upstream_revision':'4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1','scope':'Development browser build; not complete service/release acceptance','files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file() and p.name!='build.json'}}
(OUT/'build.json').write_text(json.dumps(manifest, indent=2)+'\n')
print('Built actual PanelMaster browser candidate:', OUT)
