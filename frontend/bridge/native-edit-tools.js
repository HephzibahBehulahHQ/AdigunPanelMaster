/* SPDX-License-Identifier: Apache-2.0; Copyright 2026 HB Elektroniker.
 * API for the shared second toolbar; actual C model/camera handlers only. */
(function(){'use strict';
const commands=Object.freeze({rename:1,duplicate:2,rotateLeft:3,rotateRight:4,delete:5,tint:6,alignLeft:10,alignCenterX:11,alignRight:12,alignTop:13,alignCenterY:14,alignBottom:15,reparentRoot:20,reparentPair:21,lockAnchor:22,unlockAnchor:23,releaseX:24,releaseY:25,shiftUp:30,shiftDown:31,childrenAhead:32,childrenBehind:33,arrangeRail:34,zoomIn:40,zoomOut:41,zoom100:42,fit:43});
const unsupported=Object.freeze(['copy','cut','paste','undo','redo']);let mode='select',drag=null,panInput=false;
const canvas=document.getElementById('canvas'),originalCursor=canvas?.style.cursor||'',originalTouch=canvas?.style.touchAction||'';
function module(){return typeof Module==='object'&&Module?.cadReady?Module:null;}
function centre(){try{const r=globalThis.AdigunNativePanels?.state?.().centre;return r&&['x','y','width','height'].every(k=>Number.isFinite(r[k]))&&r.width>0&&r.height>0?r:null;}catch{return null;}}
function inCentre(e){const r=centre(),s=state(),b=canvas.getBoundingClientRect(),p=e.touches?.[0]||e.changedTouches?.[0]||e;if(!r||b.width<=0||b.height<=0||!Number.isFinite(p.clientX)||!Number.isFinite(p.clientY))return false;const x=(p.clientX-b.left)*s.viewport_width/b.width,y=(p.clientY-b.top)*s.viewport_height/b.height;return x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height;}
function state(){const m=module();if(!m)return{ready:false,actions:{},mode,error:'native_unavailable'};try{const result=JSON.parse(m.ccall('pm_edit_state','string',[],[]));if(!result||typeof result.actions!=='object')throw Error();return{...result,actions:{...result.actions,pan:result.actions.pan===true&&!!centre()},ready:true,mode};}catch{return{ready:false,actions:{},mode,error:'native_unavailable'};}}
function changed(action,ok){const result={action,ok,state:state()};window.dispatchEvent(new CustomEvent('adigun-native-edit-change',{detail:result}));return ok;}
function resetDrag(){if(drag&&canvas?.hasPointerCapture?.(drag.id))canvas.releasePointerCapture(drag.id);drag=null;if(canvas)canvas.style.cursor=mode==='pan'?'grab':originalCursor;}
function setMode(next){resetDrag();panInput=false;mode=next;if(canvas){canvas.style.cursor=mode==='pan'?'grab':originalCursor;canvas.style.touchAction=mode==='pan'?'none':originalTouch;}canvas?.focus();}
function run(action,args={}){if(!args||typeof args!=='object'||Array.isArray(args))return false;const current=state();if(!current.ready||!Object.hasOwn(current.actions,action)||current.actions[action]!==true)return false;
 if(action==='select'||action==='pan'){if(module().ccall('pm_edit_set_tool','number',['number'],[action==='pan'?1:0])!==1)return false;globalThis.AdigunLayoutTools?.cancel(false);globalThis.AdigunDrawingAnnotations?.cancel(false);setMode(action);return changed(action,true);}if(!Object.hasOwn(commands,action))return false;
 let value=0,text='';
 if(action==='rename'){if(typeof args.name!=='string'||!args.name.trim()||new TextEncoder().encode(args.name).length>128||/[\x00-\x1f\x7f]/.test(args.name))return false;text=args.name;}
 if(action==='tint'){const rgb=args.rgb;if(typeof rgb==='string'&&/^#[0-9a-f]{6}$/i.test(rgb))value=parseInt(rgb.slice(1),16);else if(Number.isInteger(rgb)&&rgb>=0&&rgb<=0xffffff)value=rgb;else return false;}
 if(action==='childrenAhead'||action==='childrenBehind'||action==='arrangeRail'){value=args.gap_mm??10;if(!Number.isFinite(value)||value<0||value>1000)return false;}
 const ok=module().ccall('pm_edit_command','number',['number','number','string'],[commands[action],value,text])===1;if(ok)canvas?.focus();return changed(action,ok);
}
if(canvas){
 canvas.addEventListener('pointerdown',e=>{panInput=false;if(mode!=='pan'||e.button!==0||!state().actions.pan||!inCentre(e))return;panInput=true;e.preventDefault();e.stopImmediatePropagation();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';},{capture:true});
 canvas.addEventListener('pointermove',e=>{if(mode!=='pan'||!drag||drag.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();const s=state(),rect=canvas.getBoundingClientRect();if(!s.actions.pan||rect.width<=0||rect.height<=0)return resetDrag();const dx=(e.clientX-drag.x)*s.viewport_width/rect.width,dy=(e.clientY-drag.y)*s.viewport_height/rect.height;drag.x=e.clientX;drag.y=e.clientY;if(Number.isFinite(dx)&&Number.isFinite(dy)&&module().ccall('pm_edit_pan','number',['number','number'],[dx,dy])===1)changed('panDrag',true);},{capture:true});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(!drag||drag.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();resetDrag();canvas.style.cursor=mode==='pan'?'grab':originalCursor;},{capture:true});
 // Native Raylib listens to mouse/touch too. Suppress compatibility events
 // only for an actual centre gesture; native palette/inspector input stays original.
 // Missing native bounds disable pan rather than guessing widget rectangles.
 for(const name of ['mousedown','mousemove','mouseup','touchstart','touchmove','touchend'])canvas.addEventListener(name,e=>{if(mode==='pan'&&panInput){e.preventDefault();e.stopImmediatePropagation();if(name==='mouseup'||name==='touchend')panInput=false;}},{capture:true,passive:false});
}
window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.key!=='Escape'||mode!=='pan'||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return;run('select');});
const messages={en:{native_unavailable:'Native editing tools are still loading.',native_context_disabled:'Select a supported native object or close the active native dialog.',not_implemented:'This action is not implemented for native CAD.'},de:{native_unavailable:'Die nativen Bearbeitungswerkzeuge werden geladen.',native_context_disabled:'Wählen Sie ein unterstütztes natives Objekt oder schließen Sie den aktiven nativen Dialog.',not_implemented:'Diese Aktion ist für natives CAD nicht implementiert.'},yo:{native_unavailable:'Àwọn irinṣẹ́ àtúnṣe abinibi ṣì ń bọ̀.',native_context_disabled:'Yan ohun abinibi tí a ṣe àtìlẹ́yìn fún tàbí pa àpótí ìjíròrò abinibi tó ṣí.',not_implemented:'A kò tíì ṣe iṣẹ́ yìí fún CAD abinibi.'},pcm:{native_unavailable:'Native editing tools still dey load.',native_context_disabled:'Select native object wey this tool support, or close the native dialog wey open.',not_implemented:'This action never dey available for native CAD.'}};
globalThis.AdigunNativeEditTools=Object.freeze({run,state,commands,unsupported,label:code=>(messages[document.documentElement.lang]||messages.en)[code]||code,getMode:()=>mode});
})();
