'use strict';
const assert=require('node:assert/strict'),M=require('../frontend/bridge/drawing-annotation-model.js');
const e=new M.Editor(),context={tree_index:0,tree_name:'MountingPanel_0'};
for(const type of M.TYPES)e.add(type,type==='text'?[[12,20]]:[[0,0],[20,15]],context,type==='text'?{text:'Yorùbá · <script> stays text'}:{});
assert.equal(e.snapshot().annotations.length,7);assert.equal(new Set(e.snapshot().annotations.map(a=>a.id)).size,7);
const original=e.snapshot(),svg=M.svg(original);assert.deepEqual(M.fromSVG(svg),original);assert(svg.includes('&lt;script&gt;'));assert(svg.includes('width="'));assert(svg.includes('mm"'));assert.throws(()=>M.fromSVG(svg.replace('stroke-width="0.35"','stroke-width="7"')),/disagree/);
const id=e.snapshot().annotations[2].id;e.select([id]);e.move(10,-5);assert.deepEqual(e.snapshot().annotations[2].points,[[10,-5],[30,10]]);assert(e.undo());assert.deepEqual(e.snapshot(),original);assert(e.redo());
e.select([id]);e.update(id,{style:{stroke:'#ff0000',fill:'#ffffff',stroke_mm:1,font_mm:5,opacity:.5},rotation_deg:90});assert.equal(e.snapshot().annotations[2].style.fill,'#ffffff');assert.deepEqual(M.bounds(e.snapshot().annotations[2]),{x:-5,y:-5,width:15.000000000000002,height:20});
e.copy();e.paste(context);assert.equal(e.snapshot().annotations.length,8);assert.notEqual(e.selected[0],id);assert.deepEqual(e.snapshot().annotations.at(-1).points,[[20,5],[40,20]]);e.cut();assert.equal(e.snapshot().annotations.length,7);e.undo();assert.equal(e.snapshot().annotations.length,8);
e.select([id]);e.update(id,{locked:true});assert.throws(()=>e.move(Infinity,0));assert.throws(()=>e.update(id,{text:'changed'}),/locked/);e.remove();assert(e.snapshot().annotations.some(a=>a.id===id));e.update(id,{locked:false});
const retained=e.snapshot();for(const edit of [v=>v.extra=1,v=>v.version=2,v=>v.units='px',v=>v.annotations[0].id='not-a-uuid',v=>v.annotations[0].style.stroke='url(javascript:1)',v=>v.annotations[0].points[0][0]=NaN,v=>v.annotations[0].tree_index=-1,v=>v.annotations[0].type='electrical-device']){const bad=structuredClone(retained);edit(bad);assert.throws(()=>e.import(bad));assert.deepEqual(e.snapshot(),retained);}
assert.throws(()=>M.validate(original,[{name:'AnotherNativeView'}]),/reference/);assert.throws(()=>M.fromSVG('<!DOCTYPE svg><svg/>'));assert.throws(()=>M.validate({...M.empty(),annotations:[...original.annotations,original.annotations[0]]}),/identity/);
for(let i=0;i<40;i++){e.select([id]);e.move(1,0);}assert(e.past.length<=32);assert.deepEqual(M.fromSVG(M.svg(e.snapshot())),e.snapshot());
console.log('PASS real user drawing markup geometry/style/rotation, SVG identity, annotation-only history/clipboard and strict malformed import retention');
