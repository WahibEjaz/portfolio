// The red thread.
//
// One real 3D cord runs down the whole page and connects every section.
// How it works:
//   1. The route is a list of points measured from page elements (see route()).
//      x and y are page pixels. z is depth: below 0 is behind the page, above 0 is in front.
//   2. The cord is a tube of three twisted strands built along that route.
//   3. Videos and the portrait are copied into the 3D scene as invisible "blockers",
//      so the cord disappears behind them wherever z is below 0.
//   4. The canvas is a little taller than the screen and moves with the scroll,
//      which keeps the cord locked to the page.

import * as T from './three.js';

const RED = '#f22a1b';
const OVERSCAN = 0.3; // extra canvas above and below the screen, as a share of its height

const layer = document.querySelector('.thread');
const $ = (selector) => document.querySelector(selector);

function pageRect(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, r: r.right + scrollX, b: r.bottom + scrollY };
}

/* ---------- 1. Route ---------- */

function route(width) {
  const phone = width <= 720;
  const oneColumn = width <= 980; // text sits under the clips from here down
  const rim = phone ? 8 : width * 0.022; // the thread's place in the page margin
  const points = [];
  const add = (x, y, z = 30) => points.push(new T.Vector3(x, y, z));

  // A loop in the cord. turn is 1 for clockwise and -1 for the other way.
  const loop = (cx, cy, r, from, turn, z = 30) => {
    for (let i = 0; i <= 7; i++) {
      const a = from + turn * (i / 7) * Math.PI * 2;
      add(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.86, z + (i / 7) * 44);
    }
  };

  // Hero: in from the right, behind the head, round the shoulder, across the chest
  const me = pageRect($('.me'));
  const mx = (f) => me.x + me.w * f;
  const my = (f) => me.y + me.h * f * 1.1;
  add(width + 160, my(0.02), -90);
  add(mx(0.93), my(0.2), -90);
  add(mx(0.5), my(0.36), -90);
  add(mx(0.2), my(0.33), -80);
  add(mx(0.075), my(0.47), 0);
  add(mx(0.15), my(0.66), 70);
  add(mx(0.4), my(0.8), 80);
  add(mx(0.68), my(0.9), 70);

  // Path: a loop beside every step
  const lead = pageRect($('.path .lead'));
  const steps = [...document.querySelectorAll('.step')].map(pageRect);
  if (phone) {
    const x = steps[0].x - 44;
    add(width * 0.8, me.b + 34, 50);
    add(width - 11, me.b + 120, 30);
    add(width - 10, lead.y + lead.h * 0.4, 30);
    add(width - 14, lead.b + 6, 30);
    add(width * 0.8, lead.b + 42, 30);
    add(width * 0.4, lead.b + 44, 30);
    steps.forEach((s, i) => {
      add(x - 4, s.y + 6, 30);
      loop(x + 4, s.y + 58, 17, Math.PI, i % 2 ? 1 : -1, 26);
      add(x + (i % 2 ? 9 : -7), s.y + s.h * 0.75, 30);
    });
  } else {
    add(mx(0.8), me.b + 90, 60);
    add(width * 0.8, lead.y - 10, 50);
    add(width * 0.6, lead.b + 40, 40);
    // The space opposite each step is empty, so the cord swings out there and loops
    steps.forEach((s, i) => {
      const left = i % 2 === 0;
      const r = i === 3 ? width * 0.062 : width * 0.04;
      const x = left ? width * 0.7 : width * 0.31;
      const y = s.y + (i === 3 ? 120 : 84);
      loop(x, y, r, -Math.PI / 2, left ? 1 : -1, 24);
      add(left ? x + r * 0.9 : x - r * 0.9, y + r * 1.25, 40);
    });
  }

  // Websites: behind each clip, out the other side
  const v = [...document.querySelectorAll('.case video')].map(pageRect);
  const buildLead = pageRect($('.build .lead'));
  if (oneColumn) {
    // Down the margins, and across the page only behind the clips
    const last = steps[4];
    add(rim + 3, last.b + 40, 30);
    add(rim, buildLead.y, 30);
    v.forEach((c, i) => {
      const from = i % 2 ? width - rim : rim;
      const to = width - from;
      add(from, c.y - 10, -30);
      add(from, c.y + c.h * 0.2, -50);
      add(width / 2, c.y + c.h * 0.5, -80);
      add(to, c.y + c.h * 0.8, -50);
      add(to, c.b + 60, 24);
      if (v[i + 1]) add(to, (c.b + v[i + 1].y) / 2 + 40, 24);
    });
    add(width - rim, v[2].b + 400, 24);
  } else {
    const heading = pageRect($('.build h2'));
    const gutter = pageRect($('.nexus .case-text > div')).x - 44;
    add(width * 0.7, heading.y - 90, 30);
    add(width * 0.87, heading.y + heading.h * 0.4, 30);
    add(width * 0.93, buildLead.b - 10, 30);
    // Nexus: in at the right, behind the clip, out at the left, then along the gap under it
    add(v[0].r + width * 0.02, v[0].y + v[0].h * 0.2, -50);
    add(v[0].x + v[0].w * 0.6, v[0].y + v[0].h * 0.5, -80);
    add(v[0].x - width * 0.022, v[0].y + v[0].h * 0.78, -50);
    add(v[0].x + v[0].w * 0.05, v[0].b + 44, 30);
    add(gutter - 90, v[0].b + 54, 50);
    add(gutter, v[0].b + 150, 36);
    add(gutter + 6, v[0].b + 300, 36);
    // 3 Beans: behind the clip on the right
    add(width * 0.56, v[1].y - 110, 10);
    add(width * 0.65, v[1].y - 40, -55);
    add(v[1].x + v[1].w * 0.72, v[1].y + v[1].h * 0.4, -80);
    add(v[1].x + v[1].w * 0.2, v[1].b - v[1].h * 0.12, -80);
    add(v[1].x - width * 0.03, v[1].b + 36, -50);
    // DevHub: over the corner, behind the clip, then out above the text
    add(width * 0.2, v[2].y - 70, 20);
    add(v[2].x - width * 0.02, v[2].y + v[2].h * 0.3, -50);
    add(v[2].x + v[2].w * 0.4, v[2].y + v[2].h * 0.62, -80);
    add(v[2].r + width * 0.03, v[2].y + v[2].h * 0.2, -45);
    add(width * 0.8, v[2].y + 10, 40);
    add(width - 30, v[2].y + v[2].h * 0.4, 36);
    add(width - 34, v[2].b + 120, 36);
    add(width - 28, v[2].b + 330, 36);
  }

  // Reach: a dead straight run. Its length is the bar in the chart.
  const reach = pageRect($('.reach'));
  const bar = pageRect($('.scale'));
  const barY = bar.y + bar.h / 2;
  const h2 = pageRect($('.reach h2'));
  if (phone) {
    add(width - 9, reach.y - 40, 30);
    add(width - 10, h2.b - 20, 30);
    add(width * 0.82, barY - 44, 30);
    add(width * 0.4, barY - 38, 30);
    add(12, barY - 26, 28);
  } else {
    add(width * 0.93, reach.y + 60, 34);
    add(width * 0.84, h2.y + h2.h * 0.7, 40);
    add(width * 0.45, barY - 62, 36);
    add(bar.x - 6, barY - 52, 32);
    add(bar.x - 40, barY - 18, 30);
  }
  for (let i = 0; i <= 8; i++) add(bar.x + bar.w * (i / 8), barY, 30);

  // Writing: down the right side, then behind the ghostwriting panel
  const reachText = pageRect($('.reach-text'));
  const main = pageRect($('.post-main'));
  const ghost = pageRect($('.ghost'));
  const side = phone ? width - 9 : width - Math.max(30, width * 0.03);
  add(side, barY + (phone ? 40 : 60), 30);
  add(side - (phone ? 2 : 12), reachText.y + 40, 30);
  add(side, reachText.b + 60, 30);
  add(side - (phone ? 3 : 26), main.y - 60, 30);
  if (!phone) loop(width * 0.915, main.y + main.h * 0.55, 56, 0, 1, 24);
  add(side, ghost.y - 90, 20);
  add(ghost.r + (phone ? 4 : 24), ghost.y + ghost.h * 0.16, -50);
  add(ghost.r - 90, ghost.y + ghost.h * 0.42, -80);
  add(ghost.x + ghost.w * 0.4, ghost.y + ghost.h * 0.6, -80);
  add(phone ? 10 : ghost.x - width * 0.024, ghost.b - 30, -50);

  // Guides: a washing line that every cover hangs from
  const guideHeading = pageRect($('.guides h2'));
  const covers = [...document.querySelectorAll('.line li')].map(pageRect);
  add(phone ? 9 : width * 0.025, guideHeading.y, 30);
  if (phone) {
    const pin = (c, f = 0.5) => add(c.x + c.w * f, c.y + 9, 30);
    add(9, covers[0].y - 50, 30);
    pin(covers[0]);
    pin(covers[1]);
    add(width - 8, covers[1].y + 60, 30);
    add(width - 8, covers[1].b - 20, 30);
    add(width - 14, covers[3].y - 26, 30);
    pin(covers[3]);
    pin(covers[2]);
    add(8, covers[2].y + 60, 30);
    add(8, covers[2].b - 20, 30);
    add(14, covers[4].y - 22, 30);
    pin(covers[4]);
    add(width * 0.8, covers[4].y + 26, 30);
    add(width - 10, covers[4].y + 110, 30);
  } else {
    add(-60, covers[0].y - 70, 30);
    covers.forEach((c) => add(c.x + c.w / 2, c.y + 13, 30));
    add(width + 50, covers[4].y - 40, 30);
    add(width + 60, covers[4].b, 30);
  }

  // Experience, then an underline for the email address, where the needle rests
  const jobs = pageRect($('.jobs'));
  const contact = pageRect($('.contact h2'));
  const email = pageRect($('.email'));
  const under = email.b + (phone ? 12 : 20);
  add(side, jobs.y - (phone ? 90 : 190), 30);
  if (oneColumn) {
    add(width - rim, jobs.y + jobs.h * 0.5, 30);
    add(width - rim, contact.y - 60, 30);
    add(width - rim, email.y - 40, 30);
    add(width * 0.6, email.y - 26, 28);
    add(rim + 2, email.y + 4, 28);
  } else {
    add(width * 0.8, jobs.y - 70, 30);
    add(width * 0.685, jobs.y + 30, 30);
    add(width * 0.68, jobs.b - 60, 30);
    add(width * 0.88, contact.y - 40, 34);
    loop(width * 0.82, contact.y + contact.h * 0.62, 96, 0, 1, 24);
    add(width * 0.5, email.y - 34, 30);
    add(email.x - 20, email.y - 10, 30);
    add(email.x - 44, email.y + email.h * 0.6, 30);
  }
  const end = phone ? Math.min(email.w, width - 100) : email.w * 0.94;
  add(email.x + 4, under, 30);
  for (let i = 1; i <= 4; i++) add(email.x + end * (i / 4), under + Math.sin(i * 1.7) * 3, 30);

  return points;
}

