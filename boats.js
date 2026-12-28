// ---------- Boats for the big dock ----------
// An old blue lobster boat with its paint coming off, and a red and cream fishing trawler. Bow along +x, sizes in metres, y = 0 under the
// keel; they float with `draft` metres of that under water. Colours are baked in. BOATS below holds what the game needs to know of each.
import * as THREE from 'three';
import { Builder, tube } from './models.js';

const smoothPath = (ctrl, n) => new THREE.CatmullRomCurve3(ctrl, false, 'centripetal').getPoints(n);

const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j), hash(i + 1, j), u), m(hash(i, j + 1), hash(i + 1, j + 1), u), w); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// a flake of missing paint: a ragged patch round (0, 0), at(u, v) giving its points on the surface, rx by ry metres
function flake(b, at, rx, ry, tone, dir, seed, n = 7) {
  const p = Array.from({ length: n }, (_, i) => { const a = (i + .6 * hash(seed, i)) / n * 6.2832, r = .5 + .6 * hash(seed, i, 3); return at(Math.cos(a) * rx * r, Math.sin(a) * ry * r); });
  if (p.some((v) => !v)) return;
  for (let i = 1; i < n - 1; i++) b.tri(p[0], p[i], p[i + 1], tone, dir);
}

// ---- the hull ----
// spec: xs (cross-sections, stern to bow), w(x) half its width at the rail, s(x) the rail's height, k(x) the keel's, wl the waterline, low and
// high (rows of faces under and over it), deck(x), rake (how far the stem leans forward at the top), paint(p, j, r) a face's colour
function hull(H, inside, planks, rail) {
  const b = new Builder(), { xs, w, s, k, wl, low, high } = H, out = [], IN = .08;
  const lean = (x, y) => x + H.rake * clamp((x - H.x1 + 3) / 3, 0, 1) ** 2 * clamp((y - wl) / (s(x) - wl), -.4, 1);
  const half = (x, y) => { const u = clamp((y - k(x)) / (s(x) - k(x)), 0, 1); return w(x) * Math.sqrt(2 * u - u * u) ** H.full(x); };
  const level = (x, j) => j <= low ? k(x) + (wl - k(x)) * (j / low) ** 1.7 : wl + (s(x) - wl) * high(x)[j - low];
  const rows = low + high(0).length - 1, at = (x, y, q, less = 0) => V(lean(x, y), y, q * Math.max(.012, half(x, y) - less));
  for (const q of [-1, 1]) {
    for (let i = 1; i < xs.length; i++) for (let j = 1; j <= rows; j++) {
      const [x0, x1] = [xs[i - 1], xs[i]], A = at(x0, level(x0, j - 1), q), B = at(x1, level(x1, j - 1), q), C = at(x1, level(x1, j), q), D = at(x0, level(x0, j), q), dir = V(0, j <= low ? -.7 : 0, q);
      const flip = hash(i, j, q) < .5, t = (a, c, d, n) => b.tri(a, c, d, H.paint(a.clone().add(c).add(d).multiplyScalar(1 / 3), j - low, hash(i, j, q * 3 + n), q), dir);
      if (flip) { t(A, B, C, 0); t(A, C, D, 1); } else { t(A, B, D, 0); t(B, C, D, 1); }
    }
    // inside the bulwark, down to the deck; the rail on top of it
    for (let i = 1; i < xs.length; i++) {
      const [x0, x1] = [xs[i - 1], xs[i]], p = (x, y) => at(x, y, q, IN), S0 = s(x0), S1 = s(x1), d0 = H.deck(x0), d1 = H.deck(x1);
      b.quad(p(x0, d0), p(x1, d1), p(x1, S1), p(x0, S0), mul(inside, .85 + .2 * hash(i, 5, q)), V(0, 0, -q));
      const o = (x, y, e) => { const v = at(x, s(x), q); v.y = y; v.z = q * Math.max(.02, Math.abs(v.z) + e); return v; }, R = .06, c = mul(rail, .9 + .2 * hash(i, 7, q));
      b.quad(o(x0, S0 + R, .05), o(x1, S1 + R, .05), o(x1, S1 + R, -.12), o(x0, S0 + R, -.12), c, V(0, 1, 0));
      b.quad(o(x0, S0 - .03, .05), o(x1, S1 - .03, .05), o(x1, S1 + R, .05), o(x0, S0 + R, .05), mul(c, .85), V(0, 0, q));
      b.quad(o(x0, S0 - .03, -.12), o(x1, S1 - .03, -.12), o(x1, S1 + R, -.12), o(x0, S0 + R, -.12), mul(c, .7), V(0, 0, -q));
    }
  }
  // worn paint, lying on the faces: skin(x, y, q) is the spot on the flat faces, a hair proud of them
  const skin = (x, y, q) => {
    const i = xs.findIndex((v, n) => n && v >= x); if (i < 1 || x < xs[0]) return null;
    const f = (x - xs[i - 1]) / (xs[i] - xs[i - 1]), P = (j) => at(xs[i - 1], level(xs[i - 1], j), q).lerp(at(xs[i], level(xs[i], j), q), f);
    for (let j = 1; j <= rows; j++) { const a = P(j - 1), c = P(j); if (y >= a.y && y <= c.y) { const v = a.lerp(c, (y - a.y) / (c.y - a.y)); v.z += q * .009; v.x += .006 * clamp((x - 2) / 3, 0, 1); return v; } }
    return null;
  };
  for (const [x, y, q, rx, ry, tone, seed, n] of H.worn()) flake(b, (u, v) => skin(x + u, y + v, q), rx, ry, tone, V(0, 0, q), seed, n);
  // the deck, laid in planks fore and aft
  const N = H.boards;
  for (let i = 1; i < xs.length; i++) for (let n = 0; n < N; n++) {
    const [x0, x1] = [xs[i - 1], xs[i]], p = (x, f) => { const v = at(x, H.deck(x), 1, IN); v.z *= f; return v; }, f0 = n / N * 2 - 1, f1 = (n + 1) / N * 2 - 1;
    b.quad(p(x0, f0), p(x0, f1), p(x1, f1), p(x1, f0), mul(planks, .74 + .36 * hash(n, Math.floor(i / 3), 9)), V(H.deck(x1) > H.deck(x0) + .1 ? -1 : 0, .3, 0));
  }
  // the transom, outside and in, and its rail
  const x = xs[0];
  for (let j = 1; j <= rows; j++) {
    const a = level(x, j - 1), c = level(x, j), p = (y, q) => at(x, y, q);
    for (let n = 0; n < 4; n++) { const f = n / 2 - 1, g = f + .5, m = (y, e) => { const v = p(y, 1); v.z *= e; return v; }, mid = m((a + c) / 2, f + .25); b.quad(m(a, f), m(a, g), m(c, g), m(c, f), H.paint(mid, j - low, hash(n, j, 21), 0), V(-1, 0, 0)); }
  }
  const d = H.deck(x), S = s(x), z = half(x, S), wall = (y0, y1, X, c, n) => b.quad(V(X, y0, -z + .03), V(X, y0, z - .03), V(X, y1, z - .03), V(X, y1, -z + .03), c, V(n, 0, 0));
  wall(d, S, x + IN, mul(inside, .9), 1);
  b.quad(V(x - .05, S + .06, -z), V(x - .05, S + .06, z), V(x + .12, S + .06, z), V(x + .12, S + .06, -z), rail, V(0, 1, 0));
  wall(S - .03, S + .06, x - .05, mul(rail, .85), -1); wall(S - .03, S + .06, x + .12, mul(rail, .7), 1);
  // the stem post up its nose
  const e = H.x1, post = [...range(k(e), s(e) + .16, 5)].map((y) => V(lean(e, y) + .02, y, 0));
  tube(b, post, { sides: 4, radius: () => H.post, tone: () => mul(rail, .8), capTone: mul(rail, 1.05) });
  // and the keel under it
  tube(b, [V(x + .05, k(x) + .02, 0), V(0, k(0) + .02, 0), V(H.x1 - 2.6, k(H.x1 - 2.6) + .02, 0), V(e - .05, k(e) + .03, 0)], { sides: 4, radius: () => .07, tone: () => H.paint(V(0, 0, 0), -3, .9, 1), capTone: rgb(0x3a2a24) });
  return b.geometry();
}

