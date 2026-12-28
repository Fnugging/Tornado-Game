// ---------- The Greasy Gear: a biker bar, one low storey of tightly fitted jagged stone under a short terracotta mansard roof ----------
// Placed from the World Builder as one thing ('bikerbar'). Metres, y up, the front +z, x along the building. Its walls are bays 2 m wide in two rows;
// the stones carry on from bay to bay and each belongs to the bay its middle is in, so a bay that's torn out leaves a jagged edge.
import * as THREE from 'three';
import { V, tone, blend, hash, step, soft, cloud, box, flat, rect, piece, addShape, circle, joinRoad } from './motel.js';
import { Builder, tube } from './models.js';

const W = 7, D = 5, Y0 = .1, ROW = 1.6, H = ROW * 2, TOP = Y0 + H;             // half the width and depth, the walls' foot, one row, their top
const OVER = .5, EAVE = TOP + .14, RISE = 1.2, IN = .75, RUN = Math.hypot(RISE, IN);   // the mansard: how far it hangs over, its foot, how high and how far in it goes
const DOOR = -4, WIN = 3, IRON = 0x1d1c1c, RED = 0xa3161a, BONE = 0xcfc4a8, Q = Math.PI / 2, TAU = Math.PI * 2;
const made = {};                                                               // the shapes, by name: { size, at }
const make = (name, fill, draw) => { const b = new Builder(); draw(b); made[name] = addShape('bikerbar' + name, fill, piece(b)); };
const rod = (b, pts, r, c, sides = 4) => tube(b, pts.map((p) => V(...p)), { sides, radius: () => r, tone: () => c, caps: [false, false] });
// what's left of a convex outline on the side of a line where nx * x + ny * y <= d
const cut = (poly, nx, ny, d) => {
  const out = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = p[0] * nx + p[1] * ny - d, c = q[0] * nx + q[1] * ny - d; if (a <= 0) out.push(p); if (a < 0 !== c < 0 && a !== c) { const f = a / (a - c); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } });
  return out;
};

// ---- the stone: angular blocks split to fit each other, repeating every 4 m (two bays) ----
const EARTH = [0x8a6a4c, 0x6f5540, 0xa3835c, 0x7d6652, 0x94603f, 0x5c4a3b, 0xb0946c, 0x86745f, 0x74503a], PER = 4, ROWS = 11, COLS = 8;
const CELLS = (() => {
  const at = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) at.push({ x: (i + .5 * (j % 2) + .5 + .98 * (hash(i + j * 9, 3) - .5)) * PER / COLS, y: (j + .5 + .9 * (hash(i + j * 9, 4) - .5)) * H / ROWS, w: .035 * hash(i + j * 9, 5) ** 2, id: i + j * COLS });
  const all = at.flatMap((c) => [-PER, 0, PER].map((d) => ({ ...c, x: c.x + d }))), S = 1.75;   // w: how much bigger than its neighbours; (S: wider than they're tall)
  return at.map((c) => {
    let p = [[c.x - 1.5, 0], [c.x + 1.5, 0], [c.x + 1.5, H], [c.x - 1.5, H]];
    for (const o of all) { if (o.id === c.id && Math.abs(o.x - c.x) < .01) continue; const nx = (o.x - c.x) / S ** 2, ny = o.y - c.y; if (Math.hypot(nx * S, ny) < 1.6) p = cut(p, nx, ny, ((o.x ** 2 - c.x ** 2) / S ** 2 + o.y ** 2 - c.y ** 2 + c.w - o.w) / 2); }
    return { ...c, poly: p };
  });
})();
function stone(b, poly, id) {   // one block: a chipped edge all round, and a face broken to a peak off its middle
  poly = poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .012; });
  if (poly.length < 3) return;
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length, r = Math.sqrt(Math.abs(THREE.ShapeUtils.area(poly.map((p) => new THREE.Vector2(...p)))));
  if (r < .05) return;
  const big = Math.min(1, r / .3), high = (.035 + .055 * hash(id, 6)) * big, c = blend(tone(EARTH[Math.floor(hash(id, 7) * 9)], .85 + .35 * hash(id, 8)), tone(0x57503f), .35 * hash(id, 9));
  const ring = (inset, z, k) => poly.map(([x, y], i) => { const l = Math.hypot(x - cx, y - cy) || 1, f = Math.max(.2, 1 - (inset * (k ? .6 + .9 * hash(id * 7 + i, k) : 1)) / l); return V(cx + (x - cx) * f, cy + (y - cy) * f, z * (k ? .75 + .4 * hash(id * 5 + i, k + 1) : 1)); });
  const A = ring(.003, -.01), B = ring(.017 * big + .003, high, 11), top = V(cx + r * .4 * (hash(id, 12) - .5) * 2, cy + r * .3 * 2 * (hash(id, 13) - .5), high * (1.15 + .5 * hash(id, 14)));
  poly.forEach((_, i) => { const j = (i + 1) % poly.length, out = V((A[i].x + A[j].x) / 2 - cx, (A[i].y + A[j].y) / 2 - cy, .12); b.quad(A[i], A[j], B[j], B[i], c.map((v) => v * .8), out); b.tri(B[i], B[j], top, c.map((v) => v * (.94 + .16 * hash(id + i, 15))), V(0, 0, 1)); });
}
// a bay of wall: phase 0 or 1 of the pattern, from y0 to y1; ends: 'l' / 'r' where it's cut straight at a corner; hole: [x0, y0, x1, y1] left open
const DEEP = .95, GAP = 1.12, OH = 2.36, SPLAY = Math.hypot(GAP - .62, DEEP);   // the way in: an opening as wide as the awning, its sides slanting back to a door set DEEP into the wall
const CORNER = 2 - GAP, TURN = Math.atan2(DEEP, GAP - .62), BEND = .34, ARC = BEND * TURN, IN_T = BEND * Math.tan(TURN / 2);   // how the wall bends in to it: where in its bay, how far round, how gently
const wall = (phase, y0, y1, ends = '', hole = null, turn = 0) => (b) => {   // turn: 1 or -1, the side where the wall bends in to the door (the stones there are the bend's)
  const back = -.24, deep = tone(0x3b3229), in0 = tone(0x6b5a48);
  for (const c of CELLS) for (const d of [-PER, 0, PER]) {
    const ox = d - phase * 2 - 1, x = c.x + ox;
    let p = c.poly.map(([u, v]) => [u + ox, v]);
    if (c.y < y0 || c.y >= y1) continue;
    if (ends.includes('l')) { p = cut(p, -1, 0, 1); if (x < -1 && !p.length) continue; } else if (x < -1) continue;
    if (ends.includes('r')) { p = cut(p, 1, 0, 1); if (!p.length) continue; } else if (x >= 1) continue;
    if (hole) {
      const [a, e, g, h] = hole, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
      if (turn) { if (Math.max(...xs.map((v) => v * turn)) > CORNER - ARC / 2) p = cut(p, 0, -1, -OH); }
      else if (Math.max(...xs) > a && Math.min(...xs) < g && Math.max(...ys) > e && Math.min(...ys) < h) { const w = [[a - x, 1, 0, a], [x - g, -1, 0, -g], [e - c.y, 0, 1, e], [c.y - h, 0, -1, -h]].sort((s, t) => t[0] - s[0])[0]; p = cut(p, w[1], w[2], w[3]); }
    }
    if (p.length > 2) stone(b, p, c.id);
  }
  const parts = hole ? [rect(-1, y0, Math.max(-1, hole[0]), y1), rect(Math.min(1, hole[2]), y0, 1, y1), rect(Math.max(-1, hole[0]), hole[3], Math.min(1, hole[2]), y1), rect(Math.max(-1, hole[0]), y0, Math.min(1, hole[2]), hole[1])] : [rect(-1, y0, 1, y1)];
  for (const r of parts) { const w = r[1][0] - r[0][0], h = r[2][1] - r[1][1]; if (w < .01 || h < .01) continue; box(b, deep, [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[2][1]) / 2, back / 2], [w, h, -back], '-z'); flat(b, r, in0, back, -1); }
};
const DH = 2.14, WY = [1.05, 2.45], WW = 1.8;                                  // the door's height, the window's foot and head, half its width
for (const ph of [0, 1]) { make('Lo' + ph, .9, wall(ph, 0, ROW)); make('Hi' + ph, .9, wall(ph, ROW, H)); }
for (const e of ['l', 'r']) { make('Lo' + e, .9, wall(0, 0, ROW, e)); make('Hi' + e, .9, wall(0, ROW, H, e)); }
make('InL', .8, wall(0, 0, H, 'l', [CORNER - IN_T, -.1, 1.4, OH], 1)); make('InR', .8, wall(0, 0, H, '', [-1.4, -.1, IN_T - CORNER, OH], -1)); make('Header', .8, wall(1, 0, H, '', [-1.4, -.1, 1.4, OH]));
// where the front wall turns in to the door: the wall's own stones carry on round the bend, so there's no edge. s runs along the wall from the
// front to the door, 0 at the corner; side 0 is the left one, 1 the right. Its zero is the corner
const stonesBy = (k, take, draw) => { for (const c of CELLS) for (const d of [-PER, 0, PER]) {
  let p = c.poly.map(([u, v]) => [(k ? 1 - u - CORNER + d : u - 1 - CORNER + d), v]); const xs = p.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs);
  if (!take(lo, hi)) continue; p = cut(cut(p, 0, 1, OH), 1, 0, SPLAY); if (p.length > 2) draw(p, c.id);
} };
for (const k of [0, 1]) {
  const m = k ? -1 : 1, w = SPLAY / 2;
  make('Jamb' + k, .9, (b) => {
    const at = (s, y, h) => { const a = Math.min(TURN, Math.max(0, s / BEND + TURN / 2)), e = Math.max(0, Math.abs(s) - ARC / 2), x = -IN_T + BEND * Math.sin(a) + (s < 0 ? -e : e * Math.cos(TURN)), z = -BEND + BEND * Math.cos(a) - (s < 0 ? 0 : e * Math.sin(TURN)); return V(m * (x + h * Math.sin(a)), y, z + h * Math.cos(a)); };
    const flatb = new Builder(), lines = Array.from({ length: 5 }, (_, i) => ARC * (i / 4 - .5));
    stonesBy(k, (lo, hi) => hi > -ARC / 2 && lo < ARC / 2, (p, id) => stone(flatb, p, id));
    for (let i = 0; i < flatb.pos.length; i += 9) {   // bent: each face cut along the lines where the wall turns, then wrapped round
      const c = flatb.col.slice(i, i + 3); let bits = [[0, 1, 2].map((q) => flatb.pos.slice(i + q * 3, i + q * 3 + 3))];
      for (const l of lines) bits = bits.flatMap((t) => [1, -1].map((g) => t.flatMap((A, q) => { const B = t[(q + 1) % t.length], a = (A[0] - l) * g, e = (B[0] - l) * g, r = a <= 0 ? [A] : []; if (a * e < 0) { const f = a / (a - e); r.push(A.map((v, n) => v + (B[n] - v) * f)); } return r; })).filter((t) => t.length > 2));
      const n = new THREE.Vector3().crossVectors(V(...flatb.pos.slice(i + 3, i + 6)).sub(V(...flatb.pos.slice(i, i + 3))), V(...flatb.pos.slice(i + 6, i + 9)).sub(V(...flatb.pos.slice(i, i + 3)))).normalize();
      for (const t of bits) { const q = t.map((v) => at(...v)), s = t.reduce((g, v) => g + v[0], 0) / t.length, y = t.reduce((g, v) => g + v[1], 0) / t.length, o = at(s + n.x * .05, y + n.y * .05, n.z * .05).sub(at(s, y, 0)); for (let j = 2; j < q.length; j++) b.tri(q[0], q[j - 1], q[j], c, o); }
    }
    for (let i = 0; i < 6; i++) { const s = (e) => ARC * (e / 6 - .5), A = s(i), B = s(i + 1), o = at((A + B) / 2, 0, 1).sub(at((A + B) / 2, 0, 0)); b.quad(at(A, 0, 0), at(B, 0, 0), at(B, OH, 0), at(A, OH, 0), tone(0x3b3229), o); b.quad(at(A, 0, -.15), at(B, 0, -.15), at(B, OH, -.15), at(A, OH, -.15), tone(0x6b5a48), o.negate()); }
  });
  make('Splay' + k, .9, (b) => {
    stonesBy(k, (lo, hi) => lo >= ARC / 2 && lo < SPLAY, (p, id) => stone(b, p.map(([s, y]) => [m * (s - w), y]), id));
    box(b, tone(0x3b3229), [m * IN_T / 2, OH / 2, -.08], [SPLAY - IN_T, OH, .16], '-z'); flat(b, m > 0 ? rect(IN_T - w, 0, w, OH) : rect(-w, 0, w - IN_T, OH), tone(0x6b5a48), -.16, -1);
  });
}
make('DoorWall', .7, wall(1, 0, H, '', [-.6, -.1, .6, DH + .06])); make('WinL', .6, wall(0, 0, H, '', [1 - WW, WY[0], 1.4, WY[1]])); make('WinR', .6, wall(1, 0, H, '', [-1.4, WY[0], WW - 1, WY[1]]));
// a corner: big squared blocks, long one way and then the other. Its zero is the corner itself, the building toward -x and -z
make('Quoin', .8, (b) => {
  const n = 7, h = H / n; box(b, tone(0x3b3229), [-.13, H / 2, -.13], [.54, H - .02, .54]);
  for (let i = 0; i < n; i++) {
    const [lx, lz] = i % 2 ? [.72, .44] : [.44, .72], o = .17 + .03 * hash(i, 21), c = blend(tone(EARTH[(i * 4 + 2) % 9], 1.02), tone(0x6b5f4c), .3), y = i * h, g = .006, e = .035;
    const P = (x, yy, z) => V(x, yy, z), j = (k) => .022 * (hash(i, k) - .5);
    const lo = y + g, hi = y + h - g, X = o + j(22), Z = o + j(23);
    const face = (p, top, o, k) => p.forEach((a, q) => b.tri(a, p[(q + 1) % 4], top, c.map((v) => v * (.9 + .2 * hash(i * 4 + q, k))), o));   // broken to a peak, as the stones are
    face([P(-lx, lo, Z), P(X - e, lo + e, Z), P(X - e, hi - e, Z + j(24)), P(-lx, hi, Z)], P(X - (lx + X) * (.3 + .4 * hash(i, 26)), lo + h * (.3 + .4 * hash(i, 27)), Z + .05), V(0, 0, 1), 28);
    face([P(X, lo + e, Z - e), P(X, lo, -lz), P(X, hi, -lz), P(X + j(25), hi - e, Z - e)], P(X + .05, lo + h * (.3 + .4 * hash(i, 29)), Z - (lz + Z) * (.3 + .4 * hash(i, 30))), V(1, 0, 0), 31);
    b.quad(P(X - e, lo + e, Z), P(X, lo + e, Z - e), P(X + j(25), hi - e, Z - e), P(X - e, hi - e, Z + j(24)), c.map((v) => v * 1.12), V(1, 0, 1));
    for (const [yy, s] of [[lo, -1], [hi, 1]]) { const t = c.map((v) => v * (s > 0 ? 1.05 : .6)); b.quad(P(-lx, yy, 0), P(X, yy, 0), P(X, yy, Z - e), P(-lx, yy, Z), t, V(0, s, 0)); b.quad(P(0, yy, -lz), P(X, yy, -lz), P(X, yy, 0), P(0, yy, 0), t, V(0, s, 0)); }
    b.quad(P(-lx, lo, 0), P(-lx, lo, Z), P(-lx, hi, Z), P(-lx, hi, 0), c.map((v) => v * .8), V(-1, 0, 0)); b.quad(P(0, lo, -lz), P(X, lo, -lz), P(X, hi, -lz), P(0, hi, -lz), c.map((v) => v * .8), V(0, 0, -1));
  }
});

