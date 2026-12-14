"""Original source-backed schematic placement/connectivity and SVG roundtrip.

This is a drawing compiler, not device physics, mechanical CAD or a SPICE model.
"""
from __future__ import annotations

import copy
import json
import math
import re
import uuid
import xml.etree.ElementTree as ET

import rfc8785

from engines.qet_symbols import UNITS, MODEL, digest, number, text, svg_arc_path, COLLECTION, COMMIT, QUARANTINED_BLOBS

SVG = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG)
MAX_DOCUMENT = 2 * 1024 * 1024
MAX_SVG = 16 * 1024 * 1024


def exact(value, fields):
    if not isinstance(value, dict) or set(value) != set(fields):
        raise ValueError('Unsupported schematic fields')


def coordinate(value, *, positive=False):
    if type(value) not in {int,float}:
        raise ValueError('Schematic coordinates must be JSON numbers')
    return number(value, positive=positive)


def canonical_uuid(value):
    if not isinstance(value, str):
        raise ValueError('Explicit schematic UUID required')
    try:
        parsed = uuid.UUID(value)
    except ValueError:
        raise ValueError('Invalid schematic UUID') from None
    if str(parsed) != value or parsed.version != 4:
        raise ValueError('Canonical UUIDv4 required')
    return value


def bank_index(bank):
    if not isinstance(bank, dict):
        raise ValueError('Schematic symbol bank object required')
    if bank.get('format') != 'adigun-qet-symbol-bank-v1' or bank.get('units') != UNITS or not isinstance(bank.get('definitions'), list) or not 1 <= len(bank['definitions']) <= 4096:
        raise ValueError('Unsupported schematic symbol bank')
    if bank.get('source_program_code_adopted') is not False:
        raise ValueError('Symbol data bank must not imply GPL program-code adoption')
    index = {}
    for definition in bank['definitions']:
        if not isinstance(definition, dict):
            raise ValueError('Symbol definition object required')
        material = definition.get('identity_material')
        if not isinstance(material, dict) or set(material) != {'source', 'importer', 'normalized_sha256'}:
            raise ValueError('Normalized source-symbol identity material required')
        source = material['source']
        if not isinstance(source, dict) or source.get('repository') != COLLECTION or source.get('commit') != COMMIT or source.get('blob_sha1') in QUARANTINED_BLOBS or material['importer'] != MODEL:
            raise ValueError('Unsupported source-symbol provenance/importer')
        payload = {k: v for k, v in definition.items() if k not in {'id', 'identity_material'}}
        if material['normalized_sha256'] != digest(payload):
            raise ValueError('Source symbol primitives/terminals differ from normalized identity')
        if definition.get('format') != 'adigun-schematic-symbol-v1' or definition.get('units') != UNITS or definition.get('id') != 'QET_'+digest(material) or definition['id'] in index:
            raise ValueError('Invalid or duplicate source symbol identity')
        caps, licence = definition.get('capabilities', {}), definition.get('licence', {})
        if definition.get('physical_mm_scale') is not None or caps.get('source_graphical_primitives') is not True or caps.get('source_terminal_positions') is not bool(definition.get('terminals')) or any(caps.get(k) is not False for k in ['physical_cad','manufacturer_verified','device_simulation','whole_device_terminal_coverage_verified']) or licence.get('id') != 'CC-BY-3.0' or licence.get('ml_training_permitted') is not False:
            raise ValueError('Schematic source capability/licence contract changed')
        if definition.get('terminals') != [p for p in definition.get('primitives', []) if p.get('type')=='terminal']:
            raise ValueError('Schematic terminal index differs from source primitives')
        index[definition['id']] = definition
    if 'definition_sha256' in bank and bank['definition_sha256'] != {key: digest(d) for key, d in index.items()}:
        raise ValueError('Definition fingerprint index differs from source-symbol content')
    return index