/* ---------- 2. Cord ---------- */

// Distance from the centre of a three strand cord to its surface, at a given angle
function strandRadius(angle, R) {
  const third = (Math.PI * 2) / 3;
  const a = ((((angle + third / 2) % third) + third) % third) - third / 2;
  const d = 0.5 * R;
  const strand = 0.52 * R;
  return d * Math.cos(a) + Math.sqrt(Math.max(0, strand * strand - (d * Math.sin(a)) ** 2));
}

function buildCord(points, R) {
  // Page y runs down and 3D y runs up, so flip it here
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p.x, -p.y, p.z)), false, 'centripetal');
  curve.arcLengthDivisions = points.length * 40;
  const length = curve.getLength();
  const rings = Math.round(length / (R * 0.36));
  const sides = 24;
  const twist = (Math.PI * 2) / (R * 9);

  const centres = curve.getSpacedPoints(rings);
  const position = new Float32Array((rings + 1) * (sides + 1) * 3);
  const uv = new Float32Array((rings + 1) * (sides + 1) * 2);
  const colour = new Float32Array((rings + 1) * (sides + 1) * 3);
  const index = new Uint32Array(rings * sides * 6);
  const shadowPosition = new Float32Array((rings + 1) * 2 * 3);
  const shadowSide = new Float32Array((rings + 1) * 4);
  const shadowIndex = new Uint32Array(rings * 6);
  const lowest = new Float32Array(rings + 1); // furthest down the page the cord has been, per ring

  const tangent = new T.Vector3();
  const normal = new T.Vector3(0, 0, 1);
  const side = new T.Vector3();
  const step = length / rings;
  const inner = strandRadius(Math.PI / 3, R);
  const outer = strandRadius(0, R);
  let low = -Infinity;
  let sx = 0;
  let sy = 0;

  for (let i = 0; i <= rings; i++) {
    const c = centres[i];
    tangent.subVectors(centres[Math.min(i + 1, rings)], centres[Math.max(i - 1, 0)]).normalize();
    // Carry the previous normal along the curve, so the cord does not flip
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    side.crossVectors(tangent, normal);
    const spin = i * step * twist;

    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const r = strandRadius(a, R);
      const cos = Math.cos(a + spin) * r;
      const sin = Math.sin(a + spin) * r;
      const k = i * (sides + 1) + j;
      position[k * 3] = c.x + normal.x * cos + side.x * sin;
      position[k * 3 + 1] = c.y + normal.y * cos + side.y * sin;
      position[k * 3 + 2] = c.z + normal.z * cos + side.z * sin;
      uv[k * 2] = (i * step) / (R * 2.2);
      uv[k * 2 + 1] = (j / sides) * 3;
      // Darker in the grooves between strands
      const shade = 0.42 + 0.58 * ((r - inner) / (outer - inner)) ** 0.7;
      colour[k * 3] = colour[k * 3 + 1] = colour[k * 3 + 2] = shade;
      if (i < rings && j < sides) {
        const n = (i * sides + j) * 6;
        const below = k + sides + 1;
        index.set([k, below, k + 1, below, below + 1, k + 1], n);
      }
    }

    // A flat, soft strip for the shadow. It moves away from the cord as the cord rises.
    const height = Math.max(0, c.z) * 0.22 + R * 0.55;
    const wide = R * 1.7 + Math.max(0, c.z) * 0.12;
    // Turn the strip gradually, so tight loops do not fold it into sharp corners
    const ease = i ? 0.12 : 1;
    sx += (-tangent.y - sx) * ease;
    sy += (tangent.x - sy) * ease;
    for (let e = 0; e < 2; e++) {
      const s = e ? 1 : -1;
      shadowPosition[(i * 2 + e) * 3] = c.x + height * 0.5 + sx * wide * s;
      shadowPosition[(i * 2 + e) * 3 + 1] = c.y - height + sy * wide * s;
      shadowPosition[(i * 2 + e) * 3 + 2] = Math.min(c.z - R * 1.2, 4);
      shadowSide[(i * 2 + e) * 2] = s;
      shadowSide[(i * 2 + e) * 2 + 1] = i;
    }
    if (i < rings) shadowIndex.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);

    low = Math.max(low, -c.y);
    lowest[i] = low;
  }

  const cord = new T.BufferGeometry();
  cord.setAttribute('position', new T.BufferAttribute(position, 3));
  cord.setAttribute('uv', new T.BufferAttribute(uv, 2));
  cord.setAttribute('color', new T.BufferAttribute(colour, 3));
  cord.setIndex(new T.BufferAttribute(index, 1));
  cord.computeVertexNormals();

  const shadow = new T.BufferGeometry();
  shadow.setAttribute('position', new T.BufferAttribute(shadowPosition, 3));
  shadow.setAttribute('side', new T.BufferAttribute(shadowSide, 2));
  shadow.setIndex(new T.BufferAttribute(shadowIndex, 1));

  return { cord, shadow, centres, lowest, rings, sides, perRing: length / rings };
}

