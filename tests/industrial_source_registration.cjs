'use strict';
// Exact frozen model/source bytes; this tests transport, NOT native placement or 3D.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const api=require('../frontend/bridge/model-source-storage.js'),enc=new TextEncoder();
const base=path.resolve(__dirname,'../catalogue/industrial-candidates');
const pins=JSON.parse(fs.readFileSync(path.join(base,'industrial-source-pins.json'))).models;
const files=new Map();const one=pins.map(pin=>{
 const dir=path.join(base,pin.candidate,'generated'),receipt=JSON.parse(fs.readFileSync(path.join(dir,'candidate.json')));
 const native=fs.readFileSync(path.join(dir,pin.catalog_id+'.mwc'));files.set(pin.catalog_id+'.mwc',native);
 const bundle=fs.readFileSync(path.join(dir,pin.bundle_file));
 const notice=fs.readFileSync(path.join(base,pin.candidate,'NOTICE.md'),'utf8');
 return {format:'adigun-native-model-sources-v1',version:1,models:[{catalog_id:pin.catalog_id,native_sha256:pin.native_sha256,identity_material:receipt.identity_material,license:pin.license,notice,notice_sha256:pin.notice_sha256,bundle_sha256:pin.bundle_sha256}],bundles:[{sha256:pin.bundle_sha256,filename:pin.bundle_file,byte_length:bundle.length,base64:bundle.toString('base64')}]};
});
const bytes=value=>enc.encode(JSON.stringify(value));
(async()=>{
 await api.restoreBytes(null,new Map());await assert.rejects(()=>api.exportBytes(files),/not been registered/);
 await Promise.all(one.map(value=>api.registerBytes(bytes(value),new Map([[value.models[0].catalog_id+'.mwc',files.get(value.models[0].catalog_id+'.mwc')]]))));
 const exported=await api.exportBytes(files);assert.equal((await api.verify(exported,files)).models.length,3);
 const changed=JSON.parse(JSON.stringify(one[0]));changed.models[0].notice+=' corrupt';await assert.rejects(()=>api.registerBytes(bytes(changed),new Map([[pins[0].catalog_id+'.mwc',files.get(pins[0].catalog_id+'.mwc')]])));
 assert.deepEqual(await api.exportBytes(files),exported,'Failed registration retains all prior exact sources');
 const subset=new Map([[pins[1].catalog_id+'.mwc',files.get(pins[1].catalog_id+'.mwc')]]);assert.equal((await api.verify(await api.exportBytes(subset),subset)).models.length,1);
 await api.restoreBytes(null,new Map());await api.restoreBytes(exported,files);assert.deepEqual(await api.exportBytes(files),exported);
 console.log('PASS real three-model source registration: concurrent atomic merge, corruption rejection, subset export and fresh restore');
})().catch(e=>{console.error(e);process.exitCode=1;});
