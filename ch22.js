import * as C from './features/cues_ch22.js';

const status = document.getElementById('status');
const stills = document.getElementById('stills');
const map = document.getElementById('map');
const tray = document.querySelector('[data-dice-tray]');

function setReduced(on) {
  document.documentElement.dataset.reducedMotion = on ? 'true' : 'false';
}
setReduced(false);
try { localStorage.setItem(C.ENABLED_KEY, 'true'); } catch (e) {}

function say(text, state) {
  status.textContent = text;
  if (state) status.dataset.state = state; else delete status.dataset.state;
}

async function play(cue, opts) {
  for (const c of C.active()) if (c !== cue) C.hide(c);
  try {
    const r = await C.show(cue, opts);
    say((r.mode === 'animated' ? 'Playing ' : 'Showing still of ') + cue + '.', r.mode === 'still' && !stills.checked ? 'err' : 'ok');
    return r;
  } catch (e) {
    say('Could not show ' + cue + ': ' + (e && e.message || e), 'err');
  }
}

document.getElementById('btn-turn').addEventListener('click', () => play('turn_banner', { text: 'Your turn', loop: true }));
document.getElementById('btn-drag').addEventListener('click', () => {
  try { localStorage.setItem(C.SEEN_KEY, JSON.stringify({})); } catch (e) {}
  play('drag_hint', { text: 'Drag your token to move', anchor: map, dismiss: () => C.hide('drag_hint'), loop: true });
});
document.getElementById('btn-dice').addEventListener('click', () => {
  play('dice_hint', { text: 'Roll your dice here', anchor: tray, dismiss: () => C.hide('dice_hint'), loop: true });
});
stills.addEventListener('change', () => {
  setReduced(stills.checked);
  for (const c of C.active()) C.hide(c);
  say('Stills ' + (stills.checked ? 'on' : 'off') + '. Play a cue again.');
});
document.getElementById('btn-clear').addEventListener('click', () => {
  for (const c of C.active()) C.hide(c);
  try { localStorage.setItem(C.SEEN_KEY, JSON.stringify({})); } catch (e) {}
  say('Cleared. Play a cue.');
});

play('turn_banner', { text: 'Your turn', loop: true });
