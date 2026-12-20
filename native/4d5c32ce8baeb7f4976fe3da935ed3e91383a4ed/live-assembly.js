/* Source-backed whole-view triangle assembly; native C remains authoritative. */
(function(root){'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,HEX=/^[0-9a-f]{64}$/;
const clone=v=>JSON.parse(JSON.stringify(v));
function exact(v,keys){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join('|')!==keys.slice().sort().join('|'))throw Error('Invalid assembly fields');}
function number(n){if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>100000)throw Error('Invalid assembly coordinate');return n;}
async function sha(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function utf8(text){return new TextEncoder().encode(text);}
async function sourceBank(manifest,readText,approvedModels=new Map(),approvedMeshHashes=new Map()){
 if(manifest.format!=='adigun-detailed-catalogue-v1'||manifest.units!=='mm'||!Array.isArray(manifest.parts)||manifest.parts.length>128)throw Error('Invalid assembly source bank');
 const bank=new Map();for(const part of manifest.parts){
  if(bank.has(part.native_catalog_id)||part.runtime_distribution!=='allowed'||!HEX.test(part.native_sha256)||!HEX.test(part.mesh_sha256)||!part.capabilities?.community_detailed_geometry||part.capabilities.manufacturer_exact_geometry!==false)throw Error('Unapproved assembly source');
  const base=['EZ9F16110','DIN-rail'].includes(part.source_id)&&part.provenance?.license==='CC-BY-3.0',approved=approvedModels instanceof Map?approvedModels.get(part.native_catalog_id):null;if(!base&&(!approved||part.provenance?.license!=='GPL-3.0-or-later'||approved.native_sha256!==part.native_sha256||approvedMeshHashes.get(part.native_catalog_id)!==part.mesh_sha256||approved.bundle_sha256!==part.provenance?.corresponding_source_bundle?.sha256))throw Error('Unapproved assembly source');
  for(const path of [part.native_file,part.mesh_file])if(typeof path!=='string'||!/^[A-Za-z0-9_.-]+$/.test(path))throw Error('Invalid assembly source path');
  const nativeText=await readText(part.native_file),meshText=await readText(part.mesh_file);
  if(utf8(nativeText).length>4*1024*1024||utf8(meshText).length>16*1024*1024||await sha(utf8(nativeText))!==part.native_sha256||await sha(utf8(meshText))!==part.mesh_sha256)throw Error('Assembly source hash mismatch');
  if(!base){const sources=typeof module!=='undefined'&&module.exports?require('./model-sources.js'):root.AdigunModelSources;if(!sources)throw Error('Model source contract unavailable');await sources.verifyContext({models:approvedModels,definitions:new Map([[part.native_catalog_id,utf8(nativeText)]]),required:new Set([part.native_catalog_id])});}
  const profile=JSON.parse(nativeText),mesh=JSON.parse(meshText);
  if(profile.id!==part.native_catalog_id||mesh.native_catalog_id!==part.native_catalog_id||profile.width!==part.native_width_mm||profile.height!==part.native_height_mm||mesh.provenance.source_sha256!==part.provenance.source_sha256||mesh.format!=='adigun-source-triangle-mesh-v1'||mesh.units!=='mm'||mesh.vertices.length>100000||mesh.triangles.length>200000)throw Error('Assembly source identity mismatch');
  for(const p of mesh.vertices){if(!Array.isArray(p)||p.length!==3)throw Error('Invalid assembly vertex');p.forEach(number);}
  for(const t of mesh.triangles)if(!Array.isArray(t)||t.length!==3||t.some(i=>!Number.isSafeInteger(i)||i<0||i>=mesh.vertices.length))throw Error('Invalid assembly triangle');
  bank.set(part.native_catalog_id,{part:clone(part),profile,mesh});
 }return bank;
}
// Compare the native float32 value, not JSON decimal spelling of that float.
function sameNativeFloat(value,expected){return typeof value==='number'&&Number.isFinite(value)&&Math.fround(value)===Math.fround(expected);}
function verifyDefinition(d,uuid,source){
 if(!d||d.kind!=='adigun-loaded-native-definition'||d.version!==1||d.uuid!==uuid||d.catalog_id!==source.profile.id||d.type!==0||(d.options&8)||!sameNativeFloat(d.width_mm,source.profile.width)||!sameNativeFloat(d.height_mm,source.profile.height)||d.original_width_mm!==d.width_mm||d.original_height_mm!==d.height_mm||d.origin_x_mm!==0||d.origin_y_mm!==0||d.cutout_points!==0||d.cutout_rect_x_mm!==0||d.cutout_rect_y_mm!==0||d.left_cut_mm!==0||d.right_cut_mm!==0)return false;
 const expected=source.profile.skin;if(!Array.isArray(d.points)||d.points.length!==expected.points.length||!Array.isArray(d.lods)||d.lods.length!==expected.LOD.length)return false;
 return expected.points.every((p,i)=>Array.isArray(d.points[i])&&d.points[i].length===2&&sameNativeFloat(d.points[i][0],p.x)&&sameNativeFloat(d.points[i][1],p.y))&&expected.LOD.every((lod,i)=>sameNativeFloat(d.lods[i].zoom,lod.zoom)&&d.lods[i].lines.length===lod.lines.length&&lod.lines.every((l,j)=>d.lods[i].lines[j][0]===l.A&&d.lods[i].lines[j][1]===l.B));
}
function parseSettings(value,inventory,bank){
 const s=typeof value==='string'?JSON.parse(value):clone(value);exact(s,['kind','version','units','datum','instances']);if(s.kind!=='adigun-native-assembly-settings'||s.version!==1||s.units!=='mm'||s.datum!=='source-back-bounds-unverified-mounting'||!Array.isArray(s.instances)||s.instances.length>10000)throw Error('Invalid assembly settings');
 const rows=new Map(inventory.instances.map(r=>[r.instance_uuid,r])),seen=new Set();for(const r of s.instances){exact(r,['instance_uuid','catalog_id','source_sha256','z_mm']);const native=rows.get(r.instance_uuid),source=bank.get(r.catalog_id);if(!UUID.test(r.instance_uuid)||seen.has(r.instance_uuid)||!native||native.catalog_id!==r.catalog_id||!source||r.source_sha256!==source.part.provenance.source_sha256)throw Error('Stale assembly settings');number(r.z_mm);seen.add(r.instance_uuid);}return s;
}
function emptySettings(){return{kind:'adigun-native-assembly-settings',version:1,units:'mm',datum:'source-back-bounds-unverified-mounting',instances:[]};}
function compile(inventory,definitions,bank,settings=emptySettings(),treeIndex){
 if(inventory.kind!=='adigun-native-layout-inventory'||inventory.version!==1||inventory.units!=='mm'||!Array.isArray(inventory.instances)||inventory.instances.length>10000||!Number.isSafeInteger(treeIndex)||treeIndex<0||treeIndex>=inventory.tree_count)throw Error('Invalid native assembly context');
 settings=parseSettings(settings,inventory,bank);const authored=new Map(settings.instances.map(r=>[r.instance_uuid,r])),vertices=[],triangles=[],instances=[],unavailable=[];const seen=new Set();
 for(const row of inventory.instances){if(!UUID.test(row.instance_uuid)||seen.has(row.instance_uuid))throw Error('Invalid native assembly identity');seen.add(row.instance_uuid);if(row.tree_index!==treeIndex)continue;
  const source=bank.get(row.catalog_id),d=definitions.get(row.instance_uuid);if(!source||!verifyDefinition(d,row.instance_uuid,source)){unavailable.push({instance_uuid:row.instance_uuid,catalog_id:row.catalog_id,reason:source?'loaded-definition-differs':'source-geometry-unavailable'});continue;}
  if(row.width_mm!==d.width_mm||row.height_mm!==d.height_mm)throw Error('Stale assembly definition');
  if(d.options&4)continue;const radians=number(row.rotation_deg)*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians),x=number(row.x_mm),y=number(row.y_mm),z=authored.get(row.instance_uuid)?.z_mm||0;
  if(vertices.length+source.mesh.vertices.length>100000||triangles.length+source.mesh.triangles.length>200000)throw Error('Assembly triangle budget exceeded');
  const start=vertices.length,first=triangles.length;
  // Native skin: BlenderToRaylib flips local Y, then rotates clockwise in
  // screen coordinates. Assembly uses X right/Y up: Rz(-native angle), Y=-native Y.
  for(const p of source.mesh.vertices)vertices.push([x+c*p[0]+s*p[1],-y-s*p[0]+c*p[1],z+p[2]]);
  for(const t of source.mesh.triangles)triangles.push(t.map(i=>i+start));
  instances.push({instance_uuid:row.instance_uuid,catalog_id:row.catalog_id,parent_uuid:row.parent_uuid,source_sha256:source.part.provenance.source_sha256,mesh_sha256:source.part.mesh_sha256,first_triangle:first,triangle_count:source.mesh.triangles.length,x_mm:x,y_mm:y,rotation_deg:row.rotation_deg,z_mm:z,z_authored:authored.has(row.instance_uuid)});
 }
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(const p of vertices)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],p[k]);bounds.max[k]=Math.max(bounds.max[k],p[k]);}
 return{kind:'adigun-live-native-assembly',version:1,units:'mm',tree_index:treeIndex,native_context_sha256:inventory.native_context_sha256,datum:settings.datum,base_surface_geometry:'unavailable-no-proven-solid',instances,unavailable,vertices,triangles,bounds_mm:vertices.length?bounds:null};
}
const api={sourceBank,verifyDefinition,parseSettings,emptySettings,compile};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunLiveAssembly=api;
})(globalThis);
