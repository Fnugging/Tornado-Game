// The Backwoods Bumpkin: lives in a log cabin, walks the woods round it, and shoots at the storm with a double-barrelled shotgun.
// This file has his shape and his animations (the skeleton is in people.js); what he does is moveGuard() and shoot() in main.js,
// with its numbers in BUMPKIN (config.js).
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, keyed, bend, tailor, trousers, legFrom, seatShare, grasp } from './people.js';

const JEAN = [0x283b5e, 0x233555, 0x1e2e4a, 0x18253c].map(hue);
const [FADE, MUD, STITCH, RIVET] = [0x364d72, 0x5c4a36, 0xe0ad35, 0xb87a3e].map(hue);
const CHECK = [[0xc4261f, 0xb8211b], [0x74191a, 0x6b1617], [0x1d1a1c, 0x242022]].map((l) => l.map(hue));
const [HEM, BUTTON] = [0x4d1214, 0xe9e0cc].map(hue);
const [BELT, BELT2, BRASS, BRASS2] = [0x6b4022, 0x55321a, 0xd0a44e, 0x94722f].map(hue);
const [BOOT, BOOT2, CUFF, WELT, SOLE, LACE] = [0x80512c, 0x6b4223, 0x4b2f1b, 0xb58a55, 0x241c18, 0xf0c02e].map(hue);
const [SKIN, RUDDY, TAN, FLUSH] = [0xd39c78, 0xc68864, 0xb67a57, 0xbf5a48].map(hue);
const GREY = [0xa6a5a1, 0x92918e, 0xbdbbb5, 0x7d7c7b].map(hue);
const [EYE, INK] = [0xf3ecda, 0x17120f].map(hue);
const [HIDE, HIDE2, SEWN] = [0x6e4526, 0x5e3a1f, 0x3f2714].map(hue);
const FUR = [0xb08d62, 0x9c7a52, 0xc4a478, 0x866642].map(hue);
const [WOOD, WOOD2, WOOD3, STEEL, STEEL2, BLUED] = [0x8a5227, 0x75431e, 0x5d3416, 0x8d9396, 0x6a7074, 0x3b4048].map(hue);

// dark denim, faded on the thighs, knees and seat, mud coming up from the hems
const denimAt = (tone) => (p) => {
  const z = Math.sign(p.z), d = .5 * patch(p, 3) + .35 * patch(V(p.x * 1.7, p.y * 1.6, p.z * 1.7), 8);
  const pale = .75 * near(p, .12, .76, z * .11, .17) + .85 * near(p, .11, .52, z * .1, .1) + .5 * near(p, -.13, .92, z * .09, .11);
  return lerp3(lerp3(tone, FADE, clamp(pale + (d - .55) * .4, 0, .75)), MUD, clamp((.33 - p.y) * 2.1 + (d - .5) * .4, 0, .6));
};
const denim = (p, i, k) => denimAt(JEAN[fleck(i, k) < 4 ? 1 : 0]);
const flannel = (p, i, k) => CHECK[(i & 1) + (k & 1)][fleck(i, k) < 5 ? 1 : 0];   // buffalo check: red, black, and the dark red where they cross
const skinAt = (tone) => (p) => lerp3(tone, FLUSH, clamp(1.1 * near(p, .09, 1.7, Math.sign(p.z) * .05, .05), 0, .6));

// his trunk, seat to neck: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .114, .12, .184, .88], [.89, .004, .124, .14, .195, .86], [.95, .002, .124, .143, .19, .84], [1.01, .001, .122, .132, .18, .82], [1.06, .002, .124, .124, .176, .82],
  [1.085, .003, .137, .131, .186, .82], [1.14, .005, .143, .13, .19, .82], [1.22, .007, .146, .133, .196, .82], [1.3, .008, .155, .14, .211, .82], [1.37, .008, .162, .146, .224, .82], [1.43, .004, .148, .146, .226, .82],
  [1.485, 0, .118, .132, .214, .84], [1.527, 0, .092, .106, .182, .9], [1.556, .002, .07, .08, .098, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seatAt = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };
const row = (y) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++; const A = TRUNK[i - 1], C = TRUNK[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };

// his right hand on the gun when he aims it (the rest of the time his fist is just closed round it): the wrist behind and to the right of the grip, the thumb over the top, one finger on the trigger
const HOLDING = grasp([-.072, -.042, .046], [-.91, -.4, .08], [0, 0, 1]);

