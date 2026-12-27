// ---------- Bob's Good Grub: a low 1950s diner with glass walls over orange panels, a sandstone base, and neon letters on its flat roof ----------
// Metres, y up, the front +z, x along the building. A bay stands forward of the front, with the door in the corner beside it.
import * as THREE from 'three';
import { V, tone, blend, hash, step, box, flat, rect, piece, addShape, neon, glow, lines, soft, slab, circle, cloud } from './motel.js';
import { Builder, tube } from './models.js';

const ORANGE = 0xe07a2a, STEEL = 0xaeb0aa, STONE = 0xc9a470, CREAM = 0xd6cfbf, DARK = 0x2a2c2a, RED = 0xa8392f, CONCRETE = 0x98928a;
const FLOOR = .75, SILL = 1.2, HEAD = 3.1;                       // heights: the floor (and top of the stone), the windows' foot and head
const XS = [-7.5, -5.25, -3, .4, 1.6, 3.55, 5.5, 7.5];           // the front's divisions; the bay is between the third and fourth, the door after it
const ZF = 2.4, ZB = -3.6, ZBAY = 4, OVER = .66;                 // the front, the back, the bay's front, how far the roof hangs over
const NEON = [7.5, 1.15, .5], WHITE = 0xe9e3d6, NAPLES = 0xf4cf66;
const made = {}, Q = Math.PI / 2;                                // the shapes, by name: { size, at }
const make = (name, fill, draw) => { const b = new Builder(); draw(b); made[name] = addShape('diner' + name, fill, piece(b)); };

// rust run down from the seams: narrow drips on a face at z
const drips = (b, list, z) => { for (const [x, y, w, h] of list) flat(b, [[x - w, y], [x + w, y], [x + w * .5, y - h * .7], [x, y - h], [x - w * .6, y - h * .6]], tone(0x7d4a2c, .9 + .3 * hash(x, h)), z); };
// ---- walls, each drawn 2 m wide with its foot at y = 0 and its face at z = 0 ----
// ledge stone: long thin stones in uneven rows, each standing out a little differently
make('Stone', .95, (b) => {
  const lo = -.25; box(b, tone(STONE, .42), [0, (FLOOR + lo) / 2, -.09], [2, FLOOR - lo, .08], '-z');
  const rows = [.17, .12, .16, .11, .15, .13, .16];
  let y = lo;
  rows.forEach((h, j) => {
    let x = -1; const n = 3 + j % 2, cuts = Array.from({ length: n }, (_, i) => .7 + hash(i, j) * .9), sum = cuts.reduce((s, v) => s + v, 0);
    cuts.forEach((c, i) => {
      const w = c / sum * 2, d = .05 + .05 * hash(i * 3, j + 9), k = hash(i + 5, j * 7), t = blend(tone([STONE, 0xd8bb8a, 0xb5875a, 0xc79468][Math.floor(k * 4)], .88 + .24 * hash(i, j + 3)), tone(0x6b5a48), .35 * step(.2, -.2, y));
      box(b, t, [x + w / 2, y + h / 2, -.05 + d / 2], [w - .014, h - .014, d], '-z'); x += w;
    });
    y += h;
  });
});
// orange panels under the glass, in steel strips
make('Dado', .6, (b) => {
  const H = SILL - FLOOR, n = 4, f = 2 / n;
  box(b, tone(STEEL, .8), [0, H / 2, -.05], [2, H, .06]);
  for (let i = 0; i < n; i++) box(b, tone(ORANGE, .88 + .24 * hash(i, 4)), [-1 + (i + .5) * f, H / 2, -.01], [f - .045, H - .07, .03], '-z');
});
// the neon in the window by the door: OPEN in red inside a blue border, hung on two chains
const openSign = (b) => {
  const x = .12, y = 1.12, w = .56, h = .27, r = .07, z = -.022, blue = [.5, 1.7, 7.5];
  flat(b, rect(x - w + .03, y - h + .03, x + w - .03, y + h - .03), 0x141516, -.045);
  glow(b, [[x, y - h], [x + w - r, y - h], [x + w, y - h + r], [x + w, y + h - r], [x + w - r, y + h], [x - w + r, y + h], [x - w, y + h - r], [x - w, y - h + r], [x - w + r, y - h], [x, y - h]], .02, blue, z);
  for (const s of lines('OPEN', x - .42, y - .15, .84, .3)) neon(b, s, .021, NEON, z);
  for (const s of [-1, 1]) flat(b, rect(x + s * .38 - .008, y + h, x + s * .38 + .008, HEAD - SILL - .07), tone(STEEL, .8), -.03);
};
// plate glass from the sill to the roof: steel frame, the backs of the booths, a lamp, a curtain pulled to one side
const plate = (w, side, booths, sky, open) => (b) => {
  const H = HEAD - SILL, F = .07, h = w / 2;
  box(b, DARK, [0, H / 2, -.09], [w, H, .02]);
  flat(b, rect(-h + F, 1.05, h - F, H - F), tone(0x3a4644), -.077);
  for (let i = 0; i < booths; i++) { const x = -h + (i + .5) * w / booths, d = Math.min(.36, w / booths / 2 - .1); flat(b, [[x - d, F], [x + d, F], [x + d, .5], [x + d - .08, .56], [x - d + .08, .56], [x - d, .5]], tone(0xb9b092, .9 + .2 * hash(i, w)), -.07); }
  if (open) openSign(b); else { flat(b, [[-.13, 1.36], [.13, 1.36], [.06, 1.5], [-.06, 1.5]], [1.7, 1.25, .6], -.07); flat(b, rect(-.008, 1.5, .008, H - F), tone(STEEL, .5), -.07); }
  for (let k = 0; k < 5; k++) { const x = side * (h - F - .05 - k * .075); flat(b, [[x - .04, F], [x + .04, F], [x + .04 - side * .03, H - F], [x - .04 - side * .03, H - F]], tone(0xcfc6b0, k % 2 ? .62 : .84), -.062 + (k % 2) * .004); }
  if (sky) for (const [x, d] of [[-.5, .07], [-.32, .02]]) flat(b, [[x - d, .1], [x + d, .1], [x + d + .5, H - .1], [x - d + .5, H - .1]], [.2, .24, .24], -.05);   // a streak of sky
  const bar = (x, y, a, c, k = 1) => box(b, tone(STEEL, k), [x, y, -.02], [a, c, .1]);
  for (const s of [-1, 1]) bar(s * (h - F / 2), H / 2, F, H, 1.02); bar(0, F / 2, w - 2 * F, F, .92); bar(0, H - F / 2, w - 2 * F, F, .86);
};
make('Glass0', .5, plate(2, -1, 2, 1)); make('Glass1', .5, plate(2, 1, 2)); make('GlassOpen', .5, plate(2, -1, 2, 0, 1)); make('GlassBay', .5, plate(3.4, 1, 3, 1));
// the ends and the back: upright orange ribs between steel ones, on a painted block footing
make('Ribbed', .8, (b) => {
  const H = HEAD - FLOOR, n = 7, f = 2 / n;
  box(b, tone(ORANGE, .7), [0, H / 2, -.06], [2, H, .06]);
  for (let i = 0; i < n; i++) { const x = -1 + (i + .5) * f; box(b, tone(ORANGE, .9 + .2 * hash(i, 8)), [x + .03, H / 2, -.015], [f - .1, H, .03], '-z'); box(b, tone(STEEL, .9 + .16 * hash(i, 2)), [x - f / 2 + .03, H / 2, -.005], [.045, H, .05], '-z'); }
});
make('Block', .95, (b) => {
  const lo = -.25; box(b, tone(CREAM, .7), [0, (FLOOR + lo) / 2, -.06], [2, FLOOR - lo, .08]);
  for (let j = 0; j < 5; j++) for (let i = -1; i < 5; i++) { const a = Math.max(-1, -1 + i * .4 + (j % 2) * .2), c = Math.min(1, -1 + (i + 1) * .4 + (j % 2) * .2); if (c - a > .05) flat(b, rect(a + .008, lo + j * .2 + .008, c - .008, lo + (j + 1) * .2 - .008), blend(tone(CREAM, .88 + .16 * hash(i, j)), tone(0x6f5d4a), .45 * step(.15, -.2, lo + j * .2)), -.012); }
});
make('Door', .6, (b) => {
  const w = 1.2, H = HEAD - FLOOR, D = 2.05;
  box(b, tone(STEEL, .85), [0, H / 2, -.05], [w, H, .08]);
  flat(b, rect(-.48, D + .06, .48, H - .06), tone(0x3a4644), -.006);
  box(b, tone(STEEL, 1.05), [0, D / 2 + .01, .005], [1.0, D, .04], '-z'); flat(b, rect(-.39, .3, .39, D - .1), DARK, .029);
  flat(b, [[-.2, .5], [-.1, .5], [.2, 1.8], [.1, 1.8]], [.46, .54, .54], .034);
  box(b, tone(STEEL, .9), [0, 1.02, .034], [.78, .06, .02], '-z');   // the rail across the glass, and an upright pull handle on two stubs
  for (const y of [.8, 1.26]) box(b, tone(STEEL, 1.1), [.36, y, .065], [.035, .035, .08], '-z'); box(b, tone(STEEL, 1.75), [.36, 1.03, .12], [.05, .62, .045]);
});
// the roof's edge: a orange band between two steel strips, small round lamps along it
make('Edge', .8, (b) => {
  box(b, ORANGE, [0, .25, 0], [2, .5, .08]);
  box(b, STEEL, [0, .475, .05], [2, .05, .04], '-z'); box(b, tone(STEEL, .8), [0, .025, .05], [2, .05, .04], '-z'); box(b, tone(0xa04e1a), [0, .13, .046], [2, .03, .02], '-z');
  for (let i = 0; i < 4; i++) { const x = -.75 + i * .5, P = Array.from({ length: 6 }, (_, k) => [x + .035 * Math.cos(k * Math.PI / 3), .28 + .035 * Math.sin(k * Math.PI / 3)]); flat(b, P, [1.5, 1.4, 1.1], .046); }
  drips(b, [[-.6, .44, .022, .2], [.1, .44, .03, .27], [.83, .44, .018, .16]], .043);
});

