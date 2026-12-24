// Head-and-shoulders pictures of the enemies, for the moment you first meet one: taken once from the game's own models, with
// nothing behind them (transparent), so a portrait always matches the enemy as he is now. Shown by meet() in main.js.
import * as THREE from 'three';

const SIZE = 480;
// where each is seen from: degrees round from his front, and the moment of his idle that suits him
const SITTING = { roughneck: { turn: 24, t: 1 }, hayseed: { turn: 30, t: 8 }, trailertrash: { turn: 26, t: 8 }, bumpkin: { turn: 24, t: 1 } };

// `sitters`: { type: { geometry, pose } }. Gives { type: canvas }.
export function takePortraits(sitters) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 2.2), camera = new THREE.PerspectiveCamera(20, 1, .1, 10);
  sun.position.set(3, 5, 2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2), sun);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), out = {};
  for (const type in sitters) {
    const { geometry, pose } = sitters[type], { turn = 24, t = 1 } = SITTING[type] ?? {}, a = turn * Math.PI / 180;
    const m = new THREE.Mesh(geometry.clone(), mat);
    pose(m, { ph: 0, skin: geometry.userData.skin, armed: false }, { t, moving: 0, run: 0, throwing: -1, belching: -1, alert: 0 });   // (nothing in his hands)
    scene.add(m);
    camera.position.set(Math.cos(a) * 1.8, 1.7, Math.sin(a) * 1.8); camera.lookAt(0, 1.655, 0);
    renderer.render(scene, camera);
    const c = out[type] = document.createElement('canvas');
    c.width = c.height = SIZE;
    c.getContext('2d').drawImage(renderer.domElement, 0, 0);
    scene.remove(m); m.geometry.dispose();
  }
  mat.dispose(); renderer.dispose(); renderer.forceContextLoss();
  return out;
}
