import * as THREE from 'three';
import { SIGN } from './crest.js';
import { VCAP, ARC, STAVE, HOOP, FIELDSTONES } from './destruct.js';
import { HOUSE, PIECES } from './config.js';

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
const BOARDS = new Set(['plank', 'siding', 'gable', 'door', 'loose', 'post', 'dpost', 'beam', 'brace', 'rafter', 'ridge', 'roofing']);

// A gable end: n upright boards from `base` up to the roof's underside, which falls from `apex` over the middle
// at `k` metres per metre out. Each board stops flat where the roof meets its outer edge and carries a wedge
// (standing on it) that fills the slope to its inner edge, so the boards meet the roof with no steps or gaps
// and nothing pokes through. The board in the middle of an odd number gets a wedge each way, meeting in a peak.
// opt: hex(i), name(i), grp, sup, n (face normal), and the boards' thickness.
function gableEnd(add, n, hw, z, base, apex, k, thick, opt) {
  const bw = (2 * hw) / n, roofAt = (x) => opt.profile ? opt.profile(Math.abs(x)) : apex - k * Math.abs(x) - 0.02;
  for (let i = 0; i < n; i++) {
    const x0 = -hw + i * bw, x1 = x0 + bw, hex = opt.hex(i), name = opt.name(i);
    const mid = x0 < -1e-6 && x1 > 1e-6, top = roofAt(mid ? Math.max(-x0, x1) : Math.max(Math.abs(x0), Math.abs(x1)));
    const h = top - base, box = h > 0.04;
    if (box) add('gable', hex, [(x0 + x1) / 2, base + h / 2, z], [bw, h, thick], { name, grp: opt.grp, sup: opt.sup, n: opt.n });
    const on = box ? { sup: [name] } : { name, sup: opt.sup };
    const wedge = (from, to) => {   // a wedge over [from, to], its upright side towards the middle
      const w = to - from, c = (from + to) / 2, right = c > 0;
      const rise = opt.profile ? Math.abs(roofAt(from) - roofAt(to)) : k * w;
      add('gable', hex, [c, Math.max(top, base) + rise / 2, z], [w, rise, thick], { geo: 'wedge', rot: [0, right ? 0 : Math.PI, 0], grp: opt.grp, n: opt.n, ...on });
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

// A barn: board-and-batten walls on a slab, a timber frame, a gable roof of one-piece segments (shingled boards, or
// bare boards; the gambrel is tin strips) on purlins, a bent metal ridge cap, barge boards and fascia, X-braced doors and
// a loft door under a hay beam. Bare wood with split boards and nailed-on repairs.
export function barn(rng, decay = 0, { form = Math.floor(rng()*3) } = {}) {
  const roofY = (x) => form === 1 ? (x <= 2 ? 9.5 - x*.5 : 8.5 - (x-2)*1.75) : 7.65 - .6625*x;
  const pick = (a) => a[Math.floor(rng() * a.length)];
  // Exposed timber, ranging from sun-bleached silver to dark, damp heartwood.
  const WOOD = pick([[0x968975, 0x82725f, 0x918778, 0x766a58],
    [0x8d8475, 0x7d7366, 0x9a9081, 0x756d60], [0x8e7a63, 0x837560, 0x706351, 0x978875]]);
  const W = () => pick(WOOD);
  const roof = pick([0x625c51, 0x62584c, 0x57544e]);
  const FRAME = 0x514333, GLASS = 0x302f2a, DARK = 0x241f19;
  const TRIM = 0x776953, EDGE = 0x645744;
  const wear = .39 + decay * .61;
  const out = [];
  const add = (kind, hex, pos, size, o = {}) => { out.push({ kind, hex, pos, size, ...o }); };
  const SIDES = [['E', 1], ['W', -1]], ENDS = [['N', 1], ['S', -1]];
  // A quarter of a roof in one-piece segments about a metre square, nC courses down the slope by nZ along it. Each course
  // is nailed to its own purlin, which lies across the rafters raf(u) names. at(u, v, z): u down the slope, v out of it.
  // The segments are the group roofEN ... (what decayBarn caves in), the gable-end ones rkEN, the bottom course evEN.
  const covering = (s, X, e, Z, { at, al, u0, u1, nC, nZ, zl, thick, geo, hex, raf, lap = 0 }) => {
    const SL = (u1 - u0) / nC, SW = zl / nZ, n = [X * Math.sin(al), Math.cos(al), 0];
    for (let j = 0; j < nC; j++) {
      const pur = `pur${s}${e}${j}`, u = u0 + SL * (j + 0.5);
      add('rafter', shade(FRAME, 1.12), at(u, -0.054, Z * (zl / 2 - 0.01)), [0.16, 0.1, zl - 0.02], { name: pur, grp: ['pur' + s + e], rot: [0, 0, -X * al], sup: raf(u), need: 2, cov: ['seg' + pur] });
      for (let q = 0; q < nZ; q++) add('roofing', hex(j), at(u, thick / 2 + (lap ? (j % 2) * 0.004 : 0), Z * SW * (q + 0.5)), [SL + lap, thick, SW - (lap ? 0.006 : 0)], {
        geo: geo(j, q), rot: [0, X < 0 ? Math.PI : 0, -al], sup: [pur], n, bare: !!lap,
        grp: ['roof', 'roof' + s, 'roof' + s + e, 'seg' + pur, ...(q === nZ - 1 ? ['rk' + s + e] : []), ...(j === nC - 1 ? ['ev' + s + e] : [])] });
    }
  };
  const T = 0.16, WALL = 4.86, END = 5;   // slab top; side walls' top (under the eaves); end walls' top (the gables stand on it)

  // foundation: stays put
  add('base', 0x726756, [0, T / 2, 0], [8.7, T, 12.7], { name: 'base', ground: true });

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
  for (const [e, Z] of ENDS) gableEnd(add, 8, 4, Z * 6.07, END, 9.02, 1, 0.14, { profile: form ? roofY : null, hex: W, name: (i) => `g${e}${i}`, grp: ['gable' + e, 'walls'], sup: ['tie' + e], n: [0, 0, Z] });
  if (form === 1) {
    // A torn-open haymow with a remaining stud, sill and a crooked cross rail.
    const loft = {sup:['tieN']};
    add('beam',FRAME,[0,5.08,6.19],[2.78,.19,.24],loft);
    add('post',FRAME,[.55,7.15,5.99],[.13,4.14,.16],{...loft,rot:[0,0,-.05]});
    add('trim',EDGE,[0,7.34,6.05],[2.07,.1,.14],{...loft,rot:[0,0,-.055]});
    add('trim',W(),[-.72,7.98,6.08],[.54,2.24,.115],{...loft,rot:[0,0,.026]});
    for (const x of [-2.61,2.61]) {
      const sup = ['f'+(x<0?'L':'R')+1];
      add('trim',0x2c2924,[x,2.51,6.144],[.87,1.46,.024],{sup,str:5});
      add('glass',0x241f1c,[x,2.51,6.17],[.88,1.47,.05],{sup});
      for (const y of [1.73,3.29]) add('trim',FRAME,[x,y,6.22],[1.03,.1,.11],{sup});
      add('trim',EDGE,[x,2.63,6.22],[.93,.065,.08],{sup,rot:[0,0,x<0?.04:-.21]});
      if (x<0) add('trim',FRAME,[x+.063,2.51,6.22],[.07,1.5,.08],{sup});
    }
  } else {
    // loft opening in a frame, its door swung right open, and the hay beam over it
    const loft = { sup: ['gN3', 'gN4'], n: [0, 0, 1] };
    add('trim', DARK, [0, 6.3, 6.16], [1.1, 1, 0.04], { name: 'loft', ...loft, str: 3 });
    for (const y of [5.74, 6.86]) add('trim', EDGE, [0, y, 6.17], [1.34, 0.12, 0.06], loft);
    for (const x of [-0.61, 0.61]) add('trim', EDGE, [x, 6.3, 6.17], [0.12, 1, 0.06], loft);
    add('trim', FRAME, [0, 7.25, 6.64], [0.2, 0.2, 1], loft);
    frameDoor(add, { hx: 0.67, hz: 6.2, y0: 5.8, w: 1.1, h: 1, dir: -1, open: 2, X: false, hex: W(), trim: EDGE, name: 'loftDoor', sup: ['gN4'], str: 2.2 });
  }
  // big doors: the left one shut, the right one swung open
  const dh = 3.6 - T;
  frameDoor(add, { hx: -1.2, hz: 6.14, y0: T, w: 1.2, h: dh, dir: 1, open: .08 + rng() * .64, hex: shade(W(), .69), trim: EDGE, name: 'doorL', grp: 'doors', sup: ['dpL'] });
  frameDoor(add, { hx: 1.2, hz: 6.14, y0: T, w: 1.2, h: dh, dir: -1, open: .73 + rng() * 1.12, hex: shade(W(), .69), trim: EDGE, name: 'doorR', grp: 'doors', sup: ['dpR'] });

  if (form === 0) {
    // roof. Each slope is worked out on a plane through (±2, 7) at 45 degrees (y = 9 - |x| at v = 0):
    // u runs down the slope from there, v out of it. Rafters run up to the ridge beam; the segments' undersides meet at
    // the peak; a bent cap covers it.
    const RP = (X, u, v) => [X * (2 + S2 * (u + v)), 7 + S2 * (v - u)];
    const RZ = [-5.8, -2.9, 0, 2.9, 5.8];
    add('ridge', FRAME, [0, 8.72, 0], [0.26, 0.3, 12], { name: 'ridge', sup: ['tieN', 'tieS'], cov: ['cap', 'roof'] });
    const U0 = -2 / S2, U1 = 3.1, RT = 0.2;   // the segments: from the peak to the eave, and their thickness
    for (const [s, X] of SIDES) {
      const top = (2 - 0.13) / S2, low = 2 / S2;   // rafters: from the ridge beam's face (x 0.13) to the wall's inner face (x 4)
      RZ.forEach((z, k) => add('rafter', FRAME, [...RP(X, (low - top) / 2, -0.11), z], [top + low, 0.22, 0.2], {
        name: `r${s}${k}`, rot: [0, 0, -X * Q], sup: ['plate' + s], req: ['ridge'],
        cov: z > 0 ? [`roof${s}N`] : z < 0 ? [`roof${s}S`] : [`roof${s}N`, `roof${s}S`] }));
      for (const [e, Z] of ENDS) {
        const raf = RZ.map((z, k) => (z * Z >= 0 ? `r${s}${k}` : null)).filter(Boolean);
        covering(s, X, e, Z, { at: (u, v, z) => [...RP(X, u, v), z], al: Q, u0: U0, u1: U1, nC: 6, nZ: 5, zl: 6.3, thick: RT, raf: () => raf,
          hex: () => shade(roof, 0.88 + rng() * 0.2), geo: () => 'roofing' + (rng() < wear * 0.4 ? 3 : Math.floor(rng() * 3)) });
        // barge board along the gable edge, its top just under the cap
        const bTop = -2 / S2 + 0.02, bLow = 3.12;
        add('trim', EDGE, [...RP(X, (bTop + bLow) / 2, 0.105), Z * 6.33], [bLow - bTop, 0.25, 0.06], { rot: [0, 0, -X * Q], sup: [`rk${s}${e}`], need: 3, n: [0, 0, Z] });
      }
      add('trim', EDGE, [X * 4.325, 4.787, 0], [0.05, 0.25, 12.6], { sup: [`ev${s}N`, `ev${s}S`], need: 4, n: [X, 0, 0] });   // fascia under the eave
    }
    const vc = RT + 0.012;   // the cap's arms rest on the top course
    const capH = (VCAP.L + VCAP.t) * S2, capTop = 9 + Math.SQRT2 * vc + VCAP.t * Math.SQRT2;
    add('cap', 0x5b5245, [0, capTop - capH / 2, 0], [2 * VCAP.L * S2, capH, 12.72], { geo: 'vcap', name: 'cap', sup: ['ridge'], n: [0, 1, 0] });
  } else {
    // Double-pitch gambrel or low gable. The two runs meet at the knee.
    const tin = form === 1, ridge = roofY(0);
    add('ridge', FRAME, [0,ridge-.19,0], [.24,.31,12.3], {name:'ridge',sup:['tieN','tieS'],cov:['roof']});
    add('cap', tin ? 0x644535 : FRAME, [0,ridge+.077,0], [.35,.17,12.74], {name:'cap',sup:['ridge'],holds:tin?PIECES.shingle.holds:0});
    for (const [s,X] of SIDES) {
      for (let k = 0; k < 2; k++) {
        const a = 2*k, b = k ? 4.25 : 2, y = roofY(a), drop = y - roofY(b);
        const len = Math.hypot(b-a,drop), angle = Math.atan2(drop,b-a);
        const rot = [0,0,-X*angle], n = [X*Math.sin(angle),Math.cos(angle),0];
        const at = (z,h) => [X*(a+b)/2+n[0]*h, y-drop/2+n[1]*h,z];
        for (let i = -2; i <= 2; i++) {
          add('rafter', FRAME, at(i*2.9,-.12), [len+.09,.24,.18], {
            name:'raf'+s+k+i, rot, sup:['plate'+s], req:['ridge'], cov:['roof'+s]});
        }
        if (tin) for (const [e,Z] of ENDS) {
          const id = s+e, name = (k ? 'lower' : 'roof')+id;
          add('beam', FRAME, at(Z*3.14,-.07), [.18,.14,6.28], {
            name, rot, grp:k ? ['sh'+id] : undefined,
            sup:[0,Z,2*Z].map(i=>'raf'+s+k+i), need:2});
          for (let i = 0; i < 3; i++) {
            const hex = tin ? pick([0x725043,0x655b50,0x865235,0x716e64,0x73523e,0x675b50]) : W();
            add('shingle', hex, at(Z*(i+.5)*2.1,.044), [len+.045,.088,2.095], {
              geo:(tin?'barnTin':'barnPlanks')+Math.floor(rng()*2), name:'cover'+id+k+i,
              grp:['sh'+id,'roof','roof'+s], rot, sup:[name], n, barnShakes:true, scrap:tin});
          }
          add('trim',EDGE,at(Z*6.31,-.058),[len,.18,.105],{rot,sup:[name]});
        }
      }
      if (!tin) {   // one straight slope of bare boards, over both runs of rafters
        const al = Math.atan(.6625), ca = Math.cos(al), sa = Math.sin(al), U1 = 4.25/ca + .02;
        const at = (u,v,z) => [X*(u*ca + v*sa), ridge - u*sa + v*ca, z];
        for (const [e,Z] of ENDS) {
          covering(s,X,e,Z,{at,al,u0:0,u1:U1,nC:5,nZ:5,zl:6.3,thick:.088,lap:.045,hex:W,
            geo:() => 'barnPlanks'+Math.floor(rng()*2), raf:u => [0,Z,2*Z].map(i=>'raf'+s+(u*ca>2?1:0)+i)});
          add('trim',EDGE,at(U1/2,-.058,Z*6.31),[U1,.18,.105],{rot:[0,0,-X*al],sup:['rk'+s+e],need:3});
        }
      }
      if (tin) add('trim',0x574336,[X*2.035,8.555,0],[.17,.12,12.63],{sup:['roof'+s]});
    }
    if (!tin) {
      // A low open implement shed along the east wall, with a broken outer bay.
      for (let i = -1; i <= 1; i++) {
        add('post', FRAME,[6.48,1.37,i*3.85],[.19,2.74,.19],{name:'shed'+i,ground:true});
        add('brace', W(),[6.48,2.18,i*3.85+(i>0?-.48:.48)],[.13,1.4,.15],{rot:[i>0?-Q:Q,0,0],sup:['shed'+i]});
      }
      add('beam',FRAME,[6.48,2.78,0],[.2,.18,8.42],{name:'eave',sup:['shed-1','shed0','shed1'],need:2});
      const ca = Math.cos(.42), sa = Math.sin(.42), at = (u,v,z) => [5.5 + u*ca + v*sa, 3.37 - u*sa + v*ca, z];
      for (let q=0; q<7; q++) {
        const z = (q-3)*1.2;
        add('rafter',FRAME,at(0,-.11,z),[3.08,.1,.09],{name:'shr'+q,rot:[0,0,-.42],sup:['eave'],req:['plateE'],cov:['shs'+q]});
        for (let j=0; j<3; j++) add('roofing',W(),at((j-1)*1.05,(j%2)*.004,z),[1.09,.11,1.194],{
          geo:'barnPlanks'+(q+j)%2,rot:[0,0,-.42],sup:['shr'+q],grp:['shs'+q],bare:true,n:[sa,ca,0]});
      }
    }
  }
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
  for (const d of out) if (BOARDS.has(d.kind)) d.salvage = d.kind === 'roofing' ? HOUSE.roofShare : 1;
  const torn = d => ['gN3','gN4'].includes(d.name) || d.sup?.some(n => ['gN3','gN4'].includes(n));
  const remains = decayBarn(form === 1 ? out.filter(d => !torn(d)) : out, rng, wear);
  const byName = new Map(remains.filter((d) => d.name).map((d) => [d.name, d]));
  for (const d of remains) {
    if (d.geo) continue;
    if (d.kind === 'plank' || d.kind === 'gable' || d.kind === 'door') {
      const full = d.kind === 'plank' && d.size[1] > 4;
      // A handful of boards still have a muted red stain under the eaves.
      const flecks = form === 1 && ['fL1','fR0','hdR','wE4','wW8','b5','gN2','gS4'].includes(d.name);
      const style = full ? (rng() < wear * .4 ? 3 : pick([1,1,2])) : 0;
      d.geo = (d.n[0] && d.kind === 'plank' ? 'barnSide' : 'barnEnd') + (flecks ? 4 : style);
    }
    if (d.batten && d.size[1] > 3) {
      const cut = .18 + rng() * wear * 1.64;
      d.pos[1] += cut / 2;
      d.size[1] -= cut;
    }
  }
  // A few repairs still nailed into surviving boards. A missing board leaves a gap.
  const patch = (hex, pos, size, rot, refs) => {
    const sup = refs.filter((n) => byName.has(n));
    if (sup.length) remains.push({kind:'trim', hex, pos, size, rot, sup, salvage:1});
  };
  for (const [s,X] of SIDES) {
    patch(0x594734, [4.236*X,2.95,-2.5], [.09,.2,1.92], [.23*X,0,0], [`w${s}2`,`w${s}3`,`w${s}4`]);
    patch(W(), [4.225*X,1.31,2.82], [.085,.24,3.5], [.09*X,0,0], [7,8,9,10].map(i => 'w'+s+i));
  }
  for (const [sd,x] of [['L',-1],['R',1]]) {
    patch(0x574a3c,[x*2.67,.92,6.224],[2.35,.22,.085],[0,0,x*.072],['f'+sd+1,'f'+sd+2]);
    if (form !== 1 && rng() < .63) patch(W(),[x*2.61,2.32,6.228],[2.56,.225,.09],[0,0,x*.53],['f'+sd+1,'f'+sd+2]);
    for (const y of [.61,3.23]) patch(0x392e23,[x*1.31,y,6.215],[.35,.12,.13],[0,0,0],[x<0?'dpL':'dpR']);
  }
  if (form !== 1) remains.planks = HOUSE.planks;   // (its roof gives planks too; a tin one gives scrap)
  return remains;
}

// Weather a barn. decay: 0 = old but whole ... 1 = falling apart.
// Only pieces nothing else stands on are taken away (missing shingles, boards, glass, trim, the ridge cap),
// so the support graph stays sound; past 0.65 a whole quarter of the roof can go, showing the rafters.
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
    for (const d of out) if (d.name === panel || grps(d).includes('sh' + panel.slice(4)) || grps(d).includes(panel)) gone.add(d);
  }
  const CHANCE = { shingle: 0.7, shake: 0.5, siding: 0.14, plank: 0.35, gable: 0.4, glass: 1, trim: 0.3, door: 0.4, loose: 0.5 };
  for (const d of out) {
    if (gone.has(d) || !loose(d) || d.geo === 'wedge') continue;   // (a gable's wedges stay: without one, the step shows)
    const p = d.barnShakes || d.bare ? .075 : d.name === 'cap' ? 0.6 : CHANCE[d.kind];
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

// Cedar posts with three strands of barbed wire. A rail fence (brace) also has a timber along the back of every span.
// A `core` post stands where another fence already has one: a slim pole hidden inside it, there only to hold this fence's wire.
export const FENCE_FACE=.094,FENCE_WIRE=.022;
export function fencePost(i,wood,wireYs,span,toNext=(y,z=.105)=>new THREE.Vector3(span,y,z),anchor=false,brace=false,core=false,topWire=[1.37,1.37]){
  const style=(i+(wood>>4))%3,top=anchor?1.54:brace?1.42+style*.04:1.29+style*.065;
  const wide=anchor?.265:.177+style*.009,name='p'+i,links=[name,'p'+(i+1)];
  const out=[
    {name,kind:'fpost',hex:wood,pos:[0,top/2,0],size:[wide,top,2*FENCE_FACE],geo:'cedar'+style,ground:true,unit:true,gain:.94-.08*wireYs.length},
    {kind:'fcap',hex:shade(wood,1.15),pos:[0,top+.026,0],size:[wide*.96,.052,.18],geo:style===1?'wedge':'taper',sup:[name],gain:.06}
  ];
  if(core)out.splice(0,2,{name,kind:'fpost',hex:wood,pos:[0,.58,0],size:[.09,1.16,.09],ground:true,gain:0});
  const front=new THREE.Vector3(0,0,1);
  function between(a,b,hex,thickness,geo,kind,gain){
    const W=strut(a,b,front);
    out.push({kind,geo,hex,pos:W.pos,quat:W.quat,size:[W.len,thickness,thickness],sup:links.slice(),need:2,gain});
  }
  wireYs.forEach((y,k)=>{
    const level=(style+k+i)%3;
    between(new THREE.Vector3(0,y,.105),toNext(y),level===2?0x695143:0x514d44,FENCE_WIRE,'barbs'+level,'wire',.08);
  });
  if(brace && wireYs.length){
    between(new THREE.Vector3(0,topWire[0],.105),toNext(topWire[1]),0x514d44,FENCE_WIRE,'barbs'+(style+i)%3,'wire',0);   // one more strand, above the rail
    const inset=y=>toNext(y,-.1);   // the back of the next post, whichever way it faces
    between(new THREE.Vector3(0,1.18,-.1),inset(1.18),shade(wood,.94),.148,'box','fcap',0);
    between(new THREE.Vector3(0,.19,-.12),inset(1.17),0x51483b,.028,'box','wire',0);
    if(!core)for(const y of [.2,1.18])out.push({kind:'fcap',hex:0x554c40,pos:[0,y,0],size:[wide+.023,.055,.212],sup:[name],gain:0});
  }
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

// Bolted grain bins. Each course stands on at least seven plates beneath it.
export function silo(rng, decay = 0) {
  const out = [], stage = decay < .28 ? 0 : decay < .72 ? 1 : 2;
  const add = (kind,hex,pos,size,opts) => out.push({kind,hex,pos,size,...opts});
  const R = 1.88 + rng()*.28, count = 6 + Math.floor(rng()*3);
  const course = 1.36, floor = .36, top = floor + count*course;
  const iron = [0x56574f,0x50493e,0x42342a][stage], trim = [0x82837a,0x776c59,0x674936][stage];
  const up = new THREE.Vector3(0,1,0);
  const bar = (a,b,width,hex,sup,face=up) => {
    const t = strut(new THREE.Vector3(...a),new THREE.Vector3(...b),face);
    add('rail',hex,t.pos,[t.len,width,width],{quat:t.quat,sup});
  };
  add('footing',0x8d8679,[0,floor/2,0],[R+.19,floor,R+.19],{geo:'cyl16',name:'pad',ground:true});
  const patterns = Array(12).fill(-1);
  for(let k=0;k<count;k++) {
    const y=floor+k*course;
    let gaps=0;
    for(let j=0;j<12;j++) {
      if(decay>.84 && k>1 && j>0 && gaps<2 && rng()<.075) { gaps++; continue; }
      const P=ringAt(ARC,j,R,y+course/2), name='s'+k+'_'+j;
      const wear=stage===2 && k>0 && rng()<.26 ? 1 : stage;
      // Avoid repeating the same leak above or beside another one.
      const choices = [0,1,2,3,4].filter(i => i !== patterns[j] && i !== patterns[j-1] && (j !== 11 || i !== patterns[0]));
      patterns[j] = wear ? choices[Math.floor(rng()*choices.length)] : 0;
      const geo='bin'+wear+patterns[j];
      add('sheet',shade(0xffffff,.86+.14*rng()),P.pos,P.size(course),{
        name,geo,rot:P.rot,n:P.n,str:7.2,grp:['walls','ring'+k],sup:[k?'ring'+(k-1):'pad'],need:k?7:1
      });
      const H=ringAt(HOOP,j,hoopOver(R),y+.044);
      add('rib',shade(trim,.8+.25*rng()),H.pos,H.size(k?.056:.12),{geo:'hoop',rot:H.rot,n:H.n,sup:[name]});
    }
  }
  // Steep standing-seam cone with a raised, louvred grain inlet.
  const eave=R+.19,rise=1.05+rng()*.51,t=.075;
  const rim=rimOn(top,eave,R,facetSheet(0,12,eave,0,rise,0,t).slope,t), peak=rim+rise;
  for(let j=0;j<12;j++) {
    if(stage===2 && j>0 && rng()<(decay-.72)*.63) continue;
    const C=facetSheet(j,12,eave,0,rise,rim,t), a=j*Math.PI/6;
    const tin=stage && rng()<decay*.32 ? 0x805941 : [0xa8a69a,0x888275,0x706353][stage];
    add('roofsheet',shade(tin,.84+.22*rng()),C.pos,[C.wid,t,C.len],{
      name:'tin'+j,grp:'roof',sup:['ring'+(count-1)],need:4,geo:C.geo,quat:C.quat,n:C.n
    });
    const edge = angle => [eave*Math.cos(angle),rim,eave*Math.sin(angle)];
    bar(edge(a),[0,peak,0],.055,trim,['tin'+j]);
    bar(edge(a),edge(a+Math.PI/6),.085,iron,['tin'+j]);
  }
  if(decay<.94) {
    add('vent',iron,[0,peak+.03,0],[.34,.5,.34],{geo:'cyl16',name:'inlet',sup:['roof'],need:4});
    for(const y of [.04,.15,.28]) {
      const r=y===.28?.46:.37;
      add('vent',trim,[0,peak+y,0],[r,.054,r],{geo:'cyl16',sup:['inlet']});
    }
  }
  // Ladder with a wraparound safety cage and extended handrails.
  const a=Math.PI/12, rot=[0,Math.PI/2-a,0];
  const at=(d,z,y)=>[(R+d)*Math.cos(a)-z*Math.sin(a),y,(R+d)*Math.sin(a)+z*Math.cos(a)];
  for(let k=0;k<count;k++) {
    const y=floor+k*course, sup=['s'+k+'_0'], h=course+(k===count-1?.78:0);
    for(const z of [-.26,.26]) {
      add('rail',iron,at(.26,z,y+h/2),[.055,h,.055],{rot,sup});
      add('rail',trim,at(.1,z,y+.22),[.05,.06,.35],{rot,sup});
    }
    for(let i=0;i<4;i++) if(stage!==2 || rng()>.12)
      add('rung',iron,at(.26,0,y+.24+i*course/4),[.52,.048,.048],{rot,sup});
    if(k<2) continue;
    const path=[[.26,-.26],[.51,-.4],[.88,-.27],[.98,0],[.88,.27],[.51,.4],[.26,.26]];
    for(let i=1;i<path.length;i++) bar(at(...path[i-1],y),at(...path[i],y),.04,trim,sup);
    for(const i of [1,3,5]) add('rail',trim,at(...path[i],y+course/2),[.033,course,.033],{rot,sup});
    if(k===count-1) for(let i=1;i<path.length;i++) bar(at(...path[i-1],top),at(...path[i],top),.04,trim,sup);
  }
  const door={sup:['s0_2','s0_3']};
  add('sheet',iron,[0,1.02,R],[1.06,1.29,.15],door);
  add('sheet',shade(trim,1.28),[0,1.02,R+.09],[.92,1.16,.06],door);
  for(const y of [.65,1.38]) add('rib',iron,[-.17,y,R+.14],[.67,.075,.055],door);
  add('rail',iron,[.31,1,R+.16],[.065,.48,.1],door);
  return out;
}

// An old water tower: four splayed, tapering steel legs on concrete piers, each leg in two halves; girts across
// every side at two heights and an X of diagonal straps between them; a walkway deck with a rim and a railing; a
// tank of twenty-four curved staves under three iron bands, and a vented tin roof; a ladder up to
// the walkway. An upper leg needs its lower half and at least one girt or strap at its corner; the deck needs all
// four upper legs. Knock out the bracing at a corner (or a leg) and the tank tips over and comes down.
export function waterTower(rng, decay = 0) {
  const pick = (a) => a[Math.floor(rng() * a.length)], rr = (a, b) => a + rng() * (b - a);
  const stage = decay < .28 ? 0 : decay < .72 ? 1 : 2;
  const frame = shade([0x66665f, 0x615b50, 0x5d4d41][stage], rr(.87, 1.05)), iron = [0x454238, 0x4a453d, 0x45372d][stage];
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
    add('leg', frame, lo.toArray(), [0.3, 3.05, 0.3], { geo: 'taper', name: `ll${k}`, grp: 'lleg', rot: L.rot, sup: [`f${k}`] });
    const mine = braces.filter((b) => b.keep && b.ends.includes(k)).map((b) => b.name);
    add('leg', shade(frame, 1.04), hi.toArray(), [0.24, 3.05, 0.24], { geo: 'taper', name: `ul${k}`, grp: 'uleg', rot: L.rot, req: [`ll${k}`], sup: mine, n: [L.sx * 0.7, 0, L.sz * 0.7] });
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
      add('tbrace', frame, pos, [S.len, 0.16, 0.08], { name: b.name, quat, sup, need });
    } else {
      const ya = 1.68, yb = 3.52, xa = along(k0), xb = along(k1);
      const S1 = strut(onSide(f, xa, ya, 0.025), onSide(f, xb, yb, 0.025), f.face);
      add('tbrace', shade(frame, 0.95), S1.pos, [S1.len, 0.12, 0.05], { name: b.name, quat: S1.quat, sup: [`ll${k0}`, `ll${k1}`], need: 1 });
      const S2_ = strut(onSide(f, xb, ya, 0.02), onSide(f, xa, yb, 0.02), f.face);
      add('tbrace', shade(frame, 0.95), S2_.pos, [S2_.len, 0.12, 0.04], { quat: S2_.quat, sup: [b.name] });
    }
  }
  // walkway deck on the legs' tops, its rim, a railing with a gap where the ladder comes up
  const legTop = LEGS[0].c.y + 3.05 * LEGS[0].dir.y, deckTop = legTop + 0.17;
  add('deck', frame, [0, deckTop - 0.08, 0], [4, 0.16, 4], { name: 'deck', sup: ['uleg'], need: 4 });   // lose any leg and the tank goes over
  const dk = { sup: ['deck'] };
  for (const sx of [-1, 1]) add('trim', shade(frame, 0.85), [sx * 2.03, deckTop - 0.1, 0], [0.06, 0.2, 4.12], dk);
  for (const sz of [-1, 1]) add('trim', shade(frame, 0.85), [0, deckTop - 0.1, sz * 2.03], [4, 0.2, 0.06], dk);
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
      if (stage === 2 && rng() < .38) continue;
      const len = b - a - 0.06, m = (a + b) / 2;
      for (const y of [0.45, 0.92]) add('rail', iron, ax === 'z' ? [m, deckTop + y, s * P] : [s * P, deckTop + y, m], ax === 'z' ? [len, 0.05, 0.05] : [0.05, 0.05, len], { sup: [na, nb] });
    }
  }
  // Steel shoes on the piers and knee braces under the overhanging deck.
  LEGS.forEach((L, k) => {
    const foot = legAt(L, .48);
    add('trim', iron, foot.toArray(), [.39, .14, .39], { sup: [`ll${k}`] });
    for (const axis of ['x', 'z']) {
      if (stage === 2 && rng() < .45) continue;
      const A = legAt(L, 5.08), B = legAt(L, deckTop - .17);
      B[axis] = Math.sign(A[axis]) * 1.86;
      const S = strut(A, B, axis === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0));
      add('rail', iron, S.pos, [S.len, .12, .09], { quat: S.quat, sup: [`ul${k}`, 'deck'], need: 2 });
    }
  });
  // A bolted riser under the deck. The lower pipe has snapped off on derelict towers.
  const pipe = [0x777368, 0x686357, 0x58483a][stage];
  const end = stage === 2 ? 2.75 : 0;
  add('rail', pipe, [0, (deckTop - 0.16 + end) / 2, 0], [0.16, deckTop - 0.16 - end, 0.16], { geo: 'cyl', name: 'riser', sup: ['deck'] });
  for (const y of [end + .08, 4.8, deckTop - .26])
    add('rail', iron, [0, y, 0], [.24, .16, .24], { geo: 'cyl', sup: ['riser'] });

  const TR = 1.7, fy = deckTop + 0.1, SH = 1.3;
  add('tank', iron, [0, deckTop + 0.05, 0], [TR, 0.1, TR], { geo: 'cyl16', name: 'tfloor', sup: ['deck'] });
  const hole = stage === 2 ? pick([1, 4, 7, 10]) : -1;
  for (let k = 0; k < 2; k++) for (let j = 0; j < 12; j++) {
    if (!k && j === hole) continue;
    const S = ringAt(STAVE, j - 0.5, TR, fy + SH * (k + 0.5));
    const pattern = !stage ? 0 : k ? 2 - (j % 3) : Math.floor(rng() * 3);
    const hex = shade(0xffffff, rr(0.86 - stage * 0.045, 1));
    add('tank', hex, S.pos, S.size(SH), { geo: 'tank' + stage + k + pattern, name: `t${k}_${j}`, grp: [`tring${k}`, 'walls'], sup: k ? ['tring0'] : ['tfloor'], need: k ? 8 : 1, rot: S.rot, n: S.n });
  }
  // Steel hoops hugging the foot, the joint and the eaves.
  for (const [y, k] of [[fy + 0.12, 0], [fy + SH, 0], [fy + 2 * SH - 0.12, 1]]) {
    const e = Math.min(y - fy, 2 * SH - (y - fy), Math.abs(y - fy - SH)), fat = TR * (1 + (STAVE.bulge * (e + 0.05)) / (SH / 2));
    for (let j = 0; j < 12; j++) {
      if ((!k && j === hole) || (stage === 2 && rng() < .12)) continue;
      const H = ringAt(HOOP, j - 0.5, hoopOver(fat), y);
      const band = rng() < stage * .16 ? pick(RUST) : iron;
      add('band', band, H.pos, H.size(0.1), { geo: 'hoop', sup: [`t${k}_${j}`], rot: H.rot, n: H.n });
    }
  }
  // Standing seams on the tin roof. Missing sheets expose the hollow tank.
  const tTop = fy + 2 * SH, RR = 1.86, t = 0.07, rh = 0.95;
  const rim = rimOn(tTop, RR, TR, facetSheet(0, 12, RR, 0, rh, 0, t).slope, t);
  const sheets = [[0x737066, 0x817f74, 0x787569], [0x686960, 0x777369, 0x655f54, 0x716c62], [0x60594d, 0x706759, 0x635749, 0x595448]][stage];
  for (let j = 0; j < 12; j++) {
    if (stage === 2 && (j === hole || j === (hole + 5) % 12)) continue;
    const C = facetSheet(j, 12, RR, 0, rh, rim, t);
    const name = `rs${j}`, roof = stage && (j * 5 + 1) % 12 < stage * 2 ? pick([0x704833, 0x795239]) : pick(sheets);
    add('roofsheet', roof, C.pos, [C.wid, t, C.len], { geo: 'tri', name, grp: 'roof', quat: C.quat, sup: ['tring1'], need: 3, n: C.n });
    const a = j * Math.PI / 6;
    const A = new THREE.Vector3(RR * Math.cos(a), rim, RR * Math.sin(a)), B = new THREE.Vector3(0, rim + rh, 0);
    B.lerp(A, .08);
    const seam = strut(A, B, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    add('trim', shade(roof, 1.2), seam.pos, [seam.len, .045, .05], { quat: seam.quat, sup: [name] });
  }
  const top = rim + rh;
  add('vent', iron, [0, top + .07, 0], [.19, .36, .19], { geo: 'cyl', name: 'vent', sup: ['roof'], need: 3 });
  for (const y of [.035, .14, .25])
    add('vent', sheets[0], [0, top + y, 0], [.24, .05, .24], { geo: 'cyl', sup: ['vent'] });
  add('vent', iron, [0, top + .31, 0], [.29, .08, .29], { geo: 'cyl', sup: ['vent'] });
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
    add('rung', stage && rng() < .5 ? pick(RUST) : iron, [0, y, LZ], [0.44, 0.05, 0.05], { sup: y < 3 ? ['rl0', 'rl1'] : ['ru0', 'ru1'] });
  }
  for (const d of out) if (d.kind === 'leg' || d.kind === 'tbrace' || d.kind === 'deck') d.salvage = 1;
  return out;
}

