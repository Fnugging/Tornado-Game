// The old wood fence and its gate: split posts with two rough rails let into slots in them, all of it grey, dry and
// cracked. Drawn with the World Builder's paint tools; mapModel() in main.js sets the pieces out.
import * as THREE from 'three';
import { Builder } from './models.js';

const V = THREE.Vector3, FRONT = new V(0, 0, 1);
const noise = (a, b = 0, c = 0) => Math.abs(Math.sin(a * 12.99 + b * 78.23 + c * 37.72) * 43758.55) % 1;
// Weathered wood: silver where the sun gets at it, brown where a face is fresher, near black down in the cracks.
const SILVER = [1.1, 1.08, 1.04], BROWN = [.98, .88, .76], CRACK = [.2, .16, .13];
const wood = (k, warm) => SILVER.map((s, i) => k * (s + (BROWN[i] - s) * warm));

const SUNK = .1, TOPS = [1.36, 1.43, 1.31], WIDE = .2, DEEP = .175;   // a post: how far it goes into the ground, its heights and its size (m)
const RAILS = [.47, 1.03], RAIL = .165, THICK = .08;                  // the rails: how high, and how tall and thick each one is
const LEAN = .035;                                                     // how far out of true a post can stand
const GATE_TOP = 1.55, GATE_WIDE = .23;                                // a gatepost
const BOARDS = [.2, .4, .61, .84, 1.09], BOARD = .125;                 // the gate's boards, bottom to top