// on the roof: the kitchen's vent and the air conditioner; at the back: the kitchen door
make('Vent', .6, (b) => {
  const P = [[.36, 0], [.36, .08], [.24, .1], [.24, .62], [.46, .7], [.46, .84], [.12, 1.0], [0, 1.02]], n = 12, at = (k, i) => { const a = i / n * Math.PI * 2; return V(P[k][0] * Math.cos(a), P[k][1], P[k][0] * Math.sin(a)); };
  for (let k = 1; k < P.length; k++) for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, dy = P[k][1] - P[k - 1][1], dr = P[k - 1][0] - P[k][0], c = blend(tone(STEEL, .85 + .3 * hash(i, k)), tone(0x7d4a2c), k === 3 ? .35 * hash(i, 5) : 0), out = V(Math.cos(a) * dy, dr, Math.sin(a) * dy); if (P[k][0]) b.quad(at(k - 1, i), at(k - 1, i + 1), at(k, i + 1), at(k, i), c, out); else b.tri(at(k - 1, i), at(k - 1, i + 1), at(k, i), c, out); }
  for (let i = 0; i < n; i++) b.tri(V(0, 0, 0), at(0, i), at(0, i + 1), tone(STEEL, .5), V(0, -1, 0));
});
make('Cooler', .8, (b) => {
  box(b, 0x9d9c92, [0, .42, 0], [1.5, .74, 1.05]); for (const s of [-1, 1]) box(b, 0x4b4944, [s * .55, .025, 0], [.14, .05, 1.0]);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) flat(b, rect(-.62, .14 + i * .095, .62, .19 + i * .095), 0x4a4a46, s * .529, s);
  const n = 12, ring = (r, i) => { const a = i / n * Math.PI * 2; return V(r * Math.cos(a), .796, r * Math.sin(a)); };
  for (let i = 0; i < n; i++) { b.tri(V(0, .796, 0), ring(.4, i), ring(.4, i + 1), tone(i % 3 ? 0x3a3b38 : 0x5d5e59), V(0, 1, 0)); }
  drips(b, [[-.5, .78, .05, .5], [.4, .78, .04, .34]], .533);
});
make('BackDoor', .8, (b) => {
  const D = 2.05; box(b, tone(STEEL, .8), [0, D / 2 + .04, 0], [1.1, D + .08, .06]); box(b, tone(CREAM, .85), [0, D / 2, .035], [.92, D, .03], '-z');
  flat(b, rect(-.3, 1.3, .3, 1.8), DARK, .054); box(b, tone(STEEL, 1.4), [.36, 1.0, .075], [.06, .14, .05]); drips(b, [[-.36, .5, .04, .4], [.2, .34, .05, .3]], .055); flat(b, rect(-.44, .02, .44, .2), tone(STEEL, .7), .058);
});

// the sign's board and its border: plain boxes, brighter than the building so that they read as white and yellow in the shade
make('Board', .9, (b) => box(b, tone(WHITE, 1.75), [0, 0, 0], [1, 1, 1])); make('Border', .9, (b) => box(b, tone(NAPLES, 1.6), [0, 0, 0], [1, 1, 1]));

