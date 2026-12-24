// The Dusty Drifter: a hitchhiker with everything he owns on his back, walking the highway from the tunnel to the east edge.
// He's no enemy: he only wants a lift. This file has his shape and his animations (the skeleton is in people.js); where he goes and
// what he says is moveDrifter() in main.js, with its numbers in DRIFTER (config.js).
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, bend, tailor } from './people.js';

const OLIVE = [0x48512f, 0x40482a, 0x525b38, 0x333a20].map(hue);
const [FADED, SEAM, ZIP, SNAP, STAR, STAR2] = [0x646b45, 0x272c19, 0x9a854e, 0x1d2016, 0x202b28, 0x18211f].map(hue);
const [SMILEY, GOLD] = [0xffd21f, 0xb98a2a].map(hue);
const WAFFLE = [0x94969a, 0x85878b, 0xa3a5a8].map(hue), [RIB, BUTTON, FRAY] = [0x6f7175, 0xe4dfd2, 0xc9cacb].map(hue);
const JEAN = [0x2d3b54, 0x27344b, 0x34445f, 0x1d283b].map(hue), [WORN, DIRT, THREAD] = [0x66799a, 0x7a6448, 0xdfe5ea].map(hue);
const [HIDE, HIDE2, HIDE3, STITCH, SOLE, HEEL] = [0x6b4226, 0x5a361e, 0x7d5031, 0xcfa06a, 0x2e1d14, 0x22150e].map(hue);
const [SKIN, SKIN2, STUBBLE, FLUSH, LIP] = [0xd2996f, 0xc4895f, 0xa97a59, 0xc96a52, 0xa4543f].map(hue);
const [EYE, INK, IRIS, TEETH] = [0xf6f0e2, 0x1a1310, 0x4f3119, 0xf4eedd].map(hue);
const HAIR = [0x6a4327, 0x5b3820, 0x774e2f, 0x4a2d19].map(hue), PART = hue(0x3a2314);
const [RED, RED2, RED3, DOT] = [0xc22a24, 0xa8211d, 0x8c1a18, 0xf0e2d2].map(hue);
const ORANGE = [0xe0701c, 0xd06416, 0xea8230, 0xb5530f].map(hue), PIPING = hue(0x7c360b);
const [PAD, PAD2, LEATHER, LEATHER2, ZIPPER] = [0x4b443a, 0x3f392f, 0x6d4426, 0x57351d, 0x2a2521].map(hue);
const BASE = [0x8f4616, 0x823e12, 0x9c4e1a].map(hue);   // the pack's bottom, a darker, tougher cloth
const [WEB, WEB2, TAPE, TAPE2, ALU, ALU2, BUCKLE] = [0x4a4038, 0x3c342e, 0xb9bdc1, 0x9da2a7, 0xa9adb0, 0x878c90, 0xc9ccce].map(hue);
const [ROLL, ROLL2, LINING] = [0x3f5878, 0x354b68, 0xa7a08e].map(hue);
const [IRON, IRON2, STEEL, STEEL2, SOOT] = [0x2b2c2e, 0x38393c, 0x9ca2a6, 0x868c91, 0x4d4a48].map(hue);

// dark indigo denim, rubbed paler on the thighs, knees and seat, dirt on all of it and thick toward the boots
const denim = (p, i, k) => {
  const tone = JEAN[fleck(i, k) < 4 ? 1 : fleck(i, k) < 6 ? 2 : 0];
  return (q) => {
    const z = Math.sign(q.z), d = .5 * patch(q, 3) + .35 * patch(V(q.x * 1.7, q.y * 1.6, q.z * 1.7), 8);
    const pale = .8 * near(q, .12, .76, z * .11, .17) + .7 * near(q, .11, .53, z * .1, .1) + .5 * near(q, -.13, .92, z * .09, .11);
    return lerp3(lerp3(tone, WORN, clamp(pale * .75, 0, .55)), DIRT, clamp((d - .52) * .9 + (.5 - q.y) * 1.1, 0, .6));
  };
};
const skinAt = (tone) => (p) => lerp3(tone, FLUSH, clamp(.9 * near(p, .095, 1.69, Math.sign(p.z) * .052, .04), 0, .5));
// the jacket: sun-bleached on the shoulders, grubby round the hem
const cloth = (p, i, k) => {
  const tone = OLIVE[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0];
  return (q) => lerp3(lerp3(tone, FADED, clamp((q.y - 1.36) * 1.6 + (patch(q, 6) - .6) * .5, 0, .4)), DIRT, clamp((patch(q, 2) - .62) * .7 + (1 - q.y) * .5, 0, .28));
};

