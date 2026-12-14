/* Authored custom plates are separate from source-native bytes and component Z. */
(function(root){'use strict';
const P=typeof module!=='undefined'&&module.exports?require('./authored-plate.js'):root.AdigunAuthoredPlate,FILE='adigun-authored-plates.json',encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const empty=()=>({kind:'adigun-user-authored-native-plates',version:1,units:'mm',plates:[]});let current=empty();
function validate(value,assembly){const s=typeof value==='string'?JSON.parse(value):JSON.parse(JSON.stringify(value));if(!s||Object.keys(s).sort().join('|')!=='kind|plates|units|version'||s.kind!=='adigun-user-authored-native-plates'||s.version!==1||s.units!=='mm'||!Array.isArray(s.plates)||s.plates.length>100)throw Error('Invalid authored plate companion');const seen=new Set();for(const p of s.plates){P.validateSetting(p);if(seen.has(p.tree_index))throw Error('Duplicate authored native plate');seen.add(p.tree_index);if(assembly&&assembly.surface_trees?.[p.tree_index]?.name!==p.tree_name)throw Error('Authored plate tree identity changed');}return s;}
function parse(bytes,assembly){if(!(bytes instanceof Uint8Array)||bytes.length>2*1024*1024)throw Error('Invalid plate companion bytes');return validate(decoder.decode(bytes),assembly);}
function restoreBytes(bytes,assembly){current=bytes===null?empty():parse(bytes,assembly);return get();}
function set(value,assembly){current=validate(value,assembly);return get();}
function get(){return JSON.parse(JSON.stringify(current));}
function exportBytes(assembly){if(!current.plates.length)return null;const bytes=encoder.encode(JSON.stringify(validate(current,assembly)));if(bytes.length>2*1024*1024)throw Error('Plate companion exceeds 2 MiB');return bytes;}
const api={FILE,empty,validate,parse,restoreBytes,set,get,exportBytes};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunPlateStorage=api;
})(globalThis);
