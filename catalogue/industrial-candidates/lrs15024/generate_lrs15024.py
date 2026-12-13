# SPDX-License-Identifier: GPL-3.0-or-later
# Original model copyright Chris Palmer 2018, helpers 2018.
# Standalone analytic BRep modification copyright HB Elektroniker 2026.
"""Named LRS-150-24 community mechanical model; no invented terminal geometry."""
from pathlib import Path
import argparse, hashlib, importlib.metadata, io, json, re, sys, tempfile, zipfile
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
sys.path.insert(0,str(ROOT))
sys.path.insert(0,str(HERE))
from convert_housing import convert
from scripts.compile_detailed_models import compressed, encoded, VERSIONS

def sha(raw): return hashlib.sha256(raw).hexdigest()

def source_definition():
    import ast
    source=(HERE/'upstream/vitamins__psus.scad').read_text()
    text=re.search(r'LRS_150_24\s*=\s*(\[.*?\]);',source,re.S).group(1)
    text=re.sub(r'//[^\n]*','',text)
    constants={'M3_pan_screw':'M3_pan_screw','M3_clearance_radius':1.65,'mw_terminals':[9.525,1.5,15,17.8,7,15],'false':False,'true':True}
    # Restricted arithmetic/data parser: no eval, calls, attributes or execution.
    def value(node):
        if isinstance(node,ast.Constant) and isinstance(node.value,(str,int,float)):return node.value
        if isinstance(node,ast.List):return [value(n) for n in node.elts]
        if isinstance(node,ast.Name) and node.id in constants:return constants[node.id]
        if isinstance(node,ast.UnaryOp) and isinstance(node.op,ast.USub):return -value(node.operand)
        if isinstance(node,ast.BinOp):
            a,b=value(node.left),value(node.right)
            if isinstance(node.op,ast.Add):return a+b
            if isinstance(node.op,ast.Sub):return a-b
            if isinstance(node.op,ast.Mult):return a*b
            if isinstance(node.op,ast.Div):return a/b
        raise ValueError('Unsupported source expression')
    return value(ast.parse(text,mode='eval').body)

def checked_inputs():
    m=json.loads((HERE/'source-manifest.json').read_text());p=json.loads((HERE/'parameters.json').read_text())
    for row in m['files']:
        f=HERE/row['local_file']
        if f.parent!=HERE/'upstream':raise ValueError('Unsafe source path')
        raw=f.read_bytes()
        if sha(raw)!=row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=row['git_blob_sha1']:raise ValueError('Changed upstream source')
    definition=source_definition()
    if p['source_definition']!=definition or p['tap_pilot_radius_mm']!=1.25:raise ValueError('Parameter differs from published model')
    screws=(HERE/'upstream/vitamins__screws.scad').read_text()
    if 'M3_tap_radius = 2.5 / 2;' not in screws:raise ValueError('Source screw radius changed')
    return m,p

def build(p):
    import cadquery as cq, math
    definition=p['source_definition'];l,w,h=definition[2:5];left,right=definition[8:10];faces=definition[12]
    rotations=[(180,0),(0,0),(90,-90),(90,90),(90,0),(-90,0)]
    distances=[h/2,h/2,l/2-left,l/2-right,w/2,w/2]
    panels=[];grill_count=0
    for i,f in enumerate(faces):
        holes,t,cutouts=f[:3];grill=len(f)>3 and f[3]
        xw=[l,l-left-right,w,w,l,l-left-right][i];yw=[w,w,h,h,h,h][i];xo=[0,left/2-right/2,0,0,0,left/2-right/2][i]
        outer=cq.Workplane('XY').rect(xw,yw).val();inner=[];cutters=[]
        for polygon in cutouts:
            cutters.append(cq.Workplane('XY').polyline(polygon).close().extrude(3*t).translate((0,0,-2*t)).val())
        for x,y,*rest in holes:
            inner.append(cq.Wire.makeCircle(p['tap_pilot_radius_mm'],cq.Vector(x,y,0),cq.Vector(0,0,1)))
        if grill:
            # Defaults and margin exceptions copied from psu.scad, including
            # alternating-row count and original analytic circle radius.
            mx1=mx2=6;my1=0 if i==1 and len(faces[5])>3 and faces[5][3] else 6;my2=0 if i==5 and len(faces[1])>3 and faces[1][3] else 6
            gw,gh=xw-mx1-mx2,yw-my1-my2;nx=math.floor(gw/6)+1;ny=math.floor(gh/(6*math.cos(math.pi/6)))+1
            for y in range(ny):
                for x in range(nx-(y%2)):
                    px=-gw/2+(x+.5+(y%2)/2)*gw/nx+(mx1-mx2)/2;py=-gh/2+(y+.5)*gh/ny+(my2-my1)/2
                    inner.append(cq.Wire.makeCircle(2.25,cq.Vector(px,py,0),cq.Vector(0,0,1)));grill_count+=1
        panel=cq.Solid.extrudeLinear(outer,inner,cq.Vector(0,0,t)).translate((0,0,-t))
        if cutters:panel=panel.cut(*cutters)
        rx,rz=rotations[i]
        panel=panel.translate((xo,0,distances[i])).rotate((0,0,0),(1,0,0),rx).rotate((0,0,0),(0,0,1),rz).translate((0,0,h/2))
        panels.append(panel)
    # Preserve the six authored physical sheet panels as a mechanical assembly.
    # Do not invent omitted internal PCB, terminals, screws or heatsink solids.
    result=cq.Compound.makeCompound(panels)
    if not result.isValid() or len(result.Solids())!=6:raise ValueError('Invalid six-panel supply housing')
    return result,grill_count

