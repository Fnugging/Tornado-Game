// ---------- The railway: an old single track down the west side of the plains (its route is in world.js) ----------
// A gravel bed, weathered timber ties and two rusty rails, from a stone tunnel mouth in the northern range to another
// in the western range. Scenery only: the storm passes over it.
import * as THREE from 'three';
import { RAIL, railPath } from './world.js';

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

// a stone tunnel mouth at (x, z), facing the way (fx, fz): a headwall with an arched opening, lined back into the
// hill (RAIL.depth metres) and dark inside. dims (optional) sizes it: half width W, height Ht, the opening's half width
// ow and the height its arch springs from os (the road's tunnel is wider).
export function portal(scene, x, z, fx, fz, dims = {}) {
  const g = new THREE.Group(), deep = dims.deep ?? RAIL.depth;
  const W = dims.W ?? 11, Ht = dims.Ht ?? 10.5, ow = dims.ow ?? 2.7, os = dims.os ?? 3.8;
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
