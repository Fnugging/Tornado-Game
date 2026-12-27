// ---------- The old gas station: a little rural filling station by the road (placed by main.js, gasStation()) ----------
// Three destructible structures, built the same way as the ones in structures.js (lists of piece definitions in
// the object's own space: metres, y up, the front +z; kinds from PIECES in config.js; support pointing downwards):
//   gasStore   the store: a board-sided shop on a slab, a false front over the road, a display window and a door
//   gasCanopy  the roof over the pumps, on two posts on a concrete island
//   gasSign    the tall roadside sign on its pole: the running hare logo, and a GAS board
// The pumps, the ice freezer and the tires are one-piece things (TYPES in main.js).
import * as THREE from 'three';
import { roadNear, ROAD_HALF } from './world.js';

// Raised enamel lettering. Each word is a single piece so the letters stay
// together when the wind pulls a sign off its brackets.
import { SHAPES } from './destruct.js';
import { RED, WINE, YELLOW, CREAM, PYLON, MEDAL, BOARD, NEON, CHAIN, BARS, DOORGLASS, KICK, FOOT, AWNINGS, BUCKET, gasShapes } from './gasart.js';
// Hand-cut outlines for the enamel signs. The fascia has a slight forward slant.
const GLYPHS = {
  A: ['0,0 2,8 4,8 6,0 4.38,0 4,1.75 2,1.75 1.62,0','2.28,3.16 3.72,3.16 3,6.5'],
  B: ['0,0 0,8 4.9,8 5.8,7.1 5.8,5 5.1,4.2 6,3.3 6,1 5,0','1.6,1.45 4.4,1.45 4.4,3.35 1.6,3.35','1.6,4.75 4.25,4.75 4.25,6.55 1.6,6.55'],
  C: ['6,5.65 4.46,5.65 4.46,6.48 1.55,6.48 1.55,1.52 4.46,1.52 4.46,2.36 6,2.36 6,.92 5.08,0 .92,0 0,.92 0,7.08 .92,8 5.08,8 6,7.08'],
  E: ['0,0 0,8 5.8,8 5.8,6.5 1.6,6.5 1.6,4.75 5,4.75 5,3.25 1.6,3.25 1.6,1.5 5.8,1.5 5.8,0'],
  G: ['6,5.78 4.45,5.78 4.45,6.5 1.58,6.5 1.58,1.5 4.45,1.5 4.45,3.16 3,3.16 3,4.54 6,4.54 6,.92 5.08,0 .92,0 0,.92 0,7.08 .92,8 5.08,8 6,7.08'],
  I: ['0,0 0,8 1.66,8 1.66,0'],
  L: ['0,0 0,8 1.6,8 1.6,1.5 5.5,1.5 5.5,0'],
  N: ['0,0 0,8 1.7,8 4.5,3.1 4.5,8 6,8 6,0 4.35,0 1.5,4.9 1.5,0'],
  O: ['0,1 0,7 1,8 5,8 6,7 6,1 5,0 1,0','1.6,1.5 4.4,1.5 4.4,6.5 1.6,6.5'],
  P: ['0,0 0,8 5,8 6,7 6,4 5,3 1.6,3 1.6,0','1.6,4.4 4.4,4.4 4.4,6.5 1.6,6.5'],
  R: ['0,0 0,8 5,8 6,7 6,4.2 5,3.2 4.16,3.2 6.23,0 4.27,0 2.42,3.2 1.6,3.2 1.6,0','1.6,4.55 4.4,4.55 4.4,6.5 1.6,6.5'],
  H: ['0,0 0,8 1.6,8 1.6,4.8 4.4,4.8 4.4,8 6,8 6,0 4.4,0 4.4,3.3 1.6,3.3 1.6,0'],
  2: ['0,0 0,3.6 1,4.6 4.4,4.6 4.4,6.5 1.6,6.5 1.6,5.6 0,5.6 0,7 1,8 5,8 6,7 6,4.2 5,3.2 1.6,3.2 1.6,1.5 6,1.5 6,0'],
  4: ['3.9,0 3.9,1.7 0,1.7 0,3.2 3.1,8 5.5,8 5.5,3.2 6.4,3.2 6.4,1.7 5.5,1.7 5.5,0','1.7,3.2 3.9,3.2 3.9,6.5'],
  o: ['0,.9 0,4.9 .9,5.8 4.6,5.8 5.5,4.9 5.5,.9 4.6,0 .9,0','1.5,1.4 4,1.4 4,4.4 1.5,4.4'],
  u: ['0,.9 0,5.8 1.5,5.8 1.5,1.4 4,1.4 4,5.8 5.5,5.8 5.5,0 .9,0'],
  r: ['0,0 0,5.8 1.5,5.8 1.5,5 2.3,5.8 4.4,5.8 4.4,4.3 2.6,4.3 1.5,3.3 1.5,0'],
  s: ['0,.8 0,1.9 1.4,1.9 1.4,1.3 4.1,1.3 4.1,2.2 .9,2.2 0,3 0,5 .9,5.8 4.6,5.8 5.5,5 5.5,4 4.1,4 4.1,4.5 1.4,4.5 1.4,3.6 4.6,3.6 5.5,2.8 5.5,.8 4.6,0 .9,0'],
  S: ['0,.88 0,2.26 1.5,2.26 1.5,1.42 4.48,1.42 4.48,3.22 .97,3.22 0,4.19 0,7.05 .95,8 5.05,8 6,7.05 6,5.78 4.48,5.78 4.48,6.57 1.52,6.57 1.52,4.72 5.04,4.72 6,3.76 6,.95 5.05,0 .88,0'],
  T: ['0,8 6,8 6,6.45 3.82,6.45 3.82,0 2.18,0 2.18,6.45 0,6.45'],
  V: ['0,8 1.72,8 3,2.04 4.28,8 6,8 4,0 2,0'],
};
function enamel(word) {
  let x = 0;
  const shapes = [];
  for (const ch of word) {
    const paths = GLYPHS[ch].map(line => line.split(' ').map(pair => {
      const [u,v] = pair.split(',').map(Number);
      return new THREE.Vector2(x+u+v*(word==='OPEN'?0:.124),v);
    }));
    const face = new THREE.Shape(paths[0]);
    for (const hole of paths.slice(1)) face.holes.push(new THREE.Path(hole));
    shapes.push(face);
    x += ch === 'I' ? 3.1 : ch === 'L' ? 5.7 : ch === 'r' ? 5.1 : /[a-z]/.test(ch) ? 6.6 : 7.18;
  }
  const geo = new THREE.ExtrudeGeometry(shapes,{depth:1,bevelEnabled:false}).center();
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  return geo.scale(1/size.x,1/size.y,1);
}
for (const word of ['BOLT','SERVICE']) {
  const geo = 'enamel'+word, g = enamel(word);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(word === 'BOLT' ? 2.2 : 1.15),3));   // (BOLT is lit up, so it reads in the shade; SERVICE is the same yellow as the logo)
  SHAPES.push({geo,base:geo,fill:.42,make:()=>g});
}
SHAPES.push(...gasShapes(enamel));   // (the logo, the neon sign and the other one-piece parts)
const STEEL = 0x625c50;
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const GREY = new THREE.Color(0x8a8a86);
const age = (hex, decay) => new THREE.Color(hex).lerp(GREY, decay * 0.35).getHex();

