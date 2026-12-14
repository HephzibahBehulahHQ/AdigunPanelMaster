# Model source companion foundation

Status: isolated codec and trusted-context Node native-archive support; not
loaded or configured by the Studio. No GPL source candidate is admitted.

The prepared `model-source-workspace.js` reads an approved bank and the opaque
source bundles from the native preload. Its browser provider makes no source
network request. Verified notice/licence text also preloads. On reopen it can
retain the exact validated project-carried bundles for export/download without
falling back to library resources. A native-only reopen clears carried sources.
It is a tested factory at this stage, not a loaded Studio feature.

`frontend/bridge/model-sources.js` builds and verifies the proposed
`adigun-model-sources.json` companion. It retains source archives as opaque binary
downloads. It never extracts, executes or passes source files to native C.

The caller supplies an internally approved model bank, actual saved native-file
bytes, and the complete set of required model IDs. None of that authority may be
constructed from the incoming companion. Models must match their approved
descriptor, intrinsic source identity, exact saved native SHA-256, notice hash,
licence and source-bundle binding. The companion alone is not model admission.
`contextForFiles` derives obligations from actual native definitions, including
unplaced files being distributed. Known approved IDs cannot evade obligations
by stripping their source metadata. Unknown GPL definitions reject.

Version 1 has exact top-level fields `format`, `version`, `models`, `bundles`.
The format is `adigun-native-model-sources-v1`. Each model has `catalog_id`,
`native_sha256`, `source_identity`, `license`, `notice_sha256`, `bundle_sha256`.
Each bundle has `sha256`, a safe fixed `.zip` download filename, `byte_length`
and canonical `base64`. Shared SHA-256 bundles deduplicate. Missing, extra,
duplicate, unreferenced, altered or unsafe data reject before returning a result.

Budgets are 2 MiB encoded JSON, 1 MiB aggregate decoded source archives,
256 model entries and 128 unique bundles. Metadata has separate bounded
depth/node/string checks; large base64 strings do not weaken the existing native
JSON parser. This module does not relax the native archive's 16 MiB, path,
entry-count, CRC, provenance or integrity-seal requirements.

`node tests/model_sources.cjs` exercises binary preservation, shared bundles,
approved authority, mutations, unsafe filenames, invalid UTF-8/base64, quotas,
empty legacy obligations and failure preservation. Its synthetic fixtures are
transport tests, not evidence that a physical model has been admitted.
`node tests/model_sources_package.cjs` separately exercises the exact whitelisted
filename, identity seal, CRC/byte-preserving ZIP, missing/stripped/stale source
rejection and native-only compatibility. The native C import loop explicitly
excludes this companion. Browsers without configured source support reject it
before import; an archive may not supply its own trusted bank.

A separate local read-only verification against the retained CCM300, PZEM-021
and LRS-150-24 candidate native files and full corresponding-source bundles
passed: three distinct source bindings, 481457 encoded companion bytes. Their
original bundle hashes/CRCs also passed without extracting or executing inner
archives. All three remain `runtime_admitted:false`.
The same three unplaced definitions/source bundles also roundtripped alongside
an actual compiled native project through Node archive verification: existing
native bytes/UUIDs, plate and Z companions remained unchanged. This establishes
transport preservation, not placement, native C or browser/source admission.

Still required before enabling a model: independent geometry/rights approval,
runtime model bank and source/notice downloads, preserved offline source
downloads after fresh reopen, rejection
without losing active work, and real two-engine browser tests. Native-only and
current CC-BY projects must remain compatible. No new source model is exposed
by this foundation commit.
