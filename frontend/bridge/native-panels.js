/* Genuine pointer intent routing for native floating viewports; no hover focus,
 * model changes, synthetic events, canvas resizing or substitute forms. */
(function(){'use strict';
const canvas=document.getElementById('canvas');if(!canvas)return;
function route(event){if(!globalThis.Module?.cadReady)return;if(event.type==='pointerdown'&&(event.button!==0||event.isPrimary===false))return;const rect=canvas.getBoundingClientRect();if(rect.width<=0||rect.height<=0)return;Module.ccall('pm_native_panels_pointer','number',['number','number'],[(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height]);}
for(const id of ['close-panels','close-menu'])document.getElementById(id)?.addEventListener('click',()=>{if(globalThis.Module?.cadReady)Module.ccall('pm_native_panels_close',null,[],[]);},true);
canvas.addEventListener('pointerdown',route,{capture:true});canvas.addEventListener('wheel',route,{capture:true,passive:true});
const language={en:0,de:1,yo:2,pcm:3};let last;
function preferences(){if(!globalThis.Module?.cadReady)return;let value=document.documentElement.lang;try{value=parent.document.documentElement.lang;}catch{}const locale=language[value]??0;if(last!==locale){Module.ccall('pm_native_panels_locale','number',['number'],[locale]);last=locale;}}
try{new MutationObserver(preferences).observe(parent.document.documentElement,{attributes:true,attributeFilter:['lang']});}catch{}window.addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.kind==='panelmaster-preferences')preferences();});
globalThis.AdigunNativePanels={show:kind=>Module.ccall('pm_native_panel_show','number',['number'],[kind]),close:()=>Module.ccall('pm_native_panels_close',null,[],[]),suspend:value=>Module.ccall('pm_native_panels_enable','number',['number'],[value?0:1]),state:()=>JSON.parse(Module.ccall('pm_native_panels_state','string',[],[]))};preferences();const ready=setInterval(()=>{if(Module?.cadReady){preferences();clearInterval(ready);}},100);
})();
