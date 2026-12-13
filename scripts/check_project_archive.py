"""Independent standard-library check of the actual browser native project download."""
from pathlib import Path
import json
import zipfile
import hashlib
import uuid

path=Path(__file__).resolve().parents[1]/'.work/native-roundtrip.zip'
with zipfile.ZipFile(path) as archive:
    assert archive.testzip() is None
    assert {'project.mwa','MetalCabinet_500x600.mwt','Breaker2P.mwc'} <= set(archive.namelist())
    assembly=json.loads(archive.read('project.mwa'))
    assert assembly['version']==1
    assert assembly['template']=='MetalCabinet_500x600.mwt'
    parts=[s for tree in assembly['surface_trees'] for s in tree['surfaces']]
    part=next(s for s in parts if s['id']=='Breaker2P')
    assert part['pos']=={'x':25,'y':40}
    assert part['rotation']==90
    assert abs(part['size']['w']-35.4)<0.0001
    assert abs(part['size']['h']-86.3)<0.0001
    root=Path(__file__).resolve().parents[1]
    for name in ['Breaker2P.mwc','MetalCabinet_500x600.mwt']:
        assert archive.read(name)==(root/'vendor/panelmaster/components/dist'/name).read_bytes()
    source=json.loads(archive.read('Breaker2P.mwc'))
    assert source['id']=='Breaker2P' and source['version']==0
    metadata=json.loads(archive.read('adigun-identities.json'))
    assert metadata['kind']=='adigun-native-identities' and metadata['version']==1
    native_names=set(archive.namelist())-{'adigun-identities.json'}
    assert set(metadata['native_files_sha256'])==native_names
    for name in native_names:
        assert hashlib.sha256(archive.read(name)).hexdigest()==metadata['native_files_sha256'][name]
    expected={(index,s['name'],s['id']) for index,t in enumerate(assembly['surface_trees']) for s in t['surfaces']}
    actual={(row['tree_index'],row['surface_name'],row['catalog_id']) for row in metadata['instances']}
    assert actual==expected and len(actual)==len(metadata['instances'])
    assert len({row['uuid'] for row in metadata['instances']})==len(metadata['instances'])
    assert all(uuid.UUID(row['uuid']).version==4 for row in metadata['instances'])
    report_bytes=archive.read('adigun-binding-report.json')
    assert report_bytes==(root/'.work/review-first.design-report.json').read_bytes()
    from schemas.electrical import ElectricalDesign
    design_bytes=archive.read('adigun-electrical-design.json')
    assert design_bytes==(root/'.work/review-first.design.json').read_bytes()
    design=ElectricalDesign.model_validate_json(design_bytes)
    report=json.loads(report_bytes)
    assert report['graph_sha256']==design.bindings.graph_sha256
    assert report['format']=='adigun-native-binding-report-v2' and report['units']=='mm'
    assert report['bindings'][0]['instance_uuid'] in {row['uuid'] for row in metadata['instances']}
    with zipfile.ZipFile(root/'.work/native-only-roundtrip.zip') as native_only:
        assert 'adigun-binding-report.json' not in native_only.namelist()
        assert 'adigun-electrical-design.json' not in native_only.namelist()
        for name in ['project.mwa','Breaker2P.mwc','MetalCabinet_500x600.mwt']:
            assert native_only.read(name)==archive.read(name)
print('PASS: Python ZIP/JSON reader independently verifies original native source files and saved transform')
