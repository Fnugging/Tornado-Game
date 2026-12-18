import * as THREE from 'three';

// ---------- Hand-built model shapes ----------
// Curved and lofted shapes that boxes and cylinders can't make cleanly: tubes that bend (logs, twigs),
// a one-piece boat hull, a lily pad with a real notch. Each returns a non-indexed BufferGeometry with a
// `color` attribute: per-vertex tones the game multiplies by the part's own colour when it bakes the
// object (so one shape can carry plank bands, veins or weathering and still take any paint).
// The rules every model follows are in MODELS.md.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

// Collects triangles. Each one is turned to face `out` (a direction it should face), so a model never has
// faces drawn inside-out, whatever order its corners came in.
export class Builder {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, tone, out) {
    if (out) {
      _n.crossVectors(_a.subVectors(b, a), _b.subVectors(c, a));
      if (_n.dot(out) < 0) [b, c] = [c, b];
    }
    const t = typeof tone === 'number' ? [tone, tone, tone] : tone;
    for (const v of [a, b, c]) { this.pos.push(v.x, v.y, v.z); this.col.push(t[0], t[1], t[2]); }
  }
  quad(a, b, c, d, tone, out) { this.tri(a, b, c, tone, out); this.tri(a, c, d, tone, out); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// ---- tubes ----
// Rings of points round a path, turned with the path (parallel transport, so a bent tube never twists).
// radius(t, k): t 0..1 along the path, k the ring's corner; end(t): pushes the end caps' corners along
// the path, for broken, jagged ends.
function frames(path) {
  const T = path.map((p, i) => new THREE.Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize());
  const N = [], B = [];
  let n = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  n = n.sub(T[0].clone().multiplyScalar(n.dot(T[0]))).normalize();
  for (let i = 0; i < path.length; i++) {
    if (i) n = n.sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize();
    N.push(n.clone()); B.push(new THREE.Vector3().crossVectors(T[i], n));
  }
  return { T, N, B };
}
export function tube(bld, path, { sides = 6, radius = () => 0.1, tone = () => 1, faceTone = null, capTone, jag = null, caps = [true, true] } = {}) {
  const { T, N, B } = frames(path), last = path.length - 1;
  const rings = path.map((p, i) => {
    const t = i / last, out = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, r = radius(t, k);
      const v = p.clone().addScaledVector(N[i], Math.cos(a) * r).addScaledVector(B[i], Math.sin(a) * r);
      if (jag && (i === 0 || i === last)) v.addScaledVector(T[i], (i ? 1 : -1) * jag(i ? 1 : 0, k));
      out.push(v);
    }
    return out;
  });
  for (let i = 0; i < last; i++) {
    const c = path[i].clone().add(path[i + 1]).multiplyScalar(0.5), tn = tone((i + 0.5) / last);
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides, a = rings[i][k], b = rings[i][k1], cc = rings[i + 1][k1], d = rings[i + 1][k];
      const mid = a.clone().add(b).add(cc).add(d).multiplyScalar(0.25), out = mid.clone().sub(c);
      bld.quad(a, b, cc, d, faceTone ? faceTone(mid, (i + 0.5) / last) : tn, out);
    }
  }
  for (const [i, s] of [[0, -1], [last, 1]]) {   // end caps: a low point at the middle, or a broken spike
    if (!caps[i ? 1 : 0]) continue;
    const ctr = path[i].clone(), ring = rings[i];
    if (jag) ctr.addScaledVector(T[i], s * jag(i ? 1 : 0, -1));
    const out = T[i].clone().multiplyScalar(s);
    for (let k = 0; k < sides; k++) bld.tri(ctr, ring[k], ring[(k + 1) % sides], capTone ?? tone(i ? 1 : 0), out);
  }
  return rings;
}
const smoothPath = (ctrl, n) => new THREE.CatmullRomCurve3(ctrl, false, 'centripetal').getPoints(n);

// ---- tumbleweed ----
// An airy ball of thin, curved, dry twigs: loose arcs wrapping round it and crossing each other, a few
// short ones poking out, nothing solid in the middle, slightly squashed. Unit radius; scale to size.
export function tumbleweedGeometry(seed) {
  const rnd = rng(seed), bld = new Builder();
  const TONES = [[1.0, 0.94, 0.82], [0.92, 0.84, 0.7], [1.06, 1.0, 0.86], [0.84, 0.75, 0.6]];   // straw, tan, pale, light brown
  const dir = () => { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u); return new THREE.Vector3(q * Math.cos(a), u, q * Math.sin(a)); };
  const squash = new THREE.Vector3(1 + rnd() * 0.08, 0.86 + rnd() * 0.08, 1 - rnd() * 0.06);
  for (let k = 0; k < 22; k++) {   // arcs round the ball
    const axis = dir(), u = new THREE.Vector3().crossVectors(axis, dir()).normalize(), v = new THREE.Vector3().crossVectors(axis, u);
    const R = 0.78 + rnd() * 0.26, a0 = rnd() * Math.PI * 2, sweep = 1.3 + rnd() * 1.5, wob = rnd() * 6, lift = (rnd() - 0.5) * 0.5;
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (sweep * i) / 5, r = R * (1 + Math.sin(a * 3 + wob) * 0.06);
      pts.push(u.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(axis, lift * Math.sin((i / 5) * Math.PI) * 0.3).multiply(squash));
    }
    const r0 = 0.032 + rnd() * 0.014, tn = TONES[Math.floor(rnd() * 4)];
    tube(bld, pts, { sides: 3, radius: (t) => r0 * (1 - 0.45 * Math.abs(t - 0.4)), tone: () => tn });   // three-sided: thin enough that it reads as round
  }
  for (let k = 0; k < 7; k++) {   // short twigs poking out
    const d = dir(), bend = dir().multiplyScalar(0.12);
    const pts = [d.clone().multiplyScalar(0.62), d.clone().multiplyScalar(0.95).add(bend.clone().multiplyScalar(0.5)), d.clone().multiplyScalar(1.22).add(bend)].map((p) => p.multiply(squash));
    const tn = TONES[Math.floor(rnd() * 4)];
    tube(bld, pts, { sides: 3, radius: (t) => 0.03 * (1 - t * 0.6), tone: () => tn });
  }
  return bld.geometry();
}

