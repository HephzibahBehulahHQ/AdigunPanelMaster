/* SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 HB Elektroniker. Real native model/camera edits only. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "main.h"
#include "surfaces.h"
#include "workspace.h"
#include "origami.h"
#include "raymath.h"
#include "cJSON.h"
#ifndef ADIGUN_EDIT_TINT_PERSISTENCE
#define ADIGUN_EDIT_TINT_PERSISTENCE 0
#endif
extern void Solver(void);
extern int pm_edit_context_action(int,double,const char*);
extern int pm_edit_workspace_idle(void);
extern int pm_edit_workspace_reset(void);
extern int pm_duplicate_source_part(double,double);
extern int pm_delete_selected(void);
extern int pm_arrange_selected_rail(double);
extern int pm_fit_view(void);
extern const char *pm_uuid_for_surface(Surface*);
/* Public command enum: reflected in native-edit-tools.js/integration contract. */
enum { EDIT_RENAME=1,EDIT_DUPLICATE,EDIT_ROTATE_LEFT,EDIT_ROTATE_RIGHT,EDIT_DELETE,EDIT_TINT,
 EDIT_ALIGN_LEFT=10,EDIT_ALIGN_CENTER_X,EDIT_ALIGN_RIGHT,EDIT_ALIGN_TOP,EDIT_ALIGN_CENTER_Y,EDIT_ALIGN_BOTTOM,
 EDIT_REPARENT_ROOT=20,EDIT_REPARENT_PAIR,EDIT_LOCK_ANCHOR,EDIT_UNLOCK_ANCHOR,EDIT_RELEASE_X,EDIT_RELEASE_Y,
 EDIT_SHIFT_UP=30,EDIT_SHIFT_DOWN,EDIT_CHILDREN_AHEAD,EDIT_CHILDREN_BEHIND,EDIT_ARRANGE_RAIL,
 EDIT_ZOOM_IN=40,EDIT_ZOOM_OUT,EDIT_ZOOM_100,EDIT_FIT };
