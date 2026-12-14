/* Identity association contract only; no physical terminal/model claim. */
const assert = require('node:assert/strict');
const C = require('../frontend/bridge/native-schematic-links.js');
const clone = value => JSON.parse(JSON.stringify(value));
const nativeId = '12345678-1234-4123-8123-123456789abc';
const symbolId = '22345678-1234-4123-8123-123456789abc';
const secondSymbol = '32345678-1234-4123-8123-123456789abc';
const definition = 'QET_' + 'a'.repeat(64);
const registry = {version: 1, instances: [{uuid: nativeId, catalog_id: 'Relay'}]};
const schematic = {kind: 'adigun-schematic-document', version: 1, instances: [
  {id: symbolId, definition_id: definition}, {id: secondSymbol, definition_id: definition}
]};
const link = {native_uuid: nativeId, catalog_id: 'Relay', schematic_uuid: symbolId,
  definition_id: definition, citation: {document: 'Project design', clause: 'K1 coil', locator: 'Owner-authored association'}};
const source = {kind: C.KIND, version: 1, links: [link]};
const before = JSON.stringify({source, registry, schematic});
assert.deepEqual(C.parse(C.bytes(source, registry, schematic), registry, schematic), source);
assert.equal(JSON.stringify({source, registry, schematic}), before, 'Validation never changes caller contexts');
const multiple = clone(source); multiple.links.unshift({...clone(link), schematic_uuid: secondSymbol});
assert.equal(C.validate(multiple, registry, schematic).links.length, 2, 'Coil/contact symbols can share one physical instance');
assert.deepEqual(C.bytes(multiple, registry, schematic), C.bytes({...multiple, links: [...multiple.links].reverse()}, registry, schematic));
const moved = clone(registry); moved.instances[0].x_mm = 120; moved.instances[0].surface_name = 'Renamed';
assert.deepEqual(C.validate(source, moved, schematic), source, 'Movement/renaming never rematches identity');
const duplicatePart = clone(registry); duplicatePart.instances.push({...duplicatePart.instances[0], uuid: '42345678-1234-4123-8123-123456789abc'});
assert.equal(C.validate(source, duplicatePart, schematic).links[0].native_uuid, nativeId, 'Duplicating a catalogue part does not duplicate its association');
function rejects(edit, r = registry, s = schematic) {const value = clone(source);edit(value);assert.throws(() => C.validate(value, r, s));}
rejects(v => {v.links[0].native_uuid = '42345678-1234-4123-8123-123456789abc';});
rejects(v => {v.links[0].catalog_id = 'DifferentRelay';});
rejects(v => {v.links[0].definition_id = 'QET_' + 'b'.repeat(64);});
rejects(v => {v.links.push(clone(link));});
rejects(v => {v.links[0].physical_terminal = 'Invented';});
rejects(v => {v.links[0].citation.document = ' ';});
rejects(v => {v.links[0].citation.locator = '\ud800';});
rejects(v => {v.version = 2;});
rejects(() => {}, {version: 1, instances: []});
rejects(() => {}, registry, {...schematic, instances: []});
rejects(() => {}, {...registry, instances: [registry.instances[0], registry.instances[0]]});
rejects(() => {}, registry, {...schematic, instances: [schematic.instances[0], schematic.instances[0]]});
assert.throws(() => C.parse(new Uint8Array([0xff]), registry, schematic));
assert.throws(() => C.parse(new Uint8Array(C.MAX_BYTES + 1), registry, schematic));
const returned = C.validate(source, registry, schematic); returned.links[0].citation.document = 'Changed';
assert.equal(source.links[0].citation.document, 'Project design', 'Returned records are isolated');
console.log('PASS explicit stable native/schematic associations, multiple contact symbols, unchanged contexts, canonical persistence and orphan/tamper rejection; no pin or simulation claim');