// ---- driftwood ----
// One continuous log, bending gently, tapering from a flared root end to a snapped tip, with knots, broken
// jagged ends and branch stubs growing out of it. Lies along x, its lowest point a little under y = 0 (sunk
// in the sand). kind: 0 short, 1 long, 2 forked, 3 curved.
export function driftwoodGeometry(kind, seed) {
  const rnd = rng(seed), bld = new Builder();
  const L = [2.4, 3.6, 3.0, 3.0][kind], r0 = [0.2, 0.24, 0.22, 0.2][kind], bendZ = kind === 3 ? 0.55 : 0.18;
  const ctrl = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    ctrl.push(new THREE.Vector3(-L / 2 + L * t, Math.sin(t * Math.PI) * 0.06 + (rnd() - 0.5) * 0.04, Math.sin(t * Math.PI * (kind === 3 ? 1 : 2) + rnd()) * bendZ * (kind === 3 ? 1 : 0.4)));
  }
  const path = smoothPath(ctrl, 14);
  const knots = [0.3 + rnd() * 0.2, 0.62 + rnd() * 0.2];
  const rOf = (t) => r0 * (1 - 0.42 * t + 0.32 * Math.max(0, 1 - t * 7) ** 2 + knots.reduce((s, k) => s + 0.14 * Math.exp(-(((t - k) / 0.035) ** 2)), 0));
  const noise = Array.from({ length: 15 * 8 }, () => 1 + (rnd() - 0.5) * 0.1);
  const tones = Array.from({ length: 15 }, () => 0.92 + rnd() * 0.12);
  const jagd = Array.from({ length: 18 }, () => rnd());
  tube(bld, path, {
    sides: 8,
    radius: (t, k) => rOf(t) * noise[Math.round(t * 14) * 8 + k],
    tone: (t) => tones[Math.min(14, Math.floor(t * 14))],
    capTone: 1.14,   // the pale wood inside a break
    jag: (end, k) => (k < 0 ? r0 * (end ? 0.25 : 0.12) : r0 * (end ? 0.5 : 0.25) * jagd[(k + 1) + end * 9]),
  });
  // branch stubs: from inside the log out at an angle, tapering to a broken end (never down into the sand)
  const stubs = kind === 2 ? 2 : 1 + Math.floor(rnd() * 2);
  for (let s = 0; s < stubs + (kind === 2 ? 1 : 0); s++) {
    const fork = kind === 2 && s === 0;
    const t = fork ? 0.62 : 0.25 + rnd() * 0.55, i = Math.round(t * 14), at = path[i];
    const T = path[Math.min(14, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
    const side = (s % 2 ? 1 : -1), up = new THREE.Vector3(0, 0.35 + rnd() * 0.5, side * (0.6 + rnd() * 0.4)).normalize();
    const d = T.clone().multiplyScalar(fork ? 0.75 : 0.45).add(up).normalize();
    const len = fork ? 1.3 : 0.35 + rnd() * 0.45, rb = rOf(t) * (fork ? 0.62 : 0.5);
    const mid = at.clone().addScaledVector(d, len * 0.5).add(new THREE.Vector3(0, -0.04, side * 0.06));
    const pts = smoothPath([at.clone(), mid, at.clone().addScaledVector(d, len)], 4);
    if (fork) pts.forEach((p) => { p.y = Math.min(p.y, at.y + 0.35); });   // a forked log's branch lies along the sand
    const jg = Array.from({ length: 8 }, () => rnd());
    tube(bld, pts, { sides: 6, radius: (tt) => rb * (1 - 0.45 * tt), tone: () => 0.95 + rnd() * 0.02, capTone: 1.12,
      jag: (end, k) => (end ? (k < 0 ? rb * 0.3 : rb * 0.45 * jg[k + 1]) : 0) });
  }
  const g = bld.geometry();
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y - r0 * 0.3, 0);   // rest on the sand, sunk in a little
  return g;
}

// ---- lily pad ----
// A round leaf with a V-shaped slit cut from its edge to near its middle (the water shows through), a
// slightly irregular outline, cupped a little, faint veins (alternating tones) from the middle out.
// Unit radius, thin, lying on y = 0; the notch faces +x.
export function lilyPadGeometry(seed) {
  const rnd = rng(seed), bld = new Builder(), n = 22, half = 0.2, th = 0.035, cup = 0.05;
  const rim = [], ctrTop = new THREE.Vector3(0.12, 0, 0), ctrBot = new THREE.Vector3(0.12, -th, 0);   // the slit ends just past the middle
  for (let k = 0; k <= n; k++) {
    const a = half + ((Math.PI * 2 - 2 * half) * k) / n, r = 1 + (k && k < n ? (rnd() - 0.5) * 0.08 : 0);
    rim.push(new THREE.Vector3(Math.cos(a) * r, cup, -Math.sin(a) * r));
  }
  const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
  for (let k = 0; k < n; k++) {
    const tn = k % 2 ? 1 : 0.9;   // veins
    bld.tri(ctrTop, rim[k], rim[k + 1], tn, up);
    bld.tri(ctrBot, rim[k].clone().setY(cup - th), rim[k + 1].clone().setY(cup - th), 0.7, down);
    const a = rim[k], b = rim[k + 1], out = a.clone().add(b).setY(0);
    bld.quad(a, b, b.clone().setY(cup - th), a.clone().setY(cup - th), 0.8, out);
  }
  for (const [p, s] of [[rim[0], 1], [rim[n], -1]]) {   // the slit's two cut edges, facing into the gap
    const out = new THREE.Vector3(p.z, 0, -p.x).multiplyScalar(s).negate();
    bld.quad(ctrTop, p, p.clone().setY(cup - th), ctrBot, 0.8, out.lengthSq() ? out : up);
  }
  return bld.geometry();
}

