// The home page: who is asking, the poster row, and the files that posters open.

const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];

/* ---------- Who's asking ---------- */
// Everyone sees the same page. The answer changes the order of its parts and of the posters.

const everything = ['nexus', '3-beans', 'devhub', 'multicart', 'campus', 'tasks', 'music', 'gym'];
const answers = {
  developer: {
    parts: ['projects', 'record', 'reach', 'trades'],
    posters: ['nexus', 'multicart', 'campus', 'devhub', 'tasks', 'music', '3-beans', 'gym'],
    note: 'For someone hiring a developer: projects first, then experience.',
  },
  website: {
    parts: ['projects', 'trades', 'reach', 'record'],
    posters: ['3-beans', 'gym', 'devhub', 'nexus', 'campus', 'multicart', 'tasks', 'music'],
    note: 'For someone who needs a website: live sites first, then what else I can do.',
  },
  writer: {
    parts: ['reach', 'trades', 'projects', 'record'],
    posters: everything,
    note: 'For someone who needs a writer: results first, then things to read.',
  },
  looking: {
    parts: ['projects', 'reach', 'trades', 'record'],
    posters: everything,
    note: 'Just looking: here is all of it, in order.',
  },
};

export function startHome({ calm, onChange }) {
  const flow = $('.flow');
  const row = $('.posters');

  function arrange(who) {
    const answer = answers[who];
    answer.parts.forEach((name) => flow.append($(`[data-part="${name}"]`, flow)));
    answer.posters.forEach((id) => row.append($(`[data-id="${id}"]`, row)));
    row.scrollLeft = 0;
    $$('.asker').forEach((tile) => {
      if (tile.dataset.who === who) tile.setAttribute('aria-current', 'true');
      else tile.removeAttribute('aria-current');
    });
    $$('.verdict [data-for]').forEach((ending) => { ending.hidden = ending.dataset.for !== who; });
    $('.asking-note').textContent = answer.note;
    try { sessionStorage.setItem('who', who); } catch { /* private window */ }
    onChange();
  }

  $$('.asker').forEach((tile) => tile.addEventListener('click', (event) => {
    event.preventDefault();
    const { who } = tile.dataset;
    const go = () => $(`[data-part="${answers[who].parts[0]}"]`).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    if (calm || !document.startViewTransition) { arrange(who); go(); return; }
    document.startViewTransition(() => arrange(who)).finished.then(go, go);
  }));

  // Coming back to the page keeps the answer
  try {
    const who = sessionStorage.getItem('who');
    if (answers[who]) arrange(who);
  } catch { /* private window */ }

  /* ---------- The poster row ---------- */

  const buttons = $$('.row-buttons button');
  const edges = () => {
    buttons[0].disabled = row.scrollLeft < 8;
    buttons[1].disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 8;
  };
  buttons.forEach((button) => button.addEventListener('click', () => {
    row.scrollBy({ left: button.dataset.move * row.clientWidth * 0.72, behavior: calm ? 'auto' : 'smooth' });
  }));
  row.addEventListener('scroll', edges, { passive: true });
  addEventListener('resize', edges);
  edges();

  /* ---------- Files ---------- */

  const file = $('.file');
  const inside = $('.file-in', file);
  const next = $('.file-next', file);
  let from = null; // the link that opened the file, to go back to

  const order = () => $$('li', row).map((item) => item.dataset.id);
  const title = (id) => $('h2', $(`#file-${id}`).content).textContent;

  function fill(id) {
    inside.replaceChildren($(`#file-${id}`).content.cloneNode(true));
    const heading = $('h2', inside);
    heading.id = 'file-title';
    heading.tabIndex = -1;
    const list = order();
    const following = list[(list.indexOf(id) + 1) % list.length];
    next.textContent = `Next: ${title(following)}`;
    next.dataset.id = following;
    if (file.open) heading.focus({ preventScroll: true });
    file.scrollTop = 0;
    const clip = $('video', inside);
    if (!clip) return;
    if (calm) clip.controls = true;
    else clip.play().catch(() => { clip.controls = true; });
    clip.addEventListener('click', () => { if (!calm) { if (clip.paused) clip.play(); else clip.pause(); } });
  }

  function open(id) {
    fill(id);
    if (file.open) return;
    file.showModal();
    $('h2', inside).focus({ preventScroll: true });
    file.scrollTop = 0;
    document.documentElement.classList.add('file-open');
    // The back button closes the file, which is what people expect on a phone
    history.pushState({ file: id }, '');
  }

  function shut() {
    if (!file.open) return;
    file.close();
    inside.replaceChildren();
    document.documentElement.classList.remove('file-open');
    from?.focus({ preventScroll: true });
  }

  $$('[data-file]').forEach((link) => link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    event.preventDefault();
    from = link;
    open(link.dataset.file);
  }));
  next.addEventListener('click', () => fill(next.dataset.id));
  $('.file-close', file).addEventListener('click', () => history.back());
  file.addEventListener('cancel', (event) => { event.preventDefault(); history.back(); });
  file.addEventListener('click', (event) => { if (event.target === file) history.back(); });
  addEventListener('popstate', shut);
}
