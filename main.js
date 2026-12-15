import * as THREE from 'three';

// ---------- Seeded random ----------
let seed = 1337;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rand() * (b - a);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// ---------- Renderer: low-res scene + 16-bit dither pass ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
document.body.prepend(renderer.domElement);

const rt = new THREE.WebGLRenderTarget(4, 4, {
  minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType,
});
const post = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { tex: { value: rt.texture } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform sampler2D tex; varying vec2 vUv;
      float b2(vec2 v){ return fract(v.x*.5 + v.y*v.y*.75); }
      float bayer(vec2 p){ p=floor(p); return b2(mod(floor(p*.5),2.))*.25 + b2(mod(p,2.)); }
      void main(){
        vec3 c = texture2D(tex, vUv).rgb;
        c = pow(max(c, 0.), vec3(1./2.2));
        float L = 15.;                                  // 16 shades per channel
        c = floor(c*L + bayer(gl_FragCoord.xy)*.9 + .05) / L;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  })
);
const postScene = new THREE.Scene();
postScene.add(post);
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 600);
function resize() {
  const w = innerWidth, h = innerHeight;
  const s = Math.max(1, Math.min(w, h) / 210);       // ~210 px on the short side
  const lw = Math.round(w / s), lh = Math.round(h / s);
  renderer.setSize(lw, lh, false);
  rt.setSize(lw, lh);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- Scene, sky, light ----------
const scene = new THREE.Scene();
{
  const c = document.createElement('canvas');
  c.width = 1; c.height = 64;
  const g = c.getContext('2d');
  const bands = ['#3a2f5c', '#463868', '#544474', '#62507e', '#715e88', '#836d90', '#977e96', '#ab919c', '#c0a6a2', '#d3bba8'];
  bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, Math.floor(i * 64 / bands.length), 1, 8); });
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  scene.background = t;
}
scene.fog = new THREE.Fog(0xb9a3a0, 70, 230);

scene.add(new THREE.HemisphereLight(0xd8cfe8, 0x4a5a2a, 1.4));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
sun.position.set(30, 60, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 160 });
scene.add(sun, sun.target);

// ---------- Materials & shared geometry ----------
const mats = {};
const M = (hex) => mats[hex] || (mats[hex] = new THREE.MeshLambertMaterial({ color: hex, flatShading: true }));
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl5: new THREE.CylinderGeometry(0.3, 0.4, 1.6, 5),
  cone6: new THREE.ConeGeometry(1, 1, 6),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
};
function part(geo, hex, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) {
  const m = new THREE.Mesh(geo, M(hex));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------- Ground: per-cell colours, roads, fields ----------
const WORLD = 400, CELLS = 50, CELL = WORLD / CELLS, LIMIT = 185;
const isRoad = (cx, cz) => cx === 25 || cx === 24 || cz === 25 || cz === 24 || (cz === 34 && cx > 25) || (cx === 12 && cz < 25);
{
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, CELLS, CELLS).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = [];
  const c = new THREE.Color();
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < pos.count; i += 3) {
    const x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const cx = Math.floor((x + WORLD / 2) / CELL), cz = Math.floor((z + WORLD / 2) / CELL);
    const h = hash(Math.floor(cx / 3), Math.floor(cz / 3));
    let hex;
    if (isRoad(cx, cz)) hex = (cx + cz) % 2 ? 0x6f6a72 : 0x77727a;
    else if (h < 0.18) hex = cz % 2 ? 0xd9b552 : 0xc9a344;        // wheat
    else if (h < 0.3) hex = cx % 2 ? 0x7a5236 : 0x8a6040;         // ploughed
    else if (h < 0.36) hex = 0x4f7f3a;                              // dark meadow
    else hex = (cx + cz) % 2 ? 0x6e9a3e : 0x77a443;                  // grass checker
    c.setHex(hex);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);

  // distant mountains
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + rr(-0.05, 0.05), d = rr(240, 290), h = rr(30, 70);
    const m = new THREE.Mesh(G.cone4, M(pick([0x6a5f86, 0x5e5478, 0x75698f])));
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d);
    m.scale.set(rr(30, 50), h, rr(30, 50));
    m.rotation.y = rand() * 3;
    scene.add(m);
  }
}

