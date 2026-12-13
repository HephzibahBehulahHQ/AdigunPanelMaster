# AdigunPanel Master current status

Updated 13 December 2026. Sole current status. Full goal active and incomplete; requirements: docs/ACCEPTANCE.md, docs/INTERFACE_TARGET.md and docs/OWNER_BUILD_PROMPT.md. Spice remains paused after its separate PR #12 handoff. This repository has no sibling-product runtime, service, provider or build dependency.

## In progress — full-design ZIP transport

Branch feat/electrical-design-archive builds on PR #23 without changing its review candidate. Local archive tests preserve full authored electrical-design JSON and original native bytes, enforce its shared fingerprint, require native identity metadata and reject reports that disagree with the logical graph or explicit UUID mapping. Studio import/export/save/reopen integration and real-browser roundtrip evidence are pending. This branch is WIP, not merged or deployed.

## In progress — canonical electrical design format

Branch feat/canonical-electrical-projects adds a versioned electrical-design document containing the complete graph and explicit persistent UUID assignments. Graph 1.1 uses RFC 8785 canonical bytes shared with ECMAScript; legacy 1.0 fingerprints remain unchanged. The CLI explicitly migrates an input graph and optional matching UUID mapping. Local 29-test suite passes, including independent Node canonicalization vectors, altered-contact fingerprint rejection, migration/source preservation and CLI roundtrip. A standalone JavaScript contract also validates and fingerprints complete documents, with Python roundtrip and hostile-input checks. It is not yet attached to a Studio command. Remote CI is pending. This branch is not merged or deployed; native ZIP integration and Studio electrical editing are still pending. No canvas or live service changes are claimed.

## Done — current live development preview

Live application source: 855187398df4af488b82be73fa0dcc72f11f7dc5. Publication commit: bb9ec67dd2d152306d2dcb622fc2431b332f3de2. PR #20 adds saved-project report storage. Studio inspector PR #17 introduced the UI at 978d625b1f9e56ce2310249b256c2028ddfdb38f; PR #18 moved its live-test Python dependency installation ahead of the browser fixture task. Existing legacy main/root Pages and CNAME adigunpanelmaster.hephzibahbehulah.com are preserved. No account, trial, BOT or sibling-product service was activated. Availability remains coming-soon because the complete combined product is unfinished.

Landing: https://adigunpanelmaster.hephzibahbehulah.com/?v=85518739 . Studio: https://adigunpanelmaster.hephzibahbehulah.com/?v=85518739#studio . These links select the latest verified package. Documentation-only repository commits may follow without changing the published application source.

The Studio uses one official company header/footer, a full native camera and floating product/project tools, utility rails, compact telemetry and a real native component dock. Contextual native properties/library/tree panels retain original callbacks and do not resize the canvas. Default wide view keeps at least 90% of the canvas unobstructed. Physical geometry stays in millimetres. See docs/INTERFACE_TARGET.md.

The new graph icon/Project command opens a closed-by-default floating binding-report inspector. It imports version 2 report JSON, checks exact live native UUID/catalog identity, displays current physical data/source citations and selects the corresponding native surface. Move/rename updates the inspection; missing/changed-catalog references cannot select another copy. Invalid replacement imports retain prior data and native work, and markup renders as text. It has four inspection languages en/de/yo/pcm and parent light/dark themes, bounded/paginated content, exposed close/Escape focus targets and usable narrow/short layouts. Project also exports actual instance-ID JSON. The read-only report is now stored with native ZIP saves; canonical editable electrical graphs/configuration are not included yet. See docs/PROJECT_REPORT_STORAGE.md. See docs/STUDIO_BINDING_INSPECTION.md.

The parent shell has local HB branding/navigation/footer, own GitHub link, en/de/yo/pcm labels and persistent themes. Account/Trial/BOT dropdowns exist with backend actions disabled as requested. Full specialist native localization, help and search remain pending. The educational motor-sizing lesson and strict graph/fixed-clock drainage CLI remain bounded reference calculations; they do not establish a complete electrical/PLC/HMI runtime, standards check or manufacturing BOM. See docs/MODEL_LIMITS.md.

## Native data and engineering foundations

Actual Project commands place the bundled native breaker, download a ZIP containing original .mwa/.mwt/.mwc bytes and reopen it through the original native loader in an empty Studio tab. Existing work is retained rather than silently replaced. Panel-only archives exclude attached drawings/title blocks/images and constrained-anchor import. Native geometry JSON remains a separate snapshot. Mounted work survives landing/Studio navigation; refresh limits and unload warnings remain explicit.

Product-owned lifecycle hooks assign persistent UUIDv4 identities to placed native objects, preserve them through move/rename and restore them from the hash-checked adigun-identities.json ZIP companion. Copies/replacements receive distinct identities; deletion retires the old entry. Original native bytes and all 103 pinned vendor files remain unchanged. The companion covers every placed instance and every native-file hash. Legacy ZIP transport remains accepted. Limits: 16 MiB/64 entries total, 2 MiB identity metadata and 10,000 placed instances; base panel surfaces are excluded. See docs/PERSISTENT_NATIVE_IDENTITIES.md.

