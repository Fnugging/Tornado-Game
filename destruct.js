import { Builder, tube } from './models.js';
import * as THREE from 'three';
import { signGeometry } from './crest.js';
import { WOOD_SHAPES } from './woodfence.js';
import { STEEL_SHAPES } from './chainfence.js';
import { PIECES, PHYS, COLLAPSE_DUST, STURDY, PLANK_EACH, WIND_STRIP } from './config.js';

// ---------- Destructible structures ----------
// Things made of separate pieces (structures.js). Attached pieces sit frozen
// and cost almost nothing; the tornado's wind builds up damage in them until
// they snap off. A support graph decides what falls once its holders are gone.
// Loose pieces are simple rigid boxes that tumble, land on the flat ground and
// get pulled into the funnel, then are absorbed (growth) or flung back out.
// No piece-on-piece collisions: everything is a box and the ground is flat,
// which keeps it cheap enough for an iPad.

const clamp = THREE.MathUtils.clamp;
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rr = (a, b) => a + Math.random() * (b - a);
// Tunable at runtime (the dev menu writes these): gravity matches the rest of the game,
// cap is the most loose pieces moving at once.
export const TUNE_DEFAULTS = { strength: 1, cap: 150, gravity: 18, collapse: 1, wind: 1, pull: 1, swirl: 1, lift: 1 };
const UP = new THREE.Vector3(0, 1, 0);

// What structure pieces are made of (strength, density, sound, material): see PIECES in config.js.
export const KINDS = {};
for (const k in PIECES) KINDS[k] = { dens: 1, face: 'none', snd: 'wood', mat: 'wood', role: 'other', ...PIECES[k], name: k };

// Big wooden pieces that break up into smaller bits once they're loose (pulled into the funnel or hitting the
// ground hard): about how long each bit is, in metres. Every bit is one wood plank for the storm.
// A roof panel (6.2 x 6.3 m) -> 3 x 3 = 9 bits; the ridge and wall plates (12 m) -> 4; tie beams (8 m) -> 3; rafters (5.7 m) -> 2.
const CRUMBLE = { panel: 2.1, ridge: 3, beam: 3, rafter: 2.8 };
const CRUMBLE_MAX = 4;   // bits along any one side

