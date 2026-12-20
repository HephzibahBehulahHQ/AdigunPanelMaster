/* Native engine host. Files are local browser downloads/uploads; no account or cloud calls. */
var Module={
 canvas:document.getElementById('canvas'),printErr:console.error,
 onRuntimeInitialized:function(){Module.cadReady=true;document.getElementById('status').hidden=true;document.getElementById('project-menu').disabled=false;document.getElementById('graph-review').disabled=false;window.parent.postMessage({kind:'panelmaster-native-ready'},location.origin);},
 onAbort:function(){const e=document.getElementById('status');e.hidden=false;e.textContent='Native CAD failed. Reload after keeping any downloaded project.';}
};
// Keep input responsive without solving and repainting static cabinets on
// every animation frame. A periodic repaint catches asynchronous native edits.
(function installCadFrameBudget(host, target, clock) {
 let pending=4, last=-Infinity;
 const keys=new Set(), pointers=new Set();
 function wake(event){
  pending=3;
  switch(event.type){
   case 'keydown':keys.add(event.code);break;
   case 'keyup':keys.delete(event.code);break;
   case 'pointerdown':pointers.add(event.pointerId);break;
   case 'pointercancel':case 'pointerup':pointers.delete(event.pointerId);break;
   case 'blur':keys.clear();pointers.clear();break;
  }
 }
 for(const type of ['pointermove','pointerdown','pointerup','pointercancel','wheel','keydown','keyup','click','input','change','drop','resize','focus','pageshow','visibilitychange']){
  target.addEventListener(type,wake,{capture:true,passive:true});
 }
 target.addEventListener('blur',wake);
 host.shouldDrawCad=()=>{
  if(host.dragElevation)return false;
  const now=clock.now();
  if(!pending&&!keys.size&&!pointers.size&&now-last<500)return false;
  last=now;
  if(pending)pending--;
  return true;
 };
})(Module,window,performance);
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
let nativeLocale='en',lastNativeStatus=$('action-status').textContent;function status(message){lastNativeStatus=message;const display=nativeMessages[nativeLocale]?.[message]||message;$('action-status').textContent=display;$('action-status').title=display;}
function call(name,type='number',types=[],args=[]){if(!Module.cadReady)throw Error('Native CAD is not ready');return Module.ccall(name,type,types,args);}
function download(bytes,type,name){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function action(id,fn){$(id).addEventListener('click',async()=>{close(true);try{await fn();}catch(e){status(e.message);}});}
action('example',()=>status(call('pm_load_example')?'Native cabinet loaded · mm':'Example not loaded: drawing may already be open'));
action('add-breaker',()=>status(call('pm_add_breaker')?'Native sample breaker placed · physical geometry only, no vendor rating':'Open a native panel before placing the sample breaker'));
action('snapshot',()=>download(call('pm_snapshot','string'),'application/json','adigunpanelmaster-geometry.json'));
action('instance-ids',()=>download(call('pm_instance_ids','string'),'application/json','adigunpanelmaster-instance-ids.json'));
async function nativeBytes(){
 const directory=call('pm_save_project','string');if(!directory)throw Error('Panel-only ZIP requires an open panel without attached drawings, title blocks or images');
 const files=new Map();for(const name of Module.FS.readdir(directory)){if(name==='.'||name==='..')continue;files.set(name,Module.FS.readFile(directory+'/'+name));}
 const schematic=globalThis.AdigunSchematicWorkspace?.exportBytes();if(schematic)files.set(AdigunNativePackage.SCHEMATIC_FILE,schematic);
 const design=AdigunElectricalProject.exportBytes();if(design)files.set(AdigunNativePackage.DESIGN_FILE,design);
 const report=AdigunBindingInspection.exportBytes();if(report)files.set(AdigunNativePackage.REPORT_FILE,report);
 // Use the same guards before export and import, so an unsupported project is
 // never presented as a successfully restorable package.
 const registry=JSON.parse(call('pm_instance_ids','string'));
 const control=globalThis.PanelCircuitStudio?.exportBytes(registry);
 if(control)files.set(AdigunNativePackage.CIRCUIT_FILE,control);
 const schematicLinks=globalThis.AdigunNativeSchematicLinkWorkspace?.exportBytes(registry);if(schematicLinks)files.set(AdigunNativePackage.SCHEMATIC_LINK_FILE,schematicLinks);
 const physicalTerminals=await globalThis.AdigunPhysicalTerminalWorkspace?.exportBytes();if(physicalTerminals)files.set(AdigunNativePackage.PHYSICAL_TERMINAL_FILE,physicalTerminals);
 const contactModels=await globalThis.AdigunSourceContactWorkspace?.exportBytes();if(contactModels)files.set(AdigunNativePackage.CONTACT_MODEL_FILE,contactModels);
 const authoredPlates=AdigunPlateStorage.exportBytes();if(authoredPlates)files.set(AdigunPlateStorage.FILE,authoredPlates);
 const assemblySettings=AdigunAssemblyStorage.exportBytes(registry);if(assemblySettings)files.set(AdigunAssemblyStorage.FILE,assemblySettings);
 const modelSources=await globalThis.AdigunModelSourceWorkspace?.exportBytes(files);if(modelSources)files.set(AdigunNativePackage.MODEL_SOURCE_FILE,modelSources);
 const sealed=await AdigunNativePackage.sealIdentities(files,registry);const bytes=AdigunNativePackage.pack(sealed);
 return bytes;
}
action('save-project',async()=>{
 if(parent!==window && parent.PanelAccountStudio)return parent.PanelAccountStudio.save();
 download(await nativeBytes(),'application/zip','adigunpanelmaster-project.zip');
 status('Native panel package prepared: .mwa + source files');
});
action('open-project',()=>{if(call('pm_has_work'))throw Error('Current drawing retained. Open the saved ZIP in a fresh Studio tab.');$('open-file').click();});
$('open-file').addEventListener('change',async()=>{
 const file=$('open-file').files[0];if(!file)return;
 try{await restoreNative(file)}catch(e){status(e.message);}finally{$('open-file').value='';}
});
async function restoreNative(file){
  if(file.size>AdigunNativePackage.MAX_ZIP_BYTES)throw Error('Native package exceeds 16 MiB');
  if(call('pm_has_work'))throw Error('Current drawing retained. Use a fresh Studio tab.');
  const validated=await AdigunNativePackage.verify(AdigunNativePackage.unpack(await file.arrayBuffer()));
  if(validated.contactModels&&!globalThis.AdigunSourceContactWorkspace)throw Error('Ideal contact editor unavailable; original project retained');
  if(validated.physicalTerminals&&!globalThis.AdigunPhysicalTerminalWorkspace)throw Error('Physical terminal editor unavailable; original project retained');
  if(validated.schematicLinks&&!globalThis.AdigunNativeSchematicLinkWorkspace)throw Error('Cabinet/schematic association editor unavailable; original project retained');
  try{Module.FS.mkdir('/panelmaster/import');}catch(e){if(!Module.FS.analyzePath('/panelmaster/import').exists)throw e;}
  for(const[name,bytes]of validated.files)if(name!==AdigunNativePackage.CIRCUIT_FILE&&name!==AdigunNativePackage.CONTACT_MODEL_FILE&&name!==AdigunNativePackage.PHYSICAL_TERMINAL_FILE&&name!==AdigunNativePackage.SCHEMATIC_LINK_FILE&&name!==AdigunPlateStorage.FILE&&name!==AdigunAssemblyStorage.FILE&&name!==AdigunNativePackage.MODEL_SOURCE_FILE&&name!==AdigunNativePackage.ID_FILE&&name!==AdigunNativePackage.REPORT_FILE&&name!==AdigunNativePackage.DESIGN_FILE&&name!==AdigunNativePackage.SCHEMATIC_FILE)Module.FS.writeFile('/panelmaster/import/'+name,bytes);
  if(!call('pm_open_project','number',['string'],[validated.assembly]))throw Error('Native engine could not open this assembly');
  if(validated.identities){
   const path='/panelmaster/.adigun-identities-restore.json',raw=new TextEncoder().encode(JSON.stringify(validated.identities));
   if(raw.length>2*1024*1024)throw Error('Instance identity metadata exceeds 2 MiB');
   let restored=false;
   try{Module.FS.writeFile(path,raw);restored=!!call('pm_restore_instance_ids_from_file');}
   finally{if(Module.FS.analyzePath(path).exists)Module.FS.unlink(path);}
   if(!restored)throw Error('Geometry opened but instance identities could not be restored; keep the original saved package');
  }
  await globalThis.AdigunModelSourceWorkspace?.restore(validated.modelSources);
  globalThis.PanelCircuitStudio?.restore(validated.circuit);
  AdigunPlateStorage.restoreBytes(validated.files.get(AdigunPlateStorage.FILE)||null);
  AdigunAssemblyStorage.restoreBytes(validated.files.get(AdigunAssemblyStorage.FILE)||null,validated.identities);
  await globalThis.AdigunSchematicWorkspace?.restoreDocument(validated.schematic);
  globalThis.AdigunNativeSchematicLinkWorkspace?.restore(validated.schematicLinks);
  globalThis.AdigunPhysicalTerminalWorkspace?.restore(validated.physicalTerminals);
  globalThis.AdigunSourceContactWorkspace?.restore(validated.contactModels);
  await AdigunElectricalProject.restoreBytes(validated.files.get(AdigunNativePackage.DESIGN_FILE)||null);
  AdigunBindingInspection.restoreBytes(validated.files.get(AdigunNativePackage.REPORT_FILE)||null);
  status('Native assembly reopened · editable geometry in mm'+(validated.report?' · binding report restored':'')+(validated.design?' · electrical design restored':''));
}
globalThis.PanelNativeFiles = Object.freeze({
 bytes:nativeBytes,
 hasWork:()=>!!call('pm_has_work'),
 restore:bytes=>restoreNative(new Blob([bytes],{type:'application/zip'})),
 validate:async bytes=>AdigunNativePackage.verify(AdigunNativePackage.unpack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)))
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
action('rotate-menu',()=>{const prior=globalThis.PanelPartHistory.capture();status(call('pm_rotate_selected')?'Selected native part rotated 90°':'Select a native part first');globalThis.PanelPartHistory.record(prior);});
action('quick-breaker',()=>$('add-breaker').click());
action('quick-library',()=>$('components').click());
for(const id of ['import-design','export-design','edit-contact-menu','topology-menu','connections-menu','assignment-menu','layout-menu'])$(id).addEventListener('click',()=>close(true));
action('review-menu',()=>$('graph-review').click());
$('canvas').addEventListener('dblclick',()=>{if(Module.cadReady)call('pm_show_panel','number',['number'],[0]);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&Module.cadReady)call('pm_close_panels',null);if(e.target===$('canvas')&&e.key.toLowerCase()==='f'){if(call('pm_fit_key'))e.preventDefault();}});
setInterval(()=>{if(!Module.cadReady)return;try{const view=JSON.parse(call('pm_view_json','string'));if(!Number.isFinite(view.zoom))return;$('view-pill').textContent=`X ${view.x_mm.toFixed(1)}  Y ${view.y_mm.toFixed(1)} mm · ${(100*view.zoom).toFixed(0)}% · ${view.grid_mm} mm ${nativeLabels[nativeLocale].grid}`;document.body.classList.toggle('panel-open',view.panels_open);}catch(e){status(e.message);}},200);

