// The Malevolent Miner: a coal miner who prowls the mouth of a mine and throws his pickaxe at the storm.
// This file has his shape and his animations (the skeleton is in people.js); what he does (pacing, spotting the storm, throwing) is
// moveGuard() in main.js, with its numbers in MINER (config.js).
// He is one mesh, 6 feet tall without the hat, facing +X, right hand on +Z, and costs a single draw call.
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, keyed, bend, tailor, trousers, legFrom, seatShare } from './people.js';

const COVER = [0x54575c, 0x4d5055, 0x46494e, 0x3b3e42].map(hue);
const [SEAM, THREAD, COAL, DUST, BELT, ZIP, ZIP2] = [0x33353a, 0x83878c, 0x1b1b1d, 0x2e2e30, 0x232325, 0x9a9fa3, 0xced3d5].map(hue);
const [ORANGE, ORANGE2, SHINE, SHINE2] = [0xff6a14, 0xee5a0c, 0xe6ebec, 0xbfc7ca].map(hue);
const [SKIN, RUDDY, SOOT] = [0xc08a68, 0xa96f50, 0x33292a].map(hue);
const [HAIR, HAIR2, EYE, INK] = [0x2a2422, 0x3b3330, 0xf6f0e0, 0x120e0d].map(hue);
const [HAT, HAT2, HATDUST, HATCOAL] = [0xecebe5, 0xdcdad3, 0x55545a, 0x1f1e20].map(hue);
const [GLOVE, GLOVE2, TAPED, TIP, TIP2, TAG, WHITE] = [0x26262a, 0x1c1c1f, 0x131315, 0xa3a8ab, 0x8c9195, 0xc8281e, 0xe4e4e0].map(hue);
const [RUBBER, RUBBER2, GLOSS, TREAD, TREAD2] = [0x1d1e21, 0x161719, 0x3d4147, 0x101113, 0x292b2e].map(hue);
const [FRAME, FRAME2, STRAP, GLINT, GLINT2] = [0x2b2d31, 0x43474d, 0x3a3c41, 0xcfe6ee, 0x9fc3d0].map(hue);
const [MASK, MASK2, MASK3, FILTER, FILTER2, SLOT] = [0x5b5e61, 0x4e5154, 0x6d7073, 0x44474a, 0x191a1c, 0x0d0d0e].map(hue);
const [LAMP, LAMP2, HOUSING, HOUSING2] = [0xfff8c8, 0xffe37a, 0x26282b, 0x4a4e53].map(hue);
const [WOOD, WOOD2, WOOD3, TAPE, STEEL, STEEL2, EDGE, RUST] = [0x9a6a3c, 0x87592f, 0x6d4524, 0x222022, 0x6f7579, 0x585d61, 0xc3c9cb, 0x6b4531].map(hue);

// dark grey cloth with coal ground into it: worst on the knees, belly, forearms, seat and hems
const clothAt = (tone, dark = 0) => (p) => {
  const z = Math.sign(p.z), d = .4 * patch(p, 1) + .3 * patch(V(p.x * 1.9, p.y * 1.7, p.z * 1.9), 5) + dark
    + .65 * near(p, .1, .55, z * .1, .12) + .35 * near(p, .13, 1.15, .05, .16) + .35 * near(p, -.13, .9, z * .09, .13) + .3 * near(p, .04, 1.12, z * .3, .12);
  return lerp3(lerp3(tone, DUST, clamp((d - .34) * 2.2, 0, .8)), COAL, clamp((d - .58) * 2.4, 0, .85));
};
const grubby = (tone, k = 1) => (p) => lerp3(tone, COAL, clamp((patch(p, 4) * .6 + patch(V(p.x * 2, p.y * 2, p.z * 2), 7) * .4 - .5) * 2.1 * k, 0, .62));
const skinAt = (tone) => (p) => lerp3(tone, SOOT, clamp(1.5 * near(p, .08, 1.7, .06, .05) + 1.3 * near(p, .09, 1.755, -.04, .05) + 1.2 * near(p, .05, 1.63, -.06, .06) + (patch(p, 6) - .5) * .7, 0, .72));
const SMUTS = [[.1, 1.85, .05, .06], [-.02, 1.87, -.05, .055], [-.09, 1.83, .05, .06], [.05, 1.79, -.095, .055], [.03, 1.8, .1, .05], [-.1, 1.78, -.05, .05], [.15, 1.77, -.07, .05], [.12, 1.77, .09, .045]];   // where the coal has caked on his hat
const hatAt = (tone) => (p) => { const q = p.clone().multiplyScalar(1.6), smut = Math.max(...SMUTS.map((o) => near(p, ...o))), d = .3 * patch(q, 9) + .2 * patch(q, 3) + 1.1 * smut + clamp((1.8 - p.y) * 5, 0, .25); return lerp3(lerp3(tone, HATDUST, clamp((d - .2) * 2, 0, .9)), HATCOAL, clamp((d - .6) * 2.4, 0, .92)); };

// his trunk, seat to neck, squared off across the shoulders: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .082, .082, .144, .88], [.835, .005, .118, .124, .186, .88], [.89, .004, .128, .144, .197, .86], [.95, .002, .126, .148, .193, .84], [1.01, 0, .12, .134, .18, .82], [1.07, 0, .118, .124, .172, .82],
  [1.14, .003, .124, .126, .176, .82], [1.22, .006, .138, .134, .194, .82], [1.3, .008, .156, .142, .214, .82], [1.37, .008, .164, .148, .226, .82], [1.43, .004, .15, .148, .227, .82],
  [1.485, 0, .12, .134, .214, .84], [1.527, 0, .094, .108, .182, .9], [1.556, .002, .072, .082, .1, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seatAt = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };

