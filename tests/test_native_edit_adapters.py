"""Guard composed native source patches and actual native RGB serialization.

The compiled serializer test is not a WASM/GUI placement or save-reopen claim;
those remain the real-engine browser integration gate.
"""
from pathlib import Path
import hashlib,importlib.util,json,os,shutil,subprocess,tempfile,unittest
ROOT=Path(__file__).resolve().parents[1]
VENDOR=Path(os.environ.get('PANELMASTER_VENDOR_ROOT',str(ROOT/'vendor/panelmaster')))
spec=importlib.util.spec_from_file_location('native_edit_adapters',ROOT/'scripts/native_edit_build_adapters.py');adapters=importlib.util.module_from_spec(spec);spec.loader.exec_module(adapters)
BRIDGE=ROOT/'frontend/bridge'
def function(source,signature):
    start=source.index(signature);return source[start:source.index('\n}',start)+2]
class EditAdapterTests(unittest.TestCase):
    def test_context_enum_access_is_append_only_and_guarded(self):
        source=(VENDOR/'src/contextmenus.c').read_text();patched=adapters.adapt_contextmenus(source,BRIDGE)
        expected=source.replace('        newSurface->opts = srcSurface->opts;','        newSurface->opts = srcSurface->opts;\n        newSurface->skin.tint = srcSurface->skin.tint;',1)
        self.assertTrue(patched.startswith(expected));self.assertIn('native-edit-context.inc',patched)
        with self.assertRaises(ValueError):adapters.adapt_contextmenus(source.replace('static void RenameSurface(char *name){','changed'),BRIDGE)
        with self.assertRaises(ValueError):adapters.adapt_contextmenus(source+'\nint pm_edit_context_action;',BRIDGE)
    def test_saver_composes_existing_work_and_preserves_generic_logic(self):
        source=(VENDOR/'src/saver.c').read_text();composed='/* retained document adapter */\n'+source+'\n/* retained source adapter */';patched=adapters.adapt_saver(composed,BRIDGE)
        self.assertTrue(patched.startswith('/* retained document adapter */'));self.assertTrue(patched.endswith('/* retained source adapter */'))
        self.assertEqual(patched.count('AdigunSerializePartTint(j, s);'),1)
        block=function(source,'static cJSON *serializeSurface(Surface *s){');updated=function(patched,'static cJSON *serializeSurface(Surface *s){')
        self.assertEqual(updated.replace('    AdigunSerializePartTint(j, s);\n',''),block)
        with self.assertRaises(ValueError):adapters.adapt_saver(patched,BRIDGE)
        with self.assertRaises(ValueError):adapters.adapt_saver(source.replace('static cJSON *serializeSurface(Surface *s){','changed'),BRIDGE)
    def test_workspace_guard_only_changes_cancel_ownership_and_appends_reset(self):
        original=(VENDOR/'src/workspace.c').read_text();patched=adapters.adapt_workspace(original,BRIDGE)
        before=function(original,'void WorkspaceCancelDrawingExtensible(){');after=function(patched,'void WorkspaceCancelDrawingExtensible(){')
        for i in range(2):
            fixed=f'    if (drawingExtensiblePoints[{i}]) {{ free(drawingExtensiblePoints[{i}]); drawingExtensiblePoints[{i}] = NULL; }}'
            self.assertIn(fixed,after)
            after=after.replace(fixed,f'    if (drawingExtensiblePoints[{i}]) free(drawingExtensiblePoints[{i}]);')
        self.assertEqual(after,before)
        self.assertEqual(patched.rsplit('\n#include ',1)[0],original.replace(before,function(patched,'void WorkspaceCancelDrawingExtensible(){')))
        with self.assertRaises(ValueError):adapters.adapt_workspace(patched,BRIDGE)
    @unittest.skipUnless(shutil.which('cc'),'C compiler required for original workspace ownership proof')
    def test_compiled_native_cancel_reset_is_repeatable_and_modal_safe(self):
        source=adapters.adapt_workspace((VENDOR/'src/workspace.c').read_text(),BRIDGE)
        enum=source[source.index('typedef enum State{'):source.index('} State;')+8]
        program='#include <stdlib.h>\n#include <string.h>\n#include <assert.h>\n#include "surfaces.h"\n'+enum+'\nOG_Context OG={0};\nstatic State currentState;\nstatic Surface *targetSurface;\nstatic Anchor *targetAnchor;\nstatic Annotation *targetAnnotation;\nstatic Vector2 *drawingExtensiblePoints[2];\n'
        program+=function(source,'void WorkspaceCancelDrawingExtensible(){')+'\n#include '+json.dumps(str(BRIDGE/'native-edit-workspace.inc'))+'\n'
        program+='int main(void){Surface part={0},before=part;OG_Viewport modal={0};currentState=DRAWING_EXTENSIBLE;drawingExtensiblePoints[0]=calloc(1,sizeof(Vector2));drawingExtensiblePoints[1]=calloc(1,sizeof(Vector2));targetSurface=&part;assert(pm_edit_workspace_reset()==1);assert(currentState==IDLE_STATE&&!drawingExtensiblePoints[0]&&!drawingExtensiblePoints[1]&&!targetSurface);assert(pm_edit_workspace_reset()==1);currentState=MOVING_SURFACE_STATE;targetSurface=&part;OG.modalViewport=&modal;assert(pm_edit_workspace_reset()==0);assert(currentState==MOVING_SURFACE_STATE&&targetSurface==&part);OG.modalViewport=NULL;assert(pm_edit_workspace_reset()==1);assert(memcmp(&part,&before,sizeof(part))==0);return 0;}\n'
        with tempfile.TemporaryDirectory() as directory:
            c=Path(directory)/'ownership.c';exe=Path(directory)/'ownership';c.write_text(program)
            subprocess.run(['cc','-std=c11',*[ '-I'+str(VENDOR/p) for p in ['include','origami/include','libs/raylib_web']],str(c),'-o',str(exe)],check=True,capture_output=True)
            subprocess.run([str(exe)],check=True,capture_output=True)
    @unittest.skipUnless(shutil.which('cc'),'C compiler required for original serializer proof')
    def test_actual_original_serializer_retains_real_source_skin_and_opaque_rgb(self):
        surface_source=(VENDOR/'src/surfaces.c').read_text();saver=(VENDOR/'src/saver.c').read_text();saver=adapters.adapt_saver(saver,BRIDGE)
        original=VENDOR/'components/dist/Breaker2P.mwc';before=hashlib.sha256(original.read_bytes()).hexdigest()
        program='#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include "cJSON.h"\n#include "surfaces.h"\n'
        program+=function(surface_source,'bool IsSurfaceBase(Surface *s){')+'\n'+function(surface_source,'int GetSurfaceIndex(Surface *s){')+'\n'
        program+='#include '+json.dumps(str(BRIDGE/'native-edit-saver.inc'))+'\n'+function(saver,'static cJSON *serializeSurface(Surface *s){')+'\n'
        program+=r'''
int main(int argc,char **argv){
 if(argc!=2)return 1;FILE *f=fopen(argv[1],"rb");if(!f)return 2;fseek(f,0,SEEK_END);long n=ftell(f);rewind(f);char *raw=calloc(n+1,1);if(fread(raw,1,n,f)!=(size_t)n)return 3;fclose(f);cJSON *input=cJSON_Parse(raw);if(!input)return 4;
 SurfaceTree tree={0};Surface s={0};Surface *members[]={&tree.baseSurface,&s};tree.baseSurface.tree=&tree;tree.linearSurfaceTree=members;tree.surfacesQ=2;s.tree=&tree;s.parent=&tree.baseSurface;s.id=cJSON_GetObjectItem(input,"id")->valuestring;s.name="SourceBreaker";s.type=SURFACE_COMPONENT;s.size=(Vector2){cJSON_GetObjectItem(input,"width")->valuedouble,cJSON_GetObjectItem(input,"height")->valuedouble};s.pos=(Vector2){42,17};s.rotation=90;s.skin.tint=(Color){18,171,239,255};
 cJSON *points=cJSON_GetObjectItem(cJSON_GetObjectItem(input,"skin"),"points");s.skin.pointsQ=cJSON_GetArraySize(points);s.skin.points=calloc(s.skin.pointsQ,sizeof(Vector2));for(int i=0;i<s.skin.pointsQ;i++){cJSON *p=cJSON_GetArrayItem(points,i);s.skin.points[i]=(Vector2){cJSON_GetObjectItem(p,"x")->valuedouble,cJSON_GetObjectItem(p,"y")->valuedouble};}Vector2 *copy=malloc(s.skin.pointsQ*sizeof(Vector2));memcpy(copy,s.skin.points,s.skin.pointsQ*sizeof(Vector2));
 cJSON *out=serializeSurface(&s);if(!out||s.opts&SURFACE_OPT_GENERIC||memcmp(copy,s.skin.points,s.skin.pointsQ*sizeof(Vector2)))return 5;char *text=cJSON_PrintUnformatted(out);puts(text);free(text);cJSON_Delete(out);free(copy);free(s.skin.points);cJSON_Delete(input);free(raw);return 0;
}
'''
        with tempfile.TemporaryDirectory() as directory:
            temp=Path(directory);c=temp/'serializer.c';c.write_text(program);exe=temp/'serializer'
            includes=['include','origami/include','libs/raylib_web','libs/cjson']
            subprocess.run(['cc','-std=c11','-Werror=implicit-function-declaration',*[ '-I'+str(VENDOR/p) for p in includes],str(c),str(VENDOR/'libs/cjson/cJSON.c'),'-lm','-o',str(exe)],check=True,capture_output=True)
            result=json.loads(subprocess.run([str(exe),str(original)],check=True,capture_output=True,text=True).stdout)
        self.assertEqual(result['id'],'Breaker2P');self.assertEqual(result['name'],'SourceBreaker');self.assertEqual(result['color'],{'r':18,'g':171,'b':239});self.assertEqual(result['opts'],0);self.assertEqual(result['pos'],{'x':42,'y':17});self.assertEqual(result['rotation'],90);self.assertEqual(result['parent'],-1);self.assertAlmostEqual(result['size']['w'],35.400001525878906,places=4);self.assertEqual(before,hashlib.sha256(original.read_bytes()).hexdigest())
if __name__=='__main__':unittest.main()
