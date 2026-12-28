// Head-and-shoulders pictures of the enemies, the Dusty Drifter, the Lonely Lookout and the two Stormchasers (together), for the moment you first meet one: taken once from the game's own models, with
// nothing behind them (transparent), so a portrait always matches the man as he is now. The special items are taken the same way, whole. Shown by meet() in main.js.
import * as THREE from 'three';

const SIZE = 480, EDGE = 72;   // (EDGE: room round the picture for its outline)
// where each is seen from: degrees round from his front, and the moment of his idle that suits him
const SITTING = { roughneck: { turn: 24, t: 1 }, hayseed: { turn: 30, t: 8 }, trailertrash: { turn: 26, t: 8 }, bumpkin: { turn: 24, t: 1 }, miner: { turn: 22, t: 1 }, drifter: { turn: 9, t: 1, line: '#3fa9ff' },
  ranger: { turn: 10, t: 1, line: '#3fa9ff', eye: 1.555 },
  sasquatch: { turn: 28, t: 1, line: '#3fa9ff', eye: 2.2, back: 2.9 },
  stormchaser: { turn: 0, wide: 1.86 },
  scarecrow: { item: true, turn: 14, wide: 1.05, line: '#ff2a9d', far: 7.4, up: .3 },
  greasebucket: { item: true, turn: 90, wide: 1.1, line: '#ff2a9d', far: 1.35, up: .5 },
  camcorder: { item: true, turn: -52, wide: 1.5, line: '#ff2a9d', far: 1.2, up: .3 } };   // line: the outline's colour, if he's no enemy; eye: how high to look, for someone shorter or taller; back: how many metres off (1.8 if not said); wide: how wide the picture is for its height
// item: a thing, not a man, seen whole from `far` metres and `up` above its middle

// the picture over an outline (red unless told otherwise) of its shape, solid against it and fading outward (.glow in index.html makes it flash)
function outlined(pic, line = '#ff2a2a') {
  const solid = document.createElement('canvas'), glow = document.createElement('canvas'), w = pic.width, W = w + EDGE * 2, H = SIZE + EDGE * 2;
  solid.width = w; solid.height = SIZE; glow.width = W; glow.height = H;
  const a = solid.getContext('2d'), g = glow.getContext('2d');
  a.drawImage(pic, 0, 0);
  a.globalCompositeOperation = 'source-in'; a.fillStyle = line; a.fillRect(0, 0, pic.width, SIZE);
  g.shadowColor = line;
  for (const blur of [60, 34, 18]) { g.shadowBlur = blur; g.drawImage(solid, EDGE, EDGE); }
  g.shadowBlur = 0;
  for (let k = 0; k < 32; k++) g.drawImage(solid, EDGE + Math.cos(k * Math.PI / 16) * 7, EDGE + Math.sin(k * Math.PI / 16) * 7);
  glow.className = 'glow';
  glow.style.cssText = `left:${-EDGE / w * 100}%;top:${-EDGE / SIZE * 100}%;width:${W / w * 100}%;height:${H / SIZE * 100}%`;
  const box = document.createElement('div');
  box.className = 'face';
  box.wide = w / SIZE;
  box.append(glow, pic);
  return box;
}

// `sitters`: { type: { geometry, pose } }, or a list of those for a picture of several, each with `at` (metres to the side, + on the left) and `face` (radians he's turned). Gives { type: element }.
export function takePortraits(sitters) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 2.2), camera = new THREE.PerspectiveCamera(20, 1, .1, 10);
  sun.position.set(3, 5, 2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2), sun);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), out = {};
  for (const type in sitters) {
    const { turn = 24, t = 1, line, wide = 1, item, far, up, eye = 1.655, back = 1.8 } = SITTING[type] ?? {}, a = turn * Math.PI / 180;
    const men = [sitters[type]].flat().map(({ geometry, pose, at = 0, face = 0 }) => {
      const m = new THREE.Mesh(geometry.clone(), mat);
      if (!item) pose(m, { ph: 0, skin: geometry.userData.skin, armed: false }, { t, moving: 0, run: 0, throwing: -1, belching: -1, alert: 0 });   // (nothing in his hands)
      m.position.z = at; m.rotation.y = face;
      scene.add(m);
      return m;
    });
    renderer.setSize(Math.round(SIZE * wide), SIZE, false); camera.aspect = wide; camera.updateProjectionMatrix();
    if (item) {
      const mid = new THREE.Box3().setFromObject(men[0]).getCenter(new THREE.Vector3());
      camera.position.set(mid.x + Math.cos(a) * far, mid.y + up, mid.z + Math.sin(a) * far); camera.lookAt(mid);
    } else { camera.position.set(Math.cos(a) * back, eye + .045, Math.sin(a) * back); camera.lookAt(0, eye, 0); }
    renderer.render(scene, camera);
    const c = out[type] = document.createElement('canvas');
    c.width = renderer.domElement.width; c.height = SIZE;
    c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    out[type] = outlined(c, line);
    for (const m of men) { scene.remove(m); m.geometry.dispose(); }
  }
  mat.dispose(); renderer.dispose(); renderer.forceContextLoss();
  return out;
}
