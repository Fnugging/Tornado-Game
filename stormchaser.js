// The Stormchasers: a beaten-up white 1990 Astro van with a driver, a passenger filming out of his window, and a roof full of
// instruments. This file has the van's shape, the two men's shapes and how they sit and move (their skeleton is in people.js);
// where the van goes is updateChasers() in main.js, with its numbers in STORMCHASER (config.js).
// The van faces +X like the other vehicles, its passenger on +Z, its tyres on y 0. The windscreen and front windows are real
// openings (streaks of light stand for the glass), so the men can be seen from outside; the back windows are tinted.
import * as THREE from 'three';
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, bend, tailor } from './people.js';

const [WHITE, WHITE2, PRIMER, LOWER, MUD, RUST, RUST2] = [0xe9e7df, 0xdcd9cf, 0x9a9b98, 0xb3b4b1, 0x86765c, 0x8a4a24, 0x6b3518].map(hue);
const [BLACK, TRIM, GLASS, GLASS2, GLARE, CHROME, CHROME2] = [0x1b1c1e, 0x2a2b2d, 0x1e2a30, 0x243138, 0xc9dde4, 0xb9bdbf, 0x8d9295].map(hue);
const [LINER, CARPET, SEAT, SEAT2, DASH, DASH2] = [0x8c8579, 0x3b3733, 0x5b6470, 0x4b535e, 0x4a4641, 0x36332f].map(hue);
const [LAMP, LAMP2, AMBER, REDL, REDL2, GOLD, PLATE] = [0xf3efdc, 0xc9c7ba, 0xe08a22, 0xb3201c, 0x7e1512, 0xc9a04c, 0xe6e4d8].map(hue);
const [TYRE, TYRE2, STEEL, STEEL2, HOLE] = [0x252423, 0x302e2c, 0xb4b8ba, 0x989da0, 0x222324].map(hue);
const [ALU, ALU2, DISH, DISH2, CABLE, SCREEN, SCREEN2, ECHO, RADOME] = [0xa8acae, 0x83888b, 0xc6c9ca, 0xa4a8aa, 0x202022, 0x0f2a1c, 0x2fae5c, 0xe8c53a, 0xeeece4].map(hue);
const [SKIN, SKIN2, FLUSH, LIP, EYE, INK, TEETH] = [0xd8a07c, 0xc88f6b, 0xcb6d55, 0xa9594a, 0xf6f0e2, 0x1a1310, 0xf1ead8].map(hue);

// A builder that can work through a matrix (.m), and gives points with no bone of their own the current one (.s)
class Kit extends Skinned {
  constructor() { super(); this.m = null; this.s = [0, 0, 0]; }
  tri(p, q, r, tone, out) {
    const [a, b, c] = [p, q, r].map((v) => { const w = this.m ? v.clone().applyMatrix4(this.m) : v.clone(); w.s = v.s ?? this.s; return w; });
    super.tri(a, b, c, tone, out && this.m ? out.clone().transformDirection(this.m) : out);
  }
  through(m, make) { const keep = this.m; this.m = keep ? keep.clone().multiply(m) : m; make(); this.m = keep; }
}
const put = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

// more shapes: a box with its edges cut off, a turned shape round +Z, a flat disc
const kitTools = (b) => {
  const S = sculptor(b);
  const box = (x, y, z, w, h, d, tone, c = Math.min(w, h, d) * .18) => {
    const ring = (X, e) => { const H = h / 2 - e, D = d / 2 - e; return { c: V(X, y, z), pts: [[H, D - c], [H - c, D], [-H + c, D], [-H, D - c], [-H, -D + c], [-H + c, -D], [H - c, -D], [H, -D + c]].map(([u, v]) => V(X, y + u, z + v)) }; };
    S.loft([ring(x - w / 2, c * .8), ring(x - w / 2 + c, 0), ring(x + w / 2 - c, 0), ring(x + w / 2, c * .8)], typeof tone === 'function' ? tone : () => tone);
  };
  const lathe = (prof, n, tone, a0 = 0) => {
    const at = ([r, z], k) => V(Math.cos(a0 + k / n * TAU) * r, Math.sin(a0 + k / n * TAU) * r, z);
    for (let i = 1; i < prof.length; i++) for (let k = 0; k < n; k++) {
      const [A, C] = [prof[i - 1], prof[i]], a = a0 + (k + .5) / n * TAU, dr = C[0] - A[0], dz = C[1] - A[1], out = V(Math.cos(a) * dz, Math.sin(a) * dz, -dr);
      b.quad(at(A, k), at(A, k + 1), at(C, k + 1), at(C, k), tone(i, k), out);
    }
  };
  const disc = (x, y, z, r, n, tone, out = V(0, 0, 1), rx = r) => {
    const u = Math.abs(out.y) > .9 ? V(1, 0, 0) : V(0, 1, 0).cross(out).normalize(), v = out.clone().cross(u), c = V(x, y, z), p = (k) => c.clone().addScaledVector(u, Math.cos(k / n * TAU) * rx).addScaledVector(v, Math.sin(k / n * TAU) * r);
    for (let k = 0; k < n; k++) b.tri(c, p(k), p(k + 1), tone, out);
  };
  return { ...S, box, lathe, disc };
};

// ---------- the van ----------
const AXLES = [1.42, -1.4], WHEEL = .345, ARCH = .43, HALF = .8;   // (HALF: the middle of a tyre from the middle of the van)
export const PIVOTS = { front: [AXLES[0], WHEEL, HALF], frontL: [AXLES[0], WHEEL, -HALF], rear: [AXLES[1], WHEEL, 0], radar: [-.34, 2.06, 0], driver: [.3, -.16, -.43], passenger: [.36, -.05, .6] };
export const TYRE_R = WHEEL;
const RIM = .185, STEER = put(.775, 1.09, -.43).multiply(put(0, 0, 0, 0, -Math.PI / 2, 0)).multiply(put(0, 0, 0, -.5));   // the steering wheel: its radius, and where it sits (its face toward the driver)

// dents [x, y, side, radius, depth]; rust [x, y, side, radius]
const DENTS = [[-.62, .9, -1, .3, .05], [.62, .62, -1, .2, .035], [1.86, .84, -1, .22, .04], [-1.95, .88, 1, .24, .05], [-.35, .58, 1, .24, .035], [.72, .92, 1, .17, .028], [1.93, .7, 1, .2, .045], [-1.92, .62, -1, .2, .04]];
const RUSTS = [[-1.4, .82, 1, .2], [-1.76, .56, 1, .22], [-1.02, .5, 1, .17], [1.02, .5, 1, .2], [1.83, .58, 1, .15], [-1.4, .82, -1, .16], [-1.03, .5, -1, .22], [-1.8, .5, -1, .2], [1.02, .52, -1, .18], [.1, .42, -1, .22], [-.4, .42, 1, .2], [-2.1, 1.0, 1, .12], [.86, 1.7, -1, .1], [-2.05, 1.66, 1, .12]];
const dentAt = (x, y, s) => DENTS.reduce((q, [X, Y, S, r, d]) => q + (S === s ? d * ease(1 - Math.hypot(x - X, y - Y) / r) : 0), 0);
const zAt = (x, y, s = 0) => {
  let z = y < .5 ? .918 + (y - .34) * .27 : y < 1.1 ? .965 - .06 * ((y - .82) / .32) ** 2 * (y < .82 ? .05 : .16) : .9565 - (y - 1.1) * .215;
  if (x > 1.45) z -= .125 * ((x - 1.45) / .75) ** 2.1; if (x < -1.75) z -= .045 * ((-x - 1.75) / .42) ** 2;
  return z - (s ? dentAt(x, y, s) : 0);
};
const paint = (tone, shade = 0) => (p) => {
  const s = Math.sign(p.z), d = .5 * patch(V(p.x * .5, p.y * .6, p.z * .5), 3) + .5 * patch(V(p.x * .22, p.y * .9, p.z * .3), 7);
  let c = lerp3(tone, MUD, clamp((.62 - p.y) * 1.5 + (d - .55) * .45, 0, .72));
  c = lerp3(c, TRIM, clamp(dentAt(p.x, p.y, s) * 8 + shade, 0, .42));
  const r = Math.max(...RUSTS.map(([X, Y, S, R]) => S === s && Math.abs(p.z) > .6 ? 1 - Math.hypot(p.x - X, p.y - Y) / R : 0));
  return r > 0 ? lerp3(c, r > .55 ? RUST2 : RUST, clamp(r * 1.7 + (patch(p, 5) - .5) * .7, 0, .95)) : c;
};

