/* Actual C loading for every generated source profile; no JS geometry imitation. */
const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async({context,base,errors=[]})=>{
 const page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#studio');const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});
 await frame.locator('#project-menu').click();await frame.locator('#example').click();
 const actual=await frame.locator('body').evaluate(async()=>{
  const manifest=await (await fetch('source-catalogue.json')).json();
  const call=(name,args=[],types=[])=>Module.ccall(name,'number',types,args);
  const capture=()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]));
  if(call('pm_source_catalogue_count')!==manifest.parts.length)throw Error('Native catalogue count mismatch');
  const before=JSON.stringify(capture());
  if(call('pm_place_source_part',[-1,'invalid'],['number','string'])!==0||call('pm_place_source_part',[0,'APM_WAGO_'+'0'.repeat(40)],['number','string'])!==0||JSON.stringify(capture())!==before)throw Error('Rejected selection mutated native work');
  const rows=[];
  for(let i=0;i<manifest.parts.length;i++){
   const definition=manifest.parts[i];if(call('pm_place_source_part',[i,definition.native_catalog_id],['number','string'])!==1)throw Error('Native source placement failed: '+definition.order_code);
   const surface=capture().trees.flatMap(t=>t.surfaces).find(s=>s.id===definition.native_catalog_id);
   if(!surface||Math.abs(surface.width_mm-definition.width_mm)>0.0001||Math.abs(surface.height_mm-definition.height_mm)>0.0001)throw Error('Native physical bounds differ: '+definition.order_code);
   const x=(i%28)*40,y=Math.floor(i/28)*250;
   if(!call('pm_move_selected',[x,y,(i%4)*90],['number','number','number']))throw Error('Native move failed');
   rows.push({order_code:definition.order_code,id:surface.id,width_mm:surface.width_mm,height_mm:surface.height_mm});
  }
  const geometry=capture(),ids=JSON.parse(Module.ccall('pm_instance_ids','string',[],[]));
  return {source_count:manifest.parts.length,rows,geometry,ids};
 });
 assert.equal(actual.source_count,766);assert.equal(actual.ids.instances.length,766);assert.equal(new Set(actual.ids.instances.map(x=>x.uuid)).size,766);
 const [download]=await Promise.all([page.waitForEvent('download'),(async()=>{await frame.locator('#project-menu').click();await frame.locator('#save-project').click();})()]);await download.saveAs('.work/source-catalogue-all.zip');
 const archive=require('../frontend/bridge/package.js'),files=archive.unpack(new Uint8Array(fs.readFileSync('.work/source-catalogue-all.zip'))),verified=await archive.verify(files);
 assert.equal(verified.identities.instances.length,766);assert(new TextEncoder().encode(JSON.stringify(verified.identities)).length>65536,'This regression must exceed the temporary native string stack');assert(files.size>766&&files.size<=1024);
 const bodies=[...files].filter(([name])=>name.startsWith('APM_WAGO_')&&name.endsWith('.mwc'));assert.equal(bodies.length,766);
 const entries=new Map(actual.rows.map(r=>[r.id,r]));for(const[name,bytes]of bodies){const body=JSON.parse(Buffer.from(bytes).toString('utf8')),row=entries.get(body.id);assert(row);assert.equal(name,body.id+'.mwc');assert.equal(body.adigun_catalogue.order_code,row.order_code);assert(Math.abs(body.width-row.width_mm)<0.0001);assert(Math.abs(body.height-row.height_mm)<0.0001);}
 const fresh=await context.newPage();fresh.setDefaultTimeout(30000);fresh.on('pageerror',e=>errors.push(e.message));await fresh.goto(base+'#studio');const f=fresh.frameLocator('#cad');await f.locator('#status').waitFor({state:'hidden',timeout:90000});const [chooser]=await Promise.all([fresh.waitForEvent('filechooser'),(async()=>{await f.locator('#project-menu').click();await f.locator('#open-project').click();})()]);await chooser.setFiles('.work/source-catalogue-all.zip');await f.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();
 const reopened=await f.locator('body').evaluate(()=>({geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[])),ids:JSON.parse(Module.ccall('pm_instance_ids','string',[],[]))}));assert.deepEqual(reopened.geometry,actual.geometry);assert.deepEqual(reopened.ids,actual.ids);assert.equal(await f.locator('body').evaluate(()=>Module.FS.analyzePath('/panelmaster/.adigun-identities-restore.json').exists),false,'Private identity transport is cleaned after import');
 fs.writeFileSync('.work/source-catalogue-native-report.json',JSON.stringify({scope:'Synthetic full-bank native front-envelope placement/move/save/reopen, not a physical cabinet fit or electrical/hardware validation',source_count:actual.source_count,all_dimensions_preserved:true,all_uuid_and_original_source_records_restored:true,archive_files:files.size,rows:actual.rows},null,2));
 await fresh.close();await page.close();
};
