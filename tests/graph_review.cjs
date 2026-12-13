const assert=require('node:assert/strict');
const api=require('../frontend/bridge/graph-review.js');
const uuid='cfddc04a-962b-40ae-9b4f-2aa860191bad',other='e479ef3e-0b23-444b-8ab6-a6dfbb76d7f0';
const part={id:'Breaker2P',name:'Breaker',x_mm:25,y_mm:40,width_mm:35.4,height_mm:86.3,rotation_deg:90};
const citation={document:'test-fixture',clause:'explicit QF1',locator:'<script>authored text</script>'};
const report={format:'adigun-native-binding-report-v2',graph_sha256:'a'.repeat(64),snapshot_sha256:'b'.repeat(64),units:'mm',bindings:[{component_id:'QF1',instance_uuid:uuid,kind:'breaker',tree_index:0,surface:part,mapping_citation:citation,electrical_citation:citation}],unbound_components:[],unbound_instance_uuids:[],surfaces_without_instance_ids:[],scope:'Read-only fixture'};
const snapshot={kind:'panelmaster-native-geometry',version:1,units:'mm',trees:[{tree_index:0,surfaces:[part,{...part,name:'Copy'}]}]};
const registry={version:1,instances:[{uuid,tree_index:0,surface_name:'Breaker',catalog_id:'Breaker2P'},{uuid:other,tree_index:0,surface_name:'Copy',catalog_id:'Breaker2P'}]};
const source=JSON.stringify(report),parsed=api.parseReport(source);
assert.deepEqual(parsed,report);assert.equal(api.resolveRows(parsed,snapshot,registry)[0].state,'ready');
const moved=structuredClone(snapshot),renamed=structuredClone(registry);moved.trees[0].surfaces[0].name='Renamed';moved.trees[0].surfaces[0].x_mm=100;renamed.instances[0].surface_name='Renamed';
assert.equal(api.resolveRows(parsed,moved,renamed)[0].instance.surface.x_mm,100);
assert.equal(JSON.stringify(report),source,'Report source stays unchanged');
assert.equal(api.resolveRows(parsed,{...snapshot,trees:[{tree_index:0,surfaces:[snapshot.trees[0].surfaces[1]]}]},{version:1,instances:[registry.instances[1]]})[0].state,'missing','No same-catalog fallback');
const mismatch=structuredClone(report);mismatch.bindings[0].surface.id='Different';assert.equal(api.resolveRows(mismatch,snapshot,registry)[0].state,'catalog');
for(const change of [r=>r.graph_sha256=['a'.repeat(64)],r=>r.bindings[0].instance_uuid=[uuid],r=>r.units='px',r=>r.extra=true,r=>r.bindings.push(structuredClone(r.bindings[0])),r=>r.bindings[0].surface.x_mm=Infinity,r=>r.bindings[0].surface.width_mm=-1,r=>r.bindings[0].electrical_citation=null]){const bad=structuredClone(report);change(bad);assert.throws(()=>api.validateReport(bad));}
assert.throws(()=>api.parseReport(' '.repeat(2*1024*1024+1)));
assert.throws(()=>api.resolveRows(parsed,snapshot,{version:1,instances:[registry.instances[0],registry.instances[0]]}));
console.log('PASS: binding report contracts, exact UUID matching, live geometry, nonmutation and unsafe/mismatched input rejection');