export function vanGeometry() {
  const b = new Kit(), { box, rod, lathe, disc, blob, loft } = kitTools(b), UP = V(0, 1, 0), DOWN = V(0, -1, 0);
  const both = (p, q, r, s, tone, inner, out) => { b.quad(p, q, r, s, tone, out); b.quad(p, q, r, s, inner, out.clone().negate()); };   // (the cabin's walls, seen from inside too)
  const inCab = (x) => x > -.7 && x < 1.5;

  // ---- sides, sill to belt: wheel arches, a black rub strip with a bright line in it, dents and rust ----
  const xs = []; for (let x = -2.17; x < 2.2; x += .0874) xs.push(x); xs.push(2.2);
  for (const a of AXLES) for (let k = 0; k <= 14; k++) xs.push(a + ARCH * Math.cos(k / 14 * Math.PI));
  xs.sort((p, q) => p - q); for (let i = xs.length - 2; i > 0; i--) if (xs[i + 1] - xs[i] < .013) xs.splice(i, 1);
  const topAt = (x) => x < 1.5 ? 1.1 : 1.1 - (x - 1.5) * .2;
  const inArch = (x) => AXLES.some((a) => Math.abs(x - a) < ARCH - 1e-6), under = (x) => { const a = AXLES.find((q) => Math.abs(x - q) < ARCH); return a === undefined ? .37 + Math.max(0, Math.abs(x) - 1.9) * .25 : Math.max(.37, WHEEL + Math.sqrt(ARCH * ARCH - (x - a) ** 2)); };
  const section = (x, s) => { const u = under(x), t = topAt(x); let y = 0; return [u, u + .028, .47, .56, .64, .692, .722, .74, .77, .85, .93, 1.01, t].map((v, j, all) => { y = j === 0 ? v : j === all.length - 1 ? t : Math.min(Math.max(v, u + .028 + .009 * (j - 1), y), t - .002 * (all.length - j)); return V(x, y, s * (zAt(x, y, s) + (j < 2 && inArch(x) ? .014 : 0) + (j > 4 && j < 9 ? .009 : 0))); }); };
  const LOW = (j, x, s) => j === 1 ? LOWER : j < 6 ? LOWER : j === 7 ? CHROME : j < 9 ? BLACK : s < 0 && x > 1.5 ? PRIMER : WHITE;
  for (const s of [1, -1]) {
    const out = V(0, 0, s);
    for (let i = 1; i < xs.length; i++) {
      const A = section(xs[i - 1], s), C = section(xs[i], s), mid = (xs[i - 1] + xs[i]) / 2;
      for (let j = 1; j < A.length; j++) { const t = LOW(j, mid, s), tone = t === BLACK || t === CHROME ? t : paint(t); if (inCab(mid) && j > 2) both(A[j - 1], C[j - 1], C[j], A[j], tone, j > 8 ? SEAT2 : DASH2, out); else b.quad(A[j - 1], C[j - 1], C[j], A[j], tone, out); }
      const inn = (p, y = p.y) => V(p.x, y, s * .54);
      if (inArch(mid)) { const a = AXLES.find((q) => Math.abs(mid - q) < ARCH); both(A[0], C[0], inn(C[0]), inn(A[0]), BLACK, CARPET, V(a - mid, WHEEL - (A[0].y + C[0].y) / 2, 0)); both(inn(A[0]), inn(C[0]), inn(C[0], .37), inn(A[0], .37), BLACK, CARPET, out); }
      else b.quad(A[0], C[0], inn(C[0]), inn(A[0]), TRIM, DOWN);
    }
  }
  for (let i = 0; i < 8; i++) b.quad(V(-2.17 + i * .546, .37, -.545), V(-1.624 + i * .546, .37, -.545), V(-1.624 + i * .546, .37, .545), V(-2.17 + i * .546, .37, .545), TRIM, DOWN);
  box(.1, .34, .32, 2.6, .07, .07, BLACK); box(.1, .34, -.32, 2.6, .07, .07, BLACK);   // frame rails, the exhaust and the back axle
  rod([[1.1, .33, .12], [-.2, .31, .14], [-1.2, .3, .3], [-1.75, .31, .55], [-2.24, .3, .6]], .032, b.s, () => RUST, 8); box(-.55, .3, .16, .62, .13, .24, () => RUST2, .04);
  blob(-1.4, .345, 0, .13, .13, .14, b.s, TRIM, 10, 6);

  // ---- sides above the belt: pillars, two tinted windows each side and the front door's open one ----
  const RAILS = [[-2.17, -2.09, 'b'], [-2.03, -1.985, 't'], [-2, -1.96, 'g'], [-1.27, -1.27, 't'], [-1.24, -1.24, 'b'], [-1.13, -1.13, 't'], [-1.1, -1.1, 'g'], [-.17, -.17, 't'], [-.14, -.14, 'b'], [-.05, -.05, 't'], [-.02, -.02, 'o'], [1.33, .665, 't'], [1.365, .695, 'b'], [1.5, .79]];
  const LEV = [0, .07, .105, .3, .5, .7, .87, .9, .95, 1], Y0 = 1.1, YH = .62;
  const wall = (i, t, s, off = 0) => { const [lo, hi] = RAILS[i], x = lo + (hi - lo) * t, y = Y0 + YH * t; return V(x, y, s * (zAt(x < 1.45 ? x : 1.45, y) + off)); };
  for (const s of [1, -1]) for (let i = 1; i < RAILS.length; i++) {
    const kind = RAILS[i - 1][2], out = V(0, .2, s), cab = i > 8, n = kind === 'g' || kind === 'o' ? 6 : 1;
    for (let j = 1; j < LEV.length; j++) {
      const pane = j > 2 && j < 7, rim = j > 1 && j < 8;
      if (kind === 'o' && pane) continue;
      const tone = rim && kind !== 'b' ? (kind === 'g' && pane ? null : BLACK) : paint(s < 0 && i > 12 ? WHITE2 : WHITE);
      for (let k = 0; k < n; k++) {
        const P = (t, q) => wall(i - 1, t, s).lerp(wall(i, t, s), q / n), c = tone ?? ((k + j) % 7 === 2 ? GLASS2 : GLASS);
        (cab ? both : (p, q, r, v, a, _, o) => b.quad(p, q, r, v, a, o))(P(LEV[j - 1], k), P(LEV[j - 1], k + 1), P(LEV[j], k + 1), P(LEV[j], k), c, LINER, out);
      }
    }
  }
  // streaks of light across the glass: broad and thin, on a slant
  const streak = (f, tone = GLARE) => { for (const [a, w, t0, t1] of f) b.quad(a(0, t0), a(w, t0), a(w, t1), a(0, t1), tone, a.out); };
  for (const s of [1, -1]) for (const [i, u0, w] of [[3, .2, .09], [3, .36, .03], [7, .46, .07], [7, .6, .025], ...(s < 0 ? [[11, .66, .035], [11, .73, .012]] : [])]) {   // (none on the passenger's: it's wound down)
    const a = (d, t) => wall(i - 1, t, s, .004).lerp(wall(i, t, s, .004), u0 + d + (t - .1) * .22); a.out = V(0, 0, s);
    streak([[a, w, i === 11 ? .5 : .12, .86]], i === 11 ? GLARE : lerp3(GLASS2, GLARE, .35));
  }
  // the wound-down pane, just showing in its slot
  b.quad(wall(10, .105, 1, -.012), wall(11, .105, 1, -.012), wall(11, .135, 1, -.012), wall(10, .135, 1, -.012), GLASS2, V(0, 0, 1));

  // ---- roof, and the windscreen's frame ----
  const ARC = [[1.72, 1], [1.763, .97], [1.792, .92], [1.8, .885], [1.818, .73], [1.834, .4], [1.84, 0]], EDGE = zAt(0, 1.72);
  const COLS = [...ARC.map(([y, u]) => [y, u]), ...ARC.slice(0, -1).reverse().map(([y, u]) => [y, -u])];
  const RX = Array.from({ length: 19 }, (_, i) => -2.09 + 2.88 * i / 18);
  const roof = (i, k) => { const [y, u] = COLS[k], f = i / 18, bow = 1 - u * u; return V(RX[i] + (f > .5 ? .07 * bow * (f - .5) * 2 : -.03 * bow * (.5 - f) * 2), y + .022 * Math.sin(Math.PI * f) * bow - .012 * near(V(RX[i], 0, u), -1.1, 0, -.45, .35) * 1.6, u * EDGE); };
  for (let i = 1; i < RX.length; i++) for (let k = 1; k < COLS.length; k++) {
    const m = roof(i, k), tone = paint(WHITE), o = V(0, 1, COLS[k][1] + COLS[k - 1][1]);
    if (RX[i] > -.75) both(roof(i - 1, k - 1), roof(i, k - 1), m, roof(i - 1, k), tone, LINER, o); else b.quad(roof(i - 1, k - 1), roof(i, k - 1), m, roof(i - 1, k), tone, o);
  }
  for (let k = 0; k < 5; k++) { const z = (k - 2) * .24; box(-1.0, 1.846, z, 1.9, .016, .05, paint(WHITE2), .006); }   // pressed ribs along it
  const screen = (t, k, off = 0) => { const u = COLS[k][1], A = wall(13, t, 1); return V(A.x + (.12 - .05 * t) * (1 - u * u) + off, A.y + (COLS[k][0] - 1.72) * t ** 3 + off * .7, A.z * u); };
  const ST = [0, .15, .18, .4, .65, .9, .93];
  for (let k = 1; k < COLS.length; k++) {
    const u = (Math.abs(COLS[k][1]) + Math.abs(COLS[k - 1][1])) / 2, o = V(1, .8, 0);
    for (let j = 1; j < ST.length; j++) { const pane = u < .88 && j > 2 && j < 6; if (!pane) both(screen(ST[j - 1], k - 1), screen(ST[j - 1], k), screen(ST[j], k), screen(ST[j], k - 1), u > .93 ? paint(WHITE) : BLACK, LINER, o); }
    both(screen(.93, k - 1), screen(.93, k), roof(18, k), roof(18, k - 1), paint(WHITE), LINER, o);
  }
  const onScreen = (u, t, off) => { const A = wall(13, t, 1); return V(A.x + (.12 - .05 * t) * (1 - u * u) + off, A.y + off * .7 + .1 * t ** 3 * (1 - u ** 4), A.z * u); };
  { const a = (d, t) => onScreen(.36 + d + (t - .2) * .3, t, .004); a.out = V(1, .8, 0); streak([[a, .035, .2, .86], [(() => { const q = (d, t) => a(d + .06, t); q.out = a.out; return q; })(), .012, .2, .86]].map(([f, w, p, q]) => { f.out = a.out; return [f, w, p, q]; })); }
  { const crack = (line) => { for (let i = 1; i < line.length; i++) rod([line[i - 1], line[i]].map(([u, t]) => onScreen(u, t, .003).toArray()), .0022, b.s, () => GLARE, 3); };   // a stone's star, and the crack that ran from it
    crack([[-.3, .8], [-.42, .7], [-.5, .72], [-.63, .55], [-.76, .5], [-.86, .36]]); crack([[-.3, .8], [-.24, .88]]); crack([[-.3, .8], [-.2, .78]]); crack([[-.3, .8], [-.33, .87]]); crack([[-.42, .7], [-.4, .6]]); }
  for (const z of [.3, -.42]) { const u = z / .9; rod([[u, .13], [u - .28, .2], [u - .5, .29]].map(([q, t]) => onScreen(q, t, .016).toArray()), [.009, .006, .004], b.s, () => BLACK, 5); }   // wipers

  // ---- bonnet, nose and lights ----
  const nose = (x, u) => { const e = zAt(x, topAt(x)); const [lift, w] = [[0, 1], [.03, .972], [.052, .8], [.066, .4], [.07, 0]][u]; return [topAt(x) + lift * (x > 2.1 ? 1 - (x - 2.1) * 3 : 1), e * w]; };
  const HX = [1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.1, 2.16, 2.2];
  for (const s of [1, -1]) for (let i = 1; i < HX.length; i++) for (let u = 1; u < 5; u++) {
    const P = (x, k) => { const [y, z] = nose(x, k); return V(x + (x > 2 ? .055 * (1 - (z / .84) ** 2) * (x - 2) * 5 : 0), y - (k === 3 ? .012 * near(V(x, 0, z * s), 1.85, 0, .34, .2) : 0), s * z); };
    b.quad(P(HX[i - 1], u - 1), P(HX[i], u - 1), P(HX[i], u), P(HX[i - 1], u), paint(s < 0 && u === 1 ? PRIMER : WHITE), V(0, 1, u === 1 ? s : 0));
  }
  const FU = [1, .97, .8, .4, 0, -.4, -.8, -.97, -1], E = section(2.2, 1);
  const face = (j, k) => V(2.2 + .055 * (1 - FU[k] ** 2), j < E.length ? E[j].y : 0, E[Math.min(j, E.length - 1)].z * FU[k]);
  const LIP = [0, 1, 2, 3, 4, 3, 2, 1, 0].map((u, k) => { const [y, z] = nose(2.2, u); return V(2.2 + .055 * (1 - (z / .84) ** 2), y, z * (k > 4 ? -1 : 1)); });
  for (let k = 1; k < FU.length; k++) { for (let j = 1; j < E.length; j++) b.quad(face(j - 1, k - 1), face(j - 1, k), face(j, k), face(j, k - 1), j < 6 ? LOWER : paint(WHITE), V(1, 0, 0)); b.quad(face(E.length - 1, k - 1), face(E.length - 1, k), LIP[k], LIP[k - 1], paint(WHITE), V(1, 0, 0)); }
  box(2.248, .815, 0, .06, .23, .98, BLACK, .012);
  for (let i = 0; i < 6; i++) box(2.28, .727 + i * .035, 0, .02, .011, .94, i % 2 ? CHROME2 : CHROME, .003);
  for (const z of [-.24, .24]) box(2.276, .815, z, .018, .19, .014, CHROME2, .003);
  turtle(b);   // the badge
  for (const s of [1, -1]) {
    box(2.225, .815, s * .635, .08, .225, .27, CHROME2, .014);
    box(2.262, .815, s * .63, .02, .175, .225, s > 0 ? LAMP : LAMP2, .008); for (let i = 0; i < 4; i++) box(2.274, .815, s * (.555 + i * .05), .004, .16, .006, LAMP2, .001);
    if (s < 0) for (const [z, r] of [[-.6, .5], [-.67, -.42]]) b.through(put(2.279, .815, z, r, 0, 0), () => box(0, 0, 0, .004, .25, .035, STEEL2, .001));   // (the left one's held together with tape)
    box(2.19, .815, s * .8, .085, .2, .075, AMBER, .014);
    b.quad(...[[2.13, .73], [2.02, .73], [2.02, .9], [2.13, .9]].map(([x, y]) => V(x, y, s * (zAt(x, y, s) + .006))), AMBER, V(0, 0, s));   // lamp wrapped round the corner
  }
  // bumpers: thick, bright on top of black, wrapped round at the ends; the back one hangs low on one side
  const bumper = (x, y, dir, sag, tones) => { for (const [dy, h, d, t] of tones) loft([-1, -.9, -.6, 0, .6, .9, 1].map((u) => { const c = V(x + dir * (.05 * (1 - u * u) - (Math.abs(u) > .95 ? .16 : 0)), y + dy + sag * u, u * .93); return { c, pts: [[1, .7], [.7, 1], [-.7, 1], [-1, .7], [-1, -.7], [-.7, -1], [.7, -1], [1, -.7]].map(([i, j]) => V(c.x + j * d, c.y + i * h, c.z)) }; }), t); };
  bumper(2.3, .52, 1, 0, [[.035, .055, .075, (p, i) => i === 2 ? CHROME2 : CHROME], [-.06, .05, .068, () => BLACK]]);
  bumper(-2.27, .5, -1, -.022, [[.03, .055, .08, (p, i) => i === 5 ? RUST : i % 2 ? CHROME : CHROME2], [-.055, .042, .07, () => BLACK]]);
  for (const s of [1, -1]) box(2.375, .555, s * .42, .04, .13, .05, BLACK, .01);
  box(2.372, .47, 0, .012, .12, .31, PLATE, .003); box(2.379, .47, 0, .004, .05, .22, hue(0x2f4a7c), .001);
  box(-2.4, .42, 0, .22, .05, .07, BLACK, .008); rod([[-2.47, .44, 0], [-2.47, .5, 0]], .014, b.s, () => CHROME, 8); blob(-2.47, .52, 0, .028, .028, .028, b.s, CHROME, 10, 6);   // tow ball

  // ---- the back: two doors with tinted windows, tall lamps, the spare in its cover ----
  const R = section(-2.17, 1), rz = [1, .93, .86, .55, .06, .035, 0], RL = [...R.map((p) => [p.x, p.y, p.z]), ...[.105, .3, .6, .87, 1].map((t) => { const p = wall(0, t, 1); return [p.x, p.y, p.z]; })];
  const back = (j, u) => V(RL[j][0] - .03 * (1 - u * u), RL[j][1] + (j === RL.length - 1 ? 0 : 0), RL[j][2] * u);
  for (const s of [1, -1]) for (let j = 1; j < RL.length; j++) for (let k = 1; k < rz.length; k++) {
    const glass = j > R.length && j < RL.length - 1 && k > 2 && k < 5, gap = k === 6 && j > 2;
    b.quad(back(j - 1, s * rz[k - 1]), back(j - 1, s * rz[k]), back(j, s * rz[k]), back(j, s * rz[k - 1]), glass ? (j + k) % 4 ? GLASS : GLASS2 : gap ? BLACK : j < 6 ? paint(LOWER) : paint(WHITE), V(-1, 0, 0));
  }
  for (let k = 1; k < COLS.length; k++) { const n = RL.length - 1, T = (q) => back(n, COLS[q][1]); b.quad(T(k - 1), T(k), roof(0, k), roof(0, k - 1), paint(WHITE), V(-1, 0, 0)); }
  for (const s of [1, -1]) {
    for (const [y, h, t] of [[1.02, .12, REDL], [.9, .1, REDL2], [.81, .06, AMBER], [.745, .05, LAMP2]]) box(-2.19, y, s * .85, .05, h, .1, t, .01);
    for (const y of [.62, 1.04, 1.56]) box(-2.2 + (y > 1.1 ? .07 : 0), y, s * .765, .03, .07, .045, TRIM, .006);   // hinges
    b.through(put(-2.155, 1.42, s * .42, 0, 0, -.13), () => { box(0, -.232, 0, .012, .016, .6, BLACK, .003); box(0, .232, 0, .012, .016, .6, BLACK, .003); });
  }
  box(-2.225, .98, -.1, .03, .1, .05, BLACK, .008); box(-2.212, .62, -.36, .012, .13, .32, PLATE, .003); box(-2.22, .62, -.36, .004, .055, .23, hue(0x7c2f2f), .001);
  b.through(put(-2.36, 1.02, .4, 0, -Math.PI / 2, 0), () => {   // spare wheel, in a scuffed black vinyl cover
    lathe([[0, -.095], [.3, -.09], [.34, -.06], [.345, .02], [.335, .075], [.3, .1], [.2, .108], [0, .105]], 28, (i, k) => (i === 5 && k % 7 === 2) || (i > 5 && k % 9 === 4) ? TRIM : BLACK);
    lathe([[.312, .1], [.306, .107], [.3, .103]], 28, () => CHROME2);
    // (a tornado stencilled on it)
    for (let i = 0; i < 6; i++) box([-.01, .015, -.012, .012, -.004, .008][i], .13 - i * .047, .111, .3 - i * .05, .026, .004, WHITE2, .0015);
  });
  box(-2.27, 1.02, .4, .14, .2, .2, BLACK, .02);

  // ---- door gaps, handles, badge, mirrors ----
  for (const s of [1, -1]) {
    const line = (pts, w = .006, tone = BLACK) => { for (let i = 1; i < pts.length; i++) { const [A, C] = [pts[i - 1], pts[i]].map(([x, y]) => V(x, y, s * (zAt(x, y, s) + (y > .69 && y < .77 ? .0125 : .0035)))), d = C.clone().sub(A).setZ(0).normalize(), n = V(-d.y, d.x, 0).multiplyScalar(w); b.quad(A.clone().add(n), C.clone().add(n), C.clone().sub(n), A.clone().sub(n), tone, V(0, 0, s)); } };
    const down = (x, y0 = 1.09) => [y0, 1.0, .9, .8, .772, .768, .73, .692, .688, .6, .5, .42].map((y) => [x, y]);
    line(down(-.09)); line(down(1.03, 1.09).filter(([, y]) => y > .66)); line([[1.03, .66], [.985, .58], [.965, .43]]); line([[1.03, 1.09], [1.2, 1.095], [1.45, 1.096]]);
    if (s > 0) { line(down(-1.185).filter(([, y]) => y > .82)); line([[-1.0, .5], [-.985, .43]]); line([[-1.24, 1.0], [-1.6, 1.0], [-2.0, 1.0]], .009); }   // the sliding door and its track
    line([[.965, .42], [.4, .415], [-.09, .42]]);
    if (s < 0) for (const [a, c] of [[[-1.1, .97], [.2, .88]], [[-.9, .94], [-.1, .89]], [[-.3, .99], [.32, .93]]]) line(Array.from({ length: 9 }, (_, i) => [a[0] + (c[0] - a[0]) * i / 8, a[1] + (c[1] - a[1]) * i / 8 + .006 * Math.sin(i * 2)]), .0022, STEEL2);   // long scrapes
    else line(Array.from({ length: 8 }, (_, i) => [-2.05 + i * .1, .93 - i * .008]), .0025, STEEL2);
    for (const x of s > 0 ? [.06, -.24] : [.06]) { const z = s * (zAt(x, .96, s) + .008); box(x, .96, z, .075, .115, .016, BLACK, .005); box(x, .965, z + s * .014, .02, .085, .014, TRIM, .004); }
    for (let i = 0; i < 5; i++) { const x = .55 + i * .042; box(s > 0 ? x : 1.27 - x, .835, s * (zAt(x, .835, s) + .004), .028, .024, .008, CHROME2, .003); }
    b.through(put(1.17, 1.235, s * .93, 0, s * .16, 0), () => { box(.02, -.03, s * .03, .09, .05, .13, BLACK, .012); box(.03, .055, s * .17, .1, .17, .22, BLACK, .03); box(-.024, .055, s * .17, .008, .135, .185, GLASS2, .003); b.quad(V(-.0295, .01, s * .13), V(-.0295, .01, s * .16), V(-.0295, .1, s * .19), V(-.0295, .1, s * .16), GLARE, V(-1, 0, 0)); });
  }
  disc(-1.72, .92, -(zAt(-1.72, .92, -1) + .004), .085, 14, TRIM, V(0, 0, -1)); disc(-1.72, .92, -(zAt(-1.72, .92, -1) + .008), .076, 14, WHITE2, V(0, 0, -1));   // fuel flap

  // ---- inside: floor, dash, wheel, seats, and a rack of screens behind them ----
  b.quad(V(-.72, .44, -.9), V(1.4, .44, -.9), V(1.4, .44, .9), V(-.72, .44, .9), CARPET, UP);
  b.quad(V(1.42, .37, -.93), V(1.42, .37, .93), V(1.42, 1.14, .93), V(1.42, 1.14, -.93), DASH2, V(-1, 0, 0));
  loft([-.9, -.86, .86, .9].map((z, i) => ({ c: V(1.24, 1.04, z), pts: [[.99, .9], [.97, 1.02], [1.02, 1.13], [1.12, 1.165], [1.5, 1.15], [1.5, .86], [1.1, .84]].map(([x, y]) => V(x, y, z)) })), (p, i, k) => k === 1 || k === 0 ? DASH2 : DASH);
  loft([-.66, -.62, -.26, -.22].map((z, i) => ({ c: V(1.05, 1.15, z), pts: [[.955, 1.08], [.97, 1.2 - (i % 3 ? 0 : .02)], [1.16, 1.21 - (i % 3 ? 0 : .02)], [1.24, 1.14], [1.1, 1.06]].map(([x, y]) => V(x, y, z)) })), () => DASH2);
  for (const [z, r] of [[-.53, .045], [-.42, .045], [-.33, .028]]) { b.through(put(.956, 1.137, z, 0, -Math.PI / 2, .13), () => { disc(0, 0, .004, r, 14, BLACK); disc(0, 0, .007, r * .86, 14, TRIM); b.quad(V(-.002, 0, .01), V(.002, 0, .01), V(r * .5 + .002, r * .5, .01), V(r * .5, r * .5 + .003, .01), REDL, V(0, 0, 1)); }); }
  box(.96, 1.0, .02, .04, .2, .24, BLACK, .008); for (let i = 0; i < 3; i++) box(.937, 1.06 - i * .055, .02, .008, .034, .2, i === 1 ? SCREEN2 : TRIM, .003);
  box(.98, .8, .02, .16, .2, .2, TRIM, .02); rod([[.9, .86, .1], [.86, .72, .13], [.88, .62, .09], [.93, .72, .06], [.93, .84, .05]], .006, b.s, () => CABLE, 5); box(.895, .87, .1, .04, .07, .05, BLACK, .01);   // a CB and its curly lead
  b.through(put(1.1, 1.2, .5, 0, 0, 0), () => { box(-.02, -.02, 0, .22, .022, .3, TRIM, .006); b.through(put(.1, 0, 0, 0, 0, -.3), () => { box(0, .1, 0, .014, .2, .3, TRIM, .005); box(-.0085, .1, 0, .003, .17, .26, SCREEN, .001); for (const [y, z, r, t] of [[.1, .02, .06, SCREEN2], [.115, .04, .035, ECHO], [.12, .045, .016, REDL]]) disc(-.0105 - r * .001 - (t === REDL ? .002 : t === ECHO ? .001 : 0), y, z, r, 9, t, V(-1, 0, 0)); }); });   // laptop showing the storm
  b.through(STEER, () => {   // steering wheel
    const N = 28, r = RIM; for (let k = 0; k < N; k++) rod([0, .5, 1].map((q) => { const a = (k + q) / N * TAU; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), .0145, b.s, () => k % 4 ? BLACK : TRIM, 6);
    for (const a of [-.15, Math.PI + .15, -Math.PI / 2]) rod([[0, 0, -.03], [Math.cos(a) * .09, Math.sin(a) * .09, -.018], [Math.cos(a) * r, Math.sin(a) * r, 0]], [.02, .014, .012], b.s, () => TRIM, 6);
    blob(0, 0, -.022, .055, .045, .022, b.s, TRIM, 12, 5);
  });
  rod([[.82, 1.06, -.43], [1.0, .98, -.43]], .03, b.s, () => BLACK, 8);
  for (const z of [-.43, .43]) {
    const cloth = (p, i, k) => (i + k) % 3 ? SEAT : SEAT2;
    b.through(put(.3, .64, z, 0, 0, .1), () => { box(.02, 0, 0, .52, .15, .5, cloth, .045); for (const s of [1, -1]) box(.02, .05, s * .2, .5, .09, .09, SEAT2, .03); });
    b.through(put(.04, .7, z, 0, 0, .2), () => { box(-.03, .3, 0, .14, .64, .48, cloth, .05); for (const s of [1, -1]) box(.03, .28, s * .195, .09, .5, .08, SEAT2, .03); box(-.02, .72, 0, .1, .17, .26, SEAT2, .035); });
    box(.28, .5, z, .4, .12, .36, BLACK, .01);
  }
  b.quad(V(-.6, .44, -.92), V(-.6, .44, .92), V(-.62, 1.71, .8), V(-.62, 1.71, -.8), DASH2, V(1, 0, 0)); b.quad(V(-.62, 1.71, -.8), V(-.62, 1.71, .8), V(-.62, 1.81, .55), V(-.62, 1.81, -.55), DASH2, V(1, 0, 0));
  for (const [y, z, h, w, kind] of [[1.5, 0, .24, .34, 1], [1.5, .42, .24, .34, 2], [1.5, -.42, .24, .34, 0], [1.2, 0, .22, .46, 3], [1.2, .5, .22, .34, 3], [1.2, -.5, .22, .34, 1]]) {
    box(-.56, y, z, .1, h, w, TRIM, .012);
    if (kind === 3) { for (let i = 0; i < 10; i++) box(-.505, y + (i % 2 ? .05 : -.04), z - w * .4 + i * w * .088, .01, .022, .022, [REDL, SCREEN2, ECHO, CHROME][i % 4], .004); } else { box(-.507, y, z, .008, h * .76, w * .82, SCREEN, .003); for (const [r, t, d] of [[.07, SCREEN2, 0], [.04, ECHO, .0015], [.018, REDL, .003]]) disc(-.5 + d, y + .01 * kind, z + (kind - 1) * .04 + d * 6, r, 9, t, V(1, 0, 0), r * 1.3); }
  }
  rod([[-.5, 1.4, .22], [-.44, 1.2, .26], [-.42, .9, .2], [-.5, .5, .24]], .01, b.s, () => CABLE, 5);
  box(.86, 1.68, 0, .035, .065, .2, BLACK, .014);   // mirror, with a pine-tree freshener hanging from it
  rod([[.845, 1.65, 0], [.845, 1.6, 0]], .0015, b.s, () => WHITE2, 3); for (let i = 0; i < 3; i++) { const y = 1.6 - i * .02, w = .012 + i * .007, P = (d, z) => V(.845 + d * .0015, y - (z ? .026 : 0), z); for (const d of [1, -1]) b.tri(P(d, 0), P(d, -w), P(d, w), hue(0x2f7a3a), V(d, 0, 0)); }

  // ---- on the roof: rack, whip antennas, the dish, a wind gauge, the radar's stand, beacons ----
  const top = 1.855;
  for (const s of [1, -1]) {
    rod([[-2.0, top - .05, s * .66], [-1.95, top + .055, s * .66], [-.6, top + .06, s * .66], [.5, top + .055, s * .66], [.58, top - .05, s * .66]], .016, b.s, () => BLACK, 7);
    for (const x of [-1.5, -1.0, -.5, 0]) box(x, top + .005, s * .66, .05, .09, .035, BLACK, .008);
  }
  for (const x of [-1.72, -1.1, .36]) rod([[x, top + .062, -.7], [x, top + .062, .7]], .015, b.s, () => ALU2, 6);
  const whip = (x, z, h, lean, r, load) => { const y = top + .06; box(x, y + .012, z, .045, .05, .045, BLACK, .01); rod([[x, y, z], [x, y + .1, z], [x, y + .11, z]], [.013, .012, .006], b.s, () => CHROME, 7); rod(Array.from({ length: 7 }, (_, i) => { const q = i / 6; return [x - lean * q * q, y + .1 + (h - .1) * q, z]; }), Array.from({ length: 7 }, (_, i) => r * (1 - .55 * i / 6)), b.s, (p, i) => i % 6 === 5 ? WHITE2 : BLACK, 5); if (load) rod([[x - lean * load ** 2, y + .1 + (h - .1) * load, z], [x - lean * (load + .07) ** 2, y + .1 + (h - .1) * (load + .07), z]], .013, b.s, () => TRIM, 7); };
  whip(.36, .56, 1.25, .1, .006, .3); whip(.36, -.5, 1.55, .14, .0065, 0); whip(-1.1, -.62, 1.05, .1, .006, .4); whip(-1.72, -.55, 1.75, .18, .007, .35); whip(-1.95, .66, .8, .06, .006, 0);
  rod([[-1.1, top + .05, .5], [-1.1, top + .72, .5]], [.016, .013], b.s, () => ALU, 7);   // wind gauge: three cups and a vane
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .4, c = Math.cos(a), q = Math.sin(a); rod([[-1.1, top + .74, .5], [-1.1 + c * .12, top + .74, .5 + q * .12]], .004, b.s, () => BLACK, 4); blob(-1.1 + c * .14, top + .74, .5 + q * .14, .032, .032, .032, b.s, BLACK, 8, 5); }
  rod([[-1.27, top + .58, .5], [-.95, top + .58, .5]], .006, b.s, () => ALU2, 5); box(-1.25, top + .58, .5, .12, .11, .006, REDL, .002); rod([[-.95, top + .58, .5], [-.9, top + .58, .5]], [.012, .002], b.s, () => ALU2, 6);
  // satellite dish, tipped up at the sky behind
  box(-1.62, top + .03, .08, .24, .05, .24, TRIM, .01); rod([[-1.62, top + .03, .08], [-1.62, top + .3, .08]], .028, b.s, () => ALU, 8); box(-1.62, top + .33, .08, .1, .1, .12, TRIM, .02);
  b.through(put(-1.66, top + .42, .08, 0, -2.3, 0).multiply(put(0, 0, 0, -.62, 0, 0)), () => {
    const bowl = Array.from({ length: 7 }, (_, i) => { const r = .4 * i / 6; return [r, .55 * r * r * 1.6]; });
    lathe([...bowl].reverse(), 26, (i, k) => (i + k * 3) % 9 === 0 ? DISH2 : DISH); lathe(bowl.map(([r, z]) => [r, z - .012]), 26, (i, k) => k % 5 ? DISH2 : ALU2); lathe([[.4, .1288], [.408, .134], [.4, .1408]], 26, () => ALU2);
    for (const a of [-Math.PI / 2, .6, Math.PI - .6]) rod([[Math.cos(a) * .36, Math.sin(a) * .36, .115], [Math.cos(a) * .04, Math.sin(a) * .04, .42]], .008, b.s, () => ALU2, 5);
    b.through(put(0, 0, .42), () => { lathe([[0, -.05], [.045, -.045], [.05, 0], [.035, .06], [0, .07]], 12, (i) => i === 4 ? BLACK : RADOME); });
    box(0, 0, -.05, .16, .16, .07, ALU2, .012);
  });
  // the radar's stand
  loft([[-.34, top - .03, .2], [-.34, top + .03, .19], [-.34, top + .08, .1], [-.34, top + .16, .085], [-.34, top + .2, .085]].map(([x, y, r]) => { const q = sculptorRing(x, y, r); return q; }), (p, i) => i === 1 ? TRIM : i === 4 ? BLACK : ALU);
  box(-.34, top - .005, .0, .5, .03, .5, TRIM, .008);
  for (const s of [1, -1]) { lathe2(b, .5, top + .06, s * .32, .055, .09, AMBER); box(.5, top + .02, s * .32, .15, .045, .15, BLACK, .01); }
  box(-1.05, top + .11, -.28, .5, .16, .4, (p, i, k) => k % 4 === 0 ? TRIM : ALU2, .02); for (const x of [-1.2, -.9]) box(x, top + .11, -.075, .05, .06, .014, CHROME, .004);   // instrument case
  rod([[-1.3, top + .06, -.2], [-1.45, top + .03, -.05], [-1.62, top + .04, .02]], .009, b.s, () => CABLE, 5); rod([[-.8, top + .06, -.28], [-.6, top + .02, -.2], [-.46, top + .03, -.08]], .009, b.s, () => CABLE, 5); rod([[-1.1, top + .07, .5], [-.8, top + .01, .42], [-.5, top + .02, .16]], .007, b.s, () => CABLE, 5);
  return b.geometry();
}
// the badge: a gold turtle walking along the ground, side on, on a black oval in the middle of the grille
function turtle(b) {
  const { lathe } = kitTools(b), S = .088;
  const shell = Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI; return [-.08 + .72 * Math.cos(a), -.05 + .62 * Math.sin(a) ** .92]; });
  const body = [[-1.02, -.25], [-.78, -.12], [.6, -.12], [.67, 0], [.74, .17], [.84, .28], [.97, .31], [1.09, .25], [1.14, .14], [1.08, .05], [.95, .01], [.88, -.08], [.8, -.23], [.68, -.33],   // tail, back, neck and head
    [.75, -.5], [.87, -.62], [.87, -.7], [.62, -.7], [.5, -.52], [.42, -.36], [.36, -.36], [.28, -.52], [.26, -.7], [.03, -.7], [.05, -.52], [.11, -.37],   // front legs, one reaching out
    [-.18, -.37], [-.14, -.52], [-.05, -.62], [-.05, -.7], [-.3, -.7], [-.37, -.54], [-.43, -.38], [-.5, -.38], [-.58, -.54], [-.72, -.7], [-.97, -.7], [-.93, -.6], [-.8, -.42], [-.8, -.25]];   // hind legs, one pushing off
  b.through(put(2.292, .815, 0, 0, Math.PI / 2, 0).multiply(new THREE.Matrix4().makeScale(1.3, 1, 1)), () => { lathe([[.108, -.012], [.108, .004], [.101, .008], [.099, .005]], 32, () => CHROME); lathe([[.099, .005], [0, .005]], 32, () => BLACK); });
  for (const shape of [shell, body, [[-.72, -.77], [.72, -.77], [.72, -.82], [-.72, -.82]]]) {   // (the last: the ground)
    const line = shape.map(([x, y]) => new THREE.Vector2(-x * S, (y + .1) * S)), P = (v, x) => V(x, .815 + v.y, v.x);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(line, [])) b.tri(P(line[i], 2.304), P(line[j], 2.304), P(line[k], 2.304), GOLD, V(1, 0, 0));
    const cw = THREE.ShapeUtils.area(line) < 0 ? 1 : -1; line.forEach((v, i) => { const w = line[(i + 1) % line.length]; b.quad(P(v, 2.304), P(w, 2.304), P(w, 2.297), P(v, 2.297), GOLD, V(0, (w.x - v.x) * cw, -(w.y - v.y) * cw)); });
  }
}

