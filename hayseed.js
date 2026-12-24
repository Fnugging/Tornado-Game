// The Hysterical Hayseed: a farmer who guards his yard and throws pitchforks at the storm, overhand, like javelins.
// This file has his shape and his animations (the skeleton is in people.js); what he does is moveGuard() in main.js,
// with its numbers in HAYSEED (config.js).
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, keyed, bend } from './people.js';

const DENIM = [0x7b98b3, 0x718eaa, 0x67849f, 0x5a7690].map(hue);
const [WORN, STITCH, DIRT] = [0xa3b8c8, 0xc3a56c, 0x86755a].map(hue);
const CREAM = [0xf1e8d0, 0xe9dfc4, 0xddd1b3, 0xcbbd9c].map(hue);
const [PEARL, BRASS, BRASS2] = [0xfffdf4, 0xc9a04c, 0x8f6d2e].map(hue);
const [SKIN, RUDDY, TAN, FLUSH] = [0xdca684, 0xcf8f6d, 0xc08562, 0xc8664f].map(hue);
const [HAIR, HAIR2, EYE, INK, TEETH, FRAME] = [0xf3f1ea, 0xdcd9d0, 0xfbf8ee, 0x1c1512, 0xf0e8d2, 0x2b2522].map(hue);
const [WHITE, WHITE2, RED, RED2, MESH, MESH2] = [0xf6f2e6, 0xe8e2d2, 0xcf2a22, 0xb3211b, 0xb8261f, 0x9c1d17].map(hue);
const [BOOT, BOOT2, WELT, SOLE] = [0x7a4e2c, 0x633d21, 0xa67c4c, 0x2e211a].map(hue);
const [WOOD, WOOD2, STEEL, STEEL2] = [0xb98d55, 0xa27846, 0x9ea4a6, 0x71777a].map(hue);

// faded denim: worn pale on the thighs, knees and seat, dirt soaked up from the hems
const denimAt = (tone) => (p) => {
  const d = .5 * patch(p, 3) + .35 * patch(V(p.x * 1.7, p.y * 1.6, p.z * 1.7), 8), z = Math.sign(p.z);
  const pale = .85 * near(p, .12, .74, z * .11, .19) + .9 * near(p, .11, .5, z * .1, .11) + .6 * near(p, .2, 1.1, 0, .17) + .5 * near(p, -.15, .9, z * .08, .12);
  return lerp3(lerp3(tone, WORN, clamp(pale + (d - .55) * .5, 0, .8)), DIRT, clamp((.36 - p.y) * 2.2 + (d - .5) * .5 + .7 * near(p, .11, .49, z * .1, .07), 0, .6) * (p.y < .6 ? 1 : .3));
};
const denim = (p, i, k) => denimAt(DENIM[fleck(i, k) < 4 ? 1 : 0]);
const shirt = (p, i, k) => CREAM[fleck(i, k) < 2 ? 2 : fleck(i, k) < 6 ? 1 : 0];
const skinAt = (tone) => (p) => lerp3(tone, FLUSH, clamp(1.1 * near(p, .09, 1.69, Math.sign(p.z) * .052, .045), 0, .6));