// ---- the letters: outlines in a box 6 wide and 8 high, any holes after them ----
const GLYPHS = {
  B: ['0,0 0,1.1 .5,1.1 .5,6.9 0,6.9 0,8 5,8 5.9,7.1 5.9,5 5.1,4.1 6.2,3.1 6.2,1 5.2,0', '2.1,4.8 4.3,4.8 4.3,6.7 2.1,6.7', '2.1,1.3 4.5,1.3 4.5,3.4 2.1,3.4'],
  D: ['0,0 0,1.1 .5,1.1 .5,6.9 0,6.9 0,8 4.8,8 6,6.8 6,1.2 4.8,0', '2.1,1.4 4.4,1.4 4.4,6.6 2.1,6.6'],
  G: ['6,5.4 4.7,5.4 4.4,6.6 1.7,6.6 1.7,1.4 4.4,1.4 4.4,2.9 3.3,2.9 3.3,4.1 6.3,4.1 6.3,2.9 6,2.9 6,.9 5.1,0 .9,0 0,.9 0,7.1 .9,8 4.2,8 4.7,7.5 4.9,8 6,8'],
  R: ['0,0 0,1.1 .5,1.1 .5,6.9 0,6.9 0,8 5,8 6,7 6,4.6 5,3.7 5.6,1.1 6.3,1.1 6.3,0 4.3,0 3.4,3.4 2.1,3.4 2.1,1.1 2.7,1.1 2.7,0', '2.1,4.7 4.4,4.7 4.4,6.7 2.1,6.7'],
  S: ['0,.88 0,2.5 1.5,2.5 1.5,1.42 4.4,1.42 4.4,3.22 .97,3.22 0,4.19 0,7.05 .95,8 5.05,8 6,7.05 6,5.5 4.5,5.5 4.5,6.57 1.6,6.57 1.6,4.72 5.04,4.72 6,3.76 6,.95 5.05,0 .88,0'],
  O: ['0,1 0,7 1,8 5,8 6,7 6,1 5,0 1,0', '1.7,1.4 4.3,1.4 4.3,6.6 1.7,6.6'],
  U: ['0,8 2.4,8 2.4,6.9 1.9,6.9 1.9,1.5 4.1,1.5 4.1,6.9 3.6,6.9 3.6,8 6,8 6,6.9 5.6,6.9 5.6,.9 4.7,0 1.3,0 .4,.9 .4,6.9 0,6.9'],
  "'": ['0,8 1.7,8 1.7,6.6 .9,5 0,5 .4,6.4 0,6.4'],
};
const outline = (ch) => GLYPHS[ch].map((l) => l.split(' ').map((p) => { const [x, y] = p.split(','); return new THREE.Vector2(+x / 8, +y / 8); }));
const letter = (ch, hex) => (b) => {
  const [P, ...holes] = outline(ch), all = [P, ...holes].flat(), Z = .11, face = tone(hex, 1.5), side = tone(hex, .62);
  for (const f of THREE.ShapeUtils.triangulateShape(P.slice(), holes.map((h) => h.slice()))) for (const s of [1, -1]) b.tri(...f.map((i) => V(all[i].x, all[i].y, s * Z)), s > 0 ? face : tone(hex, .5), V(0, 0, s));
  [P, ...holes].forEach((loop, k) => { const t = Math.sign(THREE.ShapeUtils.area(loop)) * (k ? -1 : 1); loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; b.quad(V(p.x, p.y, -Z), V(q.x, q.y, -Z), V(q.x, q.y, Z), V(p.x, p.y, Z), side, V((q.y - p.y) * t, (p.x - q.x) * t, 0)); }); });
  for (const loop of [P, ...holes]) neon(b, [...loop, loop[0]].map((p) => [p.x, p.y]), .021, NEON, Z + .016);   // a tube round every edge
};
for (const ch of "BO'SGDRU") make('L' + ch, .5, letter(ch, RED));
// Each letter is a thing of its own once it's off the sign (TYPES in main.js: letterB, letterO and so on), flung like anything small. LETTERS: type -> character
const SCALE = 1.1, typeOf = (ch) => 'letter' + (ch === "'" ? 'Apostrophe' : ch);   // (SCALE: how high they stand, in metres)
export const LETTERS = Object.fromEntries([..."BO'SGDRU"].map((ch) => [typeOf(ch), ch]));
export function letterGeometry(ch) { const { g, size: [w, h, d] } = made['L' + ch]; return g.clone().scale(w * SCALE, h * SCALE, d).translate(0, h * SCALE / 2, 0); }

