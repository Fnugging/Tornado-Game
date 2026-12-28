// The pictures in the Fling, Hurl and Special wheels (itemReel in main.js): one of every kind of thing that can be
// thrown or used, taken from the game's own model, so an icon always matches the thing as it is in the world.
import * as THREE from 'three';

const SIZE = 180, ROOM = 15, EDGE = 4;   // px: the picture (three times its size on the button), the space kept round the thing, its dark outline
// how each is seen, where the usual way (turned 35 degrees, from 24 above) doesn't suit it: turn and up in degrees, tilt: rolled over (long
// things lie across the corners), near, high: only the part between these shares of its height, room: the space round it
const VIEW = {
  speedlimit: { turn: 25, up: 8, near: .6 }, route90: { turn: 25, up: 8, near: .6 },
  post: { tilt: -40 }, wheel: { up: 62 }, tire: { up: 52 }, scrap: { up: 58 }, skull: { up: 34 }, camcorder: { turn: -52 }, greasebucket: { turn: 90, up: 14 }, scarecrow: { turn: 16, up: 6, near: .4, room: 6 },
  ...Object.fromEntries(['B', 'O', 'Apostrophe', 'S', 'G', 'D', 'R', 'U'].map((k) => ['letter' + k, { turn: 66, up: 12, room: 20 }])),   // (the diner's sign: seen from the front, a little to one side)
  watertower: { up: 14 }, silo: { up: 14 }, pine: { up: 10, room: 9 }, semi: { turn: 48 }, lobsterboat: { turn: 42 }, trawler: { turn: 42 }, freightcar: { turn: 48 }, locomotive: { turn: 48 }, mobilehome: { turn: 48 }, stormchaser: { high: .6 },
};

// The tile behind each picture: a hue (in degrees) that complements the thing's own colours. Browns and rusts sit opposite blue,
// so theirs are spread from green to violet to keep neighbours apart; greys and blacks, with no opposite of their own, get warm or cool ones.
const HUE = {
  roughneck: 178, hayseed: 26, trailertrash: 200, bumpkin: 150, miner: 212, drifter: 335, biker: 28, biker2: 16, biker3: 46, bear: 40, cow: 208, coyote: 225,
  speedlimit: 215, route90: 255, outhouse: 195, shack: 240, post: 245, plank: 222, log: 170, branch: 268, deadtree: 175, driftwood: 228, pine: 350, berrybush: 338,
  compressor: 268, cablereel: 210, timberpile: 190, drumpallet: 165, worklight: 262, toolbench: 172, tnt: 158, plunger: 240, orecart: 192, coal: 42,
  skull: 232, deerskull: 275, fieldstone: 200, boulder: 260, cinderblock: 12, crate: 214, wheel: 180, hay: 258, grain: 250, trough: 205,
  boot: 200, bike: 155, cart: 188, tire: 46, engine: 205, scrap: 186, tv: 185, sofa: 150, bed: 320, armchair: 215, nightstand: 205, dresser: 170, roundtable: 230, woodchair: 190, painting: 250, flagpole: 205, fridge: 345, microwave: 235, gaspump: 168, icebox: 350, vending: 185, dumpster: 178, picnictable: 216, lawnchair: 215, bench: 205, parkstone: 225,
  semi: 330, tractor: 155, junkcar: 195, pickup: 162, truck: 175, sedan: 28, chopper: 325, chopper2: 325, chopper3: 325, stormchaser: 230, mobilehome: 14, locomotive: 222, freightcar: 170,
  letterB: 186, letterO: 216, letterApostrophe: 160, letterS: 200, letterG: 172, letterD: 226, letterR: 192, letterU: 208,
  watertower: 218, silo: 8, rowboat: 285, lobsterboat: 30, trawler: 190, lobstertrap: 220, buoy: 212,
  camcorder: 326, greasebucket: 318, scarecrow: 310,   // (special items: near their hot pink)
};
// the tile's background, or '' for the usual one (index.html)
export function iconBack(type) {
  const h = HUE[type];
  if (h === undefined) return '';
  const s = h > 225 && h < 300 ? 38 : 46, l = h > 225 && h < 300 ? 48 : 45;   // (blues and violets look stronger, so they're softer)
  return `radial-gradient(circle at 50% 42%,hsl(${h} ${s}% ${l + 17}%),hsl(${h} ${s}% ${l}%) 62%,hsl(${h} ${s}% ${l - 13}%))`;
}

// Gives make(type, geometry) -> canvas. `bust`: a picture already taken (the men's portraits), used instead of a model.
export function iconMaker() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 2.6), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 2.1), sun, sun.target);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), v = new THREE.Vector3();
  const flat = document.createElement('canvas');
  flat.width = flat.height = SIZE;
  // the picture over a dark outline of its shape, so it stands out from the tile whatever its colour
  const finish = (draw) => {
    const out = document.createElement('canvas'), g = out.getContext('2d'), f = flat.getContext('2d');
    out.width = out.height = SIZE;
    f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, SIZE, SIZE); draw(f);
    f.globalCompositeOperation = 'source-in'; f.fillStyle = '#17121f'; f.fillRect(0, 0, SIZE, SIZE);
    for (let k = 0; k < 16; k++) g.drawImage(flat, Math.cos(k * Math.PI / 8) * EDGE, Math.sin(k * Math.PI / 8) * EDGE);
    draw(g);
    return out;
  };
  return {
    bust(pic) {
      const s = Math.min(pic.width, pic.height), k = SIZE - EDGE;
      return finish((g) => g.drawImage(pic, (pic.width - s) / 2, 0, s, s, EDGE / 2, EDGE, k, k));
    },
    make(type, geometry) {
      const { turn = 35, up = 24, tilt = 0, near = 0, high = 1, room = ROOM } = VIEW[type] ?? {}, a = turn * Math.PI / 180, e = up * Math.PI / 180;
      const m = new THREE.Mesh(geometry, mat);
      geometry.computeBoundingSphere();
      const { center: c, radius: r } = geometry.boundingSphere;
      cam.position.set(c.x + Math.cos(a) * Math.cos(e) * r * 3, c.y + Math.sin(e) * r * 3, c.z + Math.sin(a) * Math.cos(e) * r * 3);
      cam.up.set(0, 1, 0); cam.lookAt(c); cam.rotateZ(tilt * Math.PI / 180);
      cam.near = r; cam.far = r * 5; cam.updateMatrixWorld();
      // just what the camera sees of it, filling the picture
      const p = geometry.attributes.position, inv = cam.matrixWorldInverse;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox, floor = min.y + (max.y - min.y) * near, roof = min.y + (max.y - min.y) * high;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        if (v.y < floor || v.y > roof) continue;
        v.applyMatrix4(inv);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const h = Math.max(x1 - x0, y1 - y0) / 2 * SIZE / (SIZE - room * 2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      Object.assign(cam, { left: cx - h, right: cx + h, top: cy + h, bottom: cy - h }); cam.updateProjectionMatrix();
      // lit from over the camera's left shoulder
      sun.target.position.copy(c);
      sun.position.set(-1.1, 1.5, 1.6).transformDirection(cam.matrixWorld).multiplyScalar(r * 3).add(c);
      scene.add(m);
      renderer.render(scene, cam);
      scene.remove(m); geometry.dispose();
      return finish((g) => g.drawImage(renderer.domElement, 0, 0));
    },
    done() { mat.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