// his trunk, belly and all: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.835, 0, .055, .065, .105, .82], [.875, 0, .115, .128, .178, .82], [.94, .002, .146, .148, .198, .82], [1.01, .004, .172, .142, .2, .84], [1.07, .006, .185, .134, .199, .86],
  [1.14, .006, .184, .129, .198, .86], [1.22, .006, .172, .132, .201, .84], [1.3, .006, .16, .139, .212, .82], [1.37, .006, .155, .146, .221, .82], [1.43, .004, .144, .146, .224, .82],
  [1.485, 0, .118, .132, .204, .9], [1.53, 0, .09, .106, .145, 1], [1.565, .002, .07, .078, .09, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
// a point on the trunk's front (side 1) or back (-1), `off` out from it
function onTrunk(y, z, side, off) {
  let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++;
  const A = TRUNK[i - 1], C = TRUNK[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, cx, f, bk, w, sq] = A.map((v, j) => v + (C[j] - v) * k);
  const si = Math.min(.97, (Math.abs(z) / w) ** (1 / sq)), co = Math.sqrt(1 - si * si) ** sq;
  const v = V(cx + side * (co * (side > 0 ? f : bk) + off), y, z); v.s = boneAt(y); return v;
}

// the cap's crown: [height, size]. Its front is upright and stiff
const CAP = [[1.768, 1], [1.8, 1.005], [1.835, .985], [1.868, .92], [1.894, .76], [1.911, .48], [1.918, .1]];
const capR = (y) => { let i = 1; while (i < CAP.length - 1 && CAP[i][0] < y) i++; const [a, b] = [CAP[i - 1], CAP[i]]; return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0]), 0, 1); };
// the red rooster on the front of it, seen from the side: outline points, about 10 by 10
const ROOSTER = [[.1, 6.5], [1.1, 7.3], [1.1, 8.6], [1.9, 8.1], [2.3, 9.4], [2.9, 8.3], [3.6, 8.7], [3.7, 7.4], [4.3, 6.1], [5.6, 5.3], [6.9, 6.3], [7.6, 8.4], [8.8, 9], [9.8, 7.4], [9.6, 5.2], [8.6, 3.3],
  [6.9, 2.1], [6.1, 1.9], [6.1, .8], [7, .1], [4.4, .1], [5.1, .8], [5.1, 1.8], [3.6, 2.1], [2.3, 3.2], [1.8, 4.7], [1.9, 5.5], [1.2, 4.7], [.9, 5.8]];

