"""Append only the explicitly pinned, rights/geometry-reviewed mechanical source bodies.

Source-generation capability snapshots stay unchanged. Native browser/export
acceptance is a separate required publication gate; no electrical model inferred.
"""
from __future__ import annotations
import gzip
import hashlib
import io
import json
import math
from pathlib import Path
import re
import shutil
import zipfile
import rfc8785

ROOT = Path(__file__).resolve().parents[1]
COLLECTION = ROOT/'catalogue/industrial-candidates'
REVIEW = COLLECTION/'runtime-review.json'
ALLOWED = {'ccm300':'CCM300-community-mechanical-body',
           'pzem021':'Peacefair-PZEM-021-community-mechanical-body',
           'lrs15024':'Meanwell-LRS15024-community-mechanical-body',
           'green-terminal':'Green-terminal-5p08-3way-community-mechanical-body',
           'led-indicator':'LED5mm-through-hole-community-mechanical-body',
           'pcb-relay':'PCB-relay-SRD-FormC-community-mechanical-body',
           'micro-rocker':'Micro-rocker-community-mechanical-body'}
MAX_SOURCE = 1024*1024
MAX_MESH = 16*1024*1024

def sha(data):
    return hashlib.sha256(data).hexdigest()

def checked(path, expected, limit):
    data = path.read_bytes()
    if len(data)>limit or sha(data)!=expected:
        raise ValueError('Reviewed industrial asset changed: '+path.name)
    return data

def encoded(value):
    return (json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()

def reviewed_models():
    review=json.loads(REVIEW.read_bytes())
    if review.get('format')!='adigun-industrial-geometry-review-v1' or review.get('state')!='source-and-geometry-reviewed':
        raise ValueError('Industrial source/geometry review missing')
    rows=review.get('models')
    if not isinstance(rows,list) or len(rows)!=len(ALLOWED) or {r.get('folder') for r in rows}!=set(ALLOWED):
        raise ValueError('Only the explicitly reviewed industrial bodies are allowed')
    results=[]
    for row in rows:
        slug=row['folder'];folder=COLLECTION/slug;generated=folder/'generated'
        if row.get('source_id')!=ALLOWED[slug] or not re.fullmatch(r'APM_DETAIL_[0-9a-f]{40}',row.get('native_catalog_id','')):
            raise ValueError('Industrial source identity not approved')
        candidate=json.loads(checked(generated/'candidate.json',row['candidate_sha256'],256*1024))
        identity=row['native_catalog_id']
        if candidate['native_catalog_id']!=identity or candidate['source_id']!=row['source_id'] or candidate['license']!='GPL-3.0-or-later' or not candidate['brep_valid']:
            raise ValueError('Industrial candidate differs from review')
        native_bytes=checked(generated/(identity+'.mwc'),row['native_sha256'],1024*1024)
        packed=checked(generated/(identity+'.mesh.json.gz'),row['packed_mesh_sha256'],2*1024*1024)
        with gzip.GzipFile(fileobj=io.BytesIO(packed)) as stream:
            mesh_bytes=stream.read(MAX_MESH+1)
        if len(mesh_bytes)>MAX_MESH or sha(mesh_bytes)!=row['mesh_sha256']:
            raise ValueError('Industrial mesh exceeds reviewed bytes/budget')
        native,mesh=json.loads(native_bytes),json.loads(mesh_bytes)
        material=candidate['identity_material'];provenance=candidate['provenance']
        if identity!='APM_DETAIL_'+sha(rfc8785.dumps(material))[:40] or material['source']!=provenance or native['adigun_detailed_source']!=provenance or mesh['provenance']!=provenance or native['id']!=identity or mesh['native_catalog_id']!=identity:
            raise ValueError('Industrial intrinsic source/native/mesh mismatch')
        if not all(math.isclose(actual,wanted,rel_tol=0,abs_tol=1e-5) for actual,wanted in zip([native['width'],native['height']],candidate['body_bounds_native_mm'][:2])):
            raise ValueError('Native dimensions differ from reviewed body')
        caps=candidate['capabilities']
        if caps.get('community_detailed_geometry') is not True or any(caps.get(k) is not False for k in ['manufacturer_exact_geometry','verified_cutouts','verified_terminal_locations','electrical_execution']):
            raise ValueError('Unsupported industrial capability claim')
        if not (20<=len(native['skin']['points'])<=10000 and 20<=len(native['skin']['LOD'][0]['lines'])<=20000 and len(mesh['vertices'])<=100000 and len(mesh['triangles'])<=200000):
            raise ValueError('Industrial geometry exceeds native/render budget')
        source=provenance['corresponding_source_bundle'];filename=source['file']
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,90}[.]zip',filename) or source['license']!='GPL-3.0-or-later' or source['requires_project_export_companion'] is not True or source['sha256']!=row['source_bundle_sha256']:
            raise ValueError('Industrial corresponding source contract missing')
        bundle=checked(generated/filename,row['source_bundle_sha256'],MAX_SOURCE)
        notice=checked(folder/'NOTICE.md',row['notice_sha256'],8192)
        checked(folder/'source-manifest.json',row['source_manifest_sha256'],64*1024)
        copying=(generated/'COPYING').read_bytes()
        if len(copying)>64*1024 or b'GNU GENERAL PUBLIC LICENSE' not in copying:
            raise ValueError('Full GPL licence missing')
        # Inspect only pinned repository bytes. No filesystem extraction/code execution.
        with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
            names=archive.namelist()
            if archive.testzip() is not None or len(names)!=len(set(names)) or len(names)>128 or any(n.startswith('/') or '..' in n.split('/') for n in names):
                raise ValueError('Industrial source archive malformed')
            prefix='catalogue/industrial-candidates/'+slug+'/'
            if archive.read(prefix+'NOTICE.md')!=notice or archive.read(prefix+('COPYING' if slug in ('lrs15024','green-terminal','led-indicator','pcb-relay','micro-rocker') else 'upstream/COPYING'))!=copying or archive.read('scripts/compile_detailed_models.py')!=(ROOT/'scripts/compile_detailed_models.py').read_bytes() or archive.read('scripts/LICENSE.Apache-2.0.txt')!=(ROOT/'scripts/LICENSE.Apache-2.0.txt').read_bytes():
                raise ValueError('Corresponding source/support notices differ')
        results.append(dict(row=row,candidate=candidate,native=native,native_bytes=native_bytes,mesh_bytes=mesh_bytes,bundle=bundle,notice=notice,copying=copying))
    return results

