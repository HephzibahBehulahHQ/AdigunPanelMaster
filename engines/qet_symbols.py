"""Original bounded reader/compiler for selected QET drawing assets.

No QElectroTech program code is used. Asset coordinates remain drawing units;
terminal glyphs/positions are declarations, not physical pins or device models.
"""
from __future__ import annotations

import hashlib
import json
import math
import re
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path

import rfc8785

MODEL = 'adigun-qet-element-import-v2'
UNITS = 'qet-drawing-unit'
MAX_XML = 256 * 1024
MAX_NODES = 4096
TAGS = {'line', 'rect', 'ellipse', 'polygon', 'arc', 'text', 'dynamic_text', 'terminal'}
COLLECTION = 'qelectrotech/qelectrotech-elements'
COMMIT = 'c74a97a96baf055309b4976e2c2ce9506f621cb5'
QUARANTINED_BLOBS = {'e45afacb7bdbf6690ac164e9d6959b01f693ec89': 'Siemens filename1AG40 conflicts with source1BG40 title'}


def digest(value):
    return hashlib.sha256(rfc8785.dumps(value)).hexdigest()


def number(value, *, positive=False):
    try:
        out = float(value)
    except (TypeError, ValueError):
        raise ValueError('Invalid QET drawing number') from None
    if not math.isfinite(out) or abs(out) > 100000 or (positive and out <= 0):
        raise ValueError('Unbounded QET drawing number')
    return out


def text(value, limit=8192):
    if not isinstance(value, str) or len(value) > limit or any((ord(c)<32 and c not in '\t\n\r') or 0xD800<=ord(c)<=0xDFFF or ord(c) in {0xFFFE,0xFFFF} for c in value):
        raise ValueError('Invalid QET text')
    return value


def source_uuid(value):
    value = text(value, 64)
    try:
        return str(uuid.UUID(value.strip('{}')))
    except ValueError:
        raise ValueError('Invalid QET source UUID') from None


def style(value):
    allowed = {'line-style': {'normal', 'dashed', 'dotted'},
               'line-weight': {'thin', 'normal', 'thick'},
               'filling': {'none', 'white', 'black'},
               'color': {'black', 'white', 'red', 'green', 'blue', 'gray'}}
    fields = {}
    for item in value.split(';'):
        if not item:
            continue
        pair = item.split(':')
        if len(pair) != 2 or pair[0] not in allowed or pair[1] not in allowed[pair[0]] or pair[0] in fields:
            raise ValueError('Unsupported QET paint declaration')
        fields[pair[0]] = pair[1]
    return fields


def svg_arc_path(p):
    """Standard SVG arc data derived from declared QET CCW degree angles."""
    def scalar(value):
        return rfc8785.dumps(value).decode()
    cx, cy = p['x']+p['width']/2, p['y']+p['height']/2
    rx, ry = p['width']/2, p['height']/2
    def point(angle):
        angle = math.radians(angle)
        return cx+rx*math.cos(angle), cy-ry*math.sin(angle)
    start = point(p['start_deg']); sweep = p['sweep_deg']
    parts = [sweep] if abs(sweep) < 360 else [sweep/2, sweep/2]
    path, angle = 'M '+scalar(start[0])+' '+scalar(start[1]), p['start_deg']
    for delta in parts:
        angle += delta
        end = point(angle)
        path += f' A {scalar(rx)} {scalar(ry)} 0 {int(abs(delta)>180)} {int(delta<0)} {scalar(end[0])} {scalar(end[1])}'
    return path


