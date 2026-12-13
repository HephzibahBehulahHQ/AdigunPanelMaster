/* One contextual editor at a time; close views without replacing project data. */
(function(){
'use strict';
const names=new Set(['AdigunStarter','AdigunLayoutTools','AdigunConnectionsView','AdigunBindingInspection','AdigunContactPanel','AdigunTopologyPanel','AdigunAssignmentPanel','AdigunEngineeringWorkflow','AdigunSourceCatalogue','AdigunCabinetViews','AdigunDocuments','AdigunNativeInventoryPanel','AdigunDetailedModels']);
const commands=new Map([
 ['new-project','AdigunStarter'],['start-new','AdigunStarter'],['components','AdigunStarter'],['quick-library','AdigunStarter'],['start-components','AdigunStarter'],
 ['layout-menu','AdigunLayoutTools'],['connections-menu','AdigunConnectionsView'],['review-menu','AdigunBindingInspection'],['graph-review','AdigunBindingInspection'],['edit-contact-menu','AdigunContactPanel'],['topology-menu','AdigunTopologyPanel'],['assignment-menu','AdigunAssignmentPanel'],
 ['workflow-menu','AdigunEngineeringWorkflow'],['workflow-quick','AdigunEngineeringWorkflow'],['catalogue-menu','AdigunSourceCatalogue'],['starter-source-catalogue','AdigunSourceCatalogue']
]);
const nativeCommands=new Set(['properties','trees','hierarchy','extensibles','close-panels','close-menu']);
let switching=false,active=null;
function activate(name=null){
 if(name!==null&&(typeof name!=='string'||!/^Adigun[A-Za-z]+$/.test(name)))throw TypeError('Invalid contextual panel identity');
 if(switching)return;
 if(name)names.add(name);
 switching=true;
 try{
  if(name!=='AdigunLayoutTools')globalThis.AdigunLayoutTools?.cancel(false);
  for(const key of names)if(key!==name)globalThis[key]?.close?.(false);
  active=name;
  document.body.classList.toggle('review-open',!!document.querySelector('.graph-review:not([hidden])'));
 }finally{switching=false;}
}
document.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('button'):null;
 if(!button||button.disabled)return;
 if(commands.has(button.id))activate(commands.get(button.id));
 else if(nativeCommands.has(button.id))activate();
},true);
globalThis.AdigunPanelCoordinator={activate,getActive:()=>active};
})();
