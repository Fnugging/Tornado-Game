// What the game's people share: a skeleton, the tools for sculpting a body on it, and the walking, running and skinning.
// Each person has a file of their own for looks and moves (roughneck.js, hayseed.js, trailertrash.js, bumpkin.js, miner.js, drifter.js, ranger.js).
// Everyone is one mesh, 6 feet tall without the hat (the Lonely Lookout, on a skeleton of her own, 5 foot 7), facing +X, right hand on +Z. Every corner follows one or two
// bones, so knees and elbows bend without gaps and each person still costs a single draw call.
import * as THREE from 'three';
import { Builder } from './models.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export const hue = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const near = (p, x, y, z, r) => Math.max(0, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / r);
// soft patches of dirt, the same every time: 0..1 at a point, bigger numbers dirtier
export const patch = (p, k) => .5 + .5 * Math.sin(p.x * 21 + k * 2.1 + 2 * Math.sin(p.y * 13 + k)) * Math.cos(p.z * 19 - p.y * 9 + k * 1.7);
export const front = (k, n) => Math.min((k + 1) % n, n - 1 - k);   // how far round from the front a ring's face is
export const fleck = (i, k) => (i * 17 + k * 13 + i * k * 7) % 11;

// ---- skeleton: [name, parent, joint] in the rest pose (standing, arms hanging) ----
export const GRIP = [.04, .884, .286];   // the middle of the right fist, where the handle of what he holds runs through
export const JOINTS = [
  ['hips', -1, [0, .95, 0]], ['chest', 0, [0, 1.07, 0]], ['head', 1, [.005, 1.56, 0]],
  ['armR', 1, [0, 1.465, .205]], ['foreR', 3, [-.004, 1.2, .262]], ['handR', 4, [.018, .955, .282]],
  ['armL', 1, [0, 1.465, -.205]], ['foreL', 6, [-.004, 1.2, -.262]], ['handL', 7, [.018, .955, -.282]],
  ['thighR', 0, [0, .93, .1]], ['shinR', 9, [0, .52, .104]], ['footR', 10, [0, .1, .108]],
  ['thighL', 0, [0, .93, -.1]], ['shinL', 12, [0, .52, -.104]], ['footL', 13, [0, .1, -.108]],
  ['tool', 5, GRIP], ['gripR', 5, [.018, .955, .282]],   // (gripR: a second right hand, shaped to a trigger; only one of the two shows, see grasp())
];
export const B = Object.fromEntries(JOINTS.map(([n], i) => [n, i]));

// A skeleton: joints as above (each hangs off the one its number names) and what follows from them. crown: how far over the head's joint
// the top of the hat is. Everyone has MAN's unless his `u.sk` says otherwise (ranger.js has one of her own); keeps: what's on the
// `tool` bone is part of them, so it shows even in a portrait.
export function skeleton(joints, { crown = .42, keeps = false } = {}) {
  const at = (n) => joints[B[n]][2], long = (a, c) => Math.hypot(at(a)[0] - at(c)[0], at(a)[1] - at(c)[1]);
  return { joints, crown, keeps, thigh: long('thighR', 'shinR'), shin: long('shinR', 'footR'), hip: at('thighR')[1], ankle: at('footR')[1],
    offset: joints.map(([, p, j]) => p < 0 ? V(...j) : V(...j).sub(V(...joints[p][2]))) };
}
const MAN = skeleton(JOINTS);

// A Builder that also notes which bones each corner follows: points carry .s = [bone, other bone, the other's share].
export class Skinned extends Builder {
  constructor() { super(); this.skin = []; }
  tri(a, b, c, tone, out) {
    if (out && b.clone().sub(a).cross(c.clone().sub(a)).dot(out) < 0) [b, c] = [c, b];
    if (typeof tone === 'function') { super.tri(a, b, c, 1); this.col.splice(-9, 9, ...tone(a), ...tone(b), ...tone(c)); }   // (dirt that spreads across faces: coloured corner by corner)
    else super.tri(a, b, c, tone);
    for (const v of [a, b, c]) this.skin.push(...v.s);
  }
}
export const one = (bone) => [B[bone], B[bone], 0];
export const mix = (a, b, w) => [B[a], B[b], w];

