// The Raging Roughneck: an oil-field hand who guards a derrick and throws pipe wrenches at the storm.
// This file has his shape and his animations (the skeleton is in people.js); what he does (pacing, spotting the storm, throwing) is
// moveGuard() in main.js, with its numbers in ROUGHNECK (config.js).
// He is one mesh, 6 feet tall without the hat, facing +X, right hand on +Z. Every corner follows one or two
// bones, so knees and elbows bend without gaps and he still costs a single draw call.
import { V, TAU, clamp, ease, hue, lerp3, near, front, fleck, patch, GRIP, Skinned, one, mix, sculptor, blendVal, keyed, bend, toolMatrix, trousers, legFrom, seatShare } from './people.js';

const COVER = [0x82868a, 0x777b7f, 0x6d7175, 0x606468].map(hue);
const THREAD = hue(0xa9adb0);
const [SEAM, OIL, GRIME, BELT, ZIP, ZIP2, FLAP] = [0x505458, 0x1f2022, 0x494c4f, 0x2a2828, 0xa4a9ad, 0xd3d7d9, 0x8b9094].map(hue);
const [TEE, TEE2, CREW] = [0xc9c9c6, 0xaeb0b0, 0xb9baba].map(hue);
const [SKIN, RUDDY, TAN, SOOT] = [0xc98f6a, 0xb8764f, 0xa9704e, 0x5e4536].map(hue);
const [HAIR, HAIR2, EYE, INK, TEETH] = [0x35241a, 0x4a3324, 0xf2e9d6, 0x17120f, 0xe6dcc0].map(hue);
const [HAT, HAT2, HATDIRT, HATOIL] = [0xe9e4d4, 0xd6cfbb, 0xa99b80, 0x6b5f50].map(hue);
const [BOOT, BOOT2, WELT, SOLE, LACE, STEEL, STEEL2] = [0x2f2f32, 0x222225, 0x55514a, 0x141313, 0xb4afa2, 0xa3a7a8, 0x7d8182].map(hue);
const WORN = hue(0x46464a);
const [RED, RED2, REDDARK, JAW, NUT] = [0xd2261c, 0xb51d16, 0x8a1812, 0xb4b7b6, 0x6f6a63].map(hue);

// grey cloth, its tone shifting a little from face to face, with oil and grime soaked into it: worst down the
// thighs, on the knees and hems, over the belly and where he wipes his hands
const clothAt = (tone, dark = 0) => (p) => {
  const d = .42 * patch(p, 1) + .3 * patch(V(p.x * 1.9, p.y * 1.7, p.z * 1.9), 5) + dark
    + .75 * near(p, .1, .53, Math.sign(p.z) * .1, .12) + .5 * near(p, .1, .78, Math.sign(p.z) * .13, .17) + .45 * near(p, .13, 1.17, .06, .17) + .3 * near(p, .15, 1.36, -.12, .1) + .4 * Math.max(0, 1 - p.y / .34);
  return lerp3(lerp3(tone, GRIME, clamp((d - .27) * 2.6, 0, .85)), OIL, clamp((d - .52) * 2.8, 0, .92));
};
const skinAt = (tone) => (p) => {   // soot on the cheekbone, brow, jaw and forearms
  const d = Math.max(1.9 * near(p, .085, 1.695, .055, .055), 1.9 * near(p, .08, 1.655, -.06, .055), 1.6 * near(p, .1, 1.775, -.03, .05), .9 * near(p, .125, 1.69, .01, .025), p.y < 1.2 ? (patch(p, 6) - .45) * 1.3 : 0);
  return lerp3(tone, SOOT, clamp(d, 0, .85));
};
const hatAt = (tone) => (p) => { const q = p.clone().multiplyScalar(1.5), d = .6 * patch(q, 9) + .4 * patch(q, 3); return lerp3(lerp3(tone, HATDIRT, clamp((d - .36) * 2.6, 0, .9)), HATOIL, clamp((d - .64) * 3, 0, .85)); };

// his trunk, seat to neck, squared off across the shoulders: [height, middle, front, back, half width, squareness]
const TRUNK = [
  [.79, .004, .08, .08, .14, .88], [.835, .005, .114, .12, .184, .88], [.89, .004, .124, .14, .195, .86], [.95, .002, .122, .144, .19, .84], [1.01, 0, .118, .132, .178, .82], [1.07, 0, .114, .12, .168, .82],
  [1.14, .003, .118, .12, .17, .82], [1.22, .006, .13, .128, .188, .82], [1.3, .008, .152, .138, .21, .82], [1.37, .008, .162, .146, .224, .82], [1.43, .004, .148, .146, .226, .82],
  [1.485, 0, .118, .132, .214, .84], [1.527, 0, .092, .106, .182, .9], [1.556, .002, .07, .08, .098, 1],
];
const boneAt = (y) => { const k = clamp((y - .97) / .2, 0, 1); return k === 0 ? one('hips') : k === 1 ? one('chest') : mix('hips', 'chest', k); };
// the seat of his coveralls goes with each leg, more so lower down and further out
const seatAt = (y, z, x) => { const k = seatShare(y, z, x); return k > 0 ? mix('hips', z > 0 ? 'thighR' : 'thighL', k) : boneAt(y); };
// a point on the trunk's front (side 1) or back (-1), `off` out from it
let pants = null;   // (his trousers, once made: what lies over them rests on them)
function onTrunk(y, z, side, off) {
  const worn = pants?.on(y, z, side, off); if (worn) return worn;
  let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++;
  const A = TRUNK[i - 1], C = TRUNK[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1), [, cx, f, bk, w, sq] = A.map((v, j) => v + (C[j] - v) * k);
  const si = Math.min(.97, (Math.abs(z) / w) ** (1 / sq)), co = Math.sqrt(1 - si * si) ** sq;
  const v = V(cx + side * (co * (side > 0 ? f : bk) + off), y, z); v.s = seatAt(y, z); return v;
}

