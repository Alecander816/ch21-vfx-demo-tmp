// CH21 look-review showcase: a short, square, on-screen map and one large effect at a time.
// play() is async and takes the compiled effect names (fireball_travel, fireball_burst, …).
import * as V from './features/vfx_ch21.js';

const SQUARES = 8;
const CENTER = [4, 4];
const SCALE = 2.6;

const BUTTONS = [
  { fx: 'fireball', file: 'fireball_travel' },
  { fx: 'fireball_burst', file: 'fireball_burst' },
  { fx: 'heal', file: 'heal_bloom' },
  { fx: 'crit', file: 'crit_sparkle' },
  { fx: 'aura', file: 'aura_pulse' },
  { fx: 'ward', file: 'ward_shield' },
];

const map = document.getElementById('map');
const viewport = document.getElementById('viewport');
const statusEl = document.getElementById('status');
const loopEl = document.getElementById('loop');
const themeEl = document.getElementById('theme');

let gen = 0;
let theme = 'dark';

map.dataset.squares = String(SQUARES);

function setStatus(text, state) {
  statusEl.textContent = text;
  if (state) statusEl.dataset.state = state;
  else delete statusEl.dataset.state;
}

function sizeMap() {
  const r = viewport.getBoundingClientRect();
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const w = Math.max(320, Math.floor(r.width));
  const h = Math.max(320, Math.floor(r.height));
  const side = Math.max(320, Math.floor(Math.min(w, h)));
  map.width = Math.floor(side * dpr);
  map.height = Math.floor(side * dpr);
  drawFloor();
}

function drawFloor() {
  const ctx = map.getContext('2d');
  const w = map.width, h = map.height;
  const dark = theme === 'dark';
  const s = w / SQUARES;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let y = 0; y < SQUARES; y++) {
    for (let x = 0; x < SQUARES; x++) {
      const odd = (x + y) % 2;
      ctx.fillStyle = dark
        ? (odd ? '#1a2030' : '#171d28')
        : (odd ? '#d7c4a4' : '#e2d3b6');
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  ctx.strokeStyle = dark ? 'rgba(255,255,255,.08)' : 'rgba(40,30,16,.18)';
  ctx.lineWidth = Math.max(1, s * 0.015);
  for (let i = 0; i <= SQUARES; i++) {
    ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke();
  }
  const tokens = [
    [2, 2, '#7aa2d6', 'R'],
    [6, 2, '#d67a8a', 'U'],
    [4, 4, '#e8b86d', 'V'],
    [2, 6, '#7ad6a6', 'K'],
    [6, 6, '#c89ad6', 'A'],
  ];
  for (const [tx, ty, color, letter] of tokens) {
    const cx = tx * s, cy = ty * s, r = s * 0.38;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.strokeStyle = dark ? '#0b0d12' : '#3a3328';
    ctx.stroke();
    ctx.fillStyle = dark ? '#0b0d12' : '#1c1914';
    ctx.font = `600 ${Math.floor(s * 0.32)}px system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, cx, cy + 1);
  }
}

function markPlaying(fx) {
  for (const b of document.querySelectorAll('[data-fx]')) b.classList.toggle('playing', b.dataset.fx === fx);
}

async function playKind(kind) {
  const my = ++gen;
  try { V.stopAll(); } catch (e) {}
  markPlaying(kind);
  const row = BUTTONS.find((b) => b.fx === kind) || BUTTONS[0];
  let handle;
  try {
    if (kind === 'fireball') {
      handle = await V.run({
        effect: 'fireball_travel',
        from: [1.2, 4],
        at: [6.6, 4],
        seconds: 0.55,
        then: { effect: 'fireball_burst', at: [6.6, 4], scale: SCALE },
      });
    } else {
      handle = await V.play(row.file, CENTER, { scale: SCALE });
    }
  } catch (e) {
    if (my !== gen) return;
    setStatus('Failed to play ' + kind + ': ' + (e && e.message || e), 'err');
    return;
  }
  if (my !== gen) return;
  const rep = V.report();
  if (!handle) {
    const why = rep.fallback || (!V.usable() ? 'effects unavailable (reduced motion or low-end skip)' : 'runtime returned nothing');
    setStatus('Nothing played: ' + why, 'err');
    return;
  }
  setStatus(
    'Playing ' + row.file + (loopEl.checked ? ' (loop on)' : '') +
    '. mode=' + (rep.mode || '?') + ' loaded=' + rep.loaded +
    (rep.fallback ? ' fallback=' + rep.fallback : ''),
    'ok'
  );
  if (!loopEl.checked) return;
  const start = Date.now();
  while (my === gen && loopEl.checked && Date.now() - start < 20000) {
    if (handle && handle.exists === false) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  if (my === gen && loopEl.checked) return playKind(kind);
}

async function waitReady() {
  const t0 = Date.now();
  while (Date.now() - t0 < 20000) {
    try {
      const cue = await V.play('aura_pulse', CENTER, { scale: 0.15 });
      if (cue) {
        try { V.stopAll(); } catch (e) {}
        return true;
      }
      const why = V.report().fallback;
      if (why === 'missing-webgl' || why === 'no-runtime' || why === 'reduced-motion' || why === 'low-end') {
        setStatus('Cannot start effects: ' + why, 'err');
        return false;
      }
    } catch (e) {
      setStatus('Cannot start effects: ' + (e && e.message || e), 'err');
      return false;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  setStatus('Timed out waiting for the effect runtime. fallback=' + (V.report().fallback || 'none'), 'err');
  return false;
}

for (const b of document.querySelectorAll('[data-fx]')) {
  b.addEventListener('click', () => { playKind(b.dataset.fx); });
}
document.getElementById('stop').addEventListener('click', () => {
  gen += 1;
  try { V.stopAll(); } catch (e) {}
  markPlaying(null);
  setStatus('Stopped.', '');
});
loopEl.addEventListener('change', () => {
  const playing = document.querySelector('[data-fx].playing');
  if (playing) playKind(playing.dataset.fx);
});
themeEl.addEventListener('change', () => {
  theme = themeEl.checked ? 'light' : 'dark';
  document.body.classList.toggle('theme-light', theme === 'light');
  document.body.classList.toggle('theme-dark', theme === 'dark');
  drawFloor();
});

new ResizeObserver(sizeMap).observe(viewport);
window.addEventListener('resize', sizeMap);
sizeMap();

waitReady().then((ok) => {
  if (!ok) return;
  playKind('fireball');
});
