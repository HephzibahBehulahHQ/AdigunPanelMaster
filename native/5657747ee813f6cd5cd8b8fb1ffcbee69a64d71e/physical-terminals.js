/* Project-authored mesh locations; never manufacturer pinout assertions. */
(function (root) {
  'use strict';
  const Links = typeof module !== 'undefined' && module.exports ? require('./native-schematic-links.js') : root.AdigunNativeSchematicLinks;
  const FILE = 'adigun-physical-terminals.json', KIND = 'adigun-authored-physical-terminals';
  const CLASSIFICATION = 'project-authored-unverified-pinout', MAX_BYTES = 2 * 1024 * 1024;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, HEX = /^[0-9a-f]{64}$/;
  const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8', {fatal: true});
  function exact(value, fields) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join('|') !== [...fields].sort().join('|')) throw Error('Invalid authored-terminal fields');
  }
  function text(value, max = 8192) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0')) throw Error('Invalid authored-terminal text');
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {const next = value.charCodeAt(++i);if (!(next >= 0xdc00 && next <= 0xdfff)) throw Error('Invalid terminal Unicode');}
      else if (code >= 0xdc00 && code <= 0xdfff) throw Error('Invalid terminal Unicode');
    }
    return value;
  }
  function uuid(value) {if (typeof value !== 'string' || !UUID.test(value)) throw Error('Invalid terminal UUID');return value;}
  function list(value, limit) {if (!Array.isArray(value) || value.length > limit) throw Error('Authored-terminal count exceeds bounds');return value;}
  function context(ctx) {
    if (!(ctx?.sourceBank instanceof Map) || !ctx.registry || !ctx.schematic) throw Error('Verified terminal contexts required');
    const associations = Links.validate(ctx.associations, ctx.registry, ctx.schematic);
    const natives = new Map(ctx.registry.instances.map(r => [r.uuid, r.catalog_id]));
    const symbols = new Map(ctx.schematic.instances.map(r => [r.id, r]));
    const defs = new Map(list(ctx.schematicBank?.definitions, 8192).map(d => [d.id, d]));
    return {associations, natives, symbols, defs};
  }
  function validate(value, ctx) {
    exact(value, ['kind', 'version', 'units', 'classification', 'terminals']);
    if (value.kind !== KIND || value.version !== 1 || value.units !== 'mm' || value.classification !== CLASSIFICATION) throw Error('Unsupported authored-terminal document');
    const {associations, natives, symbols, defs} = context(ctx), ids = new Set(), bound = new Set();
    const terminals = list(value.terminals, 4096).map(row => {
      exact(row, ['id', 'native_uuid', 'catalog_id', 'source_sha256', 'mesh_sha256', 'triangle_index', 'barycentric', 'bindings', 'label', 'citation']);
      const id = uuid(row.id), native_uuid = uuid(row.native_uuid), catalog_id = text(row.catalog_id);
      const source = ctx.sourceBank.get(catalog_id);
      if (ids.has(id) || natives.get(native_uuid) !== catalog_id || !source || !HEX.test(row.source_sha256) || !HEX.test(row.mesh_sha256) ||
          source.part.provenance.source_sha256 !== row.source_sha256 || source.part.mesh_sha256 !== row.mesh_sha256) throw Error('Stale terminal source identity');
      ids.add(id);
      if (!Number.isSafeInteger(row.triangle_index) || row.triangle_index < 0 || row.triangle_index >= source.mesh.triangles.length) throw Error('Terminal is not on a source triangle');
      if (!Array.isArray(row.barycentric) || row.barycentric.length !== 3 || row.barycentric.some(n => !Number.isFinite(n) || n < 0 || n > 1) ||
          Math.abs(row.barycentric.reduce((a, b) => a + b, 0) - 1) > 1e-9) throw Error('Invalid source-surface barycentric location');
      const bindings = list(row.bindings, 32).map(binding => {
        exact(binding, ['schematic_uuid', 'definition_id', 'terminal_id']);
        const schematic_uuid = uuid(binding.schematic_uuid), definition_id = text(binding.definition_id), terminal_id = text(binding.terminal_id, 128);
        const symbol = symbols.get(schematic_uuid), definition = defs.get(definition_id);
        if (!symbol || symbol.definition_id !== definition_id || !definition?.terminals.some(p => p.id === terminal_id) ||
            !associations.links.some(link => link.native_uuid === native_uuid && link.catalog_id === catalog_id && link.schematic_uuid === schematic_uuid && link.definition_id === definition_id)) throw Error('Terminal binding is not a declared associated source port');
        const key = schematic_uuid + '\0' + terminal_id;
        if (bound.has(key)) throw Error('Source port already has an authored physical terminal');
        bound.add(key);return {schematic_uuid, definition_id, terminal_id};
      });
      if (!bindings.length) throw Error('An authored terminal needs a declared source binding');
      exact(row.citation, ['document', 'clause', 'locator']);
      return {id, native_uuid, catalog_id, source_sha256: row.source_sha256, mesh_sha256: row.mesh_sha256, triangle_index: row.triangle_index,
        barycentric: [...row.barycentric], bindings, label: text(row.label, 128),
        citation: Object.fromEntries(['document', 'clause', 'locator'].map(k => [k, text(row.citation[k])]))};
    });
    const result = {kind: KIND, version: 1, units: 'mm', classification: CLASSIFICATION, terminals};
    if (encoder.encode(JSON.stringify(result)).length > MAX_BYTES) throw Error('Authored terminals exceed 2 MiB');
    return result;
  }
  function bytes(value, ctx) {return encoder.encode(JSON.stringify(validate(value, ctx)));}
  function parse(input, ctx) {
    if (!(input instanceof Uint8Array) || input.length > MAX_BYTES) throw Error('Invalid authored-terminal bytes');
    return validate(JSON.parse(decoder.decode(input)), ctx);
  }
  async function verifyFiles(input, ctx, files) {
    const value = input instanceof Uint8Array ? parse(input, ctx) : validate(input, ctx);
    if (!(files instanceof Map)) throw Error('Native source files required');
    for (const id of new Set(value.terminals.map(t => t.catalog_id))) {
      const part = ctx.sourceBank.get(id).part, file = files.get(part.native_file);
      if (!(file instanceof Uint8Array) || !HEX.test(part.native_sha256)) throw Error('Authored terminal native source missing');
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', file))].map(n => n.toString(16).padStart(2, '0')).join('');
      if (sha !== part.native_sha256) throw Error('Authored terminal native definition changed');
    }
    return value;
  }
  function interpolate(vertices, weights) {
    const sum = weights.reduce((n, v) => n + v, 0);
    return [0, 1, 2].map(axis => vertices.reduce((n, point, i) => n + point[axis] * weights[i] / sum, 0));
  }
  function sourcePoint(record, sourceBank) {
    const source = sourceBank.get(record.catalog_id);
    if (!source || source.part.provenance.source_sha256 !== record.source_sha256 || source.part.mesh_sha256 !== record.mesh_sha256) throw Error('Terminal source changed');
    const triangle = source.mesh.triangles[record.triangle_index];
    if (!triangle) throw Error('Terminal source triangle missing');
    return interpolate(triangle.map(i => source.mesh.vertices[i]), record.barycentric);
  }
  function worldPoint(record, assembly) {
    const instance = assembly.instances.find(r => r.instance_uuid === record.native_uuid);
    if (!instance) return null;
    if (instance.catalog_id !== record.catalog_id || instance.source_sha256 !== record.source_sha256 || instance.mesh_sha256 !== record.mesh_sha256 || record.triangle_index >= instance.triangle_count) throw Error('Terminal assembly source changed');
    const triangle = assembly.triangles[instance.first_triangle + record.triangle_index];
    if (!triangle) throw Error('Terminal assembly triangle missing');
    return interpolate(triangle.map(i => assembly.vertices[i]), record.barycentric);
  }
  function empty() {return {kind: KIND, version: 1, units: 'mm', classification: CLASSIFICATION, terminals: []};}
  const api = {FILE, KIND, CLASSIFICATION, MAX_BYTES, empty, validate, bytes, parse, verifyFiles, sourcePoint, worldPoint};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AdigunPhysicalTerminals = api;
})(globalThis);