export function roughneckGeometry() {
  const b = new Skinned();
  pants = null;
  const { ring, loft, blob, bar, rod } = sculptor(b);
  // a cloth patch laid on the trunk: rows of [height, half width, extra stand-off], its edges turned in
  const panel = (rows, side, off, paint, n = 4, z0 = 0) => {
    const lay = (d) => rows.map(([y, w, o = 0]) => Array.from({ length: n + 1 }, (_, j) => onTrunk(y, z0 + w * (j / n * 2 - 1), side, d + o))), P = lay(off), I = lay(Math.max(.001, off - .014)), R = P.length - 1;
    for (let i = 1; i <= R; i++) for (let j = 1; j <= n; j++) b.quad(P[i - 1][j - 1], P[i - 1][j], P[i][j], P[i][j - 1], paint(P[i][j], i, j), V(side, 0, 0));
    for (let i = 1; i <= R; i++) for (const [j, s] of [[0, -1], [n, 1]]) b.quad(P[i - 1][j], P[i][j], I[i][j], I[i - 1][j], SEAM, V(0, 0, s));
    for (let j = 1; j <= n; j++) for (const [i, s] of [[0, -1], [R, 1]]) b.quad(P[i][j - 1], P[i][j], I[i][j], I[i][j - 1], SEAM, V(0, s, 0));
  };
  // a line of stitching from [y, z] to [y, z]
  const stitch = (pts, side, off, tone = THREAD) => {
    const E = pts.map(([y, z, o = 0], i) => {
      const [y0, z0] = pts[Math.max(0, i - 1)], [y1, z1] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(y1 - y0, z1 - z0) / .0024;
      return [1, -1].map((d) => onTrunk(y - d * (z1 - z0) / l, z + d * (y1 - y0) / l, side, off + o + .003));
    });
    for (let i = 1; i < E.length; i++) b.quad(E[i - 1][0], E[i - 1][1], E[i][1], E[i][0], tone, V(side, 0, 0));
  };
  const patchwork = (tone) => (p) => lerp3(tone, clothAt(tone)(p), .55);   // (pockets and flaps: less grime, so they stand out)
  // cloth: grey, uneven, blackened by oil on the thighs, knees, cuffs and belly
  const cloth = (p, i, k, dark = 0) => clothAt(COVER[clamp((fleck(i, k) < 4 ? 1 : 0) + (dark > .1 ? 1 : 0), 0, 3)], dark * .3);

  // the collar, folded over and lying open, with a V of grubby T-shirt under it
  const collarAndTee = () => {
    const sk = one('chest'), at = (x, y, z) => { const p = V(x, y, z); p.s = sk; return p; };
    // the shirt: a panel a few millimetres off the chest, and its neckband
    const rows = [[1.4, .003, .165, .163], [1.43, .02, .156, .154], [1.47, .042, .134, .129], [1.505, .058, .111, .101], [1.524, .06, .096, .083]];
    for (let i = 1; i < rows.length; i++) for (const s of [1, -1]) {
      const [y0, w0, c0, e0] = rows[i - 1], [y1, w1, c1, e1] = rows[i];
      b.quad(at(c0, y0, 0), at(e0, y0, s * w0), at(e1, y1, s * w1), at(c1, y1, 0), (p) => lerp3(TEE, TEE2, clamp(patch(p, 2) * 1.4 - .3, 0, 1)), V(1, .5, 0));
    }
    {
      // the crew neck: a ribbed band round the base of the neck, dipping in front
      const N = 24, P = Array.from({ length: N }, (_, j) => {
        const a = (j + .5) / N * TAU, f = (1 + Math.cos(a)) / 2, q = (r, y) => at(.004 + Math.cos(a) * r, y, Math.sin(a) * (r - .01 * f));
        return [q(.061, 1.566 - .052 * f), q(.067 + .008 * f, 1.576 - .05 * f), q(.073 + .014 * f, 1.58 - .05 * f), q(.079 + .026 * f, 1.572 - .054 * f), q(.079 + .034 * f, 1.558 - .058 * f)];
      });
      for (let j = 0; j < N; j++) for (let k = 0; k < 4; k++) {
        const A = P[j], C = P[(j + 1) % N], m = A[k].clone().add(C[k + 1]).multiplyScalar(.5), o = V(m.x - .004, 0, m.z).normalize();
        b.quad(A[k], C[k], C[k + 1], A[k + 1], k === 0 ? TEE2 : j % 2 ? TEE : CREW, k === 0 ? o.negate().setY(.6) : k === 1 ? V(0, 1, 0) : o.setY(k === 2 ? 1 : .25));
      }
    }
    // the edges of the opening, from the collar down to the top of the zip
    for (const s of [1, -1]) loft([[.119, 1.492, .056], [.147, 1.445, .034], [.163, 1.4, .006]].map(([x, y, z]) => ({ c: at(x, y, s * z), pts: [at(x + .008, y, s * (z + .002)), at(x + .002, y, s * (z + .018)), at(x - .02, y, s * (z + .02)), at(x - .02, y, s * z)] })), () => COVER[3]);
    // the collar: up from inside, over the fold and down outside, its points spread on the chest
    const N = 17, prof = Array.from({ length: N }, (_, j) => {
      const u = j / (N - 1) * 2 - 1, a = Math.PI + u * 2.55, end = ease((Math.abs(u) - .55) / .45), tip = clamp((Math.abs(u) - .72) / .28, 0, 1), co = Math.cos(a), si = Math.sin(a);
      const q = (rf, rw, y, z = 0) => at((co > 0 ? .004 : -.004) + co * rf, y, si * rw + Math.sign(si) * z);
      return [q(.084, .084, 1.55 - .03 * end), q(.088 + .006 * end, .09, 1.612 - .04 * end), q(.098 + .01 * end, .102, 1.609 - .042 * end), q(.121 + .054 * end, .137 - .012 * end, 1.55 - .05 * end - .05 * tip, .03 * tip), q(.111 + .054 * end, .126 - .012 * end, 1.545 - .05 * end - .046 * tip, .024 * tip)];
    });
    // a row of stitching just in from its edge, so the points read
    const hem = prof.map((A) => [.8, .87].map((v) => { const p = A[2].clone().lerp(A[3], v), o = V(p.x, .03, p.z).normalize().multiplyScalar(.0035); p.add(o); p.s = sk; return p; }));
    for (let j = 1; j < N; j++) b.quad(hem[j - 1][0], hem[j][0], hem[j][1], hem[j - 1][1], THREAD, V(hem[j][0].x, .3, hem[j][0].z));
    for (const [j, i] of [[0, 1], [N - 1, N - 2]]) {
      const A = prof[j], D = prof[i], e = [0, .12].map((v) => [.12, .87].map((h) => { const p = A[2].clone().lerp(A[3], h).lerp(D[2].clone().lerp(D[3], h), .1 + v); p.add(V(.0035, .001, 0)); p.s = sk; return p; }));
      b.quad(e[0][0], e[1][0], e[1][1], e[0][1], THREAD, V(1, .3, 0));
    }
    for (let j = 1; j < N; j++) for (let k = 0; k < 4; k++) {
      const A = prof[j - 1], C = prof[j], mid = A[k].clone().add(C[k + 1]).multiplyScalar(.5), side = V(mid.x, 0, mid.z).normalize();
      b.quad(A[k], C[k], C[k + 1], A[k + 1], k > 2 ? COVER[3] : clothAt(COVER[k === 0 ? 3 : fleck(j, k) < 5 ? 1 : 0]), k === 0 ? side.negate() : k === 1 ? V(0, 1, 0) : k === 2 ? side.setY(.5) : V(0, -1, 0));
    }
    for (const j of [0, N - 1]) {   // the collar's two front edges
      const A = prof[j], out = V(1, 0, j ? 1 : -1); out.z = -Math.sign(A[2].z);
      b.quad(A[0], A[1], A[2], A[3], COVER[2], out); b.tri(A[0], A[3], A[4], COVER[2], out);
    }
  };

  // ---- body: waist, deep chest and sloping shoulders in one skin, from under the belt up ----
  const row = (y) => { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] < y) i++; const A = TRUNK[i - 1], C = TRUNK[i], k = clamp((y - A[0]) / (C[0] - A[0]), 0, 1); return A.map((v, j) => v + (C[j] - v) * k); };
  loft([row(1.02), ...TRUNK.slice(5)].map(([y, cx, f, bk, w, sq], i0) => {
    const i = i0 + 4;
    const R = ring(y, cx, 0, f, bk, w, boneAt(y), 16, sq), low = [.012, .036, .062][i - 11] ?? 0;   // (cut low in front, for the open neck)
    for (const p of R.pts) { p.s = seatAt(y, p.z); p.y -= low * clamp(p.x / .07, 0, 1) * clamp((.078 - Math.abs(p.z)) / .03, 0, 1); }
    R.c.y -= low;
    return R;
  }), (p, i0, k, n) => {
    const i = i0 + 4, m = front(k, n);   // 0 = front, 7 = back
    return cloth(p, i, m * 3 + (k > 7 ? 1 : 0), p.y < 1.25 && p.x > .05 ? .1 : 0);
  }, [false, true]);
  // ---- the seat and legs of his coveralls, in one piece: heavy thigh, bagged knee, calf, and a hem bunched over the boot ----
  pants = trousers(b, { hips: [1.03, 1.005, .98, .955, .93, .9], hip: row, seat: seatAt, under: .065, cap: true, hipPaint: (p) => cloth(p, 1, 1),
    legPaint: (p, i, k, n, s) => i >= 16 ? GRIME : i < 8 ? cloth(p, 1, 1) : cloth(p, i + (s > 0 ? 3 : 8), k, 0),
    leg: (s) => { const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, L = (y, x, f, bk, w, sk, z = .102) => [y, x, f, bk, w, sk, z]; return legFrom([
      L(.81, .004, .122, .136, .104, one(thigh), .107), L(.7, .006, .115, .121, .102, one(thigh), .105),
      L(.6, .007, .108, .108, .098, mix(thigh, shin, .15)), L(.555, .012, .11, .1, .097, mix(thigh, shin, .35)), L(.515, .014, .109, .095, .096, mix(thigh, shin, .55)), L(.465, .007, .102, .101, .095, mix(thigh, shin, .85)),
      L(.38, 0, .098, .11, .096, one(shin), .103), L(.28, 0, .098, .109, .098, one(shin), .107), L(.22, .002, .102, .111, .101, one(shin), .11), L(.19, .002, .109, .116, .107, mix(shin, foot, .12), .112), L(.16, .002, .104, .11, .102, mix(shin, foot, .15), .112), L(.175, .002, .056, .059, .057, mix(shin, foot, .15), .109),
    ], .775, one(thigh)); } });
  // the zip: a raised flap down the front, bright steel teeth, a slider and its pull tab
  for (const [y0, y1, n] of [[.895, 1.006, 4], [1.066, 1.398, 11]]) {
    const ys = Array.from({ length: n + 1 }, (_, i) => y0 + (y1 - y0) * i / n), teeth = n * 5;
    panel(ys.map((y) => [y, .027]), 1, .009, patchwork(COVER[3]), 2);
    for (const s of [1, -1]) stitch(ys.map((y) => [y, s * .0225]), 1, .0095);
    const E = Array.from({ length: teeth + 1 }, (_, i) => { const y = y0 + (y1 - y0) * i / teeth; return [-.011, 0, .011].map((z) => onTrunk(y, z, 1, z ? .0125 : .0165)); });
    for (let i = 1; i <= teeth; i++) for (const j of [0, 1]) b.quad(E[i - 1][j], E[i - 1][j + 1], E[i][j + 1], E[i][j], (i + j) % 2 ? ZIP2 : INK, V(1, 0, j ? .4 : -.4));
  }
  {
    const q = onTrunk(1.394, 0, 1, .02), t = onTrunk(1.362, 0, 1, .024);
    bar([[-.008, 0, .013, .013], [.002, 0, .013, .013], [.006, 0, .009, .008]], one('chest'), () => ZIP2, [q.x, q.y, 0]);
    bar([[-.0025, 0, .021, .0075], [.0025, 0, .021, .0075]], one('chest'), (p, i, k) => k % 2 ? ZIP : ZIP2, [t.x, t.y, 0]);
  }
  // breast pockets: deep patches under pointed, buttoned flaps
  for (const s of [1, -1]) {
    const z = s * .11, on = (pts) => pts.map(([y, d, o]) => [y, z + d, o]);
    panel([[1.262, .03], [1.276, .046], [1.32, .05], [1.372, .051]], 1, .02, patchwork(COVER[2]), 4, z);
    panel([[1.336, .008], [1.358, .053], [1.4, .055]], 1, .032, patchwork(FLAP), 4, z);
    stitch(on([[1.356, -.045], [1.32, -.0445], [1.281, -.041], [1.27, -.028], [1.27, 0], [1.27, .028], [1.281, .041], [1.32, .0445], [1.356, .045]]), 1, .0205);
    stitch(on([[1.394, -.049], [1.361, -.047], [1.343, 0], [1.361, .047], [1.394, .049]]), 1, .0325);
    stitch(on([[1.394, -.049], [1.394, 0], [1.394, .049]]), 1, .0325);
    const c = onTrunk(1.36, z, 1, .035); blob(c.x, c.y, c.z, .006, .009, .009, c.s, ZIP2, 8, 2);
    // back pockets
    const bz = s * .09, back = (pts) => pts.map(([y, d, o]) => [y, bz + d, o]);
    panel([[.888, .012], [.901, .046], [.918, .049], [.936, .052], [.958, .053], [.978, .053]], -1, .013, patchwork(COVER[3]), 4, bz);
    panel([[.975, .056], [.998, .056]], -1, .018, patchwork(COVER[1]), 4, bz);
    stitch(back([[.973, -.045], [.936, -.044], [.906, -.039], [.896, 0], [.906, .039], [.936, .044], [.973, .045]]), -1, .016);
  }
  stitch(Array.from({ length: 9 }, (_, i) => [1.405, -.17 + i * .0425]), -1, .003);   // the yoke across his back
  for (const s of [1, -1]) stitch([[1.4, s * .13], [1.32, s * .125], [1.2, s * .105], [1.075, s * .09]], -1, .003);
  collarAndTee();
  // tool belt with a steel buckle and a pouch on the left hip, and an oily red rag
  const waist = mix('hips', 'chest', .3);
  loft([ring(1.012, 0, 0, .124, .138, .182, waist, 16, .82), ring(1.016, 0, 0, .13, .145, .189, waist, 16, .82), ring(1.056, 0, 0, .127, .137, .181, waist, 16, .82), ring(1.06, 0, 0, .12, .13, .174, waist, 16, .82)], () => BELT, [false, false]);
  bar([[-.004, 0, .026, .03], [.004, 0, .026, .03], [.007, 0, .021, .025]], waist, (p, i, k) => k % 2 ? ZIP : ZIP2, [.133, 1.036, 0]);
  bar([[.004, 0, .013, .017], [.0105, 0, .013, .017]], waist, () => BELT, [.133, 1.036, 0]);
  bar([[.0075, 0, .003, .021], [.0145, 0, .003, .021]], waist, () => ZIP2, [.133, 1.036, 0]);
  for (const z of [.085, -.085]) for (const side of [1, -1]) { const c = onTrunk(1.036, z, side, .016); bar([[-.006, 0, .029, .009], [.006, 0, .029, .009]], waist, () => COVER[2], [c.x, c.y, c.z]); }   // belt loops
  bar([[-.05, 0, .045, .02], [-.04, 0, .062, .03], [.05, 0, .062, .03], [.06, 0, .045, .02]], one('hips'), (p) => p.y > .985 ? BELT : SEAM, [.01, .965, -.212]);
  panel([[.872, .012], [.887, .034], [.906, .039], [.928, .043], [.949, .04], [.966, .036], [1.006, .03]], -1, .027, (p, i, j) => i === 1 ? OIL : (i + j) % 3 ? RED2 : REDDARK, 4, .085);   // the rag, hanging out of his back pocket

  for (const s of [1, -1]) {
    const S = s > 0 ? 'R' : 'L', thigh = 'thigh' + S, shin = 'shin' + S, foot = 'foot' + S, arm = 'arm' + S, fore = 'fore' + S, hand = 'hand' + S;
    // ---- steel-toe boot: black leather, a seam round the capped toe, a welted sole and laces up the instep ----
    const fz = s * .108, fs = one(foot), hide = (p, i, k) => fleck(i, k) < 4 ? BOOT2 : BOOT;
    loft([ring(.2, 0, fz, .054, .058, .053, mix(shin, foot, .3), 12), ring(.13, .002, fz, .06, .062, .054, mix(shin, foot, .75), 12), ring(.085, .008, fz, .075, .07, .055, fs, 12), ring(.034, .006, fz, .09, .078, .056, fs, 12)], hide, [false, false]);
    bar([[.03, .079, .049, .046], [.08, .073, .043, .051], [.13, .066, .038, .056], [.175, .061, .034, .056], [.208, .054, .026, .047], [.226, .047, .014, .029]], fs, (p, i, k) => i > 3 && fleck(i, k) < 5 ? WORN : hide(p, i, k), [0, 0, fz]);
    bar([[.166, .062, .0375, .0585], [.172, .062, .0375, .0585]], fs, () => WELT, [0, 0, fz]);
    bar([[-.077, .031, .0045, .037], [-.064, .031, .0045, .0545], [.03, .031, .0045, .0565], [.08, .031, .0045, .0565], [.13, .031, .0045, .059], [.177, .031, .0045, .059], [.21, .031, .0045, .05], [.2295, .031, .0045, .032]], fs, () => WELT, [0, 0, fz]);
    bar([[-.075, .013, .013, .035], [-.062, .013, .013, .0525], [.03, .013, .013, .0545], [.08, .013, .013, .0545], [.13, .013, .013, .057], [.176, .013, .013, .057], [.208, .013, .013, .048], [.227, .015, .011, .03]], fs, () => SOLE, [0, 0, fz]);
    const top = (x) => x < .13 ? .116 - (x - .08) * .24 : .104 - (x - .13) * .2, tie = (pts, r = .0032) => rod(pts.map(([x, h, z]) => [x, top(x) + h, fz + z]), r, fs, () => LACE, 3);
    for (let j = 0; j < 3; j++) for (const d of [1, -1]) tie([[.16 - j * .019, .001, -d * .023], [.1505 - j * .019, d > 0 ? .0035 : .008, 0], [.141 - j * .019, .001, d * .023]]);
    for (const d of [1, -1]) { tie([[.102, .006, 0], [.11, .014, d * .02], [.098, .01, d * .034], [.093, .007, d * .018], [.102, .006, 0]]); tie([[.102, .006, 0], [.116, .008, d * .012], [.128, .004, d * .031]], .0026); }
    blob(.102, top(.102) + .008, fz, .006, .005, .006, fs, LACE, 6, 2);

    // ---- arm: a round shoulder, filled-out sleeve rolled below the elbow, thick bare forearm ----
    const A = (y, x, f, bk, z, w, sk) => ring(y, x, s * z, f, bk, w, sk, 10, .95);
    loft([
      A(1.532, 0, .034, .036, .19, .042, one(arm)), A(1.52, 0, .054, .056, .202, .057, one(arm)), A(1.485, 0, .068, .07, .214, .063, one(arm)), A(1.44, 0, .072, .073, .223, .064, one(arm)), A(1.38, .003, .072, .07, .232, .062, one(arm)),
      A(1.315, .006, .072, .067, .242, .061, one(arm)), A(1.255, .003, .065, .064, .252, .058, mix(arm, fore, .15)),
 A(1.2, 0, .06, .062, .261, .056, mix(arm, fore, .5)), A(1.165, .003, .063, .062, .265, .058, mix(arm, fore, .85)),
    ], (p, i, k) => cloth(p, i + (s > 0 ? 5 : 2), k, p.y < 1.25 ? .12 : 0), [true, false]);
    loft([A(1.178, .003, .064, .063, .264, .059, one(fore)), A(1.172, .003, .072, .071, .264, .067, one(fore)), A(1.138, .005, .071, .068, .267, .065, one(fore)), A(1.133, .005, .056, .053, .267, .051, one(fore))], (p, i, k) => fleck(i, k) < 4 ? COVER[1] : COVER[0], [false, true]);   // the rolled cuff
    loft([
      A(1.15, .004, .053, .05, .266, .048, one(fore)), A(1.1, .007, .057, .053, .27, .05, one(fore)), A(1.045, .011, .05, .046, .275, .044, one(fore)), A(.99, .015, .038, .036, .28, .034, one(fore)), A(.955, .018, .034, .032, .283, .029, mix(fore, hand, .5)),
      A(.925, .026, .042, .038, .293, .026, one(hand)), A(.89, .036, .05, .044, .305, .022, one(hand)), A(.866, .038, .044, .04, .306, .018, one(hand)),
    ], (p, i, k) => skinAt(p.y < .96 ? TAN : fleck(i, k) < 4 ? RUDDY : SKIN), [false, false]);
    // a closed fist round the wrench: four fingers curling under and back up, the thumb across them
    const finger = (pts, r) => {
      const rings = pts.map(([x, y, z], i) => {
        const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dir = V(c[0] - a[0], c[1] - a[1], s * (c[2] - a[2])).normalize();
        const u = V(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), w = dir.clone().cross(u), o = V(x, y, s * z); o.s = one(hand);
        return { c: o, pts: Array.from({ length: 5 }, (_, k) => { const t = k / 5 * TAU, v = o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); v.s = o.s; return v; }) };
      });
      loft(rings, (p, i, k) => i === 1 ? RUDDY : fleck(i, k) < 3 ? SOOT : TAN);
    };
    for (let j = 0; j < 4; j++) { const x = GRIP[0] + (1.5 - j) * .0215; finger([[x, .872, .31], [x, .852, .295], [x, .855, .268], [x, .886, .257]], .0105 - (j === 3 ? .0015 : 0)); }
    finger([[.05, .925, .286], [.078, .912, .272], [.08, .897, .26], [.066, .886, .253]], .0115);
  }

  // ---- neck and head ----
  loft([ring(1.5, 0, 0, .06, .062, .064, one('chest'), 12), ring(1.57, .004, 0, .062, .064, .064, mix('chest', 'head', .4), 12), ring(1.63, .012, 0, .06, .064, .062, one('head'), 12), ring(1.68, .014, 0, .05, .06, .056, one('head'), 12)],
    (p, i, k) => fleck(i, k) < 5 ? RUDDY : SKIN, [false, false]);
  const H = (y, cx, f, bk, w) => ring(y, cx, 0, f, bk, w, one('head'), 14, .92);
  loft([
    H(1.598, .05, .03, .034, .03), H(1.608, .042, .058, .056, .05), H(1.632, .03, .075, .078, .064), H(1.66, .024, .081, .092, .071), H(1.69, .02, .083, .104, .075),
    H(1.718, .018, .084, .11, .078), H(1.744, .018, .08, .112, .078), H(1.762, .018, .088, .112, .078), H(1.79, .014, .088, .108, .076), H(1.815, .008, .07, .09, .064),
  ], (p, i, k, n) => {
    const m = front(k, n);
    if (m >= 5 && p.y > 1.66 || m === 4 && p.y > 1.71) return fleck(i, k) < 5 ? HAIR2 : HAIR;   // cropped hair under the hat, and sideburns
    if (p.y < 1.665 && m < 5) return skinAt(fleck(i, k) < 6 ? TAN : RUDDY);   // stubble
    return skinAt(m === 2 && p.y < 1.72 ? RUDDY : SKIN);   // smudged across one cheekbone, the brow and the other side of the jaw
  });
  const hd = one('head');
  // broken nose
  bar([[-.004, .034, .012, .009], [.012, .012, .03, .012], [.026, -.002, .021, .017], [.034, -.006, .01, .01]], hd, (p, i, k) => i === 3 ? RUDDY : p.z > .004 ? SOOT : SKIN, [.095, 1.712, 0]);
  for (const s of [1, -1]) {
    blob(-.002, 1.712, s * .083, .02, .031, .011, hd, (p) => p.x > 0 ? RUDDY : SKIN, 7, 3);   // ears
    // eyes set under a scowl: heavy brows dropping hard toward the nose
    blob(.092, 1.738, s * .034, .012, .0095, .0165, hd, EYE, 6, 3);
    blob(.1025, 1.7375, s * .031, .0045, .007, .0065, hd, INK, 5, 2);
    const brow = [[.012, 1.746], [.034, 1.757], [.058, 1.764]].map(([z, y], i) => {
      const x = [.112, .107, .09][i], h = [.0085, .009, .005][i], c = V(x, y, s * z); c.s = hd;
      return { c, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => { const p = V(x + u * .008, y + v * h, s * z); p.s = hd; return p; }) };
    });
    loft(brow, () => HAIR);
    blob(.094, 1.641, s * .03, .011, .026, .0095, hd, HAIR, 6, 4);   // the goatee's sides
  }
  // goatee: moustache and a full chin tuft round bared teeth
  blob(.103, 1.669, 0, .012, .0105, .036, hd, (p, i, k) => fleck(i, k) < 4 ? HAIR2 : HAIR, 8, 3);
  blob(.1, 1.648, 0, .0085, .009, .023, hd, TEETH, 6, 2);
  blob(.083, 1.608, 0, .031, .032, .035, hd, (p, i, k) => fleck(i, k) < 4 ? HAIR2 : HAIR, 9, 4);

  // ---- hard hat: ribbed shell, a brim longer in front, knocked about and grimy ----
  const SHELL = [[1.757, 1], [1.785, 1], [1.813, .965], [1.841, .87], [1.864, .7], [1.879, .44], [1.886, .08]], HF = .121, HB = .118, HW = .095, tilt = (x) => x * .07;   // (snug, worn a touch back)
  const scuff = (p, i, k) => hatAt(fleck(i, k) < 4 ? HAT2 : HAT), level = (y, x0, f, bk, w) => { const R = ring(y, x0, 0, f, bk, w, hd, 20); for (const p of R.pts) p.y += tilt(p.x); return R; };
  loft(SHELL.map(([y, r]) => level(y, .006, HF * r, HB * r, HW * r)), scuff, [false, true]);
  loft([level(1.759, .006, HF - .004, HB - .004, HW - .004), level(1.7515, .012, .162, .128, .113), level(1.756, .012, .1645, .1305, .1155), level(1.763, .012, .161, .127, .112), level(1.769, .006, HF - .001, HB - .001, HW - .001)], (p, i, k) => i === 1 ? HATDIRT : i === 2 ? hatAt(HAT2)(p) : scuff(p, i, k + 3), [false, false]);
  // three ribs pressed over the crown, and a slot over each ear
  const crownY = (x, z) => { const r = Math.min(1, Math.hypot((x - .006) / (x > .006 ? HF : HB), z / HW)); let i = SHELL.length - 1; while (i > 1 && SHELL[i][1] < r) i--; const [y1, r1] = SHELL[i], [y0, r0] = SHELL[Math.min(SHELL.length - 1, i + 1)]; return y1 + (y0 - y1) * (r1 === r0 ? 0 : clamp((r1 - r) / (r1 - r0), 0, 1)) + tilt(x); };
  for (const [z, reach, h] of [[0, .9, .0055], [.034, .76, .004], [-.034, .76, .004]]) loft(Array.from({ length: 9 }, (_, i) => {
    const u = (i / 4 - 1) * reach, x = .006 + u * (u > 0 ? HF : HB), y = crownY(x, z), e = i === 0 || i === 8 ? 0 : 1, c = V(x, y, z); c.s = hd;
    return { c, pts: [[-.009, -.006], [-.005, h * e], [.005, h * e], [.009, -.006]].map(([dz, dy]) => { const p = V(x, y + dy, z + dz); p.s = hd; return p; }) };
  }), (p, i, k) => scuff(p, i, k + 5));
  for (const s of [1, -1]) bar([[-.02, 0, .006, .004], [.02, 0, .006, .004]], hd, () => HATOIL, [.006, 1.778, s * .0945]);
  {
    // the harness: a dark strap round the back of his head, with its ratchet
    const N = 10, P = Array.from({ length: N + 1 }, (_, j) => { const a = Math.PI + (j / N * 2 - 1) * 1.75; return [[1.728, .003], [1.754, .003], [1.754, -.004], [1.728, -.004]].map(([y, o]) => { const p = V(.018 + Math.cos(a) * (.115 + o), y + tilt(Math.cos(a) * .1), Math.sin(a) * (.082 + o)); p.s = hd; return p; }); });
    for (let j = 1; j <= N; j++) for (let k = 0; k < 2; k++) { const A = P[j - 1], C = P[j], m = A[0].clone().add(C[0]); b.quad(A[k], C[k], C[k + 1], A[k + 1], BELT, k ? V(0, 1, 0) : V(m.x - .036, 0, m.z)); }
    blob(-.102, 1.734, 0, .007, .013, .016, hd, SEAM, 8, 2);
  }

  wrenchInto(b, one('tool'), GRIP);
  const g = b.geometry();
  g.userData.skin = b.skin;
  return g;
}

