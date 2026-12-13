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
// Delay the real manifest response; never substitute engine data.
await page.route('**/native/build.json',async route=>{await new Promise(resolve=>setTimeout(resolve,600));await route.continue();});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
if(process.env.PANELMASTER_EXPECT_NATIVE==='1'){
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 page.on('response',response=>{if(response.status()>=400)errors.push(`HTTP ${response.status()}: ${response.url()}`);});
}

const report={scope:'Landing and Studio shell; CAD startup only when explicitly required',viewports:[],passed:false};
try{
for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640},{width:1440,height:900},{width:320,height:568},{width:568,height:320},{width:844,height:390}]){
 console.log('Checking interface viewport',viewport);
 await page.setViewportSize(viewport);await page.goto(base);
 await page.locator('#brands a').last().waitFor();
 assert.equal(await page.locator('#brands a').count(),5);
 await page.evaluate(()=>document.fonts.ready);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1),true,'Landing fits the viewport');
 assert.equal(await page.locator('.native-capture img').evaluate(image=>image.complete&&image.naturalWidth>0),true,'Genuine native capture is available');
 await page.locator('a[href="#lesson"]').click();
 assert.equal(await page.locator('#current').textContent(),'6.368 A');
 await page.locator('#power').fill('3000');assert.equal(await page.locator('#current').textContent(),'12.736 A');assert.equal(await page.locator('#breaker').textContent(),'16 A');
 for(const lang of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${lang}"]`).click();assert.equal(await page.locator('html').getAttribute('lang'),lang);assert.equal(await page.locator('#languages').isVisible(),false);}
 await page.locator('#theme').click();await page.locator('#themes [data-value="light"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 await page.locator('#theme').click();await page.locator('#themes [data-value="dark"]').click();
 await page.locator('body.in-lesson').waitFor();
 const resultBounds=await page.locator('.results').boundingBox(),footerBounds=await page.locator('footer').boundingBox();
 assert.ok(resultBounds.y+resultBounds.height<=footerBounds.y,`Lesson result bottom ${resultBounds.y+resultBounds.height} must remain above footer ${footerBounds.y}`);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
 await page.screenshot({path:`.work/browser-lesson-${viewport.width}x${viewport.height}.png`});
 await page.locator('.product-bar a[href="#studio"]').click();await page.locator('#studio').waitFor();
 const rect=await page.locator('.workspace').boundingBox();assert.ok(rect.height>30,'Workspace has usable height');
 for(const id of ['account','trial','bot']){
   await page.locator(`#${id}`).click();assert.equal(await page.locator(`#${id}-menu`).isVisible(),true);
   if(id==='account')await page.waitForFunction(()=>!document.querySelector('#cad-status').textContent.includes('Checking'));
   const after=await page.locator('.workspace').boundingBox();assert.deepEqual(after,rect,'Dropdown must not shift canvas');
   const panel=await page.locator(`#${id}-menu`).boundingBox();assert.ok(panel.x>=0&&panel.x+panel.width<=viewport.width+1&&panel.y>=0&&panel.y+panel.height<=viewport.height+1,'Dropdown fits viewport in both axes');
   await page.keyboard.press('Escape');assert.equal(await page.locator(`#${id}-menu`).isVisible(),false);
 }
 await page.locator('#account').click();await page.locator('#trial').click();assert.equal(await page.locator('#account-menu').isVisible(),false);
 await page.mouse.move(1,viewport.height-2);await page.waitForTimeout(300);assert.equal(await page.locator('#trial-menu').isVisible(),false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true,'Studio document cannot scroll');
 await page.locator('#contacts summary').click();const footer=await page.locator('footer').boundingBox();const work=await page.locator('.workspace').boundingBox();assert.ok(work.y+work.height<=footer.y+1,'Footer does not overlap workspace');
 const lastLink=page.locator('#footer-links a').last();await lastLink.scrollIntoViewIfNeeded();
 assert.equal(await lastLink.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')===e;}),true,'Final footer link remains visibly reachable');
 await page.locator('#contacts summary').click();
 await page.screenshot({path:`.work/browser-studio-${viewport.width}x${viewport.height}.png`});
 report.viewports.push({...viewport,passed:true});
}
if(process.env.PANELMASTER_EXPECT_NATIVE==='1'){
 console.log('Checking actual native browser runtime and example');
 await page.setViewportSize({width:1280,height:800});await page.goto(base+'#studio');
 const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});assert.equal(await frame.locator('body').evaluate(()=>typeof Module._pm_view_resize),'function','The compiled owned native resize bridge is required');assert.equal(await frame.locator('body').evaluate(()=>typeof Module._pm_view_invalidate),'function','Original cached native viewport textures must be invalidated after host actions');await frame.locator('canvas').click({position:{x:25,y:10}});await page.waitForTimeout(500);await page.screenshot({path:'.work/browser-native.png'});report.native_runtime_initialized=true;
 async function nativeAction(target,id){
  const before=await target.locator('canvas').boundingBox();
  await target.locator('#project-menu').click();await target.locator('#project-actions').waitFor();
  assert.deepEqual(await target.locator('canvas').boundingBox(),before,'Native project menu must not shift the canvas');
  await target.locator('#'+id).click();
 }
 await frame.locator('#project-menu').focus();await page.keyboard.press('ArrowDown');
 await frame.locator('#project-actions').waitFor();
 assert.equal(await frame.locator('#example').evaluate(e=>e===document.activeElement),true);
 await page.keyboard.press('Escape');assert.equal(await frame.locator('#project-actions').isVisible(),false);

 await nativeAction(frame,'example');
 const native=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.equal(native.units,'mm');assert.equal(native.library_loaded,true,'Real native component library loaded');assert.ok(native.trees.length>0);assert.ok(native.trees.some(t=>t.width_mm===450&&t.height_mm===550),'Real template mounting panel dimensions');
 const [download]=await Promise.all([page.waitForEvent('download'),nativeAction(frame,'snapshot')]);
 const saved=await download.path();assert.deepEqual(JSON.parse(fs.readFileSync(saved,'utf8')),native);
 await page.locator('.studio-status a[href="#home"]').click();
 await page.locator('#home').waitFor();await page.locator('.product-bar a[href="#studio"]').click();await page.locator('#studio').waitFor();
 const retained=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.deepEqual(retained,native,'Landing/Studio navigation must preserve mounted native work');
 report.native_example_geometry=native.trees.map(t=>({width_mm:t.width_mm,height_mm:t.height_mm,surfaces:t.surfaces.length}));
 const search=async(query,id)=>{await page.locator('#search').click();await page.locator('#native-search-query').fill(query);await page.locator(`[data-native-command="${id}"]`).click();};
 await search('breaker','add-breaker');
 await search('move','move-selected');
 for(const [id,value]of [['native-x','25'],['native-y','40'],['native-angle','90']])await frame.locator('#'+id).fill(value);
 await frame.locator('#native-transform-apply').click();
 const moved=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 const part=moved.trees.flatMap(t=>t.surfaces).find(s=>s.id==='Breaker2P');
 assert.ok(part);assert.ok(Math.abs(part.width_mm-35.4)<0.0001);assert.ok(Math.abs(part.height_mm-86.3)<0.0001);
 assert.equal(part.x_mm,25);assert.equal(part.y_mm,40);assert.equal(part.rotation_deg,90);
 await page.setViewportSize({width:320,height:568});
 await search('move','move-selected');
 await frame.locator('#native-x').fill('30');await frame.locator('#native-y').fill('45');await frame.locator('#native-transform-apply').click();
 const mobileMoved=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 const mobilePart=mobileMoved.trees.flatMap(t=>t.surfaces).find(s=>s.id==='Breaker2P');assert.equal(mobilePart.x_mm,30);assert.equal(mobilePart.y_mm,45);
 await page.waitForTimeout(600);await page.screenshot({path:'.work/browser-native-mobile.png'});
 await search('move','move-selected');await frame.locator('#native-x').fill('25');await frame.locator('#native-y').fill('40');await frame.locator('#native-transform-apply').click();
 for(const locale of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();await page.waitForFunction(lang=>document.querySelector('#cad').contentDocument.documentElement.lang===lang,locale);assert.deepEqual(await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]))),moved,'Language preserves the original native model');}
 await page.locator('#theme').click();await page.locator('#themes [data-value="light"]').click();await page.waitForFunction(()=>document.querySelector('#cad').contentDocument.documentElement.dataset.theme==='light');
 assert.deepEqual(await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]))),moved,'Theme preserves the original native model');
 await page.locator('#theme').click();await page.locator('#themes [data-value="dark"]').click();

 const nativeViews=[];
 for(const viewport of [{width:320,height:568},{width:568,height:320},{width:844,height:390},{width:390,height:844},{width:1440,height:900}]){
  await page.setViewportSize(viewport);await page.waitForTimeout(700);
  const view=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_view_snapshot','string',[],[])));
  const canvas=await frame.locator('canvas').evaluate(c=>({width:c.width,height:c.height,cssWidth:c.clientWidth,cssHeight:c.clientHeight}));
  assert.ok(Math.abs(view.layout_width-canvas.cssWidth)<=1,'Original native layout follows the real canvas width');
  assert.ok(view.x>=0&&view.y>=0&&view.x+view.width<=canvas.cssWidth+2&&view.y+view.height<=canvas.cssHeight+2,'Original native drawing viewport is on screen');
  assert.ok(view.selected_screen_x>=0&&view.selected_screen_x<view.width&&view.selected_screen_y>=0&&view.selected_screen_y<view.height,'Original renderer projects the selected real component inside its viewport');
  const capture=await frame.locator('canvas').screenshot();
  const signal=await page.evaluate(async({png,view})=>{const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();const probe=document.createElement('canvas');probe.width=image.width;probe.height=image.height;const ctx=probe.getContext('2d');ctx.drawImage(image,0,0);const cx=view.x+view.selected_screen_x,cy=view.y+view.selected_screen_y,x=Math.max(0,Math.floor(cx-24)),y=Math.max(0,Math.floor(cy-24)),w=Math.min(48,probe.width-x),h=Math.min(48,probe.height-y);if(w<=0||h<=0)return 0;const data=ctx.getImageData(x,y,w,h).data;let count=0;for(let i=0;i<data.length;i+=4)if(data[i]>170&&data[i+1]>170&&data[i+2]>170&&Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2])<40)count++;return count;},{png:capture.toString('base64'),view});
  assert.ok(signal>5,'Actual rendered native component pixels are visible after paint');
  await page.screenshot({path:`.work/browser-native-view-${viewport.width}x${viewport.height}.png`});nativeViews.push({...viewport,native:view,canvas,renderedComponentPixels:signal});
  assert.deepEqual(await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]))),moved,'Responsive view never changes native geometry/anchors');
 }
 report.native_responsive_views=nativeViews;
 await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(700);

 const [projectDownload]=await Promise.all([page.waitForEvent('download'),nativeAction(frame,'save-project')]);
 await projectDownload.saveAs('.work/native-roundtrip.zip');
 const archive=require('../frontend/bridge/package.js');
 const files=archive.unpack(new Uint8Array(fs.readFileSync('.work/native-roundtrip.zip')));
 archive.validate(files);
 const restoredPage=await context.newPage();restoredPage.setDefaultTimeout(15000);
 restoredPage.on('pageerror',e=>errors.push(e.message));
 restoredPage.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 restoredPage.on('response',response=>{if(response.status()>=400)errors.push(`HTTP ${response.status()}: ${response.url()}`);});
 await restoredPage.goto(base+'#studio');
 const restoredFrame=restoredPage.frameLocator('#cad');await restoredFrame.locator('#status').waitFor({state:'hidden',timeout:90000});
 const [chooser]=await Promise.all([restoredPage.waitForEvent('filechooser'),nativeAction(restoredFrame,'open-project')]);
 await chooser.setFiles('.work/native-roundtrip.zip');
 await restoredFrame.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();
 const reopened=await restoredFrame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.deepEqual(reopened,moved,'Original native files must restore all captured geometry and anchors');
 await restoredPage.screenshot({path:'.work/browser-native-reopened.png'});
 await restoredPage.close();
 report.native_project_roundtrip={passed:true,files:[...files.keys()],part:{id:part.id,x_mm:part.x_mm,y_mm:part.y_mm,rotation_deg:part.rotation_deg}};

 await page.screenshot({path:'.work/browser-native.png'});
}
assert.deepEqual(errors,[]);report.passed=true;
}finally{fs.mkdirSync('.work',{recursive:true});if(!report.passed){try{await page.screenshot({path:'.work/browser-failure.png',timeout:5000});}catch{}}fs.writeFileSync('.work/browser-report.json',JSON.stringify(report,null,2));await browser.close();clearTimeout(watchdog);}
})().catch(e=>{console.error(e);process.exit(1);});
