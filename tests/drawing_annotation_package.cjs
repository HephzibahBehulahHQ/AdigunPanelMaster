'use strict';
const assert=require('node:assert/strict'),P=require('../frontend/bridge/package.js'),M=require('../frontend/bridge/drawing-annotation-model.js'),enc=new TextEncoder();
(async()=>{
 const editor=new M.Editor();editor.add('rectangle',[[1,2],[31,22]],{tree_index:0,tree_name:'MountingPanel_0'});editor.add('text',[[4,7]],{tree_index:0,tree_name:'MountingPanel_0'},{text:'Yorùbá · user drawing'});
 const assembly={version:1,template:'panel.mwt',title_blocks:[],main_document:{pages:[]},surface_trees:[{name:'MountingPanel_0',surfaces:[],anchors_constraints:[]}]};
 const files=new Map([['project.mwa',enc.encode(JSON.stringify(assembly))],['panel.mwt',enc.encode(JSON.stringify({version:0,surfaces:[{name:'MountingPanel_0',width:500,height:600}]}))],[P.ANNOTATION_FILE,enc.encode(JSON.stringify(editor.snapshot()))]]);
 const native=files.get('project.mwa').slice(),sealed=await P.sealIdentities(files,{version:1,instances:[]}),reopened=P.unpack(P.pack(sealed)),verified=await P.verify(reopened);
 assert.deepEqual(verified.annotations,editor.snapshot());assert.deepEqual(reopened.get('project.mwa'),native);assert.deepEqual(reopened.get(P.ANNOTATION_FILE),files.get(P.ANNOTATION_FILE));
 const missingIdentity=new Map(files);assert.throws(()=>P.validate(missingIdentity),/identities/);
 const changed=new Map(reopened),wrong=editor.snapshot();wrong.annotations[0].tree_name='Another panel';changed.set(P.ANNOTATION_FILE,enc.encode(JSON.stringify(wrong)));await assert.rejects(()=>P.verify(changed));
 const tampered=new Map(reopened),edit=editor.snapshot();edit.annotations[0].points[0][0]=200;tampered.set(P.ANNOTATION_FILE,enc.encode(JSON.stringify(edit)));await assert.rejects(()=>P.verify(tampered),/hash/);
 const only=new Map(files);only.delete(P.ANNOTATION_FILE);const legacy=await P.verify(await P.sealIdentities(only,{version:1,instances:[]}));assert.equal(legacy.annotations,null);
 const large=new Map(files);large.set(P.ANNOTATION_FILE,new Uint8Array(2*1024*1024+1));assert.throws(()=>P.validate(large),/2 MiB/);
 console.log('PASS native drawing companion: sealed ZIP roundtrip, untouched original native bytes, UTF8, stale-tree/hash rejection and native-only clear data');
})().catch(error=>{console.error(error);process.exitCode=1;});