// The top of a chimney: a corbelled band, four walls round an open flue, and the soot-dark flue going down inside,
// so it reads as a hollow stack. It stands on `sup`; the walls go to yTop. o.name names the flue (main.js puffs smoke there).
function chimneyTop(add, x, z, w, d, yTop, hex, sup, o = {}) {
  const t = 0.11, rh = 0.36, y = yTop - rh / 2, on = { sup, n: [0, 1, 0] };
  add('trim', shade(hex, 0.92), [x, yTop - rh - 0.05, z], [w + 0.14, 0.12, d + 0.14], on);   // (its top just above the stack's)
  for (const sx of [-1, 1]) add('trim', hex, [x + sx * (w / 2 - t / 2), y, z], [t, rh, d], on);
  for (const sz of [-1, 1]) add('trim', hex, [x, y, z + sz * (d / 2 - t / 2)], [w - 2 * t, rh, t], on);
  add('trim', 0x1a1614, [x, yTop - rh + 0.02, z], [w - 2 * t, 0.04, d - 2 * t], { ...on, name: o.name });
}

// ---------- Coast and foothill buildings ----------
// A small timber building: corner posts on a footing, plates, walls, a door on the front (+z), a window in each side,
// and a pitched roof of one-piece segments (boards with their shingles on) laid on rafters, under a bent ridge cap.
// Board walls (the fishing shack) are narrow upright boards with battens over the seams, round a framed door with a
// header board over it and framed windows. Log walls (the cabin) are saddle-notched: the side walls sit half a log
// higher than the front and back, so at each corner the logs cross one over the other, with half logs at the foot of
// the sides and the top of the front and back to square it off; the door and windows are cut through the logs and
// lined with jambs, the windows with a sill and a glazing bar.
function hut(rng, decay, { w, d, h, logs, WOOD, roofHex }) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const W = () => age(pick(WOOD), decay), FRAME = age(0x5e4c3c, decay), TRIM = age(logs ? 0x5a4632 : 0x8a8a80, decay);
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const hw = w / 2, hd = d / 2, R = 0.18, C = 0.36, DOOR = logs ? 2.0 : 2.2;   // log radius and course; the door's top
  add('base', 0x8a8274, [0, 0.1, 0], [w + 0.4, 0.2, d + 0.4], { name: 'base', ground: true });
  const ps = logs ? 0.18 : 0.24;   // (inside the wall, clear of its outer face and the plates' ends)
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add('post', FRAME, [sx * hw, 0.21 + h / 2, sz * hd], [ps, h + 0.02, ps], { name: `c${sx}${sz}`, sup: ['base'], cov: ['walls'] });
  for (const sx of [-1, 1]) add('beam', FRAME, [sx * hw, 0.3 + h, 0], [0.24, 0.22, d + 0.2], { name: 'plate' + sx, sup: [`c${sx}-1`, `c${sx}1`], cov: ['roof'] });
  for (const sz of [-1, 1]) add('beam', FRAME, [0, 0.3 + h, sz * hd], [w + 0.2, 0.22, 0.24], { name: 'tie' + sz, sup: [`c-1${sz}`, `c1${sz}`], cov: ['roof'] });
  const WIN = { y0: logs ? 1.46 : 1.4, y1: logs ? 2.18 : 2.1, half: logs ? 0.45 : 0.4, z: logs ? 0.75 : 0 };   // (the cabin's forward, clear of its chimney)
  // walls: along x (front and back) or z (the sides), `fixed` the wall's line, a door or a window cut in it
  const wall = (along, len, fixed, normal, sup, door, win) => {
    const P = (c, y) => (along === 'x' ? [c, y, fixed] : [fixed, y, c]);
    if (logs) {
      const lift = along === 'z' ? R : 0, rot = along === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      const log = (a, b, y, rv = R) => {   // a log from a to b along the wall (rv: its height, for the half logs)
        const size = along === 'x' ? [R, b - a, rv] : [R, b - a, rv];   // radius across, length, radius up (as laid)
        add('plank', W(), P((a + b) / 2, y), along === 'x' ? [rv, b - a, R] : size, { geo: 'cyl', rot, grp: ['walls'], sup, n: normal });
      };
      const end = len / 2 + 0.25;   // past the corner, over the crossing log
      if (along === 'z') log(-end, end, 0.2 + R / 2, R / 2);   // half log along the foot of the side
      for (let k = 0; k < Math.round(h / C); k++) {
        const y = 0.38 + k * C + lift;
        if (door && y < DOOR) { log(-end, -0.55, y); log(0.55, end, y); }
        else if (win && y > WIN.y0 && y < WIN.y1) { log(-end, WIN.z - WIN.half, y); log(WIN.z + WIN.half, end, y); }
        else log(-end, end, y);
      }
      if (along === 'x') log(-end, end, 0.38 + Math.round(h / C) * C - R / 2, R / 2);   // half log along the top of the front and back
    } else {
      len += along === 'x' ? 0.06 : 0.26;   // the front and back reach the sides' boards, the sides cover their ends: closed corners
      const n = Math.round(len / 0.4), bw = len / n;
      for (let i = 0; i < n; i++) {
        const c = -len / 2 + (i + 0.5) * bw;
        if (door && Math.abs(c) < 0.5) continue;
        add('plank', W(), P(c, 0.21 + (h - 0.01) / 2), along === 'x' ? [bw, h - 0.01, 0.1] : [0.1, h - 0.01, bw], { grp: ['walls'], sup, n: normal });   // (just clear of the footing)
      }
      for (let i = 1; i < n; i++) {   // battens over the seams
        const c = -len / 2 + i * bw;
        if ((door && Math.abs(c) < 0.6) || (win && Math.abs(c) < WIN.half + 0.12)) continue;
        const o = fixed + Math.sign(fixed) * 0.065;
        add('trim', shade(W(), 0.9), along === 'x' ? [c, 0.2 + h / 2, o] : [o, 0.2 + h / 2, c], along === 'x' ? [0.07, h, 0.03] : [0.03, h, 0.07], { grp: ['walls'], sup, n: normal });
      }
      if (door) add('plank', W(), [0, (DOOR + 0.1 + 0.2 + h) / 2, fixed + 0.006], [2 * bw + 0.02, 0.2 + h - DOOR - 0.1, 0.1], { grp: ['walls'], sup, n: normal });   // over the door (a hair proud of its neighbours)
    }
  };
  wall('x', w, hd + 0.08, [0, 0, 1], ['tie1'], true, false);
  wall('x', w, -hd - 0.08, [0, 0, -1], ['tie-1'], false, false);
  for (const sx of [-1, 1]) wall('z', d, sx * (hw + 0.08), [sx, 0, 0], ['plate' + sx], false, true);
  // the door, its jambs and head (log walls: jambs the depth of the logs, the log over it for a head), a handle
  const dz = hd + 0.08, dh = DOOR - 0.2, on = { sup: ['tie1'], n: [0, 0, 1] };
  add('door', age(0x6e5a48, decay), [0, 0.2 + dh / 2, dz + 0.06], [0.95, dh, 0.08], on);
  add('trim', 0x2a2420, [0.33, 0.2 + dh * 0.5, dz + 0.115], [0.05, 0.14, 0.03], on);
  if (logs) for (const sx of [-1, 1]) add('trim', TRIM, [sx * 0.5125, 0.2 + dh / 2, dz], [0.075, dh, 0.3], on);
  else {
    for (const sx of [-1, 1]) add('trim', TRIM, [sx * 0.525, 0.2 + dh / 2, dz + 0.08], [0.1, dh, 0.06], on);   // (the head sits on them)
    add('trim', TRIM, [0, DOOR + 0.05, dz + 0.08], [1.15, 0.1, 0.06], on);
  }
  // a window in each side: glass, a glazing bar across it, and its frame (log walls: jambs and a sill in the cut)
  for (const sx of [-1, 1]) {
    const x = sx * (hw + 0.08), wy = (WIN.y0 + WIN.y1) / 2, wh = WIN.y1 - WIN.y0, wo = { sup: ['plate' + sx], n: [sx, 0, 0] };
    if (logs) {
      const gy = wy + 0.03, gh = wh - 0.06;   // above the sill
      add('glass', 0x2c2e36, [x, gy, WIN.z], [0.04, gh, 2 * WIN.half - 0.1], wo);
      add('trim', TRIM, [x + sx * 0.035, gy, WIN.z], [0.03, 0.05, 2 * WIN.half - 0.1], wo);
      for (const sz of [-1, 1]) add('trim', TRIM, [x, gy, WIN.z + sz * (WIN.half - 0.025)], [0.36, gh, 0.05], wo);
      add('trim', TRIM, [x + sx * 0.03, WIN.y0 + 0.03, WIN.z], [0.42, 0.06, 2 * WIN.half], wo);
    } else {
      const gx = x + sx * 0.07;
      add('glass', 0x2c2e36, [gx, wy, 0], [0.04, wh, 2 * WIN.half], wo);
      add('trim', TRIM, [gx + sx * 0.03, wy, 0], [0.02, 0.04, 2 * WIN.half], wo);
      for (const sy of [-1, 1]) add('trim', TRIM, [x + sx * 0.08, wy + sy * (wh / 2 + 0.04), 0], [0.06, 0.08, 2 * WIN.half + 0.16], wo);
      for (const sz of [-1, 1]) add('trim', TRIM, [x + sx * 0.08, wy, sz * (WIN.half + 0.04)], [0.06, wh, 0.08], wo);
    }
  }
  // roof: ridge, rafters, segments on them
  const rise = w * 0.32, ang = Math.atan2(rise, hw), slope = Math.hypot(hw + 0.4, rise + 0.3);
  // gable ends, front and back, closing the triangle up to the underside of the roof panels
  const k = rise / hw, apex = 0.45 + h + rise + 0.1 * k - 0.05 / Math.cos(ang);
  for (const sz of [1, -1]) gableEnd(add, Math.max(5, Math.round(w / 0.8)), hw, sz * (hd + 0.08), (logs ? 0.3 : 0.4) + h, apex, k, 0.1,
    { hex: W, name: (i) => `g${sz}${i}`, grp: ['walls', 'gables'], sup: ['tie' + sz], n: [0, 0, sz] });
  add('ridge', FRAME, [0, 0.4 + h + rise, 0], [0.2, 0.22, d + 0.4], { name: 'ridge', sup: ['tie-1', 'tie1'], cov: ['roof'] });
  const cy = 0.45 + h + rise / 2, sa = Math.sin(ang), ca = Math.cos(ang), RT = 0.18;   // RT: a segment's thickness
  for (const sx of [-1, 1]) {
    // u down the slope from its middle, v out of it from the segments' underside
    const at = (u, v, z) => [sx * (hw / 2 + 0.1 + u * ca + (v - 0.05) * sa), cy - u * sa + (v - 0.05) * ca, z];
    const nC = Math.round(slope / 0.85), nz = Math.round((d + 0.6) / 1.15), SL = slope / nC, SW = (d + 0.6) / nz;
    const u0 = -(hw / 2 + 0.02) / ca, u1 = (hw / 2 - 0.1) / ca;   // rafters: from the ridge's face to the wall
    for (let q = 0; q < nz; q++) {
      const z = -(d + 0.6) / 2 + (q + 0.5) * SW, raf = `raf${sx}_${q}`;
      add('rafter', FRAME, at((u0 + u1) / 2, -0.054, z), [u1 - u0, 0.1, 0.08], { name: raf, rot: [0, 0, -sx * ang], sup: ['plate' + sx, 'ridge'], need: 2, cov: ['seg' + raf] });
      for (let j = 0; j < nC; j++) add('roofing', age(shade(roofHex, 0.88 + rng() * 0.18), decay), at(-slope / 2 + (j + 0.5) * SL, RT / 2, z), [SL, RT, SW], {
        geo: 'roofing' + ((j * 3 + q * 5 + (sx > 0 ? 1 : 0)) % 4), rot: [0, sx < 0 ? Math.PI : 0, -ang], sup: [raf], grp: ['roof', 'seg' + raf], n: [sx * sa, ca, 0] });
    }
  }
  // the ridge cap: a chevron squeezed to the pitch, its arms resting on the segments' top where they meet
  const top0 = cy + (RT - 0.05) * ca + (hw / 2 + 0.1 + (RT - 0.05) * sa) * Math.tan(ang) + 0.008;   // the segments' top surface over the middle
  const Wc = 0.5, H = (k * Wc * (VCAP.L + VCAP.t)) / (2 * VCAP.L), capTop = top0 + 0.004 + (2 * VCAP.t * H) / (VCAP.L + VCAP.t);
  add('cap', shade(roofHex, 0.8), [0, capTop - H / 2, 0], [Wc, H, d + 0.7], { geo: 'vcap', name: 'cap', sup: ['ridge'], n: [0, 1, 0] });
  return out;
}
export function shack(rng, decay=.5) {
  const out=[], wood=age(0x67503b,decay), trim=age(0x998974,decay);
  const paint=age([0x716e62,0x795b4b,0x665d4f][Math.floor(rng()*3)],decay);
  const add=(kind,hex,pos,size,opt={})=>out.push({kind,hex,pos,size,sup:['base'],...opt});
  for(const x of [-1.46,1.46]) for(const z of [-1.54,1.52,2.62])
    add('post',wood,[x,.19,z],[.22,.62,.22],{ground:true,sup:[],name:'foot'+x+z});
  add('base',wood,[0,.48,.54],[3.46,.18,4.55],{name:'base',ground:true,sup:[]});
  for(let i=0;i<6;i++) add('plank',shade(0x988065,.8+rng()*.28),[0,.6,1.78+i*.19],[3.46,.08,.18]);
  for(let i=0;i<2;i++) add('beam',wood,[-.76,.42-i*.21,2.97+i*.32],[1.36,.2,.34]);
  // Lean-to roof rising toward the water. Cut each side board to its own height.
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const t=(i-2.5)*.56;
      for(const side of [true,false]){
        const z=side?t:s*1.68, h=2.55+.22*z+(side?.055:0);
        const style=rng()<.28?4:rng()<.45+decay*.35?1:0;
        add('plank',shade(rng()<.84?0x90816f:paint,.78+rng()*.34),
          side?[s*1.68,.57+h/2,z]:[t,.57+h/2,z],side?[.11,h,.56]:[.56,h,.11],
          {geo:(side?'barnSide':'barnEnd')+style,n:side?[s,0,0]:[0,0,s]});
      }
    }
    for(const t of [-1,1]){
      const h=2.55+.37*t;
      add('post',trim,[s*1.68,.57+h/2,t*1.68],[.16,h,.16],{name:'corner'+s+t});
    }
    add('beam',wood,[s*1.72,3.12,0],[.15,.19,4.15],{rot:[-.217,0,0]});
    add('post',wood,[s*1.51,1.73,2.64],[.13,2.2,.13],{name:'porch'+s});
    add('brace',wood,[s*1.29,2.54,2.64],[.1,.66,.1],{rot:[0,0,s*.74]});
  }
  add('ridge',wood,[0,3.49,1.68],[3.93,.18,.17],{name:'ridge',sup:['corner-11','corner11']});
  add('beam',wood,[0,2.86,2.64],[3.52,.15,.15],{name:'awning',sup:['porch-1','porch1']});
  for(let i=0;i<10;i++){
    const x=(i-4.5)*.39, tin=shade(rng()<decay*.45?0x71513f:0x605c54,.82+rng()*.3);
    add('roofsheet',tin,[x,3.22,0],[4.22,.063,.389],{geo:'barnTin'+i%2,rot:[-.217,-Math.PI/2,0],name:'tin'+i,sup:['ridge'],n:[0,1,0]});
    add('trim',shade(tin,1.3),[x-.18,3.27,0],[.034,.055,4.22],{rot:[-.217,0,0],sup:['tin'+i]});
    add('roofsheet',shade(tin,.93),[x,3.05,2.33],[.388,.065,1.25],{rot:[.24,0,0],sup:['awning'],n:[0,1,0]});
  }
  add('door',shade(paint,.75),[-.76,1.65,1.77],[.96,2,.085],{name:'entry',geo:'barnEnd0'});
  for(const x of [-1.28,-.24]) add('trim',trim,[x,1.65,1.81],[.09,2.1,.12]);
  add('trim',trim,[-.76,2.66,1.8],[1.16,.1,.14]);
  add('trim',wood,[-.76,1.16,1.84],[.1,1.19,.06],{rot:[0,0,-.8],sup:['entry']});
  add('loose',0xc19d62,[-.41,1.59,1.87],[.1,.1,.09],{sup:['entry']});
  for(const side of [0,1,-1]){
    const win=(kind,c,x,y,w,h,d)=>add(kind,c,side?[side*1.79,y,x]:[.76+x,y,1.79],side?[d,h,w]:[w,h,d]);
    win('glass',0x344448,0,2.04,1.18,.88,.08);
    for(const t of [-1,0,1]){
      win('trim',trim,t*.59,2.04,t?.08:.04,.95,.13);
      win('trim',trim,0,2.04+t*.44,1.28,t?.09:.04,t<0?.23:.14);
    }
  }
  add('crate',wood,[1.03,.89,2.17],[.81,.5,.58]);
  for(let i=0;i<3;i++){
    const x=.77+i*.25;
    add('loose',i===1?0xc69a49:0xaf4e31,[x,1.21,2.17],[.11,.32,.11],{geo:'cyl'});
    add('loose',trim,[x,1.29,2.17],[.114,.08,.114],{geo:'cyl'});
  }
  return out;
}