// A flat face of weathered wood, p(u, v) with u across the grain and v along it, both 0..1. Cracks open and close along it.
function grain(b, p, out, seed, { strips = 5, steps = 5, cracks = 2, dark = 0, warm = .45 } = {}) {
  const lines = [];
  for (let i = 0; i <= strips; i++) lines.push((v) => (i % strips ? (i + .34 * Math.sin(v * 5 + seed + i * 2.1)) / strips : i / strips));
  for (let i = 0; i < strips; i++) for (let j = 0; j < steps; j++) {
    const v0 = j / steps, v1 = (j + 1) / steps, split = i < strips - 1 && noise(seed, i, 7) < cracks / (strips - 1);
    const from = noise(seed, i, 3) * .5, to = from + .35 + noise(seed, i, 5) * .4;   // this strip's crack runs from here to there
    const open = (v) => (split && v > from && v < to ? .16 / strips * (1 + noise(seed, i, v * 9)) : 0);
    const k = .8 + .3 * noise(seed, i) + .1 * noise(seed, i, j), foot = dark && v0 < dark ? .55 : 1, tone = wood(k * foot, warm * 2 * noise(seed, i, 2));
    const l0 = lines[i](v0), l1 = lines[i](v1), r0 = lines[i + 1](v0), r1 = lines[i + 1](v1), c0 = open(v0), c1 = open(v1);
    b.quad(p(l0, v0), p(r0 - c0, v0), p(r1 - c1, v1), p(l1, v1), tone, out);
    if (c0 || c1) b.quad(p(r0 - c0, v0), p(r0, v0), p(r1, v1), p(r1 - c1, v1), CRACK, out);
  }
}
// A split post in a unit box. slots: how high up its sides the rails go in (m); a gatepost has none.
function post(style, top, wide, deep, slots) {
  const b = new Builder(), tall = top + SUNK, cx = .5 - .017 / wide, cz = .5 - .017 / deep, at = (x, y, z) => new V(x, y, z);
  const tip = (x, z) => .5 - (.012 + .02 * noise(style, 4) * (x + .5) + .018 * (z + .5) * noise(style, 6)) / tall;   // the top is sawn a little off level
  const up = (x, z, v) => -.5 + v * (tip(x, z) + .5), dark = (SUNK + .11) / tall;
  for (const s of [1, -1]) {   // front and back
    grain(b, (u, v) => { const x = -cx + 2 * cx * u; return at(x, up(x, s * .5, v), s * .5); }, at(0, 0, s), style * 9 + s, { strips: 6, steps: 7, cracks: 3, dark });
    // the sides, with the slots cut into them
    const rows = [0, ...slots.flatMap((y) => [(y - .1 + SUNK) / tall, (y + .1 + SUNK) / tall]), 1], w = .042 / deep, p = (z, v, inn = 0) => at(s * (.5 - inn), up(s * .5, z, v), z);
    for (let i = 0; i < rows.length - 1; i++) {
      const lo = rows[i], hi = rows[i + 1], part = (z0, z1, n) => grain(b, (u, v) => p(z0 + (z1 - z0) * u, lo + (hi - lo) * v), at(s, 0, 0), style * 9 + s * 3 + n, { strips: n < 2 ? 2 : 4, steps: i % 2 ? 1 : 3, cracks: n < 2 ? 0 : 1, dark: i ? 0 : dark / hi });
      if (!(i % 2)) { part(-cz, cz, 2); continue; }
      part(-cz, -w, 0); part(w, cz, 1);
      const inn = .03 / wide, m = at(s * .4, (up(0, 0, lo) + up(0, 0, hi)) / 2, 0);
      const wall = (a, c) => { const q = [p(...a), p(...c), p(...c, inn), p(...a, inn)], mid = q[0].clone().add(q[2]).multiplyScalar(.5); b.quad(...q, [.34, .28, .22], m.clone().sub(mid)); };
      wall([-w, lo], [w, lo]); wall([-w, hi], [w, hi]); wall([-w, lo], [-w, hi]); wall([w, lo], [w, hi]);
      b.quad(p(-w, lo, inn), p(w, lo, inn), p(w, hi, inn), p(-w, hi, inn), CRACK, at(s, 0, 0));
    }
    for (const t of [1, -1]) {   // the worn corners
      const q = (x, z, v) => at(x, up(x, z, v), z), out = at(s, 0, t);
      for (const [v0, v1] of [[0, dark], [dark, .55], [.55, 1]])
        b.quad(q(s * cx, t * .5, v0), q(s * .5, t * cz, v0), q(s * .5, t * cz, v1), q(s * cx, t * .5, v1), wood(v0 ? 1.12 : .55, .2), out);
    }
  }
  const rim = [[cx, .5], [.5, cz], [.5, -cz], [cx, -.5], [-cx, -.5], [-.5, -cz], [-.5, cz], [-cx, .5]];
  rim.forEach(([x, z], i) => {   // end grain, checked from the heart outwards
    const [u, w] = rim[(i + 1) % 8], mid = at(.06, tip(.06, 0), 0), a = at(x, tip(x, z), z), c = at(u, tip(u, w), w), d = a.clone().lerp(c, .12);
    b.tri(mid, a, d, i % 2 ? wood(1, .3) : CRACK, at(0, 1, 0)); b.tri(mid, d, c, wood(1.02 + .16 * noise(style, i), .3), at(0, 1, 0));
    b.tri(at(0, -.5, 0), at(x, -.5, z), at(u, -.5, w), wood(.4, .5), at(0, -1, 0));
  });
  if (style < 2) for (const s of style ? [-1] : [1, -1]) {   // a knot, standing a little proud, with a hollow heart
    const y = ((s > 0 ? .7 : .82) + SUNK) / tall - .5, ring = (r, i, z) => { const a = i * Math.PI / 5; return at(.05 + r * Math.cos(a) / wide, y + r * 1.35 * Math.sin(a) / tall, s * (.5 + z / deep)); };
    for (let i = 0; i < 10; i++) {
      b.quad(ring(.046, i, 0), ring(.046, i + 1, 0), ring(.03, i + 1, .009), ring(.03, i, .009), wood(.62 + .16 * noise(i, style), .9), at(0, 0, s));
      b.quad(ring(.03, i, .009), ring(.03, i + 1, .009), ring(.014, i + 1, .005), ring(.014, i, .005), wood(.42, .9), at(0, 0, s));
      b.tri(ring(.014, i, .005), ring(.014, i + 1, .005), ring(0, 0, .004), CRACK, at(0, 0, s));
    }
  }
  return b.geometry();
}
// A split rail in a unit box: rough and a little bowed, cut down to a tongue at each end to go in the slots.
function rail(style) {
  const b = new Builder(), N = 12, S = 11, rings = [];
  const shape = [[-.5, .2], [-.36, .5], [-.08, .43], [.16, .5], [.42, .42], [.5, .08], [.4, -.42], [.1, -.5], [-.2, -.42], [-.45, -.3]];   // [up, out], round the split
  const cut = 1 + style % 3, from = 2 + style, to = 8 + style % 3;   // where the long crack down its face runs: a pair of edges that part and close again
  shape.splice(cut + 1, 0, shape[cut]);
  for (let i = 0; i <= N; i++) {
    const x = [0, .035, .085][i] ?? (i > N - 3 ? 1 - [0, .035, .085][N - i] : .085 + .83 * (i - 2) / (N - 4)), end = i < 2 || i > N - 2, neck = end ? .56 : i === 2 || i === N - 2 ? .86 : 1;
    const bow = end ? 0 : .07 * Math.sin(Math.PI * x * (1 + style % 2) + style) - .05 * Math.sin(Math.PI * x);
    rings.push(shape.map(([u, w], k) => {
      const rough = end ? 1 : .88 + .12 * noise(style, k === cut + 1 ? cut : k, i);
      let up = u * neck * .86 * rough + bow;
      if (k === cut + 1 && i > from && i < to) up += .05 + .05 * noise(style, i);
      return new V(x - .5, THREE.MathUtils.clamp(up, -.5, .5), w * (end ? .66 : 1) * rough);
    }));
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) {
    const [a, c, d, e] = [rings[i][k], rings[i][(k + 1) % S], rings[i + 1][(k + 1) % S], rings[i + 1][k]], mid = a.clone().add(d).multiplyScalar(.5);
    const [u, w] = shape[k], [u1, w1] = shape[(k + 1) % S], crack = k === cut;
    if (crack && (i < from || i >= to)) continue;
    const sun = u + u1 > .5 ? 1.12 : u + u1 < -.6 ? .72 : 1;
    b.quad(a, c, d, e, crack ? CRACK.map((v) => v * 1.5) : wood(sun * (.8 + .28 * noise(style, k) + .1 * noise(style, k, i)), .8 * noise(style, k, 2)), new V(0, crack ? 0 : u + u1, w + w1));
  }
  for (const [i, s] of [[0, -1], [N, 1]]) for (let k = 1; k < S - 1; k++) b.tri(rings[i][0], rings[i][k], rings[i][k + 1], wood(.75, .6), new V(s, 0, 0));
  return b.geometry();
}
// A sawn board in a unit box, its edges worn uneven.
function board(style) {
  const b = new Builder(), edge = (s, v) => s * (.5 - .055 * noise(style, Math.round(v * 6), s));
  for (const s of [1, -1]) {
    const line = (v) => { const f = v * 6, i = Math.min(5, Math.floor(f)); return (t) => edge(t, i / 6) + (edge(t, (i + 1) / 6) - edge(t, i / 6)) * (f - i); };
    grain(b, (u, v) => { const e = line(v); return new V(v - .5, e(-1) + (e(1) - e(-1)) * u, s * .5); }, new V(0, 0, s), style * 5 + s, { strips: 4, steps: 6, cracks: 1.6 });
    for (let i = 0; i < 6; i++) b.quad(new V(i / 6 - .5, edge(s, i / 6), .5), new V((i + 1) / 6 - .5, edge(s, (i + 1) / 6), .5), new V((i + 1) / 6 - .5, edge(s, (i + 1) / 6), -.5), new V(i / 6 - .5, edge(s, i / 6), -.5), wood(s > 0 ? 1.15 : .65, .3), new V(0, s, 0));
    const x = s * .5, v = s > 0 ? 1 : 0;
    b.quad(new V(x, edge(1, v), .5), new V(x, edge(-1, v), .5), new V(x, edge(-1, v), -.5), new V(x, edge(1, v), -.5), wood(.8, .7), new V(s, 0, 0));
  }
  return b.geometry();
}
export const WOOD_SHAPES = [
  ...TOPS.map((top, i) => ({ geo: 'splitpost' + i, fill: .95, make: () => post(i, top, WIDE, DEEP, RAILS) })),
  { geo: 'gatepost', fill: .95, make: () => post(1, GATE_TOP, GATE_WIDE, GATE_WIDE, []) },
  ...[0, 1, 2, 3].map((i) => ({ geo: 'splitrail' + i, fill: .57, make: () => rail(i) })),
  ...[0, 1, 2].map((i) => ({ geo: 'oldboard' + i, fill: .95, make: () => board(i) })),
];

