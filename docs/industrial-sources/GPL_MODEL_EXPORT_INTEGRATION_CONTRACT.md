# Proposed GPL model export integration contract

This is an integration contract, not implemented archive support. The CCM300 candidate remains `runtime_admitted:false`. Do not add a GPL candidate to the CC-BY-only runtime bank/staging guard or weaken the current package validator to make this document appear implemented.

## Intrinsic source identity

The candidate's native `adigun_detailed_source` and mesh `provenance` carry the exact `corresponding_source_bundle` descriptor: a fixed bundle filename, SHA-256, GPL-3.0-or-later licence, COPYING filename and `requires_project_export_companion:true`. This descriptor is included in RFC8785 source-bound identity material. Source changes cannot keep the same native catalogue ID unnoticed.

The bundle contains the original retained GPL source files/notices, modified standalone model generator/parameters, exact independent conversion support helpers and pinned SDK requirements. The generated BRep/native/mesh are derived model data under the model collection's GPL terms. Unrelated product code/native engine is not relicensed. Terminal keep-out remains a separate fact, not fabricated geometry.

## Runtime admission gate

Before enabling placement/export, the integrator must stage the full COPYING/attribution, corresponding-source ZIP and generated native/mesh under explicit per-asset licence metadata. Validate actual hashes and provide source/licence downloads in the model inspector. CC-BY source guards remain separate; a new explicitly approved GPL contract must be tested. No paid-library or ambiguous rights are inferred from the code's licence.

## Proposed strict project companion

An optional new file, for example `adigun-model-sources.json`, may be introduced only with an explicit versioned schema and tests. Existing validators currently do not support it; do not silently allow arbitrary ZIPs, code files or media.

A proposed schema contains:

- `format: adigun-native-model-sources-v1` and an integer version.
- `models`: unique catalogue IDs with exact saved native-definition SHA-256, approved source identity material, licence, notice hash and a required corresponding-source bundle SHA-256.
- `bundles`: deduplicated objects keyed by SHA-256, carrying fixed safe download filename, exact byte length and bounded base64 bytes for the corresponding-source archive. Retain the complete licence/copyright/modification notice, including the original source files inside that archive.

The companion stays outside the C geometry loader, as authored design/report companions already do. The inner source archive is opaque downloadable data: verify bytes/hash, never auto-extract, execute or import it. Source URLs are attribution/context, not a substitute for preserving the required source bundle with the saved project.

An initial implementation can retain the current overall 16 MiB native-package budget, 1024 entry/path/CRC guards, JSON depth/node bounds and add a dedicated bounded companion limit (for example 2 MiB JSON / 1 MiB decoded unique source archives). Reject unsupported or oversized source obligations before producing a supposedly complete saved package; preserve the active project and original downloads. Larger projects need an explicitly versioned/tested extension, not dropped source or relaxed untrusted-input checks.

## Required acceptance tests

1. Place an admitted exact model ID, save the project with source bundle/licence/notice, reopen in a fresh tab, verify original geometry/UUIDs/source bytes and recover the same source download offline.
2. Multiple instances/models sharing a bundle deduplicate it without removing model-to-bundle bindings.
3. Reject missing required bundle, altered base64/length/hash, source metadata or native-definition mismatch, duplicate IDs, unsafe filenames, unsupported version, unknown fields and exceeded quotas. Rejection retains existing work.
4. Native-only/CC-BY projects remain compatible and never inherit unsupported GPL/source assertions; no automatic whole-project licence rewrite.
5. A user-provided existing archive is preserved on failure. No runtime source file is silently substituted by a newly revised library entry.

The normal page and project-export archive must both retain the applicable GPL notices and corresponding source before the candidate can be called export-ready. Until then this is research/conversion evidence, not a working full Studio/export release.
