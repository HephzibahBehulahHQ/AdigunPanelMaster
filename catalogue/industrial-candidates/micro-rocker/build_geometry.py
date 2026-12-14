# SPDX-License-Identifier: GPL-3.0-or-later
# Original geometry/data Chris Palmer 2018; analytic BRep adaptation HB 2026.
"""Pinned micro rocker, curved actuator and two complete perforated spades."""
import ast
import hashlib
import json
import math
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent


def parameters():
    manifest = json.loads((HERE / 'source-manifest.json').read_text())
    for row in manifest['files']:
        raw = (HERE / row['local']).read_bytes()
        if (len(raw) != row['bytes'] or hashlib.sha256(raw).hexdigest() != row['sha256']
                or hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() != row['git_blob_sha1']):
            raise ValueError('Pinned rocker source changed')
    spade_text = (HERE / 'raw/spades.scad').read_text()
    rocker_text = (HERE / 'raw/rockers.scad').read_text()

    def literal(name, text, substitutions=None):
        match = re.search(r'^' + re.escape(name) + r'\s*=\s*(\[.*?\]);', text, re.M | re.S)
        if not match:
            raise ValueError('Missing reviewed source tuple')
        value = match.group(1)
        for key, replacement in (substitutions or {}).items():
            value = re.sub(r'\b' + re.escape(key) + r'\b', repr(replacement), value)
        return ast.literal_eval(value)

    spade = literal('spade3p5', spade_text)
    spades = literal('micro_spades', rocker_text, {'spade3p5': spade})
    rocker = literal('micro_rocker', rocker_text, {'micro_spades': spades})
    if len(rocker) != 14 or rocker[0] != 'micro_rocker' or len(spades) != 2 or len(spade) != 5:
        raise ValueError('Unreviewed rocker configuration')
    if not re.search(r'^eps\s*=\s*1/128\s*;', (HERE / 'raw/global_defs.scad').read_text(), re.M):
        raise ValueError('Unreviewed source epsilon')
    return rocker


def build():
    import cadquery as cq
    row = parameters()
    _, _, slot_w, slot_h, flange_w, flange_h, flange_t, width, height, depth, bezel, pivot, button, spades = row
    eps = 1 / 128

    def rounded_box(w, h, d, z=0):
        return cq.Workplane('XY').box(w, h, d, centered=(True, True, False)).edges('|Z').fillet(.5).translate((0, 0, z))

    actuator_w = flange_w - 2 * bezel - .2
    actuator_h = flange_h - 2 * bezel - .2
    radius = math.hypot(actuator_h / 2, flange_t - pivot)
    y = button + flange_t - pivot
    x = math.sqrt(radius * radius - y * y)
    radius2 = ((actuator_h / 2 + x) ** 2 + button ** 2) / (2 * button)
    flange = rounded_box(flange_w, flange_h, flange_t).cut(
        cq.Workplane('XY', origin=(0, 0, -1)).box(actuator_w + .2, actuator_h + .2, flange_t + 2, centered=(True, True, False)))
    housing = rounded_box(width, height, depth + eps, -depth).union(flange)
    actuator = cq.Workplane('YZ', origin=(0, 0, pivot)).circle(radius).extrude(actuator_w / 2, both=True).cut(
        cq.Workplane('YZ', origin=(0, actuator_h / 2, flange_t + radius2)).circle(radius2).extrude(actuator_w / 2 + 1, both=True))
    pins = []
    pin_reviews = []
    for specification, length, px, py, rotation in spades:
        narrow_l, w, t, hole, shank_w = specification
        shank_l = length - narrow_l
        chamfer = w / 4
        if shank_l <= 0 or rotation != 0:
            raise ValueError('Unreviewed spade placement')
        outline = [(-shank_w / 2, 0), (shank_w / 2, 0), (shank_w / 2, shank_l),
                   (w / 2, shank_l), (w / 2, length - chamfer), ((w - chamfer) / 2, length),
                   (-(w - chamfer) / 2, length), (-w / 2, length - chamfer),
                   (-w / 2, shank_l), (-shank_w / 2, shank_l)]
        # A single centred extrusion avoids an artificial middle seam from two
        # opposing extrusions while retaining the source's full plate thickness.
        pin = cq.Workplane('XZ').polyline(outline).close().extrude(t).translate((0, t / 2, 0)).cut(
            cq.Workplane('XZ').center(0, shank_l + narrow_l / 2).circle(hole / 2).extrude(t + 2).translate((0, (t + 2) / 2, 0)))
        pin = pin.rotate((0, 0, 0), (1, 0, 0), 180).translate((px, py, -depth))
        pins.append(pin.val())
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))) / 2
        pin_reviews.append({'hole_diameter_mm': hole, 'expected_volume_mm3': (area - math.pi * (hole / 2) ** 2) * t,
                            'hole_centre_source_mm': [px, py, -depth - shank_l - narrow_l / 2]})
    solids = housing.val().Solids() + actuator.val().Solids() + pins
    shape = cq.Compound.makeCompound(solids)
    if len(solids) != 4 or not shape.isValid() or any(not solid.isValid() for solid in solids):
        raise ValueError('Invalid rocker source solids')
    b = shape.BoundingBox()
    return shape, {'family': row[0], 'source_tuple': row, 'valid': True, 'solids': 4,
                   'bounds_mm': {'min': [b.xmin, b.ymin, b.zmin], 'max': [b.xmax, b.ymax, b.zmax], 'size': [b.xlen, b.ylen, b.zlen]},
                   'actuator_radii_mm': [radius, radius2], 'spades': pin_reviews,
                   'source_panel_slot_mm': [slot_w, slot_h], 'runtime_admitted': False,
                   'limits': 'Smooth analytic adaptation of community source; source housing/actuator overlap retained. No clips, manufacturer-exact fit, verified cutout, rating, terminal roles or electrical model.'}


if __name__ == '__main__':
    _, review = build()
    print(json.dumps(review, indent=2))
