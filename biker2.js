// The second of the biker gang: stocky, frizzy red hair parted in the middle and falling wide like a pyramid, a big red beard with a shock of
// white down it, mirrored aviators, a worn off-white crewneck tucked in behind a black belt under a black leather biker jacket with a worn denim vest over it (a blank patch on its back), baggy, dirty
// dark blue jeans and black cowboy boots. Skeleton, moves, boots, fists and patch are the first biker's (biker.js).
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, Skinned, one, mix, sculptor, tailor, trousers, legFrom } from './people.js';
import { rowOf, at, pow, boneAt, seatAt, hash, stitcher, backPatch, cowboyBoot, fist } from './biker.js';

const JEAN = [0x1f2a49, 0x1a2440, 0x151d35, 0x0e1424].map(hue);
const [FADE, DIRT, OIL, STITCH] = [0x43527a, 0x4b3f30, 0x121217, 0x7a5f3a].map(hue);
const VEST = [0x3d5876, 0x354e6a, 0x2c425b, 0x18242f].map(hue), [VFADE, VDIRT, THREAD, FRAY] = [0x8199ab, 0x665b46, 0x5d6d78, 0x96a4a8].map(hue);
const [COTTON, COTTON2, THIN, DINGY, RIB, RIB2] = [0xd8d5cc, 0xbdb8ac, 0xe8e6df, 0x9a9384, 0xc4bfb3, 0xaca698].map(hue);
const [LEATHER, LEATHER2, DEEP, SHEEN, SCUFF] = [0x1a191b, 0x232225, 0x0c0b0d, 0x4a494f, 0x5d5650].map(hue);
const [STEEL, STEEL2] = [0xb6b8ba, 0x7d8083].map(hue);
const [SKIN, RUDDY, TAN] = [0xd39d80, 0xc4826a, 0xb5785c].map(hue);
const HAIR = [0x97401d, 0xad4f26, 0xcd7038, 0x63270f].map(hue);   // middle, warm, light, dark
const [WHITE, WHITE2] = [0xeae5d8, 0xb9b1a2].map(hue);
const [FRAME, SKY, CLOUD, GROUND, DUSK] = [0xb9a468, 0x6f9fc4, 0xf0f3f2, 0x8a7350, 0x2c3440].map(hue);

// a stocky trunk with a belly on it: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .086, .086, .15, .88], [.835, .006, .132, .134, .21, .88], [.89, .008, .152, .156, .224, .86], [.95, .01, .172, .158, .23, .84], [1.01, .014, .2, .15, .234, .84], [1.06, .018, .216, .145, .237, .84],
  [1.1, .018, .222, .143, .239, .84], [1.16, .016, .217, .144, .24, .84], [1.24, .012, .202, .148, .242, .84], [1.31, .01, .19, .154, .246, .84], [1.38, .008, .178, .159, .251, .84], [1.44, .004, .16, .157, .25, .84],
  [1.49, 0, .129, .141, .234, .86], [1.53, 0, .099, .112, .192, .9], [1.558, .002, .078, .086, .104, 1],
];
const grown = (ys, off) => ys.map((y) => { const [, cx, f, bk, w, sq] = rowOf(TRUNK, y), o = off(y); return [y, cx, f + o, bk + o, w + o, sq]; });
const SHIRT = grown([1.03, 1.05, 1.064, 1.085, 1.11, 1.135, 1.16, 1.185, 1.21, 1.235, 1.26, 1.29, 1.32, 1.36, 1.41, 1.45, 1.49, 1.53, 1.558], (y) => .004 + .011 * ease((y - 1.052) / .02) * ease((1.2 - y) / .11));   // (tucked in, blousing a little over the belt)
const COAT = grown([.915, .93, .955, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.345, 1.39, 1.43, 1.468, 1.5, 1.529, 1.55], (y) => .021 + .012 * ease((1.02 - y) / .08));
const gapAt = (y) => .068 + .052 * ease((1.44 - y) / .4) - .012 * ease((1.0 - y) / .08);   // half the width the jacket hangs open

// the vest over the jacket, a little shorter than it and open wider, so the leather shows all round
const VOVER = [.972, .99, 1.02, 1.06, 1.1, 1.15, 1.2, 1.25, 1.3, 1.345, 1.39, 1.43, 1.468, 1.5, 1.529, 1.55].map((y) => { const [, cx, f, bk, w, sq] = rowOf(COAT, y), o = .013 + .006 * ease((1.05 - y) / .08); return [y, cx, f + o, bk + o, w + o, sq]; });
const vestGap = (y) => gapAt(y) + .024;
const vestAt = (tone) => (p) => {   // faded over the shoulders and down the edges, grubby below
  const d = .5 * patch(p, 4) + .5 * patch(V(p.x * 1.7, p.y * 1.5, p.z * 1.7), 1), rub = p.x > 0 ? 1 - ease((Math.abs(p.z) - vestGap(p.y)) / .03) : 0;
  return lerp3(lerp3(tone, VFADE, clamp((p.y - 1.4) * 3.5 + (d - .5) * .9 + .4 * rub, .05, .75)), VDIRT, clamp((1.14 - p.y) * 1.6 + (d - .45) * 1.3, 0, .55));
};
const pucker = (k) => (p) => lerp3(vestAt(VEST[1])(p), VFADE, k % 2 ? .45 : .1);

