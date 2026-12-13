# Source-bound native/electrical review mappings

The original native engine's surface `id` is a catalog identity. Multiple placed copies can share it. The bridge also exposes each surface's per-tree unique `name`, its tree index and actual global position/rotation/physical dimensions in millimetres. Neither an editable instance name nor a tree index is a permanent UUID.

`schemas/native.py` validates the actual `pm_snapshot` version 1 contract. `NativeBindingSet` explicitly assigns a graph component ID to one `(tree_index, surface_name)` selector, checks its expected catalog ID and records a mapping citation. Both the graph and complete native snapshot are sealed by canonical SHA-256 digests. Resolution fails on any changed snapshot or graph, missing instance/component, catalog mismatch or duplicate assignment. It never picks the first surface with a matching catalog name. This conservative review step is intentionally separate from future persistent native IDs and synchronized editing/undo.

Use the Python API `graph_digest(graph)`, `snapshot_digest(snapshot)` and `resolve_bindings(graph, snapshot, mapping)` in `engines.bindings`. The graph digest is identical to the connection-report source receipt. To inspect an existing mapping:

```bash
python -m backend --format binding-report --graph design.json --native-snapshot snapshot.json --binding-file bindings.json
```

A bindings.json contains version 1, graph_sha256, snapshot_sha256 and an array `bindings`. Each binding declares component_id, tree_index, surface_name, catalog_id and a Citation with document/clause/locator. Changed work requires a newly reviewed mapping; changing just a hash does not establish that the selector still has the intended engineering meaning.

The report retains actual native geometry and electrical/mapping citations, and lists unbound electrical components. It does not derive terminal positions, vendor pinouts, electrical ratings, component compatibility, cabinet depth, wire routing or compliance from a mechanical shape. The integration test's QF1 is an explicitly cited synthetic graph tag bound to the real native browser sample, with no claimed vendor rating or verified physical electrical terminals. Existing native files are unchanged; mappings are not yet saved into project ZIPs or exposed as Studio controls.

Five unit cases cover repeated catalog IDs, exact physical geometry, stale moves/rotation/size/rename/graph edits, missing/conflicting identities, nonfinite/wrong-unit snapshots and shared graph/document hashes. CI additionally captures actual engine snapshots before native ZIP save and after reopening, then resolves the same explicit mapping and checks equal reports. Synthetic fixture evidence contains no user project data.
