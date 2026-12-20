/* Sinusoidal steady state. Complex RMS phasors in rectangular coordinates.
   Branches are series RLC equivalents, with C=0 meaning no capacitor. */
(function(root){
'use strict';
const drive=typeof module!=='undefined'&&module.exports?require('./control-drive.js'):root.PanelDrive;
const add=([a,b],[c,d])=>[a+c,b+d],sub=([a,b],[c,d])=>[a-c,b-d];
const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
const div=([a,b],[c,d])=>[(a*c+b*d)/(c*c+d*d),(b*c-a*d)/(c*c+d*d)];
const abs=v=>Math.hypot(...v),zero=[0,0];
const loads=['relay','pilot','controller'];
function defaults(kind){
 return {r:kind==='relay'?4000:kind==='pilot'?22000:100,l:kind==='relay'?500:0,c:0,pickup:180};
}
function settings(input,devices){
 const {mode,voltage,hz,values}=input;
 const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 if(!['dc','ac','three'].includes(mode)||!valid(voltage,1,1000)||!valid(hz,1,400)||
  !Array.isArray(values)||values.length>1024)throw Error('AC settings');
 const result=new Map();
 for(const [id,{r,l,c,pickup,reference}] of values){
  if(result.has(id)||!devices.some(d=>d.id===id&&loads.includes(d.kind))||
   !valid(r,.01,1e7)||!valid(l,0,1e5)||!valid(c,0,1e5)||!valid(pickup,.01,1000))throw Error('Load parameters');
  result.set(id,{r,l,c,pickup,reference:drive.reference(reference)});
 }
 return {mode,voltage,hz,values:result,drive:drive.validate(input.drive,devices)};
}
// Partial pivoting on the unknown node voltages. Disconnected islands are
// excluded before assembly so an open probe stays undefined.
function eliminate(a){
 const n=a.length;
 for(let i=0;i<n;i++){
  let pivot=i;
  for(let j=i+1;j<n;j++)if(abs(a[j][i])>abs(a[pivot][i]))pivot=j;
  if(abs(a[pivot][i])<1e-14)return false;
  [a[i],a[pivot]]=[a[pivot],a[i]];
  const p=a[i][i];
  for(let j=i;j<=n;j++)a[i][j]=div(a[i][j],p);
  for(let k=0;k<n;k++){
   if(k===i||!abs(a[k][i]))continue;
   const scale=a[k][i];
   for(let j=i;j<=n;j++)a[k][j]=sub(a[k][j],mul(scale,a[i][j]));
  }
 }
 return true;
}
function analyse(config,devices,first,find){
 const three=config.mode==='three',phase=config.voltage/(three?Math.sqrt(3):1);
 const fixed=new Map(),edges=[],omega=2*Math.PI*config.hz;
 for(const [pin,deg] of [['0',null],['+',0],...(three?[['L2',-120],['L3',120]]:[])]){
  const node=find(first+':'+pin),a=deg*Math.PI/180;
  if(fixed.has(node))return {fault:'short'};
  fixed.set(node,deg===null?zero:[phase*Math.cos(a),phase*Math.sin(a)]);
 }
 for(const {id,kind} of devices){
  if(!loads.includes(kind))continue;
  const {r,l,c,pickup}=config.values.get(id)||defaults(kind);
  const [u,v]=kind==='relay'?['A1','A2']:kind==='pilot'?['X1','X2']:['+','0'];
  const z=[r,omega*l/1000-(c?1e6/(omega*c):0)];
  edges.push({id,kind,pickup,a:find(id+':'+u),b:find(id+':'+v),y:div([1,0],z)});
 }
 // Retain source identities before solving for nodes behind impedances.
 const phases=['+','L2','L3'].map(k=>find(first+':'+k));
 const sourceNodes=new Set(fixed.keys());
 const nodes=new Set(fixed.keys());
 let old;
 do{
  old=nodes.size;
  for(const {a,b} of edges)if(nodes.has(a)||nodes.has(b)){nodes.add(a);nodes.add(b)}
 }while(nodes.size!==old);
 const unknown=[...nodes].filter(k=>!fixed.has(k)),n=unknown.length;
 if(n>128)return {fault:'limit'};
 const matrix=unknown.map(()=>Array(n+1).fill(zero));
 function stamp(a,b,y){
  const i=unknown.indexOf(a),j=unknown.indexOf(b);
  if(i<0)return;
  const row=matrix[i];
  row[i]=add(row[i],y);
  if(j<0)row[n]=add(row[n],mul(y,fixed.get(b)));
  else row[j]=sub(row[j],y);
 }
 for(const {a,b,y} of edges){stamp(a,b,y);stamp(b,a,y)}
 if(!eliminate(matrix))return {fault:'singular'};
 unknown.forEach((key,i)=>fixed.set(key,matrix[i][n]));
 const currents=new Map();
 function inject(node,value){currents.set(node,add(currents.get(node)||zero,value))}
 const on=new Set([first]),coils=new Set(),readings=new Map();
 let watts=0,vars=0;
 for(const {id,kind,pickup,a,b,y} of edges){
  if(!fixed.has(a))continue;
  const v=sub(fixed.get(a),fixed.get(b)),i=mul(v,y);
  inject(a,i);inject(b,sub(zero,i));
  const [p,q]=mul(v,[i[0],-i[1]]);
  if(abs(v)>1e-6&&(kind!=='relay'||abs(v)>=pickup)){
   on.add(id);if(kind==='relay')coils.add(id);
  }
  readings.set(id,{v:abs(v),amps:abs(i),p,q});
  watts+=p;vars+=q;
 }
 let motor=null;
 if(three&&config.drive?.pins.length===3){
  const outputs=config.drive.pins.map(find),order=outputs.map(o=>phases.indexOf(o));
  const sequence=order.includes(-1)||new Set(order).size!==3?0:(order[1]-order[0]+3)%3===1?1:-1;
  motor=drive.model(config.drive,config.state||drive.reset(),config.hz,phase,sequence);
  if(sequence){
   for(const node of outputs)inject(node,mul(fixed.get(node),[motor.g,motor.b]));
   watts+=3*phase*phase*motor.g;vars-=3*phase*phase*motor.b;
  }
 }
 const at=key=>fixed.get(find(key));
 const difference=(a,b)=>at(a)&&at(b)?abs(sub(at(a),at(b))):null;
 for(const d of devices)if(d.kind==='meter'){
  const v=difference(d.id+':+',d.id+':0');
  if(v!=null){readings.set(d.id,{v});if(v>1e-6)on.add(d.id)}
 }
 const lines=(three?['+','L2','L3','0']:['+','0']).map(pin=>abs(currents.get(find(first+':'+pin))||zero));
 const prospective=(a,b)=>sourceNodes.has(find(a))&&sourceNodes.has(find(b))&&find(a)!==find(b)
  ?drive.fault(difference(a,b),config.drive.resistance,config.drive.reactance):null;
 return {on,coils,lines,motor,prospective,volts:key=>at(key)?abs(at(key)):null,difference,watts,vars,readings};
}
const api={settings,defaults,loads,analyse};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PanelAC=api;
})(globalThis);
