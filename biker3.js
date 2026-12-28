// The third of the biker gang: brown hair pulled back into a low ponytail, red aviators, a great bushy beard, a pale
// yellow T-shirt, a black leather vest (a blank patch on its back), dark jeans and black cowboy boots; a knife tattooed
// on his right forearm, a pitchfork on his left. Skeleton, moves, boots, fists and patch are the first biker's (biker.js), leather the second's.
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, Skinned, one, mix, sculptor, tailor, trousers, legFrom } from './people.js';
import { rowOf, at, pow, boneAt, seatAt, hash, stitcher, backPatch, cowboyBoot, fist } from './biker.js';
import { leather, leatherAt } from './biker2.js';

const JEAN = [0x1a2133, 0x161c2d, 0x121726, 0x0b0e18].map(hue);
const [FADE, DIRT, STITCH, RIVET] = [0x39445c, 0x40382e, 0x7c5f38, 0x7d5f40].map(hue);
const [YELLOW, YELLOW2, PALE, RIB, INK] = [0xe9db9f, 0xd3c17f, 0xf3ebc4, 0xc4b173, 0x15120f].map(hue);
const [EDGE, HIDE, HIDE2, SEAM] = [0x0c0b0d, 0x232225, 0x2f2d31, 0x55504c].map(hue);
const [STEEL, STEEL2] = [0xb6b8ba, 0x7d8083].map(hue);
const [SKIN, RUDDY, TAN] = [0xd2a07a, 0xc8916c, 0xbb8662].map(hue), TATTOO = hue(0x1d2632);
const HAIR = [0x51351f, 0x634228, 0x8d6340, 0x2f1b0f].map(hue);   // middle, warm, light, dark
const [RED, RED2, RED3, GLINT] = [0xc41a1c, 0x6d0a10, 0xf0483a, 0xffc9b8].map(hue);   // his glasses
const [EYE, IRIS] = [0xf0e9da, 0x3c2a1a].map(hue);

// lean, the lightest built of the three: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .136, .88], [.835, .005, .112, .118, .18, .88], [.89, .004, .121, .137, .19, .86], [.95, .002, .118, .14, .184, .84], [1.01, .001, .115, .128, .173, .82], [1.06, .002, .115, .119, .166, .82],
  [1.085, .003, .121, .122, .17, .82], [1.14, .004, .123, .122, .172, .82], [1.22, .006, .131, .127, .181, .82], [1.3, .008, .148, .135, .2, .82], [1.37, .008, .156, .143, .214, .82], [1.43, .004, .143, .143, .217, .82],
  [1.485, 0, .115, .13, .207, .84], [1.527, 0, .091, .105, .178, .9], [1.556, .002, .07, .08, .098, 1],
];
const row = (y) => rowOf(TRUNK, y);
// the vest over it, cut straight, up over his shoulders to his neck, and how far it hangs open: a V from the neck, closest at the ribs
const OVER = [.945, .985, 1.03, 1.075, 1.12, 1.165, 1.21, 1.255, 1.3, 1.345, 1.39, 1.43, 1.468, 1.5, 1.527, 1.549].map((y) => { const [, cx, f, bk, w, sq] = row(y), o = .014 + .016 * ease((1.2 - y) / .2); return [y, cx, f + o, bk + o, Math.max(w, .186 * ease((1.5 - y) / .1)) + o, sq]; }).concat([[1.566, 0, .083, .086, .0935, 1]]);
const gapAt = (y) => .034 + .046 * ease((y - 1.2) / .32) + .022 * ease((1.14 - y) / .18);

// dark denim, hardly faded: a little on the thighs and knees, dust at the hems
const denimAt = (tone) => (p) => {
  const z = Math.sign(p.z), d = .5 * patch(p, 5) + .4 * patch(V(p.x * 1.6, p.y * 1.7, p.z * 1.6), 3), pale = near(p, .12, .72, z * .11, .17) + 1.1 * near(p, .11, .5, z * .1, .11) + .6 * near(p, -.14, .9, z * .09, .12);
  return lerp3(lerp3(tone, FADE, clamp(pale * .6 + (d - .6) * .35, 0, .6)), DIRT, clamp((.24 - p.y) * 2.4 + (d - .55) * .3, 0, .5));
};
const denim = (p, i, k) => denimAt(JEAN[fleck(i, k) < 4 ? 1 : 0]);
const shirtAt = (p) => { const c = .5 + .5 * Math.sin(p.z * 55 + 5 * Math.sin(p.y * 12)) + 1.5 * ease((1.09 - p.y) / .05) * Math.sin(p.z * 120), d = patch(V(p.x * 1.5, p.y * 1.7, p.z * 1.6), 6); return lerp3(lerp3(YELLOW, YELLOW2, clamp(.75 * c * ease(.35 + Math.abs(p.z) * 6), 0, 1)), PALE, clamp((d - .55) * .9 + (p.y - 1.44) * 3, 0, .5)); };
const skin = (p, i, k) => fleck(i, k) < 5 ? RUDDY : TAN;

