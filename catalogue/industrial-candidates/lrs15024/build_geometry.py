# SPDX-License-Identifier: GPL-3.0-or-later
# Original parameter/geometry source Chris Palmer, NopSCADlib 2018.
# Standalone analytic BRep adaptation HB Elektroniker 2026.
"""Mechanical source candidate only. Not a runtime/terminal/electrical admission."""
from pathlib import Path
import argparse, ast, hashlib, json, math, operator, re
HERE=Path(__file__).resolve().parent
OPS={ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.Div:operator.truediv}
def literal(text,names=None):
    names=names or {}
    def walk(v):
        if isinstance(v,ast.Constant) and isinstance(v.value,(int,float,str,bool)):return v.value
        if isinstance(v,ast.List):return [walk(x) for x in v.elts]
        if isinstance(v,ast.Name) and v.id in names:return names[v.id]
        if isinstance(v,ast.UnaryOp) and isinstance(v.op,ast.USub):return -walk(v.operand)
        if isinstance(v,ast.BinOp) and type(v.op) in OPS:return OPS[type(v.op)](walk(v.left),walk(v.right))
        raise ValueError('Unreviewed source expression: '+ast.dump(v))
    return walk(ast.parse(re.sub(r'\btrue\b','True',re.sub(r'\bfalse\b','False',text)),mode='eval').body)
def assignment(raw,name):
    found=re.search(r'^'+re.escape(name)+r'\s*=\s*(.*?);',raw,re.S|re.M)
    if not found:raise ValueError('Source assignment missing: '+name)
    return re.sub(r'//[^\n]*','',found.group(1)).strip()
def checked():
    manifest=json.loads((HERE/'source-manifest.json').read_text())
    for row in manifest['files']:
        raw=(HERE/row['local']).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=row['sha256'] or hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=row['git_blob_sha1']:raise ValueError('Source hash changed: '+row['path'])
    raw=(HERE/'raw/psus.scad').read_text();screws=(HERE/'raw/screws.scad').read_text();p=json.loads((HERE/'parameters.json').read_text())
    pilot=literal(assignment(screws,'M3_tap_radius'));clearance=literal(assignment(screws,'M3_clearance_radius'))
    terminal=literal(assignment(raw,'mw_terminals'))
    source=literal(assignment(raw,'LRS_150_24'),{'M3_pan_screw':'M3_pan_screw','M3_clearance_radius':clearance,'mw_terminals':terminal})
    screw=literal(assignment(screws,'M3_pan_screw'),{'hs_pan':'hs_pan','M3_washer':'M3_washer','M3_nut':'M3_nut','M3_tap_radius':pilot,'M3_clearance_radius':clearance})
    if source[2:5]!=p['bounds'] or source[8:10]!=[p['left_bay'],p['right_bay']] or source[10]!=p['terminal_descriptor'] or [f[1] for f in source[12]]!=p['face_thickness']:raise ValueError('Source/parameter mismatch')
    if [screw[4],screw[5]]!=[p['M3_pan_head']['diameter'],p['M3_pan_head']['height']] or pilot!=p['mounting_pilot_radius']:raise ValueError('Fastener mismatch')
    global_defs=(HERE/'raw/global_defs.scad').read_text();eps=literal(assignment(global_defs,'eps'))
    washer=literal(assignment((HERE/'raw/washers.scad').read_text(),'M3_washer'),{'M3_penny_washer':'M3_penny_washer'})
    return source,pilot,screw,washer,eps

def grill(width,height,hole=4.5,gap=1.5):
    nx=math.floor(width/(hole+gap))+1;ny=math.floor(height/((hole+gap)*math.cos(math.pi/6)))+1
    return [(-width/2+(x+.5+(y%2)/2)*width/nx,-height/2+(y+.5)*height/ny) for y in range(ny) for x in range(nx-y%2)]

