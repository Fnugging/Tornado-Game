// The gas station's one-piece parts (gasstation.js puts them up): the running hare logo and the signs it's part of, the neon OPEN
// sign and its chain, the window bars, the stickered door glass, the scratched kick plate, the drums, the stained awning, and the
// roadside sign's rusty post and crumbling footing. Each is one shape with its colours on its faces, so it comes off as one piece.
// They're drawn in metres round their own middle, then scaled into a unit box, as destruct.js draws its pieces.
import * as THREE from 'three';
import { Builder, tube } from './models.js';
import { turned, lines } from './motel.js';

export const RED = 0xa8443a, WINE = 0x74302b, YELLOW = 0xf0b414, AMBER = 0xb67c0c, CREAM = 0xc8bda4, IVORY = 0xf4ead2;
const STEEL = 0x625c50;
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const tone = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (i, k = 0) => { const h = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return h - Math.floor(h); };
const cloud = (x, y, z = 0) => .5 + .22 * Math.sin(x * 2.1 + z * 1.7 + 1.3 * Math.sin(y * 1.9)) + .17 * Math.sin(y * 3.7 - x * 2.9 + z) + .11 * Math.sin(z * 6.1 + x * 5.3 + y * 7.9);

const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// a quad with a colour at each corner, so stains and rust fade softly into the paint
function soft(b, P, C, out) {
  const n = V(0, 0, 0).crossVectors(P[1].clone().sub(P[0]), P[2].clone().sub(P[0])), order = n.dot(out) < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
  for (const i of order) { b.pos.push(P[i].x, P[i].y, P[i].z); b.col.push(...C[i]); }
}

// put into a unit box; base: the colour the piece is given (what its broken bits come out as), taken back out of the faces' own
function fit(b, size, base = 0xffffff, middle = [0, 0, 0]) {
  const c = tone(base);
  b.pos = b.pos.map((v, i) => (v - middle[i % 3]) / size[i % 3]);
  b.col = b.col.map((v, i) => v / c[i % 3]);
  return b.geometry();
}
// at: moves a point of the drawing to where it goes (the back of a two-sided sign is the front turned half round)
const FRONT = (x, y, z) => V(x, y, z), BACK = (x, y, z) => V(-x, y, -z);
const facing = (at, x, y, z) => at(x, y, z).sub(at(0, 0, 0));
function flat(b, pts, hex, z, at = FRONT, k = 1) {
  const P = pts.map(([x, y]) => new THREE.Vector2(x, y)), out = facing(at, 0, 0, 1), t = Array.isArray(hex) ? hex : tone(hex, k);
  for (const f of THREE.ShapeUtils.triangulateShape(P, [])) b.tri(...f.map((i) => at(P[i].x, P[i].y, z)), t, out);
}
function box(b, hex, [x, y, z], [w, h, d]) {
  const t = Array.isArray(hex) ? hex : tone(hex), P = (i, j, k) => V(x + i * w / 2, y + j * h / 2, z + k * d / 2);
  for (const s of [-1, 1]) {
    b.quad(P(s, -1, -1), P(s, 1, -1), P(s, 1, 1), P(s, -1, 1), t, V(s, 0, 0));
    b.quad(P(-1, s, -1), P(1, s, -1), P(1, s, 1), P(-1, s, 1), t, V(0, s, 0));
    b.quad(P(-1, -1, s), P(1, -1, s), P(1, 1, s), P(-1, 1, s), t, V(0, 0, s));
  }
}
const circle = (r, n, x = 0, y = 0, a0 = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(a0 + i / n * TAU), y + r * Math.sin(a0 + i / n * TAU)]);
const spun = (pts, a, x, y, k = 1) => pts.map(([u, v]) => [x + k * (u * Math.cos(a) - v * Math.sin(a)), y + k * (u * Math.sin(a) + v * Math.cos(a))]);

