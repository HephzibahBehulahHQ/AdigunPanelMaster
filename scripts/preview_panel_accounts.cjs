/* Noninteractive staging readiness check. Only guest status, never email or credentials. */
const {chromium}=require('playwright');
const origin='http://127.0.0.1:4877';
const account='https://fqcbfnktdvqojyezxeis.supabase.co/functions/v1/adigunpanelmaster-accounts-stage';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PANELMASTER_BROWSER_PATH?{executablePath:process.env.PANELMASTER_BROWSER_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto(origin+'/frontend/panel-account.css');
  const ready=await page.evaluate(async url=>{
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
      body:JSON.stringify({step:'guest',allowStart:false})});
    return response.ok&&(await response.json()).step==='guest';
  },account);
  if(!ready)throw Error();
  console.log('PASS PanelMaster browser preflight and staging guest status. No trial started.');
 }finally{await browser.close()}
})().catch(()=>{console.error('Check the static loopback server and Chromium installation.');process.exitCode=1});
