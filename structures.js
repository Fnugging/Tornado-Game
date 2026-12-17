import * as THREE from 'three';
import { VCAP, ARC, STAVE, HOOP } from './destruct.js';

// ---------- Destructible structure definitions ----------
// Each builder returns a list of piece definitions in the object's own space
// (metres, y up, the front is +z). A piece is one box (or 8-sided cylinder):
//   name / grp  how other pieces refer to it (a name is one piece, a group is many)
//   kind        a row of KINDS in destruct.js: strength, density, sound, how it catches wind
//   sup, need   pieces holding it up: it stays while at least `need` of them stand (default 1)
//   req         pieces it can't stand without (all of them)
//   cov         pieces shielding it from the wind; it is exposed as they go
//   n           outward face normal, for "the side facing the tornado breaks first"
//   ground      held by the ground itself
// Support must point downwards (no loops): roof -> rafters -> beams -> posts -> foundation.

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const Q = Math.PI / 4, S2 = Math.SQRT1_2;
// wood the storm salvages as planks: wall planks, gable boards, doors, the leaning board, and the frame timbers
const BOARDS = new Set(['plank', 'gable', 'door', 'loose', 'post', 'dpost', 'beam', 'brace', 'rafter', 'ridge']);

// A gable end: n upright boards from `base` up to the roof's underside, which falls from `apex` over the middle
// at `k` metres per metre out. Each board stops flat where the roof meets its outer edge and carries a wedge
// (standing on it) that fills the slope to its inner edge, so the boards meet the roof with no steps or gaps
// and nothing pokes through. The board in the middle of an odd number gets a wedge each way, meeting in a peak.
// opt: hex(i), name(i), grp, sup, n (face normal), and the boards' thickness.
function gableEnd(add, n, hw, z, base, apex, k, thick, opt) {
  const bw = (2 * hw) / n, roofAt = (x) => apex - k * Math.abs(x) - 0.02;
  for (let i = 0; i < n; i++) {
    const x0 = -hw + i * bw, x1 = x0 + bw, hex = opt.hex(i), name = opt.name(i);
    const mid = x0 < -1e-6 && x1 > 1e-6, top = roofAt(mid ? Math.max(-x0, x1) : Math.max(Math.abs(x0), Math.abs(x1)));
    const h = top - base, box = h > 0.04;
    if (box) add('gable', hex, [(x0 + x1) / 2, base + h / 2, z], [bw, h, thick], { name, grp: opt.grp, sup: opt.sup, n: opt.n });
    const on = box ? { sup: [name] } : { name, sup: opt.sup };
    const wedge = (from, to) => {   // a wedge over [from, to], its upright side towards the middle
      const w = to - from, c = (from + to) / 2, right = c > 0;
      add('gable', hex, [c, Math.max(top, base) + (k * w) / 2, z], [w, k * w, thick], { geo: 'wedge', rot: [0, right ? 0 : Math.PI, 0], grp: opt.grp, n: opt.n, ...on });
    };
    if (mid) { wedge(0, x1); wedge(x0, 0); } else wedge(x0, x1);
  }
}

// A door leaf with a frame of boards on its face and X braces (or one diagonal), hung from a hinge at (hx, hz) on
// the wall's outer face (+z out). Shut, the leaf reaches `dir` (+1 or -1) along x from the hinge; `open` swings it
// out by that many radians. The frame stands on the leaf; the braces lie on the leaf inside the frame, their ends
// tucked under the frame boards (thinner than the frame, the crossing one thinner still, so no faces meet flat).
function frameDoor(add, d) {
  const { hx, hz, y0, w, h, dir, open = 0, X = true } = d, f = -dir * open, c = Math.cos(f), sn = Math.sin(f);
  const at = (lx, ly, lz) => [hx + lx * c + lz * sn, y0 + ly, hz - lx * sn + lz * c];
  const n = [sn, 0, c], on = { sup: [d.name], n };
  add('door', d.hex, at(dir * w / 2, h / 2, 0.03), [w, h, 0.06], { name: d.name, grp: d.grp, sup: d.sup, rot: [0, f, 0], n, str: d.str });
  const B = 0.12, fz = 0.06 + 0.025;
  for (const lx of [B / 2, w - B / 2]) add('trim', d.trim, at(dir * lx, h / 2, fz), [B, h, 0.05], { ...on, rot: [0, f, 0] });
  const rails = X ? [B / 2, h / 2, h - B / 2] : [B / 2, h - B / 2];
  for (const ly of rails) add('trim', d.trim, at(dir * w / 2, ly, fz), [w - 2 * B, B, 0.05], { ...on, rot: [0, f, 0] });
  const bays = X ? [[B, h / 2 - B / 2], [h / 2 + B / 2, h - B]] : [[B, h - B]];
  for (const [ya, yb] of bays) {
    const iw = w - 2 * B, ih = yb - ya, len = Math.hypot(iw, ih), ly = (ya + yb) / 2;
    add('trim', d.trim, at(dir * w / 2, ly, 0.06 + 0.0175), [len, 0.1, 0.035], { ...on, rot: [0, f, Math.atan2(ih, dir * iw)] });
    if (X) add('trim', d.trim, at(dir * w / 2, ly, 0.06 + 0.0125), [len, 0.1, 0.025], { ...on, rot: [0, f, Math.atan2(ih, -dir * iw)] });
  }
}

