// ---------- The Green Dolphin Motel: a musty old seaside motel, two storeys of six rooms and an office ----------
// Placed from the World Builder as one thing ('motel'), which main.js sets out with everything in LAYOUT (motelSite()):
//   motel      the building: rooms behind a sidewalk and a balcony that turns the corner to the stairs at one end, the office with its folded roof at the other
//   the lot (lotGeometry), draped over the ground, with a stall for every room and a parking stone in each
//   one-piece things: parking stones, two vending machines and a bench (TYPES in main.js)
// Its neon sign on a tall post is an item of its own ('motelsign'), placed separately.
// Everything is in metres, y up, the front +z, x along the building.
import * as THREE from 'three';
import { SHAPES } from './destruct.js';
import { Builder, tube } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const tone = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (i, k = 0) => { const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
const cloud = (x, y, z = 0) => .5 + .22 * Math.sin(x * 2.1 + z * 1.7 + 1.3 * Math.sin(y * 1.9)) + .17 * Math.sin(y * 3.7 - x * 2.9 + z) + .11 * Math.sin(z * 6.1 + x * 5.3 + y * 7.9);
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const as = (c) => (Array.isArray(c) ? c : tone(c));

const PINK = 0xf3bcc3, TEAL = 0x7fa9a3, CREAM = 0xd9d0bd, BRICK = 0xa9715f, CONCRETE = 0x98928a, STEEL = 0x8f8d86, RUST = 0x7d4a2c, GRIME = 0x5d5148;
const NEON_GREEN = [.45, 6.5, 1.5], NEON_PINK = [7, 1.1, 2.6];

// ---- drawing ----
// a quad with a colour at each corner
function soft(b, P, C, out) {
  const n = V(0, 0, 0).crossVectors(P[1].clone().sub(P[0]), P[2].clone().sub(P[0])), order = n.dot(out) < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
  for (const i of order) { b.pos.push(P[i].x, P[i].y, P[i].z); b.col.push(...C[i]); }
}
function box(b, c, [x, y, z], [w, h, d], skip = '') {
  const t = as(c), P = (i, j, k) => V(x + i * w / 2, y + j * h / 2, z + k * d / 2);
  for (const s of [-1, 1]) {
    const n = s < 0 ? '-' : '+';
    if (!skip.includes(n + 'x')) b.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), t, V(s, 0, 0));
    if (!skip.includes(n + 'y')) b.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), t, V(0, s, 0));
    if (!skip.includes(n + 'z')) b.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), t, V(0, 0, s));
  }
}
function flat(b, pts, c, z, s = 1) {   // an outline filled in, facing s along z
  const P = pts.map(([x, y]) => new THREE.Vector2(x, y));
  for (const f of THREE.ShapeUtils.triangulateShape(P, [])) b.tri(...f.map((i) => V(P[i].x, P[i].y, z)), as(c), V(0, 0, s));
}
function slab(b, pts, z0, z1, front, side, back = front) {   // an outline with thickness
  flat(b, pts, front, z1, 1); flat(b, pts, back, z0, -1);
  const turn = Math.sign(THREE.ShapeUtils.area(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; b.quad(V(...p, z0), V(...q, z0), V(...q, z1), V(...p, z1), as(side), V((q[1] - p[1]) * turn, (p[0] - q[0]) * turn, 0)); });
}
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const circle = (r, n, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU)]);
// a finished piece: its shape squeezed into the unit box, with the size it had and where its middle was. base: the piece's own colour, taken back out
function piece(b, base = 0xffffff) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], c = tone(base);
  b.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  const size = lo.map((v, i) => hi[i] - v), at = lo.map((v, i) => (hi[i] + v) / 2);
  b.pos = b.pos.map((v, i) => (v - at[i % 3]) / size[i % 3]);
  b.col = b.col.map((v, i) => v / c[i % 3]);
  return { g: b.geometry(), size, at };
}
function add(geo, fill, made) { const g = made.g || made; SHAPES.push({ geo, base: geo, fill, make: () => g }); return made; }

// ---- lettering in single strokes, for neon and small signs: each letter in a box 1 high ----
const curve = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const STROKES = {
  A: [[[0, 0], [.31, 1], [.62, 0]], [[.12, .36], [.5, .36]]], C: [curve(.34, .5, .34, .5, 45, 315, 9)], D: [[[0, 0], [0, 1], [.28, 1], ...curve(.28, .5, .34, .5, 75, -75, 6), [.28, 0], [0, 0]]],
  E: [[[.52, 1], [0, 1], [0, 0], [.52, 0]], [[0, .52], [.44, .52]]], F: [[[.52, 1], [0, 1], [0, 0]], [[0, .52], [.42, .52]]],
  G: [[...curve(.34, .5, .34, .5, 45, 330, 9), [.64, .46], [.38, .46]]], H: [[[0, 0], [0, 1]], [[.58, 0], [.58, 1]], [[0, .52], [.58, .52]]], I: [[[0, 0], [0, 1]]],
  K: [[[0, 0], [0, 1]], [[.55, 1], [0, .42]], [[.2, .62], [.58, 0]]], L: [[[0, 1], [0, 0], [.48, 0]]], N: [[[0, 0], [0, 1], [.58, 0], [.58, 1]]], O: [curve(.35, .5, .35, .5, 90, 450, 12)],
  P: [[[0, 0], [0, 1], [.32, 1], ...curve(.32, .74, .24, .26, 70, -70, 4), [.32, .48], [0, .48]]], R: [[[0, 0], [0, 1], [.32, 1], ...curve(.32, .75, .24, .25, 70, -70, 4), [.32, .5], [0, .5]], [[.3, .5], [.58, 0]]],
  S: [[...curve(.28, .75, .27, .25, 30, 270, 7), ...curve(.28, .25, .27, .25, 90, -150, 7)]], T: [[[0, 1], [.6, 1]], [[.3, 1], [.3, 0]]], V: [[[0, 1], [.3, 0], [.6, 1]]], Y: [[[0, 1], [.3, .5], [.6, 1]], [[.3, .5], [.3, 0]]],
};
const wide = (ch) => Math.max(...STROKES[ch].flat().map((p) => p[0]));
// a word as lines of points, `h` high, from x to x + w
function lines(word, x, y, w, h) {
  const total = [...word].reduce((s, ch) => s + wide(ch), 0), gap = (w / h - total) / Math.max(1, word.length - 1), out = [];
  let u = 0;
  for (const ch of word) { for (const s of STROKES[ch]) out.push(s.map(([p, q]) => [x + (u + p) * h, y + q * h])); u += wide(ch) + gap; }
  return out;
}
// painted strokes: strips `w` wide with their joints filled
function paint(b, strokes, w, c, z, s = 1) {
  for (const pts of strokes) for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1], [u, v] = pts[i], l = Math.hypot(u - x, v - y) || 1, dx = (u - x) / l * w / 2, dy = (v - y) / l * w / 2;
    flat(b, [[x - dx - dy, y - dy + dx], [x - dx + dy, y - dy - dx], [u + dx + dy, v + dy - dx], [u + dx - dy, v + dy + dx]], c, z + s * i % 2 * .0004, s);
  }
}
const glow = (b, pts, r, c, z) => tube(b, pts.map(([x, y]) => V(x, y, z)), { sides: 4, radius: () => r, tone: () => c, capTone: c });
// the same, for a letter: a new tube at each sharp turn (one tube folded back on itself comes out flat)
function neon(b, pts, r, c, z) {
  let run = [pts[0]];
  pts.slice(1).forEach((p, i) => { run.push(p); const n = pts[i + 2]; if (!n || (p[0] - pts[i][0]) * (n[0] - p[0]) + (p[1] - pts[i][1]) * (n[1] - p[1]) < .02 * Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) * Math.hypot(n[0] - p[0], n[1] - p[1])) { glow(b, run, r, c, z); run = [p]; } });
}

export { turned, V, tone, blend, hash, cloud, step, soft, box, flat, slab, rect, circle, piece, lines, paint, glow, neon, curve, add as addShape };   // (diner.js draws with these too)

// ---------- The building's measurements ----------
const BAY = 4.8, BAYS = 6, X0 = -17.6, X1 = X0 + BAY * BAYS, XE = X1 + 6.4;   // the rooms from X0 to X1, the office on to XE
const ZF = 3.2, ZB = -3, T = .14, WALK = 4.7;                                 // the front and back walls' middles, how thick they are, the balcony's edge
const LEVELS = [[.16, 2.86], [3.04, 5.66]];                                    // each storey, floor to ceiling
const ROOF = 5.66, RISES = 16, RUN = .3;
const XO = X0 - (WALK - ZF - T / 2), LAND = -1.85, STAIR = [XO - 1.27, XO - .1];   // the balcony's outer edge down the end wall; where the stairs come up to their landing, beside it at the back; the stairs' two sides
const WIN = [.45, 2.45], DOOR = [2.95, 3.95], SILL = .75, HEAD = 2.1;          // along a bay, and up from its floor

// ---------- Walls ----------
// Pink stucco faded nearly white in the sun. top: rust and damp run down it from the slab above; low: splashed dirt and damp creep up from its foot.
function stucco(kind, k) {
  const b = new Builder(), nx = 7, ny = 5, damp = [.72, .6, .5], rusty = [.68, .44, .3], pale = [1.1, 1.13, 1.12];
  const at = (x, y) => {
    let c = blend([1, 1, 1], pale, step(.45, .75, cloud(x * 3 + k * 5, y * 2.3, k)));
    if (kind === 'top') { const run = hash(Math.round((x + .5) * nx) + k * 9, 3); c = blend(c, run > .8 ? rusty : damp, (run > .55 ? .55 : .16) * step(.5 - run * .85, .5, y)); }
    if (kind === 'low') c = blend(c, damp, .8 * step(-.02, -.5, y + .22 * (hash(Math.round((x + .5) * nx) + k * 7, 5) - .5)));
    return c;
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u / nx - .5, v / ny - .5]);
    soft(b, q.map(([x, y]) => V(x, y, .5)), q.map((p) => at(...p)), V(0, 0, 1));
  }
  box(b, [.86, .84, .82], [0, 0, 0], [1, 1, 1], '+z');
  return b.geometry();
}
for (const kind of ['top', 'low']) for (let k = 0; k < 2; k++) add('motel' + kind + k, 1, stucco(kind, k));

// Old brick, for the office: a panel of courses, each brick its own tone, the mortar a little behind.
function bricks() {
  const b = new Builder(), rows = 16, cols = 5;
  box(b, [1.12, 1.24, 1.26], [0, 0, -.04], [1, 1, .92]);
  for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) {
    const x0 = Math.max(-.5, (i - (j % 2 ? .5 : 0)) / cols - .5 + .009), x1 = Math.min(.5, (i + 1 - (j % 2 ? .5 : 0)) / cols - .5 - .009);
    if (x1 - x0 < .02) continue;
    const y0 = j / rows - .5 + .009, y1 = (j + 1) / rows - .5 - .009, h = hash(i + j * 7, 2), k = (.78 + .42 * h) * (j < 2 ? .75 : 1);
    b.quad(V(x0, y0, .5), V(x1, y0, .5), V(x1, y1, .5), V(x0, y1, .5), h > .9 ? [.6, .62, .66] : [k, k * (.94 + .1 * hash(i, j)), k * .96], V(0, 0, 1));
  }
  return b.geometry();
}
add('motelBrick', 1, bricks());

// A screen of pierced concrete blocks, a diamond through each one.
const SCREEN = [1.44, 2.52, .14];
function screen() {
  const b = new Builder(), S = .36, nx = 4, ny = 7;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const cx = (i + .5 - nx / 2) * S, cy = (j + .5 - ny / 2) * S, r = .135, z = SCREEN[2] / 2, t = tone(CREAM, (.84 + .2 * hash(i, j)) * (j ? 1 : .8)), dark = t.map((v) => v * .55);
    const D = [[r, 0], [0, r], [-r, 0], [0, -r]], C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [u * S / 2, v * S / 2]);
    for (let q = 0; q < 4; q++) {
      const d0 = D[q], d1 = D[(q + 1) % 4], c0 = C[q], cp = C[(q + 3) % 4], P = ([x, y], w) => V(cx + x, cy + y, w);
      for (const s of [-1, 1]) { b.tri(P(d0, s * z), P(d1, s * z), P(c0, s * z), t, V(0, 0, s)); b.tri(P(d0, s * z), P(c0, s * z), P(cp, s * z), t, V(0, 0, s)); }
      b.quad(P(d0, -z), P(d1, -z), P(d1, z), P(d0, z), dark, V(-d0[0] - d1[0], -d0[1] - d1[1], 0));
    }
  }
  box(b, tone(CREAM, .8), [0, 0, 0], SCREEN, '-z+z');
  return piece(b);
}
add('motelScreen', .6, screen());

