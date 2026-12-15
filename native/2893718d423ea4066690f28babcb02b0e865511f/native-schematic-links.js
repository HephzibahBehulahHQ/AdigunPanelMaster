/* Explicit authored cabinet/schematic identity associations. No pin inference. */
(function (root) {
  'use strict';
  const FILE = 'adigun-native-schematic-links.json';
  const KIND = 'adigun-native-schematic-links';
  const MAX_BYTES = 1024 * 1024;
  const MAX_LINKS = 10000;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const DEFINITION = /^QET_[0-9a-f]{64}$/;
  const encoder = new TextEncoder();

  function exact(value, fields) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).sort().join('|') !== [...fields].sort().join('|')) {
      throw Error('Invalid cabinet/schematic link fields');
    }
  }
  function text(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 8192) {
      throw Error('Invalid link text');
    }
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = value.charCodeAt(++i);
        if (!(next >= 0xdc00 && next <= 0xdfff)) throw Error('Invalid link Unicode');
      } else if (code >= 0xdc00 && code <= 0xdfff) throw Error('Invalid link Unicode');
    }
    return value;
  }
  function uuid(value) {
    if (typeof value !== 'string' || !UUID.test(value)) throw Error('Invalid link UUID');
    return value;
  }
  function boundedArray(value) {
    if (!Array.isArray(value) || value.length > MAX_LINKS) throw Error('Link count exceeds bounds');
    return value;
  }
  function contexts(registry, schematic) {
    if (registry?.version !== 1 || schematic?.kind !== 'adigun-schematic-document' ||
        schematic?.version !== 1) throw Error('Validated native and schematic contexts required');
    const native = new Map(), symbols = new Map();
    for (const row of boundedArray(registry.instances)) {
      uuid(row.uuid); text(row.catalog_id);
      if (native.has(row.uuid)) throw Error('Duplicate native context UUID');
      native.set(row.uuid, row.catalog_id);
    }
    for (const row of boundedArray(schematic.instances)) {
      uuid(row.id);
      if (!DEFINITION.test(row.definition_id) || symbols.has(row.id)) {
        throw Error('Invalid or duplicate schematic context identity');
      }
      symbols.set(row.id, row.definition_id);
    }
    return {native, symbols};
  }
  function validate(value, registry, schematic) {
    exact(value, ['kind', 'version', 'links']);
    if (value.kind !== KIND || value.version !== 1) throw Error('Unsupported cabinet/schematic links');
    const {native, symbols} = contexts(registry, schematic), used = new Set();
    const links = boundedArray(value.links).map(row => {
      exact(row, ['native_uuid', 'catalog_id', 'schematic_uuid', 'definition_id', 'citation']);
      const native_uuid = uuid(row.native_uuid), schematic_uuid = uuid(row.schematic_uuid);
      const catalog_id = text(row.catalog_id), definition_id = text(row.definition_id);
      if (native.get(native_uuid) !== catalog_id || symbols.get(schematic_uuid) !== definition_id) {
        throw Error('Missing or changed native/schematic identity');
      }
      // One device may have a coil and multiple contact symbols. Each symbol
      // belongs to exactly one physical instance, never a catalogue-wide match.
      if (used.has(schematic_uuid)) throw Error('Schematic symbol is already assigned');
      used.add(schematic_uuid);
      exact(row.citation, ['document', 'clause', 'locator']);
      const citation = Object.fromEntries(['document', 'clause', 'locator'].map(k => [k, text(row.citation[k])]));
      return {native_uuid, catalog_id, schematic_uuid, definition_id, citation};
    }).sort((a, b) => a.schematic_uuid < b.schematic_uuid ? -1 : a.schematic_uuid > b.schematic_uuid ? 1 : 0);
    const result = {kind: KIND, version: 1, links};
    if (encoder.encode(JSON.stringify(result)).length > MAX_BYTES) throw Error('Links exceed 1 MiB');
    return result;
  }
  function bytes(value, registry, schematic) {
    return encoder.encode(JSON.stringify(validate(value, registry, schematic)));
  }
  function parse(input, registry, schematic) {
    if (!(input instanceof Uint8Array) || input.length > MAX_BYTES) throw Error('Invalid link bytes');
    return validate(JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(input)), registry, schematic);
  }
  const api = {FILE, KIND, MAX_BYTES, MAX_LINKS, validate, bytes, parse};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AdigunNativeSchematicLinks = api;
})(globalThis);
