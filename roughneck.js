// The Raging Roughneck: an oil-field hand who guards a derrick and throws pipe wrenches at the storm.
// This file has his shape, his skeleton and his animations; what he does (pacing, spotting the storm, throwing) is
// moveRoughneck() in main.js, with its numbers in ROUGHNECK (config.js).
// He is one mesh, 6 feet tall without the hat, facing +X, right hand on +Z. Every corner follows one or two
// bones, so knees and elbows bend without gaps and he still costs a single draw call.
import * as THREE from 'three';
import { Builder } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const hue = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---- skeleton: [name, parent, joint] in the rest pose (standing, arms hanging) ----
const GRIP = [.04, .884, .286];   // the middle of the right fist, where the wrench's handle runs through
const JOINTS = [
  ['hips', -1, [0, .95, 0]], ['chest', 0, [0, 1.07, 0]], ['head', 1, [.005, 1.56, 0]],
  ['armR', 1, [0, 1.465, .205]], ['foreR', 3, [-.004, 1.2, .262]], ['handR', 4, [.018, .955, .282]],
  ['armL', 1, [0, 1.465, -.205]], ['foreL', 6, [-.004, 1.2, -.262]], ['handL', 7, [.018, .955, -.282]],
  ['thighR', 0, [0, .93, .1]], ['shinR', 9, [0, .52, .104]], ['footR', 10, [0, .1, .108]],
  ['thighL', 0, [0, .93, -.1]], ['shinL', 12, [0, .52, -.104]], ['footL', 13, [0, .1, -.108]],
  ['wrench', 5, GRIP],
];
const B = Object.fromEntries(JOINTS.map(([n], i) => [n, i]));
const THIGH = .41, SHIN = .42;

// ---- shape ----
// A Builder that also notes which bones each corner follows: points carry .s = [bone, other bone, the other's share].
class Skinned extends Builder {
  constructor() { super(); this.skin = []; }
  tri(a, b, c, tone, out) {
    if (out && b.clone().sub(a).cross(c.clone().sub(a)).dot(out) < 0) [b, c] = [c, b];
    if (typeof tone === 'function') { super.tri(a, b, c, 1); this.col.splice(-9, 9, ...tone(a), ...tone(b), ...tone(c)); }   // (dirt that spreads across faces: coloured corner by corner)
    else super.tri(a, b, c, tone);
    for (const v of [a, b, c]) this.skin.push(...v.s);
  }
}
const one = (bone) => [B[bone], B[bone], 0];
const mix = (a, b, w) => [B[a], B[b], w];

const COVER = [0x82868a, 0x777b7f, 0x6d7175, 0x606468].map(hue);
const [SEAM, OIL, GRIME, BELT, ZIP] = [0x505458, 0x1f2022, 0x494c4f, 0x2a2828, 0xa4a9ad].map(hue);
const [TEE, TEE2] = [0xc9c9c6, 0xaeb0b0].map(hue);
const [SKIN, RUDDY, TAN, SOOT] = [0xc98f6a, 0xb8764f, 0xa9704e, 0x5e4536].map(hue);
const [HAIR, HAIR2, EYE, INK, TEETH] = [0x35241a, 0x4a3324, 0xf2e9d6, 0x17120f, 0xe6dcc0].map(hue);
const [HAT, HAT2, HATDIRT, HATOIL] = [0xe9e4d4, 0xd6cfbb, 0xa99b80, 0x6b5f50].map(hue);
const [BOOT, BOOT2, SOLE, STEEL, STEEL2] = [0x5a3d28, 0x46301f, 0x211c19, 0xa3a7a8, 0x7d8182].map(hue);
const [RED, RED2, REDDARK, JAW, NUT] = [0xd2261c, 0xb51d16, 0x8a1812, 0xb4b7b6, 0x6f6a63].map(hue);

// soft patches of dirt, the same every time: 0..1 at a point, bigger numbers dirtier
const patch = (p, k) => .5 + .5 * Math.sin(p.x * 21 + k * 2.1 + 2 * Math.sin(p.y * 13 + k)) * Math.cos(p.z * 19 - p.y * 9 + k * 1.7);
const front = (k, n) => Math.min((k + 1) % n, n - 1 - k);   // how far round from the front a ring's face is
const fleck = (i, k) => (i * 17 + k * 13 + i * k * 7) % 11;

