/* HB wide-canvas presentation of the original PanelMaster engine/model. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include "origami.h"
#include "raymath.h"
#include "main.h"
#include "workspace.h"
#include "cJSON.h"
extern void Solver(void);
extern void AdigunSidePanelTab(int tab);
extern void AdigunTreePanelTab(int tab);
extern int pm_native_panel_show(int);
extern int pm_native_panels_centre_rect(Rectangle*);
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
        inspectorSettings.enableGrid=1;inspectorSettings.gridSpacing=20;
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

/* Pace only offscreen texture repaint while an actual HTML graph editor is
   visible. Native update/input/compositing and frame clocks still run each RAF. */
static unsigned long repaint_full,repaint_cached,repaint_urgent;
static unsigned int repaint_reason;
static int repaint_review_active;
int pm_texture_repaint_due(void){
    static double last;static Vector2 mouse;static int previous_width,previous_height,previous_full;
    int review=0,native_focus=1;
#ifdef __EMSCRIPTEN__
    review=EM_ASM_INT({return document.querySelector('.graph-review:not([hidden])')?1:0;});
    native_focus=EM_ASM_INT({return document.activeElement===document.getElementById('canvas')?1:0;});
#endif
    repaint_review_active=review;
    double now=GetTime();Vector2 current=GetMousePosition();
    int width=GetScreenWidth(),height=GetScreenHeight();
    unsigned int reason=(!review?1:0)|(OG.modalViewport?2:0)|
        ((IsWindowResized()||width!=previous_width||height!=previous_height)?4:0);
    if(native_focus){
        if(current.x!=mouse.x||current.y!=mouse.y||GetMouseWheelMove()!=0)reason|=8;
        for(int button=0;button<7;button++)if(IsMouseButtonDown(button)||IsMouseButtonPressed(button)||IsMouseButtonReleased(button))reason|=8;
        for(int key=1;key<=348;key++)if(IsKeyDown(key)||IsKeyPressed(key)||IsKeyReleased(key))reason|=16;
    }
    for(OG_Viewport *v=OG.viewports.head;v;v=v->next)if(v->needsRedraw)reason|=32;
    mouse=current;previous_width=width;previous_height=height;repaint_reason=reason;
    /* On slow software GPUs a texture frame may already exceed 33ms. Still
       leave one cached composite between nonurgent full repaints, so the HTML
       editor receives headroom rather than consuming every RAF in textures. */
    if(reason||(!previous_full&&(now<last||now-last>=1.0/30.0-.001))){
        last=now;previous_full=1;repaint_full++;if(reason)repaint_urgent++;return 1;
    }
    previous_full=0;repaint_cached++;return 0;
}
/* Read-only observation of actual repaint decisions, never advances counters.
   Reason bits:1 nonreview,2 modal,4 resize,8 native mouse,16 native key,32 dirty. */
EMSCRIPTEN_KEEPALIVE const char *pm_texture_repaint_stats(void){
    static char out[240];snprintf(out,sizeof(out),"{\"full_frames\":%lu,\"cached_frames\":%lu,\"urgent_frames\":%lu,\"reason_mask\":%u,\"review_active\":%s}",repaint_full,repaint_cached,repaint_urgent,repaint_reason,repaint_review_active?"true":"false");return out;
}

/* The dot grid uses the same native camera/world coordinates as snapping. */
void pm_draw_grid(OG_Viewport *v) {
    if(!inspectorSettings.enableGrid || v->camera.zoom<=0) return;
    float step=inspectorSettings.gridSpacing;
    while(step*v->camera.zoom<16)step*=2;
    while(step*v->camera.zoom>40 && step>1)step/=2;
    float px=step*v->camera.zoom;
    float x0=fmodf(v->camera.offset.x-v->camera.target.x*v->camera.zoom,px);
    float y0=fmodf(v->camera.offset.y-v->camera.target.y*v->camera.zoom,px);
    for(float x=x0;x<v->size.width;x+=px)
        for(float y=y0;y<-v->size.height;y+=px)
            if(x>=0 && y>=0)DrawCircleV((Vector2){x,y},0.8f,(Color){37,75,103,230});
}

