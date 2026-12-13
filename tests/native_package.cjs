const assert=require('node:assert/strict'),fs=require('node:fs');
const {pack,unpack,crc32}=require('../frontend/bridge/package.js');
assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
const files=new Map([['project.mwa',new TextEncoder().encode('{"version":1}')],['panel.mwt',new TextEncoder().encode('{"version":0,"name":"Yorùbá"}')]]);
const zip=pack(files),back=unpack(zip);assert.deepEqual(back,files);fs.mkdirSync('.work',{recursive:true});fs.writeFileSync('.work/native-package-test.zip',zip);
for(const index of [0,14,30,zip.length-22,zip.length-10]){const bad=zip.slice();bad[index]^=0xff;assert.throws(()=>unpack(bad));}
assert.throws(()=>pack(new Map([['../bad.mwa',new Uint8Array()],['panel.mwt',new Uint8Array()]])));
assert.throws(()=>unpack(zip.slice(0,-1)));
assert.throws(()=>pack(new Map([['big.mwa',new Uint8Array(16*1024*1024+1)],['panel.mwt',new Uint8Array()]])));
console.log('PASS: native ZIP CRC, exact bytes, independent-reader fixture, corruption/path/budget rejection');
const wide=new Map(Array.from({length:1024},(_,i)=>['part'+i+'.mwc',new Uint8Array([123,125])]));assert.deepEqual(unpack(pack(wide)),wide);wide.set('extra.mwc',new Uint8Array());assert.throws(()=>pack(wide));console.log('PASS: 1024-entry native source transport and excess-count rejection retain byte/CRC/path guards');
const boundary=new Map(Array.from({length:1024},(_,i)=>['boundary'+i+'.mwc',new Uint8Array(i===0?16*1024*1024:0)]));const fullZip=pack(boundary);assert(fullZip.length>16*1024*1024+32768);assert.equal(unpack(fullZip).get('boundary0.mwc').length,16*1024*1024);boundary.set('boundary1.mwc',new Uint8Array(1));assert.throws(()=>pack(boundary));console.log('PASS: full 16 MiB payload plus bounded 1024-file headers roundtrips without raising the payload budget');

const api=require('../frontend/bridge/package.js');
function fixture(assembly){return new Map([['project.mwa',new TextEncoder().encode(JSON.stringify(assembly))],['panel.mwt',new TextEncoder().encode(JSON.stringify({version:0,surfaces:[{name:'Panel',width:450,height:550}]}))]]);}
const assembly={version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[{surfaces:[],anchors_constraints:[]}]};
assert.equal(api.validate(fixture(assembly)).assembly,'project.mwa');
assert.throws(()=>api.validate(fixture({...assembly,template:'../panel.mwt'})));
assert.throws(()=>api.validate(fixture({...assembly,main_document:{pages:[{}]}})));
assert.throws(()=>api.validate(fixture({...assembly,surface_trees:[{surfaces:[],anchors_constraints:[{type:1}]}]})));
assert.throws(()=>api.validate(fixture({...assembly,surface_trees:[{surfaces:[{id:'Generic',opts:8,parent:0}],anchors_constraints:[]}]})));
assert.throws(()=>api.validate(fixture({...assembly,surface_trees:[{surfaces:[{id:'Missing',opts:0,parent:-1}],anchors_constraints:[]}]})));
console.log('PASS: native package reference, drawing scope, hierarchy cycle and source-file guards');

// Original extensible source files declare strip width, not fixed-part height.
const encoder=new TextEncoder(),railSource=fs.readFileSync('vendor/panelmaster/components/dist/DinRiel.mwc');
const railAssembly={...assembly,surface_trees:[{name:'Panel',anchors:[
 {name:'Axis',type:0,opts:0,val:-40},{name:'Start',type:1,opts:0,val:-180},{name:'End',type:1,opts:0,val:180}],anchors_constraints:[],surfaces:[
 {id:'DinRiel',name:'Rail',type:1,opts:0,parent:-1,anchors:['Axis','Start','End'],pos:{x:0,y:-40},size:{w:360,h:35},rotation:0,anchor_align:0,left_cut:0,right_cut:0}]}]};
