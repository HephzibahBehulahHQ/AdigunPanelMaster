/* Run against the packaged site with desktop Chromium in an isolated profile. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const nativeReady=require('./native_ready.cjs');
(async()=>{
 const base=new URL('/',process.env.PANELMASTER_BASE_URL || 'http://127.0.0.1:4538/').href;
 const ctx=await chromium.launchPersistentContext('',{
  executablePath:process.env.CHROMIUM || '/usr/bin/chromium',viewport:null,headless:false,
  args:['--ozone-platform=headless','--no-sandbox','--enable-unsafe-swiftshader','--window-size=1440,960']
 });
 try{
  const page=await ctx.newPage();
  await page.goto(base);
  const cdp=await ctx.newCDPSession(page);
  const info=await cdp.send('Page.getAppManifest');
  assert.deepEqual(info.errors,[]);
  assert.equal(info.manifest.startUrl,base+'#studio');
  await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:120000});
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors,[]);
  const control=await ctx.browser().newBrowserCDPSession();
  await control.send('PWA.install',{manifestId:base,installUrlOrBundleUrl:base});
  await control.send('PWA.changeAppUserSettings',{manifestId:base,displayMode:'standalone'});

  for(const offline of [false,true]){
   await ctx.setOffline(offline);
   const opened=ctx.waitForEvent('page');
   await control.send('PWA.launch',{manifestId:base});
   const app=await opened;
   const frame=app.frameLocator('#cad');
   await nativeReady(frame);
   assert.equal(app.url(),base+'#studio');
   assert(await app.evaluate(()=>matchMedia('(display-mode: standalone)').matches));
   await app.locator('#search').click();
   const field=app.locator('#native-search-query');
   assert.equal(await field.inputValue(),'');
   await field.fill('Temporary project search');
   assert.equal(await app.evaluate(()=>localStorage.getItem('panelmaster.search')),null);
   await field.press('Escape');
   await frame.locator('#start-new').click();
   await frame.locator('.presets button').nth(1).click();
   await frame.locator('#cabinet-builder button[type=submit]').click();
   assert.equal(await frame.locator('#cabinet-face option').count(),3);
   await app.close();
  }
  console.log('PASS install, launch, close, offline relaunch, private search, real cabinet');
 }finally{await ctx.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