// ---- fittings ----
function box(b, x, y, z, sx, sy, sz, tone, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), p = (i, j, k) => { const X = i * sx / 2, Z = k * sz / 2; return V(x + X * c + Z * s, y + j * sy / 2, z - X * s + Z * c); };
  const d = (i, k) => V(i * c + k * s, 0, -i * s + k * c);
  b.quad(p(-1, 1, -1), p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), mul(tone, 1.08), V(0, 1, 0)); b.quad(p(-1, -1, -1), p(-1, -1, 1), p(1, -1, 1), p(1, -1, -1), mul(tone, .6), V(0, -1, 0));
  for (const q of [-1, 1]) { b.quad(p(-1, -1, q), p(1, -1, q), p(1, 1, q), p(-1, 1, q), mul(tone, q > 0 ? .97 : .9), d(0, q)); b.quad(p(q, -1, -1), p(q, -1, 1), p(q, 1, 1), p(q, 1, -1), mul(tone, .93), d(q, 0)); }
}
const rod = (b, a, c, r, tone, sides = 6) => tube(b, [V(...a), V(...c)], { sides, radius: () => r, tone: () => tone, capTone: mul(tone, 1.1) });
// a wall between four corners, laid in nu × nv faces so its paint can be worn; then windows on it, each a frame and a pane standing just off it
function wall(b, A, B, C, D, dir, nu, nv, tone) {
  const at = (u, v) => A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), v), n = new THREE.Vector3().crossVectors(B.clone().sub(A), D.clone().sub(A)).normalize(); if (n.dot(dir) < 0) n.negate();
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)], k = hash(i, j, nu) < .5 ? 0 : 1;
    b.tri(q[k], q[k + 1], q[k + 2], tone((i + .3) / nu, (j + .3) / nv, hash(i, j, 1)), n); b.tri(q[k], q[k + 2], q[(k + 3) % 4], tone((i + .7) / nu, (j + .7) / nv, hash(i, j, 2)), n);
  }
  if (tone.wear) for (let i = 0; i < tone.wear * A.distanceTo(B); i++) {   // (bare patches, thickest low down and under the windows)
    const s = i + nu * 100 + dir.x * 37 + dir.z * 53, u = hash(s, 41), v = hash(s, 42) ** 1.7, big = hash(s, 43) ** 2, W = A.distanceTo(B), T = A.distanceTo(D);
    flake(b, (x, y) => { const U = u + x / W, Y = v + y / T; return U > 0 && U < 1 && Y > 0 && Y < 1 ? at(U, Y).addScaledVector(n, .006) : null; }, .03 + tone.big * big, .04 + tone.big * 1.2 * big * hash(s, 45), RUST[Math.floor(hash(s, 44) * 3)], n, s, 7);
  }
  const pane = (u0, v0, u1, v1, off, t) => b.quad(...[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => at(u, v).addScaledVector(n, off)), t, n);
  const W = A.distanceTo(B), T = A.distanceTo(D);
  return (u0, v0, u1, v1, frame, glass, f = .045) => {
    pane(u0 - f / W, v0 - f / T, u1 + f / W, v1 + f / T, .012, frame); const um = u0 + (u1 - u0) * .42, up = u0 + (u1 - u0) * .7;
    pane(u0, v0, u1, v1, .024, glass);
    if (glass[2] < .2 && u1 - u0 > .05) b.quad(...[[um, v0], [up, v0], [up + (u1 - up) * .5, v1], [um + (u1 - up) * .5, v1]].map(([u, v]) => at(u, v).addScaledVector(n, .032)), mul(glass, 1.7), n);   // the sky in it
  };
}
// a cabin's four walls between a floor and a roof line: [x aft, x forward, half width, y] of each. Returns the four walls' window-makers
function cabin(b, [a0, f0, w0, y0], [a1, f1, w1, y1], tone, nu = 5, nv = 5) {
  const P = V, side = (q) => wall(b, P(a0, y0, q * w0), P(f0, y0, q * w0), P(f1, y1, q * w1), P(a1, y1, q * w1), V(0, 0, q), nu, nv, tone);
  return { left: side(-1), right: side(1), front: wall(b, P(f0, y0, -w0), P(f0, y0, w0), P(f1, y1, w1), P(f1, y1, -w1), V(1, 0, 0), nu, nv, tone), back: wall(b, P(a0, y0, -w0), P(a0, y0, w0), P(a1, y1, w1), P(a1, y1, -w1), V(-1, 0, 0), nu, nv, tone) };
}
// a cambered roof slab: its middle stands `up` over its edges
function roof(b, x0, x1, w, y, thick, up, tone, edge) {
  const n = 6, zs = range(-w, w, n), top = (z) => y + thick + up * (1 - (z / w) ** 2);
  for (let i = 0; i < n; i++) {
    const [p, q] = [zs[i], zs[i + 1]];
    for (let j = 0; j < 4; j++) { const a = x0 + (x1 - x0) * j / 4, c = x0 + (x1 - x0) * (j + 1) / 4; b.quad(V(a, top(p), p), V(c, top(p), p), V(c, top(q), q), V(a, top(q), q), tone(i, j), V(0, 1, 0)); }
    b.quad(V(x0, y, p), V(x1, y, p), V(x1, y, q), V(x0, y, q), mul(edge, .6), V(0, -1, 0));
    for (const [x, d] of [[x0, -1], [x1, 1]]) b.quad(V(x, y, p), V(x, y, q), V(x, top(q), q), V(x, top(p), p), edge, V(d, 0, 0));
  }
  for (const q of [-1, 1]) b.quad(V(x0, y, q * w), V(x1, y, q * w), V(x1, y + thick, q * w), V(x0, y + thick, q * w), mul(edge, .92), V(0, 0, q));
}
const cleat = (b, x, y, z, tone) => { box(b, x, y + .05, z, .12, .1, .08, tone); box(b, x, y + .125, z, .36, .05, .07, mul(tone, 1.15)); };
const ring = (b, x, y, z, r, thick, tone, stripe) => { const n = 14; tube(b, Array.from({ length: n + 1 }, (_, i) => V(x + r * Math.cos(i / n * 6.2832), y + r * Math.sin(i / n * 6.2832), z)), { sides: 6, radius: () => thick, tone: (t) => Math.floor(t * 8) % 2 ? stripe : tone, caps: [false, false] }); };

