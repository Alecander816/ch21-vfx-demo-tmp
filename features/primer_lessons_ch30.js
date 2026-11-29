// post-3.199-CH CH30: five two-minute lessons for people who have never played a tabletop RPG.
// The dice, taking a turn, making a check, a tiny fight and what the GM does, hands-on: every roll is a real roll
// shown on the table's own dice (dice_show3111, when the page has it) and in words.  Each lesson is written in a rules
// system's own words; lesson 1 exists for all four systems and all five for 5e (studio/primer_ch30.py AVAILABLE must
// match).  Used by the GM's Home card (primer_ch30.js) and by a player's phone when the GM sends a lesson
// (primer_player_ch30.js).  No storage, no network: the caller reports the time.
'use strict';
import {t} from '../review/stubs.js';


export const LESSONS = Object.freeze(['dice', 'turn', 'check', 'fight', 'gm']);
export const SYSTEMS = Object.freeze(['dnd5e', 'pf2e', 'pf1', 'dnd35']);
export const GOAL_SECONDS = 120;
export function systemLabel(id) {
  return {dnd5e: t('5e'), pf2e: t('Pathfinder 2e or Starfinder 2e'), pf1: t('Pathfinder 1e'), dnd35: t('3.5')}[id] || id;
}
export function lessonTitle(id) {
  return {dice: t('1. What the dice mean'), turn: t('2. Taking a turn'), check: t('3. Making a check'), fight: t('4. A tiny fight'), gm: t('5. What the GM does')}[id] || id;
}

