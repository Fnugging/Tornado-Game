// ---------- The flagpole: a squat pyramid of fieldstone and mortar on a concrete footing, a white pole standing in it, and a flag that flies in the wind ----------
// The flag is plain grey until its design is chosen (CLOTH, or paint its faces in flagGeometry). It's a joint of its own ('flag' in TYPES, main.js), and
// flyFlag() ripples it: a grid of points hung from the pole, moved a little every frame.
import * as THREE from 'three';
import { Builder, tube } from './models.js';
import { V, tone, hash, box, turned } from './motel.js';
import { stones } from './lodge.js';

const FOOT = [1.24, .16], BASE = [1.06, .36, 1.5], TOP = 10.6;   // the footing's width and height; the pyramid's width at its foot and top, and its height; the pole's top
const CLOTH = 0xc4c5c3, SIZE = [2.5, 1.5], NX = 12, NY = 5;
export const FLAG_AT = [0, TOP - .22, 0];                       // the flag's top corner, at the pole
export function flagpoleGeometry() {
  const b = new Builder(), y0 = FOOT[1], [w0, w1, H] = BASE, K = .62, cement = tone(0xa39d92), mortar = tone(0x857a68, .85);
  box(b, cement, [0, y0 / 2 - .15, 0], [FOOT[0], y0 + .3, FOOT[0]]);   // (it reaches down into uneven ground)
  const lean = Math.atan2((w0 - w1) / 2, H), half = (y) => (w0 + (w1 - w0) * y / H) / 2, sn = Math.sin(lean), cs = Math.cos(lean);
  for (let f = 0; f < 4; f++) {
    const a = f * Math.PI / 2, C = Math.round(Math.cos(a)), S = Math.round(Math.sin(a)), turn = (x, y, z) => V(x * C + z * S, y, z * C - x * S);
    const to = (x, y, d) => turn(x * K, y0 + y * K + d * K * sn, half(y * K) + d * K * cs), h = H / K;
    b.quad(to(-half(0) / K, 0, -.03), to(half(0) / K, 0, -.03), to(half(H) / K, h, -.03), to(-half(H) / K, h, -.03), mortar, turn(0, sn, cs));
    stones(b, -half(0) / K, half(0) / K, .01, h, -.02, 131 + f * 17, to, turn(0, sn, cs), V(0, 1, 0), turn(1, 0, 0), (y) => half(y * K) / K);
  }
  const top = y0 + H, iron = tone(0x55534e), white = tone(0xd9d6cc), brass = tone(0xc09a48);
  box(b, cement, [0, top + .012, 0], [w1 + .05, .07, w1 + .05]);
  turned(b, [[.1, top + .047], [.1, top + .09], [.066, top + .14], [.05, top + .141]], 10, () => iron);   // the collar it stands in
  tube(b, [V(0, top + .04, 0), V(0, 4.6, 0), V(0, TOP, 0)], { sides: 10, radius: (t) => .06 - .028 * t, faceTone: (p, t) => white.map((v) => v * (t < .12 ? .8 : .97 + .05 * hash(p.y * 3, 2))), capTone: white });
  turned(b, [[0, TOP - .01], [.05, TOP - .01], [.05, TOP + .03], [.03, TOP + .05], [.075, TOP + .1], [.09, TOP + .15], [.075, TOP + .2], [.035, TOP + .235], [0, TOP + .24]], 10, (i, j) => (j < 4 ? iron : brass));   // the ball on top
  const rope = tone(0xb9ad92);   // the halyard, down to its cleat
  tube(b, [V(.012, 2.6, .062), V(.02, 6.4, .085), V(.01, TOP - .05, .045)], { sides: 4, radius: () => .008, tone: () => rope, capTone: rope });
  box(b, iron, [0, 2.6, .058], [.03, .17, .035]);
  for (const y of [.03, SIZE[1] - .03]) turned(b, [[.035, FLAG_AT[1] - y - .02], [.056, FLAG_AT[1] - y - .02], [.056, FLAG_AT[1] - y + .02], [.03, FLAG_AT[1] - y + .02]], 8, () => iron);   // the rings the flag is tied to
  return b.geometry();
}

// where a point of the cloth, x out from the pole and y down from its top edge, is blown to at `ph` through its ripples. up: 0 hanging a bit slack, 1 stood out straight in a gale
function blown(x, y, ph, up, out) {
  const s = x / SIZE[0], slack = 1 - up;
  out[0] = .056 + x * (.95 - .07 * slack) - .03 * s * Math.sin(5 * s - ph);
  out[1] = -y - s * s * (.12 + .5 * slack) + .035 * s * Math.sin(4.2 * s - 1.1 * ph + y);
  out[2] = s ** .8 * (.17 + .05 * slack) * Math.sin(5.6 * s - ph + .7 * y) + .05 * s * Math.sin(12 * s - 1.7 * ph + 2 * y);
  return out;
}
const CLOTH_AT = [];   // each corner of each triangle, on the flat cloth
for (const back of [0, 1]) for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
  const [a, b, c, d] = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]].map(([u, v]) => [u / NX * SIZE[0], v / NY * SIZE[1]]);
  CLOTH_AT.push(...(back ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
}
export function flagGeometry() {   // hung from FLAG_AT, flying toward +x
  const pos = [], col = [], p = [0, 0, 0];
  CLOTH_AT.forEach(([x, y], i) => { pos.push(...blown(x, y, 1, .5, p)); const f = Math.floor(i / 6), t = tone(CLOTH, .97 + .05 * hash(f, 1)); col.push(...t); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Fly the flag: joint, its own joint; yaw: which way its pole faces; [wx, wz]: the wind, 1 being a breeze.
const _p = [0, 0, 0];
export function flyFlag(joint, yaw, dt, wx, wz) {
  const F = joint.userData, P = joint.children[0].geometry.attributes.position, blow = Math.min(4, Math.hypot(wx, wz)), want = Math.atan2(-wz, wx) - yaw;
  F.ph = (F.ph ?? yaw * 3) + dt * (3.4 + 3.2 * blow);
  F.up = (F.up ?? .5) + (Math.min(1, .2 + .3 * blow) - (F.up ?? .5)) * Math.min(1, dt * 2);
  const by = F.yaw === undefined ? want : F.yaw + Math.atan2(Math.sin(want - F.yaw), Math.cos(want - F.yaw)) * Math.min(1, dt * (1 + blow));
  F.yaw = by; joint.rotation.y = by + .09 * Math.sin(F.ph * .23);
  for (let i = 0; i < CLOTH_AT.length; i++) { blown(CLOTH_AT[i][0], CLOTH_AT[i][1], F.ph, F.up, _p); P.setXYZ(i, _p[0], _p[1], _p[2]); }
  P.needsUpdate = true;
}
