/* Reference surfaces only. The rear plane is the workspace Z datum.
   No metal thickness, mounting offsets or door clearance are inferred. */
(function(root){
 'use strict';
 function project(trees,file,angle=108){
  const match=/^PanelMaster_([0-4])_(\d+)x(\d+)x(\d+)_([012])_([01])\.mwt$/.exec(file);
  if(!match||!Number.isFinite(angle)||angle<0||angle>180)return null;
  const [kind,w,h,d,material,hinge]=match.slice(1).map(Number);
  const count=kind===2?2:1;
  if(w<250||w>3000||h<250||h>3000||d<50||d>1500||trees.length!==1+count*2)return null;
  const plate=trees[0];
  if(plate.width_mm!==w-40||plate.height_mm!==h-40||plate.surfaces[0].name!=='MountingPanel_0')return null;
  const X=w/2,Y=h/2,vertices=[],triangles=[],lines=[];
  const bottom=[[-X,-Y,0],[X,-Y,0],[X,Y,0],[-X,Y,0]];
  const front=bottom.map(([x,y])=>[x,y,d]);
  function quad(corners){
   const n=vertices.length;
   vertices.push(...corners);
   triangles.push([n,n+1,n+2],[n,n+2,n+3]);
   outline(corners);
  }
  function outline(points){
   points.forEach((v,i)=>lines.push(v,points[(i+1)%points.length]));
  }
  quad(bottom);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   quad([bottom[i],bottom[j],front[j],front[i]]);
  }
  function footprint(part,project){
   const r=part.rotation_deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
   outline([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
    const a=part.width_mm*u/2,b=part.height_mm*v/2;
    return project(part.x_mm+c*a-s*b,-part.y_mm-s*a-c*b);
   }));
  }
  const plane=(x,y)=>[x,y,0];
  footprint(plate.surfaces[0],plane);
  for(const part of plate.surfaces.slice(1)){
   if(part.id==='DinRiel'||part.id==='WireDuct_25mm'||part.id==='CableTray_50mm')footprint(part,plane);
  }
  const r=angle*Math.PI/180;
  for(let i=0;i<count;i++){
   const door=trees[1+i*2];
   if(door.surfaces[0].name!=='DoorFrontView_'+i||door.width_mm!==w/count||door.height_mm!==h)return null;
   const side=(count===2?i:hinge)?1:-1;
   const attach=(length,y)=>[side*(X-length*Math.cos(r)),y,d+length*Math.sin(r)];
   quad([attach(0,-Y),attach(w/count,-Y),attach(w/count,Y),attach(0,Y)]);
   for(const part of door.surfaces.slice(1))footprint(part,(x,y)=>attach(w/count/2-side*x,y));
  }
  return {vertices,triangles,lines,material,depth:d,angle};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports=project;
 else root.PanelCabinetEnvelope=project;
})(globalThis);