// a leg and an arm: [height, middle, front, back, middle to the side, half width]. The leg bags out over the boot top, then tucks in
const LEG = [
  [.955, 0, .114, .136, .104, .09], [.89, .004, .128, .148, .106, .102], [.81, .004, .125, .139, .107, .106], [.7, .006, .118, .124, .105, .104], [.6, .007, .111, .111, .102, .1], [.555, .012, .113, .103, .102, .099],
  [.515, .014, .113, .099, .102, .099], [.478, .009, .108, .102, .102, .098], [.44, .004, .105, .106, .103, .098], [.4, .002, .108, .114, .106, .101], [.372, .003, .121, .128, .109, .112], [.348, .004, .131, .137, .111, .121], [.326, .005, .131, .136, .112, .121],
  [.308, .005, .121, .126, .112, .112], [.298, .005, .1, .105, .112, .093], [.306, .005, .086, .09, .111, .079], [.262, .004, .07, .074, .11, .064],
];
const ARM = [
  [1.532, 0, .034, .036, .19, .042], [1.52, 0, .054, .056, .202, .057], [1.485, 0, .069, .071, .214, .064], [1.44, 0, .074, .075, .223, .066], [1.38, .003, .074, .072, .232, .064], [1.315, .006, .074, .069, .242, .063], [1.255, .003, .068, .067, .252, .061],
  [1.2, .001, .064, .066, .261, .06], [1.15, .005, .066, .064, .266, .06], [1.09, .008, .063, .06, .271, .057], [1.055, .0105, .06, .057, .274, .054], [1.036, .0125, .053, .05, .276, .047], [1.024, .0135, .044, .041, .277, .038], [.995, .015, .036, .034, .28, .03],
];
// a glove, cuff to knuckles: a knit cuff, flared a little where the sleeve goes in
const GLOVE_ = [
  [1.033, .0135, .05, .047, .277, .044], [1.029, .0135, .052, .049, .277, .046], [1.018, .014, .05, .047, .278, .044], [.998, .015, .045, .042, .28, .0385], [.975, .0165, .041, .039, .282, .0355], [.952, .0195, .0385, .0365, .2855, .031],
  [.93, .025, .043, .039, .291, .029], [.906, .032, .049, .044, .298, .0265], [.886, .036, .052, .047, .303, .0235], [.87, .038, .049, .046, .304, .019], [.861, .038, .041, .039, .303, .012],
];
const legAt = (S) => (y) => y > .7 ? mix('hips', 'thigh' + S, clamp((1.04 - y) / .22, .3, 1)) : mix('thigh' + S, 'shin' + S, clamp((.625 - y) / .2, 0, 1));
const armAt = (S) => (y) => y > 1.1 ? mix('arm' + S, 'fore' + S, clamp((1.275 - y) / .14, 0, 1)) : mix('fore' + S, 'hand' + S, clamp((.985 - y) / .06, 0, 1));