const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const near = (p, x, y, z, r) => Math.max(0, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / r);
// grey cloth, its tone shifting a little from face to face, with oil and grime soaked into it: worst down the
// thighs, on the knees and hems, over the belly and where he wipes his hands
const clothAt = (tone, dark = 0) => (p) => {
  const d = .42 * patch(p, 1) + .3 * patch(V(p.x * 1.9, p.y * 1.7, p.z * 1.9), 5) + dark
    + .75 * near(p, .1, .53, Math.sign(p.z) * .1, .12) + .5 * near(p, .1, .78, Math.sign(p.z) * .13, .17) + .45 * near(p, .13, 1.17, .06, .17) + .3 * near(p, .15, 1.36, -.12, .1) + .4 * Math.max(0, 1 - p.y / .34);
  return lerp3(lerp3(tone, GRIME, clamp((d - .27) * 2.6, 0, .85)), OIL, clamp((d - .52) * 2.8, 0, .92));
};
const skinAt = (tone) => (p) => {   // soot on the cheekbone, brow, jaw and forearms
  const d = Math.max(1.9 * near(p, .085, 1.695, .055, .055), 1.9 * near(p, .08, 1.655, -.06, .055), 1.6 * near(p, .1, 1.775, -.03, .05), .9 * near(p, .125, 1.69, .01, .025), p.y < 1.2 ? (patch(p, 6) - .45) * 1.3 : 0);
  return lerp3(tone, SOOT, clamp(d, 0, .85));
};
const hatAt = (tone) => (p) => { const q = p.clone().multiplyScalar(1.5), d = .6 * patch(q, 9) + .4 * patch(q, 3); return lerp3(lerp3(tone, HATDIRT, clamp((d - .36) * 2.6, 0, .9)), HATOIL, clamp((d - .64) * 3, 0, .85)); };

