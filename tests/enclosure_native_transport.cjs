/* Actual native save/reopen transport. Explicit owner-authored rectangle, not a
   manufacturer cabinet; API-seeded settings do not establish authoring UI/3D UI. */
const assert=require('node:assert/strict'),fs=require('node:fs'),P=require('../frontend/bridge/package.js');
module.exports=async({context,base,errors=[]})=>{
 const name='OwnerRectangularFootprint_0',width=400,height=500;
 const template={version:0,surfaces:[{name,width,height,anchors:[],skin:{points:[{x:-200,y:-250},{x:200,y:-250},{x:200,y:250},{x:-200,y:250}],LOD:[{zoom:0,lines:[{A:0,B:1},{A:1,B:2},{A:2,B:3},{A:3,B:0}]}]}}]};
 const assembly={version:1,title_blocks:[],main_document:{width:420,height:297,pages:[]},template:'OwnerFootprint.mwt',surface_trees:[{name,anchors:[],anchors_constraints:[],annotations:[],surfaces:[]}]};
 const bytes=v=>new TextEncoder().encode(JSON.stringify(v)),files=new Map([['project.mwa',bytes(assembly)],['OwnerFootprint.mwt',bytes(template)]]);
 const seed=P.pack(await P.sealIdentities(files,{version:1,instances:[]}));fs.writeFileSync('.work/owner-footprint.zip',seed);
 const open=async(path)=>{const page=await context.newPage();page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#studio');const frame=page.frameLocator('#cad');await frame.locator('#status').waitFor({state:'hidden',timeout:90000});await frame.locator('#open-file').setInputFiles(path);await frame.locator('#action-status').filter({hasText:'Native assembly reopened'}).waitFor();return{page,frame};};
 const {page,frame}=await open('.work/owner-footprint.zip');
 const authored=await frame.locator('body').evaluate(async()=>{
  const definition=JSON.parse(Module.ccall('pm_assembly_base_definition','string',['number'],[0])),boundary=await AdigunAuthoredPlate.inspect(definition);
  const record={kind:'adigun-authored-native-enclosure-settings',version:1,units:'mm',enclosure_uuid:crypto.randomUUID(),door_uuid:crypto.randomUUID(),tree_index:0,tree_name:definition.name,native_boundary_sha256:boundary.native_boundary_sha256,outer_loop_sha256:boundary.loops[0].loop_sha256,depth_mm:180,wall_mm:2,door_mm:1.5,door_angle_deg:65,hinge_side:'right',reference_contours:[],assumption_reference:'Owner-defined 400×500×180 mm study; no manufacturer or mounting approval'};
  const settings={kind:'adigun-user-authored-native-enclosures',version:1,units:'mm',enclosures:[record]};AdigunEnclosureStorage.set(settings,[boundary]);
  return{definition,settings:AdigunEnclosureStorage.get(),geometry:AdigunAuthoredEnclosure.compile(boundary,record)};
 });
 assert.equal(authored.definition.width_mm,width);assert.equal(authored.definition.height_mm,height);
 const [download]=await Promise.all([page.waitForEvent('download'),(async()=>{await frame.locator('#project-menu').click();await frame.locator('#save-project').click();})()]);await download.saveAs('.work/authored-enclosure-native.zip');
 const saved=await P.verify(P.unpack(fs.readFileSync('.work/authored-enclosure-native.zip')));assert.deepEqual(saved.enclosureSettings,authored.settings);assert.deepEqual(Buffer.from(saved.files.get('OwnerFootprint.mwt')),Buffer.from(bytes(template)),'Native template bytes retained exactly');
 const reopened=await open('.work/authored-enclosure-native.zip');const restored=await reopened.frame.locator('body').evaluate(async()=>{const definition=JSON.parse(Module.ccall('pm_assembly_base_definition','string',['number'],[0])),boundary=await AdigunAuthoredPlate.inspect(definition),settings=AdigunEnclosureStorage.get();return{definition,settings,geometry:AdigunAuthoredEnclosure.compile(boundary,settings.enclosures[0])};});assert.deepEqual(restored,authored,'Fresh native C load must preserve boundaries, UUIDs, settings and compiled geometry');
 fs.writeFileSync('.work/enclosure-native-transport-report.json',JSON.stringify({passed:true,scope:'API-authored rectangular native footprint, actual C load/save/fresh-tab reopen; metadata and pure compiled geometry only, no authoring UI/rendering/mounting approval',enclosure_uuid:authored.settings.enclosures[0].enclosure_uuid,door_uuid:authored.settings.enclosures[0].door_uuid,native_template_bytes_unchanged:true,native_boundaries_and_compiled_geometry_unchanged:true},null,2));await reopened.page.close();await page.close();
};