// ---- the roof: courses of terracotta shingles with clipped corners, each its own shade, leaning back up the mansard ----
const CLAY = [0xb5562f, 0xa34a28, 0xc2683c, 0x96452b, 0xb8623f, 0x8a4630, 0xc97a4e];
const tiles = (x0, x1, seed, hip = 0) => (b) => {   // hip: 1 or -1, cut to the corner on that side (x0 is then the top edge's end)
  const n = 6, f = RUN / n, w = .25, up = V(0, RISE / RUN, -IN / RUN), out = V(0, IN / RUN, RISE / RUN), at = (u, v, l) => V(u, 0, 0).addScaledVector(up, v).addScaledVector(out, l);
  const trim = (p) => { p = cut(cut(p, -1, 0, -Math.min(x0, x1)), 1, 0, Math.max(x0, x1)); return hip ? cut(p, hip, IN / RUN, hip * x0 + IN) : p; };
  const fill = (p, l0, l1, v0, v1, t, o = out) => { p = trim(p); const q = p.map(([u, v]) => at(u, v, l0 + (l1 - l0) * (v - v0) / (v1 - v0))); for (let i = 2; i < q.length; i++) b.tri(q[0], q[i - 1], q[i], t, o); };
  fill(rect(-3, 0, 3, RUN), 0, 0, 0, RUN, tone(0x4a2a1d)); fill(rect(-3, 0, 3, RUN), -.06, -.06, 0, RUN, tone(0x4b3a2c), out.clone().negate());
  for (let j = 0; j < n; j++) for (let i = -1; i <= Math.ceil(2.6 / w); i++) {
    const u = -1 + (i + (j % 2) / 2) * w, joint = [x0, x1].some((x) => x > u + .01 && x < u + w - .01), k = joint ? hash(j, 33) : hash(i + 9 + j * 13, seed), slip = k > .93 ? -.05 : 0, v = j * f - .02 + slip, e = Math.min(RUN, v + f + .05), g = .006, c = .05;
    const t = blend(tone(CLAY[Math.floor(k * 7)], .88 + .28 * (joint ? .5 : hash(i * 3 + j, seed + 1))), tone(0x5f5a45), joint ? 0 : .45 * step(.62, .85, cloud(u * 2 + seed, j * .8)));
    const l = .044 + .012 * (joint ? .5 : hash(i + j * 5, seed + 2)), p = [[u + g + c, v], [u + w - g - c, v], [u + w - g, v + c], [u + w - g, e], [u + g, e], [u + g, v + c]];
    fill(p, l, .01, v, e, t);
    for (const [a, d] of [[0, 1], [1, 2], [5, 0]]) { const m = trim([p[a], p[d], [p[d][0], p[d][1] + .001], [p[a][0], p[a][1] + .001]]); if (m.length > 2) { const A = m[0], B = m[1]; b.quad(at(...A, l), at(...B, l), at(...B, 0), at(...A, 0), t.map((s) => s * .5), up.clone().negate()); } }
  }
};
for (const k of [0, 1]) make('Tile' + k, .5, tiles(-1, 1, 31 + k * 6));
make('HipR', .3, tiles(0, IN, 45, 1)); make('HipL', .3, tiles(0, -IN, 49, -1));
const capped = (pts) => (b) => { const [A, B] = pts.map((p) => V(...p)), n = Math.round(A.distanceTo(B) / .33); for (let i = 0; i < n; i++) { const t = tone(CLAY[(i * 3 + 1) % 7], .95 + .2 * hash(i, 55)); tube(b, [A.clone().lerp(B, i / n), A.clone().lerp(B, Math.min(1, (i + 1.12) / n))], { sides: 6, radius: (u) => .085 + .018 * (1 - u), tone: () => t, capTone: t.map((v) => v * .6) }); } };
make('HipCap', .3, capped([[0, 0, 0], [-IN, RISE, -IN]])); make('Cap', .7, capped([[-1, 0, 0], [1, 0, 0]]));