EMSCRIPTEN_KEEPALIVE int pm_show_panel(int kind) {
    if(kind<0 || kind>5)return 0;
    return pm_native_panel_show(kind);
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
    v->pos=(Vector2){fmaxf(72,fminf(w-pw-72,mouse.x+12)),fmaxf(top,fminf(h-ph-bottom,mouse.y+12))};
    if(v->hidden)OG_ToggleViewport(v);else OG_SetViewportOnTop(v);
    return !v->hidden;
}
EMSCRIPTEN_KEEPALIVE void pm_close_panels(void) {
    OG_CloseViewportByName("Workspace_SidePanel");OG_CloseViewportByName("Workspace_TreeView");
}
EMSCRIPTEN_KEEPALIVE void pm_toggle_grid(void){inspectorSettings.enableGrid=!inspectorSettings.enableGrid;}
EMSCRIPTEN_KEEPALIVE int pm_rotate_selected(void){
    if(!activeTree || !activeTree->surfaceSelection[0])return 0;
    Surface *part=activeTree->surfaceSelection[0];if(part==&activeTree->baseSurface)return 0;
    SetSurfaceGlobalRotation(part,part->globalRotation+90);Solver();return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_fit_view(void){
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v||!activeTree)return 0;
    Rectangle centre;if(!pm_native_panels_centre_rect(&centre))return 0;
    Camera2D axes=v->camera;axes.offset=(Vector2){0,0};axes.target=(Vector2){0,0};axes.zoom=1;
    float xmin=INFINITY,ymin=INFINITY,xmax=-INFINITY,ymax=-INFINITY;
    /* Actual solved source surfaces, including their source origin and world
       rotation. Project at unit zoom through raylib's own camera matrix. */
    for(int i=0;i<activeTree->surfacesQ;i++){
        Surface *s=activeTree->linearSurfaceTree[i];if(!s)return 0;
        for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){
            Vector2 world=Vector2Add(Vector2Rotate((Vector2){x*s->size.x*.5f-s->origin.x,y*s->size.y*.5f-s->origin.y},s->globalRotation*DEG2RAD),s->globalPos);
            Vector2 p=GetWorldToScreen2D(world,axes);
            if(!isfinite(p.x)||!isfinite(p.y))return 0;
            xmin=fminf(xmin,p.x);xmax=fmaxf(xmax,p.x);ymin=fminf(ymin,p.y);ymax=fmaxf(ymax,p.y);
        }
    }
    float w=xmax-xmin,h=ymax-ymin;if(!(w>0)||!(h>0))return 0;
    float zoom=fminf(centre.width/w,centre.height/h);
    float minimum=v->minZoom>0?v->minZoom:.02f;
    if(!isfinite(zoom)||zoom<minimum)return 0;
    float maximum=v->maxZoom>0?fminf(6,v->maxZoom):6;
    if(maximum<minimum)return 0;
    if(zoom>maximum)zoom=maximum;
    Vector2 position={v->pos.x,v->pos.y+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H)};
    Vector2 target_axes={(xmin+xmax)*.5f+(v->camera.offset.x+position.x-centre.x-centre.width*.5f)/zoom,
                         (ymin+ymax)*.5f+(v->camera.offset.y+position.y-centre.y-centre.height*.5f)/zoom};
    Vector2 target=GetScreenToWorld2D(target_axes,axes);
    if(!isfinite(target.x)||!isfinite(target.y))return 0;
    /* Commit only a complete finite fit; failed attempts preserve camera/model. */
    v->camera.zoom=zoom;v->camera.target=target;
    return 1;
}
EMSCRIPTEN_KEEPALIVE const char *pm_view_json(void){
    static char *out;free(out);out=NULL;
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return "{}";
    cJSON *j=cJSON_CreateObject();
    cJSON_AddNumberToObject(j,"width_px",v->size.width);cJSON_AddNumberToObject(j,"height_px",-v->size.height);
    cJSON_AddNumberToObject(j,"zoom",v->camera.zoom);cJSON_AddNumberToObject(j,"grid_mm",inspectorSettings.gridSpacing);
    Vector2 p=OG_GetMouseViewportPosition(v);cJSON_AddNumberToObject(j,"x_mm",p.x);cJSON_AddNumberToObject(j,"y_mm",p.y);
    OG_Viewport *side=OG_GetViewportByName("Workspace_SidePanel"),*tree=OG_GetViewportByName("Workspace_TreeView");
    OG_Viewport *palette=OG_GetViewportByName("Adigun_NativePalette"),*inspector=OG_GetViewportByName("Adigun_NativeInspector");
    cJSON_AddBoolToObject(j,"panels_open",(side && !side->hidden)||(tree && !tree->hidden)||(palette && !palette->hidden)||(inspector && !inspector->hidden));
    out=cJSON_PrintUnformatted(j);cJSON_Delete(j);return out;
}

/* Explicit diagnostic export: source geometry is intentionally absent from
   the compact viewport getter polled by HUDs and annotation tools. */
EMSCRIPTEN_KEEPALIVE const char *pm_fit_geometry_json(void){
    static char *out;free(out);out=NULL;
    cJSON *j=cJSON_CreateObject();
    /* Read-only source facts for projected-fit verification; no fabricated
       centred bounding rectangle or independent geometry model. */
    cJSON *facts=cJSON_AddArrayToObject(j,"fit_surfaces");
    if(activeTree)for(int i=0;i<activeTree->surfacesQ;i++){
        Surface *s=activeTree->linearSurfaceTree[i];if(!s)continue;
        cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(facts,row);
        cJSON_AddNumberToObject(row,"x",s->globalPos.x);cJSON_AddNumberToObject(row,"y",s->globalPos.y);
        cJSON_AddNumberToObject(row,"width",s->size.x);cJSON_AddNumberToObject(row,"height",s->size.y);
        cJSON_AddNumberToObject(row,"origin_x",s->origin.x);cJSON_AddNumberToObject(row,"origin_y",s->origin.y);
        cJSON_AddNumberToObject(row,"rotation",s->globalRotation);
    }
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
