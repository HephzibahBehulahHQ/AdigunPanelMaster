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
let localTemplate='';
function fileName([k,w,h,d,m,l]){
 return 'PanelMaster_'+k+'_'+w+'x'+h+'x'+d+'_'+m+'_'+l+'.mwt';
}
function geometry(kind,w,h){
 const inset=kind===5?0:40,pw=w-inset,ph=h-inset;
 const surfaces=[surface('MountingPanel_0',pw,ph)];
 if(kind!==5)for(let i=0;i<(kind===2?2:1);i++){
  const width=kind===2?w/2:w;
  surfaces.push(surface('DoorFrontView_'+i,width,h),surface('DoorBackView_'+i,width,h));
 }
 return surfaces;
}
const doorWords={
 en:['Front door','Controller, lamp + Start / Stop / Reset','Empty door','Add door controls','Door occupied. Check the layout.','Layout only · nominal Ø22 mm · verify drilling dimensions'],
 de:['Fronttür','Regler, Leuchte + Start / Stopp / Reset','Leere Tür','Bedienelemente einsetzen','Tür belegt. Anordnung prüfen.','Layout · Ø22 mm nominal · Bohrmaße prüfen'],
 yo:['Ilẹ̀kùn iwájú','Olùdarí, fìtílà àti àwọn bọ́tìnì','Ilẹ̀kùn òfo','Fi àwọn bọ́tìnì sí i','Àyè kò tó. Ṣàyẹ̀wò àtòjọ.','Àwòrán nìkan · Ø22 mm · ṣàyẹ̀wò ihò'],
 pcm:['Front door','Controller, light + Start / Stop / Reset','Empty door','Add door controls','Door don full. Check am.','Layout only · Ø22 mm · check hole size first']
};
const doorText=()=>doorWords[document.documentElement.lang]||doorWords.en;
function addStation(index,include){
 const tree=read('pm_snapshot').trees[index];
 if(!tree?.surfaces[0].name.startsWith('DoorFrontView_'))return false;
 const spread=Math.min(90,Math.floor((tree.width_mm/2-20)/5)*5);
 const offset=Math.min(150,Math.floor((tree.height_mm/2-55)/5)*5);
 if(spread<35||offset<65)return false;
 const places=[[3,0,-offset,48],[7,0,offset>110?-45:5,15],
  [4,-spread,65,15],[5,0,65,15],[6,spread,65,15]].filter((_,i)=>!include||include[i]);
 for(const [,x,y,r] of places){
  if(tree.surfaces.slice(1).some(p=>{
   const a=p.rotation_deg*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
   return Math.abs(x-p.x_mm)<r+(c*p.width_mm+s*p.height_mm)/2+3&&
          Math.abs(y-p.y_mm)<r+(s*p.width_mm+c*p.height_mm)/2+3;
  }))return false;
 }
 if(!run('pm_activate_cabinet_view',index))return false;
 const added=[];
 for(const [choice,x,y] of places){
  if(run('pm_place_catalog',choice)){
   added.push(read('pm_edit_selection').uuid);
   if(run('pm_move_selected',x,y,0))continue;
  }
  for(const uuid of added.reverse())if(run('pm_select_instance',uuid))run('pm_delete_selected');
  return false;
 }
 return true;
}
function insert(kind,w,h,kit,rows,custom){
 const [breakers,relays,earth,tray,...front]=custom;
 const railParts=breakers+relays;
 const clearance=tray?70:0;
 if(run('pm_has_work')||![w,h].every(n=>Number.isInteger(n)&&n>=250&&n<=3000))return false;
 const inset=kind===5?0:40, pw=w-inset,ph=h-inset;
 if(kit[0]&&ph-clearance<rows*150)return false;
 if(railParts*45+earth*6>pw-80)return false;
 const specs=[kind,w,h,kind===5?50:300,0,0];
 const surfaces=geometry(kind,w,h);
 const fs=Module.FS,path='/panelmaster/import/';
 if(!fs.analyzePath('/panelmaster/import').exists)fs.mkdir('/panelmaster/import');
 const template=fileName(specs);
 fs.writeFile(path+template,JSON.stringify({version:0,surfaces}));
 fs.writeFile(path+'Cabinet.mwa',JSON.stringify({version:1,template,title_blocks:[],main_document:{width:420,height:297,pages:[]},surface_trees:surfaces.map(({name})=>({name,anchors:[],anchors_constraints:[],annotations:[],surfaces:[]}))}));
 if(!run('pm_open_project','Cabinet.mwa'))return false;
 localTemplate=template;
 if(Module._pm_anchor_guides)run('pm_anchor_guides',0);
 if(!run('pm_activate_cabinet_view',0))return false;
 if(kit[1])for(const x of [20-pw/2,pw/2-20])if(!run('pm_add_extensible',1,x,15-ph/2,x,ph/2-15))return false;
 if(tray&&!run('pm_add_extensible',2,-pw/2+40,ph/2-35,pw/2-40,ph/2-35))return false;
 if(kit[0]||kit[2]){
  const span=pw/2-40;
  for(let row=0;row<rows;row++){
   const y=(row-(rows-1)/2)*Math.floor((ph-clearance)/rows)-clearance/2;
   if(!run('pm_add_extensible',0,-span,y,span,y))return false;
   const rail=read('pm_layout_state').selected_uuid;
   const count=rows===1?2:Math.min(12,Math.floor(span*2/50));
   if(kit[2])for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*50;
    if(!run('pm_select_instance',rail)||!run('pm_place_catalog',i<count/2?0:1)||!run('pm_move_selected',x,y,0))return false;
   }
   const pe=row===rows-1?earth:0;
   const left=-(railParts*45+pe*6)/2;
   for(let i=0;i<railParts;i++){
    const x=left+(i+.5)*45;
    if(!run('pm_select_instance',rail)||!run('pm_place_catalog',i<breakers?0:1)||!run('pm_move_selected',x,y,0))return false;
   }
   for(let i=0;i<pe;i++){
    // The local source catalogue checks the index and exact WAGO 2000-2207 ID.
    if(!run('pm_place_source_part',5,'APM_WAGO_55f09f132c011ff27584e9fb27e6b5e6c4c691c6')||
       !run('pm_move_selected',left+railParts*45+(i+.5)*6,y,0)||!run('pm_attach_selected',rail))return false;
   }
   if(kit[1]&&row<rows-1){
    const channel=y+Math.floor((ph-clearance)/rows/2);
    if(!run('pm_add_extensible',1,-span,channel,span,channel))return false;
   }
  }
 }
 if(kit[3]===3&&kind!==5){
  if(!addStation(1,front))return false;
 }else if(kit[3]===2&&kind!==5){
  if(!addStation(1))return false;
 }else if(kit[3]===1&&kind!==5){
  if(!run('pm_activate_cabinet_view',1)||!run('pm_place_catalog',2))return false;
 }
 return !!run('pm_activate_cabinet_view',0);
}
const labels={
 en:'Cabinet properties|Depth|Material|Steel|Stainless steel|Plastic|Door|Left hinge|Right hinge|Apply|Parts extend outside these dimensions.|Dimensions updated|Double-door',
 de:'Schrankeigenschaften|Tiefe|Material|Stahl|Edelstahl|Kunststoff|Tür|Anschlag links|Anschlag rechts|Übernehmen|Bauteile liegen außerhalb dieser Maße.|Maße aktualisiert|Doppeltür',
 yo:'Ànímọ́ àpótí|Ìjìnlẹ̀|Ohun èlò|Irin|Irin aláìpata|Ṣíṣu|Ilẹ̀kùn|Mímú òsì|Mímú ọ̀tún|Lò ó|Ẹ̀yà kọjá ààlà yìí.|A ti yí ìwọ̀n padà|Ilẹ̀kùn méjì',
 pcm:'Cabinet settings|Depth|Material|Steel|Stainless steel|Plastic|Door|Left hinge|Right hinge|Apply|Parts go pass dis size.|Size don change|Two doors'
};
function fits(trees,surfaces){
 return trees.length===surfaces.length&&trees.every((tree,i)=>{
  const box=surfaces[i];
  return tree.surfaces[0].name===box.name&&tree.surfaces.slice(1).every(p=>{
   const angle=p.rotation_deg*Math.PI/180,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
   return 2*Math.abs(p.x_mm)+c*p.width_mm+s*p.height_mm<=box.width+.001&&
          2*Math.abs(p.y_mm)+s*p.width_mm+c*p.height_mm<=box.height+.001;
  });
 });
}
function resize(next){
 const surfaces=geometry(...next);
 if(!fits(read('pm_snapshot').trees,surfaces))return false;
 Module.FS.writeFile('/panelmaster/import/'+fileName(next),JSON.stringify({version:0,surfaces}));
 if(!run('pm_resize_cabinet',...next))return false;
 refresh();
 return true;
}
function restoreSize(expected,next){
 const file=Module.ccall('pm_cabinet_file','string',[],[]);
 return file===fileName(expected)&&expected[0]===next[0]&&resize(next);
}
function renderInspector(model){
 const file=Module._pm_cabinet_file?Module.ccall('pm_cabinet_file','string',[],[]):localTemplate;
 const parsed=/^PanelMaster_([0-5])_(\d+)x(\d+)(?:x(\d+)_([012])_([01]))?\.mwt$/.exec(file);
 const host=byId('propertyFields');
 if(!parsed||!host)return;
 const [k,w,h,d,m,l]=parsed.slice(1).map(Number);
 const spec=[k,w,h,d||300,m||0,l||0];
 const t=words(),a=(labels[document.documentElement.lang]||labels.en).split('|');
 const box=byId('cabinet-settings')||document.createElement('section');
 box.id='cabinet-settings';box.replaceChildren();
 host.prepend(box);
 const title=document.createElement('strong');title.textContent=a[0];box.append(title);
 document.body.dataset.hinge=l?'right':'left';
 document.body.dataset.material=spec[4];
 function field(index,name,options){
  const label=document.createElement('label');
  const input=document.createElement(options?'select':'input');
  input.id='cabinet-setting-'+index;
  if(options)options.forEach((v,i)=>input.add(new Option(v,i)));
  else{input.type='number';input.min=index===3?50:250;input.max=index===3?1500:3000}
  input.value=spec[index];
  input.disabled=!Module._pm_resize_cabinet;
  label.append(name,input,options?'':'mm');box.append(label);
  return input;
 }
 const inputs=[field(1,t[6]),field(2,t[7])];
 if(k!==5)inputs.push(field(3,a[1]));
 inputs.push(field(4,a[2],a.slice(3,6)));
 if(k!==2&&k!==5)inputs.push(field(5,a[6],a.slice(7,9)));
 const output=document.createElement('output');
 output.setAttribute('role','status');
 const apply=document.createElement('button');
 apply.type='button';apply.textContent=a[9];apply.id='cabinet-apply';
 apply.disabled=!Module._pm_resize_cabinet;
 apply.onclick=()=>{
  const next=spec.slice();
  for(const input of inputs){
   if(!input.value||!input.reportValidity())return;
   next[Number(input.id.split('-').pop())]=Number(input.value);
  }
  if(!resize(next)){output.textContent=a[10];return}
  if(fileName(spec)!==fileName(next)){
   const tree=Number(picker.value);
   const item=dimensions=>({dimensions,tree,name:a[0]});
   globalThis.PanelPartHistory.remember(item(spec),item(next));
  }
  byId('cabinet-settings').querySelector('output').textContent=a[11];
 };
 box.append(apply,output);
 if(k!==5){
  const add=document.createElement('button'),dt=doorText();
  add.type='button';add.id='door-controls';add.textContent=dt[3];add.title=dt[5];
  const choices=document.createElement('select'),parts=(setupLabels[document.documentElement.lang]||setupLabels.en).split('|').slice(5,10);
  choices.id='door-control-choice';choices.setAttribute('aria-label',dt[0]);
  choices.add(new Option(dt[1],'all'));
  parts.forEach((name,i)=>choices.add(new Option(name,String(i))));
  add.onclick=()=>{
   const index=Number(picker.value)>2?3:1;
   if(!addStation(index,choices.value==='all'?null:parts.map((_,i)=>i===Number(choices.value)))){output.textContent=dt[4];return}
   refresh();byId('canvas').focus();
  };
  box.append(choices,add);
 }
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
 renderInspector(model);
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
const setupLabels={
 en:'Choose equipment|Breakers per rail|Relays per rail|PE terminals · bottom rail|Cable tray · 50 mm|Controller|Pilot light|Start|Stop|Reset|Equipment exceeds available space. Reduce quantities or enlarge the cabinet.|Custom door|Back to presets',
 de:'Geräte auswählen|Schutzschalter pro Schiene|Relais pro Schiene|PE-Klemmen · untere Schiene|Kabelrinne · 50 mm|Regler|Meldeleuchte|Start|Stopp|Reset|Zu wenig Platz. Anzahl reduzieren oder Schrank vergrößern.|Tür bestücken|Zurück zur Auswahl',
 yo:'Yan ohun èlò|Àwọn olùjá lórí ọ̀pá|Ìfàsẹ́yìn lórí ọ̀pá|Àwọn ebute PE · ọ̀pá ìsàlẹ̀|Àwo okùn · 50 mm|Olùdarí|Àtùpà|Bẹ̀rẹ̀|Dúró|Tún ṣe|Àyè kò tó. Dín iye kù tàbí mú àpótí tóbi.|Yan fún ilẹ̀kùn|Padà',
 pcm:'Choose equipment|Breakers per rail|Relays per rail|PE terminals · bottom rail|Cable tray · 50 mm|Controller|Pilot light|Start|Stop|Reset|Space no reach. Reduce quantity or make cabinet bigger.|Choose door equipment|Back to presets'
};
function equipment(form,checks,station){
 const text=(setupLabels[document.documentElement.lang]||setupLabels.en).split('|');
 const box=document.createElement('details'),title=document.createElement('summary');
 box.id='equipment';title.textContent=text[0];box.append(title);
 form.querySelector('fieldset').append(box);
 const fields=[];
 for(const [i,key] of ['breakers','relays','earth','tray','controller','pilot','start','stop','reset'].entries()){
  const label=document.createElement('label'),field=document.createElement('input');
  field.id='kit-'+key;
  if(i<3){
   field.type='number';field.min='0';field.max='24';field.step='1';field.value='0';field.required=true;
   field.oninput=()=>{if(+field.value)checks[0].checked=true;checks[2].checked=false};
  }else field.type='checkbox';
  if(i>=4){field.checked=true;label.className='door-option';field.onchange=()=>station.value='3'}
  label.append(field,text[i+1]);box.append(label);fields.push(field);
 }
 station.add(new Option(text[11],3));
 station.onchange=()=>{
  if(station.value==='3'){box.open=true;return}
  for(const field of fields.slice(4))field.checked=station.value==='2';
 };
 checks[2].addEventListener('change',()=>{if(checks[2].checked)fields[0].value=fields[1].value=fields[2].value='0'});
 checks[0].addEventListener('change',()=>{if(!checks[0].checked)fields[0].value=fields[1].value=fields[2].value='0'});
 box.ontoggle=()=>{
  form.querySelector('.presets').hidden=box.open;
  title.textContent=box.open?text[12]:text[0];
 };
 const error=document.createElement('output');error.setAttribute('role','status');form.querySelector('fieldset').append(error);
 return {box,error,warning:text[10],values:()=>fields.map((f,i)=>i<3?f.valueAsNumber:f.checked)};
}
let kind=1;
function build(container){
 const t=words(),form=document.createElement('form');form.id='cabinet-builder';
 form.innerHTML='<div class="presets"></div><div class="dimensions"></div><fieldset><legend>'+t[17]+'</legend></fieldset><button type="submit">'+t[12]+'</button>';
 const fields=[6,7].map(i=>{
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='number';input.min=250;input.max=3000;input.required=true;
  label.append(t[i]+' (mm)',input);form.querySelector('.dimensions').append(label);return input;
 });
 const checks=[8,9,10].map(i=>{
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';
  label.append(input,t[i]);form.querySelector('fieldset').append(label);return input;
 });
 checks[2].onchange=()=>{if(checks[2].checked)checks[0].checked=true};
 checks[0].onchange=()=>{if(!checks[0].checked)checks[2].checked=false};
 const rows=document.createElement('select');
 rows.id='cabinet-rows';
 rows.setAttribute('aria-label',t[8]);
 for(let i=1;i<=3;i++)rows.add(new Option(i+' × '+t[8],i));
 rows.onchange=()=>{checks[0].checked=true};
 form.querySelector('fieldset').append(rows);
 const station=document.createElement('select'),dt=doorText();
 station.id='door-kit';station.setAttribute('aria-label',dt[0]);station.title=dt[5];
 for(const [i,name] of [dt[2],t[11],dt[1]].entries())station.add(new Option(name,i));
 station.value='2';
 const label=document.createElement('label');
 label.append(dt[0],station);form.querySelector('fieldset').append(label);
 const setup=equipment(form,checks,station);
 const silhouettes=[
  '<rect x="11" y="6" width="30" height="38" rx="1"/><path d="M11 10h30m-5 12v7M9 13v6m0 12v6"/>',
  '<rect x="13" y="3" width="26" height="43"/><path d="M13 7h26M13 42h26M16 46v3m20-3v3M35 21v8"/>',
  '<rect x="6" y="4" width="40" height="42" rx="1"/><path d="M6 8h40M26 8v38M22 22v8m8-8v8"/>',
  '<path d="M4 10L26 3l22 7zM10 10v36h32V10M37 20v7M17 33h18m-18 4h18m-18 4h18"/>',
  '<rect x="7" y="7" width="38" height="38" rx="4"/><path stroke-width="3" d="M13 13h.1M39 13h.1M13 39h.1M39 39h.1"/>',
  '<path d="M12 5h28l4 4v34l-4 4H12l-4-4V9Z"/><path d="M13 10h26v32H13z"/>'
 ];
 sizes.forEach((size,i)=>{
  const b=document.createElement('button');b.type='button';
  b.innerHTML='<svg width="40" height="40" viewBox="0 0 52 52" stroke="currentColor" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+silhouettes[i]+'</svg>';
  b.append(t[i]);form.querySelector('.presets').append(b);
  b.onclick=()=>{kind=i;fields.forEach((field,j)=>field.value=size[j]);setup.box.classList.toggle('plate-only',i===5);station.disabled=i===5;label.hidden=i===5;form.querySelectorAll('.presets button').forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))};
 });
 form.querySelectorAll('.presets button')[kind].click();
 form.onsubmit=e=>{
  e.preventDefault();
  try{
   if(!insert(kind,...fields.map(f=>f.valueAsNumber),[...checks.map(c=>c.checked),Number(station.value)],Number(rows.value),setup.values())){setup.error.textContent=run('pm_has_work')?t[16]:setup.warning;return}
   globalThis.AdigunStarter.close(false);refresh();if(innerWidth>=1200&&innerHeight>=580)globalThis.AdigunProperties?.open();byId('canvas').focus();
  }catch{byId('starter-result').textContent=t[16];refresh()}
 };
 container.prepend(form);
}
function envelope(angle,instances=[]){
 const file=Module._pm_cabinet_file?Module.ccall('pm_cabinet_file','string',[],[]):localTemplate;
 if(!file.startsWith('PanelMaster_'))return null;
 const modeled=new Set(instances.map(part=>part.instance_uuid));
 const drawings=[];
 for(const item of read('pm_layout_state').instances){
  if(item.type!==0||modeled.has(item.uuid)||drawings.length>=256)continue;
  const text=Module.ccall('pm_assembly_definition','string',['string'],[item.uuid]);
  if(!text)continue;
  const part=JSON.parse(text);
  if(part.uuid===item.uuid&&part.catalog_id===item.catalog_id&&part.tree_index===item.tree_index)drawings.push(part);
 }
 return globalThis.PanelCabinetEnvelope(read('pm_snapshot').trees,file,angle,drawings);
}
globalThis.PanelCabinet={insert,resize,words,sizes,settings:()=>(labels[document.documentElement.lang]||labels.en).split("|"),build,refresh,envelope,restoreSize};
})();

