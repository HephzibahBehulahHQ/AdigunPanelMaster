/* Product-owned read-only inspection of actual in-memory native definitions.
 * Uses Apache-2.0 PanelMaster public Surface/Skin API; no filesystem reads. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "main.h"
#include "surfaces.h"
#include "cJSON.h"
extern const char *pm_uuid_for_surface(Surface *surface);
static const char *definition(Surface *s,const char *uuid,int tree_index) {
 static char *output; free(output); output=NULL;
 if(!s||s->skin.pointsQ<1||s->skin.pointsQ>10000||!s->skin.points||s->skin.lodsQ<1||s->skin.lodsQ>16||!s->skin.lods)return "";
 cJSON *j=cJSON_CreateObject(),*points=cJSON_AddArrayToObject(j,"points"),*lods=cJSON_AddArrayToObject(j,"lods");
 cJSON_AddStringToObject(j,"kind","adigun-loaded-native-definition");cJSON_AddNumberToObject(j,"version",1);
 cJSON_AddNumberToObject(j,"tree_index",tree_index);cJSON_AddStringToObject(j,"name",s->name);cJSON_AddNumberToObject(j,"x_mm",s->globalPos.x);cJSON_AddNumberToObject(j,"y_mm",s->globalPos.y);cJSON_AddNumberToObject(j,"rotation_deg",s->globalRotation);
 cJSON_AddStringToObject(j,"uuid",uuid);cJSON_AddStringToObject(j,"catalog_id",s->id);
 cJSON_AddNumberToObject(j,"type",s->type);cJSON_AddNumberToObject(j,"options",s->opts);
 cJSON_AddNumberToObject(j,"width_mm",s->size.x);cJSON_AddNumberToObject(j,"height_mm",s->size.y);
 cJSON_AddNumberToObject(j,"original_width_mm",s->ogSize.x);cJSON_AddNumberToObject(j,"original_height_mm",s->ogSize.y);
 cJSON_AddNumberToObject(j,"origin_x_mm",s->origin.x);cJSON_AddNumberToObject(j,"origin_y_mm",s->origin.y);
 cJSON_AddNumberToObject(j,"cutout_points",s->cutout.len);cJSON_AddNumberToObject(j,"cutout_rect_x_mm",s->cutout.rect.x);cJSON_AddNumberToObject(j,"cutout_rect_y_mm",s->cutout.rect.y);
 cJSON_AddNumberToObject(j,"left_cut_mm",s->leftCut);cJSON_AddNumberToObject(j,"right_cut_mm",s->rightCut);
 for(int i=0;i<s->skin.pointsQ;i++){if(!isfinite(s->skin.points[i].x)||!isfinite(s->skin.points[i].y))goto invalid;cJSON *p=cJSON_CreateArray();cJSON_AddItemToArray(points,p);cJSON_AddItemToArray(p,cJSON_CreateNumber(s->skin.points[i].x));cJSON_AddItemToArray(p,cJSON_CreateNumber(s->skin.points[i].y));}
 int total=0;for(int l=0;l<s->skin.lodsQ;l++){SkinLod *lod=&s->skin.lods[l];if(lod->linesQ<0||lod->linesQ>20000||!lod->lines||!isfinite(lod->zoom)||(total+=lod->linesQ)>20000)goto invalid;cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(lods,row);cJSON_AddNumberToObject(row,"zoom",lod->zoom);cJSON *lines=cJSON_AddArrayToObject(row,"lines");for(int i=0;i<lod->linesQ;i++){if(lod->lines[i].A<0||lod->lines[i].B<0||lod->lines[i].A>=s->skin.pointsQ||lod->lines[i].B>=s->skin.pointsQ)goto invalid;cJSON *line=cJSON_CreateArray();cJSON_AddItemToArray(lines,line);cJSON_AddItemToArray(line,cJSON_CreateNumber(lod->lines[i].A));cJSON_AddItemToArray(line,cJSON_CreateNumber(lod->lines[i].B));}}
 output=cJSON_PrintUnformatted(j);cJSON_Delete(j);return output?output:"";
 invalid:cJSON_Delete(j);return "";
}

EMSCRIPTEN_KEEPALIVE const char *pm_assembly_definition(const char *uuid) {
 if(!uuid||strlen(uuid)!=36)return "";
 for(int t=0;t<treeListQ;t++)for(int i=1;i<treeList[t]->surfacesQ;i++){
  Surface *s=treeList[t]->linearSurfaceTree[i];
  if(!strcmp(uuid,pm_uuid_for_surface(s))&&s->type==SURFACE_COMPONENT)return definition(s,uuid,t);
 }
 return "";
}
EMSCRIPTEN_KEEPALIVE const char *pm_assembly_base_definition(int tree_index) {
 if(tree_index<0||tree_index>=treeListQ)return "";
 return definition(&treeList[tree_index]->baseSurface,"",tree_index);
}
/* The root-generated workspace adapter skips only the original 2D workspace
 * Update while 3D owns its centre. Native panel UI, edits and Solver stay live. */
