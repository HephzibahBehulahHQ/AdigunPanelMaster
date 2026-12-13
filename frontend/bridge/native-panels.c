/* Independent native component palette + original live Inspector. No model,
 * dimensions, camera or canvas resize changes; floating viewport geometry only. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include "origami.h"
#include "main.h"
#include "surfaces.h"
#include "cJSON.h"
extern void AdigunPersistentPaletteMode(int);
extern void AdigunPersistentPaletteUI(OG_Viewport*,mu_Context*);
extern void AdigunTreePanelTab(int);
extern void AdigunPersistentPaletteUpdate(OG_Viewport*);
extern int AdigunPersistentPaletteDragging(void);
extern int AdigunPersistentExtensibleDrawing(void);
extern void AdigunPersistentPaletteCancel(void);
extern void AdigunPersistentPaletteOverlay(OG_Viewport*);
extern void AdigunPersistentInspectorUI(OG_Viewport*,mu_Context*);
extern const char *pm_uuid_for_surface(Surface*);
static OG_Viewport *palette,*inspector,*left_aux;
static int wanted[2]={1,0},enabled=1,chosen=0,locale;
static Surface *last_surface;
static SurfaceTree *last_tree;
static char last_uuid[37];
static unsigned int selection_changes,automatic_opens,frames;
static int last_shown[2],aux_wanted,aux_mode,last_aux_shown,palette_mode=1,right_override,slots_available=1;
static const char *aux_headers[4][3]={{"Tree List","Anchor List","Surface Tree"},{"Baumliste","Ankerliste","Flaechenbaum"},{"Akojo igi","Akojo anko","Igi oju"},{"Tree List","Anchor List","Surface Tree"}};
static const char *extensible_headers[4]={"DIN rails / ducts","DIN-Schienen / Kanaele","DIN rail / ona okun","DIN rails / ducts"};
static const char *headers[4][2]={{"Components","Inspector / Properties"},{"Bauteile","Inspektor / Eigenschaften"},{"Awon eya","Olusayeewo / Animọ"},{"Parts","Inspector / Properties"}};
static int initialized(void){
 if(palette&&inspector)return 1;if(!OG.defaultFont.texture.id||IsMouseButtonDown(MOUSE_LEFT_BUTTON))return 0;
 OG_Viewport *previous=OG.viewports.tail;
 palette=OG_InitViewport("Adigun_NativePalette",(Rectangle){12,168,270,300},1,1,true,false,false,NULL,&AdigunPersistentPaletteUpdate,NULL,NULL,&AdigunPersistentPaletteOverlay,NULL,NULL,&AdigunPersistentPaletteUI,NULL,NULL);
 inspector=OG_InitViewport("Adigun_NativeInspector",(Rectangle){12,168,270,300},1,1,true,false,false,NULL,NULL,NULL,NULL,NULL,NULL,NULL,&AdigunPersistentInspectorUI,NULL,NULL);
 left_aux=OG_GetViewportByName("Workspace_TreeView");if(!palette||!inspector)return 0;
 palette->updateAlways=true;palette->renderAlways=true;inspector->renderAlways=true;
 palette->resizable=false;inspector->resizable=false;
 if(previous)OG_SetViewportOnTop(previous);
 return 1;
}
static int workspace_visible(void){OG_Viewport *v=OG_GetViewportByName("Workspace");return v&&!v->hidden;}
static int native_chrome_top(void){
 int top=GetScreenHeight()<420?144:168;
 #ifdef __EMSCRIPTEN__
 double measured=EM_ASM_DOUBLE({
  var canvas=document.getElementById('canvas');
  if(!canvas)return 0;
  var bounds=canvas.getBoundingClientRect();
  if(bounds.height<=0)return 0;
  var bottom=0;
  var nodes=document.querySelectorAll('body > nav,#action-status');
  for(var i=0;i<nodes.length;i++){
   var rect=nodes[i].getBoundingClientRect();
   if(rect.width>0&&rect.height>0)bottom=Math.max(bottom,rect.bottom-bounds.top);
  }
  return bottom*$0/bounds.height+8;
 },GetScreenHeight());
 if(isfinite(measured)&&measured>top&&measured<=100000)top=(int)ceil(measured);
 #endif
 return top;
}
static void layout(void){
 int w=GetScreenWidth(),h=GetScreenHeight(),top=native_chrome_top(),bottom=h<420?54:88;
 int pw=w<760?w-24:270;if(pw>340&&w<760)pw=340;if(pw<120)pw=120;
 int available=h-top-bottom-OG_VIEWPORT_TITLE_H;slots_available=available>=36;int ph=available;if(ph>460)ph=460;if(ph<1)ph=1;
 OG_Viewport *views[]={palette,inspector};
 for(int i=0;i<2;i++){
  OG_Viewport *v=views[i];v->pos=(Vector2){i?w-pw-12:12,top};
  if((int)v->size.width!=pw||(int)-v->size.height!=ph)OG_ResizeViewport(v,pw,ph);
  char caption[320];Surface *selected=activeTree?activeTree->surfaceSelection[0]:NULL;const char *source_name=i&&selected?selected->name:"";size_t source_length=strlen(source_name);if(source_length>180){source_length=180;while(source_length&&((unsigned char)source_name[source_length]&0xc0)==0x80)source_length--;}snprintf(caption,sizeof(caption),"%s%s%.*s",i==0&&palette_mode==2?extensible_headers[locale]:headers[locale][i],i&&selected?" · ":"",(int)source_length,source_name);
  if(MeasureTextEx(OG.defaultFont,caption,OG_VIEWPORT_TITLE_H,1).x>pw-8){
   size_t length=strlen(caption);while(length&&MeasureTextEx(OG.defaultFont,caption,OG_VIEWPORT_TITLE_H,1).x>pw-26){length--;while(length&&((unsigned char)caption[length]&0xc0)==0x80)length--;caption[length]=0;}snprintf(caption+length,sizeof(caption)-length,"...");
  }
  if(!v->header||strcmp(v->header,caption))OG_SetHeader(v,caption);
  v->hidden=!(enabled&&workspace_visible()&&slots_available&&wanted[i]&&(i!=0||!aux_wanted)&&(i!=1||!right_override)&&(w>=760||(!right_override&&chosen==i)));last_shown[i]=!v->hidden;
 }
 if(left_aux){left_aux->resizable=false;left_aux->pos=(Vector2){12,top};if((int)left_aux->size.width!=pw||(int)-left_aux->size.height!=ph)OG_ResizeViewport(left_aux,pw,ph);if(!left_aux->header||strcmp(left_aux->header,aux_headers[locale][aux_mode]))OG_SetHeader(left_aux,(char*)aux_headers[locale][aux_mode]);left_aux->hidden=!(enabled&&workspace_visible()&&slots_available&&aux_wanted&&(w>=760||(!right_override&&chosen==0)));last_aux_shown=!left_aux->hidden;}
}
static int contains(OG_Viewport *v,Vector2 p){return v&&!v->hidden&&CheckCollisionPointRec(p,(Rectangle){v->pos.x,v->pos.y,v->size.width,-v->size.height+OG_VIEWPORT_TITLE_H});}
int pm_native_panel_fixed(OG_Viewport *v){return v==palette||v==inspector||v==left_aux;}
void pm_native_panels_tick(void){
 frames++;if(!initialized())return;
 if(enabled&&workspace_visible()){if(last_aux_shown&&left_aux&&left_aux->hidden)aux_wanted=0;if(last_shown[0]&&palette->hidden)wanted[0]=0;if(last_shown[1]&&inspector->hidden)wanted[1]=0;}
 /* Redirect original double-click/sidebar queues into the real RIGHT Inspector.
  * Tree/anchor/surface queues become the exclusive LEFT auxiliary view. */
 for(int i=0;i<5;i++){OG_Viewport *queued=OG.viewportsToShow[i];if(!queued)continue;if(!strcmp(queued->title,"Workspace_SidePanel")||!strcmp(queued->title,"Workspace_SidePanel_Tabs")){OG.viewportsToShow[i]=NULL;wanted[1]=1;chosen=1;}else if(queued==left_aux){OG.viewportsToShow[i]=NULL;aux_wanted=1;chosen=0;}}
 OG_Viewport *legacy=OG_GetViewportByName("Workspace_SidePanel"),*tabs=OG_GetViewportByName("Workspace_SidePanel_Tabs");if(legacy)legacy->hidden=true;if(tabs)tabs->hidden=true;
 if(OG.viewports.tail==legacy||OG.viewports.tail==tabs){OG_Viewport *main=OG_GetViewportByName("Workspace_Main");if(main&&!main->hidden)OG_SetViewportOnTop(main);}
 Surface *part=activeTree?activeTree->surfaceSelection[0]:NULL;
 if(part&&part==&activeTree->baseSurface)part=NULL;
 const char *id=part?pm_uuid_for_surface(part):"";
 if(enabled&&workspace_visible()&&!AdigunPersistentPaletteDragging()&&!IsMouseButtonDown(MOUSE_LEFT_BUTTON)&&!IsMouseButtonReleased(MOUSE_LEFT_BUTTON)&&(part!=last_surface||activeTree!=last_tree||strcmp(last_uuid,id))){
  selection_changes++;last_surface=part;last_tree=activeTree;snprintf(last_uuid,sizeof(last_uuid),"%s",id);
  if(part){wanted[1]=1;chosen=1;automatic_opens++;inspector->needsRedraw=true;}
 }
 layout();
}
EMSCRIPTEN_KEEPALIVE int pm_native_panel_show(int kind){
 if(kind<0||kind>5||!initialized())return 0;enabled=1;OG_Viewport *v;
 if(kind>=3){if(!left_aux)return 0;AdigunPersistentPaletteCancel();aux_mode=kind-3;aux_wanted=1;chosen=0;AdigunTreePanelTab(aux_mode);v=left_aux;}
 else if(kind==0){wanted[1]=1;chosen=1;v=inspector;}
 else{AdigunPersistentPaletteCancel();palette_mode=kind;AdigunPersistentPaletteMode(kind);aux_wanted=0;wanted[0]=1;chosen=0;v=palette;}
 layout();OG_SetViewportOnTop(v);return !v->hidden;
}
EMSCRIPTEN_KEEPALIVE void pm_native_panels_close(void){
 AdigunPersistentPaletteCancel();if(enabled){wanted[0]=wanted[1]=0;aux_wanted=0;}
 if(palette)palette->hidden=true;if(inspector)inspector->hidden=true;if(left_aux)left_aux->hidden=true;
 OG_Viewport *main=OG_GetViewportByName("Workspace_Main");if(main&&!main->hidden&&pm_native_panel_fixed(OG.viewports.tail))OG_SetViewportOnTop(main);
}
EMSCRIPTEN_KEEPALIVE int pm_native_panels_enable(int value){enabled=value?1:0;if(!enabled)AdigunPersistentPaletteCancel();if(initialized())layout();return enabled;}
EMSCRIPTEN_KEEPALIVE int pm_native_panels_locale(int value){if(value<0||value>3)return 0;locale=value;if(initialized())layout();return 1;}
static void view_json(cJSON *root,const char *name,OG_Viewport *v){
 cJSON *j=cJSON_AddObjectToObject(root,name);if(!v)return;
 cJSON_AddBoolToObject(j,"visible",!v->hidden);cJSON_AddNumberToObject(j,"x",v->pos.x);cJSON_AddNumberToObject(j,"y",v->pos.y);cJSON_AddNumberToObject(j,"width",v->size.width);cJSON_AddNumberToObject(j,"height",-v->size.height+OG_VIEWPORT_TITLE_H);
 cJSON *body=cJSON_AddObjectToObject(j,"body");cJSON_AddNumberToObject(body,"x",v->pos.x);cJSON_AddNumberToObject(body,"y",v->pos.y+OG_VIEWPORT_TITLE_H);cJSON_AddNumberToObject(body,"width",v->size.width);cJSON_AddNumberToObject(body,"height",-v->size.height);
 cJSON_AddStringToObject(j,"viewport",v->title);cJSON_AddStringToObject(j,"header",v->header?v->header:"");
 cJSON_AddNumberToObject(j,"ui_focus",v->ctx.focus);cJSON_AddNumberToObject(j,"number_edit",v->ctx.number_edit);cJSON_AddStringToObject(j,"number_edit_buffer",v->ctx.number_edit_buf);
}
/* Shared actual usable drawing bounds. No JSON parsing or model/camera edits. */
int pm_native_panels_centre_rect(Rectangle *out){
 if(!out)return 0;
 int w=GetScreenWidth(),h=GetScreenHeight();float left=12,right=w-12,top=native_chrome_top(),bottom=h-(h<420?54:88);
 if(palette&&!palette->hidden)left=palette->pos.x+palette->size.width+12;
 if(left_aux&&!left_aux->hidden)left=left_aux->pos.x+left_aux->size.width+12;
 if(inspector&&(!inspector->hidden||(right_override&&enabled&&slots_available&&workspace_visible())))right=inspector->pos.x-12;
 if(left>w)left=w;if(right<left)right=left;if(bottom<top)bottom=top;
 *out=(Rectangle){left,top,right-left,bottom-top};return out->width>0&&out->height>0;
}
static void centre_json(cJSON *root){
 Rectangle rect;pm_native_panels_centre_rect(&rect);cJSON *j=cJSON_AddObjectToObject(root,"centre");
 cJSON_AddNumberToObject(j,"x",rect.x);cJSON_AddNumberToObject(j,"y",rect.y);cJSON_AddNumberToObject(j,"width",rect.width);cJSON_AddNumberToObject(j,"height",rect.height);
}
EMSCRIPTEN_KEEPALIVE void pm_native_palette_cancel(void){AdigunPersistentPaletteCancel();}
EMSCRIPTEN_KEEPALIVE const char *pm_native_panels_state(void){
 static char *output;free(output);output=NULL;cJSON *j=cJSON_CreateObject();
 OG_Viewport *legacy=OG_GetViewportByName("Workspace_SidePanel"),*legacy_tabs=OG_GetViewportByName("Workspace_SidePanel_Tabs");cJSON_AddBoolToObject(j,"legacy_sidebar_visible",legacy&&!legacy->hidden);cJSON_AddBoolToObject(j,"legacy_sidebar_tabs_visible",legacy_tabs&&!legacy_tabs->hidden);
 cJSON_AddNumberToObject(j,"frames",frames);cJSON_AddBoolToObject(j,"enabled",enabled);cJSON_AddBoolToObject(j,"narrow",GetScreenWidth()<760);cJSON_AddBoolToObject(j,"slots_available",slots_available);cJSON_AddNumberToObject(j,"selection_changes",selection_changes);cJSON_AddNumberToObject(j,"automatic_opens",automatic_opens);
 Surface *selected=activeTree?activeTree->surfaceSelection[0]:NULL;cJSON_AddStringToObject(j,"selected_uuid",selected?pm_uuid_for_surface(selected):"");cJSON_AddStringToObject(j,"selected_name",selected?selected->name:"");cJSON_AddStringToObject(j,"focused_viewport",OG.viewports.tail?OG.viewports.tail->title:"");
 cJSON_AddBoolToObject(j,"palette_dragging",AdigunPersistentPaletteDragging());cJSON_AddBoolToObject(j,"extensible_drawing",AdigunPersistentExtensibleDrawing());cJSON_AddBoolToObject(j,"palette_wanted",wanted[0]);cJSON_AddBoolToObject(j,"inspector_wanted",wanted[1]);
 cJSON_AddBoolToObject(j,"right_reserved",right_override&&enabled&&slots_available&&workspace_visible());cJSON_AddNumberToObject(j,"palette_mode",palette_mode);cJSON_AddNumberToObject(j,"aux_mode",aux_mode);cJSON_AddBoolToObject(j,"aux_wanted",aux_wanted);view_json(j,"left_aux",left_aux);centre_json(j);view_json(j,"palette",palette);view_json(j,"inspector",inspector);
 output=cJSON_PrintUnformatted(j);cJSON_Delete(j);return output?output:"{}";
}

