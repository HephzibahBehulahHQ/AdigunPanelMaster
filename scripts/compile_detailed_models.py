# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 HB Elektroniker
# See LICENSE.Apache-2.0.txt for this original product support code.
"""Offline exact-STEP conversion; product runtime needs no CAD SDK or network.

Source assets are CC-BY-3.0. Generated meshes/projections retain attribution and
explicit source-model approximations; they do not establish terminal/cutout fit.
"""
from __future__ import annotations
import argparse
import gzip
import hashlib
import importlib.metadata
import io
import json
import math
from pathlib import Path
import tempfile

if __package__:
    from .detailed_model_policy import runtime_allowed
else:
    from detailed_model_policy import runtime_allowed

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'catalogue/detailed-models/manifest.json'
VERSIONS = {'cadquery': '2.7.0', 'cadquery-ocp': '7.8.1.1.post1', 'rfc8785':'0.1.4'}


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False) + '\n').encode()


def compressed(raw):
    stream = io.BytesIO()
    with gzip.GzipFile(filename='', mode='wb', fileobj=stream, mtime=0) as writer:
        writer.write(raw)
    return stream.getvalue()


def source_bytes(manifest_path, part):
    path = manifest_path.parent / 'sources/freecad' / part['file']
    if path.parent != manifest_path.parent / 'sources/freecad' or not part['file'].endswith('.step.gz'):
        raise ValueError('Unsafe source path')
    with gzip.open(path, 'rb') as stream:
        raw = stream.read(20 * 1024 * 1024 + 1)
    if len(raw) != part['source_bytes'] or len(raw) > 20 * 1024 * 1024:
        raise ValueError('Source length mismatch')
    blob = hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest()
    if blob != part['upstream_blob_sha1'] or hashlib.sha256(raw).hexdigest() != part['source_sha256']:
        raise ValueError('Source fingerprint mismatch')
    return raw


def front_edges(shape, deflection_mm):
    import cadquery as cq
    from OCP.HLRBRep import HLRBRep_Algo, HLRBRep_HLRToShape
    from OCP.HLRAlgo import HLRAlgo_Projector
    from OCP.gp import gp_Ax2, gp_Pnt, gp_Dir
    from OCP.BRepLib import BRepLib
    algo = HLRBRep_Algo()
    algo.Add(shape.wrapped)
    # Orthographic +Z front projection; fixed X basis prevents guessed rotation.
    algo.Projector(HLRAlgo_Projector(gp_Ax2(gp_Pnt(), gp_Dir(0, 0, 1), gp_Dir(1, 0, 0))))
    algo.Update()
    algo.Hide()
    converted = HLRBRep_HLRToShape(algo)
    segments = set()
    for component in [converted.VCompound(), converted.Rg1LineVCompound(), converted.OutLineVCompound()]:
        if component.IsNull():
            continue
        BRepLib.BuildCurves3d_s(component, 1e-6)
        for edge in cq.Shape(component).Edges():
            points, _ = edge.sample(float(deflection_mm))
            if edge.IsClosed() and points:
                points.append(points[0])
            for first, last in zip(points, points[1:]):
                a = tuple(round(v, 7) for v in (first.x, first.y))
                b = tuple(round(v, 7) for v in (last.x, last.y))
                if a != b:
                    segments.add(tuple(sorted((a, b))))
    if not segments:
        raise ValueError('Source has no visible projected edges')
    return sorted(segments)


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
    vertices, triangles = shape.tessellate(deflection_mm, angularTolerance=0.1)
    verts = [[round(p.x+translation[0], 7), round(p.y+translation[1], 7), round(p.z+translation[2], 7)] for p in vertices]
    tris = [list(t) for t in triangles]
    if not verts or not tris or len(verts)>100000 or len(tris)>200000:
        raise ValueError('Unexpected mesh size')
    if any(not 0 <= i < len(verts) for triangle in tris for i in triangle):
        raise ValueError('Invalid mesh index')
    mesh = {'format': 'adigun-source-triangle-mesh-v1', 'units': 'mm', 'native_catalog_id': identity,
            'source_id': part['id'], 'coordinates': metadata['native_frame'],
            'bounds_mm': {'min': [bb.xmin+translation[0], bb.ymin+translation[1], 0], 'max': [bb.xmax+translation[0], bb.ymax+translation[1], bb.zlen]},
            'linear_deflection_mm': deflection_mm, 'angular_deflection_rad': 0.1,
            'vertices': verts, 'triangles': tris, 'provenance': metadata}
    return identity, encoded(native), encoded(mesh)


