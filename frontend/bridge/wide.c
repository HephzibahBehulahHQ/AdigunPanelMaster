/* HB wide-canvas presentation of the original PanelMaster engine/model. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "surfaces.h"
#include "origami.h"
#include "main.h"
#include "workspace.h"
#include "cJSON.h"
extern void Solver(void);
extern void AdigunSidePanelTab(int tab);
extern void AdigunTreePanelTab(int tab);
static int configured;

void pm_wide_view_tick(void) {
    OG_Viewport *root=OG_GetViewportByName("Workspace");
    OG_Viewport *main=OG_GetViewportByName("Workspace_Main");
    if (!root || !main || !root->layout) return;
    if (!configured) {
        OG_Layout *layout=root->layout;
        for (int i=0;i<layout->containersQ;i++) {
            OG_LayoutContainer *container=&layout->containers[i];
            OG_Viewport *v=container->v;
            if (!v) continue;
            if (v==main) {
                for(int side=0;side<4;side++)container->lines[side]=&layout->lines[side];
            } else {
                container->v=NULL;v->container=NULL;v->hidden=true;
                v->noTitleBar=false;v->resizable=true;v->renderAlways=true;
                OG_ResizeViewport(v,280,360);
            }
        }
        /* Remove inactive split lines as input targets, not merely their paint. */
        OG_LayoutContainer full=*main->container;
        layout->containers[0]=full;layout->containersQ=1;layout->linesQ=4;
        main->container=&layout->containers[0];
        root->noTitleBar=true;root->noBorder=true;root->hideCmd=true;root->resizable=false;
        main->renderAlways=true;
        main->UI=NULL;main->hideCmd=true;main->noBorder=true;
        inspectorSettings.enableGrid=1;inspectorSettings.gridSpacing=5;
        OG_OpenViewportByName("Workspace");
        configured=1;
    }
    int w=GetScreenWidth(),h=GetScreenHeight();
    root->pos=(Vector2){0,0};
    if(w>0 && h>0 && ((int)root->layout->size.x!=w || (int)root->layout->size.y!=h)) {
        root->layout->size=(Vector2){w,h};
        /* A layout viewport owns geometry but only paints its header. Keep
           its texture one pixel high so it cannot cover its child canvas. */
        OG_ResizeViewport(root,w,1);
    }
}

/* The dot grid uses the same native camera/world coordinates as snapping. */
void pm_draw_grid(OG_Viewport *v) {
    if(!inspectorSettings.enableGrid || v->camera.zoom<=0) return;
    float step=inspectorSettings.gridSpacing;
    if(!isfinite(step) || step<=0 || !isfinite(v->camera.zoom))return;
    while(step*v->camera.zoom<16)step*=2;
    while(step*v->camera.zoom>40 && step>1)step/=2;
    float px=step*v->camera.zoom;
    float x0=fmodf(v->camera.offset.x-v->camera.target.x*v->camera.zoom,px);
    float y0=fmodf(v->camera.offset.y-v->camera.target.y*v->camera.zoom,px);
    for(float x=x0;x<v->size.width;x+=px)
        for(float y=y0;y<-v->size.height;y+=px)
            if(x>=0 && y>=0)DrawRectangleV((Vector2){x-.8f,y-.8f},(Vector2){1.6f,1.6f},(Color){37,75,103,230});
}

