// The steel fences: the Chainlink Fence, the taller Barbed Wire Fence, and the Retractable Gate that goes in it, which rolls
// along a track behind the fence. Drawn with the World Builder's paint tools; steelDefs() in main.js sets the pieces out.
// Everything runs along local x from one post to the next, upright, with the ground at y = 0 by the first post.
import * as THREE from 'three';
import { Builder, tube } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2;
const noise = (a, b = 0, c = 0) => Math.abs(Math.sin(a * 12.99 + b * 78.23 + c * 37.72) * 43758.55) % 1;
const RUST = [.72, .43, .27], ZINC = [1, 1, 1], DULL = [.74, .75, .76];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), dim = (a, k) => a.map((v) => v * k);
const STEEL = 0xa3a9ab, WIRE = 0xb4babb, DARK = 0x5d6264, CONCRETE = 0x9b978d;

// top: the top rail; net: the wire mesh, from and to; over: how high the whole thing stands (9 feet, with its barbed wire)
export const FENCES = {
  chainlink: { net: [.05, 1.3], top: 1.3, over: 1.36 },
  barbedwire: { net: [.05, 2.18], top: 2.18, over: 2.74 },
};
export const GATE = { clear: .16, top: 2.16, behind: .2, wheel: .085, track: .05, time: 4.5, widest: 9.6 };   // clear: under its frame; behind: how far back of the posts it runs; time: seconds to open
const COIL = { y: 2.5, r: .19 }, BASE = 3.2, STEP = .08, SLOPES = 8;   // the mesh comes ready slanted, in steps, for fences up a slope

