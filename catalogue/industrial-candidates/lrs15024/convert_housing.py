# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 HB Elektroniker
# Original product support code: see LICENSE.Apache-2.0.txt.
# Derived local copy of the repository source-model converter; no shared bank
# policy or existing converter/mesh budget is weakened by this candidate.
from pathlib import Path
import tempfile,json,hashlib,math
from scripts.compile_detailed_models import front_edges,encoded,VERSIONS
def convert(part, manifest, raw, deflection_mm=0.1):
    import cadquery as cq
    with tempfile.TemporaryDirectory(prefix='adigun-step-') as directory:
        source = Path(directory) / 'source.step'
        source.write_bytes(raw)
        shape = cq.importers.importStep(str(source)).val()
    if not shape.isValid() or len(shape.Solids()) != part['reviewed_solids']:
        raise ValueError('Unexpected or invalid source solids')
    bb = shape.BoundingBox()
    sizes = [bb.xlen, bb.ylen, bb.zlen]
    if any(not math.isfinite(v) or v <= 0 or abs(v - wanted) > 1e-4 for v, wanted in zip(sizes, part['reviewed_model_bounds_mm'])):
        raise ValueError('Reviewed model bounds changed')
    metadata = {'source_repository': manifest['upstream_repository'], 'source_commit': manifest['upstream_commit'],
                'source_path': part['upstream_path'], 'source_sha256': part['source_sha256'],
                'source_history_author': part['source_history_author'], 'license': part['license'],
                'modification': 'Offline +Z hidden-line front projection and surface tessellation; centred native 2D origin.',
                'limitations': part['limitations'], 'capabilities': part['capabilities']}
    segments = front_edges(shape, deflection_mm)
    flat = sorted(set(point for line in segments for point in line))
    x0, x1 = min(p[0] for p in flat), max(p[0] for p in flat)
    y0, y1 = min(p[1] for p in flat), max(p[1] for p in flat)
    # Preserve full BRep physical bounds; curved-edge polylines may stop within
    # the declared chord tolerance of extrema. Do not shrink the real part.
    cx, cy = (bb.xmin+bb.xmax)/2, (bb.ymin+bb.ymax)/2
    translation = [-cx, -cy, -bb.zmin]
    metadata['source_to_native_translation_mm'] = translation
    metadata['native_frame'] = 'Native front centred in X/Y; mesh back bounding plane Z=0, not a verified mounting datum.'
    metadata['measured_source_bounds_mm'] = {'min': [bb.xmin, bb.ymin, bb.zmin], 'max': [bb.xmax, bb.ymax, bb.zmax]}
    metadata['projection_direction'] = [0, 0, 1]
    import rfc8785
    identity = 'APM_DETAIL_' + hashlib.sha256(rfc8785.dumps({'source': metadata, 'deflection_mm': deflection_mm, 'converter': VERSIONS})).hexdigest()[:40]
    index = {p: i for i, p in enumerate(flat)}
    native = {'version': 0, 'type': 0, 'id': identity, 'width': round(bb.xlen, 7), 'height': round(bb.ylen, 7),
              'skin': {'points': [{'x': round(x-cx, 7), 'y': round(y-cy, 7)} for x, y in flat],
                       'LOD': [{'zoom': 0, 'lines': [{'A': index[a], 'B': index[b]} for a, b in segments]}]},
              'adigun_detailed_source': metadata}
    vertices, triangles = shape.tessellate(deflection_mm, angularTolerance=0.2)
    verts = [[round(p.x+translation[0], 7), round(p.y+translation[1], 7), round(p.z+translation[2], 7)] for p in vertices]
    tris = [list(t) for t in triangles]
    # The original converter already rounds mesh coordinates to 1e-7 mm.
    # Weld only identical resulting coordinates, without reducing triangles,
    # changing the mesh budget, chord tolerance or any BRep feature.
    remap=[];unique=[];lookup={}
    for vertex in verts:
        key=tuple(vertex)
        if key not in lookup:lookup[key]=len(unique);unique.append(vertex)
        remap.append(lookup[key])
    tris=[[remap[i] for i in triangle] for triangle in tris]
    verts=unique
    if any(len(set(t))!=3 for t in tris):raise ValueError('Coordinate welding collapsed a triangle')
    if not verts or not tris or len(verts)>100000 or len(tris)>200000:
        raise ValueError('Unexpected mesh size: '+str(len(verts))+' vertices / '+str(len(tris))+' triangles')
    if any(not 0 <= i < len(verts) for triangle in tris for i in triangle):
        raise ValueError('Invalid mesh index')
    mesh = {'format': 'adigun-source-triangle-mesh-v1', 'units': 'mm', 'native_catalog_id': identity,
            'source_id': part['id'], 'coordinates': metadata['native_frame'],
            'bounds_mm': {'min': [bb.xmin+translation[0], bb.ymin+translation[1], 0], 'max': [bb.xmax+translation[0], bb.ymax+translation[1], bb.zlen]},
            'linear_deflection_mm': deflection_mm, 'angular_deflection_rad': 0.2,
            'vertices': verts, 'triangles': tris, 'provenance': metadata}
    return identity, encoded(native), encoded(mesh)

