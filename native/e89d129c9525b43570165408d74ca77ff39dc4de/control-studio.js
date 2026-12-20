/* Native cabinet control view. All placements and positions come from the CAD
   engine. Only wires are supplementary project data. */
(()=>{
'use strict';
const C=PanelControl,$=id=>document.getElementById(id);
const call=(name,...args)=>Module.ccall(name,'number',args.map(v=>typeof v),args);
const read=name=>JSON.parse(Module.ccall(name,'string',[],[]));
let bank=[],wires=[],selected='',active=-1,from='',sim=false,zoom=1,coils=new Set(),pressed=new Set();
let devices=[],width,height,door,history=[],future=[],solution={},pins=new Map();
const catalog=['breaker','relay','selector','controller','start','stop','reset','pilot'];
const lang=()=>document.documentElement.lang;
const translate=(en,de,yo,pcm)=>({de,yo,pcm})[lang()]||en;
const label=k=>{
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
 const x1=place('terminal',-75,rows[2].y),x2=place('terminal',75,rows[2].y);
 wires=[join(supply,'+',q,1,red),join(supply,0,q,3,black),join(q,2,stop,21,red),
  join(stop,22,start,13),join(start,14,k,'A1'),join(k,11,stop,22),join(k,14,k,'A1'),
  join(k,'A2',x2,1,black),join(x2,2,q,4,black),join(k,14,x1,1),join(x1,2,lamp,'X1'),
  join(lamp,'X2',x2,1,black)];
 for(let i=0;i<4;i++)place('single',-240+i*30,rows[1].y);
 for(let i=0;i<3;i++)place('relay',-50+i*65,rows[1].y);
 const accents=['blue','green-yellow'].map(color=>blocks.find(b=>b.source_record.finish===color&&b.width_mm<=8&&b.source_record.clampCount===2));
 for(let i=0;i<30;i++)place('terminal',(i<15?-212+i*8:100+(i-15)*8),rows[2].y,0,i>=26?accents[1]:i>=20?accents[0]:null);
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
const xOf=d=>d.x+(d.face?-(width+door)/2-55:0);
function paint(g,d){
 const {w,h,kind:k,id}=d,l=-w/2,t=-h/2;
 if(k==='terminal'){
  const finish=d.source?.source_record.finish||'';
  const fill=/green|yellow/.test(finish)?'#f2cf28':/blue/.test(finish)?'#189be9':/orange/.test(finish)?'#fc9226':'#ced8de';
  rect(g,l,t,w,h,fill,.5);
  for(const yy of [-h*.28,h*.28])dot(g,0,yy,Math.min(w*.31,2.4),'#162330');
  rect(g,l,-h*.07,w,h*.14,selected===id?'#00edf7':fill==='#f2cf28'?'#078242':'#fafafa',0);
  return;
 }
 const color=({start:'#059963',stop:'#e33332',reset:'#ffb11b',pilot:solution.on?.has(id)?'#44ff76':'#20594d',selector:'#303e4d'})[k];
 if(k==='rail'||k==='duct'){
  rect(g,l,t,w,h,'url(#dc-metal)');
  const vertical=h>w;
  for(let i=9;i<Math.max(w,h)-4;i+=k==='rail'?26:12){
   if(vertical)rect(g,l+4,t+i,w-8,3,'#334356');
   else rect(g,l+i,t+5,k==='rail'?12:3,k==='rail'?5:h-10,'#334356');
  }
  return;
 }
 if(color){
  dot(g,0,0,w/2,'url(#dc-metal)');dot(g,0,0,w*.38,color);
  if(k==='pilot'&&solution.on?.has(id))dot(g,0,0,w*.7,'#29fc7166');
  if(pressed.has(id))dot(g,0,0,w*.21,'white');
  text(g,0,h/2+21,label(k),12);
 }else{
  rect(g,l,t,w,h,'url(#dc-shell)');
  if(k==='supply'){
   for(let i=0;i<11;i++)for(let j=0;j<4;j++)dot(g,l+(i+1)*w/12,t+(j+1)*h/11,Math.min(w/34,h/27),'#243648');
   rect(g,l+8,1,w-16,h*.23,'#243648');text(g,0,h*.17,'24 V DC',Math.min(14,h*.17),'white');
   for(let i=1;i<=6;i++){
    rect(g,l+i*w/7-w/18,h*.31,w/9,h*.16,'#fcbd38');
    dot(g,l+i*w/7,h*.39,h*.042,'#202e41');
   }
  }else if(k==='controller'){
   rect(g,l+6,t+8,w-12,h*.52,'#0d293e');
   text(g,0,-12,solution.on?.has(id)?'24 V':'—',15,'#58edfa');
   for(let i=-1;i<=1;i++)dot(g,i*20,24,5,'#527087');
  }else if(k==='meter'){
   rect(g,l+2,t+3,w-4,h-6,'#283646');
   text(g,0,4,solution.on?.has(id)?'24.0 V':'—',13,'#35e9f9');
  }else if(k==='rocker'){
   rect(g,l+1,t+1,w-2,h-2,pressed.has(id)?'#07ad7d':'#2e3841');
  }else if(w>16&&h>30){
   const closed=k==='relay'?solution.on?.has(id):!pressed.has(id);
   if(k==='breaker')rect(g,-.45,t,.9,h,'#485664',0);
   rect(g,l+1,t+17,w-2,2,k==='relay'?'#0871d6':'#f3504c',0);
   rect(g,l+2,-13,w-4,26,'#1c344b');
   rect(g,l+3,closed?-11:1,w-6,10,closed?'#2185cd':'#ed553a');
   text(g,0,-17,k==='relay'?'K':'Q',9);
   for(const y of [t+10,-t-10])for(const x of (w>25?[-7,7]:[0])){
    dot(g,x,y,4,'#566779');rect(g,x-2,y-.5,4,1,'#eee');
   }
  }else if(k==='diode')dot(g,0,0,3,solution.on?.has(id)?'#54fe82':'#263953');
 }
 if(selected===id)svg('rect',{x:l-3,y:t-3,width:w+6,height:h+6,fill:'none',stroke:'#00c4d6','stroke-width':3},g);
}
function draw(){
 const stage=$('dc-svg'),left=-width/2-(door?door+55:0);
 stage.replaceChildren();pins.clear();
 stage.setAttribute('viewBox',[left-48,-height/2-110,width/2-left+140,height+174].join(' '));
 stage.style.width=stage.style.height=zoom*100+'%';
 const defs=svg('defs',{},stage);
 for(const [id,colors] of [['dc-metal',['#677482','#f1f3f5','#9daab6','#f4f4f5','#788692']],['dc-shell',['#d2dbe4','#ffffff','#ccd5df']]]){
  const gradient=svg('linearGradient',{id,x2:'0%',y2:'100%'},defs);
  colors.forEach((c,i)=>svg('stop',{offset:i/(colors.length-1),'stop-color':c},gradient));
 }
 for(const [x,w] of [[-width/2,width],[left,door]]){
  if(!w)continue;
  rect(stage,x-17,-height/2-17,w+34,height+34,'url(#dc-metal)');
  rect(stage,x-8,-height/2-8,w+16,height+16,'#3c4855');
  rect(stage,x,-height/2,w,height,'url(#dc-shell)');
  for(const a of [x+12,x+w-12])for(const b of [height/2-12,12-height/2])dot(stage,a,b,4,'#546274');
 }
 const dimensions=door?width+40:width;
 const outerH=door?height+40:height;
 // Cabinet fittings and dimension extensions stay outside the mounting area.
 if(door){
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
 const edge=width/2+18,top=-height/2-40;
 svg('path',{d:'M'+(-edge)+' '+(top+16)+'v-30m0 14h'+(edge*2)+'m0 -14v30 M'+(edge+9)+' '+(-height/2-18)+'h24m-12 0v'+(height+36)+'m-12 0h24',fill:'none',stroke:'#607992','stroke-width':2},stage);
 text(stage,0,-height/2-48,dimensions+' mm',28,'var(--ink)');
 text(stage,width/2+51,0,outerH+' mm',24,'var(--ink)').setAttribute('transform','rotate(-90 '+(width/2+51)+' 0)');
 const boxes=[],ducts=[],back=svg('g',{},stage),lines=svg('g',{},stage),front=svg('g',{},stage);
 for(const d of devices.filter(d=>d.face<=1)){
  const {kind:k,id,w,h,y}=d,x=xOf(d),support=['rail','duct'].includes(k);
  const g=svg('g',{transform:'translate('+x+' '+y+')','data-id':id,cursor:'move'},support?back:front);
  svg('title',{},g,d.name);paint(g,d);
  if(k==='duct')ducts.push({x,y,vertical:h>w,span:Math.max(w,h)});
  if(support)continue;
  boxes.push({l:x-w/2-3,r:x+w/2+3,t:y-h/2-3,b:y+h/2+3});
  const terminals=C.ports(d);
  terminals.forEach((p,i)=>{
   const sign=i<terminals.length/2?-1:1;
   const split=Math.ceil(terminals.length/2),n=sign<0?split:terminals.length-split;
   pins.set(pin(id,p),{x:x+((i%split+.5)/n-.5)*w,y:y+sign*h/2,sign,p,id});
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
  const stroke=solution.volts?.(wire.a)===24?'#ed7402':wire.color;
  const line=svg('polyline',{points,stroke,fill:'none','stroke-width':active===i?7:2+Math.sqrt(wire.area),'stroke-linejoin':'round','data-wire':i,cursor:'pointer'},lines);
  svg('title',{},line,wire.area+' mm²');
 });
 for(const [key,p] of pins){
  const circle=dot(stage,p.x,p.y,Math.min(6,get(p.id).w*.4/Math.ceil(C.ports(get(p.id)).length/2)),key===from?'#ffbf35':solution.volts?.(key)===24?'#ff9b27':'#01eafa');
  circle.dataset.pin=key;circle.style.cursor='crosshair';svg('title',{},circle,get(p.id).name+' · '+p.p);
  if(selected===p.id&&get(p.id).w>14&&C.ports(get(p.id)).length<=4)text(stage,p.x,p.y+p.sign*13+3,p.p,10);
 }
 $('dc-missing').textContent=skipped?skipped+translate(' unrouted',' ohne Weg',' láìsí ọ̀nà',' no route'):'';
}
function record(next){
 routes.clear();
 const checked=C.validate({version:1,wires:next},devices);
 history.push(wires);if(history.length>60)history.shift();future=[];wires=checked;from='';
}
function stop(){probe=[];sim=false;pressed.clear();coils.clear();solution={}}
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
function render(){
 if(sim){
  solution=C.solve(devices,wires,pressed,coils);
  coils=solution.coils||new Set();
 }
 const t=translate,part=get(selected),inspect=$('dc-inspect'),w=wires[active];
 $('dc-run').textContent=sim?'■ '+t('End','Ende','Parí','End'):'▶ '+t('Run','Start','Ṣiṣẹ́','Run');
 $('dc-status').textContent=sim?({
  source:t('Use one DC supply','Ein Netzteil einsetzen','Lo orísun kan','Use one supply'),
  short:t('Short circuit','Kurzschluss','Ìsopọ̀ kúkúrú','Short circuit'),
  unstable:t('Unstable loop','Instabile Schleife','Àyípo àìdúró','Unstable loop')
 }[solution.fault]||'24 V DC · '+t('Powered','Aktiv','Ń ṣiṣẹ́','On')+' '+solution.on.size):
 from?get(from.split(':')[0]).name+' · '+from.split(':')[1]+' → …':t('Pick two terminals','Zwei Klemmen wählen','Yan ibùdó méjì','Pick two terminals');
 for(const e of dialog.querySelectorAll('[data-edit]'))e.disabled=sim||!call('pm_has_work');
 if(!call('pm_has_work'))$('dc-status').textContent=PanelCabinet.words()[12];
 $('dc-count').textContent=devices.length+t(' parts · ',' Teile · ',' ẹ̀yà · ',' parts · ')+wires.length+t(' wires',' Leiter',' okùn',' wires');
 $('dc-undo').disabled=sim||!history.length;$('dc-redo').disabled=sim||!future.length;
 draw();
 inspect.replaceChildren();
 const caption=document.createElement('strong');inspect.append(caption);
 const remove=t('Delete','Löschen','Pa rẹ́','Remove');
 if(w){
  const describe=k=>get(k.split(':')[0])?.name+' · '+k.split(':')[1];
  caption.textContent=describe(w.a)+' → '+describe(w.b);
  $('dc-color').value=w.color;$('dc-area').value=w.area;
  if(!sim){
   for(const side of ['a','b']){
    const list=document.createElement('select');
    list.ariaLabel=side.toUpperCase();
    for(const [key,p] of pins)list.add(new Option(get(p.id).name+' · '+p.p,key,false,w[side]===key));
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
  if(part.source){
   const {order_code,source_record:r,topology}=part.source;
   const facts=document.createElement('p');
   facts.textContent='WAGO '+order_code+' · '+r.finish+' · '+r.connectionTechnology+' · '+r.nominalCrossSectionMm2+' mm² · '+topology+' · '+r.levelCount+' × '+r.clampCount/r.levelCount;
   inspect.append(facts);
  }
  for(const p of C.ports(part)){
   const key=pin(selected,p),v=solution.volts?.(key);
   const b=button(inspect,p+(sim?' · '+(v==null?'—':v+' V'):''),()=>selectPin(key));b.classList.toggle('chosen',key===from||probe.includes(key));
  }
  if(!sim){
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
 const meter=$('dc-probe');
 meter.hidden=!sim;
 if(sim){
  const [a,b]=probe.map(key=>solution.volts?.(key));
  meter.textContent=probe.map(key=>get(key.split(':')[0]).name+' · '+key.split(':')[1]).join(' ↔ ')+
   (probe.length===2?' = '+(a==null||b==null?'—':(a-b)+' V'):' · '+t('Pick two terminals','Zwei Klemmen wählen','Yan ibùdó méjì','Pick two terminals'));
 }
 const list=$('dc-wires');list.replaceChildren();
 for(const [i,w] of wires.entries()){
  const describe=p=>get(p.split(':')[0])?.name+' '+p.split(':')[1];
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
   const result=C.solve(devices,wires,pressed,coils);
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
  g?.setAttribute('transform','translate('+(xOf(drag.d)+x-drag.pos[0])+' '+(drag.d.y+y-drag.pos[1])+')');
 };
 svg.onpointercancel=()=>{drag=null;render()};
 svg.onpointerup=e=>guard(()=>{
  if(!drag)return;
  const {d,pos}=drag;drag=null;selected=d.id;active=-1;from='';
  const [x,y]=point(e),snap=v=>Math.round(v/5)*5;
  if(Math.hypot(x-pos[0],y-pos[1])>4){
   const u=snap(d.x+x-pos[0]),v=snap(d.y+y-pos[1]);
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
 kit.title='800 × 1200 mm · 24 V DC';
 panel.prepend(kit);list.children[1].click();tab(true);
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
 palette.append(filter,options);
 const search=()=>{
  const q=filter.value.trim().toLowerCase();
  options.replaceChildren();
  blocks.forEach((v,i)=>{
   if((v.manufacturer+' '+v.order_code+' '+v.source_record.finish+' '+v.topology).toLowerCase().includes(q))
    options.add(new Option(v.order_code+' · '+v.source_record.clampCount+' × '+v.width_mm+' mm',i));
  });
  options.hidden=!options.length;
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
    const x=wide?0:Math.round((drop[0]+(face?(width+door)/2+55:0))/5)*5;
    let y=Math.round(drop[1]/5)*5;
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
  const w=k==='supply'?90:k==='breaker'?38:k==='rail'||k==='duct'?90:k==='controller'?65:32;
  const h=['breaker','relay','single'].includes(k)?86:k==='controller'?65:k==='supply'?55:30;
  paint(icon,{kind:k,w,h,id:'icon'});icon.querySelectorAll('text').forEach(e=>e.remove());b.prepend(icon);

 }
 button(header,'−',()=>{zoom=Math.max(1,zoom/1.35);draw()});
 button(header,'+',()=>{zoom=Math.min(8,zoom*1.35);draw()});
 button(header,t('Fit','Einpassen','Bá a mu','Fit'),()=>{zoom=1;draw()});
 button(header,'↶',()=>{future.push(wires);wires=history.pop();active=-1;render()},'dc-undo');
 button(header,'↷',()=>{history.push(wires);wires=future.pop();active=-1;render()},'dc-redo');
 button(header,'ZIP ↓',()=>$('save-project').click(),'dc-save');
 button(header,'▶',()=>{if(sim)stop();else sim=true;from='';render()},'dc-run');
 button(header,'×',()=>dialog.close(),'dc-close');
 footer.lastChild.textContent=t('Ideal DC · functional pins · no ratings or protection checks','Ideal DC · Funktionspins · keine Schutzprüfung','DC àpẹẹrẹ · kò sí àyẹ̀wò ààbò','Ideal DC · no protection check');
 function activate(){
  const ready=!!call('pm_has_work');
  cabinetSetup(left,$('dc-right'),palette);
  for(const entry of palette.children)entry.disabled=!ready;
  $('dc-inspect').hidden=!ready;
  $('dc-area').parentNode.hidden=!ready;
  $('dc-wires').parentNode.hidden=!ready;
  for(const id of ['dc-run','dc-save'])$(id).disabled=!ready;
 }
 activate();gestures();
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
 async verify(value,registry){await load();return C.validate(value,registry.instances.map(identify))},
 restore(data){wires=data||[];history=[];future=[];stop()},
 exportBytes(registry){
  const ids=new Set(registry.instances.map(r=>r.uuid));
  const live=wires.filter(w=>[w.a,w.b].every(p=>ids.has(p.split(':')[0])));
  return live.length?new TextEncoder().encode(JSON.stringify({version:1,wires:live})):null;
 }
};
})();