// ---- the logo: a red hare at full stretch over a disc that's white above and yellow below, with a thin white edge between it and the yellow (its colours a little brighter than paint, like a lit sign, so it reads in the shade) ----
const HARE = [   // (straight cuts, so it stays crisp)
  [468, 204], [460, 226], [420, 227], [403, 250], [404, 268], [488, 284], [507, 297], [500, 309], [460, 304], [414, 294], [488, 326], [497, 340], [484, 348], [440, 334], [380, 304],
  [270, 281], [218, 254], [172, 283], [112, 300], [48, 336], [33, 326], [40, 308], [84, 268], [22, 306], [2, 304], [2, 290], [50, 246], [78, 230], [122, 229],
  [124, 217], [102, 206], [98, 176], [114, 157], [138, 148], [146, 178], [200, 156], [246, 158], [320, 181], [368, 180], [376, 168],
  [312, 138], [285, 105], [302, 99], [352, 120], [316, 84], [324, 74], [350, 82], [388, 118], [404, 150], [446, 173],
].map(([x, y]) => [(x - 253) / 231, (212 - y) / 231]);
// the badge: radius R, its middle at (x, y), standing from z0 out to z1
const DUSTY = tone(0xd2c4a6, 2.2);   // its white, yellowed by sun and dust
function badge(b, R, x, y, z0, z1, { at = FRONT, n = 32, back = false, raise = R * .1 } = {}) {
  const d = z1 - z0, ring = circle(R, n, x, y), field = circle(R * .925, n, x, y), out = facing(at, 0, 0, 1), P = ([u, v], z) => at(u, v, z);
  const f0 = z0 + d * .88, f1 = z0 + d * .92;   // the field, and the rim just proud of it
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, up = i < n / 2;
    b.quad(P(ring[i], z0), P(ring[j], z0), P(ring[j], f1), P(ring[i], f1), tone(AMBER, .8), facing(at, ring[i][0] + ring[j][0] - 2 * x, ring[i][1] + ring[j][1] - 2 * y, 0));
    b.quad(P(ring[i], f1), P(ring[j], f1), P(field[j], f1), P(field[i], f1), tone(AMBER), out);
    b.quad(P(field[i], f1), P(field[j], f1), P(field[j], f0), P(field[i], f0), tone(AMBER), facing(at, 2 * x - field[i][0] - field[j][0], 2 * y - field[i][1] - field[j][1], 0));
    if (back) b.tri(P([x, y], z0), P(ring[i], z0), P(ring[j], z0), tone(AMBER, .8), facing(at, 0, 0, -1));
    b.tri(P([x, y], f0), P(field[i], f0), P(field[j], f0), up ? DUSTY : tone(YELLOW, 1.15), out);
  }
  // the hare stands out like the enamel lettering, in the same red as BOLT, so its edges catch the sun as the letters' do
  const k = R * .77, body = HARE.map(([u, v]) => [x + u * k, y + v * k]), red = tone(RED, 2.2), z2 = f0 + raise;
  body.forEach(([u, v], i) => {   // the white edge: a strip along each side of its outline, run on a little at the corners
    const [p, q] = body[(i + 1) % body.length], l = Math.hypot(p - u, q - v), w = .045 * k, c = (p - u) / l * w, s = (q - v) / l * w;
    flat(b, [[u - c * .5 + s, v - s * .5 - c], [p + c * .5 + s, q + s * .5 - c], [p + c * .5 - s, q + s * .5 + c], [u - c * .5 - s, v - s * .5 + c]], DUSTY, f0 + d * .08, at);
  });
  flat(b, body, red, z2, at);
  const turn = Math.sign(THREE.ShapeUtils.area(body.map(([u, v]) => new THREE.Vector2(u, v))));
  body.forEach((p, i) => { const q = body[(i + 1) % body.length]; b.quad(P(p, f0), P(q, f0), P(q, z2), P(p, z2), red, facing(at, (q[1] - p[1]) * turn, (p[0] - q[0]) * turn, 0)); });
  flat(b, circle(.034 * k, 8, x + .77 * k, y + .125 * k), DUSTY, z2 + d * .08, at);   // its eye
}
// ---- the store's tall sign: a yellow slab with a red face, 24 Hours on it, and the round sign standing clear at the top; all one piece ----
export const PYLON = { size: [1.78, 2.9, 1.15], at: [-.574, 4.4, 2.75] };
function pylon(letters) {
  const b = new Builder(), [X, Y, Z] = PYLON.at, on = (hex, x, y0, y1, z, w, d) => box(b, hex, [x - X, (y0 + y1) / 2 - Y, z - Z], [w, y1 - y0, d]);
  on(YELLOW, X, 2.97, 4.9, 2.535, 1.432, .701);   // (all of it stops behind the round sign, so only the circle shows above)
  on(RED, X, 3.054, 4.95, 2.928, 1.228, .237);
  on(WINE, X, 3.307, 4.86, 3.056, .965, .059);
  for (const x of [-1.103, -.045]) on(STEEL, x, 3.09, 4.8, 3.081, .055, .074);
  const word = (text, y, w, h) => { const P = letters(text).attributes.position; for (let i = 0; i < P.count; i += 3) b.tri(...[0, 1, 2].map((j) => V(P.getX(i + j) * w, y - Y + P.getY(i + j) * h, 3.0955 - Z + P.getZ(i + j) * .05)), tone(YELLOW)); };
  word('24', 3.845, .6, .35); word('Hours', 3.49, .86, .235);
  badge(b, .875, 0, 4.97 - Y, 3.05 - Z, 3.325 - Z, { back: true });
  return fit(b, PYLON.size, CREAM);
}
// ---- the roadside sign: the round sign on both sides, with its wings; and the GAS board under it, lettered on both sides ----
export const MEDAL = [4.7, 3, .44], BOARD = [2.02, .692, .486];
function medal() {
  const b = new Builder();
  for (const at of [FRONT, BACK]) badge(b, 1.5, 0, 0, 0, .22, { at, n: 40 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(b, [RED, CREAM, YELLOW][i], [s * (1.833 - i * .138), .157 - i * .226, 0], [1.012 - i * .249, .167, .092]);
  return fit(b, MEDAL, CREAM);
}
function board(letters) {
  const b = new Builder(), P = letters.attributes.position, t = DUSTY;
  box(b, RED, [0, 0, 0], [2.02, .692, .314]);
  for (const s of [1, -1]) {
    for (const y of [-.29, .29]) box(b, YELLOW, [0, y, s * .16], [1.9, .028, .014]);
    for (let i = 0; i < P.count; i += 3) b.tri(...[0, 1, 2].map((j) => V(s * P.getX(i + j) * 1.3, P.getY(i + j) * .43, s * (P.getZ(i + j) * .092 + .197))), t);
  }
  return fit(b, BOARD, CREAM);
}

// ---- the OPEN sign: red neon letters in an yellow neon border on a black board, and the chain it hangs by ----
export const NEON = [1.06, .48, .07], CHAIN = [.036, .5, .036];
function neon() {
  const b = new Builder(), red = [7, .32, .2], glow = [6.5, 4.2, .3];
  box(b, 0x14151b, [0, 0, -.022], [1.04, .46, .02]);
  const line = (pts, r, t, z = .012) => tube(b, pts.map(([x, y]) => V(x, y, z)), { sides: 5, radius: () => r, tone: () => t, capTone: t });
  const strip = (pts, w, t) => { for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i - 1], [u, v] = pts[i], l = Math.hypot(u - x, v - y) || 1, p = (y - v) / l * w, q = (u - x) / l * w; b.quad(V(x + p, y + q, -.008), V(x - p, y - q, -.008), V(u - p, v - q, -.008), V(u + p, v + q, -.008), t, V(0, 0, 1)); if (i > 1) flat(b, circle(w, 8, x, y), t, -.008); } };   // (its glow on the board)
  const W = .15, H = .25, letters = [
    [[[.5, 1], [.16, .93], [0, .7], [0, .3], [.16, .07], [.5, 0], [.84, .07], [1, .3], [1, .7], [.84, .93], [.5, 1]]],
    [[[0, 0], [0, 1], [.7, 1], [.96, .9], [1, .73], [.94, .56], [.7, .47], [0, .47]]],
    [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .52], [.8, .52]]],
    [[[0, 0], [0, 1]], [[0, 1], [1, 0]], [[1, 0], [1, 1]]],
  ];
  letters.forEach((strokes, i) => strokes.forEach((s) => { const pts = s.map(([x, y]) => [(i - 1.5) * .208 + (x - .5) * W, (y - .5) * H]); strip(pts, .03, [.9, .02, .02]); line(pts, .0125, red); }));
  const edge = [], hw = .478, hh = .19, r = .06;
  for (const [cx, cy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i < 4; i++) { const q = (a + i / 3) * Math.PI / 2; edge.push([cx * (hw - r) + r * Math.cos(q), cy * (hh - r) + r * Math.sin(q)]); }
  edge.push(edge[0]); strip(edge, .026, [.8, .5, .03]); line(edge, .011, glow);
  return fit(b, NEON);
}
function chain() {
  const b = new Builder(), N = 9, L = CHAIN[1] / N;
  for (let i = 0; i < N; i++) {
    const y = -CHAIN[1] / 2 + (i + .5) * L, turn = i % 2, pts = Array.from({ length: 7 }, (_, j) => { const a = j / 6 * TAU, u = .013 * Math.cos(a), v = y + L * .62 * Math.sin(a); return turn ? V(0, v, u) : V(u, v, 0); });
    tube(b, pts, { sides: 3, radius: () => .0042, tone: () => tone(0xb4b6b2, i % 3 ? 1 : .8), caps: [false, false] });
  }
  return fit(b, CHAIN);
}

