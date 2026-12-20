import hashlib
import json
import subprocess
import unittest
from xml.etree import ElementTree as ET
from engines.drainage import reference_graph
from engines.documents import compile_documents, SVG
from schemas.electrical import make_electrical_design
from schemas.graph import DesignGraph


class ConnectionViewTests(unittest.TestCase):
    def test_wire_color_preserves_legacy_hashes_and_exports(self):
        data=make_electrical_design(reference_graph()).graph.model_dump(mode='json')
        wire=data['wires'][0]
        self.assertNotIn('color',wire)
        legacy=DesignGraph.model_validate(data).canonical_bytes()
        wire['color']='#cc3300'
        graph=DesignGraph.model_validate(data)
        self.assertNotEqual(graph.canonical_bytes(),legacy)
        self.assertIn(b'stroke="#cc3300"',compile_documents(graph)['connections-001.svg'])
        wire['color']='unrecognized'
        with self.assertRaises(ValueError):
            DesignGraph.model_validate(data)

    def test_browser_projection_matches_compiler_terminal_inventory_and_endpoints(self):
        data=make_electrical_design(reference_graph()).graph.model_dump(mode='json')
        data['project']='Own circuit · Yorùbá 😀'
        wire=data['wires'][0]
        data['wires'] += [dict(wire,id=identity) for identity in ['\ue000','😀',*['W_%02d'%i for i in range(25)]]]
        graph=DesignGraph.model_validate(data)
        result=subprocess.run(['node','tests/connections.cjs'],input=graph.model_dump_json(),text=True,capture_output=True,check=True)
        view=json.loads(result.stdout)
        self.assertEqual(view['graph_sha256'],hashlib.sha256(graph.canonical_bytes()).hexdigest())
        expected=[]
        for component in sorted(graph.components,key=lambda c:c.id):
            for terminal in sorted(component.terminals):
                links=sorted(w.id for w in graph.wires if (w.source.component,w.source.terminal)==(component.id,terminal) or (w.destination.component,w.destination.terminal)==(component.id,terminal))
                expected.append({'component':component.id,'terminal':terminal,'status':'connected' if links else 'open','wire_ids':links,'citation':component.citation.model_dump()})
        self.assertEqual(view['terminals'],expected)
        self.assertEqual(len(view['pages']),2)
        ids=[]
        for encoded in view['pages']:
            root=ET.fromstring(encoded)
            for row in root.findall(f'{{{SVG}}}g'):
                ids.append(row.attrib['data-wire-id'])
                endpoints=[(n.attrib['data-component'],n.attrib['data-terminal']) for n in row.findall(f'{{{SVG}}}text') if 'data-component' in n.attrib]
                self.assertEqual(endpoints,[('THR1','96'),('PLC1','X04')])
        self.assertEqual(ids,sorted(w.id for w in graph.wires))
        self.assertIn('connections-002.svg',compile_documents(graph))

    def test_empty_graph_and_markup_export_keep_data_without_active_elements(self):
        graph=make_electrical_design(reference_graph()).graph.model_dump(mode='json')
        graph['project']='<script>alert(1)</script>'
        graph['wires'][0]['id']='\"><image href="bad"/>'
        graph['plc_tags'][0]['wire_id']=graph['wires'][0]['id']
        result=subprocess.run(['node','tests/connections.cjs'],input=json.dumps(graph),text=True,capture_output=True,check=True)
        root=ET.fromstring(json.loads(result.stdout)['pages'][0])
        self.assertEqual(root.findall(f'.//{{{SVG}}}script'),[])
        self.assertEqual(root.findall(f'.//{{{SVG}}}image'),[])
        self.assertIn('<script>',root.find(f'{{{SVG}}}title').text)
        graph.update(wires=[],plc_tags=[])
        result=subprocess.run(['node','tests/connections.cjs'],input=json.dumps(graph),text=True,capture_output=True,check=True)
        view=json.loads(result.stdout)
        self.assertTrue(all(row['status']=='open' for row in view['terminals']))
        self.assertEqual(ET.fromstring(view['pages'][0]).findall(f'{{{SVG}}}g'),[])

    def test_xml_attribute_whitespace_preserves_exact_wire_and_terminal_identities(self):
        data=make_electrical_design(reference_graph()).graph.model_dump(mode='json')
        source='96\ncontact';destination='X04\tinput\rslot';wire_id='W\tX04\nreference'
        for component in data['components']:
            if component['id']=='THR1':component['terminals']=['95',source]
            if component['id']=='PLC1':component['terminals']=[destination,'COM']
        data['wires'][0]['source']['terminal']=source
        data['wires'][0]['destination']['terminal']=destination
        data['wires'][0]['id']=wire_id
        data['plc_tags'][0]['wire_id']=wire_id
        graph=DesignGraph.model_validate(data)
        result=subprocess.run(['node','tests/connections.cjs'],input=graph.model_dump_json(),text=True,capture_output=True,check=True)
        root=ET.fromstring(json.loads(result.stdout)['pages'][0]);row=root.find(f'{{{SVG}}}g')
        self.assertEqual(row.attrib['data-wire-id'],wire_id)
        self.assertEqual([node.attrib['data-terminal'] for node in row.findall(f'{{{SVG}}}text') if 'data-terminal' in node.attrib],[source,destination])
