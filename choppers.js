// ---------- The biker gang's choppers ----------
// One low frame, V-twin and high handlebars, built three ways, a bike for each of the gang (LOOKS; `rider` says whose): one is slim and black,
// in bare metal with a striped tank, one big and grey with full fenders and a chrome headlamp, one
// long and dark oxblood with a pitchfork for a sissy bar.
// Front is +x, y 0 the ground. Sized to its rider: SEAT is where he sits, GRIPS where the middle of each fist goes and
// PEGS where each foot rests (+z the right side; the left is its mirror).
import * as THREE from 'three';
import { Builder, tube } from './models.js';
import { V, TAU, clamp, ease, hue, lerp3 } from './people.js';

export const SEAT = [-.28, .67, 0], GRIPS = [.2, 1.33, .36], PEGS = [.37, .35, .25];
export const REAR = [-.8, .335, 0];                 // the back axle; the front one is LOOKS[i].axle
const LEAN = .1;                                    // how far it leans on its stand (radians)

const c = (...h) => h.map(hue);
const [RUBBER, TREAD, WALL, BLACK, SOOT, LEATHER, LEATHER2, SEWN] = c(0x211f1f, 0x2c2a28, 0x37342f, 0x17171a, 0x26262a, 0x1d1918, 0x2b2422, 0x6b5f50);
const [SKYLIT, BRIGHT, MIRROR, SHADOW, EARTH] = c(0xf1f5f7, 0xc6ced3, 0x8d979e, 0x3d4247, 0x857a68);
const [ALLOY, ALLOY2, FIN, FIN2, LAMP, LAMP2, TAIL, BLUED] = c(0xa5a7a6, 0x85888a, 0x5b5d60, 0x3b3c40, 0xf7efcf, 0xd9d2b4, 0x8c1c1e, 0x8a7550);
// polished steel: sky on top of it, a dark horizon, dusty ground underneath
const CHROME = (p, o) => o.y > .62 ? SKYLIT : o.y > .2 ? BRIGHT : o.y > -.12 ? MIRROR : o.y > -.5 ? SHADOW : EARTH;
const PIPE = (p, o) => lerp3(CHROME(p, o), BLUED, .55 * ease((p.x - .08) / .14));   // (an exhaust, browned by the heat near the engine)
const lit = (tone, hi) => (p, o) => lerp3(tone, hi, clamp(o.y, 0, 1) ** 2 * .55);

export const LOOKS = [
  { name: 'Black, striped tank', rider: 'biker', axle: [1.06, .36, 0], tyre: .052, paint: 0x17161a, shine: 0x767682, dark: 0x0c0b0d, trim: 0xd8dadb, frame: 0x8f9294, tank: 'peanut', wide: .2, fork: .098 },
  { name: 'Grey, full fenders', rider: 'biker3', axle: [.99, .345, 0], tyre: .066, paint: 0x6b6a6d, shine: 0xc4c4c8, dark: 0x3b3a3d, trim: 0xc9ced2, frame: 0x1b1a1d, tank: 'fat', wide: .24, fork: .118 },
  { name: 'Oxblood, long fork', rider: 'biker2', axle: [1.26, .36, 0], tyre: .052, paint: 0x3a1417, shine: 0x8a5a58, dark: 0x18090b, trim: 0x9a8f76, frame: 0x1a191b, tank: 'coffin', wide: .2, fork: .098 },
];

