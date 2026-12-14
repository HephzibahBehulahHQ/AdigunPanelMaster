"""Compile only locally pinned QET assets; no network or QET program needed."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engines.qet_symbols import compile_local_bank, UNITS, digest
from engines.qet_schematic import render_svg, connection_report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', type=Path, default=ROOT/'.work/qet-symbols')
    args = parser.parse_args()
    out = args.output_dir
    out.mkdir(parents=True, exist_ok=True)
    bank = compile_local_bank(ROOT/'catalogue/qet-symbols')
    (out/'qet-symbol-bank.json').write_text(json.dumps(bank, ensure_ascii=False, indent=2)+'\n')
    psu = next(d for d in bank['definitions'] if d['names'].get('en')=='ABL8RPS24100')
    wago = next(d for d in bank['definitions'] if 'wago' in d['identity_material']['source']['path'])
    one, two, wire = [str(uuid.UUID(int=i, version=4)) for i in [1, 2, 3]]
    document = {'kind': 'adigun-schematic-document', 'version': 1, 'units': UNITS,
                'view_box': [0, 0, 1000, 600], 'instances': [
                    {'id': one, 'definition_id': psu['id'], 'x': 200, 'y': 200, 'rotation_deg': 0, 'label': 'PS1'},
                    {'id': two, 'definition_id': wago['id'], 'x': 500, 'y': 200, 'rotation_deg': 0, 'label': 'SP1'}],
                'connections': [{'id': wire,
                    'a': {'instance_id': one, 'terminal_id': psu['terminals'][0]['id']},
                    'b': {'instance_id': two, 'terminal_id': wago['terminals'][0]['id']}, 'waypoints': []}]}
    # This is an explicit drawing demonstration, not reviewed wiring correctness.
    (out/'connected-source-example.json').write_text(json.dumps(document, ensure_ascii=False, indent=2)+'\n')
    (out/'connected-source-example.svg').write_text(render_svg(document, bank))
    (out/'connected-source-example-connectivity.json').write_text(json.dumps(connection_report(document, bank), ensure_ascii=False, indent=2)+'\n')
    gallery = {'kind': 'adigun-schematic-document', 'version': 1, 'units': UNITS,
               'view_box': [0, 0, 2000, max(900, ((len(bank['definitions'])+3)//4)*430+40)], 'instances': [], 'connections': []}
    for i, definition in enumerate(bank['definitions']):
        gallery['instances'].append({'id': str(uuid.UUID(int=i+100, version=4)), 'definition_id': definition['id'],
            'x': (i%4)*500+100, 'y': (i//4)*430+100, 'rotation_deg': 0, 'label': f'SOURCE-{i+1}'})
    (out/'source-gallery.svg').write_text(render_svg(gallery, bank))
    (out/'source-gallery.json').write_text(json.dumps(gallery, ensure_ascii=False, indent=2)+'\n')
    manifest = {'format': 'adigun-qet-generation-receipt-v1', 'scope': 'Exact selected source glyphs/ports and explicit schematic connections only; no physical scale, ratings or simulation',
                'definitions': len(bank['definitions']), 'connected_symbol_definitions': sum(bool(d['terminals']) for d in bank['definitions']),
                'unscaled_graphic_definitions': sum(not d['terminals'] for d in bank['definitions']),
                'source_terminal_count': sum(len(d['terminals']) for d in bank['definitions']),
                'physical_cad_models': 0, 'device_simulation_models': 0, 'bank_sha256': digest(bank),
                'files': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.iterdir()) if p.is_file() and p.name!='generation-receipt.json'}}
    (out/'generation-receipt.json').write_text(json.dumps(manifest, indent=2)+'\n')
    print(f'Generated {manifest["definitions"]} attributed definitions ({manifest["connected_symbol_definitions"]} with actual ports, {manifest["unscaled_graphic_definitions"]} unscaled references). No model readiness claim.')


if __name__ == '__main__':
    main()