// the flat part: tar paper in strips, patched, with gravel swept into drifts; a kitchen fan and a stove pipe stand on it
for (const s of [0, 1]) make('Deck' + s, .9, (b) => {
  const l = 2 * (D + OVER - IN) - .02, n = 16, m = 3; box(b, tone(0x3a3732), [0, .05, 0], [2, .1, l], '+y');
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => V(-1 + u * 2 / m, .1, -l / 2 + v * l / n)); soft(b, P, P.map((p) => blend(tone(0x4d4943, .92 + .12 * hash(Math.floor(j / 4) + i * 7, 101 + s)), tone(0x8a7c62), .6 * step(.6, .82, cloud(p.x * .9 + s * 3, p.z * .8)))), V(0, 1, 0)); }
  box(b, tone(0x2b2926), [-.96, .106, 0], [.1, .012, l], '-y'); for (let k = 0; k < 3; k++) box(b, tone(0x35322d), [.1 * (k - 1), .104, -l / 2 + (k + .7) * l / 3.6], [1.8, .008, .07], '-y');
  const x = s ? -.2 : .25, z = s ? 2.2 : -1.4; b.quad(V(x - .5, .113, z - .4), V(x + .45, .113, z - .5), V(x + .5, .113, z + .4), V(x - .4, .113, z + .45), tone(0x25231f), V(0, 1, 0));
});
make('Knee', .4, (b) => { const h = RISE - .22, c = (k) => tone(0x6b5338, .85 + .3 * hash(k, 111)); for (const y of [.05, h - .05]) box(b, c(y * 9), [0, y, 0], [1.9, .1, .12]); for (let i = 0; i < 4; i++) box(b, c(i + 3), [-.88 + i * .5867, h / 2, 0], [.09, h - .2, .1], '+y-y'); });   // the studs that hold up the deck
make('Fan', .8, (b) => {
  const c = tone(0x8f8d86); box(b, c, [0, .35, 0], [1.1, .7, .95], '-y'); box(b, c.map((v) => v * .8), [0, .72, 0], [1.18, .05, 1.03]);
  for (let i = 0; i < 5; i++) box(b, c.map((v) => v * .45), [0, .14 + i * .11, .478], [.9, .035, .012]);
  tube(b, [V(0, .74, 0), V(0, .86, 0)], { sides: 12, radius: () => .4, tone: () => c.map((v) => v * .7), capTone: tone(0x23211f) }); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; rod(b, [[-.36 * Math.cos(a), .87, -.36 * Math.sin(a)], [.36 * Math.cos(a), .87, .36 * Math.sin(a)]], .014, c); }
  flat(b, [[-.5, .68], [-.3, .68], [-.36, .3], [-.42, .1]], tone(0x7d4a2c), .4765);
});
make('Pipe', .5, (b) => { const c = tone(0x4a4744); tube(b, [V(0, 0, 0), V(0, 1.15, 0)], { sides: 8, radius: () => .13, tone: () => c }); tube(b, [V(0, 1.24, 0), V(0, 1.4, 0)], { sides: 8, radius: (u) => .25 - .2 * u, tone: () => c.map((v) => v * 1.2), capTone: c }); for (const s of [-1, 1]) box(b, c, [s * .1, 1.2, 0], [.02, .12, .02]); });