// ---------- The lobster boat ----------
const L = {
  x0: -4.6, x1: 4.75, wl: .75, low: 4, high: () => [0, .2, .42, .64, .86, 1], rake: .32, post: .075, boards: 10,
  w: (x) => x < -1 ? 1.62 - .22 * ((-1 - x) / 3.6) ** 2 : Math.max(.03, 1.62 * (1 - ((x + 1) / 5.78) ** 2.5)),
  s: (x) => 1.46 + .06 * clamp((-2 - x) / 2.6, 0, 1) + 1.02 * clamp((x + 1.6) / 6.35, 0, 1) ** 1.8,
  k: (x) => .05 * clamp(-x / 4.6, 0, 1) + .56 * clamp((x - 2.4) / 2.35, 0, 1) ** 2.4,
  full: (x) => 1 + .75 * clamp((x - 1) / 3.75, 0, 1),
  deck: (x) => x < 1.5 ? .98 : L.s(x) - .2,
};
L.xs = [...range(L.x0, 1.49, 15), ...range(1.51, 3.6, 6), 3.95, 4.25, 4.52, L.x1];
const BLUE = [0x1f63c4, 0x1c5ab6, 0x2a6fcd, 0x2360bd].map((c) => rgb(c)), FLAKE = [0xc3a45c, 0xb39a68, 0xa9adb0, 0x8c7448, 0xcfc3a0].map((c) => rgb(c)), RED = [0x5b3226, 0x6a3a2a, 0x4c2d25, 0x735040].map((c) => rgb(c));
L.paint = (p, j, r) => {
  if (j <= 0) return mul(RED[Math.floor(r * 4)], j === 0 ? .82 : 1);                          // the old red underneath, slimy at the waterline
  if (j >= 5) return rgb(0x23262b, .9 + .3 * r);                                              // a black band under the rail
  return mul(BLUE[Math.floor(r * 4)], .9 + .2 * noise(p.x, p.y * 3));
};
// it comes away in flakes, small ones round big, in patches: most of all round the turn of the bow and down by the water
L.worn = () => {
  const out = [];
  for (let i = 0; out.length < 400 && i < 4000; i++) {
    const x = L.x0 + .2 + 9 * hash(i, 1), v = hash(i, 2) ** 1.25, y = L.wl + .05 + v * .78 * (L.s(x) - L.wl), q = hash(i, 3) < .5 ? -1 : 1;
    if (noise(x * 1.1 + q * 9, y * 4) + .16 * clamp((x - 1) / 3, 0, 1) - .2 * v < .4) continue;
    const big = hash(i, 4) ** 3, tone = mul(FLAKE[Math.floor(hash(i, 5) * 5)], .85 + .25 * hash(i, 6));
    out.push([x, y, q, .06 + .3 * big, .022 + .07 * big, tone, i, big > .15 ? 8 : 5]);
  }
  return out;
};
export const lobsterHull = () => hull(L, rgb(0xb9b7a8), rgb(0x8d8a7e), rgb(0x24272c));
const WHITE = [0xd8d5c8, 0xcdc9ba, 0xe2dfd4].map((c) => rgb(c)), RUST = [0x7d5a3f, 0x8f6a48, 0x6b4c38].map((c) => rgb(c)), GLASS = rgb(0x2a3a42), TRIMBLUE = rgb(0x1e5fc0);
const white = (wear, big) => Object.assign((u, v, r) => mul(WHITE[Math.floor(r * 3)], .92 + .1 * v), { wear, big });
export function lobsterHouse() {
  const b = new Builder(), y0 = .97, y1 = 2.94, frame = rgb(0xe4e1d6);
  // the wheelhouse, its screen leaning back; three panes in front, two a side, a doorway behind
  const h = cabin(b, [-1.5, 1.42, 1.18, y0], [-1.42, 1.08, 1.06, y1], white(20, .2), 4, 3);
  for (const [a, c] of [[.07, .33], [.38, .62], [.67, .93]]) h.front(a, .67, c, .93, frame, GLASS);
  for (const s of [h.left, h.right]) { s(.13, .66, .47, .92, frame, GLASS); s(.56, .66, .9, .92, frame, GLASS); }
  h.back(.34, .02, .66, .88, rgb(0xa9a597), rgb(0x1b2023)); h.back(.08, .62, .25, .86, frame, GLASS); h.back(.75, .62, .92, .86, frame, GLASS);
  roof(b, -1.78, 1.42, 1.26, y1, .09, .07, (i, j) => mul(TRIMBLUE, .86 + .3 * hash(i, j, 4)), mul(TRIMBLUE, .95));
  // the low blue cuddy forward of it, on the foredeck, with a hatch
  const y = 1.72, t = (u, v, r) => mul(TRIMBLUE, .85 + .25 * r);
  cabin(b, [1.44, 3.1, .86, y - .2], [1.44, 3.0, .8, y + .36], t, 3, 1);
  roof(b, 1.4, 3.08, .84, y + .36, .05, .06, (i, j) => mul(WHITE[1], .88 + .14 * hash(i, j)), mul(TRIMBLUE, .9));
  box(b, 2.35, y + .5, 0, .6, .1, .6, rgb(0x9b9788));
  // on the roof: a radar dome on its bracket, two lamps, a horn, the exhaust
  rod(b, [-.05, 3.05, .1], [-.05, 3.3, .1], .06, rgb(0xb9bab4)); tube(b, [V(-.05, 3.28, .1), V(-.05, 3.33, .1), V(-.05, 3.47, .1), V(-.05, 3.53, .1)], { sides: 12, radius: (q) => q < .1 || q > .9 ? .2 : .27, tone: () => rgb(0xe6e5de), capTone: rgb(0xf0efe8) });
  for (const [x, z] of [[1.0, -.62], [-.95, .75]]) { rod(b, [x, 3.0, z], [x, 3.2, z], .03, rgb(0x3a3d40)); rod(b, [x - .12, 3.26, z], [x + .13, 3.26, z], .11, rgb(0x2b2e31), 8); rod(b, [x + .125, 3.26, z], [x + .14, 3.26, z], .09, rgb(0xe9e2b8), 8); }
  rod(b, [-1.2, 3.0, -.7], [-1.2, 3.75, -.7], .07, rgb(0x5a4a40), 8); rod(b, [-1.2, 3.72, -.7], [-1.36, 3.86, -.7], .07, rgb(0x3d3530), 8);
  // the pot hauler on its davit, and an engine box in the cockpit
  tube(b, smoothPath([V(-1.62, 1.5, 1.3), V(-1.62, 2.4, 1.32), V(-1.62, 2.62, 1.55), V(-1.62, 2.5, 1.85)], 8), { sides: 6, radius: () => .045, tone: () => rgb(0x8b8d8a), capTone: rgb(0x8b8d8a) });
  rod(b, [-1.72, 2.38, 1.85], [-1.52, 2.38, 1.85], .14, rgb(0xa8a49a), 10);
  box(b, -2.45, 1.2, 0, 1.0, .46, .9, rgb(0xaeaa9b)); box(b, -2.45, 1.46, 0, 1.08, .06, .98, rgb(0x7e7b70));
  for (const q of [-1, 1]) { cleat(b, -4.1, L.s(-4.1) + .06, q * (L.w(-4.1) - .04), rgb(0x5a5d5e)); cleat(b, 3.35, L.s(3.35) + .06, q * (L.w(3.35) - .04), rgb(0x5a5d5e)); }
  rod(b, [4.05, L.deck(4.05), 0], [4.05, L.s(4.05) + .3, 0], .07, rgb(0x6b5a46));   // the bitt
  return b.geometry();
}
export function lobsterMast() {
  const b = new Builder(), w = rgb(0xdedcd2), d = rgb(0x4a4d50);
  tube(b, [V(1.62, 2.1, 0), V(1.6, 3.4, 0), V(1.55, 5.3, 0)], { sides: 7, radius: (t) => .075 - .03 * t, tone: () => w, capTone: w });
  rod(b, [1.57, 4.55, -.5], [1.57, 4.55, .5], .025, w); rod(b, [1.56, 5.0, -.28], [1.56, 5.0, .28], .02, w);
  for (const z of [-.46, .46]) rod(b, [1.57, 4.5, z], [1.57, 4.72, z], .045, d);
  rod(b, [1.56, 5.25, 0], [1.5, 7.3, 0], .016, d, 4); rod(b, [.95, 3.0, .5], [.7, 6.6, .62], .016, d, 4);
  for (const q of [-1, 1]) rod(b, [1.56, 4.9, 0], [2.7, L.s(2.7) + .05, q * L.w(2.7) * .95], .012, d, 3);
  return b.geometry();
}

