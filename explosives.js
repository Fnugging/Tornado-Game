// The miners' explosives, by each mine entrance: a stack of TNT and the plunger that would set it off.
// Each is one mesh, its base at y 0, its front facing +Z.
import * as THREE from 'three';
import { Builder, tube, rng } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hue = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const [RED, RED2, RED3, CRIMP, LABEL, INK, TAPE] = [0xc8261c, 0xb01e16, 0xd83a2a, 0xd9b98a, 0xe9dcc0, 0x1d1917, 0x232224].map(hue);
const [PINE, PINE2, PINE3, GRAIN, GAP] = [0xb58a57, 0xa67c4b, 0xc29a68, 0x7d5a36, 0x2c2118].map(hue);
const [IRON, IRON2, STEEL, STEEL2, BRASS, BRASS2] = [0x35373a, 0x47494c, 0xa9afb2, 0x868c90, 0xc79a3c, 0xa67d2c].map(hue);
const [WARN, WIRER, WIREY, LEATHER, STRAW] = [0xf2c01e, 0xb8281e, 0xd9b23a, 0x6b4427, 0xcbb06a].map(hue);

// tools for building in any frame: `m` places what's drawn
function kit() {
  const b = new Builder(), at = new THREE.Matrix4();
  const put = (m, f) => { const was = at.clone(); at.multiply(m); f(); at.copy(was); };
  const pt = (x, y, z) => V(x, y, z).applyMatrix4(at), way = (x, y, z) => V(x, y, z).transformDirection(at);
  const quad = (a, c, d, e, tone, out) => b.quad(pt(...a), pt(...c), pt(...d), pt(...e), tone, way(...out));
  // a board or block, its long edges eased off; tone(face) gives its colours (0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z)
  const block = (x, y, z, w, h, d, tone, ease = .004) => {
    const X = w / 2, Y = h / 2, Z = d / 2, e = Math.min(ease, X * .5, Y * .5, Z * .5), c = typeof tone === 'function' ? tone : () => tone;
    const f = [[[X, -Y + e, -Z + e], [X, Y - e, -Z + e], [X, Y - e, Z - e], [X, -Y + e, Z - e]], [[-X + e, Y, -Z + e], [X - e, Y, -Z + e], [X - e, Y, Z - e], [-X + e, Y, Z - e]], [[-X + e, -Y + e, Z], [X - e, -Y + e, Z], [X - e, Y - e, Z], [-X + e, Y - e, Z]]];
    put(new THREE.Matrix4().makeTranslation(x, y, z), () => {
      f.forEach((q, i) => [1, -1].forEach((s, j) => { const n = [0, 0, 0]; n[i] = s; quad(...q.map((p) => p.map((v, k) => k === i ? v * s : v)), c(i * 2 + j), n); }));
      if (!ease) return;
      const edge = lerp(c(2), PINE3, .25);
      for (const s of [1, -1]) for (const t of [1, -1]) {
        quad([s * X, t * (Y - e), -Z + e], [s * X, t * (Y - e), Z - e], [s * (X - e), t * Y, Z - e], [s * (X - e), t * Y, -Z + e], edge, [s, t, 0]);
        quad([-X + e, s * Y, t * (Z - e)], [X - e, s * Y, t * (Z - e)], [X - e, s * (Y - e), t * Z], [-X + e, s * (Y - e), t * Z], edge, [0, s, t]);
        quad([s * X, -Y + e, t * (Z - e)], [s * X, Y - e, t * (Z - e)], [s * (X - e), Y - e, t * Z], [s * (X - e), -Y + e, t * Z], edge, [s, 0, t]);
      }
    });
  };
  const line = (pts, r, tone, sides = 5, o = {}) => tube(b, pts.map((p) => pt(...p)), { sides, radius: typeof r === 'function' ? r : () => r, tone: typeof tone === 'function' ? tone : () => tone, ...o });
  // a turned thing standing on end: rows of [height, radius, colour of the band below it]
  const turned = (x, z, rows, n = 12, cap = true) => {
    const R = rows.map(([y, r]) => Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }));
    for (let i = 1; i < R.length; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, a = (k + 1) / n * TAU, dy = rows[i][0] - rows[i - 1][0], dr = rows[i][1] - rows[i - 1][1]; quad(R[i - 1][k], R[i - 1][j], R[i][j], R[i][k], rows[i][2], [Math.cos(a) * (dy || .001), -dr, Math.sin(a) * (dy || .001)]); }
    if (cap) { const [y, , c] = rows.at(-1); for (let k = 0; k < n; k++) b.tri(pt(x, y, z), pt(...R.at(-1)[k]), pt(...R.at(-1)[(k + 1) % n]), c, way(0, 1, 0)); }
  };
  return { b, put, pt, quad, block, line, turned };
}
const place = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

