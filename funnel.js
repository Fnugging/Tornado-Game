// The tornado you see: a twisting funnel of air and dust, drawn with shaders. It only draws. Where the storm is, how wide and tall it is,
// how it leans and wobbles all come from main.js (funnelR and axisAt there; the same sums are repeated in AIR below, so keep the two in step).
// From the inside out: a dense core wound with ropes of dust, two torn veils spinning round it at their own speeds, long wisps trailing round
// and up it, dust and grit whipping round its foot, and, from EF1, the storm cloud turning over its top.
import * as THREE from 'three';

// ---- what to change ----
export const SWIRL = {
  spin: 1,          // how fast it all turns
  pitch: .42,       // how steeply the ropes climb (rise over run)
  ropes: .13,       // how far the ropes stand out from the core, against its radius
  wisps: 190, more: 260, skirt: 170, grit: 130, puffs: 90, cloud: 340,   // how many of each (more: extra wisps that fill in a storm from EF1 up)
  reach: 2.25,      // how far out the dust round the foot goes, in funnel widths
  foot: [1, 1, .5, .45, .41, .38, .35, .33],   // and how much of that dust there is at each level (dust devil, EF0 ... EF5): how far out it goes, how big its puffs are and how thick it looks. Small on a big storm, so what's happening round its foot can be seen
  top: .9,          // how far out the cloud at its top goes, against the funnel's own rim
  match: .8,        // how much of the funnel's own colour that cloud takes (0 to 1)
};
// layers: radius against the funnel's, strands wound round it, turning speed, how solid (small storm, big storm), how torn (small, big)
const LAYERS = [
  { rad: .78, strands: 3, speed: 1, solid: [.88, 1], torn: [.26, -.25], amp: 1, core: true },
  { rad: .88, strands: 7, speed: 1.12, solid: [0, .9], torn: [.55, .34], amp: 1, big: true },   // (these two only fill in a storm from EF1 up)
  { rad: 1.0, strands: 4, speed: 1.3, solid: [.72, .8], torn: [.42, .42], amp: 1.3 },
  { rad: 1.09, strands: 6, speed: .95, solid: [0, .7], torn: [.6, .44], amp: 1.5, big: true },
  { rad: 1.2, strands: 5, speed: .85, solid: [.5, .5], torn: [.54, .57], amp: 1.8 },
];

