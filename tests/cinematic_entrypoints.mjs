import assert from 'node:assert/strict';
import{localNativeEntry}from'../frontend/cinematic-native.js';
const hash='a'.repeat(40),base={kind:'panelmaster-webassembly',source_commit:hash};
assert.equal(localNativeEntry(base),'index.html');
assert.equal(localNativeEntry({...base,entrypoint:'index.html'}),'index.html');
assert.equal(localNativeEntry({...base,entrypoint:hash+'/index.html'}),hash+'/index.html');
for(const bad of [{kind:'other'}, {source_commit:'invalid'}, {entrypoint:'../other/index.html'}, {entrypoint:'https://other.example/index.html'}, {entrypoint:'b'.repeat(40)+'/index.html'}])assert.throws(()=>localNativeEntry({...base,...bad}));
console.log('Actual native source-flat and packaged revision entrypoints accepted; foreign/escaping/wrong-build paths rejected.');
