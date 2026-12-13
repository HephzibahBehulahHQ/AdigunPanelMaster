/* Exercise real report files, actual native selection/edits and bounded floating UI. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
module.exports=async function({page,frame,geometry,ids}){
 const first=ids.instances[0];
 const read=()=>frame.locator('body').evaluate(()=>({snapshot:JSON.parse(Module.ccall('pm_snapshot','string',[],[])),registry:JSON.parse(Module.ccall('pm_instance_ids','string',[],[]))}));
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_add_breaker','number',[],[])),1);
 const captured=await read(),other=captured.registry.instances.find(row=>row.uuid!==first.uuid);
 const[idsDownload]=await Promise.all([page.waitForEvent('download'),(async()=>{await frame.locator('#project-menu').click();await frame.locator('#instance-ids').click();})()]);
 await idsDownload.saveAs('.work/review-exported-ids.json');assert.deepEqual(JSON.parse(fs.readFileSync('.work/review-exported-ids.json','utf8')),captured.registry);
 assert.ok(other);assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_selected_instance_id','string',[],[])),other.uuid);
 fs.writeFileSync('.work/native-review-snapshot.json',JSON.stringify(captured.snapshot));fs.writeFileSync('.work/native-review-ids.json',JSON.stringify(captured.registry));
 for(const [name,uuid]of [['first',first.uuid],['other',other.uuid]])execFileSync('python',['scripts/make_binding_review_fixture.py','--instance-uuid',uuid,'--output',`.work/review-${name}.json`],{timeout:30000});
 const importReport=async path=>{const[chooser]=await Promise.all([page.waitForEvent('filechooser'),frame.locator('#review-import').click()]);await chooser.setFiles(path);await frame.locator('#review-panel[aria-busy="false"]').waitFor();};
 await frame.locator('#graph-review').click();await frame.locator('#review-panel').waitFor();
 await importReport('.work/review-first.json');await frame.locator('.review-select').waitFor();
 await frame.locator('.review-select').click();
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_selected_instance_id','string',[],[])),first.uuid,'Report action selects its actual native UUID');
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_move_selected','number',['number','number','number'],[30,45,90])),1);
 await frame.locator('#review-refresh').click();assert.ok((await frame.locator('.review-pose').textContent()).includes('30, 45 mm'));
 assert.ok((await frame.locator('.review-pose').textContent()).includes('35.4 × 86.3 mm'),'Display matches meaningful native single-precision measurements');
 const moved=await read();assert.equal(moved.snapshot.trees.flatMap(t=>t.surfaces).find(s=>s.name===first.surface_name).x_mm,30);
 assert.equal(moved.snapshot.trees.flatMap(t=>t.surfaces).find(s=>s.name===other.surface_name).x_mm,0,'Selecting QF1 must not move its identical catalog copy');
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_rename_selected','number',['string'],['review-live-name'])),1);
 await frame.locator('#review-refresh').click();assert.equal(await frame.locator('.review-native-name').textContent(),'review-live-name');
 await frame.locator('body').evaluate((element,{name})=>{if(!Module.ccall('pm_rename_selected','number',['string'],[name])||!Module.ccall('pm_move_selected','number',['number','number','number'],[25,40,90]))throw Error('Native fixture restore failed');},{name:first.surface_name});
 const terms={en:'Refresh',de:'Aktualisieren',yo:'Tún wo',pcm:'Check again'};
 for(const locale of ['de','yo','pcm','en']){
  await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();
  await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#review-panel').lang===value,locale);
  assert.equal(await frame.locator('#review-refresh').textContent(),terms[locale]);
  const designTerms={en:'Import electrical design JSON',de:'Elektroentwurf als JSON importieren',yo:'Mú àpẹrẹ iná JSON wọlé',pcm:'Import electrical design JSON'};
  assert.equal(await frame.locator('#import-design').textContent(),designTerms[locale]);
  assert.ok(!(await frame.locator('#review-panel').textContent()).includes('undefined'));
 }
 for(const theme of ['light','dark']){await page.locator('#theme').click();await page.locator(`#themes [data-value="${theme}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#review-panel').dataset.theme===value,theme);const color=await frame.locator('#review-panel').evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(color,theme==='light'?'rgb(243, 248, 251)':'rgb(11, 25, 42)');}
 for(const size of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){
  await page.setViewportSize(size);
  const bounds=await frame.locator('#review-panel').evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,w:innerWidth,h:innerHeight};});
  assert.ok(bounds.left>=8&&bounds.right<=bounds.w-8&&bounds.top>=78&&bounds.bottom<=bounds.h-48&&bounds.width>0&&bounds.height>44,'Floating review panel fits between reserved bars');
  if(size.width<=700)assert.ok(bounds.width>=bounds.w-21,'Narrow inspection uses the available width');
  const close=await frame.locator('#review-close').boundingBox();assert.ok(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='cad',[close.x+close.width/2,close.y+close.height/2]),'Review close target remains exposed through the parent shell');
  await frame.locator('.review-select').scrollIntoViewIfNeeded();
  await page.screenshot({path:`.work/browser-graph-review-${size.width}x${size.height}.png`});
 }
 await page.setViewportSize({width:1280,height:800});
 const markup=JSON.parse(fs.readFileSync('.work/review-first.json','utf8'));markup.bindings[0].mapping_citation.locator='<img src="x" onerror="globalThis.reviewInjected=true">';fs.writeFileSync('.work/review-text.json',JSON.stringify(markup));
 await importReport('.work/review-text.json');await frame.locator('.review-card details').click();assert.equal(await frame.locator('#review-panel img').count(),0);assert.equal(await frame.locator('body').evaluate(()=>globalThis.reviewInjected),undefined);
 await importReport('.work/review-other.json');
 await frame.locator('.review-select').filter({hasText:'QF1'}).click();assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_selected_instance_id','string',[],[])),other.uuid);
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_delete_selected','number',[],[])),1);
 await frame.locator('#review-refresh').click();assert.equal(await frame.locator('.review-select').isDisabled(),true);assert.ok((await frame.locator('.review-select').textContent()).includes('Native part missing'));
 fs.writeFileSync('.work/review-invalid.json','{"format":"invalid"}');await importReport('.work/review-invalid.json');await frame.locator('#review-status').filter({hasText:'Cannot open this report'}).waitFor();assert.equal(await frame.locator('.review-select').isDisabled(),true,'Invalid import retains prior report');
 await importReport('.work/review-first.json');await frame.locator('.review-select').click();
 await frame.locator('#review-close').click();assert.equal(await frame.locator('#review-panel').isVisible(),false);
 await frame.locator('#graph-review').click();await frame.locator('#review-title').press('Escape');assert.equal(await frame.locator('#review-panel').isVisible(),false);
 assert.equal(await frame.locator('#graph-review').evaluate(e=>e===document.activeElement),true,'Escape returns focus to the inspection trigger');
 assert.deepEqual((await read()).snapshot,geometry,'Inspection, invalid imports, themes and responsive changes preserve native geometry');
};
