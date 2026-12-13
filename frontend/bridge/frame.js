/* Native engine host. Files are local browser downloads/uploads; no account or cloud calls. */
var Module={
 canvas:document.getElementById('canvas'),printErr:console.error,
 onRuntimeInitialized:function(){Module.cadReady=true;document.getElementById('status').hidden=true;document.getElementById('project-menu').disabled=false;document.getElementById('graph-review').disabled=false;},
 onAbort:function(){const e=document.getElementById('status');e.hidden=false;e.textContent='Native CAD failed. Reload after keeping any downloaded project.';}
};
(function(){
'use strict';
const $=id=>document.getElementById(id),button=$('project-menu'),panel=$('project-actions'),shell=button.parentElement;let timer;
function close(focus=false){clearTimeout(timer);panel.hidden=true;button.setAttribute('aria-expanded','false');document.body.classList.remove('menu-open');if(focus)button.focus();}
function fitMenu(){if(panel.hidden)return;const r=button.getBoundingClientRect();panel.style.boxSizing='border-box';panel.style.maxHeight=Math.max(44,innerHeight-r.bottom-5-(innerHeight<420?48:128))+'px';panel.style.width=Math.max(120,Math.min(260,innerWidth-r.left-10))+'px';}
button.addEventListener('click',()=>{const was=!panel.hidden;close();if(!was){panel.hidden=false;document.body.classList.add('menu-open');fitMenu();button.setAttribute('aria-expanded','true');}});
window.addEventListener('resize',fitMenu);
button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();if(panel.hidden)button.click();panel.firstElementChild.focus();}});
shell.addEventListener('pointerenter',()=>clearTimeout(timer));shell.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')timer=setTimeout(()=>{if(!shell.matches(':hover'))close();},180);});
shell.addEventListener('focusout',()=>setTimeout(()=>{if(!shell.contains(document.activeElement))close();},0));
document.addEventListener('pointerdown',e=>{if(!shell.contains(e.target))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close(true);});
panel.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const list=[...panel.children].filter(item=>!item.disabled),i=list.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?list.length-1:(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;list[n].focus();}});
function status(message){$('action-status').textContent=message;$('action-status').title=message;}
function call(name,type='number',types=[],args=[]){if(!Module.cadReady)throw Error('Native CAD is not ready');return Module.ccall(name,type,types,args);}
function download(bytes,type,name){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function action(id,fn){$(id).addEventListener('click',async()=>{close(true);try{await fn();}catch(e){status(e.message);}});}
action('example',()=>status(call('pm_load_example')?'Native cabinet loaded · mm':'Example not loaded: drawing may already be open'));
action('add-breaker',()=>status(call('pm_add_breaker')?'Native sample breaker placed · physical geometry only, no vendor rating':'Open a native panel before placing the sample breaker'));
action('snapshot',()=>download(call('pm_snapshot','string'),'application/json','adigunpanelmaster-geometry.json'));
action('instance-ids',()=>download(call('pm_instance_ids','string'),'application/json','adigunpanelmaster-instance-ids.json'));
action('save-project',async()=>{
 const directory=call('pm_save_project','string');if(!directory)throw Error('Panel-only ZIP requires an open panel without attached drawings, title blocks or images');
 const files=new Map();for(const name of Module.FS.readdir(directory)){if(name==='.'||name==='..')continue;files.set(name,Module.FS.readFile(directory+'/'+name));}
 const design=AdigunElectricalProject.exportBytes();if(design)files.set(AdigunNativePackage.DESIGN_FILE,design);
 const report=AdigunBindingInspection.exportBytes();if(report)files.set(AdigunNativePackage.REPORT_FILE,report);
 // Use the same guards before export and import, so an unsupported project is
 // never presented as a successfully restorable package.
 const registry=JSON.parse(call('pm_instance_ids','string'));
 const sealed=await AdigunNativePackage.sealIdentities(files,registry);const bytes=AdigunNativePackage.pack(sealed);
 download(bytes,'application/zip','adigunpanelmaster-project.zip');status('Native panel package prepared: .mwa + source files'+(report?' + binding report':'')+(design?' + electrical design':''));
});
action('open-project',()=>{if(call('pm_has_work'))throw Error('Current drawing retained. Open the saved ZIP in a fresh Studio tab.');$('open-file').click();});
$('open-file').addEventListener('change',async()=>{
 const file=$('open-file').files[0];if(!file)return;
 try{
  if(file.size>16*1024*1024+32768)throw Error('Native package exceeds 16 MiB');
  if(call('pm_has_work'))throw Error('Current drawing retained. Use a fresh Studio tab.');
  const validated=await AdigunNativePackage.verify(AdigunNativePackage.unpack(await file.arrayBuffer()));
  try{Module.FS.mkdir('/panelmaster/import');}catch(e){if(!Module.FS.analyzePath('/panelmaster/import').exists)throw e;}
  for(const[name,bytes]of validated.files)if(name!==AdigunNativePackage.ID_FILE&&name!==AdigunNativePackage.REPORT_FILE&&name!==AdigunNativePackage.DESIGN_FILE)Module.FS.writeFile('/panelmaster/import/'+name,bytes);
  if(!call('pm_open_project','number',['string'],[validated.assembly]))throw Error('Native engine could not open this assembly');
  if(validated.identities&&!call('pm_restore_instance_ids','number',['string'],[JSON.stringify(validated.identities)]))throw Error('Geometry opened but instance identities could not be restored; keep the original saved package');
  await AdigunElectricalProject.restoreBytes(validated.files.get(AdigunNativePackage.DESIGN_FILE)||null);
  AdigunBindingInspection.restoreBytes(validated.files.get(AdigunNativePackage.REPORT_FILE)||null);
  status('Native assembly reopened · editable geometry in mm'+(validated.report?' · binding report restored':'')+(validated.design?' · electrical design restored':''));
 }catch(e){status(e.message);}finally{$('open-file').value='';}
});
action('fit',()=>{call('pm_fit_view');status('Native project fitted to the available canvas');});
action('fit-menu',()=>$('fit').click());
action('properties',()=>call('pm_show_panel','number',['number'],[0]));
action('components',()=>call('pm_show_panel','number',['number'],[1]));
action('trees',()=>call('pm_show_panel','number',['number'],[3]));
action('hierarchy',()=>call('pm_show_panel','number',['number'],[5]));
action('extensibles',()=>call('pm_show_panel','number',['number'],[2]));
action('close-panels',()=>call('pm_close_panels',null));
action('close-menu',()=>$('close-panels').click());
action('trees-menu',()=>$('trees').click());
action('hierarchy-menu',()=>$('hierarchy').click());
action('extensibles-menu',()=>$('extensibles').click());
action('grid-menu',()=>call('pm_toggle_grid',null));
action('rotate-menu',()=>status(call('pm_rotate_selected')?'Selected native part rotated 90°':'Select a native part first'));
action('quick-breaker',()=>$('add-breaker').click());
action('quick-library',()=>$('components').click());
for(const id of ['import-design','export-design','edit-contact-menu','topology-menu','connections-menu','assignment-menu','layout-menu'])$(id).addEventListener('click',()=>close(true));
action('review-menu',()=>$('graph-review').click());
$('canvas').addEventListener('dblclick',()=>{if(Module.cadReady)call('pm_show_panel','number',['number'],[0]);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&Module.cadReady)call('pm_close_panels',null);if(e.target===$('canvas')&&e.key.toLowerCase()==='f'){if(call('pm_fit_key'))e.preventDefault();}});
setInterval(()=>{if(!Module.cadReady)return;try{const view=JSON.parse(call('pm_view_json','string'));if(!Number.isFinite(view.zoom))return;$('view-pill').textContent=`X ${view.x_mm.toFixed(1)}  Y ${view.y_mm.toFixed(1)} mm · ${(100*view.zoom).toFixed(0)}% · ${view.grid_mm} mm grid`;document.body.classList.toggle('panel-open',view.panels_open);}catch(e){status(e.message);}},200);
window.addEventListener('beforeunload',event=>{if((Module.cadReady&&Module._pm_has_work())||globalThis.AdigunElectricalProject?.exportBytes()){event.preventDefault();event.returnValue='';}});
})();
