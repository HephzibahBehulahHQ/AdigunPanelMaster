# AdigunPanel Master current status

Updated 13 December 2026. Sole current status; requirements: docs/ACCEPTANCE.md. Work branch: feat/panelmaster-foundation. Full goal active and incomplete.

## Verified baseline and scope

- Target repository: HephzibahBehulahHQ/AdigunPanelMaster; initial main 930bc9ccef6399808454e7e6c418fff632404d19. It contains planned-product metadata and CNAME, not an application. Preserve that existing domain and truthful coming-soon flags.
- Product combines native PanelMaster CAD with our independently implemented Outerport-style design/verification system. Product display name is AdigunPanel Master. Owner architecture is preserved in docs/OWNER_BUILD_PROMPT.md.
- HB template inspected at e98e2ade0489adde60a4f5c1030bc9ec091162a0. Applicable root, navigation, fixed-Studio, landing, four-language, menu, account/trial, media, canvas, domain and recovery rules are adopted in local AGENTS.md/acceptance. Tokens and official logo copied byte-identically with hashes; navigation adapted to local paths/own repository. No remote template runtime/build dependency.
- PanelMaster source reference: 4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1, Apache-2.0. Its source, documentation and existing browser/WASM demo were inspected, but native source is not yet imported/built here. Public library contains examples; larger-library rights remain separate. Outerport terms describe proprietary software; public website and prompt are design requirements, not proof of available Studio source.

## Implemented and tested locally

- Strict frozen Pydantic graph with cited components, terminal references, control/power wire types, PLC tag/contact contract, revision, duplicate/dangling/self-wire validation and finite physical values.
- Educational motor-current calculation, bounded catalog breaker selection and overload range/setpoint calculation. Limits exclude inrush/thermal/short-circuit/standards certification.
- Actual bounded fixed-clock drainage reference computes duty hysteresis, overload contact polarity, PLC failover, water balance and latched HMI alarm. NO fails the expected NC seam and failover; NC fixes the computed behavior. Incomplete/unexercised scenarios do not pass silently. This is not a full IEC 61131-3/electrical physics/HMI runtime.
- CLI emits JSON trace/diagnostics and graph-derived CSV component BOM. Citations accompany seam/failover failures. No screenshots or prerecorded traces stand in for these computations.
- Seven unittest cases passed locally, covering graph roundtrip/non-mutation, invalid identities/endpoints, numerical sizing boundaries, nonfinite inputs, NO-to-NC behavior/citations, changed-input/repeatable traces and bounded/incomplete scenarios. Correct NC CLI and CSV CLI ran successfully. NOT TESTED: native CAD, UI, browser, vendor data, actual hardware, real providers, full compilers or deployed service.

## Synchronization and next action

Initial source checkpoint verified at remote 653d1032fe5a6625de11480a6fe71000a034ce6c (tree c891240aabf186776ee3ce63409ec149b8ba6884), identical to local source commit 5068492049b66081c2c0c770ed3f44b5f14cd880. Draft PR: https://github.com/HephzibahBehulahHQ/AdigunPanelMaster/pull/2 . A fresh checkout of that exact remote source reproduced all seven tests, the passing NC CLI with 121 computed samples, approved-asset hashes and unchanged CNAME, using the executor's installed Pydantic 2.13.4. This is checkout recovery, not an isolated dependency/container or CAD build test. Status-only follow-up receipts are recorded in the PR to avoid self-referential commit hashes. No main merge or application deployment is claimed.

Next: import/review the actual PanelMaster native source and dependencies/licenses; build native/browser baseline and exercise documented surfaces/anchors/export/save workflows. Extend the canonical graph and deterministic sheet/BOM compilers with typed adapters, retaining native mm units and stable IDs. Continue lockstep solver coverage and real 3D routing before representing those as available.

Landing/Studio, complete en/de/yo/pcm UI/help, theme/account/search, genuine media, independent server-issued 240000 ms trial, configured product-aware BOT, legacy parsers, full interoperability, privacy/security and final responsive/service/release evidence remain pending. Keep unavailable services and current public availability flags disabled. Never introduce Spice/provider/runtime coupling. Spice is paused with its handoff merged/published in its own PR #12; do not resume its development here.

## Native source import checkpoint

Imported 103 native files (unused Windows thumbnail caches excluded) from the pinned PanelMaster revision, including the original Apache license, source/header files, bundled dependency notices, assets and example formats. Every file passed its upstream Git blob hash plus recorded SHA-256. vendor/panelmaster/UPSTREAM.json lists copied paths/modes and excluded help/media with source hashes. These are native source files, not a replaced UI. Help/media (about 91 MB) remain unimported for this first build stage; do not claim a complete website/media import. The executor has gcc/make and bundled raylib web headers/archive, but no installed raylib development package or Emscripten command. Actual native/browser builds and runtime behavior are not yet verified. Next: compile native core tests using the real source, then provision/build the exact renderer dependencies in the product workspace or CI. The current public availability remains disabled.

## Actual native model validation

The original imported solver/surfaces/utils C code compiled locally with gcc and original bundled headers. Five assertion groups passed: parent/child rotation and physical coordinates; base/offset/center/mirror anchors; propagation into mounted children and extensible rail length; reparenting preserving global position/rotation; cycle/base protection. Source hashes are checked before compiling; no replacement CAD math or graphics/UI stubs are used. See docs/NATIVE_BASELINE.md for scope and license review. The full native renderer and GUI/file exports remain untested. IBM Plex OFL notice was added from official IBM sources. SVG/DXF helper redistribution terms remain unresolved for full product release. Native import source checkpoint f611730f7f968be1d73dce202e42191d33e3f931 was verified remotely; current follow-up receipt will be recorded in the PR. A normal git credential now works on this executor; use a public noreply author identity to respect account email privacy.

## Full native build candidate

Added a source-integrity-checked native build script and pinned raylib 6.0 archive/revision/hash. It invokes original upstream statics/Linux build functions with local SDK paths. This executor lacks native X11/OpenGL development headers; the repository validation workflow provisions those only on its isolated Ubuntu runner and attempts the full original application build separately from core/model tests. CI result, GUI operation, file roundtrips and browser port are pending. The workflow validates source only and does not publish an application or change DNS.

CI push run 49043233579 at d0712339a1e6b404940a9ac6fbd1063b95b96d82 passed the deterministic core/native-model job and compiled all 34 original application source units. Full app linking failed because the upstream shared-library order puts X11/math before static raylib under GNU --as-needed. The product build adapter now reorders native linker dependencies after raylib without changing upstream source; the rerun remains pending. Owner supplied the other HB product repositories as potential component references: audit actual counts, rights, physical dimensions, models/pins and tests before copying useful parts locally; do not connect their runtimes/providers.
