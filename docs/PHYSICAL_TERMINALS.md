# Authored physical terminal locations

Development work only. The physical-terminal editor and its persistence/simulation are not implemented yet.

The next workflow uses the existing reviewed mechanical meshes and stable native component UUIDs. An engineer picks a point on the actual mesh and assigns a declared source-symbol terminal. The position is a project assumption, never a manufacturer-verified pin location. Source drawing units must never be treated as physical millimetres.

The intended location record binds the native UUID, exact catalogue/source/mesh identities, source-symbol UUID and actual terminal ID to a triangle index and barycentric weights. Movement and rotation derive the world location from the same native pose in both views. Source/mesh replacement or deleted references require explicit review and must not silently remap or discard records.

A plain source circuit-breaker symbol is added from the existing pinned QElectroTech edition. Its original IN.1/OUT.2 terminals and complete attribution are preserved. It contributes no manufacturer pinout, physical dimensions, ratings or tripping model. The previous eight definition fingerprints remain unchanged.

Any initial continuity model must be an explicit, deterministic project assumption with supported terminal bindings. It must not claim overcurrent protection, voltage/current calculation or complete device simulation. Unsupported models remain unavailable; no prerecorded trace or guessed hardware behaviour is permitted.