EMSCRIPTEN_KEEPALIVE int pm_show_panel(int kind) {
    if(kind<0 || kind>5)return 0;
    const char *name=kind<3?"Workspace_SidePanel":"Workspace_TreeView";
    OG_Viewport *v=OG_GetViewportByName((char *)name);
    if(!v)return 0;
    if(kind<3)AdigunSidePanelTab(kind);else AdigunTreePanelTab(kind-3);
    const char *headers[]={"Properties","Components","DIN rails and ducts","Project trees","Anchors","Component hierarchy"};
    OG_SetHeader(v,(char*)headers[kind]);
    int w=GetScreenWidth(),h=GetScreenHeight();
    int pw=w<420?w-144:280; if(pw<140)pw=140;
    int top=h<420?70:168,bottom=h<420?64:128;
    int ph=h-top-bottom;if(ph>400)ph=400;if(ph<60)ph=60;
    OG_ResizeViewport(v,pw,ph);
    Vector2 mouse=GetMousePosition();
    if(kind==0 && activeTree && activeTree->surfaceSelection[0] && activeTree->surfaceSelection[0]!=&activeTree->baseSurface){
        Surface *part=activeTree->surfaceSelection[0];OG_Viewport *main=OG_GetViewportByName("Workspace_Main");
        Vector2 center=GetWorldToScreen2D(part->globalPos,main->camera);
        float radius=(hypotf(part->size.x,part->size.y)*0.5f+hypotf(part->origin.x,part->origin.y))*main->camera.zoom;
        mouse.x=center.x+radius;
        if(mouse.x+12+pw>w-72)mouse.x=center.x-radius-pw-24;
        mouse.y=center.y-ph*0.5f-12;
    }
    /* Match the owner-approved workspace: properties remain at the right,
       component/extensible palettes at the left. Never alter native geometry. */
    if(kind==0) v->pos=(Vector2){fmaxf(14,w-pw-14),top};
    else if(kind==1||kind==2) v->pos=(Vector2){14,top};
    else v->pos=(Vector2){fmaxf(72,fminf(w-pw-72,mouse.x+12)),fmaxf(top,fminf(h-ph-bottom,mouse.y+12))};
    if(v->hidden)OG_ToggleViewport(v);else OG_SetViewportOnTop(v);
    return !v->hidden;
}
/* Read-only native viewport geometry for real browser layout verification. */
EMSCRIPTEN_KEEPALIVE const char *pm_side_panel_state(void) {
    static char *output=NULL;free(output);output=NULL;
    OG_Viewport *v=OG_GetViewportByName("Workspace_SidePanel");
    if(!v)return "null";
    cJSON *root=cJSON_CreateObject();
    cJSON_AddBoolToObject(root,"visible",!v->hidden);
    cJSON_AddNumberToObject(root,"x",v->pos.x);
    cJSON_AddNumberToObject(root,"y",v->pos.y);
    cJSON_AddNumberToObject(root,"width",fabsf(v->size.width));
    cJSON_AddNumberToObject(root,"height",fabsf(v->size.height));
    cJSON_AddNumberToObject(root,"viewport_width",GetScreenWidth());
    cJSON_AddNumberToObject(root,"viewport_height",GetScreenHeight());
    output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output;
}
EMSCRIPTEN_KEEPALIVE void pm_close_panels(void) {
    OG_CloseViewportByName("Workspace_SidePanel");OG_CloseViewportByName("Workspace_TreeView");
}
/* The guide layer is a display preference. Keep all constraints intact. */
EMSCRIPTEN_KEEPALIVE int pm_anchor_guides(int enabled){
    if(enabled>=0)inspectorSettings.enableAnchors=!!enabled;
    return !!inspectorSettings.enableAnchors;
}
EMSCRIPTEN_KEEPALIVE void pm_toggle_grid(void){inspectorSettings.enableGrid=!inspectorSettings.enableGrid;}
EMSCRIPTEN_KEEPALIVE int pm_rotate_selected(void){
    if(!activeTree || !activeTree->surfaceSelection[0])return 0;
    Surface *part=activeTree->surfaceSelection[0];if(part==&activeTree->baseSurface)return 0;
    SetSurfaceGlobalRotation(part,part->globalRotation+90);Solver();return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_fit_view(void){
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v || !activeTree)return 0;
    float w=activeTree->baseSurface.size.x,h=activeTree->baseSurface.size.y;
    if(w<=0 || h<=0)return 0;
    float width=v->size.width,height=-v->size.height;
    /* Fit in the actual HUD clearance, retaining an 8% margin around the
       cabinet. A physical-size minimum zoom would crop tall/mobile views. */
    float left=width>=700?72:24,right=width-left;
    float top=height>=420?168:74,bottom=height-(height>=420?128:64);
    if(right<=left || bottom<=top)return 0;
    float zoom=fminf((right-left)*0.84f/w,(bottom-top)*0.84f/h);
    if(!isfinite(zoom)||zoom<=0)return 0;
    if(zoom>6)zoom=6;
    v->camera.zoom=zoom;
    v->camera.target=(Vector2){(v->camera.offset.x-(left+right)*0.5f)/zoom,
                             (v->camera.offset.y-(top+bottom)*0.5f)/zoom};
    return 1;
}
EMSCRIPTEN_KEEPALIVE const char *pm_view_json(void){
    static char *out;free(out);out=NULL;
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return "{}";
    cJSON *j=cJSON_CreateObject();
    cJSON_AddNumberToObject(j,"width_px",v->size.width);cJSON_AddNumberToObject(j,"height_px",-v->size.height);
    cJSON_AddNumberToObject(j,"zoom",v->camera.zoom/(96.0f/25.4f));cJSON_AddNumberToObject(j,"pixels_per_mm",v->camera.zoom);cJSON_AddNumberToObject(j,"grid_mm",inspectorSettings.gridSpacing);
    Vector2 p=OG_GetMouseViewportPosition(v);cJSON_AddNumberToObject(j,"x_mm",p.x);cJSON_AddNumberToObject(j,"y_mm",p.y);
    OG_Viewport *side=OG_GetViewportByName("Workspace_SidePanel"),*tree=OG_GetViewportByName("Workspace_TreeView");
    cJSON_AddBoolToObject(j,"panels_open",(side && !side->hidden)||(tree && !tree->hidden));
    out=cJSON_PrintUnformatted(j);cJSON_Delete(j);return out;
}