// A barn: board-and-batten walls on a slab, a timber frame, a gambrel-free gable roof of sheathing under four
// courses of lapped shingle sheets a side, a bent metal ridge cap, barge boards and fascia, X-braced doors and
// a loft door under a hay beam. About two in five are painted barn red with off-white trim; the rest are bare wood.
export function barn(rng, decay = 0) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const red = rng() < 0.4;
  const WOOD = red ? [0x8e3e30, 0x84392c, 0x96463a, 0x7c3a2e] : [0x8a7866, 0x7a6858, 0x968574, 0x84705c];
  const W = () => pick(WOOD);
  const roof = red ? pick([0x6a6a66, 0x605e5a, 0x5e544e]) : pick([0x6e5a4a, 0x7a5a44, 0x5e544e]);
  const FRAME = 0x5e4c3c, GLASS = 0x2c2e36, DARK = 0x2e2620;
  const TRIM = red ? 0xd2c8b4 : 0xb4a488, EDGE = red ? TRIM : shade(FRAME, 1.25);   // window frames; corner, barge and door boards
  const out = [];
  const add = (kind, hex, pos, size, o = {}) => { out.push({ kind, hex, pos, size, ...o }); };
  const SIDES = [['E', 1], ['W', -1]], ENDS = [['N', 1], ['S', -1]];
  const T = 0.16, WALL = 4.86, END = 5;   // slab top; side walls' top (under the eaves); end walls' top (the gables stand on it)

  // foundation: stays put
  add('base', 0x8a8274, [0, T / 2, 0], [8.7, T, 12.7], { name: 'base', ground: true });

  // frame: corner and middle posts, door posts, top plates, tie beams, and braces from the corner posts up to the plates
  for (const [s, X] of SIDES) {
    for (const [e, Z] of ENDS) add('post', FRAME, [X * 3.82, (T + 4.9) / 2, Z * 5.82], [0.36, 4.9 - T, 0.36], { name: `post${s}${e}`, sup: ['base'], cov: ['wall' + s, 'wall' + e] });
    add('post', FRAME, [X * 3.82, (T + 4.9) / 2, 0], [0.36, 4.9 - T, 0.36], { name: `post${s}M`, sup: ['base'], cov: ['wall' + s] });
    add('beam', FRAME, [X * 3.82, 5.05, 0], [0.32, 0.3, 12], { name: 'plate' + s, sup: [`post${s}N`, `post${s}M`, `post${s}S`], need: 2, req: ['tieN', 'tieS'], cov: ['wall' + s, 'roof' + s] });
    // from the post's inner face 1 m up to the plate's underside, at 45 degrees, against the wall boards
    for (const [e, Z] of ENDS) add('brace', FRAME, [X * 3.91, 2.95, Z * 3.69], [0.18, 3.9 * Math.SQRT2, 0.22], { rot: [-Z * Q, 0, 0], sup: [`post${s}${e}`, 'plate' + s], cov: ['wall' + s] });
  }
  for (const [e, Z] of ENDS) add('beam', FRAME, [0, 5.05, Z * 5.82], [7.32, 0.3, 0.32], { name: 'tie' + e, sup: [`postE${e}`, `postW${e}`], need: 2, cov: ['wall' + e, 'gable' + e] });
  for (const [nm, x] of [['dpL', -1.32], ['dpR', 1.32]]) add('dpost', FRAME, [x, (T + 3.7) / 2, 5.82], [0.3, 3.7 - T, 0.3], { name: nm, sup: ['base'], cov: ['doors', 'wallN'] });

  // side walls: twelve boards each with battens over the joints, and a window with a cross of glazing bars
  for (const [s, X] of SIDES) {
    for (let i = 0; i < 12; i++) add('plank', W(), [X * 4.07, (T + WALL) / 2, -5.5 + i], [0.14, WALL - T, 1], { name: `w${s}${i}`, grp: ['wall' + s, 'walls'], sup: ['plate' + s], n: [X, 0, 0] });
    const wz = -2.5, win = { sup: [`w${s}2`, `w${s}3`, `w${s}4`], n: [X, 0, 0] };
    add('glass', GLASS, [X * 4.15, 3, wz], [0.02, 1, 1.1], { name: 'win' + s, ...win });
    for (const y of [2.44, 3.56]) add('trim', TRIM, [X * 4.18, y, wz], [0.08, 0.12, 1.34], win);
    for (const z of [wz - 0.61, wz + 0.61]) add('trim', TRIM, [X * 4.18, 3, z], [0.08, 1, 0.12], win);
    add('trim', TRIM, [X * 4.18, 3, wz], [0.04, 1, 0.05], win);
    for (const k of [-1, 1]) add('trim', TRIM, [X * 4.18, 3, wz + k * 0.2875], [0.04, 0.05, 0.525], win);
    for (let i = 0; i < 11; i++) {
      const z = -5 + i, bat = { batten: true, sup: [`w${s}${i}`, `w${s}${i + 1}`], n: [X, 0, 0] }, hex = shade(W(), 0.88);
      const runs = z > wz - 0.67 && z < wz + 0.67 ? [[T, 2.38], [3.62, WALL]] : [[T, WALL]];   // (stopping at the window frame)
      for (const [ya, yb] of runs) add('trim', hex, [X * 4.16, (ya + yb) / 2, z], [0.04, yb - ya, 0.12], bat);
    }
  }
  // back wall
  for (let i = 0; i < 8; i++) add('plank', W(), [-3.5 + i, (T + END) / 2, -6.07], [1, END - T, 0.14], { name: `b${i}`, grp: ['wallS', 'walls'], sup: ['tieS'], n: [0, 0, -1], swing: true });
  for (let i = 0; i < 7; i++) add('trim', shade(W(), 0.88), [-3 + i, (T + END) / 2, -6.16], [0.12, END - T, 0.04], { batten: true, sup: [`b${i}`, `b${i + 1}`], n: [0, 0, -1] });
  // front wall around the big door, and the header over it
  for (const [sd, sx] of [['L', -1], ['R', 1]]) {
    for (let k = 0; k < 3; k++) add('plank', W(), [sx * (4 - 0.4667 - k * 0.9333), (T + END) / 2, 6.07], [0.9333, END - T, 0.14], { name: `f${sd}${k}`, grp: ['wallN', 'walls'], sup: ['tieN'], n: [0, 0, 1], swing: k === 0 });
    for (let k = 0; k < 2; k++) add('trim', shade(W(), 0.88), [sx * (4 - 0.9333 * (k + 1)), (T + END) / 2, 6.16], [0.12, END - T, 0.04], { batten: true, sup: [`f${sd}${k}`, `f${sd}${k + 1}`], n: [0, 0, 1] });
    add('plank', W(), [sx * 0.6, 4.3, 6.07], [1.2, 1.4, 0.14], { name: 'hd' + sd, grp: ['wallN', 'walls'], sup: ['tieN'], n: [0, 0, 1] });
  }
  add('trim', shade(W(), 0.88), [0, 4.3, 6.16], [0.12, 1.4, 0.04], { batten: true, sup: ['hdL', 'hdR'], n: [0, 0, 1] });
  // corner boards: an L of two boards down each corner, closing the notch where the side and end walls meet
  for (const [s, X] of SIDES) for (const [e, Z] of ENDS) {
    const y = (T + 4.78) / 2, h = 4.78 - T, sideBd = `w${s}${Z > 0 ? 11 : 0}`, endBd = Z > 0 ? `f${X > 0 ? 'R' : 'L'}0` : `b${X > 0 ? 7 : 0}`;
    add('trim', EDGE, [X * 4.17, y, Z * 5.99], [0.06, h, 0.3], { sup: [sideBd], n: [X, 0, 0] });
    add('trim', EDGE, [X * 4.02, y, Z * 6.17], [0.36, h, 0.06], { sup: [endBd], n: [0, 0, Z] });
  }
  // gables: boards up to the roof's underside, each topped with a wedge to follow its slope
  for (const [e, Z] of ENDS) gableEnd(add, 8, 4, Z * 6.07, END, 9.02, 1, 0.14, { hex: W, name: (i) => `g${e}${i}`, grp: ['gable' + e, 'walls'], sup: ['tie' + e], n: [0, 0, Z] });
  // loft opening in a frame, its door swung right open, and the hay beam over it
  const loft = { sup: ['gN3', 'gN4'], n: [0, 0, 1] };
  add('glass', DARK, [0, 6.3, 6.16], [1.1, 1, 0.04], { name: 'loft', ...loft, str: 3 });
  for (const y of [5.74, 6.86]) add('trim', EDGE, [0, y, 6.17], [1.34, 0.12, 0.06], loft);
  for (const x of [-0.61, 0.61]) add('trim', EDGE, [x, 6.3, 6.17], [0.12, 1, 0.06], loft);
  add('trim', FRAME, [0, 7.25, 6.64], [0.2, 0.2, 1], loft);
  frameDoor(add, { hx: 0.67, hz: 6.2, y0: 5.8, w: 1.1, h: 1, dir: -1, open: 2, X: false, hex: W(), trim: EDGE, name: 'loftDoor', sup: ['gN4'], str: 2.2 });
  // big doors: the left one shut, the right one swung open
  const dh = 3.6 - T;
  frameDoor(add, { hx: -1.2, hz: 6.14, y0: T, w: 1.2, h: dh, dir: 1, hex: shade(W(), red ? 1 : 0.75), trim: EDGE, name: 'doorL', grp: 'doors', sup: ['dpL'] });
  frameDoor(add, { hx: 1.2, hz: 6.14, y0: T, w: 1.2, h: dh, dir: -1, open: 1.15, hex: shade(W(), red ? 1 : 0.75), trim: EDGE, name: 'doorR', grp: 'doors', sup: ['dpR'] });

  // roof. Each slope is worked out on a plane through (±2, 7) at 45 degrees (y = 9 - |x| at v = 0):
  // u runs down the slope from there, v out of it. Rafters run up to the ridge beam; the sheathing panels meet at
  // the peak along their undersides; the shingle sheets lie in four lapped courses, each tipped up a little so its
  // lower edge rests on the course below (no two faces lie flat on each other); a bent cap covers the peak.
  const RP = (X, u, v) => [X * (2 + S2 * (u + v)), 7 + S2 * (v - u)];
  const RZ = [-5.8, -2.9, 0, 2.9, 5.8];
  add('ridge', FRAME, [0, 8.72, 0], [0.26, 0.3, 12], { name: 'ridge', sup: ['tieN', 'tieS'], cov: ['cap', 'roof'] });
  const TILT = 0.065, CL = 1.55, CT = 0.08, U0 = -2 / S2, STEP = (3.12 - U0 - CL) / 3;   // shingle courses: tilt, length, thickness
  for (const [s, X] of SIDES) {
    const nx = X * S2, ny = S2;
    const top = (2 - 0.13) / S2, low = 2 / S2;   // rafters: from the ridge beam's face (x 0.13) to the wall's inner face (x 4)
    RZ.forEach((z, k) => add('rafter', FRAME, [...RP(X, (low - top) / 2, -0.11), z], [top + low, 0.22, 0.2], {
      name: `r${s}${k}`, rot: [0, 0, -X * Q], sup: ['plate' + s], req: ['ridge'],
      cov: z > 0 ? [`roof${s}N`] : z < 0 ? [`roof${s}S`] : [`roof${s}N`, `roof${s}S`] }));
    const pTop = U0, pLow = 2.3 / S2 - 0.15;   // panels: undersides meeting at the peak; top edges out to x 4.3
    for (const [e, Z] of ENDS) {
      const raf = RZ.map((z, k) => (z * Z >= 0 ? `r${s}${k}` : null)).filter(Boolean);
      add('panel', shade(roof, 0.8), [...RP(X, (pTop + pLow) / 2, 0.075), Z * 3.15], [pLow - pTop, 0.15, 6.3], {
        name: `roof${s}${e}`, grp: ['roof', 'roof' + s], rot: [0, 0, -X * Q], sup: raf, need: 2, cov: [`sh${s}${e}`], n: [nx, ny, 0] });
      for (let j = 0; j < 4; j++) for (let c = 0; c < 2; c++) {
        const ua = U0 + j * STEP, u = ua + (CL / 2) * Math.cos(TILT) - (CT / 2) * Math.sin(TILT), v = 0.15 + (CL / 2) * Math.sin(TILT) + (CT / 2) * Math.cos(TILT);
        add('shingle', shade(roof, (j % 2 ? 1 : 0.9) * (0.95 + rng() * 0.1)), [...RP(X, u, v), Z * (1.575 + c * 3.15)], [CL, CT, 3.15], {
          grp: [`sh${s}${e}`], rot: [0, 0, -X * (Q - TILT)], sup: [`roof${s}${e}`], n: [nx, ny, 0] });
      }
      // barge board along the gable edge, its top just under the cap
      const bTop = -2 / S2 + 0.02, bLow = 3.12;
      add('trim', EDGE, [...RP(X, (bTop + bLow) / 2, 0.105), Z * 6.33], [bLow - bTop, 0.25, 0.06], { rot: [0, 0, -X * Q], sup: [`roof${s}${e}`], n: [0, 0, Z] });
    }
    add('trim', EDGE, [X * 4.325, 4.787, 0], [0.05, 0.25, 12.6], { sup: [`roof${s}N`, `roof${s}S`], n: [X, 0, 0] });   // fascia under the eave
  }
  // the cap's arms rest on the top course where they end
  let vc = 0.25;
  const armEnd = (VCAP.L - VCAP.t) * S2;
  for (let k = 0; k < 6; k++) vc = 0.15 + CT / Math.cos(TILT) + ((armEnd - 2) / S2 - vc - U0) * Math.tan(TILT);
  const capH = (VCAP.L + VCAP.t) * S2, capTop = 9 + Math.SQRT2 * vc + VCAP.t * Math.SQRT2;
  add('cap', 0x8a8c88, [0, capTop - capH / 2, 0], [2 * VCAP.L * S2, capH, 12.72], { geo: 'vcap', name: 'cap', sup: ['ridge'], n: [0, 1, 0] });

  // loose contents: hay, a crate, a wheelbarrow, and a board leaning on the outside
  const inside = { sup: ['base'], cov: ['walls', 'roof'] };
  add('hay', 0xc9a64e, [-2.3, T + 0.75, -3.6], [0.75, 1.3, 0.75], { name: 'hay1', geo: 'cyl16', rot: [0, 0, Math.PI / 2], ...inside });
  add('hay', 0xc4a04a, [-2.3, T + 0.75, -2.0], [0.75, 1.3, 0.75], { name: 'hay2', geo: 'cyl16', rot: [0, 0, Math.PI / 2], ...inside });
  add('hay', 0xceac56, [-2.3, 2.35, -2.8], [0.75, 1.3, 0.75], { geo: 'cyl16', rot: [0, 0, Math.PI / 2], ...inside, sup: ['hay1', 'hay2'] });
  add('crate', 0x9a7a4e, [2.4, T + 0.45, -4.2], [0.9, 0.9, 0.9], inside);
  const tray = { sup: ['tray'] };
  add('barrow', 0x7c6e60, [2.2, 0.6, 2.55], [0.7, 0.28, 0.9], { name: 'tray', ...inside });
  add('barrow', 0x3a3430, [2.2, 0.36, 3.2], [0.2, 0.08, 0.2], { geo: 'cyl16', rot: [0, 0, Math.PI / 2], ...tray });
  for (const sx of [-1, 1]) {
    add('barrow', 0x5a4c40, [2.2 + sx * 0.065, 0.41, 3.075], [0.03, 0.03, Math.hypot(0.1, 0.25)], { rot: [Math.atan2(0.1, 0.25), 0, 0], ...tray });   // wheel fork
    add('barrow', 0x6e5a44, [2.2 + sx * 0.3, 0.71, 1.725], [0.05, 0.05, Math.hypot(0.18, 0.75)], { rot: [Math.atan2(0.18, 0.75), 0, 0], ...tray });   // handles
    add('barrow', 0x5a4c40, [2.2 + sx * 0.25, (T + 0.46) / 2, 2.2], [0.05, 0.46 - T, 0.05], tray);   // legs
  }
  add('loose', W(), [-4.657, 1.659, 1.5], [0.2, 3.4, 0.3], { rot: [0, 0, -0.25], sup: ['base'] });
  // wood the storm can salvage as planks (see PLANKS_MAX in destruct.js)
  for (const d of out) if (BOARDS.has(d.kind)) d.salvage = 1;
  return decayBarn(out, rng, decay);
}

