/* Real pinned mesh/source-port identity; no inferred manufacturer pinout. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
globalThis.crypto=require('node:crypto').webcrypto;
const P=require('../frontend/bridge/physical-terminals.js'),A=require('../frontend/bridge/live-assembly.js');
(async()=>{
 const base='catalogue/detailed-models/generated/',manifest=JSON.parse(fs.readFileSync(base+'detailed-models.json'));
 const sourceBank=await A.sourceBank(manifest,async name=>name.endsWith('.mesh.json')?zlib.gunzipSync(fs.readFileSync(base+name+'.gz')).toString():fs.readFileSync(base+name,'utf8'));
 const source=[...sourceBank.values()].find(s=>s.part.native_catalog_id==='APM_DETAIL_9b6167c7a185e5f7e8c0c65b9ddc6f01c572d89d');assert(source);
 const schematicBank=JSON.parse(fs.readFileSync('.work/qet-symbols/qet-symbol-bank.json'));
 const def=schematicBank.definitions.find(d=>d.id==='QET_fd1df95aac18391bec89969294a0ec7d509e65d31b72559770e3ef065ef920a5');assert(def);assert.deepEqual(def.terminals.map(t=>t.name),['IN.1','OUT.2']);
 const native='11111111-1111-4111-8111-111111111111',symbol='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',catalog=source.part.native_catalog_id;
 const citation={document:'Project drawing',clause:'QF1 input',locator:'User-authored mesh location, unverified pinout'};
 const ctx={sourceBank,schematicBank,registry:{version:1,instances:[{uuid:native,catalog_id:catalog}]},schematic:{kind:'adigun-schematic-document',version:1,instances:[{id:symbol,definition_id:def.id}]},associations:{kind:'adigun-native-schematic-links',version:1,links:[{native_uuid:native,catalog_id:catalog,schematic_uuid:symbol,definition_id:def.id,citation}]}};
 const doc=P.empty();doc.terminals.push({id,native_uuid:native,catalog_id:catalog,source_sha256:source.part.provenance.source_sha256,mesh_sha256:source.part.mesh_sha256,triangle_index:0,barycentric:[.2,.3,.5],bindings:[{schematic_uuid:symbol,definition_id:def.id,terminal_id:def.terminals[0].id}],label:'QF1 input',citation});
 const original=JSON.stringify(doc),copy=P.parse(P.bytes(doc,ctx),ctx);assert.deepEqual(copy,doc);assert.equal(JSON.stringify(doc),original);
 copy.terminals[0].barycentric[0]=1;assert.equal(doc.terminals[0].barycentric[0],.2);
 const local=P.sourcePoint(doc.terminals[0],sourceBank),v=source.mesh.triangles[0].map(i=>source.mesh.vertices[i]);
 for(let axis=0;axis<3;axis++)assert(Math.abs(local[axis]-(v[0][axis]*.2+v[1][axis]*.3+v[2][axis]*.5))<1e-10);
 const placed={instances:[{instance_uuid:native,catalog_id:catalog,source_sha256:doc.terminals[0].source_sha256,mesh_sha256:doc.terminals[0].mesh_sha256,first_triangle:0,triangle_count:source.mesh.triangles.length}],triangles:source.mesh.triangles,vertices:source.mesh.vertices.map(p=>[100+p[1],-20-p[0],12+p[2]])};
 const world=P.worldPoint(doc.terminals[0],placed);[100+local[1],-20-local[0],12+local[2]].forEach((n,i)=>assert(Math.abs(n-world[i])<1e-10));
 assert.equal(P.worldPoint(doc.terminals[0],{instances:[]}),null);
 const files=new Map([[source.part.native_file,new Uint8Array(fs.readFileSync(base+source.part.native_file))]]);await P.verifyFiles(doc,ctx,files);
 const badFiles=new Map(files);badFiles.set(source.part.native_file,new TextEncoder().encode('{}'));await assert.rejects(()=>P.verifyFiles(doc,ctx,badFiles),/changed/);await assert.rejects(()=>P.verifyFiles(doc,ctx,new Map()),/missing/);
 function rejects(edit,c=ctx){const d=structuredClone(doc);edit(d);assert.throws(()=>P.validate(d,c));}
 rejects(d=>d.terminals[0].native_uuid=id);rejects(d=>d.terminals[0].catalog_id='invented');rejects(d=>d.terminals[0].source_sha256='0'.repeat(64));rejects(d=>d.terminals[0].mesh_sha256='0'.repeat(64));
 for(const n of [-1,.5,source.mesh.triangles.length])rejects(d=>d.terminals[0].triangle_index=n);
 for(const weights of [[.2,.3,.6],[-.1,.5,.6],[NaN,0,1],[0,1]])rejects(d=>d.terminals[0].barycentric=weights);
 rejects(d=>d.terminals[0].bindings[0].terminal_id='invented');rejects(d=>d.terminals[0].bindings[0].schematic_uuid=id);rejects(d=>d.terminals[0].bindings=[]);
 rejects(d=>d.terminals.push({...structuredClone(d.terminals[0]),id:'44444444-4444-4444-8444-444444444444'}));rejects(d=>d.terminals[0].citation.locator='\ud800');rejects(d=>d.terminals[0].label='\0');rejects(d=>d.terminals[0].manufacturer_verified=true);
 rejects(()=>{}, {...ctx,associations:{kind:'adigun-native-schematic-links',version:1,links:[]}});
 assert.throws(()=>P.parse(new Uint8Array([255]),ctx));assert.throws(()=>P.parse(new Uint8Array(P.MAX_BYTES+1),ctx));
 console.log('PASS actual pinned breaker triangle and declared source-port binding, native-file hash, stable rotated world point, detached persistence and tamper/orphan rejection; authored location is not a manufacturer pinout');
})().catch(e=>{console.error(e);process.exit(1)});