// ---------- Farmhouses ----------
// Clapboard walls: courses of thin boards, each tipped out at the bottom (CLAP.tilt) so its lower edge laps over the
// top of the course below. What's laid over the boards (corner boards, shutters) stands off at LIP, past the boards'
// lips; the trim round openings and the bands (frieze, belt) run the full depth from the wall face out to OUT, and the
// boards stop against them. So nothing lies flat on anything else and nothing pokes through.
const CLAP = { p: 0.3, bh: 0.34, t: 0.03, tilt: 0.12 }, LIP = 0.08, OUT = 0.12, CW = 0.1;
const CLAP_C = Math.cos(CLAP.tilt), CLAP_S = Math.sin(CLAP.tilt);

// The four walls of a house 2hw by 2hd, front (+z) first. For each: the half-length along it, where a point
// (u along the wall as seen from outside, y, o out from its face) is, how a box (along, up, out) is sized, how a
// board tipped out at the bottom by t is turned, which way it faces, and the frame member its boards hang from.
function houseWalls(hw, hd) {
  const W = (key, L, at, sz, rot, n, top) => ({ key, L, at, sz, rot, n, top });
  return [
    W('N', hw, (u, y, o) => [u, y, hd + o], (a, b, c) => [a, b, c], (t) => [-t, 0, 0], [0, 0, 1], 'tieN'),
    W('S', hw, (u, y, o) => [-u, y, -hd - o], (a, b, c) => [a, b, c], (t) => [t, 0, 0], [0, 0, -1], 'tieS'),
    W('E', hd, (u, y, o) => [hw + o, y, -u], (a, b, c) => [c, b, a], (t) => [0, 0, t], [1, 0, 0], 'plateE'),
    W('W', hd, (u, y, o) => [-hw - o, y, u], (a, b, c) => [c, b, a], (t) => [0, 0, -t], [-1, 0, 0], 'plateW'),
  ];
}

