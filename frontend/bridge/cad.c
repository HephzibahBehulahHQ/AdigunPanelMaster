/* AdigunPanel Master adapter around the original Apache-2.0 native engine. */
#include <emscripten/emscripten.h>
#include <math.h>
#include <stdlib.h>
#include "main.h"
#include "loader.h"
#include "surfaces.h"
#include "origami.h"
#include "cJSON.h"
extern void Solver(void);

EMSCRIPTEN_KEEPALIVE int pm_has_work(void) { return treeListQ > 0; }

EMSCRIPTEN_KEEPALIVE int pm_load_example(void) {
    /* Do not silently replace an existing user's drawing. */
    if (treeListQ != 0) return 0;
    if (!ChangeDirectory("/panelmaster")) return 0;
    if (!LoadPanelTemplate("components/dist/MetalCabinet_500x600.mwt", NULL)) return 0;
    Solver();
    OG_OpenViewportByName("Workspace");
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
