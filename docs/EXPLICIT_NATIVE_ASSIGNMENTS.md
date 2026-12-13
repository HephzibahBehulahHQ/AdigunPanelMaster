# Explicit native assignments

The Python assignment engine connects an existing canonical component to an explicitly chosen placed native UUID and catalog identity. It does not place or alter native geometry, infer electrical compatibility, assign pin locations or calculate ratings. Same-catalog copies remain distinct. Studio integration and browser/Python interoperability remain pending.

`AssignmentEditor` takes a validated electrical design. `preview(edit, expected_design_sha256, snapshot, registry)` requires a fresh actual `pm_snapshot` and `pm_instance_ids` registry. It validates every registry selector against geometry, checks the expected current assignment, creates a candidate with a new graph revision and returns a SHA-256 approval token. Preview leaves the active design unchanged. A bind requires component ID, expected current UUID (null when unbound), chosen UUID/catalog and source citation. An unbind requires the existing UUID, null replacement UUID/catalog and an explicit citation. Removal citations remain in the proposal; this is not a durable audit log.

`approve(token, snapshot, registry)` pins the entire electrical document, edit citation, candidate and exact native geometry/identity context. Movement, rename, deletion, catalog or UUID replacement after preview requires a new review. Registry enumeration order is irrelevant. Conflicting one-to-one assignments, absent targets, mismatched catalogs, stale sources, token replacement/replay and no-effect edits reject without changing design/history. An invalid attempted preview leaves the prior valid proposal intact; cancel explicitly discards it.

Approved assignments follow persistent UUIDs across later movement/rename when compiled with the current snapshot. Deleted parts receive no catalog fallback. Explicitly unbinding or reassigning a missing part can repair its reference; an unrelated missing binding still prevents approval. This single-assignment engine does not atomically repair multiple missing bindings. History is local, bounded (default 32, maximum 100), non-persisted and separate from contact/topology history. Undo increments the revision and validates the restored assignments against current native geometry. If a required part is missing, undo rejects and retains its history entry.

CLI preview, using explicit saved source files:

```sh
python -m backend --format assignment-edit --design design.json --edit assignment.json --native-snapshot snapshot.json --instance-registry instances.json
```

The output is `adigun-assignment-edit-preview-v1` with the full candidate and approval/context fingerprints. After reviewing it, rerun with the same files plus `--approve <proposal_sha256>` to emit the approved electrical design. Changed input files invalidate that token. The CLI writes JSON to stdout and never rewrites those input files. Exporting native context from the real bridge and selecting its intended UUID are caller responsibilities; fabricated fixtures establish deterministic behavior, not hardware compatibility.

Tests cover distinct identical catalog copies, non-mutating previews, exact native dimensions/source retention, current-source preconditions, cited reassignment/removal, stale native context, missing-part repair and guarded undo, token cancellation/replay, bounded history, revision exhaustion, JSON roundtrip and an actual CLI preview/approval with changed-input rejection. No configured account approval, GUI assignment or physical verification is claimed.
