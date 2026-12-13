/* Real browser runtime agrees with independently computed Python receipts. */
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
module.exports=async({frame})=>{
 const fixtures=JSON.parse(execFileSync('python',['-c',`
import json
from engines.drainage import reference_graph
from engines.verification import verify_design
from engines.verification_artifacts import trace_csv
from schemas.electrical import make_electrical_design
rows=[]
for polarity in ('NO','NC'):
    design=make_electrical_design(reference_graph(polarity))
    receipt=verify_design(design)
    rows.append({'design':design.model_dump(mode='json'),'receipt':receipt,'csv':trace_csv(receipt).decode()})
print(json.dumps(rows,allow_nan=False))
`],{encoding:'utf8',timeout:30000}));
 const result=await frame.locator('body').evaluate(async (_body,fixtures)=>{
  const state=()=>JSON.stringify({design:AdigunElectricalProject.getDesign(),native:Module.ccall('pm_snapshot','string',[],[]),ids:Module.ccall('pm_instance_ids','string',[],[])}),before=state(),rows=[];
  for(const sample of fixtures){
   const receipt=await AdigunDrainageVerification.verifyDesign(sample.design,{},sample.receipt.design_sha256);
   const csv=new TextDecoder().decode(await AdigunVerificationArtifacts.traceCsv(receipt,sample.receipt.design_sha256));
   const replay=await AdigunVerificationArtifacts.replayReceipt(receipt,sample.design);
   let staleRejected=false;try{await AdigunDrainageVerification.verifyDesign(sample.design,{},'0'.repeat(64));}catch{staleRejected=true;}
   rows.push({receipt,csv,replay,staleRejected});
  }
  return {rows,unchanged:state()===before};
 },fixtures);
 assert.equal(result.unchanged,true,'Verification must not replace authored data or native geometry/identities');
 for(let i=0;i<fixtures.length;i++){
  assert.deepEqual(result.rows[i].receipt,fixtures[i].receipt);
  assert.deepEqual(result.rows[i].replay,fixtures[i].receipt);
  assert.equal(result.rows[i].csv,fixtures[i].csv);
  assert.equal(result.rows[i].staleRejected,true);
 }
 assert.equal(result.rows[0].receipt.result.passed,false);
 assert.equal(result.rows[1].receipt.result.passed,true);
};
