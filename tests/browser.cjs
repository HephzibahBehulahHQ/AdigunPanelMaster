/* Real browser interactions; no mocked account, CAD or simulation services. */
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),manifest=require('./native_suite_manifest.cjs');
const acceptanceLabel=process.env.PANELMASTER_ACCEPTANCE_LABEL||'source';if(!/^[a-z][a-z0-9-]{0,31}$/.test(acceptanceLabel))throw Error('Invalid acceptance label');
const runID=require('node:crypto').randomUUID();
const sourceCommit=process.env.SOURCE_SHA||process.env.GITHUB_SHA||require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const progress=[];function stage(name){const row={name,time:new Date().toISOString()};progress.push(row);console.log('Acceptance stage',name);fs.mkdirSync('.work',{recursive:true});fs.writeFileSync('.work/browser-progress.json',JSON.stringify(progress,null,2));fs.writeFileSync(`.work/browser-${acceptanceLabel}-progress.json`,JSON.stringify({run_id:runID,stages:progress},null,2));}
const base=process.env.PANELMASTER_BASE_URL||'http://127.0.0.1:8765/frontend/';
const coreStarted=Date.now(),phaseReceipts=[];let currentPhase=null,watchdog;
const requiredPhases=process.env.PANELMASTER_EXPECT_NATIVE==='1'?[...manifest.core_phases]:['shell_native'];
function timeout(kind){if(currentPhase){currentPhase.elapsed_ms=Date.now()-currentPhase.started_ms;currentPhase.failure=kind;currentPhase.passed=false;}const failure={kind:'panelmaster-browser-core-timeout',failure:kind,scope:'Bounded sequential core phases on the same native fixture',run_id:runID,source_commit:sourceCommit,acceptance_label:acceptanceLabel,base_url:base,native_expected:process.env.PANELMASTER_EXPECT_NATIVE==='1',required_native_suites:Object.keys(manifest.groups),required_core_phases:requiredPhases,core_phases:phaseReceipts,core_budget_seconds:manifest.core_budget_seconds,core_phase_budget_seconds:manifest.core_phase_budget_seconds,elapsed_ms:Date.now()-coreStarted,core_passed:false,passed:false,stages:progress};fs.mkdirSync('.work',{recursive:true});for(const file of [`.work/browser-${acceptanceLabel}-timeout.json`,`.work/browser-${acceptanceLabel}-core-report.json`,'.work/browser-report.json'])fs.writeFileSync(file,JSON.stringify(failure,null,2));console.error('Browser core phase budget exceeded',kind,currentPhase?.name,progress.at(-1));process.exit(1);}
const totalWatchdog=setTimeout(()=>timeout('total900s'),manifest.core_budget_seconds*1000);
function enterPhase(name){assert.equal(currentPhase,null,'Previous phase must complete');assert.equal(name,requiredPhases[phaseReceipts.length],'Core phases cannot skip or reorder');currentPhase={name,entered:true,completed:false,passed:false,run_id:runID,source_commit:sourceCommit,acceptance_label:acceptanceLabel,base_url:base,budget_seconds:manifest.core_phase_budget_seconds,started_ms:Date.now(),entered_at:new Date().toISOString()};phaseReceipts.push(currentPhase);watchdog=setTimeout(()=>timeout('phase300s'),manifest.core_phase_budget_seconds*1000);stage('phase entered '+name);}
function completePhase(name){assert.equal(currentPhase?.name,name);const elapsed=Date.now()-currentPhase.started_ms;assert(elapsed<=manifest.core_phase_budget_seconds*1000,'Phase exceeded300s');currentPhase.elapsed_ms=elapsed;currentPhase.completed=true;currentPhase.passed=true;currentPhase.completed_at=new Date().toISOString();clearTimeout(watchdog);currentPhase=null;stage('phase completed '+name);}
enterPhase('shell_native');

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

