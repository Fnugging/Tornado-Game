// ---------- Tall grass ----------
// Painted on the ground in the World Builder. It sways in the wind, leans round the storm as it comes near, and is laid flat where the
// storm's foot has passed; it stays down until the world is reset. Where it grows is worked out from the strokes alone (land.cover in
// main.js passes them on), so undo, saves and the other player's screen all agree. Drawn in square patches, one draw call each.
import * as THREE from 'three';
import { Builder } from './models.js';

export const TALL = {
  height: 2.3, cap: 60000,      // metres; the most clumps on one map
  wide: 1.55, min: 1.6,         // half the cleared path's width, against the funnel's foot, and never less than this (metres)
  reach: 2.6,                   // how far out it leans, in path widths
  fall: .3, sway: .1,           // seconds to go down; how far the wind rocks it
  near: 110, far: 420, thin: .35,   // patches thin out between these distances from the camera, down to this share
};
const STEP = .8, SIDE = 30, FULL = SIDE * SIDE, SIZE = STEP * SIDE;   // clumps' spacing; clumps along a patch's side
const hash = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const id = (i, j) => (i + 5000) * 10000 + j + 5000;
const TINTS = [0x8c9444, 0xa39a48, 0xbca655, 0xccb062];

function clump() {   // bent, tapering blades, dark at the root and straw at the tip, three of them carrying seed heads
  const b = new Builder(), V = THREE.Vector3;
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + hash(i, 1, 1), dx = Math.cos(a), dz = Math.sin(a), out = .05 + .5 * Math.sqrt(hash(i, 2, 1)), h = TALL.height * (.58 + .42 * hash(i, 3, 1)), lean = .16 + .5 * hash(i, 4, 1), w = .03 + .016 * hash(i, 5, 1);
    const p = (t, side) => new V(dx * (out + lean * t * t) - dz * side * w, t * h, dz * (out + lean * t * t) + dx * side * w);
    const l = p(.55, -.8), r = p(.55, .8);
    b.quad(p(-.08, -1), p(-.08, 1), r, l, [.68, .7, .55]);
    b.tri(l, r, p(1, 0), [1.16, 1.1, .94]);
    if (i % 4 === 1) { const s = p(.84, -1.05), e = p(.84, 1.05); b.tri(s, e, p(1.1, 0), [1.3, 1.12, .8]); }
  }
  return b.geometry();
}

