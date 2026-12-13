/* Persistent, non-modal inspection of authored reports and actual native parts. */
(function(){
'use strict';
const labels={
 en:{incompatible:'This report does not match the active electrical design. Previous report retained.',title:'Graph bindings',exportIDs:'Export instance IDs JSON',import:'Import report',refresh:'Refresh',clear:'Clear report',close:'Close',empty:'Import a version 2 binding report to inspect its native parts.',scope:'Read-only · included when you save a project ZIP',ready:'Native part available',missing:'Native part missing',catalog:'Catalog changed · review required',choose:'Select native part',selected:'Selected',position:'Position',size:'Size',rotation:'Rotation',sources:'Sources',graph:'Graph source',invalid:'Cannot open this report. Use version 2 binding JSON (up to 2 MiB).',unavailable:'Native geometry unavailable',page:'Page',previous:'Previous',next:'Next',counts:'{n} / {total} report parts available in CAD',noRows:'No bound components in this report.'},
 de:{incompatible:'Dieser Bericht passt nicht zum aktiven Elektroentwurf. Vorheriger Bericht beibehalten.',title:'Graph-Zuordnungen',exportIDs:'Instanz-IDs als JSON exportieren',import:'Bericht importieren',refresh:'Aktualisieren',clear:'Bericht leeren',close:'Schließen',empty:'Einen Zuordnungsbericht der Version 2 importieren, um seine nativen Bauteile zu prüfen.',scope:'Nur lesen · beim Speichern der Projekt-ZIP enthalten',ready:'Natives Bauteil verfügbar',missing:'Natives Bauteil fehlt',catalog:'Katalog geändert · Prüfung erforderlich',choose:'Natives Bauteil auswählen',selected:'Ausgewählt',position:'Position',size:'Abmessungen',rotation:'Drehung',sources:'Quellen',graph:'Graphquelle',invalid:'Bericht kann nicht geöffnet werden. Zuordnungs-JSON der Version 2 verwenden (bis 2 MiB).',unavailable:'Native Geometrie nicht verfügbar',page:'Seite',previous:'Zurück',next:'Weiter',counts:'{n} / {total} Berichtsteile im CAD verfügbar',noRows:'Dieser Bericht enthält keine zugeordneten Bauteile.'},
 yo:{incompatible:'Ìròyìn yìí kò bá àpẹrẹ iná tó wà lọ́wọ́ mu. A pa ìròyìn àtijọ́ mọ́.',title:'Àwọn ìsopọ̀ girafu',exportIDs:'Ṣàgbéjáde ID ẹ̀yà sí JSON',import:'Mú ìròyìn wọlé',refresh:'Tún wo',clear:'Pa ìròyìn rẹ́',close:'Pa á dé',empty:'Mú ìròyìn ìsopọ̀ ẹ̀dà 2 wọlé láti ṣàyẹ̀wò àwọn ẹ̀yà CAD rẹ̀.',scope:'Ìkà nìkan · a fi kún ZIP iṣẹ́ nígbà fífi pamọ́',ready:'Ẹ̀yà CAD wà',missing:'Ẹ̀yà CAD kò sí',catalog:'Kátálọ́ọ̀gù ti yí padà · tún ṣàyẹ̀wò',choose:'Yan ẹ̀yà CAD',selected:'A ti yàn',position:'Ipo',size:'Iwọn',rotation:'Ìyípo',sources:'Àwọn orísun',graph:'Orísun girafu',invalid:'A kò lè ṣí ìròyìn yìí. Lo JSON ìsopọ̀ ẹ̀dà 2 (tó pọ̀ jù 2 MiB).',unavailable:'Ìrísí CAD kò tíì sí',page:'Ojú ìwé',previous:'Ti tẹ́lẹ̀',next:'Tó kàn',counts:'{n} / {total} ẹ̀yà ìròyìn wà nínú CAD',noRows:'Kò sí ẹ̀yà tí a so mọ́ CAD nínú ìròyìn yìí.'},
 pcm:{incompatible:'This report no match the active electrical design. Old report still dey.',title:'Graph bindings',exportIDs:'Export part IDs JSON',import:'Import report',refresh:'Check again',clear:'Clear report',close:'Close',empty:'Import version 2 binding report to inspect the real CAD parts.',scope:'Read-only · e go join project ZIP when you save',ready:'Native part dey',missing:'Native part no dey',catalog:'Catalog don change · check am again',choose:'Select native part',selected:'Selected',position:'Position',size:'Size',rotation:'Rotation',sources:'Sources',graph:'Graph source',invalid:'This report no fit open. Use version 2 binding JSON (2 MiB max).',unavailable:'Native geometry never ready',page:'Page',previous:'Previous',next:'Next',counts:'{n} / {total} report parts dey for CAD',noRows:'No bound part dey inside this report.'}
};
const $=id=>document.getElementById(id),panel=$('review-panel'),trigger=$('graph-review');
let report=null,page=0,locale='en',error='',rows=[],cards=[],loadSequence=0,reportName='',reportBytes=null;
const PAGE_SIZE=20,t=()=>labels[locale];
function native(name,type='string',types=[],args=[]){if(!Module.cadReady)throw Error('Native CAD unavailable');return Module.ccall(name,type,types,args);}
function context(){return {snapshot:JSON.parse(native('pm_snapshot')),registry:JSON.parse(native('pm_instance_ids'))};}
function element(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;}
function setText(node,value){if(node.textContent!==value)node.textContent=value;}
function number(value){return new Intl.NumberFormat(locale==='pcm'?'en-NG':locale,{maximumSignificantDigits:7}).format(value);}
function status(){
 const ready=rows.filter(row=>row.state==='ready').length;
 const next=error?t()[error]:!report?t().empty:!report.bindings.length?t().noRows:t().counts.replace('{n}',ready).replace('{total}',report.bindings.length);
 if($('review-status').textContent!==next)$('review-status').textContent=next;
}
function select(uuid){
 try{const current=context();rows=AdigunGraphReview.resolveRows(report,current.snapshot,current.registry);const row=rows.find(row=>row.binding.instance_uuid===uuid);
  if(row?.state==='ready'&&native('pm_select_instance','number',['string'],[uuid])){error='';refresh();}else refresh();
 }catch{error='unavailable';refresh();}
}
function rebuild(){
 cards=[];$('review-rows').replaceChildren();
 if(report)for(const binding of report.bindings.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE)){
  const article=element('article','review-card');article.dataset.uuid=binding.instance_uuid;
  const button=element('button','review-select');button.type='button';button.dataset.uuid=binding.instance_uuid;button.addEventListener('click',()=>select(binding.instance_uuid));
  const name=element('p','review-native-name'),pose=element('p','review-pose'),details=element('details'),summary=element('summary','',t().sources);
  const uuid=element('code','review-uuid',binding.instance_uuid);details.append(summary,uuid);
  for(const citation of [binding.electrical_citation,binding.mapping_citation])details.append(element('p','review-citation',`${citation.document} · ${citation.clause}\n${citation.locator}`));
  article.append(button,name,pose,details);$('review-rows').append(article);cards.push({binding,button,name,pose,summary});
 }
 const total=report?.bindings.length||0,last=Math.max(0,Math.ceil(total/PAGE_SIZE)-1);
 $('review-previous').disabled=page===0;$('review-next').disabled=page>=last;
 $('review-page').textContent=`${t().page} ${page+1} / ${last+1}`;
 $('review-pager').hidden=total<=PAGE_SIZE;
 $('review-source').hidden=!report;
 $('review-source').textContent=report?`${reportName}\n${t().graph}: ${report.graph_sha256.slice(0,12)}…`:'';
 $('review-source').title=report?.graph_sha256||'';refresh();
}
function refresh(){
 if(panel.hidden)return;
 let selected='';
 try{if(report){const current=context();rows=AdigunGraphReview.resolveRows(report,current.snapshot,current.registry);selected=native('pm_selected_instance_id');}else rows=[];}
 catch{rows=report?report.bindings.map(binding=>({binding,instance:null,state:'unavailable'})):[];error='unavailable';}
 const matches=new Map(rows.map(row=>[row.binding.instance_uuid,row]));
 for(const card of cards){const row=matches.get(card.binding.instance_uuid),ready=row?.state==='ready',chosen=ready&&selected===card.binding.instance_uuid;
  if(card.button.disabled===ready)card.button.disabled=!ready;
  if(card.button.getAttribute('aria-pressed')!==String(chosen))card.button.setAttribute('aria-pressed',String(chosen));
  card.button.setAttribute('aria-label',`${t().choose}: ${card.binding.component_id}`);
  setText(card.button,`${card.binding.component_id} · ${chosen?t().selected:t()[row?.state||'unavailable']}`);
  setText(card.name,ready?row.instance.surface.name:'—');if(card.name.title!==card.name.textContent)card.name.title=card.name.textContent;
  if(ready){const s=row.instance.surface;setText(card.pose,`${t().position}: ${number(s.x_mm)}, ${number(s.y_mm)} mm\n${t().size}: ${number(s.width_mm)} × ${number(s.height_mm)} mm · ${t().rotation}: ${number(s.rotation_deg)}°`);}
  else setText(card.pose,'—');
 }
 status();
}
function close(focus=true){panel.hidden=true;trigger.setAttribute('aria-expanded','false');document.body.classList.toggle('review-open',!!document.querySelector('.graph-review:not([hidden])'));if(focus)trigger.focus();}
function open(){if(!Module.cadReady)return;globalThis.AdigunConnectionsView?.prepareForEditor();globalThis.AdigunLayoutTools?.cancel(false);globalThis.AdigunLayoutTools?.close(false);globalThis.AdigunAssignmentPanel?.close(false);native('pm_close_panels',null);panel.hidden=false;trigger.setAttribute('aria-expanded','true');document.body.classList.add('review-open');rebuild();$('review-title').focus();}
trigger.addEventListener('click',()=>panel.hidden?open():close());$('review-close').addEventListener('click',()=>close());
$('review-import').addEventListener('click',()=>$('review-file').click());
$('review-file').addEventListener('change',async()=>{const file=$('review-file').files[0];if(!file)return;
 const sequence=++loadSequence;panel.setAttribute('aria-busy','true');
 try{if(file.size>2*1024*1024)throw Error('Large report');const bytes=new Uint8Array(await file.arrayBuffer());const next=AdigunGraphReview.parseReport(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(sequence!==loadSequence)return;if(globalThis.AdigunElectricalProject&&!AdigunElectricalProject.acceptsReport(next))throw Object.assign(new Error('Report does not belong to active electrical design'),{code:'incompatible'});report=next;reportBytes=bytes;reportName=file.name;panel.dataset.reportFile=file.name;page=0;error='';rebuild();}
 catch(e){if(sequence===loadSequence){error=e.code==='incompatible'?'incompatible':'invalid';status();}}finally{if(sequence===loadSequence){$('review-file').value='';panel.setAttribute('aria-busy','false');}}
});
$('review-refresh').addEventListener('click',()=>{error='';refresh();});
$('review-clear').addEventListener('click',()=>{loadSequence++;report=null;reportBytes=null;reportName='';delete panel.dataset.reportFile;panel.setAttribute('aria-busy','false');page=0;error='';rebuild();});
$('review-previous').addEventListener('click',()=>{if(page>0){page--;rebuild();}});
$('review-next').addEventListener('click',()=>{if(report&&(page+1)*PAGE_SIZE<report.bindings.length){page++;rebuild();}});
for(const id of ['properties','components','trees','hierarchy','extensibles','quick-library','close-panels','close-menu'])$(id).addEventListener('click',()=>close(false),true);
$('canvas').addEventListener('dblclick',()=>close(false),true);
window.addEventListener('keydown',event=>{if(panel.hidden)return;if(event.key==='Escape'&&(!document.activeElement?.closest('.graph-review')||panel.contains(document.activeElement))){event.preventDefault();close();event.stopImmediatePropagation();}else if(panel.contains(document.activeElement))event.stopImmediatePropagation();},true);
function preferences(){
 let source=document.documentElement;try{source=parent.document.documentElement;}catch{}
 locale=Object.hasOwn(labels,source.lang)?source.lang:'en';panel.lang=locale;panel.dataset.theme=source.dataset.theme==='light'?'light':'dark';
 for(const [id,key]of [['review-title','title'],['review-import','import'],['review-refresh','refresh'],['review-clear','clear'],['review-scope','scope'],['review-previous','previous'],['review-next','next']])$(id).textContent=t()[key];
 $('review-close').setAttribute('aria-label',t().close);trigger.title=t().title;trigger.setAttribute('aria-label',t().title);$('review-menu').textContent=t().title;$('instance-ids').textContent=t().exportIDs;
 rebuild();
}
try{new MutationObserver(preferences).observe(parent.document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});}catch{}
globalThis.AdigunBindingInspection={
 close,
 exportBytes:()=>reportBytes?reportBytes.slice():null,
 restoreBytes:(bytes)=>{
  const next=bytes?AdigunGraphReview.parseReport(new TextDecoder('utf-8',{fatal:true}).decode(bytes)):null;
  loadSequence++;report=next;reportBytes=bytes?bytes.slice():null;reportName=bytes?AdigunNativePackage.REPORT_FILE:'';
  if(bytes)panel.dataset.reportFile=reportName;else delete panel.dataset.reportFile;
  panel.setAttribute('aria-busy','false');page=0;error='';close(false);rebuild();
 }
};
preferences();setInterval(()=>{if(!panel.hidden&&document.visibilityState==='visible'&&(!window.frameElement||window.frameElement.getClientRects().length))refresh();},500);
})();
