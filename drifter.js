// The Dusty Drifter: a hitchhiker with everything he owns on his back, walking the highway from the tunnel to the east edge.
// He's no enemy: he only wants a lift. This file has his shape and his animations (the skeleton is in people.js); where he goes and
// what he says is moveDrifter() in main.js, with its numbers in DRIFTER (config.js).
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, bend, tailor } from './people.js';

const OLIVE = [0x48512f, 0x40482a, 0x525b38, 0x333a20].map(hue);
const [FADED, SEAM, ZIP, SNAP, STAR, STAR2] = [0x646b45, 0x272c19, 0x9a854e, 0x1d2016, 0x202b28, 0x18211f].map(hue);
const [SMILEY, GOLD] = [0xffd21f, 0xb98a2a].map(hue);
const WAFFLE = [0x94969a, 0x85878b, 0xa3a5a8].map(hue), [RIB, BUTTON, FRAY] = [0x6f7175, 0xe4dfd2, 0xc9cacb].map(hue);
const JEAN = [0x6b86a6, 0x607a99, 0x7893b2, 0x4c6480].map(hue), [WORN, DIRT, THREAD] = [0x9db2c8, 0x7a6448, 0xdfe5ea].map(hue);
const [HIDE, HIDE2, HIDE3, STITCH, SOLE, HEEL] = [0x6b4226, 0x5a361e, 0x7d5031, 0xcfa06a, 0x2e1d14, 0x22150e].map(hue);
const [SKIN, SKIN2, STUBBLE, FLUSH, LIP] = [0xd2996f, 0xc4895f, 0xa97a59, 0xc96a52, 0xa4543f].map(hue);
const [EYE, INK, IRIS, TEETH] = [0xf6f0e2, 0x1a1310, 0x4f3119, 0xf4eedd].map(hue);
const HAIR = [0x6a4327, 0x5b3820, 0x774e2f, 0x4a2d19].map(hue), PART = hue(0x3a2314);
const [RED, RED2, RED3, DOT] = [0xc22a24, 0xa8211d, 0x8c1a18, 0xf0e2d2].map(hue);
const ORANGE = [0xe0701c, 0xd06416, 0xea8230, 0xb5530f].map(hue), PIPING = hue(0x7c360b);
const [WEB, WEB2, TAPE, TAPE2, ALU, ALU2, BUCKLE] = [0x4a4038, 0x3c342e, 0xb9bdc1, 0x9da2a7, 0xa9adb0, 0x878c90, 0xc9ccce].map(hue);
const [ROLL, ROLL2, LINING] = [0x3f5878, 0x354b68, 0xa7a08e].map(hue);
const [IRON, IRON2, STEEL, STEEL2, SOOT] = [0x2b2c2e, 0x38393c, 0x9ca2a6, 0x868c91, 0x4d4a48].map(hue);

