const assert=require('node:assert/strict');
const {solve,route,validate}=require('../frontend/bridge/control-circuit.js');
const parts=['supply','breaker','stop','start','relay','pilot'].map(kind=>({kind,id:kind}));
function link(a,b){return {a,b,color:'#123456',area:1}}
const wires=validate({version:1,wires:[
 link('supply:+','breaker:1'),link('breaker:2','stop:21'),link('stop:22','start:13'),
 link('start:14','relay:A1'),link('relay:A2','supply:0'),link('relay:11','stop:22'),
 link('relay:14','relay:A1'),link('pilot:X1','relay:14'),link('pilot:X2','supply:0')
]},parts);
assert.throws(()=>validate({version:1,wires:wires.concat(wires[0])},parts));
assert.throws(()=>validate({version:1,wires:[link('missing','supply:+')]},parts));
const test=(pressed=[],held=new Set())=>solve(parts,wires,new Set(pressed),held);
assert(!test().on.has('pilot'));
const started=test(['start']);
assert(started.on.has('pilot'));
assert(test([],started.coils).on.has('pilot'));
for(const k of ['stop','breaker'])assert(!test([k],started.coils).on.has('pilot'));
assert.equal(solve(parts,wires.concat(link('supply:0','supply:+'))).fault,'short');
assert(!solve(parts,wires.slice(0,-1),new Set(['start'])).on.has('pilot'));
const points=route({x:0,y:0},{x:100,y:0},[{l:40,r:60,t:-10,b:10}]);
assert(points.some(p=>Math.abs(p.y)>=10));
for(let i=1;i<points.length;i++){
 const a=points[i-1],b=points[i];
 assert(a.x===b.x||a.y===b.y);
 assert(!(Math.min(a.x,b.x)<60&&Math.max(a.x,b.x)>40&&Math.abs(a.y)<10&&Math.abs(b.y)<10));
}
console.log('PASS terminal validation, interlock, seal-in, short, open return and orthogonal routing');
for(const topology of ['common','isolated','isolated-levels']){
 const block={id:'X',kind:'terminal',source:{topology,source_record:{levelCount:2,clampCount:4}}};
 const devices=[parts[0],block];
 const powered=solve(devices,validate({version:1,wires:[link('supply:+','X:1')]},devices));
 assert.equal(powered.volts('X:2'),24);
 assert.equal(powered.volts('X:4'),topology==='common'?24:null);
 assert.throws(()=>validate({version:1,wires:[link('X:5','X:2')]},devices));
}
const AC=require('../frontend/bridge/control-ac');
const acParts=['supply','pilot','controller'].map(id=>({id,kind:id}));
const ac=AC.settings({mode:'three',voltage:400,hz:50,values:['pilot','controller'].map(id=>[id,{r:100,l:0,c:0,pickup:180}])},acParts);
const circuit=[link('supply:+','pilot:X1'),link('pilot:X2','controller:+'),link('controller:0','supply:L2')];
const run=()=>solve(acParts,circuit,new Set(),new Set(),ac);
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y);
near(run().watts,800);
near(run().readings.get('pilot').amps,2);
near(run().volts('supply:L3'),400/Math.sqrt(3));
near(run().difference('supply:L2','supply:L3'),400);
assert.equal(solve(acParts,[link('supply:L3','supply:+')],undefined,undefined,ac).fault,'short');
assert.throws(()=>validate({version:1,wires:circuit},acParts,'dc'));
assert.equal(validate({version:1,wires:circuit},acParts,'three').length,3);
ac.mode='ac';ac.voltage=230;circuit.pop();circuit.push(link('controller:0','supply:0'));
near(run().watts,264.5);
ac.values.get('pilot').l=1000/Math.PI;
near(run().vars,105.8);
ac.values.get('pilot').c=100/Math.PI;
near(run().vars,0);
ac.hz=25;assert(run().vars<0);
circuit.pop();near(run().watts,0);
assert.throws(()=>AC.settings({...ac,hz:0,values:[]},acParts));
const latch=solve(parts,wires,new Set(['start']),new Set(),ac);
assert(latch.on.has('pilot')&&latch.coils.has('relay'));
assert(solve(parts,wires,new Set(),latch.coils,ac).on.has('pilot'));
assert(!solve(parts,wires,new Set(['stop']),latch.coils,ac).on.has('pilot'));
console.log('PASS AC line/phase RMS, series RLC, phase fault, relay latch, open return');
const star=[parts[0],...['U','V','W'].map(id=>({id,kind:'pilot'}))];
const branches=['+','L2','L3'].flatMap((p,i)=>[link('supply:'+p,star[i+1].id+':X1'),link(star[i+1].id+':X2','supply:0')]);
const balanced=solve(star,branches,new Set(),new Set(),{mode:'three',hz:50,voltage:400,values:new Map()});
near(balanced.lines[3],0);
near(balanced.lines[0],400/Math.sqrt(3)/22000);
near(balanced.watts,400*400/22000);
const Drive=require('../frontend/bridge/control-drive');
const motorParts=[parts[0],...['U','V','W'].map(id=>({id,kind:'terminal'}))];
const feed=['+','L2','L3'].map((p,i)=>link('supply:'+p,motorParts[i+1].id+':1'));
const data=Drive.validate({...Drive.defaults(),pins:['U:2','V:2','W:2']},motorParts);
const state=Drive.reset();
const motor=()=>solve(motorParts,feed,new Set(),new Set(),{mode:'three',hz:50,voltage:400,values:new Map(),drive:data,state});
near(motor().prospective('U:2','V:2'),400/Math.hypot(.08,.04));
near(motor().prospective('U:2','supply:0'),400/Math.sqrt(3)/Math.hypot(.08,.04));
assert.equal(Drive.fault(400,0,0),null);
assert.equal(motor().motor.sequence,1);
assert(motor().motor.amps>29);
Drive.advance(data,state,50,400/Math.sqrt(3),1,1);
assert(state.speed>150&&state.speed<157.08);
near(motor().lines[1],motor().motor.amps);
data.pins.reverse();assert.equal(motor().motor.sequence,-1);
data.pins.reverse();state.locked=true;state.speed=0;
Drive.advance(data,state,50,400/Math.sqrt(3),1,3);
assert(state.tripped&&state.tripTime>1&&state.tripTime<4);
near(motor().watts,0);
feed.pop();assert.equal(motor().motor.sequence,0);
assert.throws(()=>Drive.validate({...data,poles:3},motorParts));
assert.throws(()=>Drive.validate({...data,pins:['U:1','U:2','V:1']},motorParts));
console.log('PASS induction motor acceleration, sequence, phase loss, overload trip, loop fault estimate');