// ---- rowboat hull ----
// ---- the longhorn ----
// A steer facing +x, ground at y = 0, in one piece (body, neck, head, horns, ears, dewlap, tail) and its legs
// apart, so they can swing from the hips. Colours are baked in (the part's own colour is white): `col` holds
// THREE.Colors for coat, white, horn, tip, nose and hoof; `spots` are ellipsoids ({ c, r }) painted white.
const ell = (A, B, k, sides) => { const a = (k / sides) * Math.PI * 2, c = Math.cos(a) / A, s = Math.sin(a) / B; return 1 / Math.sqrt(c * c + s * s); };
const lerpT = (keys, t) => {   // keys: [[t, ...values]], piecewise straight between them
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, ...a] = keys[i], [t1, ...b] = keys[i + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return a.map((v, j) => v + (b[j] - v) * f);
};
const rgb = (c) => [c.r, c.g, c.b];
const inSpot = (p, spots) => spots.some(({ c, r }) => ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < 1);
export function longhornGeometry({ col, spots = [], span = 0.85, blaze = false, muzzleWhite = false }) {
  const bld = new Builder(), V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const coatAt = (p) => rgb(inSpot(p, spots) ? col.white : col.coat);
  // body: a deep barrel, flatter along the back than under the belly, narrowing to the neck
  const body = smoothPath([V(-1.08, 1.15), V(-0.85, 1.15), V(-0.3, 1.11), V(0.3, 1.11), V(0.78, 1.17), V(1.06, 1.31)], 12);
  const R = [[0, 0.17, 0.2, 0.15], [0.1, 0.34, 0.42, 0.35], [0.32, 0.38, 0.47, 0.43], [0.55, 0.39, 0.48, 0.44], [0.8, 0.36, 0.42, 0.36], [1, 0.22, 0.26, 0.19]];
  tube(bld, body, { sides: 12, radius: (t, k) => { const [up, down, w] = lerpT(R, t); return ell(Math.cos((k / 12) * Math.PI * 2) > 0 ? up : down, w, k, 12); },
    faceTone: (p) => coatAt(p), capTone: rgb(col.coat) });
  // dewlap: a fold of skin hanging under the neck
  tube(bld, smoothPath([V(0.55, 0.86), V(0.85, 0.92), V(1.08, 1.1)], 4), { sides: 6, radius: (t, k) => ell(0.13 * (1 - Math.abs(t - 0.45)), 0.06, k, 6), faceTone: (p) => coatAt(p) });
  // head: long, dropping to the muzzle; a white blaze down the face on the splashed ones; the nose dark
  const head = smoothPath([V(1.0, 1.38), V(1.3, 1.34), V(1.58, 1.17), V(1.76, 1.06)], 6);
  tube(bld, head, { sides: 8, radius: (t, k) => { const [a, b] = lerpT([[0, 0.2, 0.17], [0.55, 0.17, 0.15], [1, 0.12, 0.13]], t); return ell(a, b, k, 8); },
    faceTone: (p, t) => rgb(t > 0.82 ? (muzzleWhite ? col.white : col.coat.clone().multiplyScalar(1.12)) : blaze && Math.abs(p.z) < 0.08 && t > 0.25 && p.y > 1.18 - (t - 0.25) * 0.25 ? col.white : col.coat),
    capTone: rgb(col.nose) });
  for (const s of [1, -1]) {
    // horns: out sideways from the poll, sweeping forward and up at the tips, which darken
    const horn = smoothPath([V(1.18, 1.46, s * 0.08), V(1.21, 1.5, s * (0.2 + span * 0.3)), V(1.24, 1.53, s * (0.2 + span * 0.65)),
      V(1.3, 1.59, s * (0.2 + span * 0.92)), V(1.4, 1.71, s * (0.2 + span * 1.02)), V(1.48, 1.83, s * (0.17 + span))], 9);
    tube(bld, horn, { sides: 6, radius: (t) => 0.07 * (1 - t * 0.82), tone: (t) => rgb(t > 0.8 ? col.tip : col.horn), capTone: rgb(col.tip) });
    // ears: short and flat, below the horns
    tube(bld, [V(1.17, 1.38, s * 0.12), V(1.15, 1.35, s * 0.3), V(1.12, 1.31, s * 0.42)], { sides: 4, radius: (t, k) => ell(0.075 * (1 - t * 0.6), 0.025, k, 4), tone: () => rgb(col.coat) });
  }
  // tail: from the top of the rump down past the hocks, ending in a dark switch
  tube(bld, smoothPath([V(-1.02, 1.4), V(-1.15, 1.25), V(-1.15, 0.9), V(-1.12, 0.62)], 5), { sides: 4, radius: () => 0.035, faceTone: (p) => coatAt(p) });
  tube(bld, [V(-1.12, 0.7), V(-1.12, 0.55), V(-1.12, 0.42)], { sides: 5, radius: (t) => 0.07 * (1 - t * 0.6) + 0.015, tone: () => rgb(col.nose) });
  return bld.geometry();
}
// One leg, its top at the hip (y = 0) reaching up into the body, the hoof on the ground at y = -hip.
// Hind legs bend back at the hock. `sock`: white below the knee.
export function longhornLegGeometry({ col, hind = false, sock = false, hip = 0.78 }) {
  const bld = new Builder(), V = (x, y) => new THREE.Vector3(x, y, 0), g = -hip;
  const path = hind ? [V(0, 0.3), V(-0.02, -0.05), V(-0.09, g + 0.42), V(-0.03, g + 0.2), V(0, g + 0.09)]
    : [V(0, 0.3), V(0.01, -0.08), V(0.02, g + 0.34), V(0, g + 0.18), V(0, g + 0.09)];
  tube(bld, smoothPath(path, 7), { sides: 6, radius: (t) => lerpT([[0, 0.15], [0.3, 0.125], [0.62, 0.085], [0.75, 0.09], [1, 0.072]], t)[0],
    tone: (t) => rgb(sock && t > 0.55 ? col.white : col.coat) });
  tube(bld, [V(0, g + 0.11), V(0, g + 0.05), V(0, g)], { sides: 6, radius: (t) => 0.076 + t * 0.012, tone: () => rgb(col.hoof) });   // hoof
  return bld.geometry();
}

