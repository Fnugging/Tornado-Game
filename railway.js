// ---------- The railway: an old single track down the west side of the plains (its route is in world.js) ----------
// A gravel bed, weathered timber ties and two rusty rails, from a stone tunnel mouth in the northern range to another
// in the western range. Scenery only: the storm passes over it.
import * as THREE from 'three';
import { RAIL, railPath, ROAD_HALF } from './world.js';

const GAUGE = 1.435 / 2;   // half the distance between the rails
const TIE_TOP = 0.4, RAIL_TOP = 0.54;

// a long strip following the track with the given cross-section ([across, up] pairs, left to right), one colour a face
function ribbon(path, profile, colours, pos, col) {
  const c = new THREE.Color();
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    // across the track: to the right of the way it runs
    const ax = -a.dz, az = a.dx, bx = -b.dz, bz = b.dx;
    for (let k = 0; k < profile.length - 1; k++) {
      const [o0, y0] = profile[k], [o1, y1] = profile[k + 1];
      const p00 = [a.x + ax * o0, y0, a.z + az * o0], p01 = [a.x + ax * o1, y1, a.z + az * o1];
      const p10 = [b.x + bx * o0, y0, b.z + bz * o0], p11 = [b.x + bx * o1, y1, b.z + bz * o1];
      pos.push(...p00, ...p01, ...p10, ...p01, ...p11, ...p10);   // (wound to face up and out)
      c.setHex(colours[k % colours.length]);
      for (let v = 0; v < 6; v++) col.push(c.r, c.g, c.b);
    }
  }
}

// ---------- Tunnel mouths: a stone headwall with an arched opening, for the railway and the road ----------
// Built like a real masonry portal: a mortared wall faced with coursed stone blocks laid in relief, staggered row on row
// and cut to fit round the arch; a ring of wedge-shaped voussoirs with a keystone at the crown, resting on two imposts;
// a jointed coping along the top with the hillside behind it; a sooty lining back into the hill and darkness at the back.
// All of it is one model (one draw call), coloured by its faces: each stone its own shade, damp at the foot, and (on
// the railway) the smoke of the trains blackening the stone over the arch. Local space: x across, y up from the
// ground, the front at z = 0 facing +z, the tunnel running back to z = -deep. Its own random numbers (the map's are
// untouched).
export const PORTALS = {
  rail: { W: 11, Ht: 10.5, ow: 2.7, os: 3.8, soot: 1 },
  road: { W: 13, Ht: 13.5, ow: ROAD_HALF + 0.9, os: 4.2, soot: 0.35 },
};
const RING_W = 0.8, KEY_UP = 0.3;           // voussoir depth; how far the keystone stands up past the ring
const IMPOST_X = 0.15;                      // how far each impost reaches past the ring
const JOINT = 0.025;                        // half a mortar joint
const OUT = { block: 0.06, ring: 0.12, key: 0.2, impost: 0.12 };   // how far each kind of stone stands off the wall
const STONE = [0x857a6e, 0x7e7468, 0x8c8174, 0x786e62, 0x8a7d6c, 0x7f776d, 0x887c70];
const RING_STONE = [0x6e6458, 0x675e53, 0x72685c, 0x6a6055];
const COPING = [0x6e655a, 0x6a6157, 0x74695d];
const MORTAR = 0x5c544a, LINING = 0x2e2924, EARTH = 0x756a58, DARK = 0x080605, WALL_END = 0x7a7064;

