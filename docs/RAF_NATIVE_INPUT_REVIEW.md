# Native browser frame input review

The pinned renderer SDK is raylib revision `dbc56a87da87d973a9c5baa4e7438a9d20121d28`, as recorded in `NATIVE_SDK_LOCK.json`.

Its original [src/platforms/rcore_web.c](https://github.com/raysan5/raylib/blob/dbc56a87da87d973a9c5baa4e7438a9d20121d28/src/platforms/rcore_web.c#L167) implements `WindowShouldClose()` with an unconditional `emscripten_sleep(12)` followed by `return false`. The source comments explicitly say this function is not called by a web-ready application using `emscripten_set_main_loop()` to let the browser own frame execution. SHA256 of that exact raw file: `874bf1465970dbdb9e6a8103f3f4fba3df730697ee7cbb47e04ef7fd3ddb4ece`.

Original Origami `OG_UpdateFrame()` calls `WindowShouldClose()` after updating native viewports and processing their Microui controls. The existing browser adapter already invokes a complete update/render frame through requestAnimationFrame. Retaining the synchronous close-loop shim therefore inserts an asynchronous pause inside each frame. A pointer transition delivered during that pause can reach raylib's end-of-frame previous-state update before the next native control callback observes its edge.

The scoped browser-derived `origami.c` adapter now verifies exactly one `return WindowShouldClose();` anchor and replaces it with `return false`. The original vendor and SDK sources remain unchanged. Web exit semantics remain the SDK's original always-false behavior; only the unwanted close-loop sleep is removed. The separate guarded `OG_Init(...,0)` adaptation leaves frame pacing to requestAnimationFrame.

The read-only global trace observes real left/right pressed, released and down states before and after native update; native Workspace callback counters and passive canvas DOM event traces remain independent observations. Genuine pointer, Inspector, context-menu, text entry, duplication, alignment and ZIP restoration tasks continue to use actual browser input. No selection, menu callback or model edit is synthesized to make those tasks pass.

Source e020849's actual trace demonstrated an observed press before update with no corresponding Workspace edge; the same run passed the template task in both Chromium and WebKit, but failed the separate pointer workflow. Runtime acceptance of the close-loop correction is pending a matching compiled gate. This source audit alone does not claim a successful release or complete video parity.
