// Trailer Trash: he hangs about outside his trailer, throws beer cans at the storm, and belches a cloud of gas at it if it comes close.
// This file has his shape and his animations (the skeleton is in people.js); what he does is moveGuard() and updateGas() in main.js,
// with its numbers in TRAILERTRASH (config.js).
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, tailor, trousers, legFrom, seatShare, blendVal, keyed, bend } from './people.js';

const [TAN, TAN2, TAN3, FLUSH] = [0xb9764c, 0xa8683f, 0x955a35, 0xb8503c].map(hue);
const [HAIR, HAIR2, HAIR3, ROOT] = [0xe0b95a, 0xc99d42, 0xf0d282, 0xa67c34].map(hue);
const [TASH, TASH2, CHEST, CHEST2] = [0xdcb04e, 0xb98b38, 0x7d5426, 0xa87c3a].map(hue);
const [EYE, INK, TEETH] = [0xf2e9d6, 0x17120f, 0xe2d6b4].map(hue);
const [TANK, TANK2, HEM, STAIN, MUSTARD] = [0xe2dccb, 0xd2cbb6, 0xb9b098, 0x8f7a50, 0xb98a2e].map(hue);
const GREEN = [0x2f8048, 0x29733f, 0x236537, 0x1b4f2b].map(hue);
const [YELLOW, YELLOW2, CORD] = [0xf4c531, 0xe0b024, 0xe9e4d4].map(hue);
const [SHOE, SHOE2, SCUFF, BLACK, SOLE] = [0xd8d1bd, 0xc3baa2, 0x7d6d50, 0x1b1a1c, 0xa79d86].map(hue);
const [GOLD, GOLD2] = [0xf2c14a, 0xc8922a].map(hue);
const [SILVER, SILVER2, RED, RED2] = [0xd5dadd, 0xa9b0b5, 0xcf2420, 0xab1a18].map(hue);
const [PINK, PINK2, FRAME] = [0xff3d9a, 0xd92478, 0x1a1a20].map(hue), SHEEN = [0x2a3fd0, 0x1f9fe0, 0x2fd6b0, 0xf5c33a, 0xf0612e].map(hue);
const [HEART, SHAFT] = [0xd4202a, 0x2a2430].map(hue);

// his trunk: thin in the chest, with a beer belly hanging over his waistband: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .116, .12, .186, .88], [.89, .004, .13, .14, .197, .86], [.95, .004, .142, .144, .196, .85], [.99, .006, .162, .138, .194, .86], [1.04, .01, .202, .13, .196, .88],
  [1.1, .012, .232, .127, .202, .9], [1.17, .012, .242, .127, .206, .9], [1.235, .012, .222, .131, .207, .88], [1.3, .01, .187, .138, .211, .84], [1.37, .008, .162, .144, .215, .82], [1.43, .004, .143, .144, .216, .82],
  [1.485, 0, .116, .13, .206, .84], [1.527, 0, .09, .105, .174, .9], [1.556, .002, .07, .08, .096, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
// the seat of his sweatpants goes with each leg, more so lower down and further out
const seatAt = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };

// his arms, shoulder to wrist: [height, middle, front, back, out, half width]
const ARM = [[1.531, 0, .032, .034, .19, .038], [1.517, 0, .049, .051, .2, .051], [1.482, 0, .061, .063, .211, .057], [1.432, 0, .064, .065, .222, .057], [1.352, .003, .06, .061, .236, .055], [1.3, .004, .057, .057, .245, .052],
  [1.25, .003, .051, .053, .253, .048], [1.2, .001, .047, .05, .262, .046], [1.15, .004, .051, .049, .266, .047], [1.1, .007, .054, .051, .27, .048], [1.045, .011, .048, .045, .275, .043], [.99, .015, .037, .035, .28, .033], [.955, .018, .033, .031, .283, .028]];

const tank = (p) => {   // sweat, dust and dinner
  const d = .5 * patch(V(p.x * 1.4, p.y * 1.3, p.z * 1.4), 4) + .4 * patch(p, 8);
  const c = lerp3(TANK, STAIN, clamp((d - .27) * 2.1 + .8 * near(p, .2, 1.1, .02, .16) + .5 * near(p, .02, 1.33, Math.sign(p.z) * .2, .12), 0, .85));
  return lerp3(c, MUSTARD, clamp(1.6 * near(p, .235, 1.21, -.055, .045) + 1.3 * near(p, .2, 1.28, -.035, .03), 0, .8));
};
const sweats = (p, i, k) => { const d = .5 * patch(p, 5) + .5 * patch(V(p.x * 1.6, p.y * 1.5, p.z * 1.6), 2); return lerp3(GREEN[fleck(i, k) < 4 ? 1 : 0], GREEN[3], clamp((d - .45) * 1.2 + .5 * near(p, .11, .5, Math.sign(p.z) * .1, .1), 0, .75)); };
const tanned = (p, i, k) => fleck(i, k) < 4 ? TAN2 : TAN;
const shoe = (p, i, k) => lerp3(fleck(i, k) < 4 ? SHOE2 : SHOE, SCUFF, clamp((patch(V(p.x * 2, p.y * 2, p.z * 2), 6) - .33) * 2 + (.055 - p.y) * 9, 0, .8));