export function hayseedGeometry() {
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b);
  const box = (c, u, v, s) => ({ c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(v, j); p.s = s; return p; }) });
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };

  // ---- shirt ----
  loft(TRUNK.slice(4).map(([y, cx, f, bk, w, sq]) => ring(y, cx, 0, f, bk, w, boneAt(y), 16, sq)), shirt, [false, true]);   // (the rest is inside the overalls)
  // the front band and its pearl snaps, above the bib
  loft([1.375, 1.43, 1.485, 1.535].map((y) => { const c = onTrunk(y, 0, 1, .001); return box(c, V(.006, .002, 0), V(0, 0, .015), c.s); }), () => CREAM[2]);
  for (const y of [1.418, 1.492]) { const c = onTrunk(y, 0, 1, .008); blob(c.x, y, 0, .005, .0085, .0085, c.s, PEARL, 6, 2); }
  // the collar: up from inside, over the fold and down outside to two points
  {
    const N = 13, sk = one('chest'), prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.86, end = ease((Math.abs(u) - .6) / .4), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y) => at((co > 0 ? .004 : -.004) + co * rf, y, si * rw + (rf > .1 ? Math.sign(si) * .02 * end : 0), sk);
      return [q(.076, .076, 1.552 - .012 * end), q(.084 + .004 * end, .086, 1.61 - .03 * end), q(.094 + .006 * end, .097, 1.608 - .032 * end), q(.118 + .012 * end, .132 - .02 * end, 1.553 - .062 * end), q(.11 + .012 * end, .122 - .02 * end, 1.549 - .06 * end)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], m = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(m.x, 0, m.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k > 2 ? CREAM[3] : k === 0 ? CREAM[2] : CREAM[fleck(j, k) < 4 ? 1 : 0], k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], CREAM[1], out); b.tri(A[0], A[3], A[4], CREAM[1], out); }
  }

  // ---- overalls: a loose shell over the seat and belly, the bib, the back and the straps ----
  const shell = (y, off) => { const c = [0, 1, 2, 3, 4, 5].map((i) => TRUNK[i]).concat([TRUNK[6]]); let i = 1; while (i < 6 && c[i][0] < y) i++; const A = c[i - 1], C = c[i], k = (y - A[0]) / (C[0] - A[0]), [, cx, f, bk, w, sq] = A.map((v, j) => v + (C[j] - v) * k); return ring(y, cx, 0, f + off, bk + off, w + off, boneAt(y), 16, sq); };
  loft([shell(.835, .006), shell(.875, .012), shell(.94, .02), shell(1.01, .019), shell(1.07, .018), shell(1.12, .016), shell(1.145, .015), shell(1.147, .003)],
    (p, i, k) => i === 6 ? DENIM[3] : i === 7 ? DENIM[2] : denim(p, i, k), [true, false]);
  // a cloth panel laid on the trunk: rows of [height, half width], with its edges turned in
  const panel = (rows, side, off, paint, n = 6, z0 = 0) => {
    const P = rows.map(([y, w]) => Array.from({ length: n + 1 }, (_, j) => onTrunk(y, z0 + w * (j / n * 2 - 1), side, off)));
    const I = rows.map(([y, w]) => Array.from({ length: n + 1 }, (_, j) => onTrunk(y, z0 + w * (j / n * 2 - 1), side, Math.max(.001, off - .014))));
    const R = P.length - 1, out = V(side, 0, 0);
    for (let i = 1; i <= R; i++) for (let j = 1; j <= n; j++) b.quad(P[i - 1][j - 1], P[i - 1][j], P[i][j], P[i][j - 1], paint(P[i][j], i, j), out);
    for (let i = 1; i <= R; i++) for (const [j, s] of [[0, -1], [n, 1]]) b.quad(P[i - 1][j], P[i][j], I[i][j], I[i - 1][j], DENIM[3], V(0, 0, s));
    for (let j = 1; j <= n; j++) for (const [i, s] of [[0, -1], [R, 1]]) b.quad(P[i][j - 1], P[i][j], I[i][j], I[i][j - 1], DENIM[3], V(0, s, 0));
  };
  panel([[1.105, .135], [1.16, .128], [1.22, .118], [1.28, .108], [1.33, .102], [1.352, .1], [1.37, .099]], 1, .021, (p, i, j) => i === 6 ? DENIM[2] : i === 5 ? DENIM[1] : denim(p, i, j));
  panel([[1.105, .135], [1.17, .11], [1.23, .082], [1.29, .056], [1.32, .05]], -1, .021, denim);
  panel([[1.215, .052], [1.23, .058], [1.27, .06], [1.305, .06]], 1, .028, (p, i, j) => denimAt(DENIM[1])(p), 4);     // the bib pocket, its hem stitched in tan
  panel([[1.309, .06], [1.323, .06]], 1, .029, () => STITCH, 4);
  for (const s of [1, -1]) {
    const pts = [[1.345, .078, 1], [1.4, .086, 1], [1.45, .094, 1], [1.5, .103, 1]].map(([y, z, d]) => onTrunk(y, s * z, d, .024 - (y - 1.345) * .06));
    pts.push(at(.066, 1.533, s * .11, one('chest')), at(.015, 1.556, s * .113, one('chest')), at(-.045, 1.546, s * .112, one('chest')));
    pts.push(...[[1.5, .1], [1.44, .08], [1.38, .058], [1.31, .034]].map(([y, z]) => onTrunk(y, s * z, -1, .016 + (1.5 - y) * .04)));
    loft(pts.map((c, i) => {
      const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)], dir = d.clone().sub(a).setZ(0).normalize(), n = V(dir.y, -dir.x, 0); if (n.dot(V(c.x, .05, 0)) < 0) n.negate();
      return box(c, n.multiplyScalar(.0045), V(0, 0, .0195), c.s);
    }), (p, i, k) => DENIM[fleck(i, k) < 5 ? 2 : 1]);
    const q = onTrunk(1.35, s * .078, 1, .031);   // brass buckle, and the buttons at the hip
    bar([[-.004, 0, .017, .024], [.002, 0, .017, .024], [.005, 0, .013, .02]], q.s, (p, i, k) => k % 3 ? BRASS : BRASS2, [q.x, q.y, q.z]);
    for (const y of [1.06, 1.105]) blob(.02, y, s * .2185, .009, .009, .005, boneAt(y), BRASS, 6, 2);
    // front pockets: a slanted, stitched opening on each hip
    loft([[1.1, .115], [1.065, .148], [1.02, .168]].map(([y, z]) => { const c = onTrunk(y, s * z, 1, .0215); return box(c, V(.003, 0, s * .002), V(0, .006, s * .004), c.s); }), () => STITCH);
    panel([[.86, .034], [.875, .045], [.94, .05], [.965, .05]], -1, .027, (p, i) => i === 3 ? DENIM[3] : denimAt(DENIM[1])(p), 3, s * .082);   // back pockets
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- leg: baggy all the way, sagging at the knee, the hem rolled over the boot ----
    const L = (y, x, f, bk, w, sk, z = .108) => ring(y, x, s * z, f, bk, w, sk, 10, .9);
    loft([
      L(.955, .004, .12, .118, .088, mix('hips', thigh, .35), .108), L(.89, .008, .146, .137, .103, mix('hips', thigh, .65), .11), L(.81, .008, .137, .131, .108, one(thigh), .111), L(.7, .008, .125, .123, .107, one(thigh), .111),
      L(.61, .01, .114, .111, .102, mix(thigh, shin, .15), .109), L(.56, .015, .116, .098, .1, mix(thigh, shin, .35), .108), L(.515, .017, .115, .091, .098, mix(thigh, shin, .55), .107), L(.46, .01, .102, .097, .095, mix(thigh, shin, .85), .107),
      L(.38, .002, .097, .106, .094, one(shin), .108), L(.29, .001, .098, .103, .094, one(shin), .108), L(.232, .003, .105, .107, .098, one(shin), .108), L(.2, .002, .1, .102, .094, one(shin), .108),

    ], denim, [false, false]);
    const cuff = mix(shin, foot, .12);
    loft([L(.206, .002, .098, .1, .092, cuff, .108), L(.204, .002, .108, .11, .101, cuff, .108), L(.15, .003, .111, .113, .103, cuff, .108), L(.146, .003, .1, .102, .093, cuff, .108), L(.165, .002, .055, .058, .056, cuff, .107)],
      (p, i) => i > 2 ? DENIM[3] : denimAt(WORN)(p), [false, true]);
    // ---- boot: a brown leather pull-on, round in the toe, on a welted sole ----
    const fz = s * .108, fs = one(foot), hide = (p, i, k) => p.y < .05 && fleck(i, k) < 7 ? BOOT2 : fleck(i, k) < 4 ? BOOT2 : BOOT;
    loft([ring(.2, 0, fz, .054, .058, .053, mix(shin, foot, .3), 12), ring(.13, .002, fz, .06, .062, .054, mix(shin, foot, .75), 12), ring(.085, .008, fz, .075, .07, .055, fs, 12), ring(.034, .006, fz, .09, .078, .056, fs, 12)], hide, [false, false]);
    bar([[.03, .079, .049, .046], [.08, .073, .043, .051], [.13, .066, .038, .056], [.175, .061, .034, .056], [.208, .054, .026, .047], [.226, .047, .014, .029]], fs, hide, [0, 0, fz]);
    bar([[-.088, .031, .0045, .042], [-.072, .031, .0045, .0605], [.02, .031, .0045, .0575], [.13, .031, .0045, .0645], [.19, .031, .0045, .059], [.236, .031, .0045, .032]], fs, () => WELT, [0, 0, fz]);
    bar([[-.086, .013, .013, .04], [-.07, .013, .013, .058], [.02, .013, .013, .055], [.13, .013, .013, .062], [.19, .013, .013, .0565], [.233, .015, .011, .03]], fs, () => SOLE, [0, 0, fz]);

    // ---- arm: a full shirt sleeve, gathered into a snapped cuff ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 10, .95);
    loft([
      A(1.54, 0, .028, .03, .196, .03, one(arm)), A(1.525, 0, .056, .058, .2, .054, one(arm)), A(1.487, 0, .078, .08, .21, .07, one(arm)), A(1.44, 0, .083, .083, .22, .073, one(arm)), A(1.38, .004, .08, .077, .231, .069, one(arm)),
      A(1.315, .006, .078, .073, .243, .066, one(arm)), A(1.255, .003, .072, .071, .254, .063, mix(arm, fore, .15)), A(1.2, .002, .069, .071, .263, .062, mix(arm, fore, .5)), A(1.15, .004, .071, .07, .268, .062, mix(arm, fore, .85)),
      A(1.09, .008, .069, .066, .273, .06, one(fore)), A(1.035, .012, .062, .061, .278, .055, one(fore)), A(1.012, .014, .05, .05, .279, .046, one(fore)),
    ], shirt, [true, false]);
    loft([A(1.016, .014, .048, .047, .279, .043, one(fore)), A(1.013, .014, .054, .053, .279, .049, one(fore)), A(.962, .017, .05, .048, .283, .044, one(fore)), A(.959, .017, .038, .036, .283, .032, one(fore))], (p, i, k) => i === 2 ? CREAM[fleck(k, 3) < 5 ? 1 : 2] : CREAM[3], [false, true]);
    blob(.016, .987, s * .3315, .008, .008, .004, one(fore), PEARL, 6, 2);
    loft([
      A(.972, .017, .033, .031, .283, .028, one(fore)), A(.95, .02, .035, .033, .285, .028, mix(fore, hand, .6)),
      A(.925, .026, .042, .038, .293, .026, one(hand)), A(.89, .036, .05, .044, .305, .022, one(hand)), A(.866, .038, .044, .04, .306, .018, one(hand)),
    ], (p, i, k) => fleck(i, k) < 4 ? RUDDY : SKIN, [false, false]);
    const finger = (pts, r) => rod(pts.map(([x, y, z]) => [x, y, s * z]), r, one(hand), (p, i, k) => i === 1 ? RUDDY : fleck(i, k) < 3 ? TAN : SKIN);
    for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .0215; finger([[x, .872, .31], [x, .852, .295], [x, .855, .268], [x, .886, .257]], .0105 - (j === 3 ? .0015 : 0)); }
    finger([[.05, .925, .286], [.078, .912, .272], [.08, .897, .26], [.066, .886, .253]], .0115);
  }

  // ---- neck and head: a round, clean-shaven face, flushed in the cheeks ----
  loft([ring(1.5, 0, 0, .06, .062, .062, one('chest'), 12), ring(1.57, .004, 0, .063, .064, .064, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .062, .064, .063, one('head'), 12), ring(1.68, .014, 0, .05, .06, .056, one('head'), 12)],
    (p, i, k) => fleck(i, k) < 5 ? RUDDY : SKIN, [false, false]);
  const hd = one('head'), H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 16, .94);
  loft([
    H(1.594, .044, .03, .034, .032), H(1.604, .038, .056, .056, .052), H(1.628, .03, .076, .078, .069), H(1.655, .025, .082, .092, .077), H(1.685, .02, .085, .104, .081),
    H(1.715, .018, .083, .11, .08), H(1.742, .018, .081, .112, .079), H(1.762, .018, .086, .112, .078), H(1.79, .014, .086, .108, .076), H(1.815, .008, .07, .09, .064),
  ], (p, i, k, n) => {
    const m = front(k, n);
    if (m >= 6 && p.y > 1.65 || m === 5 && p.y > 1.71) return fleck(i, k) < 5 ? HAIR2 : HAIR;
    return skinAt(fleck(i, k) < 3 ? RUDDY : SKIN);
  });
  // white hair sticking out from under the cap, over the ears and round the back
  const tuft = (p, i, k) => fleck(i, k) < 4 ? HAIR2 : HAIR;
  blob(-.092, 1.706, 0, .034, .046, .062, hd, tuft, 10, 5);
  for (const s of [1, -1]) {
    blob(-.05, 1.722, s * .078, .042, .042, .023, hd, tuft, 9, 4);
    blob(-.086, 1.69, s * .055, .032, .034, .03, hd, tuft, 8, 4);
    blob(.026, 1.742, s * .0785, .016, .024, .009, hd, tuft, 6, 3);
    blob(.0, 1.7, s * .089, .02, .03, .012, hd, (p) => p.x > .004 ? RUDDY : SKIN, 8, 4);   // ears
    // wide, staring eyes under raised white brows
    blob(.0945, 1.727, s * .0365, .0125, .0165, .0185, hd, EYE, 8, 4);
    blob(.1065, 1.7275, s * .035, .0035, .0062, .0062, hd, INK, 6, 2);
    loft([[.014, 1.7655, .106], [.036, 1.7665, .102], [.06, 1.7575, .087]].map(([z, y, x], i) => { const c = at(x + .004, y, s * z, hd); return box(c, V(.007, 0, 0), V(0, [.0055, .0065, .004][i], 0), hd); }), () => HAIR);
    // round wire glasses: a rim, and an arm back to the ear
    const N = 14, X = .1205, rim = Array.from({ length: N }, (_, j) => { const a = j / N * TAU; return [1, 0].map((o) => [.0035, -.0035].map((d) => at(X + d - .006 * Math.max(0, Math.cos(a)), 1.7265 + Math.sin(a) * (.0245 + o * .0062), s * (.0365 + Math.cos(a) * (.0245 + o * .0062)), hd))); });
    for (let j = 0; j < N; j++) {
      const A = rim[j], C = rim[(j + 1) % N], a = (j + .5) / N * TAU, o = V(0, Math.sin(a), s * Math.cos(a));
      b.quad(A[0][0], C[0][0], C[1][0], A[1][0], FRAME, V(1, 0, 0)); b.quad(A[0][1], C[0][1], C[1][1], A[1][1], FRAME, V(-1, 0, 0));
      b.quad(A[0][0], C[0][0], C[0][1], A[0][1], FRAME, o); b.quad(A[1][0], C[1][0], C[1][1], A[1][1], FRAME, o.clone().negate());
    }
    rod([[X - .005, 1.731, s * .067], [.075, 1.733, s * .0835], [.03, 1.733, s * .0935], [-.012, 1.728, s * .1]], .003, hd, () => FRAME, 4);
  }
  rod([[.1215, 1.731, -.0135], [.1245, 1.735, 0], [.1215, 1.731, .0135]], .003, hd, () => FRAME, 4);   // the bridge
  bar([[-.004, .024, .012, .009], [.008, .01, .026, .0115], [.018, -.004, .02, .015]], hd, (p, i, k) => fleck(i, k) < 4 ? RUDDY : SKIN, [.093, 1.706, 0]);   // a round nose
  blob(.12, 1.6965, 0, .0165, .0145, .0165, hd, (p, i, k) => lerp3(SKIN, FLUSH, fleck(i, k) < 5 ? .55 : .35), 8, 4);
  blob(.1, 1.6495, 0, .0115, .0165, .0255, hd, INK, 8, 3);   // his mouth, hanging open
  blob(.104, 1.6605, 0, .0085, .0045, .0195, hd, TEETH, 6, 2);
  blob(.103, 1.638, 0, .0075, .004, .015, hd, FLUSH, 6, 2);

  // ---- trucker cap: stiff white front, red mesh behind, a curved red bill ----
  const crown = (y, r) => ring(y, .004, 0, .131 * r, .136 * r, .108 * r, hd, 18, .95);
  loft(CAP.map(([y, r]) => crown(y, r)), (p, i, k, n) => front(k, n) <= 3 ? (i === 1 ? WHITE2 : fleck(i, k) < 3 ? WHITE2 : WHITE) : i === 1 ? RED2 : (i + k) % 2 ? MESH : MESH2, [true, true]);
  blob(.004, 1.919, 0, .011, .006, .011, hd, RED, 7, 2);
  {
    const N = 10, M = 3, up = [], dn = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N * 2 - 1, a = u * 1.12, x0 = .004 + .1325 * Math.cos(a) ** .95, z0 = Math.sign(u) * .1095 * Math.abs(Math.sin(a)) ** .95, x1 = .152 + .09 * Math.sqrt(1 - (.94 * u) ** 2), z1 = u * .092;
      for (const [R, d] of [[up, .0045], [dn, -.0045]]) R.push(Array.from({ length: M + 1 }, (_, j) => { const v = j / M; return at(x0 - .004 * (1 - v) + (x1 - x0) * v, 1.777 + d - .012 * v - .026 * u * u * v ** .7, z0 + (z1 - z0) * v, hd); }));
    }
    for (let i = 1; i <= N; i++) {
      for (let j = 1; j <= M; j++) { b.quad(up[i - 1][j - 1], up[i][j - 1], up[i][j], up[i - 1][j], j === M ? RED2 : RED, V(0, 1, 0)); b.quad(dn[i - 1][j - 1], dn[i][j - 1], dn[i][j], dn[i - 1][j], MESH2, V(0, -1, 0)); }
      const o = up[i][M].clone().add(up[i - 1][M]).multiplyScalar(.5); b.quad(up[i - 1][M], up[i][M], dn[i][M], dn[i - 1][M], RED2, V(o.x - .1, 0, o.z));
    }
    for (const [i, s] of [[0, -1], [N, 1]]) for (let j = 1; j <= M; j++) b.quad(up[i][j - 1], up[i][j], dn[i][j], dn[i][j - 1], RED2, V(0, 0, s));
  }
  // the rooster: cut small enough to follow the curve of the cap
  const flat = ROOSTER.map(([x, y]) => new THREE.Vector2(x, y)), lay = (q) => {
    const y = 1.8 + q.y * .0079, z = (5 - q.x) * .0081, r = capR(y) * 1, si = Math.min(.97, (Math.abs(z) / (.108 * r)) ** (1 / .95));
    return at(.004 + .131 * r * Math.sqrt(1 - si * si) ** .95 + .0035, y, z, hd);
  };
  const cut = (p, q, r, n) => {
    const e = [[p, q, r], [q, r, p], [r, p, q]].sort((a, c) => c[0].distanceTo(c[1]) - a[0].distanceTo(a[1]))[0];
    if (n && e[0].distanceTo(e[1]) > 2.6) { const m = e[0].clone().add(e[1]).multiplyScalar(.5); cut(e[0], m, e[2], n - 1); cut(m, e[1], e[2], n - 1); } else b.tri(lay(p), lay(q), lay(r), RED, V(1, 0, 0));
  };
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) cut(flat[i], flat[j], flat[k], 4);

  forkInto(b, GRIP);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A four-tined hay fork along +X from the hand: a long ash handle, a steel socket and slim curved tines.
