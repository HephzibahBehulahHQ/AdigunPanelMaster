# Source-cited atomic topology authoring

The Python and JavaScript engines create explicit blank electrical designs and preview/approve/undo typed batches of up to 32 operations. Supported operations add declared components, terminal-to-terminal wires and PLC contact tags; remove each entity explicitly; or unbind a logical component from its persistent native assignment. They never create or delete native geometry, guess device ratings/pins or certify manufacturer compatibility.

Each entity retains its declared source citation, and the transaction has an explicit review citation. A preview pins the complete source/candidate documents and transaction. The current design stays unchanged until its exact token is approved. Undo restores prior authored data/assignments with a new revision. History is bounded in memory; authenticated approval and persistent history remain pending. The matching Studio forms are described in STUDIO_TOPOLOGY_AUTHORING.md.

Final snapshot validation is atomic: references may be introduced in any batch order, but the result must have unique identities/PLC addresses, real declared terminal endpoints and valid control-contact references. Removing a referenced entity without explicitly handling its wires/tags fails. Removing a bound component also requires explicit unbinding. No dependent data is silently cascaded. Duplicate/missing operations, net no-effect batches and stale/replayed approval tokens fail without changing current data.

Create a real blank document:

```
python -m backend --format new-design --project-name "My circuit" > design.json
```

Prepare a typed topology-transaction JSON with `operations` and a `citation` (document/clause/locator). Preview its complete candidate, then supply the exact reviewed token to emit an approved importable design:

```
python -m backend --format topology-edit --design design.json --edit transaction.json > preview.json
python -m backend --format topology-edit --design design.json --edit transaction.json --approve REVIEWED_SHA256 > approved-design.json
```

Input files are not rewritten. Existing Studio import/export/ZIP transport accepts the resulting actual graph. This foundation is not yet a graphical component/wire editor or a full schematic/simulation environment. Current validation/release state is recorded only in PROJECT_STATUS.md.