// A gable roof over walls 2hw by 2hd whose tops (the frieze) are at yTop, rising k metres a metre, its ridge along z:
// a ridge beam, rafters, and roofing laid on them in segments about a metre square, each one a single piece: sheathing
// boards with their shingles nailed on (roofing0..3 in destruct.js), so the storm takes both together. A quarter's
// segments are the group roofEN ..., its gable-end ones rkEN, its bottom course evEN (what the barge boards, fascia and
// soffit hang from). Then barge boards, fascia and a ridge cap bent to the pitch. The segments' undersides meet along
// the peak and clear the frieze's outer edge; the eaves overhang `over`, the gables `rake`.
function gableRoof(add, rng, o) {
  const { hw, hd, yTop, k, roof, edge, over = 0.45, rake = 0.35, RT = 0.2 } = o;   // RT: a segment's thickness, boards and shingles
  const al = Math.atan(k), ca = Math.cos(al), sa = Math.sin(al);
  const Yu = yTop + 0.005 + k * (hw + OUT), Lp = (hw + over) / ca, zl = hd + rake;
  const RP = (X, u, v) => [X * (u * ca + v * sa), Yu - u * sa + v * ca];   // u down the slope from the peak, v out of it
  add('ridge', 0x5e4c3c, [0, Yu - 0.1 * k - 0.12, 0], [0.2, 0.24, 2 * hd], { name: 'ridge', sup: ['tieN', 'tieS'], cov: ['roof'] });
  // Continuous nailer under the cap closes the seam between the two angled roof decks.
  add('trim', shade(roof, .74), [0, Yu + .075, 0], [.23, .18, 2 * zl], { sup: ['ridge'] });
  const Uend = Lp + 0.06, nC = Math.max(3, Math.round(Lp / 0.85)), SL = Lp / nC, nz = Math.max(2, Math.round(zl / 1.15)), SW = zl / nz;
  const Wc = 0.64, H = (k * Wc * (VCAP.L + VCAP.t)) / (2 * VCAP.L), ue = Wc / 2 / ca;
  const vc = RT + 0.012, capTop = Yu + vc / ca + (2 * VCAP.t * H) / (VCAP.L + VCAP.t);
  for (const [s, X] of [['E', 1], ['W', -1]]) {
    const n = [X * sa, ca, 0];
    for (const [e, Z] of [['N', 1], ['S', -1]]) {
      for (let q = 0; q < nz; q++) {
        const z = Z * SW * (q + 0.5), raf = `raf${s}${e}${q}`, u0 = (0.1 + 0.12 * sa) / ca, u1 = (hw - 0.03) / ca;
        add('rafter', 0x6b5644, [...RP(X, (u0 + u1) / 2, -0.064), z], [u1 - u0, 0.12, 0.08], { name: raf, rot: [0, 0, -X * al], sup: ['plate' + s, 'ridge'], need: 2, cov: ['seg' + raf] });
        for (let j = 0; j < nC; j++) {
          add('roofing', shade(roof, (j % 2 ? 1 : 0.92) * (0.94 + rng() * 0.12)), [...RP(X, SL * (j + 0.5), RT / 2), z], [SL, RT, SW], {
            geo: 'roofing' + ((j * 3 + q * 5 + (X > 0 ? 1 : 0)) % 4), rot: [0, X < 0 ? Math.PI : 0, -al], sup: [raf], n,
            grp: ['roof', 'roof' + s, `roof${s}${e}`, 'seg' + raf, ...(q === nz - 1 ? [`rk${s}${e}`] : []), ...(j === nC - 1 ? [`ev${s}${e}`] : [])] });
        }
      }
      // The inner rake laps the siding. Close the outer rake joint under the ridge cap.
      const end = { sup: [`rk${s}${e}`], need: Math.ceil(nC / 2) };   // (a barge board needs half the segments it is nailed to)
      const slope = [0, 0, -X * al];
      add('trim', shade(edge, .84), [...RP(X, Lp / 2, -.056), Z * (hd + .092)],
        [Lp, .13, .075], { rot: slope, ...end, n: [0,0,Z] });
      const bS = .1 * k + .01;
      if (X === 1) add('trim', edge, [0, Yu + vc / ca - .18, Z * (zl + .026)],
        [.27, .27, .054], { rot: [0, 0, Math.PI / 4], sup: ['ridge'], n: [0,0,Z] });
      add('trim', edge, [...RP(X, (bS + Uend) / 2, (vc - .094) / 2), Z * (zl + 0.025)], [Uend - bS, vc + .106, 0.05], { rot: [0, 0, -X * al], ...end, n: [0, 0, Z] });
    }
    const xu = hw + over, yu = Yu - Lp * sa;   // fascia under the eave, its top at the panels' lower edge
    // Box in the eaves between the fascia and the wall with solid end returns.
    const span = over - LIP, center = X * (xu - span / 2);
    for (const Z of [-1, 1]) {
      const sup = ['ev' + s + (Z > 0 ? 'N' : 'S')], need = Math.ceil(nz / 2);
      add('trim', shade(edge, .76), [center, yu - .12, Z * zl / 2], [span, .061, zl], { sup, need, n: [0,-1,0] });
      add('trim', edge, [center, yu - .06, Z * (zl - .04)], [span, .15, .08], { sup, n: [0,0,Z] });
      add('trim', edge, [center, yu + k * span / 2, Z * (zl - .04)], [span, k * span, .08],
        { geo: 'wedge', rot: [0, X > 0 ? 0 : Math.PI, 0], sup, n: [0,0,Z] });
    }
    add('trim', edge, [X * (xu + 0.025), yu - 0.1, 0], [0.05, 0.2, 2 * zl], { sup: [`ev${s}N`, `ev${s}S`], need: nz, n: [X, 0, 0] });
  }
  // the ridge cap: a chevron squeezed to the pitch, its arms resting on the top courses where they end
  add('cap', shade(roof, 0.85), [0, capTop - H / 2, 0], [Wc, H, 2 * zl + 0.1], { geo: 'vcap', name: 'cap', sup: ['ridge'], n: [0, 1, 0] });
  return { Yu, zl };
}

// A porch across the front (+z) of a house 2hw wide: a stone plinth under a deck of boards, steps up, turned posts
// on plinth blocks under capitals, a beam, railings with balusters, and a shed roof of shingles from the beam back
// to a band on the wall (its underside at attachY), with a fascia and rake boards.
function porch(add, rng, o) {
  const { hw, hd, depth, floorY = 0.5, beamTop, attachY, xs, steps, deck, post, roof, edge, railHex } = o;
  const PW = hw + OUT, z0 = hd + LIP, zf = hd + depth, pz = zf - 0.2;
  add('base', 0x7e776a, [0, (floorY - 0.06) / 2, (z0 + zf) / 2], [2 * PW, floorY - 0.06, zf - z0], { name: 'pbase', ground: true });
  const nb = Math.max(4, Math.round((zf + 0.03 - z0) / 0.3)), bw = (zf + 0.03 - z0) / nb;
  for (let i = 0; i < nb; i++) add('plank', shade(deck, 0.93 + rng() * 0.14), [0, floorY - 0.03, z0 + (i + 0.5) * bw], [2 * PW, 0.06, bw - 0.012], { ground: true, n: [0, 1, 0] });
  const nS = Math.max(1, Math.round(floorY / 0.2)), rise = floorY / (nS + 1);
  for (let i = 1; i <= nS; i++) {
    const za = zf + (nS - i) * 0.3;
    add('plank', shade(deck, 0.9 + rng() * 0.1), [(steps[0] + steps[1]) / 2, (rise * i) / 2, za + 0.15], [steps[1] - steps[0], rise * i, 0.3], { ground: true, n: [0, 1, 0] });
  }
  const capY = beamTop - 0.2, sh0 = floorY + 0.3, sh1 = capY - 0.14;
  xs.forEach((x, i) => {
    add('post', post, [x, floorY + 0.15, pz], [0.24, 0.3, 0.24], { name: `pb${i}`, sup: ['pbase'] });
    add('post', post, [x, (sh0 + sh1) / 2, pz], [0.075, sh1 - sh0, 0.075], { geo: 'cyl16', name: `pp${i}`, sup: [`pb${i}`] });
    add('post', post, [x, capY - 0.07, pz], [0.22, 0.14, 0.22], { name: `pc${i}`, sup: [`pp${i}`] });
  });
  add('beam', post, [0, beamTop - 0.1, pz], [2 * PW, 0.2, 0.2], { name: 'pbeam', sup: xs.map((_, i) => `pc${i}`) });
  // railings: a run between each pair of posts (not across the steps) and down each end to the wall
  const run = (a, b, along) => {
    const len = b - a, c = (a + b) / 2, at = (u, y) => (along === 'x' ? [u, y, pz] : [along, y, u]), sz = (u, y, t) => (along === 'x' ? [u, y, t] : [t, y, u]);
    const top = floorY + 0.9, bot = floorY + 0.12, nm = `rl${a.toFixed(2)}${along}`;
    add('trim', railHex, at(c, bot), sz(len, 0.05, 0.07), { name: nm, sup: ['pbase'] });
    add('trim', railHex, at(c, top), sz(len, 0.06, 0.09), { sup: [nm] });
    const n = Math.max(1, Math.round(len / 0.3)), hb = top - 0.03 - (bot + 0.025);
    for (let j = 1; j < n; j++) add('trim', railHex, at(a + (j * len) / n, bot + 0.025 + hb / 2), sz(0.045, hb, 0.045), { sup: [nm] });
  };
  const sx = [...xs].sort((a, b) => a - b);
  for (let i = 0; i + 1 < sx.length; i++) if (!(sx[i] < steps[0] && sx[i + 1] > steps[1])) run(sx[i] + 0.075, sx[i + 1] - 0.075, 'x');
  for (const x of [sx[0], sx[sx.length - 1]]) run(hd + OUT, pz - 0.075, x);
  // the roof: rafters from the band on the wall to the beam, one-piece segments of boards and shingles on them (as on
  // the house), a fascia, rake boards
  const zw = hd + OUT, yA = attachY, rn = pz + 0.1 - zw, be = Math.atan((yA - beamTop) / rn), cb = Math.cos(be), sb = Math.sin(be);
  const tq = 0.08, Lr = (rn + 0.3) / cb, RQ = (u, v) => [zw + u * cb + v * sb, yA - u * sb + v * cb];
  const at = (u, v, x = 0) => { const [z, y] = RQ(u, v); return [x, y, z]; };
  const PT = tq + 0.07, nC = Math.max(2, Math.round(Lr / 0.85)), SL = Lr / nC, nx = Math.max(3, Math.round((2 * PW) / 1.15)), SW = (2 * PW) / nx;
  for (let q = 0; q < nx; q++) {
    const x = -PW + (q + 0.5) * SW, raf = 'praf' + q, u1 = (pz - 0.102 - zw) / cb - 0.09 * Math.tan(be);
    add('rafter', shade(post, 0.8), at(u1 / 2, -0.049, x), [0.06, 0.09, u1], { name: raf, rot: [be, 0, 0], sup: ['pbeam'], cov: ['seg' + raf], grp: ['prafs'] });
    for (let j = 0; j < nC; j++) {
      add('roofing', shade(roof, (j % 2 ? 1 : 0.92) * (0.94 + rng() * 0.12)), at(SL * (j + 0.5), PT / 2, x), [SL, PT, SW], {
        geo: 'roofing' + ((j * 3 + q * 5) % 4), rot: [be, -Math.PI / 2, 0], sup: [raf], n: [0, cb, sb],
        grp: ['proof', 'seg' + raf, ...(j === nC - 1 ? ['pev'] : []), ...(q === 0 ? ['prk-1'] : q === nx - 1 ? ['prk1'] : [])] });
    }
  }
  const [ze, ye] = RQ(Lr, 0);
  add('trim', edge, [0, ye - 0.09, ze + 0.025], [2 * PW, 0.18, 0.05], { sup: ['pev'], need: Math.ceil(nx / 2), n: [0, 0, 1] });
  const r0 = 0.08 * Math.tan(be) + 0.005;
  for (const X of [-1, 1]) add('trim', edge, at((r0 + Lr + 0.04) / 2, 0.03, X * (PW + 0.025)), [0.05, 0.22, Lr + 0.04 - r0], { rot: [be, 0, 0], sup: ['prk' + X], need: Math.ceil(nC / 2), n: [X, 0, 0] });
  return { pz, floorY, under: (z) => yA - (z - zw) * Math.tan(be) };
}

// A window in a clapboard wall, the cut-out (U0..U1 along, Y0..Y1 up) running from a course's top to another's
// bottom: a deep sill, casings either side, a head with a drip cap over it, the glass set back, and the sashes' rails.
function houseWindow(add, W, U0, U1, Y0, Y1, o) {
  const at = (u, y, n) => W.at(u, y, n), sz = (a, b, c) => W.sz(a, b, c), on = { sup: o.sup, n: W.n };
  const g0 = Y0 + 0.07, g1 = Y1 - 0.05 - CW, gl = U0 + CW, gr = U1 - CW, um = (U0 + U1) / 2;
  add('trim', o.trim, at(um, Y0 + 0.035, 0.085), sz(U1 - U0, 0.07, 0.17), on);
  add('trim', o.trim, at(um, g1 + CW / 2, OUT / 2), sz(U1 - U0, CW, OUT), on);
  add('trim', o.trim, at(um, Y1 - 0.025, 0.075), sz(U1 - U0, 0.05, 0.15), on);
  for (const u of [U0 + CW / 2, U1 - CW / 2]) add('trim', o.trim, at(u, (g0 + g1) / 2, OUT / 2), sz(CW, g1 - g0, OUT), on);
  add('glass', 0x2c2e36, at(um, (g0 + g1) / 2, 0.02), sz(gr - gl + 0.04, g1 - g0 + 0.04, 0.02), { ...on, name: o.name });   // (its edges under the trim)
  add('trim', o.sash, at(um, (g0 + g1) / 2, 0.05), sz(gr - gl, 0.06, 0.04), on);   // where the two sashes meet

  // A pale reflection in the upper sash, rolled shades and divided lights.
  const mid = (g0 + g1) / 2, width = gr - gl, pane = { sup: [o.name], n: W.n };
  add('glass', 0x526062, at(um, (mid + g1) / 2, .034), sz(width, g1 - mid, .006), pane);
  const drop = .09 + .26 * Math.abs(Math.sin(um * 11 + g0 * 7));
  add('trim', 0xa6987c, at(um, g1 - drop / 2, .041), sz(width, drop, .006), pane);
  add('trim', o.sash, at(um, (mid + g1 + .03) / 2, .057), sz(.038, g1 - mid - .03, .022), pane);
  if (o.shutters) for (const u of [U0 - 0.05 - 0.21, U1 + 0.05 + 0.21]) {
    add('loose', o.shutters, at(u, (Y0 + Y1) / 2, LIP + 0.0175), sz(0.42, Y1 - Y0 - 0.1, 0.035), on);
    for (const y of [Y0 + 0.3, Y1 - 0.3]) add('trim', shade(o.shutters, 0.85), at(u, y, LIP + 0.0425), sz(0.34, 0.05, 0.015), on);
  }
}

// A small window or louvred vent up in a gable, laid on the gable boards (which stand 0.06 out from the wall)
function gableOpening(add, z, Z, y, w, h, o) {
  const at = (x, yy, n) => [x, yy, Z * (z + n)], on = { sup: o.sup, n: [0, 0, Z] }, b = 0.08;
  add('trim', o.trim, at(0, y - h / 2 + b / 2, 0.025), [w, b, 0.05], on);
  add('trim', o.trim, at(0, y + h / 2 - b / 2, 0.025), [w, b, 0.05], on);
  for (const x of [-w / 2 + b / 2, w / 2 - b / 2]) add('trim', o.trim, at(x, y, 0.025), [b, h - 2 * b, 0.05], on);
  add('glass', o.vent ? 0x1e1a18 : 0x2c2e36, at(0, y, 0.008), [w - 2 * b + 0.04, h - 2 * b + 0.04, 0.012], on);
  if (o.vent) for (let i = 0; i < 4; i++) add('trim', o.trim, at(0, y - h / 2 + b + ((i + 0.5) * (h - 2 * b)) / 4, 0.027), [w - 2 * b, 0.03, 0.04], { ...on, rot: [-Z * 0.6, 0, 0] });
  else add('trim', o.trim, at(0, y, 0.03), [w - 2 * b, 0.05, 0.035], on);
}

// Overhanging shoulder and three open courses, with a spalled brick and a broken rim.
function farmFlue(add,rng,decay,x,z,w,d,top,support) {
  const on={sup:[support],n:[0,1,0]}, bottom=top-.36;
  add('trim',0x694435,[x,bottom-.06,z],[w+.135,.12,d+.135],{...on,name:'chimBand'});
  add('trim',0x241f1a,[x,bottom+.006,z],[w-.18,.012,d-.18],{sup:['chimBand']});
  const missing=Math.floor(rng()*4), broken=(missing+1)%4;
  const colors=[0x985940,0x814835,0xa06447,0x714333,0x8f5037];
  for(let j=0;j<3;j++) for(let face=0;face<4;face++) {
    const side=face%2, sign=face<2?1:-1;
    const span=(side?d:w)-(side===j%2?0:.22), n=Math.max(2,Math.round(span/.255));
    const len=span/n;
    for(let i=0;i<n;i++) {
      if(j===2 && i===0 && (face===missing || (decay>.67 && face===(missing+2)%4))) continue;
      const chipped=(j===2 && face===broken && i===n-1) || (j===1 && face===missing && i===0);
      const u=(i+.5)*len-span/2, v=sign*((side?w:d)-.11)/2;
      const h=chipped ? .072:.115, l=len-(chipped ? .048:.009);
      const color=shade(colors[Math.floor(rng()*colors.length)],1-j*.115);
      add('trim',color,[x+(side?v:u),bottom+.12*j+h/2,z+(side?u:v)],
        side?[.11,h,l]:[l,h,.11],{sup:['chimBand'],n:side?[sign,0,0]:[0,0,sign]});
    }
  }
}