// ---------- Windows and doors ----------
// A sliding window in a dull aluminium frame, the curtains hanging inside: folds of old cloth, sun-rotted and stained along the hem.
// look: [the cloth, how far the left and right curtains reach (0..1), a hook gone (that end sags), what's behind them]
const CURTAINS = [[0xb59a62, .5, .47, 0, 0x2a2521], [0x8f8a66, .33, .5, 0, 0x27231f], [0xa3724b, .5, .44, 1, 0x2a2521], [0xb9a887, .46, .4, 0, 0xc98f3f]];
const WINDOW = [WIN[1] - WIN[0], HEAD - SILL, .2];
function curtained([cloth, left, right, sag, behind], k) {
  const b = new Builder(), [w, h] = WINDOW, F = .065, iw = w - 2 * F, ih = h - 2 * F, C = tone(cloth);
  box(b, 0x4a4540, [0, 0, -.095], [w, h, .01], '+z');
  flat(b, rect(-w / 2, -h / 2, w / 2, h / 2), behind, -.09);
  for (const [side, reach] of [[-1, left], [1, right]]) {
    const n = Math.round(reach * 20), span = reach * iw, edge = side * iw / 2, hang = (i) => (sag && side > 0 ? .3 * step(n * .45, n, i) : 0);   // (the sagging end is the one nearest the middle)
    for (let i = 0; i < n; i++) {
      const x = (j) => edge - side * span * (j / n + .012 * Math.sin(j * 5 + k)), z = (j) => (j % 2 ? -.012 : -.062), light = i % 2 ? .72 : 1.06, y1 = (j) => ih / 2 - hang(j), y0 = (j) => -ih / 2 + .05 + .035 * hash(j, k + 4);
      const ym = (j) => y0(j) + .12 + .2 * hash(j, k + 9), fade = 1 + .16 * hash(i, k), top = C.map((v) => v * light * fade), hem = blend(top, tone(0x54432f), .55);
      const row = (ya, yb, c0, c1) => soft(b, [V(x(i), ya(i), z(i)), V(x(i + 1), ya(i + 1), z(i + 1)), V(x(i + 1), yb(i + 1), z(i + 1)), V(x(i), yb(i), z(i))], [c0, c0, c1, c1], V(0, 0, 1));
      row(y0, ym, hem, top); row(ym, y1, top, top);
    }
  }
  const frame = (x, y, u, v, z = .03, d = .13) => box(b, tone(0xb4b2a8, .86 + .2 * hash(x * 9, y * 7)), [x, y, z], [u, v, d]);
  for (const s of [-1, 1]) { frame(s * (w - F) / 2, 0, F, h); frame(0, s * (h - F) / 2, w - 2 * F, F); }
  frame(.02, 0, .05, ih, .02, .06);
  box(b, tone(CREAM, .85), [0, -h / 2 + .012, .125], [w + .12, .05, .06]);   // the sill
  for (const [x, d] of [[-.62, .035], [-.5, .014], [.42, .022]]) flat(b, [[x - d, -.42], [x + d, -.42], [x + d + .3, .42], [x - d + .3, .42]], [.72, .8, .78], .008);   // the sky across the glass
  return piece(b);
}
const WINDOWS = CURTAINS.map((c, k) => add('motelWindow' + k, .5, curtained(c, k)));

// A flush door in its frame, teal gone chalky, three small lights stepping down it, the paint worn off along the foot and round the knob.
function door() {
  const b = new Builder(), w = DOOR[1] - DOOR[0], h = HEAD, F = .07, teal = tone(TEAL), pale = tone(0xa5bfb8), bare = tone(0x7a6a58);
  const at = (x, y) => { let c = blend(teal, pale, .75 * step(.4, .72, cloud(x * 4, y * 1.6, 2))); c = blend(c, bare, .8 * step(-.72, -1.03, y + .16 * Math.sin(x * 19) * .5)); return blend(c, bare, .7 * (1 - step(.05, .17, Math.hypot(x - .33, (y + .05) * .8)))); };
  const nx = 6, ny = 10, W = w - 2 * F, H = h - F, y0 = -h / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [(u / nx - .5) * W, y0 + v / ny * H]);
    soft(b, q.map(([x, y]) => V(x, y, .02)), q.map((p) => at(...p)), V(0, 0, 1));
  }
  box(b, tone(TEAL, .6), [0, -F / 2, -.02], [W, H, .08], '+z');
  for (const s of [-1, 1]) box(b, tone(CREAM, s > 0 ? .92 : .84), [s * (w - F) / 2, 0, .02], [F, h, .17]);
  box(b, tone(CREAM, .88), [0, (h - F) / 2, .02], [W, F, .17]);
  for (let i = 0; i < 3; i++) { const x = -.2 + i * .2, y = .66 - i * .2; flat(b, rect(x - .085, y - .085, x + .085, y + .085), tone(CREAM, .9), .026); flat(b, rect(x - .06, y - .06, x + .06, y + .06), i ? 0x3a3c3a : 0x7a6a45, .032); }
  flat(b, circle(.06, 8, .33, -.05), 0x8a7a4c, .027); slab(b, circle(.032, 6, .33, -.05), .02, .09, 0xc2a558, 0x7d6a36);
  return piece(b, TEAL);
}
const DOORS = add('motelDoor', .6, door());

// The air conditioner under each window, and the rust it has wept down the wall.
function cooler() {
  const b = new Builder(), t = tone(0xb8b09a);
  box(b, t, [0, 0, 0], [.72, .42, .3]);
  for (let i = 0; i < 6; i++) box(b, 0x4b4740, [-.09, -.13 + i * .05, .152], [.46, .022, .012], '-z');
  flat(b, rect(.18, -.15, .31, .15), 0x8d8672, .155); flat(b, circle(.028, 6, .245, .08), 0x35322d, .16); flat(b, circle(.028, 6, .245, -.02), 0x35322d, .16);
  flat(b, [[-.3, -.21], [.3, -.21], [.17, -.34], [.12, -.47], [.03, -.36], [-.1, -.4], [-.16, -.31]], 0x94674a, -.142);
  return piece(b);
}
const COOLER = add('motelCooler', .6, cooler());

// ---------- Slabs, the roof, railings and stairs ----------
// A bay of sidewalk or balcony: worn concrete, a joint across the middle, a crack.
function paving() {
  const b = new Builder(), nx = 8, nz = 3, grey = [1, 1, 1], dark = [.7, .67, .63];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u / nx - .5, v / nz - .5]);
    soft(b, q.map(([x, z]) => V(x, .5, z)), q.map(([x, z]) => blend(grey, dark, step(.45, .8, cloud(x * 5, z * 3, 1)) * .8 + (z < -.4 ? .35 : 0))), V(0, 1, 0));
  }
  box(b, [.85, .84, .82], [0, 0, 0], [1, 1, 1], '+y');
  const line = (pts, w) => { for (let i = 1; i < pts.length; i++) { const [x, z] = pts[i - 1], [u, v] = pts[i]; b.quad(V(x - w, .53, z), V(x + w, .53, z), V(u + w, .53, v), V(u - w, .53, v), [.34, .32, .3], V(0, 1, 0)); } };
  line([[0, -.5], [0, .5]], .003); line([[.2, -.5], [.24, -.2], [.21, .05], [.27, .26], [.25, .5]], .002);
  return b.geometry();
}
add('motelPaving', 1, paving());
// Tar and gravel over the roof slab, patched, with dirty rings where rain stands on it; cream underneath.
function roofing(k) {
  const b = new Builder(), nx = 7, nz = 6, gravel = tone(0x9a9284), tar = tone(0x55504a), cream = tone(CREAM, .82);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u / nx - .5, v / nz - .5]);
    const patch = (i === 2 + k && j > 1 && j < 4) ? .75 : 0;
    soft(b, q.map(([x, z]) => V(x, .5, z)), q.map(([x, z]) => blend(gravel.map((v) => v * (.92 + .16 * hash(i * 7 + j, k))), tar, Math.max(patch, .7 * step(.55, .8, cloud(x * 4 + k * 3, z * 4, k)) + (hash(Math.round(x * 14), Math.round(z * 12)) > .85 ? .2 : 0)))), V(0, 1, 0));
  }
  box(b, cream, [0, 0, 0], [1, 1, 1], '+y');
  return b.geometry();
}
for (let k = 0; k < 2; k++) add('motelRoof' + k, 1, roofing(k));

// A bay of balcony railing: square bars with a pair of overlapping squares worked into it, the white paint rusting through.
const RAIL = [4.7, 1, .05];
const iron = (x, y) => blend(tone(CREAM, .95), tone(RUST), hash(Math.round(x * 17), Math.round(y * 9)) > .72 ? .7 : .12);
function railing(w = RAIL[0], gaps = 14, skip = [3, 4, 10, 11], at = [-.25, .25]) {   // gaps: between its bars; skip: bars left out for the squares, whose middles are at `at`
  const b = new Builder(), h = RAIL[1], bar = (x, y, u, v, d = .028) => box(b, iron(x, y), [x, y, 0], [u, v, d]);
  bar(0, h / 2 - .02, w, .04, .05); bar(0, -h / 2 + .1, w, .03);
  for (let i = 0; i <= gaps; i++) if (!skip.includes(i)) bar((i / gaps - .5) * (w - .04), .03, .024, h - .14, .022);
  for (const x of at.map((v) => v * w)) for (const [dx, dy, s, d] of [[-.13, .07, .5, .02], [.13, -.06, .5, .034]]) {
    for (const q of [-1, 1]) { bar(x + dx + q * s / 2, dy, .026, s, d); bar(x + dx, dy + q * (s / 2 - .013), s - .026, .026, d); }
  }
  return piece(b);
}
add('motelRail', .09, railing()); add('motelRailShort', .09, railing(1.35, 5, [2, 3], [0]));   // (the short one: across the balcony's ends and round the landing)

const FLIGHT = [RUN * (RISES - 1), LEVELS[1][0]];   // the stairs: how far along and how high
function stairRail() {
  const b = new Builder(), [L, H] = FLIGHT, y = (x) => (x / L + .5) * H, c = tone(CREAM, .9);
  for (const [up, r] of [[.98, .024], [.5, .014]]) tube(b, [V(-L / 2, y(-L / 2) + up, 0), V(L / 2, y(L / 2) + up, 0)], { sides: 5, radius: () => r, tone: () => c, capTone: c });
  for (let i = 0; i <= 7; i++) { const x = (i / 7 - .5) * (L - .06); box(b, iron(i, 3), [x, y(x) + .53, 0], [.028, .86, .028]); }
  return piece(b);
}
const STAIRRAIL = add('motelStairRail', .03, stairRail());

function aerial() {   // an old television aerial
  const b = new Builder(), t = tone(0x8d8b86), rod = (p, q, r) => tube(b, [V(...p), V(...q)], { sides: 4, radius: () => r, tone: () => t, capTone: t });
  rod([0, 0, 0], [0, 2.5, 0], .02); rod([-.75, 2.35, 0], [.75, 2.35, 0], .012);
  [.95, .8, .7, .58, .48].forEach((l, i) => rod([-.7 + i * .34, 2.37, -l / 2], [-.7 + i * .34, 2.35 + (i === 3 ? .16 : 0), l / 2], .009));
  return piece(b);
}
const AERIAL = add('motelAerial', .004, aerial());