// A 34-inch pipe wrench along +X from the hand: I-beam handle, housing, knurled nut, and a hook jaw over the heel jaw.
function wrenchInto(b, s, at) {
  const { bar, blob, rod } = sculptor(b), [ox, oy, oz] = at, P = (x, y, z) => { const p = V(ox + x, oy + y, oz + z); p.s = s; return p; };
  const red = (p, i, k) => fleck(i, k) < 3 ? RED2 : patch(p, 7) > .86 ? REDDARK : RED;
  // handle: a sunken web between two flanges, worn to bare metal at the end, with a hole to hang it by
  bar([[-.14, 0, .012, .0095], [-.132, 0, .0235, .0145], [-.1, 0, .0215, .0135], [-.088, 0, .018, .0085], [0, 0, .015, .0075], [.26, 0, .023, .0095], [.395, 0, .034, .014], [.41, 0, .037, .021]], s, (p, i, k) => i < 3 ? (k % 3 ? STEEL2 : red(p, i, k)) : i < 7 ? (fleck(i, k) < 5 ? REDDARK : RED2) : red(p, i, k), at);
  for (const d of [1, -1]) {
    bar([[-.1, d * .0155, .006, .0125], [-.05, d * .0145, .005, .0125], [0, d * .0145, .005, .0125], [.13, d * .019, .0055, .0135], [.26, d * .0245, .0065, .016], [.41, d * .034, .0075, .0205]], s, red, at);
    blob(ox - .118, oy, oz + d * .0145, .0085, .0085, .0018, s, INK, 8, 2);
    // on the housing: a maker's plate, a pivot pin and a cast rib
    b.quad(P(.462, -.012, d * .0325), P(.53, -.012, d * .0325), P(.53, .012, d * .0325), P(.462, .012, d * .0325), HAT, V(0, 0, d));
    for (const y of [.005, -.004]) b.quad(P(.468, y - .002, d * .0355), P(.524, y - .002, d * .0355), P(.524, y + .002, d * .0355), P(.468, y + .002, d * .0355), REDDARK, V(0, 0, d));
    blob(ox + .548, oy + .03, oz + d * .0285, .009, .009, .006, s, STEEL2, 8, 2);
    blob(ox + .445, oy - .024, oz + d * .026, .007, .007, .006, s, STEEL2, 8, 2);
  }
  bar([[.405, 0, .036, .021], [.44, 0, .046, .025], [.47, 0, .058, .029], [.52, .001, .06, .0295], [.56, .002, .058, .029], [.572, .004, .05, .025]], s, red, at);
  bar([[.569, .012, .056, .023], [.576, .013, .06, .0245], [.596, .014, .06, .0245], [.602, .014, .056, .021]], s, (p, i) => i > 2 ? STEEL2 : JAW, at);          // heel jaw
  bar([[.62, -.077, .0205, .0165], [.66, -.077, .024, .018], [.7, -.07, .031, .02], [.722, -.062, .031, .0195], [.738, -.05, .026, .016]], s, red, at);   // hook jaw's shank
  bar([[.68, -.004, .064, .021], [.69, .003, .072, .0225], [.708, .004, .073, .0235], [.724, 0, .066, .0225], [.738, -.006, .053, .019], [.747, -.012, .036, .013]], s, red, at);   // and its hook
  bar([[.671, .004, .057, .018], [.676, .004, .06, .021], [.683, .004, .06, .021]], s, () => JAW, at);
  // teeth, biting toward each other
  for (const [x, d, y0, w] of [[.601, .009, -.031, .019], [.672, -.009, -.041, .017]]) for (let i = 0; i < 8; i++) {
    const y = y0 + i * .0125, A = [-w, w].map((z) => [P(x, y - .006, z), P(x, y + .006, z), P(x + d, y + .003, z)]);
    b.quad(A[0][0], A[1][0], A[1][2], A[0][2], STEEL2, V(d, -.004, 0)); b.quad(A[0][1], A[1][1], A[1][2], A[0][2], JAW, V(d * .3, .01, 0));
    for (const j of [0, 1]) b.tri(...A[j], STEEL2, V(0, 0, j ? 1 : -1));
  }
  // the shank's screw thread, the knurled nut that rides it, and the two red loops of the housing that hold it
  bar(Array.from({ length: 19 }, (_, i) => [.405 + i * .012, -.077, i % 2 ? .0195 : .0155, i % 2 ? .0155 : .0125]), s, (p, i) => i % 2 ? STEEL2 : NUT, at);
  const nut = (pts, r) => rod(pts.map((x) => [ox + x, oy - .077, oz]), r, s, (p, i, k) => (i + k) % 2 ? NUT : STEEL, 16);
  nut([.472, .477, .487, .497, .507, .517, .522], [.026, .0315, .0315, .0315, .0315, .0315, .026]);
  for (const x of [.449, .53]) bar([[x, -.077, .033, .0265], [x + .003, -.077, .036, .0295], [x + .013, -.077, .036, .0295], [x + .016, -.077, .033, .0265]], s, red, at);
}
// the one that flies: the same wrench, turning about its middle
export function wrenchGeometry() {
  const b = new Skinned();
  wrenchInto(b, one('tool'), [-.36, 0, 0]);
  return b.geometry();
}

