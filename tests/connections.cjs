const fs=require('node:fs'),assert=require('node:assert/strict');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
const api=require('../frontend/bridge/connections.js');
(async()=>{const graph=JSON.parse(fs.readFileSync(0,'utf8')),before=JSON.stringify(graph),model=await api.compile(graph);assert.equal(JSON.stringify(graph),before);assert.throws(()=>api.svg(model,-1));assert.throws(()=>api.svg(model,model.pages));process.stdout.write(JSON.stringify({graph_sha256:model.graph_sha256,terminals:model.terminals,pages:Array.from({length:model.pages},(_,i)=>api.svg(model,i))}));})().catch(error=>{console.error(error);process.exitCode=1;});
