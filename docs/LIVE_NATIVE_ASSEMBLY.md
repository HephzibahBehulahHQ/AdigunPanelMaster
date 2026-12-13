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

## Mounting-plate source investigation

The pinned original Apache-2.0
`vendor/panelmaster/components/dist/MetalCabinet_500x600.mwt` mounting skin has
460 points/460 undirected edges, eleven connected degree-two loops. The largest
has 136 edges and bounds X[-225,225], Y[-275,275] mm. Ten interior loops exist.
The source declares only a skin: no plate thickness and no explicit distinction
between physical cutout loops, recesses, scribed detail or other drawn features.
Thus this increment does not infer a perforated solid or extrude an arbitrary
450×550 rectangle. A future derived plate requires reviewed boundary/cutout
semantics and user-declared positive thickness, plus self-intersection,
containment, manifold/orientation, bounding-box and volume proof. Original
Apache-2.0 attribution must accompany any derived plate. No enclosure-depth or
mounting-offset source is present.

## Validation and remaining acceptance

`node tests/live_assembly.cjs` passes exact actual source hashes, all source
triangles, whole-view XY/90-degree transform, same UUID position response,
custom same-ID skin rejection, unavailable geometry and strict Z roundtrip.
`node --check` passes the new JS modules. Storage patch applies cleanly to the
scoped base. These are contract checks, not actual-C browser or release proof.

Pending: compiled helper inclusion and native source verification, native real
placement/move/rotation/deletion/UUID→mesh/pixel change, triangle picking,
independent camera preservation, patched ZIP/fresh-tab reopen with explicit Z,
four locales/themes/responsive HB bounds, and root final integration acceptance.
This branch is not a complete working user-facing 3D workflow or video parity.
