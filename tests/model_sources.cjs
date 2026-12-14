/* Transport/security contract fixtures, not physical-source admission evidence. */
'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),api=require('../frontend/bridge/model-sources.js');
const encoder=new TextEncoder(),sha=bytes=>createHash('sha256').update(bytes).digest('hex'),encode=value=>encoder.encode(JSON.stringify(value)),clone=value=>JSON.parse(JSON.stringify(value));
(async()=>{
 const source=new Uint8Array([0,255,13,10,128,42]),native=encoder.encode('{"id":"fixture","skin":{"points":[]}}'),bundleHash=sha(source),rows=[];
 for(let variant=0;variant<2;variant++){const source_identity={source:{license:'GPL-3.0-or-later',corresponding_source_bundle:{file:'fixture-source.zip',sha256:bundleHash,license:'GPL-3.0-or-later',requires_project_export_companion:true}},fixture_only:true,variant};
 const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
 rows.push({catalog_id:'APM_DETAIL_'+sha(encoder.encode(canonical(source_identity))).slice(0,40),native_sha256:sha(native),source_identity,license:'GPL-3.0-or-later',notice_sha256:sha(encoder.encode('fixture notice')),bundle_sha256:bundleHash});}
 const ids=rows.map(r=>r.catalog_id);
 const ctx={models:new Map(rows.map(r=>[r.catalog_id,r])),definitions:new Map(ids.map(id=>[id,native])),required:new Set(ids)},sources=new Map([[bundleHash,source]]);
 const input=await api.build(ctx,sources),result=await api.validate(input,ctx);
 assert.equal(result.models.size,2);assert.equal(result.bundles.size,1,'Shared source bytes must be deduplicated');assert.deepEqual(result.bundles.get(bundleHash).bytes,source,'Opaque non-text source bytes survive exactly');assert.equal(result.bundles.get(bundleHash).file,'fixture-source.zip');
 async function reject(edit,pattern){const doc=clone(result.document);edit(doc);await assert.rejects(api.validate(encode(doc),ctx),pattern);}
 await reject(d=>d.version=2,/Unsupported/);
 await reject(d=>d.extra=true,/fields/);
 await reject(d=>d.models.pop(),/missing/);
 await reject(d=>d.models.push(d.models[0]),/duplicate/);
 await reject(d=>d.models[0].catalog_id='APM_DETAIL_'+'c'.repeat(40),/Unexpected/);
 await reject(d=>d.models[0].notice_sha256='0'.repeat(64),/approved/);
 await reject(d=>d.models[0].source_identity.source.license='CC-BY-3.0',/identity/);
 await reject(d=>d.models[0].native_sha256='0'.repeat(64),/approved/);
 await reject(d=>d.bundles=[],/binding missing/);
 await reject(d=>d.bundles.push(d.bundles[0]),/duplicate/);
 await reject(d=>d.bundles[0].byte_length++,/mismatch/);
 await reject(d=>d.bundles[0].base64='AP8NCYAqAAAA',/mismatch/);
 await reject(d=>d.bundles[0].base64='AP8NCYAq\n',/base64/);
 await reject(d=>{d.bundles[0].base64='AB==';d.bundles[0].byte_length=1;},/Noncanonical/);
 await reject(d=>d.bundles[0].extra=true,/fields/);
 await reject(d=>d.bundles.push({sha256:sha(new Uint8Array([1])),file:'FIXTURE-SOURCE.zip',byte_length:1,base64:'AQ=='}),/Duplicate.*filename/);
 for(const file of ['../source.zip','/source.zip','source.ZIP','source.zip.exe','a/b.zip','a\\b.zip'])await reject(d=>d.bundles[0].file=file,/filename/);
 const altered={...ctx,definitions:new Map(ctx.definitions)};altered.definitions.set(ids[0],encoder.encode('changed native geometry'));await assert.rejects(api.validate(input,altered),/native definition differs/);
 const unknown={...ctx,required:new Set(['APM_DETAIL_'+'c'.repeat(40)])};await assert.rejects(api.validate(input,unknown),/Unknown required/);
 await assert.rejects(api.build(ctx,new Map()),/unavailable/);
 await assert.rejects(api.build(ctx,new Map([[bundleHash,new Uint8Array(api.MAX_BYTES+1)]])),/quota/);
 await assert.rejects(api.validate(new Uint8Array(api.MAX_JSON+1),ctx),/2 MiB/);
 await assert.rejects(api.validate(new Uint8Array([255]),ctx));
 const empty={models:new Map(),definitions:new Map(),required:new Set()};const emptyResult=await api.validate(await api.build(empty,new Map()),empty);assert.equal(emptyResult.models.size,0);assert.equal(emptyResult.bundles.size,0);
 const unused=clone(result.document);unused.bundles.push({sha256:sha(new Uint8Array([1])),file:'unused.zip',byte_length:1,base64:'AQ=='});await assert.rejects(api.validate(encode(unused),ctx),/Unreferenced/);
 assert.deepEqual(ctx.definitions.get(ids[0]),native,'Failed validation does not replace active native data');assert.deepEqual(sources.get(bundleHash),source);
 console.log('PASS model-source opaque transport, deduplication, authority, integrity, quota and rejection contracts; no runtime model admission claim');
})().catch(error=>{console.error(error);process.exitCode=1;});
