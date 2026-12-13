import unittest
from engines.editing import ContactEdit, ContactEditor, design_digest
from engines.drainage import reference_graph, simulate
from engines.documents import compile_documents
from schemas.electrical import make_electrical_design
from schemas.graph import Citation


class ApprovedContactTests(unittest.TestCase):
    def setUp(self):
        self.design = make_electrical_design(reference_graph('NO'))
        self.edit = ContactEdit(wire_id='W_X04', expected_contact='NO', contact='NC', citation=Citation(
            document='Engineer-reviewed drainage requirement', clause='REQ-14 contact correction',
            locator='Explicit NC correction for X04; educational fixture, not vendor certification'))

    def test_preview_approve_simulate_and_undo(self):
        editor = ContactEditor(self.design)
        original = self.design.model_dump_json()
        self.assertFalse(simulate(editor.design.graph)['passed'])
        proposal = editor.preview(self.edit, design_digest(editor.design))
        self.assertEqual(editor.design.model_dump_json(), original)
        self.assertFalse(editor.can_undo)
        self.assertTrue(simulate(proposal.candidate.graph)['passed'])
        approved = editor.approve(proposal.proposal_sha256)
        self.assertTrue(simulate(approved.graph)['passed'])
        self.assertEqual(approved.graph.revision, 2)
        self.assertEqual(approved.graph.wires[0].citation, self.edit.citation)
        self.assertEqual(approved.bindings.bindings, self.design.bindings.bindings)
        self.assertNotEqual(compile_documents(self.design.graph)['manifest.json'], compile_documents(approved.graph)['manifest.json'])
        restored = editor.undo(design_digest(approved))
        self.assertEqual(restored.graph.revision, 3)
        self.assertEqual(restored.graph.wires, self.design.graph.wires)
        self.assertEqual(restored.graph.plc_tags, self.design.graph.plc_tags)
        self.assertFalse(simulate(restored.graph)['passed'])
        self.assertFalse(editor.can_undo)
        self.assertEqual(self.design.model_dump_json(), original)

    def test_wrong_approval_replay_cancel_and_stale_preconditions(self):
        editor = ContactEditor(self.design)
        proposal = editor.preview(self.edit, design_digest(self.design))
        with self.assertRaises(ValueError):
            editor.approve('0'*64)
        self.assertEqual(editor.design, self.design)
        editor.cancel()
        with self.assertRaises(ValueError):
            editor.approve(proposal.proposal_sha256)
        proposal = editor.preview(self.edit, design_digest(self.design))
        editor.approve(proposal.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.approve(proposal.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.undo(design_digest(self.design))
        with self.assertRaises(ValueError):
            editor.preview(self.edit, design_digest(editor.design))
        with self.assertRaises(ValueError):
            editor.preview(self.edit, design_digest(self.design))
        self.assertEqual(editor.design, proposal.candidate)

    def test_invalid_operation_and_history_bounds_are_atomic(self):
        editor = ContactEditor(self.design, history_limit=1)
        for wire_id in ('missing', 'THR1'):
            with self.assertRaises(ValueError):
                editor.preview(self.edit.model_copy(update={'wire_id': wire_id}), design_digest(self.design))
        with self.assertRaises(ValueError):
            editor.undo(design_digest(self.design))
        for limit in (0, 101, True, 2.5):
            with self.assertRaises(ValueError):
                ContactEditor(self.design, history_limit=limit)
        for expected, contact in [('NO','NC'), ('NC','NO')]:
            edit = self.edit.model_copy(update={'expected_contact': expected, 'contact': contact})
            editor.approve(editor.preview(edit, design_digest(editor.design)).proposal_sha256)
        editor.undo(design_digest(editor.design))
        self.assertFalse(editor.can_undo)
        self.assertEqual(editor.design.graph.wires[0].contact, 'NC')
