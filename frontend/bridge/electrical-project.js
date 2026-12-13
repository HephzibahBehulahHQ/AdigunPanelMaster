/* Authored electrical data transport. Native geometry and user IDs stay intact. */
(function(){
'use strict';
const labels={
 en:{import:'Import electrical design JSON',export:'Export electrical design JSON',loaded:'Electrical design loaded: {c} components, {w} connections. Included in project ZIP saves.',cleared:'Previous compiled report cleared because its graph or assignments differ.',invalid:'Cannot import this electrical design. Use a valid version 1 document (up to 2 MiB).'},
 de:{import:'Elektroentwurf als JSON importieren',export:'Elektroentwurf als JSON exportieren',loaded:'Elektroentwurf geladen: {c} Bauteile, {w} Verbindungen. Wird in der Projekt-ZIP gespeichert.',cleared:'Vorheriger Bericht geleert: Graph oder Zuordnungen stimmen nicht überein.',invalid:'Elektroentwurf kann nicht importiert werden. Ein gültiges Dokument der Version 1 verwenden (bis 2 MiB).'},
 yo:{import:'Mú àpẹrẹ iná JSON wọlé',export:'Ṣàgbéjáde àpẹrẹ iná sí JSON',loaded:'A ti mú àpẹrẹ iná wọlé: ẹ̀yà {c}, ìsopọ̀ {w}. A ó fi kún ZIP iṣẹ́ nígbà fífi pamọ́.',cleared:'A pa ìròyìn àtijọ́ rẹ́ nítorí girafu tàbí ìsopọ̀ rẹ̀ yàtọ̀.',invalid:'A kò lè mú àpẹrẹ iná yìí wọlé. Lo ìwé ẹ̀dà 1 tó pé (tó pọ̀ jù 2 MiB).'},
 pcm:{import:'Import electrical design JSON',export:'Export electrical design JSON',loaded:'Electrical design don load: {c} parts, {w} connections. E go join project ZIP when you save.',cleared:'Old compiled report don clear because graph or assignments no match.',invalid:'This electrical design no fit enter. Use valid version 1 document (2 MiB max).'}
};
const $=id=>document.getElementById(id);let design=null,bytes=null,sequence=0,locale='en';
function status(message){$('action-status').textContent=message;$('action-status').title=message;}
function acceptsReport(report){return !design||AdigunElectricalDesign.reportMatches(report,design);}
function apply(next,raw){design=next;bytes=raw?raw.slice():null;$('export-design').disabled=!design;window.dispatchEvent(new Event('adigun-electrical-change'));}
function clearIncompatibleReport(){const raw=AdigunBindingInspection.exportBytes();if(raw&&design&&!acceptsReport(AdigunGraphReview.parseReport(new TextDecoder('utf-8',{fatal:true}).decode(raw)))){AdigunBindingInspection.restoreBytes(null);return true;}return false;}
$('import-design').addEventListener('click',()=>$('design-file').click());
$('design-file').addEventListener('change',async()=>{
 const file=$('design-file').files[0];if(!file)return;const token=++sequence;
 try{if(file.size>2*1024*1024)throw Error('Large electrical design');const raw=new Uint8Array(await file.arrayBuffer());const next=await AdigunElectricalDesign.parseDesign(new TextDecoder('utf-8',{fatal:true}).decode(raw));if(token!==sequence)return;
  apply(next,raw);const cleared=clearIncompatibleReport();status(labels[locale].loaded.replace('{c}',design.graph.components.length).replace('{w}',design.graph.wires.length)+(cleared?' '+labels[locale].cleared:''));
 }catch{if(token===sequence)status(labels[locale].invalid);}finally{if(token===sequence)$('design-file').value='';}
});
$('export-design').addEventListener('click',()=>{if(!bytes)return;const url=URL.createObjectURL(new Blob([bytes],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='adigun-electrical-design.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
function preferences(){let source=document.documentElement;try{source=parent.document.documentElement;}catch{}locale=Object.hasOwn(labels,source.lang)?source.lang:'en';$('import-design').textContent=labels[locale].import;$('export-design').textContent=labels[locale].export;}
try{new MutationObserver(preferences).observe(parent.document.documentElement,{attributes:true,attributeFilter:['lang']});}catch{}
globalThis.AdigunElectricalProject={
 exportBytes:()=>bytes?bytes.slice():null,
 getDesign:()=>design?JSON.parse(JSON.stringify(design)):null,
 createFromTemplate:async(value)=>{
  const token=sequence;if(design||AdigunBindingInspection.exportBytes())throw Error('Existing electrical work retained');
  const next=await AdigunElectricalDesign.parseDesign(JSON.stringify(value));
  if(design||token!==sequence||AdigunBindingInspection.exportBytes())throw Error('Electrical project changed');
  sequence++;apply(next,new TextEncoder().encode(JSON.stringify(next,null,2)));clearIncompatibleReport();return next;
 },
 createNew:async(project)=>{
  const token=sequence;if(design)throw Error('Existing electrical design retained');
  const next=await AdigunTopologyEditing.createDesign(project);
  if(design||token!==sequence)throw Error('Electrical project changed');
  sequence++;apply(next,new TextEncoder().encode(JSON.stringify(next,null,2)));clearIncompatibleReport();return next;
 },
 commitEdited:async(next,expected,guard=null)=>{
  const token=sequence,current=design;if(!current)throw Error('No active electrical design');
  const checked=await AdigunElectricalDesign.parseDesign(JSON.stringify(next));
  if(await AdigunContactEditing.designDigest(current)!==expected||token!==sequence)throw Error('Electrical project changed');
  if(guard&&!(await guard()))throw Error('Native context changed');
  if(token!==sequence)throw Error('Electrical project changed');
  sequence++;apply(checked,new TextEncoder().encode(JSON.stringify(checked,null,2)));clearIncompatibleReport();
 },
 acceptsReport,
 restoreBytes:async raw=>{const token=++sequence;const next=raw?await AdigunElectricalDesign.parseDesign(new TextDecoder('utf-8',{fatal:true}).decode(raw)):null;if(token!==sequence)return;apply(next,raw);},
};
preferences();
})();
