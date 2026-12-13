"""Explicit GPL industrial candidate policy, separate from CC-BY runtime guards.

Frozen geometry/source identities are never promoted by a licence string alone.
Production admission stays false until every actual native/source/3D gate has a
reviewed receipt for the exact profile, mesh and corresponding-source bytes.
"""
from pathlib import Path
import gzip,hashlib,json,math,re,zipfile,io
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'catalogue/industrial-candidates'
GATES=frozenset({'source_geometry_and_corresponding_source','native_placement_and_properties','source_companion_zip_fresh_reopen','same_uuid_live_3d_geometry','chromium_and_webkit_native_errors'})
ID=re.compile(r'APM_DETAIL_[0-9a-f]{40}')
PINNED_POLICY_SHA256='2f5f2e710ca81f17fe5e01b381b59bbd1ba08bf3179afe803eb61067a3d5af82'
# Adopt exact real gate receipts in code only after independent review.
# A forged metadata status/boolean cannot enable production admission.
APPROVED_RUNTIME_RECEIPTS={}
def sha(raw):return hashlib.sha256(raw).hexdigest()
def pinned_models():
    raw=(BASE/'industrial-source-pins.json').read_bytes()
    if sha(raw)!=PINNED_POLICY_SHA256:raise ValueError('Unadopted industrial pin policy')
    pins=json.loads(raw)
    if pins['format']!='adigun-pinned-industrial-sources-v1' or pins['source_checkpoint']!='9cfc015e478291670e3a52be13c10496929b76b1' or len(pins['models'])!=3:raise ValueError('Unsupported industrial source policy')
    if len({p['catalog_id'] for p in pins['models']})!=3:raise ValueError('Duplicate industrial identities')
    return pins['models']
def reviewed_assessment(pin):
    report=json.loads((BASE/'runtime-assessment.json').read_text())
    if report['format']!='adigun-industrial-runtime-assessment-v1' or len(report['models'])!=3 or {r.get('catalog_id') for r in report['models']}!={p['catalog_id'] for p in pinned_models()}:raise ValueError('Unsupported industrial assessment')
    rows=[r for r in report['models'] if r['catalog_id']==pin['catalog_id']]
    if len(rows)!=1:raise ValueError('Missing or duplicate industrial runtime assessment')
    row=rows[0]
    if set(row)!={'catalog_id','native_sha256','mesh_sha256','bundle_sha256','runtime_admitted','gates'} or type(row['runtime_admitted']) is not bool:raise ValueError('Invalid industrial assessment fields')
    if any(row[k]!=pin[k] for k in ['catalog_id','native_sha256','mesh_sha256','bundle_sha256']) or set(row['gates'])!=GATES:raise ValueError('Stale industrial runtime assessment')
    if row['runtime_admitted']:
        receipt_hash=sha(json.dumps(row,sort_keys=True,separators=(',',':')).encode())
        if APPROVED_RUNTIME_RECEIPTS.get(pin['catalog_id'])!=receipt_hash:raise ValueError('Industrial runtime gate receipts have not been adopted')
        for gate in row['gates'].values():
            if gate.get('status')!='passed' or not isinstance(gate.get('github_run_id'),int) or not re.fullmatch(r'[0-9a-f]{40}',gate.get('source_commit','')):raise ValueError('Industrial runtime admission lacks actual gate receipts')
    return row

