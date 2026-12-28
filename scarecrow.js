// The scarecrow: a straw man in a farmer's old clothes. In the fields he hangs on his post, arms out, one still shape (poledGeometry);
// brought to life he's scarecrowGeometry() on the people's skeleton (people.js), posed by poseScarecrow(): standing, walking and running.
import * as THREE from 'three';
import { Builder, tube } from './models.js';
import { V, TAU, clamp, ease, hue, lerp3, near, fleck, patch, Skinned, one, mix, sculptor, bend, trousers, seatShare, skeleton, JOINTS, legFrom } from './people.js';

const [RED, RED2, WINE, PLUM, PALE, CREAM] = [0xb56f62, 0xa65f54, 0x82494a, 0x574049, 0xcda08e, 0xe2cbb4].map(hue);
const DENIM = [0x3c5a80, 0x355175, 0x2d4667, 0x253852].map(hue), STAIN = hue(0x2b2a28), [WORN, MUD, THREAD] = [0x8ea6b9, 0x7a6a4e, 0xc9ae78].map(hue);
const SACK = [0xcbab78, 0xc2a16d, 0xb89661].map(hue), [GRIME, SEAM] = [0x7a603c, 0x3a2a1a].map(hue);
const [INK, INK2] = [0x15110e, 0x241d18].map(hue), ROPE = [0xc2a067, 0xa5834e, 0x8b6c3e].map(hue);
const STRAW = [0xe0bd62, 0xd2ab4e, 0xc09742, 0xeccf80].map(hue), HAT = [0x6d4c2e, 0x634429, 0x593c24, 0x7c5a38].map(hue), BAND = hue(0x2f2219);
const CLOTH = [0xe6e6de, 0xa9bfd6, 0x6f92bd, 0x4c70a3, 0x33558a].map(hue);
const [GREEN, GREEN2] = [0x7f9a72, 0x728c66].map(hue), HIDE = [0x67452a, 0x5a3b23, 0x4c311d].map(hue), [SOLE, DARK, LACE] = [0x2b2019, 0x1d1510, 0xb59f78].map(hue);
const [BRASS, BRASS2, BONE] = [0xb08c45, 0x7d6230, 0xe2d6b8].map(hue), WOOD = [0x8d7354, 0x7f6648, 0x705a40].map(hue);

const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453; return v - Math.floor(v); };   // (always the same)

// his undone strap hangs from the shoulder on a bone of its own, so it swings
const STRAP = [.03, 1.535, -.115];
const BODY = skeleton(JOINTS.map(([n, p, j]) => n === 'tool' ? [n, 1, STRAP] : n === 'gripR' ? [n, 1, j] : [n, p, j]), { crown: .5, keeps: true });

