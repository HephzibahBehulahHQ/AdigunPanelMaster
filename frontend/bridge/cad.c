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
    return treeListQ > 0;
}

/* Browser presentation adapter only: original OG layout, Camera2D and renderer.
   No surface, anchor, hierarchy, solver or persisted-project state is changed. */
static int pm_canvas_focus = 0;
static int pm_camera_saved = 0;
static Camera2D pm_desktop_camera;
static float pm_left_split = 0.225f, pm_right_split = 0.79f;

/* External HTML actions do not pass through OG's native pointer dispatch.
   Explicitly invalidate its existing cached viewport textures after UI changes. */
EMSCRIPTEN_KEEPALIVE int pm_view_invalidate(void) {
    for (OG_Viewport *v = OG.viewports.head; v; v = v->next) v->needsRedraw = true;
    return 1;
}

EMSCRIPTEN_KEEPALIVE int pm_view_resize(int width, int height, int focus, int fit) {
    if (width < 160 || width > 4096 || height < 64 || height > 4096) return 0;
    if (GetScreenWidth() != width || GetScreenHeight() != height) SetWindowSize(width, height);
    OG_Viewport *host = OG_GetViewportByName("Workspace");
    OG_Viewport *main = OG_GetViewportByName("Workspace_Main");
    if (!host || !host->layout || !main || !main->container) return 0;
    OG_LayoutLine *left = main->container->lines[OG_LAYOUT_LINE_LEFT];
    OG_LayoutLine *right = main->container->lines[OG_LAYOUT_LINE_RIGHT];
    if (!pm_canvas_focus) {
        pm_left_split = left->t;
        pm_right_split = right->t;
    }
    if (focus && !pm_canvas_focus) {
        pm_desktop_camera = main->camera;
        pm_camera_saved = 1;
    } else if (!focus && pm_canvas_focus && pm_camera_saved) {
        main->camera.target = pm_desktop_camera.target;
        main->camera.zoom = pm_desktop_camera.zoom;
        main->camera.rotation = pm_desktop_camera.rotation;
    }
    pm_canvas_focus = focus != 0;
    host->pos = (Vector2){0, 20};
    host->size.width = (float)width;
    host->layout->size = (Vector2){(float)width, (float)(height - 40)};
    left->t = focus ? 0.005f : pm_left_split;
    right->t = focus ? 0.995f : pm_right_split;
    if (fit && focus && activeTree && activeTree->baseSurface.size.x > 0 && activeTree->baseSurface.size.y > 0) {
        float zoom = fminf((width * 0.99f) / (activeTree->baseSurface.size.x + 40),
                           (height - 40.0f) / (activeTree->baseSurface.size.y + 40));
        /* Original native zoom limits/renderer are retained. */
        main->camera.zoom = fmaxf(main->minZoom, fminf(main->maxZoom, zoom));
        main->camera.target = activeTree->baseSurface.globalPos;
    }
    pm_view_invalidate();
    return 1;
}

EMSCRIPTEN_KEEPALIVE const char *pm_view_snapshot(void) {
    static char *value = NULL;
    free(value); value = NULL;
    OG_Viewport *host = OG_GetViewportByName("Workspace");
    OG_Viewport *main = OG_GetViewportByName("Workspace_Main");
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "kind", "original-native-renderer-view");
    cJSON_AddNumberToObject(root, "screen_width", GetScreenWidth());
    cJSON_AddNumberToObject(root, "screen_height", GetScreenHeight());
    cJSON_AddBoolToObject(root, "focus", pm_canvas_focus);
    if (host && host->layout && main) {
        cJSON_AddNumberToObject(root, "layout_width", host->layout->size.x);
        cJSON_AddNumberToObject(root, "layout_height", host->layout->size.y);
        cJSON_AddNumberToObject(root, "x", main->pos.x);
        cJSON_AddNumberToObject(root, "y", main->pos.y + (main->noTitleBar ? 0 : OG_VIEWPORT_TITLE_H));
        cJSON_AddNumberToObject(root, "width", main->size.width);
        cJSON_AddNumberToObject(root, "height", -main->size.height);
        cJSON_AddNumberToObject(root, "zoom", main->camera.zoom);
        cJSON_AddNumberToObject(root, "target_x", main->camera.target.x);
        cJSON_AddNumberToObject(root, "target_y", main->camera.target.y);
        if (activeTree && activeTree->surfaceSelection[0]) {
            Vector2 point = GetWorldToScreen2D(activeTree->surfaceSelection[0]->globalPos, main->camera);
            cJSON_AddNumberToObject(root, "selected_screen_x", point.x);
            cJSON_AddNumberToObject(root, "selected_screen_y", point.y);
        }
    }
    value = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    return value;
}