// one stick of dynamite along X from the middle: waxed red paper, its ends folded in, a printed band
const LEN = .33, FAT = .034;
function stick(K, r, print = true, n = 8) {
  const red = [RED, RED2, RED3][Math.floor(r() * 3)], h = LEN / 2, rows = [[-h, .55], [-h + .008, .92], [-h + .03, 1], [h - .03, 1], [h - .008, .92], [h, .55]];
  const R = rows.map(([x, k]) => Array.from({ length: n }, (_, j) => { const a = j / n * TAU; return [x, Math.cos(a) * FAT * k, Math.sin(a) * FAT * k]; }));
  for (let i = 1; i < 6; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n, a = (j + .5) / n * TAU; K.quad(R[i - 1][j], R[i - 1][q], R[i][q], R[i][j], i === 1 || i === 5 ? CRIMP : j % 4 ? red : lerp(red, RED2, .6), [i === 1 ? -1 : i === 5 ? 1 : 0, Math.cos(a), Math.sin(a)]); }
  for (const i of [0, 5]) for (let j = 0; j < n; j++) K.b.tri(K.pt(rows[i][0] + (i ? -.004 : .004), 0, 0), K.pt(...R[i][j]), K.pt(...R[i][(j + 1) % n]), j % 2 ? CRIMP : lerp(CRIMP, GRAIN, .35), K.pt(i ? 1 : -1, 0, 0).sub(K.pt(0, 0, 0)));
  if (print) for (let j = 0; j < n; j++) { const q = (j + 1) % n, a = (j + .5) / n * TAU, p = (x, m) => [x, Math.cos(m / n * TAU) * (FAT + .0016), Math.sin(m / n * TAU) * (FAT + .0016)]; K.quad(p(-.115, j), p(-.115, q), p(-.09, q), p(-.09, j), INK, [0, Math.cos(a), Math.sin(a)]); }
}
// seven sticks taped together, a blasting cap in the middle one and its two wires, which run through `lead` (points from the bundle's own middle)
function bundle(K, r, lead) {
  const d = FAT * 2.02;
  for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, k = i < 6 ? 1 : 0; K.put(place((r() - .5) * .014, Math.cos(a) * d * k, Math.sin(a) * d * k, 0, 0, 0).multiply(new THREE.Matrix4().makeRotationX(r() * TAU)), () => stick(K, r, i < 6, i < 6 ? 8 : 5)); }
  // tape, pulled tight round the outside
  const n = 18, ring = (x, o) => Array.from({ length: n }, (_, j) => { const a = j / n * TAU, m = d * Math.max(...Array.from({ length: 6 }, (_, i) => Math.cos(a - i / 6 * TAU))) + FAT + o; return [x, Math.cos(a) * m, Math.sin(a) * m]; });
  for (const x of [-.052, .07]) {
    const T = [ring(x - .0175, -.004), ring(x - .017, .003), ring(x + .017, .003), ring(x + .0175, -.004)];
    for (let i = 1; i < 4; i++) for (let j = 0; j < n; j++) { const q = (j + 1) % n, a = (j + .5) / n * TAU; K.quad(T[i - 1][j], T[i - 1][q], T[i][q], T[i][j], j === 3 ? IRON2 : TAPE, [i === 1 ? -1 : i === 3 ? 1 : 0, Math.cos(a), Math.sin(a)]); }
  }
  K.line([[LEN / 2 - .01, 0, 0], [LEN / 2 + .03, 0, 0]], .011, STEEL, 7);
  for (const [s, tone] of [[1, WIRER], [-1, WIREY]]) K.line(smooth([[LEN / 2 + .026, 0, s * .005], ...lead.map(([x, y, z], i) => [x, y + (i % 2 ? s * .005 : 0), z + s * .008])], 3), .0052, tone, 3);
}
const smooth = (pts, per) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints((pts.length - 1) * per).map((p) => p.toArray());