// ---------- The office ----------
const FOLDS = 4, FOLD = (XE - X1) / FOLDS, EAVE = 2.96, PEAK = .72, SHELL = .09, ZIG = [-3.5, 5.35];
function fold() {   // one fold of the zigzag roof, a teal edge along its front and back
  const b = new Builder(), h = FOLD / 2, z0 = ZIG[0], z1 = ZIG[1], teal = tone(TEAL, .95), O = [[-h, 0], [0, PEAK], [h, 0]], top = O.map(([x, y]) => [x, y + SHELL]);
  for (const s of [0, 1]) {
    const a = O[s], c = O[s + 1], d = top[s], e = top[s + 1], n = V(s ? PEAK : -PEAK, h, 0), N = 6;
    for (let i = 0; i < N; i++) {
      const z = (k) => z0 + (z1 - z0) * k / N, q = [[d, i], [e, i], [e, i + 1], [d, i + 1]];
      soft(b, q.map(([p, k]) => V(...p, z(k))), q.map(([p, k]) => blend(tone(0xc9c0ae), tone(0x5f5a50), p[1] < .2 ? .55 + .3 * hash(k, s) : .12 * hash(k, 5))), n);
    }
    b.quad(V(...a, z0), V(...c, z0), V(...c, z1), V(...a, z1), tone(CREAM, .85), n.clone().negate());
    for (const [z, w] of [[z0, -1], [z1, 1]]) b.quad(V(...a, z), V(...c, z), V(...e, z), V(...d, z), teal, V(0, 0, w));
  }
  for (const s of [0, 2]) b.quad(V(...O[s], z0), V(...O[s], z1), V(...top[s], z1), V(...top[s], z0), tone(CREAM, .7), V(s - 1, 0, 0));
  return piece(b);
}
const FOLDED = add('motelFold', .14, fold());
function gable() { const b = new Builder(), h = FOLD / 2, k = .012; slab(b, [[-h + k, 0], [h - k, 0], [0, PEAK - k]], -T / 2, T / 2, PINK, PINK); return piece(b, PINK); }
const GABLE = add('motelGable', .5, gable());
// The office's big window: blinds half down, the desk with its lamp on, and VACANCY in pink neon. It's always vacant.
const OFFICEWIN = [2.5, 2.1, .18];
function officeWindow() {
  const b = new Builder(), [w, h] = OFFICEWIN, F = .07;
  box(b, 0x4a4540, [0, 0, -.085], [w, h, .01], '+z'); flat(b, rect(-w / 2, -h / 2, w / 2, h / 2), 0x3a3029, -.08);
  flat(b, rect(-1.1, -h / 2, .55, -.4), 0x6b4c33, -.074); flat(b, rect(-1.16, -.44, .6, -.37), 0x8a6644, -.068);        // the desk
  flat(b, [[.02, -.1], [.38, -.1], [.3, .1], [.1, .1]], [1.9, 1.35, .6], -.066); flat(b, rect(.185, -.37, .215, -.1), 0xa88a4a, -.067);   // its lamp
  flat(b, rect(-.95, .02, -.45, .42), 0x7a5c3c, -.074); for (let i = 0; i < 12; i++) flat(b, rect(-.9 + i % 4 * .11, .32 - Math.floor(i / 4) * .12, -.85 + i % 4 * .11, .37 - Math.floor(i / 4) * .12), i % 5 ? 0xc2a558 : 0x33291f, -.068);   // twelve keys on hooks, hardly any out
  for (let i = 0; i < 7; i++) box(b, tone(0xc9bfa4, i % 2 ? .82 : 1), [i === 5 ? .02 : 0, h / 2 - F - .035 - i * .06, -.04], [w - 2 * F - .02, .042, .02], '-z');
  for (const s of lines('VACANCY', .02, .24, 1.05, .2)) neon(b, s, .012, NEON_PINK, .022);
  flat(b, rect(-.06, .16, 1.13, .52), 0x1d1a1e, .004);
  const frame = (x, y, u, v) => box(b, tone(0xb4b2a8, .9), [x, y, .025], [u, v, .13]);
  for (const s of [-1, 1]) { frame(s * (w - F) / 2, 0, F, h); frame(0, s * (h - F) / 2, w - 2 * F, F); }
  frame(-.18, 0, .05, h - 2 * F);
  for (const [x, d] of [[-.9, .05], [-.74, .02], [.55, .03]]) flat(b, [[x - d, -.3], [x + d, -.3], [x + d + .3, .6], [x - d + .3, .6]], [.6, .68, .66], .007);
  return piece(b);
}
const OFFICEGLASS = add('motelOfficeWindow', .5, officeWindow());
function officeBoard() {
  const b = new Builder(); box(b, tone(TEAL, .7), [0, 0, 0], [1.75, .4, .07]);
  paint(b, lines('OFFICE', -.7, -.125, 1.4, .25), .055, tone(IVORY, 2), .042);
  return piece(b);
}
const IVORY = 0xf4ead2, OFFICESIGN = add('motelOfficeSign', 1, officeBoard());