// ---------- The trawler ----------
const T = {
  x0: -7.3, x1: 7.4, wl: 1.1, low: 5, high: (x) => { const [a, c] = T.band(x); return [0, a * .28, a * .55, a * .8, a, (a + c) / 2, c, 1]; }, rake: .75, post: .12, boards: 14,
  w: (x) => x < 0 ? 2.38 - .42 * (-x / 7.3) ** 2.4 : Math.max(.04, 2.38 * (1 - (x / 7.45) ** 2.7)),
  s: (x) => 2.42 + .16 * clamp((-3 - x) / 4.3, 0, 1) ** 1.6 + .5 * clamp((x - 2.6) / 1.2, 0, 1) + 1.05 * clamp((x + .5) / 7.9, 0, 1) ** 2,
  k: (x) => .12 * clamp(-x / 7.3, 0, 1) + .95 * clamp((x - 4.2) / 3.2, 0, 1) ** 2.2,
  full: (x) => 1 + .7 * clamp((x - 2) / 5.4, 0, 1),
  deck: (x) => x < 4.0 ? 1.72 : T.s(x) - .42,
};
T.xs = [...range(T.x0, 2.4, 13), 2.9, 3.35, 3.8, 3.99, ...range(4.01, 6.1, 5), 6.5, 6.85, 7.15, T.x1];
const SCARLET = [0x9e2420, 0x90201d, 0xaa2b25].map((c) => rgb(c)), CREAM = [0xe3d7ab, 0xdccfa0, 0xe9dfba].map((c) => rgb(c)), BOTTOM = [0x8d5a4c, 0x9c6a58, 0x80503f, 0xa67866].map((c) => rgb(c));
// the cream runs between these two shares of the height over the water: a deep panel at the bow, narrowing in a sweep to a line running aft
T.band = (x) => { const f = clamp((x - .4) / 3.2, 0, 1), k = f * f * (3 - 2 * f); return [.8 - .36 * k, .91 + .07 * k]; };
T.paint = (p, j, r) => {
  if (j <= 0) return mul(j === 0 ? rgb(0x77463a) : BOTTOM[Math.floor(r * 4)], .85 + .25 * noise(p.x * 1.3, p.y * 3));
  if (j === 5 || j === 6) return mul(CREAM[Math.floor(r * 3)], .94 + .08 * noise(p.x * 2, p.y * 3));
  return mul(SCARLET[Math.floor(r * 3)], .9 + .25 * noise(p.x, p.y * 2));
};
// rust: thin runs weeping down from the rail, scabs along the waterline
T.worn = () => {
  const out = [], rust = [0x9a5a30, 0xb07a44, 0x7c4a30].map((c) => rgb(c));
  for (let i = 0; i < 110; i++) {
    const x = T.x0 + .3 + 14.2 * hash(i, 31), q = i % 2 ? 1 : -1, h = T.s(x) - T.wl, [a, c] = T.band(x), run = i % 3;
    const len = .1 + .3 * hash(i, 32) ** 2, y = run ? T.wl + h * (run === 1 ? c : a + (c - a) * hash(i, 34)) - len * .9 : T.wl + .05 + .12 * hash(i, 33);
    out.push(run ? [x, y, q, .012 + .022 * hash(i, 35), len, mul(rust[i % 3], .9), i, 6] : [x, y, q, .05 + .16 * hash(i, 36), .02 + .035 * hash(i, 37), mul(rust[2], .75), i, 6]);
  }
  return out;
};
export const trawlerHull = () => hull(T, rgb(0xcfc8ae), rgb(0x86765f), rgb(0x9a8d74));
export function trawlerHouse() {
  const b = new Builder(), y0 = 1.7, y1 = 4.55, frame = rgb(0x4b4338);
  // the deckhouse: windows all round the top of it, a door on each side, a visor over the screen
  const h = cabin(b, [-.7, 3.75, 1.5, y0], [-.7, 3.55, 1.42, y1], white(7, .11), 5, 3), grid = rgb(0x26343c);
  for (let i = 0; i < 5; i++) h.front(.06 + i * .182, .7, .06 + i * .182 + .14, .92, frame, grid);
  for (const s of [h.left, h.right]) { for (let i = 0; i < 3; i++) s(.55 + i * .145, .7, .55 + i * .145 + .11, .92, frame, grid); s(.3, .03, .45, .78, rgb(0x8d7a5c), rgb(0xb79a68)); s(.335, .5, .415, .72, frame, grid); s(.07, .5, .2, .72, frame, grid); }
  h.back(.38, .03, .62, .74, rgb(0x8d7a5c), rgb(0xa88c5e)); h.back(.1, .5, .28, .72, frame, grid); h.back(.72, .5, .9, .72, frame, grid);
  roof(b, -1.0, 4.0, 1.66, y1, .1, .1, (i, j) => mul(rgb(0xd3cdb9), .88 + .16 * hash(i, j, 8)), rgb(0xe6dfc8));
  // on top: the red funnel and its bent vent, a lamp, a raft in its canister, a radar bar
  rod(b, [.35, 4.6, .55], [.35, 5.75, .55], .24, rgb(0xa32823), 12); rod(b, [.35, 5.74, .55], [.35, 5.84, .55], .27, rgb(0x20262b), 12);
  tube(b, smoothPath([V(-.35, 4.6, -.7), V(-.35, 5.15, -.7), V(-.2, 5.38, -.7), V(.1, 5.4, -.7)], 7), { sides: 9, radius: (t) => .13 + .09 * clamp((t - .7) / .3, 0, 1), tone: () => rgb(0xa32823), capTone: rgb(0x14222c) });
  rod(b, [1.1, 4.9, -.9], [2.2, 4.9, -.9], .23, rgb(0xe8e6dc), 10); for (const x of [1.35, 1.95]) box(b, x, 4.7, -.9, .1, .16, .5, rgb(0x5d5a50));
  rod(b, [2.9, 4.7, 0], [2.9, 5.15, 0], .07, rgb(0xc9c7bd)); box(b, 2.9, 5.21, 0, .16, .12, 1.3, rgb(0xe8e6dc), .5);
  ring(b, .1, 3.35, 1.56, .3, .065, rgb(0xd8602c), rgb(0xf0ece0));
  // the foredeck: the windlass, a hatch, and the rail round it
  const F = T.deck(5); rod(b, [5.35, F + .3, -.5], [5.35, F + .3, .5], .2, rgb(0x5d5148), 10); for (const z of [-.42, .42]) box(b, 5.35, F + .17, z, .5, .5, .1, rgb(0x4b4f50));
  box(b, 4.62, T.deck(4.62) + .16, 0, .7, .26, .8, rgb(0xb3a27a));
  const edge = (x, q) => [x + (x > 5 ? .75 * clamp((x - 4.4) / 3, 0, 1) ** 2 : 0), T.s(x) + .05, q * Math.max(.05, T.w(x) - .03)], iron = rgb(0xb9bfba), posts = [3.95, 4.7, 5.4, 6.05, 6.65];
  for (const q of [-1, 1]) {
    for (const x of posts) { const [X, Y, Z] = edge(x, q); rod(b, [X, Y, Z], [X, Y + .75, Z], .025, iron, 5); }
    for (const up of [.4, .75]) tube(b, [...posts, 7.0].map((x) => { const [X, Y, Z] = edge(x, q); return V(X, Y + up, x === 7 ? 0 : Z); }), { sides: 5, radius: () => .024, tone: () => iron, capTone: iron });
    cleat(b, -6.6, T.s(-6.6) + .06, q * (T.w(-6.6) - .05), rgb(0x54575a)); cleat(b, 5.0, T.s(5.0) + .06, q * (T.w(5.0) - .05), rgb(0x54575a)); cleat(b, -1.6, T.s(-1.6) + .06, q * (T.w(-1.6) - .05), rgb(0x54575a));
  }
  // the after deck: the fish hold's hatch, and the net on its drum under the gallows
  box(b, -4.35, 1.86, 0, 1.3, .3, 1.5, rgb(0x9d8f74)); 
  for (const z of [-1.0, 1.0]) { rod(b, [-6.0, 2.5, z - .05], [-6.0, 2.5, z + .05], .55, rgb(0x8b4a2c), 12); box(b, -6.0, 2.0, z * 1.13, .3, .58, .12, rgb(0x5a4a40)); }
  tube(b, range(-.94, .94, 8).map((z) => V(-6.0, 2.5, z)), { sides: 10, radius: (t, k) => .37 + .07 * hash(Math.round(t * 8), k), tone: (t) => mul(rgb(0x2f6b55), .8 + .4 * hash(Math.round(t * 40), 3)), capTone: rgb(0x24503f) });
  return b.geometry();
}
export function trawlerRig() {
  const b = new Builder(), wood = rgb(0xb98a50), rusty = rgb(0x8a5a38), wire = rgb(0x3f4346), white = rgb(0xd5d2c6);
  // the mainmast behind the house, with its crosstrees, lamps and aerials
  tube(b, [V(-1.25, 1.72, 0), V(-1.27, 5, 0), V(-1.3, 10.1, 0)], { sides: 8, radius: (t) => .15 - .07 * t, faceTone: (p) => p.y < 5.4 ? wood : p.y < 5.8 ? rusty : white, capTone: white });
  for (const [y, w] of [[8.1, .95], [9.2, .6]]) { rod(b, [-1.29, y, -w], [-1.29, y, w], .04, white); for (const q of [-1, 1]) rod(b, [-1.29, y - .02, q * w * .92], [-1.29, y + .22, q * w * .92], .07, rgb(0x2b2e31), 7); }
  rod(b, [-1.3, 10.0, 0], [-1.3, 11.6, .05], .02, wire, 4); rod(b, [-1.29, 9.2, .5], [-1.29, 10.7, .55], .017, wire, 4);
  // the gallows: a tall pole either side, braced across the top, and the boom reaching aft over the deck
  for (const q of [-1, 1]) { tube(b, [V(-2.6, 1.72, q * 1.95), V(-2.55, 5, q * 1.75), V(-2.5, 8.3, q * 1.5)], { sides: 7, radius: (t) => .12 - .045 * t, faceTone: (p) => p.y < 3.4 ? white : hash(Math.round(p.y * 2), q) > .6 ? rusty : wood, capTone: wood }); rod(b, [-2.52, 6.6, q * 1.62], [-1.28, 6.9, 0], .045, rusty); }
  rod(b, [-2.53, 6.1, -1.68], [-2.53, 6.1, 1.68], .07, rusty); rod(b, [-2.51, 7.9, -1.54], [-2.51, 7.9, 1.54], .055, wood);
  rod(b, [-1.4, 3.4, 0], [-6.3, 6.2, 0], .085, wood, 7); rod(b, [-6.15, 6.1, 0], [-6.15, 5.6, 0], .06, rgb(0x54575a)); rod(b, [-6.15, 5.6, 0], [-6.0, 3.0, 0], .02, wire, 4);
  // the stays
  const line = (a, c) => rod(b, a, c, .017, wire, 3), X = (x) => x + .75 * clamp((x - 4.4) / 3, 0, 1) ** 2;
  line([-1.3, 9.8, 0], [X(7.2), T.s(7.2) + .1, 0]); line([-1.29, 8.1, 0], [-6.25, 6.2, 0]); line([-2.5, 8.2, 0], [T.x0 + .1, T.s(T.x0) + .06, 0]);
  for (const q of [-1, 1]) { line([-1.3, 9.6, 0], [.6, T.s(.6) + .05, q * 2.3]); line([-1.29, 8.1, q * .9], [-.2, T.s(-.2) + .05, q * 2.3]); line([-2.5, 8.2, q * 1.5], [-5.6, T.s(-5.6) + .05, q * 2.05]); line([-2.5, 8.2, q * 1.5], [-1.29, 9.2, q * .5]); }
  return b.geometry();
}
// the pound boards slatted across her stern quarter, which the wind can have: [x, y, z, length, height, thickness]
export const POUND = [-1, 1].flatMap((q) => [0, 1, 2, 3].map((j) => [-6.15, T.s(-6) + .2 + j * .21, q * (T.w(-6.1) - .06), 1.9, .15, .05]));