export function bumpkinGeometry() {
  let pants = null;
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b), { on, panel } = tailor(b, TRUNK, seatAt, HEM, () => pants), jean = tailor(b, TRUNK, seatAt, JEAN[3], () => pants);
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const shell = (y, n) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f, bk, w, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };
  // a line of stitching through points [y, z, extra stand-off]
  const stitch = (pts, side, off, tone = STITCH, wide = .0026) => {
    const E = pts.map(([y, z, o = 0], i) => {
      const [y0, z0] = pts[Math.max(0, i - 1)], [y1, z1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0) / wide;
      return [1, -1].map((d) => on(y - d * (z1 - z0) / l, z + d * (y1 - y0) / l, side, off + o + .003));
    });
    for (let i = 1; i < E.length; i++) b.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], tone, V(side, 0, 0));
  };

  // ---- jeans to the waist, and the flannel shirt tucked into them, bagging a little over the belt ----
  // (seat and legs in one piece: thigh, bagged knee, and a straight hem breaking over the boot)
  pants = trousers(b, { hips: [1.04, 1.01, .98, .955, .93, .9], hip: row, seat: seatAt, under: .065, cap: true, hipPaint: (p) => denim(p, 1, 1), legPaint: (p, i, k, n, s) => i >= 16 ? JEAN[3] : i < 8 ? denim(p, 1, 1) : denim(p, i + (s > 0 ? 3 : 8), k),
    leg: (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, L = (y, x, f, bk, w, sk, z = .102) => [y, x, f, bk, w, sk, z]; return legFrom([
      L(.81, .004, .121, .135, .103, one(thigh), .107), L(.7, .006, .114, .12, .101, one(thigh), .105),
      L(.6, .007, .107, .107, .097, mix(thigh, shin, .15)), L(.555, .012, .109, .1, .096, mix(thigh, shin, .35)), L(.515, .014, .108, .095, .095, mix(thigh, shin, .55)), L(.465, .007, .101, .1, .094, mix(thigh, shin, .85)),
      L(.38, 0, .097, .108, .095, one(shin), .103), L(.29, 0, .097, .107, .096, one(shin), .106), L(.235, .002, .101, .11, .099, one(shin), .108), L(.205, .002, .104, .112, .102, mix(shin, foot, .08), .109), L(.186, .002, .102, .109, .1, mix(shin, foot, .1), .109), L(.2, .002, .06, .063, .06, mix(shin, foot, .1), .109),
    ], .775, one(thigh)); } });
  loft([1.04, 1.062, 1.085, 1.125, 1.165, 1.205, 1.245, 1.285, 1.325, 1.365, 1.405, 1.443, 1.485, 1.527, 1.556].map((y) => shell(y, 28)), flannel, [false, true]);
  // the button band down his front, and a pocket each side of it with a pointed flap
  panel(Array.from({ length: 10 }, (_, i) => [1.07 + i * .0445, -.019, .019]), 1, .007, (p, i) => CHECK[i & 1 ? 1 : 0][0], 2);
  for (let i = 0; i < 6; i++) { const c = on(1.1 + i * .072, 0, 1, .0085); blob(c.x, c.y, c.z, .0045, .0075, .0075, c.s, BUTTON, 8, 2); }
  for (const s of [1, -1]) {
    const z = s * .108;
    panel([[1.262, z - .03, z + .03], [1.276, z - .045, z + .045], [1.318, z - .048, z + .048], [1.36, z - .048, z + .048]], 1, .013, (p, i, j) => CHECK[(i & 1) + (j & 1)][0], 4);
    panel([[1.332, z - .008, z + .008], [1.352, z - .051, z + .051], [1.388, z - .052, z + .052]], 1, .023, (p, i, j) => CHECK[(j & 1) + (i & 1 ? 0 : 1)][0], 4);
    const c = on(1.35, z, 1, .0255); blob(c.x, c.y, c.z, .005, .008, .008, c.s, BUTTON, 8, 2);
  }
  stitch(Array.from({ length: 9 }, (_, i) => [1.415, -.17 + i * .0425]), -1, .002, HEM, .004);   // the yoke across his back
  // the collar: up from inside, over the fold and down outside to two long points
  {
    const N = 19, sk = one('chest'), prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.9, end = ease((Math.abs(u) - .55) / .45), tip = clamp((Math.abs(u) - .74) / .26, 0, 1), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y, z = 0) => at((co > 0 ? .004 : -.004) + co * rf, y, si * rw + Math.sign(si) * z, sk);
      return [q(.078, .08, 1.54 - .02 * end), q(.082, .086, 1.612 - .036 * end), q(.092 + .006 * end, .098, 1.609 - .038 * end), q(.122 + .05 * end, .136 - .01 * end, 1.55 - .05 * end - .062 * tip, .036 * tip), q(.112 + .05 * end, .125 - .01 * end, 1.545 - .05 * end - .058 * tip, .03 * tip)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], mid = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(mid.x, 0, mid.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k === 3 || k === 0 ? HEM : CHECK[(j & 1) + (k & 1)][0], k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], HEM, out); b.tri(A[0], A[3], A[4], HEM, out); }
  }
  // ---- a thick brown belt with a big brass buckle, through loops sewn on in yellow ----
  const waist = mix('hips', 'chest', .3);
  loft([ring(1.004, .002, 0, .125, .134, .182, waist, 20, .82), ring(1.007, .002, 0, .138, .147, .195, waist, 20, .82), ring(1.033, .002, 0, .14, .147, .195, waist, 20, .82), ring(1.059, .002, 0, .138, .143, .191, waist, 20, .82), ring(1.062, .002, 0, .125, .13, .178, waist, 20, .82)],
    (p, i, k) => i === 1 || i === 4 ? BELT2 : fleck(i, k) < 4 ? BELT2 : BELT, [false, false]);
  bar([[-.005, 0, .033, .042], [.005, 0, .033, .042], [.009, 0, .027, .036]], waist, (p, i, k) => k % 2 ? BRASS2 : BRASS, [.143, 1.033, 0]);
  bar([[.006, 0, .018, .026], [.013, 0, .018, .026]], waist, () => BELT2, [.143, 1.033, 0]);
  bar([[.01, 0, .004, .034], [.018, 0, .004, .034]], waist, () => BRASS, [.143, 1.033, -.004]);
  for (const z of [.09, -.09]) for (const side of [1, -1]) {
    const c = on(1.033, z, side, .021); bar([[-.007, 0, .036, .0095], [.006, 0, .036, .0095]], waist, () => JEAN[2], [c.x, c.y, c.z]);
    for (const d of [.024, -.024]) bar([[side * .0045, d, .0022, .0075], [side * .0095, d, .0022, .0075]], waist, () => STITCH, [c.x, c.y, c.z]);
  }
  // front: the fly, and curved pockets with rivets. Back: the yoke and two big patch pockets with a stitched curve on each
  stitch([[.995, .02], [.93, .02], [.9, .014], [.882, .002]], 1, .002);
  stitch([[.995, 0], [.93, 0], [.86, 0]], 1, .002, JEAN[3]);
  for (const s of [1, -1]) {
    for (const o of [0, .009]) stitch([[.998, s * (.075 + o * .7)], [.975, s * (.082 + o * .6)], [.952, s * (.102 + o * .3)], [.94 - o, s * .13], [.936 - o, s * .152]], 1, .002);
    for (const [y, z] of [[.992, .068], [.93, .158]]) { const c = on(y, s * z, 1, .003); blob(c.x, c.y, c.z, .004, .005, .005, c.s, RIVET, 6, 2); }
    stitch([[.99, .012], [.986, .045], [.982, .08], [.978, .1], [.974, .125], [.97, .15]].map(([y, z]) => [y, s * z]), -1, .003);
    const z = s * .088;
    jean.panel([[.876, z - .01, z + .01], [.889, z - .046, z + .046], [.905, z - .048, z + .048], [.921, z - .05, z + .05], [.942, z - .052, z + .052], [.962, z - .053, z + .053]], -1, .014, (p, i, j) => denimAt(JEAN[(i + j) % 3 ? 1 : 2]), 4);
    stitch([[.957, z - .046], [.921, z - .043], [.893, z - .039], [.883, z], [.893, z + .039], [.921, z + .043], [.957, z + .046]], -1, .017);
    stitch([[.955, z - .046], [.955, z], [.955, z + .046]], -1, .017);
    stitch([[.933, z - .042], [.925, z - .02], [.913, z], [.925, z + .02], [.933, z + .042]], -1, .017);
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // yellow stitching round the hem
    const hem = (y, o) => { const sk = mix(shin, foot, .08); return { c: at(.002, y, s * .109, sk), pts: pants.round([y, .002, .1035 + o, .1115 + o, .1015 + o, sk, .109], s) }; };
    loft([hem(.2085, -.004), hem(.2085, .0035), hem(.2125, .0035), hem(.2125, -.004)], () => STITCH, [false, false]);
    // ---- hiking boot: padded collar, brown leather with a darker toe and heel, thick lugged sole, yellow laces ----
    const fz = s * .108, fs = one(foot), hide = (p, i, k) => fleck(i, k) < 4 ? BOOT2 : BOOT;
    loft([ring(.232, 0, fz, .054, .058, .053, mix(shin, foot, .3), 12), ring(.2, 0, fz, .068, .069, .062, mix(shin, foot, .35), 12), ring(.178, 0, fz, .069, .07, .062, mix(shin, foot, .5), 12), ring(.165, .001, fz, .06, .063, .055, mix(shin, foot, .6), 12), ring(.13, .002, fz, .062, .064, .055, mix(shin, foot, .8), 12), ring(.085, .008, fz, .076, .071, .056, fs, 12), ring(.034, .006, fz, .09, .079, .057, fs, 12)],
      (p, i, k, n) => i <= 3 ? CUFF : front(k, n) > 3 && i > 4 ? BOOT2 : hide(p, i, k), [false, false]);
    bar([[.03, .08, .049, .047], [.08, .074, .043, .052], [.13, .066, .038, .057], [.172, .061, .035, .057], [.206, .055, .028, .048], [.226, .047, .015, .03]], fs, (p, i, k) => i > 3 ? (fleck(i, k) < 4 ? CUFF : BOOT2) : hide(p, i, k), [0, 0, fz]);
    bar([[.164, .0625, .0382, .0595], [.171, .0625, .0378, .0595]], fs, () => WELT, [0, 0, fz]);
    bar([[-.079, .034, .0045, .037], [-.066, .034, .0045, .0555], [.03, .034, .0045, .0575], [.08, .034, .0045, .0575], [.13, .034, .0045, .06], [.177, .034, .0045, .06], [.21, .034, .0045, .051], [.2305, .034, .0045, .032]], fs, () => WELT, [0, 0, fz]);
    bar([[-.077, .02, .0095, .035], [-.064, .02, .0095, .0535], [.03, .02, .0095, .0555], [.08, .02, .0095, .0555], [.13, .02, .0095, .058], [.176, .02, .0095, .058], [.208, .02, .0095, .049], [.228, .021, .0085, .03]], fs, () => SOLE, [0, 0, fz]);
    for (const [x, w] of [[-.06, .05], [-.026, .053], [.045, .053], [.079, .054], [.113, .056], [.147, .057], [.181, .054]]) bar([[x, .006, .006, w], [x + .021, .006, .006, w]], fs, () => SOLE, [0, 0, fz]);   // lugs
    const top = (x) => x < .13 ? .117 - (x - .08) * .24 : .105 - (x - .13) * .2, tie = (pts, r = .0036) => rod(pts.map(([x, h, z]) => [x, top(x) + h, fz + z]), r, fs, () => LACE, 4);
    for (let j = 0; j < 4; j++) for (const d of [1, -1]) tie([[.158 - j * .0165, .001, -d * .025], [.15 - j * .0165, d > 0 ? .0035 : .009, 0], [.142 - j * .0165, .001, d * .025]]);
    for (const d of [1, -1]) { tie([[.09, .008, 0], [.098, .02, d * .024], [.086, .012, d * .04], [.081, .009, d * .02], [.09, .008, 0]]); tie([[.09, .008, 0], [.106, .01, d * .016], [.118, .003, d * .038]], .003); }
    blob(.09, top(.09) + .01, fz, .007, .006, .007, fs, LACE, 6, 2);

    // ---- arm: flannel sleeve to the wrist, a buttoned cuff, and a big weathered hand ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 12, .95);
    loft([
      A(1.532, 0, .034, .036, .19, .042, one(arm)), A(1.52, 0, .054, .056, .202, .057, one(arm)), A(1.485, 0, .068, .07, .214, .063, one(arm)), A(1.445, 0, .072, .073, .222, .064, one(arm)), A(1.405, .001, .072, .072, .229, .063, one(arm)), A(1.365, .003, .071, .069, .235, .062, one(arm)),
      A(1.325, .005, .071, .067, .24, .061, one(arm)), A(1.285, .005, .068, .065, .247, .06, one(arm)), A(1.25, .003, .065, .064, .253, .058, mix(arm, fore, .15)), A(1.21, 0, .061, .063, .26, .057, mix(arm, fore, .5)), A(1.17, .003, .063, .061, .265, .057, mix(arm, fore, .85)),
      A(1.13, .005, .063, .059, .268, .055, one(fore)), A(1.09, .008, .06, .056, .272, .053, one(fore)), A(1.05, .011, .056, .051, .276, .049, one(fore)), A(1.015, .013, .054, .049, .279, .046, one(fore)),
    ], (p, i, k) => flannel(p, i, k), [true, false]);
    loft([A(1.018, .013, .044, .04, .279, .038, one(fore)), A(1.016, .013, .053, .048, .279, .045, one(fore)), A(.972, .017, .046, .042, .282, .037, one(fore)), A(.969, .017, .036, .033, .282, .029, one(fore))], (p, i, k) => i === 2 ? CHECK[k & 1 ? 1 : 0][0] : HEM, [false, false]);
    if (s > 0) gripHand(b);
    loft([
      A(1.0, .015, .036, .034, .28, .031, one(fore)), A(.955, .018, .034, .032, .283, .029, mix(fore, hand, .5)), A(.925, .026, .042, .038, .293, .026, one(hand)), A(.89, .036, .05, .044, .305, .022, one(hand)), A(.866, .038, .044, .04, .306, .018, one(hand)),
    ], (p, i, k) => fleck(i, k) < 4 ? RUDDY : TAN, [false, false]);
    const finger = (pts, r) => rod(pts.map(([x, y, z]) => [x, y, s * z]), r, one(hand), (p, i, k) => i === 1 ? RUDDY : fleck(i, k) < 3 ? RUDDY : TAN);
    for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .0215; finger([[x, .872, .31], [x, .85, .295], [x, .853, .266], [x, .886, .255]], .0108 - (j === 3 ? .0015 : 0)); }
    finger([[.05, .925, .286], [.08, .912, .272], [.082, .897, .258], [.066, .886, .251]], .0118);
  }

  // ---- neck and head ----
  const hd = one('head');
  loft([ring(1.5, 0, 0, .06, .062, .064, one('chest'), 12), ring(1.57, .004, 0, .062, .064, .064, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .06, .064, .062, hd, 12), ring(1.68, .014, 0, .05, .06, .056, hd, 12)], (p, i, k) => fleck(i, k) < 5 ? RUDDY : TAN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 14, .92);
  loft([
    H(1.598, .05, .03, .034, .03), H(1.608, .042, .058, .056, .05), H(1.632, .03, .075, .078, .064), H(1.66, .024, .081, .092, .071), H(1.69, .02, .083, .104, .075),
    H(1.718, .018, .084, .11, .078), H(1.744, .018, .08, .112, .078), H(1.762, .018, .088, .112, .078), H(1.79, .014, .088, .108, .076), H(1.815, .008, .07, .09, .064),
  ], (p, i, k, n) => front(k, n) >= 4 && p.y > 1.62 ? GREY[fleck(i, k) % 4] : skinAt(fleck(i, k) < 4 ? RUDDY : SKIN));
  // a big red nose, squinting eyes, and brows as bushy as the beard
  bar([[-.004, .034, .012, .01], [.012, .012, .03, .014], [.028, -.003, .024, .021], [.038, -.008, .013, .013]], hd, (p, i, k) => i > 1 ? lerp3(RUDDY, FLUSH, k % 2 ? .7 : .5) : SKIN, [.095, 1.712, 0]);
  for (const s of [1, -1]) {
    blob(-.002, 1.712, s * .083, .02, .031, .011, hd, (p) => p.x > 0 ? RUDDY : SKIN, 7, 3);
    blob(.092, 1.737, s * .034, .012, .0085, .0165, hd, EYE, 6, 3);
    blob(.1025, 1.7365, s * .032, .0045, .0065, .0065, hd, INK, 5, 2);
    loft([[.01, 1.746, .114, .007, .009], [.026, 1.756, .116, .0115, .012], [.046, 1.762, .108, .011, .012], [.066, 1.757, .088, .005, .008]].map(([z, y, x, h, d], i) => ({ c: at(x, y, s * z, hd), pts: [[1, .3], [.5, 1.1 + (i % 2) * .3], [-1, .6], [-1, -.8], [.6, -1]].map(([u, v]) => at(x + u * d, y + v * h, s * z, hd)) })), (p, i, k) => GREY[(i + k) % 2 ? 2 : 0]);
  }
  // the beard: one great bush from ear to ear, in locks, down onto his chest; the moustache drooping over it
  {
    const N = 22, rows = [[1.712, .016, .074, .035, .077], [1.69, .018, .08, .04, .083], [1.665, .022, .09, .045, .09], [1.632, .026, .107, .045, .097], [1.594, .03, .116, .045, .099], [1.556, .036, .115, .045, .092], [1.52, .046, .104, .045, .077], [1.486, .06, .084, .04, .055], [1.458, .078, .055, .03, .03]];
    loft(rows.map(([y, cx, f, bk, w], i) => {
      const R = ring(y, cx, 0, f, bk, w, hd, N), lock = i < 2 ? 0 : .055;
      R.pts.forEach((p, k) => { const a = (k + i * .5) % 2 < 1 ? 1 + lock : 1 - lock * .9; p.x = cx + (p.x - cx) * a; p.z *= a; if (i > 5) p.y += (k % 2 ? .011 : -.013); if (i < 2) p.y -= .022 * clamp((p.x - .05) / .05, 0, 1) * (2 - i) / 2; });
      return R;
    }), (p, i, k) => GREY[[0, 1, 2, 0, 3, 0, 2, 1][(k * 3 + (i >> 1) * 5) % 8]]);
    for (const s of [1, -1]) {
      loft([[.004, 1.679, .112, .013, .014], [.024, 1.677, .121, .0165, .017], [.046, 1.664, .117, .0165, .017], [.065, 1.643, .104, .0135, .015], [.079, 1.617, .091, .0045, .006]].map(([z, y, x, h, d], i) => ({ c: at(x, y, s * z, hd), pts: Array.from({ length: 7 }, (_, k) => { const a = (k + .5) / 7 * TAU, q = k % 2 ? 1.1 : .92; return at(x + Math.cos(a) * d * q, y + Math.sin(a) * h * q, s * z, hd); }) })), (p, i, k) => GREY[(i + k) % 3 ? 2 : 0]);
    }
  }

  // ---- trapper hat: a stitched leather crown, with its fur bill and ear flaps pinned up all round ----
  {
    const CROWN = [[1.752, 1], [1.79, 1.02], [1.825, .985], [1.856, .88], [1.88, .7], [1.896, .44], [1.903, .08]], HF = .118, HB = .121, HW = .094, tilt = (x) => x * .06;
    const level = (y, r) => { const R = ring(y, .006, 0, HF * r, HB * r, HW * r, hd, 20); for (const p of R.pts) p.y += tilt(p.x); return R; };
    loft(CROWN.map(([y, r]) => level(y, r)), (p, i, k) => k % 5 === 4 && i > 1 ? HIDE2 : fleck(i, k) < 3 ? HIDE2 : HIDE, [false, true]);
    const rad = (y) => { let i = 1; while (i < CROWN.length - 1 && CROWN[i][0] < y) i++; const [y0, r0] = CROWN[i - 1], [y1, r1] = CROWN[i]; return r0 + (r1 - r0) * clamp((y - y0) / (y1 - y0), 0, 1); };
    const on = (a, y, off) => { const c = Math.cos(a), q = Math.sin(a), r = rad(y), x = .006 + c * ((c > 0 ? HF : HB) * r + off); return at(x, y + tilt(x), q * (HW * r + off), hd); };
    for (const a of [0, 1, 2, 3, 4].map((v) => v * TAU / 5 + .3)) loft([1.8, 1.825, 1.856, 1.88, 1.896].map((y) => { const c = on(a, y, .001), t = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.003), o = V(Math.cos(a) * .5, .9, Math.sin(a) * .5).multiplyScalar(.003); return { c, pts: [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j]) => { const p = c.clone().addScaledVector(t, i).addScaledVector(o, j); p.s = hd; return p; }) }; }), () => SEWN);   // seams
    // a thick pad of fur against the crown between two angles: `hi(u)` its top edge, u from -1 to 1 across it
    const fur = (a0, a1, lo, hi, thick, n, m) => {
      const P = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * 2 - 1, a = a0 + (a1 - a0) * i / n, top = hi(u), low = lo(u), e = Math.min(1, (1 - Math.abs(u)) * 5 + .35);
        return [on(a, low, -.003), ...Array.from({ length: m + 1 }, (_, j) => { const f = j / m; return on(a, low + (top - low) * f + (j === m ? (i % 2 ? .005 : -.004) : 0), 0).add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(e * thick * (.72 + .5 * Math.sin(f * 2.6)) + ((i + j) % 2 ? .0028 : -.0022) + (HF * (rad(low) - rad(low + (top - low) * f))) * .75)); }), on(a, top - .006, -.003)]; });
      for (const A of P) for (const p of A) p.s = hd;
      for (let i = 1; i <= n; i++) for (let j = 1; j < P[0].length; j++) { const A = P[i - 1], C = P[i], q = A[j].clone().add(C[j]); b.quad(A[j - 1], C[j - 1], C[j], A[j], FUR[[0, 1, 0, 2, 0, 3, 1, 2][(i * 3 + j * 5) % 8]], j === 1 ? V(q.x * .2, -1, q.z * .2) : j === P[0].length - 1 ? V(0, 1, 0) : V(q.x - .012, 0, q.z)); }
      for (const [i, d] of [[0, -1], [n, 1]]) { const A = P[i], a = i ? a1 : a0, out = V(-Math.sin(a) * d, 0, Math.cos(a) * d).multiplyScalar(Math.sign(a1 - a0)); for (let j = 2; j < A.length; j++) b.tri(A[0], A[j - 1], A[j], FUR[1], out); }
    };
    fur(-.74, .74, () => 1.762, (u) => 1.866 - .02 * u ** 4, .02, 12, 4);                       // the bill, turned up over his forehead
    for (const s of [1, -1]) {
      fur(s * .84, s * 2.28, () => 1.758, (u) => 1.884 - .034 * Math.abs(u) ** 3, .019, 12, 4);   // an ear flap, folded up
      const q = on(s * 1.56, 1.87, .03); blob(q.x, q.y, q.z, .0075, .0075, .005, hd, BRASS, 8, 2);
      rod([[q.x, q.y, q.z], [.004, 1.904, s * .055], [.004, 1.914, s * .012]], .0035, hd, () => SEWN, 4);   // its string, tied on top
      rod([[.004, 1.914, s * .004], [.022, 1.924, s * .024], [.004, 1.917, s * .034], [-.004, 1.914, s * .014], [.004, 1.914, s * .004]], .0035, hd, () => SEWN, 4);
    }
    fur(2.38, TAU - 2.38, () => 1.722, () => 1.79, .017, 12, 3);                                  // and the fur round the back
    blob(.004, 1.914, 0, .007, .006, .007, hd, SEWN, 6, 2);
    const q = on(0, 1.85, .034); blob(q.x, q.y, q.z, .005, .008, .008, hd, BRASS, 8, 2);          // the snap that holds the bill
  }

  gunInto(b, one('tool'), GRIP);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// The right hand for aiming, its fingers laid round the gun (points are in the gun's space, from its grip) and carried back to the rest pose