// ---------- Things to pick up ----------
const things = [];
const TYPES = {
  fence: { w: 0.5, r: 1.2, land: 'side', h: 0.2, name: 'FENCES' },
  cow: { w: 1, r: 1, land: 'flip', h: 1.3, name: 'COWS' },
  hay: { w: 1, r: 0.8, land: 'up', h: 0, name: 'HAY' },
  tree: { w: 2, r: 1.5, land: 'side', h: 0.5, name: 'TREES' },
  car: { w: 3, r: 1.4, land: 'flip', h: 1.3, name: 'CARS' },
  house: { w: 6, r: 3, land: 'up', h: 0, name: 'HOUSES' },
  silo: { w: 8, r: 1.6, land: 'side', h: 1.2, name: 'SILOS' },
  barn: { w: 10, r: 5, land: 'up', h: 0, name: 'BARNS' },
};
const build = {
  fence(g) {
    g.add(part(G.box, 0xe8e0d0, -0.9, 0.5, 0, 0.15, 1, 0.15), part(G.box, 0xe8e0d0, 0.9, 0.5, 0, 0.15, 1, 0.15),
      part(G.box, 0xd8cfbd, 0, 0.7, 0, 2, 0.12, 0.08), part(G.box, 0xd8cfbd, 0, 0.35, 0, 2, 0.12, 0.08));
  },
  cow(g) {
    const spot = pick([0x2a2228, 0x6b3a22]);
    g.add(part(G.box, 0xf2eee6, 0, 0.85, 0, 1.6, 0.8, 0.8), part(G.box, spot, 0.2, 1.1, 0.25, 0.6, 0.4, 0.35),
      part(G.box, 0xf2eee6, 0.95, 1.1, 0, 0.5, 0.5, 0.5), part(G.box, 0xe8a0a0, 1.22, 1.0, 0, 0.12, 0.25, 0.35));
    for (const [x, z] of [[-0.6, -0.28], [-0.6, 0.28], [0.6, -0.28], [0.6, 0.28]]) g.add(part(G.box, 0x3a2f2a, x, 0.25, z, 0.2, 0.5, 0.2));
  },
  hay(g) { const m = part(G.cyl8, 0xe2c062, 0, 0.7, 0, 0.7, 1.1, 0.7); m.rotation.z = Math.PI / 2; g.add(m); },
  tree(g) {
    const leaf = pick([0x2f6b36, 0x3c7d3a, 0x2a5e3f, 0x4a8a34]);
    g.add(part(G.cyl5, 0x6b4a2e, 0, 0.8, 0), part(G.cone6, leaf, 0, 2.6, 0, 1.7, 2.6, 1.7), part(G.cone6, leaf, 0, 3.9, 0, 1.2, 2.0, 1.2));
  },
  car(g) {
    const c = pick([0xd84040, 0x3f6fd8, 0xf0c838, 0xeeeeee, 0x40a060]);
    g.add(part(G.box, c, 0, 0.55, 0, 2.4, 0.6, 1.2), part(G.box, c, -0.15, 1.05, 0, 1.3, 0.5, 1.05), part(G.box, 0x9fd0e8, 0.52, 1.05, 0, 0.05, 0.4, 0.9));
    for (const [x, z] of [[-0.75, -0.6], [-0.75, 0.6], [0.75, -0.6], [0.75, 0.6]]) g.add(part(G.box, 0x222026, x, 0.28, z, 0.55, 0.55, 0.2));
  },
  house(g) {
    const wall = pick([0xeadcc0, 0xb8d0e0, 0xe8b8a0, 0xf0e8d8]), roof = pick([0xa83a32, 0x5a4a6a, 0x7a4a2e]);
    g.add(part(G.box, wall, 0, 1.5, 0, 4, 3, 4), part(G.cone4, roof, 0, 4, 0, 3.4, 2, 3.4, Math.PI / 4),
      part(G.box, 0x5a3a28, 0, 0.8, 2.01, 0.9, 1.6, 0.05), part(G.box, 0xa8d8f0, 1.2, 1.9, 2.01, 0.8, 0.7, 0.05),
      part(G.box, 0x8a3a32, 1.1, 4.3, 0.6, 0.5, 1.4, 0.5));
  },
  silo(g) { g.add(part(G.cyl8, 0xb8bcc8, 0, 3.5, 0, 1.3, 7, 1.3), part(G.cone6, 0x8a8e9c, 0, 7.6, 0, 1.4, 1.2, 1.4)); },
  barn(g) {
    g.add(part(G.box, 0xb8382e, 0, 2, 0, 6, 4, 8), part(G.cone4, 0x4a3a3a, 0, 5.2, 0, 4.6, 2.4, 6.4, Math.PI / 4),
      part(G.box, 0xf0e8d8, 0, 1.4, 4.01, 2.6, 2.8, 0.05), part(G.box, 0xb8382e, 0, 1.4, 4.03, 2.2, 2.4, 0.05),
      part(G.box, 0xf0e8d8, 0, 3.4, 4.02, 1, 0.8, 0.05));
  },
};
function spawn(type, x, z, ry = rand() * Math.PI * 2) {
  if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT) return;
  const g = new THREE.Group();
  build[type](g);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.userData = { type, ...TYPES[type], state: 'idle', counted: false, rz: 0, v: new THREE.Vector3(), spin: new THREE.Vector3() };
  scene.add(g);
  things.push(g);
}
const clear = (x, z) => {
  const cx = Math.floor((x + WORLD / 2) / CELL), cz = Math.floor((z + WORLD / 2) / CELL);
  return !isRoad(cx, cz) && Math.hypot(x, z - 20) > 14;
};
const cellCenter = (c) => c * CELL - WORLD / 2 + CELL / 2;

