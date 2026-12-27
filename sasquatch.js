// The Sasquatch: 8 and a half feet of shaggy reddish-brown hair, on a skeleton of his own: long arms, no neck to speak of, bent knees
// and huge feet, bare from about half way down. One mesh like the game's people (people.js), facing +X, right hand on +Z.
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, JOINTS, Skinned, one, mix, sculptor, bend, skeleton } from './people.js';

const S = 1.018;   // his whole size (set so he stands 2.59 m, 8 ft 6)
const HAIR = [0x643b27, 0x583321, 0x704430, 0x7c5039, 0x4b2b1c].map(hue), UNDER = hue(0x40261a), DEEP = hue(0x301b12);
const [SKIN, SKIN2, SKIN3, CREASE] = [0x8d6b50, 0x7c5b44, 0x9c7a5c, 0x4d362a].map(hue), [NAIL, EYE, AMBER, GLINT] = [0xb59a78, 0x140d0a, 0x9a5a1e, 0xf0d9b0].map(hue);

const HIS = {
  hips: [0, 1.28, 0], chest: [0, 1.48, 0], head: [.08, 2.2, 0], armR: [.01, 2.04, .37], foreR: [-.02, 1.5, .47], handR: [.03, .99, .485],
  thighR: [0, 1.24, .17], shinR: [.02, .69, .182], footR: [0, .14, .19],
};
const BODY = skeleton(JOINTS.map(([n, p]) => {
  const own = HIS[n] ?? (n === 'tool' || n === 'gripR' ? HIS.handR : null), [x, y, z] = own ?? HIS[n.replace(/L$/, 'R')];
  return [n, p, [x * S, y * S, (own ? z : -z) * S]];
}), { crown: .5 * S });

