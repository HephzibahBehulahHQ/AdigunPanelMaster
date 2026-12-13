import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from engines.topology import TopologyEditor, TopologyTransaction
from engines.editing import design_digest
from engines.drainage import reference_graph
from schemas.electrical import ElectricalDesign, make_electrical_design

CITE={'document':'Engineer-reviewed component fixture','clause':'PROP-1','locator':'Explicit declared properties; not a device rating verification'}


def edit(expected, component, extra=()):
    return TopologyTransaction.model_validate({'operations':[{'operation':'update_component',
        'expected':expected,'component':component},*extra],'citation':CITE})


class ComponentEditTests(unittest.TestCase):
    def setUp(self):
        data=make_electrical_design(reference_graph()).model_dump(mode='json')
        data['bindings']['bindings']=[{'component_id':'P1','instance_uuid':'12345678-1234-4234-8234-123456789abc','catalog_id':'Explicit-fixture','citation':CITE}]
        self.design=ElectricalDesign.model_validate(data)
        self.original=next(c for c in self.design.graph.components if c.id=='P1').model_dump(mode='json')
        self.changed={**self.original,'rated_current_a':6.3,'terminals':['U','V','W','PE'],'citation':CITE}

    def test_preview_property_change_preserves_links_and_undo(self):
        editor=TopologyEditor(self.design)
        proposal=editor.preview(edit(self.original,self.changed),design_digest(self.design))
        self.assertEqual(editor.design,self.design)
        approved=editor.approve(proposal.proposal_sha256)
        component=next(c for c in approved.graph.components if c.id=='P1')
        self.assertEqual(component.rated_current_a,6.3)
        self.assertEqual(component.terminals,('U','V','W','PE'))
        self.assertEqual(approved.graph.wires,self.design.graph.wires)
        self.assertEqual(approved.graph.plc_tags,self.design.graph.plc_tags)
        self.assertEqual(approved.bindings.bindings,self.design.bindings.bindings)
        restored=editor.undo(design_digest(approved))
        self.assertEqual(restored.graph.components,self.design.graph.components)
        self.assertEqual(restored.bindings.bindings,self.design.bindings.bindings)
        self.assertEqual(restored.graph.revision,3)

    def test_dangling_terminal_rename_stale_source_and_no_effect_reject_atomically(self):
        editor=TopologyEditor(self.design)
        wired=next(c for c in self.design.graph.components if c.id=='THR1').model_dump(mode='json')
        cases=[(wired,{**wired,'terminals':['95']}),
               (self.original,{**self.changed,'id':'Different'}),
               ({**self.original,'rated_current_a':10},self.changed),
               (self.original,self.original),
               (self.original,{**self.changed,'terminals':['U','U']})]
        for expected,changed in cases:
            with self.assertRaises(ValueError):
                editor.preview(edit(expected,changed),design_digest(self.design))
            self.assertEqual(editor.design,self.design)
            self.assertFalse(editor.can_undo)

    def test_kind_change_requires_explicit_unbinding_and_undo_restores_it(self):
        editor=TopologyEditor(self.design)
        changed={**self.changed,'kind':'terminal'}
        with self.assertRaises(ValueError):
            editor.preview(edit(self.original,changed),design_digest(self.design))
        change=edit(self.original,changed,[{'operation':'unbind_component','component_id':'P1'}])
        result=editor.approve(editor.preview(change,design_digest(self.design)).proposal_sha256)
        self.assertEqual(result.bindings.bindings,())
        restored=editor.undo(design_digest(result))
        self.assertEqual(restored.graph.components,self.design.graph.components)
        self.assertEqual(restored.bindings.bindings,self.design.bindings.bindings)

    def test_browser_and_cli_match_reviewed_property_change(self):
        change=edit(self.original,self.changed)
        editor=TopologyEditor(self.design)
        preview=editor.preview(change,design_digest(self.design))
        approved=editor.approve(preview.proposal_sha256)
        undone=editor.undo(design_digest(approved))
        run=subprocess.run(['node','tests/topology_editor.cjs'],input=json.dumps({
            'design':self.design.model_dump(mode='json'),'edit':change.model_dump(mode='json')}),text=True,capture_output=True,check=True)
        browser=json.loads(run.stdout)
        self.assertEqual(browser['preview'],preview.model_dump(mode='json'))
        self.assertEqual(ElectricalDesign.model_validate(browser['approved']),approved)
        self.assertEqual(ElectricalDesign.model_validate(browser['undone']),undone)
        with tempfile.TemporaryDirectory() as directory:
            source,transaction=Path(directory)/'source.json',Path(directory)/'edit.json'
            source.write_text(self.design.model_dump_json());transaction.write_text(change.model_dump_json())
            before=source.read_bytes()
            cmd=[sys.executable,'-m','backend','--format','topology-edit','--design',str(source),'--edit',str(transaction)]
            reviewed=json.loads(subprocess.run(cmd,capture_output=True,text=True,check=True).stdout)
            result=subprocess.run(cmd+['--approve',reviewed['proposal_sha256']],capture_output=True,text=True,check=True)
            self.assertEqual(ElectricalDesign.model_validate_json(result.stdout),approved)
            self.assertEqual(source.read_bytes(),before)
