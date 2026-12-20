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
async function load(){bank=(await AdigunDetailedModels.getCatalogue()).parts}
function identify(r){
 const index=bank.findIndex(p=>p.native_catalog_id===r.catalog_id);
 return {id:r.uuid,kind:index<0?C.kind(r.catalog_id):C.detailed[index]};
}
function refresh(){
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
function place(k,x,y,face=0){
 if(!call('pm_activate_cabinet_view',face))throw Error('CAD');
 const index=catalog.indexOf(k),detail=C.detailed.indexOf(k);
 const ok=k==='rail'||k==='duct'?call('pm_add_extensible',k==='rail'?0:1,-width/2+45,y,width/2-45,y):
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
 for(let i=0;i<12;i++)place('terminal',-55+i*10,rows[2].y);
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
  if(pressed.has(id))dot(g,0,0,w*.21,'white');
  text(g,0,h/2+21,label(k),12);
 }else{
  rect(g,l,t,w,h,k==='terminal'?'#88c7de':'url(#dc-shell)');
  if(k==='supply'){
   for(let i=0;i<11;i++)for(let j=0;j<4;j++)dot(g,l+13+i*13,t+11+j*11,3.8,'#243648');
   rect(g,l+8,4,w-16,24,'#243648');text(g,0,21,'24 V DC',14,'white');
  }else if(k==='controller'){
   rect(g,l+6,t+8,w-12,h*.52,'#0d293e');
   text(g,0,-12,solution.on?.has(id)?'24 V':'—',15,'#58edfa');
   for(let i=-1;i<=1;i++)dot(g,i*20,24,5,'#527087');
  }else if(w>16&&h>30){
   const closed=k==='relay'?solution.on?.has(id):!pressed.has(id);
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
 const dimensions=PanelCabinet.envelope(0)?.width_mm||width;
 text(stage,0,-height/2-48,dimensions+' mm',28);
 text(stage,width/2+51,0,height+' mm',24).setAttribute('transform','rotate(-90 '+(width/2+51)+' 0)');
 const boxes=[],ducts=[],back=svg('g',{},stage),lines=svg('g',{},stage),front=svg('g',{},stage);
 for(const d of devices.filter(d=>d.face<=1)){
  const {kind:k,id,w,h,y}=d,x=xOf(d),support=['rail','duct'].includes(k);
  const g=svg('g',{transform:'translate('+x+' '+y+')','data-id':id,cursor:'move'},support?back:front);
  svg('title',{},g,d.name);paint(g,d);
  if(k==='duct')ducts.push({x,y,vertical:h>w,span:Math.max(w,h)});
  if(support)continue;
  boxes.push({l:x-w/2-3,r:x+w/2+3,t:y-h/2-3,b:y+h/2+3});
  const terminals=C.terminals[k]||[];
  terminals.forEach((p,i)=>{
   const sign=i<terminals.length/2?-1:1;
   pins.set(pin(id,p),{x:x+(terminals.length===4?(i%2?.24:-.24)*w:0),y:y+sign*h/2,sign,p,id});
  });
 }
 let skipped=0;
 wires.forEach((wire,i)=>{
  const a=pins.get(wire.a),b=pins.get(wire.b);
  const exit=p=>({x:p.x,y:p.y+6*p.sign});
  const path=a&&b&&C.route(exit(a),exit(b),boxes,ducts);
  if(!path){skipped++;return}
  const points=[a,...path,b].map(p=>p.x+','+p.y).join(' ');
  const stroke=solution.volts?.(wire.a)===24?'#ed7402':wire.color;
  const line=svg('polyline',{points,stroke,fill:'none','stroke-width':active===i?7:2+Math.sqrt(wire.area),'stroke-linejoin':'round','data-wire':i,cursor:'pointer'},lines);
  svg('title',{},line,wire.area+' mm²');
 });
 for(const [key,p] of pins){
  const circle=dot(stage,p.x,p.y,Math.min(6,get(p.id).w*.37),key===from?'#ffbf35':solution.volts?.(key)===24?'#ff9b27':'#01eafa');
  circle.dataset.pin=key;circle.style.cursor='crosshair';svg('title',{},circle,get(p.id).name+' · '+p.p);
  if(selected===p.id)text(stage,p.x,p.y+p.sign*13+3,p.p,10);
 }
 $('dc-missing').textContent=skipped?skipped+translate(' unrouted',' ohne Weg',' láìsí ọ̀nà',' no route'):'';
}
