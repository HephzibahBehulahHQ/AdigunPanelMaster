/* Data export only. Content hashes do not authenticate an engineering result. */
(function(root){
'use strict';
const V=typeof module!=='undefined'&&module.exports?require('./drainage-verification.js'):root.AdigunDrainageVerification;
const fields=['time_s','level','duty_command','duty_running','x04','standby_running','alarm_latched'];
function exact(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))throw Error('Invalid verification fields');}
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
async function hash(v){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function checkedReceipt(value,expected=null){
 const source=JSON.stringify(value);if(new TextEncoder().encode(source).length>8*1024*1024)throw Error('Verification receipt exceeds 8 MiB');const report=JSON.parse(source);
 exact(report,['format','design_sha256','graph_sha256','coverage','assumptions','result','receipt_sha256']);if(report.format!=='adigun-drainage-verification-v1')throw Error('Unsupported receipt');
 for(const key of ['design_sha256','graph_sha256','receipt_sha256'])if(typeof report[key]!=='string'||!/^[0-9a-f]{64}$/.test(report[key]))throw Error('Invalid receipt fingerprint');
 if(expected!==null&&expected!==report.design_sha256)throw Error('Receipt differs from current source');const r=report.result;exact(r,['model','graph_revision','scenario','trace','failures','passed']);if(r.model!=='educational-drainage-v1')throw Error('Unsupported result');
 const s=V.scenarioModel(r.scenario),tick=Math.round(s.step_s*1e6),count=Math.floor(Math.round(s.duration_s*1e6)/tick)+1;
 if(!Array.isArray(r.trace)||r.trace.length!==count||r.trace.length<1||r.trace.length>10001)throw Error('Trace count differs from clock');
 r.trace.forEach((row,index)=>{exact(row,fields);if(typeof row.time_s!=='number'||row.time_s!==index*tick/1e6||typeof row.level!=='number'||!Number.isFinite(row.level)||row.level<0||row.level>1||fields.slice(2).some(k=>typeof row[k]!=='boolean'))throw Error('Invalid trace values');});
 if(!Array.isArray(r.failures)||r.failures.length>3||typeof r.passed!=='boolean'||r.passed!==(r.failures.length===0))throw Error('Invalid scoped failure summary');const payload={...report};delete payload.receipt_sha256;if(await hash(payload)!==report.receipt_sha256)throw Error('Verification receipt content hash mismatch');return report;
}
async function traceCsv(value,expected=null){const report=await checkedReceipt(value,expected);return new TextEncoder().encode(fields.join(',')+'\n'+report.result.trace.map(row=>fields.map(k=>k==='time_s'||k==='level'?JSON.stringify(row[k]):String(Number(row[k]))).join(',')).join('\n')+'\n');}
async function replayReceipt(value,design){const report=await checkedReceipt(value),fresh=await V.verifyDesign(design,report.result.scenario,report.design_sha256);if(fresh.receipt_sha256!==report.receipt_sha256)throw Error('Receipt does not reproduce from supplied source and model');return fresh;}
const api={checkedReceipt,traceCsv,replayReceipt};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunVerificationArtifacts=api;
})(globalThis);
