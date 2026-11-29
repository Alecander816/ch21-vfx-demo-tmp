// post-3.199-CH CH27: a card draw is as provable as a die roll, and flips in 3D.  studio/deck_proof_ch27.py is the host.
// The maths is the host's, byte for byte (WebCrypto SHA-256 and HMAC-SHA256, BX9's construction with a draw in place of
// dice): the seed hashes to the commitment this device saw before its nonce, the nonce is its own, the pool hashes to the
// digest it saw, and the shuffle seed, order digest and picks recompute.  Any changed field fails and is named.
// Three parts: verify (anywhere), the GM's provable-draw section (attached by the one hook in decks_gm3127.js) and the
// drawer's phone (player page: it lists draws waiting for its nonce, reveals, verifies and flips the card).
// The flip is a CSS 3D turn driven by the Web Animations API (compositor-only transform, so it holds the frame rate on
// a phone); under reduced motion (the OS setting or the app's) it is a short fade instead.
'use strict';
import {el} from '../review/stubs.js';
const playerToken = () => '';

export const VERSION = 'fc-ch27/1';
export const KINDS = Object.freeze(['deck', 'bag', 'chit']);
const HEX64 = /^[0-9a-f]{64}$/, NONCE = /^[A-Za-z0-9_-]{8,128}$/, ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_POOL = 250, MAX_COUNT = 10, MAX_ITEM = 120;
const enc = new TextEncoder(), MAC = 'HMAC';
const seen = new Map();   // draw id -> {commitment, pool_sha256} this device saw before it sent a nonce
const sent = new Map();   // draw id -> the nonce this device sent

const t=(m,p)=>globalThis.EncounterStudioI18n?globalThis.EncounterStudioI18n.t(m,p):String(m).replace(/\{(\w+)\}/g,(x,k)=>p&&k in p?String(p[k]):x);
const subtle = () => { const s = globalThis.crypto && globalThis.crypto.subtle; if (!s) throw Error(t('This browser cannot check draws (it has no WebCrypto).')); return s; };
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (h) => Uint8Array.from(h.match(/../g), (b) => parseInt(b, 16));
const cat = (a, b) => { const out = new Uint8Array(a.length + b.length); out.set(a); out.set(b, a.length); return out; };
const sha = async (bytes) => new Uint8Array(await subtle().digest('SHA-256', bytes));

export async function commitmentOf(seedHex) { return hex(await sha(cat(enc.encode(VERSION + '|commit|'), fromHex(seedHex)))); }
export async function poolDigest(pool) { return hex(await sha(enc.encode(pool.join('\n')))); }
async function hmac(keyBytes, message) {
  const key = await subtle().importKey('raw', keyBytes, {name: MAC, hash: 'SHA-256'}, false, ['sign']);
  return new Uint8Array(await subtle().sign(MAC, key, typeof message === 'string' ? enc.encode(message) : message));
}
const u32 = (d) => ((d[0] << 24) >>> 0) + (d[1] << 16) + (d[2] << 8) + d[3];