// the shapes a body is built from, added to `b`
export const sculptor = (b) => {
  // a level ring of n corners: x from cx-back to cx+front, z half-width w; sq < 1 squares it off
  const ring = (y, cx, cz, front, back, w, s, n = 12, sq = 1) => {
    const c = V(cx, y, cz); c.s = s;
    return { c, pts: Array.from({ length: n }, (_, k) => {
      const a = (k + .5) / n * TAU, co = Math.cos(a), si = Math.sin(a), f = (v) => Math.sign(v) * Math.abs(v) ** sq;
      const v = V(cx + f(co) * (co > 0 ? front : back), y, cz + f(si) * w); v.s = s; return v;
    }) };
  };
  const loft = (rings, paint, caps = [true, true]) => {
    for (let i = 1; i < rings.length; i++) {
      const A = rings[i - 1], C = rings[i], n = A.pts.length, mid = A.c.clone().lerp(C.c, .5);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, p = A.pts[k].clone().add(A.pts[j]).add(C.pts[j]).add(C.pts[k]).multiplyScalar(.25);
        b.quad(A.pts[k], A.pts[j], C.pts[j], C.pts[k], paint(p, i, k, n), p.clone().sub(mid));
      }
    }
    for (const [on, i, o] of [[caps[0], 0, 1], [caps[1], rings.length - 1, rings.length - 2]]) if (on) {
      const R = rings[i], out = R.c.clone().sub(rings[o].c), n = R.pts.length;
      for (let k = 0; k < n; k++) b.tri(R.c, R.pts[k], R.pts[(k + 1) % n], paint(R.c, i, k, n), out);
    }
  };
  // a rounded lump, n sides by m bands
  const blob = (x, y, z, rx, ry, rz, s, paint, n = 8, m = 5) => {
    const rings = [];
    for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + Math.PI * clamp(i / m, .06, .94), r = Math.cos(a); rings.push(ring(y + ry * Math.sin(a), x, z, rx * r, rx * r, rz * r, s, n)); }
    loft(rings, typeof paint === 'function' ? paint : () => paint);
  };
  // a run of cross-sections along x: [x, cy, half height, half width], eight-sided with cut corners
  const bar = (rows, s, paint, [ox, oy, oz] = [0, 0, 0]) => {
    const rings = rows.map(([x, cy, h, w]) => {
      const c = V(ox + x, oy + cy, oz); c.s = s;
      return { c, pts: [[1, .55], [.55, 1], [-.55, 1], [-1, .55], [-1, -.55], [-.55, -1], [.55, -1], [1, -.55]].map(([u, v]) => { const p = V(ox + x, oy + cy + u * h, oz + v * w); p.s = s; return p; }) };
    });
    loft(rings, paint);
  };

  // a round rod through points [x, y, z], r its radius at each
  const rod = (pts, r, s, paint, n = 5) => {
    const rings = pts.map((q, i) => {
      const a = V(...pts[Math.max(0, i - 1)]), dir = V(...pts[Math.min(pts.length - 1, i + 1)]).sub(a).normalize(), o = V(...q); o.s = s;
      const up = Math.abs(dir.x) < .9 ? V(1, 0, 0) : V(0, 1, 0), u = up.addScaledVector(dir, -up.dot(dir)).normalize(), w = dir.clone().cross(u), R = Array.isArray(r) ? r[i] : r;
      return { c: o, pts: Array.from({ length: n }, (_, k) => { const t = (k + .5) / n * TAU, v = o.clone().addScaledVector(u, Math.cos(t) * R).addScaledVector(w, Math.sin(t) * R); v.s = s; return v; }) };
    });
    loft(rings, paint);
  };
  return { ring, loft, blob, bar, rod };
};

