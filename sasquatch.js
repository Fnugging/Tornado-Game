// The Sasquatch: 8 and a half feet of shaggy reddish-brown hair, on a skeleton of his own: long arms, no neck to speak of, bent knees
// and huge feet, bare from about half way down. One mesh like the game's people (people.js), facing +X, right hand on +Z.
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, JOINTS, Skinned, one, mix, sculptor, bend, skeleton } from './people.js';

const BIG = 1.17;   // his head's size, against the drawing below
const FEET = [1.3, 1.15, 1.24];   // how much longer, deeper and wider his feet are than drawn below
const S = .986;   // his whole size (set so he stands 2.59 m, 8 ft 6)
const HAIR = [0x743c23, 0x6b361f, 0x7c4329, 0x844b2f, 0x61301b].map(hue), UNDER = hue(0x5a2d1a), DEEP = hue(0x35190e);
const [SKIN, SKIN2, SKIN3, CREASE] = [0xa27860, 0x8d6550, 0xb58c72, 0x55352a].map(hue), [LIP, LIP2] = [0x9c5f50, 0x8a5243].map(hue), [NAIL, EYE, AMBER, GLINT] = [0xb59a78, 0x140d0a, 0x9a5a1e, 0xf0d9b0].map(hue);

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
const TRUNK = [[2.56, 0, 0, .03, .05, .04], [2.48, -.005, 0, .06, .11, .115], [2.39, .005, 0, .1, .175, .185], [2.31, .03, 0, .11, .24, .25], [2.23, .04, 0, .16, .285, .325], [2.14, .04, 0, .22, .32, .39], [2.04, .03, 0, .25, .335, .42], [1.9, .03, 0, .28, .31, .42], [1.74, .03, 0, .3, .285, .395],
  [1.58, .025, 0, .315, .262, .375], [1.42, .015, 0, .305, .275, .375], [1.28, 0, 0, .255, .295, .365], [1.16, 0, 0, .22, .265, .34], [1.05, 0, 0, .13, .15, .17]];
const HEAD = [[2.632, -.045, 0, .025, .035, .026], [2.606, -.035, 0, .055, .07, .06], [2.565, -.008, 0, .09, .1, .1], [2.5, .04, 0, .115, .13, .135], [2.43, .1, 0, .105, .165, .157], [2.35, .125, 0, .05, .175, .165], [2.27, .125, 0, .06, .165, .165], [2.2, .12, 0, .1, .15, .15], [2.13, .1, 0, .09, .13, .12]];
const ARM = [[2.15, .01, .33, 0.109, 0.12, 0.087], [2.07, .01, .38, 0.158, 0.164, 0.125], [1.93, 0, .415, 0.164, 0.164, 0.131], [1.76, -.01, .44, 0.14, 0.142, 0.118], [1.6, -.018, .46, 0.12, 0.122, 0.104], [1.5, -.02, .47, 0.118, 0.122, 0.102], [1.38, -.012, .474, 0.129, 0.129, 0.107], [1.22, .008, .48, 0.109, 0.113, 0.094], [1.08, .022, .484, .075, .08, .064], [.98, .03, .485, .062, .066, .048]];
const LEG = [[1.27, 0, .165, .25, .29, .2], [1.12, .005, .19, .262, .28, .222], [.97, .01, .197, .242, .25, .21], [.82, .018, .2, .208, .206, .184], [.69, .022, .2, .18, .174, .162], [.56, .01, .2, .152, .196, .158], [.42, -.002, .2, .138, .2, .15], [.28, 0, .197, .12, .152, .126], [.17, 0, .193, .108, .118, .106], [.09, 0, .19, .094, .098, .09]];