export function makeTallGrass({ scene, camera, land, bare }) {   // bare(x, z): nothing grows there (roads, water)
  const plants = new Map(), patches = new Map(), dirty = new Set(), cuts = new Map(), blade = clump();
  const U = { uT: { value: 0 }, uStorm: { value: new THREE.Vector4(0, 0, 0, 0) } };   // x, z, path half-width, how hard it blows
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cut; uniform float uT; uniform vec4 uStorm;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(position.x * .8, 1., position.z * .8));')   // (lit like the ground, so a field doesn't glitter)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        {
          mat4 I = instanceMatrix; vec2 at = I[3].xz; float k = max(0., position.y / ${TALL.height.toFixed(2)}), tall = length(I[1].xyz) * position.y;
          float gust = sin(uT * 1.3 + at.x * .19 + at.y * .11) + .45 * sin(uT * 2.9 + at.x * .8 - at.y * .5);
          vec2 bend = vec2(.86, .5) * (gust + .5) * ${TALL.sway.toFixed(2)};
          vec2 off = at - uStorm.xy; float d = max(length(off), .01), by = uStorm.w * (1. - smoothstep(uStorm.z * .8, uStorm.z * ${TALL.reach.toFixed(1)}, d)); off /= d;
          bend += (vec2(-off.y, off.x) * .8 + off * .35) * by * (1. + .2 * sin(uT * 17. + at.x * 3.));
          float down = clamp((uT - cut.x) / ${TALL.fall.toFixed(2)}, 0., 1.);
          bend = mix(bend, vec2(cos(cut.y), sin(cut.y)), down);
          float b = min(length(bend), 1.);
          transformed.y *= mix(1. - .45 * b * b, .07, down);
          vec2 push = bend * k * mix(k, .55, down) * tall * mix(1., .8, down);
          transformed.x += dot(I[0].xz, push) / dot(I[0].xyz, I[0].xyz);
          transformed.z += dot(I[2].xz, push) / dot(I[2].xyz, I[2].xyz);
        }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), c2 = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  let solid = null, now = 0, last = null;
  const home = (i, j) => Math.floor(i / SIDE) + ',' + Math.floor(j / SIDE);

  function touch(x, z, r) {   // patches under the brush are drawn up again at the next flush
    for (let a = Math.floor((x - r) / SIZE); a <= (x + r) / SIZE; a++) for (let b = Math.floor((z - r) / SIZE); b <= (z + r) / SIZE; b++) dirty.add(a + ',' + b);
  }
  function stamp([tool, x, z, r, strength]) {
    if (tool === 'tallgrass') {
      const thick = .55 + .45 * Math.max(0, (strength - 1) / 11) ** .6;
      let near = null, best = Infinity, any = false;
      for (let i = Math.floor((x - r) / STEP) - 1; i <= (x + r) / STEP; i++) for (let j = Math.floor((z - r) / STEP) - 1; j <= (z + r) / STEP; j++) {
        const X = (i + hash(i, j, 1)) * STEP, Z = (j + hash(i, j, 2)) * STEP, d = Math.hypot(X - x, Z - z);
        if (d < best) { best = d; near = [i, j, X, Z]; }
        if (d <= r && hash(i, j, 3) < thick) { any = true; add(i, j, X, Z); }
      }
      if (!any && r < 1.5) add(...near);   // even the smallest brush plants something
      touch(x, z, r + 1);
    } else if (['mow', 'erase', 'restore', 'dirt'].includes(tool)) {
      if (!plants.size) return;
      for (let i = Math.floor((x - r) / STEP) - 1; i <= (x + r) / STEP; i++) for (let j = Math.floor((z - r) / STEP) - 1; j <= (z + r) / STEP; j++) {
        const o = plants.get(id(i, j));
        if (o && Math.hypot(o.x - x, o.z - z) <= r) { land.keepIn(plants, id(i, j)); plants.delete(id(i, j)); }
      }
      touch(x, z, r + 1);
    } else if (plants.size && tool !== 'tufts') touch(x, z, r + 14);   // the ground moved, or water came
  }
  function add(i, j, x, z) { const k = id(i, j); if (!plants.has(k) && plants.size < TALL.cap) land.keepIn(plants, k), plants.set(k, { i, j, x, z }); }

  function draw(key) {
    const [a, b] = key.split(',').map(Number), list = [];
    let P = patches.get(key);
    const C = solid?.near((a + .5) * SIZE, (b + .5) * SIZE, SIZE) || [];
    for (let i = a * SIDE; i < (a + 1) * SIDE; i++) for (let j = b * SIDE; j < (b + 1) * SIDE; j++) {
      const o = plants.get(id(i, j)); if (!o || bare(o.x, o.z)) continue;
      const y = land.surfaceY(o.x, o.z);
      if (C.length && (solid.inside(C, o.x, y + .35, o.z) || solid.inside(C, o.x, y + .9, o.z))) continue;
      list.push({ ...o, y, n: hash(i, j, 8) });
    }
    if (!list.length) { if (P) { P.list = []; P.mesh.visible = false; P.mesh.count = 0; } return; }
    if (!P) {
      const geo = new THREE.BufferGeometry();
      for (const [n, at] of Object.entries(blade.attributes)) geo.setAttribute(n, at.clone());
      if (blade.index) geo.setIndex(blade.index.clone());
      geo.setAttribute('cut', new THREE.InstancedBufferAttribute(new Float32Array(FULL * 2), 2));
      const mesh = new THREE.InstancedMesh(geo, mat, FULL);
      mesh.setColorAt(0, c); mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.boundingSphere = new THREE.Sphere();
      scene.add(mesh); patches.set(key, P = { mesh, list, cut: geo.attributes.cut });
    }
    list.sort((u, v) => u.n - v.n);   // (in no order on the ground, so drawing only the first of them thins it evenly)
    let lo = Infinity, hi = -Infinity;
    list.forEach((o, n) => {
      const { i, j, x, y, z } = o, w = .85 + .5 * hash(i, j, 4), h = .75 + .4 * hash(i, j, 6), band = .5 + .3 * Math.sin(x * .11 + z * .05) + .2 * Math.sin(z * .17 - x * .06), t = Math.min(2.99, Math.max(0, band * 2.2 + hash(i, j, 7) * .8)), f = Math.floor(t);
      P.mesh.setMatrixAt(n, m.compose(p.set(x, y - .02, z), q.setFromAxisAngle(up, hash(i, j, 5) * 6.283), s.set(w, h, w)));
      P.mesh.setColorAt(n, c.setHex(TINTS[f]).lerp(c2.setHex(TINTS[f + 1]), t - f));
      const was = cuts.get(id(i, j)); P.cut.setXY(n, was ? was[0] : 1e9, was ? was[1] : 0);
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    });
    P.list = list; P.mesh.count = list.length; P.mesh.visible = true;
    P.mesh.boundingSphere.set(new THREE.Vector3((a + .5) * SIZE, (lo + hi) / 2 + 1.2, (b + .5) * SIZE), Math.hypot(SIZE * .75, (hi - lo) / 2 + 3));
    P.mesh.instanceMatrix.needsUpdate = P.mesh.instanceColor.needsUpdate = P.cut.needsUpdate = true;
  }
  return {
    stamp, touch,
    reset() { plants.clear(); for (const k of patches.keys()) dirty.add(k); },
    flush() { for (const k of dirty) draw(k); dirty.clear(); },
    settle(cover) { solid = cover; for (const k of patches.keys()) dirty.add(k); this.flush(); solid = null; },   // once the buildings are up: none grows through their floors
    regrow() { cuts.clear(); last = null; for (const P of patches.values()) { for (let n = 0; n < P.list.length; n++) P.cut.setXY(n, 1e9, 0); P.cut.needsUpdate = true; } },
    // storm: where its foot is and how wide, or null when there's none on the ground
    update(dt, storm) {
      U.uT.value = now += dt;
      if (!plants.size) { last = null; return; }
      for (const P of patches.values()) if (P.list.length) {
        const d = P.mesh.boundingSphere.center.distanceTo(camera.position), k = Math.min(1, Math.max(0, (d - TALL.near) / (TALL.far - TALL.near)));
        P.mesh.count = Math.ceil(P.list.length * (1 - (1 - TALL.thin) * k));
      }
      if (!storm) { U.uStorm.value.w = 0; last = null; return; }
      const { x, z } = storm, w = Math.max(TALL.min, storm.r * TALL.wide);
      U.uStorm.value.set(x, z, w, 1);
      if (!last || Math.hypot(x - last.x, z - last.z) > 25) last = { x, z };
      const ax = last.x, az = last.z, dx = x - ax, dz = z - az, L = dx * dx + dz * dz, R = w + SIZE * .75;
      for (const P of patches.values()) {
        const o = P.mesh.boundingSphere.center;
        if (!P.list.length || o.x < Math.min(ax, x) - R || o.x > Math.max(ax, x) + R || o.z < Math.min(az, z) - R || o.z > Math.max(az, z) + R) continue;
        let hit = false;
        P.list.forEach((g, n) => {
          if (P.cut.getX(n) < 1e8) return;
          const t = L ? Math.min(1, Math.max(0, ((g.x - ax) * dx + (g.z - az) * dz) / L)) : 0, u = g.x - ax - dx * t, v = g.z - az - dz * t, edge = w * (.86 + .28 * g.n);   // (a ragged edge)
          if (u * u + v * v > edge * edge) return;
          const a = Math.atan2(u, -v) + (hash(g.i, g.j, 9) - .5) * 1.1;   // laid the way the wind turns
          P.cut.setXY(n, now, a); cuts.set(id(g.i, g.j), [now, a]); hit = true;
        });
        if (hit) P.cut.needsUpdate = true;
      }
      last = { x, z };
    },
    count: () => ({ clumps: plants.size, flat: cuts.size, patches: [...patches.values()].filter((P) => P.list.length).length, tris: (blade.index ? blade.index.count : blade.attributes.position.count) / 3 }),
  };
}