/* Only accept a drag started by this document's own enabled library control.
   Reuse its catalogue loader, then position the newly selected native UUID. */
window.addEventListener('DOMContentLoaded',()=>{
'use strict';
const canvas=document.getElementById('canvas');
const choices=document.getElementById('starter-choices');
const read=(name,...args)=>JSON.parse(Module.ccall(name,'string',args.map(()=> 'number'),args));
const call=(name,...args)=>Module.ccall(name,'number',args.map(a=>typeof a),args);
let dragging=null;
function setup(){
 for(const button of choices.querySelectorAll('button.native-part-choice,.detailed-part-card>button')){
  button.draggable=!button.disabled;
 }
}
new MutationObserver(setup).observe(choices,{childList:true});
choices.addEventListener('dragstart',e=>{
 const button=e.target.closest('button[draggable=true]');
 if(!button||document.body.classList.contains('live-assembly-active'))return;
 dragging=button;
 e.dataTransfer.effectAllowed='copy';
 e.dataTransfer.setData('text/plain',button.id);
});
document.addEventListener('dragend',()=>dragging=null);
canvas.addEventListener('dragover',e=>{
 if(dragging){e.preventDefault();e.dataTransfer.dropEffect='copy'}
});
canvas.addEventListener('drop',e=>{
 const button=dragging;
 dragging=null;
 if(!button?.isConnected||button.disabled)return;
 e.preventDefault();
 const bounds=canvas.getBoundingClientRect(),v=read('pm_view_json');
 const point=read('pm_layout_point',(e.clientX-bounds.left)*v.width_px/bounds.width,(e.clientY-bounds.top)*v.height_px/bounds.height,1);
 if(!point)return;
 const step=e.altKey?0:v.grid_mm;
 const snap=n=>step>0?Math.round(n/step)*step:n;
 const x=snap(point.x),y=snap(point.y);
 const before=read('pm_layout_state'),tree=read('pm_snapshot').trees[before.active_tree];
 if(!tree)return;
 const message=document.getElementById('action-status');
 const fail=()=>{
  message.textContent=({de:'Teil passt hier nicht.',yo:'Ẹ̀yà kò bá ibi yìí mu.',pcm:'Part no fit here.'})[document.documentElement.lang]||'Part does not fit here.';
 };
 if(Math.abs(x)>tree.width_mm/2||Math.abs(y)>tree.height_mm/2)return fail();
 const mountable=['starter-breaker','starter-relay'].includes(button.id);
 const rail=mountable&&before.instances.find(row=>{
  if(row.tree_index!==before.active_tree||row.catalog_id!=='DinRiel'||row.anchors.length!==3)return false;
  const [axis,start,end]=row.anchors;
  return axis.type===0&&Math.abs(axis.value_mm-y)<=17.5&&x>=start.value_mm&&x<=end.value_mm;
 });
 if(before.instances.some(r=>r.uuid===before.selected_uuid&&r.catalog_id==='DinRiel')&&button.id.startsWith('starter-')){
  if(Module._pm_select_plate)call('pm_select_plate');
  else if(!rail)return fail();
 }
 button.click();
 const part=read('pm_edit_selection');
 if(!part||before.instances.some(row=>row.uuid===part.uuid))return;
 const cy=rail?rail.anchors[0].value_mm:y;
 if(Math.abs(x)+part.width/2>tree.width_mm/2||Math.abs(cy)+part.height/2>tree.height_mm/2||
    (rail&&(x-part.width/2<rail.anchors[1].value_mm||x+part.width/2>rail.anchors[2].value_mm))||
    !call('pm_move_selected',x,cy,0)||
    (rail&&!call('pm_attach_selected',rail.uuid))){
  call('pm_delete_selected');fail();
 }
 globalThis.AdigunProperties?.refresh(true);
 canvas.focus();
});
});

