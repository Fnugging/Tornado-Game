// The lookout's crest: a burning evergreen on an arrowhead shield. One drawing, worn on the Lonely Lookout's sleeve (ranger.js) and hung on the front of her tower.
import * as THREE from 'three';
import { Builder } from './models.js';
import { hue } from './people.js';

export const CREST = { back: hue(0x7a3f22), border: hue(0xb4643a), tree: hue(0x2d6a43), trunk: hue(0x3a2114), flame: [0xe8501c, 0xff9422, 0xffdc4a].map(hue) };
const half = [[0, -.036], [.0105, -.022], [.0195, -.006], [.0245, .013], [.0235, .025], [.012, .0305], [0, .032]];
export const SHIELD = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];   // (its outline in metres, as on the sleeve)

// what's drawn on it, back to front: { level: how far out it stands (1, 2...), tone, tris: [[x, y] x 3] }
export function crestArt() {
  const out = [], M = .001;
  const put = (level, tone, tris) => out.push({ level, tone, tris: tris.map((t) => t.map(([x, y]) => [x * M, y * M])) });
  // one tongue of flame: foot at (x, y), h tall, w across at its widest, its tip swept sideways
  const tongue = (level, x, y, h, w, sweep, tone) => {
    const rows = Array.from({ length: 11 }, (_, i) => { const t = i / 10, c = x + sweep * (t * t * 1.5 - .5 * Math.sin(t * Math.PI)), r = w / 2 * (t < .3 ? .3 + .7 * Math.sin(t / .3 * Math.PI / 2) : Math.pow(1 - (t - .3) / .7, .85)); return [[c - r, y + h * t], [c + r, y + h * t]]; });
    put(level, tone, rows.slice(1).flatMap(([l, r], i) => { const [a, b] = rows[i]; return [[a, b, r], [a, r, l]]; }));
  };
  const fire = (level, list) => list.forEach(([x, y, h, w, s], n) => { for (const [k, i] of [[1, 0], [.66, 1], [.36, 2]]) tongue(level + i + n % 2 * .3, x + s * .05 * i, y + .4 * i, h * k, w * (.45 + .55 * k), s * k, CREST.flame[i]); });
  const tree = (level, y0, k) => {
    put(level, CREST.trunk, [[[-1.9 * k, y0 - 7 * k], [1.9 * k, y0 - 7 * k], [1.9 * k, y0 + 1]], [[-1.9 * k, y0 - 7 * k], [1.9 * k, y0 + 1], [-1.9 * k, y0 + 1]]]);
    [[0, 11.2, 13], [7, 9.2, 12.5], [14, 7, 14]].forEach(([y, w, h], i) => { const b = y0 + y * k; put(level + .35 * (i + 1), CREST.tree, [[[-w * k, b - 1.2 * k], [0, b], [0, b + h * k]], [[0, b], [w * k, b - 1.2 * k], [0, b + h * k]]]); });
  };
  // the whole tree in front of one big blaze
  fire(1, [[-9.5, -8, 21, 8, -4], [9.5, -8, 22, 8, 4], [-4.5, -13, 34, 11, -5], [4.5, -13, 35, 11, 5], [0, -14, 39, 11, 1]]);
  tree(4, -7, .86);
  return out;
}

// the tower's sign: the same crest cut from board, with a raised rim. Its real size, and its shape scaled into a unit box (as destruct.js draws its pieces)
const K = 17, BACK = -.03, FACE = .012, TOP = .046;
export const SIGN = { w: .049 * K, h: .068 * K, d: TOP - BACK };
export function signGeometry() {
  const b = new Builder(), n = SHIELD.length, v = (x, y, z) => new THREE.Vector3(x * K / SIGN.w, (y + .002) * K / SIGN.h, (z - (TOP + BACK) / 2) / SIGN.d);
  const e = (j, k, z) => v(SHIELD[j % n][0] * k, SHIELD[j % n][1] * k, z), out = new THREE.Vector3(0, 0, 1), back = new THREE.Vector3(0, 0, -1);
  for (let j = 0; j < n; j++) {
    const side = new THREE.Vector3(SHIELD[j][0] + SHIELD[(j + 1) % n][0], SHIELD[j][1] + SHIELD[(j + 1) % n][1], 0);
    b.quad(e(j, 1, BACK), e(j + 1, 1, BACK), e(j + 1, 1, .03), e(j, 1, .03), CREST.border, side); b.quad(e(j, 1, .03), e(j + 1, 1, .03), e(j + 1, .84, .03), e(j, .84, .03), CREST.border, out);
    b.quad(e(j, .84, .03), e(j + 1, .84, .03), e(j + 1, .84, FACE), e(j, .84, FACE), CREST.border, side.clone().negate());
    b.tri(v(0, 0, FACE), e(j, .84, FACE), e(j + 1, .84, FACE), CREST.back, out); b.tri(v(0, 0, BACK), e(j, 1, BACK), e(j + 1, 1, BACK), CREST.back, back);
  }
  for (const { level, tone, tris } of crestArt()) for (const t of tris) b.tri(...t.map(([x, y]) => v(x, y, FACE + .0065 * level)), tone, out);
  return b.geometry();
}