def compile_models(output, manifest_path=MANIFEST, only=None):
    for name, wanted in VERSIONS.items():
        if importlib.metadata.version(name) != wanted:
            raise ValueError('Converter SDK version mismatch: ' + name)
    manifest_path = Path(manifest_path)
    manifest = json.loads(manifest_path.read_text())
    if manifest['format'] != 'adigun-detailed-source-models-v1':
        raise ValueError('Unsupported source manifest')
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    results = []
    for part in manifest['parts']:
        if not runtime_allowed(part):
            if only and part['id'] in only:
                raise ValueError('Quarantined or unreviewed runtime source: '+part['id'])
            continue
        if only and part['id'] not in only:
            continue
        identity, native, mesh = convert(part, manifest, source_bytes(manifest_path, part))
        native_name, mesh_name = identity + '.mwc', identity + '.mesh.json.gz'
        (output/native_name).write_bytes(native)
        packed_mesh = compressed(mesh)
        (output/mesh_name).write_bytes(packed_mesh)
        n, m = json.loads(native), json.loads(mesh)
        results.append({'source_id': part['id'], 'category': part['category'], 'runtime_distribution':part['runtime_distribution'], 'native_catalog_id': identity,
                        'native_file': native_name, 'native_sha256': hashlib.sha256(native).hexdigest(),
                        'mesh_file': identity+'.mesh.json', 'mesh_source_file': mesh_name, 'mesh_sha256': hashlib.sha256(mesh).hexdigest(),
                        'mesh_source_sha256': hashlib.sha256(packed_mesh).hexdigest(),
                        'source_depth_mm': part['reviewed_model_bounds_mm'][2], 'provenance': n['adigun_detailed_source'],
                        'identity_material': {'source':n['adigun_detailed_source'],'deflection_mm':0.1,'converter':VERSIONS},
                        'native_width_mm': n['width'], 'native_height_mm': n['height'],
                        'native_points': len(n['skin']['points']), 'native_lines': len(n['skin']['LOD'][0]['lines']),
                        'mesh_vertices': len(m['vertices']), 'mesh_triangles': len(m['triangles']),
                        'capabilities': part['capabilities'], 'limitations': part['limitations']})
    report = {'format': 'adigun-detailed-conversion-report-v1', 'sdk': VERSIONS, 'units': 'mm',
              'scope': 'Actual detailed source BRep conversion, not native runtime placement or hardware/electrical verification.', 'parts': results}
    (output/'conversion-report.json').write_bytes(encoded(report))
    (output/'detailed-models.json').write_bytes(encoded({'format':'adigun-detailed-catalogue-v1','units':'mm','parts':results}))
    (output/'native-index.json').write_bytes(encoded({'format':'adigun-detailed-native-index-v1','parts':[{'id':p['native_catalog_id'],'file':p['native_file'],'label':p['source_id'],'width':p['native_width_mm'],'height':p['native_height_mm'],'source_sha256':p['provenance']['source_sha256']} for p in results]}))
    (output/'source-manifest.json').write_bytes(encoded(manifest))
    (output/'CC-BY-3.0.txt').write_bytes((manifest_path.parent/manifest['asset_license_file']).read_bytes())
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT/'.work/detailed-models')
    parser.add_argument('--only', action='append')
    args = parser.parse_args()
    result = compile_models(args.output, only=args.only)
    print(json.dumps(result, indent=2))