// ---------- Putting it together ----------
export function diner(rng, decay = .4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  // one of the shapes above, its own zero at (x, y, z), turned ry, k times as wide
  const put = (shape, kind, [x, y, z], ry = 0, k = 1, o = {}, hex = 0xffffff) => {
    const { size, at: [a, h, c] } = made[shape], cs = Math.cos(ry), sn = Math.sin(ry), u = a * k;
    add(kind, hex, [x + u * cs + c * sn, y + h, z - u * sn + c * cs], [size[0] * k, size[1], size[2]], { geo: 'diner' + shape, ...(ry ? { rot: [0, ry, 0] } : {}), n: [Math.round(sn), 0, Math.round(cs)], ...o });
  };
  const wear = (hex, k = .05) => new THREE.Color(hex).lerp(new THREE.Color(0x8c847a), decay * .25).multiplyScalar(1 - k + 2 * k * rng()).getHex();
  // the floor, and the landing and steps at the door
  add('base', 0x8d8577, [0, .245, (ZF + ZB) / 2], [14.76, 1.01, ZF - ZB - .24], { name: 'slab', ground: true });
  add('base', 0x8d8577, [-1.3, .24, (ZF + ZBAY) / 2 - .12], [3.16, 1, ZBAY - ZF], { name: 'slabBay', ground: true });
  add('base', CONCRETE, [1.21, .225, (ZF + ZBAY) / 2 + .05], [1.54, .95, ZBAY - ZF], { name: 'landing', ground: true });
  for (let i = 0; i < 3; i++) add('base', CONCRETE, [1.21, (.525 - i * .19 - .25) / 2, 4.05 + (i + .5) * .32], [1.5 - i * .006, .525 - i * .19 + .25, .32], { ground: true });
  // iron railings: along the open side of the landing, and down both sides of the steps
  const IRON = 0x34332f, top = .7, foot = .145, z0 = 4, z1 = 4.85, down = Math.atan2(top - foot, z1 - z0), run = Math.hypot(top - foot, z1 - z0);
  const rod = (n, x, y, z, h, w, sup) => add('rail', IRON, [x, y + h / 2, z], [w, h, w], { name: n, sup: [sup] });
  for (const [s, x] of [['L', .53], ['R', 1.89]]) {
    rod('hi' + s, x, top, z0, .93, .05, 'landing'); rod('lo' + s, x, foot, z1, .93, .05, 'landing');
    for (const [h, w] of [[.9, .055], [.45, .035]]) add('rail', IRON, [x, (top + foot) / 2 + h, (z0 + z1) / 2], [w, w, run], { rot: [down, 0, 0], sup: ['hi' + s, 'lo' + s] });
    rod('', x, .335 + .01, 4.53, .9, .025, 'landing');
  }
  rod('wall', 1.89, top, 2.52, .93, .05, 'landing');
  for (const [h, w] of [[.9, .055], [.45, .035]]) add('rail', IRON, [1.89, top + h, (2.52 + z0) / 2], [w, w, z0 - 2.52], { sup: ['wall', 'hiR'] });
  for (let i = 1; i < 5; i++) rod('', 1.89, top, 2.52 + i * (z0 - 2.52) / 5, .88, .025, 'landing');
  // the frame, just inside the walls
  const H = HEAD - FLOOR, my = (FLOOR + HEAD) / 2, inside = (x, i) => x + (i ? i === XS.length - 1 ? -.2 : 0 : .2);
  XS.forEach((x, i) => { for (const [f, z] of [['f', ZF - .22], ['b', ZB + .22]]) add('post', 0x6f6a62, [inside(x, i), my, z], [.12, H, .12], { name: f + i, sup: ['slab'] }); });
  add('post', 0x6f6a62, [-2.78, my, ZBAY - .22], [.12, H, .12], { name: 'q0', sup: ['slabBay'] }); add('post', 0x6f6a62, [.18, my, ZBAY - .22], [.12, H, .12], { name: 'q1', sup: ['slabBay'] });
  // a length of glazed wall: stone, orange, glass
  let g = 0;
  const glazed = (x, z, ry, w, sup, pane) => {
    put('Stone', 'base', [x, 0, z], ry, w / 2, { ground: true, name: '' });
    put('Dado', 'siding', [x, FLOOR, z], ry, w / 2, { sup }); put(pane || 'Glass' + (g++ % 2), 'glass', [x, SILL, z], ry, pane === 'GlassBay' ? w / 3.4 : w / 2, { sup });
  };
  XS.slice(1).forEach((x1, i) => {
    const x0 = XS[i], x = (x0 + x1) / 2, w = x1 - x0, sup = ['f' + i, 'f' + (i + 1)], rear = ['b' + i, 'b' + (i + 1)];
    if (i === 3) put('Door', 'door', [x, FLOOR, ZF], 0, 1, { sup }); else if (i !== 2) glazed(x, ZF, 0, w, sup, i === 4 ? 'GlassOpen' : '');
    put('Block', 'base', [x, 0, ZB], Math.PI, w / 2, { ground: true }); put('Ribbed', 'siding', [x, FLOOR, ZB], Math.PI, w / 2, { sup: rear }, wear(0xffffff));
    add('panel', wear(0x8a877f), [x + (i ? i === 6 ? OVER / 2 : 0 : -OVER / 2), 3.3, (ZF + ZB) / 2], [w + (i && i < 6 ? 0 : OVER), .32, ZF - ZB + 2 * OVER], { name: 'top' + i, sup: [...sup, ...rear], need: 2, n: [0, 1, 0] });
  });
  glazed(-1.3, ZBAY, 0, 3.4, ['q0', 'q1'], 'GlassBay'); glazed(-3, (ZF + ZBAY) / 2, -Q, ZBAY - ZF, ['q0', 'f2']);
  put('Stone', 'base', [.4, 0, (ZF + ZBAY) / 2], Q, .8, { ground: true }); put('Ribbed', 'siding', [.4, FLOOR, (ZF + ZBAY) / 2], Q, .8, { sup: ['q1', 'f3'] });
  for (const [s, i] of [[-1, 0], [1, 7]]) for (let k = 0; k < 3; k++) { const z = ZB + 1 + k * 2; put('Block', 'base', [s * 7.5, 0, z], s * Q, 1, { ground: true }); put('Ribbed', 'siding', [s * 7.5, FLOOR, z], s * Q, 1, { sup: ['f' + i, 'b' + i] }, wear(0xffffff)); }
  // steel at the corners
  for (const [x, z, p] of [[-7.5, ZF, 'f0'], [7.5, ZF, 'f7'], [-7.5, ZB, 'b0'], [7.5, ZB, 'b7'], [-3, ZBAY, 'q0'], [.4, ZBAY, 'q1']]) add('trim', wear(STEEL), [x, my + .002, z], [.17, H - .012, .17], { sup: [p] });
  // the bay's roof, a little higher, reaching over the door; then the band round both
  const B0 = -3.6, B1 = 2.2, BZ0 = ZF + OVER, BZ1 = ZBAY + OVER, E = 3.09;
  add('panel', wear(0x8a877f), [(B0 + B1) / 2, 3.39, (BZ0 + BZ1) / 2], [B1 - B0, .5, BZ1 - BZ0], { name: 'topBay', sup: ['q0', 'q1', 'f2', 'f3'], need: 2, n: [0, 1, 0] });
  const edge = (x0, z0, x1, z1, ry, sup, y = E) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)); for (let k = 0; k < n; k++) { const t = (k + .5) / n; put('Edge', 'trim', [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t], ry, L / n / 2, { sup: typeof sup === 'function' ? sup(x0 + (x1 - x0) * t) : sup }, wear(0xffffff)); } };
  const over = (x) => ['top' + Math.max(0, Math.min(6, XS.findIndex((v) => v > x) < 0 ? 6 : XS.findIndex((v) => v > x) - 1))], X = 7.5 + OVER, o = .045;
  edge(-X, BZ0 + o, B0 - .09, BZ0 + o, 0, over); edge(B1 + .09, BZ0 + o, X, BZ0 + o, 0, over); edge(X, ZB - OVER - o, -X, ZB - OVER - o, Math.PI, over);
  for (const s of [-1, 1]) edge(s * (X + o), ZB - OVER - .085, s * (X + o), BZ0 + .085, s * Q, ['top' + (s < 0 ? 0 : 6)]);
  edge(B0, BZ1 + o, B1, BZ1 + o, 0, ['topBay'], E + .1); edge(B0 - o, BZ0, B0 - o, BZ1 + .085, -Q, ['topBay'], E + .1); edge(B1 + o, BZ0, B1 + o, BZ1 + .085, Q, ['topBay'], E + .1);
  // the sign: an orange beam on legs, a white board with a yellow border standing on it, and BOB'S GOOD GRUB on the board
  put('Vent', 'vent', [5.6, 3.46, -1.4], 0, 1, { sup: ['top6'], n: [0, 1, 0] }); put('Cooler', 'vent', [2.7, 3.46, -1.7], .06, 1, { sup: ['top4'], n: [0, 1, 0] });
  put('BackDoor', 'door', [-4.1, FLOOR, ZB - .045], Math.PI, 1, { sup: ['b1', 'b2'] });
  for (let i = 0; i < 3; i++) add('base', CONCRETE, [-4.1, (.7 - i * .23 - .25) / 2, ZB - .05 - (i ? .8 + (i - .5) * .3 : .4)], [1.3 - i * .006, .7 - i * .23 + .25, i ? .3 : .8], { ground: true });
  const SZ = 1.9, BY = 3.98, size = SCALE, W0 = 14, SEG = W0 / 6, y0 = BY + .105, BH = 1.72, wide = (ch) => made['L' + ch].size[0];
  for (let k = 0; k < 7; k++) {
    const x = -W0 / 2 + k * SEG + (k ? k === 6 ? -.1 : 0 : .1);
    add('rib', 0x55585a, [x, 3.67, SZ], [.07, .44, .07], { name: 'leg' + k, sup: over(x) });
    add('rib', 0x55585a, [x, y0 + BH / 2 - .1, SZ - .1], [.07, BH - .1, .07], { name: 'stay' + k, sup: ['leg' + k] });
    add('rib', 0x55585a, [x, 4.15, SZ - .62], [.05, .05, 1.75], { rot: [-.93, 0, 0], sup: over(x) });
  }
  for (let k = 0; k < 6; k++) {
    const x = -W0 / 2 + (k + .5) * SEG, sup = { sup: ['leg' + k, 'leg' + (k + 1), 'stay' + k, 'stay' + (k + 1)], n: [0, 0, 1] };
    add('trim', wear(ORANGE), [x, BY, SZ], [SEG, .2, .3], { name: 'beam' + k, ...sup });
    add('sheet', 0xffffff, [x, y0 + BH / 2, SZ], [SEG, BH, .1], { geo: 'dinerBoard', name: 'board' + k, ...sup });
    for (const s of [0, 1]) add('trim', 0xffffff, [x, y0 + (s ? BH - .055 : .055), SZ + .01], [SEG, .12, .13], { geo: 'dinerBorder', sup: ['board' + k], n: [0, 0, 1] });
  }
  for (const s of [-1, 1]) add('trim', 0xffffff, [s * (W0 / 2 - .055), y0 + BH / 2, SZ + .01], [.12, BH - .24, .124], { geo: 'dinerBorder', sup: ['board' + (s < 0 ? 0 : 5)], n: [0, 0, 1] });
  const word = (text, names, cx, y, s, gap, holds) => {
    const W = [...text].map((ch, i) => (ch === ' ' ? .55 : wide(names[i]) * s)), L = W.reduce((a, v) => a + v + gap, -gap); let x = cx - L / 2;
    [...text].forEach((ch, i) => { if (ch !== ' ') { const m = made['L' + names[i]]; add('sheet', wear(0xffffff), [x + W[i] / 2, y + s * m.at[1], SZ + .16], [W[i], s * m.size[1], m.size[2]], { geo: 'dinerL' + names[i], loose: typeOf(ch), str: 1.3 + 1.5 * hash(i, 3), sup: holds(x + W[i] / 2), n: [0, 0, 1] }); } x += W[i] + gap; });
  };
  word("BOB'S GOOD GRUB", [..."BOB'S GOOD GRUB"], 0, y0 + (BH - size) / 2, size, .11, (x) => ['board' + Math.max(0, Math.min(5, Math.floor((x + W0 / 2) / SEG)))]);
  return out;
}