// A clapboard farmhouse. c: w, d (footprint), K (courses of boards up to the frieze), k (roof pitch), colours,
// windows [wall, u, yLow, yHigh, glass width, shutters?], the door [wall, u, yHigh, width], an optional belt band
// [yLow, yHigh] between the storeys, the porch and the chimney.
function house(rng, decay, c) {
  const pick = (a) => a[Math.floor(rng() * a.length)], paint = () => shade(pick(c.PAINT), 0.95 + rng() * 0.1);
  const { w, d, K } = c, hw = w / 2, hd = d / 2, T = 0.35, p = CLAP.p, topY = T + K * p, yTop = topY + 0.25;
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const FRAME = 0x5e4c3c, TRIM = c.TRIM, EDGE = c.EDGE ?? TRIM;
  const yt = (j) => (j < 0 ? T : T + (j + 1) * p), yb = (j) => (j >= K ? topY : T + (j + 1) * p - CLAP.bh * CLAP_C);
  const topOf = (y) => Math.round((y - T) / p) - 1, bottomOf = (y) => Math.round((y + CLAP.bh * CLAP_C - T) / p) - 1;
  const walls = houseWalls(hw, hd), WALL = Object.fromEntries(walls.map((W) => [W.key, W]));
  const zones = { N: [], S: [], E: [], W: [] };

  // foundation, and the frame inside the walls: corner posts, plates under the eaves, tie beams under the gables
  add('base', 0x8a8274, [0, T / 2, 0], [w + 0.08, T, d + 0.08], { name: 'base', ground: true });
  for (const X of [-1, 1]) for (const Z of [-1, 1]) add('post', FRAME, [X * (hw - 0.1), (T + yTop) / 2, Z * (hd - 0.1)], [0.2, yTop - T, 0.2], { name: `c${X}${Z}`, sup: ['base'], cov: ['walls'] });
  for (const [s, X] of [['E', 1], ['W', -1]]) add('beam', FRAME, [X * (hw - 0.1), yTop - 0.1, 0], [0.2, 0.2, d - 0.4], { name: 'plate' + s, sup: [`c${X}-1`, `c${X}1`], cov: ['roof', 'wall' + s] });
  for (const [e, Z] of [['N', 1], ['S', -1]]) add('beam', FRAME, [0, yTop - 0.1, Z * (hd - 0.1)], [w - 0.4, 0.2, 0.2], { name: 'tie' + e, sup: [`c-1${Z}`, `c1${Z}`], cov: ['wall' + e, 'gable' + e] });

  // openings: each cuts the courses strictly between a course whose top it sits on and one whose bottom rests on it
  const wins = c.windows.map(([wall, u, y0, y1, gw, shut]) => {
    const z = { k: topOf(y0), m: bottomOf(y1), u0: u - gw / 2 - CW, u1: u + gw / 2 + CW };
    zones[wall].push(z);
    return { wall, z, shut };
  });
  const [dWall, du, dy1, dw] = c.door, dz = { k: -1, m: bottomOf(dy1), u0: du - dw / 2 - CW, u1: du + dw / 2 + CW };
  zones[dWall].push(dz);
  const belt = c.belt && { k: topOf(c.belt[0]), m: bottomOf(c.belt[1]) };
  if (belt) for (const W of walls) zones[W.key].push({ ...belt, u0: -Infinity, u1: Infinity, band: true });
  const ch = c.chimney?.side;
  if (ch) zones[ch.wall].push({ k: -1, m: K + 1, u0: ch.u - 0.45, u1: ch.u + 0.45, thru: true });

  // the boards, course by course, in lengths up to 3.2 m between the openings
  for (const W of walls) for (let j = 0; j < K; j++) {
    let runs = [[-W.L, W.L]];
    for (const z of zones[W.key]) if (z.k < j && j < z.m)
      runs = runs.flatMap(([a, b]) => [[a, Math.min(b, z.u0)], [Math.max(a, z.u1), b]].filter(([x, y]) => y - x > 0.05));
    for (const [a, b] of runs) {
      const n = Math.ceil((b - a) / 4.6 - 1e-6);
      for (let i = 0; i < n; i++) {
        const u0 = a + ((b - a) * i) / n, u1 = a + ((b - a) * (i + 1)) / n, top = yt(j);
        add('siding', paint(), W.at((u0 + u1) / 2, top - (CLAP.bh / 2) * CLAP_C + (CLAP.t / 2) * CLAP_S, (CLAP.bh / 2) * CLAP_S + (CLAP.t / 2) * CLAP_C),
          W.sz(u1 - u0, CLAP.bh, CLAP.t), { grp: ['wall' + W.key, 'walls'], sup: [W.top], rot: W.rot(CLAP.tilt), n: W.n });
      }
    }
  }
  // bands round the house: the frieze under the roof, and the belt between storeys. On the gable ends they run out
  // over the corners; the side ones stop against them.
  const bands = [[topY, yTop, 'fz']];
  if (belt) bands.push([yt(belt.k), yb(belt.m), 'bt']);
  for (const W of walls) for (const [y0, y1, nm] of bands) {
    const L = W.key === 'N' || W.key === 'S' ? W.L + OUT : W.L;
    let runs = [[-L, L]];
    for (const z of zones[W.key]) if (z.thru) runs = runs.flatMap(([a, b]) => [[a, z.u0], [z.u1, b]]);
    runs.forEach(([a, b], i) => add('trim', TRIM, W.at((a + b) / 2, (y0 + y1) / 2, OUT / 2), W.sz(b - a, y1 - y0, OUT), { name: `${nm}${W.key}${i}`, grp: ['wall' + W.key], sup: [W.top], n: W.n, str: 6 }));
  }
  // corner boards, from the foundation to the frieze, broken by the belt
  const spans = belt ? [[T, yt(belt.k)], [yb(belt.m), topY]] : [[T, topY]];
  for (const X of [-1, 1]) for (const Z of [-1, 1]) for (const [y0, y1] of spans) {
    const ew = X > 0 ? 'E' : 'W', ns = Z > 0 ? 'N' : 'S', f0 = Z > 0 && c.porch && y0 === T ? c.porch.floorY ?? 0.5 : y0;   // (the porch deck runs to the corner)
    add('trim', EDGE, [X * (hw + (OUT - 0.1) / 2), (f0 + y1) / 2, Z * (hd + (LIP + OUT) / 2)], [OUT + 0.1, y1 - f0, OUT - LIP], { sup: ['wall' + ns], n: [0, 0, Z] });
    add('trim', EDGE, [X * (hw + (LIP + OUT) / 2), (y0 + y1) / 2, Z * (hd + (LIP - 0.1) / 2)], [OUT - LIP, y1 - y0, LIP + 0.1], { sup: ['wall' + ew], n: [X, 0, 0] });
  }
  // windows and the door
  wins.forEach(({ wall, z, shut }, i) => houseWindow(add, WALL[wall], z.u0, z.u1, yt(z.k), yb(z.m), {
    trim: TRIM, sash: c.SASH ?? TRIM, shutters: shut && c.SHUT, sup: ['wall' + wall], name: `win${i}` }));
  {
    const W = WALL[dWall], on = { sup: ['wall' + dWall], n: W.n }, Y1 = yb(dz.m), g1 = Y1 - 0.05 - CW, um = (dz.u0 + dz.u1) / 2, l = dz.u0 + CW, r = dz.u1 - CW;
    const y0 = c.porch ? c.porch.floorY ?? 0.5 : T;   // (the door opens onto the porch floor: below it, a sill to the foundation)
    if (y0 > T) add('trim', TRIM, W.at(um, (T + y0) / 2, LIP / 2), W.sz(dz.u1 - dz.u0, y0 - T, LIP), on);
    add('trim', TRIM, W.at(um, g1 + CW / 2, OUT / 2), W.sz(dz.u1 - dz.u0, CW, OUT), on);
    add('trim', TRIM, W.at(um, Y1 - 0.025, 0.075), W.sz(dz.u1 - dz.u0, 0.05, 0.15), on);
    for (const u of [dz.u0 + CW / 2, dz.u1 - CW / 2]) add('trim', TRIM, W.at(u, (y0 + g1) / 2, OUT / 2), W.sz(CW, g1 - y0, OUT), on);
    add('door', c.DOOR, W.at(um, (y0 + g1) / 2, 0.025), W.sz(r - l, g1 - y0, 0.05), { ...on, name: 'door' });
    const dn = { sup: ['door'], n: W.n }, pw = (r - l - 0.3) / 2;
    for (const s of [-1, 1]) {
      add('trim', shade(c.DOOR, 1.12), W.at(um + s * (pw / 2 + 0.05), y0 + 0.55, 0.06), W.sz(pw, 0.7, 0.02), dn);
      if (c.doorGlass) add('glass', 0x2c2e36, W.at(um + s * (pw / 2 + 0.05), g1 - 0.55, 0.055), W.sz(pw, 0.7, 0.01), dn);
      else add('trim', shade(c.DOOR, 1.12), W.at(um + s * (pw / 2 + 0.05), g1 - 0.5, 0.06), W.sz(pw, 0.6, 0.02), dn);
    }
    add('trim', 0xb09a5a, W.at(r - 0.12, y0 + 1.0, 0.075), W.sz(0.06, 0.06, 0.05), dn);   // the knob
  }
  // gables: boards up to the roof, on the frieze, with a window or a louvred vent up in each
  const roofStart = out.length;
  const rw = c.sideGable ? hd : hw, rd = c.sideGable ? hw : hd;
  const roof = gableRoof(add, rng, { hw: rw, hd: rd, yTop, k: c.k, roof: c.ROOF, edge: EDGE });
  for (const [e, Z] of [['N', 1], ['S', -1]]) {
    const nG = c.gableBoards, gz = rd + 0.03;
    gableEnd(add, nG, rw + OUT, Z * gz, yTop, roof.Yu, c.k, 0.06, { profile: x => roof.Yu - c.k * x, hex: () => shade(c.GABLE, 0.95 + rng() * 0.1), name: (i) => `g${e}${i}`, grp: ['gable' + e, 'walls'], sup: ['tie' + e], n: [0, 0, Z] });
    const mid = [`g${e}${Math.floor(nG / 2)}`, `g${e}${Math.floor((nG - 1) / 2)}`], gy = yTop + (roof.Yu - yTop) * 0.42;
    gableOpening(add, rd + 0.06, Z, gy, 0.66, 0.84, { trim: TRIM, sup: mid, vent: !(c.gableWindow && e === 'N') });
  }
  // Turn the roof assembly a quarter turn and carry its loads onto the matching walls.
  if (c.sideGable) {
    const supports = { tieN: 'plateE', tieS: 'plateW', plateE: 'tieS', plateW: 'tieN' };
    const turn = ([x,y,z]) => [z,y,-x];
    for (const d of out.slice(roofStart)) {
      d.pos = turn(d.pos);
      if (d.n) d.n = turn(d.n);
      d.rot ??= [0,0,0];
      d.rot[1] += Math.PI / 2;
      if (d.sup) d.sup = d.sup.map(key => supports[key] ?? key);
    }
    for (const d of out.slice(0,roofStart)) {
      if (d.name === 'plateE' || d.name === 'plateW') d.cov[0] = d.name === 'plateE' ? 'gableN' : 'gableS';
      if (d.name === 'tieN' || d.name === 'tieS') d.cov[1] = 'roof';
    }
  }
  // porch and chimney
  const P = porch(add, rng, { hw, hd, ...c.porch, deck: c.DECK, post: TRIM, roof: c.ROOF, edge: EDGE, railHex: TRIM,
    attachY: c.porch.attachY ?? (c.porch.on === 'belt' ? yt(belt.k) : topY) + 0.02 });
  const BRICK = shade(0x945840, .87 + rng()*.18);
  if (ch) {
    const X = ch.wall === 'E' ? 1 : -1, cz = WALL[ch.wall].at(ch.u, 0, 0)[2], y1 = ch.shoulder, yC = roof.Yu + 0.2;
    add('crate', BRICK, [X * (hw + 0.4), y1 / 2, cz], [0.8, y1, 0.9], { geo: 'brickFoot', name: 'chim', ground: true, n: [X, 0, 0], str: 10 });
    add('crate', shade(BRICK, 0.92), [X * (hw + 0.675), y1 + 0.15, cz], [0.25, 0.3, 0.9], { geo: 'wedge', rot: [0, X > 0 ? 0 : Math.PI, 0], sup: ['chim'], n: [X, 0, 0] });
    add('crate', BRICK, [X * (hw + 0.275), (y1 + yC - 0.48) / 2, cz], [0.55, yC - 0.48 - y1, 0.9], { geo: 'brickStack', name: 'chim2', sup: ['chim'], n: [X, 0, 0], str: 7 });
    farmFlue(add, rng, decay, X * (hw + 0.275), cz, 0.55, 0.9, yC, 'chim2');
  }
  if (c.chimney?.ridge) {
    const [cx, cz] = c.sideGable ? [c.chimney.ridge, 0] : [0, c.chimney.ridge], y0 = roof.Yu - 0.1 * c.k, yC = roof.Yu + 1.05;
    add('crate', BRICK, [cx, (y0 + yC - 0.48) / 2, cz], [0.7, yC - 0.48 - y0, 0.7], { geo: 'brickShort', name: 'chim', sup: ['ridge'], n: [0, 1, 0], str: 5 });
    farmFlue(add, rng, decay, cx, cz, 0.7, 0.7, yC, 'chim');
  }
  return { out, add, P, T, hw, hd, paint };
}

// A porch chair: a seat on four legs, a slatted back, the legs standing on a pair of rockers
function rocker(add, x, y, z, turn, hex) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c], r = [0, turn, 0], on = { sup: ['rk'] };
  for (const lx of [-0.22, 0.22]) add('crate', shade(hex, 0.85), at(lx, 0.04, 0), [0.04, 0.06, 0.74], { rot: r, sup: ['pbase'], name: lx < 0 ? 'rk' : undefined });
  for (const lx of [-0.2, 0.2]) for (const lz of [-0.2, 0.2]) add('crate', hex, at(lx, 0.25, lz), [0.04, 0.36, 0.04], { rot: r, ...on });
  add('crate', hex, at(0, 0.455, 0), [0.48, 0.05, 0.48], { rot: r, ...on });
  for (const lx of [-0.2, 0.2]) add('crate', hex, at(lx, 0.78, -0.22), [0.04, 0.6, 0.04], { rot: r, ...on });
  for (const ly of [0.62, 0.8, 0.98]) add('crate', hex, at(0, ly, -0.22), [0.36, 0.08, 0.025], { rot: r, ...on });
}

// Occupied homes age through weathering, not missing walls or broken glass.
function finishFarm({ out }, rng, decay) {
  const wear = .38 + .62 * decay;
  for (const d of out) {
    if (BOARDS.has(d.kind)) d.salvage = 1;
    if (d.kind === 'siding' || d.kind === 'gable') {
      const lower = d.pos[1] < 1.25;
      const sun = d.n?.[2] < 0 ? .13 : .28;
      const tone = new THREE.Color(d.hex).lerp(new THREE.Color(0xd5cbb2), sun * wear);
      if (lower || rng() < wear * .16) tone.lerp(new THREE.Color(0x776851), wear * (lower ? .54 : .39));
      d.hex = tone.getHex();
      if (d.kind === 'siding' && !d.geo && rng() < wear * (lower ? .85 : .42)) {
        d.geo = (d.n[0] ? 'wornSide' : 'wornFront') + Math.floor(rng()*5);
      }
    } else if (d.kind === 'plank') {
      d.hex = shade(d.hex, 1 - wear * (.09 + rng() * .31));
    } else if (d.kind === 'trim') {
      d.hex = shade(d.hex, 1 - wear * rng() * .33);
    } else if (d.kind === 'roofing') {
      d.salvage = HOUSE.roofShare;
      d.hex = shade(d.hex, 1.08 + rng() * .13);
    }
  }
  return out;
}

// An old farmhouse by a barn: one storey under a front gable, faded clapboard with off-white trim, shutters on
// the front windows, a porch across the front, and a brick chimney up the west wall. Weathered like a barn.
export function farmhouse(rng, decay = 0.4) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const PAINT = pick([[0xcccab8, 0xc1bfae, 0xd4d1be], [0xa5aaa7, 0x9da29f, 0xacb0ad], [0xc5b795, 0xbeb08f, 0xcebf9f]]);
  const H = house(rng, decay, {
    w: 7.4, d: 6, K: 10, k: 0.64, gableBoards: 9, PAINT, GABLE: shade(PAINT[0], 0.92), TRIM: 0xd7cfbc, DOOR: pick([0x6e3a2e, 0x3e4a44, 0x5a4a3a]),
    SHUT: pick([0x3e4a3e, 0x5a3a2e, 0x34404a]), ROOF: pick([0x5a4a44, 0x4e4a48, 0x5e5048]), DECK: 0x8a8274,
    windows: [['N', -2.25, 0.95, 2.6, 0.9, true], ['N', 2.25, 0.95, 2.6, 0.9, true], ['S', -1.2, 0.95, 2.6, 0.9], ['E', -1.4, 0.95, 2.6, 0.9], ['E', 1.4, 0.95, 2.6, 0.9], ['W', -1.6, 0.95, 2.6, 0.9]],
    door: ['N', 0, 2.6, 1.0],
    porch: { depth: 2.2, beamTop: 2.95, xs: [-3.65, -0.95, 0.95, 3.65], steps: [-0.7, 0.7] },
    chimney: { side: { wall: 'W', u: 0.9, shoulder: 2.4 } },
  });
  const { add, P } = H;
  rocker(add, -2.3, P.floorY, P.pz - 0.9, 0.5, 0x795d46);
  // Sun-bleached corner braces under the veranda.
  for (const side of [-1, 1]) {
    for (const x of [side * 3.65, side * 0.95]) {
      const dir = Math.abs(x) > 2 ? -side : side;
      add('trim', 0xc7bda9, [x + dir * 0.29, 2.51, P.pz], [0.64, 0.09, 0.09], { rot: [0, 0, dir * 0.78], sup: ['pbeam'] });
    }
  }
  // Galvanised milk can beside the rocker, with a narrow neck and rolled rims.
  for (const [y, r, h, color] of [[0.025,0.19,0.05,0x62625a],[0.27,0.17,0.44,0x97958a],[0.51,0.15,0.04,0x89897f],[0.58,0.11,0.1,0x777a72],[0.65,0.14,0.04,0x606661]]) {
    add('crate', color, [-1.44, P.floorY + y, P.pz - 0.65], [r, h, r], { geo: 'cyl16', sup: ['pbase'] });
  }
  return finishFarm(H, rng, decay);
}
// The other kind: a tall, narrow Midwestern farmhouse, two storeys under a steep front gable. Peeling white
// clapboard, dark trim, a belt band between the floors, stacked windows front, sides and back, an attic window up in
// the gable, a porch across the front with a shed roof, a swing hanging in it, and a brick chimney through the ridge.
export function farmhouse2(rng, decay = 0.4) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const PAINT = [0xcfcabc, 0xc5c0b3, 0xd7d1c1, 0xcec8ba];
  const TRIM = pick([0x4e5b50, 0x675149, 0x596269]);
  const lo = [0.95, 2.6], hi = [3.65, 5.3];
  const H = house(rng, decay, {
    w: 5.6, d: 7.4, K: 18, k: 0.9, gableBoards: 7, PAINT, GABLE: 0xc5bdab, TRIM, EDGE: TRIM, SASH: 0xd8d2c4, DOOR: shade(TRIM, 1.1), doorGlass: true,
    ROOF: pick([0x4a4a4e, 0x504a46, 0x44484c]), DECK: 0x8e8678, belt: [3.05, 3.31], gableWindow: true,
    windows: [['N', -1.5, ...lo, 0.8], ['N', 1.5, ...lo, 0.8], ['N', -1.3, ...hi, 0.8], ['N', 1.3, ...hi, 0.8],
      ...[['E', -1.9], ['E', 1.7], ['W', -1.7], ['W', 1.9]].flatMap(([wl, u]) => [[wl, u, ...lo, 0.8], [wl, u, ...hi, 0.8]]),
      ['S', 0.9, ...lo, 0.8], ['S', -0.9, ...hi, 0.8]],
    door: ['N', 0, 2.6, 0.95],
    porch: { depth: 2.3, beamTop: 2.75, on: 'belt', xs: [-2.75, -0.75, 0.75, 2.75], steps: [-0.6, 0.6] },
    chimney: { ridge: -3.7 + 1.4 },
  });
  const { add, P, hd } = H;
  // a porch swing hanging from the ceiling on four chains, its seat and slatted back
  const sx = 1.75, sz = hd + 0.9, seatY = P.floorY + 0.45, wood = 0x857361;
  add('crate', wood, [sx, seatY, sz], [1.2, 0.05, 0.45], { name: 'swing', sup: ['prafs'] });
  add('crate', wood, [sx, seatY + 0.28, sz - 0.25], [1.2, 0.45, 0.04], { rot: [-0.2, 0, 0], sup: ['swing'] });
  for (const dx of [-0.56, 0.56]) for (const dz of [-0.18, 0.18]) {
    const y0 = seatY + 0.025, y1 = P.under(sz + dz) - 0.005;
    add('trim', 0x4c4848, [sx + dx, (y0 + y1) / 2, sz + dz], [0.02, y1 - y0, 0.02], { sup: ['prafs'] });
  }
  // Faded striped seat cushion and worn armrests on the porch swing.
  const swing = { sup: ['swing'] };
  add('crate', 0x9c7565, [sx, seatY + 0.07, sz], [1.04, 0.09, 0.41], swing);
  for (const dx of [-0.37,-0.13,0.13,0.37]) add('trim', 0xc2af92, [sx + dx, seatY + 0.117, sz], [0.055, 0.009, 0.41], swing);
  for (const side of [-1, 1]) {
    add('trim', wood, [sx + side * 0.565, seatY + 0.235, sz], [0.08, 0.065, 0.46], swing);
    // Turned collars and small peaked brackets on the tall house.
    for (const x of [side * 2.75, side * 0.75]) {
      const dir = Math.abs(x) > 2 ? -side : side;
      for (const y of [0.84,2.1,2.36]) add('trim', 0xb8ad95, [x,y,P.pz], [0.195,0.065,0.195], { sup: [x < -2 ? 'pp0' : x < 0 ? 'pp1' : x < 2 ? 'pp2' : 'pp3'] });
      add('trim', TRIM, [x + dir * 0.25,2.35,P.pz], [0.52,0.1,0.08], { rot:[0,0,dir * 0.76], sup:['pbeam'] });
    }
  }
  // Porch lamp with an amber glass shade and a weathered wall-mounted letter box.
  const on = { sup: ['wallN'] };
  add('trim', 0x49453c, [-0.78, 2.14, hd + 0.145], [0.14,0.31,0.12], on);
  add('glass', 0xe4c18a, [-0.78, 2.12, hd + 0.27], [0.17,0.22,0.15], on);
  for (const y of [1.98,2.26]) add('trim', 0x474538, [-0.78,y,hd + 0.27], [0.24,0.06,0.22], on);
  add('crate', 0x565a53, [-0.78,1.51,hd + 0.17], [0.36,0.32,0.16], on);
  add('trim', 0x41433d, [-0.78,1.69,hd + 0.18], [0.41,0.055,0.21], { ...on, rot:[0.16,0,0] });
  add('trim', 0xbdad89, [-0.78,1.53,hd + 0.26], [0.17,0.06,0.02], on);
  add('plank', 0x876846, [0,P.floorY + 0.014,hd + 0.48], [0.81,0.028,0.49], { sup: ['pbase'] });
  return finishFarm(H, rng, decay);
}

