# LRS_150_24 source candidate — audit only

Original source: NopSCADlib, Chris Palmer, pinned edition7db2734fb6e4298f5840863b628861991e7d6c84. The unmodified psus.scad/psu.scad files retain copyright notices and GPL-3.0-or-later headers. COPYING supplies the licence. Source hashes and exact Git blob IDs are in source-manifest.json.

The LRS_150_24 record declares159×97×30mm, six faces with separate thickness/holes/cutouts, two grilled faces, terminal bays and a7-terminal descriptor. psu.scad defines face transforms, staggered grill spacing and terminal construction. It has detail beyond a named box. These are community geometric source facts, not manufacturer-verified dimensions, pinout or performance.

A generated native profile, BRep and bounded display mesh now exist as development candidates. No runtime catalogue entry or electrical model is admitted. The raw source module also uses other library files; the preferred source for this adaptation is the supplied standalone Python generator plus all pinned raw reference files and declared SDK requirements. The full upstream OpenSCAD library is not needed to rebuild this adaptation. Actual native2D/3D browser/save tests must precede admission. No placeholder card or generic box is published.

The first analytic candidate builds27valid solids with387top and108back grill holes. Its nominal case is159×97×30mm, while the actual source earth screw reaches Z=-3mm, giving33mm overall depth; this protrusion is preserved. The prototype includes source-defined faces/cutouts, moulded terminal divider/wells, seven contact fasteners, board notch, earth strap/pillar/washer and bent heatsink. Analytic circular arcs replace polygonal source circles; the un-exploded spring washer is an analytic annulus, and source-default screw threads remain disabled. No runtime/native catalogue or electrical admission is claimed.

Rebuild the corresponding-source archive in a clean directory after installing catalogue/detailed-models/converter-requirements.txt:

`python catalogue/industrial-candidates/lrs15024/generate_lrs15024.py --output /tmp/lrs15024-output`

The first standalone archive rebuild reproduced all7generated files byte-for-byte, including native profile, STEP, display mesh, geometry review and source archive. The display has36160vertices/74244triangles at0.1mm linear and0.4rad angular deflection, with exact7-decimal shared-coordinate welding and preserved triangle occurrences. Existing runtime caps are unchanged. The full27-solid analytic BRep remains separately available. No manufacturer fit/pinout/electrical claim is made.