// ---- shapes ----
const tell = (t, p, o, i, k) => typeof t === 'function' ? t(p, o, i, k) : t;
const smooth = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);
const make = (b) => {
  const face = (q, t, o, i, k) => { const m = q[0].clone().add(q[2]).multiplyScalar(.5); o = o.clone().normalize(); (q.length === 4 ? b.quad(...q, tell(t, m, o, i, k), o) : b.tri(...q, tell(t, m, o, i, k), o)); };
  // a round bar along points; r a number or r(t); n: how many steps a curve is smoothed into (0: straight from point to point)
  const rod = (pts, r, t, n = 0, sides = 8, caps = [true, true]) => {
    const path = n ? smooth(pts.map((p) => V(...p)), n) : pts.map((p) => V(...p)), last = path.length - 1;
    const tone = (m, f) => { const s = f * last, i = Math.min(last - 1, Math.floor(s)), on = path[i].clone().lerp(path[i + 1], .5); return tell(t, m, m.clone().sub(on).normalize(), i); };
    tube(b, path, { sides, radius: typeof r === 'function' ? r : () => r, faceTone: tone, capTone: tell(t, path[last], V(0, 0, 0)), caps });
  };
  // turned round an axis through `at`: bands between [radius, along the axis], listed so the outside is on the way along it
  const turned = (at, axis, prof, n, t, spin = 0) => {
    const a = V(...axis).normalize(), u = (Math.abs(a.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(a).normalize(), w = a.clone().cross(u), C = V(...at);
    const spoke = (k) => { const h = (k / n + spin) * TAU; return u.clone().multiplyScalar(Math.cos(h)).addScaledVector(w, Math.sin(h)); }, put = (r, x, k) => C.clone().addScaledVector(spoke(k), r).addScaledVector(a, x);
    for (let i = 1; i < prof.length; i++) for (let k = 0; k < n; k++) {
      const [r0, x0] = prof[i - 1], [r1, x1] = prof[i], o = spoke(k + .5).multiplyScalar(x1 - x0).addScaledVector(a, r0 - r1), A = put(r0, x0, k), D = put(r0, x0, k + 1), E = put(r1, x1, k + 1), F = put(r1, x1, k);
      if (r0 < 1e-5) face([A, E, F], t, o, i, k); else if (r1 < 1e-5) face([A, D, E], t, o, i, k); else face([A, D, E, F], t, o, i, k);
    }
  };
  // a flat plate cut to an outline in x-y, from z0 to z1, its outer edge (toward z1) bevelled by e
  const plate = (line, z0, z1, e, t) => {
    const mid = line.reduce((m, p) => [m[0] + p[0] / line.length, m[1] + p[1] / line.length], [0, 0]), out = Math.sign(z1 - z0), n = line.length;
    const ring = (k, z) => line.map(([x, y]) => { const l = Math.hypot(x - mid[0], y - mid[1]), f = (l - k) / l; return V(mid[0] + (x - mid[0]) * f, mid[1] + (y - mid[1]) * f, z); }), R = [ring(0, z0), ring(0, z1 - out * e), ring(e, z1)];
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, side = V((line[k][0] + line[j][0]) / 2 - mid[0], (line[k][1] + line[j][1]) / 2 - mid[1], 0);
      face([R[0][k], R[0][j], R[1][j], R[1][k]], t, side); if (e) face([R[1][k], R[1][j], R[2][j], R[2][k]], t, side.clone().normalize().add(V(0, 0, out)));
      face([V(...mid, z1), R[2][k], R[2][j]], t, V(0, 0, out)); face([V(...mid, z0), R[0][k], R[0][j]], t, V(0, 0, -out));
    }
  };
  // one smooth skin through sections along x: [x, middle height, half width, half height, squareness (1 round, less boxier)];
  // n: how many sides, or a list of angles from the top down one side (the other mirrors it), bent(u, a) shifting them along the way
  const hull = (secs, rings, sides, t, bent = (u, a) => a) => {
    const list = Array.isArray(sides) ? [...sides, ...sides.map((a) => -a).reverse()] : Array.from({ length: sides }, (_, k) => (k + .5) / sides * TAU), n = list.length;
    const at = (j) => new THREE.CatmullRomCurve3(secs.map((s) => V(s[0], s[1], s[2])), false, 'centripetal').getPoint(j), more = new THREE.CatmullRomCurve3(secs.map((s) => V(s[0], s[3], s[4] ?? 1)), false, 'centripetal');
    const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, G = Array.from({ length: rings + 1 }, (_, i) => { const p = at(i / rings), q = more.getPoint(i / rings); return { c: V(p.x, p.y, 0), pts: Array.from({ length: n }, (_, k) => { const A = list[k], a = Array.isArray(sides) ? Math.sign(A) * bent(i / rings, Math.abs(A)) : A; return V(p.x, p.y + pw(Math.cos(a), q.z) * q.y, pw(Math.sin(a), q.z) * p.z); }) }; });
    for (let i = 1; i <= rings; i++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, q = [G[i - 1].pts[k], G[i - 1].pts[j], G[i].pts[j], G[i].pts[k]], m = q[0].clone().add(q[2]).multiplyScalar(.5); face(q, t, m.sub(G[i].c.clone().add(G[i - 1].c).multiplyScalar(.5)), i, k); }
    for (const [i, s] of [[0, Math.sign(secs[0][0] - secs.at(-1)[0])], [rings, Math.sign(secs.at(-1)[0] - secs[0][0])]]) for (let k = 0; k < n; k++) face([G[i].c, G[i].pts[k], G[i].pts[(k + 1) % n]], t, V(s, 0, 0), i || 1, k);
  };
  return { face, rod, turned, plate, hull };
};
const stadium = (x0, y0, r0, x1, y1, r1, n = 7) => { const a = Math.atan2(y1 - y0, x1 - x0); return [...Array.from({ length: n + 1 }, (_, i) => { const h = a + Math.PI / 2 + i / n * Math.PI; return [x0 + Math.cos(h) * r0, y0 + Math.sin(h) * r0]; }), ...Array.from({ length: n + 1 }, (_, i) => { const h = a - Math.PI / 2 + i / n * Math.PI; return [x1 + Math.cos(h) * r1, y1 + Math.sin(h) * r1]; })]; };

// ---- a wheel about the z axis, its axle at the origin ----
function wheel(b, look, front) {
  const { rod, turned } = make(b), R = front ? look.axle[1] : REAR[1], w = front ? look.tyre : look.wide / 2, big = LOOKS.indexOf(look) === 1, tall = front ? big ? .095 : .07 : .105, rim = R - tall, n = 24;
  const fat = Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - .5) * 2.5; return [rim + tall * (.18 + .82 * Math.cos(a * .62) ** 1.5 * (1 - .1 * Math.abs(a) / 1.25)) , Math.sin(a) / Math.sin(1.25) * w]; });
  const top = Math.max(...fat.map((p) => p[0])); for (const p of fat) p[0] *= R / top;
  turned([0, 0, 0], [0, 0, 1], [[rim, -w * .7], ...fat, [rim, w * .7]], n, (p, o, i, k) => i === 1 || i === 8 ? RUBBER : i === 2 || i === 7 ? WALL : (k + i) % 2 ? TREAD : RUBBER);
  turned([0, 0, 0], [0, 0, 1], [[rim - .022, -w * .62], [rim + .003, -w * .74], [rim + .003, w * .74], [rim - .022, w * .62], [rim - .022, -w * .62]], n, CHROME);   // the rim
  const hw = front ? .06 : .088, hr = front ? .034 : .055;
  turned([0, 0, 0], [0, 0, 1], [[0, -hw], [hr * .6, -hw], [hr * 1.2, -hw * .8], [hr, -hw * .55], [hr, hw * .55], [hr * 1.2, hw * .8], [hr * .6, hw], [0, hw]], 12, CHROME);
  for (let k = 0; k < 20; k++) { const s = k % 2 ? 1 : -1, a = k / 20 * TAU, d = (k >> 1) % 2 ? .55 : -.55; rod([[Math.cos(a + d) * hr, Math.sin(a + d) * hr, s * hw * .72], [Math.cos(a) * (rim - .016), Math.sin(a) * (rim - .016), s * w * .2]], .0036, BRIGHT, 0, 3, [false, false]); }   // wire spokes, laced across each other
  if (front && big) for (const s of [1, -1]) turned([0, 0, s * .03], [0, 0, s], [[.1, 0], [.1, .022], [.085, .034], [.045, .036]], 14, lit(ALLOY2, BRIGHT));   // drum brake
  else if (front) turned([0, 0, -.066], [0, 0, 1], [[.05, -.003], [.125, -.003], [.125, .003], [.05, .003], [.05, -.003]], 18, (p, o, i, k) => k % 2 ? MIRROR : ALLOY2);   // the brake disc
}

