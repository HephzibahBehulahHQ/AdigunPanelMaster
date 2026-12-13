"""Independent standard-library check of the actual browser native project download."""
from pathlib import Path
import json
import zipfile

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
print('PASS: Python ZIP/JSON reader independently verifies original native source files and saved transform')