def stable_step(shape):
    with tempfile.TemporaryDirectory(prefix='adigun-supply-') as tmp:
        f=Path(tmp)/'LRS15024.step';shape.exportStep(str(f),write_pcurves=False);text=f.read_text()
    header="FILE_NAME('LRS15024 community mechanical model','2000-01-01T00:00:00',('Chris Palmer; HB Elektroniker'),('NopSCADlib derivative'),'Open CASCADE STEP processor 7.8','Adigun offline model compiler','GPL-3.0-or-later');"
    stable,n=re.subn(r'FILE_NAME\(.*?\);',header,text,count=1,flags=re.S)
    def labels(t):return re.subn(r"(#[0-9]+ = PRODUCT\()'[^']*',\s*'[^']*',",r"\1'LRS15024 mechanical body','LRS15024 mechanical body',",t)
    def names(t):
        t,count=labels(t)
        # The first assembly occurrence string is a process-global display ID,
        # not a placement transform/entity reference. Bind it to its stable
        # entity number while preserving all reference/transform fields.
        t,occ=re.subn(r"(#[0-9]+)( = NEXT_ASSEMBLY_USAGE_OCCURRENCE\()'[^']*',",lambda m:m[1]+m[2]+"'placement"+m[1][1:]+"',",t)
        return t,count,occ
    stable,count,occ=names(stable)
    if n!=1 or count!=7 or occ!=6 or stable.split('DATA;',1)[1]!=names(text.split('DATA;',1)[1])[0]:raise ValueError('STEP normalization changed geometric entities')
    return stable.encode()

def source_archive(m):
    files=[Path(__file__),HERE/'convert_housing.py',HERE/'LICENSE.Apache-2.0.txt',HERE/'parameters.json',HERE/'source-manifest.json',HERE/'NOTICE.md',HERE/'official-dimension-reference.json',HERE/'upstream/COPYING',ROOT/'scripts/compile_detailed_models.py',ROOT/'scripts/LICENSE.Apache-2.0.txt',ROOT/'scripts/detailed_model_policy.py',ROOT/'catalogue/detailed-models/converter-requirements.txt']+[HERE/r['local_file'] for r in m['files']]
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_STORED) as z:
        for f in sorted(set(files)):
            info=zipfile.ZipInfo(str(f.relative_to(ROOT)),date_time=(2000,1,1,0,0,0));info.external_attr=0o644<<16;z.writestr(info,f.read_bytes())
    return out.getvalue()

