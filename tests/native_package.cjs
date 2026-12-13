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
