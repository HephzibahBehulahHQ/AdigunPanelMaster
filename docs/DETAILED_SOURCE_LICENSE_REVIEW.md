# Detailed source geometry licence review

This source audit records a concrete contradiction; it is not legal or hardware certification. Runtime policy is an explicit reviewed allowlist in scripts/detailed_model_policy.py and the source manifest. Current implementation/release status remains PROJECT_STATUS.md in the integrating branch.

Pinned source: FreeCAD/FreeCAD-library commit abe9eaf5243196137c68b25dda740b30dae6a423. Its README and LICENSE-Assets (ee02d0e7f4f76a3ae66353eb7fad2fe343b1212c) explicitly claim CC-BY-3.0 for all parts, STEP exports and supporting assets, with authorship in source history/file properties.

The breaker generator/README explicitly say CC-BY-3.0 and identify an independent approximation; source history credits Charles Fox. The fixed DIN rail contribution credits Charles Fox and uses the repository's asset licence. These two source models are allowed for runtime conversion/staging, retaining attribution and geometry/model limits.

For two older source models, the paired native FreeCAD document properties conflict with that repository licence claim:

| Source | Paired FCStd blob | Observed Document.xml properties | Runtime decision |
| --- | --- | --- | --- |
| Mean Well IRM-60 ST community model | c356bf475ab1f5b93546d8d8427573423a8f2c0f | CreatedBy blank; License `All rights reserved`; LicenseURL `http://en.wikipedia.org/wiki/All_rights_reserved` | Quarantined pending resolution or replacement |
| LAY37 emergency-button community model | 0c64ce3a4eeb561f82c77199a093b9ac57f90d0b | CreatedBy blank; License `All rights reserved`; same default LicenseURL | Quarantined pending resolution or replacement |

These could be unedited FreeCAD defaults, but that is not assumed to establish redistribution rights. Source-history contributor WladIMirG is recorded accurately; that is not a claim that the contributor designed the geometry. STEP headers use generic Author fields and do not resolve the contradiction.

All research/source history is preserved. Quarantined models are excluded from the generated runtime catalogue/native index, rejected by the staging allowlist, and removed from product-owned derived staging paths if a prior research build left stale files. User project/import files are not touched. Tests reject attempts to relabel quarantined IDs as allowed, retain unrelated staged files, and verify only permitted source models appear in runtime outputs. No ready component count includes quarantined records.

Rights-clear detailed power supply and button replacements remain required, along with the rest of the owner's video component categories. Do not inflate the two-model permitted subset into full catalogue parity.
