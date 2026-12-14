# Detailed power-supply mechanical model

The catalogue candidate is the community LRS_150_24 mechanical adaptation of
NopSCADlib at `7db2734fb6e4298f5840863b628861991e7d6c84`.
It is not a manufacturer-verified device model.

The body has six source-defined housing faces, 495 actual ventilation holes,
face cutouts, seven divided terminal wells with contact hardware, a notched
board, earth hardware and bent heatsink. Its 27 valid solids retain the source
fastener protrusion: the nominal enclosure is 159 × 97 × 30 mm, while the actual
complete model bounds are 159 × 97 × 33 mm. The bounding-plane datum is not a
verified mounting surface.

The native front projection and 3D display derive from the same analytic STEP
body. The display has 36,160 vertices and 74,244 triangles at 0.1 mm chord and
0.4 rad angular tolerance. Exact seven-decimal shared points are welded;
triangle winding and all triangle occurrences are retained. The existing
100,000-vertex/200,000-triangle part limits remain unchanged.

## Editing and source preservation

After native browser acceptance, the local catalogue's **Power supplies**
category exposes this part, with German, Yorùbá and Nigerian Pidgin category
labels. Place it in an existing cabinet, use the normal properties panel to
name/move/rotate it, and select its actual 3D mesh to edit the same instance and
Z offset. Saving must retain the native UUID, assembly state and corresponding
source archive; reopening in a fresh page must reproduce them.

The required `psu_native_acceptance.cjs` task checks that workflow in both
browser engines and on the published release. A source generator's
`native_placement_tested` and `runtime_admitted` flags remain false snapshots:
actual release status belongs to browser evidence and `PROJECT_STATUS.md`.

## Electrical limits

No pin names, voltage/current ratings, power-conversion behaviour, clearances,
cutout certification or manufacturer fit are inferred. Visible contact hardware
is mechanical geometry. The part is not an executable power-supply model.
Explicit project-authored terminal mappings remain separately reviewed data.

## Licence and reproduction

The model adaptation is GPL-3.0-or-later with original Chris Palmer attribution;
the unchanged Apache-2.0 converter support retains its own licence. The full
licence, source notices, pinned source bytes and all adaptation generators are
included in `LRS15024-corresponding-source.zip`. That archive rebuilds all seven
generated model/source files byte for byte with the declared pinned SDKs.
It contains the complete standalone adaptation, not the unused full upstream
OpenSCAD library. No network service is required to preserve or rebuild it.