// 3.127's deck order (decks3127.order): Fisher-Yates over sha256(`${seed}:${n}`) 64-bit draws with rejection sampling.
export async function order(seed, ids) {
  const out = ids.slice(); let n = 0;
  const next = async () => { const d = await sha(enc.encode(`${seed}:${n++}`)); let r = 0n; for (let k = 0; k < 8; k++) r = (r << 8n) | BigInt(d[k]); return r; };
  const TOP = 1n << 64n;
  for (let i = out.length - 1; i > 0; i--) {
    const bound = BigInt(i + 1), limit = TOP - TOP % bound; let r;
    do { r = await next(); } while (r >= limit);
    const j = Number(r % bound); [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function checkPool(pool) {
  return Array.isArray(pool) && pool.length >= 1 && pool.length <= MAX_POOL &&
    pool.every((x) => typeof x === 'string' && x.length >= 1 && x.length <= MAX_ITEM && x === x.trim() && !/[\u0000-\u001f\u007f-\u009f]/.test(x));
}
export function checkDraw(kind, count, replace, size) {
  return KINDS.includes(kind) && Number.isInteger(count) && count >= 1 && count <= MAX_COUNT && typeof replace === 'boolean' &&
    !(kind === 'deck' && replace) && (replace || count <= size);
}

export async function derive(seedHex, id, commitment, nonce, kind, count, replace, pool) {
  const poolSha = await poolDigest(pool);
  const key = await hmac(fromHex(seedHex), [VERSION, 'draw', id, commitment, nonce, kind, count, replace ? 1 : 0, poolSha].join('|'));
  if (replace) {
    const picks = [], n = pool.length, limit = Math.floor(2 ** 32 / n) * n;
    for (let i = 0; i < count; i++) for (let c = 0; ; c++) { const x = u32(await hmac(key, ['pick', i, c].join('|'))); if (x < limit) { picks.push(pool[x % n]); break; } }
    return {pool_sha256: poolSha, shuffle_seed: null, order_sha256: null, picks};
  }
  const shuffleSeed = 'ch27-' + hex(await hmac(key, 'shuffle')).slice(0, 48);
  const result = await order(shuffleSeed, pool);
  return {pool_sha256: poolSha, shuffle_seed: shuffleSeed, order_sha256: await poolDigest(result), picks: result.slice(0, count)};
}

// {verified, problems: [field...]}.  The expectations default to what this device saw and sent.
export async function verify(proof, opts = {}) {
  const problems = [];
  if (!proof || typeof proof !== 'object') return {verified: false, problems: ['proof']};
  if (proof.v !== VERSION) problems.push('v');
  for (const [field, re] of [['seed', HEX64], ['commitment', HEX64], ['nonce', NONCE], ['id', ID]])
    if (typeof proof[field] !== 'string' || !re.test(proof[field])) return {verified: false, problems: [...problems, field]};
  if (!checkPool(proof.pool) || !checkDraw(proof.kind, proof.count, proof.replace, proof.pool.length)) return {verified: false, problems: [...problems, 'draw']};
  const saw = seen.get(proof.id) || {};
  const expectedCommitment = opts.expectedCommitment ?? saw.commitment, expectedNonce = opts.expectedNonce ?? sent.get(proof.id);
  const expectedPool = opts.expectedPoolSha256 ?? saw.pool_sha256;
  if (expectedCommitment != null && expectedCommitment !== proof.commitment) problems.push('commitment');
  else if ((await commitmentOf(proof.seed)) !== proof.commitment) problems.push('seed');
  if (expectedNonce != null && expectedNonce !== proof.nonce) problems.push('nonce');
  const want = await derive(proof.seed, proof.id, proof.commitment, proof.nonce, proof.kind, proof.count, proof.replace, proof.pool);
  if (expectedPool != null && expectedPool !== want.pool_sha256) problems.push('pool');
  for (const f of ['pool_sha256', 'shuffle_seed', 'order_sha256']) if ((proof[f] ?? null) !== want[f]) problems.push(f);
  if (JSON.stringify(proof.picks) !== JSON.stringify(want.picks)) problems.push('picks');
  return {verified: problems.length === 0, problems};
}

export function newNonce() {
  const b = new Uint8Array(18); globalThis.crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function remember(commit) {
  if (commit && ID.test(commit.id || '') && HEX64.test(commit.commitment || '') && HEX64.test(commit.pool_sha256 || '') && !seen.has(commit.id))
    seen.set(commit.id, {commitment: commit.commitment, pool_sha256: commit.pool_sha256});
  return seen.get(commit && commit.id);
}
export function noteNonce(id, nonce) { sent.set(id, nonce); }
export function forget() { seen.clear(); sent.clear(); }

// The drawer's side: record the commitment, send a fresh nonce, verify the proof that comes back.
export async function revealAndVerify(id, send) {
  remember(await send({action: 'commit', id}));
  const nonce = newNonce(); noteNonce(id, nonce);
  const proof = await send({action: 'reveal', id, nonce});
  return {proof, ...(await verify(proof))};
}

// -- the flip ----------------------------------------------------------------------------------------------------------
export function reducedMotion() {
  try { return globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reducedMotion === 'true'; }
  catch { return false; }
}
// A card element: back and face, flipped (3D) or faded (reduced motion).  Resolves when the face shows.
export function card(faceText, backLabel) {
  const root = el('div', '', 'deck-flip-ch27'), inner = el('div', '', 'deck-flip-ch27__inner');
  const back = el('div', backLabel || t('Card back'), 'deck-flip-ch27__back'), face = el('div', faceText, 'deck-flip-ch27__face');
  back.setAttribute('aria-hidden', 'true'); inner.append(back, face); root.append(inner);
  root.setAttribute('role', 'img'); root.setAttribute('aria-label', faceText);
  return root;
}
export function flip(node, opts = {}) {
  const inner = node.querySelector('.deck-flip-ch27__inner'), reduced = opts.reducedMotion ?? reducedMotion();
  node.dataset.mode = reduced ? 'fade' : 'flip';
  if (!inner || typeof inner.animate !== 'function') { node.dataset.shown = 'face'; return Promise.resolve('instant'); }
  const run = reduced
    ? node.querySelector('.deck-flip-ch27__face').animate([{opacity: 0}, {opacity: 1}], {duration: 180, easing: 'linear', fill: 'forwards'})
    : inner.animate([{transform: 'rotateY(0deg)'}, {transform: 'rotateY(180deg)'}], {duration: opts.duration || 520, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards'});
  return run.finished.then(() => { node.dataset.shown = 'face'; return reduced ? 'fade' : 'flip'; });
}

function badge(result) {
  const n = el('span', result.verified ? t('Verified draw') : t('Unverified draw'), 'deck-proof-ch27-badge ' + (result.verified ? 'is-verified' : 'is-unverified'));
  n.title = result.verified ? t('Verified draw: the seed matches its commitment and the draw recomputes.')
    : t('Unverified draw: {fields} did not check out.', {fields: result.problems.join(', ')});
  n.setAttribute('role', 'status');
  return n;
}

// -- the GM's provable draw (one hook in decks_gm3127.js) ----------------------------------------------------------------
// ctx: {tools(action,data), refresh(), state(), live(), deckId()} from the 3.127 deck panel.
export function attachProvableDraw(ui, ctx) {
  const api = (action, data) => window.api('deck-proof-ch27/' + action, data);
  const box = ui.section(t('Provable draw (players can verify it)'));
  const kind = ui.select(box, t('Draw from'), [['deck', t('The chosen deck (cards leave the pile)')], ['bag', t('A bag (items listed below)')], ['chit', t('Chits (items listed below)')]]);
  const items = ui.field(box, t('Bag or chit items, one per line'), '', 'textarea');
  const replace = ui.field(box, t('Put each pull back (bag or chits only)'), '', 'checkbox');
  const count = ui.field(box, t('How many'), '1', 'number');
  const drawer = ui.select(box, t('Who draws'), []);
  const nonceBy = ui.select(box, t('Who makes it random'), [['player', t("The drawer's phone (online play)")], ['gm', t('This page (same-room play)')]]);
  const show = el('div', '', 'deck-proof-ch27-show'); box.append(show);
  const out = ui.proof(box);
  let current = null;
  const fill = () => { const s = ctx.state(); const rows = (s?.members || []).map((m) => [m.id, m.name]); const old = drawer.value; drawer.replaceChildren(...rows.map(([v, l]) => new Option(l, v))); if (rows.some((r) => r[0] === old)) drawer.value = old; };
  ui.button(box, t('Load table members'), async () => { await ctx.refresh(); fill(); });
  async function finish(proof) {
    const result = await verify(proof, {expectedCommitment: current.commitment, expectedPoolSha256: current.pool_sha256});
    out({draw: proof.id, kind: proof.kind, picks: proof.picks, verified: result.verified, problems: result.problems, shuffle_seed: proof.shuffle_seed});
    show.replaceChildren(badge(result));
    if (!result.verified) throw Error(t('The draw did not verify; nothing was dealt.'));
    if (proof.kind === 'deck') {
      const check = await api('check', {table: ctx.live(), id: proof.id});
      if (!check.unchanged) throw Error(check.reason || t('The draw pile changed after the commitment; commit again.'));
      const deckRow = () => ctx.state().decks.find((d) => d.id === current.deck);
      await ctx.tools('deck', {live: ctx.live(), payload: {deck: current.deck, revision: deckRow().revision, action: 'shuffle', card: '', target: '', count: 1, face_up: false, seed: proof.shuffle_seed}, operation_id: crypto.randomUUID()});
      await ctx.refresh();
      await ctx.tools('deck', {live: ctx.live(), payload: {deck: current.deck, revision: deckRow().revision, action: 'deal', card: '', target: current.drawer, count: proof.count, face_up: false}, operation_id: crypto.randomUUID()});
      await ctx.refresh();
      ui.status.textContent = t('Dealt {count} card(s) from a verified draw.', {count: proof.count});
    } else {
      for (const pick of proof.picks) { const c = card(pick); show.append(c); await flip(c); }
      ui.status.textContent = t('Verified pull: {items}', {items: proof.picks.join(', ')});
    }
    current = null;
  }
  ui.button(box, t('Commit the draw'), async () => {
    if (!ctx.live()) await ctx.refresh();
    const k = kind.value, data = {table: ctx.live(), kind: k, count: Number(count.value) || 1, replace: k !== 'deck' && replace.checked, drawer: drawer.value || null};
    if (k === 'deck') data.deck = ctx.deckId(); else data.pool = items.value.split('\n').map((x) => x.trim()).filter(Boolean);
    if (k === 'deck' && !data.deck) throw Error(t('Choose a deck.'));
    if (!data.drawer) throw Error(t('Choose who draws.'));
    current = await api('commit', data);
    out({committed: current.id, commitment: current.commitment, pool_size: current.pool_size, pool_sha256: current.pool_sha256});
    if (nonceBy.value === 'gm') {
      const nonce = newNonce(); noteNonce(current.id, nonce);
      await finish(await api('reveal', {table: ctx.live(), id: current.id, nonce}));
    } else ui.status.textContent = t("Committed. The drawer's phone now shows a Draw button.");
  });
  ui.button(box, t('Fetch the revealed draw'), async () => {
    if (!current) throw Error(t('Commit a draw first.'));
    await finish(await api('proof', {table: ctx.live(), id: current.id}));
  });
  return {fill};
}

// -- the drawer's phone (player page) -------------------------------------------------------------------------------------
const PLAYER_URL = '/player/api/deck-proof-ch27';
async function playerPost(data) {
  const r = await fetch(PLAYER_URL, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-Player-Token': playerToken()}, body: JSON.stringify(data)});
  if (!r.ok) throw Error(t('The draw request failed.'));
  return r.json();
}
export function startPlayer(send = playerPost, every = 5000) {
  if (typeof document === 'undefined') return null;
  if (!document.querySelector('link[data-deck-proof-ch27]')) { const link = el('link'); link.rel = 'stylesheet'; link.href = '/features/deck_flip_ch27.css'; link.dataset.deckProofCh27 = '1'; document.head.append(link); }
  const panel = el('aside', '', 'deck-proof-ch27-player'); panel.hidden = true; panel.setAttribute('aria-live', 'polite');
  document.body.append(panel);
  const handled = new Set();
  async function tick() {
    if (document.hidden) return;
    const {draws = []} = await send({action: 'waiting'}).catch(() => ({}));
    for (const d of draws) {
      if (handled.has(d.id)) continue; handled.add(d.id); remember(d);
      const row = el('div', '', 'deck-proof-ch27-player__row');
      const what = d.kind === 'deck' ? t('The GM asks you to draw {count} card(s).', {count: d.count}) : t('The GM asks you to pull {count} item(s).', {count: d.count});
      const go = el('button', t('Draw')); go.type = 'button';
      go.addEventListener('click', async () => {
        go.disabled = true;
        const res = await revealAndVerify(d.id, send).catch(() => ({verified: false, problems: ['proof'], proof: null}));
        row.replaceChildren(badge(res));
        if (res.proof && d.kind !== 'deck') for (const pick of res.proof.picks) { const c = card(pick); row.append(c); await flip(c); }
        if (res.proof && d.kind === 'deck') row.append(el('p', t('Your card(s) arrive in your hand when the GM deals them.')));
      });
      row.append(el('p', what), go); panel.append(row); panel.hidden = false;
    }
  }
  const timer = setInterval(tick, every); tick();
  return () => clearInterval(timer);
}

const api = {VERSION, KINDS, commitmentOf, poolDigest, order, derive, verify, checkPool, checkDraw, newNonce, remember, noteNonce, forget, revealAndVerify, card, flip, reducedMotion, attachProvableDraw, startPlayer};
globalThis.EncounterStudioDeckProofCH27 = Object.freeze(api);
if (typeof location !== 'undefined' && /^\/player(\/|$)/.test(location.pathname) && typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => startPlayer(), {once: true}); else startPlayer();
}