export function sasquatchGeometry() {
  const b = new Skinned(), { ring, loft, blob, rod } = sculptor(b);
  const hd = one('head');
  const trunkSkin = (y) => y > 2.12 ? mix('chest', 'head', ease((y - 2.12) / .22) * .8) : y > 1.4 ? mix('hips', 'chest', ease((y - 1.4) / .24)) : one('hips');
  const armSkin = (sd) => (y) => y > 1.98 ? mix('chest', 'arm' + sd, ease((2.2 - y) / .2)) : y > 1.4 ? mix('arm' + sd, 'fore' + sd, ease((1.6 - y) / .2)) : mix('fore' + sd, 'hand' + sd, ease((1.06 - y) / .1));
  const legSkin = (sd) => (y) => y > .95 ? mix('hips', 'thigh' + sd, ease((1.3 - y) / .26)) : y > .56 ? mix('thigh' + sd, 'shin' + sd, ease((.79 - y) / .2)) : mix('shin' + sd, 'foot' + sd, ease((.24 - y) / .14));
  const spot = ([y, cx, cz, f, bk, w], a, side = 1) => { const c = Math.cos(a), s = Math.sin(a); return V(cx + c * (c > 0 ? f : bk), y, side * cz + s * w); };

  // one lock of hair: a soft flat clump rooted across `P`, waving a little to one side, its rounded end lying close over the next
  const lock = (P, down, out, long, wide, lift, tip, tone, s, top = true) => {
    const across = down.clone().cross(out).normalize(), wave = (rnd(P.x * 90 + P.y * 37, P.z * 53) - .5) * long * .45, pt = (u, v, w) => { const q = P.clone().addScaledVector(across, u).addScaledVector(down, v).addScaledVector(out, w); q.s = s; return q; };
    const A = pt(-wide / 2, 0, -.012), C = pt(wide / 2, 0, -.012), R = pt(wave * .3, long * .34, lift), T = pt(wave - wide * .17, long * .95, tip), U = pt(wave + wide * .17, long, tip), dim = lerp3(tone, UNDER, .12);
    b.tri(A, R, T, tone, out.clone().sub(across.clone().multiplyScalar(.2))); b.tri(R, C, U, dim, out.clone().add(across.clone().multiplyScalar(.2))); b.tri(R, U, T, tone, out);
    if (top) b.tri(A, C, R, tone, out.clone().sub(down));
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
  const swell = (from, k) => { for (let i = from; i < b.pos.length; i += 3) { const e = 1 + (BIG - 1) * k(b.pos[i + 1]); b.pos[i] = .06 + (b.pos[i] - .06) * e; b.pos[i + 1] = 2.14 + (b.pos[i + 1] - 2.14) * e; b.pos[i + 2] *= e; } };
  loft(skinned(TRUNK, trunkSkin, 1, 18), fuzz);
  coat(TRUNK, { from: 2.52, to: 1.04, step: .092, n: 27, long: (y, a) => (y < 1.35 ? .22 : .19) + (Math.cos(a) < -.3 ? .03 : 0), wide: .12, skin: trunkSkin, lift: .015, tip: .006, bare: (P, a) => P.y > 2.27 && Math.cos(a) > .3 });

  swell(0, (y) => ease((y - 2.14) / .2));

  // ---- head: a pointed crown, heavy brow, flat nose and a wide jaw set low and forward ----
  const headFrom = b.pos.length;
  loft(skinned(HEAD, () => hd, 1, 18), fuzz);
  coat(HEAD, { from: 2.63, to: 2.12, step: .058, n: 20, long: (y, a) => Math.cos(a) > .35 && y > 2.42 ? Math.max(.035, (y - 2.435) * .95) : .15 + (y < 2.36 ? .06 : 0), wide: .088, skin: () => hd, lift: .012, tip: .006, bare: (P) => P.x > .15 && Math.abs(P.z) < .13 && P.y < 2.455 });
  // his face is one sculpted sheet: how far forward it stands at each height and width. A deep scowl, sunken eyes, a broad flat nose, a long upper lip
  const hump = (y, z, y0, z0, sy, sz) => Math.exp(-(((y - y0) / sy) ** 2) - ((z - z0) / sz) ** 2);
  const browAt = (z) => 2.38 + .42 * Math.min(z, .085) - .25 * Math.max(0, z - .085), lipAt = (z) => 2.236 - 3.6 * z * z;
  const front = (y, z) => {
    z = Math.abs(z); let x = .25 - 3.6 * z * z - 1.3 * Math.max(0, y - 2.415) - .2 * Math.max(0, 2.215 - y);
    x += .052 * Math.exp(-(((y - browAt(z)) / .021) ** 2)) * (1 - ease((z - .085) / .05)) - .046 * hump(y, z, 2.358, .055, .02, .032);   // brow, eye sockets
    x += .013 * hump(y, z, 2.333, .06, .009, .028) + .03 * hump(y, z, 2.315, .092, .02, .024) - .02 * hump(y, z, 2.268, .088, .022, .02);   // bags, cheekbones, hollow cheeks
    const n = clamp((2.392 - y) / .085, 0, 1) * (y > 2.292 ? 1 : Math.exp(-(((y - 2.292) / .009) ** 2)));   // nose: a wide wedge, flaring at the nostrils
    x += n * (.012 + .034 * n) * Math.exp(-((z / (.022 + .022 * n)) ** 4)) + .03 * hump(y, z, 2.304, .046, .015, .016) + .016 * hump(y, z, 2.31, 0, .017, .024);
    x += .034 * hump(y, z, 2.25, 0, .036, .066) + .018 * hump(y, z, 2.216, 0, .012, .046) - .016 * Math.exp(-(((y - lipAt(z)) / .006) ** 2)) * (1 - ease((z - .07) / .02));   // muzzle, lower lip, mouth
    x += .0045 * Math.sin((y - 2.44) / .022 * TAU + z * 14) * ease((y - 2.43) / .012) * ease((2.48 - y) / .02) * (1 - ease((z - .06) / .05));   // a furrowed forehead
    return x - .015 * Math.exp(-(((z - .066 - (2.315 - y) * .3) / .0085) ** 2)) * ease((2.335 - y) / .02) * ease((y - 2.24) / .02);   // the fold from nostril to mouth
  };
  const on = (y, z, off = 0, slim = 1) => { const v = V(front(y, z * slim) + off, y, z * slim); v.s = hd; return v; };
  {
    const Y = [2.488, 2.479, 2.47, 2.4615, 2.453, 2.4445, 2.43, 2.418, 2.406, 2.394, 2.382, 2.37, 2.358, 2.346, 2.335, 2.325, 2.314, 2.304, 2.294, 2.284, 2.272, 2.26, 2.25, 2.241, 2.233, 2.225, 2.215, 2.203, 2.188, 2.17];
    const Z = [0, .012, .024, .036, .049, .062, .076, .091, .107, .124, .142], W = [...Z.slice(1).reverse().map((z) => -z), ...Z], grid = Y.map((y) => W.map((z) => on(y, z, Math.abs(z) > .14 ? -.06 : 0, 1 - 3.6 * Math.max(0, y - 2.445))));
    const tone = (y, z, q) => {   // darker where it's sunken, paler where it stands out, lined across the brow
      const dent = (front(y + .014, z) + front(y - .014, z) + front(y, z + .014) + front(y, z - .014)) / 4 - front(y, z), base = lerp3(SKIN2, SKIN, .35 + .5 * q);
      return dent > 0 ? lerp3(base, CREASE, clamp(dent * 110, 0, .95)) : lerp3(base, SKIN3, clamp(-dent * 90, 0, .9));
    };
    for (let i = 1; i < Y.length; i++) for (let k = 1; k < W.length; k++) b.quad(grid[i - 1][k - 1], grid[i - 1][k], grid[i][k], grid[i][k - 1], tone((Y[i] + Y[i - 1]) / 2, (W[k] + W[k - 1]) / 2, rnd(i * 23 + k, 5)), V(1, 0, 0));
    const lips = [-.08, -.066, -.05, -.033, -.016, 0, .016, .033, .05, .066, .08];
    rod(lips.map((z) => on(lipAt(z), z, .003).toArray()), .0036, hd, () => DEEP, 5);
    for (const [dy, r, c] of [[.0068, .0042, LIP2], [-.0078, .0058, LIP]]) rod(lips.map((z) => { const e = 1 - (z / .086) ** 2; return [front(lipAt(z), z) + .001 + .008 * e, lipAt(z) + dy * (.3 + .7 * e), z]; }), r, hd, () => c, 6);   // the line of his mouth
    for (const s of [1, -1]) {
      blob(front(2.361, .053) + .001, 2.3605, s * .053, .013, .0115, .0205, hd, EYE, 10, 5); blob(front(2.361, .053) + .0105, 2.3605, s * .051, .0045, .0068, .0072, hd, AMBER, 7, 3); blob(front(2.361, .053) + .0142, 2.3632, s * .048, .0018, .002, .002, hd, GLINT, 5, 3);
      for (const [dy, r, c] of [[.0115, .0052, SKIN2], [-.0112, .0042, SKIN3]]) rod([.031, .042, .053, .064, .075].map((z) => { const e = 1 - ((z - .053) / .023) ** 2; return [front(2.361, .053) + .002 + .0085 * e, 2.3605 + dy * (.35 + .65 * e) + (z - .053) * .22, s * z]; }), r, hd, () => c, 5);   // heavy lids
      blob(front(2.295, .027) - .001, 2.2925, s * .027, .006, .0058, .0135, hd, DEEP, 7, 3);   // nostrils
      for (const [z0, z1, y0, y1] of [[.011, .009, 2.4, 2.432]]) rod([0, .5, 1].map((k) => on(y0 + (y1 - y0) * k, s * (z0 + (z1 - z0) * k), .0004).toArray()), .0014, hd, () => lerp3(SKIN2, CREASE, .6), 4);   // frown lines
    }
  }
  // hair all round it: low on the forehead, wild down the cheeks, and a full beard that hides any neck
  for (let r = 0; r < 3; r++) for (let k = 0; k < 26; k++) {
    const q = rnd(k + r * 40, 44), a = (k + (r % 2) / 2 + (q - .5) * .5) / 26 * TAU, up = Math.sin(a), side = Math.cos(a), z = side * (.13 + r * .012) * (up > 0 ? 1 - .1 * up : 1), y = 2.318 + up * (up > 0 ? .135 : .13) - r * .012 * (up < 0 ? 1 : -1), x = Math.max(.12, .25 - 3.6 * z * z - 1.3 * Math.max(0, y - 2.415)) - r * .02 + (up < 0 ? .04 * up * up * up * up : 0);
    const down = up > .75 ? V(-1, .28, side * .55) : V(-.2 - .1 * q, -1, side * (.4 + .25 * q)), long = up > .75 ? .09 + .05 * q : (.15 + .11 * q) * (up < -.5 ? 1.25 : 1);
    lock(V(x, y, z), down.normalize(), V(up > .75 ? .35 : .8, up > .75 ? .9 : 0, side * .7).normalize(), long, .064, .014, .012, HAIR[Math.floor(q * 40) % 5], hd);
  }

  // his hairline: uneven locks lying down over the forehead, to just above the brow
  for (let r = 0; r < 3; r++) for (let k = 0; k < 13; k++) {
    const q = rnd(k + r * 17, 71), z = (k + (r % 2) / 2 - 6 + (q - .5) * .5) * .0195, y = 2.449 + r * .018 + .12 * Math.abs(z) * .3, P = on(y, z, .003), D = on(y - .03, z, .003).sub(P); D.z += z * .12;
    const down = D.normalize(), out = V(-down.y, down.x, z * 3).normalize(); lock(P, down, out, .036 + .016 * q + r * .016, .036, .008, .006, HAIR[(k * 3 + r) % 5], hd);
  }
  // a moustache in two halves, parted under the nose and drooping past the corners of his mouth
  for (const s of [1, -1]) for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) {
    const q = rnd(k + r * 9, 90 + s), z = .04 + k * .0085 + r * .004, y = 2.277 - r * .011 - k * .0022;
    lock(on(y, s * z, .001), V(-.12, -1, s * (.55 + .09 * k)).normalize(), V(1, .1, s * .35).normalize(), .042 + k * .0125 + .014 * q, .024, .009, .008, HAIR[(k * 2 + r) % 5], hd);
  }
  swell(headFrom, () => 1);

  // ---- arms, to the knees; leathery hands ----
  for (const [sd, s] of [['R', 1], ['L', -1]]) {
    const sk = armSkin(sd), h = one('hand' + sd), z0 = s * .485;
    loft(skinned(ARM, sk, s, 12), fuzz);
    coat(ARM, { from: 2.13, to: .97, step: .084, n: 14, long: (y, a) => (y > 1.12 ? .17 : .12) + (y < 1.5 && Math.cos(a) < .2 ? .06 : 0), wide: .098, skin: sk, side: s, lift: .013, tip: .006 });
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
    coat(LEG, { from: 1.31, to: .13, step: .086, n: 17, long: (y, a) => (y < .3 ? .12 : .18) + (y < .62 && y > .3 && Math.cos(a) < .1 ? .05 : 0), wide: .115, skin: lk, side: s, lift: .014, tip: .007 });

    // ---- feet: two thirds of a metre long, hair thinning out raggedly over the instep ----
    const FOOT = [[-.155, .03, .028, .035], [-.135, .055, .05, .06], [-.07, .075, .07, .074], [.02, .082, .078, .082], [.1, .07, .066, .092], [.18, .054, .05, .104], [.25, .042, .038, .11], [.3, .034, .03, .104]];
    const inner = -s, first = b.pos.length, skew = (x) => inner * .02 * clamp((x - .05) / .25, 0, 1), sole = (p) => p.y < .02;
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
    for (let i = first; i < b.pos.length; i += 3) { b.pos[i] = (b.pos[i] + .02) * FEET[0] - .02; b.pos[i + 1] *= FEET[1]; b.pos[i + 2] = zf + (b.pos[i + 2] - zf) * FEET[2]; }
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
    const y = (w * .13 * Math.sin(Math.PI * sw) ** 2 + .35 * FEET[0] * Math.sin(Math.max(0, -tilt)) + .15 * FEET[0] * Math.sin(Math.max(0, tilt))) * S;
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
