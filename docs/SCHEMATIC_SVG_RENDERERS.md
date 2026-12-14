# SVG rendering editions

The editable drawing document remains schema version 1. Its source definition identities, primitive data, terminal positions, project labels and explicit connections are unchanged.

New SVG exports use version 2 of `adigun-schematic-svg-metadata`. Project labels are separate, upright annotations above the rotated source bounds. They do not replace a source's dynamic text slot, which can overlap the source's fixed model name. The source bank and its fingerprints are unchanged.

SVG imports accept metadata rendering editions 1 and 2. Edition 1 is checked against the exact earlier rendering algorithm; edition 2 is checked against the new one. Both retain the same source-fingerprint, attribution, allowed-element and complete-graphics equality checks. A version change without matching graphics is rejected. Imported edition 1 documents display with the current renderer and export as edition 2 unless the internal compatibility path is explicitly selected.

The frozen pre-change fixture covers all eight admitted definitions at four rotations. Browser checks import those original bytes, test current roundtrip, reject changed graphics/version substitution, and measure actual project/source text bounds. No source geometry or physical pin coordinates are inferred by this presentation change.