// ---- everything but the wheels ----
function body(b, look) {
  const { face, rod, turned, plate, hull } = make(b), which = LOOKS.indexOf(look), A = look.axle, [rx, ry] = REAR;
  const [PAINT, SHINE, DARK, TRIM, FRAME] = [look.paint, look.shine, look.dark, look.trim, look.frame].map(hue), tubeTone = lit(FRAME, SHINE);
  const both = (f) => { f(1); f(-1); };
  // the fork's line, from the front axle up and back to the steering head
  const HEAD = [.5, .985], len = Math.hypot(HEAD[0] - A[0], HEAD[1] - A[1]), d = [(HEAD[0] - A[0]) / len, (HEAD[1] - A[1]) / len], f = [d[1], -d[0]], on = (t, off = 0) => [A[0] + d[0] * t + f[0] * off, A[1] + d[1] * t + f[1] * off];

  // ---- frame: backbone, down tube, a cradle under the engine, straight on to the back axle with no springs ----
  turned([...on(len - .06, -.05), 0], [...d, 0], [[0, -.075], [.03, -.075], [.034, -.06], [.027, -.05], [.027, .05], [.034, .06], [.03, .075], [0, .075]], 12, tubeTone);
  rod([[...on(len - .02, -.05), 0], [.1, .775, 0], [-.18, .665, 0]], .023, tubeTone, 6);
  rod([[...on(len - .1, -.05), 0], [.37, .62, 0], [.315, .36, 0], [.3, .27, 0]], .02, tubeTone, 8);
  both((s) => {
    rod([[.31, .3, 0], [.25, .235, s * .1], [-.1, .225, s * .115], [-.45, .245, s * .125], [rx + .03, ry, s * .152]], .016, tubeTone, 10);
    rod([[-.16, .665, s * .015], [-.3, .615, s * .1], [rx + .03, ry, s * .152]], .016, tubeTone, 8);
    plate(stadium(rx - .02, ry, .026, rx + .05, ry + .01, .024, 4), s * .143, s * .161, .003, ALLOY2);
    turned([rx, ry, s * .161], [0, 0, s], [[.019, 0], [.019, .014], [0, .018]], 6, CHROME);
    // footboards out in front: a peg and a control
    rod([[.3, .3, s * .02], [.34, .31, s * .13], [PEGS[0], PEGS[1] - .035, s * .17]], .012, CHROME, 5, 6);
    rod([[PEGS[0], PEGS[1] - .035, s * .17], [PEGS[0], PEGS[1] - .035, s * .31]], .017, (p, o, i) => BLACK, 0, 8);
    rod([[PEGS[0] + .02, PEGS[1] - .03, s * .17], [PEGS[0] + .11, PEGS[1] + .055, s * .19], [PEGS[0] + .11, PEGS[1] + .055, s * .25]], .008, CHROME, 0, 6);
  });
  rod([[-.17, .66, 0], [-.31, .25, 0]], .018, tubeTone);
  rod([[-.31, .235, -.118], [-.31, .235, .118]], .013, tubeTone, 0, 6);
  rod([[rx, ry, -.15], [rx, ry, .15]], .012, CHROME, 0, 8);

  // ---- V-twin ----
  const C = [.03, .365];
  turned([...C, 0], [0, 0, 1], [[0, -.088], [.1, -.088], [.122, -.066], [.122, .066], [.1, .088], [0, .088]], 16, lit(ALLOY2, BRIGHT));
  plate([[-.42, .3], [-.36, .26], [-.02, .255], [.05, .27], [-.02, .46], [-.36, .47], [-.42, .43]], -.074, .074, .004, lit(ALLOY2, ALLOY));   // gearbox
  for (const s of [1, -1]) {
    const a = V(s * .39, .92, 0).normalize(), at = (h) => [C[0] + a.x * h, C[1] + a.y * h, 0], fins = []; for (let i = 0; i < 5; i++) fins.push([.076, i * .0258], [.076, i * .0258 + .011], [.056, i * .0258 + .0145], [.056, i * .0258 + .022]);
    turned(at(.108), a.toArray(), fins, 10, (p, o, i) => i % 4 === 1 ? FIN : i % 4 === 3 ? FIN2 : ALLOY2);
    turned(at(.236), a.toArray(), [[0, 0], [.08, 0], [.083, .012], [.068, .017], [.083, .022], [.083, .036], [.074, .042], [.074, .062], [.056, .084], [0, .09]], 12, (p, o, i) => i > 5 ? CHROME(p, o) : i % 2 ? FIN : ALLOY2);
    for (const k of [-.026, .026]) rod([[C[0] + s * .045 + k * .8, C[1] + .06, .1], [at(.24)[0] + k, at(.24)[1], .074]], .0082, CHROME, 0, 6);   // pushrod tubes
  }
  turned([C[0], C[1], .088], [0, 0, 1], [[.108, 0], [.108, .014], [.088, .03], [.04, .034], [.034, .04], [0, .042]], 16, CHROME);   // the cam cover
  const box = stadium(-.33, .375, .082, .03, C[1], .112); plate(box, -.086, -.142, .014, CHROME);   // the primary drive's cover
  turned([.03, C[1], -.142], [0, 0, -1], [[.055, 0], [.052, .007], [0, .009]], 14, lit(DARK, SHINE));
  turned([-.33, .375, -.142], [0, 0, -1], [[.04, 0], [.036, .006], [0, .008]], 12, ALLOY2);
  rod([[.03, .605, .03], [.03, .615, .1]], .024, ALLOY2, 0, 8);
  if (which === 1) { plate(stadium(-.045, .612, .05, .105, .612, .05), .098, .138, .01, CHROME); plate(stadium(-.045, .612, .034, .105, .612, .034), .138, .144, .002, BLACK); plate(stadium(-.045, .612, .024, .105, .612, .024), .144, .15, .002, CHROME); }   // the air cleaner: a big oval
  else plate(stadium(-.035, .6, .034, .055, .618, .066), .098, .142, .014, CHROME);   // or a teardrop
  both((s) => rod([[-.33, .375 + s * .036, -.118], [rx, ry + s * .068, -.122]], .0065, (p, o, i) => FIN2, 0, 4));   // the chain
  turned([rx, ry, -.128], [0, 0, 1], [[.05, 0], [.072, 0], [.072, .01], [.05, .01], [.05, 0]], 18, ALLOY2);
  turned([-.345, .545, 0], [0, 0, 1], [[0, -.1], [.05, -.1], [.066, -.086], [.066, .086], [.05, .1], [0, .1]], 16, (p, o, i) => i === 3 ? lit(PAINT, SHINE)(p, o) : CHROME(p, o));   // the oil tank

  if (which === 1) {   // chrome side covers, spring struts, and an engine guard in front
    both((s) => { plate([[-.47, .43], [-.31, .43], [-.29, .6], [-.45, .6]], s * .1, s * .15, .008, CHROME); rod([[rx + .04, ry + .03, s * .16], [rx + .1, ry + .19, s * .162]], .021, CHROME, 0, 8); rod([[rx + .1, ry + .19, s * .162], [rx + .15, ry + .33, s * .164]], .027, CHROME, 0, 8); rod([[.4, .66, s * .02], [.45, .63, s * .13], [.44, .48, s * .18], [.37, .31, s * .15], [.31, .275, s * .03]], .013, CHROME, 12, 7); });
  }

  // ---- exhausts, down the right side ----
  const r = (t) => .0245;
  const front = [[.205, .622, .03], [.262, .6, .075], [.262, .48, .135], [.17, .34, .176], [0, .285, .19], [-.4, .285, .197]], back = [[-.15, .622, .04], [-.2, .605, .1], [-.215, .5, .168], [-.29, .4, .197], [-.45, .372, .199]];
  const ends = [[[-.6, .285, .199], [-.8, .285, .2]], [[-.8, .275, .2], [-1.2, .275, .205]], [[-.8, .27, .2], [-1.24, .235, .205]]][which], ends2 = [[[-.75, .362, .203], [-1.0, .355, .205]], [[-.52, .33, .2], [-.6, .285, .2]], [[-.8, .345, .203], [-1.12, .32, .205]]][which];
  for (const p of [[...front, ...ends], [...back, ...ends2]]) {
    const wide = which === 1 ? p[1] === front[1] ? (t) => t > .62 ? .045 : .0245 : r : which === 2 ? (t) => .0245 + .016 * ease((t - .5) / .45) : (t) => .0245 + .009 * ease((t - .72) / .06);
    rod(p, wide, PIPE, 22, 10, [true, false]);
    if (which === 1 && p[1] !== front[1]) continue;   // (the back one runs into the front one's silencer)
    const E = V(...p.at(-1)), dir = E.clone().sub(V(...p.at(-2))).normalize(), R = wide(1);
    turned(E.toArray(), dir.toArray(), [[R, -.001], [R * .8, -.001], [R * .74, -.05], [0, -.05]].map(([q, x]) => [q, x]), 10, (q, o, i) => i === 1 ? BRIGHT : BLACK);   // open at the end, sooty inside
  }

  // ---- fork, front axle and lamp ----
  both((s) => {
    const z = s * look.fork, P = (t, off = 0) => [...on(t, off), z];
    if (which !== 2) { rod([P(-.03), P(len * .47)], .027, lit(ALLOY, SKYLIT), 0, 10); rod([P(len * .47), P(len + .055)], .0195, CHROME, 0, 10); turned(P(len * .47), [...d, 0], [[.0195, -.012], [.031, -.012], [.031, .012], [.0195, .02]], 10, CHROME); if (which === 1) { rod([P(len * .62), P(len + .02)], .037, CHROME, 0, 10); turned([...on(len - .1, .06), s * .165], [1, -.06, s * .15], [[0, -.05], [.026, -.035], [.033, 0], [.034, .006], [.026, .02], [0, .028]], 10, (p, o, i) => i > 3 ? hue(0xa8682e) : CHROME(p, o)); rod([[...on(len - .1, .04), s * .1], [...on(len - .1, .045), s * .165]], .008, CHROME, 0, 6); rod([[A[0] - .05, A[1] + .27, s * .07], P(.265)], .012, CHROME, 0, 6); } }
    else {   // a springer: a rigid leg behind, a lighter one ahead of it on a rocker, and a pair of coils up by the lamp
      rod([P(.05, -.035), P(len + .055)], .0175, CHROME, 0, 8); rod([P(.02, .045), P(len * .72, .045), P(len * .8, .05)], .0125, CHROME, 0, 8);
      plate(stadium(...on(.05, -.045), .02, ...on(-.005, .03), .02, 4), s * .088, s * .112, .003, CHROME);
      const coil = []; for (let i = 0; i < 8; i++) coil.push([.026, i * .017], [.026, i * .017 + .006], [.017, i * .017 + .0085], [.017, i * .017 + .0145]);
      turned([...on(len * .8, .05), s * .062], [...d, 0], coil, 9, (p, o, i) => i % 4 === 1 ? CHROME(p, o) : SOOT);
    }
    turned([A[0], A[1], s * look.fork], [0, 0, s], [[.03, -.02], [.03, .02], [.018, .034], [0, .036]], 10, CHROME);
  });
  rod([[A[0], A[1], -look.fork], [A[0], A[1], look.fork]], .011, CHROME, 0, 8);
  const slab = (t, hx, hz) => { const p = (u, v, z) => { const [x, y] = on(t + u, v); return V(x, y, z); }, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * .013, -.028 + j * hx]); for (let k = 0; k < 4; k++) { const [a, e] = [q[k], q[(k + 1) % 4]], m = p((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, 0).sub(p(0, -.028, 0)); face([p(...a, -hz), p(...e, -hz), p(...e, hz), p(...a, hz)], CHROME, m); } for (const s of [1, -1]) face(q.map((a) => p(...a, s * hz)), CHROME, V(0, 0, s)); };
  slab(len - .15, .056, look.fork + .03); slab(len + .03, .056, look.fork + .03);   // the yokes
  const L = on(len - .06, which === 2 ? .13 : .1);
  rod([[...on(len - .06, .0), 0], [...L, 0]], .014, CHROME, 0, 6);
  const G = which === 1 ? 1.32 : .92;   // the grey one's lamp is a big one, in a chrome housing between the fork legs
  turned([L[0] + (which === 1 ? .03 : .015), L[1], 0], [1, -.06, 0], [[0, -.085], [.03, -.08], [.062, -.055], [.08, -.01], [.084, .03], [.088, .034], [.088, .044], [.076, .046], [.05, .058], [0, .064]].map(([q, x]) => [q * G, x * G]), 16, (p, o, i) => i > 7 ? (i === 9 ? LAMP : LAMP2) : CHROME(p, o));

  // ---- high handlebars ----
  const T = on(len + .05, -.028), [gx, gy, gz] = GRIPS;
  const inner = [gx + .062, gy + .012, gz - .075], tip = [gx - .055, gy - .011, gz + .067];
  both((s) => {
    const m = (p) => [p[0], p[1], p[2] * s];
    rod([[T[0], T[1] - .02, s * .045], [T[0] - .01, T[1] + .045, s * .045]], .017, CHROME, 0, 8);
    const path = which === 2 ? [[T[0] - .01, T[1] + .05, 0], [T[0] - .01, T[1] + .05, .075], [T[0] - .05, gy - .02, .13], [T[0] - .1, gy + .014, .25], inner, tip]
      : [[T[0] - .01, T[1] + .05, 0], [T[0] - .01, T[1] + .05, .09], [T[0] - .015, T[1] + .09, .2], [T[0] - .04, T[1] + .2, .272], [T[0] - .08, gy - .03, .272], [gx + .1, gy + .016, .272], inner, tip];
    rod(path.map(m), .0135, CHROME, which === 2 ? 0 : 20, 8, [false, true]);
    const way = V(...m(tip)).sub(V(...m(inner))).normalize();
    turned(m(inner), way.toArray(), [[.0135, .018], [.024, .02], [.02, .028], [.02, .14], [.024, .144], [.022, .158], [0, .16]], 10, (p, o, i) => i > 4 ? CHROME(p, o) : i === 3 ? SOOT : BLACK);   // the grip
    rod([[inner[0] + .025, inner[1] - .004, inner[2] + .002], [inner[0] + .055, inner[1] - .006, inner[2] + .03], [tip[0] + .052, tip[1] - .002, tip[2] + .012]].map(m), .0062, CHROME, 5, 6);   // the lever
    rod([[inner[0], inner[1], inner[2] + .006], [inner[0] + .028, inner[1] - .004, inner[2] + .004]].map(m), .013, SOOT, 0, 6);
    if (which !== 2) { const M = [inner[0] + .02, inner[1] + .15, inner[2] + .045]; rod([[inner[0] + .012, inner[1] + .01, inner[2]], M].map(m), .0055, CHROME, 0, 5); turned(m(M), [-1, .1, 0], [[0, -.014], [.034, -.01], [.04, 0], [.036, .003], [0, .003]], 12, (p, o, i) => i === 4 ? BRIGHT : CHROME(p, o)); }   // mirrors
    rod([[inner[0], inner[1] - .012, inner[2]], [T[0] + .02, T[1] + .16, .2], [T[0] + .05, T[1] - .02, .06], [T[0] + .01, T[1] - .15, .035]].map(m), .0045, BLACK, 9, 4);   // cables
  });
  if (which === 1) rod([[T[0] - .044, T[1] + .2, -.268], [T[0] - .044, T[1] + .2, .268]], .009, CHROME, 0, 8);

  // ---- tank ----
  const [RED, CREAM, BLUE] = c(0x7d3430, 0xb9b3a4, 0x4d6579), stripes = [.35, .72, 1.02, 1.2, 1.36, 1.42, 1.58, 1.64, 1.8, 2.05, 2.4, 2.8], panel = [.3, .6, .85, .92, 1.2, 1.5, 1.8, 1.87, 2.3, 2.75], swell = (u) => .06 + .5 * Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp((u - .1) / .78, 0, 1))));
  const plan = [
    // three stripes the length of it, dipping behind the middle and rising to the front
    { list: stripes, bent: (u, a) => a + Math.sin(a) * (.42 * ease((u - .22) / .4) - .22), art: (u, m) => u < .05 || u > .93 ? null : m === 4 ? RED : m === 6 ? CREAM : m === 8 ? BLUE : null },
    { list: [.3, .62, .95, 1.25, 1.5, 1.56, 1.85, 2.2, 2.7], bent: (u, a) => a, art: (u, m) => m === 5 && u > .08 && u < .9 ? TRIM : null },   // one fine line
    // a dark panel outlined in cream, pointed at both ends
    { list: panel, bent: (u, a) => { const e = swell(u), lo = 1.36 - e, hi = 1.36 + e; return a <= .85 ? a / .85 * lo : a >= 1.87 ? hi + (a - 1.87) / (Math.PI - 1.87) * (Math.PI - hi) : lo + (a - .85) / 1.02 * (hi - lo); }, art: (u, m) => u < .1 || u > .88 ? null : m === 3 || m === 7 ? TRIM : m > 3 && m < 7 ? DARK : null },
  ][which];
  const secs = { peanut: [[.455, .935, .03, .03], [.43, .93, .075, .062], [.3, .9, .108, .085], [.14, .855, .105, .08], [-.02, .795, .075, .055], [-.11, .755, .02, .02]],
    fat: [[.45, .925, .05, .04], [.42, .92, .11, .075], [.3, .9, .158, .102], [.12, .85, .165, .1], [-.04, .79, .12, .07], [-.15, .745, .03, .025]],
    coffin: [[.47, .935, .04, .035, .5], [.455, .935, .07, .06, .5], [.24, .885, .135, .08, .5], [.05, .825, .115, .064, .5], [-.12, .76, .055, .032, .5], [-.13, .757, .04, .022, .5]] }[look.tank];
  const x0 = secs[0][0], x1 = secs.at(-1)[0], hi = lit(PAINT, SHINE), slope = (x) => { let i = 1; while (i < secs.length - 1 && secs[i][0] > x) i++; const [P, Q] = [secs[i - 1], secs[i]], k = clamp((P[0] - x) / (P[0] - Q[0]), 0, 1); return [0, 1, 2, 3].map((j) => P[j] + (Q[j] - P[j]) * k); };
  hull(secs, which ? 18 : 22, plan.list, (p, o, i, k) => { const N = plan.list.length * 2, m = slope(p.x), t = i ? plan.art((x0 - p.x) / (x0 - x1), Math.min(k + 1, N - k - 1)) : null; return t ? lerp3(t, SKYLIT, clamp(o.y, 0, 1) ** 3 * .25) : p.y < m[1] - m[3] * .72 ? DARK : hi(p, o); }, plan.bent);
  { const m = slope(.26); turned([.26, m[1] + m[3] - .004, which === 1 ? .055 : 0], [.25, 1, 0], [[.03, 0], [.034, .006], [.03, .014], [0, .018]], 12, CHROME); }

  // ---- seat, back fender, sissy bar ----
  const hide = (p, o, i) => o.y > .25 && i % 2 ? LEATHER2 : LEATHER;
  hull([[-.1, .7, .06, .02], [-.13, .7, .1, .032], [-.24, .668, .138, .034], [-.36, .672, .15, .042], [-.45, .71, .135, .05], [-.5, .745, .1, .035], [-.515, .75, .05, .015]], 12, 12, hide);
  if (which === 1) hull([[-.49, .735, .07, .02], [-.52, .765, .125, .045], [-.66, .772, .14, .05], [-.82, .768, .125, .046], [-.88, .755, .06, .02]], 10, 12, hide);
  else hull([[-.5, .722, .05, .015], [-.53, .728, .085, .028], [-.66, .74, .098, .034], [-.8, .75, .09, .032], [-.835, .75, .05, .015]], 10, 10, hide);
  const up = (a) => V(Math.cos(a), Math.sin(a), 0);
  // a fender round the wheel at C, F from its axle to the inside of the crown, W half its width, from angle a0 to a1; skirt: how far its sides come down
  const fender = (C, F, W, a0, a1, skirt, n, tone) => {
    const cross = [[-1, -skirt], [-.94, -.018], [-.6, .006], [0, .014], [.6, .006], [.94, -.018], [1, -skirt]], P = (i, [z, h], q) => { const e = i === 0 || i === n ? .94 : 1; return V(...C).add(V(0, 0, z * (W * e - q))).addScaledVector(up(a0 + (a1 - a0) * i / n), F + h - q); };
    for (let i = 1; i <= n; i++) for (let k = 1; k < cross.length; k++) for (const q of [0, .005]) { const o = up(a0 + (a1 - a0) * (i - .5) / n).multiplyScalar(k === 1 || k === 6 ? .3 : 1).add(V(0, 0, k === 1 ? -1 : k === 6 ? 1 : 0)); face([P(i - 1, cross[k - 1], q), P(i, cross[k - 1], q), P(i, cross[k], q), P(i - 1, cross[k], q)], q ? BLACK : tone, q ? o.negate() : o, i, k - 1); }
    for (const i of [0, n]) for (let k = 1; k < cross.length; k++) face([P(i, cross[k - 1], 0), P(i, cross[k], 0), P(i, cross[k], .005), P(i, cross[k - 1], .005)], DARK, up((i ? a1 : a0) + (i ? 1 : -1) * 1.57));
  };
  {
    const F = ry + .04, W = look.wide / 2 + .02, a1 = which === 1 ? 2.98 : 2.5;
    fender(REAR, F, W, .72, a1, which === 1 ? .12 : .055, 14, which === 0 ? CHROME : (p, o, i, k) => which === 2 && (k === 2 || k === 3) ? DARK : hi(p, o));
    if (which === 1) fender(A, A[1] + .035, look.tyre + .02, .42, 2.8, .1, 14, hi);
    else both((s) => rod([[rx, ry, s * .152], [rx + .05, ry + .28, s * (W + .012)]], .009, CHROME, 0, 6));
    const e = a1 - .28, E = up(e).multiplyScalar(F + .012).add(V(rx, ry, 0)), o = up(e); turned(E.toArray(), o.toArray(), [[.034, -.004], [.034, .012], [.028, .03], [0, .038]], 12, (p, q, i) => i === 1 ? CHROME(p, q) : TAIL);
  }
  if (which !== 1) {
    const Y = which ? 1.12 : 1.2, top = -.96;
    both((s) => rod(which ? [[rx - .01, ry + .03, s * .17], [-.86, .72, s * .15], [-.9, .9, s * .12], [top + .02, Y, s * .11]] : [[rx - .01, ry + .03, s * .17], [-.86, .72, s * .15], [-.9, .95, s * .13], [top + .02, 1.08, s * .11], [top, 1.2, s * .055], [top - .01, 1.3, 0]], .011, CHROME, 12, 8));
    if (which) {   // a pitchfork
      const t = (z, y, w = 0) => [top + .02 - (y - Y) * .16 + w, y, z];
      rod([t(-.112, Y), t(0, Y - .03), t(.112, Y)], .011, CHROME, 8, 8); rod([t(0, .7, -.02), t(0, Y + .24)], .0105, CHROME, 0, 8);
      for (const [z, y] of [[-.112, Y + .17], [0, Y + .24], [.112, Y + .17]]) { if (z) rod([t(z, Y - .01), t(z * .93, y)], .0105, CHROME, 0, 8); const w = z * .93, q = [[-.036, -.012], [0, .085], [.036, -.012], [0, .012]].map(([i, j]) => [w + i, y + j]); for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const [m, n] = [q[k], q[(k + 1) % 4]]; face([V(...t(w, y + .025, s * .011)), V(...t(m[0], m[1])), V(...t(n[0], n[1]))], CHROME, V(s, .15, 0)); } }
    } else rod([[top + .012, 1.09, -.108], [top + .012, 1.09, .108]], .008, CHROME, 0, 6);
    hull([[-.885, .985, .05, .06], [-.89, .985, .078, .1], [-.915, .985, .082, .105], [-.924, .985, .06, .07]], 5, 14, hide);
  }
  plate([[-1.0, 0], [-1.0, .1], [-.83, .1], [-.83, 0]].map(([x, y]) => [x + (which === 1 ? -.12 : -.08), y + .36]), -.176, -.182, 0, lit(hue(0xd8d3bf), SKYLIT));   // the plate, on the left
  rod([[rx, ry, -.165], [(which === 1 ? -1.0 : -.96), .41, -.171]], .007, CHROME, 0, 5);
}