def document_model(value, bank):
    if len(rfc8785.dumps(value)) > MAX_DOCUMENT:
        raise ValueError('Schematic document exceeds 2 MiB')
    exact(value, ['kind', 'version', 'units', 'view_box', 'instances', 'connections'])
    if value['kind'] != 'adigun-schematic-document' or type(value['version']) is not int or value['version'] != 1 or value['units'] != UNITS:
        raise ValueError('Unsupported schematic document')
    if not isinstance(value['view_box'], list) or len(value['view_box']) != 4:
        raise ValueError('Explicit schematic view box required')
    view = [coordinate(v, positive=i > 1) for i, v in enumerate(value['view_box'])]
    if not isinstance(value['instances'], list) or len(value['instances']) > 4096 or not isinstance(value['connections'], list) or len(value['connections']) > 8192:
        raise ValueError('Schematic count budget exceeded')
    definitions, instances = bank_index(bank), {}
    render_cost = 0
    for instance in value['instances']:
        exact(instance, ['id', 'definition_id', 'x', 'y', 'rotation_deg', 'label'])
        canonical_uuid(instance['id'])
        if instance['id'] in instances or instance['definition_id'] not in definitions:
            raise ValueError('Duplicate instance or unsupported source definition')
        coordinate(instance['x']); coordinate(instance['y']); text(instance['label'], 512)
        if type(instance['rotation_deg']) is not int or instance['rotation_deg'] not in {0, 90, 180, 270}:
            raise ValueError('Only explicit schematic quarter-turns are supported')
        definition = definitions[instance['definition_id']]
        render_cost += 2*len(definition['primitives']) + 4*len(definition['terminals']) + 10
        if render_cost > 100000:
            raise ValueError('Schematic rendering budget exceeded')
        instances[instance['id']] = instance
    wires, pairs = set(), set()
    for wire in value['connections']:
        exact(wire, ['id', 'a', 'b', 'waypoints'])
        canonical_uuid(wire['id'])
        if wire['id'] in wires:
            raise ValueError('Duplicate wire identity')
        wires.add(wire['id'])
        endpoints = []
        for endpoint in [wire['a'], wire['b']]:
            exact(endpoint, ['instance_id', 'terminal_id'])
            instance = instances.get(endpoint['instance_id'])
            if not instance or endpoint['terminal_id'] not in {p['id'] for p in definitions[instance['definition_id']]['terminals']}:
                raise ValueError('Wire references a missing actual source terminal')
            endpoints.append((endpoint['instance_id'], endpoint['terminal_id']))
        pair = tuple(sorted(endpoints))
        if pair[0] == pair[1] or pair in pairs:
            raise ValueError('Self/duplicate schematic connection')
        pairs.add(pair)
        if not isinstance(wire['waypoints'], list) or len(wire['waypoints']) > 128:
            raise ValueError('Wire waypoint budget exceeded')
        render_cost += 5 + 4*len(wire['waypoints'])
        if render_cost > 100000:
            raise ValueError('Schematic rendering budget exceeded')
        for point in wire['waypoints']:
            exact(point, ['x', 'y']); coordinate(point['x']); coordinate(point['y'])
    model = copy.deepcopy(value)
    model['view_box'] = view
    return model


def quarter(x, y, angle):
    return {0: (x, y), 90: (-y, x), 180: (-x, -y), 270: (y, -x)}[angle]


def terminal_world(instance, terminal):
    x, y = quarter(terminal['x'], terminal['y'], instance['rotation_deg'])
    dx, dy = quarter(*{'n': (0, -1), 'e': (1, 0), 's': (0, 1), 'w': (-1, 0)}[terminal['orientation']], instance['rotation_deg'])
    return {'x': instance['x']+x, 'y': instance['y']+y, 'direction': {'dx': dx, 'dy': dy},
            'source_terminal_id': terminal['id'], 'source_name': terminal['name']}


def connection_report(document, bank):
    doc = document_model(document, bank)
    definitions = bank_index(bank)
    instances = {i['id']: i for i in doc['instances']}
    terminals = {}
    for instance in doc['instances']:
        for p in definitions[instance['definition_id']]['terminals']:
            terminals[(instance['id'], p['id'])] = terminal_world(instance, p)
    parents = {key: key for key in terminals}
    def find(key):
        while parents[key] != key:
            parents[key] = parents[parents[key]]
            key = parents[key]
        return key
    rows = []
    used = set()
    for wire in doc['connections']:
        a = (wire['a']['instance_id'], wire['a']['terminal_id'])
        b = (wire['b']['instance_id'], wire['b']['terminal_id'])
        used.update([a, b]); parents[find(b)] = find(a)
        pa, pb = terminals[a], terminals[b]
        middle = wire['waypoints'] or [{'x': pb['x'], 'y': pa['y']}]
        points = [{'x': pa['x'], 'y': pa['y']}, *copy.deepcopy(middle), {'x': pb['x'], 'y': pb['y']}]
        points = [p for i, p in enumerate(points) if not i or p != points[i-1]]
        rows.append({'wire_id': wire['id'], 'a': copy.deepcopy(wire['a']), 'b': copy.deepcopy(wire['b']), 'points': points})
    groups = {}
    for key in sorted(used):
        groups.setdefault(find(key), []).append({'instance_id': key[0], 'terminal_id': key[1]})
    nets = [{'id': 'NET_'+digest(ports)[:24], 'terminals': ports} for ports in groups.values()]
    return {'kind': 'adigun-schematic-connectivity', 'version': 1, 'units': UNITS,
            'document_sha256': digest(doc), 'source_bank_sha256': digest(bank),
            'scope': 'Explicit drawn connections only. Crossing lines are not junctions; no inferred pin names, device behaviour, physical dimensions or SPICE model.',
            'instance_count': len(instances), 'source_terminal_count': len(terminals),
            'connected_terminal_count': len(used), 'unconnected_terminal_count': len(terminals)-len(used),
            'wires': rows, 'nets': sorted(nets, key=lambda n: n['id'])}