// ---- animation ----
export const THROW = { time: 1.2, release: .5, reload: .9 };   // seconds: the whole throw, letting go, and the next wrench in hand
export const STRIDE = { walk: 1.28, run: 2.5 };                // metres covered by one full cycle (two steps)

// the throw, as poses at moments in time: arms [out, forward], chest [tip, turn, lean], and so on (radians)
const KEYS = [
  { t: .3, armR: [-.5, 3.0], foreR: 1.55, handR: .15, armL: [.25, 1.45], foreL: .25, chest: [.05, -.6, .16], head: [0, .5, -.05], hipsY: -.3, step: 1 },
  { t: .38, armR: [-.45, 3.1], foreR: 1.7, handR: .2, armL: [.25, 1.55], foreL: .2, chest: [.05, -.66, .2], head: [0, .55, -.08], hipsY: -.3, step: 1 },
  { t: .5, armR: [-.25, 2.15], foreR: .3, handR: -.1, armL: [.35, .5], foreL: .9, chest: [0, .3, -.22], head: [0, -.2, .1], hipsY: .15, step: 1 },
  { t: .64, armR: [.12, .75], foreR: .25, handR: -.2, armL: [.4, -.35], foreL: 1.0, chest: [0, .6, -.42], head: [0, -.4, .3], hipsY: .25, step: 1 },
  { t: .88, armR: [-.35, -.75], foreR: 1.0, handR: 0, armL: [.2, .25], foreL: .6, chest: [0, -.1, -.08], head: [0, .1, .02], hipsY: 0, step: .7 },
  { t: 1.2, armR: [-.12, .2], foreR: .75, handR: 0, armL: [.12, .2], foreL: .6, chest: [0, 0, -.04], head: [0, 0, 0], hipsY: 0, step: 0 },
];
const throwPose = (t) => keyed(KEYS, t);

