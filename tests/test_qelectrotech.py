"""Verify the complete adopted source collection and declared connection data."""
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'catalogue/qelectrotech'


class QElectroTechSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index=json.loads((BASE/'index.json').read_text())

    def test_complete_source_and_notices(self):
        data=self.index
        self.assertEqual(data['total_element_files'],9028)
        self.assertEqual(data['electrical_elements'],7192)
        self.assertEqual(data['rejected'],[])
        self.assertEqual(len(list((BASE/'upstream').rglob('*.elmt'))),data['total_element_files'])
        license=(BASE/'upstream/ELEMENTS.LICENSE').read_text()
        self.assertIn('Creative Commons Attribution 3.0',license)
        self.assertIn('Permission is not granted',license)

    def test_each_preview_source_and_terminal_remains_exact(self):
        for part in self.index['parts']:
            with self.subTest(path=part['path']):
                raw=(BASE/'upstream'/part['path']).read_bytes()
                self.assertEqual(hashlib.sha256(raw).hexdigest(),part['sha256'])
                root=ET.fromstring(raw)
                self.assertEqual([dict(t.attrib) for t in root.findall('./description/terminal')],part['terminals'])
                for terminal in part['terminals']:
                    for axis in ['x','y']:
                        self.assertTrue(math.isfinite(float(terminal[axis])))
                self.assertIsNone(part['simulation_model'])
                self.assertIsNone(part['physical_model'])
        self.assertEqual(self.index['units'],'qelectrotech-drawing-units-not-physical-mm')
