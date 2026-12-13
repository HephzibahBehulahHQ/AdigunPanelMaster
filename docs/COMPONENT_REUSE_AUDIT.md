# Component reference audit — initial selection

The owner supplied the HB product repositories as potential component references. This is a source-selection audit, not a component-count certification or an import. No product runtime, provider, database, secret, build or deployment is connected.

## Most relevant sources inspected

| Repository/source | Observed evidence | Intended use and limit |
| --- | --- | --- |
| AdigunElectroCAD, docs/COMPONENT-SYMBOL-AUDIT.md | Its audit reports 10,692 resolvable definitions, 10,124 selectable definitions, 10,021 source-backed manufacturer records, 611 symbol IDs and 105 model IDs. It explicitly distinguishes terminal maps from independent simulation validation. | High-priority candidate for exact manufacturer/order-code records, symbol/terminal mapping and supported behavior. Counts are that source's report, not independent validation here. |
| adigunEplanAI, docs/references/component-bank-inventory.md | Reports 10,054 distinct manufacturer parts, 10,065 implementations, 6,923 compact panel representations and 10,050 manufacturer definitions with declared terminal maps. Example records include dimensions and source citations for terminals, contact blocks and PLCs. | High-priority candidate for physical cabinet dimensions and panel/terminal adapters, keeping source editions, stable terminals and SI/mm conversion explicit. |
| AdigunSPs, docs/component-bank/README.md | Inventory exports distinguish manufacturer references, placeable models, source links, terminal maps and tested LD/ST/FBD/SFC/process profiles. The document's first table is explicitly a starting inventory, not a current total. | Candidate for PLC semantics and industrial component metadata. Regenerate/read the current inventory before asserting totals. Revalidate imported behavior locally. |
| AdigunPowerLab, docs/component-bank-coverage.json | Coverage reports 1,925 records: 14 PV worksheet inputs and 1,911 inventory/diagram-only entries. | Candidate for reference fields/BOM data; do not promote inventory records into physical models or simulations. |
| AdigunAiAutoCad, docs/components and docs/reports/component-bank.json | Repository tree contains exact-part records for PLC, supply, contactor, overload, pressure sensor and terminal components plus project-library validation. | Useful small industrial examples for the first panel; actual files, ratings, units, rights and evidence must be inspected before adoption. |
| AdigunSimulator, docs/part-library-evidence.md and native/catalog modules | Repository tree contains component property/placement and model-library sources with example audits. | Candidate for electrical behavior/terminal tools. A source-file count is not a usable component count. |

The initial tree audit covered these six repositories without truncation. The other supplied repositories remain available for focused follow-up; they have not been comprehensively audited here. Do not add reported counts from different products: manufacturer/order-code duplicates, shared model IDs, compatibility aliases, and inventory-only entries can overlap.

## Local adoption gate

1. Select exact manufacturer and order code; retain source revision/hash, official evidence and applicable license/notice.
2. Separate sourced catalog record, physical body/footprint, terminal topology, executable model and hardware validation readiness.
3. Preserve native PanelMaster physical mm dimensions and stable source terminal IDs. Treat symbolic drawing scale separately from cabinet dimensions.
4. Copy only useful definitions locally with explicit adapters and provenance. Never import another HB product as a runtime/build prerequisite.
5. Test placement, hierarchy/rotation, pins/connectivity, property edits, save/reopen, supported calculations and exports in this product before marking the component ready.
6. State unsupported behavior and missing data; never fill missing dimensions, ratings, terminals or certification with guesses.

No referenced component has yet passed this local adoption gate. The original PanelMaster public examples are separately recorded in vendor/panelmaster/UPSTREAM.json; its library manifest contains two paths missing from that public subset, so exposed choices must be mapped/validated against actual files before a product release.