// Weather a barn. decay: 0 = old but whole ... 1 = falling apart.
// Only pieces nothing else stands on are taken away (missing shingles, boards, glass, trim, the ridge cap),
// so the support graph stays sound; past 0.65 a whole roof panel can go with its shingles, showing the rafters.
// (Battens don't count as standing on their boards: a board can go, and a batten with both its boards gone goes too.)
// Remaining wood greys and darkens, and a board or two on the end walls hangs crooked from its top nail.
function decayBarn(out, rng, decay) {
  if (decay <= 0) return out;
  const held = new Set();   // names and groups that some other piece stands on
  for (const d of out) if (!d.batten) for (const r of [...(d.sup || []), ...(d.req || [])]) held.add(r);
  const grps = (d) => [].concat(d.grp || []);
  const loose = (d) => !(d.name && held.has(d.name)) && !grps(d).some((g) => held.has(g));
  const gone = new Set();
  if (decay > 0.65 && rng() < decay) {   // a whole roof panel caved in
    const panel = `roof${rng() < 0.5 ? 'E' : 'W'}${rng() < 0.5 ? 'N' : 'S'}`;
    for (const d of out) if (d.name === panel || grps(d).includes('sh' + panel.slice(4))) gone.add(d);
  }
  const CHANCE = { shingle: 0.7, plank: 0.35, gable: 0.4, glass: 1, trim: 0.3, door: 0.4, loose: 0.5 };
  for (const d of out) {
    if (gone.has(d) || !loose(d) || d.geo === 'wedge') continue;   // (a gable's wedges stay: without one, the step shows)
    const p = d.name === 'cap' ? 0.6 : CHANCE[d.kind];
    if (p && rng() < p * decay) gone.add(d);
  }
  // anything left standing on nothing goes too
  for (let more = true; more;) {
    more = false;
    const here = new Set();
    for (const d of out) if (!gone.has(d)) { if (d.name) here.add(d.name); for (const g of grps(d)) here.add(g); }
    for (const d of out) if (!gone.has(d) && !d.ground && d.sup && d.sup.length && !d.sup.some((r) => here.has(r))) { gone.add(d); more = true; }
  }
  const grey = new THREE.Color(0x5e5a56), crooked = new Set();
  return out.filter((d) => !gone.has(d)).map((d) => {
    if (d.kind === 'base') return d;
    const e = { ...d, hex: new THREE.Color(d.hex).lerp(grey, decay * 0.35).getHex() };
    const wall = grps(d)[0];
    if (d.swing && loose(d) && !crooked.has(wall) && rng() < decay * 0.5) {   // a board hanging crooked, over the battens
      crooked.add(wall);
      const th = (rng() < 0.5 ? -1 : 1) * (0.05 + rng() * 0.12), h = d.size[1], Z = Math.sign(d.n[2]);
      e.rot = [0, 0, th];
      e.pos = [d.pos[0] + (h / 2) * Math.sin(th), d.pos[1] + h / 2 - (h / 2) * Math.cos(th), d.pos[2] + Z * 0.2];
    }
    return e;
  });
}

// One fence post with its cap and the barbed wire running to the next post.
export function fencePost(i, wood, wireYs, span) {
  const out = [
    // a post with its cap and its wires comes to 1 growth in all
    { name: `p${i}`, kind: 'fpost', hex: wood, pos: [0, 0.65, 0], size: [0.16, 1.3, 0.16], ground: true, unit: true, gain: 1 - 0.06 - 0.08 * wireYs.length },
    { kind: 'fcap', hex: 0x5a4a3a, pos: [0, 1.31, 0], size: [0.18, 0.04, 0.18], sup: [`p${i}`], gain: 0.06 },
  ];
  for (const y of wireYs) out.push({ kind: 'wire', hex: 0x4c4848, pos: [span / 2, y, 0], size: [span, 0.025, 0.025], sup: [`p${i}`, `p${i + 1}`], need: 2, gain: 0.08 });
  return out;
}

// Weathering for the metal and timber structures: greyer, darker paint the older it is (decay 0..1).
const GREY = new THREE.Color(0x5e5a56);
const age = (hex, decay) => new THREE.Color(hex).lerp(GREY, decay * 0.35).getHex();
const RUST = [0x6e3a22, 0x5a2e1c, 0x7a4a2a];
// One of the twelve curved pieces round a ring of outer radius R (destruct.js: ARC wall panels, STAVE tank staves,
// HOOP bands): where its box goes, how it's turned, which way it faces, and its size for a height h.
function ringAt(fit, j, R, y) {
  const a = ((j + 0.5) / 12) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), r = (R * (fit.zMin + fit.zMax)) / 2;
  return { pos: [c * r, y, sn * r], rot: [0, Math.PI / 2 - a, 0], n: [c, 0, sn], a, size: (h) => [2 * fit.half * R, h, (fit.zMax - fit.zMin) * R] };
}
// A band round the outside of a ring of radius R: the radius to build the band at so its inside just touches.
const hoopOver = (R) => R / HOOP.inner;
// A facet of an n-sided pyramid roof (R2 = 0, geo 'tri'), or of the ring round one cut off short (R2 = R1 / 2,
// geo 'trap'): from the rim at radius R1 (its corners) at height y up to radius R2, h higher. The plate's outer
// face is the facet, so neighbours meet edge to edge on the outside. Draw it with size [wid, t, len].
function facetSheet(j, n, R1, R2, h, y, t) {
  const k = Math.cos(Math.PI / n), ap1 = R1 * k, ap2 = R2 * k, a = ((j + 0.5) / n) * Math.PI * 2;
  const slope = Math.atan2(h, ap1 - ap2), rm = (ap1 + ap2) / 2;
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(slope, Math.PI / 2 - a, 0, 'YXZ'));
  const nm = [Math.sin(slope) * Math.cos(a), Math.cos(slope), Math.sin(slope) * Math.sin(a)];
  return { pos: [Math.cos(a) * rm - (nm[0] * t) / 2, y + h / 2 - (nm[1] * t) / 2, Math.sin(a) * rm - (nm[2] * t) / 2], quat,
    len: Math.hypot(ap1 - ap2, h), wid: 2 * R1 * Math.sin(Math.PI / n), n: nm, slope, geo: R2 ? 'trap' : 'tri' };
}
// how high a roof's rim (radius R1, rising at `slope`, sheets t thick) sits so its underside rests on a wall of radius R
const rimOn = (top, R1, R, slope, t, n = 12) => top - (R1 * Math.cos(Math.PI / n) - R) * Math.tan(slope) + t / Math.cos(slope);
// A box from point A to point B (its length along x), lying flat on a face with outward normal `face`.
function strut(A, B, face) {
  const x = new THREE.Vector3().subVectors(B, A), len = x.length();
  x.normalize();
  const z = face.clone().addScaledVector(x, -x.dot(face)).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return { pos: A.clone().add(B).multiplyScalar(0.5).toArray(), quat, len };
}

