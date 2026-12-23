// The Composition window's pictures (main.js: updateInventory): a smooth, high-resolution ring chart of what the storm
// is made of, and in its hole a short looping clip of a tornado with things flying round it, like an animated GIF.
import * as THREE from 'three';

const HOLE = 0.6;        // the hole's share of the ring's width (index.html sizes #compStorm to it)
const THIN = 0.012;      // the least share of the ring a slice is drawn with, so a trace of something can still be seen
const rgb = (css) => css.match(/[\d.]+/g).slice(0, 3).map(Number);
const tone = (c, k) => `rgb(${c.map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join()})`;   // k > 1: toward white

// slices: [{ share: 0..1, color: 'rgb(...)' }], clockwise from the top. Returns at(x, y): which slice (its index, or -1)
// is at a point given as shares of the ring's width and height.
export function drawRing(canvas, slices) {
  const S = canvas.width, c = S / 2, R = c - 4, r0 = R * HOLE, TAU = Math.PI * 2, g = canvas.getContext('2d');
  g.clearRect(0, 0, S, S);
  // the view through the hole: a hazy sky over the plains
  const disc = (r) => { g.beginPath(); g.arc(c, c, r, 0, TAU); };
  const hz = c + r0 * 0.6;
  g.save();
  disc(r0 + 1); g.clip();
  let f = g.createLinearGradient(0, c - r0, 0, hz);
  f.addColorStop(0, '#7f8b9b'); f.addColorStop(0.55, '#b3b4b0'); f.addColorStop(1, '#ddd0ae');
  g.fillStyle = f; g.fillRect(0, 0, S, hz + 1);
  f = g.createLinearGradient(0, hz, 0, c + r0);
  f.addColorStop(0, '#d0a75a'); f.addColorStop(1, '#9c7030');
  g.fillStyle = f; g.fillRect(0, hz, S, S);
  g.restore();

  const band = (a0, a1) => { g.beginPath(); g.arc(c, c, R, a0, a1); g.arc(c, c, r0, a1, a0, true); g.closePath(); };
  const drawn = slices.map((s) => Math.max(s.share, THIN)), all = drawn.reduce((a, b) => a + b, 0), cuts = [];
  let a = -Math.PI / 2;
  for (const [i, s] of (slices.length ? slices : [{ color: 'rgb(74,64,90)' }]).entries()) {
    const a1 = a + (slices.length ? drawn[i] / all : 1) * TAU, col = rgb(s.color);
    f = g.createRadialGradient(c, c, r0, c, c, R);   // gently rounded: its true colour, a little darker at the edges
    f.addColorStop(0, tone(col, 0.72)); f.addColorStop(0.1, tone(col, 0.92)); f.addColorStop(0.3, tone(col, 1)); f.addColorStop(0.9, tone(col, 1)); f.addColorStop(1, tone(col, 0.86));
    band(a, a1); g.fillStyle = f; g.fill();
    cuts.push(a);
    a = a1;
  }
  // light from the top left over the whole ring
  f = g.createLinearGradient(S * 0.2, S * 0.05, S * 0.8, S * 0.95);
  f.addColorStop(0, 'rgba(255,255,255,.1)'); f.addColorStop(0.45, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(20,12,34,.16)');
  g.beginPath(); g.arc(c, c, R, 0, TAU); g.arc(c, c, r0, 0, TAU, true); g.fillStyle = f; g.fill();
  // hairlines between the slices
  if (slices.length > 1) {
    g.strokeStyle = '#241c30'; g.lineWidth = S / 270;
    for (const t of cuts) { g.beginPath(); g.moveTo(c + Math.cos(t) * r0, c + Math.sin(t) * r0); g.lineTo(c + Math.cos(t) * R, c + Math.sin(t) * R); g.stroke(); }
  }
  // a fine bright rim outside, and a soft shadow the ring casts into the hole
  g.lineWidth = S / 400;
  disc(R - S / 800); g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
  f = g.createRadialGradient(c, c, r0 * 0.86, c, c, r0);
  f.addColorStop(0, 'rgba(26,20,36,0)'); f.addColorStop(1, 'rgba(26,20,36,.5)');
  disc(r0); g.fillStyle = f; g.fill();
  g.strokeStyle = '#241c30'; g.stroke();

  return (x, y) => {
    const dx = x * S - c, dy = y * S - c, d = Math.hypot(dx, dy);
    if (d > R || d < r0) return -1;
    let turn = (Math.atan2(dx, -dy) / TAU + 1) % 1 * all;
    return drawn.findIndex((w) => (turn -= w) < 0);
  };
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