// ---- iron bars over the display window, bolted to its frame ----
export const BARS = [2.72, 1.44, .09];
function bars() {
  const b = new Builder(), iron = tone(0x4a4c50), rust = tone(0x7a4a2c), N = 13;
  const rail = (y) => box(b, 0x3e4044, [0, y, -.004], [2.7, .042, .014]);
  for (const y of [-.52, .52]) rail(y);
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - .5) * 2.52;
    tube(b, Array.from({ length: 6 }, (_, j) => V(x, (j / 5 - .5) * 1.4, .014)), { sides: 6, radius: () => .0125, tone: () => iron, capTone: iron, faceTone: (p) => blend(iron, rust, cloud(x * 9, p.y * 7) > .62 || p.y < -.55 && hash(i, 4) > .4 ? .75 : 0) });
  }
  for (const x of [-1.33, 1.33]) for (const y of [-.52, .52]) box(b, 0x2e3033, [x, y, -.02], [.05, .08, .05]);
  return fit(b, BARS, 0x4a4c50);
}

// ---- the door's glass with stickers on it, and the scratched steel plate along its foot ----
export const DOORGLASS = [.83, .8, .02], KICK = [.78, .27, .036];
function doorGlass() {
  const b = new Builder();
  box(b, 0xa9c6cc, [0, 0, -.005], [.83, .8, .01]);
  for (const [x, w] of [[-.17, .05], [-.06, .022]]) flat(b, [[x - w, -.39], [x + w, -.39], [x + w + .3, .39], [x - w + .3, .39]], 0xc6dde0, .0032);   // the sky's shine across it
  const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .45 : 1, a = i * Math.PI / 5; return [r * Math.sin(a), r * Math.cos(a)]; });
  const card = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]], shield = [[0, -1], [.62, -.5], [.8, .15], [.75, .8], [0, .95], [-.75, .8], [-.8, .15], [-.62, -.5]];
  // [outline, size, x, y, turn, colour, what's printed on it, its size, its colour]
  [
    [circle(1, 14), .085, -.29, -.27, 0, 0xf2c230, star, .6, 0x2a2a2e], [card(1, .55), .1, -.07, -.3, .12, 0x2f9a58, card(1, .13), .72, IVORY], [shield, .085, .13, -.27, -.1, 0xf3efe2, shield, .72, 0x7a3fa0],
    [card(1, .7), .085, .31, -.3, -.16, 0xe0418a, circle(1, 8), .4, 0xffe27a], [circle(1, 12), .062, .325, -.13, 0, 0x27a7b8, circle(1, 10), .6, 0xf3efe2], [star, .085, -.32, -.09, .3, 0xd23a2c, circle(1, 6), .3, 0xffe27a],
    [card(.62, 1), .075, -.17, -.12, -.2, 0x3c5fd0, card(.62, .2), .75, 0xffe27a], [card(1, .45), .1, .27, .3, .08, 0xf2e9d0, card(1, .12), .8, 0xd23a2c], [circle(1, 12), .05, .06, -.12, 0, 0xef7d22, star, .6, IVORY],
  ].forEach(([pts, k, x, y, a, hex, print, q, ink]) => { flat(b, spun(pts, a, x, y, k), hex, .0068); flat(b, spun(print, a, x, y, k * q), ink, .0102); });
  return fit(b, DOORGLASS, 0xa9c6cc);
}
function kickPlate() {
  const b = new Builder(), w = .76, h = .25, z = .012, nx = 16, ny = 6, base = tone(0x8f8e88), dirt = tone(0x5f5344), rust = tone(0x7d4a28);
  const worn = (x, y) => { const n = cloud(x * 13, y * 19, 2), up = (y / h + .5) + (cloud(x * 21, 3) - .5) * .5; return blend(blend(base, dirt, .7 * step(.42, .75, n)), rust, .85 * (1 - step(.02, .42, up))); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {   // dulled and dirty, rust creeping up from the foot
    const [x0, x1] = [i, i + 1].map((v) => (v / nx - .5) * w), [y0, y1] = [j, j + 1].map((v) => (v / ny - .5) * h), q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    soft(b, q.map(([x, y]) => V(x, y, z)), q.map(([x, y]) => worn(x, y)), V(0, 0, 1));
  }
  for (const s of [-1, 1]) { b.quad(V(s * w / 2, -h / 2, -.014), V(s * w / 2, h / 2, -.014), V(s * w / 2, h / 2, z), V(s * w / 2, -h / 2, z), dirt, V(s, 0, 0)); b.quad(V(-w / 2, s * h / 2, -.014), V(w / 2, s * h / 2, -.014), V(w / 2, s * h / 2, z), V(-w / 2, s * h / 2, z), dirt, V(0, s, 0)); }
  for (let i = 0; i < 30; i++) {   // scratches from boots and trolleys: bright where fresh, dark where old
    const L = .05 + .17 * hash(i, 1) ** 2, a = (hash(i, 2) - .5) * 1.5 + (i % 5 ? 0 : 1.2), hx = Math.cos(a) * L / 2, hy = Math.sin(a) * L / 2, t = .0016 + .0026 * hash(i, 6), px = -Math.sin(a) * t, py = Math.cos(a) * t;
    const x = (hash(i, 7) - .5) * (w - 2 * Math.abs(hx) - .03), y = (hash(i, 8) - .5) * Math.max(0, h - 2 * Math.abs(hy) - .02), c = i % 3 ? tone(0xe9e7de) : tone(0x34302a), o = z + .0035 + i % 3 * .001;
    b.tri(V(x - hx, y - hy, o), V(x + px, y + py, o), V(x + hx, y + hy, o), c, V(0, 0, 1)); b.tri(V(x - hx, y - hy, o), V(x + hx, y + hy, o), V(x - px, y - py, o), c, V(0, 0, 1));
  }
  for (const x of [-.35, .35]) for (const y of [-.1, .1]) flat(b, circle(.0085, 6, x, y), 0xc4c2ba, z + .008);
  return fit(b, KICK, 0x8f8e88);
}

// ---- steel drums, scuffed to bare metal round the hoops, with oil and rust run down their sides ----
function drum(hex, k) {
  const b = new Builder(), N = 20, paint = tone(hex), bare = tone(0x8d8a84), rust = tone(0x70432a), oil = tone(0x17140f);
  const prof = [[-.5, .95], [-.485, 1], [-.46, .96], [-.38, .95], [-.29, .95], [-.2, .95], [-.18, 1], [-.15, 1], [-.13, .95], [-.04, .95], [.05, .95], [.13, .95], [.15, 1], [.18, 1], [.2, .95], [.29, .95], [.38, .95], [.46, .96], [.485, 1], [.5, .96], [.47, .9]];
  const at = (j, i) => V(prof[j][1] * Math.cos(i / N * TAU), prof[j][0], prof[j][1] * Math.sin(i / N * TAU));
  const runs = [[1.2, .34, .5, 0], [2.5, .2, .8, 1], [3.9, .28, .55, 0], [5.4, .22, .95, 1]];   // [round it, how wide, how far down, rust or oil]
  const worn = (j, i) => {
    const y = prof[j][0], a = (i % N) / N * TAU, X = Math.cos(a), Z = Math.sin(a), n = cloud(X * 1.5 + k, y * 5, Z * 1.5 + k);
    let c = blend(paint, rust, .8 * Math.max(step(.36, .16, n), (1 - step(-.5, -.36, y)) * step(.3, .6, cloud(X * 2 + 4, k, Z * 2))));
    for (const [m, w, L, dark] of runs) { const d = Math.abs(((a + k - m) % TAU + TAU + Math.PI) % TAU - Math.PI) / w; c = blend(c, dark ? oil : rust, .75 * (1 - step(.3, 1, d)) * (1 - step(L - .25, L, .5 - y))); }
    return blend(c, bare, prof[j][1] === 1 ? .6 * step(.5, .68, cloud(X * 3 + k, y * 7, Z * 3)) : .55 * step(.78, .86, n));   // (scuffed bare, most of all on the hoops)
  };
  for (let j = 1; j < prof.length; j++) for (let i = 0; i < N; i++) {
    const a = i / N * TAU, q = [[j - 1, i], [j - 1, i + 1], [j, i + 1], [j, i]];
    soft(b, q.map((v) => at(...v)), q.map((v) => worn(...v)), j === prof.length - 1 ? V(-Math.cos(a), 0, -Math.sin(a)) : V(Math.cos(a + .15), prof[j - 1][1] - prof[j][1], Math.sin(a + .15)));
  }
  const top = prof.length - 1;
  for (let i = 0; i < N; i++) { b.tri(V(0, .47, 0), at(top, i), at(top, i + 1), blend(paint, i % 5 ? rust : oil, .25 + .4 * hash(i, k + 5)), V(0, 1, 0)); b.tri(V(0, -.5, 0), at(0, i), at(0, i + 1), rust, V(0, -1, 0)); }
  for (const [x, z, r] of [[.55, .3, .13], [-.5, -.45, .07]]) flatDisc(b, x, .492, z, r, bare);
  return fit(b, [1, 1, 1], hex);
}
function flatDisc(b, x, y, z, r, t) { for (let i = 0; i < 8; i++) b.tri(V(x, y, z), V(x + r * Math.cos(i / 8 * TAU), y, z + r * Math.sin(i / 8 * TAU)), V(x + r * Math.cos((i + 1) / 8 * TAU), y, z + r * Math.sin((i + 1) / 8 * TAU)), t, V(0, 1, 0)); }

// ---- a strip of awning (its colour is the piece's own): brown tide marks where rain has pooled and dried, worst along the front.
// Three strips side by side make one run of stains, which then repeats, so a stain carries on from one strip to the next ----
function canvas(kind, k) {
  const b = new Builder(), slope = kind === 'top', nx = 4, ny = slope ? 13 : 4, W = .36, L = slope ? 1.083 : .177, damp = [.86, .75, .56], tide = [.62, .45, .27];
  const pools = slope ? [[.5, .12, .15], [1.35, .36, .2], [2.45, -.05, .13], [2.1, .43, .12], [.1, -.3, .1], [1.7, -.22, .08]] : [[.45, -.4, .1], [1.4, .35, .11], [2.4, -.3, .13]];   // [strip, down the slope, size in metres]
  const wave = (u, n, s) => Math.sin(u / 3 * TAU * n + s), stain = (x, v) => {
    const u = k + x + .5, y = v * L;
    let c = [1, 1, 1];
    for (const [pu, pv, r] of pools) {
      const du = ((u - pu + 4.5) % 3 + 3) % 3 - 1.5, d = Math.hypot(du * W, y - pv * L) / r + .13 * wave(u, 3, pu * 5) + .1 * Math.sin(y * 31 + pu * 3) + .06 * wave(u, 7, y * 23);
      c = blend(c, damp, .75 * (1 - step(.8, 1, d))); c = blend(c, tide, .75 * step(.62, .88, d) * (1 - step(.92, 1.1, d)));
    }
    const wet = slope ? step(.3, .5, v + .07 * wave(u, 5, 1) + .05 * wave(u, 8, 0)) : 1 - step(-.5, -.05, v + .16 * wave(u, 4, 2) + .1 * wave(u, 9, 0));
    return blend(c, tide, .6 * wet);
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [x0, x1] = [i / nx - .5, (i + 1) / nx - .5], [v0, v1] = [j / ny - .5, (j + 1) / ny - .5], q = [[x0, v0], [x1, v0], [x1, v1], [x0, v1]];
    soft(b, q.map(([x, v]) => slope ? V(x, .5, v) : V(x, v, .5)), q.map((p) => stain(...p)), slope ? V(0, 1, 0) : V(0, 0, 1));
  }
  for (const [n, u, w] of [[V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], [V(-1, 0, 0), V(0, 1, 0), V(0, 0, 1)], ...(slope ? [[V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)], [V(0, 0, -1), V(1, 0, 0), V(0, 1, 0)]] : [[V(0, 0, -1), V(1, 0, 0), V(0, 1, 0)], [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)]])]) {
    const q = (i, j) => n.clone().multiplyScalar(.5).addScaledVector(u, i / 2).addScaledVector(w, j / 2);
    b.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), damp, n);
  }
  return b.geometry();
}

