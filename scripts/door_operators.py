"""PanelMaster layout symbols. Nominal 22 mm holes, 30 mm face.
No supplier, contact assignment, electrical rating or drilling tolerance implied.
"""
import json
from math import cos, sin, tau
from pathlib import Path

PROFILES = {'Start': (0, 149, 83), 'Stop': (215, 43, 48),
            'Reset': (231, 154, 0), 'Pilot': (33, 187, 97)}

def circle(radius):
    return [dict(x=round(radius*cos(tau*i/32), 5), y=round(radius*sin(tau*i/32), 5)) for i in range(32)]

def profile(name, color):
    points, lines = [], []
    for radius in (15, 13, 10, 7) if name == 'Pilot' else (15, 13, 10):
        base = len(points)
        points.extend(circle(radius))
        lines.extend(dict(A=base+i, B=base+(i+1)%32) for i in range(32))
    return dict(version=0, type=0, id='PM_'+name+'_22', width=30, height=30,
                origin=dict(x=0,y=0), cutout=circle(11),
                skin=dict(tint=dict(zip('rgb',color)),points=points,LOD=[dict(zoom=0,lines=lines)]))

if __name__ == '__main__':
    dest = Path(__file__).resolve().parents[1]/'frontend/bridge'
    for name,color in PROFILES.items():
        part=profile(name,color)
        (dest/(part['id']+'.mwc')).write_text(json.dumps(part,separators=(',',':'))+'\n')
