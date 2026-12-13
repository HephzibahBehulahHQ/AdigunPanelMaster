# Actual native edit tools — scoped integration contract

New files are isolated on feat/native-edit-tools from fix/native-workspace-menus. The industrial bank9cfc015 is frozen separately. Root owns shared row rendering, index/build and actual Studio/native integration gates; this increment does not edit those shared files.

## Audited capabilities

| Group | Genuine implementation | Guard / explicit limit |
|---|---|---|
| Select / pan | Original native selection; pointer pan calls actual Workspace_Main camera transform, accounts for viewport/CSS scaling | Pan is explicit mode; original selection receives events unchanged outside pan mode. Native modal blocks edits |
| Duplicate | Existing pm_duplicate_source_part reloads actual source geometry and receives a new native UUID | Source-backed non-generic leaf only; no global clipboard. Cut/copy/paste/undo/redo remain disabled |
| Rotate / delete / rename | Native SetSurfaceGlobalRotation/DeleteSurface and guarded original static RenameSurface | Context/selection/type/anchor/fixed-axis bounds. Delete may still be refused by original dependency checks |
| Format | Actual Skin.tint opaque RGB; original loader already restores optional color | Original saver persists tint ONLY for generic shapes. The composed guarded saver hook adds the same supported color object to source-backed instances. Tint stays disabled unless ADIGUN_EDIT_TINT_PERSISTENCE=1 is enabled after this hook |
| Pair alignment | Actual rotated native physical bounds; first selected moves to second, no resizing | Two live selected surfaces, first movable free non-generic leaf; no anchor/fixed-axis/cut geometry. Left/center-X/right/top/center-Y/bottom |
| Hierarchy / arrange | Original ReparentSurface preserves global position/rotation/UUID; sibling Shift Up/Down; original AlignChildren (ahead/behind, not misleadingly labeled left alignment); existing bounded DIN rail arrange | Cycle/selection guards; free leaf reparent; locks respected; source geometry never replaced with generated rectangles |
| Anchor tools | Native AnchorToggleLock and original FreeSurfaceContextMenu for selected surface reference | Engine-fixed/unsupported constraint anchors cannot be unlocked; removing a reference does not delete an anchor |
| Zoom | Actual native camera zoom, centered world point preserved;100%=native camera1; existing pm_fit_view | Zoom.02..20; no component dimension or project geometry changes |

## API for root's row

Load native-edit-tools.js after Module/canvas setup. `AdigunNativeEditTools.state()` returns `{ready, mode, actions, selected_uuid, selected_name, rgb, zoom, camera_x, camera_y, viewport_width, viewport_height, anchor_name, anchor_locked}` as available. Missing selections/actions are disabled, never fake success. `run(action,args)` returns true only for actual accepted operation. Input names stay canonical/UTF8,128bytes max; RGB is `#RRGGBB` or integer0..0xffffff; gap_mm defaults10 and is bounded0..1000.

Actions: select, pan, rename({name}), duplicate, rotateLeft, rotateRight, delete, tint({rgb}), alignLeft, alignCenterX, alignRight, alignTop, alignCenterY, alignBottom, reparentRoot, reparentPair, lockAnchor, unlockAnchor, releaseX, releaseY, shiftUp, shiftDown, childrenAhead({gap_mm}), childrenBehind({gap_mm}), arrangeRail({gap_mm}), zoomIn, zoomOut, zoom100, fit. `copy/cut/paste/undo/redo` are explicitly unavailable. `adigun-native-edit-change` carries `{action,ok,state}`. Existing native persistent editors and user text are preserved. Error-label codes have en/de/yo/pcm strings; root owns row labels/icons/tooltips and HB shell closure.

## Compose build patches, never edit pinned vendor

1. Add frontend/bridge/native-edit-tools.c to the existing browser C source list and copy native-edit-tools.js to output; load its script after native frame setup. Root supplies floating-row buttons against the action/status contract above.
2. Import `adapt_contextmenus` and `adapt_saver` from scripts/native_edit_build_adapters.py. Apply the context adapter to the original source copy, replacing only that source-list entry with the derived copy. The appended .inc can access audited original static actions through bounded enums; it exposes no arbitrary option strings or generic-shape creation.
3. Apply `adapt_saver` to the CURRENT composed derived saver string after existing document/source-preservation adapters. It validates the serializeSurface function and adds the opaque-RGB hook immediately before its anchors field; all other source/UUID/document bytes/logic remain intact. Do not replace the root's saver adapter wholesale.
4. Only after that guarded patch, add -DADIGUN_EDIT_TINT_PERSISTENCE=1. Without it C capability state keeps tint disabled. The original loader accepts this existing optional RGB field for source instances; retain existing strict archive/schema/colour range guards.
5. C exports pm_edit_state, pm_edit_command, pm_edit_pan are EMSCRIPTEN_KEEPALIVE. Context adapter function stays internal. Compile requires no new library, provider, runtime network or CAD SDK dependency.

## Proof status / remaining integration gate

JS syntax and original-header C syntax/type checks are local checks, not actual browser/native acceptance. The integration test must use the real compiled engine: new empty project, source part placement, disabled context checks, rename/rotate/duplicate (new UUID and retained source skin), two-selection align/reparent/cycle rejection, lock states, actual camera zoom/pan with unchanged layout snapshot, opaque tint on visible actual geometry, native ZIP export and fresh-tab reopen preserving RGB/UUID/source geometry. Check modal/touch/locale/short-screen context and unsuppressed browser errors. Root's actual compiled CI remains required before a usable tool claim.
