/* Native assembly renderer over the audited source-triangle renderer.
 * No unsupported instance, cabinet, rail extension or wire fallback is drawn. */
(function(root){'use strict';
class LiveAssemblyRenderer extends root.AdigunDetailedMeshRenderer{
 constructor(canvas,onSelect,onError){super(canvas,onError);this.onSelect=onSelect;this.referenceBuffer=this.gl.createBuffer();this.shellBuffer=this.gl.createBuffer();this.doorAngle=108;let start=null;canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});canvas.addEventListener('pointerup',e=>{if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<4)this.pick(e.clientX,e.clientY);start=null;});}
 loadEnvelope(assembly){
  this.envelope=assembly.tree_index===0?root.PanelCabinet?.envelope(this.doorAngle,assembly.instances):null;
  this.extent=assembly.bounds_mm;
  this.canvas.dataset.cabinetDepth='';
  this.canvas.dataset.projectedDrawings=String(this.envelope?.projected||0);
  if(!this.envelope)return;
  const {vertices,triangles,lines,depth}=this.envelope;
  const data=[];
  for(const tri of triangles){
   const [a,b,c]=tri.map(i=>vertices[i]);
   const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]);
   const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const length=Math.hypot(...normal);
   for(const point of [a,b,c])data.push(...point,...normal.map(n=>n/length));
  }
  for(const point of lines)data.push(...point,0,0,1);
  const g=this.gl;
  g.bindBuffer(g.ARRAY_BUFFER,this.shellBuffer);
  g.bufferData(g.ARRAY_BUFFER,new Float32Array(data),g.STATIC_DRAW);
  const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
  for(const point of vertices)for(let k=0;k<3;k++){
   bounds.min[k]=Math.min(bounds.min[k],point[k],assembly.bounds_mm?.min[k]??Infinity);
   bounds.max[k]=Math.max(bounds.max[k],point[k],assembly.bounds_mm?.max[k]??-Infinity);
  }
  this.extent=bounds;
  this.canvas.dataset.cabinetDepth=String(depth);
 }
 drawEnvelope(){
  const g=this.gl,{material,triangles,lines}=this.envelope;
  g.bindBuffer(g.ARRAY_BUFFER,this.shellBuffer);
  g.vertexAttribPointer(this.position,3,g.FLOAT,false,24,0);
  g.vertexAttribPointer(this.normal,3,g.FLOAT,false,24,12);
  g.uniform3fv(this.color,new Float32Array([[.72,.76,.8],[.87,.9,.93],[.95,.93,.84]][material]));
  g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1,1);
  g.drawArrays(g.TRIANGLES,0,triangles.length*3);
  g.disable(g.POLYGON_OFFSET_FILL);
  g.uniform3fv(this.color,new Float32Array([.08,.24,.34]));
  g.drawArrays(g.LINES,triangles.length*3,lines.length);
 }
 loadAssembly(assembly){
  if(assembly.kind!=='adigun-live-native-assembly'||assembly.version!==1)throw Error('Invalid live assembly');
  const previousTree=this.assembly?.tree_index;
  this.loadEnvelope(assembly);
  if(previousTree!==assembly.tree_index)this.viewEstablished=false;
  this.referenceCount=0;
  const camera=[this.yaw,this.pitch,this.zoom],centre=this.centre?.slice(),radius=this.radius,preserve=!!this.viewEstablished;this.assembly=assembly;
  if(!assembly.vertices.length){this.count=0;this.canvas.dataset.triangles='0';this.canvas.dataset.instanceCount='0';this.canvas.dataset.unavailableCount=String(assembly.unavailable.length);
   if(!this.envelope)this.clear();
   else if(!preserve){this.viewEstablished=true;this.fitAssembly();}
   else this.draw();
   return;}
  super.load({format:'adigun-source-triangle-mesh-v1',units:'mm',native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256},vertices:assembly.vertices,triangles:assembly.triangles,bounds_mm:assembly.bounds_mm},{native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256}});
  if(!preserve&&this.envelope)this.fitAssembly();if(preserve){[this.yaw,this.pitch,this.zoom]=camera;this.centre=centre;this.radius=radius;}this.viewEstablished=true;this.referenceCount=0;const reference=[];for(const loop of assembly.authored_plate?.reference_contours||[]){const p=loop.world_points_mm;for(let i=0;i<p.length;i++)for(const point of [p[i],p[(i+1)%p.length]])reference.push(...point,0,0,1);}if(reference.length){this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.referenceBuffer);this.gl.bufferData(this.gl.ARRAY_BUFFER,new Float32Array(reference),this.gl.STATIC_DRAW);this.referenceCount=reference.length/6;}this.draw();
  this.canvas.dataset.instanceCount=String(assembly.instances.length);this.canvas.dataset.unavailableCount=String(assembly.unavailable.length);
 }
 fitAssembly(){if(!this.extent)return;const b=this.extent;this.centre=b.min.map((n,i)=>(n+b.max[i])/2);this.radius=Math.hypot(...b.min.map((n,i)=>b.max[i]-n))/2;this.reset(false);
 if(this.envelope){
  this.yaw=document.body.dataset.hinge==='right'?.24:-.24;
  this.pitch=-.12;
  this.zoom=1.18;
 }
 this.draw();}
 select(uuid){if(this.selectedUUID===uuid)return;this.selectedUUID=uuid;this.draw();}
 draw(){super.draw();if(!this.visible||this.canvas.closest('[hidden]'))return;
  if(this.envelope)this.drawEnvelope();
  if(!this.count)return;const g=this.gl,selected=this.assembly?.instances.find(i=>i.instance_uuid===this.selectedUUID);if(selected){g.uniform3fv(this.color,new Float32Array(this.light?[.72,.39,.04]:[1,.74,.24]));g.drawArrays(g.TRIANGLES,selected.first_triangle*3,selected.triangle_count*3);}if(this.referenceCount){g.bindBuffer(g.ARRAY_BUFFER,this.referenceBuffer);g.vertexAttribPointer(this.position,3,g.FLOAT,false,24,0);g.vertexAttribPointer(this.normal,3,g.FLOAT,false,24,12);g.uniform3fv(this.color,new Float32Array(this.light?[.05,.2,.26]:[.1,.85,.95]));g.drawArrays(g.LINES,0,this.referenceCount);}this.onDraw?.();}

 clear(){const g=this.gl;g.clearColor(...(this.light?[.92,.96,.98]:[.035,.075,.12]),1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);}
 project(point){
  const x=point[0]-this.centre[0],y=point[1]-this.centre[1],z=point[2]-this.centre[2],c=Math.cos(this.yaw),s=Math.sin(this.yaw),p=Math.cos(this.pitch),q=Math.sin(this.pitch),rx=c*x+s*z,rz=-s*x+c*z,ry=p*y-q*rz,depth=q*y+p*rz;
  const aspect=this.canvas.clientWidth/this.canvas.clientHeight,distance=this.radius*3.3/Math.min(1,aspect)/this.zoom,f=1/Math.tan(Math.PI/8),w=distance-depth;
  return[(rx*f/aspect/w+1)*this.canvas.clientWidth/2,(1-ry*f/w)*this.canvas.clientHeight/2,w];
 }
 pickSurface(clientX,clientY){
  if(!this.visible||!this.assembly?.vertices.length)return null;
  const rect=this.canvas.getBoundingClientRect();
  return root.AdigunSurfaceHit.pick(this.assembly,this.assembly.vertices.map(p=>this.project(p)),clientX-rect.left,clientY-rect.top);
 }
 pick(clientX,clientY){
  const hit=this.pickSurface(clientX,clientY);
  if(hit&&this.onSurfaceHit?.(hit)!==true){this.select(hit.instance_uuid);this.onSelect?.(hit.instance_uuid);}
  return hit?.instance_uuid||null;
 }
}
class LiveAssemblyController{
 constructor({renderer,bank,readInventory,callNative,onRefresh,onError}){this.renderer=renderer;this.bank=bank;this.readInventory=readInventory;this.callNative=callNative;this.onRefresh=onRefresh;this.onError=onError;this.settings=root.AdigunAssemblyStorage?.current()||root.AdigunLiveAssembly.emptySettings();this.active=false;this.busy=false;this.generation=0;this.treeIndex=0;this.boundaryCache=new Map();}
 requestRefresh(){
  // Preserve explicit requests even if an automatic refresh is in flight.
  this.forceRefresh=true;
  return this.refresh();
 }
 async refresh(){if(this.busy||!this.active)return;this.busy=true;const generation=this.generation;try{const inventory=await this.readInventory();if(generation!==this.generation||!this.active)return;const registry=JSON.parse(this.callNative('pm_instance_ids','string',[],[])),captured=new Map(inventory.instances.map(r=>[r.instance_uuid,r]));if(registry.instances.length!==captured.size||registry.instances.some(r=>{const before=captured.get(r.uuid);return !before||before.catalog_id!==r.catalog_id||before.tree_index!==r.tree_index;}))return;const definitions=new Map(),sources=[];const settings=root.AdigunAssemblyStorage?.reconcile?.(registry)||this.settings;const alive=new Set(inventory.instances.map(r=>r.instance_uuid));this.settings=root.AdigunLiveAssembly.parseSettings({...settings,instances:settings.instances.filter(r=>alive.has(r.instance_uuid))},inventory,this.bank);for(const row of inventory.instances)if(row.tree_index===this.treeIndex&&this.bank.has(row.catalog_id)){const text=this.callNative('pm_assembly_definition','string',['string'],[row.instance_uuid]);if(text){sources.push([row.instance_uuid,text]);definitions.set(row.instance_uuid,text);}}if(generation!==this.generation)return;
 const plate=root.AdigunPlateStorage?.get().plates.find(p=>p.tree_index===this.treeIndex);
 const boundary=plate?await this.inspectBoundary(this.treeIndex):null;
 if(generation!==this.generation)return;
 // Check identity, current native geometry and the loaded definitions. Idle
 // polling must not repeatedly rebuild the same mesh or re-upload GPU buffers.

 const signature=JSON.stringify([this.treeIndex,inventory,this.settings,sources,plate,boundary]);
 if(!this.forceRefresh&&signature===this.signature&&this.assembly){
  // Terminal authoring and schematic links can change without mesh changes.
  this.onRefresh?.(this.assembly);
  return;
 }
 this.forceRefresh=false;
 for(const [uuid,text] of sources)definitions.set(uuid,JSON.parse(text));
 let assembly=root.AdigunLiveAssembly.compile(inventory,definitions,this.bank,this.settings,this.treeIndex);
 if(plate)assembly=root.AdigunAuthoredPlate.append(assembly,root.AdigunAuthoredPlate.compile(boundary,plate));
 this.inventory=inventory;this.assembly=assembly;this.renderer.loadAssembly(assembly);
 this.signature=signature;
 this.onRefresh?.(assembly);}catch(e){this.signature=null;this.renderer.count=0;this.renderer.clear();this.onError?.(e);}finally{this.busy=false;}}
 async inspectBoundary(treeIndex=this.treeIndex){if(!root.AdigunAuthoredPlate)throw Error('Authored plate compiler unavailable');const text=this.callNative('pm_assembly_base_definition','string',['number'],[treeIndex]);if(!text)throw Error('Actual native boundary unavailable');const cached=this.boundaryCache.get(treeIndex);if(cached?.text===text)return cached.boundary;const boundary=await root.AdigunAuthoredPlate.inspect(JSON.parse(text));this.boundaryCache.set(treeIndex,{text,boundary});return boundary;}
 async authorPlate(setting){const boundary=await this.inspectBoundary(setting.tree_index);root.AdigunAuthoredPlate.compile(boundary,setting);const next=root.AdigunPlateStorage.get();next.plates=next.plates.filter(p=>p.tree_index!==setting.tree_index);next.plates.push(setting);root.AdigunPlateStorage.set(next);return this.refresh();}
 removePlate(treeIndex=this.treeIndex){const next=root.AdigunPlateStorage.get();next.plates=next.plates.filter(p=>p.tree_index!==treeIndex);root.AdigunPlateStorage.set(next);return this.refresh();}
 show(treeIndex){this.signature=null;this.settings=root.AdigunAssemblyStorage?.current()||this.settings;this.treeIndex=treeIndex;this.active=true;this.renderer.setVisible(true);this.refresh();if(!this.timer)this.timer=setInterval(()=>this.refresh(),250);}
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