// his trunk, stuffed with straw: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .085, .085, .155, .88], [.835, .004, .106, .106, .184, .88], [.89, .004, .112, .112, .184, .86], [.95, .004, .118, .116, .18, .86], [1.01, .004, .126, .118, .177, .86], [1.07, .005, .138, .122, .176, .88],
  [1.14, .005, .147, .126, .178, .88], [1.22, .006, .157, .134, .196, .86], [1.3, .006, .156, .14, .206, .84], [1.37, .005, .15, .144, .214, .83], [1.43, .003, .138, .142, .216, .84],
  [1.48, 0, .115, .128, .2, .86], [1.515, 0, .092, .104, .162, .92], [1.54, .002, .078, .086, .108, 1],
];
const row = (rows, y) => { let i = 1; const up = rows[1][0] > rows[0][0]; while (i < rows.length - 1 && (up ? rows[i][0] < y : rows[i][0] > y)) i++; const A = rows[i - 1], C = rows[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
const spine = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seat = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : spine(y); };
const pow = (v, q) => Math.sign(v) * Math.abs(v) ** q;
const lumpy = (y, a, k = 0) => 1 + .022 * Math.sin(a * 3 + y * 31 + k) + .016 * Math.sin(a * 5 - y * 47 + k * 2);
function onTrunk(y, z, side, off) {
  const [, cx, f, bk, w, sq] = row(TRUNK, y), si = Math.min(.97, (Math.abs(z) / w) ** (1 / sq)), co = Math.sqrt(1 - si * si) ** sq;
  const v = V(cx + side * (co * (side > 0 ? f : bk) + off), y, z); v.s = spine(y); return v;
}
// a leg of his overalls, from the thigh down: [height, middle, front, back, half width, the shin's share, middle to the side]
const LEG = [[.81, .004, .106, .108, .107, 0, .11], [.74, .002, .088, .096, .094, 0, .11], [.68, .004, .08, .088, .089, 0, .11], [.625, .008, .079, .085, .088, .1, .111], [.575, .014, .086, .08, .09, .3, .112], [.53, .02, .096, .078, .094, .5, .113], [.485, .013, .09, .086, .093, .72, .114], [.435, .004, .08, .092, .09, .92, .115],
  [.385, .002, .084, .094, .094, 1, .116], [.335, .005, .1, .102, .104, 1, .117], [.29, .002, .104, .112, .107, 1, .118], [.245, .003, .12, .125, .117, 1, .119]];
// There's no leg in it, only straw, so the cloth hangs: long folds falling round it, and it crumples at the knee and over the boot.
// How far in or out it goes at angle `a` round leg s; flat under the patches and at the hem
const PATCHES = [{ s: 1, y: .505, t: 0, turn: .13 }, { s: -1, y: .655, t: .012, turn: -.32 }];
const hang = (y, a, s) => {
  const long = Math.sin(3 * a + s * 1.4 + 1.6 * Math.sin(y * 6 + s)) + .55 * Math.sin(5 * a - s + 2 * Math.sin(y * 9)), crush = Math.sin(y * 62 + 2.2 * Math.sin(a + s) + s) * (Math.exp(-(((y - .5) / .07) ** 2)) + .9 * Math.exp(-(((y - .32) / .05) ** 2)));
  let q = clamp((.8 - y) / .08, 0, 1) * clamp((y - .245) / .06, 0, 1);
  for (const p of PATCHES) if (p.s === s && Math.cos(a) > 0) q *= 1 - .85 * ease(1.7 - 1.7 * Math.hypot((y - p.y) / .14, (Math.sin(a) * .1 - p.t) / .13));
  return 1 + (.125 * long + .1 * crush) * q;
};

// old dark denim: rubbed pale along the folds, on the thighs, knees and seat, sun-bleached in blotches, stained, and muddy from the hems up
const denimAt = (tone) => (p) => {
  const d = .5 * patch(p, 3) + .5 * patch(V(p.x * 1.9, p.y * 1.7, p.z * 1.9), 8), z = Math.sign(p.z) || 1, grain = .5 + .5 * Math.sin(p.x * 95 + p.z * 120 + 3 * Math.sin(p.y * 17));
  const ridge = p.y < .84 ? clamp((hang(p.y, Math.atan2(Math.abs(p.z) - .112, p.x), z) - 1) * 4.5, 0, .6) : 0;
  const pale = .5 * near(p, .1, .72, z * .11, .19) + .65 * near(p, .1, .5, z * .11, .12) + .5 * near(p, .17, 1.2, 0, .17) + .55 * near(p, -.13, .93, z * .09, .13) + .3 * near(p, .13, 1.05, 0, .12);
  const stain = clamp((patch(V(p.x * 1.3 + .4, p.y * 1.1, p.z * 1.5), 13) - .74) * 3, 0, .55), mud = clamp((.44 - p.y) * 2.3 + (d - .5) * .9, 0, .72) * (p.y < .6 ? 1 : .35);
  return lerp3(lerp3(lerp3(tone, WORN, clamp(pale * (.45 + .8 * d) + ridge + (d - .56) * .8 + .1 * grain - .05, 0, .72)), STAIN, stain), MUD, mud);
};
const denim = (p, i, k) => denimAt(DENIM[fleck(i, k) < 4 ? 1 : 0]);

export function scarecrowGeometry() {
  const b = new Skinned(), { ring, loft, blob, bar, rod } = sculptor(b);
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; }, chest = one('chest'), hd = one('head');
  const box = (c, u, v, s) => ({ c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(v, j); p.s = s; return p; }) });
  const flat = (p, q, r, tone) => { b.tri(p, q, r, tone); b.tri(p, r, q, tone); };   // a scrap of cloth, seen from both sides
  // one stalk of straw, bent on the way to its tip
  const stalk = (p, dir, len, s, i, fall = .3, tones = STRAW, r = .0042) => {
    const d = V(...dir).normalize(), u = Math.abs(d.y) < .9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u), tone = tones[Math.floor(rnd(i, 9) * tones.length)];
    const R = (c, q) => [0, 1, 2].map((k) => { const v = c.clone().addScaledVector(u, Math.cos(k * TAU / 3) * q).addScaledVector(w, Math.sin(k * TAU / 3) * q); v.s = s; return v; });
    const o = V(...p), m = o.clone().addScaledVector(d, len * .55), t = m.clone().addScaledVector(d, len * .45).add(V((rnd(i, 1) - .5) * fall * len, -fall * len * rnd(i, 2), (rnd(i, 3) - .5) * fall * len)); t.s = s;
    const A = R(o, r), C = R(m, r * .9);
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3, out = A[k].clone().add(A[j]).multiplyScalar(.5).sub(o); b.quad(A[k], A[j], C[j], C[k], tone, out); b.tri(C[k], C[j], t, tone, out); }
  };

  // ---- the shirt: a woven plaid, its stripes wide and narrow both ways ----
  const WEFT = [.46, .18, .26, .1];
  const tartan = (r, c) => r === 1 && c === 1 ? PLUM : r === 1 || c === 1 ? (r === 3 || c === 3 ? RED2 : WINE) : r === 3 && c === 3 ? CREAM : r === 3 || c === 3 ? PALE : (r === 2) !== (c === 2) ? RED2 : RED;
  const weave = (rows, skinOf, pitch, around, sq, side = 1, seed = 0) => {
    const turns = [], cols = [], ys = [rows[0][0]], kinds = [], end = rows[rows.length - 1][0], dir = Math.sign(end - ys[0]);
    for (let n = 0; n < around; n++) { let a = n; WEFT.forEach((w, c) => { turns.push((a - .23) / around * TAU); cols.push(c); a += w; }); }
    for (let n = 0, y = ys[0]; (end - y) * dir > 1e-6; n++) { y += dir * pitch * WEFT[n % 4]; if ((end - y) * dir < pitch * .05) y = end; ys.push(y); kinds.push(n % 4); }
    const P = ys.map((y) => { const [, cx, cz, f, bk, w] = row(rows, y), s = skinOf(y); return turns.map((a) => { const co = Math.cos(a), q = 1 + (lumpy(y, a, seed) - 1) * (seed ? 2.6 : 1); return at(cx + pow(co, sq) * (co > 0 ? f : bk) * q, y, side * (cz + pow(Math.sin(a), sq) * w * q), s); }); });
    for (let i = 1; i < P.length; i++) { const [, cx, cz] = row(rows, (ys[i] + ys[i - 1]) / 2); for (let k = 0; k < turns.length; k++) {
      const j = (k + 1) % turns.length, m = P[i][k].clone().add(P[i - 1][j]).multiplyScalar(.5), d = clamp((patch(m, seed + 2) - .55) * .7, 0, .3), out = V(m.x - cx, 0, m.z - side * cz); if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
      b.quad(P[i - 1][k], P[i - 1][j], P[i][j], P[i][k], lerp3(tartan(kinds[i - 1], cols[k]), MUD, d), out);
    } }
    return P;
  };
  weave(TRUNK.slice(5).map(([y, cx, f, bk, w]) => [y, cx, 0, f, bk, w]), spine, .098, 10, .86);
  // the front band, its odd buttons, and straw working out between them
  loft([1.3, 1.36, 1.42, 1.475, 1.515].map((y) => { const c = onTrunk(y, 0, 1, .004); return box(c, V(.006, .002, 0), V(0, 0, .016), c.s); }), (p, i, k) => i % 2 ? RED2 : RED);
  for (const [y, z, tone] of [[1.355, .001, BONE], [1.425, -.001, BONE], [1.49, .002, BRASS]]) { const c = onTrunk(y, z, 1, .013); blob(c.x, y, z, .004, .0095, .0095, c.s, tone, 7, 2); }
  for (const [y, n] of [[1.325, 5], [1.39, 8], [1.458, 7]]) for (let j = 0; j < n; j++) { const i = y * 1000 + j, z = (rnd(i) - .5) * .03, c = onTrunk(y + (rnd(i, 4) - .5) * .02, z, 1, .002); stalk(c.toArray(), [.6, -.35 + rnd(i, 5) * .6, (rnd(i, 6) - .5) * 2.2], .05 + .06 * rnd(i, 7), chest, i, .7); }
  // the collar, limp and spread open
  {
    const N = 13, prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.6, end = ease((Math.abs(u) - .55) / .45), co = Math.cos(a), si = Math.sin(a), wave = .006 * Math.sin(j * 2.3);
      const q = (rf, rw, y) => at(co * rf, y, si * rw + (rf > .11 ? Math.sign(si) * .025 * end : 0), chest);
      return [q(.09, .096, 1.515 - .02 * end), q(.098, .106, 1.556 - .035 * end + wave), q(.11, .118, 1.553 - .037 * end + wave), q(.136 + .012 * end, .158 - .02 * end, 1.5 - .06 * end + wave), q(.128 + .012 * end, .148 - .02 * end, 1.496 - .058 * end)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], m = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(m.x, 0, m.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k > 2 ? WINE : k === 0 ? RED2 : tartan(k === 1 ? 1 : 0, j % 4), k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)); b.quad(A[0], A[1], A[2], A[3], RED2, out); b.tri(A[0], A[3], A[4], RED2, out); }
  }
  for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + rnd(j) * .4, q = .075; stalk([Math.cos(a) * q, 1.53, Math.sin(a) * (q + .012)], [Math.cos(a), .55 + rnd(j, 5) * .5, Math.sin(a)], .06 + .055 * rnd(j, 6), chest, j + 40, .9); }

  // ---- overalls ----
  const OFF = [[.89, .015], [.95, .02], [1.01, .02], [1.07, .019], [1.12, .018], [1.145, .017], [1.147, .003]];
  const legRow = ([y, x, f, bk, w, q, z], S) => [y, x, f, bk, w, q === 0 ? one('thigh' + S) : q === 1 ? one('shin' + S) : mix('thigh' + S, 'shin' + S, q), z];
  const seam = b.pos.length, pants = trousers(b, { hips: [1.147, 1.145, 1.12, 1.07, 1.01, .98, .955, .93, .9], hip: (y) => { const [, cx, f, bk, w, sq] = row(TRUNK, y), off = row(OFF, y)[1]; return [y, cx, f + off, bk + off, w + off, sq]; }, seat, under: .066,
    hipPaint: (p, i) => i === 1 ? DENIM[2] : i === 2 ? DENIM[3] : denim(p, 1, 1), legPaint: (p, i, k) => i < 8 ? denim(p, 1, 1) : denim(p, i, k),
    leg: (s) => { const S = s > 0 ? 'R' : 'L'; return legFrom(LEG.map((r) => legRow(r, S)), .775, one('thigh' + S)); },
    shape: (p, r, a, s) => { const q = hang(r[0], a, s); p.x = r[1] + (p.x - r[1]) * q; p.z = s * r[6] + (p.z - s * r[6]) * q; } });
  // the seat sags too, pinched in wherever nothing fills it
  for (let i = seam; i < b.pos.length; i += 3) {
    const [x, y, z] = b.pos.slice(i, i + 3), a = Math.atan2(z, x), k = clamp((y - .77) / .08, 0, 1) * clamp((1.09 - y) / .07, 0, 1); if (k <= 0) continue;
    const q = 1 - k * .15 * Math.max(0, .15 + .6 * Math.sin(4 * a + 1 + 7 * y) + .5 * Math.sin(7 * a - 11 * y)); b.pos[i] = x * q; b.pos[i + 2] = z * q;
  }
  const on = (y, z, side, off) => (y < 1 && pants.on(y, z, side, off - .019)) || onTrunk(y, z, side, off);
  // cloth laid on him: rows of points already in place, `inner` the same tucked in behind
  const sheet = (P, I, paint, side, edge = DENIM[3]) => {
    const R = P.length - 1, n = P[0].length - 1, out = V(side, 0, 0);
    for (let i = 1; i <= R; i++) for (let j = 1; j <= n; j++) b.quad(P[i - 1][j - 1], P[i - 1][j], P[i][j], P[i][j - 1], paint(P[i][j], i, j), out);
    for (let i = 1; i <= R; i++) for (const [j, s] of [[0, -1], [n, 1]]) b.quad(P[i - 1][j], P[i][j], I[i][j], I[i - 1][j], edge, V(0, 0, s));
    for (let j = 1; j <= n; j++) for (const [i, s] of [[0, -1], [R, 1]]) b.quad(P[i][j - 1], P[i][j], I[i][j], I[i][j - 1], edge, V(0, s, 0));
  };
  const panel = (rows, side, off, paint, n = 6, z0 = 0) => { const lay = (d) => rows.map(([y, w]) => Array.from({ length: n + 1 }, (_, j) => on(y, z0 + w * (j / n * 2 - 1), side, d))); sheet(lay(off), lay(Math.max(.001, off - .014)), paint, side); };
  const stitch = (pts, side, off, w = .0028) => {
    const E = pts.map(([y, z], i) => { const [y0, z0] = pts[Math.max(0, i - 1)], [y1, z1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0) / w; return [1, -1].map((d) => on(y - d * (z1 - z0) / l, z + d * (y1 - y0) / l, side, off + .002)); });
    for (let i = 1; i < E.length; i++) b.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], THREAD, V(side, 0, 0));
  };
  // the bib: buttoned up on his right, the corner on his left fallen forward where the strap has come undone
  const TOP = 1.345, FOLD = [[TOP, -.012], [1.225, -.108]], topAt = (z) => z > FOLD[0][1] ? TOP : TOP + (FOLD[1][0] - TOP) * (z - FOLD[0][1]) / (FOLD[1][1] - FOLD[0][1]);
  const wideAt = (y) => .128 - .022 * clamp((y - 1.105) / .2, 0, 1);
  const bib = (d) => Array.from({ length: 8 }, (_, i) => Array.from({ length: 9 }, (_, j) => { const u = j / 8 * 2 - 1, z = u * .108, y = 1.105 + (topAt(z) - 1.105) * i / 7; return on(y, u * wideAt(y), 1, d + (u < 0 ? .012 * -u * (i / 7) : 0)); }));
  sheet(bib(.024), bib(.01), (p, i, j) => i === 7 ? DENIM[2] : denim(p, i, j), 1);
  {
    const [[ay, az], [by, bz]] = FOLD, dy = by - ay, dz = bz - az, k = 2 * (0 * dy + (bz - az) * dz) / (dy * dy + dz * dz), ty = ay + k * dy - 0, tz = az + k * dz - (bz - az);   // the corner, turned over the fold
    const A = on(ay, az, 1, .03), C = on(by, bz, 1, .04), M = on((ay + by) / 2, (az + bz) / 2, 1, .043), E = on(ty, tz, 1, .062);
    const under = denimAt(WORN); flat(A, M, E, under); flat(M, C, E, under);
    blob(E.x - .002, E.y + .016, E.z - .004, .006, .011, .011, E.s, BRASS, 8, 2);
  }
  panel([[1.165, .044], [1.18, .056], [1.225, .06], [1.265, .06]], 1, .036, denimAt(DENIM[2]), 5, .03);
  stitch([[1.262, -.054], [1.2, -.053], [1.175, -.042], [1.175, .042], [1.2, .053], [1.262, .054]].map(([y, z]) => [y, z + .03]), 1, .0375); stitch([[1.252, -.026], [1.252, .03], [1.252, .086]], 1, .0375);
  panel([[1.105, .13], [1.17, .108], [1.23, .082], [1.29, .058], [1.32, .052]], -1, .024, denim);
  const band = (pts, wide, paint, skinOf) => loft(pts.map((c, i) => {
    const d = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).setZ(0).normalize(), n = V(d.y, -d.x, 0); if (n.dot(V(c.x, .05, 0)) < 0) n.negate();
    return box(c, n.multiplyScalar(.0045), V(0, 0, wide), skinOf?.(i) ?? c.s);
  }), paint);
  const strapTone = (p, i, k) => denimAt(DENIM[fleck(i, k) < 5 ? 2 : 1])(p), over = (s) => [at(.066, 1.522, s * .115, chest), at(.012, 1.547, s * .117, chest), at(-.05, 1.54, s * .115, chest), ...[[1.49, .1], [1.44, .082], [1.38, .06], [1.31, .036]].map(([y, z]) => on(y, s * z, -1, .017 + (1.49 - y) * .04))];
  band([...[[1.32, .078], [1.38, .086], [1.435, .096], [1.485, .106]].map(([y, z]) => on(y, z, 1, .026 - (y - 1.32) * .05)), ...over(1)], .02, strapTone);
  { const q = on(1.325, .078, 1, .034); bar([[-.004, 0, .017, .024], [.002, 0, .017, .024], [.005, 0, .013, .02]], q.s, (p, i, k) => k % 3 ? BRASS : BRASS2, [q.x, q.y, q.z]); }
  band(over(-1), .02, strapTone);
  {   // the undone one: over the shoulder and hanging loose down his front, its buckle swinging at the end
    const s = one('tool'), P = [[.05, 1.532, -.115], [.105, 1.505, -.118], [.152, 1.45, -.132], [.176, 1.395, -.147], [.187, 1.34, -.158], [.183, 1.29, -.154], [.194, 1.245, -.164]].map((p, i) => at(...p, i === 0 ? chest : s));
    band(P, .02, strapTone);
    const [x, y, z] = [.196, 1.224, -.166]; rod([[x, y + .02, z - .024], [x, y + .02, z + .024], [x + .003, y - .022, z + .02], [x + .003, y - .022, z - .02], [x, y + .02, z - .024]], .0038, s, (p, i) => i % 2 ? BRASS : BRASS2, 4);
  }
  for (const s of [1, -1]) {
    for (const y of [1.092, 1.125]) blob(.02, y, s * (row(TRUNK, y)[4] + .021), .009, .009, .005, spine(y), BRASS, 6, 2);
    stitch([[1.1, s * .11], [1.065, s * .142], [1.02, s * .162]], 1, .025, .005);
    panel([[.914, .05], [.96, .057], [1.034, .06]], -1, .032, denimAt(DENIM[2]), 3, s * .09); stitch([[1.018, s * .09 - .054], [1.018, s * .09 + .054]], -1, .0335);
  }

  // ---- the patches: faded green on his right knee, blue and white plaid higher up on his left leg; both badly sewn ----
  const CHECK = [0, 1, 0, 2, 0, 1, 0, 2, 0];
  for (const [n, { s: side, y: y0, t: t0, turn }] of PATCHES.entries()) {
    const onLeg = (y, t, off) => { const [, x, f, , w, q, z] = row(LEG, y), v = Math.min(.95, (Math.abs(t) / w) ** (1 / .9)), co = Math.sqrt(1 - v * v) ** .9, k = hang(y, Math.asin(v) * Math.sign(t), side), S = side > 0 ? 'R' : 'L'; return at(x + co * f * k + off, y, side * (z + t * k * (1 + off / w)), mix('thigh' + S, 'shin' + S, q)); };
    const c = Math.cos(turn), s = Math.sin(turn), spot = (u, v, off) => onLeg(y0 + v * c + u * s, t0 + u * c - v * s, off), H = n ? [.058, .066] : [.064, .072], N = n ? 9 : 6;
    const lay = (off) => Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => { const u = j / N * 2 - 1, v = i / N * 2 - 1, lift = off > .005 && u > .6 && v < -.6 ? .012 : 0; return spot(u * H[0] + .004 * Math.sin(v * 5 + n), v * H[1] + .004 * Math.sin(u * 6 + n), off + lift); }));
    const cloth = n ? (i, j) => CLOTH[Math.min(4, CHECK[i - 1] + CHECK[j - 1])] : (i, j) => fleck(i, j) < 5 ? GREEN2 : GREEN;
    sheet(lay(.012), lay(.001), (p, i, j) => lerp3(cloth(i, j), MUD, clamp((patch(p, 5) - .5) * .5, 0, .3)), 1, n ? CLOTH[1] : GREEN2);
    let i = 0;
    for (const [ux, vy, nu, nv] of [[1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, 1, -1, 0]]) for (let j = 0; j < 6; j++, i++) {
      if (i === 8 + n || i === 20 - n * 6) continue;   // (come out)
      const e0 = i + n * 40, t = (j + .5) / 6 * 2 - 1 + (rnd(e0) - .5) * .12, slant = (rnd(e0, 1) - .5) * .016, e = [ux * t * H[0] + nu * H[0], vy * t * H[1] + nv * H[1]], inn = .011 + .006 * rnd(e0, 2), out = .011 + .007 * rnd(e0, 3);
      const p = spot(e[0] - nu * inn - ux * slant, e[1] - nv * inn - vy * slant, .0145), m = spot(e[0], e[1], .019), q = spot(e[0] + nu * out + ux * slant, e[1] + nv * out + vy * slant, .005), tone = n ? DARK : BONE;
      rod([p, m, q].map((v) => v.toArray()), .0026, p.s, () => tone, 3);
      if (i % 7 === 3) rod([q.toArray(), [q.x + .012, q.y - .014, q.z + .006 * (rnd(e0, 4) - .5)], [q.x + .008, q.y - .045, q.z + .02 * (rnd(e0, 5) - .5)]], .0018, q.s, () => tone, 3);   // a loose end
    }
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S, sd = s > 0 ? 0 : 500;
    // a frayed edge of cloth round (cx, cz) at height y, with dark inside it
    const fray = (cx, cy, cz, rx, rz, n, sk, tones, inside, seed) => {
      for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + .9) / n * TAU, am = (a0 + a1) / 2 + (rnd(k, seed) - .5) * .2, l = .01 + .03 * rnd(k, seed + 1) ** 2, q = (a, h, g = 1) => at(cx + Math.cos(a) * rx * g, cy - h, cz + Math.sin(a) * rz * g, sk); flat(q(a0, -.002), q(a1, -.002), q(am, l, 1.02), tones[k % tones.length]); }
      const c = at(cx, cy + .012, cz, sk); for (let k = 0; k < 10; k++) { const q = (j) => at(cx + Math.cos(j / 10 * TAU) * rx * .98, cy + .012, cz + Math.sin(j / 10 * TAU) * rz * .98, sk); b.tri(c, q(k), q(k + 1), inside, V(0, -1, 0)); }
    };
    // ---- sleeve, and the straw he has for a hand ----
    weave([[1.53, 0, .185, .03, .032, .04], [1.518, 0, .2, .052, .054, .056], [1.485, 0, .211, .066, .067, .061], [1.44, 0, .22, .069, .07, .061], [1.38, .003, .232, .067, .066, .06], [1.3, .004, .245, .066, .064, .059], [1.2, .002, .263, .065, .066, .06], [1.1, .008, .272, .066, .064, .06], [1.02, .013, .278, .062, .06, .057], [.975, .016, .281, .064, .062, .059]],
      (y) => { const k = clamp((1.275 - y) / .15, 0, 1); return k === 0 ? one(arm) : k === 1 ? one(fore) : mix(arm, fore, k); }, .098, 4, .95, s, 3 + s);
    fray(.016, .977, s * .281, .063, .059, 15, one(fore), [RED, WINE, RED2], DARK, 11 + sd);
    for (let j = 0; j < 30; j++) { const i = 100 + j + sd, a = rnd(i) * TAU, q = Math.sqrt(rnd(i, 1)) * .042; stalk([.016 + Math.cos(a) * q, 1, s * .281 + Math.sin(a) * q], [Math.cos(a) * q * 14, -1, Math.sin(a) * q * 14], .13 + .11 * rnd(i, 2), one(hand), i, .45, STRAW, .0046); }

    // ---- hem, straw, and a boot far too big for him ----
    const fz = s * .118, ft = one(foot), ankle = mix(shin, foot, .55);
    fray(.003, .247, s * .119, .12, .115, 18, one(shin), [DENIM[1], WORN, DENIM[2]], DARK, 21 + sd);
    for (let j = 0; j < 72; j++) {   // (bursting out all round: some up and out, most flopping down over the boot)
      const i = 200 + j + sd, a = j / 72 * TAU + (rnd(i) - .5) * .3, up = j % 3 === 0, q = up ? .066 : .088 + .02 * rnd(i, 8), c = Math.cos(a), n = Math.sin(a);
      stalk([c * q, up ? .225 : .262, fz + n * q], up ? [c * (.6 + rnd(i, 4)), .5 - .6 * rnd(i, 5), n * (.6 + rnd(i, 4))] : [c * (.25 + .5 * rnd(i, 4)), -1, n * (.25 + .5 * rnd(i, 4))], (up ? .08 : .1) + .07 * rnd(i, 6), up ? ankle : one(shin), i, .7, STRAW, .0054);
    }
    const hide = (p, i, k) => lerp3(HIDE[fleck(i, k) < 4 ? 1 : fleck(i, k) < 6 ? 2 : 0], MUD, clamp((.1 - p.y) * 3.2 * patch(p, 6) + (patch(p, 4) - .7) * .4, 0, .5));
    const cuff = (y, x, f, bk, w, sk, d = 0) => { const R = ring(y, x, fz, f, bk, w, sk, 14); R.pts.forEach((p, k) => { p.y += d * Math.sin(k * 1.9 + s); }); return R; };
    loft([cuff(.21, .002, .062, .066, .06, ankle), cuff(.249, .004, .08, .082, .076, ankle, .007), cuff(.252, .004, .087, .089, .083, ankle, .007), cuff(.17, .002, .079, .081, .073, ankle), cuff(.125, .004, .076, .077, .067, mix(shin, foot, .8)), cuff(.08, .01, .092, .09, .067, ft), cuff(.03, .008, .105, .096, .067, ft)], (p, i, k) => i < 3 ? HIDE[2] : hide(p, i, k), [true, false]);
    bar([[.03, .085, .054, .056], [.09, .078, .049, .063], [.145, .069, .043, .069], [.195, .065, .04, .069], [.232, .058, .031, .059], [.254, .052, .016, .038]], ft, hide, [0, 0, fz]);
    bar([[-.09, .016, .015, .042], [-.074, .016, .015, .064], [.03, .016, .015, .067], [.09, .016, .015, .068], [.145, .016, .015, .073], [.2, .016, .015, .073], [.236, .018, .014, .062], [.26, .021, .012, .038]], ft, (p, i, k) => fleck(i, k) < 3 ? HIDE[2] : SOLE, [0, 0, fz]);
    // the tongue flopped forward, laces every which way and trailing on the ground
    { const T = [[.07, .13, .034], [.096, .175, .045], [.116, .212, .05], [.143, .23, .046], [.168, .218, .036]].map(([x, y, w]) => [-1, 0, 1].map((k) => at(x - Math.abs(k) * .006, y, fz + k * w + s * .006, k ? ft : ft))); for (let i = 1; i < T.length; i++) for (const j of [0, 1]) { flat(T[i - 1][j], T[i - 1][j + 1], T[i][j + 1], HIDE[(i + j) % 3]); flat(T[i - 1][j], T[i][j + 1], T[i][j], HIDE[(i + j) % 3]); } }
    const lace = (pts, r = .0034) => rod(pts.map(([x, y, z]) => [x, y, fz + z]), r, ft, () => LACE, 3), up = (x) => .13 - Math.max(0, x - .09) * .28;
    for (let j = 0; j < 3; j++) { const x = .165 - j * .027; for (const d of [1, -1]) lace([[x, up(x) - .006, -d * .036], [x - .008, up(x - .008) + .008 + .006 * rnd(j, sd + d), .004 * d], [x - .024, up(x - .024) - .004, d * .036]]); }
    lace([[.088, .134, .036], [.098, .15, .062], [.11, .09, .084], [.128, .03, .092], [.16, .006, .104], [.205, .005, .092], [.235, .005, .116]]);
    lace([[.088, .134, -.036], [.108, .146, -.058], [.122, .085, -.079], [.12, .02, -.088], [.095, .005, -.104], [.06, .005, -.098]]);
    lace([[.1, .137, .02], [.122, .16, .045], [.142, .135, .05], [.125, .13, .015]]);
  }

  // ---- the head: a sack stuffed round, tied under the chin, its mouth tucked down into his collar ----
  const HEAD = [[1.505, .004, .07, .074, .088], [1.535, .004, .082, .084, .09], [1.556, .005, .066, .068, .068], [1.572, .006, .055, .057, .056], [1.588, .007, .062, .064, .062], [1.612, .01, .096, .096, .094], [1.645, .012, .127, .124, .124], [1.69, .014, .143, .142, .14], [1.735, .014, .147, .147, .145], [1.78, .012, .142, .144, .141], [1.82, .008, .124, .126, .123], [1.85, .004, .09, .09, .09], [1.865, .002, .04, .04, .04]];
  const neck = (y) => { const k = clamp((y - 1.535) / .06, 0, 1); return k === 0 ? chest : k === 1 ? hd : mix('chest', 'head', k); };
  const canvas = (tone) => (p) => lerp3(tone, GRIME, clamp(.75 * near(p, 0, 1.57, 0, .1) + .3 * (patch(p, 2) - .35) + .35 * near(p, .02, 1.66, -.14, .08) + .3 * near(p, .1, 1.79, .09, .07), 0, .7));
  loft(HEAD.map(([y, cx, f, bk, w]) => { const R = ring(y, cx, 0, f, bk, w, neck(y), 22), g = .16 * near(V(0, y, 0), 0, 1.568, 0, .085); R.pts.forEach((p, k) => { const m = 1 + g * (k % 2 ? 1 : -1) * (.6 + .5 * rnd(k)) + (y > 1.62 ? .022 * Math.sin(k * 1.3 + y * 40) : 0); p.x = cx + (p.x - cx) * m; p.z *= m; }); return R; }), (p, i, k) => canvas(SACK[fleck(i, k) % 3]), [false, true]);
  const onHead = (y, z, off) => { const [, cx, f, , w] = row(HEAD, y), co = Math.sqrt(1 - Math.min(.95, z / w) ** 2); return at(cx + co * f * 1.012 + off * Math.max(.5, co), y, z * (1 + off / w), hd); };
  const thread = (pts, r, tone, off = .003, n = 3) => rod(pts.map(([y, z, o = 0]) => onHead(y, z, off + o).toArray()), r, hd, () => tone, n);
  // eyes: two rounds of black cloth, no two alike, sewn on by hand
  for (const [y0, z0, r, n, seed] of [[1.733, .053, .0335, 13, 1], [1.727, -.056, .0265, 11, 5]]) {
    const E = Array.from({ length: n }, (_, k) => { const a = k / n * TAU, q = r * (.9 + .2 * rnd(k, seed)); return [y0 + Math.sin(a) * q, z0 + Math.cos(a) * q]; }), c = onHead(y0, z0, .008);
    for (let k = 0; k < n; k++) { const p = E[k], q = E[(k + 1) % n]; b.tri(c, onHead(...p, .0065), onHead(...q, .0065), k % 3 ? INK : INK2, V(1, 0, 0)); b.quad(onHead(...p, .0065), onHead(...q, .0065), onHead(...q, -.004), onHead(...p, -.004), INK2, V(0, (p[0] + q[0]) / 2 - y0, (p[1] + q[1]) / 2 - z0)); }
    for (let k = 0; k < 8; k++) { const a = (k + .4 * rnd(k, seed + 2)) / 8 * TAU, g = a + (rnd(k, seed + 3) - .5) * .3, o = r + .006 + .005 * rnd(k, seed + 4); thread([[y0 + Math.sin(a) * (r - .009), z0 + Math.cos(a) * (r - .009), .007], [y0 + Math.sin(g) * r * 1.02, z0 + Math.cos(g) * r * 1.02, .005], [y0 + Math.sin(g) * o, z0 + Math.cos(g) * o, -.002]], .0019, BONE); }
  }
  {   // a three-cornered nose, and a crooked smile in thick black thread
    const E = [[1.712, .002], [1.67, .0225], [1.673, -.021]], c = onHead(1.685, 0, .011);
    for (let k = 0; k < 3; k++) { const p = onHead(...E[k], .006), q = onHead(...E[(k + 1) % 3], .006), p0 = onHead(...E[k], -.004), q0 = onHead(...E[(k + 1) % 3], -.004); b.tri(c, p, q, INK2, V(1, 0, 0)); b.quad(p, q, q0, p0, INK, p.clone().add(q).multiplyScalar(.5).sub(c).setX(0)); }
    const smile = (u) => [1.621 + .043 * u * u + .004 * u, u * .083];
    thread(Array.from({ length: 13 }, (_, i) => smile(i / 6 - 1)), .0034, INK, .002, 4);
    for (let i = 0; i < 10; i++) { const u = (i + .5) / 5 - 1 + (rnd(i, 7) - .5) * .06, [y, z] = smile(u), h = .012 + .006 * rnd(i, 8), t = .5 * u + (rnd(i, 9) - .5) * .5; thread([[y - h * Math.cos(t), z + h * Math.sin(t)], [y, z, .004], [y + h * Math.cos(t), z - h * Math.sin(t)]], .0028, INK); }
  }
  // the rope: twice round, a lump of a knot, and two frayed ends
  for (const [y, r, d] of [[1.564, .066, .003], [1.58, .067, -.003]]) { const N = 16; rod(Array.from({ length: N + 1 }, (_, i) => { const a = i / N * TAU; return [.006 + Math.cos(a) * r, y + d * Math.sin(a * 2), Math.sin(a) * r]; }), .0098, mix('chest', 'head', .5), (p, i, k) => ROPE[(i + k) % 3], 5); }
  {
    const nk = mix('chest', 'head', .4); blob(.081, 1.571, .012, .015, .018, .019, nk, (p, i, k) => ROPE[(i + k) % 3], 7, 4);
    for (const [z, l, lean] of [[.024, .1, .03], [.0, .075, -.016]]) { const e = [.128, 1.565 - l, z + lean]; rod([[.085, 1.568, z], [.113, 1.555, z + lean * .4], e], [.0085, .0085, .009], nk, (p, i, k) => ROPE[(i * 2 + k) % 3], 5); for (let j = 0; j < 6; j++) stalk(e, [(rnd(j, 31) - .3) * .8, -1, (rnd(j, z * 100 + 5) - .5) * 1.4], .03 + .02 * rnd(j, 33), nk, j + 900, .4, ROPE, .0026); }
  }

  // ---- the hat: felt gone soft, the crown fallen in, a wide brim that sags and ripples ----
  const tip = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.09, 0, .13)), hat = (a, r, h) => { const v = V(Math.cos(a) * r, h, Math.sin(a) * r).applyMatrix4(tip); v.x += .004; v.y += 1.792; v.s = hd; return v; };
  const felt = (i, k) => HAT[fleck(i, k) < 3 ? 1 : fleck(i, k) < 5 ? 2 : fleck(i, k) > 9 ? 3 : 0], M = 28;
  {
    const CROWN = [[-.004, .15], [.034, .153], [.036, .15], [.075, .15], [.115, .141], [.15, .121], [.168, .088], [.158, .05], [.142, .012]];
    const R = CROWN.map(([h, r], i) => Array.from({ length: M }, (_, k) => { const a = k / M * TAU, v = hat(a, r * (1 + (i > 3 ? .035 * Math.sin(2 * a + 1) + .02 * Math.sin(5 * a + i) : 0)), h * (1 + (i > 3 ? .1 * Math.sin(a + 2.4) : 0))); v.x -= .16 * Math.max(0, h - .04); v.z += .1 * Math.max(0, h - .04); return v; }));
    for (let i = 1; i < R.length; i++) for (let k = 0; k < M; k++) { const j = (k + 1) % M, m = R[i][k].clone().add(R[i - 1][j]).multiplyScalar(.5); b.quad(R[i - 1][k], R[i - 1][j], R[i][j], R[i][k], i < 2 ? BAND : felt(i, k), i > 6 ? V(0, 1, 0) : V(m.x, .02, m.z)); }
    const t = R[R.length - 1], c = t.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / M); c.s = hd; for (let k = 0; k < M; k++) b.tri(c, t[k], t[(k + 1) % M], HAT[2], V(0, 1, 0));
    const rim = (d) => Array.from({ length: 5 }, (_, j) => Array.from({ length: M }, (_, k) => {
      const a = k / M * TAU, v = j / 4, torn = k === 9 ? .72 : k === 20 ? .85 : 1, out = .147 + v * (.172 + .014 * Math.sin(3 * a + 1) + .012 * (rnd(k, 3) - .5)) * (j > 2 ? torn : 1);
      return hat(a, out, d - .06 * v ** 1.7 + v * (.026 * Math.sin(2 * a + .9) + .02 * Math.sin(3 * a + 2.6) + .011 * Math.sin(5 * a)) + .035 * v * Math.max(0, Math.cos(a)));
    }));
    const U = rim(.004), D = rim(-.005);
    for (let k = 0; k < M; k++) { const j = (k + 1) % M; for (let i = 1; i < 5; i++) { b.quad(U[i - 1][k], U[i - 1][j], U[i][j], U[i][k], i === 4 && k % 3 ? HAT[3] : felt(i + 20, k), V(0, 1, 0)); b.quad(D[i - 1][k], D[i - 1][j], D[i][j], D[i][k], HAT[2], V(0, -1, 0)); } b.quad(U[4][k], U[4][j], D[4][j], D[4][k], HAT[3], V(U[4][k].x, 0, U[4][k].z)); }
  }
  for (let j = 0; j < 26; j++) { const a = .85 + (j + rnd(j, 41)) / 26 * (TAU - 1.7), c = Math.cos(a), s = Math.sin(a); stalk([c * .135, 1.785, s * .135], [c, -.5 - .7 * rnd(j, 42), s], .08 + .08 * rnd(j, 43), hd, j + 300, .8); }

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// ---- on his post ----
const LIFT = .34;   // his boots hang this far off the ground
const HANGING = { armR: [-1.42, 0], foreR: 0, handR: 0, armL: [1.42, 0], foreL: 0, chest: [0, 0, -.03], head: [.1, .16, -.13], hipsY: 0, step: 0, tool: .03, dip: LIFT, legs: { R: [.05, -.1, -.42], L: [-.02, -.13, -.5] } };
const STILL = { cycle: 0, w: 0, r: 0, alert: 0, still: 1, moving: 0, stride: { walk: 1, run: 1 } };
// him in his T-pose, post and all, as one shape that never moves
export function poledGeometry() {
  const man = scarecrowGeometry(), b = new Builder();
  bend({ geometry: man }, { skin: man.userData.skin, sk: BODY }, HANGING, STILL);
  for (const [k, a] of [['pos', man.attributes.position.array], ['col', man.attributes.color.array]]) for (const v of a) b[k].push(v);
  const wood = (p) => WOOD[Math.floor(rnd(Math.round(p.x * 60 + p.y * 9), Math.round(p.z * 60)) * 3)], Y = 1.465 + LIFT, X = -.178;
  tube(b, [[X - .01, -.25], [X, .5], [X + .004, 1.2], [X - .002, 1.62], [X, 2.02]].map(([x, y]) => V(x, y, .004 * Math.sin(y * 5))), { sides: 8, radius: (t, k) => .037 + .004 * Math.sin(k * 2.4 + t * 5), faceTone: wood, jag: (e, k) => k < 0 ? .015 : .02 * rnd(k, 3) });
  tube(b, [-.98, -.5, 0, .5, .98].map((z) => V(-.012, Y + .008 * Math.sin(z * 4), z)), { sides: 7, radius: (t, k) => .023 + .003 * Math.sin(k * 2 + t * 4), faceTone: wood, jag: (e, k) => k < 0 ? .012 : .018 * rnd(k, e + 5) });
  // roped to it round the middle and under the arms
  const { rod } = sculptor(b), twist = (p, i, k) => ROPE[(i + k) % 3];
  for (const [y, d] of [[1.128, .006], [1.15, -.006]]) rod(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU, c = Math.cos(a), [, cx, f, bk, w, sq] = row(TRUNK, y), z = pow(Math.sin(a), sq) * (w + .024); return [c < 0 && Math.abs(z) < .06 ? X - .048 : cx + pow(c, sq) * ((c > 0 ? f : bk) + .034), LIFT + y + d * Math.sin(a * 2), z]; }), .0095, 0, twist, 5);
  for (const s of [1, -1]) rod([[X - .044, Y - .1, -s * .03], [X - .05, Y - .02, 0], [X - .044, Y + .06, s * .03], [-.1, Y + .085, s * .1], [-.02, Y + .078, s * .15]], .009, 0, twist, 5);
  return b.geometry();
}

