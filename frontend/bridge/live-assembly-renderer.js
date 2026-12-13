/* Native assembly renderer over the audited source-triangle renderer.
 * No unsupported instance, cabinet, rail extension or wire fallback is drawn. */
(function(root){'use strict';
class LiveAssemblyRenderer extends root.AdigunDetailedMeshRenderer{
 constructor(canvas,onSelect,onError){super(canvas,onError);this.onSelect=onSelect;this.referenceBuffer=this.gl.createBuffer();let start=null;canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});canvas.addEventListener('pointerup',e=>{if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<4)this.pick(e.clientX,e.clientY);start=null;});}
 loadAssembly(assembly){
  if(assembly.kind!=='adigun-live-native-assembly'||assembly.version!==1)throw Error('Invalid live assembly');
  const camera=[this.yaw,this.pitch,this.zoom],centre=this.centre?.slice(),radius=this.radius,preserve=!!this.viewEstablished;this.assembly=assembly;
  if(!assembly.vertices.length){this.count=0;this.canvas.dataset.triangles='0';this.clear();return;}
  super.load({format:'adigun-source-triangle-mesh-v1',units:'mm',native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256},vertices:assembly.vertices,triangles:assembly.triangles,bounds_mm:assembly.bounds_mm},{native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256}});
  if(preserve){[this.yaw,this.pitch,this.zoom]=camera;this.centre=centre;this.radius=radius;}this.viewEstablished=true;this.referenceCount=0;const reference=[];for(const loop of assembly.authored_plate?.reference_contours||[]){const p=loop.world_points_mm;for(let i=0;i<p.length;i++)for(const point of [p[i],p[(i+1)%p.length]])reference.push(...point,0,0,1);}if(reference.length){this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.referenceBuffer);this.gl.bufferData(this.gl.ARRAY_BUFFER,new Float32Array(reference),this.gl.STATIC_DRAW);this.referenceCount=reference.length/6;}this.draw();
  this.canvas.dataset.instanceCount=String(assembly.instances.length);this.canvas.dataset.unavailableCount=String(assembly.unavailable.length);
 }
 fitAssembly(){if(!this.assembly?.bounds_mm)return;const b=this.assembly.bounds_mm;this.centre=b.min.map((n,i)=>(n+b.max[i])/2);this.radius=Math.hypot(...b.min.map((n,i)=>b.max[i]-n))/2;this.reset();}
 select(uuid){this.selectedUUID=uuid;this.draw();}
 draw(){super.draw();if(!this.visible||!this.count)return;const g=this.gl,selected=this.assembly?.instances.find(i=>i.instance_uuid===this.selectedUUID);if(selected){g.uniform3fv(this.color,new Float32Array(this.light?[.72,.39,.04]:[1,.74,.24]));g.drawArrays(g.TRIANGLES,selected.first_triangle*3,selected.triangle_count*3);}if(this.referenceCount){g.bindBuffer(g.ARRAY_BUFFER,this.referenceBuffer);g.vertexAttribPointer(this.position,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.normal,3,g.FLOAT,false,24,12);g.uniform3fv(this.color,new Float32Array(this.light?[.05,.2,.26]:[.1,.85,.95]));g.drawArrays(g.LINES,0,this.referenceCount);}}

 clear(){const g=this.gl;g.clearColor(...(this.light?[.92,.96,.98]:[.035,.075,.12]),1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);}
 project(point){
  const x=point[0]-this.centre[0],y=point[1]-this.centre[1],z=point[2]-this.centre[2],c=Math.cos(this.yaw),s=Math.sin(this.yaw),p=Math.cos(this.pitch),q=Math.sin(this.pitch),rx=c*x+s*z,rz=-s*x+c*z,ry=p*y-q*rz,depth=q*y+p*rz;
  const aspect=this.canvas.clientWidth/this.canvas.clientHeight,distance=this.radius*3.3/Math.min(1,aspect)/this.zoom,f=1/Math.tan(Math.PI/8),w=distance-depth;
  return[(rx*f/aspect/w+1)*this.canvas.clientWidth/2,(1-ry*f/w)*this.canvas.clientHeight/2,w];
 }
 nativePointOnPlane(clientX,clientY,planeZ=0){
  if(!this.visible||!this.viewEstablished||!Number.isFinite(planeZ))return null;
  const rect=this.canvas.getBoundingClientRect(),width=this.canvas.clientWidth,height=this.canvas.clientHeight;
  if(!(width>0&&height>0)||clientX<rect.left||clientX>rect.right||clientY<rect.top||clientY>rect.bottom)return null;
  const aspect=width/height,distance=this.radius*3.3/Math.min(1,aspect)/this.zoom,f=1/Math.tan(Math.PI/8),c=Math.cos(this.yaw),s=Math.sin(this.yaw),p=Math.cos(this.pitch),q=Math.sin(this.pitch);
  // Inverse of the exact shader camera Rx(pitch)*Ry(yaw), including centre.
  const inverse=v=>{const ry=p*v[1]+q*v[2],rz=-q*v[1]+p*v[2];return[c*v[0]-s*rz,ry,s*v[0]+c*rz];};
  const origin=inverse([0,0,distance]).map((n,i)=>n+this.centre[i]),direction=inverse([(2*(clientX-rect.left)/width-1)*aspect/f,(1-2*(clientY-rect.top)/height)/f,-1]);
  if(Math.abs(direction[2])<1e-8)return null;const t=(planeZ-origin[2])/direction[2];if(!(t>0&&Number.isFinite(t)))return null;
  const world=origin.map((n,i)=>n+t*direction[i]),native={x_mm:world[0],y_mm:-world[1],visualization_plane_z_mm:planeZ};if(![native.x_mm,native.y_mm].every(n=>Number.isFinite(n)&&Math.abs(n)<=100000))return null;return native;
 }
 pick(clientX,clientY){
  if(!this.visible||!this.assembly?.vertices.length)return null;const rect=this.canvas.getBoundingClientRect(),x=clientX-rect.left,y=clientY-rect.top,projected=this.assembly.vertices.map(p=>this.project(p));let hit=null,depth=Infinity;
  this.assembly.triangles.forEach((t,index)=>{const [a,b,c]=t.map(i=>projected[i]),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)return;const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den,w=1-u-v;if(u<0||v<0||w<0)return;const d=1/(u/a[2]+v/b[2]+w/c[2]);if(d>0&&d<depth){depth=d;hit=index;}});
  const instance=hit===null?null:this.assembly.instances.find(i=>hit>=i.first_triangle&&hit<i.first_triangle+i.triangle_count);if(instance){this.select(instance.instance_uuid);this.onSelect?.(instance.instance_uuid);}return instance?.instance_uuid||null;
 }
}
class LiveAssemblyController{
 constructor({renderer,bank,readInventory,callNative,onRefresh,onError}){this.renderer=renderer;this.bank=bank;this.readInventory=readInventory;this.callNative=callNative;this.onRefresh=onRefresh;this.onError=onError;this.settings=root.AdigunAssemblyStorage?.current()||root.AdigunLiveAssembly.emptySettings();this.active=false;this.busy=false;this.generation=0;this.treeIndex=0;this.boundaryCache=new Map();}
 async refresh(){if(this.busy||!this.active)return;this.busy=true;const generation=this.generation;try{const inventory=await this.readInventory(),definitions=new Map();for(const row of inventory.instances)if(row.tree_index===this.treeIndex&&this.bank.has(row.catalog_id)){const text=this.callNative('pm_assembly_definition','string',['string'],[row.instance_uuid]);if(text)definitions.set(row.instance_uuid,JSON.parse(text));}if(generation!==this.generation)return;let assembly=root.AdigunLiveAssembly.compile(inventory,definitions,this.bank,this.settings,this.treeIndex);const plate=root.AdigunPlateStorage?.get().plates.find(p=>p.tree_index===this.treeIndex);if(plate){const boundary=await this.inspectBoundary(this.treeIndex);assembly=root.AdigunAuthoredPlate.append(assembly,root.AdigunAuthoredPlate.compile(boundary,plate));}if(generation!==this.generation)return;this.inventory=inventory;this.assembly=assembly;this.renderer.loadAssembly(assembly);this.onRefresh?.(assembly);}catch(e){this.renderer.count=0;this.renderer.clear();this.onError?.(e);}finally{this.busy=false;}}
 async inspectBoundary(treeIndex=this.treeIndex){if(!root.AdigunAuthoredPlate)throw Error('Authored plate compiler unavailable');const text=this.callNative('pm_assembly_base_definition','string',['number'],[treeIndex]);if(!text)throw Error('Actual native boundary unavailable');const cached=this.boundaryCache.get(treeIndex);if(cached?.text===text)return cached.boundary;const boundary=await root.AdigunAuthoredPlate.inspect(JSON.parse(text));this.boundaryCache.set(treeIndex,{text,boundary});return boundary;}
 async dropSource(choice,expectedID,point){
  if(!this.active||!point||!Number.isFinite(point.x_mm)||!Number.isFinite(point.y_mm)||point.visualization_plane_z_mm!==0||!this.bank.has(expectedID)||!this.assembly?.authored_plate)throw Error('No reviewed native plate for this visualization-plane drop');
  const boundary=await this.inspectBoundary(),setting=this.assembly.authored_plate.settings;root.AdigunAuthoredPlate.validateSetting(setting,boundary);
  const a=boundary.rotation_deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=point.x_mm-boundary.x_mm,dy=point.y_mm-boundary.y_mm,u=c*dx+s*dy,v=s*dx-c*dy,loop=boundary.loops[0].points;let inside=false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){const p=loop[i],q=loop[j];if((p[1]>v)!==(q[1]>v)&&u<(q[0]-p[0])*(v-p[1])/(q[1]-p[1])+p[0])inside=!inside;}if(!inside)throw Error('Drop outside reviewed native boundary');
  if(this.callNative('pm_assembly_palette_target','number',['number','number','number'],[point.x_mm,point.y_mm,1])!==1||this.callNative('pm_assembly_drop_detailed','number',['number','string','number'],[choice,expectedID,this.treeIndex])!==1)throw Error('Native source drop rejected');
  await this.refresh();return true;
 }
 async authorPlate(setting){const boundary=await this.inspectBoundary(setting.tree_index);root.AdigunAuthoredPlate.compile(boundary,setting);const next=root.AdigunPlateStorage.get();next.plates=next.plates.filter(p=>p.tree_index!==setting.tree_index);next.plates.push(setting);root.AdigunPlateStorage.set(next);return this.refresh();}
 removePlate(treeIndex=this.treeIndex){const next=root.AdigunPlateStorage.get();next.plates=next.plates.filter(p=>p.tree_index!==treeIndex);root.AdigunPlateStorage.set(next);return this.refresh();}
 show(treeIndex){this.settings=root.AdigunAssemblyStorage?.current()||this.settings;this.treeIndex=treeIndex;this.active=true;this.renderer.setVisible(true);this.refresh();if(!this.timer)this.timer=setInterval(()=>this.refresh(),250);}
 hide(){this.active=false;this.generation++;clearInterval(this.timer);this.timer=null;this.renderer.setVisible(false);}
 select(uuid){if(!this.assembly?.instances.some(i=>i.instance_uuid===uuid))return false;const selected=this.callNative('pm_select_instance','number',['string'],[uuid])===1;if(selected)this.renderer.select(uuid);return selected;}
 async move(uuid,x,y,rotation){if(![x,y,rotation].every(n=>Number.isFinite(n)&&Math.abs(n)<=100000)||!this.select(uuid))return false;const changed=this.callNative('pm_move_selected','number',['number','number','number'],[x,y,rotation])===1;await this.refresh();return changed;}
 setZ(uuid,z){if(!this.inventory)throw Error('No current native inventory');const row=this.assembly?.instances.find(i=>i.instance_uuid===uuid);if(!row)throw Error('Unsupported or stale native instance');const next=JSON.parse(JSON.stringify(this.settings));next.instances=next.instances.filter(r=>r.instance_uuid!==uuid);next.instances.push({instance_uuid:uuid,catalog_id:row.catalog_id,source_sha256:row.source_sha256,z_mm:z});this.settings=root.AdigunLiveAssembly.parseSettings(next,this.inventory,this.bank);root.AdigunAssemblyStorage?.set(this.settings,{instances:this.inventory.instances.map(r=>({uuid:r.instance_uuid,catalog_id:r.catalog_id}))});return this.refresh();}
 exportSettings(){return JSON.stringify(this.settings);}
 importSettings(text,inventory){const next=root.AdigunLiveAssembly.parseSettings(text,inventory,this.bank);this.settings=next;this.generation++;return this.refresh();}
 clearSettings(){this.settings=root.AdigunLiveAssembly.emptySettings();this.generation++;}
}
root.AdigunLiveAssemblyRenderer=LiveAssemblyRenderer;root.AdigunLiveAssemblyController=LiveAssemblyController;
})(globalThis);