// Fine diagonal fibres, drawn once on a small canvas
function fibreTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const y = (i * 53) % 128;
    g.strokeStyle = `rgba(90, 0, 0, ${0.06 + ((i * 7) % 10) / 60})`;
    g.lineWidth = 1 + ((i * 3) % 4) * 0.6;
    for (const shift of [-128, 0, 128]) {
      g.beginPath();
      g.moveTo(-4, y + shift);
      g.lineTo(132, y + shift + 128);
      g.stroke();
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* ---------- Needle ---------- */

function buildNeedle(R) {
  const L = R * 11;
  const profile = [[0, 0], [0.05, 0.02], [0.16, 0.16], [0.3, 0.42], [0.36, 0.7], [0.34, 0.86], [0.22, 0.97], [0, 1]]
    .map(([r, y]) => new T.Vector2(r * R * 1.15, y * L));
  const group = new T.Group();
  const steel = new T.MeshStandardMaterial({ color: '#dfe5ee', metalness: 1, roughness: 0.2 });
  const body = new T.Mesh(new T.LatheGeometry(profile, 28), steel);
  const eye = new T.Mesh(new T.SphereGeometry(1, 20, 12), new T.MeshBasicMaterial({ color: '#1a2440' }));
  eye.scale.set(R * 0.16, L * 0.07, R * 0.5);
  eye.position.y = L * 0.84;
  body.position.y = eye.position.y = 0;
  eye.position.y = L * 0.84;
  group.add(body, eye);
  group.userData.length = L;
  return group;
}

// A tiny studio with bright panels, so the needle has something to reflect
function studio(renderer) {
  const room = new T.Scene();
  room.background = new T.Color('#68738a');
  const panel = (x, y, z, w, h, power) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(power, power, power), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(-4, 5, 5, 5, 3, 9);
  panel(6, 1, 3, 1.5, 6, 5);
  panel(0, -6, 2, 8, 2, 0.4);
  const maker = new T.PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  return map;
}

/* ---------- Start ---------- */

export async function startThread({ calm }) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  layer.append(renderer.domElement);
  document.documentElement.classList.add('has-thread');

  const scene = new T.Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new T.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  const sun = new T.DirectionalLight('#ffffff', 2.6);
  sun.position.set(-0.55, 0.8, 0.9);
  scene.add(sun, new T.HemisphereLight('#ffffff', '#8a94ab', 0.9));

  const cordMaterial = new T.MeshStandardMaterial({ color: RED, vertexColors: true, map: fibreTexture(), roughness: 0.62, metalness: 0 });
  const shadowMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { end: { value: 0 } },
    vertexShader: 'attribute vec2 side; varying vec2 s; void main(){ s = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float end; varying vec2 s; void main(){ float d = 1.0 - s.x * s.x; gl_FragColor = vec4(0.03, 0.06, 0.16, 0.34 * d * d * smoothstep(end, end - 14.0, s.y)); }',
  });
  const blocker = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });
  const photo = await new T.TextureLoader().loadAsync($('.me').currentSrc || $('.me').src);
  const photoBlocker = new T.MeshBasicMaterial({ map: photo, alphaTest: 0.5, colorWrite: false });

  let world = null; // everything that depends on the page size
  let head = 0; // how many rings are drawn so far
  let running = false;
  let size = '';

  function build() {
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    const phone = width <= 720;
    const R = phone ? 7.5 : Math.min(17, Math.max(11, width * 0.0105));

    if (world) {
      scene.remove(world.group);
      world.group.traverse((m) => m.geometry && m.geometry.dispose());
    }
    const share = world ? head / world.made.rings : 0;
    const made = buildCord(route(width), R);
    const group = new T.Group();

    const cord = new T.Mesh(made.cord, cordMaterial);
    const shadow = new T.Mesh(made.shadow, shadowMaterial);
    cord.frustumCulled = shadow.frustumCulled = false;
    shadow.renderOrder = 1;
    cord.renderOrder = 2;
    group.add(cord, shadow);

    document.querySelectorAll('[data-solid], .ghost, .me').forEach((element) => {
      const r = pageRect(element);
      const plane = new T.Mesh(new T.PlaneGeometry(r.w, r.h), element.matches('.me') ? photoBlocker : blocker);
      plane.position.set(r.x + r.w / 2, -(r.y + r.h / 2), 0);
      plane.renderOrder = 0;
      group.add(plane);
    });

    const needle = buildNeedle(R);
    needle.traverse((m) => { m.renderOrder = 3; });
    group.add(needle);
    scene.add(group);

    const over = Math.round(height * OVERSCAN);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 2 : 1.75));
    renderer.setSize(width, height + over * 2);
    camera.right = width;
    world = { made, group, cord, shadow, needle, over, width, height };
    head = share * made.rings;
    size = `${width}x${document.body.offsetHeight}`;
    if (calm) head = made.rings;
    wake();
  }

  // The needle should reach a point about two thirds down the screen
  function target() {
    const { made } = world;
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 40;
    if (bottom) return made.rings;
    const goal = scrollY + innerHeight * 0.7;
    let a = 0;
    let b = made.rings;
    while (a < b) {
      const mid = (a + b) >> 1;
      if (made.lowest[mid] < goal) a = mid + 1;
      else b = mid;
    }
    return a;
  }

  const direction = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);

  function draw() {
    const { made, cord, shadow, needle, over, height } = world;
    const ring = Math.max(1, Math.min(made.rings, Math.floor(head)));
    cord.geometry.setDrawRange(0, ring * made.sides * 6);
    shadow.geometry.setDrawRange(0, ring * 6);
    shadowMaterial.uniforms.end.value = ring;

    const tip = made.centres[ring];
    direction.subVectors(tip, made.centres[Math.max(0, ring - 6)]).normalize();
    needle.quaternion.setFromUnitVectors(up, direction.clone().negate());
    needle.position.copy(tip).addScaledVector(direction, needle.userData.length * 0.86);

    // Move the canvas and the camera together, so the cord never slides against the page
    const top = scrollY - over;
    renderer.domElement.style.transform = `translate3d(0, ${top}px, 0)`;
    camera.top = -top;
    camera.bottom = -(top + height + over * 2);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(50, now - (last || now - 16));
    last = now;
    const gap = target() - head;
    // The cord only ever grows. It eases towards the needle's target.
    if (gap > 0.5) head += Math.max(0.5, gap * (1 - Math.exp(-dt / 230)));
    draw();
    if (gap > 0.5 || now < awakeUntil) requestAnimationFrame(frame);
    else { running = false; last = 0; }
  }

  // Draw only while something is changing, to save battery
  let awakeUntil = 0;
  function wake() {
    awakeUntil = performance.now() + 250;
    if (!running && world) { running = true; requestAnimationFrame(frame); }
  }

  build();
  addEventListener('scroll', wake, { passive: true });

  // Rebuild when the layout really changes, not when a phone hides its address bar
  let timer = 0;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const now = `${document.documentElement.clientWidth}x${document.body.offsetHeight}`;
      if (now !== size || Math.abs(innerHeight - world.height) > 140) build();
    }, 160);
  }).observe(document.body);
  addEventListener('resize', wake);
}