// ---------- The motel ----------
export function motel(rng, decay = .4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex(), old = (hex) => new THREE.Color(hex).lerp(new THREE.Color(0x8c847a), decay * .3).getHex();
  const pink = () => shade(old(PINK), .97 + rng() * .06), teal = () => shade(old(TEAL), .92 + rng() * .14);
  const back = [0, Math.PI, 0], front = { n: [0, 0, 1] };
  // the slab the rooms and office stand on, the sidewalk along the front, and the foot of the stairs (all reach down into the ground)
  add('base', CONCRETE, [(X0 + XE) / 2, -.12, (ZB + ZF) / 2], [XE - X0, .56, ZF - ZB + T + .06], { name: 'slab', ground: true });
  for (let i = 0; i < BAYS; i++) add('base', CONCRETE, [X0 + (i + .5) * BAY, -.13, 4.105], [BAY, .54, 1.6], { geo: 'motelPaving', ground: true });
  add('base', CONCRETE, [(X1 + XE) / 2, -.13, 4.105], [XE - X1, .54, 1.6], { geo: 'motelPaving', ground: true });
  const zb = ZB - T / 2, zf = 4.905, foot = LAND + FLIGHT[0], out0 = STAIR[0] - .04;   // the end of the building: its back, the sidewalk's front, where the stairs start, the landing's outer edge
  for (const h of [0, 1]) add('base', CONCRETE, [(XO + X0) / 2, -.13, zb + (h + .5) * (zf - zb) / 2], [(zf - zb) / 2, .54, X0 - XO], { geo: 'motelPaving', rot: [0, Math.PI / 2, 0], name: 'path' + h, ground: true });
  add('base', CONCRETE, [(out0 + XO) / 2 - .04, -.17, (foot - .12 + zf) / 2], [XO - out0 - .02, .4, zf - foot + .12], { name: 'pad', ground: true });
  for (const [k, z] of [zb + .08, LAND - .08].entries()) add('base', CONCRETE, [out0 + .06, -.17, z], [.34, .42, .34], { name: 'foot' + k, ground: true });

  const X = (i) => X0 + i * BAY + (i ? i === BAYS ? -.24 : 0 : .24);   // the frame's lines (the end ones stand inside the end walls)
  for (const [s, [y0, y1]] of LEVELS.entries()) {
    const mid = (y0 + y1) / 2, H = y1 - y0, on = (i) => (s ? [i ? 'floor' + (i - 1) : 'floor0', i < BAYS ? 'floor' + i : 'floor' + (BAYS - 1)] : ['slab']);
    for (let i = 0; i <= BAYS; i++) {
      for (const [f, z] of [['f', ZF - .17], ['b', ZB + .17]]) add('post', 0x7a6552, [X(i), mid, z], [.13, H, .13], { name: 'p' + f + s + i, sup: on(i), cov: ['walls' + s] });
      if (i && i < BAYS) add('siding', shade(0xc9b79c, .94 + rng() * .1), [X(i), mid, (ZF + ZB) / 2], [.1, H, ZF - ZB - .5], { sup: ['pf' + s + i, 'pb' + s + i], need: 1, cov: ['walls' + s], str: 9, name: 'party' + s + i });   // the wall between two rooms
    }
    // the front: each bay a window with its cooler, a door, and wall round them, turned about in every other bay so that doors come in pairs
    for (let i = 0; i < BAYS; i++) {
      const flip = i % 2, at = (u) => X0 + i * BAY + (flip ? BAY - u : u), hold = { sup: ['pf' + s + i, 'pf' + s + (i + 1)], ...front }, wall = { ...hold, grp: ['walls' + s, 'room' + s + i] }, gap = { ...hold, grp: ['room' + s + i] };
      const bit = (geo, u0, u1, v0, v1, o = {}) => add('siding', pink(), [at((u0 + u1) / 2), y0 + (v0 + v1) / 2, ZF], [u1 - u0, v1 - v0, T], { geo: geo + Math.floor(rng() * 2), ...wall, ...o });
      bit('moteltop', 0, BAY, HEAD, H);
      bit('motellow', 0, WIN[0], 0, HEAD); bit('motellow', WIN[1], DOOR[0], 0, HEAD); bit('motellow', DOOR[1], BAY, 0, HEAD);
      bit('motellow', WIN[0], WIN[1], 0, SILL, { name: `under${s}${i}` });
      const w = WINDOWS[0], k = s === 1 && i === 4 ? 3 : Math.floor(rng() * 2.99);   // (one lamp on, upstairs)
      add('glass', 0xffffff, [at((WIN[0] + WIN[1]) / 2), y0 + (SILL + HEAD) / 2, ZF + w.at[2]], w.size, { geo: 'motelWindow' + k, ...gap });
      add('door', teal(), [at((DOOR[0] + DOOR[1]) / 2), y0 + HEAD / 2, ZF + DOORS.at[2]], DOORS.size, { geo: 'motelDoor', ...gap });
      add('vent', shade(0xffffff, .9 + rng() * .12), [at(1.45) + COOLER.at[0], y0 + .5 + COOLER.at[1], ZF + T / 2 + .145 + COOLER.at[2]], COOLER.size, { geo: 'motelCooler', sup: [`under${s}${i}`], ...front });
      // the back: two panels a bay, each room's small bathroom window high up in one of them
      for (const h of [0, 1]) add('siding', pink(), [X0 + (i + .25 + h / 2) * BAY, mid, ZB], [BAY / 2, H, T], { geo: (s ? 'moteltop' : 'motellow') + (i + h) % 2, rot: back, sup: ['pb' + s + i, 'pb' + s + (i + 1)], n: [0, 0, -1], grp: ['walls' + s, 'room' + s + i], name: h ? '' : `rear${s}${i}` });
      add('glass', 0x9aa8a0, [X0 + (i + .25) * BAY, y0 + 1.75, ZB - T / 2 - .012], [.62, .46, .03], { sup: [`rear${s}${i}`], n: [0, 0, -1] });
      for (const q of [-1, 1]) add('trim', shade(CREAM, .85), [X0 + (i + .25) * BAY, y0 + 1.75 + q * .25, ZB - T / 2 - .022], [.74, .06, .05], { sup: [`rear${s}${i}`], n: [0, 0, -1] });
    }
    // the end walls
    for (const [e, x, r] of [[0, X0 + T / 2, -1], [BAYS, X1 - T / 2, 1]]) for (const h of [0, 1]) {
      const a = ZB + T / 2, L = (ZF - ZB - T) / 2;
      add('siding', pink(), [x, mid, a + (h + .5) * L], [L, H, T], { geo: (s ? 'moteltop' : 'motellow') + h, rot: [0, r * Math.PI / 2, 0], sup: ['pf' + s + e, 'pb' + s + e], n: [r, 0, 0], grp: ['walls' + s, 'room' + s + (e && BAYS - 1)], name: `end${s}${e}${h}` });
    }
  }

  // the floor between the storeys, the balcony hung out in front of it on thin posts, its railing
  const fy = (LEVELS[0][1] + LEVELS[1][0]) / 2, ft = LEVELS[1][0] - LEVELS[0][1], PX = (i) => X0 + i * BAY + (i ? i === BAYS ? -.08 : 0 : .08), PZ = WALK - .12;
  for (let i = 0; i < BAYS; i++) {
    const x = X0 + (i + .5) * BAY;
    add('deck', 0xa79a86, [x, fy, (ZF + ZB) / 2], [BAY, ft, ZF - ZB + T], { name: 'floor' + i, sup: ['pf0' + i, 'pf0' + (i + 1), 'pb0' + i, 'pb0' + (i + 1)], need: 3 });
    add('panel', shade(CONCRETE, 1.1), [x, fy - .004, (ZF + T / 2 + WALK) / 2], [BAY, ft - .008, WALK - ZF - T / 2], { geo: 'motelPaving', name: 'walk' + i, sup: ['floor' + i], n: [0, 1, 0] });
    add('trim', teal(), [x, fy - .01, WALK + .02], [BAY, ft + .07, .04], { sup: ['walk' + i], ...front });
    const a = PX(i) + .04, b = PX(i + 1) - .04;
    add('rail', 0xffffff, [(a + b) / 2, LEVELS[1][0] + .5, PZ], [b - a, RAIL[1], RAIL[2]], { geo: 'motelRail', sup: ['walk' + i], ...front });
  }
  add('rail', 0xffffff, [PX(BAYS), LEVELS[1][0] + .5, (ZF + T / 2 + PZ - .04) / 2], [PZ - .04 - ZF - T / 2, RAIL[1], RAIL[2]], { geo: 'motelRailShort', rot: [0, Math.PI / 2, 0], sup: ['walk' + (BAYS - 1)], n: [1, 0, 0] });
  for (let i = 0; i <= BAYS; i++) for (const [s, y0, y1, sup] of [[0, .14, LEVELS[0][1], ['slab']], [1, LEVELS[1][0] - .008, ROOF, ['walk' + Math.min(i, BAYS - 1)]]])
    add('rib', i % 3 === 1 ? 0xb5a58e : old(CREAM), [PX(i), (y0 + y1) / 2, PZ], [.04, y1 - y0, .04], { geo: 'cyl', name: 'thin' + s + i, sup });

  // the balcony turns the corner and runs down the end wall to a landing at the back, where the stairs come up beside it from the front
  const yt = LEVELS[1][0], ex = XO + .12, W2 = X0 - XO, zc = ZF + T / 2, half = (zc + zb) / 2, lx = out0 + .06, bz = zb + .08;
  add('panel', shade(CONCRETE, 1.08), [(XO + X0) / 2, fy - .004, (zc + WALK) / 2], [W2, ft - .008, WALK - zc], { geo: 'motelPaving', name: 'corner', sup: ['walk0', 'side0'], n: [0, 1, 0] });
  for (const [k, z0, z1] of [[0, half, zc], [1, zb, half]]) add('panel', shade(CONCRETE, 1.1 - k * .04), [(XO + X0) / 2, fy - .004, (z0 + z1) / 2], [z1 - z0, ft - .008, W2], { geo: 'motelPaving', rot: [0, Math.PI / 2, 0], name: 'side' + k, sup: ['floor0'], n: [0, 1, 0] });
  add('panel', shade(CONCRETE, 1.02), [(out0 + XO) / 2, fy - .004, (zb + LAND) / 2], [XO - out0, ft - .008, LAND - zb], { geo: 'motelPaving', name: 'landing', sup: ['side1', 'prop0', 'prop1'], need: 2, n: [0, 1, 0] });
  add('trim', teal(), [(XO + X0) / 2 - .02, fy - .01, WALK + .02], [W2 + .04, ft + .07, .04], { sup: ['corner'], ...front });
  for (const [k, z0, z1] of [[0, half, WALK], [1, LAND + .02, half]]) add('trim', teal(), [XO - .02, fy - .01, (z0 + z1) / 2], [.04, ft + .07, z1 - z0], { sup: ['side' + k], n: [-1, 0, 0] });
  add('trim', teal(), [out0 - .02, fy - .01, (zb + LAND) / 2], [.04, ft + .07, LAND - zb], { sup: ['landing'], n: [-1, 0, 0] });
  add('trim', teal(), [(out0 + XO) / 2 - .02, fy - .01, zb - .02], [XO - out0 + .04, ft + .07, .04], { sup: ['landing'], n: [0, 0, -1] });
  add('trim', teal(), [(XO + X0) / 2, fy - .01, zb - .02], [W2, ft + .07, .04], { sup: ['side1'], n: [0, 0, -1] });
  // its railings: round the corner, down the side as far as the landing, round the landing
  const fence = (x0, z0, x1, z1, sup, n) => { const along = x0 === x1, l = Math.abs(along ? z1 - z0 : x1 - x0) - .08; add('rail', 0xffffff, [(x0 + x1) / 2, yt + .5, (z0 + z1) / 2], [l, RAIL[1], RAIL[2]], { geo: l < 2 ? 'motelRailShort' : 'motelRail', ...(along && { rot: [0, Math.PI / 2, 0] }), sup: [sup], n }); };
  const turn = LAND + .1, mz = (PZ + turn) / 2;
  fence(ex, PZ, PX(0), PZ, 'corner', [0, 0, 1]); fence(ex, mz, ex, PZ, 'side0', [-1, 0, 0]); fence(ex, turn, ex, mz, 'side1', [-1, 0, 0]);
  fence(lx, bz, lx, LAND - .08, 'landing', [-1, 0, 0]); fence(lx, bz, ex, bz, 'landing', [0, 0, -1]); fence(ex, bz, X0 + .04, bz, 'side1', [0, 0, -1]);
  // thin posts: under it and on up to the roof; the landing's stop at its railing
  for (const [i, z, on, up] of [[0, PZ, 'path1', 'corner'], [1, mz, 'path1', 'side0'], [2, turn, 'path0', 'side1'], [3, bz, 'path0', 'side1']]) for (const [s, y0, y1, sup] of [[0, .14, LEVELS[0][1], on], [1, yt - .008, ROOF, up]])
    add('rib', i === 1 ? 0xb5a58e : old(CREAM), [ex, (y0 + y1) / 2, z], [.04, y1 - y0, .04], { geo: 'cyl', name: 'edge' + s + i, sup: [sup] });
  for (const [k, z] of [bz, LAND - .08].entries()) {
    add('rib', old(CREAM), [lx, (.04 + LEVELS[0][1]) / 2, z], [.045, LEVELS[0][1] - .04, .045], { geo: 'cyl', name: 'prop' + k, sup: ['foot' + k] });
    add('rib', old(CREAM), [lx, yt + .5, z], [.035, 1.02, .035], { geo: 'cyl', sup: ['landing'] });
  }
  // the stairs, climbing from the front to the back: two stringers, open treads, a rail each side
  const [L, HI] = FLIGHT, sz = LAND + L / 2, slope = Math.atan2(HI, L), long = Math.hypot(L, HI);
  for (const [k, x] of STAIR.entries()) {
    add('beam', old(0x8f9a94), [x, HI / 2 - .13, sz], [.06, .26, long - .1], { rot: [slope, 0, 0], name: 'string' + k, sup: ['pad', 'landing'], need: 1 });
    add('rail', 0xffffff, [x, STAIRRAIL.at[1], sz - STAIRRAIL.at[0]], STAIRRAIL.size, { geo: 'motelStairRail', rot: [0, Math.PI / 2, 0], sup: ['string' + k], n: [k ? 1 : -1, 0, 0] });
  }
  for (let i = 0; i < RISES - 1; i++) add('rung', shade(CONCRETE, .95 + rng() * .1), [(STAIR[0] + STAIR[1]) / 2, (i + 1) * HI / RISES - .035, foot - (i + .5) * RUN], [STAIR[1] - STAIR[0] - .07, .06, RUN + .02], { sup: ['string0', 'string1'], n: [0, 1, 0] });

  // the roof: flat, with a deep overhang (OL: out over the balcony down the end wall) and a cream band round it with a teal line; coolers and television aerials on top
  const OV = .5, OL = X0 - XO + .32, RF = WALK + .32, RB = ZB - .7, ry = ROOF + .09;
  for (let i = 0; i < BAYS; i++) {
    const a = X0 + i * BAY - (i ? 0 : OL), b = X0 + (i + 1) * BAY + (i === BAYS - 1 ? OV : 0), x = (a + b) / 2, Z = .1;
    for (const [f, z0, z1] of [['f', Z, RF], ['b', RB, Z]]) {
      const hold = { sup: ['p' + f + '1' + i, 'p' + f + '1' + (i + 1)], need: 1 };
      add('panel', shade(0xffffff, .94 + rng() * .1), [x, ry, (z0 + z1) / 2], [b - a, .18, z1 - z0], { geo: 'motelRoof' + (i + (f === 'f')) % 2, name: 'roof' + f + i, grp: ['roofs' + i], n: [0, 1, 0], ...hold });
      const s = f === 'f' ? 1 : -1, z = f === 'f' ? RF : RB;
      add('trim', shade(old(CREAM), .96 + rng() * .06), [x, ROOF + .11, z + s * .03], [b - a, .36, .06], { name: 'band' + f + i, sup: ['roof' + f + i], n: [0, 0, s] });
      if (s > 0) add('trim', teal(), [x, ROOF + .02, z + .067], [b - a, .09, .02], { sup: ['bandf' + i], ...front });
    }
  }
  for (const [i, x, s] of [[0, X0 - OL, -1], [BAYS - 1, X1 + OV, 1]]) for (const [f, z0, z1] of [['f', .1, RF + .06], ['b', RB - .06, .1]])
    add('trim', old(CREAM), [x + s * .03, ROOF + .11, (z0 + z1) / 2], [.06, .36, z1 - z0], { sup: ['roof' + f + i], n: [s, 0, 0] });
  const top = ROOF + .18;
  for (const [i, x, z] of [[1, -11.2, -1.6], [4, 3.9, -1.2]]) {
    add('vent', 0x9d978a, [x, top + .42, z], [1.15, .84, 1], { name: 'box' + i, sup: ['roofb' + i], n: [0, 1, 0] });
    for (const y of [.26, .42, .58]) add('trim', 0x5b564e, [x, top + y, z + .51], [.95, .07, .03], { sup: ['box' + i], ...front });
  }
  for (const [i, x, r] of [[0, -15.4, .4], [3, -1.1, -.7], [5, 9.3, 1.2]]) add('rung', 0xffffff, [x, top + AERIAL.at[1], -1.9], AERIAL.size, { geo: 'motelAerial', rot: [0, r, 0], sup: ['roofb' + i], n: [0, 1, 0] });

  // The office. Its front: a brick wall (the vending machines stand before it), the door, the big window over a low brick wall, a brick pier.
  const oy = LEVELS[0][0], OH = EAVE - oy, brick = () => shade(old(BRICK), .95 + rng() * .1), O = [X1, X1 + 2.2, X1 + 3.3, X1 + 5.8, XE], top2 = 2.7;
  for (const [f, z] of [['f', ZF - .17], ['b', ZB + .17]]) for (const [k, x] of [[0, X1 + .1], [1, XE - .24]]) add('post', 0x7a6552, [x, (oy + EAVE) / 2, z], [.13, OH, .13], { name: 'o' + f + k, sup: ['slab'], cov: ['office'] });
  const ofront = { sup: ['of0', 'of1'], ...front, grp: ['office'] };
  const course = (u0, u1, y0, y1) => add('siding', brick(), [(u0 + u1) / 2, (y0 + y1) / 2, ZF], [u1 - u0, y1 - y0, T], { geo: 'motelBrick', ...ofront });
  course(O[0], O[1], oy, top2); course(O[3], O[4], oy, top2); course(O[2], O[3], oy, top2 - OFFICEWIN[1]);
  add('siding', pink(), [(X1 + XE) / 2, (top2 + EAVE) / 2, ZF], [XE - X1, EAVE - top2, T], { ...ofront });
  add('siding', pink(), [(O[1] + O[2]) / 2, (oy + HEAD + top2) / 2, ZF], [O[2] - O[1], top2 - oy - HEAD, T], ofront);
  add('door', teal(), [(O[1] + O[2]) / 2, oy + HEAD / 2, ZF + DOORS.at[2]], [O[2] - O[1], DOORS.size[1], DOORS.size[2]], { geo: 'motelDoor', ...ofront, grp: [] });
  add('glass', 0xffffff, [(O[2] + O[3]) / 2, top2 - OFFICEWIN[1] / 2, ZF + OFFICEGLASS.at[2]], OFFICEGLASS.size, { geo: 'motelOfficeWindow', ...ofront, grp: [] });
  add('trim', 0xffffff, [(X1 + XE) / 2, EAVE - .2, ZIG[1] - .06], OFFICESIGN.size, { geo: 'motelOfficeSign', sup: ['fold1', 'fold2'], need: 1, ...front });
  for (const h of [0, 1]) {
    const L = (ZF - ZB - T) / 2;
    add('siding', brick(), [XE - T / 2, (oy + EAVE) / 2, ZB + T / 2 + (h + .5) * L], [L, OH, T], { geo: 'motelBrick', rot: [0, Math.PI / 2, 0], sup: ['of1', 'ob1'], n: [1, 0, 0], grp: ['office'], name: 'oend' + h });
    add('siding', pink(), [X1 + (h + .5) * (XE - X1) / 2, (oy + EAVE) / 2, ZB], [(XE - X1) / 2, OH, T], { geo: 'motellow' + h, rot: back, sup: ['ob0', 'ob1'], n: [0, 0, -1], grp: ['office'] });
  }
  // its folded roof, reaching out over the sidewalk on two pairs of splayed legs; the walls filled in up to the folds
  for (let i = 0; i < FOLDS; i++) {
    const x = X1 + (i + .5) * FOLD;
    add('panel', shade(0xffffff, .95 + rng() * .08), [x, EAVE + FOLDED.at[1], FOLDED.at[2]], FOLDED.size, { geo: 'motelFold', name: 'fold' + i, sup: ['of0', 'of1', 'ob0', 'ob1'], need: 2, n: [i % 2 ? .4 : -.4, 1, 0] });
    for (const [z, s] of [[ZF, 1], [ZB, -1]]) add('siding', pink(), [x, EAVE + GABLE.at[1], z], GABLE.size, { geo: 'motelGable', sup: ['fold' + i], n: [0, 0, s] });
  }
  for (const k of [1, 3]) for (const s of [-1, 1]) {
    const x = X1 + k * FOLD, a = [x, .14], b = [x + s * .5, EAVE + PEAK * .5 / (FOLD / 2) + .02], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add('rib', teal(), [(a[0] + b[0]) / 2 + s * .03, (a[1] + b[1]) / 2, 4.72], [.04, l, .04], { geo: 'cyl', rot: [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])], sup: ['fold' + (s < 0 ? k - 1 : k)] });
  }
  add('siding', 0xffffff, [XE - .1, .14 + SCREEN[1] / 2, ZF + T / 2 + .02 + SCREEN[0] / 2], SCREEN, { geo: 'motelScreen', rot: [0, Math.PI / 2, 0], sup: ['slab'], n: [1, 0, 0] });
  // What's in the rooms: the bed's head and a painting on one side wall, the television on a dresser across from it, a table and chair, an armchair. A room is open once some of what's round it has gone.
  for (const [s, [y0]] of LEVELS.entries()) for (let i = 0; i < BAYS; i++) for (const [n, [type, u, z, face, up = 0, by]] of ROOM.entries()) {
    const looks = FURNITURE[type]?.length, look = type === 'painting' ? Math.floor(rng() * PAINTINGS) : (i * 5 + s * 2 + n) % (looks || 1), F = FURNITURE[type]?.[look];
    if (!F) continue;
    const flip = i % 2 ? -1 : 1, turn = face * flip * Math.PI / 2, side = i + (i % 2), end = side % BAYS === 0, v = by === 'wall' && end ? u + .09 : u;   // (side: which wall the bed is against; the end walls stand further in)
    const x = X0 + i * BAY + (flip > 0 ? v : BAY - v), ox = F.at.x * Math.cos(turn) + F.at.z * Math.sin(turn), oz = F.at.z * Math.cos(turn) - F.at.x * Math.sin(turn);
    const sup = by === 'wall' ? end ? `end${s}${side}0` : `party${s}${side}` : by ? by + s + i : s ? 'floor' + i : 'slab';
    add('furniture', 0xffffff, [x + ox, y0 + .006 + up + F.at.y, z + oz], F.size, { geo: F.name, rot: [0, turn, 0], name: type + s + i, loose: type + ':' + look, gain: 0, sup: [sup], cov: ['room' + s + i, s ? 'roofs' + i : 'floor' + i] });
  }
  return out;
}