The CLI compiles canonical graph JSON, paginated logical connection SVGs, all-terminal schedules and source-linked parts CSV with a hash manifest. It does not claim complete standardized schematics, physical routing or rated parts. Version 1 native bindings pin graph/snapshot hashes. Version 2 bindings identify an explicit persistent UUID and expected catalog ID while retaining the reviewed electrical graph hash. Movement/rename can update actual geometry; deletion/replacement and graph/catalog changes fail explicitly. Citations, unbound components/UUIDs and surfaces without IDs remain inspectable. See docs/CONNECTION_REPORTS.md, docs/NATIVE_BINDINGS.md and docs/PERSISTENT_GRAPH_BINDINGS.md.

## Tested

All five jobs in current-source run 49066904263 passed: deterministic core, full original native build/startup, actual browser workflow, publication and real public-site verification. All 28 published files passed normal TLS-verified SHA-256 readback. Current public captures/reports, native-binding-report.json and persistent-binding-report.json are retained in docs/evidence/live-browser.

Twenty-two Python tests and five original C assertion groups pass. Native source integrity covers 103 original files pinned to PanelMaster 4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1. Browser tasks use actual native geometry/IDs, original ZIP download/upload, full geometry/anchor equality after reopening, independent Python ZIP/source-byte/UUID/hash checks, stable identities through move/rename/reopen, distinct delete/replacement identities and rejected invalid ID restoration. UUID graph mappings follow actual before/moved/renamed/reopened captures and reject a deleted identical catalog copy. The CLI is exercised against captured native data.

Canvas checks cover 2048×1098, 1280×800, 390×844, 667×375 and 320×640, actual native resize readiness, floating HUD non-overlap and wide unobstructed area. Shell/lesson tests cover four languages/themes, numerical response, dropdown closure/fit, footer hit targets and no asynchronous canvas shift. Inspector tasks use real Python-compiled report files, actual ID export/file import, native selection/move/rename of the intended duplicate, missing references, invalid imports, markup safety, four locales, themes, responsive bounds/close hit targets and Escape focus return. Desktop and narrow captures were visually inspected before merge. Native model values stay exact; display uses seven significant digits to reflect the native single-precision model.

Complete mobile editing, touch, WebKit, large-project performance, full specialist localization and final hardware/service/security acceptance are not established. Green checks establish the tested development scope, not full product or owner visual acceptance.

## Saved-project report storage

PR #20 merged at 855187398df4af488b82be73fa0dcc72f11f7dc5. Native ZIP saves include an optional validated adigun-binding-report.json companion with exact authored UTF-8 bytes. Existing package hashes cover the report alongside native files, and it requires the identity companion. Project reopening verifies all data before native loading, restores UUIDs, then restores the report into the closed inspector. Report companions stay outside the native C loader's inputs. Native-only ZIPs remain readable and clear prior inspection data. Missing references are retained for review without catalog fallback. Original .mwa/.mwt/.mwc bytes and model geometry remain unchanged.

Candidate d816e590974447e795fa18ec694aec20a0f684f5 passed run 49066603765, including combined save/reopen with exact report bytes/original UUID selection and native-only compatibility/stale report clearing. Independent Python ZIP/JSON/SHA-256 checks verify both variants. The restored report capture was visually inspected. This persists the compiled read-only report, not a canonical editable electrical graph. See docs/PROJECT_REPORT_STORAGE.md. All five jobs in current merged-source run 49066904263 passed, including actual public combined/native-only project tasks and SHA-256 readback of all 28 files. Current captures and reports are retained in docs/evidence/live-browser.

## Next

Implement canonical electrical graph/configuration storage and genuine synchronized engineering editing/views. Full electrical/P&ID sheets, 3D/routing, vendor-backed sizing, PLC/HMI/process execution, ingestion, recordings, full help/search/localization, independently configured accounts/server-issued 240000 ms trials/BOT, privacy/security and final platform/release acceptance remain pending. Default canvas stays open and large; engineering views must be genuine collapsible/floating panels.

The adopted HB template revision is e98e2ade0489adde60a4f5c1030bc9ec091162a0 with local provenance. Native source/notices and IBM Plex OFL are retained; SVG/DXF helper redistribution terms remain unresolved for complete-release review. Public help/media remain unimported. docs/COMPONENT_REUSE_AUDIT.md records audited reference candidates; those component banks have not been adopted or represented as 20,000 working parts. Outerport remains a design reference, not a fork of proprietary internals.

ESTIMATED FINISH TIME (whole task): unknown. ETA (Europe/Berlin): pending; no supported complete-product date.