// ---- the door: a plain sheet of black steel, scratched up; a viewing slot with a plate slid across it from the inside, and a bracket to pull ----
const steelDoor = (stuck) => (b) => {
  const w = .5, c = tone(0x232326), pale = tone(0x3a3a3d), rust = tone(0x4a3024), bright = tone(0x88888b), F = .03, h = DH - .04;
  for (const s of [-1, 1]) box(b, tone(IRON, .8), [s * .56, DH / 2 + .02, 0], [.12, DH + .1, .22]); box(b, tone(IRON, .85), [0, DH + .02, 0], [1.24, .13, .23]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) { const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => V(-w + u / 6, .02 + v * h / 12, F)); soft(b, P, P.map((p) => blend(blend(c, pale, .8 * step(.45, .8, cloud(p.x * 3.4 + 2, p.y * 2.6))), rust, .8 * step(.22, .03, p.y + .1 * hash(i, j)))), V(0, 0, 1)); }
  flat(b, rect(-w, 0, w, DH), c, -.05, -1);
  // scratches: a few long ones, a mess of short ones round the handle, and boot scuffs along the bottom
  const scratch = (x, y, a, l, t, k) => { const dx = Math.cos(a) * l / 2, dy = Math.sin(a) * l / 2, nx = -Math.sin(a) * t, ny = Math.cos(a) * t, z = F + .003; b.quad(V(x - dx, y - dy, z), V(x + nx, y + ny, z), V(x + dx, y + dy, z), V(x - nx, y - ny, z), blend(pale, bright, k), V(0, 0, 1)); };
  for (let i = 0; i < 15; i++) scratch(.72 * (hash(i, 201) - .5), .35 + 1.6 * hash(i, 202), .5 + 2.2 * (hash(i, 203) - .5), .1 + .26 * hash(i, 204), .0022 + .002 * hash(i, 205), .3 + .7 * hash(i, 206));
  for (let i = 0; i < 12; i++) scratch(.27 + .16 * (hash(i, 207) - .5), 1.0 + .5 * (hash(i, 208) - .5), 1.2 + 1.2 * (hash(i, 209) - .5), .04 + .08 * hash(i, 210), .002, .5 + .5 * hash(i, 211));
  for (let i = 0; i < 12; i++) scratch(.7 * (hash(i, 212) - .5), .1 + .24 * hash(i, 213), .5 * (hash(i, 214) - .5), .05 + .13 * hash(i, 215), .003 + .003 * hash(i, 216), .2 + .5 * hash(i, 217));
  // the slot: a welded frame, the dark behind it, and the plate that shuts it, not quite home
  const sy = 1.62, sw = .19, sh = .065, rim = tone(0x4a4a4e);
  for (const s of [-1, 1]) { box(b, rim, [0, sy + s * (sh + .0125), F + .016], [2 * sw + .05, .025, .036], '-z'); box(b, rim.map((v) => v * .9), [s * (sw + .0125), sy, F + .016], [.025, 2 * sh, .036], '-z'); }
  flat(b, rect(-sw, sy - sh, sw, sy + sh), tone(0x040404), F + .003);
  box(b, tone(0x67676b), [.012, sy, F + .009], [2 * sw - .024, 2 * sh - .006, .01], '-z');
  for (let i = 0; i < 7; i++) { const x = -.13 + .045 * i, l = .03 + .05 * hash(i, 220), y = sy + .08 * (hash(i, 221) - .5); b.quad(V(x, y, F + .0175), V(x + l, y + .003, F + .0175), V(x + l, y + .006, F + .0175), V(x, y + .004, F + .0175), bright, V(0, 0, 1)); }
  // the handle: a square bar bent into a bracket, its feet bolted to a tall plate
  const hx = .37, hy = 1.06, st = tone(0xa6a6a8), bolt = (x, y, z, r) => tube(b, [V(x, y, z), V(x, y, z + .011)], { sides: 6, radius: () => r, tone: () => tone(0x6d6d70), capTone: tone(0x8c8c8f) });
  box(b, tone(0x5a5a5d), [hx, hy, F + .008], [.12, .44, .016], '-z'); for (const s of [-1, 1]) for (const u of [-1, 1]) bolt(hx + u * .042, hy + s * .2, F + .015, .01);
  for (const s of [-1, 1]) {
    box(b, st.map((v) => v * .8), [hx, hy + s * .15, F + .021], [.056, .056, .011], '-z');                                // a foot
    box(b, st.map((v) => v * .9), [hx, hy + s * .15, F + .051], [.026, .026, .05], '-z');                                 // the bar out from it
    b.quad(V(hx - .013, hy + s * .163, F + .076), V(hx + .013, hy + s * .163, F + .076), V(hx + .013, hy + s * .137, F + .102), V(hx - .013, hy + s * .137, F + .102), st, V(0, s, 1));   // the bend, a corner taken off
    for (const u of [-1, 1]) b.tri(V(hx + u * .013, hy + s * .163, F + .076), V(hx + u * .013, hy + s * .137, F + .102), V(hx + u * .013, hy + s * .137, F + .076), st.map((v) => v * .85), V(u, 0, 0));
  }
  box(b, st, [hx, hy, F + .089], [.026, .274, .026]);                                                                    // the grip
  for (const y of [.35, 1.05, 1.75]) rod(b, [[-.5, y, .06], [-.5, y + .16, .06]], .024, tone(IRON, .8), 6);
  if (stuck) { skullSticker(b, .14, 1.33, -.16, F); starSticker(b, -.31, 1.37, .2, F); pinupSticker(b, -.19, .93, .09, F); }
};
// ---- the stickers, all black and white: outlines filled in, one 3 mm layer over the last ----
const INK = tone(0x0c0c0d), PAPER = tone(0xe9e6dc), GREY = tone(0x8d8b85);
const sticker = (b, x, y, turn, k, F) => (pts, c, layer) => {
  const cs = Math.cos(turn) * k, sn = Math.sin(turn) * k, P = pts.map(([u, v]) => V(x + u * cs - v * sn, y + u * sn + v * cs, F + .004 + layer * .003));
  for (const f of THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(...p)), [])) b.tri(P[f[0]], P[f[1]], P[f[2]], c, V(0, 0, 1));
};
const oval = (x, y, rx, ry, n = 14, a = 0) => Array.from({ length: n }, (_, i) => { const t = i / n * TAU, u = rx * Math.cos(t), v = ry * Math.sin(t); return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; });
const flip = (p) => p.map(([x, y]) => [-x, y]).reverse();
function starSticker(b, x, y, turn, F) {
  const put = sticker(b, x, y, turn, .105, F), star = (R, r) => Array.from({ length: 10 }, (_, i) => { const a = Q + i * Math.PI / 5, q = i % 2 ? r : R; return [q * Math.cos(a), q * Math.sin(a)]; });
  put(star(1.12, .56), PAPER, 0); put(star(.86, .38), INK, 1);
}
function skullSticker(b, x, y, turn, F) {
  const put = sticker(b, x, y, turn, .13, F);
  put(oval(0, 0, 1.06, 1.06, 22), PAPER, 0); put(oval(0, 0, .97, .97, 22), INK, 1);
  put([[-.3, -.72], [.3, -.72], [.36, -.42], [.56, -.3], [.66, .02], [.62, .38], [.42, .66], [.16, .78], [-.16, .78], [-.42, .66], [-.62, .38], [-.66, .02], [-.56, -.3], [-.36, -.42]], PAPER, 2);
  const eye = [[.12, .02], [.2, -.14], [.42, -.13], [.52, .06], [.42, .24], [.2, .2]]; put(eye, INK, 3); put(flip(eye), INK, 3);
  put([[0, -.1], [-.1, -.3], [0, -.25], [.1, -.3]], INK, 3);
  put(rect(-.31, -.475, .31, -.45), INK, 3); for (let i = 0; i < 4; i++) put(rect(-.215 + i * .13, -.7, -.175 + i * .13, -.4), INK, 3);
  put([[.2, .74], [.12, .56], [.2, .5], [.14, .34], [.25, .5], [.17, .57], [.24, .72]], INK, 3);   // a crack
}
function pinupSticker(b, x, y, turn, F) {   // a rockabilly girl, head and shoulders, winking: hair in rolls under a spotted scarf
  const put = sticker(b, x, y, turn, .17, F), spot = (u, v, r, l) => put(oval(u, v, r, r, 7), PAPER, l);
  put(oval(0, 0, 1.02, 1.3, 26), PAPER, 0); put(oval(0, 0, .95, 1.23, 26), INK, 1); put(oval(0, 0, .89, 1.17, 26), PAPER, 2);
  put([[-.42, .5], [-.62, .2], [-.66, -.14], [-.56, -.44], [-.34, -.5], [.34, -.5], [.56, -.44], [.66, -.14], [.62, .2], [.42, .5]], INK, 3);   // the hair behind
  put([[-.72, -.8], [-.5, -.66], [-.24, -.58], [.24, -.58], [.5, -.66], [.72, -.8], [.44, -1.02], [0, -1.16], [-.44, -1.02]], INK, 3);   // her blouse
  put([[-.13, -.34], [-.14, -.6], [0, -.74], [.14, -.6], [.13, -.34]], PAPER, 4); for (const s of [-1, 1]) { const p = [[.14, -.58], [.38, -.6], [.2, -.84], [0, -.74]]; put(s > 0 ? p : flip(p), PAPER, 4); }   // neck and collar
  for (const [u, v] of [[-.5, -.78], [-.36, -.94], [.5, -.78], [.36, -.94], [-.12, -.98], [.12, -.98]]) spot(u, v, .035, 4);
  put([[-.38, .34], [-.4, .06], [-.3, -.22], [-.12, -.42], [0, -.46], [.12, -.42], [.3, -.22], [.4, .06], [.38, .34], [.2, .46], [-.2, .46]], PAPER, 4);   // her face
  for (const s of [-1, 1]) { put(oval(s * .27, .62, .27, .22, 12, s * -.3), INK, 4); put(oval(s * .27, .62, .13, .09, 10, s * -.3), GREY, 5); put(oval(s * .27, .62, .07, .04, 8, s * -.3), INK, 6); }   // the two rolls
  put([[-.45, .3], [-.3, .42], [0, .47], [.3, .42], [.45, .3], [.47, .44], [.3, .57], [0, .62], [-.3, .57], [-.47, .44]], INK, 5); for (let i = -3; i <= 3; i++) spot(i * .125, .52 - .012 * i * i, .032, 6);   // the scarf
  for (const s of [-1, 1]) { const p = [[0, .62], [.2, .8], [.24, .64], [.1, .56]]; put(s > 0 ? p : flip(p), PAPER, 7); const q = [[.03, .625], [.175, .755], [.205, .65], [.09, .585]]; put(s > 0 ? q : flip(q), INK, 8); }   // tied in a bow
  put([[.09, .2], [.2, .27], [.32, .22], [.2, .235]], INK, 5); put([[-.09, .21], [-.32, .24], [-.2, .3]], INK, 5);   // brows
  put([[-.32, .1], [-.2, .15], [-.08, .06], [-.2, .02]], INK, 5); put(oval(-.18, .1, .022, .022, 6), PAPER, 6); put([[-.3, .11], [-.4, .17], [-.32, .07]], INK, 5);   // one eye open
  put([[.07, .1], [.2, .03], [.33, .1], [.2, .065]], INK, 5); for (const [u, v] of [[.3, .02], [.22, -.03], [.38, .08]]) put([[u - .08, .065], [u - .04, .075], [u, v]], INK, 5);   // the other shut
  put([[-.03, -.09], [0, -.11], [.04, -.09], [0, -.085]], INK, 5);
  put([[-.13, -.21], [-.045, -.165], [0, -.185], [.045, -.165], [.13, -.21], [.05, -.29], [-.05, -.29]], INK, 5); put([[-.09, -.212], [0, -.205], [.09, -.212], [0, -.222]], PAPER, 6); put(oval(.2, -.17, .016, .016, 6), INK, 5);   // lips, and a beauty spot
}
make('Door', .9, steelDoor(true)); make('BackDoor', .9, steelDoor(false));
make('Lintel', .9, (b) => { const n = 5; for (let i = 0; i < n; i++) { const s = (i - 2) * .32, k = .05, lean = (i - 2) * .07, c = tone(EARTH[(i * 5 + 1) % 9], 1.05), z = .13 + .02 * hash(i, 61); const P = [[s - .15, 0], [s + .15, 0], [s + .15 + lean + .02, .34 + k * (i === 2 ? 1.4 : hash(i, 60))], [s - .15 + lean - .02, .34 + k * (i === 2 ? 1.4 : hash(i, 62))]];
  flat(b, P, c, z); P.forEach((p, j) => { const q = P[(j + 1) % 4]; b.quad(V(...p, 0), V(...q, 0), V(...q, z), V(...p, z), c.map((v) => v * .75), V(q[1] - p[1], p[0] - q[0], 0)); }); } });

