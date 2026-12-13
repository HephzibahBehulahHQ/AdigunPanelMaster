# Explicit contact-edit foundation

`engines.editing.ContactEditor` is a deterministic in-memory foundation for reviewed contact-polarity changes. It is not yet a Studio command, persistent history, account service or AI implementation.

A typed `ContactEdit` identifies one existing control wire, its expected current NO/NC value, the proposed opposite value and a required source citation. The caller supplies the current complete design fingerprint. Preview validates the candidate without changing the current design or undo history. Its token pins the before/after design fingerprints and exact change/citation. The caller must display the proposal and obtain approval before calling `approve(token)`; the engine provides no authentication guarantee.

The complete fingerprint includes graph canonical bytes and explicit native UUID/catalog mappings/citations, with mapping order normalized. Applying a change updates the wire's citation, increments graph revision and refreshes the binding graph fingerprint. Component data, terminals, wire endpoints and PLC expectations stay unchanged. No native geometry is read, inferred or modified.

Only one proposal is active. Cancel invalidates it. Wrong tokens, stale source/expected wire values and replayed approvals are rejected without changing the design. Approved history is bounded to 32 entries by default (configurable 1–100). Undo requires the current source fingerprint, restores the prior authored content and increments revision instead of rolling it back; it also invalidates pending proposals. There is no redo or cross-tab/server serialization contract yet.

Tests exercise the actual fixed-clock educational drainage engine: NO fails, previewed NC passes without changing the current project, approval changes the project and compiled manifest, then undo restores NO/failure and original source citations. Invalid approvals and bounded history are tested. This establishes only this bounded operation; broader graph authoring, UI preview/approval, persisted undo and real service integration remain pending.
