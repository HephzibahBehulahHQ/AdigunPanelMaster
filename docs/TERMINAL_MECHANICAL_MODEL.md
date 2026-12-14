# Source-shaped three-way terminal block

This candidate derives from NopSCADlib's `gt_5p08` family at the pinned
`7db2734fb6e4298f5840863b628861991e7d6c84` edition. It is a PCB-style terminal
block, not a DIN rail terminal or manufacturer-verified device.

The three-way body has 5.08 mm pitch and actual bounds of
7.9 × 15.24 × 13.3 mm, including the 3.3 mm pins below the housing. The source
adaptation retains sloped housing sections, open wire entries, hollow contact
boxes and thin metal walls, insulating dividers, screw wells, slotted screws
and three separate pins. Ten valid solids form the body; it is not an envelope
with a terminal name attached.

The 1,098-triangle display and 50-point native front projection derive from
the same analytic STEP geometry. Smooth analytic circles replace the source's
polygonal circles. Solder is omitted, matching the source default when `$solder`
is not set. Tests also build all six source families, including the taller
optional screw tubes; those variants are not automatically runtime-admitted.

## Native workflow

Use the existing **Terminals** catalogue category and select the source-shaped
three-way part. The four existing locale controls and the normal selected-part
properties remain in use. Move, name and rotate the same native instance; select
its actual mesh in 3D to edit position and authored Z. Geometry updates preserve
the camera; use **Fit assembly** to recenter after moving a part or changing Z.
The flexible properties window can be collapsed, moved or resized.

The separately bounded terminal acceptance task checks placement, pointer drag,
properties, actual mesh selection, 3D rotation/Z, identical native UUIDs and a
fresh saved-project reopen with exact source download. Chromium and WebKit CI
and actual public verification gate release. Current status belongs in
`PROJECT_STATUS.md`; a source generation receipt is not a release receipt.

## Source and electrical limits

The full GPL-3.0-or-later adaptation, original notices, raw pinned source,
parameters and all reproduction helpers travel in the corresponding-source
archive. The unmodified Apache-2.0 converter support retains its own licence.
All seven generated model/source files rebuild byte for byte from the archive
and declared SDKs, without reading the original repository.

No pin names, electrical rating, internal continuity, verified manufacturer fit
or certified mounting datum is inferred. Project-authored source terminal
mappings remain explicit, separately reviewed data. This mechanical component
has no automatically assigned electrical execution model.
