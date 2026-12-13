/* Render the actual Python-compiled SVG, not an image substituted for a report. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1400,height:350}});
  const response=await page.goto('http://127.0.0.1:8765/.work/connection-report/connections-001.svg');
  assert.equal(response.status(),200);
  assert.equal(await page.locator('parsererror').count(),0,'SVG parses in a real browser');
  const wire=page.locator('g[data-wire-id="W_X04"]');
  assert.equal(await wire.locator('text[data-component="THR1"]').getAttribute('data-terminal'),'96');
  assert.equal(await wire.locator('text[data-component="PLC1"]').getAttribute('data-terminal'),'X04');
  assert.ok((await wire.textContent()).includes('NC'));
  const boxes=await wire.locator('text').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));
  assert.ok(boxes.every(r=>r.left>=0&&r.right<=1400&&r.top>=0&&r.bottom<=350),'Connection labels fit the sheet');
  assert.ok(boxes[0].right<boxes[1].left,'Source and destination labels remain separate');
  await page.screenshot({path:'.work/browser-connection-report.png'});
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
