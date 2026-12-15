/* SPDX-License-Identifier: Apache-2.0
 * User-authored hollow geometry over a freshly inspected native footprint.
 * No depth, thickness, hinge hardware, cutout or manufacturer fit is inferred.
 * Not wired into the Studio until native/archive/browser acceptance exists. */
(function(root){'use strict';
const P=typeof module!=='undefined'&&module.exports?require('./authored-plate.js'):root.AdigunAuthoredPlate;
const HEX=/^[0-9a-f]{64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,copy=v=>JSON.parse(JSON.stringify(v));
function finite(v){if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>100000)throw Error('Invalid enclosure dimension');return v;}
function exact(v,keys){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join('|')!==keys.slice().sort().join('|'))throw Error('Invalid enclosure settings fields');}
function footprint(b){
 if(!b||b.kind!=='adigun-inspected-native-plate-boundary'||!Number.isSafeInteger(b.tree_index)||b.tree_index<0||typeof b.tree_name!=='string'||!b.tree_name||!HEX.test(b.native_boundary_sha256)||!Array.isArray(b.loops)||!b.loops.length||!HEX.test(b.loops[0].loop_sha256))throw Error('Fresh inspected native footprint required');
 finite(b.x_mm);finite(b.y_mm);finite(b.rotation_deg);
 let points=b.loops[0].points?.map(p=>{if(!Array.isArray(p)||p.length!==2)throw Error('Invalid enclosure footprint point');return p.map(finite);});
 if(!points||points.length<4||points.length>2000)throw Error('Unsupported enclosure footprint');
 let changed=true;while(changed&&points.length>4){changed=false;for(let i=0;i<points.length;i++){const a=points[(i+points.length-1)%points.length],p=points[i],z=points[(i+1)%points.length],cross=(p[0]-a[0])*(z[1]-p[1])-(p[1]-a[1])*(z[0]-p[0]);if(Math.abs(cross)<1e-8&&p[0]>=Math.min(a[0],z[0])&&p[0]<=Math.max(a[0],z[0])&&p[1]>=Math.min(a[1],z[1])&&p[1]<=Math.max(a[1],z[1])){points.splice(i,1);changed=true;break;}}}
 if(points.length!==4)throw Error('Only a reviewed rectangular footprint is supported');
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),corners=new Set(points.map(p=>p.join(',')));
 if(!(x1>x0&&y1>y0)||x1-x0>100000||y1-y0>100000||corners.size!==4||![[x0,y0],[x1,y0],[x1,y1],[x0,y1]].every(p=>corners.has(p.join(',')))||points.some((p,i)=>{const q=points[(i+1)%4];return(p[0]!==q[0]&&p[1]!==q[1])||(p[0]===q[0]&&p[1]===q[1]);}))throw Error('Unsupported rectangular footprint topology');
 const refs=b.loops.slice(1).map(l=>l.loop_sha256);if(refs.some(h=>!HEX.test(h))||new Set(refs).size!==refs.length)throw Error('Invalid native reference contours');
 return{x0,x1,y0,y1,width:x1-x0,height:y1-y0,references:refs};
}
function validateRecord(s){
 exact(s,['kind','version','units','enclosure_uuid','door_uuid','tree_index','tree_name','native_boundary_sha256','outer_loop_sha256','depth_mm','wall_mm','door_mm','door_angle_deg','hinge_side','reference_contours','assumption_reference']);
 if(s.kind!=='adigun-authored-native-enclosure-settings'||s.version!==1||s.units!=='mm'||!UUID.test(s.enclosure_uuid)||!UUID.test(s.door_uuid)||s.enclosure_uuid===s.door_uuid||!Number.isSafeInteger(s.tree_index)||s.tree_index<0||s.tree_index>=1024||typeof s.tree_name!=='string'||!s.tree_name||s.tree_name.length>8192||!HEX.test(s.native_boundary_sha256)||!HEX.test(s.outer_loop_sha256))throw Error('Stale or invalid enclosure identity');
 const depth=finite(s.depth_mm),wall=finite(s.wall_mm),door=finite(s.door_mm),angle=finite(s.door_angle_deg);
 if(!(depth>0&&wall>0&&wall<depth&&door>0&&door<=depth)||angle<0||angle>90||!['left','right'].includes(s.hinge_side))throw Error('Unsupported enclosure dimensions or door pose');
 if(!Array.isArray(s.reference_contours)||s.reference_contours.length>2000||s.reference_contours.some(h=>!HEX.test(h))||new Set(s.reference_contours).size!==s.reference_contours.length||typeof s.assumption_reference!=='string'||!s.assumption_reference.trim()||s.assumption_reference.length>1024)throw Error('Explicit reference-contour and authored-dimension review required');
 return copy(s);
}
function validate(setting,b){
 const s=validateRecord(setting),f=footprint(b);
 if(s.tree_index!==b.tree_index||s.tree_name!==b.tree_name||s.native_boundary_sha256!==b.native_boundary_sha256||s.outer_loop_sha256!==b.loops[0].loop_sha256)throw Error('Stale or invalid enclosure identity');
 if(s.wall_mm>=f.width/2||s.wall_mm>=f.height/2||s.door_mm>Math.min(f.width,f.height))throw Error('Unsupported enclosure dimensions or door pose');
 if(s.reference_contours.slice().sort().join('|')!==f.references.slice().sort().join('|'))throw Error('Explicit reference-contour and authored-dimension review required');
 return s;
}
function mesh(vertices,quads,expectedVolume){
 const triangles=[];
 for(const [ids,normal]of quads){let q=ids.slice();const[a,b,c]=q.map(i=>vertices[i]),u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(cross.reduce((sum,n,k)=>sum+n*normal[k],0)<0)q.reverse();triangles.push([q[0],q[1],q[2]],[q[0],q[2],q[3]]);}
 const proof=P.prove(vertices,triangles);if(proof.euler_characteristic!==2||Math.abs(proof.signed_volume_mm3-expectedVolume)>Math.max(1e-6,expectedVolume*1e-9))throw Error('Authored enclosure manifold/volume proof failed');
 return{vertices,triangles,proof:{...proof,frame:'source-local',expected_volume_mm3:expectedVolume}};
}
function compile(boundary,setting){
 const s=validate(setting,boundary),f=footprint(boundary),t=s.wall_mm,d=s.depth_mm,w=f.width,h=f.height;
 const ring=(x0,y0,x1,y1,z)=>[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]];
 const vertices=[...ring(f.x0,f.y0,f.x1,f.y1,0),...ring(f.x0,f.y0,f.x1,f.y1,d),...ring(f.x0+t,f.y0+t,f.x1-t,f.y1-t,t),...ring(f.x0+t,f.y0+t,f.x1-t,f.y1-t,d)],faces=[[[0,1,2,3],[0,0,-1]],[[8,9,10,11],[0,0,1]]];
 for(let i=0;i<4;i++){const j=(i+1)%4,a=vertices[i],b=vertices[j],normal=[b[1]-a[1],a[0]-b[0],0];faces.push([[i,j,j+4,i+4],normal],[[i+8,j+8,j+12,i+12],normal.map(n=>-n)],[[i+4,j+4,j+12,i+12],[0,0,1]]);}
 const body=mesh(vertices,faces,w*h*d-(w-2*t)*(h-2*t)*(d-t));
 const doorVertices=[...ring(f.x0,f.y0,f.x1,f.y1,d),...ring(f.x0,f.y0,f.x1,f.y1,d+s.door_mm)],doorFaces=[[[0,1,2,3],[0,0,-1]],[[4,5,6,7],[0,0,1]]];
 for(let i=0;i<4;i++){const j=(i+1)%4,a=doorVertices[i],b=doorVertices[j];doorFaces.push([[i,j,j+4,i+4],[b[1]-a[1],a[0]-b[0],0]]);}
 const door=mesh(doorVertices,doorFaces,w*h*s.door_mm),angle=s.door_angle_deg*Math.PI/180*(s.hinge_side==='left'?1:-1),ca=Math.cos(angle),sa=Math.sin(angle),hinge=s.hinge_side==='left'?f.x0:f.x1;
 door.vertices=door.vertices.map(p=>{const x=p[0]-hinge,z=p[2]-d;return[hinge+ca*x-sa*z,p[1],d+sa*x+ca*z];});
 const rotation=boundary.rotation_deg*Math.PI/180,c=Math.cos(rotation),q=Math.sin(rotation),world=points=>points.map(p=>[boundary.x_mm+c*p[0]+q*p[1],-boundary.y_mm-q*p[0]+c*p[1],p[2]]);
 body.vertices=world(body.vertices);door.vertices=world(door.vertices);
 const capabilities={user_authored_geometry:true,manufacturer_exact_geometry:false,verified_mounting:false,electrical_execution:false,hinge_hardware:false};
 return{kind:'adigun-user-authored-native-enclosure',version:1,units:'mm',settings:s,body:{...body,uuid:s.enclosure_uuid,label:'User-authored enclosure body'},door:{...door,uuid:s.door_uuid,label:'User-authored door'},source_boundary_sha256:s.native_boundary_sha256,reference_contours:f.references.slice(),capabilities,datum:'User-authored back Z=0; open front Z=depth. Door pivot is an authored edge axis, not a hardware hinge. Reference contours remain uncut.'};
}
function append(assembly,enclosure){
 if(assembly.kind!=='adigun-live-native-assembly'||assembly.tree_index!==enclosure.settings.tree_index||assembly.authored_enclosures?.length)throw Error('Enclosure assembly context mismatch');
 const meshes=[enclosure.body,enclosure.door];
 if(assembly.vertices.length+meshes.reduce((n,m)=>n+m.vertices.length,0)>100000||assembly.triangles.length+meshes.reduce((n,m)=>n+m.triangles.length,0)>200000)throw Error('Enclosure assembly budget exceeded');
 const out=JSON.parse(JSON.stringify(assembly)),records=[];
 for(const m of meshes){const offset=out.vertices.length,first=out.triangles.length;out.vertices.push(...m.vertices);out.triangles.push(...m.triangles.map(t=>t.map(i=>i+offset)));records.push({uuid:m.uuid,label:m.label,first_triangle:first,triangle_count:m.triangles.length,proof:m.proof});for(const point of m.vertices){if(!out.bounds_mm)out.bounds_mm={min:point.slice(),max:point.slice()};else for(let k=0;k<3;k++){out.bounds_mm.min[k]=Math.min(out.bounds_mm.min[k],point[k]);out.bounds_mm.max[k]=Math.max(out.bounds_mm.max[k],point[k]);}}}
 out.authored_enclosures=[{settings:enclosure.settings,parts:records,capabilities:enclosure.capabilities,datum:enclosure.datum,reference_contours:enclosure.reference_contours}];return out;
}
const api={footprint,validateRecord,validate,compile,append};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunAuthoredEnclosure=api;
})(globalThis);
