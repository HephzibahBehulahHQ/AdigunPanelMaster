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
await f.locator('#cabinet-face').selectOption('3');await click('quick-library');await click('starter-controller');await click('starter-close');
const initial=await state();assert.equal(initial.instances.length,7);
await click('project-menu');const [d]=await Promise.all([p.waitForEvent('download'),click('save-project')]);await d.saveAs('.work/door.zip');await p.close();
[p,f]=await open();await click('project-menu');const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('open-project')]);await chooser.setFiles('.work/door.zip');await f.locator('#cabinet-face').waitFor();assert.deepEqual((await state()).instances,initial.instances);console.log('PASS door ZIP');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
