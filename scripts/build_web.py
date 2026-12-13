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
catalogue_assets = Path(subprocess.check_output([sys.executable, str(ROOT/'scripts/build_catalogue.py')], cwd=ROOT, text=True).strip())
subprocess.run([sys.executable, 'build.py', 'statics'], cwd=VENDOR, check=True)
# Explicit derivative adapter: retain the original sources untouched, suppress
# the upstream startup mark, and set our own window title through build macros.
main = (VENDOR / 'src/main.c').read_text()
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
body = body.replace('if (OG_UpdateFrame()) break;', 'pm_wide_view_tick(); pm_native_interaction_tick(); if (OG_UpdateFrame()) return;').replace('if (OG_RenderFrame()) break;', 'if (OG_RenderFrame()) return;')
main = main[:loop_start] + '    emscripten_set_main_loop(adigun_web_frame, 0, 1);\n\n' + main[loop_end:]
main = main.replace('int main(int argc, char **argv){', 'extern void pm_wide_view_tick(void);\nextern void pm_native_interaction_tick(void);\nstatic void adigun_web_frame(void) {' + body + '}\n\nint main(int argc, char **argv){')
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
        code+='\nvoid AdigunSidePanelTab(int tab){if(tab>=0 && tab<3)activeTab=tab;}\n'
    derived.write_text(code)
    sources[sources.index(str(original))] = str(derived)
for filename in ['workspace.c','treeview.c']:
    original=VENDOR/'src'/filename
    code=original.read_text()
    if filename=='workspace.c':
        update_anchor='static void Update(OG_Viewport *v){'
        if code.count(update_anchor)!=1:raise SystemExit('Upstream native workspace input observer anchor changed')
        code='#include "origami.h"\nextern void pm_native_workspace_input_tick(OG_Viewport*,int);\n'+code.replace(update_anchor,update_anchor+'\n    pm_native_workspace_input_tick(v,currentState);')
        start=code.index('    // Draw camera zoom and offset')
        end=code.index('    if (currentState == OFFSET_TOOL_MODE_STATE)',start)
        code=code[:start]+code[end:]
        code=code.replace('#define DEFAULT_ZOOM 0.48f','#define DEFAULT_ZOOM 1.0f')
        code=code.replace('    DrawViewportGrid(v, inspectorSettings.gridSpacing, GRID_C, !inspectorSettings.enableGrid);','    pm_draw_grid(v);')
        code=code.replace('#define DEFAULT_ZOOM 1.0f','#define DEFAULT_ZOOM 1.0f\nextern void pm_draw_grid(OG_Viewport*);')
    else:
        code+='\nvoid AdigunTreePanelTab(int tab){if(tab>=0 && tab<3)activeTab=tab;}\n'
    derived=ROOT/'.work'/('web_'+filename)
    derived.write_text(code)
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
            int floating=strcmp(v->title, "Workspace_SidePanel")==0 || strcmp(v->title, "Workspace_TreeView")==0;
            int modal=v->isModal || (v->container && v->container->layout->viewport->isModal) || strcmp(v->title,"ContextMenu")==0;
            int group=modal?2:(floating?1:0);
            if(group==layer)DrawViewport(v);
        }
    }"""
if code.count(old_draw)!=1:raise SystemExit('Upstream viewport draw adapter anchor changed')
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
# Read-only native-format context for reviewed template transitions. Reuse the
# original serializer directly; no temporary project save or misleading save log.
original=VENDOR/'src/saver.c'
code=original.read_text()
if code.count('static cJSON *serializeTree(SurfaceTree *t)')!=1:
    raise SystemExit('Upstream native tree serializer anchor changed')
code += r"""

