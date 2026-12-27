// ---------- The lodge: a great old log lodge under one wide roof, with two galleries of peeled poles, stone chimneys and red doors and windows ----------
// Placed from the World Builder as one thing ('lodge'), which setOutSite() in main.js sets out with everything in LAYOUT: the gravel in front
// (lotGeometry) and a row of red lawn chairs, each a thing of its own (TYPES in main.js: 'lawnchair').
// Metres, y up, the front +z, x along the building, the ridge running front to back.
import * as THREE from 'three';
import { V, tone, blend, hash, cloud, box, flat, slab, rect, piece, addShape } from './motel.js';
import { Builder, tube } from './models.js';

const LOG = 0x7e4e30, BARK = 0x5a3d29, POLE = 0xa98e6b, RED = 0xb0302a, STONE = 0x9c8a70, TRIM = 0x8d6b48, ROOF = 0x785838, BOARD = 0xc98a4c, IRON = 0x2b2926;
const P = .38, FLOOR = 1.3;                                      // one course of logs; the ground floor's height
const W = 9.6, ZF = 4.6, ZB = -6.4, PORCH = 7, SIDE = 11.1;      // half the log walls' width, their front and back, the galleries' edge and half width
const UP = FLOOR + 9 * P, GAL = UP - .06, EAVE = FLOOR + 18 * P, TOP = EAVE + 5 * P;   // the first floor, its gallery, the top of the side walls, the foot of the boarded peak
const PEAK = 12.42, SLOPE = .446, ANG = Math.atan(SLOPE), C = Math.cos(ANG), S = Math.sin(ANG);
const under = (x) => PEAK - SLOPE * Math.abs(x);                 // the underside of the roof's boards
const R0 = -8.2, R1 = 7.5, LEN = 14.12, NZ = 6, NU = 6;          // the roof: back and front edges, its length down the slope, how many segments each way
const Q = Math.PI / 2, made = {};                                // the shapes, by name: { size, at }
const make = (name, fill, draw) => { const b = new Builder(); draw(b); made[name] = addShape('lodge' + name, fill, piece(b)); };
const sticks = (b, pts, r, c, sides = 4) => tube(b, pts.map((p) => V(...p)), { sides, radius: () => r, tone: () => c, caps: [false, false] });

// ---- log walls: `rows` courses of round logs from x0 to x1, their foot at y = 0 and their inner edge at z = 0. lim(y): where the roof cuts them off ----
const logs = (x0, x1, rows, k, lim) => (b) => {
  const end = (y) => (lim ? Math.max(x0, Math.min(x1, lim(y))) : x1), D = [[0, 0], [.2, .1], [.8, .1], [1, 0]], back = -.12;
  for (let j = 0; j < rows; j++) {
    const y = j * P, cut = x0 + (x1 - x0) * (.25 + .5 * hash(j, k + 2)), two = !lim && hash(j, k) > .45;
    const t = [0, 1].map((i) => blend(tone(LOG, .72 + .5 * hash(j * 2 + i, k)), tone(0x9a7350), .4 * hash(j + i, k + 7)));
    for (const [a, c, i] of two ? [[x0, cut, 0], [cut, x1, 1]] : [[x0, x1, 0]]) for (let f = 0; f < 3; f++) {
      const [p, z] = D[f], [q, w] = D[f + 1], ya = y + p * P, yb = y + q * P, A = c === x1 ? end(ya) : c, B = c === x1 ? end(yb) : c;
      if (A <= a && B <= a) continue;
      b.quad(V(a, ya, z), V(A, ya, z), V(B, yb, w), V(a, yb, w), t[i].map((v) => v * [.62, 1, 1.12][f]), V(0, f - 1, 1));
    }
  }
  const H = rows * P, d = tone(LOG, .5);
  b.quad(V(x0, 0, back), V(end(0), 0, back), V(end(H), H, back), V(x0, H, back), d, V(0, 0, -1));
  b.quad(V(x0, 0, back), V(end(0), 0, back), V(end(0), 0, 0), V(x0, 0, 0), d, V(0, -1, 0));
  if (end(H) > x0) b.quad(V(x0, H, back), V(end(H), H, back), V(end(H), H, 0), V(x0, H, 0), d, V(0, 1, 0));
  b.quad(V(x0, 0, back), V(x0, H, back), V(x0, H, 0), V(x0, 0, 0), d, V(-1, 0, 0));
  b.quad(V(end(0), 0, back), V(end(H), H, back), V(end(H), H, 0), V(end(0), 0, 0), d, V(1, 0, 0));
};
for (const n of [2, 3, 4]) for (const k of [0, 1]) make('Log' + n + k, .85, logs(-1.2, 1.2, n, n * 11 + k * 5));
// the gable's logs, cut to the slope of the roof: three pieces out from the middle (the left half is the right one turned over)
const mirror = (draw) => (b) => { const q = new Builder(); draw(q); for (let i = 0; i < q.pos.length; i += 9) for (const j of [0, 2, 1]) { b.pos.push(-q.pos[i + j * 3], q.pos[i + j * 3 + 1], q.pos[i + j * 3 + 2]); b.col.push(...q.col.slice(i + j * 3, i + j * 3 + 3)); } };
const cutAt = (base) => (y) => (PEAK - .02 - base - y) / SLOPE, G = [0, 2.7, 5.3, 9.7];
for (let i = 0; i < 3; i++) { const d = logs(G[i], G[i + 1], 5, 50 + i, cutAt(EAVE)); make('GableR' + i, i === 2 ? .5 : .85, d); make('GableL' + i, i === 2 ? .5 : .85, mirror(d)); }
// above them, upright boards weathered orange, their feet cut to points
const peakBoards = (b) => {
  const n = 15, half = cutAt(TOP)(0), f = half / n, top = (x) => PEAK - .02 - TOP - SLOPE * x;
  for (let i = 0; i < n; i++) {
    const x = i * f, u = x + f - .02, t = blend(tone(BOARD, .74 + .5 * hash(i, 31)), tone(0x94602f), .5 * hash(i, 8)), z = .13 + .012 * (i % 2);
    b.quad(V(x, 0, z), V(u, 0, z), V(u, top(u), z), V(x, top(x), z), t, V(0, 0, 1)); b.tri(V(x, 0, z), V(u, 0, z), V((x + u) / 2, -.13, z), t, V(0, 0, 1));
  }
  slab(b, [[0, 0], [half, 0], [0, top(0)]], -.1, .1, tone(BARK, .5), tone(BARK, .6));
};
make('PeakR', .5, peakBoards); make('PeakL', .5, mirror(peakBoards));
// log ends crossing at a corner: one along x, the next along z
make('Ends', .4, (b) => { for (let j = 0; j < 6; j++) { const y = (j + .5) * P, t = tone(LOG, .75 + .4 * hash(j, 61)), a = j % 2; tube(b, a ? [V(-.06, y, -.05), V(-.06, y, .4)] : [V(-.05, y, -.06), V(.4, y, -.06)], { sides: 6, radius: () => .175, tone: () => t, capTone: tone(0xb98a5a, .8 + .3 * hash(j, 5)), caps: [false, true] }); } });

