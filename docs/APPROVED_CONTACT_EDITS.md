# Explicit contact-edit foundation

`engines.editing.ContactEditor` is a deterministic in-memory foundation for reviewed contact-polarity changes. The matching Studio contact form is described in STUDIO_CONTACT_EDITS.md; this core engine is not persistent history, an account service or an AI implementation.

A typed `ContactEdit` identifies one existing control wire, its expected current NO/NC value, the proposed opposite value and a required source citation. The caller supplies the current complete design fingerprint. Preview validates the candidate without changing the current design or undo history. Its token pins the before/after design fingerprints and exact change/citation. The caller must display the proposal and obtain approval before calling `approve(token)`; the engine provides no authentication guarantee.

The complete fingerprint includes graph canonical bytes and explicit native UUID/catalog mappings/citations, with mapping order normalized. Applying a change updates the wire's citation, increments graph revision and refreshes the binding graph fingerprint. Component data, terminals, wire endpoints and PLC expectations stay unchanged. No native geometry is read, inferred or modified.

Only one proposal is active. Cancel invalidates it. Wrong tokens, stale source/expected wire values and replayed approvals are rejected without changing the design. Approved history is bounded to 32 entries by default (configurable 1–100). Undo requires the current source fingerprint, restores the prior authored content and increments revision instead of rolling it back; it also invalidates pending proposals. There is no redo or cross-tab/server serialization contract yet.

Tests exercise the actual fixed-clock educational drainage engine: NO fails, previewed NC passes without changing the current project, approval changes the project and compiled manifest, then undo restores NO/failure and original source citations. Invalid approvals and bounded history are tested. This establishes only this bounded operation; broader graph authoring, persisted undo and real service integration remain pending.

## CLI review path

Prepare explicit `design.json` and a typed `edit.json` (operation `set_contact`, `wire_id`, `expected_contact`, `contact`, and citation with document/clause/locator).

```
python -m backend --format contact-edit --design design.json --edit edit.json > preview.json
```

Review the complete candidate and source citation in the preview. To produce the approved electrical-design JSON, supply that exact reviewed `proposal_sha256`:

```
python -m backend --format contact-edit --design design.json --edit edit.json --approve REVIEWED_SHA256 > approved-design.json
```

Changing either input after preview invalidates the approval. The command never writes the input files; approved output is compatible with the existing Studio electrical-design import. This stateless CLI does not persist undo history; the in-memory API tests exercise undo separately. No server-authorized account approval is claimed.