// ---- shapes, each in a unit box; `box` remembers its real size and middle (m) ----
const BOX = {};
function unit(geo, b, fit) {
  const g = b.geometry(); g.computeBoundingBox();
  const size = fit?.size || g.boundingBox.getSize(V(0, 0, 0)), mid = fit?.mid || g.boundingBox.getCenter(V(0, 0, 0));
  BOX[geo] = { size: size.toArray(), mid: mid.toArray() };
  return g.translate(-mid.x, -mid.y, -mid.z).scale(1 / size.x, 1 / size.y, 1 / size.z);
}
const PITCH = .128, THIN = .0105, DEEP = .02;
// Woven wire, `tall` high: two sets of slanting wires, one just in front of the other, and the heavier wire along its foot.
function net(tall, wide, slant) {
  const b = new Builder(), W = wide / 2, H = tall / 2, at = (x, y, z) => V(x, y + slant * x, z);
  for (const d of [1, -1]) {
    const n = Math.ceil((W + H) / PITCH);
    for (let i = -n; i <= n; i++) {   // the wire y = d x + c, cut off at the edges of the panel
      const c = (i + .5) * PITCH, x0 = Math.max(-W, d > 0 ? -H - c : c - H), x1 = Math.min(W, d > 0 ? H - c : c + H);
      if (x1 - x0 < .01) continue;
      const w = THIN * .7071 * Math.SQRT2 / 2, y0 = d * x0 + c, y1 = d * x1 + c, z = d * .004, tone = mix(ZINC, RUST, noise(i, d) > .9 ? .5 : .12 * noise(i, d, 3));
      const q = (s) => [at(x0 - w * d, y0 + w, z + s), at(x0 + w * d, y0 - w, z + s), at(x1 + w * d, y1 - w, z + s), at(x1 - w * d, y1 + w, z + s)];
      b.quad(...q(.002), dim(tone, d > 0 ? 1.05 : .9), V(0, 0, 1)); b.quad(...q(-.002), dim(tone, d > 0 ? .9 : 1.05), V(0, 0, -1));
    }
  }
  for (const s of [1, -1]) b.quad(at(-W, -H, s * .009), at(W, -H, s * .009), at(W, -H + .02, s * .009), at(-W, -H + .02, s * .009), mix(DULL, RUST, .45), V(0, 0, s));
  return [b, { size: V(wide, tall + slant * wide, DEEP), mid: V(0, 0, 0) }];
}
// A steel tube lying along x, with the wire ties round it (or standing up, turned by whoever places it).
function pipe(ties) {
  const b = new Builder(), N = 8, ring = (x, r) => Array.from({ length: N }, (_, k) => V(x, r * Math.cos(k / N * TAU), r * Math.sin(k / N * TAU)));
  const cuts = [-.5, -.31, -.12, .07, .26, .5];
  const band = (x0, x1, r, tone) => { const A = ring(x0, r), B = ring(x1, r); for (let k = 0; k < N; k++) { const n = (k + 1) % N; b.quad(A[k], A[n], B[n], B[k], tone(k), A[k].clone().add(A[n]).setX(0)); } };
  for (let i = 0; i < cuts.length - 1; i++) band(cuts[i], cuts[i + 1], .5, (k) => mix(ZINC, RUST, noise(i, k, 2) > .86 ? .55 : .14 * noise(i, k)));
  for (const s of [1, -1]) { const R = ring(s * .5, .5); for (let k = 1; k < N - 1; k++) b.tri(R[0], R[k], R[k + 1], DULL, V(s, 0, 0)); }
  if (ties) for (let i = 0; i < 6; i++) { const x = (i + .5) / 6 - .5; band(x - .0025, x + .0025, .58, () => dim(DULL, .8)); }
  return [b, { size: V(1, 1, 1), mid: V(0, 0, 0) }];
}
// A post in its collar of concrete: line posts are slim, end and gate posts heavier, with bands holding the mesh. The
// barbed wire fence's carry on up as a thin bar for the barbed wire.
function post(tall, barbed, heavy) {
  const b = new Builder(), N = heavy ? 10 : 8, r = (barbed ? .042 : .034) * (heavy ? 1.45 : 1);
  const lathe = (rows, tone) => rows.slice(1).forEach(([y1, r1], i) => {
    const [y0, r0] = rows[i];
    for (let k = 0; k < N; k++) {
      const a = k / N * TAU, c = (k + 1) / N * TAU, p = (y, q, e) => V(q * Math.cos(e), y, q * Math.sin(e)), m = (a + c) / 2, out = V(Math.cos(m) * (y1 - y0 || .001), r0 - r1, Math.sin(m) * (y1 - y0 || .001));
      if (r1 < .001) b.tri(p(y0, r0, a), p(y0, r0, c), V(0, y1, 0), tone(i, k), out);
      else b.quad(p(y0, r0, a), p(y0, r0, c), p(y1, r1, c), p(y1, r1, a), tone(i, k), out);
    }
  });
  lathe([[-.2, r + .07], [.02, r + .065], [.045, r + .03], [.05, r]], (i, k) => dim([1.02, .97, .86], .8 + .16 * noise(k, i, 4)));
  const mid = tall * .45;
  lathe([[.05, r], [.2, r], [mid, r], [tall + .02, r]], (i, k) => mix(ZINC, RUST, i ? (noise(k, i, heavy) > .84 ? .5 : .1 * noise(k, i)) : .35 + .3 * noise(k, 5)));
  lathe([[tall + .02, r + .008], [tall + .045, r + .008], [tall + .07, r * .7], [tall + .08, 0]], (i, k) => dim(DULL, 1.05 - .06 * (k % 3)));   // the cap
  if (heavy) for (const f of [.12, .37, .62, .87]) { const y = tall * f; lathe([[y - .016, r], [y - .016, r + .007], [y + .016, r + .007], [y + .016, r]], () => dim(DULL, .82)); }
  if (barbed) {
    lathe([[tall + .07, .017], [FENCES.barbedwire.over - .02, .017], [FENCES.barbedwire.over, 0]], (i, k) => mix(DULL, RUST, .3 * noise(k, i, 8)));
  }
  return [b];
}
// Barbed wire wound in a coil along the top of the fence, with its barbs. It ends as it starts, so one span runs on into the next.
function coil() {
  const b = new Builder(), turns = 9, n = turns * 11, at = (i) => { const a = i / n * turns * TAU; return V((i / n - .5) * BASE + .05 * Math.sin(a) * (i && i < n ? 1 : 0), COIL.r * Math.cos(a), COIL.r * Math.sin(a)); };
  const path = Array.from({ length: n + 1 }, (_, i) => at(i));
  tube(b, path, { sides: 3, radius: () => .0075, tone: (t) => mix(ZINC, RUST, .1 + .5 * (noise(Math.floor(t * turns), 3) > .7)), caps: [false, false] });
  for (let i = 2; i < n; i += 4) {   // a barb: two points of wire crossed over the strand
    const p = path[i], t = path[i + 1].clone().sub(path[i - 1]).normalize(), out = V(0, p.y, p.z).normalize(), side = t.clone().cross(out).normalize();
    for (const s of [1, -1]) {
      const d = out.clone().multiplyScalar(s).addScaledVector(side, .7).normalize(), w = t.clone().multiplyScalar(.007), n1 = t.clone().cross(d);
      const A = p.clone().addScaledVector(d, .034), B = p.clone().addScaledVector(d, -.034);
      for (const f of [1, -1]) { const lift = n1.clone().multiplyScalar(f * .0008); b.quad(A.clone().add(lift), p.clone().add(w).add(lift), B.clone().add(lift), p.clone().sub(w).add(lift), dim(ZINC, 1.12), n1.clone().multiplyScalar(f)); }
    }
  }
  return [b];
}
// One straight strand of barbed wire, sagging a little, with a crossed barb every 40 cm.
function strand() {
  const b = new Builder(), at = (x) => V(x, -.028 * (1 - 4 * (x / BASE) ** 2), 0);
  tube(b, [-.5, -.25, 0, .25, .5].map((x) => at(x * BASE)), { sides: 3, radius: () => .008, tone: () => ZINC, caps: [false, false] });
  for (let i = 0; i < 8; i++) for (const s of [1, -1]) {
    const p = at((i + .5) * .4 - BASE / 2), d = V(.25 * s, 1, s).normalize(), w = V(.008, 0, 0), n = V(0, -s, 1);
    for (const f of [1, -1]) { const o = V(0, 0, f * .001), A = p.clone().addScaledVector(d, .036).add(o), B = p.clone().addScaledVector(d, -.036).add(o); b.quad(A, p.clone().add(w).add(o), B, p.clone().sub(w).add(o), dim(ZINC, 1.15), n.clone().multiplyScalar(f)); }
  }
  return [b, { size: V(BASE, .1, .1), mid: V(0, 0, 0) }];
}
// a grooved steel wheel, its axle along z
function wheel() {
  const b = new Builder(), N = 12, rows = [[-.5, 0], [-.5, .5], [-.16, .5], [0, .41], [.16, .5], [.5, .5], [.5, 0]];
  for (let i = 1; i < rows.length; i++) for (let k = 0; k < N; k++) {
    const [z0, r0] = rows[i - 1], [z1, r1] = rows[i], p = (z, r, j) => V(r * Math.cos(j / N * TAU), r * Math.sin(j / N * TAU), z), m = (k + .5) / N * TAU;
    const out = i === 1 ? V(0, 0, -1) : i === 6 ? V(0, 0, 1) : V(Math.cos(m), Math.sin(m), 0), tone = i === 1 || i === 6 ? dim(DULL, k % 4 < 2 ? .55 : .9) : DULL;   // (the quartered faces show it turning)
    if (!r0) b.tri(V(0, 0, z0), p(z1, r1, k), p(z1, r1, k + 1), tone, out);
    else if (!r1) b.tri(V(0, 0, z1), p(z0, r0, k), p(z0, r0, k + 1), tone, out);
    else b.quad(p(z0, r0, k), p(z0, r0, k + 1), p(z1, r1, k + 1), p(z1, r1, k), tone, out);
  }
  return [b, { size: V(1, 1, 1), mid: V(0, 0, 0) }];
}
// the box of the motor that drives the gate: a hood over a base, vents in its sides and a warning label
function motor() {
  const b = new Builder(), box = (x0, x1, y0, y1, z0, z1, tone, slope = 0) => {
    const p = (x, y, z) => V(x, y - (y === y1 && z === z1 ? slope : 0), z);
    b.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), tone, V(0, 0, 1)); b.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), dim(tone, .9), V(0, 0, -1));
    for (const [x, s] of [[x0, -1], [x1, 1]]) b.quad(p(x, y0, z0), p(x, y0, z1), p(x, y1, z1), p(x, y1, z0), dim(tone, .85), V(s, 0, 0));
    b.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), dim(tone, 1.12), V(0, 1, 0));
  };
  box(-.24, .24, -.15, .07, -.2, .2, [.62, .6, .55]); box(-.17, .17, .07, .62, -.13, .13, [.5, .54, .5], .04);
  for (let i = 0; i < 4; i++) box(-.1, .1, .16 + i * .05, .18 + i * .05, -.137, -.129, [.12, .12, .12]);
  box(-.07, .07, .42, .52, -.137, -.129, [.95, .68, .1]);
  return [b];
}
const slants = Array.from({ length: SLOPES }, (_, i) => i * STEP), nets = [];
for (const [name, F] of [...Object.entries(FENCES), ['slide', { net: [GATE.clear + .06, GATE.top - .03] }]])
  for (const [w, wide] of [['', BASE], ['s', BASE / 2]]) slants.forEach((k, i) => nets.push({ geo: 'net' + name + w + i, make: () => net(F.net[1] - F.net[0], wide, k) }));
