// The soggy boot out of the ponds: an old brown lace-up workboot that's been under water for years. Toe along +x, base at y 0.
// Built the way the boot is: a thin welted leather sole with a low heel; a vamp that has sunk in, ripped from the sole on one side;
// a hard round toe cap stitched over its front; and the two quarters, wrapped round the heel and lapped over the vamp, gaping wide
// open and slumped back so their canvas lining shows. The tongue has sagged inside and the string's still tied in a bow.
// One mesh; three of them (v 0-2), the second the other foot.
import * as THREE from 'three';
import { Builder, tube } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hue = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const lerp = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
const HIDES = [[0x6b4e35, 0x5c412b, 0x7a5c41], [0x74553a, 0x644830, 0x846548], [0x5e4735, 0x503b2b, 0x6d5541]].map((r) => r.map(hue));
const [WET, WORN, CAPS, CAPS2, SCUFF, ALGAE, SILT] = [0x37271b, 0x9a8568, 0x43342a, 0x372a22, 0x6d5c4b, 0x56602f, 0x6a5d43].map(hue);
const [CANVAS, CANVAS2, CANVAS3, INSIDE, INSIDE2, TONGUE, TONGUE2] = [0xa08a69, 0x8c7757, 0x6f5d44, 0x1d1611, 0x2a2019, 0x5a4330, 0x4a3626].map(hue);
const [SOLE, SOLE2, WELT, WELT2, STITCH, LACE, LACE2, RING, RING2, HOLE] = [0x33271d, 0x40322a, 0x6b5338, 0x55412b, 0xb09a76, 0xb39a6e, 0x94804f, 0x6f6250, 0x544a3d, 0x120d0a].map(hue);
const YB = .026;   // the top of the sole
const spline = (rows, s) => { const n = rows.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(s))), t = s - i, at = (j) => rows[clamp(j, 0, n)]; return rows[0].map((_, k) => { const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }); };
// the foot, from the toe back: [x, its height, half its width]
const FOOT = [[.303, .032, .03], [.295, .066, .054], [.272, .089, .074], [.242, .095, .089], [.212, .09, .0935], [.188, .072, .09], [.162, .072, .086], [.136, .088, .08], [.108, .108, .073], [.075, .128, .067], [.035, .148, .062]];
// the quarters, from the sole up: the heel [x, y], the side [x, y, z], the front edge [x, y, z]
const QUARTER = [
  [-.146, .026, -.03, .026, .073, .088, .026, .083], [-.153, .068, -.03, .064, .074, .106, .054, .0865], [-.152, .115, -.028, .105, .071, .128, .088, .07], [-.142, .158, -.028, .145, .067, .142, .117, .036],
  [-.134, .197, -.03, .182, .066, .118, .148, .026], [-.133, .235, -.032, .22, .07, .092, .184, .029], [-.14, .272, -.034, .258, .079, .072, .222, .042], [-.153, .306, -.036, .295, .091, .062, .262, .062],
  [-.169, .336, -.04, .328, .102, .058, .3, .083], [-.184, .36, -.046, .354, .109, .05, .334, .1],
];
const inward = (x) => -.013 * sm(.04, .28, x);   // the foot turns in toward the toe

