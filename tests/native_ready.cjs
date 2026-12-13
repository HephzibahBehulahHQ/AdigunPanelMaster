/* Wait for a real native document, runtime and paints; hidden also matches detached nodes. */
module.exports=async function nativeReady(frame){
 await frame.locator('#canvas').waitFor({state:'visible',timeout:90000});
 await frame.locator('#status').waitFor({state:'hidden',timeout:90000});
 await frame.locator('body').evaluate(()=>{
  if(!globalThis.Module?.cadReady||typeof Module._pm_snapshot!=='function')throw Error('Actual native runtime is not ready');
  return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
};