// ---------- A lobster trap: laths on bent hoops, netting in its ends, a line coiled on top ----------
export function trapGeometry() {
  const b = new Builder(), R = .25, len = .92, lath = [0x9c7d52, 0x8a6d47, 0xa98a5e, 0x7d6545].map((c) => rgb(c)), up = .1;
  for (const z of [-.22, -.075, .075, .22]) box(b, 0, .035, z, len, .025, .085, lath[Math.floor(hash(z * 50) * 4)]);
  for (const x of [-.42, 0, .42]) { box(b, x, .012, 0, .05, .024, .54, rgb(0x6e573a)); tube(b, [V(x, .04, -R), V(x, up, -R), ...range(0, 6, 6).map((i) => { const a = Math.PI * i / 6; return V(x, up + R * Math.sin(a), -R * Math.cos(a)); }), V(x, .04, R)].filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > .01), { sides: 4, radius: () => .02, tone: () => rgb(0x7a6040), capTone: rgb(0x7a6040) }); }
  for (let i = 0; i <= 8; i++) {   // laths over the hoops, a gap between each
    const a = Math.PI * i / 8, y = up + (R + .03) * Math.sin(a), z = -(R + .03) * Math.cos(a), n = V(0, Math.sin(a), -Math.cos(a)), t = V(0, Math.cos(a), Math.sin(a)), c = lath[i % 4], w = .034, h = .011, X = len / 2 - .01 * (i % 3);
    const p = (x, s, o) => V(x, y, z).addScaledVector(t, s * w).addScaledVector(n, o * h);
    b.quad(p(-X, -1, 1), p(X, -1, 1), p(X, 1, 1), p(-X, 1, 1), c, n); b.quad(p(-X, -1, -1), p(X, -1, -1), p(X, 1, -1), p(-X, 1, -1), mul(c, .6), n.clone().negate());
    for (const s of [-1, 1]) { b.quad(p(-X, s, -1), p(X, s, -1), p(X, s, 1), p(-X, s, 1), mul(c, .8), t.clone().multiplyScalar(s)); b.quad(p(s * X, -1, -1), p(s * X, 1, -1), p(s * X, 1, 1), p(s * X, -1, 1), mul(c, .9), V(s, 0, 0)); }
  }
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -.15 + i * .1, h = up + Math.sqrt(R * R - z * z); rod(b, [q * .42, .05, z], [q * .42, h, z + (i % 2 ? .03 : -.03)], .008, rgb(0x3f6d5a), 3); if (i < 3) rod(b, [q * .42, .1 + i * .08, -.22], [q * .42, .1 + i * .08, .22], .008, rgb(0x3f6d5a), 3); }
  tube(b, range(0, 26, 26).map((i) => { const a = i * .5, r = .1 + .012 * (i % 7); return V(.12 + r * Math.cos(a), .4 + i * .0016, r * Math.sin(a)); }), { sides: 4, radius: () => .014, tone: () => rgb(0xd98a3a), capTone: rgb(0xd98a3a) });
  return b.geometry();
}

