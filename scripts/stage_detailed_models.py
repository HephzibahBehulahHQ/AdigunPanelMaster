"""Stage checked detailed models for the native/web build without a CAD SDK.

This copies only strict native profiles/index into the MEMFS preload directory;
3D meshes/provenance/licence remain public local static files. No network calls.
"""
from __future__ import annotations
import gzip
import hashlib
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
GENERATED = ROOT/'catalogue/detailed-models/generated'


def stage_detailed_models(web_output: Path, preload_output: Path):
    report = json.loads((GENERATED/'detailed-models.json').read_text())
    if report['format'] != 'adigun-detailed-catalogue-v1':
        raise ValueError('Unsupported detailed bank')
    web_output, preload_output = Path(web_output), Path(preload_output)
    web_output.mkdir(parents=True, exist_ok=True)
    preload_output.mkdir(parents=True, exist_ok=True)
    for part in report['parts']:
        identity = part['native_catalog_id']
        if len(identity) != 51 or not identity.startswith('APM_DETAIL_') or any(c not in '0123456789abcdef' for c in identity[11:]):
            raise ValueError('Invalid native ID')
        if part['native_file'] != identity+'.mwc' or part['mesh_file'] != identity+'.mesh.json' or part['mesh_source_file'] != identity+'.mesh.json.gz':
            raise ValueError('Unsafe detailed file mapping')
        native = (GENERATED/part['native_file']).read_bytes()
        packed = (GENERATED/part['mesh_source_file']).read_bytes()
        if hashlib.sha256(native).hexdigest() != part['native_sha256'] or hashlib.sha256(packed).hexdigest() != part['mesh_source_sha256']:
            raise ValueError('Checked detailed asset changed')
        raw = gzip.decompress(packed)
        if len(raw)>16*1024*1024 or hashlib.sha256(raw).hexdigest() != part['mesh_sha256']:
            raise ValueError('Detailed mesh hash mismatch')
        (preload_output/part['native_file']).write_bytes(native)
        (web_output/part['mesh_file']).write_bytes(raw)
    shutil.copy2(GENERATED/'native-index.json', preload_output/'native-index.json')
    for name in ['detailed-models.json', 'CC-BY-3.0.txt', 'source-manifest.json']:
        shutil.copy2(GENERATED/name, web_output/('detailed-'+name if name != 'detailed-models.json' else name))
    return preload_output
