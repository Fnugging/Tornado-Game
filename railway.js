// ---------- The railway: an old single track down the west side of the plains (its route is in world.js) ----------
// A gravel bed, weathered timber ties and two rusty rails, from a stone tunnel mouth in the northern range to another
// in the western range. Scenery only: the storm passes over it.
import * as THREE from 'three';
import { RAIL, railPath, railAt } from './world.js';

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
      pos.push(...p00, ...p10, ...p01, ...p01, ...p10, ...p11);
      c.setHex(colours[k % colours.length]);
      for (let v = 0; v < 6; v++) col.push(c.r, c.g, c.b);
    }
  }
}

// a stone tunnel mouth at (x, z), facing the way (fx, fz): a headwall with an arched opening, lined back into the
// hill (RAIL.depth metres) and dark inside
function portal(scene, x, z, fx, fz) {
  const g = new THREE.Group(), deep = RAIL.depth;
  const W = 11, Ht = 10.5, ow = 2.7, os = 3.8;   // half width, height; the opening's half width and the height its arch springs from
  const face = new THREE.Shape();
  face.moveTo(-W, -1.5); face.lineTo(W, -1.5); face.lineTo(W, Ht); face.lineTo(-W, Ht); face.lineTo(-W, -1.5);
  const hole = new THREE.Path();
  hole.moveTo(-ow, -1.5); hole.lineTo(ow, -1.5); hole.lineTo(ow, os); hole.absarc(0, os, ow, 0, Math.PI, false); hole.lineTo(-ow, -1.5);
  face.holes.push(hole);
  const stone = new THREE.MeshLambertMaterial({ color: 0x857a6e, flatShading: true });
  const lining = new THREE.MeshLambertMaterial({ color: 0x2e2924, flatShading: true });   // the tunnel's sooty inside
  const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(face, { depth: deep, bevelEnabled: false }), [stone, lining]);
  wall.position.z = -deep;   // its front at the mouth, the rest back into the hill
  wall.castShadow = wall.receiveShadow = true;
  g.add(wall);
  // the hillside over the top of it, a coping along its front, and a ring of darker voussoirs round the arch
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.4, 0.5, deep), new THREE.MeshLambertMaterial({ color: 0x7a6e60, flatShading: true }));
  top.position.set(0, Ht + 0.2, -deep / 2 - 0.6);
  g.add(top);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.8, 0.7, 1.6), new THREE.MeshLambertMaterial({ color: 0x6e655a, flatShading: true }));
  cap.position.set(0, Ht + 0.35, -0.5);
  cap.castShadow = true;
  g.add(cap);
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, os, ow + 0.8, 0, Math.PI, false);
  ringShape.lineTo(-ow, os);
  ringShape.absarc(0, os, ow, Math.PI, 0, true);
  ringShape.lineTo(ow + 0.8, os);
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape, { depth: 0.25, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: 0x6a6056, flatShading: true }));
  g.add(ring);
  // and at the back, darkness
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(ow * 2 + 0.1, os + ow + 1.6), new THREE.MeshBasicMaterial({ color: 0x080605 }));
  dark.position.set(0, (os + ow + 1.6) / 2 - 1.5, -deep + 0.2);
  g.add(dark);
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(fx, fz);
  scene.add(g);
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
    ribbon(path, [[o - 0.04, TIE_TOP], [o - 0.04, RAIL_TOP], [o + 0.04, RAIL_TOP], [o + 0.04, TIE_TOP]], [0x5e3e2a, 0x8a7a6a, 0x5e3e2a], pos, col);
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
  const tieMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.13, 0.24), new THREE.MeshLambertMaterial({ flatShading: true }), ties.length);
  const d = new THREE.Object3D(), c = new THREE.Color(), shades = [0x5a4030, 0x4e3828, 0x64493a, 0x544034, 0x6a5444];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ties.forEach((p, i) => {
    d.position.set(p.x, TIE_TOP - 0.065, p.z);
    d.rotation.set(0, Math.atan2(p.dx, p.dz) + (rnd() - 0.5) * 0.08, 0);
    d.updateMatrix();
    tieMesh.setMatrixAt(i, d.matrix);
    tieMesh.setColorAt(i, c.setHex(shades[Math.floor(rnd() * shades.length)]));
  });
  tieMesh.receiveShadow = true;
  scene.add(tieMesh);
  // the tunnel mouths: the north one faces south down the track, the west one faces east back along it
  portal(scene, RAIL.x, RAIL.north, 0, 1);
  portal(scene, RAIL.west, RAIL.westZ, 1, 0);
  return { track, ties: tieMesh };
}