const made = [
  ...nets, { geo: 'steelpipe', fill: .3, make: () => pipe(false) }, { geo: 'steelrail', fill: .3, make: () => pipe(true) },
  ...Object.keys(FENCES).flatMap((name, i) => [0, 1].map((heavy) => ({ geo: name + 'post' + heavy, fill: .25, make: () => post(FENCES[name].top, !!i, heavy) }))),
  { geo: 'barbcoil', fill: .02, make: coil }, { geo: 'barbstrand', fill: .02, make: strand }, { geo: 'gatewheel', fill: .7, make: wheel }, { geo: 'gatemotor', fill: .5, make: motor },
];
for (const s of made) { const g = unit(s.geo, ...s.make()); s.geometry = g; }
export const STEEL_SHAPES = made.map(({ geo, fill, geometry }) => ({ geo, fill: fill ?? .06, make: () => geometry }));

// ---- pieces ----
// a tube, or anything else lying along x, from A to B
function along(A, B) {
  const x = B.clone().sub(A), len = x.length(); x.normalize();
  const z = V(0, 0, 1).addScaledVector(x, -x.z); if (z.lengthSq() < .01) z.set(1, 0, 0);
  z.normalize();
  return { pos: A.clone().add(B).multiplyScalar(.5).toArray(), quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)), len };
}
const bar = (A, B, thick, o) => { const R = along(A, B); return { kind: 'steelbar', hex: STEEL, geo: 'steelpipe', pos: R.pos, quat: R.quat, size: [R.len, thick, thick], gain: .05, ...o }; };
// Mesh between x0 and x1 rising `slope` metres a metre: the ready-slanted panel nearest to that, and a slight turn to make up the rest.
function mesh(style, x0, x1, y0, slope, z, o) {
  const F = style === 'slide' ? [GATE.clear + .06, GATE.top - .03] : FENCES[style].net, l = x1 - x0, small = l < BASE * .72, wide = small ? BASE / 2 : BASE;
  const i = Math.min(SLOPES - 1, Math.round(Math.abs(slope) * l / wide / STEP)), got = i * STEP * wide / l, geo = 'net' + style + (small ? 's' : '') + i, S = BOX[geo].size, turn = new THREE.Quaternion();
  if (slope < 0) turn.setFromAxisAngle(UP, Math.PI);
  const lean = Math.atan(Math.abs(slope)) - Math.atan(got);
  turn.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), lean));
  return { kind: 'chainmesh', hex: WIRE, geo, pos: [(x0 + x1) / 2, y0 + (F[0] + F[1]) / 2 + slope * (x0 + x1) / 2, z], quat: turn, size: [l, S[1], S[2]], gain: .1, ...o };
}
// where another fence already has a post, only a slim pole hidden in it, to hold this one up
function upright(style, i, { heavy, core }) {
  const name = 'p' + i;
  if (core) return bar(V(0, -.1, 0), V(0, FENCES[style].top, 0), .05, { name, ground: true, gain: 0 });
  const geo = style + 'post' + +!!heavy, B = BOX[geo];
  return { name, kind: 'steelpost', hex: STEEL, geo, pos: B.mid.slice(), size: B.size.slice(), ground: true, unit: true, gain: .6 };
}
// Post i and all that runs on to the next one. next: where that is ({ x, y } from this one); none after the last.
export function steelPost(style, i, next, o) {
  const F = FENCES[style], out = [upright(style, i, o)], on = { sup: ['p' + i, 'p' + (i + 1)], need: 2 };
  if (!next) return out;
  const L = next.x, s = next.y / L, run = (y, z = 0) => [V(0, y, z), V(L, y + next.y, z)];
  out.push(bar(...run(F.top), .046, { geo: 'steelrail', ...on }), mesh(style, .02, L - .02, 0, s, 0, on));
  if (style === 'barbedwire') {
    const C = along(...run(COIL.y)), B = BOX.barbcoil.size;
    out.push({ kind: 'wire', hex: WIRE, geo: 'barbcoil', pos: C.pos, quat: C.quat, size: [C.len, B[1], B[2]], gain: .05, holds: 1, ...on });
    [COIL.y - COIL.r + .012, COIL.y + COIL.r - .012].forEach((y) => { const R = along(...run(y)); out.push({ kind: 'wire', hex: 0x8d9293, geo: 'barbstrand', pos: R.pos, quat: R.quat, size: [R.len, .1, .1], gain: .03, holds: 1, ...on }); });
  }
  return out;
}
// The gate between posts p0 and p1, shut. It hangs behind them (-z) on two wheels and rolls back along its track past p0.
// ground(x): how high the ground is x metres along from p0, so the track lies as near to it as one straight line can.
// The pieces marked `rolls` are what moves (rollGate).
export function slideGate(next, ground, cores) {
  const L = next.x, z = -GATE.behind, a = -.12, e = L + .1, out = [upright('barbedwire', 0, { heavy: true, core: cores[0] }), upright('barbedwire', 1, { heavy: true, core: cores[1] })];
  out[1].pos[0] += L; out[1].pos[1] += next.y;
  const from = -L - .35, slope = (next.y - ground(from)) / (L - from), N = 24;
  let lift = -1e9; for (let i = 0; i <= N; i++) { const x = from + (e - from) * i / N; lift = Math.max(lift, ground(x) - slope * x); }
  const y0 = lift, at = (x, y, d = 0) => V(x, y0 + slope * x + y, z + d), end = e + .05;
  const add = (o) => out.push(o), box = (A, B, tall, thick, o) => { const R = along(A, B); add({ kind: 'steelbar', geo: 'box', pos: R.pos, quat: R.quat, size: [R.len, tall, thick], gain: 0, ...o }); };
  box(at(from, -.13), at(end, -.13), .3, .3, { kind: 'footing', hex: CONCRETE, name: 'bed', ground: true });
  box(at(from, .035), at(end, .035), GATE.track - .012, .028, { hex: DARK, name: 'track', sup: ['bed'] });
  for (const x of [from + .03, end - .03]) box(at(x - .03, .1), at(x + .03, .1), .19, .09, { hex: 0xc9a227, sup: ['bed'] });   // stops at both ends
  // the frame
  const roll = (o) => add({ ...o, rolls: true }), W = GATE.wheel, axle = GATE.track + .02 + W - .02, lo = GATE.clear + .035, hi = GATE.top, on = (n) => ({ sup: n, need: n.length });
  roll(bar(at(a, lo), at(e, lo), .07, { name: 'foot', ...on(['track', 'p0']) }));
  const bays = Math.max(1, Math.ceil((e - a) / 3)), xs = Array.from({ length: bays + 1 }, (_, i) => a + .03 + (e - a - .06) * i / bays);
  xs.forEach((x, i) => roll(bar(at(x, lo), at(x, hi + (i === 0 || i === bays ? .42 : .4)), i === 0 || i === bays ? .06 : .046, { name: 'up' + i, ...on(['foot']) })));
  const ups = xs.map((_, i) => 'up' + i);
  roll(bar(at(a, hi), at(e, hi), .056, { name: 'head', sup: ups, need: 1 }));
  for (let i = 0; i < bays; i++) {
    const x0 = xs[i], x1 = xs[i + 1], d = i % 2;
    roll(mesh('slide', x0 + .02, x1 - .02, y0, slope, z + .036, on(['foot', 'head'])));
    roll(bar(at(d ? x1 : x0, lo, -.026), at(d ? x0 : x1, hi, -.026), .03, on([ups[i], ups[i + 1]])));   // the brace
    [.14, .27, .4].forEach((y) => { const R = along(at(x0, hi + y), at(x1, hi + y)); roll({ kind: 'wire', hex: 0x8d9293, geo: 'barbstrand', pos: R.pos, quat: R.quat, size: [R.len, .1, .1], gain: .02, holds: 1, ...on([ups[i], ups[i + 1]]) }); });
  }
  for (const x of [a + .35, e - .35]) {
    roll({ kind: 'steelbar', hex: DARK, geo: 'gatewheel', wheel: W, pos: at(x, axle).toArray(), size: [W * 2, W * 2, .05], gain: 0, ...on(['foot']) });
    for (const s of [1, -1]) roll({ kind: 'steelbar', hex: DARK, geo: 'box', pos: at(x, axle + .035, s * .034).toArray(), size: [.07, .12, .01], gain: 0, ...on(['foot']) });
  }
  // what holds it up straight: a guide on the post, and a short post of its own at the far end of the track, with a roller each side of the rail
  const g = -L + .25;
  add(bar(V(g, ground(g) - .15, z - .13), at(g, hi - .02, -.13), .07, { kind: 'steelbar', name: 'guide', ground: true }));
  for (const [x, by] of [[0, 'p0'], [g, 'guide']]) {
    box(at(x, hi - .1, by === 'p0' ? .13 : -.1), at(x + .001, hi - .1, by === 'p0' ? .19 : -.12), .1, .05, { hex: DARK, sup: [by] });
    for (const s of by === 'p0' ? [1] : [-1]) add(bar(at(x, hi - .07, s * .062), at(x, hi + .07, s * .062), .056, { hex: 0x34373a, sup: [by] }));
  }
  add({ kind: 'steelbar', hex: 0xffffff, geo: 'gatemotor', pos: [-.5, ground(-.5) + BOX.gatemotor.mid[1], z - .34], size: BOX.gatemotor.size.slice(), ground: true, gain: .3 });
  return { defs: out, travel: V(-1, -slope, 0).multiplyScalar(L) };
}
// How far along its travel (0 shut, 1 open) the gate is `k` of the way through opening: it gathers speed, runs, and slows to a stop.
export const gateEase = (k) => { const r = .22, v = 1 / (1 - r); return k < r ? v * k * k / (2 * r) : k > 1 - r ? 1 - v * (1 - k) ** 2 / (2 * r) : v * (k - r / 2); };
