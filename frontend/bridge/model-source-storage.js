/* Source obligations are opaque project data, never native input or executable code. */
(function(root){'use strict';
const FILE='adigun-model-sources.json',MAX_JSON=2*1024*1024,MAX_ARCHIVES=1024*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true}),SHA=/^[a-f0-9]{64}$/,ID=/^APM_DETAIL_[a-f0-9]{40}$/;
function keys(v,expected){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join('|')!==expected.slice().sort().join('|'))throw Error('Invalid model-source fields');}
function unicode(text){for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const next=text.charCodeAt(++i);if(!(next>=0xdc00&&next<=0xdfff))throw Error('Invalid source identity Unicode');}else if(c>=0xdc00&&c<=0xdfff)throw Error('Invalid source identity Unicode');}return text;}
function canonical(v,depth=0,budget={nodes:0}){
 if(++budget.nodes>20000||depth>32)throw Error('Model-source identity exceeds parse budget');
 if(typeof v==='number'&&!Number.isFinite(v))throw Error('Nonfinite source identity');
 if(typeof v==='string'){if(v.length>65536)throw Error('Oversized source identity text');unicode(v);}
 if(Array.isArray(v))return '['+v.map(x=>canonical(x,depth+1,budget)).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(unicode(k))+':'+canonical(v[k],depth+1,budget)).join(',')+'}';
 if(v===null||['string','number','boolean'].includes(typeof v))return JSON.stringify(v);
 throw Error('Unsupported source identity value');
}
async function hash(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');}
function decodeBase64(text){
 if(typeof text!=='string'||text.length>Math.ceil(MAX_ARCHIVES/3)*4||text.length%4||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text))throw Error('Invalid bounded source archive encoding');
 const binary=atob(text);if(btoa(binary)!==text)throw Error('Noncanonical source archive encoding');return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
function parse(input){
 if(!(input instanceof Uint8Array)||input.length>MAX_JSON)throw Error('Model sources exceed 2 MiB');
 const value=JSON.parse(decoder.decode(input));keys(value,['format','version','models','bundles']);
 if(value.format!=='adigun-native-model-sources-v1'||value.version!==1||!Array.isArray(value.models)||!Array.isArray(value.bundles)||!value.models.length||value.models.length>128||!value.bundles.length||value.bundles.length>128)throw Error('Unsupported model-source companion');
 const models=new Set(),bundles=new Map();let total=0;
 for(const b of value.bundles){
  keys(b,['sha256','filename','byte_length','base64']);
  if(!SHA.test(b.sha256)||bundles.has(b.sha256)||typeof b.filename!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,94}\.zip$/).test(b.filename)||!Number.isInteger(b.byte_length)||b.byte_length<22)throw Error('Invalid source archive descriptor');
  const bytes=decodeBase64(b.base64);total+=bytes.length;
  if(total>MAX_ARCHIVES||bytes.length!==b.byte_length||bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw Error('Invalid source archive size or signature');
  bundles.set(b.sha256,b);
 }
 const used=new Set();
 for(const m of value.models){
  keys(m,['catalog_id','native_sha256','identity_material','license','notice','notice_sha256','bundle_sha256']);
  if(!ID.test(m.catalog_id)||models.has(m.catalog_id)||!SHA.test(m.native_sha256)||!SHA.test(m.notice_sha256)||m.license!=='GPL-3.0-or-later'||typeof m.notice!=='string'||!m.notice.trim()||m.notice.length>65536||!bundles.has(m.bundle_sha256))throw Error('Invalid model source binding');
  canonical(m.identity_material);const source=m.identity_material?.source,b=source?.corresponding_source_bundle;
  keys(b,['copying_file','file','license','requires_project_export_companion','sha256']);
  if(source?.license!==m.license||!b||b.license!==m.license||b.requires_project_export_companion!==true||b.sha256!==m.bundle_sha256||b.file!==bundles.get(m.bundle_sha256).filename||b.copying_file!=='COPYING')throw Error('Source obligation disagrees with model identity');
  models.add(m.catalog_id);used.add(m.bundle_sha256);
 }
 if(used.size!==bundles.size)throw Error('Unreferenced source archive');return value;
}
async function verify(input,nativeFiles){
 const value=parse(input);if(!(nativeFiles instanceof Map))throw Error('Native source bytes are required');
 const required=new Map();
 for(const[name,bytes]of nativeFiles){if(!name.endsWith('.mwc'))continue;const v=JSON.parse(decoder.decode(bytes));if(v.adigun_detailed_source?.corresponding_source_bundle?.requires_project_export_companion===true){if(!ID.test(v.id)||name!==v.id+'.mwc'||required.has(v.id))throw Error('Ambiguous saved model source identity');required.set(v.id,{bytes,source:v.adigun_detailed_source});}}
 if(required.size!==value.models.length)throw Error('Source companion must cover every required saved model');
 for(const b of value.bundles)if(await hash(decodeBase64(b.base64))!==b.sha256)throw Error('Source archive checksum mismatch');
 for(const m of value.models){
  const native=required.get(m.catalog_id);
  if(!native||await hash(native.bytes)!==m.native_sha256||canonical(native.source)!==canonical(m.identity_material.source)||'APM_DETAIL_'+(await hash(encoder.encode(canonical(m.identity_material)))).slice(0,40)!==m.catalog_id||await hash(encoder.encode(m.notice))!==m.notice_sha256)throw Error('Saved model/source identity mismatch');
 }
 return value;
}
async function encode(value,nativeFiles){const bytes=encoder.encode(JSON.stringify(value));await verify(bytes,nativeFiles);return bytes;}
let current=null,profiles=new Map(),updates=Promise.resolve();
function update(operation){const result=updates.then(operation);updates=result.catch(()=>{});return result;}
function requiredProfiles(nativeFiles){
 if(!(nativeFiles instanceof Map))throw Error('Native source bytes are required');
 const result=new Map();for(const[name,data]of nativeFiles)if(name.endsWith('.mwc')){const v=JSON.parse(decoder.decode(data));if(v.adigun_detailed_source?.corresponding_source_bundle?.requires_project_export_companion===true)result.set(name,new Uint8Array(data));}return result;
}
function restoreBytes(input,nativeFiles){return update(async()=>{
 const next=input===null?null:await verify(input,nativeFiles),nextProfiles=input===null?new Map():requiredProfiles(nativeFiles);
 current=next===null?null:JSON.parse(JSON.stringify(next));profiles=nextProfiles;
});}
function registerBytes(input,nativeFiles){return update(async()=>{
 // Admission/placement callers supply exact checked profile bytes. No opaque
 // source archive is unpacked/executed and no native object is created here.
 const incoming=await verify(input,nativeFiles),nextProfiles=new Map(profiles),incomingProfiles=requiredProfiles(nativeFiles);
 const models=new Map((current?.models||[]).map(m=>[m.catalog_id,m])),bundles=new Map((current?.bundles||[]).map(b=>[b.sha256,b]));
 for(const model of incoming.models){const old=models.get(model.catalog_id);if(old&&canonical(old)!==canonical(model))throw Error('Conflicting registered model source');models.set(model.catalog_id,model);}
 for(const bundle of incoming.bundles){const old=bundles.get(bundle.sha256);if(old&&canonical(old)!==canonical(bundle))throw Error('Conflicting registered source archive');bundles.set(bundle.sha256,bundle);}
 for(const[name,bytes]of incomingProfiles)nextProfiles.set(name,bytes);
 const next={format:'adigun-native-model-sources-v1',version:1,models:[...models.values()],bundles:[...bundles.values()]};
 // Validate the COMPLETE merged set and quotas before changing prior state.
 const checked=await encode(next,nextProfiles);current=JSON.parse(decoder.decode(checked));profiles=nextProfiles;return true;
});}
async function exportBytes(nativeFiles){
 await updates;
 const required=new Set();for(const[name,data]of requiredProfiles(nativeFiles)){const v=JSON.parse(decoder.decode(data));required.add(v.id);}
 if(!required.size)return null;
 if(current===null)throw Error('Required saved model sources have not been registered');
 const models=current.models.filter(m=>required.has(m.catalog_id));if(!models.length)throw Error('Required saved model sources have not been registered');
 const used=new Set(models.map(m=>m.bundle_sha256)),value={...current,models,bundles:current.bundles.filter(b=>used.has(b.sha256))};return encode(value,nativeFiles);
}
const api={FILE,MAX_JSON,MAX_ARCHIVES,parse,verify,encode,canonical,restoreBytes,registerBytes,exportBytes};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunModelSources=api;
})(globalThis);
