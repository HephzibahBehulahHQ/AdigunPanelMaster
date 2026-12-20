/* MultiEditor-style inspector; all edits operate on the original native model. */
(function(){'use strict';
const $=id=>document.getElementById(id),canvas=$('canvas');
const words={
 en:{title:'Properties',empty:'Select a component to edit its properties.',name:'Designator',x:'X · mm',y:'Y · mm',rotation:'Rotation · °',width:'Width · mm',height:'Height · mm',apply:'Apply changes',advanced:'Native constraints…',resize:'Resize Properties with the handle or arrow keys',collapse:'Collapse Properties',open:'‹ Properties',saved:'Component properties updated · mm',error:'The native model rejected this edit. Your geometry is retained.',scope:'Source dimensions are preserved. Electrical terminals require a verified model.'},
 de:{title:'Eigenschaften',empty:'Bauteil auswählen, um seine Eigenschaften zu bearbeiten.',name:'Kennzeichen',x:'X · mm',y:'Y · mm',rotation:'Drehung · °',width:'Breite · mm',height:'Höhe · mm',apply:'Änderungen übernehmen',advanced:'Native Abhängigkeiten…',resize:'Eigenschaften am Griff oder mit Pfeiltasten skalieren',collapse:'Eigenschaften einklappen',open:'‹ Eigenschaften',saved:'Bauteileigenschaften aktualisiert · mm',error:'Das native Modell hat diese Änderung abgelehnt. Die Geometrie bleibt erhalten.',scope:'Quellmaße bleiben erhalten. Elektrische Anschlüsse benötigen ein geprüftes Modell.'},
 yo:{title:'Àwọn ànímọ́',empty:'Yan ẹ̀yà láti ṣàtúnṣe àwọn ànímọ́ rẹ̀.',name:'Orúkọ ẹ̀yà',x:'X · mm',y:'Y · mm',rotation:'Yíyí · °',width:'Ìbú · mm',height:'Gíga · mm',apply:'Fi àtúnṣe sílẹ̀',advanced:'Àwọn ìdè CAD…',resize:'Yí ìwọ̀n padà pẹ̀lú ọwọ́ ìṣàkóso tàbí bọ́tìnì ọfà',collapse:'Pa àwọn ànímọ́ mọ́',open:'‹ Àwọn ànímọ́',saved:'A ti ṣàtúnṣe àwọn ànímọ́ ẹ̀yà · mm',error:'CAD kò gba àtúnṣe yìí. A pa àwòrán rẹ mọ́.',scope:'A pa ìwọ̀n orísun mọ́. Àwọn tẹ́mínà iná nílò àwòṣe tí a ti ṣàyẹ̀wò.'},
 pcm:{title:'Part properties',empty:'Select component to edit im properties.',name:'Part name',x:'X · mm',y:'Y · mm',rotation:'Turn · °',width:'Width · mm',height:'Height · mm',apply:'Apply changes',advanced:'Native constraints…',resize:'Resize Properties with di handle or arrow keys',collapse:'Fold Properties',open:'‹ Properties',saved:'Part properties don update · mm',error:'Di native model reject dis edit. Your geometry still dey.',scope:'Source sizes no change. Electrical terminals need verified model.'}
};
let locale='en',last='',suppressed=false,drag=null,dirty=false,selected=null;
const panel=document.createElement('form');panel.id='propertyPanel';panel.hidden=true;panel.setAttribute('aria-labelledby','propertyPanelTitle');panel.innerHTML='<header><strong id="propertyPanelTitle"></strong><button id="collapseProperties" type="button">›</button></header><div id="propertyFields"><p id="propertyEmpty"></p><fieldset><div class="property-grid"></div><p id="propertySource"></p><button id="propertyApply" type="submit"></button></fieldset><button id="propertyAdvanced" type="button"></button><p id="propertyScope"></p><output id="propertyFeedback" role="status"></output></div><button id="resizeProperties" type="button">⤡</button>';
const launcher=document.createElement('button');launcher.type='button';launcher.id='showProperties';launcher.setAttribute('aria-controls',panel.id);launcher.setAttribute('aria-expanded','false');document.body.append(panel,launcher);
for(const key of ['name','x','y','rotation','width','height']){const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input');span.dataset.label=key;input.name=key;input.id='property-'+key;input.type=key==='name'?'text':'number';if(key==='name'){input.required=true;input.maxLength=128;}else{input.step='any';input.min=key==='rotation'?'-360000':'-1000000';input.max=key==='rotation'?'360000':'1000000';input.required=true;}input.readOnly=['width','height'].includes(key);label.append(span,input);panel.querySelector('.property-grid').append(label);}
panel.querySelector('fieldset').hidden=true;$('propertyAdvanced').disabled=true;
const call=(name,type='number',types=[],args=[])=>Module.ccall(name,type,types,args);
function read(){return JSON.parse(call('pm_edit_selection','string'));}
function clamp(){if(panel.hidden)return;const box=panel.getBoundingClientRect();const top=innerHeight<420?74:168,bottom=innerHeight-100;panel.style.maxHeight=Math.max(100,bottom-top)+'px';panel.style.maxWidth=Math.max(180,innerWidth-24)+'px';if(panel.dataset.moved){panel.style.left=Math.max(8,Math.min(innerWidth-box.width-8,box.x))+'px';panel.style.top=Math.max(top,Math.min(bottom-Math.min(box.height,bottom-top),box.y))+'px';}}
function open(){document.body.classList.add('inspector-open');globalThis.AdigunPanelCoordinator?.activate(null,{keepComponentLibrary:true});if(innerWidth<700)globalThis.AdigunStarter?.close(false);suppressed=false;panel.hidden=false;launcher.hidden=true;launcher.setAttribute('aria-expanded','true');if(Module?.cadReady)call('pm_close_panels',null);refresh();clamp();}
function close(focus=false){document.body.classList.remove('inspector-open');suppressed=true;panel.hidden=true;launcher.hidden=false;launcher.setAttribute('aria-expanded','false');if(focus)launcher.focus();}
function refresh(force=false){if(!globalThis.Module?.cadReady)return;try{const next=read(),id=next?.uuid||'';if(id!==last){$('propertyFeedback').textContent='';last=id;dirty=false;if(id&&!suppressed&&innerWidth>=1000&&innerHeight>=500&&!document.body.classList.contains('menu-open')&&![...document.querySelectorAll('.graph-review:not([hidden])')].some(p=>!(p.id==='starter-panel'&&p.dataset.mode==='components'))){panel.hidden=false;launcher.hidden=true;launcher.setAttribute('aria-expanded','true');}force=true;}if(force)lengthFields(next);selected=next;$('propertyEmpty').hidden=!!next;panel.querySelector('fieldset').hidden=!next;$('propertyAdvanced').disabled=!call('pm_has_work');globalThis.AdigunNativeSchematicLinkWorkspace?.updateNative(next);if(!next)return;if(dirty&&!force)return;for(const key of ['name','x','y','rotation','width','height']){const input=panel.elements.namedItem(key),value=next[key];if(document.activeElement!==input||force)input.value=typeof value==='number'?String(Number(value.toFixed(5))):value;}$('propertySource').textContent=next.id;}catch{}}
function prefs(){locale=Object.hasOwn(words,document.documentElement.lang)?document.documentElement.lang:'en';const t=words[locale];$('propertyPanelTitle').textContent=t.title;$('propertyEmpty').textContent=t.empty;$('propertyApply').textContent=t.apply;$('propertyAdvanced').textContent=t.advanced;$('propertyScope').textContent=t.scope;$('resizeProperties').title=t.resize;$('resizeProperties').setAttribute('aria-label',t.resize);$('collapseProperties').title=t.collapse;$('collapseProperties').setAttribute('aria-label',t.collapse);launcher.textContent=t.open;for(const span of panel.querySelectorAll('[data-label]'))span.textContent=t[span.dataset.label];panel.lang=locale;lengthFields(selected);}
// A different catalogue item gets a fresh identity. Never transfer terminal
// associations, change a supplier footprint or delete a device to test fit.
const swaps={
 en:['Replace device','Breaker · 2P','Relay','Start','Stop','Reset','Pilot light','Apply edits first, check clearance and remove any links.'],
 de:['Gerät ersetzen','Schutzschalter · 2P','Relais','Start','Stopp','Reset','Leuchtmelder','Änderungen übernehmen, Platz prüfen und Verknüpfungen lösen.'],
 yo:['Rọ́pò ẹ̀yà','Olùdá iná dúró · 2P','Rílè','Bẹ̀rẹ̀','Dúró','Tún bẹ̀rẹ̀','Atọ́ka iná','Fìdí àtúnṣe múlẹ̀, ṣàyẹ̀wò àyè kí o sì yọ ìbáṣepọ̀.'],
 pcm:['Replace device','Breaker · 2P','Relay','Start','Stop','Reset','Pilot light','Apply changes first, check space and remove links.']
};
const models=['Breaker2P','Relay','PM_Start_22','PM_Stop_22','PM_Reset_22','PM_Pilot_22'];
const replacements=document.createElement('select'),swap=document.createElement('button');
swap.type='button';swap.id='replace-part';replacements.id='replace-model';
$('propertyApply').after(replacements,swap);
function swapOptions(part){
 const current=models.indexOf(part?.id),text=swaps[locale];
 swap.hidden=replacements.hidden=current<0;
 swap.textContent=text[0];replacements.setAttribute('aria-label',text[0]);
 replacements.replaceChildren();
 if(current>=0)models.forEach((id,i)=>{
  if(i!==current&&(i<2)===(current<2))replacements.add(new Option(text[i+1],i));
 });
}
function extent(w,h,rotation){
 const radians=rotation*Math.PI/180,c=Math.abs(Math.cos(radians)),s=Math.abs(Math.sin(radians));
 return [(w*c+h*s)/2,(w*s+h*c)/2];
}
function fits(part,tree,prior,parent){
 const [x,y]=extent(part.width,part.height,part.rotation);
 if(Math.abs(part.x)+x>tree.width_mm/2||Math.abs(part.y)+y>tree.height_mm/2)return false;
 if(parent){
  const [axis,a,b]=parent.anchors;
  if(!a||!b||axis.type!==0||part.x-x<a.value_mm||part.x+x>b.value_mm)return false;
 }
 return !tree.surfaces.slice(1).some(other=>{
  if([prior.name,parent?.name].includes(other.name))return false;
  const [w,h]=extent(other.width_mm,other.height_mm,other.rotation_deg);
  return Math.abs(part.x-other.x_mm)<w+x-.001&&Math.abs(part.y-other.y_mm)<h+y-.001;
 });
}
swap.onclick=()=>{
 const doNative=(fn,...args)=>call(fn,'number',args.map(v=>typeof v),args);
 const json=fn=>JSON.parse(call(fn,'string'));
 const old=read(),layout=json('pm_layout_state'),index=Number(replacements.value);
 const row=layout.instances.find(i=>i.uuid===old?.uuid);
 const parent=layout.instances.find(i=>i.uuid===row?.parent_uuid);
 const reject=()=>{$('propertyFeedback').textContent=swaps[locale][7]};
 if(!row||old.uuid!==selected?.uuid||dirty||row.anchors.length||replacements.selectedIndex<0||
    layout.instances.some(i=>i.parent_uuid===old.uuid)||
    (row.parent_uuid&&parent?.catalog_id!=='DinRiel')||
    globalThis.AdigunElectricalProject?.getDesign()?.bindings.bindings.some(b=>b.instance_uuid===old.uuid)||
    globalThis.AdigunNativeSchematicLinkWorkspace?.snapshot()?.links.some(b=>b.native_uuid===old.uuid)||
    globalThis.AdigunPhysicalTerminalWorkspace?.snapshot()?.terminals?.some(t=>t.native_uuid===old.uuid)||
    globalThis.AdigunSourceContactWorkspace?.snapshot()?.models?.some(m=>m.native_uuid===old.uuid))return reject();
 const tree=json('pm_snapshot').trees[row.tree_index];
 if(parent&&!doNative('pm_select_instance',parent.uuid))return reject();
 const loaded=doNative('pm_place_catalog',index<2?index:index+2);
 const fresh=read();
 if(!loaded||!fresh||layout.instances.some(i=>i.uuid===fresh.uuid)){
  doNative('pm_select_instance',old.uuid);return reject();
 }
 const positioned=()=>{
  const pose=read(),placed=json('pm_layout_state').instances.find(i=>i.uuid===fresh.uuid);
  return pose?.uuid===fresh.uuid&&placed?.parent_uuid===row.parent_uuid&&placed.tree_index===row.tree_index&&
   Math.abs(pose.x-old.x)<.001&&Math.abs(pose.y-old.y)<.001&&Math.abs((pose.rotation-old.rotation)%360)<.001;
 };
 if(fresh.id!==models[index]||!fits({...fresh,x:old.x,y:old.y,rotation:old.rotation},tree,old,parent)||
    !doNative('pm_move_selected',old.x,old.y,old.rotation)||!positioned()||
    !doNative('pm_select_instance',old.uuid)||!doNative('pm_delete_selected')){
  if(doNative('pm_select_instance',fresh.uuid))doNative('pm_delete_selected');
  doNative('pm_select_instance',old.uuid);return reject();
 }
 doNative('pm_select_instance',fresh.uuid);
 doNative('pm_rename_selected',old.name);
 globalThis.AdigunAssemblyStorage?.reconcile(json('pm_instance_ids'));
 refresh(true);canvas.focus();
};
function lengthFields(next){
 swapOptions(next);
 const editable=['DinRiel','WireDuct_25mm','CableTray_50mm'].includes(next?.id);
 $('property-width').readOnly=!editable;
 $('property-width').min=editable?'1':'0';
 $('property-rotation').readOnly=editable;
 panel.querySelector('[data-label="width"]').textContent=editable?
  ({en:'Length',de:'Länge',yo:'Gígùn',pcm:'Length'})[locale]+' · mm':words[locale].width;
}
function editSpan(prior,name,x,y){
 const length=$('property-width').valueAsNumber;
 if(!Number.isFinite(length)||length<1||length>100000||!name)return false;
 const horizontal=prior.ends[1]===prior.ends[3],half=length/2;
 const ends=horizontal?[x-half,y,x+half,y]:[x,y-half,x,y+half];
 const layout=JSON.parse(call('pm_layout_state','string'));
 const tree=JSON.parse(call('pm_snapshot','string')).trees[prior.tree];
 if(!tree||Math.abs(x)+(horizontal?half:selected.height/2)>tree.width_mm/2+.001||
    Math.abs(y)+(horizontal?selected.height/2:half)>tree.height_mm/2+.001)return false;
 // Child coordinates are relative to the rail centre. Do not trim a rail
 // across a device mounted on it, including a rotated device.
 for(const row of layout.instances.filter(i=>i.parent_uuid===prior.uuid)){
  const part=tree.surfaces.find(s=>s.name===row.name);
  if(!part)return false;
  const angle=(part.rotation_deg-selected.rotation)*Math.PI/180;
  const radius=(Math.abs(Math.cos(angle))*part.width_mm+Math.abs(Math.sin(angle))*part.height_mm)/2;
  if(Math.abs(horizontal?part.x_mm-selected.x:part.y_mm-selected.y)+radius>half+.001)return false;
 }
 const resize=points=>call('pm_resize_extensible','number',points.map(()=> 'number'),points);
 if(!resize(ends))return false;
 if(name!==prior.name&&!call('pm_rename_selected','number',['string'],[name])){
  resize(prior.ends);return false;
 }
 return true;
}
panel.addEventListener('input',e=>{if(e.target!==replacements)dirty=true;});
panel.addEventListener('submit',e=>{
 e.preventDefault();
 if(!selected||!panel.reportValidity())return;
 const values=['x','y','rotation'].map(key=>panel.elements.namedItem(key).valueAsNumber);
 if(values.some(n=>!Number.isFinite(n)))return;
 const prior=globalThis.PanelPartHistory.capture(),name=panel.elements.namedItem('name').value.trim();
 const ok=prior?.uuid===selected.uuid&&prior.ends?editSpan(prior,name,...values):
  call('pm_edit_properties','number',['string','string','number','number','number'],[selected.uuid,name,...values]);
 dirty=!ok;
 if(ok){globalThis.PanelPartHistory.record(prior);refresh(true);}
 $('propertyFeedback').textContent=words[locale][ok?'saved':'error'];
});
$('collapseProperties').onclick=()=>close(true);launcher.onclick=()=>{open();$('collapseProperties').focus();};$('propertyAdvanced').onclick=()=>{close();call('pm_show_panel','number',['number'],[0]);canvas.focus();};
// Drag only the header, never steal text selection or field editing. Resize is native CSS.
panel.querySelector('header').addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;const box=panel.getBoundingClientRect();drag={x:e.clientX-box.x,y:e.clientY-box.y};panel.dataset.moved='true';panel.style.right='auto';panel.style.left=box.x+'px';panel.style.top=box.y+'px';e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();});
panel.querySelector('header').addEventListener('pointermove',e=>{if(!drag)return;panel.style.left=(e.clientX-drag.x)+'px';panel.style.top=(e.clientY-drag.y)+'px';clamp();});for(const type of ['pointerup','pointercancel','lostpointercapture'])panel.querySelector('header').addEventListener(type,()=>{drag=null;});
// An explicit pointer/keyboard grip works in Chromium and WebKit alike.
let resizing=null;const grip=$('resizeProperties');
function size(width,height){const box=panel.getBoundingClientRect();panel.dataset.moved='true';panel.style.right='auto';panel.style.left=box.x+'px';panel.style.top=box.y+'px';panel.style.width=Math.max(220,Math.min(innerWidth-24,width))+'px';panel.style.height=Math.max(innerHeight<420?80:180,height)+'px';clamp();}
grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;const box=panel.getBoundingClientRect();resizing={x:e.clientX,y:e.clientY,width:box.width,height:box.height};grip.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();});
grip.addEventListener('pointermove',e=>{if(!resizing)return;size(resizing.width+e.clientX-resizing.x,resizing.height+e.clientY-resizing.y);e.preventDefault();e.stopPropagation();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,()=>{resizing=null;});
grip.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;const box=panel.getBoundingClientRect();size(box.width+(e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0),box.height+(e.key==='ArrowDown'?10:e.key==='ArrowUp'?-10:0));e.preventDefault();e.stopPropagation();});
function intercept(e){const button=e.target.closest?.('#properties');if(!button)return;e.preventDefault();e.stopImmediatePropagation();open();}
document.addEventListener('click',intercept,true);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close();});canvas.addEventListener('dblclick',e=>{e.stopImmediatePropagation();open();},true);
document.addEventListener('click',e=>{if(e.target.closest?.('#close-panels,#close-menu,#trees,#hierarchy,#extensibles'))close();},true);
// Inputs belong to the inspector; shortcuts must not rotate/delete CAD while typing.
panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);}e.stopPropagation();});
new MutationObserver(prefs).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});window.addEventListener('resize',clamp);globalThis.AdigunProperties={open,close,refresh};prefs();setInterval(()=>{refresh();document.body.classList.toggle('inspector-open',!panel.hidden);},150);
let dragStart=null,partDrag=false,spaceHeld=false;canvas.addEventListener('keydown',e=>{if(e.code==='Space'){spaceHeld=true;e.preventDefault();}});window.addEventListener('keyup',e=>{if(e.code==='Space')spaceHeld=false;});window.addEventListener('blur',()=>spaceHeld=false);
function canvasPoint(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
// Keep the full drawing as a background during a drag. A single native
// line drawing follows the solver's snapped position until the final redraw.
let pointerId=null;
function beginElevation(){
 const current=read();
 if(!current||!Module.shouldDrawCad)return;
 const data=call('pm_assembly_definition','string',['string'],[current.uuid]);
 if(!data)return;
 const def=JSON.parse(data),lod=def.lods.at(-1);
 if(!lod?.lines.length||!def.original_width_mm||!def.original_height_mm)return;
 const points=def.points.map(([x,y])=>[x*def.width_mm/def.original_width_mm-def.origin_x_mm,
  -y*def.height_mm/def.original_height_mm-def.origin_y_mm].join(','));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.id='moving-device';svg.setAttribute('aria-hidden','true');
 svg.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden';
 const line=document.createElementNS(svg.namespaceURI,'path');
 line.setAttribute('d',lod.lines.map(([a,b])=>'M'+points[a]+'L'+points[b]).join(''));
 line.setAttribute('fill','none');line.setAttribute('stroke','#009bbc');
 line.setAttribute('stroke-width','1.5');line.setAttribute('vector-effect','non-scaling-stroke');
 svg.append(line);canvas.after(svg);
 Module.dragElevation=svg;
 updateElevation();
}
function updateElevation(){
 const svg=Module.dragElevation;
 if(!svg)return;
 const pose=read();
 if(!pose||pose.uuid!==dragStart?.uuid){endElevation();return;}
 const point=JSON.parse(call('pm_layout_point','string',['number','number','number'],[pose.x,pose.y,0]));
 const view=JSON.parse(call('pm_view_json','string'));
 const box=canvas.getBoundingClientRect();
 svg.firstChild.setAttribute('transform','translate('+(box.left+point.x)+' '+(box.top+point.y)+') scale('+view.pixels_per_mm+') rotate('+pose.rotation+')');
}
function endElevation(){Module.dragElevation?.remove();Module.dragElevation=null;}
canvas.addEventListener('pointerdown',e=>{
 if(partDrag||e.button!==0||e.ctrlKey||e.shiftKey||spaceHeld||document.body.classList.contains('layout-drawing')||!Module?.cadReady)return;
 if(!call('pm_begin_part_drag','number',['number','number'],canvasPoint(e)))return;
 dragStart=globalThis.PanelPartHistory.capture();partDrag=true;pointerId=e.pointerId;
 canvas.setPointerCapture(pointerId);
 e.preventDefault();e.stopImmediatePropagation();canvas.focus();
 beginElevation();
},true);
canvas.addEventListener('pointermove',e=>{
 if(!partDrag||e.pointerId!==pointerId)return;
 call('pm_drag_part_to','number',['number','number'],canvasPoint(e));
 updateElevation();
 e.preventDefault();e.stopImmediatePropagation();
},true);
function finishDrag(e){
 if(!partDrag||(e&&e.pointerId!==pointerId))return;
 partDrag=false;pointerId=null;endElevation();
 call('pm_end_part_drag',null);globalThis.PanelPartHistory.record(dragStart);dragStart=null;refresh(true);
 e?.preventDefault();e?.stopImmediatePropagation();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,finishDrag,true);
window.addEventListener('blur',()=>finishDrag());
// Return to a consistent 100% without altering physical component dimensions.
const actual=document.createElement('button');actual.type='button';actual.id='actual-size';actual.textContent='100%';actual.title='100% · 96 CSS pixels per inch';actual.setAttribute('aria-label',actual.title);actual.onclick=()=>{if(Module?.cadReady)call('pm_actual_size_view');canvas.focus();};const bottomDock=document.querySelector('.native-dock');bottomDock.append(actual);new ResizeObserver(()=>document.body.style.setProperty('--native-dock-width',bottomDock.offsetWidth+'px')).observe(bottomDock);

})();

