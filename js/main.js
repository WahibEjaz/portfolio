// Small page features: playing clips when they are on screen, the menu, copying the email, and loading the rest.

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Project clips ---------- */
// Each clip plays only while it is on screen. Clicking it pauses or plays.
// People who ask their device for less motion get normal video controls instead.

const clips = document.querySelectorAll('video');

if (calm) {
  clips.forEach((clip) => { clip.controls = true; });
} else {
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) target.pause();
      else if (!target.dataset.stopped) target.play().catch(() => { target.controls = true; });
    });
  }, { threshold: 0.35 });

  clips.forEach((clip) => {
    clip.tabIndex = 0;
    clip.title = 'Press to pause or play';
    const toggle = () => {
      if (clip.paused) { delete clip.dataset.stopped; clip.play(); }
      else { clip.dataset.stopped = 'yes'; clip.pause(); }
    };
    clip.addEventListener('click', toggle);
    clip.addEventListener('keydown', (event) => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggle(); }
    });
    watcher.observe(clip);
  });
}

/* ---------- Menu on small screens ---------- */

const root = document.documentElement;
const menuButton = document.querySelector('.menu-button');
const behindMenu = document.querySelectorAll('.skip, main, .foot');
const setMenu = (open) => {
  root.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', open);
  // The Tab key should stay in the menu while it covers the page
  behindMenu.forEach((part) => { part.inert = open; });
};
menuButton.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
document.querySelectorAll('#menu a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuButton.focus(); }
});
matchMedia('(min-width: 981px)').addEventListener('change', () => setMenu(false));

/* ---------- Copy email, on the contact page ---------- */

const copy = document.getElementById('copy');
copy?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('wahibijaz123@gmail.com');
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Could not copy';
  }
  setTimeout(() => { copy.textContent = 'Copy email'; }, 2000);
});

/* ---------- The home page ---------- */

const isHome = document.body.dataset.page === 'home';
let thread = null;
if (isHome) import('./home.js').then(({ startHome }) => startHome({ calm, onChange: () => thread?.rebuild() }));

/* ---------- The thread ---------- */
// Loaded after the page itself, so the text and photo never wait for it.

const photo = document.querySelector('.card img');
const painted = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });

document.fonts.ready
  .then(() => photo?.decode().catch(() => { /* no photo, carry on */ }))
  .then(painted)
  .then(() => Promise.all([import('./thread.js'), isHome ? import('./board.js') : null]))
  .then(async ([{ startThread }, board]) => {
    thread = await startThread({ calm });
    board?.startBoard(thread, { calm });
  })
  .catch((error) => { console.warn('The thread could not start, the page works without it.', error); });
