# Authored enclosure development

Current stage: geometry, bounded metadata and sealed project-archive transport. The modules load with native package support. Enclosure authoring controls and scene rendering are not connected yet, and actual browser transport/reopening still requires acceptance evidence.

The compiler accepts a fresh result of `AdigunAuthoredPlate.inspect`, restricted to a rectangular outer boundary. The owner explicitly supplies depth, wall/door thickness, left/right pivot,0–90degree opening angle, distinct UUIDs and an assumption reference. Every inner contour must be acknowledged as an uncut reference. Native boundary changes invalidate geometry approval; native frame movement/rotation remains authoritative.

The shell has a back, four walls and an open front rim. Its closed oriented manifold has the analytic material volume of the outer body minus the front-opening cavity. The separate door retains its own UUID and authored edge pivot. BackZ0/frontZdepth use millimetres. No hinge hardware, manufacturer fit, cutout, mounting or electrical capability is inferred.

The UTF8 companion is bounded to2MiB/64records. Structural decoding preserves owner data but cannot approve or compile geometry. New `set` operations require fresh inspected boundaries, and `compile` rechecks source identity/geometric bounds. Unknown fields, duplicate trees/identities, invalid dimensions and malformed data are rejected; failed restores preserve prior state.

The project package requires sealed native identities and hashes the companion. It rejects enclosure/native UUID collisions and tree-name mismatches. Save/import keep the metadata separate from native C files and preserve legacy absence. Synthetic archive, tamper and compatibility tests pass. Complete native view bindings, actual save/fresh reopen, user controls, scene operation and release verification remain pending. Existing cabinet templates are not claimed as complete3D enclosures.

The stock metal mounting plate has a concave outer contour and is rejected by this rectangular-shell compiler. Stock door reference drawings also do not establish a closed shell boundary. No bounding-box replacement is permitted. A separate, explicitly authored rectangular native footprint is required for the first supported enclosure flow; that creation flow and browser transport evidence remain pending.

Actual native transport is now checked in both browser engines with an explicitly authored rectangular template, API-seeded settings and exact native save/fresh reopening. This proves metadata transport and source-preserving native boundaries, not authoring controls or enclosure scene rendering. See docs/evidence/enclosure-transport-016101ba.
