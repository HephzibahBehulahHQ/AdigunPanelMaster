# SPDX-License-Identifier: GPL-3.0-or-later
# Original model copyright Chris Palmer 2020, helpers 2018.
# Standalone analytic BRep modification copyright HB Elektroniker 2026.
"""Named PZEM-021 community mechanical model; no invented terminal geometry."""
from pathlib import Path
import argparse, hashlib, importlib.metadata, io, json, re, sys, tempfile, zipfile
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
sys.path.insert(0,str(ROOT))
from scripts.compile_detailed_models import convert, compressed, encoded, VERSIONS

def sha(raw): return hashlib.sha256(raw).hexdigest()

def checked_inputs():
    m=json.loads((HERE/'source-manifest.json').read_text());p=json.loads((HERE/'parameters.json').read_text())
    for row in m['files']:
        f=HERE/row['local_file']
        if f.parent!=HERE/'upstream': raise ValueError('Unsafe source path')
        raw=f.read_bytes()
        if sha(raw)!=row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=row['git_blob_sha1']: raise ValueError('Changed upstream source')
    raw=(HERE/'upstream/vitamins__panel_meters.scad').read_text()
    a=re.search(r'PZEM021\s*=\s*(\[.*?\]);',raw,re.S)
    values=json.loads(a.group(1))
    keys=['body_mm','bezel_mm','bezel_radius_mm','bevel_mm','aperture_mm','tab_mm','tab_z_mm','wall_thickness_mm']
    if p['model']!='PZEM021' or any(p[k]!=v for k,v in zip(keys,values[2:])):raise ValueError('Parameter differs from published model')
    if 'eps = 1/128;' not in (HERE/'upstream/global_defs.scad').read_text() or p['epsilon_mm']!=1/128:raise ValueError('Changed source epsilon')
    return m,p

def build(p):
    import cadquery as cq
    sx,sy,sz=p['body_mm'];bx,by,bz=p['bezel_mm'];r=p['bezel_radius_mm'];inset,start=p['bevel_mm'];ax,ay,ap=p['aperture_mm'];eps=p['epsilon_mm']
    def wire(x,y,r,z):
        w=cq.Workplane('XY').rect(x,y).val()
        if r:w=w.fillet2D(r,w.Vertices())
        return w.translate((0,0,z))
    # Analytic equivalent of the source hull: broad rounded base to z=start,
    # then tapered smaller rounded rectangle to the bezel's full height.
    lower=cq.Solid.extrudeLinear(wire(bx,by,r,0),[],cq.Vector(0,0,start))
    upper=cq.Solid.makeLoft([wire(bx,by,r,start),wire(bx-2*inset,by-2*inset,r-inset,bz)],ruled=True)
    bezel=lower.fuse(upper)
    # Exact source cutter hull endpoints include epsilon, and total expansion
    # ap (not ap per side). Do not infer a panel machining cutout from it.
    aperture=cq.Solid.makeLoft([wire(ax,ay,0,eps),wire(ax+ap,ay+ap,0,bz+eps/2),wire(ax+ap,ay+ap,0,bz+1.5*eps)],ruled=True)
    bezel=bezel.cut(aperture)
    body=cq.Workplane('XY').box(sx,sy,sz-bz,centered=(True,True,False)).translate((0,0,-(sz-bz))).val()
    # The author's LCD surface is a flat thin rectangle, without invented digits.
    pane=cq.Workplane('XY').box(ax,ay,3*eps).val()
    result=body.fuse(bezel).fuse(pane)
    tx,ty,tz=p['tab_mm']
    for end in [-1,1]:
        tab=cq.Workplane('XY').box(tx,ty,tz,centered=(True,True,False)).val().rotate((0,0,0),(0,1,0),end*10).translate((end*(sx/2+tx/2),0,-sz+p['tab_z_mm']))
        result=result.fuse(tab)
    result=result.clean()
    if not result.isValid() or len(result.Solids())!=3:raise ValueError('Invalid meter body topology: '+str(len(result.Solids())))
    return result

def stable_step(shape):
    with tempfile.TemporaryDirectory(prefix='adigun-meter-') as tmp:
        f=Path(tmp)/'PZEM021.step';shape.exportStep(str(f),write_pcurves=False);text=f.read_text()
    header="FILE_NAME('PZEM021 community mechanical model','2000-01-01T00:00:00',('Chris Palmer; HB Elektroniker'),('NopSCADlib derivative'),'Open CASCADE STEP processor 7.8','Adigun offline model compiler','GPL-3.0-or-later');"
    stable,n=re.subn(r'FILE_NAME\(.*?\);',header,text,count=1,flags=re.S)
    def labels(t):return re.subn(r"(#[0-9]+ = PRODUCT\()'[^']*',\s*'[^']*',",r"\1'PZEM021 mechanical body','PZEM021 mechanical body',",t)
    def names(t):
        t,count=labels(t)
        # The first assembly occurrence string is a process-global display ID,
        # not a placement transform/entity reference. Bind it to its stable
        # entity number while preserving all reference/transform fields.
        t,occ=re.subn(r"(#[0-9]+)( = NEXT_ASSEMBLY_USAGE_OCCURRENCE\()'[^']*',",lambda m:m[1]+m[2]+"'placement"+m[1][1:]+"',",t)
        return t,count,occ
    stable,count,occ=names(stable)
    if n!=1 or count!=4 or occ!=3 or stable.split('DATA;',1)[1]!=names(text.split('DATA;',1)[1])[0]:raise ValueError('STEP normalization changed geometric entities')
    return stable.encode()

