/* Real original-engine extensibles and hierarchy. All coordinates are native mm. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include "main.h"
#include "surfaces.h"
#include "loader.h"
#include "origami.h"
#include "cJSON.h"
extern void Solver(void);
extern const char *pm_uuid_for_surface(Surface *surface);

static int endpoints(double x1,double y1,double x2,double y2) {
    if(!isfinite(x1)||!isfinite(y1)||!isfinite(x2)||!isfinite(y2))return 0;
    if(fabs(x1)>100000||fabs(y1)>100000||fabs(x2)>100000||fabs(y2)>100000)return 0;
    if((x1==x2)==(y1==y2))return 0;
    return hypot(x2-x1,y2-y1)>=1;
}
static Anchor *anchor(const char *label,AnchorType type,float value) {
    char *name=ResolveAnchorName((char *)label,activeTree);
    Anchor *result=AddAnchor(activeTree,name,type,value);free(name);return result;
}

EMSCRIPTEN_KEEPALIVE int pm_add_extensible(int kind,double x1,double y1,double x2,double y2) {
    if(!activeTree||kind<0||kind>2||!endpoints(x1,y1,x2,y2)||activeTree->surfacesQ>=10000||activeTree->anchorsQ>20000)return 0;
    const char *profiles[]={"DinRiel.mwc","WireDuct_25mm.mwc","CableTray_50mm.mwc"};
    char path[128];
    snprintf(path,sizeof(path),"/panelmaster/components/dist/%s",profiles[kind]);
    if(!FileExists(path))return 0;
    Surface *savedSurfaces[SURFACE_SELECTION_BUF_LEN];Anchor *savedAnchors[ANCHOR_SELECTION_BUF_LEN];
    memcpy(savedSurfaces,activeTree->surfaceSelection,sizeof(savedSurfaces));memcpy(savedAnchors,activeTree->anchorSelection,sizeof(savedAnchors));
    Surface *previous=activeTree->lastInsertedSurface;int count=activeTree->surfacesQ;
    int horizontal=y1==y2;
    Anchor *axis=anchor("LayoutAxis",horizontal?ANCHOR_HORIZONTAL:ANCHOR_VERTICAL,horizontal?y1:x1);
    Anchor *start=anchor("LayoutStart",horizontal?ANCHOR_VERTICAL:ANCHOR_HORIZONTAL,horizontal?x1:y1);
    Anchor *end=anchor("LayoutEnd",horizontal?ANCHOR_VERTICAL:ANCHOR_HORIZONTAL,horizontal?x2:y2);
    if(!axis||!start||!end)goto failed;
    SelectSurface(&activeTree->baseSurface,false,false);
    SelectAnchor(axis,false,false);SelectAnchor(start,true,false);SelectAnchor(end,true,false);
    /* LoadSurface records cwd + filename as its native source path. */
    char cwd[OG_PATH_MAX];snprintf(cwd,sizeof(cwd),"%s",GetWorkingDirectory());
    if(!ChangeDirectory("/panelmaster/components/dist"))goto failed;
    int ok=LoadSurface((char *)profiles[kind],NULL);
    ChangeDirectory(cwd);
    if(!ok||activeTree->surfacesQ!=count+1)goto failed;
    Solver();SelectSurface(activeTree->lastInsertedSurface,false,false);
    for(int i=0;i<ANCHOR_SELECTION_BUF_LEN;i++)activeTree->anchorSelection[i]=NULL;
    return 1;
failed:
    if(activeTree->surfacesQ>count&&activeTree->lastInsertedSurface!=previous)DeleteSurface(activeTree->lastInsertedSurface);
    DeleteAnchorForced(end);DeleteAnchorForced(start);DeleteAnchorForced(axis);
    activeTree->lastInsertedSurface=previous;
    memcpy(activeTree->surfaceSelection,savedSurfaces,sizeof(savedSurfaces));memcpy(activeTree->anchorSelection,savedAnchors,sizeof(savedAnchors));
    Solver();return 0;
}

