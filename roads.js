// The old two-lane highways across the plains: faded blacktop draped over the ground, a dotted yellow line
// down the middle. Their course is in world.js (ROADS).
import * as THREE from 'three';
import { ROADS, ROAD_HALF, BOUNDS, heightAt } from './world.js';

const STEP = 1.5;                  // metres between cross-sections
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
  for (const R of ROADS) {
    // cross-sections along the road: middle, and the unit normal pointing to the +z side
    const secs = [];
    for (let x = BOUNDS.x0; x <= BOUNDS.x1 + 0.01; x += STEP) {
      const z = R.z(x), s = R.dz(x), l = Math.hypot(1, s);
      secs.push({ x, z, nx: -s / l, nz: 1 / l, ok: heightAt(x, z) < MAX_H });
    }
    const at = (S, o, h) => [S.x + S.nx * o, Math.max(heightAt(S.x + S.nx * o, S.z + S.nz * o), 0) + h, S.z + S.nz * o];
    let along = 0;
    for (let i = 0; i < secs.length - 1; i++) {
      const A = secs[i], B = secs[i + 1];
      const len = Math.hypot(B.x - A.x, B.z - A.z);
      if (A.ok && B.ok) {
        // the blacktop in two lanes, each a slightly different, patchy grey; a pale crumbling edge each side
        const patch = ((i * 7919) % 13) / 13, grey = [0x3e3b38, 0x423f3b, 0x3a3734][Math.floor(patch * 3)];
        const cuts = [-ROAD_HALF - 0.35, -ROAD_HALF, -0.05, 0.05, ROAD_HALF, ROAD_HALF + 0.35];
        const hexes = [0x7a6e5c, grey, grey, (patch > 0.5 ? 0x45423e : grey), 0x7a6e5c];
        for (let k = 0; k < hexes.length; k++) {
          const lift = k === 0 || k === hexes.length - 1 ? LIFT * 0.5 : LIFT;
          quad(at(A, cuts[k], lift), at(A, cuts[k + 1], lift), at(B, cuts[k], lift), at(B, cuts[k + 1], lift), hexes[k]);
        }
        // the dotted yellow line, faded
        const m = along % (DASH + GAP);
        if (m < DASH) quad(at(A, -LINE_HALF, LIFT + 0.015), at(A, LINE_HALF, LIFT + 0.015), at(B, -LINE_HALF, LIFT + 0.015), at(B, LINE_HALF, LIFT + 0.015), 0xc9a632);
      }
      along += len;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
