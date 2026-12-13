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
 assert.throws(()=>pack(new Map([['other.json',new Uint8Array()],['panel.mwt',new Uint8Array()]])));
 console.log('PASS: persistent identity sidecar exact coverage, native byte hashes, tamper rejection and legacy compatibility');
})().catch(error=>{console.error(error);process.exitCode=1;});
