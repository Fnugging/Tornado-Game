// Trailer Trash: he hangs about outside his trailer, throws beer cans at the storm, and belches a cloud of gas at it if it comes close.
// This file has his shape and his animations (the skeleton is in people.js); what he does is moveGuard() and updateGas() in main.js,
// with its numbers in TRAILERTRASH (config.js).
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, tailor, blendVal, keyed, bend } from './people.js';

const [PALE, PALE2, PALE3] = [0xf0cdb2, 0xe6bd9f, 0xd9ab8c].map(hue);
const [TAN, TAN2, TAN3, FLUSH] = [0xb9764c, 0xa8683f, 0x955a35, 0xb8503c].map(hue);
const [HAIR, HAIR2, HAIR3] = [0x5c3a20, 0x4a2d18, 0x704a2b].map(hue);
const [EYE, INK, TEETH] = [0xf2e9d6, 0x17120f, 0xe2d6b4].map(hue);
const [TANK, TANK2, HEM, STAIN, MUSTARD] = [0xe2dccb, 0xd2cbb6, 0xb9b098, 0x8f7a50, 0xb98a2e].map(hue);
const GREEN = [0x2f8048, 0x29733f, 0x236537, 0x1b4f2b].map(hue);
const [YELLOW, YELLOW2, CORD] = [0xf4c531, 0xe0b024, 0xe9e4d4].map(hue);
const [SHOE, SHOE2, SCUFF, BLACK, SOLE] = [0xd8d1bd, 0xc3baa2, 0x7d6d50, 0x1b1a1c, 0xa79d86].map(hue);
const [GOLD, GOLD2] = [0xf2c14a, 0xc8922a].map(hue);
const [SILVER, SILVER2, RED, RED2] = [0xd5dadd, 0xa9b0b5, 0xcf2420, 0xab1a18].map(hue);
const [HEART, SHAFT] = [0xd4202a, 0x2a2430].map(hue);

