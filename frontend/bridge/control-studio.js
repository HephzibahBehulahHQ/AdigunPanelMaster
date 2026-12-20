/* Native cabinet control view. All placements and positions come from the CAD
   engine. Wires and circuit settings are supplementary project data. */
(()=>{
'use strict';
const C=PanelControl,$=id=>document.getElementById(id);
const call=(name,...args)=>Module.ccall(name,'number',args.map(v=>typeof v),args);
const read=name=>JSON.parse(Module.ccall(name,'string',[],[]));
let bank=[],wires=[],selected='',active=-1,from='',sim=false,zoom=1,coils=new Set(),pressed=new Set();
let devices=[],width,height,door,history=[],future=[],solution={},pins=new Map();
const catalog=['breaker','relay','selector','controller','start','stop','reset','pilot'];
const initial=()=>({mode:'dc',voltage:230,hz:50,values:new Map(),drive:PanelDrive.defaults(),state:PanelDrive.reset()});
let power=initial();
const ac=()=>power.mode!=='dc';
const fmt=n=>n==null?'—':String(+n.toFixed(3));
const modeLabel=()=>ac()?(power.mode==='three'?'3φ ':'1φ ')+power.voltage+' V AC':'24 V DC';
const terminalName=key=>{
 const [id,p]=key.split(':');
 if(!ac()||!['supply','controller','meter'].includes(get(id)?.kind))return p;
 return p==='+'?(power.mode==='three'&&get(id).kind==='supply'?'L1':'L'):p==='0'?'N':p;
};
const lang=()=>document.documentElement.lang;
const translate=(en,de,yo,pcm)=>({de,yo,pcm})[lang()]||en;
const label=k=>{
 if(k==='supply'&&ac())return modeLabel();
 const names=['supply','breaker','single','relay','pilot','start','stop','reset','selector','controller','terminal','rocker','diode','meter','rail','duct','transformer'];
 const labels=translate('DC supply|Breaker 2P|Breaker 1P|Relay|Pilot lamp|Start|Stop|Reset|Selector|Controller|Terminal|Rocker|LED|Meter|DIN rail|Wire duct|Transformer',
 'Netzteil|Schalter 2P|Schalter 1P|Relais|Melder|Start|Stopp|Reset|Wahlschalter|Regler|Klemme|Wippe|LED|Messgerät|DIN-Schiene|Kanal|Trafo',
 'Orísun DC|Olùjá 2P|Olùjá 1P|Relé|Atọ́ka|Bẹ̀rẹ̀|Dúró|Tún un ṣe|Olùyàn|Olùṣàkóso|Ibùdó|Yípadà|LED|Mítà|Ọ̀pá DIN|Ọ̀nà okùn|Tiránsífọ́mà',
 'DC supply|Breaker 2P|Breaker 1P|Relay|Signal light|Start|Stop|Reset|Selector|Controller|Terminal|Rocker|LED|Meter|DIN rail|Wire duct|Transformer');
 return labels.split('|')[names.indexOf(k)]||'CAD';
};
let blocks=[],probe=[];
async function load(){
 const [details,source]=await Promise.all([AdigunDetailedModels.getCatalogue(),AdigunSourceCatalogue.load()]);
 bank=details.parts;blocks=source.parts;
}
function identify(r){
 const source=blocks.find(b=>b.native_catalog_id===r.catalog_id);
 if(source)return {id:r.uuid,kind:'terminal',source};
 const index=bank.findIndex(p=>p.native_catalog_id===r.catalog_id);
 return {id:r.uuid,kind:index<0?C.kind(r.catalog_id):C.detailed[index]};
}
const routes=new Map();
function refresh(){
 routes.clear();
 const trees=read('pm_snapshot').trees;
 width=trees[0].width_mm;height=trees[0].height_mm;door=trees[1]?.width_mm||0;
 devices=read('pm_instance_ids').instances.map(r=>{
  const tree=trees[r.tree_index],s=tree.surfaces.find(s=>s.name===r.surface_name);
  const a=s.rotation_deg*Math.PI/180,cos=Math.abs(Math.cos(a)),sin=Math.abs(Math.sin(a));
  return {...identify(r),name:r.surface_name,face:r.tree_index,x:s.x_mm,y:s.y_mm,
   w:s.width_mm*cos+s.height_mm*sin,h:s.height_mm*cos+s.width_mm*sin,angle:s.rotation_deg};
 });
}
const get=id=>devices.find(d=>d.id===id);
const pin=(id,p)=>id+':'+p;
function join(a,i,b,j,color='#0878cd'){
 return {a:pin(a,i),b:pin(b,j),color,area:1.5};
}
function place(k,x,y,face=0,source=null){
 if(!call('pm_activate_cabinet_view',face))throw Error('CAD');
 const index=catalog.indexOf(k),detail=C.detailed.indexOf(k);
 const ok=source?call('pm_place_source_part',blocks.indexOf(source),source.native_catalog_id):k==='rail'||k==='duct'?call('pm_add_extensible',k==='rail'?0:1,-width/2+45,y,width/2-45,y):
  index>=0?call('pm_place_catalog',index):call('pm_place_detailed_part',detail,bank[detail].native_catalog_id);
 if(!ok)throw Error('CAD');
 const id=read('pm_layout_state').selected_uuid;
 if(k!=='rail'&&k!=='duct'){
  if(!call('pm_move_selected',x,y,0)){call('pm_delete_selected');throw Error('CAD')}
  const rail=devices.find(d=>d.kind==='rail'&&d.face===face&&Math.abs(d.y-y)<1&&Math.abs(x-d.x)<d.w/2);
  if(rail&&['breaker','relay','terminal','single'].includes(k))call('pm_attach_selected',rail.id);
 }
 refresh();return id;
}
function starter(){
 if(call('pm_has_work')||!PanelCabinet.insert(1,800,1200,[true,true,false,2],3,[0,0,0,0]))throw Error('CAD');
 PanelCabinet.refresh();refresh();
 const rows=devices.filter(d=>d.kind==='rail').sort((a,b)=>a.y-b.y);
 const supply=place('supply',208,rows[0].y),q=place('breaker',-210,rows[0].y),k=place('relay',-50,rows[0].y);
 const part=kind=>devices.find(d=>d.kind===kind).id;
 const start=part('start'),stop=part('stop'),lamp=part('pilot');
 const red='#bd2937',black='#263850';
 const feed=blocks.find(b=>b.order_code==='2106-1201');
 const through=x=>place('terminal',x,rows[2].y,0,feed);
 const x1=through(-75),x2=through(75);
 wires=[join(supply,'+',q,1,red),join(supply,0,q,3,black),join(q,2,stop,21,red),
  join(stop,22,start,13),join(start,14,k,'A1'),join(k,11,stop,22),join(k,14,k,'A1'),
  join(k,'A2',x2,1,black),join(x2,2,q,4,black),join(k,14,x1,1),join(x1,2,lamp,'X1'),
  join(lamp,'X2',x2,1,black)];
 const separate=power.mode==='three';
 if(separate)power.drive.interlock=stop;
 const phases=['+','L2','L3'],colors=['#70442a','#1c2532','#748394'];
 for(let i=0;i<3;i++){
  const breaker=place('single',-240+i*35,rows[1].y);
  const contact=place('relay',-50+i*65,rows[1].y);
  if(separate){
   // Three independent load relays with coils parallel to the holding relay.
   const load=place('pilot',-100+i*100,200,1);
   const block=through(-40+i*40);
   power.drive.pins[i]=pin(block,2);
   wires.push(join(supply,phases[i],breaker,1,colors[i]),join(breaker,2,contact,11,colors[i]),
    join(k,14,contact,'A1'),join(x2,2,contact,'A2'),join(contact,14,block,1,colors[i]),
    join(block,2,load,'X1',colors[i]),join(load,'X2',x2,2));
  }
 }
 if(!separate)place('single',-135,rows[1].y);
 // Use dimensioned two-clamp spares at an 8 mm pitch on the bottom DIN rail.
 const strip=['2106-1201','2106-1204','2052-307'].map(code=>blocks.find(b=>b.order_code===code));
 for(let i=0;i<30;i++){
  const source=strip[i>=26?2:i>=20?1:0];
  place('terminal',i<15?-212+i*8:100+(i-15)*8,rows[2].y,0,source);
 }
 call('pm_activate_cabinet_view',0);
}
const dialog=document.createElement('dialog');
dialog.id='dc-studio';document.body.append(dialog);
const ns='http://www.w3.org/2000/svg';
function svg(tag,attrs,parent,text){
 const e=document.createElementNS(ns,tag);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 if(text!==undefined)e.textContent=text;
 parent.append(e);return e;
}
const rect=(g,x,y,width,height,fill,rx=2)=>svg('rect',{x,y,width,height,fill,rx,stroke:'#425267','stroke-width':.8},g);
const dot=(g,cx,cy,r,fill)=>svg('circle',{cx,cy,r,fill,stroke:'#152b43','stroke-width':1},g);
const text=(g,x,y,str,size=13,fill='#102540')=>svg('text',{x,y,'text-anchor':'middle','font-size':size,fill,'font-weight':700},g,str);
// A reversible view transform only. All native edits stay in millimetres.
let assembled=true;
const perspective=()=>assembled&&door===800&&width===760&&height===1160;
const hinge=()=>-width/2-55;
const lens=.090,foreshortening=.423;
function screenPosition(d){
 if(!d.face)return [d.x,d.y];
 const distance=door/2-d.x;
 if(!perspective())return [hinge()-distance,d.y];
 const scale=1/(1-lens*distance/door);
 return [hinge()-distance*foreshortening*scale,d.y*scale];
}
function localPosition(face,x,y){
 if(!face)return [x,y];
 const offset=hinge()-x;
 if(!perspective())return [door/2-offset,y];
 const distance=offset/(foreshortening+lens*offset/door);
 return [door/2-distance,y*(1-lens*distance/door)];
}
function paint(g,d){
 const {w,h,kind:k,id}=d,l=-w/2,t=-h/2;
 if(['start','stop','reset','pilot','selector','breaker','single','relay','supply','meter','controller'].includes(k)){
  const face=svg('image',{href:'face-'+k+'.webp',x:l,y:t,width:w,height:h,preserveAspectRatio:'none'},g);
  if(k==='selector'&&pressed.has(id))face.setAttribute('transform','rotate(50)');
  if(['start','stop','reset','pilot','selector'].includes(k)){
   if(k==='pilot'&&solution.on?.has(id))dot(g,0,0,w*.51,'#0aff7bd9');
   text(g,0,h/2+21,label(k),12);
  }else if(k==='supply'){
   rect(g,l+4,1,w-8,h*.21,'#172a40');
   text(g,0,h*.16,modeLabel(),Math.min(13,w/10),'white');
  }else if(k==='controller'||k==='meter'){
   const v=solution.readings?.get(id)?.v;
   text(g,0,-h*.06,v!=null?fmt(v)+' V':solution.on?.has(id)?'24 V':'—',Math.min(14,w/6),'#66fff0');
  }else{
   const closed=k==='relay'?solution.on?.has(id):!pressed.has(id);
   rect(g,l+2,h*.2,w-4,h*.065,closed?'#27c588':'#e7473e');
  }
  if(selected===id)svg('rect',{x:l-3,y:t-3,width:w+6,height:h+6,fill:'none',stroke:'#00c4d6','stroke-width':3},g);
  return;
 }
 if(k==='terminal'){
  const finish=d.source?.source_record.finish||'';
  const face=/green|yellow/.test(finish)?'earth':/blue/.test(finish)?'neutral':'terminal';
  svg('image',{href:'face-'+face+'.webp',x:l,y:t,width:w,height:h,preserveAspectRatio:'none'},g);
  if(selected===id)rect(g,l,-h*.07,w,h*.14,'#00edf7',0);
  return;
 }
 if(k==='rail'||k==='duct'){
  const vertical=h>w;
  const body=svg('g',{transform:vertical?'rotate(90)':'rotate(0)'},g);
  const span=Math.max(w,h),depth=Math.min(w,h);
  rect(body,-span/2,-depth/2,span,depth,k==='rail'?'url(#dc-din)':'url(#dc-duct)');
  if(k==='rail')for(let x=10;x<span-8;x+=26)rect(body,x-span/2,-3,13,6,'#253342',2);
  return;
 }
 rect(g,l,t,w,h,'url(#dc-shell)');
 if(k==='rocker')rect(g,l+1,t+1,w-2,h-2,pressed.has(id)?'#07ad7d':'#2e3841');
 if(k==='diode')dot(g,0,0,3,solution.on?.has(id)?'#54fe82':'#263953');
 if(selected===id)svg('rect',{x:l-3,y:t-3,width:w+6,height:h+6,fill:'none',stroke:'#00c4d6','stroke-width':3},g);
}
function draw(){
 const stage=$('dc-svg'),angled=perspective(),left=angled?hinge()-380:-width/2-(door?door+55:0);
 $('dc-angle').hidden=!(door===800&&width===760&&height===1160);
 $('dc-angle').setAttribute('aria-pressed',String(!!angled));
 stage.replaceChildren();pins.clear();
 stage.setAttribute('viewBox',[left-48,-height/2-(angled?165:110),width/2-left+140,height+(angled?275:174)].join(' '));
 stage.style.width=stage.style.height=zoom*100+'%';
 const defs=svg('defs',{},stage);
 for(const [key,pitch] of [['din',26],['duct',12]]){
  const pattern=svg('pattern',{id:'dc-'+key,width:pitch,height:1,patternUnits:'userSpaceOnUse',viewBox:'0 0 '+pitch+' 1',preserveAspectRatio:'none'},defs);
  pattern.setAttribute('height',key==='din'?35:40);
  svg('image',{href:'face-'+key+'.webp',width:pitch,height:1,preserveAspectRatio:'none'},pattern);
 }
 for(const [id,colors] of [['dc-metal',['#677482','#f1f3f5','#9daab6','#f4f4f5','#788692']],['dc-shell',['#d2dbe4','#ffffff','#ccd5df']]]){
  const gradient=svg('linearGradient',{id,x2:'0%',y2:'100%'},defs);
  colors.forEach((c,i)=>svg('stop',{offset:i/(colors.length-1),'stop-color':c},gradient));
 }
 if(angled){
  svg('image',{href:'face-enclosure.webp',x:-430,y:-670,width:860,height:1340},stage);
  svg('image',{href:'face-open-door.webp',x:hinge()-390,y:-670,width:420,height:1340},stage);
 }else for(const [x,w] of [[-width/2,width],[left,door]]){
  if(!w)continue;
  rect(stage,x-17,-height/2-17,w+34,height+34,'url(#dc-metal)');
  rect(stage,x-8,-height/2-8,w+16,height+16,'#3c4855');
  svg('image',{href:'face-'+(x===left&&door?'door':'plate')+'.webp',x,y:-height/2,width:w,height,preserveAspectRatio:'none'},stage);
  for(const a of [x+12,x+w-12])for(const b of [height/2-12,12-height/2])dot(stage,a,b,4,'#546274');
 }
 const dimensions=door?width+40:width;
 const outerH=door?height+40:height;
 // Cabinet fittings and dimension extensions stay outside the mounting area.
 if(door&&!angled){
  for(const y of [-height*.36,height*.36]){
   rect(stage,-width/2-40,y-24,28,48,'url(#dc-metal)');
   rect(stage,-width/2-30,y-29,9,58,'url(#dc-metal)');
  }
  rect(stage,left+20,-68,23,136,'url(#dc-metal)');
  rect(stage,left+25,-54,12,95,'#223448');
  for(const x of [-width/2+26,width/2-26]){
   rect(stage,x-25,height/2+16,50,24,'url(#dc-metal)');
   dot(stage,x,-height/2-29,13,'url(#dc-metal)');
   dot(stage,x,-height/2-29,7,'#f3f5f7');
  }
  for(const y of [-height/2-17,height/2+9])rect(stage,-width/2-23,y,width+46,10,'url(#dc-metal)');
 }
 const edge=width/2+18,top=-height/2-(angled?104:40);
 svg('path',{d:'M'+(-edge)+' '+(top+16)+'v-30m0 14h'+(edge*2)+'m0 -14v30 M'+(edge+9)+' '+(-height/2-18)+'h24m-12 0v'+(height+36)+'m-12 0h24',fill:'none',stroke:'#607992','stroke-width':2},stage);
 text(stage,0,top-12,dimensions+' mm',34,'var(--ink)');
 text(stage,width/2+51,0,outerH+' mm',24,'var(--ink)').setAttribute('transform','rotate(-90 '+(width/2+51)+' 0)');
 const boxes=[],ducts=[],back=svg('g',{},stage),lines=svg('g',{},stage),front=svg('g',{},stage);
 for(const d of devices.filter(d=>d.face<=1)){
  const {kind:k,id,w,h}=d,[x,y]=screenPosition(d),support=['rail','duct'].includes(k);
  const g=svg('g',{transform:'translate('+x+' '+y+')','data-id':id,cursor:'move'},support?back:front);
  svg('title',{},g,d.name);
  const surface=angled&&d.face?svg('g',{transform:'scale(.72 1)'},g):g;
  paint(surface,d);
  if(k==='duct')ducts.push({x,y,vertical:h>w,span:Math.max(w,h)});
  if(support)continue;
  boxes.push({l:x-w/2-3,r:x+w/2+3,t:y-h/2-3,b:y+h/2+3});
  const terminals=C.ports(d,power.mode);
  const lead=power.mode==='three'?power.drive.pins.findIndex(key=>key.startsWith(id+':')):-1;
  if(lead!==-1)text(g,0,h/2+30,'UVW'[lead],17,'#063964');
  terminals.forEach((p,i)=>{
   const sign=i<terminals.length/2?-1:1;
   const split=Math.ceil(terminals.length/2),n=sign<0?split:terminals.length-split;
   pins.set(pin(id,p),{x:x+((i%split+.5)/n-.5)*w*(angled && d.face ? .72 : 1),y:y+sign*h/2,sign,p,id});
  });
 }
 let skipped=0;
 wires.forEach((wire,i)=>{
  const a=pins.get(wire.a),b=pins.get(wire.b);
  const exit=p=>({x:p.x,y:p.y+6*p.sign});
  if(!routes.has(wire))routes.set(wire,a&&b&&C.route(exit(a),exit(b),boxes,ducts));
  const path=routes.get(wire);
  if(!path){skipped++;return}
  const points=[a,...path,b].map(p=>p.x+','+p.y).join(' ');
  const stroke=solution.volts?.(wire.a)>1e-6?'#ed7402':wire.color;
  const line=svg('polyline',{points,stroke,fill:'none','stroke-width':active===i?7:2+Math.sqrt(wire.area),'stroke-linejoin':'round','data-wire':i,cursor:'pointer'},lines);
  svg('title',{},line,wire.area+' mm²');
 });
 for(const [key,p] of pins){
  const circle=dot(stage,p.x,p.y,Math.min(6,get(p.id).w*.4/Math.ceil(C.ports(get(p.id),power.mode).length/2)),key===from?'#ffbf35':solution.volts?.(key)>1e-6?'#ff9b27':'#01eafa');
  circle.dataset.pin=key;circle.style.cursor='crosshair';svg('title',{},circle,get(p.id).name+' · '+terminalName(key));
  if(selected===p.id&&get(p.id).w>14&&C.ports(get(p.id),power.mode).length<=4)text(stage,p.x,p.y+p.sign*13+3,terminalName(key),10);
 }
 $('dc-missing').textContent=skipped?skipped+translate(' unrouted',' ohne Weg',' láìsí ọ̀nà',' no route'):'';
}
function record(next){
 routes.clear();
 const checked=C.validate({version:1,wires:next},devices,power.mode);
 history.push(wires);if(history.length>60)history.shift();future=[];wires=checked;from='';
}
function stop(){power.state=PanelDrive.reset();probe=[];sim=false;pressed.clear();coils.clear();solution={}}
function button(parent,str,fn,id){
 const b=document.createElement('button');b.type='button';b.textContent=str;
 if(id)b.id=id;b.onclick=()=>guard(fn);parent.append(b);return b;
}
function guard(fn){
 try{fn()}catch(e){$('dc-status').textContent=translate('Check part, pair or available space','Bauteil, Verbindung oder Platz prüfen','Ṣàyẹ̀wò ohun èlò àti àyè','Check part, wire or space')}
}
function selectPin(key){
 if(sim){
  probe=probe.length===1?[probe[0],key]:[key];
  selected=key.split(':')[0];active=-1;render();return;
 }
 active=-1;selected=key.split(':')[0];
 if(!from||key===from)from=from?'':key;
 else{
  const w={a:from,b:key,color:$('dc-color').value,area:Number($('dc-area').value)};
  record([...wires,w]);active=wires.length-1;
 }
 render();
}
function reposition(d,x,y,snap){
 const rail=snap&&['breaker','relay','single','terminal'].includes(d.kind)&&devices.find(r=>
  r.kind==='rail'&&r.face===d.face&&Math.abs(r.y-y)<20&&Math.abs(r.x-x)+d.w/2<=r.w/2);
 if(rail)y=rail.y;
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)+d.w/2>(d.face?door:width)/2||
  Math.abs(y)+d.h/2>height/2||devices.some(other=>other.id!==d.id&&other.face===d.face&&
   other.kind!=='rail'&&Math.abs(other.x-x)<(other.w+d.w)/2&&Math.abs(other.y-y)<(other.h+d.h)/2))throw Error();
 if(!call('pm_activate_cabinet_view',d.face)||!call('pm_select_instance',d.id)||
    !call('pm_move_selected',x,y,d.angle))throw Error();
 if(rail)call('pm_attach_selected',rail.id);
 refresh();
}
function modelRef(parent,value,id){
 const input=document.createElement('input');
 input.type='text';input.id=id;input.maxLength=100;input.value=value||'';
 input.placeholder=translate('Make · model · data sheet','Hersteller · Typ · Datenblatt','Olùṣe · irú · ìwé','Maker · model · data sheet');
 input.ariaLabel=input.placeholder;input.className='ac-reference';parent.append(input);
 return input;
}
function drivePanel(t){
 const panel=$('drive-panel');
 panel.hidden=!ac()||!call('pm_has_work');
 if(panel.hidden)return;
 const three=power.mode==='three',d=power.drive,s=power.state;
 panel.replaceChildren();
 const summary=document.createElement('summary');
 summary.textContent=three?t('Motor & fault study','Motor und Fehlerstrom','Mọ́tò àti àṣìṣe','Motor and fault study'):t('Fault study','Fehlerstrom','Àṣìṣe','Fault study');
 panel.append(summary);
 if(sim){
  if(solution.fault)return;
  const out=document.createElement('output');out.id='drive-results';panel.append(out);
  const m=solution.motor;
  if(m){
   const state=s.tripped?t('Tripped','Ausgelöst','Ti já','Trip')+' · '+fmt(s.tripTime)+' s':
    !m.sequence?t('No three-phase feed','Keine drei Phasen','Kò sí fáàsì mẹ́ta','No three-phase supply'):
    s.locked?t('Locked','Blockiert','Títì','Locked'):m.sequence===1?'U V W':'W V U';
   out.textContent=(d.reference?d.reference+'\n':'')+state+' · '+fmt(s.time)+' s\n'+fmt(s.speed*30/Math.PI)+' rpm · '+fmt(m.torque)+' N·m\n'+fmt(m.amps)+' A · I²t '+fmt(100*s.heat/1.44)+' %';
   const heat=document.createElement('progress');heat.max=1.44;heat.value=s.heat;panel.append(heat);
   for(const seconds of [.1,1,10]){
    button(panel,'+'+seconds+' s',()=>{
     PanelDrive.advance(d,s,power.hz,power.voltage/Math.sqrt(3),m.sequence,seconds);render();
    },'drive-'+Math.round(seconds*10));
   }
   button(panel,s.locked?t('Unlock','Lösen','Tú','Unlock'):t('Lock shaft','Welle blockieren','Ti ọ̀pá','Lock shaft'),()=>{
    s.locked=!s.locked;if(s.locked)s.speed=0;render();
   },'drive-lock');
   if(s.tripped)button(panel,t('Reset below 50%','Rücksetzen unter 50%','Tún un ṣe ní ìsàlẹ̀ 50%','Reset below 50%'),()=>{
    if(s.heat<.72&&!m.sequence&&!s.locked){s.tripped=false;render()}
   },'drive-reset').disabled=s.heat>=.72||!!m.sequence||s.locked;
  }
  const fault=document.createElement('p');fault.id='drive-fault';
  fault.textContent='Ik · '+(probe.length===2?fmt(solution.prospective(...probe))+' A RMS':
   t('Probe two supply nodes','Zwei Versorgungspunkte messen','Yan ibùdó méjì','Pick two supply nodes'));
  panel.append(fault);
  return;
 }
 const note=document.createElement('p');
 note.textContent=t('Example values. Enter total fault-loop impedance.','Beispielwerte. Gesamte Schleifenimpedanz eingeben.','Àpẹẹrẹ. Tẹ iye àyíká sí i.','Sample values. Enter total loop impedance.');
 panel.append(note);
 const ref=three?modelRef(panel,d.reference,'drive-reference'):null;
 const selects=[],contact=document.createElement('select');
 if(three){
  const blocks=devices.filter(item=>item.kind==='terminal'&&item.face<=1);
  for(const [i,name] of ['U','V','W'].entries()){
   const row=document.createElement('label'),select=document.createElement('select');
   select.id='motor-'+name;
   select.add(new Option('—',''));
   for(const block of blocks)for(const p of C.ports(block)){
    const key=pin(block.id,p);
    select.add(new Option(block.name+' · '+p,key,false,key===d.pins[i]));
   }
   selects.push(select);row.append(name,select);panel.append(row);
  }
  contact.id='motor-interlock';contact.ariaLabel='NC 21–22';
  contact.add(new Option('NC 21–22 · —',''));
  for(const stop of devices.filter(d=>d.kind==='stop'))contact.add(new Option('NC 21–22 · '+stop.name,stop.id,false,d.interlock===stop.id));
  panel.append(contact);
  button(panel,t('Disconnect motor','Motor trennen','Yọ mọ́tò','Disconnect motor'),()=>{d.pins=[];d.interlock='';render()});
 }
 const inputs=[];
 for(const [key,[unit,,min,max]] of Object.entries(PanelDrive.fields)){
  if(!three&&!['resistance','reactance'].includes(key))continue;
  const field=numberField(panel,key,unit,d[key],min,max);
  field.ariaLabel=unit;
  inputs.push([key,field]);
 }
 button(panel,t('Apply','Übernehmen','Lò ó','Apply'),()=>{
  const next={...d};
  for(const [k,input] of inputs){
   if(!input.reportValidity())return;
   next[k]=input.valueAsNumber;
  }
  if(three){next.reference=ref.value;next.pins=selects.map(el=>el.value).filter(Boolean);next.interlock=next.pins.length?contact.value:''}
  power.drive=PanelDrive.validate(next,devices);render();
 },'drive-apply');
}
// Pick a device without hitting millimetre-wide parts at cabinet scale.
function terminalPicker(inspect){
 const pick=document.createElement('select');
 pick.id='dc-device';
 const title=translate('Select a wired or spare device','Gerät oder Reserve wählen','Yan ohun èlò','Pick wired or spare part');
 pick.ariaLabel=title;
 pick.add(new Option(title,''));
 for(const d of devices){
  if(d.face>1||!C.ports(d,power.mode).length)continue;
  const text=(d.source?.order_code||label(d.kind))+' · '+d.name+' ('+fmt(d.x)+', '+fmt(d.y)+')';
  pick.add(new Option(text,d.id,false,d.id===selected));
 }
 pick.hidden=pick.length===1;
 pick.onchange=()=>{selected=pick.value;active=-1;render()};
 inspect.append(pick);
}
function terminalButtons(inspect,part){
 const ports=C.ports(part,power.mode);
 if(!ports.length)return;
 const board=document.createElement('div');
 board.id='dc-terminals';
 const r=part.source?.source_record;
 const group=r&&part.source.topology!=='common'?r.clampCount/r.levelCount:ports.length;
 for(const [index,p] of ports.entries()){
  const key=pin(part.id,p),v=solution.volts?.(key);
  const links=wires.filter(w=>w.a===key||w.b===key);
  const b=button(board,'',()=>selectPin(key));
  b.dataset.terminal=p;
  const chosen=key===from||probe.includes(key);
  b.classList.toggle('chosen',chosen);
  b.setAttribute('aria-pressed',String(chosen));
  const tag=document.createElement('b');
  tag.textContent=terminalName(key);
  b.append(tag);
  const detail=document.createElement('span');
  if(r&&group<ports.length)detail.append('L'+(1+Math.floor(index/group))+' · ');
  if(sim)detail.append(fmt(v)+' V ');
  if(!links.length)detail.append(translate('Unwired','Unverdrahtet','Kò ní okùn','No wire'));
  for(const w of links){
   const other=w.a===key?w.b:w.a;
   const dest=get(other.split(':')[0]);
   const line=document.createElement('small');
   line.style.borderInlineStart='4px solid '+w.color;
   line.textContent=dest.name+' · '+terminalName(other)+' / '+w.area+' mm²';
   detail.append(line);
  }
  b.append(detail);
 }
 inspect.append(board);
}
function render(){
 if(!get(power.drive.interlock))power.drive.interlock='';
 if(power.drive.pins.some(key=>!get(key.split(':')[0])))power.drive.pins=[];
 if(sim){
  solution=C.solve(devices,wires,pressed,coils,power);
  coils=solution.coils||new Set();
 }
 const t=translate,part=get(selected),inspect=$('dc-inspect'),w=wires[active];
 $('dc-run').textContent=sim?'■ '+t('End','Ende','Parí','End'):'▶ '+t('Run','Start','Ṣiṣẹ́','Run');
 $('dc-status').textContent=sim?({
  source:t('Use one supply','Ein Netzteil einsetzen','Lo orísun kan','Use one supply'),
  nonlinear:t('Disconnect DC LED for AC','DC-LED für AC trennen','Yọ LED DC fún AC','Remove DC LED for AC'),
  limit:t('Over 128 unknown nodes','Über 128 unbekannte Knoten','Ó ju ibi 128 lọ','Over 128 unknown nodes'),
  singular:t('Unsolved network','Netz nicht lösbar','Kò yanjú','No solution'),
  short:t('Short circuit','Kurzschluss','Ìsopọ̀ kúkúrú','Short circuit'),
  unstable:t('Unstable loop','Instabile Schleife','Àyípo àìdúró','Unstable loop')
 }[solution.fault]||modeLabel()+' · '+t('Powered','Aktiv','Ń ṣiṣẹ́','On')+' '+solution.on.size):
 from?get(from.split(':')[0]).name+' · '+terminalName(from)+' → …':t('Pick two terminals','Zwei Klemmen wählen','Yan ibùdó méjì','Pick two terminals');
 for(const e of dialog.querySelectorAll('[data-edit]'))e.disabled=sim||!call('pm_has_work');
 if(!call('pm_has_work'))$('dc-status').textContent=PanelCabinet.words()[12];
 $('dc-count').textContent=devices.length+t(' parts · ',' Teile · ',' ẹ̀yà · ',' parts · ')+wires.length+t(' wires',' Leiter',' okùn',' wires');
 $('dc-undo').disabled=sim||!history.length;$('dc-redo').disabled=sim||!future.length;
 draw();
 inspect.replaceChildren();terminalPicker(inspect);
 const caption=document.createElement('strong');inspect.append(caption);
 const remove=t('Delete','Löschen','Pa rẹ́','Remove');
 if(w){
  const describe=k=>get(k.split(':')[0])?.name+' · '+terminalName(k);
  caption.textContent=describe(w.a)+' → '+describe(w.b);
  $('dc-color').value=w.color;$('dc-area').value=w.area;
  if(!sim){
   for(const side of ['a','b']){
    const list=document.createElement('select');
    list.ariaLabel=side.toUpperCase();
    for(const [key,p] of pins)list.add(new Option(get(p.id).name+' · '+terminalName(key),key,false,w[side]===key));
    list.onchange=()=>guard(()=>{
     const value=list.value;list.value=w[side];
     record(wires.map(x=>x===w?{...w,[side]:value}:x));render();
    });
    inspect.append(list);
   }
   button(inspect,t('Apply','Übernehmen','Lò ó','Apply'),()=>{record(wires.map(x=>x===w?{...w,color:$('dc-color').value,area:Number($('dc-area').value)}:x));render()});
   button(inspect,remove,()=>{record(wires.filter(x=>x!==w));active=-1;render()});
  }
 }else if(part){
  caption.textContent=part.name+' · '+Math.round(part.w*10)/10+' × '+Math.round(part.h*10)/10+' mm';
  const reading=solution.readings?.get(part.id);
  if(reading){
   const out=document.createElement('output');
   const ref=power.values.get(part.id)?.reference;
   out.textContent=(ref?ref+' · ':'')+fmt(reading.v)+' V RMS'+(reading.amps==null?'':' · '+fmt(reading.amps*1000)+' mA · '+fmt(reading.p)+' W · '+fmt(reading.q)+' var');
   inspect.append(out);
  }
  if(part.source){
   const {order_code,source_record:r,topology}=part.source;
   const facts=document.createElement('p');
   facts.textContent='WAGO '+order_code+' · '+r.finish+' · '+r.connectionTechnology+' · '+r.nominalCrossSectionMm2+' mm² · '+topology+' · '+r.levelCount+' × '+r.clampCount/r.levelCount;
   if(r.ratedCurrent!=null)facts.textContent+=' · '+r.ratedCurrent+' A';
   if(r.nominalVoltage!=null)facts.textContent+=' · '+r.nominalVoltage+' V';
   if(r.ratingStandard)facts.textContent+=' · '+r.ratingStandard;
   if(r.ratingPage)facts.textContent+=' · p. '+r.ratingPage;
   inspect.append(facts,AdigunSourceCatalogue.sourceCheck(part.source));
  }else if(!['rail','duct'].includes(part.kind)){
   const note=document.createElement('small');inspect.append(note);note.textContent=t('Illustrative model · no manufacturer validation','Beispielmodell · keine Herstellerprüfung','Àpẹẹrẹ · kò sí ìmúdájú láti ọ̀dọ̀ ilé iṣẹ́','Example model · maker never verify am');
  }
  terminalButtons(inspect,part);
  if(!sim){
   if(ac()&&PanelAC.loads.includes(part.kind)){
    const model=power.values.get(part.id)||PanelAC.defaults(part.kind);
    const group=document.createElement('fieldset');
    const legend=document.createElement('legend');legend.textContent='AC · RLC';group.append(legend);
    const ref=modelRef(group,model.reference,'load-reference');
    const fields=[['r','Ω',.01,1e7],['l','mH',0,1e5],['c','µF',0,1e5]];
    if(part.kind==='relay')fields.push(['pickup','V min',.01,1000]);
    const inputs=fields.map(([name,unit,min,max])=>numberField(group,name,unit,model[name],min,max));
    const matching=devices.filter(item=>item.kind===part.kind&&item.id!==part.id&&power.values.get(item.id)?.reference);
    if(matching.length){
     const reuse=document.createElement('select');reuse.id='ac-reuse';
     reuse.add(new Option(t('Copy model','Modell kopieren','Da àwòṣe kọ','Copy model'),''));
     for(const item of matching)reuse.add(new Option(power.values.get(item.id).reference,item.id));
     reuse.onchange=()=>{
      const saved=power.values.get(reuse.value);
      if(!saved)return;
      ref.value=saved.reference;
      inputs.forEach((v,i)=>v.value=saved[fields[i][0]]);
     };
     group.append(reuse);
    }
    button(group,t('Apply','Übernehmen','Lò ó','Apply'),()=>{
     const next={...model,reference:PanelDrive.reference(ref.value)};
     inputs.forEach((v,i)=>{if(!v.reportValidity())throw Error();next[fields[i][0]]=v.valueAsNumber});
     power.values.set(part.id,next);render();
    },'ac-apply');
    inspect.append(group);
   }
   if(!['rail','duct'].includes(part.kind)){
    const fields=['x','y'].map(axis=>{
     const row=document.createElement('label'),input=document.createElement('input');
     input.type='number';input.step='any';input.value=part[axis];input.id='dc-pos-'+axis;
     row.append(axis.toUpperCase(),input,'mm');inspect.append(row);return input;
    });
    button(inspect,t('Move','Verschieben','Gbé','Move'),()=>{
     reposition(part,fields[0].valueAsNumber,fields[1].valueAsNumber,false);render();
    },'dc-move');
   }
   const links=wires.filter(x=>[x.a,x.b].some(k=>k.startsWith(selected+':')));
   button(inspect,remove+(links.length?' ('+links.length+' ↔)':''),()=>{
    if(links.length&&!confirm(t('Remove part and connected wires?','Teil und Leitungen löschen?','Pa ẹ̀yà àti okùn rẹ̀?','Remove part and wires?')))return;
    const keep=wires.filter(x=>![x.a,x.b].some(k=>k.startsWith(selected+':')));
    if(!call('pm_activate_cabinet_view',part.face)||!call('pm_select_instance',selected)||!call('pm_delete_selected'))throw Error();
    wires=keep;history=[];future=[];from=selected='';refresh();render();
   });
  }
 }
 $('ac-mode').disabled=sim;
 $('ac-config').hidden=!ac();
 $('ac-summary').textContent=solution.readings?fmt(solution.watts)+' W · '+fmt(solution.vars)+' var · PF '+fmt(Math.hypot(solution.watts,solution.vars)>1e-9?solution.watts/Math.hypot(solution.watts,solution.vars):null):'';
 if(solution.lines){
  const amps=document.createElement('div'),names=power.mode==='three'?['L1','L2','L3','N']:['L','N'];
  amps.id='ac-lines';
  amps.textContent=solution.lines.map((value,i)=>names[i]+' '+fmt(value*1000)+' mA').join(' · ');
  $('ac-summary').append(amps);
 }
 const meter=$('dc-probe');
 meter.hidden=!sim;
 if(sim){
  const [a,b]=probe.map(key=>solution.volts?.(key));
  meter.textContent=probe.map(key=>get(key.split(':')[0]).name+' · '+terminalName(key)).join(' ↔ ')+
   (probe.length===2?' = '+(a==null||b==null?'—':fmt(ac()?solution.difference(...probe):a-b)+' V'):' · '+t('Pick two terminals','Zwei Klemmen wählen','Yan ibùdó méjì','Pick two terminals'));
 }
 drivePanel(t);
 const list=$('dc-wires');list.replaceChildren();
 for(const [i,w] of wires.entries()){
  const describe=p=>get(p.split(':')[0])?.name+' '+terminalName(p);
  const b=button(list,describe(w.a)+' → '+describe(w.b),()=>{active=i;from=selected='';render()});
  b.style.borderLeft='5px solid '+w.color;b.classList.toggle('chosen',active===i);
 }
 const operators=$('dc-operators');operators.replaceChildren();operators.hidden=!sim;
 for(const d of devices.filter(d=>['start','stop','reset','selector','rocker','breaker','single'].includes(d.kind)).sort((a,b)=>a.face===b.face?0:b.face-a.face)){
  const b=button(operators,label(d.kind)+(d.kind==='single'?' · '+d.name:''),()=>toggle(d));
  b.title=d.name;
  b.dataset.control=d.kind;b.disabled=!sim;b.classList.toggle('chosen',pressed.has(d.id));
 }
}
function toggle(d){
 selected=d.id;active=-1;
 if(sim){
  if(pressed.has(d.id))pressed.delete(d.id);else pressed.add(d.id);
  if(['start','stop','reset'].includes(d.kind)){
   const result=C.solve(devices,wires,pressed,coils,power);
   coils=result.coils||new Set();pressed.delete(d.id);
  }
 }
 render();
}
function point(e){
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('dc-svg').getScreenCTM().inverse());
 return [p.x,p.y];
}
function gestures(){
 const svg=$('dc-svg');let drag;
 svg.onpointerdown=e=>guard(()=>{
  const {pin,wire}=e.target.dataset;
  if(pin)return selectPin(pin);
  if(wire!=null){active=Number(wire);from=selected='';render();return}
  const d=get(e.target.closest('[data-id]')?.dataset.id);
  if(!d){from=selected='';active=-1;render();return}
  if(sim)return toggle(d);
  svg.setPointerCapture(e.pointerId);drag={d,pos:point(e)};
 });
 svg.onpointermove=e=>{
  if(!drag)return;
  const [x,y]=point(e),g=svg.querySelector('[data-id="'+drag.d.id+'"]');
  const [u,v]=screenPosition(drag.d);
  g?.setAttribute('transform','translate('+(u+x-drag.pos[0])+' '+(v+y-drag.pos[1])+')');
 };
 svg.onpointercancel=()=>{drag=null;render()};
 svg.onpointerup=e=>guard(()=>{
  if(!drag)return;
  const {d,pos}=drag;drag=null;selected=d.id;active=-1;
  const [x,y]=point(e),snap=v=>Math.round(v/5)*5;
  if(Math.hypot(x-pos[0],y-pos[1])>4){
   const [sx,sy]=screenPosition(d);
   const [u,v]=localPosition(d.face,sx+x-pos[0],sy+y-pos[1]).map(snap);
   try{reposition(d,u,v,true)}catch(err){render();throw err}
  }
  render();
 });
}
function cabinetSetup(left,right,palette){
 const t=translate,names=PanelCabinet.words(),a=PanelCabinet.settings();
 const ready=!!call('pm_has_work');
 let spec=ready?(/^PanelMaster_([0-5])_(\d+)x(\d+)x(\d+)_([012])_([01])\.mwt$/.exec(
  Module.ccall('pm_cabinet_file','string',[],[]))?.slice(1).map(Number)):[1,800,1200,300,0,0];
 const panel=document.createElement('section');panel.id='dc-templates';
 const tabs=document.createElement('nav');tabs.id='dc-tabs';
 left.insertBefore(tabs,palette);left.insertBefore(panel,palette);
 const properties=document.createElement('details');properties.id='dc-spec';
 right.querySelector('h3').after(properties);
 const summary=document.createElement('summary');summary.textContent=a[0];properties.append(summary);
 properties.open=!ready;properties.hidden=!spec;
 const inputs=[];
 function field(i,name,opts){
  const row=document.createElement('label'),input=document.createElement(opts?'select':'input');
  if(opts)opts.forEach((v,j)=>input.add(new Option(v,j)));
  else{input.type='number';input.min=i===3?50:250;input.max=i===3?1500:3000;input.required=true}
  input.id='dc-dimension-'+i;if(ready)input.dataset.edit='';
  row.append(name,input,opts?'':'mm');properties.append(row);inputs[i]=input;
 }
 field(1,names[6]);field(2,names[7]);field(3,a[1]);field(4,a[2],a.slice(3,6));field(5,a[6],a.slice(7,9));
 function values(){
  const next=spec.slice();
  inputs.forEach((input,i)=>{if(!input.reportValidity())throw Error();next[i]=Number(input.value)});
  return next;
 }
 function preview(){
  if(ready)return;
  const [kind,w,h]=values();
  width=w-(kind===5?0:40);height=h-(kind===5?0:40);door=kind===5?0:kind===2?w/2:w;
  draw();
 }
 for(const input of inputs.filter(Boolean))input.onchange=()=>guard(preview);
 const apply=button(properties,a[9],()=>{
  const next=values();
  if(!PanelCabinet.resize(next)){$('dc-status').textContent=a[10];return}
  spec=next;refresh();render();$('dc-status').textContent=a[11];
 },'dc-size');apply.hidden=!ready;apply.dataset.edit='';
 function fill(){
  inputs.forEach((input,i)=>input.value=spec[i]);
  inputs[3].parentNode.hidden=spec[0]===5;
  inputs[5].parentNode.hidden=[2,5].includes(spec[0]);
 }
 if(spec)fill();
 const templates=button(tabs,t('Templates','Vorlagen','Àwọn àwòṣe','Templates'),()=>tab(true));
 const parts=button(tabs,t('Components','Bauteile','Àwọn ẹ̀yà','Components'),()=>tab(false));
 function tab(show){
  templates.classList.toggle('chosen',show);parts.classList.toggle('chosen',!show);
  panel.hidden=!show;palette.hidden=show;
 }
 if(ready){
  tabs.hidden=true;tab(false);return;
 }
 const list=document.createElement('div');list.id='dc-cabinet-types';panel.append(list);
 const choices=document.createElement('fieldset');
 const legend=document.createElement('legend');legend.textContent=t('Starter kit','Startpaket','Ohun èlò ìbẹ̀rẹ̀','Starter kit');choices.append(legend);
 function check(str){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.checked=true;
  label.append(input,str);choices.append(label);return input;
 }
 const rails=check(names[8]),ducts=check(names[9]),protection=check(names[10]);
 const controls=check(t('Door controls','Türbedienung','Ìṣàkóso ilẹ̀kùn','Door controls'));
 const rows=document.createElement('select');rows.id='dc-rows';rows.ariaLabel=names[8];
 for(const n of [1,2,3])rows.add(new Option(n+' × '+names[8],n));
 choices.append(rows);
 rails.onchange=()=>{if(!rails.checked)protection.checked=false};
 protection.onchange=()=>{if(protection.checked)rails.checked=true};
 rows.onchange=()=>rails.checked=true;
 const icons=['M9 10H51V50H9ZM9 15H51M45 27v8','M15 4H45V55H15ZM15 50H45M39 24v8','M6 9H54V51H6ZM30 9V51M25 25v9M35 25v9','M6 14L30 5L54 14V17H6ZM10 17V53H50V17M21 39h18M21 43h18M21 47h18','M9 9H51V51H9ZM15 15h1M44 15h1M15 45h1M44 45h1','M7 11H53V49H7ZM12 16h1M47 16h1M12 44h1M47 44h1'];
 const presets=PanelCabinet.sizes.map(([w,h],kind)=>[kind,w,h,kind===5?50:300,kind===4?2:0]);
 presets.push([0,400,500,200,2],[1,600,1800,400,0],[2,1600,2000,500,0],[3,800,1000,350,1]);
 presets.forEach(([kind,w,h,depth,material])=>{
  const b=button(list,names[kind]+' · '+w+' × '+h,()=>{
   spec=[kind,w,h,depth,material,0];fill();
   for(const node of list.children)node.classList.toggle('chosen',node===b);
   rows.value=h>=700?'3':h>=500?'2':'1';
   controls.disabled=kind===5;
   preview();
  });
  const icon=svg('svg',{viewBox:'0 0 60 60',width:58,height:58},b);
  svg('path',{d:icons[kind],fill:'none',stroke:'currentColor','stroke-width':1.7},icon);b.prepend(icon);
 });
 panel.append(choices);
 button(panel,names[12],()=>{
  const next=values(),[k,w,h]=next;
  if(!PanelCabinet.insert(k,w,h,[rails.checked,ducts.checked,protection.checked,k===5||!controls.checked?0:2],+rows.value,[0,0,0,0]))throw Error();
  if(!PanelCabinet.resize(next))throw Error();
  PanelCabinet.refresh();refresh();layout();render();
 },'dc-insert');
 const kit=button(panel,t('Insert wired cabinet','Verdrahteten Schrank einsetzen','Fi àpótí oníwaya sí i','Insert wired cabinet'),()=>{
  starter();layout();render();
 },'dc-kit');
 kit.title='800 × 1200 mm · '+modeLabel();
 if(power.mode==='three')kit.textContent+=' · 3φ';
 panel.prepend(kit);list.children[1].click();tab(true);
}