// ---- the awning: a red canvas dome over the door with a torn white skirt, a black gear painted on the front of it ----
const AR = GAP + .03, AH = .6, gearOutline = (r, n, tooth) => Array.from({ length: n * 4 }, (_, i) => { const a = (Math.floor(i / 4) + [-.3, -.17, .17, .3][i % 4]) / n * TAU, q = i % 4 === 1 || i % 4 === 2 ? r : r * tooth; return [q * Math.cos(a), q * Math.sin(a)]; });
const gearFace = (r, n, tooth, bore) => { const P = gearOutline(r, n, tooth).map((p) => new THREE.Vector2(...p)), h = circle(r * bore, 12).map((p) => new THREE.Vector2(...p)).reverse(), all = [...P, ...h]; return THREE.ShapeUtils.triangulateShape(P, [h]).map((f) => f.map((i) => [all[i].x, all[i].y])); };
make('Awning', .4, (b) => {
  const n = 26, m = 6, red = tone(RED, 1.25), dark = tone(0x4c0c0e), white = tone(0xe6dfcf, 1.05), dirt = tone(0x8d7f66);
  const dome = (i, j, d = 0) => { const a = i / n * Math.PI, t = j / m * Q, r = (AR + d) * Math.sin(t) * (1 - .022 * Math.abs(Math.sin(a * 6.5)) * Math.sin(t)); return V(r * Math.cos(a), (AH + d) * Math.cos(t), r * Math.sin(a)); };
  const col = (p, i, j) => blend(blend(red, dark, .7 * step(.55, .85, cloud(p.x * 2.6, p.z * 3, p.y * 4)) + (i % 4 ? 0 : .3)), tone(0xc4574c), .4 * step(.7, .1, j / m) * hash(i, 71));
  const torn = new Set(['5,4', '6,4', '6,3', '19,5', '15,2']);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const I = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], P = I.map(([u, v]) => dome(u, v)), R = I.map(([u, v]) => dome(u, v, -.008)), o = P[0].clone().add(P[2]), C = P.map((p, k) => col(p, ...I[k]));
    if (torn.has(i + ',' + j)) { const k = Math.floor(hash(i, j + 72) * 4), a = [k, (k + 1) % 4, (k + 2) % 4]; b.tri(...a.map((q) => P[q]), C[k].map((v) => v * .8), o); b.tri(...a.map((q) => R[q]), dark, o.clone().negate()); continue; }
    if (j) soft(b, P, C, o); else b.tri(P[0], P[2], P[3], C[2], o);
    if (j) b.quad(...R, dark, o.clone().negate()); else b.tri(R[0], R[2], R[3], dark, o.clone().negate());
  }
  const N = 56, foot = (i) => { const h = hash(i, 74), rip = [9, 10, 23, 38, 45, 46].includes(i); return -.36 + .07 * h + (rip ? .17 : 0) + (i % 7 === 3 ? -.07 : 0); };   // where the cloth ends: frayed, with a few long rips
  const on = (a, y, d = 0) => V((AR + d + .02 * Math.sin(a * 13) * -y) * Math.cos(a), y, (AR + d + .02 * Math.sin(a * 13) * -y) * Math.sin(a)), ang = (i) => i / N * Math.PI;
  for (let i = 0; i < N; i++) {
    const a = ang(i), c = ang(i + 1), y = foot(i), z = foot(i + 1), o = V(Math.cos(a), 0, Math.sin(a)), stain = (v, k) => blend(white, dirt, Math.min(1, .75 * step(-.2, -.42, v) * (.4 + hash(k, 75)) + .4 * step(.6, .85, cloud(k * .21, v * 6))));
    for (const [d, s] of [[.004, 1], [-.004, -1]]) { const mid = -.18, P = [on(a, 0, d), on(c, 0, d), on(c, Math.max(mid, z), d), on(a, Math.max(mid, y), d)], K = [stain(0, i), stain(0, i + 1), stain(mid, i + 1), stain(mid, i)], q = s > 0 ? 1 : .55; soft(b, P, K.map((t) => t.map((v) => v * q)), o.clone().multiplyScalar(s));
      if (y < mid && z < mid) { const e = (a + c) / 2; b.tri(on(a, mid, d), on(e, mid, d), on(a, y, d), stain(y, i).map((v) => v * q), o.clone().multiplyScalar(s)); b.tri(on(e, mid, d), on(c, mid, d), on(c, z, d), stain(z, i + 1).map((v) => v * q), o.clone().multiplyScalar(s)); b.tri(on(e, mid, d), on(c, z, d), on(a, y, d), stain((y + z) / 2, i).map((v) => v * q), o.clone().multiplyScalar(s)); } }
  }
  for (const f of gearFace(.135, 9, .76, .36)) b.tri(...f.map(([x, y]) => on(Q - x / AR, y - .165, .013)), tone(0x0b0a0a), V(0, 0, 1));
  const ribs = tone(0x2a2624); rod(b, Array.from({ length: 13 }, (_, i) => [(AR - .025) * Math.cos(i / 12 * Math.PI), -.012, (AR - .025) * Math.sin(i / 12 * Math.PI)]), .013, ribs);
  for (const i of [6.5, 13, 19.5]) rod(b, [1, 2.5, 4, 6].map((j) => dome(i, j, -.03).toArray()), .012, ribs);
});

// ---- the window: black glass, and the cage bolted over it, bellied out at the foot ----
make('Pane', .6, (b) => {
  const h = WY[1] - WY[0], w = WW; flat(b, rect(-w / 2, 0, w / 2, h), 0x0c0e10, -.06); flat(b, rect(-w / 2, 0, w / 2, h), 0x0c0c0c, -.09, -1);
  for (const s of [-1, 0, 1]) box(b, tone(IRON, .9), [s * (w / 2 - .04), h / 2, -.03], [s ? .08 : .05, h, .08]); for (const y of [.04, h - .04]) box(b, tone(IRON, .9), [0, y, -.028], [w, .08, .08]);
  b.quad(V(-.75, .25, -.056), V(-.62, .25, -.056), V(-.3, 1.15, -.056), V(-.43, 1.15, -.056), tone(0x1a2024), V(0, 0, 1));
});
make('Sill', .9, (b) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * .8, c = tone(EARTH[(i * 2 + 1) % 9], 1.05); box(b, c, [x, .08 + .01 * hash(i, 81), .06], [.785, .16, .34 + .03 * hash(i, 82)]); } });
const spiral = (x, y, r, a0, turn, z, n = 11) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turn * t * TAU * 1.25, q = r * (1 - .8 * t); return [x + q * Math.cos(a), y + q * Math.sin(a), z]; });
make('Cage', .4, (b) => {   // one half; zero at the window's foot, the middle of the half
  const h = WY[1] - WY[0], lo = -.14, hi = h + .14, w = .98, c = tone(0x2b2927), lit = tone(0x55514a), F = .2, belly = (y) => F + .13 * Math.exp(-(((y - .14) / .3) ** 2)), n = 19;
  const bar = (x) => rod(b, [lo, .0, .16, .36, .62, hi - .06].map((y) => [x, y, belly(y)]), .0125, c);
  for (let i = 0; i <= n; i++) { const x = -w + .03 + i * (2 * w - .06) / n; bar(x); const y = hi - .02, z = F, s = .032; for (const q of [-1, 1]) { b.tri(V(x - s, y, z), V(x, y + .13, z), V(x, y, z + q * .016), lit, V(-1, 0, q)); b.tri(V(x + s, y, z), V(x, y + .13, z), V(x, y, z + q * .016), lit, V(1, 0, q)); } }   // spearheads
  for (const [y, t] of [[lo, .04], [.3, .03], [h - .24, .03], [hi - .05, .045]]) box(b, c, [0, y, belly(y) + .004], [2 * w, t, .05]);
  for (const s of [-1, 1]) for (const y of [lo, hi - .05]) box(b, c, [s * (w - .02), y, belly(y) / 2], [.04, .04, belly(y)]);   // back to the wall
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = .02 + i * .33; box(b, c, [s * (w - .012), y, belly(y) / 2 + .01], [.022, .022, belly(y)]); }
  // over the bars, vines: long lines swooping from side to side and crossing each other (they carry on from one half to the other), with tendrils curling
  // off every bend and small leaves between; a running row of scrolls above and below
  const Z = belly(.72) + .03;
  [[.5, .13, 0], [.5, .13, Math.PI], [.93, .13, .5], [.93, .13, Math.PI + .5], [.715, .2, 1.9]].forEach(([y, amp, turn], k) => {
    const n = 2, z = Z + .012 * (k % 3), Y = (x) => y + amp * Math.sin((x + w) / (2 * w) * n * TAU + turn), m = 24;
    rod(b, Array.from({ length: m + 1 }, (_, i) => { const x = -w + 2 * w * i / m; return [x, Y(x), z]; }), .0135, lit);
    for (let i = 0; i < 2 * n; i++) {   // at each crest and trough
      const x = -w + (((i + .5) * Math.PI - turn + 4 * TAU) % (n * TAU)) / (n * TAU) * 2 * w, v = Math.sign(Y(x) - y), s = (i + k) % 2 ? 1 : -1, r = .062 + .02 * hash(i, k + 120);
      if (Math.abs(x) < w - .16) rod(b, [[x - s * .13, Y(x - s * .13), z], ...spiral(x + s * .01, Y(x) - v * (r + .035), r, v * Q, -s * v, z, 9)], .0105, lit);
      for (const d of [-.2, .16]) { const u = x + d; if (Math.abs(u) > w - .06) continue; const q = V(u, Y(u), z + .012), e = v * (d < 0 ? -1 : 1), tip = V(u + .05, Y(u) + e * .062, z + .012); b.tri(q, V(u - .006, Y(u) + e * .04, z + .02), tip, lit, V(0, 0, 1)); b.tri(q, V(u + .042, Y(u) + e * .014, z + .02), tip, lit, V(0, 0, 1)); }
    }
  });
  for (const [y, r] of [[.085, .105], [h - .01, .085]]) for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, x = -w + .13 + i * (2 * w - .26) / 7, z = belly(y) + .03; rod(b, spiral(x, y, r, i % 2 ? Q : -Q, s, z, 8), .01, lit); }
});

