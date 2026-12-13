/* Visible authored design -> computed fault -> reviewed correction -> rerun. */
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
module.exports=async({context,base,errors=[]})=>{
 const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#studio');const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});
 const action=async id=>{await frame.locator('#project-menu').click();await frame.locator('#'+id).click();};
 const state=()=>frame.locator('body').evaluate(()=>({design:AdigunElectricalProject.getDesign(),geometry:JSON.parse(Module.ccall('pm_snapshot','string',[],[])),ids:JSON.parse(Module.ccall('pm_instance_ids','string',[],[]))}));
 const idle=()=>frame.locator('#workflow-panel[aria-busy="false"]').waitFor();
 const download=async(id,path)=>{const [file]=await Promise.all([page.waitForEvent('download'),frame.locator('#workflow-'+id).click()]);await file.saveAs(path);await idle();};
 await frame.locator('#project-menu').focus();await page.keyboard.press('ArrowDown');assert.equal(await frame.locator('#new-project').evaluate(n=>n===document.activeElement),true);await page.keyboard.press('Escape');
 await action('example');await action('add-breaker');const before=await state(),bounds=await page.locator('.workspace').boundingBox();
 await action('workflow-menu');await frame.locator('#workflow-panel').waitFor();await frame.locator('#workflow-load').click();await idle();
 assert.equal((await state()).design.graph.components.length,4);assert.equal((await state()).design.graph.wires[0].contact,'NO');assert.equal(await frame.locator('#workflow-load').isDisabled(),true);
 await frame.locator('#workflow-run').click();await idle();await frame.locator('#workflow-result').filter({hasText:'Scenario failed'}).waitFor();assert.equal(await frame.locator('#workflow-view svg polyline').count(),4);
 await download('receipt','.work/workflow-no.json');await download('csv','.work/workflow-no.csv');
 await frame.locator('#workflow-verify').click();await idle();assert((await frame.locator('#workflow-view').innerText()).includes('FAILOVER_MISSED'));
 const unchanged=(await state()).design;await frame.locator('#workflow-preview').click();await idle();await frame.locator('#workflow-proposal').waitFor();assert.deepEqual((await state()).design,unchanged,'Review is nonmutating');
 await frame.locator('#workflow-cancel').click();await idle();assert.deepEqual((await state()).design,unchanged,'Cancel retains graph');
 await frame.locator('#workflow-preview').click();await idle();
 for(const locale of ['de','yo','pcm','en']){const citation=await frame.locator('#workflow-document').inputValue();await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();await page.waitForFunction(lang=>document.querySelector('#cad').contentDocument.querySelector('#workflow-panel').lang===lang,locale);assert.equal(await frame.locator('#workflow-document').inputValue(),citation);assert.equal(await frame.locator('#workflow-proposal').isVisible(),true);}
 await frame.locator('#workflow-approve').click();await idle();await frame.locator('#workflow-result').filter({hasText:'Scenario passed'}).waitFor();assert.equal((await state()).design.graph.wires[0].contact,'NC');assert.equal(await frame.locator('#workflow-undo').isEnabled(),true);
 await download('receipt','.work/workflow-nc.json');await download('csv','.work/workflow-nc.csv');
 await frame.locator('#workflow-tab-parts').click();assert.equal(await frame.locator('#workflow-view tbody tr').count(),4);await download('parts-csv','.work/workflow-parts.csv');
 await frame.locator('#workflow-undo').click();await idle();await frame.locator('#workflow-result').filter({hasText:'Scenario failed'}).waitFor();assert.equal((await state()).design.graph.wires[0].contact,'NO');
 await frame.locator('#workflow-trip').fill('9');assert.equal(await frame.locator('#workflow-receipt').isDisabled(),true);await frame.locator('#workflow-run').click();await idle();await download('receipt','.work/workflow-later-fault.json');
 assert.equal(JSON.parse(fs.readFileSync('.work/workflow-later-fault.json')).result.scenario.trip_at_s,9);
 await frame.locator('#workflow-preview').click();await idle();await frame.locator('#workflow-approve').click();await idle();await frame.locator('#workflow-result').filter({hasText:'Scenario passed'}).waitFor();
 await frame.locator('body').evaluate(async()=>AdigunElectricalProject.restoreBytes(AdigunElectricalProject.exportBytes()));assert.equal(await frame.locator('#workflow-receipt').isDisabled(),true,'A source import clears prior result and review state');await frame.locator('#workflow-run').click();await idle();await frame.locator('#workflow-result').filter({hasText:'Scenario passed'}).waitFor();
 const active=await state();assert.deepEqual(active.geometry,before.geometry);assert.deepEqual(active.ids,before.ids);assert.deepEqual(await page.locator('.workspace').boundingBox(),bounds);
 assert.equal(await frame.locator('body').evaluate(async()=>{try{await AdigunElectricalProject.createFromTemplate(AdigunElectricalProject.getDesign());return false;}catch{return true;}}),true,'Template cannot replace authored work');
 for(const theme of ['light','dark']){await page.locator('#theme').click();await page.locator(`#themes [data-value="${theme}"]`).click();await page.waitForFunction(value=>document.querySelector('#cad').contentDocument.querySelector('#workflow-panel').dataset.theme===value,theme);}
 for(const size of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){await page.setViewportSize(size);const panel=await frame.locator('#workflow-panel').boundingBox(),canvas=await frame.locator('#canvas').boundingBox();assert(panel.x>=canvas.x&&panel.y>=canvas.y&&panel.x+panel.width<=canvas.x+canvas.width+1&&panel.y+panel.height<=canvas.y+canvas.height+1);await frame.locator('#workflow-close').scrollIntoViewIfNeeded();const close=await frame.locator('#workflow-close').boundingBox();assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='cad',[close.x+close.width/2,close.y+close.height/2]),true);await page.screenshot({path:`.work/browser-workflow-${size.width}x${size.height}.png`});}
 await frame.locator('#workflow-title').press('Escape');assert.equal(await frame.locator('#workflow-panel').isVisible(),false);assert.equal(await frame.locator('#project-menu').evaluate(n=>n===document.activeElement),true);
 const [saved]=await Promise.all([page.waitForEvent('download'),action('save-project')]);await saved.saveAs('.work/workflow-corrected-project.zip');
 const fresh=await context.newPage();fresh.setDefaultTimeout(15000);fresh.on('pageerror',e=>errors.push(e.message));await fresh.goto(base+'#studio');const f=fresh.frameLocator('#cad');await f.locator('#status').waitFor({state:'hidden',timeout:90000});const [chooser]=await Promise.all([fresh.waitForEvent('filechooser'),(async()=>{await f.locator('#project-menu').click();await f.locator('#open-project').click();})()]);await chooser.setFiles('.work/workflow-corrected-project.zip');await f.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();assert.deepEqual(await f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]))),before.geometry);assert.equal(await f.locator('body').evaluate(()=>AdigunElectricalProject.getDesign().graph.wires[0].contact),'NC');await f.locator('#project-menu').click();await f.locator('#workflow-menu').click();await f.locator('#workflow-run').click();await f.locator('#workflow-panel[aria-busy="false"]').waitFor();await f.locator('#workflow-result').filter({hasText:'Scenario passed'}).waitFor();assert.equal(await f.locator('#workflow-undo').isDisabled(),true,'Editor-local undo is not fabricated after reopening');await fresh.close();
 execFileSync('python',['-c',`
import csv,json
from pathlib import Path
from engines.verification_artifacts import checked_receipt
no=checked_receipt(json.loads(Path('.work/workflow-no.json').read_text()))
nc=checked_receipt(json.loads(Path('.work/workflow-nc.json').read_text()))
assert not no['result']['passed'] and nc['result']['passed']
assert no['design_sha256'] != nc['design_sha256']
assert len(no['result']['trace']) == len(nc['result']['trace']) == 121
for polarity in ('no','nc'):
    rows=list(csv.DictReader(Path('.work/workflow-'+polarity+'.csv').open()))
    at=next(r for r in rows if r['time_s']=='6')
    assert at['standby_running'] == ('1' if polarity=='nc' else '0')
assert len(list(csv.DictReader(Path('.work/workflow-parts.csv').open()))) == 4
`],{timeout:30000});
 await page.close();
};
