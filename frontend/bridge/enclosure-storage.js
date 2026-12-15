/* SPDX-License-Identifier: Apache-2.0
 * Bounded authored records, separate from native/source bytes. Decoding a record
 * does not approve geometry; compilation still requires a fresh native boundary.
 * Not connected to the Studio/project ZIP loader in this increment. */
(function(root){'use strict';
const E=typeof module!=='undefined'&&module.exports?require('./authored-enclosure.js'):root.AdigunAuthoredEnclosure;
const FILE='adigun-authored-enclosures.json',MAX_BYTES=2*1024*1024,encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true}),copy=v=>JSON.parse(JSON.stringify(v));
const empty=()=>({kind:'adigun-user-authored-native-enclosures',version:1,units:'mm',enclosures:[]});let current=empty();
function validate(value,assembly){
 const s=typeof value==='string'?JSON.parse(value):copy(value);
 if(!s||Object.keys(s).sort().join('|')!=='enclosures|kind|units|version'||s.kind!=='adigun-user-authored-native-enclosures'||s.version!==1||s.units!=='mm'||!Array.isArray(s.enclosures)||s.enclosures.length>64)throw Error('Invalid authored enclosure companion');
 const ids=new Set(),trees=new Set();
 for(const record of s.enclosures){E.validateRecord(record);if(trees.has(record.tree_index))throw Error('Duplicate authored enclosure tree');trees.add(record.tree_index);for(const id of [record.enclosure_uuid,record.door_uuid]){if(ids.has(id))throw Error('Duplicate authored enclosure identity');ids.add(id);}if(assembly&&assembly.surface_trees?.[record.tree_index]?.name!==record.tree_name)throw Error('Authored enclosure tree identity changed');}
 return s;
}
function validateAgainstNative(value,boundaries){
 if(!Array.isArray(boundaries))throw Error('Fresh inspected native footprints required');
 const s=validate(value),seen=new Set();for(const b of boundaries){E.footprint(b);if(seen.has(b.tree_index))throw Error('Duplicate fresh native footprint');seen.add(b.tree_index);}
 for(const r of s.enclosures){const b=boundaries.find(b=>b.tree_index===r.tree_index&&b.tree_name===r.tree_name);if(!b)throw Error('Missing fresh native enclosure footprint');E.validate(r,b);}
 return s;
}
function parse(bytes,assembly){if(!(bytes instanceof Uint8Array)||bytes.length>MAX_BYTES)throw Error('Invalid enclosure companion bytes');return validate(decoder.decode(bytes),assembly);}
function encode(value,assembly){const bytes=encoder.encode(JSON.stringify(validate(value,assembly)));if(bytes.length>MAX_BYTES)throw Error('Enclosure companion exceeds 2 MiB');return bytes;}
function get(){return copy(current);}
function restoreBytes(bytes,assembly){const next=bytes===null?empty():parse(bytes,assembly);current=next;return get();}
function set(value,boundaries){const next=validateAgainstNative(value,boundaries);encode(next);current=next;return get();}
function exportBytes(assembly){return current.enclosures.length?encode(current,assembly):null;}
const api={FILE,MAX_BYTES,empty,validate,validateAgainstNative,parse,encode,restoreBytes,set,get,exportBytes};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunEnclosureStorage=api;
})(globalThis);
