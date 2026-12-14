# CCM300 community mechanical-model candidate

Original parametric transformer model/data: Chris Palmer, 2018, NopSCADlib, pinned commit 7db2734fb6e4298f5840863b628861991e7d6c84. Original files contain explicit GPL-3.0-or-later notices. The complete GPL text is retained in upstream/COPYING. Original upstream files and exact fingerprints are recorded in source-manifest.json.

This directory is a GPL-3.0-or-later model/source collection. It does not relicense the independent product's Apache-2.0 native foundation, renderer or unrelated code. The modified model's corresponding source is the standalone local generator, parameters.json and retained source references; it requires only the separately pinned offline CAD SDK, not another product/repository at build or runtime.

Modification notice (HB Elektroniker, 2026): reproduce the source foot/core/bobbin primitives as a deterministic CadQuery BRep; fuse the source visual solids for a single solid; rotate from source X-width/Y-depth/Z-up into the native front plane; normalize STEP header metadata for reproducible bytes. No logos, speculative terminals, pin positions or ratings are added.

The source explicitly shows a terminal *keep-out* region as background geometry. It is not a solid terminal model. The actual generated mechanical body is 120×88×106mm in source coordinates; the source's nominal total height is120mm. The14mm terminal keep-out and nominal envelope remain separate facts, never silently rendered as invented terminals or described as a complete device model.

This is a candidate outside the runtime bank. A primary manufacturer dimension drawing, native placement/UUID/save-reopen, broader integration and source/rights review remain separate gates. It is not a hardware validation or complete industrial library claim.

## Independent support-code licence

The original product-authored support scripts `scripts/compile_detailed_models.py` and `scripts/detailed_model_policy.py` are copyright HB Elektroniker 2026, Apache-2.0; their full licence is included alongside them at `scripts/LICENSE.Apache-2.0.txt` in the source ZIP. These GPL-3.0-compatible support-code licences do not change the GPL-3.0-or-later upstream model/data and modified model-generator notices, or relicense unrelated application code. No third-party source has been relicensed.
