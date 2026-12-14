/* Contract checks against the adopted, source-normalized bank, never synthetic parts. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../frontend/bridge/qet-schematic.js');
(async()=>{
 const bank=JSON.parse(fs.readFileSync(process.env.QET_SYMBOL_BANK||path.resolve('.work/qet-symbols/qet-symbol-bank.json'),'utf8'));
 const defs=await C.verifyBank(bank);assert.equal(defs.size,9);assert.equal([...defs.values()].reduce((n,d)=>n+d.terminals.length,0),93);
 assert.equal([...defs.values()].filter(d=>!d.terminals.length).length,2);
 assert.equal([...defs.values()].flatMap(d=>d.terminals).filter(p=>p.name).length,8,'Six WAGO ports and two breaker ports retain their actual source names');
 const d=[...defs.values()].find(d=>d.terminals.length),id1=crypto.randomUUID(),id2=crypto.randomUUID(),wire=crypto.randomUUID();
 const doc=C.fresh();doc.instances=[{id:id1,definition_id:d.id,x:10,y:20,rotation_deg:90,label:'Àpótí <&> 😀'},{id:id2,definition_id:d.id,x:200,y:80,rotation_deg:0,label:''}];doc.connections=[{id:wire,a:{instance_id:id1,terminal_id:d.terminals[0].id},b:{instance_id:id2,terminal_id:d.terminals[1].id},waypoints:[{x:100,y:40}]}];
 assert.deepEqual(C.validate(doc,bank),doc);const points=C.wires(doc,bank)[0].points,p=d.terminals[0];assert.deepEqual(points[0],{x:10-p.y,y:20+p.x});assert.deepEqual(points[1],{x:100,y:40});
 const history=new C.History(bank,doc);history.commit(next=>next.instances[0].x+=35);assert.equal(C.wires(history.value,bank)[0].points[0].x,points[0].x+35);history.undo();assert.deepEqual(history.snapshot(),doc);history.redo();assert.equal(history.value.instances[0].x,45);
 const original=history.snapshot();assert.throws(()=>history.commit(next=>next.connections[0].a.terminal_id='invented-L1'));assert.deepEqual(history.snapshot(),original,'Failed edits must retain current work');
 for(const mutate of [d=>d.version=true,d=>d.instances[0].x='10',d=>d.instances[0].label='bad\u0000',d=>d.instances[0].rotation_deg=45,d=>d.instances.push({...d.instances[0]}),d=>d.connections.push({...d.connections[0],id:crypto.randomUUID()}),d=>d.extra='unreviewed']){const invalid=JSON.parse(JSON.stringify(doc));mutate(invalid);assert.throws(()=>C.validate(invalid,bank));}
 const tampered=JSON.parse(JSON.stringify(bank));tampered.definitions[0].primitives[0].source_attributes.changed='yes';await assert.rejects(C.verifyBank(tampered),/identity/);
 const tamperedPort=JSON.parse(JSON.stringify(bank));tamperedPort.definitions.find(d=>d.terminals.length).terminals[0].x+=1;await assert.rejects(C.verifyBank(tamperedPort),/identity/);
 for(let i=0;i<40;i++)history.commit(d=>d.instances[0].y++);assert.equal(history.past.length,32);
 console.log('PASS real QET source identity, actual terminal transforms, strict drawing edits and bounded undo');
})().catch(e=>{console.error(e);process.exit(1)});
