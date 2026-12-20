/* Exercise the native editor with the packaged HTML, real files and real inputs. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const ctx=await browser.newContext({viewport:{width:1600,height:980}});
  const errors=[];
  async function open(){
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto((process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:8766/')+'#studio',{waitUntil:'domcontentloaded'});
   const f=p.frameLocator('#cad');await require('./native_ready.cjs')(f);return [p,f];
  }
  let [p,f]=await open();
  const click=s=>f.locator(s).first().click();
  async function verify(){
   assert.equal(await f.locator('#dc-missing').innerText(),'');
   assert.equal(await f.locator('[data-wire]').count(),12);
   await click('#dc-run');
   const power=async n=>assert.match(await f.locator('#dc-status').innerText(),new RegExp('Powered '+n+'$'));
   await power(1);await click('[data-control=start]');await power(3);
   await click('[data-control=stop]');await power(1);
   await click('[data-control=start]');await click('[data-control=breaker]');await power(1);
   await click('#dc-run');
  }
  await click('#start-wired');await f.locator('#dc-cabinet-types').waitFor();assert.equal(await f.locator('#dc-cabinet-types button').count(),10);await click('#dc-kit');
  await verify();
  for(const pressed of ['false','true']){
   await click('#dc-angle');
   assert.equal(await f.locator('#dc-angle').getAttribute('aria-pressed'),pressed);
   assert.equal(await f.locator('[data-wire]').count(),12);
  }
  const view=f.locator('#dc-svg');
  const box=await view.boundingBox();
  await f.locator('#dc-add-selector').dragTo(view,{targetPosition:{x:Math.floor(box.width*.29),y:Math.floor(box.height*.28)}});
  await f.locator('#dc-inspect strong').filter({hasText:'Selector'}).waitFor();

  const pin=f.locator('[data-pin$=":13"]').last();
  await pin.click();await f.locator('[data-pin$=":14"]').last().click();
  assert.equal(await f.locator('[data-wire]').count(),13);
  const target=f.locator('#dc-inspect select').last();
  await target.selectOption({index:0});
  assert.equal(await f.locator('[data-wire]').count(),13);
  await click('#dc-undo');
  await click('#dc-undo');await click('#dc-redo');await click('#dc-undo');
  if(process.env.CIRCUIT_SCREENSHOT)await p.screenshot({path:process.env.CIRCUIT_SCREENSHOT});
  assert.equal(await f.locator('#dc-wago option').count(),766);
  await f.locator('#dc-filter').fill('2000-1209');
  await click('#dc-evidence summary');
  assert.match(await f.locator('#dc-evidence').innerText(),/4055143913133/);
  await click('#dc-add-wago');
  await f.locator('#dc-inspect p').filter({hasText:'2000-1209'}).waitFor({timeout:4000});
  assert.match(await f.locator('#dc-inspect [data-comparison=different]').innerText(),/39\.5[\s\S]*32\.9/);
  assert.equal(await f.locator('#dc-terminals button').count(),2);
  await click('[data-terminal="1"]');
  const chooseDevice=async text=>{
   const option=f.locator('#dc-device option').filter({hasText:text}).first();
   await f.locator('#dc-device').selectOption(await option.getAttribute('value'));
  };
  await chooseDevice('DC supply');
  await click('[data-terminal="+"]');
  assert.equal(await f.locator('[data-wire]').count(),13);
  const [dl]=await Promise.all([p.waitForEvent('download'),click('#dc-save')]);
  await dl.saveAs('.work/dc.zip');
  await p.close();[p,f]=await open();
  const [ch]=await Promise.all([p.waitForEvent('filechooser'),click('#start-open')]);
  await ch.setFiles('.work/dc.zip');
  await f.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();
  await click('#quick-library');await f.locator('#dc-studio').waitFor();
  assert.equal(await f.locator('[data-wire]').count(),13);
  await click('#dc-run');
  await chooseDevice('2000-1209');
  assert.match(await f.locator('[data-terminal="2"]').innerText(),/24 V/);
  assert.match(await f.locator('[data-terminal="1"]').innerText(),/mm²/);
  await click('[data-terminal="2"]');
  await click('[data-pin$=":0"]');
  assert.match(await f.locator('#dc-probe').innerText(),/24 V$/);
  await click('#dc-run');
  await click('#dc-right details:last-child summary');
  await f.locator('#dc-wires button').last().click();
  await f.locator('#dc-inspect button').filter({hasText:'Delete'}).click();
  await verify();
  await f.locator('#ac-mode').selectOption('ac');
  await click('#dc-run');
  await click('[data-control=start]');
  assert.match(await f.locator('#dc-status').innerText(),/230 V AC .*Powered 3$/);
  await click('#dc-run');
  await f.locator('#ac-mode').selectOption('three');
  await f.locator('#ac-hz').fill('60');await f.locator('#ac-hz').blur();
  await click('#dc-run');
  await click('[data-pin$=":L2"]');await click('[data-pin$=":L3"]');
  assert.match(await f.locator('#dc-probe').innerText(),/400 V$/);
  await click('[data-control=start]');
  assert.match(await f.locator('#dc-status').innerText(),/400 V AC .*Powered 3$/);
  await click('#dc-run');
  await click('[data-pin$=":X1"]');await click('[data-pin$=":X1"]');
  await f.locator('#load-reference').fill('Test lamp A');
  await f.locator('#ac-r').fill('11000');await click('#ac-apply');
  const [acFile]=await Promise.all([p.waitForEvent('download'),click('#dc-save')]);
  await acFile.saveAs('.work/control-ac.zip');
  await p.close();[p,f]=await open();
  const [acPicker]=await Promise.all([p.waitForEvent('filechooser'),click('#start-open')]);
  await acPicker.setFiles('.work/control-ac.zip');
  await f.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();
  await click('#quick-library');await f.locator('#dc-studio').waitFor();
  assert.equal(await f.locator('#ac-mode').inputValue(),'three');
  assert.equal(await f.locator('#ac-hz').inputValue(),'60');
  await click('#dc-run');await click('[data-control=start]');
  assert.match(await f.locator('#dc-status').innerText(),/400 V AC .*Powered 3$/);
  if(process.env.CIRCUIT_SCREENSHOT)await p.screenshot({path:process.env.CIRCUIT_SCREENSHOT+'.ac.png'});
  await click('#dc-run');
  await click('[data-pin$=":X1"]');
  assert.equal(await f.locator('#ac-r').inputValue(),'11000');
  assert.equal(await f.locator('#load-reference').inputValue(),'Test lamp A');
  for(const [width,height] of [[667,375],[390,844],[1366,768]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(300);
   const area=await f.locator('#dc-svg').boundingBox();
   assert(area&&area.height>80&&area.width>100,'Control drawing must remain visible');
   await f.locator('#dc-run').click({trial:true,timeout:5000});
  }
  await p.close();[p,f]=await open();
  await click('#start-wired');await f.locator('#ac-mode').selectOption('three');
  await click('#dc-kit');
  assert.equal(await f.locator('#dc-missing').innerText(),'');
  assert.equal(await f.locator('[data-wire]').count(),33);
  await click('#dc-run');
  for(const [key,n] of [['start',9],['single',8],['stop',1]]){
   await click('[data-control='+key+']');
   assert.match(await f.locator('#dc-status').innerText(),new RegExp('Powered '+n+'$'));
   if(key==='start'){
    await click('#drive-panel summary');
    assert.match(await f.locator('#drive-results').innerText(),/32.831 A/);
    await click('#drive-10');
    assert.match(await f.locator('#drive-results').innerText(),/1476.232 rpm/);
    assert.match(await f.locator('#ac-lines').innerText(),/L3 3924.513 mA/);
    await click('[data-pin$=":L2"]');await click('[data-pin$=":L3"]');
    assert.match(await f.locator('#drive-fault').innerText(),/4472.136 A RMS/);
    if(process.env.CIRCUIT_SCREENSHOT)await p.screenshot({path:process.env.CIRCUIT_SCREENSHOT+'.three.png'});
   }
  }
  assert.match(await f.locator('#ac-summary').innerText(),/^0 W/);
  await click('[data-control=single]');await click('[data-control=start]');
  await click('#drive-lock');await click('#drive-100');
  assert.match(await f.locator('#drive-results').innerText(),/Tripped/);
  assert.match(await f.locator('#dc-status').innerText(),/Powered 1$/);
  await click('[data-control=start]');
  assert.match(await f.locator('#dc-status').innerText(),/Powered 1$/);
  await click('#drive-lock');
  await click('#drive-100');await click('#drive-100');
  await click('#drive-reset');
  assert.match(await f.locator('#dc-status').innerText(),/Powered 1$/);
  await click('[data-control=start]');
  assert.match(await f.locator('#dc-status').innerText(),/Powered 9$/);
  assert.deepEqual(errors,[]);
  console.log('PASS cabinet, native placement, terminal picks, 12 DC and 33 AC routes, relay logic, phase currents and ZIP roundtrip');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