// a tile of soft noise that repeats both ways (r: broad, g: fine)
function noiseTile(n = 128) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, data = new Uint8Array(n * n * 4);
  const octave = (cx, cy) => {
    const g = Array.from({ length: cx * cy }, rnd), e = (t) => t * t * (3 - 2 * t);
    return (x, y) => { const X = x * cx, Y = y * cy, i = Math.floor(X), j = Math.floor(Y), u = e(X - i), v = e(Y - j), at = (a, b) => g[(b % cy) * cx + (a % cx)]; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  };
  const mix = (list) => { const f = list.map(([x, y, w]) => [octave(x, y), w]); return (x, y) => f.reduce((a, [o, w]) => a + o(x, y) * w, 0); };
  const stretch = (f) => { const v = []; let lo = 9, hi = -9; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = f(x / n, y / n); v.push(k); lo = Math.min(lo, k); hi = Math.max(hi, k); } return v.map((k) => (k - lo) / (hi - lo)); };
  const A = stretch(mix([[4, 4, .5], [8, 8, .3], [16, 16, .2]])), B = stretch(mix([[8, 16, .5], [16, 32, .3], [32, 64, .2]]));
  for (let i = 0; i < n * n; i++) { data[i * 4] = A[i] * 255; data[i * 4 + 1] = B[i] * 255; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const AIR = `
  uniform float uT, uW, uH, uK, uWob, uSpin, uRise, uPitch, uFoot;
  uniform vec3 uP; uniform vec2 uLean, uSlope;
  uniform sampler2D uTex;
  const float TAU = 6.2831853;
  float R(float h) { return uW * (.55 + .9 * h + uK * 4. * h * h * h); }
  vec3 axis(float h) { float k = h * h; return uP + vec3(uLean.x * k + sin(uT * 1.3 + h * 4.) * uWob * uH * h, h * uH, uLean.y * k + cos(uT * 1.1 + h * 3.) * uWob * uH * h); }
  // how far up the funnel in its own widths, so a rope climbs at one steepness however the funnel flares
  float coil(float h) { float s = 0.; for (int i = 0; i < 8; i++) s += 1. / R(h * (float(i) + .5) / 8.); return s * h * uH / 8.; }
  float ground(vec2 off, float y) { return dot(off, uSlope) * (1. - smoothstep(0., uH * .25, y)); }   // its foot lies along a hillside
`;
const LIGHT = `
  uniform vec3 uSun, uSunCol, uSky, uEarth, fogColor; uniform float fogNear, fogFar;
  vec3 lit(vec3 c, vec3 n, float wrap) { float d = max(0., (dot(n, uSun) + wrap) / (1. + wrap)); vec3 all = mix(uEarth, uSky, n.y * .5 + .5); all = mix(vec3(dot(all, vec3(.3, .5, .2))), all, .35); return c * (uSunCol * d + all * 1.3) / 2.6; }   // (dust scatters light: brighter in the shade and less blue than a wall would be)
  vec3 fogged(vec3 c, float z) { return mix(c, fogColor, smoothstep(fogNear, fogFar, z)); }
`;

const SHELL_V = AIR + `
  uniform float uRad, uStrands, uSpeed, uAmp, uSeed;
  varying float vA, vC, vH, vZ; varying vec3 vN, vX, vUp;
  void main() {
    float a = position.x * TAU, h = position.y;
    vA = position.x - uSpin * uSpeed / TAU; vC = coil(h) * uStrands / (TAU * uPitch) - uRise * .35 + uSeed; vH = h;
    float n = textureLod(uTex, vec2(vA, vA * uStrands + vC), 1.).r;
    float r = R(h) * uRad * (1. + uAmp * (n - .5) * 2.);
    vec3 d = vec3(cos(a), 0., sin(a)), c = axis(h);
    vX = c + d * r; vX.y += ground(d.xz * r, h * uH) - (h < .001 ? uW * .3 : 0.);
    vUp = normalize(axis(h + .02) - c);
    float flare = (R(h + .02) - R(h)) / (uH * .02);
    vN = normalize(d - vUp * flare);
    vec4 m = viewMatrix * vec4(vX, 1.); vZ = -m.z;
    gl_Position = projectionMatrix * m;
  }`;
const SHELL_F = `
  uniform sampler2D uTex; uniform float uStrands, uSolid, uTorn, uK, uCore, uWet; uniform vec3 uTint, uDust, uCloud;
  varying float vA, vC, vH, vZ; varying vec3 vN, vX, vUp;
  ${LIGHT}
  void main() {
    vec2 q = vec2(vA, vA * uStrands + vC);
    float fill = smoothstep(.25, .8, uK);
    float e = .035, broad = texture2D(uTex, q).r, fine = texture2D(uTex, vec2(q.x * 2., q.y * 2.) + .37).g;
    float slope = texture2D(uTex, q + vec2(0., e)).r - texture2D(uTex, q - vec2(0., e)).r;   // which way the rope's side faces
    float rope = broad * .68 + fine * .32;
    rope = mix(rope, rope * .72 + texture2D(uTex, vec2(q.x * 5., q.y * 4.) + .61).g * .28, fill);   // finer threads between the ropes of a big storm
    vec3 V = normalize(cameraPosition - vX), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
    float face = dot(N, V);
    N = normalize(N - vUp * slope * 3.2);
    // small storms fray away towards the top; big ones run up into the cloud
    float top = mix(1. - smoothstep(.6, 1., vH + (.5 - rope) * .5), 1. - smoothstep(.97, 1., vH), uK);
    float a = uSolid * smoothstep(uTorn, uTorn + mix(.26, .1, uCore * uK), rope + .001) * top;
    a *= mix(smoothstep(0., .5, face), 1., uCore * uK);
    if (uCore > .5 && uK > .6) { if (a < .4) discard; a = 1.; }
    float into = smoothstep(.25, .45, uK) * smoothstep(.72, .96, vH + (rope - .5) * .22);   // how far it has melted into the cloud: no hard rim up there
    if (into > .96) discard;
    a *= mix(1. - into, 1., uCore * step(.6, uK));
    if (a < .02) discard;
    vec3 c = mix(uTint, uDust, (1. - smoothstep(0., .22, vH)) * .55);   // dust drawn in at the foot
    c = lit(c, N, .35) * mix(mix(.5, .58, fill), mix(1.3, 1.34, fill), smoothstep(.25, .75, rope));
    c = mix(c, lit(uCloud, vec3(0., 1., 0.), .5) * .85, into);
    gl_FragColor = vec4(fogged(c, vZ), a);
  }`;
// the same funnel for the sun's shadow
const SHADE_F = `
  #include <packing>
  uniform sampler2D uTex; uniform float uStrands, uTorn; varying float vA, vC, vH;
  void main() { if (texture2D(uTex, vec2(vA, vA * uStrands + vC)).r < uTorn) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }`;

// wisps, skirt and grit: each a thin ribbon bent round the funnel, turned to face the camera. aA: start angle, start height, speed, spread; aB: length, width, tone, kind
const WISP_V = AIR + `
  uniform float uReach, uWet; attribute vec4 aA, aB;
  varying vec2 vQ; varying float vF, vTone, vKind, vZ; varying vec3 vX;
  vec3 at(float a, float h, float kind) {
    if (kind < .5) { float hh = clamp(h, 0., 1.), r = R(hh) * (.95 + .5 * aA.w * aA.w); vec2 d = vec2(cos(a), sin(a)) * r; vec3 c = axis(hh); return c + vec3(d.x, ground(d, hh * uH), d.y); }
    float r = uW * mix(mix(.6, .8, uFoot), uReach * uFoot, aA.w) * (1. + .5 * h * uFoot) * (1. + .4 * uWet), y = max(0., h) * uH * .22 * uFoot + uW * .06; vec2 d = vec2(cos(a), sin(a)) * r;
    return uP + vec3(d.x, y + dot(d, uSlope), d.y);
  }
  void main() {
    float q = position.x, kind = aB.w, low = step(.5, kind);
    float h = fract(aA.y + uRise * aA.z * mix(1., 1.8, low)), slow = mix(1., .55 / (.5 + aA.w), low);
    float a = aA.x + uSpin * aA.z * slow, da = aB.x, dh = da * mix(.05, .03, low);
    vec3 p = at(a - q * da, h - q * dh, kind), p2 = at(a - (q + .04) * da, h - (q + .04) * dh, kind);
    vec3 side = normalize(cross(p2 - p, cameraPosition - p));
    float w = aB.y * uW * mix(1. + 2.2 * h * (.35 + uK), (1. - .4 * h) * mix(.4, 1., uFoot), low);
    vX = p + side * position.y * w;
    vQ = position.xy; vTone = aB.z; vKind = kind;
    float extra = kind > .1 && kind < .4 ? smoothstep(.25, .8, uK) : 1.;
    vF = extra * mix(smoothstep(0., .08, h) * (1. - smoothstep(mix(.45, .8, uK), 1., h)), (1. - h) * smoothstep(0., .06, h) * mix(.55, 1., uFoot), low);
    vec4 m = viewMatrix * vec4(vX, 1.); vZ = -m.z; gl_Position = projectionMatrix * m;
  }`;
const WISP_F = `
  uniform float uK, uOp; uniform vec3 uTint, uDust;
  varying vec2 vQ; varying float vF, vTone, vKind, vZ; varying vec3 vX;
  ${LIGHT}
  void main() {
    float grit = step(1.5, vKind), across = 1. - vQ.y * vQ.y, along = smoothstep(0., .12, vQ.x) * (1. - smoothstep(.35, 1., vQ.x));
    float a = mix(across * along * mix(.5, .62, uK), step(.1, across) * .95, grit) * smoothstep(0., .25, vF);
    if (a < .03) discard;
    vec3 c = (vKind < .5 ? uTint : uDust) * vTone;
    gl_FragColor = vec4(fogged(lit(c, normalize(vec3(0., 1., 0.) + uSun * .4), .4), vZ), a);
  }`;

// soft clouds of dust rolling round the foot
const PUFF_V = AIR + `
  uniform float uReach, uWet; attribute vec4 aA, aB;
  varying vec2 vQ; varying float vF, vTone, vZ, vS;
  void main() {
    float h = fract(aA.y + uRise * aA.z * 1.5), a = aA.x + uSpin * aA.z * .5 / (.6 + aA.w), size = uW * aB.y * (.6 + .9 * h) * uFoot;
    float r = uW * mix(.45, uReach * .8 * uFoot, aA.w) * (1. + .35 * h * uFoot) * (1. + .4 * uWet); vec2 d = vec2(cos(a), sin(a)) * r;
    vec3 c = uP + vec3(d.x, h * uH * .13 * uFoot + size * .5 + dot(d, uSlope), d.y);
    vec4 m = viewMatrix * vec4(c, 1.); m.xy += position.xy * size; vZ = -m.z;
    vQ = position.xy; vTone = aB.z; vS = aB.x; vF = smoothstep(0., .15, h) * (1. - h) * mix(.55, 1., uFoot);
    gl_Position = projectionMatrix * m;
  }`;
const PUFF_F = `
  uniform sampler2D uTex; uniform float uK, uRise; uniform vec3 uDust;
  varying vec2 vQ; varying float vF, vTone, vZ, vS;
  ${LIGHT}
  void main() {
    float n = texture2D(uTex, vQ * .22 + vec2(vS, vS * 1.7 - uRise * .15)).r, d = length(vQ);
    float a = smoothstep(1., .25, d + (.5 - n) * .9) * smoothstep(0., .7, vF) * mix(.6, .72, uK);
    if (a < .03) discard;
    vec3 N = normalize(vec3(vQ.x * .6, .35 + vQ.y * .8 + (n - .5) * 1.4, .3));
    gl_FragColor = vec4(fogged(lit(uDust * vTone * (.55 + .8 * n), N, .4), vZ), a);
  }`;

// the storm cloud: a low, torn crown on the funnel's rim, in streaks drawn out along the way it turns. They swell as the storm grows into it
const CLOUD_V = AIR + `
  uniform float uKc, uTop; attribute vec4 aA, aB; varying vec2 vQ; varying float vTone, vZ, vS, vY, vK; varying vec3 vR, vU, vF;
  void main() {
    float rim = R(1.), k = aA.w, r = rim * uTop * k;
    float a = aA.x + uSpin * .42 / (.6 + 1.2 * k), size = uW * aB.y * (.55 + .45 * uKc) * smoothstep(0., .25, uKc - aB.x * .55);   // (they gather one after another)
    float y = aA.y * (1. - k * k * .75) * 1.1 + .1 * k - .35;   // a little higher in the middle, thin at the rim
    vec3 c = axis(1.) + vec3(cos(a) * r, y * uW * mix(.4, 1., uKc), sin(a) * r);
    vR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vF = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    vec2 way = (viewMatrix * vec4(-sin(a), 0., cos(a), 0.)).xy; float seen = length(way); way = seen > .001 ? way / seen : vec2(1., 0.);   // the way it's going round, as seen from here
    vec2 up = vec2(-way.y, way.x); if (up.y < 0.) { up = -up; }
    vec4 m = viewMatrix * vec4(c, 1.); m.xy += (way * position.x * mix(.7, 1.7, seen) + up * position.y * .6) * size; vZ = -m.z;
    vec3 R0 = vR, U0 = vU; vR = R0 * way.x + U0 * way.y; vU = R0 * up.x + U0 * up.y;
    vQ = position.xy; vTone = aB.z; vS = aB.x; vY = aA.y; vK = k; gl_Position = projectionMatrix * m;
  }`;
const CLOUD_F = `
  uniform sampler2D uTex; uniform float uSpin; uniform vec3 uCloud;
  varying vec2 vQ; varying float vTone, vZ, vS, vY, vK; varying vec3 vR, vU, vF;
  ${LIGHT}
  void main() {
    vec2 q = vQ * vec2(.16, .3) + vec2(vS + uSpin * .004, vS * 2.3);
    float n = texture2D(uTex, q).r, d = length(vQ);
    float wisp = texture2D(uTex, q * 3. + .3).g, a = smoothstep(1., .3, d + (.5 - n) * .7 + (.5 - wisp) * .35) * smoothstep(1., .8, d) * mix(.72, .42, vK * vK);   // soft and torn at the edges, thinner towards the rim
    if (a < .02) discard;
    vec3 N = normalize(vR * vQ.x + vU * (vQ.y + (n - .5) * .9) + vF * sqrt(max(.05, 1. - d * d)));
    gl_FragColor = vec4(fogged(lit(uCloud * vTone, N, .5) * mix(.6, 1.12, clamp(vY * .7 + n * .6, 0., 1.)), vZ), a);
  }`;

export function createFunnel(scene, { sunDir, sun, hemi }) {
  let seed = 11;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();   // its own numbers: the map's stay as they are
  const U = {
    uT: { value: 0 }, uW: { value: 1 }, uH: { value: 1 }, uK: { value: 0 }, uWob: { value: .06 }, uSpin: { value: 0 }, uRise: { value: 0 }, uPitch: { value: SWIRL.pitch },
    uP: { value: new THREE.Vector3() }, uLean: { value: new THREE.Vector2() }, uSlope: { value: new THREE.Vector2() }, uTex: { value: noiseTile() },
    uTint: { value: new THREE.Color() }, uDust: { value: new THREE.Color() }, uCloud: { value: new THREE.Color(0x9a9794) }, uOp: { value: 1 }, uWet: { value: 0 }, uKc: { value: 0 }, uFoot: { value: 1 }, uTop: { value: SWIRL.top }, uReach: { value: SWIRL.reach },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uEarth: { value: new THREE.Color() },
    fogColor: { value: scene.fog.color }, fogNear: { value: 1 }, fogFar: { value: 2 },
  };
  const material = (vertexShader, fragmentShader, own = {}, opt = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, ...opt });
  const group = new THREE.Group(), put = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {}; group.add(m); return m; };
  const sheet = (nx, ny) => { const g = new THREE.PlaneGeometry(1, 1, nx, ny); g.translate(.5, .5, 0); return g; };

  const wall = sheet(56, 60);
  const shells = LAYERS.map((l, i) => {
    const own = { uRad: { value: l.rad }, uStrands: { value: l.strands }, uSpeed: { value: l.speed }, uAmp: { value: SWIRL.ropes * l.amp }, uSeed: { value: i * .37 }, uSolid: { value: 1 }, uTorn: { value: 0 }, uCore: { value: l.core ? 1 : 0 } };
    const m = put(wall, material(SHELL_V, SHELL_F, own, { forceSinglePass: !!l.core }), -.8 + i * .07);
    if (l.core) m.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: SHELL_V, fragmentShader: SHADE_F, side: THREE.DoubleSide });
    return { l, own, m };
  });
  const many = (base, list, mat, order) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.instanceCount = list.length;
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q.slice(0, 4))), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q.slice(4))), 4));
    return put(g, mat, order);
  };
  const strip = new THREE.PlaneGeometry(1, 2, 10, 2); strip.translate(.5, 0, 0);
  const list = [];
  for (let i = 0; i < SWIRL.wisps; i++) list.push([rnd() * 6.283, rnd(), rr(.8, 1.3), rnd(), rr(.7, 2.1), rr(.035, .1), rr(.6, 1.25), 0]);
  for (let i = 0; i < SWIRL.more; i++) list.push([rnd() * 6.283, rnd(), rr(.75, 1.25), rnd() * .75, rr(.9, 2.3), rr(.045, .12), rr(.6, 1.35), .25]);
  for (let i = 0; i < SWIRL.skirt; i++) list.push([rnd() * 6.283, rnd(), rr(.6, 1.4), rnd(), rr(.5, 1.5), rr(.05, .14), rr(.7, 1.15), 1]);
  for (let i = 0; i < SWIRL.grit; i++) list.push([rnd() * 6.283, rnd(), rr(.7, 1.4), rnd(), rr(.05, .13), rr(.025, .055), rr(.3, .6), 2]);
  const quad = new THREE.PlaneGeometry(2, 2);
  many(quad, Array.from({ length: SWIRL.puffs }, () => [rnd() * 6.283, rnd(), rr(.6, 1.3), rnd(), rnd(), rr(.6, 1.2), rr(.85, 1.15), 0]), material(PUFF_V, PUFF_F), -.4);
  many(strip, list, material(WISP_V, WISP_F), -.3);
  const cloud = many(quad, Array.from({ length: SWIRL.cloud }, () => [rnd() * 6.283, rnd() ** 1.4, 1, Math.sqrt(rnd()), rnd(), rr(.7, 1.5), rr(.85, 1.15), 0]).sort((a, b) => a[1] - b[1]), material(CLOUD_V, CLOUD_F), -.2);   // (lowest first: it's nearly always seen from above)
  scene.add(group);

  // s: { t, x, z, base, H, W, kT, kc, foot, lean, wob, wet, op, tint, dust, cloud, slope: [rise per metre along x, along z] }
  function update(dt, s) {
    const r = s.W * (.55 + .3 + s.kT * .15);
    U.uSpin.value += dt * SWIRL.spin * Math.min(12, 9 / (.4 + r * .25));   // (a big storm turns more slowly, as before; any faster than 12 and the ropes would seem to turn backwards at a low frame rate)
    U.uRise.value += dt * .25;
    U.uT.value = s.t; U.uP.value.set(s.x, s.base, s.z); U.uH.value = s.H; U.uW.value = s.W; U.uK.value = s.kT; U.uLean.value.set(s.lean.x, s.lean.z); U.uWob.value = s.wob; U.uWet.value = s.wet; U.uKc.value = s.kc; U.uFoot.value = s.foot; U.uOp.value = s.op;
    U.uSlope.value.set(s.slope[0], s.slope[1]); U.uTint.value.copy(s.tint); U.uDust.value.copy(s.dust); U.uCloud.value.copy(s.cloud).lerp(s.tint, SWIRL.match);
    for (const { l, own, m } of shells) {
      const k = l.big ? Math.min(1, Math.max(0, (s.kT - .25) / .5)) : s.kT;
      own.uSolid.value = l.solid[0] + (l.solid[1] - l.solid[0]) * k; own.uTorn.value = l.torn[0] + (l.torn[1] - l.torn[0]) * k;
      if (l.big) m.visible = s.kT > .27;
      if (l.core) { m.material.depthWrite = s.kT > .6; m.castShadow = s.op > .6; }
    }
    cloud.visible = s.kc > .01; 
  }
  // the light and the haze are set after the storm has moved, so they're read as each frame is drawn
  group.children[0].onBeforeRender = () => {
    U.uSun.value.copy(sunDir()).normalize(); U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
    U.uSky.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.uEarth.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
    U.fogNear.value = scene.fog.near; U.fogFar.value = scene.fog.far;
  };
  return { group, update, uniforms: U };
}