/* Browser shortcuts obey native input focus; typing into a native property
   field must never trigger a canvas command. */
EMSCRIPTEN_KEEPALIVE int pm_fit_key(void){
    OG_Viewport *main=OG_GetViewportByName("Workspace_Main");
    OG_Viewport *root=OG_GetViewportByName("Workspace");
    if(OG.modalViewport || (OG.viewports.tail!=main && OG.viewports.tail!=root))return 0;
    return pm_fit_view();
}

/* Browser properties form binds to the same selected native Surface. */
extern const char *pm_uuid_for_surface(Surface *surface);
EMSCRIPTEN_KEEPALIVE const char *pm_edit_selection(void){
 static char *out=NULL;free(out);out=NULL;
 Surface *s=activeTree?activeTree->surfaceSelection[0]:NULL;
 if(!s||s==&activeTree->baseSurface)return "null";
 cJSON *j=cJSON_CreateObject();cJSON_AddStringToObject(j,"uuid",pm_uuid_for_surface(s));
 cJSON_AddStringToObject(j,"name",s->name);cJSON_AddStringToObject(j,"id",s->id);
 cJSON_AddNumberToObject(j,"x",s->globalPos.x);cJSON_AddNumberToObject(j,"y",s->globalPos.y);
 cJSON_AddNumberToObject(j,"rotation",s->globalRotation);cJSON_AddNumberToObject(j,"width",s->size.x);cJSON_AddNumberToObject(j,"height",s->size.y);
 out=cJSON_PrintUnformatted(j);cJSON_Delete(j);return out;
}
EMSCRIPTEN_KEEPALIVE int pm_edit_properties(const char *uuid,const char *name,double x,double y,double rotation){
 Surface *s=activeTree?activeTree->surfaceSelection[0]:NULL;
 if(!s||s==&activeTree->baseSurface||!uuid||strcmp(uuid,pm_uuid_for_surface(s))||!name||!name[0]||strlen(name)>128||!isfinite(x)||!isfinite(y)||!isfinite(rotation)||fabs(x)>1e6||fabs(y)>1e6||fabs(rotation)>360000)return 0;
 /* Validate the name before changing geometry. Constraints still run in Solver. */
 if(strcmp(name,s->name)&&SetSurfaceName(s,(char*)name)!=0)return 0;
 SetSurfaceGlobalPos(s,(Vector2){x,y});SetSurfaceGlobalRotation(s,rotation);Solver();return 1;
}

/* Browser pointer capture keeps a genuine native drag alive across HUD/focus
   boundaries. Native anchors/solver/fixed axes retain authority. */
