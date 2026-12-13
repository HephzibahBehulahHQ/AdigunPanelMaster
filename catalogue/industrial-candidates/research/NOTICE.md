# Named industrial device source candidates

Original NopSCADlib source copyright Chris Palmer 2018 (power supplies) and 2020 (panel meters). The retained, unmodified files are GPL-3.0-or-later; see COPYING and their own notices. Source revision and exact Git/SHA-256 identities are recorded in sources.json. This source collection does not relicense unrelated application code.

These are research sources, not runtime parts. No native model count, complete electrical execution, manufacturer-exact geometry, certified fit, or native save/reopen acceptance is claimed. Existing admitted models and quarantined research remain unchanged. The full pinned upstream repository is https://github.com/nophead/NopSCADlib/tree/7db2734fb6e4298f5840863b628861991e7d6c84 . Only the four relevant source files are retained here; their upstream helper dependencies are not yet a standalone model-generation bundle. Do not execute these files as an independent complete converter.

## Mean Well LRS-150-24

A real industrial panel-mount switching supply, not a DIN rail supply. The authored definition gives 159 x 97 x 30 mm, mounting features, casing panels/openings and a terminal-block definition. Official Mean Well LRS-150 mechanical specification page 4 corroborates the three overall dimensions, unit mm and tolerance +/-1, edition 2025-04-07. The official PDF is factual dimensional reference only; its artwork is not copied into the runtime bank. A terminal/polarity coordinate mapping needs full drawing-to-axis review before use; text extraction alone does not establish pin locations. No electrical rating is inferred from the SKU.

## Peacefair PZEM-021

A real named AC multifunction panel meter. Published author parameters are body 84.6 x 44.7 x 24.4 mm, bezel 89.6 x 49.6 x 2.3 mm, bezel corner radius 1.5 mm, aperture 51 x 30 with source bevel parameter 5, and explicitly positioned retaining tabs. The GPL source includes actual bezel/aperture/body/tab construction. Primary manufacturer drawing and terminal details are not yet established. No electrical connectors, LCD digits, pins, ratings or mounting certification may be invented. Do not describe this as an industrial DIN meter.

Next admission gates: source dependencies and exact mathematical construction review, actual BRep/topology/bounds, reproducible HLR native fronts and same-frame mesh, explicit source ZIP/license export obligations, independent identity proof, actual native placement/UUID save/fresh reopen and 3D rendering proof. All remain pending for these two candidates.
