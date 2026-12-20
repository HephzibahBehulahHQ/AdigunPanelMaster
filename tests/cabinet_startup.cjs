/* Real template creation must leave the entire physical cabinet within the view. */
const assert=require('node:assert/strict');
module.exports=async({context,base})=>{
 const evidence=[];
 for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:667,height:375}])for(const template of ['metal','plastic']){
  const page=await context.newPage();
  try{
   page.setDefaultTimeout(30000);await page.setViewportSize(viewport);await page.goto(base+'#studio',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('#cad');await require('./native_ready.cjs')(frame);
   await frame.locator('#start-new').click();await frame.locator('#starter-'+template).click();
   const state=await frame.locator('body').evaluate(()=>{
    const read=name=>JSON.parse(Module.ccall(name,'string',[],[])),model=read('pm_snapshot'),view=read('pm_view_json'),tree=model.trees[0];
    const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,y])=>JSON.parse(Module.ccall('pm_layout_point','string',['number','number','number'],[x*tree.width_mm/2,y*tree.height_mm/2,0])));
    return{model,view,corners};
   });
   assert.equal(state.model.trees.length,template==='metal'?4:3);const tree=state.model.trees[0];
   assert.equal(tree.width_mm,template==='metal'?450:342);assert.equal(tree.height_mm,template==='metal'?550:448);
   assert(state.view.zoom>0,'Fitted camera zoom must be positive');
   const top=state.view.height_px>=420?168:74,bottom=state.view.height_px-(state.view.height_px>=420?128:64);
   for(const p of state.corners){assert(p.x>=0&&p.x<=state.view.width_px,'Both cabinet sides must be visible');assert(p.y>=top&&p.y<=bottom,'Cabinet must fit between actual top tools and lower dock');}
   await frame.locator('#actual-size').click();
   const physical=await frame.locator('body').evaluate(()=>({view:JSON.parse(Module.ccall('pm_view_json','string',[],[])),model:JSON.parse(Module.ccall('pm_snapshot','string',[],[]))}));
   assert(Math.abs(physical.view.zoom-1)<1e-6,'Actual size remains an explicit command');assert.deepEqual(physical.model,state.model,'Camera fitting never changes physical cabinet geometry');
   await frame.locator('#fit').click();
   evidence.push({viewport,template,view:state.view,corners:state.corners});console.log('PASS fitted '+template+' cabinet '+viewport.width+'×'+viewport.height);
  }finally{await page.close();}
 }
 return evidence;
};