/* Bounded, per-surface edit history. Store native UUIDs and the solver's
   resulting values. Never replay a command onto a replacement component. */
(function(){
 'use strict';
 const get=id=>document.getElementById(id);
 const call=(name,...args)=>Module.ccall(name,'number',args.map(v=>typeof v),args);
 const read=name=>JSON.parse(Module.ccall(name,'string',[],[]));
 const stacks=new Map();
 const labels={
  en:['Undo','Redo','The part has changed. This edit cannot be replayed.'],
  de:['Rückgängig','Wiederholen','Das Bauteil wurde geändert. Dieser Schritt ist nicht mehr möglich.'],
  yo:['Fagilé','Tún ṣe','Ẹ̀yà ti yí padà. A kò le tún ìgbésẹ̀ yìí ṣe.'],
  pcm:['Undo','Redo','Di part don change. We no fit repeat dis edit.']
 };
 const words=()=>labels[document.documentElement.lang]||labels.en;
 const buttons=['undo','redo'].map((key,i)=>{
  const b=document.createElement('button');
  b.type='button';b.className='tool-icon';b.id='cad-'+key;
  b.innerHTML='<svg class="tool" viewBox="0 0 24 24" aria-hidden="true"><path transform="'+(i?'translate(24 0) scale(-1 1)':'translate(0 0)')+'" d="M9 4L3 10L9 16M3 10H14Q21 10 21 17V20"/></svg>';
  b.onclick=()=>replay(i);
  return b;
 });
 get('native-quick-save').after(...buttons);
 const view=()=>Number(get('cabinet-face').value);
 function update(){
  buttons.forEach((b,i)=>{
   b.disabled=!stacks.get(view())?.[i].length;
   b.title=words()[i]+(i?' (Ctrl+Y)':' (Ctrl+Z)');
   b.setAttribute('aria-label',words()[i]);
  });
 }
 new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(update).observe(get('cabinet-face'),{childList:true});
 update();
 function capture(){
  if(!globalThis.Module?.cadReady)return null;
  const part=read('pm_edit_selection');
  if(!part)return null;
  const layout=read('pm_layout_state');
  const row=layout.instances.find(r=>r.uuid===part.uuid);
  if(!row)return null;
  const result={tree:layout.active_tree,uuid:part.uuid,parent:row.parent_uuid,name:part.name};
  if(row.type===1&&row.anchors.length===3){
   const [axis,a,b]=row.anchors.map(v=>v.value_mm);
   result.ends=row.anchors[0].type===0?[a,axis,b,axis]:[axis,a,axis,b];
  }else if(!row.anchors.length){
   result.pose=[part.x,part.y,part.rotation];
  }else return null;
  return result;
 }
 const same=(a,b)=>a&&b&&a.uuid===b.uuid&&a.tree===b.tree&&a.name===b.name&&a.parent===b.parent&&
  !!a.ends===!!b.ends&&(a.ends||a.pose).every((n,i)=>Math.abs(n-(b.ends||b.pose)[i])<.0001);
 function record(before){
  if(!before)return;
  const after=capture();
  if(!after||after.uuid!==before.uuid||before.parent!==after.parent||same(before,after))return;
  remember(before,after);
 }
 function remember(before,after){
  const pair=stacks.get(before.tree)||[[],[]];
  pair[0].push([before,after]);
  if(pair[0].length>100)pair[0].shift();
  pair[1].length=0;
  stacks.set(before.tree,pair);update();
 }
 function restore(state){
  if(!state.ends)return call('pm_edit_properties',state.uuid,state.name,...state.pose);
  if(!call('pm_resize_extensible',...state.ends))return false;
  return read('pm_edit_selection').name===state.name||call('pm_rename_selected',state.name);
 }
 function replay(i){
  const pair=stacks.get(view()),entry=pair?.[i].at(-1);
  if(!entry)return;
  const target=entry[i],expected=entry[1-i];
  const layout=read('pm_layout_state');
  if(layout.active_tree!==expected.tree)return;
  let ok=false;
  if(expected.dimensions){
   ok=globalThis.PanelCabinet.restoreSize(expected.dimensions,target.dimensions);
  }else if(layout.instances.some(r=>r.uuid===expected.uuid&&r.tree_index===expected.tree)&&call('pm_select_instance',expected.uuid)&&same(expected,capture())){
   ok=restore(target)&&same(target,capture());
   if(!ok)restore(expected);
  }
  if(ok){
   pair[i].pop();pair[1-i].push(entry);
   window.dispatchEvent(new Event('adigun-electrical-change'));
  }else{
   stacks.delete(view());
  }
  get('action-status').textContent=ok?words()[i]+' · '+target.name:words()[2];
  globalThis.AdigunProperties.refresh(true);
  update();get('canvas').focus();
 }
 document.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target!==get('canvas')||document.body.matches('.qet-active,.live-assembly-active,.layout-drawing'))return;
  const key=e.key.toLowerCase();
  if(key!=='z'&&key!=='y')return;
  e.preventDefault();e.stopImmediatePropagation();
  replay(Number(key==='y'||e.shiftKey));
 },true);
 globalThis.PanelPartHistory={capture,record,remember};
})();