// ---- extruded shapes for machinery and bodywork ----
// A flat-sided prism: a convex outline in the x-y plane (corners anticlockwise, inside -0.5..0.5) pushed
// through z from -0.5 to 0.5. Scaled per part, so one outline serves any size.
export function prismGeometry(outline) {
  const bld = new Builder(), pts = outline.map(([x, y]) => new THREE.Vector2(x, y)), n = pts.length;
  const ctr = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / n);
  const V = (p, z) => new THREE.Vector3(p.x, p.y, z), FRONT = new THREE.Vector3(0, 0, 1), BACK = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], out = new THREE.Vector3(b.y - a.y, a.x - b.x, 0);
    bld.quad(V(a, -0.5), V(b, -0.5), V(b, 0.5), V(a, 0.5), 1, out);
    bld.tri(V(ctr, 0.5), V(a, 0.5), V(b, 0.5), 1, FRONT);
    bld.tri(V(ctr, -0.5), V(a, -0.5), V(b, -0.5), 1, BACK);
  }
  return bld.geometry();
}
// A box with a rounded top (a hood, a cab roof, a gearbox): straight sides up to 1 - f of its height, then a
// half-ellipse f high, in n steps. Run along z; turn it a quarter about y to run along x.
export function roundTopGeometry(f, n = 8) {
  const out = [[-0.5, -0.5], [0.5, -0.5]];
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; out.push([0.5 * Math.cos(a), 0.5 - f + f * Math.sin(a)]); }
  return prismGeometry(out.filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6));
}
// A curved band: the ring between radius `inner` and 1, from angle a0 to a1 (radians, in the x-y plane, 0 along +x),
// n steps, z from -0.5 to 0.5. A mudguard over a wheel, a pumpjack's horse head; inner near 0 gives a solid fan.
export function sectorGeometry(inner, a0, a1, n) {
  const bld = new Builder(), P = (r, a, z) => new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z);
  for (let k = 0; k < n; k++) {
    const u = a0 + ((a1 - a0) * k) / n, w = a0 + ((a1 - a0) * (k + 1)) / n, m = (u + w) / 2;
    const rad = new THREE.Vector3(Math.cos(m), Math.sin(m), 0);
    bld.quad(P(1, u, -0.5), P(1, w, -0.5), P(1, w, 0.5), P(1, u, 0.5), 1, rad);
    bld.quad(P(inner, u, -0.5), P(inner, w, -0.5), P(inner, w, 0.5), P(inner, u, 0.5), 1, rad.clone().negate());
    for (const z of [0.5, -0.5]) bld.quad(P(inner, u, z), P(1, u, z), P(1, w, z), P(inner, w, z), 1, new THREE.Vector3(0, 0, z));
  }
  bld.quad(P(inner, a0, -0.5), P(1, a0, -0.5), P(1, a0, 0.5), P(inner, a0, 0.5), 1, new THREE.Vector3(Math.sin(a0), -Math.cos(a0), 0));
  bld.quad(P(inner, a1, -0.5), P(1, a1, -0.5), P(1, a1, 0.5), P(inner, a1, 0.5), 1, new THREE.Vector3(-Math.sin(a1), Math.cos(a1), 0));
  return bld.geometry();
}

// The hull as one continuous shell, lofted from cross-sections: round bilges, a flat transom at the stern,
// sides sweeping in to a pointed bow that rises (sheer), and a wall thickness, so it has an inside. Faint
// plank bands run along the outside. Bow along +z, keel at y ≈ 0. Also returns the measurements the fittings
// (gunwales, thwarts, ribs, oars) need to sit exactly on it.
export function hullGeometry() {
  const Z0 = -1.55, Z1 = 1.55, th = 0.05, S = 18, M = 6;
  const wid = (z) => Math.max(0.02, z < -0.4 ? 0.62 - 0.07 * ((-0.4 - z) / 1.15) : 0.62 * (1 - ((z + 0.4) / 1.95) ** 2));
  const top = (z) => 0.62 + 0.2 * Math.max(0, z / Z1) ** 2;
  const bot = (z) => 0.06 + 0.26 * Math.max(0, (z - 0.55) / 1.0) ** 2 + (z < -1 ? 0.06 * ((-1 - z) / 0.55) : 0);
  const outerAt = (z, j) => { const u = (Math.abs(j) / M) * Math.PI / 2, w = wid(z), yb = bot(z), ys = top(z); return new THREE.Vector3(Math.sign(j) * w * Math.sin(u), yb + (ys - yb) * (1 - Math.cos(u)), z); };
  const innerAt = (z, j) => { const u = (Math.abs(j) / M) * Math.PI / 2, w = Math.max(0.004, wid(z) - th), yb = bot(z) + th, ys = top(z); return new THREE.Vector3(Math.sign(j) * w * Math.sin(u), yb + (ys - yb) * (1 - Math.cos(u)), z); };
  // inner x at height y (for fitting thwarts and oars)
  const innerX = (z, y) => { const w = Math.max(0.004, wid(z) - th), yb = bot(z) + th, ys = top(z); const c = Math.min(1, Math.max(0, (y - yb) / (ys - yb))); return w * Math.sin(Math.acos(1 - c)); };
  const zo = (i) => Z0 + ((Z1 - Z0) * i) / S, zi = (i) => Z0 + th + ((Z1 - 0.06 - Z0 - th) * i) / S;
  const bld = new Builder(), Js = [];
  for (let j = -M; j <= M; j++) Js.push(j);
  const O = [], I = [];
  for (let i = 0; i <= S; i++) { O.push(Js.map((j) => outerAt(zo(i), j))); I.push(Js.map((j) => innerAt(zi(i), j))); }
  for (let i = 0; i < S; i++) for (let q = 0; q < Js.length - 1; q++) {
    const sg = Math.sign(Js[q] + Js[q + 1]) || 1, band = Math.floor(Math.abs(Js[q] + 0.5)) % 2 ? 1 : 0.92;   // plank bands
    bld.quad(O[i][q], O[i][q + 1], O[i + 1][q + 1], O[i + 1][q], band, new THREE.Vector3(sg, -0.6, 0));
    bld.quad(I[i][q], I[i][q + 1], I[i + 1][q + 1], I[i + 1][q], 0.8, new THREE.Vector3(-sg, 0.6, 0));
  }
  const e = Js.length - 1;
  for (let i = 0; i < S; i++) for (const q of [0, e]) bld.quad(O[i][q], O[i + 1][q], I[i + 1][q], I[i][q], 0.75, new THREE.Vector3(0, 1, 0));   // top edge
  for (let q = 0; q < e; q++) bld.quad(O[S][q], O[S][q + 1], I[S][q + 1], I[S][q], 0.85, new THREE.Vector3(0, 0.3, 1));   // bow end
  const st = new THREE.Vector3(0, O[0][0].y, Z0), si = new THREE.Vector3(0, I[0][0].y, Z0 + th);   // the transom: a plate across the stern
  for (let q = 0; q < e; q++) { bld.tri(st, O[0][q], O[0][q + 1], 0.88, new THREE.Vector3(0, 0, -1)); bld.tri(si, I[0][q], I[0][q + 1], 0.8, new THREE.Vector3(0, 0, 1)); }
  bld.quad(O[0][0], st, si, I[0][0], 0.75, new THREE.Vector3(0, 1, 0)); bld.quad(st, O[0][e], I[0][e], si, 0.75, new THREE.Vector3(0, 1, 0));
  return { geometry: bld.geometry(), Z0, Z1, th, wid, top, bot, innerX, outerAt, innerAt, M };
}

