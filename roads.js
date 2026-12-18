// The old two-lane highway across the zone: faded blacktop draped over the ground, a dotted yellow line down the
// middle. Its course is in world.js (ROAD_PTS). At its west end it goes into a stone tunnel in the foothills.
import * as THREE from 'three';
import { ROAD_PTS, ROAD_HALF, ROAD_TUNNEL, heightAt } from './world.js';
import { portal } from './railway.js';

const DASH = 3, GAP = 6;           // the centre line: 3 m of yellow, 6 m of gap
const LINE_HALF = 0.09;            // half the width of the yellow
const LIFT = 0.07;                 // how far the blacktop sits above the ground
const MAX_H = 6;                   // the road stops where the land climbs into the hills

export function buildRoads(scene) {
  const pos = [], col = [], c = new THREE.Color();
  const quad = (a, b, d, e, hex) => {   // two triangles, a b on one cross-section, d e on the next
    c.setHex(hex);
    for (const p of [a, b, d, b, e, d]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }   // (wound to face up)
  };
  // cross-sections along the road: the middle, and the unit normal to its left
  // (on into the tunnel at the west end, nearly to the dark at its back)
  const end = ROAD_PTS[ROAD_PTS.length - 1], pts = [...ROAD_PTS];
  for (let k = 1.5; k <= ROAD_TUNNEL.depth - 0.5; k += 1.5) pts.push({ x: end.x + end.dx * k, z: end.z + end.dz * k, dx: end.dx, dz: end.dz, s: end.s + k });
  const secs = pts.map((p) => ({ x: p.x, z: p.z, nx: -p.dz, nz: p.dx, s: p.s, ok: heightAt(p.x, p.z) < MAX_H }));
  const at = (S, o, h) => [S.x + S.nx * o, Math.max(heightAt(S.x + S.nx * o, S.z + S.nz * o), 0) + h, S.z + S.nz * o];
  for (let i = 0; i < secs.length - 1; i++) {
    const A = secs[i], B = secs[i + 1];
    if (!A.ok || !B.ok) continue;
    // the blacktop in two lanes, each a slightly different, patchy grey; a pale crumbling edge each side
    const patch = ((i * 7919) % 13) / 13, grey = [0x3e3b38, 0x423f3b, 0x3a3734][Math.floor(patch * 3)];
    const cuts = [-ROAD_HALF - 0.35, -ROAD_HALF, -0.05, 0.05, ROAD_HALF, ROAD_HALF + 0.35];
    const hexes = [0x7a6e5c, grey, grey, (patch > 0.5 ? 0x45423e : grey), 0x7a6e5c];
    const lifts = [LIFT * 0.5, LIFT, LIFT, LIFT, LIFT, LIFT * 0.5];   // the crumbling edges slope down from the blacktop, meeting it exactly
    for (let k = 0; k < hexes.length; k++) {
      quad(at(A, cuts[k], lifts[k]), at(A, cuts[k + 1], lifts[k + 1]), at(B, cuts[k], lifts[k]), at(B, cuts[k + 1], lifts[k + 1]), hexes[k]);
    }
    // the dotted yellow line, faded
    if (A.s % (DASH + GAP) < DASH) quad(at(A, -LINE_HALF, LIFT + 0.015), at(A, LINE_HALF, LIFT + 0.015), at(B, -LINE_HALF, LIFT + 0.015), at(B, LINE_HALF, LIFT + 0.015), 0xc9a632);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }));
  mesh.receiveShadow = true;
  // the tunnel mouth: the railway's design, wide enough for both lanes
  portal(scene, ROAD_TUNNEL.x, ROAD_TUNNEL.z, ROAD_TUNNEL.fx, ROAD_TUNNEL.fz, { W: 13, Ht: 13.5, ow: ROAD_HALF + 0.9, os: 4.2 });
  scene.add(mesh);
  return mesh;
}
