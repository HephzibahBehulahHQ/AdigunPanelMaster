# Live native assembly increment — isolated, not integrated

This module draws only actual audited source triangles for the real community
Schneider EZ9F16110 approximation and the fixed 100 mm DIN rail. Original
CC-BY-3.0 authorship/provenance remains in detailed-models manifests. It does not
supply the broad catalogue, enclosure geometry, certified mounting compatibility,
wires or simulation. No generic cuboid or front-image substitute is provided.

## Native/source API map

- `pm_snapshot`: actual global XY mm, clockwise screen rotation and dimensions.
- `pm_instance_ids`: persistent placed native UUID registry.
- `pm_layout_state`: native hierarchy/anchors/active tree (existing inventory).
- `AdigunNativeInventory.compile`: current checked UUID/layout/snapshot join.
- New `pm_assembly_definition(uuid)`: read-only bounded in-memory Skin/LOD,
  original/current dimensions, origin, options and cutout inspection; no path
  argument, arbitrary file reads, selection or camera mutation.
- `AdigunLiveAssembly.sourceBank(manifest, readText)`: hash checks exact native
  profile and uncompressed mesh bytes against adopted manifest before use.
- `compile(inventory, definitionMap, sourceBank, settings, treeIndex)`: same-view
  aggregate triangles, UUID triangle ranges and explicit unavailable records.
  The actual loaded float32 profile must equal every pinned point, edge and LOD.
  Same-ID custom definitions do not acquire a source model merely from ID/name.
- `AdigunLiveAssemblyRenderer`: real aggregate source-triangle rendering through
  the existing WebGL renderer; independent orbit/zoom retained on refresh;
  nearest projected triangle maps directly to native UUID for selection.
- `AdigunLiveAssemblyController`: native poll/refresh; selection calls
  `pm_select_instance`; move/rotation calls existing actual `pm_move_selected`.
  Hide only stops its timer/renderer and never changes native camera/work.

Native `DrawSkin` flips local Y using `BlenderToRaylib`, then rotates in screen
coordinates. For a source vertex `(u,v,w)`, native position `(x,y)` and native
angle `a`, assembly X-right/Y-up coordinates are:
`(x + cos(a)*u + sin(a)*v, -y - sin(a)*u + cos(a)*v, z+w)`.
No parent transform is applied twice: inventory uses native global coordinates.
Unsupported, resized, generic, nonzero-origin or modified-cutout definitions
remain explicitly unavailable. Hidden supported instances remain hidden. Total
renderer budgets are 100,000 vertices and 200,000 triangles; fail without a
truncated or substituted assembly when exceeded.

## Datum and persistent companion

`adigun-assembly-settings.json` is strict own version 1 JSON, outside C loading.
It stores only explicit per-UUID/catalog/source-hash Z settings. The datum is
`source-back-bounds-unverified-mounting`. Missing Z means source back-bounds at
zero; this is visualization, not a verified clip/mounting plane or compatibility.
No inferred offsets or alignment are applied. It rejects unknown fields, stale
UUIDs, changed catalog/source identities, duplicates and nonfinite/oversize Z.
Native identity sealing hashes every companion byte.

`docs/integration/LIVE_ASSEMBLY_STORAGE.patch` applies to the scoped base and
provides package filename/validation plus save/reopen hooks. It deliberately
excludes the companion from the native filesystem import. Native-only restore
clears previous settings. Apply/adapt in root integration; original package and
frame files were not edited here. The storage API holds state before the 3D
controller exists, allowing save/reopen independently of opening the 3D view.

`docs/integration/LIVE_ASSEMBLY_BUILD.patch` adds the C helper, copies new
modules/CSS/earcut license and provenance, and places scripts in dependency
order. While 3D owns input, generated native frame code skips only interactive
`OG_UpdateFrame`; native `Solver()` and render still run on every original
frame, and explicit `pm_move_selected` / `pm_resize_extensible` call `Solver()`.
This prevents native pan/delete shortcuts behind the 3D canvas. No native
camera/state is replaced. A read-only `pm_assembly_native_camera` exposes exact
camera fields for acceptance. Root's newer source-companion exclusions and
readiness fixes should be retained when adapting both integration patches.

