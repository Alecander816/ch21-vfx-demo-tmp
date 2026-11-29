import * as C from './features/cues_ch22.js';

const status = document.getElementById('status');
const stills = document.getElementById('stills');

function setReduced(on) {
  document.documentElement.dataset.reducedMotion = on ? 'true' : 'false';
}
setReduced(false);
try { localStorage.setItem(C.ENABLED_KEY, 'true'); } catch (e) {}

function say(text, state) {
  status.textContent = text;
  if (state) status.dataset.state = state; else delete status.dataset.state;
}

async function playBanner() {
  for (const c of C.active()) C.hide(c);
  try {
    const r = await C.show('turn_banner', { text: 'Your turn', loop: true, anchor: C.playSurface() });
    say((r.mode === 'animated' ? 'Playing ' : 'Showing still of ') + 'turn_banner.', r.mode === 'still' && !stills.checked ? 'err' : 'ok');
    return r;
  } catch (e) {
    say('Could not show the banner: ' + (e && e.message || e), 'err');
  }
}

document.getElementById('btn-turn').addEventListener('click', () => playBanner());
stills.addEventListener('change', () => {
  setReduced(stills.checked);
  for (const c of C.active()) C.hide(c);
  say('Stills ' + (stills.checked ? 'on' : 'off') + '. Play the banner again.');
});
document.getElementById('btn-clear').addEventListener('click', () => {
  for (const c of C.active()) C.hide(c);
  say('Cleared. Play the banner.');
});

playBanner();
