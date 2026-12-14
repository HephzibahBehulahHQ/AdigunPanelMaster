# Source-backed schematic workspace increment

The original Adigun frontend draws the actual separately licensed QElectroTech element data, not QElectroTech program code. The audited bank has eight definitions: six named electrical symbols with 91 explicit source terminals and two unscaled assembly graphics. A source symbol does not establish device behaviour, physical millimetres, manufacturer-exact CAD, physical 3D binding, or electrical suitability. Blank source port names remain blank.

## Integration contract (root owns shared includes and transport)

- Copy `qet-schematic.js`, `qet-workspace.js`, `qet-workspace.css` beside the existing native host index. Add the stylesheet and scripts, compiler first; the workspace can load after frame.js.
- Generate the backend bank with `scripts/build_qet_symbols.py` and copy the resulting `qet-symbol-bank.json` into the same immutable native source directory. It is fetched relative to that directory, with source-identity and normalized-content SHA256 verification before use. Do not modify definitions to add fingerprints or derive simulated ratings.
- Add the four-locale Project command for `AdigunSchematicWorkspace.open()`. It calls optional `AdigunPanelCoordinator.activate('AdigunSchematicWorkspace')`; `close(false)` is supported. The cabinet canvas remains mounted and its geometry/camera/UUIDs are not intentionally changed. Actual combined native preservation is a separate test gate.
- API: async `ready()`, `open()`, `importText(JSONorSVG)`, `exportSVG()`; synchronous `close(focus=true)`, `snapshot()`, `exportJSON()`, `sourceBank()`. The returned document snapshot is a copy; the verified source bank is recursively frozen. Empty snapshot before load is null. Invalid imports retain the current document. UI imports and new drawings are undoable, with 32 bounded history snapshots.
- Root owns strict native ZIP companion lifecycle. The workspace currently offers explicit JSON and attributed editable SVG local download/upload only. Do not describe schematic data as included in native ZIP until strict companion save/fresh-reopen acceptance passes. No cloud/account/AI/physics service is introduced.

## Actual interactions

Parts shows searchable source glyphs and names; choosing a part then clicking the drawing creates an explicit UUIDv4 placement. Pointer drag, 90° rotation, duplication, project labels, numeric position edits and delete operate on that document. Wire connects actual immutable source terminal IDs; blank drawing clicks add explicit bends; wire properties reconnect endpoints or clear bends, and selected bend handles can be dragged. Moved/rotated source endpoints recompute wire geometry. Crossings are not inferred junctions. Arrow keys/R/Delete and Ctrl/Cmd-Z support editing; touch uses pointer capture, not hover. More opens inside its trigger shell and closes on toggle/outside/Escape/selection/mouse leave with 180ms gap grace. Persistent palette/properties are separate from transient menus.

The renderer retains actual lines/rectangles/ellipses/polygons/arc paths/source text/dynamic annotation frames. Source keep_visual_rotation is honored. User captions do not infer or rewrite source port names. QET drawing units remain explicit. SVG contains independently reproducible document, used-source fingerprints and complete attribution; imports reject changed graphics/metadata/credits rather than silently substituting a source bank.

## Verification

`QET_SYMBOL_BANK=.work/qet-symbols/qet-symbol-bank.json node tests/qet_schematic.cjs` checks actual source IDs/91 terminal facts, normalized primitive/port tamper rejection, quarter-turn endpoints, failed-edit preservation and bounded undo.

`NODE_PATH=... QET_SYMBOL_BANK=... node tests/qet_workspace.cjs [webkit]` runs genuine pointer place/drag/rotate, actual terminal connection/bends, label/undo, strict SVG fresh-browser reopen, four locales/themes and 320px dropdown bounds in a source-module harness. This standalone harness has no fake native engine; it cannot establish combined cabinet/storage/physics acceptance. Artifacts are retained under `.work/qet-workspace-proof` with that scope stated.

`python tests/qet_browser_roundtrip.py BANK ARTIFACT_DIRECTORY` independently parses exported SVG using the Python backend, checks graphics/metadata/source digests/attribution agreement, exact JSON equality and actual endpoint graph. It also checks all eight source definitions at four quarter-turns when that artifact exists. Chromium is locally available; WebKit must run in CI if its browser runtime is absent locally.
