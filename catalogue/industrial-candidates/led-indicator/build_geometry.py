# SPDX-License-Identifier: GPL-3.0-or-later
# Original dimensions/model: Chris Palmer 2018. Analytic adaptation: HB Elektroniker 2026.
"""Pinned round through-hole LED body, flat flange and separate real leads."""
from pathlib import Path
import ast,hashlib,json,math,re
HERE=Path(__file__).resolve().parent

def checked_sources():
    manifest=json.loads((HERE/'source-manifest.json').read_text())
    for row in manifest['files']:
        raw=(HERE/row['local']).read_bytes()
        if len(raw)!=row['bytes'] or hashlib.sha256(raw).hexdigest()!=row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=row['git_blob_sha1']:
            raise ValueError('Pinned LED source changed')
    return manifest

def parameters(family='LED5mm'):
    checked_sources()
    rows={key:ast.literal_eval(body) for key,body in re.findall(r'^(LED\d+mm)\s*=\s*(\[[^;]+\]);',(HERE/'raw/leds.scad').read_text(),re.M)}
    if set(rows)!={'LED3mm','LED5mm','LED8mm','LED10mm'} or family not in rows:
        raise ValueError('Unreviewed round LED source family')
    row=rows[family]
    if len(row)!=7 or row[0]!=family or any(type(v) not in (int,float) for v in row[1:]):
        raise ValueError('Invalid LED source tuple')
    return row

def build(family='LED5mm',lead_mm=5,*,right_angle=False,solder=False):
    if type(lead_mm) not in (int,float) or not math.isfinite(lead_mm) or not .5<=lead_mm<=50:
        raise ValueError('Reviewed lead range is0.5–50mm')
    if right_angle is not False or solder is not False:
        raise ValueError('Right-angle and solder geometry are not implemented')
    import cadquery as cq
    row=parameters(family);_,diameter,rim_d,rim_h,height,pitch,lead_t=row
    radius=diameter/2;eps=1/128
    cylinder=cq.Workplane('XY').circle(radius).extrude(height-radius)
    dome=cq.Workplane('XY').sphere(radius).translate((0,0,height-radius))
    upper=cq.Workplane('XY',origin=(0,0,height-radius)).box(diameter+2,diameter+2,radius+1,centered=(True,True,False))
    body=cylinder.union(dome.intersect(upper))
    rim=cq.Workplane('XY').circle(rim_d/2).extrude(rim_h)
    cutter=cq.Workplane('XY',origin=(radius+eps,-5,0)).box(10,10,rim_h+1,centered=(False,False,False))
    body=body.union(rim.cut(cutter))
    leads=[cq.Workplane('XY',origin=(side*pitch/2,0,-lead_mm)).box(lead_t,lead_t,lead_mm,centered=(True,True,False)).val() for side in (-1,1)]
    solids=body.val().Solids()+leads;shape=cq.Compound.makeCompound(solids)
    if len(solids)!=3 or not shape.isValid() or any(not s.isValid() for s in solids):raise ValueError('Invalid LED solids')
    b=shape.BoundingBox()
    return shape,{'family':family,'source_tuple':row,'lead_mm':lead_mm,'right_angle':False,'solder':False,'valid':True,'solids':3,'bounds_mm':{'min':[b.xmin,b.ymin,b.zmin],'max':[b.xmax,b.ymax,b.zmax],'size':[b.xlen,b.ylen,b.zlen]},'flange_flat_x_mm':radius+eps,'lead_centres_mm':[[-pitch/2,0],[pitch/2,0]],'limits':'PCB LED only; analytic smooth dome/facets; no polarity, rating, verified mounting or electrical model; runtime not admitted'}