// filthy denim: a little pale at the knees and seat, oil wiped down the thighs, dirt climbing from the hems
const denimAt = (tone) => (p) => {
  const z = Math.sign(p.z), d = .5 * patch(p, 6) + .4 * patch(V(p.x * 1.6, p.y * 1.7, p.z * 1.6), 2), fold = .5 + .5 * Math.sin(p.y * 44 + 4 * Math.sin(p.z * 26 + p.x * 19 + p.y * 7));
  const pale = .8 * near(p, .15, .52, z * .11, .15) + .5 * near(p, .15, .76, z * .12, .18) + .5 * near(p, -.15, .87, z * .1, .13);
  return lerp3(lerp3(lerp3(tone, FADE, clamp(pale * .7 + (fold - .6) * .35, 0, .6)), OIL, clamp(near(p, .12, .72, z * .19, .13) + near(p, .15, .6, z * .06, .09) + (d - .6) * 1.3, 0, .6)), DIRT, clamp((.46 - p.y) * 1.9 + (d - .4) * .9 + .6 * near(p, .15, .5, z * .11, .1), 0, .75));
};
const denim = (p, i, k) => denimAt(JEAN[fleck(i, k) < 4 ? 1 : 0]);
// the shirt: off-white cotton, washed thin: creased, paler where it stretches over his belly, dingy round the neck and at the belt
const shirtAt = (p) => {
  const crease = .5 + .5 * Math.sin(p.z * 60 + 5 * Math.sin(p.y * 11)) + 2 * ease((1.09 - p.y) / .05) * Math.sin(p.z * 130), d = .5 * patch(p, 2) + .5 * patch(V(p.x * 1.5, p.y * 1.8, p.z * 1.6), 7);
  return lerp3(lerp3(lerp3(COTTON, COTTON2, clamp(crease * .8, 0, 1)), THIN, clamp(.75 * near(p, .22, 1.16, 0, .15) + (d - .62), 0, .7)), DINGY, clamp((p.y - 1.45) * 4 + (1.075 - p.y) * 7 + (d - .42) * 1.5, 0, .55));
};
// black leather: a soft shine where it stands proud, creased, scuffed grey-brown where it rubs
export const leatherAt = (tone, more = 0) => (p) => {
  const c = Math.sin(p.y * 47 + 4 * Math.sin(p.z * 15 + p.x * 9)) * Math.sin(p.z * 31 + p.x * 27 + p.y * 12), d = patch(V(p.x * 1.6, p.y * 1.4, p.z * 1.6), 9);
  return lerp3(lerp3(tone, SHEEN, clamp(.16 + .42 * c + (p.y - 1.4) * 1.6 + more, 0, .62)), SCUFF, clamp((d - .72) * 1.1 + more * .4, 0, .4));
};
export const leather = (p, i, k) => leatherAt(fleck(i, k) < 4 ? LEATHER2 : LEATHER);