// ---------- The train: an old steam locomotive pulling five boxcars, running from one tunnel to the other ----------
// It comes out of one tunnel, runs the length of the line and goes into the other; a while later it comes back the
// other way. Scenery: the storm doesn't pick it up.
const mat = (hex) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
const box = (g, w, h, l, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
const cyl = (g, r0, r1, h, x, y, z, m, along) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 12), m);
  o.position.set(x, y, z);
  if (along) o.rotation.x = Math.PI / 2;   // lying along the train
  o.castShadow = true; g.add(o); return o;
};
// a wheel on the side `side` (-1 left, 1 right), turning about the axle (the vehicle's x axis)
function wheel(v, r, side, z, m) {
  const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 12), m);
  w.rotation.z = Math.PI / 2;
  const hub = new THREE.Group();
  hub.position.set(side * (GAUGE + 0.06), r + TIE_TOP, z);
  hub.add(w);
  // a spoke bar, so you can see it turn
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, r * 1.7, 0.14), mat(0x8a7a6a));
  spoke.position.x = side * 0.09;
  hub.add(spoke);
  v.add(hub);
  v.userData.wheels.push({ hub, r });
}

// The moose herald on the boxcars: a faded cream ring round a moose in profile, facing the way the car's front is
function mooseTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = g.strokeStyle = '#e6dcc0';
  g.lineWidth = 11;
  g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.stroke();
  const poly = (pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  const ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  ell(148, 142, 52, 27);     // body
  ell(104, 124, 30, 27);     // the hump over the shoulders
  poly([80, 112, 74, 140, 100, 150, 112, 118]);               // neck
  poly([84, 110, 46, 126, 36, 140, 42, 150, 62, 147, 88, 134]);   // the long, drooping head
  poly([60, 146, 68, 170, 77, 146]);                          // the bell under the chin
  poly([86, 104, 96, 92, 98, 108]);                           // ear
  // antlers: broad flat palms with tines along their edges, one swept back, one forward
  poly([84, 106, 80, 86, 74, 66, 80, 62, 86, 76, 88, 58, 95, 58, 96, 76, 104, 62, 111, 66, 104, 82, 114, 76, 118, 82, 100, 98, 90, 108]);
  poly([80, 106, 62, 96, 48, 92, 46, 84, 56, 86, 50, 76, 57, 72, 64, 86, 70, 78, 76, 82, 76, 96]);
  // legs, and a stub of tail
  for (const [x, y] of [[92, 148], [110, 150], [168, 150], [184, 146]]) g.fillRect(x - 5, y, 10, 58);
  poly([198, 130, 208, 134, 200, 140]);
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  return t;
}