export function trailertrashGeometry() {
  let pants = null;
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b), { on } = tailor(b, TRUNK, seatAt, HEM, () => pants);
  const box = (c, u, v, s) => ({ c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(v, j); p.s = s; return p; }) });
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const row = (y) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++; const A = TRUNK[i - 1], C = TRUNK[i], k = (y - A[0]) / (C[0] - A[0]); return A.map((v, j) => v + (C[j] - v) * k); };
  const shell = (y, off, n = 16) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f + off, bk + off, w + off, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };

  // ---- bare skin: a strip of belly under the shirt, and the chest, shoulders and back above it ----
  loft([shell(.975, 0), shell(1.04, 0), shell(1.08, 0)], tanned, [false, false]);
  loft([shell(1.21, 0), shell(1.25, 0), shell(1.32, 0), ...TRUNK.slice(10).map(([y, cx, f, bk, w, sq]) => ring(y, cx, 0, f, bk, w, boneAt(y), 16, sq))], tanned, [false, true]);

  // ---- tank top: stretched over the belly, a low scoop front and back, and two straps ----
  const rim = (y, off) => { const R = shell(y, off, 18), w = Math.max(...R.pts.map((p) => p.z)); for (const p of R.pts) p.y -= .075 * clamp((Math.abs(p.z) / w - .84) / .16, 0, 1); return R; };
  loft([shell(1.052, .003, 18), shell(1.054, .012, 18), shell(1.072, .012, 18), shell(1.1, .01, 18), shell(1.17, .009, 18), shell(1.235, .009, 18), shell(1.3, .009, 18), rim(1.345, .009), rim(1.347, .001)],
    (p, i, k) => i < 3 || i === 8 ? HEM : tank, [false, false]);
  // each strap is one band from the front of the shirt over the shoulder to the back, lying on him all the way, with a sewn edge
  const inside = (x, y, z) => { if (y > 1.556) return false; const [, cx, f, bk, w, sq] = row(y), n = 2 / sq; return Math.abs((x - cx) / (x > cx ? f : bk)) ** n + Math.abs(z / w) ** n < 1; };
  const over = (a, z, off) => { let d = .02; const c = Math.cos(a), q = Math.sin(a); while (d < .2 && inside(c * d, 1.46 + q * d, z)) d += .001; return at(c * (d + off), 1.46 + q * (d + off), z, one('chest')); };
  const UP = [[1.337, .012, .19], [1.352, .036, .18], [1.37, .056, .168], [1.392, .071, .157], [1.418, .081, .149], [1.442, .086, .145]], TURN = 12;
  for (const s of [1, -1]) {
    const lay = (off) => {
      const across = (z0, z1, f) => [0, .1, .37, .63, .9, 1].map((k) => f(s * (z0 + (z1 - z0) * k), k === 0 || k === 1 ? off - .003 : off));
      const side = (d) => UP.map(([y, z0, z1]) => across(z0, z1, (z, o) => { const p = on(y, z, d, o); p.s = boneAt(y); return p; }));
      const top = Array.from({ length: TURN + 1 }, (_, i) => { const a = i / TURN * Math.PI, k = Math.sin(a); return across(.087 + .006 * k, .144 - .008 * k, (z, o) => over(a, z, o)); });
      return [...side(1), ...top, ...side(-1).reverse()];
    };
    const P = lay(.0105), I = lay(.001), R = P.length - 1, mid = V(0, 1.4, 0);
    for (let i = 1; i <= R; i++) {
      for (let j = 1; j < 6; j++) { const c = P[i][j].clone().add(P[i - 1][j - 1]).multiplyScalar(.5).sub(mid).setZ(0); b.quad(P[i - 1][j - 1], P[i - 1][j], P[i][j], P[i][j - 1], j === 1 || j === 5 ? HEM : tank(P[i][j]), c); }
      for (const [j, q] of [[0, -1], [5, 1]]) b.quad(P[i - 1][j], P[i][j], I[i][j], I[i - 1][j], HEM, V(0, 0, q * s));
    }
  }

  // ---- a bit of chest hair: short curls in the middle of his chest, thinning out to the sides ----
  for (let i = 0; i < 74; i++) {
    const n = (k) => { const v = Math.sin(i * 12.99 + k * 78.2) * 43758.5; return v - Math.floor(v); };
    const y = 1.352 + .098 * n(1), z = (n(2) + n(3) - 1) * (.03 + .035 * (y - 1.352) / .098), t = (n(4) - .5) * 1.1 - z * 14, l = .02 + .012 * n(5), w = .0016;
    const c = Math.cos(t), q = Math.sin(t), p = (a, e, o) => on(y - c * a + q * e, z + q * a + c * e, 1, o);
    b.quad(p(0, -w, .0015), p(0, w, .0015), p(l * .6, w, .006), p(l * .6, -w, .006), i % 3 ? CHEST : CHEST2, V(1, 0, 0));
    b.tri(p(l * .6, -w, .006), p(l * .6, w, .006), p(l, w * 3.2, .003), i % 3 ? CHEST : CHEST2, V(1, 0, 0));
  }

  // ---- the gold chain: loose round the neck, hanging down onto his chest ----
  {
    const N = 30, P = Array.from({ length: N }, (_, j) => {
      const a = j / N * TAU, co = Math.cos(a), si = Math.sin(a), z = si * .088;
      if (co > .12) { const p = on(1.395 + .135 * (1 - co) ** 1.3, z, 1, .007); return p; }
      return at(co * .09 - .004, 1.553 + .012 * -co, z, one('chest'));
    });
    for (let j = 0; j < N; j++) { const q = P[j], r = P[(j + 1) % N]; rod([q, q.clone().lerp(r, .5), r].map((v) => [v.x, v.y, v.z]), j % 2 ? [.0032, .0062, .0032] : [.0032, .005, .0032], one('chest'), () => j % 2 ? GOLD : GOLD2, 4); }
  }

  // ---- sweatpants: an elastic waistband under the belly, a drawstring, and a yellow stripe down each side ----
  loft([shell(.976, .008), shell(.978, .017), shell(1.01, .014), shell(1.013, .002)], (p, i, k) => i === 2 ? (k % 2 ? GREEN[2] : GREEN[1]) : GREEN[3], [false, false]);
  // (seat and legs in one piece: baggy, and gathered at the ankle)
  const legRows = (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S; return legFrom([
    [.81, .004, .128, .138, .106, one(thigh), .109], [.7, .006, .12, .124, .104, one(thigh), .107],
    [.6, .007, .112, .111, .1, mix(thigh, shin, .15), .102], [.555, .012, .114, .102, .099, mix(thigh, shin, .35), .102], [.515, .014, .113, .097, .098, mix(thigh, shin, .55), .102], [.465, .007, .106, .103, .097, mix(thigh, shin, .85), .102],
    [.38, 0, .101, .112, .098, one(shin), .104], [.28, 0, .1, .111, .1, one(shin), .108], [.215, .002, .105, .114, .104, one(shin), .111], [.175, .002, .108, .116, .106, mix(shin, foot, .12), .112], [.14, .002, .09, .096, .088, mix(shin, foot, .2), .11],
    [.155, .002, .05, .054, .052, mix(shin, foot, .2), .109]], .775, one(thigh)); };
  pants = trousers(b, { hips: [.977, .95, .925, .9], hip: (y) => { const [, cx, f, bk, w, sq] = row(y); return [y, cx, f + .011, bk + .011, w + .011, sq]; }, seat: seatAt, under: .065, cap: true, leg: legRows,
    hipPaint: (p, i, k) => (q) => sweats(q, 1, 1), legPaint: (p, i, k, n, s) => i > 15 ? GREEN[3] : (q) => i < 8 ? sweats(q, 1, 1) : sweats(q, i + (s > 0 ? 3 : 8), k) });
  for (const s of [1, -1]) rod([[0, .004], [.993, .012], [.95, .02], [.905, s > 0 ? .03 : .018]].slice(1).map(([y, z]) => { const p = on(y, s * z, 1, y > .977 ? .021 : .0085); return [p.x, p.y, p.z]; }), [.0042, .0036, .0042], one('hips'), () => CORD, 4);

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- the stripe down his leg ----
    const LEG = legRows(s);
    const seam = [...[1.008, .979].map((y) => { const [, cx, , , w] = row(y); return [-.021, 0, .021].map((d) => at(cx + d, y, s * (w + (d ? .0165 : .02)), seatAt(y, s * w))); }), ...[.972, .95, .925, .9, .88, .86, .84, .82, .8, .78].map((y) => [-.021, 0, .021].map((d) => pants.beside(.004 + d, y, s, d ? .003 : .0045))), ...LEG.slice(1, 10).map(([y, x, , , w, sk, z]) => [-.021, 0, .021].map((d) => at(x + d, y, s * (z + w + (d ? .0035 : .007)), sk)))];
    for (let i = 1; i < seam.length; i++) for (const j of [0, 1]) b.quad(seam[i - 1][j], seam[i - 1][j + 1], seam[i][j + 1], seam[i][j], fleck(i, j) < 4 ? YELLOW2 : YELLOW, V(0, 0, s));

    // ---- 1980s tennis shoe: grubby white leather with a black slash, laces, and a thick pale sole ----
    const fz = s * .108, fs = one(foot);
    loft([ring(.2, 0, fz, .043, .047, .042, mix(shin, foot, .3), 10), ring(.1, .002, fz, .047, .05, .043, mix(shin, foot, .8), 10)], (p, i, k) => k % 2 ? SHOE : SHOE2, [false, false]);   // his sock
    bar([[-.073, .064, .034, .032], [-.056, .073, .046, .047], [-.01, .08, .054, .05], [.035, .077, .05, .05], [.08, .068, .041, .052], [.13, .058, .031, .056], [.175, .052, .025, .055], [.208, .047, .019, .045], [.226, .043, .012, .028]], fs, (p, i, k) => (q) => shoe(q, i, k), [0, 0, fz]);
    bar([[-.082, .034, .008, .034], [-.066, .034, .008, .052], [0, .034, .008, .0545], [.08, .034, .008, .0565], [.13, .034, .008, .06], [.178, .034, .008, .0595], [.212, .034, .008, .05], [.234, .034, .008, .032]], fs, (p, i, k) => k % 3 ? SHOE2 : SHOE, [0, 0, fz]);
    bar([[-.08, .013, .013, .033], [-.064, .013, .013, .0505], [0, .013, .013, .053], [.08, .013, .013, .055], [.13, .013, .013, .0585], [.177, .013, .013, .058], [.21, .013, .013, .0485], [.231, .015, .011, .03]], fs, () => SOLE, [0, 0, fz]);
    for (const d of [1, -1]) {
      const q = (x, y) => at(x, y, fz + d * .0565, fs);
      b.quad(q(.058, .045), q(.09, .045), q(.03, .104), q(-.002, .104), BLACK, V(0, 0, d));   // the slash
      b.quad(at(-.077, .05, fz + d * .02, fs), at(-.077, .05, fz, fs), at(-.077, .09, fz, fs), at(-.077, .09, fz + d * .02, fs), BLACK, V(-1, 0, 0));   // and a tab at the heel
    }
    const top = (x) => x < .08 ? .127 - (x - .035) * .4 : .109 - (x - .08) * .4, tie = (pts, r = .003) => rod(pts.map(([x, h, z]) => [x, top(x) + h, fz + z]), r, fs, () => CORD, 3);
    for (let j = 0; j < 4; j++) tie([[.128 - j * .018, .0005, -.024], [.128 - j * .018, .005, 0], [.128 - j * .018, .0005, .024]]);
    for (const d of [1, -1]) tie([[.066, .005, 0], [.074, .013, d * .02], [.062, .01, d * .034], [.057, .006, d * .018], [.066, .005, 0]]);

    // ---- arm: bare ----
    const bones = (y) => y > 1.27 ? one(arm) : y > 1.24 ? mix(arm, fore, .15) : y > 1.19 ? mix(arm, fore, .5) : y > 1.14 ? mix(arm, fore, .85) : y > .97 ? one(fore) : mix(fore, hand, .5);
    loft([...ARM.map(([y, x, f, bk, z, w]) => ring(y, x, s * z, f, bk, w, bones(y), 12, .95)), ring(.925, .026, s * .293, .042, .038, .026, one(hand), 12, .95), ring(.89, .036, s * .305, .05, .044, .022, one(hand), 12, .95), ring(.866, .038, s * .306, .044, .04, .018, one(hand), 12, .95)],
      tanned, [true, false]);
    const finger = (pts, r) => rod(pts.map(([x, y, z]) => [x, y, s * z]), r, one(hand), (p, i, k) => i === 1 ? TAN2 : fleck(i, k) < 3 ? TAN3 : TAN);
    for (let j = 0; j < 4; j++) {
      const x = GRIP[0] + (1.5 - j) * .0215, r = .0105 - (j === 3 ? .0015 : 0);
      finger(s > 0 ? [[x, .872, .308], [x, .836, .313], [x, .801, .288], [x, .796, .256]] : [[x, .872, .31], [x, .842, .3], [x, .826, .28], [x, .838, .262]], r);   // (the right hand is wrapped round a can)
    }
    finger(s > 0 ? [[.045, .925, .282], [.062, .895, .244], [.062, .863, .22], [.058, .834, .218]] : [[.05, .925, .286], [.078, .9, .272], [.08, .872, .264], [.07, .853, .26]], .0115);

    // ---- tattoos, inked onto the upper arm: points are [round, up] in centimetres from the middle of its outside ----
    const Y0 = 1.392, round = (u) => Math.PI / 2 - .3 - u * .01 / .06, inked = ([u, v], off) => {
      const y = Y0 + v * .01; let i = 1; while (i < ARM.length - 1 && ARM[i][0] > y) i++;
      const A = ARM[i - 1], C = ARM[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, x, f, bk, z, w] = A.map((q, j) => q + (C[j] - q) * k), a = round(u);
      // (on the flat between two of the arm's twelve corners, as ring() sets them)
      const g = a / TAU * 12 - .5, n = Math.floor(g), [P, Q] = [n, n + 1].map((j) => { const h = (j + .5) / 12 * TAU, pw = (q) => Math.sign(q) * Math.abs(q) ** .95, co = pw(Math.cos(h)), si = pw(Math.sin(h)); return [co * (co > 0 ? f : bk), si * w]; });
      return at(x + P[0] + (Q[0] - P[0]) * (g - n) + Math.cos(a) * off, y, s * (z + P[1] + (Q[1] - P[1]) * (g - n) + Math.sin(a) * off), one(arm));
    };
    const ink = (line, off, tone) => {
      const flat = line.map(([x, y]) => new THREE.Vector2(x, y));
      const cut = (p, q, r, n) => {
        const e = [[p, q, r], [q, r, p], [r, p, q]].sort((a, c) => c[0].distanceTo(c[1]) - a[0].distanceTo(a[1]))[0];
        if (n && e[0].distanceTo(e[1]) > 1.9) { const m = e[0].clone().add(e[1]).multiplyScalar(.5); cut(e[0], m, e[2], n - 1); cut(m, e[1], e[2], n - 1); } else b.tri(...[p, q, r].map((v) => inked([v.x, v.y], off)), tone, V(Math.cos(round((p.x + q.x + r.x) / 3)), 0, s * Math.sin(round((p.x + q.x + r.x) / 3))));
      };
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) cut(flat[i], flat[j], flat[k], 5);
    };
    if (s < 0) {   // left: a red heart, an arrow through it on the slant
      const heart = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU, q = Math.sin(a); return [16 * q ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]; });
      ink(heart.map(([x, y]) => [x * .215, y * .215 + .2]), .0035, SHAFT); ink(heart.map(([x, y]) => [x * .178, y * .178 + .2]), .0065, HEART);
      const along = (a, w) => { const c = Math.cos(.62), q = Math.sin(.62); return [a * c - w * q, a * q + w * c + .2]; };
      for (const [a0, a1] of [[-5.4, -1.5], [1.5, 4.6]]) ink([along(a0, -.2), along(a1, -.2), along(a1, .2), along(a0, .2)], .0095, SHAFT);
      ink([along(4.3, -1), along(6.2, 0), along(4.3, 1), along(4.7, 0)], .0095, SHAFT);
      for (const w of [1, -1]) for (const a of [-5.6, -4.8]) ink([along(a, w * .15), along(a + .55, w * .15), along(a - .25, w * 1.15), along(a - .8, w * 1.15)], .0095, SHAFT);
    } else {   // right: a black tribal band right round the arm: fangs crossing over a strand that loops from one to the next
      const TURNS = 4, STEP = TAU * 6 / TURNS, curve = (pts) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints((pts.length - 1) * 2);
      const blades = [   // each from tip to tip along its upper edge, and back along its lower one
        [[[-2.5, 3.2], [-1.6, 1.75], [-.4, .85], [.9, .35], [2.6, -.4], [5.1, -2]], [[5.1, -2], [3.1, -2.45], [1, -2.3], [-.8, -1.35], [-2, .5], [-2.5, 3.2]]],   // the fang
        [[[-1.9, 1.7], [-1, 2.75], [.6, 3.4], [2.8, 3.25]], [[2.8, 3.25], [1.2, 2.45], [-.1, 1.75], [-1, .9], [-1.9, 1.7]]],   // the crescent behind it
        [[[-.5, .1], [.6, .75], [1.8, 1.3], [2.8, 2], [3.5, 2.85], [4.4, 3.4], [6, 3.5]], [[6, 3.5], [5.2, 2.6], [4.7, 1.2], [3.9, .1], [2.6, -.65], [.9, -1], [-.5, .1]]],   // the strand, rising to a hooked spike
        [[[3.2, 1.7], [5.1, 2.1], [6.9, 1.4], [8.6, -.2]], [[8.6, -.2], [7, -.1], [5.8, .55], [4.4, .6], [3.2, 1.7]]],   // looping over to the next fang
        [[[3.3, .6], [4.9, -.2], [6.2, -1.05], [8.2, -1.25], [10.2, -1.3]], [[10.2, -1.3], [8.4, -2.75], [6.1, -2.5], [4.3, -1.3], [3.3, .6]]],   // and under
      ];
      for (let n = 0; n < TURNS; n++) blades.forEach(([up, down], k) => ink([...curve(up).slice(0, -1), ...curve(down).slice(0, -1)].map((p) => [p.x + n * STEP - 3, p.y]), .0035 + k * .0008, INK));
    }
  }

  // ---- neck and head: tanned, flushed in the nose and cheeks, stubbled ----
  loft([ring(1.5, 0, 0, .058, .06, .061, one('chest'), 12), ring(1.57, .004, 0, .062, .064, .063, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .062, .064, .063, one('head'), 12), ring(1.68, .014, 0, .05, .06, .056, one('head'), 12)], tanned, [false, false]);
  const hd = one('head'), H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 16, .93);
  loft([
    H(1.594, .046, .032, .036, .034), H(1.606, .04, .058, .058, .054), H(1.63, .03, .077, .078, .068), H(1.658, .024, .082, .092, .075), H(1.688, .02, .084, .104, .078),
    H(1.718, .018, .084, .11, .079), H(1.744, .018, .08, .112, .078), H(1.764, .018, .088, .112, .078), H(1.79, .014, .088, .108, .076), H(1.815, .008, .072, .09, .064),
  ], (p, i, k, n) => {
    const m = front(k, n), base = p.y < 1.67 && m < 6 ? TAN3 : fleck(i, k) < 4 ? TAN2 : TAN;
    if (m >= 5 && p.y > 1.7) return ROOT;
    return (q) => lerp3(base, FLUSH, clamp(1.1 * near(q, .09, 1.692, Math.sign(q.z) * .05, .042), 0, .6));
  });
  bar([[-.004, .028, .012, .009], [.01, .01, .028, .012], [.022, -.003, .02, .016]], hd, (p, i, k) => fleck(i, k) < 4 ? TAN2 : TAN, [.093, 1.708, 0]);
  blob(.12, 1.7, 0, .0165, .0145, .018, hd, (p, i, k) => lerp3(TAN, FLUSH, fleck(i, k) < 5 ? .7 : .5), 8, 4);
  for (const s of [1, -1]) {
    blob(-.002, 1.708, s * .086, .02, .031, .011, hd, (p) => p.x > 0 ? TAN2 : TAN, 8, 4);   // ears
    // bleary, narrowed eyes under heavy lids and a scowl
    blob(.093, 1.735, s * .0355, .0125, .0105, .0175, hd, EYE, 8, 4);
    blob(.1045, 1.734, s * .0325, .0035, .006, .006, hd, INK, 6, 2);
    loft([[.0165, 1.7395, .101], [.036, 1.7445, .101], [.056, 1.7455, .0915]].map(([z, y, x]) => { const c = at(x, y, s * z, hd); return box(c, V(.009, 0, 0), V(0, .0055, 0), hd); }), () => TAN3);
    loft([[.01, 1.7515, .1095], [.022, 1.7565, .11], [.044, 1.765, .105], [.064, 1.7655, .09]].map(([z, y, x], i) => { const c = at(x + .003, y, s * z, hd); return box(c, V(.0085, 0, 0), V(0, [.006, .008, .0065, .0035][i], 0), hd); }), () => TASH2);
    // the moustache's half: thick under the nose, drooping past the corner of his mouth
    loft([[0, 1.6765, .111, .009], [.014, 1.677, .1105, .0115], [.028, 1.6715, .106, .0115], [.039, 1.659, .0985, .01], [.0435, 1.642, .092, .0065], [.0435, 1.631, .088, .002]].map(([z, y, x, h]) => { const c = at(x, y, s * z, hd); return box(c, V(.011, 0, 0), z > .035 ? V(0, h * .5, s * h) : V(0, h, 0), hd); }), (p, i, k) => fleck(i, k) < 5 ? TASH2 : TASH);
  }
  blob(.0995, 1.65, 0, .0115, .0135, .023, hd, INK, 8, 3);   // his mouth, hanging open under it
  blob(.103, 1.658, 0, .009, .0042, .018, hd, TEETH, 6, 2);

  // ---- the mullet: one shell of hair from the crown to its ragged ends, drawing back behind his ears on the way down ----
  const lock = (p, i, k) => [HAIR, HAIR2, HAIR3, HAIR, HAIR2, HAIR][(k * 5 + (k >> 2) + (fleck(i >> 1, k) < 2 ? 1 : 0)) % 6];   // (in long strands)
  loft([   // [height, middle, front, back, half width, how much it follows his head, how far the front rises to his hairline]
    [1.868, -.008, .02, .03, .02, 1, 0], [1.862, -.006, .046, .066, .046, 1, 0], [1.848, -.002, .073, .092, .067, 1, .002], [1.828, .003, .089, .107, .08, 1, .008], [1.803, .007, .098, .115, .0865, 1, .018], [1.775, .009, .096, .118, .0885, 1, .034], [1.75, .008, .085, .119, .0885, 1, .052],
    [1.726, -.03, .05, .083, .0885, 1, .02], [1.7, -.05, .032, .065, .0885, 1, 0], [1.67, -.056, .03, .063, .0895, .95, 0], [1.64, -.061, .028, .063, .0915, .85, 0], [1.605, -.069, .026, .062, .095, .7, 0], [1.57, -.08, .024, .06, .098, .5, 0], [1.535, -.093, .022, .056, .099, .35, 0], [1.5, -.106, .019, .051, .097, .25, 0], [1.468, -.117, .015, .043, .09, .2, 0], [1.44, -.125, .01, .033, .078, .15, 0],
  ].map(([y, x, f, bk, w, k, rise], i) => {
    const R = ring(y, x, 0, f, bk, w, k === 1 ? hd : mix('chest', 'head', k), 24, .95);
    R.pts.forEach((p, j) => {
      p.y += clamp((p.x - .02) / .075, 0, 1) * rise;
      const g = j % 2 ? clamp((i - 3) / 7, 0, 1) : 0;   // the locks part more and more toward the ends
      p.x += .005 * g * (p.x < x ? 1 : 0); p.z *= 1 - .045 * g;
      if (i > 14) p.y -= [.012, .03][i - 15] * (j % 2 ? 0 : 1 + .5 * Math.sin(j * 2.3));
    });
    return R;
  }), lock, [true, true]);
  // sideburns, growing out of it in front of each ear and thinning to a point
  for (const s of [1, -1]) loft([[1.79, .032, .0805, .0055, .03], [1.768, .031, .0815, .0062, .028], [1.745, .031, .0808, .0062, .0235], [1.722, .0325, .0795, .0058, .0185], [1.7, .034, .0785, .005, .014], [1.68, .036, .0772, .0038, .009], [1.665, .038, .076, .0015, .003]]
    .map(([y, x, z, w, l]) => { const c = at(x, y, s * z, hd); return box(c, V(l, 0, 0), V(0, 0, w), hd); }), (p, i, k) => i > 4 ? HAIR2 : lock(p, i, k + i));
  // the bangs: one wall of hair standing straight up off his forehead, combed into ridges, sloping back down to the crown behind
  {
    const N = 26, A = 1.28;
    const cols = Array.from({ length: N + 1 }, (_, i) => {
      const u = i / N * 2 - 1, a = u * A, c = Math.cos(a), q = Math.sin(a), ridge = i % 2 ? .0035 : 0, top = 1.922 - .062 * Math.abs(u) ** 2.6 + (i % 2 ? .009 : -.004);
      const p = (r, y) => at(.004 + (.1 * r + ridge * (r > .9 ? 1 : 0)) * c, y, (.087 * r + ridge * (r > .9 ? 1 : 0)) * q, hd);
      return [p(1, 1.79), p(1.01, 1.79 + (top - 1.79) * .4), p(1.01, 1.79 + (top - 1.79) * .75), p(.99, top), p(.84, top - .012), p(.68, 1.858 + (top - 1.858) * .5), p(.5, 1.838)];
    });
    const tone = (i, j) => j < 2 ? (i % 4 ? HAIR2 : ROOT) : j === 2 ? (i % 4 ? HAIR : HAIR2) : j === 3 || j === 4 ? HAIR3 : i % 3 ? HAIR : HAIR2;
    for (let i = 1; i <= N; i++) for (let j = 1; j < 7; j++) {
      const m = cols[i][j], out = j < 4 ? V(m.x, 0, m.z) : j === 4 ? V(0, 1, 0) : V(-m.x, .06, -m.z);
      b.quad(cols[i - 1][j - 1], cols[i][j - 1], cols[i][j], cols[i - 1][j], tone(i, j), out);
    }
    for (const i of [0, N]) for (const [x, y, z] of [[0, 1, 6], [1, 2, 5], [2, 3, 4]]) {   // its two ends
      const C = cols[i], out = V(-.3, 0, i ? 1 : -1);
      b.tri(C[x], C[y], C[z], HAIR, out); if (x < 2) b.tri(C[y], C[z], C[z - 1], HAIR, out); else b.tri(C[2], C[4], C[5], HAIR, out);
    }
  }

  // ---- sports sunglasses pushed up onto his hairline: one wraparound mirrored shield, a dark brow bar and pink arms ----
  {
    const N = 20, A = 1.22, SH = 4;
    const spot = (a, h, off) => at(.004 + (.123 + off - h * .3) * Math.cos(a), 1.822 + h, (.1 + off) * Math.sin(a), hd);
    const hi = (a) => .025 - .009 * (a / A) ** 2, lo = (a) => { const u = Math.abs(a) / A; return -.004 - .023 * Math.sin(Math.min(1, u / .42) * Math.PI / 2) + (u > .42 ? .031 * ((u - .42) / .58) ** 1.6 : 0); };
    const sheen = (p) => { const k = clamp((p.y - 1.795) / .055 * .55 + (p.z + .1) / .2 * .45, 0, .999) * 4, i = Math.floor(k); return lerp3(SHEEN[i], SHEEN[i + 1], k - i); };
    const grid = (off) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N * 2 - 1) * A; return Array.from({ length: SH + 1 }, (_, j) => spot(a, lo(a) + (hi(a) - lo(a)) * j / SH, off)); });
    const O = grid(.003), I = grid(-.001);
    for (let i = 1; i <= N; i++) {
      const out = V(O[i][0].x, .1, O[i][0].z);
      for (let j = 1; j <= SH; j++) { b.quad(O[i - 1][j - 1], O[i][j - 1], O[i][j], O[i - 1][j], sheen, out); b.quad(I[i - 1][j - 1], I[i][j - 1], I[i][j], I[i - 1][j], FRAME, out.clone().negate()); }
      b.quad(O[i - 1][0], O[i][0], I[i][0], I[i - 1][0], FRAME, V(0, -1, 0));
    }
    for (const i of [0, N]) for (let j = 1; j <= SH; j++) b.quad(O[i][j - 1], O[i][j], I[i][j], I[i][j - 1], FRAME, V(-1, 0, i ? 1 : -1));
    loft(Array.from({ length: N + 1 }, (_, i) => { const a = (i / N * 2 - 1) * (A + .03), c = spot(a, hi(a) + .001, .001); return box(c, V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(.0045), V(0, .0042, 0), hd); }), () => FRAME);
    for (const s of [1, -1]) {   // the arms: deep at the hinge, tapering, hooked down behind
      loft([[.05, 1.829, .0975, .0125, .0045], [.034, 1.829, .0985, .012, .0045], [.006, 1.826, .0985, .009, .0038], [-.03, 1.821, .0935, .007, .0034], [-.064, 1.812, .0805, .0065, .0034], [-.088, 1.799, .062, .006, .0034], [-.1, 1.785, .047, .0045, .003]]
        .map(([x, y, z, h, w]) => { const c = at(x, y, s * z, hd); return box(c, V(h * .25, h, 0), V(0, 0, w), hd); }), (p, i, k) => i > 4 ? PINK2 : PINK);
    }
  }

  canInto(b, one('tool'), [.05, .838, .264], 1);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A tall beer can along +X: silver, with a red label, a monkey on it, and the tab up.
