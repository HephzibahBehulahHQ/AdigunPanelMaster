"""Verify actual browser-authored exports with the independent Python engines."""
from pathlib import Path
from engines.drainage import simulate
from engines.documents import compile_documents
from engines.editing import ContactEdit, ContactEditor, design_digest
from schemas.electrical import ElectricalDesign

root = Path('.work')
original = ElectricalDesign.model_validate_json((root/'contact-design.json').read_bytes())
approved = ElectricalDesign.model_validate_json((root/'contact-approved.json').read_bytes())
undone = ElectricalDesign.model_validate_json((root/'contact-undone.json').read_bytes())
assert not simulate(original.graph)['passed']
assert simulate(approved.graph)['passed']
assert not simulate(undone.graph)['passed']
assert (original.graph.revision, approved.graph.revision, undone.graph.revision) == (1, 2, 3)
assert approved.graph.wires[0].citation.document == 'Reviewed drainage reference'
assert undone.graph.wires == original.graph.wires
assert undone.graph.plc_tags == original.graph.plc_tags
assert approved.bindings.bindings == original.bindings.bindings == ()
edit = ContactEdit(wire_id='W_X04', expected_contact='NO', contact='NC', citation=approved.graph.wires[0].citation)
editor = ContactEditor(original)
preview = editor.preview(edit, design_digest(original))
assert editor.approve(preview.proposal_sha256) == approved
assert editor.undo(design_digest(approved)) == undone
assert compile_documents(original.graph)['manifest.json'] != compile_documents(approved.graph)['manifest.json']
print('PASS: actual browser contact approval fixes educational drainage failover; undo restores failure and original authored data')
