/* Derived source-wire centre lines over explicit authored terminals, not routed copper. */
(function(root){'use strict';
 const node=typeof module!=='undefined'&&module.exports,S=node?require('./qet-schematic.js'):root.AdigunQETSchematic,T=node?require('./physical-terminals.js'):root.AdigunPhysicalTerminals,A=node?require('./live-assembly.js'):root.AdigunLiveAssembly;
 const MAX_WIRES=8192,endpoint=(symbol,port)=>symbol+'\0'+port;
 async function compile(ctx,assembly){
  await S.verifyBank(ctx.schematicBank);const schematic=S.validate(ctx.schematic,ctx.schematicBank),physical=T.validate(ctx.physicalTerminals,ctx);
  if(!assembly||assembly.kind!=='adigun-live-native-assembly'||assembly.version!==1||assembly.units!=='mm'||!Array.isArray(assembly.instances)||!Array.isArray(assembly.vertices)||!Array.isArray(assembly.triangles))throw Error('Actual native assembly required');
  if(!ctx.inventory||ctx.inventory.kind!=='adigun-native-layout-inventory'||ctx.inventory.native_context_sha256!==assembly.native_context_sha256||!Array.isArray(ctx.inventory.instances))throw Error('Current native inventory required');
  if(schematic.connections.length>MAX_WIRES)throw Error('Physical wire count exceeds bounds');
  const bindings=new Map(),nativeRows=new Map(ctx.inventory.instances.map(r=>[r.instance_uuid,r])),verified=new Set();
  for(const record of physical.terminals)for(const b of record.bindings)bindings.set(endpoint(b.schematic_uuid,b.terminal_id),record);
  async function point(record){
   const instance=assembly.instances.find(i=>i.instance_uuid===record.native_uuid);if(!instance)return null;
   const original=nativeRows.get(record.native_uuid);if(!original||original.tree_index!==assembly.tree_index||original.catalog_id!==instance.catalog_id||['x_mm','y_mm','rotation_deg'].some(k=>!Number.isFinite(instance[k])||original[k]!==instance[k])||!Number.isFinite(instance.z_mm))throw Error('Stale native wire transform');
   if(!verified.has(record.native_uuid)){
    if(typeof ctx.readLoadedDefinition!=='function'||!A.verifyDefinition(await ctx.readLoadedDefinition(record.native_uuid),record.native_uuid,ctx.sourceBank.get(record.catalog_id)))throw Error('Actual loaded wire endpoint definition changed');
    verified.add(record.native_uuid);
   }
   const local=T.sourcePoint(record,ctx.sourceBank),world=T.worldPoint(record,assembly),angle=instance.rotation_deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),expected=[instance.x_mm+c*local[0]+s*local[1],-instance.y_mm-s*local[0]+c*local[1],instance.z_mm+local[2]];
   if(!world||world.some((n,i)=>!Number.isFinite(n)||Math.abs(n-expected[i])>1e-6))throw Error('Source wire endpoint triangle differs from current native transform');
   return world;
  }
  const wires=[];
  for(const wire of schematic.connections){
   const a=bindings.get(endpoint(wire.a.instance_id,wire.a.terminal_id)),b=bindings.get(endpoint(wire.b.instance_id,wire.b.terminal_id));
   const row={wire_id:wire.id,source_a:{...wire.a},source_b:{...wire.b},physical_a:a?.id||null,physical_b:b?.id||null,state:'missing-physical-terminal',points_mm:[]};
   if(a&&b){const from=await point(a),to=await point(b);if(!from||!to)row.state='outside-active-view';else if(Math.hypot(...from.map((n,i)=>n-to[i]))<=1e-6)row.state='coincident-authored-locations';else{row.state='ready';row.points_mm=[from,to];}}
   wires.push(row);
  }
  wires.sort((a,b)=>a.wire_id<b.wire_id?-1:a.wire_id>b.wire_id?1:0);
  return{kind:'adigun-source-wire-centrelines',version:1,units:'mm',classification:'project-authored-source-wire-centrelines',wires,scope:'Straight centre lines from actual source connections and authored mesh locations. No gauge, insulation, clearance, physical routing or electrical-device model inferred.'};
 }
 const api={MAX_WIRES,compile};if(node)module.exports=api;else root.AdigunPhysicalWireCentrelines=api;
})(globalThis);