const sculptorRing = (x, y, r, n = 14) => ({ c: V(x, y, 0), pts: Array.from({ length: n }, (_, k) => V(x + Math.cos(k / n * TAU) * r, y, Math.sin(k / n * TAU) * r)) });
const lathe2 = (b, x, y, z, r, h, tone) => b.through(put(x, y, z, -Math.PI / 2, 0, 0), () => kitTools(b).lathe([[0, h], [r * .7, h * .92], [r * .95, h * .7], [r, 0]].reverse(), 12, (i, k) => k % 3 ? tone : lerp3(tone, LAMP, .35)));

// a wheel, its outside toward +Z: worn tyre, plain steel with round holes, a dull hub cap. The four differ a little
function wheelInto(b, side, missing) {
  const { lathe, disc } = kitTools(b);
  b.through(side > 0 ? put(0, 0, 0) : put(0, 0, 0, 0, Math.PI, 0), () => {
    lathe([[.2, -.1], [.3, -.105], [.336, -.09], [WHEEL, -.066], [WHEEL, -.03], [.338, -.027], [.338, -.018], [WHEEL, -.015], [WHEEL, .015], [.338, .018], [.338, .027], [WHEEL, .03], [WHEEL, .066], [.336, .09], [.31, .103], [.262, .108], [.215, .1]], 32, (i, k) => i === 5 || i === 6 || i === 7 || i === 9 || i === 10 || i === 11 ? BLACK : i > 2 && i < 14 && (k + (i > 8 ? 1 : 0)) % 2 ? TYRE2 : i === 15 ? TYRE2 : TYRE);
    lathe([[.215, .1], [.222, .108], [.212, .11], [.2, .098], [.192, .062], [.17, .056], [.112, .064], [.1, .078], [.075, .08]], 28, (i, k) => i < 4 ? (k % 9 ? STEEL : RUST) : i === 5 ? STEEL2 : STEEL);
    lathe(missing ? [[.075, .08], [.045, .072], [.04, .1], [0, .104]] : [[.075, .08], [.07, .104], [.05, .118], [0, .122]], 16, (i, k) => missing ? (k % 4 ? STEEL2 : RUST) : i === 1 ? STEEL2 : CHROME);
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; disc(Math.cos(a) * .143, Math.sin(a) * .143, .0655, .0215, 10, HOLE); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.through(put(Math.cos(a) * .088, Math.sin(a) * .088, .078), () => lathe([[.01, 0], [.01, .014], [0, .015]], 6, () => CHROME2)); }
    lathe([[0, -.1], [.2, -.1]], 20, () => BLACK);
  });
}
export function frontWheelGeometry(side) { const b = new Kit(); wheelInto(b, side, side < 0); return b.geometry(); }
export function rearWheelsGeometry() { const b = new Kit(); for (const s of [1, -1]) b.through(put(0, 0, s * HALF), () => wheelInto(b, s, s > 0)); rodBetween(b); return b.geometry(); }
const rodBetween = (b) => sculptor(b).rod([[0, 0, -.7], [0, 0, .7]], .04, b.s, () => TRIM, 8);

