# Authored enclosure development

Current stage: locally working native creation, live shell/door rendering, visible editing controls and sealed native save/fresh reopening. These changes are not yet released. Chromium and WebKit acceptance at compiled source `b770d7ff` covers creation, a source component placed in the footprint, editable door pose, flexible properties, retained drafts, four languages, two themes and fixed layouts. Release requires the full CI and public browser checks.

## Using the supported workflow

1. In an empty Studio, choose **File → New project → Custom enclosure**. The two original stock templates remain separate choices.
2. Enter the footprint width/height, depth, wall and door thickness, opening angle, pivot side and a dimension/assumption reference. Confirm the review acknowledgment.
3. Create the enclosure. The native CAD engine loads an explicitly owner-authored rectangular template at 100%; the live scene shows its hollow shell and separate door.
4. Use the existing Components menu to place source components. Their native identities, positions, dimensions and independent source geometry remain intact.
5. In live 3D, choose **Custom enclosure** to edit the shell/door settings. Footprint dimensions are locked to the actual loaded native boundary. The properties panel can be dragged, resized and closed; unapplied field drafts survive closing and reopening. Desktop layout reserves a canvas area beside these controls.
6. Download the native project ZIP and open it in a fresh Studio tab. The original native template, component sources, identities and separate enclosure settings travel with it.

The compiler accepts a fresh result of `AdigunAuthoredPlate.inspect`, restricted to a rectangular outer boundary. The owner explicitly supplies depth, wall/door thickness, left/right pivot,0–90degree opening angle, distinct UUIDs and an assumption reference. Every inner contour must be acknowledged as an uncut reference. Native boundary changes invalidate geometry approval; native frame movement/rotation remains authoritative.

The shell has a back, four walls and an open front rim. Its closed oriented manifold has the analytic material volume of the outer body minus the front-opening cavity. The separate door retains its own UUID and authored edge pivot. BackZ0/frontZdepth use millimetres. No hinge hardware, manufacturer fit, cutout, mounting or electrical capability is inferred.

The UTF8 companion is bounded to2MiB/64records. Structural decoding preserves owner data but cannot approve or compile geometry. New `set` operations require fresh inspected boundaries, and `compile` rechecks source identity/geometric bounds. Unknown fields, duplicate trees/identities, invalid dimensions and malformed data are rejected; failed restores preserve prior state.

The project package requires sealed native identities and hashes the companion. It rejects enclosure/native UUID collisions and tree-name mismatches. Save/import keep the metadata separate from native C files and preserve legacy absence. A tampered companion is rejected before the native drawing opens. Synthetic archive, tamper and compatibility tests and actual native/browser transport checks pass.

The stock metal mounting plate has a concave outer contour and is rejected by this rectangular-shell compiler. Stock door reference drawings also do not establish a closed shell boundary. No bounding-box replacement is permitted. The supported custom flow creates a separate owner-authored native footprint; it never resizes or replaces those stock source drawings.

## Evidence and remaining limits

`docs/evidence/enclosure-transport-016101ba` records the earlier API-seeded native metadata checks. `docs/evidence/enclosure-scene-755c827a` records actual shell/door rendering, API pose changes, tamper refusal and fresh native reopening. The subsequent visible form tasks are separate from those earlier evidence scopes.

The 2D view currently retains the native rectangular footprint and placed components. Separate native door/front/back view bindings and a complete manufacturer cabinet assembly are unfinished. Shell/door identities belong to the authored companion and are not presented as native source-part instances. Door manipulation uses the properties controls; direct door-face picking is not enabled. Verified mounting, hardware hinges, physical cutouts, electrical ratings, collision approval and enclosure simulation are not supplied by this feature. These authored dimensions do not establish manufacturer fit or certification.
