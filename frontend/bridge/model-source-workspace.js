/* Product-owned source preservation. Archives remain opaque downloadable bytes. */
(function(root){
'use strict';
const S=typeof module!=='undefined'&&module.exports?require('./model-sources.js'):root.AdigunModelSources;
const BASE='/panelmaster/components/detailed/',BANK=BASE+'model-source-bank.json',encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
function exact(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))throw Error('Invalid compiled model source bank');}
function text(value,limit){if(typeof value!=='string'||/[\uD800-\uDFFF]/u.test(value)||encoder.encode(value).length>limit)throw Error('Invalid model source notice text');return value;}
function zipName(value){if(typeof value!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,90}[.]zip$/.test(value))throw Error('Invalid compiled source download name');return value;}
function create({exists,readFile,fetchBundle,download}){
 let bank=null,loading=null,carried=new Map();const fetched=new Map(),pending=new Map();
 async function approved(){
  if(bank)return bank;if(loading)return loading;
  loading=(async()=>{
   if(!exists(BANK)){bank={models:new Map(),rows:new Map(),license:null};return bank;}
   const bytes=readFile(BANK);if(!(bytes instanceof Uint8Array)||bytes.length>2*1024*1024)throw Error('Compiled model source bank exceeds budget');
   const value=JSON.parse(decoder.decode(bytes));exact(value,['format','version','license','models']);
   if(value.format!=='adigun-approved-model-source-bank-v1'||value.version!==1||!Array.isArray(value.models)||value.models.length>128)throw Error('Unsupported compiled model source bank');
   exact(value.license,['id','sha256','text']);text(value.license.text,64*1024);
   if(value.license.id!=='GPL-3.0-or-later'||await S.sha256(encoder.encode(value.license.text))!==value.license.sha256)throw Error('Compiled licence bytes differ');
   const models=new Map(),rows=new Map(),definitions=new Map(),shared=new Map();
   for(const row of value.models){
    exact(row,['descriptor','mesh_sha256','source_file','source_bytes','notice_file','notice_text']);const d=row.descriptor;
    if(typeof row.mesh_sha256!=='string'||!/^[0-9a-f]{64}$/.test(row.mesh_sha256)||!d||!/^APM_DETAIL_[0-9a-f]{40}$/.test(d.catalog_id)||models.has(d.catalog_id)||zipName(row.source_file)!==d.source_identity?.source?.corresponding_source_bundle?.file||!Number.isSafeInteger(row.source_bytes)||row.source_bytes<1||row.source_bytes>S.MAX_BYTES||typeof row.notice_file!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,90}[.]txt$/.test(row.notice_file))throw Error('Invalid compiled source binding');
    text(row.notice_text,8192);if(await S.sha256(encoder.encode(row.notice_text))!==d.notice_sha256)throw Error('Compiled modification notice differs');
    const previous=shared.get(d.bundle_sha256);if(previous&&(previous.source_file!==row.source_file||previous.source_bytes!==row.source_bytes))throw Error('Shared source bundle declarations differ');shared.set(d.bundle_sha256,row);
    definitions.set(d.catalog_id,readFile(BASE+d.catalog_id+'.mwc'));models.set(d.catalog_id,d);rows.set(d.catalog_id,row);
   }
   await S.verifyContext({models,definitions,required:new Set(models.keys())});
   bank={models,rows,license:value.license};return bank;
  })();try{return await loading;}finally{loading=null;}
 }
 async function checkedBytes(row,bytes){if(!(bytes instanceof Uint8Array)||bytes.length!==row.source_bytes||await S.sha256(bytes)!==row.descriptor.bundle_sha256)throw Error('Corresponding source bytes differ');return bytes;}
 async function bundle(row){
  const hash=row.descriptor.bundle_sha256,cached=carried.get(hash)||fetched.get(hash);
  if(cached)return checkedBytes(row,cached);
  if(!pending.has(hash))pending.set(hash,(async()=>{const bytes=await checkedBytes(row,await fetchBundle(row.source_file,S.MAX_BYTES));fetched.set(hash,bytes.slice());return bytes;})());
  try{return await pending.get(hash);}finally{pending.delete(hash);}
 }
 async function exportBytes(files){
  const b=await approved(),ctx=S.contextForFiles(files,b.models);if(!ctx.required.size)return null;
  const sources=new Map();for(const id of ctx.required){const row=b.rows.get(id);if(!sources.has(row.descriptor.bundle_sha256))sources.set(row.descriptor.bundle_sha256,await bundle(row));}
  return S.build(ctx,sources);
 }
 async function restore(validated){
  if(!validated){carried=new Map();return;}
  const b=await approved(),next=new Map();
  if(!(validated.bundles instanceof Map)||!(validated.models instanceof Map))throw Error('Unverified restored source companion');
  for(const [hash,value]of validated.bundles){const row=[...b.rows.values()].find(r=>r.descriptor.bundle_sha256===hash);if(!row||row.source_file!==value.file)throw Error('Restored source bundle is not approved');next.set(hash,(await checkedBytes(row,value.bytes)).slice());}
  for(const [id,d]of validated.models)if(!b.models.has(id)||b.models.get(id).bundle_sha256!==d.bundle_sha256||!next.has(d.bundle_sha256))throw Error('Restored model source binding is not approved');
  carried=next;
 }
 async function downloadSource(id){const row=(await approved()).rows.get(id);if(!row)throw Error('Model source unavailable');download(row.source_file,await bundle(row),'application/zip');}
 async function downloadNotice(id){const b=await approved(),row=b.rows.get(id);if(!row)throw Error('Model notice unavailable');download(row.notice_file.replace(/[.]txt$/,'-and-GPL.txt'),encoder.encode(row.notice_text+'\n\n'+b.license.text),'text/plain;charset=utf-8');}
 return {approvedMeshHashes:async()=>new Map([...((await approved()).rows)].map(([id,row])=>[id,row.mesh_sha256])),approvedModels:async()=>new Map([...((await approved()).models)].map(([id,d])=>[id,JSON.parse(JSON.stringify(d))])),exportBytes,restore,downloadSource,downloadNotice};
}
async function fetchBundle(file,limit){
 if(!root.Module?.cadReady)throw Error('Native CAD unavailable');
 const bytes=root.Module.FS.readFile(BASE+'model-sources/'+zipName(file));
 if(bytes.length>limit)throw Error('Model source bytes exceed budget');
 return bytes;
}

function download(name,bytes,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
if(typeof module!=='undefined'&&module.exports)module.exports={create,BANK,BASE};
else root.AdigunModelSourceWorkspace=create({exists:path=>{if(!root.Module?.cadReady)throw Error('Native CAD unavailable');return root.Module.FS.analyzePath(path).exists;},readFile:path=>{if(!root.Module?.cadReady)throw Error('Native CAD unavailable');return root.Module.FS.readFile(path);},fetchBundle,download});
})(globalThis);