// A grain silo on a concrete pad: rings of curved sheet-metal panels (twelve round, each in three flat facets, so
// it reads round), a rib band over every joint between rings, a two-pitch domed roof (a ring of steeper sheets, then
// a shallow cone) with a vent, and a ladder on standoff brackets up one side. Each ring stands on the one below and
// needs seven of its twelve panels: tear enough out of a low ring and everything above it goes over.
const SILO_SHEET = 7.2;   // (twelve lighter panels a ring hold as long as the eight heavier ones did)
export function silo(rng, decay = 0) {
  const pick = (a) => a[Math.floor(rng() * a.length)], rr = (a, b) => a + rng() * (b - a);
  const metal = age(pick([0x9a9a94, 0x8e8c84, 0xa29c8c]), decay), band = age(pick([0x7a7670, 0x84807a]), decay), iron = 0x3e342e;
  const R = 2, h = rr(9, 11.5), NR = Math.round(h / 1.4), rh = h / NR, y0 = 0.4, NP = 12;
  const out = [];
  const add = (kind, hex, pos, size, o = {}) => { out.push({ kind, hex, pos, size, ...o }); };
  add('footing', 0x8e8678, [0, 0.2, 0], [2.3, 0.4, 2.3], { geo: 'cyl16', name: 'pad', ground: true });
  for (let k = 0; k < NR; k++) {
    let gaps = 0;
    for (let j = 0; j < NP; j++) {
      // rusted-through panels: high up only, two a ring at most, never behind the ladder
      if (k >= 2 && j !== 0 && gaps < 2 && rng() < decay * 0.12) { gaps++; continue; }
      const P = ringAt(ARC, j, R, y0 + rh * (k + 0.5));
      const base = shade(metal, (k % 2 ? 1 : 0.94) * (0.97 + rng() * 0.06));   // alternate rings a shade apart, like ribbed sheets
      const hex = rng() < decay * 0.18 ? new THREE.Color(base).lerp(new THREE.Color(pick(RUST)), 0.45).getHex() : base;   // rust-stained
      add('sheet', hex, P.pos, P.size(rh), { geo: 'arc', name: `s${k}_${j}`, grp: [`ring${k}`, 'walls'], sup: k ? [`ring${k - 1}`] : ['pad'], need: k ? 7 : 1, rot: P.rot, n: P.n, str: SILO_SHEET });
      if (k < NR - 1) {   // the rib over the joint above it
        const H = ringAt(HOOP, j, hoopOver(R), y0 + rh * (k + 1));
        add('rib', rng() < 0.1 + decay * 0.6 ? pick(RUST) : band, H.pos, H.size(0.12), { geo: 'hoop', sup: [`s${k}_${j}`], rot: H.rot, n: H.n });
      }
    }
  }
  // roof: twelve sheets from the eave to half way in, then twelve to the peak; the eave overhangs the wall a little
  const top = y0 + h, R1 = 2.16, h1 = 0.75, h2 = 0.45, t = 0.07;
  const rim = rimOn(top, R1, R, facetSheet(0, NP, R1, R1 / 2, h1, 0, t).slope, t);
  const sheet = (C, hex, o) => add('roofsheet', hex, C.pos, [C.wid, t, C.len], { geo: C.geo, quat: C.quat, n: C.n, ...o });
  if (decay < 0.8) {
    for (let j = 0; j < NP; j++) sheet(facetSheet(j, NP, R1, R1 / 2, h1, rim, t), shade(metal, 0.88 + rng() * 0.1), { name: `rs${j}`, grp: 'roof', sup: [`ring${NR - 1}`], need: 3 });
    for (let j = 0; j < NP; j++) sheet(facetSheet(j, NP, R1 / 2, 0, h2, rim + h1, t), shade(metal, 0.92 + rng() * 0.1), { grp: 'roofTop', sup: ['roof'], need: 4 });
    if (decay < 0.5) {   // a round vent on the peak, with its rain cap
      const pk = rim + h1 + h2;
      add('vent', iron, [0, pk + 0.1, 0], [0.2, 0.3, 0.2], { geo: 'cyl16', name: 'vent', sup: ['roofTop'], need: 4 });
      add('vent', shade(metal, 0.85), [0, pk + 0.28, 0], [0.32, 0.06, 0.32], { geo: 'cyl16', sup: ['vent'] });
    }
  } else {   // roof mostly torn away: a few of the eave sheets left round an open top
    for (let j = 0; j < NP; j++) if (rng() < 0.45) sheet(facetSheet(j, NP, R1, R1 / 2, h1, rim, t), shade(metal, 0.85 + rng() * 0.1), { grp: 'roof', sup: [`ring${NR - 1}`], need: 3 });
  }
  // ladder up the first panel's column: two rails a ring, a bracket from each rail to the wall, rungs between them
  const a0 = Math.PI / NP, dir = [Math.cos(a0), 0, Math.sin(a0)], tan = [-Math.sin(a0), 0, Math.cos(a0)], rot = [0, Math.PI / 2 - a0, 0];
  const LR = R + 0.27, wallAt = (R * Math.cos(Math.PI / 36) - 0.25 * Math.sin(Math.PI / 18)) / Math.cos(Math.PI / 18);   // the faceted wall behind each rail
  const at = (r, o, y) => [dir[0] * r + tan[0] * o, y, dir[2] * r + tan[2] * o];
  for (let k = 0; k < NR; k++) for (const s of [0, 1]) {
    const o = s ? 0.25 : -0.25, nm = `lr${k}_${s}`;
    add('rail', iron, at(LR, o, y0 + rh * (k + 0.5)), [0.06, rh, 0.06], { name: nm, rot, sup: [`s${k}_0`] });
    const r0 = wallAt, r1 = LR - 0.03;
    add('rail', iron, at((r0 + r1) / 2, o, y0 + rh * k + 0.3), [0.04, 0.04, r1 - r0], { rot, sup: [nm] });
  }
  for (let y = 0.6; y < top - 0.1; y += 0.4) {
    if (rng() < 0.02 + decay * 0.12) continue;
    const k = Math.min(NR - 1, Math.floor((y - y0) / rh));
    add('rung', iron, at(LR, 0, y), [0.44, 0.05, 0.05], { rot, sup: [`lr${k}_0`, `lr${k}_1`] });
  }
  return out;
}

