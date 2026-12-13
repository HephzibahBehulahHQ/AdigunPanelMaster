# WebKit native topology graphics investigation

Candidate 8c46be68ea6b701cb37b98e3c5dcf328b9bdf3cf, run 49096148072, reproduced `WebGL: INVALID_ENUM: glBlendEquation: Invalid blend equation.` three times in the focused WebKit workflow. The actual topology edits, synchronized connection/terminal views, exports and native ZIP reopen completed, but the explicit zero-console-error gate failed. The Chromium and WebKit landing/native visibility matrices passed. This was an actual renderer error; it was not suppressed or reclassified as a passing test.

The original `vendor/panelmaster/src/utils.c` function `ErasePolygon` enters `BeginBlendMode(BLEND_CUSTOM)` before calling `rlSetBlendFactors(RL_ONE, RL_ZERO, RL_FUNC_ADD)`. In the pinned raylib SDK, entering custom mode immediately passes the stored custom equation to `glBlendEquation`; that custom state starts at zero. Zero is not a valid blend equation. Setting factors afterwards is too late for the first entry.

Renderer source: [pinned raylib rlgl.h](https://github.com/raysan5/raylib/blob/dbc56a87da87d973a9c5baa4e7438a9d20121d28/src/rlgl.h), `rlSetBlendMode` and `rlSetBlendFactors`. SDK identity remains `docs/NATIVE_SDK_LOCK.json`.

The browser build now derives `.work/web_utils.c` with the two calls in the correct order: configure ONE/ZERO/FUNC_ADD, then enter custom blend mode. A single-match source guard fails if the upstream anchor changes. The original Apache-2.0 vendor file remains untouched; polygon points, physical dimensions, topology, source files and native project formats are unchanged. Existing source-integrity checks still apply.

Acceptance retains the original no-console-error assertion, actual painted-native-pixel checks, four-language/theme/responsive controls and complete topology/edit/export/save/reopen tasks. The focused WebKit check also compares source-pinned verification receipts and CSV with independently computed Python results, without replacing the mounted project. Final rerun and release evidence are recorded in PROJECT_STATUS.md; a source fix alone is not claimed as a verified release.
