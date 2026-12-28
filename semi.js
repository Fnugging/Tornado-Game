// ---------- The 18-wheeler's shaped parts: cab and bonnet, front fenders, wheels, exhaust stacks ----------
// Nose along +x, sizes in metres before the truck's own scale (`semi` in main.js puts it together). Colours are baked in.
import * as THREE from 'three';
import { Builder, tube } from './models.js';

const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// One closed skin over rings of points running from the nose back; tone(i, k) colours the face after ring i, side k
function skin(rings, tone) {
  const b = new Builder(), n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    const l = (k + 1) % n;
    b.quad(rings[i][k], rings[i + 1][k], rings[i + 1][l], rings[i][l], tone(i, k));
  }
  for (const [r, end] of [[rings[0], 1], [rings.at(-1), -1]]) {
    const c = r.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / n);
    for (let k = 0; k < n; k++) b.tri(c, r[k], r[(k + 1) % n], tone(end > 0 ? -1 : rings.length - 1, k), V(end, 0, 0));
  }
  return b.geometry();
}

// Each body is a list of cross-sections from the nose back: x, its top, half its width, the radius of its top corners, how far its
// sides trail behind its middle (which rounds a nose or a windscreen).
// The long-nosed truck, in four bodies: a square bonnet, a small upright cab, the tall sleeper, and the fairing sweeping up over it
export const longNose = {
  hood: (paint) => shell([[9.0, 2.08, .74, .1, .02], [8.95, 2.16, .8, .13, .02], [7.8, 2.24, .87, .14, 0], [6.6, 2.32, .95, .15, 0]], paint, .95),
  cab: (paint) => shell([[6.68, 2.12, 1.08, .1, .1], [6.62, 2.3, 1.14, .12, .1], [6.42, 2.86, 1.14, .12, .1], [6.38, 2.97, 1.14, .12, .1], [6.35, 3.05, 1.14, .13, .1], [6.22, 3.13, 1.13, .16, .06], [5.2, 3.19, 1.13, .17, 0]], paint, 1.09, [1, 3]),
  sleeper: (paint) => shell([[5.04, 3.3, 1.19, .08, 0], [4.97, 3.38, 1.24, .12, 0], [3.52, 3.38, 1.24, .12, 0], [3.46, 3.3, 1.2, .1, 0]], paint, .98),
  fairing: (paint) => shell([[6.02, 3.2, .62, .05, .1], [5.72, 3.43, .82, .16, .1], [5.35, 3.68, .98, .24, .08], [4.95, 3.89, 1.12, .3, .05], [4.5, 4.06, 1.19, .34, 0], [4.0, 4.16, 1.21, .34, 0], [3.5, 4.17, 1.2, .34, 0]], paint, 3.12),
};
// The wedge-nosed truck: a bonnet sloping down to the bumper, a cab with a tall screen, and a sleeper whose raked front stands up behind it
export const wedge = {
  hood: (paint) => shell([[9.0, 1.64, .55, .1, .04], [8.93, 1.73, .61, .14, .04], [8.3, 1.9, .74, .2, .03], [7.4, 2.12, .9, .22, .02], [6.66, 2.29, 1.02, .2, 0]], paint, .95),
  cab: (paint) => shell([[6.74, 2.1, 1.1, .1, .12], [6.68, 2.25, 1.15, .12, .14], [6.4, 2.92, 1.15, .12, .14], [6.36, 3.02, 1.15, .12, .14], [6.32, 3.1, 1.15, .13, .13], [6.2, 3.17, 1.14, .15, .08], [5.25, 3.2, 1.14, .16, 0]], paint, 1.05, [1, 3]),
  sleeper: (paint) => shell([[5.32, 3.12, 1.17, .08, 0], [5.25, 3.2, 1.21, .1, 0], [3.54, 3.2, 1.21, .1, 0], [3.48, 3.12, 1.18, .08, 0]], paint, .98),
  fairing: (paint) => shell([[6.0, 3.2, 1.04, .05, .08], [5.88, 3.34, 1.1, .1, .08], [5.52, 3.94, 1.13, .16, .08], [5.38, 4.1, 1.15, .22, .06], [5.1, 4.19, 1.17, .28, .02], [3.5, 4.22, 1.17, .3, 0]], paint, 3.1),
};
// One smooth body from its cross-sections, its floor at y0; screen: the rings its windscreen runs between
function shell(sections, paint, y0, screen = [99, 99]) {
  const ARC = 3, rings = sections.map(([x, top, w, r, bow]) => {
    const half = [[y0, -w]];
    for (let j = 0; j <= ARC; j++) { const a = j / ARC * Math.PI / 2; half.push([top - r + r * Math.sin(a), -w + r - r * Math.cos(a)]); }
    half.push([top, -(w - r) / 2]);
    const all = [...half, [top, 0], ...half.slice().reverse().map(([y, z]) => [y, -z])];
    return all.map(([y, z]) => V(x - bow * (z / w) ** 2, y + (y > y0 ? .045 * (1 - (z / w) ** 2) : 0), z));
  });
  const n = rings[0].length, body = rgb(paint), low = rgb(paint, .8), lit = rgb(paint, 1.12), glass = rgb(0x22343d), sky = rgb(0x4a626c);
  return skin(rings, (i, k) => {
    if (i >= screen[0] && i < screen[1] && k > ARC && k < n - ARC - 2) return i === screen[0] ? glass : sky;
    return k === n - 1 ? low : k > ARC && k < n - ARC - 2 ? lit : body;
  });
}

