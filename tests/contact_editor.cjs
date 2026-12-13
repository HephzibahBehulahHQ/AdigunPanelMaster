const fs=require('node:fs'),assert=require('node:assert/strict');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
const {ContactEditor,designDigest}=require('../frontend/bridge/contact-editor.js');
(async()=>{
 const {design,edit}=JSON.parse(fs.readFileSync(0,'utf8')),editor=await ContactEditor.create(design),before=await designDigest(editor.design);
 const preview=await editor.preview(edit,before);assert.deepEqual(editor.design,design);assert.equal(editor.canUndo,false);
 const candidate=structuredClone(preview.candidate);preview.candidate.graph.project='Caller mutation';
 await assert.rejects(editor.approve('0'.repeat(64)));const approved=await editor.approve(preview.proposal_sha256);assert.deepEqual(approved,candidate);
 await assert.rejects(editor.approve(preview.proposal_sha256));await assert.rejects(editor.undo(before));
 const restored=await editor.undo(await designDigest(approved));assert.deepEqual(restored.graph.wires,design.graph.wires);assert.equal(restored.graph.revision,3);assert.equal(editor.canUndo,false);
 const mutable=editor.design;mutable.graph.project='External mutation';assert.notEqual(editor.design.graph.project,mutable.graph.project);
 const cancelled=await editor.preview(edit,await designDigest(editor.design));await editor.cancel();await assert.rejects(editor.approve(cancelled.proposal_sha256));
 const expected=await designDigest(editor.design);
 // Serialization rejects a stale second operation after the first commit.
 const proposal=await editor.preview(edit,expected);
 const results=await Promise.allSettled([editor.approve(proposal.proposal_sha256),editor.undo(expected)]);
 assert.equal(results[0].status,'fulfilled');assert.equal(results[1].status,'rejected');
 process.stdout.write(JSON.stringify({before,preview:{...preview,candidate},approved,restored}));
})().catch(error=>{console.error(error);process.exitCode=1;});