const CAR_COLOURS = [0x6e8a62, 0x9a4e40, 0x8a5634, 0x5e7a58, 0x8e4638];   // faded green, faded red, rust, green, red
function boxcar(colour, moose) {
  const v = new THREE.Group(), body = mat(colour), dark = mat(0x2a2420), L = 11;
  v.userData = { wheels: [], len: L };
  const c = new THREE.Color(colour);
  box(v, 2.9, 3.0, L, 0, 2.75, 0, body);                                   // the body
  box(v, 3.1, 0.22, L + 0.2, 0, 4.36, 0, mat(c.clone().multiplyScalar(0.7).getHex()));   // roof
  box(v, 0.6, 0.12, L - 0.6, 0, 4.52, 0, mat(0x5a4a3a));                  // the walkway along the roof
  for (const s of [-1, 1]) {
    box(v, 0.08, 2.5, 2.4, s * 1.48, 2.6, 0.4, mat(c.clone().multiplyScalar(0.8).getHex()));   // sliding doors
    for (const z of [-L / 2 + 0.6, L / 2 - 0.6]) box(v, 0.06, 2.9, 0.12, s * 1.47, 2.75, z, dark);   // corner posts
    // the moose, faded, on each side, nearer the front
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshLambertMaterial({ map: moose, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    d.position.set(s * 1.47, 2.8, 3.2);
    d.rotation.y = s * Math.PI / 2;
    if (s < 0) d.scale.x = -1;   // (so the moose faces forward on both sides)
    v.add(d);
  }
  box(v, 2.6, 0.35, L - 0.4, 0, 1.12, 0, dark);   // the frame underneath
  for (const z of [-L / 2 + 2.2, L / 2 - 2.2]) {   // two trucks of four wheels
    box(v, 2.2, 0.35, 2.4, 0, 0.95, z, dark);
    for (const s of [-1, 1]) for (const dz of [-0.75, 0.75]) wheel(v, 0.42, s, z + dz, dark);
  }
  for (const z of [-L / 2 - 0.25, L / 2 + 0.25]) box(v, 0.3, 0.3, 0.5, 0, 1.1, z, dark);   // couplers
  return v;
}

function locomotive() {
  const v = new THREE.Group(), L = 12.5, black = mat(0x2c2a28), iron = mat(0x3a3632), red = mat(0x8a3a2a), brass = mat(0xa08848);
  v.userData = { wheels: [], len: L };
  box(v, 2.6, 0.5, L - 0.5, 0, 1.15, 0, black);                          // frame
  cyl(v, 1.05, 1.05, 7.2, 0, 2.55, 1.4, black, true);                    // boiler
  cyl(v, 1.12, 1.12, 1.2, 0, 2.55, 5.4, iron, true);                     // smokebox
  box(v, 0.5, 0.5, 0.08, 0, 2.6, 6.02, iron);                            // smokebox door
  const stack = cyl(v, 0.52, 0.32, 1.5, 0, 4.2, 5.2, iron);             // the smokestack, flared at the top
  v.userData.stack = stack;
  cyl(v, 0.45, 0.5, 0.7, 0, 3.75, 2.4, brass);                           // steam dome
  cyl(v, 0.3, 0.36, 0.6, 0, 3.7, 0.4, iron);                             // sand dome
  // the headlamp
  box(v, 0.6, 0.6, 0.6, 0, 3.75, 5.75, iron);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
  lamp.position.set(0, 3.75, 6.06); v.add(lamp);
  // the cab at the back, with windows, and its roof
  box(v, 3.0, 2.8, 3.2, 0, 3.0, -3.9, black);
  box(v, 3.3, 0.22, 3.7, 0, 4.5, -3.9, iron);
  for (const s of [-1, 1]) box(v, 0.05, 0.9, 1.1, s * 1.51, 3.6, -3.4, mat(0x1a1612));
  box(v, 3.02, 0.18, 3.22, 0, 2.2, -3.9, red);                           // a red band round the cab
  // the cowcatcher at the front, a red wedge
  const cc = box(v, 2.3, 0.9, 1.4, 0, 0.95, 6.4, red);
  cc.rotation.x = -0.6;
  // running boards along the sides
  for (const s of [-1, 1]) box(v, 0.35, 0.08, 7.5, s * 1.35, 1.6, 1.4, iron);
  // three big driving wheels a side, two small ones in front, joined by a rod
  for (const s of [-1, 1]) {
    for (const z of [-1.7, 0.1, 1.9]) wheel(v, 0.78, s, z, red);
    for (const z of [3.9, 5.1]) wheel(v, 0.42, s, z, iron);
    box(v, 0.08, 0.14, 3.8, s * (GAUGE + 0.18), TIE_TOP + 0.78, 0.1, mat(0x9a9a92));
  }
  return v;
}

const TRAIN_SPEED = 9, TRAIN_GAP = 1.2, TRAIN_WAIT = 25;   // m/s; metres between cars; seconds between runs
export function buildTrain(scene) {
  if (!RAIL.len) return null;
  const moose = mooseTexture();
  const cars = [locomotive(), ...CAR_COLOURS.map((c) => boxcar(c, moose))];
  // how far behind the front of the train each one's middle is
  let back = 0;
  for (const v of cars) { v.userData.off = back + v.userData.len / 2; back += v.userData.len + TRAIN_GAP; scene.add(v); }
  // smoke from the stack: a few grey puffs, reused
  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshLambertMaterial({ color: 0x8a8680, transparent: true, opacity: 0, depthWrite: false, flatShading: true }));
    p.visible = false; p.userData.t = 99; scene.add(p); puffs.push(p);
  }
  // under way part of the way down the line, heading south, so there's a train to see from the start
  return { cars, puffs, len: back - TRAIN_GAP, dir: 1, pos: RAIL.len * 0.3, wait: 0, puffT: 0, spun: 0 };
}

