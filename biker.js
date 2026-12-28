// The biker gang (the first of three): long brown hair swept back to his shoulders, dark sunglasses, a great bushy moustache, a black paisley
// kerchief round his neck, a blue and black checkered shirt, a faded, dirty denim vest worn open, with a big patch on the back, worn jeans over black cowboy boots.
// His shape and his standing, walking and running, on the same skeleton as the Roughneck's (people.js). What he does in the game: moveBiker in main.js.
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, bend, tailor, trousers, legFrom, seatShare } from './people.js';
import * as THREE from 'three';
import { GRIPS, PEGS } from './choppers.js';

const JEAN = [0x233149, 0x1f2b42, 0x1a253a, 0x131b2b].map(hue);
const [FADE, WHITE, DIRT, OIL, STITCH, RIVET] = [0x506480, 0x8494a8, 0x4a3f33, 0x17161a, 0x8a6a40, 0x7d5f40].map(hue);
const VEST = [0x3a5470, 0x334b65, 0x2b4057, 0x1a2736].map(hue);
const [VFADE, VDIRT, FRAY, THREAD, STUD, STUD2] = [0x8a9fab, 0x6f6249, 0x93a0a3, 0x56626a, 0xb3b6b8, 0x85898c].map(hue);
const CHECK = [[0x2456a6, 0x204d97], [0x173562, 0x152f58], [0x141519, 0x1a1c21]].map((l) => l.map(hue));
const [HEM, BUTTON] = [0x10203c, 0xcfd3d6].map(hue);
const [BELT, BELT2, SILVER, SILVER2, TARNISH, INKED] = [0x191719, 0x272426, 0xc9c8c0, 0x97948a, 0x38352f, 0x0d0d0f].map(hue);
const [BOOT, BOOT2, SHINE, SOLE, WELT] = [0x1a191b, 0x222124, 0x37363a, 0x0e0d0d, 0x4a3b2c].map(hue);
const [SKIN, RUDDY, TAN, GRIME] = [0xd6a681, 0xc8916c, 0xbb8662, 0x7d5c46].map(hue);
const HAIR = [0x7d5733, 0x8b643d, 0xa67c4e, 0x5c3d24].map(hue);
const [FRAME, FRAME2, LENS, GLINT] = [0x0b0b0c, 0x1b1b1e, 0x15181c, 0x4b5661].map(hue);
const [CLOTH, CLOTH2, CLOTH3, PRINT, PRINT2] = [0x151517, 0x1c1c1f, 0x0f0f11, 0xc9c5ba, 0x8b8880].map(hue);
const RED = hue(0x9c2b28);
export const PATCH = { tone: 0xd8d0bb, y: 1.265, high: .118, wide: .13 };   // the patch on his back: its cloth, its middle, half its height and width (blank until its design is chosen)

// well-worn denim: the thighs, knees and seat gone pale, oil wiped on the thighs, dirt coming up from the hems
const denimAt = (tone) => (p) => {
  const z = Math.sign(p.z), d = .5 * patch(p, 3) + .35 * patch(V(p.x * 1.7, p.y * 1.6, p.z * 1.7), 8);
  const pale = 1.05 * near(p, .13, .74, z * .11, .2) + 1.15 * near(p, .12, .5, z * .1, .13) + .8 * near(p, -.14, .9, z * .09, .13) + .4 * near(p, .1, .3, z * .1, .16);
  return lerp3(lerp3(lerp3(tone, FADE, clamp(pale * .8 + (d - .55) * .5, 0, .72)), OIL, clamp(.9 * near(p, .1, .83, z * .17, .1) + (d - .62) * 1.2, 0, .55)), DIRT, clamp((.36 - p.y) * 2.2 + (d - .5) * .5, 0, .72));
};
const worn = (k) => (p) => lerp3(denimAt(JEAN[0])(p), WHITE, k);
const denim = (p, i, k) => denimAt(JEAN[fleck(i, k) < 4 ? 1 : 0]);
// the vest: darker, faded along the shoulders, grubby down the front and round the bottom
const vestAt = (tone) => (p) => {
  const d = .5 * patch(p, 5) + .5 * patch(V(p.x * 1.8, p.y * 1.5, p.z * 1.8), 2), z = Math.abs(p.z), streak = .5 + .5 * Math.sin(p.z * 95 + 3 * Math.sin(p.y * 9)) * Math.sin(p.y * 17 + p.z * 11);
  const rub = p.x > 0 ? 1 - ease((z - gapAt(p.y)) / .03) : 0, bare = Math.max(near(p, .15, 1.2, .14, .06), near(p, .14, 1.06, -.13, .07), near(p, -.13, 1.1, .1, .08), near(p, -.1, 1.45, -.12, .1));   // rubbed pale down its front edges, and worn thin in places
  return lerp3(lerp3(tone, VFADE, clamp((p.y - 1.42) * 5 + (d - .5) * .9 + .3 * streak + .45 * rub + .7 * bare, .08, .82)), VDIRT, clamp((1.12 - p.y) * 1.7 + (d - .42) * 1.5 + .2 * streak - .05, .03, .58));
};
const pucker = (k) => (p) => lerp3(vestAt(VEST[1])(p), VFADE, k % 2 ? .5 : .12);   // a seam: the cloth drawn up along it, rubbed pale on the ridges
const flannel = (p, i, k) => CHECK[(i & 1) + (k & 1)][fleck(i, k) < 5 ? 1 : 0];   // buffalo check, like the Bumpkin's: blue, black, and the dark blue where they cross

