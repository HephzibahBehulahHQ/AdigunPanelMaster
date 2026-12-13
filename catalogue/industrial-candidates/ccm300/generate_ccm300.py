# SPDX-License-Identifier: GPL-3.0-or-later
# Original model/data copyright Chris Palmer 2018, NopSCADlib.
# Modified standalone BRep model compiler copyright HB Elektroniker 2026.
# This model/source collection has its own GPL licence; unrelated product code
# and the Apache-2.0 native foundation are not relicensed by this file.
"""Reproduce the published CCM300 mechanical body; do not invent terminals."""
from __future__ import annotations
import argparse
import hashlib
import importlib.metadata
import json
from pathlib import Path
import re
import sys
import tempfile
import io
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT))
from scripts.compile_detailed_models import convert, compressed, encoded, VERSIONS


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def checked_inputs():
    manifest = json.loads((HERE/'source-manifest.json').read_text())
    for row in manifest['files']:
        path = HERE/row['local_file']
        if path.parent != HERE/'upstream':
            raise ValueError('Unsafe upstream source path')
        raw = path.read_bytes()
        if digest(raw) != row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest() != row['git_blob_sha1']:
            raise ValueError('Upstream source changed')
    parameters = json.loads((HERE/'parameters.json').read_text())
    data = (HERE/'upstream/vitamins__transformers.scad').read_text()
    array = re.search(r'CCM300\s*=\s*\[(.*?)\];',data,re.S)
    if not array:
        raise ValueError('Missing source model')
    columns = [x.strip() for x in array.group(1).split(',')]
    fields = {2:'core_width_mm',3:'bobbin_depth_mm',4:'nominal_total_height_mm',5:'mounting_x_pitch_mm',6:'mounting_y_pitch_mm',8:'foot_thickness_mm',9:'foot_width_mm',10:'foot_depth_mm',11:'lamination_depth_mm',12:'lamination_height_mm',13:'bobbin_offset_mm',14:'bobbin_width_mm',15:'bobbin_height_mm',16:'bobbin_xy_corner_radius_mm'}
    for index,key in fields.items():
        if parameters[key] != float(columns[index]):
            raise ValueError('Parameter differs from published model: '+key)
    screws = (HERE/'upstream/vitamins__screws.scad').read_text()
    clearance = re.search(r'M5_clearance_radius\s*=\s*([0-9.]+)\s*/\s*2',screws)
    if not clearance or parameters['mounting_clearance_diameter_mm'] != float(clearance.group(1)) or columns[7] != parameters['mounting_screw']:
        raise ValueError('Mounting clearance differs from source')
    module=(HERE/'upstream/vitamins__transformer.scad').read_text()
    if 'rounded_square([tx_foot_width(type), tx_foot_depth(type)], r = 2)' not in module or parameters['foot_corner_radius_mm'] != 2:
        raise ValueError('Foot corner radius source changed')
    if parameters['nominal_terminal_keepout_height_mm'] != parameters['nominal_total_height_mm']-parameters['lamination_height_mm']:
        raise ValueError('Terminal keepout differs from source')
    return manifest,parameters


def build_body(p):
    import cadquery as cq
    holes=[(x*p['mounting_x_pitch_mm']/2,y*p['mounting_y_pitch_mm']/2) for x in [-1,1] for y in [-1,1]]
    foot=cq.Workplane('XY').box(p['foot_width_mm'],p['foot_depth_mm'],p['foot_thickness_mm'],centered=(True,True,False)).edges('|Z').fillet(p['foot_corner_radius_mm']).faces('>Z').workplane().pushPoints(holes).hole(p['mounting_clearance_diameter_mm']).val()
    core=cq.Workplane('XY').box(p['core_width_mm'],p['lamination_depth_mm'],p['lamination_height_mm'],centered=(True,True,False)).val()
    coil=cq.Workplane('XY').box(p['bobbin_width_mm'],p['bobbin_depth_mm'],p['bobbin_height_mm']).edges('|Z').fillet(p['bobbin_xy_corner_radius_mm']).translate((0,0,p['lamination_height_mm']/2+p['bobbin_offset_mm']/2)).val()
    # OpenSCAD export unions the visual solids; no speculative internal magnetic
    # structure is constructed. Terminal background keepout is never a solid.
    body=foot.fuse(core).fuse(coil).clean()
    if not body.isValid() or len(body.Solids())!=1:
        raise ValueError('Invalid generated mechanical body')
    return body.rotate((0,0,0),(1,0,0),p['native_axis_rotation_x_deg']),holes