// A step: {say, roll?: {dice: [sides...], bonus, target, against}, ask?: {question, options, answer, why}}
function diceLesson(system) {
  const note = {
    dnd5e: {say: t('Advantage means roll two d20s and keep the higher. Disadvantage means keep the lower. The GM tells you when.'), roll: {dice: [20, 20], keep: 'high'}},
    pf2e: {say: t('A natural 20 (the die shows 20) makes your result one step better; a natural 1 makes it one step worse.'), roll: {dice: [20]}},
    pf1: {say: t('When you attack, a natural 20 (the die shows 20) always hits and a natural 1 always misses.'), roll: {dice: [20]}},
    dnd35: {say: t('When you attack, a natural 20 (the die shows 20) always hits and a natural 1 always misses.'), roll: {dice: [20]}},
  }[system];
  return [
    {say: t('Tabletop games use dice named for their sides: d4, d6, d8, d10, d12 and d20. Tap one to roll it.'), pick: [4, 6, 8, 10, 12, 20]},
    {say: t('The d20 decides whether you succeed when the outcome is uncertain. High is good. Roll it.'), roll: {dice: [20]}},
    {say: t('A number after the die is added: d20+3 means roll the d20 and add 3.'), roll: {dice: [20], bonus: 3}},
    {say: t('2d6 means roll two six-sided dice and add them up. Damage and healing are rolled like this.'), roll: {dice: [6, 6]}},
    note,
    {ask: {question: t('Which die decides whether you succeed?'), options: ['d6', 'd20', 'd4'], answer: 1, why: t('The d20. The other dice say how much.')}},
  ];
}
const LESSON_STEPS = {
  dice: diceLesson,
  turn: () => [
    {say: t('In a fight everyone takes turns. At the start, everyone rolls initiative: a d20 plus a bonus. Highest goes first.'), roll: {dice: [20], bonus: 2}},
    {say: t('On your turn you can move up to your speed and take one action, such as attacking, casting a spell or helping a friend.')},
    {say: t('Some things are quicker: a bonus action (if something gives you one) and a free word or gesture. One reaction is saved for other turns.')},
    {ask: {question: t('It is your turn. What can you do?'), options: [t('Move and take one action'), t('Take three attacks and a nap'), t('Nothing until the GM rolls')], answer: 0, why: t('Move, plus one action. Your class may add more later.')}},
    {say: t('When your turn ends, play passes on. Listen for your name: planning on other turns keeps the game quick.')},
  ],
  check: () => [
    {say: t('When you try something risky, say what you want to do. The GM decides if a roll is needed and which kind.')},
    {say: t('A check is a d20 plus your bonus, against a target number called the Difficulty Class (DC). Meet or beat it to succeed. Try: climb a wall, +4 against DC 12.'), roll: {dice: [20], bonus: 4, target: 12, against: 'DC'}},
    {say: t('Your bonus comes from your character sheet: an ability (like Strength) plus your proficiency if you are trained.')},
    {ask: {question: t('You roll 9 and add 4. The DC is 12. Did you succeed?'), options: [t('Yes'), t('No')], answer: 0, why: t('9 + 4 = 13, which beats 12.')}},
  ],
  fight: () => [
    {say: t('To attack, roll a d20 plus your attack bonus. If it meets or beats the target\'s Armor Class (AC), you hit. Attack a goblin: +5 against AC 13.'), roll: {dice: [20], bonus: 5, target: 13, against: 'AC'}},
    {say: t('If you hit, roll damage and take it off the target\'s hit points (HP). Your sword: 1d8+3 against a goblin with 7 HP.'), roll: {dice: [8], bonus: 3, target: 7, against: 'HP'}},
    {say: t('At 0 hit points a creature is down. If that happens to you, your friends can help you up.')},
    {ask: {question: t('Your attack total is 15 and the goblin\'s AC is 13. What happens?'), options: [t('You hit: roll damage'), t('You miss'), t('The goblin rolls')], answer: 0, why: t('15 meets or beats 13, so you hit.')}},
  ],
  gm: () => [
    {say: t('The game master (GM) describes the world, plays everyone you meet, and says what happens.')},
    {say: t('You decide what your character says and does. Say it out loud, in your words: "I look behind the curtain."')},
    {say: t('The GM decides when a roll is needed and what it means. If a rule is unclear, the GM makes a call and the game keeps moving.')},
    {ask: {question: t('Who decides when you roll?'), options: [t('The GM'), t('Whoever rolls first'), t('The dice')], answer: 0, why: t('The GM asks for rolls; you say what you try.')}},
    {say: t('That is all you need for a first session. Ask questions any time: everyone at the table was new once.')},
  ],
};
export const AVAILABLE = Object.freeze({dice: SYSTEMS, turn: ['dnd5e'], check: ['dnd5e'], fight: ['dnd5e'], gm: ['dnd5e']});
export function available(lesson, system) { return !!AVAILABLE[lesson] && AVAILABLE[lesson].includes(system); }
export function steps(lesson, system) {
  if (!available(lesson, system)) throw Error(t('That lesson is not written for this rules system yet.'));
  return LESSON_STEPS[lesson](system);
}

// ---- rolling -------------------------------------------------------------------------------------------------------------
export function rollDie(sides, random = globalThis.crypto) {
  const buf = new Uint32Array(1), limit = Math.floor(0x100000000 / sides) * sides;
  do random.getRandomValues(buf); while (buf[0] >= limit);
  return 1 + (buf[0] % sides);
}
export function outcome(roll, faces) {
  const kept = roll.keep === 'high' ? [Math.max(...faces)] : faces;
  const total = kept.reduce((a, b) => a + b, 0) + (roll.bonus || 0);
  if (roll.target === undefined) return {total, text: roll.keep === 'high' ? t('You rolled {faces}: keep the higher, {total}.', {faces: faces.join(' and '), total}) : roll.bonus ? t('You rolled {faces}, plus {bonus}: {total}.', {faces: faces.join(' + '), bonus: roll.bonus, total}) : faces.length > 1 ? t('You rolled {faces}: {total}.', {faces: faces.join(' + '), total}) : t('You rolled {total}.', {total})};
  if (roll.against === 'HP') return {total, text: total >= roll.target ? t('{total} damage. The goblin is down!', {total}) : t('{total} damage. The goblin has {left} HP left.', {total, left: roll.target - total})};
  return {total, text: total >= roll.target ? t('{total} against {target}: success!', {total, target: roll.target}) : t('{total} against {target}: not this time.', {total, target: roll.target})};
}
function showOnTable(faces, sides) {
  const dice = globalThis.EncounterStudioDice3111;
  if (!dice || typeof dice.show !== 'function') return;
  try { faces.forEach((result, i) => Promise.resolve(dice.show({sides: sides[i], result})).catch(() => {})); } catch { /* words are always shown */ }
}

