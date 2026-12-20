const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
const ctx=await browser.newContext({viewport:{width:1672,height:1040}});await ctx.addInitScript(()=>localStorage.setItem('panelmaster.theme','light'));

async function open(){const p=await ctx.newPage();p.on('pageerror',e=>console.log(e.message));p.setDefaultTimeout(12000);await p.goto((process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:4531/')+'#studio',{waitUntil:'domcontentloaded'});const f=p.frameLocator('#cad');await require('../tests/native_ready.cjs')(f);return [p,f]}
let [p,f]=await open();const click=id=>f.locator('#'+id).click(),state=()=>f.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_layout_state','string',[],[])));
await click('start-new');await f.locator('.presets button').nth(1).click();for(const c of await f.locator('#cabinet-builder fieldset > label > input[type=checkbox]').all())await c.check();await f.locator('#door-kit').selectOption('1');await f.locator('#cabinet-rows').selectOption('3');const profile=await f.locator('body').evaluate(async()=>{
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
const body=f.locator('body');
async function snapshot(){
 return body.evaluate(()=>{
  const read=(name,...a)=>JSON.parse(Module.ccall(name,'string',a.map(()=>'number'),a));
  const parts=read('pm_snapshot').trees[0].surfaces;
  const item=parts.find(v=>v.id==='Relay'&&v.x_mm>260&&Math.abs(v.y_mm)<1);
  const instance=read('pm_layout_state').instances.find(i=>i.name===item.name);
  return {item,instance,from:read('pm_layout_point',item.x_mm,item.y_mm,0),to:read('pm_layout_point',315,0,0)};
 });
}
const start=await snapshot(),box=await f.locator('#canvas').boundingBox();
await p.mouse.move(box.x+start.from.x,box.y+start.from.y);
await p.mouse.down();
const begin=Date.now();
await p.mouse.move(box.x+start.to.x,box.y+start.to.y,{steps:8});
assert.equal(await f.locator("#moving-device path").count(),1);
await p.mouse.up();
const elapsed=Date.now()-begin;
assert.equal(await f.locator('#moving-device').count(),0);
fs.writeFileSync('.work/cabinet-drag.json',JSON.stringify({count,steps:8,elapsed,travel_mm:40}));
const after=await snapshot();
console.log({elapsed,x:after.item.x_mm,y:after.item.y_mm});
assert.equal(after.item.x_mm,315);
assert.equal(after.item.y_mm,0);
assert.deepEqual(after.instance,start.instance);
await click('cad-undo');
assert.deepEqual(await snapshot(),start);
await click('cad-redo');
assert.deepEqual(await snapshot(),after);
console.log('PASS 44 items, drag 40 mm, native rail and device UUID, undo and redo');
await click('quick-library');
await p.screenshot({path:'.work/cabinet-performance.png'});
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