export function roughneckGeometry() {
  const b = new Skinned();
  // a level ring of n corners: x from cx-back to cx+front, z half-width w; sq < 1 squares it off
  const ring = (y, cx, cz, front, back, w, s, n = 12, sq = 1) => {
    const c = V(cx, y, cz); c.s = s;
    return { c, pts: Array.from({ length: n }, (_, k) => {
      const a = (k + .5) / n * TAU, co = Math.cos(a), si = Math.sin(a), f = (v) => Math.sign(v) * Math.abs(v) ** sq;
      const v = V(cx + f(co) * (co > 0 ? front : back), y, cz + f(si) * w); v.s = s; return v;
    }) };
  };
  const loft = (rings, paint, caps = [true, true]) => {
    for (let i = 1; i < rings.length; i++) {
      const A = rings[i - 1], C = rings[i], n = A.pts.length, mid = A.c.clone().lerp(C.c, .5);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, p = A.pts[k].clone().add(A.pts[j]).add(C.pts[j]).add(C.pts[k]).multiplyScalar(.25);
        b.quad(A.pts[k], A.pts[j], C.pts[j], C.pts[k], paint(p, i, k, n), p.clone().sub(mid));
      }
    }
    for (const [on, i, o] of [[caps[0], 0, 1], [caps[1], rings.length - 1, rings.length - 2]]) if (on) {
      const R = rings[i], out = R.c.clone().sub(rings[o].c), n = R.pts.length;
      for (let k = 0; k < n; k++) b.tri(R.c, R.pts[k], R.pts[(k + 1) % n], paint(R.c, i, k, n), out);
    }
  };
  // a rounded lump, n sides by m bands
  const blob = (x, y, z, rx, ry, rz, s, paint, n = 8, m = 5) => {
    const rings = [];
    for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + Math.PI * clamp(i / m, .06, .94), r = Math.cos(a); rings.push(ring(y + ry * Math.sin(a), x, z, rx * r, rx * r, rz * r, s, n)); }
    loft(rings, typeof paint === 'function' ? paint : () => paint);
  };
  // a run of cross-sections along x: [x, cy, half height, half width], eight-sided with cut corners
  const bar = (rows, s, paint, [ox, oy, oz] = [0, 0, 0]) => {
    const rings = rows.map(([x, cy, h, w]) => {
      const c = V(ox + x, oy + cy, oz); c.s = s;
      return { c, pts: [[1, .55], [.55, 1], [-.55, 1], [-1, .55], [-1, -.55], [-.55, -1], [.55, -1], [1, -.55]].map(([u, v]) => { const p = V(ox + x, oy + cy + u * h, oz + v * w); p.s = s; return p; }) };
    });
    loft(rings, paint);
  };

  // cloth: grey, uneven, blackened by oil on the thighs, knees, cuffs and belly
  const cloth = (p, i, k, dark = 0) => clothAt(COVER[clamp((fleck(i, k) < 4 ? 1 : 0) + (dark > .1 ? 1 : 0), 0, 3)], dark * .3);

  // the collar, folded over and lying open, with a V of grubby T-shirt under it
  const collarAndTee = () => {
    const sk = one('chest'), at = (x, y, z) => { const p = V(x, y, z); p.s = sk; return p; };
    // the shirt: a panel a few millimetres off the chest, and its neckband
    const rows = [[1.4, .003, .165, .163], [1.43, .02, .156, .154], [1.485, .046, .123, .119], [1.53, .056, .095, .087], [1.566, .052, .075, .062]];
    for (let i = 1; i < rows.length; i++) for (const s of [1, -1]) {
      const [y0, w0, c0, e0] = rows[i - 1], [y1, w1, c1, e1] = rows[i];
      b.quad(at(c0, y0, 0), at(e0, y0, s * w0), at(e1, y1, s * w1), at(c1, y1, 0), (p) => lerp3(TEE, TEE2, clamp(patch(p, 2) * 1.4 - .3, 0, 1)), V(1, .5, 0));
    }
    loft([ring(1.556, .004, 0, .078, .07, .072, sk, 12), ring(1.576, .004, 0, .075, .07, .071, sk, 12), ring(1.586, .003, 0, .069, .068, .068, sk, 12), ring(1.58, .003, 0, .062, .062, .062, sk, 12)], () => TEE2, [false, false]);
    // the edges of the opening, from the collar down to the top of the zip
    for (const s of [1, -1]) loft([[.119, 1.492, .056], [.147, 1.445, .034], [.163, 1.4, .006]].map(([x, y, z]) => ({ c: at(x, y, s * z), pts: [at(x + .008, y, s * (z + .002)), at(x + .002, y, s * (z + .018)), at(x - .02, y, s * (z + .02)), at(x - .02, y, s * z)] })), () => COVER[3]);
    // the collar: up from inside, over the fold and down outside, its points spread on the chest
    const N = 13, prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.55, end = ease((Math.abs(u) - .55) / .45), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y) => at((co > 0 ? .004 : -.004) + co * rf, y, si * rw);
      return [q(.082, .082, 1.55 - .03 * end), q(.086 + .006 * end, .088, 1.612 - .04 * end), q(.096 + .008 * end, .1, 1.61 - .042 * end), q(.118 + .028 * end, .134 - .012 * end, 1.552 - .072 * end), q(.109 + .028 * end, .124 - .012 * end, 1.548 - .07 * end)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], mid = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(mid.x, 0, mid.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k > 2 ? COVER[3] : clothAt(COVER[k === 0 ? 3 : fleck(j, k) < 5 ? 1 : 0]), k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) {   // the collar's two front edges
      const A = prof[j], out = V(1, 0, j ? 1 : -1); out.z = -Math.sign(A[2].z);
      b.quad(A[0], A[1], A[2], A[3], COVER[2], out); b.tri(A[0], A[3], A[4], COVER[2], out);
    }
  };

  // ---- body: seat, waist, deep chest and sloping shoulders in one skin ----
  const T = (y, cx, f, bk, w, s, sq = .82) => ring(y, cx, 0, f, bk, w, s, 16, sq);
  loft([
    T(.835, 0, .05, .06, .1, one('hips')), T(.875, 0, .105, .125, .172, one('hips')), T(.94, 0, .118, .143, .186, one('hips')),
    T(1.01, 0, .118, .132, .176, mix('hips', 'chest', .15)), T(1.07, 0, .114, .12, .166, mix('hips', 'chest', .5)), T(1.14, .003, .118, .12, .17, mix('hips', 'chest', .85)),
    T(1.22, .006, .13, .128, .188, one('chest')), T(1.3, .008, .152, .138, .21, one('chest')), T(1.37, .008, .162, .146, .224, one('chest')),
    T(1.43, .004, .148, .146, .226, one('chest')), T(1.485, 0, .118, .132, .204, one('chest'), .9), T(1.53, 0, .09, .106, .145, one('chest'), 1), T(1.565, .002, .07, .078, .09, one('chest'), 1),
  ], (p, i, k, n) => {
    const m = front(k, n);   // 0 = front, 7 = back
    return cloth(p, i, m * 3 + (k > 7 ? 1 : 0), p.y < 1.25 && p.x > .05 ? .1 : 0);
  });
  // the zip in its flap down the front, and two buttoned breast pockets
  const zip = [[.9, .108], [.94, .116], [1.0, .117], [1.07, .114], [1.14, .12], [1.22, .134], [1.3, .158], [1.37, .167], [1.402, .16]].map(([y, x], i) => {
    const sk = y < 1 ? one('hips') : mix('hips', 'chest', clamp((y - .97) / .19, 0, 1)), c = V(x, y, 0); c.s = sk;
    return { c, pts: [[.004, .0085], [.004, -.0085], [-.02, -.012], [-.02, .012]].map(([u, z]) => { const p = V(x + u, y, z); p.s = sk; return p; }) };
  });
  loft(zip, (p, i, k) => k === 0 ? ZIP : SEAM);
  for (const s of [1, -1]) {
    bar([[-.02, 0, .044, .044], [.0, 0, .044, .044], [.004, 0, .038, .038]], one('chest'), (p) => clothAt(COVER[2])(p), [.155, 1.345, s * .106]);
    bar([[-.02, 0, .014, .047], [.004, 0, .014, .047], [.008, 0, .009, .042]], one('chest'), () => SEAM, [.153, 1.386, s * .106]);
  }
  collarAndTee();
  // tool belt with a steel buckle, a pouch on the left hip and an oily red rag in the back pocket
  const waist = mix('hips', 'chest', .3);
  loft([ring(1.012, 0, 0, .124, .138, .182, waist, 16, .82), ring(1.016, 0, 0, .13, .145, .189, waist, 16, .82), ring(1.056, 0, 0, .127, .137, .181, waist, 16, .82), ring(1.06, 0, 0, .12, .13, .174, waist, 16, .82)], () => BELT, [false, false]);
  blob(.132, 1.036, 0, .012, .024, .032, waist, ZIP, 6, 2);
  bar([[-.05, 0, .045, .02], [-.04, 0, .062, .03], [.05, 0, .062, .03], [.06, 0, .045, .02]], one('hips'), (p) => p.y > .985 ? BELT : SEAM, [.01, .965, -.212]);
  bar([[-.012, .05, .02, .035], [-.02, 0, .05, .045], [-.008, -.055, .04, .05], [.004, -.06, .025, .03]], one('hips'), (p, i, k) => k % 3 ? REDDARK : OIL, [-.15, .9, .08]);

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- leg: heavy thigh, bagged knee, calf, and a hem bunched over the boot ----
    const L = (y, x, f, bk, w, sk, z = .102) => ring(y, x, s * z, f, bk, w, sk, 10, .9);
    loft([
      L(.955, 0, .08, .09, .068, mix('hips', thigh, .35), .096), L(.89, 0, .1, .112, .083, mix('hips', thigh, .7), .098), L(.81, .004, .102, .105, .088, one(thigh), .1), L(.7, .006, .092, .092, .083, one(thigh)),
      L(.6, .006, .08, .078, .075, mix(thigh, shin, .15)), L(.555, .01, .082, .07, .073, mix(thigh, shin, .35)), L(.515, .012, .082, .066, .071, mix(thigh, shin, .55)), L(.465, .006, .074, .072, .069, mix(thigh, shin, .85)),
      L(.38, -.006, .068, .084, .07, one(shin), .104), L(.28, -.004, .066, .078, .068, one(shin), .106), L(.205, 0, .072, .076, .07, one(shin), .107), L(.17, .002, .08, .083, .077, mix(shin, foot, .15), .107), L(.15, .002, .076, .079, .073, mix(shin, foot, .2), .107), L(.152, .002, .05, .05, .05, mix(shin, foot, .2), .107),
    ], (p, i, k, n) => {
      if (i >= 12) return GRIME;
      return cloth(p, i + (s > 0 ? 3 : 8), k, 0);
    }, [false, true]);
    // ---- steel-toe boot: shaft, laced instep, bare scuffed steel cap, thick sole and heel ----
    const fz = s * .108, fs = one(foot);
    loft([ring(.2, 0, fz, .054, .058, .053, mix(shin, foot, .3), 12), ring(.13, .002, fz, .06, .062, .054, mix(shin, foot, .75), 12), ring(.085, .008, fz, .075, .07, .055, fs, 12), ring(.032, .006, fz, .09, .078, .056, fs, 12)], (p, i, k) => fleck(i, k) < 4 ? BOOT2 : BOOT, [false, false]);
    bar([[.03, .078, .05, .046], [.08, .07, .044, .05], [.125, .062, .036, .053], [.142, .06, .034, .054]], fs, (p, i, k) => k < 1 || k > 6 ? (i % 2 ? SEAM : BOOT2) : p.y < .045 ? OIL : BOOT, [0, 0, fz]);
    bar([[.136, .066, .041, .056], [.165, .064, .04, .057], [.2, .057, .034, .051], [.222, .047, .022, .037], [.231, .041, .009, .018]], fs, (p, i, k) => k === 3 || k === 5 ? GRIME : fleck(i, k) < 4 ? STEEL2 : STEEL, [0, 0, fz]);
    bar([[-.086, .017, .015, .04], [-.07, .017, .017, .057], [.02, .017, .017, .054], [.13, .017, .017, .063], [.19, .017, .017, .057], [.232, .018, .014, .033]], fs, (p) => p.y > .025 ? GRIME : SOLE, [0, 0, fz]);

    // ---- arm: a round shoulder, filled-out sleeve rolled below the elbow, thick bare forearm ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 10, .95);
    loft([
      A(1.54, 0, .028, .03, .196, .03, one(arm)), A(1.525, 0, .056, .058, .2, .054, one(arm)), A(1.487, 0, .078, .08, .21, .07, one(arm)), A(1.44, 0, .083, .083, .22, .073, one(arm)), A(1.38, .004, .079, .074, .23, .067, one(arm)),
      A(1.315, .008, .077, .068, .241, .063, one(arm)), A(1.255, .003, .065, .064, .252, .058, mix(arm, fore, .15)), A(1.2, 0, .06, .062, .261, .056, mix(arm, fore, .5)), A(1.165, .003, .063, .062, .265, .058, mix(arm, fore, .85)),
    ], (p, i, k) => cloth(p, i + (s > 0 ? 5 : 2), k, p.y < 1.25 ? .12 : 0), [true, false]);
    loft([A(1.178, .003, .064, .063, .264, .059, one(fore)), A(1.172, .003, .072, .071, .264, .067, one(fore)), A(1.138, .005, .071, .068, .267, .065, one(fore)), A(1.133, .005, .056, .053, .267, .051, one(fore))], (p, i, k) => fleck(i, k) < 4 ? COVER[1] : COVER[0], [false, true]);   // the rolled cuff
    loft([
      A(1.15, .004, .053, .05, .266, .048, one(fore)), A(1.1, .007, .057, .053, .27, .05, one(fore)), A(1.045, .011, .05, .046, .275, .044, one(fore)), A(.99, .015, .038, .036, .28, .034, one(fore)), A(.955, .018, .034, .032, .283, .029, mix(fore, hand, .5)),
      A(.925, .026, .042, .038, .293, .026, one(hand)), A(.89, .036, .05, .044, .305, .022, one(hand)), A(.866, .038, .044, .04, .306, .018, one(hand)),
    ], (p, i, k) => skinAt(p.y < .96 ? TAN : fleck(i, k) < 4 ? RUDDY : SKIN), [false, false]);
    // a closed fist round the wrench: four fingers curling under and back up, the thumb across them
    const finger = (pts, r) => {
      const rings = pts.map(([x, y, z], i) => {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dir = V(c[0] - a[0], c[1] - a[1], s * (c[2] - a[2])).normalize();
        const u = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), w = dir.clone().cross(u), o = V(x, y, s * z); o.s = one(hand);
        return { c: o, pts: Array.from({ length: 5 }, (_, k) => { const t = k / 5 * TAU, v = o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); v.s = o.s; return v; }) };
      });
      loft(rings, (p, i, k) => i === 1 ? RUDDY : fleck(i, k) < 3 ? SOOT : TAN);
    };
    for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .0215; finger([[x, .872, .31], [x, .852, .295], [x, .855, .268], [x, .886, .257]], .0105 - (j === 3 ? .0015 : 0)); }
    finger([[.05, .925, .286], [.078, .912, .272], [.08, .897, .26], [.066, .886, .253]], .0115);
  }

  // ---- neck and head ----
  loft([ring(1.5, 0, 0, .06, .062, .064, one('chest'), 12), ring(1.57, .004, 0, .062, .064, .064, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .06, .064, .062, one('head'), 12), ring(1.68, .014, 0, .05, .06, .056, one('head'), 12)],
    (p, i, k) => fleck(i, k) < 5 ? RUDDY : SKIN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, one('head'), 14, .92);
  loft([
    H(1.598, .05, .03, .034, .03), H(1.608, .042, .058, .056, .05), H(1.632, .03, .075, .078, .064), H(1.66, .024, .081, .092, .071), H(1.69, .02, .083, .104, .075),
    H(1.718, .018, .084, .11, .078), H(1.744, .018, .08, .112, .078), H(1.762, .018, .088, .112, .078), H(1.79, .014, .088, .108, .076), H(1.815, .008, .07, .09, .064),
  ], (p, i, k, n) => {
    const m = front(k, n);
    if (m >= 5 && p.y > 1.66 || m === 4 && p.y > 1.71) return fleck(i, k) < 5 ? HAIR2 : HAIR;   // cropped hair under the hat, and sideburns
    if (p.y < 1.665 && m < 5) return skinAt(fleck(i, k) < 6 ? TAN : RUDDY);   // stubble
    return skinAt(m === 2 && p.y < 1.72 ? RUDDY : SKIN);   // smudged across one cheekbone, the brow and the other side of the jaw
  });
  const hd = one('head');
  // broken nose
  bar([[-.004, .034, .012, .009], [.012, .012, .03, .012], [.026, -.002, .021, .017], [.034, -.006, .01, .01]], hd, (p, i, k) => i === 3 ? RUDDY : p.z > .004 ? SOOT : SKIN, [.095, 1.712, 0]);
  for (const s of [1, -1]) {
    blob(-.002, 1.712, s * .083, .02, .031, .011, hd, (p) => p.x > 0 ? RUDDY : SKIN, 7, 3);   // ears
    // eyes set under a scowl: heavy brows dropping hard toward the nose
    blob(.092, 1.738, s * .034, .012, .0095, .0165, hd, EYE, 6, 3);
    blob(.1025, 1.7375, s * .031, .0045, .007, .0065, hd, INK, 5, 2);
    const brow = [[.012, 1.746], [.034, 1.757], [.058, 1.764]].map(([z, y], i) => {
      const x = [.112, .107, .09][i], h = [.0085, .009, .005][i], c = V(x, y, s * z); c.s = hd;
      return { c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => { const p = V(x + u * .008, y + v * h, s * z); p.s = hd; return p; }) };
    });
    loft(brow, () => HAIR);
    blob(.094, 1.641, s * .03, .011, .026, .0095, hd, HAIR, 6, 4);   // the goatee's sides
  }
  // goatee: moustache and a full chin tuft round bared teeth
  blob(.103, 1.669, 0, .012, .0105, .036, hd, (p, i, k) => fleck(i, k) < 4 ? HAIR2 : HAIR, 8, 3);
  blob(.1, 1.648, 0, .0085, .009, .023, hd, TEETH, 6, 2);
  blob(.083, 1.608, 0, .031, .032, .035, hd, (p, i, k) => fleck(i, k) < 4 ? HAIR2 : HAIR, 9, 4);

  // ---- hard hat: ribbed shell, a brim longer in front, knocked about and grimy ----
  const hat = (y, r, rib) => { const R = ring(y, .004, 0, .127 * r, .134 * r, .105 * r, hd, 16); if (rib) R.pts.forEach((v, k) => { if ([0, 15, 7, 8].includes(k)) v.y += rib; }); return R; };
  const scuff = (p, i, k) => hatAt(fleck(i, k) < 4 ? HAT2 : HAT);
  loft([hat(1.772, 1), hat(1.8, .995), hat(1.832, .95, .002), hat(1.866, .83, .005), hat(1.892, .6, .008), hat(1.906, .3, .009), hat(1.909, .06, .009)], scuff);
  loft([ring(1.775, .004, 0, .122, .128, .1, hd, 16), ring(1.765, .012, 0, .176, .15, .125, hd, 16), ring(1.772, .012, 0, .178, .152, .127, hd, 16), ring(1.784, .004, 0, .126, .133, .104, hd, 16)], (p, i, k) => i === 1 ? HATDIRT : scuff(p, i, k + 3), [false, false]);
  bar([[-.1, -.012, .008, .012], [-.05, .006, .011, .013], [0, .012, .011, .013], [.05, .006, .011, .013], [.1, -.012, .008, .012]], hd, scuff, [.004, 1.9, 0]);

  wrenchInto(bar, one('wrench'), GRIP);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A 34-inch pipe wrench along +X from the hand: I-beam handle, housing, knurled nut, and a hook jaw over the heel jaw.
