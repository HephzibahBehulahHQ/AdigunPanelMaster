// Product-specific delegated exact-source frontend release; canonical13gates stay strict.
import {readFileSync,realpathSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {inspectReleaseGate} from './product-release-gate.mjs';
export function reviewedSourceFiles(root=process.cwd()){
 const prefixes=['frontend/','assets/','vendor/','catalogue/','engines/','backend/','schemas/','scripts/','tests/','.github/workflows/','public/','docs/licenses/'];
 const fixed=['CNAME','pyproject.toml','product.config.json','docs/NATIVE_SDK_LOCK.json','development/release-gate.json','development/private-preview-verification.json'];
 return execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(p=>p&&(fixed.includes(p)||prefixes.some(x=>p.startsWith(x)))).sort();
}
export function sourceDigest(files,root=process.cwd()){
 const hash=createHash('sha256'),base=realpathSync(root);
 if(!files.length||new Set(files).size!==files.length)throw Error('Missing/duplicate source paths');
 for(const p of files){if(typeof p!=='string'||isAbsolute(p)||p.split(/[\\/]/).includes('..'))throw Error('Nonlocal source path');const target=realpathSync(resolve(root,p)),rel=relative(base,target);if(isAbsolute(rel)||rel.startsWith('..')||!statSync(target).isFile())throw Error('Nonlocal source file');hash.update(p+'\0');hash.update(readFileSync(target));}
 return hash.digest('hex');
}
export function inspectReviewedFrontend(record,gate,{root=process.cwd(),files=reviewedSourceFiles(root)}={}){
 const canonical=inspectReleaseGate(gate,{root}),pending=[...canonical.pending].sort();let valid=false;
 try{const proof=JSON.parse(readFileSync(resolve(root,'development/private-preview-verification.json'),'utf8'));valid=canonical.errors.length===0&&record.product==='AdigunPanelMaster'&&gate.product==='AdigunPanelMaster'&&record.authorization==='owner-delegated-root-reviewed-frontend-release-2026-12-18'&&record.reviewer==='/root'&&proof.status==='passed'&&JSON.stringify(record.files)===JSON.stringify(files)&&record.sourceDigest===sourceDigest(files,root)&&JSON.stringify([...record.acceptedPendingGates].sort())===JSON.stringify(pending)&&record.changesAccountBackendServices===false;}catch{valid=false}
 return{scopedReviewedFrontendReleaseAllowed:valid,normalReleaseGatePassed:canonical.releaseAllowed,pendingEvidenceStillUnverified:pending,scope:'Exact root-reviewed PanelMaster frontend/media/native-learning source only. Existing unavailable accounts/trials/AI stay unavailable; no live-account/privacy/native-speaker/manufacturing certification.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{const result=inspectReviewedFrontend(JSON.parse(readFileSync('development/root-reviewed-frontend-release.json','utf8')),JSON.parse(readFileSync('development/release-gate.json','utf8')));console.log(JSON.stringify(result,null,2));if(!result.scopedReviewedFrontendReleaseAllowed)process.exitCode=1;}catch(error){console.error('Reviewed frontend release unavailable: '+error.message);process.exitCode=1}}