export function biker2Geometry() {
  let pants = null;
  const b = new Skinned(), tools = sculptor(b), { ring, loft, blob, bar, rod } = tools, hd = one('head'), chest = one('chest');
  const { on, panel } = tailor(b, TRUNK, seatAt, JEAN[3], () => pants), coat = tailor(b, COAT, seatAt, DEEP), vest = tailor(b, VOVER, seatAt, VEST[3]);
  const stitch = stitcher(b, on), sew = (pts, side, off, tone, wide = .0018) => stitcher(b, coat.on)(pts, side, off, tone, wide), vsew = (pts, side, off, tone, wide = .0016) => stitcher(b, vest.on)(pts, side, off, tone, wide);

  // ---- baggy jeans: wide all the way down, crumpling in folds over the boots ----
  pants = trousers(b, {
    hips: [1.04, 1.01, .98, .955, .93, .9], hip: (y) => rowOf(TRUNK, y), seat: seatAt, under: .085, cap: true, hipPaint: (p) => denim(p, 1, 1), legPaint: (p, i, k, n, s) => i >= 21 ? JEAN[3] : i < 8 ? denim(p, 1, 1) : denim(p, i + (s > 0 ? 5 : 2), k),
    shape: (p, r, a, s) => { const k = .0055 * Math.sin(a * 3 + r[0] * 31 + s) * ease((.8 - r[0]) / .15); const low = ease((.42 - r[0]) / .12) * ease((r[0] - .1) / .04); p.y += low * (.017 * Math.sin(a * 2 + s + r[0] * 9) + .009 * Math.sin(a * 5 + r[0] * 40)); p.x += Math.cos(a) * k; p.z += s * Math.sin(a) * k * (Math.sin(a) > 0 ? 1.3 : .2); },
    leg: (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, L = (y, x, f, bk, w, sk, z = .111) => [y, x, f, bk, w, sk, z]; return legFrom([
      L(.81, .005, .135, .143, .109, one(thigh), .115), L(.7, .006, .128, .129, .106, one(thigh), .113),
      L(.61, .008, .116, .116, .1, mix(thigh, shin, .15)), L(.56, .012, .118, .108, .099, mix(thigh, shin, .35)), L(.515, .014, .114, .108, .098, mix(thigh, shin, .55)), L(.465, .008, .11, .114, .098, mix(thigh, shin, .85)),
      L(.39, .002, .108, .118, .099, one(shin)), L(.31, 0, .11, .12, .1, one(shin), .112), L(.255, .002, .116, .123, .104, one(shin), .115), L(.228, .002, .11, .118, .099, one(shin), .113), L(.2, .005, .12, .125, .106, one(shin), .116), L(.172, .005, .113, .12, .101, mix(shin, foot, .1), .114),
      L(.142, .01, .125, .127, .108, mix(shin, foot, .25), .117), L(.1, .01, .118, .121, .104, mix(shin, foot, .35), .116), L(.088, .01, .116, .119, .102, mix(shin, foot, .35), .116), L(.105, .01, .08, .08, .072, mix(shin, foot, .35), .11),
    ], .775, one(thigh)); },
  });
  for (const s of [1, -1]) {   // back pockets
    const z = s * .1;
    panel([[.85, z - .01, z + .01], [.864, z - .05, z + .05], [.89, z - .053, z + .053], [.92, z - .056, z + .056]], -1, .014, (p, i, j) => denimAt(JEAN[(i + j) % 3 ? 1 : 2]), 4);
    stitch([[.912, z - .049], [.89, z - .047], [.869, z - .043], [.858, z], [.869, z + .043], [.89, z + .047], [.912, z + .049]], -1, .017, STITCH);
  }

  // ---- the shirt: a crewneck, tucked in, with a ribbed neck ----
  loft(SHIRT.map(([y, cx, f, bk, w, sq]) => { const R = ring(y, cx, 0, f, bk, w, boneAt(y), 36, sq); for (const p of R.pts) p.s = seatAt(y, p.z, p.x); return R; }), () => shirtAt, [false, true]);
  {   // wrinkles pulling across his belly and up from the belt, thin at the ends
    const lie = tailor(b, SHIRT, seatAt, COTTON2).on, wrinkle = (y0, z0, y1, z1, sag, w) => { const n = 6, e = (i, d) => { const k = i / n, y = y0 + (y1 - y0) * k - sag * Math.sin(k * Math.PI), h = w * Math.sin((.06 + .88 * k) * Math.PI); return lie(y + d * h, z0 + (z1 - z0) * k, 1, .002); }; for (let i = 1; i <= n; i++) { b.quad(e(i - 1, 0), e(i, 0), e(i, 1), e(i - 1, 1), (p) => lerp3(shirtAt(p), DINGY, .55), V(1, 0, 0)); b.quad(e(i - 1, 0), e(i, 0), e(i, -.8), e(i - 1, -.8), (p) => lerp3(shirtAt(p), THIN, .6), V(1, 0, 0)); } };
    for (const w of [[1.105, -.1, 1.12, -.01, .012, .0042], [1.13, .1, 1.1, .015, .01, .004], [1.165, -.095, 1.185, -.03, .008, .0034], [1.21, .09, 1.19, .025, .009, .0036], [1.262, -.08, 1.245, -.005, .01, .0034], [1.3, .078, 1.28, .02, .008, .003], [1.08, -.045, 1.128, -.055, -.003, .003], [1.078, .05, 1.14, .062, -.003, .003]]) wrinkle(...w);
  }
  { const n = 28, R = (y, f, w) => ring(y, .004, 0, f, f + .004, w, chest, n); loft([R(1.545, .084, .092), R(1.556, .09, .096), R(1.576, .085, .089), R(1.582, .078, .082), R(1.572, .072, .076)], (p, i, k) => (k & 1) ? RIB : RIB2, [false, false]); }

  // ---- a black leather belt under his belly, with a heavy square silver buckle ----
  {
    const [, cx, f, bk, w, sq] = rowOf(TRUNK, 1.031), waist = mix('hips', 'chest', .3), R = (y, o) => ring(y, cx, 0, f + o, bk + o, w + o, waist, 28, sq), X = cx + f + .008, Y = 1.031;
    loft([R(1.003, .002), R(1.006, .011), R(1.056, .011), R(1.059, .002)], (p, i, k) => i === 2 ? leatherAt(LEATHER2, .06) : DEEP, [false, false]);
    for (const [y, z, h, d, t] of [[.0285, 0, .0055, .041, STEEL], [-.0285, 0, .0055, .041, STEEL2], [0, .0355, .023, .0055, STEEL], [0, -.0355, .023, .0055, STEEL2]]) bar([[0, 0, h, d], [.009, 0, h, d], [.012, 0, h * .7, d * .92]], waist, (p, i) => i === 1 ? STEEL2 : t, [X, Y + y, z]);
    rod([[X + .006, Y, -.032], [X + .0095, Y, 0], [X + .013, Y, .034]], .0035, waist, () => STEEL, 6);   // its tongue
    stitch([[.995, .02], [.93, .02], [.9, .014], [.882, .002]], 1, .002, STITCH);   // the fly
  }

  // ---- the jacket: one skin from its right front edge round the back to its left, hanging open ----
  {
    const N = 44, P = (y, k, d = 0) => { const [, cx, f, bk, w, sq] = rowOf(COAT, y), a0 = Math.asin((gapAt(y) / w) ** (1 / sq)), a = a0 + (TAU - 2 * a0) * k / N, co = Math.cos(a), z = pow(Math.sin(a), sq) * (w - d), x = cx + pow(co, sq) * ((co > 0 ? f : bk) - d); return at(x, y, z, seatAt(y, z, x)); };
    const ys = COAT.map((r) => r[0]), G = ys.map((y) => Array.from({ length: N + 1 }, (_, k) => P(y, k)));
    for (let i = 1; i < ys.length; i++) for (let k = 1; k <= N; k++) { const A = G[i - 1][k - 1], C = G[i][k]; b.quad(A, G[i - 1][k], C, G[i][k - 1], leather(A, i, k), V(A.x + C.x, 0, A.z + C.z)); }
    for (let i = 1; i < ys.length; i++) for (const [k, s] of [[0, -1], [N, 1]]) b.quad(G[i - 1][k], G[i][k], P(ys[i], k, .013), P(ys[i - 1], k, .013), DEEP, V(.3, 0, s));
    for (let k = 1; k <= N; k++) { const A = P(ys[0], k - 1, .013), C = P(ys[0], k, .013); b.quad(G[0][k - 1], G[0][k], C, A, DEEP, V(0, -1, 0)); b.quad(A, C, P(ys[2], k, .015), P(ys[2], k - 1, .015), DEEP, V(-A.x, 0, -A.z)); }
    // a belt round the bottom, its buckle and tail hanging loose in front
    for (let k = 1; k <= N; k++) { const q = (y, j, d) => P(y, j, d), A = [q(.934, k - 1, -.005), q(.934, k, -.005), q(.972, k, -.005), q(.972, k - 1, -.005)], o = V(A[0].x, 0, A[0].z); b.quad(...A, leatherAt(LEATHER2, .08), o); b.quad(A[3], A[2], q(.972, k, .001), q(.972, k - 1, .001), LEATHER2, V(0, 1, 0)); b.quad(A[0], A[1], q(.934, k, .001), q(.934, k - 1, .001), DEEP, V(0, -1, 0)); }
    for (const z of [.17, -.17]) coat.panel([[.927, z - .008, z + .008], [.979, z - .008, z + .008]], 1, .012, () => LEATHER2, 1);
    { const c = coat.on(.95, gapAt(.95) + .004, 1, .006); for (const [y, z, h, w] of [[.022, 0, .004, .022], [-.022, 0, .004, .022], [0, .02, .022, .004], [0, -.02, .022, .004]]) bar([[-.003, 0, h, w], [.004, 0, h, w]], c.s, () => STEEL, [c.x, c.y + y - .004, c.z + z]); }
    // a steel zip up both edges, its teeth catching the light
    for (const s of [1, -1]) for (let i = 0; i < 44; i++) { const y = .985 + i * .0118; if (y < 1.5) sew([[y, s * (gapAt(y) + .003)], [y, s * (gapAt(y) + .012)]], 1, .0005, i & 1 ? STEEL : STEEL2, .0068); }
    for (const s of [1, -1]) {
      const g = gapAt;
      // broad lapels folded back, pointed, with a stud at the corners
      coat.panel([[1.2, s * (g(1.2) + .014), s * (g(1.2) + .02)], [1.25, s * (g(1.25) + .014), s * (g(1.25) + .048)], [1.31, s * (g(1.31) + .012), s * (g(1.31) + .078)], [1.37, s * (g(1.37) + .008), s * .185], [1.4, s * (g(1.4) + .006), s * .2], [1.425, s * (g(1.425) + .004), s * .178], [1.46, s * (g(1.46) + .002), s * .15], [1.5, s * g(1.5), s * .13]], 1, .025, (p, i, j) => leatherAt(LEATHER2, .12), 5);
      sew([[1.23, g(1.23) + .028], [1.31, g(1.31) + .07], [1.368, .175], [1.397, .188], [1.42, .17], [1.455, .143]].map(([y, z]) => [y, s * z]), 1, .0255, SCUFF);
      for (const [y, z] of [[1.392, .177], [1.462, .132]]) { const c = coat.on(y, s * z, 1, .027); blob(c.x, c.y, c.z, .005, .0075, .0075, c.s, STEEL, 8, 2); }
    }
  }
  // ---- the denim vest over it: sleeves long gone, faded and grubby ----
  {
    const N = 40, P = (y, k, d = 0) => { const [, cx, f, bk, w, sq] = rowOf(VOVER, y), a0 = Math.asin((vestGap(y) / w) ** (1 / sq)), a = a0 + (TAU - 2 * a0) * k / N, co = Math.cos(a), z = pow(Math.sin(a), sq) * (w - d), x = cx + pow(co, sq) * ((co > 0 ? f : bk) - d); return at(x, y, z, seatAt(y, z, x)); };
    const ys = VOVER.map((r) => r[0]), G = ys.map((y) => Array.from({ length: N + 1 }, (_, k) => P(y, k)));
    for (let i = 1; i < ys.length; i++) for (let k = 1; k <= N; k++) { const A = G[i - 1][k - 1], C = G[i][k]; b.quad(A, G[i - 1][k], C, G[i][k - 1], i === 1 || k === 1 || k === N ? pucker(i + k) : vestAt(VEST[fleck(i, k) < 4 ? 1 : 0]), V(A.x + C.x, 0, A.z + C.z)); }
    for (let i = 1; i < ys.length; i++) for (const [k, s] of [[0, -1], [N, 1]]) b.quad(G[i - 1][k], G[i][k], P(ys[i], k, .012), P(ys[i - 1], k, .012), VEST[3], V(.3, 0, s));
    for (let k = 1; k <= N; k++) b.quad(G[0][k - 1], G[0][k], P(ys[0], k, .016), P(ys[0], k - 1, .016), VEST[3], V(0, -1, 0));
    for (let k = 0; k < N * 2; k++) { const h = hash(k, 9); if (h < .6) continue; const D = P(ys[0], k / 2 + .2, 0); D.y -= .003 + .011 * h * h; b.tri(P(ys[0], k / 2, -.001), P(ys[0], k / 2 + .4, -.001), D, h > .8 ? FRAY : VFADE, V(D.x, 0, D.z)); }
    for (const s of [1, -1]) {
      vsew(ys.slice(0, 9).map((y) => [y, s * (vestGap(y) + .03)]), 1, .001, THREAD);
      for (let i = 0; i < 4; i++) { const y = 1.0 + i * .066, z = s * (vestGap(y) + .017); if (s > 0) { const c = vest.on(y, z, 1, .002); blob(c.x, c.y, c.z, .005, .008, .008, c.s, STEEL, 8, 2); } else vsew([[y, z - .008], [y, z + .008]], 1, .001, VEST[3], .006); }
      // a pocket each side, its pointed flap buttoned down
      const z = s * .186;
      vest.panel([[1.166, z - .012, z + .012], [1.18, z - .033, z + .033], [1.215, z - .035, z + .035], [1.262, z - .035, z + .035]], 1, .008, (p, i, j) => vestAt(VEST[(i + j) % 3 ? 1 : 2])(p), 3);
      vest.panel([[1.234, z - .008, z + .008], [1.25, z - .038, z + .038], [1.276, z - .039, z + .039], [1.286, z - .039, z + .039]], 1, .017, (p, i, j) => i === 2 ? vestAt(VEST[0])(p) : pucker(i + j)(p), 5);
      const c = vest.on(1.252, z, 1, .019); blob(c.x, c.y, c.z, .005, .007, .007, c.s, STEEL, 8, 2);
      vsew([[1.4, .165], [1.25, .17], [1.1, .16], [.99, .155]].map(([y, w]) => [y, s * w]), -1, .001, THREAD);
      // its armhole, rolled and fraying where the sleeve was cut away
      { const n = 18, g = Array.from({ length: n + 1 }, (_, j) => { const a = j / n * TAU, e = Math.cos(a), q = Math.sin(a); return [.001 + .097 * q, 1.462 + .092 * e - .008 * Math.abs(q), s * (.266 - .05 * Math.max(0, e) + .018 * Math.max(0, -e))]; }); rod(g, .011, chest, (p, i, k) => fleck(i, k) < 4 ? VFADE : (i + k) % 2 ? VEST[1] : VEST[0], 6); }
    }
    vsew(Array.from({ length: 13 }, (_, i) => [1.402 + .032 * Math.abs(i / 6 - 1), -.18 + i * .03]), -1, .001, THREAD);
  }
  backPatch(vest, (pts, side, off, tone, wide) => vsew(pts, side, off, tone, wide), VEST[3]);
  // the vest's collar, turned down over the jacket's, whose leather only shows as a thin rim round his neck
  {
    const top = (x, z) => { for (let y = 1.55; y > 1.36; y -= .002) { const [, cx, f, bk, w, sq] = rowOf(VOVER, y); if (Math.abs((x - cx) / (x > cx ? f : bk)) ** (2 / sq) + Math.abs(z / w) ** (2 / sq) < 1) return y; } return 1.36; };   // how high the vest is there: the collar lies on it
    const N = 31, prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.5, end = ease((Math.abs(u) - .5) / .5), tip = clamp((Math.abs(u) - .76) / .24, 0, 1), co = Math.cos(a), si = Math.sin(a), q = (r, y, z = 0) => at(co * r, y, si * r * 1.04 + Math.sign(si) * z, chest), lie = (r, up, z) => { const p = q(r, 0, z); p.y = top(p.x, p.z) + up; return p; };
      return [q(.1, 1.54 - .02 * end), q(.108, 1.605 - .035 * end), q(.113, 1.598 - .036 * end), q(.12, 1.597 - .036 * end), lie(.137 + .006 * end, .013 + .003 * end, .01 * tip), lie(.162 + .016 * end, .007 + .009 * end, .026 * tip), lie(.16 + .016 * end, -.004, .025 * tip)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 6; k++) { const A = prof[j - 1], C = prof[j], m = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(m.x, 0, m.z).normalize(); b.quad(A[k], C[k], C[k + 1], A[k + 1], k === 0 ? DEEP : k === 1 ? leatherAt(LEATHER2, .12) : k === 5 ? VEST[3] : k === 2 ? pucker(j) : vestAt(VEST[j % 3 ? 0 : 1]), k === 0 ? side.negate() : k < 3 ? V(0, 1, 0) : k < 5 ? side.setY(k === 3 ? 1 : .3) : side.setY(-.3)); }
    for (const j of [0, N - 1]) { const A = prof[j], o = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], VEST[2], o); b.quad(A[0], A[3], A[4], A[5], VEST[2], o); b.tri(A[0], A[5], A[6], VEST[2], o); }
  }

  for (const s of [1, -1]) {
    cowboyBoot(tools, s);
    // ---- arm: a thick leather sleeve, creased at the elbow, zipped at the cuff ----
    const S = s > 0 ? 'R' : 'L', arm = 'arm' + S, fore = 'fore' + S, dz = .037, A = (y, x, f, bk, z, w, sk) => ring(y, x, s * (z + dz), f, bk, w, sk, 14, .95);
    loft([
      A(1.54, 0, .036, .038, .186, .046, one(arm)), A(1.526, 0, .062, .064, .2, .063, one(arm)), A(1.49, 0, .079, .081, .212, .071, one(arm)), A(1.448, 0, .084, .085, .22, .073, one(arm)), A(1.405, .001, .083, .083, .228, .072, one(arm)), A(1.365, .003, .082, .08, .234, .071, one(arm)),
      A(1.32, .005, .08, .077, .241, .069, one(arm)), A(1.282, .004, .076, .073, .247, .067, one(arm)), A(1.262, .003, .079, .076, .25, .069, mix(arm, fore, .1)), A(1.238, .002, .071, .071, .254, .064, mix(arm, fore, .25)), A(1.21, .001, .076, .075, .259, .068, mix(arm, fore, .5)), A(1.182, .003, .07, .069, .262, .063, mix(arm, fore, .75)), A(1.155, .004, .075, .071, .265, .066, mix(arm, fore, .9)),
      A(1.11, .007, .071, .066, .27, .062, one(fore)), A(1.06, .011, .067, .061, .275, .058, one(fore)), A(1.01, .014, .063, .057, .279, .054, one(fore)), A(.978, .016, .06, .054, .281, .051, one(fore)), A(.975, .016, .046, .042, .281, .038, one(fore)),
    ], (p, i, k) => i === 17 ? DEEP : leather(p, i, k), [true, false]);
    for (let i = 0; i < 12; i++) { const y = .985 + i * .0095, c = at(-.017 - i * .0004, y, s * (.281 + dz + .0445 + i * .0002), one(fore)); blob(c.x, c.y, c.z, .004, .003, .004, c.s, i & 1 ? STEEL : STEEL2, 4, 2); }
    fist(tools, s, dz);
  }

  // ---- neck and head: broad, with full cheeks ----
  loft([ring(1.5, 0, 0, .07, .072, .076, chest, 12), ring(1.57, .004, 0, .072, .074, .076, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .068, .072, .072, hd, 12), ring(1.68, .014, 0, .055, .065, .062, hd, 12)], (p, i, k) => fleck(i, k) < 5 ? RUDDY : TAN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 16, .92);
  loft([
    H(1.594, .05, .036, .036, .042), H(1.605, .042, .062, .058, .063), H(1.632, .03, .078, .08, .077), H(1.66, .024, .084, .094, .083), H(1.69, .02, .086, .106, .085),
    H(1.718, .018, .085, .112, .083), H(1.744, .018, .081, .114, .081), H(1.762, .018, .087, .114, .08), H(1.785, .014, .087, .11, .077), H(1.808, .009, .078, .096, .068), H(1.827, .004, .055, .07, .05), H(1.836, 0, .025, .035, .025),
  ], (p, i, k, n) => { const m = front(k, n); return m >= 5 && p.y > 1.66 ? HAIR[3] : (m >= 1 && m <= 3 && p.y > 1.66 && p.y < 1.72 || fleck(i, k) < 3) ? RUDDY : SKIN; });
  bar([[-.004, .034, .013, .0105], [.012, .012, .03, .0145], [.027, -.002, .024, .021], [.036, -.007, .012, .013]], hd, (p, i, k) => i >= 2 ? RUDDY : SKIN, [.095, 1.712, 0]);
  for (const s of [1, -1]) loft([[.01, 1.768, .111, .0075], [.034, 1.779, .106, .009], [.063, 1.773, .087, .0055]].map(([z, y, x, h]) => ({ c: at(x, y, s * z, hd), pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => at(x + u * .009, y + v * h, s * z, hd)) })), () => HAIR[0]);

  // ---- hair: parted down the middle, crimped and frizzy, spreading as it falls to a wide base on his shoulders, like a pyramid ----
  const frizz = (i, j, k) => Math.sin(i * 1.75 + 1.9 * Math.sin(j * .83 + k)) * .6 + (hash(i * 3 + 1, j + k * 7) - .5) * .9;   // waves down the lock, no two alike
  const curl = (i, j, k) => i * 1.5 + 1.5 * Math.sin(j * .9 + k * 2) + .8 * Math.sin(j * .37);   // (where a curl has got to, down each lock)
  const lock = (i, j, k = 0) => clamp(.46 + .26 * Math.sin(j * 1.1 + .7 * Math.sin(i * .5 + j * .4) + k) + .2 * Math.sin(i * 1.75 + j * .7) + .3 * (hash(i, j * 3 + k) - .5), 0, 1);
  const red = (p) => p.h < .4 ? lerp3(HAIR[3], HAIR[0], p.h / .4) : lerp3(HAIR[0], HAIR[2], (p.h - .4) / .6);
  const run = (T, y) => { let i = 1; while (i < T.length - 1 && T[i][0] > y) i++; const A = T[i - 1], C = T[i], k = clamp((A[0] - y) / (A[0] - C[0]), 0, 1); return A.map((v, n) => v + (C[n] - v) * k); };
  {
    const J = 25, M = 7, L = 15, T = M + L, SHELL = [[1.785, .078, .134, .128, .098], [1.73, .08, .156, .166, .112], [1.67, .084, .176, .21, .13], [1.61, .094, .196, .25, .152], [1.565, .104, .21, .274, .172], [1.535, .108, .212, .276, .18]];   // [height, front, back, half width, how far out the edge beside his face is]
    const P = (i, j, s, d = 0) => {
      const g = j / J, y1 = 1.54 + .014 * Math.sin(j * 1.7) + .02 * (hash(j, 11 + s) - .5) + .012 * g, y = i <= M ? 1.785 : 1.785 + (y1 - 1.785) * (i - M) / L, [, f, bk, w, face] = run(SHELL, y), a0 = Math.asin(face / w), a = a0 + (Math.PI - a0) * g, co = Math.cos(a), si = Math.sin(a), out = V(co, 0, si * s);
      let p = V(co * (co > 0 ? f : bk), y, s * si * w), o = out;
      if (i < M) { const k = i / M * Math.PI / 2, xp = .088 - .172 * g, yp = 1.823 + .042 * Math.sin(Math.PI * Math.min(1, g * .88 + .04)); p = V(xp + (p.x - xp) * (1 - Math.cos(k)), p.y + (yp - p.y) * Math.cos(k) ** 1.1, p.z * Math.sin(k) + s * .001); o = V(out.x * Math.sin(k), Math.cos(k), out.z * Math.sin(k)); }
      const amp = j === J ? 0 : ease(i / 4) * (.006 + .011 * i / T);   // (the two halves meet behind, so that column stays put)
      p.addScaledVector(o, (j === J ? .004 * Math.sin(i * 1.75) * ease(i / 4) : (.95 * Math.sin(curl(i, j, s)) + .35 * Math.sin(j * 2.1 + i * .6) + (hash(i * 3 + 1, j + s * 7) - .5) * .35) * amp) - d);
      if (d && i < M) p.y -= 0;
      if (j < J && i > 2) { const q = .0085 * Math.cos(curl(i, j, s)) * ease((i - 2) / 5) * Math.min(1, (J - j) / 3); p.x -= si * q; p.z += s * co * q; }
      return Object.assign(p, { s: i <= M ? hd : mix('head', 'chest', .55 * ease((1.68 - p.y) / .13)), h: d ? .06 : i > 2 ? clamp(.5 + .3 * Math.sin(curl(i, j, s)) + .32 * (lock(i, j, s) - .5) + .1 * Math.sin(j * 2.1 + i * .6), 0, 1) : lock(i, j, s), n: V(co / (co > 0 ? f : bk), 0, s * si / w).normalize() });
    };
    for (const s of [1, -1]) {
      const G = Array.from({ length: T + 1 }, (_, i) => Array.from({ length: J + 1 }, (_, j) => P(i, j, s))), I = Array.from({ length: T + 1 }, (_, i) => Array.from({ length: J + 1 }, (_, j) => P(i, j, s, .022)));
      if (s > 0) { const O = Array.from({ length: J + 1 }, (_, j) => P(0, j, -1)), low = (p) => at(p.x, p.y - .003, p.z, hd); for (let j = 1; j <= J; j++) b.quad(low(G[0][j - 1]), low(G[0][j]), low(O[j]), low(O[j - 1]), j < 5 ? RUDDY : HAIR[3], V(0, 1, 0)); }   // (the parting: skin at the front, then the roots)
      for (let i = 1; i <= T; i++) for (let j = 1; j <= J; j++) { const m = G[i - 1][j - 1].clone().add(G[i][j]).multiplyScalar(.5); b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], red, i > M ? G[i][j].n : V(m.x, m.y - 1.735, m.z)); }
      for (let i = 2; i <= T; i += 2) for (let j = 5; j <= J; j += 5) { const m = I[i][j]; b.quad(I[i - 2][j - 5], I[i - 2][j], I[i][j], I[i][j - 5], red, i > M ? I[i][j - 2].n.clone().negate() : V(-m.x, 1.735 - m.y, -m.z)); }
      for (let i = 1; i <= T; i++) for (const o of [1, -1]) b.quad(G[i - 1][0], G[i][0], I[i][0], I[i - 1][0], red, V(o, -.3 * o, -.4 * s * o));   // the edge beside his face
      for (let j = 1; j <= J; j++) { b.quad(G[T][j - 1], G[T][j], I[T][j], I[T][j - 1], red, V(0, -1, 0)); const A = G[T][j - 1], C = G[T][j], q = A.clone().add(C).multiplyScalar(.5), o = V(q.x, 0, q.z); q.y -= .008 + .02 * hash(j, 5 + s); q.s = A.s; q.h = .5; b.tri(A, C, q, red, o); b.tri(A, C, q, red, o.clone().negate()); }
      // flyaway strands, crinkled, standing off all over
      for (let n = 0; n < 96; n++) {
        const i = 4 + Math.floor(hash(n, 21 + s) * (T - 5)), j = Math.floor(hash(n, 31 + s) * J), A = G[i][j], o = V(A.x, i <= M ? A.y - 1.72 : .02 * (hash(n, 4) - .3), A.z).normalize(), l = .02 + .026 * hash(n, 6), w = V(-o.z, 0, o.x).multiplyScalar(.0026), down = V(0, -.02 - .012 * hash(n, 8), 0);
        const q = [0, .45, 1].map((k, m) => Object.assign(A.clone().addScaledVector(o, l * k ** .7 - .003).addScaledVector(down, k).addScaledVector(w, m === 1 ? 2.2 : m ? -1.5 : 0), { s: A.s, h: .45 + .5 * hash(n, 9) }));
        const e = (p, z) => Object.assign(p.clone().addScaledVector(w, z), { s: p.s, h: p.h });
        for (const z of [1, -1]) { const u = V(o.z, 0, -o.x).cross(V(o.x, o.y, o.z)).multiplyScalar(z).add(V(0, z * .3, 0)); b.quad(e(q[0], -1), e(q[0], 1), e(q[1], .8), e(q[1], -.8), red, u); b.tri(e(q[1], -.8), e(q[1], .8), q[2], red, u); }
      }
    }
  }

  // ---- his mouth, and a big frizzy beard over his chest, a shock of white running down it from under his lip ----
  blob(.103, 1.6545, 0, .008, .005, .021, hd, lerp3(RUDDY, hue(0x7a2a24), .3), 8, 2);
  blob(.105, 1.641, 0, .008, .0085, .0085, hd, HAIR[0], 6, 3);   // the soul patch
  {
    const N = 40, L = 17, F = [[1.74, .104, .087], [1.68, .114, .094], [1.645, .118, .101], [1.61, .141, .113], [1.56, .172, .124], [1.51, .193, .124], [1.46, .205, .108], [1.41, .207, .078], [1.37, .2, .045]];   // [height, front, half width]
    const P = (i, j, d = 0) => {
      const u = j / N * 2 - 1, g = Math.abs(u), a = u * 1.42, t = i / L, y0 = 1.634 + .094 * ease((g - .3) / .62), y1 = 1.378 + .232 * g ** 1.7 + .02 * (hash(j, 17) - .5) + .01 * Math.sin(j * 1.9), y = y0 + (y1 - y0) * t, [, f, w] = run(F, y), co = Math.cos(a), si = Math.sin(a);
      const r = frizz(i, j, 4) * ease(i / 3) * (.003 + .007 * t) - d, x = .004 + pow(co, .9) * f + co * r, z = pow(si, .95) * w + si * r + .004 * Math.sin(i * 1.75 + j) * t;
      const white = clamp((.115 + .05 * t + .03 * Math.sin(i * .9) - Math.abs(u + .012 * Math.sin(i * .8))) / .045, 0, 1);
      return Object.assign(at(x, y, z, mix('head', 'chest', .5 * ease((1.6 - y) / .2))), { h: d ? .05 : lock(i, j, 4), w: d ? 0 : white });
    };
    const tone = (p) => p.w ? lerp3(red(p), lerp3(WHITE2, WHITE, clamp(p.h * 1.5, 0, 1)), p.w) : red(p);
    const G = Array.from({ length: L + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => P(i, j))), I = Array.from({ length: L + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => P(i, j, .028)));
    for (let i = 1; i <= L; i++) for (let j = 1; j <= N; j++) { const m = G[i - 1][j - 1].clone().add(G[i][j]).multiplyScalar(.5); b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], tone, V(m.x, -.03, m.z)); }
    for (let j = 1; j <= N; j++) {
      b.quad(G[0][j - 1], G[0][j], I[0][j], I[0][j - 1], tone, V(.2, 1, 0)); b.quad(G[L][j - 1], G[L][j], I[L][j], I[L][j - 1], tone, V(0, -1, 0));
      const A = G[L][j - 1], C = G[L][j], q = A.clone().add(C).multiplyScalar(.5), o = V(q.x, 0, q.z); q.y -= .006 + .02 * hash(j, 13); Object.assign(q, { s: A.s, h: .55, w: (A.w + C.w) / 2 }); b.tri(A, C, q, tone, o); b.tri(A, C, q, tone, o.clone().negate());
    }
    for (let i = 3; i <= L; i += 2) for (let j = 4; j <= N; j += 4) b.quad(I[i - 2][j - 4], I[i - 2][j], I[i][j], I[i][j - 4], red, V(-1, 0, -I[i][j - 2].z));
    for (const j of [0, N]) for (let i = 1; i <= L; i++) b.quad(G[i - 1][j], G[i][j], I[i][j], I[i - 1][j], red, V(-1, 0, Math.sign(j - 1) * .3));
    for (let n = 0; n < 46; n++) {
      const i = 4 + Math.floor(hash(n, 41) * (L - 4)), j = 2 + Math.floor(hash(n, 43) * (N - 4)), A = G[i][j], o = V(A.x, 0, A.z).normalize(), l = .012 + .016 * hash(n, 45), w = V(-o.z, 0, o.x).multiplyScalar(.0024), k = (z, y) => Object.assign(A.clone().addScaledVector(w, z).addScaledVector(o, y ? l : -.003).add(V(0, y ? -.022 : 0, 0)), { s: A.s, h: .6, w: A.w });
      for (const z of [1, -1]) b.tri(k(-1, 0), k(1, 0), k(0, 1), tone, V(o.x * .3, z, o.z * .3));
    }
  }
  // the moustache, running out into it
  for (const s of [1, -1]) loft([[.0005, 1.684, .113, .0125, .014], [.013, 1.6835, .1185, .0165, .017], [.03, 1.678, .116, .0185, .018], [.047, 1.667, .106, .018, .018], [.061, 1.65, .094, .0165, .017], [.071, 1.63, .082, .012, .013], [.076, 1.61, .074, .004, .006]].map(([z, y, x, h, d], i) => ({ c: at(x, y, s * z, hd), pts: Array.from({ length: 10 }, (_, k) => { const a = (k + .5) / 10 * TAU, q = .9 + .24 * hash(k + i * 5, s + 3); return at(x + Math.cos(a) * d * q, y + Math.sin(a) * h * q, s * z, hd); }) })), (p, i, k) => HAIR[(k * 3 + i) % 4 === 0 ? 2 : k % 2 ? 0 : 1]);

  // ---- mirrored aviators: gold wire round big teardrop lenses, the sky and the plains in them ----
  for (const s of [1, -1]) {
    const X = (z) => .131 - 4.0 * z * z, O = [[.009, .009], [.0155, .0195], [.034, .0245], [.056, .0235], [.0715, .015], [.0755, 0], [.07, -.018], [.0555, -.031], [.038, -.0325], [.0215, -.0225], [.0115, -.007]], c = [.042, -.002], Y = 1.744, n = O.length;
    const E = (k, d) => O.map(([z, y]) => { const u = c[0] + (z - c[0]) * k, v = c[1] + (y - c[1]) * k; return at(X(u) + d, Y + v, s * u, hd); }), ringed = [1, .8, .6, .4, .2].map((k) => E(k, .0015 * (1 - k))), mid = at(X(c[0]) + .0015, Y + c[1], s * c[0], hd), back = E(1, -.004);
    const mirror = (p) => { const v = (p.y - Y) / .028 + .22 * Math.sin((s * p.z - .04) * 42), g = clamp(1 - Math.abs((p.y - Y) * 1.1 + (p.z - s * .04) * .9 - .012) / .008, 0, 1); return lerp3(v > .05 ? lerp3(CLOUD, SKY, clamp((v - .05) * 1.6, 0, 1)) : lerp3(DUSK, GROUND, clamp(-v * 1.7, 0, 1)), CLOUD, .55 * g); };   // (sky above, the ground below, a dark line of hills between, and a streak of light)
    for (let r = 1; r < ringed.length; r++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.quad(ringed[r - 1][j], ringed[r - 1][k], ringed[r][k], ringed[r][j], mirror, V(1, 0, 0)); }
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; b.tri(mid, ringed[4][j], ringed[4][k], mirror, V(1, 0, 0)); b.tri(at(mid.x - .006, mid.y, mid.z, hd), back[j], back[k], DUSK, V(-1, 0, 0)); }
    rod([...O, O[0], O[1]].map(([z, y]) => [X(z), Y + y, s * z]), .0024, hd, () => FRAME, 5);
    rod([[X(.074), 1.756, s * .073], [.092, 1.758, s * .083], [.05, 1.756, s * .09], [.0, 1.75, s * .096]], .0024, hd, () => FRAME, 5);
  }
  rod([[X0(.014), 1.7625, -.014], [.1335, 1.7645, 0], [X0(.014), 1.7625, .014]], .0022, hd, () => FRAME, 5);
  rod([[X0(.01), 1.7515, -.0105], [.134, 1.7545, 0], [X0(.01), 1.7515, .0105]], .0022, hd, () => FRAME, 5);

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}
const X0 = (z) => .131 - 4.0 * z * z;