export function portalGeometry(dims = PORTALS.rail, seedN = 1) {
  const { W, Ht, ow, os, soot = 0 } = dims, deep = dims.deep ?? RAIL.depth;
  let sd = 9973 + Math.abs(Math.floor(seedN)) * 7919;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const pos = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, hex, k) => {
    c.setHex(hex).multiplyScalar(k);
    for (const p of [a, b, d]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }
  };
  // a solid of 8 corners (0-3 round the back, 4-7 the same round the front), every face turned to face out;
  // its back is left off when it lies against the wall
  const solid = (P, hex, k, back = false) => {
    const m = [0, 1, 2].map((i) => P.reduce((s, p) => s + p[i], 0) / 8);
    const faces = [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    if (back) faces.push([0, 1, 2, 3]);
    for (const f of faces) {
      let [a, b, d, e] = f.map((i) => P[i]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const fc = [0, 1, 2].map((i) => (a[i] + b[i] + d[i] + e[i]) / 4);
      if (n[0] * (fc[0] - m[0]) + n[1] * (fc[1] - m[1]) + n[2] * (fc[2] - m[2]) < 0) [b, e] = [e, b];
      tri(a, b, d, hex, k); tri(a, d, e, hex, k);
    }
  };
  // a slab between two outlines at z0 and z1: q is [[x, y] x4] round the face
  const slab = (q, z0, z1, hex, k, back) => solid([...q.map(([x, y]) => [x, y, z0]), ...q.map(([x, y]) => [x, y, z1])], hex, k, back);
  const box = (x0, x1, y0, y1, z0, z1, hex, k) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, hex, k, true);
  // weathering: damp at the foot, and soot over the arch where the smoke rolls up the face
  const tone = (x, y) => {
    let k = 0.92 + rnd() * 0.14;
    if (y < 0.9) k *= 0.88;
    if (soot && y > os) k *= 1 - soot * 0.45 * Math.exp(-((Math.hypot(x / 1.6, y - (os + ow + 0.5)) / 3.2) ** 2));
    return k;
  };

  // the wall: mortar on its face, an arched hole lined back into the hill
  const face = new THREE.Shape();
  face.moveTo(-W, -1.5); face.lineTo(W, -1.5); face.lineTo(W, Ht); face.lineTo(-W, Ht); face.lineTo(-W, -1.5);
  const hole = new THREE.Path();
  hole.moveTo(-ow, -1.5); hole.lineTo(ow, -1.5); hole.lineTo(ow, os); hole.absarc(0, os, ow, 0, Math.PI, false); hole.lineTo(-ow, -1.5);
  face.holes.push(hole);
  let wall = new THREE.ExtrudeGeometry(face, { depth: deep, bevelEnabled: false, curveSegments: 13 });
  wall.translate(0, 0, -deep);
  if (wall.index) wall = wall.toNonIndexed();
  const WP = wall.attributes.position;
  for (const g of wall.groups) for (let i = g.start; i < g.start + g.count; i += 3) {
    const t = [0, 1, 2].map((j) => [WP.getX(i + j), WP.getY(i + j), WP.getZ(i + j)]);
    const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
    const inHole = Math.abs(cx) < ow + 0.01 && (cy < os || Math.hypot(cx, cy - os) < ow + 0.01);
    tri(t[0], t[1], t[2], g.materialIndex === 0 ? MORTAR : inHole ? LINING : WALL_END, 1);
  }
  // and darkness at the back of it
  box(-ow - 0.05, ow + 0.05, -1.5, os + ow + 0.1, -deep + 0.1, -deep + 0.2, DARK, 1);   // (a thin slab, closed all round)

  // the voussoirs: wedges round the arch, the middle one the keystone, standing up past the rest
  const N = 13, R = ow + RING_W;
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI, a1 = ((k + 1) / N) * Math.PI, key = k === (N - 1) / 2;
    const ro = R + (key ? KEY_UP : 0), at = (a, r) => [Math.cos(a) * r, os + Math.sin(a) * r];
    const q = [at(a0, ow), at(a0, ro), at(a1, ro), at(a1, ow)];
    // a joint between neighbours: pull each side in along the ring (the first and last sit flat on their imposts)
    const j = JOINT / ow;
    if (k > 0) { q[0] = at(a0 + j, ow); q[1] = at(a0 + JOINT / ro, ro); }
    if (k < N - 1) { q[3] = at(a1 - j, ow); q[2] = at(a1 - JOINT / ro, ro); }
    const mid = at((a0 + a1) / 2, (ow + ro) / 2);
    slab(q, 0, key ? OUT.key : OUT.ring, key ? 0x7a6e62 : pick(RING_STONE), tone(mid[0], mid[1]));
  }
  // where the stone coursing has to stop at height y: half its width round the arch (with the keystone's rise)
  const clear = (y) => {
    if (y <= os) return ow;
    for (let x = 0; x <= R + KEY_UP + 0.3; x += 0.02) {
      const a = Math.atan2(y - os, x), key = Math.abs(a - Math.PI / 2) < Math.PI / N / 2 + 0.03;
      if (Math.hypot(x, y - os) >= (key ? R + KEY_UP : R) + 0.06) return x;
    }
    return R + KEY_UP + 0.3;
  };

  // the face stone, course by course: a course boundary exactly at the springing, the course below it ending in the imposts
  const nB = Math.max(3, Math.round(os / 0.75)), ch = os / nB;
  const ix = R + IMPOST_X;   // the imposts reach this far out from the middle
  for (let r = 0, y0 = 0; y0 < Ht - 0.05; r++, y0 += ch) {
    const y1 = Math.min(Ht, y0 + ch), impostRow = Math.abs(y1 - os) < 1e-6;
    // the inner edge of the coursing in this course, in 4 slices (so stones cut round the arch follow its curve)
    const ys = [0, 1, 2, 3, 4].map((s) => y0 + (s / 4) * (y1 - y0));
    const xs = ys.map((y, s) => impostRow ? ix : clear(s === 0 ? y + 1e-6 : s === 4 ? y - 1e-6 : y));
    const open = y1 <= os || xs.some((x) => x > 0.05);
    // lay stones from an outer edge inwards; the last is cut to the arch; odd courses start with a short stone
    const lay = (sgn) => {
      let x = W, first = true;
      const inner = Math.max(...xs);
      while (x > (open ? inner : 0) + 0.05) {
        let L = first ? (r % 2 ? 0.5 + rnd() * 0.4 : 1.1 + rnd() * 0.6) : 0.9 + rnd() * 0.8;
        first = false;
        const stop = open ? inner : 0;
        if (x - L - stop < 0.45) L = x - stop;   // too little left over: this one runs on to the edge
        const xa = x - L, hex = pick(STONE), k = tone(sgn * (x - L / 2), (y0 + y1) / 2);
        const cut = open && xa <= inner + 1e-6;
        const sx = (v) => sgn * v;
        if (!cut) slab([[sx(xa + JOINT), y0 + JOINT], [sx(x - JOINT), y0 + JOINT], [sx(x - JOINT), y1 - JOINT], [sx(xa + JOINT), y1 - JOINT]], 0, OUT.block, hex, k);
        else for (let s = 0; s < 4; s++) {   // cut to the arch: four slices, each following the curve
          const ya = s === 0 ? y0 + JOINT : ys[s], yb = s === 3 ? y1 - JOINT : ys[s + 1];
          slab([[sx(xs[s] + JOINT), ya], [sx(x - JOINT), ya], [sx(x - JOINT), yb], [sx(xs[s + 1] + JOINT), yb]], 0, OUT.block, hex, k);
        }
        x = xa;
      }
    };
    if (open) { lay(1); lay(-1); }
    else {   // above the arch: one course right across
      let x = -W, first = true;
      while (x < W - 0.05) {
        let L = first ? (r % 2 ? 0.5 + rnd() * 0.4 : 1.1 + rnd() * 0.6) : 0.9 + rnd() * 0.8;
        first = false;
        if (W - (x + L) < 0.45) L = W - x;
        slab([[x + JOINT, y0 + JOINT], [x + L - JOINT, y0 + JOINT], [x + L - JOINT, y1 - JOINT], [x + JOINT, y1 - JOINT]], 0, OUT.block, pick(STONE), tone(x + L / 2, (y0 + y1) / 2));
        x += L;
      }
    }
    // the imposts the arch springs from, one each side, as tall as their course
    if (impostRow) for (const sgn of [1, -1]) {
      const xa = sgn * ow, xb = sgn * ix;
      slab([[Math.min(xa, xb), y0 + JOINT], [Math.max(xa, xb), y0 + JOINT], [Math.max(xa, xb), y1], [Math.min(xa, xb), y1]], 0, OUT.impost, 0x7a6f63, tone(xa, y0));
    }
  }

  // the coping: a row of capstones along the top, overhanging the face; the hillside comes down behind it
  for (let x = -(W + 0.4), first = true; x < W + 0.35;) {
    let L = first ? 0.8 + rnd() * 0.6 : 1.3 + rnd() * 0.6;
    first = false;
    if (W + 0.4 - (x + L) < 0.5) L = W + 0.4 - x;
    box(x + 0.01, x + L - 0.01, Ht, Ht + 0.5, -1.2, 0.2, pick(COPING), tone(x + L / 2, Ht + 0.25));
    x += L;
  }
  box(-(W + 0.2), W + 0.2, Ht, Ht + 0.4, -deep, -1.2, EARTH, 0.95);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
const portalMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// a tunnel mouth at (x, z), facing the way (fx, fz); dims is one of PORTALS
export function portal(scene, x, z, fx, fz, dims = PORTALS.rail) {
  const m = new THREE.Mesh(portalGeometry(dims, Math.round(Math.abs(x * 31 + z * 17))), portalMat);
  m.castShadow = m.receiveShadow = true;
  m.position.set(x, 0, z);
  m.rotation.y = Math.atan2(fx, fz);
  scene.add(m);
  return m;
}

export function buildRailway(scene) {
  if (!isFinite(RAIL.north) || !isFinite(RAIL.west)) return null;
  const path = railPath(1);
  // run each end on into its tunnel, so the rails go into the dark
  const first = path[0], last = path[path.length - 1];
  path.unshift({ ...first, z: first.z - RAIL.depth + 0.2 });
  path.push({ ...last, x: last.x - RAIL.depth + 0.2 });
  const pos = [], col = [];
  // the gravel bed, with a darker, oil-stained middle
  ribbon(path, [[-2.1, 0.02], [-1.45, 0.3], [-0.6, 0.32], [0.6, 0.32], [1.45, 0.3], [2.1, 0.02]], [0x7a7066, 0x857b70, 0x6a6058, 0x857b70, 0x7a7066], pos, col);
  // the rails: rusty sides, a worn top
  for (const s of [-1, 1]) {
    const o = s * GAUGE;
    ribbon(path, [[o - 0.04, TIE_TOP], [o - 0.04, RAIL_TOP], [o + 0.04, RAIL_TOP], [o + 0.04, TIE_TOP]], [0x613f2e, 0xb0a697, 0x613f2e], pos, col);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const track = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  track.receiveShadow = true;
  scene.add(track);
  // the ties, every 0.7 m, a little askew and each its own weathered shade
  const ties = railPath(0.7);
  const tieMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.2, 0.24), new THREE.MeshLambertMaterial({ flatShading: true }), ties.length);
  const d = new THREE.Object3D(), c = new THREE.Color(), shades = [0x5a4030, 0x4e3828, 0x64493a, 0x544034, 0x6a5444];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ties.forEach((p, i) => {
    d.position.set(p.x, TIE_TOP - 0.1, p.z);   // (bedded in the gravel, not resting on it)
    d.rotation.set(0, Math.atan2(p.dx, p.dz) + (rnd() - 0.5) * 0.08, 0);
    d.updateMatrix();
    tieMesh.setMatrixAt(i, d.matrix);
    tieMesh.setColorAt(i, c.setHex(shades[Math.floor(rnd() * shades.length)]));
  });
  tieMesh.receiveShadow = true;
  scene.add(tieMesh);
  // Cast tie plates with a dark base and a polished running surface.
  const plates = new THREE.InstancedMesh(new THREE.BoxGeometry(.31,.043,.21),new THREE.MeshLambertMaterial({color:0x473932}),ties.length*2);
  const ballast = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({flatShading:true}),ties.length*4);
  ties.forEach((p,i)=>{
    for(let j=0;j<2;j++){
      const side=j?1:-1, off=side*GAUGE;
      d.position.set(p.x+p.dz*off,TIE_TOP+.012,p.z-p.dx*off);
      d.rotation.set(0,Math.atan2(p.dx,p.dz),0);d.scale.setScalar(1);d.updateMatrix();
      plates.setMatrixAt(i*2+j,d.matrix);
      for(let k=0;k<2;k++){
        const o=1.28+rnd()*.67,along=rnd()*.7-.35;
        d.position.set(p.x+side*p.dz*o+p.dx*along,.315-Math.max(0,o-1.45)*.43,p.z-side*p.dx*o+p.dz*along);
        d.scale.set(.085+rnd()*.12,.058+rnd()*.07,.095+rnd()*.14);
        d.rotation.set(.15,rnd()*6,.24);d.updateMatrix();
        ballast.setMatrixAt(i*4+j*2+k,d.matrix);
        ballast.setColorAt(i*4+j*2+k,c.setHex([0x74695e,0x998b79,0x594f47,0x84766b][Math.floor(rnd()*4)]));
      }
    }
  });
  scene.add(plates,ballast);
  // the tunnel mouths: the north one faces south down the track, the west one faces east back along it
  portal(scene, RAIL.x, RAIL.north, 0, 1);
  portal(scene, RAIL.west, RAIL.westZ, 1, 0);
  return { track, ties: tieMesh };
}

