# Detailed source-model admission and runtime integration

The active geometry bank contains two reviewed CC-BY source models: the community EZ9F16110 breaker approximation and a fixed DIN rail. Quarantined PSU/button geometry is absent from this checkout and rejected before source loading or staging. The original licence, source hashes and review notes remain in the catalogue. Source-conversion capability fields remain an immutable historical snapshot; current native/browser verification belongs in PROJECT_STATUS.md and its acceptance receipts.

The normal build stages checked native profiles and meshes with Python standard-library checks. It does not need a runtime CAD SDK or another product. A separate pinned offline converter/CI gate reproduces the checked profiles and source triangles.

The existing left Components picker provides real projected geometry, physical dimensions, source attribution and search aliases. Placement uses the actual native component loader and a stable placed-instance UUID. There is one component catalogue. The live3D view renders verified source triangles for those same native identities, positions and rotations; arbitrary same-ID custom native linework does not acquire a source mesh.

Z=0 is the source model bounding backplane, not a proven mounting plane. Manufacturer-exact geometry, electrical terminal locations, cutouts, mounting compatibility and electrical behaviour are not established by these community meshes. They must not be inferred from catalogue names, measured model bounds or visual resemblance.

Current integration and release status is maintained only in PROJECT_STATUS.md. The complete same-instance workflow is exercised by tests/live_assembly_native.cjs in actual Chromium/WebKit, and its real archive is checked by tests/live_assembly_package.cjs. Additional component families and verified electrical mappings remain separate admissions.
