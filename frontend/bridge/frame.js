/* Native engine host. Files are local browser downloads/uploads; no account or cloud calls. */
var Module={
 canvas:document.getElementById('canvas'),printErr:console.error,
 onRuntimeInitialized:function(){Module.cadReady=true;document.getElementById('status').hidden=true;document.getElementById('project-menu').disabled=false;window.parent.postMessage({kind:'panelmaster-native-ready'},location.origin);},
 onAbort:function(){const e=document.getElementById('status');e.hidden=false;e.textContent='Native CAD failed. Reload after keeping any downloaded project.';}
};
(function(){
'use strict';
const $=id=>document.getElementById(id),button=$('project-menu'),panel=$('project-actions'),shell=button.parentElement;let timer;
function close(focus=false){clearTimeout(timer);panel.hidden=true;button.setAttribute('aria-expanded','false');if(focus)button.focus();}
button.addEventListener('click',()=>{const was=!panel.hidden;close();if(!was){panel.hidden=false;button.setAttribute('aria-expanded','true');}});
button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();if(panel.hidden)button.click();panel.firstElementChild.focus();}});
shell.addEventListener('pointerenter',()=>clearTimeout(timer));shell.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')timer=setTimeout(()=>{if(!shell.matches(':hover'))close();},180);});
shell.addEventListener('focusout',()=>setTimeout(()=>{if(!shell.contains(document.activeElement))close();},0));
document.addEventListener('pointerdown',e=>{if(!shell.contains(e.target))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close(true);});
panel.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const list=[...panel.children],i=list.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?list.length-1:(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;list[n].focus();}});
let nativeLocale='en',lastNativeStatus=$('action-status').textContent;function status(message){lastNativeStatus=message;$('action-status').textContent=nativeMessages[nativeLocale]?.[message]||message;}
function call(name,type='number',types=[],args=[]){if(!Module.cadReady)throw Error('Native CAD is not ready');return Module.ccall(name,type,types,args);}
function download(bytes,type,name){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function action(id,fn){$(id).addEventListener('click',()=>{close(true);try{fn();}catch(e){status(e.message);}});}
action('example',()=>status(call('pm_load_example')?'Native cabinet loaded · mm':'Example not loaded: drawing may already be open'));
action('add-breaker',()=>status(call('pm_add_breaker')?'Native sample breaker placed · physical geometry only, no vendor rating':'Open a native panel before placing the sample breaker'));
action('snapshot',()=>download(call('pm_snapshot','string'),'application/json','adigunpanelmaster-geometry.json'));
action('save-project',()=>{
 const directory=call('pm_save_project','string');if(!directory)throw Error('Panel-only ZIP requires an open panel without attached drawings, title blocks or images');
 const files=new Map();for(const name of Module.FS.readdir(directory)){if(name==='.'||name==='..')continue;files.set(name,Module.FS.readFile(directory+'/'+name));}
 // Use the same guards before export and import, so an unsupported project is
 // never presented as a successfully restorable package.
 AdigunNativePackage.validate(files);const bytes=AdigunNativePackage.pack(files);
 download(bytes,'application/zip','adigunpanelmaster-project.zip');status('Native panel package prepared: .mwa + source files');
});
action('open-project',()=>{if(call('pm_has_work'))throw Error('Current drawing retained. Open the saved ZIP in a fresh Studio tab.');$('open-file').click();});
$('open-file').addEventListener('change',async()=>{
 const file=$('open-file').files[0];if(!file)return;
 try{
  if(file.size>16*1024*1024+32768)throw Error('Native package exceeds 16 MiB');
  if(call('pm_has_work'))throw Error('Current drawing retained. Use a fresh Studio tab.');
  const validated=AdigunNativePackage.validate(AdigunNativePackage.unpack(await file.arrayBuffer()));
  try{Module.FS.mkdir('/panelmaster/import');}catch(e){if(!Module.FS.analyzePath('/panelmaster/import').exists)throw e;}
  for(const[name,bytes]of validated.files)Module.FS.writeFile('/panelmaster/import/'+name,bytes);
  if(!call('pm_open_project','number',['string'],[validated.assembly]))throw Error('Native engine could not open this assembly');
  status('Native assembly reopened · editable geometry in mm');
 }catch(e){status(e.message);}finally{$('open-file').value='';}
});

const nativeLabels={
en:{project:'Project ▾',example:'Open native cabinet example','add-breaker':'Place sample 2-pole breaker','save-project':'Download native project ZIP','open-project':'Open native project ZIP',snapshot:'Export geometry JSON','move-selected':'Move selected component',hint:'Select a component first. Values use the original native model.',x:'X (mm)',y:'Y (mm)',angle:'Rotation (degrees)',apply:'Apply native transform',close:'Close',selection:'Select a native component before moving it.',loading:'Loading native CAD…'},
de:{project:'Projekt ▾',example:'Natives Schaltschrankbeispiel öffnen','add-breaker':'2-poligen Beispielschalter platzieren','save-project':'Natives Projekt-ZIP herunterladen','open-project':'Natives Projekt-ZIP öffnen',snapshot:'Geometrie als JSON exportieren','move-selected':'Ausgewähltes Bauteil verschieben',hint:'Zuerst ein Bauteil auswählen. Die Werte verwenden das originale native Modell.',x:'X (mm)',y:'Y (mm)',angle:'Drehung (Grad)',apply:'Native Transformation anwenden',close:'Schließen',selection:'Vor dem Verschieben ein natives Bauteil auswählen.',loading:'Native CAD wird geladen…'},
yo:{project:'Iṣẹ́ ▾',example:'Ṣí àpẹẹrẹ pánẹ́ẹ̀lì gidi','add-breaker':'Gbé àpẹẹrẹ asopọ̀ onípó méjì sílẹ̀','save-project':'Gba ZIP iṣẹ́ CAD gidi','open-project':'Ṣí ZIP iṣẹ́ CAD gidi',snapshot:'Gbé ìwọ̀n àwòrán jáde sí JSON','move-selected':'Gbé ẹ̀yà tí a yàn',hint:'Yan ẹ̀yà kan kọ́kọ́. Àwọn iye ń lo àwòṣe gidi atilẹba.',x:'X (mm)',y:'Y (mm)',angle:'Ìyípo (ìwọ̀n igun)',apply:'Lo ìyípadà àwòṣe gidi',close:'Pa mọ́',selection:'Yan ẹ̀yà CAD gidi kí o tó gbé e.',loading:'CAD gidi ń wọlé…'},
pcm:{project:'Project ▾',example:'Open di real cabinet example','add-breaker':'Place di sample 2-pole breaker','save-project':'Download di native project ZIP','open-project':'Open di native project ZIP',snapshot:'Export di geometry as JSON','move-selected':'Move di component wey you select',hint:'Select one component first. Di values dey use di original native model.',x:'X (mm)',y:'Y (mm)',angle:'Rotation (degrees)',apply:'Apply di native movement',close:'Close',selection:'Select one native component before you move am.',loading:'Di native CAD still dey load…'}};
const nativeMessages={en:{},de:{'Native cabinet loaded · mm':'Natives Schaltschrankbeispiel geladen · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Nativer Beispielschalter platziert · nur Geometrie, kein Hersteller-Nennwert','Native panel package prepared: .mwa + source files':'Natives Panelpaket vorbereitet: .mwa + Quelldateien','Native assembly reopened · editable geometry in mm':'Native Baugruppe erneut geöffnet · bearbeitbare Geometrie in mm','Native component moved · mm':'Natives Bauteil verschoben · mm'},yo:{'Native cabinet loaded · mm':'Àpẹẹrẹ pánẹ́ẹ̀lì gidi ti wọlé · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Àpẹẹrẹ asopọ̀ gidi ti dé · ìwọ̀n nìkan, kì í ṣe iye olùpèsè','Native panel package prepared: .mwa + source files':'Àkójọpọ̀ pánẹ́ẹ̀lì gidi ti ṣetán: .mwa àti fáìlì orísun','Native assembly reopened · editable geometry in mm':'A tún ṣí àkójọpọ̀ gidi · ìwọ̀n tó ṣeé ṣàtúnṣe nínú mm','Native component moved · mm':'A ti gbé ẹ̀yà gidi · mm'},pcm:{'Native cabinet loaded · mm':'Di real cabinet don load · mm','Native sample breaker placed · physical geometry only, no vendor rating':'Di native sample breaker don enter · na geometry only, no vendor rating','Native panel package prepared: .mwa + source files':'Di native panel package don ready: .mwa and source files','Native assembly reopened · editable geometry in mm':'Di real assembly don open again · you fit edit di geometry for mm','Native component moved · mm':'Di native component don move · mm'}};
nativeMessages.de['Native specialist interface: English · panel-only ZIP preview']='Native Fachoberfläche: Englisch · Vorschau für Panel-ZIPs';nativeMessages.yo['Native specialist interface: English · panel-only ZIP preview']='Ojú iṣẹ́ CAD amọ̀ja: Gẹ̀ẹ́sì · àwòkọ ZIP pánẹ́ẹ̀lì';nativeMessages.pcm['Native specialist interface: English · panel-only ZIP preview']='Di specialist native interface na English · panel-only ZIP preview';
function nativePreferences(preferences){const lang=preferences.locale;if(!Object.hasOwn(nativeLabels,lang))return;nativeLocale=lang;document.documentElement.lang=lang;document.documentElement.dataset.theme=preferences.theme==='light'?'light':'dark';const t=nativeLabels[lang];$('project-menu').textContent=t.project;for(const id of ['example','add-breaker','save-project','open-project','snapshot','move-selected'])$(id).textContent=t[id];$('native-transform-title').textContent=t['move-selected'];$('native-transform-hint').textContent=t.hint;for(const key of ['x','y','angle'])$('native-'+key+'-label').textContent=t[key];$('native-transform-apply').textContent=t.apply;$('native-transform-close').textContent=t.close;$('status').textContent=t.loading;status(lastNativeStatus);}
window.addEventListener('message',event=>{if(event.source===window.parent&&event.origin===location.origin&&event.data?.kind==='panelmaster-preferences')nativePreferences(event.data);});
const transform=$('native-transform');action('move-selected',()=>{$('native-transform-error').textContent='';transform.showModal();});$('native-transform-close').addEventListener('click',()=>transform.close());transform.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();transform.close();}},true);$('native-transform-form').addEventListener('submit',event=>{event.preventDefault();const values=['x','y','angle'].map(k=>Number($('native-'+k).value));if(!values.every(Number.isFinite)||!call('pm_move_selected','number',['number','number','number'],values)){$('native-transform-error').textContent=nativeLabels[nativeLocale].selection;return;}status('Native component moved · mm');transform.close();$('canvas').focus();});

window.addEventListener('beforeunload',event=>{if(Module.cadReady&&Module._pm_has_work()){event.preventDefault();event.returnValue='';}});
})();