// the radar's turning head: a curved open-mesh reflector, its feed horn held out in front, a balance weight behind
export function radarGeometry() {
  const b = new Kit(), { box, rod, blob } = kitTools(b), W = .66, H = .24, at = (y, z) => [-.13 + .42 * z * z + .5 * y * y, .3 + y, z];
  box(0, .03, 0, .2, .07, .2, BLACK, .02); box(-.06, .16, 0, .09, .24, .13, ALU, .015); box(-.15, .28, 0, .1, .12, .2, ALU2, .015); box(-.26, .27, 0, .14, .09, .12, BLACK, .015);
  for (let j = 0; j <= 8; j++) { const y = -H + j * H / 4, edge = j === 0 || j === 8, w = W * (edge ? .9 : 1); rod(Array.from({ length: 13 }, (_, i) => at(y, -w + i * w / 6)), edge ? .013 : .0065, b.s, () => edge ? REDL : ALU, 5); }
  for (let i = 0; i <= 16; i++) { const z = -W + i * W / 8, h = Math.abs(i - 8) === 8 ? H * .75 : H, thick = i % 4 === 0; rod(Array.from({ length: 5 }, (_, j) => at(-h + j * h / 2, z)), thick ? .011 : .0055, b.s, () => thick ? RADOME : ALU, 5); }
  for (const s of [1, -1]) rod([at(-H, s * .2), [.18, .14, s * .06], [.3, .26, s * .02]], .01, b.s, () => ALU2, 6);
  rod([[.0, .06, 0], [.18, .1, 0], [.31, .24, 0]], .014, b.s, () => ALU2, 7);
  b.through(put(.3, .3, 0), () => { const { loft } = sculptor(b); loft([[-.07, .055, .085], [0, .03, .04], [.03, .03, .03], [.1, .026, .026]].map(([x, h, w]) => ({ c: V(x, 0, 0), pts: [[h, w], [-h, w], [-h, -w], [h, -w]].map(([y, z]) => V(x, y, z)) })), (p, i) => i === 0 ? BLACK : RADOME); });
  return b.geometry();
}

// ---------- the two men ----------
// his trunk under his clothes: [height, middle, front, back, half width, squareness]. The driver has a bit of a paunch
const SLIM = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .112, .115, .18, .88], [.89, .004, .118, .132, .188, .86], [.95, .002, .114, .13, .18, .84], [1.01, .001, .108, .118, .168, .82], [1.06, .002, .106, .112, .162, .82],
  [1.14, .004, .11, .114, .167, .82], [1.22, .006, .12, .122, .178, .82], [1.3, .008, .13, .13, .192, .82], [1.37, .008, .136, .136, .204, .82], [1.43, .004, .128, .136, .206, .82], [1.485, 0, .105, .122, .194, .84], [1.527, 0, .085, .1, .165, .9], [1.556, .002, .07, .08, .098, 1],
];
const STOUT = SLIM.map(([y, x, f, k, w, q]) => { const g = Math.exp(-(((y - 1.1) / .13) ** 2)); return [y, x, f + .06 * g, k + .006, w + .018 * g + .004, q]; });
const ARM = [[1.531, 0, .032, .034, .19, .038], [1.517, 0, .049, .051, .2, .051], [1.482, 0, .059, .061, .21, .056], [1.432, 0, .061, .062, .221, .055], [1.352, .003, .057, .058, .236, .052], [1.3, .004, .054, .054, .245, .049],
  [1.25, .003, .049, .051, .253, .046], [1.2, .001, .046, .049, .262, .044], [1.15, .004, .05, .048, .266, .045], [1.1, .007, .052, .049, .27, .046], [1.045, .011, .046, .043, .275, .041], [.99, .015, .036, .034, .28, .032], [.962, .017, .031, .029, .283, .027]];
const LEG = [
  [.955, 0, .115, .13, .088, 0, .104], [.89, .004, .124, .14, .097, 1, .105], [.81, .004, .118, .128, .099, 2, .108], [.7, .006, .108, .112, .094, 2, .106], [.6, .007, .099, .099, .087, 3, .103], [.555, .012, .1, .091, .085, 4, .102],
  [.515, .014, .099, .087, .084, 5, .102], [.465, .007, .092, .092, .083, 6, .102], [.38, 0, .087, .096, .083, 7, .104], [.28, 0, .084, .093, .082, 7, .107], [.2, .002, .084, .092, .083, 7, .109], [.13, .004, .088, .094, .086, 8, .11], [.092, .004, .09, .096, .087, 8, .11]];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
const seatAt = (y, z) => { const k = .75 * ease((.98 - y) / .19) * ease(Math.abs(z) / .1); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };
const SKULL = [[1.586, .06, .027, .034, .02], [1.597, .053, .058, .06, .037], [1.618, .039, .076, .08, .051], [1.632, .032, .0775, .083, .0575], [1.644, .028, .0795, .086, .061], [1.656, .025, .082, .09, .064], [1.671, .022, .084, .097, .067], [1.686, .02, .084, .104, .07],
  [1.7, .019, .0845, .107, .072], [1.716, .018, .084, .11, .073], [1.73, .018, .0815, .111, .073], [1.744, .018, .08, .112, .073], [1.754, .018, .083, .112, .074], [1.764, .018, .087, .112, .076], [1.79, .014, .087, .108, .076], [1.815, .008, .072, .09, .064]];
// cloth with folds and grubby patches, from three tones
const cloth = (T, dirt, much = .4) => (p, i, k) => { const t = T[fleck(i, k) < 4 ? 1 : fleck(i, k) > 8 ? 2 : 0]; return (q) => lerp3(t, dirt, clamp((patch(q, 4) - .6) * much + (patch(V(q.x * 1.7, q.y * 1.8, q.z * 1.6), 8) - .66) * much, 0, .5)); };

const MEN = {
  driver: { trunk: STOUT, trousers: [0x5d6844, 0x535d3c, 0x69754e, 0x3f472e].map(hue), dirt: hue(0x7a6d52), hair: [0x5a4030, 0x4c3527, 0x6a4c39].map(hue), sleeve: 1.262 },
  passenger: { trunk: SLIM, trousers: [0x4f7099, 0x46658c, 0x5d80a9, 0x334c6c].map(hue), dirt: hue(0x8d8a7c), hair: [0x2b211c, 0x231a16, 0x382b24].map(hue), sleeve: 0 },
};

