# SPDX-License-Identifier: GPL-3.0-or-later
"""Review one pinned KiCad PCB relay; no runtime or electrical admission."""
from pathlib import Path
import hashlib
import importlib.util
import json
import ast
import re

HERE = Path(__file__).resolve().parent
FAMILY = 'Relay_SPDT_SANYOU_SRD_Series_Form_C'


def checked_parameters():
    manifest = json.loads((HERE / 'source-manifest.json').read_text())
    for row in manifest['files']:
        raw = (HERE / row['local']).read_bytes()
        blob = b'blob ' + str(len(raw)).encode() + b'\0' + raw
        if (len(raw) != row['bytes'] or hashlib.sha256(raw).hexdigest() != row['sha256']
                or hashlib.sha1(blob).hexdigest() != row['git_blob_sha1']):
            raise ValueError('Pinned relay source changed')
    # This pinned row contains only scalar values and Python-compatible lists.
    # Parse that reviewed subset rather than executing or accepting general YAML.
    text = (HERE / 'upstream/cq_parameters.yaml').read_text()
    block = re.search(r'^' + re.escape(FAMILY) + r':\n(.*?)(?=^\S|\Z)', text, re.M | re.S).group(1)
    pins = re.search(r'^  pin: (\[.*?^  \])', block, re.M | re.S)
    params = {'pin': ast.literal_eval(pins.group(1))}
    block = block[:pins.start()] + block[pins.end():]
    for key, value in re.findall(r'^  (\w+): (.+)$', block, re.M):
        if value == 'null':
            params[key] = None
        else:
            try:
                params[key] = ast.literal_eval(value)
            except (ValueError, SyntaxError):
                if not re.fullmatch(r'[A-Za-z0-9_. -]+', value):
                    raise ValueError('Unreviewed relay source scalar')
                params[key] = value
    if (params['model_name'] != FAMILY or params['pintype'] != 'tht'
            or params['show_top'] != 0 or len(params['pin']) != 5):
        raise ValueError('Unreviewed relay configuration')
    return params


def build():
    params = checked_parameters()
    import cadquery as cq
    spec = importlib.util.spec_from_file_location('pinned_relay_geometry', HERE / 'upstream/relay_tht.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    housing = module.make_case(params).val()
    pins = module.make_pins_tht(params).val()
    # show_top=0 emits an upstream hidden placeholder, not an actual part.
    # Do not call or export make_case_top for this reviewed configuration.
    solids = housing.Solids() + pins.Solids()
    shape = cq.Compound.makeCompound(solids)
    if len(housing.Solids()) != 1 or len(pins.Solids()) != 5:
        raise ValueError('Expected one housing and five source pins')
    if not shape.isValid() or any(not solid.isValid() for solid in solids):
        raise ValueError('Invalid relay solids')
    bounds = shape.BoundingBox()
    return shape, {
        'family': FAMILY,
        'valid': True,
        'solids': len(solids),
        'housing_solids': 1,
        'pin_solids': 5,
        'bounds_mm': {
            'min': [bounds.xmin, bounds.ymin, bounds.zmin],
            'max': [bounds.xmax, bounds.ymax, bounds.zmax],
            'size': [bounds.xlen, bounds.ylen, bounds.zlen],
        },
        'source_parameters': params,
        'excluded': 'Unused hidden show_top=0 placeholder',
        'runtime_admitted': False,
        'limits': 'PCB mechanical source only; no verified pin roles, ratings, mounting or electrical model',
    }


if __name__ == '__main__':
    _, report = build()
    print(json.dumps(report, indent=2))
