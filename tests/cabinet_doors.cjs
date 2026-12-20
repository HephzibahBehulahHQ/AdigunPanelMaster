const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
const ctx=await browser.newContext({viewport:{width:1440,height:960}});
async function open(){const p=await ctx.newPage();p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);await p.goto((process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:8765/frontend/')+'#studio',{waitUntil:'domcontentloaded'});const f=p.frameLocator('#cad');await require('./native_ready.cjs')(f);return [p,f]}
let [p,f]=await open();const click=id=>f.locator('#'+id).click(),state=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_layout_state','string',[],[])));
await click('start-new');await f.locator('.presets button').nth(2).click();for(const c of await f.locator('#cabinet-builder input[type=checkbox]').all())await c.check();await p.screenshot({path:'.work/chooser.png'});await f.locator('#cabinet-builder button[type=submit]').click();
await p.screenshot({path:'.work/newdoor.png'});
assert.equal(await f.locator('#cabinet-face option').count(),5);
const geometry=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])).trees);
const original=await state();
const camera=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_layout_point','string',['number','number','number'],[100,100,0])));
const origin=await camera();
await click('cabinet-panels');
assert(await f.locator('#native-icon-row').isHidden());
await click('cabinet-panels');
assert(await f.locator('#propertyPanel').isVisible());
for(const tool of ['rail','duct']){
 await click('cabinet-'+tool);
 assert.equal(await f.locator('#layout-operation').inputValue(),tool);
 await click('layout-close');
}
await click('cabinet-wire');
await f.locator('#connections-panel').waitFor();
await click('connections-close');
assert.deepEqual(await camera(),origin);
if(await f.locator('#propertyPanel').isHidden())await click('showProperties');
await f.locator('#cabinet-setting-1').fill('300');
await click('cabinet-apply');
assert.equal((await geometry())[0].width_mm,1160,'Cannot trim across the rail');
await f.locator('#cabinet-setting-1').fill('1300');
await f.locator('#cabinet-setting-3').fill('400');
await click('cabinet-apply');
assert.deepEqual((await geometry()).map(t=>t.width_mm),[1260,650,650,650,650]);
assert.deepEqual((await state()).instances,original.instances);
await click('quick-library');
const target=await f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_layout_point','string',['number','number','number'],[180,0,0])));
await f.locator('#starter-relay').dragTo(f.locator('#canvas'),{targetPosition:target});
const placed=await state();
assert.equal(placed.instances.length,7);
assert.equal(placed.instances.find(i=>i.uuid===placed.selected_uuid).parent_uuid,placed.instances.find(i=>i.catalog_id==='DinRiel').uuid);
await click('starter-close');
await f.locator('#cabinet-face').selectOption('3');await click('quick-library');await click('starter-controller');await click('starter-close');
const profile=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_door_profile','string',[],[])));
await f.locator('#property-x').fill('65');
await f.locator('#property-y').fill('42');
await click('propertyApply');
const front=await profile();
assert.equal(front.length,1);
assert.equal(front[0].mirrored,false);
assert.equal(front[0].points_mm.length,4);
assert(Math.abs(front[0].points_mm.reduce((sum,[x])=>sum+x,0)/4-65)<0.1);
await f.locator('#cabinet-face').selectOption('4');
const back=await profile();
assert.equal(back.length,1);
assert.equal(back[0].mirrored,true);
assert.deepEqual(back[0].points_mm,front[0].points_mm.map(([x,y])=>[-x,y]));
await click('door-outlines');
assert.equal(await f.locator('#door-outlines').getAttribute('aria-pressed'),'false');
await click('door-outlines');
await f.locator('#cabinet-face').selectOption('2');
assert((await profile())[0].points_mm.length>4,'Other door retains its selector opening');
const initial=await state();assert.equal(initial.instances.length,8);
await click('project-menu');const [d]=await Promise.all([p.waitForEvent('download'),click('save-project')]);await d.saveAs('.work/door.zip');await p.close();
[p,f]=await open();await click('project-menu');const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('open-project')]);await chooser.setFiles('.work/door.zip');await f.locator('#cabinet-face').waitFor();assert.deepEqual((await state()).instances,initial.instances);await f.locator('#cabinet-face').selectOption('4');assert.deepEqual(await profile(),back);assert.equal((await geometry())[0].width_mm,1260);assert.equal(await f.locator('#cabinet-setting-3').inputValue(),'400');console.log('PASS door ZIP');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