const BUTT = 1.07;
function forkInto(b, [ox, oy, oz]) {
  const { rod } = sculptor(b), s = one('tool'), at = (pts) => pts.map(([x, y, z]) => [ox + x, oy + y, oz + z]);
  rod(at([[-BUTT, 0, 0], [-BUTT + .01, 0, 0], [-.6, 0, 0], [-.1, 0, 0], [.2, 0, 0], [.4, 0, 0]]), [.0115, .0155, .0145, .0135, .014, .0155], s, (p, i, k) => fleck(i, k) < 5 ? WOOD2 : WOOD, 8);
  rod(at([[.33, 0, 0], [.335, 0, 0], [.44, 0, 0], [.475, -.002, 0]]), [.017, .0205, .019, .013], s, (p, i, k) => k % 3 ? STEEL2 : STEEL, 8);
  for (const z of [-.105, -.036, .036, .105]) rod(at([[.462, -.002, z * .1], [.49, -.004, z * .55], [.515, -.01, z * .92], [.56, -.02, z * 1.02], [.65, -.026, z], [.74, -.016, z * .98], [.8, .002, z * .96]]), [.0085, .0085, .008, .0075, .0068, .0055, .0014], s, (p, i, k) => k % 2 ? STEEL : STEEL2, 5);
}
// the one that flies, balanced about its middle
export function pitchforkGeometry() { const b = new Skinned(); forkInto(b, [.1, 0, 0]); return b.geometry(); }
export const FORK_TIP = .9;   // from its middle to the points

