/* Read-only report contract and exact UUID/native matching. No inferred circuit. */
(function(root){
'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/;
const kinds=['source','breaker','contactor','overload','motor','plc','sensor','terminal'];
function requireValue(test){if(!test)throw Error('Invalid binding report');}
function text(value,max=8192){requireValue(typeof value==='string'&&value.length>0&&value.length<=max&&!value.includes('\0'));}
function exact(value,keys){requireValue(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key)));}
function number(value,positive=false){requireValue(typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=1e8&&(!positive||value>=0));}
function index(value){requireValue(Number.isInteger(value)&&value>=0);}
function citation(value){exact(value,['document','clause','locator']);Object.values(value).forEach(value=>text(value));}
function surface(value){exact(value,['id','name','x_mm','y_mm','width_mm','height_mm','rotation_deg']);text(value.id,256);text(value.name);for(const field of ['x_mm','y_mm','rotation_deg'])number(value[field]);number(value.width_mm,true);number(value.height_mm,true);}
function validateReport(value){
 exact(value,['format','graph_sha256','snapshot_sha256','units','bindings','unbound_components','unbound_instance_uuids','surfaces_without_instance_ids','scope']);
 requireValue(value.format==='adigun-native-binding-report-v2'&&value.units==='mm'&&typeof value.graph_sha256==='string'&&typeof value.snapshot_sha256==='string'&&HASH.test(value.graph_sha256)&&HASH.test(value.snapshot_sha256));text(value.scope);
 requireValue(Array.isArray(value.bindings)&&value.bindings.length<=4096);
 const ids=new Set(),uuids=new Set();
 for(const row of value.bindings){
  exact(row,['component_id','instance_uuid','kind','tree_index','surface','mapping_citation','electrical_citation']);
  text(row.component_id,256);requireValue(/^[A-Za-z][A-Za-z0-9_-]*$/.test(row.component_id)&&typeof row.instance_uuid==='string'&&UUID.test(row.instance_uuid)&&kinds.includes(row.kind));
  index(row.tree_index);surface(row.surface);citation(row.mapping_citation);citation(row.electrical_citation);
  requireValue(!ids.has(row.component_id)&&!uuids.has(row.instance_uuid));ids.add(row.component_id);uuids.add(row.instance_uuid);
 }
 requireValue(Array.isArray(value.unbound_components)&&value.unbound_components.length<=4096);
 value.unbound_components.forEach(value=>text(value,256));
 requireValue(Array.isArray(value.unbound_instance_uuids)&&value.unbound_instance_uuids.length<=10000&&value.unbound_instance_uuids.every(value=>typeof value==='string'&&UUID.test(value)));
 requireValue(Array.isArray(value.surfaces_without_instance_ids)&&value.surfaces_without_instance_ids.length<=10000);
 for(const row of value.surfaces_without_instance_ids){exact(row,['tree_index','name','catalog_id']);index(row.tree_index);text(row.name);text(row.catalog_id,256);}
 return JSON.parse(JSON.stringify(value));
}
function parseReport(source){
 requireValue(typeof source==='string'&&new TextEncoder().encode(source).length<=2*1024*1024);
 return validateReport(JSON.parse(source));
}
function resolveRows(report,snapshot,registry){
 requireValue(snapshot&&snapshot.kind==='panelmaster-native-geometry'&&snapshot.version===1&&snapshot.units==='mm'&&Array.isArray(snapshot.trees)&&snapshot.trees.length<=100);
 requireValue(registry&&registry.version===1&&Array.isArray(registry.instances)&&registry.instances.length<=10000);
 const surfaces=new Map(),instances=new Map(),selectors=new Set(),treeIDs=new Set();
 for(const tree of snapshot.trees){
  index(tree.tree_index);requireValue(!treeIDs.has(tree.tree_index)&&Array.isArray(tree.surfaces)&&tree.surfaces.length<=10000);treeIDs.add(tree.tree_index);
  for(const part of tree.surfaces){surface(part);const key=JSON.stringify([tree.tree_index,part.name]);requireValue(!surfaces.has(key));surfaces.set(key,part);}
 }
 for(const entry of registry.instances){
  requireValue(entry&&typeof entry.uuid==='string'&&UUID.test(entry.uuid));index(entry.tree_index);text(entry.surface_name);text(entry.catalog_id,256);
  const key=JSON.stringify([entry.tree_index,entry.surface_name]),part=surfaces.get(key);
  requireValue(!instances.has(entry.uuid)&&!selectors.has(key)&&part&&part.id===entry.catalog_id);
  instances.set(entry.uuid,{...entry,surface:part});selectors.add(key);
 }
 return report.bindings.map(binding=>{
  const instance=instances.get(binding.instance_uuid);
  return {binding,instance:instance||null,state:!instance?'missing':instance.catalog_id!==binding.surface.id?'catalog':'ready'};
 });
}
const api={validateReport,parseReport,resolveRows};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunGraphReview=api;
})(globalThis);
