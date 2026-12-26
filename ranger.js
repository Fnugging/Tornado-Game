// The Lonely Lookout: the ranger who lives at the top of the fire lookout, watching for smoke. She's no enemy. She has a skeleton of
// her own (shorter than the men's, narrower in the shoulder and wider in the hip) and a pair of binoculars on a strap round her neck.
// This file has her shape and her animations; where she walks and looks is moveRanger() in main.js, with its numbers in RANGER (config.js).
import * as THREE from 'three';
import { CREST, SHIELD, crestArt } from './crest.js';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, JOINTS, Skinned, one, mix, sculptor, blendVal, bend, tailor, skeleton } from './people.js';

const SHIRT = [0x9a9ea3, 0x91959b, 0xa4a8ad, 0x767a81].map(hue), [SHIRTSEAM, BUTTON] = [0x666a71, 0x4c4f56].map(hue);
const GREEN = [0x2f4232, 0x2a3c2d, 0x35493a, 0x212f24].map(hue);
const SNOW = hue(0xf0ece0);
const [BELT, BELT2, BRASS, BRASS2] = [0x33221a, 0x271912, 0xd9ae4a, 0xa67e2c].map(hue);
const [SKIN, SKIN2, FLUSH, LIP, LIP2] = [0xe4b18f, 0xd8a181, 0xdc7f6a, 0xc05f58, 0xcf7a6f].map(hue);
const [EYE, INK, IRIS, IRIS2, TEETH, LASH, SHINE] = [0xf8f4ea, 0x15131a, 0x2f7fd0, 0x1d5796, 0xf7f1e4, 0x4a3222, 0xffffff].map(hue);
const HAIR = [0xe0b863, 0xd0a44f, 0xedcb7e, 0xb58a3e].map(hue), BROW = hue(0xa57c3c);
const STRAW = [0xdfc594, 0xd5b984, 0xe7d0a4, 0xb99b66].map(hue), [BAND, BAND2] = [0x4a2f20, 0x38221a].map(hue);
const [BOOT, BOOT2, BOOT3, SOLE, LACE] = [0x3b2820, 0x2e1f19, 0x4a342a, 0x191514, 0x8a3b2c].map(hue);
const [BLACK, BLACK2, BLACK3, GLASS, GLASS2, STEEL] = [0x24262a, 0x1a1c1f, 0x33363b, 0x4f7f9c, 0x9cc7da, 0x8d9297].map(hue);

// ---- her skeleton: the same bones as the men's, in her own places. The binoculars hang from her chest on the `tool` bone ----
const HUNG = [.176, 1.118, 0];   // where they hang
const HERS = {
  hips: [0, .9, 0], chest: [0, 1.02, 0], head: [.005, 1.45, 0], armR: [0, 1.355, .166], foreR: [-.004, 1.11, .21], handR: [.016, .885, .23],
  thighR: [0, .88, .088], shinR: [0, .49, .092], footR: [0, .095, .095], tool: HUNG, gripR: HUNG,   // (gripR, the men's second hand, carries the ends of her binoculars' strap: it goes where they go without turning)
};
export const WOMAN = skeleton(JOINTS.map(([n, p]) => { const at = HERS[n] ?? HERS[n.replace(/L$/, 'R')]; return [n, n === 'tool' || n === 'gripR' ? 1 : p, HERS[n] ? at : [at[0], at[1], -at[2]]]; }), { crown: .4, keeps: true });