def build():
    import cadquery as cq
    source,pilot,screw,washer,eps=checked();l,w,h=source[2:5];left,right=source[8:10];faces=source[12];parts=[];proof=[]
    rotations=[(180,0,0),(0,0,0),(90,0,-90),(90,0,90),(90,0,0),(-90,0,0)]
    distances=[h/2,h/2,l/2-left,l/2-right,w/2,w/2]
    def box(x,y,z,at=(0,0,0)):return cq.Workplane('XY').box(x,y,z,centered=(False,False,False)).val().translate(at)
    for i,face in enumerate(faces):
        holes,t,cutouts=face[:3];xw=[l,l-left-right,w,w,l,l-left-right][i];yw=[w,w,h,h,h,h][i];xo=[0,left/2-right/2,0,0,0,left/2-right/2][i]
        if any(face[4:]):raise ValueError('Unsupported additional face feature')
        shape=cq.Workplane('XY').rect(xw,yw).extrude(t).val().translate((0,0,-t));cutters=[]
        for poly in cutouts:cutters.append(cq.Workplane('XY').polyline([tuple(p) for p in poly]).close().extrude(t+2*eps).val().translate((0,0,-t-eps)))
        for hole in holes:
            if len(hole)!=2:raise ValueError('Unreviewed hole slot')
            cutters.append(cq.Solid.makeCylinder(pilot,t+2*eps,cq.Vector(hole[0],hole[1],-t-eps)))
        grid=[]
        if len(face)>3 and face[3]:
            if face[3] is not True:raise ValueError('Unreviewed grill configuration')
            mx1=mx2=6;my1=0 if i==1 and len(faces[5])>3 and faces[5][3] else 6;my2=0 if i==5 and len(faces[1])>3 and faces[1][3] else 6
            grid=[(x+(mx1-mx2)/2,y+(my2-my1)/2) for x,y in grill(xw-mx1-mx2,yw-my1-my2)]
            cutters.extend(cq.Solid.makeCylinder(2.25,t+2*eps,cq.Vector(x,y,-t-eps)) for x,y in grid)
        if cutters:shape=shape.cut(*cutters).clean()
        shape=shape.translate((xo,0,distances[i]));rx,ry,rz=rotations[i]
        for axis,angle in [((1,0,0),rx),((0,1,0),ry),((0,0,1),rz)]:
            if angle:shape=shape.rotate((0,0,0),axis,angle)
        shape=shape.translate((0,0,h/2))
        if not shape.isValid() or shape.Volume()<=0:raise ValueError('Invalid source face '+str(i))
        parts.append(shape);proof.append({'face':i,'thickness_mm':t,'source_holes':holes,'cutout_polygons':cutouts,'grill_centres_local_mm':grid,'volume_mm3':shape.Volume()});print('Verified source face',i,'grill holes',len(grid),flush=True)
    # The source terminal block's moulded base, rear wall and eight curved dividers.
    ways,offset,tb=source[10];pitch,div,dh,depth,bh,well=tb;tl=pitch*ways+div;z=faces[2][2][0][2][1]+h/2
    polymer=box(depth,tl,bh,(0,-tl,0)).fuse(box(depth-well,tl,dh,(well,-tl,0)))
    profile=cq.Workplane('XZ').moveTo(0,0).lineTo(depth,0).lineTo(depth,dh).lineTo(2,dh).threePointArc((2-2/math.sqrt(2),dh-2+2/math.sqrt(2)),(0,dh-2)).close().extrude(div).val()
    polymer=polymer.fuse(*[profile.translate((0,i*pitch+div-tl,0)) for i in range(ways+1)]).clean();terminal_at=(-l/2,w/2-offset,z);parts.append(polymer.translate(terminal_at))
    head_radius=screw[4]/2;head_height=screw[5]
    def fastener(at):
        head=cq.Workplane('XY').circle(head_radius).extrude(head_height).edges('>Z').fillet(head_height/2).val();socket=.6*head_radius;floor=head_height/2+2*eps
        cross=box(2*socket,1,head_height,(-socket,-.5,floor)).fuse(box(1,2*socket,head_height,(-.5,-socket,floor)))
        head=head.cut(cross.intersect(cq.Solid.makeCylinder(socket,head_height,cq.Vector(0,0,floor))));shaft=cq.Solid.makeCylinder(screw[3]/2-eps,8,cq.Vector(0,0,-8))
        return head.fuse(shaft).clean().translate(at)
    terminal_centres=[];back=depth-well;cd=well-back;cw=pitch-div
    for i in range(ways):
        origin=(terminal_at[0],terminal_at[1]-tl+i*pitch+div,terminal_at[2]+bh)
        metal=box(cd,cw-2,.4,(back,1,0)).fuse(box(cw,cw,1.6,(back+cd/2-cw/2,0,0))).clean();parts.append(metal.translate(origin))
        centre=(origin[0]+back+cd/2,origin[1]+cw/2,origin[2]+1.6);terminal_centres.append(centre);parts.append(fastener(centre))
    # Bare source board and corner notch; no invented electronic parts or labels.
    ft,bt,rt,lt=faces[4][1],faces[5][1],faces[3][1],faces[2][1];px=l-right-rt;py=w-ft-bt
    board=cq.Workplane('XY').rect(px,py).extrude(1.6).val();board=board.cut(box(16,16,2,(-px/2-8,-py/2-8,-eps))).translate(((-right-rt)/2,(ft-bt)/2,z-1.6));parts.append(board)
    tabw=w/2+faces[2][2][0][2][0]
    if tabw-bt>0:
        parts.append(box(left,tabw-bt,lt,(-l/2,w/2-tabw,z)));earth=(-l/2+4.5,w/2-tabw/2)
        parts.append(cq.Solid.makeCylinder(2.5,z-1.6,cq.Vector(*earth,0)))
        ring=cq.Workplane('XY').circle(washer[6]/2).circle((washer[1]+.1)/2).extrude(washer[7]).val();parts.append(ring.translate((*earth,z+lt)));parts.append(fastener((*earth,z+lt+washer[7])))
    # Published right-side heatsink cross-section, including its 135-degree bend.
    hc=faces[3][2][0];top=hc[1][1]+h/2;length=hc[2][0]+w/2-1.5
    diagonal=cq.Workplane('XY').rect(rt,right*math.sqrt(2),centered=False).extrude(length).val().rotate((0,0,0),(0,0,1),135).translate((right+rt,top,0));vertical=box(rt,top-right,length)
    sector=cq.Workplane('XY').moveTo(0,0).lineTo(-rt/math.sqrt(2),rt/math.sqrt(2)).threePointArc((-rt*math.cos(math.pi/8),rt*math.sin(math.pi/8)),(-rt,0)).close().extrude(length).val().translate((rt,top-right,0));sink=diagonal.fuse(vertical,sector).clean()
    sink=sink.rotate((0,0,0),(1,0,0),90).rotate((0,0,0),(0,0,1),180).translate((l/2,-w/2,0));parts.append(sink)
    if any(not p.isValid() or p.Volume()<=0 for p in parts):raise ValueError('Invalid candidate subpart')
    result=cq.Compound.makeCompound(parts);b=result.BoundingBox();review={'kind':'adigun-source-geometry-candidate-review','source_record':source[0],'runtime_admitted':False,'nominal_enclosure_mm':[l,w,h],'bounds_mm':{'min':[b.xmin,b.ymin,b.zmin],'max':[b.xmax,b.ymax,b.zmax],'size':[b.xlen,b.ylen,b.zlen]},'valid':result.isValid(),'solids':len(result.Solids()),'faces':proof,'terminal_screw_centres_source_mm':terminal_centres,'limits':['Analytic circular BRep replaces source polygonal circles.','Spring washer is an analytic annulus at the source un-exploded dimensions.','Source default unthreaded fasteners; no electrical pin names/models or manufacturer verification.','Earth screw may protrude below nominal enclosure: retain actual source bounds.','Prototype mechanical source only; not admitted to native/runtime catalogue.']}
    return result,review
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True);body,review=build();body.exportStep(str(args.output/'LRS15024-candidate.step'));(args.output/'geometry-review.json').write_text(json.dumps(review,indent=2)+'\n');print(json.dumps({k:review[k] for k in ['valid','solids','bounds_mm']},indent=2),flush=True)
