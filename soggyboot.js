// The soggy boot out of the ponds: an old brown lace-up workboot that's been under water for years. Toe along +x, base at y 0.
// Its upper is one skin, lofted from the toe back round the heel and up the shaft: slumped, creased, blotched and gone green at
// the bottom. Its sole is coming away at the toe, its laces are undone, and it's still full of pond. One mesh; three of them (v 0-2).
import * as THREE from 'three';
import { Builder, tube } from './models.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const hue = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const lerp = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
const HIDES = [[0x664428, 0x5a3b22, 0x714d30], [0x6e4b30, 0x614028, 0x7a5639], [0x59402c, 0x4d3625, 0x654a34]].map((r) => r.map(hue));
const [WET, PALE, SALT, ALGAE, ALGAE2, SILT] = [0x33231a, 0x958060, 0xa99c7e, 0x4c5a2a, 0x64702f, 0x5b5138].map(hue);
const [TONGUE, TONGUE2, INSIDE, INSIDE2, WATER, WATER2] = [0x4a3524, 0x3b2a1d, 0x1f1712, 0x2b2018, 0x2f3a22, 0x3f4b2a].map(hue);
const [SOLE, SOLE2, WELT, WELT2, STITCH, LACE, LACE2, RUST, RUST2, HOLE] = [0x25211c, 0x322c23, 0x7a6644, 0x5f5236, 0xb3a37c, 0x9a8c6a, 0x776d4c, 0x8a4c26, 0x6b3a20, 0x120d0a].map(hue);
const [WEED, WEED2, DUCK, SHELL, SHELL2] = [0x4d6427, 0x64802f, 0x86a03a, 0x6a5234, 0x92764a].map(hue);

// The skin's sections: the point on top (then in front), the one below (then behind), half the width, how flat it is underneath
const CUTS = [
  [.284, .088, .284, .072, .014, 0], [.28, .108, .277, .06, .046, .4], [.255, .122, .253, .05, .07, .7], [.212, .122, .217, .038, .083, 1], [.172, .112, .18, .032, .086, 1],
  [.137, .126, .145, .031, .083, 1], [.104, .149, .105, .031, .078, 1], [.074, .175, .06, .031, .072, 1], [.05, .199, .008, .031, .068, 1], [.035, .22, -.052, .031, .068, .9],
  [.027, .238, -.108, .031, .068, .7], [.021, .253, -.138, .046, .066, .3], [.017, .268, -.147, .085, .064, 0], [.015, .285, -.146, .132, .062, 0], [.018, .306, -.135, .183, .061, 0],
  [.03, .334, -.13, .236, .064, 0], [.042, .364, -.138, .286, .069, 0], [.047, .395, -.156, .325, .073, 0], [.043, .422, -.176, .348, .076, 0],
];
const LAST = CUTS.length - 1;
function cut(s) {   // smoothly between them
  const i = Math.min(LAST - 1, Math.floor(s)), t = s - i, at = (n) => CUTS[clamp(n, 0, LAST)];
  return CUTS[0].map((_, k) => { const [a, b, c, d] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); });
}
const inward = (x) => -.013 * sm(.04, .28, x);   // the foot turns in toward the toe

