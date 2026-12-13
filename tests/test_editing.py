import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from engines.editing import ContactEdit, ContactEditor, design_digest
from engines.drainage import reference_graph, simulate
from engines.documents import compile_documents
from schemas.electrical import ElectricalDesign, make_electrical_design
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

    def test_cli_preview_review_token_and_approved_design_roundtrip(self):
        with tempfile.TemporaryDirectory() as directory:
            source, edit = Path(directory)/'design.json', Path(directory)/'edit.json'
            source.write_text(self.design.model_dump_json())
            edit.write_text(self.edit.model_dump_json())
            before = source.read_bytes()
            command = [sys.executable, '-m', 'backend', '--format', 'contact-edit', '--design', str(source), '--edit', str(edit)]
            result = subprocess.run(command, capture_output=True, text=True, check=True)
            preview = json.loads(result.stdout)
            self.assertEqual(preview['format'], 'adigun-contact-edit-preview-v1')
            self.assertEqual(source.read_bytes(), before)
            result = subprocess.run(command+['--approve', '0'*64], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            result = subprocess.run(command+['--approve', preview['proposal_sha256']], capture_output=True, text=True, check=True)
            approved = ElectricalDesign.model_validate_json(result.stdout)
            self.assertTrue(simulate(approved.graph)['passed'])
            self.assertEqual(source.read_bytes(), before)
            changed = self.edit.model_dump(mode='json')
            changed['citation']['locator'] = 'Changed after preview'
            edit.write_text(json.dumps(changed))
            result = subprocess.run(command+['--approve', preview['proposal_sha256']], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)

    def test_replaced_proposal_undo_invalidation_and_revision_exhaustion(self):
        editor = ContactEditor(self.design)
        first = editor.preview(self.edit, design_digest(editor.design))
        updated_edit = self.edit.model_copy(update={'citation': Citation(document='New explicit review', clause='REQ-14', locator='Reviewed source')})
        second = editor.preview(updated_edit, design_digest(editor.design))
        self.assertNotEqual(first.proposal_sha256, second.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.approve(first.proposal_sha256)
        editor.approve(second.proposal_sha256)
        pending = editor.preview(self.edit.model_copy(update={'expected_contact': 'NC', 'contact': 'NO'}), design_digest(editor.design))
        editor.undo(design_digest(editor.design))
        with self.assertRaises(ValueError):
            editor.approve(pending.proposal_sha256)
        data = reference_graph('NO').model_dump(mode='json')
        data.update(schema_version='1.1', revision=9007199254740991)
        from schemas.graph import DesignGraph
        full = make_electrical_design(DesignGraph.model_validate(data))
        exhausted = ContactEditor(full)
        with self.assertRaises(ValueError):
            exhausted.preview(self.edit, design_digest(full))
        self.assertEqual(exhausted.design, full)
        self.assertFalse(exhausted.can_undo)

    def test_whole_design_fingerprint_pins_uuid_assignments_and_citations(self):
        data = self.design.model_dump(mode='json')
        binding = {'component_id': 'THR1', 'instance_uuid': '12345678-1234-4234-8234-123456789abc',
                   'catalog_id': 'Explicit-test-fixture', 'citation': self.edit.citation.model_dump(mode='json')}
        data['bindings']['bindings'] = [binding]
        assigned = ElectricalDesign.model_validate(data)
        changed = assigned.model_dump(mode='json')
        changed['bindings']['bindings'][0]['citation']['locator'] = 'Changed assignment source'
        reassigned = ElectricalDesign.model_validate(changed)
        self.assertEqual(assigned.graph.canonical_bytes(), reassigned.graph.canonical_bytes())
        self.assertNotEqual(design_digest(assigned), design_digest(reassigned))
        editor = ContactEditor(reassigned)
        with self.assertRaises(ValueError):
            editor.preview(self.edit, design_digest(assigned))
        candidate = editor.approve(editor.preview(self.edit, design_digest(reassigned)).proposal_sha256)
        self.assertEqual(candidate.bindings.bindings, reassigned.bindings.bindings)
        self.assertNotEqual(candidate.bindings.graph_sha256, reassigned.bindings.graph_sha256)
        restored = editor.undo(design_digest(candidate))
        self.assertEqual(restored.bindings.bindings, reassigned.bindings.bindings)

    def test_javascript_engine_matches_python_preview_approval_and_undo(self):
        editor = ContactEditor(self.design)
        preview = editor.preview(self.edit, design_digest(self.design))
        approved = editor.approve(preview.proposal_sha256)
        restored = editor.undo(design_digest(approved))
        result = subprocess.run(['node', 'tests/contact_editor.cjs'], input=json.dumps({
            'design': self.design.model_dump(mode='json'), 'edit': self.edit.model_dump(mode='json')}),
            text=True, capture_output=True, check=True)
        browser = json.loads(result.stdout)
        self.assertEqual(browser['before'], design_digest(self.design))
        self.assertEqual(browser['preview'], preview.model_dump(mode='json'))
        self.assertEqual(ElectricalDesign.model_validate(browser['approved']), approved)
        self.assertEqual(ElectricalDesign.model_validate(browser['restored']), restored)
