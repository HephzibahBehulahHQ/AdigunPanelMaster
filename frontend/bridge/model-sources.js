/* Optional model-source companion. Opaque source archives are never executed,
   extracted, or sent to the native C loader. Not enabled in the Studio yet. */
(function(root){
'use strict';
const FILE='adigun-model-sources.json',FORMAT='adigun-native-model-sources-v1';
const MAX_JSON=2*1024*1024,MAX_BYTES=1024*1024,MAX_MODELS=256,MAX_BUNDLES=128;
const HASH=/^[0-9a-f]{64}$/,ID=/^APM_DETAIL_[0-9a-f]{40}$/;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
function fields(value,names){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==names.length||names.some(k=>!Object.hasOwn(value,k)))throw Error('Invalid model source fields');}
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
function metadata(value){let count=0;function bound(v,depth){if(++count>20000||depth>32)throw Error('Model source metadata exceeds budget');if(typeof v==='number'&&!Number.isFinite(v))throw Error('Nonfinite model source metadata');if(typeof v==='string'&&(v.length>8192||!scalar(v)))throw Error('Invalid model source metadata text');if(v&&typeof v==='object'){if(!Array.isArray(v)&&![Object.prototype,null].includes(Object.getPrototypeOf(v)))throw Error('Unsupported metadata object');for(const child of Object.values(v))bound(child,depth+1);}else if(v!==null&&!['string','number','boolean'].includes(typeof v))throw Error('Unsupported model source metadata');}bound(value,0);}
function scalar(value){for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=value.charCodeAt(++i);if(!(n>=0xdc00&&n<=0xdfff))return false;}else if(c>=0xdc00&&c<=0xdfff)return false;}return true;}
async function hash(bytes){return [...new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
function decode(text){if(typeof text!=='string'||text.length>Math.ceil(MAX_BYTES/3)*4||text.length%4||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text))throw Error('Invalid model source base64');const raw=atob(text),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));if(base64(bytes)!==text)throw Error('Noncanonical model source base64');return bytes;}
function filename(value){if(typeof value!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,90}[.]zip$/.test(value))throw Error('Unsafe model source download filename');return value;}
function context(value){if(!value||!(value.models instanceof Map)||!(value.definitions instanceof Map)||!(value.required instanceof Set)||value.required.size>MAX_MODELS)throw Error('Missing trusted model source context');for(const id of value.required)if(!ID.test(id)||!value.models.has(id)||!(value.definitions.get(id) instanceof Uint8Array))throw Error('Unknown required model source');return value;}
function descriptor(row){fields(row,['catalog_id','native_sha256','source_identity','license','notice_sha256','bundle_sha256']);if(!ID.test(row.catalog_id)||!HASH.test(row.native_sha256)||!HASH.test(row.notice_sha256)||!HASH.test(row.bundle_sha256)||row.license!=='GPL-3.0-or-later')throw Error('Unsupported model source descriptor');metadata(row.source_identity);}
function contextForFiles(files,approved){
 if(!(files instanceof Map)||!(approved instanceof Map))throw Error('Missing approved model source bank');
 const definitions=new Map(),required=new Set();
 for(const [name,bytes] of files){if(!name.endsWith('.mwc'))continue;if(!(bytes instanceof Uint8Array)||bytes.length>16*1024*1024)throw Error('Invalid native source file bytes');const native=JSON.parse(decoder.decode(bytes)),source=native.adigun_detailed_source;
  if(source?.license!=='GPL-3.0-or-later'&&source?.corresponding_source_bundle?.requires_project_export_companion!==true&&!approved.has(native.id))continue;
  const expected=approved.get(native.id);if(!expected)throw Error('Native model source is not in the approved bank');descriptor(expected);
  if(name!==native.id+'.mwc'||required.has(native.id)||canonical(source)!==canonical(expected.source_identity.source))throw Error('Native model source declaration differs from approved source');
  definitions.set(native.id,bytes);required.add(native.id);
 }
 return context({models:approved,definitions,required});
}
async function verifyModel(row,ctx){descriptor(row);if(!ctx.required.has(row.catalog_id))throw Error('Unexpected or duplicate model source');const expected=ctx.models.get(row.catalog_id);descriptor(expected);if('APM_DETAIL_'+(await hash(encoder.encode(canonical(row.source_identity)))).slice(0,40)!==row.catalog_id)throw Error('Model source intrinsic identity mismatch');if(canonical(row)!==canonical(expected))throw Error('Model source differs from approved descriptor');if(await hash(ctx.definitions.get(row.catalog_id))!==row.native_sha256)throw Error('Saved native definition differs from model source');}
async function verifyContext(trusted){const ctx=context(trusted);for(const id of ctx.required)await verifyModel(ctx.models.get(id),ctx);return true;}
async function validate(input,trusted){
 const ctx=context(trusted);let document;
 if(input instanceof Uint8Array){if(input.length>MAX_JSON)throw Error('Model source companion exceeds 2 MiB');document=JSON.parse(decoder.decode(input));}
 else if(typeof input==='string'){if(encoder.encode(input).length>MAX_JSON)throw Error('Model source companion exceeds 2 MiB');document=JSON.parse(input);}
 else throw Error('Expected encoded model source companion');
 fields(document,['format','version','models','bundles']);
 if(document.format!==FORMAT||document.version!==1||!Array.isArray(document.models)||document.models.length>MAX_MODELS||!Array.isArray(document.bundles)||document.bundles.length>MAX_BUNDLES)throw Error('Unsupported model source companion');
 const models=new Map(),bundles=new Map(),names=new Set();let total=0;
 for(const row of document.models){if(models.has(row.catalog_id))throw Error('Unexpected or duplicate model source');await verifyModel(row,ctx);models.set(row.catalog_id,row);}
 if(models.size!==ctx.required.size)throw Error('Required model source missing');
 for(const row of document.bundles){fields(row,['sha256','file','byte_length','base64']);if(!HASH.test(row.sha256)||bundles.has(row.sha256)||!Number.isSafeInteger(row.byte_length)||row.byte_length<1||row.byte_length>MAX_BYTES)throw Error('Invalid or duplicate model source bundle');filename(row.file);if(names.has(row.file.toLowerCase()))throw Error('Duplicate model source download filename');names.add(row.file.toLowerCase());const bytes=decode(row.base64);total+=bytes.length;if(total>MAX_BYTES||bytes.length!==row.byte_length||await hash(bytes)!==row.sha256)throw Error('Model source bundle byte mismatch or quota exceeded');bundles.set(row.sha256,{file:row.file,bytes});}
 const used=new Set();for(const row of models.values()){const bundle=bundles.get(row.bundle_sha256),source=row.source_identity?.source?.corresponding_source_bundle;if(!source||source.requires_project_export_companion!==true||source.license!==row.license||source.sha256!==row.bundle_sha256||!bundle||filename(source.file)!==bundle.file)throw Error('Model source bundle binding missing');used.add(row.bundle_sha256);}
 if(used.size!==bundles.size)throw Error('Unreferenced model source bundle');
 return {document,models,bundles};
}
async function build(trusted,sourceBundles){
 const ctx=context(trusted);if(!(sourceBundles instanceof Map))throw Error('Expected trusted source bundle bytes');const models=[],bundles=[],seen=new Set();let total=0;
 for(const id of [...ctx.required].sort()){const row=ctx.models.get(id);descriptor(row);models.push(row);if(seen.has(row.bundle_sha256))continue;const bytes=sourceBundles.get(row.bundle_sha256),source=row.source_identity?.source?.corresponding_source_bundle;if(!(bytes instanceof Uint8Array)||!source)throw Error('Required source bundle unavailable');total+=bytes.length;if(!bytes.length||total>MAX_BYTES)throw Error('Model source bundle quota exceeded');bundles.push({sha256:row.bundle_sha256,file:filename(source.file),byte_length:bytes.length,base64:base64(bytes)});seen.add(row.bundle_sha256);}
 const bytes=encoder.encode(JSON.stringify({format:FORMAT,version:1,models,bundles}));await validate(bytes,ctx);return bytes;
}
const api={FILE,FORMAT,MAX_JSON,MAX_BYTES,MAX_MODELS,MAX_BUNDLES,contextForFiles,verifyContext,sha256:hash,validate,build};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunModelSources=api;
})(globalThis);
