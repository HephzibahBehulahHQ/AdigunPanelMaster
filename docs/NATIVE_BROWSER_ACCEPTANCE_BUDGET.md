# Bounded native browser acceptance

The full video workflows are additive. Required real native cases must not disappear because the original monolithic browser harness had a 300-second total deadline.

Source af01932/run49128211873 measured the core path through browser verification at about 239 seconds: native viewport/chooser matrix, placements, Inspector, navigation, identity lifecycle, binding inspection, fresh native/graph archives, contact correction, assignment, source properties and replay verification. The watchdog expired during the next topology module. It had not reached the independent native layout, engineering, template, pointer, populated-cabinet, fit, coordinator or catalogue modules. The failure was the cumulative budget; the separate real Chromium/WebKit template and pointer/group-reparent smoke tasks passed.

`tests/browser.cjs` retains every assertion/action timeout and the same live page, native UUIDs and lexical geometry/archive snapshots. Core acceptance now has three explicit sequential phases: `shell_native` (landing, HUD/New rows and identity lifecycle), `bindings_archives` (binding inspection and all design/report/native ZIP reopen checks), and `design_verification` (contact, assignment, source properties and replay). Each has a strict300-second bound, with a strict900-second total cap. Entered/completed/pass receipts for all three must match the same core run ID, site URL/label and source commit before core or aggregate success. It captures and closes the completed native project before the independent modules. Their unchanged assertion-bearing modules are listed explicitly in `tests/native_suite_manifest.cjs` and run in fresh bounded browser processes:

| Suite | Required modules | Deadline |
| --- | --- | --- |
| engineering | topology, native rail/duct layout, engineering workflow | 240 s |
| editing | populated cabinet, fit, panel coordination, persistent native Inspector, native edit tools, drawing annotations | 480 s |
| catalogue | source catalogue UI and real native catalogue placement | 180 s |
| documents | original native drawing/title-block/PDF workflow | 240 s |
| models | approved detailed source models and actual native inventory/source-reference workflow | 300 s |
| assembly | actual native live assembly, reviewed plate/Z archive and paired native Inspector/projected pointer input | 360 s |

All six runners execute for BOTH the source site and packaged site, and also for the existing real live-site gate after publication. No module is optional, inferred from available globals, retried or silently skipped. Individual locator/interaction assertions and timeouts remain inside the unchanged modules. The dedicated early Chromium/WebKit smoke and later WebKit/graphics/responsive controls also remain required.

A core receipt has a new run ID, source commit and explicit site label/base URL. A timeout records its active phase and all entered/completed phase receipts; missing, reordered, unfinished, stale-source or over-budget phases fail closed. Native suite receipts must match that exact core invocation and the complete ordered module list. `browser-report.json` remains `passed: false` until all three core phases and all six independent native suites pass. Source, packaged and live receipts are never interchangeable. Metadata tests reject missing/failed/stale/wrong-site phases and incomplete modules; they do not simulate CAD behavior.

The future full combined source/packaged job ceiling is120 minutes. Its explicit maximum core+group budget is (900 + 240 + 480 + 180 + 240 + 300 + 360) × 2 = 5,400 seconds (90 minutes), plus compilation, SDK/browser setup, dual-engine input, responsive/localization, WebKit, packaging and archive checks. The corresponding live gate ceiling is60 minutes (45 minutes bounded core+groups plus asset readback/setup). Every core phase keeps its300-second bound on the same live fixture, total core max900; action/locator15/20-second bounds and all assertions stay unchanged. These ceilings are future combined-source budgets, not observed completion times or runtime success receipts. No workflow was cancelled or source module dropped to fit a deadline.

Runtime acceptance of the split harness is still required. Existing per-module dual-browser successes do not make an incomplete combined publication gate pass.

The current workspace-menu branch explicitly requires its compiled `native_persistent_panels.cjs`, `native_edit_tools.cjs` and `drawing_annotations_native.cjs` providers. Pure drawing model/package/projection tests are mandatory in deterministic-core; `test_native_edit_adapters.py` remains included by the existing full Python unittest discovery. The separate18% HTML chrome and non-overlapping named/icon-row assertions remain unchanged.

The later UIe1 run49136914230 passed its parent viewports and all five native HUD/New-row checks, then consumed roughly120 seconds before binding inspection and another132 seconds before contact editing, leaving only54 seconds under the old global300-second watchdog. It timed out without an assertion failure. Three independent300-second phases address that measured cumulative test budget; this is not a claim that an application failure was fixed or masked. Each phase remains bounded and every original assertion runs on the original un-rebuilt fixture.
