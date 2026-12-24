// Wahib Ejaz, portfolio
// Three small features: hero measurements, copy email, and the page inspector.

/* ---------- Hero measurements ---------- */
// The labels show the real margin and padding of the hero box, read from the browser.

const heroBox = document.querySelector('.hero-box');

function measureHero() {
  const style = getComputedStyle(heroBox);
  document.querySelector('[data-measure="margin"]').textContent = Math.round(parseFloat(style.marginBottom));
  document.querySelector('[data-measure="padding"]').textContent = Math.round(parseFloat(style.paddingBottom));
}
measureHero();
window.addEventListener('resize', measureHero);

/* ---------- Copy email ---------- */

const copyButton = document.getElementById('copy');
copyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('wahibijaz123@gmail.com');
    copyButton.textContent = 'Copied';
  } catch {
    copyButton.textContent = 'Could not copy';
  }
  setTimeout(() => { copyButton.textContent = 'Copy email'; }, 2000);
});

/* ---------- Inspector ---------- */
// Works like the element picker in browser dev tools.
// It finds the element under the pointer, reads its box, and draws three layers over it.

const toggle = document.querySelector('.inspect-toggle');
const stopButton = document.getElementById('inspect-stop');
const bar = document.querySelector('.inspect-bar');
const inspector = document.querySelector('.inspector');
const marginLayer = inspector.querySelector('.ins-margin');
const paddingLayer = inspector.querySelector('.ins-padding');
const contentLayer = inspector.querySelector('.ins-content');
const tip = inspector.querySelector('.ins-tip');

const pointer = { x: 0, y: 0 };
let inspecting = false;

const px = (value) => Math.max(0, parseFloat(value) || 0);

function place(layer, left, top, width, height) {
  layer.style.left = `${left}px`;
  layer.style.top = `${top}px`;
  layer.style.width = `${Math.max(0, width)}px`;
  layer.style.height = `${Math.max(0, height)}px`;
}

function draw(element) {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const m = { t: px(style.marginTop), r: px(style.marginRight), b: px(style.marginBottom), l: px(style.marginLeft) };
  const p = { t: px(style.paddingTop), r: px(style.paddingRight), b: px(style.paddingBottom), l: px(style.paddingLeft) };

  // Margin sits outside the box, padding inside it, content inside the padding
  place(marginLayer, box.left - m.l, box.top - m.t, box.width + m.l + m.r, box.height + m.t + m.b);
  marginLayer.style.borderWidth = `${m.t}px ${m.r}px ${m.b}px ${m.l}px`;
  place(paddingLayer, box.left, box.top, box.width, box.height);
  paddingLayer.style.borderWidth = `${p.t}px ${p.r}px ${p.b}px ${p.l}px`;
  place(contentLayer, box.left + p.l, box.top + p.t, box.width - p.l - p.r, box.height - p.t - p.b);

  // Tooltip: the element name, its size, and how it is laid out or set in type
  const name = element.tagName.toLowerCase() + [...element.classList].filter((c) => c !== 'inspecting').map((c) => `.${c}`).join('');
  const layout = ['grid', 'flex'].includes(style.display) ? `display: ${style.display}` : `font: ${style.fontWeight} ${Math.round(parseFloat(style.fontSize))}px`;
  tip.querySelector('strong').textContent = name;
  tip.querySelector('span').textContent = `${Math.round(box.width)} x ${Math.round(box.height)}`;
  tip.querySelector('em').textContent = element.tagName === 'IMG' ? 'image' : layout;

  // Keep the tooltip on screen: above the element if there is room, otherwise just inside its top
  const gap = 8;
  let top = box.top - m.t - tip.offsetHeight - gap;
  if (top < gap) top = Math.min(Math.max(box.top, 0) + gap, window.innerHeight - tip.offsetHeight - 80);
  const left = Math.min(Math.max(gap, box.left), window.innerWidth - tip.offsetWidth - gap);
  tip.style.top = `${top}px`;
  tip.style.left = `${left}px`;
}

// Redraw every frame while inspecting, so the boxes stay in place when the page scrolls
function loop() {
  if (!inspecting) return;
  const element = document.elementFromPoint(pointer.x, pointer.y);
  if (element && !element.closest('.inspect-bar')) draw(element);
  requestAnimationFrame(loop);
}

function setInspecting(on) {
  inspecting = on;
  toggle.setAttribute('aria-pressed', on);
  toggle.textContent = on ? 'Stop inspecting' : 'Inspect this page';
  inspector.hidden = !on;
  bar.hidden = !on;
  document.documentElement.classList.toggle('inspecting', on);
  if (on) {
    // Start on the name, so there is something to see straight away
    const box = document.querySelector('h1').getBoundingClientRect();
    if (box.bottom > 0) { pointer.x = box.left + box.width / 2; pointer.y = box.top + box.height / 2; }
    requestAnimationFrame(loop);
  }
}

toggle.addEventListener('click', () => setInspecting(!inspecting));
stopButton.addEventListener('click', () => { setInspecting(false); toggle.focus({ preventScroll: true }); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && inspecting) setInspecting(false); });

document.addEventListener('pointermove', (event) => { pointer.x = event.clientX; pointer.y = event.clientY; });
document.addEventListener('pointerdown', (event) => { pointer.x = event.clientX; pointer.y = event.clientY; });

// While inspecting, a click picks an element instead of following a link
document.addEventListener('click', (event) => {
  if (inspecting && event.target.closest('a')) event.preventDefault();
});
