/* Author a standard native template and empty assembly in the editor filesystem.
   Each door face is an independent editable surface, in millimetres. */
(function(){
'use strict';
const byId=id=>document.getElementById(id);
const run=(name,...args)=>Module.ccall(name,'number',args.map(x=>typeof x),args);
const read=name=>JSON.parse(Module.ccall(name,'string',[],[]));
const sizes=[[600,800],[800,1200],[1200,1600],[600,900],[300,300],[450,550]];
const copy={
 en:'Wall cabinet|Floor-standing|Double-door|Outdoor|Junction box|Mounting plate|Width|Height|DIN rails|Cable ducts|Breaker and relay|Door selector|Insert cabinet|Door outside|Door inside|Surface|Could not finish. Check the current layout.|Starter kit|Flange',
 de:'Wandschrank|Standschrank|Doppeltür|Außenschrank|Abzweigdose|Montageplatte|Breite|Höhe|DIN-Schienen|Kabelkanäle|Schutzschalter und Relais|Türwahlschalter|Schrank einfügen|Tür außen|Tür innen|Fläche|Vorgang unvollständig. Aufbau prüfen.|Startausstattung|Flansch',
 yo:'Àpótí ògiri|Àpótí ilẹ̀|Ilẹ̀kùn méjì|Àpótí òde|Àpótí ìsopọ̀|Pẹlẹbẹ ìsopọ̀|Ìbú|Gíga|Ọ̀pá DIN|Ọ̀nà okùn|Olùjá àyíká àti relé|Yíyan lórí ilẹ̀kùn|Fi àpótí sí i|Òde ilẹ̀kùn|Inú ilẹ̀kùn|Ojú|Ṣàyẹ̀wò ìṣètò. Iṣẹ́ kò parí.|Ohun èlò ìbẹ̀rẹ̀|Flange',
 pcm:'Wall cabinet|Standing cabinet|Two doors|Outdoor box|Junction box|Mounting plate|Width|Height|DIN rails|Wire ducts|Breaker and relay|Door selector|Put cabinet|Door outside|Door inside|Surface|E no finish. Check di layout.|Starter kit|Flange'
};
const words=()=> (copy[document.documentElement.lang]||copy.en).split('|');
function surface(name,width,height){
 const x=width/2,y=height/2;
 return {name,width,height,anchors:[],skin:{points:[{x:-x,y:-y},{x,y:-y},{x,y},{x:-x,y}],LOD:[{zoom:0,lines:[0,1,2,3].map(A=>({A,B:(A+1)%4}))}]}};
}
function insert(kind,w,h,kit){
 if(run('pm_has_work')||![w,h].every(n=>Number.isInteger(n)&&n>=250&&n<=3000))return false;
 const inset=kind===5?0:40, pw=w-inset,ph=h-inset;
 const surfaces=[surface('MountingPanel_0',pw,ph)];
 if(kind!==5)for(let i=0;i<(kind===2?2:1);i++){
  const width=kind===2?w/2:w;
  surfaces.push(surface('DoorFrontView_'+i,width,h),surface('DoorBackView_'+i,width,h));
 }
 const fs=Module.FS,path='/panelmaster/import/';
 if(!fs.analyzePath('/panelmaster/import').exists)fs.mkdir('/panelmaster/import');
 const template='PanelMaster_'+kind+'_'+w+'x'+h+'.mwt';
 fs.writeFile(path+template,JSON.stringify({version:0,surfaces}));
 fs.writeFile(path+'Cabinet.mwa',JSON.stringify({version:1,template,title_blocks:[],main_document:{width:420,height:297,pages:[]},surface_trees:surfaces.map(({name})=>({name,anchors:[],anchors_constraints:[],annotations:[],surfaces:[]}))}));
 if(!run('pm_open_project','Cabinet.mwa'))return false;
 if(!run('pm_activate_cabinet_view',0))return false;
 if(kit[1])for(const x of [20-pw/2,pw/2-20])if(!run('pm_add_extensible',1,x,15-ph/2,x,ph/2-15))return false;
 if(kit[0]||kit[2]){
  const span=pw/2-40;
  if(!run('pm_add_extensible',0,-span,0,span,0))return false;
  const rail=read('pm_layout_state').selected_uuid;
  if(kit[2])for(const i of [0,1]){
   if(!run('pm_select_instance',rail)||!run('pm_place_catalog',i)||!run('pm_move_selected',i?25:-25,0,0))return false;
  }
 }
 if(kit[3]&&kind!==5){
  if(!run('pm_activate_cabinet_view',1)||!run('pm_place_catalog',2))return false;
 }
 return !!run('pm_activate_cabinet_view',0);
}
const picker=document.createElement('select');
picker.id='cabinet-face';picker.hidden=true;
const outlines=document.createElement('button');
outlines.id='door-outlines';
outlines.className='tool-icon';
outlines.hidden=true;
outlines.textContent='◫';
outlines.onclick=()=>{
 const enabled=run('pm_door_outlines',Number(outlines.getAttribute('aria-pressed')!=='true'));
 outlines.setAttribute('aria-pressed',String(!!enabled));
 byId('canvas').focus();
};
byId('fit').before(picker,outlines);
function refresh(){
 if(!globalThis.Module?.cadReady||!run('pm_has_work'))return;
 const t=words(),model=read('pm_snapshot'),layout=read('pm_layout_state');
 picker.replaceChildren();picker.setAttribute('aria-label',t[15]);
 for(const tree of model.trees){
  const name=tree.surfaces[0]?.name||'',idx=name.startsWith('MountingPanel')?5:name.startsWith('DoorFront')?13:name.startsWith('DoorBack')?14:name.startsWith('Flange')?18:15;
  const side=model.trees.length===5&&[13,14].includes(idx)?' '+Math.ceil(tree.tree_index/2):'';
  picker.add(new Option(t[idx]+side+' · '+tree.width_mm+' × '+tree.height_mm+' mm',tree.tree_index));
 }
 picker.value=layout.active_tree;picker.hidden=false;
 const labels={en:'Door cutouts · cyan on this face, gold on reverse',de:'Türausschnitte · Cyan auf dieser Seite, Gold auf der Rückseite',yo:'Ihò ilẹ̀kùn · aláwọ̀ búlúù níbí, wúrà ní ẹ̀yìn',pcm:'Door openings · blue for dis side, gold for back'};
 outlines.hidden=!Module._pm_door_outlines||!/^Door(Front|Back)View_/.test(model.trees[layout.active_tree]?.surfaces[0]?.name||'');
 outlines.title=labels[document.documentElement.lang]||labels.en;
 outlines.setAttribute('aria-label',outlines.title);
 if(!outlines.hidden)outlines.setAttribute('aria-pressed',String(!!run('pm_door_outlines',-1)));
}
picker.onchange=()=>{
 globalThis.AdigunPanelCoordinator?.activate(null);
 run('pm_close_panels');
 if(!run('pm_activate_cabinet_view',Number(picker.value)))byId('action-status').textContent=words()[16];
 refresh();byId('canvas').focus();
};
new MutationObserver(records=>{
 if(records.some(r=>r.oldValue?.split(' ').includes('start-empty')!==document.body.classList.contains('start-empty')))refresh();
}).observe(document.body,{attributes:true,attributeOldValue:true,attributeFilter:['class']});
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
document.addEventListener('click',e=>{if(e.target.closest('[id^=cabinet-view-]'))refresh()});
let kind=1;
function build(container){
 const t=words(),form=document.createElement('form');form.id='cabinet-builder';
 form.innerHTML='<div class="presets"></div><div class="dimensions"></div><fieldset><legend>'+t[17]+'</legend></fieldset><button type="submit">'+t[12]+'</button>';
 const fields=[6,7].map(i=>{
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='number';input.min=250;input.max=3000;input.required=true;
  label.append(t[i]+' (mm)',input);form.querySelector('.dimensions').append(label);return input;
 });
 const checks=[8,9,10,11].map(i=>{
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';
  label.append(input,t[i]);form.querySelector('fieldset').append(label);return input;
 });
 checks[2].onchange=()=>{if(checks[2].checked)checks[0].checked=true};
 checks[0].onchange=()=>{if(!checks[0].checked)checks[2].checked=false};
 const paths=['M9 10h2','M5 22v-2m10 2v-2','M10 3v17M7 11h6','M0 3L10 0l10 3M5 16h10','M5 6h1m8 0h1M5 17h1m8 0h1','M5 5h10v13H5Z'];
 sizes.forEach((size,i)=>{
  const b=document.createElement('button');b.type='button';
  b.innerHTML='<svg width="26" height="26" viewBox="0 0 20 23" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2" y="3" width="16" height="17" rx="1"/><path d="'+paths[i]+'"/></svg>';
  b.append(t[i]);form.querySelector('.presets').append(b);
  b.onclick=()=>{kind=i;fields.forEach((field,j)=>field.value=size[j]);checks[3].disabled=i===5;if(i===5)checks[3].checked=false;form.querySelectorAll('.presets button').forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))};
 });
 form.querySelectorAll('.presets button')[kind].click();
 form.onsubmit=e=>{
  e.preventDefault();
  try{
   if(!insert(kind,...fields.map(f=>f.valueAsNumber),checks.map(c=>c.checked)))throw Error();
   globalThis.AdigunStarter.close(false);refresh();byId('canvas').focus();
  }catch{byId('starter-result').textContent=t[16];refresh()}
 };
 container.prepend(form);
}
globalThis.PanelCabinet={build,refresh};
})();