def generate(output):
    import cadquery as cq, rfc8785
    for name,v in VERSIONS.items():
        if importlib.metadata.version(name)!=v:raise ValueError('SDK mismatch '+name)
    m,p=checked_inputs();body,grill_count=build(p);raw=stable_step(body);bundle=source_archive(m)
    with tempfile.TemporaryDirectory(prefix='adigun-supply-readback-') as tmp:
        f=Path(tmp)/'body.step';f.write_bytes(raw);read=cq.importers.importStep(str(f)).val()
    b=read.BoundingBox();bounds=[b.xlen,b.ylen,b.zlen]
    if not read.isValid() or len(read.Solids())!=6 or any(abs(x-y)>1e-5 for x,y in zip(bounds,[159,97,30])):raise ValueError('Supply housing readback topology/bounds mismatch')
    caps={'community_detailed_geometry':True,'manufacturer_exact_geometry':False,'verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False,'native_placement_tested':False,'complete_device_geometry':False,'runtime_admitted':False}
    limits='Mean Well LRS-150-24 named community mechanical HOUSING ONLY: six perforated sheet panels, source bores and cutouts. Industrial panel-mount, NOT DIN. PCB, terminal block, heatsink, earth strap and screws omitted. Overall dimensions corroborated by official drawing; community detailed features/fit remain unverified. No pins, electrical rating/execution or verified mounting/cutout claim.'
    primary=(HERE/'upstream/vitamins__psu.scad').read_bytes()
    part={'id':'Mean-Well-LRS-150-24-community-mechanical-housing','reviewed_solids':6,'reviewed_model_bounds_mm':[159,97,30],'upstream_path':'vitamins/psu.scad','source_sha256':sha(primary),'source_history_author':'Chris Palmer (original); HB Elektroniker (analytic BRep modification)','license':'GPL-3.0-or-later','limitations':limits,'capabilities':caps}
    _,nraw,mraw=convert(part,{'upstream_repository':m['source_repository'],'upstream_commit':m['source_commit']},raw)
    native,mesh=json.loads(nraw),json.loads(mraw);prov=native['adigun_detailed_source']
    prov['source_representation']='Published OpenSCAD model; local corresponding source reproduces analytic BRep.'
    prov['derivation']={'generator_sha256':sha(Path(__file__).read_bytes()),'parameter_sha256':sha((HERE/'parameters.json').read_bytes()),'derived_brep_sha256':sha(raw),'converter_support_sha256':sha((ROOT/'scripts/compile_detailed_models.py').read_bytes()),'housing_weld_support_sha256':sha((HERE/'convert_housing.py').read_bytes()),'mesh_angular_deflection_rad':0.2,'mesh_linear_deflection_mm':0.1,'mesh_coordinate_rounding_mm':1e-7,'mesh_vertices_welded_by_existing_coordinate_rounding':True,'source_files':m['files'],'source_axis_rotation_x_deg':0,'mechanical_body_bounds_mm':[159,97,30],'native_datum_is_verified_mount':False}
    prov['corresponding_source_bundle']={'file':'LRS15024-corresponding-source.zip','sha256':sha(bundle),'license':'GPL-3.0-or-later','requires_project_export_companion':True,'copying_file':'COPYING'}
    material={'source':prov,'deflection_mm':.1,'converter':VERSIONS};identity='APM_DETAIL_'+sha(rfc8785.dumps(material))[:40]
    native['id']=identity;mesh['native_catalog_id']=identity;mesh['provenance']=prov
    receipt={'format':'adigun-industrial-supply-housing-candidate-v1','native_catalog_id':identity,'source_id':part['id'],'license':'GPL-3.0-or-later','runtime_admitted':False,'source_grill_holes':grill_count,'body_bounds_native_mm':[159,97,30],'brep_valid':True,'brep_solids':6,'brep_sha256':sha(raw),'native_points':len(native['skin']['points']),'native_lines':len(native['skin']['LOD'][0]['lines']),'mesh_vertices':len(mesh['vertices']),'mesh_triangles':len(mesh['triangles']),'capabilities':caps,'limitations':limits,'provenance':prov,'identity_material':material,'corresponding_source_file':'LRS15024-corresponding-source.zip','corresponding_source_sha256':sha(bundle)}
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    prior=out/'candidate.json'
    if prior.is_file():
        previous=json.loads(prior.read_text())
        old=previous.get('native_catalog_id','')
        if previous.get('source_id')==part['id'] and re.fullmatch(r'APM_DETAIL_[0-9a-f]{40}',old) and old!=identity:
            for suffix in ['.mwc','.mesh.json.gz']:
                f=out/(old+suffix)
                if f.is_file():f.unlink()
    (out/(identity+'.mwc')).write_bytes(encoded(native));(out/(identity+'.mesh.json.gz')).write_bytes(compressed(encoded(mesh)));(out/'LRS15024-mechanical-body.step.gz').write_bytes(compressed(raw));(out/'LRS15024-corresponding-source.zip').write_bytes(bundle);(out/'COPYING').write_bytes((HERE/'upstream/COPYING').read_bytes());(out/'candidate.json').write_bytes(encoded(receipt));return receipt

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,default=HERE/'generated');a=parser.parse_args();print(json.dumps(generate(a.output),indent=2))