// his trunk, seat to neck, the Roughneck's build: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .114, .12, .184, .88], [.89, .004, .124, .14, .195, .86], [.95, .002, .122, .144, .19, .84], [1.01, .001, .12, .132, .179, .82], [1.06, .002, .12, .122, .172, .82],
  [1.085, .003, .128, .126, .178, .82], [1.14, .004, .13, .126, .18, .82], [1.22, .006, .136, .13, .19, .82], [1.3, .008, .153, .138, .21, .82], [1.37, .008, .162, .146, .224, .82], [1.43, .004, .148, .146, .226, .82],
  [1.485, 0, .118, .132, .214, .84], [1.527, 0, .092, .106, .182, .9], [1.556, .002, .07, .08, .098, 1],
];
export const rowOf = (T, y) => { let i = 1; while (i < T.length - 1 && T[i][0] < y) i++; const A = T[i - 1], C = T[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
const row = (y) => rowOf(TRUNK, y);
// the vest over it, hanging a little clear of him at the bottom: the same rows
const OVER = [.9, .925, .985, 1.03, 1.075, 1.12, 1.165, 1.21, 1.255, 1.3, 1.345, 1.39, 1.43, 1.468, 1.5, 1.527, 1.549].map((y) => {
  const [, cx, f, bk, w, sq] = row(y), o = .013 + .021 * ease((1.2 - y) / .2), wide = Math.max(w, .197 * ease((1.52 - y) / .1)); return [y, cx, f + o + .003, bk + o, wide + o, sq];
});
const gapAt = (y) => .05 + .042 * ease((1.42 - y) / .45) + .012 * ease((y - 1.44) / .08);   // half the width the vest hangs open
export const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
export const seatAt = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };
export const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
export const pow = (v, q) => Math.sign(v) * Math.abs(v) ** q;

// ---- what the whole gang shares ----
export const stitcher = (b, on) => (pts, side, off, tone, wide = .0026) => {   // a line through points [y, z, extra stand-off]
  const E = pts.map(([y, z, o = 0], i) => {
    const [y0, z0] = pts[Math.max(0, i - 1)], [y1, z1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0) / wide;
    return [1, -1].map((d) => on(y - d * (z1 - z0) / l, z + d * (y1 - y0) / l, side, off + o + .003));
  });
  for (let i = 1; i < E.length; i++) b.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], tone, V(side, 0, 0));
};
// the patch across a back, laid on `coat` (its tailor())
export function backPatch(coat, sew, edge) {
  const { y: Y, high: H, wide: W } = PATCH, tone = hue(PATCH.tone), dull = hue(0x9c9078), face = (p, i, j) => (q) => lerp3(tone, dull, clamp((patch(q, 4) - .55) * 1.1 + .5 * ease((Math.hypot((q.y - Y) / H, q.z / W) - .8) / .5), 0, .6));
  const n = 8, rows = (k) => Array.from({ length: 9 }, (_, i) => { const v = i / 4 - 1, w = W * k * (Math.abs(v) > .99 ? .86 : 1); return [Y + v * H * k, -w, w]; });
  coat.panel(rows(1.07).map(([y, a, c]) => [y, a, c]), -1, .006, () => edge, n);
  coat.panel(rows(.97), -1, .0105, face, n);
  const e = .9; sew([[-1, -.8], [-1, 0], [-1, .8], [-.8, 1], [0, 1], [.8, 1], [1, .8], [1, 0], [1, -.8], [.8, -1], [0, -1], [-.8, -1], [-1, -.8]].flatMap(([v, u], i, l) => { const q = l[i + 1]; return q ? [0, .5].map((k) => [Y + (v + (q[0] - v) * k) * H * e, (u + (q[1] - u) * k) * W * e]) : [[Y + v * H * e, u * W * e]]; }), -1, .011, dull, .0024);
}
export function cowboyBoot({ ring, loft, bar, rod }, s) {
  const S = s > 0 ? 'R' : 'L', shin = 'shin' + S, foot = 'foot' + S;
  // ---- cowboy boot: a black shaft up inside the jeans, a long pointed toe, a stacked heel raked in under it ----
  const fz = s * .108, fs = one(foot), hide = (p, i, k) => p.x > .13 && k > 1 && k < 4 ? SHINE : fleck(i, k) < 4 ? BOOT2 : BOOT;
  loft([ring(.2, 0, fz, .056, .06, .054, mix(shin, foot, .3), 12), ring(.13, .001, fz, .058, .062, .052, mix(shin, foot, .75), 12), ring(.09, .004, fz, .07, .069, .05, fs, 12), ring(.05, .002, fz, .078, .072, .048, fs, 12)], hide, [false, false]);
  const tips = (rows, tone) => bar(rows, fs, tone, [0, 0, fz]);
  tips([[-.074, .06, .028, .032], [-.05, .066, .038, .043], [.02, .074, .05, .045], [.07, .067, .047, .049], [.115, .054, .038, .051], [.155, .044, .029, .045], [.195, .037, .021, .031], [.228, .033, .014, .017], [.244, .031, .008, .008]], hide);
  tips([[-.08, .0405, .0045, .033], [-.05, .0405, .0045, .047], [0, .036, .0045, .047], [.05, .0215, .0045, .052], [.1, .0155, .0045, .0555], [.15, .0155, .0045, .05], [.2, .0165, .0045, .0335], [.235, .0185, .0045, .019], [.253, .0205, .004, .008]], () => WELT);
  tips([[-.076, .0335, .0035, .031], [-.05, .0335, .0035, .044], [0, .029, .0035, .043], [.05, .0125, .0055, .049], [.1, .006, .006, .0525], [.15, .006, .006, .047], [.2, .008, .0055, .031], [.232, .0115, .005, .0165]], () => SOLE);
  { const H = (y, x0, x1, w) => ({ c: at((x0 + x1) / 2, y, fz, fs), pts: [[x1, w], [x0 + .014, w], [x0, w * .55], [x0, -w * .55], [x0 + .014, -w], [x1, -w]].map(([x, z]) => at(x, y, fz + z, fs)) }); loft([H(0, -.06, -.008, .031), H(.012, -.064, -.007, .033), H(.032, -.073, -.004, .038)], (p, i) => i === 1 ? SOLE : BOOT2); }
  // two rows of stitching over the instep and a crease across the vamp
  for (const x of [.128, .146]) rod([[x, .02 + .052 - (x - .12) * .15, fz - .04], [x + .012, .088 - (x - .115) * .28, fz - .02], [x + .02, .09 - (x - .115) * .3, fz], [x + .012, .088 - (x - .115) * .28, fz + .02], [x, .072 - (x - .12) * .15, fz + .04]], .0022, fs, () => SHINE, 3);
}
// a weathered fist, `dz` further out from his side
export function fist({ ring, loft, rod }, s, dz = 0) {
  const S = s > 0 ? 'R' : 'L', fore = 'fore' + S, hand = 'hand' + S, A = (y, x, f, bk, z, w, sk) => ring(y, x, s * (z + dz), f, bk, w, sk, 12, .95);
  loft([
    A(1.0, .015, .036, .034, .28, .031, one(fore)), A(.955, .018, .034, .032, .283, .029, mix(fore, hand, .5)), A(.925, .026, .042, .038, .293, .026, one(hand)), A(.89, .036, .05, .044, .305, .022, one(hand)), A(.866, .038, .044, .04, .306, .018, one(hand)),
  ], (p, i, k) => fleck(i, k) < 4 ? RUDDY : TAN, [false, false]);
  const finger = (pts, r) => rod(pts.map(([x, y, z]) => [x, y, s * (z + dz)]), r, one(hand), (p, i, k) => i === 1 ? RUDDY : fleck(i, k) < 3 ? GRIME : TAN);
  for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .0215; finger([[x, .872, .31], [x, .85, .295], [x, .853, .266], [x, .886, .255]], .0108 - (j === 3 ? .0015 : 0)); }
  finger([[.05, .925, .286], [.08, .912, .272], [.082, .897, .258], [.066, .886, .251]], .0118);
}

