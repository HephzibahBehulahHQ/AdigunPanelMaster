# Persistent UUID graph bindings

Version 2 bindings identify a placed native instance by UUID rather than its editable name or current position. Each entry contains component_id, instance_uuid, expected catalog_id and a mapping Citation. PersistentBindingSet also records the canonical graph SHA-256. One graph component maps to at most one UUID and one UUID to at most one graph component. NativeInstanceRegistry validates the actual pm_instance_ids version 1 contract, including unique UUIDv4 identities and unique per-tree selectors.

The resolver checks the registry against the current native geometry snapshot before resolving any binding. It then finds the exact UUID, verifies its expected catalog ID and reports the current actual millimetre geometry with electrical and mapping citations. Moving or renaming an instance updates the report without reassigning the electrical tag. Deletion or replacing a part with a fresh UUID produces an explicit missing-reference error; another copy of the same catalog model is never substituted. Changed electrical graphs or expected catalogs require reviewed mappings.

```bash
python -m backend --format binding-report --graph design.json --native-snapshot snapshot.json --binding-file bindings-v2.json --instance-registry instance-ids.json
```

Keep the snapshot and registry from the same native state. The geometry API remains pm_snapshot; the identity API remains pm_instance_ids. Version 1 source-bound mappings still work through the same command without --instance-registry and keep their conservative snapshot-hash check. API callers can use resolve_persistent_bindings directly. The report lists unbound electrical components, unbound instance UUIDs and native surfaces without UUIDs, including base panel surfaces that the placed-instance registry intentionally excludes.

These are read-only bindings, not a synchronized electrical editor or a manufacturing approval. No electrical terminals, device compatibility, vendor ratings, enclosure depth, routing or standard compliance is inferred from a mechanical footprint. Graph/binding JSON can be serialized independently; the Studio Project ZIP does not yet include or edit the electrical graph/bindings. Native UUID persistence already works through its own companion file, independently of this graph resolver.

Tests mutate actual binding/geometry identities, reject same-catalog replacements and stale electrical graphs, retain citations and check JSON roundtrip. CI captures real native geometry/IDs before movement, after movement, after rename, after second placement/deletion and after native ZIP reopening. It resolves explicit synthetic QF1/QF2 test tags against those actual captures, checks missing-UUID failure instead of catalog fallback, and exercises the CLI with the captured renamed state. The fixture terminals are logical test data, not a claim about a physical vendor pinout.