// ---- windows: `n` red sashes side by side in a rough wooden surround ----
const sash = (b, x, y, w, h, k) => {
  flat(b, rect(x, y, x + w, y + h), tone(RED, 1.15 + .25 * hash(k, 3)), .05);
  const cols = 2, rows = h > 1.2 ? 3 : 2, e = .075, m = .042, pw = (w - 2 * e - m) / cols, ph = (h - 2 * e - (rows - 1) * m) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = x + e + i * (pw + m), c = y + e + j * (ph + m); flat(b, rect(a, c, a + pw, c + ph), j === rows - 1 && hash(k, 9) > .35 ? tone(0xb9b19c, .8) : tone([0x2c363b, 0x38454a, 0x232b30][(i + j + k) % 3]), .057); }
};
const surround = (b, w, h, sill = 1) => {
  const o = .13, z = .17;
  for (const s of [-1, 1]) box(b, tone(TRIM, .95 + .1 * s), [s * (w / 2 + o / 2), h / 2, z / 2 - .06], [o, h, z + .12], '-z');
  box(b, tone(TRIM, 1.08), [0, h + o / 2, z / 2 - .055], [w + 2 * o + .12, o, z + .15], '-z'); if (sill) box(b, tone(TRIM, .86), [0, -o / 2, z / 2 - .035], [w + 2 * o + .12, o, z + .19], '-z');
  flat(b, rect(-w / 2, 0, w / 2, h), tone(BARK, .5), -.11, -1);
};
const windows = (n, h) => (b) => { const s = .62, w = n * s; surround(b, w, h); flat(b, rect(-w / 2, 0, w / 2, h), tone(RED, .35), .042); for (let i = 0; i < n; i++) sash(b, -w / 2 + i * s + .012, .01, s - .024, h - .02, i + n * 3); };
for (const n of [1, 2, 3]) make('Win' + n, .5, windows(n, 4 * P - .24)); for (const n of [1, 2, 3]) make('Low' + n, .5, windows(n, 1));
// the front door: two red leaves of upright boards on iron strap hinges; and a single one, glazed at the top
make('Door2', .6, (b) => {
  const H = 7 * P - .13, w = 1.7; surround(b, w, H, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const x = s * (.02 + (i + .5) * .205); flat(b, rect(x - .098, .02, x + .098, H - .02), tone(RED, .86 + .3 * hash(i + s, 13)), .05); }
    for (const y of [.42, H - .45]) flat(b, s > 0 ? [[.14, y], [.84, y - .05], [.84, y + .05]] : [[-.14, y], [-.84, y + .05], [-.84, y - .05]], IRON, .056);
    box(b, IRON, [s * .1, 1.05, .085], [.04, .26, .06]); flat(b, rect(s * .45 - .16, 1.45, s * .45 + .16, 1.95), tone(0x2c363b), .057);
  }
  flat(b, rect(-.85, .02, .85, H - .02), tone(RED, .3), .042);
});
make('Door1', .6, (b) => {
  const H = 6 * P - .13, w = .92; surround(b, w, H, 0); flat(b, rect(-w / 2, .01, w / 2, H - .01), tone(RED, .5), .042);
  for (let i = 0; i < 4; i++) { const x = -w / 2 + (i + .5) * w / 4; flat(b, rect(x - .108, .02, x + .108, H - .02), tone(RED, .86 + .3 * hash(i, 23)), .05); }
  for (const s of [-1, 1]) for (const y of [1.2, 1.58]) flat(b, rect(s * .17 - .14, y, s * .17 + .14, y + .34), tone(0x2c363b), .057); box(b, IRON, [.36, 1, .085], [.05, .16, .06]);
});

// ---- galleries: a floor of planks; a railing of crooked peeled poles, 2 m long ----
make('Floor', 1, (b) => { const n = 7, D = PORCH - ZF, f = D / n; for (let i = 0; i < n; i++) b.quad(V(-1.11, .05, i * f + .012), V(1.11, .05, i * f + .012), V(1.11, .05, (i + 1) * f), V(-1.11, .05, (i + 1) * f), tone(0x8a765c, .8 + .35 * hash(i, 3)), V(0, 1, 0)); box(b, tone(0x6c5a45), [0, -.015, D / 2], [2.22, .07, D]); });
// The patio out the back is half of a fourteen-sided ring: seven straight edges and the house wall. Its floor is seven wedges fanning out from
// the back door, boards running along each edge and mitred where they meet. A wedge's own zero is at the door, its edge PA away along +z.
const PA = 8.9, PN = 7, PT = Math.tan(Math.PI / PN / 2), PZ = ZB - .12, PR = 4;   // how far to an edge, how many, half an edge against that, where it starts, rings of floor to a wedge
const wedgeFloor = (ring, side) => (b) => {   // side: 0 the whole width, or -1 / 1 for half of it
  const n = 6, f = PA / PR / n, z0 = ring * PA / PR, l = (z) => (side > 0 ? .006 : -(z * PT - .006)), u = (z) => (side < 0 ? -.006 : z * PT - .006), at = (z, y) => [V(Math.min(l(z), 0), y, z), V(Math.max(u(z), 0), y, z)];
  for (let i = 0; i < n; i++) { const p = Math.max(z0 + i * f + .012, .03), q = z0 + (i + 1) * f, [a, c] = at(p, .05), [e, g] = at(q, .05); b.quad(a, c, g, e, tone(0x8a765c, .8 + .35 * hash(i + ring * 6, 3 + side)), V(0, 1, 0)); }
  const zA = Math.max(z0, .03), zB = z0 + PA / PR, [a, c] = at(zA, .02), [e, g] = at(zB, .02), [A, C1] = at(zA, -.05), [E, G1] = at(zB, -.05), t = tone(0x6c5a45);
  b.quad(a, c, g, e, t.map((v) => v * .6), V(0, 1, 0)); b.quad(A, C1, G1, E, t, V(0, -1, 0)); b.quad(e, g, G1, E, t, V(0, 0, 1)); b.quad(a, c, C1, A, t, V(0, 0, -1)); b.quad(a, e, E, A, t, V(-1, 0, 0)); b.quad(c, g, G1, C1, t, V(1, 0, 0));
};
for (let i = 0; i < PR; i++) for (const s of i < 2 ? [0] : [-1, 1]) make('Wedge' + i + (s + 1), 1, wedgeFloor(i, s));
make('Rail', .3, (b) => {
  const c = (k) => tone(POLE, .78 + .4 * hash(k, 41));
  tube(b, [V(-1, .92, 0), V(0, .94, .01), V(1, .92, 0)], { sides: 5, radius: () => .058, tone: () => c(1), caps: [false, false] }); sticks(b, [[-1, .13, 0], [1, .13, 0]], .042, c(2));
  sticks(b, [[-.97, 0, 0], [-.97, .98, 0]], .06, c(3));
  for (let i = 1; i < 10; i++) { const x = -1 + i / 5 + .03 * (hash(i, 6) - .5), l = .1 * (hash(i, 7) - .5); sticks(b, [[x, .12, 0], [x + l, .92, 0]], .026, c(i + 3), 3); }
  sticks(b, [[-.9, .14, .03], [-.1, .9, .03]], .024, c(20), 3); sticks(b, [[.9, .14, .03], [.1, .9, .03]], .024, c(21), 3);
});
// a round log lying along z with its front end painted red
const tipped = (L) => (b) => { const c = tone(BARK, 1.25), red = tone(0xc23a2c, 1.1); tube(b, [V(0, 0, -L / 2), V(0, 0, L / 2 - .2)], { sides: 7, radius: () => .16, tone: () => c, capTone: tone(TRIM), caps: [true, false] }); tube(b, [V(0, 0, L / 2 - .2), V(0, 0, L / 2)], { sides: 7, radius: () => .172, tone: () => red, capTone: red, caps: [false, true] }); };
make('Beam8', .78, tipped(8)); make('Beam3', .78, tipped(3));
// boxes of red and orange flowers, hung on the rail
make('Flowers', .5, (b) => {
  box(b, tone(TRIM, .8), [0, .1, 0], [1.2, .2, .22]);
  for (let i = 0; i < 16; i++) { const x = -.55 + i * .073, z = .09 * (hash(i, 4) - .5) + (i % 2 - .5) * .13, y = .24 + .12 * hash(i, 5), r = .085, t = tone([0xe2401f, 0x4d6b2c, 0xf0702a, 0x3f5c28, 0xd42a3a][i % 5], 1.15); const A = [0, 1, 2, 3].map((k) => V(x + r * Math.cos(k * Q + i), y - .05, z + r * Math.sin(k * Q + i))), top = V(x, y + .07, z); for (let k = 0; k < 4; k++) b.tri(A[k], A[(k + 1) % 4], top, t, A[k].clone().add(A[(k + 1) % 4]).sub(top.clone().multiplyScalar(2)).setY(.1)); }
});
make('Lamp', .5, (b) => { box(b, [3.2, 2.1, .85], [0, 0, 0], [.15, .22, .15]); for (const x of [-1, 1]) for (const z of [-1, 1]) box(b, IRON, [x * .08, 0, z * .08], [.025, .24, .025]); });
make('Wheel', .4, (b) => {
  const n = 12, R = .5, c = tone(RED, .95), ring = Array.from({ length: n + 1 }, (_, i) => V(R * Math.cos(i / n * 2 * Math.PI), R * Math.sin(i / n * 2 * Math.PI), 0));
  tube(b, ring, { sides: 4, radius: () => .04, tone: () => c, caps: [false, false] }); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI; sticks(b, [[-R * Math.cos(a), -R * Math.sin(a), 0], [R * Math.cos(a), R * Math.sin(a), 0]], .022, tone(RED, .8), 3); }
  box(b, tone(IRON), [0, 0, 0], [.13, .13, .14]);
});