/* Canvas annotations follow the native camera. The open door is a foreshortened
   navigation view of the actual front elevation, never part of the drawing file. */
window.addEventListener('DOMContentLoaded',()=>{
 const canvas=document.getElementById('canvas'),face=document.getElementById('cabinet-face');
 const layer=document.createElementNS('http://www.w3.org/2000/svg','svg');
 layer.id='cabinet-dimensions';
 canvas.after(layer);
 const read=(name,...args)=>JSON.parse(Module.ccall(name,'string',args.map(()=> 'number'),args));
 let drawing,previous='';
 function sync(){
  drawing=null;previous='';
  if(face.hidden||!globalThis.Module?.cadReady)return;
  const trees=read('pm_snapshot').trees;
  const current=trees[Number(face.value)];
  if(!current)return;
  const doors=trees.filter(t=>/^DoorFrontView_/.test(t.surfaces[0]?.name));
  const plate=current.surfaces[0]?.name==='MountingPanel_0';
  drawing={current,doors:plate?doors:[]};
  paint();
 }
 function paint(){
  if(!drawing||document.hidden||!canvas.clientWidth||document.body.matches('.live-assembly-active,.qet-active'))return;
  const {current,doors}=drawing;
  const start=read('pm_layout_point',-current.width_mm/2,-current.height_mm/2,0);
  const end=read('pm_layout_point',current.width_mm/2,current.height_mm/2,0);
  if(!start||!end)return;
  const key=[start.x,start.y,end.x,end.y,innerWidth,innerHeight].join();
  if(previous===key)return;
  previous=key;
  const scale=(end.x-start.x)/current.width_mm;
  const width=doors.length?doors.reduce((n,d)=>n+d.width_mm,0):current.width_mm;
  const height=doors[0]?.height_mm||current.height_mm;
  const w=width*scale,h=height*scale,x=(start.x+end.x-w)/2,y=(start.y+end.y-h)/2;
  if(w<55||h<60||w>innerWidth||h>innerHeight){layer.replaceChildren();return}
  let content='<defs><linearGradient id="door-skin" x2="1" y2="1"><stop stop-color="#969fab"/><stop offset=".18" stop-color="#d8dce2"/><stop offset=".46" stop-color="#f4f4f5"/><stop offset="1" stop-color="#a8afb7"/></linearGradient><linearGradient id="steel"><stop stop-color="#7c8793"/><stop offset=".14" stop-color="#fafafa"/><stop offset=".8" stop-color="#cad0d6"/><stop offset="1" stop-color="#78838e"/></linearGradient><marker id="tip" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto-start-reverse"><path d="M0 0L6 3L0 6Z" fill="#46617a"/></marker></defs>';
  function dimension(px,py,length,label,rotation){
   return '<g transform="translate('+px+' '+py+') rotate('+rotation+')"><path d="M0 0H'+length+'" stroke="#46617a" marker-start="url(#tip)" marker-end="url(#tip)"/><text x="'+length/2+'" y="-5" text-anchor="middle" fill="currentColor" font-weight="600">'+label+' mm</text></g>';
  }
  const top=Math.max(y-17,document.getElementById('native-icon-row').getBoundingClientRect().bottom+24);
  const leftDoor=doors.length===2?doors[0].width_mm*scale*.42+5:0;
  const vertical=doors.length===2||document.body.dataset.hinge==='right'?x-leftDoor-14:x+w+17;
  content+=dimension(x,top,w,width,0)+dimension(vertical,y,h,height,90);
  if(doors.length){
   const rim=Math.max(2,Math.min(10,(start.x-x)*.8));
   content+='<rect x="'+(x+rim/2)+'" y="'+(y+rim/2)+'" width="'+(w-rim)+'" height="'+(h-rim)+'" fill="none" stroke="url(#steel)" stroke-width="'+rim+'"/>';
   doors.forEach((door,i)=>{
    const dw=door.width_mm*scale*.42;
    const right=i||doors.length===1&&document.body.dataset.hinge==="right";
    const dx=right?x+w+5:x-dw-5;
    if(dx<60||dx+dw>innerWidth-60)return;
    if(dw<18)return;
    const slope=right?-.16:.16;
    content+='<g data-face="'+door.tree_index+'" transform="translate('+dx+' '+(y-slope*dw/2)+') skewY('+(slope*57)+')"><rect width="'+dw+'" height="'+h+'" rx="3" fill="url(#steel)" stroke="#596572" stroke-width="2"/><rect x="5" y="5" width="'+(dw-10)+'" height="'+(h-10)+'" fill="url(#door-skin)" stroke="#242832" stroke-width="4"/>';
    // A visual latch on the free edge identifies the opening direction.
    if(dw>=40&&h>=150){
     const handle=right?dw-21:13;
     content+='<g transform="translate('+handle+' '+(h*.55)+')"><rect width="10" height="46" rx="3" fill="url(#steel)" stroke="#4a5057"/><path d="M5 10v28" stroke="#313943" stroke-width="4"/><circle cx="5" cy="5" r="2" fill="#222b32"/></g>';
    }
    const pivot=right?-10:dw-5;
    for(const position of [.14,.86]){
     content+='<rect x="'+pivot+'" y="'+(position*h-10)+'" width="15" height="20" rx="2" fill="url(#steel)" stroke="#55616b"/>';
    }
    for(const part of door.surfaces.slice(1)){
     const cx=dw/2+part.x_mm*scale*.42,cy=h/2+part.y_mm*scale;
     content+='<g transform="translate('+cx+' '+cy+') scale(.42 1) rotate('+part.rotation_deg+')">';
     const colors={PM_Start_22:'#00bc66',PM_Stop_22:'#ef3344',PM_Reset_22:'#ffc400',PM_Pilot_22:'#7efa92'};
     if(Object.hasOwn(colors,part.id)){
      const radius=15*scale;
      content+='<g data-operator="'+part.id+'" transform="scale('+radius+')"><title>'+part.id.split('_')[1]+'</title><circle r="1" fill="#232e39"/><circle r=".88" fill="url(#steel)"/><circle r=".72" fill="'+colors[part.id]+'" stroke="#142232" stroke-width=".08"/><ellipse cx="-.16" cy="-.35" rx=".38" ry=".17" fill="#fff" opacity=".38"/></g>';
     }else if(part.id==='Controller_96x96mm'){
      content+='<g data-operator="controller" transform="scale('+scale+')"><rect x="-48" y="-48" width="96" height="96" rx="5" fill="#172533" stroke="#718494" stroke-width="2"/><rect x="-39" y="-36" width="78" height="45" rx="3" fill="#345461" stroke="#091424" stroke-width="3"/><path d="M-35 22h70" stroke="#93a6b1" stroke-width="2"/><path d="M-35 33h70" stroke="#a9b5b9" stroke-width="9" stroke-dasharray="12 7"/></g>';
     }else if(part.id==='GreenSelectorWCollar_22mm')content+='<circle r="'+part.width_mm*scale/2+'" fill="#169457" stroke="#263441" stroke-width="2"/>';
     else content+='<rect x="'+(-part.width_mm*scale/2)+'" y="'+(-part.height_mm*scale/2)+'" width="'+part.width_mm*scale+'" height="'+part.height_mm*scale+'" fill="#243949" stroke="#839baa"/>';
     content+='</g>';
    }
    content+='</g>';
   });
  }
  layer.innerHTML=content;
 }
 layer.addEventListener('click',e=>{
  const door=e.target.closest('[data-face]');
  if(door){face.value=door.dataset.face;face.dispatchEvent(new Event('change'))}
 });
 new MutationObserver(sync).observe(face,{childList:true});
 window.addEventListener('resize',()=>requestAnimationFrame(paint));
 setInterval(paint,100);
});