// ---------- The neon sign ----------
// Laid out from the drawing it was made from: 1 px of it is PX metres, the middle of the upright MOTEL board at 0, 0. The same from both sides,
// the dolphin always swimming toward the upright, its tail hanging off the back edge.
const PXM = .0125, px = (x, y) => [(x - 507) * PXM, (407 - y) * PXM], SIGNPINK = tone(0xf2a9c0, 2.8), SIGNGREEN = tone(0x22a04a, 1.7);
// A bottlenose dolphin from the side, drawn straight first: [how far back from the tip of its beak, up or down from its middle], in body lengths,
// a 1 where the outline turns sharply. Then bent along the arc of its leap, nose and tail both dropping.
const PROFILE = [[.004, -.01], [.032, -.001], [.06, .002], [.084, .007, 1], [.088, .036], [.105, .064], [.137, .083], [.185, .096], [.26, .106], [.34, .111], [.42, .109, 1],   // a short thick beak, the crease behind it, a round forehead, the back
  [.465, .136], [.515, .172], [.56, .197], [.598, .203, 1], [.578, .168], [.574, .138], [.584, .11], [.61, .09, 1],                            // the fin on its back
  [.7, .067], [.79, .043], [.87, .025], [.925, .02, 1], [.95, .05], [.985, .082], [1.03, .104], [1.075, .11, 1], [1.045, .072], [1.026, .035], [1.004, .004, 1],   // the tail and its flukes
  [1.035, -.024], [1.06, -.058], [1.085, -.098, 1], [1.035, -.09], [.985, -.066], [.95, -.036], [.925, -.018, 1],
  [.87, -.024], [.79, -.036], [.7, -.054], [.6, -.078], [.5, -.098], [.4, -.109], [.325, -.111, 1], [.342, -.138], [.366, -.168], [.384, -.206, 1], [.335, -.186], [.28, -.146], [.235, -.104, 1],   // belly and flipper
  [.19, -.097], [.15, -.084], [.115, -.063], [.085, -.047], [.05, -.042], [.018, -.039], [0, -.027]];
const LONG = 4.75, LEAP = [-40, 86], NOSE = px(440, 478);   // its length, the way it's heading at the nose and how much it turns by the tail (degrees), where the nose is
const leap = ([s, h]) => {
  const k = LEAP[1] * Math.PI / 180, a0 = LEAP[0] * Math.PI / 180, a = a0 + k * s;
  return [NOSE[0] - LONG * ((Math.sin(a) - Math.sin(a0)) / k + h * Math.sin(a)), NOSE[1] + LONG * ((Math.cos(a) - Math.cos(a0)) / k + h * Math.cos(a))];
};
const smooth = (P) => P.flatMap((p, i) => {   // a point between every two, on a curve through them (but not round the sharp turns)
  const n = P.length, q = P[(i + 1) % n], o = p[2] ? p : P[(i + n - 1) % n], r = q[2] ? q : P[(i + 2) % n];
  return [p, [0, 1].map((k) => (9 * (p[k] + q[k]) - o[k] - r[k]) / 16)];
});
const DOLPHIN = smooth(PROFILE).map(leap);
const HALF = .13, BODY = .2;   // half the thickness of the pink boards, and of the dolphin
// green neon round a pink board, on both faces (open where the upright covers its end)
function border(b, pts) { for (const s of [1, -1]) { paint(b, [pts], .06, 0x16512b, s * (HALF + .006), s); neon(b, pts, .024, NEON_GREEN, s * (HALF + .036)); } }
function nameBoard() {
  const b = new Builder(), edge = tone(0xb98593, 1.4);
  slab(b, [px(110, 478), px(470, 478), px(470, 297), px(110, 297)], -HALF, HALF, SIGNPINK, edge);
  border(b, [px(458, 473.5), px(114.5, 473.5), px(114.5, 301.5), px(458, 301.5)]);
  // the dolphin: a painted board through the sign, dark along its back and pale underneath, with neon round its outline
  slab(b, DOLPHIN, -BODY, BODY, SIGNGREEN, tone(0x14602f, 1.4));
  for (const s of [1, -1]) {
    const z = (d) => s * (BODY + d), on = (pts) => pts.map(leap);
    flat(b, on([[.09, .012], [.093, .034], [.109, .06], [.139, .079], [.186, .092], [.26, .102], [.34, .107], [.42, .104], [.61, .086], [.7, .063], [.79, .04], [.87, .022], [.92, .015], [.86, .008], [.76, .014], [.64, .034], [.5, .048], [.36, .046], [.24, .036], [.15, .022]]), tone(0x15743a, 1.45), z(.005), s);
    flat(b, on([[.016, -.035], [.05, -.038], [.085, -.043], [.115, -.059], [.15, -.08], [.19, -.093], [.235, -.1], [.325, -.107], [.4, -.105], [.5, -.094], [.6, -.074], [.7, -.049], [.8, -.031], [.7, -.032], [.58, -.042], [.45, -.05], [.32, -.05], [.2, -.042], [.12, -.03], [.06, -.025]]), tone(0x9adfae, 1.6), z(.005), s);
    glow(b, [...DOLPHIN, DOLPHIN[0]], .024, NEON_GREEN, z(.03));
    const [x0, y0] = px(122, 344), [x1] = px(440, 0), h = .4;   // its name in neon above it, the right way round from both sides
    for (const l of lines('GREEN', 0, y0, 1.38, h).concat(lines('DOLPHIN', 1.78, y0, x1 - x0 - 1.78, h))) {
      const pts = l.map(([x, y]) => [s > 0 ? x0 + x : x1 - x, y]);
      paint(b, [pts], .085, 0x16512b, s * (HALF + .008), s); neon(b, pts, .025, NEON_GREEN, s * (HALF + .042));
    }
  }
  return piece(b);
}
// the far end: four steps coming down toward the upright, each with a round corner. k: how far in from its edge (for the neon)
const STEPS = [[736, 342], [694, 387], [650, 432], [606, 478]];   // each step's right side and underside, on the drawing
const stepped = (k, left) => [[left, 297 + k], ...STEPS.flatMap(([x, y], i) => [
  [x - k, (i ? STEPS[i - 1][1] : 297) + (i ? -k : k)], ...curve(x - 28, y - 28, 28 - k, 28 - k, 0, 90, 6)]), [left, 478 - k]].map((p) => px(...p));
function fin() {
  const b = new Builder();
  slab(b, stepped(0, 545), -HALF, HALF, SIGNPINK, tone(0xb98593, 1.4));
  border(b, stepped(4.5, 556));
  for (const [i, [x]] of STEPS.slice(1).entries()) border(b, [px(x - 4.5, STEPS[i][1] - 4.5), px(574, STEPS[i][1] - 4.5)]);   // each step's line carried straight on inward, all three stopping short of the upright at the same place
  return piece(b);
}
function ring(at, lit, z, s) {   // the O, the green showing through the middle of it
  return (b, D) => {
    const n = 16, out = circle(1, n).map(([x, y]) => at([x * .5, y * .5])), hole = circle(1, n).map(([x, y]) => at([x * .22, y * .25])), side = tone(0xa86a7e);
    for (const l of [out, hole]) glow(b, [...l, l[0]], .024, NEON_PINK, s * (z + .028));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = i / n * TAU, P = (p, d) => V(...p, s * d);
      b.quad(P(out[i], z), P(out[j], z), P(hole[j], z), P(hole[i], z), lit, V(0, 0, s));
      b.quad(P(out[i], D), P(out[j], D), P(out[j], z), P(out[i], z), side, V(s * Math.cos(a), Math.sin(a), 0));
      b.quad(P(hole[i], D), P(hole[j], D), P(hole[j], z), P(hole[i], z), side, V(-s * Math.cos(a), -Math.sin(a), 0));
    }
  };
}
function upright() {   // MOTEL in raised letters outlined in pink neon, down a green board with a pink edge
  const b = new Builder(), w = 103 * PXM / 2, h = 374 * PXM / 2, D = .25, round = (k) => { const r = .19 - k, W = w - k, H = h - k, out = []; for (const [x, y, a] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) out.push(...curve(x * (W - r), y * (H - r), r, r, a, a + 90, 4)); return out; };
  slab(b, round(0), -D, D, SIGNPINK, 0xc98d9d);
  const letters = {
    M: [[[-.5, -.5], [-.5, .5], [-.22, .5], [0, .06], [.22, .5], [.5, .5], [.5, -.5], [.25, -.5], [.25, .1], [.07, -.26], [-.07, -.26], [-.25, .1], [-.25, -.5]]],
    T: [[[-.46, .5], [.46, .5], [.46, .24], [.14, .24], [.14, -.5], [-.14, -.5], [-.14, .24], [-.46, .24]]],
    E: [[[-.42, -.5], [-.42, .5], [.42, .5], [.42, .26], [-.13, .26], [-.13, .13], [.34, .13], [.34, -.1], [-.13, -.1], [-.13, -.26], [.42, -.26], [.42, -.5]]],
    L: [[[-.4, -.5], [-.4, .5], [-.11, .5], [-.11, -.25], [.42, -.25], [.42, -.5]]],
  };
  for (const s of [1, -1]) {
    flat(b, round(.065), SIGNGREEN, s * (D + .008), s);
    [...'MOTEL'].forEach((ch, i) => {
      const y = (2 - i) * .85, at = ([u, v]) => [s * u * .78, y + v * .62], lit = tone(0xffc4d6, 4), z = D + .05;
      const put = (pts, c, d) => { const q = pts.map(at); neon(b, [...q, q[0]], .024, NEON_PINK, s * (d + .028)); if (s > 0) slab(b, q, D + .009, d, c, 0xa86a7e); else slab(b, q, -d, -D - .009, 0xa86a7e, 0xa86a7e, c); };
      if (ch === 'O') { ring(at, lit, z, s)(b, D + .009); }
      else for (const p of letters[ch]) put(p, lit, z);
    });
  }
  return piece(b);
}
const NAME = add('motelName', .8, nameBoard()), FIN = add('motelFin', .75, fin()), UPRIGHT = add('motelUpright', .95, upright());
export function motelSign(rng, decay = .4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o }), foot = 8, Y = foot + 374 * PXM / 2;   // (foot: the bottom of the sign, well clear of the motel's roof)
  add('footing', CONCRETE, [0, 0, 0], [1.5, .6, 1.3], { name: 'foot', ground: true });
  add('post', 0xb4b0a6, [0, (.3 + foot) / 2, 0], [.22, foot - .3, .22], { geo: 'rustPost', name: 'pole', sup: ['foot'] });
  add('rail', 0x5f5a53, [0, .37, 0], [.33, .14, .33], { geo: 'cyl', sup: ['pole'] });
  add('sheet', 0xffffff, [UPRIGHT.at[0], Y + UPRIGHT.at[1], UPRIGHT.at[2]], UPRIGHT.size, { geo: 'motelUpright', name: 'upright', sup: ['pole'] });
  add('sheet', 0xffffff, [NAME.at[0], Y + NAME.at[1], NAME.at[2]], NAME.size, { geo: 'motelName', sup: ['upright'] });
  add('sheet', 0xffffff, [FIN.at[0], Y + FIN.at[1], FIN.at[2]], FIN.size, { geo: 'motelFin', sup: ['upright'] });
  return out;
}