// ---------- Its parking lot ----------
// A concrete walk along the front, a stall for each parking stone, a hatched way up to the steps, and room to turn. Placed with the diner by
// A narrower strip of the same concrete runs down both sides and along the back, out to a pad for two dumpsters (WALK: how high it lies, its outer edges; pad: x0, x1, z).
// setOutSite() in main.js, which also lays a driveway from one of the GATES to the nearest road (drivewayRoute()).
const LOT = { x0: -9, x1: 11.4, z0: 6, z1: 17.2, deep: 5 }, STALL = 2.7, LEFT = [-7.9, -5.2, -2.5], RIGHT = [2.2, 4.9, 7.6], TOP = .045,
  WALK = { y: .075, l: -8.95, r: 8.95, front: 10.3, back: -4.75, pad: [1.3, 7.7, -6.7] };   // (TOP: how high the blacktop lies)
export const LAYOUT = {
  things: [...[...LEFT, ...RIGHT].map((x, i) => ['parkstone', x + STALL / 2, LOT.z0 + .6, (hash(i, 6) - .5) * .09, TOP]), ['picnictable', (1.95 + WALK.front) / 2, 4.27, .03, WALK.y, 0],
    ['dumpster', 3.05, -5.25, Math.PI + .05, WALK.y, 0], ['dumpster', 5.85, -5.35, Math.PI - .07, WALK.y, 1],
    ['picnictable', (WALK.l + XS[2] - .1) / 2, 4.27, -.04, WALK.y, 1]],   // [type, x, z, turned, height, variant]
  covers: (x, z, pad = 0) => x > LOT.x0 - pad && x < LOT.x1 + pad && (z > WALK.back - .2 - pad || x > WALK.pad[0] - .3 - pad && x < WALK.pad[1] + .3 + pad && z > WALK.pad[2] - .3 - pad) && z < LOT.z1 + pad,
  lot: LOT,
  gates: [{ at: [1.2, LOT.z1], out: [0, 1] }, { at: [LOT.x0, 14], out: [-1, 0] }, { at: [LOT.x1, 14], out: [1, 0] }],                                            // front, left, right
};
// ---------- A picnic table ----------
// The A-frame kind: five planks for a top, two for each seat, on a cross-beam bolted to a pair of splayed legs at each end, with a brace up to the
// middle of the top. Its boards run along x, gone grey, with a little of the old red paint left on them.
export function picnicTableGeometry(look = 0) {   // (two of them, worn differently)
  const b = new Builder(), L = 1.86, wood = [0x9a8468, 0x8d7a62, 0xa48e70, 0x857159], paint = tone(0x9c4a38);
  // a timber from (x, y, z) to (u, v, w): so wide across `side`, so thick across the other way
  const timber = (A, B, side, w, h, t) => {
    const d = B.clone().sub(A).normalize(), s = side.clone(), n = V(0, 0, 0).crossVectors(d, s), P = (E, i, j) => E.clone().addScaledVector(s, i * w / 2).addScaledVector(n, j * h / 2);
    for (const [i, j, k, l, o] of [[1, -1, 1, 1, s], [-1, -1, -1, 1, s.clone().negate()], [-1, 1, 1, 1, n], [-1, -1, 1, -1, n.clone().negate()]]) b.quad(P(A, i, j), P(B, i, j), P(B, k, l), P(A, k, l), t, o);
    b.quad(P(A, -1, -1), P(A, 1, -1), P(A, 1, 1), P(A, -1, 1), t.map((c) => c * .8), d.clone().negate()); b.quad(P(B, -1, -1), P(B, 1, -1), P(B, 1, 1), P(B, -1, 1), t.map((c) => c * .8), d);
  };
  // a plank, its colour shaded along it in patches; ends a little uneven
  const plank = (y, z, w, at) => { const k = at + look * 13;
    const x0 = -L / 2 + .03 * hash(k, 1), x1 = L / 2 - .03 * hash(k, 2), n = 6, h = .038, base = tone(wood[k % 4], .94 + .12 * hash(k, 3));
    const col = (x, u) => blend(base, paint, .75 * step(.56, .72, cloud(x * 2.3 + k, u * 9 + k * 3, k)));
    for (let i = 0; i < n; i++) {
      const a = x0 + (x1 - x0) * i / n, c = x0 + (x1 - x0) * (i + 1) / n, p = (x, u, v) => V(x, y + v * h / 2, z + u * w / 2);
      const face = (q, o, m = 1) => soft(b, q, q.map((v) => col(v.x, v.z).map((t) => t * m)), o);
      face([p(a, -1, 1), p(c, -1, 1), p(c, 1, 1), p(a, 1, 1)], V(0, 1, 0)); face([p(a, -1, -1), p(c, -1, -1), p(c, 1, -1), p(a, 1, -1)], V(0, -1, 0), .7);
      for (const s of [-1, 1]) face([p(a, s, -1), p(c, s, -1), p(c, s, 1), p(a, s, 1)], V(0, 0, s), .85);
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) b.quad(V(x, y - h / 2, z - w / 2), V(x, y + h / 2, z - w / 2), V(x, y + h / 2, z + w / 2), V(x, y - h / 2, z + w / 2), base.map((t) => t * .75), V(s, 0, 0));
  };
  for (let i = 0; i < 5; i++) plank(.755, (i - 2) * .148, .138, i);
  for (const s of [-1, 1]) for (const i of [0, 1]) plank(.449, s * (.61 + i * .138), .128, 6 + i + (s > 0 ? 2 : 0));
  const X = V(1, 0, 0), dark = (k) => tone(0x7f6d57, .9 + .2 * hash(k, 9));
  for (const s of [-1, 1]) {
    const x = s * .62, beam = x + s * .044;
    for (const q of [-1, 1]) timber(V(x, -.004, q * .6), V(x, .69, q * .21), X, .04, .09, dark(s + q * 2 + 5));   // legs
    timber(V(beam, .385, -.76), V(beam, .385, .76), X, .04, .088, dark(s + 3)); timber(V(beam, .69, -.34), V(beam, .69, .34), X, .04, .088, dark(s + 8));   // under the seats, under the top
    timber(V(s * .64, .4, 0), V(s * .1, .715, 0), V(0, 0, 1), .07, .04, dark(s + 12));   // the brace
    for (const q of [-1, 1]) box(b, 0x4a3a30, [beam + s * .025, .385, q * .383], [.012, .028, .028], s > 0 ? '-x' : '+x');   // bolts
  }
  return b.geometry();
}
// ---------- A dumpster ----------
// A steel tub with a sloping top and a front that leans out, ribs, a rim, sleeves on its sides for the truck's forks, two plastic lids and four small
// wheels. 0: red, a lid held up by the bags inside; 1: green, a lid thrown right over, hanging down its back. Its front is +z.
export function dumpsterGeometry(k) {
  const b = new Builder(), W = .93, Y0 = .15, ZR = -.62, F0 = .5, F1 = .68, YF = 1.08, YR = 1.32, body = tone([0xa5342a, 0x3f7a48][k]), pale = tone([0xc27a68, 0x86a583][k]), rust = tone(0x7a452a), lid = tone(0x34363a);
  const paint = (x, y, z) => blend(blend(body, pale, .65 * step(.5, .8, cloud(x * 2 + k * 3, y * 2.4, z * 2))), rust, Math.max(.9 * step(.36, .16, y + .07 * Math.sin(x * 17 + z * 13 + k)), step(.7, .82, cloud(x * 5 + 7, y * 4 + k, z * 5))));
  // a wall between four corners (foot, foot, top, top), its paint shaded across it
  const wall = (p, n, out, tint = paint) => {
    const at = (s, t) => p[0].clone().lerp(p[1], s).lerp(p[3].clone().lerp(p[2], s), t);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([s, t]) => at(s / n, t / 4)); soft(b, q, q.map((v) => tint(v.x, v.y, v.z)), out); }
  };
  // a board lying along a slope: from (y, z) to (v, w), between two x's, so thick
  const board = (x0, x1, [y, z], [v, w], th, t) => {
    const l = Math.hypot(v - y, w - z), ny = (w - z) / l * th, nz = -(v - y) / l * th, P = (x, e, h) => V(x, (e ? v : y) + h * ny, (e ? w : z) + h * nz), up = V(0, ny, nz), on = V(0, v - y, w - z);
    b.quad(P(x0, 0, 1), P(x1, 0, 1), P(x1, 1, 1), P(x0, 1, 1), t, up); b.quad(P(x0, 0, 0), P(x1, 0, 0), P(x1, 1, 0), P(x0, 1, 0), t.map((c) => c * .6), up.clone().negate());
    b.quad(P(x0, 1, 0), P(x1, 1, 0), P(x1, 1, 1), P(x0, 1, 1), t, on); b.quad(P(x0, 0, 0), P(x1, 0, 0), P(x1, 0, 1), P(x0, 0, 1), t, on.clone().negate());
    for (const [x, s] of [[x0, -1], [x1, 1]]) b.quad(P(x, 0, 0), P(x, 1, 0), P(x, 1, 1), P(x, 0, 1), t, V(s, 0, 0));
  };
  wall([V(-W, Y0, F0), V(W, Y0, F0), V(W, YF, F1), V(-W, YF, F1)], 5, V(0, 0, 1)); wall([V(W, Y0, ZR), V(-W, Y0, ZR), V(-W, YR, ZR), V(W, YR, ZR)], 5, V(0, 0, -1));
  for (const s of [-1, 1]) wall([V(s * W, Y0, ZR), V(s * W, Y0, F0), V(s * W, YF, F1), V(s * W, YR, ZR)], 3, V(s, 0, 0));
  b.quad(V(-W, Y0, ZR), V(W, Y0, ZR), V(W, Y0, F0), V(-W, Y0, F0), rust, V(0, -1, 0));
  // inside: dark walls down to the rubbish
  const I = .045, deep = tone(0x2b2824), YT = .84, ft = F0 + (F1 - F0) * (YT - Y0) / (YF - Y0) - I, iw = W - I;
  b.quad(V(-iw, YT, ft), V(iw, YT, ft), V(iw, YF, F1 - I), V(-iw, YF, F1 - I), deep, V(0, 0, -1)); b.quad(V(-iw, YT, ZR + I), V(iw, YT, ZR + I), V(iw, YR, ZR + I), V(-iw, YR, ZR + I), deep, V(0, 0, 1));
  for (const s of [-1, 1]) b.quad(V(s * iw, YT, ZR + I), V(s * iw, YT, ft), V(s * iw, YF, F1 - I), V(s * iw, YR, ZR + I), deep, V(-s, 0, 0));
  b.quad(V(-iw, YT, ZR + I), V(iw, YT, ZR + I), V(iw, YT, ft), V(-iw, YT, ft), tone(0x4a4238), V(0, 1, 0));
  // the rim, ribs and fork sleeves
  const rim = body.map((c) => c * .72);
  box(b, rim, [0, YF - .03, F1 + .012], [W * 2 + .1, .075, .08]); box(b, rim, [0, YR - .03, ZR - .012], [W * 2 + .1, .075, .08]);
  for (const s of [-1, 1]) board(...(s < 0 ? [-W - .05, -W + .045] : [W - .045, W + .05]), [YR - .068, ZR + .028], [YF - .068, F1 - .028], .075, rim);
  for (const s of [-1, 1]) { box(b, rim, [s * (W + .055), .74, -.03], [.11, .17, 1.02], s < 0 ? '+x' : '-x'); for (const z of [-1, 1]) flat(b, rect(s * (W + .055) - .035, .685, s * (W + .055) + .035, .795), 0x191715, -.03 + z * .514, z); for (const z of [-.42, .3]) box(b, rim, [s * (W + .02), .41, z], [.04, .46, .06], s < 0 ? '+x' : '-x'); }
  for (const x of [-.62, 0, .62]) { const f = (y) => F0 + (F1 - F0) * (y - Y0) / (YF - Y0); board(x - .03, x + .03, [1, f(1) - .002], [.2, f(.2) - .002], .04, rim); }
  // lids on a rod along the back
  tube(b, [V(-W, YR + .03, ZR - .02), V(W, YR + .03, ZR - .02)], { sides: 6, radius: () => .022, tone: () => tone(0x6b6861), capTone: tone(0x6b6861) });
  const slope = Math.atan2(YR - YF, F1 - ZR), long = Math.hypot(YR - YF, F1 - ZR) + .07, hinge = [YR + .035, ZR];
  for (const s of [-1, 1]) {
    const open = s > 0 ? [.2, 0][k] : [0, 4.6 + slope][k], a = open - slope, back = open > 3 ? -.1 : 0, end = (d, h = 0) => [hinge[0] + Math.sin(a) * d + Math.cos(a) * h, hinge[1] + back + Math.cos(a) * d - Math.sin(a) * h], x0 = s < 0 ? -W - .03 : .012, x1 = s < 0 ? -.012 : W + .03;
    board(x0, x1, end(.03), end(long), .03, lid.map((c) => c * (s < 0 ? 1.08 : .95)));
    for (const x of [.2, .5, .8]) { const c = x0 + (x1 - x0) * x; board(c - .035, c + .035, end(.1, .028), end(long - .08, .028), .018, lid.map((v) => v * 1.3)); }
  }
  // the rubbish: tied black bags, a flattened box
  const bag = (x, y, z, r, t) => { const c = tone(t); tube(b, [V(x, y - r * .75, z), V(x + .01, y - r * .3, z), V(x, y + r * .25, z + .01), V(x + .02, y + r * .62, z), V(x + .02, y + r * .78, z), V(x + .03, y + r * 1.02, z)], { sides: 8, radius: (u) => r * [.55, .98, .92, .4, .1, .2][Math.round(u * 5)], tone: (i, j) => c, capTone: c }); };
  if (k) { bag(-.62, 1, -.1, .24, 0x25262a); bag(-.24, .98, .22, .22, 0x2e2f33); bag(-.3, 1, -.32, .2, 0x3a3a3c); board(-.86, -.5, [.88, .1], [1.2, .5], .015, tone(0xa98256)); }
  else { bag(.3, 1.02, .3, .22, 0x25262a); bag(.68, 1, .34, .21, 0x303136); bag(.5, 1.1, -.2, .24, 0x2a2b2f); }
  for (const x of [-.72, .72]) for (const z of [-.46, .38]) { box(b, 0x4a4742, [x, .135, z], [.1, .035, .1]); slab(b, circle(.06, 10, x, .06), z - .025, z + .025, 0x2a2826, 0x1f1d1b); }
  return b.geometry();
}
export function lotGeometry(ground = () => 0) {
  const pos = [], col = [], tops = [0x6b6760, 0x716c64, 0x66625b, 0x77726a].map((h) => tone(h));
  const put = (x, z, y) => [x, ground(x, z) + y, z];
  const tri = (a, b, c, t) => { if ((b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b]; for (const p of [a, b, c]) { pos.push(...p); col.push(...t); } };
  const quad = (a, b, c, d, t) => { tri(a, b, c, t); tri(a, c, d, t); };
  const { x0, x1, z0, z1, deep } = LOT, nx = 28, nz = 15, rough = (i, j, k) => hash(i * 3 + j * 57, k) - .5;
  const at = (i, j) => { const out = i === 0 || i === nx || j === nz, r = out ? .5 : .24; return put(x0 + (x1 - x0) * i / nx + rough(i, j, 1) * r, z0 + (z1 - z0) * j / nz + (j ? rough(i, j, 2) * r : 0), out ? -.05 : TOP); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const t = i === 0 || i === nx - 1 || j === nz - 1 ? tone(0x7b6b56) : tops[Math.floor(hash(Math.floor(i / 3) + 40 * Math.floor(j / 3), 4) * 4)].map((v) => v * (.95 + .1 * hash(i, j)));
    quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), t);
  }
  // the walk: concrete slabs with dark joints, a kerb down to the blacktop
  const wy = WALK.y, a0 = WALK.l, a1 = WALK.front, sx = (a1 - a0) / 9;
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const a = a0 + i * sx, z = 2.5 + j * 1.77; quad(put(a + .02, z, wy), put(a + sx - .02, z, wy), put(a + sx - .02, z + 1.74, wy), put(a + .02, z + 1.74, wy), tone(0x98928a, .9 + .18 * hash(i, j + 12))); quad(put(a, z, wy - .012), put(a + sx, z, wy - .012), put(a + sx, z + 1.77, wy - .012), put(a, z + 1.77, wy - .012), tone(0x5f5a52)); }
  const K = tone(0x7d776e);
  quad(put(a0, 6.04, wy - .012), put(a1, 6.04, wy - .012), put(a1, 6.1, .02), put(a0, 6.1, .02), K);
  for (const [x, s] of [[a0, -1], [a1, 1]]) quad(put(x, 2.5, wy - .012), put(x, 6.04, wy - .012), put(x + s * .06, 6.04, -.08), put(x + s * .06, 2.5, -.08), K);
  // the strip round the sides and back, and the dumpsters' pad: slabs over a dark bed that shows in the joints, a few of them cracked or sunk
  const bed = tone(0x5a544c), low = WALK.y, pave = (X0, Z0, X1, Z1, nx, nz, k) => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = X0 + (X1 - X0) * i / nx, c = X0 + (X1 - X0) * (i + 1) / nx, e = Z0 + (Z1 - Z0) * j / nz, f = Z0 + (Z1 - Z0) * (j + 1) / nz, h = hash(i + 9 * j, k), y = low - .012 * hash(j + 5 * i, k + 1), t = tone(CONCRETE, .84 + .2 * h);
      quad(put(a, e, low - .02), put(c, e, low - .02), put(c, f, low - .02), put(a, f, low - .02), bed);
      const A = put(a + .018, e + .018, y), B = put(c - .018, e + .018, y), C = put(c - .018, f - .018, y), D = put(a + .018, f - .018, y);
      if (h < .68) { quad(A, B, C, D, t); continue; }
      const u = .3 + .4 * hash(i, k + 2), v = .3 + .4 * hash(j, k + 3), m = (p, q, s) => p.map((n, o) => n + (q[o] - n) * s), g = .012;   // broken across: two pieces with a gap between
      quad(A, m(A, B, u - g), m(D, C, v - g), D, t); quad(m(A, B, u + g), B, C, m(D, C, v + g), t.map((n) => n * .93));
    }
  };
  const kerb = (x, z, u, v, ox, oz, y = low - .02) => quad(put(x, z, y), put(u, v, y), put(u + ox * .06, v + oz * .06, -.08), put(x + ox * .06, z + oz * .06, -.08), K);
  const { l: WL, r: WR, back: BK, pad: [PX0, PX1, PZ] } = WALK;
  pave(WL, BK, -7.5, 2.5, 1, 6, 41); pave(7.5, BK, WR, 2.5, 1, 6, 47); pave(-7.5, BK, 7.5, ZB, 11, 1, 53); pave(PX0, PZ, PX1, BK, 4, 1, 59);
  kerb(WL, BK, WL, 2.5, -1, 0); kerb(WR, BK, WR, 2.5, 1, 0); kerb(WR, 2.5, a1, 2.5, 0, -1);
  kerb(WL, BK, PX0, BK, 0, -1); kerb(PX1, BK, WR, BK, 0, -1); kerb(PX0, PZ, PX1, PZ, 0, -1); kerb(PX0, PZ, PX0, BK, -1, 0); kerb(PX1, PZ, PX1, BK, 1, 0);
  // stains, lines and cracks
  const blot = (x, z, r, q, hex, y, k) => { const c = put(x, z, y), ring = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, f = .7 + .5 * hash(i, k); return put(x + Math.cos(a) * r * f, z + Math.sin(a) * q * f, y); }); ring.forEach((p, i) => tri(c, p, ring[(i + 1) % 9], tone(hex))); };
  const strip = (x, z, u, v, w, t, y) => { const l = Math.hypot(u - x, v - z), a = (v - z) / l * w / 2, c = (u - x) / l * w / 2; quad(put(x - a, z + c, y), put(x + a, z - c, y), put(u + a, v - c, y), put(u - a, v + c, y), t); };
  [[-6, 14.2, 1.3, .8], [4.6, 13, 1.1, 1.2], [8.6, 14.6, 1.2, .6]].forEach(([x, z, r, q], i) => blot(x, z, r, q, i % 2 ? 0x57534d : 0x5d5851, TOP + .015, i));
  [[3.2, -6.25, .42, .32], [5.7, -6.3, .55, .3], [4.5, -5.5, .22, .3]].forEach(([x, z, r, q], i) => blot(x, z, r, q, 0x7b7369, low + .008, i + 60));   // what's leaked from the dumpsters
  [...LEFT, ...RIGHT].forEach((x, i) => blot(x + STALL / 2 + (hash(i, 1) - .5) * .5, z0 + 2.2 + hash(i, 2), .24 + .3 * hash(i, 3), .3 + .3 * hash(i, 5), 0x4d4943, TOP + .017, i + 20));
  const PAINT = 0xd0c9b8, line = (x, z, u, v, n, i) => { for (let k = 0; k < n; k++) { const h = hash(i * 11 + k, 3), f = (t) => [x + (u - x) * t, z + (v - z) * t]; if (h > .12) strip(...f(k / n), ...f((k + 1) / n - (h > .75 ? .03 : 0)), h > .6 ? .11 : .09, tone(PAINT, .74 + .3 * h), TOP + .023); } };
  [...LEFT, LEFT[2] + STALL, ...RIGHT, RIGHT[2] + STALL].forEach((x, i) => line(x, z0 + .3, x, z0 + deep, 8, i));
  for (let k = 0; k < 5; k++) line(.35, z0 + 1.3 + k * .85, 2.05, z0 + .5 + k * .85, 3, k + 30);
  const crack = (x, z, dir, n, k, w) => {
    for (let i = 0; i < n; i++) {
      const a = dir + (hash(k, i) - .5) * 1.5, u = x + Math.cos(a) * .55, v = z + Math.sin(a) * .55;
      if (u < x0 + .9 || u > x1 - .9 || v < z0 + .2 || v > z1 - 1) return;
      strip(x, z, u, v, w * (1 - .6 * i / n), hash(k, i + 30) > .72 ? tone(0x6f7044) : tone(0x2d2a27), TOP + .029);
      if (i === 4 && n > 8) crack(u, v, dir + (k % 2 ? 1.1 : -1.1), 5, k + 50, w * .7);
      x = u; z = v;
    }
  };
  [[-7.4, 12, .5], [-2, 15.4, -.4], [3.4, 11.6, .4], [9.6, 9, 1.8], [7, 15.6, -.6]].forEach(([x, z, a], i) => crack(x, z, a, 9 + i % 4, i + 3, .05));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
