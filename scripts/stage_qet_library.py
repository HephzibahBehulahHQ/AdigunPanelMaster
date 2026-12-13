"""Package the local attributed collection in bounded lazy-load groups."""
from pathlib import Path
import gzip
import hashlib
import json
import shutil

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'catalogue/qelectrotech'
MAX_CHUNK=2*1024*1024


def encoded(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()


def stage(target):
    target=Path(target)
    target.mkdir(parents=True,exist_ok=True)
    source=json.loads((BASE/'index.json').read_text())
    entries=[]
    group=[]
    size=0
    chunks=[]

    def flush():
        nonlocal group,size
        if not group:return
        name=f'qet-group-{len(chunks):03d}.json.gz'
        raw=encoded({'format':'adigun-qet-source-group-v1','parts':group})
        if len(raw)>MAX_CHUNK:raise ValueError('QET group exceeds decompression budget')
        packed=gzip.compress(raw,mtime=0)
        (target/name).write_bytes(packed)
        chunks.append({'file':name,'sha256':hashlib.sha256(packed).hexdigest(),'bytes':len(packed),'uncompressed_bytes':len(raw)})
        group=[]
        size=0

    for part in source['parts']:
        raw=(BASE/'upstream'/part['path']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=part['sha256']:raise ValueError('QET source fingerprint mismatch')
        value={'path':part['path'],'sha256':part['sha256'],'xml':raw.decode('utf-8')}
        length=len(encoded(value))
        if length>MAX_CHUNK-1024:raise ValueError('Single element exceeds decompression budget')
        if group and (len(group)>=64 or size+length>MAX_CHUNK-1024):flush()
        entries.append({'path':part['path'],'sha256':part['sha256'],'names':part['names'],'category':part['category'],'chunk':len(chunks),'entry':len(group),'terminals':len(part['terminals'])})
        group.append(value)
        size+=length+1
    flush()
    payload={'format':'adigun-qet-browser-index-v1','source_commit':source['source_commit'],'units':source['units'],'parts':entries,'chunks':chunks,'attribution':'QElectroTech contributors and authors named in original elements; CC-BY-3.0 collection terms. No ML training.','license':'qet-ELEMENTS.LICENSE.txt','max_group_bytes':MAX_CHUNK}
    raw=encoded(payload)
    (target/'qet-index.json.gz').write_bytes(gzip.compress(raw,mtime=0))
    shutil.copy2(BASE/'upstream/ELEMENTS.LICENSE',target/'qet-ELEMENTS.LICENSE.txt')
    return {'parts':len(entries),'chunks':len(chunks),'index_bytes':len(raw),'compressed_index_bytes':(target/'qet-index.json.gz').stat().st_size,'total_bytes':sum(c['bytes'] for c in chunks)}


if __name__=='__main__':
    import sys
    print(json.dumps(stage(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.work/qet-runtime'),indent=2))
