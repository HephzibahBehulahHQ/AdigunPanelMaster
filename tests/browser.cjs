/* Real browser interactions; no mocked account, CAD or simulation services. */
const { chromium }=require('playwright');
const watchdog=setTimeout(()=>{console.error('Browser acceptance exceeded 180 seconds');process.exit(1);},180000);
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:8765/frontend/';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PANELMASTER_BROWSER==='bundled'?undefined:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const context=await browser.newContext();
const page=await context.newPage();page.setDefaultTimeout(15000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
if(process.env.PANELMASTER_EXPECT_NATIVE==='1'){
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 page.on('response',response=>{if(response.status()>=400)errors.push(`HTTP ${response.status()}: ${response.url()}`);});
}

const report={scope:'Landing and Studio shell; CAD startup only when explicitly required',viewports:[],passed:false};
try{
for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){
 console.log('Checking interface viewport',viewport);
 await page.setViewportSize(viewport);await page.goto(base);
 await page.locator('#brands a').last().waitFor();
 assert.equal(await page.locator('#brands a').count(),5);
 assert.equal(await page.locator('#current').textContent(),'6.368 A');
 await page.locator('#power').fill('3000');assert.equal(await page.locator('#current').textContent(),'12.736 A');assert.equal(await page.locator('#breaker').textContent(),'16 A');
 for(const lang of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${lang}"]`).click();assert.equal(await page.locator('html').getAttribute('lang'),lang);assert.equal(await page.locator('#languages').isVisible(),false);}
 await page.locator('#theme').click();await page.locator('#themes [data-value="light"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 await page.locator('#theme').click();await page.locator('#themes [data-value="dark"]').click();
 await page.locator('a[href="#lesson"]').click();
 await page.locator('body.in-lesson').waitFor();
 const resultBounds=await page.locator('.results').boundingBox(),footerBounds=await page.locator('footer').boundingBox();
 assert.ok(resultBounds.y+resultBounds.height<=footerBounds.y,`Lesson result bottom ${resultBounds.y+resultBounds.height} must remain above footer ${footerBounds.y}`);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
 await page.screenshot({path:`.work/browser-lesson-${viewport.width}x${viewport.height}.png`});
 await page.locator('.product-bar a[href="#studio"]').click();await page.locator('#studio').waitFor();
 const rect=await page.locator('.workspace').boundingBox();assert.ok(rect.height>30,'Workspace has usable height');
 for(const id of ['account','trial','bot']){
   await page.locator(`#${id}`).click();assert.equal(await page.locator(`#${id}-menu`).isVisible(),true);
   const after=await page.locator('.workspace').boundingBox();assert.deepEqual(after,rect,'Dropdown must not shift canvas');
   const panel=await page.locator(`#${id}-menu`).boundingBox();assert.ok(panel.x>=0&&panel.x+panel.width<=viewport.width+1,'Dropdown fits viewport');
   await page.keyboard.press('Escape');assert.equal(await page.locator(`#${id}-menu`).isVisible(),false);
 }
 await page.locator('#account').click();await page.locator('#trial').click();assert.equal(await page.locator('#account-menu').isVisible(),false);
 await page.mouse.move(1,viewport.height-2);await page.waitForTimeout(300);assert.equal(await page.locator('#trial-menu').isVisible(),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true,'Studio document cannot scroll');
 await page.locator('#contacts summary').click();const footer=await page.locator('footer').boundingBox();const work=await page.locator('.workspace').boundingBox();assert.ok(work.y+work.height<=footer.y+1,'Footer does not overlap workspace');await page.locator('#contacts summary').click();
 await page.screenshot({path:`.work/browser-studio-${viewport.width}x${viewport.height}.png`});
 report.viewports.push({...viewport,passed:true});
}
if(process.env.PANELMASTER_EXPECT_NATIVE==='1'){
 console.log('Checking actual native browser runtime and example');
 await page.setViewportSize({width:1280,height:800});await page.goto(base+'#studio');
 const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});await frame.locator('canvas').click({position:{x:25,y:10}});await page.waitForTimeout(500);await page.screenshot({path:'.work/browser-native.png'});report.native_runtime_initialized=true;
 await frame.locator('#example').click();
 const native=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.equal(native.units,'mm');assert.equal(native.library_loaded,true,'Real native component library loaded');assert.ok(native.trees.length>0);assert.ok(native.trees.some(t=>t.width_mm===450&&t.height_mm===550),'Real template mounting panel dimensions');
 const [download]=await Promise.all([page.waitForEvent('download'),frame.locator('#snapshot').click()]);
 const saved=await download.path();assert.deepEqual(JSON.parse(fs.readFileSync(saved,'utf8')),native);
 await page.locator('.studio-status a[href="#home"]').click();
 await page.locator('#home').waitFor();await page.locator('.product-bar a[href="#studio"]').click();await page.locator('#studio').waitFor();
 const retained=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.deepEqual(retained,native,'Landing/Studio navigation must preserve mounted native work');
 report.native_example_geometry=native.trees.map(t=>({width_mm:t.width_mm,height_mm:t.height_mm,surfaces:t.surfaces.length}));
 await page.screenshot({path:'.work/browser-native.png'});
}
assert.deepEqual(errors,[]);report.passed=true;
}finally{fs.mkdirSync('.work',{recursive:true});if(!report.passed){try{await page.screenshot({path:'.work/browser-failure.png',timeout:5000});}catch{}}fs.writeFileSync('.work/browser-report.json',JSON.stringify(report,null,2));await browser.close();clearTimeout(watchdog);}
})().catch(e=>{console.error(e);process.exit(1);});
