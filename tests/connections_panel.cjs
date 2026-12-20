const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
module.exports={
 async start({page,frame,action}){
  await action('connections-menu');await frame.locator('#connections-panel[aria-busy="false"]').waitFor();assert.equal(await frame.locator('#topology-panel').isVisible(),true,'Wide connection inspection stays beside the editor');assert.equal(await frame.locator('#connections-panel').isVisible(),true);
  const a=await frame.locator('#topology-panel').boundingBox(),b=await frame.locator('#connections-panel').boundingBox();assert.ok(b.x+b.width<=a.x-8,'Wide panes do not overlap');
 },
 async synchronized({frame,revision}){
  await frame.locator(`#connections-panel[data-revision="${revision}"][aria-busy="false"]`).waitFor();
  const actual=await frame.locator('body').evaluate(()=>AdigunElectricalProject.getDesign());assert.equal(await frame.locator('#connections-panel').getAttribute('data-graph-sha256'),actual.bindings.graph_sha256);
  const ids=await frame.locator('#connections-graphic [data-wire-id]').evaluateAll(rows=>rows.map(row=>row.getAttribute('data-wire-id')));assert.deepEqual(ids,actual.graph.wires.map(wire=>wire.id).sort());
 },
 async inspectAndExport({page,frame}){
  const row=frame.locator('#connections-graphic [data-wire-id="W1"]');await row.focus();await row.press('Enter');assert.equal(await row.getAttribute('aria-pressed'),'true');
  const details=JSON.parse(await frame.locator('#connections-details').textContent());assert.equal(details.wire.source.component,'T1');assert.equal(details.wire.destination.terminal,'a');assert.equal(details.plc_tags[0].address,'X01');
  await frame.locator('#connections-terminals').click();assert.equal(await frame.locator('#connections-graphic tbody tr').count(),4);assert.equal(await frame.locator('#connections-graphic tbody tr').filter({hasText:'Unconnected'}).count(),2);await frame.locator('#connections-mode').click();
  const[download]=await Promise.all([page.waitForEvent('download'),frame.locator('#connections-export').click()]);await download.saveAs('.work/connections-live.svg');execFileSync('python',['scripts/check_connections_capture.py'],{timeout:30000});
  const graphic=frame.locator('#connections-graphic');await frame.locator('#connections-fit').click();const fit=await graphic.locator('svg').evaluate(node=>node.getBoundingClientRect().width);await frame.locator('#connections-zoom-in').click();assert.ok(await graphic.locator('svg').evaluate(node=>node.getBoundingClientRect().width)>fit);await frame.locator('#connections-fit').click();
  await frame.locator('#connections-title').press('Escape');assert.equal(await frame.locator('#connections-panel').isVisible(),false);assert.equal(await frame.locator('#topology-panel').isVisible(),true,'Escape closes the focused pane only');
 },
 async standalone({page,frame,action}){
  const before=await frame.locator('body').evaluate(()=>({bytes:Array.from(AdigunElectricalProject.exportBytes()),geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[]))}));
  await action('connections-menu');await frame.locator('#connections-panel[aria-busy="false"]').waitFor();
  const terms={de:'Anschlüsse',yo:'Àwọn támínà',pcm:'Terminals',en:'Terminals'};for(const locale of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#connections-panel').lang===value,locale);assert.equal(await frame.locator('#connections-terminals').textContent(),terms[locale]);}
  for(const theme of ['light','dark']){await page.locator('#theme').click();await page.locator(`#themes [data-value="${theme}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#connections-panel').dataset.theme===value,theme);}
  for(const size of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){await page.setViewportSize(size);const box=await frame.locator('#connections-panel').boundingBox(),canvas=await frame.locator('#canvas').boundingBox();assert.ok(box.x>=canvas.x&&box.y>=canvas.y&&box.x+box.width<=canvas.x+canvas.width+1&&box.y+box.height<=canvas.y+canvas.height+1);const close=await frame.locator('#connections-close').boundingBox();assert.ok(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='cad',[close.x+close.width/2,close.y+close.height/2]));await page.screenshot({path:`.work/browser-connections-${size.width}x${size.height}.png`});}
  await page.setViewportSize({width:1280,height:900});await frame.locator('#connections-title').press('Escape');assert.equal(await frame.locator('#project-menu').evaluate(node=>node===document.activeElement),true);
  execFileSync('python',['scripts/make_connections_page_fixture.py'],{timeout:30000});
  const[chooser]=await Promise.all([page.waitForEvent('filechooser'),action('import-design')]);await chooser.setFiles('.work/connections-pages.json');await frame.locator('#action-status').filter({hasText:'Electrical design loaded'}).waitFor();await action('connections-menu');await frame.locator('#connections-panel[aria-busy="false"]').waitFor();assert.equal(await frame.locator('#connections-graphic [data-wire-id]').count(),24);await frame.locator('#connections-next').click();assert.equal(await frame.locator('#connections-graphic [data-wire-id]').count(),3);await frame.locator('#connections-previous').click();assert.equal(await frame.locator('#connections-graphic [data-wire-id]').count(),24);await frame.locator('#connections-close').click();
  const[restore]=await Promise.all([page.waitForEvent('filechooser'),action('import-design')]);await restore.setFiles('.work/topology-authored.json');
  // The pagination fixture and restored project have the same success prefix.
  // Wait for this file's async read, validation and commit before comparing bytes.
  await page.waitForFunction(()=>document.querySelector('#cad').contentWindow.AdigunElectricalProject.getDesign()?.graph.project==='My authored control circuit');
  await frame.locator('#action-status').filter({hasText:'Electrical design loaded'}).waitFor();
  const after=await frame.locator('body').evaluate(()=>({bytes:Array.from(AdigunElectricalProject.exportBytes()),geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[]))}));assert.deepEqual(after,before,'Inspection and exports preserve authored and native data');
 }
};