const SIDING = [0xbeb59f,0xc6bda9,0xbab09a,0xc3b9a6];
const BARE = [0x8a8274, 0x948a7a, 0x7e766a];             // grey weathered boards where the paint has flaked off
const PRIMER = 0xb4b0a4;                                  // a pale undercoat showing through
const OFFWHITE = 0xc8c2b2, FRAME = 0x5e4c3c, GLASS = 0xa9c6cc, CONCRETE = 0x8a8478;
const SHEETS = [0x8a8c88, 0x7e807c, 0x868884, 0x82847f, 0x8c8e89];   // galvanised roofing

// The store's size, for main.js (where the freezer and tires go against it): half width and half depth to the frame,
// and how far the boards' outer faces stand out from it
export const PAINT = { red: RED, blue: 0x3f5fb4, bronze: 0x9e8053 };   // (for the pumps)
export const STORE = { hw: 4.65, hd: 2.5, out: 0.16, door: [-1.19, -.04] };

// ---------- The store ----------
// Horizontal boards course by course (C high) over a timber frame on a concrete slab; the front runs on up past the
// roof as a false front, wider than the walls, with a cap along its top. A display window and a glazed door in the
// front, a window in the left side; corner boards; a flat tin roof with fascia and a stovepipe. The paint is a faded
// cream, flaked back to bare grey wood in patches, most of all low down and near the corners.
export function gasStore(rng, decay = 0.4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const { hw, hd } = STORE, Y0 = 0.2, C = 0.3, NC = 10, Y1 = Y0 + NC * C, PAR = 4, YP = Y1 + PAR * C;   // walls Y0-Y1, the false front to YP
  const T = 0.06, F = 0, O = F + T;     // board thickness; the boards' inner and outer faces, out from the frame line
  const WIDE = 0.125;                    // how far the false front reaches past the side walls
  const TRIM = age(OFFWHITE, decay);
  const paint = (y, edge) => {
    const strip = 0.028 + decay * 0.1 + (y < 1 ? 0.15 : 0) + (edge ? 0.12 : 0), r = rng();
    if (y < .79) return shade(RED,r < strip ? .7 : .98);
    return r < strip ? pick(BARE) : r < strip + 0.05 ? PRIMER : age(pick(SIDING), decay * 0.5);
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
  const WIN = [-4.26, -1.54, Y0 + 2 * C, Y0 + 7 * C], DOOR = [...STORE.door, Y0, Y0 + 7 * C], SIDE = [-1.9, -0.7, Y0 + 4 * C, Y0 + 7 * C];
  const zf = hd + F + T / 2, xs = hw + F + T / 2;
  wall('x', zf, -(hw + O), hw + O, 0, NC, [WIN, DOOR, [.67,4.11,Y0,2.9]], ['tie1'], [0, 0, 1]);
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
      add('glass', shade(GLASS, 0.95 + rng() * 0.1), at(p0 + pw / 2, (gy0 + gy1) / 2, F + 0.02), sz(pw, gy1 - gy0, 0.02), { ...on, geo: 'clearPane' });
      if (i) add('trim', TRIM, at(p0 - M / 2, (gy0 + gy1) / 2, F + 0.045), sz(M, gy1 - gy0, 0.07), on);   // the mullion before it
    }
  };
  opening('x', 1, WIN, { panes: 2 }); rng();   // (one draw for each pane it used to have, so nothing after it changes)
  opening('z', -1, SIDE, {});
  // the door: a leaf in its frame, glazed in its upper half, a push plate by the latch
  const d = opening('x', 1, DOOR, { door: true }), dz = F + 0.025;
  add('door', age(RED,decay), d.at((d.a + d.b) / 2, (d.y0 + d.y1) / 2, dz), d.sz(d.b - d.a, d.y1 - d.y0, 0.05), { ...d.on, name: 'door' });
  add('glass', GLASS, d.at((d.a + d.b) / 2, 1.62, dz + 0.025 + 0.013), DOORGLASS, { geo: 'doorGlass', sup: ['door'], n: [0, 0, 1] });
  add('trim', 0x8a8680, d.at(d.a + 0.1, 1.05, dz + 0.025 + 0.012), d.sz(0.06, 0.24, 0.018), { sup: ['door'], n: [0, 0, 1] });

  // Roll-up service door. Light from the transom, a partly open lower section,
  // drawers and an oil rack visible behind the threshold.
  const front = {sup:['tie1'], n:[0,0,1]};
  const detail = (hex,x,y,z,w,h,t,o=front) => add('trim',hex,[x,y,z],[w,h,t],o);
  const bay = {sup:['base']};
  for (const x of [.59,4.19]) detail(YELLOW,x,1.58,2.58,.17,2.76,.14);
  detail(WINE,2.39,2.96,2.59,3.76,.15,.23);
  for (let i=0;i<4;i++) {
    const y = 2.68 - .391*i;
    add('door',i===1 ? YELLOW : i%2 ? 0xb5aa90 : 0xc4bca5,[2.39,y,2.5],[3.44,.38,.115],{name:'slat'+i,grp:['shutter'],sup:i?['slat'+(i-1)]:['tie1']});
    const slat = {sup:['slat'+i]};
    detail(STEEL,2.39,y-.173,2.57,3.44,.034,.03,slat);
    for (const x of [1.19,1.99,2.79,3.59]) {
      if (i === 1) add('glass',0x9db8bd,[x,y,2.566],[.71,.272,.022],slat);
      else detail(0xab9f89,x,y,2.56,.69,.2,.024,slat);
    }
  }
  detail(YELLOW,2.39,1.287,2.57,3.51,.065,.12,{sup:['slat3']});
  detail(0x49443b,2.38,.218,1.27,3.45,.035,2.45,bay);
  for (const x of [1.3,3.46]) detail(0x776a55,x,.24,1.33,.21,.04,2.57,bay);
  add('crate',0xb02a1f,[3.48,.64,1.61],[.94,.88,.62],{name:'tools',sup:['base']});
  for (let i=0;i<4;i++) detail(0xaba18b,3.48,.42+i*.17,1.93,.77,.036,.042,{sup:['tools']});
  detail(YELLOW,3.48,1.10,1.61,1.02,.07,.68,{sup:['tools']});
  add('furniture',0xffffff,[3.62,1.141+BUCKET[1]/2,1.5],BUCKET,{geo:'greaseBucket',rot:[0,-.35,0],loose:'greasebucket',gain:0,sup:['tools'],cov:['walls','roof','shutter']});   // the grease, out of sight until the garage is broken open
  for (const [x,hex,geo] of [[1.12,0x2b2c2e,'drumBlack'],[1.72,0xb02a1f,'drumRed']]) add('crate',hex,[x,.662,1.39],[.285,.844,.285],{geo,rot:[0,x*2,0],sup:['base']});
  // The display window: a sill, iron bars bolted across it, and the neon OPEN sign hanging on two chains behind the glass.
  detail(YELLOW,-2.9,.796,2.675,2.87,.084,.28);
  add('rail',0x4a4c50,[-2.9,1.57,O+hd+.085],BARS,{geo:'windowBars',...front});
  for (const x of [-2.6,-1.92]) { add('rail',0xffffff,[x,2.09,2.415],CHAIN,{geo:'gasChain',name:'chain'+x,...front}); detail(STEEL,x,2.33,2.453,.03,.03,.09); }   // (each from a hook over the window)
  add('trim',0xffffff,[-2.26,1.62,2.42],NEON,{geo:'neonOpen',sup:['chain-2.6','chain-1.92'],n:[0,0,1]});
  detail(CREAM,-.615,1.08,2.577,.615,.046,.04,{sup:['door']});
  detail(0x8f8e88,-.615,.415,2.569,...KICK,{geo:'kickPlate',sup:['door']});
  detail(0xa99b80,-.61,.13,2.97,1.42,.26,.57,bay);
  // Stepped roadside pylon and taller parapet over the workshop.
  detail(YELLOW,2.46,4.41,2.18,4.72,.73,.73);
  detail(0xb7ab93,2.46,4.39,2.575,4.69,.663,.095);
  detail(STEEL,2.46,4.792,2.175,4.94,.115,.94);
  for (let i=0;i<6;i++) detail(0x9db8bd,.66+i*.714,4.504,2.63,.614,.286,.053);
  detail(WINE,-2.891,3.81,2.613,3.91,1.18,.114);
  detail(CREAM,-2.891,3.81,2.689,3.76,.984,.053);
  detail(RED,-2.971,3.81,2.762,2.944,.682,.094,{...front,geo:'enamelBOLT'});
  detail(CREAM,2.441,3.645,2.664,4.708,1.013,.208);
  detail(YELLOW,2.44,3.667,2.826,4.04,.58,.132,{...front,geo:'enamelSERVICE'});
  for (const y of [3.388,4.23]) detail(WINE,-2.9,y,2.725,3.721,.04,.025);
  for (const y of [3.197,4.091]) detail(WINE,2.434,y,2.778,4.686,.049,.028);
  // The tall sign, round top and all, is one piece: the top only goes when the whole sign does.
  add('sheet',CREAM,PYLON.at,PYLON.size,{...front,geo:'signPylon'});
  // Striped canvas over the shop, yellow valance and old triangular brackets, brown tide marks on it from the rain.
  for (let i=0;i<13;i++) {
    const x=-4.34+i*.36, color=i%2 ? 0xbdb29a : (i===4 ? 0xdcb75a : YELLOW);
    detail(color,x,2.762,3.054,.36,.069,1.083,{...front,geo:'awningTop'+i%AWNINGS,rot:[.288,0,0]});
    detail(color,x,2.518,3.557,.359,.177,.055,{...front,geo:'awningEdge'+i%AWNINGS,rot:[i===9?.21:0,0,0]});
  }
  for (const x of [-4.39,-.23]) detail(STEEL,x,2.423,3.038,.055,.061,1.01,{...front,rot:[-.294,0,0]});
  // Drips under flashing, scrapes along the sill and a repaired corner.
  for (const x of [-4.5,-4.4,-1.32,.2,.29,4.37,4.47]) {
    const h = .087 + rng()*.21;
    detail(0x956441,x,3.176-h/2,2.57,.046,h,.015);
  }
  for (const x of [-4.25,-3.97,-2.16,-1.98,-1.33,4.42])
    detail(0x78513e,x,.31+rng()*.15,2.573,.083+rng()*.22,.06+rng()*.1,.018);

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
// a deck, galvanised sheets, and a deep fascia all round painted the store's red with a yellow stripe.
export const CANOPY = { island: [4.6, 0.15, 1.3], pumps: [-0.85, 0.85] };   // the island's size, where the pumps stand on it (x)
export function gasCanopy(rng, decay = 0.4) {
  const out = [], add = (kind, hex, pos, size, o = {}) => out.push({ kind, hex, pos, size, ...o });
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const [iw, ih, idp] = CANOPY.island, PX = 1.95, PT = 3.32, BW = 2.2, HW = 2.6, HD = 1.9;
  add('base', CONCRETE, [0, ih / 2, 0], [iw, ih, idp], { name: 'island', ground: true });
  for (const sx of [-1, 1]) add('post', age(OFFWHITE, decay * 1.3), [sx * PX, (ih + PT) / 2, 0], [0.09, PT - ih, 0.09], { geo: 'cyl', name: 'post' + sx, sup: ['island'] });
  add('beam', FRAME, [0, PT + 0.1, 0], [2 * BW, 0.2, 0.2], { name: 'beam', sup: ['post-1', 'post1'] });
  for (const x of [-PX, 0, PX]) add('beam', FRAME, [x, PT + 0.3, 0], [0.14, 0.2, 2 * HD - 0.2], { grp: ['joists'], sup: ['beam'] });
  add('panel', age(0x6e5a48, decay), [0, PT + 0.44, 0], [2 * HW, 0.08, 2 * HD], { name: 'deck', sup: ['joists'], n: [0, 1, 0] });
  const nS = Math.round((2 * HW) / 0.86), sw = (2 * HW) / nS;
  for (let i = 0; i < nS; i++) add('roofsheet', age(pick(SHEETS), decay * 0.5), [-HW + (i + 0.5) * sw, PT + 0.495, 0], [sw - 0.012, 0.03, 2 * HD], { sup: ['deck'], n: [0, 1, 0] });
  // fascia: the front and back run past the ends, covering the sides' edges; one yellow stripe wrapping round the middle, 4 mm off each face
  const fy = PT + 0.37, fh = 0.41, fascia = age(RED, decay * 0.5), stripe = YELLOW;
  for (const sz of [-1, 1]) {
    add('trim', fascia, [0, fy, sz * (HD + 0.025)], [2 * HW + 0.1, fh, 0.05], { sup: ['deck'], n: [0, 0, sz] });
    add('trim', stripe, [0, fy, sz * (HD + 0.05 + 0.004 + 0.006)], [2 * HW + 0.132, 0.1, 0.012], { sup: ['deck'], n: [0, 0, sz] });
  }
  for (const sx of [-1, 1]) {
    add('trim', fascia, [sx * (HW + 0.025), fy, 0], [0.05, fh, 2 * HD], { sup: ['deck'], n: [sx, 0, 0] });
    add('trim', stripe, [sx * (HW + 0.05 + 0.004 + 0.006), fy, 0], [0.012, 0.1, 2 * HD + 0.106], { sup: ['deck'], n: [sx, 0, 0] });
  }
  for (const sx of [-1,1]) {
    const on = {sup:['post'+sx]}, x = sx*PX;
    add('rail',WINE,[x,.59,0],[.141,.88,.141],{geo:'cyl',...on});
    for(const y of [.21,1.04,PT-.1]) add('rail',STEEL,[x,y,0],[.163,.09,.163],{geo:'cyl',...on});
    for(const sz of [-1,1]) {
      add('brace',YELLOW,[x,PT-.28,sz*.65],[.074,.08,1.56],{rot:[-sz*.683,0,0],...on});
    }
    add('trim',YELLOW,[x*.49,PT+.175,0],[.353,.262,1.39],{sup:['deck']});
    add('trim',0xffe4a6,[x*.49,PT+.021,0],[.297,.062,1.285],{sup:['deck']});
  }
  for (const s of [-1,1]) {
    add('trim',0xb39251,[0,.092,s*.651],[iw,.074,.016],{sup:['island']});
    add('trim',WINE,[s*(HW+.06),fy-.133,0],[.043,.071,2*HD+.13],{sup:['deck']});
  }
  add('rail',YELLOW,[0,.596,0],[.37,.889,.39],{sup:['island']});
  add('trim',STEEL,[0,1.056,0],[.41,.092,.43],{sup:['island']});
  return out;
}

