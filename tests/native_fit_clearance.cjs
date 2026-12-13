/* Native millimetre bounds must fit clear of the actual floating desktop HUD. */
const assert=require('node:assert/strict');
module.exports=async({context,base,errors=[]})=>{
 const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1280,height:720});await page.goto(base+'#studio');const f=page.frameLocator('#cad');await f.locator('#status').waitFor({state:'hidden',timeout:90000});await f.locator('#project-menu').click();await f.locator('#example').click();
 const native=()=>f.locator('body').evaluate(()=>Module.ccall('pm_snapshot','string',[],[]));const before=await native();
 for(const size of [{width:1280,height:720},{width:2048,height:1098}]){
  await page.setViewportSize(size);await f.locator('body').evaluate(async()=>{for(let i=0;i<120;i++){const c=document.getElementById('canvas').getBoundingClientRect(),v=JSON.parse(Module.ccall('pm_view_json','string',[],[]));if(Math.abs(c.width-v.width_px)<2&&Math.abs(c.height-v.height_px)<2)return;await new Promise(r=>requestAnimationFrame(r));}throw Error('Native size did not settle');});await f.locator('#fit').click();
  const points=await f.locator('body').evaluate(()=>{const tree=JSON.parse(Module.ccall('pm_snapshot','string',[],[])).trees[0];return[[-tree.width_mm/2,-tree.height_mm/2],[tree.width_mm/2,tree.height_mm/2]].map(([x,y])=>JSON.parse(Module.ccall('pm_layout_point','string',['number','number','number'],[x,y,0])));});const c=await f.locator('#canvas').boundingBox(),rect={x:c.x+Math.min(...points.map(p=>p.x)),y:c.y+Math.min(...points.map(p=>p.y)),width:Math.abs(points[1].x-points[0].x),height:Math.abs(points[1].y-points[0].y)};
  assert(rect.x>=c.x&&rect.y>=c.y&&rect.x+rect.width<=c.x+c.width+1&&rect.y+rect.height<=c.y+c.height+1);
  // The requested two-row editor has two genuine nav elements. Check each
  // visible obstacle; the original sample dock is intentionally hidden after
  // its same controls move into the icon row.
  for(const selector of ['#studio-native-primary','#native-icon-row','.native-dock','.native-pill','#action-status']){
   const nodes=f.locator(selector);if(selector.startsWith('#'))assert.equal(await nodes.count(),1,selector+' must exist');
   for(const node of await nodes.all()){
    const visible=await node.isVisible();if(selector.startsWith('#'))assert(visible,selector+' must be visible');if(!visible)continue;
    const obstacle=await node.boundingBox();assert(obstacle);assert(rect.x+rect.width<=obstacle.x||rect.x>=obstacle.x+obstacle.width||rect.y+rect.height<=obstacle.y||rect.y>=obstacle.y+obstacle.height,`Native panel must clear ${selector}`);
   }
  }
  assert.equal(await native(),before,'Fit changes only the native camera');await page.screenshot({path:`.work/browser-native-fit-${size.width}x${size.height}.png`});
 }
 await page.close();
};