// her shirt and trousers: [height, middle, front, back, half width, squareness]
const TOP = [
  [.985, .002, .093, .097, .139, .86], [1.02, .002, .099, .103, .144, .86], [1.06, .003, .1, .101, .143, .86], [1.11, .005, .107, .102, .148, .86], [1.155, .007, .122, .106, .156, .85], [1.195, .008, .135, .11, .162, .85],
  [1.235, .008, .134, .114, .166, .85], [1.28, .006, .121, .116, .17, .84], [1.325, .003, .106, .114, .172, .84], [1.365, 0, .093, .108, .164, .86], [1.4, -.002, .077, .093, .132, .92], [1.428, 0, .062, .072, .088, 1],
];
const SEAT = [
  [.85, 0, .108, .132, .18, .87], [.91, 0, .104, .123, .17, .86], [.96, .001, .097, .107, .153, .86], [1.0, .002, .093, .098, .14, .86],
];
const lerpRow = (rows, y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const A = rows[i - 1], C = rows[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
const waist = (y) => { const k = clamp((y - .93) / .19, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seatAt = (y, z) => { const k = ease((.93 - y) / .18) * Math.max(ease(Math.abs(z) / .08), ease((.8 - y) / .05)); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : waist(y); };

export function rangerGeometry() {
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b), shirt = tailor(b, TOP, (y) => waist(y), SHIRTSEAM);
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const box = (c, u, w, s) => ({ c, pts: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(w, j); p.s = s; return p; }) });
  const twill = (p, i, k) => { const tone = SHIRT[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0]; return (q) => lerp3(tone, SHIRT[3], clamp((patch(q, 3) - .7) * .5, 0, .2)); };
  const wool = (p, i, k) => GREEN[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0];
  // what's made between here and `fn` being called is moved by it: heads and hands are worked out at the men's size and fitted to her
  const fitted = (make, fn) => { const from = b.pos.length; make(); for (let i = from; i < b.pos.length; i += 3) { const [x, y, z] = fn(b.pos[i], b.pos[i + 1], b.pos[i + 2]); b.pos[i] = x; b.pos[i + 1] = y; b.pos[i + 2] = z; } };
  const strap = (pts, wide, thick, s, paint) => loft(pts.map(([q, n], i) => {
    const t = pts[Math.min(pts.length - 1, i + 1)][0].clone().sub(pts[Math.max(0, i - 1)][0]).normalize(), u = n.clone().addScaledVector(t, -n.dot(t)).normalize(), c = q.clone(), sk = Array.isArray(s[0]) ? s[i] : s; c.s = sk;
    return box(c, t.clone().cross(u).multiplyScalar(wide), u.multiplyScalar(thick), sk);
  }), paint);

  const worn = [];   // where in b.pos what the strap lies on begins and ends
  // ---- trousers to the waist, the shirt tucked into them, and her belt ----
  // (one piece: rings down to FORK, where each half carries on as a leg, closed by the seam that runs under from back to front)
  const FORK = .872, UNDER = .062, HALF = 14, SEAM = 8, cloth = (p, i, k) => lerp3(GREEN[0], wool(p, i, k), .3);
  const hipAt = (y, a) => { const [, cx, f, bk, w, sq] = lerpRow(SEAT, y), co = Math.cos(a), si = Math.sin(a), pw = (v) => Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** sq, z = pw(si) * w; return at(cx + pw(co) * (co > 0 ? f : bk), y, z, seatAt(y, z)); };
  // the corners round a leg, evenly spaced, and round the hips each straight above its own, so the weave runs straight down through the join
  const pow = (v, q) => Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** q, LEAN = Math.PI / 3, turns = Array.from({ length: HALF + SEAM }, (_, j) => j <= HALF ? -LEAN + (Math.PI + 2 * LEAN) * j / HALF : Math.PI + LEAN + (Math.PI - 2 * LEAN) * (j - HALF) / SEAM);
  const over = turns.slice(0, HALF + 1).map((a, j) => { const v0 = Math.sin(LEAN) ** .92, h = Math.asin(clamp(((pow(Math.sin(a), .92) + v0) / (1 + v0)), 0, 1) ** (1 / .87)); return j === 0 ? 0 : j === HALF ? Math.PI : j <= HALF / 2 ? h : Math.PI - h; });
  loft([1.0, .975, .95, .925, .9, FORK].map((y) => ({ c: V(0, y, 0), pts: Array.from({ length: HALF * 2 }, (_, j) => hipAt(y, j <= HALF ? over[j] : -over[HALF * 2 - j])) })), cloth, [false, false]);
  worn.push(b.pos.length);
  loft(TOP.slice(0, -1).map(([y, cx, f, bk, w, sq]) => ring(y, cx, 0, f, bk, w, waist(y), 24, sq)), twill, [false, false]);
  { const at2 = (y, o) => { const [, cx, f, bk, w, sq] = lerpRow(TOP, y); return ring(y, cx, 0, f + o, bk + o, w + o, waist(y), 24, sq); };
    loft([at2(.986, .001), at2(.987, .0075), at2(1.0, .0085), at2(1.015, .0075), at2(1.016, .001)], (p, i, k) => i === 1 || i === 4 ? BELT2 : fleck(i, k) < 4 ? BELT2 : BELT, [false, false]);
    for (const z of [-.112, -.068, .068, .112]) shirt.panel([[.979, z - .006, z + .006], [1.022, z - .006, z + .006]], 1, .0125, () => GREEN[0], 1);   // belt loops
    const c = shirt.on(1.0, 0, 1, .0125), q = (y, z) => [c.x + .0015, 1.0 + y, z];
    rod([q(-.0165, -.021), q(-.0165, .021), q(.0165, .021), q(.0165, -.021), q(-.0165, -.021)], .0032, c.s, (p, i, k) => k % 2 ? BRASS : BRASS2, 6); rod([q(0, -.02), q(0, .004)], .0024, c.s, () => BRASS, 5); }

  // ---- the shirt's front: placket and buttons, pleated pockets under pointed flaps, a gold badge, a name plate ----
  shirt.panel([1.022, 1.07, 1.12, 1.165, 1.2, 1.24, 1.29, 1.342].map((y) => [y, -.0135, .0135]), 1, .0055, (p, i, j) => SHIRT[j === 1 ? 0 : 2], 2);
  for (const y of [1.05, 1.105, 1.16, 1.215, 1.27, 1.325]) { const c = shirt.on(y, 0, 1, .0085); blob(c.x, c.y, c.z, .003, .0056, .0056, c.s, BUTTON, 8, 3); }
  for (const s of [1, -1]) {
    const c = s * .079, w = .034;
    shirt.panel([[1.152, c - w * .72, c + w * .72], [1.162, c - w, c + w], [1.2, c - w * 1.02, c + w * 1.02], [1.248, c - w, c + w]], 1, .0095, twill, 4);
    for (const d of [-.0075, .0075]) shirt.panel([[1.156, c + d - .0015, c + d + .0015], [1.2, c + d - .0015, c + d + .0015], [1.24, c + d - .0015, c + d + .0015]], 1, .0135, () => SHIRT[3], 1);   // the pleat
    // the flap, dipping to a point in the middle
    const F = Array.from({ length: 7 }, (_, j) => { const u = j / 3 - 1; return [c + u * w * 1.08, 1.2305 - .0115 * (1 - Math.abs(u)) + (Math.abs(u) > .9 ? .003 : 0)]; });
    for (let j = 1; j < 7; j++) { const [z0, y0] = F[j - 1], [z1, y1] = F[j], P = (y, z, o) => shirt.on(y, z, 1, o);
      b.quad(P(1.252, z0, .015), P(1.252, z1, .015), P(1.258, z1, .001), P(1.258, z0, .001), SHIRT[2], V(.4, 1, 0));
      b.quad(P(y0 + .004, z0, .0165), P(y1 + .004, z1, .0165), P(1.252, z1, .015), P(1.252, z0, .015), SHIRT[j % 2 ? 0 : 2], V(1, 0, 0)); b.quad(P(y0, z0, .016), P(y1, z1, .016), P(y1 + .004, z1, .0165), P(y0 + .004, z0, .0165), SHIRT[3], V(1, 0, 0));
      b.quad(P(y0, z0, .016), P(y1, z1, .016), P(y1, z1, .008), P(y0, z0, .008), SHIRTSEAM, V(0, -1, 0)); }
    for (const [j, d] of [[0, -1], [6, 1]]) b.quad(shirt.on(F[j][1], F[j][0], 1, .016), shirt.on(1.252, F[j][0], 1, .015), shirt.on(1.252, F[j][0], 1, .001), shirt.on(F[j][1], F[j][0], 1, .001), SHIRTSEAM, V(0, 0, d));
    const q = shirt.on(1.2305, c, 1, .018); blob(q.x, q.y, q.z, .003, .0056, .0056, q.s, BUTTON, 8, 3);
  }
  {
    // the badge: a gold shield with a rim, an eagle's wings across its top, and a boss
    const y0 = 1.297, z0 = -.083, pts = [[0, -.0235], [.0105, -.0185], [.0165, -.008], [.0165, .006], [.02, .0145], [.0125, .0175], [.006, .0165], [0, .0215]], O = [...pts, ...pts.slice(1, -1).reverse().map(([z, y]) => [-z, y])], n = O.length;
    const P = (j, k, off) => shirt.on(y0 + O[(j + n) % n][1] * k, z0 + O[(j + n) % n][0] * k, 1, off), c = shirt.on(y0, z0, 1, .0095);
    for (let j = 0; j < n; j++) { b.quad(P(j, 1, .001), P(j + 1, 1, .001), P(j + 1, .98, .007), P(j, .98, .007), BRASS2, V(.5, O[j][1], O[j][0])); b.quad(P(j, .98, .007), P(j + 1, .98, .007), P(j + 1, .78, .006), P(j, .78, .006), BRASS, V(1, 0, 0)); b.tri(c, P(j, .78, .006), P(j + 1, .78, .006), j % 2 ? BRASS2 : lerp3(BRASS, BRASS2, .4), V(1, 0, 0)); }
    blob(c.x, c.y, c.z, .003, .0062, .0062, c.s, BRASS, 8, 3);
    shirt.panel([[1.2665, .058, .1], [1.279, .058, .1]], 1, .0055, () => BRASS, 3); shirt.panel([[1.2705, .064, .094], [1.275, .064, .094]], 1, .0095, () => BELT, 3);   // the name plate
  }
  // the open neck, and the collar: a stand round the back of it, folded over into two pointed wings
  {
    // her neck, widening down into her chest in one sweep: [height, middle, front, back, half-width, how square]
    const NECK = [[1.385, .001, .0855, .074, .084, .9], [1.398, .001, .0795, .07, .079, .9], [1.411, .002, .0715, .064, .072, .92], [1.425, .0025, .063, .058, .065, .95], [1.44, .0035, .0545, .053, .058, 1], [1.456, .005, .0475, .05, .0515, 1], [1.474, .0065, .0435, .049, .0465, 1], [1.51, .01, .0405, .048, .0425, 1], [1.56, .013, .04, .049, .043, 1]];
    const tone = (y) => lerp3(SKIN2, SKIN, .35 + .65 * ease((y - 1.33) / .1)), sk = (y) => { const k = clamp((y - 1.43) / .07, 0, 1); return k === 0 ? one('chest') : k === 1 ? one('head') : mix('chest', 'head', k); };
    loft(NECK.map(([y, cx, f, bk, w, sq]) => ring(y, cx, 0, f, bk, w, sk(y), 28, sq)), (p, i, k) => lerp3(tone(p.y), SKIN2, fleck(i, k) < 4 ? .18 : 0), [false, false]);
    // and the skin in the shirt's open V, running up into it with no edge
    const [, cx, f, , w, sq] = NECK[1], top = (z) => { const v = Math.abs(z / w) ** (1 / sq); return cx + f * Math.sqrt(1 - v * v) ** sq + .0003; };
    const G = [[1.335, .0025], [1.348, .0072], [1.36, .012], [1.373, .018], [1.386, .0235], [1.398, .029]].map(([y, h], i) => Array.from({ length: 7 }, (_, j) => { const z = h * (j / 3 - 1), p = shirt.on(y, z, 1, .0062); p.x += (top(z) - shirt.on(1.398, z, 1, .0062).x) * ease((y - 1.348) / .05); return p; }));
    for (let i = 1; i < G.length; i++) for (let j = 1; j < 7; j++) b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], lerp3(tone(G[i][j].y), SKIN2, fleck(i, j) < 4 ? .18 : 0), V(1, .3, 0));
  }
  {
    const sk = one('chest'), on = (y, z, off) => { const p = shirt.on(y, z, 1, off); return V(p.x, p.y, p.z); };
    const half = [   // from the middle of her back round to the front: [foot inside, the fold, the outer edge]
      [V(-.066, 1.415, 0), V(-.072, 1.467, 0), V(-.0985, 1.416, 0)], [V(-.06, 1.415, .034), V(-.065, 1.467, .038), V(-.0915, 1.414, .05)], [V(-.036, 1.415, .058), V(-.039, 1.465, .064), V(-.056, 1.409, .092)], [V(-.002, 1.413, .068), V(-.002, 1.46, .0745), V(-.004, 1.408, .112)],
      [V(.03, 1.408, .06), V(.033, 1.45, .067), on(1.392, .102, .006)], [V(.052, 1.4, .044), V(.058, 1.434, .051), on(1.36, .094, .006)], [on(1.385, .026, .003), on(1.398, .031, .0125), on(1.327, .073, .006)], [on(1.362, .014, .003), on(1.37, .018, .0105), on(1.338, .041, .006)], [on(1.345, .008, .003), on(1.348, .01, .0095), on(1.342, .02, .008)],
    ];
    const K = [0, .3, .62, .9, 1], lay = (i, k) => { const [, R, E] = half[i], p = R.clone().lerp(E, k), soft = Math.sin(Math.PI * k); if (i > 5) return on(p.y, p.z, .006 + .001 * soft + (1 - k) ** 2 * .005 + (Math.abs(p.z) < .02 ? .002 : 0));
      p.addScaledVector(V(p.x, 0, p.z).normalize(), .0015 * soft);   // pressed flat: hardly any roundness to it
      const sunk = () => { const [, cx, f, bk, w, sq] = lerpRow(TOP, p.y), o = .005; return (Math.abs(p.x - cx) / ((p.x > cx ? f : bk) + o)) ** (2 / sq) + (Math.abs(p.z) / (w + o)) ** (2 / sq) < 1; };
      for (let n = 0; n < 16 && p.y < 1.428 && sunk(); n++) p.y += .0015;   // (but never sunk into the shirt: it rides up over the shoulder)
      return p; }, flip = (p, s) => at(p.x, p.y, p.z * s, sk);
    for (const s of [1, -1]) for (let i = 1; i < half.length; i++) {
      const [A, C] = [i - 1, i].map((h) => { const [F, R] = half[h]; return [flip(F, s), flip(F.clone().lerp(R, .55), s), ...K.map((k) => flip(lay(h, k), s)), flip(lay(h, .97).add(h > 5 ? V(-.0035, 0, 0) : V(0, -.003, 0)), s)]; });
      for (let k = 1; k < A.length; k++) { const mid = A[k].clone().add(C[k - 1]).multiplyScalar(.5), out = V(mid.x, 0, mid.z * 1.1).normalize(), dir = k <= 2 ? (i > 6 ? V(-1, 0, -s) : out.clone().negate()) : k === A.length - 1 ? V(out.x, -1.4, out.z) : out.setY(i > 6 ? .1 : .7);
        b.quad(A[k - 1], C[k - 1], C[k], A[k], k <= 2 ? SHIRT[3] : k === A.length - 1 ? SHIRTSEAM : k === 6 ? SHIRTSEAM : k === 3 ? SHIRT[2] : twill(mid, i, k), dir); }
    }
  }
  worn.push(b.pos.length);
  // a two-way radio on her right hip
  {
    const s = one('hips'), X = -.022, Z = .176, R = (y, d, w) => ring(y, X, Z, d, d, w, s, 12, .45);
    loft([R(.905, .016, .012), R(.912, .0205, .0155), R(.985, .0205, .0155), R(1.0, .02, .015), R(1.004, .017, .012)], (p, i, k) => i === 2 ? (k % 2 ? BLACK : BLACK3) : BLACK2);
    loft([R(.948, .0215, .0165), R(.95, .0235, .0185), R(.964, .0235, .0185), R(.966, .0215, .0165)], () => BELT2, [false, false]);
    rod([[X - .01, 1.0, Z - .001], [X - .01, 1.02, Z - .001], [X - .011, 1.075, Z - .003], [X - .012, 1.11, Z - .006]], [.006, .0045, .004, .003], s, () => BLACK2, 7); blob(X + .009, 1.01, Z, .005, .008, .005, s, BLACK3, 8, 3);
    for (const y of [.925, .932, .939]) strap([[at(X - .012, y, Z + .0165, s), V(0, 0, 1)], [at(X + .012, y, Z + .0165, s), V(0, 0, 1)]], .0014, .0012, s, () => STEEL);
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- leg: straight dark green trousers with a pressed crease, breaking over her boots ----
    const LEG = [
      [.75, .004, .095, .107, .085, one(thigh), .091], [.65, .005, .085, .092, .078, one(thigh), .092],
      [.565, .008, .079, .08, .072, mix(thigh, shin, .15), .092], [.525, .011, .078, .075, .07, mix(thigh, shin, .35), .092], [.485, .012, .076, .074, .069, mix(thigh, shin, .55), .092], [.435, .007, .072, .08, .068, mix(thigh, shin, .85), .093],
      [.35, .001, .068, .08, .067, one(shin), .094], [.24, .001, .068, .075, .065, one(shin), .094], [.145, .003, .071, .079, .065, mix(shin, foot, .1), .095], [.105, .008, .08, .078, .067, mix(shin, foot, .3), .095], [.072, .007, .078, .074, .067, mix(shin, foot, .35), .095], [.078, .007, .066, .062, .056, mix(shin, foot, .35), .095],
    ];
    const round = ([y, x, f, bk, w, sk, z]) => ({ c: V(x, y, s * z), pts: turns.map((a) => {
      const co = Math.cos(a), si = Math.sin(a), pw = (v) => Math.sign(v) * Math.abs(v) ** .92;
      return at(x + pw(co) * (co > 0 ? f : bk), y, s * (z + pw(si) * w), sk); }) });
    const [, , front0, back0] = lerpRow(SEAT, FORK), top = { c: V(0, FORK - .02, s * .088), pts: Array.from({ length: HALF + SEAM }, (_, j) => {
      if (j <= HALF) return hipAt(FORK, s * over[j]);
      const a = Math.PI * (j - HALF) / SEAM, x = -Math.cos(a); return at(x * (x > 0 ? front0 : back0), FORK - UNDER * Math.sin(a) ** .8, 0, seatAt(FORK, 0)); }) };
    // (easing from the seat's outline to the thigh's, so neither end of it shows as a ledge)
    const thighTop = round(LEG[0]), between = (k) => ({ pts: top.pts.map((p, j) => { const e = thighTop.pts[j], h = ease(k); return at(p.x + (e.x - p.x) * h, p.y + (e.y - p.y) * k, p.z + (e.z - p.z) * h, null); }) });
    const legs = [top, ...[1, 2, 3, 4, 5].map((k) => between(k / 6)), thighTop, ...LEG.slice(1).map(round)];
    // (then settled like cloth, each corner toward the middle of its neighbours, which takes out the puckers by the seam)
    const near = legs.slice(0, 7).map((R) => R.pts.map((p, j) => j > HALF ? 1 : 1 - ease((Math.abs(p.z) - .03) / .06)));   // (by the seam only: the hips keep their shape)
    for (let pass = 0; pass < 10; pass++) for (let i = 1; i < 7; i++) {
      const n = HALF + SEAM, P = legs[i].pts, was = P.map((p) => p.clone());
      P.forEach((p, j) => p.lerp(was[(j + 1) % n].clone().add(was[(j + n - 1) % n]).add(legs[i - 1].pts[j]).add(legs[i + 1].pts[j]).multiplyScalar(.25), .5 * near[i][j]));
    }
    for (let i = 1; i < 7; i++) for (const p of legs[i].pts) p.s = seatAt(p.y, p.z);
    // (each face's way out comes from the way the rings run: the folds by the seam face every which way)
    for (let i = 1; i < legs.length; i++) for (let k = 0, n = HALF + SEAM; k < n; k++) {
      const A = legs[i - 1].pts, C = legs[i].pts, j = (k + 1) % n, out = A[j].clone().add(C[j]).sub(A[k]).sub(C[k]).cross(C[k].clone().add(C[j]).sub(A[k]).sub(A[j])).multiplyScalar(s);
      const tone = i >= 16 ? GREEN[3] : i < 8 ? cloth(A[k], i, k) : wool(A[k], i + (s > 0 ? 2 : 6), k), facing = (p, q, r) => q.clone().sub(p).cross(r.clone().sub(p)).normalize();
      // (split across whichever corners leave the flatter fold)
      if (facing(A[k], A[j], C[j]).dot(facing(A[k], C[j], C[k])) >= facing(A[j], C[j], C[k]).dot(facing(A[j], C[k], A[k]))) b.quad(A[k], A[j], C[j], C[k], tone, out); else b.quad(A[j], C[j], C[k], A[k], tone, out);
    }
    for (const d of [1, -1]) { const R = [.93, .9, .872]; strap(R.map((y, i) => { const z = s * (.128 + .012 * i), row = lerpRow(SEAT, y), v = Math.min(.97, Math.abs(z) / row[4]) ** (1 / row[5]); return [at(row[1] + d * ((d > 0 ? row[2] : row[3]) * Math.sqrt(1 - v * v) ** row[5] + .003), y, z, seatAt(y, z)), V(d, 0, s * .5)]; }), .0025, .0016, R.map((y, i) => seatAt(y, s * (.128 + .012 * i))), () => GREEN[3]); }   // pocket welts
    // ---- hiking boot: a padded cuff, a rounded toe with a cap, red laces and a lugged sole ----
    const fz = s * .095, fs = one(foot), hide = (p, i, k) => [BOOT, BOOT2, BOOT3][fleck(i, k) % 3];
    loft([ring(.165, -.002, fz, .05, .054, .043, mix(shin, foot, .2), 14), ring(.168, -.002, fz, .057, .061, .05, mix(shin, foot, .2), 14), ring(.15, -.001, fz, .06, .063, .052, mix(shin, foot, .3), 14), ring(.11, .002, fz, .064, .065, .046, mix(shin, foot, .7), 14), ring(.06, .004, fz, .07, .07, .043, fs, 14)], (p, i, k) => i < 3 ? BOOT3 : hide(p, i, k), [false, false]);
    bar([[-.071, .05, .024, .024], [-.066, .055, .034, .034], [-.03, .07, .046, .04], [.02, .068, .048, .0415], [.055, .06, .042, .0425], [.09, .05, .0335, .0435], [.125, .044, .0275, .041], [.155, .039, .022, .034], [.175, .035, .0165, .024], [.184, .032, .01, .013]], fs, (p, i, k) => i >= 6 ? (i === 6 ? BOOT3 : BOOT2) : i <= 2 ? BOOT2 : hide(p, i, k), [0, 0, fz]);
    bar([[-.081, .0175, .0125, .024], [-.072, .014, .0135, .038], [-.03, .0135, .013, .0435], [-.014, .017, .0095, .042], [.012, .017, .0095, .042], [.03, .0135, .0125, .045], [.095, .0135, .0125, .0485], [.145, .0145, .0125, .042], [.18, .017, .0115, .028], [.197, .02, .0085, .013]], fs, (p, i, k) => k < 4 && i % 2 ? BLACK2 : SOLE, [0, 0, fz]);
    for (let j = 0; j < 4; j++) { const x = .058 + j * .017, y = .1035 - j * .0085 - (j > 1 ? .0015 * j : 0), w = .019 - j * .001; rod([[x + .004, y - .008, fz - w - .006], [x, y + .0005, fz - w * .55], [x, y + .0025, fz], [x, y + .0005, fz + w * .55], [x + .004, y - .008, fz + w + .006]], .0026, fs, () => LACE, 5); }
    for (const d of [1, -1]) rod([[.056, .107, fz], [.066, .117, fz + d * .013], [.074, .11, fz + d * .023], [.066, .101, fz + d * .017], [.057, .106, fz + d * .003]], .0021, fs, () => LACE, 5);

    // ---- arm: a short sleeve with a turned hem, then her bare arm ----
    const A = (y, x, f, bk, z, w, sk, n = 14) => ring(y, x, s * z, f, bk, w, sk, n, .96);
    loft([
      A(1.407, 0, .022, .024, .146, .03, one(arm)), A(1.398, 0, .041, .043, .154, .043, one(arm)), A(1.375, 0, .051, .054, .163, .05, one(arm)), A(1.34, 0, .055, .058, .171, .051, one(arm)), A(1.285, .001, .054, .055, .182, .05, one(arm)), A(1.22, .002, .055, .055, .193, .051, one(arm)),
      A(1.205, .002, .0585, .0585, .196, .0545, one(arm)), A(1.183, .002, .059, .059, .2, .055, one(arm)), A(1.182, .002, .05, .05, .2, .046, one(arm)), A(1.215, .002, .042, .042, .194, .038, one(arm)),
    ], (p, i, k) => i === 6 || i >= 8 ? SHIRT[3] : twill(p, i, k), [true, false]);
    const flesh = (p, i, k) => fleck(i, k) < 4 ? SKIN2 : SKIN;
    loft([
      A(1.23, .001, .041, .041, .191, .037, one(arm)), A(1.16, 0, .0395, .0395, .203, .0355, mix(arm, fore, .1)), A(1.13, -.002, .037, .039, .208, .0345, mix(arm, fore, .3)), A(1.11, -.003, .036, .039, .212, .034, mix(arm, fore, .5)), A(1.09, -.001, .0375, .038, .215, .034, mix(arm, fore, .72)),
      A(1.05, .003, .0385, .036, .219, .0335, one(fore)), A(1, .008, .035, .032, .224, .03, one(fore)), A(.95, .012, .0295, .0275, .228, .0255, one(fore)), A(.918, .0145, .0265, .0245, .23, .0225, one(fore)),
    ], flesh, [false, false]);
    if (s < 0) {   // her watch
      loft([A(.941, .0125, .0275, .026, .2285, .0235, one(fore)), A(.94, .0125, .0305, .0285, .2285, .0265, one(fore)), A(.926, .0135, .03, .028, .2295, .026, one(fore)), A(.925, .0135, .0265, .0245, .2295, .0225, one(fore))], () => BLACK2, [false, false]);
      const w = one(fore), c = [.013, .933, -.2565]; rod([[c[0], c[1], c[2] + .003], [c[0], c[1], c[2] - .0035], [c[0], c[1], c[2] - .0045]], [.0155, .0155, .0125], w, (p, i) => i === 2 ? STEEL : BLACK3, 12); rod([[c[0], c[1], c[2] - .0035], [c[0], c[1], c[2] - .0078]], .0118, w, () => SNOW, 12);
      for (const [dx, dy] of [[.007, 0], [0, .0095]]) strap([[at(c[0], c[1], c[2] - .009, w), V(0, 0, -1)], [at(c[0] + dx, c[1] + dy, c[2] - .009, w), V(0, 0, -1)]], .0011, .0008, w, () => INK);
    } else {   // a woven bracelet
      loft([A(.931, .0135, .0285, .0265, .2295, .0245, one(fore)), A(.927, .0135, .0305, .0285, .2295, .0265, one(fore)), A(.923, .014, .0285, .0265, .23, .0245, one(fore))], (p, i, k) => k % 3 ? hue(0x2aa6a0) : SNOW, [false, false]);
    }
    // her hand, half closed: a palm, four slim fingers curling round, and the thumb across from them, just the way they go round the binoculars
    fitted(() => {
      const H = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 14, .88);
      loft([
        H(.998, .0165, .0285, .0265, .28, .0245, one(fore)), H(.968, .017, .027, .0255, .282, .022, mix(fore, hand, .35)), H(.945, .02, .0295, .028, .286, .021, mix(fore, hand, .75)), H(.925, .026, .0355, .033, .294, .021, one(hand)),
        H(.905, .032, .041, .0375, .304, .019, one(hand)), H(.888, .036, .043, .04, .31, .0165, one(hand)), H(.874, .038, .0415, .039, .3145, .0125, one(hand)), H(.867, .038, .035, .033, .316, .008, one(hand)),
      ], flesh, [false, true]);
      for (let j = 0; j < 4; j++) {
        const x = .04 + (1.5 - j) * .0205, r = [.0088, .0093, .009, .0078][j], R = [.0295, .031, .0302, .028][j], path = [[.883, .311]];
        for (const a of [28, 4, -22, -50, -78, -106, -130, -148]) path.push([.858 + R * Math.sin(a * Math.PI / 180), .2885 + R * Math.cos(a * Math.PI / 180)]);
        rod(path.map(([y, z], i) => [x + (j - 1.5) * .001 * i, y, s * z]), [1, 1.12, 1.02, 1, 1.07, .98, .97, .88, .5].map((k) => k * r), one(hand), (p, i, k) => i === 2 || i === 5 ? SKIN2 : flesh(p, i, k + j), 8);
      }
      blob(.052, .917, s * .287, .024, .018, .014, one(hand), flesh, 10, 4);
      rod([[.046, .921, .286], [.064, .908, .28], [.076, .893, .2685], [.08, .877, .2585], [.077, .864, .253], [.073, .856, .2515]].map(([x, y, z]) => [x, y, s * z]), [.012, .0118, .0104, .0106, .0092, .0045], one(hand), flesh, 10);
    }, (x, y, z) => [.016 + (x - .018) * .9, .885 + (y - .955) * .9, s * (.23 + (Math.abs(z) - .282) * .9)]);
  }
  // the arrowhead patch on her left sleeve: the lookout's burning evergreen (crest.js)
  {
    const s = one('armL'), c = [.004, 1.292], P = (x, y, off) => { const k = clamp((1.34 - y) / .055, 0, 2), z = .171 + .0115 * k + .0505 * Math.sqrt(Math.max(.05, 1 - ((x - .001) / .0565) ** 2)); return at(x, y, -(z + off), s); }, out = V(0, 0, -1);
    const O = SHIELD, n = O.length, e = (j, k, off) => P(c[0] - O[j % n][0] * k, c[1] + O[j % n][1] * k, off);
    for (let j = 0; j < n; j++) { b.quad(e(j, 1, -.002), e(j + 1, 1, -.002), e(j + 1, 1, .003), e(j, 1, .003), CREST.back, V(-O[j][0], O[j][1], 0)); b.quad(e(j, 1, .003), e(j + 1, 1, .003), e(j + 1, .82, .0035), e(j, .82, .0035), CREST.border, out); b.quad(e(j, .82, .0035), e(j + 1, .82, .0035), e(j + 1, .42, .0037), e(j, .42, .0037), CREST.back, out); b.tri(P(...c, .0038), e(j, .42, .0037), e(j + 1, .42, .0037), CREST.back, out); }
    for (const { level, tone, tris } of crestArt()) for (const t of tris) b.tri(...t.map(([x, y]) => P(c[0] - x, c[1] + y, .0045 + .0018 * level)), tone, out);
  }

  // ---- the binoculars, hanging eyepieces up, and their strap ----
  {
    const s = one('tool'), [X, Y] = HUNG;
    for (const d of [1, -1]) {
      const z = d * .034;
      rod([[-.07, .0225], [-.072, .0262], [-.066, .0275], [-.05, .0272], [-.044, .0235], [-.018, .0215], [.012, .0215], [.018, .0228], [.034, .0225], [.041, .017], [.046, .0165], [.0475, .0185], [.063, .019], [.0655, .0165]].map(([y]) => [X, Y + y, z]), [.0225, .0262, .0275, .0272, .0235, .0215, .0215, .0228, .0225, .017, .0165, .0185, .019, .0165], s, (p, i, k) => i === 3 ? BLACK3 : i === 6 || i === 12 ? (k % 2 ? BLACK3 : BLACK) : i <= 2 || i === 9 ? BLACK2 : BLACK, 16);
      const disc = (y, r, dir, tone, tone2) => { const c = at(X, Y + y, z, s); for (let k = 0; k < 16; k++) { const e = (k) => at(X + Math.cos(k / 16 * TAU) * r, Y + y, z + Math.sin(k / 16 * TAU) * r, s); b.tri(c, e(k), e(k + 1), k % 16 < 5 ? tone2 : tone, V(0, dir, 0)); } };
      disc(-.0745, .021, -1, GLASS, GLASS2); disc(.069, .012, 1, GLASS, GLASS2);
      blob(X, Y + .031, z + d * .0215, .005, .006, .006, s, STEEL, 8, 3);   // the lug its strap is on
    }
    for (const [y, h, x] of [[.022, .01, .004], [-.03, .008, .004]]) bar([[-.007, y, h, .016], [.009, y, h, .016]], s, () => BLACK2, [X + x, Y, 0]);
    rod([[X + .003, Y - .042, 0], [X + .003, Y + .036, 0]], .0062, s, () => BLACK3, 8); rod([[X + .003, Y - .006, 0], [X + .003, Y + .012, 0]], .0112, s, (p, i, k) => k % 2 ? BLACK2 : STEEL, 12);   // the hinge and the focus wheel
    // the strap: over the collar and round the back of her neck, resting on whatever is under it there (found by looking inward at it), then hanging free
    const tris = []; for (let i = worn[0]; i < worn[1]; i += 9) { const t = [0, 3, 6].map((o) => V(b.pos[i + o], b.pos[i + o + 1], b.pos[i + o + 2])); if (Math.max(t[0].y, t[1].y, t[2].y) > 1.27) tris.push(t); }
    const ray = new THREE.Ray(), hit = V(0, 0, 0), WIDE = .007;
    const height = (p, n) => { ray.origin.copy(p).addScaledVector(n, .09); ray.direction.copy(n).negate(); let h = -.03; for (const t of tris) if (ray.intersectTriangle(...t, false, hit)) h = Math.max(h, .09 - hit.distanceTo(ray.origin)); return h; };
    for (const d of [1, -1]) {
      const on = (y, z) => { const p = shirt.on(y, z * d, 1, 0); return V(p.x, y, z * d); };
      const way = [[on(1.29, .06), V(1, .1, 0)], [on(1.325, .06), V(1, .25, 0)], [on(1.36, .061), V(1, .45, d * .1)], [V(.072, 1.4, d * .064), V(.9, .7, d * .3)], [V(.047, 1.432, d * .07), V(.6, .8, d * .5)], [V(.018, 1.447, d * .079), V(.25, .8, d * .8)], [V(-.015, 1.45, d * .08), V(-.2, .75, d * .8)], [V(-.045, 1.448, d * .066), V(-.6, .7, d * .6)], [V(-.07, 1.446, d * .036), V(-.85, .6, d * .3)], [V(-.08, 1.446, 0), V(-1, .6, 0)]];
      const line = Array.from({ length: 28 }, (_, j) => { const t = j / 27 * (way.length - 1), i = Math.min(way.length - 2, Math.floor(t)); return [way[i][0].clone().lerp(way[i + 1][0], t - i), way[i][1].clone().lerp(way[i + 1][1], t - i).normalize()]; });
      const lie = line.map(([p, n], i) => { const u = line[Math.min(27, i + 1)][0].clone().sub(line[Math.max(0, i - 1)][0]).normalize().cross(n).normalize(); return Math.max(...[-1.15, -.55, 0, .55, 1.15].map((k) => height(p.clone().addScaledVector(u, k * WIDE), n))); });
      for (let r = 0; r < 6; r++) for (let i = 1; i < 27; i++) lie[i] = Math.max(lie[i], (lie[i - 1] + lie[i + 1]) / 2);   // (pulled tight, it bridges the dips)
      for (let i = 0; i < 28; i++) line[i][0].addScaledVector(line[i][1], lie[i] + .0045);
      const top = line[0][0], lug = V(X, Y + .031, d * .0585), free = [0, .12, .3, .5, .7, .88].map((k) => { const p = lug.clone().lerp(top, k); p.x += .015 * Math.sin(Math.PI * k ** 1.5); return [p, V(1, 0, d * .8 * (1 - k)).normalize(), mix('chest', 'gripR', 1 - k)]; });
      strap([...free, ...line].map(([p, n]) => [p, n]), WIDE, .0016, [...free.map((q) => q[2]), ...line.map(() => one('chest'))], (p, i, k) => k % 2 ? BLACK2 : i % 5 ? BLACK : BLACK3);
    }
  }

  // ---- head ----
  const hd = one('head');
  fitted(() => {
    const SKULL = [[1.589, .06, .019, .034, .0125], [1.598, .053, .0445, .058, .0245], [1.617, .041, .0665, .079, .037], [1.632, .0335, .0725, .083, .0445], [1.644, .029, .076, .086, .05], [1.656, .0255, .0803, .09, .055], [1.671, .022, .0836, .097, .0603], [1.686, .02, .084, .104, .0638],
      [1.7, .019, .0843, .107, .066], [1.716, .018, .0835, .11, .067], [1.73, .018, .081, .111, .068], [1.744, .018, .08, .112, .068], [1.754, .018, .0825, .112, .07], [1.764, .018, .0855, .112, .073], [1.79, .014, .084, .108, .074], [1.815, .008, .072, .09, .064]];
    const face = tailor(b, SKULL.map((q) => [...q, .97]), () => hd, SKIN2), onFace = (y, z, off) => face.on(y, z, 1, off);
    const glow = (tone) => (p) => lerp3(tone, FLUSH, clamp(.6 * near(p, .09, 1.687, Math.sign(p.z) * .046, .04), 0, .26));
    loft(SKULL.map(([y, cx, f, bk, w]) => ring(y, cx, 0, f, bk, w, hd, 28, .97)), (p, i, k, n) => front(k, n) * 14 / n >= 5 && p.y > 1.7 ? HAIR[1] : glow(fleck(i, k) < 3 ? lerp3(SKIN, SKIN2, .5) : SKIN));
    bar([[-.004, .03, .008, .0055], [.007, .011, .0255, .0062], [.0175, -.006, .0125, .0088], [.0245, -.008, .0065, .0055]], hd, (p, i, k) => i > 1 ? lerp3(SKIN2, FLUSH, .22) : SKIN, [.094, 1.7095, 0]);
    for (const s of [1, -1]) {
      // blue eyes, a light in each, under long lashes
      blob(.0905, 1.736, s * .0315, .0128, .0117, .0158, hd, EYE, 12, 5);
      blob(.1018, 1.736, s * .0308, .0032, .0088, .0082, hd, (p, i) => i < 2 ? IRIS2 : IRIS, 12, 3); blob(.1045, 1.7365, s * .0308, .0018, .0046, .0042, hd, INK, 10, 3); blob(.1062, 1.7378, s * .0308 + .0028, .001, .0018, .0017, hd, SHINE, 6, 3);
      const lid = (rows, w, h, tone) => loft(rows.map(([z, y, x]) => { const c = at(x, y, s * z, hd); return box(c, V(w, 0, 0), V(0, h, 0), hd); }), () => tone);
      lid([[.0155, 1.7435, .0995], [.024, 1.7478, .1022], [.033, 1.7488, .1022], [.042, 1.7466, .0972], [.0485, 1.742, .091]], .0072, .0042, SKIN2);
      lid([[.0158, 1.7395, .1045], [.024, 1.7433, .1078], [.033, 1.7443, .1076], [.042, 1.7422, .1022], [.0488, 1.7388, .0945], [.0525, 1.7415, .0905]], .004, .0013, LASH);
      loft([[.0165, 1.7645, .1045, .0024], [.028, 1.7695, .1062, .003], [.041, 1.7705, .1018, .0026], [.055, 1.7625, .0885, .0014]].map(([z, y, x, h]) => { const c = at(x, y, s * z, hd); return box(c, V(.0055, 0, 0), V(0, h, 0), hd); }), () => BROW);
    }
    // a warm smile
    {
      const N = 14, half = .0255, arc = (u) => 1.6485 + .0075 * u * u, dome = (u) => Math.sqrt(Math.max(0, 1 - u * u)), lowIn = (u) => arc(u) - .0056 * dome(u), topIn = (u) => arc(u) + .0024 * dome(u);
      const across = (y0, y1, off, tone, w = 1) => { for (let i = 0; i < N; i++) { const [u, v] = [i, i + 1].map((e) => (e / N * 2 - 1) * w); b.quad(onFace(y0(u), u * half, off), onFace(y0(v), v * half, off), onFace(y1(v), v * half, off), onFace(y1(u), u * half, off), tone, V(1, 0, 0)); } };
      across(lowIn, topIn, .0009, INK); across((u) => arc(u) - .0047 * dome(u / .94), (u) => arc(u) + .0024 * dome(u / .94), .002, TEETH, .94);
      const U = Array.from({ length: N + 1 }, (_, i) => i / N * 2 - 1), ridge = (P, Q, high, tone, tone2) => { for (let i = 1; i < P.length; i++) { const M = (j) => onFace(P[j][0] * .6 + Q[j][0] * .4, P[j][1] * .6 + Q[j][1] * .4, .0008 + high * P[j][2]), e = ([y, z], o) => onFace(y, z, o); b.quad(e(P[i - 1], .0009), e(P[i], .0009), M(i), M(i - 1), tone, V(1, 0, 0)); b.quad(M(i - 1), M(i), e(Q[i], .0002), e(Q[i - 1], .0002), tone2, V(1, 0, 0)); } };
      ridge(U.map((u) => [lowIn(u), u * half, .3 + .7 * dome(u)]), U.map((u) => [lowIn(u) - .002 - .0068 * dome(u), u * half * 1.05]), .0034, LIP, LIP2);
      ridge(U.map((u) => [topIn(u), u * half, .3 + .7 * dome(u)]), U.map((u) => [topIn(u) + .0016 + .0048 * dome(u) * (1 - .32 * Math.exp(-((u / .14) ** 2))), u * half * 1.05]), .0026, LIP, LIP2);
    }

    // ---- blonde hair to her shoulders, tucked back from her face under the hat ----
    {
      const falls = (y) => mix('chest', 'head', clamp((y - 1.5) / .16, .08, 1));
      const rows = [[1.808, .006, .094, .113, .085, 1, .05], [1.785, .008, .095, .119, .0895, 1, .055], [1.762, .009, .092, .1225, .0925, 1, .06], [1.73, .009, .087, .1235, .0945, 1, .064], [1.695, .007, .082, .1235, .0965, .97, .068], [1.655, .003, .078, .1245, .1, .95, .073], [1.615, -.002, .076, .1275, .106, .94, .08],
        [1.575, -.005, .078, .132, .114, .93, .089], [1.54, -.006, .083, .138, .1225, .93, .097], [1.51, -.004, .086, .139, .1255, .93, .101], [1.487, 0, .083, .131, .121, .93, .099]].map((r) => [...r, falls(r[0])]);
      const N = 40, O = rows.map(([y, cx, f, bk, w, sq, gap, s], i) => { const a0 = Math.asin((gap / w) ** (1 / sq)), g = clamp((i - 1) / 4, 0, 1); return Array.from({ length: N + 1 }, (_, k) => {
        const a = a0 + (TAU - 2 * a0) * k / N, e = (v) => Math.sign(v) * Math.abs(v) ** sq, d = (k % 2 ? .0028 : -.0016) * g + .0035 * Math.sin(k * .9 + i * .55) * g, co = e(Math.cos(a)), si = e(Math.sin(a));
        return at(cx + co * ((co > 0 ? f : bk) + d), y - (i === rows.length - 1 ? (k % 2 ? 0 : .012) + .006 * Math.sin(k * 2.3) : 0), si * (w + d), s); }); });
      const I = O.map((R, i) => R.map((p) => { const cx = rows[i][1], l = Math.hypot(p.x - cx, p.z) || 1; return at(p.x - (p.x - cx) / l * .011, p.y + .002, p.z - p.z / l * .011, p.s); })), away = (i, p, m) => V((p.x - rows[i][1]) * m, 0, p.z * m);
      const lock = (i, k) => HAIR[[0, 1, 0, 2, 0, 1, 3, 0, 2, 2][(k * 7 + (k >> 2) + (fleck(i >> 2, k) < 2 ? 1 : 0)) % 10]];
      for (let i = 1; i < O.length; i++) for (let k = 1; k <= N; k++) { b.quad(O[i - 1][k - 1], O[i - 1][k], O[i][k], O[i][k - 1], lock(i, k), away(i, O[i][k], 1)); if (i > 3) b.quad(I[i - 1][k - 1], I[i - 1][k], I[i][k], I[i][k - 1], HAIR[3], away(i, O[i][k], -1)); }
      for (const [k, s] of [[0, -1], [N, 1]]) for (let i = 1; i < O.length; i++) b.quad(O[i - 1][k], O[i][k], I[i][k], I[i - 1][k], HAIR[1], V(.6, 0, s));
      const e = O.length - 1; for (let k = 1; k <= N; k++) b.quad(O[e][k - 1], O[e][k], I[e][k], I[e][k - 1], HAIR[3], V(0, -1, 0));
    }

    // ---- the flat hat: a wide stiff straw brim, a tall crown pinched in four places, and a leather band ----
    {
      const N = 36, tip = (R) => { for (const p of [R.c, ...R.pts]) p.y -= (p.x - .004) * .06; return R; }, H = (y, f, bk, w, dent = 0) => { const R = ring(y, .004, 0, f, bk, w, hd, N); R.pts.forEach((p, k) => { const a = (k + .5) / N * TAU, c = Math.max(0, -Math.cos(4 * a)) ** 1.3 * dent; p.x = .004 + (p.x - .004) * (1 - c); p.z *= 1 - c; }); return tip(R); };
      const weave = (p, i, k) => STRAW[(i + k) % 2 ? (fleck(i, k) < 4 ? 1 : 0) : fleck(i, k) > 7 ? 2 : 0];
      const sheet = (R, up, tone) => { for (let i = 1; i < R.length; i++) for (let k = 0; k < N; k++) { const j = (k + 1) % N; b.quad(R[i - 1].pts[k], R[i - 1].pts[j], R[i].pts[j], R[i].pts[k], tone(0, i, k), up ? V(0, up, 0) : R[i].pts[k].clone().sub(R[i].c).setY(0)); } };
      const under = [H(1.794, .1, .118, .092), H(1.794, .13, .147, .121), H(1.7955, .165, .18, .153), H(1.7985, .197, .21, .184)], over = [H(1.804, .1965, .2095, .1835), H(1.803, .19, .203, .177), H(1.802, .17, .184, .158), H(1.802, .148, .164, .138), H(1.803, .126, .143, .117), H(1.805, .104, .121, .095)];
      sheet(under, -1, (p, i, k) => lerp3(weave(p, i, k), STRAW[3], .55)); sheet([under[3], over[0]], 0, () => STRAW[3]); sheet(over, 1, (p, i, k) => i === 1 ? STRAW[1] : weave(p, i, k));
      loft([H(1.803, .1045, .1215, .0955), H(1.835, .101, .118, .0925), H(1.862, .098, .114, .0895, .04), H(1.886, .0945, .109, .086, .16), H(1.908, .089, .102, .081, .32), H(1.926, .078, .09, .071, .46), H(1.9385, .059, .069, .054, .54), H(1.946, .034, .04, .031, .5), H(1.948, .01, .012, .01, .2)], (p, i, k) => { const a = (k + .5) / N * TAU; return -Math.cos(4 * a) > .55 && i > 3 ? lerp3(weave(p, i, k), STRAW[3], .35) : weave(p, i, k); }, [false, true]);
      loft([H(1.8045, .1055, .1225, .0965), H(1.8055, .1095, .1265, .1005), H(1.8175, .1085, .1255, .0995), H(1.829, .1065, .1235, .0985), H(1.83, .1015, .1185, .0935)], (p, i, k) => i === 1 || i === 4 ? BAND2 : (k + i) % 6 === 0 ? BAND2 : BAND, [false, false]);
      const a = 1.1, c = V(.004 + Math.cos(a) * .1105, 1.8172 - Math.cos(a) * .1105 * .06, Math.sin(a) * .1015), n = V(Math.cos(a), 0, Math.sin(a) * 1.1).normalize(), t = V(-n.z, 0, n.x);   // its buckle, and the strap's end through it
      const q = (u, v) => c.clone().addScaledVector(t, u).add(V(0, v, 0)).addScaledVector(n, .0015).toArray(); rod([q(-.009, -.0105), q(.009, -.0105), q(.009, .0105), q(-.009, .0105), q(-.009, -.0105)], .0021, hd, (p, i, k) => k % 2 ? BRASS : BRASS2, 5);
      for (const s of [1, -1]) blob(.106, 1.8112, s * .032, .004, .0062, .0045, hd, BRASS, 8, 3);   // two brass acorns in front
    }
  }, (x, y, z) => [x * .95 + .001, 1.475 + ((y < 1.7 ? 1.7 - (1.7 - y) * .93 : y) - 1.586) * .95, z * .95]);

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// ---- animation ----
export const STRIDE = { walk: 1.24, run: 2.2 };   // metres covered by one full cycle (two steps)