// ---- animation ----
export const THROW = { time: 1.35, release: .56, reload: 1.02 };   // seconds: the whole throw, letting go, and the next fork in hand
export const STRIDE = { walk: 1.18, run: 2.25 };                   // metres covered by one full cycle (two steps)

// the throw: fork up level beside his ear, body wound back, the other arm out at the target; then the whole of him goes into it
const KEYS = [
  { t: .3, armR: [.5, 3.15], foreR: .95, armL: [.3, 1.5], foreL: .12, chest: [.1, -.36, .12], head: [0, .3, -.06], hipsY: -.32, step: 1.1, aim: .2 },
  { t: .43, armR: [.56, 3.32], foreR: .88, armL: [.3, 1.62], foreL: .08, chest: [.12, -.44, .2], head: [0, .36, -.1], hipsY: -.38, step: 1.25, aim: .16 },
  { t: .56, armR: [.08, 2.2], foreR: .3, armL: [.38, .5], foreL: .8, chest: [0, .3, -.24], head: [0, -.2, .12], hipsY: .16, step: 1.25, aim: .12 },
  { t: .72, armR: [.14, .7], foreR: .3, armL: [.42, -.4], foreL: .95, chest: [0, .62, -.46], head: [0, -.42, .34], hipsY: .28, step: 1.2, aim: .3 },
  { t: 1.0, armR: [-.35, -.4], foreR: 1.2, armL: [.2, .2], foreL: .6, chest: [0, -.12, -.06], head: [0, .12, .02], hipsY: 0, step: .7, aim: .9 },
  { t: 1.35, armR: [-.14, .15], foreR: 1.1, armL: [.12, .2], foreL: .6, chest: [0, 0, -.05], head: [0, 0, 0], hipsY: 0, step: 0, aim: .7 },
];

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing seconds or -1, alert 0..1 }.
// u.armed false hides the fork in his hand. Idle, it stands on its butt beside him, tines up; he fidgets and peers about.
export function poseHayseed(m, u, how) {
  const { t, moving, run, throwing = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle), c2 = Math.cos(2 * TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run, calm = still * (1 - alert), ready = still * alert;
  const breath = Math.sin(t * (2.1 + alert * 3)), sway = Math.sin(t * .8), shake = Math.sin(t * 23) * alert * .012;
  const look = Math.sin(t * .9) * Math.sin(t * .37 + 1), glance = clamp(look * 2.2, -1, 1);   // quick, worried looks, held a moment
  const pose = {
    armR: [-.14 - .06 * r, calm * .2 + ready * .05 + w * (.24 - .05 * c) + r * (-.12 - .22 * c)],
    foreR: calm * 1.0 + ready * 1.2 + w * 1.24 + r * (1.35 - .08 * c),
    armL: [.12 + .05 * w, calm * .08 + ready * .5 + w * (.42 * c + .02) + r * (.85 * c - .1)],
    foreL: calm * (.3 + .03 * breath) + ready * 1.1 + w * (.3 + .14 * c) + r * (1.45 + .2 * c),
    chest: [.02 * sway * still + .035 * w * Math.sin(TAU * cycle) + shake, -(w * .1 + r * .2) * c, .03 * calm - .02 * w - .18 * r - .1 * ready + .012 * breath],
    head: [shake * 1.5, (w * .08 + r * .17) * c + .6 * glance * still * (1 - alert), .02 * w + .12 * r + .06 * alert],
    hipsY: (w * .1 + r * .15) * c, step: .4 * ready,
    aim: calm * Math.PI / 2 + ready * .62 + w * (1.43 + .03 * c2) + r * (.55 + .05 * c2),
  };
  if (throwing >= 0) {
    const k = ease(throwing / .24) * (1 - ease((throwing - THROW.time + .24) / .24)), T = keyed(KEYS, Math.max(throwing, KEYS[0].t));
    for (const n in T) if (n !== 't') pose[n] = blendVal(pose[n], T[n], k);
  }
  // the wrist lines the fist up with the handle, whichever way round is nearer
  const half = (a) => a - Math.PI * Math.round(a / Math.PI);
  pose.handR = clamp(half(pose.aim - pose.chest[2] - pose.armR[1] - pose.foreR), -.55, .55);
  bend(m, u, pose, { cycle, w, r, alert, still, moving, stride: STRIDE });
}