// An old water tower: four splayed, tapering wooden legs on concrete piers, each leg in two halves; girts across
// every side at two heights and an X of diagonal straps between them; a walkway deck with a rim and a railing; a
// tank of twenty-four curved staves under three iron bands, and a twelve-sheet roof with a finial; a ladder up to
// the walkway. An upper leg needs its lower half and at least one girt or strap at its corner; the deck needs all
// four upper legs. Knock out the bracing at a corner (or a leg) and the tank tips over and comes down.
export function waterTower(rng, decay = 0) {
  const pick = (a) => a[Math.floor(rng() * a.length)], rr = (a, b) => a + rng() * (b - a);
  const wood = age(pick([0x6e5c48, 0x766452, 0x5e4e3e]), decay), tankC = age(pick([0x8a8478, 0x7e7464, 0x8a7a62]), decay), iron = 0x3e342e;
  const out = [];
  const add = (kind, hex, pos, size, o = {}) => { out.push({ kind, hex, pos, size, ...o }); };
  const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const at = (sx, sz) => CORNERS.findIndex(([x, z]) => x === sx && z === sz);
  // the legs: where each one's middle is at height y, and how wide it is there (0.3 at the foot, 0.192 at the top)
  const UPV = new THREE.Vector3(0, 1, 0);
  const LEGS = CORNERS.map(([sx, sz]) => {
    const rot = [-sz * 0.07, 0, sx * 0.07], dir = UPV.clone().applyEuler(new THREE.Euler(...rot));
    const c = new THREE.Vector3(sx * 1.25, 3, sz * 1.25);
    return { sx, sz, rot, dir, c, foot: c.clone().addScaledVector(dir, -3.05) };
  });
  const legAt = (L, y) => L.foot.clone().addScaledVector(L.dir, (y - L.foot.y) / L.dir.y);
  const widthAt = (L, y) => { const d = (y - L.foot.y) / L.dir.y; return d < 3.05 ? 0.3 - (0.06 * d) / 3.05 : 0.24 - (0.048 * (d - 3.05)) / 3.05; };
  // a side of the tower: its two corners, its outward axis, and the face the legs show on it at height y
  const SIDE = [{ ax: 'z', s: 1 }, { ax: 'z', s: -1 }, { ax: 'x', s: 1 }, { ax: 'x', s: -1 }].map((f) => {
    const ends = CORNERS.map((c, k) => k).filter((k) => (f.ax === 'z' ? CORNERS[k][1] : CORNERS[k][0]) === f.s);
    const face = f.ax === 'z' ? new THREE.Vector3(0, 0.07, f.s).normalize() : new THREE.Vector3(f.s, 0.07, 0).normalize();
    const out_ = (y) => { const L = LEGS[ends[0]], p = legAt(L, y); return Math.abs(f.ax === 'z' ? p.z : p.x) + widthAt(L, y) / 2; };
    return { ...f, ends, face, out: out_ };
  });
  // a point on side f's face (in front of the legs by `off`), `along` across it, at height y
  const onSide = (f, along, y, off) => (f.ax === 'z' ? new THREE.Vector3(along, y, f.s * (f.out(y) + off)) : new THREE.Vector3(f.s * (f.out(y) + off), y, along));
  // bracing first (decided before any leg, so every corner can keep at least one low brace)
  const braces = [];
  for (const [lvl, y] of [['l', 1.6], ['u', 3.6]]) for (const f of SIDE) braces.push({ lvl, y, f, keep: rng() > 0.05 + decay * 0.55, hang: rng() < decay * 0.5 ? rr(0.12, 0.4) : 0, ends: f.ends });
  for (const f of SIDE) braces.push({ lvl: 'd', f, keep: rng() > decay * 0.7, ends: f.ends });
  for (let k = 0; k < 4; k++) {   // a corner with no low girt or strap left keeps one low girt
    const low = braces.filter((b) => b.lvl !== 'u' && b.ends.includes(k));
    if (!low.some((b) => b.keep)) { const b = low.find((x) => x.lvl === 'l'); b.keep = true; b.hang = 0; }
  }
  braces.forEach((b, i) => { b.name = `b${b.lvl}${i}`; });
  // piers and legs (the lower half sits down into its pier)
  LEGS.forEach((L, k) => {
    const lo = L.c.clone().addScaledVector(L.dir, -1.525), hi = L.c.clone().addScaledVector(L.dir, 1.525);
    add('footing', 0x8a8274, [L.foot.x, 0.21, L.foot.z], [0.62, 0.42, 0.62], { geo: 'taper', name: `f${k}`, ground: true });
    add('leg', wood, lo.toArray(), [0.3, 3.05, 0.3], { geo: 'taper', name: `ll${k}`, grp: 'lleg', rot: L.rot, sup: [`f${k}`] });
    const mine = braces.filter((b) => b.keep && b.ends.includes(k)).map((b) => b.name);
    add('leg', shade(wood, 1.04), hi.toArray(), [0.24, 3.05, 0.24], { geo: 'taper', name: `ul${k}`, grp: 'uleg', rot: L.rot, req: [`ll${k}`], sup: mine, n: [L.sx * 0.7, 0, L.sz * 0.7] });
  });
  // girts: on the legs' outer faces, end to end across the side (the next side's girts start beyond them);
  // a broken one hangs from the leg it's still nailed to. Straps: an X between the girts, thinner, ends under them.
  for (const b of braces) {
    if (!b.keep) continue;
    const f = b.f, [k0, k1] = b.ends, legs = b.ends.map((k) => (b.lvl === 'u' ? `ul${k}` : `ll${k}`));
    const along = (k) => (f.ax === 'z' ? LEGS[k].c.x : LEGS[k].c.z);
    if (b.lvl !== 'd') {
      const half = f.ax === 'z' ? Math.abs(legAt(LEGS[k0], b.y).x) + widthAt(LEGS[k0], b.y) / 2 : Math.abs(legAt(LEGS[k0], b.y).z) + widthAt(LEGS[k0], b.y) / 2;
      const off = f.out(b.y - 0.08) - f.out(b.y) + 0.04, sgn = Math.sign(along(k0));
      const A = onSide(f, sgn * half, b.y, off), B = onSide(f, -sgn * half, b.y, off), S = strut(A, B, f.face);
      let pos = S.pos, quat = S.quat, sup = legs, need = 2;
      if (b.hang) {   // swung down about its end at the first leg
        const q = new THREE.Quaternion().setFromAxisAngle(f.face, sgn * (f.ax === 'z' ? f.s : -f.s) * b.hang);
        pos = new THREE.Vector3(...S.pos).sub(A).applyQuaternion(q).add(A).toArray(); quat = q.multiply(S.quat); sup = [legs[0]]; need = 1;
      }
      add('tbrace', wood, pos, [S.len, 0.16, 0.08], { name: b.name, quat, sup, need });
    } else {
      const ya = 1.68, yb = 3.52, xa = along(k0), xb = along(k1);
      const S1 = strut(onSide(f, xa, ya, 0.025), onSide(f, xb, yb, 0.025), f.face);
      add('tbrace', shade(wood, 0.95), S1.pos, [S1.len, 0.12, 0.05], { name: b.name, quat: S1.quat, sup: [`ll${k0}`, `ll${k1}`], need: 1 });
      const S2_ = strut(onSide(f, xb, ya, 0.02), onSide(f, xa, yb, 0.02), f.face);
      add('tbrace', shade(wood, 0.95), S2_.pos, [S2_.len, 0.12, 0.04], { quat: S2_.quat, sup: [b.name] });
    }
  }
  // walkway deck on the legs' tops, its rim, a railing with a gap where the ladder comes up
  const legTop = LEGS[0].c.y + 3.05 * LEGS[0].dir.y, deckTop = legTop + 0.17;
  add('deck', wood, [0, deckTop - 0.08, 0], [4, 0.16, 4], { name: 'deck', sup: ['uleg'], need: 4 });   // lose any leg and the tank goes over
  const dk = { sup: ['deck'] };
  for (const sx of [-1, 1]) add('trim', shade(wood, 0.85), [sx * 2.03, deckTop - 0.1, 0], [0.06, 0.2, 4.12], dk);
  for (const sz of [-1, 1]) add('trim', shade(wood, 0.85), [0, deckTop - 0.1, sz * 2.03], [4, 0.2, 0.06], dk);
  if (decay > 0.6) add('trim', 0x2a2420, [rr(-0.8, 0.8), deckTop + 0.01, -1.85], [0.9, 0.02, 0.26], dk);   // rotted gap
  const P = 1.94, postsOf = (s) => (s === 'zN' ? [-P, -0.38, 0.38, P] : [-P, 0, P]);
  const posts = new Map();
  const post = (x, z) => {
    const key = `${x.toFixed(2)},${z.toFixed(2)}`;
    if (!posts.has(key)) { posts.set(key, `rp${posts.size}`); add('rail', iron, [x, deckTop + 0.475, z], [0.06, 0.95, 0.06], { name: posts.get(key), sup: ['deck'] }); }
    return posts.get(key);
  };
  for (const [side, ax, s] of [['zN', 'z', 1], ['zS', 'z', -1], ['xE', 'x', 1], ['xW', 'x', -1]]) {
    const ps = postsOf(side);
    for (let i = 0; i < ps.length - 1; i++) {
      const a = ps[i], b = ps[i + 1];
      const na = ax === 'z' ? post(a, s * P) : post(s * P, a), nb = ax === 'z' ? post(b, s * P) : post(s * P, b);
      if (side === 'zN' && i === 1) continue;   // the gap for the ladder
      const len = b - a - 0.06, m = (a + b) / 2;
      for (const y of [0.45, 0.92]) add('rail', iron, ax === 'z' ? [m, deckTop + y, s * P] : [s * P, deckTop + y, m], ax === 'z' ? [len, 0.05, 0.05] : [0.05, 0.05, len], { sup: [na, nb] });
    }
  }
  // the tank: a floor, two rings of staves, iron bands, a twelve-sheet roof and a finial
  const TR = 1.7, fy = deckTop + 0.1, SH = 1.3;
  add('tank', shade(tankC, 0.8), [0, deckTop + 0.05, 0], [TR, 0.1, TR], { geo: 'cyl16', name: 'tfloor', sup: ['deck'] });
  const holed = decay > 0.75 ? Math.floor(rng() * 12) : -1;
  for (let k = 0; k < 2; k++) for (let j = 0; j < 12; j++) {
    const S = ringAt(STAVE, j, TR, fy + SH * (k + 0.5));
    const hex = k === 0 && j === holed ? 0x1e1a18 : rng() < decay * 0.3 ? pick(RUST) : shade(tankC, 0.95 + rng() * 0.1);
    add('tank', hex, S.pos, S.size(SH), { geo: 'stave', name: `t${k}_${j}`, grp: [`tring${k}`, 'walls'], sup: k ? ['tring0'] : ['tfloor'], need: k ? 8 : 1, rot: S.rot, n: S.n });
  }
  // iron bands near the foot, over the joint, and near the top, rusted off on the oldest. Each one's inside sits on
  // the staves where they're fattest under it.
  for (const [y, k] of [[fy + 0.12, 0], [fy + SH, 0], [fy + 2 * SH - 0.12, 1]]) {
    if (rng() < decay * 0.6) continue;
    const e = Math.min(y - fy, 2 * SH - (y - fy), Math.abs(y - fy - SH)), fat = TR * (1 + (STAVE.bulge * (e + 0.05)) / (SH / 2));
    for (let j = 0; j < 12; j++) {
      const H = ringAt(HOOP, j, hoopOver(fat), y);
      add('band', iron, H.pos, H.size(0.1), { geo: 'hoop', sup: [`t${k}_${j}`], rot: H.rot, n: H.n });
    }
  }
  const tTop = fy + 2 * SH, RR = 1.86, t = 0.07, rh = 0.95;
  const rim = rimOn(tTop, RR, TR, facetSheet(0, 12, RR, 0, rh, 0, t).slope, t);
  const roofs = [];
  for (let j = 0; j < 12; j++) {
    const C = facetSheet(j, 12, RR, 0, rh, rim, t);
    roofs.push(C);
    add('roofsheet', shade(tankC, 0.9 + rng() * 0.1), C.pos, [C.wid, t, C.len], { geo: 'tri', name: `rs${j}`, grp: 'roof', quat: C.quat, sup: ['tring1'], need: 3, n: C.n });
  }
  add('vent', iron, [0, rim + rh + 0.12, 0], [0.05, 0.4, 0.05], { geo: 'cyl16', name: 'finial', sup: ['roof'], need: 3 });
  add('vent', iron, [0, rim + rh + 0.36, 0], [0.1, 0.08, 0.1], { geo: 'cyl16', sup: ['finial'] });
  for (let k = Math.round(decay * 3); k > 0; k--) {   // holes in the roof: dark patches lying on a sheet
    const j = Math.floor(rng() * 12), C = roofs[j], q = C.quat, o = new THREE.Vector3(0, t / 2 + 0.01, 0.3).applyQuaternion(q);
    add('trim', 0x2a2420, [C.pos[0] + o.x, C.pos[1] + o.y, C.pos[2] + o.z], [0.4, 0.02, 0.36], { quat: q, sup: [`rs${j}`] });
  }
  // ladder up the front to above the walkway: two rails in two lengths, rungs between, brackets back to the girts
  const LZ = 2.15, lTop = deckTop + 1;
  for (const s of [0, 1]) {
    const x = s ? 0.25 : -0.25;
    add('rail', iron, [x, 1.5, LZ], [0.06, 3, 0.06], { name: `rl${s}`, ground: true });
    add('rail', iron, [x, (3 + lTop) / 2, LZ], [0.06, lTop - 3, 0.06], { name: `ru${s}`, sup: [`rl${s}`] });
    const f = SIDE[0];
    for (const [y, nm, lvl] of [[1.6, `rl${s}`, 'l'], [3.6, `ru${s}`, 'u']]) {
      if (!braces.some((b) => b.f === f && b.lvl === lvl && b.keep && !b.hang)) continue;   // (only to a girt that's there)
      const z0 = f.out(y - 0.08) + 0.08, z1 = LZ - 0.03;
      add('rail', iron, [x, y, (z0 + z1) / 2], [0.04, 0.04, z1 - z0], { sup: [nm] });
    }
    add('rail', iron, [x, deckTop - 0.1, (2.06 + LZ - 0.03) / 2], [0.04, 0.04, LZ - 0.03 - 2.06], { sup: [`ru${s}`] });
  }
  for (let y = 0.4; y < lTop - 0.05; y += 0.4) {
    if (rng() < 0.02 + decay * 0.12) continue;
    add('rung', iron, [0, y, LZ], [0.44, 0.05, 0.05], { sup: y < 3 ? ['rl0', 'rl1'] : ['ru0', 'ru1'] });
  }
  for (const d of out) if (d.kind === 'leg' || d.kind === 'tbrace' || d.kind === 'deck') d.salvage = 1;
  return out;
}

