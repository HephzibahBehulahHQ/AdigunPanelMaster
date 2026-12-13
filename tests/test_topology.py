import unittest
from engines.topology import TopologyEditor, TopologyTransaction, new_design
from engines.editing import design_digest
from engines.documents import compile_documents
from engines.drainage import reference_graph, simulate
from schemas.electrical import ElectricalDesign, make_electrical_design

CITE={'document':'Explicit topology fixture','clause':'User-reviewed declared circuit','locator':'Logical terminals only; no manufacturer compatibility claim'}


def transaction(operations):
    return TopologyTransaction.model_validate({'operations':operations,'citation':CITE})


class TopologyTests(unittest.TestCase):
    def test_build_real_connected_graph_from_empty_approve_compile_and_undo(self):
        empty=new_design('New user circuit')
        editor=TopologyEditor(empty)
        component=lambda identity: {'operation':'add_component','component':{'id':identity,'kind':'terminal','terminals':['A','B'],'citation':CITE}}
        change=transaction([component('T1'),component('T2'),{'operation':'add_wire','wire':{
            'id':'W1','source':{'component':'T1','terminal':'A'},'destination':{'component':'T2','terminal':'B'},
            'role':'control','contact':'NC','gauge_mm2':1.5,'citation':CITE}},
            {'operation':'add_tag','tag':{'id':'input1','address':'X01','wire_id':'W1','expected_contact':'NC','citation':CITE}}])
        proposal=editor.preview(change,design_digest(empty))
        self.assertEqual(editor.design,empty)
        result=editor.approve(proposal.proposal_sha256)
        self.assertEqual(len(result.graph.components),2)
        self.assertEqual(result.graph.wires[0].destination.terminal,'B')
        self.assertIn(b'W1',compile_documents(result.graph)['connections-001.svg'])
        restored=editor.undo(design_digest(result))
        self.assertEqual(restored.graph.components,())
        self.assertEqual(restored.graph.revision,3)
        self.assertEqual(restored.graph.wires,())

    def test_dependency_removal_is_explicit_atomic_and_never_cascades(self):
        design=make_electrical_design(reference_graph())
        editor=TopologyEditor(design)
        for ops in [[{'operation':'remove_component','component_id':'THR1'}],
                    [{'operation':'remove_wire','wire_id':'W_X04'}],
                    [{'operation':'remove_wire','wire_id':'missing'}]]:
            with self.assertRaises(ValueError):
                editor.preview(transaction(ops),design_digest(design))
            self.assertEqual(editor.design,design)
        # Intermediate dangling data is permitted only inside a complete valid transaction.
        valid=transaction([{'operation':'remove_component','component_id':'THR1'},
                           {'operation':'remove_wire','wire_id':'W_X04'},
                           {'operation':'remove_tag','tag_id':'duty_overload_healthy'}])
        result=editor.approve(editor.preview(valid,design_digest(design)).proposal_sha256)
        self.assertEqual(result.graph.wires,())
        self.assertEqual(result.graph.plc_tags,())
        restored=editor.undo(design_digest(result))
        self.assertTrue(simulate(restored.graph)['passed'])
        self.assertEqual(restored.graph.components,design.graph.components)

    def test_bound_component_requires_explicit_unbind_and_undo_restores_assignment(self):
        data=make_electrical_design(reference_graph()).model_dump(mode='json')
        data['bindings']['bindings']=[{'component_id':'P1','instance_uuid':'12345678-1234-4234-8234-123456789abc','catalog_id':'Explicit-fixture','citation':CITE}]
        design=ElectricalDesign.model_validate(data)
        editor=TopologyEditor(design)
        with self.assertRaises(ValueError):
            editor.preview(transaction([{'operation':'remove_component','component_id':'P1'}]),design_digest(design))
        change=transaction([{'operation':'remove_component','component_id':'P1'},{'operation':'unbind_component','component_id':'P1'}])
        result=editor.approve(editor.preview(change,design_digest(design)).proposal_sha256)
        self.assertEqual(result.bindings.bindings,())
        restored=editor.undo(design_digest(result))
        self.assertEqual(restored.bindings.bindings,design.bindings.bindings)
        self.assertEqual(restored.graph.components,design.graph.components)

    def test_invalid_transactions_and_approval_do_not_mutate_source(self):
        design=new_design('Explicit blank project')
        editor=TopologyEditor(design)
        component={'operation':'add_component','component':{'id':'T1','kind':'terminal','terminals':['1'],'citation':CITE}}
        with self.assertRaises(ValueError):
            editor.preview(transaction([component,component]),design_digest(design))
        with self.assertRaises(ValueError):
            editor.preview(transaction([component,{'operation':'remove_component','component_id':'T1'}]),design_digest(design))
        with self.assertRaises(ValueError):
            transaction([component]*33)
        with self.assertRaises(ValueError):
            transaction([])
        with self.assertRaises(ValueError):
            new_design('   ')
        preview=editor.preview(transaction([component]),design_digest(design))
        with self.assertRaises(ValueError):
            editor.approve('0'*64)
        self.assertEqual(editor.design,design)
        editor.cancel()
        with self.assertRaises(ValueError):
            editor.approve(preview.proposal_sha256)
        preview=editor.preview(transaction([component]),design_digest(design))
        editor.approve(preview.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.approve(preview.proposal_sha256)
        with self.assertRaises(ValueError):
            editor.undo(design_digest(design))

    def test_javascript_matches_python_for_forward_references_and_explicit_unbinding(self):
        import json
        import subprocess
        initial=new_design('Browser authored graph')
        component=lambda identity: {'operation':'add_component','component':{'id':identity,'kind':'terminal','terminals':['A'],'citation':CITE}}
        build=transaction([
            {'operation':'add_tag','tag':{'id':'input','address':'X01','wire_id':'W1','expected_contact':'NC','citation':CITE}},
            {'operation':'add_wire','wire':{'id':'W1','source':{'component':'T1','terminal':'A'},'destination':{'component':'T2','terminal':'A'},'role':'control','contact':'NC','gauge_mm2':1.5,'citation':CITE}},
            component('T1'),component('T2')])
        data=make_electrical_design(reference_graph()).model_dump(mode='json')
        data['bindings']['bindings']=[{'component_id':'P1','instance_uuid':'12345678-1234-4234-8234-123456789abc','catalog_id':'Explicit-fixture','citation':CITE}]
        assigned=ElectricalDesign.model_validate(data)
        removal=transaction([{'operation':'remove_component','component_id':'P1'},{'operation':'unbind_component','component_id':'P1'}])
        for design, edit in [(initial,build),(assigned,removal)]:
            editor=TopologyEditor(design)
            preview=editor.preview(edit,design_digest(design))
            approved=editor.approve(preview.proposal_sha256)
            undone=editor.undo(design_digest(approved))
            run=subprocess.run(['node','tests/topology_editor.cjs'],input=json.dumps({'design':design.model_dump(mode='json'),'edit':edit.model_dump(mode='json')}),text=True,capture_output=True,check=True)
            result=json.loads(run.stdout)
            self.assertEqual(ElectricalDesign.model_validate(result['created']),new_design('Created from scratch'))
            self.assertEqual(result['preview'],preview.model_dump(mode='json'))
            self.assertEqual(ElectricalDesign.model_validate(result['approved']),approved)
            self.assertEqual(ElectricalDesign.model_validate(result['undone']),undone)

    def test_cli_blank_creation_and_reviewed_topology_roundtrip(self):
        import json
        import subprocess
        import sys
        import tempfile
        from pathlib import Path
        blank=subprocess.run([sys.executable,'-m','backend','--format','new-design','--project-name','CLI own circuit'],capture_output=True,text=True,check=True)
        design=ElectricalDesign.model_validate_json(blank.stdout)
        self.assertEqual(design,new_design('CLI own circuit'))
        edit=transaction([{'operation':'add_component','component':{'id':'T1','kind':'terminal','terminals':['1'],'citation':CITE}}])
        with tempfile.TemporaryDirectory() as directory:
            source,change=Path(directory)/'design.json',Path(directory)/'change.json'
            source.write_text(design.model_dump_json());change.write_text(edit.model_dump_json())
            before=source.read_bytes()
            cmd=[sys.executable,'-m','backend','--format','topology-edit','--design',str(source),'--edit',str(change)]
            preview=json.loads(subprocess.run(cmd,capture_output=True,text=True,check=True).stdout)
            self.assertEqual(preview['format'],'adigun-topology-edit-preview-v1')
            result=subprocess.run(cmd+['--approve',preview['proposal_sha256']],capture_output=True,text=True,check=True)
            approved=ElectricalDesign.model_validate_json(result.stdout)
            self.assertEqual(approved.graph.components[0].id,'T1')
            self.assertEqual(source.read_bytes(),before)
            changed=edit.model_dump(mode='json');changed['citation']['locator']='Changed source after review';change.write_text(json.dumps(changed))
            self.assertEqual(subprocess.run(cmd+['--approve',preview['proposal_sha256']],capture_output=True,text=True).returncode,2)
