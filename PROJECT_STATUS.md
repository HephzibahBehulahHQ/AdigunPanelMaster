# AdigunPanel Master current status

Updated 13 December 2026. Sole current status; requirements: docs/ACCEPTANCE.md. Full goal active and incomplete. Work branch: feat/native-project-files. Draft PR: https://github.com/HephzibahBehulahHQ/AdigunPanelMaster/pull/2

## Product and boundaries

Independent AdigunPanel Master combines actual Apache-2.0 PanelMaster CAD with our independently implemented Outerport-style engineering graph/verification. Outerport is a proprietary design reference, not available backend source. Owner requirements are preserved in docs/OWNER_BUILD_PROMPT.md. The HB template revision e98e2ade0489adde60a4f5c1030bc9ec091162a0 was inspected and adopted locally with asset provenance. No template or sibling-product runtime/build/provider dependency is introduced. Spice remains paused with its own merged/published PR #12 handoff.

## Implemented and verified

- Strict frozen Pydantic graph validates identities, terminal references, contact contracts and finite values. Educational motor sizing, bounded fixed-clock drainage failover and graph-derived CSV component list run through the CLI. Seven Python tests pass. NC produces 121 computed samples; NO produces cited polarity/failover failures. These are bounded reference calculations, not a complete electrical/PLC/HMI runtime or certified vendor BOM. See docs/MODEL_LIMITS.md.
- Imported 103 original native files from PanelMaster revision 4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1. Git blob and SHA-256 integrity records are in vendor/panelmaster/UPSTREAM.json. Original source, notices and native examples are preserved. Help/media about 91 MB remain unimported. IBM Plex OFL notice is included; SVG/DXF helper redistribution terms remain unresolved for release.
- Five actual native C assertion groups pass: physical parent/child coordinates and rotation; anchors; mounting/rail propagation; reparenting; cycle/base protection. No replacement CAD math or renderer stubs are used.
- Full original Linux application compilation succeeded in CI runs 49043406142 and 49043413959 after the local adapter corrected static-library link order. Pinned raylib SDK integrity and original development resource paths are enforced by scripts/build_native.py.
- CI run 49044561666 at source d9d54e8368911c3f28f9a55b6f670d05fc93f71c passed both jobs and captured an actual visible, live native window under Xvfb. Evidence was committed at e5fe32172e84c165e8f9ab9f19bc1a8654ca4b50. Visual inspection of docs/evidence/upstream-native/native-menu.png shows the upstream startup logo and File/View/Help row, but NO open File dropdown. The automated click did not establish menu interaction. This is startup evidence only, not GUI workflow acceptance or final branded media.
- Initial source checkout recovery reproduced the Python tests, trace, asset hashes and unchanged CNAME. It was not an isolated dependency/container or CAD build proof.

## Component references

Owner-supplied HB repositories are references for locally copied parts only. docs/COMPONENT_REUSE_AUDIT.md and docs/COMPONENT_REFERENCE_DISCOVERY.json record the first six source audits. Reported inventory counts are not independently validated working-component counts and must not be summed across duplicate order codes. ElectroCAD terminal maps and EplanAI physical representations are promising; PowerLab explicitly includes inventory-only entries. No referenced component has yet been adopted. Require exact part identity, dimensions, terminal topology, behavior, rights, provenance and relevant tests before marking a part ready.

## Live development preview

PR #2 merged at 6d535f67a4ae31630344325aad2b45367361b7f4. Main validation/publication run 49048283699 passed all four jobs. The guarded publisher committed the verified static package at 90dacd158ebd0b3ad1332748dd72616bcb17d4d1. Existing legacy main/root Pages publication and CNAME were preserved. Pages run 49048443443 succeeded; build 1459419159 reports built for that exact published commit.

Live landing: https://adigunpanelmaster.hephzibahbehulah.com/?v=90dacd15 . Native Studio: https://adigunpanelmaster.hephzibahbehulah.com/?v=90dacd15#studio . This is explicitly a development preview, not full product acceptance. Availability metadata remains coming-soon; no backend service was activated.

Implemented frontend: local HB identity/navigation/footer, own GitHub link, fixed Studio shell, persistent en/de/yo/pcm common labels and light/dark themes, working educational motor-sizing lesson, actual compiled native CAD with a real cabinet example and geometry JSON download. Account, Trial and BOT controls occupy the Studio toolbar, open in anchored dropdowns and show disabled backend actions as requested. Search and specialist native CAD translations remain pending. Native dimensions/data are preserved; geometry JSON is not a native assembly save format. Mounted work survives landing/Studio navigation. Refresh limits are disclosed and the native frame requests an unload warning when work exists.

Final candidate checks passed in both repository-root and packaged-root layouts at 1280×800, 390×844, 667×375 and 320×640: numerical sizing response, four shell languages, themes, dropdown toggle/switch/Escape/mouse-leave, unchanged workspace bounds, visible lesson results, footer non-overlap, actual WASM/library initialization, real cabinet dimensions, geometry download, retained native work across navigation and clean browser console/resources. Browser native task checks use desktop size; mobile native editing, touch, WebKit and full specialist localization are NOT established.

Live HTTPS readback verified all 23 receipt-listed files against the tested package hashes, including HTML, CSS/JS and the immutable source-versioned WASM bundle. See docs/evidence/live/readback.json. Direct live interaction from this executor's Chromium was blocked by its certificate trust error; no trust bypass was used. Exact package browser interaction passed in CI; live HTTP/hash verification must not be described as a direct live-browser task test.

## Pending work and release state

Next: complete actual native component/edit/save/reopen tasks and connect native geometry with the canonical graph/compilers. The browser library now resolves its real assets and two public extensible aliases; that initial path integration is verified. Full native format/export and editing coverage remain pending.

Complete native Studio integration, full en/de/yo/pcm UI/help, account/search, genuine product media, independent server-issued 240000 ms trial, configured product-aware BOT, legacy parsers, interoperability, responsive/service/security and release evidence remain pending. Keep unavailable services and coming-soon flags disabled. Existing CNAME adigunpanelmaster.hephzibahbehulah.com is preserved. The development preview is merged and live as recorded above; the complete product remains unfinished.

The root-route packager fingerprints CSS/JS, versions native engine/data assets under the exact source SHA, verifies hashes and preserves CNAME/availability metadata. The existing publisher is retained; no DNS, account, provider or sibling-product connection was introduced. Continue feature work on a new scoped branch from current main.

## Native project-files work branch

Work in progress, not deployed: C bridge adapters call original component placement, transform, SavePanelAssembly and LoadAssembly APIs. Native panel files will be transported unchanged in a bounded ZIP32 stored-entry archive. Node tests pass for exact-byte roundtrip, standard CRC vector, corrupt/truncated headers, path and size rejection; Python zipfile independently reads the result and UTF-8 data. CI run 49049688255 at source 1db5a38138d8886176f724349f631dff87f5a080 passed all native/core/browser jobs, including actual menu placement, native API transform to 25 mm / 40 mm / 90 degrees, ZIP download/upload, full geometry/anchor equality after reopening, and independent Python verification of original source bytes and the saved transform. Native project controls are on the work branch only; not yet merged or deployed. A post-publication live-browser verification job is being added; it is not yet exercised. Current archive scope excludes attached drawings/title blocks and constrained-anchor imports until their lifecycle/cycle validation is tested. The live preview above remains unchanged.