// ---- the roadside sign's post, silver gone to rust in patches; and its footing, cracked, with a corner crumbled away ----
function rustPost() {
  const b = new Builder(), N = 12, R = 34, silver = tone(0xa9adb0), rust = tone(0x8a4a26), dark = tone(0x5c3420);
  const worn = (i, j) => {
    const a = (i % N) / N * TAU, y = j / R, n = cloud(Math.cos(a) * 1.1, y * 11, Math.sin(a) * 1.1) + .35 * Math.max(0, 1 - y / .2) + .2 * Math.max(0, 1 - Math.abs(y - .76) / .07);
    return blend(blend(silver.map((v) => v * (.92 + .12 * Math.sin(a * 3 + y * 40))), rust, .9 * step(.5, .68, n)), dark, .8 * step(.74, .95, n));
  };
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], a = i / N * TAU;
    soft(b, q.map(([u, v]) => V(Math.cos(u / N * TAU), v / R - .5, Math.sin(u / N * TAU))), q.map((v) => worn(...v)), V(Math.cos(a + .26), 0, Math.sin(a + .26)));
  }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) b.tri(V(0, s / 2, 0), V(Math.cos(i / N * TAU), s / 2, Math.sin(i / N * TAU)), V(Math.cos((i + 1) / N * TAU), s / 2, Math.sin((i + 1) / N * TAU)), rust, V(0, s, 0));
  return fit(b, [1, 1, 1], 0xa9adb0);
}
export const FOOT = [.9, .3, .9];
function footing() {
  const b = new Builder(), S = 7, N = S * 4, grey = tone(0x8a8478), pale = tone(0xa9a294), dark = tone(0x2c2822), H = .3;
  // its outline a quarter side at a time, and how much has broken off there: one corner gone, bites out of the edges elsewhere
  const square = Array.from({ length: N }, (_, i) => { const s = Math.floor(i / S), t = (i % S) / S - .5, [x, z] = [[t, .5], [.5, -t], [-t, -.5], [-.5, t]][s]; return [x * .9, z * .9]; });
  const loss = square.map(([x, z], i) => { const c = Math.hypot(x - .45, z - .45), e = Math.hypot(x + .45, z - .45); return Math.max(0, 1 - c / .36) * .2 + Math.max(0, 1 - e / .2) * .09 + (hash(i, 3) > .66 ? .055 * hash(i, 4) : 0); });
  const ringAt = (y, k, rough) => square.map(([x, z], i) => { const l = Math.hypot(x, z), r = 1 - (loss[i] * k + rough * hash(i, y * 50)) / l; return V(x * r, y, z * r); });
  const rows = [ringAt(0, .1, .01), ringAt(.1, .45, .018), ringAt(.2, .85, .018), ringAt(.275, 1, .02), ringAt(H, 1.12, .035)];
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < N; i++) {
    const n = (i + 1) % N, broken = (loss[i] + loss[n]) / 2 > .03, m = rows[j][i].clone().add(rows[j - 1][n]);
    b.quad(rows[j - 1][i], rows[j - 1][n], rows[j][n], rows[j][i], (broken ? pale : grey).map((v) => v * (.8 + .32 * hash(i, j + 11))), V(m.x, j > 3 ? .8 : .1, m.z));
  }
  const top = rows[4];
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N, mid = [top[i], top[n]].map((p) => V(p.x * .55, H, p.z * .55));
    b.quad(mid[0], mid[1], top[n], top[i], grey.map((v) => v * (.92 + .2 * hash(i, 21))), V(0, 1, 0)); b.tri(V(0, H, 0), mid[0], mid[1], grey.map((v) => v * (.95 + .12 * hash(i, 22))), V(0, 1, 0));
  }
  // cracks: across the top from the post to the edge, and on down the side
  for (const [c, i] of [3, 8, 13, 17, 24].entries()) {
    const e = top[i], l = Math.hypot(e.x, e.z), dx = e.x / l, dz = e.z / l, w = (t) => .004 + .008 * t, path = Array.from({ length: 7 }, (_, j) => { const t = j / 6, s = (hash(c, j + 31) - .5) * .075 * Math.sin(t * Math.PI), r = .16 + (l - .16) * t; return [dx * r - dz * s, dz * r + dx * s, w(t)]; });
    for (let j = 1; j < 7; j++) { const [x, z, a] = path[j - 1], [u, v, q] = path[j]; b.quad(V(x - dz * a, H + .004, z + dx * a), V(x + dz * a, H + .004, z - dx * a), V(u + dz * q, H + .004, v - dx * q), V(u - dz * q, H + .004, v + dx * q), dark, V(0, 1, 0)); }
    if (c % 2 === 0 || c === 1) for (let j = 4; j > 1; j--) { const p = rows[j][i], q = rows[j - 1][i], t = .012 * (j - 1) / 3, u = .012 * (j - 2) / 3, o = .006; b.quad(V(p.x + dx * o - dz * t, p.y + .002, p.z + dz * o + dx * t), V(p.x + dx * o + dz * t, p.y + .002, p.z + dz * o - dx * t), V(q.x + dx * o + dz * u, q.y, q.z + dz * o - dx * u), V(q.x + dx * o - dz * u, q.y, q.z + dz * o + dx * u), dark, V(dx, 0, dz)); }
  }
  // what has broken off, lying round it
  for (const [i, [x, z, r]] of [[.43, .42, .07], [.52, .3, .042], [.34, .53, .05], [.56, .47, .032], [-.42, .52, .038], [.45, .58, .026], [-.54, .4, .028], [.55, -.12, .026]].entries()) {
    const ring = Array.from({ length: 5 }, (_, k) => { const a = k / 5 * TAU + i, q = r * (.75 + .5 * hash(i, k)); return V(x + q * Math.cos(a), 0, z + q * Math.sin(a)); }), tip = V(x + r * .2, r * (.75 + .4 * hash(i, 9)), z - r * .1), lift = ring.map((p, k) => V(x + (p.x - x) * .8, r * (.4 + .35 * hash(i, k + 5)), z + (p.z - z) * .8));
    ring.forEach((p, k) => { const n = (k + 1) % 5, out = V(p.x + ring[n].x - 2 * x, r * .3, p.z + ring[n].z - 2 * z), t = pale.map((v) => v * (.75 + .3 * hash(i, k + 15))); b.quad(p, ring[n], lift[n], lift[k], t, out); b.tri(lift[k], lift[n], tip, pale, V(0, 1, 0)); });
  }
  return fit(b, FOOT, 0x8a8478, [0, .15, 0]);
}

