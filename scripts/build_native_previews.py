"""Project exact native front-view linework into local catalogue previews.

Uses the same Apache-2.0 public part files as pm_place_catalog; does not
invent manufacturer geometry, ratings, terminal positions or depth.
"""
from pathlib import Path
import hashlib
import json
import math

ROOT = Path(__file__).resolve().parents[1]
PARTS = ('Breaker2P', 'Relay', 'GreenSelectorWCollar_22mm', 'Controller_96x96mm')


def preview(name):
    source = ROOT / 'vendor/panelmaster/components/dist' / (name + '.mwc')
    raw = source.read_bytes()
    part = json.loads(raw)
    points = part['skin']['points']
    lines = part['skin']['LOD'][0]['lines']
    assert part['id'] == name and part['width'] > 0 and part['height'] > 0
    assert all(math.isfinite(p[k]) for p in points for k in ('x', 'y'))
    segments = []
    for line in lines:
        a, b = points[line['A']], points[line['B']]
        segments.append(f"M{a['x']:.5f},{a['y']:.5f}L{b['x']:.5f},{b['y']:.5f}")
    xmin, xmax = min(p['x'] for p in points), max(p['x'] for p in points)
    ymin, ymax = min(p['y'] for p in points), max(p['y'] for p in points)
    pad = max(xmax-xmin, ymax-ymin) * .06
    return {'id': name, 'widthMm': part['width'], 'heightMm': part['height'],
            'sourceSha256': hashlib.sha256(raw).hexdigest(),
            'viewBox': [xmin-pad, ymin-pad, xmax-xmin+2*pad, ymax-ymin+2*pad],
            'path': ''.join(segments), 'segmentCount': len(lines)}


def generate():
    return '/* Generated from original Apache-2.0 native parts; see notices/PanelMaster-Apache-2.0.txt. */\n' + 'globalThis.AdigunNativePreviews=' + json.dumps([preview(n) for n in PARTS], separators=(',', ':')) + ';\n'


if __name__ == '__main__':
    (ROOT / 'frontend/bridge/native-previews.js').write_text(generate())