// The way from the lot to the nearest road within REACH metres: points on the map for a road item, or null when there's none, or when a road
// already runs into the lot. flat: the diner's place (a matrix, standing level); routes: every road there, as lists of { x, z }.
const REACH = 45;
export function drivewayRoute(flat, routes) {
  const v = new THREE.Vector3(), back = flat.clone().invert(), out = (p, w = 1) => { v.set(p[0], 0, p[1]); if (w) v.applyMatrix4(flat); else v.transformDirection(flat); return [v.x, v.z]; };
  let best = null;
  for (const r of routes) for (const p of r) if (Math.hypot(p.x - flat.elements[12], p.z - flat.elements[14]) < 30) { v.set(p.x, 0, p.z).applyMatrix4(back); if (LAYOUT.covers(v.x, v.z, .5)) return null; }
  LAYOUT.gates.forEach(({ at, out: o }, k) => {
    const G = out(at), w = out(o, 0);
    for (const r of routes) for (let i = 0; i < r.length; i++) {
      const dx = r[i].x - G[0], dz = r[i].z - G[1], d = Math.hypot(dx, dz), score = d * (k ? 1.4 : 1);
      if (d < REACH && dx * w[0] + dz * w[1] > d * .3 && (!best || score < best.score)) best = { score, d, G, w, r, i };
    }
  });
  if (!best) return null;
  const { d, G, w, r, i } = best, P = r[i], a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  let n = [-(b.z - a.z) / l, (b.x - a.x) / l]; if (n[0] * (G[0] - P.x) + n[1] * (G[1] - P.z) < 0) n = [-n[0], -n[1]];
  const on = (p, q, t) => [p[0] + q[0] * t, p[1] + q[1] * t], E = [P.x, P.z];
  return d < 7 ? [on(G, w, -.4), E] : [on(G, w, -.4), on(G, w, Math.min(3, d * .3)), on(E, n, Math.min(6, d * .45)), E];
}