// ---- the sign: gothic letters, written with a broad nib held at 40 degrees ----
const st = (l) => l.split('|').map((s) => s.trim().split(' ').map((p) => p.split(',').map(Number)));
const GLYPHS = {   // [how far to the next letter, its strokes]: x-height .62, capitals and tall letters 1
  T: [.66, st('-.02,.76 .06,.93 .3,.84 .56,.97|.1,.86 .0,.66 .0,.2 .16,.02 .34,.03 .5,.16|.3,.84 .3,.12')],
  G: [.76, st('.6,.8 .44,.95 .24,.93 .04,.76 .04,.2 .2,.02 .4,.02 .6,.16 .6,.46 .5,.54 .36,.46|.27,.92 .27,.1|.6,.46 .68,.54')],
  h: [.42, st('-.05,.98 .02,.9 .02,.09 .08,.01|.02,.44 .15,.6 .28,.5 .28,.1 .2,-.06 .1,-.14')],
  e: [.36, st('.13,.6 .02,.5 .02,.12 .12,.01 .27,.12|.13,.6 .25,.49 .2,.38 .04,.28')],
  r: [.33, st('-.05,.6 .02,.52 .02,.09 .09,.01|.02,.46 .15,.6 .25,.5')],
  a: [.4, st('.02,.5 .13,.6 .25,.5 .25,.09 .33,.01|.25,.38 .08,.31 .01,.21 .01,.11 .1,.02 .25,.14')],
  s: [.36, st('.26,.52 .14,.6 .03,.5 .05,.38 .23,.25 .24,.12 .12,.01 .0,.1')],
  y: [.42, st('-.05,.6 .02,.52 .02,.12 .11,.02 .27,.14|.22,.61 .28,.53 .28,-.02 .16,-.2 .02,-.26')],
};
const hull = (P) => { P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (L) => { const o = []; for (const p of L) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...half(P), ...half(P.reverse())]; };
const wordWidth = (t) => [...t].reduce((s, ch) => s + GLYPHS[ch][0], 0) - .08;
function script(b, text, x, y, h, c, z, fat = 0) {
  const co = Math.cos(.7), si = Math.sin(.7), a = .078 + fat, t = .014 + fat, nib = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [i * a * co - j * t * si, i * a * si + j * t * co]);
  for (const ch of text) { const [adv, strokes] = GLYPHS[ch]; for (const s of strokes) for (let i = 1; i < s.length; i++) flat(b, hull([s[i - 1], s[i]].flatMap((p) => nib.map((n) => [x + (p[0] + n[0]) * h, y + (p[1] + n[1]) * h]))), c, z); x += adv * h; }
}
const board = (b, x0, y0, x1, y1, open = '') => {   // weathered planks painted bone, in an iron frame (open: sides with no frame)
  const n = Math.round((y1 - y0) / .22), f = (y1 - y0) / n, m = Math.ceil((x1 - x0) / .35);
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const g = .006, P = [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]].map(([u, v]) => V(x0 + (x1 - x0) * u / m, y0 + (j + v) * f + (v ? -g : g), 0)), k = tone(BONE, 1.18 + .16 * hash(j, 91)); soft(b, P, P.map((p) => blend(k, tone(0x7a6547), .62 * step(.56, .84, cloud(p.x * 1.7, p.y * 4 + j * 2)))), V(0, 0, 1)); }
  box(b, tone(0x3a2f25), [(x0 + x1) / 2, (y0 + y1) / 2, -.045], [x1 - x0, y1 - y0, .08]);
  const w = .085, z = -.01, c = tone(0x1a1919); for (const [k, p, s] of [['b', [(x0 + x1) / 2, y0], [x1 - x0 + w, w, .15]], ['t', [(x0 + x1) / 2, y1], [x1 - x0 + w, w, .15]], ['l', [x0, (y0 + y1) / 2], [w, y1 - y0 - w, .144]], ['r', [x1, (y0 + y1) / 2], [w, y1 - y0 - w, .144]]]) if (!open.includes(k)) box(b, c, [...p, z], s);
};
const CAP = 1, BH = 1.62, letters = (b, t, x, y, h, red) => { const e = red ? .028 : 0; if (red) script(b, t, x, y, h, 0x080707, .012, e + .012); script(b, t, x, y, h, red ? tone(0xc21418, 1.35) : 0x0b0a0a, .02); };
const L1 = wordWidth('Greasy') * CAP + .5, L2 = wordWidth('Gear') * CAP + .5, SW = L1 + L2;   // the two halves of the board
make('Greasy', .8, (b) => { board(b, 0, 0, L1, BH, 'r'); letters(b, 'Greasy', .28, .42, CAP, true); }); make('Gear', .8, (b) => { board(b, 0, 0, L2, BH, 'l'); letters(b, 'Gear', .18, .42, CAP, true); });
const TH = .62, TW = wordWidth('The') * TH + .5; make('The', .8, (b) => { board(b, 0, 0, TW, .86, 'b'); letters(b, 'The', .27, .13, TH, false); });

// ---- inside ----
make('Pool', .7, (b) => { const w = 1.25, d = .7, wood = tone(0x4a2616); box(b, wood, [0, .72, 0], [w * 2, .2, d * 2]); box(b, 0x1f6b3f, [0, .823, 0], [w * 2 - .24, .012, d * 2 - .24]); for (const s of [-1, 1]) { box(b, tone(0x6b3a20), [0, .85, s * (d - .06)], [w * 2, .07, .12]); box(b, tone(0x6b3a20), [s * (w - .06), .85, 0], [.12, .069, d * 2 - .24]); for (const q of [-1, 1]) box(b, wood, [s * (w - .2), .31, q * (d - .18)], [.16, .62, .16]); } [0xc9281f, 0xe0b52a, 0xe8e2d2, 0x1d1d1d].forEach((c, i) => tube(b, [V(-.5 + i * .3, .83, .2 * (hash(i, 95) - .5)), V(-.5 + i * .3, .885, .2 * (hash(i, 95) - .5))], { sides: 6, radius: () => .03, tone: () => tone(c) })); });
make('Stool', .4, (b) => { const c = tone(0x55524c); rod(b, [[0, 0, 0], [0, .72, 0]], .03, c, 6); tube(b, [V(0, 0, 0), V(0, .03, 0)], { sides: 10, radius: () => .2, tone: () => c }); tube(b, [V(0, .7, 0), V(0, .79, 0)], { sides: 10, radius: () => .19, tone: () => tone(0x7a1a18), capTone: tone(0x92211e) }); });
make('Shelf', .6, (b) => { box(b, tone(0x3a2216), [0, 1, -.14], [1.9, 2, .05]); for (const y of [.95, 1.35, 1.75]) { box(b, tone(0x553420), [0, y, 0], [1.9, .04, .26]); for (let i = 0; i < 9; i++) { const x = -.82 + i * .205, h = .2 + .08 * hash(i, y * 9); box(b, tone([0x5a3a1a, 0x2f5a38, 0x8a5a22, 0xb9b2a0, 0x4a1a1a][Math.floor(hash(i, y * 7) * 5)], 1.2), [x, y + .02 + h / 2, 0], [.075, h, .075], '-y'); } } box(b, tone(0x4a2c1b), [0, .45, 0], [1.9, .9, .3]); });

