/* Original user-authored drawing markup. These records are never electrical parts. */
(function(root){'use strict';
const MAX_BYTES=2*1024*1024,MAX_ITEMS=2048,MAX_POINTS=2048,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TYPES=['line','arrow','rectangle','ellipse','diamond','text','freehand'],STYLE=['stroke','fill','stroke_mm','font_mm','opacity'];
const clone=v=>JSON.parse(JSON.stringify(v)),encoder=new TextEncoder();
function exact(v,keys){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join('|')!==keys.slice().sort().join('|'))throw Error('Unsupported drawing annotation fields');}
function numeric(v,min=-100000,max=100000){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Invalid annotation millimetres');return v;}
function text(v,max=4096){if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw Error('Invalid drawing text');for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const n=v.charCodeAt(++i);if(!(n>=0xdc00&&n<=0xdfff))throw Error('Invalid drawing Unicode');}else if(c>=0xdc00&&c<=0xdfff)throw Error('Invalid drawing Unicode');}return v;}
function style(v){exact(v,STYLE);if(!/^#[0-9a-f]{6}$/.test(v.stroke)||!(v.fill==='none'||/^#[0-9a-f]{6}$/.test(v.fill)))throw Error('Invalid drawing colour');numeric(v.stroke_mm,.01,100);numeric(v.font_mm,.1,1000);numeric(v.opacity,0,1);return v;}
function empty(){return{kind:'adigun-drawing-annotations',version:1,units:'mm',annotations:[]};}
function validate(value,trees){
 const v=typeof value==='string'?JSON.parse(value):clone(value);exact(v,['kind','version','units','annotations']);
 if(v.kind!=='adigun-drawing-annotations'||v.version!==1||v.units!=='mm'||!Array.isArray(v.annotations)||v.annotations.length>MAX_ITEMS||encoder.encode(JSON.stringify(v)).length>MAX_BYTES)throw Error('Unsupported drawing annotation document');
 const ids=new Set();for(const a of v.annotations){exact(a,['id','tree_index','tree_name','type','points','text','style','rotation_deg','locked']);if(!UUID.test(a.id)||ids.has(a.id)||!Number.isInteger(a.tree_index)||a.tree_index<0||a.tree_index>99||!TYPES.includes(a.type)||typeof a.locked!=='boolean')throw Error('Invalid drawing annotation identity');ids.add(a.id);text(a.tree_name,256);if(!a.tree_name.length)throw Error('Missing native tree reference');
  if(trees&&(trees[a.tree_index]?.name!==a.tree_name))throw Error('Drawing native tree reference changed');
  if(!Array.isArray(a.points)||a.points.length<(a.type==='text'?1:2)||a.points.length>(a.type==='freehand'?MAX_POINTS:a.type==='text'?1:2))throw Error('Invalid drawing point count');
  for(const p of a.points){if(!Array.isArray(p)||p.length!==2)throw Error('Invalid drawing point');p.forEach(n=>numeric(n));}text(a.text);if(a.type==='text'&&!a.text.trim())throw Error('Drawing text is empty');if(a.type!=='text'&&a.text!=='')throw Error('Unexpected shape text');style(a.style);numeric(a.rotation_deg,-360,360);
  if(a.type!=='text'&&Math.hypot(a.points.at(-1)[0]-a.points[0][0],a.points.at(-1)[1]-a.points[0][1])<.001)throw Error('Drawing has zero extent');
 }return v;
}
function rotate(p,anchor,degrees){const r=degrees*Math.PI/180,c=Math.cos(r),s=Math.sin(r),x=p[0]-anchor[0],y=p[1]-anchor[1];return[anchor[0]+c*x-s*y,anchor[1]+s*x+c*y];}
function bounds(a){const p=a.points[0],q=a.points.at(-1);let pts=a.points;if(a.type==='rectangle'||a.type==='ellipse'||a.type==='diamond')pts=[[p[0],p[1]],[p[0],q[1]],[q[0],q[1]],[q[0],p[1]]];if(a.type==='text')pts=[p,[p[0]+Math.max(a.style.font_mm,a.text.length*a.style.font_mm*.65),p[1]-a.style.font_mm]];pts=pts.map(n=>rotate(n,p,a.rotation_deg));const x=pts.map(n=>n[0]),y=pts.map(n=>n[1]);return{x:Math.min(...x),y:Math.min(...y),width:Math.max(...x)-Math.min(...x),height:Math.max(...y)-Math.min(...y)};}
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
function shape(a){const p=a.points[0],q=a.points.at(-1),x=Math.min(p[0],q[0]),y=Math.min(p[1],q[1]),w=Math.abs(p[0]-q[0]),h=Math.abs(p[1]-q[1]);const attrs=`data-annotation-id="${a.id}" transform="rotate(${a.rotation_deg} ${p[0]} ${p[1]})" stroke="${a.style.stroke}" fill="${a.style.fill}" stroke-width="${a.style.stroke_mm}" opacity="${a.style.opacity}"`;
 if(a.type==='rectangle')return`<rect ${attrs} x="${x}" y="${y}" width="${w}" height="${h}"/>`;
 if(a.type==='ellipse')return`<ellipse ${attrs} cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}"/>`;
 if(a.type==='diamond')return`<polygon ${attrs} points="${x+w/2},${y} ${x+w},${y+h/2} ${x+w/2},${y+h} ${x},${y+h/2}"/>`;
 if(a.type==='text')return`<text ${attrs} x="${p[0]}" y="${p[1]}" font-size="${a.style.font_mm}" font-family="sans-serif" xml:space="preserve">${escape(a.text)}</text>`;
 const points=a.points.map(n=>n.join(',')).join(' ');if(a.type==='arrow'){const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),size=Math.min(len/3,Math.max(3,a.style.stroke_mm*6)),ux=dx/len,uy=dy/len;return`<g ${attrs}><polyline fill="none" points="${points}"/><polyline fill="none" points="${q[0]-ux*size-uy*size/2},${q[1]-uy*size+ux*size/2} ${q[0]},${q[1]} ${q[0]-ux*size+uy*size/2},${q[1]-uy*size-ux*size/2}"/></g>`;}return`<polyline ${attrs} fill="none" points="${points}"/>`;
}
function svg(value){const v=validate(value);const bs=v.annotations.map(bounds);const minX=bs.length?Math.min(...bs.map(b=>b.x))-5:0,minY=bs.length?Math.min(...bs.map(b=>b.y))-5:0,maxX=bs.length?Math.max(...bs.map(b=>b.x+b.width))+5:100,maxY=bs.length?Math.max(...bs.map(b=>b.y+b.height))+5:100,w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);return`<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="${minX} ${minY} ${w} ${h}"><title>User-authored drawing annotations</title><desc>Millimetre drawing markup; no electrical component, terminal, wire or simulation claim.</desc><metadata id="adigun-drawing-annotations">${escape(JSON.stringify(v))}</metadata><g data-layer="drawing-annotations">${v.annotations.map(shape).join('')}</g></svg>`;}
function fromSVG(raw){if(typeof raw!=='string'||encoder.encode(raw).length>4*MAX_BYTES||/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('Invalid drawing SVG');const m=raw.match(/<metadata id="adigun-drawing-annotations">([\s\S]*?)<\/metadata>/);if(!m)throw Error('Missing drawing source metadata');const decoded=m[1].replace(/&(?:amp|lt|gt|quot|apos);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[x]));const v=validate(JSON.parse(decoded));if(svg(v)!==raw.trim())throw Error('SVG graphics disagree with drawing source');return v;}
class Editor{
 constructor(value=empty()){this.document=validate(value);this.selected=[];this.past=[];this.future=[];this.clipboard=[];}
 snapshot(){return clone(this.document);}
 commit(fn){const next=clone(this.document);fn(next);validate(next);if(JSON.stringify(next)===JSON.stringify(this.document))return false;this.past.push(this.document);this.future=[];this.document=next;while(this.past.length>32||encoder.encode(JSON.stringify(this.past)).length>8*MAX_BYTES)this.past.shift();this.selected=this.selected.filter(id=>next.annotations.some(a=>a.id===id));return true;}
 add(type,points,context,properties={}){if(!TYPES.includes(type))throw Error('Unknown drawing tool');const a={id:crypto.randomUUID(),tree_index:context.tree_index,tree_name:context.tree_name,type,points:clone(points),text:type==='text'?(properties.text||'Text'):'',style:{stroke:'#22d3ee',fill:'none',stroke_mm:.35,font_mm:5,opacity:1},rotation_deg:0,locked:false,...properties};this.commit(v=>v.annotations.push(a));this.selected=[a.id];return a.id;}
 select(ids){if(!Array.isArray(ids)||ids.some(id=>!this.document.annotations.some(a=>a.id===id)))throw Error('Unknown annotation selection');this.selected=[...new Set(ids)];}
 update(id,fields){const current=this.document.annotations.find(a=>a.id===id);if(!current||current.locked&&Object.keys(fields).some(k=>k!=='locked'))throw Error('Drawing annotation is locked');const allowed=['points','text','style','rotation_deg','locked'];if(Object.keys(fields).some(k=>!allowed.includes(k)))throw Error('Unsupported annotation edit');return this.commit(v=>Object.assign(v.annotations.find(a=>a.id===id),clone(fields)));}
 move(dx,dy){numeric(dx);numeric(dy);return this.commit(v=>{for(const a of v.annotations)if(this.selected.includes(a.id)&&!a.locked)a.points=a.points.map(p=>[p[0]+dx,p[1]+dy]);});}
 remove(){return this.commit(v=>{v.annotations=v.annotations.filter(a=>!this.selected.includes(a.id)||a.locked);});}
 copy(){this.clipboard=this.document.annotations.filter(a=>this.selected.includes(a.id)).map(clone);if(this.clipboard.length>128||encoder.encode(JSON.stringify(this.clipboard)).length>256*1024){this.clipboard=[];throw Error('Drawing clipboard budget exceeded');}return this.clipboard.length;}
 cut(){this.copy();return this.remove();}
 paste(context){if(!this.clipboard.length)return false;const rows=this.clipboard.map(a=>({...clone(a),id:crypto.randomUUID(),tree_index:context.tree_index,tree_name:context.tree_name,locked:false,points:a.points.map(p=>[p[0]+10,p[1]+10])}));this.commit(v=>v.annotations.push(...rows));this.selected=rows.map(a=>a.id);return true;}
 undo(){if(!this.past.length)return false;this.future.push(this.document);this.document=this.past.pop();this.selected=[];return true;}
 redo(){if(!this.future.length)return false;this.past.push(this.document);this.document=this.future.pop();this.selected=[];return true;}
 import(value,trees){const checked=validate(value,trees);this.commit(v=>{v.annotations=checked.annotations;});this.selected=[];return this.snapshot();}
}
const api={empty,validate,bounds,rotate,shape,svg,fromSVG,Editor,MAX_BYTES,TYPES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunDrawingAnnotationModel=api;
})(globalThis);
