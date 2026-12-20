/* Independent Studio entry; the native cabinet and source-symbol document share
   a strict project ZIP, never implicit physical pin or simulation mappings. */
(function(){'use strict';
const labels={en:'Schematic · source terminals',de:'Schaltplan · Quellanschlüsse',yo:'Àwòrán iná · ẹnu ìsopọ̀ orísun',pcm:'Schematic · source terminals'};
const button=document.createElement('button');button.id='schematic-menu';button.type='button';button.disabled=true;document.getElementById('project-actions').append(button);
function ready(){const lang=document.documentElement.lang;button.textContent=labels[lang]||labels.en;button.disabled=!globalThis.Module?.cadReady||!Module.ccall('pm_has_work','number',[],[]);}
button.addEventListener('click',()=>{if(!button.disabled)AdigunSchematicWorkspace.open();});
new MutationObserver(ready).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});setInterval(ready,250);ready();
})();