function gripHand(b) {
  const { ring, loft, rod } = sculptor(b), hand = one('gripR'), [wx, wy, wz] = [.018, .955, .282], skin = (p, i, k) => fleck(i, k) < 4 ? RUDDY : TAN;
  const R = (y, x, f, bk, z, w, sk = hand) => ring(y, wx + x, wz + z, f, bk, w, sk, 12, .9);
  loft([R(wy + .045, -.003, .034, .032, -.002, .03, one('foreR')), R(wy + .012, 0, .034, .032, 0, .029, mix('foreR', 'gripR', .7)), R(wy - .012, .001, .035, .034, 0, .027), R(wy - .036, .001, .041, .038, 0, .0245), R(wy - .062, 0, .044, .041, .001, .021), R(wy - .084, 0, .043, .042, .001, .018), R(wy - .098, 0, .036, .037, -.002, .012)], skin, [false, true]);
  const lay = (pts, r) => rod(pts.map((p) => HOLDING.rest(...p)), r, hand, (p, i, k) => i === 1 || fleck(i, k) < 3 ? RUDDY : TAN, 7);
  lay([[-.002, .02, .04], [.024, .017, .043], [.06, -.002, .037], [.088, -.019, .023], [.103, -.026, .003], [.106, -.026, -.009]], [.01, .0125, .0115, .0105, .0095, .007]);   // on the trigger
  lay([[-.008, .003, .042], [.018, .001, .045], [.041, -.02, .038], [.048, -.033, .014], [.045, -.031, -.012], [.037, -.013, -.028], [.031, -.001, -.029]], [.01, .0125, .012, .0115, .0112, .0105, .008]);
  lay([[-.014, -.014, .042], [.008, -.015, .044], [.025, -.032, .034], [.028, -.037, .01], [.024, -.033, -.014], [.017, -.014, -.027], [.012, -.003, -.027]], [.01, .012, .0115, .011, .0108, .01, .0078]);
  lay([[-.02, -.03, .04], [-.004, -.031, .04], [.007, -.042, .026], [.008, -.041, .004], [.004, -.034, -.015], [-.001, -.018, -.025]], [.009, .0108, .0105, .01, .0095, .0072]);
  lay([[-.066, -.02, .044], [-.05, .008, .036], [-.034, .026, .018], [-.014, .033, -.002], [.01, .029, -.022], [.032, .018, -.031], [.041, .013, -.031]], [.02, .021, .0175, .0145, .013, .0115, .0085]);   // the thumb
}