// faded blue denim: pale on the thighs, knees and seat, dirt on all of it and thick toward the boots
const denim = (p, i, k) => {
  const tone = JEAN[fleck(i, k) < 4 ? 1 : fleck(i, k) < 6 ? 2 : 0];
  return (q) => {
    const z = Math.sign(q.z), d = .5 * patch(q, 3) + .35 * patch(V(q.x * 1.7, q.y * 1.6, q.z * 1.7), 8);
    const pale = .8 * near(q, .12, .76, z * .11, .17) + .7 * near(q, .11, .53, z * .1, .1) + .5 * near(q, -.13, .92, z * .09, .11);
    return lerp3(lerp3(tone, WORN, clamp(pale, 0, .7)), DIRT, clamp((d - .52) * .9 + (.5 - q.y) * 1.1, 0, .6));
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

  // ---- jeans to the waist, and the grey insulated undershirt ----
  const shell = (y, n) => { const [, cx, f, bk, w, sq] = lerpRow(TRUNK, y), R = ring(y, cx, 0, f, bk, w, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };
  loft([.79, .89, 1.01].map((y) => shell(y, 14)), denim, [true, false]);
  loft([1.3, 1.36, 1.42, 1.485].map((y) => shell(y, 24)), (p, i, k) => WAFFLE[(i + k) % 2 ? 1 : fleck(i, k) < 3 ? 2 : 0], [false, false]);
  loft([shell(1.485, 14), shell(1.52, 14), ring(1.55, .002, 0, .066, .076, .088, one('chest'), 14, 1), ring(1.58, .004, 0, .055, .06, .06, mix('chest', 'head', .4), 14)], (p, i, k) => fleck(i, k) < 4 ? SKIN2 : SKIN, [false, false]);   // bare above it, up into his neck
  // its button placket, with the top one undone and the neck fallen open
  shirt.panel([[1.28, -.017, .017], [1.33, -.017, .017], [1.38, -.017, .017], [1.424, -.018, .018]], 1, .006, () => RIB, 2);
  shirt.panel([[1.42, -.003, .003], [1.455, -.012, .012], [1.489, -.023, .023]], 1, .0065, () => SKIN2, 3);
  for (const s of [1, -1]) strap([[1.422, .007], [1.455, .018], [1.491, .029]].map(([y, z]) => [shirt.on(y, s * z, 1, .008), V(1, .2, 0)]), .006, .003, one('chest'), () => RIB);
  for (const [y, z] of [[1.45, .0165], [1.395, 0], [1.335, 0]]) { const c = shirt.on(y, z, 1, .0095); blob(c.x, c.y, c.z, .004, .0068, .0068, c.s, BUTTON, 6, 2); }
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
  for (const y of [1.0, 1.085, 1.17, 1.255, 1.34]) { const c = coat.on(y, -.012, 1, .0105); blob(c.x, c.y, c.z, .004, .0075, .0075, c.s, SNAP, 6, 2); }
  { const c = coat.on(1.374, 0, 1, .006); bar([[-.004, 0, .011, .007], [.005, 0, .011, .007]], c.s, () => ZIP, [c.x, c.y, c.z]); bar([[-.002, 0, .015, .004], [.004, 0, .015, .004]], c.s, () => ZIP, [c.x + .004, c.y - .023, c.z]); }
  // four big pockets, bulging, each under a buttoned flap
  for (const s of [1, -1]) for (const [y0, y1, z, w, deep] of [[1.155, 1.27, .096, .038, .017], [.85, 1.0, .118, .06, .022]]) {
    const c = s * z;
    coat.panel([[y0, c - w * .82, c + w * .82], [y0 + .012, c - w, c + w], [(y0 + y1) / 2, c - w * 1.03, c + w * 1.03], [y1, c - w, c + w]], 1, deep, cloth, 3);
    coat.panel([[y1 - .034, c - w * .3, c + w * .3], [y1 - .022, c - w * 1.08, c + w * 1.08], [y1 + .02, c - w * 1.08, c + w * 1.08]], 1, deep + .009, (p, i, j) => i === 1 ? OLIVE[3] : cloth(p, i + 3, j), 3);
    const q = coat.on(y1 - .012, c, 1, deep + .0115); blob(q.x, q.y, q.z, .004, .0075, .0075, q.s, SNAP, 6, 2);
  }
  // the open front edges turned back in a slim fold, running straight up into the collar, with a snap on each
  for (const s of [1, -1]) {
    const rows = [[1.367, .006], [1.4, .023], [1.44, .042], [1.478, .062]].map(([y, z]) => [y, s * Math.max(0, gapAt(y) - .003), s * z]);
    coat.panel(rows, 1, .009, (p, i, j) => cloth(p, i + 5, j), 3);
    const q = coat.on(1.408, s * .0195, 1, .0105); blob(q.x, q.y, q.z, .0035, .006, .006, q.s, ZIP, 6, 2);
  }
  // the dark star on his left breast
  {
    const y0 = 1.332, z0 = -.115, e = (i, off) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .0125 : .031; return coat.on(y0 + Math.sin(a) * r, z0 - Math.cos(a) * r, 1, off); };
    const c = coat.on(y0, z0, 1, .0085); for (let i = 0; i < 10; i++) { b.tri(c, e(i, .0055), e(i + 1, .0055), i % 2 ? STAR : STAR2, V(1, 0, 0)); }
  }
  // the collar, up from inside, folded over, broad, its points lying out on his chest
  {
    const N = 19, sk = one('chest'), prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.36, end = ease((Math.abs(u) - .5) / .5), tip = clamp((Math.abs(u) - .74) / .26, 0, 1), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y, z = 0) => at(co * rf, y, si * rw + Math.sign(si) * z, sk);
      const lie = (p, off) => { if (!tip) return p; const o = coat.on(1.49 - .082 * tip, Math.sign(si) * (.1 - .006 * tip), 1, off); return at(p.x + (o.x - p.x) * tip, p.y + (o.y - p.y) * tip, p.z + (o.z - p.z) * tip, sk); };
      return [q(.08, .085, 1.535 - .02 * end), q(.088, .094, 1.612 - .036 * end), q(.1 + .01 * end, .107, 1.609 - .038 * end), lie(q(.132 + .036 * end, .145 - .006 * end, 1.54 - .045 * end), .02), lie(q(.122 + .036 * end, .134 - .006 * end, 1.534 - .045 * end), .013)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], mid = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(mid.x, 0, mid.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k === 3 || k === 0 ? OLIVE[3] : k === 1 ? FADED : OLIVE[j % 3 ? 2 : 0], k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], OLIVE[3], out); b.tri(A[0], A[3], A[4], OLIVE[3], out); }
    // a yellow enamel pin on the left one: a smiley, in a thin gold rim
    const [A, C] = [prof[N - 3], prof[N - 1]], mid = (k) => A[k].clone().lerp(C[k], .6), o = mid(2).lerp(mid(3), .66), up = mid(2).sub(mid(3)).normalize(), n = C[3].clone().sub(A[3]).cross(up).normalize(); if (n.x < 0) n.negate(); n.add(V(.7, 0, 0)).normalize(); o.addScaledVector(n, .006);
    up.set(0, 1, 0).addScaledVector(n, -n.y).normalize(); const right = up.clone().cross(n).normalize();
    const pt = (u, v, d) => { const p = o.clone().addScaledVector(right, u).addScaledVector(up, v).addScaledVector(n, d); p.s = sk; return p; };
    const disc = (u, v, ru, rv, d, tone, m = 16) => { for (let i = 0; i < m; i++) { const e = (i) => pt(u + Math.cos(i / m * TAU) * ru, v + Math.sin(i / m * TAU) * rv, d); b.tri(pt(u, v, d), e(i), e(i + 1), tone, n); } };
    const R = .018; for (let i = 0; i < 16; i++) { const e = (i, r, d) => pt(Math.cos(i / 16 * TAU) * r, Math.sin(i / 16 * TAU) * r, d); b.quad(e(i, R, -.012), e(i + 1, R, -.012), e(i + 1, R, .006), e(i, R, .006), GOLD, e(i + .5, 1, 0).sub(o)); b.quad(e(i, R, .006), e(i + 1, R, .006), e(i + 1, R - .0025, .0066), e(i, R - .0025, .0066), GOLD, n); }
    disc(0, 0, R - .0025, R - .0025, .0066, SMILEY);
    for (const u of [-1, 1]) disc(u * .006, .0055, .0023, .0042, .009, INK, 8);
    const g = (i, r) => { const a = Math.PI * (1.12 + .76 * i / 8); return pt(Math.cos(a) * r, Math.sin(a) * r + .001, .009); };
    for (let i = 0; i < 8; i++) { const w = (i) => .0008 + .0011 * Math.sin(i / 8 * Math.PI); b.quad(g(i, .0115 - w(i)), g(i + 1, .0115 - w(i + 1)), g(i + 1, .0115 + w(i + 1)), g(i, .0115 + w(i)), INK, n); }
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
    blob(.017, .983, s * .331, .007, .007, .004, one(fore), SNAP, 6, 2);
    loft([A(.995, .015, .034, .032, .28, .029, one(fore)), A(.95, .018, .032, .03, .283, .027, mix(fore, hand, .5)), A(.925, .026, .04, .036, .293, .025, one(hand)), A(.89, .036, .048, .042, .304, .021, one(hand)), A(.866, .038, .043, .039, .305, .018, one(hand))], (p, i, k) => fleck(i, k) < 4 ? SKIN2 : SKIN, [false, false]);
    const flesh = (p, i, k) => i === 1 || fleck(i, k) < 3 ? SKIN2 : SKIN;
    for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .021; rod([[x, .872, .309], [x, .85, .294], [x, .853, .267], [x, .884, .257]].map(([a, y, z]) => [a, y, s * z]), .0104 - (j === 3 ? .0015 : 0), one(hand), flesh, 4); }
    if (s > 0) rod([[.03, .905, .283], [.058, .912, .277], [.088, .917, .275], [.112, .917, .276], [.122, .916, .277]], [.0135, .0135, .0125, .0115, .006], one('tool'), (p, i, k) => i === 4 && k < 2 ? lerp3(SKIN, TEETH, .4) : flesh(p, i, k), 7);
    else rod([[.05, .925, -.284], [.078, .912, -.271], [.08, .897, -.258], [.064, .886, -.251]], .0114, one(hand), flesh);
  }

  // ---- neck and head ----
  const hd = one('head');
  loft([ring(1.5, 0, 0, .056, .058, .06, one('chest'), 12), ring(1.57, .004, 0, .058, .06, .06, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .056, .06, .058, hd, 12), ring(1.68, .014, 0, .048, .058, .054, hd, 12)], (p, i, k) => fleck(i, k) < 5 ? SKIN2 : SKIN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 14, .96);
  loft([
    H(1.586, .06, .027, .034, .019), H(1.597, .053, .058, .06, .034), H(1.618, .039, .078, .08, .046), H(1.634, .031, .0755, .083, .052), H(1.656, .025, .082, .09, .058), H(1.686, .02, .084, .104, .064),
    H(1.716, .018, .084, .11, .067), H(1.744, .018, .08, .112, .068), H(1.764, .018, .087, .112, .073), H(1.79, .014, .088, .108, .076), H(1.815, .008, .072, .09, .064),
  ], (p, i, k, n) => { const m = front(k, n); if (m >= 5 && p.y > 1.7) return HAIR[1]; const c = fleck(i, k) < 4 ? SKIN2 : SKIN; return p.y < 1.665 && m < 6 ? lerp3(c, STUBBLE, .5) : skinAt(c); });
  bar([[-.004, .034, .011, .0075], [.013, .012, .031, .0092], [.029, -.009, .0175, .0135], [.0375, -.013, .009, .008]], hd, (p, i, k) => i > 1 ? lerp3(SKIN2, FLUSH, .35) : SKIN, [.094, 1.71, 0]);
  for (const s of [1, -1]) {
    // bright, friendly eyes, under lifted brows
    blob(.0915, 1.7365, s * .0315, .0125, .0105, .0152, hd, EYE, 8, 4);
    blob(.1025, 1.7365, s * .0308, .0032, .0078, .0074, hd, IRIS, 8, 2);
    blob(.1052, 1.737, s * .0308, .0016, .0042, .004, hd, INK, 6, 2);
    loft([[.0155, 1.7445, .1005], [.032, 1.75, .1015], [.048, 1.7435, .092]].map(([z, y, x]) => { const c = at(x, y, s * z, hd); return box(c, V(.007, 0, 0), V(0, .0036, 0), hd); }), () => SKIN2);
    loft([[.015, 1.766, .1075, .0035], [.028, 1.7705, .1085, .0045], [.043, 1.7685, .103, .004], [.057, 1.7585, .088, .0025]].map(([z, y, x, h]) => { const c = at(x, y, s * z, hd); return box(c, V(.006, 0, 0), V(0, h, 0), hd); }), () => HAIR[3]);
  }
  // a wide, easy smile: dark behind, a row of teeth, lips round it and a crease at each end
  {
    const N = 10, face = (z) => .024 + .0835 * Math.sqrt(Math.max(.1, 1 - (z / .063) ** 2)), arc = (u) => 1.6465 + .0145 * u * u, spot = (u, dy, off) => at(face(u * .032) + off, arc(u) + dy, u * .032, hd);
    const run = (lo, hi, off, tone, w = 1) => { const G = Array.from({ length: N + 1 }, (_, i) => { const u = (i / N * 2 - 1) * w, k = Math.sqrt(Math.max(0, 1 - (u / w) ** 2)); return [spot(u, lo * k, off), spot(u, hi * (.35 + .65 * k), off)]; }); for (let i = 1; i <= N; i++) b.quad(G[i - 1][0], G[i][0], G[i][1], G[i - 1][1], tone, V(1, 0, 0)); };
    run(-.0125, .0055, .004, INK); run(-.0055, .0042, .0075, TEETH, .9);
    for (const [k, r, tone] of [[-1, .0036, LIP], [1, .0024, LIP]]) rod(Array.from({ length: 7 }, (_, i) => { const u = i / 3 - 1, e = Math.sqrt(Math.max(0, 1 - u * u)); return spot(u, k < 0 ? -.0145 * e : .0068 * (.35 + .65 * e), .005).toArray(); }), r, hd, () => tone, 4);
    for (const s of [1, -1]) rod([[face(.037) + .004, 1.6815, s * .0335], [face(.041) + .003, 1.669, s * .038], [face(.0385) + .002, 1.655, s * .038]], .0018, hd, () => STUBBLE, 4);
  }

  // ---- long brown hair, parted in the middle and hanging to his shoulders ----
  {
    const falls = (y) => mix('chest', 'head', clamp((y - 1.47) / .2, .1, 1));
    const rows = [   // [height, middle, front, back, half width, squareness, half the gap over his face]
      [1.874, 0, .012, .016, .012, 1, 0], [1.852, .001, .072, .088, .065, 1, 0], [1.832, .004, .09, .106, .08, 1, 0], [1.812, .007, .1, .116, .088, 1, 0], [1.79, .008, .102, .12, .0925, 1, .012], [1.766, .009, .098, .122, .0945, 1, .05], [1.74, .01, .092, .122, .094, 1, .058],
      [1.675, .004, .085, .122, .096, .92, .067], [1.605, -.003, .082, .128, .11, .92, .088], [1.54, -.003, .09, .146, .137, .92, .112], [1.51, 0, .096, .15, .146, .92, .121],
    ].map((r) => [...r, falls(r[0])]);
    const N = 26, wave = (p, i, k, cx) => {
      const g = clamp((i - 2) / 4, 0, 1), d = (k % 2 ? .004 : -.002) * g + .003 * Math.sin(k * 1.9 + i * .8) * g, l = Math.hypot(p.x - cx, p.z) || 1;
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
    const band = (y, o) => ring(y, .008, 0, .1035 + o, .1255 + o, .0985 + o, hd, 20, .98), tilt = (R) => { for (const p of R.pts) p.y += (p.x - .1) * -.03 + .004; return R; };
    loft([band(1.778, -.004), band(1.779, .0035), band(1.791, .0055), band(1.804, .004), band(1.815, 0), band(1.816, -.008)].map(tilt), (p, i, k) => i === 1 || i === 5 ? RED3 : (k + i * 2) % 5 === 0 ? RED3 : fleck(i, k) < 4 ? RED2 : RED, [false, false]);
    // paisley: fat teardrops with a curled tip, a drop inside each, head up and head down by turns, and dots strewn between
    const cloth2 = (a, y, off) => { const k = clamp((y - 1.779) / .036, 0, 1), o = .0035 + (k < .35 ? k / .35 * .002 : k < .7 ? .002 - (k - .35) / .35 * .0015 : .0005 - (k - .7) / .3 * .004) + off, x = .008 + Math.cos(a) * ((Math.cos(a) > 0 ? .1035 : .1255) + o); return at(x, y + (x - .1) * -.03 + .004, Math.sin(a) * (.0985 + o), hd); };
    const drop = (n) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, h = (1 - Math.cos(q)) / 2; return [Math.sin(q) * .62 * (1 - h) ** .55 + .75 * h ** 3, h * 2 - 1]; });   // [across, up], tip curling over
    for (let k = 0; k < 15; k++) {
      const a0 = -1.4175 + k * .2025, d = k % 2 ? 1 : -1, y0 = 1.7965 + d * -.0005;
      for (const [size, off, tone, dy, n] of [[1, .0026, DOT, 0, 11], [.66, .0038, RED3, -.0012, 8], [.3, .005, DOT, -.0032, 4]]) {
        const P = drop(n).map(([u, v]) => cloth2(a0 + d * u * .0125 * size / .105, y0 + d * (v * .0125 * size + dy), off)), c = cloth2(a0, y0 + d * (dy - .003 * size), off + .0002);
        for (let i = 0; i < P.length; i++) b.tri(c, P[i], P[(i + 1) % P.length], tone, V(Math.cos(a0), 0, Math.sin(a0)));
      }
      for (const v of [-1, 1]) { const d = (u, w) => cloth2(a0 + .101 + u * .018, 1.7965 + v * .0105 + w * .0019, .0026); b.quad(d(-1, 0), d(0, 1), d(1, 0), d(0, -1), DOT, V(Math.cos(a0), 0, Math.sin(a0))); }
    }
    const c = [-.072, 1.797, .09]; blob(...c, .013, .014, .011, hd, RED, 8, 4);
    for (const [dx, dz, l] of [[-.012, .014, .085], [.006, .02, .07]]) strap([0, .3, .7, 1].map((k) => [at(c[0] + dx * k * 1.6, c[1] - .006 - l * k, c[2] + .008 + dz * Math.sqrt(k), hd), V(-.4, .1, 1)]), .0105, .002, hd, (p, i) => i % 2 ? RED2 : RED);
  }

  // ---- the backpack: a tall orange canvas one on a metal frame, a sleeping bag rolled up on top, and a pot and a pan behind ----
  {
    const s = one('chest'), canvas = (p, i, k) => { const t = ORANGE[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0]; return (q) => lerp3(t, DIRT, clamp((patch(q, 7) - .62) * .8 + (1.12 - q.y) * .5, 0, .35)); };
    const sack = (rows, cx, cz, d, w, paint = canvas, n = 16, caps) => loft(rows.map(([y, k, dx = 0]) => ring(y, cx + dx, cz, d * k, d * k, w * (1 - (1 - k) * .6), s, Math.min(n, 12), .5)), paint, caps);
    sack([[.985, .8], [1.0, .97], [1.12, 1.03], [1.4, 1.02], [1.56, .97], [1.6, .9]], -.292, 0, .102, .168);
    loft([ring(1.545, -.296, 0, .1, .118, .178, s, 12, .5), ring(1.55, -.296, 0, .107, .125, .184, s, 12, .5), ring(1.64, -.294, 0, .098, .11, .17, s, 12, .5), ring(1.655, -.294, 0, .07, .08, .14, s, 12, .5)], (p, i, k) => i <= 1 ? PIPING : canvas(p, i, k + 3));   // the lid
    for (const d of [1, -1]) {
      sack([[1.05, .8], [1.062, 1], [1.16, 1.08], [1.25, 1]], -.29, d * .187, .07, .034, canvas, 10);   // side pockets
      sack([[1.232, .92], [1.238, 1.06], [1.268, 1.04], [1.28, .8]], -.29, d * .189, .074, .038, (p, i) => i === 1 ? PIPING : ORANGE[2], 10);
    }
    sack([[1.035, .8], [1.047, 1], [1.13, 1.12], [1.21, 1]], -.405, 0, .042, .118, canvas, 10);   // the one behind
    sack([[1.19, .95], [1.196, 1.12], [1.236, 1.06], [1.248, .8]], -.406, 0, .044, .124, (p, i) => i === 1 ? PIPING : ORANGE[2], 10);
    for (const d of [1, -1]) {   // the lid's straps and buckles, and the frame
      strap([[-.385, 1.647], [-.4225, 1.6], [-.4265, 1.55], [-.408, 1.5], [-.4, 1.42], [-.405, 1.3]].map(([x, y], i) => [at(x, y, d * .118, s), i ? V(-1, .05, 0) : V(-.6, 1, 0)]), .0125, .003, s, (p, i) => i % 2 ? WEB2 : WEB);
      bar([[-.004, 0, .013, .018], [.004, 0, .013, .018]], s, () => BUCKLE, [-.4085, 1.45, d * .118]);
      rod([[-.183, .93, d * .138], [-.178, 1.1, d * .14], [-.178, 1.5, d * .14], [-.186, 1.7, d * .138], [-.2, 1.725, d * .128]], .0085, s, (p, i, k) => k % 2 ? ALU2 : ALU, 5);
    }
    for (const [y, x] of [[.945, -.182], [1.7, -.187]]) rod([[x, y, -.138], [x, y, .138]], .0075, s, () => ALU2, 4);
    // the sleeping bag
    const Z = [-.262, -.256, -.23, 0, .23, .256, .262], R = [.045, .07, .084, .088, .084, .07, .045];
    rod(Z.map((z) => [-.298, 1.738, z]), R, s, (p, i, k) => i === 1 || i === 6 || i === 0 ? LINING : (k + (i >> 1)) % 3 ? ROLL : ROLL2, 12);
    for (const d of [1, -1]) {
      for (const [r, tone, o] of [[.036, ROLL2, .0665], [.018, LINING, .0695]]) rod([[-.298, 1.738, d * (.2 + o - .005)], [-.298, 1.738, d * (.2 + o)]], r, s, () => tone, 6);   // rolled up in turns
      rod([[-.298, 1.738, d * .118], [-.298, 1.738, d * .121], [-.298, 1.738, d * .141], [-.298, 1.738, d * .144]], [.08, .0915, .0915, .08], s, () => WEB, 10);
      strap([[-.298, 1.652], [-.298, 1.64]].map(([x, y]) => [at(x + .09, y, d * .13, s), V(1, 0, 0)]), .01, .004, s, () => WEB2);
    }
    // the shoulder straps, over and round under his arms; the right one's been mended with duct tape
    for (const d of [1, -1]) {
      const up = V(0, 1, 0), F = (y, z) => [coat.on(y, d * z, 1, .009), V(1, .1, d * .35)];
      const path = [[at(-.185, 1.5, d * .105, s), V(-.5, 1, 0)], [at(-.12, 1.557, d * .118, s), V(-.4, 1, 0)], [at(-.05, 1.574, d * .128, s), up], [at(.02, 1.572, d * .144, s), up], [at(.075, 1.55, d * .156, s), V(.6, 1, 0)], F(1.5, .165), F(1.44, .171), F(1.38, .175), F(1.32, .178), F(1.26, .188), [at(.055, 1.2, d * .214, s), V(.3, 0, d)], [at(-.05, 1.15, d * .211, s), V(0, 0, d)], [at(-.13, 1.1, d * .185, s), V(-.4, 0, d)], [at(-.185, 1.07, d * .15, s), V(-.4, 0, d)]];
      for (const [p] of path) p.s = s;
      strap(path, .021, .006, s, (p, i, k) => i > 9 ? WEB : k % 2 ? ORANGE[3] : WEB);
      const on = path[9]; { const c = on[0]; bar([[-.002, 0, .012, .024], [.0085, 0, .012, .024]], s, () => BUCKLE, [c.x, c.y, c.z]); }
      if (d > 0) for (const [i, k, w, tone] of [[6, .15, .0265, TAPE], [6, .62, .0255, TAPE2], [7, .1, .027, TAPE]]) {   // wound round it, one turn over another
        const A = path[i], C = path[i + 1], a = clamp(k, 0, 1), m = (e) => A[0].clone().lerp(C[0], e), n = A[1];
        strap([[m(a - .02), n], [m(a + .5), n]].map(([q, v]) => { q.s = s; return [q, v]; }), w, .0085 + (tone === TAPE2 ? .0025 : 0) + (i === 7 ? .001 : 0), s, (p, j, h) => fleck(j, h + i) < 3 ? TAPE2 : tone);
      }
    }
    // a frying pan and a pot, hung from the lid straps
    const disc = (rows, y, z, paint, n = 10) => rod(rows.map(([x]) => [x, y, z]), rows.map(([, r]) => r), s, paint, n);
    disc([[-.462, .062], [-.4655, .078], [-.468, .078], [-.5, .066], [-.503, .055]], 1.215, -.082, (p, i, k) => i === 2 ? IRON2 : k % 4 ? IRON : IRON2);
    strap([[-.478, 1.285], [-.474, 1.33], [-.462, 1.4], [-.452, 1.44]].map(([x, y]) => [at(x, y, -.082, s), V(-1, 0, 0)]), .011, .0045, s, () => IRON2);
    rod([[-.45, 1.432, -.082], [-.444, 1.462, -.092], [-.426, 1.478, -.112]], .0035, s, () => WEB2, 4);
    disc([[-.462, .068], [-.4645, .0735], [-.4695, .0735], [-.472, .069], [-.545, .067], [-.551, .058]], 1.225, .085, (p, i, k) => i === 5 || i === 6 ? SOOT : i === 2 ? STEEL2 : p.x < -.525 ? lerp3(STEEL2, SOOT, .6) : k % 5 === 2 ? STEEL2 : STEEL);
    rod([[-.476, 1.225, .013], [-.49, 1.28, .024], [-.488, 1.335, .06], [-.486, 1.345, .085], [-.488, 1.335, .11], [-.49, 1.28, .146], [-.476, 1.225, .157]], .0032, s, () => STEEL2, 4);   // its bail
    rod([[-.486, 1.342, .085], [-.466, 1.42, .095], [-.428, 1.478, .114]], .0035, s, () => WEB2, 4);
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
