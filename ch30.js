import { LESSONS, SYSTEMS, AVAILABLE, available, runLesson, lessonTitle, systemLabel } from './features/primer_lessons_ch30.js';

const lessonEl = document.getElementById('lesson');
const systemEl = document.getElementById('system');
const host = document.getElementById('host');
const status = document.getElementById('status');

for (const id of LESSONS) {
  const o = document.createElement('option');
  o.value = id; o.textContent = lessonTitle(id);
  lessonEl.append(o);
}

function fillSystems() {
  const lesson = lessonEl.value;
  const keep = systemEl.value;
  systemEl.replaceChildren();
  for (const id of SYSTEMS) {
    if (!available(lesson, id)) continue;
    const o = document.createElement('option');
    o.value = id; o.textContent = systemLabel(id);
    systemEl.append(o);
  }
  if ([...systemEl.options].some((o) => o.value === keep)) systemEl.value = keep;
}
lessonEl.addEventListener('change', fillSystems);
fillSystems();

function start() {
  const lesson = lessonEl.value, system = systemEl.value;
  if (!available(lesson, system)) { status.textContent = 'That lesson is not written for this system yet.'; return; }
  status.textContent = '';
  runLesson(host, {
    lesson, system,
    onDone: ({ seconds }) => { status.textContent = 'Finished in ' + Math.round(seconds) + 's.'; },
  });
}
document.getElementById('start').addEventListener('click', start);
start();