// A side-by-side double-barrelled shotgun along +X from the wrist of its stock.
function gunInto(b, s, [ox, oy, oz]) {
  const { bar, blob, rod } = sculptor(b), at = [ox, oy, oz], P = (pts) => pts.map(([x, y, z]) => [ox + x, oy + y, oz + z]);
  const wood = (p, i, k) => fleck(i, k) < 4 ? WOOD2 : patch(V(p.x * .4, p.y * 3, p.z * 3), 4) > .7 ? WOOD3 : WOOD;
  bar([[-.337, -.062, .058, .019], [-.325, -.061, .061, .0215], [-.24, -.046, .05, .021], [-.14, -.026, .035, .0185], [-.06, -.01, .0225, .0165], [0, 0, .0195, .016], [.05, .006, .025, .019], [.075, .008, .027, .0205]], s, wood, at);
  bar([[-.35, -.063, .057, .018], [-.336, -.063, .059, .0195]], s, () => INK, at);                                                 // butt plate
  bar([[.07, .01, .028, .0215], [.085, .011, .0305, .0235], [.15, .013, .0315, .0245], [.165, .013, .0295, .0235]], s, (p, i, k) => k % 4 === 1 ? STEEL2 : STEEL, at);   // the action
  for (const d of [1, -1]) {
    const z = d * .0125;
    rod(P([[.16, .024, z], [.2, .024, z], [.46, .024, z], [.728, .024, z], [.733, .024, z]]), [.0145, .0138, .0125, .012, .012], s, (p, i, k) => k % 4 ? BLUED : STEEL2, 10);
    rod(P([[.731, .024, z], [.7355, .024, z]]), .0082, s, () => INK, 8);                                                             // the bores
    rod(P([[.1, .036, z * 1.2], [.09, .056, z * 1.25], [.074, .064, z * 1.25]]), [.006, .0055, .004], s, () => STEEL2, 5);          // hammers
    b.quad(...P([[.09, .002, d * .0275], [.145, .002, d * .0275], [.145, .022, d * .0275], [.09, .022, d * .0275]]).map(([x, y, z]) => { const p = V(x, y, z); p.s = s; return p; }), BRASS2, V(0, 0, d));   // side plates
    rod(P([[.098 + d * .012, -.014, 0], [.1 + d * .012, -.032, 0], [.107 + d * .012, -.041, 0]]), .003, s, () => STEEL, 4);         // two triggers
  }
  bar([[.2, .0395, .0025, .0035], [.725, .0385, .0025, .0035]], s, () => STEEL2, at);                                                // rib
  blob(ox + .72, oy + .043, oz, .004, .004, .004, s, BRASS, 6, 2);
  bar([[.17, .001, .013, .02], [.185, -.001, .018, .0235], [.3, 0, .0175, .0235], [.39, .003, .0125, .021], [.405, .006, .007, .016]], s, wood, at);   // fore-end
  rod(P([[.06, -.018, 0], [.07, -.045, 0], [.1, -.056, 0], [.135, -.049, 0], [.15, -.017, 0]]), .0035, s, () => STEEL2, 5);
}
export const MUZZLE = V(.75, .024, 0);   // from his fist, along the gun

