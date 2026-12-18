/* Product-local adapter to the existing native C/WASM editor, never a second CAD model. */
function nativeModule(frame) {
  if (!frame || frame.id !== 'panelmaster-lesson-cad') throw new Error('An isolated native learning frame is required.');
  const module = frame.contentWindow?.Module;
  if (!module?.cadReady) throw new Error('The actual native editor is still loading.');
  return module;
}
export function nativeStudyState(frame) {
  const module = nativeModule(frame);
  const geometry = JSON.parse(module.ccall('pm_snapshot', 'string', [], []));
  const identities = JSON.parse(module.ccall('pm_instance_ids', 'string', [], []));
  if (geometry.kind !== 'panelmaster-native-geometry' || geometry.units !== 'mm') throw new Error('Unexpected native geometry contract.');
  const selected = JSON.parse(module.ccall('pm_edit_selection', 'string', [], []));
  return { geometry, identities, selected };
}
export function createNativePanelStudy(frame) {
  const module = nativeModule(frame);
  if (module.ccall('pm_has_work', 'number', [], [])) throw new Error('This study already contains work. Save it or explicitly restart the isolated study.');
  if (module.ccall('pm_new_native', 'number', ['number'], [0]) !== 1) throw new Error('The native metal cabinet could not be created.');
  if (module.ccall('pm_place_catalog', 'number', ['number'], [0]) !== 1) throw new Error('The native sample breaker could not be placed.');
  module.ccall('pm_fit_view', 'number', [], []);
  return nativeStudyState(frame);
}
export function moveRotateNativeStudy(frame, { move = false, rotate = false } = {}) {
  const module = nativeModule(frame), current = nativeStudyState(frame).selected;
  if (!current?.uuid) throw new Error('Select a real native placed component first.');
  const x = current.x_mm ?? current.x, y = current.y_mm ?? current.y;
  const angle = current.rotation_deg ?? current.rotation;
  if (![x, y, angle].every(Number.isFinite)) throw new Error('Native editable position/rotation is unavailable.');
  if (module.ccall('pm_edit_properties', 'number', ['string', 'string', 'number', 'number', 'number'], [current.uuid, current.name, x + (move ? 20 : 0), y + (move ? 15 : 0), angle + (rotate ? 90 : 0)]) !== 1) throw new Error('The native property operation was rejected.');
  return nativeStudyState(frame);
}
export function nativeStudyAction(frame, action) {
  nativeModule(frame);
  const selector = { properties: '#properties', save: '#save-project', reopen: '#open-project' }[action];
  if (!selector) throw new Error('Unsupported native learning action.');
  const control = frame.contentDocument.querySelector(selector);
  if (!control) throw new Error('Original native editor control is unavailable.');
  control.click();
}

// Source builds are flat; packaged releases use their verified immutable revision.
export function localNativeEntry(build) {
  const entry=build?.entrypoint||'index.html';
  if(build?.kind!=='panelmaster-webassembly'||!/^[a-f0-9]{40}$/.test(build?.source_commit)||(entry!=='index.html'&&entry!==build.source_commit+'/index.html')) throw new Error('Invalid local native build');
  return entry;
}
