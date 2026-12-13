# Cited contact editing in Studio

Import a valid authored electrical design with existing NO/NC control contacts, then open Project → Edit contact polarity. The command is disabled when no editable contact exists. The closed-by-default floating form shares the existing bounded inspection shell; it never resizes the native camera and closes when another native panel opens.

Select the declared wire, proposed opposite polarity and an explicit source document/clause/location. Preview shows the exact NO/NC change, source and proposal fingerprint. Preview and Cancel do not change authored data. Approve applies only that reviewed proposal to the current complete design; project changes invalidate stale commits. Save the project ZIP to retain the edited data. Compiled reports that no longer match the graph are cleared. No native surface, anchor, catalog ID, terminal or PLC expectation is inferred or changed.

Undo restores prior contact data and citations with a new graph revision. History is bounded in memory and belongs to the currently imported design; importing/reopening a document or refreshing starts a new history. Saved authored data persists in the existing ZIP format, but undo history is not persisted. Closing the form or changing language/theme does not change authored data. Four-language control labels leave user source text and engineering IDs intact.

The JavaScript engine matches Python's complete document/proposal fingerprints and approved/undone output. Asynchronous operations are serialized; callers cannot mutate internal state through returned objects. This is a deterministic contact-edit operation, not a generic schematic editor, authenticated approval or an AI service.

Actual browser tasks import an explicitly unbound educational drainage design, enter a cited correction, preview/cancel/approve/export/undo, and verify native geometry equality. Independent Python simulation and compilation check the exported result: initial NO fails, approved NC passes, undo restores NO/failure and original citations. Responsive captures, close hit targets, four locales and Escape focus are exercised. Current CI/release state is recorded only in PROJECT_STATUS.md.