export function minerGeometry() {
  const b = new Skinned();
  let pants = null;
  const { ring, loft, blob, bar, rod } = sculptor(b), { on, panel } = tailor(b, TRUNK, seatAt, SEAM, () => pants);
  const cloth = (p, i, k, dark = 0) => clothAt(COVER[clamp((fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0) + (dark > .1 ? 1 : 0), 0, 3)], dark * .4);
  // a point on a limb given as rows like LEG: at height y, angle a round from the front (toward his outside), `off` out from it
  const limb = (rows, y, a, off, s, skin) => {
    let i = 1; while (i < rows.length - 1 && rows[i][0] > y) i++;
    const A = rows[i - 1], C = rows[i], k = clamp((A[0] - y) / (A[0] - C[0]), 0, 1), [, cx, f, bk, z, w] = A.map((v, j) => v + (C[j] - v) * k), co = Math.cos(a), si = Math.sin(a);
    const p = V(cx + co * ((co > 0 ? f : bk) + off), y, s * (z + si * (w + off))); p.s = skin(y); return p;
  };
  // a safety stripe right round something: orange, with a reflective strip along the middle, standing a few millimetres proud. at(y, k, off) is a point on it
  const hoop = (y0, y1, n, at, mid) => {
    const w = y1 - y0, ys = [[0, 0], [.02, .006], [.3, .0065], [.31, .0085], [.5, .0085], [.69, .0085], [.7, .0065], [.98, .006], [1, 0]];
    const R = ys.map(([u, off]) => Array.from({ length: n }, (_, k) => at(y0 + w * u, k, off)));
    for (let i = 1; i < R.length; i++) for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, m = R[i - 1][k].clone().add(R[i][j]).multiplyScalar(.5), shine = i > 3 && i < 7;
      b.quad(R[i - 1][k], R[i - 1][j], R[i][j], R[i][k], grubby(shine ? (i === 4 ? SHINE2 : SHINE) : k % 3 ? ORANGE : ORANGE2, shine ? .7 : .55), V(m.x - mid[0], i === 1 ? -.03 : i === R.length - 1 ? .03 : 0, m.z - mid[1]));
    }
  };
  // stitching on the trunk from [y, z] to [y, z]
  const stitch = (pts, side, off, tone = THREAD) => {
    const E = pts.map(([y, z], i) => {
      const [y0, z0] = pts[Math.max(0, i - 1)], [y1, z1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0) / .0022;
      return [1, -1].map((d) => on(y - d * (z1 - z0) / l, z + d * (y1 - y0) / l, side, off + .003));
    });
    for (let i = 1; i < E.length; i++) b.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], tone, V(side, 0, 0));
  };
  const patchwork = (tone) => (p) => lerp3(tone, clothAt(tone)(p), .5);

  // ---- body ----
  const row = (y) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++; const A = TRUNK[i - 1], C = TRUNK[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
  loft([row(1.02), ...TRUNK.slice(5)].map(([y, cx, f, bk, w, sq]) => { const R = ring(y, cx, 0, f, bk, w, boneAt(y), 20, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; }),
    (p, i, k, n) => cloth(p, i + 4, front(k, n) * 3 + (k > 9 ? 1 : 0), p.y < 1.2 && p.x > .05 ? .12 : 0), [false, true]);
  // the seat and legs of his coveralls, in one piece: roomy, bunching into folds over the top of the boot
  const rough = (y, a, seed) => y > .3 && y < .41 ? 1 + .055 * Math.sin(5 * a + y * 70 + seed) + .03 * Math.sin(3 * a - y * 110) : y < .7 && y > .41 ? 1 + .012 * Math.sin(4 * a + y * 40 + seed) : 1;
  pants = trousers(b, { hips: [1.03, 1.005, .98, .955, .93, .9], hip: row, seat: seatAt, under: .065, legSq: .94, hipPaint: (p) => cloth(p, 1, 1), legPaint: (p, i, k, n, s) => i >= 17 ? COAL : i < 8 ? cloth(p, 1, 1) : cloth(p, i + (s > 0 ? 3 : 8), k, i > 12 && (i + k) % 3 === 0 ? .2 : 0),
    leg: (s) => { const S = s > 0 ? 'R' : 'L', ls = legAt(S); return legFrom(LEG.map(([y, cx, f, bk, z, w]) => [y, cx, f, bk, w, y < .34 ? one('shin' + S) : ls(y), z]), .775, one('thigh' + S)); },
    shape: (p, [y, cx, , , , , z], a, s) => { const seed = s > 0 ? 3 : 8, r = rough(y, a, seed); p.x = cx + (p.x - cx) * r; p.z = s * z + (p.z - s * z) * r; if (y > .3 && y < .4) p.y += .009 * Math.sin(4 * a + seed + y * 50); } });
  // the stripe round his chest and back
  {
    const at = (y, k, off) => {
      let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++;
      const A = TRUNK[i - 1], C = TRUNK[i], h = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, cx, f, bk, w, sq] = A.map((v, j) => v + (C[j] - v) * h), a = (k + .5) / 20 * TAU, co = Math.cos(a), si = Math.sin(a), g = (v) => Math.sign(v) * Math.abs(v) ** sq;
      const p = V(cx + g(co) * ((co > 0 ? f : bk) + off), y, g(si) * (w + off)); p.s = one('chest'); return p;
    };
    hoop(1.232, 1.326, 20, at, [0, 0]);
  }
  // the zip under its flap, straight up through the stripe, its pull at the collar
  for (const [y0, y1, n, o] of [[.9, 1.004, 4, .009], [1.066, 1.5, 17, .0135]]) {   // (o: how far out it stands, over the stripe on the upper part)
    const ys = Array.from({ length: n + 1 }, (_, i) => y0 + (y1 - y0) * i / n), teeth = n * 5;
    panel(ys.map((y) => [y, -.026, .026]), 1, o, patchwork(COVER[3]), 2);
    for (const s of [1, -1]) stitch(ys.map((y) => [y, s * .0215]), 1, o + .0005);
    const E = Array.from({ length: teeth + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / teeth; return [-.009, 0, .009].map((z) => on(y, z, 1, o + (z ? .0035 : .0068))); });
    for (let i = 1; i <= teeth; i++) for (const j of [0, 1]) b.quad(E[i - 1][j], E[i - 1][j + 1], E[i][j + 1], E[i][j], (i + j) % 2 ? ZIP : COAL, V(1, 0, j ? .4 : -.4));
  }
  { const q = on(1.462, 0, 1, .0255); bar([[-.008, 0, .011, .011], [.002, 0, .011, .011], [.005, 0, .008, .007]], one('chest'), () => ZIP2, [q.x, q.y, 0]); bar([[-.0025, 0, .02, .007], [.0025, 0, .02, .007]], one('chest'), (p, i, k) => k % 2 ? ZIP : ZIP2, [q.x + .008, q.y - .03, 0]); }
  // a buttoned breast pocket on each side, and the back pockets
  for (const s of [1, -1]) {
    const z = s * .112;
    panel([[1.342, z - .046, z + .046], [1.372, z - .05, z + .05], [1.396, z - .05, z + .05]], 1, .014, patchwork(COVER[2]));
    panel([[1.374, z - .008, z + .008], [1.386, z - .054, z + .054], [1.422, z - .055, z + .055]], 1, .025, patchwork(COVER[0]));
    stitch([[1.417, z - .049], [1.39, z - .048], [1.38, z], [1.39, z + .048], [1.417, z + .049]], 1, .0255);
    const c = on(1.394, z, 1, .028); blob(c.x, c.y, c.z, .005, .008, .008, c.s, ZIP2, 8, 2);
  }
  for (const s of [1, -1]) {
    const z = s * .092;
    panel([[.888, z - .014, z + .014], [.902, z - .046, z + .046], [.920, z - .049, z + .049], [.938, z - .052, z + .052], [.960, z - .053, z + .053], [.982, z - .053, z + .053]], -1, .014, patchwork(COVER[3]));
    stitch([[.977, z - .046], [.938, z - .045], [.908, z - .039], [.899, z], [.908, z + .039], [.938, z + .045], [.977, z + .046]], -1, .017);
    stitch([[1.4, s * .13], [1.33, s * .127]], -1, .003);
  }
  stitch(Array.from({ length: 9 }, (_, i) => [1.41, -.17 + i * .0425]), -1, .003);
  // ---- collar: turned down close round his neck, its two points meeting over the zip ----
  {
    const sk = one('chest'), N = 21, at = (x, y, z) => { const p = V(x, y, z); p.s = sk; return p; };
    const prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.98, e = ease((Math.abs(u) - .5) / .5), tip = clamp((Math.abs(u) - .8) / .2, 0, 1), co = Math.cos(a), si = Math.sin(a), q = (rf, rw, y, z = 0) => at(.002 + co * rf, y, si * rw + Math.sign(si) * z);
      return [q(.079, .078, 1.556 - .02 * e), q(.082 + .008 * e, .083, 1.604 - .034 * e), q(.092 + .012 * e, .095, 1.601 - .036 * e), q(.12 + .024 * e, .134, 1.55 - .042 * e - .03 * tip * (1 - tip * .6), .022 * tip), q(.11 + .024 * e, .124, 1.545 - .04 * e - .028 * tip * (1 - tip * .6), .02 * tip)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], m = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(m.x, 0, m.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k > 2 ? COVER[3] : clothAt(COVER[k === 0 ? 3 : fleck(j, k) < 5 ? 1 : 0]), k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
      if (k === 2) { const [p, q, r, t] = [[A, .82], [C, .82], [C, .88], [A, .88]].map(([R, v]) => { const x = R[2].clone().lerp(R[3], v), o = V(x.x, .03, x.z).normalize().multiplyScalar(.0032); x.add(o); x.s = sk; return x; }); b.quad(p, q, r, t, THREAD, V(p.x, .3, p.z)); }
    }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], COVER[2], out); b.tri(A[0], A[3], A[4], COVER[2], out); }
  }
  // ---- belt: heavy web, steel buckle, a lamp battery on the right hip and a pouch on the left ----
  const waist = mix('hips', 'chest', .3), H20 = (y, f, bk, w) => ring(y, 0, 0, f, bk, w, waist, 20, .82);
  loft([H20(1.01, .127, .142, .186), H20(1.014, .134, .149, .193), H20(1.056, .131, .141, .186), H20(1.06, .124, .134, .179)], () => BELT, [false, false]);
  bar([[-.004, 0, .025, .031], [.004, 0, .025, .031], [.007, 0, .02, .026]], waist, (p, i, k) => k % 2 ? ZIP : ZIP2, [.136, 1.035, 0]);
  bar([[.004, 0, .013, .018], [.0105, 0, .013, .018]], waist, () => BELT, [.136, 1.035, 0]);
  bar([[-.05, 0, .052, .02], [-.042, 0, .06, .026], [.036, 0, .06, .026], [.044, 0, .052, .02]], waist, (p, i, k) => p.y > 1.03 ? HOUSING2 : HOUSING, [-.03, 1.0, .212]);
  for (const x of [-.045, -.015]) blob(x, 1.063, .214, .007, .008, .007, waist, x < -.03 ? TAG : ZIP2, 8, 3);
  bar([[-.045, 0, .045, .02], [-.036, 0, .056, .028], [.044, 0, .056, .028], [.053, 0, .045, .02]], one('hips'), (p) => p.y > .985 ? BELT : SEAM, [.005, .968, -.214]);

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', shin = 'shin' + S, foot = 'foot' + S, hand = 'hand' + S, fore = 'fore' + S, ls = legAt(S), as = armAt(S), seed = s > 0 ? 3 : 8;
    // the stripe just below the knee
    hoop(.418, .488, pants.turns.length, (y, k, off) => { const a = pants.turns[k], f = (v) => Math.sign(v) * Math.abs(v) ** .94; let i = 1; while (i < LEG.length - 1 && LEG[i][0] > y) i++; const A = LEG[i - 1], C = LEG[i], h = clamp((A[0] - y) / (A[0] - C[0]), 0, 1), [, cx, fr, bk, z, w] = A.map((v, j) => v + (C[j] - v) * h), co = f(Math.cos(a)), si = f(Math.sin(a)), g = off + (off ? .0015 : 0); const p = V(cx + co * ((co > 0 ? fr : bk) + g), y, s * z + si * (w + g)); p.s = ls(y); return p; }, [.004, s * .103]);

    // ---- big rubber boot: a wide shaft with a rolled top, creased at the ankle, a rand, and a deep-lugged sole ----
    const fz = s * .11, fs = one(foot), B = (y, x, f, bk, w, sk) => ring(y, x, fz, f, bk, w, sk, 16, .95);
    const rubber = (p, i, k) => { const m = k % 16; return m === 2 || m === 13 ? GLOSS : fleck(i, k) < 4 ? RUBBER2 : RUBBER; };
    loft([
      B(.262, .004, .076, .08, .07, one(shin)), B(.309, .005, .095, .099, .088, one(shin)), B(.316, .005, .101, .105, .094, one(shin)), B(.31, .005, .106, .11, .099, one(shin)), B(.293, .005, .106, .11, .099, one(shin)), B(.289, .005, .1, .104, .093, one(shin)),
      B(.24, .003, .093, .1, .086, one(shin)), B(.19, .002, .085, .092, .078, mix(shin, foot, .2)), B(.165, .004, .088, .089, .077, mix(shin, foot, .45)), B(.15, .003, .083, .086, .073, mix(shin, foot, .65)), B(.13, .008, .092, .087, .073, mix(shin, foot, .85)), B(.09, .01, .1, .09, .072, fs), B(.044, .008, .106, .096, .073, fs),
    ], (p, i, k) => i < 2 ? COAL : i < 6 ? (i === 3 ? GLOSS : RUBBER2) : rubber(p, i, k), [false, false]);
    bar([[.02, .088, .056, .06], [.07, .087, .055, .066], [.12, .08, .05, .071], [.165, .074, .045, .071], [.205, .068, .039, .063], [.232, .06, .03, .049], [.247, .053, .018, .03]], fs, (p, i, k) => i > 3 && (k === 1 || k === 7) ? GLOSS : fleck(i, k) < 4 ? RUBBER2 : RUBBER, [0, 0, fz]);
    bar([[.176, .0755, .047, .0725], [.182, .0745, .0465, .072]], fs, () => TREAD2, [0, 0, fz]);   // the edge of the toe cap
    // the rand and the sole, then lugs standing out of it all round and underneath
    const plan = [[-.096, .044], [-.08, .066], [-.03, .073], [.03, .07], [.08, .073], [.13, .0775], [.18, .077], [.216, .067], [.24, .047], [.252, .026]];
    bar(plan.map(([x, w]) => [x, .049, .008, w + .001]), fs, () => TREAD2, [0, 0, fz]);
    bar(plan.map(([x, w]) => [x * .995, .03, .013, w - .003]), fs, () => TREAD, [0, 0, fz]);
    const wide = (x) => { let i = 1; while (i < plan.length - 1 && plan[i][0] < x) i++; const [x0, w0] = plan[i - 1], [x1, w1] = plan[i]; return w0 + (w1 - w0) * clamp((x - x0) / (x1 - x0), 0, 1); };
    const lug = (x0, x1, z0, z1, h, skew) => {   // a block from x0 to x1, z0 (outer) to z1 (inner), its inner end swept forward
      const P = [[x0, z0], [x1, z0], [x1 + skew, z1], [x0 + skew, z1]], q = (x, y, z) => { const p = V(x, y, fz + z); p.s = fs; return p; }, mid = V((x0 + x1 + skew) / 2, 0, fz + (z0 + z1) / 2);
      for (let k = 0; k < 4; k++) { const [a, c] = [P[k], P[(k + 1) % 4]], m = V((a[0] + c[0]) / 2, 0, fz + (a[1] + c[1]) / 2); b.quad(q(a[0], 0, a[1]), q(c[0], 0, c[1]), q(c[0], h, c[1]), q(a[0], h, a[1]), k === 0 ? TREAD2 : TREAD, m.sub(mid)); }
      b.quad(...P.map(([x, z]) => q(x, 0, z)), TREAD, V(0, -1, 0)); b.quad(...P.map(([x, z]) => q(x, h, z)), TREAD2, V(0, 1, 0));
    };
    for (const x of [-.084, -.052, -.02, .062, .095, .128, .161, .194]) for (const d of [1, -1]) { const w = Math.min(wide(x), wide(x + .021)); lug(x, x + .021, d * (w + .0055), d * .012, .034, .014); }
    lug(.224, .2555, .022, -.022, .034, 0); lug(-.104, -.088, .03, -.03, .034, 0);

    // ---- arm: a full sleeve, gathered in where it goes into the glove ----
    loft(ARM.map(([y, cx, f, bk, z, w]) => {
      const R = ring(y, cx, s * z, f, bk, w, as(y), 14, .96);
      if (y < 1.4 && y > 1.03) R.pts.forEach((p, k) => { const r = 1 + .02 * Math.sin(k * 1.35 + y * 60 + seed); p.x = cx + (p.x - cx) * r; p.z = s * z + (p.z - s * z) * r; });
      return R;
    }), (p, i, k) => cloth(p, i + seed, k, p.y < 1.25 ? .13 : 0), [true, false]);
    // the stripe down the outside of it
    {
      const ys = [1.49, 1.44, 1.38, 1.315, 1.285, 1.255, 1.2275, 1.2, 1.15, 1.12, 1.09, 1.06], as_ = [-.46, -.44, -.16, -.15, .15, .16, .44, .46], offs = [0, .007, .0075, .0095, .0095, .0075, .007, 0];
      const G = ys.map((y) => as_.map((d, j) => limb(ARM, y, Math.PI / 2 + d, offs[j] + (offs[j] ? .0005 : -.002), s, as)));
      for (let i = 1; i < G.length; i++) for (let j = 1; j < 8; j++) { const shine = j > 2 && j < 6; b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], grubby(shine ? (j === 4 ? SHINE : SHINE2) : i % 3 ? ORANGE : ORANGE2, shine ? .7 : .55), V(j === 1 ? .5 : j === 7 ? -.5 : 0, 0, s)); }
      const e = as_.map((d) => limb(ARM, 1.4915, Math.PI / 2 + d, -.004, s, as)); for (let j = 1; j < 8; j++) b.quad(e[j - 1], e[j], G[0][j], G[0][j - 1], ORANGE2, V(0, 1, s * .3));
    }
    // ---- work glove: black knit cuff with a strap round it, bright orange back with a reflective band, silver fingertips, black palm and thumb ----
    const back = (p) => (p.z * s - (.2865 + (.95 - p.y) * .19)) > .007;   // on the back of his hand
    loft([ring(1.004, .015, s * .279, .04, .037, .034, one(fore), 18, .96), ...GLOVE_.map(([y, cx, f, bk, z, w]) => ring(y, cx, s * z, f, bk, w, as(y), 18, .92))], (p, i, k) => i === 1 ? COAL : i < 6 ? (k % 2 ? GLOVE2 : GLOVE) : back(p) ? grubby((i + k) % 3 ? ORANGE : ORANGE2, .6) : fleck(i, k) < 4 ? GLOVE2 : GLOVE, [false, true]);
    const around = (ys, a0, a1, n, tone) => {   // a strip lying on the glove, from one angle to another: rows of [height, stand-off]
      const E = ys.map(([y, o]) => Array.from({ length: n + 1 }, (_, k) => limb(GLOVE_, y, a0 + (a1 - a0) * k / n, o, s, as)));
      for (let i = 1; i < E.length; i++) for (let k = 0; k < n; k++) { const m = E[i][k].clone().add(E[i - 1][k + 1]).multiplyScalar(.5), up = ys[i][0] === ys[i - 1][0] ? 0 : (ys[i][1] - ys[i - 1][1]) / (ys[i - 1][0] - ys[i][0]); b.quad(E[i - 1][k], E[i - 1][k + 1], E[i][k + 1], E[i][k], typeof tone === 'function' ? tone(i, k) : tone, V(m.x - .02, up * .04, m.z - s * .285)); }
    };
    around([[.989, .0005], [.987, .005], [.96, .005], [.958, .0005]], 0, TAU, 18, TAPED);   // the strap
    around([[.9855, .0052], [.985, .0078], [.962, .0078], [.9615, .0052]], Math.PI * .2, Math.PI * .86, 10, GLOVE);   // its tab, with a red tag and white print
    around([[.981, .0088], [.966, .0088]], Math.PI * .66, Math.PI * .8, 2, TAG);
    for (const [y, a] of [[.979, .6], [.973, .6], [.967, .48]]) around([[y, .0088], [y - .003, .0088]], Math.PI * .28, Math.PI * a, 5, WHITE);
    around([[.9315, .0005], [.931, .0034], [.9075, .0034], [.907, .0005]], Math.PI * .04, Math.PI * .96, 12, TAPED);   // the band across the back of the hand: silver between black tapes
    around([[.9265, .0034], [.9263, .0046], [.9192, .0046], [.9122, .0046], [.912, .0034]], Math.PI * .05, Math.PI * .95, 12, (i, k) => grubby(i === 3 ? SHINE2 : SHINE, .5));
    const digit = (j) => (p, i, k) => { const out = s > 0 ? k < 3 : k > 3 && k < 7; return !out ? (fleck(i, k) < 4 ? GLOVE2 : GLOVE) : i > 3 ? (i === 4 ? TIP : TIP2) : grubby((i + j) % 3 ? ORANGE : ORANGE2, .5); };
    for (let j = 0; j < 4; j++) {
      const x = GRIP[0] + (1.5 - j) * .0245, L = [.96, 1.04, 1, .86][j], r = [.0122, .0128, .0124, .011][j], at = [[.892, .305], [.876, .316], [.861, .3175], [.847, .309], [.8395, .293], [.841, .276], [.851, .2625], [.866, .2565], [.879, .2585]].map(([y, z], i) => [x + (j - 1.5) * .001 * i, .872 + (y - .872) * L, s * (.29 + (z - .29) * (i > 3 ? L : 1))]);
      rod(at, [.92, 1.1, 1.04, 1.02, 1.08, 1, 1, .92, .6].map((k) => k * r), one(hand), digit(j), 8);
    }
    blob(.053, .913, s * .28, .029, .019, .0165, one(hand), GLOVE, 10, 4);
    rod([[.044, .924, .284], [.066, .919, .276], [.082, .91, .2655], [.087, .898, .2565], [.081, .888, .2495], [.071, .8815, .2465], [.064, .879, .2455]].map(([x, y, z]) => [x, y, s * z]), [.015, .0155, .0142, .0144, .014, .012, .006], one(hand), (p, i, k) => fleck(i, k) < 4 ? GLOVE2 : GLOVE, 9);
    {   // white stitching round the pad at the root of his thumb
      const N = 14, d = V(.62, .3, -.72 * s).normalize(), u = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), w = d.clone().cross(u);
      rod(Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU, q = d.clone().addScaledVector(u, Math.cos(a) * .55).addScaledVector(w, Math.sin(a) * .75).normalize(); return [.053 + q.x * .0296, .913 + q.y * .0196, s * .28 + q.z * .0171]; }), .0011, one(hand), () => WHITE, 3);
    }
  }

  // ---- neck and head ----
  const hd = one('head');
  loft([ring(1.5, 0, 0, .062, .064, .066, one('chest'), 14), ring(1.57, .004, 0, .064, .066, .066, mix('chest', 'head', .4), 14), ring(1.63, .012, 0, .061, .065, .063, hd, 14), ring(1.68, .014, 0, .05, .06, .056, hd, 14)], (p, i, k) => skinAt(fleck(i, k) < 5 ? RUDDY : SKIN), [false, false]);
  const HEAD = [[1.598, .05, .032, .036, .032], [1.608, .042, .06, .058, .052], [1.632, .03, .077, .08, .066], [1.66, .024, .082, .093, .072], [1.69, .02, .084, .104, .075], [1.718, .018, .084, .11, .078], [1.744, .018, .08, .112, .078], [1.762, .018, .088, .112, .078], [1.79, .014, .088, .108, .076], [1.815, .008, .07, .09, .064]];
  loft(HEAD.map(([y, cx, f, bk, w]) => ring(y, cx, 0, f, bk, w, hd, 18, .94)), (p, i, k, n) => {
    const m = front(k, n);
    if (m >= 6 && p.y > 1.655 || m === 5 && p.y > 1.67) return fleck(i, k) < 5 ? HAIR2 : HAIR;
    if (p.y < 1.672 && m < 6) return skinAt(lerp3(fleck(i, k) < 5 ? SKIN : RUDDY, HAIR, .35));   // stubble
    return skinAt(m === 3 && p.y < 1.72 ? RUDDY : SKIN);
  });
  // a band round his head: rows of [angle round from the front, height], `w` tall, `off` out from the skin
  const headBand = (pts, w, off, tone) => {
    const at = (a, y, o) => { let i = 1; while (i < HEAD.length - 1 && HEAD[i][0] < y) i++; const A = HEAD[i - 1], C = HEAD[i], h = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, cx, f, bk, r] = A.map((v, j) => v + (C[j] - v) * h), co = Math.cos(a), p = V(cx + co * ((co > 0 ? f : bk) + o), y, Math.sin(a) * (r + o)); p.s = hd; return p; };
    const E = pts.map(([a, y, o = 0]) => [[-w / 2, off + o - .005], [-w / 2, off + o], [w / 2, off + o], [w / 2, off + o - .005]].map(([d, q]) => at(a, y + d, q)));
    for (let i = 1; i < E.length; i++) for (let k = 0; k < 3; k++) { const m = E[i - 1][k].clone().add(E[i][k + 1]); b.quad(E[i - 1][k], E[i][k], E[i][k + 1], E[i - 1][k + 1], typeof tone === 'function' ? tone(i, k) : tone, k === 1 ? V(m.x - .036, 0, m.z) : V(0, k ? 1 : -1, 0)); }
  };
  const round = (from, y) => Array.from({ length: 19 }, (_, i) => { const a = from + (TAU - 2 * from) * i / 18, u = 1 - Math.abs(i / 9 - 1); return [a, ...[y(u)].flat()]; });
  // nose, ears, and hard little eyes under a scowl
  bar([[-.004, .034, .012, .009], [.012, .012, .03, .012], [.026, -.002, .021, .017], [.032, -.006, .01, .01]], hd, (p) => skinAt(p.y > 1.72 ? SKIN : RUDDY)(p), [.093, 1.712, 0]);
  for (const s of [1, -1]) {
    blob(-.002, 1.708, s * .083, .02, .03, .011, hd, (p) => skinAt(p.x > 0 ? RUDDY : SKIN)(p), 9, 4);
    blob(.0985, 1.7305, s * .034, .0135, .0102, .0195, hd, EYE, 9, 4);
    blob(.1105, 1.7295, s * .0295, .0045, .0068, .0068, hd, (p, i) => i > 3 ? INK : HAIR, 8, 3);
    loft([[.008, 1.7325, .121, .01], [.022, 1.7395, .1205, .0105], [.037, 1.7465, .115, .0095], [.055, 1.7525, .101, .0058]].map(([z, y, x, h]) => { const c = V(x, y, s * z); c.s = hd; return { c, pts: [[1, .9], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => { const p = V(x + u * .0075, y + v * h * .62, s * z); p.s = hd; return p; }) }; }), (p, i, k) => k === 1 ? HAIR2 : HAIR);
    b.tri(...[[.107, 1.721, .018], [.103, 1.7165, .036], [.094, 1.7205, .051]].map(([x, y, z]) => { const p = V(x, y, s * z); p.s = hd; return p; }), SOOT, V(1, -.2, 0));   // the dark under each eye
  }
  // ---- goggles: one wide frame moulded to his face, clear lens with the light on it, a wide strap ----
  {
    const N = 32, out = (g, x, bend_ = 1) => Array.from({ length: N }, (_, k) => {
      const a = k / N * TAU, co = Math.cos(a), si = Math.sin(a), f = (v, e) => Math.sign(v) * Math.abs(v) ** e, z = f(co, .55) * (.0705 - g), notch = si < 0 ? .015 * Math.max(0, 1 - Math.abs(z) / .021) : 0;
      const p = V(x - 7.2 * z * z * bend_, 1.7315 + f(si, .6) * (.0265 - g) + notch, z); p.s = hd; return p;
    });
    const rims = [out(-.001, .103, 1.05), out(-.002, .117), out(-.0005, .1355), out(.003, .1385), out(.0075, .1375), out(.0085, .124), out(.0085, .112)];
    for (let i = 1; i < rims.length; i++) for (let k = 0; k < N; k++) {
      const j = (k + 1) % N, m = rims[i][k].clone().add(rims[i - 1][j]).multiplyScalar(.5), side = V(0, m.y - 1.7315, m.z * .4);
      b.quad(rims[i - 1][k], rims[i - 1][j], rims[i][j], rims[i][k], i === 2 && k % 4 === 1 ? INK : i === 3 || i === 4 ? FRAME2 : FRAME, i < 3 ? side : i < 5 ? V(1, 0, 0) : side.negate());
    }
    // glare: slashes of light lying across the lens
    const g = (z, y) => { const p = V(.1335 - 7.2 * z * z, y, z); p.s = hd; return p; };
    for (const [z, w, c] of [[.052, .0065, GLINT], [.0415, .0028, GLINT2], [-.026, .0062, GLINT], [-.0365, .0028, GLINT2]]) b.quad(g(z, 1.7485), g(z - w, 1.7485), g(z - w - .0085, 1.7145), g(z - .0085, 1.7145), c, V(1, 0, 0));
    headBand(round(.78, (u) => [1.734 + .006 * Math.min(1, u * 3), .004]), .02, .007, (i, k) => k === 1 && (i === 3 || i === 16) ? ZIP : k === 1 && i % 2 ? STRAP : FRAME);
  }
  // ---- respirator: a dark rubber half mask rising to a peak over the nose, a round vent in front, a filter canister on each cheek and two straps ----
  {
    const N = 28, cup = (sc, x, dome, grow = 0) => Array.from({ length: N }, (_, k) => {
      const a = k / N * TAU, co = Math.cos(a), si = Math.sin(a), z = co * (.054 * sc + grow) * (si > 0 ? 1 - .5 * si ** 1.5 : 1 - .14 * si * si), y = 1.647 + si * ((si > 0 ? .055 : .047) * sc + grow), p = V(x - dome * z * z + (si > 0 ? .014 * si * sc : .012 * si * sc), y, z); p.s = hd; return p;
    });
    const R = [cup(1.03, .09, 11, .001), cup(1.03, .099, 11, .004), cup(1, .106, 11, .0005), cup(.96, .11, 10.5), cup(.86, .1285, 9), cup(.68, .1425, 7), cup(.44, .1495, 5)], c = V(.151, 1.647, 0); c.s = hd;
    const rubber = (tone) => (p) => lerp3(tone, COAL, clamp((patch(V(p.x * 1.6, p.y * 1.6, p.z * 1.6), 3) - .55) * 1.1, 0, .45));
    for (let i = 1; i < R.length; i++) for (let k = 0; k < N; k++) { const j = (k + 1) % N, m = R[i][k].clone().sub(V(.05, 1.647, 0)); b.quad(R[i - 1][k], R[i - 1][j], R[i][j], R[i][k], rubber(i < 3 ? MASK3 : i === 3 ? MASK2 : fleck(i, k) < 4 ? MASK2 : MASK), m); }
    for (let k = 0; k < N; k++) b.tri(c, R[6][k], R[6][(k + 1) % N], rubber(MASK2), V(1, 0, 0));
    // a round fitting facing along `d`: rows of [how far along, radius], and slots swirling out from its middle
    const fitting = (at, d, rows, n, paint, slots) => {
      const o = V(...at), dir = V(...d).normalize(), u = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize(), w = dir.clone().cross(u), on_ = (l, r, a) => { const p = o.clone().addScaledVector(dir, l).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); p.s = hd; return p; };
      loft(rows.map(([l, r]) => { const c = o.clone().addScaledVector(dir, l); c.s = hd; return { c, pts: Array.from({ length: n }, (_, k) => on_(l, r, (k + .5) / n * TAU)) }; }), paint, [false, false]);
      const [le, re] = rows.at(-1), mid = on_(le, 0, 0); for (let k = 0; k < n; k++) b.tri(mid, on_(le, re, (k + .5) / n * TAU), on_(le, re, (k + 1.5) / n * TAU), k % 3 ? MASK2 : MASK, dir);   // (its face, a little sunk in the rim)
      const [count, r0, r1, twist, l, wide] = slots;
      for (let j = 0; j < count; j++) for (let i = 0; i < 4; i++) {
        const e = (i) => { const f = i / 4, r = r0 + (r1 - r0) * f, a = j / count * TAU + twist * f, h = wide * Math.sin(Math.PI * (.12 + .8 * f)) / r; return [on_(l, r, a - h), on_(l, r, a + h)]; }, A = e(i), C = e(i + 1);
        b.quad(A[0], A[1], C[1], C[0], SLOT, dir);
      }
    };
    // the vent in the middle, in a raised collar
    fitting([.138, 1.645, 0], [1, -.1, 0], [[0, .0225], [.0145, .0215], [.018, .0195], [.018, .016], [.0155, .0152]], 18, (p, i, k) => i === 1 ? MASK2 : i === 4 ? SLOT : i > 4 ? MASK2 : MASK3, [8, .003, .0135, 1.1, .0162, .0017]);
    for (const s of [1, -1]) {
      // each canister: a socket on the mask, a black body with its label, a ribbed grey cap
      const d = [.66, -.1, s * .75];
      fitting([.093, 1.63, s * .04], d, [[-.004, .024], [.016, .024], [.018, .033], [.021, .0355], [.037, .0355], [.038, .0375], [.0455, .0375], [.049, .035], [.0492, .0315], [.0472, .0305]], 24, (p, i, k) => i < 2 ? MASK2 : i < 4 ? FILTER2 : i === 4 ? (k % 24 > 13 && k % 24 < 17 ? WHITE : FILTER2) : i === 6 ? (k % 2 ? FILTER : MASK2) : i > 8 ? FILTER : MASK3, [12, .005, .028, 1.25, .048, .0021]);
      blob(.074, 1.666, s * .0655, .008, .0095, .006, hd, FRAME2, 8, 3);   // where the strap clips on
    }
    headBand(round(.86, (u) => 1.672 + .016 * ease(u * 1.1 - .1)), .011, .0045, (i, k) => k === 1 && (i === 3 || i === 16) ? FRAME2 : k === 1 && i % 2 ? STRAP : FRAME);
    headBand(round(.95, (u) => 1.636 - .006 * u), .01, .0045, (i, k) => k === 1 && (i === 9 || i === 10) ? FRAME2 : k === 1 && i % 2 ? STRAP : FRAME);
  }

  // ---- hard hat: ribbed white shell thick with coal dust, a brim longer in front ----
  const SHELL = [[1.757, 1], [1.785, 1], [1.813, .965], [1.841, .87], [1.864, .7], [1.879, .44], [1.886, .08]], HF = .121, HB = .118, HW = .095, tilt = (x) => x * .07;
  const scuff = (p, i, k) => hatAt(fleck(i, k) < 4 ? HAT2 : HAT), level = (y, x0, f, bk, w) => { const R = ring(y, x0, 0, f, bk, w, hd, 24); for (const p of R.pts) p.y += tilt(p.x); return R; };
  loft(SHELL.map(([y, r]) => level(y, .006, HF * r, HB * r, HW * r)), scuff, [false, true]);
  loft([level(1.7615, .006, HF - .004, HB - .004, HW - .004), level(1.7555, .012, .166, .13, .115), level(1.76, .012, .1685, .1325, .1175), level(1.766, .012, .165, .129, .114), level(1.771, .006, HF - .001, HB - .001, HW - .001)], (p, i, k) => i === 1 ? HATDUST : i === 2 ? hatAt(HAT2)(p) : scuff(p, i, k + 3), [false, false]);
  const crownY = (x, z) => { const r = Math.min(1, Math.hypot((x - .006) / (x > .006 ? HF : HB), z / HW)); let i = SHELL.length - 1; while (i > 1 && SHELL[i][1] < r) i--; const [y1, r1] = SHELL[i], [y0, r0] = SHELL[Math.min(SHELL.length - 1, i + 1)]; return y1 + (y0 - y1) * (r1 === r0 ? 0 : clamp((r1 - r) / (r1 - r0), 0, 1)) + tilt(x); };
  for (const [z, reach, h] of [[0, .9, .0065], [.032, .8, .005], [-.032, .8, .005]]) loft(Array.from({ length: 11 }, (_, i) => {
    const u = (i / 5 - 1) * reach, x = .006 + u * (u > 0 ? HF : HB), y = crownY(x, z), e = i === 0 || i === 10 ? 0 : 1, c = V(x, y, z); c.s = hd;
    return { c, pts: [[-.0095, -.006], [-.005, h * e], [.005, h * e], [.0095, -.006]].map(([dz, dy]) => { const p = V(x, y + dy, z + dz); p.s = hd; return p; }) };
  }), (p, i, k) => scuff(p, i, k + 5));
  // ---- headlamp: an elastic band round the shell, a battery behind, and the lamp on its bracket in front ----
  loft([level(1.782, .006, HF - .001, HB - .001, HW - .001), level(1.783, .006, HF + .0045, HB + .0045, HW + .0045), level(1.805, .006, HF * .98 + .0045, HB * .98 + .0045, HW * .98 + .0045), level(1.806, .006, HF * .97, HB * .97, HW * .97)], (p, i, k) => i === 2 && k % 3 === 0 ? STRAP : HOUSING, [false, false]);
  bar([[-.016, 0, .02, .026], [-.012, 0, .025, .031], [.006, 0, .025, .031]], hd, (p, i, k) => k % 2 ? HOUSING2 : HOUSING, [-.122, 1.787, 0]);
  bar([[-.012, 0, .022, .026], [.006, 0, .022, .026], [.01, 0, .018, .021]], hd, (p, i, k) => k % 2 ? HOUSING2 : HOUSING, [.128, 1.806, 0]);
  {
    const ly = 1.809, disc = (x, r) => { const c = V(x, ly - (x - .13) * .12, 0); c.s = hd; return { c, pts: Array.from({ length: 18 }, (_, k) => { const a = (k + .5) / 18 * TAU, p = V(x, c.y + Math.sin(a) * r, Math.cos(a) * r); p.s = hd; return p; }) }; };
    loft([disc(.13, .021), disc(.142, .026), disc(.16, .0295), disc(.166, .031), disc(.172, .031), disc(.174, .028), disc(.1705, .0255)], (p, i, k) => i > 3 ? (i === 4 ? ZIP : ZIP2) : i === 2 && k % 2 ? HOUSING2 : HOUSING, [true, false]);
    loft([disc(.1705, .0256), disc(.1715, .017), disc(.174, .009)], (p, i, k) => i === 1 ? (k % 3 ? LAMP2 : LAMP) : LAMP, [false, true]);
  }
  pickInto(b, one('tool'), GRIP);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A miner's pickaxe along +X from the hand: hickory handle swelling into the eye, a forged head, one end a point and one a chisel.