function numberField(parent,name,unit,value,min,max){
 const row=document.createElement('label'),input=document.createElement('input');
 input.type='number';input.step='any';input.min=min;input.max=max;input.required=true;
 input.id='ac-'+name;input.value=value;
 row.append(input,unit);parent.append(row);return input;
}
function supplyControls(header,t){
 const select=document.createElement('select');select.id='ac-mode';select.ariaLabel='AC / DC';
 for(const [id,title] of [['dc','24 V DC'],['ac','1φ AC'],['three','3φ AC']])
  select.add(new Option(title,id,false,id===power.mode));
 header.querySelector('b').replaceWith(select);
 select.onchange=()=>{
  const mode=select.value;
  if(mode!=='three'&&wires.some(w=>[w.a,w.b].some(p=>/:L[23]$/.test(p)))){
   select.value=power.mode;
   $('dc-status').textContent=t('Disconnect L2 and L3 first','L2 und L3 zuerst trennen','Yọ L2 àti L3','Disconnect L2 and L3 first');return;
  }
  power.mode=mode;power.voltage=mode==='three'?400:230;
  history=[];future=[];from='';active=-1;routes.clear();layout();render();
 };
 const group=document.createElement('fieldset');group.id='ac-config';
 const legend=document.createElement('legend');legend.textContent=power.mode==='three'?'L1 ↔ L2 · RMS':'L ↔ N · RMS';
 group.append(legend);
 const voltage=numberField(group,'voltage','V',power.voltage,1,1000),hz=numberField(group,'hz','Hz',power.hz,1,400);
 for(const [field,key] of [[voltage,'voltage'],[hz,'hz']]){
  if(call('pm_has_work'))field.dataset.edit='';
  field.onchange=()=>{if(field.reportValidity()){power[key]=field.valueAsNumber;draw()}else field.value=power[key]};
 }
 const out=document.createElement('output');out.id='ac-summary';group.append(out);
 const drive=document.createElement('details');drive.id='drive-panel';
 $('dc-inspect').before(group,drive);
}
function layout(){
 const t=translate;
 dialog.innerHTML='<header><b>24 V DC</b><span id="dc-status" role="status"></span><span id="dc-missing"></span></header><main><svg id="dc-svg" xmlns="http://www.w3.org/2000/svg"></svg></main><aside id="dc-parts"></aside><aside id="dc-right"><h3></h3><section id="dc-probe"></section><section id="dc-inspect"></section><section><input id="dc-color" type="color" value="#0279d3"><select id="dc-area"></select></section><section id="dc-operators"></section><details><summary></summary><section id="dc-wires"></section></details></aside><footer><span id="dc-count"></span><span></span></footer>';
 const header=dialog.querySelector('header'),left=$('dc-parts'),footer=dialog.querySelector('footer');
 $('dc-right').querySelector('h3').textContent=t('Properties','Eigenschaften','Àwọn ànímọ́','Properties');
 dialog.querySelector('summary').textContent=t('Connections','Verbindungen','Àwọn ìsopọ̀','Connections');
 $('dc-color').ariaLabel=t('Colour','Farbe','Àwọ̀','Colour');
 $('dc-area').ariaLabel='mm²';
 for(const value of [.5,.75,1,1.5,2.5,4,6])$('dc-area').add(new Option(value+' mm²',value,false,value===1.5));
 const title=document.createElement('h3');title.textContent=t('Cabinets & parts','Schränke und Teile','Àpótí àti ẹ̀yà','Cabinet & parts');left.append(title);
 const palette=document.createElement('section');left.append(palette);
 button(left,t('Native CAD library','CAD-Bibliothek','Àkójọ CAD','CAD library'),()=>{
  dialog.close();AdigunStarter.open('components');
 },'dc-native');
 const filter=document.createElement('input'),options=document.createElement('select');
 filter.id='dc-filter';filter.type='search';filter.placeholder=t('Search parts or WAGO code','Teil oder WAGO-Nr.','Ṣàwárí ẹ̀yà tàbí WAGO','Search part or WAGO code');
 options.id='dc-wago';options.ariaLabel='WAGO';
 const check=document.createElement('details'),caption=document.createElement('summary');
 caption.textContent=t('Check dimensions','Maße prüfen','Ṣàyẹ̀wò ìwọ̀n','Check dimensions');
 options.onchange=()=>{
  check.hidden=!options.length;
  if(options.length)check.replaceChildren(caption,AdigunSourceCatalogue.sourceCheck(blocks[options.value]));
 };
 check.id='dc-evidence';
 palette.append(filter,options,check);
 const search=()=>{
  const q=filter.value.trim().toLowerCase();
  options.replaceChildren();
  blocks.forEach((v,i)=>{
   if((v.manufacturer+' '+v.order_code+' '+v.source_record.finish+' '+v.topology).toLowerCase().includes(q))
    options.add(new Option(v.order_code+' · '+v.source_record.clampCount+' × '+v.width_mm+' mm',i));
  });
  options.hidden=!options.length;options.onchange();
  for(const b of palette.querySelectorAll('button'))b.hidden=b.id==='dc-add-wago'?!options.length:!b.textContent.toLowerCase().includes(q);
 };
 filter.oninput=search;search();
 let dragging=null,drop=null;
 const stage=$('dc-svg');
 stage.ondragover=e=>{if(dragging&&!sim)e.preventDefault()};
 stage.ondrop=e=>{
  if(!dragging||sim)return;
  e.preventDefault();
  drop=point(e);dragging.click();dragging=drop=null;
 };
 for(const entry of ['wago','supply','breaker','single','relay','terminal','selector','start','stop','reset','pilot','controller','meter','rocker','diode','rail','duct']){
  const custom=entry==='wago',k=custom?'terminal':entry;
  const b=button(palette,custom?'+ WAGO':label(k),()=>{
   const source=custom?blocks[options.value]:null;
   if(custom&&!source)throw Error();
   const face=door&&(drop?drop[0]<-width/2-27:['pilot','start','stop','reset','controller','selector'].includes(k))?1:0;
   const near=get(selected),row=near?.kind==='rail'&&['relay','single','breaker','terminal'].includes(k)?near:null;
   const span=face?door:width;
   const wide=['rail','duct'].includes(k);
   const detail=bank[C.detailed.indexOf(k)];
   const w=wide?span-90:source?.width_mm||detail?.native_width_mm||(k==='controller'?96:36);
   const h=wide?35:source?.height_mm||detail?.native_height_mm||(face&&k!=='controller'?32:97);
   if(drop){
    const [px,py]=localPosition(face,...drop);
    const x=wide?0:Math.round(px/5)*5;
    let y=Math.round(py/5)*5;
    if(face&&wide)throw Error();
    const rail=devices.find(d=>d.kind==='rail'&&d.face===face&&Math.abs(d.y-y)<20&&Math.abs(x-d.x)<d.w/2);
    if(rail&&['relay','single','breaker','terminal'].includes(k))y=rail.y;
    if(Math.abs(x)+w/2>span/2||Math.abs(y)+h/2>height/2||
     devices.some(d=>d.face===face&&d.kind!=='rail'&&Math.abs(d.x-x)<(w+d.w)/2&&Math.abs(d.y-y)<(h+d.h)/2))throw Error();
    selected=place(k,x,y,face,source);active=-1;from='';render();return;
   }
   for(let y=row?.y??(-height/2+h/2+40);y<=(row?.y??(height/2-h/2));y+=25){
    for(let x=wide?0:-span/2+55+w/2;x<=span/2-w/2;x+=wide?span:10){
     if(devices.some(d=>d.face===face&&d.kind!=='rail'&&Math.abs(d.x-x)<(w+d.w)/2+4&&Math.abs(d.y-y)<(h+d.h)/2+5))continue;
     selected=place(k,x,y,face,source);active=-1;from='';render();return;
    }
   }
   throw Error();
  },'dc-add-'+entry);b.dataset.edit='';
  b.draggable=true;
  b.ondragstart=e=>{if(sim){e.preventDefault();return}dragging=b;e.dataTransfer.setData('text/plain',label(k))};
  b.ondragend=()=>{dragging=drop=null};
  const icon=svg('svg',{viewBox:'-52 -49 104 98',width:48,height:40,'aria-hidden':true},b);
  const w=k==='supply'?90:k==='breaker'?38:k==='rail'||k==='duct'?90:k==='controller'?65:k==='single'?18:k==='meter'?80:k==='relay'?36:66;
  const h=['breaker','relay','single'].includes(k)?86:k==='controller'?65:k==='supply'?55:k==='meter'?44:['pilot','start','stop','reset','selector'].includes(k)?66:30;
  paint(icon,{kind:k,w,h,id:'icon'});icon.querySelectorAll('text').forEach(e=>e.remove());b.prepend(icon);

 }
 const angle=button(header,t('Angled door','Türwinkel','Igun ilẹ̀kùn','Angled door'),()=>{
  assembled=!assembled;routes.clear();zoom=1;draw();
 },'dc-angle');
 angle.title=t('Toggle angled or flat view','Winkel oder Ansicht von vorn','Yí ojú ilẹ̀kùn padà','Switch angled or flat view');
 button(header,'−',()=>{zoom=Math.max(1,zoom/1.35);draw()});
 button(header,'+',()=>{zoom=Math.min(8,zoom*1.35);draw()});
 button(header,t('Fit','Einpassen','Bá a mu','Fit'),()=>{zoom=1;draw()});
 button(header,'↶',()=>{future.push(wires);wires=history.pop();active=-1;render()},'dc-undo');
 button(header,'↷',()=>{history.push(wires);wires=future.pop();active=-1;render()},'dc-redo');
 button(header,'ZIP ↓',()=>$('save-project').click(),'dc-save');
 button(header,'▶',()=>{if(sim)stop();else sim=true;from='';render()},'dc-run');
 button(header,'×',()=>dialog.close(),'dc-close');
 footer.lastChild.textContent=ac()?t('RMS · example impedances · no protection checks','Effektivwerte · Beispielimpedanzen · keine Schutzprüfung','RMS · àpẹẹrẹ · kò sí àyẹ̀wò ààbò','RMS · sample loads · no protection check'):t('Ideal DC · functional pins · no ratings or protection checks','Ideal DC · Funktionspins · keine Schutzprüfung','DC àpẹẹrẹ · kò sí àyẹ̀wò ààbò','Ideal DC · no protection check');
 function activate(){
  const ready=!!call('pm_has_work');
  cabinetSetup(left,$('dc-right'),palette);
  for(const entry of palette.children)entry.disabled=!ready;
  $('dc-inspect').hidden=!ready;
  $('dc-area').parentNode.hidden=!ready;
  $('dc-wires').parentNode.hidden=!ready;
  for(const id of ['dc-run','dc-save'])$(id).disabled=!ready;
 }
 activate();supplyControls(header,t);gestures();
 const scroller=dialog.querySelector('main');
 scroller.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.shiftKey)return;
  e.preventDefault();
  const box=scroller.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
  const before=zoom;zoom=Math.max(1,Math.min(8,zoom*(e.deltaY>0?.85:1.18)));
  const u=(scroller.scrollLeft+x)*zoom/before,v=(scroller.scrollTop+y)*zoom/before;
  $('dc-svg').style.width=$('dc-svg').style.height=zoom*100+'%';
  scroller.scrollTo(u-x,v-y);
 },{passive:false});
}
async function open(){
 await load();
 stop();active=-1;from=selected='';zoom=1;
 if(call('pm_has_work')){
  refresh();
  const valid=w=>[w.a,w.b].every(p=>get(p.split(':')[0]));
  if(!wires.every(valid)){wires=wires.filter(valid);history=[];future=[]}
 }
 else {devices=[];width=760;height=1160;door=800}
 AdigunStarter.close(false);
 layout();dialog.showModal();bounds();render();
}
function bounds(){
 if(!frameElement)return;
 parent.document.getElementById('studio')?.classList.toggle('dc-compact',dialog.open&&innerHeight<=400);
 if(dialog.open)dialog.style.setProperty('--dc-top',Math.max(4,parent.document.querySelector('.studio-toolbar').getBoundingClientRect().bottom-frameElement.getBoundingClientRect().top+6)+'px')}