// a stout pine crate, w wide, h high, d deep, its boards nailed to battens, TNT stencilled on it. `open`: no lid, and sticks inside
function crate(K, r, w, h, d, open) {
  const board = (k = 0) => { const c = lerp([PINE, PINE2, PINE3][Math.floor(r() * 3)], GRAIN, k + r() * .16); return (f) => f === 0 || f === 1 ? lerp(c, GRAIN, .3) : c; };
  const t = .022, n = 3, gap = .008, bh = (h - gap * (n - 1)) / n;
  K.block(0, h / 2, 0, w - t * 3, open ? h * .5 : h - .02, d - t * 3, GAP, 0);
  for (let i = 0; i < n; i++) {
    const y = bh / 2 + i * (bh + gap);
    for (const s of [1, -1]) { K.block(0, y, s * (d / 2 - t / 2), w, bh, t, board()); K.block(s * (w / 2 - t / 2), y, 0, t, bh, d - t * 2, board(.06)); }
  }
  for (const s of [1, -1]) for (const q of [1, -1]) {   // the battens at the ends, and their nails
    K.block(s * (w / 2 + .0095), h / 2, q * (d / 2 - .035), .019, h - .012, .055, board(.12));
    for (let i = 0; i < n; i++) K.block(s * (w / 2 + .0205), bh / 2 + i * (bh + gap), q * (d / 2 - .035), .004, .011, .011, IRON2, 0);
  }
  if (!open) { const m = 4, bw = (w - gap * (m - 1)) / m; for (let i = 0; i < m; i++) K.block(-w / 2 + bw / 2 + i * (bw + gap), h + t / 2, 0, bw, t, d, board(-.02)); for (const s of [1, -1]) K.block(0, h + t + .008, s * (d / 2 - .06), w - .03, .016, .045, board(.12)); }
  for (const s of [1, -1]) for (const q of [1, -1]) {   // rope handles
    if (q < 0) continue;
    K.line(smooth([[s * (w / 2 + .012), h * .72, -.08], [s * (w / 2 + .045), h * .6, -.05], [s * (w / 2 + .05), h * .55, 0], [s * (w / 2 + .045), h * .6, .05], [s * (w / 2 + .012), h * .72, .08]], 2), .0095, STRAW, 5);
  }
  // the stencil, front and back: strokes a hair off the boards
  const size = h * .56, step = size * .82, y0 = h / 2 - size / 2, th = size * .19;
  for (const s of [1, -1]) {
    const z = s * (d / 2 + .003), stroke = (x0, y0_, x1, y1, wide) => { const l = Math.hypot(x1 - x0, y1 - y0_), nx = -(y1 - y0_) / l * wide / 2, ny = (x1 - x0) / l * wide / 2; K.quad([s * (x0 + nx), y0_ + ny, z], [s * (x1 + nx), y1 + ny, z], [s * (x1 - nx), y1 - ny, z], [s * (x0 - nx), y0_ - ny, z], RED2, [0, 0, s]); };
    [-step, 0, step].forEach((x, i) => {
      const a = size * .33;
      if (i === 1) { stroke(x - a + th / 2, y0, x - a + th / 2, y0 + size, th); stroke(x + a - th / 2, y0, x + a - th / 2, y0 + size, th); const z1 = z + s * .0008; K.quad([s * (x - a), y0 + size, z1], [s * (x - a + th * 1.15), y0 + size, z1], [s * (x + a), y0, z1], [s * (x + a - th * 1.15), y0, z1], RED2, [0, 0, s]); }
      else { stroke(x - a, y0 + size - th / 2, x + a, y0 + size - th / 2, th); stroke(x, y0, x, y0 + size - th * 1.12, th); }
    });
  }
}