function pickInto(b, s, [ox, oy, oz]) {
  const { bar, ring, loft, blob } = sculptor(b), at = [ox, oy, oz];
  const wood = (p, i, k) => (q) => lerp3(fleck(i, k) < 4 ? WOOD2 : WOOD, WOOD3, clamp(.5 + .5 * Math.sin(q.x * 26 + k * 2.2) - .35 + (q.x < ox + .06 ? .3 : 0), 0, .8));
  bar([[-.205, 0, .014, .01], [-.198, 0, .0205, .0145], [-.17, 0, .021, .015], [-.13, 0, .0155, .0125], [0, 0, .0148, .0125], [.2, .002, .0158, .013], [.36, .003, .0172, .0135], [.47, .001, .02, .015], [.53, 0, .0245, .0175], [.6, 0, .0275, .0195], [.618, 0, .026, .0185], [.622, 0, .02, .014]], s, wood, at);
  // tape where the left hand goes, and a wedge in the end
  bar(Array.from({ length: 9 }, (_, i) => [.21 + i * .013, .0022, i % 2 ? .0188 : .0176, i % 2 ? .0158 : .0146]), s, (p, i) => i % 2 ? TAPE : GLOVE, at);
  bar([[.62, 0, .0035, .012], [.6245, 0, .003, .011]], s, () => STEEL, at);
  // the eye the handle goes through
  const forged = (tone) => (p) => lerp3(tone, RUST, clamp((patch(V(p.x * 1.5, p.y * 1.5, p.z * 1.5), 8) - .6) * 1.8, 0, .7));
  bar([[.535, 0, .037, .023], [.54, 0, .042, .0275], [.595, 0, .042, .0275], [.6, 0, .037, .023]], s, (p, i, k) => forged(fleck(i, k) < 5 ? STEEL2 : STEEL), at);
  for (const d of [1, -1]) blob(ox + .5675, oy, oz + d * .027, .009, .009, .0035, s, STEEL2, 10, 2);
  // the two arms, drooping back toward the hand, ground bright at the ends
  for (const [d, rows] of [[1, [[.034, .0215, .021], [.07, .0205, .0165], [.13, .019, .0145], [.19, .0165, .0125], [.235, .0125, .0098], [.27, .0078, .0064], [.296, .0015, .0015]]], [-1, [[.034, .0215, .021], [.07, .0205, .0165], [.13, .0185, .0165], [.19, .0145, .0195], [.235, .01, .0235], [.262, .0055, .0265], [.274, .0014, .0275]]]]) {
    loft(rows.map(([y, t, w]) => ring(oy + d * y, ox + .5675 - .75 * y * y, oz, t, t, w, s, 10, .72)), (p, i, k) => i > 4 ? EDGE : i === 4 && k % 2 ? EDGE : forged(k % 5 === 2 ? STEEL2 : STEEL), [false, true]);
  }
}
// the one that flies: the same pickaxe, turning about its middle
export function pickaxeGeometry() {
  const b = new Skinned();
  pickInto(b, one('tool'), [-.4, 0, 0]);
  return b.geometry();
}