const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };   // (the same every time)
const between = (rows, y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] > y) i++; const A = rows[i - 1], C = rows[i], k = clamp((A[0] - y) / (A[0] - C[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };

// [height, middle x, middle z, front, back, half width], top to bottom
const TRUNK = [[2.31, .07, 0, .13, .13, .15], [2.24, .06, 0, .16, .2, .24], [2.15, .04, 0, .21, .27, .35], [2.04, .03, 0, .25, .31, .42], [1.9, .03, 0, .28, .31, .42], [1.74, .03, 0, .28, .28, .385],
  [1.58, .02, 0, .27, .25, .345], [1.42, .01, 0, .26, .25, .325], [1.28, 0, 0, .24, .27, .325], [1.16, 0, 0, .2, .24, .29], [1.05, 0, 0, .13, .15, .17]];
const HEAD = [[2.645, .045, 0, .025, .04, .026], [2.615, .05, 0, .065, .085, .058], [2.565, .07, 0, .1, .125, .096], [2.5, .095, 0, .12, .16, .13], [2.43, .115, 0, .135, .175, .15], [2.35, .125, 0, .14, .175, .158], [2.27, .125, 0, .14, .165, .156], [2.2, .12, 0, .125, .15, .14], [2.13, .1, 0, .09, .13, .11]];
const ARM = [[2.15, .01, .33, .1, .11, .08], [2.07, .01, .38, .145, .15, .115], [1.93, 0, .415, .15, .15, .12], [1.76, -.01, .44, .128, .13, .108], [1.6, -.018, .46, .11, .112, .095], [1.5, -.02, .47, .108, .112, .094], [1.38, -.012, .474, .118, .118, .098], [1.22, .008, .48, .1, .104, .086], [1.08, .022, .484, .075, .08, .064], [.98, .03, .485, .062, .066, .048]];
const LEG = [[1.25, 0, .15, .2, .23, .165], [1.12, 0, .165, .2, .215, .172], [.97, .005, .17, .18, .185, .158], [.82, .015, .176, .152, .152, .135], [.69, .02, .182, .135, .13, .122], [.56, .01, .184, .112, .148, .118], [.42, 0, .187, .1, .15, .112], [.28, 0, .19, .09, .115, .094], [.17, 0, .19, .088, .095, .084], [.09, 0, .19, .08, .085, .075]];

export function sasquatchGeometry() {
  const b = new Skinned(), { ring, loft, blob, rod } = sculptor(b);
  const hd = one('head');
  const trunkSkin = (y) => y > 2.12 ? mix('chest', 'head', ease((y - 2.12) / .22) * .8) : y > 1.4 ? mix('hips', 'chest', ease((y - 1.4) / .24)) : one('hips');
  const armSkin = (sd) => (y) => y > 1.98 ? mix('chest', 'arm' + sd, ease((2.2 - y) / .2)) : y > 1.4 ? mix('arm' + sd, 'fore' + sd, ease((1.6 - y) / .2)) : mix('fore' + sd, 'hand' + sd, ease((1.06 - y) / .1));
  const legSkin = (sd) => (y) => y > .95 ? mix('hips', 'thigh' + sd, ease((1.3 - y) / .26)) : y > .56 ? mix('thigh' + sd, 'shin' + sd, ease((.79 - y) / .2)) : mix('shin' + sd, 'foot' + sd, ease((.24 - y) / .14));
  const spot = ([y, cx, cz, f, bk, w], a, side = 1) => { const c = Math.cos(a), s = Math.sin(a); return V(cx + c * (c > 0 ? f : bk), y, side * cz + s * w); };

  // one lock of hair: rooted across `P`, its ridge standing out, its point hanging down and away
  const lock = (P, down, out, long, wide, lift, tip, tone, s, top = true) => {
    const across = down.clone().cross(out).normalize().multiplyScalar(wide / 2), pt = (v) => { v.s = s; return v; };
    const A = pt(P.clone().sub(across).addScaledVector(out, -.012)), C = pt(P.clone().add(across).addScaledVector(out, -.012)), R = pt(P.clone().addScaledVector(out, lift).addScaledVector(down, long * .22)), T = pt(P.clone().addScaledVector(down, long).addScaledVector(out, tip));
    b.tri(A, R, T, tone, out.clone().sub(across)); b.tri(R, C, T, lerp3(tone, UNDER, .22), out.clone().add(across)); if (top) b.tri(A, C, R, tone, out.clone().sub(down));
  };
  // a coat over a body part: rows of locks lapping down it like shingles, every one a little different
  let salt = 0;
  const coat = (rows, { from, to, step, n, long, wide, skin, side = 1, bare = () => false, lift = .022, tip = .03 }) => {
    salt += 17;
    for (let y = from, i = 0; y > to; y -= step, i++) for (let k = 0; k < n; k++) {
      const q = rnd(i * 31 + k, salt), q2 = rnd(k * 17 + i, salt + 5), a = ((k + (i % 2) / 2 + (q - .5) * .5) / n) * TAU, yy = y + (q2 - .5) * step * .7;
      const P = spot(between(rows, yy), a, side); if (bare(P, a)) continue;
      const Q = spot(between(rows, yy - .06), a, side), out = V(Math.cos(a), 0, Math.sin(a)), down = Q.sub(P).normalize(), l = (typeof long === 'function' ? long(yy, a) : long) * (.7 + .6 * q);
      lock(P, down, out, l, wide * (.8 + .45 * q2), lift, tip * (.6 + .9 * q), HAIR[[0, 1, 0, 2, 0, 1, 3, 2, 4][Math.floor(rnd(i + k * 7, salt + 9) * 9)]], skin(yy), i < 2);
    }
  };
  const fuzz = (p, i, k) => (rnd(i * 13 + k, 3) < .4 ? DEEP : UNDER);
  const skinned = (rows, skin, side = 1, n = 14) => rows.map(([y, cx, cz, f, bk, w]) => ring(y, cx, side * cz, f, bk, w, skin(y), n));

  // ---- trunk: a barrel chest and sloping shoulders running straight up into the head ----
  loft(skinned(TRUNK, trunkSkin, 1, 18), fuzz);
  coat(TRUNK, { from: 2.26, to: 1.04, step: .08, n: 30, long: (y, a) => (y < 1.35 ? .27 : .23) + (Math.cos(a) < -.3 ? .05 : 0), wide: .082, skin: trunkSkin, lift: .026, tip: .036 });

  // ---- head: a pointed crown, heavy brow, flat nose and a wide jaw set low and forward ----
  const face = (p) => p.x > .175 && Math.abs(p.z) < .112 && p.y > 2.2 && p.y < 2.46;
  loft(skinned(HEAD, () => hd, 1, 18), (p, i, k) => face(p) ? (p.y > 2.4 ? SKIN2 : SKIN) : fuzz(p, i, k));
  coat(HEAD, { from: 2.63, to: 2.12, step: .058, n: 20, long: (y, a) => .15 + (y < 2.3 ? .09 : 0), wide: .06, skin: () => hd, lift: .016, tip: .024, bare: (P) => P.x > .165 && Math.abs(P.z) < .118 && P.y > 2.17 && P.y < 2.5 });
  const flesh = (p, i, k) => (rnd(i * 5 + k, 8) < .3 ? SKIN2 : SKIN);
  blob(.232, 2.262, 0, .062, .058, .09, hd, flesh, 12, 6);   // muzzle
  blob(.222, 2.215, 0, .05, .042, .068, hd, (p, i, k) => p.y < 2.205 ? UNDER : SKIN2, 12, 6);   // chin
  rod([[.268, 2.262, -.062], [.29, 2.256, -.034], [.297, 2.254, 0], [.29, 2.256, .034], [.268, 2.262, .062]], .0065, hd, () => CREASE, 5);   // mouth
  loft([[2.41, .245, .012, .024], [2.375, .262, .02, .025], [2.34, .28, .03, .034], [2.316, .287, .033, .046], [2.296, .275, .022, .04]].map(([y, x, d, w]) => ring(y, x, 0, d, d, w, hd, 8)), flesh);   // nose
  for (const s of [1, -1]) {
    blob(.302, 2.306, s * .02, .009, .007, .01, hd, CREASE, 6, 3);
    blob(.2, 2.318, s * .07, .052, .042, .05, hd, SKIN, 10, 6);   // cheekbones
    blob(.246, 2.374, s * .052, .014, .0115, .018, hd, EYE, 8, 4); blob(.2595, 2.372, s * .052, .005, .0065, .0065, hd, AMBER, 6, 3); blob(.262, 2.3755, s * .0495, .002, .002, .002, hd, GLINT, 5, 3);
  }
  loft([-.125, -.09, -.052, -.016, .016, .052, .09, .125].map((z, i) => { const e = Math.abs(z) / .125, c = V(.258 - .06 * e * e, 2.406 - .01 * (1 - e) + .004 * e, z); c.s = hd; return { c, pts: Array.from({ length: 7 }, (_, k) => { const a = k / 7 * TAU, p = V(c.x + Math.cos(a) * (.044 - .016 * e), c.y + Math.sin(a) * (.027 - .008 * e), z); p.s = hd; return p; }) }; }), (p, i, k) => p.y > 2.415 ? HAIR[1] : lerp3(SKIN2, CREASE, .45));   // brow
  for (let k = 0; k < 13; k++) {   // beard, and tufts along the brow
    const z = (k - 6) / 6, q = rnd(k, 44); lock(V(.268 - .085 * z * z, 2.214 + .06 * z * z, z * .1), V(-.12, -1, z * .1).normalize(), V(1, 0, z * .8).normalize(), .16 + .08 * q, .04, .014, .02, HAIR[k % 3], hd);
    lock(V(.262 - .06 * z * z, 2.432, z * .115), V(-.7, .75, z * .3).normalize(), V(.7, .7, 0).normalize(), .12 + .05 * q, .036, .012, .012, HAIR[(k + 1) % 4], hd);
  }

  // ---- arms, to the knees; leathery hands ----
  for (const [sd, s] of [['R', 1], ['L', -1]]) {
    const sk = armSkin(sd), h = one('hand' + sd), z0 = s * .485;
    loft(skinned(ARM, sk, s, 12), fuzz);
    coat(ARM, { from: 2.13, to: .97, step: .076, n: 15, long: (y, a) => (y > 1.12 ? .2 : .13) + (y < 1.5 && Math.cos(a) < .2 ? .09 : 0), wide: .07, skin: sk, side: s, lift: .022, tip: .034 });
    const hand = (p, i, k) => rnd(i * 3 + k, 21) < .35 ? SKIN2 : SKIN;
    loft([[1.0, .03, .052, .036], [.94, .036, .064, .042], [.87, .042, .076, .045], [.81, .046, .076, .038], [.785, .046, .066, .028]].map(([y, x, d, w]) => ring(y, x, z0, d, d, w, h, 10)), hand);
    for (let f = 0; f < 4; f++) {
      const x = .108 - f * .042, l = [.92, 1, .95, .78][f], r = [.022, .023, .022, .019][f];
      rod([[x, .81, z0], [x + .006, .81 - .07 * l, z0 + s * .004], [x + .012, .81 - .13 * l, z0 - s * .012], [x + .012, .81 - .175 * l, z0 - s * .036]], [r, r, r * .92, r * .62], h, hand, 6);
    }
    rod([[.085, .93, z0 - s * .012], [.128, .885, z0 - s * .024], [.146, .83, z0 - s * .036], [.146, .785, z0 - s * .05]], [.027, .026, .023, .014], h, hand, 6);
    for (let k = 0; k < 7; k++) { const q = rnd(k, 60 + s); lock(V(-.03 + k * .022, .965 - .02 * q, z0 + s * .036), V(.05, -1, 0).normalize(), V(0, 0, s), .09 + .06 * q, .045, .012, .012, HAIR[k % 4], h); }   // hair over the back of the hand

    // ---- legs, shaggiest down the calf ----
    const lk = legSkin(sd), ft = one('foot' + sd), zf = s * .19;
    loft(skinned(LEG, lk, s, 12), fuzz);
    coat(LEG, { from: 1.2, to: .13, step: .076, n: 16, long: (y, a) => (y < .3 ? .13 : .22) + (y < .62 && y > .3 && Math.cos(a) < .1 ? .07 : 0), wide: .075, skin: lk, side: s, lift: .024, tip: .034 });

    // ---- feet: more than half a metre long, hair thinning out raggedly over the instep ----
    const FOOT = [[-.155, .03, .028, .035], [-.135, .055, .05, .06], [-.07, .075, .07, .074], [.02, .082, .078, .082], [.1, .07, .066, .092], [.18, .054, .05, .104], [.25, .042, .038, .11], [.3, .034, .03, .104]];
    const inner = -s, skew = (x) => inner * .02 * clamp((x - .05) / .25, 0, 1), sole = (p) => p.y < .02;
    loft(FOOT.map(([x, cy, hh, w]) => { const c = V(x, cy, zf + skew(x)); c.s = ft; return { c, pts: Array.from({ length: 12 }, (_, k) => { const a = (k + .5) / 12 * TAU, u = Math.cos(a), v = Math.sin(a), p = V(x, Math.max(.004, cy + (v > 0 ? hh * v : cy * 1.25 * v)), zf + skew(x) + w * Math.sign(u) * Math.abs(u) ** .8); p.s = ft; return p; }) }; }),
      (p, i, k) => sole(p) ? SKIN2 : p.x < .125 + .035 * Math.sin(p.z * 70 + 1) ? UNDER : rnd(i * 7 + k, 31) < .3 ? SKIN3 : SKIN);
    const topAt = (x) => { let i = 1; while (i < FOOT.length - 1 && FOOT[i][0] < x) i++; const A = FOOT[i - 1], C = FOOT[i], k = clamp((x - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
    for (let r = 0; r < 7; r++) for (let k = 0; k < 9; k++) {
      const u = (k + (r % 2) / 2) / 8.5 * 2 - 1, q = rnd(r * 11 + k, 70 + s), x = -.075 + r * .036 + (q - .5) * .03; if (r > 4 && q < .3 * (r - 4) + .25 * Math.abs(u)) continue;   // (sparser toward the toes, and shorter down the sides)
      const [, cy, hh, w] = topAt(x), a = Math.acos(clamp(u, -.98, .98)), out = V(.1, Math.sin(a), u).normalize(), P = V(x, cy + hh * Math.sin(a), zf + skew(x) + w * u);
      lock(P, V(1, -.34 - .25 * Math.abs(u), u * .15).normalize(), out, (.075 + .075 * q) * (1 - .25 * Math.abs(u)), .042, .013, .008, HAIR[(k + r) % 4], ft);
    }
    [[.325, .046, .036, .034, .062], [.335, .03, .027, .025, -.008], [.322, .027, .024, .023, -.056], [.3, .024, .022, .021, -.099], [.272, .021, .02, .019, -.134]].forEach(([x, rx, ry, rz, o], i) => {   // big toe on the inside
      const z = zf + skew(.3) + inner * o * .84; blob(x, ry * .96, z, rx, ry, rz, ft, (p, j, k) => p.y < .012 ? SKIN2 : j > 3 ? SKIN3 : SKIN, 8, 5);
      blob(x + rx * .62, ry * 1.5, z, rx * .3, ry * .22, rz * .55, ft, NAIL, 6, 3);
    });
  }

  if (S !== 1) for (let i = 0; i < b.pos.length; i++) b.pos[i] *= S;
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// ---- animation ----
export const STRIDE = 2.05 * S;   // metres covered by one full cycle (two steps)
const at = (n) => BODY.joints.find((j) => j[0] === n)[2], THIGH = BODY.thigh, SHIN = BODY.shin;

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, look, the way he turns his head (radians) }.
// He walks with his knees always bent, rolling from heel to toe, his trunk pitched forward and his long arms swinging.
export function poseSasquatch(m, u, { t, moving, look = 0 }) {
  const cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle), w = moving, still = 1 - moving, breath = Math.sin(t * 1.3), sway = Math.sin(t * .55);
  u.sk = BODY;
  const dip = -(.045 * still + .1 * w + .025 * w * Math.cos(2 * TAU * (cycle - .05))) * S, legs = {};
  for (const [sd, off, side] of [['R', 0, -1], ['L', .5, 1]]) {
    const ph = (cycle + off) % 1, stance = .62, sw = Math.max(0, (ph - stance) / (1 - stance)), p = ph / stance;
    const x = w * STRIDE * (sw ? stance * (sw - .5) - Math.sin(TAU * sw) / TAU : stance / 2 - ph) + side * .06 * still * S;
    const tilt = w * (sw ? -.46 + ease(sw * 1.2) * .66 : .2 * (1 - ease(p / .18)) - .46 * ease((p - .62) / .38));
    const y = (w * .13 * Math.sin(Math.PI * sw) ** 2 + .35 * Math.sin(Math.max(0, -tilt)) + .15 * Math.sin(Math.max(0, tilt))) * S;
    const dy = at('thighR')[1] + dip - at('footR')[1] - y, d = Math.min(Math.hypot(x, dy), THIGH + SHIN - .003);
    const lift = Math.atan2(x, dy) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1)), knee = Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1)) - Math.PI;
    legs[sd] = [lift, knee, tilt - lift - knee];
  }
  const lean = -.21 - .08 * w + .012 * breath;
  bend(m, u, {
    armR: [-.05 - .02 * sway * still, -lean * .75 + w * -.5 * c + .02 * breath * still, 0], foreR: .16 + w * (.2 - .16 * c), handR: .06,
    armL: [.05 + .02 * sway * still, -lean * .75 + w * .5 * c + .02 * breath * still, 0], foreL: .16 + w * (.2 + .16 * c),
    chest: [.035 * w * c + .02 * sway * still, -.16 * w * c + look * .3, lean], head: [0, look * .7 + .1 * w * c, -lean * .8], hipsY: .15 * w * c, step: 0, legs, dip,
  }, { cycle, w, r: 0, alert: 0, still, moving, stride: { walk: STRIDE, run: STRIDE } });
}
