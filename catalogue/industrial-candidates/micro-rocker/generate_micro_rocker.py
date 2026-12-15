# SPDX-License-Identifier: GPL-3.0-or-later
# Original geometry/data Chris Palmer 2018; analytic adaptation HB Elektroniker 2026.
"""Reproducible detailed mechanical candidate, not runtime/electrical admission."""
from pathlib import Path
import argparse,hashlib,importlib.metadata,io,json,re,sys,tempfile,zipfile
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[2];sys.path.insert(0,str(ROOT))
from scripts.compile_detailed_models import compressed,encoded,VERSIONS
from build_geometry import build
from convert_display import convert,ANGULAR

def sha(raw):return hashlib.sha256(raw).hexdigest()
def normalize_labels(text):
    text,products=re.subn(r"(#[0-9]+ = PRODUCT\()'[^']*',\s*'[^']*',",r"\1'micro-rocker mechanical body','micro-rocker mechanical body',",text)
    text,occurrences=re.subn(r"(#[0-9]+)( = NEXT_ASSEMBLY_USAGE_OCCURRENCE\()'[^']*',",lambda m:m[1]+m[2]+"'placement"+m[1][1:]+"',",text)
    return text,products,occurrences

def stable_step(shape):
    with tempfile.TemporaryDirectory(prefix='adigun-rocker-step-') as tmp:
        file=Path(tmp)/'body.step';shape.exportStep(str(file),write_pcurves=False);text=file.read_text()
    header="FILE_NAME('micro-rocker community mechanical model','2000-01-01T00:00:00',('Chris Palmer; HB Elektroniker'),('NopSCADlib derivative'),'Open CASCADE STEP processor 7.8','Adigun offline model compiler','GPL-3.0-or-later');"
    stable,count=re.subn(r'FILE_NAME\(.*?\);',header,text,count=1,flags=re.S);stable,products,occurrences=normalize_labels(stable)
    if count!=1 or products!=5 or occurrences!=4 or stable.split('DATA;',1)[1]!=normalize_labels(text.split('DATA;',1)[1])[0]:raise ValueError('STEP normalization changed geometric entities')
    return stable.encode()

def source_archive(manifest):
    files=[Path(__file__),HERE/'build_geometry.py',HERE/'convert_display.py',HERE/'parameters.json',HERE/'source-manifest.json',HERE/'NOTICE.md',HERE/'COPYING',ROOT/'scripts/compile_detailed_models.py',ROOT/'scripts/LICENSE.Apache-2.0.txt',ROOT/'scripts/detailed_model_policy.py',ROOT/'catalogue/detailed-models/converter-requirements.txt']+[HERE/r['local'] for r in manifest['files']]
    stream=io.BytesIO()
    with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_STORED) as archive:
        for file in sorted(set(files)):
            info=zipfile.ZipInfo(str(file.relative_to(ROOT)),date_time=(2000,1,1,0,0,0));info.external_attr=0o644<<16;archive.writestr(info,file.read_bytes())
    return stream.getvalue()