// farms
for (let f = 0; f < 18; f++) {
  let x, z;
  do { x = rr(-170, 170); z = rr(-170, 170); } while (!clear(x, z) || Math.hypot(x, z) < 30);
  const ry = rand() * Math.PI * 2;
  spawn(rand() < 0.6 ? 'barn' : 'house', x, z, ry);
  if (rand() < 0.6) spawn('silo', x + Math.cos(ry) * 7, z - Math.sin(ry) * 7);
  // fenced paddock with cows
  const px = x + rr(-14, 14), pz = z + rr(10, 16) * (rand() < 0.5 ? 1 : -1);
  for (let i = -3; i <= 3; i++) { spawn('fence', px + i * 2, pz - 6, 0); spawn('fence', px + i * 2, pz + 6, 0); }
  for (let i = 0; i < 6; i++) if (clear(px, pz)) spawn('cow', px + rr(-5, 5), pz + rr(-4, 4));
  for (let i = 0; i < 4; i++) { const hx = x + rr(-12, 12), hz = z + rr(-12, 12); if (clear(hx, hz)) spawn('hay', hx, hz); }
}
// town
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
  const x = 40 + i * 11, z = cellCenter(34) - 9 + (j === 1 ? 18 : j === 2 ? 28 : 0);
  spawn('house', x + rr(-1, 1), z, j ? Math.PI : 0);
}
// forests
for (let f = 0; f < 14; f++) {
  const cx = rr(-170, 170), cz = rr(-170, 170);
  for (let i = 0; i < 14; i++) { const x = cx + rr(-14, 14), z = cz + rr(-14, 14); if (clear(x, z)) spawn('tree', x, z); }
}
// loose trees & cows near the start so the first minute is fun
for (let i = 0; i < 60; i++) { const a = rand() * 6.28, d = rr(12, 55); const x = Math.cos(a) * d, z = 20 + Math.sin(a) * d; if (clear(x, z)) spawn(rand() < 0.55 ? 'cow' : rand() < 0.5 ? 'hay' : 'fence', x, z); }
for (let i = 0; i < 30; i++) { const x = rr(-60, 60), z = rr(-30, 80); if (clear(x, z)) spawn('tree', x, z); }
// cars on roads
for (let i = 0; i < 22; i++) {
  const along = rr(-170, 170), side = rand() < 0.5 ? -3 : 3;
  if (rand() < 0.5) spawn('car', side, along, Math.PI / 2 + (side > 0 ? Math.PI : 0));
  else spawn('car', along, side, side > 0 ? 0 : Math.PI);
}