// ---- stone ----
// River rock: boulders, cobbles and pebbles laid big ones first, the small ones dropped in the gaps. Each grows until it meets its
// neighbours, so no two are one shape and they lock together with only a thin line of mortar, then its corners are worn round.
const TONES = [0x9c9484, 0x7d7a74, 0xb5a78e, 0x96735a, 0xc6b99e, 0x6a645c, 0x8b9089, 0xa58b6c], MORTAR = 0x857a68;
const cobbles = (x0, x1, y0, y1, k, half) => {   // half(y): for a face that narrows upward, half its width at y (the flagpole's base)
  const at = [], flat = 1.22;   // (they lie on their sides: wider than they're tall)
  for (let i = 0; i < 420; i++) {
    const r = i < 60 ? .2 + .1 * hash(i, k) : i < 200 ? .13 + .07 * hash(i, k) : .075 + .04 * hash(i, k), x = x0 + r * .6 + (x1 - x0 - r * 1.2) * hash(i, k + 1), y = y0 + r * .6 + (y1 - y0 - r * 1.2) * hash(i, k + 2);
    if ((!half || Math.abs(x) < half(y) - r * .45) && at.every((o) => Math.hypot((o.x - x) / flat, o.y - y) > (o.r + r) * .92)) at.push({ x, y, r });
  }
  return at.map((a, i) => {
    let poly = half ? [[-half(y0), y0], [half(y0), y0], [half(y1), y1], [-half(y1), y1]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const o of at) if (o !== a) {   // cut back to the line halfway to each neighbour, nearer the smaller of the two
      const nx = (o.x - a.x) / flat ** 2, ny = o.y - a.y, d = ((o.x ** 2 - a.x ** 2) / flat ** 2 + o.y ** 2 - a.y ** 2 + a.r ** 2 - o.r ** 2) / 2, side = (p) => p[0] * nx + p[1] * ny - d, next = [];
      poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], A = side(p), B = side(q); if (A <= 0) next.push(p); if (A < 0 !== B < 0 && A !== B) { const f = A / (A - B); next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } });
      poly = next;
    }
    if (poly.length < 3) return null;
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, N = a.r < .12 ? 7 : a.r < .2 ? 9 : 11, spin = hash(i, k + 3) * 6;
    const ray = (an) => { let m = 9; const u = Math.cos(an), v = Math.sin(an); poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], den = u * ey - v * ex; if (Math.abs(den) < 1e-9) return; const l = ((p[0] - cx) * ey - (p[1] - cy) * ex) / den; if (l > 0) m = Math.min(m, l); }); return m; };
    const an = Array.from({ length: N }, (_, j) => spin + (j + .35 * (hash(j + i * 11, k + 4) - .5)) / N * 2 * Math.PI), l = an.map(ray);
    const rim = l.map((v, j) => Math.min(v, .8 * v + .1 * (l[(j + 1) % N] + l[(j + N - 1) % N])) - .004);
    return { cx, cy, r: rim.reduce((s, v) => s + v) / N, an, rim, i };
  }).filter((q) => q && q.r > .04);
};
export const stones = (b, x0, x1, y0, y1, z, k, to = (x, y, d) => V(x, y, d), n = V(0, 0, 1), up = V(0, 1, 0), across = V(1, 0, 0), half) => {
  for (const { cx, cy, r, an, rim, i } of cobbles(x0, x1, y0, y1, k, half)) {
    const N = an.length, high = .035 + .3 * r + .03 * hash(i, k + 6), t = tone(TONES[Math.floor(hash(i, k + 5) * 8)], .84 + .3 * hash(i, k + 7));
    const ring = (f, d) => an.map((a, j) => to(cx + Math.cos(a) * rim[j] * f, cy + Math.sin(a) * rim[j] * f, d)), A = ring(1, z - .015), B = ring(.84, z + high * .66);
    const top = to(cx + r * .3 * (hash(i, k + 8) - .5), cy + r * .3 * (hash(i, k + 9) - .5), z + high);
    for (let j = 0; j < N; j++) {
      const u = (j + 1) % N, m = (an[j] + (u ? an[u] : an[u] + 2 * Math.PI)) / 2, o = across.clone().multiplyScalar(Math.cos(m)).addScaledVector(up, Math.sin(m)).addScaledVector(n, .6), v = .96 + .08 * hash(j + i * 5, k + 10);
      b.quad(A[j], A[u], B[u], B[j], t.map((c) => c * v * (.86 + .12 * Math.sin(m))), o); b.tri(B[j], B[u], top, t.map((c) => c * v * (1.02 + .05 * Math.sin(m))), n);
    }
  }
};
for (const k of [0, 1, 2]) make('Stone' + k, .95, (b) => { box(b, tone(MORTAR, .8), [0, .35, -.1], [2.4, 1.86, .2], '-z'); stones(b, -1.2, 1.2, -.3, 1.275, 0, 71 + k * 19); });
// a metre of chimney, 1.5 by 1.3; and the hooded top: a slab on four stubs of wall over the flue
make('Stack', .9, (b) => { box(b, tone(MORTAR, .8), [0, .5, 0], [1.4, 1, 1.2]); for (let f = 0; f < 4; f++) { const a = f * Q, cs = Math.round(Math.cos(a)), sn = Math.round(Math.sin(a)), h = f % 2 ? .65 : .75, z = f % 2 ? .7 : .6; stones(b, -h + .03, h - .03, 0, 1, z, 140 + f * 17, (x, y, d) => V(x * cs + d * sn, y, -x * sn + d * cs), V(sn, 0, cs), V(0, 1, 0), V(cs, 0, -sn)); } });
// The hood's stones, black with soot where the smoke rolls out over them. dark(u, v): how sooty, across a face and up it
const sooty = (b, c, [cx, cy, cz], [sx, sy, sz], k, dark) => {
  const face = (o, u, v, n, nu, nv, f) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const at = (p, q) => V(...o).addScaledVector(u, p / nu).addScaledVector(v, q / nv), m = Math.min(1, dark((i + .5) / nu, (j + .5) / nv, n) * (.72 + .5 * hash(i * 5 + j, k)));
    b.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), blend(tone(c, f), tone(0x15120f), m), n);
  } };
  const x = cx - sx / 2, y = cy - sy / 2, z = cz - sz / 2, X = V(sx, 0, 0), Y = V(0, sy, 0), Z = V(0, 0, sz);
  face([x, y, z + sz], X, Y, V(0, 0, 1), 5, 2, .95); face([x, y, z], X, Y, V(0, 0, -1), 5, 2, .9); face([x + sx, y, z], Z, Y, V(1, 0, 0), 4, 2, .95); face([x, y, z], Z, Y, V(-1, 0, 0), 4, 2, .9);
  face([x, y + sy, z], X, Z, V(0, 1, 0), 5, 4, 1.08); face([x, y, z], X, Z, V(0, -1, 0), 1, 1, .5);
};
make('Hood', .6, (b) => {
  const mid = (u) => 1 - Math.abs(u - .5) * 1.3;
  sooty(b, STONE, [0, .09, 0], [1.76, .18, 1.56], 3, (u, v, n) => (n.y ? .85 : .4 + .5 * v * mid(u))); box(b, tone(0x0d0b0a), [0, .27, 0], [1.1, .18, .9]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(b, blend(tone(TONES[(x + 1 + (z + 1) / 2) | 0]), tone(0x15120f), .84), [x * .56, .36, z * .46], [.34, .36, .34]); for (const z of [-1, 1]) box(b, blend(tone(TONES[3]), tone(0x15120f), .88), [0, .36, z * .46], [.24, .36, .28]);
  sooty(b, STONE, [0, .61, 0], [1.7, .14, 1.5], 7, (u, v, n) => (n.y ? .55 + .4 * (1 - mid(u) * mid(v)) : .95 - .35 * v));   // (blackest along its lower edge, where the smoke curls round)
});


// ---- the roof: a segment of boards with four courses of split cedar shingles on it, weathering from red-brown to silver. Local +x runs downhill, y out of the slope ----
const SU = LEN / NU, SZ = (R1 - R0) / NZ;
for (const k of [0, 1]) make('Roof' + k, 1, (b) => {
  const T = .1, l = SU / 4;
  for (let i = 0; i < 4; i++) { const x = -SU / 2 + i * l; b.quad(V(x, 0, -SZ / 2), V(x + l, 0, -SZ / 2), V(x + l, 0, SZ / 2), V(x, 0, SZ / 2), tone(0xa07850, [.9, 1.15, .8, 1.02][(i + k) % 4]), V(0, -1, 0)); }
  for (const s of [-1, 1]) { b.quad(V(-SU / 2, 0, s * SZ / 2), V(SU / 2, 0, s * SZ / 2), V(SU / 2, T, s * SZ / 2), V(-SU / 2, T, s * SZ / 2), tone(0x7a5a3c), V(0, 0, s)); b.quad(V(s * SU / 2, 0, -SZ / 2), V(s * SU / 2, 0, SZ / 2), V(s * SU / 2, T, SZ / 2), V(s * SU / 2, T, -SZ / 2), tone(0x7a5a3c), V(s, 0, 0)); }
  for (let r = 0; r < 4; r++) {
    const M = 6, cuts = Array.from({ length: M + 1 }, (_, i) => (i % M ? (i + .55 * (hash(r * 5 + i, k + 3) - .5)) / M : i / M));
    for (let i = 0; i < M; i++) {
      const z0 = (cuts[i] - .5) * SZ - (i ? 0 : .008), z1 = (cuts[i + 1] - .5) * SZ + (i < M - 1 ? 0 : .008), x = -SU / 2 + r * l, e = x + l + (r < 3 ? .13 - .12 * hash(i + r * 7, k + 1) : .03 - .025 * hash(i + r * 7, k + 1)), h = T + .085 + .02 * hash(i + r * 7, k + 5), m = hash(i * 3 + r, k + 12), t = blend(tone([0x8f6236, 0x735034, 0xa67a46, 0x84643e, 0x614630][Math.floor(hash(i + r * 7, k + 20) * 5)], .86 + .3 * m), tone(0x8f8a78), .12 + .5 * hash(i * 2 + r, k + 30));
      b.quad(V(x, T + .004, z0), V(x, T + .004, z1), V(e, h, z1), V(e, h, z0), t, V(0, 1, 0)); b.quad(V(e, h, z0), V(e, h, z1), V(e, T + .004, z1), V(e, T + .004, z0), t.map((v) => v * .5), V(1, 0, 0));
    }
  }
});
make('Ridge', .5, (b) => { for (const s of [-1, 1]) { const w = .34, a = V(0, .07, 0), e = V(s * w, .07 - w * SLOPE, 0), z = SZ / 2 + .1, d = (p, q, y = 0) => V(p.x, p.y + y, q * z); b.quad(d(a, -1), d(a, 1), d(e, 1), d(e, -1), tone(ROOF, .95 + .15 * s), V(s, 1, 0)); b.quad(d(e, -1), d(e, 1), d(e, 1, -.08), d(e, -1, -.08), tone(ROOF, .6), V(s, 0, 0)); for (const q of [-1, 1]) b.quad(d(a, q), d(e, q), d(e, q, -.08), d(a, q, -.08), tone(ROOF, .6), V(0, 0, q)); } });

// ---------- Putting it together ----------
export function lodge(rng, decay = .3) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  // one of the shapes above, its own zero at (x, y, z), turned ry, k times as wide
  const put = (shape, kind, [x, y, z], ry = 0, k = 1, o = {}, hex = 0xffffff) => {
    const { size, at: [a, h, c] } = made[shape], cs = Math.cos(ry), sn = Math.sin(ry), u = a * k;
    add(kind, hex, [x + u * cs + c * sn, y + h, z - u * sn + c * cs], [size[0] * k, size[1], size[2]], { geo: 'lodge' + shape, ...(ry ? { rot: [0, ry, 0] } : {}), n: [Math.round(sn), 0, Math.round(cs)], ...o });
  };
  const wear = (k = .07, hex = 0xffffff) => new THREE.Color(hex).lerp(new THREE.Color(0x9a938a), decay * .3).multiplyScalar(1 - k + 2 * k * rng()).getHex();
  // a round pole from A to B
  const pole = (kind, hex, A, B, r, o = {}) => { const a = V(...A), b = V(...B), d = b.clone().sub(a), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l))); add(kind, hex, a.add(b).multiplyScalar(.5).toArray(), [r, l, r], { geo: 'cyl', rot: [e.x, e.y, e.z], ...o }); };

  // ---- what it stands on: solid cores faced with fieldstone, reaching down for uneven ground ----
  const MID = (ZF + ZB) / 2;
  add('base', 0x5f564a, [0, .33, MID], [2 * W - .3, 1.9, ZF - ZB - .3], { name: 'base', ground: true });
  add('base', 0x5f564a, [0, .29, (ZF + PORCH) / 2 - .1], [2 * SIDE - .8, 1.78, PORCH - ZF - .5], { name: 'porchBase', ground: true });
  let stoneN = 0; const face = (x0, z0, x1, z1, ry, y = 0) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; put('Stone' + stoneN++ % 3, 'base', [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t], ry, L / n / 2.4, { ground: true }, wear(.05)); } };
  face(-SIDE + .2, PORCH - .22, -1.5, PORCH - .22, 0, -.1); face(1.5, PORCH - .22, SIDE - .2, PORCH - .22, 0, -.1);
  for (const s of [-1, 1]) { face(s * (SIDE - .2), ZF, s * (SIDE - .2), PORCH - .3, s * Q, -.1); face(s * (W - .02), ZB, s * (W - .02), ZF, s * Q); face(s * W, ZF - .05, s * (SIDE - .2), ZF - .05, Math.PI, -.1); }
  for (const s of [-1, 1]) face(s * W, ZB + .02, s * (W - 2.4), ZB + .02, Math.PI);   // (the patio hides the rest)
  // steps: up to the front door
  for (let i = 0; i < 6; i++) add('base', [0x9a8c78, 0x8d806d][i % 2], [0, (1.3 - (i + 1) * .186 - .6) / 2, PORCH - .1 + (i + .5) * .32], [2.9 - i * .006, 1.3 - (i + 1) * .186 + .6, .32], { ground: true });
  // the patio's foundation: a core in strips, faced with river rock, and steps down from the edge facing away from the house
  const STONES = PA - .22, inside = (d) => { let x = 99; for (let j = 0; j < PN; j++) { const a = (j + .5) / PN * Math.PI; if (Math.cos(a) > .01) x = Math.min(x, (STONES - .16 - d * Math.sin(a)) / Math.cos(a)); } return x; };
  for (let i = 0, m = 10, D = STONES - .16; i < m; i++) add('base', 0x5f564a, [0, .29, PZ - (i + .5) * D / m], [2 * Math.min(inside(i * D / m), inside((i + 1) * D / m)), 1.78, D / m], { name: i ? 'patio' + i : 'patio', ground: true });
  const edges = Array.from({ length: PN }, (_, j) => { const a = (j + .5) / PN * Math.PI, n = [Math.cos(a), -Math.sin(a)]; return { n, ry: Math.atan2(n[0], n[1]), at: (out, along) => [n[0] * out + n[1] * along, PZ + n[1] * out - n[0] * along] }; }), MIDDLE = (PN - 1) / 2;
  edges.forEach((g, j) => { if (j !== MIDDLE) { const h = STONES * PT, [x0, z0] = g.at(STONES, -h), [x1, z1] = g.at(STONES, h); face(x0, z0, x1, z1, g.ry, -.1); } });
  add('base', 0x6d6353, [0, .29, PZ - STONES + .1], [2 * STONES * PT - .02, 1.76, .2], { ground: true });
  for (let i = 0; i < 6; i++) add('base', [0x9a8c78, 0x8d806d][i % 2], [0, (1.3 - (i + 1) * .186 - .6) / 2, PZ - PA + .1 - (i + .5) * .32], [3.8 - i * .006, 1.3 - (i + 1) * .186 + .6, .32], { ground: true });


  // ---- the frame, inside the walls: posts, and the long logs they carry, front to back, their ends painted red ----
  const XS = [-9.3, -6.4, -3.2, 0, 3.2, 6.4, 9.3], ZS = { f: ZF - .36, b: ZB + .36, m: MID }, py = (x) => under(x) - .34;
  XS.forEach((x, i) => { for (const r of i === 2 || i === 4 ? ['f', 'b'] : ['f', 'b', 'm']) { const top = py(x) - .15; add('post', BARK, [x, (1.28 + top) / 2, ZS[r]], [.2, top - 1.28, .2], { name: r + i, sup: ['base'], cov: ['walls'] }); } });
  const long = (x, y, sup, name) => { for (const s of [1, -1]) { const L = 7.97; add('beam', wear(.1), [x, y, MID + .55 + s * L / 2], [made.Beam8.size[0], made.Beam8.size[1], L], { geo: 'lodgeBeam8', ...(s < 0 ? { rot: [0, Math.PI, 0] } : {}), name: name + (s > 0 ? 'f' : 'b'), sup: sup(s > 0 ? 'f' : 'b') }); } };
  XS.forEach((x, i) => long(x, py(x), (r) => [r + i, 'm' + i], 'purlin' + i));
  const RZ = Array.from({ length: NZ + 1 }, (_, j) => Math.max(R0 + .1, Math.min(R1 - .1, R0 + j * SZ)));
  for (const s of [-1, 1]) {
    const side = s < 0 ? [3, 2, 1, 0] : [3, 4, 5, 6], at = (u, z, b) => [s * (u * C + b * S), PEAK - u * S + b * C, z], rot = [0, 0, -s * ANG];
    RZ.forEach((z, j) => { const h = z > MID + .55 ? 'f' : 'b'; for (const k of [0, 1]) add('rafter', shadeOf(BARK, .9 + .25 * hash(j, k)), at(LEN * (k ? .755 : .255), z, -.07), [LEN * (k ? .49 : .5), .13, .14], { rot, n: [s * S, C, 0], name: 'raf' + s + k + j, sup: (k ? side.slice(2) : side.slice(0, 3)).map((i) => 'purlin' + i + h), need: 2, cov: ['roof' + s + k + j] }); });
    // shakes on boards, a segment at a time
    for (let i = 0; i < NU; i++) for (let j = 0; j < NZ; j++) { const { size, at: [a, h, c] } = made['Roof' + (i + j) % 2], k = i < NU / 2 ? 0 : 1; add('roofing', wear(.08), at((i + .5) * SU + a, R0 + (j + .5) * SZ + s * c, h), size.slice(), { geo: 'lodgeRoof' + (i + j) % 2, rot: [0, s < 0 ? Math.PI : 0, -ANG], n: [s * S, C, 0], sup: ['raf' + s + k + j, 'raf' + s + k + (j + 1)], grp: ['roof' + s + k + j, 'roof' + s + k + (j + 1)] }); }
    // boards along the roof's edges
    for (const [z, e] of [[R1 + .04, NZ], [R0 - .04, 0]]) for (const k of [0, 1]) add('beam', shadeOf(BARK, k ? 1 : 1.1), at(LEN * (k ? .75 : .25), z, .02), [LEN / 2, .3, .075], { rot, sup: ['raf' + s + k + e] });
    for (let j = 0; j < NZ; j++) add('beam', shadeOf(BARK, .9 + .2 * hash(j, 9)), at(LEN + .035, R0 + (j + .5) * SZ, -.005), [.065, .24, SZ - .01], { rot, sup: ['raf' + s + 1 + j, 'raf' + s + 1 + (j + 1)] });
  }
  for (let j = 0; j < NZ; j++) put('Ridge', 'cap', [0, PEAK + .2, R0 + (j + .5) * SZ], 0, 1, { sup: ['raf-10' + j, 'raf10' + j, 'raf-10' + (j + 1)], n: [0, 1, 0] });
  // short logs between the long ones, showing under the front and back of the roof, and braces to the long ones
  for (const [ry, zw, h] of [[0, ZF, 'f'], [Math.PI, ZB, 'b']]) {
    const d = ry ? -1 : 1, edge = ry ? R0 : R1;
    for (const x of [-11.2, -7.9, -4.8, -1.6, 1.6, 4.8, 7.9, 11.2]) put('Beam3', 'beam', [x, py(x), edge + d * .1 - d * 1.5], ry, 1, { sup: ['raf' + Math.sign(x) + (Math.abs(x) > LEN / 2 * C ? 1 : 0) + (ry ? 0 : NZ)], n: null }, wear(.1));
    for (const i of [0, 1, 2, 4, 5, 6]) pole('brace', shadeOf(BARK, 1.2), [XS[i], py(XS[i]) - 1.5, zw + d * .06], [XS[i], py(XS[i]) - .12, zw + d * 1.65], .085, { sup: [h + i] });
  }

  // ---- log walls ----
  // openings: [middle, shape, rows it fills from the storey's floor (doors) or 0 (a window, in the middle courses)]
  const wide = { Win1: .86, Win2: 1.48, Win3: 2.1, Door2: 1.94, Door1: 1.16 };
  const wall = (place, half, storeys, holds) => storeys.forEach((list, f) => {
    const y0 = f ? UP : FLOOR, bands = f ? [[0, 2], [2, 6], [6, 9]] : [[0, 3], [3, 7], [7, 9]];
    bands.forEach(([a, b], k) => {
      const holes = list.filter(([, kind]) => k === 1 || k === 0 && kind.startsWith('Door')).map(([u, kind]) => [u - wide[kind] / 2 + .06, u + wide[kind] / 2 - .06]).sort((p, q) => p[0] - q[0]);
      let u = -half; for (const [h0, h1] of [...holes, [half, half]]) {
        const n = Math.ceil((h0 - u) / 2.75 - .01), w = (h0 - u) / n;
        for (let i = 0; i < n; i++) { const [p, ry] = place(u + (i + .5) * w, y0 + a * P); put('Log' + (b - a) + (i + k + f) % 2, 'plank', p, ry, w / 2.4, { sup: holds(u + (i + .5) * w), grp: ['walls'] }, wear(.09)); }
        u = h1;
      }
    });
    for (const [c, kind] of list) { const door = kind.startsWith('Door'), [p, ry] = place(c, y0 + (door ? 0 : bands[1][0] * P + .12)); put(kind, door ? 'door' : 'glass', p, ry, 1, { sup: holds(c) }); }
  });
  const near = (r, s = 1) => (u) => { const x = u * s, i = Math.max(0, Math.min(5, XS.findIndex((v) => v > x) - 1)); return [r + (x > 9.3 ? 5 : i), r + (x > 9.3 ? 6 : i + 1)]; };
  wall((u, y) => [[u, y, ZF], 0], W, [[[-6.9, 'Win3'], [-2.55, 'Win3'], [0, 'Door2'], [2.55, 'Win3'], [5.5, 'Win1'], [7.75, 'Win2']], [[-7.7, 'Win3'], [-3.9, 'Win3'], [-.35, 'Win3'], [2.35, 'Door1'], [5.2, 'Win2'], [8.2, 'Win2']]], near('f'));
  wall((u, y) => [[-u, y, ZB], Math.PI], W, [[[-7.2, 'Win2'], [-3.6, 'Win2'], [0, 'Door1'], [3.6, 'Win3'], [7.2, 'Win2']], [[-6.6, 'Win2'], [-2.3, 'Win2'], [2.3, 'Win2'], [6.6, 'Win2']]], near('b', -1));
  for (const s of [-1, 1]) { const i = s < 0 ? 0 : 6; wall((u, y) => [[s * W, y, MID - s * u], s * Q], (ZF - ZB) / 2, [[[-3.5, 'Win2'], [0, 'Win2'], [3.5, 'Win2']], [[-3.5, 'Win2'], [0, 'Win1'], [3.5, 'Win2']]], (u) => ['m' + i, (s * u < 0 ? 'f' : 'b') + i]); }
  for (const [x, z, ry, p] of [[W, ZF, 0, 'f6'], [-W, ZF, -Q, 'f0'], [W, ZB, Q, 'b6'], [-W, ZB, Math.PI, 'b0']]) for (let j = 0; j < 3; j++) put('Ends', 'trim', [x, FLOOR + j * 6 * P, z], ry, 1, { sup: [p] }, wear(.06));
  pole('plank', wear(.08, LOG), [-.6, FLOOR + 6.5 * P + .03, ZB + .02], [.6, FLOOR + 6.5 * P + .03, ZB + .02], .2, { sup: ['b3'], grp: ['walls'] });   // the log over the back door
  // the gables: logs, a band, then boards up to the peak with a vent in them; and the top floor's windows
  for (const [z, ry, h] of [[ZF, 0, 'f'], [ZB, Math.PI, 'b']]) {
    const d = ry ? -1 : 1, mid = (x) => near(h)(x * d);
    for (const [L, s] of [['R', 1], ['L', -1]]) {
      for (let i = 0; i < 3; i++) put('Gable' + L + i, 'gable', [0, EAVE, z], ry, 1, { sup: mid(s * [1.6, 4.4, 7.5][i]), grp: ['walls'] }, wear(.07));
      put('Peak' + L, 'gable', [0, TOP, z], ry, 1, { sup: mid(s * 1.6), name: 'peak' + h + L }, wear(.05));
      add('beam', shadeOf(BARK, 1.15), [s * 2.62, TOP + .06, z + d * .19], [5.22, .14, .1], { sup: ['peak' + h + (s * d > 0 ? 'R' : 'L')] });
    }
    add('trim', RED, [0, 11.15, z + d * .17], [.62, .62, .08], { sup: ['peak' + h + 'R'] }); for (let i = 0; i < 4; i++) add('trim', shadeOf(BARK, .6), [0, 10.95 + i * .135, z + d * .215], [.48, .07, .035], { sup: ['peak' + h + 'R'] });
    const low = (u, k) => put('Low' + k, 'glass', [d * u, EAVE + .5, z + d * .1], ry, 1, { sup: mid(d * u) });
    low(0, 3); low(-3.75, 2); low(3.75, 2); if (!ry) low(5.35, 1);
  }

  // ---- inside: the upper floor ----
  for (let i = 0; i < 6; i++) add('panel', 0x7a6249, [(XS[i] + XS[i + 1]) / 2, UP - .1, MID], [XS[i + 1] - XS[i] - .02, .12, ZF - ZB - .3], { sup: ['f' + i, 'f' + (i + 1), 'b' + i, 'b' + (i + 1)], need: 2 });

  // ---- the galleries ----
  const n = 10, w = 2 * SIDE / n;
  for (let i = 0; i < n; i++) {
    const x = -SIDE + (i + .5) * w, k = Math.max(0, Math.min(6, Math.round((x + 9.3) / 3.1)));
    put('Floor', 'plank', [x, FLOOR - .05, ZF + .11], 0, 1, { sup: ['porchBase'], n: [0, 1, 0], name: 'deck' + i }, wear(.07)); put('Floor', 'plank', [x, GAL - .05, ZF + .11], 0, 1, { sup: ['joist' + k, 'joist' + Math.max(0, Math.min(6, k + (x > XS[k] ? 1 : -1))), 'lip' + (x < 0 ? 0 : 1)], n: [0, 1, 0], name: 'gal' + i }, wear(.07));
  }
  XS.forEach((x, i) => {
    put('Beam3', 'beam', [x, GAL - .27, PORCH + .14 - 1.5], 0, 1, { sup: ['f' + i], name: 'joist' + i, n: null }, wear(.1));
    if (i && i < 6) pole('brace', shadeOf(BARK, 1.25), [x + (i === 3 ? 1.35 : 0), GAL - 1.35, ZF + .06], [x + (i === 3 ? 1.35 : 0), GAL - .4, ZF + 1.15], .08, { sup: ['f' + i] });
  });
  for (const s of [-1, 1]) {
    const x = s * (SIDE - .2), Z = PORCH - .14, i = s < 0 ? 0 : 1;
    pole('post', wear(.05, POLE), [x, FLOOR, Z], [x, GAL - .1, Z], .14, { sup: ['porchBase'], name: 'low' + i }); pole('post', wear(.05, POLE), [x, GAL, Z], [x, under(x) - .16, Z], .13, { sup: ['low' + i], name: 'high' + i });
    pole('beam', shadeOf(BARK, 1.2), [s * .02, GAL - .55, Z - .02], [x, GAL - .55, Z - .02], .12, { sup: ['low' + i, 'joist' + (s < 0 ? 1 : 5), 'joist3'], need: 2, name: 'lip' + i });
  }
  const rail = (x, y, z, ry, k, sup) => put('Rail', 'trim', [x, y, z], ry, k / 2, { sup: [sup] }, wear(.08)), of = (x) => Math.max(0, Math.min(n - 1, Math.floor((x + SIDE) / w)));
  const ZR = PORCH - .12, XR = SIDE - .1;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const k = (XR - 1.5) / 5, x = s * (1.5 + (i + .5) * k); rail(x, FLOOR, ZR, 0, k, 'deck' + of(x)); }
  for (let i = 0; i < 11; i++) { const k = 2 * XR / 11, x = -XR + (i + .5) * k; rail(x, GAL, ZR, 0, k, 'gal' + of(x)); }
  for (const [y, p] of [[FLOOR, 'deck'], [GAL, 'gal']]) for (const s of [-1, 1]) { const q = p + (s < 0 ? 0 : n - 1); rail(s * XR, y, (ZF + .15 + ZR) / 2, Q, ZR - ZF - .15, q); rail(s * (W + .45 + XR) / 2, y, ZF + .16, 0, XR - W - .45, q); }
  // the little balcony under the peak
  const Y3 = EAVE - .12; add('plank', wear(.05, 0x8a765c), [0, Y3, ZF + .72], [4.2, .1, 1.2], { sup: ['f2', 'f4'], name: 'perch' });
  for (const x of [-1.8, 0, 1.8]) put('Beam3', 'beam', [x, Y3 - .22, ZF - .06], 0, 1, { sup: ['f' + (x < 0 ? 2 : x > 0 ? 4 : 3)], n: null }, wear(.1));
  for (const s of [-1, 1]) { rail(s * 1.03, Y3 + .05, ZF + 1.25, 0, 2.06, 'perch'); rail(s * 2.05, Y3 + .05, ZF + .68, Q, 1.1, 'perch'); }
  // rails down the front steps
  for (const s of [-1, 1]) {
    const x = s * 1.52, za = PORCH - .1, zb = za + 1.98, ya = FLOOR, yb = .15;
    pole('post', wear(.05, POLE), [x, -.3, zb], [x, yb + 1, zb], .07, { sup: ['base'], name: 'newel' + s }); pole('rail', wear(.05, POLE), [x, ya + .92, za - .04], [x, yb + .92, zb + .06], .055, { sup: ['newel' + s] });
    for (let i = 1; i < 6; i++) { const t = i / 6; pole('trim', wear(.1, POLE), [x, -.2, za + (zb - za) * t], [x, ya + (yb - ya) * t + .9, za + (zb - za) * t], .035, { sup: ['newel' + s] }); }
  }
  // the patio: its floor, railings on every edge but the one with the steps, a post at each corner, and rails down the steps
  const RAIL = PA - .12, half = RAIL * PT;
  edges.forEach((g, j) => {
    for (let i = 0; i < PR; i++) for (const s of i < 2 ? [0] : [-1, 1]) put('Wedge' + i + (s + 1), 'plank', [0, FLOOR - .05, PZ], g.ry, 1, { sup: ['patio'], n: [0, 1, 0], name: 'pat' + j + i + (s + 1) }, wear(.07));
    if (j !== MIDDLE) for (const s of [-1, 1]) { const [x, z] = g.at(RAIL, s * half / 2); rail(x, FLOOR, z, g.ry, half - .06, 'pat' + j + (PR - 1) + (s + 1)); }
  });
  for (let j = 0; j <= PN; j++) { const a = j / PN * Math.PI, R = RAIL / Math.cos(Math.PI / PN / 2), x = R * Math.cos(a), z = PZ - R * Math.sin(a) - (j % PN ? 0 : .07); pole('post', wear(.05, POLE), [x, FLOOR - .01, z], [x, FLOOR + 1.06, z], .075, { sup: ['pat' + Math.min(j, PN - 1) + (PR - 1) + (j < PN ? 0 : 2)], str: .5 }); }
  for (const s of [-1, 1]) {
    const x = s * (half - .03), za = PZ - PA + .1, zb = za - 1.98, yb = .15;
    pole('post', wear(.05, POLE), [x, -.3, zb], [x, yb + 1, zb], .07, { sup: ['base'], name: 'newelB' + s }); pole('rail', wear(.05, POLE), [x, FLOOR + .92, za + .04], [x, yb + .92, zb - .06], .055, { sup: ['newelB' + s] });
    for (let i = 1; i < 6; i++) { const t = i / 6; pole('trim', wear(.1, POLE), [x, -.2, za + (zb - za) * t], [x, FLOOR + (yb - FLOOR) * t + .9, za + (zb - za) * t], .035, { sup: ['newelB' + s] }); }
  }
  for (const x of [-6.9, -2.75, 2.9]) put('Flowers', 'trim', [x, FLOOR + .62, ZR + .19], 0, 1, { sup: ['deck' + of(x)] });
  put('Wheel', 'trim', [-8.9, .5, PORCH + .1], 0, 1, { sup: ['porchBase'], rot: [-.17, 0, .3], loose: 'wheel' });
  add('trim', IRON, [0, FLOOR + 2.86, ZF + .24], [.2, .05, .24], { sup: ['f3'], name: 'lampTop' }); put('Lamp', 'trim', [0, FLOOR + 2.72, ZF + .24], 0, 1, { sup: ['lampTop'] });

  // ---- two chimneys, up from the ground: plain where the house hides them, fieldstone above the roof ----
  [[-3.45, -.9, 13.9, 'chimTop'], [7.65, -.6, 12.9, 'chimTop2']].forEach(([x, z, top, name], c) => {
    const y1 = Math.floor((under(x) - .5) * 10) / 10, k = Math.ceil(top - .75 - y1), y0 = top - .75 - k;
    add('crate', 0x6f6352, [x, (UP + 1.2) / 2, z], [1.4, UP - 1.3, 1.2], { name: 'flue' + c, sup: ['base'], str: 9 }); add('crate', 0x6f6352, [x, (UP + y0) / 2, z], [1.38, y0 - UP - .06, 1.18], { name: 'flueB' + c, sup: ['flue' + c], str: 8 });
    for (let i = 0; i < k; i++) put('Stack', 'crate', [x, y0 + i, z], i % 2 * Math.PI, 1, { name: 'stack' + c + i, sup: [i ? 'stack' + c + (i - 1) : 'flueB' + c], str: 6 }, wear(.05));
    put('Hood', 'crate', [x, top - .75, z], 0, 1, { name, sup: ['stack' + c + (k - 1)], str: 4, n: [0, 1, 0] }, wear(.05));
  });
  for (const p of out) if (['plank', 'gable', 'post', 'beam', 'rafter', 'roofing', 'door'].includes(p.kind)) { p.salvage = 1; p.planked = p.kind === 'roofing'; }
  out.roofPlanks = 12;   // (planks from its roof, on top of the logs from its walls)
  return out;
}
function shadeOf(hex, k) { return new THREE.Color(hex).multiplyScalar(k).getHex(); }

