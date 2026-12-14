# Local QElectroTech syntax audit — 14 December 2026

This is preparation for a later catalogue increment, not a released catalogue or a physical/simulation validation report.

The full locally preserved collection is pinned to `661f5e9ce5caa76277cafd3ebf0e0320fc4af229`. An offline audit explicitly selected that revision for the original bounded importer and retained every original file. It did not change the eight-definition production bank, its separately pinned revision or project IDs.

| Result | Files |
| --- | ---: |
| Source element files inspected | 9,028 |
| Accepted syntax with actual declared terminals | 4,150 |
| Accepted syntax without terminals; unscaled graphics only | 1,011 |
| Rejected or quarantined by the present importer | 3,867 |

Syntax-accepted definitions contain 26,179 declared source terminals. Of the 5,161 syntax-accepted files, 3,744 belong to `10_electric`, 994 to `60_energy`, 327 to pneumatics, 92 to hydraulics and four to logic. These categories must not be silently relabelled electrical cabinet components. The known conflicting Siemens source was rejected.

Principal gaps are unsupported paint declarations (2,748 files), line-end decorations requiring an explicit converter (500), definition versions (293), XML declarations/entities (123), bounded numeric/schema fields (73), circle primitives (43), dynamic text bindings (32), arc ranges (26), missing information keys (18), wrapped dynamic text (five) and oversized XML (five). A converter must preserve these meanings rather than dropping unsupported geometry or terminal semantics to increase a count.

## Next implementation constraints

- Retain the eight released definition identities and licence/source material unchanged so existing drawings reopen.
- Admit any additional source revision explicitly. A syntax audit alone is not a trusted runtime source policy.
- Use a hash-checked search index and bounded, lazy definition groups. Do not mount thousands of SVG previews or make the whole source bank a prerequisite for opening a small saved project.
- Load and validate every referenced definition before mutating native cabinet state during archive import.
- Preserve source pin names only where actually declared; blank names remain blank.
- Separate connected schematics from unscaled reference graphics, physical mm geometry, mounting data, 3D meshes and supported deterministic electrical models.
- Retain per-element attribution, the collection notice and the no-ML-training restriction. Quarantined variants remain excluded until independently resolved.

The local machine-readable audit is `.work/qet-full-source-admission-audit.json`. It records the inspected revision, accepted source paths/identities and rejection reasons. Generated audit output is not a runtime bank and is not included in this production release.