// a small seeded random-number source
// A turned shape round the y axis, from a profile of [radius, y] points running bottom to top (start and end at
// radius 0 to close it): domes, a smokestack, a bell. n sides.
export function latheGeometry(profile, n = 12) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), n).toNonIndexed();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
// A grain sack lying down: a plump pillow along x, its neck tied off at +x (the neck a little darker). About
// 1 long, 1 wide and 1 tall before scaling; scale y down to flatten it.
export function sackGeometry() {
  const g = latheGeometry([[0, -0.5], [0.3, -0.48], [0.44, -0.38], [0.5, -0.18], [0.5, 0.06], [0.45, 0.26], [0.3, 0.4], [0.14, 0.45], [0.12, 0.52], [0.19, 0.6], [0.12, 0.64], [0, 0.65]], 8);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) > 0.43 ? 0.8 : 1 - 0.08 * Math.max(0, -p.getY(i) - 0.3); col.push(t, t, t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateZ(-Math.PI / 2);
  g.translate(-0.07, 0, 0);
  return g;
}
export function rng(s) { s = (Math.floor(Math.abs(s)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

// Checks a shape the way MODELS.md asks: every edge shared by exactly two faces (no holes or stray faces), and
// the faces all turned outwards (positive volume). Returns { tris, open, volume }.
export function checkGeometry(g) {
  const p = g.attributes.position, key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const edges = new Map(); let vol = 0;
  for (let i = 0; i < p.count; i += 3) {
    const k = [key(i), key(i + 1), key(i + 2)];
    if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    for (let e = 0; e < 3; e++) { const a = k[e], b = k[(e + 1) % 3], id = a < b ? a + '|' + b : b + '|' + a; edges.set(id, (edges.get(id) || 0) + 1); }
    _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1); _n.fromBufferAttribute(p, i + 2);
    vol += _a.dot(new THREE.Vector3().crossVectors(_b, _n)) / 6;
  }
  let open = 0;
  for (const n of edges.values()) if (n !== 2) open++;
  return { tris: p.count / 3, open, volume: vol };
}

// ---- pine tier ----
// One tier of a pine's foliage: a drooping skirt with a jagged edge (needle tips hang lowest, the notches
// between them sit higher), apex at y = 1, rim at y = 0, unit radius. The lower band is darker than the upper
// part, so the tiers read apart from each other; closed underneath (a dark fan) so nothing shows through.
export function pineTierGeometry(seed) {
  const rnd = rng(seed), bld = new Builder(), N = 6, M = N * 2;
  const top = new THREE.Vector3((rnd() - 0.5) * 0.05, 1, (rnd() - 0.5) * 0.05), under = new THREE.Vector3(0, 0.2, 0);
  const rim = [], mid = [];
  for (let i = 0; i < M; i++) {
    const tip = i % 2 === 0, a = ((i + (rnd() - 0.5) * 0.3) / M) * Math.PI * 2;
    const r = tip ? 0.92 + rnd() * 0.12 : 0.66 + rnd() * 0.06, y = tip ? -0.02 * rnd() : 0.1;
    rim.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    // a ring a third of the way up, pulled in a little (the skirt droops rather than running straight)
    mid.push(new THREE.Vector3(Math.cos(a) * r * 0.6, 0.36 + y * 0.5, Math.sin(a) * r * 0.6));
  }
  const out = (p) => new THREE.Vector3(p.x, 0.25, p.z);
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M, c = rim[i].clone().add(rim[j]).multiplyScalar(0.5);
    const shadeLow = i % 2 ? 0.76 : 0.82, shadeHigh = i % 2 ? 0.98 : 1.06;
    bld.quad(rim[i], rim[j], mid[j], mid[i], shadeLow, out(c));
    bld.tri(mid[i], mid[j], top, shadeHigh, out(c).setY(0.6));
    bld.tri(rim[i], rim[j], under, 0.58, new THREE.Vector3(0, -1, 0));
  }
  return bld.geometry();
}

// ---- boulder ----
// A weathered rock: a sphere pushed out and dented in a few broad lobes, flattened, with a flat underside that
// sits below y = 0 (sunk into the ground). Top faces lighter than the sides, a few tinged with lichen.
export function boulderGeometry(seed) {
  const rnd = rng(seed), bld = new Builder();
  const ico = new THREE.IcosahedronGeometry(1, 1), P = ico.attributes.position;
  const dir = () => { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u); return new THREE.Vector3(q * Math.cos(a), u, q * Math.sin(a)); };
  const lobes = Array.from({ length: 6 }, () => [dir(), (rnd() - 0.35) * 0.45]);
  const stretch = new THREE.Vector3(1 + rnd() * 0.25, 0.66 + rnd() * 0.12, 0.85 + rnd() * 0.15);
  const seen = new Map();
  const vert = (i) => {
    const v = new THREE.Vector3().fromBufferAttribute(P, i), k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (seen.has(k)) return seen.get(k);
    let r = 1;
    for (const [d, a] of lobes) r += a * Math.max(0, v.dot(d)) ** 2;
    v.multiplyScalar(r * (1 + (rnd() - 0.5) * 0.1)).multiply(stretch);
    v.y = Math.max(v.y, -0.2);
    seen.set(k, v);
    return v;
  };
  const n = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    const a = vert(i), b = vert(i + 1), c = vert(i + 2), ctr = a.clone().add(b).add(c).divideScalar(3);
    n.crossVectors(_a.subVectors(b, a), _b.subVectors(c, a));
    if (n.lengthSq() < 1e-10) continue;   // (three corners squashed onto the flat underside)
    n.normalize(); if (n.dot(ctr) < 0) n.negate();
    const t = 0.82 + 0.22 * Math.max(0, n.y) + (rnd() - 0.5) * 0.1, lichen = n.y > 0.3 && rnd() < 0.12;
    bld.tri(a, b, c, lichen ? [t * 0.94, t * 1.0, t * 0.78] : [t, t, t * 0.97], ctr);
  }
  return bld.geometry();
}