// his trunk: thin in the chest, with a beer belly hanging over his waistband: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .116, .12, .186, .88], [.89, .004, .13, .14, .197, .86], [.95, .004, .142, .144, .196, .85], [.99, .006, .162, .138, .194, .86], [1.04, .01, .202, .13, .196, .88],
  [1.1, .012, .232, .127, .202, .9], [1.17, .012, .242, .127, .206, .9], [1.235, .012, .222, .131, .207, .88], [1.3, .01, .187, .138, .211, .84], [1.37, .008, .162, .144, .215, .82], [1.43, .004, .143, .144, .216, .82],
  [1.485, 0, .116, .13, .206, .84], [1.527, 0, .09, .105, .174, .9], [1.556, .002, .07, .08, .096, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
// the seat of his sweatpants goes with each leg, more so lower down and further out
const seatAt = (y, z) => { const k = .75 * ease((.98 - y) / .19) * ease(Math.abs(z) / .1); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };

// his arms, shoulder to wrist: [height, middle, front, back, out, half width]. Above the sleeve line he's never seen the sun
const SLEEVE = 1.352;
const ARM = [[1.531, 0, .032, .034, .19, .038], [1.517, 0, .049, .051, .2, .051], [1.482, 0, .061, .063, .211, .057], [1.432, 0, .064, .065, .222, .057], [SLEEVE + .001, .003, .06, .061, .236, .055], [SLEEVE, .003, .06, .061, .236, .055], [1.3, .004, .057, .057, .245, .052],
  [1.25, .003, .051, .053, .253, .048], [1.2, .001, .047, .05, .262, .046], [1.15, .004, .051, .049, .266, .047], [1.1, .007, .054, .051, .27, .048], [1.045, .011, .048, .045, .275, .043], [.99, .015, .037, .035, .28, .033], [.955, .018, .033, .031, .283, .028]];

const tank = (p) => {   // sweat, dust and dinner
  const d = .5 * patch(V(p.x * 1.4, p.y * 1.3, p.z * 1.4), 4) + .4 * patch(p, 8);
  const c = lerp3(TANK, STAIN, clamp((d - .27) * 2.1 + .8 * near(p, .2, 1.1, .02, .16) + .5 * near(p, .02, 1.33, Math.sign(p.z) * .2, .12), 0, .85));
  return lerp3(c, MUSTARD, clamp(1.6 * near(p, .235, 1.21, -.055, .045) + 1.3 * near(p, .2, 1.28, -.035, .03), 0, .8));
};
const sweats = (p, i, k) => { const d = .5 * patch(p, 5) + .5 * patch(V(p.x * 1.6, p.y * 1.5, p.z * 1.6), 2); return lerp3(GREEN[fleck(i, k) < 4 ? 1 : 0], GREEN[3], clamp((d - .45) * 1.2 + .5 * near(p, .11, .5, Math.sign(p.z) * .1, .1), 0, .75)); };
const pale = (p, i, k) => fleck(i, k) < 3 ? PALE2 : PALE;
const tanned = (p, i, k) => fleck(i, k) < 4 ? TAN2 : TAN;
const shoe = (p, i, k) => lerp3(fleck(i, k) < 4 ? SHOE2 : SHOE, SCUFF, clamp((patch(V(p.x * 2, p.y * 2, p.z * 2), 6) - .33) * 2 + (.055 - p.y) * 9, 0, .8));

export function trailertrashGeometry() {
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b), { on, panel } = tailor(b, TRUNK, seatAt, HEM);
  const box = (c, u, v, s) => ({ c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(v, j); p.s = s; return p; }) });
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const row = (y) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++; const A = TRUNK[i - 1], C = TRUNK[i], k = (y - A[0]) / (C[0] - A[0]); return A.map((v, j) => v + (C[j] - v) * k); };
  const shell = (y, off, n = 16) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f + off, bk + off, w + off, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };

  // ---- bare skin: a strip of belly under the shirt, and the pale chest, shoulders and back above it ----
  loft([shell(.975, 0), shell(1.04, 0), shell(1.08, 0)], pale, [false, false]);
  loft([shell(1.32, 0), ...TRUNK.slice(10).map(([y, cx, f, bk, w, sq]) => ring(y, cx, 0, f, bk, w, boneAt(y), 16, sq))], (p, i, k) => p.y > 1.53 ? PALE2 : pale(p, i, k), [false, true]);

  // ---- tank top: stretched over the belly, a low scoop front and back, and two straps ----
  loft([shell(1.052, .003, 18), shell(1.054, .012, 18), shell(1.072, .012, 18), shell(1.1, .01, 18), shell(1.17, .009, 18), shell(1.235, .009, 18), shell(1.3, .009, 18), shell(1.345, .009, 18), shell(1.347, .001, 18)],
    (p, i, k) => i < 3 || i === 8 ? HEM : tank, [false, false]);
  for (const side of [1, -1]) for (const s of [1, -1]) {
    panel([[1.34, s * .02, s * .178], [1.362, s * .052, s * .166], [1.39, s * .068, s * .15], [1.42, s * .076, s * .138], [1.455, s * .08, s * .132]], side, .0095, () => tank, 3);
  }
  for (const s of [1, -1]) {
    const pts = [[1.44, 1], [1.49, 1]].map(([y, d]) => on(y, s * .106, d, .009));
    pts.push(at(.055, 1.54, s * .111, one('chest')), at(.005, 1.556, s * .113, one('chest')), at(-.05, 1.545, s * .111, one('chest')), ...[1.49, 1.44].map((y) => on(y, s * .106, -1, .009)));
    loft(pts.map((c, i) => {
      const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)], dir = d.clone().sub(a).setZ(0).normalize(), n = V(dir.y, -dir.x, 0); if (n.dot(V(c.x, .05, 0)) < 0) n.negate();
      return box(c, n.multiplyScalar(.004), V(0, 0, .026), c.s);
    }), () => tank);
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
  loft([shell(.79, .002), shell(.835, .004), shell(.89, .006), shell(.95, .01), shell(.975, .012), shell(.978, .016), shell(1.01, .014), shell(1.013, .002)],
    (p, i, k) => i === 6 ? (k % 2 ? GREEN[2] : GREEN[1]) : i > 6 || i === 5 ? GREEN[3] : (q) => sweats(q, i, k), [true, false]);
  for (const s of [1, -1]) rod([[0, .004], [.993, .012], [.95, .02], [.905, s > 0 ? .03 : .018]].slice(1).map(([y, z]) => { const p = on(y, s * z, 1, .021); return [p.x, p.y, p.z]; }), [.0042, .0036, .0042], one('hips'), () => CORD, 4);

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- leg: baggy, and gathered at the ankle ----
    const LEG = [
      [.955, 0, .118, .134, .09, mix('hips', thigh, .35), .104], [.89, .004, .132, .148, .102, mix('hips', thigh, .65), .106], [.81, .004, .128, .138, .106, one(thigh), .109], [.7, .006, .12, .124, .104, one(thigh), .107],
      [.6, .007, .112, .111, .1, mix(thigh, shin, .15), .102], [.555, .012, .114, .102, .099, mix(thigh, shin, .35), .102], [.515, .014, .113, .097, .098, mix(thigh, shin, .55), .102], [.465, .007, .106, .103, .097, mix(thigh, shin, .85), .102],
      [.38, 0, .101, .112, .098, one(shin), .104], [.28, 0, .1, .111, .1, one(shin), .108], [.215, .002, .105, .114, .104, one(shin), .111], [.175, .002, .108, .116, .106, mix(shin, foot, .12), .112], [.14, .002, .09, .096, .088, mix(shin, foot, .2), .11]];
    loft([...LEG.map(([y, x, f, bk, w, sk, z]) => ring(y, x, s * z, f, bk, w, sk, 10, .9)), ring(.155, .002, s * .109, .05, .054, .052, mix(shin, foot, .2), 10, .9)], (p, i, k) => i > 12 ? GREEN[3] : (q) => sweats(q, i + (s > 0 ? 3 : 8), k), [false, true]);
    const seam = [...[1.008, .97, .93].map((y) => { const [, cx, , , w] = row(y); return [y, cx, w + .013, seatAt(y, s * w), 0]; }), ...LEG.slice(1, 12).map(([y, x, , , w, sk, z]) => [y, x, w, sk, z])].map(([y, x, w, sk, z]) => [-.021, 0, .021].map((d) => at(x + d, y, s * (z + w + (d ? .0035 : .007)), sk)));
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

    // ---- arm: bare; pale to the sleeve line, tanned below it ----
    const bones = (y) => y > 1.27 ? one(arm) : y > 1.24 ? mix(arm, fore, .15) : y > 1.19 ? mix(arm, fore, .5) : y > 1.14 ? mix(arm, fore, .85) : y > .97 ? one(fore) : mix(fore, hand, .5);
    loft([...ARM.map(([y, x, f, bk, z, w]) => ring(y, x, s * z, f, bk, w, bones(y), 12, .95)), ring(.925, .026, s * .293, .042, .038, .026, one(hand), 12, .95), ring(.89, .036, s * .305, .05, .044, .022, one(hand), 12, .95), ring(.866, .038, s * .306, .044, .04, .018, one(hand), 12, .95)],
      (p, i, k) => p.y > SLEEVE ? pale(p, i, k) : tanned(p, i, k), [true, false]);
    const finger = (pts, r) => rod(pts.map(([x, y, z]) => [x, y, s * z]), r, one(hand), (p, i, k) => i === 1 ? TAN2 : fleck(i, k) < 3 ? TAN3 : TAN);
    for (let j = 0; j < 4; j++) {
      const x = GRIP[0] + (1.5 - j) * .0215, r = .0105 - (j === 3 ? .0015 : 0);
      finger(s > 0 ? [[x, .872, .308], [x, .836, .313], [x, .801, .288], [x, .796, .256]] : [[x, .872, .31], [x, .842, .3], [x, .826, .28], [x, .838, .262]], r);   // (the right hand is wrapped round a can)
    }
    finger(s > 0 ? [[.045, .925, .282], [.062, .895, .244], [.062, .863, .22], [.058, .834, .218]] : [[.05, .925, .286], [.078, .9, .272], [.08, .872, .264], [.07, .853, .26]], .0115);

    // ---- tattoos, inked onto the outside of the upper arm: points are [across, up] in centimetres from its middle ----
    const Y0 = 1.392, inked = ([u, v], off) => {
      const y = Y0 + v * .01; let i = 1; while (i < ARM.length - 1 && ARM[i][0] > y) i++;
      const A = ARM[i - 1], C = ARM[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, x, f, bk, z, w] = A.map((q, j) => q + (C[j] - q) * k), a = Math.PI / 2 - .3 - u * .01 / .06;
      return at(x + Math.cos(a) * ((Math.cos(a) > 0 ? f : bk) + off), y, s * (z + Math.sin(a) * (w + off)), one(arm));
    };
    const ink = (line, off, tone) => {
      const flat = line.map(([x, y]) => new THREE.Vector2(x, y)), out = V(.3, 0, s);
      const cut = (p, q, r, n) => {
        const e = [[p, q, r], [q, r, p], [r, p, q]].sort((a, c) => c[0].distanceTo(c[1]) - a[0].distanceTo(a[1]))[0];
        if (n && e[0].distanceTo(e[1]) > 2.4) { const m = e[0].clone().add(e[1]).multiplyScalar(.5); cut(e[0], m, e[2], n - 1); cut(m, e[1], e[2], n - 1); } else b.tri(...[p, q, r].map((v) => inked([v.x, v.y], off)), tone, out);
      };
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) cut(flat[i], flat[j], flat[k], 3);
    };
    if (s < 0) {   // left: a red heart, an arrow through it on the slant
      const heart = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU, q = Math.sin(a); return [16 * q ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)]; });
      ink(heart.map(([x, y]) => [x * .215, y * .215 + .2]), .0035, SHAFT); ink(heart.map(([x, y]) => [x * .178, y * .178 + .2]), .0065, HEART);
      const along = (a, w) => { const c = Math.cos(.62), q = Math.sin(.62); return [a * c - w * q, a * q + w * c + .2]; };
      for (const [a0, a1] of [[-5.4, -1.5], [1.5, 4.6]]) ink([along(a0, -.2), along(a1, -.2), along(a1, .2), along(a0, .2)], .0095, SHAFT);
      ink([along(4.3, -1), along(6.2, 0), along(4.3, 1), along(4.7, 0)], .0095, SHAFT);
      for (const w of [1, -1]) for (const a of [-5.6, -4.8]) ink([along(a, w * .15), along(a + .55, w * .15), along(a - .25, w * 1.15), along(a - .8, w * 1.15)], .0095, SHAFT);
    } else {   // right: black tribal blades, curling round each other
      for (const line of [
        [[-3.4, 4.6], [-1.6, 3.9], [-.4, 2.6], [0, .9], [-.6, -.6], [-.9, .8], [-1.6, 2.2], [-2.6, 3.3]], [[3.6, 4.9], [1.9, 4.5], [.7, 3.2], [.5, 1.5], [1.2, .2], [1.3, 1.7], [2, 3.1], [2.8, 4]],
        [[-3.6, 1.9], [-2.3, 1.2], [-1.8, -.2], [-2.2, -1.7], [-3.5, -2.8], [-2.9, -1.4], [-2.8, .1], [-3, 1]], [[3.7, 1.8], [2.6, .8], [2.3, -.7], [2.9, -2.2], [4, -3], [3.5, -1.5], [3.3, 0]],
        [[-1.3, -1.2], [.2, -.5], [1.7, -1], [2, -2.4], [1.1, -3.7], [-.1, -4.9], [.4, -3.4], [.9, -2.3], [.6, -1.6], [-.2, -1.6]], [[-1.4, -2.1], [-.4, -2.2], [-.5, -3], [-1.4, -4.1], [-2.6, -4.6], [-1.8, -3.5]],
      ]) ink(line, .0035, INK);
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
    if (m >= 5 && p.y > 1.7) return HAIR2;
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
    loft([[.01, 1.7515, .1095], [.022, 1.7565, .11], [.044, 1.765, .105], [.064, 1.7655, .09]].map(([z, y, x], i) => { const c = at(x + .003, y, s * z, hd); return box(c, V(.0085, 0, 0), V(0, [.006, .008, .0065, .0035][i], 0), hd); }), () => HAIR2);
    // the moustache's half: thick under the nose, drooping past the corner of his mouth
    loft([[0, 1.6765, .111, .009], [.014, 1.677, .1105, .0115], [.028, 1.6715, .106, .0115], [.039, 1.659, .0985, .01], [.0435, 1.642, .092, .0065], [.0435, 1.631, .088, .002]].map(([z, y, x, h]) => { const c = at(x, y, s * z, hd); return box(c, V(.011, 0, 0), z > .035 ? V(0, h * .5, s * h) : V(0, h, 0), hd); }), (p, i, k) => fleck(i, k) < 5 ? HAIR2 : HAIR);
  }
  blob(.0995, 1.65, 0, .0115, .0135, .023, hd, INK, 8, 3);   // his mouth, hanging open under it
  blob(.103, 1.658, 0, .009, .0042, .018, hd, TEETH, 6, 2);

  // ---- the mullet: feathered and short on top, long down the back ----
  const lock = (p, i, k) => [HAIR, HAIR2, HAIR, HAIR3][(k + (fleck(i, k) < 3 ? 1 : 0)) % 4];
  loft([[1.742, .012, .078, .118, .0835], [1.77, .012, .1, .12, .0875], [1.803, .008, .101, .119, .088], [1.835, .002, .088, .108, .079], [1.858, -.004, .058, .08, .056], [1.868, -.008, .018, .026, .018]].map(([y, x, f, bk, w], i) => {
    const R = ring(y, x, 0, f, bk, w, hd, 20, .95); R.pts.forEach((p, k) => { const e = clamp((p.x - .02) / .08, 0, 1); p.y += e * [.056, .042, .02, .008, .002, 0][i]; if (i > 0 && i < 4 && k % 2) { p.x *= 1.045; p.z *= 1.045; } }); return R;
  }), lock, [true, true]);
  for (const [z, y, r] of [[.05, 1.822, .02], [.022, 1.836, .024], [-.012, 1.842, .026], [-.045, 1.828, .022]]) blob(.074 - Math.abs(z) * .3, y, z, .034, .024, r, hd, lock, 7, 4);   // the fringe, swept up
  for (const s of [1, -1]) loft([[1.762, .013, .02], [1.725, .0125, .017], [1.69, .01, .013], [1.678, .004, .006]].map(([y, w, l]) => { const c = at(.034, y, s * .0775, hd); return box(c, V(l, 0, 0), V(0, 0, w * .6), hd); }), () => HAIR2);   // sideburns
  loft([[1.79, -.045, .03, .076, .081, 1], [1.735, -.052, .034, .08, .088, 1], [1.67, -.06, .03, .076, .092, 1], [1.61, -.068, .026, .07, .096, .75], [1.56, -.082, .024, .066, .1, .5], [1.515, -.1, .022, .058, .102, .3], [1.475, -.114, .018, .05, .096, .2], [1.445, -.126, .012, .036, .078, .15]].map(([y, x, f, bk, w, k], i) => {
    const R = ring(y, x, 0, f, bk, w, k === 1 ? hd : mix('chest', 'head', k), 18, .9); R.pts.forEach((p, j) => { if (j % 2 && i > 1) { p.x -= .006; p.y -= i > 5 ? .018 : 0; } }); return R;
  }), lock, [true, true]);

  canInto(b, one('tool'), [.05, .838, .264], 1);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A tall beer can along +X: silver, with a red label, a badge on it, and the tab up.