def generate(output):
    import cadquery as cq,rfc8785
    for name,wanted in VERSIONS.items():
        if importlib.metadata.version(name)!=wanted:raise ValueError('SDK mismatch '+name)
    manifest=json.loads((HERE/'source-manifest.json').read_text());parameters=json.loads((HERE/'parameters.json').read_text());body,geometry=build()
    if parameters!={'family':geometry['family']}:raise ValueError('Unreviewed rocker parameters')
    raw=stable_step(body);bundle=source_archive(manifest)
    with tempfile.TemporaryDirectory(prefix='adigun-rocker-readback-') as tmp:
        file=Path(tmp)/'body.step';file.write_bytes(raw);read=cq.importers.importStep(str(file)).val()
    b=read.BoundingBox()
    if not read.isValid() or len(read.Solids())!=4 or any(abs(v-w)>1e-5 for v,w in zip([b.xlen,b.ylen,b.zlen],[10.5,15,21.4])):raise ValueError('Rocker readback mismatch')
    caps={'community_detailed_geometry':True,'manufacturer_exact_geometry':False,'verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False,'native_placement_tested':False,'complete_device_geometry':False,'runtime_admitted':False}
    limits='Community micro rocker: source-sized rounded housing/flange, curved actuator and two chamfered spade3p5 terminals with1.75mm holes. Smooth analytic curves replace source polygon facets; source housing/actuator overlap retained. Full10.5x15x21.4mm includes actuator and terminals. No clips, manufacturer-exactness, verified mounting/cutout, terminal roles, ratings or electrical execution. Native backZ0 is the terminal-tip plane, not a verified mounting datum.'
    part={'id':'Micro-rocker-community-mechanical-body','reviewed_solids':4,'reviewed_model_bounds_mm':[10.5,15,21.4],'upstream_path':'vitamins/rocker.scad','source_sha256':sha((HERE/'raw/rocker.scad').read_bytes()),'source_history_author':'Chris Palmer (original); HB Elektroniker (analytic BRep adaptation)','license':'GPL-3.0-or-later','limitations':limits,'capabilities':caps}
    _,nraw,mraw=convert(part,{'upstream_repository':'https://github.com/'+manifest['repository'],'upstream_commit':manifest['commit']},raw);native,mesh=json.loads(nraw),json.loads(mraw);provenance=native['adigun_detailed_source']
    provenance['source_representation']='Pinned OpenSCAD model; standalone corresponding source reproduces analytic BRep and bounded display mesh.'
    provenance['derivation']={'generator_sha256':sha(Path(__file__).read_bytes()),'body_generator_sha256':sha((HERE/'build_geometry.py').read_bytes()),'display_converter_sha256':sha((HERE/'convert_display.py').read_bytes()),'parameter_sha256':sha((HERE/'parameters.json').read_bytes()),'derived_brep_sha256':sha(raw),'converter_support_sha256':sha((ROOT/'scripts/compile_detailed_models.py').read_bytes()),'source_files':manifest['files'],'mechanical_body_bounds_mm':[10.5,15,21.4],'source_rocker_tuple':geometry['source_tuple'],'smooth_curve_adaptation':True,'source_housing_actuator_overlap_retained':True,'native_datum_is_verified_mount':False,'mesh_angular_deflection_rad':ANGULAR}
    provenance['corresponding_source_bundle']={'file':'micro-rocker-corresponding-source.zip','sha256':sha(bundle),'license':'GPL-3.0-or-later','requires_project_export_companion':True,'copying_file':'COPYING'}
    material={'source':provenance,'deflection_mm':.1,'converter':VERSIONS};identity='APM_DETAIL_'+sha(rfc8785.dumps(material))[:40];native['id']=identity;mesh['native_catalog_id']=identity;mesh['provenance']=provenance
    receipt={'format':'adigun-industrial-rocker-candidate-v1','native_catalog_id':identity,'source_id':part['id'],'license':'GPL-3.0-or-later','runtime_admitted':False,'body_bounds_native_mm':[10.5,15,21.4],'brep_valid':True,'brep_solids':4,'brep_sha256':sha(raw),'native_points':len(native['skin']['points']),'native_lines':len(native['skin']['LOD'][0]['lines']),'mesh_vertices':len(mesh['vertices']),'mesh_triangles':len(mesh['triangles']),'capabilities':caps,'limitations':limits,'provenance':provenance,'identity_material':material,'corresponding_source_file':'micro-rocker-corresponding-source.zip','corresponding_source_sha256':sha(bundle)}
    out=Path(output);out.mkdir(parents=True,exist_ok=True);(out/(identity+'.mwc')).write_bytes(encoded(native));(out/(identity+'.mesh.json.gz')).write_bytes(compressed(encoded(mesh)));(out/'micro-rocker-mechanical-body.step.gz').write_bytes(compressed(raw));(out/'micro-rocker-corresponding-source.zip').write_bytes(bundle);(out/'COPYING').write_bytes((HERE/'COPYING').read_bytes());(out/'geometry-review.json').write_bytes(encoded(geometry));(out/'candidate.json').write_bytes(encoded(receipt));return receipt
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args();print(json.dumps(generate(args.output),indent=2))
