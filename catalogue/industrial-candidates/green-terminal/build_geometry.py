# SPDX-License-Identifier: GPL-3.0-or-later
# Original geometry/data Chris Palmer 2018/2023; analytic adaptation HB Elektroniker.
"""Source-shaped terminal geometry. No pinout/rating/runtime admission."""
from pathlib import Path
import ast,hashlib,json,re
HERE=Path(__file__).resolve().parent

def checked_sources():
 manifest=json.loads((HERE/'source-manifest.json').read_text())
 for row in manifest['files']:
  raw=(HERE/row['local']).read_bytes()
  if len(raw)!=row['bytes'] or hashlib.sha256(raw).hexdigest()!=row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=row['git_blob_sha1']:raise ValueError('Pinned terminal source changed')
 return manifest

def parameters(name='gt_5p08'):
 checked_sources();text=(HERE/'raw/green_terminals.scad').read_text();rows={}
 for key,body in re.findall(r'^(gt_\w+)\s*=\s*(\[[^;]+\]);',text,re.M):
  row=ast.literal_eval(body)
  if not isinstance(row,list) or len(row)!=17 or row[0]!=key or any(type(v) not in (int,float) for v in row[1:]):raise ValueError('Invalid source terminal tuple')
  rows[key]=row
 if set(rows)!={'gt_2p54','gt_3p5','gt_5p08','gt_6p35','gt_5x11','gt_5x17'} or name not in rows:raise ValueError('Unreviewed source family')
 return rows[name]

def hull(points):
 points=sorted(set(points))
 def cross(o,a,b):return(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
 out=[]
 for sequence in [points,list(reversed(points))]:
  half=[]
  for p in sequence:
   while len(half)>1 and cross(half[-2],half[-1],p)<=0:half.pop()
   half.append(p)
  out.extend(half[:-1])
 return out

def build(name='gt_5p08',ways=3):
 if type(ways) is not int or not 1<=ways<=12:raise ValueError('Reviewed ways range is1–12')
 import cadquery as cq
 _,pitch,depth,height,top,ledge,front_depth,back,back_depth,screw_r,front_t,box_w,box_h,setback,y,y2,tube_h=parameters(name)
 eps=1/128;box_w1=pitch-2*front_t;box_h1=ledge-2*front_t;front=y+depth/2-setback;rear=y-depth/2+1;bottom=ledge/2-box_h/2;contact_top=ledge/2+box_h/2
 profile=[(y+depth/2,0),(y+depth/2,ledge/2-box_h1/2),(y+depth/2-.5,ledge/2-box_h1/2),(front,bottom),(rear,bottom),(rear,contact_top),(front,contact_top),(y+depth/2-.5,ledge/2+box_h1/2),(y+depth/2,ledge/2+box_h1/2),(y+depth/2,ledge),(y+depth/2-front_depth,ledge),(y2+top/2,height),(y2+screw_r+eps,height),(y2+screw_r+eps,contact_top),(y2-screw_r-eps,contact_top),(y2-screw_r-eps,height),(y2-top/2,height),(y-depth/2+back_depth,back),(y-depth/2,back),(y-depth/2,0)]
 profile=[p for i,p in enumerate(profile) if not i or p!=profile[i-1]]
 shell=cq.Workplane('XZ').polyline(profile).close().extrude(pitch/2,both=True)
 socket=cq.Workplane('XY',origin=(y2,0,contact_top)).rect(2*screw_r+.1,pitch).circle(screw_r).extrude(height-contact_top)
 shell=shell.union(socket)
 # The source hull joins a1mm entrance rectangle to a4mm internal rectangle.
 entrance=hull([(y+depth/2+sx*w/2,sy*h/2) for w,h in [(1,box_w1),(4,box_w)] for sx in [-1,1] for sy in [-1,1]])
 def horizontal(h):
  outer=cq.Workplane('XY').center(y,0).rect(depth,pitch).extrude(h)
  inner=cq.Workplane('XY').center(y+1,0).rect(depth,box_w).extrude(h)
  funnel=cq.Workplane('XY').polyline(entrance).close().extrude(h)
  return outer.cut(inner).cut(funnel)
 for h,x in [(ledge,0),(back,-10)]:
  clip=cq.Workplane('XY',origin=(x,-5,0)).box(10,10,h,centered=(False,False,False))
  shell=shell.union(horizontal(h).intersect(clip))
 if tube_h:
  tube=cq.Workplane('XY',origin=(y2,0,height)).circle(top/2).circle(screw_r).extrude(tube_h-height)
  clip=cq.Workplane('XY',origin=(y2,0,height)).box(10,pitch,tube_h-height,centered=(True,True,False));shell=shell.union(tube.intersect(clip))
 # Exact source unthreaded head/slot, contact-box walls/back and rectangular pin.
 screw=cq.Workplane('XY',origin=(y2,0,height-2.5)).circle(screw_r).extrude(2)
 slot=cq.Workplane('XY',origin=(y2,0,height-1.5)).rect(10,screw_r/4).extrude(1);screw=screw.cut(slot)
 contact=cq.Workplane('YZ',origin=(rear,0,ledge/2)).rect(box_w,box_h).rect(box_w-.1,box_h-.1).extrude(front-rear)
 end=cq.Workplane('XY',origin=(rear,0,ledge/2)).box(1,box_w,box_h);contact=contact.union(end)
 pin=cq.Workplane('XY',origin=(0,0,-1.65)).box(.44,.75,3.3)
 housings=None;solids=[]
 for i in range(ways):
  offset=i*pitch-ways*pitch/2+pitch/2;part=shell.translate((0,offset,0));housings=part if housings is None else housings.union(part)
  for metal in [screw,contact,pin]:solids.extend(metal.translate((0,offset,0)).val().Solids())
 solids.extend(housings.val().Solids());shape=cq.Compound.makeCompound(solids)
 if not shape.isValid() or any(not s.isValid() for s in solids):raise ValueError('Invalid terminal BRep')
 b=shape.BoundingBox();review={'family':name,'ways':ways,'pitch_mm':pitch,'source_tuple':parameters(name),'solids':len(solids),'valid':True,'bounds_mm':{'min':[b.xmin,b.ymin,b.zmin],'max':[b.xmax,b.ymax,b.zmax],'size':[b.xlen,b.ylen,b.zlen]},'source_eps_mm':eps,'solder':'Omitted: source default has no $solder value','limits':'Community analytic mechanical adaptation; smooth BRep circles replace source polygonal circles. No pin names, ratings, verified manufacturer fit or electrical model.'}
 return shape,review

if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser();p.add_argument('--output',type=Path,required=True);p.add_argument('--family',default='gt_5p08');p.add_argument('--ways',type=int,default=3);a=p.parse_args();body,review=build(a.family,a.ways);a.output.mkdir(parents=True,exist_ok=True);body.exportStep(str(a.output/'terminal-candidate.step'));(a.output/'geometry-review.json').write_text(json.dumps(review,indent=2)+'\n');print(json.dumps(review))