static int assembly_mode;
static Vector2 assembly_palette_point;
static int assembly_palette_valid;
static double assembly_palette_time;
EMSCRIPTEN_KEEPALIVE int pm_assembly_set_mode(int enabled){assembly_mode=enabled?1:0;assembly_palette_valid=0;return assembly_mode;}
int pm_assembly_mode_active(void){return assembly_mode;}
EMSCRIPTEN_KEEPALIVE const char *pm_assembly_native_camera(void){
 static char *output;free(output);output=NULL;OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return "";
 cJSON *j=cJSON_CreateObject();cJSON_AddNumberToObject(j,"offset_x",v->camera.offset.x);cJSON_AddNumberToObject(j,"offset_y",v->camera.offset.y);cJSON_AddNumberToObject(j,"target_x",v->camera.target.x);cJSON_AddNumberToObject(j,"target_y",v->camera.target.y);cJSON_AddNumberToObject(j,"rotation",v->camera.rotation);cJSON_AddNumberToObject(j,"zoom",v->camera.zoom);output=cJSON_PrintUnformatted(j);cJSON_Delete(j);return output?output:"";
}

/* Explicit source-back-bounds visualization plane target from actual 3D rays.
 * Only the two reviewed detailed source paths may use native palette drops.
 * Unsupported sources and stale/outside/parallel ray gestures never fall back
 * to the hidden 2D camera. No arbitrary file access or mounting compatibility. */
EMSCRIPTEN_KEEPALIVE int pm_assembly_palette_target(double x,double y,int valid){
 assembly_palette_valid=0;
 if(!assembly_mode||!valid||!isfinite(x)||!isfinite(y)||fabs(x)>100000||fabs(y)>100000)return 0;
 assembly_palette_point=(Vector2){x,y};assembly_palette_time=GetTime();assembly_palette_valid=1;return 1;
}
int pm_assembly_native_palette_point(const char *source_path,Vector2 *point){
 if(!assembly_mode)return 0;
 if(!point||!source_path||!assembly_palette_valid||GetTime()-assembly_palette_time>2)return -1;
 const char *allowed[]={
  "../components/detailed/APM_DETAIL_9b6167c7a185e5f7e8c0c65b9ddc6f01c572d89d.mwc",
  "../components/detailed/APM_DETAIL_53902cca41d787eaf4a7d83ca0e42e278e544232.mwc"
 };
 int accepted=0;for(int i=0;i<2;i++)if(!strcmp(source_path,allowed[i]))accepted=1;
 if(!accepted)return -1;
 *point=assembly_palette_point;return 1;
}

extern int pm_place_detailed_part(int choice,const char *expected_id);
extern void Solver(void);
EMSCRIPTEN_KEEPALIVE int pm_assembly_drop_detailed(int choice,const char *expected_id,int expected_tree){
 if(!assembly_mode||!assembly_palette_valid||GetTime()-assembly_palette_time>2||expected_tree<0||expected_tree>=treeListQ||activeTree!=treeList[expected_tree]||!expected_id)return 0;
 const char *ids[]={"APM_DETAIL_9b6167c7a185e5f7e8c0c65b9ddc6f01c572d89d","APM_DETAIL_53902cca41d787eaf4a7d83ca0e42e278e544232"};
 int accepted=0;for(int i=0;i<2;i++)if(!strcmp(expected_id,ids[i]))accepted=1;if(!accepted)return 0;
 Vector2 point=assembly_palette_point;assembly_palette_valid=0;
 if(!pm_place_detailed_part(choice,expected_id))return 0;
 Surface *part=activeTree->lastInsertedSurface;
 SetSurfaceGlobalPos(part,point);SetSurfaceGlobalRotation(part,0);SelectSurface(part,false,false);Solver();return 1;
}
