/* Original editable demo arrangement using only the pinned public native parts.
   Layout coordinates are instructional, not an electrical/thermal/fit approval. */
#include <emscripten/emscripten.h>
#include <string.h>
#include <stdio.h>
#include <math.h>
#include "loader.h"
#include "stickers.h"
#include "main.h"
#include "surfaces.h"
extern int pm_new_native(int choice);
extern int pm_place_catalog(int choice);
extern int pm_add_extensible(int kind,double x1,double y1,double x2,double y2);
extern int pm_move_selected(double x,double y,double rotation);
extern int pm_fit_view(void);
extern void Solver(void);

EMSCRIPTEN_KEEPALIVE int pm_activate_cabinet_view(int index) {
    if(index<0||index>=treeListQ||!treeList[index])return 0;
    activeTree=treeList[index];SelectSurface(&activeTree->baseSurface,false,false);
    Solver();pm_fit_view();return 1;
}

static int row(double y,int choice,int quantity,double spacing) {
    if(!pm_add_extensible(0,-160,y,160,y))return 0;
    Surface *rail=activeTree->lastInsertedSurface;
    for(int i=0;i<quantity;i++){
        SelectSurface(rail,false,false);
        if(!pm_place_catalog(choice))return 0;
        if(!pm_move_selected((i-(quantity-1)/2.0)*spacing,y,0))return 0;
    }
    return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_new_populated_cabinet(void) {
    if(treeListQ!=0||mainDocument.pagesQ>0||titleBlocksQ>0||stickers)return 0;
    const char *names[]={"MetalCabinet_500x600.mwt","DinRiel.mwc","WireDuct_25mm.mwc","Breaker2P.mwc","Relay.mwc","Controller_96x96mm.mwc","GreenSelectorWCollar_22mm.mwc"};
    char path[160];for(unsigned i=0;i<sizeof(names)/sizeof(names[0]);i++){
        snprintf(path,sizeof(path),"/panelmaster/components/dist/%s",names[i]);if(!FileExists(path))return 0;
    }
    if(!pm_new_native(0))return 0;
    /* A negative result means the newly created partial layout is retained;
       it must never be reported as a successful completed demo. */
    if(treeListQ!=4||strcmp(treeList[0]->baseSurface.name,"MountingPanel_0")||strcmp(treeList[1]->baseSurface.name,"DoorFrontView_0"))return -1;
    if(!row(-150,0,5,50)||!row(-10,1,7,40)||!row(130,1,5,50))return -1;
    if(!pm_add_extensible(1,-190,-240,-190,240)||!pm_add_extensible(1,190,-240,190,240)||!pm_add_extensible(1,-170,-230,170,-230)||!pm_add_extensible(1,-170,220,170,220))return -1;
    if(!pm_activate_cabinet_view(1)||!pm_place_catalog(3)||!pm_move_selected(0,-80,0))return -1;
    for(int i=0;i<3;i++){
        SelectSurface(&activeTree->baseSurface,false,false);
        if(!pm_place_catalog(2)||!pm_move_selected((i-1)*80,80,0))return -1;
    }
    return pm_activate_cabinet_view(0)?1:-1;
}

/* Duplicate one unanchored, source-backed leaf. Original source bytes are loaded
   again; the native creation hook assigns a new identity. No shared skin pointers. */
EMSCRIPTEN_KEEPALIVE int pm_duplicate_source_part(double dx,double dy) {
    if(!activeTree||activeTree->surfacesQ>=10000||!isfinite(dx)||!isfinite(dy)||fabs(dx)>10000||fabs(dy)>10000)return 0;
    Surface *source=activeTree->surfaceSelection[0];
    if(!source||!isfinite(source->globalPos.x)||!isfinite(source->globalPos.y)||!isfinite(source->globalRotation)||!isfinite(source->size.x)||!isfinite(source->size.y)||source->size.x<=0||source->size.y<=0||!isfinite(source->origin.x)||!isfinite(source->origin.y)||IsSurfaceBase(source)||source->type!=SURFACE_COMPONENT||source->children||IsSurfaceAnchored(source)||(source->opts&SURFACE_OPT_GENERIC)||source->leftCut||source->rightCut)return 0;
    if((source->opts&SURFACE_OPT_FIXED_X)&&dx!=0)return 0;
    if((source->opts&SURFACE_OPT_FIXED_Y)&&dy!=0)return 0;
    if(source->boundariesAnchors.top||source->boundariesAnchors.bottom||source->boundariesAnchors.left||source->boundariesAnchors.right||source->cutoutAnchors.top||source->cutoutAnchors.bottom||source->cutoutAnchors.left||source->cutoutAnchors.right)return 0;
    if(strncmp(source->sourcePath,"/panelmaster/",13)||strlen(source->sourcePath)>=OG_PATH_MAX||!FileExists(source->sourcePath))return 0;
    char path[OG_PATH_MAX],cwd[OG_PATH_MAX];snprintf(path,sizeof(path),"%s",source->sourcePath);snprintf(cwd,sizeof(cwd),"%s",GetWorkingDirectory());
    char *file=strrchr(path,'/');if(!file||!file[1])return 0;*file++='\0';
    if(!ChangeDirectory(path))return 0;
    SelectSurface(source->parent,false,false);int loaded=LoadSurface(file,NULL);ChangeDirectory(cwd);
    if(!loaded){SelectSurface(source,false,false);return 0;}
    Surface *copy=activeTree->lastInsertedSurface;
    if(!copy||copy==source||strcmp(copy->id,source->id)){if(copy&&copy!=source&&!IsSurfaceBase(copy))DeleteSurface(copy);SelectSurface(source,false,false);return 0;}
    copy->opts=source->opts;copy->size=source->size;copy->origin=source->origin;copy->skin.tint=source->skin.tint;copy->skin.label=source->skin.label;
    SetSurfaceGlobalRotation(copy,source->globalRotation);SetSurfaceGlobalPos(copy,(Vector2){source->globalPos.x+dx,source->globalPos.y+dy});
    Solver();SelectSurface(copy,false,false);return 1;
}

/* Centre a horizontal DIN rail's unanchored leaf components by their real native
   widths. Validate the whole group/fit before moving any instance. */
EMSCRIPTEN_KEEPALIVE int pm_arrange_selected_rail(double gap) {
    if(!activeTree||!isfinite(gap)||gap<0||gap>10000)return 0;
    Surface *rail=activeTree->surfaceSelection[0];
    if(!rail||rail->type!=SURFACE_EXTENSIBLE||strcmp(rail->id,"DinRiel")||fabs(rail->globalRotation)>0.001||!isfinite(rail->globalPos.x)||!isfinite(rail->globalPos.y)||!isfinite(rail->origin.x)||!isfinite(rail->size.x))return 0;
    int count=0;double width=0;
    for(Surface *s=rail->children;s;s=s->next){
        if(s->type!=SURFACE_COMPONENT||s->children||IsSurfaceAnchored(s)||(s->opts&SURFACE_OPT_FIXED_X)||fabs(s->globalRotation)>0.001||!isfinite(s->size.x)||s->size.x<=0||!isfinite(s->origin.x))return 0;
        width+=s->size.x;count++;
    }
    if(count<2)return 0;width+=gap*(count-1);
    if(!isfinite(width)||width>rail->size.x)return 0;
    double x=rail->globalPos.x-rail->origin.x-width/2;
    for(Surface *s=rail->children;s;s=s->next){SetSurfaceGlobalPos(s,(Vector2){x+s->size.x/2+s->origin.x,rail->globalPos.y});x+=s->size.x+gap;}
    Solver();return 1;
}