def primitive(node, index):
    if node.tag not in TAGS:
        raise ValueError(f'Unsupported QET primitive: {node.tag}')
    common = {'style', 'antialias'}
    fields = {'rect': {'x', 'y', 'width', 'height', 'rx', 'ry'} | common,
              'ellipse': {'x', 'y', 'width', 'height'} | common,
              'arc': {'x', 'y', 'width', 'height', 'start', 'angle'} | common,
              'line': {'x1', 'y1', 'x2', 'y2', 'end1', 'end2', 'length1', 'length2'} | common,
              'text': {'text', 'x', 'y', 'rotation', 'font', 'color'},
              'dynamic_text': {'x', 'y', 'z', 'text_width', 'Halignment', 'Valignment', 'frame', 'rotation', 'text_from', 'uuid', 'font', 'keep_visual_rotation'},
              'terminal': {'uuid', 'name', 'x', 'y', 'orientation', 'type'}}
    if node.tag == 'polygon':
        if any(k not in common | {'closed'} and not re.fullmatch(r'[xy][1-9]\d*', k) for k in node.attrib):
            raise ValueError('Unsupported QET polygon field')
    elif set(node.attrib) - fields[node.tag]:
        raise ValueError('Unsupported QET primitive field')
    if node.tag != 'dynamic_text' and len(node):
        raise ValueError('Nested QET primitive content is unsupported')
    if node.tag == 'dynamic_text' and any(len(child) for child in node):
        raise ValueError('Nested QET text content is unsupported')
    p = {'type': node.tag, 'source_index': index, 'source_attributes': dict(node.attrib)}
    if 'style' in node.attrib:
        p['paint'] = style(node.attrib['style'])
    if node.tag in {'rect', 'ellipse', 'arc'}:
        for key in ['x', 'y', 'width', 'height']:
            p[key] = number(node.attrib.get(key), positive=key in {'width', 'height'})
        if node.tag == 'rect':
            p['rx'] = number(node.attrib.get('rx', 0))
            p['ry'] = number(node.attrib.get('ry', 0))
            if p['rx'] < 0 or p['ry'] < 0:
                raise ValueError('Invalid rounded rectangle')
        if node.tag == 'arc':
            p['start_deg'] = number(node.attrib.get('start'))
            p['sweep_deg'] = number(node.attrib.get('angle'))
            if abs(p['start_deg']) > 360 or not 0 < abs(p['sweep_deg']) <= 360:
                raise ValueError('Unsupported QET arc range')
            p['svg_path'] = svg_arc_path(p)
    elif node.tag == 'line':
        for key in ['x1', 'y1', 'x2', 'y2']:
            p[key] = number(node.attrib.get(key))
        if any(node.attrib.get(k, 'none') != 'none' for k in ['end1', 'end2']):
            raise ValueError('QET line end decorations require an explicit converter')
    elif node.tag == 'polygon':
        points, i = [], 1
        while f'x{i}' in node.attrib and f'y{i}' in node.attrib:
            points.append({'x': number(node.attrib[f'x{i}']), 'y': number(node.attrib[f'y{i}'])})
            i += 1
        if len(points) < 2 or len(points) > 1024 or any(re.fullmatch(r'[xy]\d+', k) and int(k[1:]) >= i for k in node.attrib):
            raise ValueError('Invalid QET polygon coordinates')
        if node.attrib.get('closed', 'true') not in {'true', 'false'}:
            raise ValueError('Explicit QET polygon closure required')
        p['points'], p['closed'] = points, node.attrib.get('closed', 'true') == 'true'
    elif node.tag in {'text', 'dynamic_text'}:
        for key in ['x', 'y']:
            p[key] = number(node.attrib.get(key))
        p['rotation_deg'] = number(node.attrib.get('rotation', 0))
        font = node.attrib.get('font', '').split(',')
        if len(font) < 6:
            raise ValueError('Unsupported QET font declaration')
        p['source_font_family'], p['font_points'] = text(font[0], 128), number(font[1], positive=True)
        p['text'] = text(node.attrib.get('text', '') if node.tag == 'text' else node.findtext('text', ''))
        p['colour'] = node.attrib.get('color', '#000000')
        if not re.fullmatch(r'#[0-9a-fA-F]{6}', p['colour']):
            raise ValueError('Unsupported QET text colour')
        if node.tag == 'dynamic_text':
            mode = node.attrib.get('text_from')
            if mode not in {'UserText', 'ElementInfo'} or any(c.tag not in {'text', 'info_name'} for c in node):
                raise ValueError('Unsupported QET dynamic text binding')
            p['text_from'], p['info_name'] = mode, text(node.findtext('info_name', ''), 128)
            if mode == 'ElementInfo' and not p['info_name']:
                raise ValueError('QET element information key required')
            if node.attrib.get('frame', 'false') not in {'true', 'false'} or node.attrib.get('keep_visual_rotation', 'true') not in {'true', 'false'}:
                raise ValueError('Invalid QET text-frame option')
            p['frame'] = node.attrib.get('frame', 'false') == 'true'
            p['text_width'] = number(node.attrib.get('text_width', -1))
            if p['text_width'] > 0:
                raise ValueError('Wrapped QET dynamic text requires an explicit layout converter')
            p['keep_visual_rotation'] = node.attrib.get('keep_visual_rotation', 'true') == 'true'
            p['source_uuid'] = source_uuid(node.attrib['uuid'])
            p['z'] = number(node.attrib.get('z', 0))
            p['horizontal_alignment'] = node.attrib.get('Halignment', 'AlignLeft')
            p['vertical_alignment'] = node.attrib.get('Valignment', 'AlignTop')
            if p['horizontal_alignment'] not in {'AlignLeft', 'AlignHCenter', 'AlignRight'} or p['vertical_alignment'] not in {'AlignTop', 'AlignVCenter', 'AlignBottom'}:
                raise ValueError('Unsupported QET text alignment')
    elif node.tag == 'terminal':
        p['x'], p['y'] = number(node.attrib.get('x')), number(node.attrib.get('y'))
        p['orientation'] = node.attrib.get('orientation')
        if p['orientation'] not in {'n', 'e', 's', 'w'}:
            raise ValueError('Unsupported QET terminal orientation')
        p['source_uuid'] = source_uuid(node.attrib['uuid']) if node.attrib.get('uuid') else None
        p['id'] = 'port-' + (p['source_uuid'] or str(index))
        p['name'] = text(node.attrib.get('name', ''), 256)
        p['declared_type'] = text(node.attrib.get('type', ''), 128)
    return p