// ---------- One-piece things ----------
export const VENDING = 2;
export function vendingGeometry(k) {   // 0: cold drinks, 1: snacks
  const b = new Builder(), w = .92, h = 1.84, d = .76, body = tone([0xa8453c, 0x5f8f8c][k]), pale = tone([0xc0736a, 0x8db0aa][k]), rust = tone(RUST), z = d / 2;
  const at = (x, y) => blend(blend(body, pale, .7 * step(.45, .75, cloud(x * 3 + k, y * 2, k))), rust, .85 * step(.3, .06, y + .1 * Math.sin(x * 23 + k)));
  for (const [n, u, half, off] of [[V(0, 0, 1), V(1, 0, 0), w / 2, z], [V(1, 0, 0), V(0, 0, -1), z, w / 2], [V(0, 0, -1), V(-1, 0, 0), w / 2, z], [V(-1, 0, 0), V(0, 0, 1), z, w / 2]])
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, r]) => [(p / 2 - 1) * half, .06 + r / 6 * (h - .06)]);
      soft(b, q.map(([p, y]) => n.clone().multiplyScalar(off).addScaledVector(u, p).setY(y)), q.map(([p, y]) => at(p + off, y)), n);
    }
  b.quad(V(-w / 2, h, -z), V(w / 2, h, -z), V(w / 2, h, z), V(-w / 2, h, z), pale, V(0, 1, 0)); b.quad(V(-w / 2, .06, -z), V(w / 2, .06, -z), V(w / 2, .06, z), V(-w / 2, .06, z), rust, V(0, -1, 0));
  for (const x of [-1, 1]) for (const q of [-1, 1]) box(b, 0x3a3632, [x * .38, .03, q * .3], [.09, .06, .09]);
  box(b, 0x8f8d86, [0, 1.62, z + .012], [w - .06, .3, .024], '-z');   // the lit panel along the top
  flat(b, rect(-w / 2 + .05, 1.49, w / 2 - .05, 1.75), [1.7, 1.55, 1.15], z + .03);
  paint(b, lines(k ? 'SNACKS' : 'SODA', k ? -.35 : -.3, 1.53, k ? .7 : .6, .18), .04, k ? 0x2f6a66 : 0xa02c22, z + .037);
  const R = w / 2 - .06;
  if (k) {   // rows of bags and bars behind glass, a good few of them sold and never filled again
    box(b, 0x8f8d86, [-.1, .98, z + .01], [.68, .86, .02], '-z'); flat(b, rect(-.41, .58, .21, 1.38), 0x24211f, z + .026);
    for (let r = 0; r < 4; r++) {
      flat(b, rect(-.4, .6 + r * .2, .2, .62 + r * .2), 0x9a988f, z + .034);
      for (let i = 0; i < 5; i++) if (hash(i, r + 4) > .3) { const x = -.35 + i * .122; flat(b, [[x - .042, .622 + r * .2], [x + .042, .622 + r * .2], [x + .046, .745 + r * .2], [x - .046, .745 + r * .2]], [0xd9a63a, 0xc4552f, 0x4f8a4a, 0xd8c79a, 0x5877a8][(i * 2 + r) % 5], z + .032); flat(b, rect(x - .03, .665 + r * .2, x + .03, .69 + r * .2), 0xf0e6cc, z + .038); }
    }
    flat(b, [[-.3, .6], [-.24, .6], [-.04, 1.36], [-.1, 1.36]], [.6, .66, .66], z + .044);
  } else {   // six fat buttons, a bottle painted on the front
    box(b, 0xd9cfb8, [-.13, .98, z + .01], [.54, .86, .02], '-z');
    const B = [[-.075, 0], [.075, 0], [.085, .04], [.085, .3], [.035, .44], [.035, .56], [-.035, .56], [-.035, .44], [-.085, .3], [-.085, .04]].map(([x, y]) => [x - .13, y + .68]);
    flat(b, circle(.235, 16, -.13, .96), 0xc7694f, z + .026); flat(b, B, 0x3f2a1e, z + .032); flat(b, rect(-.215, .8, -.045, .93), 0xf0e6cc, z + .038); flat(b, rect(-.17, 1.22, -.09, 1.255), 0xc9b98a, z + .038);
  }
  box(b, 0x8f8d86, [.315, .98, z + .01], [.2, .86, .02], '-z');
  for (let i = 0; i < 6; i++) box(b, i === 4 ? 0x3a3632 : 0xe6dcc4, [.315, 1.32 - i * .075, z + .03], [.13, .05, .02], '-z');
  flat(b, rect(.285, .78, .345, .8), 0x1c1a18, z + .028); flat(b, rect(.26, .62, .37, .7), 0x2a2724, z + .028);
  box(b, 0x6b6861, [-.06, .33, z + .012], [.62, .2, .024], '-z'); flat(b, rect(-.34, .25, .22, .41), 0x1c1a18, z + .03);
  return b.geometry();
}
export function benchGeometry() {   // teak slats gone grey on bent steel legs
  const b = new Builder(), L = 1.75, legs = tone(0x3f4a48), slat = (y, z, w, h, k) => { for (let i = 0; i < 4; i++) box(b, tone([0x9a7c5a, 0x8d735a, 0xa1866a, 0x84705c][(i + k) % 4], .95 + .1 * hash(i, k)), [(i - 1.5) * L / 4, y, z], [L / 4, h, w], i ? i === 3 ? '-x' : '-x+x' : '+x'); };
  for (let k = 0; k < 4; k++) slat(.44, -.17 + k * .115, .095, .035, k);
  for (let k = 0; k < 3; k++) slat(.62 + k * .125, -.285 - k * .03, .03, .1, k + 1);
  for (const x of [-.62, .62]) {
    const rod = (pts) => tube(b, pts.map(([y, z]) => V(x, y, z)), { sides: 5, radius: () => .017, tone: () => legs, capTone: legs });
    rod([[0, .27], [.41, .2], [.41, -.2], [0, -.3]]); rod([[.41, -.2], [.56, -.255], [.93, -.335]]);
  }
  return b.geometry();
}
export function parkStoneGeometry() {   // a concrete wheel stop: sloped sides, chipped corners, a band of yellow mostly scraped off
  const b = new Builder(), L = 1.8, n = 9, sec = [[-.09, 0], [-.075, .1], [-.045, .135], [.045, .135], [.075, .1], [.09, 0]], grey = tone(0xa39d92), yellow = tone(0xc9a646), dark = tone(0x4a4540);
  const at = (i, k) => { const x = (i / n - .5) * L, end = i === 0 || i === n, chip = k > 0 && k < 5 && (end || hash(i, k) > .85) ? .82 : 1; return V(x * (end && k > 1 && k < 4 ? .985 : 1), sec[k][1] * chip, sec[k][0] * (end ? .92 : 1)); };
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) {
    const h = hash(i * 3 + k, 8), c = h > .45 && k && k < 4 ? blend(yellow, grey, h * .6) : k === 2 && h < .15 ? dark : grey.map((v) => v * (.85 + .25 * h));
    b.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), c, V(0, [.4, .8, 1, .8, .4][k], (k - 2) * .6));
  }
  for (const [i, s] of [[0, -1], [n, 1]]) for (let k = 1; k < 5; k++) b.tri(at(i, 0), at(i, k), at(i, k + 1), grey.map((v) => v * .8), V(s, 0, 0));
  b.quad(at(0, 0), at(n, 0), at(n, 5), at(0, 5), dark, V(0, -1, 0));
  return b.geometry();
}