window.addEventListener('DOMContentLoaded',()=>{
 const get=id=>document.getElementById(id);
 const dock=document.querySelector('.native-dock');
 const labels={
  en:['Rails','Cable ducts','Wiring','Canvas panels'],
  de:['Schienen','Kabelkanäle','Verdrahtung','Zeichenbereiche'],
  yo:['Ọ̀pá DIN','Ọ̀nà okùn','Ìsopọ̀','Àwọn pánẹ́lì'],
  pcm:['Rails','Wire ducts','Wiring','Canvas panels']
 };
 const controls=['rail','duct','wire','panels'].map((key,i)=>{
  const button=document.createElement('button');
  button.type='button';button.className='cabinet-action';button.id='cabinet-'+key;
  const paths=['M2 5h20v14H2zM2 9h20M2 15h20','M2 5h20v14H2zM6 9v6M10 9v6M14 9v6M18 9v6','M7 12l10-6M7 12l10 6M2 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M17 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0'];
  if(i<3)button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="'+paths[i]+'"/></svg>';
  button.append(document.createTextNode(' '));dock.append(button);return button;
 });
 function translate(){
  const words=labels[document.documentElement.lang]||labels.en;
  controls.forEach((b,i)=>b.lastChild.data=words[i]);
 }
 translate();
 new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 for(const key of ['rail','duct'])get('cabinet-'+key).onclick=()=>{
  get('layout-menu').click();
  get('layout-operation').value=key;
  get('layout-operation').dispatchEvent(new Event('change'));
  get('layout-draw').focus();
 };
 get('cabinet-wire').onclick=()=>get('connections-menu').click();
 const toggle=get('cabinet-panels');
 toggle.setAttribute('role','switch');
 toggle.setAttribute('aria-checked','true');
 let library=false,inspector=false;
 toggle.onclick=()=>{
  const hiding=toggle.getAttribute('aria-checked')==='true';
  if(hiding){
   library=!get('starter-panel').hidden&&get('starter-panel').dataset.mode==='components';
   inspector=!get('propertyPanel').hidden;
   globalThis.AdigunPanelCoordinator.activate(null);
   globalThis.AdigunProperties.close();
   Module.ccall('pm_close_panels',null,[],[]);
  }else{
   if(library)get('quick-library').click();
   if(inspector)globalThis.AdigunProperties.open();
  }
  toggle.setAttribute('aria-checked',String(!hiding));
  document.body.classList.toggle('canvas-clear',hiding);
  get('canvas').focus();
 };
});