const _a = {}, _b = {}, _w = new THREE.Vector3();
export function updateTrain(T, dt) {
  if (!T) return;
  if (T.wait > 0) { T.wait -= dt; return; }
  // T.pos: where the front of the train is, measured from the end it set out from
  T.pos += TRAIN_SPEED * dt;
  const far = RAIL.len + T.len + RAIL.depth + 6;
  if (T.pos > far) { T.pos = -RAIL.depth; T.dir = -T.dir; T.wait = TRAIN_WAIT; }   // in the tunnel: back the other way later
  T.spun += TRAIN_SPEED * dt;
  for (const v of T.cars) {
    const s0 = T.pos - v.userData.off, s = T.dir > 0 ? s0 : RAIL.len - s0, half = v.userData.len / 2 - 1.5;
    // out of sight inside a tunnel
    v.visible = s > -RAIL.depth - v.userData.len && s < RAIL.len + RAIL.depth + v.userData.len;
    if (!v.visible) continue;
    // sat on its two trucks, so it turns with the line
    railAt(s + T.dir * half, _a); railAt(s - T.dir * half, _b);
    v.position.set((_a.x + _b.x) / 2, 0, (_a.z + _b.z) / 2);
    v.rotation.y = Math.atan2(_a.x - _b.x, _a.z - _b.z);
    for (const w of v.userData.wheels) w.hub.rotation.x = T.spun / w.r;
  }
  // smoke: a puff every so often while the engine is out in the open, rising, spreading and fading
  const loco = T.cars[0], inside = T.pos - 6;   // how far the engine's stack is out along the line
  T.puffT -= dt;
  if (loco.visible && inside > 0 && inside < RAIL.len && T.puffT <= 0) {
    T.puffT = 0.22;
    const p = T.puffs.find((q) => q.userData.t >= 3);
    if (p) {
      loco.userData.stack.getWorldPosition(_w);
      p.position.copy(_w).setY(_w.y + 0.8);
      p.userData.t = 0; p.visible = true;
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.6, 2.2, (Math.random() - 0.5) * 0.6);
    }
  }
  for (const p of T.puffs) {
    if (p.userData.t >= 3) continue;
    const t = (p.userData.t += dt);
    p.position.addScaledVector(p.userData.v, dt);
    p.scale.setScalar(1 + t * 1.4);
    p.material.opacity = 0.55 * (1 - t / 3);
    if (t >= 3) p.visible = false;
  }
}