// ---------- What the game needs to know ----------
// draft: how deep she sits; half(x), deck(x): half her width and her deck's height; ties: where her ropes make fast [x, y, half width];
// load: the gear set out on her deck, each a thing of its own [type, x, z, turn, height over the deck]
const about = (H, draft, ties, load) => ({ draft, x0: H.x0, x1: H.x1, half: H.w, deck: H.deck, ties: ties.map((x) => [x, H.s(x) + .16, H.w(x) - .04]), load });
export const BOATS = {
  lobsterboat: about(L, L.wl, [-4.1, 3.35], [['lobstertrap', -3.85, -.72, .1, 0], ['lobstertrap', -3.8, -.05, -.08, 0], ['lobstertrap', -3.86, -.42, .04, .39], ['lobstertrap', -3.7, .78, 1.45, 0], ['buoy', -2.3, 1.05, .6, 0], ['crate', -2.25, -1.02, .3, 0]]),
  trawler: about(T, T.wl, [-6.6, -1.6, 5.0], [['crate', -3.1, -1.15, .1, 0], ['crate', -3.0, 1.2, .5, 0], ['lobstertrap', -4.4, -1.4, .05, 0], ['lobstertrap', -4.35, 1.4, -.1, 0], ['tire', -5.1, .2, 0, 0], ['fish', -4.35, .25, .8, .3], ['fish', -4.6, -.2, 2.1, .3], ['fish', -4.1, -.35, 3.9, .3], ['buoy', -1.75, 1.55, 1, 0], ['boot', -3.3, .1, 2, 0]]),
};

// A rope hanging between two points, as the corner points of a square tube: 8 lengths of it, into `out` (an array) from `at`
export const ROPE = { cuts: 9, sides: 4, r: .026 };
export function hangRope(out, at, a, c, slack) {
  const { cuts, sides, r } = ROPE, dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < cuts; i++) {
    const t = i / (cuts - 1), x = a.x + dx * t, y = a.y + (c.y - a.y) * t - slack * 4 * t * (1 - t), z = a.z + dz * t;
    for (let k = 0; k < sides; k++) { const q = k * Math.PI * 2 / sides, s = Math.cos(q) * r; out[at++] = x - dz / l * s; out[at++] = y + Math.sin(q) * r; out[at++] = z + dx / l * s; }
  }
  return at;
}