static Surface *selected(void){return activeTree?activeTree->surfaceSelection[0]:NULL;}
static int live_surface(Surface *s){if(!activeTree||!s)return 0;for(int i=0;i<activeTree->surfacesQ;i++)if(activeTree->linearSurfaceTree[i]==s)return 1;return s==&activeTree->baseSurface;}
static int ordinary(Surface *s){return live_surface(s)&&!IsSurfaceBase(s)&&s->type==SURFACE_COMPONENT&&!(s->opts&SURFACE_OPT_GENERIC)&&isfinite(s->globalPos.x)&&isfinite(s->globalPos.y)&&isfinite(s->globalRotation)&&isfinite(s->origin.x)&&isfinite(s->origin.y)&&isfinite(s->size.x)&&isfinite(s->size.y)&&s->size.x>0&&s->size.y>0;}
static int movable(Surface *s){return ordinary(s)&&!s->children&&!IsSurfaceAnchored(s)&&!(s->opts&(SURFACE_OPT_FIXED_X|SURFACE_OPT_FIXED_Y))&&!s->leftCut&&!s->rightCut;}
static int delete_ok(Surface *s){
    if(!ordinary(s)||s->children)return 0;
    int visited=0,dependent=0;
    for(Anchor *a=activeTree->anchors;a;a=a->next){
        if(++visited>20000)return 0;
        /* Original static dependency helper is refSurface==s for a leaf. */
        if(a->refSurface==s){
            if(++dependent>1024||IsAnchorReferencedByAnchor(a,treeList,treeListQ)||IsAnchorReferencedBySurface(a)||(a->opts&ANCHOR_OPT_FIXED_BY_ENGINE))return 0;
        }
    }
    return 1;
}
static int duplicate_ok(Surface *s){return ordinary(s)&&!s->children&&!IsSurfaceAnchored(s)&&!(s->opts&SURFACE_OPT_FIXED_X)&&!s->leftCut&&!s->rightCut&&!s->boundariesAnchors.top&&!s->boundariesAnchors.bottom&&!s->boundariesAnchors.left&&!s->boundariesAnchors.right&&!s->cutoutAnchors.top&&!s->cutoutAnchors.bottom&&!s->cutoutAnchors.left&&!s->cutoutAnchors.right&&s->size.x<9990&&strncmp(s->sourcePath,"/panelmaster/",13)==0&&FileExists(s->sourcePath);}
static int anchor_editable(Anchor *a){return a&&a->tree==activeTree&&!(a->opts&ANCHOR_OPT_FIXED_BY_ENGINE)&&(a->constraint==ANCHOR_CONSTRAINT_NONE||a->constraint==ANCHOR_CONSTRAINT_OFFSET||a->constraint==ANCHOR_CONSTRAINT_SURFACE);}
static int pair_ok(void){Surface *s=selected(),*r=activeTree?activeTree->surfaceSelection[1]:NULL;return movable(s)&&live_surface(r)&&s!=r&&isfinite(r->globalRotation)&&isfinite(r->globalPos.x)&&isfinite(r->globalPos.y)&&isfinite(r->size.x)&&isfinite(r->size.y)&&r->size.x>0&&r->size.y>0&&!r->leftCut&&!r->rightCut;}
static int reparent_ok(int root){Surface *s=selected(),*p=activeTree?(root?&activeTree->baseSurface:activeTree->surfaceSelection[1]):NULL;if(!movable(s)||!live_surface(p)||p==s||s->parent==p)return 0;int depth=0;for(Surface *q=p;q;q=q->parent){if(q==s||++depth>256)return 0;}return 1;}
static int children_ok(Surface *s){if(!live_surface(s)||!s->children||!isfinite(s->globalRotation)||!isfinite(s->globalPos.x)||!isfinite(s->globalPos.y)||fmodf(fabsf(s->globalRotation),90)>.001)return 0;int count=0;for(Surface *c=s->children;c;c=c->next)if(++count>256||!movable(c))return 0;return 1;}
static int rail_ok(Surface *r){if(!live_surface(r)||r->type!=SURFACE_EXTENSIBLE||strcmp(r->id,"DinRiel")||fabs(r->globalRotation)>.001)return 0;int count=0;double width=0;for(Surface *s=r->children;s;s=s->next){if(++count>256||!ordinary(s)||s->children||IsSurfaceAnchored(s)||(s->opts&SURFACE_OPT_FIXED_X)||fabs(s->globalRotation)>.001)return 0;width+=s->size.x;}return count>=2&&width+10*(count-1)<=r->size.x;}
static int view_ok(OG_Viewport *v){return v&&isfinite(v->camera.zoom)&&v->camera.zoom>0&&isfinite(v->camera.target.x)&&isfinite(v->camera.target.y)&&isfinite(v->camera.offset.x)&&isfinite(v->camera.offset.y)&&isfinite(v->camera.rotation)&&v->size.width>0&&v->size.height<0;}
static int allowed(int action){
    if(OG.modalViewport||!pm_edit_workspace_idle())return 0;
    Surface *s=selected();OG_Viewport *view=OG_GetViewportByName("Workspace_Main");
    switch(action){
      case EDIT_RENAME:return live_surface(s)&&!IsSurfaceBase(s);
      case EDIT_DUPLICATE:return duplicate_ok(s);
      case EDIT_ROTATE_LEFT:case EDIT_ROTATE_RIGHT:return movable(s);
      case EDIT_DELETE:return delete_ok(s);
      case EDIT_TINT:return ADIGUN_EDIT_TINT_PERSISTENCE&&ordinary(s);
      case EDIT_ALIGN_LEFT:case EDIT_ALIGN_CENTER_X:case EDIT_ALIGN_RIGHT:case EDIT_ALIGN_TOP:case EDIT_ALIGN_CENTER_Y:case EDIT_ALIGN_BOTTOM:return pair_ok();
      case EDIT_REPARENT_ROOT:return reparent_ok(1);case EDIT_REPARENT_PAIR:return reparent_ok(0);
      case EDIT_LOCK_ANCHOR:case EDIT_UNLOCK_ANCHOR:return activeTree&&anchor_editable(activeTree->anchorSelection[0]);
      case EDIT_RELEASE_X:return ordinary(s)&&s->anchors[0];case EDIT_RELEASE_Y:return ordinary(s)&&s->anchors[1];
      case EDIT_SHIFT_UP:return live_surface(s)&&!IsSurfaceBase(s)&&s->parent->children!=s;
      case EDIT_SHIFT_DOWN:return live_surface(s)&&!IsSurfaceBase(s)&&s->next;
      case EDIT_CHILDREN_AHEAD:case EDIT_CHILDREN_BEHIND:return children_ok(s);
      case EDIT_ARRANGE_RAIL:return rail_ok(s);
      case EDIT_ZOOM_IN:case EDIT_ZOOM_OUT:case EDIT_ZOOM_100:return view_ok(view);
      case EDIT_FIT:return view_ok(view)&&activeTree;
    }return 0;
}
static void bounds(Surface *s,double *v){
    v[0]=v[1]=INFINITY;v[2]=v[3]=-INFINITY;
    for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2){Vector2 p=Vector2Rotate((Vector2){x*s->size.x/2-s->origin.x,y*s->size.y/2-s->origin.y},s->globalRotation*DEG2RAD);p=Vector2Add(p,s->globalPos);v[0]=fmin(v[0],p.x);v[1]=fmin(v[1],p.y);v[2]=fmax(v[2],p.x);v[3]=fmax(v[3],p.y);}
}
EMSCRIPTEN_KEEPALIVE int pm_edit_command(int action,double value,const char *text){
    if(!isfinite(value)||!allowed(action))return 0;
    Surface *s=selected();
    if(action==EDIT_RENAME)return pm_edit_context_action(1,0,text);
    if(action==EDIT_DUPLICATE)return pm_duplicate_source_part(s->size.x+10,0);
    if(action==EDIT_DELETE)return pm_delete_selected();
    if(action==EDIT_ROTATE_LEFT||action==EDIT_ROTATE_RIGHT){SetSurfaceGlobalRotation(s,s->globalRotation+(action==EDIT_ROTATE_LEFT?-90:90));Solver();return 1;}
    if(action==EDIT_TINT){if(value<0||value>16777215||floor(value)!=value)return 0;unsigned rgb=(unsigned)value;s->skin.tint=(Color){rgb>>16,(rgb>>8)&255,rgb&255,255};return 1;}
    if(action>=EDIT_ALIGN_LEFT&&action<=EDIT_ALIGN_BOTTOM){double a[4],b[4];bounds(s,a);bounds(activeTree->surfaceSelection[1],b);int i=action-EDIT_ALIGN_LEFT;double dx=0,dy=0;if(i==0)dx=b[0]-a[0];if(i==1)dx=(b[0]+b[2]-a[0]-a[2])/2;if(i==2)dx=b[2]-a[2];if(i==3)dy=b[1]-a[1];if(i==4)dy=(b[1]+b[3]-a[1]-a[3])/2;if(i==5)dy=b[3]-a[3];if(!isfinite(dx)||!isfinite(dy)||fabs(s->globalPos.x+dx)>100000||fabs(s->globalPos.y+dy)>100000)return 0;SetSurfaceGlobalPos(s,(Vector2){s->globalPos.x+dx,s->globalPos.y+dy});Solver();return 1;}
    if(action==EDIT_REPARENT_ROOT||action==EDIT_REPARENT_PAIR){Surface *p=action==EDIT_REPARENT_ROOT?&activeTree->baseSurface:activeTree->surfaceSelection[1];int ok=ReparentSurface(s,p)==0;if(ok)Solver();return ok;}
    if(action==EDIT_LOCK_ANCHOR||action==EDIT_UNLOCK_ANCHOR){Anchor *a=activeTree->anchorSelection[0];int desired=action==EDIT_LOCK_ANCHOR;if(IsAnchorLocked(a)!=desired)AnchorToggleLock(a);Solver();return IsAnchorLocked(a)==desired;}
    if(action==EDIT_RELEASE_X||action==EDIT_RELEASE_Y){int ok=pm_edit_context_action(action==EDIT_RELEASE_X?4:5,0,NULL);if(ok)Solver();return ok;}
    if(action==EDIT_SHIFT_UP||action==EDIT_SHIFT_DOWN){return pm_edit_context_action(action==EDIT_SHIFT_UP?6:7,0,NULL);}
    if(action==EDIT_CHILDREN_AHEAD||action==EDIT_CHILDREN_BEHIND){int ok=pm_edit_context_action(action==EDIT_CHILDREN_AHEAD?2:3,value,NULL);if(ok)Solver();return ok;}
    if(action==EDIT_ARRANGE_RAIL)return value>=0&&value<=1000?pm_arrange_selected_rail(value):0;
    if(action==EDIT_FIT)return pm_fit_view();
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!v)return 0;
    float z=action==EDIT_ZOOM_100?1:v->camera.zoom*(action==EDIT_ZOOM_IN?1.25f:.8f);z=fmaxf(.02f,fminf(20,z));
    Vector2 center={v->size.width/2,-v->size.height/2},before=GetScreenToWorld2D(center,v->camera);v->camera.zoom=z;Vector2 after=GetScreenToWorld2D(center,v->camera);v->camera.target=Vector2Add(v->camera.target,Vector2Subtract(before,after));return 1;
}
EMSCRIPTEN_KEEPALIVE int pm_edit_set_tool(int mode){
    if(mode<0||mode>1||!OG_GetViewportByName("Workspace_Main"))return 0;
    return pm_edit_workspace_reset();
}
EMSCRIPTEN_KEEPALIVE int pm_edit_pan(double dx,double dy){
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");if(!view_ok(v)||OG.modalViewport||!pm_edit_workspace_idle()||!isfinite(dx)||!isfinite(dy)||fabs(dx)>10000||fabs(dy)>10000||!isfinite(v->camera.zoom)||v->camera.zoom<=0)return 0;
    Vector2 a=GetScreenToWorld2D((Vector2){0,0},v->camera),b=GetScreenToWorld2D((Vector2){dx,dy},v->camera),next=Vector2Subtract(v->camera.target,Vector2Subtract(b,a));if(!isfinite(next.x)||!isfinite(next.y)||fabs(next.x)>10000000||fabs(next.y)>10000000)return 0;v->camera.target=next;return 1;
}
EMSCRIPTEN_KEEPALIVE const char *pm_edit_state(void){
    static char *out;free(out);cJSON *j=cJSON_CreateObject(),*caps=cJSON_AddObjectToObject(j,"actions");
    const int commands[]={1,2,3,4,5,6,10,11,12,13,14,15,20,21,22,23,24,25,30,31,32,33,34,40,41,42,43};
    const char *names[]={"rename","duplicate","rotateLeft","rotateRight","delete","tint","alignLeft","alignCenterX","alignRight","alignTop","alignCenterY","alignBottom","reparentRoot","reparentPair","lockAnchor","unlockAnchor","releaseX","releaseY","shiftUp","shiftDown","childrenAhead","childrenBehind","arrangeRail","zoomIn","zoomOut","zoom100","fit"};
    for(unsigned i=0;i<sizeof(commands)/sizeof(commands[0]);i++)cJSON_AddBoolToObject(caps,names[i],allowed(commands[i]));
    const char *unsupported[]={"copy","cut","paste","undo","redo"};for(unsigned i=0;i<5;i++)cJSON_AddFalseToObject(caps,unsupported[i]);
    Surface *s=selected();cJSON_AddStringToObject(j,"selected_uuid",live_surface(s)?pm_uuid_for_surface(s):"");cJSON_AddStringToObject(j,"selected_name",live_surface(s)?s->name:"");
    if(ordinary(s))cJSON_AddNumberToObject(j,"rgb",((unsigned)s->skin.tint.r<<16)|((unsigned)s->skin.tint.g<<8)|s->skin.tint.b);
    cJSON_AddBoolToObject(j,"tint_persistence",ADIGUN_EDIT_TINT_PERSISTENCE!=0);
    OG_Viewport *v=OG_GetViewportByName("Workspace_Main");cJSON_AddBoolToObject(caps,"select",view_ok(v)&&!OG.modalViewport);cJSON_AddBoolToObject(caps,"pan",view_ok(v)&&!OG.modalViewport);if(v){cJSON_AddNumberToObject(j,"viewport_width",v->size.width);cJSON_AddNumberToObject(j,"viewport_height",-v->size.height);cJSON_AddNumberToObject(j,"zoom",v->camera.zoom);cJSON_AddNumberToObject(j,"camera_x",v->camera.target.x);cJSON_AddNumberToObject(j,"camera_y",v->camera.target.y);}
    if(activeTree&&activeTree->anchorSelection[0]){cJSON_AddStringToObject(j,"anchor_name",activeTree->anchorSelection[0]->name);cJSON_AddBoolToObject(j,"anchor_locked",IsAnchorLocked(activeTree->anchorSelection[0]));}
    out=cJSON_PrintUnformatted(j);cJSON_Delete(j);return out;
}
