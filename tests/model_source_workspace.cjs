/* Real checked source/preload bytes; no compiled native-placement claim. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process'),S=require('../frontend/bridge/model-sources.js'),W=require('../frontend/bridge/model-source-workspace.js');
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'panel-model-source-workspace-'));
 try{
  execFileSync('python',['-c',"from pathlib import Path; import sys; from scripts.stage_detailed_models import stage_detailed_models; from scripts.stage_industrial_models import stage_industrial_models; root=Path(sys.argv[1]); stage_detailed_models(root/'web',root/'native'); stage_industrial_models(root/'web',root/'native')",tmp],{cwd:path.resolve(__dirname,'..'),env:process.env});
  const preload=path.join(tmp,'native'),bankBytes=new Uint8Array(fs.readFileSync(path.join(preload,'model-source-bank.json'))),bank=JSON.parse(new TextDecoder().decode(bankBytes)),files=new Map(),downloads=[];let calls=0;
  for(const row of bank.models)files.set(row.descriptor.catalog_id+'.mwc',new Uint8Array(fs.readFileSync(path.join(preload,row.descriptor.catalog_id+'.mwc'))));
  const readFile=file=>{assert(file.startsWith(W.BASE));return new Uint8Array(fs.readFileSync(path.join(preload,file.slice(W.BASE.length))));};
  const sourceProvider=async name=>{calls++;return new Uint8Array(fs.readFileSync(path.join(preload,'model-sources',name)));};
  const download=(name,bytes,type)=>downloads.push({name,bytes:bytes.slice(),type});
  const create=(extra={})=>W.create({exists:file=>file===W.BANK,readFile,fetchBundle:sourceProvider,download,...extra});
  const workspace=create(),approved=await workspace.approvedModels();assert.equal(approved.size,2);
  const first=bank.models[0],id=first.descriptor.catalog_id;approved.get(id).native_sha256='0'.repeat(64);assert.equal((await workspace.approvedModels()).get(id).native_sha256,first.descriptor.native_sha256,'Callers cannot rewrite the retained approved descriptor');
  const bytes=await workspace.exportBytes(files),context=S.contextForFiles(files,await workspace.approvedModels()),restored=await S.validate(bytes,context);assert.equal(restored.models.size,2);assert.equal(restored.bundles.size,2);assert.equal(calls,2);assert.deepEqual(await workspace.exportBytes(files),bytes);assert.equal(calls,2,'Repeated instances/exports reuse verified source bytes');
  await workspace.downloadSource(id);assert.equal(downloads.at(-1).name,first.source_file);assert.deepEqual(downloads.at(-1).bytes,readFile(W.BASE+'model-sources/'+first.source_file));
  await workspace.downloadNotice(id);const notice=new TextDecoder().decode(downloads.at(-1).bytes);assert(notice.includes(first.notice_text));assert(notice.includes(bank.license.text));assert.equal(calls,2,'Source notices/licence come from verified preloaded bytes');
  let blockedCalls=0;const offline=create({fetchBundle:async()=>{blockedCalls++;throw Error('Fallback source provider blocked');}});
  await offline.restore(restored);assert.deepEqual(await offline.exportBytes(files),bytes);await offline.downloadSource(id);await offline.downloadNotice(id);assert.equal(blockedCalls,0,'Restored project source downloads/export need no source provider');
  await offline.restore(null);await assert.rejects(offline.downloadSource(id),/provider blocked/);assert.equal(blockedCalls,1,'Native-only restoration clears carried project sources');
  const corruptNotice=JSON.parse(new TextDecoder().decode(bankBytes));corruptNotice.models[0].notice_text+='changed';const badBank=create({readFile:file=>file===W.BANK?new TextEncoder().encode(JSON.stringify(corruptNotice)):readFile(file)});await assert.rejects(badBank.approvedModels(),/notice differs/);
  const corruptNative=create({readFile:file=>file===W.BASE+id+'.mwc'?new Uint8Array([...readFile(file),32]):readFile(file)});await assert.rejects(corruptNative.approvedModels(),/native definition differs/);
  let wrong=true;const retry=create({fetchBundle:async name=>{if(wrong){wrong=false;return new Uint8Array([0]);}return sourceProvider(name);}});await assert.rejects(retry.downloadSource(id),/bytes differ/);await retry.downloadSource(id);assert.deepEqual(downloads.at(-1).bytes,readFile(W.BASE+'model-sources/'+first.source_file));
  const legacy=W.create({exists:()=>false,readFile:()=>{throw Error('Legacy path must not read compiled source metadata');},fetchBundle:()=>{throw Error('Legacy path must not load source bundles');},download});assert.equal(await legacy.exportBytes(new Map()),null);await assert.rejects(legacy.exportBytes(files),/approved bank/);
  console.log('PASS checked preloaded source/notice authority, exact exports, offline restored downloads, cache isolation, corrupt/retry rejection and legacy compatibility; no browser admission claim');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
