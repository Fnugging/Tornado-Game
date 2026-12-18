// ---------- The old gas station: a little rural filling station by the road (placed by main.js, gasStation()) ----------
// Three destructible structures, built the same way as the ones in structures.js (lists of piece definitions in
// the object's own space: metres, y up, the front +z; kinds from PIECES in config.js; support pointing downwards):
//   gasStore   the store: a board-sided shop on a slab, a false front over the road, a display window and a door
//   gasCanopy  the roof over the pumps, on two posts on a concrete island
//   gasSign    the tall GAS sign on its pole
// The pumps, the ice freezer and the tires are one-piece things (TYPES in main.js).
import * as THREE from 'three';
import { roadNear, ROAD_HALF } from './world.js';

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const GREY = new THREE.Color(0x8a8a86);
const age = (hex, decay) => new THREE.Color(hex).lerp(GREY, decay * 0.35).getHex();

const BLUE = [0x7d97a8, 0x7590a2, 0x86a0b0, 0x6f8a9c];   // faded blue paint
const BARE = [0x8a8274, 0x948a7a, 0x7e766a];             // grey weathered boards where the paint has flaked off
const PRIMER = 0xb4b0a4;                                  // a pale undercoat showing through
const OFFWHITE = 0xc8c2b2, FRAME = 0x5e4c3c, GLASS = 0x2c2e36, CONCRETE = 0x8a8478;
const SHEETS = [0x8a8c88, 0x7e807c, 0x868884, 0x8a5a3a, 0x7a4a2a];   // galvanised roofing, some of it rusted through

// The store's size, for main.js (where the freezer and tires go against it): half width and half depth to the frame,
// and how far the boards' outer faces stand out from it
export const STORE = { hw: 3, hd: 2.5, out: 0.16, door: [0.9, 1.9] };

