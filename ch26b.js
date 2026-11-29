import { CLIPS } from './audio/ch26b/clips.js';

const KEY = 'ch26b-w2-assign';

function b64(obj) {
  const s = btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function shufflePair(files) {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  const swap = bytes[0] >= 128;
  return swap ? { A: files[1], B: files[0] } : { A: files[0], B: files[1] };
}

function loadAssign() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1 && parsed.assign) return parsed;
    }
  } catch (e) {}
  const assign = {};
  for (const c of CLIPS) assign[c.id] = shufflePair(c.files);
  const state = { v: 1, assign, picks: {} };
  sessionStorage.setItem(KEY, JSON.stringify(state));
  return state;
}

const state = loadAssign();
const root = document.getElementById('clips');
const resultEl = document.getElementById('result');

function renderResult() {
  const token = b64({ v: 1, assign: state.assign, picks: state.picks });
  const lines = ['CH26B-W2 v1', 'token: ' + token, 'picks:'];
  for (const c of CLIPS) lines.push('  ' + c.id + '=' + (state.picks[c.id] || '(none)'));
  const missing = CLIPS.filter((c) => !state.picks[c.id]).length;
  if (missing) lines.push('', '(' + missing + ' still unchosen)');
  resultEl.value = lines.join('\n');
}

function play(id, lab) {
  const prev = root.querySelector(`audio[data-playing]`);
  if (prev) { prev.pause(); prev.removeAttribute('data-playing'); }
  const audio = root.querySelector(`audio[data-clip="${id}"][data-lab="${lab}"]`);
  if (!audio) return;
  audio.currentTime = 0;
  audio.setAttribute('data-playing', '1');
  audio.play().catch(() => {});
}

for (const c of CLIPS) {
  const box = document.createElement('section');
  box.className = 'clip';
  box.innerHTML = `<h3>${c.title}</h3>
    <div class="ab-row">
      <button type="button" data-play="${c.id}" data-lab="A">Play A</button>
      <button type="button" data-play="${c.id}" data-lab="B">Play B</button>
      <span class="choice">
        <label><input type="radio" name="${c.id}" value="A"> A</label>
        <label><input type="radio" name="${c.id}" value="B"> B</label>
        <label><input type="radio" name="${c.id}" value="tie"> Tie</label>
        <label><input type="radio" name="${c.id}" value="neither"> Neither sounds like heavy metal dice</label>
      </span>
    </div>
    <audio data-clip="${c.id}" data-lab="A" preload="none" src="audio/ch26b/${state.assign[c.id].A}"></audio>
    <audio data-clip="${c.id}" data-lab="B" preload="none" src="audio/ch26b/${state.assign[c.id].B}"></audio>`;
  if (state.picks[c.id]) {
    const input = box.querySelector(`input[value="${state.picks[c.id]}"]`);
    if (input) input.checked = true;
  }
  root.append(box);
}

root.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-play]');
  if (b) play(b.dataset.play, b.dataset.lab);
});
root.addEventListener('change', (ev) => {
  const input = ev.target;
  if (input && input.name && input.type === 'radio') {
    state.picks[input.name] = input.value;
    sessionStorage.setItem(KEY, JSON.stringify(state));
    renderResult();
  }
});
document.getElementById('copy').addEventListener('click', async () => {
  const status = document.getElementById('copy-status');
  try {
    await navigator.clipboard.writeText(resultEl.value);
    status.textContent = 'Copied.';
  } catch (e) {
    resultEl.select();
    status.textContent = 'Select the text and copy it (clipboard was blocked).';
  }
});
renderResult();
