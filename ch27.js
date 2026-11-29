import { card, flip } from './features/deck_flip_ch27.js';

const faces = ['The Key', 'Seven of Wands', 'Ace of Coins'];
const row = document.getElementById('row');
const reduced = document.getElementById('reduced');
const status = document.getElementById('status');
let nodes = [];
let gen = 0;

function mount() {
  gen += 1;
  row.replaceChildren();
  nodes = faces.map((face) => {
    const n = card(face, 'Card back');
    n.style.width = '9rem';
    n.style.height = '13rem';
    n.addEventListener('click', async () => {
      if (n.dataset.shown === 'face') return;
      const mode = await flip(n, { reducedMotion: reduced.checked });
      status.textContent = 'Showed “' + face + '” with a ' + mode + '.';
    });
    row.append(n);
    return n;
  });
}
mount();

document.getElementById('flip-all').addEventListener('click', async () => {
  const my = gen;
  const useReduced = reduced.checked;
  const mode = useReduced ? 'fade' : 'flip';
  await Promise.all(nodes.map((n) => n.dataset.shown === 'face' ? Promise.resolve() : flip(n, { reducedMotion: useReduced })));
  if (my === gen) status.textContent = 'All cards used a ' + mode + '.';
});
document.getElementById('reset').addEventListener('click', () => {
  mount();
  status.textContent = 'Back on top. Flip again.';
});
