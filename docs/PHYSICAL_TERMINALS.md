# Authored physical terminal locations

Development work only. The physical-terminal editor and its persistence/simulation are not implemented yet.

The next workflow uses the existing reviewed mechanical meshes and stable native component UUIDs. An engineer picks a point on the actual mesh and assigns a declared source-symbol terminal. The position is a project assumption, never a manufacturer-verified pin location. Source drawing units must never be treated as physical millimetres.

The intended location record binds the native UUID, exact catalogue/source/mesh identities, source-symbol UUID and actual terminal ID to a triangle index and barycentric weights. Movement and rotation derive the world location from the same native pose in both views. Source/mesh replacement or deleted references require explicit review and must not silently remap or discard records.

A plain source circuit-breaker symbol is added from the existing pinned QElectroTech edition. Its original IN.1/OUT.2 terminals and complete attribution are preserved. It contributes no manufacturer pinout, physical dimensions, ratings or tripping model. The previous eight definition fingerprints remain unchanged.

Any initial continuity model must be an explicit, deterministic project assumption with supported terminal bindings. It must not claim overcurrent protection, voltage/current calculation or complete device simulation. Unsupported models remain unavailable; no prerecorded trace or guessed hardware behaviour is permitted.


## Current candidate workflow

In the source schematic inspector, explicitly associate a source symbol with the placed native part. Open the existing live3D view and the part properties. The Physical terminals section lists that associated symbol's actual declared ports. Choose one, enter a project label/reference, select Pick surface location, and click the actual component surface. Perspective-correct triangle coordinates follow the same native UUID across movement and rotation. Apply terminal details edits text/binding without requiring another pick; Move selected terminal changes its surface point. Removal and bounded undo retain deliberate user control. Save the normal project ZIP and open it in a fresh Studio to restore it.

The right properties panel retains its existing drag, resize and close controls. No extra full-page modal is introduced. Markers use actual world coordinates and visible source triangles; their work is bounded to2 million triangle checks per drawing pass and at most128 markers, while all authored records remain in the selector/archive. A missing/deleted component never silently deletes its terminal record: export refuses stale contexts and the existing properties section permits explicit removal/undo even when no supported source part remains.

This authoring is a project assumption, **not** a manufacturer pinout, verified contact position, device electrical model, overcurrent trip calculation or certified installation. Existing source capability flags remain false. Broad physical family coverage, authored3D wire routing and linked electrical execution are still unfinished.
