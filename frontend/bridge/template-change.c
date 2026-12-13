/* Reviewed, reversible base-template transition. Real original native geometry;
   live instance/tree/anchor pointers are retained, never re-imported as copies. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "main.h"
#include "surfaces.h"
#include "origami.h"
#include "cJSON.h"
#include "stickers.h"
extern int AdigunStageNativeTemplate(cJSON*,SurfaceTree**,int*);
extern char *AdigunSerializeLayoutContext(void);
extern const char *pm_snapshot(void);
extern const char *pm_instance_ids(void);
extern void Solver(void);
static const char *paths[]={"/panelmaster/components/dist/MetalCabinet_500x600.mwt","/panelmaster/components/dist/PlasticCabinet_400x500.mwt"};
static char *reviewContext,*reviewFile,*reviewGeometry;
static int reviewed=-1;
static void freeTree(SurfaceTree *t){
 if(!t)return;
 Anchor *a=t->anchors;while(a){Anchor *next=a->next;DeleteAnchorForced(a);a=next;}
 ClearSurfaceTree(t);ClearSurfaceSkin(&t->baseSurface.skin);free(t->baseSurface.id);free(t->baseSurface.name);free(t->linearSurfaceTree);free(t);
}
static cJSON *named(cJSON *rows,const char *name){cJSON *row; cJSON_ArrayForEach(row,rows){cJSON *n=cJSON_GetObjectItem(row,"name");if(cJSON_IsString(n)&&!strcmp(n->valuestring,name))return row;}return NULL;}
static void problem(cJSON *out,const char *code,const char *view){cJSON *r=cJSON_CreateObject();cJSON_AddItemToArray(out,r);cJSON_AddStringToObject(r,"code",code);cJSON_AddStringToObject(r,"view",view?view:"");}
static cJSON *preflight(cJSON *target){
 cJSON *issues=cJSON_CreateArray(),*rows=cJSON_GetObjectItem(target,"surfaces");
 if(!treeListQ)problem(issues,"empty_project",NULL);
 if(mainDocument.pagesQ||titleBlocksQ||stickers)problem(issues,"documents_or_media",NULL);
 if(ghostTree)problem(issues,"ghost_projection",NULL);
 if(!cJSON_IsArray(rows)||cJSON_GetArraySize(rows)<1||cJSON_GetArraySize(rows)>TREELISTS_Q){problem(issues,"invalid_template",NULL);return issues;}
 cJSON *row;cJSON_ArrayForEach(row,rows){
  cJSON *name=cJSON_GetObjectItem(row,"name"),*width=cJSON_GetObjectItem(row,"width"),*height=cJSON_GetObjectItem(row,"height"),*anchors=cJSON_GetObjectItem(row,"anchors");
  if(!cJSON_IsString(name)||!name->valuestring[0]||!cJSON_IsNumber(width)||!cJSON_IsNumber(height)){problem(issues,"invalid_template",NULL);return issues;}
  if(!cJSON_IsArray(anchors)){problem(issues,"invalid_template_anchors",NULL);return issues;}
 }
 for(int i=0;i<treeListQ;i++){
  SurfaceTree *t=treeList[i];row=named(rows,t->baseSurface.id);
  if(fabs(t->baseSurface.globalRotation)>0.001||fabs(t->baseSurface.origin.x)>0.001||fabs(t->baseSurface.origin.y)>0.001)problem(issues,"rotated_or_offset_part",t->baseSurface.id);
  if(!row){
   int work=t->surfacesQ!=1||t->anchorsQ!=4||t->annotations||strcmp(t->baseSurface.name,t->baseSurface.id)||t->baseSurface.skin.label.text[0];
   for(Anchor *a=t->anchors;a;a=a->next)if(!(a->opts&ANCHOR_OPT_FIXED_BY_ENGINE)||a->constraint!=ANCHOR_CONSTRAINT_NONE||a->refA||a->refB||a->refSurface)work=1;
   if(work)problem(issues,"removed_view_contains_work",t->baseSurface.id);
   continue;
  }
  cJSON *templateAnchors=cJSON_GetObjectItem(row,"anchors"),*definition;
  cJSON_ArrayForEach(definition,templateAnchors){
   cJSON *name=cJSON_GetObjectItem(definition,"name"),*type=cJSON_GetObjectItem(definition,"type"),*val=cJSON_GetObjectItem(definition,"val");
   if(!cJSON_IsString(name)||!cJSON_IsNumber(type)||!cJSON_IsNumber(val)){problem(issues,"invalid_template_anchors",t->baseSurface.id);continue;}
   Anchor *existing=GetAnchorByName(t,name->valuestring);
   if(!existing||!(existing->opts&ANCHOR_OPT_FIXED_BY_ENGINE)||existing->type!=type->valueint)problem(issues,"template_anchor_schema_mismatch",t->baseSurface.id);
  }
  for(Anchor *a=t->anchors;a;a=a->next)if((a->opts&ANCHOR_OPT_FIXED_BY_ENGINE)&&strcmp(a->name,"TopMost")&&strcmp(a->name,"BottomMost")&&strcmp(a->name,"LeftMost")&&strcmp(a->name,"RightMost")&&!named(templateAnchors,a->name))problem(issues,"template_anchor_schema_mismatch",t->baseSurface.id);
  double w=cJSON_GetObjectItem(row,"width")->valuedouble,h=cJSON_GetObjectItem(row,"height")->valuedouble;
  if(!(w>0&&h>0&&isfinite(w)&&isfinite(h)))problem(issues,"invalid_dimensions",t->baseSurface.id);
  for(Anchor *a=t->anchors;a;a=a->next)if(a->constraint!=ANCHOR_CONSTRAINT_NONE||a->refA||a->refB||a->refSurface)problem(issues,"constrained_anchor",t->baseSurface.id);
  for(int j=0;j<t->surfacesQ;j++){
   Surface *s=t->linearSurfaceTree[j];if(IsSurfaceBase(s))continue;
   if(fabs(s->globalRotation)>0.001||fabs(s->origin.x)>0.001||fabs(s->origin.y)>0.001){problem(issues,"rotated_or_offset_part",t->baseSurface.id);continue;}
   if(!isfinite(s->globalPos.x)||!isfinite(s->globalPos.y)||fabs(s->globalPos.x)+s->size.x/2>w/2+0.001||fabs(s->globalPos.y)+s->size.y/2>h/2+0.001)problem(issues,"part_outside_target",t->baseSurface.id);
   for(int a=0;a<3;a++)if(s->anchors[a]&&(s->anchors[a]->opts&ANCHOR_OPT_FIXED_BY_ENGINE))problem(issues,"part_attached_to_template_boundary",t->baseSurface.id);
  }
 }
 return issues;
}
EMSCRIPTEN_KEEPALIVE const char *pm_review_template_change(int choice){
 static char *result;free(result);result=NULL;free(reviewContext);reviewContext=NULL;free(reviewFile);reviewFile=NULL;free(reviewGeometry);reviewGeometry=NULL;reviewed=-1;
 cJSON *out=cJSON_CreateObject();cJSON_AddStringToObject(out,"kind","adigun-native-template-review");
 if(choice<0||choice>1){cJSON_AddBoolToObject(out,"allowed",0);goto done;}
 char *file=LoadFileText(paths[choice]);cJSON *target=file?cJSON_Parse(file):NULL;
 if(!target){if(file)UnloadFileText(file);cJSON_AddBoolToObject(out,"allowed",0);goto done;}
 cJSON *issues=preflight(target);cJSON_AddItemToObject(out,"issues",issues);int okay=cJSON_GetArraySize(issues)==0;
 cJSON_AddBoolToObject(out,"allowed",okay);cJSON_AddNumberToObject(out,"choice",choice);cJSON_AddStringToObject(out,"target_source",paths[choice]);
 cJSON_AddItemToObject(out,"target_views",cJSON_Duplicate(cJSON_GetObjectItem(target,"surfaces"),1));
 /* Skin vectors are large; only dimensions/names belong in visible review. */
 cJSON *v;cJSON_ArrayForEach(v,cJSON_GetObjectItem(out,"target_views")){cJSON_DeleteItemFromObject(v,"skin");}
 if(okay){reviewContext=AdigunSerializeLayoutContext();reviewFile=strdup(file);reviewGeometry=strdup(pm_snapshot());reviewed=choice;}
 cJSON_Delete(target);UnloadFileText(file);
 done:result=cJSON_PrintUnformatted(out);cJSON_Delete(out);return result;
}
/* Returns 1 committed, 0 rejected/stale, -1 rolled back after postcheck failure. */
EMSCRIPTEN_KEEPALIVE int pm_commit_template_change(void){
 if(reviewed<0||!reviewContext||!reviewFile||!reviewGeometry||strcmp(reviewGeometry,pm_snapshot()))return 0;
 char *current=AdigunSerializeLayoutContext();int stale=!current||strcmp(current,reviewContext);free(current);if(stale)return 0;
 char *file=LoadFileText(paths[reviewed]);if(!file||strcmp(file,reviewFile)){if(file)UnloadFileText(file);return 0;}UnloadFileText(file);
 cJSON *target=cJSON_Parse(reviewFile),*issues=preflight(target);int blocked=cJSON_GetArraySize(issues);cJSON_Delete(issues);if(blocked){cJSON_Delete(target);return 0;}
 SurfaceTree *staged[TREELISTS_Q]={0},*old[TREELISTS_Q]={0},*next[TREELISTS_Q]={0};int count=0,oldCount=treeListQ;
 if(!AdigunStageNativeTemplate(target,staged,&count)){for(int i=0;i<count;i++)freeTree(staged[i]);cJSON_Delete(target);return 0;}cJSON_Delete(target);
 memcpy(old,treeList,sizeof(old));Skin skins[TREELISTS_Q];Vector2 sizes[TREELISTS_Q],ogSizes[TREELISTS_Q];int matched[TREELISTS_Q];for(int i=0;i<TREELISTS_Q;i++)matched[i]=-1;
 const char *identityText=pm_instance_ids();char *ids=identityText?strdup(identityText):NULL;SurfaceTree *savedActive=activeTree;
 Anchor *changedAnchors[TREELISTS_Q*32];float anchorValues[TREELISTS_Q*32];int changedCount=0;
 for(int i=0;i<count;i++){
  next[i]=staged[i];for(int j=0;j<oldCount;j++)if(!strcmp(old[j]->baseSurface.id,staged[i]->baseSurface.id)){
   matched[i]=j;next[i]=old[j];skins[i]=old[j]->baseSurface.skin;sizes[i]=old[j]->baseSurface.size;ogSizes[i]=old[j]->baseSurface.ogSize;
   old[j]->baseSurface.skin=staged[i]->baseSurface.skin;old[j]->baseSurface.skin.surface=&old[j]->baseSurface;
   memset(&staged[i]->baseSurface.skin,0,sizeof(Skin));old[j]->baseSurface.size=staged[i]->baseSurface.size;old[j]->baseSurface.ogSize=staged[i]->baseSurface.ogSize;break;
  }
 }
 for(int i=0;i<count;i++)if(matched[i]>=0)for(Anchor *a=next[i]->anchors;a;a=a->next)if(a->opts&ANCHOR_OPT_FIXED_BY_ENGINE){
  Anchor *replacement=GetAnchorByName(staged[i],a->name);if(replacement&&changedCount<TREELISTS_Q*32){changedAnchors[changedCount]=a;anchorValues[changedCount++]=a->val;a->val=replacement->val;}
 }
 memcpy(treeList,next,sizeof(next));treeListQ=count;int activeFound=0;for(int i=0;i<count;i++)activeFound|=treeList[i]==savedActive;activeTree=activeFound?savedActive:treeList[0];Solver();
 /* IDs/parents/source are pointer-stable. Validate exact IDs before releasing rollback geometry. */
 const char *afterIDs=pm_instance_ids();int okay=ids&&afterIDs&&!strcmp(ids,afterIDs);free(ids);
 char *afterText=AdigunSerializeLayoutContext();cJSON *before=cJSON_Parse(reviewContext),*after=afterText?cJSON_Parse(afterText):NULL;free(afterText);
 cJSON *beforeTrees=cJSON_GetObjectItem(before,"surface_trees"),*afterTrees=cJSON_GetObjectItem(after,"surface_trees");
 if(!after)okay=0;
 for(int i=0;i<count&&okay;i++)if(matched[i]>=0){cJSON *a=named(beforeTrees,next[i]->baseSurface.id),*b=named(afterTrees,next[i]->baseSurface.id);if(!a||!b||!cJSON_Compare(a,b,1))okay=0;}
 if(!cJSON_Compare(cJSON_GetObjectItem(before,"instance_sources"),cJSON_GetObjectItem(after,"instance_sources"),1))okay=0;
 cJSON_Delete(before);cJSON_Delete(after);
 if(!okay){
  for(int i=0;i<count;i++)if(matched[i]>=0){SurfaceTree *t=old[matched[i]];ClearSurfaceSkin(&t->baseSurface.skin);t->baseSurface.skin=skins[i];t->baseSurface.size=sizes[i];t->baseSurface.ogSize=ogSizes[i];}
  for(int i=0;i<changedCount;i++)changedAnchors[i]->val=anchorValues[i];
  memcpy(treeList,old,sizeof(old));treeListQ=oldCount;activeTree=savedActive;Solver();for(int i=0;i<count;i++)freeTree(staged[i]);return -1;
 }
 for(int i=0;i<count;i++)if(matched[i]>=0){ClearSurfaceSkin(&skins[i]);freeTree(staged[i]);}
 for(int j=0;j<oldCount;j++){int kept=0;for(int i=0;i<count;i++)kept|=next[i]==old[j];if(!kept)freeTree(old[j]);}
 snprintf(templateSourcePath,OG_PATH_MAX,"%s",paths[reviewed]);currentAssemblyPath[0]='\0';reviewed=-1;return 1;
}
