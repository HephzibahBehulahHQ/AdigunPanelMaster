/* Balanced external induction motor. SI units, per-phase Y equivalents.
   The motor is connected at three selected output terminals. It can only
   draw from three distinct stiff phases through conductive paths. */
(function(root){
'use strict';
const fields={
 poles:['p',4,2,16],rs:['Rs Ω',1.8,.001,500],rr:['Rr′ Ω',1.5,.001,500],
 leak:['Lσ mH',22,.01,10000],mag:['Lm mH',250,1,100000],
 inertia:['J kg·m²',.08,.005,500],load:['T N·m',10,0,5000],
 rated:['In A',6,.01,5000],tau:['τ s',30,1,7200],
 resistance:['R Ω',.08,0,1000],reactance:['X Ω',.04,0,1000]
};
function reference(value=''){
 if(typeof value!=='string'||value.length>100||/[\u0000-\u001f]/.test(value))throw Error('Model reference');
 return value.trim();
}
function defaults(){
 return {reference:'',pins:[],interlock:'',...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[1]]))};
}
function validate(value,devices){
 if(value===undefined)return defaults();
 const out=defaults();out.reference=reference(value.reference);
 for(const [k,[, ,min,max]] of Object.entries(fields)){
  if(!Number.isFinite(value[k])||value[k]<min||value[k]>max)throw Error('Drive value');
  out[k]=value[k];
 }
 if(out.poles%2||!Array.isArray(value.pins)||![0,3].includes(value.pins.length))throw Error('Drive configuration');
 const ids=value.pins.map(key=>{
  const [id,p,extra]=key.split(':');
  if(extra!==undefined||!devices.some(d=>d.id===id&&d.kind==='terminal'&&
    Number.isInteger(+p)&&+p>=1&&+p<=(d.source?.source_record.clampCount||2)))throw Error('Motor connection');
  return id;
 });
 if(new Set(ids).size!==ids.length)throw Error('Use distinct terminal blocks');
 if(value.interlock){
  if(!devices.some(d=>d.id===value.interlock&&d.kind==='stop'))throw Error('Missing stop contact');
  out.interlock=value.interlock;
 }
 out.pins=value.pins.slice();
 return out;
}
function reset(){return {time:0,speed:0,heat:0,tripped:false,locked:false}}
function fault(voltage,r,x){
 const z=Math.hypot(r,x);
 return z>0&&Number.isFinite(voltage)?voltage/z:null;
}
function model(params,state,hz,voltage,sequence){
 const direction=sequence||1;
 const sync=direction*4*Math.PI*hz/params.poles;
 const slip=1-state.speed/sync;
 const x=2*Math.PI*hz*params.leak/1000;
 const r=(params.rs*slip+params.rr);
 const den=r*r+x*x*slip*slip;
 const enabled=sequence&&!state.tripped;
 const g=enabled?slip*r/den:0;
 const b=enabled?-(x*slip*slip/den+1000/(2*Math.PI*hz*params.mag)):0;
 const amps=voltage*Math.hypot(g,b);
 const torque=enabled?3*voltage*voltage*params.rr*slip/(den*sync):0;
 return {g,b,torque,amps,slip,sequence};
}
function advance(params,state,hz,voltage,sequence,seconds){
 if(!Number.isFinite(seconds)||seconds<=0||seconds>60)throw Error('Time step');
 const n=Math.ceil(seconds/.001),dt=seconds/n;
 for(let j=0;j<n;j++){
  const m=model(params,state,hz,voltage,sequence);
  const speed=state.speed+dt*m.torque/params.inertia;
  // Constant opposing torque and viscous drag never drive the shaft backwards.
  state.speed=state.locked?0:Math.sign(speed)*Math.max(0,Math.abs(speed)-dt*params.load/params.inertia)/(1+.002*dt/params.inertia);
  state.heat+=((m.amps/params.rated)**2-state.heat)*(-Math.expm1(-dt/params.tau));
  if(!state.tripped&&state.heat>=1.2**2){
   state.tripped=true;state.tripTime=state.time+dt;
  }
  state.time+=dt;
 }
}
const api={reference,fields,defaults,validate,reset,fault,model,advance};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PanelDrive=api;
})(globalThis);