// ---------- A lawn chair ----------
// The Adirondack kind: a fanned back of five boards leaning well back, a seat sloping down to it, wide flat arms on the front legs. Faces +z.
export function lawnChairGeometry() {
  const b = new Builder(), c = (k) => tone(RED, .85 + .35 * hash(k, 90)); let k = 0;
  // a board from A to B, w wide across `side`, h thick
  const board = (A, B, side, w, h, w2 = w) => {
    const a = V(...A), e = V(...B), d = e.clone().sub(a).normalize(), s = V(...side).normalize(), n = V(0, 0, 0).crossVectors(d, s).normalize(), t = c(k++), at = (E, i, j, q) => E.clone().addScaledVector(s, i * q / 2).addScaledVector(n, j * h / 2);
    const L = [at(a, -1, -1, w), at(a, 1, -1, w), at(a, 1, 1, w), at(a, -1, 1, w)], M = [at(e, -1, -1, w2), at(e, 1, -1, w2), at(e, 1, 1, w2), at(e, -1, 1, w2)], O = [n.clone().negate(), s, n, s.clone().negate()];
    for (let i = 0; i < 4; i++) b.quad(L[i], L[(i + 1) % 4], M[(i + 1) % 4], M[i], t.map((v) => v * (i % 2 ? .75 : 1)), O[i]);
    b.quad(...L, t.map((v) => v * .7), d.clone().negate()); b.quad(...M, t.map((v) => v * .9), d);
  };
  for (const s of [-1, 1]) {
    board([s * .29, 0, .36], [s * .29, .55, .36], [0, 0, 1], .1, .03);                  // front legs
    board([s * .255, .35, .4], [s * .255, .03, -.5], [0, 1, 0], .11, .028);             // the rails, running back to the ground
    board([s * .335, .565, .46], [s * .3, .565, -.36], [1, 0, 0], .15, .024, .1);       // arms
  }
  for (let i = 0; i < 5; i++) { const z = .39 - i * .105; board([-.28, .405 - i * .037, z], [.28, .405 - i * .037, z], [0, -.34, .94], .092, .022); }
  for (let i = -2; i < 3; i++) board([i * .094, .21, -.13], [i * .125, 1.0 - .035 * i * i, -.47], [1, 0, 0], .086, .022, .112);
  board([-.3, .55, -.31], [.3, .55, -.31], [0, .3, .95], .07, .03); board([-.25, .82, -.42], [.25, .82, -.42], [0, .92, -.38], .06, .024);
  return b.geometry();
}

