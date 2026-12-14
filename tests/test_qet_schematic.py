"""Independent endpoint, rotation, graph and editable SVG checks on real assets."""
import copy
import json
import re
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

from engines.qet_symbols import UNITS, compile_local_bank, digest
from engines.qet_schematic import validate_bank_against_sources, bank_index, document_model, connection_report, render_svg, import_svg, terminal_world

DIRECTORY = Path(__file__).resolve().parents[1] / 'catalogue/qet-symbols'
ONE = '00000000-0000-4000-8000-000000000001'
TWO = '00000000-0000-4000-8000-000000000002'
WIRE = '00000000-0000-4000-8000-000000000003'


class QetSchematicTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = compile_local_bank(DIRECTORY)
        cls.psu = next(d for d in cls.bank['definitions'] if d['names'].get('en')=='ABL8RPS24100')
        cls.wago = next(d for d in cls.bank['definitions'] if 'wago' in d['identity_material']['source']['path'])

    def document(self):
        return {'kind': 'adigun-schematic-document', 'version': 1, 'units': UNITS,
                'view_box': [0, 0, 1200, 800], 'instances': [
                    {'id': ONE, 'definition_id': self.psu['id'], 'x': 150, 'y': 150, 'rotation_deg': 0, 'label': 'PS1'},
                    {'id': TWO, 'definition_id': self.wago['id'], 'x': 450, 'y': 300, 'rotation_deg': 90, 'label': 'SP1'}],
                'connections': [{'id': WIRE,
                    'a': {'instance_id': ONE, 'terminal_id': self.psu['terminals'][0]['id']},
                    'b': {'instance_id': TWO, 'terminal_id': self.wago['terminals'][0]['id']}, 'waypoints': []}]}

    def test_large_valid_source_instances_cannot_exhaust_svg_rendering(self):
        import uuid
        doc = self.document()
        original = doc['instances'][0]
        doc['connections'] = []
        doc['instances'] = [{**original, 'id': str(uuid.uuid4()), 'x': n} for n in range(2000)]
        with self.assertRaisesRegex(ValueError, 'rendering budget'):
            document_model(doc, self.bank)

    def test_exact_source_endpoints_move_and_rotation_update_the_actual_wire(self):
        doc = self.document(); report = connection_report(doc, self.bank)
        first = self.psu['terminals'][0]; second = self.wago['terminals'][0]
        self.assertEqual(report['wires'][0]['points'][0], {'x': 150+first['x'], 'y': 150+first['y']})
        self.assertEqual(report['wires'][0]['points'][-1], {'x': 450-second['y'], 'y': 300+second['x']})
        self.assertEqual(report['connected_terminal_count'], 2)
        self.assertEqual(len(report['nets']), 1)
        self.assertEqual(len(report['nets'][0]['terminals']), 2)
        original = copy.deepcopy(doc)
        doc['instances'][0]['x'] += 40
        doc['instances'][1]['rotation_deg'] = 180
        updated = connection_report(doc, self.bank)
        self.assertNotEqual(updated['document_sha256'], report['document_sha256'])
        self.assertEqual(updated['wires'][0]['wire_id'], WIRE)
        self.assertEqual(updated['wires'][0]['points'][0]['x'], report['wires'][0]['points'][0]['x']+40)
        self.assertEqual(updated['wires'][0]['points'][-1], {'x': 450-second['x'], 'y': 300-second['y']})
        self.assertEqual(doc['connections'], original['connections'])
        expected = {'n': (0,-1), 'e': (1,0), 's': (0,1), 'w': (-1,0)}[first['orientation']]
        self.assertEqual(terminal_world(doc['instances'][0], first)['direction'], {'dx': expected[0], 'dy': expected[1]})

    def test_editable_svg_roundtrip_preserves_real_glyphs_ids_labels_and_source_attribution(self):
        doc = self.document(); doc['instances'][0]['label'] = '<script>Àpẹẹrẹ & "+24V"</script>'
        svg = render_svg(doc, self.bank)
        self.assertEqual(import_svg(svg, self.bank), doc)
        self.assertIn('L1.in', svg)  # Actual named source terminal's surrounding source label/metadata.
        self.assertIn('creativecommons.org/licenses/by/3.0', svg)
        self.assertIn('building machine learning models', svg)
        xml = ET.fromstring(svg)
        self.assertFalse(any(n.tag.endswith('}script') for n in xml.iter()))
        self.assertGreater(len(list(xml.iter())), 80)
        self.assertEqual(len(xml.findall('.//{http://www.w3.org/2000/svg}g[@data-instance-id]')), 2)
        # Adding an unrelated genuine definition must not invalidate an old drawing.
        fewer = copy.deepcopy(self.bank)
        fewer['definitions'] = [d for d in fewer['definitions'] if d['id'] in {self.psu['id'], self.wago['id']}]
        fewer['definition_sha256'] = {d['id']: digest(d) for d in fewer['definitions']}
        svg_small = render_svg(doc, fewer)
        self.assertEqual(import_svg(svg_small, self.bank), doc)

    def test_unsupported_stale_or_visually_modified_document_is_rejected(self):
        doc = self.document()
        for mutate in [lambda d:d.update(version=True),
                       lambda d:d['connections'][0]['a'].update(terminal_id='guessed-pin'),
                       lambda d:d['instances'][1].update(definition_id='generic-placeholder'),
                       lambda d:d['instances'][1].update(rotation_deg=45),
                       lambda d:d['instances'][0].update(x=float('inf')),
                       lambda d:d['instances'][0].update(x='150'),
                       lambda d:d['instances'][0].update(x=True),
                       lambda d:d['instances'][0].update(label='bad\0label'),
                       lambda d:d['connections'].append(copy.deepcopy(d['connections'][0]))]:
            changed = copy.deepcopy(doc); mutate(changed)
            with self.assertRaises((ValueError, TypeError)):
                document_model(changed, self.bank)
        svg = render_svg(doc, self.bank)
        changed_bank = copy.deepcopy(self.bank)
        next(d for d in changed_bank['definitions'] if d['id']==self.psu['id'])['terminals'][0]['x'] += 1
        with self.assertRaises(ValueError):
            import_svg(svg, changed_bank)
        xml = ET.fromstring(svg)
        wire = xml.find('.//{http://www.w3.org/2000/svg}polyline[@data-wire-id]')
        wire.set('points', '0,0 1,1')
        with self.assertRaises(ValueError):
            import_svg(ET.tostring(xml, encoding='unicode'), self.bank)
        with self.assertRaises(ValueError):
            import_svg(svg.replace('</svg>', '<script>alert(1)</script></svg>'), self.bank)

    def test_definition_identity_binds_every_normalized_primitive_and_terminal(self):
        self.assertEqual(validate_bank_against_sources(self.bank, DIRECTORY), self.bank)
        for mutate in [lambda d:d['terminals'][0].update(x=d['terminals'][0]['x']+1),
                       lambda d:d['primitives'][0].update(source_index=999),
                       lambda d:d['names'].update(en='Changed source model'),
                       lambda d:d['capabilities'].update(manufacturer_verified=True)]:
            bank = copy.deepcopy(self.bank)
            target = next(d for d in bank['definitions'] if d['id']==self.psu['id'])
            old_id = target['id']; mutate(target)
            self.assertEqual(target['id'], old_id)
            # Altering a convenience index cannot bypass the source identity.
            bank['definition_sha256'][old_id] = digest(target)
            with self.assertRaises(ValueError):
                bank_index(bank)
        bad = copy.deepcopy(self.bank)
        bad['definition_sha256'][self.psu['id']] = '0'*64
        with self.assertRaises(ValueError):
            document_model(self.document(), bad)

    def test_source_keep_visual_rotation_is_preserved_when_component_turns(self):
        definition = next(d for d in self.bank['definitions'] if d['names'].get('en')=='PSR-ESA2_B')
        doc = self.document(); doc['connections'] = []
        doc['instances'] = [{'id': ONE, 'definition_id': definition['id'], 'x': 200, 'y': 200, 'rotation_deg': 90, 'label': 'K1'}]
        svg = render_svg(doc, self.bank)
        xml = ET.fromstring(svg)
        transformed = set()
        for node in xml.iter():
            match = re.fullmatch(r'translate\(([-0-9.e+]+) ([-0-9.e+]+)\) rotate\(([-0-9.e+]+)\)', node.attrib.get('transform', ''))
            if match:
                transformed.add(tuple(float(v) for v in match.groups()))
        locked = [p for p in definition['primitives'] if p.get('keep_visual_rotation')]
        self.assertEqual(len(locked), 2)
        for p in locked:
            self.assertIn((p['x'], p['y'], p['rotation_deg']-90), transformed)
        self.assertEqual(import_svg(svg, self.bank), doc)

    def test_zero_port_front_graphic_cannot_gain_invented_connectivity_or_physical_scale(self):
        doc = self.document()
        front = next(d for d in self.bank['definitions'] if d['names'].get('en')=='LC1D')
        doc['instances'][0]['definition_id'] = front['id']
        with self.assertRaises(ValueError):
            document_model(doc, self.bank)
        doc['connections'] = []
        report = connection_report(doc, self.bank)
        self.assertEqual(report['instance_count'], 2)
        self.assertEqual(report['source_terminal_count'], len(self.wago['terminals']))
        self.assertEqual(report['units'], 'qet-drawing-unit')
