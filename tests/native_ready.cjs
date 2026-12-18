/* Wait for actual runtime readiness as well as paints: #status can start hidden. */
module.exports=async function nativeReady(frame){
 await frame.locator('#canvas').waitFor({state:'visible',timeout:90000});
 await frame.locator('#status').waitFor({state:'hidden',timeout:90000});
 await frame.locator('body').evaluate(async()=>{
  const started=performance.now();
  while(performance.now()-started<90000){
   if(globalThis.Module?.cadReady&&typeof Module._pm_snapshot==='function'){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return;
   }
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw Error('Actual native runtime did not become ready within90000ms');
 });
};
