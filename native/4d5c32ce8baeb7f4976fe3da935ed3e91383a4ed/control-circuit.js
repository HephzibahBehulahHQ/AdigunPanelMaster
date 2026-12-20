/* One ideal DC control supply. Nodes are native UUID:terminal pairs. Pin names
   are functional teaching labels, never inferred manufacturer pinouts. */
(function(root){
'use strict';
const AC=typeof module!=='undefined'&&module.exports?require('./control-ac.js'):root.PanelAC;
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
function ports(d,mode='dc'){
 if(mode==='three'&&d.kind==='supply')return ['+','L2','L3','0'];
 if(!d.source)return terminals[d.kind]||[];
 return Array.from({length:d.source.source_record.clampCount},(_,i)=>String(i+1));
}
function validate(value,devices,mode){
 const pins=new Set(),pairs=new Set();
 for(const d of devices)for(const p of ports(d,mode))pins.add(d.id+':'+p);
 if(value?.version!==1||!Array.isArray(value.wires)||value.wires.length>512)throw Error('Invalid circuit');
 for(const {a,b,color,area} of value.wires){
  const pair=[a,b].sort().join('/');
  if(!pins.has(a)||!pins.has(b)||a===b||pairs.has(pair)||!/^#[0-9a-f]{6}$/i.test(color)||![0.5,0.75,1,1.5,2.5,4,6].includes(area))throw Error('Invalid terminal pair');
  pairs.add(pair);
 }
 return value.wires.map(({a,b,color,area})=>({a,b,color,area}));
}
function solve(devices,wires,operated=new Set(),coils=new Set(),config){
 const ac=config&&config.mode!=='dc';
 if(ac&&devices.some(d=>d.kind==='diode'&&wires.some(w=>[w.a,w.b].some(p=>p.startsWith(d.id+':')))))return {fault:'nonlinear'};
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
  for(const device of devices){
   const {id,kind:k,source}=device;
   if(source){
    // Teaching numbers run consecutively within each insulated level.
    const {levelCount,clampCount}=source.source_record;
    const group=source.topology==='common'?clampCount:clampCount/levelCount;
    for(let i=0;i<clampCount;i++){
     if(i%group)join(id+':'+(i+1),id+':'+(i+1-i%group));
    }
    continue;
   }
   const closed=operated.has(id),link=(a,b)=>join(id+':'+a,id+':'+b);
   if(k==='terminal'||(['breaker','single'].includes(k)&&!closed))link(1,2);
   if(k==='breaker'&&!closed)link(3,4);
   if(k==='stop'&&!closed&&!(config?.state?.tripped&&config.drive.interlock===id))link(21,22);
   if(['start','selector','rocker','reset'].includes(k)&&closed)link(13,14);
   if(k==='relay'&&coils.has(id))link(11,14);
  }
  if(ac){
   const result=AC.analyse(config,devices,first,find);
   if(result.fault||[...result.coils].sort().join(',')===signature)return result;
   coils=result.coils;continue;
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
// Orthogonal visibility grid. Expanded equipment footprints exclude the
// interior of a device. Rail and duct centre lines remain traversable.
function route(start,end,boxes,ducts=[]){
 const xs=new Set([start.x,end.x]),ys=new Set([start.y,end.y]);
 for(const b of boxes){xs.add(b.l);xs.add(b.r);ys.add(b.t);ys.add(b.b)}
 for(const d of ducts)(d.vertical?xs:ys).add(d.vertical?d.x:d.y);
 const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b);
 if(X.length*Y.length>16000)return null;
 const blocked=(x,y,u,v)=>boxes.some(b=>Math.min(x,u)<b.r&&Math.max(x,u)>b.l&&Math.min(y,v)<b.b&&Math.max(y,v)>b.t);
 const queue=[],best=new Map();
 function push(i,j,axis,cost,prev){
  const key=(i*Y.length+j)*3+axis;
  if((best.get(key)??Infinity)<=cost)return;
  best.set(key,cost);
  const x=X[i],y=Y[j],score=cost+.62*(Math.abs(x-end.x)+Math.abs(y-end.y));
  let lo=0,hi=queue.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(queue[mid].score>score)lo=mid+1;else hi=mid}
  queue.splice(lo,0,{i,j,axis,cost,prev,x,y,key,score});
 }
 push(X.indexOf(start.x),Y.indexOf(start.y),0,0,null);
 while(queue.length){
  const n=queue.pop();
  if(best.get(n.key)!==n.cost)continue;
  if(n.x===end.x&&n.y===end.y){
   const path=[];
   for(let p=n;p;p=p.prev)if(p===n||!p.prev||p.axis!==path.at(-1).axis)path.push({x:p.x,y:p.y,axis:p.axis});
   return path.reverse();
  }
  for(const [di,dj] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const i=n.i+di,j=n.j+dj,x=X[i],y=Y[j],axis=di?1:2;
   if(x===undefined||y===undefined||blocked(n.x,n.y,x,y))continue;
   const guide=ducts.some(d=>di?(!d.vertical&&d.y===y&&Math.abs((x+n.x)/2-d.x)<=d.span/2):
    (d.vertical&&d.x===x&&Math.abs((y+n.y)/2-d.y)<=d.span/2));
   push(i,j,axis,n.cost+Math.abs(x-n.x+y-n.y)*(guide?.62:1)+(n.axis&&n.axis!==axis?20:0),n);
  }
 }
 return null;
}
const api={ports,route,terminals,detailed,kind,validate,solve};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PanelControl=api;
})(globalThis);
