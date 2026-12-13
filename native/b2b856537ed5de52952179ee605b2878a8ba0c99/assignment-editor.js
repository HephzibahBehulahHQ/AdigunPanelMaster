/* Explicit native UUID assignments. No placement, ratings or pin inference. */
(function(root){
'use strict';
const E=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
const D=typeof module!=='undefined'&&module.exports?require('./contact-editor.js'):root.AdigunContactEditing;
const clone=v=>JSON.parse(JSON.stringify(v)),UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function exact(v,fields){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==fields.length||fields.some(k=>!Object.hasOwn(v,k)))throw Error('Invalid assignment fields');}
function text(v){if(typeof v!=='string'||!v.length||v.length>8192||[...v].some(c=>c.length===1&&c.charCodeAt(0)>=0xd800&&c.charCodeAt(0)<=0xdfff))throw Error('Invalid native text');return v;}
function number(v,minimum=-Infinity){if(typeof v!=='number'||!Number.isFinite(v)||v<minimum)throw Error('Invalid native geometry');}
function index(v){if(!Number.isSafeInteger(v)||v<0)throw Error('Invalid native index');}
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
async function hash(v){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function contextModel(snapshot,registry){
 const s=clone(snapshot),r=clone(registry);exact(s,['kind','version','units','library_loaded','trees']);
 if(s.kind!=='panelmaster-native-geometry'||s.version!==1||s.units!=='mm'||typeof s.library_loaded!=='boolean'||!Array.isArray(s.trees)||s.trees.length>100)throw Error('Invalid native snapshot');
 const surfaces=new Map();let total=0;
 s.trees.forEach((tree,i)=>{exact(tree,['tree_index','width_mm','height_mm','surfaces','anchors']);if(tree.tree_index!==i)throw Error('Native tree order changed');number(tree.width_mm,Number.MIN_VALUE);number(tree.height_mm,Number.MIN_VALUE);
  if(!Array.isArray(tree.surfaces)||!Array.isArray(tree.anchors)||(total+=tree.surfaces.length+tree.anchors.length)>32768)throw Error('Native context exceeds bounds');
  for(const p of tree.surfaces){exact(p,['id','name','x_mm','y_mm','width_mm','height_mm','rotation_deg']);text(p.id);text(p.name);for(const k of ['x_mm','y_mm','rotation_deg'])number(p[k]);for(const k of ['width_mm','height_mm'])number(p[k],0);const key=JSON.stringify([i,p.name]);if(surfaces.has(key))throw Error('Duplicate native selector');surfaces.set(key,p);}
  for(const a of tree.anchors){exact(a,['name','value_mm','locked']);text(a.name);number(a.value_mm);if(typeof a.locked!=='boolean')throw Error('Invalid anchor');}
 });
 if(r.version===undefined)r.version=1;exact(r,['version','instances']);if(r.version!==1||!Array.isArray(r.instances)||r.instances.length>10000)throw Error('Invalid native registry');const instances=new Map(),selectors=new Set();
 for(const i of r.instances){exact(i,['uuid','tree_index','surface_name','catalog_id']);if(!UUID.test(i.uuid))throw Error('Invalid UUID');index(i.tree_index);text(i.surface_name);text(i.catalog_id);const key=JSON.stringify([i.tree_index,i.surface_name]),p=surfaces.get(key);if(!p||p.id!==i.catalog_id||instances.has(i.uuid)||selectors.has(key))throw Error('Native registry differs from geometry');instances.set(i.uuid,{...i,surface:p});selectors.add(key);}
 r.instances.sort((a,b)=>a.uuid<b.uuid?-1:a.uuid>b.uuid?1:0);return {snapshot:s,registry:r,instances};
}
async function contextDigest(snapshot,registry){const c=contextModel(snapshot,registry);return hash({snapshot:c.snapshot,registry:c.registry});}
function resolved(design,context){for(const b of design.bindings.bindings){const i=context.instances.get(b.instance_uuid);if(!i||i.catalog_id!==b.catalog_id)throw Error('Missing native UUID or changed catalog; no fallback');}}
function editModel(v){exact(v,['operation','component_id','expected_instance_uuid','instance_uuid','catalog_id','citation']);const e=clone(v);text(e.component_id);e.citation=E.citation(e.citation);if(e.expected_instance_uuid!==null&&!UUID.test(e.expected_instance_uuid))throw Error('Invalid expected UUID');if(e.operation==='bind'){if(!UUID.test(e.instance_uuid))throw Error('Explicit UUID required');text(e.catalog_id);}else if(e.operation!=='unbind'||e.expected_instance_uuid===null||e.instance_uuid!==null||e.catalog_id!==null)throw Error('Invalid explicit unbinding');return e;}
async function rebuild(source,bindings,revision){const graph={...clone(source.graph),revision};return E.parseDesign(JSON.stringify({...source,graph,bindings:{version:2,graph_sha256:await E.fingerprint(graph),bindings}}));}
class AssignmentEditor{
 #design;#pending=null;#history=[];#limit;#tail=Promise.resolve();
 constructor(design,limit,guard){if(guard!==AssignmentEditor)throw Error('Use AssignmentEditor.create');this.#design=design;this.#limit=limit;}
 static async create(design,limit=32){if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid history limit');return new AssignmentEditor(await E.parseDesign(JSON.stringify(design)),limit,AssignmentEditor);}
 get design(){return clone(this.#design);}get canUndo(){return this.#history.length>0;}
 #run(fn){const p=this.#tail.then(fn);this.#tail=p.catch(()=>{});return p;}
 preview(edit,expected,snapshot,registry){const input=clone({edit,snapshot,registry});return this.#run(async()=>{
  const before=await D.designDigest(this.#design);if(before!==expected)throw Error('Electrical design changed');const context=contextModel(input.snapshot,input.registry),e=editModel(input.edit);
  if(!this.#design.graph.components.some(c=>c.id===e.component_id))throw Error('Missing graph component');const current=this.#design.bindings.bindings.find(b=>b.component_id===e.component_id);
  if((current?.instance_uuid??null)!==e.expected_instance_uuid)throw Error('Expected assignment changed');const rows=this.#design.bindings.bindings.filter(b=>b.component_id!==e.component_id);
  if(e.operation==='bind'){const target=context.instances.get(e.instance_uuid);if(!target||target.catalog_id!==e.catalog_id)throw Error('Explicit target missing');const replacement={component_id:e.component_id,instance_uuid:e.instance_uuid,catalog_id:e.catalog_id,citation:e.citation};if(current&&canonical(current)===canonical(replacement))throw Error('No assignment change');rows.push(replacement);}
  const candidate=await rebuild(this.#design,rows,this.#design.graph.revision+1);resolved(candidate,context);const after=await D.designDigest(candidate),native=await contextDigest(context.snapshot,context.registry);
  const proposal={proposal_sha256:await hash({before,after,native_context:native,edit:e}),before_sha256:before,after_sha256:after,native_context_sha256:native,edit:e,candidate};this.#pending=clone(proposal);return clone(proposal);
 });}
 approve(token,snapshot,registry){const input=clone({snapshot,registry});return this.#run(async()=>{const p=this.#pending;if(!p||p.proposal_sha256!==token)throw Error('Approval does not identify active proposal');const c=contextModel(input.snapshot,input.registry);if(p.before_sha256!==await D.designDigest(this.#design)||p.native_context_sha256!==await contextDigest(c.snapshot,c.registry))throw Error('Design or native context changed');resolved(p.candidate,c);this.#history.push(this.#design);this.#history=this.#history.slice(-this.#limit);this.#design=p.candidate;this.#pending=null;return this.design;});}
 cancel(){return this.#run(async()=>{this.#pending=null;});}
 undo(expected,snapshot,registry){const input=clone({snapshot,registry});return this.#run(async()=>{if(expected!==await D.designDigest(this.#design)||!this.#history.length)throw Error('Cannot undo assignment');const c=contextModel(input.snapshot,input.registry),previous=this.#history[this.#history.length-1],candidate=await rebuild(previous,clone(previous.bindings.bindings),this.#design.graph.revision+1);resolved(candidate,c);this.#history.pop();this.#design=candidate;this.#pending=null;return this.design;});}
}
const api={AssignmentEditor,contextModel,contextDigest};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunAssignmentEditing=api;
})(globalThis);