Root build integration must add `assembly-definition.c` to C sources and copy
`live-assembly.js`, `assembly-storage.js`, `live-assembly-renderer.js`. Load in
that order after `detailed-models-renderer.js`, before package/frame use. All
exports use EMSCRIPTEN_KEEPALIVE as existing helpers do. Create one controller
with a bounded floating canvas, actual current inventory reader, trusted bank,
`Module.ccall` adapter and native selection callback. Before showing use the
actual `pm_layout_state().active_tree`. Provide the existing shell's four-locale
2D/3D controls, explicit unsupported geometry count/reasons, selected native
XY/rotation editing and explicit Z datum label. Preserve underlying native
canvas/camera; do not make a new demonstration scene or clear native work.
No Run button is introduced: root owns the separately verified simulation.

## User-authored mounting plate from the actual native boundary

New `pm_assembly_base_definition(tree_index)` reads the actual loaded base skin,
not a guessed rectangle or a replacement template. `AdigunAuthoredPlate.inspect`
rejects open/branching/duplicate/degenerate/self-intersecting/touching contours,
multiple noncontained outer regions and nested ambiguous inner contours. It
requires a single actual enclosing closed loop. It computes a hash over current
native identity, dimensions, original dimensions, points and LOD edges, and
separate canonical contour hashes independent of traversal direction/start.

A plate exists only after an explicit reviewed setting names the inspected
outer-loop hash and supplies positive `thickness_mm` (no default). Each interior
loop stays `unclassified-reference` until the user classifies it as `reference`
or `through-cutout`. Only explicitly selected through-cutouts are removed.
References remain real native contour lines on the plate top, never holes.
The result is labelled **User-authored mounting plate**, not a source-supplied
commercial enclosure or verified mounting plane. Parts retain their explicit
back-bounds visualization datum; no inferred offsets are added to fit a clip.

`compile(boundary, setting)` uses unmodified earcut 3.0.2 (ISC, retained source,
license and exact provenance in `frontend/bridge/vendor/earcut/`) for planar
caps. It extrudes actual contour edges into side walls. Every undirected edge
must occur exactly twice with opposing orientation; Euler characteristic must
be `2 - 2*selected_holes`; signed volume must equal reviewed planar area times
declared thickness. It reports bounds, area, volume, vertices/edges/triangles,
selected holes and reference counts. `append(assembly, solid)` places the
proven solid into the same actual tree/XY/rotation assembly with budget checks.
Closed source loops unsupported by these proofs stay unavailable; the compiler
does not repair or silently replace ambiguous topology.

The original Apache-2.0 PanelMaster native metal-template file remains untouched:
`vendor/panelmaster/components/dist/MetalCabinet_500x600.mwt`, upstream commit
`4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1`, SHA-256
`07809fa645fd1a82c63dcf1af66f0cac9c4d4560e28d0afef42cf51214dd2825`.
Original Copyright 2026 Esteban Huertas and Apache-2.0 notices are retained.
Its mounting skin has 460 points/460 edges, eleven degree-two closed loops;
outer loop has 136 edges, bounds X[-225,225], Y[-275,275] mm. Source has no
thickness or explicit hole semantics; test thickness/classification below are
explicit test inputs, not inferred/source/manufacturer facts.

`adigun-authored-plates.json` is a separate strict own version 1 companion. It
stores tree index/name, current boundary/outer hashes, required thickness and
explicit contour review choices. The package patch validates tree identities,
versions, duplicate plates/contours, finite bounds and fields; identity sealing
hashes exact companion bytes. The live compiler verifies the current inspected
boundary hash before drawing; changed source/dimensions invalidate review.
Native-only restore clears prior plate settings. No companion reaches C's
native source filesystem. Original native ZIP source bytes remain unchanged.

