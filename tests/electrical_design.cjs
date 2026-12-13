'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
const api=require('../frontend/bridge/electrical-design.js');
(async()=>{
 const raw=fs.readFileSync(0,'utf8'),design=await api.parseDesign(raw);
 const source=JSON.stringify(design);
 assert.equal(Buffer.from(api.canonicalGraph(design.graph)).toString(),process.argv[2]);
 const reversed=structuredClone(design.graph);reversed.components.reverse();reversed.wires.reverse();
 assert.equal(await api.fingerprint(reversed),design.bindings.graph_sha256);
 for(const mutate of [
  d=>d.graph.wires[0].contact=d.graph.wires[0].contact==='NO'?'NC':'NO',
  d=>d.graph.wires[0].source.terminal='nonexistent',
  d=>d.graph.components.push(d.graph.components[0]),
  d=>d.graph.revision=9007199254740992,
  d=>d.graph.project='invalid\ud800',
  d=>d.graph.components[0].rated_current_a=-1,
  d=>d.graph.extra='unreviewed',
  d=>d.bindings.graph_sha256='0'.repeat(64),
  d=>d.version=9,
  d=>d.version=null,
  d=>d.kind=null,
  d=>d.bindings.version=null,
 ]){const changed=JSON.parse(source);mutate(changed);await assert.rejects(api.parseDesign(JSON.stringify(changed)));}
 assert.equal(JSON.stringify(design),source,'Validation must not mutate authored input');
 process.stdout.write(JSON.stringify(design));
})().catch(error=>{console.error(error);process.exitCode=1;});
