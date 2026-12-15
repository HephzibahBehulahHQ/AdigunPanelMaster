/* AdigunPanel Master adapter around the original Apache-2.0 native engine. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include "main.h"
#include "loader.h"
#include "surfaces.h"
#include "origami.h"
#include "cJSON.h"
#include "saver.h"
#include "stickers.h"
extern void Solver(void);
extern int pm_fit_view(void);
extern int pm_actual_size_view(void);

EMSCRIPTEN_KEEPALIVE int pm_has_work(void) { return treeListQ > 0; }

EMSCRIPTEN_KEEPALIVE int pm_new_native(int choice) {
    const char *templates[]={"components/dist/MetalCabinet_500x600.mwt", "components/dist/PlasticCabinet_400x500.mwt"};
    if (treeListQ != 0 || choice < 0 || choice > 1 || !ChangeDirectory("/panelmaster")) return 0;
    if (!LoadPanelTemplate((char *)templates[choice], NULL)) return 0;
    Solver(); OG_OpenViewportByName("Workspace"); pm_actual_size_view();
    return treeListQ > 0;
}

/* Explicit owner-authored footprint. No existing manufacturer template is
   resized or replaced. The normal native saver carries this source file. */
EMSCRIPTEN_KEEPALIVE int pm_new_authored_panel(double width, double height) {
    if (treeListQ != 0 || !isfinite(width) || !isfinite(height) ||
        width < 1 || height < 1 || width > 100000 || height > 100000) return 0;
    if (!ChangeDirectory("/panelmaster")) return 0;
    float w=(float)width,h=(float)height;
    char json[2048];
    int length=snprintf(json,sizeof(json),
        "{\"version\":0,\"surfaces\":[{\"name\":\"OwnerRectangularPanel_0\","
        "\"width\":%.9g,\"height\":%.9g,\"anchors\":[],\"skin\":{\"points\":["
        "{\"x\":%.9g,\"y\":%.9g},{\"x\":%.9g,\"y\":%.9g},"
        "{\"x\":%.9g,\"y\":%.9g},{\"x\":%.9g,\"y\":%.9g}],"
        "\"LOD\":[{\"zoom\":0,\"lines\":[{\"A\":0,\"B\":1},{\"A\":1,\"B\":2},"
        "{\"A\":2,\"B\":3},{\"A\":3,\"B\":0}]}]}}]}",
        w,h,-w/2,-h/2,w/2,-h/2,w/2,h/2,-w/2,h/2);
    if (length<=0 || length>=(int)sizeof(json) ||
        !SaveFileText("OwnerRectangularPanel.mwt",json) ||
        !LoadPanelTemplate("OwnerRectangularPanel.mwt",NULL)) return 0;
    Solver(); OG_OpenViewportByName("Workspace"); pm_actual_size_view();
    return treeListQ > 0;
}

EMSCRIPTEN_KEEPALIVE int pm_place_catalog(int choice) {
    const char *parts[]={"Breaker2P.mwc","Relay.mwc","GreenSelectorWCollar_22mm.mwc","Controller_96x96mm.mwc"};
    if (!activeTree || choice < 0 || choice > 3 || !ChangeDirectory("/panelmaster/components/dist")) return 0;
    Surface *parent=activeTree->surfaceSelection[0];
    if(!parent||parent->type!=SURFACE_EXTENSIBLE||strcmp(parent->id,"DinRiel")!=0)parent=&activeTree->baseSurface;
    SelectSurface(parent, false, false);
    if (!LoadSurface((char *)parts[choice], NULL)) return 0;
    Surface *part=activeTree->lastInsertedSurface;
    if (!part || part==&activeTree->baseSurface) return 0;
    if(parent==&activeTree->baseSurface)SetSurfaceGlobalPos(part,(Vector2){0,0});
    SelectSurface(part,false,false); Solver();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_load_example(void) {
    /* Do not silently replace an existing user's drawing. */
    if (treeListQ != 0) return 0;
    if (!ChangeDirectory("/panelmaster")) return 0;
    if (!LoadPanelTemplate("components/dist/MetalCabinet_500x600.mwt", NULL)) return 0;
    Solver();
    OG_OpenViewportByName("Workspace");
    pm_fit_view();
    return treeListQ > 0;
}

EMSCRIPTEN_KEEPALIVE const char *pm_snapshot(void) {
    static char *snapshot = NULL;
    free(snapshot); snapshot = NULL;
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "kind", "panelmaster-native-geometry");
    cJSON_AddNumberToObject(root, "version", 1);
    cJSON_AddStringToObject(root, "units", "mm");
    cJSON_AddBoolToObject(root, "library_loaded", componentsLib.tree != NULL && componentsLib.extensibles != NULL);
    cJSON *trees = cJSON_AddArrayToObject(root, "trees");
    for (int i=0; i<treeListQ; ++i) {
        SurfaceTree *tree = treeList[i];
        cJSON *entry = cJSON_CreateObject(); cJSON_AddItemToArray(trees, entry);
        cJSON_AddNumberToObject(entry, "tree_index", i);
        cJSON_AddNumberToObject(entry, "width_mm", tree->baseSurface.size.x);
        cJSON_AddNumberToObject(entry, "height_mm", tree->baseSurface.size.y);
        cJSON *surfaces = cJSON_AddArrayToObject(entry, "surfaces");
        for (int j=0; j<tree->surfacesQ; ++j) {
            Surface *s = tree->linearSurfaceTree[j];
            cJSON *item = cJSON_CreateObject(); cJSON_AddItemToArray(surfaces, item);
            cJSON_AddStringToObject(item, "id", s->id);
            cJSON_AddStringToObject(item, "name", s->name);
            cJSON_AddNumberToObject(item, "x_mm", s->globalPos.x);
            cJSON_AddNumberToObject(item, "y_mm", s->globalPos.y);
            cJSON_AddNumberToObject(item, "width_mm", s->size.x);
            cJSON_AddNumberToObject(item, "height_mm", s->size.y);
            cJSON_AddNumberToObject(item, "rotation_deg", s->globalRotation);
        }
        cJSON *anchors = cJSON_AddArrayToObject(entry, "anchors");
        for (Anchor *a=tree->anchors; a; a=a->next) {
            cJSON *item = cJSON_CreateObject(); cJSON_AddItemToArray(anchors, item);
            cJSON_AddStringToObject(item, "name", a->name);
            cJSON_AddNumberToObject(item, "value_mm", GetAnchorAbsValue(a));
            cJSON_AddBoolToObject(item, "locked", IsAnchorLocked(a));
        }
    }
    snapshot = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    return snapshot;
}