// ---------- The store ----------
// Horizontal boards course by course (C high) over a timber frame on a concrete slab; the front runs on up past the
// roof as a false front, wider than the walls, with a cap along its top. A display window and a glazed door in the
// front, a window in the left side; corner boards; a flat tin roof with fascia and a stovepipe. The paint is a faded
// blue, flaked back to bare grey wood in patches, most of all low down and near the corners.
export function gasStore(rng, decay = 0.4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const { hw, hd } = STORE, Y0 = 0.2, C = 0.3, NC = 10, Y1 = Y0 + NC * C, PAR = 4, YP = Y1 + PAR * C;   // walls Y0-Y1, the false front to YP
  const T = 0.06, F = 0, O = F + T;     // board thickness; the boards' inner and outer faces, out from the frame line
  const WIDE = 0.55;                    // how far the false front reaches past the side walls
  const TRIM = age(OFFWHITE, decay);
  const paint = (y, edge) => {
    const strip = 0.16 + decay * 0.3 + (y < 1 ? 0.15 : 0) + (edge ? 0.12 : 0), r = rng();
    return r < strip ? pick(BARE) : r < strip + 0.05 ? PRIMER : age(pick(BLUE), decay * 0.5);
  };
  add('base', CONCRETE, [0, Y0 / 2, 0], [2 * hw + 0.5, Y0, 2 * hd + 0.5], { name: 'base', ground: true });
  // the frame: corner posts, plates and ties at the top of the walls (the false front is braced off the roof)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const top = Y1 - 0.22;
    add('post', FRAME, [sx * (hw - 0.1), (Y0 + top) / 2, sz * (hd - 0.1)], [0.2, top - Y0, 0.2], { name: `c${sx}${sz}`, sup: ['base'], cov: ['walls'] });
  }
  for (const sx of [-1, 1]) add('beam', FRAME, [sx * (hw - 0.1), Y1 - 0.11, 0], [0.2, 0.22, 2 * hd - 0.4], { name: 'plate' + sx, sup: [`c${sx}-1`, `c${sx}1`], cov: ['roof'] });
  for (const sz of [-1, 1]) add('beam', FRAME, [0, Y1 - 0.11, sz * (hd - 0.1)], [2 * hw - 0.4, 0.22, 0.2], { name: 'tie' + sz, sup: [`c-1${sz}`, `c1${sz}`], cov: ['roof'] });

  // A wall of boards: along x (front and back) or z (the sides), its boards' middle at `fixed`, from a to b,
  // courses k0 to k1, with holes [a, b, y0, y1] left for windows and doors. Boards 1.3 to 2.5 m long, staggered.
  const wall = (along, fixed, a, b, k0, k1, holes, sup, n) => {
    for (let k = k0; k < k1; k++) {
      const ya = Y0 + k * C, yb = ya + C, tone = k % 2 ? 0.97 : 1;
      const cuts = holes.filter((h) => h[2] <= ya + 1e-6 && h[3] >= yb - 1e-6).sort((p, q) => p[0] - q[0]);
      const runs = [];
      let s = a;
      for (const h of cuts) { if (h[0] > s + 0.02) runs.push([s, h[0]]); s = Math.max(s, h[1]); }
      if (b > s + 0.02) runs.push([s, b]);
      for (const [r0, r1] of runs) {
        let u = r0, first = true;
        while (u < r1 - 1e-6) {
          let L = first && k % 2 ? 0.6 + rng() * 0.6 : 1.3 + rng() * 1.2;
          first = false;
          if (r1 - (u + L) < 0.5) L = r1 - u;
          const c = u + L / 2, edge = u - a < 0.8 || b - (u + L) < 0.8;
          add('siding', shade(paint(ya, edge), tone), along === 'x' ? [c, (ya + yb) / 2, fixed] : [fixed, (ya + yb) / 2, c],
            along === 'x' ? [L, C, T] : [T, C, L], { grp: ['walls'], sup, n });
          u += L;
        }
      }
    }
  };
  // openings, [a, b, y0, y1] along each wall (front: x; left side: z), on course lines
  const WIN = [-2.4, -0.4, Y0 + 2 * C, Y0 + 7 * C], DOOR = [...STORE.door, Y0, Y0 + 7 * C], SIDE = [-1.9, -0.7, Y0 + 4 * C, Y0 + 7 * C];
  const zf = hd + F + T / 2, xs = hw + F + T / 2;
  wall('x', zf, -(hw + O), hw + O, 0, NC, [WIN, DOOR], ['tie1'], [0, 0, 1]);
  wall('x', zf, -(hw + O + WIDE), hw + O + WIDE, NC, NC + PAR, [], ['tie1'], [0, 0, 1]);   // the false front
  wall('x', -zf, -(hw + O), hw + O, 0, NC, [], ['tie-1'], [0, 0, -1]);
  wall('z', -xs, -(hd + F), hd + F, 0, NC, [SIDE], ['plate-1'], [-1, 0, 0]);
  wall('z', xs, -(hd + F), hd + F, 0, NC, [], ['plate1'], [1, 0, 0]);
  // the false front's cap, and corner boards up the walls (the front ones over the boards' ends, closing the corners)
  add('trim', TRIM, [0, YP + 0.06, hd + O - 0.07], [2 * (hw + O + WIDE) + 0.1, 0.12, 0.24], { sup: ['tie1'], n: [0, 1, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const on = { sup: [`c${sx}${sz}`], n: [0, 0, sz] };
    add('trim', TRIM, [sx * (hw + O - 0.06), (Y0 + Y1) / 2, sz * (hd + O + 0.015)], [0.12, Y1 - Y0, 0.03], on);
    add('trim', TRIM, [sx * (hw + O + 0.015), (Y0 + Y1) / 2, sz * (hd + O + 0.03 - 0.075)], [0.03, Y1 - Y0, 0.15], { ...on, n: [sx, 0, 0] });
  }
  // An opening's frame on the front (along x) or a side (along z, `sx` its side): jambs and a head in the cut, standing
  // proud of the boards, a sill along its foot; glass in panes between mullions. Returns nothing; adds the pieces.
  const opening = (along, sx, [a, b, y0, y1], o) => {
    const at = (u, y, w) => (along === 'x' ? [u, y, hd + w] : [sx * (hw + w), y, u]);
    const sz = (lu, ly, lw) => (along === 'x' ? [lu, ly, lw] : [lw, ly, lu]);
    const n = along === 'x' ? [0, 0, 1] : [sx, 0, 0], on = { sup: [along === 'x' ? 'tie1' : 'plate' + sx], n };
    const J = 0.1, W0 = F, W1 = O + 0.04;   // jamb width; the frame from the boards' inner face to 4 cm proud of them
    for (const u of [a + J / 2, b - J / 2]) add('trim', TRIM, at(u, (y0 + y1) / 2, (W0 + W1) / 2), sz(J, y1 - y0, W1 - W0), on);
    add('trim', TRIM, at((a + b) / 2, y1 - J / 2, (W0 + W1) / 2), sz(b - a - 2 * J, J, W1 - W0), on);
    if (o.door) return { a: a + J, b: b - J, y0, y1: y1 - J, at, sz, on };
    add('trim', TRIM, at((a + b) / 2, y0 + 0.04, (W0 + W1 + 0.1) / 2), sz(b - a - 2 * J, 0.08, W1 + 0.1 - W0), on);   // the sill
    const ga = a + J, gb = b - J, gy0 = y0 + 0.08, gy1 = y1 - J, M = 0.08, panes = o.panes || 1, pw = (gb - ga - (panes - 1) * M) / panes;
    for (let i = 0; i < panes; i++) {
      const p0 = ga + i * (pw + M);
      add('glass', shade(GLASS, 0.9 + rng() * 0.2), at(p0 + pw / 2, (gy0 + gy1) / 2, F + 0.02), sz(pw, gy1 - gy0, 0.02), on);
      if (i) add('trim', TRIM, at(p0 - M / 2, (gy0 + gy1) / 2, F + 0.045), sz(M, gy1 - gy0, 0.07), on);   // the mullion before it
    }
  };
  opening('x', 1, WIN, { panes: 2 });
  opening('z', -1, SIDE, {});
  // the door: a leaf in its frame, glazed in its upper half, a push plate by the latch
  const d = opening('x', 1, DOOR, { door: true }), dz = F + 0.025;
  add('door', age(shade(OFFWHITE, 0.9), decay), d.at((d.a + d.b) / 2, (d.y0 + d.y1) / 2, dz), d.sz(d.b - d.a, d.y1 - d.y0, 0.05), { ...d.on, name: 'door' });
  add('glass', GLASS, d.at((d.a + d.b) / 2, 1.62, dz + 0.025 + 0.008), d.sz(d.b - d.a - 0.24, 0.8, 0.01), { sup: ['door'], n: [0, 0, 1] });
  add('trim', 0x8a8680, d.at(d.a + 0.1, 1.05, dz + 0.025 + 0.012), d.sz(0.06, 0.24, 0.018), { sup: ['door'], n: [0, 0, 1] });

  // the roof: two deck panels on the plates and ties, from the false front's back to an overhang at the back and
  // sides; galvanised sheets on them, fascia round the edge; a stovepipe through it
  const RO = 0.4, z0 = hd + F, z1 = -(hd + RO), zl = z0 - z1, zc = (z0 + z1) / 2, RW = hw + RO;
  for (const sx of [-1, 1]) add('panel', age(0x6e5a48, decay), [sx * RW / 2, Y1 + 0.04, zc], [RW, 0.08, zl], { name: 'roof' + sx, grp: ['roof'], sup: ['plate' + sx, 'tie1', 'tie-1'], n: [0, 1, 0] });
  const nS = Math.round((2 * RW) / 0.86), sw = (2 * RW) / nS;
  for (let i = 0; i < nS; i++) {
    const x = -RW + (i + 0.5) * sw;
    add('roofsheet', age(pick(SHEETS), decay * 0.5), [x, Y1 + 0.095, zc], [sw - 0.012, 0.03, zl], { sup: [x < 0 ? 'roof-1' : 'roof1'], n: [0, 1, 0] });
  }
  add('trim', TRIM, [0, Y1 + 0.03, z1 - 0.025], [2 * RW + 0.1, 0.16, 0.05], { sup: ['roof-1', 'roof1'], n: [0, 0, -1] });
  for (const sx of [-1, 1]) add('trim', TRIM, [sx * (RW + 0.025), Y1 + 0.03, zc], [0.05, 0.16, zl], { sup: ['roof' + sx], n: [sx, 0, 0] });
  add('vent', 0x5a5450, [-1.6, Y1 + 0.11 + 0.5, -1.3], [0.09, 1, 0.09], { geo: 'cyl', name: 'pipe', sup: ['roof-1'] });
  add('vent', 0x4a4440, [-1.6, Y1 + 0.11 + 1.03, -1.3], [0.17, 0.06, 0.17], { geo: 'cyl', sup: ['pipe'] });
  return out;
}

// ---------- The pump canopy ----------
// A flat roof on two round steel posts standing on the pumps' concrete island: a beam across the posts, joists on it,
// a deck, galvanised sheets, and a deep fascia all round painted the store's faded blue with a red stripe.
export const CANOPY = { island: [4.6, 0.15, 1.3], pumps: [-0.85, 0.85] };   // the island's size, where the pumps stand on it (x)
export function gasCanopy(rng, decay = 0.4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const [iw, ih, idp] = CANOPY.island, PX = 1.95, PT = 3.75, BW = 2.2, HW = 2.6, HD = 1.9;
  add('base', CONCRETE, [0, ih / 2, 0], [iw, ih, idp], { name: 'island', ground: true });
  for (const sx of [-1, 1]) add('post', age(OFFWHITE, decay * 1.3), [sx * PX, (ih + PT) / 2, 0], [0.09, PT - ih, 0.09], { geo: 'cyl', name: 'post' + sx, sup: ['island'] });
  add('beam', FRAME, [0, PT + 0.1, 0], [2 * BW, 0.2, 0.2], { name: 'beam', sup: ['post-1', 'post1'] });
  for (const x of [-PX, 0, PX]) add('beam', FRAME, [x, PT + 0.3, 0], [0.14, 0.2, 2 * HD - 0.2], { grp: ['joists'], sup: ['beam'] });
  add('panel', age(0x6e5a48, decay), [0, PT + 0.44, 0], [2 * HW, 0.08, 2 * HD], { name: 'deck', sup: ['joists'], n: [0, 1, 0] });
  const nS = Math.round((2 * HW) / 0.86), sw = (2 * HW) / nS;
  for (let i = 0; i < nS; i++) add('roofsheet', age(pick(SHEETS), decay * 0.5), [-HW + (i + 0.5) * sw, PT + 0.495, 0], [sw - 0.012, 0.03, 2 * HD], { sup: ['deck'], n: [0, 1, 0] });
  // fascia: the front and back run past the ends, covering the sides' edges; a red stripe 4 mm off each face
  const fy = PT + 0.37, fh = 0.36, blue = age(BLUE[0], decay * 0.6), red = age(0xa8322a, decay);
  for (const sz of [-1, 1]) {
    add('trim', blue, [0, fy, sz * (HD + 0.025)], [2 * HW + 0.1, fh, 0.05], { sup: ['deck'], n: [0, 0, sz] });
    add('trim', red, [0, fy, sz * (HD + 0.05 + 0.004 + 0.006)], [2 * HW + 0.1, 0.08, 0.012], { sup: ['deck'], n: [0, 0, sz] });
  }
  for (const sx of [-1, 1]) {
    add('trim', blue, [sx * (HW + 0.025), fy, 0], [0.05, fh, 2 * HD], { sup: ['deck'], n: [sx, 0, 0] });
    add('trim', red, [sx * (HW + 0.05 + 0.004 + 0.006), fy, 0], [0.012, 0.08, 2 * HD], { sup: ['deck'], n: [sx, 0, 0] });
  }
  return out;
}

// ---------- The GAS sign ----------
// A steel pole on a concrete footing carrying a sheet-metal board in a red frame, GAS in block capitals on both faces
// (each face reads the right way round). Its top stands well above the store's false front.
export const SIGN = { top: 7.68 };
const LETTERS = {   // block capitals, h 0.9 x w 0.66, strokes s 0.16: boxes [x0, x1, y0, y1] that never overlap
  G: (w, h, s) => [[0, s, 0, h], [s, w, h - s, h], [s, w, 0, s], [w - s, w, s, h / 2], [w / 2, w - s, h / 2 - s, h / 2]],
  A: (w, h, s) => [[0, s, 0, h - s], [w - s, w, 0, h - s], [0, w, h - s, h], [s, w - s, h / 2 - s / 2, h / 2 + s / 2]],
  S: (w, h, s) => [[0, w, h - s, h], [0, s, h / 2 + s / 2, h - s], [0, w, h / 2 - s / 2, h / 2 + s / 2], [w - s, w, s, h / 2 - s / 2], [0, w, 0, s]],
};
export function gasSign(rng, decay = 0.4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const BY0 = 6.2, BH = 1.4, BW = 3, BT = 0.1, red = age(0xa8322a, decay), frame = age(0x8e2a22, decay);
  add('footing', CONCRETE, [0, 0.15, 0], [0.8, 0.3, 0.8], { name: 'foot', ground: true });
  add('post', 0x6e5a4a, [0, (0.3 + BY0 - 0.08) / 2, 0], [0.13, BY0 - 0.08 - 0.3, 0.13], { geo: 'cyl', name: 'pole', sup: ['foot'] });
  // the frame: top and bottom rails across the full width, the sides between them
  add('rail', frame, [0, BY0 - 0.04, 0], [BW + 0.16, 0.08, 0.16], { name: 'frameB', sup: ['pole'], n: [0, -1, 0] });
  add('sheet', age(0xdcd6c4, decay), [0, BY0 + BH / 2, 0], [BW, BH, BT], { name: 'board', sup: ['frameB'], n: [0, 0, 1] });
  add('rail', frame, [0, BY0 + BH + 0.04, 0], [BW + 0.16, 0.08, 0.16], { sup: ['board'], n: [0, 1, 0] });
  for (const sx of [-1, 1]) add('rail', frame, [sx * (BW / 2 + 0.04), BY0 + BH / 2, 0], [0.08, BH, 0.16], { sup: ['frameB'], n: [sx, 0, 0] });
  // GAS on each face, 4 mm off the board
  const w = 0.66, h = 0.9, s = 0.16, gap = 0.22, total = 3 * w + 2 * gap, ly = BY0 + (BH - h) / 2, LT = 0.03;
  for (const face of [1, -1]) {
    const z = face * (BT / 2 + 0.004 + LT / 2);
    'GAS'.split('').forEach((ch, i) => {
      const lx = -total / 2 + i * (w + gap);
      for (const [x0, x1, y0, y1] of LETTERS[ch](w, h, s)) {
        const x = face * (lx + (x0 + x1) / 2);   // (mirrored on the back, so it reads from there too)
        add('trim', red, [x, ly + (y0 + y1) / 2, z], [x1 - x0, y1 - y0, LT], { sup: ['board'], n: [0, 0, face] });
      }
    });
  }
  return out;
}

// ---------- Where it stands ----------
// By the highway south-east of the middle of the plains. u runs along the road (+u is south-west), v away from it
// (0 at the road's middle). at(u, v) gives the world spot; ry turns a model's front (+z) to face the road, and
// along turns a model's front to face +u.
const NEAR = roadNear(218, 258).p;
export const SITE = (() => {
  const d = [NEAR.dx, NEAR.dz];
  let n = [-NEAR.dz, NEAR.dx];
  if (n[0] * (218 - NEAR.x) + n[1] * (258 - NEAR.z) < 0) n = [-n[0], -n[1]];   // (the side the station is on)
  return { d, n, at: (u, v) => [NEAR.x + d[0] * u + n[0] * v, NEAR.z + d[1] * u + n[1] * v],
    ry: Math.atan2(-n[0], -n[1]), along: Math.atan2(d[0], d[1]),
    canopy: [0, 11.5], store: [0, 20.5], sign: [9.5, 8.5] };
})();
// The pull-off: packed gravel from the road's edge to the store, wide where it leaves the road and narrowing to the
// forecourt, oil stains under the pumps. Draped 3 cm over the flat ground, tucked 2 cm under the road's crumbling edge.
const APRON = { v0: ROAD_HALF + 0.2, v1: 24.5, wide: 13.5, narrow: 9.5, at: 14.5, step: 1 };
export const apronHalf = (v) => (v >= APRON.at ? APRON.narrow : APRON.wide + ((APRON.narrow - APRON.wide) * (v - APRON.v0)) / (APRON.at - APRON.v0));
export const onApron = (x, z, pad = 0) => {
  const dx = x - NEAR.x, dz = z - NEAR.z, u = dx * SITE.d[0] + dz * SITE.d[1], v = dx * SITE.n[0] + dz * SITE.n[1];
  return v > APRON.v0 - pad && v < APRON.v1 + pad && Math.abs(u) < apronHalf(Math.max(v, APRON.v0)) + pad;
};
export function buildPullOff(scene) {
  const pos = [], col = [], c = new THREE.Color(), LIFT = 0.03;
  const GRAVEL = [0x8a8070, 0x877d6d, 0x8c8272, 0x857b6b], OIL = 0x6e665a;
  const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  // rows across the pull-off, the same number of cells in each (narrower ones closer together); the first row
  // follows the road's edge, found from the road itself (it curves a little here)
  const COLS = 26, rows = [];
  for (let v = APRON.v0; v <= APRON.v1 + 1e-6; v += APRON.step) {
    const h = apronHalf(v), row = [];
    for (let k = 0; k <= COLS; k++) {
      const u = -h + (2 * h * k) / COLS;
      let [x, z] = SITE.at(u, v);
      if (v === APRON.v0) {
        const q = roadNear(x, z).p;
        let nx = -q.dz, nz = q.dx;
        if (nx * SITE.n[0] + nz * SITE.n[1] < 0) { nx = -nx; nz = -nz; }
        x = q.x + nx * APRON.v0; z = q.z + nz * APRON.v0;
      }
      row.push([x, LIFT, z, u]);
    }
    rows.push({ v, row });
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const A = rows[i].row, B = rows[i + 1].row, v = (rows[i].v + rows[i + 1].v) / 2;
    for (let k = 0; k < COLS; k++) {
      const u = (A[k][3] + A[k + 1][3]) / 2;
      const stain = Math.abs(v - SITE.canopy[1]) < 1.6 && Math.abs(u) < 2.6 && hash(i, k) < 0.5;
      c.setHex(stain ? OIL : GRAVEL[Math.floor(hash(k, i) * GRAVEL.length)]);
      for (const p of [A[k], B[k], A[k + 1], A[k + 1], B[k], B[k + 1]]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }
    }
  }
  // every triangle facing up
  for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t + 3] - pos[t], az = pos[t + 5] - pos[t + 2], bx = pos[t + 6] - pos[t], bz = pos[t + 8] - pos[t + 2];
    if (az * bx - ax * bz < 0) for (let j = 0; j < 3; j++) { const tmp = pos[t + 3 + j]; pos[t + 3 + j] = pos[t + 6 + j]; pos[t + 6 + j] = tmp; [col[t + 3 + j], col[t + 6 + j]] = [col[t + 6 + j], col[t + 3 + j]]; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