export function soggyBootGeometry(v = 0) {
  const b = new Builder(), [HIDE, HIDE2, HIDE3] = HIDES[v], side = v === 1 ? -1 : 1;
  const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + v * 19.3) * 43758.5453; return n - Math.floor(n); };
  const noise = (p, size) => {   // soft blotches about `size` metres across
    const q = [p.x / size, p.y / size, p.z / size], i = q.map(Math.floor), f = q.map((n, k) => sm(0, 1, n - i[k]));
    let sum = 0;
    for (let c = 0; c < 8; c++) { const o = [c & 1, c >> 1 & 1, c >> 2]; sum += hash(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((m, n, k) => m * (n ? f[k] : 1 - f[k]), 1); }
    return sum;
  };
  const crease = (s, n) => Math.abs(((s * n) % 1 + 1) % 1 * 2 - 1) * 2 - 1;   // a sharp zigzag, -1 to 1
  // leather that's dried and soaked over and over: rubbed pale here, sodden there, slimy round the bottom
  const leather = (p, base = [HIDE, HIDE2, HIDE3]) => {
    const blot = noise(p, .075), fine = noise(p, .026);
    let c = fine > .62 ? base[2] : fine < .38 ? base[1] : base[0];
    c = blot > .5 ? lerp(c, WORN, clamp((blot - .5) * 3, 0, .5)) : lerp(c, WET, clamp((.5 - blot) * 3.2, 0, .6));
    const muck = .05 * noise(V(p.x + 3, p.y, p.z), .06) + .03 - p.y;
    return muck > 0 ? lerp(c, fine > .52 ? ALGAE : SILT, clamp(.25 + muck * 14, 0, .65)) : c;
  };
  const face = (p, q, r, t, tone, out) => b.quad(p, q, r, t, tone, out);
  const middle = (...p) => p.reduce((m, q) => m.add(q), V(0, 0, 0)).multiplyScalar(1 / p.length);

  // ---- the sole: a stitched welt, a thin worn sole and a low heel ----
  const HALF = [[.316, 0], [.31, .032], [.292, .06], [.262, .086], [.222, .1005], [.18, .1], [.135, .0935], [.085, .0885], [.03, .08], [-.04, .08], [-.09, .08], [-.132, .069], [-.157, .043], [-.165, 0]];
  const line = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, z]) => [x, -z])].map(([x, z]) => [x, z + inward(x)]);
  const slab = (pts, y0, y1, tone, top, under) => {
    const c = pts.reduce((m, [x, z]) => [m[0] + x / pts.length, m[1] + z / pts.length], [0, 0]), at = ([x, z], y) => V(x, y, z);
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], out = V(q[1] - p[1], 0, p[0] - q[0]); if (out.x * ((p[0] + q[0]) / 2 - c[0]) + out.z * ((p[1] + q[1]) / 2 - c[1]) < 0) out.negate();
      face(at(p, y0), at(q, y0), at(q, y1), at(p, y1), tone(i), out);
      if (top) b.tri(at(c, y1), at(p, y1), at(q, y1), top(i, p), V(0, 1, 0));
      if (under) b.tri(at(c, y0), at(p, y0), at(q, y0), under, V(0, -1, 0));
    });
  };
  const inset = (pts, d) => { const c = [.07, 0]; return pts.map(([x, z]) => { const l = Math.hypot(x - c[0], z) || 1; return [x - (x - c[0]) / l * d, z - z / l * d]; }); };
  slab(line, .015, YB, (i) => hash(i, 1, 2) > .55 ? lerp(WELT, SILT, .6) : hash(i, 4, 2) > .5 ? WELT2 : WELT, (i) => i % 3 ? WELT2 : WELT, SOLE);
  slab(inset(line.filter(([x]) => x > .06), .004), 0, .015, (i) => i % 4 === 1 ? SOLE2 : SOLE, null, SOLE);
  slab(inset(line.filter(([x]) => x < -.03), .003), 0, .015, (i) => i % 3 === 1 ? SOLE2 : SOLE, null, SOLE);
  { const n = 30, ring = new THREE.CatmullRomCurve3(line.map(([x, z]) => V(.07 + (x - .07) * .972, YB + .0012, z * .957)), true, 'centripetal').getPoints(n * 2);   // the welt's stitches
    for (let i = 0; i < n * 2; i += 2) { const p = ring[i], q = ring[i + 1], d = q.clone().sub(p).cross(V(0, 1, 0)).normalize().multiplyScalar(.0012); if (p.x > .1) face(p.clone().add(d), q.clone().add(d), q.clone().sub(d), p.clone().sub(d), STITCH, V(0, 1, 0)); } }

  // ---- the foot: the sunken vamp, and the toe cap standing proud of it ----
  const M = 16, TOE = 4.35, RIP = [4.7, 7.6];   // (where the cap ends; where the vamp has come away from the sole)
  const foot = (s, k, out = 0) => {   // k: 0 at the sole on +z, over the top, to M
    const [x, h, w] = spline(FOOT, s), a = k / M * Math.PI, sn = Math.sin(a), cs = Math.cos(a), capped = s <= TOE + .001;
    const o = V(-(FOOT[Math.min(10, Math.floor(s) + 1)][0] - x) * 0, sn, cs).normalize();
    let d = out + (capped ? .0035 * sm(0, 1, s) : 0);
    if (!capped) d += .0055 * crease(s + .16 * cs, .95) * sn * (1 - sm(8, 9, s)) - .007 * bump(s, 5.7, .8) * bump(cs, -side * .25, .5);
    else d -= .009 * bump(s, 2.6, .8) * bump(cs, side * .45, .35);   // a dent in the cap
    const torn = side * cs > .55 ? bump(s, (RIP[0] + RIP[1]) / 2, .95) * sm(.55, .9, side * cs) : 0;
    const p = V(x, YB + h * Math.abs(sn) ** .62, w * Math.sign(cs) * Math.abs(cs) ** .8).addScaledVector(o, d - .016 * torn);
    p.z += inward(x);
    if (k === 0 || k === M) p.y = YB;
    return p;
  };
  const F = [0, .35, .8, 1.3, 1.9, 2.5, 3.1, 3.7, 4.1, TOE, TOE + .002, 4.75, 5.05, 5.6, 6.1, 6.6, 7.15, 7.7, 8.2, 9, 10];
  for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < M; k++) {
    const [p, q, r, t] = [foot(F[i], k), foot(F[i + 1], k), foot(F[i + 1], k + 1), foot(F[i], k + 1)], m = middle(p, q, r, t), s = (F[i] + F[i + 1]) / 2, cs = Math.cos((k + .5) / M * Math.PI) * side;
    const hole = s > RIP[0] && s < RIP[1] && cs > .72;
    let c = hole ? (k % 2 ? INSIDE : INSIDE2) : s < TOE ? leather(m, [CAPS, CAPS2, CAPS]) : i === 9 ? WET : leather(m);
    if (s < TOE && noise(m, .05) > .62 && m.y > .06) c = lerp(c, SCUFF, .55);
    b.quad(p, q, r, t, c, V(i < 3 ? .6 : i === 9 ? -1 : 0, Math.sin((k + .5) / M * Math.PI), Math.cos((k + .5) / M * Math.PI)));
  }
  { const nose = V(.3045, YB + .013, inward(.3)); for (let k = 0; k < M; k++) b.tri(nose, foot(0, k), foot(0, k + 1), lerp(CAPS, SCUFF, .3), V(1, 0, 0)); }
  { const back = V(.035, YB + .05, inward(.035)); for (let k = 0; k < M; k++) b.tri(back, foot(10, k), foot(10, k + 1), INSIDE, V(-1, 0, 0)); }
  for (const at of [3.98, 4.18]) for (let k = 1.2; k < M - 1.2; k += .8) {   // the cap's two rows of stitches
    const [p, q] = [foot(at, k, .0012), foot(at, k + .45, .0012)], w = V(.0011, 0, 0); face(p.clone().add(w), q.clone().add(w), q.clone().sub(w), p.clone().sub(w), STITCH, V(0, Math.sin(k / M * Math.PI), Math.cos(k / M * Math.PI)));
  }
  // torn leather: a shard with two faces, from its root (two points) out to a ragged tip
  const shard = (p, q, tip, bend, tone) => {
    const m = middle(p, q).lerp(tip, .5).add(bend), a = p.clone().lerp(tip, .5).add(bend), c = q.clone().lerp(tip, .55).add(bend), n = bend.clone().normalize(), thin = n.clone().multiplyScalar(-.0018);
    for (const [o, t, w] of [[V(0, 0, 0), tone, n], [thin, INSIDE2, n.clone().negate()]]) { const g = (x) => x.clone().add(o); b.quad(g(p), g(q), g(c), g(a), t, w); b.tri(g(a), g(c), g(tip), t === tone ? lerp(tone, WORN, .3) : t, w); }
    return m;
  };
  for (let i = 0; i < 8; i++) {   // along the rip: frayed bits hanging off the vamp, some lying out over the welt
    const s = RIP[0] + .1 + i * .35, k0 = side > 0 ? 3.9 : M - 3.9, p = foot(s, k0, .001), q = foot(s + .3, k0, .001), m = middle(p, q), long = .55 + .6 * hash(i, 3, 1);
    shard(p, q, V(m.x + .012 * (hash(i, 1, 1) - .5), Math.max(YB + .004, m.y - .03 * long), m.z + side * (.012 + .016 * long)), V(0, .003, side * .008), leather(m));
  }
  { const p = foot(5.0, side > 0 ? 3.4 : M - 3.4, .003), q = foot(6.7, side > 0 ? 3.6 : M - 3.6, .003);   // and the big flap, turned out over the edge of the sole
    const o = side * .124, A = V(p.x + .01, .05, side * .112), C = V(q.x - .012, .052, side * .108), D = V(p.x + .002, .034, o), E = V(p.x - .012, .028, side * .139), G = V(q.x - .02, .038, side * .117), lo = V(0, -.003, 0);
    for (const [d, up] of [[V(0, 0, 0), 1], [lo, -1]]) { const g = (x) => x.clone().add(d), t = up > 0 ? leather(p) : CANVAS3; b.quad(g(p), g(q), g(C), g(A), up > 0 ? HIDE2 : t, V(0, up, side * up)); b.quad(g(A), g(C), g(G), g(D), up > 0 ? lerp(HIDE, WORN, .35) : t, V(0, up, 0)); b.tri(g(D), g(G), g(E), up > 0 ? HIDE : t, V(0, up, 0)); } }

  // ---- the quarters: one shell from a front edge round the heel to the other; g -1 to 1, 0 at the heel, and up it by rows of QUARTER ----
  const C = 13, TOPS = QUARTER.length - 1;
  const quarter = (s, g, out = 0) => {
    const [hx, hy, sx, sy, sz, ex, ey, ez] = spline(QUARTER, s), a = Math.abs(g), z = Math.sign(g) || 1, slump = z === side ? sm(5, 9, s) : 0;
    const P = [[ex, ey, -ez * .4], [hx, hy, 0], [hx + .034, hy - .001, sz * .74], [sx, sy, sz], [ex, ey, ez], [ex + .05, ey, ez * .9]];
    const t = a * 3, i = Math.min(2, Math.floor(t)), f = t - i, at = (j) => j === 0 ? [P[2][0], P[2][1], -P[2][2]] : P[j], [A, B, D, E] = [at(i), at(i + 1), at(i + 2), at(i + 3)];
    const p = [0, 1, 2].map((k) => B[k] + .5 * f * (D[k] - A[k] + f * (2 * A[k] - 5 * B[k] + 4 * D[k] - E[k] + f * (3 * (B[k] - D[k]) + E[k] - A[k])))), n = V(p[0] + .03, 0, p[2]).normalize();
    let d = out + .0095 * bump(s, 5.1, 1.7) * crease(s + .5 * Math.sin(g * 4 + v), .75) * (1 - .6 * sm(.8, 1, a)) + .006 * (noise(V(s * .4, g * 1.6 + 5, 2), .5) - .5);   // folded at the ankle, and lumpy
    d -= .016 * bump(s, 7, 1.3) * bump(g, -side * .55, .22);                             // stoved in
    const o = V(p[0], p[1], z * p[2]).addScaledVector(n.setZ(n.z * z), d);
    o.y += .009 * Math.sin(g * 7 + v * 2) * sm(6.5, 9, s) - .03 * slump * sm(.2, .7, a); // the top edge has gone wavy, and one side flops out and down
    o.z += side * .012 * sm(4, 9, s) + z * .02 * slump * sm(.2, .7, a) + inward(o.x); o.x -= .01 * slump * sm(.6, 1, a);
    if (s < .01) o.y = YB;
    return o;
  };
  const Q = [0, .5, 1, 1.6, 2.2, 2.7, 3.1, 3.6, 4.1, 4.55, 5, 5.45, 5.9, 6.35, 6.9, 7.5, 8.1, 8.65, 9], G = Array.from({ length: 2 * C + 1 }, (_, k) => (k - C) / C), THICK = -.006;
  for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < 2 * C; k++) {
    const [s, w, g, h] = [Q[i], Q[i + 1], G[k], G[k + 1]], out = [quarter(s, g), quarter(w, g), quarter(w, h), quarter(s, h)], m = middle(...out), n = V(m.x + .03, 0, m.z - inward(m.x)), a = Math.abs(g + h) / 2;
    const heel = a < .3 && s < 4.6, bound = i === Q.length - 2;
    face(...out, bound ? HIDE2 : heel ? lerp(leather(m), HIDE2, .5) : leather(m), n);
    if (s < 1.5) continue;
    const inn = [quarter(s, g, THICK), quarter(w, g, THICK), quarter(w, h, THICK), quarter(s, h, THICK)];   // the canvas lining, darker further down
    const c = bound || a > .88 ? HIDE2 : a < .075 ? HIDE : lerp(hash(i, k, 5) > .6 ? CANVAS2 : CANVAS, INSIDE2, clamp((5.2 - s) * .3 + (noise(m, .05) - .5) * .8, 0, .92));
    face(...inn, c, n.clone().negate());
  }
  for (let k = 0; k < 2 * C; k++) face(quarter(TOPS, G[k]), quarter(TOPS, G[k + 1]), quarter(TOPS, G[k + 1], THICK), quarter(TOPS, G[k], THICK), k % 3 ? WORN : HIDE3, V(0, 1, 0));
  for (const e of [1, -1]) for (let i = 0; i < Q.length - 1; i++) face(quarter(Q[i], e), quarter(Q[i + 1], e), quarter(Q[i + 1], e, THICK), quarter(Q[i], e, THICK), i % 3 ? HIDE3 : WORN, V(1, .3, -e * .4));   // the raw front edges
  // the pull loop, stitched inside the back
  { const w = .016, P = [[8.8, -.0085], [8.1, -.014], [7.3, -.013], [6.6, -.0085]].map(([s, d]) => quarter(s, 0, d)); for (let i = 0; i < 3; i++) for (const [o, n] of [[0, 1], [-.002, -1]]) face(...[[P[i], -w], [P[i + 1], -w], [P[i + 1], w], [P[i], w]].map(([p, z]) => V(p.x + o, p.y, p.z + z)), i === 1 ? HIDE3 : HIDE, V(n, .2, 0)); }

  // ---- the tongue, sagging back inside ----
  { const T = [[.128, .118, .03], [.1, .142, .027], [.07, .165, .029], [.04, .196, .033], [.016, .232, .036], [.004, .268, .037], [.012, .298, .03]], K = [-1, -.4, .3, 1];
    const at = (i, k, d) => { const [x, y, w] = T[i]; return V(x + .007 * K[k] ** 2 + .004 * (hash(i, k, 7) - .5) + d, y + d * .5, K[k] * w + side * .0022 * i + inward(x)); };
    for (let i = 0; i < T.length - 1; i++) { for (let k = 0; k < 3; k++) { face(at(i, k, 0), at(i + 1, k, 0), at(i + 1, k + 1, 0), at(i, k + 1, 0), hash(i, k, 9) > .5 ? TONGUE : TONGUE2, V(1, .6, 0)); face(at(i, k, -.005), at(i + 1, k, -.005), at(i + 1, k + 1, -.005), at(i, k + 1, -.005), CANVAS3, V(-1, -.6, 0)); } for (const [k, z] of [[0, -1], [3, 1]]) face(at(i, k, 0), at(i + 1, k, 0), at(i + 1, k, -.005), at(i, k, -.005), TONGUE2, V(0, 0, z)); }
    for (let k = 0; k < 3; k++) face(at(6, k, 0), at(6, k + 1, 0), at(6, k + 1, -.005), at(6, k, -.005), HIDE3, V(0, 1, 0)); }

  // ---- eyelets down both edges, and a bit of string through the middle ones, tied in a bow ----
  const holes = [3.35, 4.05, 4.8, 5.6, 6.45, 7.35, 8.3], eye = (i, e, out = .002) => quarter(holes[i], e * .925, out);
  for (let i = 0; i < holes.length; i++) for (const e of [1, -1]) {
    const o = eye(i, e, .0006), n = eye(i, e, .02).sub(o).normalize(), t = quarter(holes[i] + .2, e * .925).sub(quarter(holes[i] - .2, e * .925)); t.addScaledVector(n, -t.dot(n)).normalize();
    const w = n.clone().cross(t), at = (k, r, h) => o.clone().addScaledVector(n, h).addScaledVector(t, Math.cos(k / 7 * TAU) * r).addScaledVector(w, Math.sin(k / 7 * TAU) * r);
    for (let k = 0; k < 7; k++) { b.quad(at(k, .0068, -.001), at(k + 1, .0068, -.001), at(k + 1, .0047, .0024), at(k, .0047, .0024), k % 3 ? RING : RING2, at(k + .5, .02, .01).sub(o)); b.tri(o.clone().addScaledVector(n, .0016), at(k, .0047, .0024), at(k + 1, .0047, .0024), HOLE, n); }
  }
  const string = (pts, n, r = .0027) => tube(b, new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n), { sides: 4, radius: () => r, tone: (t) => Math.floor(t * n) % 2 ? LACE : LACE2 });
  const mid = (i, j, up) => middle(eye(i, 1), eye(j, -1)).add(V(up, up * .5, 0));
  string([eye(2, 1), mid(2, 3, .004), eye(3, -1)], 5); string([eye(2, -1), mid(3, 2, .01), eye(3, 1)], 5);
  string([eye(3, 1), mid(3, 4, .005), eye(4, -1)], 5); string([eye(3, -1), mid(4, 3, .011), eye(4, 1)], 5);
  const knot = mid(4, 4, .012); string([eye(4, 1), knot], 3); string([eye(4, -1), knot], 3);
  for (let i = 0; i < 2; i++) string([V(-.004, -.005, -.006), V(.005, .003, 0), V(-.003, .006, .006)].map((p) => knot.clone().add(i ? V(p.x + .003, -p.y, p.z) : p)), 3, .0036);
  const from = (list) => list.map(([x, y, z]) => V(knot.x + x, knot.y + y, knot.z + side * z));
  string(from([[0, 0, 0], [.02, .012, .03], [.034, -.012, .062], [.032, -.05, .066], [.024, -.04, .036], [.006, -.004, .002]]), 14);        // its loops,
  string(from([[0, 0, 0], [.022, .008, -.028], [.036, -.02, -.05], [.036, -.055, -.046], [.026, -.036, -.022], [.006, -.004, -.002]]), 14);
  string([...from([[.002, -.002, .002], [.03, -.03, .022]]), foot(7.7, side > 0 ? 6 : M - 6, .012), foot(6.8, side > 0 ? 5 : M - 5, .006), foot(6, side > 0 ? 6 : M - 6, .006)], 14);   // and its two ends
  string([...from([[.002, -.002, -.002], [.024, -.03, -.014], [.034, -.068, -.024]]), foot(7.4, side > 0 ? 10.5 : 5.5, .006), foot(6.4, side > 0 ? 11.5 : 4.5, .006)], 14);
  return b.geometry();
}