// A product identifier verifies catalogue identity only. Keep conflicting depths visible.
{
 const rows=require('../catalogue/sources/wago-mapped-terminals.json');
 const evidence=require('../frontend/bridge/wago-evidence.json');
 const gtins=new Set();
 const missing=[],different=[];
 for(const row of rows){
  const item=evidence[row.orderCode];
  if(!item){missing.push(row.orderCode);continue}
  assert.match(item.checked,/^\d{4}-\d{2}-\d{2}$/);
  assert.match(item.gtin,/^\d{13}$/);
  assert.equal([...item.gtin].reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10,0);
  assert(!gtins.has(item.gtin));gtins.add(item.gtin);
  if(!item.mm)continue;
  assert.equal(item.mm.length,3);
  assert.deepEqual(item.mm.slice(0,2),[row.widthMm,row.heightMm]);
  if(item.mm[2]!==row.depthMm)different.push(row.orderCode);
 }
 assert.equal(gtins.size,Object.keys(evidence).length);
 assert.deepEqual(missing,['2001-1501/000-001','2006-1301/984-000','2201-1501/000-001','2002-2457']);
 assert.equal(different.length,206);
 console.log('PASS',gtins.size,'distinct WAGO GTINs,',different.length,'depth discrepancies');
}

// Drive every clamp in turn and check continuity and isolation to every other clamp.
{
 const {ports}=require('../frontend/bridge/control-circuit.js');
 let count=0;
 for(const row of require('../catalogue/sources/wago-mapped-terminals.json')){
  const device={id:'X',kind:'terminal',source:{topology:row.topology,source_record:row}};
  const nodes=[parts[0],device], pins=ports(device);
  assert.equal(pins.length,row.clampCount);
  const perLevel=row.clampCount/row.levelCount;
  for(const [i,p] of pins.entries()){
   const net=validate({version:1,wires:[link('supply:+','X:'+p)]},nodes);
   const result=solve(nodes,net);
   for(const [j,q] of pins.entries()){
    const common=row.topology==='common'||Math.floor(i/perLevel)===Math.floor(j/perLevel);
    assert.equal(result.volts('X:'+q),common?24:null,row.orderCode+' '+p+' to '+q);
   }
   count++;
  }
 }
 console.log('PASS model continuity and isolation from',count,'individual clamp inputs');
}
