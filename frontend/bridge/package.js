/* Standard ZIP32 stored-entry transport; native engineering files stay unchanged.
   Deliberately bounded: flat panel-only JSON files, no compression/encryption/ZIP64. */
(function(root){
'use strict';
const LIMIT=16*1024*1024,MAX_FILES=1024,encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const MAX_ZIP_BYTES=LIMIT+MAX_FILES*(76+2*100)+22;
const PLATE_FILE='adigun-authored-plates.json',ASSEMBLY_FILE='adigun-assembly-settings.json',ENCLOSURE_FILE='adigun-authored-enclosures.json';
const SCHEMATIC_FILE='adigun-schematic-document.json';
const SCHEMATIC_LINK_FILE='adigun-native-schematic-links.json';
const MODEL_SOURCE_FILE='adigun-model-sources.json';
const PHYSICAL_TERMINAL_FILE='adigun-physical-terminals.json';
const CONTACT_MODEL_FILE='adigun-source-contact-models.json';
const ID_FILE='adigun-identities.json',REPORT_FILE='adigun-binding-report.json',DESIGN_FILE='adigun-electrical-design.json',UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(data){let c=0xffffffff;for(const value of data)c=table[(c^value)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function filename(name){if(name===ENCLOSURE_FILE||name===CONTACT_MODEL_FILE||name===PHYSICAL_TERMINAL_FILE||name===SCHEMATIC_LINK_FILE||name===MODEL_SOURCE_FILE||name===PLATE_FILE||name===ASSEMBLY_FILE||name===ID_FILE||name===REPORT_FILE||name===DESIGN_FILE||name===SCHEMATIC_FILE)return name;if(typeof name!=='string'||!/[.](mwa|mwt|mwc)$/i.test(name)||!/^[A-Za-z0-9][A-Za-z0-9_. -]{0,99}$/.test(name))throw Error('Unsupported native package filename');return name;}
function pack(files){
 if(!(files instanceof Map)||files.size<2||files.size>MAX_FILES)throw Error('Invalid native package file count');
 const entries=[];let total=0,localSize=0,centralSize=0;
 for(const[name,data]of files){filename(name);if(!(data instanceof Uint8Array))throw Error('Expected file bytes');total+=data.length;if(total>LIMIT)throw Error('Native package exceeds 16 MiB');const bytes=encoder.encode(name);entries.push({name,bytes,data,crc:crc32(data),offset:localSize});localSize+=30+bytes.length+data.length;centralSize+=46+bytes.length;}
 const output=new Uint8Array(localSize+centralSize+22),v=new DataView(output.buffer);let p=0;
 const u16=(o,x)=>v.setUint16(o,x,true),u32=(o,x)=>v.setUint32(o,x,true);
 for(const e of entries){u32(p,0x04034b50);u16(p+4,20);u16(p+6,0x800);u16(p+8,0);u16(p+12,0x21);u32(p+14,e.crc);u32(p+18,e.data.length);u32(p+22,e.data.length);u16(p+26,e.bytes.length);output.set(e.bytes,p+30);output.set(e.data,p+30+e.bytes.length);p+=30+e.bytes.length+e.data.length;}
 for(const e of entries){u32(p,0x02014b50);u16(p+4,20);u16(p+6,20);u16(p+8,0x800);u16(p+10,0);u16(p+14,0x21);u32(p+16,e.crc);u32(p+20,e.data.length);u32(p+24,e.data.length);u16(p+28,e.bytes.length);u32(p+42,e.offset);output.set(e.bytes,p+46);p+=46+e.bytes.length;}
 u32(p,0x06054b50);u16(p+8,entries.length);u16(p+10,entries.length);u32(p+12,centralSize);u32(p+16,localSize);return output;
}
function unpack(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<22||bytes.length>MAX_ZIP_BYTES)throw Error('Invalid package size');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=o=>v.getUint16(o,true),u32=o=>v.getUint32(o,true),end=bytes.length-22;
 if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+20))throw Error('Unsupported ZIP container');
 const count=u16(end+10),directory=u32(end+16),size=u32(end+12);
 if(count<2||count>MAX_FILES||u16(end+8)!==count||directory+size!==end)throw Error('Invalid ZIP directory');
 const files=new Map(),names=new Set();let p=directory,next=0,total=0;
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50)throw Error('Invalid ZIP entry');
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),length=u32(p+24),nameLength=u16(p+28),offset=u32(p+42);
  if(flags!==0x800||method!==0||u32(p+20)!==length||u16(p+30)||u16(p+32)||u16(p+34)||p+46+nameLength>end)throw Error('Only stored native ZIP entries are supported');
  const name=filename(decoder.decode(bytes.subarray(p+46,p+46+nameLength))),key=name.toLowerCase();
  if(names.has(key)||offset!==next||offset+30+nameLength+length>directory)throw Error('Duplicate or overlapping ZIP entry');
  if(u32(offset)!==0x04034b50||u16(offset+6)!==flags||u16(offset+8)!==method||u32(offset+14)!==crc||u32(offset+18)!==length||u32(offset+22)!==length||u16(offset+26)!==nameLength||u16(offset+28))throw Error('ZIP headers disagree');
  if(decoder.decode(bytes.subarray(offset+30,offset+30+nameLength))!==name)throw Error('ZIP filenames disagree');
  total+=length;if(total>LIMIT)throw Error('Native package exceeds 16 MiB');
  const data=bytes.slice(offset+30+nameLength,offset+30+nameLength+length);if(crc32(data)!==crc)throw Error('ZIP file checksum failed');
  files.set(name,data);names.add(key);next=offset+30+nameLength+length;p+=46+nameLength;
 }
 if(p!==end||next!==directory)throw Error('Unaccounted ZIP data');
 return files;
}
function validate(files){
 const objects=new Map();let nodes=0;
 function bound(value,depth=0){if(++nodes>200000||depth>64)throw Error('Native JSON exceeds parse budget');if(typeof value==='number'&&(!Number.isFinite(value)||Math.abs(value)>1e8))throw Error('Nonfinite native value');if(typeof value==='string'&&value.length>8192)throw Error('Native string exceeds limit');if(value&&typeof value==='object')for(const child of Object.values(value))bound(child,depth+1);}
 for(const[name,data]of files){
  filename(name);
  if(name===CONTACT_MODEL_FILE){if(data.length>1024*1024)throw Error('Contact models exceed1 MiB');const value=JSON.parse(decoder.decode(data));bound(value);objects.set(name,value);continue;}
  if(name===PHYSICAL_TERMINAL_FILE){if(data.length>2*1024*1024)throw Error('Physical terminals exceed 2 MiB');const value=JSON.parse(decoder.decode(data));bound(value);objects.set(name,value);continue;}
  if(name===SCHEMATIC_LINK_FILE){if(data.length>1024*1024)throw Error('Cabinet/schematic links exceed 1 MiB');const value=JSON.parse(decoder.decode(data));bound(value);objects.set(name,value);continue;}
  // Source archives have their own bounded, asynchronous authority/byte validator.
  // Do not increase ordinary native JSON's 8192-character string allowance.
  if(name===MODEL_SOURCE_FILE){if(data.length>2*1024*1024)throw Error('Model source companion exceeds 2 MiB');objects.set(name,JSON.parse(decoder.decode(data)));continue;}
  if(name===ENCLOSURE_FILE||name===PLATE_FILE||name===ASSEMBLY_FILE){if(data.length>2*1024*1024)throw Error('Assembly companion exceeds 2 MiB');const value=JSON.parse(decoder.decode(data));bound(value);objects.set(name,value);continue;}
  if(name===SCHEMATIC_FILE){
   if(data.length>2*1024*1024)throw Error('Schematic exceeds 2 MiB');
   const value=JSON.parse(decoder.decode(data));bound(value);objects.set(name,value);continue;
  }
  if(name===DESIGN_FILE){
   if(data.length>2*1024*1024)throw Error('Electrical design exceeds 2 MiB');
   const value=JSON.parse(decoder.decode(data));objects.set(name,value);continue;
  }
  if(name===REPORT_FILE){
   if(data.length>2*1024*1024)throw Error('Binding report exceeds 2 MiB');
   const review=typeof module!=='undefined'&&module.exports?require('./graph-review.js'):root.AdigunGraphReview;
   const value=review.parseReport(decoder.decode(data));bound(value);objects.set(name,value);continue;
  }
  const value=JSON.parse(decoder.decode(data));bound(value);if(!value||Array.isArray(value)||typeof value!=='object'||![0,1].includes(value.version))throw Error('Unsupported native file version');if(name.endsWith('.mwt')&&(!Array.isArray(value.surfaces)||value.surfaces.some(s=>!(s.width>0&&s.height>0))))throw Error('Invalid native panel dimensions');if(name.endsWith('.mwc')&&(![0,1].includes(value.type)||typeof value.width!=='number'||!(value.width>0)||(value.type===0&&(typeof value.height!=='number'||!(value.height>0)))))throw Error('Invalid native component dimensions');objects.set(name,value);
 }
 const assemblies=[...objects].filter(([name])=>name.endsWith('.mwa'));if(assemblies.length!==1)throw Error('Expected exactly one native assembly');
 const[name,assembly]=assemblies[0];filename(assembly.template);if(!assembly.template.endsWith('.mwt')||!objects.has(assembly.template))throw Error('Native panel template is missing');
 if(!Array.isArray(assembly.title_blocks)||assembly.title_blocks.length||!assembly.main_document||!Array.isArray(assembly.main_document.pages)||assembly.main_document.pages.length)throw Error('Attached drawings/title blocks are not supported by this panel-only package yet');
 if(!Array.isArray(assembly.surface_trees)||assembly.surface_trees.length>100)throw Error('Invalid native surface trees');
 for(const tree of assembly.surface_trees){
  if(!Array.isArray(tree.surfaces)||tree.surfaces.length>10000||!Array.isArray(tree.anchors_constraints))throw Error('Invalid native tree');
  // Projection/surface-coupled constraints need cross-tree cycle validation.
  if(tree.anchors_constraints.some(c=>!Number.isInteger(c.type)||c.type!==0))throw Error('Constrained-anchor archive import is not enabled yet');
  const template=objects.get(assembly.template).surfaces.find(row=>row.name===tree.name);
  const anchors=new Map([['TopMost',0],['BottomMost',0],['LeftMost',1],['RightMost',1]]);
  for(const a of template?.anchors||[])if(a&&typeof a.name==='string'&&[0,1].includes(a.type))anchors.set(a.name,a.type);
  if(tree.anchors!==undefined&&!Array.isArray(tree.anchors))throw Error('Invalid native anchors');
  for(const a of tree.anchors||[]){if(!a||typeof a.name!=='string'||!a.name.length||a.name.includes('\0')||![0,1].includes(a.type)||typeof a.val!=='number'||!Number.isInteger(a.opts)||anchors.has(a.name))throw Error('Invalid or duplicate native anchor');anchors.set(a.name,a.type);}
  for(let i=0;i<tree.surfaces.length;i++){
   const s=tree.surfaces[i];if(typeof s.id!=='string')throw Error('Invalid native part identity');filename(s.id+'.mwc');
   if(!(s.opts&8)&&!objects.has(s.id+'.mwc'))throw Error('Native component source is missing');
   if(s.type===1){
    const source=objects.get(s.id+'.mwc');
    if(!template||!source||source.type!==1||(s.opts&8)||!Array.isArray(s.anchors)||s.anchors.length!==3||s.anchors.some(a=>typeof a!=='string'||!anchors.has(a))||new Set(s.anchors).size!==3||anchors.get(s.anchors[0])===anchors.get(s.anchors[1])||anchors.get(s.anchors[1])!==anchors.get(s.anchors[2]))throw Error('Invalid native extensible anchors');
    if(!s.pos||!s.size||typeof s.pos.x!=='number'||typeof s.pos.y!=='number'||typeof s.size.w!=='number'||typeof s.size.h!=='number'||!(s.size.w>0&&s.size.h>0)||typeof s.rotation!=='number'||![0,1,2].includes(s.anchor_align)||typeof s.left_cut!=='number'||typeof s.right_cut!=='number')throw Error('Invalid native extensible geometry');
   }
   if(s.parent!==-1&&(!Number.isInteger(s.parent)||s.parent<0||s.parent>=i))throw Error('Native parents must precede their children');
   const seen=new Set([i]);let parent=s.parent;
   while(parent!==-1){if(!Number.isInteger(parent)||parent<0||parent>=tree.surfaces.length||seen.has(parent))throw Error('Cyclic or invalid native hierarchy');seen.add(parent);parent=tree.surfaces[parent].parent;}
  }
 }
 const identities=objects.get(ID_FILE)||null;
 const report=objects.get(REPORT_FILE)||null;
 const design=objects.get(DESIGN_FILE)||null;
 const schematic=objects.get(SCHEMATIC_FILE)||null;
 if(files.has(CONTACT_MODEL_FILE)&&!files.has(PHYSICAL_TERMINAL_FILE))throw Error('Contact models require authored physical terminals');
 if(files.has(PHYSICAL_TERMINAL_FILE)&&(!identities||!schematic||!files.has(SCHEMATIC_LINK_FILE)))throw Error('Physical terminals require sealed identities, schematic and explicit associations');
 if(files.has(SCHEMATIC_LINK_FILE)&&(!identities||!schematic))throw Error('Cabinet/schematic links require sealed identities and a schematic');
 if(files.has(SCHEMATIC_FILE)&&!identities)throw Error('Stored schematic requires native instance identities');
 if(files.has(MODEL_SOURCE_FILE)&&!identities)throw Error('Stored model sources require sealed native identities');
 if(files.has(DESIGN_FILE)&&!identities)throw Error('Stored electrical design requires native instance identities');
 if(report&&!identities)throw Error('Stored binding report requires native instance identities');
 if(identities)validateIdentities(identities,assembly,files);
 if((files.has(ENCLOSURE_FILE)||files.has(PLATE_FILE)||files.has(ASSEMBLY_FILE))&&!identities)throw Error('Geometry companions require sealed native identities');
 const storage=typeof module!=='undefined'&&module.exports?require('./assembly-storage.js'):root.AdigunAssemblyStorage;
 const plates=typeof module!=='undefined'&&module.exports?require('./plate-storage.js'):root.AdigunPlateStorage;
 const assemblySettings=files.has(ASSEMBLY_FILE)?storage.parse(files.get(ASSEMBLY_FILE),identities):null;
 const plateSettings=files.has(PLATE_FILE)?plates.parse(files.get(PLATE_FILE),assembly):null;
 const enclosureCodec=typeof module!=='undefined'&&module.exports?require('./enclosure-storage.js'):root.AdigunEnclosureStorage;
 const enclosureSettings=files.has(ENCLOSURE_FILE)?enclosureCodec?.parse(files.get(ENCLOSURE_FILE),assembly):null;
 if(files.has(ENCLOSURE_FILE)&&!enclosureSettings)throw Error('Authored enclosure support unavailable');
 if(enclosureSettings){const nativeIds=new Set(identities.instances.map(r=>r.uuid));if(enclosureSettings.enclosures.some(r=>nativeIds.has(r.enclosure_uuid)||nativeIds.has(r.door_uuid)))throw Error('Authored enclosure/native identity collision');}
 const modelSourceRequired=[...objects].some(([name,value])=>name.endsWith('.mwc')&&(value.adigun_detailed_source?.license==='GPL-3.0-or-later'||value.adigun_detailed_source?.corresponding_source_bundle?.requires_project_export_companion===true));
 return {assembly:name,files,identities,report,design,schematic,schematicLinks:null,physicalTerminals:null,contactModels:null,assemblySettings,plateSettings,enclosureSettings,modelSourceRequired,modelSources:null};
}
function exactKeys(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join('|')!==keys.sort().join('|'))throw Error('Invalid instance identity fields');}
function validateIdentities(metadata,assembly,files){
 if(files.get(ID_FILE).length>2*1024*1024)throw Error('Instance identity metadata exceeds 2 MiB');
 exactKeys(metadata,['version','kind','instances','native_files_sha256']);
 if(metadata.version!==1||metadata.kind!=='adigun-native-identities'||!Array.isArray(metadata.instances)||metadata.instances.length>10000)throw Error('Unsupported instance identity metadata');
 const hashes=metadata.native_files_sha256,native=[...files.keys()].filter(name=>name!==ID_FILE);
 if(!hashes||typeof hashes!=='object'||Array.isArray(hashes)||Object.keys(hashes).length!==native.length||native.some(name=>typeof hashes[name]!=='string'||!/^[0-9a-f]{64}$/.test(hashes[name])))throw Error('Identity metadata must hash every native file');
 const parts=new Map();assembly.surface_trees.forEach((tree,index)=>tree.surfaces.forEach(surface=>{
  if(typeof surface.name!=='string'||!surface.name.length||surface.name.includes('\0'))throw Error('Native instance name is missing or unsupported');
  const key=JSON.stringify([index,surface.name]);if(parts.has(key))throw Error('Native instance names must be unique within a tree');parts.set(key,surface.id);
 }));
 const seen=new Set(),ids=new Set();
 for(const row of metadata.instances){
  exactKeys(row,['uuid','tree_index','surface_name','catalog_id']);
  if(typeof row.uuid!=='string'||!UUID.test(row.uuid)||!Number.isInteger(row.tree_index)||row.tree_index<0||typeof row.surface_name!=='string'||typeof row.catalog_id!=='string')throw Error('Invalid native instance identity');
  const key=JSON.stringify([row.tree_index,row.surface_name]);
  if(ids.has(row.uuid)||seen.has(key)||!parts.has(key)||parts.get(key)!==row.catalog_id)throw Error('Duplicate or mismatched native instance identity');
  ids.add(row.uuid);seen.add(key);
 }
 if(seen.size!==parts.size)throw Error('Identity metadata must cover every placed native instance');
}
async function digest(bytes){return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function verify(files,options={}){const result=validate(files);
 if(result.modelSourceRequired||files.has(MODEL_SOURCE_FILE)||options.modelSourceBank||root.AdigunModelSourceWorkspace){
  const sources=typeof module!=='undefined'&&module.exports?require('./model-sources.js'):root.AdigunModelSources;
  if(!sources)throw Error('Model source export support is not configured');
  const bank=options.modelSourceBank||await root.AdigunModelSourceWorkspace?.approvedModels()||new Map();
  const context=sources.contextForFiles(files,bank);
  if(context.required.size&&!files.has(MODEL_SOURCE_FILE))throw Error('Required model source companion is missing');
  if(files.has(MODEL_SOURCE_FILE))result.modelSources=await sources.validate(files.get(MODEL_SOURCE_FILE),context);
 }
 if(files.has(SCHEMATIC_FILE)){
  const compiler=typeof module!=='undefined'&&module.exports?require('./qet-schematic.js'):root.AdigunQETSchematic;
  const bank=options.schematicBank||await root.AdigunSchematicWorkspace?.verifiedBank();
  if(!compiler||!bank)throw Error('A verified product source bank is required to open this schematic');
  await compiler.verifyBank(bank);result.schematic=compiler.validate(result.schematic,bank);
 }
 if(files.has(SCHEMATIC_LINK_FILE)){
  const links=typeof module!=='undefined'&&module.exports?require('./native-schematic-links.js'):root.AdigunNativeSchematicLinks;
  if(!links)throw Error('Cabinet/schematic link support is not configured');
  result.schematicLinks=links.parse(files.get(SCHEMATIC_LINK_FILE),result.identities,result.schematic);
 }
 if(files.has(PHYSICAL_TERMINAL_FILE)){
  const physical=typeof module!=='undefined'&&module.exports?require('./physical-terminals.js'):root.AdigunPhysicalTerminals;
  const sourceBank=options.physicalSourceBank||await root.AdigunLiveAssemblyView?.verifiedBank();
  const schematicBank=options.schematicBank||await root.AdigunSchematicWorkspace?.verifiedBank();
  if(!physical||!sourceBank)throw Error('Verified physical terminal support required');
  result.physicalTerminals=await physical.verifyFiles(files.get(PHYSICAL_TERMINAL_FILE),{sourceBank,schematicBank,registry:result.identities,schematic:result.schematic,associations:result.schematicLinks},files);
 }
 if(files.has(CONTACT_MODEL_FILE)){
  const models=typeof module!=='undefined'&&module.exports?require('./source-contact-models.js'):root.AdigunSourceContactModels;
  const sourceBank=options.physicalSourceBank||await root.AdigunLiveAssemblyView?.verifiedBank();
  const schematicBank=options.schematicBank||await root.AdigunSchematicWorkspace?.verifiedBank();
  if(!models)throw Error('Ideal contact support unavailable');
  result.contactModels=await models.parse(files.get(CONTACT_MODEL_FILE),{sourceBank,schematicBank,registry:result.identities,schematic:result.schematic,associations:result.schematicLinks,physicalTerminals:result.physicalTerminals});
 }
 if(files.has(DESIGN_FILE)){
  const electrical=typeof module!=='undefined'&&module.exports?require('./electrical-design.js'):root.AdigunElectricalDesign;
  result.design=await electrical.parseDesign(decoder.decode(files.get(DESIGN_FILE)));
  if(result.report&&!electrical.reportMatches(result.report,result.design))throw Error('Stored report differs from the authored electrical design');
 }
 if(result.identities)await Promise.all([...files].filter(([name])=>name!==ID_FILE).map(async([name,bytes])=>{if(await digest(bytes)!==result.identities.native_files_sha256[name])throw Error('Instance identity source hash mismatch');}));return result;}
async function sealIdentities(files,registry,options={}){
 if(!registry||registry.version!==1||!Array.isArray(registry.instances))throw Error('Native instance registry unavailable');
 const output=new Map([...files].filter(([name])=>name!==ID_FILE));
 const hashes=Object.fromEntries(await Promise.all([...output].map(async([name,bytes])=>[name,await digest(bytes)])));
 output.set(ID_FILE,encoder.encode(JSON.stringify({version:1,kind:'adigun-native-identities',native_files_sha256:hashes,instances:registry.instances})));
 await verify(output,options);return output;
}
const api={pack,unpack,validate,verify,sealIdentities,crc32,MAX_ZIP_BYTES,ENCLOSURE_FILE,PLATE_FILE,ASSEMBLY_FILE,ID_FILE,REPORT_FILE,DESIGN_FILE,SCHEMATIC_FILE,SCHEMATIC_LINK_FILE,MODEL_SOURCE_FILE,PHYSICAL_TERMINAL_FILE,CONTACT_MODEL_FILE};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunNativePackage=api;
})(globalThis);
