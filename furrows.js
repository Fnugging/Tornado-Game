// ---------- Furrowed fields ----------
// Fresh ploughed ground, ready for planting. Drawn in the World Builder like a fence: click points, and each line lays a strip of straight
// rows side by side, `gap` metres apart, centred on it. A strip is always a whole number of rows wide with a trough down either side, so
// two strips laid edge to edge (the editor snaps them) carry on the same spacing.
import * as THREE from 'three';

export const FURROW = {
  gap: .9, ridge: .17, floor: .035,   // between rows; how high the ridges stand and the troughs lie above the ground (metres)
  step: .75,                         // along a row, between the lumps in its crest
  large: 1500, longest: 2.6,          // past this many metres of row in one strip, the steps get longer (up to this), so a big field stays light to draw
  rows: 8, most: 40,                  // rows in a strip, to start with and at most
  clods: .3,                          // the chance of a loose clod at each step of a row
};
const hash = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j), hash(i + 1, j), u), m(hash(i, j + 1), hash(i + 1, j + 1), u), w); };

// Each straight stretch of a strip: where it starts, its direction, its length, and how its ends are mitred to the next (a: the start, b: the end;
// metres further along for each metre out to the side). A very sharp turn isn't mitred: the two stretches just meet
export function stretches(points) {
  const n = points.length - 1, S = [];
  for (let k = 0; k < n; k++) {
    const [x, z] = points[k], dx = points[k + 1][0] - x, dz = points[k + 1][1] - z, L = Math.hypot(dx, dz);
    if (L > 1e-6) S.push({ x, z, dx: dx / L, dz: dz / L, L, a: 0, b: 0, open: [true, true] });
  }
  const loop = S.length > 2 && Math.hypot(points[0][0] - points[n][0], points[0][1] - points[n][1]) < .01;
  for (let k = loop ? 0 : 1; k < S.length; k++) {
    const p = S[(k + S.length - 1) % S.length], q = S[k], turn = Math.atan2(p.dx * q.dz - p.dz * q.dx, p.dx * q.dx + p.dz * q.dz);
    if (Math.abs(turn) > 2.1) continue;
    q.a = Math.tan(turn / 2); p.b = -q.a; q.open[0] = p.open[1] = false;
  }
  return S;
}
// from and to, along stretch s, of the line `o` metres out to its side
function reach(s, o) {
  const from = o * s.a, to = s.L + o * s.b;
  if (to > from) return [from, to];
  const mid = clampTo((from + to) / 2, 0, s.L); return [mid, mid];   // (inside a tight corner a row runs out)
}
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
const at = (s, along, o) => [s.x + s.dx * along - s.dz * o, s.z + s.dz * along + s.dx * o];

// is (x, z) on this strip, or within `pad` metres of it?
export function onStrip(S, rows, x, z, pad = 0) {
  const half = rows * FURROW.gap / 2 + pad;
  return S.some((s) => {
    const X = x - s.x, Z = z - s.z, along = X * s.dx + Z * s.dz, o = Z * s.dx - X * s.dz;
    if (Math.abs(o) > half) return false;
    const [from, to] = reach(s, o);
    return to > from && along > from - pad && along < to + pad;
  });
}

// the tops of the rows as one line, up one and down the next: the World Builder's picture of a strip being drawn
export function rowLines(points, rows) {
  const S = stretches(points), out = [];
  for (let r = 0; r < rows; r++) {
    const o = (r + .5 - rows / 2) * FURROW.gap, row = [];
    for (const s of S) for (const along of reach(s, o)) row.push(at(s, along, o));
    if (r % 2) row.reverse();
    out.push(...row);
  }
  return out;
}