// Pose her: m her mesh, u.ph strides walked; how: { t clock, moving 0..1, looking 0..1 (through the binoculars) and up, the angle she looks up at }.
export const GLASSES = { armR: [-.562, 1.533, .235], foreR: 1.782, handR: -.196 };
const RAISED = [-.004, .5];   // how far the binoculars come up from her chest to her eyes
export function poseRanger(m, u, how) {
  const { t, moving, looking = 0, up = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle), still = 1 - moving, w = moving;
  const breath = Math.sin(t * 1.6), sway = Math.sin(t * .7), look = Math.sin(t * .37) * Math.sin(t * .23 + 1), k = ease(looking);
  u.sk = WOMAN;
  const pose = {
    armR: [-.05 - .015 * sway * still, w * -.4 * c + still * .03, 0], foreR: w * (.28 + .14 * c) + still * .2, handR: .05,
    armL: [.05 + .015 * sway * still, w * .4 * c + still * .03, 0], foreL: w * (.28 - .14 * c) + still * .2,
    chest: [.03 * w * c + .03 * sway * still, -.09 * w * c, -.02 * w + .012 * breath], head: [-.02 * sway * still, .06 * w * c + .5 * look * still, .02], hipsY: .13 * w * c, step: .05 * still, tool: 0,
  };
  const G = GLASSES, hands = { armR: G.armR, armL: [-G.armR[0], G.armR[1], -G.armR[2]], foreR: G.foreR, foreL: G.foreR, handR: G.handR, head: [0, 0, 0], chest: [pose.chest[0] * .4, pose.chest[1] * .3, up + .01 * breath], tool: Math.PI / 2 };
  for (const n in hands) pose[n] = blendVal(pose[n], hands[n], k);
  const lift = ease(looking * 1.05);
  pose.toolMove = [RAISED[0] * lift + .05 * Math.sin(Math.PI * lift), RAISED[1] * lift];
  pose.strapMove = [pose.toolMove[0] - .031 * Math.sin(pose.tool), pose.toolMove[1] - .031 * (1 - Math.cos(pose.tool))];   // (to where the lugs are, turned)
  bend(m, u, pose, { cycle, w, r: 0, alert: 0, still, moving, stride: STRIDE });
}
