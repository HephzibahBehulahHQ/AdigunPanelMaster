/* Original editable demo arrangement using only the pinned public native parts.
   Layout coordinates are instructional, not an electrical/thermal/fit approval. */
#include <emscripten/emscripten.h>
#include <string.h>
#include <stdio.h>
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
    if(treeListQ!=0)return 0;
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
