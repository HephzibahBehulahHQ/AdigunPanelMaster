/* Actual native and source-terminal project associations, never fake pin maps. */
const assert = require('node:assert/strict'), fs = require('node:fs');
module.exports = async ({context, base, errors = []}) => {
  fs.mkdirSync('.work', {recursive: true});
  const open = async () => {
    const page = await context.newPage();page.setDefaultTimeout(20000);
    page.on('pageerror', e => errors.push(e.message));await page.setViewportSize({width: 1280, height: 800});
    await page.goto(base + '#studio', {waitUntil: 'domcontentloaded'});
    const frame = page.frameLocator('#cad');await require('./native_ready.cjs')(frame);
    const command = async id => {await frame.locator('#project-menu').click();await frame.locator('#' + id).click();};
    const snapshot = () => frame.locator('body').evaluate(() => ({
      geometry: JSON.parse(Module.ccall('pm_snapshot', 'string', [], [])),
      ids: JSON.parse(Module.ccall('pm_instance_ids', 'string', [], [])),
      schematic: AdigunSchematicWorkspace.snapshot(), associations: AdigunNativeSchematicLinkWorkspace.snapshot()
    }));
    return {page, frame, command, snapshot};
  };
  const initial = await open(), {page, frame, command, snapshot} = initial;
  let fresh;
  try {
    await frame.locator('#start-new').click();await frame.locator('#starter-metal').click();
    await frame.locator('#components').click();
    for (const x of [-80, 80]) {
      await frame.locator('#starter-relay').click();await frame.locator('#property-x').fill(String(x));
      await frame.locator('#property-y').fill('0');await frame.locator('#propertyApply').click();
    }
    await frame.locator('#starter-close').click();await frame.locator('#collapseProperties').click();
    const cabinet = await snapshot();assert.equal(cabinet.ids.instances.length, 2);
    await command('schematic-menu');await frame.locator('#qet-drawing').waitFor();
    for (let n = 0; n < 2; n++) {
      await frame.locator('#qet-palette').click();await frame.locator('#qet-search').fill('PSR-ESA2_B');
      await frame.locator('.qet-part').click();await frame.locator('#qet-stage').press('Enter');
      await frame.locator('#qet-prop-label').fill('K' + (n + 1));
      await frame.locator('#qet-prop-x').fill(n ? '100' : '-200');await frame.locator('#qet-prop-y').fill('0');
      await frame.locator('#qet-property-apply').click();
      assert.equal(await frame.locator('#qet-link-native').inputValue(), '', 'There is no automatic catalogue/name assignment');
      await frame.locator('#qet-link-native').selectOption(cabinet.ids.instances[n].uuid);
      await frame.locator('#qet-link-reason').fill('Owner project annotation · K' + (n + 1) + ' · Àpótí 😀');
      await frame.locator('#qet-link-apply').click();
      assert.equal((await snapshot()).associations.links.length, n + 1);
    }
    for (const theme of ['light', 'dark']) {
      await page.locator('#theme').click();await page.locator(`#themes [data-value="${theme}"]`).click();
      await page.waitForFunction(value => document.querySelector('#cad').contentDocument.querySelector('#qet-workspace').dataset.theme === value, theme);
      const styles = await frame.locator('body').evaluate(() => ['qet-prop-label', 'qet-link-native', 'qet-link-reason'].map(id => {
        const s = getComputedStyle(document.getElementById(id));return [s.backgroundColor, s.color, s.fontFamily, s.fontSize, s.borderTopColor];
      }));
      assert.deepEqual(styles[1], styles[0], 'The association selector uses the existing themed field style');
      assert.deepEqual(styles[2], styles[0], 'The project reference uses the existing themed field style');
    }
    const drawn = await snapshot();
    const bank = await frame.locator('body').evaluate(() => AdigunSchematicWorkspace.sourceBank());
    const source = bank.definitions.find(d => d.id === drawn.schematic.instances[0].definition_id);
    await frame.locator('#qet-wire').click();
    for (let n = 0; n < 2; n++) {
      await frame.locator(`circle[data-instance-id="${drawn.schematic.instances[n].id}"][data-terminal="${source.terminals[n].id}"]`).click();
    }
    assert.equal((await snapshot()).schematic.connections.length, 1, 'Real source terminals, not drawn surrogate endpoints');
    assert.deepEqual((await snapshot()).geometry, cabinet.geometry, 'Schematic gestures preserve actual native geometry');
    for (const locale of ['de', 'yo', 'pcm', 'en']) {
      await page.locator('#language').click();await page.locator(`#languages [data-value="${locale}"]`).click();
      await page.waitForFunction(lang => document.querySelector('#cad').contentDocument.querySelector('#qet-workspace').lang === lang, locale);
      assert((await frame.locator('#qet-cabinet-associations').innerText()).length > 20);
    }
    await frame.locator('#qet-back').click();
    await frame.locator('#properties').click();
    const selected = await frame.locator('body').evaluate(() => JSON.parse(Module.ccall('pm_edit_selection', 'string', [], [])));
    await frame.locator('#propertySchematicLinks').click();
    await frame.locator('#qet-properties-panel').waitFor({state: 'visible'});
    assert.equal(await frame.locator('#qet-link-native').inputValue(), selected.uuid, 'Native properties navigate to the associated source symbol');
    assert.deepEqual((await snapshot()).geometry, cabinet.geometry, 'Association navigation does not edit native geometry');
    await frame.locator('#qet-back').click();
    const before = await snapshot(), [download] = await Promise.all([page.waitForEvent('download'), command('save-project')]);
    const path = '.work/native-schematic-linked-project.zip';await download.saveAs(path);
    const P = require('../frontend/bridge/package.js');
    const checked = await P.verify(P.unpack(new Uint8Array(fs.readFileSync(path))), {schematicBank: bank});
    assert.deepEqual(checked.schematicLinks, before.associations);
    fresh = await open();const [chooser] = await Promise.all([fresh.page.waitForEvent('filechooser'), fresh.frame.locator('#start-open').click()]);
    await chooser.setFiles(path);await fresh.frame.locator('#action-status').filter({hasText: 'Native assembly reopened'}).waitFor();
    assert.deepEqual(await fresh.snapshot(), before, 'Fresh native reopen retains geometry, UUIDs, real source wires and explicit associations');
    const removed = before.ids.instances[0].uuid;
    assert.equal(await fresh.frame.locator('body').evaluate((_, id) => Module.ccall('pm_select_instance', 'number', ['string'], [id]), removed), 1);
    await fresh.frame.locator('#native-edit-tool-remove').click();
    const afterDelete = await fresh.snapshot();assert.equal(afterDelete.ids.instances.length, 1);
    let unexpectedDownloads = 0;fresh.page.on('download', () => unexpectedDownloads++);
    await fresh.command('save-project');await fresh.frame.locator('#action-status').filter({hasText: 'Missing or changed native/schematic identity'}).waitFor();
    assert.equal(unexpectedDownloads, 0, 'An orphan association cannot be silently exported');
    await fresh.command('schematic-menu');await fresh.frame.locator('#qet-more').click();await fresh.frame.locator('#qet-properties').click();
    const orphan = before.associations.links.find(row => row.native_uuid === removed);
    await fresh.frame.locator(`[data-unlink-symbol="${orphan.schematic_uuid}"]`).click();
    assert.equal((await fresh.snapshot()).associations.links.length, 1);
    await fresh.frame.locator('#qet-link-undo').click();assert.equal((await fresh.snapshot()).associations.links.length, 2);
    await fresh.frame.locator(`[data-unlink-symbol="${orphan.schematic_uuid}"]`).click();
    await fresh.frame.locator('#qet-back').click();
    const [repaired] = await Promise.all([fresh.page.waitForEvent('download'), fresh.command('save-project')]);
    await repaired.saveAs('.work/native-schematic-repaired-project.zip');
    const valid = await P.verify(P.unpack(new Uint8Array(fs.readFileSync('.work/native-schematic-repaired-project.zip'))), {schematicBank: bank});
    assert.equal(valid.schematicLinks.links.length, 1);
    assert.equal(await fresh.page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1), true);
    fs.writeFileSync('.work/native-schematic-associations-report.json', JSON.stringify({passed: true, explicit_associations: 2, actual_source_wire: true,
      fresh_native_reopen: true, orphan_export_blocked: true, explicit_remove_undo_repair: true, fixed_studio: true,
      scope: 'Project identity associations only; no physical terminal positions or electrical simulation claim'}, null, 2));
    console.log('PASS actual native/source association editing, real source wiring, sealed fresh reopen, orphan export guard and explicit removal/undo/repair');
  } catch (error) {
    const failed = fresh || initial;
    try {fs.writeFileSync('.work/native-schematic-associations-failure.json', JSON.stringify(await failed.snapshot(), null, 2));await failed.page.screenshot({path: '.work/native-schematic-associations-failure.png'});} catch {}
    throw error;
  } finally {await fresh?.page.close();await page.close();}
};