function wrenchInto(bar, s, at) {
  const red = (p, i, k) => fleck(i, k) < 3 ? RED2 : patch(p, 7) > .86 ? REDDARK : RED;
  bar([[-.14, 0, .012, .009], [-.132, 0, .023, .014], [-.1, 0, .02, .012], [0, 0, .017, .0115], [.26, 0, .025, .015], [.4, 0, .036, .021], [.47, 0, .058, .029], [.56, .002, .058, .029], [.572, .004, .05, .025]], s, red, at);
  bar([[.569, .012, .056, .023], [.596, .014, .06, .024], [.604, .014, .054, .02]], s, (p, i) => i > 1 ? STEEL2 : JAW, at);          // heel jaw
  bar([[.42, -.076, .016, .013], [.5, -.076, .018, .015], [.64, -.078, .021, .017], [.7, -.07, .031, .02], [.735, -.055, .03, .018]], s, red, at);   // hook jaw's shank
  bar([[.676, -.002, .06, .02], [.684, .004, .072, .022], [.715, .002, .07, .023], [.742, -.008, .046, .017]], s, (p, i, k) => i === 1 ? JAW : red(p, i, k), at);   // and its hook
  bar([[.466, -.076, .026, .024], [.472, -.076, .031, .029], [.518, -.076, .031, .029], [.524, -.076, .026, .024]], s, (p, i, k) => k % 2 ? NUT : STEEL2, at);
}
// the one that flies: the same wrench, turning about its middle
export function wrenchGeometry() {
  const b = new Builder();
  const bar = (rows, s, paint, [ox, oy, oz]) => {
    const rings = rows.map(([x, cy, h, w]) => ({ c: V(ox + x, oy + cy, oz), pts: [[1, .55], [.55, 1], [-.55, 1], [-1, .55], [-1, -.55], [-.55, -1], [.55, -1], [1, -.55]].map(([u, v]) => V(ox + x, oy + cy + u * h, oz + v * w)) }));
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < 8; k++) {
      const A = rings[i - 1], C = rings[i], j = (k + 1) % 8, p = A.pts[k].clone().add(A.pts[j]).add(C.pts[j]).add(C.pts[k]).multiplyScalar(.25);
      b.quad(A.pts[k], A.pts[j], C.pts[j], C.pts[k], paint(p, i, k), p.clone().sub(A.c.clone().lerp(C.c, .5)));
    }
    for (const [i, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) for (let k = 0; k < 8; k++) b.tri(rings[i].c, rings[i].pts[k], rings[i].pts[(k + 1) % 8], paint(rings[i].c, i, k), rings[i].c.clone().sub(rings[o].c));
  };
  wrenchInto(bar, null, [-.36, 0, 0]);
  return b.geometry();
}

