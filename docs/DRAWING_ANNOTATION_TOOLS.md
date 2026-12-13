# User-authored native drawing annotations

This increment adds actual drawing markup in the active native tree's physical
millimetre coordinate system. A rectangle/line/text record is a user drawing,
never a replacement electrical component, terminal, wire, SPICE device or vendor
model. Native geometry, UUIDs, hierarchy and source files stay with the native
engine. Drawing annotations have their own UUIDv4 identities and data contract.

## Root integration

Copy/load `drawing-annotation-model.js` before `drawing-annotations.js`, after
`frame.js`; load `drawing-annotations.css`. Compile
`drawing-annotation-input.c` with the original native application.

The guarded browser-derived **Workspace_Main Update only** must begin with
`if (pm_annotation_mode_active()) return;` (declare that function first). Combine
this with the real live-3D workspace guard if present. Never skip OG_UpdateFrame,
native component/Inspector callbacks, Solver or rendering. This mode prevents
native part manipulation while a markup gesture or its properties own input.

On a genuine annotation pointer gesture, `pm_annotation_claim_selection()`
selects the native base to clear the previously selected electrical part; it
does not modify geometry or identity. This prevents a second Delete after a
markup deletion from unexpectedly deleting a previously selected native part.
It rejects native modal contexts. Before entering drawing mode, the UI calls
the actual native EditTools select action to cancel a native gesture safely.

The module uses actual `pm_layout_point` for screen/world conversion, including
native camera pan/zoom. It does not derive millimetres from CSS pixels. A small
read-only `pm_annotation_context` returns the actual active tree name/index;
published engines lacking it can supply context for viewing through the older
native snapshot API. **Drawing is disabled unless the real compiled annotation
mode and selection APIs exist.** There is no mocked or unguarded drawing path.

Root toolbar shape controls must be the genuine buttons
`native-draw-line`, `native-draw-arrow`, `native-draw-rectangle`,
`native-draw-ellipse`, `native-draw-diamond`, `native-draw-text`,
`native-draw-freehand`, each with `data-drawing-action`. Shared edit buttons use
`data-editor-action` matching their command. They dispatch to
`AdigunDrawingAnnotations` before native part commands when `handles(action)` is
true. Never let a native Delete act on an underlying part while markup owns the
selection.

## API and selection ownership

`AdigunDrawingAnnotations` exposes:

- `run(action, args)` and `state().actions` for select, all seven shapes,
  annotation-only undo/redo/copy/cut/paste/duplicate/delete, quarter rotation,
  lock/unlock, six alignments, tint, exportSVG/exportJSON.
- `state()` also gives `active`, `tool`, selected drawing UUIDs, drawing count,
  selected style and `historyScope: drawing-annotations-only`. Shape controls
  use capability state even before drawing mode; shared native edit controls
  use `handles(action)` to choose the correct active model.
- `tint` accepts `{rgb: [0..255,0..255,0..255]}` and edits actual annotation
  stroke/text colour. Other fill/stroke/width/font/opacity edits use the connected
  right property fields. Alignments use the actual SVG geometry bounding boxes.
- `cancel(false)` / `close(false)` cancel only a draft/selection/edit context,
  preserving saved annotations/history/native parts. They never call native
  select recursively. `suspend(true)` additionally hides markup when another
  full editor owns the viewport; false resumes it.
- `snapshot()`, `exportJSON()`, `exportSVG()`, `importText(raw, 'json'|'svg')`
  and `restore(value|null)`. JSON covers all tree references; the SVG export
  covers the currently visible native tree. Invalid replacement retains work.

Native canvas or palette pointer intent clears annotation selection, releases
the input guard and native right-Inspector override, and keeps saved markup.
The API uses `AdigunNativePanels.overrideInspector(true)` only for real selected
markup/text properties. Actual native panel rectangles/centre determine clipping
and property bounds; narrow panels use the panel module's exclusive drawer
rules. Hover never changes native selection or focus.

## Strict project companion

Reserve `adigun-drawing-annotations.json` outside the C loader. Version1 fields
are exactly `kind`, `version`, `units`, `annotations`; each record has an exact
UUID, native `tree_index`/`tree_name`, primitive type, bounded mm points, text,
style, rotation and lock flag. Root ZIP validation must call
`AdigunDrawingAnnotationModel.validate(value, assembly.surface_trees)` before
native loading, retain existing CRC/path/16MiB/1024-entry/identity-hash guards,
and exclude this companion from native filesystem input. After native restore,
call `restore(value)`; native-only files call `restore(null)` to clear stale data.
The model has no network/provider/account dependency.

Budgets:2MiB JSON,2048 annotations,2048 points per freehand record,4096 text
characters,32 undo states and8MiB retained history,128 clipboard records and
256KiB clipboard bytes. Opaque native source files are never altered by these
operations. SVG is actual geometry/text with mm units and strict source metadata;
import verifies graphics exactly agree with that metadata. This is a roundtrip
for this editor's SVG, not an arbitrary third-party SVG importer.

## Verification scope

`node tests/drawing_annotation_model.cjs` passes genuine geometric/style/history/
clipboard/source validation and malformed replacement tests. Independent Python
XML parsing accepts all generated primitive types and escaped Unicode text.
Exact source616a274 passed a real publishedf6 native-engine overlay check for
imported markup camera projection, real viewport resize/Fit and unchanged native
geometry/UUIDs, with errors[]. Its source SHA-bound report and inspected capture
are in docs/evidence/drawing-annotations/616a274. Interactive drawing correctly
stays disabled on that old engine; this is not new compiled-C acceptance.

C -Wall/-Wextra/-Werror syntax passes against the actual native headers with
the existing harmless Emscripten annotation macro stub. These checks do **not**
establish compiled native UI success.

`tests/drawing_annotations_native.cjs` is the pending actual compiled-browser
gate. It requires real toolbar clicks/pointer strokes and original C input
ownership, connected HTML property edits, native geometry/UUID preservation,
annotation clipboard/history, SVG validation, four-language/responsive panels,
and original native ZIP/fresh-tab drawing reopening. It must be wired after the
root adds toolbar controls and strict project companion support. No actual-C,
release or full-tool completion claim is made before that gate passes.