// Upright and wing: the low summer kitchen wears a later standing-seam roof.
export function farmhouse3(rng, decay = 0.4) {
  const trim = 0xd9d0b8, sage = [0x989f89, 0xa0a992, 0xaab099], dark = 0x505849;
  const H = house(rng, decay, {
    w: 4.8, d: 6.4, K: 18, k: 0.86, gableBoards: 7, PAINT: sage, GABLE: 0x909782,
    TRIM: trim, EDGE: trim, SHUT: dark, DOOR: 0x834e39, doorGlass: true, ROOF: 0x514d46,
    DECK: 0x867966, belt: [3.05, 3.31], gableWindow: false,
    windows: [['N', -1.12, 0.95, 2.6, 0.82, true], ['N', -1.02, 3.65, 5.3, 0.8, true],
      ['N', 1.02, 3.65, 5.3, 0.8, true], ['S', 0, 3.65, 5.3, 0.92], ['S', 0, 0.95, 2.6, 1.1],
      ...[-1.55, 1.55].flatMap(u => [['W', u, 0.95, 2.6, 0.8], ['W', u, 3.65, 5.3, 0.8]])],
    door: ['N', 0.89, 2.6, 0.94],
    porch: { depth: 1.9, beamTop: 2.76, on: 'belt', xs: [-2.32, 0.1, 1.68, 2.32], steps: [0.26, 1.52] },
    chimney: { ridge: -1.8 },
  });
  const { add, paint, P } = H;
  rocker(add, -1.15, P.floorY, P.pz - 0.84, 0.33, 0x74604c);
  const cx = 4.55, dx = 2.1, dz = 2.2;
  add('base', 0x837d70, [cx, 0.17, 0], [4.22, 0.34, 4.48], { name: 'kbase', ground: true });
  for (const s of [-1, 1]) {
    add('post', 0x71634e, [6.55, 1.825, s * 2.1], [0.2, 2.97, 0.2], { name: 'kp' + s, sup: ['kbase'], cov: ['walls'] });
    add('beam', trim, [cx, 3.21, s * 2.24], [4.2, 0.22, 0.16], { name: 'kb' + s, sup: ['kp' + s, 'plateE'], cov: ['roof'] });
    add('trim', trim, [6.7, 1.725, s * 2.24], [0.16, 2.75, 0.16], { sup: ['kp' + s] });
  }
  add('beam', trim, [6.7, 3.21, 0], [0.16, 0.22, 4.32], { name: 'ktie', sup: ['kp1', 'kp-1'] });
  for (const W of houseWalls(dx, dz).slice(0, 3)) {
    const sup = [W.key === 'E' ? 'ktie' : W.key === 'N' ? 'kb1' : 'kb-1'];
    const at = W.at;
    W.at = (...args) => { const p = at(...args); p[0] += cx; return p; };
    const wide = W.key === 'N', a = wide ? 1.12 : 0.57;
    for (let i = 0; i < 9; i++) {
      const runs = i >= 3 && i < 8 ? [[-W.L, -a], [a, W.L]] : [[-W.L, W.L]];
      for (const [l, r] of runs) add('siding', paint(), W.at((l+r)/2, 0.5+i*0.3, 0.036),
        W.sz(r-l, 0.34, 0.03), { sup, n: W.n, rot: W.rot(CLAP.tilt), grp: ['walls'] });
    }
    houseWindow(add, W, -a, a, 1.27, 2.73, { trim, sash: trim, sup, name: 'kw' + W.key });
    if (wide) add('trim', trim, W.at(0, 1.96, 0.088), W.sz(0.09, 1.23, 0.034), { sup });
  }
  const pitch = 0.46, al = Math.atan(pitch), peak = 3.32 + pitch * 2.32, len = 2.57 / Math.cos(al);
  for (const s of [-1, 1]) {
    add('gable', 0x909681, [6.69, (peak+3.32)/2, s*1.16], [2.32,peak-3.32,0.08],
      { geo: 'wedge', rot: [0,-s*Math.PI/2,0], sup: ['ktie'], n: [1,0,0] });
    const rot = [s*al,0,0], n = [0,Math.cos(al),s*Math.sin(al)];
    const pos = (x,t) => [x,peak-1.285*pitch+n[1]*t,s*1.285+n[2]*t];
    add('trim', trim, pos(6.91,-0.08), [0.1,0.16,len], { rot, sup: ['ktie'] });
    for (let i = 0; i < 8; i++) {
      const x = 2.48 + (i+0.5)*0.57, name = 'kroof'+s+'_'+i;
      add('roofsheet', shade(0x716860,0.94+rng()*0.12), pos(x,0.05), [0.569,0.1,len],
        { rot, n, name, sup: ['kb'+s], grp: ['roof'] });
      add('trim', 0x887c6d, pos(x+0.27,0.125), [0.035,0.05,len], { rot, n, sup: [name] });
    }
  }
  add('ridge', 0x685f54, [4.76,peak+0.09,0], [4.58,0.13,0.24], { sup: ['ktie','plateE'] });
  for (const part of H.out) part.pos[0] -= 2.1;
  return finishFarm(H, rng, decay);
}

// Low prairie bungalow with a bank of attic lights, stepped brick piers and a shaded veranda.
export function farmhouse4(rng, decay = 0.4) {
  const xs = [-4.05, -1.26, 1.26, 4.05], trim = 0xd4cab4, edge = 0x514d40;
  const H = house(rng, decay, {
    w: 8.6, d: 6.6, K: 10, k: 0.43, gableBoards: 13,
    PAINT: [0xc5ab80, 0xbda47c, 0xc7b18a], GABLE: 0xa98a61, TRIM: trim, EDGE: edge,
    SASH: edge, DOOR: 0x49594f, doorGlass: true, gableWindow: true,
    ROOF: rng() < 0.5 ? 0x514c43 : 0x594d45, DECK: 0x887460,
    windows: [['N', -2.65, 0.95, 2.6, 1.8], ['N', 2.65, 0.95, 2.6, 1.8],
      ['E', -1.8, 0.95, 2.6, 1.15], ['E', 1.8, 0.95, 2.6, 1.15],
      ['W', -1.5, 0.95, 2.6, 1.2], ['W', 1.5, 0.95, 2.6, 1.2],
      ['S', -2.6, 0.95, 2.6, 1.4], ['S', 1.55, 1.25, 2.6, 1.6]],
    door: ['N', 0, 2.6, 1.08],
    porch: { depth: 2.45, beamTop: 2.88, xs, steps: [-0.94, 0.94] },
    chimney: { side: { wall: 'E', u: 0, shoulder: 2.2 } },
  });
  const { add, out, P, hd } = H;
  // Reuse the porch's load paths so each pier carries its own part of the roof.
  const parts = new Map(out.filter(d => d.name).map(d => [d.name, d]));
  xs.forEach((x, i) => {
    const set = (key, y, w, h, hex) => {
      const d = parts.get(key + i);
      d.pos[1] = y; d.size = [w, h, w]; d.hex = hex; delete d.geo;
    };
    set('pb', 0.96, 0.47, 0.92, 0x875945);
    set('pp', 1.68, 0.35, 0.36, trim);
    set('pc', 2.61, 0.39, 0.14, edge);
    const block = (y, w, h, hex, key) => add('trim', hex, [x, y, P.pz], [w, h, w], { sup: [key + i] });
    block(1.46, 0.55, 0.08, 0xa79b86, 'pb');
    block(2.03, 0.30, 0.34, trim, 'pp');
    block(2.37, 0.25, 0.34, trim, 'pp');
    for (const y of [0.71, 0.94, 1.17]) block(y, 0.48, 0.021, 0xb1967d, 'pb');
  });
  parts.get('pbeam').hex = edge;
  for (const s of [-1, 1]) {
    const opt = { sup: ['tieN'], n: [0, 0, 1] };
    const shifted = (kind, hex, pos, size, o) => add(kind, hex, [pos[0] + s * 0.68, pos[1], pos[2]], size, o);
    gableOpening(shifted, hd + 0.06, 1, 4.4, 0.66, 0.84, { trim, sup: opt.sup });
    for (const u of [1.32, 2.13, 2.94]) {
      const h = (4.42 - u) * 0.43 - 0.08;
      add('trim', edge, [s * u, 3.6 + h / 2, hd + 0.095], [0.085, h, 0.07], opt);
    }
    add('beam', edge, [s * 2.13, 4.46, hd + 0.22], [0.15, 0.15, 0.32], opt);
    add('trim', edge, [s * 2.13, 4.19, hd + 0.23], [0.11, 0.52, 0.095], { ...opt, rot: [0.42, 0, 0] });
  }
  add('trim', trim, [0, 3.935, hd + 0.15], [2.21, 0.09, 0.18], { sup: ['tieN'] });
  rocker(add, 2.76, P.floorY, hd + 1.04, -0.39, 0x735a43);
  // A trough of dusty geraniums fastened to the opposite railing.
  const z = P.pz + 0.22;
  add('crate', 0x775441, [-2.65, 1.32, z], [1.72, 0.25, 0.35], { name: 'flowerbox', sup: ['pbase'] });
  const on = { sup: ['flowerbox'] };
  add('trim', 0x94735a, [-2.65, 1.47, z], [1.78, 0.05, 0.39], on);
  for (let j = 0; j < 5; j++) {
    const x = -3.29 + j * 0.32, y = 1.56 + rng() * 0.07;
    add('loose', j % 2 ? 0x616540 : 0x73744d, [x, y, z], [0.30, 0.21, 0.26], on);
    if (j !== 1) add('loose', j % 2 ? 0xc0886d : 0xa35441, [x, y + 0.14, z], [0.13, 0.09, 0.14], on);
  }
  return finishFarm(H, rng, decay);
}

// Long, side-gabled Plains homestead with a small covered stoop.
export function farmhouse5(rng, decay = .4) {
  const trim = 0xd5cfbb, green = 0x495548;
  const H = house(rng, decay, {
    w: 9.6, d: 5.6, K: 12, k: .83, sideGable: true, gableBoards: 9, gableWindow: true,
    PAINT: [0xaaa99b, 0xb5b3a3, 0xbdb9a9], GABLE: 0xaaa896, TRIM: trim, EDGE: trim,
    SHUT: green, DOOR: 0x674535, doorGlass: true, ROOF: 0x544e43, DECK: 0x897b65,
    windows: [
      ...[-3.66,-2.2,2.2,3.66].map(x => ['N',x,.95,2.6,.86]),
      ...[-3.2,0,3.2].map(x => ['S',x,1.25,2.6,1.06]),
      ...['E','W'].flatMap(w => [-1.32,1.32].map(z => [w,z,.95,2.6,.84,true])),
    ],
    door: ['N',0,2.6,1.02],
    porch: { hw: 1.14, depth: 1.55, beamTop: 2.66, attachY: 3.28, xs: [-1.12,1.12], steps: [-.85,.85] },
    chimney: { ridge: -3.25 },
  });
  const {add, hd, P} = H;
  for (const x of [-2.93,2.93]) {
    const on = {sup: ['wallN'], n: [0,0,1]};
    add('trim', trim, [x,2.69,hd+.127], [2.72,.1,.105], on);
    add('trim', shade(trim,.84), [x,.91,hd+.14], [2.7,.09,.12], on);
    for (const side of [-1,1]) {
      const u = x + side * 1.57;
      add('loose', green, [u,1.78,hd+.105], [.41,1.59,.048], on);
      for (const y of [1.19,2.34]) add('trim', shade(green,1.36), [u,y,hd+.144], [.39,.082,.03], on);
    }
  }
  for (const side of [-1,1]) {
    add('trim', trim, [side*.884,2.21,P.pz], [.66,.092,.1], {rot:[0,0,-side*.8],sup:['pbeam']});
    add('post', shade(trim,.83), [side*1.12,1.56,P.pz], [.136,1.54,.136], {sup:[side<0?'pp0':'pp1']});
  }
  add('plank', 0x725b42, [0,.52,hd+.48], [.88,.04,.48], {sup:['pbase']});
  add('trim', 0x494940, [.85,2.15,hd+.14], [.22,.11,.23], {sup:['wallN']});
  add('glass', 0xdec291, [.85,1.99,hd+.16], [.15,.23,.15], {sup:['wallN']});
  return finishFarm(H,rng,decay);
}