function canInto(b, s, [ox, oy, oz], k) {
  const { rod, bar, blob } = sculptor(b), R = .0325, X = [-.075, -.072, -.062, -.05, -.046, .042, .046, .054, .058, .068, .078, .081], r = [.021, .025, .0315, R, R, R, R, R, R, .0315, .0275, .0275];
  rod(X.map((x) => [ox + x * k, oy, oz]), r.map((v) => v * k), s, (p, i, j) => i === 5 ? (j % 8 === 0 ? RED2 : RED) : i === 7 ? RED : i > 3 && i < 9 ? SILVER : j % 2 ? SILVER : SILVER2, 16);
  for (const d of [1, -1]) {   // the badge, round each side
    const q = (x, a, off) => { const p = V(ox + x * k, oy + Math.sin(a) * (R + off) * k, oz + d * Math.cos(a) * (R + off) * k); p.s = s; return p; };
    const disc = (cx, ca, rx, ra, off, tone, n = 8, rings = 1) => {
      const e = (i, f) => q(cx + Math.cos(i / n * TAU) * rx * f, ca + Math.sin(i / n * TAU) * ra * f, off);
      for (let i = 0; i < n; i++) {
        b.tri(q(cx, ca, off), e(i, 1 / rings), e(i + 1, 1 / rings), tone, V(0, 0, d));
        for (let j = 1; j < rings; j++) b.quad(e(i, j / rings), e(i + 1, j / rings), e(i + 1, (j + 1) / rings), e(i, (j + 1) / rings), tone, V(0, 0, d));
      }
    };
    disc(-.002, 0, .041, 1.16, .002, SILVER, 18, 4);
    // a sitting monkey, side on, all in red; points are [across, up] in centimetres
    const solid = (line) => {
      const flat = line.map(([x, y]) => new THREE.Vector2(x, y));
      const cutUp = (A, B, C, n) => {
        const [e, f, g] = [[A, B, C], [B, C, A], [C, A, B]].sort((s, t) => t[0].distanceTo(t[1]) - s[0].distanceTo(s[1]))[0];
        if (n && e.distanceTo(f) > 1.1) { const m = e.clone().add(f).multiplyScalar(.5); cutUp(e, m, g, n - 1); cutUp(m, f, g, n - 1); } else b.tri(...[e, f, g].map((v) => q(v.y * .0095 - .001, -d * (v.x + .2) * .0095 / R, .0055)), RED, V(0, 0, d));
      };
      for (const [h, i, j] of THREE.ShapeUtils.triangulateShape(flat, [])) cutUp(flat[h], flat[i], flat[j], 3);
    };
    const oval = (x, y, rx, ry, n = 10) => solid(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * TAU) * rx, y + Math.sin(i / n * TAU) * ry]));
    const limb = (pts, w) => {
      const side = (s) => pts.map(([x, y], i) => { const A = pts[Math.max(0, i - 1)], C = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(C[0] - A[0], C[1] - A[1]); return [x - (C[1] - A[1]) / l * w[i] * s, y + (C[0] - A[0]) / l * w[i] * s]; });
      const [E, G] = [side(1), side(-1)]; for (let i = 1; i < pts.length; i++) solid([E[i - 1], E[i], G[i], G[i - 1]]);
    };
    oval(.8, 2, .92, .85, 12); oval(1.65, 1.65, .55, .42); oval(-.2, 2.2, .42, .46, 8);   // head, muzzle, ear
    solid([[.2, 1.5], [-.6, 1], [-1.2, .1], [-1.45, -1], [-1.3, -2.1], [-.7, -2.8], [.4, -2.8], [.55, -1.6], [.5, -.4], [.85, .5], [1.1, 1.4]]);   // back and belly
    limb([[-.3, -1.9], [.6, -1.3], [1.35, -1.05], [1.45, -1.7], [1.25, -2.65]], [.75, .55, .36, .28, .24]); limb([[.95, -2.65], [2.1, -2.65]], [.24, .17]);   // leg, foot
    limb([[.5, .75], [1.35, .35], [2.05, .75], [2.35, 1.0]], [.36, .27, .22, .3]);   // an arm, held out
    limb([[-.9, -2.5], [-1.9, -2.65], [-2.65, -2.05], [-2.75, -1.1], [-2.2, -.5], [-1.75, -.85], [-2, -1.3]], [.26, .22, .2, .19, .18, .17, .12]);   // and a curled tail
  }
  const lid = ox + .0825 * k;
  bar([[0, 0, .006 * k, .006 * k], [.003 * k, 0, .006 * k, .006 * k]], s, () => SILVER2, [lid, oy, oz]);
  bar([[.003 * k, 0, .012 * k, .007 * k], [.0055 * k, 0, .012 * k, .007 * k]], s, () => SILVER, [lid, oy + .006 * k, oz]);
  blob(lid, oy - .015 * k, oz, .002 * k, .007 * k, .009 * k, s, INK, 8, 2);
}
// the one that flies, turning about its middle: bigger, or it couldn't be seen
export function canGeometry() { const b = new Skinned(); canInto(b, one('tool'), [0, 0, 0], 2.2); return b.geometry(); }
export const MOUTH = V(.13, 1.65, 0);   // where the gas comes out, standing

