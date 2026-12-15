# SPDX-License-Identifier: GPL-3.0-or-later
# Adapted from HB scripts/compile_detailed_models.py (Apache-2.0).
# Preserve both COPYING and scripts/LICENSE.Apache-2.0.txt in source exports.
"""Bounded rocker display conversion; exact rounded welding preserves triangle geometry."""
import hashlib,json,math,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
import sys
sys.path.insert(0,str(ROOT))
from scripts.compile_detailed_models import front_edges,encoded,VERSIONS
ANGULAR=.1

def weld(vertices,triangles):
    unique=sorted(set(map(tuple,vertices)));index={v:i for i,v in enumerate(unique)};mapping=[index[tuple(v)] for v in vertices];result=[]
    for tri in triangles:
        t=tuple(mapping[i] for i in tri)
        if len(set(t))!=3:raise ValueError('Rounded source triangle degenerates')
        # Cyclic rotation preserves winding; sorting preserves every occurrence.
        result.append(min(t,t[1:]+t[:1],t[2:]+t[:2]))
    return [list(v) for v in unique],[list(t) for t in sorted(result)]

def source_triangles(points, triangles):
    """Remove only triangles with exactly repeated source coordinates (zero area)."""
    kept=[];omitted=0
    for tri in triangles:
        coords=[tuple(points[i].toTuple()) for i in tri]
        if len(set(coords))<3:
            omitted+=1
        else:
            kept.append(tri)
    return kept,{'source_triangles':len(triangles),'exact_repeated_coordinate_zero_area_triangles':omitted,'retained_triangles':len(kept),'nonzero_surface_area_removed_mm2':0}

def convert(part,manifest,raw,deflection_mm=.1):
    import cadquery as cq,rfc8785
    with tempfile.TemporaryDirectory(prefix='adigun-rocker-display-') as tmp:
        file=Path(tmp)/'source.step';file.write_bytes(raw);shape=cq.importers.importStep(str(file)).val()
    if not shape.isValid() or len(shape.Solids())!=part['reviewed_solids']:raise ValueError('Unexpected source solids')
    b=shape.BoundingBox();sizes=[b.xlen,b.ylen,b.zlen]
    if any(not math.isfinite(v) or abs(v-w)>1e-4 for v,w in zip(sizes,part['reviewed_model_bounds_mm'])):raise ValueError('Reviewed rocker bounds changed')
    cx,cy=(b.xmin+b.xmax)/2,(b.ymin+b.ymax)/2;translation=[-cx,-cy,-b.zmin]
    provenance={'source_repository':manifest['upstream_repository'],'source_commit':manifest['upstream_commit'],'source_path':part['upstream_path'],'source_sha256':part['source_sha256'],'source_history_author':part['source_history_author'],'license':part['license'],'modification':'Pinned OpenSCAD analytic BRep adaptation, +Z hidden-line front and bounded0.1mm/0.1rad display; exact7-decimal shared-point welding, cyclic triangle normalization, only exactly repeated-coordinate zero-area source pole triangles omitted; all nonzero-area source triangles retained.','limitations':part['limitations'],'capabilities':part['capabilities'],'source_to_native_translation_mm':translation,'native_frame':'Native front centred in X/Y; mesh back bounding plane Z=0, not a verified mounting datum.','measured_source_bounds_mm':{'min':[b.xmin,b.ymin,b.zmin],'max':[b.xmax,b.ymax,b.zmax]},'projection_direction':[0,0,1],'display_mesh_policy':{'linear_deflection_mm':deflection_mm,'angular_deflection_rad':ANGULAR,'exact_rounded_point_welding_decimals':7,'runtime_vertex_limit':100000,'runtime_triangle_limit':200000}}
    print('Project actual BRep visible edges',flush=True);segments=front_edges(shape,deflection_mm);flat=sorted({point for line in segments for point in line});point_index={p:i for i,p in enumerate(flat)}
    identity='APM_DETAIL_'+hashlib.sha256(rfc8785.dumps({'source':provenance,'deflection_mm':deflection_mm,'converter':VERSIONS})).hexdigest()[:40]
    native={'version':0,'type':0,'id':identity,'width':round(b.xlen,7),'height':round(b.ylen,7),'skin':{'points':[{'x':round(x-cx,7),'y':round(y-cy,7)} for x,y in flat],'LOD':[{'zoom':0,'lines':[{'A':point_index[a],'B':point_index[z]} for a,z in segments]}]},'adigun_detailed_source':provenance}
    print('Tessellate display and weld exact shared coordinates',flush=True);points,tris=shape.tessellate(deflection_mm,angularTolerance=ANGULAR);tris,pole_audit=source_triangles(points,tris);provenance['source_pole_triangle_audit']=pole_audit;vertices=[[round(p.x+translation[0],7),round(p.y+translation[1],7),round(p.z+translation[2],7)] for p in points];vertices,tris=weld(vertices,tris)
    if not vertices or not tris or len(vertices)>100000 or len(tris)>200000:raise ValueError('rocker display exceeds unchanged runtime limits')
    mesh={'format':'adigun-source-triangle-mesh-v1','units':'mm','native_catalog_id':identity,'source_id':part['id'],'coordinates':provenance['native_frame'],'bounds_mm':{'min':[b.xmin+translation[0],b.ymin+translation[1],0],'max':[b.xmax+translation[0],b.ymax+translation[1],b.zlen]},'linear_deflection_mm':deflection_mm,'angular_deflection_rad':ANGULAR,'vertices':vertices,'triangles':tris,'provenance':provenance}
    return identity,encoded(native),encoded(mesh)
