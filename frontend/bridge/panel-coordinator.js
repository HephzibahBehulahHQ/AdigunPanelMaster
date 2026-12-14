/* Coordinate contextual editors; preserve the existing wide paired inspector. */
(function(){
'use strict';
const names=new Set(['AdigunNativeWorkspaceHelp','AdigunStarter','AdigunLayoutTools','AdigunConnectionsView','AdigunBindingInspection','AdigunContactPanel','AdigunTopologyPanel','AdigunAssignmentPanel','AdigunEngineeringWorkflow','AdigunSourceCatalogue','AdigunCabinetViews','AdigunDocuments','AdigunNativeInventoryPanel','AdigunDetailedModels','AdigunSchematicWorkspace','AdigunLiveAssemblyView']);
const commands=new Map([
 ['schematic-menu','AdigunSchematicWorkspace'],['native-view-three','AdigunLiveAssemblyView'],
 ['new-project','AdigunStarter'],['examples-menu','AdigunStarter'],['start-new','AdigunStarter'],['components','AdigunStarter'],['quick-library','AdigunStarter'],['start-components','AdigunStarter'],
 ['layout-menu','AdigunLayoutTools'],['connections-menu','AdigunConnectionsView'],['review-menu','AdigunBindingInspection'],['graph-review','AdigunBindingInspection'],['edit-contact-menu','AdigunContactPanel'],['topology-menu','AdigunTopologyPanel'],['assignment-menu','AdigunAssignmentPanel'],
 ['workflow-menu','AdigunEngineeringWorkflow'],['workflow-quick','AdigunEngineeringWorkflow'],['catalogue-menu','AdigunSourceCatalogue'],['starter-source-catalogue','AdigunSourceCatalogue']
]);
const nativeEdits=new Set(['rotate-menu','native-edit-rotate','native-edit-menu-copy','native-edit-menu-remove','native-edit-menu-left','native-edit-menu-right']);
const nativeCommands=new Set(['fit','fit-menu','grid-menu','actual-size','native-view-fit','native-view-grid','properties','trees','hierarchy','extensibles','close-panels','close-menu']);
const pairedEditors=new Set(['AdigunBindingInspection','AdigunContactPanel','AdigunTopologyPanel','AdigunAssignmentPanel']);
let switching=false,active=null;
const componentCommands=new Set(['components','quick-library','start-components']);
const wide3D=()=>innerWidth>=1224&&innerHeight>=500;
function refreshComposition(){
 const library=document.getElementById('starter-panel');
 const paired=wide3D()&&document.body.classList.contains('live-assembly-active')&&library&&!library.hidden&&library.dataset.mode==='components';
 document.body.classList.toggle('live-assembly-library-open',!!paired);
 globalThis.AdigunStarter?.refreshContext?.();
}
window.addEventListener('resize',()=>{
 if(!wide3D()&&document.body.classList.contains('live-assembly-library-open')){globalThis.AdigunStarter?.close(false);if(document.body.classList.contains('live-assembly-active'))active='AdigunLiveAssemblyView';}
 refreshComposition();
});
function activate(name=null,options={}){
 if(name!==null&&(typeof name!=='string'||!/^Adigun[A-Za-z]+$/.test(name)))throw TypeError('Invalid contextual panel identity');
 if(switching)return;
 if(name)names.add(name);
 switching=true;
 try{
  if(name!=='AdigunLayoutTools')globalThis.AdigunLayoutTools?.cancel(false);
  const preserve=new Set();if(options.keepLiveAssembly&&name==='AdigunStarter'&&wide3D()&&document.body.classList.contains('live-assembly-active'))preserve.add('AdigunLiveAssemblyView');if(options.keepComponentLibrary&&innerWidth>=1000&&innerHeight>=500&&document.getElementById('starter-panel')?.dataset.mode==='components')preserve.add('AdigunStarter');
  if(innerWidth>=1224&&innerHeight>=500){
   if(name==='AdigunConnectionsView')for(const editor of pairedEditors)preserve.add(editor);
   else if(pairedEditors.has(name))preserve.add('AdigunConnectionsView');
  }
  for(const key of names)if(key!==name&&!preserve.has(key))globalThis[key]?.close?.(false);
  active=name;
  document.body.classList.toggle('review-open',!!document.querySelector('.graph-review:not([hidden])'));
 }finally{switching=false;}
}
document.addEventListener('click',event=>{
 const button=event.target instanceof Element?event.target.closest('button'):null;
 if(!button||button.disabled)return;
 if(commands.has(button.id))activate(commands.get(button.id),{keepLiveAssembly:componentCommands.has(button.id),keepComponentLibrary:button.id==='native-view-three'&&wide3D()});
 else if(nativeEdits.has(button.id)&&document.body.classList.contains('qet-active'))activate(null);
 else if(nativeCommands.has(button.id))activate(null,{keepComponentLibrary:button.id==='properties'});
},true);
globalThis.AdigunPanelCoordinator={activate,getActive:()=>active,refreshComposition};
})();
