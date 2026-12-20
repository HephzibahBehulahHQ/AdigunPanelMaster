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