EMSCRIPTEN_KEEPALIVE int pm_resize_extensible(double x1,double y1,double x2,double y2) {
    if(!activeTree||!endpoints(x1,y1,x2,y2))return 0;
    Surface *s=activeTree->surfaceSelection[0];
    if(!s||s->type!=SURFACE_EXTENSIBLE||!s->anchors[0]||!s->anchors[1]||!s->anchors[2])return 0;
    int horizontal=y1==y2;
    if((s->anchors[0]->type==ANCHOR_HORIZONTAL)!=horizontal)return 0;
    for(int i=0;i<3;i++)if(IsAnchorLocked(s->anchors[i]))return 0;
    SetAnchorAbsValue(s->anchors[0],horizontal?y1:x1);
    SetAnchorAbsValue(s->anchors[1],horizontal?fmin(x1,x2):fmin(y1,y2));
    SetAnchorAbsValue(s->anchors[2],horizontal?fmax(x1,x2):fmax(y1,y2));
    Solver();return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_attach_selected(const char *parent_uuid) {
    if(!activeTree||!parent_uuid||strlen(parent_uuid)!=36)return 0;
    Surface *s=activeTree->surfaceSelection[0],*parent=NULL;
    if(!s||IsSurfaceBase(s)||s->type!=SURFACE_COMPONENT||IsSurfaceAnchored(s))return 0;
    for(int i=0;i<activeTree->surfacesQ;i++){Surface *p=activeTree->linearSurfaceTree[i];if(strcmp(pm_uuid_for_surface(p),parent_uuid)==0){parent=p;break;}}
    if(!parent||parent->type!=SURFACE_EXTENSIBLE||strcmp(parent->id,"DinRiel")!=0||s->parent==parent)return 0;
    if(ReparentSurface(s,parent)!=0)return 0;
    s->opts&=~(SURFACE_OPT_FIXED_X|SURFACE_OPT_FIXED_Y);s->opts|=SURFACE_OPT_FIXED_Y;
    s->pos.y=0;s->rotation=0;Solver();return 1;
}

EMSCRIPTEN_KEEPALIVE const char *pm_layout_state(void) {
    static char *output;free(output);output=NULL;
    cJSON *root=cJSON_CreateObject();cJSON_AddStringToObject(root,"kind","adigun-native-layout");cJSON_AddNumberToObject(root,"version",1);cJSON_AddStringToObject(root,"units","mm");
    int active=-1;for(int i=0;i<treeListQ;i++)if(treeList[i]==activeTree)active=i;cJSON_AddNumberToObject(root,"active_tree",active);
    cJSON_AddStringToObject(root,"selected_uuid",activeTree&&activeTree->surfaceSelection[0]&&!IsSurfaceBase(activeTree->surfaceSelection[0])?pm_uuid_for_surface(activeTree->surfaceSelection[0]):"");
    cJSON *rows=cJSON_AddArrayToObject(root,"instances");
    for(int i=0;i<treeListQ;i++)for(int j=0;j<treeList[i]->surfacesQ;j++){
        Surface *s=treeList[i]->linearSurfaceTree[j];if(IsSurfaceBase(s))continue;
        cJSON *row=cJSON_CreateObject();cJSON_AddItemToArray(rows,row);
        cJSON_AddStringToObject(row,"uuid",pm_uuid_for_surface(s));cJSON_AddNumberToObject(row,"tree_index",i);cJSON_AddStringToObject(row,"name",s->name);cJSON_AddStringToObject(row,"catalog_id",s->id);cJSON_AddNumberToObject(row,"type",s->type);
        if(s->parent&&!IsSurfaceBase(s->parent))cJSON_AddStringToObject(row,"parent_uuid",pm_uuid_for_surface(s->parent));else cJSON_AddNullToObject(row,"parent_uuid");
        cJSON *anchors=cJSON_AddArrayToObject(row,"anchors");
        for(int k=0;k<3;k++)if(s->anchors[k]){cJSON *a=cJSON_CreateObject();cJSON_AddItemToArray(anchors,a);cJSON_AddStringToObject(a,"name",s->anchors[k]->name);cJSON_AddNumberToObject(a,"type",s->anchors[k]->type);cJSON_AddNumberToObject(a,"value_mm",GetAnchorAbsValue(s->anchors[k]));cJSON_AddBoolToObject(a,"locked",IsAnchorLocked(s->anchors[k]));}
    }
    output=cJSON_PrintUnformatted(root);cJSON_Delete(root);return output;
}

EMSCRIPTEN_KEEPALIVE const char *pm_layout_point(double x,double y,int to_world) {
    static char output[128];OG_Viewport *v=OG_GetViewportByName("Workspace_Main");
    if(!v||!isfinite(x)||!isfinite(y)||fabs(x)>1e7||fabs(y)>1e7)return "null";
    Vector2 offset={v->pos.x,v->pos.y+(v->noTitleBar?0:OG_VIEWPORT_TITLE_H)};
    Vector2 p=to_world?GetScreenToWorld2D((Vector2){x-offset.x,y-offset.y},v->camera):GetWorldToScreen2D((Vector2){x,y},v->camera);
    if(!to_world){p.x+=offset.x;p.y+=offset.y;}
    snprintf(output,sizeof(output),"{\"x\":%.9g,\"y\":%.9g}",p.x,p.y);return output;
}
