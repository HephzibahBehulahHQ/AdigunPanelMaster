/* Source-cited atomic graph batches. Native geometry is outside this engine. */
(function(root){
'use strict';
const electrical=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
const {designDigest}=typeof module!=='undefined'&&module.exports?require('./contact-editor.js'):root.AdigunContactEditing;
const clone=value=>JSON.parse(JSON.stringify(value));
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';return JSON.stringify(value);}
async function hash(value){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function keys(value,required,optional=[]){if(!value||typeof value!=='object'||Array.isArray(value)||required.some(k=>!Object.hasOwn(value,k))||Object.keys(value).some(k=>!required.includes(k)&&!optional.includes(k)))throw Error('Invalid topology operation fields');}
function identity(value){if(typeof value!=='string'||!value.length||value.length>8192)throw Error('Invalid topology identity');return value;}
function transactionModel(value){
 keys(value,['operations','citation'],['operation']);if(value.operation!==undefined&&value.operation!=='topology_transaction')throw Error('Unsupported transaction');
 if(!Array.isArray(value.operations)||!value.operations.length||value.operations.length>32)throw Error('Invalid topology batch size');
 const operations=value.operations.map(op=>{
  const adds={add_component:['component',electrical.componentModel],add_wire:['wire',electrical.wireModel],add_tag:['tag',electrical.tagModel]};
  const removes={remove_component:'component_id',remove_wire:'wire_id',remove_tag:'tag_id',unbind_component:'component_id'};
  if(Object.hasOwn(adds,op?.operation)){const[field,model]=adds[op.operation];keys(op,['operation',field]);return {operation:op.operation,[field]:model(op[field])};}
  if(op?.operation==='update_component'){keys(op,['operation','expected','component']);return {operation:op.operation,expected:electrical.componentModel(op.expected),component:electrical.componentModel(op.component)};}
  if(Object.hasOwn(removes,op?.operation)){const field=removes[op.operation];keys(op,['operation',field]);return {operation:op.operation,[field]:identity(op[field])};}
  throw Error('Unsupported topology operation');
 });
 return {operation:'topology_transaction',operations,citation:electrical.citation(value.citation)};
}
async function createDesign(project){if(typeof project!=='string'||!project.trim())throw Error('Explicit project name required');const graph=electrical.graphModel({schema_version:'1.1',revision:1,project,components:[],wires:[],plc_tags:[]});return electrical.parseDesign(JSON.stringify({version:1,kind:'adigun-electrical-design',graph,bindings:{version:2,graph_sha256:await electrical.fingerprint(graph),bindings:[]}}));}
async function applyTransaction(source,edit){
 const graph=clone(source.graph),changedKinds=new Set();let bindings=clone(source.bindings.bindings);
 for(const op of edit.operations){
  const adds={add_component:['components','component'],add_wire:['wires','wire'],add_tag:['plc_tags','tag']};
  if(Object.hasOwn(adds,op.operation)){const[field,key]=adds[op.operation],value=op[key];if(graph[field].some(row=>row.id===value.id))throw Error('Added identity exists');graph[field].push(clone(value));}
  else if(op.operation==='update_component'){if(op.component.id!==op.expected.id)throw Error('Component identity must remain unchanged');const index=graph.components.findIndex(c=>c.id===op.expected.id);if(index<0||canonical(graph.components[index])!==canonical(op.expected))throw Error('Expected component source changed');if(op.component.kind!==op.expected.kind)changedKinds.add(op.component.id);graph.components[index]=clone(op.component);}
  else if(op.operation==='unbind_component'){if(!bindings.some(row=>row.component_id===op.component_id))throw Error('Assignment does not exist');bindings=bindings.filter(row=>row.component_id!==op.component_id);}
  else{const[field,key]={remove_component:['components','component_id'],remove_wire:['wires','wire_id'],remove_tag:['plc_tags','tag_id']}[op.operation];if(!graph[field].some(row=>row.id===op[key]))throw Error('Removed identity does not exist');graph[field]=graph[field].filter(row=>row.id!==op[key]);}
 }
 if(bindings.some(b=>changedKinds.has(b.component_id)))throw Error('Kind changes require explicit unbinding and review');
 if(await electrical.fingerprint(graph)===source.bindings.graph_sha256&&canonical(bindings)===canonical(source.bindings.bindings))throw Error('Transaction has no authored effect');
 graph.revision++;return electrical.parseDesign(JSON.stringify({...source,graph,bindings:{version:2,graph_sha256:await electrical.fingerprint(graph),bindings}}));
}
class TopologyEditor{
 #design;#pending=null;#history=[];#limit;#tail=Promise.resolve();
 constructor(design,limit,guard){if(guard!==TopologyEditor)throw Error('Use TopologyEditor.create');this.#design=design;this.#limit=limit;}
 static async create(design,limit=32){if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid history limit');return new TopologyEditor(await electrical.parseDesign(JSON.stringify(design)),limit,TopologyEditor);}
 get design(){return clone(this.#design);}
 get canUndo(){return this.#history.length>0;}
 #run(fn){const result=this.#tail.then(fn);this.#tail=result.catch(()=>{});return result;}
 preview(input,expected){const supplied=clone(input);return this.#run(async()=>{const before=await designDigest(this.#design);if(before!==expected)throw Error('Electrical design changed');const edit=transactionModel(supplied),candidate=await applyTransaction(this.#design,edit),after=await designDigest(candidate);const proposal={proposal_sha256:await hash({before,after,edit}),before_sha256:before,after_sha256:after,edit,candidate};this.#pending=clone(proposal);return clone(proposal);});}
 approve(token){return this.#run(async()=>{const p=this.#pending;if(!p||p.proposal_sha256!==token)throw Error('Approval does not identify active proposal');if(await designDigest(this.#design)!==p.before_sha256)throw Error('Proposal is stale');this.#history.push(this.#design);this.#history=this.#history.slice(-this.#limit);this.#design=p.candidate;this.#pending=null;return this.design;});}
 cancel(){return this.#run(async()=>{this.#pending=null;});}
 undo(expected){return this.#run(async()=>{if(expected!==await designDigest(this.#design))throw Error('Electrical design changed');if(!this.#history.length)throw Error('No approved topology edit to undo');const previous=this.#history[this.#history.length-1],graph=clone(previous.graph);graph.revision=this.#design.graph.revision+1;const restored=await electrical.parseDesign(JSON.stringify({...previous,graph,bindings:{...previous.bindings,graph_sha256:await electrical.fingerprint(graph)}}));this.#history.pop();this.#design=restored;this.#pending=null;return this.design;});}
}
const api={TopologyEditor,createDesign,transactionModel};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunTopologyEditing=api;
})(globalThis);