export function cabin(rng, decay = .3) {
  const out = [], variant = Math.floor(rng()*3);
  // Half spans, porch depth and gable rise. Keep the porch inside the cabin footprint.
  const [w,d,depth,rise] = [[2.72,2.04,1.48,1.38],[2.42,2.3,1.29,1.64],[2.84,1.94,1.56,1.24]][variant];
  const front = d-depth/2, back = front-2*d, deck = front+depth;
  const floor = .58, pitch = .261, eave = floor+9*pitch+.227, peak = eave+rise;
  const timber = age([0x805338,0x705442,0x855c40][variant],decay);
  const wood = () => shade(timber,.69+rng()*.58);
  const bark = age(0x513727,decay), honey = age(0xb77d49,decay), cut = age(0xa77951,decay);
  const add = (kind,hex,pos,size,opt={}) => out.push({kind,hex,pos,size,sup:['base'],...opt});
  const round = (kind,hex,pos,r,len,axis,opts) =>
    add(kind,hex,pos,[r,len,r],{...opts,geo:'peeledLog'+(out.length%3),rot:axis==='x'?[0,0,2*Q]:axis==='z'?[2*Q,0,0]:[0,0,0]});

  // A recessed crawlspace with heavy sill timbers and exposed porch piers.
  add('base',0x392d24,[0,floor/2,-depth/2],[2*w-.3,floor,2*d-.3],{ground:true,name:'base'});
  for(const s of [-1,1]){
    add('beam',bark,[s*(w-.08),floor-.102,0],[.23,.2,2*d+depth+.16]);
    for(const z of [back+.12,front-.12,deck-.12])
      add('post',wood(),[s*(w-.1),.203,z],[.21,.406,.22]);
  }
  for(const z of [front,back,deck-.08])add('beam',bark,[0,floor-.136,z],[2*w+.34,.175,.21]);
  for(let j=0;j<8;j++)add('plank',wood(),[0,floor-.043,front+(j+.5)*depth/8],[2*w+.36,.086,depth/8-.007]);

  // Cut the openings out of each log before fitting the jambs. Side logs
  // sit half a course higher so the cut ends alternate at the corners.
  for(const s of [-1,1])for(const face of [true,false]){
    const door = face && s===1, span = face?w:d;
    const at = (u,y,v=0) => face?[u,y,(s===1?front:back)+s*v]:[s*(w+v),y,u-depth/2];
    const dims = (a,b,c) => face?[a,b,c]:[c,b,a];
    const n = face?[0,0,s]:[s,0,0], axis = face?'x':'z';
    const sill = floor+(face?0:pitch/2);
    const posts = [-1,1].map(k => face?'corner'+k+':'+s:'corner'+s+':'+k);
    if(!face)for(const [i,z] of [back,front].entries()){
      add('post',bark,[s*w,(floor+eave)/2,z],[.18,eave-floor,.18],{name:posts[i],cov:['walls']});
    }
    const wall = {sup:posts,n,grp:['walls']}, plate = 'plate'+axis+s;
    const centers = door?[-w*.58,w*.58]:face?[0]:[.67];
    const half = door?.54:.49;
    for(let j=0;j<9;j++){
      const y = sill+pitch*(j+.5), a = span+.24+rng()*.087;
      let start = -a;
      const run = end => round('plank',wood(),at((start+end)/2,y),.15,end-start,axis,wall);
      if(door&&j<8){
        if(j>=3){run(centers[0]-half);start=centers[0]+half;}
        run(-.466); start=.466;
        if(j>=3){run(centers[1]-half);start=centers[1]+half;}
      }else if(j>=3&&j<8){run(centers[0]-half);start=centers[0]+half;}
      run(a);
    }
    const wy = sill+5.5*pitch, height = 5*pitch;
    for(const u of centers){
      add('glass',0x252a29,at(u,wy,.049),dims(2*half+.02,height,.055),wall);
      for(const k of [-1,1]){
        add('trim',honey,at(u+k*half,wy,.14),dims(.093,height+.08,.138),wall);
        add('trim',k<0?cut:honey,at(u,wy+k*height/2,.14),dims(2*half+.24,.098,k<0?.258:.19),wall);
        add('trim',cut,at(u+k*half/3,wy,.096),dims(.032,height,.045),wall);
        add('trim',cut,at(u,wy+k*height/6,.098),dims(2*half,.032,.045),wall);
      }
    }
    round('beam',bark,at(0,eave-.192),.157,2*span+.33,axis,{name:plate,sup:posts,cov:['roof']});
    if(face){
      const rows = Math.ceil(rise/pitch);
      for(let j=0;j<rows;j++){
        const f = (j+.5)/rows;
        round('plank',wood(),at(0,eave-.088+rise*f),rise/rows*.59,2*w*(1-f)+.04,'x',{n,sup:[plate]});
      }
    }
  }
  const entry = {sup:['entry'],n:[0,0,1]};
  add('door',shade(timber,.83),[0,floor+4*pitch,front+.064],[.934,8*pitch,.115],{name:'entry',n:[0,0,1]});
  for(const s of [-1,1]) add('post',honey,[s*.465,floor+4*pitch,front+.143],[.107,8*pitch,.163]);
  add('trim',honey,[0,floor+8*pitch,front+.148],[1.19,.123,.2],entry);
  add('glass',0x282d2e,[0,floor+1.38,front+.133],[.64,1.087,.026],entry);
  add('trim',cut,[0,floor+1.38,front+.157],[.036,1.09,.024],entry);
  for(let j=0;j<=3;j++)add('trim',cut,[0,floor+.84+j*.36,front+.158],[.68,.036,.027],entry);
  add('trim',0xd4a15d,[.34,floor+.88,front+.185],[.074,.074,.085],entry);

  // Wraparound log balustrade, open in the middle for the steps.
  const gap = .85, porchX = w-.14, postZ = deck-.18;
  for(const s of [-1,1]){
    const x = s*porchX, post = 'porch'+s;
    round('post',wood(),[x,(floor+eave-.131)/2,postZ],.139,eave-floor-.131,'y',{name:post});
    add('post',cut,[s*gap,.196,postZ],[.19,.392,.2]);
    const support = {sup:[post,'platex1']};
    for(let j=0;j<3;j++){
      const y = floor+.136+j*.247, r = j===2?.132:.117;
      round('plank',wood(),[s*(gap+porchX)/2,y,postZ],r,porchX-gap+.39,'x',support);
      round('plank',wood(),[x,y+.089,front+depth*.53],r,depth+.12,'z',support);
      round('plank',wood(),[s*gap,y+.089,postZ],r,.56,'z',support);
    }
    round('beam',bark,[x,eave-.178,front+depth/2],.146,depth+.52,'z',support);
    add('beam',wood(),[s*(porchX-.21),eave-.309,postZ],[.13,.75,.14],{rot:[0,0,s*Q],sup:[post]});
    add('beam',bark,[s*.64,.245,deck+.412],[.117,.119,1.036],{rot:[.474,0,0]});
  }
  for(let i=0;i<3;i++)add('plank',wood(),[0,(3-i)*floor/4-.045,deck+.16+i*.29],[1.51,.091,.326]);

  // A single continuous roof shelters the entire porch. Exposed purlins
  // project past the gable; the fascia follows the same pitch as the shakes.
  const start = back-.44, end = deck+.32, length = end-start, mid = (start+end)/2;
  round('ridge',bark,[0,peak-.155,mid],.16,length+.12,'z',{name:'spine',sup:['platex1','platex-1']});
  const angle = Math.atan2(rise,w), c = Math.cos(angle), sn = Math.sin(angle), len = (w+.48)/c;
  for(const s of [-1,1]){
    const pt = (u,z,b) => [s*(u*c+b*sn),peak-u*sn+b*c,z];
    const name = 'slope'+s, rot = [0,0,-s*angle], n = [s*sn,c,0];
    const supports = ['spine','platez'+s,'porch'+s];
    const opts = {rot,n,sup:supports,need:2};
    for(let j=0;j<4;j++){
      const z = start+(j+.5)*length/4, raf = name+'raf'+j;
      add('rafter',bark,pt(len/2,z,-.105),[len,.103,.09],
        {...opts,name:raf,cov:['seg'+raf]});
      if(variant===2)add('roofing',bark,pt(len/2,z,0),[len,.116,length/4],
        {rot,n,name:name+j,sup:[raf],grp:['roof','seg'+raf]});
    }
    for(const z of [start,end,postZ])add('beam',wood(),pt(len/2,z,-.056),[len,.21,.135],opts);
    for(const f of [.38,.7])round('beam',wood(),pt(len*f,(front+end)/2-.07,-.163),.094,end-front-.032,'z',{sup:supports,need:2});
    add('beam',bark,pt(len,mid,-.028),[.115,.207,length+.16],opts);
    if(variant===2){
      for(let j=0;j<12;j++){
        const sheet = {rot,n,sup:[name+Math.floor(j/3)]};
        add('roofsheet',shade(j===3||j===9?0x83563d:0x676459,.84+rng()*.29),pt(len/2,start+(j+.5)*length/12,.07),[len,.039,length/12],sheet);
        add('trim',0x52483d,pt(len/2,start+j*length/12,.104),[len,.05,.03],sheet);
      }
    }else{
      // Each detachable strip carries three courses of split shakes.
      for(let row=0;row<4;row++)for(let j=0;j<4;j++){
        const z=start+(j+.5)*length/4;
        const color=shade(variant?0x59564e:0x5d4e40,.88+.22*rng());
        const raf = name+'raf'+j;
        add('roofing',color,pt((row+.5)*len/4,z,.022),[len/4,.156,length/4],
          {n,sup:[raf],grp:['roof','seg'+raf],geo:'barnShake'+((row+j)%2),rot:[0,s<0?Math.PI:0,-angle]});
      }
    }
  }
  add('cap',bark,[0,peak+.103,mid],[.235,.165,length+.17],{sup:['spine']});

  // Set the stones around a recessed mortar core. Alternate the long corner
  // stones through the front and side faces to tie the courses together.
  const cx = -w-.46, cz = back+d*.58;
  const palette = [0x8d8171,0x82786a,0xa09684,0x787773,0x8f8b80,0x74675b,0xa18a71,0x968d7b];
  const choose = a => a[Math.floor(rng()*a.length)];
  const rock = (pos,size,yaw,hex,opts) => add('trim',hex,pos,size,{
    ...opts,geo:choose(FIELDSTONES),rot:[0,yaw+(rng()-.5)*.046,(rng()-.5)*.072]
  });
  const sections = [
    // top height, core width and depth, courses, shoulder setback per face
    [1.69,1.015,1.224,6,0],
    [2.88,.779,.962,5,.121],
    [peak,.628,.756,7,.034]
  ];
  let bottom = 0, course = 0;
  sections.forEach(([top,width,depth,rows,setback],section)=>{
    const name = 'stack'+section;
    add('crate',0x554e44,[cx,(top+bottom)/2,cz],[width,top-bottom,depth],
      {name,sup:[section?'stack'+(section-1):'base'],str:6});
    let lo = bottom;
    for(let row=0;row<rows;row++,course++){
      const hi = row===rows-1?top:bottom+(top-bottom)*(row+1+(rng()-.5)*.41)/rows;
      const offset = .083+setback*(1-row/(rows-1));
      const hw = width/2+offset, hd = depth/2+offset;
      const bed = .194+rng()*.025;
      for(const face of [0,1,2,3]){
        const yaw = face*2*Q, nx = Math.round(Math.sin(yaw)), nz = Math.round(Math.cos(yaw));
        const againstWall = hi<eave-.32;
        if(nx===1&&againstWall)continue;
        const through = (face+course)%2===0;
        const half = (nx?hd:hw)-(through?0:bed), edge = nx?hw:hd;
        // Let end stones run all the way into the log wall when the
        // inner face is buried. The exposed corners still alternate.
        const inset = againstWall && !nx && !through ? bed : 0;
        const left = -half-(nz<0?inset:0), right = half+(nz>0?inset:0);
        const count = Math.max(1,Math.round((right-left)/(.32+rng()*.154)));
        const lay = (a,b,low,high) => {
          const u = (a+b)/2, v = edge-bed/2+(rng()-.5)*.04;
          const hue = choose(palette), stain = low<.32?.73:high>peak-.26?.7:1;
          rock([cx+u*nz+v*nx,(low+high)/2,cz-u*nx+v*nz],
            [b-a-.004,high-low-.004,bed],yaw,shade(hue,stain),{sup:[name],n:[nx,0,nz]});
        };
        let a = left;
        for(let k=0;k<count;k++){
          const b = k===count-1?right:left+(right-left)*(k+1+(rng()-.5)*.54)/count;
          if(hi-lo>.24 && b-a>.29 && rng()<.27){
            const joint = lo+(hi-lo)*(.32+rng()*.33);
            lay(a,b,lo,joint);
            lay(a,b,joint,hi);
          }else lay(a,b,lo,hi);
          a=b;
        }
      }
      lo = hi;
    }
    bottom=top;
  });
  // Overhanging stone coping and a soot-darkened flue, open around the smoke source.
  const cap = {sup:['stack2'],n:[0,1,0]};
  rock([cx,peak+.068,cz],[1.015,.15,1.13],0,0x817971,cap);
  for(const s of [-1,1]){
    rock([cx+s*.292,peak+.244,cz],[.141,.218,.734],0,0x514940,cap);
    rock([cx,peak+.244,cz+s*.298],[.461,.218,.14],0,0x5e554a,cap);
  }
  add('trim',0x191817,[cx,peak+.18,cz],[.49,.044,.51],{...cap,name:'chimTop'});
  for(const piece of out)if(BOARDS.has(piece.kind)){
    piece.salvage=1;
    piece.planked=piece.kind==='roofing';
  }
  out.roofPlanks=HOUSE.cabinRoof;
  return out;
}
// A round timber pole from A to B (a cylinder piece: radius r): its position, turn and length.
const _UPV = new THREE.Vector3(0, 1, 0);
function pole(A, B) {
  const d = new THREE.Vector3().subVectors(B, A), len = d.length();
  return { pos: A.clone().add(B).multiplyScalar(0.5).toArray(), quat: new THREE.Quaternion().setFromUnitVectors(_UPV, d.normalize()), len };
}
// The timber sets and tramway can break away independently of the rock.
export function mineFrame(rng, decay=.4) {
  const out=[], add=(kind,hex,pos,size,opts)=>out.push({kind,hex,pos,size,...opts});
  const wood=age(0x846140,decay), iron=0x433b33;
  for(let k=0;k<3;k++){
    const z=.32-k*1.47,w=1.4-.12*k,h=3.05-.23*k;
    const oak=shade(wood,[1,.5,.23][k]),cap='cap'+k;
    for(const s of [-1,1]){
      const name='post'+k+'_'+s;
      add('base',shade(0x65594a,1-.24*k),[s*w,.16,z],[.56,.34,.6],{name:'foot'+name,ground:true});
      add('post',oak,[s*w,(h+.31)/2,z],[.37,h-.31,.43],{name,sup:['foot'+name]});
      const brace=strut(new THREE.Vector3(s*w,h-.84,z),new THREE.Vector3(s*(w-.81),h,z),new THREE.Vector3(0,0,1));
      add('brace',shade(oak,.83),brace.pos,[brace.len,.22,.27],{quat:brace.quat,sup:[name,cap]});
      if(k) continue;
      for(const y of [.52,2.42,2.9]){
        add('trim',iron,[s*w,y,z],[.41,.125,.47],{sup:[name]});
        for(const dx of [-.11,.11]) add('trim',0xa08663,[s*w+dx,y,z+.25],[.047,.047,.041],{sup:[name]});
      }
      for(let i=0;i<4;i++) add('trim',shade(oak,.56),[s*w+rng()*.28-.14,.91+rng()*1.1,z+.217],[.012,.24+rng()*.42,.009],{sup:[name]});
      for(let i=0;i<9;i++) add('plank',shade(oak,.6+rng()*.43),[s*1.94,.32+i*.326,.13],[.85+rng()*.25,.31,.19],{sup:[name]});
      add('beam',shade(oak,.72),[s*2.2,1.57,.29],[.15,3.07,.18],{sup:[name]});
    }
    add('beam',oak,[0,h+.19,z],[k?2*w+.35:4.73,.4,.49],{name:cap,sup:['post'+k+'_-1','post'+k+'_1']});
  }
  const mount={sup:['cap0']};
  for(let i=0;i<9;i++) add('plank',shade(wood,.64+rng()*.32),[(i-4)*.5,3.5,.07],[.495,.12,1.53+rng()*.12],{...mount,rot:[.085,0,0]});
  add('beam',shade(wood,.76),[0,3.46,.83],[4.69,.16,.16],mount);
  // Crossed picks on an iron keystone.
  add('trim',iron,[0,3.19,.61],[.79,.53,.07],mount);
  for(const s of [-1,1]){
    add('trim',0xcfac73,[0,3.18,.674],[.055,.58,.04],{...mount,rot:[0,0,s*.86]});
    add('trim',0xbeb39a,[s*.193,3.34,.684],[.27,.061,.047],{...mount,rot:[0,0,-s*.86]});
  }
  for(const x of [-1,1]){
    add('trim',iron,[x,3.04,.59],[.32,.07,.33],mount);
    add('trim',0xffc779,[x,2.897,.59],[.098,.22,.098],{...mount,geo:'cyl'});
    add('trim',iron,[x,2.77,.59],[.225,.05,.225],mount);
  }
  // The cart stands on a level apron. The drift descends beyond the first joint.
  const joint=1.5, grade=.105, angle=-Math.atan(grade);
  for(const [a,b,rot,name] of [[-3.92,joint,angle,'drift'],[joint,4,0,'apron']]){
    const z=(a+b)/2, rise=Math.min(0,z-joint)*grade, length=(b-a)/Math.cos(rot);
    add('base',name==='drift'?0x40362c:0x534537,[0,.04+rise,z],[2.01,.12,length],{ground:true,name,rot:[rot,0,0]});
    for(const s of [-1,1]){
      const mount={sup:[name],rot:[rot,0,0]};
      add('rail',iron,[s*.45,.23+rise,z],[.089,.06,length],mount);
      add('rail',name==='drift'?0x746654:0x968470,[s*.45,.27+rise,z],[.106,.02,length],mount);
    }
  }
  for(let i=0;i<15;i++){
    const z=-3.56+i*.52,inside=z<joint;
    add('rail',shade(wood,z<0?.34:.64+rng()*.24),[0,.15+Math.min(0,z-joint)*grade,z],[1.56,.1,.19],
      {sup:[inside?'drift':'apron'],rot:[inside?angle:0,(rng()-.5)*.045,0]});
  }
  return out;
}

// a jetty from the beach out over the shallows: pairs of round piles down to the bed (opt.piles: the depth of each
// pair below the deck), stringers, deck boards, mooring cleats and rope rails
export function dock(rng,decay=.4,opt={}){
  if(opt.bed)return pier(rng,decay,opt);   // (the long one)
  const depths=opt.piles||[1,1.2,1.5,1.8,2.1,2.4],end=depths.length-1;
  const drop=1.05; // Keep the deck about .77 above the sea.
  const out=[], timber=age(0x514338,decay), rope=0x8c795e;
  const add=(kind,hex,pos,size,sup,o={})=>out.push({kind,hex,pos,size,sup,...o});
  const board=()=>shade(age(rng()<.22?0x655444:0x817564,decay),.75+.44*rng());
  for(let i=0;i<=end;i++){
    const z=3*i,depth=depths[i],top=1.65+.32*rng()-drop;
    for(const s of [-1,1]){
      const x=s*1.04,id='pile'+i+s;
      add('post',timber,[x,(top+1-depth)/2,z],[.134,top-1+depth,.134],[],{name:id,geo:'cyl',ground:true});
      add('cap',0x504941,[x,top,z],[.148,.075,.148],[id],{geo:'cyl'});
      for(let j=0;j<3;j++)add('trim',rope,[x,top-.14-j*.055,z],[.147,.048,.147],[id],{geo:'cyl'});
      if(!i)continue;
      const beam='span'+i+s;
      add('beam',timber,[s*.83,1,z-1.5],[.18,.26,3.14],[id,'pile'+(i-1)+s],{name:beam});
      if(i<=2||i===end){
        for(let j=0;j<2;j++)add('rail',rope,[x,1.58, z-2.25+j*1.5],[.024,1.52,.024],[beam],{geo:'cyl',rot:[Math.PI/2+(j?-.16:.16),0,0]});
      }
      if(i%2===0&&s===-1){
        add('rail',rope,[-1.17,1.13,z-1.47],[.058,.43,.058],[beam]);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          add('loose',j%2?0x383532:0x32302c,[-1.21,.79+.293*Math.cos(a),z-1.47+.293*Math.sin(a)],[.2,.143,.18],[beam],{rot:[a,0,0]});
        }
      }
      if(i===end&&s===1){
        for(const dz of [1.82,1.2])add('rail',0x777670,[1.018,1.26,z-dz],[.43,.085,.085],[beam]);
        for(let j=0;j<2;j++)add('rail',0x777670,[1.19,.76,z-1.82+j*.62],[.047,1.65,.047],[beam],{geo:'cyl'});
        for(let j=0;j<5;j++)add('rail',0x655e50,[1.19,.08+j*.29,z-1.51],[.043,.69,.043],[beam],{geo:'cyl',rot:[Math.PI/2,0,0]});
      }
    }
    add('beam',timber,[0,.8,z],[2.34,.16,.19],['pile'+i+'1','pile'+i+'-1'],{need:1});
    if(!i)continue;
    const sup=['span'+i+'1','span'+i+'-1'];
    for(let j=0;j<11;j++){
      const edge=j===0||j===10;
      const width=edge?1.8:2.24+rng()*.12-(rng()<.18?.29:0);
      add('plank',board(),[.1*rng()-.05,1.17+.028*rng(),z-3+(j+.5)*3/11],[width,.095,.242+rng()*.019],sup,{rot:[0,(rng()-.5)*.022,(rng()-.5)*.014],n:[0,1,0]});
    }
    if(i%2===0)for(const s of [-1,1]){
      add('rail',0x423b33,[s*.79,1.295,z-.59],[.085,.17,.11],sup);
      add('rail',0x494139,[s*.79,1.4,z-.59],[.11,.065,.4],sup);
    }
  }
  // The piles still reach the seabed. Move the hardware and stringers together.
  for(const piece of out)if(piece.kind!=='post'&&piece.kind!=='cap'&&piece.kind!=='trim')piece.pos[1]-=drop;
  const land=(opt.land??0)+.08, rise=1.17-drop-land, angle=-Math.atan2(rise,3.5),len=Math.hypot(rise,3.5);
  for(const s of [-1,1])add('beam',timber,[s*.78,land+rise/2-.12,-1.75],[.16,.17,len],[],{name:'r'+s,ground:true,rot:[angle,0,0]});
  for(let i=0;i<13;i++){
    const f=(i+.5)/13;
    add('plank',board(),[0,land+rise*f,3.5*(f-1)],[i===12?1.8:2.12,.095,len/13-.015],['r1','r-1'],{rot:[angle,0,0],n:[0,1,0]});
  }
  return out;
}