// his arms, shoulder to wrist: [height, middle, front, back, out, half width]
const ARM = [[1.531, 0, .032, .034, .188, .038], [1.517, 0, .05, .052, .198, .052], [1.482, 0, .063, .065, .21, .058], [1.432, 0, .065, .066, .22, .058], [1.36, .003, .062, .062, .234, .056], [1.3, .004, .058, .057, .245, .052], [1.25, .003, .052, .053, .253, .049], [1.2, .001, .048, .051, .262, .047],
  [1.155, .004, .053, .051, .266, .049], [1.105, .007, .055, .051, .27, .049], [1.05, .011, .049, .046, .275, .044], [1.0, .015, .0368, .0347, .28, .0319], [.982, .0162, .0338, .0318, .2812, .0288]];
const curve = (pts, n = 4) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints((pts.length - 1) * n).map((p) => [p.x, p.y]);
const oval = (x, y, rx, ry, n = 14, turn = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a) * rx, q = Math.sin(a) * ry; return [x + c * Math.cos(turn) - q * Math.sin(turn), y + c * Math.sin(turn) + q * Math.cos(turn)]; });
// a stroke along points, w wide (or a width at each), as one outline
const stroke = (pts, w) => { const e = (d) => pts.map(([x, y], i) => { const [a, c] = pts[Math.max(0, i - 1)], [q, r] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q - a, r - c), h = d * (Array.isArray(w) ? w[i] : w) / 2; return [x - (r - c) / l * h, y + (q - a) / l * h]; }); return [...e(1), ...e(-1).reverse()]; };
// flat shapes in centimetres, cut small enough to follow what they lie on: `put(x, y, off)` finds the place, `out` the way it faces there
const inker = (b, put, out, most) => (line, off, tone) => {
  const flat = line.map(([x, y]) => new THREE.Vector2(x, y));
  const cut = (p, q, r, n) => {
    const e = [[p, q, r], [q, r, p], [r, p, q]].sort((a, c) => c[0].distanceTo(c[1]) - a[0].distanceTo(a[1]))[0];
    if (n && e[0].distanceTo(e[1]) > most) { const m = e[0].clone().add(e[1]).multiplyScalar(.5); cut(e[0], m, e[2], n - 1); cut(m, e[1], e[2], n - 1); } else b.tri(...[p, q, r].map((v) => put(v.x, v.y, off)), tone, out((p.x + q.x + r.x) / 3));
  };
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) cut(flat[i], flat[j], flat[k], 5);
};

