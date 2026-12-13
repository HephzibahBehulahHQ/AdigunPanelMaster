const fs=require('node:fs'),assert=require('node:assert/strict');
const A=require('../frontend/bridge/verification-artifacts.js');
(async()=>{const {receipt,design,forged}=JSON.parse(fs.readFileSync(0,'utf8'));const original=JSON.stringify(receipt);
 const checked=await A.checkedReceipt(receipt,receipt.design_sha256);assert.deepEqual(checked,receipt);assert.deepEqual(await A.replayReceipt(receipt,design),receipt);
 await assert.rejects(A.traceCsv(receipt,'0'.repeat(64)));const tampered=structuredClone(receipt);tampered.result.trace[0].level=0.9;await assert.rejects(A.checkedReceipt(tampered));
 // A self-consistent hash is not proof of computation. Actual replay is required.
 await A.checkedReceipt(forged);await assert.rejects(A.replayReceipt(forged,design));
 assert.equal(JSON.stringify(receipt),original);process.stdout.write(new TextDecoder().decode(await A.traceCsv(receipt,receipt.design_sha256)));
})().catch(error=>{console.error(error);process.exit(1);});