// trunk under his clothes, seat to neck, and the jacket over it: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .108, .112, .176, .88], [.89, .004, .116, .13, .186, .86], [.95, .002, .112, .128, .178, .84], [1.01, .001, .106, .116, .164, .82], [1.06, .002, .104, .11, .158, .82],
  [1.14, .004, .11, .114, .166, .82], [1.22, .006, .12, .122, .178, .82], [1.3, .008, .13, .13, .192, .82], [1.37, .008, .136, .136, .204, .82], [1.43, .004, .128, .136, .206, .82], [1.485, 0, .105, .122, .194, .84], [1.527, 0, .085, .1, .165, .9], [1.556, .002, .07, .08, .098, 1],
];
const COAT = [
  [.755, .004, .208, .206, .256, .8], [.785, .004, .203, .2, .249, .8], [.84, .004, .189, .184, .233, .81], [.9, .004, .168, .167, .214, .83], [.98, .003, .136, .148, .194, .83], [1.03, .002, .13, .138, .184, .82], [1.09, .003, .132, .138, .186, .82],
  [1.15, .004, .137, .141, .193, .82], [1.21, .006, .143, .145, .201, .82], [1.27, .007, .149, .149, .209, .82], [1.33, .008, .155, .155, .218, .82], [1.385, .007, .158, .158, .225, .82], [1.435, .004, .15, .158, .226, .82],
  [1.485, 0, .126, .144, .214, .84], [1.527, 0, .1, .116, .182, .9], [1.552, .002, .088, .096, .124, 1],
];
const OPEN = [[1.365, 0], [1.4, .013], [1.44, .03], [1.485, .05], [1.552, .066]];   // how wide the jacket hangs open, half, at a height
const lerpRow = (rows, y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const A = rows[i - 1], C = rows[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seatAt = (y, z) => { const k = .75 * ease((.98 - y) / .19) * ease(Math.abs(z) / .1); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };
// the jacket's skirt hangs loose, so it only partly follows his legs
const skirtAt = (y, z) => { const k = .56 * ease((1.02 - y) / .2) * ease(Math.abs(z) / .13); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };

export function drifterGeometry() {
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b), coat = tailor(b, COAT, skirtAt, SEAM), shirt = tailor(b, TRUNK, seatAt, RIB);
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const box = (c, u, w, s) => ({ c, pts: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(w, j); p.s = s; return p; }) });
  // a sheet wrapped round him and open in front: rows of [height, middle, front, back, half width, squareness, half the gap, bone]
  const wrap = (rows, n, paint, tweak) => {
    const P = rows.map(([y, cx, f, bk, w, sq, gap, s], i) => { const a0 = Math.asin(Math.min(.98, (gap / w) ** (1 / sq))); return Array.from({ length: n + 1 }, (_, k) => {
      const a = a0 + (TAU - 2 * a0) * k / n, co = Math.cos(a), si = Math.sin(a), g = (v) => Math.sign(v) * Math.abs(v) ** sq, z = g(si) * w, p = at(cx + g(co) * (co > 0 ? f : bk), y, z, typeof s === 'function' ? s(y, z) : s);
      if (tweak) tweak(p, i, k, cx); return p; }); });
    for (let i = 1; i < P.length; i++) for (let k = 1; k <= n; k++) { const q = P[i - 1][k - 1].clone().add(P[i][k]).multiplyScalar(.5); b.quad(P[i - 1][k - 1], P[i - 1][k], P[i][k], P[i][k - 1], paint(q, i, k - 1, n), V(q.x - rows[i][1], 0, q.z)); }
    return P;
  };
  // a flat strap through [point, which way it faces], half as wide and thick as given
  const strap = (pts, wide, thick, s, paint) => loft(pts.map(([q, n], i) => {
    const t = pts[Math.min(pts.length - 1, i + 1)][0].clone().sub(pts[Math.max(0, i - 1)][0]).normalize(), u = n.clone().addScaledVector(t, -n.dot(t)).normalize();
    const c = q.clone(); c.s = s; return box(c, t.clone().cross(u).multiplyScalar(wide), u.multiplyScalar(thick), s);
  }), paint);

  // a smooth line through [point, which way it faces], as n + 1 of them (Catmull-Rom)
  const smooth = (pts, n) => Array.from({ length: n + 1 }, (_, j) => {
    const t = j / n * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(t)), f = t - i, g = (k) => pts[clamp(k, 0, pts.length - 1)];
    const cr = (e) => { const [A, B1, C, D] = [g(i - 1)[e], g(i)[e], g(i + 1)[e], g(i + 2)[e]], h = (a, q, c, d) => .5 * (2 * q + (c - a) * f + (2 * a - 5 * q + 4 * c - d) * f * f + (3 * q - a - 3 * c + d) * f ** 3); return V(h(A.x, B1.x, C.x, D.x), h(A.y, B1.y, C.y, D.y), h(A.z, B1.z, C.z, D.z)); };
    return [cr(0), cr(1).normalize()];
  });
  // a padded strap along such a line, rounded at its edges: half as wide and thick as given (each may be a function of how far along, 0 to 1)
  const PADDED = [[1, .3], [.72, .92], [0, 1.1], [-.72, .92], [-1, .3], [-.96, -.6], [0, -.8], [.96, -.6]];
  const padded = (line, wide, thick, s, paint) => loft(line.map(([q, n], i) => {
    const t = line[Math.min(line.length - 1, i + 1)][0].clone().sub(line[Math.max(0, i - 1)][0]).normalize(), u = n.clone().addScaledVector(t, -n.dot(t)).normalize(), w = t.clone().cross(u), k = i / (line.length - 1), W = typeof wide === 'function' ? wide(k) : wide, H = typeof thick === 'function' ? thick(k) : thick;
    const c = q.clone(); c.s = s; return { c, pts: PADDED.map(([a, e]) => { const p = q.clone().addScaledVector(w, a * W).addScaledVector(u, e * H); p.s = s; return p; }) };
  }), paint);

  // ---- jeans to the waist, and the grey insulated undershirt ----
  const shell = (y, n) => { const [, cx, f, bk, w, sq] = lerpRow(TRUNK, y), R = ring(y, cx, 0, f, bk, w, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };
  loft([.79, .89, 1.01].map((y) => shell(y, 14)), denim, [true, false]);
  loft([1.3, 1.36, 1.42, 1.485].map((y) => shell(y, 24)), (p, i, k) => WAFFLE[(i + k) % 2 ? 1 : fleck(i, k) < 3 ? 2 : 0], [false, false]);
  loft([shell(1.485, 14), shell(1.52, 14), ring(1.55, .002, 0, .066, .076, .088, one('chest'), 14, 1), ring(1.58, .004, 0, .055, .06, .06, mix('chest', 'head', .4), 14)], (p, i, k) => fleck(i, k) < 4 ? SKIN2 : SKIN, [false, false]);   // bare above it, up into his neck
  // its button placket, with the top one undone and the neck fallen open
  shirt.panel([[1.28, -.017, .017], [1.33, -.017, .017], [1.38, -.017, .017], [1.424, -.018, .018]], 1, .006, () => RIB, 2);
  shirt.panel([[1.42, -.003, .003], [1.455, -.012, .012], [1.489, -.023, .023]], 1, .0065, () => SKIN2, 3);
  for (const s of [1, -1]) strap([[1.422, .007], [1.455, .018], [1.491, .029]].map(([y, z]) => [shirt.on(y, s * z, 1, .008), V(1, .2, 0)]), .006, .003, one('chest'), () => RIB);
  for (const [y, z] of [[1.45, .0165], [1.395, 0], [1.335, 0]]) { const c = shirt.on(y, z, 1, .0095); blob(c.x, c.y, c.z, .004, .0068, .0068, c.s, BUTTON, 8, 3); }
  wrap([[1.474, .006, .107], [1.483, .009, .105], [1.493, .003, .1]].map(([y, o]) => { const [, cx, f, bk, w, sq] = lerpRow(TRUNK, y); return [y, cx, f + o, bk + o, w + o, sq, .03, one('chest')]; }), 18, () => RIB);   // the band round its neck
  // a rip in it, frayed round the edge
  const tear = (on, y0, z0, h, w, inside, edge, s0 = 0) => {
    const e = (f, off) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, r = f * (.86 + .1 * Math.sin(i * 2.7 + s0) + (i % 2 ? .07 : -.07)); return on(y0 + Math.sin(a) * h * r, z0 + Math.cos(a) * w * r, 1, off); });
    for (const [f, off, tone] of [[1.22, .004, edge], [1, .0085, inside]]) { const E = e(f, off), c = on(y0, z0, 1, off + .001); for (let i = 0; i < 14; i++) b.tri(c, E[i], E[(i + 1) % 14], tone, V(1, 0, 0)); }
  };
  tear(shirt.on, 1.463, .034, .012, .0058, SKIN2, FRAY);

  // ---- the old army jacket: an M-65, snapped shut from the waist to the breastbone, its zip open above that, and falling open below to rounded corners ----
  const gapAt = (y) => lerpRow(OPEN, y)[1], HEM = .755, ROUND = .06;
  const lowGap = (y) => { const t = clamp(1 - (y - HEM) / ROUND, 0, 1); return Math.max(0, .985 - y) * .2 + ROUND * (1 - Math.sqrt(1 - t * t)); };   // half the opening at a height, below the waist
  const N = 22, coatRows = [HEM, .762, .782, .82, .9, .98, 1.09, 1.21, 1.365, 1.4, 1.44, 1.485, 1.527, 1.552].map((y) => [...lerpRow(COAT, y), y <= OPEN[0][0] ? lowGap(y) : gapAt(y), skirtAt]);
  const P = wrap(coatRows, N, (p, i, k) => i <= 2 ? OLIVE[3] : cloth(p, i, k));
  const Q = coatRows.map(([y, cx, f, bk, w, sq, gap]) => [y, cx, f - .016, bk - .016, w - .016, sq, gap, skirtAt]);
  const inner = (i, k) => { const [y, cx] = Q[i], p = P[i][k], v = V(p.x - cx, 0, p.z), l = v.length(), q = p.clone().addScaledVector(v, -.017 / l); q.s = p.s; return q; };
  for (let k = 1; k <= N; k++) b.quad(P[0][k - 1], P[0][k], inner(0, k), inner(0, k - 1), SEAM, V(0, -1, 0));   // the hem turned under
  for (const [k, s] of [[0, -1], [N, 1]]) for (let i = 1; i < P.length; i++) if (coatRows[i][6] || coatRows[i - 1][6]) b.quad(P[i - 1][k], P[i][k], inner(i, k), inner(i - 1, k), coatRows[i][0] < 1.1 ? SEAM : ZIP, V(0, 0, s));   // zip teeth up each open edge
  for (let i = 1; coatRows[i][0] < 1; i++) for (let k = 1; k <= N; k++) { const q = P[i][k]; b.quad(inner(i - 1, k - 1), inner(i - 1, k), inner(i, k), inner(i, k - 1), SEAM, V(-q.x, 0, -q.z)); }   // the skirt's lining, seen where it falls open
  // the storm flap over the zip, with snaps, and the zip's pull where it stops
  coat.panel([[.978, -.014, .012], [.99, -.024, .02], [1.09, -.024, .02], [1.18, -.024, .02], [1.27, -.024, .02], [1.36, -.024, .02]], 1, .009, cloth, 2);
  for (const y of [1.0, 1.085, 1.17, 1.255, 1.34]) { const c = coat.on(y, -.012, 1, .0105); blob(c.x, c.y, c.z, .004, .0075, .0075, c.s, SNAP, 8, 3); }
  { const c = coat.on(1.374, 0, 1, .006); bar([[-.004, 0, .011, .007], [.005, 0, .011, .007]], c.s, () => ZIP, [c.x, c.y, c.z]); bar([[-.002, 0, .015, .004], [.004, 0, .015, .004]], c.s, () => ZIP, [c.x + .004, c.y - .023, c.z]); }
  // four big pockets, bulging, each under a buttoned flap
  for (const s of [1, -1]) for (const [y0, y1, z, w, deep] of [[1.155, 1.27, .096, .038, .017], [.85, 1.0, .118, .06, .022]]) {
    const c = s * z;
    coat.panel([[y0, c - w * .82, c + w * .82], [y0 + .012, c - w, c + w], [(y0 + y1) / 2, c - w * 1.03, c + w * 1.03], [y1, c - w, c + w]], 1, deep, cloth, 3);
    coat.panel([[y1 - .034, c - w * .3, c + w * .3], [y1 - .022, c - w * 1.08, c + w * 1.08], [y1 + .02, c - w * 1.08, c + w * 1.08]], 1, deep + .009, (p, i, j) => i === 1 ? OLIVE[3] : cloth(p, i + 3, j), 3);
    const q = coat.on(y1 - .012, c, 1, deep + .0115); blob(q.x, q.y, q.z, .004, .0075, .0075, q.s, SNAP, 8, 3);
  }
  // the dark star on his left breast
  {
    const y0 = 1.332, z0 = -.115, e = (i, off) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .0125 : .031; return coat.on(y0 + Math.sin(a) * r, z0 - Math.cos(a) * r, 1, off); };
    const c = coat.on(y0, z0, 1, .0085); for (let i = 0; i < 10; i++) { b.tri(c, e(i, .0055), e(i + 1, .0055), i % 2 ? STAR : STAR2, V(1, 0, 0)); }
  }
  // the collar: one broad piece that stands round the back of his neck, rolls over and spreads flat across his chest, its blunt
  // points out toward his shoulders and its lower edges running down to where the zip stops, like an M-65 worn open
  {
    const sk = one('chest'), on = (y, z, off) => { const p = coat.on(y, z, 1, off); return V(p.x, p.y, p.z); };
    // half of it, from the middle of his back round to the zip: [foot inside, the roll, the outer edge]
    const half = [
      [V(-.078, 1.545, 0), V(-.094, 1.612, 0), V(-.158, 1.55, 0)], [V(-.07, 1.545, .042), V(-.084, 1.611, .05), V(-.15, 1.549, .076)], [V(-.038, 1.545, .074), V(-.046, 1.605, .088), V(-.096, 1.55, .132)],
      [V(.006, 1.54, .084), V(.004, 1.594, .1), V(-.018, 1.552, .154)], [V(.046, 1.53, .076), V(.05, 1.572, .095), V(.056, 1.534, .154)], [V(.078, 1.51, .062), V(.092, 1.535, .078), on(1.489, .15, .014)],
      [on(1.482, .05, -.014), on(1.488, .055, .015), on(1.45, .143, .013)], [on(1.452, .035, -.014), on(1.456, .04, .016), on(1.424, .126, .0125)], [on(1.424, .024, -.014), on(1.428, .028, .016), on(1.412, .104, .0125)],
      [on(1.397, .012, -.014), on(1.4, .016, .015), on(1.392, .058, .012)], [on(1.372, .003, -.01), on(1.374, .005, .013), on(1.369, .02, .011)],
    ];
    const lay = (i, k) => {   // k 0 at the roll, 1 at the edge: a little full in the middle, and lying on his chest in front
      const [, R, E] = half[i], p = R.clone().lerp(E, k), puff = Math.sin(Math.PI * k);
      if (i > 5) { const q = on(p.y, p.z, .0135 + .0055 * puff - .002 * k); return q; }
      const out = V(p.x, 0, p.z).normalize(); return p.addScaledVector(out, .011 * puff).add(V(0, .011 * puff, 0));
    };
    const K = [0, .3, .62, .88, 1], flip = (p, s) => { const q = at(p.x, p.y, p.z * s, sk); return q; };
    for (const s of [1, -1]) for (let i = 1; i < half.length; i++) {
      const L = [half[i - 1], half[i]].map(([F, R], j) => { const h = i - 1 + j; return [flip(F, s), flip(F.clone().lerp(R, .55), s), ...K.map((k) => flip(lay(h, k), s)), flip(lay(h, .97).add(h > 5 ? V(-.008, 0, 0) : V(0, -.008, 0)), s)]; });
      for (let k = 1; k < L[0].length; k++) {
        const [A, C] = L, mid = A[k].clone().add(C[k - 1]).multiplyScalar(.5), out = V(mid.x, 0, mid.z * 1.1).normalize();
        const dir = k <= 2 ? (i > 6 ? V(-1, 0, -s) : out.clone().negate()) : k === L[0].length - 1 ? V(out.x, -1.4, out.z) : out.setY(i > 6 ? .1 : .7);
        b.quad(A[k - 1], C[k - 1], C[k], A[k], k <= 2 ? OLIVE[1] : k === L[0].length - 1 ? SEAM : k === 6 ? OLIVE[2] : k === 3 ? FADED : cloth(mid, i + 3, k + (s > 0 ? 0 : 5)), dir);
      }
    }
    for (const s of [1, -1]) for (const [y, z] of [[1.4315, .118], [1.39, .032]]) { const c = coat.on(y, s * z, 1, .0185); blob(c.x, c.y, c.z, .0035, .0058, .0058, sk, ZIP, 8, 3); }   // brass snaps at the points and by the zip
    // a yellow enamel pin on the left side of it: a smiley, in a thin gold rim
    const o = on(1.468, -.098, .0215), up = on(1.488, -.098, .0215).sub(on(1.448, -.098, .0215)).normalize(), n = on(1.468, -.088, .0215).sub(on(1.468, -.108, .0215)).cross(up).normalize(); if (n.x < 0) n.negate();
    n.add(V(.35, 0, 0)).normalize(); up.set(0, 1, 0).addScaledVector(n, -n.y).normalize(); const right = up.clone().cross(n).normalize();
    const pt = (u, v, d) => { const p = o.clone().addScaledVector(right, u).addScaledVector(up, v).addScaledVector(n, d); p.s = sk; return p; };
    const disc = (u, v, ru, rv, d, tone, m = 20) => { for (let i = 0; i < m; i++) { const e = (i) => pt(u + Math.cos(i / m * TAU) * ru, v + Math.sin(i / m * TAU) * rv, d); b.tri(pt(u, v, d), e(i), e(i + 1), tone, n); } };
    const R = .0195; for (let i = 0; i < 20; i++) { const e = (i, r, d) => pt(Math.cos(i / 20 * TAU) * r, Math.sin(i / 20 * TAU) * r, d); b.quad(e(i, R, -.01), e(i + 1, R, -.01), e(i + 1, R, .005), e(i, R, .005), GOLD, e(i + .5, 1, 0).sub(o)); b.quad(e(i, R, .005), e(i + 1, R, .005), e(i + 1, R - .0025, .0056), e(i, R - .0025, .0056), GOLD, n); }
    disc(0, 0, R - .0025, R - .0025, .0056, SMILEY);
    for (const u of [-1, 1]) disc(u * .0065, .006, .0025, .0045, .008, INK, 8);
    const g = (i, r) => { const a = Math.PI * (1.12 + .76 * i / 8); return pt(Math.cos(a) * r, Math.sin(a) * r + .001, .008); };
    for (let i = 0; i < 8; i++) { const w = (i) => .0008 + .0011 * Math.sin(i / 8 * Math.PI); b.quad(g(i, .0125 - w(i)), g(i + 1, .0125 - w(i + 1)), g(i + 1, .0125 + w(i + 1)), g(i, .0125 + w(i)), INK, n); }
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- leg: worn-out jeans, bunched where they're pushed into his boots ----
    const LEG = [
      [.955, 0, .1, .122, .082, mix('hips', thigh, .35), .1], [.89, .004, .114, .134, .092, mix('hips', thigh, .65), .102], [.81, .004, .11, .125, .094, one(thigh), .104], [.7, .006, .103, .11, .091, one(thigh), .103],
      [.6, .007, .096, .097, .086, mix(thigh, shin, .15), .102], [.555, .012, .098, .091, .085, mix(thigh, shin, .35), .102], [.515, .014, .097, .087, .084, mix(thigh, shin, .55), .102], [.465, .007, .091, .092, .084, mix(thigh, shin, .85), .103],
      [.43, .003, .086, .09, .081, one(shin), .105], [.4, .002, .078, .081, .075, one(shin), .106], [.365, .001, .072, .075, .07, one(shin), .107], [.33, 0, .066, .068, .064, one(shin), .107],
    ];
    loft(LEG.map(([y, x, f, bk, w, sk, z]) => ring(y, x, s * z, f, bk, w, sk, 10, .9)), (p, i, k, n) => denim(p, i + (s > 0 ? 3 : 8), k, n), [false, false]);
    if (s > 0) {   // the right knee's gone: a big rip, his knee showing through, a few threads still hanging on across it
      const one1 = tailor(b, [...LEG].reverse().map(([y, x, f, bk, w]) => [y, x, f, bk, w, .9]), (y) => mix(thigh, shin, y > .555 ? .15 + (.6 - y) / .045 * .2 : y > .515 ? .35 + (.555 - y) / .04 * .2 : .55 + (.515 - y) / .05 * .3), WORN);
      const on = (y, z, side, off) => { const p = one1.on(y, z, side, off), k = p.s; p.z += s * .102; p.s = k; return p; };
      tear(on, .528, .004, .05, .057, (p) => lerp3(SKIN, SKIN2, patch(p, 5)), WORN, 1);
      for (const [y, w, d] of [[.55, .038, .002], [.533, .049, -.003], [.512, .044, .003]]) strap([-1, 0, 1].map((u) => [on(y + d * u - .003 * (1 - u * u), u * w, 1, .0125), V(1, 0, 0)]), .0016, .0012, mix(thigh, shin, .5), () => THREAD);
    }
    else {   // and the left one's going the same way: a wider, shallower split, lower down
      const two = tailor(b, [...LEG].reverse().map(([y, x, f, bk, w]) => [y, x, f, bk, w, .9]), (y) => mix(thigh, shin, y > .555 ? .15 + (.6 - y) / .045 * .2 : y > .515 ? .35 + (.555 - y) / .04 * .2 : .55 + (.515 - y) / .05 * .3), WORN);
      const on = (y, z, side, off) => { const p = two.on(y, z, side, off), k = p.s; p.z += s * .102; p.s = k; return p; };
      tear(on, .518, -.004, .031, .055, (p) => lerp3(SKIN, SKIN2, patch(p, 5)), WORN, 3.4);
      for (const [y, w, d] of [[.53, .042, -.002], [.519, .05, .002], [.508, .04, -.003]]) strap([-1, 0, 1].map((u) => [on(y + d * u - .002 * (1 - u * u), u * w, 1, .0125), V(1, 0, 0)]), .0015, .0012, mix(thigh, shin, .5), () => THREAD);
    }
    // ---- brown cowboy boot: a stitched shaft, its top cut in a V front and back and high at the sides, a pointed toe and a stacked heel ----
    const fz = s * .107, fs = one(foot), hide = (p, i, k) => (q) => lerp3([HIDE, HIDE2, HIDE3][fleck(i, k) % 3], DIRT, clamp((patch(q, 4) - .55) * .8 + (.09 - q.y) * 2, 0, .45));
    const T = (y, x, f, bk, w, sk) => { const c = at(x, y, fz, sk); return { c, pts: Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU, co = Math.cos(a); return at(x + co * (co > 0 ? f : bk), y, fz + Math.sin(a) * w, sk); }) }; };   // a corner dead ahead and one behind, for the V's points
    const dip = (R) => { R.pts.forEach((p, k) => { const u = Math.min(k, 12 - k, Math.abs(6 - k)) / 2; p.y -= (k > 3 && k < 9 ? .046 : .058) * Math.max(0, 1 - u); }); return R; };
    loft([
      dip(T(.37, .001, .081, .084, .079, one(shin))), dip(T(.409, .001, .084, .087, .082, one(shin))), dip(T(.405, .001, .09, .093, .088, one(shin))), dip(T(.395, .001, .0895, .0925, .0875, one(shin))), T(.318, .001, .086, .089, .083, one(shin)), T(.205, .001, .08, .083, .073, mix(shin, foot, .15)),
      T(.16, .002, .076, .078, .066, mix(shin, foot, .5)), T(.075, .005, .081, .073, .055, fs), T(.04, .004, .08, .07, .051, fs),
    ], (p, i, k, n) => i <= 3 ? STITCH : i <= 6 && [2, 3, 8, 9].includes(k) ? HIDE3 : hide(p, i, k), [false, false]);
    for (const d of [1, -1]) {   // stitching curling up each side of the shaft, and the pull straps
      const curl = [[.23, 0], [.265, .03], [.3, .01], [.345, .028]];
      for (const m of [1, -1]) for (let i = 1; i < curl.length; i++) { const q = ([y, x]) => { const k = clamp((y - .205) / .125, 0, 1), w = .073 + .01 * k + (y > .33 ? (y - .33) * .07 : 0); return at(.001 + m * x, y, fz + d * (w * Math.sqrt(Math.max(.2, 1 - (x / .087) ** 2)) + .004), one(shin)); }, A = q(curl[i - 1]), C = q(curl[i]); rod([A.toArray(), C.toArray()], .0024, one(shin), () => STITCH, 3); }
      strap([[.36, .0895], [.407, .0945], [.426, .087], [.405, .079]].map(([y, z], i) => [at(.001, y, fz + d * z, one(shin)), i === 2 ? V(0, 1, 0) : V(0, 0, i === 3 ? -d : d)]), .011, .002, one(shin), () => HIDE2);
    }
    bar([[.02, .078, .046, .044], [.07, .066, .042, .0475], [.115, .056, .034, .0475], [.16, .046, .0255, .041], [.2, .04, .019, .029], [.235, .036, .013, .0145], [.25, .034, .008, .006]], fs, (p, i, k) => i === 4 && k < 4 ? HIDE3 : hide(p, i, k), [0, 0, fz]);
    for (const d of [1, -1]) rod([[.1, .0915, d * .012], [.135, .0795, d * .023], [.165, .0715, d * .012], [.19, .0615, 0]].map(([x, y, z]) => [x, y, fz + z]), .0026, fs, () => STITCH, 3);   // toe stitching
    bar([[-.072, .042, .0055, .038], [-.055, .041, .0055, .053], [.05, .02, .0065, .05], [.12, .014, .0065, .051], [.205, .0165, .0055, .032], [.24, .0185, .005, .016], [.257, .0195, .004, .006]], fs, () => SOLE, [0, 0, fz]);
    loft([ring(0, -.036, fz, .024, .024, .037, fs, 10, .7), ring(.036, -.034, fz, .03, .036, .045, fs, 10, .7)], () => HEEL);

    // ---- arm: jacket sleeve, a button cuff, and his hand; the right thumb is on the `tool` bone, so it can stick up ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 10, .95);
    loft([
      A(1.532, 0, .034, .036, .186, .042, one(arm)), A(1.52, 0, .053, .055, .197, .055, one(arm)), A(1.485, 0, .066, .068, .208, .06, one(arm)), A(1.445, 0, .069, .07, .216, .061, one(arm)), A(1.35, .003, .068, .066, .233, .059, one(arm)),
      A(1.25, .003, .063, .063, .251, .056, mix(arm, fore, .15)), A(1.21, 0, .06, .062, .258, .056, mix(arm, fore, .5)), A(1.17, .003, .062, .06, .264, .056, mix(arm, fore, .85)),
      A(1.12, .006, .061, .057, .269, .053, one(fore)), A(1, .014, .053, .048, .279, .045, one(fore)),
    ], cloth, [true, false]);
    loft([A(1.004, .014, .044, .04, .279, .037, one(fore)), A(1.004, .014, .057, .052, .279, .049, one(fore)), A(.965, .017, .054, .049, .282, .044, one(fore)), A(.963, .017, .038, .035, .282, .031, one(fore))], (p, i) => i === 2 ? OLIVE[1] : SEAM, [false, false]);
    blob(.017, .983, s * .331, .007, .007, .004, one(fore), SNAP, 8, 3);
    { const O = A(.963, .017, .038, .035, .282, .031, one(fore)).pts, I = A(.972, .017, .024, .022, .282, .019, one(fore)).pts; for (let k = 0; k < O.length; k++) { const j = (k + 1) % O.length; b.quad(O[k], O[j], I[j], I[k], SEAM, V(0, -1, 0)); } }   // the cuff, closed in round his wrist
    // the hand: wrist, a palm that broadens to the knuckles, four fingers curled round into a fist, each with its joints, and the thumb
    const flesh = (p, i, k) => fleck(i, k) < 3 ? SKIN2 : SKIN, H2 = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 14, .86);
    loft([
      H2(.995, .015, .031, .029, .28, .026, one(fore)), H2(.965, .017, .029, .027, .282, .0235, mix(fore, hand, .35)), H2(.945, .02, .031, .029, .285, .0225, mix(fore, hand, .75)), H2(.925, .026, .037, .034, .29, .0225, one(hand)),
      H2(.905, .032, .043, .039, .297, .021, one(hand)), H2(.886, .036, .0455, .042, .302, .0185, one(hand)), H2(.872, .038, .044, .041, .303, .015, one(hand)), H2(.863, .038, .037, .035, .302, .009, one(hand)),
    ], (p, i, k) => p.z * s > .298 && p.y < .93 ? lerp3(SKIN, SKIN2, .5) : flesh(p, i, k), [false, true]);
    for (let j = 0; j < 4; j++) {
      const x = GRIP[0] + (1.5 - j) * .0215, L = [.96, 1.04, 1, .86][j], r = [.0102, .0107, .0103, .009][j], dx = (j - 1.5) * .0012;
      const path = [[.892, .303], [.876, .3125], [.862, .3135], [.849, .306], [.8425, .292], [.844, .277], [.853, .2655], [.867, .2605], [.879, .2625]].map(([y, z], i) => [x + dx * i, .872 + (y - .872) * L, s * (.29 + (z - .29) * (i > 3 ? L : 1))]);
      rod(path, [.92, 1.12, 1.04, 1.02, 1.1, 1, .98, .92, .6].map((k) => k * r), one(hand), (p, i, k) => i === 2 || i === 5 || i === 7 ? SKIN2 : j === 0 && i === 3 ? lerp3(SKIN, FLUSH, .2) : flesh(p, i, k + j), 8);
      blob(x, .888, s * .3105, .0092, .0075, .005, one(hand), lerp3(SKIN, FLUSH, .18), 8, 3);   // its knuckle
    }
    if (s > 0) {
      blob(.05, .911, .281, .026, .0165, .014, one(hand), flesh, 10, 4);   // the ball of the thumb
      rod([[.043, .897, .2825], [.052, .906, .28], [.066, .913, .277], [.08, .916, .2755], [.093, .918, .275], [.108, .9185, .2755], [.119, .918, .2765], [.1255, .917, .277]], [.008, .0135, .0132, .0118, .0128, .0125, .0105, .005], one('tool'), (p, i, k) => i === 4 ? SKIN2 : flesh(p, i, k), 10);
      const nail = (x, z, y) => at(x, y, z, one('tool')); b.quad(nail(.104, .2695, .9315), nail(.118, .271, .9295), nail(.118, .282, .9295), nail(.104, .2825, .9315), lerp3(SKIN, TEETH, .5), V(0, 1, 0));
    } else {
      blob(.052, .915, -.28, .026, .0165, .014, one(hand), flesh, 10, 4);
      rod([[.044, .922, -.283], [.064, .917, -.276], [.078, .908, -.267], [.082, .897, -.259], [.077, .888, -.2525], [.068, .882, -.2495], [.062, .88, -.2485]], [.0128, .0132, .0118, .0122, .0118, .0098, .005], one(hand), flesh, 10);
    }
  }

  // ---- neck and head ----
  const hd = one('head');
  loft([ring(1.5, 0, 0, .056, .058, .06, one('chest'), 12), ring(1.57, .004, 0, .058, .06, .06, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .056, .06, .058, hd, 12), ring(1.68, .014, 0, .048, .058, .054, hd, 12)], (p, i, k) => fleck(i, k) < 5 ? SKIN2 : SKIN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 22, .96);
  const SKULL = [[1.586, .06, .027, .034, .019], [1.597, .053, .058, .06, .034], [1.618, .039, .076, .08, .046], [1.632, .032, .0765, .083, .0515], [1.644, .028, .0785, .086, .055], [1.656, .025, .0815, .09, .058], [1.671, .022, .084, .097, .061], [1.686, .02, .084, .104, .064],
    [1.7, .019, .0845, .107, .066], [1.716, .018, .084, .11, .067], [1.73, .018, .0815, .111, .068], [1.744, .018, .08, .112, .068], [1.754, .018, .083, .112, .07], [1.764, .018, .087, .112, .073], [1.79, .014, .085, .108, .074], [1.815, .008, .072, .09, .064]];
  const skin3 = tailor(b, SKULL.map((q) => [...q, .96]), () => hd, SKIN2), onFace = (y, z, off) => { const p = skin3.on(y, z, 1, off); p.s = hd; return p; };
  loft([
    ...SKULL.map((q) => H(...q)),
  ], (p, i, k, n) => { const m = front(k, n) * 14 / n; if (m >= 5 && p.y > 1.7) return HAIR[1]; const c = fleck(i, k) < 4 ? SKIN2 : SKIN; return p.y < 1.665 && m < 6 ? lerp3(c, STUBBLE, .5) : skinAt(c); });
  bar([[-.004, .034, .011, .0075], [.013, .012, .031, .0092], [.029, -.009, .0175, .0135], [.0375, -.013, .009, .008]], hd, (p, i, k) => i > 1 ? lerp3(SKIN2, FLUSH, .35) : SKIN, [.094, 1.71, 0]);
  for (const s of [1, -1]) {
    // bright, friendly eyes, under lifted brows
    blob(.0915, 1.7365, s * .0315, .0125, .0105, .0152, hd, EYE, 8, 4);
    blob(.1025, 1.7365, s * .0308, .0032, .0078, .0074, hd, IRIS, 8, 2);
    blob(.1052, 1.737, s * .0308, .0016, .0042, .004, hd, INK, 8, 3);
    loft([[.0155, 1.7445, .1005], [.032, 1.75, .1015], [.048, 1.7435, .092]].map(([z, y, x]) => { const c = at(x, y, s * z, hd); return box(c, V(.007, 0, 0), V(0, .0036, 0), hd); }), () => SKIN2);
    loft([[.015, 1.766, .1075, .0035], [.028, 1.7705, .1085, .0045], [.043, 1.7685, .103, .004], [.057, 1.7585, .088, .0025]].map(([z, y, x, h]) => { const c = at(x, y, s * z, hd); return box(c, V(.006, 0, 0), V(0, h, 0), hd); }), () => HAIR[3]);
  }
  // a wide, easy smile, lying in the skin of his face: a dark line, a row of teeth, and lips that rise out of it and sink back in
  {
    const N = 14, arc = (u) => 1.6475 + .0125 * u * u, half = .0325, dome = (u) => Math.sqrt(Math.max(0, 1 - u * u));
    const lowIn = (u) => arc(u) - .0115 * dome(u), topIn = (u) => arc(u) + .0045 * dome(u);
    const across = (y0, y1, off, tone, w = 1) => { for (let i = 0; i < N; i++) { const [u, v] = [i, i + 1].map((e) => (e / N * 2 - 1) * w); b.quad(onFace(y0(u), u * half, off), onFace(y0(v), v * half, off), onFace(y1(v), v * half, off), onFace(y1(u), u * half, off), typeof tone === 'function' ? tone(i) : tone, V(1, 0, 0)); } };
    across(lowIn, topIn, .0009, INK);
    across((u) => arc(u) - .006 * dome(u / .93), (u) => arc(u) + .0045 * dome(u / .93), .0018, TEETH, .93);
    // a soft ridge between two lines on his face, its crest nearer the mouth
    const ridge = (P, Q, high, tone, tone2) => { for (let i = 1; i < P.length; i++) { const M = (j) => onFace(P[j][0] * .6 + Q[j][0] * .4, P[j][1] * .6 + Q[j][1] * .4, .0008 + high * (P[j][2] ?? 1)), e = ([y, z], o) => onFace(y, z, o); b.quad(e(P[i - 1], .0009), e(P[i], .0009), M(i), M(i - 1), tone, V(1, 0, 0)); b.quad(M(i - 1), M(i), e(Q[i], .0002), e(Q[i - 1], .0002), tone2, V(1, 0, 0)); } };
    const U = Array.from({ length: N + 1 }, (_, i) => i / N * 2 - 1), lip = lerp3(LIP, SKIN2, .3), lip2 = lerp3(LIP, SKIN2, .6);
    ridge(U.map((u) => [lowIn(u), u * half, .3 + .7 * dome(u)]), U.map((u) => [lowIn(u) - .0022 - .0052 * dome(u), u * half * 1.05]), .0024, lip, lip2);
    ridge(U.map((u) => [topIn(u), u * half, .3 + .7 * dome(u)]), U.map((u) => [topIn(u) + .0018 + .0034 * dome(u) * (1 - .3 * Math.exp(-((u / .12) ** 2))), u * half * 1.05]), .0018, lip, lip2);
    for (const s of [1, -1]) {   // laughter lines from his nose round the ends of it
      const C = [[1.689, .0215], [1.68, .0305], [1.669, .0375], [1.657, .0405], [1.647, .0395]]; ridge(C.map(([y, z], i) => [y, s * z, Math.sin((i + .5) / 5 * Math.PI)]), C.map(([y, z]) => [y + .002, s * (z + .004)]), .0008, lerp3(SKIN2, STUBBLE, .45), SKIN);
    }
  }

  // ---- long brown hair, parted in the middle and hanging to his shoulders ----
  {
    const falls = (y) => mix('chest', 'head', clamp((y - 1.47) / .2, .1, 1));
    const rows = [   // [height, middle, front, back, half width, squareness, half the gap over his face]
      [1.874, 0, .012, .016, .012, 1, 0], [1.852, .001, .072, .088, .065, 1, 0], [1.832, .004, .09, .106, .08, 1, 0], [1.812, .007, .096, .112, .0845, 1, 0], [1.79, .008, .0975, .1145, .087, 1, .012], [1.766, .009, .098, .122, .0945, 1, .05], [1.74, .01, .092, .122, .094, 1, .058],
      [1.675, .004, .085, .122, .096, .92, .067], [1.605, -.003, .082, .128, .11, .92, .088], [1.54, -.003, .09, .146, .137, .92, .112], [1.51, 0, .096, .15, .146, .92, .121],
    ].map((r) => [...r, falls(r[0])]);
    const N = 26, wave = (p, i, k, cx) => {
      const g = clamp((i - 4) / 3, 0, 1), d = (k % 2 ? .004 : -.002) * g + .003 * Math.sin(k * 1.9 + i * .8) * g, l = Math.hypot(p.x - cx, p.z) || 1;
      p.x += (p.x - cx) / l * d; p.z += p.z / l * d;
      if (i === rows.length - 1) p.y -= (k % 2 ? 0 : .022) + .01 * Math.sin(k * 2.3);
    };
    const lock = (p, i, k) => i <= 4 && (k === 0 || k === N - 1) ? PART : HAIR[[0, 1, 0, 2, 1, 3, 0, 2][(k * 5 + (k >> 2) + (fleck(i >> 1, k) < 2 ? 1 : 0)) % 8]];
    const O = wrap(rows, N, lock, wave), I = O.map((R, i) => R.map((p) => { const cx = rows[i][1], l = Math.hypot(p.x - cx, p.z) || 1, q = at(p.x - (p.x - cx) / l * .012, p.y + .002, p.z - p.z / l * .012, p.s); return q; }));
    for (let i = 5; i < O.length; i++) for (let k = 1; k <= N; k++) { const q = O[i][k]; b.quad(I[i - 1][k - 1], I[i - 1][k], I[i][k], I[i][k - 1], HAIR[3], V(rows[i][1] - q.x, 0, -q.z)); }   // the inside of it
    for (const [k, s] of [[0, -1], [N, 1]]) for (let i = 3; i < O.length; i++) b.quad(O[i - 1][k], O[i][k], I[i][k], I[i - 1][k], HAIR[1], V(.6, 0, s));
    const e = O.length - 1; for (let k = 1; k <= N; k++) b.quad(O[e][k - 1], O[e][k], I[e][k], I[e][k - 1], HAIR[3], V(0, -1, 0));
  }
  // the red bandana, folded flat and tied behind his right ear
  {
    const thick = (k) => .0006 + .0024 * Math.sqrt(Math.sin(Math.PI * clamp(k, 0, 1))), band = (y, o) => ring(y, .008, 0, .0985 + o, .1155 + o, .088 + o, hd, 30, 1), tilt = (R) => { for (const p of R.pts) p.y += (p.x - .1) * -.03 + .004; return R; };
    loft([band(1.777, -.004), ...[0, .25, .5, .75, 1].map((k) => band(1.7775 + .036 * k, thick(k))), band(1.814, -.006)].map(tilt), (p, i, k) => i === 1 || i === 6 ? RED3 : (k + i * 2) % 5 === 0 ? RED3 : fleck(i, k) < 4 ? RED2 : RED, [false, false]);
    // paisley: fat teardrops with a curled tip, a drop inside each, head up and head down by turns, and dots strewn between
    const cloth2 = (a, y, off) => { const o = thick((y - 1.7775) / .036) + off - .0008, x = .008 + Math.cos(a) * ((Math.cos(a) > 0 ? .0985 : .1155) + o); return at(x, y + (x - .1) * -.03 + .004, Math.sin(a) * (.088 + o), hd); };
    const drop = (n) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, h = (1 - Math.cos(q)) / 2; return [Math.sin(q) * .62 * (1 - h) ** .55 + .75 * h ** 3, h * 2 - 1]; });   // [across, up], tip curling over
    for (let k = 0; k < 15; k++) {
      const a0 = -1.4175 + k * .2025, d = k % 2 ? 1 : -1, y0 = 1.7955 + d * -.0005;
      for (const [size, off, tone, dy, n] of [[1, .0026, DOT, 0, 11], [.66, .0038, RED3, -.0012, 8], [.3, .005, DOT, -.0032, 4]]) {
        const P = drop(n).map(([u, v]) => cloth2(a0 + d * u * .0125 * size / .105, y0 + d * (v * .0125 * size + dy), off)), c = cloth2(a0, y0 + d * (dy - .003 * size), off + .0002);
        for (let i = 0; i < P.length; i++) b.tri(c, P[i], P[(i + 1) % P.length], tone, V(Math.cos(a0), 0, Math.sin(a0)));
      }
      for (const v of [-1, 1]) { const d = (u, w) => cloth2(a0 + .101 + u * .018, 1.7955 + v * .0105 + w * .0019, .0026); b.quad(d(-1, 0), d(0, 1), d(1, 0), d(0, -1), DOT, V(Math.cos(a0), 0, Math.sin(a0))); }
    }
    const c = [-.07, 1.797, .078]; blob(...c, .013, .014, .011, hd, RED, 8, 4);
    for (const [dx, dz, l] of [[-.012, .014, .085], [.006, .02, .07]]) strap([0, .3, .7, 1].map((k) => [at(c[0] + dx * k * 1.6, c[1] - .006 - l * k, c[2] + .008 + dz * Math.sqrt(k), hd), V(-.4, .1, 1)]), .0105, .002, hd, (p, i) => i % 2 ? RED2 : RED);
  }

  // ---- the backpack: a tall orange canvas one on a metal frame, a sleeping bag rolled up on top, and a pot and a pan behind ----
  {
    const s = one('chest'), grime = (t) => (q) => lerp3(t, DIRT, clamp((patch(q, 7) - .62) * .8 + (1.12 - q.y) * .4, 0, .35)), P3 = (x, y, z) => at(x, y, z, s);
    const canvas = (p, i, k) => grime(ORANGE[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0]), tough = (p, i, k) => grime(BASE[fleck(i, k) % 3]);
    // a soft square-cornered bag from [height, how full] rows, and places on it: `rear` on its back face, `flank` on a side
    const bag = (rows, cx, cz, d, w, paint = canvas, n = 24, caps) => {
      const W = (k) => w * (1 - (1 - k) * .6);
      loft(rows.map(([y, k]) => ring(y, cx, cz, d * k, d * k, W(k), s, n, .5)), paint, caps);
      const full = (y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const [A, C] = [rows[i - 1], rows[i]]; return A[1] + (C[1] - A[1]) * clamp((y - A[0]) / (C[0] - A[0]), 0, 1); }, dip = (u) => (1 - Math.min(.995, Math.abs(u)) ** 4) ** .25;
      return { rear: (y, z, off = .003) => { const k = full(y); return P3(cx - d * k * dip((z - cz) / W(k)) - off, y, z); }, flank: (y, x, off = .003) => { const k = full(y), v = Math.sign(cz || 1); return P3(x, y, cz + v * (W(k) * dip((x - cx) / (d * k)) + off)); } };
    };
    const back = V(-1, 0, 0), up = V(0, 1, 0), line = (pts, r, tone, n = 5) => rod(pts.map((p) => p.toArray()), r, s, () => tone, n);
    // a buckle: a square metal ring with the webbing showing through and a bar across; `f` which way it faces, `v` along the strap
    const buckle = (c, f, v, w, h, tone = BUCKLE) => {
      const side = v.clone().cross(f).normalize(), q = (a, e, o) => { const p = c.clone().addScaledVector(side, a).addScaledVector(v, e).addScaledVector(f, o); return p.toArray(); };
      rod([q(-w, -h, .002), q(w, -h, .002), q(w, h, .002), q(-w, h, .002), q(-w, -h, .002)], .0022, s, (p, i, k) => k % 2 ? tone : ALU2, 5); rod([q(-w, 0, .0035), q(w, 0, .0035)], .0018, s, () => ALU2, 5);
    };
    // the main sack: a darker, tougher bottom, slumping full above it, with piped seams and a strap cinched round
    const main = bag([[.982, .78], [.99, .92], [1.01, 1], [1.06, 1.025], [1.115, 1.03]], -.292, 0, .102, .168, tough), sack = bag([[1.115, 1.03], [1.17, 1.045], [1.24, 1.05], [1.31, 1.035], [1.345, 1.005], [1.38, 1.035], [1.45, 1.04], [1.52, 1.01], [1.575, .97], [1.6, .9]], -.292, 0, .102, .168, canvas, 24, [false, true]);
    loft([[1.111, 1.032], [1.113, 1.055], [1.118, 1.055], [1.12, 1.032]].map(([y, k]) => ring(y, -.292, 0, .102 * k, .102 * k, .168 * (1 - (1 - k) * .6), s, 24, .5)), () => PIPING, [false, false]);
    loft([[1.334, 1.0], [1.335, 1.038], [1.355, 1.038], [1.356, 1.0]].map(([y, k]) => ring(y, -.292, 0, .102 * k, .102 * k, .168 * (1 - (1 - k) * .6), s, 24, .5)), (p, i) => i === 2 ? WEB : WEB2, [false, false]);
    for (const d of [1, -1]) line([1.125, 1.18, 1.24, 1.31, 1.345, 1.38, 1.45, 1.52, 1.57].map((y) => sack.rear(y, d * .142, .0012)), .0026, PIPING);
    // the lid, rounded over the top, its lower edge bound, with a zipped pocket across the back of it
    const LID = [[1.543, .97], [1.545, 1.045], [1.556, 1.05], [1.59, 1.055], [1.62, 1.03], [1.642, .95], [1.656, .8], [1.661, .55]], lid = bag(LID, -.295, 0, .108, .176, (p, i, k) => i <= 2 ? PIPING : canvas(p, i, k + 3));
    { const Z = [-.12, -.06, 0, .06, .12]; for (const [y, h, o, tone] of [[1.601, .0065, .003, ORANGE[3]], [1.601, .0028, .0045, ZIPPER]]) padded(Z.map((z) => [lid.rear(y, z, o), back]), h, .0012, s, () => tone); }
    { const c = lid.rear(1.601, -.112, .008); line([c, P3(c.x - .003, c.y - .012, c.z + .002), P3(c.x - .002, c.y - .026, c.z + .003)], .0024, BUCKLE, 6); }
    // a leather lash patch with two slots, sewn to the back
    {
      const q = (u, v, off) => sack.rear(1.475 + v * .03, u * .03, off), e = (k, r, off) => { const a = k / 8 * TAU + TAU / 16; return q(Math.cos(a) * r * (k % 2 ? 1 : 1), Math.sin(a) * r, off); };
      for (let k = 0; k < 8; k++) { b.tri(q(0, 0, .0065), e(k, .92, .0065), e(k + 1, .92, .0065), k % 3 ? LEATHER : LEATHER2, back); b.quad(e(k, .92, .0065), e(k + 1, .92, .0065), e(k + 1, 1, .001), e(k, 1, .001), LEATHER2, back); }
      for (const d of [1, -1]) b.quad(q(d * .28, -.45, .0078), q(d * .44, -.45, .0078), q(d * .44, .45, .0078), q(d * .28, .45, .0078), ZIPPER, back);
    }
    // the lid's two straps, down through buckles, their ends hanging
    for (const d of [1, -1]) {
      const z = d * .098, S = smooth([[P3(-.33, 1.667, z), up], [lid.rear(1.642, z, .004), V(-.8, .7, 0)], [lid.rear(1.6, z, .009), back], [lid.rear(1.55, z, .006), back], [sack.rear(1.515, z, .009), back], [sack.rear(1.46, z, .005), back], [sack.rear(1.4, z, .006), back], [sack.rear(1.335, z, .012), back], [P3(-.412, 1.285, z + d * .004), back]], 16);
      padded(S, .0115, .0022, s, (p, i, k) => k === 0 || k === 3 ? WEB2 : WEB); buckle(sack.rear(1.445, z, .009), back, up, .0155, .0125);
    }
    // a pocket low on the back, and one on each side: gathered cloth, a bound flap, a strap and buckle
    const pocket = (cx, cz, d, w, y0, y1, face, across) => {
      const h = y1 - y0, body = bag([[y0, .78], [y0 + .008, .95], [y0 + h * .2, 1.06], [y0 + h * .5, 1.11], [y0 + h * .8, 1.05], [y1, .97]], cx, cz, d, w, canvas, 18), flap = bag([[y1 - .034, 1.02], [y1 - .032, 1.12], [y1 - .022, 1.125], [y1 + .006, 1.1], [y1 + .018, .98], [y1 + .024, .7]], cx, cz, d, w, (p, i, k) => i <= 2 ? PIPING : canvas(p, i, k + 5), 18);
      const spot = (g, y, o) => across ? g.rear(y, cz, o) : g.flank(y, cx, o), f = face;
      padded(smooth([[spot(flap, y1 + .014, .003), f.clone().add(up).normalize()], [spot(flap, y1 - .008, .004), f], [spot(flap, y1 - .032, .004), f], [spot(body, y1 - .055, .005), f], [spot(body, y1 - .095, .004), f]], 8), .009, .002, s, () => LEATHER); buckle(spot(body, y1 - .055, .008), f, up, .0125, .01, GOLD);
      return body;
    };
    pocket(-.408, 0, .042, .118, 1.03, 1.222, back, true);
    for (const d of [1, -1]) pocket(-.29, d * .19, .07, .033, 1.045, 1.262, V(0, 0, d), false);
    // the frame: two tubes curving in over the top, crossbars, and collars where they join
    for (const d of [1, -1]) {
      const T = smooth([[P3(-.186, .925, d * .13), up], [P3(-.182, .96, d * .138), up], [P3(-.177, 1.15, d * .141), up], [P3(-.176, 1.4, d * .141), up], [P3(-.181, 1.6, d * .14), up], [P3(-.188, 1.7, d * .136), up], [P3(-.2, 1.735, d * .118), up]], 14).map(([p]) => p.toArray());
      rod(T, .0082, s, (p, i, k) => k % 4 < 2 ? ALU : ALU2, 8); blob(...T[0], .0092, .008, .0092, s, ZIPPER, 8, 3);
      for (const y of [.957, 1.695]) rod([[y < 1 ? -.1822 : -.1875, y - .011, d * (y < 1 ? .1375 : .1365)], [y < 1 ? -.1818 : -.188, y + .011, d * (y < 1 ? .1382 : .1355)]], .0108, s, () => ALU2, 8);
    }
    for (const [y, x, w] of [[.957, -.182, .137], [1.03, -.1795, .139], [1.695, -.1875, .136]]) rod([[x, y, -w], [x, y, w]], .0068, s, (p, i, k) => k % 4 < 2 ? ALU : ALU2, 8);
    // the sleeping bag: a fat roll, pinched in by its two straps, the turns of it showing at the ends
    {
      const Z = [[.264, .058], [.258, .074], [.24, .084], [.2, .0885], [.158, .087], [.138, .0815], [.118, .087], [.06, .0895]], rows = [...Z, [0, .09], ...Z.map(([z, r]) => [-z, r]).reverse()], X = -.298, Y = 1.742;
      rod(rows.map(([z]) => [X, Y, z]), rows.map(([, r]) => r), s, (p, i, k) => { const t = (k * 3 + (i >> 2)) % 5 === 0 ? ROLL2 : ROLL; return i === 1 || i === rows.length - 1 ? ROLL2 : (q) => lerp3(t, ROLL2, clamp(patch(q, 9) * .8 - .2, 0, .6)); }, 20);
      for (const d of [1, -1]) {
        const turns = 2.6, n = 38, g = (j, w) => { const a = j / n * turns * TAU, r = .008 + .05 * j / n + w; return P3(X + Math.cos(a) * r, Y + Math.sin(a) * r, d * (.2665 - .001 * j / n)); };
        for (let j = 0; j < n; j++) b.quad(g(j, 0), g(j + 1, 0), g(j + 1, .0085), g(j, .0085), j % 9 ? LINING : lerp3(LINING, ROLL2, .3), V(0, 0, d));
        rod([[X, Y, d * .1255], [X, Y, d * .127], [X, Y, d * .149], [X, Y, d * .1505]], [.08, .0868, .0868, .08], s, () => WEB, 20); buckle(P3(X - .0615, Y + .063, d * .138), V(-.7, .7, 0).normalize(), V(.7, .7, 0).normalize(), .0145, .011);
        padded(smooth([[P3(X - .0875, Y - .012, d * .138), back], [P3(X - .09, Y - .05, d * .138), back], [P3(X - .085, Y - .09, d * .14), back]], 5), .0095, .0018, s, () => WEB2);   // the loose end
      }
    }
    // the shoulder straps: padded and tapering, over his shoulders and down his chest, then plain webbing back under his arms
    for (const d of [1, -1]) {
      const F = (y, z) => { const p = coat.on(y, d * z, 1, .0105); return [P3(p.x, p.y, p.z), V(1, .1, d * .4).normalize()]; };
      const pad = smooth([[P3(-.182, 1.49, d * .104), V(-.6, .8, 0).normalize()], [P3(-.15, 1.548, d * .112), V(-.5, .86, 0).normalize()], [P3(-.09, 1.58, d * .124), V(-.25, .97, 0)], [P3(-.02, 1.59, d * .136), up], [P3(.045, 1.578, d * .148), V(.35, .93, 0)], [P3(.094, 1.54, d * .158), V(.75, .6, d * .2).normalize()], F(1.49, .164), F(1.43, .168), F(1.37, .172), F(1.31, .178), F(1.265, .185)], 30);
      padded(pad, (k) => .0185 - .0035 * ease((k - .75) / .25), (k) => .0062 * (k < .04 || k > .97 ? .6 : 1), s, (p, i, k) => k === 0 || k === 3 ? PAD2 : k > 3 ? PAD2 : grime(fleck(i, k) < 4 ? PAD2 : PAD));
      const [end] = pad.at(-1); buckle(P3(end.x + .001, end.y - .012, end.z), V(.93, .1, d * .36).normalize(), up, .015, .011);
      const E = coat.on(1.225, d * .191, 1, .009);
      padded(smooth([[P3(end.x, end.y, end.z), V(1, 0, d * .5).normalize()], [P3(E.x, E.y, E.z), V(.9, 0, d * .6).normalize()], [P3(.045, 1.185, d * .213), V(.35, 0, d).normalize()], [P3(-.045, 1.145, d * .214), V(0, 0, d)], [P3(-.125, 1.1, d * .188), V(-.5, 0, d).normalize()], [P3(-.182, 1.07, d * .148), V(-.6, 0, d).normalize()]], 16), .0105, .0022, s, (p, i, k) => k === 0 || k === 3 ? WEB2 : WEB);
      // the right one's been mended with duct tape, wound round it a few turns, each lapping the last
      if (d > 0) for (const [a, z, w, tone] of [[18, 20, .0215, TAPE], [19.6, 21.6, .0225, TAPE2], [21.2, 23.4, .0218, TAPE]]) {
        const get = (t) => { const i = Math.floor(t), f = t - i; return [pad[i][0].clone().lerp(pad[i + 1][0], f), pad[i][1]]; };
        padded([a, (a + z) / 2, z].map(get), w, .0092 + (tone === TAPE2 ? .0014 : 0), s, (p, i, k) => fleck(i, k + a) < 3 ? lerp3(tone, ALU2, .5) : tone);
      }
    }
    // a frying pan and a pot, hung from the lid straps on hooks
    const disc = (rows, y, z, paint, n = 20) => rod(rows.map(([x]) => [x, y, z]), rows.map(([, r]) => r), s, paint, n);
    disc([[-.466, .05], [-.467, .067], [-.4715, .079], [-.4745, .079], [-.4765, .0755], [-.503, .066], [-.508, .058]], 1.205, -.083, (p, i, k) => i === 3 || i === 4 ? IRON2 : (k * 7 + i) % 5 ? IRON : IRON2);
    padded(smooth([[P3(-.482, 1.272, -.083), back], [P3(-.478, 1.3, -.083), back], [P3(-.468, 1.36, -.084), back], [P3(-.456, 1.41, -.086), back], [P3(-.45, 1.432, -.087), back]], 8), (k) => .0085 + .003 * Math.sin(k * 3), .004, s, () => IRON2);
    for (const z of [-.0885, -.0775]) blob(-.4865, 1.281, z, .003, .003, .003, s, STEEL, 8, 3);   // rivets
    line([P3(-.45, 1.426, -.087), P3(-.456, 1.446, -.088), P3(-.444, 1.462, -.092), P3(-.426, 1.458, -.096)], .003, STEEL2, 6);
    disc([[-.462, .064], [-.463, .0725], [-.4655, .0755], [-.4695, .0755], [-.4715, .0705], [-.5, .07], [-.535, .069], [-.546, .065], [-.551, .055]], 1.215, .087, (p, i, k) => i >= 7 ? SOOT : i === 3 ? STEEL : p.x < -.515 ? lerp3(STEEL2, SOOT, .55) : k % 6 === 2 ? lerp3(STEEL, TEETH, .25) : k % 3 ? STEEL : STEEL2);
    const bail = smooth([[P3(-.481, 1.215, .0135), back], [P3(-.488, 1.262, .019), back], [P3(-.488, 1.31, .044), back], [P3(-.487, 1.335, .087), back], [P3(-.488, 1.31, .13), back], [P3(-.488, 1.262, .155), back], [P3(-.481, 1.215, .1605), back]], 14).map(([p]) => p);
    line(bail, .0028, STEEL2, 5); for (const z of [.0145, .1595]) blob(-.481, 1.215, z, .0065, .0065, .004, s, STEEL2, 8, 2);
    line([P3(-.487, 1.33, .088), P3(-.48, 1.36, .09), P3(-.455, 1.42, .094), P3(-.43, 1.456, .097)], .003, WEB2, 5);
  }

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// ---- animation ----
export const STRIDE = { walk: 1.45, run: 2.4 };   // metres covered by one full cycle (two steps)

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, thumb 0..1 }.
// He walks bent a little under the pack, a hand on its strap; standing, he sticks his thumb out, hopeful.
const HITCH = { armR: [0, 1.32, -1.22], foreR: .3, handR: .06, chest: [0, .12, .02], head: [.07, .06, .04], tool: .12, hipsY: 0 };
export function poseDrifter(m, u, how) {
  const { t, moving, thumb = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle), still = 1 - moving, w = moving;
  const breath = Math.sin(t * 1.7), sway = Math.sin(t * .8), look = Math.sin(t * .43) * Math.sin(t * .29 + 1);
  const pose = {
    armR: [-.09 - .02 * sway * still, w * (-.42 * c) + still * .04, 0], foreR: w * (.3 + .14 * c) + still * .25, handR: 0,
    armL: [.06 + .01 * breath, -.4 + .04 * c * w, -.27], foreL: 2.3 + .02 * breath,
    chest: [.025 * sway * still, -.07 * w * c, -.1 * w - .04 * still + .012 * breath], head: [0, .06 * w * c + .4 * look * still, .08 * w + .02], hipsY: .09 * w * c, tool: -1.15, step: .3 * still,
  };
  const bob = Math.max(0, Math.sin(t * 5)) * ease((Math.sin(t * 1.1) - .2) / .4);   // giving it a jiggle every now and then
  for (const n in HITCH) pose[n] = blendVal(pose[n], HITCH[n], ease(thumb));
  pose.armR[1] += .07 * bob * thumb; pose.head[1] += .12 * look * thumb; pose.head[0] += .04 * sway * thumb;
  bend(m, u, pose, { cycle, w, r: 0, alert: 0, still, moving, stride: STRIDE });
}
