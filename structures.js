import * as THREE from 'three';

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

export function barn(rng, decay = 0) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const WOOD = [0x8a7866, 0x7a6858, 0x968574, 0x84705c];
  const W = () => pick(WOOD);
  const roof = pick([0x6e5a4a, 0x7a5a44, 0x5e544e]);
  const FRAME = 0x5e4c3c, TRIM = 0xb4a488, GLASS = 0x2c2e36, DARK = 0x2e2620;
  const out = [];
  const add = (kind, hex, pos, size, o = {}) => { out.push({ kind, hex, pos, size, ...o }); };
  const SIDES = [['E', 1], ['W', -1]], ENDS = [['N', 1], ['S', -1]];

  // foundation: stays put
  add('base', 0x8a8274, [0, 0.08, 0], [8.7, 0.16, 12.7], { name: 'base', ground: true });

  // frame: corner and middle posts, door posts, top plates, tie beams, cross braces
  for (const [s, X] of SIDES) {
    for (const [e, Z] of ENDS) add('post', FRAME, [X * 3.82, 2.5, Z * 5.82], [0.36, 5, 0.36], { name: `post${s}${e}`, sup: ['base'], cov: ['wall' + s, 'wall' + e] });
    add('post', FRAME, [X * 3.82, 2.5, 0], [0.36, 5, 0.36], { name: `post${s}M`, sup: ['base'], cov: ['wall' + s] });
    add('beam', FRAME, [X * 3.82, 5.05, 0], [0.32, 0.3, 12], { name: 'plate' + s, sup: [`post${s}N`, `post${s}M`, `post${s}S`], need: 2, req: ['tieN', 'tieS'], cov: ['wall' + s, 'roof' + s] });
    for (const [e, Z] of ENDS) add('brace', FRAME, [X * 3.6, 2.55, Z * 3.35], [0.18, 6.08, 0.22], { rot: [-Z * Q, 0, 0], sup: [`post${s}${e}`, 'plate' + s], cov: ['wall' + s] });
  }
  for (const [e, Z] of ENDS) add('beam', FRAME, [0, 5.05, Z * 5.82], [8, 0.3, 0.32], { name: 'tie' + e, sup: [`postE${e}`, `postW${e}`], need: 2, cov: ['wall' + e, 'gable' + e] });
  for (const [nm, x] of [['dpL', -1.32], ['dpR', 1.32]]) add('dpost', FRAME, [x, 1.85, 5.82], [0.3, 3.7, 0.3], { name: nm, sup: ['base'], cov: ['doors', 'wallN'] });

  // side walls: twelve vertical planks each, a window on each
  for (const [s, X] of SIDES) {
    for (let i = 0; i < 12; i++) add('plank', W(), [X * 4.07, 2.5, -5.5 + i], [0.14, 5, 1], { name: `w${s}${i}`, grp: ['wall' + s, 'walls'], sup: ['plate' + s], n: [X, 0, 0] });
    const win = { sup: [`w${s}2`, `w${s}3`, `w${s}4`], n: [X, 0, 0] };
    add('glass', GLASS, [X * 4.16, 3, -2.5], [0.06, 1, 1.1], { name: 'win' + s, ...win });
    for (const y of [2.44, 3.56]) add('trim', TRIM, [X * 4.19, y, -2.5], [0.08, 0.12, 1.34], win);
    for (const z of [-3.1, -1.9]) add('trim', TRIM, [X * 4.19, 3, z], [0.08, 1, 0.12], win);
  }
  // back wall
  for (let i = 0; i < 8; i++) add('plank', W(), [-3.5 + i, 2.5, -6.07], [1, 5, 0.14], { grp: ['wallS', 'walls'], sup: ['tieS'], n: [0, 0, -1] });
  // front wall around the big door, and the header over it
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) add('plank', W(), [sx * (4 - 0.4667 - k * 0.9333), 2.5, 6.07], [0.9333, 5, 0.14], { grp: ['wallN', 'walls'], sup: ['tieN'], n: [0, 0, 1] });
  for (const x of [-0.6, 0.6]) add('plank', W(), [x, 4.3, 6.07], [1.2, 1.4, 0.14], { grp: ['wallN', 'walls'], sup: ['tieN'], n: [0, 0, 1] });
  // gables: planks stepping up to the ridge
  for (const [e, Z] of ENDS) for (let i = 0; i < 8; i++) {
    const x = -3.5 + i, h = 4 - Math.abs(x);
    add('gable', W(), [x, 5 + h / 2, Z * 6.07], [1, h, 0.14], { name: `g${e}${i}`, grp: ['gable' + e, 'walls'], sup: ['tie' + e], n: [0, 0, Z] });
  }
  // loft opening with its door hanging open
  add('glass', DARK, [0, 6.3, 6.16], [1.1, 1, 0.04], { name: 'loft', sup: ['gN3', 'gN4'], n: [0, 0, 1], str: 3 });
  add('door', W(), [0.55 + Math.cos(1) * 0.55, 6.3, 6.18 + Math.sin(1) * 0.55], [1.1, 1, 0.08], { rot: [0, -1, 0], sup: ['gN4'], n: [Math.sin(-1), 0, Math.cos(-1)], str: 2.2 });
  // big doors: the left one shut (with its Z brace), the right one swung open
  add('door', shade(W(), 0.7), [-0.6, 1.8, 6.12], [1.2, 3.6, 0.1], { name: 'doorL', grp: 'doors', sup: ['dpL'], n: [0, 0, 1] });
  add('trim', shade(FRAME, 1.2), [-0.6, 1.8, 6.19], [0.12, 3.7, 0.04], { rot: [0, 0, 0.32], sup: ['doorL'], n: [0, 0, 1] });
  add('door', W(), [2, 1.8, 6.6], [1.2, 3.6, 0.12], { grp: 'doors', rot: [0, -0.7, 0], sup: ['dpR'], n: [Math.sin(-0.7), 0, Math.cos(-0.7)] });

  // roof: rafters, ridge beam, two sheathing panels a side, shingle sheets, a metal ridge cap
  const RZ = [-5.8, -2.9, 0, 2.9, 5.8];
  add('ridge', FRAME, [0, 8.95, 0], [0.26, 0.3, 12.4], { name: 'ridge', sup: ['tieN', 'tieS'], cov: ['cap', 'roof'] });
  for (const [s, X] of SIDES) {
    const nx = X * S2, ny = S2, dx = X * S2, dy = -S2;   // roof normal, and down the slope
    RZ.forEach((z, k) => add('rafter', FRAME, [X * 2 - nx * 0.12, 7 - ny * 0.12, z], [5.66, 0.22, 0.2], {
      name: `r${s}${k}`, rot: [0, 0, -X * Q], sup: ['plate' + s], req: ['ridge'],
      cov: z > 0 ? [`roof${s}N`] : z < 0 ? [`roof${s}S`] : [`roof${s}N`, `roof${s}S`] }));
    for (const [e, Z] of ENDS) {
      const raf = RZ.map((z, k) => (z * Z >= 0 ? `r${s}${k}` : null)).filter(Boolean);
      add('panel', shade(roof, 0.8), [X * 2 + nx * 0.1, 7 + ny * 0.1, Z * 3.15], [6.2, 0.15, 6.3], {
        name: `roof${s}${e}`, grp: ['roof', 'roof' + s], rot: [0, 0, -X * Q], sup: raf, need: 2, cov: [`sh${s}${e}`], n: [nx, ny, 0] });
      for (let j = 0; j < 4; j++) for (let c = 0; c < 2; c++) {
        const t = -2.325 + j * 1.55;
        add('shingle', shade(roof, (j % 2 ? 1 : 0.9) * (0.95 + rng() * 0.1)), [X * 2 + nx * 0.215 + dx * t, 7 + ny * 0.215 + dy * t, Z * (1.575 + c * 3.15)], [1.62, 0.08, 3.17], {
          grp: [`sh${s}${e}`], rot: [0, 0, -X * Q], sup: [`roof${s}${e}`], n: [nx, ny, 0] });
      }
    }
  }
  add('cap', 0x8a8c88, [0, 9.42, 0], [0.8, 0.1, 12.5], { name: 'cap', sup: ['ridge'], n: [0, 1, 0] });

  // loose contents: hay, a crate, a wheelbarrow, and a board leaning on the outside
  const inside = { sup: ['base'], cov: ['walls', 'roof'] };
  add('hay', 0xc9a64e, [-2.3, 0.91, -3.6], [0.75, 1.3, 0.75], { name: 'hay1', geo: 'cyl', rot: [0, 0, Math.PI / 2], ...inside });
  add('hay', 0xc4a04a, [-2.3, 0.91, -2.0], [0.75, 1.3, 0.75], { name: 'hay2', geo: 'cyl', rot: [0, 0, Math.PI / 2], ...inside });
  add('hay', 0xceac56, [-2.3, 2.35, -2.8], [0.75, 1.3, 0.75], { geo: 'cyl', rot: [0, 0, Math.PI / 2], ...inside, sup: ['hay1', 'hay2'] });
  add('crate', 0x9a7a4e, [2.4, 0.61, -4.2], [0.9, 0.9, 0.9], inside);
  add('barrow', 0x7c6e60, [2.2, 0.72, 2.6], [0.8, 0.3, 1], { name: 'tray', ...inside });
  add('barrow', 0x3a3430, [2.2, 0.42, 3.25], [0.26, 0.1, 0.26], { geo: 'cyl', rot: [0, 0, Math.PI / 2], sup: ['tray'] });
  for (const x of [1.9, 2.5]) add('barrow', 0x6e5a44, [x, 0.66, 1.8], [0.06, 0.06, 0.9], { rot: [-0.25, 0, 0], sup: ['tray'] });
  add('loose', W(), [-5.2, 1.6, 1], [0.2, 3.4, 0.3], { rot: [0, 0, 0.35], sup: ['base'] });
  // wood the storm can salvage as planks (see SALVAGE_PER in destruct.js)
  for (const d of out) if (BOARDS.has(d.kind)) d.salvage = 1;
  return decayBarn(out, rng, decay);
}