// ---- the runner ------------------------------------------------------------------------------------------------------------
export function formatTime(seconds) { const s = Math.round(seconds); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

export function runLesson(root, {lesson, system, onDone = () => {}, now = () => performance.now(), random = globalThis.crypto} = {}) {
  const plan = steps(lesson, system), started = now();
  const doc = root.ownerDocument, el = (tag, text, cls) => { const n = doc.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const box = el('section', null, 'primer-ch30-lesson');
  box.setAttribute('aria-label', lessonTitle(lesson));
  root.replaceChildren(box);
  let at = 0;
  function render() {
    const step = plan[at];
    box.replaceChildren(el('h3', lessonTitle(lesson)), el('p', t('Step {n} of {count}', {n: at + 1, count: plan.length}), 'primer-ch30-progress'));
    const said = el('p', null, 'primer-ch30-result'); said.setAttribute('role', 'status'); said.setAttribute('aria-live', 'polite');
    const next = el('button', at === plan.length - 1 ? t('Finish') : t('Next'), 'primary'); next.type = 'button';
    let ready = !(step.roll || step.ask || step.pick);
    next.disabled = !ready;
    const unlock = () => { ready = true; next.disabled = false; };
    if (step.say) box.append(el('p', step.say, 'primer-ch30-say'));
    if (step.pick) {
      const row = el('div', null, 'primer-ch30-dice');
      for (const sides of step.pick) {
        const b = el('button', `d${sides}`, 'primer-ch30-die'); b.type = 'button';
        b.addEventListener('click', () => { const f = rollDie(sides, random); showOnTable([f], [sides]); said.textContent = t('d{sides} shows {face}.', {sides, face: f}); unlock(); });
        row.append(b);
      }
      box.append(row);
    }
    if (step.roll) {
      const r = step.roll, label = r.dice.length === 2 && r.dice[0] === r.dice[1] ? `2d${r.dice[0]}` : `d${r.dice[0]}`;
      const b = el('button', t('Roll {dice}', {dice: label + (r.bonus ? `+${r.bonus}` : '')}), 'primer-ch30-roll'); b.type = 'button';
      b.addEventListener('click', () => { const faces = r.dice.map(s => rollDie(s, random)); showOnTable(faces, r.dice); said.textContent = outcome(r, faces).text; unlock(); });
      box.append(b);
    }
    if (step.ask) {
      const q = step.ask, list = el('div', null, 'primer-ch30-choices');
      list.setAttribute('role', 'group'); list.setAttribute('aria-label', q.question);
      box.append(el('p', q.question, 'primer-ch30-question'));
      q.options.forEach((label, i) => {
        const b = el('button', label); b.type = 'button';
        b.addEventListener('click', () => { said.textContent = i === q.answer ? t('Right. {why}', {why: q.why}) : t('Not quite. {why}', {why: q.why}); b.dataset.answer = i === q.answer ? 'right' : 'wrong'; unlock(); });
        list.append(b);
      });
      box.append(list);
    }
    box.append(said, next);
    next.addEventListener('click', () => {
      if (!ready) return;
      if (at < plan.length - 1) { at += 1; render(); box.querySelector('button')?.focus(); return; }
      const seconds = Math.max(1, (now() - started) / 1000);
      box.replaceChildren(el('h3', lessonTitle(lesson)), el('p', seconds <= GOAL_SECONDS ? t('Done in {time}. You are ready for the table.', {time: formatTime(seconds)}) : t('Done in {time}.', {time: formatTime(seconds)}), 'primer-ch30-done'));
      onDone({lesson, system, seconds});
    });
  }
  render();
  return {steps: plan.length};
}

globalThis.EncounterStudioPrimerCH30 = Object.freeze({LESSONS, SYSTEMS, AVAILABLE, GOAL_SECONDS, available, steps, runLesson, rollDie, outcome, formatTime, systemLabel, lessonTitle});