// ---- mine cart bucket ----
// An open-topped bucket that flares out towards the top: bottom half-sizes bx, bz at y = 0, top half-sizes tx, tz
// at y = h, walls w thick. Plank bands on the outside, a pale rim on top, dark inside.
export function hopperGeometry(bx, bz, tx, tz, h, w) {
  const bld = new Builder(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const corner = (hx, hz, y) => [V(-hx, y, -hz), V(hx, y, -hz), V(hx, y, hz), V(-hx, y, hz)];
  const at = (f, inset) => { const y = h * f, hx = bx + (tx - bx) * f - inset, hz = bz + (tz - bz) * f - inset; return corner(hx, hz, inset && f === 0 ? w : y); };
  const ctr = V(0, h / 2, 0);
  const rows = [0, 0.34, 0.67, 1];
  for (let r = 0; r < 3; r++) {
    const lo = at(rows[r], 0), hi = at(rows[r + 1], 0), tone = r % 2 ? 1.04 : 0.95;
    for (let s = 0; s < 4; s++) { const s2 = (s + 1) % 4, m = lo[s].clone().add(hi[s2]).multiplyScalar(0.5); bld.quad(lo[s], lo[s2], hi[s2], hi[s], tone, m.sub(ctr)); }
  }
  const ob = at(0, 0), ot = at(1, 0), ib = at(0, w), it = at(1, w);
  bld.quad(ob[0], ob[1], ob[2], ob[3], 0.7, V(0, -1, 0));
  bld.quad(ib[0], ib[1], ib[2], ib[3], 0.55, V(0, 1, 0));
  for (let s = 0; s < 4; s++) {
    const s2 = (s + 1) % 4, m = ib[s].clone().add(it[s2]).multiplyScalar(0.5);
    bld.quad(ib[s], ib[s2], it[s2], it[s], 0.62, V(0, m.y, 0).sub(m));
    bld.quad(ot[s], ot[s2], it[s2], it[s], 1.12, V(0, 1, 0));
  }
  return bld.geometry();
}

// ---- tyre ----
// A car or tractor tyre round the y axis: outer radius 1, a rounded sidewall from the bead (radius `inner`) out to
// the shoulder, and a tread of raised blocks with grooves between them (n of each, n even), y from -w/2 to w/2.
// Closed (every edge shared), so it reads solid from any side.
export function tyreGeometry(inner = 0.62, w = 0.6, n = 24) {
  const bld = new Builder(), h = w / 2, s = w * 0.36, ctr = (inner + 1) / 2;
  const R = (k) => (k % 2 ? 0.94 : 1);
  const prof = (r) => [[inner, -h], [0.9, -h], [r, -s], [r, s], [0.9, h], [inner, h]];
  const V = (r, y, a) => new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
  const tone = (i, k) => (i === 2 ? (k % 2 ? 0.72 : 0.95) : i === 5 ? 0.6 : i === 1 || i === 3 ? 0.9 : 1);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, p = prof(R(k));
    for (let i = 0; i < p.length; i++) {
      const [r1, y1] = p[i], [r2, y2] = p[(i + 1) % p.length], mr = (r1 + r2) / 2 - ctr, my = (y1 + y2) / 2;
      bld.quad(V(r1, y1, a0), V(r2, y2, a0), V(r2, y2, a1), V(r1, y1, a1), tone(i, k), new THREE.Vector3(mr * Math.cos(am), my, mr * Math.sin(am)));
    }
    // the step between this block and the next
    const ra = R(k), rb = R(k + 1), out = new THREE.Vector3(-Math.sin(a1), 0, Math.cos(a1)).multiplyScalar(ra > rb ? 1 : -1);
    bld.tri(V(0.9, -h, a1), V(ra, -s, a1), V(rb, -s, a1), 0.8, out);
    bld.quad(V(ra, -s, a1), V(ra, s, a1), V(rb, s, a1), V(rb, -s, a1), 0.8, out);
    bld.tri(V(0.9, h, a1), V(ra, s, a1), V(rb, s, a1), 0.8, out);
  }
  return bld.geometry();
}