export function tntGeometry() {
  const K = kit(), r = rng(4127), w = .66, h = .36, d = .46;
  // two crates below and one, open, on top
  K.put(place(-.36, 0, 0, 0, .05), () => crate(K, r, w, h, d));
  K.put(place(.375, 0, -.02, 0, -.07), () => crate(K, r, w, h, d));
  K.put(place(-.24, h + .04, -.01, 0, -.13), () => {
    crate(K, r, w, h, d, true);
    // sticks packed in it, the top ones heaped up
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.put(place(s * .15 + (r() - .5) * .015, h - .055, -.172 + i * .0688, 0, (r() - .5) * .05), () => stick(K, r, false, 5));
    for (let i = 0; i < 5; i++) K.put(place((i % 2 ? .12 : -.13) + (r() - .5) * .04, h + .004, -.137 + i * .0688, 0, (r() - .5) * .16), () => stick(K, r));
    K.put(place(.02, h + .062, .02, 0, .62), () => stick(K, r));
  });
  // bundles, capped and wired: two on the right-hand crate, one on the ground leaning on the front. The wires come together and run off
  const top = h + .038 + FAT * 3.02;
  K.put(place(.4, top, .1, 0, -.12), () => bundle(K, r, [[.23, .02, 0], [.29, -.12, .04], [.285, -.32, .1], [.27, -.44, .2], [.16, -.475, .34], [0, -.475, .46]]));
  K.put(place(.44, top, -.125, 0, .1), () => bundle(K, r, [[.225, .01, .02], [.26, -.13, .06], [.25, -.34, .14], [.24, -.472, .3], [.12, -.472, .5]]));
  K.put(place(-.2, .128, .345, 0, .08, .0), () => K.put(new THREE.Matrix4().makeTranslation(0, -.128 + FAT * 3.02, 0), () => bundle(K, r, [[.22, -.03, .01], [.3, -.088, .06], [.4, -.095, .12], [.5, -.096, .2]])));
  for (const [x, z, a] of [[-.55, .33, 1.1], [.12, .5, -.35]]) K.put(place(x, FAT, z, 0, a), () => stick(K, r));   // two that rolled off
  return K.b.geometry();
}