// ---- animation ----
export const STRIDE = { walk: 1.2, run: 2.5 };   // metres covered by one full cycle (two steps)

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1 }. There are no bones in him: whatever he does,
// his arms, head and loose strap arrive a moment after the rest of him.
export function poseScarecrow(m, u, { t, moving = 0, run = 0 }) {
  u.sk = BODY;
  const cycle = ((u.ph % 1) + 1) % 1, C = (d = 0, n = 1) => Math.cos(TAU * (cycle * n - d)), still = 1 - moving, w = moving * (1 - run), r = moving * run;
  const sway = Math.sin(t * 1.1), slow = Math.sin(t * .63 + 1), nod = Math.sin(t * 1.1 - .9), jolt = Math.max(0, Math.sin(t * .71)) ** 24 * Math.sin(t * 34);   // (now and then a shudder runs through the straw)
  bend(m, u, {
    armR: [-(still * (.3 + .07 * sway + .1 * jolt) + w * (.42 + .1 * C(.1, 2)) + r * (1.25 + .38 * C(.12, 2))), still * (.12 + .06 * slow) + w * (.35 - .5 * C(.08)) + r * (-.35 - .5 * C(.1))],
    foreR: still * (.28 + .08 * nod) + w * (.45 - .3 * C(.18)) + r * (.55 - .5 * C(.24)), handR: still * .1 * nod + w * -.25 * C(.3) + r * -.4 * C(.36),
    armL: [still * (.36 - .07 * sway - .1 * jolt) + w * (.42 + .1 * C(.1, 2)) + r * (1.25 + .38 * C(.16, 2)), still * (.02 - .06 * slow) + w * (.35 + .5 * C(.08)) + r * (-.35 + .5 * C(.1))],
    foreL: still * (.2 - .08 * nod) + w * (.45 + .3 * C(.18)) + r * (.55 + .5 * C(.24)),
    chest: [still * (.05 * sway + .02 * jolt) + w * .1 * C(.2) + r * .09 * C(.2), -(w * .16 + r * .26) * C(), still * (-.05 + .025 * slow) - w * .1 - r * .26],
    head: [still * (.14 * nod - .05 * jolt) + w * -.2 * C(.32) + r * -.2 * C(.34), still * .35 * slow + w * .1 * C() + r * .18 * C(), still * -.08 + w * (-.02 + .07 * C(.3, 2)) + r * (.2 + .13 * C(.3, 2))],
    hipsY: (w * .16 + r * .2) * C(), step: .35 * still, tool: still * .06 * nod + w * (.16 + .2 * C(.25, 2)) + r * (.55 + .4 * C(.3, 2)),
  }, { cycle, w, r, alert: 0, still, moving, stride: STRIDE });
}
