/* Exercises the actual imported CAD model/solver; no replacement math model or UI stubs. */
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "surfaces.h"
#include "main.h"

int treeListQ = 1;
SurfaceTree *treeList[TREELISTS_Q];
extern void Solver(void);
static void near(float got, float expected) {
    if (fabsf(got - expected) > 0.001f) {
        fprintf(stderr, "Native model mismatch: %.6f != %.6f\n", got, expected);
        abort();
    }
}
int main(void) {
    SurfaceTree tree = {0};
    treeList[0] = &tree;
    tree.baseSurface.tree = &tree;
    tree.baseSurface.size = (Vector2){500, 600};
    tree.surfacesQ = 1;
    Surface *parent = AddSurface(&tree.baseSurface, "parent", "Assembly", SURFACE_COMPONENT);
    Surface *child = AddSurface(parent, "child", "Device", SURFACE_COMPONENT);
    assert(parent && child);
    parent->pos = (Vector2){10, 20};
    parent->rotation = 90;
    child->pos = (Vector2){20, 0};
    Solver();
    near(child->globalPos.x, 10); near(child->globalPos.y, 40);
    near(child->globalRotation, 90);
    puts("PASS: native parent rotation and child physical coordinates");

    Anchor *left = AddAnchor(&tree, "LeftMost", ANCHOR_VERTICAL, 0);
    Anchor *right = AddAnchor(&tree, "RightMost", ANCHOR_VERTICAL, 0);
    Anchor *middle = AddAnchorCenter(left, right, "Middle");
    Anchor *offset = AddAnchorOffset(left, "Offset", 50);
    Anchor *mirror = AddAnchorMirror(offset, middle, "Mirror");
    Anchor *line = AddAnchor(&tree, "RailY", ANCHOR_HORIZONTAL, 0);
    assert(left && right && middle && offset && mirror && line);
    Solver();
    near(GetAnchorAbsValue(left), -250); near(GetAnchorAbsValue(right), 250);
    near(GetAnchorAbsValue(middle), 0); near(GetAnchorAbsValue(offset), -200);
    near(GetAnchorAbsValue(mirror), 200);
    puts("PASS: native base dimensions, offset, center and mirror constraints");

    parent->anchors[0] = offset;
    Surface *rail = AddSurface(&tree.baseSurface, "rail", "DIN rail", SURFACE_EXTENSIBLE);
    rail->size = (Vector2){1, 25};
    rail->anchors[0] = line; rail->anchors[1] = offset; rail->anchors[2] = mirror;
    rail->anchorAlign = ANCHOR_ALIGN_CENTER;
    Solver();
    near(parent->globalPos.x, -200); near(child->globalPos.x, -200);
    near(child->globalPos.y, 40); near(rail->size.x, 400);
    near(rail->size.y, 25); near(rail->globalPos.x, 0);
    offset->val = 75;
    Solver();
    near(parent->globalPos.x, -175); near(child->globalPos.x, -175);
    near(rail->size.x, 350); near(rail->size.y, 25);
    puts("PASS: actual anchor edits propagate to mounted children and extensible rail length");

    SetSurfaceGlobalRotation(child, 180);
    Solver(); near(child->globalRotation, 180);
    Vector2 before = child->globalPos;
    assert(ReparentSurface(child, &tree.baseSurface) == 0);
    Solver(); near(child->globalPos.x, before.x); near(child->globalPos.y, before.y);
    near(child->globalRotation, 180);
    puts("PASS: native reparenting preserves global position and rotation");
    assert(ReparentSurface(parent, rail) == 0);
    assert(ReparentSurface(rail, parent) == -5);
    assert(ReparentSurface(&tree.baseSurface, child) == -3);
    puts("PASS: native cycle and base-surface protections remain intact");
    /* The process owns the short-lived fixture. This is not a GUI/resource-lifecycle test. */
    return 0;
}