def import_element(raw: bytes, source: dict):
    if not isinstance(raw, bytes) or not 1 <= len(raw) <= MAX_XML:
        raise ValueError('QET XML exceeds bounded input')
    if b'<!' in raw or b'<?' in raw:
        raise ValueError('QET XML declarations/entities are not supported')
    expected = {'repository', 'commit', 'path', 'blob_sha1', 'sha256', 'classification'}
    if not isinstance(source, dict) or set(source) != expected or source['repository'] != COLLECTION or source['commit'] != COMMIT:
        raise ValueError('Pinned QET source context required')
    if source['blob_sha1'] in QUARANTINED_BLOBS:
        raise ValueError('Quarantined QET source variant reference')
    if source['classification'] not in {'schematic', 'schematic-fragment', 'assembly-graphic-unscaled'}:
        raise ValueError('Explicit source representation required')
    if source['sha256'] != hashlib.sha256(raw).hexdigest() or source['blob_sha1'] != hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest():
        raise ValueError('QET source fingerprint mismatch')
    root = ET.fromstring(raw)
    if sum(1 for _ in root.iter()) > MAX_NODES or root.tag != 'definition' or root.attrib.get('type') != 'element' or root.attrib.get('version') not in {'0.80', '0.90', '0.100.0'}:
        raise ValueError('Unsupported QET definition/version')
    allowed = {'uuid', 'names', 'informations', 'description', 'elementInformations', 'kindInformations'}
    if any(n.tag not in allowed for n in root) or any(sum(n.tag == tag for n in root) > 1 for tag in allowed):
        raise ValueError('Unsupported or duplicate QET definition block')
    w, h = number(root.attrib.get('width'), positive=True), number(root.attrib.get('height'), positive=True)
    hot_x, hot_y = number(root.attrib.get('hotspot_x')), number(root.attrib.get('hotspot_y'))
    if root.find('description') is None or root.find('names') is None or root.find('uuid') is None:
        raise ValueError('Incomplete QET definition')
    names = {}
    for name in root.findall('./names/name'):
        lang = text(name.attrib['lang'], 32)
        if lang in names:
            raise ValueError('Duplicate QET name locale')
        names[lang] = text(name.text or '', 512)
    if not names:
        raise ValueError('QET source name required')
    primitives = [primitive(n, i) for i, n in enumerate(root.find('description'))]
    terminals = [p for p in primitives if p['type'] == 'terminal']
    if len({p['id'] for p in terminals}) != len(terminals):
        raise ValueError('Duplicate QET terminal identity')
    if source['classification'] == 'assembly-graphic-unscaled' and terminals:
        raise ValueError('Unscaled assembly reference cannot be promoted to connected symbol')
    if source['classification'] != 'assembly-graphic-unscaled' and not terminals:
        raise ValueError('Connected schematic definition requires source terminals')
    info = {}
    for node in root.findall('./elementInformations/elementInformation'):
        key = text(node.attrib['name'], 128)
        if key in info:
            raise ValueError('Duplicate QET element information')
        info[key] = {'value': text(node.text or ''), 'source_attributes': dict(node.attrib)}
    kinds = {text(n.attrib['name'], 128): text(n.text or '') for n in root.findall('./kindInformations/kindInformation')}
    payload = {'format': 'adigun-schematic-symbol-v1', 'source_uuid': source_uuid(root.find('uuid').attrib['uuid']),
            'names': names, 'source_information': text(root.findtext('informations', '')),
            'source_definition_attributes': dict(root.attrib), 'element_information': info, 'kind_information': kinds,
            'units': UNITS, 'view_box': [-hot_x, -hot_y, w, h], 'physical_mm_scale': None,
            'primitives': primitives, 'terminals': terminals,
            'capabilities': {'source_graphical_primitives': True, 'source_terminal_positions': bool(terminals),
                             'physical_cad': False, 'manufacturer_verified': False, 'device_simulation': False,
                             'whole_device_terminal_coverage_verified': False},
            'licence': {'id': 'CC-BY-3.0', 'notice': 'QElectroTech collection and named contributors; source information retained',
                        'url': 'https://creativecommons.org/licenses/by/3.0/', 'ml_training_permitted': False},
            'rendering_notes': ['Original conversion; text uses system sans-serif fonts and explicit point-to-unit presentation mapping, not bit-identical Qt font metrics; text annotation frames use documented renderer annotation bounds rather than claiming physical dimensions.']}
    material = {'source': dict(source), 'importer': MODEL, 'normalized_sha256': digest(payload)}
    return {'id': 'QET_'+digest(material), 'identity_material': material, **payload}


def compile_local_bank(directory: Path):
    provenance = json.loads((directory/'provenance.json').read_text())
    licence = (directory/'ELEMENTS.LICENSE').read_bytes()
    if hashlib.sha256(licence).hexdigest() != provenance['collection_license_sha256'] or hashlib.sha1(b'blob '+str(len(licence)).encode()+b'\0'+licence).hexdigest() != provenance['collection_license_blob_sha1']:
        raise ValueError('Pinned QET collection licence notice changed')
    definitions = []
    for row in provenance['adopted_parts']:
        if row.get('runtime_distribution', 'allowed') != 'allowed' or row['blob_sha1'] in QUARANTINED_BLOBS:
            continue
        source = {'repository': provenance['collection_repository'], 'commit': provenance['collection_commit'],
                  'path': row['path'], 'blob_sha1': row['blob_sha1'], 'sha256': row['sha256'], 'classification': row['classification']}
        definitions.append(import_element((directory/row['file']).read_bytes(), source))
    return {'format': 'adigun-qet-symbol-bank-v1', 'units': UNITS, 'definitions': definitions,
            'licence_notice': licence.decode('utf-8'), 'source_program_code_adopted': False,
            'definition_sha256': {d['id']: digest(d) for d in definitions}}