// ---------- Putting it together ----------
export function bikerBar(rng, decay = .4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  // one of the shapes above, its own zero at (x, y, z), turned ry, k times as wide
  const put = (shape, kind, [x, y, z], ry = 0, k = 1, o = {}, hex = 0xffffff) => {
    const { size, at: [a, h, c] } = made[shape], cs = Math.cos(ry), sn = Math.sin(ry), u = a * k;
    add(kind, hex, [x + u * cs + c * sn, y + h, z - u * sn + c * cs], [size[0] * k, size[1], size[2]], { geo: 'bikerbar' + shape, ...(ry ? { rot: [0, ry, 0] } : {}), n: [Math.round(sn), 0, Math.round(cs)], ...o });
  };
  const wear = (k = .05) => new THREE.Color(0xffffff).lerp(new THREE.Color(0x9a9186), decay * .3).multiplyScalar(1 - k + 2 * k * rng()).getHex();
  add('base', 0x5e5042, [0, Y0 / 2 - .2, 0], [2 * W + .16, Y0 + .4, 2 * D + .16], { name: 'slab', ground: true });
  // ---- the walls: lo and hi in every bay but the door's and the window's, which are one piece each ----
  const stand = { str: 9 }, room = { grp: ['walls'] };
  const side = (nm, bays, at, ry) => { for (let i = 0; i < bays; i++) {
    const [x, z] = at(-bays + 1 + 2 * i), p = [x, Y0, z], e = i === 0 ? 'l' : i === bays - 1 ? 'r' : i % 2;
    const special = { f: { 0: 'InL', 1: 'Header', 2: 'InR', 4: 'WinL', 5: 'WinR' }, b: { 1: 'DoorWall' } }[nm]?.[i];
    if (special) put(special, 'siding', p, ry, 1, { ...room, ...stand, sup: special === 'Header' ? ['f0', 'f2'] : ['slab'], name: nm + i }, wear());
    else { put('Lo' + e, 'siding', p, ry, 1, { ...room, ...stand, sup: ['slab'], name: 'lo' + nm + i }, wear()); put('Hi' + e, 'siding', p, ry, 1, { ...room, str: 8, sup: ['lo' + nm + i], name: nm + i }, wear()); }
  } };
  side('f', 7, (u) => [u, D], 0); side('b', 7, (u) => [-u, -D], Math.PI); side('r', 5, (u) => [W, -u], Q); side('l', 5, (u) => [-W, u], -Q);
  [[W, D, 0], [W, -D, Q], [-W, -D, Math.PI], [-W, D, -Q]].forEach(([x, z, ry]) => put('Quoin', 'siding', [x, Y0, z], ry, 1, { str: 11, sup: ['slab'] }, wear()));
  // ---- the roof: ceiling boards out to the eaves, a low frame, the deck, and the shingles all round ----
  const X = W + OVER, Z = D + OVER, bx = (i) => 2 * (i - 3), wide = (i) => (i % 6 ? 2 : 2 + OVER), mid = (i) => bx(i) + (i === 0 ? -OVER / 2 : i === 6 ? OVER / 2 : 0);
  for (let i = 0; i < 7; i++) {
    add('panel', 0x5a4632, [mid(i), TOP + .06, 0], [wide(i), .12, 2 * Z], { name: 'top' + i, sup: ['f' + i, 'b' + (6 - i)], need: 1, n: [0, 1, 0] });
    for (const [s, z] of [['F', Z - 1], ['B', -Z + 1]]) put('Knee', 'beam', [i % 6 ? bx(i) : Math.sign(i - 3) * 5.75, TOP + .12, z], 0, i % 6 ? 1 : 1.4 / 1.9, { name: 'knee' + s + i, sup: ['top' + i] });
    const k = 2 * (X - IN) / 7; put('Deck' + i % 2, 'panel', [-X + IN + (i + .5) * k, EAVE + RISE - .15, 0], 0, k / 2, { name: 'deck' + i, sup: ['kneeF' + i, 'kneeB' + i], need: 1, n: [0, 1, 0] });
  }
  put('Fan', 'vent', [-3.6, EAVE + RISE - .05, -1.6], 0, 1, { sup: ['deck1'], n: [0, 1, 0] }); put('Fan', 'vent', [2.9, EAVE + RISE - .05, 1.1], Q, 1, { sup: ['deck4', 'deck5'], n: [0, 1, 0] }); put('Pipe', 'vent', [-.2, EAVE + RISE - .05, -3], 0, 1, { sup: ['deck3'], n: [0, 1, 0] });
  const over = (x) => 'top' + Math.max(0, Math.min(6, Math.round(x / 2 + 3)));
  const eaves = (nm, n, half, at, ry, sup) => {   // one side of the mansard: segments between the hips, the hips, a coping along the top, a board under the edge
    const k = 2 * (half - IN) / n, c = Math.cos(ry), s = Math.sin(ry), P = (u, y, d = 0) => { const [x, z] = at(u); return [x - d * s, y, z - d * c]; };
    for (let i = 0; i < n; i++) { const u = -half + IN + (i + .5) * k, o = { sup: [sup(u)] }; put('Tile' + i % 2, 'roofing', P(u, EAVE), ry, k / 2, { ...o, name: 'tile' + nm + i }, wear(.07)); put('Cap', 'trim', P(u, EAVE + RISE + .02, IN), ry, k / 2, { sup: ['tile' + nm + i] }, wear(.07)); }
    put('HipR', 'roofing', P(half - IN, EAVE), ry, 1, { sup: [sup(half)], name: 'hipR' + nm }, wear(.07)); put('HipL', 'roofing', P(-half + IN, EAVE), ry, 1, { sup: [sup(-half)], name: 'hipL' + nm }, wear(.07));
    for (let i = 0; i < n; i++) { const w = 2 * half / n, u = -half + (i + .5) * w; add('trim', 0x2e241c, P(u, TOP + .055, -.02), [w, .2, .05], { rot: [0, ry, 0], sup: [sup(u)] }); }
  };
  eaves('f', 7, X, (u) => [u, Z], 0, over); eaves('b', 7, X, (u) => [-u, -Z], Math.PI, (u) => over(-u)); eaves('r', 5, Z, (u) => [X, -u], Q, () => 'top6'); eaves('l', 5, Z, (u) => [-X, u], -Q, () => 'top0');
  [[X, Z, 0, 'f', 'r'], [X, -Z, Q, 'r', 'b'], [-X, -Z, Math.PI, 'b', 'l'], [-X, Z, -Q, 'l', 'f']].forEach(([x, z, ry, p, q]) => put('HipCap', 'trim', [x, EAVE + .04, z], ry, 1, { sup: ['hipR' + p, 'hipL' + q], need: 1 }, wear(.05)));
  // ---- the door and its awning, the window and its cage ----
  const dz = D - DEEP; for (const s of [-1, 1]) put('Splay' + (s > 0 ? 1 : 0), 'siding', [DOOR + s * (GAP + .62) / 2, Y0, (D + dz) / 2], -s * Math.atan2(DEEP, GAP - .62), 1, { ...room, ...stand, sup: ['slab'], name: 'splay' + s }, wear());
  for (const s of [-1, 1]) put('Jamb' + (s > 0 ? 1 : 0), 'siding', [DOOR + s * GAP, Y0, D], 0, 1, { ...room, ...stand, sup: ['slab'], name: 'jamb' + s }, wear());
  put('Door', 'door', [DOOR, Y0, dz], 0, 1, { sup: ['splay-1', 'splay1'], need: 1, str: 6 }); add('trim', IRON, [DOOR, Y0 + (DH + .085 + OH) / 2, dz - .01], [1.24, OH - DH - .085, .16], { sup: ['splay-1', 'splay1'], need: 1 });
  add('panel', 0x3a2c20, [DOOR, Y0 + OH + .05, D - .62], [2 * GAP + .1, .1, .75], { sup: ['splay-1', 'splay1'], need: 1 }); add('beam', 0x4a3424, [DOOR, Y0 + OH + .06, D - .06], [2 * GAP + .02, .2, .36], { sup: ['f0', 'f2'], need: 1 });   // the porch's ceiling, and the timber over the opening
  put('BackDoor', 'door', [-DOOR, Y0, -D + .02], Math.PI, 1, { sup: ['b1'], str: 6 }, wear(.03)); put('Lintel', 'trim', [-DOOR, Y0 + DH + .075, -D], Math.PI, 1, { sup: ['b1'], str: 6 }, wear()); add('base', 0x7d6f5c, [-DOOR, -.12, -D - .55], [1.6, .36, .95], { ground: true });
  put('Awning', 'loose', [DOOR, Y0 + DH + .36, D + .1], 0, 1, { sup: ['f1'], str: 1.2 }, wear(.03));
  const wy = Y0 + WY[0], halves = [[-1, 'f4'], [1, 'f5']];
  for (const [s, f] of halves) { put('Pane', 'glass', [WIN + s * WW / 2, wy, D - .02], 0, 1, { sup: [f] }); put('Cage', 'rail', [WIN + s * .985, wy, D + .09], 0, 1, { sup: [f], str: 5 }); }
  put('Sill', 'trim', [WIN, wy - .15, D], 0, 1, { sup: ['f4', 'f5'], str: 6 }, wear()); put('Sill', 'trim', [WIN, wy + WY[1] - WY[0] - .02, D], 0, 1, { sup: ['f4', 'f5'], str: 6 }, wear());
  // ---- the sign, on iron posts up the front of the roof ----
  const paint = wear(.02), sx = 6.9 - SW, sy = EAVE + .16, sz = Z + .24;
  for (const [i, x] of [.35, L1 - .15, L1 + .15, SW - .35].entries()) { add('rib', IRON, [sx + x, sy + BH / 2 - .1, sz - .13], [.08, BH + .1, .08], { name: 'post' + i, sup: [over(sx + x)] }); add('rib', IRON, [sx + x, sy + BH / 2 + .1, sz - .13 - .42], [.05, .05, .84], { sup: ['post' + i] }); }
  put('Greasy', 'sheet', [sx, sy, sz], 0, 1, { name: 'sign0', sup: ['post0', 'post1'], str: 3.5 }, paint); put('Gear', 'sheet', [sx + L1, sy, sz], 0, 1, { name: 'sign1', sup: ['post2', 'post3'], str: 3.5 }, paint);
  put('The', 'sheet', [sx + .12, sy + BH + .03, sz], 0, 1, { sup: ['sign0'], str: 2.5 }, wear(.02));
  // ---- the bar room, shut in until the walls are open ----
  const inside = { sup: ['slab'], cov: ['walls'], gain: 0 };
  add('furniture', 0x4a2a1a, [.4, Y0 + .53, -2.6], [7.4, 1.06, .55], { ...inside, name: 'bar' }); add('furniture', 0x7d4a2a, [.4, Y0 + 1.1, -2.55], [7.6, .07, .75], { ...inside, sup: ['bar'] });
  for (let i = 0; i < 4; i++) put('Shelf', 'furniture', [-2.45 + i * 1.9, Y0, -4.45], 0, 1, inside);
  for (let i = 0; i < 6; i++) put('Stool', 'furniture', [-2.6 + i * 1.2, Y0, -1.85 + .1 * hash(i, 96)], 0, 1, inside);
  put('Pool', 'furniture', [3.2, Y0, 1.4], .06, 1, inside);
  return out;
}

// ---------- Its parking lot ----------
// Old blacktop against the right-hand wall, as deep as the building: four spaces nose-in to the wall, a row of narrow ones for motorcycles along the
// back, and a way in on the far side that curves round to the front and widens to meet a road (SPUR: its middle; half(t): half its width).
// Placed with the bar by setOutSite() in main.js, which also lays a driveway from the mouth of it to the nearest road.
const LOT = { x0: W, x1: 19.6, z0: -D, z1: D }, TOP_Y = .045, BAY = 2 * D / 4, NOSE = 4.9, BIKES = { x: 13, n: 5, w: 1.1, deep: 2.1 };
const SPUR = Array.from({ length: 15 }, (_, i) => { const t = i / 14, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], f = (p) => c.reduce((s, k, j) => s + k * p[j], 0), g = (p) => u * u * (p[1] - p[0]) + 2 * u * t * (p[2] - p[1]) + t * t * (p[3] - p[2]);
  const X = [LOT.x1 - .5, 24.4, 27.6, 27.6], Z = [-.9, -.9, 1.6, 7.4], dx = g(X), dz = g(Z), l = Math.hypot(dx, dz); return { x: f(X), z: f(Z), nx: -dz / l, nz: dx / l, half: 2.5 + 1.65 * t * t }; });
