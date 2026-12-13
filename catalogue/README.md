# Local source-component catalogue work

This directory starts the catalogue expansion requested in the owner videos. The first snapshot contains 766 distinct WAGO terminal order codes with source-declared dimensions, mounting methods, document revisions/pages and datasheet hashes. It is an exact local copy of factual reference data from the owner-provided component bank, with provenance in `sources/wago-mapped-terminals.provenance.json`.

These are source records, not 766 tested PanelMaster parts yet. The source catalogue chooser is implemented on the development branch; current testing/release state is recorded in PROJECT_STATUS.md. The original compiler in engines/catalogue.py now creates dimensioned native front-envelope definitions. Actual C loading, the searchable mounting-filtered chooser and placement/rotation/save-reopen acceptance are being verified before a released capability is claimed. Electrical behavior, manufacturer pin positions and hardware suitability are separate capabilities; missing ratings stay absent.

All data needed by this project is copied locally. There is no import, provider, service, database, secret, build or runtime dependency on the reference repository. No manufacturer CAD, artwork or datasheet PDFs are bundled. Manufacturer names identify the factual parts. Source topology/positions and depth fields are preserved as declared; they are not silently promoted into an exact mechanical anchor, 3D solid or verified terminal map.

The original native examples, shared HB shell and visible engineering workflow remain intact. Current development/release evidence is recorded only in `PROJECT_STATUS.md`.
