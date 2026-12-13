/* Exercise real native CAD plus graph editing in WebKit; retain graphics diagnostics. */
const fs=require('node:fs'),assert=require('node:assert/strict');
const {webkit}=require('playwright');
const base=process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:8765/frontend/';
(async()=>{
 fs.mkdirSync('.work',{recursive:true});
 const browser=await webkit.launch({executablePath:process.env.PANELMASTER_WEBKIT_EXECUTABLE||undefined});
 const context=await browser.newContext({acceptDownloads:true});
 const errors=[],messages=[],receipt={source:process.env.SOURCE_SHA||'local candidate',engine:'webkit',scope:'Real topology edits, synchronized SVG/terminals, four languages/themes, native geometry and archive reopen',passed:false};
 context.on('page',page=>{
  page.on('console',message=>{if(['warning','error'].includes(message.type()))messages.push({type:message.type(),text:message.text(),location:message.location()});});
  page.on('crash',()=>errors.push('WebKit page crashed'));
 });
 try{
  await require('./topology_panel.cjs')({context,base,errors});
  assert.deepEqual(errors,[],'WebKit topology must not produce page or console errors');
  receipt.passed=true;
 }catch(error){
  receipt.failure=String(error.stack||error);
  for(const [index,page]of context.pages().entries())await page.screenshot({path:`.work/webkit-topology-failure-${index}.png`}).catch(()=>{});
  throw error;
 }finally{
  receipt.errors=errors;receipt.messages=messages;
  fs.writeFileSync('.work/webkit-topology-report.json',JSON.stringify(receipt,null,2)+'\n');
  await browser.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