export function biker3Geometry() {
  let pants = null;
  const b = new Skinned(), tools = sculptor(b), { ring, loft, blob, bar, rod } = tools, hd = one('head'), chest = one('chest');
  const { on, panel } = tailor(b, TRUNK, seatAt, JEAN[3], () => pants), vest = tailor(b, OVER, seatAt, EDGE), stitch = stitcher(b, on), sew = (pts, side, off, tone, wide = .0016) => stitcher(b, vest.on)(pts, side, off, tone, wide);

  // ---- dark jeans, straight in the leg, breaking over the boots ----
  pants = trousers(b, {
    hips: [1.04, 1.01, .98, .955, .93, .9], hip: row, seat: seatAt, under: .065, cap: true, hipPaint: (p) => denim(p, 1, 1), legPaint: (p, i, k, n, s) => i >= 18 ? JEAN[3] : i < 8 ? denim(p, 1, 1) : denim(p, i + (s > 0 ? 6 : 1), k),
    leg: (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, L = (y, x, f, bk, w, sk, z = .102) => [y, x, f, bk, w, sk, z]; return legFrom([
      L(.81, .004, .114, .128, .097, one(thigh), .105), L(.7, .006, .1, .107, .09, one(thigh), .104),
      L(.6, .007, .091, .094, .083, mix(thigh, shin, .15)), L(.555, .012, .093, .087, .083, mix(thigh, shin, .35)), L(.515, .014, .092, .083, .082, mix(thigh, shin, .55)), L(.465, .007, .085, .088, .08, mix(thigh, shin, .85)),
      L(.38, 0, .08, .093, .08, one(shin), .103), L(.28, 0, .081, .092, .081, one(shin), .106), L(.21, .003, .087, .094, .084, one(shin), .108), L(.165, .006, .088, .092, .082, mix(shin, foot, .1), .109), L(.128, .01, .098, .098, .089, mix(shin, foot, .25), .109), L(.1, .012, .099, .099, .09, mix(shin, foot, .35), .109), L(.115, .012, .078, .078, .07, mix(shin, foot, .35), .109),
    ], .775, one(thigh)); },
  });
  stitch([[.995, .02], [.93, .02], [.9, .014], [.882, .002]], 1, .002, STITCH);
  for (const s of [1, -1]) {
    for (const o of [0, .009]) stitch([[.998, s * (.075 + o * .7)], [.975, s * (.082 + o * .6)], [.952, s * (.102 + o * .3)], [.94 - o, s * .13], [.936 - o, s * .15]], 1, .002, STITCH);
    for (const [y, z] of [[.992, .068], [.93, .154]]) { const c = on(y, s * z, 1, .003); blob(c.x, c.y, c.z, .004, .005, .005, c.s, RIVET, 6, 2); }
    const z = s * .086;
    panel([[.876, z - .01, z + .01], [.889, z - .046, z + .046], [.921, z - .05, z + .05], [.962, z - .053, z + .053]], -1, .014, (p, i, j) => denimAt(JEAN[(i + j) % 3 ? 1 : 2]), 4);
    stitch([[.955, z - .046], [.921, z - .043], [.893, z - .039], [.883, z], [.893, z + .039], [.921, z + .043], [.955, z + .046]], -1, .017, STITCH);
  }

  // ---- the T-shirt, tucked in: yellow, with a ribbed neck ----
  loft([1.04, 1.062, 1.085, 1.125, 1.165, 1.205, 1.245, 1.285, 1.325, 1.365, 1.405, 1.443, 1.485, 1.527, 1.556].map((y) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f, bk, w, boneAt(y), 32, sq); for (const p of R.pts) p.s = seatAt(y, p.z, p.x); return R; }), () => shirtAt, [false, true]);
  { const n = 28, R = (y, f, w) => ring(y, .003, 0, f, f + .004, w, chest, n); loft([R(1.54, .074, .084), R(1.55, .078, .086), R(1.562, .073, .078), R(1.566, .068, .072), R(1.556, .062, .066)], (p, i, k) => (k & 1) ? RIB : YELLOW2, [false, false]); }

  // ---- a black belt with a plain steel buckle ----
  {
    const [, cx, f, bk, w, sq] = row(1.031), waist = mix('hips', 'chest', .3), R = (y, o) => ring(y, cx, 0, f + o, bk + o, w + o, waist, 28, sq), X = cx + f + .008, Y = 1.031;
    loft([R(1.005, .002), R(1.008, .011), R(1.054, .011), R(1.057, .002)], (p, i) => i === 2 ? leatherAt(HIDE, .06) : EDGE, [false, false]);
    for (const [y, z, h, d, t] of [[.0265, 0, .005, .034, STEEL], [-.0265, 0, .005, .034, STEEL2], [0, .029, .0215, .005, STEEL], [0, -.029, .0215, .005, STEEL2]]) bar([[0, 0, h, d], [.009, 0, h, d], [.012, 0, h * .7, d * .92]], waist, (p, i) => i === 1 ? STEEL2 : t, [X, Y + y, z]);
    rod([[X + .006, Y, -.026], [X + .0095, Y, 0], [X + .013, Y, .028]], .0033, waist, () => STEEL, 6);
  }

  // ---- the leather vest: one skin from its right front edge round the back to its left, hanging open ----
  {
    const N = 42, P = (y, k, d = 0) => { const [, cx, f, bk, w, sq] = rowOf(OVER, y), a0 = Math.asin((gapAt(y) / w) ** (1 / sq)), a = a0 + (TAU - 2 * a0) * k / N, co = Math.cos(a), z = pow(Math.sin(a), sq) * (w - d), x = cx + pow(co, sq) * ((co > 0 ? f : bk) - d); return at(x, y, z, seatAt(y, z, x)); };
    const ys = OVER.map((r) => r[0]), top = ys.length - 1, G = ys.map((y) => Array.from({ length: N + 1 }, (_, k) => P(y, k)));
    for (let i = 1; i <= top; i++) for (let k = 1; k <= N; k++) { const A = G[i - 1][k - 1], C = G[i][k]; b.quad(A, G[i - 1][k], C, G[i][k - 1], leather(A, i, k), V(A.x + C.x, 0, A.z + C.z)); }
    for (let i = 1; i <= top; i++) for (const [k, s] of [[0, -1], [N, 1]]) { b.quad(G[i - 1][k], G[i][k], P(ys[i], k, .013), P(ys[i - 1], k, .013), EDGE, V(.3, 0, s)); }
    for (let k = 1; k <= N; k++) { const A = P(ys[0], k - 1, .013), C = P(ys[0], k, .013); b.quad(G[0][k - 1], G[0][k], C, A, EDGE, V(0, -1, 0)); b.quad(A, C, P(ys[2], k, .015), P(ys[2], k - 1, .015), EDGE, V(-A.x, 0, -A.z)); }
    for (let k = 1; k <= N; k++) for (const [i, d, e] of [[top, .002, .008], [top - 1, .008, .016]]) { const A = P(ys[i], k - 1, d), C = P(ys[i], k, d); b.quad(A, C, P(ys[i - 1], k, e), P(ys[i - 1], k - 1, e), EDGE, V(-A.x, .02, -A.z)); }   // its lining, seen behind his neck
    rod(G[top].map((p) => [p.x, p.y, p.z]), .0042, chest, (p, i, k) => k & 1 ? HIDE2 : HIDE, 6);   // bound round the neck
    for (const s of [1, -1]) {
      sew(ys.filter((y) => y < 1.51).map((y) => [y, s * (gapAt(y) + .012)]), 1, .0008, SEAM);
      for (let i = 0; i < 4; i++) { const y = 1.0 + i * .075, c = vest.on(y, s * (gapAt(y) + .021), 1, .002); blob(c.x, c.y, c.z, .004, .0072, .0072, c.s, s > 0 ? STEEL : STEEL2, 8, 2); }   // snaps
      sew([[1.405, .085], [1.398, .13], [1.4, .18]].map(([y, z]) => [y, s * z]), 1, .0008, SEAM);   // the yoke
      vest.panel([[1.09, s * .118, s * .131], [1.115, s * .128, s * .141], [1.14, s * .138, s * .151], [1.165, s * .148, s * .161]], 1, .007, () => leatherAt(HIDE2, .15), 2);   // a slanted pocket
      sew([[1.4, .14], [1.25, .148], [1.1, .142], [.96, .142]].map(([y, w]) => [y, s * w]), -1, .0008, SEAM);
      // laced up his sides, criss-cross, through steel eyelets
      const side = (y, d, off) => { const [, cx, f, bk, w] = rowOf(OVER, y); return at(cx + d, y, s * (w * (1 - .5 * (d / (d > 0 ? f : bk)) ** 2) + off), boneAt(y)); };
      for (let i = 0; i < 7; i++) { const y = .975 + i * .026; for (const d of [1, -1]) { const A = side(y, d * .02, .0015), C = side(y + .026, -d * .02, .0015), dy = V(0, .0035, 0), e = (p, q) => Object.assign(p.clone().addScaledVector(dy, q), { s: p.s }), off = d > 0 ? 0 : .0025; if (i < 6) { A.z += s * off; C.z += s * off; b.quad(e(A, -1), e(C, -1), e(C, 1), e(A, 1), SEAM, V(0, 0, s)); } const c = side(y, d * .022, .001); blob(c.x, c.y, c.z, .0042, .0042, .0028, c.s, STEEL2, 6, 2); } }
    }
    sew(Array.from({ length: 11 }, (_, i) => [1.415, -.17 + i * .034]), -1, .0008, SEAM);
    backPatch(vest, sew, EDGE);
  }

  for (const s of [1, -1]) {
    cowboyBoot(tools, s);
    const S = s > 0 ? 'R' : 'L', arm = 'arm' + S, fore = 'fore' + S, share = (y) => clamp((1.27 - y) / .15, 0, 1), bones = (y) => { const k = share(y); return k === 0 ? one(arm) : k === 1 ? one(fore) : mix(arm, fore, k); };
    // ---- bare arms ----
    loft(ARM.slice(4).map(([y, x, f, bk, z, w]) => ring(y, x, s * z, f, bk, w, bones(y), 12, .95)), skin, [true, true]);
    fist(tools, s);
    // the T-shirt's short sleeve, and the vest's bound armhole over it
    const A = (y, x, f, bk, z, w) => ring(y, x, s * z, f, bk, w, one(arm), 14, .95);
    loft([A(1.531, 0, .03, .032, .21, .028), A(1.518, 0, .05, .052, .22, .039), A(1.485, 0, .062, .064, .2305, .047), A(1.44, 0, .069, .071, .236, .052), A(1.39, .001, .072, .074, .237, .059), A(1.345, .003, .075, .075, .237, .067), A(1.333, .003, .076, .076, .239, .068), A(1.33, .003, .066, .066, .239, .058), A(1.36, .003, .063, .063, .234, .056)], (p, i, k) => i >= 7 ? RIB : i === 6 ? YELLOW2 : shirtAt, [true, false]);
    {   // (it lies on the leather all the way round, wider than the sleeve, so the arm swings inside it)
      const n = 28, edge = (j, q, off) => { const a = j / n * TAU, dx = .092 * q * Math.sin(a), y = 1.447 + .086 * q * Math.cos(a), [, cx, f, bk, w, sq] = rowOf(OVER, y); return at(cx + dx, y + 1.4 * Math.max(0, off - .002) * q * Math.max(0, Math.cos(a)), s * ((1 - Math.min(.98, Math.abs(dx) / (dx > 0 ? f : bk)) ** (2 / sq)) ** (sq / 2) * w + off), chest); };
      rod(Array.from({ length: n + 1 }, (_, j) => { const p = edge(j, 1, .002); return [p.x, p.y, p.z]; }), .0075, chest, (p, i, k) => k & 1 ? HIDE2 : HIDE, 6);
      for (let i = 1; i <= 5; i++) for (let j = 1; j <= n; j++) { const A = edge(j - 1, i / 5, .004), C = edge(j, i / 5, .004), D = edge(j, (i - 1) / 5, .004), E = edge(j - 1, (i - 1) / 5, .004); if (i > 1) b.quad(A, C, D, E, shirtAt, V(0, .1, s)); else b.tri(A, C, D, shirtAt, V(0, .1, s)); }   // inside it, his T-shirt
    }

    // ---- tattoos down his forearms, in centimetres from the middle, turned a little to the front ----
    const Y0 = 1.074, round = (u) => Math.PI / 2 - .62 - u * .01 / .051, put = (u, v, off) => {
      const y = Y0 + v * .01, [, x, f, bk, z, w] = (() => { let i = 1; while (i < ARM.length - 1 && ARM[i][0] > y) i++; const P = ARM[i - 1], Q = ARM[i], k = clamp((P[0] - y) / (P[0] - Q[0]), 0, 1); return P.map((q, j) => q + (Q[j] - q) * k); })(), a = round(u);
      const g = a / TAU * 12 - .5, n = Math.floor(g), [P, Q] = [n, n + 1].map((j) => { const h = (j + .5) / 12 * TAU, co = pow(Math.cos(h), .95); return [co * (co > 0 ? f : bk), pow(Math.sin(h), .95) * w]; });   // (on the flat between two of the arm's corners)
      return at(x + P[0] + (Q[0] - P[0]) * (g - n) + Math.cos(a) * off, y, s * (z + P[1] + (Q[1] - P[1]) * (g - n) + Math.sin(a) * off), bones(y));
    }, mark = inker(b, put, (u) => V(Math.cos(round(u)), 0, s * Math.sin(round(u))), 1.3), O = .002, bare = (p) => lerp3(TAN, SKIN, .4);
    if (s > 0) {   // right: a knife, point down: a broad blade with a line of light along it, a crossguard, a wrapped grip
      mark([[-1, 2.1], [1, 2.1], [1.05, -1.5], [.85, -3.6], [.1, -6.6], [-.6, -4.6], [-1, -2.6]], O, TATTOO); mark([[.3, 1.5], [.62, 1.5], [.62, -1.6], [.42, -3.4], [.2, -4.4]], O + .0018, bare);
      mark(curve([[-2.3, 2.9], [-2.1, 2.1], [0, 2.25], [2.1, 2.1], [2.3, 2.9], [0, 2.95]], 2), O + .0018, TATTOO);
      mark([[-.62, 2.8], [.62, 2.8], [.72, 5.6], [-.72, 5.6]], O, TATTOO); for (const y of [3.4, 4.1, 4.8]) mark([[-.62, y], [.62, y + .35], [.62, y + .6], [-.62, y + .25]], O + .0018, bare); mark(oval(0, 5.95, .95, .62, 12), O + .0018, TATTOO);
    } else {   // left: a pitchfork, tines up: three barbed prongs on a curved yoke, a long shaft
      mark(stroke([[0, 2], [0, -6.6]], .62), O, TATTOO); mark(oval(0, -6.4, .6, .45, 10), O + .0018, TATTOO);
      mark(stroke(curve([[-1.95, 4.6], [-2, 2.6], [-1.3, 1.4], [0, 1], [1.3, 1.4], [2, 2.6], [1.95, 4.6]], 3), .62), O + .0018, TATTOO); mark(stroke([[0, 1.2], [0, 4.9]], .62), O + .0036, TATTOO);
      for (const [x, y] of [[-1.95, 4.3], [0, 4.7], [1.95, 4.3]]) mark([[x - .85, y], [x, y + .3], [x + .85, y], [x, y + 1.8]], O + .0054, TATTOO);
      mark([[-.8, .2], [.8, .2], [.8, -.25], [-.8, -.25]], O + .0018, TATTOO);
    }
  }

  // ---- neck and head: narrow, tanned ----
  loft([ring(1.5, 0, 0, .056, .058, .06, chest, 12), ring(1.57, .004, 0, .058, .06, .06, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .058, .062, .06, hd, 12), ring(1.68, .014, 0, .05, .06, .056, hd, 12)], skin, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 16, .92);
  loft([
    H(1.592, .052, .032, .034, .03), H(1.603, .044, .06, .056, .05), H(1.632, .03, .077, .078, .065), H(1.66, .024, .081, .092, .073), H(1.69, .02, .083, .104, .077),
    H(1.718, .018, .084, .11, .077), H(1.744, .018, .08, .112, .077), H(1.762, .018, .087, .112, .077), H(1.785, .014, .087, .108, .075), H(1.808, .009, .078, .095, .067), H(1.827, .004, .055, .07, .05), H(1.836, 0, .025, .035, .025),
  ], (p, i, k, n) => { const m = front(k, n); return m >= 6 && p.y > 1.7 || p.y > 1.81 ? HAIR[3] : (m === 2 && p.y < 1.75 && p.y > 1.65 || fleck(i, k) < 3) ? RUDDY : SKIN; });
  bar([[-.004, .034, .011, .009], [.012, .012, .027, .0115], [.026, -.001, .02, .0155], [.034, -.005, .01, .01]], hd, (p, i) => i === 3 ? RUDDY : SKIN, [.095, 1.712, 0]);   // nose
  for (const s of [1, -1]) {
    blob(-.002, 1.712, s * .082, .02, .031, .011, hd, (p) => p.x > 0 ? RUDDY : SKIN, 7, 3);   // ears
    blob(.0915, 1.7365, s * .0325, .0125, .0095, .0158, hd, EYE, 8, 4); blob(.1025, 1.736, s * .0318, .0032, .0068, .0068, hd, IRIS, 8, 2); blob(.1045, 1.736, s * .0317, .0026, .0034, .0034, hd, INK, 6, 2);
    blob(.0925, 1.7432, s * .0328, .0142, .0066, .0182, hd, TAN, 8, 3);   // heavy lids
    loft([[.011, 1.7585, .1115, .0048], [.034, 1.7665, .1055, .006], [.06, 1.7625, .087, .0036]].map(([z, y, x, h]) => ({ c: at(x, y, s * z, hd), pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => at(x - .003 + u * .006, y + v * h, s * z, hd)) })), () => HAIR[0]);
  }
  const strand = (j, t) => clamp(.48 + .38 * Math.sin(j * 1.25 + .5 * Math.sin(t)) + .26 * Math.sin(j * 2.3 + t * 1.3) + .1 * Math.sin(j * .41 - t * 3), 0, 1), shade = ({ h = .4 }) => h < .4 ? lerp3(HAIR[3], HAIR[0], h / .4) : lerp3(HAIR[0], HAIR[2], (h - .4) / .6);

  // ---- hair: combed straight back off his face, over the tops of his ears, into a tie low on his neck ----
  {
    const N = 60, M = 12, O = V(.004, 1.737, 0), LINE = [[0, .8, .7, 0], [.2, .79, .69, .2], [.42, .74, .67, .42], [.6, .62, .56, .7], [.72, .5, .32, .87], [.8, .42, -.02, .95], [.87, .2, .2, 1], [.94, -.2, .12, 1], [1, -.4, -.5, .8]];   // where each strand starts: [from the middle 0 to the last behind the ear 1, way out from the head]
    const skull = (d, k) => { const e = 2.3; return (Math.abs(d.x / (d.x > 0 ? .112 : .126)) ** e + Math.abs(d.y / (d.y > 0 ? .112 : .107)) ** e + Math.abs(d.z / .086) ** e) ** (-1 / e) * k; };
    const P = (i, j, k = 1) => {
      const u = j / N * 2 - 1, g = Math.abs(u), t = i / M; let n = 1; while (n < LINE.length - 1 && LINE[n][0] < g) n++;
      const A = LINE[n - 1], C = LINE[n], q = (g - A[0]) / (C[0] - A[0]), S = V(...[1, 2, 3].map((m) => A[m] + (C[m] - A[m]) * q)), E = V(-.79, -.62, .17 * u).normalize(); S.z *= Math.sign(u); S.normalize();
      const w = Math.acos(clamp(S.dot(E), -1, 1)), d = S.multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(E, Math.sin(t * w) / Math.sin(w)).normalize();
      const v = d.multiplyScalar(skull(d, k) + (.003 + .009 * Math.sin(Math.min(1, t * 1.3 + .1) * Math.PI) + (.0032 * Math.sin(j * 1.25 + .5 * Math.sin(t * 3)) + .0018 * Math.sin(j * 2.6 + t)) * Math.min(1, t * 5)) * (k < 1 ? 0 : 1)).add(O); v.s = hd; v.h = strand(j, t * 3) * (k < 1 ? .3 : 1); return v;
    };
    const G = Array.from({ length: M + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => P(i, j))), I = (i, j) => P(i, j, .88);
    for (let i = 1; i <= M; i++) for (let j = 1; j <= N; j++) b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], shade, G[i - 1][j - 1].clone().add(G[i][j]).multiplyScalar(.5).sub(O));
    for (let j = 1; j <= N; j++) b.quad(G[0][j - 1], G[0][j], I(0, j), I(0, j - 1), shade, G[0][j].clone().sub(G[1][j]));
    for (const [j, s] of [[0, -1], [N, 1]]) for (let i = 1; i <= M; i++) b.quad(G[i - 1][j], G[i][j], I(i, j), I(i - 1, j), shade, V(.3, -1, 0));
  }
  // a lock of hair along points [x, y, z, radius], its corners uneven, following `skin(y)`
  const tress = (Q, skin, seed, n = 6) => loft(Q.map(([x, y, z, r], i) => { const a = Q[Math.max(0, i - 1)], c = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, s = skin(y);
    return { c: Object.assign(at(x, y, z, s), { h: strand(seed, i * .2) }), pts: Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * TAU, q = r * (.88 + .24 * hash(k + seed, 3)); return Object.assign(at(x + nx * Math.cos(t) * q, y + ny * Math.cos(t) * q, z + Math.sin(t) * q, s), { h: strand(k * 1.9 + seed * 2.3, i * .3) }); }) }; }), () => shade);
  // the ponytail: gathered in a black tie low on his neck, then loose, wavy locks of all lengths hanging down against his back
  {
    const down = (y) => mix('head', 'chest', .97 * ease((1.63 - y) / .13)), PATH = [[1.63, -.099], [1.605, -.112], [1.575, -.126], [1.54, -.143], [1.5, -.161], [1.455, -.176], [1.405, -.182], [1.355, -.189], [1.3, -.19], [1.24, -.186]];   // [height, where it lies behind him]
    const lie = (y) => { let i = 1; while (i < PATH.length - 1 && PATH[i][0] > y) i++; const A = PATH[i - 1], C = PATH[i]; return A[1] + (C[1] - A[1]) * clamp((A[0] - y) / (A[0] - C[0]), 0, 1); };
    tress([[-.06, 1.69, 0, .012], [-.078, 1.676, 0, .019], [-.092, 1.654, 0, .0175], [-.101, 1.63, 0, .0145], [-.109, 1.612, 0, .013]], () => hd, 3, 12);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4, ring = j ? .4 + .6 * hash(j, 1) : 0, end = 1.275 + .085 * hash(j, 2) + (j > 7 ? .06 : 0), M = 12;
      tress(Array.from({ length: M + 1 }, (_, i) => {
        const t = i / M, y = 1.632 + (end - 1.632) * t, full = .35 + .65 * ease(t * 3.2), taper = 1 - .45 * ease((t - .55) / .45), wave = .0045 * Math.sin(t * 9 + j * 1.3) * ease(t * 2.5), curl = .007 * Math.sin(t * 5.2 + .4) * ease(t * 2);
        return [lie(y) + Math.cos(a) * .0085 * ring * full - .002, y, curl + Math.sin(a) * .0185 * ring * full * taper + wave + .012 * (hash(j, 4) - .5) * ease((t - .6) / .4), i === M ? .0008 : (.0062 + .0052 * full) * (1 - .72 * ease((t - .45) / .55))];
      }), down, j);
    }
    const T = (x, y, r) => ({ c: at(x, y, 0, hd), pts: Array.from({ length: 12 }, (_, k) => { const t = (k + .5) / 12 * TAU; return at(x - .89 * Math.cos(t) * r, y + .46 * Math.cos(t) * r, Math.sin(t) * r * 1.08, hd); }) }); loft([T(-.0945, 1.643, .012), T(-.095, 1.642, .0195), T(-.1015, 1.6295, .0195), T(-.102, 1.6285, .012)], () => EDGE, [false, false]);
  }
  // ---- red mirrored aviators in steel wire, the shape of the second biker's ----
  {
    const K = .95, X = (z) => .1305 - 4.0 * z * z, Y = 1.739, O = [[.009, .009], [.0155, .0195], [.034, .0245], [.056, .0235], [.0715, .015], [.0755, 0], [.07, -.018], [.0555, -.031], [.038, -.0325], [.0215, -.0225], [.0115, -.007]].map(([z, y]) => [z * K, y * K]), c = [.04, -.002], n = O.length;
    for (const s of [1, -1]) {
      const E = (k, d) => O.map(([z, y]) => { const u = c[0] + (z - c[0]) * k, v = c[1] + (y - c[1]) * k; return at(X(u) + d, Y + v, s * u, hd); }), ringed = [1, .8, .6, .4, .2].map((k) => E(k, .0015 * (1 - k))), mid = at(X(c[0]) + .0015, Y + c[1], s * c[0], hd), back = E(1, -.004);
      const mirror = (p) => { const v = clamp((p.y - Y) / .054 + .5, 0, 1), g = clamp(1 - Math.abs((p.y - Y) * 1.1 + (p.z - s * .04) * .9 - .012) / .008, 0, 1); return lerp3(v < .5 ? lerp3(RED3, RED, v * 2) : lerp3(RED, RED2, v * 2 - 1), GLINT, .6 * g); };   // (deep red at the top, bright at the bottom, a streak of light)
      for (let r = 1; r < ringed.length; r++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.quad(ringed[r - 1][j], ringed[r - 1][k], ringed[r][k], ringed[r][j], mirror, V(1, 0, 0)); }
      for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.tri(mid, ringed[4][j], ringed[4][k], mirror, V(1, 0, 0)); b.tri(at(mid.x - .006, mid.y, mid.z, hd), back[j], back[k], RED2, V(-1, 0, 0)); }
      rod([...O, O[0], O[1]].map(([z, y]) => [X(z), Y + y, s * z]), .0022, hd, () => STEEL, 5);
      rod([[X(.07), Y + .012, s * .069], [.092, Y + .014, s * .082], [.05, Y + .012, s * .09], [.0, Y + .006, s * .094]], .0022, hd, () => STEEL, 5);
    }
    for (const [z, y, x, h] of [[.0135, .0175, .133, .0195], [.0095, .007, .1335, .01]]) rod([[X(z), Y + y, -z], [x, Y + h, 0], [X(z), Y + y, z]], .002, hd, () => STEEL, 5);
  }
  // ---- the beard, after the Bumpkin's: one great bush from ear to ear, in locks, down onto his chest; the moustache drooping over it ----
  {
    const N = 22, rows = [[1.712, .016, .074, .035, .077], [1.69, .018, .08, .04, .083], [1.665, .022, .09, .045, .089], [1.632, .026, .106, .045, .095], [1.594, .031, .115, .045, .096], [1.556, .038, .115, .045, .089], [1.52, .05, .105, .045, .074], [1.486, .067, .086, .04, .053], [1.458, .09, .056, .03, .028]];   // [height, middle, front, back, half width]
    loft(rows.map(([y, cx, f, bk, w], i) => {
      const R = ring(y, cx, 0, f, bk, w, hd, N), lock = i < 2 ? 0 : .055;
      R.pts.forEach((p, k) => { const a = (k + i * .5) % 2 < 1 ? 1 + lock : 1 - lock * .9; p.x = cx + (p.x - cx) * a; p.z *= a; if (i > 5) p.y += (k % 2 ? .011 : -.013); if (i < 2) p.y -= .022 * clamp((p.x - .05) / .05, 0, 1) * (2 - i) / 2; });
      return R;
    }), (p, i, k) => HAIR[[0, 1, 2, 0, 3, 0, 2, 1][(k * 3 + (i >> 1) * 5) % 8]]);
    for (const s of [1, -1]) {
      loft([[.0004, 1.679, .112, .013, .014], [.024, 1.677, .121, .0165, .017], [.046, 1.664, .117, .0165, .017], [.065, 1.643, .104, .0135, .015], [.079, 1.617, .091, .0045, .006]].map(([z, y, x, h, d], i) => ({ c: at(x, y, s * z, hd), pts: Array.from({ length: 7 }, (_, k) => { const a = (k + .5) / 7 * TAU, q = k % 2 ? 1.1 : .92; return at(x + Math.cos(a) * d * q, y + Math.sin(a) * h * q, s * z, hd); }) })), (p, i, k) => HAIR[(i + k) % 3 ? 2 : 0]);
    }
  }

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}