// ---------- What's in the rooms ----------
// An armchair in worn mustard cord: one padded shell, wings and arms rolled forward, a loose cushion sagging in the middle, splayed wooden legs. Front +z.
function cushion(b, [x, y, z], [w, h, d], c, { r = .05, lean = 0, dip = 0 } = {}) {   // a block with its edges rounded over; lean: back at the top; dip: how far its middle sinks
  const m = dip ? [-1, -.5, 0, .5, 1] : [-1, -.5, .5, 1], n = m.length - 1, P = (u, v, s) => {
    const e = (q) => (Math.abs(q) > .99 ? 1 : 0), cut = [0, 0, .42, .62][e(u) + e(v) + e(s)];
    const on = (q, half) => { const k = Math.min(r, half * .6); return e(q) ? q * (half - cut * k) : Math.sign(q) * (half - k); }, yy = on(v, h / 2) - (v > .99 ? dip * (1 - u * u) * (1 - s * s) : 0);
    return V(x + on(u, w / 2), y + yy, z + on(s, d / 2) - lean * (yy + h / 2));
  };
  const f = (i, j, at, out, k) => b.quad(at(m[i], m[j]), at(m[i + 1], m[j]), at(m[i + 1], m[j + 1]), at(m[i], m[j + 1]), c.map((v) => v * k * (.94 + .12 * hash(i * 5 + j + x * 9, y * 7 + k))), out);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const s of [-1, 1]) {
    f(i, j, (p, q) => P(p, q, s), V(0, 0, s), s > 0 ? 1 : .8); f(i, j, (p, q) => P(s, p, q), V(s, 0, 0), .86); f(i, j, (p, q) => P(p, s, q), V(0, s, 0), s > 0 ? 1.1 : .55);
  }
}
const CLOTH = [0xa8823a, 0x7d8a63];   // mustard, or sage
export function armchairGeometry(k = 0) {
  const b = new Builder(), c = tone(CLOTH[k]), worn = blend(c, tone(0xcdbb92), .4), wood = tone(0x5a3d28);
  for (const s of [-1, 1]) for (const t of [-1, 1]) tube(b, [V(s * .33, 0, t * .31 - .02), V(s * .28, .19, t * .26 - .02)], { sides: 6, radius: (q) => .016 + .012 * q, tone: () => wood, capTone: wood });
  cushion(b, [0, .27, 0], [.66, .19, .7], c.map((v) => v * .8), { r: .04 });
  cushion(b, [0, .66, -.27], [.66, .66, .17], c, { r: .08, lean: .16 });
  for (const s of [-1, 1]) {
    cushion(b, [s * .385, .4, .03], [.13, .42, .74], c, { r: .06 });
    cushion(b, [s * .392, .635, .04], [.17, .075, .76], worn, { r: .06 });          // the arms' tops, rubbed pale
    cushion(b, [s * .345, .86, -.25], [.09, .3, .2], c, { r: .06, lean: .16 });     // the wings
  }
  cushion(b, [0, .425, .06], [.6, .13, .6], worn, { r: .06, dip: .035 });
  for (const [x, y] of [[-.14, .72], [.14, .72], [0, .84]]) box(b, c.map((v) => v * .5), [x, y, -.183 - .16 * (y - .33)], [.026, .026, .014]);   // buttons
  return b.geometry();
}
// a turned shape: P is its outline [radius, height] from the bottom up, n its sides
function turned(b, P, n, col, x = 0, z = 0) {
  for (let j = 1; j < P.length; j++) for (let i = 0; i < n; i++) {
    const at = (q, a) => V(x + P[q][0] * Math.cos(a / n * TAU), P[q][1], z + P[q][0] * Math.sin(a / n * TAU)), m = (i + .5) / n * TAU, up = P[j][1] - P[j - 1][1] || .001;
    b.quad(at(j - 1, i), at(j - 1, i + 1), at(j, i + 1), at(j, i), col(i, j), V(Math.cos(m) * up, P[j - 1][0] - P[j][0], Math.sin(m) * up));
  }
}
// A bedside table: a veneered box on tapered legs, a drawer with a brass pull over an open shelf, and a lamp with a pleated shade. Front +z.
export function nightstandGeometry(k = 0) {
  const b = new Builder(), wood = tone([0x7a5434, 0x8c6a44][k]), dark = wood.map((v) => v * .45), brass = tone(0xb08c48);
  for (const s of [-1, 1]) for (const t of [-1, 1]) tube(b, [V(s * .2, 0, t * .15), V(s * .185, .17, t * .135)], { sides: 5, radius: (q) => .012 + .009 * q, tone: () => dark, capTone: dark });
  for (const s of [-1, 1]) box(b, wood.map((v) => v * .85), [s * .218, .35, 0], [.024, .36, .37]);
  box(b, wood.map((v) => v * 1.12), [0, .543, 0], [.5, .026, .41]); box(b, wood.map((v) => v * .8), [0, .183, 0], [.412, .024, .366]);
  box(b, dark, [0, .3625, -.17], [.412, .335, .02]); box(b, dark, [0, .36, -.01], [.412, .016, .3]);
  box(b, wood, [0, .449, .168], [.4, .146, .026]); box(b, brass, [0, .45, .191], [.1, .02, .02]);
  box(b, tone(0x6b2f2a), [.04, .213, .03], [.15, .036, .21]);                         // the book in every motel's bedside table
  // the lamp
  const lathe = (P, n, col) => turned(b, P, n, col, -.09, -.03);
  const glaze = tone([0x4f7f78, 0xa85a3c][k]), shadeC = tone(0xe2cf9e);
  lathe([[0, .557], [.055, .557], [.07, .6], [.075, .64], [.05, .7], [.018, .735], [.014, .79], [0, .79]], 9, (i, j) => (j < 2 || j > 5 ? brass : glaze.map((v) => v * (.9 + .2 * hash(i, j)))));
  lathe([[0, .775], [.13, .77], [.085, .955], [0, .95]], 14, (i, j) => shadeC.map((v) => v * (j === 1 ? 1.5 : j === 3 ? 1.2 : i % 2 ? 1.12 : .9)));
  return b.geometry();
}
// A dresser: six drawers in two columns with brass pulls, a scuffed top, short tapered legs. Wide enough for a television. Front +z.
export function dresserGeometry(k = 0) {
  const b = new Builder(), wood = tone([0x7a5434, 0x8c6a44][k]), dark = wood.map((v) => v * .4), brass = tone(0xb08c48), W = 1.3, D = .6, Y = .74;
  for (const s of [-1, 1]) for (const t of [-1, 1]) tube(b, [V(s * .57, 0, t * .235), V(s * .54, .13, t * .215)], { sides: 6, radius: (q) => .017 + .013 * q, tone: () => dark, capTone: dark });
  box(b, dark, [0, .423, -.016], [W - .06, .576, D - .064]);
  for (const s of [-1, 1]) box(b, wood.map((v) => v * .85), [s * (W / 2 - .014), .423, -.004], [.028, .594, D - .024]);
  box(b, wood.map((v) => v * 1.12), [0, Y - .01, 0], [W, .034, D]);
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
    const x = s * .308, y = .225 + j * .189;
    box(b, wood.map((v) => v * (.92 + .16 * hash(j + s, 12 + k))), [x, y, .27], [.592, .175, .03], '-z');
    for (const q of j || s < 0 || k ? [-1, 1] : [1]) box(b, brass, [x + q * .15, y + .01, .294], [.075, .016, .018], '-z');   // (one's lost a pull)
  }
  flat2(b, [[-.5, -.2], [-.36, -.22], [-.33, -.1], [-.47, -.07]], Y + .0105, wood.map((v) => v * 1.5));   // where somebody stood a wet glass, more than once
  return b.geometry();
}
function flat2(b, pts, y, c) { for (let i = 2; i < pts.length; i++) b.tri(...[pts[0], pts[i - 1], pts[i]].map(([x, z]) => V(x, y, z)), c, V(0, 1, 0)); }
// A small round table on one turned leg and three splayed feet.
export function roundTableGeometry() {
  const b = new Builder(), wood = tone(0x8a6240), dark = wood.map((v) => v * .6), n = 14;
  turned(b, [[0, .688], [.36, .69], [.385, .7], [.385, .722], [.37, .732], [0, .7321]], n, (i, j) => (j === 5 ? wood.map((v) => v * (1.05 + .16 * hash(Math.floor(i / 2), 3))) : j > 1 ? wood : dark));
  turned(b, [[.026, .19], [.05, .25], [.03, .34], [.028, .5], [.045, .6], [.09, .688]], 8, (i, j) => wood.map((v) => v * (.7 + .08 * (j % 2))));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, P = (r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r); tube(b, [P(.02, .235), P(.13, .2), P(.24, .085), P(.31, .018)], { sides: 6, radius: (t) => .027 - .009 * t, tone: () => dark, capTone: dark }); }
  return b.geometry();
}
// A plain wooden chair: a saddle seat, turned legs with stretchers, a ladder back leaning away. Front +z.
export function woodChairGeometry() {
  const b = new Builder(), wood = tone(0x9a6e42), dark = wood.map((v) => v * .75), rod = (A, B, r, c = wood) => tube(b, [V(...A), V(...B)], { sides: 6, radius: () => r, tone: () => c, capTone: c });
  for (const s of [-1, 1]) {
    rod([s * .185, 0, .185], [s * .155, .44, .155], .019); rod([s * .185, 0, -.2], [s * .16, .44, -.165], .019);
    rod([s * .165, .455, -.17], [s * .185, .93, -.27], .017);
    rod([s * .175, .17, .172], [s * .175, .17, -.182], .011, dark);
  }
  rod([-.17, .235, .17], [.17, .235, .17], .011, dark);
  slabY(b, [[-.205, .2], [.205, .2], [.185, -.2], [-.185, -.2]], .437, .47, wood);
  for (const [y, h] of [[.6, .05], [.72, .05], [.86, .085]]) { const z = -.17 - .1 * (y - .455) / .475; box(b, wood.map((v) => v * (.95 + y * .15)), [0, y, z], [.345, h, .017]); }
  return b.geometry();
}
function slabY(b, pts, y0, y1, c) {   // an outline lying flat, with thickness
  flat2(b, pts, y1, c.map((v) => v * 1.1));
  for (let i = 2; i < pts.length; i++) b.tri(...[pts[0], pts[i - 1], pts[i]].map(([x, z]) => V(x, y0, z)), c.map((v) => v * .6), V(0, -1, 0));
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; b.quad(V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], y1, q[1]), V(p[0], y1, p[1]), c.map((v) => v * .8), V(p[0] + q[0], 0, p[1] + q[1])); });
}
// A cheap painting in a gilt frame, as sold by the gross to motels: 0 a mountain lake, 1 a farm in autumn, 2 a boat at sunset. Front +z, standing on its bottom edge.
export const PAINTINGS = 3;
export function paintingGeometry(k = 0) {
  const b = new Builder(), W = .84, H = .54, F = .06, Y = H / 2 + F, gilt = tone(0xb08a3c), w = W / 2, h = H / 2;
  box(b, 0x4a3a2a, [0, Y, .006], [W, H, .012]);
  for (const s of [-1, 1]) { box(b, gilt.map((v) => v * (s < 0 ? .75 : 1.1)), [0, Y + s * (h + F / 2), .0225], [W + 2 * F, F, .045]); box(b, gilt.map((v) => v * .92), [s * (w + F / 2), Y, .0225], [F, H, .045]); }
  const p = (layer, hex, pts) => flat(b, pts.map(([x, y]) => [x * w, Y + y * h]), hex, .0125 + layer * .003);
  const pine = (l, x, y, s) => { p(l, 0x1f3d2c, [[x - .07 * s, y], [x + .07 * s, y], [x, y + .5 * s]]); };
  if (k === 0) {
    p(0, 0x8fb4c8, rect(-1, .25, 1, 1)); p(0, 0xe6c9a2, rect(-1, -.15, 1, .25));
    p(1, 0x7d8fa6, [[-1, -.15], [-1, .3], [-.7, .5], [-.35, .1], [0, .72], [.3, .3], [.6, .55], [1, .15], [1, -.15]]);
    p(2, 0xf2eee4, [[-.16, .42], [0, .72], [.13, .53], [.05, .5], [0, .56], [-.07, .45]]); p(2, 0xf2eee4, [[.5, .47], [.6, .55], [.72, .43], [.6, .46]]);
    p(1, 0x4f86a0, rect(-1, -.6, 1, -.15)); p(2, 0xa9c4cc, [[-.3, -.3], [.4, -.3], [.25, -.25], [-.2, -.25]]); p(2, 0xa9c4cc, [[-.1, -.46], [.55, -.46], [.4, -.42], [0, -.42]]);
    p(1, 0x5c7a3c, rect(-1, -1, 1, -.6)); p(3, 0x4a6a34, [[-1, -.7], [-1, -.3], [-.55, -.5], [-.2, -.68]]);
    pine(4, -.82, -.5, 1.7); pine(5, -.62, -.62, 1.35); pine(4, .84, -.7, 1.9); pine(5, .66, -.75, 1.2);
  } else if (k === 1) {
    p(0, 0xa9c0c2, rect(-1, .3, 1, 1)); p(0, 0xe9d9ae, rect(-1, 0, 1, .3));
    p(1, 0x8a8f5c, [[-1, 0], [-1, .25], [-.5, .36], [.1, .16], [.6, .34], [1, .22], [1, 0]]);
    p(1, 0xc99a3a, rect(-1, -1, 1, 0)); for (let i = 0; i < 4; i++) p(2, 0xa87a2a, [[-1 + i * .5, -1], [-.86 + i * .5, -1], [.07 + i * .1, 0], [.04 + i * .1, 0]]);
    p(3, 0x9c3426, rect(.3, -.18, .72, .22)); p(3, 0x5a4a42, [[.25, .2], [.77, .2], [.66, .5], [.36, .5]]); p(4, 0xe8dcc4, rect(.45, -.18, .57, .06));
    p(3, 0x5a3c26, [[-.6, -.45], [-.5, -.45], [-.53, .1], [-.57, .1]]); p(4, 0xc4622a, circle(.3, 9, 0, 0).map(([x, y]) => [x - .55, y * 1.3 + .3])); p(5, 0xe08a34, circle(.17, 8, 0, 0).map(([x, y]) => [x - .62, y * 1.3 + .42]));
  } else {
    [[0xd9783c, .55, 1], [0xeda24e, .25, .55], [0xf6cf7c, -.1, .25]].forEach(([c, y0, y1]) => p(0, c, rect(-1, y0, 1, y1)));
    p(1, 0xfff0b8, [...Array.from({ length: 9 }, (_, i) => [.35 + .2 * Math.cos(i / 8 * Math.PI), -.1 + .32 * Math.sin(i / 8 * Math.PI)])]);
    p(0, 0x3f6f86, rect(-1, -.62, 1, -.1)); for (const [x, y, q] of [[.35, -.18, .22], [.33, -.3, .16], [.37, -.42, .1]]) p(1, 0xf2c06a, rect(x - q, y - .03, x + q, y + .02));
    p(1, 0xcdb27c, [[-1, -1], [1, -1], [1, -.75], [.3, -.62], [-.4, -.68], [-1, -.55]]);
    p(2, 0x5a3424, [[-.42, -.3], [-.02, -.3], [-.09, -.42], [-.35, -.42]]); p(2, 0xf4ead2, [[-.2, -.27], [-.2, .42], [.02, -.27]]); p(2, 0xe2d2ae, [[-.23, -.27], [-.23, .3], [-.4, -.27]]);
    for (const [x, y] of [[-.7, .6], [-.52, .72], [-.6, .45]]) p(1, 0x4a3a3a, [[x - .07, y + .05], [x, y], [x + .07, y + .05], [x, y + .025]]);
  }
  return b.geometry();
}