export function manGeometry(who) {
  const M = MEN[who], drives = who === 'driver', TR = M.trunk;
  const b = new Kit(), { ring, loft, blob, bar, rod } = kitTools(b), { on, panel } = tailor(b, TR, seatAt, drives ? hue(0x8b7a55) : hue(0x0c4fae));
  const slab = (c, u, v, s) => ({ c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const p = c.clone().addScaledVector(u, i).addScaledVector(v, j); p.s = s; return p; }) });
  const at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  const row = (y) => { let i = 1; while (i < TR.length - 1 && TR[i][0] < y) i++; const A = TR[i - 1], C = TR[i], k = (y - A[0]) / (C[0] - A[0]); return A.map((v, j) => v + (C[j] - v) * k); };
  const shell = (y, off, n = 18) => { const [, cx, f, bk, w, sq] = row(y), R = ring(y, cx, 0, f + off, bk + off, w + off, boneAt(y), n, sq); for (const p of R.pts) p.s = seatAt(y, p.z); return R; };
  const legs = cloth(M.trousers, M.dirt, .5), hd = one('head');

  // ---- trousers, a belt, and shoes ----
  loft([shell(.79, .002), shell(.835, .004), shell(.89, .005), shell(.95, .006), shell(.99, .007), shell(1.03, .006)], (p, i, k) => legs(p, i, k), [true, false]);
  loft([shell(.992, .006), shell(.992, .013), shell(1.024, .013), shell(1.024, .005)], () => hue(0x3a2a1d), [false, false]);
  { const p = on(1.008, 0, 1, .017); b.s = one('hips'); kitTools(b).box(p.x, p.y, 0, .01, .036, .05, GOLD, .003); }
  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    const JOIN = [mix('hips', thigh, .35), mix('hips', thigh, .65), one(thigh), mix(thigh, shin, .15), mix(thigh, shin, .35), mix(thigh, shin, .55), mix(thigh, shin, .85), one(shin), mix(shin, foot, .25)];
    loft([...LEG.map(([y, x, f, bk, w, j, z]) => ring(y, x, s * z, f, bk, w, JOIN[j], 12, .9)), ring(.094, .004, s * .11, .06, .065, .058, JOIN[8], 12, .9)], (p, i, k) => i > 11 ? M.trousers[3] : legs(p, i + (s > 0 ? 3 : 8), k), [false, true]);
    // side seam, and a slash pocket's edge at the top of it
    const seam = LEG.slice(1, 12).map(([y, x, , , w, j, z]) => [-.0045, .0045].map((d) => at(x + d, y, s * (z + w + .0025), JOIN[j])));
    for (let i = 1; i < seam.length; i++) b.quad(seam[i - 1][0], seam[i - 1][1], seam[i][1], seam[i][0], M.trousers[3], V(0, 0, s));
    shoe(b, s, drives, foot, shin);

    // ---- arms ----
    const bones = (y) => y > 1.27 ? one(arm) : y > 1.24 ? mix(arm, fore, .15) : y > 1.19 ? mix(arm, fore, .5) : y > 1.14 ? mix(arm, fore, .85) : y > .97 ? one(fore) : mix(fore, hand, .35);
    const sleeve = (y, off, n = 14) => { let i = 1; while (i < ARM.length - 1 && ARM[i][0] > y) i++; const A = ARM[i - 1], C = ARM[i], k = (y - A[0]) / (C[0] - A[0]), [, x, f, bk, z, w] = A.map((v, j) => v + (C[j] - v) * k); return ring(y, x, s * z, f + off, bk + off, w + off, bones(y), n, .94); };
    const flesh = (p, i, k) => fleck(i, k) < 3 ? SKIN2 : SKIN;
    if (drives) {   // a tee shirt's short sleeve, and a bare forearm with a watch on the left
      loft([1.34, 1.3, 1.25, 1.2, 1.15, 1.1, 1.045, .99, .962].map((y) => sleeve(y, 0)), flesh, [false, false]);
      loft([[1.531, .003], [1.517, .005], [1.482, .007], [1.432, .009], [1.39, .012], [1.352, .014], [1.31, .017], [1.272, .018], [1.268, .018], [1.268, .006], [1.31, .003]].map(([y, o]) => sleeve(y, o)), (p, i, k) => i > 8 ? TEE[3] : i > 6 ? TEE[1] : tee(p, i, k), [true, false]);
      if (s < 0) watch(b, sleeve);
    } else {   // a shiny blue sleeve, creased at the elbow and gathered into an elastic cuff
      loft([[1.531, .006], [1.517, .01], [1.482, .014], [1.432, .016], [1.392, .02], [1.352, .017], [1.31, .022], [1.27, .015], [1.24, .021], [1.215, .013], [1.19, .021], [1.16, .014], [1.12, .021], [1.07, .018], [1.03, .021], [1.0, .017], [.985, .009]].map(([y, o]) => sleeve(y, o)), (p, i, k) => wind(p, i, k), [true, false]);
      loft([[.987, .008], [.987, .013], [.967, .012], [.967, .002]].map(([y, o]) => sleeve(y, o)), (p, i, k) => k % 2 ? COAT[3] : COAT[1], [false, false]);
    }
    if (drives || s < 0) fist(b, s, flesh); else camHand(b, flesh);
  }

  // ---- what he wears on top ----
  if (drives) {
    loft([[1.0, .012], [1.004, .016], [1.05, .012], [1.14, .009], [1.22, .008], [1.3, .008], [1.37, .008], [1.43, .008], [1.485, .007], [1.527, .006], [1.55, .005]].map(([y, o]) => shell(y, o)), (p, i, k) => tee(p, i, k), [false, false]);
    loft([ring(1.536, .002, 0, .079, .083, .088, one('chest'), 18), ring(1.556, .003, 0, .074, .076, .079, one('chest'), 18), ring(1.56, .003, 0, .067, .069, .071, one('chest'), 18), ring(1.545, .003, 0, .06, .063, .063, one('chest'), 18)], (p, i) => i === 1 ? TEE[3] : TEE[1], [false, false]);
    vest(b, row);
  } else {
    // the jacket: thin crackly nylon, blown out a little and drawn in at the hem, creased all over
    loft([[.872, .008], [.866, .016], [.89, .026], [.92, .034], [.96, .033], [1.0, .037], [1.04, .031], [1.08, .038], [1.13, .033], [1.18, .038], [1.23, .03], [1.28, .033], [1.33, .026], [1.38, .026], [1.43, .02], [1.485, .016], [1.527, .012], [1.55, .01]].map(([y, o]) => shell(y, o, 26)), (p, i, k) => i < 3 ? COAT[3] : wind(p, i, k), [false, false]);
    const zip = [.885, .93, .98, 1.04, 1.1, 1.17, 1.24, 1.31, 1.38, 1.44, 1.5, 1.535].map((y) => [y, .03 + .009 * (y < 1.3 ? 1 : 0) - .016 * clamp((y - 1.36) / .15, 0, 1)]);   // its zip, on a tape of yellow, orange and navy
    const strip = (z0, z1, tone, d) => { for (let i = 1; i < zip.length; i++) { const P = (j, z) => on(zip[j][0], z, 1, zip[j][1] + d); b.quad(P(i - 1, z0), P(i - 1, z1), P(i, z1), P(i, z0), tone, V(1, 0, 0)); } };
    strip(-.0225, -.0135, NAVY, .006); strip(-.0135, -.0055, BAND, .0065); strip(.0055, .0135, BAND, .0065); strip(.0135, .0225, NAVY, .006); strip(-.0055, .0055, BAND2, .0085);
    for (let i = 0; i < 40; i++) { const y = .892 + i * .0158, z = zip.findIndex(([q]) => q > y), [A, C] = [zip[Math.max(0, z - 1)], zip[z < 0 ? 11 : z]], k = clamp((y - A[0]) / (C[0] - A[0] || 1), 0, 1), o = A[1] + (C[1] - A[1]) * k + .0105; b.quad(on(y, -.0035, 1, o), on(y, .0035, 1, o), on(y + .007, .0035, 1, o), on(y + .007, -.0035, 1, o), GOLD, V(1, 0, 0)); }
    for (const s of [1, -1]) {   // slanted pockets, each with a zip in the same colours
      const P = (k, d, o) => on(1.13 - .13 * k, s * (.085 + .05 * k + d), 1, .044 + o);
      for (let i = 0; i < 4; i++) { b.quad(P(i / 4, -.011, 0), P(i / 4, .011, 0), P((i + 1) / 4, .011, 0), P((i + 1) / 4, -.011, 0), NAVY, V(1, 0, 0)); b.quad(P(i / 4, -.0045, .003), P(i / 4, .0045, .003), P((i + 1) / 4, .0045, .003), P((i + 1) / 4, -.0045, .003), BAND, V(1, 0, 0)); }
    }
    { const P = (y, z, o) => on(y, z, 1, .031 + o); b.quad(P(1.345, .07, .001), P(1.345, .125, .001), P(1.363, .125, .001), P(1.363, .07, .001), TEETH, V(1, 0, 0)); b.quad(P(1.35, .075, .004), P(1.35, .12, .004), P(1.358, .12, .004), P(1.358, .075, .004), BAND2, V(1, 0, 0)); }   // the maker's tab on his chest
    // the hood, rolled into its collar, and its cords
    const roll = (y, r) => ring(y, .002 - (y - 1.55) * .1, 0, r, r + .018, r + .006, one('chest'), 20);
    loft([roll(1.522, .086), roll(1.532, .108), roll(1.556, .116), roll(1.582, .108), roll(1.597, .09), roll(1.592, .075), roll(1.56, .068)], (p, i, k) => i > 4 ? COAT[3] : wind(p, i, k), [false, false]);
    for (const s of [1, -1]) { const e = on(1.4, s * .036, 1, .034), m = on(1.47, s * .034, 1, .03); rod([[.1, 1.56, s * .03], [m.x + .002, 1.47, s * .034], [e.x, 1.4, s * .036]], .0032, one('chest'), () => TEETH, 5); blob(e.x, 1.395, s * .036, .006, .009, .006, one('chest'), BAND, 7, 4); }
  }

  // ---- neck, head and face ----
  loft([ring(1.5, 0, 0, .056, .058, .06, one('chest'), 14), ring(1.57, .004, 0, .058, .06, .06, mix('chest', 'head', .4), 14), ring(1.63, .012, 0, .058, .062, .06, hd, 14), ring(1.68, .014, 0, .048, .058, .054, hd, 14)], (p, i, k) => fleck(i, k) < 5 ? SKIN2 : SKIN, [false, false]);
  const F = tailor(b, SKULL.map((q) => [...q, .96]), () => hd, SKIN2), HAIR = M.hair, box = (z, y, x, v, h, tw = 0) => slab(at(x, y, z, hd), V(v, 0, 0), V(0, h, tw), hd);
  loft(SKULL.map(([y, x, f, bk, w]) => ring(y, x, 0, f, bk, w, hd, 22, .96)), (p, i, k, n) => {
    const m = front(k, n) * 14 / n, c = fleck(i, k) < 4 ? SKIN2 : SKIN;
    if (m >= 5 && p.y > 1.7) return HAIR[1];
    if (p.y < 1.668 && m < 6) return lerp3(c, HAIR[0], drives ? .22 : .12);
    return (q) => lerp3(c, FLUSH, clamp(.9 * near(q, .095, 1.69, Math.sign(q.z) * .052, .042), 0, .5));
  });
  const wide = drives ? 1.18 : 1;   // the nose
  loft([[.094 - .012, 1.738, .008, .007], [.103, 1.727, .011, .0085], [.112, 1.713, .0135, .0105 * wide], [.1195, 1.701, .0125, .0145 * wide], [.118, 1.692, .009, .0135 * wide], [.1, 1.686, .008, .01]].map(([x, y, d, w]) => { const c = at(x - d, y, 0, hd); return { c, pts: [[1, .5], [.55, 1], [-1, 1], [-1, -1], [.55, -1], [1, -.5]].map(([i, j]) => at(c.x + i * d, y, j * w, hd)) }; }), (p, i) => i > 2 ? lerp3(SKIN2, FLUSH, .35) : SKIN);
  for (const s of [1, -1]) {
    blob(.0965, 1.6955, s * .0125 * wide, .011, .0075, .0065, hd, lerp3(SKIN2, FLUSH, .25), 8, 4);
    blob(-.002, 1.708, s * .0805, .02, .03, .011, hd, (p) => p.x > 0 ? SKIN2 : SKIN, 10, 5); blob(.004, 1.708, s * .0895, .009, .016, .004, hd, lerp3(SKIN2, FLUSH, .3), 8, 3);
    // eyes wide with excitement, brows up
    if (!drives && s < 0) { blob(.0905, 1.7345, s * .0325, .0135, .0118, .0165, hd, SKIN2, 10, 5); loft([[.017, 1.7325, .1005], [.0325, 1.7285, .1035], [.049, 1.7325, .092]].map(([z, y, x]) => box(s * z, y, x, .003, .0014)), () => INK); } else {   // (the passenger's left eye is screwed shut)
    blob(.0905, 1.7355, s * .0325, .0125, .0112, .0155, hd, EYE, 10, 5); blob(.1018, 1.7355, s * .0315, .0032, .0074, .007, hd, drives ? hue(0x4a6f8a) : hue(0x4f3119), 9, 3); blob(.1046, 1.7358, s * .0315, .0016, .004, .0038, hd, INK, 8, 3);
    }
    loft([box(s * .0165, 1.7445, .0985, .007, .0033), box(s * .0325, 1.7495, .1, .0075, .0034), box(s * .049, 1.7435, .0905, .007, .0033)], () => SKIN2);
    loft([[.0135, 1.7635, .1065, .003], [.027, 1.7695, .108, .0042], [.043, 1.769, .1025, .004], [.057, 1.7605, .0885, .0025]].map(([z, y, x, h]) => box(s * z, y, x, .006, h)), () => HAIR[1]);
  }
  if (drives) {
    // a full brown moustache, brushed down over his lip, and a closed mouth under it
    for (const s of [1, -1]) loft([[0, 1.677, .1095, .0085], [.012, 1.6775, .11, .0105], [.025, 1.673, .1055, .0105], [.036, 1.665, .098, .008], [.043, 1.6565, .0905, .003]].map(([z, y, x, h]) => box(s * z, y, x, .0105, h, 0)), (p, i, k) => HAIR[(i * 2 + k) % 3]);
    for (let i = -7; i <= 7; i++) { const z = i * .0048, y = 1.67 - Math.abs(z) * .16, x = .1205 - z * z * 7; b.tri(at(x, y + .006, z - .0022, hd), at(x, y + .006, z + .0022, hd), at(x - .003, y - .0095, z, hd), HAIR[(i + 9) % 3], V(1, 0, 0)); }
    loft([[-.02, 1.6555, .0985], [0, 1.654, .1035], [.02, 1.6555, .0985]].map(([z, y, x]) => box(z, y, x, .004, .0035)), () => LIP);
    glasses(b, at, hd, rod);
  } else {
    // mouth open in a shout of delight
    blob(.0975, 1.6595, 0, .011, .0135, .021, hd, INK, 12, 5); blob(.1025, 1.6665, 0, .0075, .0035, .0165, hd, TEETH, 10, 3); blob(.102, 1.651, 0, .006, .0032, .012, hd, FLUSH, 10, 3);
    for (const [y0, h] of [[1.673, .003], [1.6455, .0036]]) { const d = y0 > 1.66 ? 1 : -1; loft([-1, -.6, 0, .6, 1].map((u) => box(u * .0235, y0 - d * .0115 * u * u, .1035 - .0085 * u * u, .005, h * (1 - .3 * u * u))), () => LIP); }
  }
  // hair round the sides and back, below his hat
  loft((drives ? [[1.834, .01, .04, .078, .05], [1.818, .008, .05, .092, .07], [1.796, .006, .05, .097, .08], [1.772, .004, .052, .095, .084], [1.757, -.004, .046, .094, .088], [1.74, -.014, .04, .0885, .0885], [1.72, -.034, .036, .07, .0885], [1.69, -.045, .034, .0605, .086], [1.66, -.05, .032, .0555, .082], [1.63, -.052, .026, .051, .073], [1.612, -.052, .018, .045, .062]]   // (all of it inside his cap's rim)
    : [[1.8, .006, .06, .114, .084], [1.77, .004, .052, .121, .0885], [1.745, -.012, .04, .108, .0895], [1.72, -.034, .036, .088, .0895], [1.69, -.045, .034, .077, .087], [1.66, -.05, .032, .069, .083], [1.63, -.052, .026, .062, .074], [1.6, -.056, .024, .064, .077], [1.575, -.062, .018, .06, .072]])
    .map(([y, x, f, bk, w]) => { const R = ring(y, x, 0, f, bk, w, hd, 26, .95); R.pts.forEach((p, j) => { if (j % 2) { p.z *= 1.022; if (y < 1.62) p.y -= .011; } }); return R; }), (p, i, k) => HAIR[(k * 5 + (k >> 2)) % 3]);
  for (const s of [1, -1]) loft([[1.775, .03, .0795, .004, .022], [1.745, .031, .079, .0045, .017], [1.715, .034, .078, .004, .012], [1.692, .037, .0765, .002, .006]].map(([y, x, z, w, l]) => { const c = at(x, y, s * z, hd); return slab(c, V(l, 0, 0), V(0, 0, w), hd); }), (p, i, k) => HAIR[(i + k) % 3]);

  if (drives) cap(b, at, slab, ring, HAIR); else { bucket(b, ring); camcorder(b); }
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

const TEE = [0xa8544c, 0x9a4a43, 0xb8675d, 0x7b3833].map(hue), COAT = [0x1470e6, 0x1068da, 0x1f7bee, 0x0b4aa3].map(hue), [BAND, BAND2, NAVY] = [0xffb81f, 0xf0641e, 0x14264f].map(hue);
const tee = cloth(TEE, hue(0x632b28), .5);
const wind = (p, i, k) => { const c = COAT[[0, 2, 1, 0, 0, 1, 2, 0, 1, 0, 1][fleck(i, k)]]; return (q) => lerp3(lerp3(c, COAT[3], clamp((patch(V(q.x * 1.2, q.y * 2.4, q.z * 1.2), 5) - .68) * 1.5, 0, .5)), GLARE, clamp((patch(V(q.x * .9, q.y * 2.1, q.z * .9), 2) - .8) * 1.6, 0, .3)); };   // (soft creases, and a sheen where it's stretched)

// white leather "dad" trainers, bulky, grey-striped; or black canvas tennis shoes with a pink and a yellow stripe on the slant
function shoe(b, s, dad, foot, shin) {
  const { bar, rod, loft, ring } = kitTools(b), fz = s * .108, fs = one(foot), K = dad ? 1 : .93, H = dad ? 1.08 : .92;
  const [UP, UP2, SOLE, SOLE2, LACE] = (dad ? [0xf0eee6, 0xdedbd0, 0xe9e6dc, 0xb7b6b0, 0xfaf9f4] : [0x232226, 0x2e2d32, 0xf0ead9, 0xd9d0ba, 0xf0ece0]).map(hue), GRIME = hue(0x8f8672);
  const skin = (p, i, k) => { const t = fleck(i, k) < 4 ? UP2 : UP; return (q) => lerp3(t, GRIME, clamp((patch(V(q.x * 2, q.y * 2, q.z * 2), 6) - .5) * .9 + (.06 - q.y) * 5, 0, dad ? .5 : .3)); };
  loft([ring(.2, 0, fz, .043, .047, .042, mix(shin, foot, .3), 12), ring(.1, .002, fz, .047, .05, .043, mix(shin, foot, .8), 12)], (p, i, k) => k % 2 ? TEETH : UP2, [false, false]);
  bar([[-.077, .064, .034, .032], [-.06, .073 * H, .046 * H, .047], [-.03, .08 * H, .053 * H, .05], [-.01, .081 * H, .054 * H, .0505], [.02, .079 * H, .052 * H, .0505], [.05, .073 * H, .046, .051], [.08, .068, .041, .0525], [.11, .062, .035, .055], [.14, .057, .03, .0565], [.17, .053, .026, .0555], [.195, .049, .021, .049], [.212, .047, .016, .041], [.226, .043, .01, .028]].map(([x, y, h, w]) => [x, y, h, w * K]), fs, skin, [0, 0, fz]);
  bar([[-.086, .034, .009, .034], [-.068, .034, .01, .0535], [0, .034, .01, .056], [.08, .034, .01, .058], [.13, .034, .01, .0615], [.178, .034, .01, .061], [.212, .035, .01, .051], [.236, .037, .01, .032]].map(([x, y, h, w]) => [x, y, h, w * K]), fs, (p, i, k) => dad && k % 4 === 1 ? SOLE2 : SOLE, [0, 0, fz]);
  bar([[-.084, .013, .013, .033], [-.066, .013, .013, .052], [0, .013, .013, .0545], [.08, .013, .013, .0565], [.13, .013, .013, .06], [.177, .013, .013, .0595], [.21, .014, .013, .05], [.233, .017, .012, .03]].map(([x, y, h, w]) => [x, y, h, w * K]), fs, (p, i, k) => dad ? SOLE2 : k % 3 ? SOLE : SOLE2, [0, 0, fz]);
  const p = (x, y, d, o = 0) => { const v = V(x, y, fz + d * (.0545 * K + (x > .1 ? .002 : 0) + .002 + o - Math.max(0, y - .085) * .12)); v.s = fs; return v; };
  for (const d of [1, -1]) {
    if (dad) { for (const [x, t] of [[.0, 0x8f979d], [.03, 0x8f979d], [.06, 0x2f4f82]]) b.quad(p(x, .05, d), p(x + .016, .05, d), p(x - .014, .1, d), p(x - .03, .1, d), hue(t), V(0, 0, d)); b.quad(p(-.05, .05, d), p(-.02, .05, d), p(-.03, .072, d), p(-.055, .072, d), UP2, V(0, 0, d)); }
    else for (const [x, w, t] of [[.03, .03, 0xff3f9e], [.065, .024, 0xffd21f]]) for (let i = 0; i < 3; i++) { const P = (q, e) => p(x + e - q * .075, .046 + q * .06, d, .001); b.quad(P(i / 3, 0), P(i / 3, w), P((i + 1) / 3, w), P((i + 1) / 3, 0), hue(t), V(0, 0, d)); }   // the pink and yellow stripes
  }
  const top = (x) => (x < .08 ? .127 - (x - .035) * .4 : .109 - (x - .08) * .4) * (dad ? 1.02 : .955) + .002, tie = (pts, r = .003) => rod(pts.map(([x, h, z]) => [x, top(x) + h, fz + z]), r, fs, () => LACE, 4);
  for (let j = 0; j < 5; j++) tie([[.132 - j * .017, 0, -.025], [.132 - j * .017, .005, 0], [.132 - j * .017, 0, .025]]);
  for (const d of [1, -1]) { tie([[.062, .005, 0], [.072, .014, d * .02], [.06, .011, d * .034], [.053, .007, d * .018], [.062, .005, 0]]); tie([[.062, .005, 0], [.085, .006, d * .014], [.1, .002, d * .03]], .0025); }
}

// a hand closed round whatever it's holding: palm, four fingers with their joints, a thumb
function fist(b, s, flesh) {
  const { ring, loft, blob, rod } = kitTools(b), S = s > 0 ? 'R' : 'L', fore = 'fore' + S, hand = one('hand' + S), H = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 14, .86);
  loft([H(.995, .015, .031, .029, .28, .026, one(fore)), H(.965, .017, .029, .027, .282, .0235, mix(fore, 'hand' + S, .35)), H(.945, .02, .031, .029, .285, .0225, mix(fore, 'hand' + S, .75)), H(.925, .026, .037, .034, .29, .0225, hand), H(.905, .032, .043, .039, .297, .021, hand), H(.886, .036, .0455, .042, .302, .0185, hand), H(.872, .038, .044, .041, .303, .015, hand), H(.863, .038, .037, .035, .302, .009, hand)], flesh, [false, true]);
  for (let j = 0; j < 4; j++) {
    const x = GRIP[0] + (1.5 - j) * .0215, L = [.96, 1.04, 1, .86][j], r = [.0102, .0107, .0103, .009][j], dx = (j - 1.5) * .0012;
    rod([[.892, .303], [.876, .3125], [.862, .3135], [.849, .306], [.8425, .292], [.844, .277], [.853, .2655], [.867, .2605], [.879, .2625]].map(([y, z], i) => [x + dx * i, .872 + (y - .872) * L, s * (.29 + (z - .29) * (i > 3 ? L : 1))]), [.92, 1.12, 1.04, 1.02, 1.1, 1, .98, .92, .6].map((k) => k * r), hand, (p, i, k) => i === 2 || i === 5 || i === 7 ? SKIN2 : flesh(p, i, k + j), 8);
    blob(x, .888, s * .3105, .0092, .0075, .005, hand, lerp3(SKIN, FLUSH, .18), 8, 3);
  }
  blob(.052, .915, s * .28, .026, .0165, .014, hand, flesh, 10, 4);
  rod([[.044, .922, .283], [.064, .917, .276], [.078, .908, .267], [.082, .897, .259], [.077, .888, .2525], [.068, .882, .2495], [.062, .88, .2485]].map(([x, y, z]) => [x, y, s * z]), [.0128, .0132, .0118, .0122, .0118, .0098, .005], hand, flesh, 10);
}