/* These adapters operate on the original engine model, never a JS imitation. */
EMSCRIPTEN_KEEPALIVE int pm_add_breaker(void) {
    if (!activeTree || !ChangeDirectory("/panelmaster/components/dist")) return 0;
    SelectSurface(&activeTree->baseSurface, false, false);
    if (!LoadSurface("Breaker2P.mwc", NULL)) return 0;
    Surface *part = activeTree->lastInsertedSurface;
    if (!part || part == &activeTree->baseSurface) return 0;
    SetSurfaceGlobalPos(part, (Vector2){0, 0});
    SelectSurface(part, false, false);
    Solver();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_move_selected(double x, double y, double rotation) {
    if (!activeTree || !isfinite(x) || !isfinite(y) || !isfinite(rotation)) return 0;
    Surface *part = activeTree->surfaceSelection[0];
    if (!part || part == &activeTree->baseSurface) return 0;
    SetSurfaceGlobalPos(part, (Vector2){x, y});
    SetSurfaceGlobalRotation(part, rotation);
    Solver();
    return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_rename_selected(const char *name) {
    if(!activeTree||!name||!name[0]||strlen(name)>128)return 0;
    Surface *part=activeTree->surfaceSelection[0];if(!part||IsSurfaceBase(part))return 0;
    return SetSurfaceName(part,(char*)name)==0;
}
EMSCRIPTEN_KEEPALIVE int pm_delete_selected(void) {
    if(!activeTree||!activeTree->surfaceSelection[0]||IsSurfaceBase(activeTree->surfaceSelection[0]))return 0;
    if(DeleteSurface(activeTree->surfaceSelection[0])!=0)return 0;
    for(int i=0;i<SURFACE_SELECTION_BUF_LEN;i++)activeTree->surfaceSelection[i]=NULL;
    Solver();return 1;
}

EMSCRIPTEN_KEEPALIVE const char *pm_save_project(void) {
    static unsigned sequence = 0;
    static char directory[128];
    char path[160];
    /* Panel-only packages first: attached documents/images require separate
       source-file lifecycle tests before enabling their browser packaging. */
    if (treeListQ == 0 || titleBlocksQ > 0 || mainDocument.pagesQ > 0 || stickers) return NULL;
    snprintf(directory, sizeof(directory), "/panelmaster/export_%u", ++sequence);
    if (MakeDirectory(directory) != 0) return NULL;
    snprintf(path, sizeof(path), "%s/project.mwa", directory);
    if (!SavePanelAssembly(path, NULL) || !FileExists(path)) return NULL;
    return directory;
}

EMSCRIPTEN_KEEPALIVE int pm_open_project(const char *filename) {
    /* Existing work is retained until replacement/rollback is implemented. */
    if (treeListQ != 0 || !filename || strlen(filename) > 100) return 0;
    if (strchr(filename, '/') || strchr(filename, '\\') || !IsFileExtension(filename, ".mwa")) return 0;
    if (!ChangeDirectory("/panelmaster/import")) return 0;
    if (!LoadAssembly((char *)filename, NULL)) return 0;
    Solver();
    OG_OpenViewportByName("Workspace");
    pm_actual_size_view();
    return treeListQ > 0;
}
