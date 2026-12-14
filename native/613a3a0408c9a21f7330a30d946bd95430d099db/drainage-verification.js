/* Computed reference verification, pinned to authored data. Not a general solver. */
(function(root){
'use strict';
const E=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
const D=typeof module!=='undefined'&&module.exports?require('./contact-editor.js'):root.AdigunContactEditing;
const clone=v=>JSON.parse(JSON.stringify(v));
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
async function hash(v){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
const defaults={duration_s:12,step_s:0.1,trip_at_s:6,initial_level:0.4,inflow_per_s:0.06,duty_flow_per_s:0.04,standby_flow_per_s:0.10,alarm_level:0.73,failover_limit_s:0.5};
function scenarioModel(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(defaults,k)))throw Error('Invalid verification scenario fields');
 const s={...defaults,...value};
 for(const [k,v]of Object.entries(s)){
  if(typeof v!=='number'||!Number.isFinite(v))throw Error('Expected finite scenario numbers');
  const max=['duration_s','trip_at_s','failover_limit_s'].includes(k)?300:1;
  const min=['duration_s','step_s'].includes(k)?1e-6:0;
  if(v<min||v>max||(k==='alarm_level'&&v===0))throw Error('Scenario exceeds bounded model limits');
 }
 for(const v of [s.duration_s,s.step_s])if(!Number.isSafeInteger(Math.round(v*1e6))||Math.round(v*1e6)/1e6!==v)throw Error('Clock values require integer microsecond multiples');
 if(Math.round(s.duration_s*1e6)>Math.round(s.step_s*1e6)*10000)throw Error('Verification exceeds 10000 fixed steps');
 return s;
}
function contract(design){
 const g=design.graph,kinds={THR1:'overload',PLC1:'plc',P1:'motor',P2:'motor'};
 if(g.components.length!==4||g.components.some(c=>kinds[c.id]!==c.kind)||g.wires.length!==1||g.plc_tags.length!==1)throw Error('Only the complete bounded drainage reference topology is supported');
 const w=g.wires[0],t=g.plc_tags[0];
 if(w.source.component!=='THR1'||w.source.terminal!=='96'||w.destination.component!=='PLC1'||w.destination.terminal!=='X04'||w.role!=='control'||!['NO','NC'].includes(w.contact))throw Error('Unsupported physical control-input topology');
 if(t.id!=='duty_overload_healthy'||t.address!=='X04'||t.wire_id!==w.id||t.expected_contact!=='NC')throw Error('Bounded PLC logic requires fail-safe NC X04');
 return {wire:w,tag:t};
}
function simulate(design,s){
 const {wire,tag}=contract(design),tick=Math.round(s.step_s*1e6),end=Math.round(s.duration_s*1e6),trace=[];
 let level=s.initial_level,duty=false,alarm=false,firstDue=null,firstStandby=null;
 for(let index=0;index<=Math.floor(end/tick);index++){
  const now=index*tick/1e6,trip=now>=s.trip_at_s;
  duty=level>=0.4||(duty&&level>0.2);
  const running=duty&&!trip,x04=wire.contact==='NC'?!trip:trip,standby=duty&&!running&&!x04;
  if(trip&&duty&&firstDue===null)firstDue=now;if(trip&&standby&&firstStandby===null)firstStandby=now;
  alarm=alarm||level>=s.alarm_level;
  trace.push({time_s:now,level,duty_command:duty,duty_running:running,x04,standby_running:standby,alarm_latched:alarm});
  level=Math.max(0,Math.min(1,level+s.step_s*(s.inflow_per_s-s.duty_flow_per_s*Number(running)-s.standby_flow_per_s*Number(standby))));
 }
 const failures=[];
 if(wire.contact!==tag.expected_contact)failures.push({code:'CONTACT_POLARITY_MISMATCH',wire:wire.id,physical:wire.contact,expected:tag.expected_contact,citations:[clone(wire.citation),clone(tag.citation)]});
 if(firstDue!==null){const deadline=firstDue+s.failover_limit_s;if(trace.at(-1).time_s<deadline)failures.push({code:'FAILOVER_WINDOW_INCOMPLETE',deadline_s:deadline});else if(firstStandby===null||firstStandby>deadline)failures.push({code:'FAILOVER_MISSED',time_s:deadline,wire:wire.id,citations:[clone(wire.citation),clone(tag.citation)]});}
 else failures.push({code:'FAULT_NOT_EXERCISED'});
 return {model:'educational-drainage-v1',graph_revision:design.graph.revision,scenario:clone(s),trace,failures,passed:failures.length===0};
}
async function verifyDesign(value,scenario={},expected=null){
 const design=await E.parseDesign(JSON.stringify(value)),s=scenarioModel(scenario),before=await D.designDigest(design);if(expected!==null&&expected!==before)throw Error('Electrical source changed before verification');const {wire,tag}=contract(design);
 const report={format:'adigun-drainage-verification-v1',design_sha256:before,graph_sha256:design.bindings.graph_sha256,
  coverage:{components:design.graph.components.map(c=>c.id).sort(),control_wire:wire.id,plc_tag:tag.id,logic:'NOT X04 AND duty-command AND NOT duty-feedback',not_evaluated:['manufacturer ratings','electrical power transients','general PLC programs','HMI programs','native geometry','physical terminal compatibility']},
  assumptions:{duty_on_level:0.4,duty_off_level:0.2,clock_unit:'integer microseconds',max_steps:10000,scope:'Educational contact/process failover scenario only'},result:simulate(design,s)};
 report.receipt_sha256=await hash(report);return report;
}
const api={scenarioModel,verifyDesign};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunDrainageVerification=api;
})(globalThis);
