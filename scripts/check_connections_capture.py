"""Check actual browser view/export against the authored graph, not screenshots."""
from pathlib import Path
import hashlib
from xml.etree import ElementTree as ET
from schemas.electrical import ElectricalDesign
from engines.documents import SVG

root=Path('.work')
design=ElectricalDesign.model_validate_json((root/'topology-authored.json').read_bytes())
svg=ET.parse(root/'connections-live.svg').getroot()
rows=svg.findall(f'{{{SVG}}}g')
assert [row.attrib['data-wire-id'] for row in rows]==['W1']
points=[(node.attrib['data-component'],node.attrib['data-terminal']) for node in rows[0].findall(f'{{{SVG}}}text') if 'data-component' in node.attrib]
assert points==[('T1','a'),('T2','a')]
assert rows[0].find(f'{{{SVG}}}line').attrib['stroke']=='#cc3300'
assert hashlib.sha256(design.graph.canonical_bytes()).hexdigest() in ''.join(svg.itertext())
assert 'AdigunPanel Master' in svg.find(f'{{{SVG}}}title').text
assert 'NC' in ''.join(rows[0].itertext()) and '2.5 mm²' in ''.join(rows[0].itertext())
assert svg.findall(f'.//{{{SVG}}}script')==[]
print('PASS: actual live SVG export carries exact authored endpoints, contact, area and source digest')