export function bikerGeometry() {
  let pants = null;
  const b = new Skinned(), tools = sculptor(b), { ring, loft, blob, bar, rod } = tools, hd = one('head'), chest = one('chest');
  const { on, panel } = tailor(b, TRUNK, seatAt, JEAN[3], () => pants), vest = tailor(b, OVER, seatAt, VEST[3]);
  const stitch = stitcher(b, on), sew = (pts, side, off, tone, wide = .0014) => stitcher(b, vest.on)(pts, side, off, tone, wide);

  // ---- jeans, loose over the boots: thigh, bagged knee, a hem that widens and breaks on the instep ----
  const legRows = (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, L = (y, x, f, bk, w, sk, z = .102) => [y, x, f, bk, w, sk, z]; return legFrom([
    L(.81, .004, .117, .131, .099, one(thigh), .107), L(.7, .006, .103, .11, .091, one(thigh), .105),
    L(.6, .007, .093, .095, .084, mix(thigh, shin, .15)), L(.555, .012, .095, .087, .083, mix(thigh, shin, .35)), L(.515, .014, .094, .082, .082, mix(thigh, shin, .55)), L(.465, .007, .086, .087, .08, mix(thigh, shin, .85)),
    L(.38, 0, .08, .092, .079, one(shin), .103), L(.28, 0, .08, .091, .079, one(shin), .106), L(.21, .003, .083, .091, .081, one(shin), .108), L(.165, .006, .09, .094, .084, mix(shin, foot, .1), .109), L(.128, .01, .096, .096, .087, mix(shin, foot, .25), .109), L(.105, .012, .097, .097, .088, mix(shin, foot, .35), .109), L(.118, .012, .078, .078, .07, mix(shin, foot, .35), .109),
  ], .775, one(thigh)); };
  pants = trousers(b, { hips: [1.04, 1.01, .98, .955, .93, .9], hip: row, seat: seatAt, under: .065, cap: true, hipPaint: (p) => denim(p, 1, 1), legPaint: (p, i, k, n, s) => i >= 18 ? JEAN[3] : i < 8 ? denim(p, 1, 1) : denim(p, i + (s > 0 ? 3 : 8), k), leg: legRows });
  // fade lines: whiskers fanning out from the crotch across each thigh, creases worn pale behind and round the knee, and a frayed white hem
  for (const s of [1, -1]) {
    for (const [y0, z0, y1, z1, w] of [[.9, .03, .925, .15, .005], [.872, .034, .893, .165, .0065], [.845, .04, .855, .165, .007], [.818, .045, .815, .16, .006], [.79, .055, .775, .145, .005]])
      stitch([0, .25, .5, .75, 1].map((k) => [y0 + (y1 - y0) * k - .008 * Math.sin(k * Math.PI), s * (z0 + (z1 - z0) * k)]), 1, .001, worn(.34), w * .75);
    const rows = legRows(s), P = rows.map((r) => pants.round(r, s)), N = P[0].length;
    const leg = (y, j, off) => { let i = 1; while (i < rows.length - 2 && rows[i][0] > y) i++; const k = clamp((rows[i - 1][0] - y) / (rows[i - 1][0] - rows[i][0]), 0, 1), j0 = Math.floor(j), g = j - j0, q = (R) => R[(j0 + N) % N].clone().lerp(R[(j0 + 1 + N) % N], g), v = q(P[i - 1]).lerp(q(P[i]), k), c = V(rows[i][1], v.y, s * rows[i][6]);
      v.add(v.clone().sub(c).setY(0).normalize().multiplyScalar(off)); v.s = k < .5 ? rows[i - 1][5] : rows[i][5]; return v; };
    const crease = (pts, w, tone) => { for (let i = 1; i < pts.length; i++) { const e = (q) => (i - 1 + q === 0 || i - 1 + q === pts.length - 1 ? .15 : 1) * w / 2, c = (q, d) => leg(pts[i - 1 + q][0] + d * e(q), pts[i - 1 + q][1], .003), A = c(0, -1), C = c(1, -1), D = c(1, 1), E = c(0, 1); b.quad(A, C, D, E, tone, A.clone().add(D).multiplyScalar(.5).sub(V(0, A.y, s * .103))); } };
    // (corner 3 to 4 faces forward, 10 to 11 back)
    for (const [y, j, r, sl, w] of [[.6, 4, 2.6, .012, .006], [.572, 3.6, 2.2, -.01, .007], [.47, 3.6, 2.6, .012, .007], [.44, 4, 2, -.012, .006], [.56, 10.4, 2.4, .016, .008], [.53, 10.2, 2.6, -.014, .009], [.5, 10.5, 2.5, .014, .009], [.47, 10.2, 2.2, -.012, .007], [.235, 4, 2.2, .012, .006], [.2, 3.6, 2.4, -.01, .007], [.215, 10.4, 2.2, .012, .007]])
      crease([-1, -.5, 0, .5, 1].map((u) => [y + sl * u + .006 * (1 - u * u), j + r * u]), w * .8, worn(y < .3 ? .2 : .32));
    for (let j = 0; j < N; j++) for (const q of [0, .5]) { const h = hash(j * 2 + q * 2, s), A = leg(.114, j + q, .002), C = leg(.114, j + q + .45, .002), D = leg(.103 - .012 * h, j + q + .22, .003); b.tri(A, C, D, lerp3(FADE, DIRT, .35 + .4 * h), A.clone().sub(V(.01, A.y, s * .109))); }
  }
  // the fly, curved front pockets; behind, a yoke and two patch pockets, the right one worn pale by a wallet
  stitch([[.995, .02], [.93, .02], [.9, .014], [.882, .002]], 1, .002, STITCH);
  for (const s of [1, -1]) {
    for (const o of [0, .009]) stitch([[.998, s * (.075 + o * .7)], [.975, s * (.082 + o * .6)], [.952, s * (.102 + o * .3)], [.94 - o, s * .13], [.936 - o, s * .152]], 1, .002, STITCH);
    for (const [y, z] of [[.992, .068], [.93, .158]]) { const c = on(y, s * z, 1, .003); blob(c.x, c.y, c.z, .004, .005, .005, c.s, RIVET, 6, 2); }
    const z = s * .088;
    panel([[.876, z - .01, z + .01], [.889, z - .046, z + .046], [.905, z - .048, z + .048], [.921, z - .05, z + .05], [.942, z - .052, z + .052], [.962, z - .053, z + .053]], -1, .014, (p, i, j) => s > 0 && i > 1 && j > 1 && j < 4 ? lerp3(FADE, JEAN[0], .3) : denimAt(JEAN[(i + j) % 3 ? 1 : 2]), 4);
    stitch([[.955, z - .046], [.921, z - .043], [.893, z - .039], [.883, z], [.893, z + .039], [.921, z + .043], [.955, z + .046]], -1, .017, STITCH);
  }

  // ---- the shirt, tucked in: its check, the button band and two pockets, mostly under the vest ----
  loft([1.04, 1.062, 1.085, 1.125, 1.165, 1.205, 1.245, 1.285, 1.325, 1.365, 1.405, 1.443, 1.485, 1.527, 1.556].map((y) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f, bk, w, boneAt(y), 28, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; }), flannel, [false, true]);
  panel(Array.from({ length: 10 }, (_, i) => [1.07 + i * .0445, -.019, .019]), 1, .007, (p, i) => CHECK[i & 1 ? 1 : 0][0], 2);
  for (let i = 0; i < 6; i++) { const c = on(1.1 + i * .072, 0, 1, .0085); blob(c.x, c.y, c.z, .0045, .0075, .0075, c.s, BUTTON, 8, 2); }

  // ---- the vest: one skin from its right front edge round the back to its left, open down the middle ----
  {
    const N = 40, gap = gapAt;
    const P = (y, k, d = 0) => { const [, cx, f, bk, w, sq] = rowOf(OVER, y), a0 = Math.asin((gap(y) / w) ** (1 / sq)), a = a0 + (TAU - 2 * a0) * k / N, co = Math.cos(a), si = Math.sin(a), z = pow(si, sq) * (w - d); const x = cx + pow(co, sq) * ((co > 0 ? f : bk) - d); return at(x, y, z, seatAt(y, z, x)); };
    const ys = OVER.slice(1).map((r) => r[0]), G = ys.map((y) => Array.from({ length: N + 1 }, (_, k) => P(y, k)));
    for (let i = 1; i < ys.length; i++) for (let k = 1; k <= N; k++) { const A = G[i - 1][k - 1], C = G[i][k]; b.quad(A, G[i - 1][k], C, G[i][k - 1], i === 1 || k === 1 || k === N ? pucker(i + k) : vestAt(VEST[fleck(i, k) < 4 ? 1 : 0]), V(A.x + C.x, 0, A.z + C.z)); }
    // its turned-in edges: down both fronts and round the bottom
    for (let i = 1; i < ys.length; i++) for (const [k, s] of [[0, -1], [N, 1]]) { const d = Math.min(.012, .012), A = P(ys[i - 1], k, d), C = P(ys[i], k, d); b.quad(G[i - 1][k], G[i][k], C, A, VEST[3], V(.3, 0, s)); }
    for (let k = 1; k <= N; k++) { const A = P(ys[0], k - 1, .012), C = P(ys[0], k, .012), D = P(ys[1], k, .015), E = P(ys[1], k - 1, .015); b.quad(G[0][k - 1], G[0][k], C, A, VEST[3], V(0, -1, 0)); b.quad(A, C, D, E, VEST[3], V(-A.x, 0, -A.z)); }
    // one line of stitching runs all the way round above the hem
    for (let k = 1; k <= N; k++) if (hash(k, 3) > .12) b.quad(P(.966, k - 1, -.002), P(.966, k, -.002), P(.9685, k, -.002), P(.9685, k - 1, -.002), THREAD, V(G[0][k].x, 0, G[0][k].z));
    // stitching, gone dull: beside the opening, round the bottom, the yoke; steel buttons down one side and their holes down the other
    for (const s of [1, -1]) {
      sew(ys.slice(0, 15).map((y) => [y, s * (gap(y) + .034)]), 1, .001, THREAD);
      for (let i = 0; i < 6; i++) { const y = .985 + i * .083, c = vest.on(y, s * (gap(y) + .021), 1, .002); if (s > 0) { blob(c.x, c.y, c.z, .005, .0085, .0085, c.s, STUD, 8, 2); blob(c.x + .004, c.y, c.z, .003, .004, .004, c.s, STUD2, 6, 2); } else sew([[y, s * (gap(y) + .013)], [y, s * (gap(y) + .029)]], 1, .001, VEST[3], .006); }
      sew([[1.376, .058], [1.376, .1], [1.376, .15], [1.38, .19]].map(([y, z]) => [y, s * z]), 1, .001, THREAD);   // the yoke
      vest.panel([[1.045, s * .15, s * .163], [1.08, s * .144, s * .157], [1.12, s * .137, s * .15], [1.16, s * .13, s * .143]], 1, .007, (p, i, j) => pucker(i + j)(p), 2);   // a slanted pocket for his hand
      sew([[1.4, .15], [1.25, .155], [1.1, .15], [.99, .15]].map(([y, w]) => [y, s * w]), -1, .001, THREAD);
      // a chest pocket each side, with a pointed flap and a steel button
      const z = s * .125;
      vest.panel([[1.246, z - .012, z + .012], [1.263, z - .036, z + .036], [1.298, z - .038, z + .038], [1.338, z - .038, z + .038]], 1, .008, (p, i, j) => vestAt(VEST[(i + j) % 3 ? 1 : 2])(p), 3);
      vest.panel([[1.314, z - .008, z + .008], [1.333, z - .041, z + .041], [1.36, z - .042, z + .042], [1.37, z - .042, z + .042]], 1, .017, (p, i, j) => i === 2 ? vestAt(VEST[0])(p) : pucker(i + j)(p), 6);
      sew([[1.364, z - .037], [1.336, z - .036], [1.321, z], [1.336, z + .036], [1.364, z + .037]], 1, .0175, THREAD);
      const c = vest.on(1.333, z, 1, .019); blob(c.x, c.y, c.z, .005, .0075, .0075, c.s, STUD, 8, 2);
    }
    sew(Array.from({ length: 13 }, (_, i) => [1.402 + .032 * Math.abs(i / 6 - 1), -.18 + i * .03]), -1, .001, THREAD);   // and one across his back, to a point in the middle
    // threads working loose along the bottom
    for (let k = 0; k < N * 2; k++) { const h = hash(k, 7); if (h < .7) continue; const A = P(ys[0], k / 2, -.001), C = P(ys[0], k / 2 + .4, -.001), D = P(ys[0], k / 2 + .2, 0); D.y -= .002 + .009 * h * h; b.tri(A, C, D, h > .55 ? FRAY : VFADE, V(A.x, 0, A.z)); }
  }
  // ---- the patch across his back, blank for now: heavy cream cloth with a black border and a line of stitching, grubby at the edges ----
  backPatch(vest, sew, VEST[3]);
  // ---- two collars: the shirt's, and the vest's own worn denim one round it, stopping short in front so the shirt's points show ----
  for (const [span, o, low, tones] of [[2.86, 0, 0, (j, k) => k === 3 || k === 0 ? HEM : CHECK[(j & 1) + (k & 1)][0]], [2.56, .021, -.009, (j, k) => k === 3 ? VEST[3] : k === 1 ? pucker(j) : vestAt(VEST[k ? 0 : 2])]]) {
    const N = 23, prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * span, end = ease((Math.abs(u) - .55) / .45), tip = clamp((Math.abs(u) - .74) / .26, 0, 1), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y, z = 0) => at((co > 0 ? .004 : -.004) + co * (rf + o), y + low, si * (rw + o) + Math.sign(si) * z, chest), big = o ? 1 : 0;
      if (!o) { const e2 = ease((Math.abs(u) - .9) / .1); return [q(.076, .078, 1.54 - .02 * end), q(.081, .085, 1.606 - .04 * end), q(.088, .092, 1.603 - .042 * end), q(.094 + .024 * e2, .097, 1.58 - .045 * end - .02 * e2), q(.088 + .024 * e2, .091, 1.576 - .045 * end - .018 * e2)]; }   // (small enough to sit inside the vest's)
      return [q(.078, .08, 1.54 - .02 * end), q(.083, .087, 1.606 - .04 * end), q(.094 + .008 * end, .1, 1.603 - .042 * end), q(.128 + (.044 + .012 * big) * end, .136 + .02 * big, 1.557 - .045 * end - (.035 + .012 * big) * tip, (.008 + .042 * big) * tip), q(.118 + (.044 + .012 * big) * end, .125 + .02 * big, 1.552 - .045 * end - (.031 + .012 * big) * tip, (.002 + .042 * big) * tip)];
    });
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) { const A = prof[j - 1], C = prof[j], mid = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(mid.x, 0, mid.z).normalize(); b.quad(A[k], C[k], C[k + 1], A[k + 1], tones(j, k), k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0)); }
    for (const j of [0, N - 1]) { const A = prof[j], out = V(1, 0, -Math.sign(A[2].z)), tone = o ? VEST[2] : HEM; b.quad(A[0], A[1], A[2], A[3], tone, out); b.tri(A[0], A[3], A[4], tone, out); }
  }
  // ---- a black belt with a panther on its buckle ----
  const waist = mix('hips', 'chest', .3);
  loft([ring(1.006, .002, 0, .122, .132, .18, waist, 20, .82), ring(1.009, .002, 0, .131, .141, .189, waist, 20, .82), ring(1.055, .002, 0, .131, .137, .185, waist, 20, .82), ring(1.058, .002, 0, .12, .126, .174, waist, 20, .82)], (p, i, k) => i === 2 ? BELT2 : BELT, [false, false]);
  // the buckle: a tarnished silver oval with a corded rim, and a prowling panther standing up from the disc
  {
    const Y = 1.031, W = .055, H = .036, n = 28, dull = (k) => (p) => lerp3(SILVER2, TARNISH, clamp(k + .75 * (patch(V(p.x * 2, p.y * 5, p.z * 5), 4) - .45), 0, .9));
    const R = (x, k) => ({ c: at(x, Y, 0, waist), pts: Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * TAU; return at(x, Y + Math.sin(a) * (H - (1 - k) * W), -Math.cos(a) * W * k, waist); }) });
    loft([R(.129, 1), R(.1405, 1), R(.144, .965), R(.144, .91)], (p, i, k) => i === 1 ? dull(.5) : dull(k % 2 ? .1 : .55), [false, false]);
    { const e = R(.144, .91), m = R(.1412, .88), h = R(.1412, .5), pl = (p) => lerp3(SILVER2, TARNISH, clamp(.5 + .5 * (patch(V(p.x * 2, p.y * 5, p.z * 5), 4) - .45), .35, .8)); for (let k = 0; k < n; k++) { const j = (k + 1) % n; b.quad(e.pts[k], e.pts[j], m.pts[j], m.pts[k], dull(.75), V(1, 0, 0)); b.quad(m.pts[k], m.pts[j], h.pts[j], h.pts[k], pl, V(1, 0, 0)); b.tri(h.c, h.pts[k], h.pts[j], pl, V(1, 0, 0)); } }   // (the plate, dull with age)
    // (its outline, facing his right, in millimetres)
    const CAT = [[-41, 3], [-38, 9], [-34.5, 14], [-31, 10], [-26, 9.5], [-19, 12.5], [-8, 8.5], [4, 8], [15, 11.5], [22, 9], [26, 5], [31, 0], [36, -5], [40, -6], [42, -2], [45.5, -2], [44.5, -8], [40, -11], [34, -9.5], [29, -5], [25, -2], [24.5, -6], [28, -11], [25.5, -17.5], [21, -19.5], [17, -19.5], [18.5, -17], [21.5, -15], [21, -11.5], [16, -7], [13, -9], [9.5, -14], [6, -19.5], [0, -19.5], [1, -17], [4.5, -15], [7, -9], [7.5, -3.5], [-2, -3], [-10, -4], [-10.5, -10], [-8, -16], [-9, -19.5], [-15, -19.5], [-14.5, -17], [-15.5, -11], [-17, -5.5], [-22, -9], [-26, -14], [-30, -19], [-36, -19], [-35, -16.5], [-31.5, -14.5], [-27.5, -8], [-26, -1], [-30, 0], [-35, -2.5], [-40, -1.5]].map(([x, y]) => [-x * .00098, (y + 2.5) * .00102]);
    const q = ([z, y], x) => at(x, Y + y, z, waist), up = ([z, y]) => q([z, y], .1448 + .0016 * clamp((y + .004) / .012, 0, 1));
    for (const f of THREE.ShapeUtils.triangulateShape(CAT.map(([z, y]) => new THREE.Vector2(z, y)), [])) b.tri(...f.map((i) => up(CAT[i])), (p) => lerp3(TARNISH, SILVER, clamp(.62 + (p.y - Y) * 26, .35, 1)), V(1, 0, 0));
    for (let i = 0; i < CAT.length; i++) { const A = CAT[i], C = CAT[(i + 1) % CAT.length], area = CAT.reduce((s, p, k) => { const o = CAT[(k + 1) % CAT.length]; return s + p[0] * o[1] - o[0] * p[1]; }, 0); b.quad(q(A, .1395), q(C, .1395), up(C), up(A), A[1] + C[1] > .012 ? SILVER2 : TARNISH, V(0, -(C[0] - A[0]), C[1] - A[1]).multiplyScalar(Math.sign(area))); }
    b.tri(q([.0355, .0098], .1492), q([.0375, .0088], .1492), q([.0355, .0082], .1492), INKED, V(1, 0, 0));   // its eye
  }

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', arm = 'arm' + S, fore = 'fore' + S;
    cowboyBoot(tools, s);

    // ---- arm: checked sleeve to the wrist, a buttoned cuff, a weathered fist ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 12, .95);
    loft([
      A(1.532, 0, .034, .036, .19, .042, one(arm)), A(1.52, 0, .054, .056, .202, .057, one(arm)), A(1.485, 0, .068, .07, .214, .063, one(arm)), A(1.445, 0, .072, .073, .222, .064, one(arm)), A(1.405, .001, .072, .072, .229, .063, one(arm)), A(1.365, .003, .071, .069, .235, .062, one(arm)),
      A(1.325, .005, .071, .067, .24, .061, one(arm)), A(1.285, .005, .068, .065, .247, .06, one(arm)), A(1.25, .003, .065, .064, .253, .058, mix(arm, fore, .15)), A(1.21, 0, .061, .063, .26, .057, mix(arm, fore, .5)), A(1.17, .003, .063, .061, .265, .057, mix(arm, fore, .85)),
      A(1.13, .005, .063, .059, .268, .055, one(fore)), A(1.09, .008, .06, .056, .272, .053, one(fore)), A(1.05, .011, .056, .051, .276, .049, one(fore)), A(1.015, .013, .054, .049, .279, .046, one(fore)),
    ], flannel, [true, false]);
    // the vest's armhole: a rolled, fraying edge round the top of the sleeve
    { const n = 16, P = Array.from({ length: n + 1 }, (_, j) => { const a = j / n * TAU, c = Math.cos(a), q = Math.sin(a); return [.001 + .083 * q, 1.462 + .079 * c - .008 * Math.abs(q), .214 - .034 * Math.max(0, c) + .012 * Math.max(0, -c)]; }); const g = P.map(([x, y, z]) => [x, y, s * z]); rod(g, .0085, chest, (p, i, k) => fleck(i, k) < 4 ? VFADE : (i + k) % 2 ? VEST[1] : VEST[0], 5); }
    loft([A(1.018, .013, .044, .04, .279, .038, one(fore)), A(1.016, .013, .053, .048, .279, .045, one(fore)), A(.972, .017, .046, .042, .282, .037, one(fore)), A(.969, .017, .036, .033, .282, .029, one(fore))], (p, i, k) => i === 2 ? CHECK[k & 1 ? 1 : 0][0] : HEM, [false, false]);
    fist(tools, s);
  }

  // ---- neck and head ----
  loft([ring(1.5, 0, 0, .06, .062, .064, chest, 12), ring(1.57, .004, 0, .062, .064, .064, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .06, .064, .062, hd, 12), ring(1.68, .014, 0, .05, .06, .056, hd, 12)], (p, i, k) => fleck(i, k) < 5 ? RUDDY : TAN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, hd, 16, .92);
  loft([
    H(1.594, .05, .034, .034, .036), H(1.605, .042, .061, .056, .057), H(1.632, .03, .076, .078, .0705), H(1.66, .024, .081, .092, .0765), H(1.69, .02, .083, .104, .079),
    H(1.718, .018, .084, .11, .078), H(1.744, .018, .081, .112, .078), H(1.762, .018, .087, .112, .078), H(1.785, .014, .087, .108, .076), H(1.808, .009, .078, .095, .068), H(1.827, .004, .055, .07, .05), H(1.836, 0, .025, .035, .025),
  ], (p, i, k, n) => { const m = front(k, n); return m >= 6 && p.y > 1.64 || m === 5 && p.y > 1.69 || m === 4 && p.y > 1.72 ? lerp3(HAIR[3], HAIR[0], .6) : p.y < 1.665 && m < 5 && p.x > .02 ? lerp3(fleck(i, k) < 5 ? RUDDY : SKIN, HAIR[3], .13) : (m === 2 && p.y < 1.75 || fleck(i, k) < 3) ? RUDDY : SKIN; });
  bar([[-.004, .034, .012, .0095], [.012, .012, .028, .0125], [.025, -.001, .021, .017], [.033, -.005, .01, .01]], hd, (p, i, k) => i === 3 ? RUDDY : SKIN, [.095, 1.712, 0]);   // nose
  for (const s of [1, -1]) {
    blob(-.002, 1.712, s * .083, .02, .031, .011, hd, (p) => p.x > 0 ? RUDDY : SKIN, 7, 3);   // ears
    const brow = [[.012, 1.769, .11, .006], [.034, 1.776, .105, .0065], [.06, 1.772, .087, .004]].map(([z, y, x, h]) => ({ c: at(x, y, s * z, hd), pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => at(x + u * .007, y + v * h, s * z, hd)) }));
    loft(brow, () => HAIR[1]);
  }
  // ---- hair: long and light brown, swept back from his brow, tucked behind his ears and falling in soft waves to the bottom of his neck ----
  {
    const N = 48, M = 14, L = 8, T = M + L, base = [-.002, 1.735], tress = (j) => .6 * Math.sin(j * .62 + .4) + .4 * Math.sin(j * 1.13 + 2);   // (slow and uneven: broad locks, not rows)
    const strand = (i, j) => clamp(.5 + .24 * Math.sin(j * .9 + .8 * Math.sin(i * .3 + j * .21)) + .2 * Math.sin(j * 2.1 + i * .22) + .12 * Math.sin(j * .37 - i * .4), 0, 1);   // light and dark running along it, blended from corner to corner
    const shade = (p) => lerp3(lerp3(HAIR[3], HAIR[0], .55), HAIR[2], p.h ?? .3);
    const crown = (t, j) => {
      const u = j / N * 2 - 1, g = Math.abs(u), k = 1 - Math.cos(g * 1.47) ** .75, a0 = .87 + .4 * Math.exp(-(((g - .37) / .16) ** 2)) + .03 * tress(j), a = a0 + (Math.PI + .1 - a0) * t, co = Math.cos(a), si = Math.sin(a);
      const wave = .0028 * tress(j) * Math.min(1, t * 3), lift = .02 * Math.sin(Math.min(1, t * 1.9 + .08) * Math.PI) + .008 * t, x1 = .056 - .124 * ease(t * 1.15), y1 = 1.756 - .004 * Math.sin(t * Math.PI) - .07 * t ** 2.4;   // (receding a little: a soft point in the middle, set back over each temple; the sides pass over his ears and down behind them)
      const x0 = base[0] + co * ((co > 0 ? .111 : .121) + wave + lift * .4), y0 = base[1] + si * ((si > 0 ? .111 : .118) + wave + lift);
      return V(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, Math.sin(g * 1.47) * (.09 + wave * .5 + .009 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)) * Math.sign(u));
    };
    const P = (i, j, d = 0) => {
      let p;
      if (i < M || (i === M && !d)) { p = crown(i / M, j); if (d) p.set(base[0] + (p.x - base[0]) * .85, base[1] + (p.y - base[1]) * .85, p.z * .86); p.s = hd; }
      else {
        const s = (i - M) / L, u = j / N * 2 - 1, g = Math.abs(u), A = crown(1, j), w = g * 1.12, f = Math.sin(w) / Math.sin(1.12), out = .012 * Math.sin(s * Math.PI) + .008 * s * Math.sin(s * 7.5 + g * 2.6) + .0045 * tress(j + s * 2) * Math.min(1, s * 2) - d;
        const E = V(-.143 * Math.cos(w * .95), 1.582 + .012 * g ** 2 + .006 * tress(j * 1.3 + 2), .118 * f * Math.sign(u)), k = s ** 1.35;
        p = at(A.x + (E.x - A.x) * k - out * Math.cos(w), A.y + (E.y - A.y) * s, A.z + (E.z - A.z) * k + out * Math.sin(w) * Math.sign(u), mix('head', 'chest', .25 * ease(s * 1.1)));
      }
      p.h = strand(i, j) * (d ? .1 : 1); return p;
    };
    const G = Array.from({ length: T + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => P(i, j))), I = (i, j) => P(i, j, .018);
    for (let i = 1; i <= T; i++) for (let j = 1; j <= N; j++) { const m = G[i - 1][j - 1].clone().add(G[i][j]).multiplyScalar(.5); b.quad(G[i - 1][j - 1], G[i - 1][j], G[i][j], G[i][j - 1], shade, i > M ? V(m.x + .02, .1, m.z) : V(m.x - base[0], m.y - base[1], m.z)); }
    // the front hairline, the lining all the way up inside it (so there is hair, not daylight, behind his ears), its ends in soft points, and its two side edges
    const dim = HAIR[3];
    for (let j = 1; j <= N; j++) { const A = G[0][j - 1], C = G[0][j], q = (p) => at(p.x - .016, p.y - .012, p.z * .93, hd); b.quad(A, C, q(C), q(A), dim, V(1, .1, 0)); }
    for (let i = 1; i <= T; i++) for (let j = 2; j <= N; j += 2) { const m = G[i][j - 1]; b.quad(I(i - 1, j - 2), I(i - 1, j), I(i, j), I(i, j - 2), dim, i > M ? V(-m.x, 0, -m.z) : V(base[0] - m.x, base[1] - m.y, -m.z)); }
    for (let j = 3; j <= N; j += 3) { const A = G[T][j - 3], C = G[T][j], q = A.clone().add(C).multiplyScalar(.5), o = V(q.x, 0, q.z); q.y -= .004 + .013 * hash(j, 5); q.s = A.s; q.h = .4; b.tri(A, G[T][j - 2], q, shade, o); b.tri(G[T][j - 2], G[T][j - 1], q, shade, o); b.tri(G[T][j - 1], C, q, shade, o); b.tri(I(T, j - 3), I(T, j), q, dim, o.clone().negate()); }
    for (let j = 2; j <= N; j += 2) b.quad(G[T][j - 2], G[T][j], I(T, j), I(T, j - 2), dim, V(0, -1, 0));
    for (const [j, s] of [[0, -1], [N, 1]]) for (let i = 1; i <= T; i++) { for (const o of [1, -1]) b.quad(G[i - 1][j], G[i][j], I(i, j), I(i - 1, j), dim, V(o, -.6 * o, .2 * s * o)); }   // (both ways round: the edge turns a corner behind his ear)
  }
  // ---- his mouth, nearly lost under a great bushy moustache that spreads past its corners and droops to his jaw ----
  blob(.1, 1.6525, 0, .008, .0052, .021, hd, lerp3(RUDDY, RED, .25), 8, 2);
  for (const s of [1, -1]) loft([[.0005, 1.6815, .109, .012, .0135], [.012, 1.6815, .1145, .0155, .016], [.028, 1.6765, .1115, .017, .0165], [.043, 1.667, .102, .0165, .0155], [.056, 1.652, .088, .0145, .014], [.0645, 1.634, .072, .0105, .011], [.067, 1.616, .061, .003, .005]].map(([z, y, x, h, d], i) => ({ c: at(x, y, s * z, hd), pts: Array.from({ length: 10 }, (_, k) => { const a = (k + .5) / 10 * TAU, q = (k + i) % 2 ? 1.1 : .92, low = Math.sin(a) < 0 && k % 2 ? .003 : 0; return at(x + Math.cos(a) * d * q, y + Math.sin(a) * h * q - low, s * z, hd); }) })), (p, i, k) => HAIR[(k * 3 + i) % 4 === 0 ? 2 : k % 2 ? 0 : 1]);
  // ---- the kerchief: black paisley, pulled down round his neck, lying over his collar to a point in front ----
  {
    const F = [[.064, 1.552], [.082, 1.57], [.106, 1.572], [.137, 1.55], [.165, 1.507], [.183, 1.46], [.19, 1.408]], S = [[.066, 1.585], [.078, 1.603], [.094, 1.614], [.106, 1.612], [.111, 1.608], [.114, 1.603], [.115, 1.598]];
    const K = (a, v, off = 0) => {
      const f = Math.max(0, 1 - Math.abs(a) / 1.25) ** .9, q = clamp(v, 0, 1) * 6, i = Math.min(5, Math.floor(q)), k = q - i, m = [0, 1].map((n) => { const A = F[i][n] + (F[i + 1][n] - F[i][n]) * k, C = S[i][n] + (S[i + 1][n] - S[i][n]) * k; return C + (A - C) * f; });
      const r = m[0] + off + (.0045 * Math.sin(a * 13 + v * 3) + .003 * Math.sin(a * 7 - v * 6)) * ease(v * 3) * ease(1 - v * .4);
      return at(.004 + Math.cos(a) * r, m[1] + off * .6 + .003 * Math.sin(a * 9) * ease(v * 3), Math.sin(a) * r * 1.03, chest);
    };
    const N = 44, M = 12, ang = (k) => (k / N * 2 - 1) * Math.PI, out = (a, v) => v < .2 ? V(-Math.cos(a) * .3, 1, -Math.sin(a) * .3) : V(Math.cos(a), .7, Math.sin(a));
    for (let k = 0; k < N; k++) {
      const a = ang(k), c = ang(k + 1), m = (a + c) / 2;
      for (let j = 0; j < M; j++) b.quad(K(a, j / M), K(c, j / M), K(c, (j + 1) / M), K(a, (j + 1) / M), (k + j) % 5 === 0 ? CLOTH2 : (k * 3 + j) % 7 === 0 ? CLOTH3 : CLOTH, out(m, j / M));
      b.quad(K(a, 1), K(c, 1), K(c, .96, -.009), K(a, .96, -.009), CLOTH3, V(0, -1, 0));
    }
    // the print: a line along the edge, dots inside it, and curled teardrops scattered between
    const LONG = .19, WIDE = .14;   // (metres down the front from v 0 to 1, and round for each radian)
    const line = (pts, w, tone, shut) => { const q = shut ? [...pts, pts[0]] : pts; for (let i = 1; i < q.length; i++) { const [a0, v0] = q[i - 1], [a1, v1] = q[i], dx = (a1 - a0) * WIDE, dy = (v1 - v0) * LONG, l = Math.hypot(dx, dy) || 1, na = -dy / l * w / 2 / WIDE, nv = dx / l * w / 2 / LONG; b.quad(K(a0 - na, v0 - nv, .0036), K(a1 - na, v1 - nv, .0036), K(a1 + na, v1 + nv, .0036), K(a0 + na, v0 + nv, .0036), tone, out((a0 + a1) / 2, 1)); } };
    const dot = (a, v, r, tone) => { const e = (q) => K(a + Math.cos(q) * r / WIDE, v + Math.sin(q) * r / LONG, .0038); b.quad(e(0), e(TAU / 4), e(TAU / 2), e(TAU * .75), tone, out(a, 1)); };
    for (let i = 0; i < 24; i++) line([[(i / 12 - 1) * 1.1, .945], [((i + 1) / 12 - 1) * 1.1, .945]], .0024, PRINT2);
    for (let i = -6; i <= 6; i++) dot(i * .115, .885, .0024, PRINT);
    const drop = (a, v, k, turn, flip) => { const c = Math.cos(turn), s = Math.sin(turn); line(Array.from({ length: 11 }, (_, i) => { const q = i / 11 * TAU, r = .5 + .5 * Math.cos(q), X = (Math.sin(q) * (1 - r * .75) * .62 + .5 * r ** 3) * flip, y = Math.cos(q) * .9 + (r - .5) * .3; return [a + (X * c - y * s) * k / WIDE, v + (X * s + y * c) * k / LONG]; }), .0028, PRINT, true); dot(a + .3 * s * k / WIDE, v - .3 * c * k / LONG, k * .26, PRINT); };
    for (const [a, v, k, r, f] of [[.0, .74, .0155, .4, 1], [-.2, .58, .015, -.7, -1], [.21, .57, .015, 2.6, -1], [.02, .43, .013, -.5, 1], [-.42, .7, .0135, .9, -1], [.43, .72, .0135, 2.2, 1], [-.5, .45, .0125, 2.4, 1], [.52, .46, .0125, .3, -1]]) drop(a, v, k, r, f);
    for (const [a, v] of [[.12, .66], [-.11, .68], [.1, .5], [-.09, .5], [.33, .62], [-.32, .8], [.3, .82], [-.33, .48], [.35, .43], [-.17, .4], [.17, .38], [0, .58], [-.62, .6], [.63, .6]]) dot(a, v, .0027, PRINT2);
  }
  // ---- dark sunglasses: big teardrop lenses in black frames with a bar across the top, wrapped a little round his face ----
  for (const s of [1, -1]) {
    const X = (z) => .1265 - 4.2 * z * z, O = [[.0085, .011], [.017, .0195], [.044, .0235], [.0665, .0215], [.0735, .009], [.07, -.012], [.0555, -.0265], [.036, -.028], [.019, -.0185], [.0105, -.003]], c = [.04, 0], Y = 1.744;
    const E = (k, d) => O.map(([z, y]) => { const u = c[0] + (z - c[0]) * k, v = (y - c[1]) * k; return at(X(u) + d, Y + v, s * u, hd); }), F = E(1, .004), I = E(.85, .004), J = E(.85, -.001), Bk = E(1, -.006), n = O.length, mid = at(X(c[0]) + .0015, Y, s * c[0], hd);
    for (let j = 0; j < n; j++) { const k = (j + 1) % n, o = F[j].clone().add(F[k]).multiplyScalar(.5).sub(mid).setX(0); b.quad(F[j], F[k], I[k], I[j], j < 3 ? FRAME2 : FRAME, V(1, 0, 0)); b.quad(F[j], F[k], Bk[k], Bk[j], j < 3 ? FRAME2 : FRAME, o); b.quad(I[j], I[k], J[k], J[j], FRAME, o.clone().negate()); b.tri(mid, J[j], J[k], (p) => lerp3(LENS, GLINT, clamp((p.y - Y - .002) * 34 + (s * p.z - .045) * 7, 0, .75)), V(1, 0, 0)); b.quad(Bk[j], Bk[k], mid.clone().setX(mid.x - .008) && at(mid.x - .008, Y, s * c[0], hd), Bk[j], FRAME, V(-1, 0, 0)); }
    rod([[.106, 1.758, s * .0715], [.07, 1.757, s * .083], [.02, 1.752, s * .091], [-.012, 1.745, s * .093], [-.03, 1.728, s * .09]], .0048, hd, () => FRAME, 5);
    blob(.107, 1.759, s * .0715, .003, .0025, .0045, hd, SILVER, 6, 2);
  }
  rod([[.1275, 1.7545, -.011], [.131, 1.7575, 0], [.1275, 1.7545, .011]], .0042, hd, () => FRAME, 6);

  rod([[.1195, 1.7655, -.034], [.1275, 1.7665, -.012], [.1285, 1.7665, .012], [.1195, 1.7655, .034]], .0028, hd, () => FRAME2, 5);

  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}
