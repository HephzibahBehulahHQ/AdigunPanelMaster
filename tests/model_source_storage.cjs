'use strict';
const assert=require('node:assert/strict'),api=require('../frontend/bridge/model-source-storage.js');
const encoder=new TextEncoder(),copy=v=>JSON.parse(JSON.stringify(v));
async function sha(bytes){return Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');}
(async()=>{
 // A deliberately inert transport fixture tests the archive contract, not a product component.
 const archive=Buffer.alloc(24);archive.set([80,75,3,4]);const bundleHash=await sha(archive),notice='Transport test fixture; not runtime geometry.';
 const source={license:'GPL-3.0-or-later',corresponding_source_bundle:{file:'fixture-source.zip',sha256:bundleHash,license:'GPL-3.0-or-later',copying_file:'COPYING',requires_project_export_companion:true}};
 const material={source,converter:{fixture:true}},id='APM_DETAIL_'+(await sha(encoder.encode(api.canonical(material)))).slice(0,40);
 const native=encoder.encode(JSON.stringify({version:0,type:0,width:10,height:10,id,adigun_detailed_source:source})),files=new Map([[id+'.mwc',native]]);
 const model={catalog_id:id,native_sha256:await sha(native),identity_material:material,license:'GPL-3.0-or-later',notice,notice_sha256:await sha(encoder.encode(notice)),bundle_sha256:bundleHash};
 const value={format:'adigun-native-model-sources-v1',version:1,models:[model],bundles:[{sha256:bundleHash,filename:'fixture-source.zip',byte_length:archive.length,base64:archive.toString('base64')}]};
 const bytes=await api.encode(value,files);assert.deepEqual(await api.verify(bytes,files),value);
 await api.restoreBytes(bytes,files);assert.deepEqual(await api.exportBytes(files),bytes);
 await assert.rejects(()=>api.restoreBytes(encoder.encode('{}'),files));assert.deepEqual(await api.exportBytes(files),bytes,'Failed replacement retains current source data');
 const bad=async mutate=>{const v=copy(value);mutate(v);await assert.rejects(()=>api.verify(encoder.encode(JSON.stringify(v)),files));};
 await bad(v=>v.version++);await bad(v=>v.extra=true);await bad(v=>v.models.push(copy(model)));
 await bad(v=>v.models[0].native_sha256='a'.repeat(64));await bad(v=>v.models[0].notice+=' altered');
 await bad(v=>v.models[0].identity_material.source.license='CC-BY-3.0');
 await bad(v=>v.models[0].identity_material.converter.fixture=false);
 await bad(v=>v.models[0].identity_material.source.corresponding_source_bundle.extra=true);
 await bad(v=>v.bundles[0].filename='../source.zip');await bad(v=>v.bundles[0].byte_length++);
 await bad(v=>v.bundles[0].base64='!'+v.bundles[0].base64.slice(1));
 await bad(v=>{const data=Buffer.from(v.bundles[0].base64,'base64');data[12]=1;v.bundles[0].base64=data.toString('base64');});
 await bad(v=>v.bundles=[]);await bad(v=>v.bundles.push(copy(v.bundles[0])));
 await assert.rejects(()=>api.verify(bytes,new Map()));
 await assert.rejects(()=>api.verify(bytes,new Map([...files,['duplicate.mwc',native]])),/Ambiguous/);
 const changed=new Map([[id+'.mwc',encoder.encode(JSON.stringify({id,adigun_detailed_source:{...source,modification:'changed'}}))]]);await assert.rejects(()=>api.verify(bytes,changed));
 const two=copy(value),material2={source,converter:{fixture:2}},id2='APM_DETAIL_'+(await sha(encoder.encode(api.canonical(material2)))).slice(0,40),native2=encoder.encode(JSON.stringify({id:id2,adigun_detailed_source:source}));
 two.models.push({...copy(model),catalog_id:id2,identity_material:material2,native_sha256:await sha(native2)});
 const both=new Map([...files,[id2+'.mwc',native2]]);assert.equal((await api.verify(await api.encode(two,both),both)).bundles.length,1,'Shared source archive is deduplicated');
 await api.restoreBytes(null,new Map());assert.equal(await api.exportBytes(new Map()),null,'Native-only restore clears stale source data');await assert.rejects(()=>api.exportBytes(files),/not been registered/);
 const zip=require('../frontend/bridge/package.js'),project=new Map([...files,
  ['panel.mwt',encoder.encode(JSON.stringify({version:0,surfaces:[{name:'Plate',width:500,height:600}]}))],
  ['project.mwa',encoder.encode(JSON.stringify({version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[{name:'Plate',surfaces:[{name:'Fixture',id,parent:-1,opts:0}],anchors_constraints:[]}]}))],
  [api.FILE,bytes]]);
 const registry={version:1,instances:[{uuid:'d39bb97a-479b-4adb-b9e1-eeb327e998c2',tree_index:0,surface_name:'Fixture',catalog_id:id}]};
 const sealed=await zip.sealIdentities(project,registry),reopened=zip.unpack(zip.pack(sealed));await zip.verify(reopened);assert.deepEqual(reopened.get(api.FILE),bytes);assert.deepEqual(reopened.get(id+'.mwc'),native);
 const missing=new Map(project);missing.delete(api.FILE);assert.throws(()=>zip.validate(missing),/source archive is missing/);
 const damaged=new Map(reopened),edited=copy(value);edited.models[0].notice+=' changed';damaged.set(api.FILE,encoder.encode(JSON.stringify(edited)));await assert.rejects(()=>zip.verify(damaged));
 assert.throws(()=>api.parse(new Uint8Array(api.MAX_JSON+1)));
 assert.throws(()=>api.canonical({value:'\ud800'}),/Unicode/);assert.throws(()=>api.canonical({'\udfff':1}),/Unicode/);assert.equal(api.canonical({value:'😀'}),JSON.stringify({value:'😀'}));
 console.log('PASS strict model-source archives: identity/source-byte/hash bindings, deduplication, malformed inputs and quotas');
})().catch(error=>{console.error(error);process.exitCode=1;});
