# Model-source transport foundation

`frontend/bridge/model-source-storage.js` implements a strict optional source
companion contract. Project ZIP save/reopen now calls it, excludes it from native
filesystem input and clears stale metadata on native-only restore. Local archive
tests pass; compiled browser acceptance remains pending. It does not admit the
industrial research models or provide placement/source downloads yet.

The companion binds each source-derived native definition's exact bytes,
RFC 8785-compatible JSON identity material, catalogue identity, GPL notice and
opaque corresponding-source archive. It verifies SHA-256 before acceptance,
deduplicates shared archives and rejects unknown fields, missing obligations,
unsafe filenames, altered sources/notice/identity, unreferenced archives and
noncanonical base64. Limits are 2 MiB JSON, 1 MiB decoded source archives,
128 models/archives and bounded identity depth/node/string counts. Source ZIP
bytes are downloadable data; the module never extracts or executes them.

`node tests/model_source_storage.cjs` exercises transport and rejection using an
inert fixture, which is not a runtime device or component geometry. An additional
local check against the actual preserved industrial candidate CCM300 native,
identity material, NOTICE and source ZIP passed: candidate
`APM_DETAIL_1f44c1d306c4ae783c9c3e89c8401b8fa0293f59`, 101847 source bytes,
141979 companion bytes. These sizes establish transport only, not compiled
native placement, project reopening or device authenticity.

The connected archive guards retain existing ZIP CRC/path/16 MiB/1024-entry
limits and reject missing obligations before a saved ZIP is produced. Transport
tests seal, package, unpack and verify original native and companion bytes;
failed replacements retain prior metadata. Actual compiled fresh-tab reopening
and model inspector source/licence downloads remain required before GPL
candidates can be enabled.