// ---- animation ----
export const THROW = { time: 1.2, release: .5, reload: .9 };   // seconds: the whole throw, letting go, and the next can in hand
export const BELCH = { time: 1.7, release: .66 };              // the whole belch, and the gas coming out
export const STRIDE = { walk: 1.2, run: 2.4 };                 // metres covered by one full cycle (two steps)

// the throw and the belch, as poses at moments in time: arms [out, forward], chest [tip, turn, lean], and so on (radians)
const TOSS = [
  { t: .3, armR: [-.5, 3.0], foreR: 1.4, handR: .15, armL: [.25, 1.45], foreL: .25, chest: [.05, -.6, .16], head: [0, .5, -.05], hipsY: -.3, step: 1 },
  { t: .38, armR: [-.45, 3.1], foreR: 1.55, handR: .2, armL: [.25, 1.55], foreL: .2, chest: [.05, -.66, .2], head: [0, .55, -.08], hipsY: -.3, step: 1 },
  { t: .5, armR: [-.25, 2.15], foreR: .3, handR: -.1, armL: [.35, .5], foreL: .9, chest: [0, .3, -.22], head: [0, -.2, .1], hipsY: .15, step: 1 },
  { t: .64, armR: [.12, .75], foreR: .25, handR: -.2, armL: [.4, -.35], foreL: 1.0, chest: [0, .6, -.42], head: [0, -.4, .3], hipsY: .25, step: 1 },
  { t: .88, armR: [-.3, -.6], foreR: 1.0, handR: 0, armL: [.2, .25], foreL: .6, chest: [0, -.1, -.08], head: [0, .1, .02], hipsY: 0, step: .7 },
  { t: 1.2, armR: [-.12, .2], foreR: .9, handR: 0, armL: [.12, .2], foreL: .5, chest: [0, 0, 0], head: [0, 0, 0], hipsY: 0, step: 0 },
];
const HEAVE = [
  { t: .25, armR: [-.35, .1], foreR: 1.2, handR: 0, armL: [.1, .5], foreL: 1.3, chest: [0, 0, .16], head: [0, 0, -.12], hipsY: 0, step: .8 },   // a hand to his belly, rearing back
  { t: .52, armR: [-.45, .0], foreR: 1.3, handR: 0, armL: [.1, .55], foreL: 1.35, chest: [0, 0, .27], head: [0, 0, .12], hipsY: 0, step: 1 },
  { t: .68, armR: [-.6, -.6], foreR: .7, handR: 0, armL: [.6, -.6], foreL: .7, chest: [0, 0, -.34], head: [0, 0, .22], hipsY: 0, step: 1 },      // and out with it
  { t: 1.2, armR: [-.65, -.7], foreR: .75, handR: 0, armL: [.65, -.7], foreL: .75, chest: [0, 0, -.4], head: [0, 0, .3], hipsY: 0, step: 1 },
  { t: 1.7, armR: [-.12, .2], foreR: .9, handR: 0, armL: [.12, .2], foreL: .5, chest: [0, 0, 0], head: [0, 0, 0], hipsY: 0, step: 0 },
];

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing or belching seconds or -1, alert 0..1 }.
// u.armed false hides the can in his hand. Idle breathes, sways a little, looks about and takes a swig now and then.
export function poseTrailertrash(m, u, how) {
  const { t, moving, run, throwing = -1, belching = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run;
  const breath = Math.sin(t * (1.7 + alert * 2)), sway = Math.sin(t * .8), look = Math.sin(t * .41) * Math.sin(t * .27 + 1);
  const swig = ease((Math.sin(t * .75) - .55) / .3) * still * (1 - alert), gulp = swig * (1 + .12 * Math.sin(t * 7));
  const pose = {
    armR: [-.12 - .03 * sway * still, w * (-.18 * c + .12) + r * (-.7 * c - .1) + still * .16],
    foreR: w * 1.15 + r * (1.35 - .25 * c) + still * (1.3 + .03 * breath), handR: 0,
    armL: [.13 + .02 * breath * still, w * (.42 * c) + r * (.85 * c - .1) + still * .06], foreL: w * (.22 + .12 * c) + r * (1.4 + .2 * c) + still * (.3 + .5 * alert),
    chest: [.035 * sway * still, -(w * .09 + r * .22) * c, .05 * w - .2 * r + still * (.05 - .1 * alert) + .012 * breath],   // (the belly tips him back as he walks)
    head: [0, (w * .08 + r * .2) * c + .5 * look * still * (1 - alert) * (1 - swig), .17 * r - .04 * w + .04 * alert],
    tool: 0, hipsY: (w * .1 + r * .16) * c, step: .35 * alert * still,
  };
  const SWIG = { armR: [-.75, 1.0], foreR: 2.2, chest: [0, .1, .1], head: [0, -.25, .28] };
  for (const n in SWIG) pose[n] = blendVal(pose[n], SWIG[n], Math.min(1, gulp));
  for (const [clock, keys, time] of [[throwing, TOSS, THROW.time], [belching, HEAVE, BELCH.time]]) if (clock >= 0) {
    const k = ease(clock / .22) * (1 - ease((clock - time + .22) / .22)), T = keyed(keys, Math.max(clock, keys[0].t));
    for (const n in T) if (n !== 't') pose[n] = blendVal(pose[n], T[n], k);
  }
  bend(m, u, pose, { cycle, w, r, alert, still, moving, stride: STRIDE });
}