window.addEventListener('resize',bounds);
dialog.onclose=()=>{bounds();stop();PanelCabinet.refresh();$('canvas').focus()};
globalThis.PanelCircuitStudio={open,
 async verify(value,registry){
  await load();
  const parts=registry.instances.map(identify);
  const config=value.power?PanelAC.settings(value.power,parts):initial();
  return {power:config,wires:C.validate(value,parts,config.mode)};
 },
 restore(data){power=data?.power||initial();wires=data?.wires||[];history=[];future=[];stop()},
 exportBytes(registry){
  const ids=new Set(registry.instances.map(r=>r.uuid));
  const live=wires.filter(w=>[w.a,w.b].every(p=>ids.has(p.split(':')[0])));
  const {state,...saved}=power;
  const drive={...power.drive};
  if(!ids.has(drive.interlock))drive.interlock='';
  if(drive.pins.some(key=>!ids.has(key.split(':')[0])))drive.pins=[];
  const config={...saved,drive,values:[...power.values].filter(([id])=>ids.has(id))};
  if(!live.length&&!ac()&&!config.values.length&&!drive.pins.length)return null;
  const bytes=new TextEncoder().encode(JSON.stringify({version:1,wires:live,power:config}));
  if(bytes.length>262144)throw Error('Control circuit exceeds 256 KiB');
  return bytes;
 }
};
})();