// ---- animation ----
export const THROW = { time: 1.3, release: .56, reload: 1.0 };   // seconds: the whole throw, letting go, and the next pickaxe in hand
export const STRIDE = { walk: 1.24, run: 2.45 };                 // metres covered by one full cycle (two steps)

// the throw: he swings it up behind his head like he's going to split rock, steps in and lets it go over the top
const KEYS = [
  { t: .3, armR: [-.3, 2.85], foreR: 1.25, handR: .3, armL: [.2, 1.5], foreL: .5, chest: [.04, -.5, .2], head: [0, .42, -.1], hipsY: -.25, step: 1, tool: .25 },
  { t: .42, armR: [-.28, 3.0], foreR: 1.45, handR: .35, armL: [.2, 1.65], foreL: .35, chest: [.04, -.58, .26], head: [0, .48, -.14], hipsY: -.28, step: 1, tool: .3 },
  { t: .56, armR: [-.18, 2.1], foreR: .3, handR: -.1, armL: [.32, .5], foreL: .9, chest: [0, .28, -.26], head: [0, -.2, .14], hipsY: .15, step: 1, tool: 0 },
  { t: .72, armR: [.14, .7], foreR: .25, handR: -.2, armL: [.38, -.4], foreL: 1.0, chest: [0, .56, -.5], head: [0, -.36, .36], hipsY: .24, step: 1, tool: 0 },
  { t: .97, armR: [-.35, -.7], foreR: 1.0, handR: 0, armL: [.2, .25], foreL: .6, chest: [0, -.1, -.08], head: [0, .1, .02], hipsY: 0, step: .7, tool: 0 },
  { t: 1.3, armR: [-.1, -.1], foreR: 1.8, handR: .2, armL: [.12, .2], foreL: .6, chest: [0, 0, -.04], head: [0, 0, 0], hipsY: 0, step: 0, tool: 0 },
];

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing seconds or -1, alert 0..1 }.
// u.armed false hides the one in his hand. Standing and walking he has the pickaxe over his shoulder; running, he carries it low.
export function poseMiner(m, u, how) {
  const { t, moving, run, throwing = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run, calm = 1 - r;
  const breath = Math.sin(t * (1.6 + alert * 2)), sway = Math.sin(t * .6), look = Math.sin(t * .37) * Math.sin(t * .23 + 1), heft = Math.max(0, Math.sin(t * 1.15)) ** 10 * still * (1 - alert);
  const pose = {
    armR: [.05 * calm - .1 * r, calm * (-.36 - .1 * heft + .025 * breath * still) + w * -.05 * c + r * (-.7 * c - .1)],
    foreR: calm * (2.22 + .12 * heft + .03 * c * w - .1 * alert * still) + r * (1.15 - .22 * c), handR: calm * .34 + r * -.1,
    armL: [.1 - .12 * still, w * (.42 * c + .02) + r * (.85 * c - .1) + still * (.12 + .02 * breath + .1 * alert)], foreL: w * (.28 + .12 * c) + r * (1.45 + .2 * c) + still * (.3 + .55 * alert),
    chest: [.025 * sway * still, -(w * .1 + r * .24) * c, -.06 * w - .26 * r - still * (.04 + .12 * alert) + .012 * breath],
    head: [.03 * sway * still, (w * .08 + r * .2) * c + .6 * look * still * (1 - alert), .03 * w + .18 * r + still * (-.05 - .03 * alert)],
    tool: -.35 * r, hipsY: (w * .09 + r * .16) * c, step: (.12 + .3 * alert) * still,
  };
  if (throwing >= 0) {
    const k = ease(throwing / .24) * (1 - ease((throwing - THROW.time + .24) / .24)), T = keyed(KEYS, Math.max(throwing, KEYS[0].t));
    for (const n in T) if (n !== 't') pose[n] = blendVal(pose[n], T[n], k);
  }
  bend(m, u, pose, { cycle, w, r, alert, still, moving, stride: STRIDE });
}