const GREYS = [0x958a7c, 0x877c6e, 0xa09485, 0x8d7f6d];
const pickOf = (list, n) => list[Math.floor(noise(n, 11) * list.length)];
// from A to B, its flat face to the front
function along(A, B) {
  const x = B.clone().sub(A), len = x.length(); x.normalize();
  const z = FRONT.clone().addScaledVector(x, -x.z).normalize(), y = new V().crossVectors(z, x);
  return { pos: A.clone().add(B).multiplyScalar(.5).toArray(), quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), len };
}
// how far out of true post i stands
export const woodLean = (i, seed) => [(noise(i, seed, 1) - .5) * 2 * LEAN, (noise(i, seed, 2) - .5) * 2 * LEAN];
// where another fence already has a post: a slim pole hidden in it, there only to hold this one's rails
const corePost = (name) => ({ name, kind: 'fpost', hex: GREYS[0], pos: [0, .5, 0], size: [.07, 1, .07], ground: true, gain: 0 });

// Post i and the two rails on to the next. next(y) is where the next post's middle is at height y; none after the last.
export function woodPost(i, seed, next, core) {
  const n = i * 3 + seed, style = Math.floor(noise(n, 5) * 3), top = TOPS[style], name = 'p' + i;
  const out = [core ? corePost(name)
    : { name, kind: 'fpost', hex: pickOf(GREYS, n), pos: [0, (top - SUNK) / 2, 0], size: [WIDE, top + SUNK, DEEP], geo: 'splitpost' + style, ground: true, unit: true, gain: .8 }];
  if (next) RAILS.forEach((y, k) => {
    const A = new V(0, y, 0), B = next(y), d = B.clone().sub(A).normalize().multiplyScalar(.05), R = along(A.add(d), B.sub(d)), m = n * 2 + k;
    out.push({ kind: 'fcap', hex: pickOf(GREYS, m + .5), pos: R.pos, quat: R.quat, size: [R.len, RAIL, THICK], geo: 'splitrail' + Math.floor(noise(m, 8) * 4), sup: [name, 'p' + (i + 1)], need: 2, gain: .1 });
  });
  return out;
}
// The gate between posts p0 and p1: five boards on three uprights, a brace each side running down from the top of the middle
// one, hung on iron straps and held by a wooden bolt. next(y) as above. The posts are placed apart from the rest (each with its own ground).
export const gatePost = (i, seed, core) => core ? corePost('p' + i)
  : { name: 'p' + i, kind: 'fpost', hex: GREYS[(i + seed) % 2], pos: [0, (GATE_TOP - SUNK) / 2, 0], size: [GATE_WIDE, GATE_TOP + SUNK, GATE_WIDE], geo: 'gatepost', ground: true, unit: true, gain: .8 };
