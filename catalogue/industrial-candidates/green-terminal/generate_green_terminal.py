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
    text,products=re.subn(r"(#[0-9]+ = PRODUCT\()'[^']*',\s*'[^']*',",r"\1'green-terminal-5p08-3way mechanical body','green-terminal-5p08-3way mechanical body',",text)
    text,occurrences=re.subn(r"(#[0-9]+)( = NEXT_ASSEMBLY_USAGE_OCCURRENCE\()'[^']*',",lambda m:m[1]+m[2]+"'placement"+m[1][1:]+"',",text)
    return text,products,occurrences

def stable_step(shape):
    with tempfile.TemporaryDirectory(prefix='adigun-terminal-step-') as tmp:
        file=Path(tmp)/'body.step';shape.exportStep(str(file),write_pcurves=False);text=file.read_text()
    header="FILE_NAME('green-terminal-5p08-3way community mechanical model','2000-01-01T00:00:00',('Chris Palmer; HB Elektroniker'),('NopSCADlib derivative'),'Open CASCADE STEP processor 7.8','Adigun offline model compiler','GPL-3.0-or-later');"
    stable,count=re.subn(r'FILE_NAME\(.*?\);',header,text,count=1,flags=re.S);stable,products,occurrences=normalize_labels(stable)
    if count!=1 or products!=11 or occurrences!=10 or stable.split('DATA;',1)[1]!=normalize_labels(text.split('DATA;',1)[1])[0]:raise ValueError('STEP normalization changed geometric entities')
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
    manifest=json.loads((HERE/'source-manifest.json').read_text());parameters=json.loads((HERE/'parameters.json').read_text());body,geometry=build(parameters['family'],parameters['ways'])
    if parameters!={'family':'gt_5p08','ways':3,'source_tuple':geometry['source_tuple']}:raise ValueError('Unreviewed terminal generation parameters')
    raw=stable_step(body);bundle=source_archive(manifest)
    with tempfile.TemporaryDirectory(prefix='adigun-terminal-readback-') as tmp:
        file=Path(tmp)/'body.step';file.write_bytes(raw);read=cq.importers.importStep(str(file)).val()
    b=read.BoundingBox()
    if not read.isValid() or len(read.Solids())!=10 or any(abs(v-w)>1e-5 for v,w in zip([b.xlen,b.ylen,b.zlen],[7.9,15.24,13.3])):raise ValueError('Terminal readback mismatch')
    caps={'community_detailed_geometry':True,'manufacturer_exact_geometry':False,'verified_cutouts':False,'verified_terminal_locations':False,'electrical_execution':False,'native_placement_tested':False,'complete_device_geometry':False,'runtime_admitted':False}
    limits='Community gt_5p08 three-way terminal block: source-shaped housing, actual wire apertures, screw sockets/slotted heads, contact boxes and pins. Smooth analytic circles replace source polygons; source-default absent solder retained. No pin names, ratings, manufacturer exactness, verified mounting/cutouts or electrical execution. Full bounds7.9x15.24x13.3mm include3.3mm pins.'
    part={'id':'Green-terminal-5p08-3way-community-mechanical-body','reviewed_solids':10,'reviewed_model_bounds_mm':[7.9,15.24,13.3],'upstream_path':'vitamins/green_terminal.scad','source_sha256':sha((HERE/'raw/green_terminal.scad').read_bytes()),'source_history_author':'Chris Palmer (original); HB Elektroniker (analytic BRep modification)','license':'GPL-3.0-or-later','limitations':limits,'capabilities':caps}
    _,nraw,mraw=convert(part,{'upstream_repository':'https://github.com/'+manifest['repository'],'upstream_commit':manifest['commit']},raw);native,mesh=json.loads(nraw),json.loads(mraw);provenance=native['adigun_detailed_source']
    provenance['source_representation']='Published OpenSCAD model; standalone corresponding source reproduces analytic BRep and bounded display mesh.'
    provenance['derivation']={'generator_sha256':sha(Path(__file__).read_bytes()),'body_generator_sha256':sha((HERE/'build_geometry.py').read_bytes()),'display_converter_sha256':sha((HERE/'convert_display.py').read_bytes()),'parameter_sha256':sha((HERE/'parameters.json').read_bytes()),'derived_brep_sha256':sha(raw),'converter_support_sha256':sha((ROOT/'scripts/compile_detailed_models.py').read_bytes()),'source_files':manifest['files'],'mechanical_body_bounds_mm':[7.9,15.24,13.3],'source_terminal_tuple':geometry['source_tuple'],'ways':3,'source_default_solder':False,'native_datum_is_verified_mount':False,'mesh_angular_deflection_rad':ANGULAR}
    provenance['corresponding_source_bundle']={'file':'green-terminal-5p08-3way-corresponding-source.zip','sha256':sha(bundle),'license':'GPL-3.0-or-later','requires_project_export_companion':True,'copying_file':'COPYING'}
    material={'source':provenance,'deflection_mm':.1,'converter':VERSIONS};identity='APM_DETAIL_'+sha(rfc8785.dumps(material))[:40];native['id']=identity;mesh['native_catalog_id']=identity;mesh['provenance']=provenance
    receipt={'format':'adigun-industrial-terminal-candidate-v1','native_catalog_id':identity,'source_id':part['id'],'license':'GPL-3.0-or-later','runtime_admitted':False,'body_bounds_native_mm':[7.9,15.24,13.3],'brep_valid':True,'brep_solids':10,'brep_sha256':sha(raw),'native_points':len(native['skin']['points']),'native_lines':len(native['skin']['LOD'][0]['lines']),'mesh_vertices':len(mesh['vertices']),'mesh_triangles':len(mesh['triangles']),'capabilities':caps,'limitations':limits,'provenance':provenance,'identity_material':material,'corresponding_source_file':'green-terminal-5p08-3way-corresponding-source.zip','corresponding_source_sha256':sha(bundle)}
    out=Path(output);out.mkdir(parents=True,exist_ok=True);(out/(identity+'.mwc')).write_bytes(encoded(native));(out/(identity+'.mesh.json.gz')).write_bytes(compressed(encoded(mesh)));(out/'green-terminal-5p08-3way-mechanical-body.step.gz').write_bytes(compressed(raw));(out/'green-terminal-5p08-3way-corresponding-source.zip').write_bytes(bundle);(out/'COPYING').write_bytes((HERE/'COPYING').read_bytes());(out/'geometry-review.json').write_bytes(encoded(geometry));(out/'candidate.json').write_bytes(encoded(receipt));return receipt
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args();print(json.dumps(generate(args.output),indent=2))