def checked_candidate(pin):
    identity=pin['catalog_id']
    if not ID.fullmatch(identity) or pin['license']!='GPL-3.0-or-later' or pin['candidate'] not in {'ccm300','pzem021','lrs15024'}:raise ValueError('Unreviewed industrial source')
    folder=BASE/pin['candidate'];generated=folder/'generated'
    receipt_raw=(generated/'candidate.json').read_bytes();native=(generated/(identity+'.mwc')).read_bytes();packed=(generated/(identity+'.mesh.json.gz')).read_bytes();notice=(folder/'NOTICE.md').read_bytes();bundle=(generated/pin['bundle_file']).read_bytes()
    for raw,key in [(receipt_raw,'receipt_sha256'),(native,'native_sha256'),(packed,'mesh_source_sha256'),(notice,'notice_sha256'),(bundle,'bundle_sha256')]:
        if sha(raw)!=pin[key]:raise ValueError('Pinned industrial asset changed: '+key)
    mesh_raw=gzip.decompress(packed)
    if len(mesh_raw)>16*1024*1024 or sha(mesh_raw)!=pin['mesh_sha256']:raise ValueError('Industrial mesh exceeds identity/budget')
    receipt=json.loads(receipt_raw);profile=json.loads(native);mesh=json.loads(mesh_raw)
    source=receipt['provenance'];required=source['corresponding_source_bundle']
    if receipt['runtime_admitted'] is not False or receipt['native_catalog_id']!=identity or profile['id']!=identity or mesh['native_catalog_id']!=identity or source['license']!=pin['license'] or source['source_sha256']!=pin['source_sha256'] or required!={'copying_file':'COPYING','file':pin['bundle_file'],'license':pin['license'],'requires_project_export_companion':True,'sha256':pin['bundle_sha256']} or profile['adigun_detailed_source']!=source or mesh['provenance']!=source:raise ValueError('Industrial source obligation/geometry identity mismatch')
    if set(profile)!={'version','type','id','width','height','skin','adigun_detailed_source'} or profile['version']!=0 or profile['type']!=0 or profile['width']!=pin['native_width_mm'] or profile['height']!=pin['native_height_mm']:raise ValueError('Industrial native profile contract changed')
    points=profile['skin']['points'];lods=profile['skin']['LOD']
    finite=lambda value:isinstance(value,(int,float)) and not isinstance(value,bool) and math.isfinite(value)
    if not 20<=len(points)<=10000 or len(lods)!=1 or lods[0]['zoom']!=0 or not 20<=len(lods[0]['lines'])<=20000:raise ValueError('Industrial native point/line budget')
    for p in points:
        if set(p)!={'x','y'} or not all(finite(p[k]) for k in ['x','y']) or abs(p['x'])>profile['width']/2+.001 or abs(p['y'])>profile['height']/2+.001:raise ValueError('Invalid industrial native point')
    for line in lods[0]['lines']:
        if set(line)!={'A','B'} or not all(type(line[k]) is int and 0<=line[k]<len(points) for k in ['A','B']) or line['A']==line['B']:raise ValueError('Invalid industrial native line')
    if mesh['format']!='adigun-source-triangle-mesh-v1' or mesh['units']!='mm' or len(mesh['vertices'])!=pin['mesh_vertices'] or len(mesh['triangles'])!=pin['mesh_triangles'] or len(mesh['vertices'])>100000 or len(mesh['triangles'])>200000:raise ValueError('Industrial actual triangle contract/budget')
    if any(len(v)!=3 or not all(finite(x) and abs(x)<=100000 for x in v) for v in mesh['vertices']) or any(len(t)!=3 or not all(type(i) is int and 0<=i<len(mesh['vertices']) for i in t) for t in mesh['triangles']):raise ValueError('Invalid industrial triangle geometry')
    if not source['capabilities']['community_detailed_geometry'] or any(source['capabilities'][k] is not False for k in ['manufacturer_exact_geometry','verified_cutouts','verified_terminal_locations','electrical_execution','runtime_admitted']):raise ValueError('Industrial capability claim changed')
    with zipfile.ZipFile(io.BytesIO(bundle)) as z:
        if z.testzip() or any(name.startswith('/') or '..' in name.split('/') for name in z.namelist()):raise ValueError('Invalid industrial corresponding source ZIP')
        prefix='catalogue/industrial-candidates/'+pin['candidate']+'/'
        if b'GNU GENERAL PUBLIC LICENSE' not in z.read(prefix+'upstream/COPYING') or b'Apache License' not in z.read('scripts/LICENSE.Apache-2.0.txt') or z.read(prefix+'NOTICE.md')!=notice:raise ValueError('Industrial corresponding source licence/notice missing')
    return {'pin':pin,'receipt':receipt,'native':native,'mesh':mesh_raw,'packed_mesh':packed,'notice':notice,'bundle':bundle,'assessment':reviewed_assessment(pin)}