// ---- animation ----
export const THROW = { time: 1.2, release: .5, reload: .9 };   // seconds: the whole throw, letting go, and the next wrench in hand
export const STRIDE = { walk: 1.28, run: 2.5 };                // metres covered by one full cycle (two steps)

// the throw, as poses at moments in time: arms [out, forward], chest [tip, turn, lean], and so on (radians)
const KEYS = [
  { t: .3, armR: [-.5, 3.0], foreR: 1.55, handR: .15, armL: [.25, 1.45], foreL: .25, chest: [.05, -.6, .16], head: [0, .5, -.05], hipsY: -.3, step: 1 },
  { t: .38, armR: [-.45, 3.1], foreR: 1.7, handR: .2, armL: [.25, 1.55], foreL: .2, chest: [.05, -.66, .2], head: [0, .55, -.08], hipsY: -.3, step: 1 },
  { t: .5, armR: [-.25, 2.15], foreR: .3, handR: -.1, armL: [.35, .5], foreL: .9, chest: [0, .3, -.22], head: [0, -.2, .1], hipsY: .15, step: 1 },
  { t: .64, armR: [.12, .75], foreR: .25, handR: -.2, armL: [.4, -.35], foreL: 1.0, chest: [0, .6, -.42], head: [0, -.4, .3], hipsY: .25, step: 1 },
  { t: .88, armR: [-.35, -.75], foreR: 1.0, handR: 0, armL: [.2, .25], foreL: .6, chest: [0, -.1, -.08], head: [0, .1, .02], hipsY: 0, step: .7 },
  { t: 1.2, armR: [-.12, .2], foreR: .75, handR: 0, armL: [.12, .2], foreL: .6, chest: [0, 0, -.04], head: [0, 0, 0], hipsY: 0, step: 0 },
];
const blendVal = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
function throwPose(t) {
  let i = 1; while (i < KEYS.length - 1 && KEYS[i].t < t) i++;
  const a = KEYS[i - 1], b = KEYS[i], k = ease((t - a.t) / (b.t - a.t)), out = {};
  for (const n in a) out[n] = blendVal(a[n], b[n], k);
  return out;
}

