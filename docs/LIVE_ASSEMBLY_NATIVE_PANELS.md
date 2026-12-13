# Scoped native-panel and live-3D pairing — compiled gate pending

Follow-up to 7cbae6e/8c3a4dc. Apply only the new scoped integration hunks in
`docs/integration/LIVE_ASSEMBLY_NATIVE_PANELS.patch` to root's already integrated
3D build, preserving root native-panel/source-companion/readiness changes.

The generated web frame resumes full `OG_UpdateFrame()` and keeps original
`Solver()` and rendering. Only original `workspace.c`'s interactive `Update`
returns while 3D owns the centre. Actual original native palette Update and
Inspector Microui callbacks remain live. The generated original palette's
DraggingComponentState resolves supported drops through the new 3D target and
cancels unknown/stale/outside gestures before selection or LoadSurface. It never
falls back to the hidden 2D camera while 3D is active. Pinned vendor files stay
unchanged; the explicit derivative uses `assembly-palette-resolve.inc`.

`live-assembly-native-panels.js` consumes actual `pm_native_panels_state()`
`centre` and `palette.body` rectangles each animation frame. It does not guess
panel widths/title height, suspend native panels, cover the right Inspector,
hide upper native menus or resize the authoritative native canvas. When a
narrow native panel leaves no usable centre, only the 3D overlay becomes
invisible; native pane close/collapse restores it. The native panel agent owns
that pane policy. 3D entry no longer calls pm_close_panels.

A small source supplement occupies only the actual left native palette BODY
while 3D is open, preserving its original native header/close controls and the
complete original native palette in 2D. Its two admitted community source cards
use actual native profile SVG lines, not generic blocks or invented previews.
The real native right Inspector is never replaced with an HTML mirror.

Supported source-card drags use the exact inverse of the existing renderer
camera, including current centre, yaw, pitch, zoom, aspect and actual canvas
rectangle. The explicit target is drawing/source-back-bounds visualization
plane **Z=0**, labelled in all four locales, not a verified mounting plane.
Parallel rays, points outside the real 3D canvas, controls over the canvas,
unsupported IDs, absent/stale reviewed plate boundaries and targets outside
the reviewed outer contour cancel without placing a part. Source-card placement
calls original strict `pm_place_detailed_part`, then actual native global XY and
Solver; new native UUIDs and existing data remain authoritative. No source
mounting offset, clip compatibility or electrical claim is inferred.

The native helper accepts only the existing two reviewed detailed source IDs
and exact canonical native palette source paths. The original four sample
native palette sources have no admitted detailed 3D model, so their 3D drops
cancel; normal 2D behavior remains unchanged. Native palette source tree/atlas
are not mutated. Root must copy/load `live-assembly-native-panels.js` before
`live-assembly-panel.js` and include the native panel agent's actual-body API.

Local `node tests/live_assembly_projection.cjs` passes exact actual renderer
projection/inverse across four camera poses, plus outside/parallel rejection.
JS syntax passes. Full native C/UI/pointer/Inspector/Solver/roundtrip acceptance
is still pending root's newly compiled build; do not count a source-fixture
projection contract as actual native input proof.

## HTML/native keyboard ownership

The new helper installs window capture listeners at module load, **before
engine.js registers GLFW listeners**. While focus belongs to the active 3D
canvas, HTML form or source cards, keydown/keypress/keyup stop immediate
propagation without preventing browser default typing. Escape invokes the
3D view's own close/review behavior directly and does not enter GLFW. No native
Inspector focus, number-edit buffer or pending draft is cleared. A genuine
pointerdown on the original #canvas must focus that canvas before the native
panel route, immediately restoring original native keyboard editing.

`tests/live_assembly_input_guard.cjs` passes actual Chromium keyboard typing into
an HTML number input, preserved default input behavior, Escape ownership and
actual canvas focus return. Its downstream event listener models the queue
boundary only: it is not a compiled GLFW or native Inspector success claim.
`tests/live_assembly_panels_native.cjs` adds the required actual typed 3D Z →
native Inspector X unchanged check, followed by actual native Inspector X edit
→ same UUID/source-triangle pixel changes. It remains pending root compilation.

Source-card supplement visibility additionally requires `palette_mode===1`.
It never covers the real original Extensibles palette (mode 2), original tree,
anchor or other left auxiliary callbacks. The native panel agent provides
those actual rectangles and centre reservations; root should switch the centre
back to 2D before beginning original native extensible drawing, for which no
admitted parametric 3D geometry/projection workflow is available yet.
