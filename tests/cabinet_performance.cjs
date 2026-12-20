const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
const ctx=await browser.newContext({viewport:{width:1672,height:1040}});await ctx.addInitScript(()=>localStorage.setItem('panelmaster.theme','light'));

async function open(){const p=await ctx.newPage();p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);await p.goto((process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:4531/')+'#studio',{waitUntil:'domcontentloaded'});const f=p.frameLocator('#cad');await require('../tests/native_ready.cjs')(f);return [p,f]}
let [p,f]=await open();const click=id=>f.locator('#'+id).click(),state=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_layout_state','string',[],[])));
await click('start-new');await f.locator('.presets button').nth(1).click();for(const c of await f.locator('#cabinet-builder input[type=checkbox]').all())await c.check();await f.locator('#cabinet-rows').selectOption('3');const profile=await f.locator('body').evaluate(async()=>{
 const n=performance.now(),form=document.getElementById('cabinet-builder');
 form.requestSubmit();
 const build=performance.now()-n;
 const frame=()=>new Promise(requestAnimationFrame);
 await frame();await frame();
 const times=[];
 let last=await frame();
 for(let i=0;i<36;i++){const now=await frame();times.push(now-last);last=now}
 times.sort((a,b)=>a-b);
 return {build,median:times[18],p95:times[34],frames:36,render:document.querySelector('#canvas').width};
});
const count=(await state()).instances.length;
assert.equal(count,44);
console.log({idleBrowserFrameIntervalsMs:profile,count});
fs.writeFileSync('.work/cabinet-performance.json',JSON.stringify({idleBrowserFrameIntervalsMs:profile,count}));
await click('quick-library');
await p.screenshot({path:'.work/cabinet-performance.png'});
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