def n(value):
    return rfc8785.dumps(value).decode()


def add(parent, tag, attrs=None, value=None):
    node = ET.SubElement(parent, '{'+SVG+'}'+tag, {k: str(v) for k, v in (attrs or {}).items()})
    if value is not None:
        node.text = value
    return node


def paint(primitive):
    style = primitive.get('paint', {})
    attrs = {'stroke': style.get('color', 'black'), 'fill': style.get('filling', 'none'),
             'stroke-width': {'thin': '0.5', 'normal': '1', 'thick': '2'}[style.get('line-weight', 'normal')],
             'stroke-linecap': 'round', 'stroke-linejoin': 'round'}
    if style.get('line-style') == 'dashed':
        attrs['stroke-dasharray'] = '4 3'
    elif style.get('line-style') == 'dotted':
        attrs['stroke-dasharray'] = '1 2'
    return attrs


def draw_definition(parent, definition, label, instance_rotation=0):
    primitives = sorted(definition['primitives'], key=lambda p: (p['type']=='dynamic_text', p.get('z', 0), p['source_index']))
    source_label = any(p['type']=='dynamic_text' and p.get('info_name')=='label' for p in primitives)
    for p in primitives:
        kind = p['type']
        if kind == 'terminal':
            continue
        attrs = paint(p)
        if kind == 'line':
            add(parent, 'line', {**attrs, **{k: n(p[k]) for k in ['x1', 'y1', 'x2', 'y2']}})
        elif kind == 'rect':
            add(parent, 'rect', {**attrs, **{k: n(p[k]) for k in ['x', 'y', 'width', 'height', 'rx', 'ry']}})
        elif kind == 'ellipse':
            add(parent, 'ellipse', {**attrs, 'cx': n(p['x']+p['width']/2), 'cy': n(p['y']+p['height']/2), 'rx': n(p['width']/2), 'ry': n(p['height']/2)})
        elif kind == 'polygon':
            add(parent, 'polygon' if p['closed'] else 'polyline', {**attrs, 'points': ' '.join(n(q['x'])+','+n(q['y']) for q in p['points'])})
        elif kind == 'arc':
            add(parent, 'path', {**attrs, 'd': p.get('svg_path') or svg_arc_path(p)})
        elif kind in {'text', 'dynamic_text'}:
            value = label if label and kind=='dynamic_text' and p.get('info_name')=='label' else p['text']
            text_rotation = p['rotation_deg']-instance_rotation if p.get('keep_visual_rotation') else p['rotation_deg']
            group = add(parent, 'g', {'transform': f'translate({n(p["x"])} {n(p["y"])}) rotate({n(text_rotation)})'})
            size = p['font_points']*4/3
            anchor = {'AlignLeft': 'start', 'AlignHCenter': 'middle', 'AlignRight': 'end'}.get(p.get('horizontal_alignment'), 'start')
            baseline = {'AlignTop': 'text-before-edge', 'AlignVCenter': 'middle', 'AlignBottom': 'text-after-edge'}.get(p.get('vertical_alignment'), 'alphabetic')
            if p.get('frame'):
                # Explicit renderer annotation box; not a mechanical measurement.
                width, height = max(1, len(value))*size*.6, size*1.25
                x = {'start': -2, 'middle': -width/2-2, 'end': -width-2}[anchor]
                y = {'text-before-edge': -2, 'middle': -height/2-2, 'text-after-edge': -height-2}.get(baseline, -height)
                add(group, 'rect', {'x': n(x), 'y': n(y), 'width': n(width+4), 'height': n(height+4), 'rx': '1', 'fill': 'none', 'stroke': 'black', 'stroke-width': '.5', 'data-renderer-text-frame': 'true'})
            add(group, 'text', {'x': '0', 'y': '0', 'fill': p['colour'], 'font-family': 'sans-serif', 'font-size': n(size), 'text-anchor': anchor, 'dominant-baseline': baseline}, value)
    if label and not source_label:
        add(parent, 'text', {'x': n(definition['view_box'][0]), 'y': n(definition['view_box'][1]-8), 'font-family': 'sans-serif', 'font-size': '10', 'fill': 'black', 'data-user-label': 'true'}, label)


