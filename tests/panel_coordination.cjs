/* Real Studio panel switching must preserve native work and authored drafts. */
const assert=require('node:assert/strict');
module.exports=async({context,base,errors=[]})=>{
 const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1280,height:800});await page.goto(base+'#studio');const f=page.frameLocator('#cad');await f.locator('#status').waitFor({state:'hidden',timeout:90000});
 const action=async id=>{await f.locator('#project-menu').click();await f.locator('#'+id).click();};
 const state=()=>f.locator('body').evaluate(()=>({native:Module.ccall('pm_snapshot','string',[],[]),ids:Module.ccall('pm_instance_ids','string',[],[]),design:AdigunElectricalProject.getDesign()}));
 await action('example');await action('workflow-menu');await f.locator('#workflow-load').click();await f.locator('#workflow-panel[aria-busy="false"]').waitFor();await f.locator('#workflow-preview').click();await f.locator('#workflow-panel[aria-busy="false"]').waitFor();await f.locator('#workflow-document').fill('Owner draft — retained across tools');const before=await state(),canvas=await f.locator('#canvas').boundingBox();
 await action('catalogue-menu');await f.locator('#catalogue-rows article').first().waitFor();assert.equal(await f.locator('.graph-review:not([hidden])').count(),1);assert.deepEqual(await state(),before);
 await action('layout-menu');await f.locator('#layout-panel').waitFor();assert.equal(await f.locator('.graph-review:not([hidden])').count(),1);await f.locator('#layout-draw').click();assert.equal(await f.locator('body').evaluate(n=>n.classList.contains('layout-drawing')),true);
 await action('workflow-menu');assert.equal(await f.locator('body').evaluate(n=>n.classList.contains('layout-drawing')),false);assert.equal(await f.locator('#layout-guide').isVisible(),false);assert.equal(await f.locator('.graph-review:not([hidden])').count(),1);assert.equal(await f.locator('#workflow-document').inputValue(),'Owner draft — retained across tools');assert.deepEqual(await state(),before);assert.deepEqual(await f.locator('#canvas').boundingBox(),canvas);
 await f.locator('#workflow-close').click();assert.equal(await f.locator('.graph-review:not([hidden])').count(),0);await page.close();
};
