# Studio electrical authoring

Project → Electrical authoring opens a closed-by-default floating form. If no electrical document is active, enter an explicit name to create a blank design. Existing electrical work cannot be silently replaced by blank creation; save it and use a fresh Studio tab for another document. Native CAD geometry remains unchanged.

Add a declared component kind, identity, terminal names (one per line), optional declared current and source citation. Add connections by selecting actual declared source/destination components and terminals, with an explicit role, contact polarity and conductor area. Add PLC tags only against declared control-contact wires. No manufacturer pinout, rating, native placement or device compatibility is inferred.

Every edit has a source document/clause/location and an explicit preview/approval step. Preview and Cancel preserve current data. Duplicate identities, absent endpoints, broken PLC references and implicit dependent deletion fail. Remove related tags/wires explicitly before removing their component; a bound component also needs explicit unbinding, which never deletes the native surface.

Undo belongs to this editor session and uses monotonic revisions. Invalid previews preserve approved history. Changes made through another editor or document import start a new source context; global/persisted history remains pending. Save actual edited data through inline JSON export or the existing Project ZIP flow. ZIP saves require an actual native panel; JSON export works for electrical data alone.

The form uses four control languages/themes, local scrolling and a reserved close target without resizing the native camera. User identifiers, terminal names and source text remain canonical. On narrow screens, close the form to return to Project tools; inline JSON export remains available inside the form.

Actual browser acceptance tasks build a connected design from blank, approve component/wire/tag changes, reject a dangling-component removal, remove dependencies explicitly, undo them, export, compile terminal/connection outputs through Python and save/reopen the native ZIP. Original native geometry and source bytes must match. Current CI/release evidence is recorded only in PROJECT_STATUS.md. Graphical schematic drawing, native assignment authoring, persistent history and broader simulation/3D remain pending.