// The rooms' furniture as pieces of the building, each turning into the real thing (TYPES in main.js) once it's out. furnish(): main.js hands over their shapes before anything is built.
const FURNITURE = {};
export function furnish(shapes) {
  for (const [type, looks] of Object.entries(shapes)) FURNITURE[type] = looks.map((geo, k) => {
    const name = 'motel_' + type + k, g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.computeBoundingBox();
    const size = g.boundingBox.getSize(V(0, 0, 0)), at = g.boundingBox.getCenter(V(0, 0, 0));
    g.translate(-at.x, -at.y, -at.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
    SHAPES.push({ geo: name, base: name, fill: .5, indoors: true, make: () => g });
    return { name, size: size.toArray(), at };
  });
}
// where each stands in a room: [type, along the bay from the bed's side, z, which way it faces (0: the front, 1: across the room from the bed, -1: back toward it), how high up, what holds it]
const ROOM = [['bed', 1.27, -1.45, 1], ['nightstand', .43, -.42, 1], ['armchair', .9, 2.25, .62], ['dresser', 4.44, -1.45, -1], ['tv', 4.365, -1.45, -1, .748, 'dresser'],
  ['roundtable', 4.22, 1.3, 0], ['woodchair', 4.2, .62, .06], ['painting', .055, -1.45, 1, 1.32, 'wall']];


// ---------- How the place is laid out ----------
// Two rows of spaces face each other across a lane each way (AISLE wide). Cars come in at either end of the aisle, or through the gap in the middle of
// the far row: a road drawn into any of these joins up, and if none is, a driveway is laid from one of them to the nearest road (drivewayRoute()).
const STALL = 2.4, AISLE = 7.2, DEEP = 5.1, LOT = { x0: X0 - 4.9, x1: XE + .9, z0: 4.93, z1: 4.93 + 2 * DEEP + AISLE + .5, deep: DEEP };
const FAR = LOT.z0 + DEEP + AISLE, MID = LOT.z0 + DEEP + AISLE / 2, GAP = 4.8, FAR_ROW = 5;   // where the far row starts, the middle of the aisle, half the gap, spaces each side of it
const STALLS = [...Array.from({ length: BAYS * 2 }, (_, i) => X0 + (i + .5) * STALL), X1 + 1.6, X1 + 4.8];   // one for each room, two by the office
const FAR_STALLS = [-1, 1].flatMap((s) => Array.from({ length: FAR_ROW }, (_, i) => s * (GAP + (i + .5) * STALL)));
export const LAYOUT = {
  things: [                                                                    // [type, x, z, turned, height, variant]
    ...STALLS.map((x, i) => ['parkstone', x, LOT.z0 + .62, (hash(i, 6) - .5) * .09, .045]),
    ['vending', X1 + .62, 3.72, 0, .14, 0], ['vending', X1 + 1.64, 3.7, 0, .14, 1], ['bench', X1 + 4.55, 3.66, 0, .14],
    ...FAR_STALLS.map((x, i) => ['parkstone', x, FAR + DEEP - .62, (hash(i, 7) - .5) * .09, .045]),   // (last, so that saved maps' numbers for the others still hold)
  ],
  // is (x, z) within `pad` of the building or its lot? (nothing grows there)
  covers: (x, z, pad = 0) => x > LOT.x0 - pad && x < LOT.x1 + pad && z > ZB - .6 - pad && z < LOT.z1 + pad,
  lot: LOT,   // (roads stop at it: setRoadLots() in roads.js)
  gates: [{ at: [0, LOT.z1], out: [0, 1] }, { at: [LOT.x0, MID], out: [-1, 0] }, { at: [LOT.x1, MID], out: [1, 0] }],   // front, left, right
};
// The parking lot: old blacktop gone grey, cracked and patched, a stall marked out for each room and another row opposite, drips of oil in the middle of each.
// ground(x, z): how high the ground is there; it lies a few centimetres over it, its ragged edge tucked in.
export function lotGeometry(ground = () => 0) {
  const pos = [], col = [], tops = [0x6b6760, 0x716c64, 0x66625b, 0x77726a].map((h) => tone(h));
  const put = (x, z, y) => [x, ground(x, z) + y, z];
  const tri = (a, b, c, t) => { if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b]; for (const p of [a, b, c]) { pos.push(...p); col.push(...t); } };
  const { x0, x1, z0, z1, deep } = LOT, nx = 52, nz = 23, at = (i, j) => {
    const rough = (k) => (hash(i * 3 + j * 57, k) - .5), out = i === 0 || i === nx || j === nz, x = x0 + (x1 - x0) * i / nx + (i === 0 || i === nx ? rough(1) * .7 : rough(1) * .3), z = z0 + (z1 - z0) * j / nz + (j ? j === nz ? rough(2) * .7 : rough(2) * .3 : 0);
    return put(x, z, out ? -.05 : .045);
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const h = hash(Math.floor(i / 3) + 40 * Math.floor(j / 3), 4), t = tops[Math.floor(h * 4)].map((v) => v * (.95 + .1 * hash(i, j))), worn = i === 0 || i === nx - 1 || j === nz - 1 ? tone(0x7b6b56) : t;
    tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), worn); tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), worn);
  }
  const blot = (x, z, r, q, hex, y, k) => { const c = put(x, z, y), ring = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, f = .7 + .5 * hash(i, k); return put(x + Math.cos(a) * r * f, z + Math.sin(a) * q * f, y); }); ring.forEach((p, i) => tri(c, p, ring[(i + 1) % 9], tone(hex))); };
  const strip = (x, z, u, v, w, t, y) => { const l = Math.hypot(u - x, v - z), a = (v - z) / l * w / 2, c = (u - x) / l * w / 2; const p = [put(x - a, z + c, y), put(x + a, z - c, y), put(u + a, v - c, y), put(u - a, v + c, y)]; tri(p[0], p[1], p[2], t); tri(p[0], p[2], p[3], t); };
  for (const [i, [x, z, r, q]] of [[-19.6, 9, 1.3, .8], [-6, 13.4, 1.7, .9], [5.4, 12.2, 1, 1.2], [14.6, 14, 1.4, .7], [-13, 14.6, 1.1, .6], [9.4, 19.2, 1.2, .8], [-1.6, 20.4, 1.3, .7]].entries()) blot(x, z, r, q, i % 2 ? 0x57534d : 0x5d5851, .062, i);
  STALLS.forEach((x, i) => { blot(x + (hash(i, 1) - .5) * .5, z0 + 2.2 + hash(i, 2), .24 + .3 * hash(i, 3), .3 + .3 * hash(i, 5), 0x4d4943, .064, i + 20); });
  FAR_STALLS.forEach((x, i) => { blot(x + (hash(i, 11) - .5) * .5, FAR + DEEP - 2.2 - hash(i, 12), .24 + .3 * hash(i, 13), .3 + .3 * hash(i, 15), 0x4d4943, .064, i + 40); });
  // the lines, scuffed away in places
  const marks = [...Array.from({ length: BAYS * 2 + 1 }, (_, i) => X0 + i * STALL), X1 + 3.2, XE].map((x) => [x, z0 + .35]);
  for (const s of [-1, 1]) for (let i = 0; i <= FAR_ROW; i++) marks.push([s * (GAP + i * STALL), FAR + .05]);
  for (const [i, [x, from]] of marks.entries()) for (let k = 0; k < 9; k++) { const h = hash(i * 11 + k, 3); if (h < .14) continue; const a = from + (deep - .4) * k / 9; strip(x, a, x, a + (deep - .4) / 9 - (h > .75 ? .12 : 0), h > .6 ? .11 : .085, tone(0xd0c9b8, .72 + .3 * h), .068); }
  for (let i = 0; i < 13; i++) for (let k = 0; k < 3; k++) { const h = hash(i * 7 + k, 23), x = x0 + 2.2 + i * 3 + k * .5; if (h > .3 && x < x1 - 1.2) strip(x, MID, x + .5, MID, h > .65 ? .1 : .075, tone(0xc9a646, .6 + .35 * h), .068); }   // what's left of the dashes between the lanes
  // cracks wander across it, dry weeds in the widest
  const crack = (x, z, dir, n, k, w) => {
    for (let i = 0; i < n; i++) {
      const a = dir + (hash(k, i) - .5) * 1.5, u = x + Math.cos(a) * .55, v = z + Math.sin(a) * .55;
      if (u < x0 + .7 || u > x1 - .7 || v < z0 + .2 || v > z1 - .8) return;
      strip(x, z, u, v, w * (1 - .6 * i / n), hash(k, i + 30) > .72 ? tone(0x6f7044) : tone(0x2d2a27), .074);
      if (i === 4 && n > 8) crack(u, v, dir + (k % 2 ? 1.1 : -1.1), 5, k + 50, w * .7);
      x = u; z = v;
    }
  };
  [[-21, 8, .4], [-15, 15, -.3], [-9, 10.6, .3], [-2, 15.3, -.5], [1, 9.6, .7], [8, 14.8, -.4], [12, 8.4, .8], [16.4, 11, 2], [-14, 20.6, -.3], [2.4, 18.2, .5], [11, 21.2, -.5]].forEach(([x, z, a], i) => crack(x, z, a, 9 + i % 5, i + 3, .05));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
// The way from the lot to the nearest road within REACH metres: points on the map for a road item, or null when there's none, or when a road
// already runs into the lot. LAYOUT: the building's, with its gates; flat: its place (a matrix, standing level); routes: every road there, as lists of { x, z }.
const REACH = 45;
export function joinRoad(LAYOUT, flat, routes) {
  const v = new THREE.Vector3(), back = flat.clone().invert(), out = (p, w = 1) => { v.set(p[0], 0, p[1]); if (w) v.applyMatrix4(flat); else v.transformDirection(flat); return [v.x, v.z]; };
  let best = null;
  for (const r of routes) for (const p of r) if (Math.hypot(p.x - flat.elements[12], p.z - flat.elements[14]) < 45) { v.set(p.x, 0, p.z).applyMatrix4(back); if (LAYOUT.covers(v.x, v.z, .5)) return null; }
  LAYOUT.gates.forEach(({ at, out: o }, k) => {
    const G = out(at), w = out(o, 0);
    for (const r of routes) for (let i = 0; i < r.length; i++) {
      const dx = r[i].x - G[0], dz = r[i].z - G[1], d = Math.hypot(dx, dz), score = d * (k ? 1.4 : 1);
      if (d < REACH && dx * w[0] + dz * w[1] > d * .3 && (!best || score < best.score)) best = { score, d, G, w, r, i };
    }
  });
  if (!best) return null;
  const { d, G, w, r, i } = best, P = r[i], a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  let n = [-(b.z - a.z) / l, (b.x - a.x) / l]; if (n[0] * (G[0] - P.x) + n[1] * (G[1] - P.z) < 0) n = [-n[0], -n[1]];
  const on = (p, q, t) => [p[0] + q[0] * t, p[1] + q[1] * t], E = [P.x, P.z];
  return d < 7 ? [on(G, w, -.4), E] : [on(G, w, -.4), on(G, w, Math.min(3, d * .3)), on(E, n, Math.min(6, d * .45)), E];
}
export const drivewayRoute = (flat, routes) => joinRoad(LAYOUT, flat, routes);