// a khaki fishing vest hanging open over the faded red shirt: cut with proper armholes, bound in dark brown all round, four bellows
// pockets with flaps, a zip, a fleece patch stuck with flies, his snips on a cord, and a big pouch behind
function vest(b, row) {
  const { rod, blob, box } = kitTools(b), [CLOTH, SHADE, POCKET, FLAP, BIND, THREAD] = [0x9c8149, 0x77602f, 0xab9058, 0xb79c63, 0x46351b, 0xdcc894].map(hue);
  const soft = (tone) => (p) => lerp3(tone, SHADE, clamp((patch(V(p.x * .8, p.y * .9, p.z * .8), 4) - .5) * .9 + (1.05 - p.y) * .8, 0, .5));
  // a point on it: height, distance out from the middle, front (1) or back (-1), and how far off his body
  const on = (y, z, side, off) => { const [, cx, f, bk, w, sq] = row(y), W = w + off, si = Math.min(1, Math.abs(z) / W) ** (1 / sq), co = Math.sqrt(Math.max(0, 1 - si * si)) ** sq, v = V(cx + side * co * ((side > 0 ? f : bk) + off), y, z); v.s = seatAt(y, z); return v; };
  const YS = [.975, 1.0, 1.04, 1.08, 1.12, 1.16, 1.2, 1.24, 1.275, 1.3, 1.325, 1.35, 1.38, 1.41, 1.44, 1.47, 1.5, 1.522, 1.538];
  const off = (y) => .036 - .016 * ease((y - 1.3) / .24), edge = (y) => .058 + .012 * Math.sin((y - .97) * 5) + .034 * ease((y - 1.34) / .17);   // (edge: how far the front hangs open)
  const hole = (y) => { const w = row(y)[4] + off(y); return y <= 1.275 ? w : w * (1 - .3 * ease((y - 1.275) / .11) + .12 * ease((y - 1.47) / .07)); };   // how far out the cloth goes: less, round the arms
  const lerp = (a, c, k) => a + (c - a) * k, Q = 12;
  for (const s of [1, -1]) {
    const line = (y, side, d) => Array.from({ length: Q + 1 }, (_, i) => { const a = side > 0 ? edge(y) : 0, k = Math.sin(i / Q * Math.PI / 2); return on(y, s * lerp(a, hole(y), k), side, off(y) + d); });
    for (const side of [1, -1]) {
      const O = YS.map((y) => line(y, side, 0)), I = YS.map((y) => line(y, side, -.008));
      for (let i = 1; i < YS.length; i++) for (let k = 1; k <= Q; k++) {
        const m = O[i][k].clone().add(O[i - 1][k - 1]).multiplyScalar(.5).setY(0), n = V(m.x || side * .01, .05, m.z);
        b.quad(O[i - 1][k - 1], O[i - 1][k], O[i][k], O[i][k - 1], soft(CLOTH), n); b.quad(I[i - 1][k - 1], I[i - 1][k], I[i][k], I[i][k - 1], SHADE, n.clone().negate());
      }
      if (side < 0) continue;
      // over the shoulder, front to back
      const B = line(1.538, -1, 0), F = O[O.length - 1], ks = [0, .25, .5, .75, 1], arch = (k, q) => { const f = F[k], z = f.z, g = on(1.538, z, -1, off(1.538)), v = f.clone().lerp(g, q); v.y += .02 * Math.sin(Math.PI * q); v.s = one('chest'); return v; };
      for (let q = 1; q < ks.length; q++) for (let k = 1; k <= Q; k++) { b.quad(arch(k - 1, ks[q - 1]), arch(k, ks[q - 1]), arch(k, ks[q]), arch(k - 1, ks[q]), soft(CLOTH), V(0, 1, 0)); }
      // the binding: up the front edge, over and round the neck; round the armhole; along the hem
      const cord = (pts, r = .0062) => { for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]], d = q.clone().sub(p).normalize(), u = d.clone().cross(V(0, 0, 1)).lengthSq() < .05 ? V(0, 1, 0) : d.clone().cross(V(0, 0, 1)).normalize(), w = d.clone().cross(u), n = 6, at = (o, a) => { const v = o.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); v.s = o.s; return v; }; for (let k = 0; k < n; k++) { const a = k / n * TAU, c = (k + 1) / n * TAU, o = u.clone().multiplyScalar(Math.cos((a + c) / 2)).addScaledVector(w, Math.sin((a + c) / 2)); b.quad(at(p, a), at(p, c), at(q, c), at(q, a), BIND, o); } } };
      cord([...O.map((r) => r[0]), ...ks.slice(1).map((q) => arch(0, q)), ...Array.from({ length: 5 }, (_, i) => on(1.538, F[0].z * (1 - (i + 1) / 5), -1, off(1.538)))]);
      const from = YS.indexOf(1.275); cord([...O.slice(from).map((r) => r[Q]), ...ks.slice(1).map((q) => arch(Q, q)), ...YS.slice(from).reverse().slice(1).map((y) => on(y, s * hole(y), -1, off(y)))]);
      cord([...O[0], ...line(.975, -1, 0).reverse()]);
      for (let i = 2; i < YS.length - 1; i++) { const P = (j, d) => on(YS[j], s * (edge(YS[j]) + .011 + d), 1, off(YS[j]) + .0015); b.quad(P(i - 1, 0), P(i - 1, .0022), P(i, .0022), P(i, 0), THREAD, V(1, 0, 0)); }   // stitching beside it
    }
    // a pocket: a pouch that stands out from the cloth, its flap over the top with a snap, sewn round in pale thread
    const pocket = (y0, y1, z0, z1, deep, side = 1, snaps = 1) => {
      const N = 7, M = 5, P = (i, j, d) => { const u = i / N, v = j / M; return on(y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u), side, off(y0) + d); }, puff = (i, j) => i === 0 || i === N || j === 0 || j === M ? deep * .72 : deep * (1 + .12 * Math.sin(i / N * Math.PI));
      const face = V(side, 0, .35 * s);
      for (let i = 1; i <= N; i++) for (let j = 1; j <= M; j++) b.quad(P(i - 1, j - 1, puff(i - 1, j - 1)), P(i, j - 1, puff(i, j - 1)), P(i, j, puff(i, j)), P(i - 1, j, puff(i - 1, j)), soft(POCKET), face);
      for (let j = 1; j <= M; j++) for (const [i, q] of [[0, -1], [N, 1]]) b.quad(P(i, j - 1, deep * .72), P(i, j, deep * .72), P(i, j, -.002), P(i, j - 1, -.002), BIND, V(0, 0, q * s));
      for (let i = 1; i <= N; i++) b.quad(P(i - 1, 0, deep * .72), P(i, 0, deep * .72), P(i, 0, -.002), P(i - 1, 0, -.002), BIND, V(0, -1, 0));
      const FL = (i, k, d) => { const u = -.05 + 1.1 * i / N, dip = k === 0 ? .006 * Math.sin(clamp(u, 0, 1) * Math.PI) : 0; return on([y1 - .4 * (y1 - y0) - dip, y1 - .2 * (y1 - y0), y1 + .005, y1 + .014][k], s * (z0 + (z1 - z0) * u), side, off(y0) + d); }, D = [deep + .0085, deep + .008, deep * .8 + .005, .001];
      for (let i = 1; i <= N; i++) { for (let k = 1; k < 4; k++) b.quad(FL(i - 1, k - 1, D[k - 1]), FL(i, k - 1, D[k - 1]), FL(i, k, D[k]), FL(i - 1, k, D[k]), soft(FLAP), V(side, k === 3 ? 1.5 : 0, .3 * s)); b.quad(FL(i - 1, 0, D[0]), FL(i, 0, D[0]), FL(i, 0, deep * .5), FL(i - 1, 0, deep * .5), BIND, V(0, -1, 0)); const T = (q, d) => { const v = FL(q, 0, D[0] + .0012); v.y += .006 + d; return v; }; b.quad(T(i - 1, 0), T(i, 0), T(i, .0018), T(i - 1, .0018), THREAD, V(side, 0, 0)); }
      for (const [i, q] of [[0, -1], [N, 1]]) for (let k = 1; k < 4; k++) b.quad(FL(i, k - 1, D[k - 1]), FL(i, k, D[k]), FL(i, k, -.002), FL(i, k - 1, -.002), BIND, V(0, 0, q * s));
      for (let k = 0; k < snaps; k++) { const p = FL((k + .5) * N / snaps, 0, D[0]); blob(p.x + side * .001, p.y + .018, p.z, .0035, .0058, .0058, p.s, GOLD, 10, 3); }
    };
    pocket(1.015, 1.135, .082, .172, .022, 1, 2); pocket(1.215, 1.3, .082, .158, .017);
    { const y = 1.175, pts = [0, .25, .5, .75, 1].map((k) => on(y, s * (.085 + .08 * k), 1, off(y) + .004)); for (let i = 1; i < 5; i++) for (const [d, h, t] of [[0, .0065, BIND], [.0016, .0026, GOLD]]) { const P = (p, q) => { const v = p.clone(); v.y += q; v.x += d; return v; }; b.quad(P(pts[i - 1], -h), P(pts[i], -h), P(pts[i], h), P(pts[i - 1], h), t, V(1, 0, 0)); } rod([pts[0].toArray(), [pts[0].x + .006, y - .016, pts[0].z]], .0028, pts[0].s, () => GOLD, 5); }   // a zip and its pull
  }
  // the pouch across his back, with a ring above it
  { const P = (i, j, d) => on(1.02 + .17 * j / 4, -.14 + .28 * i / 10, -1, off(1.1) + d), h = (i, j) => i % 10 && j % 4 ? .02 : .014; for (let i = 1; i <= 10; i++) { for (let j = 1; j <= 4; j++) b.quad(P(i - 1, j - 1, h(i - 1, j - 1)), P(i, j - 1, h(i, j - 1)), P(i, j, h(i, j)), P(i - 1, j, h(i - 1, j)), soft(POCKET), V(-1, 0, 0)); b.quad(P(i - 1, 4, .014), P(i, 4, .014), P(i, 4, -.002), P(i - 1, 4, -.002), BIND, V(0, 1, 0)); b.quad(P(i - 1, 0, .014), P(i, 0, .014), P(i, 0, -.002), P(i - 1, 0, -.002), BIND, V(0, -1, 0)); } for (let j = 1; j <= 4; j++) for (const i of [0, 10]) b.quad(P(i, j - 1, .014), P(i, j, .014), P(i, j, -.002), P(i, j - 1, -.002), BIND, V(0, 0, i ? 1 : -1)); const r = on(1.46, 0, -1, off(1.46) + .004); rod(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return [r.x, r.y + Math.cos(a) * .014, Math.sin(a) * .014]; }), .0022, r.s, () => CHROME, 5); }
  // on his left chest: a fleece patch with three flies in it; on his right: snips hanging from a ring
  { const F = (i, j, d) => on(1.335 + .048 * j / 4, -.093 - .052 * i / 5, 1, off(1.36) + d + .003 * ((i * 3 + j * 5) % 3) * (i % 5 && j % 4 ? 1 : 0)); for (let i = 1; i <= 5; i++) for (let j = 1; j <= 4; j++) b.quad(F(i - 1, j - 1, .007), F(i, j - 1, .007), F(i, j, .007), F(i - 1, j, .007), (i + j) % 2 ? TEETH : WHITE2, V(1, 0, 0)); for (let i = 1; i <= 5; i++) for (const j of [0, 4]) b.quad(F(i - 1, j, .007), F(i, j, .007), F(i, j, -.001), F(i - 1, j, -.001), WHITE2, V(0, j ? 1 : -1, 0)); }
  for (const [y, z, t] of [[1.35, -.133, 0xc8322a], [1.368, -.118, 0x2f8a4a], [1.351, -.103, 0xe0762a]]) { const p = on(y, z, 1, off(y) + .014); rod([[p.x, y, z], [p.x + .006, y + .003, z + .005], [p.x + .002, y + .013, z + .009]], [.0042, .0036, .0008], p.s, () => hue(t), 6); rod([[p.x, y, z], [p.x + .004, y - .008, z - .001], [p.x + .001, y - .011, z - .004]], .0012, p.s, () => STEEL, 4); }
  { const p = on(1.365, .118, 1, off(1.365) + .003); rod(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU; return [p.x + .001, 1.355 + Math.cos(a) * .011, p.z + Math.sin(a) * .011]; }), .002, p.s, () => CHROME, 5); rod([[p.x + .002, 1.344, p.z], [p.x + .004, 1.325, p.z + .001]], .0014, p.s, () => INK, 4); for (const d of [1, -1]) rod([[p.x + .005, 1.327, p.z], [p.x + .006, 1.31, p.z + d * .006], [p.x + .006, 1.292, p.z + d * .0015]], [.003, .0028, .001], p.s, () => CHROME2, 5); }
}

// a steel diver's watch on a ribbed rubber strap, on the back of his left wrist
function watch(b, sleeve) {
  const { loft, lathe, disc, box, blob } = kitTools(b), fore = one('foreL');
  loft([[1.004, .0005], [1.003, .0045], [.999, .0058], [.995, .0045], [.991, .0058], [.987, .0045], [.983, .0058], [.979, .0045], [.978, .0005]].map(([y, o]) => sleeve(y, o, 20)), (p, i, k) => i % 2 ? INK : TRIM, [false, false]);
  b.s = fore;
  b.through(put(.0145, .991, -.3155, 0, Math.PI, 0), () => {
    lathe([[.017, -.006], [.0195, 0], [.0205, .004], [.0195, .0072], [.0165, .0078], [.0158, .0068]], 24, (i, k) => i === 4 ? (k % 2 ? BLACK : TRIM) : i === 5 ? CHROME : i < 3 ? CHROME2 : CHROME);   // case and turning bezel
    disc(0, 0, .0068, .0158, 24, NAVY); const flat = (x0, y0, x1, y1, w, z, t) => { const d = V(x1 - x0, y1 - y0, 0).normalize(), n = V(-d.y, d.x, 0).multiplyScalar(w); b.quad(V(x0, y0, z).add(n), V(x1, y1, z).add(n), V(x1, y1, z).sub(n), V(x0, y0, z).sub(n), t, V(0, 0, 1)); };
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, c = Math.cos(a), q = Math.sin(a), l = k % 3 ? .0125 : .0108; flat(c * l, q * l, c * .0145, q * .0145, k % 3 ? .0006 : .0011, .0072, TEETH); }
    flat(-.001, -.001, .005, .0052, .001, .0076, CHROME); flat(.0008, -.0015, -.0055, .0095, .0007, .008, CHROME); flat(0, .003, .001, -.0115, .0003, .0084, REDL); disc(0, 0, .0088, .0013, 8, CHROME);
    lathe([[.003, 0], [.003, .003], [0, .0035]].map(([r, z]) => [r * .4, z + .0066]), 8, () => ECHO); for (const [x, y, w, h] of [[.0215, 0, .005, .0055], [.02, .0085, .004, .003], [.02, -.0085, .004, .003]]) box(x, y, .002, w, h, .005, CHROME2, .0008);   // crown and its guards
    for (const y of [.0195, -.0195]) for (const x of [-.009, .009]) box(x, y * .82, .001, .004, .008, .006, CHROME2, .001);
  });
  b.through(put(.0145, .991, -.249, 0, 0, 0), () => { box(0, 0, 0, .012, .026, .003, CHROME, .001); box(0, 0, .002, .006, .017, .002, INK, .0005); });   // the buckle, inside his wrist
  b.s = [0, 0, 0];
}