function railFixture(value=railAssembly){const result=fixture(value);result.set('DinRiel.mwc',new Uint8Array(railSource));return result;}
assert.equal(api.validate(railFixture()).assembly,'project.mwa');assert.deepEqual(api.unpack(api.pack(railFixture())).get('DinRiel.mwc'),new Uint8Array(railSource),'Actual extensible source bytes are preserved');
for(const change of [r=>r.surface_trees[0].surfaces[0].anchors[2]='Missing',r=>r.surface_trees[0].surfaces[0].anchors=['Start','Axis','End'],r=>r.surface_trees[0].surfaces[0].anchor_align=99,r=>r.surface_trees[0].surfaces[0].size.w=0,r=>r.surface_trees[0].anchors.push({...r.surface_trees[0].anchors[0]}),r=>r.surface_trees[0].surfaces[0].parent=1]){const value=structuredClone(railAssembly);change(value);assert.throws(()=>api.validate(railFixture(value)));}
for(const change of [r=>r.type=9,r=>r.width=0,r=>r.width='35',r=>r.type=0]){const value=JSON.parse(railSource);change(value);const files=railFixture();files.set('DinRiel.mwc',encoder.encode(JSON.stringify(value)));assert.throws(()=>api.validate(files));}
console.log('PASS: original extensible width schema, exact source bytes, anchor/geometry guards and ordered native parents');