// Pose him: m his mesh, u.ph strides walked; how: { t clock, moving 0..1, run 0..1, throwing seconds or -1, alert 0..1 }.
// u.armed false hides the one in his hand. Idle breathes, shifts his weight, looks about and slaps the wrench in his palm.
export function poseRoughneck(m, u, how) {
  const { t, moving, run, throwing = -1, alert = 0 } = how, cycle = ((u.ph % 1) + 1) % 1, c = Math.cos(TAU * cycle);
  const still = 1 - moving, w = moving * (1 - run), r = moving * run;
  const breath = Math.sin(t * (1.9 + alert * 2.2)), sway = Math.sin(t * .7), look = Math.sin(t * .43) * Math.sin(t * .29 + 1);
  const slap = Math.max(0, Math.sin(t * 3.1)) ** 3 * (.5 + .5 * Math.sin(t * .55)) * (1 - alert);
  const pose = {
    armR: [-.1 - .03 * sway * still, w * (-.24 * c + .04) + r * (-.75 * c - .1) + still * (.2 + .06 * breath * .5)],
    foreR: w * .28 + r * (1.35 - .25 * c) + still * (.95 - .3 * slap + .15 * alert),
    handR: -.12 * still, armL: [.1, w * (.4 * c + .02) + r * (.85 * c - .1) + still * (.32 + .02 * breath)],
    foreL: w * (.25 + .12 * c) + r * (1.45 + .2 * c) + still * (1.0 + .1 * alert),
    chest: [.02 * sway * still, -(w * .1 + r * .24) * c, -.05 * w - .24 * r - still * (.02 + .1 * alert) + .012 * breath],
    head: [0, (w * .08 + r * .2) * c + .55 * look * still * (1 - alert), .03 * w + .17 * r + .07 * alert],
    tool: -.22 * moving * (1 - run),   // the wrench's head hangs a little as he walks
    hipsY: (w * .09 + r * .16) * c, step: .35 * alert * still,
  };
  pose.armL[0] = .1 - still * .42; pose.armR[0] += still * .14;   // idle: both hands brought in front, wrench over the open palm
  if (throwing >= 0) {
    const k = ease(throwing / .22) * (1 - ease((throwing - THROW.time + .22) / .22)), T = throwPose(Math.max(throwing, KEYS[0].t));
    for (const n in T) if (n !== 't') pose[n] = blendVal(pose[n], T[n], k);
  }
  bend(m, u, pose, { cycle, w, r, alert, still, moving, stride: STRIDE });
}
// where the wrench in his hand is, as last posed, in his own space
export const wrenchMatrix = toolMatrix;