#include "stickers.h"
extern const char *pm_instance_ids(void);
extern const char *pm_uuid_for_surface(Surface *surface);
char *AdigunSerializeLayoutContext(void) {
    cJSON *root=cJSON_CreateObject();
    cJSON_AddStringToObject(root,"kind","adigun-original-native-layout-context");
    cJSON_AddStringToObject(root,"template_source",templateSourcePath);
    cJSON_AddNumberToObject(root,"pages",mainDocument.pagesQ);
    cJSON_AddNumberToObject(root,"title_blocks",titleBlocksQ);
    cJSON_AddBoolToObject(root,"has_stickers",stickers!=NULL);
    cJSON *trees=cJSON_AddArrayToObject(root,"surface_trees");
    cJSON *sources=cJSON_AddArrayToObject(root,"instance_sources");
    for(int i=0;i<treeListQ;i++){
        cJSON_AddItemToArray(trees,serializeTree(treeList[i]));
        for(int j=0;j<treeList[i]->surfacesQ;j++){
            Surface *s=treeList[i]->linearSurfaceTree[j];if(IsSurfaceBase(s))continue;
            cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(sources,row);
            cJSON_AddStringToObject(row,"uuid",pm_uuid_for_surface(s));
            cJSON_AddStringToObject(row,"source",s->sourcePath);
        }
    }
    const char *ids=pm_instance_ids();
    if(!ids){cJSON_Delete(root);return NULL;}
    cJSON_AddStringToObject(root,"instance_ids",ids);
    char *result=cJSON_PrintUnformatted(root);cJSON_Delete(root);return result;
}
"""
derived=ROOT/'.work/web_saver.c';derived.write_text(code)
sources[sources.index(str(original))]=str(derived)

command = ['emcc', '-O2', '-I'+str(SDK/'src')]
command += ['-I'+str(VENDOR/d) for d in include]
command += ['-DPROJECT_TITLE="AdigunPanel Master"', '-DPROJECT_VERSION="BETA1_3_1"', '-DOG_ZOOM_SPEED=0.02f', '-DOG_MIN_PANEL_SIZE=10', '-DROOT="."']
command += ['-DOG_BG_C=(Color){7,14,31,255}','-DOG_VIEWPORT_BG_C=(Color){7,14,31,255}','-DOG_VIEWPORT_TITLE_C=(Color){11,25,42,255}','-DOG_CMD_BAR_C=(Color){11,25,42,255}','-DOG_TEXT_C=(Color){225,239,247,255}','-DOG_HIGHLIGHT_C=(Color){34,211,238,255}']
<<<<<<< HEAD
<<<<<<< HEAD
command += sources + [str(ROOT/'frontend/bridge/cad.c'),str(ROOT/'frontend/bridge/wide.c'),str(ROOT/'frontend/bridge/identities.c'),str(ROOT/'frontend/bridge/layout.c'),str(ROOT/'frontend/bridge/catalogue.c'),str(ROOT/'frontend/bridge/populated-cabinet.c'),str(ROOT/'frontend/bridge/native-interaction.c'), str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
=======
command += sources + [str(ROOT/'frontend/bridge/cad.c'),str(ROOT/'frontend/bridge/wide.c'),str(ROOT/'frontend/bridge/identities.c'),str(ROOT/'frontend/bridge/layout.c'),str(ROOT/'frontend/bridge/catalogue.c'), str(ROOT/'frontend/bridge/populated-cabinet.c'), str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
>>>>>>> origin/main
=======
command += sources + [str(ROOT/'frontend/bridge/cad.c'),str(ROOT/'frontend/bridge/wide.c'),str(ROOT/'frontend/bridge/identities.c'),str(ROOT/'frontend/bridge/layout.c'),str(ROOT/'frontend/bridge/catalogue.c'), str(ROOT/'frontend/bridge/populated-cabinet.c'), str(adapter), str(SDK/'src/libraylib.web.a'), '-lm']
>>>>>>> origin/main
command += ['-sUSE_GLFW=3', '-sASYNCIFY', '-sALLOW_MEMORY_GROWTH=1', '-sFORCE_FILESYSTEM=1', '-sEXPORTED_RUNTIME_METHODS=["FS","ccall","cwrap"]', '-sEXIT_RUNTIME=0']
for folder in ['data', 'components', 'titleBlocks']:
    command += ['--preload-file', f'{VENDOR/folder}@/panelmaster/{folder}']
# The public upstream library names two extensible subpaths that are flat
# in the public example distribution. Mount aliases to the same verified bytes.
for name in ['DinRiel.mwc','WireDuct_25mm.mwc']:
    command += ['--preload-file',f'{VENDOR/"components/dist"/name}@/panelmaster/components/dist/extensibles/{name}']
command += ['--preload-file', f'{catalogue_assets}@/panelmaster/components/catalogue']
command += ['-o', str(OUT/'engine.js')]
subprocess.run(command, cwd=VENDOR, check=True)
# Own, reviewable native host files; original vendor UI remains the actual canvas.
<<<<<<< HEAD
<<<<<<< HEAD
for source_name, target_name in [('index.html','index.html'),('frame.css','frame.css'),('frame.js','frame.js'),('package.js','project-package.js'),('graph-review.js','graph-review.js'),('review-panel.js','review-panel.js'),('electrical-design.js','electrical-design.js'),('electrical-project.js','electrical-project.js'),('contact-editor.js','contact-editor.js'),('contact-panel.js','contact-panel.js'),('topology-editor.js','topology-editor.js'),('topology-panel.js','topology-panel.js'),('connections.js','connections.js'),('connections-panel.js','connections-panel.js'),('starter.js','starter.js'),('layout-tools.js','layout-tools.js'),('assignment-editor.js','assignment-editor.js'),('assignment-panel.js','assignment-panel.js'),('drainage-verification.js','drainage-verification.js'),('verification-artifacts.js','verification-artifacts.js'),('engineering-workflow.js','engineering-workflow.js'),('engineering-workflow.css','engineering-workflow.css'),('drainage-reference.json','drainage-reference.json'),('source-catalogue.js','source-catalogue.js'),('source-catalogue.css','source-catalogue.css'),('cabinet-views.js','cabinet-views.js'),('native-editing-guide.js','native-editing-guide.js')]:
=======
for source_name, target_name in [('index.html','index.html'),('frame.css','frame.css'),('frame.js','frame.js'),('package.js','project-package.js'),('graph-review.js','graph-review.js'),('review-panel.js','review-panel.js'),('electrical-design.js','electrical-design.js'),('electrical-project.js','electrical-project.js'),('contact-editor.js','contact-editor.js'),('contact-panel.js','contact-panel.js'),('topology-editor.js','topology-editor.js'),('topology-panel.js','topology-panel.js'),('connections.js','connections.js'),('connections-panel.js','connections-panel.js'),('starter.js','starter.js'),('layout-tools.js','layout-tools.js'),('assignment-editor.js','assignment-editor.js'),('assignment-panel.js','assignment-panel.js'),('drainage-verification.js','drainage-verification.js'),('verification-artifacts.js','verification-artifacts.js'),('engineering-workflow.js','engineering-workflow.js'),('engineering-workflow.css','engineering-workflow.css'),('drainage-reference.json','drainage-reference.json'),('source-catalogue.js','source-catalogue.js'),('source-catalogue.css','source-catalogue.css'),('panel-coordinator.js','panel-coordinator.js'),('cabinet-views.js','cabinet-views.js')]:
>>>>>>> origin/main
=======
for source_name, target_name in [('index.html','index.html'),('frame.css','frame.css'),('frame.js','frame.js'),('package.js','project-package.js'),('graph-review.js','graph-review.js'),('review-panel.js','review-panel.js'),('electrical-design.js','electrical-design.js'),('electrical-project.js','electrical-project.js'),('contact-editor.js','contact-editor.js'),('contact-panel.js','contact-panel.js'),('topology-editor.js','topology-editor.js'),('topology-panel.js','topology-panel.js'),('connections.js','connections.js'),('connections-panel.js','connections-panel.js'),('starter.js','starter.js'),('layout-tools.js','layout-tools.js'),('assignment-editor.js','assignment-editor.js'),('assignment-panel.js','assignment-panel.js'),('drainage-verification.js','drainage-verification.js'),('verification-artifacts.js','verification-artifacts.js'),('engineering-workflow.js','engineering-workflow.js'),('engineering-workflow.css','engineering-workflow.css'),('drainage-reference.json','drainage-reference.json'),('source-catalogue.js','source-catalogue.js'),('source-catalogue.css','source-catalogue.css'),('panel-coordinator.js','panel-coordinator.js'),('cabinet-views.js','cabinet-views.js')]:
>>>>>>> origin/main
    (OUT/target_name).write_bytes((ROOT/'frontend/bridge'/source_name).read_bytes())

(OUT/'source-catalogue.json').write_bytes((catalogue_assets/'catalogue.json').read_bytes())
source_commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
manifest = {'kind':'panelmaster-webassembly','source_commit':source_commit,'upstream_revision':'4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1','scope':'Development browser build; not complete service/release acceptance','files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file() and p.name!='build.json'}}
(OUT/'build.json').write_text(json.dumps(manifest, indent=2)+'\n')
print('Built actual PanelMaster browser candidate:', OUT)
