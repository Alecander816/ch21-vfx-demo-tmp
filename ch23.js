import { openEditor, preview, PREVIEW_KEY } from './features/sheet_grid_ch23.js';

try { localStorage.setItem(PREVIEW_KEY, 'true'); } catch (e) {}

const root = document.getElementById('sheet-root');
const savedEl = document.getElementById('saved');

globalThis.EncounterStudioSheetLayout = {
  keep(layout) {
    globalThis.__ch23Saved = layout;
    savedEl.textContent = JSON.stringify(layout, null, 2);
    return { ok: true };
  },
  layout() { return globalThis.__ch23Saved || null; },
};

const ctx = {
  id: 'review-sheet',
  root,
  redraw() {},
  readonly: false,
  view: { sheet171: { sheets: { 'review-sheet': { system: 'dnd5e_2014' } } } },
};

openEditor(() => ctx).then((ok) => {
  if (!ok) { savedEl.textContent = 'The editor did not open (preview=' + preview() + ').'; return; }
  const raw = root.querySelector('.bl1-body');
  if (raw) raw.hidden = true;
});