// The long pier: a dock 2.5 times the length and twice the width, its far end a T of the same width with room for boats along every side.
// Built as the dock is. opt.bed(x, z): the sea bed's height there; opt.land: the beach's at the foot of its ramp.
export const PIER={L:45,W:4.6,HEAD:17.8};   // how far out it reaches, how wide both parts are, how long the T is
export function pier(rng,decay=.4,opt={}){
  const {L,W,HEAD}=PIER, bed=opt.bed||((x,z)=>-.5-.029*z), out=[], timber=age(0x514338,decay), rope=0x8c795e;
  const add=(kind,hex,pos,size,sup,o={})=>out.push({kind,hex,pos,size,sup,...o});
  const board=()=>shade(age(rng()<.22?0x655444:0x817564,decay),.75+.44*rng());
  const Z0=L-W, BAY=(Z0+.2)/14, ZI=Z0+.2, ZO=L-.2, ZM=(ZI+ZO)/2, E=W/2-.15, DECK=.12;   // (where the T starts, the stem's bays, the T's two rows of piles and its middle, the edge piles, the boards' height)
  // a tall pile at the deck's edge, capped, some with rope round them; a short one under the middle
  const pile=(id,x,z,wrap)=>{
    const foot=bed(x,z)-.4, top=.62+.3*rng();
    add('post',timber,[x,(top+foot)/2,z],[.134,top-foot,.134],[],{name:id,geo:'cyl',ground:true});
    add('cap',0x504941,[x,top,z],[.148,.075,.148],[id],{geo:'cyl'});
    if(wrap)for(let j=0;j<2;j++)add('trim',rope,[x,top-.15-j*.06,z],[.147,.05,.147],[id],{geo:'cyl'});
  };
  const prop=(id,x,z)=>{ const foot=bed(x,z)-.4; add('post',timber,[x,(foot-.25)/2,z],[.12,-.25-foot,.12],[],{name:id,geo:'cyl',ground:true}); };
  // a cleat to tie up to; an old tyre hung on the edge (side: which way it faces, along x or z)
  const cleat=(x,z,along,sup)=>{
    add('rail',0x423b33,[x,DECK+.125,z],[.1,.17,.1],sup);
    add('rail',0x494139,[x,DECK+.23,z],along==='z'?[.11,.065,.4]:[.4,.065,.11],sup);
  };
  const tyre=(x,z,dx,dz,sup)=>{
    const at=(o,y,u)=>[x+dx*o+dz*u,y,z+dz*o+dx*u], face=(a,y,b)=>dx?[a,y,b]:[b,y,a];
    add('rail',rope,at(.03,-.03,0),face(.058,.4,.058),sup);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      add('loose',j%2?0x383532:0x32302c,at(.1,-.28+.293*Math.cos(a),.293*Math.sin(a)),face(.2,.143,.18),sup,{rot:dx?[a,0,0]:[0,0,-a]});
    }
  };

  // the stem: rows of three piles, a cross beam on each row, three stringers from row to row, boards across them
  for(let k=0;k<=14;k++){
    const z=k*BAY;
    for(const s of [-1,1])pile('p'+k+s,s*E,z,k%2===0);
    prop('m'+k,0,z);
    add('beam',timber,[0,-.25,z],[2*E+.2,.16,.19],['p'+k+'1','p'+k+'-1','m'+k],{name:'x'+k,need:1});
    if(!k)continue;
    for(const s of [-1,0,1]){
      const id=(i)=>s?'p'+i+s:'m'+i;
      add('beam',timber,[s*1.7,-.05,z-BAY/2],[.18,.26,BAY-.006],[id(k),id(k-1)],{name:'s'+k+s});
    }
    const sup=['s'+k+'1','s'+k+'-1'], end=k===14?Z0:z, n=k===14?10:11, step=(end-z+BAY)/n;
    for(let j=0;j<n;j++){
      const edge=j===0||j===10, width=edge?2*E-.3:W-.12+rng()*.12-(rng()<.14?.3:0);
      add('plank',board(),[.1*rng()-.05,DECK+.028*rng(),z-BAY+(j+.5)*step],[edge?width-.1:width,.095,.242+rng()*.019],sup,{rot:[0,(rng()-.5)*.011,(rng()-.5)*.007],n:[0,1,0]});
    }
    for(const s of [-1,1]){
      if(k<=3)for(let j=0;j<2;j++)add('rail',rope,[s*E,.53,z-BAY*(.75-j*.5)],[.024,BAY/2+.03,.024],['p'+k+s],{geo:'cyl',rot:[Math.PI/2+(j?-.16:.16),0,0]});   // (a slack rope over the shallows)
      else if(k%2===0&&k<14)cleat(s*(E-.12),z-BAY/2,'z',['s'+k+s]);
      if(k===7+s*2)tyre(s*W/2,z-BAY/2,s,0,['s'+k+s]);
    }
  }

  // the T: two rows of piles along it (the stem's last row stands in the inner one), its boards running the other way
  const xs=[-HEAD/2+.15,-E-3.3,-E,E,E+3.3,HEAD/2-.15], row=(i,o)=>!o&&(i===2||i===3)?'p14'+(i===2?-1:1):'h'+i+o;
  xs.forEach((x,i)=>{
    for(const o of [0,1])if(o||(i!==2&&i!==3))pile(row(i,o),x,o?ZO:ZI,(i+o)%2===0);
    prop('n'+i,x,ZM);
    add('beam',timber,[x,-.258,ZM],[.19,.16,ZO-ZI+.2],[row(i,0),row(i,1),'n'+i],{name:'y'+i,need:1});
    if(!i)return;
    const a=xs[i-1];
    for(const r of [0,1,2])add('beam',timber,[(a+x)/2,-.05,ZM+(r-1)*1.6],[x-a-.006,.26,.18],r===1?['n'+i,'n'+(i-1)]:[row(i,r/2),row(i-1,r/2)],{name:'t'+i+r});
    const mid=(a+x)/2, sup=['t'+i+'0','t'+i+'2'];
    cleat(mid,ZO-.12,'x',['t'+i+'2']);
    if(i!==3)cleat(mid,ZI+.12,'x',['t'+i+'0']);
    if(i===2||i===4)tyre(mid+(i-3)*.8,L,0,1,['t'+i+'2']);
  });
  const n=66;
  for(let j=0;j<n;j++){
    const x=((j+.5)/n-.5)*HEAD, i=Math.max(1,xs.findIndex((v)=>v>=x)<0?5:xs.findIndex((v)=>v>=x)), edge=xs.some((v)=>Math.abs(v-x)<.27);
    add('plank',board(),[x,DECK+.028*rng(),ZM+(edge?0:.08*rng()-.04)],[.242+rng()*.018,.095,edge?ZO-ZI-.32:W-.14+rng()*.06-(rng()<.14?.25:0)],['t'+i+'0','t'+i+'2'],{rot:[(rng()-.5)*.007,(rng()-.5)*.011,0],n:[0,1,0]});
  }
  // a ladder down to the water at each end of it
  for(const s of [-1,1]){
    const sup=[s>0?'y5':'y0'], X=HEAD/2;
    for(const d of [-.31,.31]){
      add('rail',0x777670,[s*(X-.12),DECK+.09,ZM+d],[.43,.085,.085],sup);
      add('rail',0x777670,[s*(X+.055),-.42,ZM+d],[.047,1.95,.047],sup,{geo:'cyl'});
    }
    for(let j=0;j<6;j++)add('rail',0x655e50,[s*(X+.055),-1.26+j*.29,ZM],[.043,.6,.043],sup,{geo:'cyl',rot:[Math.PI/2,0,0]});
  }

  // the ramp up from the beach
  const land=(opt.land??0)+.08, rise=DECK-land, angle=-Math.atan2(rise,3.5), len=Math.hypot(rise,3.5);
  for(const s of [-1,0,1])add('beam',timber,[s*1.6,land+rise/2-.12,-1.75],[.16,.17,len],[],{name:'r'+s,ground:true,rot:[angle,0,0]});
  for(let i=0;i<13;i++){
    const f=(i+.5)/13;
    add('plank',board(),[0,land+rise*f,3.5*(f-1)],[i===12?2*E-.35:W-.25,.095,len/13-.015],['r1','r-1'],{rot:[angle,0,0],n:[0,1,0]});
  }
  return out;
}

// Forest lookout. Each storey carries the next; stairs and landings can
// tear away independently without taking the entire cab with them.
export function lookout(rng, decay=.15, {feet=[0,0,0,0]}={}) {
  const out=[], H=10.2, dark=0x291e1b, timber=0x493027, oak=0x684436;
  const green=0x30574b, cream=0xffdfa0, iron=0x393b3b, red=0xa43d2b;
  const tone=c=>shade(c,.91+rng()*.16-decay*.18);
  const add=(kind,hex,pos,size,opt)=>out.push({kind,hex,pos,size,...opt});
  const V=(...p)=>new THREE.Vector3(...p);
  function bar(kind,c,a,b,w,d,normal,opt) {
    const {pos,quat,len}=strut(V(...a),V(...b),V(...normal));
    add(kind,c,pos,[len,w,d],{quat,...opt});
  }
  const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
  const spread=y=>2.83-.035*y;
  for(const [i,[x,z]] of corners.entries()){
    const foot=feet[i]-.18, h=.36-foot;
    add('footing',tone(0x948979),[x*2.83,foot+h/2,z*2.83],[.64,h,.64],{name:'pier'+i,ground:true});
    add('band',iron,[x*2.83,.42,z*2.83],[.39,.12,.39],{name:'shoe'+i,sup:['pier'+i]});
    for(let k=0;k<3;k++){
      const lo=k ? k*3.4 : .48, hi=(k+1)*3.4-.18;
      const point=y=>[x*spread(y),y,z*spread(y)];
      bar('leg',tone(timber),point(lo),point(hi),.29,.29,[0,0,1],
        {name:'leg'+k+i,grp:'tier'+k,sup:[k ? 'cap'+(k-1)+i : 'shoe'+i]});
      add('beam',dark,point(hi+.09),[.37,.18,.37],{name:'cap'+k+i,sup:['leg'+k+i]});
    }
  }
  // Local u runs along a face, v points outwards.
  for(let side=0;side<4;side++){
    const [x,z]=corners[side], [xx,zz]=corners[(side+1)%4];
    const nx=(x+xx)/2,nz=(z+zz)/2,n=[nx,0,nz];
    const pt=(u,y,v)=>[nz*u+nx*v,y,-nx*u+nz*v];
    const dims=(w,h,d)=>nx ? [d,h,w] : [w,h,d];
    for(let k=0;k<3;k++){
      const sup=['leg'+k+side,'leg'+k+((side+1)%4)], top=(k+1)*3.4;
      const width=spread(top);
      add('beam',tone(oak),pt(0,top-.11,width),dims(2*width-.35,.22,.23),{sup});
      if(!k && side===3) continue; // stair entrance
      for(const s of [-1,1]){
        const lo=k*3.4+(k ? .13 : .6),hi=top-.28;
        const a=pt(-s*spread(lo),lo,spread(lo)+s*.198);
        const b=pt(s*spread(hi),hi,spread(hi)+s*.198);
        bar('tbrace',tone(oak),a,b,.164,.106,n,{sup,need:2});
      }
    }
    for(let i=-2;i<2;i++){
      add('trim',tone(green),pt(i*1.5,H+.52,3),dims(.091,1.04,.091),
        {name:'railpost'+side+','+i,sup:['floor']});
    }
    for(const y of [.47,1.04]) add('rail',y>1?cream:green,pt(0,H+y,3),dims(6,.071,.08),
      {sup:[-2,-1,0,1].map(i=>'railpost'+side+','+i).concat('railpost'+((side+1)%4)+',-2'),need:2});
  }
  // Knee braces under the projecting catwalk and an entrance plinth.
  for(const [i,[x,z]] of corners.entries()){
    for(const axis of [0,1]) {
      const a=[x*2.52,H-1.02,z*2.52],b=[x*2.52,H-.19,z*2.52];
      b[axis*2]=axis ? z*3.09 : x*3.09;
      bar('brace',tone(timber),a,b,.15,.15,axis?[1,0,0]:[0,0,1],{sup:['leg2'+i]});
    }
  }
  const depth=.24-Math.min(0,feet[3]);
  add('footing',0x81776a,[-2.08,-depth/2,-1.99],[1.12,depth,1.08],{ground:true});
  // Three alternating flights, with two landings bridging the stringers.
  for(let k=0;k<3;k++){
    const dir=k===1?-1:1, z=k===1?-.91:-1.99, y=k*3.4;
    const group='flight'+k;
    for(const side of [-1,1]){
      const line=(lift,kind,c,w,opt)=>bar(kind,c,[-1.62*dir,y+lift,z+side*.455],
        [1.62*dir,y+3.4+lift,z+side*.455],w,.076,[0,0,1],opt);
      line(-.045,'beam',timber,.19,{grp:group,sup:['tier'+k],need:2});
      line(.87,'rail',oak,.068,{sup:[group]});
      for(const f of [0,.5,1]) add('trim',dark,[(f-.5)*3.24*dir,y+3.4*f+.435,z+side*.455],
        [.063,.87,.063],{sup:[group]});
    }
    for(let j=0;j<16;j++) add('plank',tone(oak),[(j-7.5)*.2025*dir,y+(j+1)*.2125-.035,z],
      [.225,.07,.88],{sup:[group]});
    if(k<2){
      add('deck',tone(timber),[dir*2.04,y+3.33,-1.45],[.88,.14,2.08],{sup:['tier'+k],need:2});
      add('beam',dark,[dir*2.14,y+3.15,0],[.18,.22,5.33],{sup:['tier'+k],need:2});
    }
  }
  // Deck boards stop either side of the stairwell.
  for(let i=0;i<18;i++){
    const z=(i-8.5)*.35;
    const board=(l,r)=>add('deck',tone(oak),[(l+r)/2,H-.07,z],[r-l,.14,.348],
      {grp:'floor',sup:['tier2'],need:2});
    if(i>=2 && i<=4){board(-3.15,-.78);board(1.62,3.15);}
    else board(-3.15,3.15);
  }
  // Four banks of windows, deep sills, cream sash and a timber door.
  for(let face=0;face<4;face++){
    const [nx,nz]=[[0,1],[1,0],[0,-1],[-1,0]][face];
    const wall='wall'+face, span=3.56;
    function panel(kind,c,u,y,w,h,d,v,opt){
      add(kind,c,[nz*u+nx*v,H+y,.38-nx*u+nz*v],nx?[d,h,w]:[w,h,d],
        {n:[nx,0,nz],...opt});
    }
    for(let j=0;j<4;j++){
      const u=(j-1.5)*.89, door=face===0 && j===2, base='bay'+face+j;
      if(door){
        // The clear opening between jambs is .804 m. Skip the entire
        // window assembly here, including its projecting sill.
        panel('door',0x77432b,u,1.068,.788,2.096,.105,1.7475,
          {name:base,grp:wall,sup:['floor']});
        const trim={sup:[base]};
        for(const side of [-1,1])
          panel('trim',0x502e21,u+side*.35,1.068,.088,2.096,.04,1.82,trim);
        for(const y of [.096,1.135,2.04])
          panel('trim',0x583222,u,y,.612,.152,.04,1.82,trim);
        for(const offset of [-.153,0,.153])
          panel('trim',0x562f22,u+offset,1.068,.012,2.06,.008,1.804,trim);
        panel('trim',iron,u+.27,1.135,.075,.14,.018,1.849,trim);
        panel('trim',0xe9b960,u+.23,1.147,.138,.035,.055,1.885,trim);
        panel('trim',cream,u,2.138,.804,.044,.15,1.755,trim);
        continue;
      }
      panel('siding',tone(timber),u,.44,.804,.88,.11,1.735,
        {name:base,grp:wall,sup:['floor']});
      for(const y of [.13,.36,.59,.82]) panel('trim',0x79533b,u,y,.804,.035,.032,1.803,{sup:[base]});
      panel('glass',tone([0x537880,0x749699,0x537781,0x405e69][(face+j)%4]),
        u,1.55,.804,1.22,.052,1.737,{sup:[base]});
      panel('trim',cream,u,1.81,.804,.045,.072,1.776,{sup:[base]});
      panel('trim',cream,u,.91,.804,.06,.18,1.77,{sup:[base]});
    }
    for(let j=-2;j<2;j++) panel('post',cream,j*.89,1.11,.086,2.22,.122,1.755,{sup:[wall]});
    panel('beam',green,0,2.245,span,.17,.165,1.74,{grp:'headers',sup:[wall],need:2});
  }
  // The lookout's crest on the front balustrade: a burning evergreen, the same as on the ranger's sleeve.
  add('trim',0xffffff,[0,H+.66,3.05+SIGN.d/2],[SIGN.w,SIGN.h,SIGN.d],{geo:'crest',name:'plaque',sup:['railpost0,0']});
  // Raised-seam red tin roof. The gable boards are cut to the pitch.
  const eave=H+2.33, apex=eave+.61, slope=.61/1.78;
  for(const s of [-1,1]){
    gableEnd(add,9,1.78,.38+s*1.725,eave,apex,slope,.105,
      {hex:()=>tone(timber),name:i=>'gable'+s+':'+i,grp:'ends',sup:['headers'],n:[0,0,s]});
    const edge=2.25, angle=-s*Math.atan(slope), len=Math.hypot(edge,edge*slope);
    const roof='roof'+s;
    add('roofsheet',tone(red),[s*edge/2,apex-edge*slope/2+.06,.38],[len,.11,4.54],
      {rot:[0,0,angle],name:roof,sup:['headers'],need:2,n:[-Math.sin(angle),Math.cos(angle),0]});
    for(let i=-5;i<=5;i++) add('rib',0xcf593a,[s*edge/2,apex-edge*slope/2+.132,.38+i*.44],
      [len,.044,.045],{rot:[0,0,angle],sup:[roof]});
    add('trim',cream,[s*2.205,apex-edge*slope-.057,.38],[.105,.16,4.52],{sup:[roof]});
    for(const end of [-1,1]) add('trim',cream,[s*edge/2,apex-edge*slope/2,.38+end*2.29],
      [len,.16,.067],{rot:[0,0,angle],sup:[roof]});
  }
  add('ridge',0x762f25,[0,apex+.13,.38],[.18,.155,4.65],{sup:['roof1','roof-1'],name:'ridgecap'});
  // Radio mast with horizontal aerial and a red obstruction beacon.
  add('rail',iron,[0,apex+1.22,-.86],[.047,2.12,.047],{geo:'cyl',name:'mast',sup:['ridgecap']});
  for(const y of [1.52,1.85]) add('rung',iron,[0,apex+y,-.86],[.98,.038,.04],{sup:['mast']});
  add('vent',0xf34a26,[0,apex+2.37,-.86],[.09,.18,.09],{geo:'cyl',sup:['mast']});
  return out;
}

// Plank privy, facing +Z. Staggered silvered boards, a cut-through moon
// and two strap hinges. Each wall and the door can blow away separately.
export function outhouse(rng,decay=.35) {
  const parts=[], wood=[0x85634b,0x755642,0x92775d,0x6c5141,0x816856];
  const board=()=>shade(wood[Math.floor(rng()*wood.length)],1.05-decay*.3);
  const dark=0x49362a, iron=0x473933;
  const add=(kind,hex,pos,size,o)=>parts.push({kind,hex,pos,size,...o});
  for(const s of [-1,1]) add('footing',0x736a5e,[s*.48,.049,0],[.19,.108,1.56],{ground:true,grp:'sills'});
  add('deck',dark,[0,.158,0],[1.4,.11,1.53],{name:'floor',sup:['sills']});
  add('plank',board(),[0,.085,.91],[1.03,.17,.31],{sup:['floor']});
  for(const x of [-1,1]) for(const z of [-1,1])
    add('post',dark,[x*.585,1.282,z*.658],[.106,2.14,.11],{grp:'posts',sup:['floor']});
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const h=2.135-.032*rng();
      add('plank',board(),[s*.667,.213+h/2,(i-4)*.162],[.058,h,.158],{sup:['posts'],n:[s,0,0]});
    }
    for(const y of [.325,2.232]) add('beam',dark,[s*.576,y,0],[.118,.088,1.26],{sup:['posts']});
  }
  for(let i=-4;i<=4;i++) add('plank',board(),[i*.151,1.28,-.744],[.148,2.134,.061],{sup:['posts'],n:[0,0,-1]});
  for(const s of [-1,1])add('plank',board(),[s*.571,1.28,.744],[.209,2.134,.061],{sup:['posts']});
  add('beam',dark,[0,2.287,.744],[.935,.122,.074],{sup:['posts']});
  // A dark interior lintel behind the vent leaves a gap for airflow.
  add('plank',0x211b17,[0,1.735,.559],[.83,.57,.032],{sup:['posts']});
  // An inset band of narrow strips cuts a crescent right through the leaf.
  const door=(x,y,w,h,c)=>add('door',c,[x,y,.739],[w,h,.062],{grp:'leaf',sup:['hinge'],n:[0,0,1]});
  for(let i=-2;i<=2;i++){
    const c=board(), x=i*.183;
    if(Math.abs(i)===2) door(x,1.217,.18,1.99,c);
    else {door(x,.891,.18,1.338,c);door(x,2.056,.18,.312,c);}
  }
  const cutWood=board();
  for(let i=0;i<14;i++){
    const h=.34/14, y=(i+.5)*h-.17, r=Math.sqrt(.17**2-y*y);
    const end=Math.min(r,.084-Math.sqrt(Math.max(0,.158**2-y*y)));
    const right=Math.max(-r,end);
    door(-(.273+r)/2,1.73+y,.273-r,h,cutWood);
    door((.273+right)/2,1.73+y,.273-right,h,cutWood);
  }
  for(const y of [.412,2.011]){
    add('brace',dark,[0,y,.797],[.882,.102,.055],{sup:['leaf']});
    add('trim',iron,[-.524,y,.808],[.099,.154,.068],{grp:'hinge',sup:['posts']});
    add('rail',iron,[-.319,y,.843],[.455,.056,.037],{sup:['leaf']});
    for(const x of [-.49,-.19])add('rung',0x926343,[x,y,.87],[.018,.023,.018],{geo:'cyl',rot:[Math.PI/2,0,0],sup:['leaf']});
  }
  add('brace',dark,[0,.969,.799],[1.254,.087,.054],{rot:[0,0,.941],sup:['leaf']});
  add('rail',iron,[.342,1.093,.818],[.046,.213,.099],{sup:['leaf']});
  // Gabled rusty roof and a small vent stack with rain cap.
  const pitch=.38;
  for(const s of [-1,1]){
    gableEnd(add,7,.699,s*.738,2.348,2.348+.699*pitch,pitch,.068,
      {hex:board,name:i=>'end'+s+i,grp:'ends',sup:['posts'],n:[0,0,s]});
    const angle=-s*Math.atan(pitch);
    add('roofsheet',shade(0x71534a,.94+.18*rng()),[s*.406,2.499,0],[.875,.082,1.839],
      {rot:[0,0,angle],name:'sheet'+s,grp:'roof',sup:['posts'],need:2});
    for(let i=-4;i<=4;i++) add('rib',i%3 ? 0x896c58:0x995738,[s*.406,2.553,i*.206],
      [.872,.032,.036],{rot:[0,0,angle],sup:['sheet'+s]});
  }
  add('ridge',0x513b32,[0,2.678,0],[.102,.099,1.885],{sup:['roof']});
  add('vent',iron,[-.505,2.704,-.49],[.067,.519,.067],{geo:'cyl',sup:['sheet-1'],name:'pipe'});
  add('vent',0x82523e,[-.505,2.986,-.49],[.107,.05,.107],{geo:'cyl',sup:['pipe']});
  return parts;
}
