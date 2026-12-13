# Studio service-menu timing investigation

This is a local diagnostic record, not a deployed-release or full acceptance claim. The owner reported the published UI gate failing because Trial was still visible after a genuine mouse move to `(1, height - 2)` and a 300 ms wait.

The preserved actual native f6b3be66 preview was served at port 8895. Candidate JavaScript was explicitly overlaid on the original engine; no C APIs, timers or pointer input were mocked. A before probe passed all four Trial mouse-leave cases: footer and actual native-frame targets at 1280×800 and 320×640. Later probes under concurrent native-browser load reproduced the unchanged 300 ms assertion failure, including the exact footer target. Therefore an initial passing probe did not establish a repair.

An observational copy of the proposed geometry helper logged real parent/child pointer coordinates and its ordinary timer callback. It classified both points as outside correctly. In one captured 1280-wide probe:

| Target | Real pointer move, epoch ms | 180 ms callback executed, epoch ms | Observed delay |
| --- | ---: | ---: | ---: |
| Footer `(1,798)` | 1797179967954 | 1797179968793 | 839 ms |
| Native frame, parent coordinates `(1,408.5)` | 1797179980073 | 1797179980618 | 545 ms |

The earlier fixed 300 ms reads saw Trial visible. When the diagnostic callback eventually ran, its geometric check found no open parent popup: the existing application handler had already closed it. The pointer events were delivered, and there was no observed popup reopening or page error. This supports delayed execution during native initialization/concurrent load, rather than establishing a missed hover event as the cause. It does not prove all possible hover behavior correct.

The coordinating agent owns the core browser check: wait for genuine native readiness and two actual animation frames before exercising service menus, retaining its existing 300 ms assertion. No increase to that assertion, renderer mock, focus change or model mutation is part of this investigation.

The unproven passive mouse-geometry changes were restored to the exact helper source before commit c11882d. Their commits and local observational copies/logs remain preserved. Existing cross-frame click/Escape coordination remains intact. The focused diagnostic test requires packaged APIs by default; local overlay and capture-only reporting are explicit environment options. Capture-only output is evidence collection, never an acceptance pass.

Retained small receipts are in `docs/evidence/menu-leave-timing/`. Instrumented code used only for observation and the remaining local reports remain under `.work/`; they are not runtime files.
