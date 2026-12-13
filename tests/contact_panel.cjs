const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
module.exports=async({page,frame,geometry})=>{
 execFileSync('python',['scripts/make_contact_edit_fixture.py'],{timeout:30000});
 const action=async id=>{await frame.locator('#project-menu').click();await frame.locator('#'+id).click();};
 const importDesign=async path=>{const[chooser]=await Promise.all([page.waitForEvent('filechooser'),action('import-design')]);await chooser.setFiles(path);await frame.locator('#action-status').filter({hasText:'Electrical design loaded'}).waitFor();};
 const capture=()=>frame.locator('body').evaluate(()=>({bytes:Array.from(AdigunElectricalProject.exportBytes()),geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[]))}));
 await importDesign('.work/contact-design.json');await action('edit-contact-menu');await frame.locator('#contact-panel').waitFor();
 const before=await capture();assert.deepEqual(before.geometry,geometry);
 for(const [id,value]of [['contact-document','Reviewed drainage reference'],['contact-clause','REQ-14'],['contact-locator','Explicit NC correction for X04; educational fixture']])await frame.locator('#'+id).fill(value);
 await frame.locator('#contact-preview').click();await frame.locator('#contact-proposal').waitFor();
 assert.ok((await frame.locator('#contact-proposal').textContent()).includes('NO → NC'));
 assert.deepEqual((await capture()).bytes,before.bytes,'Preview must not change authored data');
 await frame.locator('#contact-cancel').click();await frame.locator('#contact-proposal').waitFor({state:'hidden'});
 assert.deepEqual((await capture()).bytes,before.bytes,'Cancel must preserve authored data');
 await frame.locator('#contact-preview').click();await frame.locator('#contact-proposal').waitFor();await frame.locator('#contact-approve').click();
 await frame.locator('#contact-status').filter({hasText:'Contact change applied'}).waitFor();assert.equal(await frame.locator('#contact-undo').isEnabled(),true);
 const[approvedDownload]=await Promise.all([page.waitForEvent('download'),action('export-design')]);await approvedDownload.saveAs('.work/contact-approved.json');
 assert.deepEqual((await capture()).geometry,geometry,'Logical edit does not alter native geometry');
 await frame.locator('#contact-undo').click();await frame.locator('#contact-status').filter({hasText:'Previous contact data restored'}).waitFor();
 const[undoneDownload]=await Promise.all([page.waitForEvent('download'),action('export-design')]);await undoneDownload.saveAs('.work/contact-undone.json');
 execFileSync('python',['scripts/check_contact_edit_capture.py'],{timeout:30000});
 await frame.locator('#contact-value').selectOption('NO');
 const terms={de:'Änderung prüfen',yo:'Ṣàyẹ̀wò àyípadà',pcm:'Preview change',en:'Preview change'};
 for(const locale of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#contact-panel').lang===value,locale);assert.equal(await frame.locator('#contact-preview').textContent(),terms[locale]);assert.equal(await frame.locator('#contact-value').inputValue(),'NO');assert.equal(await frame.locator('#contact-document').inputValue(),'Reviewed drainage reference');}
 for(const theme of ['light','dark']){await page.locator('#theme').click();await page.locator(`#themes [data-value="${theme}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#contact-panel').dataset.theme===value,theme);assert.equal(await frame.locator('#contact-value').inputValue(),'NO');assert.equal(await frame.locator('#contact-document').inputValue(),'Reviewed drainage reference');}
 for(const size of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){
  await page.setViewportSize(size);const box=await frame.locator('#contact-panel').boundingBox(),canvas=await frame.locator('#canvas').boundingBox();assert.ok(box.x>=canvas.x&&box.y>=canvas.y&&box.x+box.width<=canvas.x+canvas.width+1&&box.y+box.height<=canvas.y+canvas.height+1);
  const close=await frame.locator('#contact-close').boundingBox();assert.ok(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='cad',[close.x+close.width/2,close.y+close.height/2]));
  await page.screenshot({path:`.work/browser-contact-edit-${size.width}x${size.height}.png`});
 }
 await page.setViewportSize({width:1280,height:800});await frame.locator('#contact-title').press('Escape');assert.equal(await frame.locator('#contact-panel').isVisible(),false);assert.equal(await frame.locator('#project-menu').evaluate(el=>el===document.activeElement),true);
 assert.deepEqual((await capture()).geometry,geometry);
 await importDesign('.work/review-first.design.json');await frame.locator('#graph-review').click();const[chooser]=await Promise.all([page.waitForEvent('filechooser'),frame.locator('#review-import').click()]);await chooser.setFiles('.work/review-first.design-report.json');await frame.locator('#review-panel[aria-busy="false"]').waitFor();await frame.locator('#review-close').click();
};
