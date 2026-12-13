# Bounded native browser acceptance

The full video workflows are additive. Required real native cases must not disappear because the original monolithic browser harness had a 300-second total deadline.

Source af01932/run49128211873 measured the core path through browser verification at about 239 seconds: native viewport/chooser matrix, placements, Inspector, navigation, identity lifecycle, binding inspection, fresh native/graph archives, contact correction, assignment, source properties and replay verification. The watchdog expired during the next topology module. It had not reached the independent native layout, engineering, template, pointer, populated-cabinet, fit, coordinator or catalogue modules. The failure was the cumulative budget; the separate real Chromium/WebKit template and pointer/group-reparent smoke tasks passed.

`tests/browser.cjs` retains every core assertion and its original 300-second watchdog. It captures and closes the completed native project before the independent modules. Their unchanged assertion-bearing modules are listed explicitly in `tests/native_suite_manifest.cjs` and run in fresh bounded browser processes:

| Suite | Required modules | Deadline |
| --- | --- | --- |
| engineering | topology, native rail/duct layout, engineering workflow | 240 s |
| editing | populated cabinet, fit, panel coordination, persistent native Inspector, native edit tools, drawing annotations | 480 s |
| catalogue | source catalogue UI and real native catalogue placement | 180 s |
| documents | original native drawing/title-block/PDF workflow | 240 s |
| models | approved detailed source models and actual native inventory/source-reference workflow | 300 s |
| assembly | actual native live assembly, reviewed plate/Z archive and paired native Inspector/projected pointer input | 360 s |

All six runners execute for BOTH the source site and packaged site, and also for the existing real live-site gate after publication. No module is optional, inferred from available globals, retried or silently skipped. Individual locator/interaction assertions and timeouts remain inside the unchanged modules. The dedicated early Chromium/WebKit smoke and later WebKit/graphics/responsive controls also remain required.

A core receipt has a new run ID and an explicit site label/base URL. Native suite receipts must match that exact core invocation and the complete ordered module list. `browser-report.json` remains `passed: false` until the core and all six current suites pass; stale source receipts cannot satisfy a packaged run or a later invocation. The aggregate retains the prior public engineering/catalogue report fields. Separate source, packaged and live core/suite/aggregate/progress receipts retain timing and precise failure phases. Metadata contract tests reject missing, failed, stale, wrong-site and incomplete-module receipts; they do not simulate CAD behavior.

The combined source/packaged job ceiling is 100 minutes. Its explicit maximum core+group budget is (300 + 240 + 480 + 180 + 240 + 300 + 360) × 2 = 4,200 seconds (70 minutes), plus actual compilation, SDK/browser setup, dual-engine native input, responsive/language/theme, WebKit, packaging and archive checks. The live gate ceiling is 55 minutes (35 minutes bounded core+groups plus readback/setup). These are declared future combined-source limits, not observed completion times or successful runtime receipts. The original 300-second core watchdog stays unchanged; no assertion-bearing module is optional or removed. Parallel artifact-based runners may reduce elapsed time later without changing coverage.

Runtime acceptance of the split harness is still required. Existing per-module dual-browser successes do not make an incomplete combined publication gate pass.

The current workspace-menu branch explicitly requires its compiled `native_persistent_panels.cjs`, `native_edit_tools.cjs` and `drawing_annotations_native.cjs` providers. Pure drawing model/package/projection tests are mandatory in deterministic-core; `test_native_edit_adapters.py` remains included by the existing full Python unittest discovery. The separate18% HTML chrome and non-overlapping named/icon-row assertions remain unchanged.