def stable_step(shape):
    with tempfile.TemporaryDirectory(prefix='adigun-transformer-') as tmp:
        path=Path(tmp)/'CCM300-mechanical-body.step'
        shape.exportStep(str(path),write_pcurves=False)
        text=path.read_text()
    replacement="FILE_NAME('Adigun CCM300 community mechanical body','2000-01-01T00:00:00',('Chris Palmer; HB Elektroniker'),('NopSCADlib derivative'),'Open CASCADE STEP processor 7.8','Adigun offline model compiler','GPL-3.0-or-later');"
    normalized,count=re.subn(r'FILE_NAME\(.*?\);',replacement,text,count=1,flags=re.S)
    # OpenCascade appends a process-global counter to PRODUCT display names.
    # Normalize only those two label strings; preserve every geometry entity.
    def product_names(value):
        return re.subn(r"(#[0-9]+ = PRODUCT\()'[^']*',\s*'[^']*',",r"\1'Adigun CCM300 mechanical body','Adigun CCM300 mechanical body',",value)
    normalized,products=product_names(normalized)
    original_data,_=product_names(text.split('DATA;',1)[1])
    if count!=1 or products!=1 or normalized.split('DATA;',1)[1]!=original_data:
        raise ValueError('STEP metadata normalization changed geometry')
    return normalized.encode()


def source_archive(source):
    source_paths=[Path(__file__),HERE/'parameters.json',HERE/'source-manifest.json',HERE/'NOTICE.md',ROOT/'scripts/compile_detailed_models.py',ROOT/'scripts/LICENSE.Apache-2.0.txt',ROOT/'scripts/detailed_model_policy.py',ROOT/'catalogue/detailed-models/converter-requirements.txt']+[HERE/r['local_file'] for r in source['files']]
    archive=io.BytesIO()
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_STORED) as z:
        for path in sorted(source_paths):
            info=zipfile.ZipInfo(str(path.relative_to(ROOT)),date_time=(2000,1,1,0,0,0));info.compress_type=zipfile.ZIP_STORED;info.external_attr=0o644<<16;z.writestr(info,path.read_bytes())
    corresponding=archive.getvalue()
    return corresponding