export function plungerGeometry() {
  const K = kit(), r = rng(911), W = .4, H = .4, D = .32, t = .022;
  const board = (k = 0) => { const c = lerp([PINE2, PINE][Math.floor(r() * 2)], GRAIN, k + r() * .14); return () => c; };
  // the box: boards all round, iron corners with rivets, a base and a top plate
  K.block(0, .022, 0, W + .05, .044, D + .05, board(.25), .006);
  K.block(0, .22, 0, W - .03, .34, D - .03, GAP, 0);
  for (let i = 0; i < 3; i++) { const h = (H - .044) / 3 - .005, y = .044 + h / 2 + i * (h + .0075); for (const s of [1, -1]) { K.block(0, y, s * (D / 2 - t / 2), W, h, t, board()); K.block(s * (W / 2 - t / 2), y, 0, t, h, D - t * 2, board(.08)); } }
  for (const s of [1, -1]) for (const q of [1, -1]) {
    K.block(s * (W / 2 - .021), .222, q * (D / 2 + .003), .05, .352, .007, IRON, .002); K.block(s * (W / 2 + .003), .222, q * (D / 2 - .019), .007, .352, .05, IRON, .002);
    for (const y of [.085, .222, .36]) { K.block(s * (W / 2 - .021), y, q * (D / 2 + .008), .014, .014, .006, STEEL2, 0); K.block(s * (W / 2 + .008), y, q * (D / 2 - .019), .006, .014, .014, STEEL2, 0); }
  }
  K.block(0, H + .009, 0, W + .024, .022, D + .024, (f) => f === 2 ? IRON2 : IRON, .005);
  for (const s of [1, -1]) for (const q of [1, -1]) K.turned(s * (W / 2 - .02), q * (D / 2 - .02), [[H + .02, .0125, STEEL2], [H + .026, .0115, STEEL2], [H + .029, .006, STEEL]], 6);
  // the plunger: a collar with a rubber boot, a toothed steel rod, and a worn wooden T handle
  K.turned(0, 0, [[H + .02, .06, IRON], [H + .034, .06, STEEL2], [H + .038, .052, STEEL], [H + .038, .043, STEEL2], [H + .056, .04, TAPE], [H + .06, .034, TAPE], [H + .072, .036, TAPE], [H + .078, .029, TAPE], [H + .09, .03, TAPE], [H + .096, .02, TAPE]], 14);
  K.turned(0, 0, [[H + .09, .0155, STEEL], [H + .36, .0155, STEEL], [H + .362, .026, STEEL2], [H + .374, .026, STEEL], [H + .376, .02, STEEL2]], 10);
  for (let i = 0; i < 11; i++) K.block(0, H + .118 + i * .0205, .0155, .013, .0095, .009, STEEL2, 0);
  const grip = (u) => { const x = Math.abs(u * 2 - 1); return x < .16 ? .031 : x < .24 ? .0235 : x < .88 ? .0225 + .0055 * Math.sin((x - .24) / .64 * Math.PI) : x < .97 ? .0275 : .018; };
  K.line(Array.from({ length: 25 }, (_, i) => [-.21 + i * .0175, H + .39, 0]), grip, (u) => { const x = Math.abs(u * 2 - 1); return x < .2 ? IRON2 : lerp(RED2, PINE2, x > .4 && x < .8 ? .45 : .12); }, 10);
  // two brass posts with wing nuts on the front corner of the lid, red and yellow wire wound on them
  const coil = [.36, .0, .2];
  for (const [x, tone, k] of [[-.105, WIRER, 0], [.105, WIREY, 1]]) {
    const z = D / 2 - .05;
    K.turned(x, z, [[H + .02, .022, INK], [H + .03, .022, INK], [H + .031, .012, BRASS2], [H + .046, .012, BRASS], [H + .047, .017, BRASS2], [H + .058, .017, BRASS], [H + .06, .0085, BRASS2], [H + .08, .0085, BRASS], [H + .082, .005, BRASS]], 10);
    for (const s of [1, -1]) K.block(x + s * .02, H + .056, z, .02, .02, .006, BRASS, .003);
    K.line(Array.from({ length: 13 }, (_, i) => { const a = i / 6 * TAU; return [x + Math.cos(a) * .0165, H + .034 + i * .0009, z + Math.sin(a) * .0165]; }), .0045, tone, 4);
    // over the edge, down the front, along the ground to a coil, round it, and away
    const run = [[x + .0165, H + .036, z], [x + .025, H + .045, z + .035], [x + .03, H + .01, D / 2 + .035], [x + .04, .26, D / 2 + .03], [x + .05, .07, D / 2 + .05], [x + .09, .0075, D / 2 + .1]];
    const loops = Array.from({ length: 31 }, (_, i) => { const a = -3.48 + i / 9 * TAU, R = .125 + .012 * Math.sin(i * 1.7 + k) + k * .007; return [coil[0] + Math.cos(a) * R, .0075 + k * .011 + Math.floor(i / 9) * .0125 + .003 * Math.sin(i * 2.1), coil[2] + Math.sin(a) * R]; });
    const off = [[coil[0] + .05, .02, coil[2] - .2], [coil[0] - .02, .0075, coil[2] - .36], [coil[0] + .03 + k * .02, .0075, coil[2] - .52], [coil[0] - .03 + k * .018, .0075, coil[2] - .68]];
    K.line(smooth([...run, ...loops, ...off], 2), .0055, tone, 3);
  }
  // on the front: a yellow warning diamond with a bolt on it; on the side: a leather strap to carry it by
  const z = D / 2 + .004, m = .225, dia = (s, o, c) => K.quad([0, m + s, z + o], [s, m, z + o], [0, m - s, z + o], [-s, m, z + o], c, [0, 0, 1]);
  dia(.112, 0, INK); dia(.1, .0015, WARN);
  const bolt = [[.012, .068], [-.034, -.008], [-.004, -.008], [-.014, -.066], [.034, .014], [.005, .014]].map(([x, y]) => [x, m + y, z + .003]);
  for (const [a, c, e] of [[0, 1, 2], [0, 2, 5], [2, 3, 5], [3, 4, 5]]) K.b.tri(K.pt(...bolt[a]), K.pt(...bolt[c]), K.pt(...bolt[e]), INK, V(0, 0, 1));
  for (const s of [1, -1]) K.block(-W / 2 - .008, .31, s * .075, .008, .04, .032, IRON2, .002);
  {
    const S = smooth([[-W / 2 - .014, .312, -.075], [-W / 2 - .045, .3, -.05], [-W / 2 - .056, .285, 0], [-W / 2 - .045, .3, .05], [-W / 2 - .014, .312, .075]], 3);
    for (let i = 1; i < S.length; i++) for (const o of [0, 1]) { const [a, c] = [S[i - 1], S[i]], q = (p, d) => [p[0] - o * .006, p[1] + d, p[2]]; K.quad(q(a, -.013), q(c, -.013), q(c, .013), q(a, .013), o ? LEATHER : lerp(LEATHER, INK, .4), [o ? -1 : 1, 0, 0]); }
  }
  return K.b.geometry();
}
