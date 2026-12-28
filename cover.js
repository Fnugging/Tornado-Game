// What the people who fight back can't walk through, see through or throw through: buildings, trailers, trucks and trains.
// A building is kept as a grid of columns, each from its lowest standing piece to its highest, drawn up again as pieces come
// away. So a wall blocks, windows and all, but a doorway, an eave or a water tower's legs leave the way underneath open.
// makeCover(...) gives: warm (get ready), near (the solids round a spot), open (room to stand), sees (a clear line), inside, and route (a way round).
const BOXED = new Set(['mobilehome', 'semi', 'locomotive', 'freightcar']);
const REDRAW = 1500;   // ms at the least between two drawings of a building that's coming apart

export function makeCover({ THREE, structures, things, ground, skip, pond }) {
  const v = new THREE.Vector3();
  function columns(S) {
    const cell = S.name === 'fence' ? .5 : .25, R = S.radius + 1, n = Math.ceil(R * 2 / cell), x0 = S.center.x - R, z0 = S.center.z - R;
    const lo = new Float32Array(n * n).fill(1e9), hi = new Float32Array(n * n).fill(-1e9), gap = cell * .8;
    for (const pc of S.pieces) {
      if (pc.state !== 0) continue;
      const { he, p, q } = pc, a = Math.ceil(he.x * 2 / gap) || 1, b = Math.ceil(he.y * 2 / gap) || 1, c = Math.ceil(he.z * 2 / gap) || 1;
      for (let i = 0; i <= a; i++) for (let j = 0; j <= b; j++) for (let k = 0; k <= c; k++) {
        v.set(he.x * (2 * i / a - 1), he.y * (2 * j / b - 1), he.z * (2 * k / c - 1)).applyQuaternion(q).add(p);
        const x = Math.floor((v.x - x0) / cell), z = Math.floor((v.z - z0) / cell);
        if (x < 0 || z < 0 || x >= n || z >= n) continue;
        const o = z * n + x;
        if (v.y < lo[o]) lo[o] = v.y;
        if (v.y > hi[o]) hi[o] = v.y;
      }
    }
    return { x: S.center.x, z: S.center.z, R, cell, n, x0, z0, lo, hi, left: S.attached, turn: S.turn, at: performance.now() };
  }
  const drawn = new WeakMap();
  let boxed = [], listed = -1e9;   // the trailers, trucks and trains on the map, looked up twice a second
  function near(x, z, reach) {
    const out = [];
    for (const S of structures) {
      if (!S.attached || Math.hypot(S.center.x - x, S.center.z - z) > reach + S.radius) continue;
      let C = drawn.get(S);
      if (!C || (C.left !== S.attached || C.turn !== S.turn) && performance.now() - C.at > REDRAW) drawn.set(S, C = columns(S));
      out.push(C);
    }
    if (performance.now() - listed > 500) { listed = performance.now(); boxed = things.filter((g) => BOXED.has(g.userData.type)); }
    for (const g of boxed) {
      if (!g.parent || Math.hypot(g.position.x - x, g.position.z - z) > reach + 12) continue;
      if (!g.geometry.boundingBox) g.geometry.computeBoundingBox();
      const b = g.geometry.boundingBox;
      out.push({ g, b, x: g.position.x, z: g.position.z, R: Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)), c: Math.cos(g.rotation.y), s: Math.sin(g.rotation.y) });
    }
    return out;
  }
  // draws up one building that hasn't been yet, so that coming near a farm doesn't do several at once
  function warm() { const S = structures.find((o) => o.attached && !drawn.has(o)); if (S) drawn.set(S, columns(S)); }
  // is any of the solid between heights y0 and y1 at (x, z)?
  function has(C, x, z, y0, y1) {
    if (C.g) {
      const dx = x - C.g.position.x, dz = z - C.g.position.z, a = dx * C.c - dz * C.s, b = dx * C.s + dz * C.c, y = C.g.position.y;
      return a > C.b.min.x && a < C.b.max.x && b > C.b.min.z && b < C.b.max.z && y1 > y && y0 < y + C.b.max.y;
    }
    const i = Math.floor((x - C.x0) / C.cell), j = Math.floor((z - C.z0) / C.cell);
    if (i < 0 || j < 0 || i >= C.n || j >= C.n) return false;
    const o = j * C.n + i;
    return C.lo[o] < y1 && C.hi[o] > y0;
  }
  const inside = (list, x, y, z) => list.some((C) => has(C, x, z, y, y));
  function open(list, x, z, r = .25) {   // room for a man with his shoulders `r` out from the middle
    let y = null;
    for (const C of list) {
      if (Math.abs(C.x - x) > C.R + r || Math.abs(C.z - z) > C.R + r) continue;
      y ??= ground(x, z);
      if (has(C, x, z, y + .35, y + 1.75) || r && (has(C, x + r, z, y + .35, y + 1.75) || has(C, x - r, z, y + .35, y + 1.75) || has(C, x, z + r, y + .35, y + 1.75) || has(C, x, z - r, y + .35, y + 1.75))) return false;
    }
    return true;
  }
  // a clear line from a to b, as far as `len` along it
  function sees(list, ax, ay, az, bx, by, bz, len) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dz) || .01, end = Math.min(l, len);
    const by_ = list.filter((C) => { const k = Math.max(0, Math.min(end / l, ((C.x - ax) * dx + (C.z - az) * dz) / (l * l))); return Math.hypot(ax + dx * k - C.x, az + dz * k - C.z) < C.R; });
    if (by_.length) for (let s = .4; s < end; s += .2) if (inside(by_, ax + dx * s / l, ay + dy * s / l, az + dz * s / l)) return false;
    return true;
  }
  // The shortest walk from (x, z) to somewhere `goal(x, z)` likes, staying where `within(x, z)` allows: { path, found }. If there's
  // no such place, the way to the reachable spot nearest `aim`. Null if there's nowhere better than here
  const STEPS = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]], SPAN = 96;
  function survey(x, z, reach) {   // what's round here to walk round: walls, and trees, wrecks and rocks as rounds
    const list = near(x, z, reach), rounds = things.filter((o) => { const u = o.userData; return u.r >= .45 && !skip(o) && !BOXED.has(u.type) && Math.hypot(o.position.x - x, o.position.z - z) < reach + u.r; }).map((o) => [o.position.x, o.position.z, o.userData.r + .3]);
    const free = (a, b) => open(list, a, b, .32) && !rounds.some((o) => (o[0] - a) ** 2 + (o[1] - b) ** 2 < o[2] * o[2]) && !pond(a, b);
    const walk = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .3); for (let i = 1; i <= n; i++) { const s = i * l / n; if (s > .6 && !free(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; } return true; };
    return { list, free, walk };
  }
  function route(land, x, z, aim, goal, within) {
    const cost = new Int32Array(SPAN * SPAN).fill(1e9), from = new Int32Array(SPAN * SPAN).fill(-1), ok = new Int8Array(SPAN * SPAN), H = SPAN / 2, rows = [];
    const X = (o) => x + o % SPAN - H, Z = (o) => z + Math.floor(o / SPAN) - H;
    const free = (o) => (ok[o] ||= within(X(o), Z(o)) && land.free(X(o), Z(o)) ? 1 : -1) > 0;
    const put = (o, c, f) => { if (c < cost[o]) { cost[o] = c; from[o] = f; (rows[c] ??= []).push(o); } };
    const here = H * SPAN + H;
    let best = here, near_ = Math.hypot(aim.x - x, aim.z - z) - 1.5, found = false;
    put(here, 0, -1);
    search: for (let c = 0; c < rows.length; c++) for (const o of rows[c] || []) {
      if (cost[o] !== c) continue;
      if (c && (o % SPAN + Math.floor(o / SPAN)) % 2 && goal(X(o), Z(o))) { best = o; found = true; break search; }
      const d = Math.hypot(aim.x - X(o), aim.z - Z(o));
      if (d < near_) { near_ = d; best = o; }
      const i = o % SPAN, j = Math.floor(o / SPAN);
      for (const [a, b, w] of STEPS) {
        if (i + a < 0 || j + b < 0 || i + a >= SPAN || j + b >= SPAN) continue;
        const q = o + a + b * SPAN;
        if (free(q) && (w === 5 || free(o + a) && free(o + b * SPAN))) put(q, c + w, o);
      }
    }
    if (best === here) return null;
    const all = [];
    for (let o = best; o >= 0; o = from[o]) all.unshift({ x: X(o), z: Z(o) });
    const path = [];   // cut the corners that can be cut
    for (let i = 0; i < all.length - 1;) { let k = i + 1; while (k + 1 < all.length && land.walk(all[i].x, all[i].z, all[k + 1].x, all[k + 1].z)) k++; path.push(all[k]); i = k; }
    return { path, found };
  }
  return { near, open, inside, sees, survey, route, warm };
}