const RGB = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const TROUGH = RGB(0x513624), SIDE = RGB(0x6c4b33), CREST = RGB(0x7c583b), EDGE = RGB(0x93703f);
export function furrowGeometry({ points, rows = FURROW.rows, seed = 1 }, ground) {
  const pos = [], col = [], idx = [], S = stretches(points), W = rows * FURROW.gap;
  const nor = [], quad = (a, b, c, d, tint, k) => {   // a, b along one side, c, d along the other
    const n = pos.length / 3;
    for (const p of [a, b, c, d]) { pos.push(p[0], p[1], p[2]); nor.push(...p.n); const q = k * (.84 + .3 * noise(p[0] / 7, p[2] / 7)); col.push(tint[0] * q, tint[1] * q, tint[2] * q); }
    idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  };
  // the lines a strip is made of, from one side to the other: how far out, how high (0 the trough, 1 the crest), and which row
  const lines = [[-W / 2 - .34, -1, 0], [-W / 2, 0, 0]];
  for (let r = 0; r < rows; r++) { const o = -W / 2 + r * FURROW.gap; for (const [f, k] of [[.17, 0], [.42, 1], [.58, 1], [.83, 0]]) lines.push([o + f * FURROW.gap, k, r]); }
  lines.push([W / 2, 0, rows], [W / 2 + .34, -1, rows]);
  const step = Math.min(FURROW.longest, FURROW.step * Math.max(1, S.reduce((n, s) => n + s.L, 0) * rows / FURROW.large));
  S.forEach((s, part) => {
    const N = Math.max(1, Math.ceil(s.L / step)), grid = lines.map(([o, k, r], i) => {
      const [from, to] = reach(s, o), line = [], own = r + part * 100 + seed;
      for (let j = -1; j <= N + 1; j++) {
        const end = j < 0 ? 0 : j > N ? 1 : -1, tip = end >= 0;
        if (tip && !s.open[end]) { line.push(null); continue; }
        const first = j <= 0 && s.open[0], final = j >= N && s.open[1];
        // where a row ends, the plough was lifted: each stops a little short or long, and runs out onto the ground
        let along = from + (to - from) * clampTo(j, 0, N) / N;
        if (first) along += (hash(own, 1) - .5) * .5 - (tip ? .35 + .3 * hash(i, seed, 2) : 0);
        if (final) along -= (hash(own, 3) - .5) * .5 - (tip ? .35 + .3 * hash(i, seed, 4) : 0);
        const wob = k < 0 ? Math.sign(o) * .3 * hash(j, i, seed) : k ? (hash(j, i, seed) - .5) * .1 : (hash(j, i, seed) - .5) * .06, [x, z] = at(s, along, o + wob);
        const rise = tip || k < 0 ? -.05 : FURROW.floor + (k ? FURROW.ridge * (.78 + .36 * hash(j, i, seed + 7)) * Math.min(1, (s.open[0] ? .25 + .4 * step * Math.max(0, j) : 1), (s.open[1] ? .25 + .4 * step * Math.max(0, N - j) : 1)) : 0);
        line.push([x, ground(x, z) + rise, z]);
      }
      return line;
    });
    grid.forEach((line, i) => line.forEach((p, j) => {   // each point leans the way the soil round it does
      if (!p) return;
      const u0 = grid[i - 1]?.[j] || p, u1 = grid[i + 1]?.[j] || p, v0 = line[j - 1] || p, v1 = line[j + 1] || p;
      const U = [u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]], V = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
      const x = U[1] * V[2] - U[2] * V[1], y = U[2] * V[0] - U[0] * V[2], z = U[0] * V[1] - U[1] * V[0], l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1);
      p.n = [x / l, y / l, z / l];
    }));
    for (let i = 1; i < lines.length; i++) {
      const [, k0, r] = lines[i - 1], [, k1] = lines[i], tone = k0 < 0 || k1 < 0 ? EDGE : k0 && k1 ? CREST : k0 || k1 ? SIDE : TROUGH;
      for (let j = 1; j < grid[i].length; j++) {
        const a = grid[i - 1][j - 1], b = grid[i - 1][j], c = grid[i][j - 1], d = grid[i][j];
        if (!a || !b || !c || !d) continue;
        const ends = j === 1 || j === grid[i].length - 1;
        quad(a, b, c, d, ends && tone !== TROUGH ? EDGE : tone, (.97 + .06 * hash(i, 1, seed + part)));
        if (tone !== SIDE || hash(i, j, seed + 31) > FURROW.clods * step / FURROW.step) continue;
        const f = .3 + .4 * hash(i, j, 5), x = a[0] + (d[0] - a[0]) * f, y = a[1] + (d[1] - a[1]) * f, z = a[2] + (d[2] - a[2]) * f, h = .035 + .085 * hash(i, j, 6) ** 2, n = pos.length / 3, turn = hash(i, j, 8) * 6;
        for (let q = 0; q < 4; q++) pos.push(x + Math.cos(turn + q * 1.57) * h * (q % 2 ? 1.3 : .9), y - .02, z + Math.sin(turn + q * 1.57) * h);
        pos.push(x, y + h * 1.1, z);
        for (let q = 0; q < 4; q++) nor.push(Math.cos(turn + q * 1.57) * .8, .6, Math.sin(turn + q * 1.57) * .8);
        nor.push(0, 1, 0);
        for (let q = 0; q < 5; q++) col.push(...CREST.map((v) => v * (.85 + .3 * hash(i, j, 9))));
        for (let q = 0; q < 4; q++) idx.push(n + 4, n + (q + 1) % 4, n + q);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.userData.strip = { S, rows };
  return g;
}

// The point a line being drawn should go to near `p`, or null to leave it: edge to edge with a strip already there, or carrying it on; else,
// from the last point `from`, square to the map or to the nearest strip when it's nearly so. others: the strips there; rows: how many the new one has
export function snapFurrow(p, from, others, rows) {
  let best = 1.8, out = null, near = null, close = 60;
  for (const o of others) for (const s of stretches(o.points)) {
    const X = p[0] - s.x, Z = p[1] - s.z, along = X * s.dx + Z * s.dz, side = Z * s.dx - X * s.dz, D = (rows + (o.rows ?? FURROW.rows)) * FURROW.gap / 2;
    const gone = Math.hypot(along - clampTo(along, 0, s.L), side); if (gone < close) { close = gone; near = s; }
    if (along < -8 || along > s.L + 8) continue;
    for (const to of [-D, 0, D]) {
      let a = along;
      for (const e of [0, s.L]) if (Math.abs(along - e) < 2.2) a = e;
      if (!to && a !== 0 && a !== s.L) continue;   // (straight on only from an end of it)
      const d = Math.abs(side - to) + .2 * Math.abs(a - along);
      if (d < best) { best = d; out = at(s, a, to); }
    }
  }
  if (out || !from) return out;
  const dx = p[0] - from[0], dz = p[1] - from[1], L = Math.hypot(dx, dz), way = Math.atan2(dz, dx);
  if (L < 1) return null;
  for (const base of near ? [Math.atan2(near.dz, near.dx), 0] : [0]) {
    const a = base + Math.round((way - base) / (Math.PI / 2)) * Math.PI / 2;
    if (Math.abs(Math.atan2(Math.sin(way - a), Math.cos(way - a))) < .07) return [from[0] + Math.cos(a) * L, from[1] + Math.sin(a) * L];
  }
  return null;
}

// What's left of a strip once a round brush has gone over it: the rows are cut straight across. Null if it wasn't touched
export function cutStrip(o, x, z, r) {
  const rows = o.rows ?? FURROW.rows, half = rows * FURROW.gap / 2, runs = [[]], put = (p) => runs.at(-1).push(p);
  let hit = false;
  for (const s of stretches(o.points)) {
    const X = x - s.x, Z = z - s.z, along = X * s.dx + Z * s.dz, side = Math.abs(Z * s.dx - X * s.dz);
    const a = clampTo(along - r, 0, s.L), b = clampTo(along + r, 0, s.L), start = at(s, 0, 0), end = at(s, s.L, 0);
    if (!runs.at(-1).length) put(start);
    if (side > half + r * .5 || b <= a) { put(end); continue; }
    hit = true;
    if (a > .01) put(at(s, a, 0)); 
    runs.push([]);
    if (b < s.L - .01) { put(at(s, b, 0)); put(end); }
  }
  if (!hit) return null;
  const long = (q) => q.reduce((d, p, i) => i ? d + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0, 0), mm = (v) => Math.round(v * 1000) / 1000;
  return runs.filter((q) => q.length > 1 && long(q) >= 2).map((q) => q.filter((p, i) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) >= 1).map((p) => p.map(mm))).filter((q) => q.length > 1)
    .map((points) => ({ type: 'furrow', seed: o.seed, rows, points }));
}

// ploughed soil: crumbs of every size, dark gaps between them and pale dry ones on top, over the rows' own colours
export const furrowMat = new THREE.MeshLambertMaterial({ vertexColors: true });
furrowMat.onBeforeCompile = (s) => {
  s.vertexShader = 'varying vec3 vSoil;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil = position;');
  s.fragmentShader = `varying vec3 vSoil;
    float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y); }
  ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    vec2 at = mod(vSoil.xz, 512.) + vSoil.y * .7; float px = length(fwidth(vSoil.xz));
    float lumps = sNoise(at / .27), crumbs = sNoise(at / .095 + 40.), fine = 1. - smoothstep(.05, .22, px);   // (evened out where they'd be too small to see)
    float soil = (lumps - .5) * .5 * (1. - smoothstep(.15, .6, px)) + (crumbs - .5) * .42 * fine;
    diffuseColor.rgb *= 1. + soil;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.42, 1.36, 1.26), smoothstep(.74, .86, crumbs) * fine * .7);
    diffuseColor.rgb *= 1. - .4 * (1. - smoothstep(.12, .26, lumps)) * fine;`);
};
furrowMat.customProgramCacheKey = () => 'furrow1';