// A front fender: rolls over the wheel in one sweep, open underneath for it. s: which side
export const STEER = 7.885, AXLE = .562;
export function fenderGeometry(paint, s, long = false) {
  const zi = .6, zo = 1.235, R = .7;
  const tops = long
    ? [[8.96, .98], [8.92, 1.16], [8.76, 1.36], [8.56, 1.5], [8.44, 1.56], [8.22, 1.63], [7.885, 1.67], [7.55, 1.64], [7.33, 1.57], [7.21, 1.51], [6.98, 1.3], [6.84, 1.02]]
    : [[9.0, 1.2], [8.95, 1.33], [8.76, 1.42], [8.56, 1.48], [8.44, 1.51], [8.22, 1.56], [7.885, 1.63], [7.55, 1.68], [7.33, 1.71], [7.21, 1.72], [6.9, 1.73], [6.7, 1.7]];
  const rings = tops.map(([x, top], i) => {
    const dx = x - STEER, y0 = Math.abs(dx) < .65 ? AXLE + Math.sqrt(R * R - dx * dx) : .74, r = Math.min(.2, (top - y0) * .6);
    const pts = [[y0, zi], [y0, zo]];
    for (let j = 0; j <= 3; j++) { const a = j / 3 * Math.PI / 2; pts.push([top - r + r * Math.sin(a), zo - r + r * Math.cos(a)]); }
    pts.push([top + .02, zi]);
    const sweep = x > 8.5 ? .16 : 0;
    const out = pts.map(([y, z]) => V(x - sweep * ((z - zi) / (zo - zi)) ** 2, y, z * s));
    return s > 0 ? out.reverse() : out;
  });
  const body = rgb(paint), lit = rgb(paint, 1.12), dark = rgb(0x1d1d1c), n = rings[0].length;
  return skin(rings, (i, k) => {
    const j = s > 0 ? (n - 2 - k + n) % n : k;   // (0 underneath, 1 the outer side, 2-4 the shoulder, 5 the top, 6 the inner side)
    return j === 0 || j === 6 ? dark : j > 3 ? lit : body;
  });
}