// Both hands on one long thing (a gun). `hold`, all in the chest's own space, standing: g where the right fist grips it, yaw and
// pitch the way it points, fore how far along it the left fist goes and left how much that hand is on it (0..1; off it, the wrist
// is at `free`), `grasp`, if given, how the right hand sits on it (see grasp()) and grasped how far it has gone over to that (0..1), and poleR, poleL the way each elbow points. `wrist`, if given, is the way from the right fist to its wrist. Works out arms, hands and the gun, whatever the chest is doing.
// A right hand shaped to one particular grip, set out in the gun's own space from where the hand holds it: `wrist` where the wrist is,
// `back` the way from the knuckles to the wrist, `out` the way the back of the hand faces. `rest(x, y, z)` is where a point of it goes in the rest pose.
export function grasp(wrist, back, out) {
  const y = V(...back).normalize(), z = across(V(...out), y), at = V(...JOINTS[B.handR][2]), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)), undo = turn.clone().invert();
  return { wrist: V(...wrist), turn, rest: (px, py, pz) => V(px, py, pz).sub(V(...wrist)).applyQuaternion(undo).add(at).toArray() };
}
const grabs = {};
{ for (const n of ['armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'tool', 'gripR']) grabs[B[n]] = new THREE.Matrix4(); }
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _b1 = new THREE.Matrix4(), _b2 = new THREE.Matrix4();
function across(v, d) { const o = v.clone().addScaledVector(d, -v.dot(d)); return o.lengthSq() < 1e-8 ? V(0, 0, 1) : o.normalize(); }
function takeHold(h) {
  const chest = V(...JOINTS[B.chest][2]), gun = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.yaw ?? 0, h.pitch ?? 0, 'YXZ')), barrel = V(1, 0, 0).applyQuaternion(gun);
  const put = (n, rot, at) => grabs[B[n]].makeRotationFromQuaternion(rot).setPosition(at.clone().sub(chest));
  for (const [S, s] of [['R', 1], ['L', -1]]) {
    const joint = (n) => V(...JOINTS[B[n + S]][2]), A = joint('arm'), E = joint('fore').sub(A), F = joint('hand').sub(joint('fore')), pole = V(...h['pole' + S]).normalize(), on = s > 0 ? 1 : h.left ?? 1;
    const own = h.hands?.[S], along = own ? own.along : barrel;   // (own: each hand has its own hold, like on a steering wheel: where, which way the thumb's end of the fist points, and the way to the wrist)
    const fist = own ? own.g.clone() : V(...h.g).addScaledVector(along, s > 0 ? 0 : h.fore), palm = V(GRIP[0], GRIP[1], s * GRIP[2]).sub(joint('hand'));
    const up = across(own ? own.wrist : s > 0 && h.wrist ? V(...h.wrist) : A.clone().addScaledVector(pole, .27).sub(fist), along);   // from fist to wrist
    const grip = _q.setFromRotationMatrix(_b1.makeBasis(along, up, along.clone().cross(up))), wrist = fist.sub(palm.applyQuaternion(grip));
    const over = s > 0 && h.grasp ? h.grasped : 0;
    if (over > 0) { wrist.lerp(h.grasp.wrist.clone().applyQuaternion(gun).add(V(...h.g)), over); grip.slerp(_q2.copy(gun).multiply(h.grasp.turn), over); }
    if (on < 1) wrist.lerp(V(...h.free), 1 - on);
    // two bones from the shoulder to the wrist: how far the elbow folds, then which way the whole arm turns
    const d = wrist.sub(A), c = E.z + F.z, a = Math.hypot(E.x, E.y), f = Math.hypot(F.x, F.y), L = clamp(Math.sqrt(Math.max(0, d.lengthSq() - c * c)), Math.abs(a - f) + .01, a + f - .002);
    const fold = Math.acos(clamp((L * L - a * a - f * f) / (2 * a * f), -1, 1)) - (Math.atan2(F.y, F.x) - Math.atan2(E.y, E.x)), bent = F.applyAxisAngle(V(0, 0, 1), fold), v = E.clone().add(bent), len = v.length();
    v.normalize(); d.normalize();
    const e2 = across(E, v), t2 = across(pole, d);
    const arm = new THREE.Quaternion().setFromRotationMatrix(_b1.makeBasis(d, t2, d.clone().cross(t2)).multiply(_b2.makeBasis(v, e2, v.clone().cross(e2)).transpose()));
    const fore = arm.clone().multiply(_q2.setFromAxisAngle(V(0, 0, 1), fold));
    put('arm' + S, arm, A); put('fore' + S, fore, E.applyQuaternion(arm).add(A)); put('hand' + S, on < 1 ? fore.clone().slerp(grip, on) : grip, d.multiplyScalar(len).add(A));
    if (s > 0) { grabs[B.gripR].copy(grabs[B.handR]); grabs[over > .5 ? B.handR : B.gripR].scale(_s.set(1e-4, 1e-4, 1e-4)); }   // the hand not in use shrinks away inside the cuff
  }
  put('tool', gun, h.g ? V(...h.g) : chest);
}

// ---- animation ----
export const blendVal = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
// a move set out as poses at moments in time (.t), eased from one to the next
export function keyed(keys, t) {
  let i = 1; while (i < keys.length - 1 && keys[i].t < t) i++;
  const a = keys[i - 1], b = keys[i], k = ease((t - a.t) / (b.t - a.t)), out = {};
  for (const n in a) out[n] = blendVal(a[n], b[n], k);
  return out;
}

const bones = JOINTS.map(() => new THREE.Matrix4()), world = JOINTS.map(() => new THREE.Matrix4());
const turn = JOINTS.map(() => new THREE.Euler()), _m = new THREE.Matrix4();

// One foot over a stride: planted and sliding back exactly as fast as he moves, heel off, swung through, heel down.
export function footAt(phase, stance, length, height) {
  const p = phase / stance, sw = Math.max(0, (phase - stance) / (1 - stance));
  const x = sw === 0 ? length * (stance / 2 - phase) : length * (stance * (sw - .5) - Math.sin(TAU * sw) / TAU);
  const tilt = sw === 0 ? .28 * (1 - ease(p / .2)) - .72 * ease((p - .6) / .4) : -.72 + ease(sw * 1.15) * 1.0;
  return { x, tilt, y: height * Math.sin(Math.PI * sw) ** 2 + .19 * Math.sin(Math.max(0, -tilt)) + .085 * Math.sin(Math.max(0, tilt)) };
}
// Put mesh m in a pose: arms [out, forward, and if need be round to the side], chest and head [tip, turn, lean], hipsY, step (feet apart), and what he holds:
// `tool`, its tilt in the hand, or `aim`, its angle up from straight ahead (aimY turns that). The legs come from the stride.
export function bend(m, u, pose, { cycle, w, r, alert, still, moving, stride }) {
  const K = u.sk ?? MAN, J = K.joints, THIGH = K.thigh, SHIN = K.shin, shown = u.armed !== false || K.keeps;
  // legs: solved from where each foot is, so nothing slides
  const step = pose.step * still, dip = pose.dip ?? (pose.legs ? 0 : -.005 - .02 * alert * still - .035 * step - w * (.03 - .016 * Math.cos(2 * TAU * (cycle - .29))) - r * (.075 - .05 * Math.cos(2 * TAU * (cycle - .52))));
  for (const e of turn) e.set(0, 0, 0);
  turn[B.hips].set(0, pose.hipsY, 0);
  turn[B.chest].set(...pose.chest); turn[B.chest].y -= pose.hipsY;
  turn[B.head].set(...pose.head);
  turn[B.armR].set(pose.armR[0], pose.armR[2] ?? 0, pose.armR[1]); turn[B.foreR].z = pose.foreR; turn[B.handR].z = pose.handR;
  turn[B.armL].set(pose.armL[0], pose.armL[2] ?? 0, pose.armL[1]); turn[B.foreL].z = pose.foreL;
  turn[B.tool].z = pose.tool ?? 0;
  for (const [S, off, side] of [['R', 0, -1], ['L', .5, 1]]) {
    if (pose.legs) { const [a, c, d, out = 0, side = 0] = pose.legs[S]; turn[B['thigh' + S]].set(side, out, a); turn[B['shin' + S]].z = c; turn[B['foot' + S]].z = d; continue; }   // (sitting: hip, knee and ankle just as given; and, if given, how far the thigh is turned outward and lifted to the side)
    const ph = (cycle + off) % 1, a = footAt(ph, .6, stride.walk, .085), g = footAt(ph, .34, stride.run, .3);
    const x = w * a.x + r * g.x + side * (.2 * step + .025 * still), y = w * a.y + r * g.y, tilt = w * a.tilt + r * g.tilt;
    const dy = K.hip + dip - K.ankle - y, d = Math.min(Math.hypot(x, dy), THIGH + SHIN - .002);
    const lift = Math.atan2(x, dy) + Math.acos(clamp((THIGH ** 2 + d * d - SHIN ** 2) / (2 * THIGH * d), -1, 1));
    const knee = Math.acos(clamp((THIGH ** 2 + SHIN ** 2 - d * d) / (2 * THIGH * SHIN), -1, 1)) - Math.PI;
    turn[B['thigh' + S]].set(0, -pose.hipsY, lift); turn[B['shin' + S]].z = knee; turn[B['foot' + S]].z = tilt - lift - knee;
  }
  if (pose.hold) takeHold(pose.hold);
  for (let i = 0; i < J.length; i++) {
    const p = J[i][1];
    if (pose.hold && grabs[i]) { world[i].multiplyMatrices(world[B.chest], grabs[i]); if (i === B.tool && u.armed === false) world[i].scale(_s.set(1e-4, 1e-4, 1e-4)); bones[i].copy(world[i]).multiply(_m.makeTranslation(-J[i][2][0], -J[i][2][1], -J[i][2][2])); continue; }
    _m.makeRotationFromEuler(turn[i]).setPosition(K.offset[i]);
    if (i === B.tool && pose.toolMove) { _m.elements[12] += pose.toolMove[0]; _m.elements[13] += pose.toolMove[1]; }   // (carried to somewhere else on what it hangs from)
    if (i === B.gripR && pose.strapMove) { _m.elements[12] += pose.strapMove[0]; _m.elements[13] += pose.strapMove[1]; }
    if (i === B.tool && !shown) _m.scale(_s.set(1e-4, 1e-4, 1e-4));
    if (i === B.tool && pose.aim !== undefined) {   // (held at this angle whatever the arm does)
      _s.setFromMatrixPosition(_m).applyMatrix4(world[p]); const q = u.armed === false ? 1e-4 : 1;
      world[i].makeRotationFromEuler(_e.set(0, pose.aimY ?? 0, pose.aim, 'YXZ')).scale(_s2.set(q, q, q)).setPosition(_s);
    } else if (p < 0) { world[i].copy(_m); world[i].elements[13] += dip; } else world[i].multiplyMatrices(world[p], _m);
    bones[i].copy(world[i]).multiply(_m.makeTranslation(-J[i][2][0], -J[i][2][1], -J[i][2][2]));
  }
  (u.crown ??= new THREE.Vector3()).set(0, K.crown, 0).applyMatrix4(world[B.head]);   // just over his hat, in his own space: what hangs over his head follows it
  const at = m.geometry.attributes.position, P = at.array, skin = u.skin;
  if (!u.rest) { u.rest = P.slice(); m.geometry.boundingSphere.radius += .9; }   // (room for a raised arm)
  const R = u.rest;
  for (let i = 0; i < P.length; i += 3) {
    const x = R[i], y = R[i + 1], z = R[i + 2], a = bones[skin[i]].elements, k = skin[i + 2];
    let X = a[0] * x + a[4] * y + a[8] * z + a[12], Y = a[1] * x + a[5] * y + a[9] * z + a[13], Z = a[2] * x + a[6] * y + a[10] * z + a[14];
    if (k) {
      const q = bones[skin[i + 1]].elements;
      X += (q[0] * x + q[4] * y + q[8] * z + q[12] - X) * k; Y += (q[1] * x + q[5] * y + q[9] * z + q[13] - Y) * k; Z += (q[2] * x + q[6] * y + q[10] * z + q[14] - Z) * k;
    }
    P[i] = X; P[i + 1] = Y; P[i + 2] = Z;
  }
  at.needsUpdate = true;
}
const _s = new THREE.Vector3(), _s2 = new THREE.Vector3(), _e = new THREE.Euler();
// where what's in the hand is, as last posed, in the person's own space
export const toolMatrix = (out) => out.copy(world[B.tool]);

// For clothes: points on a trunk given as rows [height, middle, front, back, half width, squareness], and patches and stitching laid on it.
// `skinOf(y, z)` says which bones a point follows; `edge` is the colour of a patch's turned-in edges.
export function tailor(b, trunk, skinOf, edge, legwear) {   // (legwear: gives the trousers(), once made; what lies over them rests on them)
  // a point on the front (side 1) or back (-1), `off` out from the trunk
  const on = (y, z, side, off) => {
    const worn = legwear?.()?.on(y, z, side, off); if (worn) return worn;
    let i = 1; while (i < trunk.length - 1 && trunk[i][0] < y) i++;
    const A = trunk[i - 1], C = trunk[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, cx, f, bk, w, sq] = A.map((v, j) => v + (C[j] - v) * k);
    const si = Math.min(.97, (Math.abs(z) / w) ** (1 / sq)), co = Math.sqrt(1 - si * si) ** sq;
    const v = V(cx + side * (co * (side > 0 ? f : bk) + off), y, z); v.s = skinOf(y, z); return v;
  };
  // a patch between two edges: rows of [height, one edge, other edge]
  const panel = (rows, side, off, paint, n = 4) => {
    const lay = (d) => rows.map(([y, z0, z1]) => Array.from({ length: n + 1 }, (_, j) => on(y, z0 + (z1 - z0) * j / n, side, d))), P = lay(off), I = lay(Math.max(.001, off - .014)), R = P.length - 1;
    for (let i = 1; i <= R; i++) for (let j = 1; j <= n; j++) b.quad(P[i - 1][j - 1], P[i - 1][j], P[i][j], P[i][j - 1], paint(P[i][j], i, j), V(side, 0, 0));
    for (let i = 1; i <= R; i++) for (const [j, s] of [[0, -1], [n, 1]]) b.quad(P[i - 1][j], P[i][j], I[i][j], I[i - 1][j], edge, V(0, 0, s * Math.sign(rows[i][2] - rows[i][1])));
    for (let j = 1; j <= n; j++) for (const [i, s] of [[0, -1], [R, 1]]) b.quad(P[i][j - 1], P[i][j], I[i][j], I[i][j - 1], edge, V(0, s, 0));
  };
  return { on, panel };
}

// Trousers in one piece: rings round the hips from the top down to `fork`, where each half carries on as a leg, closed by a seam
// that runs under from back to front, `under` below the fork. hips: the heights of the rings, the last one the fork. hip(y): the
// hips there [height, middle, front, back, half width, squareness]; leg(s): the leg on side s, rows from where it stands clear of
// the hips down [height, middle, front, back, half width, bones, middle to the side]; seat(y, z, x): the bones up there. Returns
// on(y, z, side, off), a point on the front (1) or back (-1) of them, or null past their edges; beside(x, y, s, off), the same on
// the outside; settle: how near the seam the cloth is smoothed (all of it to here, none past there, passes); round(row, s), a ring that matches the legs'; turns, the angles of its corners.
export function trousers(b, { hips, hip, leg, seat, under, hipPaint, legPaint, hipSq = .86, legSq = .9, settle = [.04, .1, 24], shape, cap = false }) {
  const HALF = 14, SEAM = 8, N = HALF + SEAM, LEAN = Math.PI / 3, fork = hips[hips.length - 1], faces = [];
  const pow = (v, q) => Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** q, at = (x, y, z, s) => { const p = V(x, y, z); p.s = s; return p; };
  // the corners round a leg, evenly spaced, and round the hips each straight above its own, so the weave runs straight down through the join
  const turns = Array.from({ length: N }, (_, j) => j <= HALF ? -LEAN + (Math.PI + 2 * LEAN) * j / HALF : Math.PI + LEAN + (Math.PI - 2 * LEAN) * (j - HALF) / SEAM);
  const over = turns.slice(0, HALF + 1).map((a, j) => { const v0 = Math.sin(LEAN) ** legSq, h = Math.asin(clamp((pow(Math.sin(a), legSq) + v0) / (1 + v0), 0, 1) ** (1 / hipSq)); return j === 0 ? 0 : j === HALF ? Math.PI : j <= HALF / 2 ? h : Math.PI - h; });
  const hipAt = (y, a) => { const [, cx, f, bk, w, sq] = hip(y), co = Math.cos(a), z = pow(Math.sin(a), sq) * w, x = cx + pow(co, sq) * (co > 0 ? f : bk); return at(x, y, z, seat(y, z, x)); };
  const round = ([y, x, f, bk, w, sk, z], s) => turns.map((a) => { const co = Math.cos(a), si = Math.sin(a); return at(x + pow(co, legSq) * (co > 0 ? f : bk), y, s * (z + pow(si, legSq) * w), sk); });
  const facing = (p, q, r) => q.clone().sub(p).cross(r.clone().sub(p)).normalize();
  // each face's way out comes from the way the rings run: the folds by the seam face every which way
  const sew = (A, C, s, i, paint, keep) => {
    const n = A.length;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, out = A[j].clone().add(C[j]).sub(A[k]).sub(C[k]).cross(C[k].clone().add(C[j]).sub(A[k]).sub(A[j])).multiplyScalar(s);
      const tone = paint(A[k].clone().add(A[j]).add(C[j]).add(C[k]).multiplyScalar(.25), i, k, n, s);
      // (split across whichever corners leave the flatter fold)
      const q = facing(A[k], A[j], C[j]).dot(facing(A[k], C[j], C[k])) >= facing(A[j], C[j], C[k]).dot(facing(A[j], C[k], A[k])) ? [A[k], A[j], C[j], C[k]] : [A[j], C[j], C[k], A[k]];
      b.quad(...q, tone, out);
      if (keep) faces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
  };
  const H = hips.map((y) => Array.from({ length: HALF * 2 }, (_, j) => hipAt(y, j <= HALF ? over[j] : -over[HALF * 2 - j])));
  for (let i = 1; i < H.length; i++) sew(H[i - 1], H[i], 1, i, hipPaint, true);
  for (const s of [1, -1]) {
    const [, , f0, b0] = hip(fork), rows = leg(s), below = rows.map((r) => { const P = round(r, s); if (shape) P.forEach((p, k) => shape(p, r, turns[k], s)); return P; }), join = below[0];
    const top = Array.from({ length: N }, (_, j) => { if (j <= HALF) return hipAt(fork, s * over[j]); const a = Math.PI * (j - HALF) / SEAM, x = -Math.cos(a); return at(x * (x > 0 ? f0 : b0), fork - under * Math.sin(a) ** .8, 0, seat(fork, 0, x)); });
    // easing from the seat's outline to the thigh's, so neither end of it shows as a ledge
    const legs = [top, ...[1, 2, 3, 4, 5].map((i) => top.map((p, j) => { const k = i / 6, e = join[j], h = ease(k); return at(p.x + (e.x - p.x) * h, p.y + (e.y - p.y) * k, p.z + (e.z - p.z) * h); })), ...below];
    // then settled like cloth, each corner toward the middle of its neighbours, which takes out the puckers; by the seam only, so the hips keep their shape
    const near = legs.slice(0, 7).map((R) => R.map((p, j) => j > HALF ? 1 : 1 - ease((Math.abs(p.z) - settle[0]) / (settle[1] - settle[0]))));
    for (let pass = 0; pass < settle[2]; pass++) for (let i = 1; i < 7; i++) {
      const P = legs[i], was = P.map((p) => p.clone());
      P.forEach((p, j) => p.lerp(was[(j + 1) % N].clone().add(was[(j + N - 1) % N]).add(legs[i - 1][j]).add(legs[i + 1][j]).multiplyScalar(.25), .5 * near[i][j]));
    }
    for (let i = 1; i < 7; i++) for (const p of legs[i]) p.s = seat(p.y, p.z || s * 1e-6, p.x);
    for (let i = 1; i < legs.length; i++) sew(legs[i - 1], legs[i], s, i, legPaint, i < 9);
    if (cap) { const R = legs[legs.length - 1], [y, x, , , , sk, z] = rows[rows.length - 1], c = at(x, y, s * z, sk); for (let k = 0; k < N; k++) b.tri(c, R[k], R[(k + 1) % N], legPaint(c, legs.length - 1, k, N, s), V(0, -1, 0)); }
  }
  // the outermost face over (u, v), looking along axis d
  const reach = (u, v, a, c, d, side) => {
    let best = null;
    for (const [p, q, r] of faces) {
      const D = (q[a] - p[a]) * (r[c] - p[c]) - (r[a] - p[a]) * (q[c] - p[c]); if (Math.abs(D) < 1e-12) continue;
      const g = ((u - p[a]) * (r[c] - p[c]) - (r[a] - p[a]) * (v - p[c])) / D, h = ((q[a] - p[a]) * (v - p[c]) - (u - p[a]) * (q[c] - p[c])) / D;
      if (g < -1e-6 || h < -1e-6 || g + h > 1 + 1e-6) continue;
      const w = p[d] + (q[d] - p[d]) * g + (r[d] - p[d]) * h; if (best === null || side * w > side * best) best = w;
    }
    return best;
  };
  return { turns, round,
    on: (y, z, side, off) => { const x = y > hips[0] ? null : reach(z, y, 'z', 'y', 'x', side); return x === null ? null : at(x + side * off, y, z, seat(y, z, x)); },
    beside: (x, y, s, off) => { const z = reach(x, y, 'x', 'y', 'z', s); return z === null ? null : at(x, y, z + s * off, seat(y, z, x)); } };
}
// How far the seat of a man's trousers goes with each leg: more so lower down and further out. At the back it starts below the
// pockets, so the cloth folds under them when a leg swings back, and they stay flat
export const seatShare = (y, z, x = 0) => { const back = ease((.04 - x) / .08), bend = ease((.98 - y) / .19); return (bend + (ease((.9 - y) / .13) - bend) * back) * Math.max(ease(Math.abs(z) / .1), ease((.835 - y) / .05)); };
// The rows of a leg from `y` down, the first worked out between two of them
export const legFrom = (rows, y, bones) => { const i = rows.findIndex((r) => r[0] < y), A = rows[i - 1], C = rows[i], k = (A[0] - y) / (A[0] - C[0]); return [A.map((v, j) => j === 5 ? bones : v + (C[j] - v) * k), ...rows.slice(i)]; };
