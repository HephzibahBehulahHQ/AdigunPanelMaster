/* AdigunPanel Master authored graph/configuration contract. No native guesses. */
(function(root){
'use strict';
const MAX=2*1024*1024, encoder=new TextEncoder();
const KINDS=['source','breaker','contactor','overload','motor','plc','sensor','terminal'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function keys(value,required,optional=[]){
 if(!value||typeof value!=='object'||Array.isArray(value)||required.some(k=>!Object.hasOwn(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))throw Error('Invalid electrical design fields');
}
function text(value){
 if(typeof value!=='string'||value.length<1||value.length>8192)throw Error('Invalid electrical design text');
 // Reject unpaired UTF-16 surrogates instead of replacing authored data.
 for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const next=value.charCodeAt(++i);if(!(next>=0xdc00&&next<=0xdfff))throw Error('Invalid Unicode scalar');}else if(c>=0xdc00&&c<=0xdfff)throw Error('Invalid Unicode scalar');}
 return value;
}
function list(value,max){if(!Array.isArray(value)||value.length>max)throw Error('Electrical design array exceeds bounds');return value;}
function positive(value){if(typeof value!=='number'||!Number.isFinite(value)||value<=0)throw Error('Expected positive finite engineering value');return value;}
function choice(value,choices){if(!choices.includes(value))throw Error('Unsupported electrical design value');return value;}
function citation(value){keys(value,['document','clause','locator']);return {document:text(value.document),clause:text(value.clause),locator:text(value.locator)};}
function unique(values){if(new Set(values).size!==values.length)throw Error('Duplicate electrical identity');}
function ref(value){keys(value,['component','terminal']);return {component:text(value.component),terminal:text(value.terminal)};}
function componentModel(c){
 keys(c,['id','kind','terminals','citation'],['rated_current_a']);
 const id=text(c.id);if(!/^[A-Za-z][A-Za-z0-9_-]*$/.test(id))throw Error('Invalid component identity');
 const terminals=list(c.terminals,8192).map(text);if(!terminals.length||terminals.some(t=>!t.trim()))throw Error('Missing component terminal');unique(terminals);
 return {id,kind:choice(c.kind,KINDS),terminals,citation:citation(c.citation),rated_current_a:c.rated_current_a==null?null:positive(c.rated_current_a)};
}
function wireModel(w){
 keys(w,['id','source','destination','role','gauge_mm2','citation'],['contact','color']);
 if(w.color!=null&&(typeof w.color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(w.color)))throw Error('Invalid wire color');
 return {id:text(w.id),source:ref(w.source),destination:ref(w.destination),role:choice(w.role,['power','control']),contact:w.contact==null?null:choice(w.contact,['NO','NC']),gauge_mm2:positive(w.gauge_mm2),...(w.color==null?{}:{color:w.color}),citation:citation(w.citation)};
}
function tagModel(t){
 keys(t,['id','address','wire_id','expected_contact','citation']);
 return {id:text(t.id),address:text(t.address),wire_id:text(t.wire_id),expected_contact:choice(t.expected_contact,['NO','NC']),citation:citation(t.citation)};
}
function graphModel(value){
 keys(value,['revision','project','components','wires','plc_tags'],['schema_version']);
 if(value.schema_version!=='1.1')throw Error('Electrical designs require shared graph schema 1.1');
 if(!Number.isSafeInteger(value.revision)||value.revision<1)throw Error('Invalid graph revision');
 const components=list(value.components,4096).map(componentModel);
 unique(components.map(c=>c.id));const byId=new Map(components.map(c=>[c.id,c]));
 const wires=list(value.wires,8192).map(wireModel);
 for(const wire of wires){
  for(const endpoint of [wire.source,wire.destination])if(!byId.get(endpoint.component)?.terminals.includes(endpoint.terminal))throw Error('Wire endpoint is not a declared terminal');
  if(wire.source.component===wire.destination.component&&wire.source.terminal===wire.destination.terminal)throw Error('Self-terminal wire');
 }
 unique(wires.map(w=>w.id));const byWire=new Map(wires.map(w=>[w.id,w]));
 const plc_tags=list(value.plc_tags,8192).map(tagModel);
 for(const tag of plc_tags){const wire=byWire.get(tag.wire_id);if(!wire||wire.role!=='control'||wire.contact===null)throw Error('PLC tag requires a control contact wire');}
 unique(plc_tags.map(t=>t.id));unique(plc_tags.map(t=>t.address));
 return {schema_version:'1.1',revision:value.revision,project:text(value.project),components,wires,plc_tags};
}
function canonical(value){
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
function canonicalGraph(value){
 const graph=graphModel(value);
 for(const field of ['components','wires','plc_tags'])graph[field].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return encoder.encode(canonical(graph));
}
async function fingerprint(graph){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',canonicalGraph(graph)))].map(v=>v.toString(16).padStart(2,'0')).join('');}
async function parseDesign(source){
 if(typeof source!=='string'||encoder.encode(source).length>MAX)throw Error('Electrical design exceeds 2 MiB');
 const value=JSON.parse(source);keys(value,['graph','bindings'],['version','kind']);
 if((value.version===undefined?1:value.version)!==1||(value.kind===undefined?'adigun-electrical-design':value.kind)!=='adigun-electrical-design')throw Error('Unsupported electrical design version');
 const graph=graphModel(value.graph),mapping=value.bindings;
 keys(mapping,['graph_sha256','bindings'],['version']);
 if((mapping.version===undefined?2:mapping.version)!==2||typeof mapping.graph_sha256!=='string'||!/^[0-9a-f]{64}$/.test(mapping.graph_sha256)||await fingerprint(graph)!==mapping.graph_sha256)throw Error('Electrical graph fingerprint mismatch');
 const ids=new Set(graph.components.map(c=>c.id));
 const bindings=list(mapping.bindings,4096).map(b=>{
  keys(b,['component_id','instance_uuid','catalog_id','citation']);
  const component_id=text(b.component_id),instance_uuid=text(b.instance_uuid);
  if(!ids.has(component_id)||!UUID.test(instance_uuid))throw Error('Invalid explicit native assignment');
  return {component_id,instance_uuid,catalog_id:text(b.catalog_id),citation:citation(b.citation)};
 });
 unique(bindings.map(b=>b.component_id));unique(bindings.map(b=>b.instance_uuid));
 return {version:1,kind:'adigun-electrical-design',graph,bindings:{version:2,graph_sha256:mapping.graph_sha256,bindings}};
}
function reportMatches(report,design){
 if(report.graph_sha256!==design.bindings.graph_sha256||report.bindings.length!==design.bindings.bindings.length)return false;
 const components=new Map(design.graph.components.map(c=>[c.id,c]));
 const assignments=new Map(design.bindings.bindings.map(b=>[b.component_id,b]));
 for(const row of report.bindings){const mapping=assignments.get(row.component_id),component=components.get(row.component_id);
  if(!mapping||!component||row.instance_uuid!==mapping.instance_uuid||row.surface.id!==mapping.catalog_id||row.kind!==component.kind||canonical(row.mapping_citation)!==canonical(mapping.citation)||canonical(row.electrical_citation)!==canonical(component.citation))return false;
 }
 const unbound=design.graph.components.filter(c=>!assignments.has(c.id)).map(c=>c.id).sort();
 return canonical([...report.unbound_components].sort())===canonical(unbound);
}
const api={graphModel,canonicalGraph,fingerprint,parseDesign,reportMatches,componentModel,wireModel,tagModel,citation};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunElectricalDesign=api;
})(globalThis);
