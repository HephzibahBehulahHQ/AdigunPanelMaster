/* Strict native drawing/title-block contract, separate from the C loader. */
(function(root){
'use strict';
function validate(objects,assembly){
 const bad=message=>{throw Error('Native document: '+message);},object=v=>v&&typeof v==='object'&&!Array.isArray(v),text=v=>typeof v==='string'&&v.length<=8192&&!v.includes('\0'),number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max,integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
 function keys(v,names){if(!object(v)||Object.keys(v).sort().join('|')!==names.split(' ').sort().join('|'))bad('unsupported fields');}
 function block(v){
  keys(v,'version size lines rects');if(v.version!==0||!object(v.size)||!number(v.size.w,.1,2000)||!number(v.size.h,.1,2000)||!Array.isArray(v.lines)||v.lines.length<4||v.lines.length>2048||!Array.isArray(v.rects)||!v.rects.length||v.rects.length>2048)bad('invalid title block');keys(v.size,'w h');
  const base=[[0,0],[1,0],[0,1],[1,1]];for(let i=0;i<v.lines.length;i++){const l=v.lines[i];keys(l,'t type');if(!number(l.t,0,1)||!integer(l.type,0,1)||(i<4&&(l.t!==base[i][0]||l.type!==base[i][1])))bad('invalid title-block line');}
  const labels=new Map();for(const r of v.rects){keys(r,'lines textSize textPos label content externalContent noLabel');if(!Array.isArray(r.lines)||r.lines.length!==4||r.lines.some(i=>!integer(i,0,v.lines.length-1))||!number(r.textSize,.01,1000)||!integer(r.textPos,0,1)||!text(r.label)||!r.label.length||labels.has(r.label)||!text(r.content)||typeof r.externalContent!=='boolean'||typeof r.noLabel!=='boolean')bad('invalid title-block rectangle');const [top,bottom,left,right]=r.lines.map(i=>v.lines[i]);if(top.type!==0||bottom.type!==0||left.type!==1||right.type!==1||top.t>=bottom.t||left.t>=right.t)bad('invalid rectangle bounds');labels.set(r.label,r.externalContent);}
  return labels;
 }
 if(!Array.isArray(assembly.title_blocks)||assembly.title_blocks.length>32)bad('invalid title-block count');
 const blocks=new Map();for(const file of assembly.title_blocks){if(typeof file!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_. -]{0,95}\.mwi$/.test(file)||blocks.has(file)||!objects.has(file))bad('missing or duplicate title-block source');blocks.set(file,block(objects.get(file)));}
 for(const name of objects.keys())if(name.endsWith('.mwi')&&!blocks.has(name))bad('unreferenced title-block source');
 const d=assembly.main_document;if(!object(d)||!Array.isArray(d.pages)||d.pages.length>200)bad('invalid page count');if(!d.pages.length)return;
 keys(d,'width height pages');if(!integer(d.width,16,2000)||!integer(d.height,16,2000))bad('invalid paper dimensions');
 const surfaces=new Set();for(const tree of assembly.surface_trees){if(!text(tree.name)||!tree.name.length||surfaces.has(tree.name))bad('ambiguous surface view');surfaces.add(tree.name);}
 let entityCount=0;const pageNames=new Set();for(const p of d.pages){keys(p,'name draw_frame frame entities');if(!text(p.name)||!p.name.length||pageNames.has(p.name)||typeof p.draw_frame!=='boolean'||!object(p.frame)||!Array.isArray(p.entities)||p.entities.length>2048)bad('invalid page');pageNames.add(p.name);keys(p.frame,'top bottom left right');if(Object.values(p.frame).some(v=>!number(v,0,2000))||p.frame.left+p.frame.right>=d.width||p.frame.top+p.frame.bottom>=d.height)bad('invalid frame');const names=new Set();
  for(const e of p.entities){if(++entityCount>10000||!object(e)||!integer(e.type,0,2)||!text(e.name)||!e.name.length||names.has(e.name)||!object(e.pos)||!number(e.pos.x,-100000,100000)||!number(e.pos.y,-100000,100000))bad('invalid entity or unsupported image');names.add(e.name);keys(e.pos,'x y');
   if(e.type===0){const required='type name pos surface scale flags annotationsFontSize annotationsArrowSize lod';keys(e,Object.hasOwn(e,'labelsFontSize')?required+' labelsFontSize':required);if(!surfaces.has(e.surface)||!number(e.scale,.0001,100)||!integer(e.flags,0,15)||!number(e.annotationsFontSize,.01,1000)||!number(e.annotationsArrowSize,.01,1000)||(e.labelsFontSize!==undefined&&!number(e.labelsFontSize,.01,1000))||!integer(e.lod,0,100))bad('invalid linked surface');}
   if(e.type===1){keys(e,'type name pos text fontSize color alignment');if(!text(e.text)||!number(e.fontSize,.01,1000)||!object(e.color)||Object.values(e.color).some(v=>!integer(v,0,255))||!integer(e.alignment,0,2))bad('invalid text');keys(e.color,'r g b');}
   if(e.type===2){keys(e,'type name pos block properties');const labels=blocks.get(e.block);if(!labels||!Array.isArray(e.properties)||e.properties.length>2048)bad('missing title block');const seen=new Set();for(const p of e.properties){keys(p,'rect content');if(!labels.get(p.rect)||seen.has(p.rect)||!text(p.content))bad('invalid external field');seen.add(p.rect);}if([...labels].some(([name,external])=>external&&!seen.has(name)))bad('missing external field');}
  }
 }
}
const api={validate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunDocumentPackage=api;
})(globalThis);