static Surface *pm_drag_surface;
static Vector2 pm_drag_delta;
static Vector2 pm_pointer_world(double x,double y){
 OG_Viewport *v=OG_GetViewportByName("Workspace_Main");
 return GetScreenToWorld2D((Vector2){x-v->pos.x,y-v->pos.y-(v->noTitleBar?0:OG_VIEWPORT_TITLE_H)},v->camera);
}
EMSCRIPTEN_KEEPALIVE int pm_begin_part_drag(double x,double y){
 if(!activeTree||!isfinite(x)||!isfinite(y))return 0;
 OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return 0;
 if(WorkspaceIsDrawingExtensible())return 0;
 const char *names[]={"Workspace_SidePanel","Workspace_TreeView"};
 for(int i=0;i<2;i++){OG_Viewport *panel=OG_GetViewportByName((char*)names[i]);if(panel&&!panel->hidden&&x>=panel->pos.x&&x<=panel->pos.x+fabsf(panel->size.width)&&y>=panel->pos.y&&y<=panel->pos.y+fabsf(panel->size.height)+OG_VIEWPORT_TITLE_H)return 0;}
 Vector2 p=pm_pointer_world(x,y);Surface *s=GetSurfaceAt(p,activeTree);
 if(!s||s==&activeTree->baseSurface){
  /* A 14 CSS-pixel pick tolerance helps narrow terminals at fitted scales.
     Only the hit target expands; source geometry/dimensions never change. */
  float best=14.0f/v->camera.zoom;
  for(int i=activeTree->surfacesQ-1;i>=0;i--){Surface *candidate=activeTree->linearSurfaceTree[i];if(candidate==&activeTree->baseSurface||candidate->type!=0||(candidate->opts&SURFACE_OPT_HIDDEN))continue;
   float angle=candidate->globalRotation*(3.14159265358979323846f/180.0f),dx=p.x-candidate->globalPos.x,dy=p.y-candidate->globalPos.y;
   float lx=cosf(angle)*dx+sinf(angle)*dy,ly=-sinf(angle)*dx+cosf(angle)*dy;
   float minx=-candidate->size.x/2-candidate->origin.x,miny=-candidate->size.y/2-candidate->origin.y;
   float distance=hypotf(fmaxf(fmaxf(minx-lx,lx-minx-candidate->size.x),0),fmaxf(fmaxf(miny-ly,ly-miny-candidate->size.y),0));
   if(distance<best){best=distance;s=candidate;}
  }
 }
 if(!s||s==&activeTree->baseSurface||s->type!=0)return 0;
 pm_drag_surface=s;pm_drag_delta=(Vector2){s->globalPos.x-p.x,s->globalPos.y-p.y};SelectSurface(s,false,false);return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_drag_part_to(double x,double y){
 if(!pm_drag_surface||!activeTree||!isfinite(x)||!isfinite(y))return 0;
 /* Selection changes/deletions cannot redirect a held drag to a different part. */
 Surface *s=NULL;for(int i=0;i<activeTree->surfacesQ;i++)if(activeTree->linearSurfaceTree[i]==pm_drag_surface)s=pm_drag_surface;
 if(!s||activeTree->surfaceSelection[0]!=s){pm_drag_surface=NULL;return 0;}
 Vector2 p=pm_pointer_world(x,y),original=s->pos;p.x+=pm_drag_delta.x;p.y+=pm_drag_delta.y;
 float grid=inspectorSettings.gridSpacing;if(grid>0){p.x=roundf(p.x/grid)*grid;p.y=roundf(p.y/grid)*grid;}
 SetSurfaceGlobalPos(s,p);
 if(s->opts&SURFACE_OPT_FIXED_X)s->pos.x=original.x;
 if(s->opts&SURFACE_OPT_FIXED_Y)s->pos.y=original.y;
 Solver();return 1;
}
EMSCRIPTEN_KEEPALIVE void pm_end_part_drag(void){pm_drag_surface=NULL;}
/* 100% is the CSS physical baseline, 96 px/inch, while model units stay mm. */
EMSCRIPTEN_KEEPALIVE int pm_actual_size_view(void){
 OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return 0;
 v->camera.zoom=96.0f/25.4f;v->camera.target=(Vector2){0,0};return 1;
}

/* Door elevation uses the same local origin, Blender axes and rotation as
   DrawSurfaceCutout. Project across the vertical hinge axis only once. */
#include "utils.h"
#include <stdio.h>
static int door_outlines=1;
EMSCRIPTEN_KEEPALIVE int pm_door_outlines(int enabled){
    if(enabled>=0)door_outlines=enabled!=0;
    return door_outlines;
}
static SurfaceTree *opposite_door(void){
    if(!activeTree)return NULL;
    Surface *base=&activeTree->baseSurface;
    const char *front="DoorFrontView_",*back="DoorBackView_";
    const char *name=base->name;
    if(!name)return NULL;
    int outside=strncmp(name,front,strlen(front))==0;
    if(!outside && strncmp(name,back,strlen(back))!=0)return NULL;
    const char *suffix=name+strlen(outside?front:back);
    if(!*suffix||strspn(suffix,"0123456789")!=strlen(suffix))return NULL;
    const char *other=outside?back:front;
    SurfaceTree *match=NULL;
    for(int i=0;i<treeListQ;i++){
        Surface *candidate=&treeList[i]->baseSurface;
        if(!candidate->name||strncmp(candidate->name,other,strlen(other))||
           strcmp(candidate->name+strlen(other),suffix))continue;
        if(match||candidate->size.x!=base->size.x||candidate->size.y!=base->size.y)return NULL;
        match=treeList[i];
    }
    return match;
}
static int door_contours(OG_Viewport *v,cJSON *report){
    SurfaceTree *pair=opposite_door();
    if(!pair)return 0;
    int count=0;
    for(int reverse=0;reverse<2;reverse++){
        SurfaceTree *tree=reverse?pair:activeTree;
        for(int i=0;i<tree->surfacesQ;i++){
            Surface *s=tree->linearSurfaceTree[i];
            if(s==&tree->baseSurface||s->type!=SURFACE_COMPONENT||(s->opts&SURFACE_OPT_HIDDEN))continue;
            float w=s->cutout.rect.x/2,h=s->cutout.rect.y/2;
            int rect=w>0&&h>0;
            if(!rect&&(!s->cutout.points||s->cutout.len<3))continue;
            int n=rect?4:s->cutout.len;
            if(n>10000||s->ogSize.x<=0||s->ogSize.y<=0)continue;
            Vector2 origin=Vector2RotateDegrees(s->origin,s->globalRotation);
            Vector2 corners[]={{-w,-h},{w,-h},{w,h},{-w,h}};
            Vector2 previous={0};
            cJSON *points=NULL;
            if(report){
                cJSON *entry=cJSON_CreateObject();
                cJSON_AddItemToArray(report,entry);
                cJSON_AddStringToObject(entry,"part",s->name);
                cJSON_AddBoolToObject(entry,"mirrored",reverse);
                points=cJSON_AddArrayToObject(entry,"points_mm");
            }
            for(int j=0;j<=n;j++){
                Vector2 p=rect?corners[j%n]:s->cutout.points[j%n];
                if(!(s->opts&SURFACE_OPT_GENERIC)){
                    p.x*=s->size.x/s->ogSize.x;
                    p.y*=s->size.y/s->ogSize.y;
                }
                p=Vector2RotateDegrees(BlenderToRaylib(p),s->globalRotation);
                p.x=(s->globalPos.x-origin.x+p.x)*(reverse?-1:1);
                p.y+=s->globalPos.y-origin.y;
                if(points&&j<n){
                    double xy[]={p.x,p.y};
                    cJSON_AddItemToArray(points,cJSON_CreateDoubleArray(xy,2));
                }
                if(v){
                    Vector2 next=GetWorldToScreen2D(p,v->camera);
                    if(j)DrawLineEx(previous,next,1.8f,reverse?(Color){247,193,84,255}:(Color){46,222,230,255});
                    previous=next;
                }
            }
            count++;
        }
    }
    return count;
}
void pm_draw_door_outlines(OG_Viewport *v){
    if(door_outlines)door_contours(v,NULL);
}
EMSCRIPTEN_KEEPALIVE const char *pm_door_profile(void){
    static char *output;
    free(output);
    cJSON *rows=cJSON_CreateArray();
    door_contours(NULL,rows);
    output=cJSON_PrintUnformatted(rows);
    cJSON_Delete(rows);
    return output;
}