// ---- boot ----
// An old work boot, toe along +x, standing on the ground (y = 0). Built the way a boot is: a sole a little wider
// than the foot, with a waist under the arch; the foot as one flat-bottomed loft from a rounded toe cap back to a
// square heel, rising over the instep; and the shaft as an oval tube standing straight up from the heel, its back
// in line with the heel, open at the top with a turned collar and a dark inside.
export function bootGeometry() {
  const bld = new Builder(), Y0 = 0.03, X1 = 0.28, X0 = -0.14;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const W = (x) => (x > 0.17 ? 0.012 + 0.066 * Math.sqrt(Math.max(0, 1 - ((x - 0.17) / (X1 - 0.17)) ** 2)) : 0.078 - 0.012 * sm(0.0, X0, x));
  const H = (x) => 0.025 + 0.06 * sm(X1, 0.15, x) + 0.05 * sm(0.12, -0.04, x);
  const xs = [];
  for (let i = 0; i <= 18; i++) xs.push(X1 + (X0 - X1) * (1 - Math.cos((i / 18) * Math.PI / 2)) ** 0.9);
  const m = 10, sec = xs.map((x) => {
    const w = W(x), h = H(x), pts = [];
    for (let j = 0; j <= m; j++) { const th = (j / m) * Math.PI, sn = Math.sin(th); pts.push(new THREE.Vector3(x, Y0 + h * Math.pow(sn, 0.55), w * Math.cos(th))); }
    return pts;
  });
  for (let i = 0; i < xs.length - 1; i++) {
    const A = sec[i], Bs = sec[i + 1], cx = (xs[i] + xs[i + 1]) / 2, c = new THREE.Vector3(cx, Y0 + H(cx) * 0.3, 0);
    for (let j = 0; j < m; j++) {
      const mid = A[j].clone().add(A[j + 1]).add(Bs[j]).add(Bs[j + 1]).multiplyScalar(0.25);
      const tn = (j === 0 || j === m - 1 ? 0.72 : 1) * (cx > 0.16 ? 0.9 : 1);   // a welt strip along the bottom, the toe cap a shade darker
      bld.quad(A[j], A[j + 1], Bs[j + 1], Bs[j], tn, mid.clone().sub(c));
    }
    bld.quad(A[0], A[m], Bs[m], Bs[0], 0.5, new THREE.Vector3(0, -1, 0));   // underside, on the sole
  }
  for (const [S, x, dir] of [[sec[0], X1, 1], [sec[sec.length - 1], X0, -1]]) {   // toe tip and heel back
    const ctr = new THREE.Vector3(x, Y0 + H(x) * 0.4, 0), out = new THREE.Vector3(dir, 0, 0);
    for (let j = 0; j < m; j++) bld.tri(ctr, S[j], S[j + 1], 0.95, out);
    bld.tri(ctr, S[m], S[0], 0.95, out);
  }
  // the sole: the foot's outline, 8 mm proud of it, pinched in under the arch; flat-sided, from the ground to Y0
  const ring = [];
  for (const x of xs) ring.push([x, W(x) + 0.008 - 0.012 * sm(0.06, -0.01, x) * sm(-0.09, -0.03, x)]);
  ring[0][0] += 0.008;
  const order = [...ring.map(([x, z]) => [x, z]), [X0 - 0.008, 0], ...ring.slice().reverse().map(([x, z]) => [x, -z]), [X1 + 0.012, 0]];
  const cz = [0.07, 0], V2 = ([x, z], y) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < order.length; i++) {
    const p = order[i], q = order[(i + 1) % order.length], out = new THREE.Vector3(q[1] - p[1], 0, p[0] - q[0]);
    if (out.x * ((p[0] + q[0]) / 2 - cz[0]) + out.z * ((p[1] + q[1]) / 2 - cz[1]) < 0) out.negate();
    bld.quad(V2(p, 0), V2(q, 0), V2(q, Y0), V2(p, Y0), 0.38, out);
    bld.tri(V2(cz, Y0), V2(p, Y0), V2(q, Y0), 0.45, new THREE.Vector3(0, 1, 0));
    bld.tri(V2(cz, 0), V2(p, 0), V2(q, 0), 0.3, new THREE.Vector3(0, -1, 0));
  }
  // the shaft: oval rings straight up from inside the heel, its back in line with the heel's, flaring a little
  const n = 14, ys = [0.07, 0.14, 0.22, 0.3, 0.38, 0.44, 0.47], CX = X0 + 0.074;
  const rings = ys.map((y) => {
    const f = (y - 0.07) / 0.4, ax = 0.072 + 0.008 * f, az = 0.066 + 0.012 * f, out = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; out.push(new THREE.Vector3(CX + 0.004 * f + ax * Math.cos(a), y, az * Math.sin(a))); }
    return out;
  });
  for (let i = 0; i < ys.length - 1; i++) {
    const c = new THREE.Vector3(CX, (ys[i] + ys[i + 1]) / 2, 0), tn = i >= ys.length - 2 ? 0.82 : 1;
    for (let k = 0; k < n; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % n], cc = rings[i + 1][(k + 1) % n], d = rings[i + 1][k];
      bld.quad(a, b, cc, d, tn, a.clone().add(cc).multiplyScalar(0.5).sub(c));
    }
  }
  const bot = rings[0], bc = new THREE.Vector3(CX, ys[0], 0);
  for (let k = 0; k < n; k++) bld.tri(bc, bot[k], bot[(k + 1) % n], 0.5, new THREE.Vector3(0, -1, 0));
  // the opening: a lip turning in, then a dark floor a little way down inside
  const top = rings[rings.length - 1], tc = new THREE.Vector3(CX + 0.004, ys[ys.length - 1], 0);
  const inner = top.map((p) => p.clone().lerp(tc, 0.14).add(new THREE.Vector3(0, -0.025, 0)));
  for (let k = 0; k < n; k++) {
    const a = top[k], b = top[(k + 1) % n], a2 = inner[k], b2 = inner[(k + 1) % n];
    bld.quad(a, b, b2, a2, 0.5, tc.clone().sub(a.clone().add(b).multiplyScalar(0.5)).setY(0.01));
    bld.tri(tc.clone().setY(tc.y - 0.025), a2, b2, 0.2, new THREE.Vector3(0, 1, 0));
  }
  return bld.geometry();
}

// ---- scrap and debris ----
// A sheet of corrugated metal, x from -0.5 to 0.5 and z from -0.5 to 0.5, ribs running along x (7 of them),
// thickness 0.01; `bend` folds the end past x = 0.1 up by that many radians (0: flat). Top and underside are
// separate faces with closed edges, so it reads as a thin sheet from either side.
export function corrugatedGeometry(bend = 0, ribs = 7) {
  const bld = new Builder(), nz = ribs * 6, amp = 0.012, T = 0.008;
  const P = (x, z, up) => {
    let y = amp * Math.sin((z + 0.5) * ribs * Math.PI * 2) + (up ? T / 2 : -T / 2), xx = x;
    if (bend && x > 0.1) { const d = x - 0.1; xx = 0.1 + d * Math.cos(bend) - y * Math.sin(bend); y = d * Math.sin(bend) + y * Math.cos(bend); }
    return new THREE.Vector3(xx, y, z);
  };
  const xs = bend ? [-0.5, 0.1, 0.5] : [-0.5, 0.5], UPV = new THREE.Vector3(0, 1, 0);
  const up = (x) => (bend && x > 0.1 ? new THREE.Vector3(-Math.sin(bend), Math.cos(bend), 0) : UPV);
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < nz; k++) {
    const z0 = -0.5 + k / nz, z1 = -0.5 + (k + 1) / nz, xm = (xs[i] + xs[i + 1]) / 2, tn = 0.86 + 0.14 * Math.cos(((k + 0.5) / nz) * ribs * Math.PI * 2 - Math.PI / 2) ** 2;
    bld.quad(P(xs[i], z0, 1), P(xs[i + 1], z0, 1), P(xs[i + 1], z1, 1), P(xs[i], z1, 1), tn, up(xm));
    bld.quad(P(xs[i], z0, 0), P(xs[i + 1], z0, 0), P(xs[i + 1], z1, 0), P(xs[i], z1, 0), 0.7, up(xm).clone().negate());
  }
  for (const [z, s] of [[-0.5, -1], [0.5, 1]]) for (let i = 0; i < xs.length - 1; i++)   // side edges
    bld.quad(P(xs[i], z, 1), P(xs[i + 1], z, 1), P(xs[i + 1], z, 0), P(xs[i], z, 0), 0.8, new THREE.Vector3(0, 0, s));
  for (const [x, s] of [[-0.5, -1], [0.5, 1]]) for (let k = 0; k < nz; k++) {   // end edges
    const z0 = -0.5 + k / nz, z1 = -0.5 + (k + 1) / nz;
    const out = x > 0 && bend ? new THREE.Vector3(Math.cos(bend), Math.sin(bend), 0) : new THREE.Vector3(s, 0, 0);
    bld.quad(P(x, z0, 1), P(x, z1, 1), P(x, z1, 0), P(x, z0, 0), 0.8, out);
  }
  return bld.geometry();
}