export function hash(i, k) { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }

// ---- animation ----
export const STRIDE = { walk: 1.3, run: 2.45 };   // metres covered by one full cycle (two steps)
// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, alert 0..1, wide: how far his arms stand off a big body }. Standing, he breathes, shifts his weight and looks
// slowly about, arms held a little out from his sides; he walks with a swagger, shoulders rolling.
export function poseBiker(m, u, how) {
  const { t, moving = 0, run = 0, alert = 0, wide = 0, speak = 0, nod = 0, laugh = 0, gaze } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle), q = Math.sin(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run, breath = Math.sin(t * (1.7 + alert * 2)), sway = Math.sin(t * .6), look = Math.sin(t * .41) * Math.sin(t * .27 + 1);
  // talking: his hands go up and beat out what he's saying, first one, then the other, then both; listening, he nods; at a joke he rocks back
  const say = speak * still, one = say * clamp(.55 + .9 * Math.sin(t * 1.1), 0, 1), two = say * clamp(.55 - .9 * Math.sin(t * 1.1 + .7), 0, 1), beat = Math.sin(t * 5.3) * .6 + Math.sin(t * 3.1 + 1) * .4, ha = laugh * still, shake = ha * Math.sin(t * 15) * .02;
  bend(m, u, {
    armR: [-wide - .2 * still - .17 * w - .1 * r - .02 * sway * still, w * (-.36 * c + .02) + r * (-.85 * c - .1) + still * (.05 + .02 * breath) + one * (.42 + .1 * beat)], foreR: w * (.34 - .12 * c) + r * (1.45 - .2 * c) + still * (.36 + .3 * alert) + one * (1.05 + .3 * beat), handR: one * .15 * beat,
    armL: [wide + .2 * still + .17 * w + .1 * r - .02 * sway * still, w * (.36 * c + .02) + r * (.85 * c - .1) + still * (.03 + .02 * breath) + two * (.4 - .1 * beat)], foreL: w * (.34 + .12 * c) + r * (1.45 + .2 * c) + still * (.33 + .3 * alert) + two * (1.05 - .3 * beat),
    chest: [.03 * sway * still + .05 * w * q, -(w * .15 + r * .24) * c, .03 * still - .02 * w - .24 * r - .12 * alert * still + .012 * breath - .03 * say + .09 * ha + shake],
    head: [-.03 * w * q, (w * .13 + r * .2) * c + (gaze === undefined ? .5 * look * still * (1 - alert) : gaze * still), .02 * w + .17 * r + .07 * alert - .02 * still + .05 * say * beat - nod * still * (.05 + .07 * Math.sin(t * 6.5)) + .16 * ha],
    hipsY: (w * .12 + r * .16) * c, step: (.12 + .25 * alert) * still,
  }, { cycle, w, r, alert, still, moving, stride: STRIDE });
}

