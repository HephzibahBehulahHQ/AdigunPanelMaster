"""Generate immutable, source-checked local catalogue assets; no network access."""
from pathlib import Path
import hashlib
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engines.catalogue import compile_terminal_catalogue


def build():
    original = ROOT/'catalogue/sources/wago-mapped-terminals.json'
    raw = original.read_bytes()
    provenance = json.loads(original.with_suffix('.provenance.json').read_text())
    digest = hashlib.sha256(raw).hexdigest()
    blob = hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
    if digest != provenance['local_sha256'] or blob != provenance['source_git_blob_sha1']:
        raise ValueError('Catalogue source bytes differ from the pinned provenance')
    rows = json.loads(raw)
    if len(rows) != provenance['record_count']:
        raise ValueError('Catalogue source count changed')
    context = {'repository': provenance['source_repository'], 'commit': provenance['source_commit'],
               'path': provenance['source_path'], 'blob_sha1': blob, 'file_sha256': digest}
    files = compile_terminal_catalogue(rows, context)
    identity = hashlib.sha256(json.dumps({name: hashlib.sha256(data).hexdigest() for name, data in files.items()}, sort_keys=True).encode()).hexdigest()
    output = ROOT/'.work/catalogue-native'/identity
    output.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        path = output/name
        if path.exists() and path.read_bytes() != data:
            raise ValueError('Existing immutable catalogue output differs: '+name)
        path.write_bytes(data)
    return output


if __name__ == '__main__':
    print(build())