Controller APIs: `inspectBoundary(treeIndex)`, `authorPlate(setting)`,
`removePlate(treeIndex)`; stored plates are included in live refresh and preserved
through hidden/reopened 3D views. Actual base inspection is cached only while
its complete current C JSON stays identical. Add browser scripts in this order:
`vendor/earcut/earcut.js`, `authored-plate.js`, `plate-storage.js` (plus existing
live assembly modules). `live-assembly-panel.js` supplies bounded floating four-locale controls with a
blank required thickness field, required explicit outer review checkbox,
per-contour unclassified/reference/through-cutout choices, actual source-boundary
SVG review, selected native XY/rotation editing, explicit component Z, source
unavailability disclosure and real solid area/volume proof. Previously authored
thickness may be restored when reopening the same reviewed boundary; no value
is supplied for a new plate. `live-assembly-entry.js` binds Project → Live project
3D to the actual active tree, never creates a project/example, and retains work
on 2D/3D switches. A missing compiled helper disables entry before exposing a
partial scene. Errors close the 3D view and return native input, with translated
status; Escape, menu switching and 2D return also release mode.

## Validation and remaining acceptance

`node tests/live_assembly.cjs` passes exact actual source hashes, all source
triangles, whole-view XY/90-degree transform, same UUID position response,
custom same-ID skin rejection, unavailable geometry and strict Z roundtrip.
`node tests/authored_plate.cjs` passes the actual original native boundary with
explicit test thickness 2.5 mm and zero, one and ten selected test holes:
closed manifolds/Euler 2, 0 and -18; no-hole area 245659.23677278776 mm² and
volume 614148.0919319692 mm³; bounds ±225×±275×[0,2.5] mm. The tested area is
smaller than a 450×550 rectangle because the actual outer shape is retained.
It rejects stale source review, zero thickness, open boundaries and missing
triangles. `node tests/assembly_storage_patch.cjs` applies the actual patch in a
disposable copy and passes exact native/source/UUID/plate/Z bytes through ZIP,
settings restore, native-only clearing and hash/UUID/version/budget rejection.

`tests/live_assembly_renderer.cjs` passes actual isolated Chromium WebGL:
source aggregate moves/rotation/orbit change pixels, real triangle picking
returns the correct UUID, refreshed camera stays fixed, altered same-ID skins
are unavailable, light theme changes pixels, and authored plate + source parts
render real triangles/reference lines. Selecting holes changes pixels and
retains manifold proofs. No graphics/page errors. This is a source-fixture
aggregate test, not actual-C user editing or compiled native ZIP-open proof.

`node --check` passes the new JS modules. Storage patch applies cleanly to the
scoped base. These are contract checks, not actual-C browser or release proof.

Pending: compiled helper inclusion and actual in-memory native source verification, integrated execution of the four-locale controls, native real
placement/move/rotation/deletion/UUID→mesh/pixel change, triangle picking,
independent camera preservation, patched ZIP/fresh-tab reopen with explicit Z,
four locales/themes/responsive HB bounds, and root final integration acceptance.
This branch is not a complete working user-facing 3D workflow or video parity.

`tests/live_assembly_native.cjs` is the exact integrated acceptance entry for
root's compiled browser suite. It is authored and syntax-checked, not yet run
locally (emcc is unavailable here). It checks an empty fresh native project,
blank required plate thickness, explicit plate creation, real detailed native
placement, same-UUID UI move/rotation and source-triangle pixel change, explicit
Z, native rail/anchor creation + attachment/anchor edit while 3D owns input,
solver-driven child global/mesh position, unavailable native rail disclosure,
four locales/themes, exact native camera after 2D return and original native +
plate/Z ZIP fresh-tab reopen. Do not report this native gate as passed before
running the root compiled build.