// thick black square-ish frames, mended with tape on the bridge, and a glint in each lens
function glasses(b, at, hd, rod) {
  const N = 18, X = .1195, FR = hue(0x1d1b1c), FR2 = hue(0x343032), sq = (v) => Math.sign(v) * Math.abs(v) ** .62;
  for (const s of [1, -1]) {
    const R = Array.from({ length: N }, (_, j) => { const a = j / N * TAU, c = sq(Math.cos(a)), q = sq(Math.sin(a)); return [1, 0].map((o) => [.0045, -.0045].map((d) => at(X + d - .011 * Math.max(0, c) ** 2, 1.7335 + q * (.0185 + o * .0068), s * (.0375 + c * (.0235 + o * .0072)), hd))); });
    for (let j = 0; j < N; j++) { const A = R[j], C = R[(j + 1) % N], a = (j + .5) / N * TAU, o = V(0, Math.sin(a), s * Math.cos(a)); b.quad(A[0][0], C[0][0], C[1][0], A[1][0], j % 6 === 2 ? FR2 : FR, V(1, 0, 0)); b.quad(A[0][1], C[0][1], C[1][1], A[1][1], FR, V(-1, 0, 0)); b.quad(A[0][0], C[0][0], C[0][1], A[0][1], FR2, o); b.quad(A[1][0], C[1][0], C[1][1], A[1][1], FR, o.clone().negate()); }
    for (const [z, w] of [[.026, .006], [.038, .0025]]) b.quad(at(X, 1.721, s * .0375 + z - .042, hd), at(X, 1.721, s * .0375 + z - .042 + w, hd), at(X, 1.747, s * .0375 + z - .028 + w, hd), at(X, 1.747, s * .0375 + z - .028, hd), GLARE, V(1, 0, 0));
    rod([[X - .012, 1.741, s * .0665], [.085, 1.74, s * .082], [.03, 1.738, s * .0905], [-.014, 1.73, s * .096]], [.0052, .0048, .0042, .003], hd, () => FR, 5);
  }
  rod([[X, 1.737, -.0105], [X + .002, 1.74, 0], [X, 1.737, .0105]], .0045, hd, (p, i) => TEETH, 6);
}

// an old beige cap: washed soft, sweat-stained, its bill's edge worn pale, a tornado embroidered on the front
function cap(b, at, slab, ring, HAIR) {
  const { loft, blob, rod } = kitTools(b), hd = one('head'), [C0, C1, C2, STAIN, FRAY] = [0xcdb68a, 0xc2aa7d, 0xd8c49b, 0x8f7850, 0xeee3c8].map(hue), F = .124, K = .111, W = .099, N = 24;
  const ROW = [[1.762, .99], [1.766, 1], [1.788, 1.008], [1.81, .998], [1.832, .955], [1.851, .875], [1.867, .745], [1.879, .57], [1.886, .36], [1.889, .1]];
  const size = (y) => { let i = 2; while (i < ROW.length - 1 && ROW[i][0] < y) i++; const [a, c] = [ROW[i - 1], ROW[i]]; return a[1] + (c[1] - a[1]) * clamp((y - a[0]) / (c[0] - a[0]), 0, 1); };
  // the shell, open behind in a tall half-moon: `b` is the angle round from the back. Over the opening its rows start from the opening's edge
  const TOP = 1.889, OPEN = .47, HIGH = .053, rimAt = (g) => Math.abs(g) >= OPEN ? 1.762 : 1.762 + HIGH * (1 - (Math.abs(g) / OPEN) ** 2.6) ** (1 / 2.2);
  const wall = (y, g, off = 0) => { const r = size(y), co = Math.cos(g), sn = Math.sin(g), x = -Math.sign(co) * Math.abs(co) ** .96 * (co > 0 ? K : F), z = Math.sign(sn) * Math.abs(sn) ** .96 * W, n = V(x / (co > 0 ? K * K : F * F), 0, z / W / W).normalize(); return at(.004 + x * r + n.x * off, y, z * r + n.z * off, hd); };
  const ANG = [...Array.from({ length: 17 }, (_, i) => -OPEN * Math.cos(i / 16 * Math.PI)), ...Array.from({ length: 17 }, (_, i) => OPEN + (TAU - 2 * OPEN) * (i + 1) / 18)], AN = ANG.length;
  const shade = (p, i, k) => { const t = i < 3 ? C1 : [C0, C2, C0, C1][fleck(i, k) % 4]; return (q) => lerp3(t, STAIN, clamp((1.79 - q.y) * 16 * (.4 + patch(q, 3)) + (patch(q, 7) - .62) * .7, 0, .62)); };
  const rowsAt = (g) => { const lo = rimAt(g > Math.PI ? g - TAU : g); return ROW.map(([y], i) => Math.max(y, lo + i * .0012)); };
  for (let k = 0; k < AN; k++) { const g = ANG[k], h = k === AN - 1 ? ANG[0] + TAU : ANG[k + 1], A = rowsAt(g), C = rowsAt(h), m = (g + h) / 2; for (let i = 1; i < ROW.length; i++) b.quad(wall(A[i - 1], g), wall(C[i - 1], h), wall(C[i], h), wall(A[i], g), shade(null, i, k), V(-Math.cos(m), i > 6 ? 2 : .2, Math.sin(m))); }
  for (let k = 0; k < AN; k++) b.tri(at(.004, 1.8895, 0, hd), wall(TOP, ANG[k]), wall(TOP, k === AN - 1 ? ANG[0] + TAU : ANG[k + 1]), C1, V(0, 1, 0));
  const spot = (y, z, off) => { const r = size(y), si = Math.min(.97, (Math.abs(z) / (W * r)) ** (1 / .96)); return at(.004 + F * r * Math.sqrt(1 - si * si) ** .96 + off, y, z, hd); };
  for (let q = 0; q < 6; q++) { const a = q / 6 * TAU, from = q === 3 ? 1.762 + HIGH + .001 : 1.768; if (q) rod(Array.from({ length: 9 }, (_, i) => { const y = from + (TOP - from) * Math.sin(i / 8 * Math.PI / 2), v = wall(y, Math.PI - a, .0006); return [v.x, v.y, v.z]; }), .0011, hd, () => STAIN, 3); const e = 1.846, r = size(e), h = a + TAU / 12; blob(.004 + Math.cos(h) * (Math.cos(h) > 0 ? F : K) * r, e, Math.sin(h) * W * r, .0027, .0035, .0027, hd, STAIN, 7, 3); }
  blob(.004, 1.891, 0, .011, .0055, .011, hd, C1, 10, 4);
  // the tornado: rows of grey-blue stitching, wide at the cloud and winding down to a point, over a patch of dust
  const TH = [0x4a5a6b, 0x64778a, 0x364452].map(hue), line = (y, z0, z1, h, tone, off) => { const n = Math.max(1, Math.round((z1 - z0) / .014)); for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, c = z0 + (z1 - z0) * (i + 1) / n; b.quad(spot(y, a, off), spot(y, c, off), spot(y + h, c, off), spot(y + h, a, off), tone, V(1, 0, 0)); } };
  for (const [i, [z, w]] of [[-.002, .0385], [.003, .034], [-.001, .0275], [.004, .022], [.001, .0165], [-.003, .0125], [.001, .009], [.005, .0065], [.0025, .0045]].entries()) { line(1.8425 - i * .0064, z - w, z + w, .0049, TH[i % 3], .004); if (i < 6) line(1.8437 - i * .0064, z - w * .55, z + w * .3, .0018, C2, .0062); }
  line(1.785, -.016, .021, .004, hue(0x8a5a34), .0042);
  // the opening's turned edge and its row of stitching; then a plain tan leather strap: out from under the cloth on his left, across the
  // foot of the opening, through a flat brass clasp and into a brass-edged slot on his right
  const [STRAP, STRAP2, EDGE, BRASS, BRASS2, BRASS3, SLOT] = [0x9c6236, 0x8f582f, 0x6b3f20, 0x8f7a45, 0xb29c62, 0x5f5130, 0x2a1d14].map(hue), away = V(-1, .1, 0), xyz = (p) => [p.x, p.y, p.z];
  for (let k = 0; k < 16; k++) { const [g, h] = [ANG[k], ANG[k + 1]], [y, w] = [rimAt(g), rimAt(h)], c = wall(1.775, 0), m = wall((y + w) / 2, (g + h) / 2); b.quad(wall(y, g), wall(w, h), wall(w, h, -.0045), wall(y, g, -.0045), C1, c.clone().sub(m).setX(-.02)); }
  rod(Array.from({ length: 21 }, (_, i) => { const g = -OPEN * 1.13 * Math.cos(i / 20 * Math.PI), u = Math.abs(g) / OPEN / 1.13; return xyz(wall(1.7645 + (HIGH + .0035) * Math.max(0, 1 - u ** 2.6) ** (1 / 2.2), g, .0004)); }), .0009, hd, (p, i) => i % 2 ? STAIN : C1, 3);
  const band = (g0, g1, y0, y1, lift, thick, tone, n, edge = EDGE) => {   // a strip lying round the back of his head; lift(g): how far off it
    const P = (i, y, d) => { const g = g0 + (g1 - g0) * i / n; return wall(y, g, lift(g) + d); };
    for (let i = 0; i < n; i++) { b.quad(P(i, y0, thick), P(i + 1, y0, thick), P(i + 1, y1, thick), P(i, y1, thick), tone(i), V(-Math.cos((g0 + g1) / 2), 0, Math.sin((g0 + g1) / 2))); b.quad(P(i, y1, 0), P(i + 1, y1, 0), P(i + 1, y1, thick), P(i, y1, thick), edge, V(0, 1, 0)); b.quad(P(i, y0, 0), P(i + 1, y0, 0), P(i + 1, y0, thick), P(i, y0, thick), edge, V(0, -1, 0)); }
    for (const [i, d] of [[0, -1], [n, 1]]) b.quad(P(i, y0, 0), P(i, y1, 0), P(i, y1, thick), P(i, y0, thick), edge, V(0, 0, d));
  };
  band(-.5, 1.06, 1.7625, 1.7785, (g) => -.005 + .0062 * clamp((g + .46) / .1, 0, 1), .0026, (i) => i % 5 === 2 ? STRAP2 : STRAP, 22);
  band(.5, .71, 1.7608, 1.7802, () => .0042, .0026, (i) => [BRASS, BRASS2, BRASS][i], 3, BRASS3);   // the clasp
  for (const y of [1.7608, 1.7787]) band(.5, .71, y, y + .0015, () => .0068, .0009, () => BRASS2, 3, BRASS3);
  band(1.045, 1.075, 1.7625, 1.7785, () => .0006, .0034, () => SLOT, 1, SLOT);   // the slot, and the brass round it
  rod([[1.7605, 1.04], [1.7805, 1.04], [1.7835, 1.06], [1.7805, 1.08], [1.7605, 1.08]].map(([y, g]) => xyz(wall(y, g, .0036))), .0013, hd, (p, i) => i % 2 ? BRASS2 : BRASS, 5);
  // the bill, curved from years of being squeezed
  const M = 5, Q = 14, up = [], dn = [];
  for (let i = 0; i <= Q; i++) { const u = i / Q * 2 - 1, a = u * 1.14, x0 = .004 + (F + .001) * Math.cos(a) ** .96, z0 = Math.sign(u) * (W + .001) * Math.abs(Math.sin(a)) ** .96, x1 = .142 + .078 * Math.sqrt(1 - (.95 * u) ** 2), z1 = u * .086; for (const [R, d] of [[up, .0035], [dn, -.0035]]) R.push(Array.from({ length: M + 1 }, (_, j) => { const v = j / M; return at(x0 - .004 * (1 - v) + (x1 - x0) * v, 1.773 + d - .01 * v - .034 * u * u * v ** .7, z0 + (z1 - z0) * v, hd); })); }
  for (let i = 1; i <= Q; i++) { for (let j = 1; j <= M; j++) { const t = j === M ? (i % 3 ? FRAY : C2) : j % 2 ? C0 : C1; b.quad(up[i - 1][j - 1], up[i][j - 1], up[i][j], up[i - 1][j], (q) => lerp3(t, STAIN, clamp((patch(q, 5) - .5) * .8 + (.15 - q.x) * 6, 0, .5)), V(0, 1, 0)); b.quad(dn[i - 1][j - 1], dn[i][j - 1], dn[i][j], dn[i - 1][j], STAIN, V(0, -1, 0)); } const o = up[i][M].clone().add(up[i - 1][M]).multiplyScalar(.5); b.quad(up[i - 1][M], up[i][M], dn[i][M], dn[i - 1][M], FRAY, V(o.x - .1, 0, o.z)); }
  for (const [i, s] of [[0, -1], [Q, 1]]) for (let j = 1; j <= M; j++) b.quad(up[i][j - 1], up[i][j], dn[i][j], dn[i][j - 1], C1, V(0, 0, s));
}

// a floppy cotton bucket hat, washed soft: a tall crown sewn from a side and a top, brass eyelets, a wide wavy brim stitched
// round and round, turned up in front out of the camera's way, its bound edge worn pale, and a cord with a toggle under his chin
function bucket(b, ring) {
  const { loft, rod, box, lathe } = kitTools(b), hd = one('head'), [C, C1, C2, DARK, EDGE, CORD] = [0xa08f6c, 0x93825f, 0xae9e7b, 0x5f5239, 0xcfc3a4, 0xd9d0b8].map(hue), N = 32;
  const soft = (tone) => (q) => lerp3(lerp3(tone, C2, clamp((patch(V(q.x * 1.3, q.y * 1.1, q.z * 1.3), 3) - .55) * 1.1, 0, .6)), DARK, clamp((patch(V(q.x * 1.7, q.y * 1.6, q.z * 1.5), 6) - .68) * .9, 0, .3));
  const R = (y, r) => ring(y, .004, 0, .125 * r, .117 * r, .103 * r, hd, N, .97);
  const crumple = (Q, a) => { for (const p of Q.pts) { const t = Math.atan2(p.z, p.x), k = 1 + a * Math.sin(t * 5 + p.y * 60) + a * .7 * Math.sin(t * 3 - p.y * 90); p.x = .004 + (p.x - .004) * k; p.z *= k; } return Q; };
  loft([R(1.779, .99), R(1.786, 1.012), R(1.793, 1.012), R(1.796, 1), crumple(R(1.815, .995), .008), crumple(R(1.838, .982), .012), crumple(R(1.858, .965), .012), crumple(R(1.875, .945), .008), R(1.882, .952), R(1.888, .945), R(1.89, .92), crumple(R(1.8945, .72), .02), crumple(R(1.8975, .4), .03), R(1.899, .08)],
    (p, i, k) => i === 3 || i === 8 || i === 10 ? DARK : i === 2 || i === 9 ? soft(C2) : soft(C), [false, true]);
  for (const s of [1, -1]) rod([1.797, 1.82, 1.845, 1.868, 1.881].map((y, i) => [.004, y, s * .1035 * [1, .996, .982, .962, .955][i]]), .0018, hd, () => DARK, 4);   // side seams
  for (const s of [1, -1]) for (const a of [.62, 1.0]) { const c = Math.cos(a), q = Math.sin(a), P = V(.004 + .1215 * c, 1.848, s * .1 * q); b.s = hd; b.through(new THREE.Matrix4().lookAt(V(c * .1, 0, s * q * .121), V(0, 0, 0), V(0, 1, 0)).setPosition(P), () => { lathe([[.0072, -.002], [.0072, .0022], [.0045, .003], [.0036, .001]], 12, (i, k) => k % 5 ? GOLD : hue(0x7d6430)); lathe([[.0036, .001], [0, .001]], 10, () => INK); }); }
  // the brim
  const brim = (r, d) => { const Q = R(1.782, r), k = (r - 1) / .62; for (const p of Q.pts) { const a = Math.atan2(p.z, p.x), f = Math.max(0, Math.cos(a)) ** 1.6; p.y = 1.782 + d - .06 * k ** 1.25 * (1 - 1.5 * f) + .011 * k * Math.sin(a * 4 + .8) + .006 * k * Math.sin(a * 7); } Q.c.y = 1.782 + d; return Q; };
  const rows = [1.0]; for (let i = 1; i <= 16; i++) rows.push(1 + i * .036); rows.push(1.6, 1.62);
  for (const [d, up] of [[0, 1], [-.0055, -1]]) { const G = rows.map((r) => brim(r, d)); for (let i = 1; i < G.length; i++) for (let k = 0; k < N; k++) { const j = (k + 1) % N; b.quad(G[i - 1].pts[k], G[i - 1].pts[j], G[i].pts[j], G[i].pts[k], i > 17 ? EDGE : up < 0 ? soft(C1) : i % 2 ? soft(C) : soft(C1), V(0, up, 0)); } }
  { const A = brim(1.62, 0), Z = brim(1.62, -.0055); for (let k = 0; k < N; k++) { const j = (k + 1) % N; b.quad(A.pts[k], A.pts[j], Z.pts[j], Z.pts[k], (k * 7) % 5 ? EDGE : C2, A.pts[k].clone().setY(0)); } }
  // the cord
  for (const s of [1, -1]) rod([[.012, 1.776, s * .1], [.018, 1.73, s * .0945], [.03, 1.68, s * .089], [.05, 1.635, s * .078], [.085, 1.6, s * .052], [.118, 1.584, s * .018], [.127, 1.58, s * .004]], .0028, hd, (p, i) => i % 2 ? CORD : EDGE, 6);
  b.s = hd; box(.128, 1.574, 0, .013, .02, .014, INK, .004); for (const s of [1, -1]) rod([[.129, 1.565, s * .003], [.134, 1.548, s * .007], [.133, 1.53, s * .009]], [.0026, .0026, .0034], hd, () => CORD, 5);
  b.s = [0, 0, 0];
}

