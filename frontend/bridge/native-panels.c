/* Independent native component palette + original live Inspector. No model,
 * dimensions, camera or canvas resize changes; floating viewport geometry only. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "origami.h"
#include "main.h"
#include "surfaces.h"
#include "cJSON.h"
extern void AdigunPersistentPaletteUpdate(OG_Viewport*);
extern void AdigunPersistentPaletteOverlay(OG_Viewport*);
extern void AdigunPersistentInspectorUI(OG_Viewport*,mu_Context*);
extern const char *pm_uuid_for_surface(Surface*);
static OG_Viewport *palette,*inspector;
static int wanted[2]={1,0},enabled=1,chosen=0,last_width,last_height,locale;
static Surface *last_surface;
static SurfaceTree *last_tree;
static char last_uuid[37];
static unsigned int selection_changes,automatic_opens;
static const char *headers[4][2]={{"Components","Inspector / Properties"},{"Bauteile","Inspektor / Eigenschaften"},{"Awon eya","Olusayeewo / Animọ"},{"Parts","Inspector / Properties"}};
static int initialized(void){
 if(palette&&inspector)return 1;if(!OG.defaultFont.texture.id||IsMouseButtonDown(MOUSE_LEFT_BUTTON))return 0;
 OG_Viewport *previous=OG.viewports.tail;
 palette=OG_InitViewport("Adigun_NativePalette",(Rectangle){12,168,270,300},1,1,true,false,false,NULL,&AdigunPersistentPaletteUpdate,NULL,NULL,&AdigunPersistentPaletteOverlay,NULL,NULL,NULL,NULL,NULL);
 inspector=OG_InitViewport("Adigun_NativeInspector",(Rectangle){12,168,270,300},1,1,true,false,false,NULL,NULL,NULL,NULL,NULL,NULL,NULL,&AdigunPersistentInspectorUI,NULL,NULL);
 if(!palette||!inspector)return 0;
 palette->updateAlways=true;palette->renderAlways=true;inspector->renderAlways=true;
 palette->resizable=false;inspector->resizable=false;
 if(previous)OG_SetViewportOnTop(previous);
 return 1;
}
static int workspace_visible(void){OG_Viewport *v=OG_GetViewportByName("Workspace");return v&&!v->hidden;}
static void layout(void){
 int w=GetScreenWidth(),h=GetScreenHeight(),top=h<420?78:168,bottom=h<420?54:88;
 int pw=w<760?w-24:270;if(pw>340&&w<760)pw=340;if(pw<120)pw=120;
 int ph=h-top-bottom-OG_VIEWPORT_TITLE_H;if(ph>460)ph=460;if(ph<36)ph=36;
 OG_Viewport *views[]={palette,inspector};
 for(int i=0;i<2;i++){
  OG_Viewport *v=views[i];v->pos=(Vector2){i?w-pw-12:12,top};
  if((int)v->size.width!=pw||(int)-v->size.height!=ph)OG_ResizeViewport(v,pw,ph);
  if(!v->header||strcmp(v->header,headers[locale][i]))OG_SetHeader(v,(char*)headers[locale][i]);
  v->hidden=!(enabled&&workspace_visible()&&wanted[i]&&(w>=760||chosen==i));
 }
 last_width=w;last_height=h;
}
void pm_native_panels_tick(void){
 if(!initialized())return;
 Surface *part=activeTree?activeTree->surfaceSelection[0]:NULL;
 if(part&&part==&activeTree->baseSurface)part=NULL;
 const char *id=part?pm_uuid_for_surface(part):"";
 if(enabled&&workspace_visible()&&(part!=last_surface||activeTree!=last_tree||strcmp(last_uuid,id))){
  selection_changes++;last_surface=part;last_tree=activeTree;snprintf(last_uuid,sizeof(last_uuid),"%s",id);
  if(part){wanted[1]=1;chosen=1;automatic_opens++;inspector->needsRedraw=true;}
 }
 layout();
}
EMSCRIPTEN_KEEPALIVE int pm_native_panel_show(int kind){
 if(kind<0||kind>1||!initialized())return 0;enabled=1;int index=kind==0?1:0;wanted[index]=1;chosen=index;layout();
 /* Explicit user activation may focus this panel. Automatic opening never does. */
 OG_Viewport *v=index?inspector:palette;OG_SetViewportOnTop(v);return !v->hidden;
}
EMSCRIPTEN_KEEPALIVE void pm_native_panels_close(void){
 wanted[0]=wanted[1]=0;
 if(palette)palette->hidden=true;if(inspector)inspector->hidden=true;
}
EMSCRIPTEN_KEEPALIVE int pm_native_panels_enable(int value){enabled=value?1:0;if(initialized())layout();return enabled;}
EMSCRIPTEN_KEEPALIVE int pm_native_panels_locale(int value){if(value<0||value>3)return 0;locale=value;if(initialized())layout();return 1;}
static void view_json(cJSON *root,const char *name,OG_Viewport *v){
 cJSON *j=cJSON_AddObjectToObject(root,name);if(!v)return;
 cJSON_AddBoolToObject(j,"visible",!v->hidden);cJSON_AddNumberToObject(j,"x",v->pos.x);cJSON_AddNumberToObject(j,"y",v->pos.y);cJSON_AddNumberToObject(j,"width",v->size.width);cJSON_AddNumberToObject(j,"height",-v->size.height+OG_VIEWPORT_TITLE_H);
 cJSON_AddStringToObject(j,"viewport",v->title);cJSON_AddStringToObject(j,"header",v->header?v->header:"");
 cJSON_AddNumberToObject(j,"ui_focus",v->ctx.focus);cJSON_AddNumberToObject(j,"number_edit",v->ctx.number_edit);
}
EMSCRIPTEN_KEEPALIVE const char *pm_native_panels_state(void){
 static char *output;free(output);output=NULL;cJSON *j=cJSON_CreateObject();
 cJSON_AddBoolToObject(j,"enabled",enabled);cJSON_AddBoolToObject(j,"narrow",GetScreenWidth()<760);cJSON_AddNumberToObject(j,"selection_changes",selection_changes);cJSON_AddNumberToObject(j,"automatic_opens",automatic_opens);
 cJSON_AddStringToObject(j,"selected_uuid",last_uuid);cJSON_AddStringToObject(j,"focused_viewport",OG.viewports.tail?OG.viewports.tail->title:"");
 cJSON_AddBoolToObject(j,"palette_wanted",wanted[0]);cJSON_AddBoolToObject(j,"inspector_wanted",wanted[1]);
 view_json(j,"palette",palette);view_json(j,"inspector",inspector);
 output=cJSON_PrintUnformatted(j);cJSON_Delete(j);return output?output:"{}";
}