const lean = (g, z = 0) => { g.rotateX(-LEAN); g.computeBoundingSphere(); return g; };
// The chopper's three parts: 'body', 'front' and 'rear' wheels. parked: leaning on its stand; otherwise upright, the wheels
// each about their own axle (at the origin) to be turned.
export function chopperGeometry(i, part, parked = true) {
  const b = new Builder(), look = LOOKS[i];
  let stand;
  if (part === 'body') {
    body(b, look); stand = b.pos.length / 3;
    if (parked) { const { rod } = make(b), foot = V(-.02, .012, -.33).applyAxisAngle(V(1, 0, 0), LEAN); rod([[.06, .235, -.115], foot.toArray()], .0105, CHROME, 0, 8); rod([foot.toArray(), [foot.x - .07, foot.y + .003, foot.z - .012]], .012, CHROME, 0, 8); }
  } else wheel(b, look, part === 'front');
  const g = b.geometry(); g.userData.stand = stand; if (!parked) return g;   // (stand: where its stand's corners begin)
  if (part !== 'body') g.translate(...(part === 'front' ? look.axle : REAR));
  return lean(g);
}
// The same three parts ready to ride, out of the parked shapes: stood up straight, the stand folded away, each wheel about its own axle.
export function readyToRide(i, { body, front, rear }) {
  const up = (g, at, end) => {
    const o = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color']) o.setAttribute(n, new THREE.BufferAttribute(g.attributes[n].array.slice(0, end ? end * 3 : undefined), 3));
    o.rotateX(LEAN); o.translate(-at[0], -at[1], -at[2]); o.computeBoundingSphere(); return o;
  };
  return { body: up(body, [0, 0, 0], body.userData.stand), front: up(front, LOOKS[i].axle), rear: up(rear, REAR) };
}
export { LEAN };
