"""Source-asset preservation and bounded original QET importer checks."""
import copy
import hashlib
import json
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

from engines.qet_symbols import compile_local_bank, import_element

DIRECTORY = Path(__file__).resolve().parents[1] / 'catalogue/qet-symbols'


def context(raw, row):
    return {'repository': 'qelectrotech/qelectrotech-elements',
            'commit': 'c74a97a96baf055309b4976e2c2ce9506f621cb5', 'path': row['path'],
            'blob_sha1': hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest(),
            'sha256': hashlib.sha256(raw).hexdigest(), 'classification': row['classification']}


class QetSymbolSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.provenance = json.loads((DIRECTORY/'provenance.json').read_text())
        cls.bank = compile_local_bank(DIRECTORY)

    def test_exact_assets_author_data_and_real_ports_preserved(self):
        self.assertEqual(len(self.bank['definitions']), 9)
        self.assertFalse(self.bank['source_program_code_adopted'])
        self.assertEqual(sum(bool(d['terminals']) for d in self.bank['definitions']), 7)
        self.assertEqual(sum(len(d['terminals']) for d in self.bank['definitions']), 93)
        source_by_path = {r['path']: r for r in self.provenance['adopted_parts']}
        for definition in self.bank['definitions']:
            row = source_by_path[definition['identity_material']['source']['path']]
            raw = (DIRECTORY/row['file']).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), row['sha256'])
            xml = ET.fromstring(raw)
            self.assertEqual(definition['source_information'], xml.findtext('informations', ''))
            self.assertEqual(len(definition['primitives']), len(xml.find('description')))
            self.assertIsNone(definition['physical_mm_scale'])
            self.assertFalse(definition['capabilities']['manufacturer_verified'])
            self.assertFalse(definition['capabilities']['device_simulation'])
            self.assertFalse(definition['licence']['ml_training_permitted'])
            for actual, source in zip(definition['terminals'], xml.findall('./description/terminal')):
                self.assertEqual((actual['x'], actual['y']), (float(source.attrib['x']), float(source.attrib['y'])))
                self.assertEqual(actual['orientation'], source.attrib['orientation'])
                self.assertEqual(actual['name'], source.attrib.get('name', ''))
            self.assertEqual(definition, import_element(raw, context(raw, row)))

    def test_inconsistent_variant_is_retained_but_not_runtime_adopted(self):
        held = next(r for r in self.provenance['adopted_parts'] if r['id']=='siemens-6es7214-1ag40-0xb0-p1')
        self.assertEqual(held['runtime_distribution'], 'quarantined')
        self.assertTrue((DIRECTORY/held['file']).exists())
        raw = (DIRECTORY/held['file']).read_bytes()
        with self.assertRaises(ValueError):
            import_element(raw, context(raw, held))
        self.assertNotIn(held['path'], [d['identity_material']['source']['path'] for d in self.bank['definitions']])
        supported = next(d for d in self.bank['definitions'] if '1bg40' in d['identity_material']['source']['path'])
        self.assertIn('1BG40', supported['names']['en'])
        self.assertEqual(len(supported['terminals']), 6)
        self.assertIn('PART1', supported['names']['en'])

    def test_rejects_unsupported_active_or_ambiguous_source_data(self):
        row = self.provenance['adopted_parts'][0]
        raw = (DIRECTORY/row['file']).read_bytes()
        for altered in [b'<!DOCTYPE x [<!ENTITY z SYSTEM "file:///etc/passwd">]>'+raw,
                        raw.replace(b'<description>', b'<description><image href="https://example.invalid/x"/>', 1),
                        raw.replace(b'orientation="n"', b'orientation="invalid"', 1),
                        raw.replace(b'end1="none"', b'end1="arrow"', 1),
                        raw.replace(b'<rect ', b'<rect transform="scale(2)" ', 1)]:
            with self.assertRaises((ValueError, ET.ParseError)):
                import_element(altered, context(altered, row))
        bad = context(raw, row)
        bad['sha256'] = '0'*64
        with self.assertRaises(ValueError):
            import_element(raw, bad)
        xml = ET.fromstring(raw)
        terminals = xml.findall('./description/terminal')
        terminals[1].set('uuid', terminals[0].attrib['uuid'])
        repeated = ET.tostring(xml)
        with self.assertRaises(ValueError):
            import_element(repeated, context(repeated, row))

    def test_symbol_geometry_and_port_names_are_not_invented(self):
        for definition in self.bank['definitions']:
            for primitive in definition['primitives']:
                if primitive['type']=='polygon' and 'closed' not in primitive['source_attributes']:
                    self.assertTrue(primitive['closed'])
                if primitive['type']=='dynamic_text':
                    self.assertEqual(primitive['frame'], primitive['source_attributes'].get('frame', 'false')=='true')
                    self.assertEqual(primitive['keep_visual_rotation'], primitive['source_attributes'].get('keep_visual_rotation', 'true')=='true')
        # Five selected vendor definitions leave names blank; the WAGO source
        # explicitly names six actual terminals; the breaker names IN.1/OUT.2.
        # All existing anonymous source terminals must remain anonymous.
        named = {p['name'] for d in self.bank['definitions'] for p in d['terminals'] if p['name']}
        self.assertEqual(named, {'L1.in', 'L1.out', 'N.in', 'N.out', 'PE.in', 'PE.out', 'IN.1', 'OUT.2'})
        self.assertEqual(sum(not p['name'] for d in self.bank['definitions'] for p in d['terminals']), 85)
        graphics = [d for d in self.bank['definitions'] if not d['terminals']]
        self.assertEqual(len(graphics), 2)
        self.assertTrue(all(not d['capabilities']['source_terminal_positions'] for d in graphics))
        self.assertTrue(all(d['source_definition_attributes']['link_type']=='thumbnail' for d in graphics))
