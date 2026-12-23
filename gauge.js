// The Composition window's pictures (main.js: updateInventory): a pixel ring chart of what the storm is made of, and in
// its hole a short looping clip of a tornado with things flying round it, like an animated GIF.
import * as THREE from 'three';

const INK = [26, 20, 36];
const SKY = [[150, 158, 168], [173, 174, 172], [196, 189, 172], [214, 203, 174]], SAND = [[201, 154, 69], [184, 136, 58]];
const HOLE = 0.56;   // the hole's share of the ring's width (index.html sizes #compStorm to it)
const rgb = (css) => css.match(/[\d.]+/g).slice(0, 3).map(Number);

// slices: [{ share: 0..1, color: 'rgb(...)' }], clockwise from the top
export function drawRing(canvas, slices) {
  const S = canvas.width, c = S / 2, R = c - 2, r0 = R * HOLE, g = canvas.getContext('2d'), img = g.createImageData(S, S), px = img.data;
  const ends = [];
  let sum = 0;
  for (const s of slices) { sum += s.share; ends.push({ to: sum, col: rgb(s.color) }); }
  const cuts = slices.length > 1 ? [0, ...ends.slice(0, -1).map((e) => e.to)] : [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
    if (d > R) continue;
    let col;
    if (d > R - 3 || (d < r0 && d > r0 - 3)) col = INK;
    else if (d <= r0) {   // the view through the hole: a hazy sky over the plains
      const v = (dy / r0 + 1) / 2, k = Math.min(3.99, (v / 0.8) * 4) + ((x + y) % 2 ? 0.25 : -0.25);
      col = v > 0.8 ? SAND[(x * 7 + y * 13) % 11 < 3 ? 1 : 0] : SKY[Math.max(0, Math.min(3, Math.floor(k)))];
    } else {
      const a = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      const cut = cuts.some((t) => { const w = (a - t) * Math.PI * 2; return Math.cos(w) > 0 && Math.abs(Math.sin(w)) * d < 1.5; });
      if (cut) col = INK;
      else {
        const base = ends.length ? (ends.find((e) => a < e.to) || ends.at(-1)).col : [74, 64, 90];
        const k = d > R - 7 ? 1.22 : d < r0 + 5 ? 0.7 : 1;   // lit rim, shaded inside
        col = base.map((v) => Math.min(255, v * k));
      }
    }
    const i = (y * S + x) * 4;
    px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// The clip. `models`: [{ geo, size, h, turns, spin }]: a baked model, how big it looks, how high it flies (0..1), and
// whole turns round the storm and about itself in a loop. Each frame is rendered once, the first time it's due, by a
// small renderer of its own; when all are kept that renderer goes, and the clip only replays pictures.
export function stormClip(canvas, makeModels) {
  const F = canvas.width, FRAMES = 60, COLS = 10, STEP = 70;   // px a frame, frames, frames a row of the sheet, ms a frame
  const out = canvas.getContext('2d'), sheet = document.createElement('canvas');
  sheet.width = F * COLS; sheet.height = F * (FRAMES / COLS);
  const keep = sheet.getContext('2d'), ready = new Set();
  let stage = null, raf = 0, shown = -1;

  const H = 3.1, radius = (h) => 0.07 + 0.4 * h + 0.62 * h * h * h;
  function build() {
    let s = 11;
    const rnd = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * (s / 2147483647); };
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setSize(F, F, false);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    cam.position.set(0, 2.5, 7.3); cam.lookAt(0, 1.55, 0);
    scene.add(new THREE.HemisphereLight(0xdfe6f4, 0x8a7448, 1.5));
    const sun = new THREE.DirectionalLight(0xfff2d6, 2.3);
    sun.position.set(-3, 5, 4); scene.add(sun);
    const box = new THREE.BoxGeometry(1, 1, 1), tone = new THREE.Color(), blocks = [], N = 420, DUST = 70;
    const mesh = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ flatShading: true }), N + DUST);
    mesh.frustumCulled = false;
    for (let i = 0; i < N + DUST; i++) {
      const dust = i >= N;
      blocks.push({ dust, h: rnd(), a: rnd(0, 6.283), k: dust ? 2 + Math.floor(rnd(0, 2)) : 4 + Math.floor(rnd(0, 3)), j: rnd(-1, 1), z: rnd(0.55, 1.1), r: rnd(0.3, 0.85) });
      mesh.setColorAt(i, tone.setHex(dust ? 0xb89a6e : 0x857c82).multiplyScalar(rnd(0.72, 1.08)));
    }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), flying = makeModels().map((m, i) => {
      m.geo.computeBoundingSphere();
      const me = new THREE.Mesh(m.geo, mat), g = new THREE.Group();
      me.position.copy(m.geo.boundingSphere.center).negate();
      g.add(me);
      g.scale.setScalar(m.size / (2 * m.geo.boundingSphere.radius));
      scene.add(g);
      return { ...m, g, a: i * 2.4 };
    });
    scene.add(mesh);
    stage = { renderer, scene, cam, mesh, blocks, flying, box, mat, o: new THREE.Object3D() };
  }
  function film(f) {
    if (!stage) build();
    const { renderer, scene, cam, mesh, blocks, flying, o } = stage, u = f / FRAMES, T = Math.PI * 2;
    blocks.forEach((b, i) => {
      const a = b.a - T * b.k * u, h = b.dust ? 0 : (b.h + u) % 1, ends = b.dust ? 1 : Math.min(1, h * 12, (1 - h) * 9);   // (blocks shrink away where they wrap round)
      const r = b.dust ? b.r * (0.8 + 0.2 * Math.sin(T * u + b.a * 3)) : radius(h) * (1 + b.j * 0.16);
      o.position.set(Math.cos(a) * r, b.dust ? 0.05 + 0.22 * b.h : h * H, Math.sin(a) * r);
      o.rotation.set(a, a, 0);
      o.scale.setScalar(Math.max(1e-4, b.z * (b.dust ? 0.12 : 0.1 + 0.2 * h) * ends));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    for (const m of flying) {
      const a = m.a - T * m.turns * u, r = radius(m.h) + 0.24 + m.size * 0.5;
      m.g.position.set(Math.cos(a) * r, m.h * H + 0.08 * Math.sin(T * 2 * u + m.a), Math.sin(a) * r);
      m.g.rotation.set(0.5 + T * m.spin * u, -a, 0.3);
    }
    renderer.render(scene, cam);
    const x = (f % COLS) * F, y = Math.floor(f / COLS) * F;
    keep.clearRect(x, y, F, F);
    keep.drawImage(renderer.domElement, x, y);
    ready.add(f);
    if (ready.size === FRAMES) {
      stage.box.dispose(); stage.mat.dispose(); mesh.material.dispose(); mesh.dispose();
      for (const m of flying) m.geo.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      stage = null;
    }
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const f = still.matches ? 0 : Math.floor(now / STEP) % FRAMES;
    if (f === shown) return;
    if (!ready.has(f)) film(f);
    shown = f;
    out.clearRect(0, 0, F, F);
    out.drawImage(sheet, (f % COLS) * F, Math.floor(f / COLS) * F, F, F, 0, 0, F, F);
  }
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  return { play() { if (!raf) raf = requestAnimationFrame(tick); }, stop() { cancelAnimationFrame(raf); raf = 0; }, get frames() { return ready.size; } };
}
