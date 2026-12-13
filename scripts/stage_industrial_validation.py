# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Hephzibah Behulah
"""Stage isolated admission evidence. NEVER called by production build.

This output is not a native catalogue: no C index or default bank is changed.
An explicit caller must integrate and prove native/source/3D gates separately.
"""
from pathlib import Path
import argparse,base64,json
from industrial_source_policy import checked_candidate,pinned_models

def stage(output:Path):
    output=Path(output)
    if output.exists() and any(output.iterdir()):
        raise ValueError('Industrial validation output must be an empty isolated directory')
    checked=[checked_candidate(pin) for pin in pinned_models()]
    companion={'format':'adigun-native-model-sources-v1','version':1,'models':[],'bundles':[]}
    manifest={'format':'adigun-industrial-validation-assets-v1','scope':'validation-only','production_runtime_admitted':False,'models':[]}
    output.mkdir(parents=True,exist_ok=True)
    for item in checked:
        p=item['pin'];identity=p['catalog_id'];receipt=item['receipt']
        (output/(identity+'.mwc')).write_bytes(item['native'])
        (output/(identity+'.mesh.json')).write_bytes(item['mesh'])
        companion['models'].append({'catalog_id':identity,'native_sha256':p['native_sha256'],'identity_material':receipt['identity_material'],'license':p['license'],'notice':item['notice'].decode(),'notice_sha256':p['notice_sha256'],'bundle_sha256':p['bundle_sha256']})
        companion['bundles'].append({'sha256':p['bundle_sha256'],'filename':p['bundle_file'],'byte_length':len(item['bundle']),'base64':base64.b64encode(item['bundle']).decode()})
        manifest['models'].append({**p,'runtime_admitted':False,'native_file':identity+'.mwc','mesh_file':identity+'.mesh.json','capabilities':receipt['capabilities'],'limitations':receipt['limitations'],'assessment':item['assessment']})
    raw=json.dumps(companion,separators=(',',':'),ensure_ascii=False).encode()
    if len(raw)>2*1024*1024 or sum(b['byte_length'] for b in companion['bundles'])>1024*1024:
        raise ValueError('Industrial source companion exceeds existing transport budgets')
    (output/'adigun-model-sources.json').write_bytes(raw)
    (output/'industrial-validation-assets.json').write_text(json.dumps(manifest,indent=2)+'\n')
    return manifest

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args();stage(args.output)
