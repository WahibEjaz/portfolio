// The case board on the home page.
//
// Everything on it hangs from one pin. You can pick a thing up and move it, and it swings when you let go.
// A thread runs from the photo to each thing. Every thread is a row of small weights held at a fixed
// distance from each other (Verlet integration), so it sags, stretches and sways like a real one.
// The threads are drawn in the same 3D scene as the long red thread, see js/thread.js.

const NODES = 22; // weights in each thread
const SIDES = 12; // faces around each thread
const PIN = 13; // how far below its top edge a thing is pinned
const REACH = 520; // the longest thread, in pixels, that gets full detail

export function startBoard(thread, { calm }) {
  const { T, scene } = thread;
  const board = document.querySelector('.board');
  const pins = document.createElement('div');
  pins.className = 'pins';
  board.append(pins);

  /* ---------- The things on the board ---------- */

  const things = [...board.querySelectorAll('.pinned')].map((element) => {
    const style = getComputedStyle(element);
    const pin = document.createElement('i');
    pin.className = 'pin';
    pins.append(pin);
    return {
      element, pin,
      at: parseFloat(style.getPropertyValue('--pin')) / 100,
      tilt: parseFloat(style.getPropertyValue('--tilt')) || 0,
      fixed: element.classList.contains('blank'),
      x: 0, y: 0, // how far it was moved
      angle: 0, spin: 0, // how far it swings from its own tilt, and how fast
      home: { x: 0, y: 0 }, w: 0, h: 0,
      // The thread to the empty card is the deepest one, so it passes behind everything else
      sheet: element.matches('.print, .note') ? thread.sheet() : null,
    };
  });
  const me = things.find((t) => t.element.classList.contains('me'));
  const card = me.element.querySelector('.card');

  const pinX = (t) => t.home.x + t.x;
  const pinY = (t) => t.home.y + t.y;

  function place(t) {
    if (!t.fixed) t.element.style.transform = `translate(${t.x}px, ${t.y}px) rotate(${t.tilt + t.angle}deg)`;
    t.pin.style.transform = `translate(${pinX(t) - board.offsetLeft}px, ${pinY(t) - board.offsetTop}px) translate(-41%, -50%)`;
    if (t.sheet) {
      const a = ((t.tilt + t.angle) * Math.PI) / 180;
      const dx = t.w * (0.5 - t.at);
      const dy = t.h / 2 - PIN;
      t.sheet.scale.set(t.w, t.h, 1);
      t.sheet.rotation.z = -a;
      t.sheet.position.set(pinX(t) + dx * Math.cos(a) - dy * Math.sin(a), -(pinY(t) + dx * Math.sin(a) + dy * Math.cos(a)), -50);
    }
    if (t === me) thread.moveSolid(card, { x: t.home.x + t.x - t.w * t.at, y: pinY(t) - PIN, w: t.w, h: t.h });
  }

  /* ---------- The threads ---------- */

  const shadowMaterial = thread.shadowMaterial.clone();
  shadowMaterial.uniforms.end.value = 1e9;

  class Rope {
    constructor(to) {
      this.to = to;
      // Things above the photo's pin are tied to the pin. The rest are tied behind the photo.
      this.front = to.element.matches('.cap, .beans-print');
      this.z = this.front ? 24 : to.fixed ? -70 : -25;
      this.x = new Float32Array(NODES); this.y = new Float32Array(NODES);
      this.px = new Float32Array(NODES); this.py = new Float32Array(NODES);
      this.shown = calm ? 1 : 0;
      this.mesh = null;
    }

    start() { return this.front ? [pinX(me), pinY(me)] : [pinX(me), pinY(me) + me.h * 0.5]; }
    end() { return [pinX(this.to), pinY(this.to)]; }

    // Called when the page is measured: hang the thread and let it settle before anyone sees it
    hang(R) {
      const [ax, ay] = this.start();
      const [bx, by] = this.end();
      this.R = R;
      this.length = Math.hypot(bx - ax, by - ay) * (this.front ? 1.012 : 1.035) + 2;
      for (let i = 0; i < NODES; i++) {
        const t = i / (NODES - 1);
        this.x[i] = this.px[i] = ax + (bx - ax) * t;
        this.y[i] = this.py[i] = ay + (by - ay) * t + Math.sin(t * Math.PI) * 12;
      }
      for (let i = 0; i < 260; i++) this.step();
      this.make();
      this.lay();
    }

    step() {
      const { x, y, px, py } = this;
      const [ax, ay] = this.start();
      const [bx, by] = this.end();
      const gap = Math.hypot(bx - ax, by - ay);
      const length = Math.min(Math.max(this.length, gap * 1.012), gap * 1.3 + 50);
      const part = length / (NODES - 1);
      let moved = 0;
      for (let i = 1; i < NODES - 1; i++) {
        const vx = (x[i] - px[i]) * 0.975;
        const vy = (y[i] - py[i]) * 0.975;
        px[i] = x[i]; py[i] = y[i];
        x[i] += vx; y[i] += vy + 0.32;
        moved = Math.max(moved, Math.abs(vx) + Math.abs(vy + 0.32));
      }
      for (let k = 0; k < 40; k++) {
        x[0] = ax; y[0] = ay; x[NODES - 1] = bx; y[NODES - 1] = by;
        for (let i = 0; i < NODES - 1; i++) {
          const dx = x[i + 1] - x[i];
          const dy = y[i + 1] - y[i];
          const d = Math.hypot(dx, dy) || 1;
          const pull = (d - part) / d / 2;
          x[i] += dx * pull; y[i] += dy * pull;
          x[i + 1] -= dx * pull; y[i + 1] -= dy * pull;
        }
      }
      x[0] = ax; y[0] = ay; x[NODES - 1] = bx; y[NODES - 1] = by;
      return moved;
    }

    make() {
      if (this.mesh) { scene.remove(this.mesh, this.shadow); this.mesh.geometry.dispose(); this.shadow.geometry.dispose(); }
      const rings = this.rings = Math.min(260, Math.round(REACH / (this.R * 0.55)));
      const count = (rings + 1) * (SIDES + 1);
      const uv = new Float32Array(count * 2);
      const colour = new Float32Array(count * 3);
      const index = [];
      this.profile = [];
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2;
        const r = thread.strandRadius(a, this.R);
        // Which of the three strands this point is on, for its light
        const own = Math.round(a / ((Math.PI * 2) / 3)) * ((Math.PI * 2) / 3);
        const low = thread.strandRadius(Math.PI / 3, this.R);
        const high = thread.strandRadius(0, this.R);
        this.profile.push({ a, r, nx: r * Math.cos(a) - 0.5 * this.R * Math.cos(own), ny: r * Math.sin(a) - 0.5 * this.R * Math.sin(own), shade: 0.42 + 0.58 * ((r - low) / (high - low)) ** 0.7 });
      }
      for (let i = 0; i <= rings; i++) {
        for (let j = 0; j <= SIDES; j++) {
          const k = i * (SIDES + 1) + j;
          uv[k * 2] = (i * 0.55) / 2.2; uv[k * 2 + 1] = (j / SIDES) * 3;
          colour.fill(this.profile[j].shade, k * 3, k * 3 + 3);
          if (i < rings && j < SIDES) index.push(k, k + SIDES + 1, k + 1, k + SIDES + 1, k + SIDES + 2, k + 1);
        }
      }
      const cord = new T.BufferGeometry();
      cord.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3));
      cord.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3));
      cord.setAttribute('uv', new T.BufferAttribute(uv, 2));
      cord.setAttribute('color', new T.BufferAttribute(colour, 3));
      cord.setIndex(index);
      const side = new Float32Array((rings + 1) * 4);
      const flat = [];
      for (let i = 0; i <= rings; i++) {
        side.set([-1, i, 1, i], i * 4);
        if (i < rings) flat.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const strip = new T.BufferGeometry();
      strip.setAttribute('position', new T.BufferAttribute(new Float32Array((rings + 1) * 6), 3));
      strip.setAttribute('side', new T.BufferAttribute(side, 2));
      strip.setIndex(flat);
      this.mesh = new T.Mesh(cord, thread.cordMaterial);
      this.shadow = new T.Mesh(strip, shadowMaterial);
      this.mesh.frustumCulled = this.shadow.frustumCulled = false;
      this.shadow.renderOrder = 1;
      this.mesh.renderOrder = 2;
      scene.add(this.shadow, this.mesh);
    }

    // Wrap the cord around the row of weights
    lay() {
      const { x, y, z, rings, R, profile } = this;
      const position = this.mesh.geometry.attributes.position.array;
      const normal = this.mesh.geometry.attributes.normal.array;
      const strip = this.shadow.geometry.attributes.position.array;
      let run = 0;
      let lx = x[0];
      let ly = y[0];
      for (let i = 0; i <= rings; i++) {
        // A smooth curve through the weights (Catmull-Rom)
        const f = (i / rings) * (NODES - 1);
        const n = Math.min(NODES - 2, Math.floor(f));
        const t = f - n;
        const a = Math.max(0, n - 1);
        const d = Math.min(NODES - 1, n + 2);
        const curve = (p) => 0.5 * (2 * p[n] + (p[n + 1] - p[a]) * t + (2 * p[a] - 5 * p[n] + 4 * p[n + 1] - p[d]) * t * t + (3 * p[n] - p[a] - 3 * p[n + 1] + p[d]) * t * t * t);
        const slope = (p) => 0.5 * (p[n + 1] - p[a] + 2 * (2 * p[a] - 5 * p[n] + 4 * p[n + 1] - p[d]) * t + 3 * (3 * p[n] - p[a] - 3 * p[n + 1] + p[d]) * t * t);
        const cx = curve(x);
        const cy = curve(y);
        let tx = slope(x);
        let ty = slope(y);
        const long = Math.hypot(tx, ty) || 1;
        tx /= long; ty /= long;
        run += Math.hypot(cx - lx, cy - ly);
        lx = cx; ly = cy;
        const turn = (run * Math.PI * 2) / (R * 9);
        for (let j = 0; j <= SIDES; j++) {
          const s = profile[j];
          const cos = Math.cos(s.a + turn) * s.r;
          const sin = Math.sin(s.a + turn) * s.r;
          const k = (i * (SIDES + 1) + j) * 3;
          position[k] = cx + ty * sin; position[k + 1] = -cy + tx * sin; position[k + 2] = z + cos;
          const ct = Math.cos(turn);
          const st = Math.sin(turn);
          const up = s.nx * ct - s.ny * st;
          const across = s.nx * st + s.ny * ct;
          normal[k] = ty * across; normal[k + 1] = tx * across; normal[k + 2] = up;
        }
        const wide = R * 2.3;
        const o = i * 6;
        strip[o] = cx + 4 - ty * wide; strip[o + 1] = -cy - 9 - tx * wide; strip[o + 2] = z - R * 2;
        strip[o + 3] = cx + 4 + ty * wide; strip[o + 4] = -cy - 9 + tx * wide; strip[o + 5] = z - R * 2;
      }
      this.mesh.geometry.attributes.position.needsUpdate = true;
      this.mesh.geometry.attributes.normal.needsUpdate = true;
      this.shadow.geometry.attributes.position.needsUpdate = true;
      const part = Math.round(this.shown * rings);
      this.mesh.geometry.setDrawRange(0, part * SIDES * 6);
      this.shadow.geometry.setDrawRange(0, part * 6);
    }
  }

  const ropes = things.filter((t) => t !== me).map((t) => new Rope(t));

  /* ---------- Measuring ---------- */

  let awake = 0; // frames left before everything counts as still
  const wake = () => { awake = 40; thread.wake(); };

  function measure({ R }) {
    const wall = board.querySelector('.wall').getBoundingClientRect();
    things.forEach((t) => {
      const { element } = t;
      t.w = element.offsetWidth; t.h = element.offsetHeight;
      t.home = { x: wall.left + scrollX + element.offsetLeft + t.w * t.at, y: wall.top + scrollY + element.offsetTop + PIN };
      // Things stay on the board, so they never cover the words beside it
      const start = { x: element.offsetLeft, y: element.offsetTop };
      const spare = 26;
      t.min = { x: -start.x - spare, y: -start.y - spare };
      t.max = { x: wall.width - start.x - t.w + spare, y: wall.height - start.y - t.h + spare };
      t.x = Math.min(Math.max(t.x, t.min.x), t.max.x);
      t.y = Math.min(Math.max(t.y, t.min.y), t.max.y);
      place(t);
    });
    ropes.forEach((rope) => rope.hang(Math.max(2.9, R * 0.68)));
    wake();
  }

  /* ---------- Every frame ---------- */

  let clock = 0;
  let begin = 0;
  function tick(dt) {
    if (!awake && ropes.every((r) => r.shown === 1)) return false;
    begin ||= performance.now();
    clock = Math.min(clock + dt, 60);
    let busy = false;
    while (clock >= 11) {
      clock -= 11;
      ropes.forEach((rope) => { if (rope.step() > 0.45) busy = true; });
      things.forEach((t) => {
        if (t.fixed) return;
        t.spin += -t.angle * 0.02 - t.spin * 0.055;
        t.angle += t.spin;
        if (Math.abs(t.angle) + Math.abs(t.spin) > 0.03) busy = true;
      });
    }
    // On the first visit the threads run out from the photo, one after another
    const time = performance.now() - begin;
    ropes.forEach((rope, i) => {
      const t = Math.min(1, Math.max(0, (time - i * 130) / 620));
      if (rope.shown < 1) rope.shown = 1 - (1 - t) ** 3;
      rope.lay();
    });
    things.forEach(place);
    awake = busy || held ? 40 : awake - 1;
    return awake > 0 || ropes.some((r) => r.shown < 1);
  }

  /* ---------- Picking things up ---------- */

  let held = null;
  let top = 1;

  things.filter((t) => !t.fixed).forEach((t) => {
    const { element } = t;
    element.draggable = false;
    element.querySelectorAll('img').forEach((image) => { image.draggable = false; });

    element.addEventListener('pointerdown', (event) => {
      if (event.button) return;
      held = { t, id: event.pointerId, x: event.clientX - t.x, y: event.clientY + scrollY - t.y, from: [event.clientX, event.clientY], moved: false, last: event.clientX };
    });

    element.addEventListener('pointermove', (event) => {
      if (!held || held.t !== t || event.pointerId !== held.id) return;
      if (!held.moved) {
        if (Math.hypot(event.clientX - held.from[0], event.clientY - held.from[1]) < 6) return;
        held.moved = true;
        element.setPointerCapture(event.pointerId);
        element.classList.add('held');
        element.style.zIndex = ++top;
      }
      t.x = Math.min(Math.max(event.clientX - held.x, t.min.x), t.max.x);
      t.y = Math.min(Math.max(event.clientY + scrollY - held.y, t.min.y), t.max.y);
      // It trails behind the hand
      t.spin -= Math.max(-9, Math.min(9, event.clientX - held.last)) * 0.045;
      held.last = event.clientX;
      wake();
    });

    const drop = (event) => {
      if (!held || held.t !== t) return;
      element.classList.remove('held');
      if (held.moved && event.type === 'pointerup') {
        // Letting go is not a click, so do not open anything
        element.addEventListener('click', (click) => { click.preventDefault(); click.stopImmediatePropagation(); }, { once: true, capture: true });
        setTimeout(() => element.dispatchEvent(new CustomEvent('dropped')), 0);
      }
      held = null;
      wake();
    };
    element.addEventListener('pointerup', drop);
    element.addEventListener('pointercancel', drop);

    // A nudge when the pointer passes over
    element.addEventListener('pointerenter', (event) => {
      if (calm || held || event.pointerType === 'touch') return;
      t.spin += (event.clientX < pinX(t) ? -1 : 1) * 0.34;
      wake();
    });
  });

  // Threads move aside for the pointer
  let before = null;
  board.addEventListener('pointermove', (event) => {
    const x = event.clientX + scrollX;
    const y = event.clientY + scrollY;
    if (before && !calm && event.pointerType !== 'touch') {
      const dx = Math.max(-16, Math.min(16, x - before[0]));
      const dy = Math.max(-16, Math.min(16, y - before[1]));
      let hit = false;
      ropes.forEach((rope) => {
        for (let i = 1; i < NODES - 1; i++) {
          if (Math.hypot(rope.x[i] - x, rope.y[i] - y) < 16) { rope.x[i] += dx * 0.5; rope.y[i] += dy * 0.5; hit = true; }
        }
      });
      if (hit) wake();
    }
    before = [x, y];
  });

  document.documentElement.classList.add('has-ropes');
  thread.onBuild(measure);
  thread.onFrame(tick);
}