// ---- the bucket of heavy-duty grease on the mechanic's toolbox: a yellow pail, GREASE round it in black, a steel lid pressed down on it and some of the stuff run down the front and sides. Its foot at y 0 ----
export const BUCKET = [.38, .39, .38];
export function greaseBucketGeometry() {
  const b = new Builder(), n = 14, paint = tone(YELLOW), steel = tone(0x8f8d86), black = tone(0x1d1b1a), R = (y) => .15 + .01 * y / .34;
  turned(b, [[0, 0], [.148, 0], [.1505, .012], [R(.09), .09], [R(.105), .105], [R(.25), .25], [R(.265), .265], [R(.33), .33], [.166, .333], [.166, .347], [.155, .347], [.15, .322]], n, (i, j) => (j < 3 || j > 7 ? steel : j === 4 || j === 6 ? black : j === 5 ? tone(IVORY, .95) : paint).map((v) => v * (.88 + .2 * hash(i, j))));
  turned(b, [[0, .34], [.1695, .34], [.1695, .36], [.165, .367], [.154, .367], [.148, .356], [.085, .356], [.078, .363], [0, .363]], n, (i, j) => steel.map((v) => v * ([.6, .85, 1.2, 1.25, .7, 1.05, .8, 1.15][j] ?? 1) * (.95 + .1 * hash(i, j + 20))));   // the lid: a rolled rim, a dished top and a ring pressed in it
  const on = (x, y, d) => { const r = R(y) + d; return V(r * Math.sin(x / .15), y, r * Math.cos(x / .15)); };
  for (const s of lines('GREASE', -.158, .139, .316, .076)) for (let i = 1; i < s.length; i++) {
    const W = .008, [x0, y0] = s[i - 1], [u0, v0] = s[i], l = Math.hypot(u0 - x0, v0 - y0) || 1, dx = (v0 - y0) / l * W, dy = (u0 - x0) / l * W, x = x0 - dy * .7, y = y0 - dx * .7, u = u0 + dy * .7, v = v0 + dx * .7;   // (each stroke runs a little past its ends, so the corners fill in)
    b.quad(on(x - dx, y + dy, .006), on(x + dx, y - dy, .006), on(u + dx, v - dy, .006), on(u - dx, v + dy, .006), black, V(Math.sin((x + u) / .3), 0, Math.cos((x + u) / .3)));
  }
  for (const [x, y0, w] of [[.27, .12, .02], [.31, .2, .014], [-.3, .23, .016]]) b.quad(on(x - w, .33, .005), on(x + w, .33, .005), on(x + w * .6, y0, .005), on(x - w * .6, y0, .005), tone(0x4a2e16), V(Math.sin(x / .15), 0, Math.cos(x / .15)));
  // more of it seeping out from below the lid's rim at the front (the rim itself stays clean), running down in thick drops, clear of the word
  const ooze = [0x3d2612, 0x6b4522, 0x4a2e16].map((c) => tone(c)), wall = (y, d) => (y > .332 ? .1668 : R(y)) + d, spot = (x, y, d) => { const r = wall(y, d); return V(r * Math.sin(x / .15), y, r * Math.cos(x / .15)); };
  for (const [x, y1, w] of [[-.19, .05, .0135], [-.152, .232, .01], [-.05, .285, .0085], [.098, .226, .0125], [.183, .115, .012]]) {
    const L = .333 - y1, rows = [[.3396, 2, .0004], [.334, 1.75, .0014], [.327, 1.3, .006], [.333 - L * .4, .8, .006], [y1 + w * 2.4, .85, .007], [y1 + w * 1.1, 1.15, .008], [y1 + w * .3, .75, .007], [y1, .12, .005]];
    const G = rows.map(([y, k, d]) => [-1, -.35, .35, 1].map((q) => spot(x + q * w * k, y, d + (Math.abs(q) < 1 ? (y > .332 ? .0012 : .0045) : 0))));
    for (let i = 1; i < G.length; i++) for (let k = 1; k < 4; k++) b.quad(G[i - 1][k - 1], G[i - 1][k], G[i][k], G[i][k - 1], ooze[k === 1 ? 1 : k === 2 ? 2 : 0], V(Math.sin(x / .15), 0, Math.cos(x / .15)));
  }
  tube(b, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return V(.165 * Math.cos(a), .3 - .075 * Math.sin(a), -.172 * Math.sin(a) - .004); }), { sides: 4, radius: () => .005, tone: () => steel, capTone: steel });   // the handle, hanging down behind
  return b.geometry();
}