export function gateLeaf(seed, next) {
  const L = next(0).x, a = GATE_WIDE / 2 + .045, z = L - a, mid = L / 2, out = [];
  const at = (x, y, d) => next(y).multiplyScalar(x / L).add(new V(0, y * (1 - x / L), d));
  const add = (A, B, tall, thick, n, o) => { const R = along(A, B); out.push({ kind: 'fcap', hex: pickOf(GREYS, seed + n), geo: 'oldboard' + (seed + n) % 3, pos: R.pos, quat: R.quat, size: [R.len, tall, thick], gain: .05, ...o }); };
  const upright = (x, top, n, o) => add(at(x, .09, .032), at(x, top, .032), .115, .05, n, o);
  upright(a + .0575, 1.18, 1, { name: 'hang', sup: ['p0'] });
  upright(z - .0575, 1.18, 2, { name: 'shut', sup: ['p1'] });
  upright(mid, 1.27, 3, { name: 'mid', sup: ['hang', 'shut'] });
  BOARDS.forEach((y, k) => add(at(a + .006, y, 0), at(z - .006, y, 0), BOARD, .034, 4 + k, { sup: ['hang', 'mid', 'shut'], need: 2 }));
  for (const [x, n, by] of [[a + .08, 9, 'hang'], [z - .08, 10, 'shut']]) add(at(mid, 1.17, .029), at(x, .17, .029), .1, .034, n, { sup: ['mid', by], need: 2 });
  const iron = { kind: 'wire', hex: 0x4c3a30, geo: 'box', gain: 0 };
  for (const y of [BOARDS[0], BOARDS[4]]) add(at(.08, y, .064), at(a + .42, y, .064), .045, .012, 11, { ...iron, sup: ['p0', 'hang'], need: 2 });
  add(at(z - .3, .725, .066), at(L - .07, .725, .066), .055, .028, 12, { sup: ['p1', 'shut'], need: 2 });
  return out;
}