// ---------- Tornado ----------
const tor = { p: new THREE.Vector3(0, 0, 20), v: new THREE.Vector3(), power: 1, score: 0, scale: 1 };
const N = 900, DUST = 260, CLOUD = 240;
const dummy = new THREE.Object3D();
const funnel = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ flatShading: true }), N);
const dust = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ flatShading: true }), DUST);
const cloud = new THREE.InstancedMesh(G.box, new THREE.MeshLambertMaterial({ flatShading: true }), CLOUD);
funnel.castShadow = dust.castShadow = true;
funnel.frustumCulled = dust.frustumCulled = cloud.frustumCulled = false;
const fp = [], dp = [], cp = [];
const tmpC = new THREE.Color();
for (let i = 0; i < N; i++) {
  fp.push({ h: rand(), a: rand() * 6.28, s: rr(0.8, 1.3), j: rr(-0.4, 0.4), z: rr(0.5, 1.1) });
  funnel.setColorAt(i, tmpC.setHex(pick([0xb8b0b4, 0xa49ca6, 0x8e8696, 0x787184, 0xc8c0bc])));
}
for (let i = 0; i < DUST; i++) {
  dp.push({ y: rand() * 4, a: rand() * 6.28, r: rr(1.5, 7), s: rr(0.6, 1.4), z: rr(0.3, 0.8) });
  dust.setColorAt(i, tmpC.setHex(pick([0x8a6a48, 0x9e7c54, 0x6e5a3e, 0x5a7a34])));
}
for (let i = 0; i < CLOUD; i++) {
  cp.push({ a: rand() * 6.28, r: rr(4, 34), y: rr(-1.5, 2.5), z: rr(2, 5) });
  cloud.setColorAt(i, tmpC.setHex(pick([0x4a4258, 0x544a62, 0x3e3850, 0x5e546c])));
}
scene.add(funnel, dust, cloud);

const funnelR = (h) => 0.7 + 1.6 * h + 8 * h * h * h;

// ---------- Input ----------
const keys = new Set();
let camYaw = 0, started = false;
const startEl = document.getElementById('start');
function start() { if (started) return; started = true; startEl.remove(); }
addEventListener('keydown', (e) => { start(); keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
startEl.addEventListener('pointerdown', start);

// touch / mouse drag: left side = move stick, right side = turn camera
const stickEl = document.getElementById('stick'), knob = stickEl.firstElementChild;
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, look = { id: null, x: 0 };
addEventListener('pointerdown', (e) => {
  if (!started) return;
  if (e.clientX < innerWidth * 0.6 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    stickEl.style.display = 'block';
    stickEl.style.left = e.clientX + 'px';
    stickEl.style.top = e.clientY + 'px';
    knob.style.transform = '';
  } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX });
});
addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
    const d = Math.hypot(dx, dy), max = 40;
    if (d > max) { dx *= max / d; dy *= max / d; }
    stick.dx = dx / max; stick.dy = dy / max;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) { camYaw -= (e.clientX - look.x) * 0.008; look.x = e.clientX; }
});
const endPointer = (e) => {
  if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; stickEl.style.display = 'none'; }
  if (e.pointerId === look.id) look.id = null;
};
addEventListener('pointerup', endPointer);
addEventListener('pointercancel', endPointer);
if (matchMedia('(pointer:coarse)').matches) document.getElementById('help').textContent = 'DRAG LEFT TO MOVE · DRAG RIGHT TO TURN';

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
const tiers = Object.values(TYPES).map((t) => t).sort((a, b) => a.w - b.w);
let toastTimer;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.style.opacity = 0), 1800); }
function hud() {
  $('score').textContent = 'DEBRIS ' + tor.score;
  $('power').textContent = 'POWER ' + tor.power.toFixed(1);
  const next = tiers.find((t) => t.w > tor.power);
  const prev = [...tiers].reverse().find((t) => t.w <= tor.power);
  $('next').textContent = next ? 'NEXT: ' + next.name + ' AT ' + next.w : 'UNSTOPPABLE';
  $('bar').style.width = next ? Math.min(100, ((tor.power - (prev ? prev.w : 0)) / (next.w - (prev ? prev.w : 0))) * 100) + '%' : '100%';
}
hud();

// ---------- Update ----------
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 30, 60), look3 = new THREE.Vector3();
let unlocked = 0;

