/* Private verification only. Uses a fresh headed browser, with this checkout's app
   files and only the PanelMaster staging service. No credential capture or logging. */
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const origin='https://adigunpanelmaster.hephzibahbehulah.com';
const account='https://fqcbfnktdvqojyezxeis.supabase.co/functions/v1/adigunpanelmaster-accounts-stage';
(async()=>{
 const check=process.argv.includes('--check');
 const browser=await chromium.launch({headless:check,...(process.env.PANELMASTER_BROWSER_PATH?{executablePath:process.env.PANELMASTER_BROWSER_PATH}:{})});
 const context=await browser.newContext({viewport:null,serviceWorkers:'block'});
 const markup=(await fs.readFile(path.join(root,'index.html'),'utf8')).replace('</body>',
   '<link rel="stylesheet" href="/frontend/panel-account.css"><script type="module" src="/frontend/panel-account.mjs"></script></body>');
 const client=(await fs.readFile(path.join(root,'frontend/panel-account-client.mjs'),'utf8')).replace('adigunpanelmaster-accounts\'','adigunpanelmaster-accounts-stage\'');
 await context.route(origin+'/**',async route=>{
   const url=new URL(route.request().url());
   const pathname=url.pathname;
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:markup});
   if(pathname==='/frontend/panel-account-client.mjs')return route.fulfill({contentType:'text/javascript',body:client});
   const file=pathname.endsWith('/frame.js')?'frontend/bridge/frame.js':pathname.slice(1);
   if(!/^(?:native\/|assets\/|bridge\/|frontend\/panel-[a-z-]+\.(?:mjs|css)$|[a-z0-9.-]+$)/.test(file)||file.includes('..'))return route.abort();
   return route.fulfill({path:path.join(root,file)});
 });
 if(check)await context.route(account,async route=>{
   // Status only. Do not start a trial, enter credentials or request an email.
   await route.continue({postData:JSON.stringify({step:'guest',allowStart:false})});
 });
 const page=await context.newPage();
 await page.goto(origin+'/#studio',{waitUntil:'domcontentloaded'});
 if(check){
   try{
     await page.locator('#pm-account[open] [type=email]').waitFor({timeout:30000});
     if(!await page.locator('#pm-account output').innerText().then(s=>s.includes('Guest time ended')))throw Error('unexpected status');
     console.log('PASS private preview delivered account form and read staging guest status');
   }finally{await browser.close()}
   return;
 }
 console.log('Private rehearsal using '+account+'. Close the browser when finished.');
})().catch(()=>{console.error('PanelMaster rehearsal failed to start. Check the headed Chromium installation.');process.exitCode=1});