// ---------- The gravel in front ----------
// A path from the steps to a strip where a road can end (LOT: roads stop there), with the chairs on the grass either side of it.
const LOT = { x0: -5.5, x1: 5.5, z0: 14.6, z1: 19 }, PATH = 1.35;
export const LAYOUT = {
  things: [-8.6, -6.7, -4.8, -2.9, 2.9, 4.8, 6.7, 8.6].map((x, i) => ['lawnchair', x, 11.6 + .35 * (hash(i, 70) - .5), .22 * (hash(i, 71) - .5), 0, 0]),   // [type, x, z, turned, height, variant]
  covers: (x, z, pad = 0) => Math.abs(x) < SIDE + .4 + pad && z > ZB - .5 - pad && z < 13 + pad || Math.hypot(x, z - PZ) < PA + .5 + pad || Math.abs(x) < 2.3 + pad && z < ZB && z > PZ - PA - 2.4 - pad || Math.abs(x) < PATH + .3 + pad && z >= 13 && z < 15.5 || x > LOT.x0 - pad && x < LOT.x1 + pad && z > LOT.z0 - pad && z < LOT.z1 + pad,
  lot: LOT,
};
export function lotGeometry(ground = () => 0) {
  const pos = [], col = [], put = (x, z, y) => [x, ground(x, z) + y, z];
  const tri = (a, b, c, t) => { if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b]; for (const p of [a, b, c]) { pos.push(...p); col.push(...t); } };
  const sheet = (x0, x1, z0, z1, nx, nz, seed, y, ends) => {
    const at = (i, j) => { const edge = i === 0 || i === nx || ends && (j === 0 || j === nz), r = (k) => hash(i * 3 + j * 57 + seed, k) - .5; const v = 2 * j / nz - 1, round = ends ? Math.sqrt(1 - .62 * v * v) : 1; return put((x0 + (x1 - x0) * i / nx) * round + r(1) * (edge ? .45 : .2), z0 + (z1 - z0) * j / nz + r(2) * (ends && edge ? .45 : .15), edge ? -.05 : y); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const edge = i === 0 || i === nx - 1 || ends && (j === 0 || j === nz - 1); for (const k of [0, 1]) { const t = blend(tone(edge ? 0x9a8054 : 0xa39272, .86 + .24 * hash(i * 5 + j + k * 31, seed)), tone(0x7d6c52), .5 * cloud(i * .5 + seed, j * .5)); if (k) tri(at(i, j), at(i + 1, j), at(i + 1, j + 1), t); else tri(at(i, j), at(i + 1, j + 1), at(i, j + 1), t); } }
  };
  sheet(LOT.x0, LOT.x1, LOT.z0, LOT.z1, 12, 6, 3, .045, true); sheet(-PATH, PATH, PORCH + 1.75, LOT.z0 + .9, 4, 9, 40, .055, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