// ---------- The train's moose herald (the train itself is in main.js, built like the other vehicles) ----------
// The moose herald on the freight cars: a faded cream ring round a bull moose standing tall in profile, head up,
// facing the way the car's front is: long legs, a high hump over the shoulders, the bell under the chin and broad
// palmate antlers.
export function mooseTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = g.strokeStyle = '#e6dcc0';
  g.lineWidth = 10;
  g.beginPath(); g.arc(128, 128, 117, 0, Math.PI * 2); g.stroke();
  g.translate(128, 136); g.scale(0.8, 0.8); g.translate(-120, -120);
  const poly = (pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  poly(MOOSE_BODY);
  poly(MOOSE_EAR);
  // the antlers, big and broad, spreading from the top of the head
  g.save(); g.translate(84, 62); g.scale(1.35, 1.35); g.translate(-84, -62);
  poly(MOOSE_ANTLER_FAR);
  poly(MOOSE_ANTLER_NEAR);
  g.restore();
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  return t;
}
// the outline, clockwise from the tip of the muzzle (facing left, hooves on y = 222)
const MOOSE_BODY = [
  34, 98, 38, 106, 58, 104, 74, 100,                       // muzzle, jaw, throat
  78, 118, 84, 121, 87, 106,                               // the bell
  98, 126, 96, 140,                                        // neck and chest
  98, 170, 97, 200, 95, 218, 104, 222, 105, 200, 106, 170, 108, 150,   // near foreleg
  112, 150, 114, 170, 114, 200, 113, 218, 122, 222, 122, 200, 122, 168, 125, 148,   // far foreleg
  150, 150, 172, 146,                                      // belly
  176, 160, 178, 180, 172, 200, 170, 218, 179, 222, 181, 200, 187, 182,   // near hind leg, with its hock
  189, 170, 191, 182, 187, 200, 186, 218, 195, 222, 197, 200, 201, 178, 203, 160,   // far hind leg
  206, 140, 208, 118, 211, 110, 204, 104,                  // rump and tail
  190, 96, 160, 92, 134, 86, 118, 74, 112, 68,             // back, rising to the hump
  100, 70, 90, 64, 82, 60,                                 // withers, neck, poll
  70, 68, 52, 80, 38, 90,                                  // the long face
];
const MOOSE_EAR = [82, 64, 92, 46, 97, 62];
// broad palms with tines along their top edges: one swept back and up, one reaching forward
const MOOSE_ANTLER_FAR = [80, 62, 82, 46, 78, 34, 84, 30, 88, 38, 90, 22, 96, 28, 100, 14, 106, 26, 113, 12, 118, 26, 126, 16, 128, 30, 137, 24, 134, 40, 122, 50, 106, 56, 94, 62, 86, 66];
const MOOSE_ANTLER_NEAR = [82, 60, 68, 52, 56, 48, 46, 40, 54, 38, 50, 28, 58, 28, 62, 36, 64, 24, 72, 28, 72, 40, 80, 46];
