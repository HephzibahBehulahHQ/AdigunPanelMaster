"""Index a pinned, independently stored QElectroTech collection without inventing models."""
from pathlib import Path
import hashlib
import json
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'catalogue/qelectrotech/upstream'
REVISION='661f5e9ce5caa76277cafd3ebf0e0320fc4af229'


def index():
    parts=[]
    rejected=[]
    for path in sorted(SOURCE.rglob('*.elmt')):
        raw=path.read_bytes()
        relative=path.relative_to(SOURCE).as_posix()
        try:
            if b'<!ENTITY' in raw.upper() or b'<!DOCTYPE' in raw.upper():
                raise ValueError('DTD/entity declarations not accepted')
            root=ET.fromstring(raw)
            if root.tag!='definition':raise ValueError('Unexpected element root')
            names={n.get('lang'):''.join(n.itertext()).strip() for n in root.findall('./names/name') if n.get('lang')}
            terminals=[dict(t.attrib) for t in root.findall('./description/terminal')]
            parts.append({'path':relative,'sha256':hashlib.sha256(raw).hexdigest(),
                          'category':relative.split('/')[0], 'names':names,
                          'drawing_bounds':{k:root.get(k) for k in ('width','height','hotspot_x','hotspot_y')},
                          'terminals':terminals,
                          'simulation_model':None,'physical_model':None})
        except (ET.ParseError,ValueError) as error:
            rejected.append({'path':relative,'reason':str(error),'sha256':hashlib.sha256(raw).hexdigest()})
    return {'format':'adigun-qet-source-index-v1','source_repository':'https://github.com/qelectrotech/qelectrotech-elements',
            'source_commit':REVISION,'source_license':'ELEMENTS.LICENSE',
            'units':'qelectrotech-drawing-units-not-physical-mm',
            'scope':'Original schematic geometry and declared drawing terminals; no inferred physical CAD or electrical simulation',
            'total_element_files':len(parts)+len(rejected),'indexed_elements':len(parts),
            'electrical_elements':sum(p['category']=='10_electric' for p in parts),
            'rejected':rejected,'parts':parts}


if __name__=='__main__':
    value=index()
    (SOURCE.parent/'index.json').write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')
    print(json.dumps({k:v for k,v in value.items() if k!='parts'},indent=2))