(async()=>{
 const example={...assembly,surface_trees:[{surfaces:[{id:'Generic',name:'Part',opts:8,parent:-1}],anchors_constraints:[]}]};
 const original=fixture(example),uuid='cfddc04a-962b-40ae-9b4f-2aa860191bad';
 const registry={version:1,instances:[{uuid,tree_index:0,surface_name:'Part',catalog_id:'Generic'}]};
 const sealed=await api.sealIdentities(original,registry);
 assert.deepEqual(original,fixture(example),'Native source bytes stay unchanged');
 const reopened=await api.verify(unpack(pack(sealed)));
 assert.deepEqual(reopened.identities.instances,registry.instances);
 const bad=new Map(sealed);bad.set('panel.mwt',new TextEncoder().encode(JSON.stringify({version:0,surfaces:[{width:451,height:550}]})));
 await assert.rejects(()=>api.verify(bad),/hash mismatch/);
 const edit=fn=>{const files=new Map(sealed),meta=JSON.parse(new TextDecoder().decode(files.get(api.ID_FILE)));fn(meta);files.set(api.ID_FILE,new TextEncoder().encode(JSON.stringify(meta)));return files;};
 for(const mutate of [m=>m.instances.push({...m.instances[0]}),m=>m.instances[0].uuid='invalid',m=>m.instances[0].surface_name='Other',m=>m.instances=[],m=>m.extra=true,m=>delete m.native_files_sha256['panel.mwt']])await assert.rejects(()=>api.verify(edit(mutate)));
 assert.equal((await api.verify(original)).identities,null,'Legacy native ZIPs remain readable');
 assert.equal((await api.verify(original)).report,null,'Native-only packages do not invent report state');
 const citation={document:'transport-fixture',clause:'explicit QF1',locator:'UTF-8 Yorùbá · no physical rating claim'};
 const report={format:'adigun-native-binding-report-v2',graph_sha256:'a'.repeat(64),snapshot_sha256:'b'.repeat(64),units:'mm',bindings:[{component_id:'QF1',instance_uuid:uuid,kind:'breaker',tree_index:0,surface:{id:'Generic',name:'Part',x_mm:25,y_mm:40,width_mm:35.4,height_mm:86.3,rotation_deg:90},mapping_citation:citation,electrical_citation:citation}],unbound_components:[],unbound_instance_uuids:[],surfaces_without_instance_ids:[],scope:'Read-only transport fixture'};
 const reportBytes=new TextEncoder().encode(JSON.stringify(report,null,2)),withReport=new Map(original);withReport.set(api.REPORT_FILE,reportBytes);
 await assert.rejects(()=>api.verify(withReport),/requires native instance identities/);
 const sealedReport=await api.sealIdentities(withReport,registry),reportRoundtrip=await api.verify(unpack(pack(sealedReport)));
 assert.deepEqual(reportRoundtrip.report,report);assert.deepEqual(reportRoundtrip.files.get(api.REPORT_FILE),reportBytes,'Authored report bytes survive storage');
 for(const[name,bytes]of original)assert.deepEqual(reportRoundtrip.files.get(name),bytes,'Report storage never rewrites native files');
 const tamperedReport=new Map(sealedReport);tamperedReport.set(api.REPORT_FILE,new TextEncoder().encode(JSON.stringify({...report,scope:'Changed but still structurally valid'})));
 await assert.rejects(()=>api.verify(tamperedReport),/hash mismatch/);
 const invalidReport=new Map(sealedReport);invalidReport.set(api.REPORT_FILE,new TextEncoder().encode('{"format":"invalid"}'));await assert.rejects(()=>api.verify(invalidReport));
 const oversizedReport=new Map(sealedReport);oversizedReport.set(api.REPORT_FILE,new Uint8Array(2*1024*1024+1));await assert.rejects(()=>api.verify(oversizedReport),/exceeds 2 MiB/);
 assert.throws(()=>pack(new Map([['other.json',new Uint8Array()],['panel.mwt',new Uint8Array()]])));
 const electrical=require('../frontend/bridge/electrical-design.js');
 const graph={schema_version:'1.1',revision:1,project:'Stored authored graph · Yorùbá',components:[{id:'QF1',kind:'breaker',terminals:['1','2'],citation,rated_current_a:null}],wires:[],plc_tags:[]};
 const design={version:1,kind:'adigun-electrical-design',graph,bindings:{version:2,graph_sha256:await electrical.fingerprint(graph),bindings:[{component_id:'QF1',instance_uuid:uuid,catalog_id:'Generic',citation}]}};
 const designBytes=new TextEncoder().encode(JSON.stringify(design,null,2)),withDesign=new Map(original);withDesign.set(api.DESIGN_FILE,designBytes);
 await assert.rejects(()=>api.verify(withDesign),/requires native instance identities/);
 const sealedDesign=await api.sealIdentities(withDesign,registry),designRoundtrip=await api.verify(unpack(pack(sealedDesign)));
 assert.deepEqual(designRoundtrip.design,design);
 assert.deepEqual(designRoundtrip.files.get(api.DESIGN_FILE),designBytes,'Authored design bytes survive transport');
 for(const[name,bytes]of original)assert.deepEqual(designRoundtrip.files.get(name),bytes,'Electrical storage preserves original native bytes');
 const combined=new Map(withDesign),currentReport={...report,graph_sha256:design.bindings.graph_sha256};combined.set(api.REPORT_FILE,new TextEncoder().encode(JSON.stringify(currentReport)));
 assert.ok((await api.sealIdentities(combined,registry)).has(api.DESIGN_FILE));
 for(const change of [r=>r.graph_sha256='0'.repeat(64),r=>r.bindings[0].mapping_citation.clause='Different assignment',r=>r.bindings[0].instance_uuid='12345678-1234-4234-8234-123456789abc',r=>r.bindings[0].surface.id='Other',r=>r.unbound_components.push('QF1')]){
  const stale=structuredClone(currentReport);change(stale);const conflict=new Map(combined);conflict.set(api.REPORT_FILE,new TextEncoder().encode(JSON.stringify(stale)));
  await assert.rejects(()=>api.sealIdentities(conflict,registry),/differs from the authored/);
 }
 const badDesign=new Map(withDesign),changed=structuredClone(design);changed.graph.project='Changed source';badDesign.set(api.DESIGN_FILE,new TextEncoder().encode(JSON.stringify(changed)));
 await assert.rejects(()=>api.sealIdentities(badDesign,registry),/fingerprint mismatch/);
 const changedBytes=new Map(sealedDesign);changedBytes.set(api.DESIGN_FILE,new TextEncoder().encode(JSON.stringify(design)));
 await assert.rejects(()=>api.verify(changedBytes),/hash mismatch/);
 const tooLarge=new Map(sealedDesign);tooLarge.set(api.DESIGN_FILE,new Uint8Array(2*1024*1024+1));await assert.rejects(()=>api.verify(tooLarge),/exceeds 2 MiB/);
 assert.equal((await api.verify(original)).design,null);
 console.log('PASS: full electrical design archive, authored/native byte preservation and stale-report rejection');
 console.log('PASS: identity/report companions, exact authored/native bytes, hash tamper rejection, bounded input and legacy compatibility');
})().catch(error=>{console.error(error);process.exitCode=1;});
