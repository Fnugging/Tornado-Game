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
export function tube(bld, path, { sides = 6, radius = () => 0.1, tone = () => 1, capTone, jag = null, caps = [true, true] } = {}) {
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
      const out = a.clone().add(b).add(cc).add(d).multiplyScalar(0.25).sub(c);
      bld.quad(a, b, cc, d, tn, out);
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