// ---- animation ----
export const THROW = { time: 1.35, release: .52, reload: 0 };   // seconds: the whole shot, and the gun going off
export const STRIDE = { walk: 1.24, run: 2.45 };                // metres covered by one full cycle (two steps)

// how he carries the gun: across his chest, muzzle up; at the ready; on his shoulder; and up to his cheek to fire (see takeHold)
const PORT = { grasped: 0, g: [.215, 1.09, .17], yaw: 1.1, pitch: .72, fore: .25, left: 1, poleR: [-.5, -.7, .5], poleL: [-.3, -.9, -.4] };
const READY = { grasped: 0, g: [.24, 1.15, .11], yaw: .78, pitch: .1, fore: .25, left: 1, poleR: [-.5, -.7, .5], poleL: [-.2, -.9, -.4] };
const SLOPE = { grasped: 0, g: [.215, 1.2, .245], yaw: .06, pitch: 2.16, fore: .25, left: 0, poleR: [-.5, -.8, .35], poleL: [-.5, -.8, -.2] };
const AIM = { grasped: 1, g: [.285, 1.43, -.03], yaw: .8, pitch: 0, fore: .25, left: 1, poleR: [-.2, -.75, .6], poleL: [-.1, -.95, -.2] };
const FIRE = [
  { t: .3, ...AIM, chest: [0, -.8, -.06], head: [.16, .72, -.06], hipsY: -.35, step: 1 },
  { t: .52, ...AIM, chest: [0, -.8, -.1], head: [.2, .74, -.06], hipsY: -.35, step: 1 },
  { t: .6, ...AIM, g: [.215, 1.465, .035], pitch: .42, chest: [0, -.9, .13], head: [.1, .74, -.02], hipsY: -.38, step: 1 },   // both barrels: it kicks like a mule
  { t: .84, ...AIM, g: [.275, 1.42, -.02], pitch: .06, chest: [0, -.8, -.04], head: [.12, .7, -.02], hipsY: -.35, step: 1 },
  { t: 1.35, ...READY, chest: [0, -.55, -.06], head: [0, .5, 0], hipsY: -.25, step: .8 },
];
const HOLD = Object.keys(PORT);

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing seconds or -1, alert 0..1 }.
// Idle breathes, shifts his weight, looks about and strokes his beard now and then; he walks with the gun on his shoulder.
export function poseBumpkin(m, u, how) {
  const { t, moving, run, throwing = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run;
  const breath = Math.sin(t * (1.7 + alert * 2)), sway = Math.sin(t * .75), look = Math.sin(t * .4) * Math.sin(t * .27 + 1);
  const muse = ease((Math.sin(t * .62 - 1) - .5) / .3) * still * (1 - alert), rub = Math.sin(t * 4.5) * .03;
  const ready = alert * still, hold = {};
  for (const n of HOLD) hold[n] = blendVal(blendVal(PORT[n], SLOPE[n], ease(w * 1.2)), READY[n], ready);
  hold.grasp = HOLDING;
  hold.left *= 1 - muse;
  hold.free = blendVal([.03 + .19 * c * w, .985 + .05 * c * c * w, -.285], [.17, 1.445 + rub, -.075], muse);
  hold.g = [hold.g[0] + .02 * c * r, hold.g[1] + .006 * breath * still + .022 * Math.sin(2 * TAU * cycle) * r, hold.g[2] + .025 * c * r];
  hold.pitch += .1 * c * r;
  const pose = {
    armR: [0, 0], foreR: 0, handR: 0, armL: [0, 0], foreL: 0,
    chest: [.025 * sway * still, -(w * .07 + r * .16) * c - .5 * ready, -.03 * w - .22 * r - still * (.01 + .07 * alert) + .012 * breath],
    head: [.03 * muse, (w * .06 + r * .14) * c + .5 * look * still * (1 - alert) + .45 * ready, .02 * w + .16 * r + .03 * alert - .05 * muse],
    hipsY: (w * .09 + r * .14) * c - .2 * ready, step: .1 * still + .6 * ready,
  };
  if (throwing >= 0) {
    const k = ease(throwing / .26) * (1 - ease((throwing - THROW.time + .22) / .22)), T = keyed(FIRE, Math.max(throwing, FIRE[0].t));
    for (const n of ['chest', 'head', 'hipsY', 'step']) pose[n] = blendVal(pose[n], T[n], k);
    for (const n of HOLD) hold[n] = blendVal(hold[n], T[n], k);
  }
  pose.hold = hold;
  bend(m, u, pose, { cycle, w, r, alert, still, moving, stride: STRIDE });
}
