/* Explicit authored contact edits; no native geometry or account authority. */
(function(root){
'use strict';
const electrical=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
const clone=value=>JSON.parse(JSON.stringify(value));
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';return JSON.stringify(value);}
async function hash(value){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function designDigest(value){const design=await electrical.parseDesign(JSON.stringify(value));design.graph=JSON.parse(new TextDecoder().decode(electrical.canonicalGraph(design.graph)));design.bindings.bindings.sort((a,b)=>a.component_id<b.component_id?-1:a.component_id>b.component_id?1:0);return hash(design);}
async function rebuild(source,graph,revision){graph.revision=revision;const mapping={...clone(source.bindings),graph_sha256:await electrical.fingerprint(graph)};return electrical.parseDesign(JSON.stringify({...source,graph,bindings:mapping}));}
class ContactEditor{
 #design;#pending=null;#history=[];#limit;#tail=Promise.resolve();
 constructor(design,limit,guard){if(guard!==ContactEditor)throw Error('Use ContactEditor.create');this.#design=design;this.#limit=limit;}
 static async create(design,limit=32){if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid history limit');return new ContactEditor(await electrical.parseDesign(JSON.stringify(design)),limit,ContactEditor);}
 get design(){return clone(this.#design);}
 get canUndo(){return this.#history.length>0;}
 #run(fn){const result=this.#tail.then(fn);this.#tail=result.catch(()=>{});return result;}
 preview(input,expected){const supplied=clone(input);return this.#run(async()=>{
  const before=await designDigest(this.#design);if(before!==expected)throw Error('Electrical design changed');
  const required=['wire_id','expected_contact','contact','citation'],allowed=[...required,'operation'];
  if(!supplied||typeof supplied!=='object'||Array.isArray(supplied)||required.some(k=>!Object.hasOwn(supplied,k))||Object.keys(supplied).some(k=>!allowed.includes(k))||(supplied.operation!==undefined&&supplied.operation!=='set_contact')||!['NO','NC'].includes(supplied.contact)||!['NO','NC'].includes(supplied.expected_contact)||supplied.contact===supplied.expected_contact)throw Error('Invalid typed contact edit');
  const edit={operation:'set_contact',wire_id:supplied.wire_id,expected_contact:supplied.expected_contact,contact:supplied.contact,citation:supplied.citation};
  const graph=clone(this.#design.graph),wire=graph.wires.find(w=>w.id===edit.wire_id);
  if(!wire||wire.role!=='control'||wire.contact!==edit.expected_contact)throw Error('Edit does not match the current control wire');
  wire.contact=edit.contact;wire.citation=clone(edit.citation);
  const candidate=await rebuild(this.#design,graph,graph.revision+1),after=await designDigest(candidate);
  const proposal={proposal_sha256:await hash({before,after,edit}),before_sha256:before,after_sha256:after,edit,candidate};
  this.#pending=clone(proposal);return clone(proposal);
 });}
 approve(token){return this.#run(async()=>{
  const pending=this.#pending;if(!pending||pending.proposal_sha256!==token)throw Error('Approval does not identify the active proposal');
  if(await designDigest(this.#design)!==pending.before_sha256)throw Error('Proposal is stale');
  this.#history.push(this.#design);this.#history=this.#history.slice(-this.#limit);this.#design=pending.candidate;this.#pending=null;return this.design;
 });}
 cancel(){return this.#run(async()=>{this.#pending=null;});}
 undo(expected){return this.#run(async()=>{
  if(expected!==await designDigest(this.#design))throw Error('Electrical design changed');
  if(!this.#history.length)throw Error('No approved contact edit to undo');
  const previous=this.#history[this.#history.length-1],restored=await rebuild(previous,clone(previous.graph),this.#design.graph.revision+1);
  this.#history.pop();this.#design=restored;this.#pending=null;return this.design;
 });}
}
const api={ContactEditor,designDigest};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunContactEditing=api;
})(globalThis);