def render_svg(document, bank):
    doc = document_model(document, bank); definitions = bank_index(bank)
    root = ET.Element('{'+SVG+'}svg', {'viewBox': ' '.join(n(v) for v in doc['view_box']), 'role': 'img', 'aria-label': 'AdigunPanel Master source-backed schematic'})
    used = {i['definition_id'] for i in doc['instances']}
    payload = {'kind': 'adigun-schematic-svg-metadata', 'version': 1, 'source_definitions_sha256': {key: digest(definitions[key]) for key in sorted(used)}, 'document': doc}
    add(root, 'metadata', {'id': 'adigun-schematic-document'}, rfc8785.dumps(payload).decode())
    attribution = {d['id']: {'source': d['identity_material']['source'], 'information': d['source_information'], 'licence': d['licence'], 'terminals': d['terminals'], 'units': d['units']} for d in definitions.values() if d['id'] in {i['definition_id'] for i in doc['instances']}}
    add(root, 'metadata', {'id': 'adigun-source-attribution'}, json.dumps({'symbols': attribution, 'notice': bank['licence_notice']}, ensure_ascii=False))
    wires = add(root, 'g', {'id': 'schematic-wires'})
    for wire in connection_report(doc, bank)['wires']:
        add(wires, 'polyline', {'data-wire-id': wire['wire_id'], 'points': ' '.join(n(p['x'])+','+n(p['y']) for p in wire['points']), 'fill': 'none', 'stroke': '#173845', 'stroke-width': '1.5'})
    for instance in doc['instances']:
        group = add(root, 'g', {'data-instance-id': instance['id'], 'data-definition-id': instance['definition_id'], 'transform': f'translate({n(instance["x"])} {n(instance["y"])}) rotate({instance["rotation_deg"]})'})
        draw_definition(group, definitions[instance['definition_id']], instance['label'], instance['rotation_deg'])
    result = ET.tostring(root, encoding='unicode')
    if len(result.encode()) > MAX_SVG:
        raise ValueError('Schematic SVG exceeds 16 MiB')
    return result


def import_svg(raw, bank):
    if not isinstance(raw, str) or not 1 <= len(raw.encode()) <= MAX_SVG or '<!' in raw or '<?' in raw:
        raise ValueError('Unsupported schematic SVG input')
    root = ET.fromstring(raw)
    if root.tag != '{'+SVG+'}svg' or len(list(root.iter())) > 200000:
        raise ValueError('Unsupported schematic SVG root/budget')
    if any(n.tag not in {'{'+SVG+'}'+t for t in ['svg', 'metadata', 'g', 'line', 'rect', 'ellipse', 'polygon', 'polyline', 'path', 'text']} for n in root.iter()):
        raise ValueError('Unsupported active/foreign schematic SVG content')
    metadata = [m for m in root.findall('{'+SVG+'}metadata') if m.attrib.get('id')=='adigun-schematic-document']
    if len(metadata) != 1:
        raise ValueError('Editable Adigun schematic metadata required')
    payload = json.loads(metadata[0].text or '')
    exact(payload, ['kind', 'version', 'source_definitions_sha256', 'document'])
    if payload['kind'] != 'adigun-schematic-svg-metadata' or type(payload['version']) is not int or payload['version'] != 1:
        raise ValueError('Unsupported editable schematic SVG metadata')
    doc = document_model(payload['document'], bank)
    definitions = bank_index(bank)
    used = {i['definition_id'] for i in doc['instances']}
    if payload['source_definitions_sha256'] != {key: digest(definitions[key]) for key in sorted(used)}:
        raise ValueError('Used schematic source definitions differ; no silent substitution')
    def graphics(node):
        if node.tag == '{'+SVG+'}metadata':
            return None
        return {'tag': node.tag, 'attributes': dict(node.attrib), 'text': (node.text or '') if node.tag == '{'+SVG+'}text' else '',
                'children': [g for child in node if (g := graphics(child)) is not None]}
    expected = ET.fromstring(render_svg(doc, bank))
    original_credits = [m for m in root.findall('{'+SVG+'}metadata') if m.attrib.get('id')=='adigun-source-attribution']
    expected_credits = next(m for m in expected.findall('{'+SVG+'}metadata') if m.attrib.get('id')=='adigun-source-attribution')
    if len(original_credits) != 1 or json.loads(original_credits[0].text or '') != json.loads(expected_credits.text or ''):
        raise ValueError('Schematic source attribution differs from its referenced definitions')
    if graphics(root) != graphics(expected):
        raise ValueError('SVG drawing differs from its editable document metadata')
    return doc


def validate_bank_against_sources(bank, directory):
    from engines.qet_symbols import compile_local_bank
    bank_index(bank)
    expected = compile_local_bank(directory)
    if digest(bank) != digest(expected):
        raise ValueError('Compiled symbol bank differs from pinned local XML and licence notice')
    return bank