export function soggyBootGeometry(v = 0) {
  const b = new Builder(), [HIDE, HIDE2, HIDE3] = HIDES[v], side = v === 1 ? -1 : 1, lean = [.042, .03, .052][v] * side;
  const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + v * 19.3) * 43758.5453; return n - Math.floor(n); };
  const noise = (p, size) => {   // soft blotches about `size` metres across
    const q = [p.x / size, p.y / size, p.z / size], i = q.map(Math.floor), f = q.map((n, k) => sm(0, 1, n - i[k]));
    let sum = 0;
    for (let c = 0; c < 8; c++) { const o = [c & 1, c >> 1 & 1, c >> 2]; sum += hash(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((m, n, k) => m * (n ? f[k] : 1 - f[k]), 1); }
    return sum;
  };
  const fold = (s, n) => Math.abs(((s * n) % 1 + 1) % 1 * 2 - 1) * 2 - 1;   // creases: a sharp zigzag, -1 to 1
  const throat = (s) => sm(6, 6.7, s), gap = (s) => .27 + .16 * sm(12, 18, s);   // the lacing's opening: how deep the tongue lies, and its half angle
  // a point on the skin: `s` along it, `a` round it from the front, `out` metres off it
  const skin = (s, a, out = 0) => {
    const [tx, ty, bx, by, w, flat] = cut(s), c = Math.cos(a), n = Math.sin(a), top = Math.abs(a) < Math.PI / 2;
    const cu = Math.sign(c) * Math.abs(c) ** (top ? 1 : 1 - .55 * flat), sz = Math.sign(n) * Math.abs(n) ** (1 - .35 * flat);
    const cx = (tx + bx) / 2, cy = (ty + by) / 2, ux = (tx - bx) / 2, uy = (ty - by) / 2, ul = Math.hypot(ux, uy);
    let d = out;
    d += .0075 * bump(s, 5, 1.2) * fold(s + .12 * n, 1.25) * clamp(c + .5);                                         // across the toes, where it bent
    d += .015 * bump(s, 13.4, 2.1) * fold(s + .3 * Math.sin(a * 2 + v * 2), .8) * (1 - .35 * bump(a, 0, .5));       // the ankle's collapsed in folds
    d -= .02 * bump(s, 2.3, .9) * bump(a, side * .55, .5);                                                          // the toe's stoved in
    d -= .034 * bump(s, 16.6, 1.7) * bump(a, side * 1.75, .7);                                                      // and one side of the shaft
    d += .004 * sm(17, 17.3, s) + .0035 * (noise(V(s * .5 + 9, a, 3), .6) - .5) * sm(0, 1, s);                       // a padded collar; lumps
    const p = V(cx + ux * cu, cy + uy * cu, w * sz), o = V(ux / ul * c / ul, uy / ul * c / ul, n / w).normalize();
    p.addScaledVector(o, d);
    p.z += inward(p.x) + lean * sm(11.5, 18, s);
    if (flat > .05 && a && Math.abs(a) > Math.PI / 2) p.y = Math.max(p.y, by);
    return p;
  };
  // the leather, face by face
  const leather = (p, s, a) => {
    const back = Math.abs(a) > 2.2, blot = noise(p, .085), fine = noise(p, .03);
    let c = fine > .62 ? HIDE3 : fine < .36 ? HIDE2 : HIDE;
    if (s < 3.1 || back && s > 9.4 && s < 13.6) c = lerp(c, HIDE2, .65);   // toe cap and heel counter
    c = blot > .5 ? lerp(c, PALE, clamp((blot - .5) * 2.6, 0, .42)) : lerp(c, WET, clamp((.5 - blot) * 3.4, 0, .62));   // bleached here, sodden there
    c = lerp(c, WET, .34 * bump(s, 13.4, 2.6) * clamp(-fold(s + .3 * Math.sin(a * 2 + v * 2), .8)));
    const tide = p.y - .205 - .03 * (noise(p, .09) - .5);
    if (Math.abs(tide) < .009) c = lerp(c, SALT, .5);   // a scum line
    const green = .055 * noise(V(p.x + 3, p.y, p.z), .07) + .026 - p.y;   // slime and silt round the bottom
    if (green > 0) c = lerp(c, fine > .55 ? ALGAE2 : fine < .4 ? SILT : ALGAE, clamp(.3 + green * 14, 0, .7));
    return c;
  };
  // the skin itself, with the tongue sunk in the front of it
  const S = [0, .5, 1, 1.6, 2.3, 2.95, 3.12, 3.6, 4, 4.4, 4.8, 5.2, 5.6, 6, 6.6, 7.2, 8, 8.8, 9.5, 10.1, 10.7, 11.25, 11.9, 12.5, 13.125, 13.75, 14.375, 15, 15.6, 16.3, 17, 17.3, 17.7, 18];
  const rest = 7, round = (s) => {
    const g = gap(s), half = [.5 * g, g, g + .03, ...Array.from({ length: rest - 1 }, (_, k) => g + .03 + (Math.PI - g - .03) * (k + 1) / rest)];
    return [0, ...half, Math.PI, ...half.slice().reverse().map((a) => -a)];
  };
  const rings = S.map((s) => { const A = round(s), last = A.length; return A.map((a, k) => ({ a, p: skin(s, a, k < 3 || k > last - 3 ? -.0095 * throat(s) : 0) })); });
  const N = rings[0].length;
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < N; k++) {
    const j = (k + 1) % N, [p, q, r, t] = [rings[i][k], rings[i + 1][k], rings[i + 1][j], rings[i][j]], s = (S[i] + S[i + 1]) / 2;
    const mid = p.p.clone().add(q.p).add(r.p).add(t.p).multiplyScalar(.25), a = Math.abs(p.a + (k === N - 1 ? 0 : t.a)) / 2;
    const tongue = s > 6.4 && (k < 2 || k > N - 3), step = s > 6.4 && (k === 2 || k === N - 3);
    const c = tongue ? (i % 2 ? TONGUE : TONGUE2) : step ? WET : mid.y < .075 && s < 3 && a > 2.3 ? INSIDE : i === 5 ? lerp(STITCH, SILT, .45) : s > 17 ? lerp(leather(mid, s, a), WET, .45) : leather(mid, s, a);
    b.quad(p.p, q.p, r.p, t.p, c);
  }
  for (let k = 1; k < N - 1; k++) b.tri(rings[0][0].p, rings[0][k].p, rings[0][k + 1].p, HIDE2, V(1, 0, 0));
  // inside: the lining turns over the collar and goes down to the water, which lies level
  const rim = rings.at(-1).map((o) => o.p), LEVEL = .345, mid = rim.reduce((m, p) => m.add(p), V(0, 0, 0)).multiplyScalar(1 / N);
  const lip = rim.map((p) => p.clone().lerp(mid, .13).setY(p.y - .004)), pool = lip.map((p) => { const q = p.clone().lerp(mid, .1); q.x += (p.x > mid.x ? -.008 : .012); return q.setY(Math.min(LEVEL, p.y - .006)); });
  const eye = V(mid.x, LEVEL, mid.z);
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    b.quad(rim[k], lip[k], lip[j], rim[j], k % 3 ? HIDE2 : lerp(HIDE2, PALE, .3), V(0, 1, 0));
    b.quad(lip[k], pool[k], pool[j], lip[j], k % 2 ? INSIDE : INSIDE2, mid.clone().sub(lip[k]).setY(.02));
    b.tri(eye, pool[k], pool[j], k % 5 < 2 ? WATER2 : WATER, V(0, 1, 0));
  }
  for (const [x, z, r] of [[.035, .012, .0075], [.022, .02, .006], [-.045, -.022, .0075], [-.034, -.03, .0055], [-.03, .024, .0065]])   // duckweed on it
    for (let k = 0; k < 6; k++) { const at = (n) => V(eye.x + x + Math.cos(n / 6 * TAU) * r, LEVEL + .0035, eye.z + z + Math.sin(n / 6 * TAU) * r); b.tri(V(eye.x + x, LEVEL + .005, eye.z + z), at(k), at(k + 1), DUCK, V(0, 1, 0)); }
  // a thin flap with two faces, from rows of points across it
  const flap = (rows, tone, thick) => {
    const up = rows.map((r, i) => r.map((p, k) => { const n = rows[Math.min(i + 1, rows.length - 1)][k].clone().sub(rows[Math.max(i - 1, 0)][k]), w = r.at(-1).clone().sub(r[0]); return n.cross(w).normalize().multiplyScalar(thick); }));
    const low = rows.map((r, i) => r.map((p, k) => p.clone().sub(up[i][k]))), m = rows[0].length - 1;
    for (let i = 0; i < rows.length - 1; i++) {
      for (let k = 0; k < m; k++) { b.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1], tone(i, k), up[i][k]); b.quad(low[i][k], low[i + 1][k], low[i + 1][k + 1], low[i][k + 1], lerp(tone(i, k), WET, .5), up[i][k].clone().negate()); }
      for (const [k, o] of [[0, 1], [m, m - 1]]) b.quad(rows[i][k], rows[i + 1][k], low[i + 1][k], low[i][k], WET, rows[i][k].clone().sub(rows[i][o]));
    }
    for (let k = 0; k < m; k++) b.quad(rows.at(-1)[k], rows.at(-1)[k + 1], low.at(-1)[k + 1], low.at(-1)[k], WET, rows.at(-1)[k].clone().sub(rows.at(-2)[k]));
  };
  // the tongue lolls out over the front
  const root = skin(17.6, 0, -.006), wide = .036;
  flap([[-.004, -.02, 1], [.014, .02, 1.08], [.04, .032, 1.14], [.064, .017, 1.1], [.074, -.012, .85]].map(([x, y, w], i) => [-1, -.35, .35, 1].map((k) => V(root.x + x - .004 * k * k, root.y + y + (i ? .005 * k * side : 0), root.z + k * wide * w + side * .003 * i))), (i, k) => (i + k) % 3 ? TONGUE : lerp(TONGUE, PALE, .3), .006);
  // the pull tab at the back, folded over
  const heel = skin(17.2, Math.PI, .003);
  flap([[.006, .012], [-.008, .022], [-.017, .012], [-.017, -.02]].map(([x, y]) => [-.013, .013].map((z) => V(heel.x + x, heel.y + y, heel.z + z))), (i) => i % 2 ? LACE2 : WELT2, .004);

  // the sole: a welt all round, then lugged rubber under the ball of the foot and the heel
  const HALF = [[.298, 0], [.293, .029], [.277, .054], [.251, .077], [.212, .091], [.167, .094], [.12, .088], [.07, .078], [.02, .073], [-.04, .074], [-.09, .075], [-.126, .067], [-.147, .044], [-.156, 0]];
  const line = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, z]) => [x, -z])].map(([x, z]) => [x, z + inward(x)]);
  const droop = (x) => .004 * sm(.2, .3, x);   // (its toe hangs a little lower than the rest)
  const slab = (pts, y0, y1, tone, top, under) => {
    const c = pts.reduce((m, [x, z]) => [m[0] + x / pts.length, m[1] + z / pts.length], [0, 0]), at = ([x, z], y) => V(x, y ? y - droop(x) : 0, z);
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], out = V(q[1] - p[1], 0, p[0] - q[0]); if (out.x * ((p[0] + q[0]) / 2 - c[0]) + out.z * ((p[1] + q[1]) / 2 - c[1]) < 0) out.negate();
      b.quad(at(p, y0), at(q, y0), at(q, y1), at(p, y1), tone(i, p), out);
      if (top) b.tri(at(c, y1), at(p, y1), at(q, y1), top(i, p), V(0, 1, 0));
      if (under) b.tri(at(c, y0), at(p, y0), at(q, y0), under, V(0, -1, 0));
    });
  };
  slab(line, .02, .031, (i, p) => hash(i, 1, 2) > .6 ? lerp(WELT, ALGAE, .55) : hash(i, 4, 2) > .5 ? WELT2 : WELT, (i, [x]) => x > .2 ? INSIDE2 : i % 3 ? WELT2 : SILT, SOLE);
  const lugs = (keep) => {   // the outline again, notched
    const edge = [], pts = line.filter(([x]) => keep(x)), n = pts.length, from = pts.findIndex((p, i) => { const q = pts[(i + 1) % n]; return line.indexOf(q) !== (line.indexOf(p) + 1) % line.length; }), run = from < 0 ? pts : [...pts.slice(from + 1), ...pts.slice(0, from + 1)];
    const c = run.reduce((m, [x, z]) => [m[0] + x / n, m[1] + z / n], [0, 0]), pull = ([x, z], k) => { const l = Math.hypot(x - c[0], z - c[1]); return [x - (x - c[0]) / l * k, z - (z - c[1]) / l * k]; };
    run.forEach((p, i) => {
      if (i === n - 1) { edge.push(pull(p, .003)); return; }
      const q = run[i + 1], on = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      edge.push(pull(on(0), .003), pull(on(.62), .003), pull(on(.68), .011), pull(on(.94), .011));
    });
    return edge;
  };
  for (const keep of [(x) => x > .06, (x) => x < -.03]) slab(lugs(keep), 0, .02, (i) => i % 4 === 0 ? SOLE2 : i % 7 ? SOLE : lerp(SOLE, ALGAE, .4), null, SOLE);
  // rusty tacks standing in the gap where the toe's come away
  for (const [x, z] of [[.268, -.034], [.283, -.004], [.27, .028]]) tube(b, [V(x, .025, z), V(x + .003, .042, z)], { sides: 4, radius: () => .0022, tone: () => RUST });

  // eyelets, and the laces: slack across the instep, undone above
  const holes = [7.3, 8.9, 10.7, 12.7, 14.7, 16.5], hook = (i, d, out = .003) => skin(holes[i], d * (gap(holes[i]) + .13), out);
  for (let i = 0; i < 6; i++) for (const d of [1, -1]) {
    const o = hook(i, d, .0005), n = hook(i, d, .02).sub(o).normalize(), t = V(0, 0, 1).cross(n).normalize(), w = n.clone().cross(t), at = (k, r, h) => o.clone().addScaledVector(n, h).addScaledVector(t, Math.cos(k / 6 * TAU) * r).addScaledVector(w, Math.sin(k / 6 * TAU) * r);
    for (let k = 0; k < 6; k++) { b.quad(at(k, .0085, 0), at(k + 1, .0085, 0), at(k + 1, .0062, .0032), at(k, .0062, .0032), k % 2 ? RUST : RUST2, at(k + .5, .02, .01).sub(o)); b.tri(o.clone().addScaledVector(n, .0022), at(k, .0062, .0032), at(k + 1, .0062, .0032), HOLE, n); }
  }
  const lace = (pts, n, r = .0036) => tube(b, new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n), { sides: 4, radius: () => r, tone: (t) => Math.floor(t * n) % 3 ? LACE : LACE2 });
  const over = (i, d, j, e, h) => lace([hook(i, d), skin((holes[i] + holes[j]) / 2, d * .02, h), hook(j, e)], 5);
  over(0, 1, 0, -1, .004);
  for (let i = 0; i < 4; i++) { over(i, 1, i + 1, -1, .004); over(i, -1, i + 1, 1, .0115); }
  // one end trails down the side to the ground, the other flops over the toes
  const low = skin(8, side * 1.6, .012);
  lace([hook(4, side), skin(14.6, side * .85, .011), skin(13, side * 1.2, .011), skin(11, side * 1.35, .009), skin(9, side * 1.5, .009), V(low.x + .02, .04, side * .094), V(.07, .0045, side * .118), V(.115, .0045, side * .135), V(.15, .0045, side * .118)], 22);
  lace([hook(4, -side), skin(13.6, -side * .75, .012), skin(11.5, -side * .8, .012), skin(9, -side * .75, .009), skin(7, -side * .5, .009), skin(5.6, -side * .15, .008), skin(4.6, side * .2, .008), skin(3.7, side * .15, .007)], 20);

  // pondweed hung over the collar and down one side, a scrap of it on the toe
  const weed = (pts, n, leaf) => {
    const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);
    tube(b, path, { sides: 4, radius: (t) => .0034 * (1 - .5 * t), tone: (t) => Math.floor(t * 9) % 2 ? WEED : WEED2 });
    for (let i = 1; i < n; i++) for (const d of i % 2 ? [1] : [-1]) {
      const p = path[i], along = path[i + 1].clone().sub(path[i - 1]).normalize(), off = V(p.x + .05, 0, p.z).normalize(), w = along.clone().cross(off).normalize().multiplyScalar(d);
      const tip = p.clone().addScaledVector(w, leaf).addScaledVector(along, leaf * .5).addScaledVector(off, .004), belly = p.clone().addScaledVector(w, leaf * .5).addScaledVector(along, leaf * .6).addScaledVector(off, .005), c = i % 3 ? WEED2 : WEED;
      for (const f of [1, -1]) b.quad(p, belly, tip, p.clone().addScaledVector(w, leaf * .55), c, off.clone().multiplyScalar(f));
    }
  };
  const W = -side;
  weed([V(eye.x - .01, LEVEL + .004, eye.z + W * .02), lip[side > 0 ? N - 7 : 7].clone().add(V(0, .008, 0)), skin(17.8, W * 1.9, .009), skin(16.4, W * 1.95, .008), skin(14.8, W * 1.85, .01), skin(13, W * 1.95, .009), skin(11.6, W * 1.8, .009)], 13, .024);
  weed([skin(2.2, W * 1.3, .004), skin(2.8, W * .7, .005), skin(3.3, W * .1, .006), skin(3, side * .6, .004)], 6, .018);
  // a pond snail on the heel
  const at = skin(11.8, side * 2.25, .006), off = skin(11.8, side * 2.25, .03).sub(at).normalize(), up = V(0, 1, 0).addScaledVector(off, -off.y).normalize(), ac = up.clone().cross(off);
  tube(b, Array.from({ length: 15 }, (_, i) => { const k = i / 14, a = k * TAU * 2.2, r = .0135 * (1 - k) ** 1.1; return at.clone().addScaledVector(up, Math.cos(a) * r).addScaledVector(ac, Math.sin(a) * r).addScaledVector(off, .004 + .014 * k); }), { sides: 5, radius: (t) => .0088 * (1 - .8 * t), tone: (t) => Math.floor(t * 14) % 3 ? SHELL : SHELL2 });
  return b.geometry();
}