/* Read-only original Microui paint commands let acceptance tests locate real
 * controls without guessed offsets or calling a model-changing test helper. */
static const char *native_text(OG_Viewport *view){
 static char *output;free(output);output=NULL;cJSON *array=cJSON_CreateArray();
 if(view){mu_Command *cmd=NULL;int count=0;while(mu_next_command(&view->ctx,&cmd)&&count<1024){if(cmd->type!=MU_COMMAND_TEXT)continue;count++;cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(array,row);cJSON_AddStringToObject(row,"text",cmd->text.str);cJSON_AddNumberToObject(row,"x",view->pos.x+cmd->text.pos.x);cJSON_AddNumberToObject(row,"y",view->pos.y+OG_VIEWPORT_TITLE_H+cmd->text.pos.y);Vector2 size=MeasureTextEx(*(Font*)cmd->text.font,cmd->text.str,OG.defaultFontSize,2);cJSON_AddNumberToObject(row,"width",size.x);cJSON_AddNumberToObject(row,"height",size.y);}}
 output=cJSON_PrintUnformatted(array);cJSON_Delete(array);return output?output:"[]";
}

EMSCRIPTEN_KEEPALIVE const char *pm_native_inspector_text(void){return native_text(inspector);}
EMSCRIPTEN_KEEPALIVE const char *pm_native_palette_text(void){return native_text(palette);}
EMSCRIPTEN_KEEPALIVE const char *pm_native_left_aux_text(void){return native_text(left_aux);}