const nativeLabels={
en:{project:'Project ▾',example:'Open empty metal cabinet template','add-breaker':'Place sample 2-pole breaker','save-project':'Download native project ZIP','open-project':'Open native project ZIP',snapshot:'Export geometry JSON','fit-menu':'Fit project to view','grid-menu':'Toggle engineering grid','rotate-menu':'Rotate selected part 90°','trees-menu':'Project trees','hierarchy-menu':'Component hierarchy','extensibles-menu':'DIN rails and ducts','close-menu':'Close native panels',fit:'Fit project (F)',properties:'Properties',components:'Native components',trees:'Project trees',hierarchy:'Component hierarchy',extensibles:'Native DIN rails and ducts','close-panels':'Close native panels','quick-breaker':'Place sample breaker','quick-library':'Open component library',samples:'Native samples',grid:'grid',loading:'Loading native CAD…',canvas:'Native CAD drawing canvas',metrics:'Native viewport measurements'},
de:{project:'Projekt ▾',example:'Leere Metallschrank-Vorlage öffnen','add-breaker':'2-poligen Beispielschalter platzieren','save-project':'Natives Projekt-ZIP herunterladen','open-project':'Natives Projekt-ZIP öffnen',snapshot:'Geometrie als JSON exportieren','fit-menu':'Projekt in Ansicht einpassen','grid-menu':'Technisches Raster umschalten','rotate-menu':'Ausgewähltes Bauteil um90° drehen','trees-menu':'Projektbäume','hierarchy-menu':'Bauteilhierarchie','extensibles-menu':'DIN-Schienen und Kanäle','close-menu':'Native Fenster schließen',fit:'Projekt einpassen (F)',properties:'Eigenschaften',components:'Native Bauteile',trees:'Projektbäume',hierarchy:'Bauteilhierarchie',extensibles:'Native DIN-Schienen und Kanäle','close-panels':'Native Fenster schließen','quick-breaker':'Beispielschalter platzieren','quick-library':'Bauteilbibliothek öffnen',samples:'Native Beispiele',grid:'Raster',loading:'Native CAD wird geladen…',canvas:'Native CAD-Zeichenfläche',metrics:'Messwerte der nativen Ansicht'},
yo:{project:'Iṣẹ́ ▾',example:'Ṣí àpẹẹrẹ àpótí irin òfo','add-breaker':'Gbé àpẹẹrẹ asopọ̀ onípó méjì sílẹ̀','save-project':'Gba ZIP iṣẹ́ CAD gidi','open-project':'Ṣí ZIP iṣẹ́ CAD gidi',snapshot:'Gbé ìwọ̀n àwòrán jáde sí JSON','fit-menu':'Mú iṣẹ́ wọ inú àwòrán','grid-menu':'Yí àwọ̀n iṣẹ́ ẹ̀rọ padà','rotate-menu':'Yí ẹ̀yà tí a yàn ní90°','trees-menu':'Àwọn igi iṣẹ́','hierarchy-menu':'Ìtòlẹ́sẹẹsẹ ẹ̀yà','extensibles-menu':'DIN rail àti ọ̀nà okun','close-menu':'Pa àwọn pánẹ́ẹ̀lì gidi mọ́',fit:'Mú iṣẹ́ wọ àwòrán (F)',properties:'Àwọn ànímọ́',components:'Àwọn ẹ̀yà gidi',trees:'Àwọn igi iṣẹ́',hierarchy:'Ìtòlẹ́sẹẹsẹ ẹ̀yà',extensibles:'DIN rail àti ọ̀nà okun gidi','close-panels':'Pa àwọn pánẹ́ẹ̀lì gidi mọ́','quick-breaker':'Gbé àpẹẹrẹ asopọ̀ sílẹ̀','quick-library':'Ṣí àkójọ ẹ̀yà',samples:'Àwọn àpẹẹrẹ gidi',grid:'àwọ̀n',loading:'CAD gidi ń wọlé…',canvas:'Ààyè àwòrán CAD gidi',metrics:'Àwọn ìwọ̀n àwòrán CAD gidi'},
pcm:{project:'Project ▾',example:'Open empty metal cabinet template','add-breaker':'Place di sample 2-pole breaker','save-project':'Download di native project ZIP','open-project':'Open di native project ZIP',snapshot:'Export di geometry as JSON','fit-menu':'Fit di project for view','grid-menu':'Toggle di engineering grid','rotate-menu':'Rotate di selected part90°','trees-menu':'Project trees','hierarchy-menu':'How di components arrange','extensibles-menu':'DIN rails and ducts','close-menu':'Close di native panels',fit:'Fit di project (F)',properties:'Properties for di part',components:'Native components',trees:'Project trees',hierarchy:'How di components arrange',extensibles:'Native DIN rails and ducts','close-panels':'Close di native panels','quick-breaker':'Place di sample breaker','quick-library':'Open di component library',samples:'Native samples',grid:'grid',loading:'Di native CAD still dey load…',canvas:'Di real native CAD canvas',metrics:'Measurements for di native view'}};
const nativeMessages={en:{},de:{'Native cabinet loaded · mm':'Leerer Metallschrank geladen · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Nativer Beispielschalter platziert · nur Geometrie, kein Hersteller-Nennwert','Native panel package prepared: .mwa + source files':'Natives Panelpaket vorbereitet: .mwa + Quelldateien','Native assembly reopened · editable geometry in mm':'Native Baugruppe erneut geöffnet · bearbeitbare Geometrie in mm','Native project fitted to the available canvas':'Natives Projekt in die Zeichenfläche eingepasst','Selected native part rotated 90°':'Ausgewähltes natives Bauteil um90° gedreht','Select a native part first':'Zuerst ein natives Bauteil auswählen','Native specialist interface: English · panel-only ZIP preview':'Native Fachoberfläche: Englisch · Vorschau für Panel-ZIPs'},yo:{'Native cabinet loaded · mm':'Àpótí irin òfo ti wọlé · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Àpẹẹrẹ asopọ̀ gidi ti dé · ìwọ̀n nìkan, kì í ṣe iye olùpèsè','Native panel package prepared: .mwa + source files':'Àkójọpọ̀ pánẹ́ẹ̀lì gidi ti ṣetán: .mwa àti fáìlì orísun','Native assembly reopened · editable geometry in mm':'A tún ṣí àkójọpọ̀ gidi · ìwọ̀n tó ṣeé ṣàtúnṣe nínú mm','Native project fitted to the available canvas':'A ti mú iṣẹ́ gidi wọ ààyè àwòrán','Selected native part rotated 90°':'A ti yí ẹ̀yà gidi tí a yàn ní90°','Select a native part first':'Yan ẹ̀yà gidi kan kọ́kọ́','Native specialist interface: English · panel-only ZIP preview':'Ojú iṣẹ́ CAD amọ̀ja: Gẹ̀ẹ́sì · àwòkọ ZIP pánẹ́ẹ̀lì'},pcm:{'Native cabinet loaded · mm':'Empty metal cabinet don load · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Di native sample breaker don enter · na geometry only, no vendor rating','Native panel package prepared: .mwa + source files':'Di native panel package don ready: .mwa and source files','Native assembly reopened · editable geometry in mm':'Di real assembly don open again · you fit edit di geometry for mm','Native project fitted to the available canvas':'Di native project don fit di canvas','Selected native part rotated 90°':'Di native part wey you select don rotate90°','Select a native part first':'Select one native part first','Native specialist interface: English · panel-only ZIP preview':'Di specialist native interface na English · panel-only ZIP preview'}};
function nativePreferences(preferences){const lang=preferences.locale;if(!Object.hasOwn(nativeLabels,lang))return;nativeLocale=lang;const t=nativeLabels[lang];document.documentElement.lang=lang;document.documentElement.dataset.theme=preferences.theme==='light'?'light':'dark';$('project-menu').textContent=t.project;for(const id of ['example','add-breaker','save-project','open-project','snapshot','fit-menu','grid-menu','rotate-menu','trees-menu','hierarchy-menu','extensibles-menu','close-menu'])$(id).textContent=t[id];for(const id of ['fit','properties','components','trees','hierarchy','extensibles','close-panels','quick-breaker','quick-library']){$(id).title=t[id];$(id).setAttribute('aria-label',t[id]);}document.querySelector('.native-dock span').textContent=t.samples;document.querySelector('.native-dock').setAttribute('aria-label',t.samples);$('status').textContent=t.loading;$('canvas').setAttribute('aria-label',t.canvas);$('view-pill').setAttribute('aria-label',t.metrics);status(lastNativeStatus);}
window.addEventListener('message',event=>{if(event.source===window.parent&&event.origin===location.origin&&event.data?.kind==='panelmaster-preferences')nativePreferences(event.data);});

window.addEventListener('beforeunload',event=>{if((Module.cadReady&&Module._pm_has_work())||globalThis.AdigunElectricalProject?.exportBytes()){event.preventDefault();event.returnValue='';}});
})();