function canInto(b, s, [ox, oy, oz], k) {
  const { rod, bar, blob } = sculptor(b), R = .0325, X = [-.075, -.072, -.062, -.05, -.046, .042, .046, .054, .058, .068, .078, .081], r = [.021, .025, .0315, R, R, R, R, R, R, .0315, .0275, .0275];
  rod(X.map((x) => [ox + x * k, oy, oz]), r.map((v) => v * k), s, (p, i, j) => i === 5 ? (j % 8 === 0 ? RED2 : RED) : i === 7 ? RED : i > 3 && i < 9 ? SILVER : j % 2 ? SILVER : SILVER2, 16);
  for (const d of [1, -1]) {   // the badge, round each side
    const q = (x, a, off) => { const p = V(ox + x * k, oy + Math.sin(a) * (R + off) * k, oz + d * Math.cos(a) * (R + off) * k); p.s = s; return p; };
    const disc = (rx, ra, off, tone) => { for (let i = 0; i < 12; i++) { const [a, c] = [i, i + 1].map((j) => j / 12 * TAU); b.tri(q(-.002, 0, off), q(-.002 + Math.cos(a) * rx, Math.sin(a) * ra, off), q(-.002 + Math.cos(c) * rx, Math.sin(c) * ra, off), tone, V(0, 0, d)); } };
    disc(.034, .72, .003, SILVER); disc(.021, .42, .006, RED2);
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
