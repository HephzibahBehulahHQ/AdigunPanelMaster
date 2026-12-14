/* Real SVG bounds and frozen pre-change exports, not renderer self-comparison. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
module.exports = async page => {
  const legacy = fs.readFileSync(path.join(__dirname, 'fixtures/qet-renderer-v1-all-rotations.svg'), 'utf8');
  const result = await page.evaluate(async legacy => {
    const C = AdigunQETSchematic, bank = AdigunSchematicWorkspace.sourceBank();
    const parse = raw => new DOMParser().parseFromString(raw, 'image/svg+xml');
    const frozen = parse(legacy), meta = JSON.parse(frozen.querySelector('#adigun-schematic-document').textContent);
    if (meta.version !== 1) throw Error('Frozen pre-change renderer fixture required');
    const imported = await C.importSVG(legacy, bank);
    if (C.canonical(imported) !== C.canonical(meta.document)) throw Error('Legacy export changed on import');
    const rejects = async raw => {try {await C.importSVG(raw, bank);} catch {return;}throw Error('Tampered SVG was accepted');};
    const changed = parse(legacy);changed.querySelector('text').setAttribute('x', '999');
    await rejects(new XMLSerializer().serializeToString(changed));
    const versionFlip = parse(legacy), v = JSON.parse(versionFlip.querySelector('#adigun-schematic-document').textContent);
    v.version = 2;versionFlip.querySelector('#adigun-schematic-document').textContent = JSON.stringify(v);
    await rejects(new XMLSerializer().serializeToString(versionFlip));
    const d = bank.definitions.find(d => d.names.en === 'PSR-ESA2_B');
    const rotations = [];
    for (const rotation_deg of [0, 90, 180, 270]) {
      const doc = C.fresh();doc.instances.push({id: crypto.randomUUID(), definition_id: d.id, x: 0, y: 0, rotation_deg, label: 'K1'});
      const svg = C.draw(doc, bank);svg.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:500px;opacity:0;pointer-events:none';
      document.body.append(svg);
      try {
        const label = svg.querySelector('[data-user-label]');
        if (!label || label.textContent !== 'K1') throw Error('Full project label missing');
        const a = label.getBoundingClientRect();
        if (!(a.width > 0 && a.height > 0)) throw Error('Actual rendered label bounds required');
        for (const text of svg.querySelectorAll('text')) {
          if (text === label || !text.textContent.trim()) continue;
          const b = text.getBoundingClientRect();
          if (!(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)) {
            throw Error('Project label overlaps source text at rotation ' + rotation_deg + ': ' + text.textContent);
          }
        }
      } finally {svg.remove();}
      const current = await C.renderSVG(doc, bank), payload = JSON.parse(parse(current).querySelector('#adigun-schematic-document').textContent);
      if (payload.version !== 2) throw Error('Current SVG renderer edition must be explicit');
      if (C.canonical(await C.importSVG(current, bank)) !== C.canonical(doc)) throw Error('Current SVG roundtrip changed the drawing');
      const tampered = parse(current);tampered.querySelector('[data-user-label]').setAttribute('x', '999');
      await rejects(new XMLSerializer().serializeToString(tampered));
      rotations.push(rotation_deg);
    }
    const breaker = bank.definitions.find(d => d.id === 'QET_fd1df95aac18391bec89969294a0ec7d509e65d31b72559770e3ef065ef920a5');
    if (!breaker) throw Error('Pinned breaker definition missing');
    const project = C.fresh();project.instances.push({id: crypto.randomUUID(), definition_id: breaker.id, x: 0, y: 0, rotation_deg: 0, label: 'QF1'});
    const authored = C.draw(project, bank);
    if (authored.querySelector('[data-user-label]')?.textContent !== 'QF1' || authored.textContent.includes('-F1')) throw Error('A source default designator duplicates the project label');
    if (!breaker.primitives.some(p => p.type === 'dynamic_text' && p.info_name === 'label' && p.text === '-F1')) throw Error('Original source designator was changed');
    return {legacy_instances: imported.instances.length, rotations, strict_legacy_and_current_graphics: true};
  }, legacy);
  assert.equal(result.legacy_instances, 32);assert.deepEqual(result.rotations, [0, 90, 180, 270]);
  console.log('PASS frozen renderer1 SVG compatibility, renderer2 roundtrip, strict graphics rejection and actual project/source text separation at four rotations');
};
