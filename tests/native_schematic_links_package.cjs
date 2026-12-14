/* Real product source bank and original native definition; transport only. */
const assert = require('node:assert/strict'), fs = require('node:fs');
const P = require('../frontend/bridge/package.js');
const C = require('../frontend/bridge/qet-schematic.js');
const L = require('../frontend/bridge/native-schematic-links.js');
const encode = value => new TextEncoder().encode(JSON.stringify(value));
(async () => {
  const bank = JSON.parse(fs.readFileSync('.work/qet-symbols/qet-symbol-bank.json'));
  const defs = await C.verifyBank(bank), definition = [...defs.values()].find(d => d.terminals.length > 1);
  const doc = C.fresh(), nativeId = crypto.randomUUID();
  for (const x of [0, 100]) doc.instances.push({id: crypto.randomUUID(), definition_id: definition.id, x, y: 0, rotation_deg: 0, label: 'K1'});
  doc.connections.push({id: crypto.randomUUID(), a: {instance_id: doc.instances[0].id, terminal_id: definition.terminals[0].id},
    b: {instance_id: doc.instances[1].id, terminal_id: definition.terminals[1].id}, waypoints: []});
  const registry = {version: 1, instances: [{uuid: nativeId, tree_index: 0, surface_name: 'K1', catalog_id: 'Relay'}]};
  const links = {kind: L.KIND, version: 1, links: doc.instances.map(i => ({native_uuid: nativeId, catalog_id: 'Relay',
    schematic_uuid: i.id, definition_id: i.definition_id, citation: {document: 'Project design', clause: 'K1', locator: 'Owner-authored association; no physical pin inference'}}))};
  const files = new Map([
    ['project.mwa', encode({version: 1, template: 'panel.mwt', title_blocks: [], main_document: {pages: []}, surface_trees: [
      {name: 'Panel', surfaces: [{id: 'Relay', name: 'K1', type: 0, opts: 0, parent: -1}], anchors_constraints: []}]})],
    ['panel.mwt', encode({version: 0, surfaces: [{name: 'Panel', width: 450, height: 550}]})],
    ['Relay.mwc', new Uint8Array(fs.readFileSync('vendor/panelmaster/components/dist/Relay.mwc'))],
    [P.SCHEMATIC_FILE, encode(doc)], [P.SCHEMATIC_LINK_FILE, L.bytes(links, registry, doc)]
  ]);
  const options = {schematicBank: bank};
  await assert.rejects(P.verify(files, options), /sealed identities/);
  const sealed = await P.sealIdentities(files, registry, options), result = await P.verify(P.unpack(P.pack(sealed)), options);
  assert.deepEqual(result.schematicLinks, L.validate(links, registry, doc));
  assert.deepEqual(result.schematic, doc);
  for (const [name, bytes] of files) assert.deepEqual(result.files.get(name), bytes);
  const corrupt = new Map(sealed);corrupt.set(P.SCHEMATIC_LINK_FILE, encode({...links, links: links.links.map(l => ({...l, citation: {...l.citation, clause: 'Changed'}}))}));
  await assert.rejects(P.verify(corrupt, options), /hash mismatch/);
  const absent = new Map(files);absent.delete(P.SCHEMATIC_FILE);
  await assert.rejects(P.sealIdentities(absent, registry, options), /schematic/);
  for (const mutate of [v => {v.links[0].catalog_id = 'Other';}, v => {v.links[0].schematic_uuid = crypto.randomUUID();},
      v => {v.links.push(structuredClone(v.links[0]));}, v => {v.links[0].definition_id = 'QET_' + '0'.repeat(64);}]) {
    const changed = structuredClone(links);mutate(changed);
    const invalid = new Map(files);invalid.set(P.SCHEMATIC_LINK_FILE, encode(changed));
    await assert.rejects(P.sealIdentities(invalid, registry, options));
  }
  const legacy = new Map(files);legacy.delete(P.SCHEMATIC_LINK_FILE);
  assert.equal((await P.verify(await P.sealIdentities(legacy, registry, options), options)).schematicLinks, null);
  console.log('PASS sealed native/schematic association and actual source-terminal wire roundtrip, context/hash/tamper rejection and legacy ZIP compatibility; no physical pin mapping claim');
})().catch(error => {console.error(error);process.exitCode = 1;});
