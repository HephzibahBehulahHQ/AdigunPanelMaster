const fs=require('node:fs'),assert=require('node:assert/strict');
const {verifyDesign,scenarioModel}=require('../frontend/bridge/drainage-verification.js');
const {fingerprint}=require('../frontend/bridge/electrical-design.js');
(async()=>{
 const input=JSON.parse(fs.readFileSync(0,'utf8')),before=JSON.stringify(input),receipts=[];
 for(const {design,scenario}of input.cases){const report=await verifyDesign(design,scenario);assert.deepEqual(await verifyDesign(design,scenario),report);receipts.push(report);await assert.rejects(verifyDesign(design,scenario,'0'.repeat(64)));}
 assert.equal(JSON.stringify(input),before,'Verification preserves caller-owned source');
 for(const value of [{step_s:0},{step_s:0.0000001},{step_s:0.123456789},{duration_s:12,step_s:0.000001},{step_s:true},{duration_s:Infinity},{inflow_per_s:2},{unknown:1}])assert.throws(()=>scenarioModel(value));
 for(const mutate of [g=>g.components.push({...g.components[0],id:'EXTRA'}),g=>g.components.find(c=>c.id==='P1').kind='terminal',g=>g.plc_tags[0].expected_contact='NO',g=>g.plc_tags[0].address='Other',g=>g.wires[0].source.terminal='95']){
  const design=structuredClone(input.cases[0].design);mutate(design.graph);design.bindings.graph_sha256=await fingerprint(design.graph);await assert.rejects(verifyDesign(design));
 }
 process.stdout.write(JSON.stringify(receipts));
})().catch(error=>{console.error(error);process.exit(1);});
