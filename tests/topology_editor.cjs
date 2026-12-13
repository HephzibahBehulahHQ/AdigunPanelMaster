const fs=require('node:fs'),assert=require('node:assert/strict');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
const {TopologyEditor,createDesign}=require('../frontend/bridge/topology-editor.js');
const {designDigest}=require('../frontend/bridge/contact-editor.js');
(async()=>{
 const {design,edit}=JSON.parse(fs.readFileSync(0,'utf8')),editor=await TopologyEditor.create(design),before=await designDigest(editor.design);
 const preview=await editor.preview(edit,before),candidate=structuredClone(preview.candidate);assert.deepEqual(editor.design,design);
 preview.candidate.graph.project='Caller mutation';await assert.rejects(editor.approve('0'.repeat(64)));assert.deepEqual(editor.design,design);
 const approved=await editor.approve(preview.proposal_sha256);assert.deepEqual(approved,candidate);await assert.rejects(editor.approve(preview.proposal_sha256));await assert.rejects(editor.undo(before));
 const undone=await editor.undo(await designDigest(approved));assert.equal(editor.canUndo,false);
 const mutable=editor.design;mutable.graph.project='External mutation';assert.notEqual(editor.design.graph.project,mutable.graph.project);
 await assert.rejects(editor.preview({operations:[{operation:'delete_everything'}],citation:edit.citation},await designDigest(editor.design)));
 await assert.rejects(editor.preview({operations:[],citation:edit.citation},await designDigest(editor.design)));
 process.stdout.write(JSON.stringify({created:await createDesign('Created from scratch'),preview:{...preview,candidate},approved,undone}));
})().catch(error=>{console.error(error);process.exitCode=1;});