const MOUTH = SPUR.at(-1), WALK = { x0: DOOR - 1.45, x1: 10.2, w: 1.6 };   // (WALK: the path from the lot to the door, close along the front wall)
export const LAYOUT = {
  things: Array.from({ length: 4 }, (_, i) => ['parkstone', LOT.x0 + .85, LOT.z0 + (i + .5) * BAY, Q + (hash(i, 251) - .5) * .09, TOP_Y]),   // [type, x, z, turned, height]
  covers: (x, z, pad = 0) => x > -W - .6 - pad && x < LOT.x1 + pad && z > LOT.z0 - .6 - pad && z < D + (x < WALK.x1 ? WALK.w : 0) + pad || SPUR.some((p) => Math.hypot(x - p.x, z - p.z) < p.half + pad),
  lot: LOT,
  gates: [{ at: [MOUTH.x, MOUTH.z], out: [0, 1] }],
  plain: true,   // (no yellow line down its driveway)
};
// Where there's a road to join, one strip of road runs all the way: out of the lot, round the curve and on to it (instead of the lot's own way in, see closeSpur).
export const drivewayRoute = (flat, routes) => {
  const way = joinRoad(LAYOUT, flat, routes), at = (x, z) => { const p = V(x, 0, z).applyMatrix4(flat); return [p.x, p.z]; };
  return way && [at(LOT.x1 - 2.2, SPUR[0].z), ...[0, 4, 7, 10, 12].map((i) => at(SPUR[i].x, SPUR[i].z)), ...way.slice(1)];
};
// Puts the lot's own way in out of sight under the road that takes its place.
export function closeSpur(g) {
  const p = g.attributes.position, [a, b] = g.userData.spur;
  for (let i = 0; i < p.count; i += 3) if (i >= a && i < b || [0, 1, 2].every((k) => p.getX(i + k) > LOT.x1 + .6)) for (let k = 0; k < 3; k++) p.setY(i + k, p.getY(i + k) - 1);
  for (let i = 0; i < p.count; i++) if ((i < a || i >= b) && Math.abs(p.getX(i) - LOT.x1) < .5 && p.getZ(i) < 3.9 && Math.abs(p.getZ(i) - SPUR[0].z) > SPUR[0].half - .25) p.setXY(i, Math.max(p.getX(i), LOT.x1 + .3), p.getY(i) + TOP_Y + .05);   // (the lot's crumbled edge there comes up out of the ground and under the road)
  for (let i = 0; i < p.count; i++) if ((i < a || i >= b) && p.getX(i) > 14.5 && Math.abs(p.getZ(i) - LOT.z0) < .3) p.setXYZ(i, p.getX(i), p.getX(i) > LOT.x1 - .5 ? p.getY(i) : p.getY(i) + TOP_Y + .05, LOT.z0 - .29);   // (and its back edge, where the road comes in beside it)
  p.needsUpdate = true;
}
export function lotGeometry(ground = () => 0) {
  const pos = [], col = [], tops = [0x6b6760, 0x716c64, 0x66625b, 0x77726a].map((h) => tone(h)), dirt = tone(0x7b6b56), { x0, x1, z0, z1 } = LOT;
  const lay = (x, z, y) => [x, ground(x, z) + y, z];
  const tri = (a, b, c, t) => { if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b]; for (const p of [a, b, c]) { pos.push(...p); col.push(...t); } };
  const quad = (a, b, c, d, t) => { tri(a, b, c, t); tri(a, c, d, t); };
  const nx = 16, nz = 13, rough = (i, j, k) => hash(i * 3 + j * 57, k) - .5, way = (j) => Math.abs(z0 + (z1 - z0) * j / nz - SPUR[0].z) < SPUR[0].half - .3;   // way: where the lot opens into the way in
  const at = (i, j) => { const out = i === nx && !way(j) || j === 0 || j === nz, r = out ? .45 : .22; return lay(x0 + (x1 - x0) * i / nx + (i ? rough(i, j, 1) * r : 0), z0 + (z1 - z0) * j / nz + rough(i, j, 2) * r, out ? -.05 : TOP_Y); };
  const patch = (i, j) => tops[Math.floor(hash(Math.floor(i / 3) + 40 * Math.floor(j / 3), 4) * 4)].map((v) => v * (.95 + .1 * hash(i, j)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), j === 0 || j === nz - 1 || i === nx - 1 && !(way(j) && way(j + 1)) ? dirt : patch(i, j));
  // the way in: strips across it, the outer ones crumbled
  const across = [-1, -.84, -.42, 0, .42, .84, 1], S = (i, j) => { const p = SPUR[i], u = across[j], out = Math.abs(u) === 1 || i === SPUR.length - 1, r = out ? .3 : .12, d = p.half * u + (Math.abs(u) === 1 ? Math.sign(u) * .35 : 0) + rough(i, j, 252) * r, e = i && rough(i, j, 253) * r; return lay(p.x + p.nx * d + p.nz * e, p.z + p.nz * d - p.nx * e, out && i ? -.05 : TOP_Y + .008); };
  const from = pos.length / 3;
  for (let i = 0; i < SPUR.length - 1; i++) for (let j = 0; j < 6; j++) quad(S(i, j), S(i + 1, j), S(i + 1, j + 1), S(i, j + 1), (j === 0 || j === 5 || i === SPUR.length - 2) && i ? dirt : patch(i + 17, j + 5));
  const spur = [from, pos.length / 3];
  // the path to the door: it runs out over the lot's corner, its outer edge slanting back in to the lot there
  const PN = 19, P = (i, j) => { const x = WALK.x0 + (WALK.x1 - WALK.x0) * i / PN, side = Math.max(0, x - W - .3) / (WALK.x1 - W - .3), a = x > W + .1 ? D - .95 : D + .07, b = D + WALK.w - (WALK.w + .75) * side, f = [0, .3, .62, .84, 1][j], out = j === 4 || i === 0;
    return lay(x + (i && i < PN ? rough(i, j, 261) * .16 : i ? 0 : rough(i, j, 262) * .2), a + (b - a) * f + (j ? rough(i, j, 263) * (out ? .22 : .08) : 0), out ? -.05 : TOP_Y + .007); };
  for (let i = 0; i < PN; i++) for (let j = 0; j < 4; j++) quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), j === 3 && i < PN - 1 || i === 0 ? dirt : patch(i + 31, j + 2));
  // stains, lines and cracks
  const blot = (x, z, r, q, hex, y, k) => { const c = lay(x, z, y), ring = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU, f = .7 + .5 * hash(i, k); return lay(x + Math.cos(a) * r * f, z + Math.sin(a) * q * f, y); }); ring.forEach((p, i) => tri(c, p, ring[(i + 1) % 9], tone(hex))); };
  const strip = (x, z, u, v, w, t, y) => { const l = Math.hypot(u - x, v - z), a = (v - z) / l * w / 2, c = (u - x) / l * w / 2; quad(lay(x - a, z + c, y), lay(x + a, z - c, y), lay(u + a, v - c, y), lay(u - a, v + c, y), t); };
  [[14.6, 2.6, 1.2, .8], [17.4, -.4, .8, 1.1], [24.6, .4, .9, .7]].forEach(([x, z, r, q], i) => blot(x, z, r, q, i % 2 ? 0x57534d : 0x5d5851, TOP_Y + .017, i));
  for (let i = 0; i < 4; i++) blot(x0 + 2.4 + hash(i, 254), z0 + (i + .5) * BAY + (hash(i, 255) - .5) * .5, .3 + .3 * hash(i, 256), .24 + .3 * hash(i, 257), 0x4d4943, TOP_Y + .019, i + 20);
  for (let i = 0; i < BIKES.n; i++) blot(BIKES.x + (i + .5) * BIKES.w, z0 + 1.2 + .5 * hash(i, 258), .12 + .14 * hash(i, 259), .14 + .16 * hash(i, 260), 0x4d4943, TOP_Y + .019, i + 30);
  const line = (x, z, u, v, n, i) => { for (let k = 0; k < n; k++) { const h = hash(i * 11 + k, 3), f = (t) => [x + (u - x) * t, z + (v - z) * t]; if (h > .12) strip(...f(k / n), ...f((k + 1) / n - (h > .75 ? .03 : 0)), h > .6 ? .11 : .09, tone(0xd0c9b8, .74 + .3 * h), TOP_Y + .024); } };
  for (let i = 0; i <= 4; i++) { const z = Math.max(z0 + .75, Math.min(z1 - .75, z0 + i * BAY)); line(x0 + .35, z, x0 + NOSE, z, 8, i); }
  for (let i = 0; i <= BIKES.n; i++) line(BIKES.x + i * BIKES.w, z0 + .75, BIKES.x + i * BIKES.w, z0 + .75 + BIKES.deep, 4, i + 9);
  const on = (x, z) => x > x0 + .3 && x < x1 - .9 && z > z0 + .9 && z < z1 - .9 || x > WALK.x0 + .6 && x < W && z > D + .15 && z < D + 1.15 || SPUR.some((p) => Math.hypot(x - p.x, z - p.z) < p.half * .7);
  const crack = (x, z, dir, n, k, w) => {
    for (let i = 0; i < n; i++) {
      const a = dir + (hash(k, i) - .5) * 1.5, u = x + Math.cos(a) * .55, v = z + Math.sin(a) * .55;
      if (!on(u, v)) return;
      strip(x, z, u, v, w * (1 - .6 * i / n), hash(k, i + 30) > .72 ? tone(0x6f7044) : tone(0x2d2a27), TOP_Y + .03);
      if (i === 4 && n > 8) crack(u, v, dir + (k % 2 ? 1.1 : -1.1), 5, k + 50, w * .7);
      x = u; z = v;
    }
  };
  [[8.6, 3.2, -.5], [13.2, .4, .5], [15.4, 3.6, -.6], [18.6, -1.6, .3], [25.8, 1.2, 1.2], [5.6, 5.5, 3.1], [-.4, 5.9, 3.3]].forEach(([x, z, a], i) => crack(x, z, a, 9 + i % 4, i + 3, .05));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.spur = spur;
  return g;
}
