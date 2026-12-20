const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('frontend/bridge/frame.js','utf8');
const start = source.indexOf('(function installCadFrameBudget');
const end = source.indexOf('})(Module,window,performance);',start);
assert(start>=0 && end>start);
const Module={}, window=new EventTarget();
let now=0;
vm.runInNewContext(source.slice(start,end)+'})(Module,window,performance);',
 {Module,window,performance:{now:()=>now}});
function tick(ms=16){
 now+=ms;
 return Module.shouldDrawCad();
}
for(let i=0;i<4;i++)assert(tick());
assert.equal(tick(),false);
assert(tick(500));
for(const [start,stop] of [['keydown','keyup'],['pointerdown','pointerup'],['pointerdown','pointercancel'],['keydown','blur']]){
 window.dispatchEvent(new Event(start));
 for(let i=0;i<10;i++)assert(tick());
 window.dispatchEvent(new Event(stop));
 for(let i=0;i<3;i++)assert(tick());
 assert(!tick());
}
for(const type of ['pointermove','wheel','resize','change','drop','input','visibilitychange']){
 window.dispatchEvent(new Event(type));
 assert(tick());
}
console.log('PASS idle repaint budget, held inputs, release, cancellation, focus loss and immediate wake');
