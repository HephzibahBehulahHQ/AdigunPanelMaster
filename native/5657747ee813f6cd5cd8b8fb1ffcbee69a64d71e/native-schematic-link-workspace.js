/* Project identity associations inside the existing source-symbol inspector. */
(function (root) {
  'use strict';
  const C = root.AdigunNativeSchematicLinks;
  if (!C) return;
  const words = {
    en: {title: 'Cabinet component', choose: 'Choose a placed component', reason: 'Reason / project reference', apply: 'Associate this symbol', review: 'Review cabinet associations', remove: 'Remove association', undo: 'Undo association change', none: 'No cabinet associations.', scope: 'Project identity only. No physical pin mapping or device simulation. Associations are saved in the project ZIP.', saved: 'Association saved in this tab. Save the project ZIP to keep it.', failed: 'Association needs review. Current work is retained.', missing: 'Missing component or symbol'},
    de: {title: 'Schrankbauteil', choose: 'Platziertes Bauteil wählen', reason: 'Grund / Projektverweis', apply: 'Dieses Symbol zuordnen', review: 'Schrankzuordnungen prüfen', remove: 'Zuordnung entfernen', undo: 'Zuordnungsänderung rückgängig', none: 'Keine Schrankzuordnungen.', scope: 'Nur Projektidentität. Keine physischen Anschlussdaten oder Gerätesimulation. Zuordnungen werden im Projekt-ZIP gespeichert.', saved: 'Zuordnung in diesem Tab gespeichert. Zum Behalten das Projekt-ZIP speichern.', failed: 'Zuordnung prüfen. Aktuelle Arbeit bleibt erhalten.', missing: 'Bauteil oder Symbol fehlt'},
    yo: {title: 'Ẹ̀yà kábínẹ́ẹ̀tì', choose: 'Yan ẹ̀yà tí a ti fi sílẹ̀', reason: 'Ìdí / ìtọ́kasí iṣẹ́', apply: 'So àmì yìí mọ́ ẹ̀yà', review: 'Ṣàyẹ̀wò ìbáṣepọ̀ kábínẹ́ẹ̀tì', remove: 'Yọ ìbáṣepọ̀', undo: 'Dápadà ìyípadà ìbáṣepọ̀', none: 'Kò sí ìbáṣepọ̀ kábínẹ́ẹ̀tì.', scope: 'Ìdánimọ̀ iṣẹ́ nìkan. Kò sí àwòrán ẹnu ìsopọ̀ gidi tàbí ìṣirò ẹ̀rọ. ZIP iṣẹ́ ni ó pa ìbáṣepọ̀ mọ́.', saved: 'Ìbáṣepọ̀ wà nínú tábù yìí. Fi ZIP iṣẹ́ pamọ́ láti pa á mọ́.', failed: 'Ṣàyẹ̀wò ìbáṣepọ̀. Iṣẹ́ rẹ ṣì wà.', missing: 'Ẹ̀yà tàbí àmì kò sí mọ́'},
    pcm: {title: 'Cabinet component', choose: 'Choose component wey you don place', reason: 'Reason / project reference', apply: 'Join this symbol identity', review: 'Check cabinet associations', remove: 'Remove association', undo: 'Undo association change', none: 'No cabinet association yet.', scope: 'Na project identity only. No physical pin map or device simulation. Save project ZIP to keep associations.', saved: 'Association don save for this tab. Save project ZIP to keep am.', failed: 'Check di association. Your work still dey.', missing: 'Component or symbol no dey again'}
  };
  let records = [], past = [], drafts = new Map(), message = '';
  const clone = value => JSON.parse(JSON.stringify(value));
  const nativeLabels = {en: 'Schematic associations', de: 'Schaltplanzuordnungen', yo: 'Ìbáṣepọ̀ àwòrán iná', pcm: 'Schematic associations'};
  let nativeSelection = null;
  const value = () => ({kind: C.KIND, version: 1, links: clone(records)});
  const registry = () => {
    if (!root.Module?.cadReady) throw Error('Native context unavailable');
    return JSON.parse(Module.ccall('pm_instance_ids', 'string', [], []));
  };
  const schematic = () => root.AdigunSchematicWorkspace?.snapshot();
  const refresh = () => {root.AdigunSchematicWorkspace?.refreshProperties();updateNative(nativeSelection);};
  function node(tag, text, id) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (id) element.id = id;
    return element;
  }
  function remember() {past.push(clone(records));if (past.length > 100) past.shift();}
  const nativeButton = node('button', '', 'propertySchematicLinks');nativeButton.type = 'button';nativeButton.disabled = true;
  document.getElementById('propertyAdvanced')?.insertAdjacentElement('afterend', nativeButton);
  function updateNative(selected) {
    nativeSelection = selected ? clone(selected) : null;
    const locale = document.documentElement.lang;
    const count = selected ? records.filter(r => r.native_uuid === selected.uuid && r.catalog_id === selected.id).length : 0;
    nativeButton.textContent = (nativeLabels[locale] || nativeLabels.en) + ' · ' + count;
    nativeButton.disabled = !selected;
  }
  nativeButton.addEventListener('click', async () => {
    const selected = nativeSelection;
    if (!selected) return;
    try {
      const actual = registry().instances.find(r => r.uuid === selected.uuid && r.catalog_id === selected.id);
      if (!actual) throw Error('Native selection changed');
      const associated = records.find(r => r.native_uuid === actual.uuid && r.catalog_id === actual.catalog_id);
      await root.AdigunSchematicWorkspace.open();
      root.AdigunSchematicWorkspace.inspectInstance(associated?.schematic_uuid || null);
    } catch {document.getElementById('propertyFeedback').textContent = (words[document.documentElement.lang] || words.en).failed;}
  });
  function render(container, selected, locale) {
    const t = words[locale] || words.en;
    const section = node('section', undefined, 'qet-cabinet-associations');
    section.className = 'qet-cabinet-associations';
    section.append(node('h3', t.title), node('small', t.scope));
    let native, doc;
    try {native = registry();doc = schematic();} catch {section.append(node('p', t.failed));container.append(section);return;}
    if (selected) {
      const current = records.find(r => r.schematic_uuid === selected.id);
      const draft = drafts.get(selected.id) || {native_uuid: current?.native_uuid || '', reason: current?.citation.locator || ''};
      const form = node('form'), select = node('select', undefined, 'qet-link-native'), reason = node('textarea', undefined, 'qet-link-reason');
      select.required = true;
      const blank = node('option', t.choose);blank.value = '';select.append(blank);
      for (const part of native.instances) {
        const option = node('option', part.surface_name + ' · ' + part.catalog_id + ' · ' + part.uuid.slice(0, 8));
        option.value = part.uuid;select.append(option);
      }
      select.value = draft.native_uuid;reason.value = draft.reason;reason.required = true;reason.maxLength = 8192;reason.rows = 2;
      const partLabel = node('label', t.choose), reasonLabel = node('label', t.reason);
      partLabel.htmlFor = select.id;reasonLabel.htmlFor = reason.id;
      const keepDraft = () => drafts.set(selected.id, {native_uuid: select.value, reason: reason.value});
      select.addEventListener('change', keepDraft);reason.addEventListener('input', keepDraft);
      const apply = node('button', t.apply, 'qet-link-apply');apply.type = 'submit';
      apply.disabled = native.instances.length === 0;
      form.append(partLabel, select, reasonLabel, reason, apply);
      form.addEventListener('submit', event => {
        event.preventDefault();
        try {
          const actual = registry(), now = schematic(), part = actual.instances.find(p => p.uuid === select.value);
          const symbol = now?.instances.find(i => i.id === selected.id && i.definition_id === selected.definition_id);
          if (!part || !symbol || !reason.value.trim()) throw Error('Changed association context');
          const row = {native_uuid: part.uuid, catalog_id: part.catalog_id, schematic_uuid: symbol.id, definition_id: symbol.definition_id,
            citation: {document: 'Owner-authored project association', clause: 'Native/schematic UUID association', locator: reason.value}};
          const next = C.validate({...value(), links: [...records.filter(r => r.schematic_uuid !== symbol.id), row]}, actual, now);
          remember();records = next.links;message = t.saved;drafts.delete(symbol.id);
        } catch {message = t.failed;}
        refresh();
      });
      section.append(form);
    }
    const review = node('details', undefined, 'qet-link-review');
    review.append(node('summary', t.review + ' · ' + records.length));
    let stale = false;
    for (const record of records) {
      const part = native.instances.find(p => p.uuid === record.native_uuid && p.catalog_id === record.catalog_id);
      const symbol = doc?.instances.find(i => i.id === record.schematic_uuid && i.definition_id === record.definition_id);
      stale ||= !part || !symbol;
      const row = node('div');
      row.append(node('p', (!part || !symbol ? t.missing + ' · ' : '') + (part?.surface_name || record.native_uuid) + ' ↔ ' + (symbol?.label || record.schematic_uuid)));
      row.append(node('small', record.citation.locator));
      const remove = node('button', t.remove);remove.type = 'button';remove.dataset.unlinkSymbol = record.schematic_uuid;
      remove.addEventListener('click', () => {remember();records = records.filter(r => r.schematic_uuid !== record.schematic_uuid);message = '';refresh();});
      row.append(remove);review.append(row);
    }
    if (!records.length) review.append(node('p', t.none));
    review.open = stale;
    const undo = node('button', t.undo, 'qet-link-undo');undo.type = 'button';undo.disabled = !past.length;
    undo.addEventListener('click', () => {if (past.length) records = past.pop();message = '';refresh();});
    const feedback = node('p', stale ? t.failed : message, 'qet-link-status');feedback.setAttribute('role', 'status');
    section.append(review, undo, feedback);container.append(section);
  }
  function exportBytes(actual = registry()) {
    return records.length ? C.bytes(value(), actual, schematic()) : null;
  }
  function restore(input) {
    const checked = input ? C.validate(input, registry(), schematic()).links : [];
    records = checked;past = [];drafts.clear();message = '';refresh();
  }
  root.AdigunNativeSchematicLinkWorkspace = {render, exportBytes, restore, updateNative, snapshot: () => value()};
  updateNative(null);
})(globalThis);