// Weather a barn. decay: 0 = old but whole ... 1 = falling apart.
// Only pieces nothing else stands on are taken away (missing shingles, boards, glass, trim, the ridge cap),
// so the support graph stays sound; past 0.65 a whole roof panel can go with its shingles, showing the rafters.
// Remaining wood greys and darkens, and some wall boards hang crooked.
function decayBarn(out, rng, decay) {
  if (decay <= 0) return out;
  const held = new Set();   // names and groups that some other piece stands on
  for (const d of out) for (const r of [...(d.sup || []), ...(d.req || [])]) held.add(r);
  const grps = (d) => [].concat(d.grp || []);
  const loose = (d) => !(d.name && held.has(d.name)) && !grps(d).some((g) => held.has(g));
  const gone = new Set();
  if (decay > 0.65 && rng() < decay) {   // a whole roof panel caved in
    const panel = `roof${rng() < 0.5 ? 'E' : 'W'}${rng() < 0.5 ? 'N' : 'S'}`;
    for (const d of out) if (d.name === panel || grps(d).includes('sh' + panel.slice(4))) gone.add(d);
  }
  const CHANCE = { shingle: 0.7, plank: 0.35, gable: 0.4, glass: 1, trim: 0.3, door: 0.4, loose: 0.5 };
  for (const d of out) {
    if (gone.has(d) || !loose(d)) continue;
    const p = d.name === 'cap' ? 0.6 : CHANCE[d.kind];
    if (p && rng() < p * decay) gone.add(d);
  }
  const grey = new THREE.Color(0x5e5a56);
  return out.filter((d) => !gone.has(d)).map((d) => {
    if (d.kind === 'base') return d;
    const e = { ...d, hex: new THREE.Color(d.hex).lerp(grey, decay * 0.35).getHex() };
    if ((d.kind === 'plank' || d.kind === 'gable') && rng() < decay * 0.3) e.rot = [0, 0, (rng() < 0.5 ? -1 : 1) * (0.06 + rng() * 0.18)];   // a board hanging crooked
    return e;
  });
}

// One fence post with its cap and the barbed wire running to the next post.
export function fencePost(i, wood, wireYs, span) {
  const out = [
    { name: `p${i}`, kind: 'fpost', hex: wood, pos: [0, 0.65, 0], size: [0.16, 1.3, 0.16], ground: true, unit: true, gain: 2.2 },
    { kind: 'fcap', hex: 0x5a4a3a, pos: [0, 1.31, 0], size: [0.18, 0.04, 0.18], sup: [`p${i}`], gain: 0.06 },
  ];
  for (const y of wireYs) out.push({ kind: 'wire', hex: 0x4c4848, pos: [span / 2, y, 0], size: [span, 0.025, 0.025], sup: [`p${i}`, `p${i + 1}`], need: 2, gain: 0.08 });
  return out;
}