def stage_industrial_models(web_output: Path, preload_output: Path):
    web_output,preload_output=Path(web_output),Path(preload_output)
    report=json.loads((web_output/'detailed-models.json').read_bytes())
    index=json.loads((preload_output/'native-index.json').read_bytes())
    if report.get('format')!='adigun-detailed-catalogue-v1' or report.get('units')!='mm' or index.get('format')!='adigun-detailed-native-index-v1':
        raise ValueError('Stage the existing detailed bank first')
    reviewed=reviewed_models();source_dir=web_output/'model-sources';native_sources=preload_output/'model-sources'
    ids={p['native_catalog_id'] for p in report['parts']}
    if any(d['row']['native_catalog_id'] in ids for d in reviewed):raise ValueError('Duplicate industrial catalogue identity')
    if source_dir.is_symlink():raise ValueError('Industrial output must not be a symlink')
    if native_sources.is_symlink():raise ValueError('Industrial source preload must not be a symlink')
    if source_dir.exists():shutil.rmtree(source_dir)
    if native_sources.exists():shutil.rmtree(native_sources)
    source_dir.mkdir()
    native_sources.mkdir()
    model_rows=[];licence=None
    for data in reviewed:
        row,c,n=data['row'],data['candidate'],data['native'];identity=row['native_catalog_id']
        if identity in ids:raise ValueError('Duplicate industrial catalogue identity')
        ids.add(identity);source=c['provenance']['corresponding_source_bundle']
        if licence is not None and licence!=data['copying']:raise ValueError('Industrial GPL text differs')
        licence=data['copying'];notice_name=row['folder']+'-NOTICE.txt'
        (preload_output/(identity+'.mwc')).write_bytes(data['native_bytes'])
        (web_output/(identity+'.mesh.json')).write_bytes(data['mesh_bytes'])
        (source_dir/source['file']).write_bytes(data['bundle'])
        (native_sources/source['file']).write_bytes(data['bundle'])
        (source_dir/notice_name).write_bytes(data['notice'])
        descriptor={'catalog_id':identity,'native_sha256':row['native_sha256'],'source_identity':c['identity_material'],'license':'GPL-3.0-or-later','notice_sha256':row['notice_sha256'],'bundle_sha256':row['source_bundle_sha256']}
        model_rows.append({'descriptor':descriptor,'mesh_sha256':row['mesh_sha256'],'source_file':source['file'],'source_bytes':len(data['bundle']),'notice_file':notice_name,'notice_text':data['notice'].decode('utf-8')})
        report['parts'].append({'source_id':row['source_id'],'label':row['label'],'category':row['category'],'runtime_distribution':'allowed','native_catalog_id':identity,'native_file':identity+'.mwc','native_sha256':row['native_sha256'],'mesh_file':identity+'.mesh.json','mesh_sha256':row['mesh_sha256'],'native_width_mm':n['width'],'native_height_mm':n['height'],'source_depth_mm':c['body_bounds_native_mm'][2],'identity_material':c['identity_material'],'provenance':c['provenance'],'capabilities':c['capabilities'],'limitations':c['limitations'],'source_contract':{'file':source['file'],'byte_length':len(data['bundle']),'sha256':row['source_bundle_sha256'],'notice_file':notice_name,'notice_sha256':row['notice_sha256']}})
        index['parts'].append({'id':identity,'file':identity+'.mwc','label':row['label'],'width':n['width'],'height':n['height'],'source_sha256':c['provenance']['source_sha256']})
    (source_dir/'GPL-3.0-or-later.txt').write_bytes(licence)
    bank={'format':'adigun-approved-model-source-bank-v1','version':1,'license':{'id':'GPL-3.0-or-later','sha256':sha(licence),'text':licence.decode('utf-8')},'models':model_rows}
    (preload_output/'model-source-bank.json').write_bytes(encoded(bank))
    (web_output/'model-source-bank.json').write_bytes(encoded(bank))
    (web_output/'detailed-models.json').write_bytes(encoded(report))
    (preload_output/'native-index.json').write_bytes(encoded(index))
    return bank