// every shape, for destruct.js's list. letters(word): the enamel lettering (gasstation.js); clear: drawn as see-through glass
export const AWNINGS = 3;
export function gasShapes(letters) {
  const list = [
    ['roundBadge', () => { const b = new Builder(); badge(b, .5, 0, 0, -.5, .5, { n: 20, raise: .4 }); return b.geometry(); }, .7],
    ['signPylon', () => pylon(letters), .55], ['signDisc', medal, .31], ['gasBoard', () => board(letters('GAS')), .66], ['neonOpen', neon, .5], ['gasChain', chain, .2], ['windowBars', bars, .06], ['doorGlass', doorGlass, .5], ['kickPlate', kickPlate, .7],
    ['drumBlack', () => drum(0x2b2c2e, 0), .75, { round: true }], ['drumRed', () => drum(0xb02a1f, 3), .75, { round: true }], ['rustPost', rustPost, .785, { round: true }], ['brokenFoot', footing, .9],
    ['greaseBucket', () => { const g = greaseBucketGeometry(); return g.translate(0, -BUCKET[1] / 2, 0).scale(...BUCKET.map((v) => 1 / v)); }, .6, { indoors: true }],
    ['clearPane', () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), 1, { clear: true }],
    ...Array.from({ length: AWNINGS }, (_, i) => ['awningTop' + i, () => canvas('top', i), 1]), ...Array.from({ length: AWNINGS }, (_, i) => ['awningEdge' + i, () => canvas('edge', i), 1]),
  ];
  return list.map(([geo, make, fill, more]) => { let g; return { geo, base: geo, fill, make: () => g ??= make(), ...more }; });
}