def source_archive(m):
    files=[Path(__file__),HERE/'parameters.json',HERE/'source-manifest.json',HERE/'NOTICE.md',HERE/'upstream/COPYING',ROOT/'scripts/compile_detailed_models.py',ROOT/'scripts/LICENSE.Apache-2.0.txt',ROOT/'scripts/detailed_model_policy.py',ROOT/'catalogue/detailed-models/converter-requirements.txt']+[HERE/r['local_file'] for r in m['files']]
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_STORED) as z:
        for f in sorted(set(files)):
            info=zipfile.ZipInfo(str(f.relative_to(ROOT)),date_time=(2000,1,1,0,0,0));info.external_attr=0o644<<16;z.writestr(info,f.read_bytes())
    return out.getvalue()

def generate(output):
    import cadquery as cq, rfc8785
    for name,v in VERSIONS.items():
        if importlib.metadata.version(name)!=v:raise ValueError('SDK mismatch '+name)
    m,p=checked_inputs();body=build(p);raw=stable_step(body);bundle=source_archive(m)
    with tempfile.TemporaryDirectory(prefix='adigun-meter-readback-') as tmp:
        f=Path(tmp)/'body.step';f.write_bytes(raw);read=cq.importers.importStep(str(f)).val()
    b=read.BoundingBox();bounds=[b.xlen,b.ylen,b.zlen]
    if not read.isValid() or len(read.Solids())!=3 or any(abs(x-y)>1e-5 for x,y in zip(bounds,[89.6,49.6,24.4])):raise ValueError('Meter readback topology/bounds mismatch')
    caps={'community_detailed_geometry':True,'manufacturer_exact_geometry':False,'verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False,'native_placement_tested':False,'complete_device_geometry':False,'runtime_admitted':False}
    limits='Named PZEM-021 community mechanical body/bezel/aperture surface/tabs only; analytic rounded BRep replaces source polygonal circles. Manufacturer drawing and fit unverified. No terminal geometry, ratings, electrical execution, LCD digits or verified machining cutout are claimed.'
    primary=(HERE/'upstream/vitamins__panel_meter.scad').read_bytes()
    part={'id':'Peacefair-PZEM-021-community-mechanical-body','reviewed_solids':3,'reviewed_model_bounds_mm':[89.6,49.6,24.4],'upstream_path':'vitamins/panel_meter.scad','source_sha256':sha(primary),'source_history_author':'Chris Palmer (original); HB Elektroniker (analytic BRep modification)','license':'GPL-3.0-or-later','limitations':limits,'capabilities':caps}
    _,nraw,mraw=convert(part,{'upstream_repository':m['source_repository'],'upstream_commit':m['source_commit']},raw)
    native,mesh=json.loads(nraw),json.loads(mraw);prov=native['adigun_detailed_source']
    prov['source_representation']='Published OpenSCAD model; local corresponding source reproduces analytic BRep.'
    prov['derivation']={'generator_sha256':sha(Path(__file__).read_bytes()),'parameter_sha256':sha((HERE/'parameters.json').read_bytes()),'derived_brep_sha256':sha(raw),'converter_support_sha256':sha((ROOT/'scripts/compile_detailed_models.py').read_bytes()),'source_files':m['files'],'source_axis_rotation_x_deg':0,'mechanical_body_bounds_mm':[89.6,49.6,24.4],'native_datum_is_verified_mount':False}
    prov['corresponding_source_bundle']={'file':'PZEM021-corresponding-source.zip','sha256':sha(bundle),'license':'GPL-3.0-or-later','requires_project_export_companion':True,'copying_file':'COPYING'}
    material={'source':prov,'deflection_mm':.1,'converter':VERSIONS};identity='APM_DETAIL_'+sha(rfc8785.dumps(material))[:40]
    native['id']=identity;mesh['native_catalog_id']=identity;mesh['provenance']=prov
    receipt={'format':'adigun-industrial-meter-candidate-v1','native_catalog_id':identity,'source_id':part['id'],'license':'GPL-3.0-or-later','runtime_admitted':False,'body_bounds_native_mm':[89.6,49.6,24.4],'brep_valid':True,'brep_solids':3,'brep_sha256':sha(raw),'native_points':len(native['skin']['points']),'native_lines':len(native['skin']['LOD'][0]['lines']),'mesh_vertices':len(mesh['vertices']),'mesh_triangles':len(mesh['triangles']),'capabilities':caps,'limitations':limits,'provenance':prov,'identity_material':material,'corresponding_source_file':'PZEM021-corresponding-source.zip','corresponding_source_sha256':sha(bundle)}
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    prior=out/'candidate.json'
    if prior.is_file():
        previous=json.loads(prior.read_text())
        old=previous.get('native_catalog_id','')
        if previous.get('source_id')==part['id'] and re.fullmatch(r'APM_DETAIL_[0-9a-f]{40}',old) and old!=identity:
            for suffix in ['.mwc','.mesh.json.gz']:
                f=out/(old+suffix)
                if f.is_file():f.unlink()
    (out/(identity+'.mwc')).write_bytes(encoded(native));(out/(identity+'.mesh.json.gz')).write_bytes(compressed(encoded(mesh)));(out/'PZEM021-mechanical-body.step.gz').write_bytes(compressed(raw));(out/'PZEM021-corresponding-source.zip').write_bytes(bundle);(out/'COPYING').write_bytes((HERE/'upstream/COPYING').read_bytes());(out/'candidate.json').write_bytes(encoded(receipt));return receipt

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,default=HERE/'generated');a=parser.parse_args();print(json.dumps(generate(a.output),indent=2))
