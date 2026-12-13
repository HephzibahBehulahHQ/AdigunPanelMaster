"""Original native front-envelope definitions derived from explicit source bounds.

This does not create manufacturer CAD, cutouts, latch datums or electrical models.
"""
import hashlib
import json
import rfc8785
from schemas.catalogue import SourceTerminal

MODEL = 'dimensioned-front-envelope-v1'


def sha(value):
    return hashlib.sha256(rfc8785.dumps(value)).hexdigest()


def compile_terminal_catalogue(rows: list[dict], source: dict) -> dict[str, bytes]:
    if not isinstance(rows, list) or not 1 <= len(rows) <= 4096:
        raise ValueError('Catalogue must contain 1–4096 source records')
    required = {'repository', 'commit', 'path', 'blob_sha1', 'file_sha256'}
    if not isinstance(source, dict) or set(source) != required:
        raise ValueError('Exact source context is required')
    if any(not isinstance(v, str) or not v for v in source.values()):
        raise ValueError('Invalid source context')
    import re
    if not re.fullmatch('[0-9a-f]{40}', source['commit']) or not re.fullmatch('[0-9a-f]{40}', source['blob_sha1']) or not re.fullmatch('[0-9a-f]{64}', source['file_sha256']):
        raise ValueError('Source context requires exact fingerprints')
    parts = [SourceTerminal.model_validate(row) for row in rows]
    if len({part.orderCode for part in parts}) != len(parts):
        raise ValueError('Duplicate manufacturer/order-code identity')
    files, entries = {}, []
    for part in sorted(parts, key=lambda p: p.orderCode):
        record = part.model_dump(mode='json', exclude_none=True)
        metadata = {'format': 'adigun-native-envelope-source-v1', 'manufacturer': 'WAGO',
                    'order_code': part.orderCode, 'geometry_model': MODEL,
                    'source_record': record, 'source_context': source}
        # Version the native definition by all facts/source context; old saved
        # components cannot silently resolve to a newly revised library model.
        identity = 'APM_WAGO_' + sha(metadata)[:40]
        w, h = part.widthMm, part.heightMm
        body = {'version': 0, 'type': 0, 'id': identity, 'width': w, 'height': h,
                'skin': {'points': [{'x': -w/2, 'y': -h/2}, {'x': w/2, 'y': -h/2},
                                    {'x': w/2, 'y': h/2}, {'x': -w/2, 'y': h/2}],
                         'LOD': [{'zoom': 0, 'lines': [{'A': i, 'B': (i+1) % 4} for i in range(4)]}]},
                'adigun_catalogue': metadata}
        filename = identity + '.mwc'
        if filename in files:
            raise ValueError('Native profile identity collision')
        files[filename] = (json.dumps(body, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode()
        entries.append({'native_catalog_id': identity, 'manufacturer': 'WAGO', 'order_code': part.orderCode,
                        'width_mm': w, 'height_mm': h, 'source_depth_mm': part.depthMm,
                        'mounting': part.mounting, 'topology': part.topology, 'source_record': record,
                        'file': filename, 'sha256': hashlib.sha256(files[filename]).hexdigest()})
    manifest = {'format': 'adigun-native-catalogue-v1', 'units': 'mm', 'geometry_model': MODEL,
                'source_context': source, 'parts': entries,
                'not_evaluated': ['manufacturer CAD detail', 'mounting anchor position', 'cutouts',
                                  'physical terminal positions', 'electrical execution', 'hardware suitability']}
    files['catalogue.json'] = (json.dumps(manifest, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode()
    index = {'format': 'adigun-native-catalogue-index-v1', 'geometry_model': MODEL,
             'parts': [{'id': p['native_catalog_id'], 'file': p['file'],
                        'label': 'WAGO '+p['order_code'], 'width': p['width_mm'], 'height': p['height_mm']}
                       for p in entries]}
    files['native-index.json'] = (json.dumps(index, ensure_ascii=False, indent=2, allow_nan=False)+'\n').encode()
    return files
