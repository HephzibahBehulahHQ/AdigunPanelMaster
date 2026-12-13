import unittest
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from engines.assignment import AssignmentEdit, AssignmentEditor, context_digest
from engines.editing import design_digest
from engines.bindings import resolve_persistent_bindings
from schemas.electrical import make_electrical_design, ElectricalDesign
from schemas.native import NativeSnapshot, NativeInstanceRegistry
from test_bindings import persistent_fixture


class AssignmentTests(unittest.TestCase):
    def setUp(self):
        graph, self.snapshot, self.registry, self.mapping = persistent_fixture()
        self.design = make_electrical_design(graph)
        self.edit = AssignmentEdit(operation='bind', component_id='QF1', expected_instance_uuid=None,
            instance_uuid=self.registry.instances[0].uuid, catalog_id='Breaker2P',
            citation=graph.components[0].citation)

    def preview(self, editor, edit=None):
        return editor.preview(edit or self.edit, design_digest(editor.design), self.snapshot, self.registry)

    def approve(self, editor, edit=None):
        return editor.approve(self.preview(editor, edit).proposal_sha256, self.snapshot, self.registry)

    def test_preview_approval_undo_preserve_geometry_and_electrical_source(self):
        editor = AssignmentEditor(self.design)
        before = (self.snapshot.model_dump_json(), self.registry.model_dump_json())
        p = self.preview(editor)
        self.assertEqual(editor.design, self.design)
        self.assertFalse(editor.can_undo)
        result = editor.approve(p.proposal_sha256, self.snapshot, self.registry)
        self.assertEqual(result.graph.revision, self.design.graph.revision + 1)
        self.assertEqual(result.graph.components, self.design.graph.components)
        self.assertEqual(result.graph.wires, self.design.graph.wires)
        self.assertEqual(result.graph.plc_tags, self.design.graph.plc_tags)
        report = resolve_persistent_bindings(result.graph, self.snapshot, self.registry, result.bindings)
        self.assertEqual(report['bindings'][0]['instance_uuid'], str(self.edit.instance_uuid))
        self.assertEqual(report['bindings'][0]['surface']['width_mm'], 35.4)
        restored = editor.undo(design_digest(result), self.snapshot, self.registry)
        self.assertEqual(restored.bindings.bindings, ())
        self.assertEqual(restored.graph.revision, result.graph.revision + 1)
        self.assertEqual(before, (self.snapshot.model_dump_json(), self.registry.model_dump_json()))
        self.assertEqual(ElectricalDesign.model_validate_json(result.model_dump_json()), result)

    def test_duplicates_preconditions_missing_and_no_effect_are_atomic(self):
        editor = AssignmentEditor(self.design)
        assigned = self.approve(editor)
        for edit in [self.edit, self.edit.model_copy(update={'component_id':'missing'}),
            self.edit.model_copy(update={'component_id':'QF2'}),
            self.edit.model_copy(update={'expected_instance_uuid':self.edit.instance_uuid}),
            self.edit.model_copy(update={'component_id':'QF2', 'catalog_id':'Wrong'})]:
            with self.assertRaises(ValueError):
                self.preview(editor, edit)
            self.assertEqual(editor.design, assigned)
        self.assertTrue(editor.can_undo)

    def test_move_rename_catalog_or_uuid_replacement_invalidates_approval(self):
        editor = AssignmentEditor(self.design)
        p = self.preview(editor)
        for change in ('move', 'rename', 'replace', 'catalog'):
            geometry = self.snapshot.model_dump(mode='json')
            ids = self.registry.model_dump(mode='json')
            if change == 'move':
                geometry['trees'][0]['surfaces'][0]['x_mm'] += 1
            elif change == 'rename':
                geometry['trees'][0]['surfaces'][0]['name'] = 'Renamed'
                ids['instances'][0]['surface_name'] = 'Renamed'
            elif change == 'replace':
                ids['instances'][0]['uuid'] = '15da8a79-5e23-44f2-b73c-f0f4528c01b5'
            else:
                geometry['trees'][0]['surfaces'][0]['id'] = 'Other'
                ids['instances'][0]['catalog_id'] = 'Other'
            with self.assertRaises(ValueError):
                editor.approve(p.proposal_sha256, NativeSnapshot.model_validate(geometry), NativeInstanceRegistry.model_validate(ids))
            self.assertEqual(editor.design, self.design)
            self.assertFalse(editor.can_undo)
        self.assertEqual(editor.approve(p.proposal_sha256, self.snapshot, self.registry), p.candidate)

    def test_registry_order_is_irrelevant_but_bad_selector_is_rejected(self):
        data = self.registry.model_dump(mode='json')
        data['instances'].reverse()
        reversed_ids = NativeInstanceRegistry.model_validate(data)
        self.assertEqual(context_digest(self.snapshot, self.registry), context_digest(self.snapshot, reversed_ids))
        editor = AssignmentEditor(self.design)
        p = self.preview(editor)
        editor.approve(p.proposal_sha256, self.snapshot, reversed_ids)
        data['instances'][0]['surface_name'] = 'Missing'
        with self.assertRaises(ValueError):
            editor.preview(self.edit, design_digest(editor.design), self.snapshot, NativeInstanceRegistry.model_validate(data))

    def test_explicit_reassignment_and_unbind_never_cascade(self):
        editor = AssignmentEditor(self.design)
        assigned = self.approve(editor)
        reassignment = self.edit.model_copy(update={'expected_instance_uuid':self.edit.instance_uuid,
            'instance_uuid':self.registry.instances[1].uuid})
        changed = self.approve(editor, reassignment)
        self.assertEqual(changed.bindings.bindings[0].instance_uuid, self.registry.instances[1].uuid)
        unbind = AssignmentEdit(operation='unbind', component_id='QF1', expected_instance_uuid=self.registry.instances[1].uuid,
            instance_uuid=None, catalog_id=None, citation=self.edit.citation)
        cleared = self.approve(editor, unbind)
        self.assertEqual(cleared.bindings.bindings, ())
        restored = editor.undo(design_digest(cleared), self.snapshot, self.registry)
        self.assertEqual(restored.bindings.bindings, changed.bindings.bindings)
        self.assertEqual(editor.undo(design_digest(restored), self.snapshot, self.registry).bindings.bindings, assigned.bindings.bindings)

    def test_deleted_instance_requires_explicit_repair_and_cannot_be_undone_until_available(self):
        editor = AssignmentEditor(self.design)
        assigned = self.approve(editor)
        geometry = self.snapshot.model_dump(mode='json')
        geometry['trees'][0]['surfaces'] = geometry['trees'][0]['surfaces'][1:]
        ids = self.registry.model_dump(mode='json')
        ids['instances'] = ids['instances'][1:]
        snapshot, registry = NativeSnapshot.model_validate(geometry), NativeInstanceRegistry.model_validate(ids)
        edit = AssignmentEdit(operation='unbind', component_id='QF1', expected_instance_uuid=self.edit.instance_uuid,
            instance_uuid=None, catalog_id=None, citation=self.edit.citation)
        p = editor.preview(edit, design_digest(assigned), snapshot, registry)
        cleared = editor.approve(p.proposal_sha256, snapshot, registry)
        with self.assertRaises(ValueError):
            editor.undo(design_digest(cleared), snapshot, registry)
        self.assertEqual(editor.design, cleared)
        self.assertTrue(editor.can_undo)
        restored = editor.undo(design_digest(cleared), self.snapshot, self.registry)
        self.assertEqual(restored.bindings.bindings, assigned.bindings.bindings)

    def test_tokens_cancel_replay_stale_source_and_history_bounds(self):
        for limit in (0, 101, True, 1.5):
            with self.assertRaises(ValueError):
                AssignmentEditor(self.design, limit)
        editor = AssignmentEditor(self.design, 1)
        p = self.preview(editor)
        with self.assertRaises(ValueError):
            editor.approve('0'*64, self.snapshot, self.registry)
        editor.cancel()
        with self.assertRaises(ValueError):
            editor.approve(p.proposal_sha256, self.snapshot, self.registry)
        assigned = self.approve(editor)
        with self.assertRaises(ValueError):
            editor.approve(p.proposal_sha256, self.snapshot, self.registry)
        with self.assertRaises(ValueError):
            editor.undo(design_digest(self.design), self.snapshot, self.registry)
        unbind = AssignmentEdit(operation='unbind', component_id='QF1', expected_instance_uuid=self.edit.instance_uuid,
            instance_uuid=None, catalog_id=None, citation=self.edit.citation)
        cleared = self.approve(editor, unbind)
        restored = editor.undo(design_digest(cleared), self.snapshot, self.registry)
        self.assertEqual(restored.bindings.bindings, assigned.bindings.bindings)
        self.assertFalse(editor.can_undo)

    def test_cli_review_token_pins_all_inputs_and_never_rewrites_them(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            inputs = {'design':self.design, 'edit':self.edit, 'native-snapshot':self.snapshot, 'instance-registry':self.registry}
            command = [sys.executable, '-m', 'backend', '--format', 'assignment-edit']
            before = {}
            for name, value in inputs.items():
                path = root / (name+'.json')
                path.write_text(value.model_dump_json())
                before[path] = path.read_bytes()
                command += ['--'+name, str(path)]
            result = subprocess.run(command, capture_output=True, text=True, check=True)
            preview = json.loads(result.stdout)
            self.assertEqual(preview['format'], 'adigun-assignment-edit-preview-v1')
            approved = subprocess.run(command+['--approve',preview['proposal_sha256']], capture_output=True, text=True, check=True)
            design = ElectricalDesign.model_validate_json(approved.stdout)
            self.assertEqual(str(design.bindings.bindings[0].instance_uuid), str(self.edit.instance_uuid))
            self.assertEqual(before, {path:path.read_bytes() for path in before})
            geometry = self.snapshot.model_dump(mode='json')
            geometry['trees'][0]['surfaces'][0]['x_mm'] += 1
            (root/'native-snapshot.json').write_text(json.dumps(geometry))
            result = subprocess.run(command+['--approve',preview['proposal_sha256']], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, '')
            self.assertEqual((root/'design.json').read_bytes(), before[root/'design.json'])
            result = subprocess.run([sys.executable,'-m','backend','--format','assignment-edit'], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2)

    def test_source_replacement_and_revision_exhaustion_preserve_state(self):
        from schemas.graph import Citation, DesignGraph
        editor = AssignmentEditor(self.design)
        first = self.preview(editor)
        second = self.preview(editor, self.edit.model_copy(update={'citation':Citation(
            document='Explicit engineer review', clause='ASSIGN-2', locator='Selected native UUID')}))
        self.assertNotEqual(first.proposal_sha256, second.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.approve(first.proposal_sha256, self.snapshot, self.registry)
        editor.approve(second.proposal_sha256, self.snapshot, self.registry)
        data = self.design.graph.model_dump(mode='json')
        data['revision'] = 9007199254740991
        exhausted = AssignmentEditor(make_electrical_design(DesignGraph.model_validate(data)))
        before = exhausted.design
        with self.assertRaises(ValueError):
            self.preview(exhausted)
        self.assertEqual(exhausted.design, before)
        self.assertFalse(exhausted.can_undo)

    def test_browser_engine_matches_exact_context_preview_approval_and_undo(self):
        editor = AssignmentEditor(self.design)
        preview = self.preview(editor)
        approved = editor.approve(preview.proposal_sha256, self.snapshot, self.registry)
        restored = editor.undo(design_digest(approved), self.snapshot, self.registry)
        result = subprocess.run(['node','tests/assignment_editor.cjs'], input=json.dumps({
            'design':self.design.model_dump(mode='json'), 'edit':self.edit.model_dump(mode='json'),
            'snapshot':self.snapshot.model_dump(mode='json'), 'registry':self.registry.model_dump(mode='json')}),
            capture_output=True, text=True, check=True)
        browser = json.loads(result.stdout)
        self.assertEqual(browser['context'], context_digest(self.snapshot, self.registry))
        self.assertEqual(browser['preview'], preview.model_dump(mode='json'))
        self.assertEqual(ElectricalDesign.model_validate(browser['approved']), approved)
        self.assertEqual(ElectricalDesign.model_validate(browser['restored']), restored)