// A wheel about the z axis, its outer face toward +z: tyre and rim in one turned shape. dual: two tyres side by side
// with a deep-dished rim; else the single steering tyre, its rim standing proud.
export function wheelGeometry(dual) {
  const rubber = rgb(0x2a2927), worn = rgb(0x39352f), groove = rgb(0x171615), wall = rgb(0x33312d), alloy = rgb(0xb9b7ac), lip = rgb(0xdedcd0), shade = rgb(0x7d7c75), hole = rgb(0x20211f), hub = rgb(0xa3a198), nut = rgb(0xe6e4d8);
  const tread = (k) => (k % 2 ? rubber : worn), o = dual ? .334 : .175, N = dual ? 14 : 16;
  // [radius, z, the colour of the band from here to the next]
  const prof = dual
    ? [[.545, -o, wall], [.562, -.29, tread], [.562, -.035, groove], [.47, 0, groove], [.562, .035, tread], [.562, .285, wall], [.515, o, wall], [.365, .315, lip], [.335, .345, shade], [.3, .1, (k) => (k % 2 ? hole : alloy)], [.205, .085, (k) => (k % 2 ? nut : shade)], [.14, .1, hub], [.115, .37, lip]]
    : [[.545, -o, wall], [.562, -.13, tread], [.562, .13, wall], [.515, o, wall], [.365, .16, lip], [.335, .19, alloy], [.29, .13, (k) => (k % 2 ? hole : alloy)], [.215, .19, (k) => (k % 2 ? nut : shade)], [.14, .2, lip], [.12, .285, lip]];
  const b = new Builder(), at = (r, z, k) => { const a = k % N / N * 2 * Math.PI; return V(r * Math.cos(a), r * Math.sin(a), z); };
  for (let k = 0; k < N; k++) {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r1, z1, c] = prof[i], [r2, z2] = prof[i + 1];
      b.quad(at(r1, z1, k), at(r1, z1, k + 1), at(r2, z2, k + 1), at(r2, z2, k), typeof c === 'function' ? c(k) : c);
    }
    const [r0, z0] = prof[0], [r9, z9, c9] = prof.at(-1);
    b.tri(V(0, 0, z0), at(r0, z0, k + 1), at(r0, z0, k), groove);
    b.tri(V(0, 0, z9 + .02), at(r9, z9, k), at(r9, z9, k + 1), c9);
  }
  return b.geometry();
}

// The long-nosed truck's exhaust stack: one fat pipe, its tip bent back
export function stackGeometry() {
  const b = new Builder(), chrome = rgb(0xc9c7bc), soot = rgb(0x2b2927);
  tube(b, [V(0, 0, 0), V(0, 1.9, 0), V(0, 3.4, 0), V(-.03, 3.6, 0), V(-.12, 3.76, 0), V(-.25, 3.87, 0)], { sides: 10, radius: () => .098, faceTone: (p, t) => (p.x > .06 ? rgb(0xeeece2) : p.x < -.06 && t < .6 ? rgb(0x8b8a82) : chrome), capTone: soot });
  return b.geometry();
}

// The polished tank: round, with domed ends, its lower half darker where it mirrors the ground. Along x, middle at 0.
export function tankGeometry(len, r) {
  const b = new Builder(), sky = rgb(0xd6d8d2), side = rgb(0xb9bcb8), edge = rgb(0x6f6a5e), ground = rgb(0x958a72), under = rgb(0x5f5a50);
  const xs = [-len / 2, -len / 2 + .05, -len / 2 + .16, -len / 2 + .34, 0, len / 2 - .34, len / 2 - .16, len / 2 - .05, len / 2], rs = [.55, .78, .92, 1, 1, 1, .92, .78, .55];
  tube(b, xs.map((x) => V(x, 0, 0)), { sides: 18, radius: (t) => r * rs[Math.round(t * 8)], faceTone: (p) => { const h = p.y / Math.hypot(p.y, p.z); return h > .55 ? sky : h > .1 ? side : h > -.25 ? edge : h > -.75 ? ground : under; }, capTone: side });
  return b.geometry();
}
export function tankBandGeometry(r) {   // a ring round it, its sides lined up with the tank's
  const b = new Builder();
  tube(b, [V(-.035, 0, 0), V(.035, 0, 0)], { sides: 18, radius: () => r, tone: () => rgb(0x85877f), capTone: rgb(0x85877f) });
  return b.geometry();
}