const report={scope:'Core landing/Studio/native lifecycle acceptance; independent native suites must also pass',viewports:[],passed:false,core_passed:false,run_id:runID,acceptance_label:acceptanceLabel,base_url:base,native_expected:process.env.PANELMASTER_EXPECT_NATIVE==='1',required_native_suites:Object.keys(manifest.groups),source_commit:sourceCommit,required_core_phases:requiredPhases,core_phases:phaseReceipts,core_budget_seconds:manifest.core_budget_seconds,core_phase_budget_seconds:manifest.core_phase_budget_seconds,started_at:new Date().toISOString()};
try{
for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){
 console.log('Checking interface viewport',viewport);
 await page.setViewportSize(viewport);await page.goto(base);
 await page.locator('#brands a').last().waitFor();
 assert.equal(await page.locator('#brands a').count(),5);
 await page.locator('a[href="#lesson"]').click();
 await page.locator('body.in-lesson').waitFor();
 assert.equal(await page.locator('#current').textContent(),'6.368 A');
 await page.locator('#power').fill('3000');assert.equal(await page.locator('#current').textContent(),'12.736 A');assert.equal(await page.locator('#breaker').textContent(),'16 A');
 for(const lang of ['de','yo','pcm','en']){await page.locator('#language').click();await page.locator(`#languages [data-value="${lang}"]`).click();assert.equal(await page.locator('html').getAttribute('lang'),lang);assert.equal(await page.locator('#languages').isVisible(),false);}
 await page.locator('#theme').click();await page.locator('#themes [data-value="light"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 await page.locator('#theme').click();await page.locator('#themes [data-value="dark"]').click();
 const resultBounds=await page.locator('.results').boundingBox(),footerBounds=await page.locator('footer').boundingBox();
 assert.ok(resultBounds.y+resultBounds.height<=footerBounds.y,`Lesson result bottom ${resultBounds.y+resultBounds.height} must remain above footer ${footerBounds.y}`);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
 await page.screenshot({path:`.work/browser-lesson-${viewport.width}x${viewport.height}.png`});
 await page.locator('.product-bar a[href="#studio"]').click();await page.locator('#studio').waitFor();
 // Build metadata becomes ready before the actual C runtime initializes. Wait
 // for that runtime and its first paints before testing 180ms mouse-leave UI;
 // synchronous WASM startup must not be mistaken for a stuck dropdown.
 if(process.env.PANELMASTER_EXPECT_NATIVE==='1'){
  await require('./native_ready.cjs')(page.frameLocator('#cad'));
 }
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
 const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});await frame.locator('#canvas').click({position:{x:100,y:300}});await page.waitForTimeout(500);await page.screenshot({path:'.work/browser-native.png'});report.native_runtime_initialized=true;
 async function nativeAction(target,id){
  const before=await target.locator('#canvas').boundingBox();
  await target.locator('#project-menu').click();await target.locator('#project-actions').waitFor();
  assert.deepEqual(await target.locator('#canvas').boundingBox(),before,'Native project menu must not shift the canvas');
  await target.locator('#'+id).click();
 }
 await frame.locator('#project-menu').focus();await page.keyboard.press('ArrowDown');
 await frame.locator('#project-actions').waitFor();
 assert.equal(await frame.locator('#new-project').evaluate(e=>e===document.activeElement),true);
 await page.keyboard.press('Escape');assert.equal(await frame.locator('#project-actions').isVisible(),false);

 stage('native HUD and separate-row responsive matrix');
 // Default HB view is an actual full-size native camera, not a cropped sidebar editor.
 for(const size of [{width:2048,height:1098},{width:1280,height:800},{width:390,height:844},{width:667,height:375},{width:320,height:640}]){
  await page.setViewportSize(size);
  await frame.locator('body').evaluate(async()=>{
   for(let i=0;i<120;i++){const c=document.getElementById('canvas').getBoundingClientRect(),v=JSON.parse(Module.ccall('pm_view_json','string',[],[]));if(Math.abs(v.width_px-c.width)<2&&Math.abs(v.height_px-c.height)<2)return;await new Promise(resolve=>requestAnimationFrame(resolve));}
   throw Error('Native viewport resize did not settle: '+Module.ccall('pm_view_json','string',[],[])+' / '+JSON.stringify(document.getElementById('canvas').getBoundingClientRect()));
  });
  const canvas=await frame.locator('#canvas').boundingBox();
  const view=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_view_json','string',[],[])));
  assert.ok(Math.abs(view.width_px-canvas.width)<2&&Math.abs(view.height_px-canvas.height)<2,`Native camera fills the entire canvas: ${JSON.stringify(view)} / ${JSON.stringify(canvas)}`);
  const hud=await frame.locator('body').evaluate(()=>[...document.querySelectorAll('nav,.native-rail,.native-dock,#view-pill,#action-status,#start-card')].map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className,x:r.x,y:r.y,w:r.width,h:r.height};}).filter(r=>r.w>0&&r.h>0));
  for(let i=0;i<hud.length;i++)for(let j=i+1;j<hud.length;j++){const a=hud[i],b=hud[j];assert.ok(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)<=1||Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)<=1,`Floating native HUD controls cannot overlap: ${a.id}, ${b.id}`);}
  if(size.width>=1920){const parentArea=await page.locator('.studio-toolbar,.studio-status>span,.studio-status>a').evaluateAll(items=>items.reduce((sum,e)=>{const r=e.getBoundingClientRect();return sum+r.width*r.height;},0));const area=hud.reduce((sum,r)=>sum+r.w*r.h,0)+parentArea;assert.ok(area/(canvas.width*canvas.height)<=.18,'The requested separate menu/tool rows leave at least 82% free of HTML chrome');const primary=await frame.locator('#studio-native-primary').boundingBox(),quick=await frame.locator('body>nav:not(#studio-native-primary)').boundingBox();assert(primary&&quick&&primary.y+primary.height<=quick.y+1,'Named menus and icon tools occupy separate non-overlapping rows');}
  await page.screenshot({path:`.work/browser-native-empty-${size.width}x${size.height}.png`});

  await frame.locator('#native-quick-new').click();
  const chooser=await frame.locator('#starter-panel').boundingBox(),canvasBounds=await frame.locator('#canvas').boundingBox();
  assert.ok(chooser.x>=canvasBounds.x&&chooser.y>=canvasBounds.y&&chooser.x+chooser.width<=canvasBounds.x+canvasBounds.width+1&&chooser.y+chooser.height<=canvasBounds.y+canvasBounds.height+1,'Project chooser fits native canvas');
  assert.deepEqual(canvasBounds,canvas,'Opening New project never resizes native canvas');
  assert.equal(await frame.locator('#starter-metal').isEnabled(),true);
  await page.screenshot({path:`.work/browser-start-${size.width}x${size.height}.png`});
  await frame.locator('#starter-close').click();

 }
 await page.setViewportSize({width:1280,height:800});
 await frame.locator('body').evaluate(async()=>{for(let i=0;i<120;i++){const c=document.getElementById('canvas').getBoundingClientRect(),v=JSON.parse(Module.ccall('pm_view_json','string',[],[]));if(Math.abs(v.width_px-c.width)<2&&Math.abs(v.height_px-c.height)<2)return;await new Promise(resolve=>requestAnimationFrame(resolve));}throw Error('Desktop native resize did not settle');});
 await frame.locator('#native-quick-new').click();
 await frame.locator('#starter-metal').click();
 await frame.locator('#start-card').waitFor({state:'hidden'});
 stage('source part lifecycle');
 const placements=[];
 for(const [key,catalog] of [['breaker','Breaker2P'],['relay','Relay'],['selector','GreenSelectorWCollar_22mm'],['controller','Controller_96x96mm']]){
  await frame.locator('#quick-library').click();
  await frame.locator('#starter-'+key).click();
  const snapshot=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
  const part=snapshot.trees.flatMap(t=>t.surfaces).find(s=>s.id===catalog);
  assert.ok(part,`Named catalog command creates actual ${catalog}`);assert.ok(part.width_mm>0&&part.height_mm>0);
  placements.push(part);
  assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_move_selected','number',['number','number','number'],[30,20,90])),1);
  assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_delete_selected','number',[],[])),1);
 }
 const retainedStart=await frame.locator('body').evaluate(()=>Module.ccall('pm_snapshot','string',[],[]));
 await nativeAction(frame,'new-project');await frame.locator('#starter-plastic').click();
 assert.equal(await frame.locator('body').evaluate(()=>Module.ccall('pm_snapshot','string',[],[])),retainedStart,'New project cannot silently replace existing native work');
 assert.ok((await frame.locator('#starter-result').textContent()).includes('retained'));
 await frame.locator('#starter-close').click();
 report.visible_project_start={passed:true,actual_placements:placements};
 const cameraBeforePanel=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_view_json','string',[],[])));
 await frame.locator('#properties').click();
 const cameraWithPanel=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_view_json','string',[],[])));
 assert.equal(cameraWithPanel.width_px,cameraBeforePanel.width_px);assert.equal(cameraWithPanel.height_px,cameraBeforePanel.height_px);assert.equal(cameraWithPanel.panels_open,true);
 await frame.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.screenshot({path:'.work/browser-native-properties.png'});
 await frame.locator('#close-panels').click();

 const native=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.equal(native.units,'mm');assert.equal(native.library_loaded,true,'Real native component library loaded');assert.ok(native.trees.length>0);assert.ok(native.trees.some(t=>t.width_mm===450&&t.height_mm===550),'Real template mounting panel dimensions');
 const [download]=await Promise.all([page.waitForEvent('download'),nativeAction(frame,'snapshot')]);
 const saved=await download.path();assert.deepEqual(JSON.parse(fs.readFileSync(saved,'utf8')),native);
 await page.locator('.studio-status a[href="#home"]').click();
 await page.locator('#home').waitFor();await page.locator('.intro .actions a[href="#studio"]').click();await page.locator('#studio').waitFor();
 const retained=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 assert.deepEqual(retained,native,'Landing/Studio navigation must preserve mounted native work');
 report.native_example_geometry=native.trees.map(t=>({width_mm:t.width_mm,height_mm:t.height_mm,surfaces:t.surfaces.length}));
 await nativeAction(frame,'add-breaker');
 const beforeTransformIDs=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_instance_ids','string',[],[])));
 const beforeTransformGeometry=await frame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[])));
 const moved=await frame.locator('body').evaluate(()=>{
  const ok=Module.ccall('pm_move_selected','number',['number','number','number'],[25,40,90]);
  if(!ok)throw Error('Native selected-component transform failed');
  return JSON.parse(Module.ccall('pm_snapshot','string',[],[]));
 });
 const part=moved.trees.flatMap(t=>t.surfaces).find(s=>s.id==='Breaker2P');
 assert.ok(part);assert.ok(Math.abs(part.width_mm-35.4)<0.0001);assert.ok(Math.abs(part.height_mm-86.3)<0.0001);
 assert.equal(part.x_mm,25);assert.equal(part.y_mm,40);assert.equal(part.rotation_deg,90);
 await frame.locator('#properties').click();await frame.locator('body').evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:'.work/browser-native-properties-selected.png'});await frame.locator('#close-panels').click();
 const lifecycle=await frame.locator('body').evaluate(()=>{
  const ids=()=>JSON.parse(Module.ccall('pm_instance_ids','string',[],[]));
  const first=ids().instances[0],call=(name,types=[],args=[])=>Module.ccall(name,'number',types,args);
  if(!call('pm_rename_selected',['string'],['identity-check']))throw Error('Native rename failed');
  const renamed=ids(),renamedSnapshot=JSON.parse(Module.ccall('pm_snapshot','string',[],[]));if(!call('pm_rename_selected',['string'],[first.surface_name]))throw Error('Native name restore failed');
  if(!call('pm_add_breaker'))throw Error('Second native placement failed');const second=ids(),secondSnapshot=JSON.parse(Module.ccall('pm_snapshot','string',[],[]));
  if(!call('pm_delete_selected'))throw Error('Native deletion failed');const deleted=ids(),deletedSnapshot=JSON.parse(Module.ccall('pm_snapshot','string',[],[]));
  if(!call('pm_add_breaker'))throw Error('Replacement native placement failed');const replacement=ids();
  if(!call('pm_delete_selected')||!call('pm_select_instance',['string'],[first.uuid]))throw Error('Native original instance selection failed');
  const beforeInvalid=ids();const invalid={version:1,instances:[{...first,uuid:'invalid'}]};
  const acceptedInvalid=call('pm_restore_instance_ids',['string'],[JSON.stringify(invalid)]);
  return {first,renamed,renamedSnapshot,second,secondSnapshot,deleted,deletedSnapshot,replacement,beforeInvalid,acceptedInvalid,final:ids()};
 });
 assert.equal(lifecycle.first.uuid,beforeTransformIDs.instances[0].uuid,'Move and rotation retain the instance ID');
 assert.equal(lifecycle.renamed.instances[0].uuid,lifecycle.first.uuid,'Rename retains identity');
 assert.equal(lifecycle.renamed.instances[0].surface_name,'identity-check');
 const secondID=lifecycle.second.instances.find(row=>row.uuid!==lifecycle.first.uuid).uuid;
 const replacementID=lifecycle.replacement.instances.find(row=>row.uuid!==lifecycle.first.uuid).uuid;
 assert.notEqual(secondID,replacementID,'Deleted native identities must never be reused for a replacement');
 assert.equal(lifecycle.deleted.instances.length,1);assert.deepEqual(lifecycle.final,beforeTransformIDs);
 assert.equal(lifecycle.acceptedInvalid,0);assert.deepEqual(lifecycle.final,lifecycle.beforeInvalid,'Rejected ID restore is atomic');
 completePhase('shell_native');enterPhase('bindings_archives');
 stage('binding inspector');
 await require('./binding_inspector.cjs')({page,frame,geometry:moved,ids:beforeTransformIDs});
 const importDesign=async(p,f,path)=>{const[chooser]=await Promise.all([p.waitForEvent('filechooser'),nativeAction(f,'import-design')]);await chooser.setFiles(path);};
 await importDesign(page,frame,'.work/review-first.design.json');
 await frame.locator('#action-status').filter({hasText:'Electrical design loaded'}).waitFor();
 assert.equal(await frame.locator('body').evaluate(()=>AdigunBindingInspection.exportBytes()===null),true,'Import clears a report from a different logical graph');
 const designBefore=await frame.locator('body').evaluate(()=>Array.from(AdigunElectricalProject.exportBytes()));
 fs.writeFileSync('.work/electrical-invalid.json','{"version":99}');await importDesign(page,frame,'.work/electrical-invalid.json');
 await frame.locator('#action-status').filter({hasText:'Cannot import this electrical design'}).waitFor();
 assert.deepEqual(await frame.locator('body').evaluate(()=>Array.from(AdigunElectricalProject.exportBytes())),designBefore,'Rejected electrical import preserves authored data');
 const[designDownload]=await Promise.all([page.waitForEvent('download'),nativeAction(frame,'export-design')]);
 await designDownload.saveAs('.work/exported-electrical-design.json');assert.deepEqual(fs.readFileSync('.work/exported-electrical-design.json'),fs.readFileSync('.work/review-first.design.json'));
 await frame.locator('#graph-review').click();
 const[designReportChooser]=await Promise.all([page.waitForEvent('filechooser'),frame.locator('#review-import').click()]);await designReportChooser.setFiles('.work/review-first.design-report.json');
 await frame.locator('#review-panel[aria-busy="false"]').waitFor();assert.equal(await frame.locator('.review-select').count(),1);
 const[staleReportChooser]=await Promise.all([page.waitForEvent('filechooser'),frame.locator('#review-import').click()]);await staleReportChooser.setFiles('.work/review-first.json');
 await frame.locator('#review-panel[aria-busy="false"]').waitFor();await frame.locator('#review-status').filter({hasText:'does not match the active electrical design'}).waitFor();
 assert.deepEqual(Buffer.from(await frame.locator('body').evaluate(()=>Array.from(AdigunBindingInspection.exportBytes()))),fs.readFileSync('.work/review-first.design-report.json'),'Incompatible report replacement preserves matching prior report');
 await frame.locator('#review-close').click();

 const [projectDownload]=await Promise.all([page.waitForEvent('download'),nativeAction(frame,'save-project')]);
 await projectDownload.saveAs('.work/native-roundtrip.zip');
 const archive=require('../frontend/bridge/package.js');
 const files=archive.unpack(new Uint8Array(fs.readFileSync('.work/native-roundtrip.zip')));
 archive.validate(files);
 assert.deepEqual(Buffer.from(files.get(archive.DESIGN_FILE)),fs.readFileSync('.work/review-first.design.json'));
 assert.ok(files.has(archive.REPORT_FILE),'Imported report is included in the saved project');
 assert.deepEqual(Buffer.from(files.get(archive.REPORT_FILE)),fs.readFileSync('.work/review-first.design-report.json'),'Saved report retains exact authored bytes');
 const nativeOnly=await archive.sealIdentities(new Map([...files].filter(([name])=>name!==archive.REPORT_FILE&&name!==archive.DESIGN_FILE)),beforeTransformIDs);
 fs.writeFileSync('.work/native-only-roundtrip.zip',archive.pack(nativeOnly));
 const nativeOnlyPage=await context.newPage();nativeOnlyPage.setDefaultTimeout(15000);
 nativeOnlyPage.on('pageerror',e=>errors.push(e.message));nativeOnlyPage.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 await nativeOnlyPage.goto(base+'#studio');
 const nativeOnlyFrame=nativeOnlyPage.frameLocator('#cad');await nativeOnlyFrame.locator('#status').waitFor({state:'hidden',timeout:90000});
 await importDesign(nativeOnlyPage,nativeOnlyFrame,'.work/review-first.design.json');
 await nativeOnlyFrame.locator('#action-status').filter({hasText:'Electrical design loaded'}).waitFor();
 await nativeOnlyFrame.locator('#graph-review').click();
 const[reportChooser]=await Promise.all([nativeOnlyPage.waitForEvent('filechooser'),nativeOnlyFrame.locator('#review-import').click()]);
 await reportChooser.setFiles('.work/review-first.design-report.json');await nativeOnlyFrame.locator('#review-panel[aria-busy="false"]').waitFor();
 assert.equal(await nativeOnlyFrame.locator('.review-select').count(),1);
 await nativeOnlyFrame.locator('#review-close').click();
 const[nativeOnlyChooser]=await Promise.all([nativeOnlyPage.waitForEvent('filechooser'),nativeAction(nativeOnlyFrame,'open-project')]);
 await nativeOnlyChooser.setFiles('.work/native-only-roundtrip.zip');await nativeOnlyFrame.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();
 assert.equal(await nativeOnlyFrame.locator('body').evaluate(()=>AdigunBindingInspection.exportBytes()===null),true,'A native-only project clears unrelated inspection data');
 assert.equal(await nativeOnlyFrame.locator('body').evaluate(()=>AdigunElectricalProject.exportBytes()===null),true,'Native-only reopening clears unrelated canonical graph data');
 assert.deepEqual(await nativeOnlyFrame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_snapshot','string',[],[]))),moved);
 await nativeOnlyPage.close();report.native_only_project_roundtrip={passed:true,prior_inspection_cleared:true};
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
 const restoredIDs=await restoredFrame.locator('body').evaluate(()=>JSON.parse(Module.ccall('pm_instance_ids','string',[],[])));
 assert.deepEqual(restoredIDs,beforeTransformIDs,'Saved IDs survive original native project reopening');
 assert.equal(await restoredFrame.locator('#review-panel').isVisible(),false,'Project reopening keeps the canvas unobstructed');
 await restoredFrame.locator('#graph-review').click();
 await restoredFrame.locator('.review-select').waitFor();await restoredFrame.locator('.review-select').click();
 assert.equal(await restoredFrame.locator('body').evaluate(()=>Module.ccall('pm_selected_instance_id','string',[],[])),beforeTransformIDs.instances[0].uuid,'Restored report selects the original persisted native instance');
 const restoredReport=await restoredFrame.locator('body').evaluate(()=>Array.from(AdigunBindingInspection.exportBytes()));
 assert.deepEqual(Buffer.from(restoredReport),fs.readFileSync('.work/review-first.design-report.json'));
 const restoredDesign=await restoredFrame.locator('body').evaluate(()=>Array.from(AdigunElectricalProject.exportBytes()));
 assert.deepEqual(Buffer.from(restoredDesign),fs.readFileSync('.work/review-first.design.json'));
 report.project_electrical_design_roundtrip={passed:true,authored_bytes_preserved:true,native_only_clears_prior_design:true};
 await restoredPage.screenshot({path:'.work/browser-project-report-restored.png'});
 await restoredFrame.locator('#review-close').click();
 report.project_binding_report_roundtrip={passed:true,authored_bytes_preserved:true,restored_uuid:beforeTransformIDs.instances[0].uuid};
 report.native_instance_identity={passed:true,stable_after_move_rename_and_reopen:true,deleted_id_not_reused:true,instances:restoredIDs.instances};
 fs.writeFileSync('.work/native-identity-lifecycle.json',JSON.stringify({
  before:{snapshot:beforeTransformGeometry,registry:beforeTransformIDs},moved:{snapshot:moved,registry:beforeTransformIDs},
  renamed:{snapshot:lifecycle.renamedSnapshot,registry:lifecycle.renamed},second:{snapshot:lifecycle.secondSnapshot,registry:lifecycle.second},
  deleted:{snapshot:lifecycle.deletedSnapshot,registry:lifecycle.deleted},reopened:{snapshot:reopened,registry:restoredIDs}
 }));
 fs.writeFileSync('.work/native-snapshot.json',JSON.stringify(moved));
 fs.writeFileSync('.work/native-reopened-snapshot.json',JSON.stringify(reopened));
 await restoredPage.screenshot({path:'.work/browser-native-reopened.png'});
 await restoredPage.close();
 report.native_project_roundtrip={passed:true,files:[...files.keys()],part:{id:part.id,x_mm:part.x_mm,y_mm:part.y_mm,rotation_deg:part.rotation_deg}};
 completePhase('bindings_archives');enterPhase('design_verification');
 stage('contact panel');
 await require('./contact_panel.cjs')({page,frame,geometry:moved});
 stage('assignment panel');
 await require('./assignment_panel.cjs')({page,frame,geometry:moved});
 report.native_assignment={passed:true,explicit_uuid_and_source:true,stale_native_context_rejected:true,undo_and_zip_roundtrip:true};
 stage('component properties');
 await require('./component_properties_panel.cjs')({page,frame,geometry:moved});
 report.component_properties={passed:true,declared_source_review:true,dangling_terminal_and_bound_kind_rejected:true,undo_and_native_zip_roundtrip:true};
 report.approved_contact_edit={passed:true,preview_non_mutating:true,native_geometry_unchanged:true,python_fail_pass_undo_verified:true};
 stage('browser verification');
 await require('./browser_verification.cjs')({frame});
 report.scoped_drainage_verification={passed:true,python_browser_receipts_and_csv_equal:true,source_replay:true,authored_and_native_data_preserved:true};
 // Core fixture assertions are complete. Capture it and release its renderer.
 await page.screenshot({path:'.work/browser-native.png'});
 await page.close();

}
completePhase(report.native_expected?'design_verification':'shell_native');assert.deepEqual(phaseReceipts.map(p=>p.name),requiredPhases);assert(phaseReceipts.every(p=>p.entered&&p.completed&&p.passed));assert(Date.now()-coreStarted<=manifest.core_budget_seconds*1000);assert.deepEqual(errors,[]);report.core_passed=true;report.passed=!report.native_expected;report.finished_at=new Date().toISOString();
}finally{report.finished_at=new Date().toISOString();report.elapsed_ms=Date.now()-coreStarted;if(!report.core_passed&&currentPhase){currentPhase.elapsed_ms=Date.now()-currentPhase.started_ms;currentPhase.failure='Core exited before completing phase';}fs.mkdirSync('.work',{recursive:true});if(!report.core_passed){try{await page.screenshot({path:'.work/browser-failure.png',timeout:5000});}catch{}}fs.writeFileSync(`.work/browser-${acceptanceLabel}-core-report.json`,JSON.stringify(report,null,2));fs.writeFileSync('.work/browser-report.json',JSON.stringify(report,null,2));await browser.close();clearTimeout(watchdog);clearTimeout(totalWatchdog);}
})().catch(e=>{console.error(e);process.exit(1);});
