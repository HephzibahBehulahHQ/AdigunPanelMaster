/* Protocol fixtures only: source admission and compiled browser proof are separate. */
'use strict';
const assert=require('node:assert/strict'),{createHash,randomUUID}=require('node:crypto'),P=require('../frontend/bridge/package.js'),S=require('../frontend/bridge/model-sources.js');
const encode=v=>new TextEncoder().encode(JSON.stringify(v)),sha=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
(async()=>{
 const source=new Uint8Array([0,255,1,128]),bundle_sha256=sha(source),source_identity={source:{license:'GPL-3.0-or-later',corresponding_source_bundle:{file:'contract-source.zip',sha256:bundle_sha256,license:'GPL-3.0-or-later',requires_project_export_companion:true}},fixture_only:true};
 const catalog_id='APM_DETAIL_'+sha(new TextEncoder().encode(canonical(source_identity))).slice(0,40),native=encode({version:0,type:0,id:catalog_id,width:18,height:80,adigun_detailed_source:source_identity.source,skin:{points:[],LOD:[]}}),row={catalog_id,native_sha256:sha(native),source_identity,license:'GPL-3.0-or-later',notice_sha256:sha(encode('fixture notice')),bundle_sha256},bank=new Map([[catalog_id,row]]);
 const files=new Map([['project.mwa',encode({version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[{name:'Panel',anchors_constraints:[],surfaces:[{id:catalog_id,name:'Source part',opts:0,type:0,parent:-1,pos:{x:0,y:0},rotation:0}]}]})],['panel.mwt',encode({version:0,surfaces:[{name:'Panel',width:450,height:550}]})],[catalog_id+'.mwc',native]]);
 const registry={version:1,instances:[{uuid:randomUUID(),tree_index:0,surface_name:'Source part',catalog_id}]},options={modelSourceBank:bank};
 const context=S.contextForFiles(files,bank);files.set(S.FILE,await S.build(context,new Map([[bundle_sha256,source]])));
 await assert.rejects(P.verify(files,options),/sealed native identities/);
 const sealed=await P.sealIdentities(files,registry,options),archive=P.pack(sealed),restored=await P.verify(P.unpack(archive),options);
 assert.deepEqual(restored.modelSources.bundles.get(bundle_sha256).bytes,source);assert.equal(restored.modelSources.models.size,1);
 for(const[name,bytes]of files)assert.deepEqual(restored.files.get(name),bytes,'Native and source companion bytes retain exact identity');
 const missing=new Map(files);missing.delete(S.FILE);await assert.rejects(P.sealIdentities(missing,registry,options),/Required.*missing/);
 await assert.rejects(P.verify(sealed),/approved bank/);
 const stripped=new Map(files),definition=JSON.parse(new TextDecoder().decode(native));delete definition.adigun_detailed_source;stripped.set(catalog_id+'.mwc',encode(definition));await assert.rejects(P.sealIdentities(stripped,registry,options),/declaration differs/);
 const modified=new Map(files),geometry=JSON.parse(new TextDecoder().decode(native));geometry.width=19;modified.set(catalog_id+'.mwc',encode(geometry));await assert.rejects(P.sealIdentities(modified,registry,options),/native definition differs/);
 const tampered=new Map(sealed),reformatted=JSON.stringify(JSON.parse(new TextDecoder().decode(files.get(S.FILE))),null,1);tampered.set(S.FILE,new TextEncoder().encode(reformatted));await assert.rejects(P.verify(tampered,options),/source hash mismatch/);
 const corrupt=new Map(files),doc=JSON.parse(new TextDecoder().decode(files.get(S.FILE)));doc.bundles[0].base64='AP8BgAAB';corrupt.set(S.FILE,encode(doc));await assert.rejects(P.sealIdentities(corrupt,registry,options),/mismatch/);
 const alias=new Map(files);alias.set('Alias.mwc',native);await assert.rejects(P.sealIdentities(alias,registry,options),/declaration differs/);
 const oversized=new Map(files);oversized.set(S.FILE,new Uint8Array(S.MAX_JSON+1));await assert.rejects(P.sealIdentities(oversized,registry,options),/2 MiB/);
 const unknownFilename=new Map(files);unknownFilename.set('other-model-sources.json',new Uint8Array());assert.throws(()=>P.pack(unknownFilename),/filename/);
 assert.deepEqual(P.unpack(archive),sealed,'Rejected imports never mutate the original downloadable archive');
 const nativeOnly=new Map([['project.mwa',encode({version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[]})],['panel.mwt',encode({version:0,surfaces:[{name:'Panel',width:450,height:550}]})]]);assert.equal((await P.verify(P.unpack(P.pack(nativeOnly)))).modelSources,null);
 console.log('PASS model-source sealed ZIP identity, exact bytes, strict authority, stripped/missing/tampered rejection and native-only compatibility; no browser admission claim');
})().catch(error=>{console.error(error);process.exitCode=1;});