// The roadside sign, the same from both sides: its round disc with a wing each side (one piece, so the logo can't be
// stripped from it), and a GAS board (one piece too), on a post of rusty silver in a crumbling footing.
export const SIGN = {top:7.68};
export function gasSign(rng, decay = .4) {
  const out = [], add = (kind,hex,pos,size,o={}) => out.push({kind,hex,pos,size,...o});
  add('footing',CONCRETE,[0,.15,0],FOOT,{geo:'brokenFoot',name:'foot',ground:true});
  add('post',0xa9adb0,[0,2.57,0],[.137,4.54,.137],{geo:'rustPost',name:'pole',sup:['foot']});
  const support = {sup:['pole']};
  for (const y of [.42,.65,3.68,4.79]) add('rail',WINE,[0,y,0],[.19,.138,.19],{geo:'cyl',...support});
  add('sheet',CREAM,[0,6.18,0],MEDAL,{geo:'signDisc',name:'disc',...support});
  add('sheet',CREAM,[0,4.19,0],BOARD,{geo:'gasBoard',...support});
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
// The pull-off: worn blacktop from the road's edge to the store, wide where it leaves the road and narrowing to the
// forecourt, oil stains under the pumps. Draped 3 cm over the flat ground, tucked 2 cm under the road's crumbling edge.
export const TRUCK_BAYS = [[-15,14.45],[-20.7,14.9]];
// In local road coordinates the truck entry is beyond the pole sign. The
// through lane follows a wide arc behind the shop, then forks at the bays.
const route = pts => new THREE.CatmullRomCurve3(pts.map(([u,v])=>new THREE.Vector3(u,0,v)));
const bypass = route([[25,1.8],[20.2,4.5],[16.25,9.5],[14.85,17],[13.1,24.6],[8.7,30.1],[2,32.55],[-4.4,32.65]]);
const bayRoutes = TRUCK_BAYS.map(([x,v],i)=>route([
  [-4.4,32.65], [x+6.2,32.22], [x+2.35,29.8], [x+.76,25.8],
  [x+.073*(22-v),22],[x,v],[x-.47,8.3],[x+(i?-2.1:1.45),4.57],[x+(i?-5.55:4.74),1.9]
]));
const truckLines = [bypass,...bayRoutes].map(curve=>curve.getSpacedPoints(Math.ceil(curve.getLength()/1.6)));
// Use the very same centre lines for ground paint and for scenery clearance.
function truckDistance(u,v) {
  let best=Infinity;
  for(const path of truckLines) for(let j=1;j<path.length;j++){
    const a=path[j-1], b=path[j], dx=b.x-a.x, dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((u-a.x)*dx+(v-a.z)*dz)/(dx*dx+dz*dz)));
    const du=u-a.x-t*dx,dv=v-a.z-t*dz;
    best=Math.min(best,du*du+dv*dv);
  }
  return Math.sqrt(best);
}
const APRON = { v0: ROAD_HALF + 0.2, v1: 24.5, wide: 13.5, narrow: 9.5, at: 14.5, step: 1 };
export const apronHalf = (v) => (v >= APRON.at ? APRON.narrow : APRON.wide + ((APRON.narrow - APRON.wide) * (v - APRON.v0)) / (APRON.at - APRON.v0));
export const onApron = (x, z, pad = 0) => {
  const dx = x - NEAR.x, dz = z - NEAR.z, u = dx * SITE.d[0] + dz * SITE.d[1], v = dx * SITE.n[0] + dz * SITE.n[1];
  if (v<APRON.v0-pad || v>36.5+pad || u < -29-pad || u>28+pad) return false;
  return (v < APRON.v1+pad && u < apronHalf(Math.max(v, APRON.v0))+pad && u > -24-pad)
    || truckDistance(u,v)<3.64+pad;
};
// Faded asphalt. Tuck the first course into the road surface and break up the
// shoulder with irregular cuts. Keep the original clearance area for spawning.
export function buildPullOff(scene) {
  const pos = [], col = [], c = new THREE.Color();
  const hash = (i,k) => { const h = Math.sin(i*127.1+k*311.7)*43758.5453; return h-Math.floor(h); };
  const tri = (a,b,d,hex) => {
    c.setHex(hex);
    if ((b[2]-a[2])*(d[0]-a[0]) < (b[0]-a[0])*(d[2]-a[2])) [b,d]=[d,b];
    for (const p of [a,b,d]) { pos.push(...p); col.push(c.r,c.g,c.b); }
  };
  const at = (u,v,y=.03) => {
    const [x,z] = SITE.at(u,v);
    return [x,y,z];
  };
  // The blacktop survives on the pump loop. The truck turnout has worn down
  // to compacted dirt and aggregate, with two separate pairs of wheel ruts.
  const lanes = [
    [[-9,2],[-6.5,5.2],[-4.9,9],[-4.7,13.9],[-2.1,15.5],[3.7,15.2],[5.7,12.9],[5.7,9],[6.2,5.7],[8,2]],
    [[-6,5.5],[-3.8,8],[-1.5,8.4],[2.3,8.25],[4.5,7.35],[6.3,4]],
    [[2.4,13.7],[2.4,18.6]]
  ];
  const dist = (u,v,line) => {
    let best=Infinity;
    for (let i=1;i<line.length;i++) {
      const [a,b]=line[i-1],dx=line[i][0]-a,dy=line[i][1]-b;
      const t=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy)));
      best=Math.min(best,Math.hypot(u-a-t*dx,v-b-t*dy));
    }
    return best;
  };
  const sample = (u,v,y) => {
    const [x,z] = SITE.at(u,v);
    if(v>=7.5) return [x,y,z];
    const p=roadNear(...SITE.at(u,ROAD_HALF)).p, sign=-p.dz*SITE.n[0]+p.dx*SITE.n[1]>0?1:-1;
    const k=Math.min(1,(7.5-v)/3.6);
    const along=(x-p.x)*p.dx+(z-p.z)*p.dz;
    return [x+(p.x+p.dx*along-sign*p.dz*v-x)*k,y+.054*Math.min(1,Math.max(0,(5.7-v)/1.65)),z+(p.z+p.dz*along+sign*p.dx*v-z)*k];
  };
  const pavement=[0x403e3b,0x43403c,0x423f3c,0x45423e];
  const shoulder=[0x72604c,0x6f5d4a,0x776450], dirt=[0x897154,0x8c7354,0x886f52];
  const gravel=[0x75634f,0x786551,0x766451,0x796652];
  const cols=117, count=75, rows=[];
  for(let i=0;i<=count;i++){
    const row=[];
    for(let j=0;j<=cols;j++){
      const u=-29+j*.49+(hash(i,j)-.5)*.24;
      const v=3.40+i*.46+(hash(j,i)-.5)*(i?.24:.06);
      row.push({u,v,point:sample(u,v,.03)});
    }
    rows.push(row);
  }
  for(let i=0;i<count;i++) for(let j=0;j<cols;j++){
    const a=rows[i][j],b=rows[i][j+1],d=rows[i+1][j],e=rows[i+1][j+1];
    const u=(a.u+e.u)*.5,v=(a.v+e.v)*.5;
    const truck=truckDistance(u,v);
    const yard=Math.max(Math.abs(u)-4.47,Math.abs(v-20.5)-2.18);
    const pumps=Math.min(...lanes.map(path=>dist(u,v,path)),yard,Math.hypot(u*.76,(v-11.5)*1.17)-2.39);
    const noise=.17*Math.sin(.82*u+.55*v)+.14*Math.cos(1.6*v-1.07*u)+.23*(hash(i,j)-.5);
    const bays=Math.hypot((u+17.82)*.82,(v-15.8)*.345)-4.67;
    const road=Math.min(truck-3.04,bays)+noise;
    const walk=Math.hypot((u+8.75)*.38,(v-16.12+.16*(u+9)))-1.07;
    const edge=Math.min(pumps-2.28+noise,road,walk+noise);
    if(edge>.38) continue;
    const wear=pumps+noise;
    const set=wear<1.59?pavement:wear<1.94?shoulder:edge>-.38?dirt:road<-.77?gravel:shoulder;
    const hue=set[Math.floor(hash(Math.floor(i/5),Math.floor(j/5))*set.length)];
    if(edge<.12 || hash(i,j)>.42)tri(a.point,b.point,d.point,hue);
    if(edge<.12 || hash(j,i)>.46)tri(d.point,b.point,e.point,hue);
  }
  // Tar repairs, branching cracks and oil spots. Heights keep the layers separated.
  const patch = (u,v,w,h,hex,key,y) => {
    const center = at(u,v,y), p = [];
    for (let k=0;k<10;k++) {
      const angle=k*Math.PI/5, f=.67+.46*hash(key,k);
      p.push(at(u+Math.cos(angle)*f*w,v+Math.sin(angle)*f*h,y));
    }
    for (let k=0;k<10;k++) tri(center,p[k],p[(k+1)%10],hex);
  };
  for (const [i,[u,v,w,h]] of [[-5.8,8,.59,.4],[6.7,14,.66,.36],[-4.77,16.8,.46,.28]].entries()) {
    patch(u,v,w,h,0x6e5941,i,.036);
    patch(u,v,w*.83,h*.8,i%2?0x2f2b28:0x857052,i,.042);
  }
  for(let i=0;i<17;i++) {
    const u=hash(i,7)*3.8-1.9, v=hash(i,8)*1.64;
    patch(i<13?u:2.4+u*.64,i<13?11.5+(i%2?1:-1)*(.33+v):17.35-v,.08+hash(8,i)*.39,.09+hash(3,i)*.23,i%3?0x2f2d29:0x37332d,i,.05);
  }
  const crack = (u,v,theta,n,key,thickness) => {
    let a=at(u,v,.054),b=at(u+.01,v+.015,.054);
    for(let j=0;j<n;j++) {
      const t=theta+(hash(key,j)-.5)*1.86, w=thickness*(1-j/n);
      u+=Math.cos(t)*.39; v+=Math.sin(t)*.39;
      const d=at(u,v,.054),e=at(u+w*Math.sin(theta),v-w*Math.cos(theta),.054);
      tri(a,b,d,0x27241f);tri(b,d,e,0x27241f);a=d;b=e;
      if (j===3 && n>6) crack(u,v,theta+(key%2?1:-1),5,key+57,.047);
    }
  };
  for(const [i,[u,v,t]] of [[-5.8,8,.5],[-4,12,1.13],[6.7,14,3.45],[1.3,6.7,.63],[-5,16.8,3.83]].entries())
    crack(u,v,t,7+i%4,i+2,.043);
  for (const [i,[u,v,w,h]] of [[4.71,9.64,.56,.38],[-.33,7.27,.48,.25]].entries()) {
    patch(u,v,w,h,0x5a4d40,i+13,.045);
    patch(u,v,w*.78,h*.73,0x796149,i+13,.049);
  }
  // Faint broad wheel ruts with a soft outer edge, following the same smooth
  // curves as the turnout. Taper them into the pavement rather than leaving
  // hard black lines across the highway.
  function tracks(curve,truck,layer) {
    const length=curve.getLength(), steps=Math.ceil(length/.4);
    const tone=(hex)=>new THREE.Color(hex);
    const outer=tone(truck?0x76644f:0x423f3c), rut=tone(truck?0x624f3c:0x383531);
    const band=(a,b,c,d) => {
      for(const v of [a,b,c,b,d,c]) { pos.push(...v.p); col.push(v.c.r,v.c.g,v.c.b); }
    };
    for (const side of [-1,1]) {
      let prev;
      for(let j=0;j<=steps;j++){
        const t=j/steps, p=curve.getPointAt(t),dir=curve.getTangentAt(t);
        const fade=Math.min(1,t*11,(1-t)*11,Math.max(0,(p.z-3.3)/2.7));
        const depth=fade*Math.max(.02,.47+.24*Math.sin(j*.195+side*.45)+.15*Math.sin(j*.543)+.12*Math.cos(j*.068));
        const offset=side*(truck?.88:.74)+.095*Math.sin(t*17)+.033*Math.cos(j*.32);
        const half=(truck?.397:.21)*(1.01+.13*Math.sin(j*.44)+.08*Math.cos(j*.25))*fade;
        const row=[-1,-.4,.4,1].map(f=>{
          const d=offset+f*half;
          const q=sample(p.x+dir.z*d,p.z-dir.x*d,.044+layer*.003);
          return {p:q,c:outer.clone().lerp(rut,Math.abs(f)<.5?depth:0)};
        });
        if(prev && fade>0 && p.z>3.44) for(let i=0;i<3;i++) {
          const a=prev[i],b=prev[i+1],c=row[i],d=row[i+1];
          if((b.p[2]-a.p[2])*(c.p[0]-a.p[0]) > (b.p[0]-a.p[0])*(c.p[2]-a.p[2])) band(a,b,c,d);
          else band(b,a,d,c);
        }
        prev=row;
      }
    }
  }
  // Continue the outside pair of tracks through the fork without a seam.
  const outside = new THREE.CurvePath();
  outside.add(bypass);
  outside.add(bayRoutes[1]);
  tracks(outside,true,0);
  tracks(bayRoutes[0],true,1);
  tracks(route([[-8.5,3],[-5.62,6.25],[-3,8.04],[1.33,8.34],[4.86,7.44],[7.38,3.1]]),false,3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true}));
  mesh.receiveShadow=true;
  scene.add(mesh);
  return mesh;
}
