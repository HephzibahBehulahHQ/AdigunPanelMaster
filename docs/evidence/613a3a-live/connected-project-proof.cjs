/* Combined actual-C preservation gate. Requires root includes/bank/menu integration. */
const assert=require('node:assert/strict');
module.exports=async({context,base,errors=[],artifactDirectory=null})=>{
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1280,height:800});await page.goto(base+'#studio');const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});
 const command=async id=>{await frame.locator('#project-menu').click();await frame.locator('#'+id).click();};
 await command('new-project');await frame.locator('#starter-metal').click();await command('add-breaker');
 const native=()=>frame.locator('body').evaluate(()=>({geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[])),ids:JSON.parse(Module.ccall('pm_instance_ids','string',[],[]))}));
 const original=await native(),canvasBefore=await frame.locator('#canvas').boundingBox();
 await command('schematic-menu');await frame.locator('#qet-drawing').waitFor();
 await frame.locator('#qet-palette').click();await frame.locator('#qet-search').fill('ABL8RPS24100');await frame.locator('.qet-part').click();
 const bounds=await frame.locator('#qet-stage').boundingBox();await page.mouse.click(bounds.x+bounds.width*.4,bounds.y+bounds.height*.45);
 await frame.locator('#qet-palette').click();await frame.locator('.qet-part').click();await page.mouse.click(bounds.x+bounds.width*.65,bounds.y+bounds.height*.6);
 const before=await frame.locator('body').evaluate(()=>AdigunSchematicWorkspace.snapshot());assert.equal(before.instances.length,2);

 const position=await frame.locator('#qet-drawing').evaluate((svg,i)=>{const p=new DOMPoint(i.x,i.y).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};},before.instances[0]),iframe=await page.locator('#cad').boundingBox();
 await page.mouse.move(iframe.x+position.x,iframe.y+position.y);await page.mouse.down();await page.mouse.move(iframe.x+position.x+30,iframe.y+position.y+20,{steps:5});await page.mouse.up();
 await frame.locator('#qet-stage').press('r');await frame.locator('#qet-stage').press('ArrowRight');await frame.locator('#qet-stage').press('Delete');await frame.locator('#qet-stage').press('Control+z');
 await frame.locator('#qet-wire').click();const endpoints=await frame.locator('body').evaluate(()=>{const d=AdigunSchematicWorkspace.snapshot(),source=AdigunSchematicWorkspace.sourceBank().definitions.find(s=>s.id===d.instances[0].definition_id);return d.instances.map((i,n)=>({instance:i.id,port:source.terminals[n].id}));});for(const e of endpoints)await frame.locator(`circle[data-instance-id="${e.instance}"][data-terminal="${e.port}"]`).click();
 const after=await frame.locator('body').evaluate(()=>AdigunSchematicWorkspace.snapshot());assert.equal(after.connections.length,1,'Real source-terminal wire is authored through pointer controls');
assert.notEqual(after.instances[0].x,before.instances[0].x);assert.notEqual(after.instances[0].y,before.instances[0].y);
 for(const locale of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();await page.waitForFunction(lang=>document.querySelector('#cad').contentDocument.querySelector('#qet-workspace').lang===lang,locale);}
 assert.deepEqual(await native(),original,'Real schematic gestures must preserve all actual native C cabinet geometry and UUIDs');assert.deepEqual(await frame.locator('#canvas').boundingBox(),canvasBefore,'Schematic overlay must not resize the native canvas');
 if(artifactDirectory)await page.screenshot({path:artifactDirectory+'/qet-native-1280x800.png'});await frame.locator('#qet-back').click();assert.deepEqual(await native(),original);assert.equal(await frame.locator('#qet-workspace').isVisible(),false);
 await command('schematic-menu');assert.deepEqual(await frame.locator('body').evaluate(()=>AdigunSchematicWorkspace.snapshot()),after,'Closing and reopening mode preserves schematic work');
 await frame.locator('#qet-back').click();
 const download=page.waitForEvent('download');await command('save-project');const saved=await download,path=await saved.path();
 const fresh=await context.newPage();fresh.on('pageerror',e=>errors.push(e.message));await fresh.goto(base+'#studio');const reopened=fresh.frameLocator('#cad');await reopened.locator('#status').waitFor({state:'hidden',timeout:90000});await reopened.locator('#project-menu').click();const chooser=fresh.waitForEvent('filechooser');await reopened.locator('#open-project').click();await(await chooser).setFiles(path);await fresh.waitForFunction(()=>document.querySelector('#cad').contentWindow.Module.ccall('pm_has_work','number',[],[]));
 assert.deepEqual(await reopened.locator('body').evaluate(()=>({geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[])),ids:JSON.parse(Module.ccall('pm_instance_ids','string',[],[]))})),original,'Fresh native ZIP reopen retains exact cabinet geometry and instance identity');
 assert.deepEqual(await reopened.locator('body').evaluate(()=>AdigunSchematicWorkspace.snapshot()),after,'The same native ZIP reopens the authored schematic with stable source identities');await fresh.close();await page.close();

};
