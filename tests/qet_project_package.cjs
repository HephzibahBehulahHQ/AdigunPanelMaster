/* Native archive and actual source-terminal companion must reopen together. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../frontend/bridge/package.js'),C=require('../frontend/bridge/qet-schematic.js');
(async()=>{
const bank=JSON.parse(fs.readFileSync('.work/qet-symbols/qet-symbol-bank.json')),definitions=await C.verifyBank(bank),definition=[...definitions.values()].find(d=>d.terminals.length>1),doc=C.fresh(),encode=value=>new TextEncoder().encode(JSON.stringify(value));
for(const x of [0,200])doc.instances.push({id:crypto.randomUUID(),definition_id:definition.id,x,y:40,rotation_deg:90,label:'Àpótí'});
doc.connections.push({id:crypto.randomUUID(),a:{instance_id:doc.instances[0].id,terminal_id:definition.terminals[0].id},b:{instance_id:doc.instances[1].id,terminal_id:definition.terminals[1].id},waypoints:[{x:100,y:80}]});
const files=new Map([['project.mwa',encode({version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[{surfaces:[],anchors_constraints:[]}]})],['panel.mwt',encode({version:0,surfaces:[{name:'Panel',width:450,height:550}]})],[P.SCHEMATIC_FILE,encode(doc)]]),options={schematicBank:bank},registry={version:1,instances:[]};
await assert.rejects(P.verify(files,options),/identities/);
const sealed=await P.sealIdentities(files,registry,options),reopened=await P.verify(P.unpack(P.pack(sealed)),options);assert.deepEqual(reopened.schematic,doc);for(const[name,bytes]of files)assert.deepEqual(reopened.files.get(name),bytes);
await assert.rejects(P.verify(sealed),/source bank/);
const tampered=new Map(sealed);tampered.set(P.SCHEMATIC_FILE,encode({...doc,view_box:[0,0,500,500]}));await assert.rejects(P.verify(tampered,options),/hash mismatch/);
for(const mutate of [d=>d.instances[0].definition_id='invented',d=>d.connections[0].a.terminal_id='invented',d=>d.instances[0].x=null,d=>d.units='mm']){const invalid=structuredClone(doc);mutate(invalid);const bad=new Map(files);bad.set(P.SCHEMATIC_FILE,encode(invalid));await assert.rejects(P.sealIdentities(bad,registry,options));}
const excessive=C.fresh();for(let i=0;i<2000;i++)excessive.instances.push({...doc.instances[0],id:crypto.randomUUID(),x:i});assert.throws(()=>C.validate(excessive,bank),/budget/);
console.log('PASS native ZIP exact-byte schematic/terminal identity roundtrip; missing trust, tamper, invalid pins and render-budget rejection');
})().catch(error=>{console.error(error);process.exit(1)});