// ---- on his motorcycle ----
// Where he goes on a chopper, in its own space: SADDLE is where the ground under his feet would be once he's sat down, ASIDE where he stands to get on (its left).
export const SADDLE = [-.28, -.175, 0], ASIDE = [-.3, 0, -.62];
const HIP = [0, .93, .1], THIGH = .4101, SHIN = .4201;
// hip, knee, ankle and turn-out that put his ankle x ahead of his hip, y under it and z out to the side
function legTo(x, y, z, tilt) {
  const f = Math.hypot(x, z), d = Math.min(Math.hypot(f, y), THIGH + SHIN - .002), up = Math.atan2(f, y) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1)), knee = Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1)) - Math.PI;
  return [up, knee, tilt - up - knee, Math.atan2(z, x)];
}
const ON_PEG = legTo(PEGS[0] - .07 - SADDLE[0] - HIP[0], HIP[1] - (PEGS[1] + .1 - SADDLE[1]), PEGS[2] - HIP[2], .12);
// Where he is on the way into the saddle: k 0 stood beside it .. 1 sat on it
export function intoSaddle(k, out) {
  const over = ease((k - .2) / .55), sit = ease((k - .62) / .38);
  return out.set(ASIDE[0] + (SADDLE[0] - ASIDE[0]) * over, .05 * Math.sin(Math.PI * over) + SADDLE[1] * sit, ASIDE[2] * (1 - over));
}
// Pose him on it. on: as k above; gaze: how far round to his left he's looking; v: 0..1 how fast; bend: how hard it's cornering
export function poseRider(m, u, { t, on = 1, gaze = 0, v = 0, turn = 0 }) {
  const reach = ease(on / .3), swing = Math.sin(Math.PI * clamp((on - .12) / .6, 0, 1)), sat = ease((on - .5) / .5), left = ease((on - .72) / .28);
  const shake = v * Math.sin(t * 23) * .006, chest = [.04 * turn, gaze * .12, -.16 * (1 - sat) * reach + .05 * sat - .07 * v + .008 * Math.sin(t * 1.8) + shake];
  const undo = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(chest[0], chest[1], chest[2])).invert(), here = intoSaddle(on, new THREE.Vector3()), hands = {};
  for (const [S, s] of [['R', 1], ['L', -1]]) {
    const g = V(GRIPS[0], GRIPS[1], s * GRIPS[2]).sub(here).add(V(0, -1.07, 0)).applyMatrix4(undo).add(V(0, 1.07, 0)), along = V(.18, .1, -s).transformDirection(undo), wrist = V(-1, -.28, .12 * s).transformDirection(undo);
    hands[S] = { g: V(.12, .92, s * .34).lerp(g, reach), along: V(1, 0, 0).lerp(along, reach).normalize(), wrist: V(0, 1, 0).lerp(wrist, reach).normalize() };
  }
  const legs = {};
  for (const [S, s] of [['R', 1], ['L', -1]]) {
    const k = s > 0 ? sat : left, [a, c, d, out] = ON_PEG;
    legs[S] = [a * k, c * k, d * k, -s * out * k, 0];
    if (s > 0) { legs.R[0] -= .5 * swing * (1 - sat); legs.R[1] -= .75 * swing; legs.R[4] = -1.15 * swing; }   // (over the back of the seat)
  }
  bend(m, u, { armR: [0, 0], foreR: 0, handR: 0, armL: [0, 0], foreL: 0, chest, head: [-.5 * chest[0], gaze * .8, .04 + .05 * v - .5 * chest[2]], hipsY: 0, step: 0, legs,
    hold: { hands, poleR: [-.25, -1, .7], poleL: [-.25, -1, -.7] } }, { cycle: 0, w: 0, r: 0, alert: 0, still: 0, moving: 0, stride: STRIDE });
}
