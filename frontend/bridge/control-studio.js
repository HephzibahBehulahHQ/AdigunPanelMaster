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