// His right hand on the camcorder, as it's meant to be held: the palm flat to its side under the strap, fingers over the top, thumb
// behind. The camera is fixed to the hand, so this is all in the hand's own space, where the camera points along -X and up is -Y.
const CAM = V(.036, .8775, .24), EYEPIECE = V(-.134, .031, 0);   // the camera's middle; and its eyepiece from there, the camera's own way round (forward, up, right)
function camHand(b, flesh) {
  const { ring, loft, blob, rod } = kitTools(b), hand = one('handR'), fore = 'foreR', H = (y, x, f, bk, z, w, sk) => ring(y, x, z, f, bk, w, sk, 14, .86);
  loft([H(.995, .015, .031, .029, .28, .026, one(fore)), H(.965, .017, .029, .027, .284, .0235, mix(fore, 'handR', .35)), H(.945, .02, .032, .029, .29, .022, mix(fore, 'handR', .75)), H(.925, .026, .038, .034, .297, .02, hand), H(.905, .032, .044, .039, .301, .018, hand), H(.886, .036, .0455, .042, .303, .0165, hand), H(.872, .038, .044, .041, .304, .014, hand), H(.862, .038, .037, .035, .304, .009, hand)], flesh, [false, true]);
  for (let j = 0; j < 4; j++) {
    const x = GRIP[0] + (1.5 - j) * .0215, L = [.94, 1.05, 1, .82][j], r = [.0102, .0107, .0103, .0092][j], sp = (j - 1.5) * -.0016;
    rod([[.89, .303], [.87, .3095], [.848, .3105], [.827, .3055], [.8135, .292], [.8115, .276], [.813, .2605], [.8155, .249], [.818, .243]].map(([y, z], i) => [x + sp * i, i > 3 ? y : .87 + (y - .87) * (i ? 1 : 1), i > 4 ? .292 + (z - .292) * L : z]), [.92, 1.12, 1.03, 1.06, 1.1, .98, 1, .92, .55].map((k) => k * r), hand, (p, i, k) => i === 3 || i === 5 ? SKIN2 : flesh(p, i, k + j), 9);
    blob(x, .886, .3125, .0092, .0085, .005, hand, lerp3(SKIN, FLUSH, .18), 9, 3); blob(x + sp * 7, .8065, .2505, .0066, .0022, .0062, hand, lerp3(SKIN, TEETH, .45), 8, 3);   // knuckles, nails
  }
  blob(.056, .915, .291, .027, .0175, .014, hand, flesh, 10, 5);
  rod([[.05, .92, .29], [.068, .908, .292], [.085, .893, .2935], [.1, .878, .291], [.113, .866, .285], [.121, .86, .278], [.125, .858, .273]], [.0128, .0134, .012, .0126, .0118, .0095, .005], hand, flesh, 10);
}
// (its own: the matrix that sets it in his hand, or anything else)
function camcorder(b, bone = one('handR'), at = new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(CAM), tag = true) {
  const { box, lathe, rod, blob, loft, disc } = kitTools(b), [BODY, BODY2, GREY, GREY2, LENS, LENS2] = [0x26272a, 0x34363a, 0x8b8f93, 0x5f6367, 0x1c2f52, 0x6d97d6].map(hue);
  b.s = bone;
  b.through(at, () => {   // (from here on: x forward, y up, z to his right)
    box(-.002, -.006, 0, .166, .092, .07, BODY, .012); box(-.012, .037, 0, .14, .032, .056, BODY2, .01);
    box(-.004, -.002, .0385, .12, .07, .012, BODY2, .006);   // the bulge his palm rests on
    // the side you see from his left: the cassette door in silver-grey, its window, a label and buttons
    box(-.012, -.01, -.0365, .118, .066, .008, GREY, .004); box(-.018, -.006, -.0412, .07, .034, .003, BODY, .001); for (const d of [-.016, .016]) disc(-.018 + d, -.006, -.0432, .0085, 12, GREY2, V(0, 0, -1)); box(-.018, -.034, -.0412, .06, .007, .002, TEETH, .0006); box(.036, .012, -.0412, .014, .008, .003, REDL, .001);
    for (let i = 0; i < 4; i++) box(-.05 + i * .021, .039, -.0295, .013, .008, .005, i ? GREY2 : SCREEN2, .0015);
    b.through(put(.081, .012, -.002, 0, Math.PI / 2, 0), () => {   // the lens: a ribbed zoom ring, a deep hood, blue-coated glass
      lathe([[.034, -.004], [.034, .012], [.031, .014], [.031, .018], [.0355, .02], [.0355, .04], [.031, .042], [.031, .046], [.038, .05], [.0395, .07], [.036, .0705], [.029, .054]], 24, (i, k) => i === 5 ? (k % 2 ? GREY2 : BODY) : i === 9 ? BODY2 : i === 10 ? GREY : BODY);
      lathe([[.029, .054], [.019, .058], [0, .06]], 24, (i, k) => k % 8 === 1 || k % 8 === 2 ? LENS2 : LENS); lathe([[.011, .0592], [.006, .0615], [0, .0622]], 12, () => INK);
    });
    box(.084, -.036, 0, .012, .02, .05, GREY2, .004); for (let i = 0; i < 5; i++) box(.091, -.036, -.018 + i * .009, .003, .014, .004, BODY, .0008);   // stereo microphone, under the lens
    box(.088, .043, .02, .01, .012, .014, BODY2, .003); blob(.0935, .043, .02, .003, .0045, .0045, b.s, hue(0xff2a1a), 9, 4);   // the red light: recording
    box(-.092, -.02, 0, .018, .056, .054, GREY2, .005);   // battery
    // the eyepiece, up at the back, its rubber cup against his eye
    b.through(put(-.078, EYEPIECE.y, 0, 0, -Math.PI / 2, 0), () => { lathe([[.0185, -.01], [.0185, .022], [.0165, .024], [.0165, .032], [.02, .036], [.0225, .05], [.0215, .056], [.016, .056], [.013, .044]], 18, (i) => i < 3 ? BODY2 : i === 4 ? GREY2 : BLACK); lathe([[.013, .044], [0, .046]], 14, () => LENS); });
    // the strap, from the front of the camera round the back of his hand
    const band = [[.066, .036, 0], [.063, .056, .2], [.044, .078, .6], [.018, .0885, 1], [-.01, .0895, 1], [-.034, .08, .6], [-.052, .058, .2], [-.056, .036, 0]].map(([x, z, k], i, all) => { const [A, C] = [all[Math.max(0, i - 1)], all[Math.min(7, i + 1)]], d = V(C[0] - A[0], 0, C[1] - A[1]).normalize(), o = V(-d.z, 0, d.x); return { c: V(x, -.006, z), pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => V(x + o.x * u * .002, -.006 + v * (.0105 + .004 * k), z + o.z * u * .002)) }; });
    loft(band, (p, i, k) => k % 2 ? BODY : BODY2); for (const x of [.064, -.054]) box(x, -.006, .043, .008, .026, .01, GREY2, .002);
    if (!tag) return;   // (off its strap when it lies on the ground)
    rod([[-.05, -.02, .05], [-.056, -.05, .06], [-.05, -.082, .058], [-.044, -.1, .054]], .0028, b.s, () => BODY, 5); disc(-.043, -.112, .054, .014, 14, BODY, V(0, 0, 1)); disc(-.043, -.112, .052, .014, 14, BODY, V(0, 0, -1)); disc(-.043, -.112, .0552, .009, 12, GREY, V(0, 0, 1));   // a tag swinging from it
  });
  b.s = [0, 0, 0];
}
// the camera by itself, as it falls out of a wrecked van: twice its size, or it couldn't be seen (like the beer can)
export function camcorderGeometry() { const b = new Kit(); camcorder(b, [0, 0, 0], new THREE.Matrix4().makeScale(2.2, 2.2, 2.2).setPosition(0, .115, 0), false); return b.geometry(); }
// how to hold the camera so its eyepiece is at his right eye, whichever way his head is turned: worked out in the chest's own space
function toEye(head, up) {
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...head)), look = R.clone().multiply(new THREE.Matrix4().makeRotationZ(up)), way = (x, y, z) => V(x, y, z).transformDirection(look);
  const eye = V(.118, 1.736, .034).sub(V(.005, 1.56, 0)).applyMatrix4(R).add(V(.005, 1.56, 0)), f = way(-1, 0, 0);
  // from the eyepiece forward to the camera's middle, and from there to his grip on it
  const d = EYEPIECE.clone().negate().add(V(-(GRIP[0] - CAM.x), -(GRIP[1] - CAM.y), GRIP[2] - CAM.z)).applyMatrix4(look), g = eye.add(d);
  return { g: g.toArray(), yaw: Math.atan2(-f.z, f.x), pitch: Math.asin(f.y), wrist: way(0, -1, 0).toArray() };
}

// ---------- how they sit and move ----------
// The driver's two hands on the wheel, at ten and two and going round with it as he steers; worked out in the chest's own space, so
// they stay on the rim however he leans and turns.
function onWheel(chest, steer) {
  const undo = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...chest)).invert(), P = PIVOTS.driver, to = (x, y, z) => V(x, y, z).transformDirection(STEER), hands = {};
  const toward = to(0, 0, 1), turned = clamp(steer * .7, -.4, .4);
  for (const [S, s] of [['R', 1], ['L', -1]]) {
    const a = (s > 0 ? .5 : Math.PI - .5) + turned, out = to(Math.cos(a), Math.sin(a), 0);
    hands[S] = { g: V(Math.cos(a) * RIM, Math.sin(a) * RIM, 0).applyMatrix4(STEER).sub(V(P[0], P[1] + 1.07, P[2])).applyMatrix4(undo).add(V(0, 1.07, 0)),
      along: to(-Math.sin(a) * s, Math.cos(a) * s, 0).transformDirection(undo), wrist: toward.clone().multiplyScalar(.9).addScaledVector(out, .35).add(V(0, -.55, 0)).transformDirection(undo) };
  }
  return { hands, poleR: [.05, -1, .55], poleL: [.05, -1, -.55] };
}
const SIT = { R: [1.75, -1, -.4], L: [1.72, -1.05, -.45] }, PERCH = { R: [1.4, -2.4, .7], L: [1.45, -2.35, .6] };
// Pose one of them. t: a clock; yaw: how far round to his left the storm is from straight ahead (radians); up: how high to look;
// jolt: how rough the ground is (0..1); steer: how far the wheel is turned
export function poseMan(m, u, who, { t = 0, yaw = 0, up = 0, jolt = 0, steer = 0 }) {
  const breath = Math.sin(t * 1.9), rock = jolt * Math.sin(t * 9.3) * .05, nod = jolt * Math.sin(t * 12.7 + 1) * .05, still = { cycle: 0, w: 0, r: 0, alert: 0, still: 0, moving: 0, stride: { walk: 1.2, run: 2.4 } };
  if (who === 'driver') {
    const glance = clamp(yaw, -1.15, 1.15) * clamp(.72 + .5 * Math.sin(t * .7), 0, 1), chest = [rock, glance * .15, .1 + .008 * breath];   // eyes on the storm, with looks back at the road
    bend(m, u, { armR: [0, 0], foreR: 0, handR: 0, armL: [0, 0], foreL: 0, chest, head: [-rock * .8, glance * .8, .02 + up * .5 + nod * .5], tool: 0, hipsY: 0, step: 0, legs: SIT, hold: onWheel(chest, steer) }, still);
  } else {
    const turn = clamp(yaw, -1.75, .2), far = clamp((-turn - .7) / .8, 0, 1), sway = .04 * Math.sin(t * 1.3) + rock, head = [-.42 - (.04 * Math.sin(t * 1.3) + rock) * .6, turn * .28, .02 + up * .4];   // out of the window from the chest up, swinging round to keep it in the picture
    bend(m, u, { armR: [0, 0], foreR: 0, handR: 0, armL: [0, 0], foreL: 0, chest: [.72 + sway, turn * .72, .05 + .01 * breath], head, tool: 0, hipsY: turn * .25, step: 0, legs: PERCH,
      hold: { ...toEye(head, up * .5 + .015 * Math.sin(t * 1.7) + nod * .5), fore: .1, left: 0, free: [.3 - .09 * far, 1.2 + .15 * far, -.2 + .1 * far], poleR: [.25, -1, .5], poleL: [.1, -1, -.5] } }, still);
  }
}
// how each holds himself for their portrait: the driver as if at the wheel, the passenger upright with the camera to his eye
export function posePortrait(m, u, who) {
  if (who === 'driver') { bend(m, u, { armR: [.54, .9, 0], foreR: .45, handR: -.1, armL: [-.54, .9, 0], foreL: .45, handL: -.1, chest: [0, 0, .1], head: [0, 0, .02], tool: 0, hipsY: 0, step: 0, legs: SIT }, { cycle: 0, w: 0, r: 0, alert: 0, still: 0, moving: 0, stride: { walk: 1.2, run: 2.4 } }); return; }
  const head = [-.05, 0, 0];
  bend(m, u, { armR: [0, 0], foreR: 0, handR: 0, armL: [0, 0], foreL: 0, chest: [0, 0, 0], head, tool: 0, hipsY: 0, step: 0, legs: PERCH,
    hold: { ...toEye(head, 0), fore: .1, left: 0, free: [.2, 1.1, -.2], poleR: [.25, -1, .5], poleL: [.1, -1, -.5] } }, { cycle: 0, w: 0, r: 0, alert: 0, still: 0, moving: 0, stride: { walk: 1.2, run: 2.4 } });
}
// each man sitting in the van, for the model as it's built (and until they start to move)
export function seatedGeometry(who) {
  const rest = manGeometry(who), m = new THREE.Mesh(rest.clone()), P = PIVOTS[who];
  poseMan(m, { skin: rest.userData.skin }, who, { t: 1, yaw: who === 'driver' ? .1 : -.55, up: .08 });
  m.geometry.translate(...P); m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
  return m.geometry;
}
