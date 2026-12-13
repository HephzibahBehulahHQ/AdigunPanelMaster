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