/* Called only by a genuine browser pointerdown/wheel on the native canvas,
 * before GLFW receives its matching compatibility event. Never on hover. */
EMSCRIPTEN_KEEPALIVE int pm_native_panels_pointer(double x,double y){
 if(!isfinite(x)||!isfinite(y)||x<0||y<0||x>GetScreenWidth()||y>GetScreenHeight()||!enabled||!workspace_visible()||OG.modalViewport||IsMouseButtonDown(MOUSE_LEFT_BUTTON)||IsMouseButtonDown(MOUSE_RIGHT_BUTTON)||IsMouseButtonDown(MOUSE_MIDDLE_BUTTON))return 0;
 if(!initialized())return 0;OG_Viewport *main=OG_GetViewportByName("Workspace_Main"),*root=OG_GetViewportByName("Workspace"),*tail=OG.viewports.tail;
 if(tail!=main&&tail!=root&&tail!=palette&&tail!=inspector&&tail!=left_aux)return 0;
 Vector2 mouse={x,y};OG_Viewport *target=contains(inspector,mouse)?inspector:contains(left_aux,mouse)?left_aux:contains(palette,mouse)?palette:main;
 if(!target||target->hidden)return 0;if(target!=tail)OG_SetViewportOnTop(target);return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_native_inspector_override(int value){right_override=value?1:0;if(initialized())layout();return right_override;}

EMSCRIPTEN_KEEPALIVE void pm_native_left_aux_close(void){aux_wanted=0;if(initialized()){layout();OG_Viewport *main=OG_GetViewportByName("Workspace_Main");if(OG.viewports.tail==left_aux&&main&&!main->hidden)OG_SetViewportOnTop(main);}}