// A broken branch lying along x: one tapering, gently bent limb (thick end snapped, jagged) with two or three
// twigs growing out of it. About 1.5 long; it rests on the ground (y = 0).
export function branchGeometry(seed) {
  const r = rng(seed), bld = new Builder();
  const ctrl = [];
  for (let i = 0; i <= 4; i++) ctrl.push(new THREE.Vector3(-0.75 + i * 0.375, 0, (r() - 0.5) * 0.12));
  const path = smoothPath(ctrl, 12);
  const rad = (t) => 0.09 - 0.055 * t;
  for (const p of path) p.y = rad(0) * 0.9;
  tube(bld, path, { sides: 8, radius: (t) => rad(t), tone: (t) => 0.92 + 0.08 * Math.sin(t * 9), capTone: 1.35,
    jag: (end, k) => (end === 0 ? (k < 0 ? 0.05 : ((k * 7) % 3) * 0.018) : 0) });
  const n = 2 + Math.floor(r() * 2);
  for (let j = 0; j < n; j++) {
    const t = 0.25 + (j / n) * 0.6 + r() * 0.08, i = Math.round(t * (path.length - 1)), base = path[i].clone();
    const side = j % 2 ? 1 : -1, len = 0.25 + r() * 0.25, ang = 0.5 + r() * 0.5;
    const dir = new THREE.Vector3(Math.cos(ang), 0.15 + r() * 0.2, side * Math.sin(ang)).normalize();
    const pts = [base, base.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3(0, 0, side * 0.03)), base.clone().addScaledVector(dir, len)];
    tube(bld, smoothPath(pts, 4), { sides: 5, radius: (u) => rad(t) * 0.55 * (1 - u * 0.7), tone: () => 0.95, capTone: 1.2 });
  }
  return bld.geometry();
}

// A cinder block, 0.4 x 0.2 x 0.2, two square cores going right through it (dark inside), standing on the ground.
export function cinderGeometry() {
  const bld = new Builder(), W = 0.2, H = 0.2, D = 0.1, hw = 0.065, hd = 0.055, cx = [-0.09, 0.09];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rect = (x0, x1, z0, z1, y, out, tn) => bld.quad(V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), tn, out);
  for (const [y, out, tn] of [[H, new THREE.Vector3(0, 1, 0), 1], [0, new THREE.Vector3(0, -1, 0), 0.7]]) {   // top and bottom, round the cores
    rect(-W, W, hd, D, y, out, tn); rect(-W, W, -D, -hd, y, out, tn);
    rect(-W, cx[0] - hw, -hd, hd, y, out, tn); rect(cx[0] + hw, cx[1] - hw, -hd, hd, y, out, tn); rect(cx[1] + hw, W, -hd, hd, y, out, tn);
  }
  for (const [a, b, out] of [[V(-W, 0, D), V(W, 0, D), V(0, 0, 1)], [V(W, 0, -D), V(-W, 0, -D), V(0, 0, -1)], [V(W, 0, D), V(W, 0, -D), V(1, 0, 0)], [V(-W, 0, -D), V(-W, 0, D), V(-1, 0, 0)]])
    bld.quad(a, b, b.clone().setY(H), a.clone().setY(H), 0.9, out);   // outer sides
  for (const c of cx) {   // the cores' walls, facing in
    const x0 = c - hw, x1 = c + hw;
    for (const [a, b, out] of [[V(x0, 0, hd), V(x1, 0, hd), V(0, 0, -1)], [V(x1, 0, -hd), V(x0, 0, -hd), V(0, 0, 1)], [V(x1, 0, hd), V(x1, 0, -hd), V(-1, 0, 0)], [V(x0, 0, -hd), V(x0, 0, hd), V(1, 0, 0)]])
      bld.quad(a, b, b.clone().setY(H), a.clone().setY(H), 0.45, out);
  }
  return bld.geometry();
}

// ---- cow skull horns ----
// Both horns of the lying skull in one smooth piece each: out from the poll, curving forward and up, tapering to a
// darker tip. Coloured per vertex; draw with a white material. z = +1 or -1 picks the side.
export function skullHornGeometry(z = 1, horn = 0xd8ccb0, tip = 0x8a7a62) {
  const bld = new Builder(), H = new THREE.Color(horn), T = new THREE.Color(tip);
  const path = smoothPath([new THREE.Vector3(-0.05, 0.25, 0.12 * z), new THREE.Vector3(-0.02, 0.29, 0.4 * z),
    new THREE.Vector3(0.05, 0.36, 0.6 * z), new THREE.Vector3(0.15, 0.5, 0.7 * z)], 4);
  tube(bld, path, { sides: 8, radius: (t) => 0.06 * (1 - t * 0.8), tone: (t) => (t > 0.72 ? [T.r, T.g, T.b] : [H.r, H.g, H.b]), capTone: [T.r, T.g, T.b] });
  return bld.geometry();
}
