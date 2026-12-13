/* Native assembly renderer over the audited source-triangle renderer.
 * No unsupported instance, cabinet, rail extension or wire fallback is drawn. */
(function(root){'use strict';
class LiveAssemblyRenderer extends root.AdigunDetailedMeshRenderer{
 constructor(canvas,onSelect,onError){super(canvas,onError);this.onSelect=onSelect;let start=null;canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];});canvas.addEventListener('pointerup',e=>{if(start&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<4)this.pick(e.clientX,e.clientY);start=null;});}
 loadAssembly(assembly){
  if(assembly.kind!=='adigun-live-native-assembly'||assembly.version!==1)throw Error('Invalid live assembly');
  const camera=[this.yaw,this.pitch,this.zoom],preserve=!!this.assembly;this.assembly=assembly;
  if(!assembly.vertices.length){this.count=0;this.canvas.dataset.triangles='0';this.clear();return;}
  super.load({format:'adigun-source-triangle-mesh-v1',units:'mm',native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256},vertices:assembly.vertices,triangles:assembly.triangles,bounds_mm:assembly.bounds_mm},{native_catalog_id:'adigun-live-native-assembly',provenance:{source_sha256:assembly.native_context_sha256}});
  if(preserve)[this.yaw,this.pitch,this.zoom]=camera;this.draw();
  this.canvas.dataset.instanceCount=String(assembly.instances.length);this.canvas.dataset.unavailableCount=String(assembly.unavailable.length);
 }
 clear(){const g=this.gl;g.clearColor(...(this.light?[.92,.96,.98]:[.035,.075,.12]),1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);}
 project(point){
  const x=point[0]-this.centre[0],y=point[1]-this.centre[1],z=point[2]-this.centre[2],c=Math.cos(this.yaw),s=Math.sin(this.yaw),p=Math.cos(this.pitch),q=Math.sin(this.pitch),rx=c*x+s*z,rz=-s*x+c*z,ry=p*y-q*rz,depth=q*y+p*rz;
  const aspect=this.canvas.clientWidth/this.canvas.clientHeight,distance=this.radius*3.3/Math.min(1,aspect)/this.zoom,f=1/Math.tan(Math.PI/8),w=distance-depth;
  return[(rx*f/aspect/w+1)*this.canvas.clientWidth/2,(1-ry*f/w)*this.canvas.clientHeight/2,w];
 }
 pick(clientX,clientY){
  if(!this.visible||!this.assembly?.vertices.length)return null;const rect=this.canvas.getBoundingClientRect(),x=clientX-rect.left,y=clientY-rect.top,projected=this.assembly.vertices.map(p=>this.project(p));let hit=null,depth=Infinity;
  this.assembly.triangles.forEach((t,index)=>{const [a,b,c]=t.map(i=>projected[i]),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-10)return;const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den,w=1-u-v;if(u<0||v<0||w<0)return;const d=1/(u/a[2]+v/b[2]+w/c[2]);if(d>0&&d<depth){depth=d;hit=index;}});
  const instance=hit===null?null:this.assembly.instances.find(i=>hit>=i.first_triangle&&hit<i.first_triangle+i.triangle_count);if(instance)this.onSelect?.(instance.instance_uuid);return instance?.instance_uuid||null;
 }
}
class LiveAssemblyController{
 constructor({renderer,bank,readInventory,callNative,onRefresh,onError}){this.renderer=renderer;this.bank=bank;this.readInventory=readInventory;this.callNative=callNative;this.onRefresh=onRefresh;this.onError=onError;this.settings=root.AdigunAssemblyStorage?.current()||root.AdigunLiveAssembly.emptySettings();this.active=false;this.busy=false;this.generation=0;this.treeIndex=0;}
 async refresh(){if(this.busy||!this.active)return;this.busy=true;const generation=this.generation;try{const inventory=await this.readInventory(),definitions=new Map();for(const row of inventory.instances)if(row.tree_index===this.treeIndex&&this.bank.has(row.catalog_id)){const text=this.callNative('pm_assembly_definition','string',['string'],[row.instance_uuid]);if(text)definitions.set(row.instance_uuid,JSON.parse(text));}if(generation!==this.generation)return;const assembly=root.AdigunLiveAssembly.compile(inventory,definitions,this.bank,this.settings,this.treeIndex);this.inventory=inventory;this.assembly=assembly;this.renderer.loadAssembly(assembly);this.onRefresh?.(assembly);}catch(e){this.renderer.count=0;this.renderer.clear();this.onError?.(e);}finally{this.busy=false;}}
 show(treeIndex){this.treeIndex=treeIndex;this.active=true;this.renderer.setVisible(true);this.refresh();if(!this.timer)this.timer=setInterval(()=>this.refresh(),250);}
 hide(){this.active=false;this.generation++;clearInterval(this.timer);this.timer=null;this.renderer.setVisible(false);}
 select(uuid){if(!this.assembly?.instances.some(i=>i.instance_uuid===uuid))return false;return this.callNative('pm_select_instance','number',['string'],[uuid])===1;}
 async move(uuid,x,y,rotation){if(![x,y,rotation].every(n=>Number.isFinite(n)&&Math.abs(n)<=100000)||!this.select(uuid))return false;const changed=this.callNative('pm_move_selected','number',['number','number','number'],[x,y,rotation])===1;await this.refresh();return changed;}
 setZ(uuid,z){if(!this.inventory)throw Error('No current native inventory');const row=this.assembly?.instances.find(i=>i.instance_uuid===uuid);if(!row)throw Error('Unsupported or stale native instance');const next=JSON.parse(JSON.stringify(this.settings));next.instances=next.instances.filter(r=>r.instance_uuid!==uuid);next.instances.push({instance_uuid:uuid,catalog_id:row.catalog_id,source_sha256:row.source_sha256,z_mm:z});this.settings=root.AdigunLiveAssembly.parseSettings(next,this.inventory,this.bank);root.AdigunAssemblyStorage?.set(this.settings,{instances:this.inventory.instances.map(r=>({uuid:r.instance_uuid,catalog_id:r.catalog_id}))});return this.refresh();}
 exportSettings(){return JSON.stringify(this.settings);}
 importSettings(text,inventory){const next=root.AdigunLiveAssembly.parseSettings(text,inventory,this.bank);this.settings=next;this.generation++;return this.refresh();}
 clearSettings(){this.settings=root.AdigunLiveAssembly.emptySettings();this.generation++;}
}
root.AdigunLiveAssemblyRenderer=LiveAssemblyRenderer;root.AdigunLiveAssemblyController=LiveAssemblyController;
})(globalThis);