// Planks: a barn hands the storm at most PLANKS_MAX, spread evenly over its wreck. Every board or timber torn
// loose, and every bit a big piece breaks into, moves it along; when the last of them is gone it has given them all.
export const PLANKS_MAX = 20;
// a right-angled wedge in the unit box: square bottom and left side (-x), its long face sloping down towards +x.
// Gable boards are topped with one so they meet a sloping roof without a step.
export function wedgeGeometry() {
  const A = [-0.5, -0.5], B = [0.5, -0.5], C = [-0.5, 0.5], v = (p, z) => [p[0], p[1], z];
  const f = 0.5, b = -0.5, tris = [
    [v(A, f), v(B, f), v(C, f)], [v(A, b), v(C, b), v(B, b)],                          // ends
    [v(A, b), v(B, b), v(B, f)], [v(A, b), v(B, f), v(A, f)],                          // bottom
    [v(A, b), v(A, f), v(C, f)], [v(A, b), v(C, f), v(C, b)],                          // upright side
    [v(B, b), v(C, b), v(C, f)], [v(B, b), v(C, f), v(B, f)],                          // slope
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat(2)), 3));
  g.computeVertexNormals();
  return g;
}
// a flat triangular plate in the unit box: its base edge across +z (x from -0.5 to 0.5), narrowing to a point at -z. A cone roof is made of these, one per facet, meeting at the peak without overlapping.
export function triGeometry() {
  const A = [-0.5, 0.5], B = [0.5, 0.5], C = [0, -0.5], v = (p, y) => [p[0], y, p[1]];
  const t = 0.5, b = -0.5, tris = [
    [v(A, t), v(B, t), v(C, t)], [v(A, b), v(C, b), v(B, b)],                          // top and underside
    [v(A, b), v(B, b), v(B, t)], [v(A, b), v(B, t), v(A, t)],                          // the base edge
    [v(B, b), v(C, b), v(C, t)], [v(B, b), v(C, t), v(B, t)],                          // the two sloping edges
    [v(C, b), v(A, b), v(A, t)], [v(C, b), v(A, t), v(C, t)],
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat(2)), 3));
  g.computeVertexNormals();
  return g;
}
// A closed shape from its faces (each 3 or 4 corners, any order, with the way it faces), squeezed into the unit box.
// Returns the geometry and the box it had before squeezing (where to put it, for the builders in structures.js).
function solid(faces) {
  const pos = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (p, q, r, out) => {
    n.crossVectors(a.subVectors(q, p), b.subVectors(r, p));
    if (n.dot(out) < 0) [q, r] = [r, q];
    pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  };
  for (const [pts, out] of faces) { tri(pts[0], pts[1], pts[2], out); if (pts.length === 4) tri(pts[0], pts[2], pts[3], out); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeBoundingBox();
  const box = g.boundingBox.clone(), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  g.scale(1 / s.x, 1 / s.y, 1 / s.z);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { geometry: g, box };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// One of twelve curved pieces round a ring (a silo's wall panels, a tank's staves, the hoops round them): outer radius
// 1 at its top and bottom edges, `inner` inside, three flat facets round (so a ring reads as 36-sided), and
// optionally bulging out by `bulge` at mid-height like a barrel stave. Neighbours meet edge to edge exactly.
function ringPiece({ inner, bulge = 0 }) {
  const span = Math.PI / 6, th = 1 - inner, ys = bulge ? [-0.5, 0, 0.5] : [-0.5, 0.5];
  const r = (y) => 1 + (y === 0 ? bulge : 0), P = (t, rad, y) => V3(rad * Math.sin(t), y, rad * Math.cos(t));
  const faces = [];
  for (let i = 0; i < 3; i++) {
    const t0 = -span / 2 + (span * i) / 3, t1 = t0 + span / 3, tm = (t0 + t1) / 2, out = V3(Math.sin(tm), 0, Math.cos(tm));
    for (let j = 0; j < ys.length - 1; j++) {
      const y0 = ys[j], y1 = ys[j + 1];
      faces.push([[P(t0, r(y0), y0), P(t1, r(y0), y0), P(t1, r(y1), y1), P(t0, r(y1), y1)], out]);
      faces.push([[P(t0, r(y0) - th, y0), P(t1, r(y0) - th, y0), P(t1, r(y1) - th, y1), P(t0, r(y1) - th, y1)], out.clone().negate()]);
    }
    for (const [y, s] of [[0.5, 1], [-0.5, -1]]) faces.push([[P(t0, 1, y), P(t1, 1, y), P(t1, inner, y), P(t0, inner, y)], V3(0, s, 0)]);
  }
  for (const s of [-1, 1]) {   // the two ends
    const t = (s * span) / 2, out = V3(Math.cos(t) * s, 0, -Math.sin(t) * s);
    for (let j = 0; j < ys.length - 1; j++) {
      const y0 = ys[j], y1 = ys[j + 1];
      faces.push([[P(t, r(y0), y0), P(t, r(y1), y1), P(t, r(y1) - th, y1), P(t, r(y0) - th, y0)], out]);
    }
  }
  return solid(faces);
}
// a flat plate in the unit box like the triangle above, cut off short: its base edge across +z, its top edge (k as
// wide) across -z. One facet of a cone with its point cut off; neighbours meet edge to edge.
function trapPiece(k) {
  const A = [-0.5, 0.5], B = [0.5, 0.5], C = [k / 2, -0.5], E = [-k / 2, -0.5], v = (p, y) => V3(p[0], y, p[1]);
  const faces = [[[v(A, 0.5), v(B, 0.5), v(C, 0.5), v(E, 0.5)], V3(0, 1, 0)], [[v(A, -0.5), v(B, -0.5), v(C, -0.5), v(E, -0.5)], V3(0, -1, 0)]];
  for (const [p, q] of [[A, B], [B, C], [C, E], [E, A]]) {
    const out = V3((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2).normalize();
    faces.push([[v(p, -0.5), v(q, -0.5), v(q, 0.5), v(p, 0.5)], out]);
  }
  return solid(faces);
}
// a post narrowing to `k` of its width at the top (a tower leg, a pier)
function taperPiece(k) {
  const c = (sx, sz, y) => V3(sx * (y > 0 ? k : 1) * 0.5, y, sz * (y > 0 ? k : 1) * 0.5);
  const faces = [[[c(-1, -1, 0.5), c(1, -1, 0.5), c(1, 1, 0.5), c(-1, 1, 0.5)], V3(0, 1, 0)], [[c(-1, -1, -0.5), c(1, -1, -0.5), c(1, 1, -0.5), c(-1, 1, -0.5)], V3(0, -1, 0)]];
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const q = ax ? [[ax, -1], [ax, 1]] : [[-1, az], [1, az]];
    faces.push([[c(q[0][0], q[0][1], -0.5), c(q[1][0], q[1][1], -0.5), c(q[1][0], q[1][1], 0.5), c(q[0][0], q[0][1], 0.5)], V3(ax, 0, az)]);
  }
  return solid(faces);
}
// a ridge cap: a strip of metal bent over the ridge at a right angle, each arm `L` long and `t` thick, running
// along z. Its box is [2·L·√½, (L + t)·√½, length]: the peak is the top of the box, the arms reach its lower corners.
export const VCAP = { L: 0.45, t: 0.04 };
function vcapPiece({ L, t }) {
  const s = Math.SQRT1_2, O = [0, 0], Ro = [L * s, -L * s], Ri = [(L - t) * s, -(L + t) * s], I = [0, -t * 2 * s];
  const Lo = [-Ro[0], Ro[1]], Li = [-Ri[0], Ri[1]], v = (p, z) => V3(p[0], p[1], z);
  const faces = [];
  for (const [z, d] of [[0.5, 1], [-0.5, -1]]) faces.push([[v(O, z), v(Ro, z), v(Ri, z), v(I, z)], V3(0, 0, d)], [[v(O, z), v(I, z), v(Li, z), v(Lo, z)], V3(0, 0, d)]);
  for (const [p, q, out] of [[O, Ro, V3(s, s, 0)], [Ro, Ri, V3(s, -s, 0)], [Ri, I, V3(-s, -s, 0)], [I, Li, V3(s, -s, 0)], [Li, Lo, V3(-s, -s, 0)], [Lo, O, V3(-s, s, 0)]])
    faces.push([[v(p, -0.5), v(q, -0.5), v(q, 0.5), v(p, 0.5)], out]);
  return solid(faces);
}
// The shapes pieces are drawn with (a piece's `geo`, default box; pc.g is its place here). base: what main.js's bake()
// calls it; fill: how much of its box it fills (for its mass); round: size x and z are radii (cylinders).
const ARC_RING = ringPiece({ inner: 0.95 }), STAVE_RING = ringPiece({ inner: 0.95, bulge: 0.015 }), HOOP_RING = ringPiece({ inner: 0.97 }), TRAP = trapPiece(0.5), TAPER = taperPiece(0.8);
export const SHAPES = [
  { geo: 'box', base: 'box', fill: 1, make: () => new THREE.BoxGeometry(1, 1, 1).toNonIndexed() },
  { geo: 'cyl', base: 'cyl8', fill: 0.785, round: true, make: () => new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed() },
  { geo: 'wedge', base: 'wedge', fill: 0.5, make: wedgeGeometry },
  { geo: 'tri', base: 'tri', fill: 0.5, make: triGeometry },
  { geo: 'cyl16', base: 'cyl16', fill: 0.785, round: true, make: () => new THREE.CylinderGeometry(1, 1, 1, 16).toNonIndexed() },
  { geo: 'arc', base: 'arc12', fill: 0.6, make: () => ARC_RING.geometry },        // a curved wall panel
  { geo: 'stave', base: 'stave12', fill: 0.6, make: () => STAVE_RING.geometry },  // a tank stave, bulging a little at mid-height
  { geo: 'hoop', base: 'hoop12', fill: 0.4, make: () => HOOP_RING.geometry },    // a thin band round the outside
  { geo: 'trap', base: 'trap', fill: 0.75, make: () => TRAP.geometry },                             // a cone facet, cut off short
  { geo: 'taper', base: 'tbox', fill: 0.82, make: () => TAPER.geometry },                           // a leg narrowing to the top
  { geo: 'vcap', base: 'vcap', fill: 0.25, make: () => vcapPiece(VCAP).geometry },                    // a ridge cap bent over the peak
  { geo: 'crest', base: 'crest', fill: 0.68, make: signGeometry },                                    // the fire lookout's sign (crest.js)
];
export const shapeIndex = (geo) => Math.max(0, SHAPES.findIndex((s) => s.geo === (geo || 'box')));
// where the curved pieces sit, for the builders: half their width, how far in and out they reach, at radius 1
// (their outer radius at the top and bottom edges), and their inner radius
const ringFit = (r, inner, bulge = 0) => ({ half: r.box.max.x, zMin: r.box.min.z, zMax: r.box.max.z, inner, bulge });
export const ARC = ringFit(ARC_RING, 0.95), STAVE = ringFit(STAVE_RING, 0.95, 0.015), HOOP = ringFit(HOOP_RING, 0.97);
// Corrugated galvanized steel. Runoff starts at lap joints and spreads around fasteners.
function binSkin(stage, pattern) {
  const xyz = [], rgb = [], color = new THREE.Color();
  const tri = (a, b, c, hex) => {
    color.setHex(hex);
    for (const p of [a, b, c]) { xyz.push(...p); rgb.push(color.r, color.g, color.b); }
  };
  const quad = (a,b,c,d,h) => { tri(a,b,c,h); tri(a,c,d,h); };
  const rows = 12, cols = 9, edge = [0x77766e,0x66594a,0x493729][stage];
  const p = (x,y,lift=0,back=false) => {
    const i = Math.min(2, Math.floor(x/3)), f = x/3-i, a = (i-1.5)*Math.PI/18, b = a+Math.PI/18;
    const r = back ? ARC.inner : 1 - .007*(y%2) + lift;
    return [r*((1-f)*Math.sin(a)+f*Math.sin(b))/(2*ARC.half), y/rows-.5,
      (r*((1-f)*Math.cos(a)+f*Math.cos(b))-ARC.zMin)/(ARC.zMax-ARC.zMin)-.5];
  };
  const inside = (x,y) => p(x,y,0,true);
  const noise = (x,y) => Math.abs(Math.sin(x*73.4+y*51.3+pattern*37.7)*43758)%1;
  const oxide = [0x95765a,0x885636,0x70432b,0x4e3326];
  for (let x=0;x<cols;x++) {
    // Sparse runoff clusters, including a plate with no long streaks.
    const distance = Math.abs(x - [1, 5, 8, 3, -5][pattern]);
    const run = distance === 0 ? [.78,.57,.89,.66,0][pattern]
      : distance === 1 ? .2 + .26*noise(x,23) : .27*noise(x,23)**3;
    for (let y=0;y<rows;y++) {
      const v = (y+.5)/rows, fleck = noise(x,y);
      const wear = Math.max(run-(1-v)*1.22, noise(x,19)**2*.41-v)
        + fleck*.21 - [2,.36,.21][stage];
      const zinc = [0xb6b6ac,0x9b9789,0x898071][stage];
      const metal = color.setHex(zinc).multiplyScalar(.9+.13*fleck).getHex();
      const rust = w => w>0 ? oxide[Math.min(3,Math.floor(w*5))] : metal;
      const a=p(x,y), b=p(x+1,y), c=p(x+1,y+1), d=p(x,y+1);
      tri(a,b,c,rust(wear-.045)); tri(a,c,d,rust(wear+.045));
      if (x===0) quad(a,d,inside(0,y+1),inside(0,y),edge);
      if (x===8) quad(b,inside(9,y),inside(9,y+1),c,edge);
    }
  }
  for (let x=0;x<9;x+=3) {
    quad(inside(x,0),inside(x,12),inside(x+3,12),inside(x+3,0),edge);
    quad(p(x,12),p(x+3,12),inside(x+3,12),inside(x,12),edge);
    quad(p(x,0),inside(x,0),inside(x+3,0),p(x+3,0),edge);
  }
  for (const y of [2,6,10]) {
    const tip=p(8.5,y,.016), corners=[p(8.23,y),p(8.5,y-.24),p(8.77,y),p(8.5,y+.24)];
    for(let i=0;i<4;i++) tri(corners[i],corners[(i+1)%4],tip,edge);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}
for (let stage=0;stage<3;stage++) for(let i=0;i<(stage?5:1);i++) {
  const geo='bin'+stage+i, panel=binSkin(stage,i);
  SHAPES.push({geo,base:geo,fill:.6,make:()=>panel});
}
// Blade-split cedar, dark at the soil line, with long sun-bleached fibres.
function ranchPost(style){
  const b=new Builder(),V=THREE.Vector3;
  const corners=[[-.38,-.5],[.36,-.5],[.5,-.34],[.5,.35],[.34,.5],[-.33,.5],[-.5,.31],[-.5,-.36]];
  const point=(i,y)=>new V(corners[i%8][0],y,corners[i%8][1]);
  for(let i=0;i<8;i++){
    const a=point(i,0),d=point(i+1,0),out=a.clone().add(d);
    const p=(u,y)=>a.clone().lerp(d,u).setY(y);
    const n=i%2?1:6;
    for(let k=0;k<n;k++){
      const l=k/n,r=(k+1)/n,t=.88+.21*Math.sin(17*k+style*5+i);
      const foot=x=>-.36+.044*Math.sin(x*13+style+i);
      b.quad(p(l,-.5),p(r,-.5),p(r,foot(r)),p(l,foot(l)),t*.49,out);
      b.quad(p(l,foot(l)),p(r,foot(r)),p(r,.5),p(l,.5),t,out);
    }
    if(n>1){
      const u=.25+.17*((i+style)%3);
      b.tri(p(u,.5),p(u+.085,.5),p(u+.042,.2-style*.047),.32,out);
      b.tri(p(.14,-.12),p(.21,.23),p(.24,-.02),.61,out);
    }
    for(const s of [-1,1])b.tri(point(i,s*.5),point(i+1,s*.5),new V(0,s*.5,0),s>0?1.22:.5,new V(0,s,0));
  }
  return b.geometry();
}
// Keep one physics piece per strand. Its end points remain at the post faces.
function ranchWire(style){
  const b=new Builder(),V=THREE.Vector3;
  const sag=x=>-(2.1+style*1.66)*(1-4*x*x);
  const path=Array.from({length:9},(_,i)=>new V(i/8-.5,sag(i/8-.5),0));
  // Build in metres so the barb angles survive the nonuniform wire scale.
  const line=(points,r,t)=>tube(b,points,{sides:4,radius:()=>r,tone:()=>t});
  const at=(x,y,z)=>new V(x*3.2,y*.022,z*.022);
  line(path.map(p=>at(p.x,p.y,0)),.011,1);
  for(let i=1;i<8;i++){
    const x=i/8-.5,y=sag(x),s=i%2?1:-1;
    line([at(x-.013,y-1.43,-s),at(x+.013,y+1.43,s)],.007,.82);
    line([at(x-.01,y+1.25,-s),at(x+.01,y-1.25,s)],.007,1.4);
  }
  return b.geometry().scale(1/3.2,1/.022,1/.022);
}
for(let i=0;i<3;i++)for(const [key,make] of [['cedar',ranchPost],['barbs',ranchWire]]){
  const geo=key+i;
  SHAPES.push({geo,base:geo,fill:key==='cedar'?.94:.8,make:()=>make(i)});
}
for(const s of WOOD_SHAPES)SHAPES.push({...s,base:s.geo});   // the old wood fence and gate (woodfence.js)
for(const s of STEEL_SHAPES)SHAPES.push({...s,base:s.geo});   // the steel fences and the retractable gate (chainfence.js)
// Rolled steel tank panels. Build the paint into the outer faces so it follows the
// metal when a panel tears free. Keep the original stave's edges and inside wall.
function tankPanel(stage, upper, pattern) {
  const pos = [], colors = [], tint = new THREE.Color();
  const tri = (a, b, c, hex) => {
    tint.setHex(hex);
    for (const p of [a, b, c]) { pos.push(...p); colors.push(tint.r, tint.g, tint.b); }
  };
  const { geometry, box } = STAVE_RING, { position, normal } = geometry.attributes;
  const vertex = (i) => [position.getX(i), position.getY(i), position.getZ(i)];
  for (let i = 0; i < position.count; i += 3) {
    if (normal.getZ(i) < 0.5) tri(vertex(i), vertex(i + 1), vertex(i + 2), [0x514f47, 0x4f4034, 0x34271f][stage]);
  }

  // Follow the three flat facets round the curve and the slight bulge at the waist.
  const point = (u, v, lift = 0) => {
    const i = Math.min(2, Math.floor(u * 3)), f = u * 3 - i, a = (i - 1.5) * Math.PI / 18, b = a + Math.PI / 18;
    const r = 1 + STAVE.bulge * (1 - Math.abs(2 * v - 1)) + lift;
    return [r * ((1 - f) * Math.sin(a) + f * Math.sin(b)) / (2 * box.max.x), v - 0.5,
      (r * ((1 - f) * Math.cos(a) + f * Math.cos(b)) - box.min.z) / (box.max.z - box.min.z) - 0.5];
  };
  const zinc = [0x9c9a8f, 0x969287, 0x8d8576][stage], baseCoat = [0x939187, 0x8d897f, 0x837b6d][stage];
  const rust = [0x8d7158, 0x765138, 0x623e29, 0x4e3627];
  // Runoff collects under the hoops and down one side of a riveted lap.
  const runs = [[.85,.29,.13,.08,.05,.08,.11,.14,.22], [.29,.17,.13,.21,.57,.42,.97,.28,.19], [.61,.42,.18,.17,.24,.11,.06,.05,.15]][pattern];
  const cols = 9;
  for (let x = 0; x < cols; x++) {
    const l = x / cols, r = (x + 1) / cols;
    const stain = runs[x], foot = runs[8 - x];
    const depth = stage === 1 ? stain * (upper ? .24 : .44) : stain * (upper ? .54 : .83);
    const base = stage === 1 ? .1 * foot : .29 * foot;
    const rows = [0, .5, 1];
    if (stage) for (const v of [base, 1 - depth, 1 - depth * .78, 1 - depth * .39]) {
      if (v > 0 && v < 1) rows.push(v);
    }
    rows.sort((a, b) => a - b);
    const paint = (v) => {
      const metal = upper ? zinc : baseCoat;
      if (!stage) return metal;
      const corrosion = Math.max(1 - (1 - v) / depth, 1 - v / base);
      if (corrosion < 0) return metal;
      return rust[corrosion < .22 ? 0 : corrosion < .61 ? 1 : corrosion < .88 ? 2 : 3];
    };
    // Merge consecutive runs of one colour on each flat face.
    let start = 0, prev;
    for (let i = 1; i <= rows.length; i++) {
      const v = rows[i - 1], color = i < rows.length ? paint((v + rows[i]) / 2) : null;
      if (v !== .5 && color === prev) continue;
      if (v > start) {
        // Jagged edges on the long runs of rust, leaving the rolled edges level.
        const drift = (h) => upper ? 0 : Math.min(h, 1 - h, Math.abs(h - .5)) * (x % 2 ? .35 : -.42);
        const a = point(l, start), b = point(r, start + drift(start)), c = point(r, v + drift(v)), d = point(l, v);
        tri(a, b, c, prev); tri(a, c, d, prev);
      }
      start = v; prev = color;
    }
  }
  for (const v of [.17, .5, .83]) {
    const u = .94, tip = point(u, v, .018), a = point(u - .044, v), b = point(u, v - .03);
    const c = point(u + .044, v), d = point(u, v + .03), head = [0x686760, 0x67422e, 0x4a3024][stage];
    tri(a, b, tip, head); tri(b, c, tip, head); tri(c, d, tip, head); tri(d, a, tip, head);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
for (let age = 0; age < 3; age++) for (const upper of [0, 1]) for (let pattern = 0; pattern < (age ? 3 : 1); pattern++) {
  const geo = 'tank' + age + upper + pattern, panel = tankPanel(age, upper, pattern);
  SHAPES.push({ geo, base: geo, fill: 0.6, make: () => panel });
}
// Three split boards per wall piece. The grain and rot travel with the boards as debris.
// The side-wall version keeps the long axis along z so collision boxes stay unchanged.
function barnBoards(style, side) {
  const pos = [], colors = [];
  const face = (a, b, c, d, tone) => {
    for (const p of [a,b,c,a,c,d]) {
      pos.push(...p);
      colors.push(tone, tone, tone);
    }
  };
  const flecks = style === 4;
  if (flecks) style = 1;
  const closed = style === 0;
  for (let i = 0; i < 3; i++) {
    const l = -.5 + i / 3 + .007, r = l + .319;
    const j = (i + style) % 3, tint = [.96,.72,1.09][j];
    const base = closed ? -.5 : -.5 + [[.01,.035,.005],[.09,.016,.041],[.02,.19,.058]][style - 1][i];
    const cut = closed ? 0 : [.021,.008,.044][j];
    const top = .5, split = l + [.083,.162,.217][j], foot = base + .056;
    const p = (x,y,z) => [x,y,z];
    for (const z of [-.5,.5]) {
      const a = (x,y) => p(z > 0 ? x : l + r - x, y,z);
      const toe = z > 0 ? base : base + cut, heel = z > 0 ? base + cut : base;
      const mid = z > 0 ? split : l + r - split;
      const edge = foot + (closed ? 0 : .065);
      const low = closed ? .89 : .49;
      face(a(l,toe),a(mid,base),a(mid,edge),a(l,foot),tint * low);
      face(a(mid,base),a(r,heel),a(r,foot),a(mid,edge),tint * low * .81);
      face(a(l,foot),a(mid,edge),a(mid,top),a(l,top),tint);
      face(a(mid,edge),a(r,foot),a(r,top),a(mid,top),tint * .86);
      // Ragged traces of old red oxide pinned to the timber, most of it worn away.
      if (flecks) {
        const start = [-.26,.11,-.05][i];
        for (const [u,v,h] of [[.031,start,.23],[.073,start-.036,.19],[.121,start+.07,.062],[.252,.24-i*.17,.135]]) {
          const x = l + u, w = .032;
          for (const point of [a(x,v),a(x+w,v+.03),a(x+w,v+h),a(x,v),a(x+w,v+h),a(x,v+h*.83)]) {
            point[2] *= 1.012;
            pos.push(...point); colors.push(.95,.46,.39);
          }
        }
      }
      // Narrow sun checks taper to a point.
      const h = edge + .11 + j * .054;
      for (const v of [a(mid,edge), a(mid+.024,edge), a(mid+.008,h)]) {
        v[2] *= 1.009;
        pos.push(...v); colors.push(.24,.24,.24);
      }
    }
    face(p(l,base,-.5),p(l,base,.5),p(l,top,.5),p(l,top,-.5),.46);
    face(p(r,base+cut,.5),p(r,base+cut,-.5),p(r,top,-.5),p(r,top,.5),.46);
    face(p(l,top,.5),p(r,top,.5),p(r,top,-.5),p(l,top,-.5),.63);
    face(p(l,base,-.5),p(split,base,-.5),p(split,base,.5),p(l,base,.5),.36);
    face(p(split,base,-.5),p(r,base+cut,-.5),p(r,base+cut,.5),p(split,base,.5),.36);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (side) g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
for (const side of [false,true]) for (const style of [0,1,2,3,4]) {
  const geo = (side ? 'barnSide' : 'barnEnd') + style, boards = barnBoards(style, side);
  SHAPES.push({ geo, base: geo, fill: 1, make: () => boards });
}
// Brick faces share one mesh per stack section and move with it in the wind.
function stackMasonry(rows, wide) {
  const box = new THREE.BoxGeometry().toNonIndexed().attributes.position, pos = [], colors = [];
  const base = new THREE.Color(0x945840);
  function block(x,y,z,w,h,d,hex) {
    const tint = new THREE.Color(hex).multiply(new THREE.Color().setRGB(1/base.r,1/base.g,1/base.b));
    for (let i=0;i<box.count;i++) {
      pos.push(x+w*box.getX(i), y+h*box.getY(i), z+d*box.getZ(i));
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  const palette = [0x924f38,0x834932,0x985b42,0x774638,0xa26146,0x87523e,0x975944];
  block(0,0,0,.944,1,.952,0x99846c);
  for(let j=0;j<rows;j++) {
    const y=(j+.5)/rows-.5;
    for(let face=0;face<4;face++) {
      const side=face%2, sign=face<2?1:-1, n=side?3:wide?3:2;
      const split=(j+side)%2;
      for(let i=0;i<n+split;i++) {
        let a=Math.max(0,(i-split*.5)/n), b=Math.min(1,(i+1-split*.5)/n);
        const key=17*i+11*j+23*face+rows;
        const chip=key%19===0;
        if(chip) b-=(b-a)*.29;
        const span=side ? .95:1, u=((a+b)/2-.5)*span, len=(b-a)*span-.015;
        const c=sign*(side ? .481:.484), col=palette[key%palette.length];
        if(side) block(c,y,u,.038,.89/rows,len,col);
        else block(u,y,c,len,.89/rows,.032,col);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}
for(const [geo,rows,wide] of [['brickFoot',17,true],['brickStack',24,false],['brickShort',6,true]]) {
  SHAPES.push({geo,base:geo,fill:1,make:()=>stackMasonry(rows,wide)});
}

// Split the face of the clapboard along a ragged paint line, keeping each board one piece.
function wornClapboard(style, side) {
  const box = new THREE.BoxGeometry().toNonIndexed(), pos = [], colors = [];
  const emit = (v, tint) => { pos.push(...v); colors.push(...tint); };
  const paint = [1,1,1], wood = [.57,.48,.39];
  for (let i=0;i<box.attributes.position.count;i++) {
    if (!box.attributes.normal.getZ(i)) emit(new THREE.Vector3().fromBufferAttribute(box.attributes.position,i).toArray(),paint);
  }
  for (const z of [-.5,.5]) {
    const line = i => {
      const x = i/10-.5, f = (i*17 + style*13 + i*i*3) % 29;
      return [x,-.49 + (f<13 ? .015 : .08+.32*(f-13)/16),z];
    };
    for(let i=0;i<10;i++) {
      const a=line(i), b=line(i+1);
      const band = (p,q,r,t,tint) => {
        for(const v of z>0 ? [p,q,r,p,r,t] : [p,r,q,p,t,r]) emit(v,tint);
      };
      band([a[0],-.5,z],[b[0],-.5,z],b,a,wood);
      band(a,b,[b[0],.5,z],[a[0],.5,z],paint);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(side) g.rotateY(Math.PI/2);
  g.computeVertexNormals();
  return g;
}
for(const side of [false,true]) for(let style=0;style<5;style++) {
  const geo = (side ? 'wornSide' : 'wornFront') + style;
  SHAPES.push({geo,base:geo,fill:1,make:()=>wornClapboard(style,side)});
}
// The storm tears off a sheet at a time. Each sheet shows three staggered courses
// of split shakes, with raised butt edges, broken corners and missing shingles.
function barnShakes(style) {
  const pos = [], col = [];
  const quad = (a,b,c,d,t) => {
    for (const p of [a,b,c,a,c,d]) { pos.push(...p); col.push(t,t,t); }
  };
  const backing = new THREE.BoxGeometry(1,.62,1).toNonIndexed().translate(0,-.19,0);
  pos.push(...backing.attributes.position.array);
  for (let i = 0; i < pos.length; i++) col.push(.31);
  const width = 7;
  for (let row = 0; row < 3; row++) {
    const stagger = (row + style) % 2 ? .5 : 0;
    for (let i = 0; i < width + stagger; i++) {
      const index = (i * 13 + row * 17 + style * 7) % 23;
      if (style > 1 && index < (style === 3 ? 4 : 2)) continue;
      const l = Math.max(0, i - stagger) / width - .496;
      const r = Math.min(width, i + 1 - stagger) / width - .504;
      const x = row / 3 - .5, end = x + .332 - (index % 4) * .006;
      const h = .7 + (index % 3) * .095, chip = index === 8 ? .092 : .009;
      const a = [x,.125,l], b = [x,.125,r], c = [end,h,r], d = [end-chip,h,l];
      const e = [end,.12,r], f = [end-chip,.12,l];
      const tone = [.85,1.18,.68,.98,1.36,.89,1.07][index % 7];
      quad(a,b,c,d,tone);
      quad(d,c,e,f,tone * .46);
      // Triangular sides of the raised lip.
      for (const p of [a,d,f,b,e,c]) { pos.push(...p); col.push(.43,.43,.43); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  return g;
}
for (let style = 0; style < 4; style++) {
  const geo = 'barnShake' + style, shakes = barnShakes(style);
  SHAPES.push({geo, base: geo, fill: 1, make: () => shakes});
}
// A segment of house, barn or cabin roof, about a metre square: four sheathing boards with two rows of shingles nailed on, all one
// piece, so they come away and tumble together. Local +x runs downhill, y out of the slope. The boards fill the lower
// 60% and show as bare wood underneath, at the torn edges and where a shingle is missing (style 3); the instance colour
// is the roof's, so the wood tones are given against it.
function roofingSegment(style) {
  const pos = [], col = [], WOOD = [2.5, 1.95, 1.2], TOP = 0.1;
  const quad = (a, b, c, d, k, wood) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(...(wood ? WOOD.map((w) => w * k) : [k, k, k])); } };
  for (let i = 0; i < 4; i++) {   // boards across the slope
    const x0 = i / 4 - 0.5, x1 = (i + 1) / 4 - 0.5, k = [0.9, 1.12, 0.78, 1][(i + style) % 4], y0 = -0.5, y1 = TOP;
    quad([x0, y0, -0.5], [x1, y0, -0.5], [x1, y0, 0.5], [x0, y0, 0.5], k, true);
    quad([x0, y1, -0.5], [x0, y1, 0.5], [x1, y1, 0.5], [x1, y1, -0.5], k * 0.45, true);
    quad([x0, y0, 0.5], [x1, y0, 0.5], [x1, y1, 0.5], [x0, y1, 0.5], k * 0.8, true);
    quad([x0, y0, -0.5], [x0, y1, -0.5], [x1, y1, -0.5], [x1, y0, -0.5], k * 0.8, true);
  }
  quad([-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, TOP, 0.5], [-0.5, TOP, -0.5], 0.7, true);
  quad([0.5, -0.5, -0.5], [0.5, TOP, -0.5], [0.5, TOP, 0.5], [0.5, -0.5, 0.5], 0.7, true);
  for (let row = 0; row < 2; row++) {
    const cuts = (row + style) % 2 ? [0, 0.2, 0.6, 1] : [0, 0.4, 0.8, 1];
    for (let i = 0; i < 3; i++) {
      const m = (i * 3 + row * 5 + style * 4) % 11;
      if (style === 3 && row === 1 && i === 1) continue;
      const l = cuts[i] - 0.5 + (i ? 0.008 : 0), r = cuts[i + 1] - 0.5 - (i < 2 ? 0.008 : 0), x = row / 2 - 0.5, end = x + 0.535 - (m % 4) * 0.008, h = 0.38 + (m % 3) * 0.05, low = TOP + 0.03;
      const a = [x, low, l], b = [x, low, r], c = [end, h, r], d = [end, h, l], e = [end, low, r], f = [end, low, l], k = [0.85, 1.18, 0.7, 0.98, 1.3, 0.89, 1.07][m % 7];
      quad(a, b, c, d, k); quad(d, c, e, f, k * 0.46);
      for (const p of [a, d, f, b, e, c]) { pos.push(...p); col.push(0.43, 0.43, 0.43); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
for (let style = 0; style < 4; style++) {
  const geo = 'roofing' + style, seg = roofingSegment(style);
  SHAPES.push({ geo, base: geo, fill: 1, make: () => seg });
}
// A strip of standing-seam tin or six rough-sawn roof boards. Local +x runs
// downhill. Vary the oxidised metal at the seams and along the lower edge.
function barnRoofStrip(tin, pattern) {
  const pos = [], col = [];
  const quad = (a,b,c,d,k) => {
    for (const p of [a,b,c,a,c,d]) { pos.push(...p); col.push(k,k,k); }
  };
  const n = tin ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const j = (i * 5 + pattern * 3) % 11;
    const l = i/n - .5 + (tin ? 0 : .004), r = (i+1)/n - .5 - (tin ? 0 : .004);
    const x = .5 - (tin ? 0 : [0,.012,.005,.026,.01][j%5]);
    const y = tin ? .12 : .42 + (j%3)*.06, k = [.84,1.05,.72,.96,1.14][j%5];
    const a = [-.5,y,l], b = [-.5,y,r], c = [x,y,r], d = [x,y,l];
    const e = [-.5,-.5,l], f = [-.5,-.5,r], g = [x,-.5,r], h = [x,-.5,l];
    if (tin) {
      const u = [.39 - (j%4)*.06,y,l], w = [.48 - (j%5)*.036,y,r];
      quad(a,b,w,u,k);
      const stain = .25 + .095*(j%6);
      for (const p of [u,w,c,u,c,d]) {
        pos.push(...p); col.push(k*.88,k*stain,k*stain*.74);
      }
      const top = [-.5,.82,l+.008], end = [x,.82,l+.008];
      quad([-.5,y,l],top,end,[x,y,l],.58);
      quad(top,[-.5,y,l+.016],[x,y,l+.016],end,1.21);
    } else quad(a,b,c,d,k);
    quad(d,c,g,h,.58); quad(e,f,b,a,.57); quad(e,h,g,f,.7);
    if (!tin) { quad(a,d,h,e,.49); quad(b,f,g,c,.49); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  return g;
}
for (const tin of [false,true]) for (let i = 0; i < 2; i++) {
  const geo = (tin ? 'barnTin' : 'barnPlanks') + i, panel = barnRoofStrip(tin,i);
  SHAPES.push({geo,base:geo,fill: .86,make: () => panel});
}
// Fracture a block along oblique planes. Intersecting the same planes for
// every face keeps chipped corners closed, even on a loose tumbling rock.
function chimneyStone(seed) {
  let state = 19317 + 7103*seed;
  const rand = () => (state = state*16807 % 2147483647)/2147483647;
  const jitter = width => (rand()-.5)*width;
  const planes = [], pos = [], color = [];
  const plane = (v,d) => {
    const normal = new THREE.Vector3(...v);
    planes.push({d:d/normal.length(), n:normal.normalize()});
  };
  // Six uneven bedding and split faces, with independent edge fractures.
  for(let i=0;i<3;i++)for(const sign of [-1,1]){
    const v = [jitter(.18),jitter(.12),jitter(.18)];
    v[i] = sign;
    plane(v,.49+jitter(.024));
    for(let j=i+1;j<3;j++)for(const other of [-1,1]){
      const edge = [0,0,0], slope = .54+rand()*.89;
      edge[i] = sign;
      edge[j] = other*slope;
      edge[3-i-j] = jitter(.31);
      plane(edge,.5*(1+slope)-(.061+rand()*(seed%2?.256:.153))*Math.min(1,slope));
    }
  }
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
    if(rand()<.8)plane([x,y,z],.99+rand()*.29);
  }
  for(const face of planes){
    const {n,d} = face;
    const u = new THREE.Vector3(Math.abs(n.x)<.8?1:0,Math.abs(n.x)<.8?0:1,0).cross(n).normalize();
    const v = n.clone().cross(u);
    let poly = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
      n.clone().multiplyScalar(d).addScaledVector(u,a).addScaledVector(v,b));
    for(const cut of planes){
      if(cut===face || !poly.length)continue;
      const next = [];
      for(let i=0;i<poly.length;i++){
        const a=poly[i], b=poly[(i+1)%poly.length];
        const da=cut.n.dot(a)-cut.d, db=cut.n.dot(b)-cut.d;
        if(da<=0)next.push(a);
        if((da>0)!==(db>0))next.push(a.clone().lerp(b,da/(da-db)));
      }
      poly=next;
    }
    // Muted mineral variation across the flat faces, darker at the bed joint.
    const tone = .98+jitter(.22), warm = jitter(.066);
    for(let i=2;i<poly.length;i++)for(const p of [poly[0],poly[i-1],poly[i]]){
      const t = tone*(.92+.17*p.y+.046*Math.sin(p.x*12+p.z*6+seed));
      pos.push(p.x,p.y,p.z);
      color.push(t+warm,t,t-warm);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  g.computeVertexNormals();
  return g;
}
export const FIELDSTONES = Array.from({length:7},(_,i)=>{
  const geo='fieldstone'+i, stone=chimneyStone(i);
  SHAPES.push({geo,base:geo,fill:.86,make:()=>stone});
  return geo;
});

// Cabin timbers have a peeled outer surface and lighter end grain. Keep
// the rings on the actual log so they stay attached when a course lifts.
function peeledLog(style){
  const pos=[], color=[];
  function tri(a,b,c,t){
    for(const [x,y,z] of [a,b,c]){
      pos.push(x,y,z);
      color.push(t,t,t);
    }
  }
  const point=(i,y,r=1)=>{
    const angle=i*Math.PI/4;
    return [Math.sin(angle)*r,y,Math.cos(angle)*r];
  };
  for(let i=0;i<8;i++){
    const t = .97+.11*Math.sin(4*i+style*7);
    const a=point(i,-.5), b=point(i+1,-.5), c=point(i+1,.5), d=point(i,.5);
    tri(a,b,c,t);
    tri(a,c,d,t*.955);
    const strip=(u,y)=>[1.005*(a[0]+u*(b[0]-a[0])),y,1.005*(a[2]+u*(b[2]-a[2]))];
    const u=.36+.22*Math.cos(11*i+style), v=.22*Math.sin(7*i+style);
    tri(strip(u,v-.24),strip(u+.08,v),strip(u-.012,v+.23),t*.56);
    tri(strip(.74,-.5),strip(.89,-.5),strip(.68,v+.15),t*1.25);
    for(const s of [-1,1]){
      const y=.5*s, j=s===1?i:i+1, k=s===1?i+1:i;
      let r=1;
      for(const [inner,tone] of [[.82,.77],[.56,1.83],[.45,1.23]]){
        tri(point(j,y,r),point(k,y,r),point(k,y,inner),tone);
        tri(point(k,y,inner),point(j,y,inner),point(j,y,r),tone);
        r=inner;
      }
      tri(point(j,y,r),point(k,y,r),[0,y,0],1.6);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  g.computeVertexNormals();
  return g;
}
for(let i=0;i<3;i++){
  const geo='peeledLog'+i, log=peeledLog(i);
  SHAPES.push({geo,base:geo,fill:.785,round:true,make:()=>log});
}
const arr3 = (v) => (v.isVector3 ? v : new THREE.Vector3(...v));
const _e = new THREE.Euler();
// Move piece definitions into world space with a matrix (position + rotation).
export function placeDefs(defs, matrix) {
  const mp = new THREE.Vector3(), mq = new THREE.Quaternion(), ms = new THREE.Vector3();
  matrix.decompose(mp, mq, ms);
  for (const d of defs) {
    const q = d.quat || new THREE.Quaternion().setFromEuler(_e.set(...(d.rot || [0, 0, 0])));
    d.quat = mq.clone().multiply(q);
    d.pos = arr3(d.pos).clone().applyMatrix4(matrix);
    if (d.n) d.n = arr3(d.n).clone().applyQuaternion(mq);
    delete d.rot;
  }
  return defs;
}

export function createDestruction(ctx) {
  const { scene } = ctx;
  const structures = [], all = [], active = [], events = [];
  const GEO = SHAPES.map((s) => s.make());   // pc.g indexes these (0 is always the box)
  const mat = new THREE.MeshLambertMaterial({ flatShading: true });
  const painted = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  const clear = new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: 0.2, depthWrite: false });   // window glass you can see through (a shape marked clear)
  let meshes = [], built = false;
  let now = 0;
  const tune = { ...TUNE_DEFAULTS };
  const show = { stress: false, support: false, hitboxes: false, arrows: false };   // debug views
  // wind, refreshed each frame
  let Q = 1, Sv = 6, Rin = 3, Rmax = 7, wH = 3, wB = 0, F = 0, D = 0, PQ = 0;   // wB: ground height under the storm
  const U = new THREE.Vector3(), IN = new THREE.Vector3(), _ax = { x: 0, z: 0 };

  // scratch
  const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
  const _m4 = new THREE.Matrix4(), _sc = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
  const _rn = new THREE.Vector3(), _ir = new THREE.Vector3(), _t = new THREE.Vector3(), _rt = new THREE.Vector3(), _it = new THREE.Vector3(), _x = new THREE.Vector3();
  const CORN = Array.from({ length: 8 }, () => new THREE.Vector3());
  const BOX_EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---------- building ----------
  function body(pc) {
    const d = pc.dims, K = pc.kind;
    pc.he.copy(d).multiplyScalar(0.5);
    if (!pc.mass) pc.mass = d.x * d.y * d.z * K.dens * SHAPES[pc.g].fill;
    const m = pc.mass, a = Math.max(d.x, 0.15), b = Math.max(d.y, 0.15), c = Math.max(d.z, 0.15);
    pc.im = 1 / m;
    pc.iI.set(12 / (m * (b * b + c * c)), 12 / (m * (a * a + c * c)), 12 / (m * (a * a + b * b)));
    const s = [d.x, d.y, d.z].sort((p, q) => q - p);
    pc.c = clamp(0.35 * s[0] * s[1] / m, 0.15, 2.5);           // how strongly the air drags it
    pc.lift = Math.max(Math.min(6, pc.str * 0.5), m * 0.5);     // wind load needed to pick it up off the ground
    pc.bigDim = s[0];
  }
  function newPiece(o) {
    const pc = {
      S: null, i: 0, g: 0, kind: KINDS.loose, color: new THREE.Color(), size: new THREE.Vector3(), dims: new THREE.Vector3(), he: new THREE.Vector3(),
      p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), iI: new THREE.Vector3(),
      n: null, str: 1, mass: 0, gain: 0, unit: false, ground: false, sup: [], req: [], need: 1, covers: [], covTotal: 0, covLeft: 0,
      state: 0, dmg: 0, ratio: 0, rat: 0, since: 0, sleep: false, slT: 0, restT: 0, life: rr(10, 16), fade: 0, cool: 0, gained: false, chunk: false, capped: false,
      oa: 0, or: 0, ot: 0, ol: 1, otop: 1, os: 1, oy: 0, spin: new THREE.Vector3(), absorb: false,
      dT: 0, dD: 1, axis: new THREE.Vector3(), tip: new THREE.Vector3(), slot: -1,
      ...o,
    };
    return pc;
  }

  // Add one structure: piece definitions (structures.js) and where it stands.
  function add(defs, matrix, opt = {}) {
    placeDefs(defs, matrix || new THREE.Matrix4());
    const S = { pieces: [], center: new THREE.Vector3(), radius: 0, total: 0, lost: 0, done: false, units: !!opt.units, unitType: opt.unitType || opt.name, attached: 0, lastBreak: -99, check: false, near: false, name: opt.name || '' };
    const byName = new Map(), byGrp = new Map();
    defs.forEach((d, i) => {
      if (d.name) byName.set(d.name, i);
      for (const g of [].concat(d.grp || [])) { if (!byGrp.has(g)) byGrp.set(g, []); byGrp.get(g).push(i); }
    });
    const refs = (list, self) => {
      const out = new Set();
      for (const r of list || []) {
        if (byName.has(r)) out.add(byName.get(r));
        else for (const i of byGrp.get(r) || []) out.add(i);
      }
      out.delete(self);
      return [...out];
    };
    defs.forEach((d, i) => {
      const K = KINDS[d.kind];
      if (!K) throw new Error('unknown piece kind ' + d.kind);
      const g = shapeIndex(d.geo), size = arr3(d.size).clone();
      const slack = K.loose && Math.abs(Math.sin(i * 12.9898 + d.pos.x * 7.13 + d.pos.z * 3.77) * 43758.5453) % 1 < K.loose;   // a few of them are barely nailed down
      const pc = newPiece({
        S, i, g, kind: K, color: new THREE.Color(d.hex), size,
        dims: SHAPES[g].round ? new THREE.Vector3(size.x * 2, size.y, size.z * 2) : size.clone(),
        p: d.pos.clone(), q: d.quat.clone(), n: d.n || null, str: d.str ?? (slack ? K.looseStr : K.str),
        unit: !!d.unit, ground: !!d.ground, gain: d.gain, salvage: d.salvage || 0, planked: !!d.planked, scrap: !!d.scrap, loose: d.loose, free: !!d.free, holds: d.holds ?? K.holds ?? 0,
      });
      pc.sup = refs(d.sup, i); pc.req = refs(d.req, i);
      pc.need = Math.min(d.need || 1, pc.sup.length);
      const cov = refs(d.cov, i);
      pc.covTotal = pc.covLeft = cov.length;
      pc._cov = cov;
      body(pc);
      S.pieces.push(pc);
      all.push(pc);
    });
    let massSum = 0;
    for (const pc of S.pieces) {
      for (const c of pc._cov) S.pieces[c].covers.push(pc.i);
      delete pc._cov;
      if (pc.str !== Infinity) massSum += pc.mass;
      S.center.add(pc.p);
    }
    S.total = massSum;
    S.breakN = S.pieces.filter((pc) => pc.str !== Infinity).length; S.brokenN = 0;   // pieces that can come off, and how many have
    S.skinN = S.pieces.filter((pc) => pc.str !== Infinity && !isFrame(pc)).length; S.swept = 0; S.nibbled = 0;   // its boards, roof and trim; how many the wind has taken this visit, and ever
    const sheets = S.pieces.filter((pc) => pc.scrap), odd = (pc) => Math.abs(Math.sin(pc.i * 78.233 + S.center.x * 1.7 + S.center.z * 2.3) * 43758.5453) % 1;
    sheets.sort((a, b) => odd(a) - odd(b)).slice(0, Math.round(sheets.length * WIND_STRIP.tin.keep)).forEach((pc) => { pc.firm = true; });   // (the ones a small storm leaves)
    S.attached = S.pieces.length;
    S.center.divideScalar(S.pieces.length);
    for (const pc of S.pieces) {
      if (pc.gain === undefined) pc.gain = pc.str === Infinity ? 0 : (opt.gain || 0) * pc.mass / massSum;
      S.radius = Math.max(S.radius, Math.hypot(pc.p.x - S.center.x, pc.p.z - S.center.z) + pc.bigDim / 2);
    }
    S.salvSrc = 0; S.salvN = 0; S.planks = 0; S.plankMax = defs.planks ?? opt.planks ?? PLANKS_MAX;
    S.roof = defs.roofPlanks ? { src: 0, n: 0, out: 0, max: defs.roofPlanks } : null;   // a log cabin's roof gives planks, apart from its logs
    S.salvType = opt.salvType || 'plank';   // what its wood comes away as (log cabins give logs)
    S.dust = COLLAPSE_DUST[S.name] || COLLAPSE_DUST.other;   // how dusty it is as it comes down
    S.wreckAt = opt.wreckAt || 0.75;   // how much of it must be gone before it's announced as wrecked
    S.top = 0;
    for (const pc of S.pieces) S.top = Math.max(S.top, pc.p.y + pc.bigDim / 2);
    S.tall = !!opt.tall;   // silos and water towers topple as one, away from the storm
    // opt.whole: the piece that has to be in place for the storm to carry the structure off whole (main.js decides when)
    S.keyPc = opt.whole && byName.has(opt.whole) ? S.pieces[byName.get(opt.whole)] : null;
    S.origin = opt.origin ? opt.origin.clone() : S.center.clone().setY(0);
    S.yaw = matrix ? Math.atan2(matrix.elements[8], matrix.elements[10]) : 0;   // (the World Builder rebuilds a structure facing the same way)
    S.style = opt.style || '';
    S.calm = false;   // set by main.js: the wind leaves it standing (it's about to be lifted whole)
    for (const pc of S.pieces) { if (pc.planked && S.roof) S.roof.src += pc.salvage; else S.salvSrc += pc.salvage + crumbleBits(pc); }
    structures.push(S);
    if (built) finalize();
    return S;
  }

  // Rebuild the shared instance buffers once per set of map additions.
  function batch(fn) {
    const rebuild = built, count = structures.length;
    built = false;
    try { fn(); }
    finally {
      built = rebuild;
      if (rebuild && structures.length !== count) finalize();
    }
  }

  // Remove every structure and piece (the world is about to be rebuilt).
  function reset() {
    for (const M of meshes) { scene.remove(M); M.dispose(); }
    meshes = []; built = false;
    structures.length = all.length = active.length = events.length = 0;
    for (const P of [sp, pp, kp]) { P.t.fill(9); P.alive = 1; }
  }
  // Remove all loose debris (and pieces about to fall).
  function clearDebris() {
    for (const pc of active) remove(pc);
    active.length = 0;
    for (const P of [sp, pp, kp]) { P.t.fill(9); P.alive = 1; }
  }
  // Something heavy landed at `pos`: tear off attached pieces within `radius` weaker than `load` (as wind load).
  function blast(pos, radius, load) {
    let n = 0;
    for (const S of structures) {
      if (!S.attached || S.center.distanceTo(pos) > radius + S.radius) continue;
      for (const pc of S.pieces) {
        if (pc.state !== 0 || pc.str === Infinity) continue;
        const d = pc.p.distanceTo(pos);
        if (d > radius || pc.str * tune.strength > load * (1 - 0.5 * d / radius)) continue;
        snap(pc, now);
        pc.v.add(_v.copy(pc.p).sub(pos).setY(0).normalize().multiplyScalar(6).setY(4));
        S.check = true;
        n++;
      }
    }
    return n;
  }

  // furniture (kind 'furniture') is out of reach until something of what's round it, its `cov`, has come off
  const shutIn = (pc) => pc.kind.name === 'furniture' && pc.covLeft === pc.covTotal;

  // ---------- impacts ----------
  // Is `pos` (a ball of radius r) touching a piece that's still standing? Returns that piece, or null.
  const _lp = new THREE.Vector3();
  function blocks(pos, r, skip = null) {
    for (const S of structures) {
      if (!S.attached || S === skip || pos.y - r > S.top) continue;
      const dx = S.center.x - pos.x, dz = S.center.z - pos.z, R = S.radius + r;
      if (dx * dx + dz * dz > R * R) continue;
      for (const pc of S.pieces) {
        if (pc.state !== 0) continue;
        const e = pc.bigDim * 0.9 + r;   // (covers the box however it's turned)
        if (Math.abs(pc.p.x - pos.x) > e || Math.abs(pc.p.z - pos.z) > e || Math.abs(pc.p.y - pos.y) > e) continue;
        // into the piece's own frame, then the nearest point of its box
        _lp.copy(pos).sub(pc.p).applyQuaternion(_qi.copy(pc.q).invert());
        const ex = Math.max(Math.abs(_lp.x) - pc.he.x, 0), ey = Math.max(Math.abs(_lp.y) - pc.he.y, 0), ez = Math.max(Math.abs(_lp.z) - pc.he.z, 0);
        if (ex * ex + ey * ey + ez * ez < r * r) return pc;
      }
    }
    return null;
  }
  // Something hit at `pos` going along `dir` with `load` (impactK x weight x speed): pieces within radius R take it all,
  // pieces a bit further a share. A piece breaks if the load beats its strength; a near miss loosens it.
  // Lost supports bring the rest down through the usual support check. Returns { n broken, load they took, hit load }.
  // hurled: a barn or a farmhouse sheds some boards and stands (STURDY in config.js).
  // hurled: true for Hurl; a number for an explosion, that many times as hard as the biggest hurl (TNT in config.js)
  function hit(pos, dir, load, R, mat = 'wood', skip = null, hurled = false) {
    let n = 0, sum = 0;
    const far = R * PHYS.near;
    for (const S of structures) {
      if (!S.attached || S === skip) continue;
      const dx = S.center.x - pos.x, dz = S.center.z - pos.z, RR = S.radius + far;
      if (dx * dx + dz * dz > RR * RR) continue;
      const power = +hurled || 1, sturdy = hurled && STURDY.names.includes(S.name), tough = STURDY.own[S.name] || STURDY, near = [];
      for (const pc of S.pieces) {
        if (pc.state !== 0 || pc.str === Infinity || ctx.level() < pc.holds || shutIn(pc)) continue;
        const d = Math.max(0, pc.p.distanceTo(pos) - pc.bigDim * 0.35);
        if (d > far) continue;
        if (sturdy) { near.push([d, pc]); continue; }
        const L = load * (d <= R ? 1 : PHYS.nearShare * (1 - (d - R) / (far - R)));
        const s = pc.str * tune.strength;
        if (L > s) {
          snap(pc, now);
          const push = Math.min(14, 2 + L / (0.6 + pc.mass));
          pc.v.addScaledVector(power > 1 ? _v3.copy(pc.p).sub(pos).setY(0).normalize() : dir, push).add(_v.set(0, Math.min(6, push * 0.4), 0));   // (an explosion throws it outward)
          pc.w.add(_v.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(push * 0.5));
          S.check = true;
          n++; sum += L;
        } else if (L > 0.2 * s) {   // not enough on its own, but hits add up: shaken loose, then knocked off
          pc.dmg += 0.5 * L / s;
          pc.rat = Math.max(pc.rat, Math.min(1, pc.dmg));
          if (pc.dmg >= 1) { snap(pc, now); S.check = true; n++; sum += L; }
        }
      }
      if (near.length) {
        const most = Math.round(power * Math.min(tough.most, Math.round(load / power * tough.boards)));
        let boards = most, bits = most;
        for (const [d, pc] of near.sort((a, b) => a[0] - b[0])) {
          if (pc.state !== 0) continue;
          const L = load * (d <= R ? 1 : PHYS.nearShare * (1 - (d - R) / (far - R))), s = pc.str * tune.strength;
          const frame = pc.kind.role === 'frame' || pc.kind.name === 'rafter' || pc.kind.name === 'ridge';
          let off = L > s && !frame && (pc.salvage ? boards-- > 0 : bits-- > 0);
          if (!off) { pc.worn = (pc.worn || 0) + Math.min(tough.limit * power, tough.share * L / s); off = pc.worn >= 1; }
          if (!off) continue;
          snap(pc, now);
          const push = Math.min(14, 2 + L / (0.6 + pc.mass));
          pc.v.addScaledVector(power > 1 ? _v3.copy(pc.p).sub(pos).setY(0).normalize() : dir, push).add(_v.set(0, Math.min(6, push * 0.4), 0));   // (an explosion throws it outward)
          pc.w.add(_v.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(push * 0.5));
          S.check = true;
          n++; sum += L;
        }
      }
    }
    if (load > 0.3) {
      burst(mat, pos, Math.min(4, load * 0.3), _c2.setHex(mat === 'metal' ? 0x6e6a64 : 0x8a7866));
      if (mat === 'metal') { if (load > 6) crunch(Math.min(1, load / 16)); else clang(Math.min(1, 0.3 + load / 8)); }
      else sound('wood', Math.min(1, 0.4 + load / 10));
    }
    return { n, load: sum, hit: load };
  }
  // A loose piece flying fast enough slams into whatever stands in its way (a few checks a frame at most).
  let chainLeft = 0;
  function chainHit(pc) {
    chainLeft--;
    const r = Math.min(0.8, pc.bigDim * 0.3);
    if (!blocks(pc.p, r, pc.S)) return;
    const speed = pc.v.length();
    const res = hit(pc.p, _v2.copy(pc.v).divideScalar(speed), PHYS.impactK * PHYS.impactMult * PHYS.chain.mult * pc.mass * speed, 0.4 + r, pc.kind.mat, pc.S);
    if (ctx.impact) ctx.impact(pc.p, res);
    pc.v.multiplyScalar(0.35);   // it spent itself on the hit
  }
  // Loose bits shaken off something that isn't a structure (a tractor's exhaust, a trailer's door): free pieces
  // that blow about, get caught and absorbed like the rest. defs: { geo: 'box' | 'cyl8', hex, pos, quat, scale, kind, v, gain }.
  function debris(list) {
    let n = 0;
    for (const d of list) {
      const g = d.geo === 'box' ? 0 : 1, M = meshes[g];
      if (!M || !M.userData.spare.length) continue;
      const size = d.scale.clone(), K = KINDS[d.kind] || KINDS.vpart;
      const pc = newPiece({ kind: K, g, color: new THREE.Color(d.hex), size, dims: g ? new THREE.Vector3(size.x * 2, size.y, size.z * 2) : size.clone(),
        p: d.pos.clone(), q: d.quat.clone(), str: K.str, gain: d.gain || 0, chunk: true, state: 2, since: now, cool: 0.2,
        v: (d.v || new THREE.Vector3()).clone().add(_v.set(rr(-1, 1), rr(1.5, 3), rr(-1, 1))), w: new THREE.Vector3(rr(-5, 5), rr(-5, 5), rr(-5, 5)) });
      body(pc);
      pc.slot = M.userData.spare.pop();
      M.setColorAt(pc.slot, pc.color);
      M.instanceColor.needsUpdate = true;
      active.push(pc);
      draw(pc);
      burst(K.mat, pc.p, pc.mass, pc.color, pc.S?.dust.piece);
      sound(K.snd, 0.6);
      n++;
    }
    return n;
  }
  // Still standing as built: its key piece is in place and nothing is on the way down.
  function intact(S) {
    return !!S.keyPc && !S.done && S.keyPc.state === 0 && !S.pieces.some((pc) => pc.state === 1);
  }
  // Take what's still standing off the map in one go, for main.js to carry as a single object.
  // Returns its parts (relative to `pivot`, in main.js's bake format) and the growth they were still worth.
  function takeWhole(S, pivot) {
    const parts = [];
    let gain = 0;
    for (const pc of S.pieces) {
      if (pc.state !== 0 || pc.str === Infinity) continue;   // footings stay in the ground
      parts.push({ geo: SHAPES[pc.g].base, color: pc.color.clone(), pos: pc.p.clone().sub(pivot), quat: pc.q.clone(), scale: pc.size.clone() });
      if (!pc.gained) { pc.gained = true; gain += pc.gain || 0; }
      S.attached--;
      remove(pc);
    }
    S.done = true;   // main.js counts it once it's caught
    return { parts, gain };
  }
  // effects for things outside the structures (main.js): 'sparks', 'splinters', 'dust', 'clang', 'crunch', 'crash'
  function fx(kind, pos, v = 1, color) {
    if (kind === 'sparks') sparks(pos, Math.round(v));
    else if (kind === 'splinters') splinters(pos, Math.round(v), color || _c2.setHex(0x8a7866));
    else if (kind === 'dust') puff(pos, Math.round(v), 1, 1);
    else if (kind === 'clang') clang(v);
    else if (kind === 'crunch') crunch(v);
    else if (kind === 'shot') gunshot(v);
    else if (kind === 'crash') crash();
    else if (kind === 'boom') boom(v);
    else if (kind === 'splash') {   // white water thrown up, and a little spray hanging over it
      _v3.copy(pos);
      splinters(_v3, Math.round(4 + v * 5), _c2.setHex(0xe6eef0));
      puff(_v3, Math.round(2 + v * 2), 0.6 + v * 0.3, 0.5 + v * 0.3, 0xe8eef0);
      splash(Math.min(1, 0.25 + v * 0.25));
    } else if (kind === 'mist') puff(pos, Math.round(v), 1.2, 1.5, color ?? 0xdfe8ec);
  }

  // Once everything is added: an instanced mesh for each shape, holding every piece, with spares for chunks.
  // Running it again (after spawning more) rebuilds the meshes, keeping loose pieces where they are.
  function finalize() {
    for (const M of meshes) { scene.remove(M); M.dispose(); }
    const live = all.filter((pc) => pc.state !== 4);
    for (const pc of active) if (pc.chunk && pc.state !== 4) live.push(pc);
    const counts = SHAPES.map(() => 0);
    for (const pc of live) counts[pc.g]++;
    meshes = GEO.map((geo, g) => {
      const cap = geo.attributes.color ? Math.max(1, counts[g]) : counts[g] + (g ? 48 : 320);
      const M = new THREE.InstancedMesh(geo, SHAPES[g].clear ? clear : geo.attributes.color ? painted : mat, cap);
      M.castShadow = M.receiveShadow = !SHAPES[g].clear;
      M.frustumCulled = false;
      M.visible = SHAPES[g].indoors ? counts[g] > 0 && structures.some((S) => S.open && S.pieces.some((pc) => pc.g === g)) : counts[g] > 0 || !geo.attributes.color;   // (a painted shape with nothing on the map built from it isn't drawn, nor what's shut in a building with no hole in it yet)
      M.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      M.userData = { spare: [], dirty: true, next: 0 };
      for (let i = cap - 1; i >= counts[g]; i--) { M.setMatrixAt(i, ZERO_M); M.setColorAt(i, _c.set(0xffffff)); M.userData.spare.push(i); }
      scene.add(M);
      return M;
    });
    for (const pc of live) {
      const M = meshes[pc.g];
      pc.slot = M.userData.next++;
      M.setColorAt(pc.slot, pc.color);
      draw(pc, pc.p, pc.q, pc.state === 3 && pc.absorb ? 0.001 : 1);
    }
    built = true;
  }

  // ---------- drawing ----------
  function draw(pc, pos = pc.p, quat = pc.q, k = 1) {
    _sc.copy(pc.size).multiplyScalar(k);
    _m4.compose(pos, quat, _sc);
    const M = meshes[pc.g];
    M.setMatrixAt(pc.slot, _m4);
    M.userData.dirty = true;
  }
  function jitter(pc, t) {
    const a = (0.006 + 0.035 * pc.rat) / (1 + pc.mass * 0.25), i = pc.i * 1.7;
    _q.setFromEuler(_e.set(Math.sin(t * 37 + i) * a, Math.sin(t * 29 + i) * a * 0.5, Math.cos(t * 33 + i) * a));
    draw(pc, pc.p, _q2.copy(pc.q).multiply(_q));
  }
  function remove(pc) {
    if (pc.state === 4) return;
    pc.state = 4;
    const M = meshes[pc.g];
    M.setMatrixAt(pc.slot, ZERO_M);
    M.userData.dirty = true;
    M.userData.spare.push(pc.slot);
  }

  // ---------- wind ----------
  // Pull toward the funnel, swirl around it, lift up; strongest inside Rin, gone by Rmax.
  function windAt(p) {
    ctx.axisAt(clamp((p.y - wB) / wH, 0, 1), now, _ax);
    const dx = p.x - _ax.x, dz = p.z - _ax.z, d = Math.hypot(dx, dz) + 1e-4;
    D = d;
    IN.set(-dx / d, 0, -dz / d);
    if (d >= Rmax) { F = 0; PQ = 0; U.set(0, 0, 0); return 0; }
    const f = d < Rin ? 1 : 1 - smooth(d, Rin, Rmax);
    const va = clamp(1 - Math.max(0, p.y - wB - wH) / (2 * wH + 10), 0.4, 1);   // a short dust devil reaches a roof, just less
    F = f * va;
    const core = 1 - smooth(d, Rin * 0.6, Rin * 1.4), s = Sv * F * tune.wind, sw = s * tune.swirl, pl = 0.55 * s * tune.pull;
    U.set(-dz / d * sw + IN.x * pl, (0.15 + 0.7 * core) * s * tune.lift, dx / d * sw + IN.z * pl);
    PQ = Q * F * F * tune.wind * tune.wind;
    return F;
  }

  // ---------- attached pieces: stress ----------
  // The wind's limits by storm size (WIND_STRIP in config.js). isFrame: posts, beams, rafters, the ridge. mayStrip: has this visit any left to take?
  const isFrame = (pc) => pc.kind.role === 'frame' || pc.kind.name === 'rafter' || pc.kind.name === 'ridge';
  function mayStrip(S, L) {
    if (S.units) return true;
    if (L < 1) return S.nibbled < WIND_STRIP.devil;
    const share = WIND_STRIP.swoop[Math.min(WIND_STRIP.swoop.length, Math.floor(L)) - 1];
    return share >= 1 || S.swept < share * S.skinN;
  }
  // would anything still standing come down without it?
  const holdsUp = (pc) => pc.S.pieces.some((o) => o.state === 0 && o !== pc && (o.req.includes(pc.i) || o.sup.includes(pc.i) && o.sup.reduce((n, i) => n + (i !== pc.i && pc.S.pieces[i].state === 0), 0) < o.need));
  function stress(S, dt, t) {
    let hint = false;
    const go = ctx.started();
    const L = ctx.level(), whole = S.units || WIND_STRIP.swoop[Math.floor(L) - 1] >= 1 || L >= WIND_STRIP.swoop.length;
    for (const pc of S.pieces) {
      if (pc.state !== 0 || pc.str === Infinity || shutIn(pc)) continue;
      if (windAt(pc.p) <= 0) {
        pc.ratio = 0;
        pc.dmg = Math.max(0, pc.dmg - dt * 0.15);
        if (pc.rat) { pc.rat = 0; draw(pc); }
        continue;
      }
      const expo = pc.covTotal ? 0.3 + 0.7 * (1 - pc.covLeft / pc.covTotal) : 1;
      let face = 0.8;
      if (pc.n && pc.kind.face === 'wall') face = 0.4 + 0.6 * Math.max(0, pc.n.x * IN.x + pc.n.z * IN.z);
      else if (pc.n && pc.kind.face === 'roof') face = 0.6 + 0.4 * Math.max(0, (pc.n.x * IN.x + pc.n.z * IN.z) / Math.max(0.3, Math.hypot(pc.n.x, pc.n.z)));
      if (D < Rin) face = Math.max(face, 0.9);   // inside the funnel the wind comes from every side
      let ratio = PQ * expo * face / (pc.str * tune.strength);
      if (ctx.level() < pc.holds || pc.firm && L < WIND_STRIP.tin.below) ratio = Math.min(ratio, 0.9);   // (it rattles, but it's fast)
      else if (ratio > 0.9 && !pc.free && (!mayStrip(S, L) || !S.units && L < WIND_STRIP.frameFrom && isFrame(pc))) ratio = 0.9;   // (free: any storm may take it, however much of the building it has had)
      pc.ratio = ratio;
      if (go && ratio > 1) {
        pc.dmg += dt * (0.6 + 2 * (ratio - 1)) * 1.2 / (1 + 0.3 * pc.mass);
        if (pc.dmg >= 1) {
          if (whole || !holdsUp(pc)) { snap(pc, t); S.check = true; S.swept++; S.nibbled++; continue; }
          pc.dmg = 0.5;   // (a small storm only takes what isn't holding anything up, so the rest never comes down with it)
        }
        if (pc.dmg > 0.3 && pc.mass > 0.4) creak(0.6);
      } else pc.dmg = Math.max(0, pc.dmg - dt * 0.15);
      const rat = Math.max(ratio > 0.3 ? Math.min(1, (ratio - 0.3) / 0.7) : 0, pc.dmg);
      if (rat > 0.02) {
        pc.rat = rat;
        jitter(pc, t);
        if (ratio < 1 && ratio > 0.4 && t - S.lastBreak > 4 && D < Rin + ctx.CELL && !S.wreckSaid && S.name !== 'fence') hint = true;   // (only a building the funnel is on and not yet wrecked: never a fence, whose thin wires are easy to miss)
        if (ratio > 0.7 && ratio < 1 && pc.mass > 0.4) creak(0.35);
        if (pc.kind.snd === 'metal' && rat > 0.5) rattle(0.25 * rat);
      } else if (pc.rat) { pc.rat = 0; draw(pc); }
    }
    return hint;
  }

  // a piece's holders are gone or it tore off: bookkeeping for exposure, growth and the destroyed count
  function detach(pc, t) {
    const S = pc.S;
    if (!S) return;
    S.attached--;
    S.lastBreak = t;
    if (pc.str !== Infinity) { S.lost += pc.mass; S.brokenN++; }
    for (const c of pc.covers) S.pieces[c].covLeft--;
    if (!S.open && pc.covers.length) { S.open = true; for (const o of S.pieces) if (SHAPES[o.g].indoors) meshes[o.g].visible = true; }
    // a unit (a fence post) only counts as collected once the funnel actually catches it (see capture),
    // so one knocked down by a throw far away waits on the ground for the storm to come by
    if (pc.unit) pc.unitType = S.unitType;
    // salvage: boards and timbers torn loose move the barn along toward its planks
    if (pc.salvage) giveSalvage(S, pc.p, pc.salvage, pc.planked, ctx.level() < PLANK_EACH.below && PLANK_EACH.names.includes(S.name));
    if (pc.scrap && ctx.loose) ctx.loose('scrap', pc.p);   // a sheet off a metal barn roof is a piece of scrap metal
    // a hay bale stored inside comes out as a real hay bale (main.js: into the storm if it's there, else onto the ground)
    if (pc.kind.name === 'hay' && ctx.loose) { ctx.loose('hay', pc.p); remove(pc); }
    else if (pc.loose && ctx.loose) { ctx.loose(pc.loose, pc.p); remove(pc); }   // (so does anything else that names a thing to become: the diner's sign letters)
    // it looks wrecked once three quarters of its pieces (or of its weight) are gone: announce it then, while the heavy
    // frame still stands; it counts as destroyed a little later, at 80% of its weight
    if (!S.units && !S.wreckSaid && (S.brokenN >= S.wreckAt * S.breakN || S.lost >= S.wreckAt * S.total)) { S.wreckSaid = true; if (ctx.wrecked) ctx.wrecked(S.name); }
    if (!S.units && !S.done && S.lost >= 0.8 * S.total) { S.done = true; ctx.destroyed(S.name); }
  }

  function snap(pc, t) {
    detach(pc, t);
    if (pc.state === 4) return;   // (a hay bale handed over as a real one)
    pc.state = 2;
    pc.since = t;
    pc.v.copy(U).multiplyScalar(0.35).add(_v.set(rr(-1, 1), rr(1, 3), rr(-1, 1)));
    pc.w.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(5 / (1 + pc.mass));
    active.push(pc);
    burst(pc.kind.mat, pc.p, pc.mass, pc.color, pc.S?.dust.piece);
    sound(pc.kind.snd, clamp(0.4 + pc.mass * 0.2, 0.3, 1));
    if (pc.mass > 2.5) ctx.shake(Math.min(0.35, pc.mass * 0.05));
  }
  // what flies off where something breaks: splinters from wood, sparks from metal, grey chunks and dust from concrete
  function burst(mat, pos, mass, color, dust = 1) {   // dust: how big its puffs are
    const n = clamp(Math.round(mass * 8), 3, 14);
    if (mat === 'metal') { sparks(pos, n + 4); splinters(pos, Math.ceil(n / 3), color); }
    else if (mat === 'concrete') { splinters(pos, n, _c2.setHex(0x8a8478)); puff(pos, 4, 0.9 * dust, 0.8); return; }
    else splinters(pos, n, color);
    puff(pos, 2, (0.5 + Math.min(1, mass * 0.2)) * dust, 0.6);
  }

  // ---------- support ----------
  function recheck(S, t) {
    const P = S.pieces, ok = new Uint8Array(P.length);
    for (let changed = true; changed;) {
      changed = false;
      for (let i = 0; i < P.length; i++) {
        const pc = P[i];
        if (ok[i] || pc.state !== 0) continue;
        let good = pc.ground;
        if (!good) {
          good = pc.req.every((r) => ok[r]);
          if (good) { let n = 0; for (const s of pc.sup) n += ok[s]; good = n >= pc.need; }
        }
        if (good) { ok[i] = 1; changed = true; }
      }
    }
    const fall = P.filter((pc, i) => pc.state === 0 && !ok[i]);
    if (fall.length) doom(S, fall, t);
  }

  // Unsupported pieces creak, lean a little, then let go: roof first, walls tip after it.
  const _lean = new THREE.Vector3();
  function doom(S, list, t) {
    const big = list.length >= 8, tp = ctx.pos();
    _lean.set(S.center.x - tp.x, 0, S.center.z - tp.z);
    if (_lean.lengthSq() < 0.01) _lean.set(1, 0, 0);
    _lean.normalize().applyAxisAngle(UP, rr(-0.6, 0.6));
    let first = Infinity, low = Infinity;
    for (const pc of list) low = Math.min(low, pc.p.y - pc.bigDim / 2);
    const topple = S.tall && big, tDelay = rr(0.7, 1.1) * tune.collapse;
    for (const pc of list) {
      detach(pc, t);
      if (pc.state === 4) continue;   // (a hay bale handed over as a real one)
      pc.state = 1;
      pc.dT = 0;
      const role = pc.kind.role;
      let d = role === 'small' ? rr(0.05, 0.25) : role === 'roof' ? rr(0.35, 0.7) : role === 'frame' ? rr(0.5, 0.9) : role === 'wall' ? rr(0.75, 1.35) : rr(0.4, 0.9);
      if (!big) d *= 0.6;
      d *= tune.collapse;
      if (topple) d = tDelay + rr(0, 0.08);   // a silo or tower goes over in one piece, after one long creak
      pc.dD = d;
      first = Math.min(first, d);
      if (!topple && pc.n && Math.abs(pc.n.y) < 0.5) pc.tip.set(pc.n.x, 0, pc.n.z).normalize().multiplyScalar(Math.random() < 0.55 ? 1 : -1);
      else pc.tip.copy(_lean);
      pc.axis.crossVectors(UP, pc.tip).normalize();
      pc.arm = topple ? Math.max(0, pc.p.y - low) : 0;   // how far above the pivot: higher pieces swing out faster
      active.push(pc);
    }
    if (list.length >= 3) creak(big ? 1 : 0.6, true);
    if (big && !S.units) events.push({ at: t + first + 0.25, fn: () => collapse(S) });   // (not a fence: a few posts and their wires going is no building coming down)
  }
  function collapse(S) {
    crash();
    ctx.shake(0.7);
    for (let i = 0; i < S.dust.cloud; i++) {
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * S.radius * 0.8;
      _v.set(S.center.x + Math.cos(a) * r, rr(0.3, 2.5), S.center.z + Math.sin(a) * r);
      puffOne(_v, rr(1.4, 3), rr(2, 3.5), Math.cos(a) * rr(1, 3.5), rr(0.3, 1.5), Math.sin(a) * rr(1, 3.5));
    }
  }

  // ---------- loose pieces ----------
  function capture(pc, t) {
    if (crumble(pc)) return;   // big pieces come apart as the wind takes them; the bits get caught on their own
    pc.state = 3;
    pc.oa = Math.atan2(-IN.z, -IN.x);
    pc.or = D;
    pc.ot = 0;
    pc.ol = rr(1.2, 2.6) + Math.min(1.5, pc.bigDim * 0.15);
    pc.otop = wH * rr(0.3, 0.85);
    pc.os = rr(0.8, 1.3);
    pc.oy = pc.p.y - wB;
    pc.spin.copy(pc.w).clampLength(0, 4).add(_v.set(rr(-6, 6), rr(-6, 6), rr(-6, 6)).multiplyScalar(1 / (1 + pc.bigDim * 0.4)));
    pc.absorb = pc.absorb || Math.random() < 0.55;
    pc.sleep = false;
    if (!pc.gained) { pc.gained = true; if (pc.gain) ctx.grow(pc.gain); }
    if (pc.unitType) { ctx.destroyed(pc.unitType); pc.unitType = null; }
  }
  function spinBy(pc, w, h) {
    const wl = w.length();
    if (wl > 1e-5) { _q.setFromAxisAngle(_v2.copy(w).divideScalar(wl), wl * h); pc.q.premultiply(_q).normalize(); }
  }
  function orbit(pc, dt, t) {
    pc.ot += dt;
    const f = clamp(pc.ot / pc.ol, 0, 1);
    const y = pc.oy + (pc.otop - pc.oy) * (1 - (1 - f) ** 2);
    const hf = clamp(y / wH, 0, 1);
    pc.or += (ctx.funnelR(hf) * 0.9 + 0.2 - pc.or) * Math.min(1, dt * 3);
    const spd = (5 + 3 * pc.os) / (0.5 + pc.or * 0.3);
    pc.oa += dt * spd;
    ctx.axisAt(hf, t, _ax);
    pc.p.set(_ax.x + Math.cos(pc.oa) * pc.or, y + wB, _ax.z + Math.sin(pc.oa) * pc.or);
    spinBy(pc, pc.spin, dt);
    if (pc.ot >= pc.ol) {
      if (pc.absorb) { remove(pc); return; }
      // flung back out
      pc.state = 2;
      pc.cool = 2.5;
      pc.since = t;
      const tang = spd * pc.or * 0.7, out = 3 + wH * 0.25;
      pc.v.set(-Math.sin(pc.oa) * tang + Math.cos(pc.oa) * out, rr(1, 4) + wH * 0.1, Math.cos(pc.oa) * tang + Math.sin(pc.oa) * out).add(ctx.vel());
      pc.w.copy(pc.spin);
    }
    draw(pc, pc.p, pc.q, pc.absorb ? Math.max(0.001, 1 - smooth(f, 0.65, 1)) : 1);
  }

  function invI(pc, vec, out) {
    out.copy(vec).applyQuaternion(_qi.copy(pc.q).invert());
    out.x *= pc.iI.x; out.y *= pc.iI.y; out.z *= pc.iI.z;
    return out.applyQuaternion(pc.q);
  }
  // box corners against the ground plane: push out, bounce a little, rub to a stop
  // the ground under a piece: the land's height there (flat 0 on the plains), sloping in the hills
  const groundY = (x, z) => (ctx.groundY ? ctx.groundY(x, z) : 0);
  function ground(pc, h) {
    const gy = groundY(pc.p.x, pc.p.z);
    let min = Infinity;
    for (let k = 0; k < 8; k++) {
      const c = CORN[k].set(k & 1 ? pc.he.x : -pc.he.x, k & 2 ? pc.he.y : -pc.he.y, k & 4 ? pc.he.z : -pc.he.z).applyQuaternion(pc.q);
      min = Math.min(min, pc.p.y + c.y);
    }
    if (min >= gy) return false;
    pc.p.y -= min - gy;
    let hit = 0;
    for (let k = 0; k < 8; k++) {
      const r = CORN[k];
      if (pc.p.y + r.y > gy + 0.03) continue;
      _v.crossVectors(pc.w, r).add(pc.v);              // velocity of this corner
      if (_v.y >= 0) continue;
      hit = Math.max(hit, -_v.y);
      _rn.set(-r.z, 0, r.x);                           // r x up
      invI(pc, _rn, _ir);
      const kN = pc.im + (_ir.z * r.x - _ir.x * r.z);
      const j = -(_v.y < -3 ? 1.2 : 1) * _v.y / kN;
      pc.v.y += j * pc.im;
      pc.w.addScaledVector(_ir, j);
      _v.crossVectors(pc.w, r).add(pc.v);
      const tl = Math.hypot(_v.x, _v.z);
      if (tl > 1e-4) {
        _t.set(_v.x / tl, 0, _v.z / tl);
        invI(pc, _rt.crossVectors(r, _t), _it);
        const kT = pc.im + _t.dot(_x.crossVectors(_it, r));
        const jt = Math.min(tl / kT, 0.6 * j);
        pc.v.addScaledVector(_t, -jt * pc.im);
        pc.w.addScaledVector(_it, -jt);
      }
    }
    pc.w.multiplyScalar(Math.exp(-2 * h));
    if (hit > 6) impact(pc, hit);
    // on a slope, gravity drags it downhill: it slides and tumbles down to the plains
    if (ctx.slope && gy > 0.05) {
      const g = ctx.slope(pc.p.x, pc.p.z), k = tune.gravity * h * 0.85;
      pc.v.x -= g.x * k; pc.v.z -= g.z * k;
      pc.steep = Math.hypot(g.x, g.z);
    } else pc.steep = 0;
    return true;
  }
  function integrate(pc, dt) {
    const steps = dt > 0.021 ? 2 : 1, h = dt / steps;
    const c = pc.cool > 0 ? pc.c * 0.2 : pc.c;      // just flung out: fly clear before the wind grabs it again
    for (let s = 0; s < steps; s++) {
      pc.v.x += c * (U.x - pc.v.x) * h;
      pc.v.y += (c * (U.y - pc.v.y) - tune.gravity) * h;
      pc.v.z += c * (U.z - pc.v.z) * h;
      if (F > 0) {
        const k = Sv * F * c * 0.6 * h;
        pc.w.x += (Math.random() - 0.5) * k; pc.w.y += (Math.random() - 0.5) * k; pc.w.z += (Math.random() - 0.5) * k;
      }
      pc.w.multiplyScalar(Math.exp(-0.3 * h)).clampLength(0, 25);
      pc.p.addScaledVector(pc.v, h);
      spinBy(pc, pc.w, h);
      if (water(pc, h)) { pc.slT = 0; continue; }
      const onGround = ground(pc, h);
      if (onGround && pc.steep < 0.12 && F < 0.02 && pc.v.lengthSq() < 0.2 && pc.w.lengthSq() < 0.3) {
        pc.slT += h;
        if (pc.slT > 0.4) { pc.sleep = true; pc.v.set(0, 0, 0); pc.w.set(0, 0, 0); pc.restT = 0; }
      } else pc.slT = 0;
    }
  }

  // In the sea: a splash going in, then wood and hay float and bob, everything else sinks out of sight.
  function water(pc, h) {
    if (!ctx.seaDepth) return false;
    const wy = ctx.waterY, dep = ctx.seaDepth(pc.p.x, pc.p.z);
    if (dep <= 0 || pc.p.y > wy + 0.15) { pc.wet = false; return false; }
    if (!pc.wet) {
      pc.wet = true;
      const sp = Math.hypot(pc.v.x, pc.v.y, pc.v.z);
      if (sp > 2 && gate('splash', 0.05)) { fx('splash', _v2.set(pc.p.x, wy, pc.p.z), Math.min(3, 0.4 + pc.mass * 0.3 + sp * 0.05)); }
    }
    const floats = (pc.kind.mat === 'wood' || pc.kind.mat === 'hay') && pc.mass < 4;
    pc.v.x *= Math.exp(-1.6 * h); pc.v.z *= Math.exp(-1.6 * h);
    pc.w.multiplyScalar(Math.exp(-2.5 * h));
    if (floats) {
      pc.v.y += ((wy + 0.02 - pc.p.y) * 40 - pc.v.y * 4) * h;
    } else {
      pc.v.y += (-tune.gravity * 0.15 - pc.v.y * 3) * h;
      if (pc.p.y < wy - 1.2 && !pc.fade) pc.fade = 0.6;
    }
    // lying still on the water: settle like on the ground
    if (floats && F < 0.02 && pc.v.lengthSq() < 0.3) { pc.slT += h; if (pc.slT > 1.2) { pc.sleep = true; pc.v.set(0, 0, 0); pc.w.set(0, 0, 0); pc.restT = 0; } }
    return true;
  }
  function impact(pc, speed) {
    if (gate('thud', 0.07)) thud(Math.min(1, speed / 14 * (0.4 + pc.mass * 0.2)));
    _v.set(pc.p.x, 0.2, pc.p.z);
    puff(_v, pc.mass > 1 ? 3 : 1, (0.6 + Math.min(1.2, pc.mass * 0.2)) * (pc.S?.dust.piece ?? 1), 0.8);
    if (crumble(pc)) return;
    if (speed > 9) split(pc);
  }
  // how many bits a big wooden piece breaks into (0 if it doesn't)
  function crumbleGrid(pc) {
    const len = CRUMBLE[pc.kind.name];
    if (!len || pc.chunk || pc.g) return null;
    const d = pc.dims, n = (v) => clamp(Math.round(v / len), 1, CRUMBLE_MAX);
    const nx = n(d.x), ny = n(d.y), nz = n(d.z);
    return nx * ny * nz < 2 ? null : { nx, ny, nz };
  }
  function crumbleBits(pc) { const g = crumbleGrid(pc); return g ? g.nx * g.ny * g.nz : 0; }
  // one more board, timber or bit gone: hand over whatever planks are now due (never more than PLANKS_MAX)
  function giveSalvage(S, at, share = 1, planked = false, each = false) {   // share: how much this piece counts for (a segment of house roof: HOUSE.roofShare); each: it gives one whatever it counts for (PLANK_EACH)
    if (!ctx.salvage || !S || !S.salvSrc) return;
    if (planked && S.roof) {
      const R = S.roof;
      R.n += share;
      const due = Math.max(Math.min(R.max, Math.floor(R.max * R.n / R.src + 1e-9)), each ? R.out + 1 : 0);
      while (R.out < due) { R.out++; ctx.salvage('plank', at, S, R.out > R.max); }
      return;
    }
    S.salvN += share;
    const due = Math.max(Math.min(S.plankMax, Math.floor(S.plankMax * S.salvN / S.salvSrc + 1e-9)), each ? S.planks + 1 : 0);
    while (S.planks < due) { S.planks++; ctx.salvage(S.salvType, at, S, S.planks > S.plankMax); }
  }
  // a big wooden piece breaks into a grid of smaller bits, each one bringing the barn's planks along
  function crumble(pc) {
    const G = crumbleGrid(pc), M = meshes[0];
    if (!G || !pc.S) return false;
    const d = pc.dims, { nx, ny, nz } = G, N = nx * ny * nz;
    if (M.userData.spare.length < N) return false;
    const off = new THREE.Vector3();
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      off.set(((i + 0.5) / nx - 0.5) * d.x, ((j + 0.5) / ny - 0.5) * d.y, ((k + 0.5) / nz - 0.5) * d.z).applyQuaternion(pc.q);
      const c = newPiece({
        kind: pc.kind, g: 0, color: pc.color.clone().multiplyScalar(rr(0.85, 1.1)), size: pc.size.clone(), dims: pc.dims.clone(), str: pc.str, n: null,
        p: pc.p.clone().add(off), q: pc.q.clone().multiply(_q.setFromEuler(_e.set(rr(-0.3, 0.3), rr(-0.3, 0.3), rr(-0.3, 0.3)))),
        v: pc.v.clone().addScaledVector(off, 1.5).add(_v.set(rr(-1, 1), rr(1, 3), rr(-1, 1))),
        w: pc.w.clone().add(_v.set(rr(-4, 4), rr(-4, 4), rr(-4, 4))), mass: pc.mass / N,
        gain: pc.gained ? 0 : pc.gain / N, gained: pc.gained, chunk: true, state: 2, cool: 0.3, since: pc.since, i: pc.i * 31 + i * 9 + j * 3 + k,
      });
      c.size.x /= nx; c.size.y /= ny; c.size.z /= nz;
      c.dims.x /= nx; c.dims.y /= ny; c.dims.z /= nz;
      body(c);
      c.slot = M.userData.spare.pop();
      M.setColorAt(c.slot, c.color);
      active.push(c);
      draw(c);
      giveSalvage(pc.S, c.p);
    }
    M.instanceColor.needsUpdate = true;
    splinters(pc.p, 14, pc.color);
    sound('wood', 0.9);
    remove(pc);
    return true;
  }
  // a long heavy piece that lands hard breaks in two
  function split(pc) {
    const M = meshes[0];
    if (pc.chunk || pc.g || pc.bigDim < 2.4 || pc.mass < 0.3 || M.userData.spare.length < 2) return;
    const d = pc.dims, ax = d.x >= d.y && d.x >= d.z ? 'x' : d.y >= d.z ? 'y' : 'z';
    const off = _v.set(0, 0, 0);
    off[ax] = d[ax] / 4;
    off.applyQuaternion(pc.q);
    for (const sg of [-1, 1]) {
      const c = newPiece({
        kind: pc.kind, g: 0, color: pc.color.clone(), size: pc.size.clone(), dims: pc.dims.clone(), str: pc.str, n: null,
        p: pc.p.clone().addScaledVector(off, sg), q: pc.q.clone(), v: pc.v.clone().addScaledVector(off, sg * 2),
        w: pc.w.clone().add(new THREE.Vector3(rr(-3, 3), rr(-3, 3), rr(-3, 3))), mass: pc.mass / 2,
        gain: pc.gained ? 0 : pc.gain / 2, gained: pc.gained, chunk: true, state: 2, since: pc.since, i: pc.i + sg,
      });
      c.size[ax] /= 2; c.dims[ax] /= 2;
      body(c);
      c.slot = M.userData.spare.pop();
      M.setColorAt(c.slot, c.color);
      M.instanceColor.needsUpdate = true;
      active.push(c);
      draw(c);
    }
    splinters(pc.p, 10, pc.color);
    sound('wood', 0.8);
    remove(pc);
  }

  function simulate(dt, t) {
    const go = ctx.started();
    chainLeft = PHYS.chain.budget;
    for (let i = 0; i < active.length; i++) {   // (split may push new pieces while looping)
      const pc = active[i];
      if (pc.state === 1) {                       // doomed: creak, lean, then let go
        pc.dT += dt;
        const k = Math.min(1, pc.dT / pc.dD), ang = (pc.arm ? 0.05 : 0.1) * k * k;
        _q.setFromAxisAngle(pc.axis, ang + Math.sin(t * 41 + pc.i) * 0.012 * k).multiply(pc.q);
        _v.copy(pc.p); _v.y -= 0.06 * k;
        draw(pc, _v, _q);
        if (pc.dT >= pc.dD) {
          pc.q.premultiply(_q2.setFromAxisAngle(pc.axis, ang));
          pc.p.y -= 0.06;
          pc.state = 2;
          pc.since = t;
          if (pc.arm) {   // toppling: swinging over about the base
            const sw = 0.9 + pc.arm * 0.08;
            pc.v.set(pc.tip.x * sw * pc.arm * 0.5, -0.3 - pc.arm * 0.12, pc.tip.z * sw * pc.arm * 0.5);
            pc.w.copy(pc.axis).multiplyScalar(sw);
            pc.cool = 1.2;   // a falling column keeps its momentum: hardly any air drag on the way down
          } else {
            pc.v.set(pc.tip.x * 0.8, -0.5, pc.tip.z * 0.8);
            pc.w.copy(pc.axis).multiplyScalar(rr(0.7, 1.6));
          }
          if (pc.mass > 0.3 || pc.kind.snd === 'wire') sound(pc.kind.snd, 0.5);
        }
      } else if (pc.state === 3) orbit(pc, dt, t);
      else if (pc.state === 2) {
        if (pc.fade > 0) {
          pc.fade -= dt;
          if (pc.fade <= 0) remove(pc); else draw(pc, pc.p, pc.q, pc.fade / 0.6);
          continue;
        }
        windAt(pc.p);
        if (pc.sleep) {
          if (F > 0.02) { pc.sleep = false; pc.restT = 0; }
          else { pc.restT += dt; if (pc.restT > pc.life) pc.fade = 0.6; continue; }
        }
        pc.cool -= dt;
        if (go && pc.cool <= 0 && D < Rin && PQ >= pc.lift) { capture(pc, t); continue; }
        integrate(pc, dt);
        if (chainLeft > 0 && pc.mass > 0.15 && t - pc.since > 0.1 && pc.v.lengthSq() > PHYS.chain.speed ** 2) chainHit(pc);
        if (pc.state !== 4) draw(pc);   // (it may have just broken up on landing: its slot is someone else's now)
      }
    }
    let n = 0;
    for (const pc of active) if (pc.state !== 4) active[n++] = pc;
    active.length = n;
  }

  // too many loose pieces: the oldest get absorbed (near the funnel) or fade away
  function enforceCap() {
    let moving = 0, resting = 0;
    for (const pc of active) {
      if (pc.capped) continue;
      if (pc.state === 3 || (pc.state === 2 && !pc.sleep && !pc.fade)) moving++;
      else if (pc.state === 2 && pc.sleep) resting++;
    }
    for (let guard = 0; (moving > tune.cap || resting > 300) && guard < 10; guard++) {
      const wantMoving = moving > tune.cap;
      let old = null;
      for (const pc of active) {
        if (pc.capped || !(pc.state === 3 || (pc.state === 2 && !pc.fade))) continue;
        if (wantMoving === (pc.state === 2 && pc.sleep)) continue;
        if (!old || pc.since < old.since) old = pc;
      }
      if (!old) break;
      old.capped = true;
      if (old.state === 3) { old.absorb = true; old.ol = Math.min(old.ol, old.ot + 0.35); }
      else {
        windAt(old.p);
        if (F > 0 && !old.gained) { old.gained = true; if (old.gain) ctx.grow(old.gain); }
        old.fade = 0.6;
      }
      if (wantMoving) moving--; else resting--;
    }
  }

  // ---------- particles: splinters and dust ----------
  const SPL = 320, PUF = 260;
  const splMesh = new THREE.InstancedMesh(GEO[0], new THREE.MeshLambertMaterial({ flatShading: true }), SPL);
  const pufMesh = new THREE.InstancedMesh(GEO[0], new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: 0.55, depthWrite: false }), PUF);
  const mkPool = (n) => ({ p: new Float32Array(n * 3), v: new Float32Array(n * 3), r: new Float32Array(n * 3), s: new Float32Array(n * 3), t: new Float32Array(n).fill(9), life: new Float32Array(n).fill(1), next: 0, alive: 0 });
  const sp = mkPool(SPL), pp = mkPool(PUF);
  const SPK = 200, kp = mkPool(SPK);
  const spkMesh = new THREE.InstancedMesh(GEO[0], new THREE.MeshBasicMaterial({ fog: false }), SPK);
  spkMesh.frustumCulled = false;
  for (let i = 0; i < SPK; i++) { spkMesh.setMatrixAt(i, ZERO_M); spkMesh.setColorAt(i, _c.set(0xffd27a)); }
  scene.add(spkMesh);
  function sparks(pos, n) {
    for (let k = 0; k < n; k++) {
      const i = kp.next++ % SPK, o = i * 3;
      kp.p[o] = pos.x + rr(-0.3, 0.3); kp.p[o + 1] = pos.y + rr(-0.2, 0.3); kp.p[o + 2] = pos.z + rr(-0.3, 0.3);
      kp.v[o] = rr(-8, 8); kp.v[o + 1] = rr(2, 9); kp.v[o + 2] = rr(-8, 8);
      kp.t[i] = 0; kp.life[i] = rr(0.25, 0.6);
      spkMesh.setColorAt(i, _c.setHex(Math.random() < 0.5 ? 0xffe08a : 0xff9a3a));
    }
    spkMesh.instanceColor.needsUpdate = true;
    kp.alive = SPK;
  }
  for (const [M, n] of [[splMesh, SPL], [pufMesh, PUF]]) {
    M.frustumCulled = false;
    for (let i = 0; i < n; i++) { M.setMatrixAt(i, ZERO_M); M.setColorAt(i, _c.set(0xffffff)); }
    scene.add(M);
  }
  splMesh.castShadow = true;
  function splinters(pos, n, color) {
    for (let k = 0; k < n; k++) {
      const i = sp.next++ % SPL, o = i * 3;
      sp.p[o] = pos.x + rr(-0.4, 0.4); sp.p[o + 1] = pos.y + rr(-0.3, 0.3); sp.p[o + 2] = pos.z + rr(-0.4, 0.4);
      sp.v[o] = rr(-5, 5) + U.x * 0.3; sp.v[o + 1] = rr(1, 7); sp.v[o + 2] = rr(-5, 5) + U.z * 0.3;
      sp.r[o] = Math.random() * 6; sp.r[o + 1] = Math.random() * 6; sp.r[o + 2] = rr(-12, 12);
      sp.s[o] = rr(0.04, 0.1); sp.s[o + 1] = rr(0.04, 0.08); sp.s[o + 2] = rr(0.25, 0.6);
      sp.t[i] = 0; sp.life[i] = rr(0.8, 1.6);
      splMesh.setColorAt(i, _c.copy(color).multiplyScalar(rr(0.9, 1.25)));
    }
    splMesh.instanceColor.needsUpdate = true;
    sp.alive = SPL;
  }
  function puffOne(pos, size, life, vx, vy, vz, col = 0xc8ae84) {
    const i = pp.next++ % PUF, o = i * 3;
    pp.p[o] = pos.x; pp.p[o + 1] = pos.y; pp.p[o + 2] = pos.z;
    pp.v[o] = vx; pp.v[o + 1] = vy; pp.v[o + 2] = vz;
    pp.r[o] = Math.random() * 6; pp.r[o + 1] = Math.random() * 6; pp.r[o + 2] = rr(-1.5, 1.5);
    pp.s[o] = size;
    pp.t[i] = 0; pp.life[i] = life;
    pufMesh.setColorAt(i, _c.setHex(col).multiplyScalar(rr(0.85, 1.1)));
    pufMesh.instanceColor.needsUpdate = true;
    pp.alive = PUF;
  }
  function puff(pos, n, size, spread, col) {
    for (let k = 0; k < n; k++) puffOne(_v2.set(pos.x + rr(-spread, spread), pos.y + rr(-0.2, 0.4), pos.z + rr(-spread, spread)), size * rr(0.7, 1.3), rr(0.7, 1.4), rr(-1, 1), rr(0.3, 1.2), rr(-1, 1), col);
  }
  const _pd = new THREE.Object3D();
  function particles(dt) {
    if (sp.alive) {
      let live = 0;
      for (let i = 0; i < SPL; i++) {
        if (sp.t[i] > sp.life[i]) continue;
        const o = i * 3;
        sp.t[i] += dt;
        if (sp.t[i] > sp.life[i]) { splMesh.setMatrixAt(i, ZERO_M); continue; }
        live++;
        sp.v[o + 1] -= tune.gravity * dt;
        for (let a = 0; a < 3; a++) { sp.v[o + a] *= Math.exp(-1.2 * dt); sp.p[o + a] += sp.v[o + a] * dt; }
        sp.r[o] += sp.r[o + 2] * dt; sp.r[o + 1] += sp.r[o + 2] * 0.7 * dt;   // r[2] is the spin speed
        if (sp.p[o + 1] < 0.03) { sp.p[o + 1] = 0.03; sp.v[o + 1] *= -0.3; sp.v[o] *= 0.5; sp.v[o + 2] *= 0.5; }
        const k = 1 - smooth(sp.t[i], sp.life[i] * 0.7, sp.life[i]);
        _pd.position.set(sp.p[o], sp.p[o + 1], sp.p[o + 2]);
        _pd.rotation.set(sp.r[o], sp.r[o + 1], 0);
        _pd.scale.set(sp.s[o] * k, sp.s[o + 1] * k, sp.s[o + 2] * k);
        _pd.updateMatrix();
        splMesh.setMatrixAt(i, _pd.matrix);
      }
      splMesh.instanceMatrix.needsUpdate = true;
      sp.alive = live;
    }
    if (kp.alive) {   // sparks: streak along their motion, shrink out
      let live = 0;
      for (let i = 0; i < SPK; i++) {
        if (kp.t[i] > kp.life[i]) continue;
        const o = i * 3;
        kp.t[i] += dt;
        if (kp.t[i] > kp.life[i]) { spkMesh.setMatrixAt(i, ZERO_M); continue; }
        live++;
        kp.v[o + 1] -= tune.gravity * dt;
        for (let a = 0; a < 3; a++) kp.p[o + a] += kp.v[o + a] * dt;
        if (kp.p[o + 1] < 0.03) { kp.p[o + 1] = 0.03; kp.v[o + 1] *= -0.4; }
        const k = 1 - kp.t[i] / kp.life[i];
        _pd.position.set(kp.p[o], kp.p[o + 1], kp.p[o + 2]);
        _v.set(kp.v[o], kp.v[o + 1], kp.v[o + 2]);
        _pd.quaternion.setFromUnitVectors(UP, _v.normalize());
        _pd.scale.set(0.05 * k, 0.12 + 0.25 * k, 0.05 * k);
        _pd.updateMatrix();
        spkMesh.setMatrixAt(i, _pd.matrix);
      }
      spkMesh.instanceMatrix.needsUpdate = true;
      kp.alive = live;
      _pd.rotation.set(0, 0, 0);
    }
    if (pp.alive) {
      let live = 0;
      for (let i = 0; i < PUF; i++) {
        if (pp.t[i] > pp.life[i]) continue;
        const o = i * 3;
        pp.t[i] += dt;
        if (pp.t[i] > pp.life[i]) { pufMesh.setMatrixAt(i, ZERO_M); continue; }
        live++;
        for (let a = 0; a < 3; a++) { pp.v[o + a] *= Math.exp(-1.5 * dt); pp.p[o + a] += pp.v[o + a] * dt; }
        const f = pp.t[i] / pp.life[i], s = pp.s[o] * (0.5 + 0.8 * Math.sqrt(f)) * (1 - f * f * f);
        _pd.position.set(pp.p[o], pp.p[o + 1], pp.p[o + 2]);
        _pd.rotation.set(pp.r[o], pp.r[o + 1] + f * pp.r[o + 2], 0);
        _pd.scale.setScalar(Math.max(0.001, s));
        _pd.updateMatrix();
        pufMesh.setMatrixAt(i, _pd.matrix);
      }
      pufMesh.instanceMatrix.needsUpdate = true;
      pp.alive = live;
    }
  }

  // ---------- sound: made on the fly, no files ----------
  let master = null, noiseBuf = null;
  const last = {};
  function audio() {
    const a = ctx.audio();
    if (!a || a.state !== 'running') return null;
    if (!master) {
      const comp = a.createDynamicsCompressor();
      master = a.createGain();
      master.gain.value = 0.8;
      master.connect(comp).connect(a.destination);
      noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return a;
  }
  function gate(key, gap) {
    if (now - (last[key] ?? -99) < gap) return false;
    last[key] = now;
    return true;
  }
  function env(a, t0, attack, dur, peak) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    return g;
  }
  function noise(a, t0, dur, type, freq, q, peak, attack = 0.004) {
    const s = a.createBufferSource();
    s.buffer = noiseBuf;
    const f = a.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = env(a, t0, attack, dur, peak);
    s.connect(f).connect(g).connect(master);
    s.start(t0, Math.random() * 1.5, dur + 0.05);
    return g;
  }
  function tone(a, t0, dur, type, f0, f1, peak, attack = 0.005) {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = env(a, t0, attack, dur, peak);
    o.connect(g).connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }
  function sound(snd, v) {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime;
    if (snd === 'metal') {
      if (!gate('metal', 0.09)) return;
      const g = noise(a, t0, 0.35, 'bandpass', rr(2200, 3200), 7, 0.5 * v);
      const lfo = a.createOscillator(), lg = a.createGain();   // rattle
      lfo.type = 'square'; lfo.frequency.value = rr(22, 34); lg.gain.value = 0.5 * v;
      lfo.connect(lg).connect(g.gain); lfo.start(t0); lfo.stop(t0 + 0.4);
      tone(a, t0, 0.2, 'square', rr(300, 420), 200, 0.03 * v);
    } else if (snd === 'glass') {
      if (!gate('glass', 0.08)) return;
      noise(a, t0, 0.18, 'highpass', 5000, 0.7, 0.35 * v);
      tone(a, t0, 0.25, 'triangle', rr(2600, 3400), 2400, 0.05 * v);
    } else if (snd === 'hay') {
      if (!gate('hay', 0.1)) return;
      noise(a, t0, 0.3, 'lowpass', 900, 0.7, 0.3 * v, 0.03);
    } else if (snd === 'concrete') {
      if (!gate('concrete', 0.1)) return;
      noise(a, t0, 0.3, 'lowpass', 600, 0.8, 0.5 * v);
      for (let i = 0; i < 3; i++) noise(a, t0 + rr(0, 0.12), 0.05, 'bandpass', rr(700, 1400), 2, 0.25 * v);
    } else if (snd === 'wire') {
      if (!gate('wire', 0.08)) return;
      tone(a, t0, 0.3, 'sawtooth', rr(800, 1100), 260, 0.05 * v);
      noise(a, t0, 0.05, 'highpass', 3000, 0.7, 0.2 * v);
    } else {
      if (!gate('wood', 0.045)) return;
      noise(a, t0, 0.1, 'bandpass', rr(1300, 2200), 1.2, 0.5 * v);
      noise(a, t0, 0.035, 'highpass', 3200, 0.7, 0.3 * v);
      tone(a, t0, 0.13, 'sine', rr(150, 190), 70, 0.3 * v);
    }
  }
  // a metal hit: a few inharmonic rings over a knock
  function clang(v) {
    const a = audio();
    if (!a || !gate('clang', 0.08)) return;
    const t0 = a.currentTime, f = rr(260, 420);
    for (const m of [1, 2.76, 5.4]) tone(a, t0, 0.5 / Math.sqrt(m), 'sine', f * m, f * m * 0.98, 0.12 * v / m, 0.002);
    noise(a, t0, 0.06, 'bandpass', 1800, 1, 0.3 * v);
  }
  // a shotgun going off: a crack, a boom under it, and its echo
  function gunshot(v) {
    const a = audio();
    if (!a || !gate('shot', 0.05)) return;
    const t0 = a.currentTime;
    noise(a, t0, 0.09, 'highpass', 1400, 0.7, 0.55 * v, 0.001);
    noise(a, t0, 0.4, 'lowpass', 900, 0.7, 0.9 * v, 0.002);
    tone(a, t0, 0.28, 'sine', 130, 38, 0.6 * v, 0.002);
    noise(a, t0 + 0.16, 0.7, 'lowpass', 500, 0.6, 0.16 * v, 0.05);
  }
  // an explosion: a sharp crack, a deep thump, and a long rumble rolling away
  function boom(v) {
    const a = audio();
    if (!a || !gate('boom', 0.08)) return;
    const t0 = a.currentTime;
    noise(a, t0, 0.12, 'highpass', 1100, 0.7, 0.5 * v, 0.001);
    noise(a, t0, 0.9, 'lowpass', 700, 0.7, 1.1 * v, 0.002);
    tone(a, t0, 0.8, 'sine', 95, 24, 0.95 * v, 0.003);
    noise(a, t0 + 0.12, 2.2, 'lowpass', 240, 0.6, 0.5 * v, 0.08);
  }
  // something heavy and metal folding up: a deep crumple, grinding and rattling bits
  function crunch(v) {
    const a = audio();
    if (!a || !gate('crunch', 0.25)) return;
    const t0 = a.currentTime;
    noise(a, t0, 0.6, 'lowpass', 500, 0.8, 0.7 * v, 0.01);
    tone(a, t0, 0.45, 'sawtooth', 120, 45, 0.18 * v, 0.01);
    tone(a, t0, 0.3, 'sine', 70, 35, 0.5 * v, 0.005);
    for (let i = 0; i < 5; i++) {
      noise(a, t0 + rr(0.02, 0.35), 0.12, 'bandpass', rr(1200, 2600), 6, rr(0.15, 0.35) * v);
    }
  }
  function rattle(v) {
    const a = audio();
    if (!a || !gate('rattle', 0.22)) return;
    const g = noise(a, a.currentTime, 0.18, 'bandpass', rr(2400, 3000), 9, 0.25 * v);
    const lfo = a.createOscillator(), lg = a.createGain();
    lfo.type = 'square'; lfo.frequency.value = rr(18, 26); lg.gain.value = 0.25 * v;
    lfo.connect(lg).connect(g.gain); lfo.start(); lfo.stop(a.currentTime + 0.2);
  }
  function creak(v, force) {
    const a = audio();
    if (!a || !gate('creak', force ? 0.3 : 1.1)) return;
    const t0 = a.currentTime, dur = rr(0.7, 1.2);
    const o = a.createOscillator();
    o.type = 'sawtooth';
    const f0 = rr(70, 95);
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.linearRampToValueAtTime(f0 * rr(1.4, 1.8), t0 + dur * 0.45);
    o.frequency.linearRampToValueAtTime(f0 * 1.1, t0 + dur);
    const vib = a.createOscillator(), vg = a.createGain();
    vib.frequency.value = rr(6, 10); vg.gain.value = 5;
    vib.connect(vg).connect(o.frequency);
    const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = rr(380, 600); f.Q.value = 3;
    const g = env(a, t0, dur * 0.35, dur, 0.16 * v);
    o.connect(f).connect(g).connect(master);
    o.start(t0); vib.start(t0); o.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
  }
  function thud(v) {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime;
    tone(a, t0, 0.28, 'sine', 95, 38, 0.5 * v);
    noise(a, t0, 0.22, 'lowpass', 260, 0.7, 0.4 * v);
  }
  // something hitting the sea: a slap, then a hiss of falling water
  function splash(v) {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime;
    noise(a, t0, 0.08, 'bandpass', 900, 0.8, 0.5 * v);
    noise(a, t0 + 0.03, 0.5 * (0.5 + v), 'highpass', 2200, 0.5, 0.3 * v, 0.02);
    tone(a, t0, 0.15, 'sine', 160, 60, 0.25 * v);
  }
  function crash() {
    const a = audio();
    if (!a) return;
    const t0 = a.currentTime;
    noise(a, t0, 2, 'lowpass', 420, 0.7, 0.8, 0.03);
    tone(a, t0, 0.8, 'sine', 70, 30, 0.6, 0.01);
    for (let i = 0; i < 7; i++) {
      const s = t0 + rr(0, 0.8);
      noise(a, s, 0.12, 'bandpass', rr(900, 2000), 1, rr(0.25, 0.5));
    }
  }

  // ---------- debug views: stress colours, support lines, hitboxes, wind arrows (F3 = the first two) ----------
  const LMAX = 9000, lpos = new Float32Array(LMAX * 6), lcol = new Float32Array(LMAX * 6), lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3).setUsage(THREE.DynamicDrawUsage));
  lgeo.setAttribute('color', new THREE.BufferAttribute(lcol, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, fog: false, transparent: true }));
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  lines.visible = false;
  scene.add(lines);
  let ln = 0;
  const seg = (a, b, col) => {
    if (ln >= LMAX) return;
    lpos.set([a.x, a.y, a.z, b.x, b.y, b.z], ln * 6);
    lcol.set([col.r, col.g, col.b, col.r, col.g, col.b], ln * 6);
    ln++;
  };
  const C_SUP = new THREE.Color(0xfff27a), C_BOX = new THREE.Color(0x60f0ff), C_WIND = new THREE.Color(0xffffff);
  // set any of { stress, support, hitboxes, arrows }; returns the current set
  function setDebug(o) {
    const wasStress = show.stress;
    Object.assign(show, o);
    if (wasStress && !show.stress) {
      for (const pc of all) if (pc.state !== 4) meshes[pc.g].setColorAt(pc.slot, pc.color);
      for (const pc of active) if (pc.chunk && pc.state !== 4) meshes[pc.g].setColorAt(pc.slot, pc.color);
      for (const M of meshes) M.instanceColor.needsUpdate = true;
    }
    lines.visible = show.support || show.hitboxes || show.arrows;
    return { ...show };
  }
  const toggleDebug = () => { const on = !(show.stress && show.support); return setDebug({ stress: on, support: on }); };
  const near160 = (S, tp) => (S.center.x - tp.x) ** 2 + (S.center.z - tp.z) ** 2 < 160 * 160;
  function debugDraw() {
    const tp = ctx.pos();
    ln = 0;
    if (show.stress) {
      for (const S of structures) {
        if (!near160(S, tp)) continue;
        for (const pc of S.pieces) {
          if (pc.state === 4) continue;
          if (pc.state === 0) {
            if (pc.str === Infinity) _c.setHex(0x3a7aff);
            else _c.setHSL((1 - clamp(Math.max(pc.dmg, S.near ? pc.ratio : 0), 0, 1)) * 0.33, 1, 0.5);
          } else _c.setHex(pc.state === 1 ? 0xff40ff : 0xffffff);
          meshes[pc.g].setColorAt(pc.slot, _c);
        }
      }
      for (const pc of active) if (!pc.S && pc.state !== 4) meshes[pc.g].setColorAt(pc.slot, _c.setHex(0xffffff));
      for (const M of meshes) M.instanceColor.needsUpdate = true;
    }
    if (show.support) {
      for (const S of structures) {
        if (!S.attached || !near160(S, tp)) continue;
        for (const pc of S.pieces) if (pc.state === 0) for (const s of pc.sup) if (S.pieces[s].state === 0) seg(pc.p, S.pieces[s].p, C_SUP);
      }
    }
    if (show.hitboxes) {   // the boxes the physics uses, for moving pieces
      let k = 0;
      for (const pc of active) {
        if (pc.state === 4 || pc.fade > 0 || k++ > 400) continue;
        for (let c = 0; c < 8; c++) CORN[c].set(c & 1 ? pc.he.x : -pc.he.x, c & 2 ? pc.he.y : -pc.he.y, c & 4 ? pc.he.z : -pc.he.z).applyQuaternion(pc.q).add(pc.p);
        for (const [a, b] of BOX_EDGES) seg(CORN[a], CORN[b], C_BOX);
      }
    }
    if (show.arrows) {     // the wind on a grid around the funnel, 1.5 m up
      const R = Rmax * 1.25, n = 9, sF = F, sD = D, sPQ = PQ;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        _v.set(tp.x + (i / n) * R, 1.5, tp.z + (j / n) * R);
        if (windAt(_v) <= 0) continue;
        _v2.copy(U).multiplyScalar(0.12).add(_v);
        _c.setHSL(0.6 - 0.6 * clamp(F, 0, 1), 1, 0.6);
        seg(_v, _v2, _c);
        _rn.copy(U).setY(0).normalize().multiplyScalar(-0.35);   // arrowhead
        _t.copy(_rn).applyAxisAngle(UP, 0.5).add(_v2); seg(_v2, _t, _c);
        _t.copy(_rn).applyAxisAngle(UP, -0.5).add(_v2); seg(_v2, _t, _c);
      }
      F = sF; D = sD; PQ = sPQ;
    }
    lgeo.setDrawRange(0, ln * 2);
    lgeo.attributes.position.needsUpdate = lgeo.attributes.color.needsUpdate = true;
  }

  // ---------- each frame ----------
  function update(dt, t) {
    now = t;
    const L = ctx.level(), W = ctx.W(), mph = ctx.mph(L);
    wH = ctx.H();
    wB = ctx.base ? ctx.base() : 0;
    Q = (mph / 25) ** 2;
    Sv = mph * 0.22;
    Rin = W * 1.3 + 0.35 + ctx.CELL * 0.5;
    Rmax = Rin + 3 + 2.5 * W;
    const tp = ctx.pos();
    let hint = false;
    for (const S of structures) {
      if (!S.attached) continue;
      if (S.check) { S.check = false; recheck(S, t); }
      const dx = S.center.x - tp.x, dz = S.center.z - tp.z, reach = Rmax + S.radius + 2;
      if (dx * dx + dz * dz > reach * reach) {
        if (S.near) for (const pc of S.pieces) if (pc.state === 0 && pc.rat) { pc.rat = 0; pc.ratio = 0; draw(pc); }
        S.near = false; S.swept = 0;
        continue;
      }
      S.near = true;
      if (S.calm) { for (const pc of S.pieces) if (pc.state === 0 && (pc.rat || pc.dmg)) { pc.rat = 0; pc.ratio = 0; pc.dmg = 0; draw(pc); } }
      else if (stress(S, dt, t)) hint = true;
      if (S.check) { S.check = false; recheck(S, t); }
    }
    if (hint) ctx.tooBig();
    for (let i = events.length - 1; i >= 0; i--) if (t >= events[i].at) { const e = events[i]; events.splice(i, 1); e.fn(); }
    simulate(dt, t);
    enforceCap();
    particles(dt);
    if (show.stress || lines.visible) debugDraw();
    for (const M of meshes) if (M.userData.dirty) { M.instanceMatrix.needsUpdate = true; M.userData.dirty = false; }
  }

  const stats = () => {
    let moving = 0, resting = 0, falling = 0;
    for (const p of active) {
      if (p.state === 1) falling++;
      else if (p.state === 3 || (p.state === 2 && !p.sleep)) moving++;
      else if (p.state === 2) resting++;
    }
    return { structures: structures.length, pieces: all.length, attached: structures.reduce((n, S) => n + S.attached, 0), moving, resting, falling, debris: moving + resting };
  };
  // tear a piece off by hand (tests, debugging)
  const breakPiece = (pc) => { if (pc.state === 0 && pc.str !== Infinity) { snap(pc, now); pc.S.check = true; } };
  // Hide an intact structure without releasing its slots, so Undo can restore it.
  function editorPiece(pc,hidden){
    pc.state=hidden?4:0;
    draw(pc,pc.p,pc.q,hidden?0:1);
    meshes[pc.g].instanceMatrix.needsUpdate=true;
  }
  const drawDebug = () => { if (show.stress || lines.visible) debugDraw(); };
  return { drawDebug, editorPiece, redraw: (pc) => draw(pc), add, batch, finalize, reset, clearDebris, blast, hit, blocks, debris, fx, intact, takeWhole, update, toggleDebug, setDebug, breakPiece, tune, structures, active, stats, KINDS };
}
