/* Explicit ideal manual continuity. No trip, current, voltage or hardware claim. */
(function(root){'use strict';
 const node=typeof module!=='undefined'&&module.exports,S=node?require('./qet-schematic.js'):root.AdigunQETSchematic,T=node?require('./physical-terminals.js'):root.AdigunPhysicalTerminals,A=node?require('./live-assembly.js'):root.AdigunLiveAssembly;
 const FILE='adigun-source-contact-models.json',KIND='adigun-source-contact-models',CLASSIFICATION='project-authored-ideal-continuity',MAX_BYTES=1024*1024;
 const CONTRACT=Object.freeze({kind:'ideal-manual-contact-v1',catalog_id:'APM_DETAIL_9b6167c7a185e5f7e8c0c65b9ddc6f01c572d89d',definition_id:'QET_fd1df95aac18391bec89969294a0ec7d509e65d31b72559770e3ef065ef920a5',a:'port-4bc9f11b-af63-4db3-86fa-e39aed2097cb',b:'port-43b1df3a-c1d0-4947-ae97-f224c1fe15e5'});
 const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,encoder=new TextEncoder();
 function exact(v,fields){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join('|')!==fields.slice().sort().join('|'))throw Error('Invalid ideal-contact fields');}
 function uuid(v){if(typeof v!=='string'||!UUID.test(v))throw Error('Invalid contact UUID');return v;}
 function text(v){if(typeof v!=='string'||!v.trim()||v.length>8192||v.includes('\0'))throw Error('Invalid contact citation');for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=v.charCodeAt(++i);if(!(n>=0xdc00&&n<=0xdfff))throw Error('Invalid contact Unicode');}else if(c>=0xdc00&&c<=0xdfff)throw Error('Invalid contact Unicode');}return v;}
 const endpoint=(symbol,port)=>symbol+'\0'+port;
 async function prepare(ctx){await S.verifyBank(ctx.schematicBank);const schematic=S.validate(ctx.schematic,ctx.schematicBank),terminals=T.validate(ctx.physicalTerminals,ctx);return {schematic,terminals,defs:S.index(ctx.schematicBank)};}
 function checked(value,ctx,prepared){exact(value,['kind','version','classification','models']);if(value.kind!==KIND||value.version!==1||value.classification!==CLASSIFICATION||!Array.isArray(value.models)||value.models.length>4096)throw Error('Unsupported ideal-contact document');
  const ids=new Set(),symbols=new Set(),native=new Set(),physical=new Map(prepared.terminals.terminals.map(t=>[t.id,t]));
  const models=value.models.map(row=>{exact(row,['id','kind','native_uuid','catalog_id','schematic_uuid','definition_id','a_terminal_id','b_terminal_id','closed','citation']);
   const id=uuid(row.id),native_uuid=uuid(row.native_uuid),schematic_uuid=uuid(row.schematic_uuid),a_terminal_id=uuid(row.a_terminal_id),b_terminal_id=uuid(row.b_terminal_id);
   if(ids.has(id)||symbols.has(schematic_uuid)||native.has(native_uuid)||row.kind!==CONTRACT.kind||row.catalog_id!==CONTRACT.catalog_id||row.definition_id!==CONTRACT.definition_id||typeof row.closed!=='boolean'||a_terminal_id===b_terminal_id)throw Error('Unsupported or duplicate ideal-contact mapping');
   const definition=prepared.defs.get(row.definition_id);if(!definition||!definition.terminals.some(t=>t.id===CONTRACT.a)||!definition.terminals.some(t=>t.id===CONTRACT.b))throw Error('Contact source contract changed');
   for(const [physicalId,sourcePort] of [[a_terminal_id,CONTRACT.a],[b_terminal_id,CONTRACT.b]]){const terminal=physical.get(physicalId);if(!terminal||terminal.native_uuid!==native_uuid||terminal.catalog_id!==row.catalog_id||!terminal.bindings.some(b=>b.schematic_uuid===schematic_uuid&&b.definition_id===row.definition_id&&b.terminal_id===sourcePort))throw Error('Contact requires both explicitly authored physical/source terminals');}
   const pa=T.sourcePoint(physical.get(a_terminal_id),ctx.sourceBank),pb=T.sourcePoint(physical.get(b_terminal_id),ctx.sourceBank);if(Math.hypot(...pa.map((n,i)=>n-pb[i]))<=1e-6)throw Error('Ideal contact needs distinct authored physical locations');
   exact(row.citation,['document','clause','locator']);ids.add(id);symbols.add(schematic_uuid);native.add(native_uuid);
   return {id,kind:CONTRACT.kind,native_uuid,catalog_id:row.catalog_id,schematic_uuid,definition_id:row.definition_id,a_terminal_id,b_terminal_id,closed:row.closed,citation:Object.fromEntries(['document','clause','locator'].map(k=>[k,text(row.citation[k])]))};
  }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const result={kind:KIND,version:1,classification:CLASSIFICATION,models};if(encoder.encode(JSON.stringify(result)).length>MAX_BYTES)throw Error('Contact models exceed1 MiB');return result;
 }
 async function validate(value,ctx){return checked(value,ctx,await prepare(ctx));}
 async function bytes(value,ctx){return encoder.encode(JSON.stringify(await validate(value,ctx)));}
 async function parse(input,ctx){if(!(input instanceof Uint8Array)||input.length>MAX_BYTES)throw Error('Invalid contact-model bytes');return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input)),ctx);}
 function empty(){return {kind:KIND,version:1,classification:CLASSIFICATION,models:[]};}
 async function continuity(value,ctx,from,to){const prepared=await prepare(ctx),models=checked(value,ctx,prepared),known=new Map(),possible=new Map(),modeled=new Map(models.models.map(m=>[m.schematic_uuid,m]));
  for(const model of models.models){if(typeof ctx.readLoadedDefinition!=='function'||!A.verifyDefinition(await ctx.readLoadedDefinition(model.native_uuid),model.native_uuid,ctx.sourceBank.get(model.catalog_id)))throw Error('Actual loaded native contact definition differs from its reviewed source');}
  function addNode(key){if(known.has(key))throw Error('Duplicate graph endpoint');if(known.size>=100000)throw Error('Continuity node budget exceeded');known.set(key,[]);possible.set(key,[]);}
  for(const instance of prepared.schematic.instances)for(const p of prepared.defs.get(instance.definition_id).terminals)addNode(endpoint(instance.id,p.id));
  function declared(p){exact(p,['instance_id','terminal_id']);uuid(p.instance_id);if(typeof p.terminal_id!=='string')throw Error('Invalid continuity endpoint');const key=endpoint(p.instance_id,p.terminal_id);if(!known.has(key))throw Error('Continuity endpoint is not a declared source port');return key;}
  const start=declared(from),target=declared(to);let edgeCount=0;
  function edge(graph,a,b,proof){if(++edgeCount>300000)throw Error('Continuity edge budget exceeded');graph.get(a).push({to:b,proof});graph.get(b).push({to:a,proof});}
  for(const wire of prepared.schematic.connections){const a=declared(wire.a),b=declared(wire.b),proof={kind:'wire',id:wire.id};edge(known,a,b,proof);edge(possible,a,b,proof);}
  for(const model of models.models)if(model.closed){const a=endpoint(model.schematic_uuid,CONTRACT.a),b=endpoint(model.schematic_uuid,CONTRACT.b),proof={kind:CONTRACT.kind,id:model.id,state:'closed'};edge(known,a,b,proof);edge(possible,a,b,proof);}
  // Unknown device internals are potential paths, never silently assumed open.
  for(const instance of prepared.schematic.instances){const ports=prepared.defs.get(instance.definition_id).terminals;if(modeled.has(instance.id)||ports.length<2)continue;const hub='unknown\0'+instance.id;possible.set(hub,[]);for(const port of ports)edge(possible,endpoint(instance.id,port.id),hub,{kind:'unsupported-device',instance_id:instance.id});}
  for(const graph of [known,possible])for(const adjacent of graph.values())adjacent.sort((a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);return x<y?-1:x>y?1:0;});
  function search(graph){const parent=new Map([[start,null]]),queue=[start];for(let i=0;i<queue.length;i++){const current=queue[i];if(current===target){const path=[];let next=current;while(parent.get(next)){const e=parent.get(next);path.push(e.proof);next=e.from;}return path.reverse();}for(const edge of graph.get(current)||[])if(!parent.has(edge.to)){parent.set(edge.to,{from:current,proof:edge.proof});queue.push(edge.to);}}return null;}
  const certain=search(known),potential=certain===null?search(possible):null;
  return {kind:'adigun-source-continuity-result',version:1,classification:CLASSIFICATION,status:certain!==null?'connected':potential!==null?'unsupported':'disconnected',path:certain||[],unsupported_instances:[...new Set((potential||[]).filter(p=>p.kind==='unsupported-device').map(p=>p.instance_id))].sort(),scope:'Ideal declared continuity only; no voltage, current, protective trip or hardware validation',declared_models:models.models.length};
 }
 const api={FILE,KIND,CLASSIFICATION,MAX_BYTES,CONTRACT,empty,validate,bytes,parse,continuity};if(node)module.exports=api;else root.AdigunSourceContactModels=api;
})(globalThis);