const bones = JOINTS.map(() => new THREE.Matrix4()), world = JOINTS.map(() => new THREE.Matrix4());
const turn = JOINTS.map(() => new THREE.Euler()), _m = new THREE.Matrix4();
const OFFSET = JOINTS.map(([, p, j]) => p < 0 ? V(...j) : V(...j).sub(V(...JOINTS[p][2])));

// One foot over a stride: planted and sliding back exactly as fast as he moves, heel off, swung through, heel down.
function footAt(phase, stance, length, height) {
  const p = phase / stance, sw = Math.max(0, (phase - stance) / (1 - stance));
  const x = sw === 0 ? length * (stance / 2 - phase) : length * (stance * (sw - .5) - Math.sin(TAU * sw) / TAU);
  const tilt = sw === 0 ? .28 * (1 - ease(p / .2)) - .72 * ease((p - .6) / .4) : -.72 + ease(sw * 1.15) * 1.0;
  return { x, tilt, y: height * Math.sin(Math.PI * sw) ** 2 + .19 * Math.sin(Math.max(0, -tilt)) + .085 * Math.sin(Math.max(0, tilt)) };
}
// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing seconds or -1, alert 0..1 }.
// u.wrench false hides the one in his hand. Idle breathes, shifts his weight, looks about and slaps the wrench in his palm.
export function poseRoughneck(m, u, how) {
  const { t, moving, run, throwing = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run;
  const breath = Math.sin(t * (1.9 + alert * 2.2)), sway = Math.sin(t * .7), look = Math.sin(t * .43) * Math.sin(t * .29 + 1);
  const slap = Math.max(0, Math.sin(t * 3.1)) ** 3 * (.5 + .5 * Math.sin(t * .55)) * (1 - alert);
  const pose = {
    armR: [-.1 - .03 * sway * still, w * (-.24 * c + .04) + r * (-.75 * c - .1) + still * (.2 + .06 * breath * .5)],
    foreR: w * .28 + r * (1.35 - .25 * c) + still * (.95 - .3 * slap + .15 * alert),
    handR: -.12 * still, armL: [.1, w * (.4 * c + .02) + r * (.85 * c - .1) + still * (.32 + .02 * breath)],
    foreL: w * (.25 + .12 * c) + r * (1.45 + .2 * c) + still * (1.0 + .1 * alert),
    chest: [.02 * sway * still, -(w * .1 + r * .24) * c, -.05 * w - .24 * r - still * (.02 + .1 * alert) + .012 * breath],
    head: [0, (w * .08 + r * .2) * c + .55 * look * still * (1 - alert), .03 * w + .17 * r + .07 * alert],
    hipsY: (w * .09 + r * .16) * c, step: .35 * alert * still,
  };
  pose.armL[0] = .1 - still * .42; pose.armR[0] += still * .14;   // idle: both hands brought in front, wrench over the open palm
  if (throwing >= 0) {
    const k = ease(throwing / .22) * (1 - ease((throwing - THROW.time + .22) / .22)), T = throwPose(Math.max(throwing, KEYS[0].t));
    for (const n in T) if (n !== 't') pose[n] = blendVal(pose[n], T[n], k);
  }
  // legs: solved from where each foot is, so nothing slides
  const step = pose.step * still, dip = -.005 - .02 * alert * still - .035 * step - w * (.03 - .016 * Math.cos(2 * TAU * (cycle - .29))) - r * (.075 - .05 * Math.cos(2 * TAU * (cycle - .52)));
  for (const e of turn) e.set(0, 0, 0);
  turn[B.hips].set(0, pose.hipsY, 0);
  turn[B.chest].set(...pose.chest); turn[B.chest].y -= pose.hipsY;
  turn[B.head].set(...pose.head);
  turn[B.armR].set(pose.armR[0], 0, pose.armR[1]); turn[B.foreR].z = pose.foreR; turn[B.handR].z = pose.handR;
  turn[B.armL].set(pose.armL[0], 0, pose.armL[1]); turn[B.foreL].z = pose.foreL;
  turn[B.wrench].z = -.22 * moving * (1 - run);   // the head hangs a little as he walks
  for (const [S, off, side] of [['R', 0, -1], ['L', .5, 1]]) {
    const ph = (cycle + off) % 1, a = footAt(ph, .6, STRIDE.walk, .085), g = footAt(ph, .34, STRIDE.run, .3);
    const x = w * a.x + r * g.x + side * (.2 * step + .025 * still), y = w * a.y + r * g.y, tilt = w * a.tilt + r * g.tilt;
    const dy = .93 + dip - .1 - y, d = Math.min(Math.hypot(x, dy), THIGH + SHIN - .002);
    const lift = Math.atan2(x, dy) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1));
    const knee = Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1)) - Math.PI;
    turn[B['thigh' + S]].set(0, -pose.hipsY, lift); turn[B['shin' + S]].z = knee; turn[B['foot' + S]].z = tilt - lift - knee;
  }
  for (let i = 0; i < JOINTS.length; i++) {
    const p = JOINTS[i][1];
    _m.makeRotationFromEuler(turn[i]).setPosition(OFFSET[i]);
    if (i === B.wrench && u.wrench === false) _m.scale(_s.set(1e-4, 1e-4, 1e-4));
    if (p < 0) { world[i].copy(_m); world[i].elements[13] += dip; } else world[i].multiplyMatrices(world[p], _m);
    bones[i].copy(world[i]).multiply(_m.makeTranslation(-JOINTS[i][2][0], -JOINTS[i][2][1], -JOINTS[i][2][2]));
  }
  const at = m.geometry.attributes.position, P = at.array, skin = u.skin;
  if (!u.rest) { u.rest = P.slice(); m.geometry.boundingSphere.radius += .9; }   // (room for a raised arm)
  const R = u.rest;
  for (let i = 0; i < P.length; i += 3) {
    const x = R[i], y = R[i + 1], z = R[i + 2], a = bones[skin[i]].elements, k = skin[i + 2];
    let X = a[0] * x + a[4] * y + a[8] * z + a[12], Y = a[1] * x + a[5] * y + a[9] * z + a[13], Z = a[2] * x + a[6] * y + a[10] * z + a[14];
    if (k) {
      const q = bones[skin[i + 1]].elements;
      X += (q[0] * x + q[4] * y + q[8] * z + q[12] - X) * k; Y += (q[1] * x + q[5] * y + q[9] * z + q[13] - Y) * k; Z += (q[2] * x + q[6] * y + q[10] * z + q[14] - Z) * k;
    }
    P[i] = X; P[i + 1] = Y; P[i + 2] = Z;
  }
  at.needsUpdate = true;
}
const _s = new THREE.Vector3();
// where the wrench in his hand is, as last posed, in his own space
export const wrenchMatrix = (out) => out.copy(world[B.wrench]);