// The top of a chimney: a corbelled band, four walls round an open flue, and the soot-dark flue going down inside,
// so it reads as a hollow stack. It stands on `sup`; the walls go to yTop. o.name names the flue (main.js puffs smoke there).
function chimneyTop(add, x, z, w, d, yTop, hex, sup, o = {}) {
  const t = 0.11, rh = 0.36, y = yTop - rh / 2, on = { sup, n: [0, 1, 0] };
  add('trim', shade(hex, 0.92), [x, yTop - rh - 0.06, z], [w + 0.14, 0.12, d + 0.14], on);
  for (const sx of [-1, 1]) add('trim', hex, [x + sx * (w / 2 - t / 2), y, z], [t, rh, d], on);
  for (const sz of [-1, 1]) add('trim', hex, [x, y, z + sz * (d / 2 - t / 2)], [w - 2 * t, rh, t], on);
  add('trim', 0x1a1614, [x, yTop - rh + 0.02, z], [w - 2 * t, 0.04, d - 2 * t], { ...on, name: o.name });
}

// ---------- Coast and foothill buildings ----------
// A small timber building: corner posts on a footing, plates, walls of planks (vertical boards, or stacked logs
// for a cabin), a door on the front (+z), and a pitched roof of two panels with sheets or shingles on them.
function hut(rng, decay, { w, d, h, logs, WOOD, roofHex, sheet, boards = Math.max(5, Math.round(w / 0.8)) }) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const W = () => age(pick(WOOD), decay), FRAME = age(0x5e4c3c, decay);
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const hw = w / 2, hd = d / 2;
  add('base', 0x8a8274, [0, 0.1, 0], [w + 0.4, 0.2, d + 0.4], { name: 'base', ground: true });
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add('post', FRAME, [sx * hw, 0.2 + h / 2, sz * hd], [0.26, h, 0.26], { name: `c${sx}${sz}`, sup: ['base'], cov: ['walls'] });
  for (const sx of [-1, 1]) add('beam', FRAME, [sx * hw, 0.3 + h, 0], [0.24, 0.22, d + 0.2], { name: 'plate' + sx, sup: [`c${sx}-1`, `c${sx}1`], cov: ['roof'] });
  for (const sz of [-1, 1]) add('beam', FRAME, [0, 0.3 + h, sz * hd], [w + 0.2, 0.22, 0.24], { name: 'tie' + sz, sup: [`c-1${sz}`, `c1${sz}`], cov: ['roof'] });
  // walls
  const wall = (along, len, fixed, normal, sup, door) => {
    if (logs) {
      for (let k = 0; k < Math.round(h / 0.36); k++) {
        const y = 0.38 + k * 0.36, inDoor = door && y < 2;
        const seg = inDoor ? [[-len / 2, -0.55], [0.55, len / 2]] : [[-len / 2, len / 2]];
        for (const [a, b] of seg) {
          const c = (a + b) / 2, L = b - a + (inDoor ? 0 : 0.5);
          const pos = along === 'x' ? [c, y, fixed] : [fixed, y, c], size = [0.18, L, 0.18];   // a cylinder: radius, length, radius (rot lays it along the wall)
          add('plank', W(), pos, size, { geo: 'cyl', rot: along === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], grp: ['walls'], sup, n: normal });
        }
      }
    } else {
      const n = Math.round(len / 0.8);
      for (let i = 0; i < n; i++) {
        const c = -len / 2 + (i + 0.5) * (len / n);
        if (door && Math.abs(c) < 0.5) continue;
        const pos = along === 'x' ? [c, 0.2 + h / 2, fixed] : [fixed, 0.2 + h / 2, c], size = along === 'x' ? [len / n, h, 0.1] : [0.1, h, len / n];
        add('plank', W(), pos, size, { grp: ['walls'], sup, n: normal });
      }
    }
  };
  wall('x', w, hd + 0.08, [0, 0, 1], ['tie1'], true);
  wall('x', w, -hd - 0.08, [0, 0, -1], ['tie-1'], false);
  for (const sx of [-1, 1]) wall('z', d, sx * (hw + 0.08), [sx, 0, 0], ['plate' + sx], false);
  add('door', age(0x6e5a48, decay), [0, 1.2, hd + 0.14], [0.95, 2, 0.08], { sup: ['tie1'], n: [0, 0, 1] });
  for (const sx of [-1, 1]) add('glass', 0x2c2e36, [sx * (hw + 0.16), 0.2 + h * 0.6, 0], [0.04, 0.7, 0.8], { sup: ['plate' + sx], n: [sx, 0, 0] });
  // roof: ridge, two panels, sheets or shingles on them
  const rise = w * 0.32, ang = Math.atan2(rise, hw), slope = Math.hypot(hw + 0.4, rise + 0.3);
  // gable ends, front and back, closing the triangle up to the underside of the roof panels
  const k = rise / hw, apex = 0.45 + h + rise + 0.1 * k - 0.05 / Math.cos(ang);
  for (const sz of [1, -1]) gableEnd(add, boards, hw, sz * (hd + 0.08), 0.4 + h, apex, k, 0.1,
    { hex: W, name: (i) => `g${sz}${i}`, grp: ['walls', 'gables'], sup: ['tie' + sz], n: [0, 0, sz] });
  add('ridge', FRAME, [0, 0.4 + h + rise, 0], [0.2, 0.22, d + 0.4], { name: 'ridge', sup: ['tie-1', 'tie1'], cov: ['roof'] });
  for (const sx of [-1, 1]) {
    const cx = sx * (hw / 2 + 0.1), cy = 0.45 + h + rise / 2;
    add('panel', age(0x6e5a48, decay), [cx, cy, 0], [slope, 0.1, d + 0.6], { name: 'roof' + sx, grp: ['roof'], rot: [0, 0, -sx * ang], sup: ['plate' + sx, 'ridge'], n: [sx * Math.sin(ang), Math.cos(ang), 0] });
    const k = Math.max(2, Math.round((d + 0.6) / (sheet ? 1.1 : 0.7)));
    for (let i = 0; i < k; i++) add(sheet ? 'roofsheet' : 'shingle', age(i % 2 ? roofHex : shade(roofHex, 0.9), decay),
      [cx - sx * Math.sin(ang) * -0.08, cy + 0.08, -(d + 0.6) / 2 + (i + 0.5) * (d + 0.6) / k], [slope, 0.04, (d + 0.6) / k - 0.04],
      { rot: [0, 0, -sx * ang], sup: ['roof' + sx], n: [sx * Math.sin(ang), Math.cos(ang), 0] });
  }
  return out;
}
export function shack(rng, decay = 0.5) {
  const out = hut(rng, decay, { w: 3.2, d: 4, h: 2.4, logs: false, WOOD: [0x8a8a82, 0x7a7a72, 0x968e80], roofHex: 0x8a8c88, sheet: true });
  // nets and a crate of floats by the door
  out.push({ kind: 'crate', hex: 0x9a7a4e, pos: [1.2, 0.6, 2.8], size: [0.7, 0.7, 0.7], sup: ['base'] });
  out.push({ kind: 'loose', hex: 0x4e5a4a, pos: [-1.0, 1.1, 2.16], size: [1.0, 1.4, 0.05], sup: ['base'] });
  return out;
}
// An old farmhouse by a barn: a timber house with faded paint, gable ends, front windows, a porch on posts
// across the front (+z, where the door is) and a brick chimney up one side. Weathered like a barn (decayBarn),
// and its boards and timbers come away as planks.
export function farmhouse(rng, decay = 0.4) {
  const w = 7.4, d = 6, h = 3.2, hw = w / 2, hd = d / 2, top = 0.3 + h, rise = w * 0.32;
  const PAINT = [0xc2b8a6, 0xb4aa98, 0xcabfaa, 0xa89e8c];
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const out = hut(rng, 0, { w, d, h, logs: false, WOOD: PAINT, roofHex: 0x5a4a44, sheet: false, boards: 9 });   // gable ends included
  const add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const TRIM = 0xe0d8c8, FRAME = 0x5e4c3c;
  // windows: two either side of the door, one round the back, each with a painted frame
  const win = (x, y, z, sz) => {
    const o = { sup: ['tie' + sz], n: [0, 0, sz] };
    add('glass', 0x2c2e36, [x, y, z], [0.9, 1.05, 0.04], o);
    for (const yy of [y - 0.58, y + 0.58]) add('trim', TRIM, [x, yy, z + sz * 0.03], [1.1, 0.1, 0.06], o);
    for (const xx of [x - 0.5, x + 0.5]) add('trim', TRIM, [xx, y, z + sz * 0.03], [0.1, 1.2, 0.06], o);
  };
  for (const x of [-2.2, 2.2]) win(x, 0.2 + h * 0.56, hd + 0.16, 1);
  win(1.2, 0.2 + h * 0.56, -hd - 0.16, -1);
  // the porch: a floor of boards, two posts, a beam, a shallow roof leaning off the front wall
  const pz = hd + 1.9;
  add('base', 0x8a8274, [0, 0.1, hd + 1.15], [w + 0.4, 0.2, 2.3], { ground: true });
  for (let k = 0; k < 3; k++) add('plank', pick(PAINT), [0, 0.26, hd + 0.45 + k * 0.72], [w, 0.1, 0.7], { ground: true, n: [0, 1, 0] });
  for (const sx of [-1, 1]) add('post', FRAME, [sx * (hw - 0.3), 1.6, pz], [0.2, 2.6, 0.2], { name: 'pp' + sx, sup: ['base'] });
  add('beam', FRAME, [0, 2.95, pz], [w, 0.2, 0.2], { name: 'pbeam', sup: ['pp-1', 'pp1'] });
  const pAng = Math.atan2(top - 2.95, pz - hd);
  add('panel', 0x5a4a44, [0, (top + 2.95) / 2 + 0.1, (hd + pz) / 2], [w + 0.3, 0.1, Math.hypot(pz - hd, top - 2.95) + 0.3], { rot: [pAng, 0, 0], sup: ['pbeam', 'tie1'], n: [0, 1, 0] });
  // brick chimney up the west wall, above the roof: knocked off whole, like a crate
  add('crate', 0x7a4636, [-hw - 0.42, 2.72, -0.9], [0.8, 5.44, 0.9], { name: 'chim', sup: ['base'], n: [-1, 0, 0], str: 6 });
  chimneyTop(add, -hw - 0.42, -0.9, 0.8, 0.9, 5.8, 0x7a4636, ['chim']);
  // a shutter hanging off by one hinge, and an old chair on the porch
  add('loose', pick(PAINT), [2.95, 1.7, hd + 0.2], [0.45, 1.1, 0.05], { rot: [0, 0, 0.5], sup: ['tie1'], n: [0, 0, 1] });
  add('crate', 0x6e5a44, [-2.4, 0.75, hd + 1.1], [0.6, 0.9, 0.6], { sup: ['base'] });
  for (const dd of out) if (BOARDS.has(dd.kind)) dd.salvage = 1;
  return decayBarn(out, rng, decay);
}
// The other kind: a tall, narrow Midwestern farmhouse, two storeys under a steep front gable. Peeling white
// clapboard, dark trim, stacked windows front and side, an attic window up in the gable, a porch across the
// front with a shed roof, and a brick chimney through the ridge. Weathered and salvaged like the first kind.
export function farmhouse2(rng, decay = 0.4) {
  const w = 5.6, d = 7.4, h = 5.6, hw = w / 2, hd = d / 2, top = 0.3 + h, rise = w * 0.32;
  const PAINT = [0xd8d2c4, 0xccc6b6, 0xe0dacb, 0xbfb8a8];
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const out = hut(rng, 0, { w, d, h, logs: false, WOOD: PAINT, roofHex: 0x4a4a4e, sheet: false, boards: 7 });   // gable ends included
  const add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const TRIM = 0x3e4a44, FRAME = 0x5e4c3c;
  // the wall over the front door, up to the eaves
  add('plank', pick(PAINT), [0, (2.25 + top) / 2, hd + 0.08], [0.8, top - 2.25, 0.1], { grp: ['walls'], sup: ['tie1'], n: [0, 0, 1] });
  // windows with dark frames: a window on (x, y) of the front (+1) or back (-1) wall, or of a side (axis 'x')
  const win = (along, a, y, s, sup) => {
    const o = { sup, n: along === 'z' ? [0, 0, s] : [s, 0, 0] };
    const at = (u, v, out) => (along === 'z' ? [u, v, s * (hd + out)] : [s * (hw + out), v, u]);
    const sz3 = (u, v) => (along === 'z' ? [u, v, 0.05] : [0.05, v, u]);
    add('glass', 0x2c2e36, at(a, y, 0.16), sz3(0.8, 1.15), o);
    for (const yy of [y - 0.62, y + 0.62]) add('trim', TRIM, at(a, yy, 0.2), sz3(1.0, 0.1), o);
    for (const uu of [a - 0.45, a + 0.45]) add('trim', TRIM, at(uu, y, 0.2), sz3(0.1, 1.3), o);
  };
  const low = 1.7, high = 4.4;
  win('z', -1.5, low, 1, ['tie1']);                 // downstairs, beside the door (which is in the middle)
  win('z', 1.5, low, 1, ['tie1']);
  for (const x of [-1.3, 1.3]) win('z', x, high, 1, ['tie1']);   // upstairs
  win('z', 0, top + rise * 0.42, 1, ['g13']);       // up in the gable
  for (const s of [-1, 1]) for (const z of [-2, 1.6]) win('x', z, low, s, ['plate' + s]);
  win('z', 0.9, low, -1, ['tie-1']);
  win('z', -0.9, high, -1, ['tie-1']);
  // the porch: a floor of boards, three posts, a beam, a shed roof leaning back against the front wall
  const pz = hd + 2.1, py = 2.9, wallY = 3.5;
  add('base', 0x8a8274, [0, 0.1, hd + 1.25], [w + 0.6, 0.2, 2.5], { ground: true });
  for (let k = 0; k < 3; k++) add('plank', pick(PAINT), [0, 0.26, hd + 0.45 + k * 0.78], [w + 0.4, 0.1, 0.76], { ground: true, n: [0, 1, 0] });
  for (const x of [-(hw + 0.1), 0, hw + 0.1]) add('post', FRAME, [x, 1.55, pz], [0.18, 2.5, 0.18], { name: 'pp' + x, sup: ['base'] });
  add('beam', FRAME, [0, py + 0.05, pz], [w + 0.5, 0.2, 0.2], { name: 'pbeam', sup: ['pp' + -(hw + 0.1), 'pp0', 'pp' + (hw + 0.1)] });
  const pAng = Math.atan2(wallY - py, pz - hd);
  add('panel', 0x4a4a4e, [0, (wallY + py) / 2 + 0.15, (hd + pz) / 2], [w + 0.8, 0.1, Math.hypot(pz - hd, wallY - py) + 0.35], { rot: [pAng, 0, 0], sup: ['pbeam', 'tie1'], n: [0, 1, 0] });
  // porch railing: two short runs either side of the steps
  for (const s of [-1, 1]) add('trim', pick(PAINT), [s * (hw * 0.55 + 0.2), 0.95, pz], [hw - 0.5, 0.08, 0.08], { sup: ['pp0'] });
  // a brick chimney through the ridge, toward the back: knocked off whole
  add('crate', 0x7a4636, [0, top + rise - 0.38, -hd + 1.4], [0.7, 1.84, 0.7], { name: 'chim', sup: ['ridge'], n: [0, 1, 0], str: 5 });
  chimneyTop(add, 0, -hd + 1.4, 0.7, 0.7, top + rise + 0.9, 0x7a4636, ['chim']);
  // a shutter hanging askew, and a porch swing come down at one end
  add('loose', TRIM, [-2.05, low, hd + 0.24], [0.35, 1.2, 0.05], { rot: [0, 0, -0.35], sup: ['tie1'], n: [0, 0, 1] });
  add('crate', 0x6e5a44, [2.0, 0.55, hd + 1.4], [1.2, 0.5, 0.5], { rot: [0, 0, 0.3], sup: ['base'] });
  for (const dd of out) if (BOARDS.has(dd.kind)) dd.salvage = 1;
  return decayBarn(out, rng, decay);
}
export function cabin(rng, decay = 0.3) {
  const out = hut(rng, decay, { w: 4.4, d: 5.2, h: 2.6, logs: true, WOOD: [0x7a5a3e, 0x6e5236, 0x84603e], roofHex: 0x5e4c42, sheet: false });
  // a river-rock chimney up the west wall: three tapering courses of mortar, each resting on the one below, faced with
  // rounded stones of mixed greys and browns, and a flat capstone on top (main.js puffs smoke from 'chimTop')
  const ROCK = [0x8a8478, 0x9a9282, 0x7a7468, 0xa8a090, 0x6e6a62, 0x8e7e6a, 0x9a8a74];
  const CX = -2.75, CZ = -1;
  const courses = [[1.0, 1.8, 1.2, 1.0], [0.85, 1.7, 1.0, 2.75], [0.7, 1.7, 0.8, 4.45]];   // width, height, depth, centre y
  courses.forEach(([cw, ch, cd, cy], k) => {
    out.push({ kind: 'crate', hex: 0x6a6458, pos: [CX, cy, CZ], size: [cw, ch, cd], name: `chim${k}`, sup: [k ? `chim${k - 1}` : 'base'], n: [-1, 0, 0], str: 6 });
    // stones on the three faces that show: the outer (west) face, and the front and back
    const rows = Math.round(ch / 0.32);
    for (let r = 0; r < rows; r++) {
      const y = cy - ch / 2 + (r + 0.5) * (ch / rows);
      const across = (span, n, place) => { for (let i = 0; i < n; i++) {
        const u = -span / 2 + (i + 0.5 + (r % 2 ? 0.35 : -0.15)) * (span / n);
        if (Math.abs(u) > span / 2 - 0.1) continue;
        const s = 0.22 + rng() * 0.14, t = 0.2 + rng() * 0.1;
        out.push({ kind: 'trim', hex: ROCK[Math.floor(rng() * ROCK.length)], ...place(u, y + (rng() - 0.5) * 0.06, s, t), sup: [`chim${k}`] });
      } };
      across(cd, Math.max(2, Math.round(cd / 0.34)), (u, yy, s, t) => ({ pos: [CX - cw / 2 - 0.03, yy, CZ + u], size: [0.1, t, s], n: [-1, 0, 0] }));
      for (const sz of [1, -1]) across(cw, Math.max(2, Math.round(cw / 0.36)), (u, yy, s, t) => ({ pos: [CX + u, yy, CZ + sz * (cd / 2 + 0.03)], size: [s, t, 0.1], n: [0, 0, sz] }));
    }
  });
  chimneyTop((kind, hex, pos, size, o) => out.push({ kind, hex, pos, size, ...o }), CX, CZ, 0.8, 0.9, 5.66, 0x6a6458, ['chim2'], { name: 'chimTop' });
  // a stack of firewood against the east wall: rows of split logs, each row resting on the one below, and a chopping block
  const LOG = [0x8a6a48, 0x7a5a3e, 0x94744e];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row; i++) {
    const x = 2.75 + (i - (3 - row) / 2) * 0.34;
    out.push({ kind: 'plank', hex: LOG[(row + i) % 3], pos: [x, 0.17 + row * 0.3, 0.8], size: [0.16, 1.5, 0.16], geo: 'cyl', rot: [Math.PI / 2, 0, 0],
      name: `fw${row}_${i}`, sup: row ? [`fw${row - 1}_${i}`, `fw${row - 1}_${i + 1}`] : ['base'], str: 2.5, n: [1, 0, 0] });
  }
  out.push({ kind: 'crate', hex: 0x6e5236, pos: [2.9, 0.3, 2.3], size: [0.28, 0.6, 0.28], geo: 'cyl', sup: ['base'], str: 3 });
  for (const d of out) if (BOARDS.has(d.kind)) d.salvage = 1;   // its logs (walls, frame, firewood) come away as logs
  return out;
}
// the timber frame at a mine's mouth (the rock face around it is scenery): two legs, a lintel, braces, a sign
export function mineFrame(rng, decay = 0.4) {
  const T = age(0x6e5a44, decay), out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  add('base', 0x5a5048, [0, 0.1, 0], [4, 0.2, 1.2], { name: 'base', ground: true });
  for (const sx of [-1, 1]) add('post', T, [sx * 1.4, 1.7, 0], [0.34, 3.2, 0.34], { name: 'leg' + sx, sup: ['base'], rot: [0, 0, -sx * 0.06] });
  add('beam', T, [0, 3.4, 0], [3.6, 0.36, 0.4], { name: 'lintel', sup: ['leg-1', 'leg1'] });
  for (const sx of [-1, 1]) add('brace', T, [sx * 1.05, 3.0, 0.1], [0.16, 0.9, 0.18], { rot: [0, 0, sx * 0.8], sup: ['lintel', 'leg' + sx], need: 1 });
  add('plank', 0x8a7862, [0, 3.95, 0.22], [1.8, 0.55, 0.06], { sup: ['lintel'], n: [0, 0, 1], str: 1.2 });   // the sign
  for (const z of [0.6, 1.8, 3.0]) add('rail', 0x5a4636, [0, 0.24, z], [1.4, 0.1, 0.24], { sup: ['base'] });   // sleepers
  for (const sx of [-1, 1]) add('rail', 0x3e3a36, [sx * 0.45, 0.32, 1.8], [0.08, 0.08, 3.8], { sup: ['base'] });
  return out;
}
// a jetty from the beach out over the shallows: pairs of piles down to the bed (opt.piles: the depth of each pair
// below the deck), stringers along them, deck boards, and a rail post or two at the end
export function dock(rng, decay = 0.4, opt = {}) {
  const piles = opt.piles || [1, 1.2, 1.5, 1.8, 2.1, 2.4], step = 3, deck = 1.0;
  const W = [0x8a7862, 0x7a6a58, 0x968a74], pick = (a) => a[Math.floor(rng() * a.length)];
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  piles.forEach((dep, i) => {
    for (const sx of [-1, 1]) add('post', age(0x5e4c3c, decay), [sx * 0.9, deck - dep / 2, i * step], [0.26, dep + 0.2, 0.26], { name: `p${i}${sx}`, ground: true });
  });
  for (let i = 0; i < piles.length - 1; i++) for (const sx of [-1, 1])
    add('beam', age(0x5e4c3c, decay), [sx * 0.9, deck + 0.05, i * step + step / 2], [0.2, 0.2, step + 0.2], { name: `s${i}${sx}`, sup: [`p${i}${sx}`, `p${i + 1}${sx}`] });
  const len = (piles.length - 1) * step;
  for (let k = 0; k < Math.round(len / 0.5); k++) {
    const z = 0.25 + k * 0.5, i = Math.min(piles.length - 2, Math.floor(z / step));
    if (rng() < decay * 0.15) continue;   // boards missing
    add('plank', age(pick(W), decay), [0, deck + 0.18, z], [2.3, 0.06, 0.45], { sup: [`s${i}-1`, `s${i}1`], n: [0, 1, 0] });
  }
  // a ramp down from the deck to the beach (opt.land: the sand's height where it lands, 3.5 m back)
  const land = (opt.land ?? 0) + 0.06, rl = 3.5, ang = Math.atan2(deck + 0.21 - land, rl), slen = Math.hypot(rl, deck + 0.21 - land);
  for (const sx of [-1, 1]) add('beam', age(0x5e4c3c, decay), [sx * 0.9, (deck + land) / 2, -rl / 2], [0.2, 0.18, slen], { name: `rs${sx}`, rot: [-ang, 0, 0], ground: true });
  for (let k = 0; k < 7; k++) {
    const f = (k + 0.5) / 7;
    add('plank', age(pick(W), decay), [0, land + 0.12 + (deck + 0.21 - land) * (1 - f) - 0.06, -rl * f], [2.3, 0.06, 0.48], { rot: [-ang, 0, 0], sup: ['rs-1', 'rs1'], n: [0, 1, 0] });
  }
  const e = piles.length - 1;
  for (const sx of [-1, 1]) add('rail', age(0x5e4c3c, decay), [sx * 0.9, deck + 0.75, e * step], [0.14, 1.1, 0.14], { sup: [`p${e}${sx}`] });
  return out;
}