def generate(output):
    import cadquery as cq
    import rfc8785
    for name,wanted in VERSIONS.items():
        if importlib.metadata.version(name)!=wanted:raise ValueError('Offline SDK version mismatch: '+name)
    source,p=checked_inputs()
    corresponding=source_archive(source)
    body,holes=build_body(p)
    raw=stable_step(body)
    with tempfile.TemporaryDirectory(prefix='adigun-transformer-readback-') as tmp:
        path=Path(tmp)/'body.step';path.write_bytes(raw)
        read=cq.importers.importStep(str(path)).val()
    bb=read.BoundingBox()
    if not read.isValid() or len(read.Solids())!=1 or any(abs(actual-wanted)>1e-4 for actual,wanted in zip([bb.xlen,bb.ylen,bb.zlen],[120,106,88])):
        raise ValueError('Actual BRep readback bounds/topology differ')
    for x,y in holes:
        if read.isInside((x,1,-y),1e-5) or not read.isInside((x+4,1,-y),1e-5):
            raise ValueError('Source mounting holes not preserved')
    caps={'community_detailed_geometry':True,'manufacturer_exact_geometry':False,'verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False,'native_placement_tested':False,'complete_device_geometry':False,'runtime_admitted':False}
    limits='Community mechanical body only. Original model parameters give a120mm nominal overall height, while the actual core/body is106mm high. The14mm terminal region is KEEP-OUT, not invented terminal geometry. Manufacturer drawing and hardware fit are not verified; no electrical rating is inferred.'
    primary=(HERE/'upstream/vitamins__transformer.scad').read_bytes()
    part={'id':'CCM300-community-mechanical-body','reviewed_solids':1,'reviewed_model_bounds_mm':[120,106,88],'upstream_path':'vitamins/transformer.scad','source_sha256':digest(primary),'source_history_author':'Chris Palmer (original); HB Elektroniker (standalone BRep modification)','license':'GPL-3.0-or-later','limitations':limits,'capabilities':caps}
    context={'upstream_repository':source['source_repository'],'upstream_commit':source['source_commit']}
    _,native_bytes,mesh_bytes=convert(part,context,raw)
    native,mesh=json.loads(native_bytes),json.loads(mesh_bytes)
    provenance=native['adigun_detailed_source']
    provenance['source_representation']='Published OpenSCAD parametric definition; local corresponding source reproduces derived BRep.'
    provenance['derivation']={'generator_sha256':digest(Path(__file__).read_bytes()),'parameter_sha256':digest((HERE/'parameters.json').read_bytes()),'derived_brep_sha256':digest(raw),'converter_support_sha256':digest((ROOT/'scripts/compile_detailed_models.py').read_bytes()),'source_files':source['files'],'source_axis_rotation_x_deg':-90,'source_nominal_envelope_mm':[120,120,88],'mechanical_body_bounds_mm':[120,106,88],'terminal_keepout_height_mm':14,'terminal_keepout_is_physical_geometry':False}
    provenance['corresponding_source_bundle']={'file':'CCM300-corresponding-source.zip','sha256':digest(corresponding),'license':'GPL-3.0-or-later','requires_project_export_companion':True,'copying_file':'COPYING'}
    material={'source':provenance,'deflection_mm':.1,'converter':VERSIONS}
    identity='APM_DETAIL_'+digest(rfc8785.dumps(material))[:40]
    native['id']=identity;mesh['native_catalog_id']=identity;mesh['provenance']=provenance
    # Keepout boxes correspond exactly to source background cubes, transformed
    # into the SAME normalized native mesh frame; never add them as terminals.
    keepouts=[{'min':[-60,53,23],'max':[60,67,65]},{'min':[-39.5,53,0],'max':[39.5,67,88]}]
    receipt={'format':'adigun-industrial-transformer-candidate-v1','native_catalog_id':identity,'source_id':part['id'],'license':'GPL-3.0-or-later','rights_scope':'Model/source collection only; unrelated product code not relicensed.','runtime_admitted':False,'body_bounds_native_mm':[120,106,88],'nominal_device_envelope_native_mm':{'min':[-60,-53,0],'max':[60,67,88]},'terminal_keepout_boxes_native_mm':keepouts,'mounting_hole_diameter_mm':p['mounting_clearance_diameter_mm'],'source_mounting_centres_mm':holes,'brep_valid':True,'brep_solids':1,'brep_sha256':digest(raw),'native_points':len(native['skin']['points']),'native_lines':len(native['skin']['LOD'][0]['lines']),'mesh_vertices':len(mesh['vertices']),'mesh_triangles':len(mesh['triangles']),'capabilities':caps,'limitations':limits,'provenance':provenance,'identity_material':material}
    receipt['corresponding_source_file']='CCM300-corresponding-source.zip'
    receipt['corresponding_source_sha256']=digest(corresponding)
    output=Path(output);output.mkdir(parents=True,exist_ok=True)
    prior_receipt=output/'candidate.json'
    if prior_receipt.is_file():
        prior=json.loads(prior_receipt.read_text())
        prior_id=prior.get('native_catalog_id','')
        if prior.get('source_id')==part['id'] and re.fullmatch(r'APM_DETAIL_[0-9a-f]{40}',prior_id) and prior_id!=identity:
            for suffix in ['.mwc','.mesh.json.gz']:
                old=output/(prior_id+suffix)
                if old.is_file():old.unlink()
    (output/'CCM300-corresponding-source.zip').write_bytes(corresponding)
    (output/'CCM300-mechanical-body.step.gz').write_bytes(compressed(raw))
    (output/(identity+'.mwc')).write_bytes(encoded(native))
    (output/(identity+'.mesh.json.gz')).write_bytes(compressed(encoded(mesh)))
    (output/'candidate.json').write_bytes(encoded(receipt))
    (output/'COPYING').write_bytes((HERE/'upstream/COPYING').read_bytes())
    return receipt


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,default=HERE/'generated');args=parser.parse_args();print(json.dumps(generate(args.output),indent=2))
