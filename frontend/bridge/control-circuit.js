/* One ideal DC control supply. Nodes are native UUID:terminal pairs. Pin names
   are functional teaching labels, never inferred manufacturer pinouts. */
(function(root){
'use strict';
const terminals={
 supply:['+','0'],breaker:['1','3','2','4'],relay:['A1','11','A2','14'],
 start:['13','14'],stop:['21','22'],reset:['13','14'],selector:['13','14'],
 pilot:['X1','X2'],terminal:['1','2'],diode:['+','−'],controller:['+','0'],
 single:['1','2'],rocker:['13','14'],meter:['+','0']
};
const kinds={Breaker2P:'breaker',Relay:'relay',GreenSelectorWCollar_22mm:'selector',
 Controller_96x96mm:'controller',PM_Start_22:'start',PM_Stop_22:'stop',PM_Reset_22:'reset',PM_Pilot_22:'pilot'};
const detailed=['single','rail','transformer','meter','supply','terminal','diode','relay','rocker'];
function kind(id){
 return Object.hasOwn(kinds,id)?kinds[id]:id==='DinRiel'?'rail':id.startsWith('WireDuct')?'duct':
 id==='APM_WAGO_55f09f132c011ff27584e9fb27e6b5e6c4c691c6'?'terminal':null;
}
function validate(value,devices){
 const pins=new Set(),pairs=new Set();
 for(const d of devices)for(const p of terminals[d.kind]||[])pins.add(d.id+':'+p);
 if(value?.version!==1||!Array.isArray(value.wires)||value.wires.length>512)throw Error('Invalid circuit');
 for(const {a,b,color,area} of value.wires){
  const pair=[a,b].sort().join('/');
  if(!pins.has(a)||!pins.has(b)||a===b||pairs.has(pair)||!/^#[0-9a-f]{6}$/i.test(color)||![0.5,0.75,1,1.5,2.5,4,6].includes(area))throw Error('Invalid terminal pair');
  pairs.add(pair);
 }
 return value.wires.map(({a,b,color,area})=>({a,b,color,area}));
}
function solve(devices,wires,operated=new Set(),coils=new Set()){
 const sources=devices.filter(d=>d.kind==='supply');
 if(sources.length!==1)return {fault:'source'};
 const first=sources[0].id,seen=new Set();
 for(let pass=0;pass<=devices.length+2;pass++){
  const signature=[...coils].sort().join(',');
  if(seen.has(signature))break;
  seen.add(signature);
  const links=new Map();
  function find(x){
   while(links.has(x))x=links.get(x);
   return x;
  }
  function join(a,b){a=find(a);b=find(b);if(a!==b)links.set(a,b)}
  for(const w of wires)join(w.a,w.b);
  for(const {id,kind:k} of devices){
   const closed=operated.has(id),link=(a,b)=>join(id+':'+a,id+':'+b);
   if(k==='terminal'||(['breaker','single'].includes(k)&&!closed))link(1,2);
   if(k==='breaker'&&!closed)link(3,4);
   if(k==='stop'&&!closed)link(21,22);
   if(['start','selector','rocker','reset'].includes(k)&&closed)link(13,14);
   if(k==='relay'&&coils.has(id))link(11,14);
  }
  const pos=find(first+':+'),neg=find(first+':0');
  if(pos===neg)return {fault:'short'};
  const volts=node=>find(node)===pos?24:find(node)===neg?0:null;
  const next=new Set(),on=new Set();
  for(const {id,kind:k} of devices){
   if(!['relay','pilot','diode','meter','controller','supply'].includes(k))continue;
   const [a,b]=k==='relay'?['A1','A2']:terminals[k];
   const u=volts(id+':'+a),v=volts(id+':'+b);
   if(u===null||v===null||u===v||(!['pilot','relay'].includes(k)&&u!==24))continue;
   on.add(id);
   if(k==='relay')next.add(id);
  }
  if([...next].sort().join(',')===signature)return {coils:next,on,volts};
  coils=next;
 }
 return {fault:'unstable'};
}
const api={terminals,detailed,kind,validate,solve};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PanelControl=api;
})(globalThis);
