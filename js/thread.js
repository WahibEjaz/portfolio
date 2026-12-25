// The red thread.
//
// One real 3D cord runs down each page, connects its sections, and ends by pointing at the next page.
// How it works:
//   1. The route is a list of points measured from page elements. Each page has its own (see route()).
//      x and y are page pixels. z is depth: below 0 is behind the page, above 0 is in front.
//   2. The cord is a tube of three twisted strands built along that route.
//   3. Clips, panels and the photo card are copied into the 3D scene as invisible "blockers",
//      so the cord disappears behind them wherever z is below 0.
//   4. The canvas is a little taller than the screen and moves with the scroll,
//      which keeps the cord locked to the page.

import * as T from './three.js';

const RED = '#f22a1b';
const OVERSCAN = 0.3; // extra canvas above and below the screen, as a share of its height
const STRIP = 200; // the page is split into strips this tall, so only the cord near the screen is drawn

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
  const left = rim;
  const right = width - rim;
  const side = phone ? width - 9 : oneColumn ? width - 20 : width - Math.max(30, width * 0.03);
  const points = [];
  const add = (x, y, z = 30) => points.push(new T.Vector3(x, y, z));
  const box = (selector) => pageRect($(selector));
  const boxes = (selector) => [...document.querySelectorAll(selector)].map(pageRect);

  // A loop in the cord. turn is 1 for clockwise and -1 for the other way.
  const loop = (cx, cy, r, from, turn, z = 30) => {
    for (let i = 0; i <= 7; i++) {
      const a = from + turn * (i / 7) * Math.PI * 2;
      add(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.86, z + (i / 7) * 44);
    }
  };

  // Straight lines with small rounded corners, for the shapes drawn in .drawing
  const lines = (corners, z = 26) => {
    const curve = phone ? 13 : 24;
    const p = corners.map(([x, y]) => new T.Vector2(x, y));
    p.forEach((c, i) => {
      const depth = z + i * 5;
      if (i === 0 || i === p.length - 1) { add(c.x, c.y, depth); return; }
      const before = p[i - 1].clone().sub(c);
      const after = p[i + 1].clone().sub(c);
      const cut = Math.min(curve, before.length() / 3, after.length() / 3);
      before.setLength(cut).add(c);
      after.setLength(cut).add(c);
      add(before.x, before.y, depth - 1);
      add((before.x + after.x + c.x * 2) / 4, (before.y + after.y + c.y * 2) / 4, depth);
      add(after.x, after.y, depth + 1);
    });
  };

  // Separate strokes, sewn like stitches: between two strokes the cord goes under the page.
  // .drawing is solid (see data-solid), so the cord is hidden there.
  const stitch = (strokes) => {
    strokes.forEach((corners) => {
      const p = corners.map(([x, y]) => new T.Vector2(x, y));
      const near = (from, to, by) => to.clone().sub(from).setLength(by).add(from);
      const dive = phone ? 12 : 22;
      const first = near(p[0], p[1], dive);
      const last = near(p[p.length - 1], p[p.length - 2], dive);
      add(p[0].x, p[0].y, -16);
      add(first.x, first.y, 20);
      p.slice(1, -1).forEach((c, i) => {
        const a = near(c, p[i], dive);
        const b = near(c, p[i + 2], dive);
        add(a.x, a.y, 30);
        add((a.x + b.x + c.x * 2) / 4, (a.y + b.y + c.y * 2) / 4, 30);
        add(b.x, b.y, 30);
      });
      add(last.x, last.y, 20);
      add(p[p.length - 1].x, p[p.length - 1].y, -16);
    });
  };

  // Behind something solid, from one side to the other
  const behind = (b, from) => {
    const out = phone ? 6 : width * 0.022;
    const start = from === 'left' ? b.x - out : b.r + out;
    const end = from === 'left' ? b.r + out : b.x - out;
    add(start, b.y + b.h * 0.2, -50);
    add((start + end) / 2, b.y + b.h * 0.5, -80);
    add(end, b.y + b.h * 0.8, -50);
  };

  // The last stretch: around the link and under it. The needle rests there, pointing right.
  const finish = (selector, from = 'right') => {
    const link = box(selector);
    const block = $('.onward p') ? box('.onward p') : link;
    const under = link.b + (phone ? 10 : 16);
    if (oneColumn) {
      if (from === 'right') {
        add(right, block.y - 90);
        add(width * 0.62, block.y - 34, 28);
      }
      if (from === 'middle') add(width * 0.3, block.y - 34, 28);
      add(left + 2, block.y + 4, 28);
      add(left + 1, link.b - 12, 28);
    } else {
      if (from === 'right') add(width * 0.5, block.y - 40);
      else if (points.at(-1).x > link.x) add(link.x + 40, block.y - 50);
      if (from !== 'rim') add(link.x - 18, block.y - 12);
      add(link.x - 44, (block.y + link.b) / 2);
    }
    const end = Math.min(link.w * 0.94, width - link.x - (phone ? 90 : 170));
    add(link.x + 4, under);
    for (let i = 1; i <= 4; i++) add(link.x + end * (i / 4), under + Math.sin(i * 1.7) * 3);
  };

  // Each page opens with the thread drawing something in the empty box beside the heading
  const d = $('.drawing') && box('.drawing');
  const at = (x, y) => [d.x + d.w * x, d.y + d.h * y];

  const pages = {
    /* Home: from the empty card on the board, then through the parts below in whatever order they are */
    home() {
      const top = (selector) => box(selector).y;
      let at = 'left'; // the margin the cord is in
      const edge = (name) => (name === 'left' ? left : right);
      // Change margins in the empty band above a part
      const across = (to, y, words) => {
        if (at === to) return;
        const way = to === 'left' ? -1 : 1;
        const room = words - y; // from the crossing down to the heading under it
        add(edge(at), y - Math.min(phone ? 26 : 46, room + 6));
        add(edge(at) + way * width * 0.14, y + (phone ? 4 : 10));
        add(width * 0.5, y - 4);
        add(edge(to) - way * width * 0.14, y + 6);
        add(edge(to), y + Math.min(phone ? 34 : 60, room + 4));
        at = to;
      };
      // Behind a row of solid things, from this margin to the other one
      const behindRow = (row) => {
        const list = at === 'left' ? row : [...row].reverse();
        const way = at === 'left' ? 1 : -1;
        const y = list[0].y + list[0].h * 0.5;
        const near = (b) => (way > 0 ? b.x : b.r);
        const far = (b) => (way > 0 ? b.r : b.x);
        add(edge(at), y - (phone ? 50 : 90));
        list.forEach((b, i) => {
          const wave = (i % 2 ? 1 : -1) * (phone ? 5 : 14);
          add(near(b) + way * b.w * 0.2, y + wave, -40);
          add(far(b) - way * b.w * 0.2, y - wave, -40);
        });
        at = at === 'left' ? 'right' : 'left';
        add(edge(at), y + (phone ? 50 : 90));
      };

      // Measured from the board, because the card itself is still landing on it when the page opens
      const wall = box('.wall');
      const card = $('.blank');
      const blank = { x: wall.x + card.offsetLeft, y: wall.y + card.offsetTop, w: card.offsetWidth, h: card.offsetHeight };
      blank.b = blank.y + blank.h;
      const ask = box('.asking h2');
      add(blank.x + blank.w / 2, blank.b - 1, 20);
      add(blank.x + blank.w * 0.5, blank.b + (phone ? 10 : 34), 24);
      const start = top('.asking');
      if (!phone) {
        add(blank.x - width * 0.06, start + (ask.y - start) * 0.32);
        add(width * 0.2, start + (ask.y - start) * 0.5);
      } else {
        add(blank.x + blank.w * 0.3, start + 26);
      }
      add(left, ask.y + ask.h * 0.4);
      const tiles = boxes('.asker img');
      const across4 = Math.abs(tiles[0].y - tiles[3].y) < 10;
      if (across4) behindRow(tiles);
      else { behindRow(tiles.slice(0, 2)); behindRow(tiles.slice(2)); }

      const parts = {
        // The numbers are the same thread. It leaves the screen at the left edge, where the first number begins.
        projects(part) {
          const h = box('.projects h2');
          across('left', part.y + (h.y - part.y) * 0.45, h.y);
          const row = box('.posters');
          const one = box('.digit');
          add(left, h.b + 8);
          add(left - 3, one.y - 10);
          add(-30, one.y + one.h * 0.345, 24);
          add(-90, one.y + one.h * 0.36, -60);
          add(width + 90, row.b - 40, -60);
          add(width + 70, row.b + 4, 24);
          add(right, row.b + Math.min(phone ? 44 : 84, (part.b - row.b) * 0.5));
          at = 'right';
        },
        // Into the back of the megaphone, out of its mouth, and along the bar
        reach(part) {
          const h = box('.reach h2');
          const mega = box('.mega');
          const line = box('.scale');
          const y = line.y + line.h / 2;
          across('left', part.y + (h.y - part.y) * 0.5, h.y);
          add(left, h.b);
          add(left, mega.y + mega.h * 0.24);
          add(mega.x - (phone ? 1 : 16), y + mega.w * 0.05, 6);
          add(mega.x + mega.w * 0.14, y + mega.w * 0.085, -30);
          add(mega.x + mega.w * 0.5, y + mega.w * 0.04, -30);
          add(mega.x + mega.w * 0.8, y + 2, -6);
          add(mega.x + mega.w * 0.9, y, 26);
          for (let i = 0; i <= 8; i++) add(line.x + (line.w * i) / 8, y + Math.sin(i * 1.4) * (phone ? 1 : 2.5));
          const out = phone ? 10 : Math.min(26, (width - line.r) * 0.5);
          add(line.r + out, y + 22);
          add(phone ? right : line.r + out + 6, y + 80);
          add(right, box('.reach-text').y);
          add(right, part.b - 30);
          at = 'right';
        },
        trades(part) {
          const h = box('.trades h2');
          const cards = boxes('.trade');
          if (Math.abs(cards[0].y - cards[2].y) < 10) { add(edge(at), h.b); behindRow(cards); return; }
          add(edge(at), h.y);
          add(edge(at), part.b - 40);
        },
        record(part) {
          add(edge(at), part.y + part.h * 0.3);
          add(edge(at), part.b - 20);
        },
      };
      document.querySelectorAll('.flow > [data-part]').forEach((element) => parts[element.dataset.part](pageRect(element)));

      const end = box('.verdict h2 span');
      across('left', top('.verdict') + (end.y - top('.verdict')) * 0.5, end.y);
      finish('.verdict h2 span', 'rim');
    },

    /* About: behind the photo, then beside the tools */
    about() {
      const me = box('.card');
      const text = box('.about-text');
      const tools = box('.tools');
      if (phone) {
        add(width + 100, me.y + me.h * 0.05, -60);
        behind(me, 'right');
        add(left, me.b + 40);
        add(left, tools.b);
        finish('.onward a', 'left');
        return;
      }
      const gap = (me.r + text.x) / 2;
      const heading = box('.tools h2');
      add(-160, me.y + me.h * 0.1, -60);
      add(me.x - 26, me.y + me.h * 0.2, -60);
      add(me.x + me.w * 0.5, me.y + me.h * 0.42, -80);
      add(gap - 6, me.y + me.h * 0.62, -40);
      add(gap, me.y + me.h * 0.82, 20);
      if (oneColumn) {
        add(gap, tools.y - 40);
        add(gap + 70, tools.y + 34);
        add(width * 0.66, tools.y + 38);
        add(side - 16, tools.y + 56);
        add(side, heading.b);
      } else {
        add(gap + 4, tools.y + 10);
        add(width * 0.62, heading.y + heading.h * 0.4);
        loop(width * 0.8, heading.y + heading.h * 0.5, Math.min(84, width * 0.055), -Math.PI / 2, 1, 24);
        // Clear of the last column of tools before going down
        const edge = box('.tools ul').r + 24;
        if (edge > width * 0.92) add(Math.min(edge, side), heading.b + 24);
        else add(width * 0.93, heading.b + 90);
      }
      add(side, tools.b - 60);
      finish('.onward a');
    },

    /* Services: five loops for the five jobs */
    services() {
      add(width + 160, d.y + d.h * 0.5);
      add(d.r + 20, d.y + d.h * 0.72);
      for (let i = 0; i < 5; i++) {
        const big = i === 1; // the second job from the right is Build
        const r = d.w * (big ? 0.14 : 0.092);
        loop(d.r - d.w * (0.09 + i * 0.2), d.y + d.h * 0.72 - r * 0.86, r, Math.PI / 2, 1, 24);
      }
      if (phone || !oneColumn) add(d.x - (phone ? 6 : 30), d.y + d.h * 0.74);

      const clip = box('.offer video');
      const text = box('.offer-text');
      const panel = box('section.panel');
      const others = boxes('.others > div');
      if (oneColumn) {
        const low = Math.max(d.b, box('.intro-text').b);
        if (phone) add(left, d.b + 30);
        else {
          add(d.x - 14, d.y + d.h * 0.86);
          add(d.x - 34, low + 8);
          add(width * 0.3, low + 30);
          add(left, low + 56);
        }
        behind(clip, 'left');
        add(right, text.y);
        add(right, text.b);
        behind(panel, 'right');
        if (phone) add(left, others[0].y);
        else {
          const mid = (others[0].r + others[1].x) / 2;
          add(left + 30, panel.b + 26);
          add(mid - 40, others[0].y - 34);
          add(mid, others[0].y + 30);
          const end = Math.max(others[2].b, others[3].b);
          add(mid, end - 20);
          add(mid - 50, end + 32);
          add(width * 0.24, end + 36);
          add(left, end + 62);
        }
        if (phone) add(left, others[3].b);
        finish('.onward a', 'left');
        return;
      }
      add(width * 0.46, d.b + 30);
      add(clip.r + width * 0.03, clip.y - 24, 0);
      behind(clip, 'right');
      add(clip.x - 26, clip.b + 50, -20);
      behind(panel, 'left');
      const mid = width / 2;
      const r = Math.min(70, width * 0.045);
      add(width * 0.8, panel.b + 60);
      add(mid + 40, others[0].y + 4);
      loop(mid, others[0].y + others[0].h * 0.55, r, -Math.PI / 2, -1, 24);
      add(mid - r * 0.8, (others[0].b + others[2].y) / 2);
      loop(mid, others[2].y + others[2].h * 0.5, r, -Math.PI / 2, 1, 24);
      add(mid + r * 0.6, others[2].b + 30);
      finish('.onward a', 'right');
    },

    /* Projects: one line that reads < / > */
    projects() {
      add(width + 160, d.y + d.h * 0.02);
      add(...at(1.02, 0.03));
      add(...at(0.93, 0.05), -20);
      stitch([
        [at(0.73, 0.16), at(0.98, 0.5), at(0.73, 0.84)],
        [at(0.41, 0.97), at(0.59, 0.03)],
        [at(0.27, 0.16), at(0.02, 0.5), at(0.27, 0.84)],
      ]);
      add(...at(0.5, 0.9), -60);
      add(...at(0.84, 0.9), -24);
      add(...at(0.93, 1.0), 14);
      const v = boxes('.case video');
      if (oneColumn) {
        add(right, Math.min(d.b + 60, v[0].y - 20));
        v.forEach((c, i) => {
          const from = i % 2 ? 'left' : 'right';
          behind(c, from);
          const to = from === 'right' ? left : right;
          add(to, c.b + 60, 24);
          if (v[i + 1]) add(to, (c.b + v[i + 1].y) / 2 + 40, 24);
        });
        const last = v.length % 2 ? 'left' : 'right';
        add(last === 'left' ? left : right, box('.university').b);
        finish('.onward a', last);
        return;
      }
      const text = box('.nexus .case-text');
      const gutter = box('.nexus .case-text > div').x - 44;
      add(v[0].r + width * 0.012, v[0].y - 24, 0);
      // Nexus: in at the right, behind the clip, out at the left, then along the gap under it
      behind(v[0], 'right');
      add(v[0].x + v[0].w * 0.05, v[0].b + 44);
      add(gutter - 90, v[0].b + 54, 50);
      add(gutter, v[0].b + 150, 36);
      add(gutter + 4, text.y + text.h * 0.62, 36);
      add(gutter + 14, text.b + 14, 36);
      // 3 Beans: behind the clip on the right
      add(width * 0.54, v[1].y - 84, 10);
      add(width * 0.65, v[1].y - 40, -55);
      add(v[1].x + v[1].w * 0.72, v[1].y + v[1].h * 0.4, -80);
      add(v[1].x + v[1].w * 0.2, v[1].b - v[1].h * 0.12, -80);
      add(v[1].x - width * 0.03, v[1].b + 36, -50);
      // DevHub: over the corner, behind the clip, then out above the text
      add(width * 0.2, v[2].y - 70, 20);
      add(v[2].x - width * 0.02, v[2].y + v[2].h * 0.3, -50);
      add(v[2].x + v[2].w * 0.4, v[2].y + v[2].h * 0.62, -80);
      add(v[2].r + width * 0.03, v[2].y + v[2].h * 0.2, -45);
      const beside = box('.devhub .case-text');
      if (beside.y < v[2].y + v[2].h * 0.36) {
        // The text is as tall as the clip, so go up between them and over the heading
        add(v[2].r + width * 0.028, beside.y + 24, 20);
        add(v[2].r + width * 0.032, beside.y - 20, 30);
        add(v[2].r + width * 0.075, beside.y - 44, 40);
        add(width * 0.76, beside.y - 42, 40);
        add(side, beside.y + 50, 36);
      } else add(width * 0.8, v[2].y + 10, 40);
      add(side, v[2].y + v[2].h * 0.4, 36);
      // Multicart: in behind the top corner of the clip and out under it, like the cable of a controller
      add(side, v[3].y - 110, 36);
      add(v[3].x + v[3].w * 0.86, v[3].y - 44, 0);
      add(v[3].x + v[3].w * 0.6, v[3].y + v[3].h * 0.35, -80);
      add(v[3].x + v[3].w * 0.7, v[3].b - v[3].h * 0.1, -80);
      add(v[3].x + v[3].w * 0.86, v[3].b + 40, 0);
      add(side, v[3].b + 110, 36);
      add(side, box('.more').b, 36);
      add(side - 14, box('.university .lead').b, 36);
      add(side, box('.university').b - 60, 36);
      finish('.onward a');
    },

    /* Experience: a staircase, then a loop at every job */
    experience() {
      const stairs = [[width + 160, d.y + d.h * 0.06], at(0.78, 0.06)];
      for (let i = 1; i <= 3; i++) stairs.push(at(1.04 - i * 0.26, 0.06 + i * 0.29), at(0.78 - i * 0.26, 0.06 + i * 0.29));
      stairs[1] = at(0.78, 0.06);
      stairs[2] = at(0.78, 0.35);
      stairs[3] = at(0.52, 0.35);
      stairs[4] = at(0.52, 0.64);
      stairs[5] = at(0.26, 0.64);
      stairs[6] = at(0.26, 0.93);
      stairs[7] = at(0.02, 0.93);
      lines(stairs);
      const list = box('.timeline');
      const jobs = boxes('.timeline li');
      const r = phone ? 15 : Math.min(54, width * 0.035);
      const x = phone ? list.x + 16 : list.x + width * 0.04;
      if (!phone) {
        // Down past the buttons first, then left
        const low = box('.intro-text').b;
        if (low > d.b - 40) add(d.x - 12, low + 4);
        add(width * 0.3, list.y - 70);
      }
      jobs.forEach((job, i) => {
        add(x - r * 0.4, job.y - (phone ? 18 : 26));
        loop(x, job.y + (phone ? 20 : 26), r, -Math.PI / 2, i % 2 ? 1 : -1, 24);
        add(x + (i % 2 ? r : -r) * 0.5, job.y + Math.max(job.h * 0.7, r + 34));
      });
      const heading = box('.certificates h2');
      const cards = boxes('.certificates li');
      if (oneColumn) {
        add(left, heading.y - 20);
        add(left, cards[4].b);
        finish('.onward a', 'left');
        return;
      }
      // Two rows of cards, threaded like beads: right to left, then left to right
      const row = (list, y) => {
        list.forEach((c, i) => {
          const next = list[i + 1];
          add(c.x + c.w / 2, y, -80);
          if (next) add(c.x < next.x ? (c.r + next.x) / 2 : (next.r + c.x) / 2, y + 8, -30);
        });
      };
      const y1 = cards[0].y + cards[0].h * 0.4;
      const y2 = cards[2].y + cards[2].h * 0.45;
      add(width * 0.3, heading.y - 44);
      add(width * 0.84, heading.y - 10);
      add(side, heading.b + 30);
      add(cards[1].r + width * 0.022, y1, -40);
      row([cards[1], cards[0]], y1);
      add(cards[0].x - width * 0.02, y1 + 30, -50);
      add(left, (cards[0].b + cards[2].y) / 2, 10);
      add(cards[2].x - width * 0.012, y2, -40);
      row([cards[2], cards[3], cards[4]], y2);
      add(cards[4].r + width * 0.02, y2 + 30, -50);
      add(side, cards[4].b + 40, 20);
      finish('.onward a');
    },

    /* Blog: a line of handwriting with a stroke under it */
    blog() {
      const base = d.y + d.h * 0.66;
      add(width + 160, base - d.h * 0.2);
      add(d.r + 24, base);
      // Letters lean right, so the top of each loop sits right of its foot
      [0.2, 0.2, 0.52, 0.2, 0.36, 0.2, 0.58].forEach((tall, i) => {
        const foot = d.r - d.w * (0.06 + i * 0.137);
        const h = d.h * tall;
        const half = d.w * 0.042;
        const z = 24 + i;
        add(foot, base, z);
        add(foot - half * 0.9, base - h * 0.42, z + 10);
        add(foot + half * 0.2 + h * 0.1, base - h, z + 18);
        add(foot + half * 1.25 + h * 0.06, base - h * 0.62, z + 24);
        add(foot - half * 0.5, base - h * 0.06, z + 30);
      });
      add(d.x - d.w * 0.01, base + d.h * 0.1, 40);
      add(d.x + d.w * 0.12, base + d.h * 0.24, 44);
      add(d.x + d.w * 0.6, base + d.h * 0.2, 44);
      add(d.r, base + d.h * 0.26, 40);
      const panel = box('.lead-article');
      const list = box('.articles');
      add(side, panel.y - 40, 10);
      behind(panel, 'right');
      add(left, list.y);
      add(left, list.b);
      finish('.onward a', 'left');
    },

    /* Guides: a washing line that every cover hangs from */
    guides() {
      const covers = boxes('.line li');
      if (phone) {
        const pin = (c, f = 0.5) => add(c.x + c.w * f, c.y + 9);
        add(-60, covers[0].y - 70);
        add(20, covers[0].y - 34);
        pin(covers[0]);
        pin(covers[1]);
        add(width - 8, covers[1].y + 60);
        add(width - 8, covers[1].b - 20);
        add(width - 14, covers[3].y - 26);
        pin(covers[3]);
        pin(covers[2]);
        add(8, covers[2].y + 60);
        add(8, covers[2].b - 20);
        add(14, covers[4].y - 22);
        pin(covers[4]);
        add(width * 0.8, covers[4].y + 26);
        add(right, covers[4].y + 110);
      } else {
        add(-60, covers[0].y - 70);
        covers.forEach((c) => add(c.x + c.w / 2, c.y + 13));
        add(width + 50, covers[4].y - 40);
        add(width + 60, covers[4].b);
        add(width * 0.93, covers[4].b + 110);
        if (!oneColumn) loop(width * 0.8, covers[4].b + 190, Math.min(80, width * 0.05), 0, 1, 24);
      }
      finish('.onward a');
    },

    /* Contact: an envelope, then the line under the address */
    contact() {
      lines([[width + 160, d.y - 10], at(0.93, 0.08), at(0.5, 0.56), at(0.07, 0.08), at(0.07, 0.92), at(0.93, 0.92), at(0.93, 0.08), at(0.07, 0.08), [d.x - (phone ? 12 : 34), d.y + d.h * 0.3]]);
      if (phone) add(left, d.b);
      else add(d.x - (oneColumn ? 26 : 50), d.b - 10);
      finish('.email', phone ? 'left' : oneColumn ? 'middle' : 'right');
    },

    /* Page not found: a tangle */
    lost() {
      add(width + 160, d.y + d.h * 0.12);
      for (let i = 0; i <= 40; i++) {
        const t = 0.55 + (i / 40) * Math.PI * 2;
        add(...at(0.5 + Math.cos(t * 3) * 0.42, 0.5 + Math.sin(t * 4) * 0.42), 24 + Math.sin(t * 7) * 34);
      }
      finish('.onward a', oneColumn ? 'left' : 'right');
    },

    /* Articles: down the margin, so nothing crosses the reading */
    article() {
      const article = box('article');
      if (oneColumn) {
        add(width + 70, article.y + 12);
        add(width + 26, article.y + 22);
        add(width + 2, article.y + 60);
        add(side, article.y + 120);
        add(side, article.y + 210);
        add(side, article.y + 330);
      } else {
        add(width + 120, article.y + 20);
        add(side, article.y + 110);
      }
      if (!oneColumn) loop(width * 0.92, article.y + 260, Math.min(64, width * 0.04), 0, 1, 24);
      add(side, article.y + article.h * 0.6);
      add(side - (phone ? 1 : 16), article.b - 40);
      finish('.onward a');
    },
  };

  pages[document.body.dataset.page]();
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
  const sides = R < 5 ? 15 : 21; // a thin cord on a phone needs fewer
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

  // For every strip of the page: the first and last ring in it. draw() uses this to skip what is off screen.
  const strips = [];
  centres.forEach((c, i) => {
    const n = Math.max(0, Math.floor(-c.y / STRIP));
    strips[n] ??= [i, i];
    strips[n][1] = i;
  });

  return { cord, shadow, centres, lowest, strips, rings, sides, perRing: length / rings };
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
  const L = R * 13;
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
    fragmentShader: 'uniform float end; varying vec2 s; void main(){ float d = 1.0 - s.x * s.x; gl_FragColor = vec4(0.008, 0.015, 0.04, 0.6 * d * d * smoothstep(end, end - 14.0, s.y)); }',
  });
  const blocker = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide });

  let world = null; // everything that depends on the page size
  let head = 0; // how many rings are drawn so far
  let running = false;
  let size = '';
  const builders = []; // other modules that draw in this scene, see js/board.js
  const tickers = [];

  function build() {
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    const phone = width <= 720;
    const R = phone ? 4 : Math.min(7.8, Math.max(5.6, width * 0.0046)); // half the cord's width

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

    const solids = new Map();
    document.querySelectorAll('[data-solid]').forEach((element) => {
      const r = pageRect(element);
      const plane = new T.Mesh(new T.PlaneGeometry(r.w, r.h), blocker);
      plane.position.set(r.x + r.w / 2, -(r.y + r.h / 2), 0);
      plane.renderOrder = 0;
      group.add(plane);
      solids.set(element, plane);
    });

    const needle = buildNeedle(R);
    needle.traverse((m) => { m.renderOrder = 3; });
    group.add(needle);
    scene.add(group);

    const over = Math.round(height * OVERSCAN);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 2 : 1.75));
    renderer.setSize(width, height + over * 2);
    camera.right = width;
    world = { made, group, cord, shadow, needle, over, width, height, solids, R };
    head = share * made.rings;
    size = `${width}x${document.body.offsetHeight}`;
    if (calm) head = made.rings;
    builders.forEach((fn) => fn(world));
    wake();
  }

  // The needle should reach a point about two thirds down the screen
  function target() {
    const { made } = world;
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 40;
    if (bottom) return made.rings;
    // A drawing at the top of a page is finished before anyone scrolls
    const opening = scrollY < 8 && $('.drawing') ? Math.min(innerHeight, pageRect($('.drawing')).b) : 0;
    const goal = Math.max(opening, scrollY + innerHeight * 0.7);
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
    cord.visible = shadow.visible = needle.visible = ring > 3;
    const top = scrollY - over;
    let from = ring;
    let to = 0;
    for (let n = Math.max(0, Math.floor(top / STRIP) - 1); n <= (top + height + over * 2) / STRIP + 1; n++) {
      if (!made.strips[n]) continue;
      from = Math.min(from, made.strips[n][0]);
      to = Math.max(to, made.strips[n][1] + 1);
    }
    const count = Math.max(0, Math.min(to, ring) - from);
    cord.geometry.setDrawRange(from * made.sides * 6, count * made.sides * 6);
    shadow.geometry.setDrawRange(from * 6, count * 6);
    shadowMaterial.uniforms.end.value = ring;

    const tip = made.centres[ring];
    direction.subVectors(tip, made.centres[Math.max(0, ring - 6)]).normalize();
    needle.quaternion.setFromUnitVectors(up, direction.clone().negate());
    needle.position.copy(tip).addScaledVector(direction, needle.userData.length * 0.86);

    // Move the canvas and the camera together, so the cord never slides against the page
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
    // It has a top speed while the page is still, so the opening drawing can be watched.
    if (gap > 0.5) {
      const step = Math.max(0.5, gap * (1 - Math.exp(-dt / 230)));
      const limit = scrollY < 8 ? (dt * 1.9) / world.made.perRing : Infinity;
      head = Math.min(head + Math.min(step, limit), world.made.rings);
    }
    let moving = false;
    tickers.forEach((fn) => { if (fn(dt)) moving = true; });
    draw();
    if (gap > 0.5 || moving || now < awakeUntil) requestAnimationFrame(frame);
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

  return {
    T, scene, cordMaterial, shadowMaterial, strandRadius, wake, rebuild: build,
    onBuild(fn) { builders.push(fn); fn(world); },
    onFrame(fn) { tickers.push(fn); wake(); },
    // Something solid was moved by hand
    moveSolid(element, r) {
      const plane = world.solids.get(element);
      if (!plane) return;
      plane.position.set(r.x + r.w / 2, -(r.y + r.h / 2), 0);
      plane.scale.set(r.w / plane.geometry.parameters.width, r.h / plane.geometry.parameters.height, 1);
    },
    // An invisible sheet that hides whatever is deeper than it
    sheet() {
      const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), blocker);
      mesh.renderOrder = 0;
      scene.add(mesh);
      return mesh;
    },
  };
}