function step(dt, t) {
  // camera turn
  if (keys.has('KeyQ')) camYaw += 1.8 * dt;
  if (keys.has('KeyE')) camYaw -= 1.8 * dt;

  // movement relative to camera
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  ix += stick.dx; iz -= stick.dy;
  want.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix);
  if (want.lengthSq() > 1) want.normalize();
  const top = 22 + tor.scale * 4;
  tor.v.addScaledVector(want, 55 * dt);
  tor.v.multiplyScalar(Math.exp(-2.2 * dt));
  if (tor.v.length() > top) tor.v.setLength(top);
  // a little drunken wander
  tor.v.x += Math.sin(t * 0.7) * 1.2 * dt;
  tor.v.z += Math.cos(t * 0.53) * 1.2 * dt;
  tor.p.addScaledVector(tor.v, dt);
  for (const k of ['x', 'z']) if (Math.abs(tor.p[k]) > LIMIT) { tor.p[k] = Math.sign(tor.p[k]) * LIMIT; tor.v[k] *= -0.5; }

  // grow
  tor.scale += (0.85 + Math.min(tor.power, 12) * 0.1 - tor.scale) * Math.min(1, dt * 2);
  const S = tor.scale, H = 26 * S;

  // funnel particles
  const leanX = -tor.v.x * 0.35, leanZ = -tor.v.z * 0.35;
  const off = (h, out) => {
    const k = h * h;
    out.x = tor.p.x + leanX * k + Math.sin(t * 1.3 + h * 4) * 1.6 * h * S;
    out.z = tor.p.z + leanZ * k + Math.cos(t * 1.1 + h * 3) * 1.6 * h * S;
  };
  const o = { x: 0, z: 0 };
  for (let i = 0; i < N; i++) {
    const q = fp[i];
    q.h += dt * 0.25 * q.s;
    if (q.h > 1) q.h -= 1;
    const r = funnelR(q.h) * S * (1 + q.j * 0.3);
    q.a += dt * (9 * q.s) / (0.6 + r * 0.25);
    off(q.h, o);
    dummy.position.set(o.x + Math.cos(q.a) * r, q.h * H, o.z + Math.sin(q.a) * r);
    dummy.rotation.set(q.a, q.a * 1.3, 0);
    const sz = q.z * S * (0.6 + q.h * 1.4);
    dummy.scale.set(sz, sz, sz);
    dummy.updateMatrix();
    funnel.setMatrixAt(i, dummy.matrix);
  }
  funnel.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < DUST; i++) {
    const q = dp[i];
    q.y += dt * 2.2 * q.s;
    q.a += dt * 5 * q.s;
    if (q.y > 5) { q.y = 0; q.r = rr(1.5, 7); }
    const r = q.r * S * (1 + q.y * 0.15);
    dummy.position.set(tor.p.x + Math.cos(q.a) * r, q.y * S * 0.8, tor.p.z + Math.sin(q.a) * r);
    dummy.rotation.set(q.a * 2, q.a, 0);
    dummy.scale.setScalar(q.z * S);
    dummy.updateMatrix();
    dust.setMatrixAt(i, dummy.matrix);
  }
  dust.instanceMatrix.needsUpdate = true;

  off(1, o);
  for (let i = 0; i < CLOUD; i++) {
    const q = cp[i];
    q.a += dt * 3 / (2 + q.r * 0.4);
    const r = q.r * S;
    dummy.position.set(o.x + Math.cos(q.a) * r, H + q.y * S + q.r * 0.06 * S, o.z + Math.sin(q.a) * r);
    dummy.rotation.set(0, q.a, 0);
    dummy.scale.set(q.z * S * 1.6, q.z * S * 0.4, q.z * S);
    dummy.updateMatrix();
    cloud.setMatrixAt(i, dummy.matrix);
  }
  cloud.instanceMatrix.needsUpdate = true;

  // things
  const pull = 5.5 * S;
  for (const g of things) {
    const u = g.userData;
    if (u.state === 'idle' || u.state === 'down') {
      const dx = g.position.x - tor.p.x, dz = g.position.z - tor.p.z;
      const d = Math.hypot(dx, dz);
      if (d > pull * 2.2 + u.r) { if (u.shook) { g.rotation.z = u.rz; u.shook = false; } continue; }
      if (u.w <= tor.power && d < pull + u.r * 0.5) {
        u.state = 'lift';
        u.a = Math.atan2(dz, dx);
        u.r0 = d;
        u.top = H * rr(0.45, 0.95);
        u.om = rr(2.5, 4) / Math.sqrt(u.w);
        u.spin.set(rr(-3, 3), rr(-3, 3), rr(-3, 3)).multiplyScalar(1 / Math.sqrt(u.w));
        if (!u.counted) {
          u.counted = true;
          tor.score++;
          tor.power = Math.round((tor.power + 0.12 * u.w ** 0.6) * 100) / 100;
          const nowUnlocked = tiers.filter((t2) => t2.w <= tor.power).length;
          if (nowUnlocked > unlocked) { if (unlocked) toast('YOU CAN LIFT ' + tiers[nowUnlocked - 1].name + '!'); unlocked = nowUnlocked; }
          hud();
        }
      } else if (u.w > tor.power) {
        // too heavy: rattle it
        g.rotation.z = u.rz + Math.sin(t * 40 + g.id) * 0.04 * (1 - d / (pull * 2.2 + u.r));
        u.shook = true;
      }
    } else if (u.state === 'lift') {
      const h = Math.min(1, g.position.y / H);
      const target = funnelR(h) * S * 0.8 + u.r * 0.3;
      u.r0 += (target - u.r0) * Math.min(1, dt * 2);
      u.a += u.om * dt * (1 + 4 / (1 + u.r0));
      g.position.y += dt * (4 + 6 / u.w) * S;
      off(h, o);
      g.position.x = o.x + Math.cos(u.a) * u.r0;
      g.position.z = o.z + Math.sin(u.a) * u.r0;
      g.rotation.x += u.spin.x * dt; g.rotation.y += u.spin.y * dt; g.rotation.z += u.spin.z * dt;
      if (g.position.y > u.top) {
        u.state = 'fly';
        const sp = u.om * u.r0 * 0.8;
        u.v.set(-Math.sin(u.a) * sp + Math.cos(u.a) * 8, rr(2, 8), Math.cos(u.a) * sp + Math.sin(u.a) * 8).add(tor.v);
      }
    } else if (u.state === 'fly') {
      u.v.y -= 22 * dt;
      u.v.multiplyScalar(Math.exp(-0.25 * dt));
      g.position.addScaledVector(u.v, dt);
      g.rotation.x += u.spin.x * dt; g.rotation.y += u.spin.y * dt; g.rotation.z += u.spin.z * dt;
      g.position.x = THREE.MathUtils.clamp(g.position.x, -LIMIT - 10, LIMIT + 10);
      g.position.z = THREE.MathUtils.clamp(g.position.z, -LIMIT - 10, LIMIT + 10);
      if (g.position.y <= u.h && u.v.y < 0) {
        u.state = 'down';
        g.position.y = u.h;
        const yaw = rand() * 6.28;
        if (u.land === 'flip') g.rotation.set(0, yaw, Math.PI);
        else if (u.land === 'side') g.rotation.set(Math.PI / 2, yaw, 0, 'YXZ');
        else g.rotation.set(0, yaw, rr(-0.15, 0.15));
        u.rz = g.rotation.z;
      }
    }
  }

  // camera follows
  const portrait = Math.max(1, 1 / camera.aspect) ** 0.6;
  const dist = (32 + S * 12) * portrait, height = H * 0.55;
  want.set(tor.p.x + Math.sin(camYaw) * dist, height, tor.p.z + Math.cos(camYaw) * dist);
  camPos.lerp(want, 1 - Math.exp(-4 * dt));
  camera.position.copy(camPos);
  look3.set(tor.p.x, H * 0.3, tor.p.z);
  camera.lookAt(look3);

  // shadow box follows the action
  sun.target.position.set(tor.p.x, 0, tor.p.z);
  sun.position.set(tor.p.x + 30, 60, tor.p.z + 20);
}

// ---------- Loop ----------
let last = performance.now(), t = 0;
unlocked = tiers.filter((t2) => t2.w <= tor.power).length;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;
  step(started ? dt : dt * 0.6, t);
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
});

// test hook
window.__tor = { tor, things, keys };
