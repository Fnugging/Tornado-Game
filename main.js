import {makeCrossing, signal} from './crossing.js';
import * as THREE from 'three';
import { createDestruction, placeDefs, wedgeGeometry, triGeometry, SHAPES, shapeIndex, TUNE_DEFAULTS as D_TUNE } from './destruct.js';
import * as STRUCT0 from './structures.js';
import * as GAS from './gasstation.js';
import { greaseBucketGeometry } from './gasart.js';
import * as FLAG from './flagpole.js';
import { openLand } from './openland.js';
import { makeTallGrass } from './tallgrass.js';
import * as FENCE from './woodfence.js';
import * as STEEL from './chainfence.js';
import * as MOTEL from './motel.js';
import * as DINER from './diner.js';
import * as LODGE from './lodge.js';
import * as BAR from './bikerbar.js';
const STRUCT = { ...STRUCT0, ...GAS, motel: MOTEL.motel, motelSign: MOTEL.motelSign, diner: DINER.diner, lodge: LODGE.lodge, bikerbar: BAR.bikerBar };   // (the gas station and the motel have files of their own)
import { Builder, tube, tumbleweedGeometry, driftwoodGeometry, lilyPadGeometry, lilyBloomGeometry, reedGeometry, prismGeometry, roundTopGeometry, sectorGeometry, longhornGeometry, deerSkullGeometry, coyoteGeometry, bearGeometry, roadSignGeometry, longhornLegGeometry, latheGeometry, sackGeometry, foothillPine, berryGeometry, foothillRock, mineCut, boulderGeometry, hopperGeometry, tyreGeometry, corrugatedGeometry, branchGeometry, cinderGeometry, cowSkullGeometry, LONGHORN_LIFT, frogGeometry, turtleGeometry, rng as mrng } from './models.js';
import { ROOM_GAIN, PHYS, EDGES, PIECES, HOUSE, ROUGHNECK, HAYSEED, TRAILERTRASH, BUMPKIN, MINER, KNOCKED_OUT, ANGERED, PORTRAIT, HURT_FLASH, DRIFTER, RANGER, SASQUATCH, STORMCHASER, BIKERS, TNT, POND_SPEED, RIG_STRIP } from './config.js';
import { toolMatrix } from './people.js';
import * as roughneck from './roughneck.js';
import * as hayseed from './hayseed.js';
import * as trailertrash from './trailertrash.js';
import * as bumpkin from './bumpkin.js';
import * as miner from './miner.js';
import { tntGeometry, plungerGeometry } from './explosives.js';
import { soggyBootGeometry } from './soggyboot.js';
import * as drifter from './drifter.js';
import * as ranger from './ranger.js';
import * as biker from './biker.js';
import { biker2Geometry } from './biker2.js';
import { biker3Geometry } from './biker3.js';
import { chopperGeometry, readyToRide, LOOKS as CHOPPERS, REAR as CHOPPER_REAR, LEAN as CHOPPER_LEAN } from './choppers.js';
const GANG = { biker: { wide: 0 }, biker2: { wide: .06 }, biker3: { wide: 0 } };   // the biker gang (wide: how far his arms stand off his sides)
import * as sasquatch from './sasquatch.js';
import * as scarecrow from './scarecrow.js';
import * as chase from './stormchaser.js';
import * as BOAT from './boats.js';   // the boats at the big dock
import * as semiTruck from './semi.js';   // the 18-wheeler's shaped parts
import { makeCover } from './cover.js';
import { takePortraits } from './portraits.js';
import { iconMaker, iconBack } from './icons.js';
import { drawRing, stormClip } from './gauge.js';
import { TILE, EAST_EXTRA, CELL, TILES, BOUNDS, EDGE, PLAINS, SHORE_Z, WATER_Y, buildLand, MTN, heightAt, slopeAt, hillDepth, rockAt, isSea, seaDepth, tileCentre, waterClock, railDist, railPath, railAt, RAIL, roadDist, roadNear, ROAD_HALF, ROAD_PTS, ROAD_TUNNEL, mountainDensity, inValley, mountainFog, stoneColour, dugColour, PRAIRIE } from './world.js';
import { buildRailway, mooseTexture, portalGeometry, PORTALS } from './railway.js';
import { furrowGeometry, furrowMat, onStrip } from './furrows.js';
import { buildRoads,roadGeometry,junctions,roadMat,setRoadLots,openLot } from './roads.js';
import { createLook } from './look.js';
import { createTouch } from './touch.js';
import { createFunnel, SWIRL } from './funnel.js';

// ---------- Seeded random ----------
let seed = 20240611;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rand() * (b - a);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = THREE.MathUtils.clamp;
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Progression: mass -> level -> category ----------
// level is continuous: 0 = fresh dust devil, 1 = EF0 begins, 2 = EF1 begins, ... 6 = EF5.
const CATS = [   // color: its name and the growth bar, light yellow to dark red
  { name: 'DUST DEVIL', lo: 25, hi: 64, color: '#ffe27a' },
  { name: 'EF0', lo: 65, hi: 85, color: '#f5c118' },
  { name: 'EF1', lo: 86, hi: 110, color: '#ffa83c' },
  { name: 'EF2', lo: 111, hi: 135, color: '#ff7a14' },
  { name: 'EF3', lo: 136, hi: 165, color: '#ff4a1c' },
  { name: 'EF4', lo: 166, hi: 200, color: '#e0181c' },
  { name: 'EF5', lo: 201, hi: 260, color: '#780409' },
];
const MASS = [0, 140, 540, 720, 1600, 3000, 5200, 8000];   // mass where each category starts (EF0 at 140, EF1 400 after that): every step twice what it first was
const HEIGHT = [2.6, 8, 14, 19, 24, 30, 36, 42];       // funnel height (m) where each level starts, and the end of the last. The camera draws back with it (updateCamera), so a taller storm makes everything else look smaller
// Top speed (m/s) at each level: dust devil, EF0 … EF5. Each is 35% faster than the one before; the dust devil is 8%
// faster than it used to start (10.09), and the whole table is 1.5 times what that gave. Change any number here to tune a level.
const SPEED_BY_LVL = [16.35, 22.08, 29.81, 40.23, 54.32, 73.32, 98.99];
const WIDTH = [0.35, 0.8, 1.3, 1.75, 2.2, 2.75, 3.3, 3.9];   // funnel width factor at each level
const THROW_RANGE = [48, 70, 118, 172, 226, 286, 355, 430];   // how far Fling and Hurl reach (m) at each level
const MAX_LVL = 6.999;
const tbl = (arr, l) => { l = clamp(l, 0, arr.length - 1.0001); const i = Math.floor(l); return arr[i] + (arr[i + 1] - arr[i]) * (l - i); };
const massToLvl = (m) => { for (let i = 0; i < MASS.length - 1; i++) if (m < MASS[i + 1]) return i + (m - MASS[i]) / (MASS[i + 1] - MASS[i]); return MAX_LVL; };
const mph = (l) => { l = Math.min(l, MAX_LVL); const c = CATS[Math.floor(l)]; return c.lo + (c.hi - c.lo) * (l - Math.floor(l)); };

// Tuning knobs the game reads; the dev menu (dev.js) changes them. zoom 0 = automatic.
const TUNE = { growth: 1, lockSize: false, speed: 1, timeScale: 1, paused: false, zoom: 0, freeCam: false, shake: true, pixel: true };   // pixel: the chunky 16-bit look (off = full resolution)
const TUNE_DEFAULTS = { ...TUNE };
const PHYS_DEFAULTS = { impactMult: PHYS.impactMult, liftMult: PHYS.liftMult };   // the two the dev menu changes
// the edges' four dials as one flat set, for the dev menu
const EDGE_TUNE = {
  get slopeWeaken() { return EDGES.slope.weaken; }, set slopeWeaken(v) { EDGES.slope.weaken = v; },
  get slopePush() { return EDGES.slope.push; }, set slopePush(v) { EDGES.slope.push = v; },
  get waterWeaken() { return EDGES.water.weaken; }, set waterWeaken(v) { EDGES.water.weaken = v; },
  get waterPush() { return EDGES.water.push; }, set waterPush(v) { EDGES.water.push = v; },
};
const EDGE_DEFAULTS = { slopeWeaken: EDGES.slope.weaken, slopePush: EDGES.slope.push, waterWeaken: EDGES.water.weaken, waterPush: EDGES.water.push };

// Each zone has its own objects, and they're worth less as the storm outgrows it: in the plains a dust devil and an
// EF0 get an object's full growth, an EF1 half, EF2 and up a quarter (yield: [from level, share], biggest first).
// maxLvl is how big a zone ever lets the storm get.
const ZONE = { name: 'THE GREAT PLAINS', maxLvl: 2, yield: [[3, 0.25], [2, 0.5]] };   // (growth stops the moment the storm becomes EF1; the next zone takes it on from there)
document.getElementById('zonebar').textContent = 'ZONE 1 · ' + ZONE.name.replace(/^THE /, '');   // the bar under the compass
const MASS_CAP = tbl(MASS, ZONE.maxLvl);
// a silo hurled to the ground bursts into this many pieces of scrap metal (at random, both ends included)
const SILO_SCRAP = [3, 8];

// ---------- Renderer: low-res scene + 16-bit dither pass ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
document.body.prepend(renderer.domElement);

const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
// the last steps (16-bit dither pass, occlusion, grade) and the lighting rigs are in look.js; made once the sun is set up
let lookFx = null;

const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 3000);
// The pixel grid: ~250 px on the short side up close. As the camera pulls back for a bigger storm it gets finer
// (less than the zoom, so it stays chunky), or barns and towers far below would be a few pixels across.
const PIX = { base: 250, ref: 40, curve: 0.6, max: 2, step: 25 };
let pixShort = PIX.base;
function pixFor(d) {
  const f = Math.min(PIX.max, Math.max(1, (d / PIX.ref) ** PIX.curve));
  const k = lookFx ? lookFx.pixelScale((f - 1) / (PIX.max - 1)) : 1;   // the new look: bigger pixels close in, finer zoomed out
  return Math.round(PIX.base * f / k / PIX.step) * PIX.step;   // in steps, so the target isn't reallocated every frame
}
function resize() {
  const w = innerWidth, h = innerHeight;
  // the pixel filter off (dev menu): the screen's own resolution (up to 2x on sharp screens), no dither
  const s = TUNE.pixel ? Math.max(1, Math.min(w, h) / pixShort) : 1 / Math.min(2, devicePixelRatio || 1);
  renderer.setSize(Math.round(w / s), Math.round(h / s), false);
  rt.setSize(Math.round(w / s), Math.round(h / s));
  lookFx?.resize(Math.round(w / s), Math.round(h / s));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
function setPixel(on) {
  TUNE.pixel = !!on;
  lookFx?.setDither(on);
  rt.texture.minFilter = rt.texture.magFilter = on ? THREE.NearestFilter : THREE.LinearFilter; rt.texture.needsUpdate = true;
  resize();
}

// Most of the map stands still, so an object's matrix is only worked out again once its place, turn, size or parent has changed (same result,
// several milliseconds a frame less with this many objects).
{
  const P = THREE.Object3D.prototype, plain = P.updateMatrix;
  P.updateMatrix = function () {
    if (this.pivot) return plain.call(this);
    const p = this.position, q = this.quaternion, s = this.scale, k = this._was;
    if (k && k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q._x && k[4] === q._y && k[5] === q._z && k[6] === q._w && k[7] === s.x && k[8] === s.y && k[9] === s.z && k[10] === this.parent) return;
    const w = k || (this._was = []);
    w[0] = p.x; w[1] = p.y; w[2] = p.z; w[3] = q._x; w[4] = q._y; w[5] = q._z; w[6] = q._w; w[7] = s.x; w[8] = s.y; w[9] = s.z; w[10] = this.parent;
    plain.call(this);
  };
}

// ---------- Scene: big open sky ----------
const scene = new THREE.Scene();
const HAZE = 0xe4d6b4;
scene.fog = new THREE.Fog(HAZE, 80, 450);
const sky = (() => {
  const geo = new THREE.SphereGeometry(1500, 24, 16);
  const bands = [0x3f6fb8, 0x4a7bc0, 0x5687c8, 0x6493cf, 0x74a0d5, 0x86acd9, 0x9ab8db, 0xafc4da, 0xc4cfd4, 0xd6d6c6, HAZE];
  const c = new THREE.Color(), col = [], p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 1500;                         // -1..1
    const k = clamp(Math.floor((1 - Math.max(0, y) ** 0.55) * (bands.length - 1) + 0.5), 0, bands.length - 1);
    c.setHex(y < 0.01 ? HAZE : bands[k]);
    // below the horizon to the east there's nothing yet: the map ends in empty black space (a zone goes there later)
    if (y < 0.01) c.lerp(new THREE.Color(0x000000), smooth(p.getX(i) / 1500, 0.15, 0.55));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -1;
  scene.add(m);
  return m;
})();

const hemi = new THREE.HemisphereLight(0xdfe6f4, 0x8a7448, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.3);
sun.castShadow = true;
sun.shadow.normalBias = 0.04;   // no self-shadow speckle (acne) on flat sides
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun, sun.target);

// ---------- Geometry baking: one draw call per object, parts kept for breaking ----------
const BASE = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed(),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(),
  cyl12: new THREE.CylinderGeometry(1, 1, 1, 12).toNonIndexed(),
  cyl24: new THREE.CylinderGeometry(1, 1, 1, 24).toNonIndexed(),   // pond shores: round enough to read as curves
  wedge: wedgeGeometry(),
  tri: triGeometry(),
  taper: new THREE.CylinderGeometry(0.8, 1, 1, 7).toNonIndexed(),   // wood that narrows as it grows: x/z scale is the thick end
  cone6: new THREE.ConeGeometry(1, 1, 6).toNonIndexed(),
  ico: new THREE.IcosahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.1, 4, 12).toNonIndexed(),
};
// the shapes structure pieces are made of (destruct.js), so a structure baked whole looks like its pieces
for (const s of SHAPES) if (!BASE[s.base]) BASE[s.base] = s.make();
const objMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// hand-built shapes (models.js), made the first time they're needed and shared by every copy after that
const shape = (key, make) => { if (!BASE[key]) BASE[key] = make(); return key; };
// a box with a rounded top, f of its height (models.js); runs along z
const RTOP = (f) => shape('rtop' + f, () => roundTopGeometry(f));
// a curved band from radius `inner` to 1 between angles a0 and a1 (models.js): mudguards, a horse head
const SECTOR = (inner, a0, a1, n) => shape(`sec${inner}:${a0}:${a1}:${n}`, () => sectorGeometry(inner, a0, a1, n));
// a flat-sided prism from a convex outline (models.js), named so it's made once
const PRISM = (key, outline) => shape('pr:' + key, () => prismGeometry(outline));
const LATHE = (key, profile, n = 12) => shape('la:' + key, () => latheGeometry(profile, n));
const SACK = () => shape('sack', sackGeometry);
// a rounded rectangle w by h (in x-y, centred), corner radius r on top and rb at the bottom, run along z from -0.5
// to 0.5: cushions, a mattress, a fridge body. Sizes in metres, so scale it along z only.
const RR = (w, h, r, rb = r, n = 3) => PRISM(`rr${w}:${h}:${r}:${rb}`, (() => {
  const out = [], hw = w / 2, hh = h / 2;
  const arc = (cx, cy, rad, a0) => { for (let k = 0; k <= n; k++) { const a = a0 + (k / n) * (Math.PI / 2); out.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); } };
  arc(hw - rb, -hh + rb, rb, -Math.PI / 2); arc(hw - r, hh - r, r, 0); arc(-hw + r, hh - r, r, Math.PI / 2); arc(-hw + rb, -hh + rb, rb, Math.PI);
  return out.filter((p, i) => { const q = out[(i + out.length - 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
})());
const RING = (inner, n = 24) => SECTOR(inner, 0, Math.PI * 2, n);   // a flat ring in the x-y plane, z from -0.5 to 0.5
// a straight round rod from a to b (radius r)
function rod(geo, hex, a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  return { geo, color: new THREE.Color(hex), pos: a.clone().addScaledVector(d, 0.5), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), scale: new THREE.Vector3(r, len, r) };
}
const _e = new THREE.Euler();
function P(geo, hex, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  return { geo, color: new THREE.Color(hex), pos: new THREE.Vector3(x, y, z),
    quat: new THREE.Quaternion().setFromEuler(_e.set(rx, ry, rz)), scale: new THREE.Vector3(sx, sy, sz) };
}
const ZERO = new THREE.Vector3(), IDQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
// a part that shakes loose from a vehicle the storm can't lift yet (boxes and 8-sided cylinders only); kind: its piece kind
const LOOSE = (p, kind = 'vpart') => { p.loose = kind; return p; };
// Carry the grain along each bend. Only the exposed end shows split heartwood.
function treeBark(bld, path, baseRadius, endRadius, sides, kind, seed, breakStrength) {
  const trunk = kind === 'trunk', root = kind === 'root', fine = kind === 'twig';
  const last = path.length - 1, phase = seed * Math.PI * 2;
  const cuts = trunk ? 3 : sides >= 6 ? 2 : 1;
  const grain = Array.from({length: sides}, (_, k) => {
    const a = k * Math.PI * 2 / sides;
    const wave = Math.cos(cuts * a);
    return {
      angle: phase + a - Math.sin(cuts * a) * .23 / cuts,
      groove: Math.max(0, wave) ** 3,
      ridge: .035 * Math.sin(phase + 7 * a) - (fine ? .024 : .063) * wave,
      tint: .093 * Math.cos(phase + a * 4) + .042 * Math.sin(a * 9),
      chip: (.5 + .5 * Math.sin(phase * 5 + k * 4.29)) ** 2
    };
  });
  const splinter = root ? 0 : endRadius * breakStrength;
  let axis, normal, prev;
  for (let i = 0; i <= last; i++) {
    const t = i / last, p = path[i];
    axis = path[Math.min(i+1,last)].clone().sub(path[Math.max(i-1,0)]).normalize();
    if (!normal || Math.abs(normal.dot(axis)) > .996) {
      normal = Math.abs(axis.y) < .9 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0);
    }
    normal.addScaledVector(axis, -normal.dot(axis)).normalize();
    const across = new THREE.Vector3().crossVectors(axis, normal);
    const foot = trunk ? Math.max(0, 1 - 5 * t) ** 2 : 0;
    const radius = baseRadius + (endRadius - baseRadius) * t;
    const turn = (trunk ? .32 : .12) * Math.sin(phase + 2.6*t);
    const ring = grain.map((g,k) => {
      const a = g.angle + turn;
      const flute = g.groove * (.059 + .037 * Math.sin(5*t+k));
      const r = radius * (1 + g.ridge - flute + foot * (.55 - .23*g.groove));
      const q = p.clone().addScaledVector(normal, Math.cos(a)*r).addScaledVector(across, Math.sin(a)*r);
      if (i === last) q.addScaledVector(axis, splinter * (1.42*g.chip + .13));
      return q;
    });
    if (trunk && i===0) for (const point of ring) point.y = p.y;
    if (!i) {
      const back = axis.clone().negate();
      for (let k=0; k<sides; k++) bld.tri(p, ring[k], ring[(k+1)%sides], .59, back);
    } else {
      const mid = p.clone().lerp(path[i-1], .5);
      const sun = trunk ? 1.04 + .65*t : root ? 1.16 - .27*t : fine ? 1.85 : 1.39 + .41*t;
      for (let k=0; k<sides; k++) {
        const j = (k+1)%sides, g = grain[k];
        const furrow = g.groove * (trunk ? .48 : .22) * (.83 + .17*Math.cos(k + 7*t));
        const value = sun * (1 + g.tint - furrow + .052*Math.sin(6*t+phase+k));
        const tone = [value, value*(.961+.125*t), value*(.91+.273*t)];
        const out = prev[k].clone().add(prev[j]).add(ring[j]).add(ring[k]).multiplyScalar(.25).sub(mid);
        // Cut tapering fissures into selected bark panels. The lip, exposed
        // sapwood and dark floor share the original edges of each panel.
        const strip = (trunk && k % 3 === 0) || (kind==='limb' && sides>=8 && k===0);
        if (strip) {
          const split = (ring, station) => {
            const f = station/last;
            const p = ring[k], q = ring[j], line = .47+.16*Math.sin(7*f+phase+k);
            const width = (.055+.145*Math.abs(Math.sin(f*6+k*4+phase))) *
              Math.min(1, station, last-station);
            if (!width) return [p,p.clone().lerp(q,line),null,null,q];
            const l = p.clone().lerp(q,line-width);
            const mid = p.clone().lerp(q,line).lerp(path[station],trunk ? .085 : .056);
            const r = p.clone().lerp(q,line+width*.61);
            return [p,l,mid,r,q];
          };
          const a=split(prev,i-1), d=split(ring,i);
          const shade = (f) => tone.map(x=>x*f);
          const left = shade(.94), right = shade(1.23);
          const dark = shade(.44), cut = (k+i)%9===1 ? [2.21,1.85,1.51] : shade(.57);
          bld.quad(a[0],a[1],d[1],d[0],left,out);
          bld.quad(a[3]||a[1],a[4],d[4],d[3]||d[1],right,out);
          for(let j=1;j<=2;j++) {
            const c=j===1?dark:cut;
            if (!a[2]) bld.tri(a[1],d[j+1],d[j],c,out);
            else if (!d[2]) bld.tri(a[j],a[j+1],d[1],c,out);
            else bld.quad(a[j],a[j+1],d[j+1],d[j],c,out);
          }
        } else bld.quad(prev[k], prev[j], ring[j], ring[k], tone, out);
      }
    }
    prev = ring;
  }
  // Stagger the end grain to create connected splinters even on the smallest stubs.
  const center = path[last].clone().addScaledVector(axis, .04*splinter);
  for (let k=0; k<sides; k++) {
    const j = (k+1)%sides;
    const light = .83 + .26*grain[k].chip;
    const wood = root ? .62 : [2.66*light, 2.31*light, 1.79*light];
    bld.tri(center, prev[k], prev[j], wood, axis);
  }
}

// Grow one detachable crown in its own anchor space. Broad elbows carry
// the weight of the limb. Younger shoots turn back up towards the light.
function treeCrown(bld, segs, off, wr, style, bark) {
  const main = segs[0], base = main.base.clone().add(off), axis = main.dir;
  const up = new THREE.Vector3(0, 1, 0);
  const lateral = d => new THREE.Vector3(-d.z, 0, d.x).normalize();
  const side = lateral(axis), rise = new THREE.Vector3().crossVectors(side, axis);
  const hanging = axis.y < 0, forked = style === 0, snag = style === 1;
  const L = main.len, R = main.rad, hand = wr() < .5 ? -1 : 1;
  const cross = hand * (.065 + wr() * .048);
  const bend = hanging ? -.08 : forked ? -.105 : snag ? .084 : .115;
  const point = (t, sway, lift) => base.clone().addScaledVector(axis, L * t)
    .addScaledVector(side, L * cross * sway).addScaledVector(rise, L * bend * lift);
  const path = [
    point(-.035, 0, 0), point(.15, .45, .35), point(.30, .55, .17),
    point(.46, -.09, -.54), point(.61, -.57, -.92),
    point(.76, -.28, -.55), point(.89, .40, .24), point(1, .55, .78)
  ];
  const tipRadius = R * (snag ? .52 : .33);
  bark(bld, path, R * 1.08, tipRadius, 8, 'limb', wr(), snag ? .98 : .54);

  // Interpolate on the actual wood, not the straight line between its ends.
  const at = t => {
    const f = t * (path.length - 1), i = Math.floor(f);
    return path[i].clone().lerp(path[i+1], f-i);
  };
  const spur = (p, dir, len, r, sign) => {
    const out = lateral(dir).multiplyScalar(sign);
    const elbow = p.clone().addScaledVector(dir, len*.31).addScaledVector(out, len*.38);
    const tip = elbow.clone().addScaledVector(dir, len*.36)
      .addScaledVector(out, len*.12).addScaledVector(up, len*(.19 + wr()*.34));
    bark(bld, [p, elbow, tip], r, r*.29, 4, 'twig', wr(), .37);
  };
  let branch = 0, tip = 0;
  for (const s of segs.slice(1)) {
    const terminal = !!s.twig;
    const t = terminal ? (tip++ ? .78 : .916)
      : Math.min(.81, .55 * s.base.distanceTo(main.base)/L + .45 * (.29 + branch++*.22));
    const p = at(t), r = Math.min(s.rad, R * (1 - .68*t) * .83);
    const turn = s.dir.dot(side) < 0 ? -1 : 1;
    const d = s.dir.clone().addScaledVector(side, turn * (terminal ? .32 : .23)).normalize();
    const out = lateral(d), l = s.len;
    const shoot = (f, k, y) => p.clone().addScaledVector(d, l*f)
      .addScaledVector(out, turn*l*k).addScaledVector(up, l*y);
    const wood = [p, shoot(.29, .056, -.047), shoot(.54, .041, -.074),
      shoot(.78, -.071, -.026), shoot(.98, -.105, hanging ? -.112 : .11 + wr()*.15)];
    if (terminal || l < .5) wood.splice(1, 1);
    const snapped = !terminal && (snag || wr() < .21);
    bark(bld, wood, r, r * (snapped ? .57 : .24), terminal ? 5 : 6,
      terminal ? 'twig' : 'limb', wr(), snapped ? .92 : .4);
    if (!snapped && l > .44) {
      spur(wood[wood.length-3], d, l*(.32 + .18*wr()), r*.51, turn);
    }
  }
  if (snag || forked) {
    const start=path[2], reach=L*(forked ? .51:.39);
    const split=start.clone().addScaledVector(side,-hand*reach*.43).addScaledVector(axis,reach*.26);
    const elbow=split.clone().addScaledVector(side,-hand*reach*.18).addScaledVector(up,reach*.42);
    const end=elbow.clone().addScaledVector(axis,reach*.33).addScaledVector(side,hand*reach*.14);
    bark(bld,[start,split,elbow,end],R*.43,R*.104,5,'limb',wr(),.52);
    spur(elbow,axis,reach*.48,R*.15,hand);
  }
  if (!hanging) spur(path[4], axis, L*(.19 + .09*wr()), R*.265, -hand);
}

// Shape the stem and move each break point onto it before baking its branches.
// All wood detail uses the per-tree stream so nearby scenery stays put.
function deadTreeWood(trunk, wr, style, groups) {
  const { pts, rad, h } = trunk, snag = style === 1, wide = style === 2;
  const V = THREE.Vector3, up = new V(0,1,0);
  const az = wr()*Math.PI*2, phase = wr()*Math.PI*2;
  const wind = new V(Math.cos(az),0,Math.sin(az));
  const cross = new V(-wind.z,0,wind.x);
  const spine = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const stem = [];
  const start = new V(0,-.017,0);
  for (let i=0;i<=15;i++) {
    const t=i/15, weight = Math.sin(Math.PI*t);
    const p = spine.getPointAt(.15/(h+.15)+t*h/(h+.15));
    p.addScaledVector(wind, (.078*Math.sin(6.1*t+phase)+.042)*weight*h);
    p.addScaledVector(cross, .034*Math.sin(8*t+phase)*weight*h);
    if (i===1) { p.x*=.24; p.z*=.24; }
    stem.push(i ? p : start);
  }
  function fromStem(y) {
    if (y>=stem[15].y) return stem[15].clone();
    const j = Math.max(1,stem.findIndex(p=>p.y>=y));
    const a=stem[j-1], b=stem[j];
    return a.clone().lerp(b,clamp((y-a.y)/(b.y-a.y),0,1));
  }
  for (const g of groups) {
    const base=g.parts[0].base, shift=fromStem(base.y).sub(base);
    for(const s of g.parts) s.base.add(shift);
    g.stub.base.add(shift);
  }
  function root(b,s) {
    const d=s.dir.clone().setY(0).normalize(), side=new V(-d.z,0,d.x);
    const l=s.len*1.23, curve=(wr()-.5)*.42, p=fromStem(.36+wr()*.19);
    const at=(t,y,k)=>d.clone().multiplyScalar(l*t).addScaledVector(side,k*curve).setY(y);
    const path=[p, at(.27,.255,.14),at(.46,.16,.56),at(.66,.095,1),
      at(.83,.043,.94),at(1,-.012,.54)];
    treeBark(b,path,s.rad*.94,.019,7,'root',wr(),0);
    if(wr()<.64) {
      const sign=curve<0?1:-1;
      treeBark(b,[path[2],at(.54,.079,.57).addScaledVector(side,.21*sign),
        at(.75,-.009,.5).addScaledVector(side,.33*sign)],s.rad*.49,.018,5,'root',wr(),0);
    }
  }
  // The raised lip of an old branch scar grows into the bole. A dark inset
  // sits behind its torn edge, with the long axis running up the stem.
  function scar(b,t,angle,size) {
    const center=fromStem(t*stem[15].y);
    const axis=fromStem(center.y+.1).sub(fromStem(center.y-.1)).normalize();
    const n=new V(Math.cos(angle),0,Math.sin(angle));
    n.addScaledVector(axis,-axis.dot(n)).normalize();
    const across=new V().crossVectors(axis,n).normalize();
    const r=rad*(1.21-.61*t);
    let prev;
    for (const [scale,dist,tone] of [[1,.59,.8],[.8,1.22,1.18],[.59,1.27,[1.87,1.51,1.12]],[.47,1.105,[.29,.23,.16]]]) {
      const ring=[];
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4, f=scale*size;
        ring.push(center.clone().addScaledVector(n,dist*r)
          .addScaledVector(axis,Math.cos(a)*f*1.38).addScaledVector(across,Math.sin(a)*f*.76));
      }
      if(prev) for(let i=0;i<8;i++){
        const j=(i+1)%8;
        const out=prev[i].clone().sub(center).addScaledVector(n,-.86*r);
        b.quad(prev[i],prev[j],ring[j],ring[i],tone,scale<.59?n:out);
      }
      prev=ring;
    }
    const deep=center.clone().addScaledVector(n,r);
    prev.forEach((p,i)=>b.tri(p,prev[(i+1)%8],deep,[.12,.087,.066],n));
  }
  function piece(segs,anchor) {
    const b=new Builder(), off=anchor.clone().negate(), first=segs[0];
    if(first.root) {
      treeBark(b,stem,rad*1.2,rad*(wide ? .7:.6),14,'trunk',wr(),snag?1.28:.51);
      for(const s of segs) if(s.root) root(b,s);
      scar(b,snag ? .32:.51,az,rad*.78);
      if (snag) {
        const tip=segs.find(s=>s.snag);
        const p=fromStem(tip.base.y);
        const elbow=p.clone().addScaledVector(tip.dir,.22);
        treeBark(b,[p,elbow,p.clone().addScaledVector(tip.dir,tip.len)],.132,.084,8,'stub',wr(),1.6);
        const shard=p.clone().addScaledVector(wind,.088);
        treeBark(b,[shard,shard.clone().addScaledVector(up,.24).addScaledVector(wind,.092)],.079,.027,6,'stub',wr(),2.3);
      }
    } else if (first.stub) {
      const d=first.dir, l=first.len;
      treeBark(b,[d.clone().multiplyScalar(-.035),d.clone().multiplyScalar(l*.55),
        d.clone().multiplyScalar(l)],first.rad,first.rad*.65,8,'stub',wr(),1.04);
    } else treeCrown(b,segs,off,wr,style,treeBark);
    return b.geometry();
  }
  return {piece};
}

// a dead tree as it stands now: the trunk, a stub for each branch torn off, and the branches still on it
function treeParts(tree) {
  const out = [...tree.trunk];
  for (const g of tree.groups) out.push(...(g.gone ? [g.stub] : g.parts));
  return out;
}
function bake(parts) {
  let n = 0;
  for (const p of parts) n += BASE[p.geo].attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  let o = 0;
  for (const p of parts) {
    const g = BASE[p.geo], A = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;   // C: the shape's own tones (models.js)
    if (p.m) m.copy(p.m); else m.compose(p.pos, p.quat, p.scale);   // m: a ready-made matrix (planted rocks lean, which pos/quat/scale can't)
    nm.getNormalMatrix(m);
    // (worked straight on the numbers: the same sums as applyMatrix4, applyMatrix3 and normalize, without the calls)
    const P = A.array, Q = N.array, c = p.color, e = m.elements, f = nm.elements, tones = C && !p.plain;
    const flat = (a) => a.isBufferAttribute && !a.normalized && a.itemSize === 3;
    if (flat(A) && flat(N)) for (let i = 0, k = o; i < A.count; i++, k += 3) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      pos[k] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      pos[k + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      pos[k + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      const u = Q[i * 3], s = Q[i * 3 + 1], t = Q[i * 3 + 2];
      const nx = f[0] * u + f[3] * s + f[6] * t, ny = f[1] * u + f[4] * s + f[7] * t, nz = f[2] * u + f[5] * s + f[8] * t;
      const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nor[k] = nx * l; nor[k + 1] = ny * l; nor[k + 2] = nz * l;
    }
    else for (let i = 0, k = o; i < A.count; i++, k += 3) {
      v.fromBufferAttribute(A, i).applyMatrix4(m).toArray(pos, k);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, k);
    }
    for (let i = 0; i < A.count; i++, o += 3) {
      if (tones) { col[o] = c.r * C.getX(i); col[o + 1] = c.g * C.getY(i); col[o + 2] = c.b * C.getZ(i); }
      else { col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// ---------- Ground: golden prairie on two tiles, mountains north and west, ocean south (world.js) ----------
const GROUND = TILE, LIMIT = 285;   // LIMIT: the north tile's old open ground, where its objects are placed
const EAST_X = LIMIT + EAST_EXTRA;   // the open ground now runs this far east (the strip added along the east edge)
const HILL_MAX = 240, SEA_MAX = 85;   // metres into the hills / past the waterline the storm can never pass (the rock stops it first)
const SEA_GRACE = 2, SEA_DRAIN = [1, 2, 4, 6];   // squares past the waterline before the sea drains growth; growth lost a second in each square after
const lastFree = new THREE.Vector3();   // where the storm last stood off the rock
const grassy = (x, z) => hillDepth(x, z) <= HILL_MAX && rockAt(x, z) < 1 || inValley(x, z), passable = (x, z) => grassy(x, z) || carved(x, z);   // (carved: valleys cut in the World Builder)
let tuftMesh;   // grass tufts, kept so ponds can clear the ones under their water
const land = buildLand(scene), carved = openLand(land, grassy);
buildRailway(scene);
const crossing=makeCrossing(scene);   // the old line down the west side (railway.js)
const highway=buildRoads(scene);     // the two-lane highways across the plains (roads.js)
GAS.buildPullOff(scene);   // the gravel pull-off to the gas station (gasstation.js)
{
  const c = new THREE.Color();
  // grass tufts for a sense of scale (decor only)
  // (the north tile's are drawn from the world's random numbers as they always were; the south tile's from their own)
  const TUFTS = 3200, TUFTS2 = 3200, TUFTS3 = Math.round((TUFTS + TUFTS2) * EAST_EXTRA / TILE);   // (and the east strip's, its share)
  const tufts = new THREE.InstancedMesh(BASE.cone6, new THREE.MeshLambertMaterial({ flatShading: true }), TUFTS + TUFTS2 + TUFTS3);
  const d = new THREE.Object3D(), trng = seeded(91237);
  const tuft = (i, R, ox, oz, w = GROUND, hgt = GROUND) => {
    const r = (a, b) => a + R() * (b - a), s = r(0.25, 0.6);
    const x = ox + r(-w / 2, w / 2), z = oz + r(-hgt / 2, hgt / 2), h = heightAt(x, z);
    d.position.set(x, h + s * 0.4, z);
    // none on the sand or in the sea, and fewer up in the hills
    const gone = z > SHORE_Z - EDGE.beach || h > 20 * MTN;
    d.scale.set(s * 0.5, s * 0.9, s * 0.5).multiplyScalar(gone ? 0 : 1);
    d.rotation.set(r(-0.2, 0.2), R() * 3, r(-0.2, 0.2));
    d.updateMatrix();
    tufts.setMatrixAt(i, d.matrix);
    const cols = [0xb89a4a, 0xa88a40, 0xd4b468, 0x9c9a48];
    tufts.setColorAt(i, c.setHex(cols[Math.floor(R() * cols.length)]));
  };
  for (let i = 0; i < TUFTS; i++) tuft(i, rand, 0, 0);
  for (let i = 0; i < TUFTS2; i++) tuft(TUFTS + i, trng, 0, TILE);
  const erng = seeded(91239);
  for (let i = 0; i < TUFTS3; i++) tuft(TUFTS + TUFTS2 + i, erng, TILE / 2 + EAST_EXTRA / 2, TILE / 2, EAST_EXTRA, TILE * 2);
  scene.add(tufts);
  tuftMesh = tufts;
  // none on the railway
  {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < tufts.count; i++) {
      tufts.getMatrixAt(i, m); m.decompose(p, q, s);
      if (railDist(p.x, p.z) < 2.4 || roadDist(p.x, p.z) < ROAD_HALF + 0.4 || GAS.onApron(p.x, p.z, 0.4)) { s.setScalar(0); tufts.setMatrixAt(i, m.compose(p, q, s)); }
    }
  }

  // a few flat clouds far away in the big sky
  const parts = [];
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, r = rr(500, 1100), y = rr(140, 260);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, w = rr(40, 110);
    for (let k = 0; k < 4; k++) parts.push(P('box', pick([0xf6f2ea, 0xe8e6e2, 0xffffff]), x + rr(-w, w) * 0.5, y + rr(-4, 6), z + rr(-w, w) * 0.4, w * rr(0.5, 1), rr(6, 14), w * rr(0.3, 0.6), 0, a, 0));
  }
  scene.add(new THREE.Mesh(bake(parts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
}

// ---------- Zone 1 objects ----------
// req: level needed to tear it up; gain: mass added. r: footprint radius.
const WOOD = [0x7d6a55, 0x6e5c48, 0x8a7862, 0x766452];
// weathered colour: paint and wood go greyer and darker with decay (0..1)
const AGED = new THREE.Color(0x5e5a56);
const aged = (hex, decay) => new THREE.Color(hex).lerp(AGED, decay * 0.35).getHex();
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const BONE = [0xece4d2, 0xe2d8c2, 0xf2ecdc];
const RUSTS = [0x7a4a2a, 0x6e3a22, 0x8a5a3a, 0x5e3420];
// a square-section bar from a to b
const _UP = new THREE.Vector3(0, 1, 0);
function strut(hex, ax, ay, az, bx, by, bz, t) {
  const a = new THREE.Vector3(ax, ay, az), d = new THREE.Vector3(bx - ax, by - ay, bz - az), len = d.length();
  return { geo: 'box', color: new THREE.Color(hex), pos: a.addScaledVector(d, 0.5), quat: new THREE.Quaternion().setFromUnitVectors(_UP, d.normalize()), scale: new THREE.Vector3(t, len, t) };
}
// pumpjack layout (beam along x): bearing (bx, by), crankshaft (cx, cy) with crank radius R, the equaliser at the
// beam's tail resting at (ex0, ey0), pitman arms of length L, the horse head's radius Rh, the well under it at x = wx
const PJ = (() => {
  const bx = 0.2, by = 4.35, cx = -2.54, cy = 1.84, R = 0.632, ex0 = -2.55, ey0 = 4.225, Rh = 3.6;
  return { bx, by, cx, cy, R, ex0, ey0, Rh, wx: bx + Rh, L: Math.hypot(ex0 - (cx + R), ey0 - cy), carrier: 2.33,
    tail: Math.hypot(ex0 - bx, ey0 - by), tailA: Math.atan2(ey0 - by, ex0 - bx) };
})();
// Railway stock faces +X. Axles roll on the railheads at y=.54.
const trainAxles = [-4.18,-2.58,2.58,4.18];
const truckJoints = Object.fromEntries(trainAxles.map((x,i)=>['axle'+i,[x,1,0]]));
const dieselJoints = {...truckJoints, fan0:[-4.16,4.16,0],fan1:[-2.67,4.16,0]};
function rollTrain(joints,metres){
  for(const [key,joint] of Object.entries(joints)){
    if(key.startsWith('fan')) joint.rotation.y=metres*(key==='fan0'?1.22:1.38);
    else joint.rotation.z=-metres/.46;
  }
}

function railVehicle(engine,opt={}){
  const parts=[], H=Math.PI/2, carbon=0x282828, steel=0x54534c, rust=0x634431;
  const box=(...a)=>parts.push(P('box',...a)), rod=(...a)=>parts.push(strut(...a));
  const moving=(pivot,p)=>parts.push({...p,pivot});
  const half=engine?6.1:5.43;
  box(carbon,0,1.47,0,half*2,.27,2.8);
  for(const sign of [-1,1]){
    box(steel,sign*(half+.25),1.34,0,.66,.19,.21);
    box(carbon,sign*(half+.54),1.34,0,.2,.29,.36);
    for(const x of [-3.38,3.38]){
      const z=sign*.99;
      box(carbon,x,1.18,z,2.35,.24,.21);
      box(steel,x,1.05,z,.74,.14,.25);
      for(const d of [-.8,.8])box(steel,x+d,1,z,.32,.31,.23);
      for(const d of [-.22,0,.22])parts.push(P('cyl8',rust,x+d,1.22,z,.083,.26,.083));
    }
  }
  trainAxles.forEach((x,i)=>{
    const spin=p=>moving('axle'+i,p);
    spin(P('cyl8',carbon,x,1,0,.077,1.74,.077,H,0,0));
    for(const s of [-1,1]){
      spin(P('cyl12',steel,x,1,s*.72,.46,.16,.46,H,0,0));
      spin(P('cyl12',carbon,x,1,s*.805,.393,.035,.393,H,0,0));
      spin(P('cyl8',rust,x,1,s*.845,.15,.081,.15,H,0,0));
      for(let n=0;n<3;n++) spin(P('box',steel,x,1,s*.832,.72,.062,.025,0,0,n*Math.PI/3));
      spin(P('box',0xb19c79,x+.322,1,s*.855,.093,.042,.019));
    }
  });
  if(engine){
    const paint=0x955030, ochre=0xd6a44f, cream=0xe2d7b4, glass=0x263435, roof=0x383e3b;
    // Long hood with a raised radiator bank, short nose and a high, angular cab.
    box(steel,0,1.05,0,3.81,.77,1.98);
    box(paint,-1.67,2.77,0,7.67,2.34,1.88);
    box(roof,-1.7,3.96,0,7.72,.14,1.99);
    box(roof,-3.49,3.59,0,3.86,.93,2.24);
    box(paint,3.04,2.27,0,2.38,1.36,2.63);
    const cab=PRISM('dieselCab', [[1.85,2.9],[4.23,2.9],[4.04,4.24],[3.85,4.43],[1.85,4.43]]);
    parts.push(P(cab,ochre,0,0,0,1,1,2.63));
    box(roof,3,4.46,0,2.73,.155,2.96);
    box(steel,2.46,4.59,0,.69,.14,1.49);
    box(ochre,4.89,2.24,0,1.39,1.28,1.72);
    box(roof,4.89,2.91,0,1.44,.09,1.8);
    box(carbon,.12,4.19,0,.53,.38,.55);
    box(steel,.12,4.4,0,.61,.09,.64);
    box(carbon,.12,4.45,0,.48,.025,.49);
    for(let i=0;i<2;i++){
      const x=dieselJoints['fan'+i][0];
      parts.push(P('cyl16',carbon,x,4.09,0,.694,.115,.694),P(RING(.89,16),steel,x,4.17,0,.7,.7,.116,H,0,0));
      for(let j=0;j<4;j++)moving('fan'+i,P('box',0x74776c,x,4.157,0,1.19,.021,.106,0,j*Math.PI/4,0));
      parts.push(P('cyl8',steel,x,4.19,0,.144,.07,.144));
    }
    for(const s of [-1,1]){
      box(glass,4.144,3.62,.63*s,.056,.91,1.06,0,0,.144);
      box(roof,4.23,4.15,.64*s,.42,.074,1.18,0,0,-.11);
      rod(carbon,4.24,3.25,s*.24,4.166,3.82,s*.82,.038);
      for(const x of [2.46,3.46]){
        box(roof,x,3.62,1.326*s,.964,1.02,.04);
        box(glass,x,3.62,1.358*s,.856,.88,.026);
        box(0x556560,x,3.99,1.375*s,.849,.084,.016);
      }
      box(ochre,-.01,1.545,s*1.415,12.17,.108,.054);
      box(cream,-1.79,2.52,s*.96,7.35,.149,.044);
      box(ochre,-1.79,2.34,s*.96,7.35,.087,.044);
      for(let i=0;i<12;i++){
        const x=-5.19+i*.598;
        box(i%3===0?0x814328:paint,x,2.916,s*.947,.558,.54,.045);
        box(steel,x+.17,2.83,s*.98,.045,.17,.035);
        if(i>6)for(let j=0;j<4;j++)box(roof,x,3.31+j*.13,s*.95,.48,.058,.045);
      }
      box(carbon,-3.49,3.59,s*1.13,3.62,.72,.045);
      for(let j=0;j<15;j++)box(steel,-5.18+j*.242,3.59,s*1.167,.045,.71,.034);
      for(const [lo,hi] of [[-5.85,1.79],[4.3,5.94]]){
        rod(ochre,lo,2.45,s*1.43,hi,2.45,s*1.43,.053);
        for(let x=lo;x<hi+.01;x+=(hi-lo)/Math.ceil(hi-lo)) rod(ochre,x,1.57,s*1.43,x,2.45,s*1.43,.052);
      }
      for(const end of [-1,1])for(let j=0;j<3;j++)box(steel,end*5.77,.85+j*.222,s*1.16,.54,.067,.52);
      box(carbon,s*6.08,1.063,0,.169,.77,2.61);
      for(let j=-3;j<=3;j++)box(ochre,s*6.177,1.075,j*.348,.027,.78,.154,.52,0,0);
      for(const [x,y,z,r] of [[5.64,2.57,.24,.168],[6.14,1.52,1,.115]]){
        parts.push(P('cyl12',carbon,x,y,z*s,r+.053,.16,r+.053,0,0,H),P('cyl12',0xffefb6,x+.094,y,z*s,r,.045,r,0,0,H));
      }
      for(let j=0;j<3;j++)box(cream,4.58+j*.32,2.21,s*.873,.152,.86,.033,0,0,-.43);
    }
  }else{
    const grain=opt.grain??(opt.variant%2===1);
    const paint=opt.colour??[0x68574a,0xad976b,0x774a36,0x948c77][opt.variant??0], rim=shade(paint,.62), worn=shade(paint,1.14);
    const top=grain?3.85:3.53;
    // Flared twin-bay hoppers and lower corrugated coal tubs.
    for(const s of [-1,1]){
      const z=s*1.39;
      box(paint,0,(1.6+top)/2,z,10.62,top-1.6,.104);
      box(rim,0,top,z,10.8,.133,.218);
      box(rim,s*5.32,(top+1.6)/2,0,.122,top-1.6,2.84);
      for(const y of [1.89,2.56,3.22])box(steel,s*5.413,y,0,.073,.076,2.73);
      if(grain){
        for(const x of [-2.58,0,2.58]){
          box(rim,x,1.16,0,1.01,.25,1.94);
          box(paint,x,1.79,z,2.49,.48,.143);
          for(const d of [-1,1])rod(rim,x+d*1.24,3.78,z*1.071,x+d*.41,1.56,z*1.071,.117);
        }
        for(let j=0;j<4;j++)box(worn,-3.87+j*2.58,2.7,s*1.47,.124,2.14,.09);
      }else{
        for(let j=0;j<14;j++){
          const x=-4.94+j*.758;
          box(j%3?rim:rust,x,2.56,s*1.484,.148,1.86,.123);
          box(worn,x,2.56,s*1.556,.093,1.86,.022);
        }
      }
      for(const x of [-4.86,4.86]){
        for(const d of [-.244,.244])box(steel,x+d,2.37,s*1.622,.049,2.44,.044);
        for(let i=0;i<6;i++)box(steel,x,1.36+i*.409,s*1.642,.53,.05,.062);
      }
      for(let i=0;i<7;i++)box(0xcbb57a,i*1.52-4.56,1.47,s*1.431,.34,.075,.045);
      if(opt.variant==null) box(steel,3.18,2.65,s*1.58,1.4,1.21,.065);
    }
    parts.push(P(RING(.82,12),rust,-5.52,2.86,0,.37,.37,.085,0,H,0));
    for(let j=0;j<3;j++)box(rust,-5.52,2.86,0,.065,.702,.043,j*Math.PI/3,0,0);
    if(opt.variant!=null)for(const p of cargoParts(grain?'grain':'coal')){p.pos.y+=1.62;parts.push(p);}
  }
  return parts;
}

// a tapering length of wood (or bone, or horn) from a to b, `r` thick at a
function limbFrom(hex, a, b, r) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  return { geo: 'taper', color: new THREE.Color(hex), pos: a.clone().addScaledVector(d, 0.5), quat: new THREE.Quaternion().setFromUnitVectors(_UP, d.normalize()), scale: new THREE.Vector3(r, len, r) };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// a lily pad (one of 4 outlines) of radius r at x, y, z, its slit turned `turn`, sometimes with a flower
function lilyPad(rnd, x, y, z, r, turn, hex, variant) {
  const v = variant ?? Math.floor(rnd()*4);
  const out = [P(shape('pad'+v, () => lilyPadGeometry(71+v*613)), hex, x,y,z,r,r,r,0,turn,0)];
  if (variant == null ? rnd()<.18 : v===1 || v===3) {
    const fx=x-Math.cos(turn)*r*.32, fz=z+Math.sin(turn)*r*.32, fy=y+r*.047;
    const scale=.21+.52*r;
    out.push(P(shape('waterLily',lilyBloomGeometry), v===3?0xdabbaa:0xeee5ce, fx,fy,fz,scale,scale,scale,0,turn,0));
    out.push(P('ico',0xd5a53d,fx,fy+.145*scale,fz,.11*scale,.088*scale,.11*scale));
  }
  return out;
}

let stalks = 0;   // every plant gets its own number (part.stalk), so a clump can be pulled apart one at a time
function cattail(rnd, x, z, h, spike) {
  const id = ++stalks, out = cattailParts(rnd, x, z, h, spike);
  for (const p of out) p.stalk = id;
  return out;
}
function cattailParts(rnd, x, z, h, spike) {
  const v=Math.floor(rnd()*4), turn=rnd()*6.28;
  const out=[P(shape('reed'+v,()=>reedGeometry(814+v*71)),[0x707738,0x596934,0x858042,0x73713b][v],x,.045,z,h,h,h,0,turn,0)];
  if (!spike) return out;
  const lean=(rnd()-.5)*.34, stalk=t=>new THREE.Vector3(x+Math.cos(turn)*t*lean,.04+t,z+Math.sin(turn)*t*lean);
  const y=h*(.76+.13*rnd()), tip=y+.21+.095*rnd();
  out.push(rod('cyl6',0x787438,stalk(0),stalk(tip+.115),.017));
  const head=v%2?0x67422b:0x543422;
  out.push(rod('cyl8',head,stalk(y),stalk(tip),.054));
  for (const t of [y,tip]) {
    const p=stalk(t);
    out.push(P('ico',head,p.x,p.y,p.z,.056,.062,.056));
  }
  return out;
}

// hay bales: [roll, ends, twine] for each look, and a count to take them in turn
const LOOKS = { vending: 0, picnictable: 0, dumpster: 0, trough: 0, mobilehome: 0, junkcar: 0, gaspump: 0, icebox: 0, sedan: 0, hay: 0 };   // take each model's looks in turn (no draws from the map's numbers)
// where the built-in world starts in each of those turns: the set the saved map (map.js) was laid out with
const WORLD_LOOKS = { vending: 0, picnictable: 0, dumpster: 0, trough: 1, mobilehome: 2, junkcar: 1, gaspump: 2, icebox: 1, sedan: 0, hay: 0 };
const HAY = { looks: [[0xc9a64e, 0xb08e3e, 0x8a6a3a], [0xd8c27e, 0xc4a868, 0x9a7a4e], [0x9a8c66, 0x857552, 0x6a5e4a]] };
// Portable equipment. Local +Z is the working face of each prop.
function yardEquipment(type,site=0) {
  const wear=seeded(8321+site*3419+type.length*27);
  const oxide=()=>wear()<.54?0x6d4832:0x804f32;
  const out=[], H=Math.PI/2, steel=0x56544c, iron=0x342f2b, brass=0xb69259;
  const plank=[0x806b53,0x8c775c,0x6e5948,0x998265], yellow=0xaf823e;
  const box=(...a)=>out.push(P('box',...a)), tube=(...a)=>out.push(P('cyl12',...a));
  const beam=(...a)=>out.push(strut(...a));
  if(type==='compressor'){
    // Towable air compressor on a single axle, with side vents and hose fittings.
    box(iron,0,.61,0,2.27,.17,1.15);
    out.push(P(PRISM('airCase',[[-1.1,.68],[1.1,.68],[1.1,1.39],[.91,1.6],[-.96,1.6],[-1.1,1.46]]),site?0x847958:0xa77742,0,0,0,1,1,1.16));
    box(steel,0,1.61,0,1.87,.044,1.21);
    tube(iron,-.62,1.77,0,.09,.34,.09);
    box(steel,-.62,1.96,0,.23,.04,.22,0,0,-.14);
    // A battered portable cassette deck with a tuning strip and telescoping aerial.
    const radio=0x383837, trim=0xafa993;
    box(radio,.34,1.863,.02,.921,.46,.269);
    box(steel,.34,1.866,.16,.88,.42,.017);
    for(const x of [.055,.625]){
      tube(iron,x,1.831,.175,.14,.03,.14,H);
      tube(0x242320,x,1.831,.197,.095,.023,.095,H);
      for(let i=-2;i<=2;i++)box(steel,x,1.83+i*.041,.215,.206,.009,.01);
      box(iron,x,2.162,.02,.032,.187,.038);
    }
    box(iron,.34,2.244,.02,.601,.044,.052);
    box(iron,.34,1.841,.181,.241,.218,.031);
    box(0x776853,.34,1.856,.199,.183,.086,.012);
    for(const x of [.294,.386])tube(trim,x,1.854,.21,.022,.013,.022,H);
    box(iron,.34,2.02,.178,.811,.06,.02);
    box(trim,.34,2.02,.194,.612,.012,.008);
    box(0xcc6035,.459,2.021,.202,.012,.05,.014);
    for(let i=0;i<5;i++)box(i===0?0x9c4732:trim,.239+i*.05,2.103,.115,.041,.032,.047);
    beam(trim,.734,2.096,-.075,1.039,2.612,-.099,.016);
    // Patchy oxide along the exhaust, hatch corners and lower sill.
    for(const x of [-.82,-.58,-.44])box(0x634332,x,1.634,-.11+wear()*.23,.086+wear()*.14,.007,.096);
    for(const s of [-1,1]){
      box(0xc9ae78,.014,1.548,s*.585,1.82,.05,.013);
      box(0x624738,.014,1.499,s*.585,1.82,.026,.014);
      for(const x of [-.95,-.073,.073,.97]){
        const h=.043+wear()*.099;
        box(oxide(),x,.692+h/2,s*.586,.037+wear()*.062,h,.015);
        box(oxide(),x+.052,.708,s*.586,.108,.04,.014);
      }
      for(const x of [-.916,-.16,.012]){
        box(oxide(),x,1.498,s*.624,.041,.066+wear()*.1,.014);
        box(0x9e927b,x,1.483,s*.634,.023,.023,.013);
      }
      box(0x534433,.741,.767,s*.588,.345,.109,.019);
      for(let j=0;j<3;j++)box(0xb6a583,.737,.737+j*.029,s*.6,.245-j*.047,.01,.008);
    }
    tube(iron,-.21,.38,0,.08,1.52,.08,H);
    for(const s of [-1,1]){
      tube(0x272422,-.21,.38,s*.73,.38,.26,.38,H);
      tube(0x94887a,-.21,.38,s*.869,.221,.035,.221,H);
      tube(iron,-.21,.38,s*.9,.1,.062,.1,H);
      box(0x77492c,-.21,.82,s*.735,1.02,.073,.39);
      for(const d of [-1,1])box(steel,-.21+d*.504,.715,s*.735,.048,.24,.39,0,0,d*.27);
      box(site?0x706c52:0x915f35,-.45,1.21,s*.598,1.06,.64,.042);
      for(let i=0;i<6;i++)box(iron,-.52,.996+i*.083,s*.628,.716,.037,.037);
      box(steel,.57,1.21,s*.6,.57,.38,.05);
      for(const x of [.46,.68]){
        tube(iron,x,1.25,s*.636,.094,.044,.094,H);
        tube(0xe8d9ae,x,1.25,s*.667,.07,.023,.07,H);
        box(iron,x,1.25,s*.682,.014,.105,.01,0,0,-.74);
        tube(brass,x,.965,s*.658,.047,.17,.047,H);
      }
      beam(steel,1,.57,s*.46,1.93,.53,0,.103);
    }
    box(iron,1.67,.273,0,.085,.546,.085);
    box(steel,1.67,.043,0,.245,.086,.225);
    out.push(P(RING(.53,12),iron,2.006,.53,0,.151,.15,.089,H));
  }else if(type==='cablereel'){
    // Timber flanges, dark wound cable and a loose end.
    tube(iron,0,.695,0,.486,.98,.486,H);
    for(let i=0;i<12;i++)tube(i%3?0x484642:0x343632,0,.695,-.441+i*.08,.507,.066,.507,H);
    for(const s of [-1,1]){
      tube(0x867359,0,.695,s*.546,.695,.133,.695,H);
      for(let i=-3;i<=3;i++){
        const y=i*.174;
        box(0x59412e,0,.695+y,s*.614,2*Math.sqrt(.655**2-y*y),.012,.009);
      }
      for(let j=0;j<7;j++){
        const x=(wear()-.5)*.76, y=.69+(wear()-.5)*.76;
        box(j%3?0x604934:0xa79476,x,y,s*.618,.067+wear()*.189,.008+wear()*.017,.008);
      }
      out.push(P(RING(.9,12),steel,0,.695,s*.624,.686,.686,.029));
      tube(steel,0,.695,s*.64,.219,.068,.219,H);
      tube(0x211d19,0,.695,s*.679,.104,.02,.104,H);
      for(let i=0;i<6;i++)tube(iron,.396*Math.cos(i*1.047),.695+.396*Math.sin(i*1.047),s*.635,.039,.041,.039,H);
    }
    beam(iron,.04,.218,.391,.83,.04,.4,.07);
    beam(iron,.83,.04,.4,1.15,.04,.67,.07);
  }else if(type==='timberpile'){
    for(const x of [-.94,.94])box(0x52402e,x,.078,0,.183,.156,1.31);
    for(let j=0;j<4;j++)for(let i=0;i<4-(j===3?1:0);i++){
      const x=.131*Math.sin(11*i+j*3),y=.286+j*.266,z=(i-1.5)*.286;
      box(plank[(i+j*3)%4],x,y,z,3.2,.26,.274);
      if(i===0||i===3||j===3){
        for(let n=0;n<3;n++){
          const u=x+wear()*2.42-1.21;
          box(n===1?0x60503f:0x9d896a,u,y+.132,z+wear()*.17-.085,.13+wear()*.46,.007,.018);
          if(i===0||i===3)box(0x564637,u,y+wear()*.16-.08,z+(i===0?-.138:.138),.21+wear()*.51,.016,.006);
        }
      }
      for(const s of [-1,1])box(0xa18a69,x+s*1.602,y,z,.012,.235,.249);
    }
    for(const x of [-1.08,1.08]){
      box(steel,x,1.225,-.144,.063,.021,.868);
      for(const s of [-1,1])box(steel,x,.56,s*.577,.063,.82,.025);
      box(steel,x,1.09,-.577,.063,.259,.025);
      beam(steel,x,1.225,.284,x,.968,.577,.057);
    }
  }else if(type==='drumpallet'){
    for(const x of [-.64,0,.64])box(plank[2],x,.069,0,.14,.138,1.04);
    for(let j=0;j<5;j++)box(plank[j%4],0,.17,(j-2)*.206,1.69,.064,.185);
    for(const s of [-1,1]){
      const x=s*.39,c=s<0?0x864f41:0x696b58;
      tube(c,x,.742,0,.353,1.08,.353);
      for(const y of [.23,.553,.94,1.27])tube(y===.553?0x604634:steel,x,y,0,.367,.043,.367);
      tube(0x9f9179,x,.732,0,.355,.139,.355);
      // Rust drips start at a rolled seam and follow individual barrel facets.
      for(let j=0;j<12;j++){
        if(wear()<.47)continue;
        const a=(j+.5)*Math.PI/6, y=wear()<.5?1.25:.533;
        for(const off of [-.031,.024]){
          const h=.039+wear()*.154;
          box(oxide(),x+.343*Math.sin(a)+off*Math.cos(a),y-h/2,.343*Math.cos(a)-off*Math.sin(a),.037+wear()*.026,h,.008,0,a);
        }
      }
      tube(iron,x+.14,1.309,.15,.061,.052,.061);
      tube(brass,x+.14,1.34,.15,.04,.015,.04);
    }
  }else if(type==='worklight'){
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3,x=.64*Math.sin(a),z=.64*Math.cos(a);
      beam(steel,0,.86,0,x,.05,z,.064);
      beam(iron,0,.38,0,x*.71,.284,z*.71,.04);
      box(iron,x,.046,z,.133,.092,.157);
    }
    tube(yellow,0,1.05,0,.077,1.41,.077);
    tube(steel,0,2.04,0,.05,.74,.05);
    box(iron,0,2.38,0,1.35,.082,.098);
    // Quartz-halogen floods, tubular bulbs, deep steel housings and wire guards.
    for(const s of [-1,1]){
      const x=.385*s;
      box(s>0?0xa47637:0x946132,x,2.69,0,.557,.393,.32,.16);
      box(iron,x,2.67,.15,.573,.415,.062,.16);
      box(s>0?0xe2b678:0xc49b67,x,2.665,.187,.477,.309,.024,.16);
      box(0xffe6a4,x,2.662,.209,.416,.041,.024,.16);
      for(let i=-2;i<=2;i++)box(steel,x+i*.088,2.66,.234,.012,.344,.014,.16);
      for(const d of [-1,1]){
        box(iron,x+d*.305,2.534,0,.038,.35,.047);
        tube(steel,x+d*.337,2.68,0,.06,.046,.06,0,0,H);
        box(oxide(),x+d*.206,2.886,.02,.073,.013,.059,.16);
      }
      box(iron,x,2.377,0,.64,.055,.053);
      for(let i=-2;i<=2;i++)box(iron,x+i*.086,2.69,-.181,.029,.286,.102,.16);
      beam(iron,x,2.584,-.154,x*.57,2.12,-.144,.025);
      beam(iron,x*.57,2.12,-.144,0,2.235,-.042,.025);
    }
    for(const y of [.756,1.51,1.743])tube(0x604636,0,y,0,.083,.062,.083);
    for(let i=0;i<5;i++)out.push(P(RING(.884,16),0x40382e,.17,.894+i*.026,.052,.19,.308,.027,0,.23,0));
  }else if(type==='toolbench'){
    for(const x of [-.868,.868])for(const z of [-.314,.314])box(plank[2],x,.451,z,.127,.902,.129);
    for(let i=0;i<4;i++)box(plank[i],0,.95,(i-1.5)*.219,2.15,.1,.214);
    box(plank[0],0,.264,0,1.79,.093,.507);
    for(let i=0;i<11;i++)box(i%3?0x584534:0xab9574,wear()*1.75-.875,1.002,wear()*.76-.38,.056+wear()*.297,.006,.012);
    for(const x of [-.863,-.782,-.352,-.187])box(oxide(),x,1.024,.211,.052+wear()*.055,.019+wear()*.043,.015);
    // Open toolbox, flask, hard hat and a pick leaning against the bench.
    box(0x754036,-.513,1.134,0,.796,.266,.412);
    box(iron,-.513,1.273,0,.749,.023,.367);
    box(0x824939,-.513,1.403,-.244,.799,.32,.045,-.32);
    for(const x of [-.782,-.244])box(brass,x,1.224,.214,.062,.092,.016);
    for(let i=0;i<4;i++)box(i%2?steel:plank[1],-.52,1.299,i*.081-.118,.56,.036,.045,0,.11*i);
    tube(0x59614c,.127,1.209,-.149,.088,.418,.088);
    tube(0xbeb5a2,.127,1.436,-.149,.09,.068,.09);
    tube(yellow,.61,1.029,.092,.255,.053,.255);
    out.push(P(LATHE('yardHat',[[0,0],[.216,0],[.206,.127],[.153,.209],[.066,.24],[0,.24]],12),0xd69b36,.61,1.053,.041,1,1,1));
    box(iron,.61,1.164,.258,.125,.111,.077);
    beam(plank[1],-.53,.024,.655,.122,1.22,.478,.062);
    beam(steel,-.215,1.366,.46,.412,1.044,.498,.084);
    beam(steel,.412,1.044,.498,.538,.886,.517,.055);
  }
  return out;
}

// A compressed roll with ragged shoulders, spiral cut ends and straw caught in the twine.
function prairieBale(v){
  const b=new Builder(), V=THREE.Vector3, r=mrng(741+v*171), tau=2*Math.PI;
  const [body,end,twine]=HAY.looks[v], tint=(hex,f)=>new THREE.Color(hex).multiplyScalar(f).toArray();
  const height=[.742,.71,.638][v], squash=v===2?.82:.94;
  const point=(x,a,k=1)=>new V(x,Math.max(0,height*(1+k*Math.cos(a)/squash)),.764*k*Math.sin(a));
  const dir=a=>new V(0,Math.cos(a),Math.sin(a));
  const n=20, rings=[-.703,-.626,-.21,.22,.626,.703].map((x,j)=>
    Array.from({length:n},(_,i)=>point(x+(r()-.5)*.043,tau*i/n,(j===0||j===5?.937:.989)+r()*.036)));
  for(let i=0;i<n;i++){
    const k=(i+1)%n;
    for(let j=0;j<5;j++)b.quad(rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i],
      tint(body,(j===0||j===4?.76:.86)+r()*.23),dir(tau*(i+.5)/n));
    for(const side of [-1,1]){
      const rim=rings[side<0?0:5],normal=new V(side,0,0);
      b.tri(rim[i],rim[k],point(.714*side,0,0),tint(end,.89+r()*.19),normal);
    }
  }
  for(const side of [-1,1]){
    let last;
    for(let j=0;j<=88;j++){
      const a=j*.318+side, k=.025+.0098*j;
      const pair=[point(side*.729,a,k),point(side*.729,a,k+.021+r()*.029)];
      if(last)b.quad(...last,pair[1],pair[0],tint(end,.53+r()*.28),new V(side,0,0));
      last=pair;
    }
  }
  for(const x of (v===2?[-.451,.24]:[-.462,-.042,.452])){
    for(let i=0;i<n;i++){
      const band=j=>point(x+.017*Math.sin(2*tau*j/n+x),tau*j/n,1.025);
      const a=band(i),d=band(i+1),w=new V(.028,0,0);
      b.quad(a,d,d.clone().add(w),a.clone().add(w),tint(twine,.82),dir(tau*(i+.5)/n));
    }
  }
  for(let i=0;i<175;i++){
    const a=r()*tau,x=r()*1.23-.615,side=x>0?1:-1;
    const p=point(x,a,1.009),q=point(x+.014,a+.011,1.018);
    const tip=point(x+side*(.067+r()*.128),a+.13*r(),1.012+r()*.049);
    const col=tint(body,.61+r()*.91);
    b.tri(p,q,tip,col); b.tri(q,p,tip,col);
  }
  return b.geometry();
}

// Open rib arcs taper away from the paired joints on the backbone.
function rangeRibs(v){
  const b=new Builder(), V=THREE.Vector3, r=mrng(731+v*351), count=[10,8,6][v];
  const spine=t=>new V((t-.5)*1.33,.484+.135*Math.sin(t*Math.PI),.068*Math.sin(4*t));
  tube(b,[0,.25,.5,.75,1].map(spine),{sides:6,radius:t=>.066-.019*t,tone:()=>.73});
  for(let i=0;i<count;i++){
    const t=i/(count-1),p=spine(t),w=.284+.177*Math.sin(2.7*t);
    tube(b,[p.clone().add(new V(-.052,0,0)),p.clone().add(new V(.052,0,0))],{sides:6,radius:()=>.083-.021*t,tone:()=>.96});
    tube(b,[p,p.clone().add(new V(.061,.161-.09*t,0))],{sides:4,radius:u=>.043-.022*u,tone:()=>.82});
    for(const s of [-1,1]){
      const short=i!==0&&i!==count-1&&r()<.13+v*.15;
      const path=[p];
      for(let j=1;j<=(short?2+Math.floor(r()*2):5);j++){
        const a=j*Math.PI/10;
        path.push(new V(p.x+(.07+t*.117)*(1-Math.cos(a)),p.y*Math.cos(a)+.029*Math.sin(a),p.z+s*w*Math.sin(a)*(1+.23*Math.cos(a))));
      }
      tube(b,path,{sides:4,radius:u=>.041-.021*u,tone:u=>.82+.18*u,capTone:.57});
    }
  }
  const g=b.geometry();g.computeBoundingBox();return g.translate(0,-g.boundingBox.min.y,0);
}

function roundStockTank(){
  const radius=pick([1.55,1.87,2.12]),water=rr(.4,.62),wear=rand(),aged=wear<.48, heavy=wear<.21;
  const metal=heavy?0x84715d:aged?0x89877a:0x9d9f96,edge=heavy?0x916947:aged?0xaba592:0xb6b8ac;
  const parts=[],ring=(y,t,c)=>{
    const id=shape('tankLip'+t,()=>new THREE.TorusGeometry(1,t,5,32).toNonIndexed());
    parts.push(P(id,c,0,y,0,radius,radius,radius,Math.PI/2));
  };
  const shell=shape('stockTankShell',()=>{
    const profile=[[1,0],[1,.69],[.981,.69],[.981,0],[1,0]].map(([r,y])=>new THREE.Vector2(r,y));
    return new THREE.LatheGeometry(profile,32).toNonIndexed();
  });
  parts.push(P(shell,metal,0,0,0,radius,1,radius));
  ring(.035,.021,0x615b4e);ring(.69,.019,edge);
  for(const y of [.16,.3,.44,.58])ring(y,.009,metal);
  parts.push(P(shape('stockWater',()=>new THREE.CylinderGeometry(1,1,1,32).toNonIndexed()),pick([0x50625a,0x495d58,0x596754]),0,water-.025,0,radius*.981,.05,radius*.981));
  for(let i=0;i<6;i++){
    const z=rr(-.68,.68)*radius;
    parts.push(P('box',0x708077,rr(-.42,.42)*radius,water+.002,z,rr(.09,.38),.004,.016));
  }
  // Build each patch directly on a flat facet of the rolled sheet.
  if(aged){
    const step=Math.PI/16, half=radius*Math.sin(step/2);
    for(let i=0;i<(heavy?16:8);i++){
      const face=Math.floor(rand()*32), base=heavy&&rand()<.67;
      const start=base?.052:pick([.3,.44,.58,.677]);
      const reach=rr(.06,heavy?.36:.22);
      for(let j=-3;j<=3;j++){
        const a=(face+.5+Math.floor((j+2)/5))*step;
        const u=((j+7)%5-2)*half*.4, r=radius*Math.cos(step/2)+.003+i*.00032;
        const h=Math.min(base?.56:start-.042,reach*rr(.33,1.15)*(1-.2*Math.abs(j)));
        parts.push(P('box',pick([0x78462e,0x975b37,0x704937,0x996540]),
          Math.sin(a)*r+Math.cos(a)*u,start+(base?1:-1)*h/2,Math.cos(a)*r-Math.sin(a)*u,half*.41,h,.005,0,a));
      }
    }
  }
  // Crimped vertical seam, bolts, and irregular oxide runs beneath the ribs.
  parts.push(P('box',0x716f62,0,.35,radius,.062,.64,.018));
  for(const y of [.1,.24,.39,.54,.64])parts.push(P('ico',edge,0,y,radius+.014,.017,.017,.012));
  for(let i=0;i<(aged?14:4);i++){
    const a=Math.floor(rand()*32)*Math.PI/16+Math.PI/32,h=rr(.03,.15);
    parts.push(P('box',pick([0x84573c,0x735642,0x956c4d]),Math.sin(a)*radius*.996,pick([.16,.44,.68])-h/2,Math.cos(a)*radius*.996,rr(.018,.072),h,.008,0,a));
  }
  parts.push(P('box',0x69665b,0,.635,-radius+.13,.29,.135,.32));
  parts.push(P('cyl8',0x695843,0,.38,-radius-.065,.038,.76,.038));
  parts.push(P('cyl8',0x807668,0,.75,-radius+.055,.038,.29,.038,Math.PI/2));
  return parts;
}
function stockTrough(v,wood){
  const parts=[],iron=0x4a4135,metal=0x89877c,water=[0x556456,0x546967,0x626447][v];
  const box=(...a)=>parts.push(P('box',...a)), pipe=(...a)=>parts.push(P('cyl8',...a));
  const top=[.754,.716,.932][v], level=top-[.113,.096,.224][v], r=mrng(381+v);
  if(v===1){
    // Rolled zinc tank with an oval plan, embossed ribs and a mineral line.
    const shapeAt=(radius,y,h,c)=>{
      const end=Array.from({length:11},(_,j)=>[.81+radius*Math.sin(j*Math.PI/10),-radius*Math.cos(j*Math.PI/10)]);
      parts.push(P(PRISM('stock'+radius,[...end,...end.map(([x,z])=>[-x,-z])]),c,0,y,0,1,1,h,-Math.PI/2));
    };
    shapeAt(.464,.025,.05,iron);
    shapeAt(.453,level-.012,.024,water);
    for(const s of [-1,1]){
      for(const [rad,y,h,c,wall] of [[.48,.365,.69,metal,.037],[.497,.081,.046,iron,.065],[.492,.243,.032,0x716e63,.04],[.492,.451,.032,0x767168,.04],[.501,.705,.055,0xaaa797,.066],[.445,.647,.032,0xa6a090,.012]]){
        parts.push(P(SECTOR(1-wall/rad,-Math.PI/2,Math.PI/2,10),c,s*.81,y,0,rad,rad,h,-s*Math.PI/2,s>0?0:Math.PI,0));
        box(c,0,y,s*(rad-wall/2),1.627,h,wall);
      }
      for(const x of [-.787,.787]){
        box(0x736756,x,.39,s*.486,.049,.578,.018);
        for(let j=0;j<4;j++)box(iron,x,.146+j*.154,s*.505,.024,.026,.016);
      }
    }
  }else{
    const bottom=top-.545,base=v===2?0x807562:wood;
    for(const x of [-.845,.845]){
      for(const s of [-1,1])box(shade(base,.71),x,bottom/2+.016,s*.316,.158,bottom+.008,.173,s*-.14);
      box(iron,x,bottom,0,.182,.096,1.025);
    }
    box(shade(base,.65),0,bottom+.031,0,2.46,.063,.88);
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const y=bottom+.09+.18*j, c=shade(base,[.74,.95,1.04][j]);
        box(c,0,y,s*.433,2.423,.179,.085);
        box(shade(c,.93),s*1.243,y,0,.082,.179,.96);
        for(let k=0;k<7;k++)box(shade(c,.46+r()*.81),r()*2-.99,y+r()*.113-.056,s*.477,.093+r()*.32,.009+r()*.012,.006);
      }
      box(shade(base,1.09),0,top+.017,s*.429,2.583,.068,.119);
      box(base,1.232*s,top+.017,0,.122,.068,.746);
      for(const x of [-1.065,-.44,.44,1.065]){
        box(iron,x,bottom+.276,s*.492,.068,.566,.031);
        for(let j=0;j<3;j++)box(0x958268,x,bottom+.091+.18*j,s*.514,.034,.032,.018);
      }
    }
    box(water,0,level-.014,0,2.416,.028,.793);
  }
  // Ballcock, standpipe, shutoff and small reflected ripples.
  pipe(iron,1.39,(top+.19)/2,0,.038,top+.19,.038);
  pipe(0x775842,1.39,.268,0,.061,.14,.061);
  pipe(iron,1.169,top+.174,0,.041,.506,.041,0,0,Math.PI/2);
  pipe(iron,.949,top+.095,0,.042,.18,.042);
  box(0x884934,1.39,top+.24,0,.068,.041,.237);
  parts.push(strut(0x826a41,.949,top+.054,0,.558,level+.047,.097,.021),P('ico',0x957340,.558,level+.03,.097,.115,.089,.098));
  for(let j=0;j<7;j++)box(shade(water,1.21+r()*.33),r()*1.4-.85,level+.003,r()*.55-.275,.073+r()*.234,.005,.012+r()*.011);
  return parts;
}

// Shallow, hard-chine fishing skiff. Stations run from transom to stem.
function beachSkiff(){
  const paint=pick([0x537779,0xa24c39,0x566979,0x748360]),oak=0x946940,ivory=0xd7c8a3;
  const stations=[[-1.61,.52,.5],[-1.1,.63,.48],[-.35,.68,.47],[.4,.64,.5],[.97,.48,.57],[1.43,.22,.69],[1.7,.025,.77]];
  const parts=[],v=(x,y,z)=>new THREE.Vector3(x,y,z);
  // Build separate bands for the antifouling paint, topsides, sheer stripe and inwale.
  const section=([z,w,h],s,t)=>v(s*w*(.62+.38*t),.065+(.14*Math.max(0,z-1))+(h-.065-.14*Math.max(0,z-1))*t,z);
  for(const [lo,hi,c] of [[0,.26,0x393937],[.26,.8,paint],[.8,.94,ivory],[.94,1,oak]]){
    const key=shape('skiff'+lo,()=>{
      const b=new Builder();
      for(const s of [-1,1])for(let i=1;i<stations.length;i++){
        const a=stations[i-1],d=stations[i],A=section(a,s,lo),B=section(d,s,lo),C=section(d,s,hi),D=section(a,s,hi);
        const inner=p=>v(p.x*.91,p.y,p.z);
        b.quad(A,B,C,D,i%2?.94:1,v(s,0,0));
        b.quad(inner(A),inner(B),inner(C),inner(D),.73,v(-s,0,0));
        if(hi===1)b.quad(D,C,inner(C),inner(D),1.2,v(0,1,0));
        if(!lo){
          const p=v(0,.018+Math.max(0,a[0]-1)*.2,a[0]),q=v(0,.018+Math.max(0,d[0]-1)*.2,d[0]);
          b.quad(A,B,q,p,.7,v(0,-1,0));
          b.quad(inner(A),inner(B),q,p,.94,v(0,1,0));
        }
      }
      for(const a of [stations[0],stations.at(-1)]){
        const n=v(0,0,Math.sign(a[0])),p=[section(a,-1,lo),section(a,1,lo),section(a,1,hi),section(a,-1,hi)];
        b.quad(...p,1,n); b.quad(...p,.74,n.clone().negate());
      }
      return b.geometry();
    });
    parts.push(P(key,c,0,0,0,1,1,1));
  }
  // Bound each board by the narrowest point under its footprint.
  const clearance=(z,y)=>{
    const i=stations.findIndex(p=>p[0]>=z),a=stations[i-1],b=stations[i];
    const f=(z-a[0])/(b[0]-a[0]), t=(y-.065)/(Math.max(a[2],b[2])-.065);
    return .90*(a[1]+f*(b[1]-a[1]))*(.62+.38*t);
  };
  for(let i=-3;i<=3;i++){
    const x=i*.093, edge=Math.abs(x)+.046;
    let stern=-1.55,bow=1;
    while(clearance(stern,.078)<edge)stern+=.025;
    while(clearance(bow,.078)<edge)bow-=.025;
    parts.push(P('box',shade(oak,i%2?.82:1),x,.1,(stern+bow)/2,.088,.044,bow-stern));
  }
  for(const [z,y] of [[-1.17,.35],[-.13,.35],[.85,.415]]){
    for(const s of [-1,1]){
      const at=z+s*.084,half=Math.min(clearance(at-.079,y-.028),clearance(at+.079,y-.028));
      parts.push(P('box',oak,0,y,at,2*half,.055,.158),
        P('box',0x644731,s*.219,(y+.122)/2,z,.056,y-.122,.18));
    }
  }
  for(const s of [-1,1]){
    parts.push(rod('cyl8',0xb89662,v(s*.31,.41,-1.16),v(s*.14,.49,1.12),.024),
      P('box',ivory,s*.157,.484,.96,.135,.034,.46,-.034,-s*.074),P('box',paint,s*.145,.493,1.12,.14,.039,.046));
  }
  parts.push(P('box',oak,0,.5,-1.6,1.05,.06,.073),P('box',oak,0,.49,1.685,.059,.586,.053),
    P('box',0xa04c35,0,.22,-.66,.36,.2,.29),P('box',ivory,0,.334,-.66,.38,.05,.31));
  return parts;
}

// Four tapered legs with independent braced bays, shared by the field equipment.
function fieldFrame(levels,steel,thickness){
  const p=[],corners=[[1,1],[-1,1],[-1,-1],[1,-1]];
  for(let i=1;i<levels.length;i++){
    const [y,r]=levels[i-1],[Y,R]=levels[i];
    for(let j=0;j<4;j++){
      const [x,z]=corners[j],[u,w]=corners[(j+1)%4];
      p.push(strut(steel,x*r,y,z*r,x*R,Y,z*R,thickness),
        strut(shade(steel,.74),x*R,Y,z*R,u*R,Y,w*R,thickness*.68),
        strut(shade(steel,.88),x*r,y,z*r,u*R,Y,w*R,thickness*.43),
        strut(steel,u*r,y,w*r,x*R,Y,z*R,thickness*.43));
    }
  }
  return p;
}

// Split selected long steel members at the edges of a corrosion patch.
// Keep the original orientation and endpoints so the tower stays joined.
function weatherSteel(parts,wear){
  const result=[];
  for(const part of parts){
    if(part.geo!=='box'||part.pivot){result.push(part);continue}
    const {x,y,z}=part.scale,axis=x>=y&&x>=z?'x':y>=z?'y':'z',length=part.scale[axis];
    part.color.multiplyScalar(.78+.35*wear());
    if(length<.6||wear()>.5){result.push(part);continue}
    const a=wear()**2*.67,b=Math.min(1,a+.08+.29*wear());
    const rust=new THREE.Color(wear()<.55?0x754832:0x593c2d);
    for(const [start,end,color] of [[0,a,part.color],[a,b,rust],[b,1,part.color]]){
      if(end-start<.001)continue;
      const offset=new THREE.Vector3();
      offset[axis]=length*((start+end)/2-.5);
      const scale=part.scale.clone();
      scale[axis]*=end-start;
      result.push({...part,color,scale,pos:part.pos.clone().add(offset.applyQuaternion(part.quat))});
    }
  }
  return result;
}

function oilTower(){
  const h=rr(14.8,17.6),steel=pick([0x65574a,0x625044,0x54514a]),red=pick([0x824b36,0x794638,0x90633d]),dark=0x363633,rail=0x9e8053;
  const wear=seeded(Math.floor(h*100003));
  const p=fieldFrame([[1,2.07],[4.1,1.72],[7,1.39],[10,1.06],[12.35,.79],[h,.52]],steel,.168);
  const box=(c,...args)=>p.push(P('box',c,...args));
  for(const x of [-1.93,1.93]){
    box(0x837b6b,x,.16,0,.82,.32,5);
    box(dark,x,.57,0,.49,.55,4.84);
    for(const z of [-2,2])box(red,x,1.19,z,.48,.48,.48);
  }
  box(steel,0,.92,0,4.95,.24,4.93);
  // Cantilevered monkey board and crown catwalk.
  for(const [y,w,z,d] of [[10,3.6,1.56,.93],[h,2.16,0,1.94],[1,4.9,-2.34,.18]]){
    box(red,0,y,z,w,.19,d);
    for(let j=0;j<7;j++){
      const width=.055+wear()*.23;
      box(wear()<.5?0x4b392e:0x997456,(wear()-.5)*(w-width),y+.05*wear(),z+d/2,width,.045+wear()*.081,.012);
    }
    for(let k=0;k<=4;k++)box(rail,w*(k/4-.5),y+.52,z+d/2,.058,1,.058);
    for(const a of [.55,1])box(rail,0,y+a,z+d/2,w,.054,.055);
    for(const s of [-1,1]){
      box(rail,s*w/2,y+.52,z-d/2,.06,1,.06);
      box(rail,s*w/2,y+1,z,.055,.055,d);
    }
  }
  for(const x of [-.32,.32])box(dark,x,5.5,-1.81,.075,9,.075);
  for(let k=0;k<26;k++)if(k!==7||wear()>.4)box(rail,0,1.3+k*.34,-1.81,.68,.046,.06);
  for(const y of [4.1,7,10]){
    for(const x of [-.32,.32])box(steel,x,y,-1.43,.09,.1,.81);
  }
  for(const x of [-.46,0,.46])p.push(P('cyl16',dark,x,h+.54,0,.53,.25,.53,0,0,Math.PI/2));
  for(const x of [-.27,.27])box(dark,x,h-1.65,0,.036,3.42,.036);
  box(red,0,h-3.56,0,.79,.89,.55);
  for(let k=-1;k<=1;k++)box(rail,k*.21,h-3.56,.284,.094,.77,.025,0,0,-.22);
  p.push(P('cyl8',0x87847b,0,(h-3)/2,0,.106,h-5,.106),P('cyl8',red,0,1.63,0,.37,1.18,.37));
  for(const x of [-1.19,-.44])box(red,x,1.52,1.36,.11,.96,.86);
  p.push(P('cyl16',dark,-.815,1.55,1.36,.39,.75,.39,0,0,Math.PI/2));
  box(red,1.41,1.69,.16,.83,1.33,1.59);
  for(let i=0;i<6;i++)box(dark,1.41,1.43+i*.12,.963,.61,.053,.035);
  for(const s of [-1,1])p.push(strut(steel,s*1.07,10,2,s*1.23,8.4,1.23,.106));
  return weatherSteel(p,wear);
}

function pastureMill(){
  const iron=pick([0x655446,0x63594f,0x51473d]),tin=pick([0xa59a84,0x958875,0x928c7e]),rust=0x75422e;
  const wear=seeded((iron^tin)+1), missing=Math.floor(wear()*22);
  const p=fieldFrame([[0,1.13],[2.8,.88],[5.5,.61],[8,.38],[10,.24]],iron,.092);
  const hub=10.72,z=.94;
  for(const x of [-1.13,1.13])for(const a of [-1.13,1.13])p.push(P('box',0x877d6e,x,.11,a,.34,.22,.34));
  p.push(P('box',iron,0,10,0,1.43,.11,1.2),P('cyl8',iron,0,5.38,0,.056,10.76,.056),
    P('cyl8',iron,0,hub,.34,.23,1.43,.23,Math.PI/2));
  for(const s of [-1,1])p.push(strut(iron,0,hub,0,3.73,hub+s*.62,-1.69,.077));
  // Flared vane, folded from narrow vertical strips.
  for(let j=0;j<9;j++)p.push(P('box',j===8||j===1?rust:shade(tin,.63+.43*wear()),2.25+j*.182,hub,-1.02-j*.083,.204,.61+j*.091+.07*wear(),.065,0,.426));
  const wheel=part=>{part.pivot='wheel';p.push(part)};
  const at=(t,r)=>new THREE.Vector3(r*Math.cos(t),hub+r*Math.sin(t),z);
  const sail=(lo,hi)=>shape('millSail'+lo+':'+hi,()=>{
    const b=new Builder(),v=(x,y)=>new THREE.Vector3(x,y,y*.28);
    const left=f=>v(.98+1.3*f,-.085-.185*f),right=f=>v(1.01+1.32*f,.105+.185*f);
    const pts=[left(lo),left(hi),right(hi),right(lo)];
    b.quad(...pts,1);b.quad(...pts.reverse(),.81);return b.geometry();
  });
  for(let i=0;i<18;i++){
    const t=i*Math.PI/9;
    const base=shade(tin,.71+rand()*.39);
    if(i!==missing){
      const split=wear()<.35?.68:.89, tilt=(wear()-.5)*.25;
      const sheet=wear()<.16?0x80563d:base;
      const tip=wear()<.5?0x83563c:shade(sheet,.81);
      for(const [lo,hi,color] of [[0,split,sheet],[split,1,tip]]){
        const blade=P(sail(lo,hi),color,0,hub,z,1,1,1);
        blade.quat.setFromEuler(new THREE.Euler(tilt,0,t,'ZXY'));
        wheel(blade);
      }
    }
    for(const r of [1.04,2.03])wheel(rod('cyl8',iron,at(t,r),at(t+Math.PI/9,r),.026));
    if(i%3===0)wheel(rod('cyl8',iron,at(t,0),at(t,2.05),.043));
  }
  wheel(P('cyl16',rust,0,hub,z,.32,.42,.32,Math.PI/2));
  wheel(P('cyl8',iron,0,hub,z+.23,.14,.12,.14,Math.PI/2));
  return weatherSteel(p,wear);
}
function turnMill(u,dt){
  u.millTime=(u.millTime||0)+dt;
  u.pivots.wheel.rotation.z-=dt*(.76+.22*Math.sin(.65*u.millTime+(u.ph||0)));
}

// Loose props use real-world dimensions. Soft goods share a rounded, slightly crowned shell.
function salvage(id,variant){
  const p=[], H=Math.PI/2, tau=2*Math.PI, steel=0x837e71, dark=0x302d29, rust=0x80452d, cream=0xd1c6ab, walnut=0x654532;
  const add=(...a)=>p.push(P(...a)), box=(...a)=>add('box',...a), pin=(...a)=>add('cyl12',...a);
  const bar=(c,a,b,r)=>p.push(rod('cyl8',c,new THREE.Vector3(...a),new THREE.Vector3(...b),r));
  const pad=(c,x,y,z,w,h,d,r,rx=0,ry=0,rz=0)=>{
    const key=shape('pad'+[w,h,d,r].join('/'),()=>{
      const g=new THREE.BoxGeometry(w,h,d,4,4,4),a=g.attributes.position,v=new THREE.Vector3();
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        const q=v.clone();
        for(const k of ['x','y','z']){
          const half={x:w/2,y:h/2,z:d/2}[k];
          if(Math.abs(q[k])>half*.9)q[k]=Math.sign(q[k])*(half-r);
          else q[k]*=(half-r)/half*1.7;
        }
        const delta=v.clone().sub(q);
        for(const k of ['x','y','z'])if(Math.abs(v[k])<.9*({x:w,y:h,z:d}[k]/2))delta[k]=0;
        q.add(delta.normalize().multiplyScalar(r));
        a.setXYZ(i,q.x,q.y,q.z);
      }
      g.computeVertexNormals();return g.toNonIndexed();
    });
    add(key,c,x,y,z,1,1,1,rx,ry,rz);
  };
  const feet=(x,z,h)=>{for(const s of [-1,1])for(const t of [-1,1])box(dark,x*s,h/2,z*t,.065,h,.065)};
  if(id==='bike'){
    const enamel=pick([0x795046,0x476260,0x8c6946]),rim=0x988d76;
    for(const s of [-1,1]){
      const x=.563*s;
      add(RING(.88,24),dark,x,.333,0,.333,.333,.056);
      add(RING(.935,24),rim,x,.333,0,.295,.295,.04);
      pin(rust,x,.333,0,.047,.14,.047,H);
      for(let i=0;i<14;i++){
        const a=i*tau/14;
        bar(i%4?steel:rust,[x,.333,i%2?.038:-.038],[x+.281*Math.cos(a),.333+.281*Math.sin(a),0],.005);
      }
      add(SECTOR(.95,.48,2.95,14),s<0?rust:enamel,x,.333,0,.374,.374,.076);
      bar(enamel,[-.563,.333,s*.063],[-.07,.295,s*.064],.016);
      bar(rust,[-.563,.333,s*.063],[-.203,.77,s*.027],.014);
      bar(enamel,[.563,.333,s*.06],[.39,.695,s*.034],.021);
      bar(steel,[.32,1,0],[.295,1.055,s*.245],.017);
      bar(dark,[.295,1.055,s*.245],[.17,1.046,s*.263],.025);
      bar(steel,[-.07,.295,s*.091],[-.07+s*.132,.295+s*.071,s*.091],.014);
      box(dark,-.07+s*.132,.295+s*.071,s*.146,.09,.029,.109);
      bar(dark,[-.563,.333+s*.047,.077],[-.07,.295+s*.109,.077],.008);
    }
    bar(enamel,[-.07,.295,0],[-.226,.836,0],.029);
    bar(enamel,[-.07,.295,0],[.39,.694,0],.03);
    bar(rust,[-.2,.753,0],[.355,.81,0],.024);
    bar(steel,[.39,.68,0],[.32,1,0],.025);
    bar(steel,[-.226,.836,0],[-.25,.94,0],.02);
    pad(0x473327,-.226,.948,0,.271,.074,.154,.032,0,0,-.046);
    add(RING(.76,16),rust,-.07,.295,.077,.118,.118,.023);
    pin(steel,-.07,.295,0,.04,.203,.04,H);
    box(walnut,-.579,.755,0,.407,.03,.205);
    for(const s of [-1,1])bar(rust,[-.563,.333,s*.067],[-.72,.75,s*.086],.011);
  }
  if(id==='cart'){
    const red=0x954332,wire=0x8e8778;
    for(const s of [-1,1]){
      bar(steel,[-.47,.21,s*.268],[.53,.21,s*.218],.025);
      bar(rust,[-.46,.2,s*.268],[-.648,1.029,s*.303],.023);
      bar(steel,[-.46,.2,s*.268],[.39,.48,s*.237],.019);
      for(const t of [-1,1]){
        const x=t*.438,z=s*(t>0?.214:.262);
        pin(dark,x,.087,z,.087,.052,.087,H);
        pin(steel,x,.087,z,.039,.065,.039,H);
        for(const side of [-1,1])bar(steel,[x,.087,z+side*.034],[x+.035,.2,z+side*.034],.013);
      }
      for(let j=0;j<5;j++){
        const f=j/4,y=.47+.48*f,z=s*(.235+.065*f);
        bar(j===1?rust:wire,[-.447-.103*f,y,z],[.427+.149*f,y,z],j===4?.018:.009);
        for(const x of [-.447-.103*f,.427+.149*f])if(s===1)bar(wire,[x,y,-z],[x,y,z],.009);
      }
      for(let j=0;j<=10;j++){
        const f=j/10;
        bar((j+s)%4?wire:rust,[-.447+.874*f,.47,s*.235],[-.55+1.126*f,.95,s*.3],.009);
        if(s===1)bar(steel,[-.447+.874*f,.47,-.235],[-.447+.874*f,.47,.235],.009);
      }
      for(let i=-3;i<=3;i++)bar(wire,[s>0?.427:-.447,.47,i*.055],[s>0?.576:-.55,.95,i*.07],.009);
      bar(red,[-.55,.95,s*.3],[-.648,1.029,s*.303],.023);
      bar(steel,[-.25,.728,s*.203],[-.18,.947,s*.22],.015);
      bar(steel,[s*.44,.21,-.25],[s*.44,.21,.25],.021);
    }
    bar(red,[-.648,1.029,-.32],[-.648,1.029,.32],.032);
    box(red,-.377,.73,0,.269,.036,.428);
    box(red,-.195,.881,0,.029,.104,.437,0,0,-.25);
  }
  if(id==='tv'){
    const V=[0x71513b,0x554438],veneer=variant===undefined?pick(V):V[variant];
    feet(.315,.183,.102);
    pad(veneer,0,.379,0,.86,.584,.494,.039);
    pad(dark,-.07,.38,-.27,.586,.413,.21,.09);
    box(0x292624,0,.374,.251,.811,.527,.029);
    pad(steel,-.083,.378,.275,.608,.481,.068,.031);
    pad(0x1f2221,-.083,.378,.294,.581,.455,.079,.039);
    pad(0x445152,-.083,.378,.313,.549,.414,.122,.06);
    for(const y of [.537,.416]){
      pin(steel,.307,y,.282,.053,.048,.053,H);
      pin(dark,.307,y,.308,.041,.015,.041,H);
      box(cream,.307,y,.318,.009,.059,.006,0,0,y*13);
    }
    for(let i=0;i<7;i++)box(walnut,.303,.172+i*.024,.269,.139,.011,.014);
    for(let i=0;i<10;i++)box(dark,0,.673,-.184+i*.015,.42,.006,.008);
    pin(dark,0,.69,-.131,.075,.052,.075);
    for(const s of [-1,1])bar(steel,[0,.69,-.131],[s*.276,1.17+s*.055,-.16],.008);
  }
  if(id==='sofa'){
    const cloth=pick([0x85704c,0x66705b,0x88574a,0x70615e]),seam=shade(cloth,.54);
    feet(.87,.359,.134);
    pad(seam,0,.219,0,2.08,.236,.891,.073);
    pad(cloth,0,.568,-.352,2.04,.814,.26,.11,-.118);
    for(const s of [-1,1]){
      pad(cloth,s*.923,.436,.062,.284,.53,.942,.119);
      pad(shade(cloth,1.15),s*.923,.658,.076,.32,.212,.964,.101);
      pin(seam,s*.923,.656,.551,.071,.013,.071,H);
    }
    for(let j=-1;j<=1;j++){
      const x=.515*j,c=shade(cloth,1+j*.089);
      pad(seam,x,.39,.152,.517,.166,.712,.063);
      pad(c,x,.416,.16,.51,.178,.72,.077,0,.012*j);
      pad(c,x,.725,-.165,.513,.49,.242,.106,-.171,.027*j);
      for(const s of [-1,1]){
        pin(seam,x+.118*s,.713,-.037,.023,.022,.023,H);
        box(seam,x+s*.173,.511,.178,.016,.004,.565);
      }
    }
    pad(0x9e8058,-.582,.643,.1,.403,.379,.159,.072,-.38,.28,.17);
  }
  if(id==='bed'){
    const Q=[0x697986,0x915d49,0x717556],quilt=variant===undefined?pick(Q):Q[variant];
    for(const s of [-1,1]){
      box(walnut,s*.68,.278,0,.08,.213,2.08);
      for(const t of [-1,1]){
        const h=t<0?.984:.594;
        box(walnut,s*.68,h/2,t*1.04,.091,h,.095);
        pin(0x906f49,s*.68,h,t*1.04,.063,.057,.063);
      }
      box(walnut,0,s<0?.861:.48,s*1.04,1.4,.113,.095);
      box(walnut,0,.243,s*1.04,1.4,.123,.092);
      for(let j=-4;j<=4;j++)box(0x825a39,j*.139,s<0?.55:.368,s*1.04,.085,s<0?.56:.16,.058);
    }
    pad(cream,0,.42,0,1.32,.264,2,.089);
    for(const s of [-1,1])pad(0xe2d5b9,s*.311,.635,-.713,.594,.199,.408,.092,.119,s*.074);
    pad(quilt,.008,.558,.246,1.462,.135,1.475,.066);
    for(const s of [-1,1])pad(quilt,s*.708,.439,.24,.084,.317+s*.043,1.445,.04);
    pad(shade(quilt,1.31),0,.641,-.337,1.451,.093,.29,.045,.03,.028);
    for(const z of [.494,.563,.77])box(cream,0,.627,z,1.357,.007,.026);
  }
  if(id==='fridge'){
    const enamel=pick([0xcac3a8,0xb6a47b,0x89937a]);
    box(dark,0,.085,0,.731,.17,.669);
    pad(enamel,0,.947,-.047,.806,1.69,.675,.042);
    box(dark,0,.963,.305,.784,1.637,.04);
    for(const [y,h] of [[.686,1.056],[1.505,.531]]){
      pad(enamel,0,y,.371,.799,h,.138,.048);
      const cy=y<1?1.011:1.407;
      for(const d of [-1,1])box(steel,-.302,cy+d*.117,.466,.047,.04,.091);
      box(walnut,-.302,cy,.511,.042,.279,.044);
      for(const d of [-1,1])box(steel,.392,y+d*h*.39,.336,.039,.064,.058);
    }
    box(steel,.218,1.635,.445,.219,.05,.013);
    box(0x81523b,.218,1.635,.454,.171,.024,.007);
    for(let i=0;i<4;i++)box(steel,0,.041+i*.026,.34,.682,.009,.018);
    for(let i=0;i<10;i++)box(i%3?rust:walnut,.32*Math.sin(i*16),.18+.013*(i%4),.439,.024+.008*(i%5),.019,.005);
    for(let j=0;j<12;j++)box(dark,0,.273+j*.107,-.393,.62,.021,.026);
    for(const s of [-1,1])box(dark,s*.303,.863,-.393,.027,1.231,.034);
  }
  if(id==='microwave'){
    feet(.239,.153,.039);
    pad(cream,0,.198,0,.612,.328,.433,.019);
    box(dark,0,.2,.222,.584,.285,.031);
    pad(0x80644d,-.066,.201,.241,.448,.275,.035,.013);
    pad(0x232728,-.081,.203,.258,.369,.209,.024,.011);
    for(let i=0;i<10;i++)box(0x394040,-.081,.124+i*.017,.271,.321,.004,.002);
    box(cream,.132,.203,.278,.022,.218,.042);
    box(0x456256,.223,.294,.241,.105,.046,.009);
    for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)box(i===3&&j===1?rust:steel,.222+j*.033,.143+i*.034,.242,.026,.023,.01);
    box(cream,.223,.093,.244,.099,.038,.017);
    for(let i=0;i<8;i++)box(0x615d51,.307,.224,-.149+i*.027,.005,.138,.011);
  }
  if(id==='tire'){
    const profile=[[.331,0],[.47,0],[.543,.034],[.576,.079],[.576,.281],[.543,.326],[.47,.36],[.331,.36],[.331,0]];
    add(LATHE('salvageRubber',profile,28),0x302e2b,0,0,0,1,1,1);
    for(let i=0;i<28;i++)for(const s of [-1,1]){
      const a=(i+.14*s)*tau/28;
      box(i%5?0x393632:0x322f2a,.58*Math.sin(a),.18+s*.055,.58*Math.cos(a),.105,.095,.032,0,a,s*.21);
    }
    add(LATHE('steelDish',[[.069,.084],[.29,.085],[.329,.017],[.34,.019],[.34,.339],[.306,.34],[.274,.212],[.178,.209],[.13,.251],[.069,.251],[.069,.084]],24),0x7b4a32,0,0,0,1,1,1);
    for(const s of [-1,1])add(RING(.963,28),0x514c41,0,.18+s*.18,0,.424,.424,.004,H);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      pin(dark,.223*Math.sin(a),.213,.223*Math.cos(a),.044,.012,.044);
      pin(steel,.099*Math.sin(a),.255,.099*Math.cos(a),.015,.02,.015);
    }
  }
  if(id==='engine'){
    const paint=0x8c492e;
    pad(0x493f36,0,.091,0,.537,.182,.692,.044);
    box(dark,0,.183,0,.59,.044,.746);
    box(paint,0,.317,0,.488,.26,.734);
    for(const s of [-1,1]){
      box(paint,s*.229,.459,0,.276,.317,.733,0,0,-s*.53);
      box(dark,s*.282,.57,0,.289,.057,.777,0,0,-s*.53);
      pad(0x78746a,s*.323,.635,0,.252,.123,.758,.053,0,0,-s*.53);
      for(let i=-1;i<=1;i++)box(steel,s*(.36+.048*i),.702-.028*i,0,.022,.022,.65,0,0,-s*.53);
      for(let i=0;i<4;i++){
        const z=-.275+i*.18;
        bar(rust,[s*.341,.483,z],[s*.475,.341,z*.68],.045);
        bar(dark,[s*.154,.591,z],[s*.052,.705,z*.453],.013);
        pin(cream,s*.154,.601,z,.021,.056,.021);
      }
      bar(rust,[s*.475,.341,.21],[s*.475,.341,-.412],.054);
    }
    pin(dark,0,.642,0,.125,.211,.125);
    pin(steel,0,.781,0,.226,.068,.226);
    pin(0x504b42,0,.821,0,.203,.023,.203);
    pin(steel,0,.843,0,.04,.026,.04);
    for(const [x,y,r] of [[0,.237,.135],[0,.505,.084],[-.257,.401,.086]]){
      pin(dark,x,y,.414,r,.153,r,H);
      pin(steel,x,y,.495,r*.69,.018,r*.69,H);
      pin(rust,x,y,.511,r*.29,.029,r*.29,H);
    }
    pin(0x777166,0,.328,-.412,.244,.141,.244,H);
    pin(dark,0,.328,-.49,.18,.019,.18,H);
  }
  if(id==='icebox'){
    const look=variant??LOOKS.icebox++%2,c=look?0xbdbcae:0xd6ccaf,blue=look?0x405f71:0x3d6077;
    feet(.532,.281,.11);
    pad(c,0,.676,0,1.304,1.189,.728,.036);
    box(blue,0,1.272,0,1.349,.057,.772);
    box(dark,0,.636,.364,1.215,.771,.038);
    for(const s of [-1,1]){
      pad(shade(c,.96),s*.302,.636,.392,.577,.727,.065,.031);
      for(const y of [.395,.87])box(steel,s*.583,y,.426,.091,.062,.042);
      box(dark,s*.082,.632,.433,.058,.237,.035);
      bar(steel,[s*.082,.55,.466],[s*.082,.71,.466],.017);
      for(const y of [.55,.71])box(steel,s*.082,y,.451,.037,.031,.044);
      for(let j=0;j<6;j++)box(0x60594b,s*.654,.225+j*.041,-.075,.011,.016,.343);
      for(let i=0;i<6;i++)box(i%2?rust:0x88634a,s*(.508-.028*i),.286+.022*Math.sin(i*3+s),.425,.031,.026+.021*Math.cos(i*4),.007);
    }
    for(let i=0;i<4;i++)box(dark,0,.124+.03*i,.367,1.145,.014,.012);
    for(const [i,x] of [-.302,0,.302].entries()){
      box(blue,x-(i?.084:0),1.14,.375,.053,.203,.017);
      for(const s of [-1,1])box(blue,x,1.14+s*.079,.376,.213,.045,.018);
      if(i===2)box(blue,x-.02,1.14,.376,.15,.04,.018);
    }
    for(const s of [-1,1])for(let i=0;i<3;i++)box(blue,s*.511,1.143,.375,.148,.019,.018,0,0,i*Math.PI/3);
  }
  if(id==='buoy'){
    const c=pick([0xa74932,0xc58e3e]);
    add(LATHE('harborFloat',[[0,0],[.26,0],[.437,.19],[.487,.278],[.487,.478],[.39,.602],[0,.602]],16),c,0,0,0,1,1,1);
    pin(0x503931,0,.264,0,.498,.076,.498);
    pin(cream,0,.422,0,.489,.085,.489);
    pin(dark,0,.617,0,.405,.038,.405);
    for(let j=0;j<4;j++){
      const a=tau*j/4,at=(i,r,y)=>[Math.sin(i)*r,y,Math.cos(i)*r];
      bar(c,at(a,.285,.627),at(a,.136,1.27),.032);
      bar(rust,at(a,.285,.627),at(a+H,.136,1.27),.015);
      bar(steel,at(a,.145,1.284),at(a,.145,1.568),.012);
      box(rust,.489*Math.sin(a+.411),.356,.489*Math.cos(a+.411),.046,.107,.008,0,a+.411);
    }
    pin(c,0,1.27,0,.214,.061,.214);
    pin(0xe6bc6d,0,1.431,0,.101,.244,.101);
    for(let i=0;i<4;i++)pin(0xf1d79b,0,1.361+i*.044,0,.106,.014,.106);
    pin(dark,0,1.575,0,.163,.046,.163);
    add(RING(.723,12),steel,0,1.676,0,.091,.091,.037);
    add(RING(.691,12),rust,0,-.07,0,.104,.104,.045);
  }
  return p;
}

// Cross sections run along x. Broad fractured faces for coal, soft gathered ends for burlap.
function freightShape(grain,v){
  return shape('freightLoad'+grain+v,()=>{
    const b=new Builder(),rnd=seeded(1033+v*943),N=grain?10:7;
    const profile=grain?[[-.49,.19],[-.4,.83],[-.27,.97],[-.2,1],[.19,1],[.26,.98],[.337,.87],[.408,.29],[.48,.46]]:
      [[-.48,.38],[-.32,.93],[.072,1],[.337,.79],[.478,.42]];
    const rings=profile.map(([x,r],j)=>Array.from({length:N},(_,i)=>{
      const a=2*Math.PI*i/N+.13*j, t=r*(grain?.97+.055*rnd():.75+.24*rnd());
      return new THREE.Vector3(x+(grain?.017:.06)*(rnd()-.5),.5+.49*t*Math.sin(a),.49*t*Math.cos(a));
    }));
    for(let i=0;i<N;i++){
      const k=(i+1)%N;
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],d=rings[j];
        const tone=grain?(j===3||j===5?.51:j===7?.35:.85+rnd()*.24):.49+rnd()*.98;
        b.quad(a[i],d[i],d[k],a[k],tone);
      }
      for(const j of [0,rings.length-1])b.tri(rings[j][i],rings[j][k],new THREE.Vector3(profile[j][0],.5,0),.69,new THREE.Vector3(j?1:-1,0,0));
    }
    return b.geometry();
  });
}
function looseCargo(grain){
  if(grain)return [P(freightShape(true,0),pick([0xb99b69,0xc9ae7c,0xa48b60]),0,0,0,.76,.393,.497),
    P('cyl8',0x745435,.311,.197,0,.078,.037,.078,0,0,Math.PI/2)];
  const s=rr(.8,1.2),yaw=rr(0,3),v=Math.floor(rr(0,3));
  return [P(freightShape(false,v),0x363538,0,0,0,.633*s,.42*s,.515*s,0,yaw)];
}

// Coyote faces +X. Diagonal pairs of paws swing together at a trot.
const coyoteJoints = { tail: [-.42,.59,0] };
for (const x of [-1,1]) for (const z of [-1,1])
  coyoteJoints[x+','+z] = [x*.32,.55,z*.092];

function coyoteParts() {
  return ['body', ...Object.keys(coyoteJoints)].map(name => {
    const geo = shape('coyote:' + name, () => coyoteGeometry(name));
    const part = P(geo, 0xffffff, 0, 0, 0, 1, 1, 1);
    if (name !== 'body') part.pivot = name;
    return part;
  });
}

// Bears carry their weight over a planted forepaw. The hind foot on each
// side lands just before the forefoot, with a longer reach when fleeing.
const bearJoints={};
for(const x of [-1,1]) for(const z of [-1,1])
  bearJoints[x+','+z]=[x<0?-.61:.418,.76,z*.231];

function bearParts({variant=0}={}) {
  return ['body',...Object.keys(bearJoints)].map(name=>{
    const geometry=shape('bear:'+variant+':'+name,()=>bearGeometry(name,variant));
    const part=P(geometry,0xffffff,0,0,0,1,1,1);
    if(name!=='body') part.pivot=name;
    return part;
  });
}
function poseBear(u,t,speed,dt){
  const phase=u.ph%1, a=phase*2*Math.PI;
  const moving=Math.min(1,speed/.76);
  u.run=(u.run??0)+(clamp((speed-1)/3,0,1)-(u.run??0))*(1-Math.exp(-6*dt));
  const body=u.pivots['1,1'].parent, run=u.run;
  // A short suspension after the rear push, followed by a heavy landing
  // on the forefeet. Let the shoulders and haunches take weight in turn.
  const bound=run*moving, flight=Math.cos(a-2.86);
  const bounce=-moving*(1-run)*.019*Math.sin(2*a)+bound*(.021+.061*flight);
  body.position.y+=bounce-(u.lastBounce??0);
  u.lastBounce=bounce;
  const sway=.054*Math.sin(a)*moving*(1-.68*run);
  const pitch=.087*bound*Math.sin(a+.28);
  const stretch=.052*bound*flight;
  const attr=body.geometry.attributes.position, base=u.bearRest??=attr.array.slice();
  const nod=.018*Math.sin(1.8*t)+moving*(1-run)*.034*Math.sin(2*a-.5)
    +bound*(.053*Math.sin(a-.54)-.085);
  for(let i=0;i<base.length;i+=3){
    const x=base[i], end=clamp(x/.54,-1,1);
    attr.array[i]=base[i]+stretch*end;
    attr.array[i+1]=base[i+1]+pitch*end+nod*clamp((x-.55)/.57,0,1)
      -.63*stretch*(1-end*end);
    attr.array[i+2]=base[i+2]+sway*(.3+x);
  }
  attr.needsUpdate=true;
  for(const hip of Object.values(u.pivots)){
    const hind=hip.position.x<0, left=hip.position.z<0;
    const walk=pawPath((phase+(left ? .5 : 0)+(hind ? .23 : 0))%1,.65,.94,.113);
    // The leading paw follows its partner by a tenth of a stride.
    const contact=(hind ? 0 : .52)+(left ? .10 : 0);
    const gallop=pawPath((phase+1-contact)%1,.319,1.89,hind ? .228 : .197);
    const reach=moving*(walk.x+(gallop.x-walk.x)*run);
    const lift=moving*(walk.y+(gallop.y-walk.y)*run);
    const position=hip.children[0].geometry.attributes.position;
    const rest=hip.userData.rest??=position.array.slice();
    const end=clamp(hip.position.x/.54,-1,1);
    for(let i=0;i<rest.length;i+=3){
      const w=clamp(-rest[i+1]/.59,0,1);
      const bend=4*w*(1-w)*lift;
      position.array[i]=rest[i]+w*reach+bend*(hind ? .57 : -.51)+(1-w)*stretch*end;
      position.array[i+1]=rest[i+1]+w*(lift-bounce)+(1-w)*pitch*end;
      position.array[i+2]=rest[i+2]+(1-w)*sway*(.3+hip.position.x);
    }
    position.needsUpdate=true;
  }
}

function highwaySign(route,wear){
  const face=shape('roadPanel:'+route+':'+wear,()=>roadSignGeometry(route,wear));
  const parts=[P(face,0xffffff,0,2.01,.044,1,1,1),
    P('box',0x76756b,0,1.229,-.002,.08,2.458,.044),
    P('box',0x725039,0,.095,-.002,.086,.19,.049)];
  for(const side of [-1,1]){
    parts.push(P('box',0x949287,side*.035,1.232,-.039,.012,2.464,.03));
    parts.push(P('cyl8',0x635143,0,2.01+side*(route ? .491:.524),.054,.017,.019,.017,Math.PI/2));
  }
  for(let i=0;i<10;i++)parts.push(P('box',0x403d36,0,.275+i*.117,.021,.019,.035,.003));
  return parts;
}

// Shared patrol centers keep small family groups together. Each animal steers independently.
const coyotes=[], birdGroups=[], birdMeshes=[], roosts=[];
function populateCoyotes(first){
  coyotes.length=0;
  coyotes.push(first);
  const roll=seeded(88479);
  for(const count of [3,2,3,2,1,1,1,1]){
    for(let attempt=0;attempt<900;attempt++){
      const x=PLAINS.x0+42+roll()*(PLAINS.x1-PLAINS.x0-84);
      const z=PLAINS.z0+42+roll()*(SHORE_Z-185-PLAINS.z0);
      if(roadDist(x,z)<18 || railDist(x,z)<18 || GAS.onApron(x,z,20) ||
         coyotes.some(g=>Math.hypot(x-g.position.x,z-g.position.z)<130) ||
         placed.some(o=>o.r>1 && Math.hypot(x-o.x,z-o.z)<o.r+12))continue;
      const home={x,z};
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count;
        const g=spawn('coyote',x+4*Math.cos(a),z+4*Math.sin(a),Math.PI/2-a);
        g.userData.home=home;
        coyotes.push(g);
      }
      break;
    }
  }
}

// A shared rig for the flock. The head, tail, legs and both wing joints move independently.
const CROW_SCALE=1.3, CROW_HEIGHT=.187*CROW_SCALE;
function crowParts(){
  const plumage=shape('crowPlumage',()=>new THREE.IcosahedronGeometry(1,1));
  const oval=(c,x,y,z,w,h,d,ry=0,rz=0)=>P(plumage,c,x,y,z,w,h,d,0,ry,rz);
  const body=[oval(0x1e222d,-.034,.012,0,.235,.121,.115,0,.13),
    oval(0x191b23,.065,-.016,0,.139,.11,.109),oval(0x242936,.097,.059,0,.096,.087,.096)];
  const head=[oval(0x202533,.056,.069,0,.111,.095,.091),
    oval(0x171920,.065,.018,0,.087,.085,.079),
    oval(0x303745,.064,.124,0,.081,.038,.07),
    P('cone6',0x33343a,.217,.061,0,.039,.177,.046,0,0,-1.71),
    P('cone6',0x101115,.213,.036,0,.023,.165,.04,0,0,-1.52),
    P('cone6',0x242529,.291,.041,0,.012,.042,.014,0,0,-2.05)];
  const legs=[],tail=[];
  for(let i=-4;i<=4;i++)tail.push(P('ico',i%2?0x171b25:0x262d39,-.125,.012-.003*Math.abs(i),i*.017,.174-.009*Math.abs(i),.015,.028,0,i*.104));
  for(const s of [-1,1]){
    head.push(oval(0x10131a,.105,.081,s*.067,.044,.034,.021),
      oval(0x494238,.112,.083,s*.084,.018,.018,.008),
      oval(0x060708,.113,.083,s*.09,.014,.014,.006),
      P('ico',0xded9c7,.117,.089,s*.096,.0045,.0045,.004),
      P('ico',0x111318,.184,.075,s*.029,.012,.005,.004));
    legs.push(oval(0x181b22,-.012,-.014,s*.05,.045,.054,.035),
      P('cyl6',0x343239,-.018,-.061,s*.05,.011,.076,.011,0,0,-.43),
      P('cyl6',0x25232a,-.022,-.105,s*.05,.009,.047,.009,0,0,.48),
      P('cone6',0x201e23,-.045,-.122,s*.05,.01,.072,.009,0,0,1.56));
    for(let j=-1;j<=1;j++)legs.push(P('ico',0x242328,.03,-.122,s*.05+j*.016,.057,.008,.008,0,-j*.39));
  }
  const parts=[body,head,legs,tail];
  for(const s of [-1,1]){
    const arm=[oval(0x252c3b,0,0,s*.132,.14,.041,.179)];
    const tips=[oval(0x202636,.006,0,s*.067,.115,.026,.131)];
    for(let j=0;j<8;j++){
      arm.push(P('ico',j%2?0x171b26:0x1d2331,-.086,-.009,s*(.021+j*.035),.146,.018,.042,0,-s*.19),
        P('ico',j%2?0x333b4b:0x2a3242,-.031,.023,s*(.02+j*.035),.096,.02,.038,0,-s*.23));
      const len=[.27,.32,.337,.332,.311,.27,.222,.179][j];
      tips.push(P('ico',j%2?0x161a23:0x1f2531,.084-j*.031,.002-j*.001,s*(.058+len*.36),
        .031,.013,len*.64,0,s*(.105-j*.087)),
        P('ico',0x2a3040,.075-j*.028,.015,s*.088,.028,.013,.108,0,-s*j*.055));
    }
    parts.push(arm,tips);
  }
  return parts;
}
function makeCrows(count){
  for(const p of crowParts()){
    const mesh=new THREE.InstancedMesh(bake(p),objMat,count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    mesh.castShadow=true;
    birdMeshes.push(mesh);
    scene.add(mesh);
  }
}
function birdPoint(x,z){
  return new THREE.Vector3(x,Math.max(0,heightAt(x,z))+CROW_HEIGHT,z);
}
function prepareBirds(){
  for(const m of birdMeshes){scene.remove(m);m.geometry.dispose();m.dispose();}
  birdMeshes.length=birdGroups.length=roosts.length=0;
  for(const s of D.structures){
    if(s.name==='fence'){
      for(const pc of s.pieces)if(pc.unit && pc.ground)
        roosts.push({pc,p:new THREE.Vector3(pc.p.x,pc.p.y+pc.he.y+.05+CROW_HEIGHT,pc.p.z)});
    }else if(s.name==='barn'||s.name==='farmhouse'){
      // Use the highest surviving roof fitting, including on heavily weathered houses.
      let best=-Infinity,pc;
      for(const q of s.pieces){
        const top=q.p.y+q.he.y;
        if(top>best){best=top;pc=q;}
      }
      if(pc)roosts.push({pc,p:new THREE.Vector3(pc.p.x,best+CROW_HEIGHT,pc.p.z)});
    }
  }
  const rng=seeded(20297), dens=[...new Set(coyotes.map(g=>g.userData.home))];
  const homes=[...dens,...barnSpots];
  // Fill gaps between farm and den territories, including the southern prairie.
  for(let k=0;k<10;k++){
    let best=null,score=-1;
    for(let i=0;i<80;i++){
      const x=PLAINS.x0+35+rng()*(PLAINS.x1-PLAINS.x0-70);
      const z=PLAINS.z0+35+rng()*(PLAINS.z1-PLAINS.z0-70);
      const gap=Math.min(...homes.map(h=>Math.hypot(h.x-x,h.z-z)));
      if(gap>score){score=gap;best={x,z};}
    }
    homes.push(best);
  }
  let index=0;
  for(const [i,home] of homes.entries()){
    const size=i===0 ? 5 : i%3===2 ? 3+Math.floor(rng()*3) : 1;
    const group={home,rng,birds:[],wait:0,den:i<dens.length};
    for(let j=0;j<size;j++){
      const p=birdPoint(home.x,home.z);
      p.x+=j*1.85;p.y+=12+rng()*3;p.z+=j%2?2:-2;
      group.birds.push({p,index:index++,phase:rng()*6.28,rate:21+rng()*5,
        yaw:0,bank:0,rest:false,landed:-1});
    }
    birdGroups.push(group);
    flyTo(group,group.den);
    // Stagger the first flights so the whole map never lands together.
    group.age=group.duration*(i===0 ? .12 : rng()*.92);
  }
  makeCrows(index);
  updateBirds(1/60,0);
}
function flyTo(group,forage=false){
  const {rng,home,birds}=group;
  let dest,pc=null;
  if(!forage && birds.length===1 && rng()<.55){
    const choices=roosts.filter(r=>!r.pc.state && r.p.distanceTo(birds[0].p)>5 &&
      Math.hypot(r.p.x-home.x,r.p.z-home.z)<100 && !birdGroups.some(g=>g.pc===r.pc));
    if(choices.length){
      const r=choices[Math.floor(rng()*choices.length)];
      dest=r.p;pc=r.pc;
    }
  }
  if(!dest){
    for(let k=0;k<48;k++){
      const a=rng()*6.283,d=forage ? 5+rng()*2 : 22+rng()*67;
      const x=home.x+Math.cos(a)*d,z=home.z+Math.sin(a)*d;
      if(x<PLAINS.x0 || x>PLAINS.x1 || z<PLAINS.z0 || z>PLAINS.z1 ||
         roadDist(x,z)<9 || railDist(x,z)<8 || GAS.onApron(x,z,5) ||
         placed.some(o=>o.r>1 && Math.hypot(o.x-x,o.z-z)<o.r+4))continue;
      dest=birdPoint(x,z);break;
    }
    if(!dest)dest=birdPoint(home.x+11,home.z);
  }
  group.pc=pc;
  group.grounded=false;
  group.age=0;
  const dx=dest.x-birds[0].p.x,dz=dest.z-birds[0].p.z;
  const length=Math.hypot(dx,dz)||1;
  group.nx=-dz/length;group.nz=dx/length;
  group.duration=Math.max(3.2,length/10.5);
  group.arc=clamp(length*.19,4,13)+rng()*2;
  group.bend=(rng()<.5?-1:1)*Math.min(length*.32,9+rng()*11);
  for(const [j,b] of birds.entries()){
    b.from=b.p.clone();
    b.to=dest.clone();
    b.delay=j*.075;
    b.progress=0;
    b.rest=false;
    b.lane=(j%2?1:-1)*j*.91;
    b.rise=rng()*1.6;
    if(j){
      const a=j*2.4;
      b.to.x+=2.5*Math.cos(a);b.to.z+=2.5*Math.sin(a);
    }
  }
}
function updateBirds(dt,t){
  for(let i=coyotes.length-1;i>=0;i--){
    const g=coyotes[i];
    if(!g.parent || !things.includes(g))coyotes.splice(i,1);
    else g.userData.prey=null;
  }
  for(const group of birdGroups){
    const {birds,pc,rng}=group;
    const lead=birds[0].p;
    if(pc?.state){flyTo(group);continue;}
    if(group.grounded){
      let startled=lead.distanceTo(st.p)<8;
      if(!pc)for(const g of coyotes){
        const h=g.userData.home;
        if(Math.hypot(lead.x-h.x,lead.z-h.z)>9)continue;
        const close=birds.reduce((a,b)=>a.p.distanceToSquared(g.position)<b.p.distanceToSquared(g.position)?a:b);
        if(close.p.distanceTo(g.position)<2.65)startled=true;
        else g.userData.prey=close.p;
      }
      group.wait-=dt;
      if(startled || group.wait<=0)flyTo(group,!startled && group.den && rng()<.48);
      continue;
    }
    group.age+=dt;
    let settled=true;
    for(const b of birds){
      const f=clamp((group.age-b.delay)/group.duration,0,1);
      if(f<1)settled=false;
      if(b.rest || f===0)continue;
      const a=Math.PI*f, loft=Math.sin(a)*(1-.92*smooth(f,.82,1)), w=f*(.32+f*(2.36-1.68*f));
      const x=b.p.x,z=b.p.z;
      // Bend normal to the route so a short trip never reverses direction mid-flight.
      const bend=group.bend*loft+b.lane*loft*loft;
      b.p.lerpVectors(b.from,b.to,w);
      b.p.x+=group.nx*bend;
      b.p.z+=group.nz*bend;
      b.p.y+=loft*(group.arc+b.rise)+.13*loft*Math.sin(b.phase+t*3);
      const yaw=Math.atan2(z-b.p.z,b.p.x-x);
      const turn=Math.atan2(Math.sin(yaw-b.yaw),Math.cos(yaw-b.yaw));
      b.yaw+=turn*(1-Math.exp(-11*dt));
      b.bank+=(clamp(-turn*1.55,-.55,.55)*loft-b.bank)*(1-Math.exp(-7*dt));
      b.progress=f;
      if(f===1){b.rest=true;b.bank=0;b.landed=t;}
    }
    if(settled){group.grounded=true;group.wait=3+rng()*6;}
  }
  drawBirds(t);
}
const birdBody=new THREE.Object3D(), birdJoint=new THREE.Object3D(), birdTip=new THREE.Object3D();
function drawBirds(t,groups=birdGroups,meshes=birdMeshes){
  for(const group of groups)for(const b of group.birds){
    const f=b.progress, rest=b.rest, since=t-b.landed;
    const cycle=t*b.rate+b.phase+.24*Math.sin(t*3+b.phase);
    const open=rest ? 1-smooth(since,0,.46) : smooth(group.age-b.delay,0,.24);
    const flare=rest ? open : smooth(f,.78,.99);
    const glide=smooth(Math.sin(2.1*t+b.phase),.18,.7)*smooth(f,.15,.3)*(1-smooth(f,.68,.85));
    const stroke=(1-.92*glide)*open;
    const beat=(Math.sin(cycle)+.11*Math.sin(2*cycle))*stroke;
    // Two short taps, then stand upright and scan before the next feeding bout.
    const phase=(t+b.phase)%(2.1+.13*b.phase);
    const tap=Math.max(0,1-Math.min(Math.abs(phase-.26),Math.abs(phase-.65))/.175);
    const peck=rest && !group.pc ? smooth(tap,0,1)*smooth(since,.32,.65) : 0;
    const scan=rest ? Math.tanh(2*Math.sin(t*1.6+b.phase))*(1-peck)*(1-open) : 0;
    const pitch=.06+.16*open*(1-smooth(f,.02,.23))+.25*flare-.39*peck;
    birdBody.position.copy(b.p);
    birdBody.position.y+=-.016*Math.cos(cycle)*stroke-.009*peck;
    birdBody.rotation.set(b.bank,b.yaw,pitch,'YXZ');
    birdBody.scale.setScalar(CROW_SCALE);
    birdBody.updateMatrix();
    meshes[0].setMatrixAt(b.index,birdBody.matrix);
    function joint(index,x,y,z,rx,ry,rz,sx=1,sy=1,sz=1,parent=birdBody,part=birdJoint){
      part.position.set(x,y,z);
      part.rotation.set(rx,ry,rz,'YXZ');
      part.scale.set(sx,sy,sz);
      part.updateMatrix();
      part.matrix.premultiply(parent.matrix);
      meshes[index].setMatrixAt(b.index,part.matrix);
    }
    joint(1,.095,.047,0,0,.53*scan,-.40*peck-.52*pitch*(1-peck)+.065*scan);
    const tuck=open*(1-flare);
    joint(2,0,-.06+.009*peck,0,0,0,-1.26*tuck-pitch,1,1-.25*tuck,1);
    joint(3,-.156,.022,0,0,b.bank*.4,.055+.29*(1-open)+flare*.29-.14*peck,1,1,.83+.4*open+.53*flare);
    for(const side of [-1,1]){
      const idx=side===-1?4:6;
      const fold=1-open, upstroke=.5+.5*Math.cos(cycle);
      joint(idx,.044,.042-.009*fold,side*(.092+.005*fold),-side*(.11*open+.87*beat+.23*flare-.035*fold),
        -side*(1.56*fold+.12*upstroke*stroke),1.29*fold,1-.39*fold,1,1-.45*fold);
      joint(idx+1,0,0,side*.269,side*(.46*stroke*Math.cos(cycle-.28)),
        -side*(.48*upstroke*stroke+.09*fold),0,1,1,1-.28*fold,birdJoint,birdTip);
    }
  }
  for(const m of meshes)m.instanceMatrix.needsUpdate=true;
}

const COYOTE_SPRINT = 6.4, COYOTE_STRIDE = 2;
function moveWildlife(g,u,dt,t) {
  const bear=u.type==="bear";
  if (!started) return;
  const p=g.position, dx=p.x-st.p.x, dz=p.z-st.p.z;
  // Give the animal room to finish its escape before resuming patrol.
  const flee=Math.hypot(dx,dz)<(u.fleeing ? 9.5 : 7);
  const home=u.home ??= Math.hypot(p.x,p.z)<6 ? {x:0,z:0} : {x:p.x-4,z:p.z};
  const x=p.x-home.x, z=p.z-home.z, radius=Math.hypot(x,z);
  const yaw=g.rotation.y;
  const hunt=!bear && !flee && u.prey;
  const goal=flee ? Math.atan2(-dz,dx) : hunt ? Math.atan2(p.z-hunt.z,hunt.x-p.x) :
    Math.atan2(x,z)+clamp(.65*(radius-4),-1.2,1.2);
  // Only test solid nearby props. Placement reservations also include
  // entire farms and empty ground, so they cannot serve as colliders.
  const obstacles=u.obstacles ??= things.filter(o=>o!==g && o.userData.r>=.45 &&
    Math.hypot(o.position.x-home.x,o.position.z-home.z)<12+o.userData.r);
  function clear(angle,d) {
    const a=Math.cos(angle)*d, b=-Math.sin(angle)*d;
    if(Math.hypot(x+a,z+b)>Math.max(10,radius)) return false;
    for(const o of obstacles) {
      if(!o.parent) continue;
      const ox=p.x-o.position.x, oz=p.z-o.position.z;
      // Allow a spawn inside a footprint to walk out.
      if(ox*a+oz*b>=0) continue;
      const f=Math.min(1,-(ox*a+oz*b)/(d*d));
      if((ox+f*a)**2+(oz+f*b)**2<(o.userData.r+.38)**2) return false;
    }
    return true;
  }
  // Hold the chosen detour between decisions. Slow down for tight turns.
  u.think=(u.think ?? 0)-dt;
  if(u.think<=0 || flee!==u.fleeing) {
    u.fleeing=flee;
    u.think=.18;
    let best=-Infinity, target=yaw;
    for(let i=0;i<24;i++){
      const angle=goal+i*Math.PI/12;
      const score=Math.cos(angle-goal)+.38*Math.cos(angle-yaw)+
        .45*Math.cos(angle-(u.target ?? yaw))+
        (clear(angle,flee ? 1.55 : .85) ? 2 : 0);
      if(score>best && clear(angle,.28)){best=score; target=angle;}
    }
    u.target=target;
  }
  const turn=Math.atan2(Math.sin(u.target-yaw),Math.cos(u.target-yaw));
  const limit=(flee || hunt ? 4.4 : 2.6)*dt;
  g.rotation.y+=clamp(turn,-limit,limit);
  const desired=(bear ? (flee ? 4.4 : .79) : (flee || hunt ? COYOTE_SPRINT : .85))*Math.max(0,Math.cos(turn));
  u.speed=(u.speed ?? 0)+(desired-(u.speed ?? 0))*(1-Math.exp(-10*dt));
  const step=u.speed*dt;
  if(step>0 && clear(g.rotation.y,step)){
    p.x+=Math.cos(g.rotation.y)*step;
    p.z-=Math.sin(g.rotation.y)*step;
    u.ph+=bear ? step/(.94+.95*(u.run??0)) : step/(.68+(COYOTE_STRIDE-.68)*(u.run ?? 0));
  } else u.speed=0;
  p.y=Math.max(0,heightAt(p.x,p.z))+(u.lastBounce ?? 0);
  if(bear) return poseBear(u,t,u.speed,dt);
  poseCoyote(u,t,u.speed>1.55,dt,Math.min(1,u.speed/.8));
}

// Stance travels backwards at ground speed. Recovery begins and ends
// at that same velocity, so the paw rolls through without snapping.
function pawPath(phase,stance,length,height) {
  const swing=Math.max(0,(phase-stance)/(1-stance));
  return {
    x:swing===0 ? length*(stance/2-phase) :
      length*(stance*(swing-.5)-Math.sin(2*Math.PI*swing)/(2*Math.PI)),
    y:height*Math.sin(Math.PI*swing)**2
  };
}

function poseCoyote(u,t,flee,dt,moving=1) {
  const mix=1-Math.exp(-9*dt);
  u.run=(u.run ?? 0)+(+flee-(u.run ?? 0))*mix;
  const run=u.run, cycle=u.ph%1, beat=2*Math.PI*cycle;
  const tail=u.pivots.tail, body=tail.parent;
  const stretch=Math.cos(beat-2.76)*run*moving;
  const bounce=moving*((1-run)*.011*Math.cos(2*beat+.45)+
    run*(.012+.041*Math.cos(2*beat-5.4)));
  body.position.y+=bounce-(u.lastBounce ?? 0);
  u.lastBounce=bounce;
  tail.rotation.y=.11*Math.sin(3*t)+.065*Math.sin(beat);
  tail.rotation.z=-.42*run-.12*run*Math.sin(beat-.8);
  // Arch the back as the hind feet gather under the chest. The head
  // follows the shoulders with a smaller vertical excursion.
  const skin=body.geometry.attributes.position;
  const base=u.coatRest ??= skin.array.slice();
  function spine(x) {
    const arch=Math.max(0,1-(x/.4)**2);
    return -.048*stretch*arch+.038*run*moving*Math.sin(beat)*clamp(x/.32,-1,1);
  }
  for(let i=0;i<base.length;i+=3){
    const x=base[i];
    skin.array[i]=x+.035*stretch*clamp(x/.32,-1,1);
    skin.array[i+1]=base[i+1]+spine(x);
  }
  skin.needsUpdate=true;
  tail.position.set(-.42-.035*stretch,.59+spine(-.42),0);
  for(const key in u.pivots) {
    const hip=u.pivots[key];
    if(hip===tail) continue;
    const hind=hip.position.x<0, left=hip.position.z<0;
    const trot=pawPath((cycle+(hind!==left ? .5 : 0))%1,.55,.68,.094);
    // Rotary gallop: hind pair, extended flight, fore pair, gathered flight.
    const contact=(hind ? 0 : .5)+(hind===left ? .085 : 0);
    const gallop=pawPath((cycle+1-contact)%1,.195,COYOTE_STRIDE,.175);
    const dx=moving*((1-run)*trot.x+run*gallop.x);
    const lift=moving*((1-run)*trot.y+run*gallop.y);
    const attr=hip.children[0].geometry.attributes.position;
    const rest=hip.userData.rest ??= attr.array.slice();
    const shoulder=spine(hip.position.x);
    for(let i=0;i<rest.length;i+=3){
      const w=clamp(-rest[i+1]/.47,0,1);
      const bend=4*w*(1-w);
      const curl=hind ? .52 : -.43;
      attr.array[i]=rest[i]+w*dx+bend*curl*lift+(1-w)*(hind ? -.035 : .035)*stretch;
      attr.array[i+1]=rest[i+1]+w*(lift-bounce)+(1-w)*shoulder;
    }
    attr.needsUpdate=true;
  }
}

// ---------- People who fight back: Raging Roughnecks (oil derricks, pipe wrenches), Hysterical Hayseeds (farms, pitchforks), Trailer Trash (trailers, beer cans and gas), Backwoods Bumpkins (log cabins, shotguns) and Malevolent Miners (mine entrances, pickaxes) ----------
// Roughnecks pace a ring round their derrick, evenly spaced, all stopping now and then; a Hayseed walks his yard between the
// house and the barn. When the storm comes near, the closest Roughneck shouts, and any others within `call` go for it with him,
// throwing as they run. They follow it as far as `chase` from their round, and once it's got away from them there they jog back
// to their places. Shapes and animations: roughneck.js, hayseed.js, trailertrash.js, bumpkin.js, miner.js (people.js is what they share). Numbers: ROUGHNECK, HAYSEED, TRAILERTRASH, BUMPKIN and MINER in config.js.
const GUARDS = {
  roughneck: { K: ROUGHNECK, THROW: roughneck.THROW, STRIDE: roughneck.STRIDE, pose: roughneck.poseRoughneck, missile: ['wrench', roughneck.wrenchGeometry], hit: 'HIT BY A WRENCH!', out: 'Roughneck Knocked Out!',
    lines: ['Storm approaching! Protect the drill!', "It's coming back!"] },
  hayseed: { K: HAYSEED, lines: ['Git outta here, you got-dang ternader!', "We don't like your type 'round here!", 'Be gone!'], loop: true, THROW: hayseed.THROW, STRIDE: hayseed.STRIDE, pose: hayseed.poseHayseed, missile: ['pitchfork', hayseed.pitchforkGeometry], hit: 'HIT BY A PITCHFORK!', out: 'Hayseed Knocked Out!', tip: hayseed.FORK_TIP },
  trailertrash: { K: TRAILERTRASH, THROW: trailertrash.THROW, BELCH: trailertrash.BELCH, STRIDE: trailertrash.STRIDE, pose: trailertrash.poseTrailertrash, missile: ['beercan', trailertrash.canGeometry], hit: 'HIT BY A BEER CAN!', out: 'Trailer Trash Knocked Out!' },
  bumpkin: { K: BUMPKIN, THROW: bumpkin.THROW, STRIDE: bumpkin.STRIDE, pose: bumpkin.poseBumpkin, gun: bumpkin.MUZZLE, hit: 'HIT BY BUCKSHOT!', out: 'Bumpkin Knocked Out!' },
  miner: { K: MINER, THROW: miner.THROW, STRIDE: miner.STRIDE, pose: miner.poseMiner, missile: ['pickaxe', miner.pickaxeGeometry], hit: 'HIT BY A PICKAXE!', out: 'Miner Knocked Out!' },
};
const wrenches = [];   // what they've thrown, in the air (the storm never picks these up)
const _wm = new THREE.Matrix4();
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// a Hayseed's beat: from where he's put, toward the nearest farmhouse and the nearest barn, as far as the way is clear
function yardWalk(p) {
  const nearest = (is) => D.structures.filter((S) => is(S.name) && !S.done && Math.hypot(S.center.x - p.x, S.center.z - p.z) < 45).sort((a, b) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0];
  const house = nearest((n) => n.startsWith('farmhouse')), barn = nearest((n) => n === 'barn');
  if (!house || !barn) return null;
  const solid = things.filter((o) => !GUARDS[o.userData.type] && !o.userData.pivots && o.userData.type !== 'cow' && o.userData.r >= .45 && Math.hypot(o.position.x - p.x, o.position.z - p.z) < 25);
  const end = ({ center: c }) => {
    const l = Math.hypot(c.x - p.x, c.z - p.z) || 1, ux = (c.x - p.x) / l, uz = (c.z - p.z) / l;
    let s = 0;
    for (; s < l && s < 16; s += .4) { const x = p.x + ux * s, z = p.z + uz * s; if (D.blocks(_sv2.set(x, p.y + 1, z), .5) || solid.some((o) => Math.hypot(o.position.x - x, o.position.z - z) < o.userData.r + .5)) break; }
    s = Math.max(0, s - 1.2);
    return { x: p.x + ux * s, z: p.z + uz * s };
  };
  return [{ ...end(house), stop: true }, { x: p.x, z: p.z }, { ...end(barn), stop: true }];
}
// a Miner's beat: back and forth across the front of his mine, as far each way as the ground's clear and fairly level
function mineWalk(mine, p, far) {
  const c = mine.center, l = Math.hypot(p.x - c.x, p.z - c.z) || 1, ux = -(p.z - c.z) / l, uz = (p.x - c.x) / l;
  const solid = things.filter((o) => !GUARDS[o.userData.type] && !o.userData.pivots && o.userData.type !== 'cow' && o.userData.r >= .45 && Math.hypot(o.position.x - p.x, o.position.z - p.z) < far + 6);
  const end = (way) => {
    let s = 0, y = heightAt(p.x, p.z);
    for (; s < far; s += .4) {
      const x = p.x + ux * way * s, z = p.z + uz * way * s, h = heightAt(x, z);
      if (Math.abs(h - y) > .24 || D.blocks(_sv2.set(x, h + 1, z), .5) || solid.some((o) => Math.hypot(o.position.x - x, o.position.z - z) < o.userData.r + .5)) break;
      y = h;
    }
    s = Math.max(0, s - .8);
    return { x: p.x + ux * way * s, z: p.z + uz * way * s, stop: true };
  };
  const a = end(1), b = end(-1);
  return Math.hypot(a.x - b.x, a.z - b.z) < 3 ? null : [a, b];
}
// a Bumpkin's beat: round his cabin, with a wander out into the trees and back every so often, all of it picked to be clear.
// `loop` on the list if it goes all the way round; if something's in the way, he turns back there
function woodsWalk(cabin, far) {
  const c = cabin.center, solid = things.filter((o) => !GUARDS[o.userData.type] && !o.userData.pivots && o.userData.type !== 'cow' && o.userData.r >= .45 && Math.hypot(o.position.x - c.x, o.position.z - c.z) < far + 6);
  const free = (x, z) => { const y = Math.max(0, heightAt(x, z)); return y < 2.5 && !D.blocks(_sv2.set(x, y + 1, z), .5) && !solid.some((o) => Math.hypot(o.position.x - x, o.position.z - z) < o.userData.r + .5) && !ponds.some((o) => inPond(o, x, z, .5)); };
  const way = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / .4); for (let i = 0; i <= n; i++) if (!free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; };
  const spot = (a, r) => ({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r }), N = 24, runs = [[]];
  let first = null, whole = true;
  for (let i = 0; i <= N; i++) {   // round the walls, a little nearer or further as it must be
    const last = runs[runs.length - 1].at(-1), a = i / N * Math.PI * 2;
    const q = i === N && first && whole ? (way(last, first) ? first : null) : [7.6, 8.4, 6.8, 9.4, 10.4, 6].map((r) => spot(a, r)).find((o) => free(o.x, o.z) && (!last || way(last, o)));
    if (q === first && q) break;
    if (q) { q.a = a; runs[runs.length - 1].push(q); if (!i) first = q; } else { whole = false; if (last) runs.push([]); }
  }
  const round = runs.sort((a, b) => b.length - a.length)[0], beat = [];
  if (round.length < 3) return null;
  let since = 3;
  for (const q of round) {
    beat.push(q);
    if (++since < 4) continue;
    let out = null;   // the furthest clear walk out among the trees from here, by way of one turn
    for (const r of [far, far * .85, far * .7]) for (const da of [0, .25, -.25, .5, -.5]) for (const db of [0, .3, -.3]) {
      if (out) break;
      const m = spot(q.a + db * .5, r * .62), e = spot(q.a + da, r);
      if (way(q, m) && way(m, e)) out = [m, { ...e, stop: true }, { ...m }];
    }
    if (out) { beat.push(...out, { ...q }); since = 0; }
  }
  if (whole) beat.loop = true; else beat[0] = { ...beat[0], stop: true };
  return beat;
}
// What he looks after: a Roughneck's derrick (or oil pump), a Hayseed's house, Trailer Trash's trailer, a Bumpkin's cabin, a Miner's mine. Null if there's none by him.
function guards(type, p) {
  const nearest = (list, at, reach) => { let best = null; for (const o of list) { const q = at(o), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < reach) { reach = d; best = o; } } return best; };
  const thing = (kind) => nearest(things.filter((o) => o.userData.type === kind), (o) => o.position, 25);
  if (type === 'bumpkin') return nearest(D.structures.filter((S) => S.name === 'cabin' && !S.done && !S.wreckSaid), (S) => S.center, 45);
  if (type === 'miner') return nearest(D.structures.filter((S) => S.name === 'mine' && !S.done && !S.wreckSaid), (S) => S.center, 45);
  if (type === 'hayseed') return nearest(D.structures.filter((S) => S.name.startsWith('farmhouse') && !S.done && !S.wreckSaid), (S) => S.center, 45);
  return type === 'roughneck' ? thing('derrick') || thing('pumpjack') : thing('mobilehome');
}
const stillUp = (tie) => !tie || (tie.userData ? things.includes(tie) || pulled.includes(tie) : !tie.done && !tie.wreckSaid);
// Knocked out (carried off by the storm, or hit by something thrown): it's announced with what's been wrecked, and KNOCKED_OUT.back
// seconds later he's back where he started, unless what he looks after has been wrecked meanwhile
const knocked = [];
function knockOut(g, say = true) {
  const u = g.userData;
  if (!u.after || u.out) return;
  u.out = true;
  if (say) wrecked(GUARDS[u.type].out);
  knocked.push({ type: u.type, after: u.after, id: u.mapId, left: KNOCKED_OUT.back });
}
// Hit by something thrown: he's after the storm at once, seen or not, and so are his crew and any of his kind within call (ANGERED)
function enrage(g) {
  const u = g.userData, { K } = GUARDS[u.type], p = g.position;
  for (const o of things) if (o === g || o.userData.type === u.type && (u.job?.home?.crew.includes(o) || Math.hypot(o.position.x - p.x, o.position.z - p.z) < K.call * CELL + 2 * u.r)) o.userData.mad = ANGERED.lasts;
}
let warmed = 0;
function updateKnocked(dt) {
  for (let i = knocked.length - 1; i >= 0; i--) {
    const k = knocked[i], { after } = k;
    if ((k.left -= dt) > 0) continue;
    if (!stillUp(after.tie)) { knocked.splice(i, 1); continue; }
    if (Math.hypot(st.p.x - after.x, st.p.z - after.z) < W * 1.3 + 2 * CELL) continue;   // (not right under the storm: once it has moved off)
    knocked.splice(i, 1);
    const keep = seed, g = spawn(k.type, after.x, after.z, after.ry);
    seed = keep; placed.pop();
    g.userData.after = after;
    if (k.id) { const [id, n = 0] = k.id.split(':back'); g.userData.mapId = id + ':back' + (+n + 1); }
  }
}
// Walls: they can't walk, see or throw through a building or a trailer (cover.js). When one's in the way of the storm they
// take the shortest way round to where they can see it; one way is worked out a frame, so a whole crew doesn't cost a stutter
let cover = null, plannedAt = -1;
const walls = () => cover ??= makeCover({ THREE, structures: D.structures, things, ground: (x, z) => Math.max(0, heightAt(x, z)),
  skip: (o) => { const u = o.userData; return GUARDS[u.type] || FRIENDS[u.type] || GANG[u.type] || u.type === 'stormchaser' || u.car || u.roll || u.cow || u.type === 'coyote' || u.type === 'bear' || u.editorHidden; },
  pond: (x, z) => ponds.some((o) => inPond(o, x, z, .3)) });
const aimY = () => st.base + Math.min(H * .45, 2 + H * .12);
// a thrown thing (or a shot, or the gas) has met a wall between where it was and where it is
function metWall(p, v, dt, r) {
  const at = _sv2.copy(p);
  if (D.blocks(at, r) || walls().inside(walls().near(p.x, p.z, 2).filter((C) => C.g), p.x, p.y, p.z)) return true;
  return !!D.blocks(at.addScaledVector(v, -dt / 2), r);
}
// takes him along his way round; gives the direction to go, or null at the end of it
function follow(N, p) {
  const P = N.route?.path;
  while (P?.length && Math.hypot(P[0].x - p.x, P[0].z - p.z) < .45) P.shift();
  if (!P?.length) { N.route = null; return null; }
  const dx = P[0].x - p.x, dz = P[0].z - p.z, l = Math.hypot(dx, dz);
  return { x: dx / l, z: dz / l };
}
// Crews that notice the storm together: only one man of them shouts. Posts within `crowd` metres of each other (one to the next) are one band
let bands = [];
function bandOf(home, crowd) {
  const band = { posts: [home], near: false };
  if (!crowd) return band;
  for (const o of bands) if (o.posts.some((h) => Math.hypot(h.x - home.x, h.z - home.z) < crowd)) { band.posts.push(...o.posts); if (o.near) band.near = true; band.gone ??= o.gone; band.spoke ??= o.spoke; band.line ??= o.line; band.said ||= o.said; for (const h of o.posts) h.band = band; o.posts = []; }
  bands = bands.filter((o) => o.posts.length); bands.push(band);
  return band;
}
function moveGuard(g, u, dt, t) {
  const guard = GUARDS[u.type], { K, THROW, STRIDE, BELCH } = guard;
  const p = g.position, N = u.job ??= { cd: .4 * Math.random(), throwT: -1, belchT: -1, gasCd: 0, move: 0, run: 0, alert: 0, look: 0, until: -1 };
  u.skin ??= BASE[u.type].userData.skin;
  u.after ??= { x: p.x, z: p.z, ry: g.rotation.y, tie: guards(u.type, p) };   // where he belongs, for coming back after a knockout
  if (!N.home) {   // the nearest derrick is his, shared with whoever else guards it; without one he guards the spot he stands on
    let best = null, bd = 25;
    if (u.type === 'roughneck') for (const o of things) if (o.userData.type === 'derrick') { const d = Math.hypot(o.position.x - p.x, o.position.z - p.z); if (d < bd) { bd = d; best = o; } }
    const post = (x, z, r, rig) => ({ x, z, r, rig, crew: [], slots: [], dir: 1, walk: true, left: 6, turn: Math.atan2(p.z - z, p.x - x) });
    N.home = best ? best.userData.post ??= post(best.position.x, best.position.z, best.userData.r + 1.5, best) : post(p.x, p.z, 2.5);
    if (u.type === 'bumpkin' && u.after.tie) {   // his round takes in the whole cabin
      const S = u.after.tie, yard = woodsWalk(S, K.woods);
      if (yard) { N.home = post(S.center.x, S.center.z, 8); N.home.yard = yard; N.home.lost = true; }
    }
    if (u.type === 'miner' && u.after.tie) { N.home.yard = mineWalk(u.after.tie, p, K.beat); N.home.i = 0; }
    if (u.type === 'hayseed') { N.home.yard = yardWalk(p); N.home.i = 0; }
    N.home.crew.push(g); N.home.form = true;
    N.home.band ??= bandOf(N.home, K.crowd);
  }
  N.seen = t;
  const { home } = N, foot = W * 1.3,   // (measured from as far out as the storm grabs things, so a wide one doesn't take him by surprise)
    hx = p.x - home.x, hz = p.z - home.z, r = Math.hypot(hx, hz) || .01, at = Math.atan2(hz, hx);
  const foe = N.throwT >= 0 && N.foe || decoyFor(p);   // a scarecrow set down near him: he forgets the storm and goes for that
  N.foe = foe;
  const storm = (o) => Math.hypot(st.p.x - o.x, st.p.z - o.z) - foot, prey = foe ? foe.g.position : st.p, sx = prey.x - p.x, sz = prey.z - p.z, far = foe ? Math.hypot(sx, sz) : storm(p);
  const here = home.crew.filter((o) => t - (o.userData.job.seen ?? -9) < .5);   // those not carried off or knocked out
  const up = (o) => o.userData.job.until > t;
  const mad = u.mad > 0;
  if (mad) { u.mad -= dt; N.back = false; N.until = Math.max(N.until, t + 3); }
  const leash = home.r + (K.chase + (mad ? ANGERED.chase : 0)) * CELL;
  if (N.back && r < home.r + K.chase * CELL / 2) N.back = false;   // (halfway home, he'd turn on a storm that came after them)
  if (N.back && far < K.alert && storm(home) < (N.balked ? K.alert : leash + K.stand - 3)) N.back = false;   // (he turns on it the moment it's back within his reach)
  // the shout as the storm comes into range, from whichever man of the band it's nearest to. The Roughnecks
  // (K.crowd) take their lines in turn, a different man each time, and only once they've all got back to their posts since the last;
  // until then they go for it without a word. If it left only moments ago, any who had turned for home go after it again
  const { band } = home;
  if (started && here[0] === g && !foe) {
    const there = (h) => h.crew.filter((o) => t - (o.userData.job.seen ?? -9) < .5), posts = band.posts.filter((h) => h === home || there(h).length);
    if (posts.every((h) => h === home || there(h)[0].id > g.id)) {   // (one man looks out for them all)
      const d = home.yard ? Math.min(storm(home), far) : Math.min(...posts.map(storm));
      if (!band.near && band.said && posts.every((h) => there(h).every((o) => !up(o) && Math.hypot(o.position.x - h.x, o.position.z - h.z) < h.r + 1.5))) band.said = false;   // (all back)
      if (band.near && d > K.alert + 2 * CELL) { band.near = false; band.gone = t; }   // (well clear, so skirting the edge isn't leaving)
      else if (!band.near && d < K.alert) {
        const again = band.gone != null && t - band.gone < K.again, line = posts.flatMap(there).sort((a, b) => storm(a.position) - storm(b.position));
        const turns = !!K.crowd, next = turns || guard.loop && again ? ((band.line ?? -1) + 1) % (guard.lines?.length || 1) : again ? 1 : 0;   // (a Hayseed starts over if it's been away a while)
        const words = guard.lines?.[next];
        band.near = true;
        if (words && !(turns && (band.said || bubbles.some((b) => b.el.textContent === words)))) {   // (nor while another band's man is still saying it)
          const who = (turns || again) && line.find((o) => o !== band.spoke) || line[0];
          band.line = next; band.said = true; band.spoke = who; shout(who, words);
        }
        if (again) for (const h of posts) if (h === home || storm(h) < K.alert) for (const o of there(h)) { o.userData.job.back = false; o.userData.job.until = t + 3; }
      }
    }
  }
  const notices = started && !foe && !N.back && (up(g) || storm(home) < K.alert || home.yard && far < K.alert) && (up(g) || here.every((o) => o === g || storm(o.position) >= far) || far < K.alert - home.r);
  if (notices) {
    const mates = things.filter((o) => o !== g && o.userData.type === u.type && o.userData.job && !o.userData.job.back && Math.hypot(o.position.x - p.x, o.position.z - p.z) < K.call * CELL + 2 * u.r);
    if ((!up(g) || !N.called) && storm(home) < K.alert) for (const o of mates) { const J = o.userData.job; if (J.until <= t) J.called = true; J.until = Math.max(J.until, t + 3); }
    N.until = t + 3;
  }
  // the storm has outrun them (or he can't get any nearer): he turns back
  if (foe) { N.until = -1; N.back = false; home.lost = true; }
  if (up(g) && !mad && (storm(home) > leash + K.stand && r > leash - 1 || N.stuck > 3 && storm(home) > K.alert)) { N.back = true; N.balked = N.stuck > 3; N.until = -1; N.stuck = 0; }
  const alert = up(g) || !!foe;
  if (alert && !foe) { meet(u.type); angry(g); }
  if (!alert) N.called = false;
  N.cd -= dt; N.gasCd -= dt;
  // the storm's right on top of him: he leaves off throwing and belches at it, then goes back to his cans till he's got another in him
  if (alert && (N.peek = (N.peek ?? 0) - dt) <= 0) {   // can he see it from here?
    N.peek = .15 + Math.random() * .1;
    N.sees = walls().sees(walls().near(p.x, p.z, far + foot), p.x, p.y + 1.45, p.z, prey.x, foe ? prey.y + 1.2 : aimY(), prey.z, far);
  }
  const gassy = BELCH && alert && !foe && N.sees && N.throwT < 0 && N.belchT < 0 && N.gasCd <= 0 && far < K.gas.near;
  // the crew's round: one shared turn, each man an equal share of the ring ahead of the last, in the order they stand
  if (here.some(up)) home.form = true;
  else if (home.form || home.slots.length !== here.length) {
    const round = (o) => { const a = angleTo(home.turn, Math.atan2(o.position.z - home.z, o.position.x - home.x)); return a < -.01 ? a + Math.PI * 2 : a; };
    home.form = false; home.turn = at; home.slots = [...here].sort((a, b) => round(a) - round(b));
  }
  if (here[0] === g && !here.some(up) && here.every((o) => Math.hypot(o.position.x - home.x, o.position.z - home.z) < home.r + 1.5)) {
    home.left -= dt;
    if (home.left <= 0) { home.walk = !home.walk; home.left = home.walk ? 7 + Math.random() * 8 : 2.5 + Math.random() * 3; if (home.walk && Math.random() < .4) home.dir *= -1; }
    if (home.walk) home.turn += home.dir * K.walk / home.r * dt;
  }
  let speed = 0, vx = 0, vz = 0, face = null;
  // round the ring one way or the other, easing back onto it if he's off it
  const ring = (way) => { const cut = clamp((home.r - r) * .8, -1, 1); vx = -Math.sin(at) * way + Math.cos(at) * cut; vz = Math.cos(at) * way + Math.sin(at) * cut; };
  // toward the point at angle `a`, `R` from the derrick: straight there, or round the derrick if it's in between
  const toward = (a, R) => {
    const dx = home.x + Math.cos(a) * R - p.x, dz = home.z + Math.sin(a) * R - p.z, l = Math.hypot(dx, dz) || .01, k = clamp(-(hx * dx + hz * dz) / (l * l), 0, 1);
    if (Math.hypot(hx + dx * k, hz + dz * k) > home.r - .6) { vx = dx / l; vz = dz / l; }
    else if (r < home.r + 1) ring(Math.sign(angleTo(at, a)) || 1);
    else { const c = at + Math.PI - (Math.sign(angleTo(at, a)) || 1) * Math.asin(home.r / r); vx = Math.cos(c); vz = Math.sin(c); }
    return l;
  };
  const eye = Math.atan2(-sz, sx);   // the way to the storm
  if (alert && guard.gun) home.lost = true;
  if (foe) {   // straight at the scarecrow, throwing as he runs, and round him when he's caught up
    const gap = DECOY.gap + g.id % 3 * .7;
    if ((N.think = (N.think ?? 0) - dt) <= 0 && plannedAt !== t) {
      plannedAt = t; N.think = .5 + Math.random() * .2;
      const land = walls().survey(p.x, p.z, 48);
      N.route = land.walk(p.x, p.z, prey.x, prey.z) ? null : walls().route(land, p.x, p.z, { x: prey.x, z: prey.z }, (x, z) => Math.hypot(prey.x - x, prey.z - z) < gap + 1.5, () => true);
    }
    const round = follow(N, p);
    N.running = !!round || far > gap + (N.running ? 0 : .8);
    vx = round ? round.x : sx / (far || 1); vz = round ? round.z : sz / (far || 1);
    if (N.running) speed = K.run;
    for (const o of things) if (o !== g && GUARDS[o.userData.type]) {   // (not on top of one another)
      const ax = p.x - o.position.x, az = p.z - o.position.z, l = Math.hypot(ax, az);
      if (l < 1.4 && l > .01) { vx += ax / l * (1.4 - l) * 1.5; vz += az / l * (1.4 - l) * 1.5; if (!N.running) { N.running = true; speed = K.walk; } }
    }
    face = N.throwT >= 0 || !round ? eye : Math.atan2(-vz, vx);
    if (round && N.throwT >= 0) speed = 0;
    if (N.throwT < 0 && N.belchT < 0 && N.sees && N.cd <= 0 && far < DECOY.from && Math.abs(angleTo(g.rotation.y, eye)) < .35) { N.throwT = 0; N.thrown = false; }
  } else if (alert) {   // after it, side by side in the order they stand, up to throwing distance and no further than the leash
    const to = Math.atan2(st.p.z - home.z, st.p.x - home.x), side = (o) => angleTo(to, Math.atan2(o.position.z - home.z, o.position.x - home.x));
    const line = here.filter(up).sort((a, b) => side(a) - side(b)), R = clamp(storm(home) - K.stand, home.r, leash);
    const left = toward(to + (line.indexOf(g) - (line.length - 1) / 2) * K.apart / R, R);
    // his place in the line is no good if there's a wall in the way of it, or of the storm from there: if he has a clear throw from
    // where he is he stays put, and if not he goes round
    const px = home.x + Math.cos(to + (line.indexOf(g) - (line.length - 1) / 2) * K.apart / R) * R, pz = home.z + Math.sin(to + (line.indexOf(g) - (line.length - 1) / 2) * K.apart / R) * R;
    if ((N.think = (N.think ?? 0) - dt) <= 0 && plannedAt !== t) {
      plannedAt = t; N.think = .45 + Math.random() * .2;
      const C = walls(), land = C.survey(p.x, p.z, 48), ay = aimY();
      const clearAt = (x, z) => { const d = Math.hypot(st.p.x - x, st.p.z - z) - foot; return C.sees(land.list, x, Math.max(0, heightAt(x, z)) + 1.45, z, st.p.x, ay, st.p.z, d); };
      const straight = land.walk(p.x, p.z, px, pz);
      const P = N.route?.path, end = P?.at(-1), kept = N.route?.found && end && land.walk(p.x, p.z, P[0].x, P[0].z) && clearAt(end.x, end.z) && N.route;   // (the way he's on, while it's still good: no dithering between two)
      N.route = null; N.hold = false;
      if (!(straight && clearAt(px, pz))) {
        if (N.sees && far < K.range) N.hold = true;
        else if (kept) N.route = kept;
        else {
          const way = C.route(land, p.x, p.z, { x: px, z: pz },
            (x, z) => { const d = Math.hypot(st.p.x - x, st.p.z - z) - foot; return d > 5 && d < K.range * .85 && clearAt(x, z); },
            (x, z) => Math.hypot(x - home.x, z - home.z) < leash + 3 && Math.hypot(st.p.x - x, st.p.z - z) - foot > 3);
          if (!way?.found) N.think = 1.2;   // (nowhere to see it from: he looks again in a while)
          if (way && (way.found || !straight)) N.route = way; else if (!straight) N.hold = true;
        }
      }
    }
    const round = N.throwT < 0 && N.belchT < 0 && follow(N, p);
    N.running = !!round || !N.hold && left > (N.running ? .4 : 1.6);
    if (round) { vx = round.x; vz = round.z; }
    const going = N.running && N.sees && Math.abs(angleTo(Math.atan2(-vz, vx), eye)) < .6;   // (running at the storm, he throws without breaking stride)
    if (BELCH && !going && N.sees && N.cd <= 0 && far < K.range) N.running = false;   // (Trailer Trash stops to throw rather than keep backing off)
    if (N.running) speed = round ? K.run : K.run * Math.min(1, .3 + left * .35);
    if (N.belchT >= 0 || gassy) { face = eye; speed = 0; if (gassy && Math.abs(angleTo(g.rotation.y, eye)) < .35) { N.belchT = 0; N.belched = false; } }
    else if (N.throwT >= 0) { face = eye; if (!going) speed = 0; }
    else {
      if (!N.running) face = eye;
      if (round && N.running) face = Math.atan2(-vz, vx);   // (his way round is picked to be clear)
      if (N.sees && N.cd <= 0 && far < K.range && (going || !N.running)) { if (Math.abs(angleTo(g.rotation.y, eye)) < .35) { N.throwT = 0; N.thrown = false; } }
    }
  } else if (N.throwT < 0 && home.yard) {   // up and down the yard, stopping a while at either end
    N.running = false;
    if (home.lost) { home.lost = false; home.i = home.yard.reduce((b, o, i, l) => Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(l[b].x - p.x, l[b].z - p.z) ? i : b, 0); }   // (back to the nearest part of his walk)
    const to = home.yard[home.i], dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz);
    if (home.wait > 0) home.wait -= dt;
    else if (l < .3) {
      const n = home.yard.length;
      if (to.stop) home.wait = 2.5 + Math.random() * 4;
      if (!home.yard.loop) { if (!home.i) home.dir = 1; else if (home.i === n - 1) home.dir = -1; }
      home.i = (home.i + home.dir + n) % n;
    } else { vx = dx / l; vz = dz / l; speed = l > 20 ? K.jog : Math.min(K.walk, .35 + l); }
  } else if (N.throwT < 0) {
    N.running = false;
    const slot = home.turn + home.slots.indexOf(g) * Math.PI * 2 / (home.slots.length || 1), off = angleTo(at, slot);
    if (r > home.r + 1) { toward(slot, home.r); speed = K.jog; }   // back to his place
    else if (Math.abs(off) > (N.pacing ? .02 : .12) || home.walk) {
      N.pacing = true;
      const v = (home.walk ? home.dir * K.walk : 0) + clamp(off * home.r * 1.5, -1, 1);   // keeping his place, or getting back to it
      ring(Math.sign(v) || 1); speed = Math.abs(v);
    } else N.pacing = false;
  } else face = eye;
  const away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  if (!alert) {   // on his way back with a building between him and his place: round it
    const slot = home.turn + home.slots.indexOf(g) * Math.PI * 2 / (home.slots.length || 1), back = home.yard ? home.yard[home.i] : { x: home.x + Math.cos(slot) * home.r, z: home.z + Math.sin(slot) * home.r };
    const gone = Math.hypot(back.x - p.x, back.z - p.z);
    if (!speed || away > K.drawn || gone < 3 || !home.yard && r < home.r + 1.5) N.route = null;
    else {
      if ((N.think = (N.think ?? 0) - dt) <= 0 && plannedAt !== t) {
        plannedAt = t; N.think = 1.2 + Math.random() * .4;
        const land = walls().survey(p.x, p.z, 48);
        N.route = land.walk(p.x, p.z, back.x, back.z) ? null : walls().route(land, p.x, p.z, back, (x, z) => Math.hypot(back.x - x, back.z - z) < 1.2, () => true);
      }
      const round = follow(N, p);
      if (round) { vx = round.x; vz = round.z; face = Math.atan2(-vz, vx); }
    }
  }
  if ((alert || away < K.drawn) && (!N.walls || (N.wallsIn = (N.wallsIn ?? 0) - dt) <= 0)) { N.walls = walls().near(p.x, p.z, 8); N.wallsIn = .8 + Math.random() * .4; }
  if (speed && !alert && home.yard && away > K.drawn) face = Math.atan2(-vz, vx);   // (his beat was picked to be clear: out of sight, he needn't look)
  else if (speed && (face === null || N.throwT >= 0 || foe)) {
    if ((N.look -= dt) <= 0) {   // what's in his way: things, fences and buildings, and ponds
      N.look = 1;
      N.near = things.filter((o) => o !== home.rig && !GUARDS[o.userData.type] && o.userData.r >= .45 && !o.userData.car && Math.hypot(o.position.x - p.x, o.position.z - p.z) < 7 + o.userData.r);
      N.water = ponds.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.R + 8);
    }
    const l = Math.hypot(vx, vz) || 1, off = (a, b, o) => Math.hypot(o.position.x - a, o.position.z - b);
    const clear = (a) => {
      const c = Math.cos(a), s = Math.sin(a), ux = (vx * c - vz * s) / l, uz = (vx * s + vz * c) / l, nx = p.x + ux * .8, nz = p.z + uz * .8;
      if (N.near.some((o) => o.parent && off(nx, nz, o) < o.userData.r + .3 && off(p.x, p.z, o) > off(nx, nz, o)) || D.blocks(_sv2.set(nx, p.y + 1, nz), .3) || N.walls && !walls().open(N.walls, nx, nz) && walls().open(N.walls, p.x, p.z)
        || N.water.some((o) => inPond(o, nx, nz, .3) && !inPond(o, p.x, p.z, .3))) return false;
      vx = ux; vz = uz; return true;
    };
    const s = N.side || 1, pacing = !alert && !home.yard && r <= home.r + 1;
    const way = (pacing ? [0] : [0, .6 * s, 1.2 * s, 1.7 * s, -.6 * s, -1.2 * s, -1.7 * s]).find(clear);   // round it, keeping to the side he started on
    if (way === undefined) { speed = 0; N.stuck = (N.stuck || 0) + dt; if (pacing) home.dir *= -1; else if (!alert && home.yard && N.stuck > 1.5) { N.stuck = 0; home.dir *= -1; const n = home.yard.length; home.i = home.yard.loop ? (home.i + home.dir + n) % n : clamp(home.i + home.dir, 0, n - 1); } }
    else { N.stuck = 0; if (way) N.side = Math.sign(way); }
    if (N.throwT < 0) face = Math.atan2(-vz, vx);
  }
  if (face !== null) {
    const off = angleTo(g.rotation.y, face), lim = (alert ? 7 : 3.4) * dt;
    g.rotation.y += clamp(off, -lim, lim);
    speed *= Math.max(0, Math.cos(off));
  }
  u.speed = (u.speed ?? 0) + (speed - (u.speed ?? 0)) * (1 - Math.exp(-9 * dt));
  if (u.speed < .02) u.speed = 0;
  const go = u.speed * dt, k = 1 - Math.exp(-8 * dt);
  let nx = p.x + Math.cos(g.rotation.y) * go, nz = p.z - Math.sin(g.rotation.y) * go;
  if (go && N.walls?.length && (alert || away < K.drawn)) {   // walls stop him, or he slides along them (if he's somehow in one already, he can get out)
    const C = walls(), shut = (x, z) => !C.open(N.walls, x, z), free = !shut(p.x, p.z), no = free ? shut : (x, z) => C.open(N.walls, p.x, p.z, 0) && !C.open(N.walls, x, z, 0);
    if (no(nx, nz)) { if (!no(nx, p.z)) nz = p.z; else if (!no(p.x, nz)) nx = p.x; else { nx = p.x; nz = p.z; u.speed = 0; } }
  }
  p.x = nx; p.z = nz;
  p.y = Math.max(0, heightAt(p.x, p.z));
  N.move += (Math.min(1, u.speed / K.walk) - N.move) * k;
  N.run += (clamp((u.speed - K.walk) / (K.run - K.walk), 0, 1) - N.run) * k;
  N.alert += ((alert ? 1 : 0) - N.alert) * k;
  u.ph += go / (STRIDE.walk + (STRIDE.run - STRIDE.walk) * N.run);
  if (N.throwT >= 0) {
    N.throwT += dt;
    if (N.throwT >= THROW.release && !N.thrown) { N.thrown = true; u.armed = false; N.let = true; }
    if (N.throwT >= THROW.reload) u.armed = true;   // there's always another one behind his belt
    if (N.throwT >= THROW.time) { N.throwT = -1; N.cd = K.pause * (.8 + .4 * Math.random()); }
  }
  if (N.belchT >= 0) {
    N.belchT += dt;
    if (N.belchT >= BELCH.release && !N.belched) { N.belched = true; N.gasCd = K.gas.again; belch(K.gas, g); }
    if (N.belchT >= BELCH.time) N.belchT = -1;
  }
  if (!N.let) {   // (shaping his body is the dear part) not while he's off the screen or too far off to see move; and the further away, the fewer frames of it
    _sv2.set(p.x, p.y + .9, p.z).project(camera);
    if (away > K.drawn || away > 12 && (_sv2.z > 1 || Math.abs(_sv2.x) > 1.2 || Math.abs(_sv2.y) > 1.3)) { N.skip = 0; return; }
    N.skip = (N.skip || 0) - 1;
    if (N.skip > 0) return;
    N.skip = u.owed === undefined || dt > .04 ? 1 : away > K.drawn * .6 ? 4 : away > K.drawn * .35 ? 3 : away > K.drawn * .2 ? 2 : 1;
  }
  if (N.let) { u.armed = true; }
  guard.pose(g, u, { t, moving: N.move, run: N.run, throwing: N.throwT, belching: N.belchT, alert: N.alert });
  if (N.let) { N.let = false; g.updateMatrixWorld(); (guard.gun ? shoot : throwAt)(guard, _wm.multiplyMatrices(g.matrixWorld, toolMatrix(new THREE.Matrix4())), foe); u.armed = false; }
}
const _sv2 = new THREE.Vector3();
// ---------- The scarecrow's special ability: a decoy ----------
// With Special engaged and him chambered, he shows at the cursor in green (red where he can't go); a click sets him down and he comes
// to life. For `lasts` seconds he runs about, and every enemy within `draw` metres leaves the storm alone and goes for him. Nothing
// they do stops him; what they throw at him hits the storm if it is in the way. Then he drops, and is gone.
// roam: how far he strays from where he was set down; run: metres a second; rise: seconds to come to life; from: how near they must be to
// throw at him; gap: how close they come; fall, lie and fade: seconds of each at the end
const DECOY = { lasts: 8, draw: 36, roam: 8, run: 4.7, rise: .35, from: 17, gap: 2.2, fall: .55, lie: 1, fade: .6 };
const decoys = [], cursor = { x: 0, y: 0, on: false };
function decoyFor(p) {
  let best = null, reach = DECOY.draw;
  for (const d of decoys) { const l = Math.hypot(d.g.position.x - p.x, d.g.position.z - p.z); if (d.t < DECOY.lasts && l < reach) { reach = l; best = d; } }
  return best;
}
// room for him to stand: dry, open ground, clear of walls and anything solid
function decoyRoom(x, z, r = .4) {
  const y = heightAt(x, z);
  if (y < -.05 || seaDepth(x, z) > 0 || !passable(x, z) || groundTop(x, z) > Math.max(0, y) + .3) return false;
  if (ponds.some((o) => inPond(o, x, z, .3)) || D.blocks(_dv.set(x, Math.max(0, y) + 1, z), r) || !walls().open(walls().near(x, z, 3), x, z)) return false;
  return !things.some((o) => { const u = o.userData; return u.r >= .45 && !GUARDS[u.type] && !u.editorHidden && !u.roll && Math.hypot(o.position.x - x, o.position.z - z) < Math.min(u.r, 4) + r - .1; });
}
const _dv = new THREE.Vector3();
function setDecoy(x, z, yaw) {
  const g = new THREE.Mesh(BASE[shape('scarecrowman', scarecrow.scarecrowGeometry)].clone(), objMat);
  g.castShadow = g.receiveShadow = true; g.frustumCulled = false;
  g.position.set(x, Math.max(0, heightAt(x, z)), z); g.rotation.y = yaw;
  g.userData = { type: 'scarecrow', ph: 0, skin: BASE.scarecrowman.userData.skin };
  scene.add(g);
  decoys.push({ g, t: 0, home: { x, z }, v: new THREE.Vector3(), move: 0, to: null, give: 0, jolt: 0, hits: 0 });
  scuff(g.position, 12); straw(_dv.copy(g.position).setY(g.position.y + 1.2), 14);
  scarecrow.poseScarecrow(g, g.userData, { t: 0 });
}
// a wrench, a fork, a can or buckshot reaches him: straw flies, and he carries on
function strikeDecoy(p, r, v) {
  for (const d of decoys) {
    const q = d.g.position;
    if (d.t > DECOY.lasts + DECOY.fall || p.y > q.y + 2.1 + r || p.y < q.y - .2 || Math.hypot(p.x - q.x, p.z - q.z) > .42 + r) continue;
    d.hits++; d.jolt = 1; d.side = Math.sign(v.x * Math.sin(d.g.rotation.y) + v.z * Math.cos(d.g.rotation.y)) || 1;
    straw(_dv.set(q.x, clamp(p.y, q.y + .5, q.y + 1.7), q.z), 9);
    return true;
  }
  return false;
}
// soft little puffs of dirt off the ground round a spot
function scuff(at, n) {
  for (let i = 0; i < n && gasPuffs.length < GAS_MAX; i++) { const a = Math.random() * 6.3, s = .5 + Math.random() * 1.6; gasPuffs.push({ x: at.x + Math.cos(a) * .4, y: at.y + .12, z: at.z + Math.sin(a) * .4, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: .2 + Math.random() * .5, size: .16 + Math.random() * .2, life: .5 + Math.random() * .6, t: 0, a: Math.random() * 6, tone: i % 2 ? 0xc79a52 : 0xb0854a }); }
}
// loose straws, thrown up and falling
const straws = [], STRAWS = 90, strawMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.26, .022, .022), new THREE.MeshLambertMaterial({ color: 0xd8b458 }), STRAWS);
strawMesh.frustumCulled = false; strawMesh.count = 0; strawMesh.raycast = () => {};
scene.add(strawMesh);
function straw(at, n) {
  for (let i = 0; i < n && straws.length < STRAWS; i++) { const a = Math.random() * 6.3, s = .6 + Math.random() * 2.2; straws.push({ p: at.clone(), v: new THREE.Vector3(Math.cos(a) * s, 1 + Math.random() * 2.6, Math.sin(a) * s), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: 4 + Math.random() * 8, t: 1 + Math.random() * .8 }); }
}
function updateStraws(dt) {
  if (!straws.length && !strawMesh.count) return;
  for (let i = straws.length - 1; i >= 0; i--) {
    const s = straws[i], low = Math.max(0, heightAt(s.p.x, s.p.z)) + .03;
    if ((s.t -= dt) <= 0) { straws.splice(i, 1); continue; }
    if (s.p.y > low) { s.v.y -= 7 * dt; s.v.multiplyScalar(Math.exp(-1.6 * dt)); s.p.addScaledVector(s.v, dt); s.r.x += s.w * dt; s.r.z += s.w * .7 * dt; if (s.p.y <= low) { s.p.y = low; s.r.x = s.r.z = 0; } }
  }
  straws.forEach((s, i) => { _so.position.copy(s.p); _so.rotation.copy(s.r); _so.scale.setScalar(Math.min(1, s.t * 3)); _so.updateMatrix(); strawMesh.setMatrixAt(i, _so.matrix); });
  strawMesh.count = straws.length; strawMesh.instanceMatrix.needsUpdate = true;
}
const _so = new THREE.Object3D();
function updateDecoys(dt, t) {
  updateStraws(dt);
  for (let i = decoys.length - 1; i >= 0; i--) {
    const d = decoys[i], { g, home } = d, u = g.userData, p = g.position, over = (d.t += dt) - DECOY.lasts;
    if (over > DECOY.fall + DECOY.lie + DECOY.fade) { dropDecoy(d); decoys.splice(i, 1); continue; }
    d.jolt *= Math.exp(-7 * dt);
    let want = 0;
    if (over < 0 && d.t > DECOY.rise) {
      if ((d.give -= dt) <= 0 || !d.to || Math.hypot(d.to.x - p.x, d.to.z - p.z) < 1) {   // somewhere else to run: away from whoever's nearest, never far from where he was set down
        let near = null, l = 14;
        for (const o of things) if (GUARDS[o.userData.type]) { const q = Math.hypot(o.position.x - p.x, o.position.z - p.z); if (q < l) { l = q; near = o.position; } }
        let best = null, top = -Infinity;
        for (let k = 0; k < 14; k++) {
          const a = Math.random() * Math.PI * 2, r = DECOY.roam * (.45 + .55 * Math.random()), x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r, far = Math.hypot(x - p.x, z - p.z);
          if (far < 3) continue;
          const turn = Math.abs(angleTo(g.rotation.y, Math.atan2(p.z - z, x - p.x)));
          const good = (near ? Math.hypot(x - near.x, z - near.z) : 0) - turn * 1.6 + Math.random() * 3;
          if (good <= top) continue;
          let ok = true;
          for (let s = 1, n = Math.ceil(far / .8); s <= n && ok; s++) ok = decoyRoom(p.x + (x - p.x) * s / n, p.z + (z - p.z) * s / n, .25);
          if (ok) { top = good; best = { x, z }; }
        }
        d.to = best; d.give = best ? 1.1 + Math.random() * .9 : .3;
      }
      if (d.to) {
        const off = angleTo(g.rotation.y, Math.atan2(p.z - d.to.z, d.to.x - p.x));
        g.rotation.y += clamp(off, -8 * dt, 8 * dt);
        want = DECOY.run * Math.max(.15, Math.cos(off));
      }
    }
    const speed = d.speed = over < 0 ? (d.speed ?? 0) + (want - (d.speed ?? 0)) * (1 - Math.exp(-7 * dt)) : (d.speed ?? 0) * Math.exp(-6 * dt);
    d.v.set(Math.cos(g.rotation.y) * speed, 0, -Math.sin(g.rotation.y) * speed);
    const nx = p.x + d.v.x * dt, nz = p.z + d.v.z * dt;
    if (speed > .05 && (decoyRoom(nx, nz, .1) || !decoyRoom(p.x, p.z, .1))) { p.x = nx; p.z = nz; } else if (speed > .05) { d.give = 0; d.speed *= .5; }
    const ground = (x, z) => Math.max(0, heightAt(x, z));
    p.y = ground(p.x, p.z);
    const run = clamp((speed - 1.4) / 2.6, 0, 1), moving = Math.min(1, speed / 1.2);
    u.ph += speed * dt / (scarecrow.STRIDE.walk + (scarecrow.STRIDE.run - scarecrow.STRIDE.walk) * run);
    if (over <= 0) { g.rotation.z = .16 * d.jolt; g.rotation.x = .3 * d.jolt * (d.side ?? 1) * Math.sin(d.t * 22); }
    else {   // the life goes out of him: over on his back, a little bounce, still, then fading
      const k = Math.min(1, over / DECOY.fall), c = Math.cos(g.rotation.y), s = -Math.sin(g.rotation.y), flat = Math.PI / 2 - Math.atan2(ground(p.x - c * 1.5, p.z - s * 1.5) - p.y, 1.5);
      const after = over - DECOY.fall;
      g.rotation.x = 0; g.rotation.z = flat * k * k - (after > 0 && after < .22 ? .09 * Math.sin(after / .22 * Math.PI) : 0);
      p.y += .16 * k;
      if (k === 1 && !d.down) { d.down = true; _dv.set(p.x - c, p.y + .2, p.z - s); scuff(_dv, 16); straw(_dv, 22); }
      const gone = (after - DECOY.lie) / DECOY.fade;
      if (gone > 0) {
        if (!d.fades) { d.fades = objMat.clone(); d.fades.transparent = true; g.material = d.fades; g.castShadow = false; }
        d.fades.opacity = 1 - gone;
      }
    }
    if (!d.down && (camera.position.distanceToSquared(p) < 28 ** 2 || (d.turn = !d.turn))) scarecrow.poseScarecrow(g, u, { t, moving, run });   // (further off, every other frame will do)
  }
  showDecoy();
}
function dropDecoy(d) { scene.remove(d.g); d.g.geometry.dispose(); d.fades?.dispose(); }
function clearDecoys() { decoys.forEach(dropDecoy); decoys.length = straws.length = 0; }
// Where he'd go: the ground under the cursor, or as far that way as Fling reaches
let decoyGhost = null;
// the same shape, every point pushed `by` metres outward: seen from inside out, it's an outline
function swollen(geo, by) {
  const P = geo.attributes.position, N = geo.attributes.normal, sum = new Map(), out = new Float32Array(P.count * 3), key = (i) => P.getX(i).toFixed(4) + P.getY(i).toFixed(4) + P.getZ(i).toFixed(4);
  for (let i = 0; i < P.count; i++) { const k = key(i), s = sum.get(k) ?? [0, 0, 0]; s[0] += N.getX(i); s[1] += N.getY(i); s[2] += N.getZ(i); sum.set(k, s); }
  for (let i = 0; i < P.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; out[i * 3] = P.getX(i) + s[0] / l * by; out[i * 3 + 1] = P.getY(i) + s[1] / l * by; out[i * 3 + 2] = P.getZ(i) + s[2] / l * by; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); if (geo.index) g.setIndex(geo.index);
  return g;
}
const decoyNext = () => { const e = armed === 'special' && specials[specialMenu.idx()]; return e && e.type === 'scarecrow' ? e : null; };
function decoySpot(cx, cy, out) {
  const hit = groundAt(cx, cy, out);
  if (!hit) out.copy(ray.ray.direction).setY(0).normalize().multiplyScalar(1e3).add(st.p);
  const dx = out.x - st.p.x, dz = out.z - st.p.z, l = Math.hypot(dx, dz) || 1, far = tbl(THROW_RANGE, st.vis);
  if (l > far) { out.x = st.p.x + dx / l * far; out.z = st.p.z + dz / l * far; }
  out.y = groundTop(out.x, out.z);
  return decoyRoom(out.x, out.z);
}
const decoyYaw = (p) => Math.atan2(p.z - camera.position.z, camera.position.x - p.x);   // (facing you)
function showDecoy() {
  const on = started && cursor.on && !TUNE.freeCam && !!decoyNext();
  document.body.classList.toggle('placing', on);
  if (!on) { if (decoyGhost) decoyGhost.visible = false; return; }
  if (!decoyGhost) {
    decoyGhost = new THREE.Mesh(BASE[shape('scarecrow', scarecrow.poledGeometry)], objMat.clone());
    decoyGhost.frustumCulled = false; decoyGhost.raycast = () => {};
    decoyGhost.add(new THREE.Mesh(swollen(decoyGhost.geometry, .045), new THREE.MeshBasicMaterial({ side: THREE.BackSide })));
    decoyGhost.children[0].frustumCulled = false; decoyGhost.children[0].raycast = () => {};
    scene.add(decoyGhost);
    shape('scarecrowman', scarecrow.scarecrowGeometry);   // (made ready now, not as he lands)
  }
  const ok = decoySpot(cursor.x, cursor.y, decoyGhost.position), m = decoyGhost.material;
  decoyGhost.visible = true; decoyGhost.rotation.y = decoyYaw(decoyGhost.position);
  decoyGhost.updateMatrixWorld();   // (the outline stands a little behind him, so only its rim shows)
  const rim = decoyGhost.children[0].position.copy(camera.position); decoyGhost.worldToLocal(rim).setY(rim.y - 1.2).normalize().multiplyScalar(-.45);
  m.color.setHex(ok ? 0xe0ffe0 : 0xffc8c0); m.emissive.setHex(ok ? 0x0c4a16 : 0x5a1410);
  decoyGhost.children[0].material.color.setHex(ok ? 0x2cff3c : 0xff2a2a);
}
function placeDecoy(cx, cy) {
  const at = new THREE.Vector3();
  if (!decoySpot(cx, cy, at)) { toast("Can't place him there", 'cooldown'); return; }
  const [e] = specials.splice(specialMenu.idx(), 1), k = held.indexOf(e.mesh);
  if (k >= 0) { held.splice(k, 1); dropMesh(e.mesh); }
  tally.thrown++;
  setDecoy(at.x, at.z, decoyYaw(at));
  updateBar();
}
// a wrench or a pitchfork leaves his hand, aimed at where the storm will be: turn hard enough and it misses
const preyAt = (foe) => foe ? { p: foe.g.position, v: foe.v, y: foe.g.position.y + 1.15 } : { p: st.p, v: st.v, y: st.base + Math.min(H * .45, 2 + H * .12) };
function throwAt(guard, from, foe) {   // foe: the scarecrow, if it's him he's after
  const { K } = guard, m = new THREE.Mesh(BASE[shape(...guard.missile)], objMat);
  m.castShadow = true;
  from.decompose(m.position, m.quaternion, m.scale); m.scale.setScalar(1);
  const to = preyAt(foe), dist = Math.hypot(to.p.x - m.position.x, to.p.z - m.position.z), T = clamp(dist / K.speed, foe ? .12 : .35, 2.2), G = K.gravity;
  const x = to.p.x + to.v.x * T * .85, z = to.p.z + to.v.z * T * .85, y = to.y;
  m.userData = { guard, t: 0, v: new THREE.Vector3((x - m.position.x) / T, (y - m.position.y) / T + G * T / 2, (z - m.position.z) / T), spin: -15 };
  if (guard.tip) m.quaternion.setFromUnitVectors(_X1, _sv2.copy(m.userData.v).normalize());   // (a fork flies points first)
  scene.add(m);
  wrenches.push(m);
  tails.push({ m, p: m.position.clone(), v: m.userData.v.clone(), t: 0, off: Infinity, len: 0 });
}
const _X1 = new THREE.Vector3(1, 0, 0);
// Both barrels: a flash and smoke at the muzzle, and a pattern of pellets that flies straight at where the storm will be,
// opening out as it goes. If any of the pattern reaches the funnel, that's a hit
const blasts = [], PELLETS = 160, pelletMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.32, .045, .045), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), PELLETS);
pelletMesh.frustumCulled = false; pelletMesh.count = 0;
scene.add(pelletMesh);
const blastGeo = new THREE.IcosahedronGeometry(.13, 0).scale(1.9, 1, 1), blastMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
function shoot(guard, from, foe) {
  const S = guard.K.shot, at = guard.gun.clone().applyMatrix4(from), to = preyAt(foe), T = Math.hypot(to.p.x - at.x, to.p.z - at.z) / S.speed;
  const v = new THREE.Vector3(to.p.x + to.v.x * T * .85 - at.x, to.y - at.y, to.p.z + to.v.z * T * .85 - at.z).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(_X1, v), side = new THREE.Vector3(-v.z, 0, v.x).normalize(), up = side.clone().cross(v);
  const flash = new THREE.Mesh(blastGeo, blastMat);
  flash.position.copy(at).addScaledVector(v, .2); flash.quaternion.copy(q); flash.scale.setScalar(.8 + Math.random() * .5);
  scene.add(flash);
  const pellets = Array.from({ length: S.pellets }, (_, i) => { const a = i * 2.4 + Math.random() * .5, r = Math.sqrt((i + .5) / S.pellets); return { a: Math.cos(a) * r, b: Math.sin(a) * r, lag: Math.random() * 1.2 }; });
  blasts.push({ guard, S, at, p: at.clone(), v, q, side, up, flash, pellets, t: 0 });
  D.fx('shot', at, clamp(1.1 - at.distanceTo(camera.position) / 130, .15, 1));
  for (let i = 0; i < 9 && gasPuffs.length < GAS_MAX; i++) { const s = 1 + Math.random() * 4; gasPuffs.push({ x: at.x, y: at.y, z: at.z, vx: v.x * s + Math.random() - .5, vz: v.z * s + Math.random() - .5, vy: .2 + Math.random() * .5, size: .14 + Math.random() * .2, life: .5 + Math.random() * .6, t: 0, a: Math.random() * 6, tone: i % 2 ? 0xc9c5bb : 0xa9a59c }); }
}
// Something hit the storm: it loses that share of its level's growth, and the edge of the screen flashes red to match (HURT_FLASH)
let hurting = 0;
function struck(share) {
  const i = Math.min(MASS.length - 2, Math.floor(st.lvl));
  shrink(share * (MASS[i + 1] - MASS[i]));
  hurting = Math.min(1, hurting + Math.max(HURT_FLASH.least, share * 100 * HURT_FLASH.per));
}
function updateHurt(dt) {
  if (!hurting) return;
  $('hurt').style.opacity = hurting.toFixed(3);
  hurting = Math.max(0, hurting - dt / HURT_FLASH.fade);
  if (!hurting) $('hurt').style.opacity = 0;
}
const _po = new THREE.Object3D();
function updateBlasts(dt) {
  if (!blasts.length && !pelletMesh.count) return;
  let n = 0;
  for (let i = blasts.length - 1; i >= 0; i--) {
    const B = blasts[i], { S, p } = B, K = B.guard.K;
    B.t += dt;
    if (B.flash && B.t > .07) { scene.remove(B.flash); B.flash = null; }
    p.addScaledVector(B.v, S.speed * dt);
    const gone = p.distanceTo(B.at), R = S.wide + S.grow * gone, hf = clamp((p.y - st.base) / H, 0, 1);
    if (!B.spent && p.y - R < st.base + H && Math.hypot(p.x - st.p.x, p.z - st.p.z) < funnelR(hf) + R) {
      B.spent = true;
      struck(K.damage);
      st.shake = Math.max(st.shake, .55);
      D.fx('sparks', p, 5); D.fx('dust', p, 2);
      toast(B.guard.hit, 'hurt');
    }
    if (!B.spent && strikeDecoy(p, R, B.v)) B.spent = true;
    if (!B.spent && B.t > .03 && metWall(p, B.v, dt * S.speed, .3)) { B.spent = true; D.fx('sparks', p, 3); D.fx('dust', p, 2); }   // it peppers a wall
    if (B.spent || gone > S.reach) { if (B.flash) scene.remove(B.flash); blasts.splice(i, 1); continue; }
    for (const q of B.pellets) {
      if (q.down || n >= PELLETS) continue;
      _po.position.copy(p).addScaledVector(B.side, q.a * R).addScaledVector(B.up, q.b * R).addScaledVector(B.v, -Math.min(q.lag, gone));
      if (_po.position.y < Math.max(0, heightAt(_po.position.x, _po.position.z))) { q.down = true; D.fx('dust', _po.position, 1); continue; }
      _po.quaternion.copy(B.q); _po.updateMatrix();
      pelletMesh.setMatrixAt(n++, _po.matrix);
    }
  }
  pelletMesh.count = n; pelletMesh.instanceMatrix.needsUpdate = true;
}
const _wh = new THREE.Vector3();
function updateWrenches(dt) {
  for (let i = wrenches.length - 1; i >= 0; i--) {
    const m = wrenches[i], u = m.userData, p = m.position, { K, tip = 0, hit } = u.guard;
    u.t += dt;
    if (u.stands) { if ((u.stands -= dt) <= 0) { D.fx('dust', p, .6); scene.remove(m); wrenches.splice(i, 1); } continue; }   // a fork stuck in the ground
    p.addScaledVector(u.v, dt); p.y -= K.gravity * dt * dt / 2; u.v.y -= K.gravity * dt;
    if (tip && !u.spent) m.quaternion.setFromUnitVectors(_X1, _sv2.copy(u.v).normalize()); else m.rotateZ(u.spin * dt);
    if (!u.spent && u.t > .06) {   // a wall stops it: a fork sticks in, anything else bounces off
      const head = _wh.copy(p); if (tip) head.addScaledVector(_sv2.copy(u.v).normalize(), tip);
      if (metWall(head, u.v, dt, .2)) {
        D.fx('clang', head, .5); D.fx('dust', head, .8);
        if (tip) { u.stands = 2.5; continue; }
        u.spent = true; u.v.multiplyScalar(-.25); u.spin = 12;
      }
    }
    const hf = clamp((p.y - st.base) / H, 0, 1);
    if (!u.spent && p.y < st.base + H && Math.hypot(p.x - st.p.x, p.z - st.p.z) < funnelR(hf) + .5) {   // it strikes the funnel, and glances off
      u.spent = true;
      struck(K.damage);
      st.shake = Math.max(st.shake, .55);
      D.fx('clang', p, .8); D.fx('sparks', p, 1);
      toast(hit, 'hurt');
      const a = Math.atan2(p.z - st.p.z, p.x - st.p.x) + (Math.random() - .5);
      u.v.set(Math.cos(a) * 9, 5, Math.sin(a) * 9); u.spin = 20;
    }
    if (!u.spent && strikeDecoy(tip ? _wh.copy(u.v).normalize().multiplyScalar(tip).add(p) : p, .15, u.v)) { u.spent = true; u.v.multiplyScalar(-.15); u.v.y = 2.5; u.spin = 14; }
    if (tip && !u.spent) {
      _sv2.copy(u.v).normalize().multiplyScalar(tip).add(p);
      if (_sv2.y < Math.max(0, heightAt(_sv2.x, _sv2.z)) - .12) { D.fx('dust', _sv2, .8); u.stands = 2.5; continue; }
    }
    if (p.y <= Math.max(0, heightAt(p.x, p.z)) + .08 || u.t > 6) {   // spent: it bites into the dirt and is gone
      if (u.t <= 6) D.fx('dust', p, 1);
      scene.remove(m); wrenches.splice(i, 1);
    }
  }
}
// The tail behind anything thrown at the storm: a ribbon laid back along the path it has just flown. It stretches out as the
// thing leaves the hand, and draws in again as it nears the storm (or at once, when it hits something). One mesh for all of them.
// long: metres at its longest; grow: seconds to stretch out; near: metres from the funnel at which it starts to draw in;
// wide: metres across at the front; gone: seconds to vanish after a hit
const TAIL = { long: 8, grow: .25, near: 8, wide: .2, gone: .12, front: [1, .95, .8], back: [1, .42, .12], alpha: .85 };
const tails = [], TAILS = 24, TAIL_CUTS = 12, tailGeo = new THREE.BufferGeometry();
{
  const n = TAILS * (TAIL_CUTS + 1) * 2, idx = [];
  tailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  tailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  for (let i = 0; i < TAILS; i++) for (let j = 0; j < TAIL_CUTS; j++) { const a = (i * (TAIL_CUTS + 1) + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tailGeo.setIndex(idx); tailGeo.setDrawRange(0, 0);
}
const tailMesh = new THREE.Mesh(tailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
tailMesh.frustumCulled = false; tailMesh.visible = false; tailMesh.renderOrder = 1; tailMesh.raycast = () => {};
scene.add(tailMesh);
const _tp = new THREE.Vector3(), _td = new THREE.Vector3(), _ts = new THREE.Vector3();
function updateTails(dt) {
  if (!tails.length) { tailMesh.visible = false; return; }
  const P = tailGeo.attributes.position, C = tailGeo.attributes.color;
  let n = 0;
  for (let i = tails.length - 1; i >= 0; i--) {
    const t = tails[i], u = t.m.userData, G = u.guard.K.gravity;
    if (t.m.parent && !u.spent && !u.stands) {
      t.p.copy(t.m.position); t.v.copy(u.v); t.t = u.t;
      const off = Math.hypot(t.p.x - st.p.x, t.p.z - st.p.z) - funnelR(clamp((t.p.y - st.base) / H, 0, 1));
      t.off = Math.min(t.off, Math.max(0, off));   // (its nearest yet: a tail that has drawn in doesn't stretch again as it flies on past)
      t.len = TAIL.long * Math.min(1, u.t / TAIL.grow) * Math.min(1, t.off / TAIL.near);
    } else if ((t.len -= Math.max(t.len, 1) * dt / TAIL.gone) <= .05) { tails.splice(i, 1); continue; }
    if (n >= TAILS) continue;
    const back = Math.min(t.t, t.len / Math.max(1, t.v.length()));   // how many seconds of its flight the tail covers
    for (let j = 0; j <= TAIL_CUTS; j++) {
      const k = j / TAIL_CUTS, s = back * k, o = (n * (TAIL_CUTS + 1) + j) * 2;
      _tp.copy(t.p).addScaledVector(t.v, -s); _tp.y -= G * s * s / 2;
      _td.copy(t.v); _td.y += G * s;
      _ts.subVectors(camera.position, _tp); const far = _ts.length();
      _ts.cross(_td).normalize().multiplyScalar(clamp(far * .006, TAIL.wide, .6) / 2 * (1 - k));   // (never too thin to see from far off)
      P.setXYZ(o, _tp.x + _ts.x, _tp.y + _ts.y, _tp.z + _ts.z); P.setXYZ(o + 1, _tp.x - _ts.x, _tp.y - _ts.y, _tp.z - _ts.z);
      const c = q => TAIL.front[q] + (TAIL.back[q] - TAIL.front[q]) * k, a = TAIL.alpha * (1 - k * k);
      C.setXYZW(o, c(0), c(1), c(2), a); C.setXYZW(o + 1, c(0), c(1), c(2), a);
    }
    n++;
  }
  tailMesh.visible = n > 0; tailGeo.setDrawRange(0, n * TAIL_CUTS * 6);
  P.needsUpdate = C.needsUpdate = true;
}
// Trailer Trash's belch: a cloud of gas that rolls toward where the storm's heading, spreading and slowing. If it touches the
// storm, the storm moves at K.gas.slow of its speed for K.gas.hold seconds (st.gassed counts down in step())
const gasClouds = [], GAS_TONES = [0xb8741c, 0x9a5a18, 0xc98a2c, 0x7a4a1a];
// its puffs: round, see-through, swelling and rising as they fade
const gasPuffs = [], GAS_MAX = 160, gasMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: .52, depthWrite: false }), GAS_MAX);
gasMesh.frustumCulled = false; gasMesh.count = 0; gasMesh.setColorAt(0, new THREE.Color());
scene.add(gasMesh);
const _go = new THREE.Object3D(), _gc = new THREE.Color();
function drawGas(dt) {
  if (!gasPuffs.length && !gasMesh.count) return;
  for (let i = gasPuffs.length - 1; i >= 0; i--) if ((gasPuffs[i].t += dt) > gasPuffs[i].life) gasPuffs.splice(i, 1);
  gasPuffs.forEach((q, i) => {
    const f = q.t / q.life, drift = Math.exp(-1.5 * dt);
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= drift; q.vz *= drift;
    _go.position.set(q.x, q.y, q.z); _go.rotation.set(q.a, q.a * 2 + q.t, 0);
    _go.scale.setScalar(q.size * (.45 + .75 * Math.sqrt(f)) * (1 - f ** 4)); _go.scale.y *= .8; _go.updateMatrix();
    gasMesh.setMatrixAt(i, _go.matrix); gasMesh.setColorAt(i, _gc.setHex(q.tone));
  });
  gasMesh.count = gasPuffs.length;
  gasMesh.instanceMatrix.needsUpdate = gasMesh.instanceColor.needsUpdate = true;
}
function belch(G, g) {
  const a = g.rotation.y, x = g.position.x + Math.cos(a) * .35, z = g.position.z - Math.sin(a) * .35, T = clamp(Math.hypot(st.p.x - x, st.p.z - z) / G.speed, .2, 1);
  const dx = st.p.x + st.v.x * T * .85 - x, dz = st.p.z + st.v.z * T * .85 - z, l = Math.hypot(dx, dz) || 1;
  gasClouds.push({ G, x, z, y: g.position.y + 1.55, vx: dx / l * G.speed, vz: dz / l * G.speed, t: 0, puff: 0 });
}
function updateGas(dt) {
  if (st.gassed > 0) st.gassed -= dt;
  for (let i = gasClouds.length - 1; i >= 0; i--) {
    const c = gasClouds[i], { G } = c, k = Math.exp(-G.drag * dt);
    c.t += dt;
    if (c.t > G.lasts) { gasClouds.splice(i, 1); continue; }
    c.x += c.vx * dt; c.z += c.vz * dt; c.vx *= k; c.vz *= k;
    if (walls().inside(walls().near(c.x, c.z, 2), c.x, c.y, c.z)) { c.x -= c.vx * dt / k; c.z -= c.vz * dt / k; c.vx = c.vz = 0; }   // it stops against a wall
    const R = .5 + (G.size - .5) * (1 - Math.exp(-1.8 * c.t)), ground = Math.max(0, heightAt(c.x, c.z));
    if (c.t < G.lasts - .6) for (c.puff += 48 * dt; c.puff >= 1; c.puff--) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R * .8;
      if (gasPuffs.length < GAS_MAX) gasPuffs.push({ x: c.x + Math.cos(a) * d, y: Math.max(ground + .35, c.y + (Math.random() - .5) * R * .9), z: c.z + Math.sin(a) * d, vx: c.vx * .5, vz: c.vz * .5, vy: .15 + Math.random() * .4,
        size: .3 + R * .27 * (.7 + .6 * Math.random()), life: .8 + Math.random() * .7, t: 0, a: Math.random() * 6, tone: GAS_TONES[Math.floor(Math.random() * 4)] });
    }
    const gap = Math.hypot(c.x - st.p.x, c.z - st.p.z);
    if (!c.hit && gap < R + W * .6 && walls().sees(walls().near(c.x, c.z, R + W), c.x, c.y, c.z, st.p.x, c.y, st.p.z, gap - W * .6)) { c.hit = true; st.gassed = G.hold; }   // (the Slowed alert: updateModes)
  }
  drawGas(dt);
}
// A red exclamation mark over every enemy who's after the storm (.mark in index.html), for as long as he is; it's drawn over
// everything, so he can be picked out behind a building too, and is MARK[0] to MARK[1] pixels tall however far off he is, up to MARK[2] metres from the storm
const marks = new Map(), MARK = [20, 40, 25 * CELL];
function angry(g) {
  let m = marks.get(g);
  if (!m) {
    const el = document.createElement('div');
    el.className = 'mark'; el.style.visibility = 'hidden'; el.append(document.createElement('i')); el.firstChild.textContent = '!';
    document.body.append(el);
    marks.set(g, m = { el, h: 0 });
  }
  m.on = true;
}
// the point just over someone's head as he's now posed, leaning and bobbing with him
function overHead(g, out) {
  const c = g.userData.crown;
  if (!c) { out.copy(g.position); out.y += 2; return out; }
  g.updateWorldMatrix(true, false);
  return out.copy(c).applyMatrix4(g.matrixWorld);
}
function placeMarks(still) {   // still: the game is paused, so nobody has had his say
  for (const [g, m] of marks) {
    if (!m.on && !still || !g.parent) { m.el.remove(); marks.delete(g); continue; }   // (he's given up, or been carried off)
    m.on = false;
    overHead(g, _bv).project(camera);
    const x = _bv.x, y = _bv.y, away = _bv.z > 1 || Math.hypot(g.position.x - st.p.x, g.position.z - st.p.z) > MARK[2];
    overHead(g, _bv).y += .9; _bv.project(camera);
    m.h = Math.round(clamp((_bv.y - y) * .5 * innerHeight, MARK[0], MARK[1]));
    m.el.style.visibility = away ? 'hidden' : '';
    m.el.style.fontSize = m.h + 'px';
    m.el.style.transform = `translate(${Math.round((x * .5 + .5) * innerWidth)}px,${Math.round((-y * .5 + .5) * innerHeight)}px) translate(-50%,-100%)`;
  }
}
// a speech bubble over someone's head, following him (.bubble in index.html)
const bubbles = [], _bv = new THREE.Vector3();
function shout(g, words, friend = false) {
  const el = document.createElement('div');
  el.className = friend ? 'bubble friend' : 'bubble'; el.textContent = words; el.style.visibility = 'hidden';
  document.body.append(el);
  bubbles.push({ el, g, until: performance.now() + ROUGHNECK.speech * 1000 });
}
function placeBubbles() {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    if (performance.now() > b.until || !b.g.parent) { b.el.remove(); bubbles.splice(i, 1); continue; }
    overHead(b.g, _bv).project(camera);
    b.el.style.visibility = _bv.z > 1 ? 'hidden' : '';
    b.el.style.transform = `translate(${Math.round((_bv.x * .5 + .5) * innerWidth)}px,${Math.round((-_bv.y * .5 + .5) * innerHeight)}px) translate(-50%,-100%) translateY(${-9 - (marks.has(b.g) ? marks.get(b.g).h + 3 : 0)}px)`;
  }
}
// The first time each kind of enemy comes for you (or you come near the Stormchasers, or the Dusty Drifter or the Lonely Lookout: theirs are blue), his portrait and name pop up between the storm's foot and the action bar, stay
// PORTRAIT.hold seconds and slowly fade. If you meet two at once, the second waits for the first to go.
// The first time you pick up each kind of special item (SPECIAL_ITEMS) it's shown the same way, in hot pink.
const SPECIAL_ITEMS = new Set(['camcorder', 'greasebucket', 'scarecrow']);
const FRIENDS = { drifter: drifter.poseDrifter, ranger: ranger.poseRanger, sasquatch: sasquatch.poseSasquatch };   // people who mean no harm, and how each is posed
const between2 = ([a, b]) => a + Math.random() * (b - a);
const giant = { g: null, wait: between2(SASQUATCH.first), n: 0, haunts: null, last: null };   // the Sasquatch, seconds till he shows up, how many visits so far, and the places he has (updateGiant)
const hitcher = { g: null, wait: 1, n: 0 };   // the Dusty Drifter on the road, seconds till the next, how many so far (updateHitcher)
const chaser = { g: null, wait: STORMCHASER.first, n: 0, warm: 0, footage: 0 };   // the Stormchasers' van, seconds till the next, how many so far, how much of it is built, and the seconds of footage it has (updateChasers)
const met = new Set(), meetQueue = [], FADE_OUT = 1.2;   // (seconds; #meet in index.html)
let portraits = {}, meeting = null;
function makePortraits() {
  const crew = (who, at, face) => ({ geometry: BASE[shape('vanrest:' + who, () => chase.manGeometry(who))], pose: (m, u) => chase.posePortrait(m, u, who), at, face });
  try { portraits = takePortraits({ ...Object.fromEntries([...Object.keys(GUARDS), ...Object.keys(FRIENDS)].map((k) => [k, { geometry: BASE[shape(k, TYPES[k].shape)], pose: GUARDS[k]?.pose ?? FRIENDS[k] }])), stormchaser: [crew('passenger', .21, -.25), crew('driver', -.25, .12)], ...Object.fromEntries([...SPECIAL_ITEMS].map((k) => [k, { geometry: bake(TYPES[k].build({})) }])) }); } catch (e) { console.warn('No enemy portraits:', e); }
}
// The items' pictures in the Fling, Hurl and Special wheels (icons.js): of everything the storm can throw or use. Taken on the
// start screen, a few each frame; one that's needed sooner is taken there and then.
const icons = new Map(), WHOLE = { watertower: 'struct:waterTower', silo: 'struct:silo', shack: 'struct:shack', outhouse: 'struct:outhouse' };
let iconCam = null, iconQueue = null;
function itemIcon(type) {
  if (!icons.has(type)) {
    iconCam ??= iconMaker();
    let pic = null;
    try {
      const bust = (GUARDS[type] || FRIENDS[type]) && [...(portraits[type]?.querySelectorAll('canvas') || [])].find((c) => !c.classList.contains('glow'));
      pic = bust ? iconCam.bust(bust) : iconCam.make(type, bake(type === 'post' ? TYPES.post.build({}) : modelBuild(WHOLE[type] || 'type:' + type, { variant: 0 }).parts));
    } catch (e) { console.warn('No icon for', type, e); }
    icons.set(type, pic);
  }
  return icons.get(type);
}
function takeIcons() {
  iconQueue ??= Object.keys(TYPES).filter((k) => NAMES[k] && !NO_AMMO.has(k) && !NOT_HELD.has(k) && (!TYPES[k].structure || WHOLE[k]));
  for (const t0 = performance.now(); iconQueue.length && performance.now() - t0 < 8;) itemIcon(iconQueue.shift());
  if (!iconQueue.length && iconCam) { iconCam.done(); iconCam = null; }
}
function meet(type) { if (!met.has(type)) { met.add(type); if (portraits[type]) meetQueue.push(type); } }
function updateMeet(dt) {
  if (!meeting && !meetQueue.length) return;
  const el = $('meet');
  if (!meeting) {
    meeting = { type: meetQueue.shift(), t: 0 };
    const name = document.createElement('div');
    name.className = 'name'; name.textContent = (SPECIAL_ITEMS.has(meeting.type) ? 'Special Item: ' : '') + NAMES[meeting.type];
    el.replaceChildren(name, portraits[meeting.type]);
    el.classList.toggle('friend', !!FRIENDS[meeting.type]); el.classList.toggle('special', SPECIAL_ITEMS.has(meeting.type)); el.classList.add('on');
  }
  meeting.t += dt;
  if (meeting.t > PORTRAIT.hold) el.classList.remove('on');
  if (meeting.t > PORTRAIT.hold + FADE_OUT) { meeting = null; el.replaceChildren(); return; }
  // as big as fits between the two
  const bar = $('actionbar').getBoundingClientRect().top, foot = (1 - _bv.set(st.p.x, st.base, st.p.z).project(camera).y) / 2 * innerHeight, size = Math.round(clamp(bar - foot - 62, 110, 230) * .9);
  el.style.bottom = Math.round(innerHeight - bar + 14) + 'px';
  el.lastChild.style.width = size * el.lastChild.wide + 'px'; el.lastChild.style.height = size + 'px';
}
function forgetMet() { met.clear(); meetQueue.length = 0; meeting = null; $('meet').classList.remove('on'); $('meet').replaceChildren(); }
function clearWrenches() { clearDecoys(); keepers.clear(); hitcher.g = null; hitcher.wait = 1; giant.g = giant.haunts = giant.last = null; giant.wait = between2(SASQUATCH.first); chaser.g = null; chaser.wait = STORMCHASER.first; chaser.footage = 0; for (const m of wrenches) scene.remove(m); wrenches.length = tails.length = 0; for (const b of bubbles) b.el.remove(); bubbles.length = 0; for (const m of marks.values()) m.el.remove(); marks.clear(); gasClouds.length = gasPuffs.length = knocked.length = 0; st.gassed = 0; for (const B of blasts) if (B.flash) scene.remove(B.flash); blasts.length = 0; }
// Three round every derrick that stands on its own, evenly spaced (none for derricks close together, nor for the pumps), nearest the
// start first. Added after everything else and from numbers of its own, so nothing in the world (or in saved maps, which know things
// by their order) shifts.
const DERRICK_CLUSTER = { x: -88, z: 314 };   // map.js stands two more derricks beside this one, after this runs
function placeRoughneck() {
  const rigs = things.filter((g) => g.userData.type === 'derrick').sort((a, b) => Math.hypot(a.position.x, a.position.z) - Math.hypot(b.position.x, b.position.z));
  const gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  const alone = rigs.filter((d) => gap(d.position, DERRICK_CLUSTER) > 40 && rigs.every((o) => o === d || gap(o.position, d.position) > 40));
  const keep = seed;
  seed = 18590;
  for (const rig of alone) for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3, r = rig.userData.r + 1.5;
    const g = spawn('roughneck', rig.position.x + Math.cos(a) * r, rig.position.z + Math.sin(a) * r, -a - Math.PI / 2);
    g.userData.mapId = 't' + (things.length - 1) + ':roughneck';
  }
  seed = keep;
}

// the Stormchasers' van, piece by piece: [name, shape, the joint it turns on]
const VAN_PARTS = [['van', chase.vanGeometry, null], ['vanfront', () => chase.frontWheelGeometry(1), 'front'], ['vanfrontL', () => chase.frontWheelGeometry(-1), 'frontL'], ['vanrear', chase.rearWheelsGeometry, 'rear'],
  ['vanradar', chase.radarGeometry, 'radar'], ['vanman:driver', () => chase.seatedGeometry('driver'), 'driver'], ['vanman:passenger', () => chase.seatedGeometry('passenger'), 'passenger']];
const TYPES = {
  roughneck: { req:PHYS.lift.roughneck, gain:5, r:.45, large:true, shape:roughneck.roughneckGeometry, build:()=>[P(shape('roughneck',roughneck.roughneckGeometry),0xffffff,0,0,0,1,1,1)] },
  hayseed: { req:PHYS.lift.hayseed, gain:5, r:.48, large:true, shape:hayseed.hayseedGeometry, build:()=>[P(shape('hayseed',hayseed.hayseedGeometry),0xffffff,0,0,0,1,1,1)] },
  trailertrash: { req:PHYS.lift.trailertrash, gain:5, r:.48, large:true, shape:trailertrash.trailertrashGeometry, build:()=>[P(shape('trailertrash',trailertrash.trailertrashGeometry),0xffffff,0,0,0,1,1,1)] },
  bumpkin: { req:PHYS.lift.bumpkin, gain:5, r:.48, large:true, shape:bumpkin.bumpkinGeometry, build:()=>[P(shape('bumpkin',bumpkin.bumpkinGeometry),0xffffff,0,0,0,1,1,1)] },
  miner: { req:PHYS.lift.miner, gain:5, r:.48, large:true, shape:miner.minerGeometry, build:()=>[P(shape('miner',miner.minerGeometry),0xffffff,0,0,0,1,1,1)] },
  drifter: { req:PHYS.lift.drifter, gain:5, r:.5, large:true, shape:drifter.drifterGeometry, build:()=>[P(shape('drifter',drifter.drifterGeometry),0xffffff,0,0,0,1,1,1)] },
  ranger: { req:PHYS.lift.ranger, gain:5, r:.45, large:true, shape:ranger.rangerGeometry, build:()=>[P(shape('ranger',ranger.rangerGeometry),0xffffff,0,0,0,1,1,1)] },
  biker: { req:PHYS.lift.biker, gain:5, r:.45, large:true, shape:biker.bikerGeometry, build:()=>[P(shape('biker',biker.bikerGeometry),0xffffff,0,0,0,1,1,1)] },
  biker2: { req:PHYS.lift.biker2, gain:6, r:.5, large:true, shape:biker2Geometry, build:()=>[P(shape('biker2',biker2Geometry),0xffffff,0,0,0,1,1,1)] },
  biker3: { req:PHYS.lift.biker3, gain:5, r:.45, large:true, shape:biker3Geometry, build:()=>[P(shape('biker3',biker3Geometry),0xffffff,0,0,0,1,1,1)] },
  sasquatch: { req:PHYS.lift.sasquatch, gain:8, r:.7, large:true, shape:sasquatch.sasquatchGeometry, build:()=>[P(shape('sasquatch',sasquatch.sasquatchGeometry),0xffffff,0,0,0,1,1,1)] },
  // on his post in a field (scarecrow.js): a special item. Brought to life he's scarecrow.scarecrowGeometry(), posed by poseScarecrow()
  scarecrow: { req:PHYS.lift.scarecrow, gain:2, r:.6, noSpawn:true, build:()=>[P(shape('scarecrow',scarecrow.poledGeometry),0xffffff,0,0,0,1,1,1)] },
  bear: { req:1, gain:5, r:1.05, pivots:bearJoints, build:bearParts },
  speedlimit: { req:0, gain:1, r:.52, build:({variant=0}={})=>highwaySign(false,variant) },
  route90: { req:0, gain:1, r:.57, build:()=>highwaySign(true,0) },
  outhouse: { gain:5, r:1.18, structure:'outhouse', whole:'floor', planks:5, noSpawn:true, build:()=>[] },
  coyote: { req:0, gain:2, r:.65, pivots:coyoteJoints, build:coyoteParts },
  compressor: {req:1.35,gain:6,r:1.5,build:({site}={})=>yardEquipment('compressor',site)},
  cablereel: {req:0.55,gain:3,r:0.84,build:({site}={})=>yardEquipment('cablereel',site)},
  timberpile: {req:1.1,gain:5,r:1.63,build:({site}={})=>yardEquipment('timberpile',site)},
  drumpallet: {req:0.82,gain:4,r:0.95,build:({site}={})=>yardEquipment('drumpallet',site)},
  worklight: {req:0.24,gain:2,r:0.71,build:({site}={})=>yardEquipment('worklight',site)},
  toolbench: {req:0.48,gain:3,r:1.17,build:({site}={})=>yardEquipment('toolbench',site)},
  tnt: { req:.3, gain:3, r:.8, build:()=>[P(shape('tnt',tntGeometry),0xffffff,0,0,0,1,1,1)] },   // the miners' stack of TNT, and what sets it off (explosives.js)
  plunger: { req:0, gain:2, r:.42, build:()=>[P(shape('plunger',plungerGeometry),0xffffff,0,0,0,1,1,1)] },
  // a tumbleweed: an airy ball of thin curved twigs (one of 4 shapes, models.js), any way up
  tumbleweed: { req: 0, gain: 1, r: 0.5, build: ({ variant } = {}) => {
    const s = rr(0.8, 1.2), v = variant ?? Math.floor(s * 1e5) % 4, R = 0.44 * s, k = (s * 1e3) % 1;
    return [P(shape('tw' + v, () => tumbleweedGeometry(101 + v * 977)), 0xc8a874, 0, 0, 0, R, R, R, k * 6, k * 17, k * 3)];
  } },
  // a long bone lying along x: a turned shaft swelling into broad knobbed ends
  bone: { req: 0, gain: 0.6, r: 0.4, build: () => {
    const c = pick(BONE), l = rr(0.4, 0.8), s = 0.075, top = s * 0.62;
    const B = LATHE('longBone', [[0, 0], [0.42, 0.005], [0.62, 0.05], [0.58, 0.12], [0.36, 0.22], [0.27, 0.4], [0.25, 0.5], [0.27, 0.6], [0.36, 0.78], [0.58, 0.88], [0.62, 0.95], [0.42, 0.995], [0, 1]], 8);
    return [P(B, c, -l / 2, top, 0, s, l, s * 1.3, 0, 0, -Math.PI / 2)];   // ends broader across than up
  } },
  // what a longhorn breaks into, with its bones: a haunch with the shank bone showing, or a T-bone steak lying flat
  meat: { req: 0, gain: 0.6, r: 0.4, noSpawn: true, build: ({ variant } = {}) => {
    const v = variant ?? Math.floor(rand() * 2), RED = 0x9c3530, FAT = 0xe6cfae, H = -Math.PI / 2;
    if (v === 1) {
      const slab = [[-0.42, 0.02], [-0.34, -0.2], [-0.05, -0.27], [0.27, -0.2], [0.42, -0.02], [0.33, 0.2], [0.04, 0.26], [-0.28, 0.2]];
      const T = PRISM('steak', slab), bar = PRISM('steakBar', [[-0.03, -0.17], [0.03, -0.17], [0.035, 0.17], [-0.035, 0.17]]);
      return [P(T, FAT, 0, 0.05, 0, 1, 1, 0.09, H), P(T, RED, 0, 0.055, 0, 0.87, 0.85, 0.12, H),
        P(bar, 0xece4d2, -0.12, 0.056, 0, 1, 1, 0.135, H), P(PRISM('steakStem', [[-0.085, -0.03], [0.28, -0.022], [0.28, 0.022], [-0.085, 0.03]]), 0xece4d2, 0, 0.055, 0, 1, 1, 0.128, H)];
    }
    const M = LATHE('haunch', [[0, 0], [0.74, 0], [0.96, 0.1], [1, 0.3], [0.86, 0.55], [0.56, 0.8], [0.34, 0.95], [0, 1]], 10);
    const knob = LATHE('shank', [[0, 0], [0.45, 0], [0.42, 0.6], [0.7, 0.78], [1, 0.86], [0.9, 0.97], [0, 1]], 8), rim = LATHE('fatRim', [[0, 0], [1, 0], [1, 1], [0, 1]], 10);
    return [P(M, RED, -0.4, 0.2, 0, 0.22, 0.62, 0.2, 0, 0, H), P(rim, FAT, -0.412, 0.2, 0, 0.15, 0.03, 0.135, 0, 0, H),
      P(rim, 0xb4483f, -0.418, 0.2, 0, 0.115, 0.03, 0.1, 0, 0, H), P(knob, 0xece4d2, 0.12, 0.2, 0, 0.075, 0.38, 0.085, 0, 0, H)];
  } },
  // Keep the single colour draw so the other prairie props stay in place.
  skull: { req: 0, gain: 1.2, r: 0.5, build: ({ variant } = {}) => {
    const colour = pick(BONE), style = variant ?? BONE.indexOf(colour);
    return [P(shape('cowSkull:' + style, () => cowSkullGeometry(style)), colour, 0, 0, 0, 1, 1, 1)];
  } },
  // a deer's skull with its antlers still on (one of 3 heads, models.js), resting on its teeth
  deerskull: { req: 0, gain: 1.2, r: 0.5, build: ({ variant } = {}) => {
    const colour = pick(BONE), style = variant ?? BONE.indexOf(colour) % 3;
    return [P(shape('deerSkull:' + style, () => deerSkullGeometry(style)), colour, 0, 0, 0, 1, 1, 1)];
  } },
  // scattered wreckage: a broken board with a jagged end and a nail in it, or a piece of corrugated sheet
  debris: { req: 0, gain: 0.5, r: 0.5, build: () => {
    if (rand() < 0.6) {
      const w = pick(WOOD), L = rr(0.8, 1.4);
      return [P(PRISM('brokenBoard', [[-0.5, -0.5], [0.42, -0.5], [0.5, -0.1], [0.47, 0.12], [0.4, 0.5], [-0.5, 0.5]]), w, 0, 0.025, 0, L, 0.18, 0.05, -Math.PI / 2, 0, 0),
        P('box', 0x3e342e, -L * 0.38, 0.054, 0.03, 0.025, 0.008, 0.025)];
    }
    return [P(shape('corrFlat', () => corrugatedGeometry(0)), pick([0x8a8e90, 0x9a7a62, 0x7a7e80]), 0, 0.03, 0, rr(0.5, 0.8), 1, rr(0.4, 0.6), 0, 0, rr(-0.1, 0.1))];
  } },
  // a slatted wooden crate: four corner posts, three slats a side with gaps between, a diagonal brace on each side,
  // a slatted lid with a stencilled mark. Closed, lid ajar, or a broken corner. Breaks into its slats and posts.
  crate: { req: 0, gain: 2.5, r: 0.6, build: ({ variant } = {}) => {
    const s = rr(0.7, 0.95), c = pick([0x9a7a4e, 0x8a6c44]);
    const cr = seeded(1 + Math.floor(s * 1e7) % 2147483000), k0 = Math.floor(cr() * 3), kind = variant ?? k0;   // 0 closed, 1 lid ajar, 2 broken corner
    const h = s, half = s / 2, ps = 0.07, t = 0.025, bt = 0.022, gap = 0.035, n = 3, sh = (h - gap * (n - 1)) / n;
    const po = half + bt - ps / 2, span = 2 * (half + bt - ps), tone = () => shade(c, 0.88 + cr() * 0.2), parts = [];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {   // corner posts, flush with the braces
      const ph = kind === 2 && sx > 0 && sz > 0 ? h * 0.55 : h;
      parts.push(P('box', shade(c, 0.8), sx * po, ph / 2, sz * po, ps, ph, ps));
    }
    for (let k = 0; k < n; k++) {   // slats, butted against the posts' inner faces
      const y = k * (sh + gap) + sh / 2;
      for (const sd of [1, -1]) {
        if (!(kind === 2 && k === n - 1 && sd > 0)) {
          parts.push(P('box', tone(), 0, y, sd * (half - t / 2), span, sh, t));
          parts.push(P('box', tone(), sd * (half - t / 2), y, 0, t, sh, span));
        }
      }
    }
    // a diagonal brace on each side, as long as fits exactly corner to corner between the posts
    const bw = 0.07; let th = Math.atan2(h, span);
    for (let k = 0; k < 8; k++) th = Math.atan2(h - bw * Math.cos(th), span - bw * Math.sin(th));
    const bl = (span - bw * Math.sin(th)) / Math.cos(th), bc = shade(c, 0.72);
    for (const sd of [1, -1]) {
      if (!(kind === 2 && sd > 0)) parts.push(P('box', bc, 0, h / 2, sd * (half + bt / 2), bl, bw, bt, 0, 0, sd * th));
      parts.push(P('box', bc, sd * (half + bt / 2), h / 2, 0, bt, bw, bl, sd * th, 0, 0));
    }
    // the lid: four slats across, two battens on top, a stencilled mark; ajar, it's lifted on its back edge
    const lt = 0.025, W = s + 2 * bt, lw = (W - 3 * 0.02) / 4, lid = [];
    for (let k = 0; k < 4; k++) if (!(kind === 2 && k === 3)) lid.push(P('box', tone(), 0, h + lt / 2, -W / 2 + lw / 2 + k * (lw + 0.02), W, lt, lw));
    for (const sx of [1, -1]) lid.push(P('box', shade(c, 0.74), sx * (half - 0.1), h + lt + 0.011, 0, 0.07, 0.022, W - 0.04));
    lid.push(P('box', 0x3e3428, 0, h + lt + 0.001, -W / 2 + lw * 1.5 + 0.02, s * 0.36, 0.002, lw * 0.5));   // stencil
    if (kind === 1) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.32), hingeAt = new THREE.Vector3(0, h, -W / 2);
      for (const p of lid) { p.pos.sub(hingeAt).applyQuaternion(q).add(hingeAt); p.quat.premultiply(q); }
    }
    return parts.concat(lid);
  } },
  // an old wagon wheel: an iron tyre round a felloe, twelve tapered spokes (one snapped) into a turned hub
  wheel: { req: 0, gain: 2, r: 0.7, build: () => {
    const r0 = rand(), lean = r0 < 0.5, R = mrng(r0 * 1e9), c = [0x6e5238, 0x7a5e44, 0x5e4a36][Math.floor(R() * 3)];
    const parts = [P(RING(0.86, 20), c, 0, 0, 0, 0.6, 0.6, 0.07), P(RING(0.9375, 20), 0x3a3430, 0, 0, 0, 0.64, 0.64, 0.076),
      P(LATHE('nave', [[0, -0.13], [0.06, -0.13], [0.085, -0.09], [0.11, -0.02], [0.105, 0.05], [0.08, 0.1], [0.06, 0.13], [0, 0.13]], 10), shade(c, 0.85), 0, 0, 0, 1, 1, 1, Math.PI / 2),
      P('cyl8', 0x3a3430, 0, 0, 0, 0.035, 0.3, 0.035, Math.PI / 2)];
    const broke = Math.floor(R() * 12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13, d = V3(Math.cos(a), Math.sin(a), 0);
      if (i === broke) {   // a snapped spoke: a stub on the hub, a stub on the rim
        parts.push(rod('taper', c, d.clone().multiplyScalar(0.07), d.clone().multiplyScalar(0.2 + R() * 0.08), 0.026));
        parts.push(rod('taper', c, d.clone().multiplyScalar(0.54), d.clone().multiplyScalar(0.44 - R() * 0.05), 0.022));
      } else parts.push(rod('taper', c, d.clone().multiplyScalar(0.07), d.clone().multiplyScalar(0.54), 0.026));
    }
    // stand it up leaning on its rim, or flat in the grass
    const q = new THREE.Quaternion().setFromEuler(lean ? _e.set(0, 0, 0) : _e.set(Math.PI / 2, 0, 0));
    const lift = lean ? 0.62 : 0.05;
    for (const p of parts) { p.pos.applyQuaternion(q).y += lift; p.quat.premultiply(q); }
    return parts;
  } },
  // Fence posts and barns in the world are destructible structures (structures.js);
  // these one-piece shapes are what you throw when you Fling one.
  post: { req: 0, gain: 1, r: 0.4, noSpawn: true, build: ({ wire, span }) => {
    const parts = [P('box', pick(WOOD), 0, 0.65, 0, 0.16, 1.3, 0.16), P('box', 0x5a4a3a, 0, 1.31, 0, 0.18, 0.04, 0.18)];
    if (wire) for (const y of [0.45, 0.8, 1.12]) parts.push(P('box', 0x4c4848, span / 2, y - rr(0, 0.06), 0, span, 0.025, 0.025));
    return parts;
  } },
  // pulled out of ponds when the storm passes over them (never placed on the map). Lying on its side, nose at -x:
  // a turned spindle of a body (flattened side to side), a forked tail, dorsal and anal fins, a gold eye on top
  fish: { req: 0, gain: 0.5, r: 0.4, noSpawn: true, build: () => {
    const c = pick([0x7a8a6a, 0x8a8a72, 0x6e7e62]), fin = shade(c, 0.82);
    const BODY = LATHE('fishBody', [[0, 0], [0.2, 0.02], [0.38, 0.1], [0.5, 0.3], [0.46, 0.55], [0.3, 0.8], [0.12, 0.95], [0.1, 1], [0, 1]], 10);
    const LOBE = PRISM('finLobe', [[0, 0], [0.16, 0.13], [0.1, 0]]), DORSAL = PRISM('finDorsal', [[-0.12, 0], [0.1, 0], [-0.06, 0.07]]);
    return [P(BODY, c, -0.3, 0.05, 0, 0.1, 0.6, 0.24, 0, 0, -Math.PI / 2),
      P(BODY, 0xb4b49a, -0.25, 0.05, -0.022, 0.092, 0.46, 0.2, 0, 0, -Math.PI / 2),    // pale belly
      P(LOBE, fin, 0.26, 0.05, 0, 1.4, 1.4, 0.014, -Math.PI / 2, 0, 0), P(LOBE, fin, 0.26, 0.05, 0, 1.4, 1.4, 0.014, Math.PI / 2, 0, 0),   // tail
      P(DORSAL, fin, -0.02, 0.05, 0.105, 1, 1, 0.012, Math.PI / 2, 0, 0),              // dorsal fin
      P(DORSAL, fin, 0.13, 0.05, -0.085, 0.6, 0.6, 0.012, -Math.PI / 2, 0, 0),          // anal fin
      P('ico', 0xd8b040, -0.2, 0.084, 0.03, 0.02, 0.016, 0.02), P('ico', 0x141414, -0.2, 0.095, 0.03, 0.01, 0.008, 0.01)];   // eye
  } },
  // a pond frog, squatting, nose along +x: a squat body, a wide head with bulging gold eyes, folded back legs
  frog: { req: 0, gain: 0.4, r: 0.3, noSpawn: true, build: () => {
    // (models.js) one smooth body and head, bulging eyes, folded hind legs with webbed feet; one colour draw, as before
    const c = pick([0x5e7a3a, 0x6a7e40, 0x4e6a36]), i = [0x5e7a3a, 0x6a7e40, 0x4e6a36].indexOf(c);
    const col = { body: new THREE.Color(c), belly: new THREE.Color(0xc4c088), spot: new THREE.Color(c).multiplyScalar(0.55), eye: new THREE.Color(0xd8b040) };
    return [P(shape(`frog${i}`, () => frogGeometry(col, 11 + i * 7)), 0xffffff, 0, 0, 0, 1, 1, 1)];
  } },
  // a pond turtle (models.js): a domed shell with its plates marked in colour, a lip and a pale plastron; a striped
  // head and neck, flipper legs with claws, a short tail
  turtle: { req: 0, gain: 1, r: 0.45, noSpawn: true, build: () => {
    const sh = pick([0x5a5a32, 0x4e5430, 0x645a36]), i = [0x5a5a32, 0x4e5430, 0x645a36].indexOf(sh);
    const col = { shell: new THREE.Color(sh), skin: new THREE.Color(0x5e6440), stripe: new THREE.Color(0xc0b464), belly: new THREE.Color(0xc8b070), rim: new THREE.Color(0xb89a48) };
    return [P(shape(`turtle${i}`, () => turtleGeometry(col, 5 + i * 13)), 0xffffff, 0, 0, 0, 1, 1, 1)];
  } },
  // a pond's lily pad and a cattail from its edge (they stand in clumps drawn as one, but the storm pulls them out stalk by stalk: pluck()): placed by the ponds themselves (pondThings),
  // never on their own; they only feed the storm (NO_AMMO). The builds here are for the model viewer.
  lilypad: { req: 0, gain: 0.1, r: 0.45, noSpawn: true, build: () => lilyPad(seeded(77), 0, 0.08, 0, 0.5, 0, 0x6a7240) },
  cattail: { req: 0, gain: 0.015, r: 0.8, noSpawn: true, build: () => cattail(seeded(4421),0,0,1.2,true) },
  // an old lace-up workboot that's been in a pond for years (soggyboot.js), one of three
  boot: { req: 0, gain: 0.5, r: 0.35, noSpawn: true, build: () => {
    const v = pick([0, 1, 2]);
    return [P(shape(`soggyboot${v}`, () => soggyBootGeometry(v)), 0xffffff, 0, 0, 0, 1, 1, 1)];
  } },
  bike: { req: 0, gain: 2, r: 0.8, noSpawn: true, build: ()=>salvage('bike') },
  cart: { req: 0, gain: 2.5, r: 0.8, noSpawn: true, build: ()=>salvage('cart') },
  // torn off dead trees by a storm too small to take the whole tree (never placed on the map). Lies along x:
  // one tapering, gently bent limb snapped at the thick end, with two or three twigs growing out of it (models.js)
  branch: { req: 0, gain: 0.4, r: 0.5, noSpawn: true, build: () => {
    const c = pick([0x6e6258, 0x7a6c60, 0x5e544c]), sd = 1 + Math.floor(rand() * 3);
    return [P(shape('branch' + sd, () => branchGeometry(sd * 7919)), c, 0, 0, 0, 1, 1, 1)];
  } },
  // what a tractor breaks into when thrown things wreck it (never placed on the map)
  tire: { req: 0, gain: 1, r: 0.6, noSpawn: true, build: ()=>salvage('tire') },
  engine: { req: 0, gain: 3, r: 0.6, large: true, noSpawn: true, build: ()=>salvage('engine') },
  // the Stormchasers' video camera, out of their wrecked van
  camcorder: { req: 0, gain: .6, r: .35, noSpawn: true, build: () => [P(shape('camcorder', chase.camcorderGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  // salvaged from log cabins as they come apart (never placed on the map). Lies along x: a round barked log with
  // sawn ends showing pale wood and a darker heart, and a knot
  log: { req: 0, gain: 1, r: 0.4, noSpawn: true, build: () => {
    const bark = pick([0x6e5236, 0x7a5a3e, 0x5e4630]);
    const parts = [P('cyl12', bark, 0, 0.18, 0, 0.18, 1.3, 0.18, 0, 0, Math.PI / 2), P('cyl6', shade(bark, 0.8), 0.2, 0.355, 0.04, 0.035, 0.04, 0.035)];
    for (const s of [1, -1]) parts.push(P('cyl12', 0xc8a878, s * 0.652, 0.18, 0, 0.155, 0.012, 0.155, 0, 0, Math.PI / 2), P('cyl12', 0xa88a5e, s * 0.659, 0.18, 0, 0.06, 0.004, 0.06, 0, 0, Math.PI / 2));
    return parts;
  } },
  // left lying about by trailers: a cinder block with its two cores going right through (models.js)
  cinderblock: { req: 0, gain: 0.8, r: 0.3, noSpawn: true, build: () => [P(shape('cinder', cinderGeometry), pick([0x8a8680, 0x7e7a74, 0x948f86]), 0, 0, 0, 1, 1, 1)] },
  // salvaged from barns as their boards tear loose (never placed on the map)
  plank: { req: 0, gain: 0.5, r: 0.3, noSpawn: true, build: () => [P('box', pick(WOOD), 0, 0, 0, 1.0, 0.06, 0.18), P('box', 0x3e342e, 0.36, 0.033, 0, 0.04, 0.015, 0.04)] },
  tv: { req: 0, gain: 1, r: 0.5, noSpawn: true, build: ({variant}={})=>salvage('tv',variant) },
  sofa: { req: 0, gain: 2, r: 1.1, large: true, noSpawn: true, build: ()=>salvage('sofa') },
  bed: { req: 0, gain: 2.5, r: 1.2, noSpawn: true, build: ({variant}={})=>salvage('bed',variant) },
  armchair: { req: 0, gain: 1.5, r: 0.7, noSpawn: true, build: ({ variant } = {}) => { const k = variant ?? Math.floor(Math.random() * 2); return [P(shape('armchair' + k, () => MOTEL.armchairGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  nightstand: { req: 0, gain: 0.8, r: 0.4, noSpawn: true, build: ({ variant } = {}) => { const k = variant ?? Math.floor(Math.random() * 2); return [P(shape('nightstand' + k, () => MOTEL.nightstandGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  roundtable: { req: 0, gain: 1.2, r: 0.5, noSpawn: true, build: () => [P(shape('roundtable', MOTEL.roundTableGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  woodchair: { req: 0, gain: 0.8, r: 0.4, noSpawn: true, build: () => [P(shape('woodchair', MOTEL.woodChairGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  greasebucket: { req: 0, gain: 1, r: 0.35, noSpawn: true, build: () => [P(shape('greasebucket', greaseBucketGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  dresser: { req: 0, gain: 2, r: 0.8, large: true, noSpawn: true, build: ({ variant } = {}) => { const k = variant ?? Math.floor(Math.random() * 2); return [P(shape('dresser' + k, () => MOTEL.dresserGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  painting: { req: 0, gain: 0.5, r: 0.5, noSpawn: true, build: ({ variant } = {}) => { const k = variant ?? Math.floor(Math.random() * MOTEL.PAINTINGS); return [P(shape('painting' + k, () => MOTEL.paintingGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  fridge: { req: 0, gain: 2.5, r: 0.6, large: true, noSpawn: true, build: ()=>salvage('fridge') },
  microwave: { req: 0, gain: 0.6, r: 0.35, noSpawn: true, build: ()=>salvage('microwave') },
  // an old gas pump, front +z (the gas station's, placed from its own numbers): a rounded cabinet on a plinth, a head
  // with the price dial, a glass globe on top, the hose hanging in a loop to the nozzle in its holster on the side.
  // Faded paint, rusted through low down. Three paint looks (variant).
  gaspump: { req: 0, gain: 3, r: 0.6, large: true, noSpawn: true, build: ({ variant } = {}) => {
    const look = variant ?? LOOKS.gaspump++ % 3, paint = [GAS.PAINT.red,GAS.PAINT.blue,GAS.PAINT.bronze][look];
    const chrome = 0x99978c, ivory = 0xe0d4b7, iron = 0x363730, V = (x,y,z) => new THREE.Vector3(x,y,z);
    const parts = [
      P('box',iron,0,.062,0,.696,.124,.55),
      P(RR(.596,1.18,.06),paint,0,.712,0,1,1,.463),
      P(RR(.701,.713,.137,.05),ivory,0,1.631,0,1,1,.515),
      P('box',chrome,0,1.291,0,.704,.054,.534),
      P('box',0x723e28,0,.162,0,.631,.075,.51),
    ];
    const box = (...args) => parts.push(P('box',...args));
    for (const s of [-1,1]) {
      // Both faces can be read from a car. The dark mechanical drums have ivory markings.
      box(chrome,0,1.64,s*.266,.592,.469,.034);
      box(iron,0,1.64,s*.289,.551,.426,.018);
      box(0xc9bfa2,0,1.655,s*.306,.498,.358,.018);
      for (const y of [1.6,1.738]) {
        box(iron,0,y,s*.322,.343,.093,.019);
        for (const x of [-.115,-.038,.038,.115]) {
          box(ivory,x,y,s*.334,.04,.061,.008);
          box(iron,x,y,s*.341,.02,.037,.008);
        }
      }
      box(paint,0,1.507,s*.318,.31,.019,.009);
      box(chrome,0,.723,s*.238,.487,.85,.018);
      box(shade(paint,.82),0,.723,s*.25,.453,.813,.014);
      parts.push(P('roundBadge',0xffffff,0,.877,s*.276,.38,.38,.046,0,s>0?0:Math.PI));   // (the station's round sign)
      for(let i=0;i<4;i++) box(iron,0,.411+i*.056,s*.264,.294,.019,.015);
      for(const x of [-.242,.148,.206]) box(0x73412b,x,.234,s*.241,.041,x<0?.129:.076,.023);
      for(const y of [.24,1.185]) box(ivory,0,y,s*.242,.45,.028,.013);
    }
    parts.push(P('cyl8',iron,0,2.014,0,.077,.092,.077),
      P('cyl16',paint,0,2.254,0,.219,.137,.219,Math.PI/2));
    for (const s of [-1,1]) {
      parts.push(P('roundBadge',0xffffff,0,2.254,s*.09,.41,.41,.05,0,s>0?0:Math.PI));
    }
    // Hose hangs in a slack loop, up to a nozzle in the side cradle.
    box(iron,.335,1.125,.066,.111,.226,.139);
    parts.push(rod('cyl8',chrome,V(.394,1.25,.086),V(.399,.997,.104),.034),
      rod('cyl8',iron,V(.399,.997,.104),V(.43,.83,.142),.024),
      rod('cyl8',chrome,V(.394,1.25,.086),V(.3,1.332,.08),.02));
    parts.push(P(shape('pumpHose', () => {
      const b = new Builder(), pts = new THREE.CatmullRomCurve3([V(.298,1.65,-.113),V(.54,1.48,-.128),V(.631,.67,-.115),V(.552,.286,.003),V(.418,.391,.136),V(.43,.848,.142)], false, 'centripetal').getPoints(20);
      tube(b, pts, { sides: 6, radius: () => 0.024 });
      return b.geometry();
    }), 0x2a2622, 0, 0, 0, 1, 1, 1));
    return parts;
  } },
  icebox: { req: 0, gain: 2.5, r: 0.8, large: true, noSpawn: true, build: ({variant}={})=>salvage('icebox',variant) },
  barn: { req: 2.4, gain: 20, r: 7.5, noSpawn: true, build: ({ variant } = {}) => {
    return defsToParts(STRUCT.barn(seeded(1 + Math.floor(rand() * 2147483640)),  .32, { form: variant }));
  } },
  hay: {req:0,gain:3,r:.9,large:true,build:({variant}={})=>{
    const v=variant??LOOKS.hay++%3;
    return [P(shape('bale'+v,()=>prairieBale(v)),0xffffff,0,0,0,1,1,1)];
  }},
  stocktank:{req:.7,gain:4,r:2,large:true,build:roundStockTank},
  trough: {req:0,gain:3,r:1.4,large:true,build:({variant}={})=>stockTrough(variant??LOOKS.trough++%3,pick([0x907151,0x856748,0x997957]))},
  ribs: {req:0,gain:.9,r:.86,build:({variant}={})=>{
    const v=variant??Math.floor(rand()*3);
    return [P(shape('ribs'+v,()=>rangeRibs(v)),0xded1ae,0,0,0,1,1,1)];
  }},
  // A weathered dead tree (MODELS.md rules 2, 4, 6): one smooth trunk that flares into roots diving into the ground,
  // and limbs that each curve a little and taper to a snapped, pale end, with ridged bark that greys toward the tips.
  // The skeleton (and every rand()/rr()/pick() draw) is the one the map was laid out with; only the wood is new.
  deadtree: { req: 1.6, gain: 7, r: 1.4, large: true, build: ({ style, variant }) => {
    style ??= variant ?? Math.floor(rand() * 3);   // the map passes style; the model viewer passes variant
    const c = pick([0x6e6258, 0x7a6c60, 0x5e544c]), parts = [];
    // Each main branch (with its side branches and twigs) is kept as its own group, so a dust devil
    // can tear it off and leave a short stub. Everything outside a group is the trunk.
    const groups = [];
    let into = parts;
    // a limb: a straight run from `base`, heading `a` around and `tilt` down from straight up (curved when it's built)
    const limbPart = (base, a, tilt, len, rad) => {
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
      return { p: { base: base.clone(), dir, len, rad }, tip: base.clone().addScaledVector(dir, len * 0.95) };
    };
    const limb = (base, a, tilt, len, rad) => { const { p, tip } = limbPart(base, a, tilt, len, rad); into.push(p); return tip; };
    // a main branch with `n` smaller side branches along it, each its own length and thickness
    const branch = (base, a, tilt, len, rad, n) => {
      const g = { parts: [], stub: limbPart(base, a, tilt, Math.min(0.65, len * 0.4), rad * 1.15).p };
      g.stub.stub = true;
      groups.push(g);
      const was = into; into = g.parts;
      const tip = limb(base, a, tilt, len, rad);
      for (let k = 0; k < n; k++) {
        const at = base.clone().lerp(tip, rr(0.25, 0.85));
        const side = a + (rand() < 0.5 ? -1 : 1) * rr(0.5, 1.4);
        const t2 = Math.min(Math.max(1.6, tilt), Math.max(0.35, tilt + rr(-0.3, 0.8)));
        limb(at, side, t2, len * rr(0.25, 0.65), Math.max(0.045, rad * rr(0.4, 0.8)));
      }
      into = was;
      return tip;
    };
    let trunkSpec = null, seed = 1;
    // the trunk: a gently crooked rise from roots that splay into the ground; returns its top
    const trunk = (a, tilt, h, rad) => {
      const jr = seeded(1 + Math.floor(h * 1e6) % 2147483000);   // its own random numbers, so the rest of the map comes out the same
      jr(); jr();
      seed = 1 + Math.floor(h * 1e6) % 2147483000;
      const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
      const top = dir.clone().multiplyScalar(h * 0.95), pts = [dir.clone().multiplyScalar(-0.15)];
      for (const f of [0.34, 0.67]) pts.push(dir.clone().multiplyScalar(h * f).add(new THREE.Vector3((jr() - 0.5) * h * 0.06, 0, (jr() - 0.5) * h * 0.06)));
      pts.push(dir.clone().multiplyScalar(h));
      trunkSpec = { pts, rad, h };
      const n = 4 + (jr() < 0.5 ? 1 : 0), a0 = jr() * Math.PI * 2;
      for (let i = 0; i < n; i++) {   // roots: thick at the trunk, thinning as they dive into the ground
        const ra = a0 + (i / n) * Math.PI * 2 + (jr() - 0.5) * 0.8, rt = 1.95 + jr() * 0.35, rl = 0.75 + jr() * 0.4;
        const r = limbPart(dir.clone().multiplyScalar((0.3 + jr() * 0.12) * 0.7), ra, rt, rl * 0.85, rad * (0.62 + jr() * 0.2)).p;
        r.root = true;
        parts.push(r);
      }
      return top;
    };
    // twigs at a branch's tip belong to that branch
    const twig = (tip, a, tilt, len, rad) => { const g = groups[groups.length - 1]; const t = limbPart(tip, a, tilt, len, rad).p; t.twig = true; g.parts.push(t); };
    if (style === 0) {
      // forked: a short trunk that splits into two leaning leaders, twigs at the ends
      const h = rr(1.6, 2.2), a = rand() * Math.PI * 2;
      const top = trunk(0, 0, h, 0.24);
      for (const side of [a, a + Math.PI + rr(-0.4, 0.4)]) {
        const len = rr(1.6, 2.3), tilt = rr(0.35, 0.55);
        const tip = branch(top, side, tilt, len, 0.15, 2 + Math.floor(rand() * 2));
        twig(tip, side + rr(0.3, 0.8), rr(0.5, 0.9), rr(0.5, 0.8), 0.05);
        twig(tip, side - rr(0.3, 0.8), rr(0.5, 0.9), rr(0.4, 0.7), 0.05);
      }
    } else if (style === 1) {
      // leaning snag: tall, tilted, snapped-off top, stubby branches and one hanging limb
      const a = rand() * Math.PI * 2, h = rr(3.2, 4.2);
      const top = trunk(a, rr(0.18, 0.3), h, 0.24);
      limb(top, a + rr(-0.5, 0.5), rr(0.5, 0.7), rr(0.4, 0.6), 0.14);   // jagged broken tip
      parts[parts.length - 1].snag = true;
      for (let i = 0; i < 3; i++) {
        const base = new THREE.Vector3().lerp(top, 0.4 + i * 0.18 + rr(0, 0.08));
        const tip = branch(base, a + rr(-0.9, 0.9), rr(1.05, 1.35), rr(0.9, 1.4), 0.11, 1 + Math.floor(rand() * 2));
        if (rand() < 0.6) twig(tip, a + rr(-1, 1), rr(0.4, 0.7), rr(0.35, 0.55), 0.05);
      }
      branch(new THREE.Vector3().lerp(top, rr(0.5, 0.62)), a + Math.PI + rr(-0.6, 0.6), rr(2.2, 2.45), rr(1.3, 1.7), 0.1, 1);   // hangs down
    } else {
      // spreading: short thick trunk, long near-flat limbs all round with upturned tips
      const h = rr(1.7, 2.1), n = 5 + Math.floor(rand() * 2), a0 = rand() * Math.PI * 2;
      const top = trunk(0, 0, h, 0.3);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2 + rr(-0.25, 0.25);
        const tip = branch(top.clone().setY(top.y - rr(0, 0.35)), a, rr(1.0, 1.25), rr(1.6, 2.4), 0.1, 2 + Math.floor(rand() * 2));
        twig(tip, a + rr(-0.3, 0.3), rr(0.25, 0.45), rr(0.6, 0.9), 0.05);
      }
    }
    // Build the wood. Each piece (the trunk with its roots, each branch, each stub) is one shape, placed at its own
    // anchor so a torn branch flies off from where it joined.
    const wr = seeded(seed * 7 + style);
    const built = deadTreeWood(trunkSpec, wr, style, groups);
    const piece = (key, segs, anchor) => {
      const k = shape(`dt:${seed}:${style}:${key}`, () => built.piece(segs, anchor));
      return P(k, c, anchor.x, anchor.y, anchor.z, 1, 1, 1);
    };
    const trunkPart = piece('t', parts, new THREE.Vector3());
    groups.forEach((g, i) => {
      g.parts = [piece('b' + i, g.parts, g.parts[0].base)];
      g.stub = piece('s' + i, [g.stub], g.stub.base);
    });
    const tree = { trunk: [trunkPart], groups, taken: 0 };
    const all = treeParts(tree);
    all.style = ['forked', 'snag', 'spreading'][style];
    all.tree = tree;
    return all;
  } },

  // ---- large things: collected like the rest, but stored apart (max 3) and thrown with Hurl. Length runs along x. ----
  // Modern interstate rigs, facing +x. A five-axle combination travels as one
  // large object, with detachable mirrors, skirts and bumper.
  semi: {req: 3, gain: 18, r: 6.4, large: true, build: ({variant = 0} = {}) => {
    const tanker = variant === 1, paint = tanker ? 0x8c4636 : 0x648cb3;
    const alloy=0xaaa99e, bright=0xdadacf, dark=0x303233, glass=0x263942, rubber=0x242425, Q=Math.PI/2;
    const parts=[], box=(...a)=>parts.push(P('box',...a)), loose=(...a)=>parts.push(LOOSE(P('box',...a)));
    const profile=(id,c,pts,z,w)=>parts.push(P(PRISM('semi'+id,pts),c,0,0,z,1,1,w));
    const barrelAt=(c,x,y,z,r,len)=>parts.push(P(r<.2?'cyl8':'cyl12',c,x,y,z,r,len,r,0,0,Q)), barrel=(c,x,y,r,len)=>barrelAt(c,x,y,0,r,len);
    box(dark,4.59,.847,0,8.46,.294,1.68);
    if(tanker) { box(dark,1.3,1.25,0,3.0,.3,1.5); box(dark,-7.3,1.25,0,3.5,.3,1.5); } else box(dark,-3.1,1.183,0,11.74,.245,1.74);
    // Cab, bonnet and sleeper roof in one body, a rounded grille in its nose, a split windscreen (shapes in semi.js)
    const body=(id,make,x=0,y=0,z=0,ry=0)=>parts.push(P(shape('semi'+id,make),0xffffff,x,y,z,1,1,1,0,ry));
    const slab=(id,c,pts,x,y,z,sx,sy,h,ry=0)=>{const p=P(PRISM('semi'+id,pts),c,x,y,z,sx,sy,h,Q,0,ry); p.slab=true; return p;};   // an outline seen from above, h tall
    const mirror=(x,y,c=alloy)=>{ for(const s of [-1,1]) {
      box(dark,x+.02,y-.3,s*1.36,.05,.05,.42); box(dark,x+.02,y+.3,s*1.36,.05,.05,.42);
      parts.push(LOOSE(slab('Mirror',c,[[.5,-.32],[.5,.32],[.2,.5],[-.5,.5],[-.5,-.5],[.2,-.5]],x,y,s*1.55,.13,.19,.7)));
      box(0x5b7078,x-.071,y,s*1.55,.012,.6,.14);
    } };
    const bumper=(h)=>parts.push(LOOSE(slab('Bumper',tanker?bright:0x2b2c2d,[[.5,-.3],[.5,.3],[.3,.44],[-.5,.5],[-.5,-.5],[.3,-.44]],8.97,.575,0,.42,2.5,h)));
    if(tanker) {
      // Long-nosed rig: square bonnet behind a tall chrome grille, small upright cab, stacks, and a big sleeper with a swept roof
      const L=semiTruck.longNose, trim=0xd8d5c8;
      for(const k of ['hood','cab','sleeper','fairing']) body('Long'+k,()=>L[k](paint));
      parts.push(P(RTOP(.1),bright,9.0,1.48,0,1.44,1.42,.16,0,Q), P(RTOP(.1),dark,9.066,1.47,0,1.24,1.26,.05,0,Q));
      for(let i=-5;i<=5;i++) box(alloy,9.1,1.47,i*.112,.03,1.23,.034);
      box(bright,9.108,1.47,0,.03,1.25,.06);
      bumper(.5); box(dark,9.186,.5,0,.02,.12,1.0);
      parts.push(strut(shade(paint,.7),6.64,2.33,0,6.4,2.98,0,.045));
      box(shade(paint,.55),6.53,3.0,0,.44,.035,2.2,0,0,-.32);   // sun visor
      for(let i=-2;i<=2;i++) parts.push(P('cyl8',0xd9762c,6.1,3.22-.004*i*i,i*.42,.05,.09,.05));
      for(const s of [-1,1]) {
        const z=s*1.146;
        profile('lGlass',glass,[[5.5,2.2],[6.4,2.2],[6.16,2.86],[5.5,2.86]],z,.03);
        profile('lShine',0x425257,[[5.55,2.68],[6.18,2.68],[6.13,2.81],[5.55,2.81]],s*1.166,.012);
        profile('lVent',shade(paint,.66),[[6.05,2.2],[6.09,2.2],[6.09,2.85],[6.05,2.85]],s*1.168,.016);
        for(const x of [5.36,6.5]) box(shade(paint,.66),x,1.72,z,.03,1.1,.025);
        box(bright,5.58,1.98,s*1.155,.2,.05,.04);
        box(trim,5.95,1.13,s*1.155,1.5,.07,.05);
        box(trim,4.24,1.05,s*1.255,1.5,.09,.05);
        for(const x of [3.75,4.24,4.73]) box(0xd9762c,x,1.05,s*1.29,.1,.05,.03);
        // sleeper's side door, its vents and the seam under the fairing
        for(const [x,y,w,h] of [[3.86,2.1,.03,1.5],[4.5,2.1,.03,1.5],[4.18,2.86,.67,.03],[4.18,1.34,.67,.03]]) box(shade(paint,.66),x,y,s*1.246,w,h,.02);
        for(const [x,y] of [[4.18,2.55],[4.3,3.1]]) box(trim,x,y,s*1.252,.11,.24,.03);
        // air cleaner on the cowl
        parts.push(P('cyl12',bright,6.72,1.78,s*1.16,.19,.86,.19), P('cyl12',trim,6.72,2.24,s*1.16,.15,.09,.15), P('cyl12',alloy,6.72,1.33,s*1.16,.15,.08,.15));
        for(const y of [1.5,2.04]) parts.push(P('cyl12',dark,6.72,y,s*1.16,.196,.035,.196));
        barrelAt(paint,4.94,.7,s*.94,.34,.24); barrelAt(bright,4.02,.7,s*.94,.335,1.6);
        for(const x of [3.55,4.5]) barrelAt(dark,x,.7,s*.94,.348,.06);
        loose(alloy,5.88,.7,s*.96,.98,.62,.44);
        box(bright,5.88,1.02,s*.98,1.02,.04,.5); box(dark,5.88,.7,s*1.186,.9,.03,.02);
        body('LongFender'+(s>0?'R':'L'),()=>semiTruck.fenderGeometry(paint,s,true));
        box(bright,8.86,1.44,s*1.0,.2,.27,.36); box(0xfff3cf,8.966,1.44,s*.965,.03,.2,.22); box(0xd9762c,8.966,1.44,s*1.13,.03,.2,.07);
        body('LongStack',()=>semiTruck.stackGeometry(),5.12,.92,s*1.27);
        parts.push(P('cyl8',bright,5.75,3.27,s*.8,.05,.6,.05,0,0,Q), P('cyl8',trim,6.08,3.27,s*.8,.1,.09,.1,0,0,Q));   // horns
        // polished quarter fender ahead of the drive wheels
        parts.push(P(SECTOR(.95,.1,1.75,5),bright,2.543,.562,s*.93,.7,.7,.62));
      }
      mirror(6.28,2.5);
    } else {
      // Wedge-nosed rig: sloping bonnet with twin black grilles, dark bumper, and a tall sleeper with two raked windows
      const W=semiTruck.wedge, line=shade(paint,.66), trim=0xb9b7ac;
      for(const k of ['hood','cab','sleeper','fairing']) body('Wedge'+k,()=>W[k](paint));
      box(0x8c2f28,9.02,1.52,0,.05,.16,.07);
      bumper(.46);
      parts.push(strut(line,6.7,2.29,0,6.38,3.0,0,.04));
      box(line,6.44,3.12,0,.32,.04,2.2,0,0,-.2); box(dark,6.33,3.2,0,.1,.06,1.9);   // visor and the light bar over it
      for(let i=-2;i<=2;i++) box(0xd9762c,6.39,3.2,i*.42,.04,.045,.14);
      for(const s of [-1,1]) {
        const z=s*1.156;
        parts.push(P(RTOP(.12),0x17181a,9.0,1.24,s*.245,.4,.9,.05,0,Q));
        for(let i=0;i<4;i++) box(0x3a3c3e,9.03,.96+i*.17,s*.245,.02,.025,.35);
        // headlights: two lamps in a frame, an amber one round the corner
        box(bright,8.93,1.17,s*.84,.1,.22,.44,0,-s*.16);
        for(const k of [-.1,.1]) box(0xfff3cf,8.985-(k*s>0?.016:-.016)*s,1.17,s*.84+k,.02,.15,.17,0,-s*.16);
        box(0xd9762c,8.85,1.17,s*1.14,.12,.2,.14,0,-s*.3);
        box(0xe8dcae,9.165,.58,s*.62,.03,.11,.2);   // fog lamps
        body('WedgeFender'+(s>0?'R':'L'),()=>semiTruck.fenderGeometry(paint,s));
        profile('wGlass',glass,[[5.62,2.18],[6.4,2.18],[6.14,2.93],[5.62,2.93]],z,.03);
        profile('wShine',0x425257,[[5.67,2.74],[6.16,2.74],[6.11,2.88],[5.67,2.88]],s*1.176,.012);
        profile('wVent',line,[[6.06,2.18],[6.1,2.18],[6.1,2.92],[6.06,2.92]],s*1.178,.016);
        for(const x of [5.42,6.52]) box(line,x,1.66,z,.03,1.1,.025);
        box(dark,5.68,1.98,s*1.165,.2,.06,.04);
        // sleeper: its side door, a small window and a vent
        for(const [x,y,w,h] of [[3.95,2.0,.03,1.6],[4.75,2.0,.03,1.6],[4.35,2.8,.83,.03],[4.35,1.2,.83,.03]]) box(line,x,y,s*1.216,w,h,.02);
        box(dark,4.35,2.45,s*1.218,.5,.4,.02); box(glass,4.35,2.45,s*1.231,.42,.32,.014); box(trim,3.72,2.9,s*1.216,.1,.2,.02);
        // the two raked windows over the cab
        const w=P(PRISM('semiPort',[[-.5,-.2],[-.4,-.5],[.42,-.5],[.5,-.36],[.44,.5],[-.36,.5],[-.46,.36]].map(([x,y])=>[x*s,y]).sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]))),0x1b2126,5.684,3.65,s*.52,.82,.4,.08);
        w.quat.setFromAxisAngle(UP,Q-s*.1).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),.54)); parts.push(w);
        // dark fairings along the frame, with bright steps up to the door
        box(0x303132,4.46,.76,s*1.02,1.8,.52,.36);
        loose(0x36383a,5.98,.72,s*1.02,1.2,.6,.36);
        box(trim,5.98,1.035,s*1.06,1.1,.03,.32); box(trim,5.98,.6,s*1.24,.8,.05,.1); box(trim,4.46,1.035,s*1.06,1.7,.03,.28);
        for(const x of [3.8,4.5]) box(0x47494b,x,.76,s*1.206,.04,.5,.02);
      }
      mirror(6.36,2.55,paint);
    }
    const legs=tanker?.1:-3.65;
    for(const s of [-1,1]) {   // the trailer's landing legs
      box(dark,legs,.754,s*.823,.135,.882,.15);
      box(alloy,legs,.337,s*.823,.31,.091,.254);
    }
    for(const x of [-7.94,-6.59,1.193,2.543,7.885]) {
      const steer=x>7;
      for(const s of [-1,1]) {
        body(steer?'Steer':'Dual',()=>semiTruck.wheelGeometry(!steer),x,.562,s*(steer?1.035:.878),s>0?0:Math.PI);
        if(!steer) box(dark,x-.6,.61,s*.923,.03,.8,.588);
      }
    }
    if (tanker) {
      body('Tank',()=>semiTruck.tankGeometry(11.6,1.17),-3.11,2.611);
      for(const x of [-7.5,-4.6,-1.7,1.2]) body('TankBand',()=>semiTruck.tankBandGeometry(1.187),x,2.611);
      for(const x of [.2,2.3,-5.9,-8.6]) box(dark,x,1.46,0,.16,.2,1.5);   // saddles
      box(dark,-3.28,3.8,0,7.4,.06,.5);
      for(const x of [-6.63,-3.35,.085]) parts.push(P('cyl12',alloy,x,3.91,0,.285,.155,.285));
      for(const s of [-1,1]) {
        box(alloy,1.3,1.42,s*.86,3.0,.12,.3); box(alloy,-7.3,1.42,s*.86,3.5,.12,.3);
        barrelAt(alloy,-2.75,1.32,s*.72,.12,5.6);   // hose tubes slung between the frames
        for(const x of [-7.94,-6.59]) parts.push(P(SECTOR(.95,.35,2.8,6),alloy,x,.562,s*.9,.66,.66,.64));
      }
    } else {
      // Refrigerated box: smooth sheets riveted at the seams, and the red cooling unit on its nose
      box(0xc6c5bb,-3.085,2.719,0,11.92,2.901,2.48);
      parts.push(P(RTOP(.12),0x9c332b,3.07,3.25,0,2.0,1.72,.4,0,Q));
      box(0x2b2c2d,3.282,3.0,0,.03,.8,1.5); for(let i=0;i<4;i++) box(0x8d8f8c,3.3,2.72+i*.18,0,.02,.05,1.44);
      for(const s of [-1,1]) {
        for(let i=0;i<4;i++) box(0xd8d6ca,3.07,3.05+i*.17,s*1.0,.3,.07,.03);   // side louvres
        for(let i=0;i<7;i++) box(0xb0afa5,-8.1+i*1.68,2.724,s*1.246,.05,2.72,.02);
        for(const [y,h] of [[1.36,.2],[4.12,.1]]) box(alloy,-3.085,y,s*1.254,12.01,h,.06);
        for(const x of [2.87,-9.04]) box(alloy,x,2.72,s*1.25,.12,2.66,.05);
        for(const x of [-8.67,-8.21]) box(alloy,-9.093,2.721,s*(x+9),.069,2.766,.046);
      }
    }
    for(const s of [-1,1]) {
      for(let i=0;i<7;i++) { const x=-8.6+i*1.8; if(!tanker||x<-5.6||x>0) box(i%2?0xcac3a5:0x934236,x,tanker?1.42:1.314,s*(tanker?1.012:1.293),.6,.064,.039); }
      box(0x892f24,-9.127,1.195,s*.845,.088,.136,.52);
    }
    box(dark,-9.016,1.197,0,.162,.198,2.45);
    loose(alloy,-9.022,.647,0,.16,.151,2.19);
    for(const s of [-1,1]) box(dark,-9.022,.932,s*.71,.121,.546,.092);
    for (const p of parts) { p.pos.multiplyScalar(.82); p.scale.multiplyScalar(.82); }
    return parts;
  } },
  // Cabless row-crop tractors, nose along +x. Keep the original single map draw.
  tractor: { req: 2, gain: 9, r: 1.9, large: true, build: ({ variant } = {}) => {
    const roll = pick([0, 1, 2]), v = variant ?? roll, stripped = v === 2;
    const paint = [0x8b4030, 0x686747, 0x905938][v], rim = [0xae9c7b, 0xa78954, 0x907557][v];
    const iron = 0x474038, soot = 0x28251f, rust = v ? 0x884927 : 0x703c25, oxide = 0x563426, tyre = 0x302e29;
    const parts = [], Q = Math.PI / 2, track = [.16, .79, .68][v], front = [1.61, 1.53, 1.56][v];
    const box = (...args) => parts.push(P('box', ...args));
    const rod = (...args) => parts.push(strut(...args));
    const loose = (...args) => parts.push(LOOSE(P(...args)));
    const axle = (color, x, y, z, r, w) => parts.push(P(r < .18 ? 'cyl8' : 'cyl12', color, x, y, z, r, w, r, Q));
    const pipe = (color, x, y, z, r, h) => parts.push(P('cyl8', color, x, y, z, r, h, r));
    // Transmission, flywheel housing, frame rails and a cast front bolster.
    axle(iron, -.86, .96, 0, .15, 1.95);
    parts.push(P(RTOP(.42), shade(paint,.66), -.73, 1.04, 0, .92, .86, .69));
    box(iron, .59, .93, 0, 1.84, .53, .6);
    box(soot, .69, .68, 0, 1.13, .24, .47);
    box(oxide, front, .68, 0, .36, .51, .34);
    axle(iron, front, .43, 0, .086, track * 2);
    box(iron, -1.33, .63, 0, .89, .09, .18);
    pipe(rust, -1.71, .7, 0, .06, .19);
    // Rounded bonnet, strap over the fuel tank and recessed radiator bars.
    parts.push(P(RTOP(.42), paint, .65, 1.52, 0, .76, .74, 2.32, 0, Q));
    parts.push(P(RTOP(.42), shade(paint,.62), -.21, 1.52, 0, .79, .763, .073, 0, Q));
    for (const [x,w] of [[.26,.18],[.4,.099],[1.08,.31]]) box(rust, x, 1.886, .02, w, .022, .18);
    pipe(iron, -.035, 1.907, 0, .088, .047);
    parts.push(P(RTOP(.29), shade(paint,.85), 1.68, 1.35, 0, .8, 1.11, .31, 0, Q));
    parts.push(P(RTOP(.31), soot, 1.844, 1.345, 0, .65, .91, .04, 0, Q));
    for (let i = -4; i <= 4; i++) {
      if (stripped && (i === 2 || i === -3)) continue;
      const h = .87 - .009 * i * i;
      if (v && (i === -2 || i === 3 || stripped)) {
        const length = .1 + .15 * Math.abs(Math.sin(i * 3.7 + v));
        box(i % 2 ? rust : oxide, 1.887, .917 + length / 2, i * .068, .011, length, .028);
      }
      box(v === 1 ? shade(rim,.81) : shade(paint,1.23), 1.875, .915 + h / 2, i * .068, .018, h, .027, stripped && i === 1 ? .09 : 0);
    }
    loose('box', iron, 1.82, .78, 0, .27, .13, .98);
    for (const s of [-1, 1]) {
      loose('box', shade(paint,.63), .66, .77, s * .32, 1.97, .125, .084);
      box(rim, .65, 1.58, s * .382, 1.54, .049, .018);
      for (let j = 0; j < 6; j++) box(oxide, 1.4 - j * .085, 1.358, s * .386, .04, .24, .027, 0, 0, -.14);
      // Flaked paint along the hood seam and exhaust manifold.
      for (const [x, w, h] of [[-.37,.18,.09],[.21,.22,.053],[.34,.09,.14],[.64,.14,.075],[1.47,.12,.05]])
        box(rust, x, 1.15 + h / 2, s * .384, w, h, .015);
      // Chipped enamel, an old patch across the pinstripe and worn fasteners.
      const px = [.12, .48, .32][v];
      box(oxide, px, 1.352, s * .389, .36, .226, .02, 0, 0, -.039);
      box(shade(rust,1.22), px, 1.369, s * .403, .32, .187, .01, 0, 0, -.039);
      for (const x of [px - .13, px + .13]) axle(iron, x, 1.413, s * .416, .018, .024);
      for (const [x,w,h] of [[-.09,.07,.15],[.75,.13,.086],[.835,.047,.174],[1.354,.16,.068]]) {
        box(rust, x, 1.6 - h * .22, s * .396, w, h, .014);
        box(oxide, x, 1.59, s * .409, w * .55, h * .44, .014);
      }
      if (v) {
        for (const [x,w,h] of [[1.559,.08,.32],[1.63,.06,.2],[1.717,.114,.096],[1.798,.048,.17]])
          box(rust, x, .86 + h / 2, s * .405, w, h, .015);
        box(oxide, 1.585, .918, s * .418, .093, .112, .013);
      }
      box(oxide, 1.776, .944, s * .403, .108, .259, .017);
      box(rust, 1.687, .89, s * .403, .071, .163, .017);
      for (let i = 0; i < 3; i++) pipe(oxide, .36 + i * .22, 1.05, s * .326, .061, .26);
      box(rust, .59, .994, s * .395, .67, .087, .091);
      axle(iron, -.004, .994, s * .354, .208, .171);
      axle(soot, -.004, .994, s * .45, .115, .043);
      // Bowl lamps on short stalks. Only one survives on the last tractor.
      rod(iron, 1.53, 1.38, s * .34, 1.53, 1.59, s * .51, .048);
      if (!stripped || s < 0) {
        axle(iron, 1.53, 1.59, s * .51, .055, .069);
        parts.push(P('cyl12', iron, 1.56, 1.61, s * .51, .133, .18, .133, 0,0,Q));
        loose('cyl12', 0xd0bb8e, 1.66, 1.61, s * .51, .105, .028, .105, 0,0,Q);
      }
      if (v) rod(iron, .22, .74, s * .22, front, .43, s * (track - .14), .047);
    }
    // Soot-black muffler and bent outlet, mushroom intake cap.
    const stack = v === 1 ? .92 : .51;
    pipe(oxide, stack, 1.97, .17, .068, .42);
    pipe(iron, stack, 2.27, .17, .105, .44);
    if (v) {
      pipe(rust, stack, 2.109, .17, .109, .107);
      pipe(oxide, stack, 2.164, .17, .108, .033);
      pipe(rust, stack, 1.874, .17, .121, .073);
    }
    pipe(rust, stack, 2.46, .17, .111, .054);
    parts.push(P('cyl8', soot, stack + .034, 2.625, .17, .052, .33, .052, 0, 0, -.23));
    rod(soot, stack + .068, 2.777, .17, stack + .195, 2.831, .17, .086);
    pipe(iron, 1.31, 2, -.132, .053, .44);
    pipe(shade(paint,.78), 1.31, 2.193, -.132, .102, .132);
    pipe(soot, 1.31, 2.27, -.132, .132, .043);
    // Open operator platform, steel seat pan and exposed steering column.
    box(iron, -.58, .762, 0, 1.15, .074, 1.18);
    rod(iron, -.96, 1.27, 0, -1.24, 1.73, 0, .104);
    box(oxide, -1.24, 1.725, 0, .51, .074, .55);
    loose('box', 0x4f392b, -1.24, 1.8, 0, .48, .106, .52, 0,0,.04);
    loose('box', 0x523d2f, -1.47, 1.957, 0, .088, .42, .56, 0,0,.22);
    for (const s of [-1,1]) {
      rod(iron, -.58, 1.18, s * .285, -.79, 1.72, s * .37, .031);
      pipe(soot, -.79, 1.74, s * .37, .046, .085);
    }
    rod(iron, -.34, 1.52, 0, -.704, 2.035, 0, .066);
    const steering = P('torus', soot, -.704, 2.035, 0, .264, .264, .24);
    steering.quat.setFromEuler(new THREE.Euler(Q, 0, .607, 'ZYX'));
    parts.push(steering);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      rod(iron, -.704, 2.035, 0, -.704 + .215 * Math.cos(a), 2.035 + .15 * Math.cos(a), .263 * Math.sin(a), .027);
    }
    // Deep paired chevrons on the drive tyres, rolled rims and bolt circles.
    const rearTyre = shape('farmRear', () => tyreGeometry(.6,.53,20));
    const frontTyre = shape('farmFront', () => tyreGeometry(.54,.5,14));
    for (const s of [-1,1]) {
      parts.push(P(rearTyre, tyre, -.86, .96, s * .93, .905,.905,.905,Q));
      axle(shade(rim,.69), -.86,.96,s * .93,.55,.415);
      parts.push(P(RING(.83,20), rim, -.86,.96,s * 1.152,.556,.556,.056));
      for (const [a,b] of [[.38,.69],[2.07,2.35],[4.6,4.78]]) {
        parts.push(P(SECTOR(.85,a+v,b+v,2), rust, -.86,.96,s * 1.184,.548,.548,.012));
      }
      if (v) {
        for (const a of [.53, 3.82, 5.05])
          parts.push(P(SECTOR(.79,a,a + .41,3), rust, -.86,.96,s * 1.193,.535,.535,.012));
        for (const a of [1.57, 3.21])
          parts.push(P(SECTOR(.72,a,a + .65,3), rust, front,.43,s * (track + .103),.233,.233,.014));
      }
      axle(paint, -.86,.96,s * 1.139,.355,.055);
      axle(iron, -.86,.96,s * 1.194,.147,.147);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        axle(oxide, -.86 + .237 * Math.cos(a), .96 + .237 * Math.sin(a), s * 1.18,.038,.041);
      }
      for (let i = 0; i < 14; i++) for (const k of [-1, 1]) {
        const a = i * Math.PI / 7;
        const lug = P('box', 0x39352e, -.86 + .907 * Math.cos(a), .96 + .907 * Math.sin(a), s * .93 + k * .117, .116, .098, .304);
        lug.quat.setFromEuler(new THREE.Euler(k * .6,0,a,'ZYX'));
        parts.push(lug);
      }
      if (!stripped || s < 0) {
        parts.push(P(SECTOR(.96,.86,2.88,12), paint, -.86,.96,s * .93,1.07,1.07,.55));
        parts.push(P(SECTOR(.93,.86,2.88,12), shade(paint,.75), -.86,.96,s * 1.208,1.078,1.078,.031));
        for (const [a,b] of [[.86,1.01],[1.21,1.32],[2.33,2.69]]) {
          parts.push(P(SECTOR(.978,a,b,2), rust, -.86,.96,s * 1.06,1.079,1.079,.304));
          parts.push(P(SECTOR(.918,a,b,2), oxide, -.86,.96,s * 1.229,1.083,1.083,.017));
        }
        rod(iron, -.86,.96,s * .59,-1.08,1.985,s * .657,.072);
      }
      parts.push(P(frontTyre, tyre, front,.43,s * track,.43,.43,.43,Q));
      axle(rim, front,.43,s * track,.236,.191);
      axle(shade(paint,.8), front,.43,s * (track + .1),.159,.055);
      axle(iron, front,.43,s * (track + .143),.075,.071);
    }
    return parts;
  } },
  // an old water tower on four splayed legs: some braces gone, a rusty streaked tank, a holed roof, a ladder
  // decay: 0 = old but whole ... 1 = barely standing. More decay = more braces, rungs and panels gone, more rust, greyer paint.
  // Placed in the world as a destructible structure (structures.js); this one-piece model is what you throw once it's wrecked.
  // an old water tower. Placed in the world as a destructible structure (structures.js); this is the same model in one
  // piece, for when it's carried off whole and thrown.
  watertower: { req: 1.0, gain: 14, r: 2.6, structure: 'waterTower', planks: 8, whole: 'deck', strMult: 0.4, draws: towerDraws,   // (weak enough for an EF0 to strip, as far as WIND_STRIP in config.js lets it)
    build: ({ variant, decay = TOWER_AGES[variant] ?? rand() } = {}) => defsToParts(STRUCT.waterTower(seeded(1 + Math.floor(rand() * 2147483640)), decay)) },
  // an old grain silo, likewise
  silo: { req: 2.0, gain: 20, r: 2.4, structure: 'silo', whole: 's0_0', draws: siloDraws,   // (carried off whole from EF1)
    build: ({ variant, decay = TOWER_AGES[variant] ?? rand() } = {}) => defsToParts(STRUCT.silo(seeded(1 + Math.floor(rand() * 2147483640)), decay)) },
  // ----- the coast and the foothills -----
  // a bleached driftwood log half sunk in the sand: a crooked, tapering trunk, a splayed root end and snapped-off limbs
  // driftwood: one continuous bleached log (short, long, forked or curved, models.js), sunk a little in the sand
  driftwood: { req: 0, gain: 1.5, r: 1.2, large: true, build: ({ variant } = {}) => {
    const c = pick([0xb8ab98, 0xa89a86, 0xc4b8a6]), L = rr(1.8, 3) * 1.35, k0 = rr(-0.05, 0.05);
    const kind = variant ?? Math.floor(((L * 1e4) % 1) * 4), k = Math.min(1.25, Math.max(0.8, L / [2.4, 3.6, 3, 3][kind]));
    return [P(shape('drift' + kind, () => driftwoodGeometry(kind, 31 + kind * 7907)), c, 0, 0, 0, k, k, k, 0, k0 * 6, 0)];
  } },
  lobsterboat: { req: 2, gain: 11, r: 3, large: true, build: () => [P(shape('lobsterHull', BOAT.lobsterHull), 0xffffff, 0, 0, 0, 1, 1, 1), P(shape('lobsterHouse', BOAT.lobsterHouse), 0xffffff, 0, 0, 0, 1, 1, 1), P(shape('lobsterMast', BOAT.lobsterMast), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  trawler: { req: 3, gain: 18, r: 5, large: true, build: () => [P(shape('trawlerHull', BOAT.trawlerHull), 0xffffff, 0, 0, 0, 1, 1, 1), P(shape('trawlerHouse', BOAT.trawlerHouse), 0xffffff, 0, 0, 0, 1, 1, 1), P(shape('trawlerRig', BOAT.trawlerRig), 0xffffff, 0, 0, 0, 1, 1, 1),
    ...BOAT.POUND.map(([x, y, z, l, h, w], i) => LOOSE(P('box', [0xd9d5c6, 0xc9c4b3, 0xe0dccf][i % 3], x, y, z, l, h, w)))] },
  lobstertrap: { req: 0, gain: 1.5, r: 0.6, build: () => [P(shape('lobstertrap', BOAT.trapGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  rowboat: { req:1, gain:4, r:1.6, large:true, build:beachSkiff },
  buoy: { req: 0, gain: 1, r: 0.5, build: ()=>salvage('buoy') },
  berrybush: {req:0,gain:2,r:.86,build:({variant}={})=>{
    const v=variant??Math.floor(rand()*3),s=rr(.77,1.23);
    return [P(shape('berries'+v,()=>berryGeometry(v)),0xffffff,0,0,0,s,s,s)];
  }},
  fieldstone: {req:0,gain:1,r:.44,build:()=>{
    const v=Math.floor(rand()*6),s=rr(.13,.49);
    return [P(shape('outcrop'+v,()=>foothillRock(v)),pick([0x998877,0x756e64,0x948579]),0,0,0,s,s*.85,s)];
  }},
  pine: { req: 1.2, gain: 6, r: 1.4, large: true, build: ({variant}={}) => {
    const h=rr(4.3,9.3), draw=rand(), v=variant??Math.floor(draw*9), width=rr(.83,1.16), yaw=rand()*Math.PI*2;
    for(let i=0;i<7;i++) rand(); // Preserve the world layout.
    return [P(shape('ponderosa'+v,()=>foothillPine(v)),0xffffff,0,0,0,width,h/7,width,0,yaw,0)];
  } },
  mountainrock:{req:999,gain:0,r:6,large:true,build:()=>{
    const parts=[],size=rr(4,9),n=Math.floor(rr(3,7));
    for(let i=0;i<n;i++){
      const v=Math.floor(rr(0,6)),a=i*2.4,d=i?size*rr(.55,1):0,b=i?size*rr(.28,.75):size;
      parts.push(P(shape('outcrop'+v,()=>foothillRock(v)),pick([0x918579,0x847a70,0x998b7c]),Math.cos(a)*d,-b*.12,Math.sin(a)*d,b,b*rr(.7,1.6),b*rr(.65,1.15),0,rr(0,6),0));
    } return parts;
  }},
  boulder: { req: 1.4, gain: 5, r: 1.3, large: true, build: () => {
    const s=rr(.8,1.5), v=Math.floor(s*997)%6, c=pick([0x958c7e,0x847f77,0x9a8b79]);
    return [P(shape('outcrop'+v,()=>foothillRock(v)),c,0,0,0,s,s,s,0,s*9,0)];
  } },
  orecart: { req:.6, gain:3, r:1, build:()=>{
    const p=[],iron=0x373737,steel=0x746959,paint=pick([0xa6532e,0x995331,0x926338]),H=Math.PI/2;
    const box=(...a)=>p.push(P('box',...a));
    // Side-dump tub with a rounded keel and a cast pivot at either end.
    const tub=PRISM('skip',[[-.68,1.44],[-.42,.74],[-.21,.59],[.21,.59],[.42,.74],[.68,1.44]]);
    p.push(P(tub,paint,0,0,0,1,1,1.68));
    box(iron,0,.49,0,1.13,.133,2.06);
    box(iron,0,1.448,0,1.32,.04,1.65);
    for(const s of [-1,1]){
      box(steel,s*.67,1.449,0,.094,.083,1.77);
      box(steel,0,1.45,s*.84,1.42,.084,.08);
      box(iron,0,.49,s*1.06,1.32,.16,.148);
      for(const d of [-1,1]){
        p.push(strut(iron,d*.49,.52,.917*s,d*.085,1.024,.917*s,.093));
        box(0xcc9947,d*.441,.49,1.14*s,.23,.083,.018);
      }
      p.push(P('cyl12',iron,0,1.03,.91*s,.149,.176,.149,H),P('cyl8',steel,0,1.03,1.011*s,.082,.049,.082,H));
      for(const z of [-.72,0,.72]){
        p.push(strut(0x5c4131,.43*s,.72,z,.69*s,1.44,z,.078));
        for(const y of [.83,1.32])p.push(P('cyl8',0xb59c76,s*(.47+(y-.72)*.36),y,z,.033,.057,.033,0,0,H));
      }
      for(const z of [-.59,.59]){
        p.push(P('cyl12',iron,.45*s,.246,z,.246,.134,.246,0,0,H),
          P('cyl12',steel,.53*s,.246,z,.171,.039,.171,0,0,H),
          P('cyl8',iron,.57*s,.246,z,.078,.07,.078,0,0,H));
      }
    }
    const ore=seeded(7712);
    for(let i=0;i<21;i++){
      const x=(i%3-1)*.372,z=(Math.floor(i/3)-3)*.229;
      p.push(P('ico',[0x504b47,0x655646,0x453f39,0x987147][i%4],x,1.47+.19*(1-Math.abs(x)*1.51-Math.abs(z)*.54),z,.18+ore()*.097,.126+ore()*.12,.159,ore(),ore(),ore()));
    }
    return p;
  }},
  shack: { req: 1.0, gain: 12, r: 3, structure: 'shack', planks: 5, whole: 'ridge', strMult: 0.07, noSpawn: true, build: () => [] },   // flimsy: a dust devil pulls bits off it; EF0 carries it off whole
  gasstore: { req: 1.6, gain: 14, r: 5.6, structure: 'gasStore', planks: 8, noSpawn: true, build: () => [] },   // the gas station (gasStation())
  gascanopy: { req: 1.2, gain: 6, r: 3.2, structure: 'gasCanopy', noSpawn: true, build: () => [] },
  gassign: { req: 1.2, gain: 4, r: 1.6, structure: 'gasSign', noSpawn: true, build: () => [] },
  // a flagpole in a stone base (flagpole.js), its flag flying: lifted whole from EF1 up, broken into loose stones by a hurled truck or a few lighter hits (BREAKS)
  flagpole: { req: 2, gain: 4, r: 1, large: true, noSpawn: true, pivots: { flag: FLAG.FLAG_AT }, build: () => [P(shape('flagpole', FLAG.flagpoleGeometry), 0xffffff, 0, 0, 0, 1, 1, 1), Object.assign(P(shape('flag', FLAG.flagGeometry), 0xffffff, ...FLAG.FLAG_AT, 1, 1, 1), { pivot: 'flag' })] },
  // the Green Dolphin Motel (motel.js), its sign, and what stands about it
  motel: { req: 2, gain: 26, r: 20, structure: 'motel', planks: 24, noSpawn: true, build: () => [] },
  bikerbar: { req: 2, gain: 22, r: 10, structure: 'bikerbar', planks: 10, noSpawn: true, build: () => [] },   // (bikerbar.js)
  lodge: { req: 2.2, gain: 30, r: 13, structure: 'lodge', planks: 24, salvType: 'log', noSpawn: true, build: () => [] },   // (lodge.js; its walls come apart into logs)
  lawnchair: { req: 0, gain: 1, r: 0.6, noSpawn: true, build: () => [P(shape('lawnchair', LODGE.lawnChairGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  diner: { req: 1.6, gain: 16, r: 9, structure: 'diner', planks: 8, noSpawn: true, build: () => [] },   // (diner.js)
  motelsign: { req: 1.2, gain: 5, r: 1.6, structure: 'motelSign', noSpawn: true, build: () => [] },
  vending: { req: 0, gain: 2.5, r: 0.8, large: true, noSpawn: true, build: ({ variant } = {}) => { const k = (variant ?? LOOKS.vending++) % MOTEL.VENDING; return [P(shape('vending' + k, () => MOTEL.vendingGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  ...Object.fromEntries(Object.entries(DINER.LETTERS).map(([type, ch]) => [type, { req: 0, gain: 0.8, r: 0.6, noSpawn: true, build: () => [P(shape(type, () => DINER.letterGeometry(ch)), 0xffffff, 0, 0, 0, 1, 1, 1)] }])),   // the letters of the diner's sign
  bench: { req: 0, gain: 1.5, r: 0.9, noSpawn: true, build: () => [P(shape('bench', MOTEL.benchGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  picnictable: { req: 0.4, gain: 2, r: 1, noSpawn: true, build: ({ variant } = {}) => { const k = (variant ?? LOOKS.picnictable++) % 2; return [P(shape('picnictable' + k, () => DINER.picnicTableGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  dumpster: { req: 0, gain: 3.5, r: 1.1, large: true, noSpawn: true, build: ({ variant } = {}) => { const k = (variant ?? LOOKS.dumpster++) % 2; return [P(shape('dumpster' + k, () => DINER.dumpsterGeometry(k)), 0xffffff, 0, 0, 0, 1, 1, 1)]; } },
  parkstone: { req: 0.4, gain: 1.2, r: 0.9, noSpawn: true, build: () => [P(shape('parkstone', MOTEL.parkStoneGeometry), 0xffffff, 0, 0, 0, 1, 1, 1)] },
  lookout: { gain:22, r:4.6, structure:'lookout', planks:18, noSpawn:true, build:()=>[] },
  cabin: { req: 2.2, gain: 16, r: 3.6, roadGap: 4, structure: 'cabin', planks: 12, salvType: 'log', noSpawn: true, build: () => [] },   // comes apart into logs; roadGap: kept 4 m further back from the road than other things
  mine: { req: 2.0, gain: 8, r: 2.4, structure: 'mineFrame', noSpawn: true, build: () => [] },
  dock: { req: 2.0, gain: 10, r: 2, structure: 'dock', noSpawn: true, build: () => [] },
  derrick: { req:1, gain:5, r:3.2, scrap:8, build:oilTower },
  windmill: {req:1, gain:4, r:2.6, scrap:6, pivots:{wheel:[0,10.72,.94]}, build:pastureMill},
  // a nodding-donkey pumpjack, beam along x: the walking beam rocks on the samson post, the cranks and their
  // weights go round, the pitman arms link the two, and the horse head lifts the bridle and rod straight up and down
  // Company beam pumps. The two picker calls preserve the field layout.
  pumpjack: { req:1, gain:3, r:2.6, scrap:5, pivots:{
    beam:[PJ.bx,PJ.by,0], crank:[PJ.cx,PJ.cy,0], pitman:[PJ.ex0,PJ.ey0,0],
    rod:[PJ.wx,0,0], bridle:[PJ.wx,PJ.by,0], pulley:[-3.94,.91,0]
  }, build:()=>{
    const {bx,by,cx,cy,R,ex0,ey0,L,Rh,wx,carrier}=PJ;
    const paint=pick([0x364747,0x394342,0x414a48,0x414846]), signal=pick([0xb55330,0xbd5c35,0xb5542d]);
    const edge=0x232a29, zinc=0x888881, cream=0xd9cfaa, grease=0x302b25, dust=0x736650;
    const parts=[], H=Math.PI/2;
    function add(j,p){if(j)p.pivot=j;parts.push(p);}
    const box=(j,...a)=>add(j,P('box',...a)), bar=(j,...a)=>add(j,strut(...a));
    const axle=(j,c,x,y,z,r,w)=>add(j,P('cyl12',c,x,y,z,r,w,r,H));
    const slab=(j,key,outline,c,z,w)=>add(j,P(PRISM(key,outline),c,0,0,z,1,1,w));
    // Concrete sleepers, skid channels and bolted foot plates.
    for(const x of [-3.86,-2.22,-.98,1.46]){
      box(null,0x928877,x,.095,0,.59,.19,2.47);
      box(null,edge,x,.24,0,.35,.12,2.12);
    }
    for(const s of [-1,1]){
      box(null,paint,-1.23,.382,s*.84,6.41,.17,.19);
      box(null,dust,-1.23,.313,s*.944,6.41,.027,.023);
      for(const x of [-3.86,-2.22,-.98,1.46])box(null,zinc,x,.328,s*1.01,.098,.075,.098);
      // Tapered lattice tower with two bays of diagonal bracing.
      const leg=(side,t)=>[bx+side*(1.22-1.09*t),.47+t*(by-.73),s*(.84-.5*t)];
      for(const side of [-1,1]){
        bar(null,paint,...leg(side,0),...leg(side,1),.204);
        box(null,edge,bx+side*1.22,.505,s*.84,.425,.088,.37);
      }
      for(const t of [.33,.68])bar(null,paint,...leg(-1,t),...leg(1,t),.122);
      for(const [a,b] of [[0,.33],[.33,.68]])for(const side of [-1,1])
        bar(null,paint,...leg(side,a),...leg(-side,b),.073);
      for(let i=0;i<10;i++){
        const [x,y,z]=leg(1,.075+i*.09);
        if(s===1)axle(null,zinc,x+.08,y,0,.029,2*z);
      }
    }
    box(null,paint,bx,by-.21,0,.75,.235,1.23);
    axle(null,edge,bx,by,0,.214,1.22);
    // Plate girder with a deep centre, equaliser and stiffener ribs.
    const B='beam',C='crank',T='pitman';
    slab(B,'walkingWeb',[[-2.98,by+.28],[bx,by+.054],[3.34,by+.28],[3.34,by+.66],[-2.98,by+.66]],paint,0,.14);
    box(B,edge,.18,by+.68,0,6.42,.087,.51);
    for(const x of [-2.98,3.34])bar(B,paint,bx,by+.06,0,x,by+.27,0,.139);
    for(const x of [-2.77,-1.99,-.91,.2,1.32,2.41,3.08]){
      const bottom=.07+.066*Math.abs(x-bx);
      box(B,paint,x,by+(bottom+.66)/2,0,.064,.66-bottom,.417);
    }
    axle(B,paint,ex0,ey0,0,.157,2.23);
    box(B,paint,ex0,by+.121,0,.43,.47,.36);
    // Curved horsehead follows a circle centred at the saddle bearing.
    const face=[[bx+2.31,by+.1],[bx+2.95,by-1.29]];
    for(let i=0;i<=12;i++){
      const a=-.398+i*.061;
      face.push([bx+(Rh-.063)*Math.cos(a),by+(Rh-.063)*Math.sin(a)]);
    }
    face.push([bx+2.66,by+1.043],[bx+2.31,by+.57]);
    slab(B,'horseCheek',face,signal,0,.632);
    add(B,P(SECTOR(.978,-.409,.35,14),edge,bx,by,0,Rh,Rh,.725));
    for(const s of [-1,1]){
      const z=s*.327;
      axle(null,zinc,bx,by,s*.634,.136,.062);
      axle(null,grease,bx,by,s*.677,.066,.038);
      for(const a of [-.274,.261]){
        const x=bx+(Rh-.24)*Math.cos(a), y=by+(Rh-.24)*Math.sin(a);
        axle(B,edge,x,y,z,.063,.039);
      }
      for(let i=0;i<3;i++)box(B,cream,bx+2.826+i*.18,by+.271,z,.102,.438,.02,0,0,-.42);
      bar(B,shade(signal,.66),bx+2.43,by+.096,z,bx+3.021,by-1.18,z,.063);
      box(B,cream,-1.451,by+.409,s*.079,.776,.161,.031);
      for(let i=0;i<5;i++)box(B,paint,-1.69+i*.104,by+.406,s*.099,i===2?.079:.041,.108,.015);
      box('bridle',edge,wx,by-.5,s*.235,.032,1,.032);
    }
    // Polished rod and wellhead with a flanged return pipe.
    box('rod',edge,wx,carrier,0,.196,.115,.692);
    for(const s of [-1,1])box('rod',zinc,wx,carrier+.075,s*.235,.109,.116,.097);
    add('rod',P('cyl8',0xc6c5b7,wx,(carrier-.94)/2,0,.042,carrier+.94,.042));
    box(null,0x888074,wx,.114,0,1.29,.228,1.22);
    for(const [y,r,h,c] of [[.52,.192,.58,paint],[.306,.314,.106,edge],[.79,.268,.105,edge],[.99,.117,.31,zinc],[1.145,.157,.096,grease]])
      add(null,P('cyl12',c,wx,y,0,r,h,r));
    bar(null,paint,wx,.552,0,wx+.964,.552,0,.154);
    bar(null,paint,wx+.964,.611,0,wx+.964,.01,0,.154);
    axle(null,edge,wx,.552,.247,.084,.424);
    add(null,P(RING(.8,12),signal,wx,.552,.465,.21,.21,.038));
    for(let j=0;j<3;j++)box(null,signal,wx,.552,.465,.39,.033,.031,0,0,j*Math.PI/3);
    // Finned motor and belt drive inside the twin flyweight planes.
    box(null,paint,-3.21,.581,0,2.59,.217,1.34);
    axle(null,paint,-3.94,.91,0,.318,.92);
    for(let j=-3;j<=3;j++)axle(null,edge,-3.94,.91,j*.095,.347,.034);
    axle('pulley',zinc,-3.94,.91,.531,.236,.09);
    box('pulley',edge,-3.94,.91,.586,.401,.051,.041);
    box(null,paint,cx,1.15,0,1.22,.97,.914);
    axle(null,paint,cx,cy,0,.628,.914);
    axle(null,edge,cx,cy,0,.155,1.88);
    axle(C,zinc,cx,cy,.535,.472,.105);
    const line=Math.atan2(cy-.91,cx+3.94), wrap=Math.acos(-.236/Math.hypot(cx+3.94,cy-.91));
    for(const a of [line+wrap,line-wrap]){
      const x=Math.cos(a),y=Math.sin(a);
      bar(null,edge,-3.94+.236*x,.91+.236*y,.536,cx+.472*x,cy+.472*y,.536,.057);
    }
    for(const s of [-1,1]){
      const z=s*.81;
      // Cast crescent counterbalances run inboard of the connecting arms.
      box(C,paint,cx+.464,cy,z,1.39,.239,.178);
      axle(C,edge,cx,cy,z,.231,.264);
      axle(C,zinc,cx,cy,s*.968,.118,.086);
      add(C,P(SECTOR(.592,-.781,.781,10),signal,cx,cy,z,1.285,1.285,.265));
      add(C,P(SECTOR(.922,-.781,.781,10),shade(signal,.67),cx,cy,z,1.3,1.3,.29));
      for(const a of [-.5,.5])axle(C,edge,cx+1.003*Math.cos(a),cy+1.003*Math.sin(a),s*.955,.059,.039);
      axle(C,zinc,cx+R,cy,s*.972,.096,.396);
      box(T,zinc,ex0,ey0-L/2,s*1.084,.094,L,.105);
      for(const y of [ey0,ey0-L]){
        axle(T,paint,ex0,y,s*1.084,.161,.16);
        axle(T,cream,ex0,y,s*1.18,.068,.056);
      }
      box(T,edge,ex0,ey0-L*.59,s*1.084,.129,.312,.138);
    }
    return parts;
  } },
  // scrap metal torn off a derrick or a pumpjack: a bent bit of rusty sheet or a length of angle iron
  scrap: { req: 0, gain: 0.8, r: 0.5, noSpawn: true, build: () => {
    const c = pick(RUSTS);
    // a sheet of corrugated metal with one end folded up, or a length of angle iron kinked in the middle
    if (rand() < 0.5) return [P(shape('corrBent', () => corrugatedGeometry(0.6)), c, 0, 0.03, 0, rr(0.7, 1.0), 1, rr(0.45, 0.7), 0, rand() * Math.PI, 0)];
    const c2 = pick(RUSTS), L1 = rr(0.5, 0.8), L2 = rr(0.3, 0.6), k = rr(0.25, 0.5);
    const at = (x, y, z) => [x * Math.cos(k) + z * Math.sin(k), y, -x * Math.sin(k) + z * Math.cos(k)];
    return [P('box', c, -L1 / 2, 0.006, 0, L1, 0.012, 0.08), P('box', c, -L1 / 2, 0.046, -0.034, L1, 0.068, 0.012),
      P('box', c2, ...at(L2 / 2, 0.009, 0), L2, 0.012, 0.08, 0, k, 0), P('box', c2, ...at(L2 / 2, 0.049, -0.034), L2, 0.068, 0.012, 0, k, 0)];
  } },
  // a longhorn steer, facing +x: mostly browns and blacks, some splashed with white, horns spreading wide
  cow: { req: 1, gain: 3, r: 1.3, large: true, build: () => {
    const BROWN = [0x7a4a2a, 0x5e3820, 0x8a5230, 0x6a4026], BLACK = 0x2a2624, WHITE = 0xe8e2d4, TAN = 0xb08452;
    // (the same draws, in the same order, as the old box-built steer, so the herds come out the same)
    const k = rand(), coat = k < 0.32 ? pick(BROWN) : k < 0.54 ? BLACK : k < 0.74 ? BLACK : k < 0.92 ? pick(BROWN) : TAN;
    const splash = k >= 0.54 && k < 0.92;   // black-and-white or brown-and-white
    const span = rr(0.75, 1.0), spots = [];
    let belly = false;
    if (splash) {
      for (let n = 0; n < 2 + Math.floor(rand() * 2); n++) spots.push([rr(-0.7, 0.5), rr(1.0, 1.12), rr(0.35, 0.6), rr(0.5, 0.88)]);
      belly = rand() < 0.5;
    }
    // the rest of its look comes from those draws, not from more of them
    const own = seeded(Math.floor(k * 1e9) + 7), r2 = (a, b) => a + own() * (b - a);
    const sp = spots.map(([x, y, len, h]) => { const side = own() < 0.4 ? 0 : own() < 0.5 ? 1 : -1;
      return { c: [x, y + 0.04, side * 0.32], r: [len * 0.6 + 0.12, h * 0.5, side ? 0.4 : 0.62] }; });
    if (belly) sp.push({ c: [0.05, 0.62, 0], r: [0.8, 0.2, 0.6] });
    const socks = splash ? [0, 1, 2, 3].map(() => own() < 0.45) : [false, false, false, false];
    const col = { coat: new THREE.Color(coat), white: new THREE.Color(WHITE), horn: new THREE.Color(0xe2d4b2).multiplyScalar(r2(0.92, 1.04)),
      tip: new THREE.Color(0x3a3028), nose: new THREE.Color(0x3a2e2a), hoof: new THREE.Color(0x2a2420) };
    const key = `cow:${coat}:${span.toFixed(2)}:${sp.map((q) => [...q.c, ...q.r].map((v) => v.toFixed(2)).join(',')).join(';')}`;
    const parts = [P(shape(key, () => longhornGeometry({ col, spots: sp, span, blaze: splash, muzzleWhite: splash })), 0xffffff, 0, 0, 0, 1, 1, 1)];
    // legs (front left, front right, back left, back right): marked so spawn() can hang them from the hips and swing them
    [[0.72, 0.27], [0.72, -0.27], [-0.72, 0.27], [-0.72, -0.27]].forEach(([x, z], leg) => {
      const hind = leg > 1, sock = socks[leg];
      const p = P(shape(`cowleg:${coat}:${hind}:${sock}`, () => longhornLegGeometry({ col, hind, sock, hip: HIP_Y })), 0xffffff, x, HIP_Y, z, 1, 1, 1);
      p.leg = leg + 1;
      parts.push(p);
    });
    return parts;
  } },
  locomotive: { req:1.2, gain:18, r:3.4, large:true, noSpawn:true, pivots:dieselJoints, build:opt=>railVehicle(true,opt) },
  freightcar: { req:1.2, gain:12, r:3.2, large:true, noSpawn:true, pivots:truckJoints, build:opt=>railVehicle(false,opt) },
  // what the freight cars carry: lumps of coal and sacks of grain, sucked out of the cars by the storm from EF1
  coal: { req: 0, gain: 1, r: 0.35, noSpawn: true, build: ()=>looseCargo(false) },
  grain: { req: 0, gain: 1, r: 0.4, noSpawn: true, build: ()=>looseCargo(true) },
  // An old single-wide trailer, length along x: skirting round the bottom, siding with a coloured band, a gently
  // crowned roof with a vent and sometimes an air conditioner, framed windows, a door with an awning or a little
  // porch, and the hitch it came on. Three looks, taken in turn. Glass, the door, the steps and the hitch come loose.
  mobilehome: { req: 1.2, gain: 12, r: 3.4, large: true, build: ({ variant } = {}) => {
    // Keep the two original palette draws so the rest of the map stays put.
    const v = variant ?? LOOKS.mobilehome++ % 3, old = v === 2, porch = v === 1;
    const body = shade([0xd5cfb7, 0xcbbda2, 0xada594][v], pick([.94, 1, 1.04]));
    const band = shade([0x63786b, 0x906043, 0x776557][v], pick([.9, 1, 1.08]));
    const trim = shade(body, 1.16), skirt = shade(body, .49), roof = old ? 0x776d60 : 0x918e82;
    const iron = 0x49443b, wood = 0x816549, glass = old ? 0x343633 : 0x3d4846;
    const L = 11, W = 3.4, B = .5, T = 3, ZX = Math.PI / 2, hw = W / 2;
    const parts = [], box = (...args) => parts.push(P('box', ...args));
    box(body, 0, 1.75, 0, L, T - B, W);
    // Lap siding, two-tone lower panels and belt trim.
    box(band, 0, .84, 0, 11.024, .68, 3.424);
    box(band, 0, 2.59, 0, 11.024, old ? .1 : .19, 3.424);
    box(iron, 0, .53, 0, 11.07, .09, 3.47);
    for (let i = 1; i < 12; i++) {
      const y = B + i * .207;
      box(shade(y < 1.18 ? band : body, .72), 0, y, 0, 11.036, .022, 3.436);
    }
    box(trim, 0, 1.14, 0, 11.05, .045, 3.45);
    parts.push(P(RTOP(.5), roof, 0, T + .1, 0, 3.62, .24, 11.24, 0, ZX, 0));
    box(iron, 0, 2.97, 0, 11.2, .082, 3.59);
    for (const sx of [1, -1]) for (const sz of [1, -1])
      box(trim, sx * 5.5, 1.74, sz * hw, .09, 2.4, .09);
    // Recessed chassis visible between missing skirt panels.
    box(0x39352e, 0, .28, 0, 10.45, .44, 2.54);
    for (const s of [-1, 1]) {
      box(skirt, 5.39 * s, .25, 0, .1, .5, 3.24);
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * .9;
        if (i === 2 || (old && i === 9)) {
          for (const y of [.11,.34]) box(0x746f65, x, y, 1.44 * s, .53, .21, .3);
        } else box(shade(skirt, i % 2 ? 1 : .91), x, .25, s * 1.6, .887, .5, .09, i === (porch ? 7 : 3) ? s * .25 : 0);
      }
    }
    // Dark window seals, inset sliding panes and unevenly lowered blinds.
    const win = (side, u, w, h, y, blind = 0) => {
      const end = side === 'x', sign = side === '-z' ? -1 : 1;
      const pane = (color, dx, dy, out, a, b, depth) => end
        ? P('box', color, 5.5 + out, y + dy, u + dx, depth, b, a)
        : P('box', color, u + dx, y + dy, sign * (hw + out), a, b, depth);
      parts.push(pane(iron, 0, 0, .033, w + .15, h + .15, .055),
        LOOSE(pane(glass, 0, 0, .07, w, h, .026), 'glass'),
        pane(trim, 0, -h / 2 - .055, .084, w + .25, .075, .14),
        pane(trim, 0, h / 2 + .055, .084, w + .2, .07, .13));
      for (let i = 0; i < blind; i++) {
        const bent = blind > 1 && i === blind - 1;
        const slat = pane(shade(body, .66), 0, h / 2 - .058 - i * .1 - (bent ? .085 : 0), .089, w - .04, .082, .012);
        if (bent) slat.quat.setFromAxisAngle(end ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1), .16 / w);
        parts.push(slat);
      }
      parts.push(pane(trim, 0, 0, .106, .048, h, .03), pane(trim, 0, .08, .106, w, .04, .03));
    };
    const doorX = porch ? -.25 : 1.25;
    win('z', -3.62, 2.28, 1.04, 1.83, old ? 0 : 3);
    win('z', porch ? 2.35 : -1.3, .91, .63, 1.99, 1);
    win('z', porch ? 4.18 : 3.83, 1.47, .95, 1.81, old ? 5 : 1);
    win('x', 0, 2.24, 1, 1.85, old ? 4 : 2);
    for (const x of [-3.65, -.62, 3.6]) win('-z', x, 1.65, .9, 1.84, x < 0 ? 3 : 0);
    box(iron, doorX, 1.52, 1.735, 1.12, 2, .06);
    parts.push(LOOSE(P('box', shade(band, .82), doorX, 1.51, 1.79, .94, 1.92, .066)));
    box(trim, doorX, 1.98, 1.831, .65, .67, .035);
    box(glass, doorX, 1.98, 1.86, .55, .56, .03);
    box(trim, doorX, 1.98, 1.885, .56, .04, .02);
    box(0xb8a27a, doorX - .34, 1.43, 1.86, .112, .09, .09);
    box(iron, doorX, .55, 1.88, 1.14, .09, .35);
    box(iron, doorX - .78, 2.23, 1.76, .2, .28, .12);
    box(0xe3c390, doorX - .78, 2.22, 1.84, .14, .18, .09);
    // Sagging fabric awning, a patched lean-to porch, or a bare stoop.
    if (porch) {
      for (let i = -4; i <= 4; i++)
        box(shade(wood, i % 2 ? .8 : 1), doorX + i * .35, .49, 2.44, .342, .11, 1.42);
      for (const k of [-1, 1]) {
        const x = doorX + k * 1.46;
        box(0x5f4936, x, 1.25, 3.07, .13, 2.5, .13);
        box(wood, x, 1.32, 2.44, .1, .1, 1.26);
        box(wood, x - k * .43, 1.31, 3.07, .94, .1, .1, 0, 0, k === 1 ? .095 : 0);
        box(wood, x - k * .87, .92, 3.07, .1, .8, .1);
        parts.push(strut(wood, x, 2.01, 3.07, x - k * .47, 2.43, 3.07, .09));
      }
      box(wood, doorX, 2.44, 3.07, 3.25, .14, .14);
      for (let i = -3; i <= 3; i++)
        box(i === 2 ? 0x86573b : i % 2 ? 0x70685c : roof, doorX + i * .49, 2.665, 2.46, .49, .09, 1.63, .21);
    } else if (!old) {
      for (let i = -4; i <= 4; i++) {
        const x = doorX + i * .24, c = i % 2 ? 0x657362 : 0xb9aa8c;
        box(c, x, 2.69, 2.19, .24, .055, 1.04, .31);
        if (i !== 2) box(c, x, 2.47, 2.67, .238, .14, .046, i === 1 ? -.5 : 0);
      }
      for (const k of [-1, 1]) parts.push(strut(iron, doorX + k, 2, 1.74, doorX + k, 2.51, 2.66, .045));
    }
    const stepZ = porch ? 3.31 : 2.1;
    for (const k of [-1, 1]) box(0x6b6559, doorX + k * .4, .16, stepZ, .22, .32, .46);
    parts.push(LOOSE(P('box', wood, doorX, .354, stepZ, 1.23, .087, .52, 0, .05, .026)),
      LOOSE(P('box', 0x66503e, doorX - .06, .11, stepZ + .41, 1.13, .22, .37, 0, -.05)));
    // Oxide runs under fasteners, discoloured replacement sheet and nailed planks.
    for (const s of [-1, 1]) {
      for (const x of [-5.28, -4.95, -2.33, 3.05, 4.88, 5.28]) {
        const h = (.32 + .22 * Math.sin(x * 4 + v)) * (old ? 1.5 : .9);
        box(0x906344, x, 2.92 - h / 2, s * 1.724, .063, h, .01);
        box(0x77523d, x + .057, 2.92 - h / 4, s * 1.724, .054, h / 2, .01);
      }
      // Water damage along the bottom hem and rust at the panel joins.
      for (const x of [-5.27, -2.67 + v, .22, 2.69, 5.29]) {
        const h = .15 + .09 * Math.cos(9 * x + v);
        box(0x604636, x, .59, s * 1.725, .37, .08, .013);
        box(0x80543c, x + .07, .59 + h / 2, s * 1.726, .135, h, .013);
        box(0x946646, x - .045, .59 + h * .33, s * 1.726, .083, h * .66, .013);
      }
      const patch = [-3.65, 3.91, -4.44][v];
      box(0x817c6f, patch, .83, s * 1.74, 1.26, .45, .035, 0, 0, .035);
      for (const x of [patch - .49, patch + .49]) box(iron, x, .97, s * 1.766, .053, .053, .02);
    }
    for (let i = 0; i < (old ? 3 : 1); i++) {
      const x = old ? -3.62 : porch ? 4.18 : 3.83, len = old ? 2.62 : 1.78;
      const y = old ? 1.51 + .32 * i : 1.62, tilt = i === 1 ? -.18 : porch ? .14 : -.115;
      parts.push(P('box', i === 1 ? 0x69513c : 0x907153, x, y, 1.895 + .052 * i, len, .19, .05, 0, 0, tilt));
      for (const k of [-1,1]) box(iron, x + k * (len / 2 - .12), y + k * (len / 2 - .12) * tilt, 1.93 + .052 * i, .04, .04, .025);
    }
    if (old) {
      box(0x665447, 1.27, 2.65, 1.77, 1.47, .095, .12, 0, 0, -.065);
      parts.push(strut(iron, .63, 2.64, 1.76, .47, 2.14, 2.05, .056));
    }
    // Flat tar repairs, capped flue, rusty cooler and an off-kilter TV aerial.
    for (const x of [-4.17 + v * .4, .68 - v, 4.37])
      box(x < 0 ? 0x674732 : 0x59564e, x, 3.201, 0, .95, .065, .72, 0, x * .06);
    parts.push(P('cyl8', iron, -3.2, 3.45, .55, .105, .59, .105),
      P('cyl8', 0x665040, -3.2, 3.75, .55, .17, .06, .17));
    if (!old) {
      box(0xaaa38f, 2.55, 3.39, -.12, 1.2, .44, .98);
      box(roof, 2.55, 3.63, -.12, 1.26, .06, 1.03);
      for (let i = 0; i < 3; i++) box(iron, 2.55, 3.31 + i * .09, .38, .91, .044, .04);
    }
    const ax = old ? 3.4 : -4.27, tip = ax + (old ? .94 : -.18), high = old ? 3.88 : 4.36;
    parts.push(strut(iron, ax, 3.14, -.65, tip, high, -.65, .044));
    box(iron, tip, high, -.65, 1.37, .042, .045);
    for (let i = -1; i <= 1; i++) box(iron, tip + i * .5, high + .025, -.65, .04, .035, .95 + i * .21, 0, old ? i * .24 : .04);
    // the hitch: an A-frame tongue out of the front, the coupler and a jack stand
    for (const k of [1, -1]) parts.push(strut(0x5a5652, L / 2 - 0.2, 0.36, k * 1.1, L / 2 + 1.2, 0.36, 0, 0.1));
    parts.push(LOOSE(P('box', 0x6a6662, L / 2 + 1.3, 0.38, 0, 0.36, 0.14, 0.18)), P('cyl8', 0x5a5652, L / 2 + 0.9, 0.2, 0, 0.05, 0.4, 0.05));
    return parts;
  } },
  // a broken-down car left by a trailer: no wheels, up on cinder blocks, faded paint, rust, the hood sprung. Front is +x.
  // The body and cabin are each one shape (a side outline pushed through the car's width), the glass laid on the
  // cabin's slopes, the empty wheel arches dark half-discs. Three looks, taken in turn: a sedan, a wagon, a fastback.
  junkcar: { req: 2, gain: 8, r: 2.1, large: true, build: ({variant}={})=>salvageCar(variant ?? LOOKS.junkcar++ % 3) },
  pickup: { req: 2, gain: 8, r: 2.1, large: true, build: ({tone,variant}={})=>farmTruck(tone,variant) },
  // Axle centres are shared by the rolling rig and both vehicle builds.
  // the biker gang's motorcycles, on their stands
  chopper: { req: PHYS.lift.chopper, gain: 5, r: 1.1, large: true, build: () => ['body', 'front', 'rear'].map((q) => P(shape('chopper' + q, () => chopperGeometry(0, q)), 0xffffff, 0, 0, 0, 1, 1, 1)) },
  chopper2: { req: PHYS.lift.chopper2, gain: 5, r: 1.1, large: true, build: () => ['body', 'front', 'rear'].map((q) => P(shape('chopper2' + q, () => chopperGeometry(1, q)), 0xffffff, 0, 0, 0, 1, 1, 1)) },
  chopper3: { req: PHYS.lift.chopper3, gain: 5, r: 1.1, large: true, build: () => ['body', 'front', 'rear'].map((q) => P(shape('chopper3' + q, () => chopperGeometry(2, q)), 0xffffff, 0, 0, 0, 1, 1, 1)) },
  sedan: { pivots: { front: [1.405,.325,0], rear: [-1.405,.325,0] }, req: 2, gain: 8, r: 2.1, large: true,
    build: ({variant} = {}) => highwaySedan(variant ?? LOOKS.sedan++ % 5) },
  // the Stormchasers' van: body, wheels, turning radar and the two men, each on a joint of its own
  stormchaser: { pivots: chase.PIVOTS, req: 2, gain: 10, r: 2.2, large: true, build: () => VAN_PARTS.map(([key, make, pivot]) => { const at = pivot ? chase.PIVOTS[pivot] : [0, 0, 0], p = P(shape(key, make), 0xffffff, ...(key.startsWith('vanman') ? [0, 0, 0] : at), 1, 1, 1); if (pivot) p.pivot = pivot; return p; }) },
  truck: { pivots: { front: [1.77,.395,0], rear: [-2.07,.395,0] }, req: 2, gain: 8, r: 2.4, large: true,
    build: highwayTruck },
};

// Three distinct shells on blocks: a buckled land yacht, a stripped family
// wagon and a short-deck coupe. The empty glass openings look into the seats.
function salvageCar(v) {
  const wagon=v===1, sport=v===2, parts=[], half=Math.PI/2;
  const paint=pick([[0x937957,0x827966,0x846048],[0x536d6b,0x647769,0x6c7d84],[0x99543a,0x975034,0xa68243]][v]);
  const iron=0x393533, dark=0x201f1d, ox=0x71412c, metal=0x948d7d, seat=0x594335;
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const box=(c,x,y,z,l,h,w,a=0,t=0,r=0)=>parts.push(P('box',c,x,y,z,l,h,w,a,t,r));
  const rail=(c,a,b,r)=>parts.push(rod('cyl6',c,V(...a),V(...b),r));
  const beam=(color,x,y,u,h,z,t,w)=>{
    box(color,(x+u)/2,(y+h)/2,z,Math.hypot(u-x,h-y),t,w,0,0,Math.atan2(h-y,u-x));
  };
  const nose=[2.48,2.25,2.36][v], tail=[-2.54,-2.41,-2.13][v], rear=[-1.53,-1.48,-1.31][v], front=[1.54,1.43,1.47][v];
  const w=[.963,.905,.934][v], belt=[1.014,1.09,.96][v], sill=.403;
  const back=[-1.64,-2.34,-1.99][v], a=[1.01,1.08,.79][v], high=[1.506,1.667,1.377][v];
  const left=[-1.17,-2.19,-.72][v], right=[.51,.509,.16][v];
  const shell=shape('salvage:'+v,()=>{
    const b=new Builder(), up=V(0,1,0);
    const sections=[tail,tail+.12,back,a,nose-.17,nose];
    for(const axle of [rear,front]) for(let i=0;i<=12;i++) sections.push(axle+.439*Math.cos(i*Math.PI/12));
    const xs=[...new Set(sections.map(x=>+x.toFixed(5)))].sort((x,y)=>x-y);
    for(const s of [-1,1]) {
      const dir=V(0,0,s);
      const station=x=>{
        const dx=Math.min(Math.abs(x-front),Math.abs(x-rear)), y=sill+Math.sqrt(Math.max(0,.439**2-dx**2));
        const tip=Math.max(0,x-nose+.47), dent=!v&&s===1?Math.max(0,x-nose+.6):0;
        const rise=sport ? .048*Math.max(0,Math.min(1,-x-.48)):0;
        const h=belt+rise-tip*.17-dent*.22;
        const z=w-Math.max(0,tail+.12-x)*.36-.28*tip-.32*dent;
        return [V(x,y,s*.65),V(x,y,s*(z-.038)),V(x,y+.032,s*z),V(x,h-.123,s*z),
          V(x,h-.056,s*(z+.008)),V(x,h,s*(z-.068)),V(x,h-.016,s*.667)];
      };
      for(let i=1;i<xs.length;i++){
        const x=xs[i-1],z=xs[i],p=station(x),q=station(z);
        for(let j=0;j<6;j++) b.quad(p[j],q[j],q[j+1],p[j+1],[.26,.52,.9,1.16,.88,.74][j],j===0?V(0,-1,0):j>3?up:dir);
      }
    }
    return b.geometry();
  });
  parts.push(P(shell,paint,0,0,0,1,1,1));
  box(dark,(tail+nose)/2,.589,0,nose-tail-.06,.378,1.31);
  box(iron,(a+nose)/2,.826,0,nose-a,.11,1.34);
  box(paint,(back+tail)/2,belt-.048,0,back-tail+.04,.082,1.43);
  for(const sign of [-1,1]) {
    box(iron,tail-.042,.479,sign*.453,.206,.085,.106);
    box(iron,nose-.397,.789,sign*.662,.689,.129,.095);
  }
  box(paint,tail+.025,(belt+.41)/2,0,.082,belt-.41,2*w-.132);
  const masonry=shape('oldBlock',cinderGeometry);
  for(const x of [rear,front])for(const s of [-1,1]){
    const z=s*.57;
    parts.push(P(masonry,0x847e70,x,0,z,1,1,1,0,.085*s,0),P(masonry,0xa09986,x,.2,z,1,1,1,0,half,0));
    parts.push(P('cyl12',ox,x,.525,s*.784,.165,.165,.165,half),P('cyl8',iron,x,.525,s*.892,.073,.074,.073,half));
    for(let i=0;i<5;i++)parts.push(P('cyl6',metal,x+.106*Math.cos(i*1.257),.525+.106*Math.sin(i*1.257),s*.879,.013,.043,.013,half));
    parts.push(P(SECTOR(.93,0,Math.PI,14),shade(paint,.61),x,sill,s*(w+.01),.469,.469,.026));
  }
  // The pillars, header and buckled roof are independent of the stripped shell.
  const glass=0x384347, rw=w-.153;
  box(iron,(a+back)/2,.795,0,a-back,.056,1.295);
  box(seat,-.792,belt-.016,0,.174,.411,1.31,0,0,.21);
  for(const s of [-1,1]){
    box(seat,.11,belt-.049,s*.34,.182,.41,.513,0,0,.187);
    box(0x44342b,.054,belt+.17,s*.34,.142,.134,.3);
    beam(paint,a,belt-.03,right,high,s*rw,.082,.086);
    beam(paint,back,belt-.03,left,high,s*rw,sport ? .132:.11,.089);
    if(!sport)beam(shade(paint,.83),-.217,belt,-.28,high,s*rw,.08,.08);
    if(wagon)beam(paint,-1.23,belt,-1.29,high,s*rw,.105,.085);
    beam(metal,left,high-.033,right,high-.033,s*(rw+.033),.024,.042);
    for(const x of (sport?[.742,-.771]:[.898,-.216,-1.011])) {
      const bottom=Math.abs(x)>.8 ? .704:.469;
      box(shade(paint,.4),x,(belt+bottom-.11)/2,s*(w+.005),.016,belt-bottom-.11,.009);
    }
    box(metal,-.47,belt-.149,s*(w+.019),.16,.037,.033);
    box(wagon?0x654a34:metal,-.019,belt-.223,s*(w+.013),1.93,wagon ? .155:.028,.016);
    patina(parts,-.14,.495,s*(w+.007),1.38,.15,s,v+3+s);
    patina(parts,tail+.28,.653,s*(w+.009),.29,.29,s,v+9+s);
    patina(parts,.616,belt-.176,s*(w+.024),.48,.143,s,v+6+s);
    box(0x74271d,tail-.037,.787,s*.647,.051,wagon ? .301:.125,wagon ? .148:.372);
  }
  const mid=(left+right)/2;
  for(const s of [-1,1])beam(shade(paint,s>0?1:.87),mid,high+(v?0:-.062),s>0?right:left,high,0,.067,rw*2+.035);
  if(!wagon) {
    beam(glass,a,belt,right,high,0,.034,rw*2-.065);
    for(let i=0;i<5;i++){
      const t=.38+Math.cos(i*1.26)*.189;
      rail(0x8e9991,[a+(right-a)*.38+.016,belt+(high-belt)*.38+.015,.34],
        [a+(right-a)*t+.016,belt+(high-belt)*t+.015,.34+Math.sin(i*1.26)*.159],.006);
    }
  } else {
    // One surviving rear quarter light and a bent luggage rack.
    box(glass,-1.703,(high+belt)/2,-rw,.825,high-belt-.042,.02);
    for(const s of [-1,1]){
      rail(metal,[-2.07,high+.133,s*.66],[.265,high+.133,s*.66],.026);
      for(const x of [-2.02,.212])box(iron,x,high+.079,s*.66,.092,.109,.05);
    }
    for(const x of [-1.939,-.92,.183])box(metal,x,high+.15,0,.044,.039,1.334);
  }
  if(sport)for(let i=0;i<8;i++)beam(iron,back+.15*i,belt+.049*i,back+.15*i+.11,belt+.049*i+.038,0,.047,1.49);
  // Crooked chrome, missing lights and exposed radiator.
  const f=nose-(v ? .025:.128);
  box(dark,f,.669,0,.123,.424,1.419);
  for(let i=-4;i<=4;i++)box(v?iron:metal,f+.07,.706,i*.093,.031,.241,.024);
  for(const s of [-1,1])for(const z of [.527,.703]){
    const lens=s===-1&&(!wagon||z<.6);
    parts.push(P('cyl12',lens?0xc3b991:dark,f+.071,.75,s*z,.082,.063,.082,0,0,half));
    parts.push(P(RING(.8,12),metal,f+.109,.75,s*z,.094,.094,.02,0,half,0));
  }
  if(!wagon)parts.push(LOOSE(P('box',metal,f+.114,.467,0,.12,.123,1.805,v ? .045:.144,v ? .021:-.136)));
  parts.push(LOOSE(P('box',metal,tail-.092,.48,0,.16,.156,1.855,sport?-.129:.021)));
  box(0xb8a579,tail-.043,.714,0,.028,.137,.341,.089);
  if(sport){
    beam(paint,a,belt,nose-.012,belt-.076,0,.072,1.44);
    for(const s of [-1,1])beam(iron,a,belt+.044,nose-.041,belt-.03,s*.344,.018,.176);
    box(iron,1.354,1.014,0,.466,.101,.414,0,0,.109);
  } else {
    box(ox,1.624,.962,0,.651,.238,.592);
    for(const s of [-1,1])box(iron,1.637,1.056,s*.219,.576,.114,.163);
    parts.push(P('cyl12',0x6f695c,1.63,1.159,0,.246,.108,.246));
    for(let i=0;i<4;i++)rail(0x29241e,[1.49+i*.103,1.088,.236],[1.539+i*.106,.933,.428],.021);
    if(!wagon){
      const length=nose-a-.117;
      parts.push(LOOSE(P('box',shade(paint,.8),a+length*.43,belt+.034+length*.251,0,length,.057,1.447,.081,0,.533)));
    }
  }
  return parts;
}

// Post-war stepside. Domed steel, folded hood sides, split windshield and a slatted grain rack.
function farmTruck(tone,variant) {
  const green=tone==='green'||variant===1;
  const paint=pick(green?[0x657766,0x647160,0x697d6c]:[0x924b3a,0x985445,0x8d4636]);
  const iron=0x353330, rubber=0x282825, chrome=0xa7a18e, ivory=0xd9cdac, wood=0x866948;
  const oxide=0x79432c, dark=shade(paint,.64), light=shade(paint,1.21), parts=[];
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), Y=V(0,1,0);
  const body=shape('harvestStepside'+paint,()=>{
    const b=new Builder(), rgb=h=>new THREE.Color(h).toArray();
    const face=(p,q,r,t,h,n)=>b.quad(p,q,r,t,rgb(h),n);
    const strip=(a,c,h,n)=>face(a[0],a[1],c[1],c[0],h,n);
    for(const s of [-1,1]){
      const at=(x,y,z)=>V(x,y,s*z), out=V(0,0,s);
      // Bonnet sections from the firewall to the bullnose. Rolled ridge above the side vents.
      const hood=[[.553,1.454,.592],[.784,1.461,.56],[1.635,1.414,.479],[1.992,1.36,.451],[2.19,1.252,.4],[2.247,1.17,.332]];
      function bonnet([x,y,w]){
        return [at(x,.599,w*.81),at(x,.817,w),at(x,y-.201,w),at(x,y-.112,w*.956),at(x,y-.052,w*.832),at(x,y-.013,w*.541),at(x,y,0)];
      }
      for(let j=1;j<hood.length;j++){
        const p=bonnet(hood[j-1]),q=bonnet(hood[j]);
        for(let i=0;i<p.length-1;i++)face(p[i],p[i+1],q[i+1],q[i],i===4?light:paint,at(0,i<2?0:1,i<5?1:0));
      }
      const snout=bonnet(hood[hood.length-1]);
      for(let i=1;i<snout.length;i++){
        if(i===snout.length-1)b.tri(snout[i-1],snout[i],V(snout[i].x,snout[i-1].y,0),rgb(paint),V(1,0,0));
        else strip([snout[i-1],V(snout[i-1].x,snout[i-1].y,0)],[snout[i],V(snout[i].x,snout[i].y,0)],paint,V(1,0,0));
      }
      // Cab sections run around half the cab, with the pane borders part of the shell.
      const layers=[
        [.574,-.642,.634,.699],[.642,-.677,.653,.752],[.738,-.684,.656,.767],
        [1.298,-.691,.661,.769],[1.332,-.695,.665,.779],[1.372,-.697,.663,.77],
        [1.433,-.696,.644,.764],[1.47,-.694,.631,.757],[1.508,-.69,.617,.75],
        [1.782,-.663,.51,.708],[1.829,-.656,.49,.698],[1.863,-.649,.481,.689],
        [1.893,-.652,.486,.701],[1.938,-.626,.46,.663],[1.981,-.556,.403,.594],
        [2.012,-.476,.329,.482],[2.037,-.388,.291,.317]
      ];
      const ring=([y,x0,x1,z])=>[
        at(x0,y,0),at(x0,y,z*.613),at(x0,y,z*.718),at(x0+.039,y,z*.876),at(x0+.108,y,z*.973),
        at(x0+.188,y,z),at(x0+.222,y,z),at(x0+(x1-x0)*.68,y,z),at(x0+(x1-x0)*.705,y,z),
        at(x1-.181,y,z),at(x1-.109,y,z*.969),at(x1-.041,y,z*.852),
        at(x1-.013,y,z*.728),at(x1,y,z*.039),at(x1,y,0)
      ];
      for(let j=1;j<layers.length;j++){
        const p=ring(layers[j-1]),q=ring(layers[j]);
        for(let i=0;i<p.length-1;i++){
          let color=j===1?dark:j===4?light:j===12?chrome:paint;
          if(j>=8&&j<=10&&(i===0||i===6||i===8||i===12)) color=j===10?0x495858:j===8?0x242b2c:i===0?0x263337:0x344447;
          if(i===7&&j>=8&&j<=10)color=chrome;
          if(i===13&&j>=8&&j<=10)color=ivory;
          const n=at(i<4?-1:i>9?1:0,j>12?1:0,i>1&&i<12?1:0);
          face(p[i],p[i+1],q[i+1],q[i],color,n);
        }
      }
      const roof=ring(layers[layers.length-1]);
      for(let i=0;i<roof.length-1;i++)b.tri(roof[i],roof[i+1],V(-.051,2.047,0),rgb(light),Y);
      // Pressed pontoon wings. Each arch rolls over its tyre and back in to the body.
      for(const fx of [-1.68,1.49]){
        const front=fx>0;
        const section=t=>{
          const x=Math.cos(t), y=Math.sin(t), r=front ? .663:.593;
          const point=(radius,z)=>at(fx+x*radius,.405+y*radius,z);
          return [point(.463,.65),point(.463,.966),point(.496,1.002),point(r-.093,.989),
            point(r-.033,.926),point(r,.819),point(r-.004,.66),point(r-.071,front ? .365:.562),
            point(.435,front ? .395:.568)];
        };
        for(let j=0;j<16;j++){
          const a=j*Math.PI/16,c=(j+1)*Math.PI/16,p=section(a),q=section(c);
          for(let i=0;i<p.length-1;i++){
            const d=i===0?-1:i===1||i===2?0:1;
            const normal=at(d*Math.cos((a+c)/2),d*Math.sin((a+c)/2),i>6?-1:i<5 ? .85:0);
            const color=i===0?rubber:i===1&&((j+3*s+16)%7===0)?oxide:i===1?dark:i===4?light:paint;
            face(p[i],p[i+1],q[i+1],q[i],color,normal);
          }
        }
      }
      // Ragged paint loss at the foot of the door, in two tones.
      for(let j=0;j<14;j++){
        const x=-.394+j*.057, h=.015+.059*Math.sin(j*13+s)**4;
        b.tri(at(x,.745,.77),at(x+.055,.746,.77),at(x+.021,.747+h,.771),rgb(j%2?oxide:0x693c2a),out);
      }
    }
    return b.geometry();
  });
  parts.push(P(body,0xffffff,0,0,0,1,1,1));
  const bar=(c,x,y,z,w,h,d)=>parts.push(P(RR(w,h,Math.min(w,h)*.31),c,x,y,z,1,1,d));
  const box=(c,x,y,z,w,h,d)=>parts.push(P('box',c,x,y,z,w,h,d));
  const line=(c,x,y,z,X,H,Z,r)=>parts.push(rod('cyl6',c,V(x,y,z),V(X,H,Z),r));
  box(iron,-.272,.491,0,4.932,.155,.822);
  bar(dark,1.462,.68,0,1.29,.32,.647);
  // Bowed cream grille with a centre tooth and sealed beam lamps.
  bar(rubber,2.251,.922,0,.035,.493,.722);
  for(let j=0;j<6;j++){
    const y=.732+j*.077, w=.942-.019*(j-2)**2;
    for(const s of [-1,1])line(ivory,2.313,y,0,2.242,y+.026,s*w/2,.022);
  }
  bar(chrome,2.332,.925,0,.034,.496,.064);
  line(chrome,.699,1.465,0,1.668,1.417,0,.012);
  line(chrome,1.668,1.417,0,1.986,1.362,0,.012);
  bar(chrome,2.375,.501,0,.124,.139,1.858);
  bar(shade(chrome,.67),-2.942,.531,0,.105,.13,1.719);

  // Hardwood floor and tailgate with stamped centre, hinges and latch chains.
  for(let i=0;i<7;i++)box(shade(wood,.89+(i%3)*.105),-1.78,.852,(i-3)*.176,2.12,.079,.167);
  box(paint,-.731,1.091,0,.057,.541,1.283);
  box(paint,-2.844,1.084,0,.063,.519,1.296);
  bar(dark,-2.882,1.094,0,.023,.328,1.087);
  bar(light,-2.899,1.094,0,.019,.249,.981);
  box(0xb29965,-2.926,.728,-.342,.021,.139,.292);
  for(const s of [-1,1]){
    parts.push(P('ico',paint,1.889,1.006,s*.674,.203,.138,.146));
    line(chrome,2.024,1.007,s*.674,2.064,1.007,s*.674,.122);
    line(ivory,2.065,1.007,s*.674,2.083,1.007,s*.674,.098);
    line(0xba7c39,2.138,.797,s*.537,2.173,.797,s*.537,.056);
    for(const x of [-2.836,2.283])box(iron,x,.502,s*.383,.181,.065,.07);
    for(let i=0;i<6;i++){
      const x=.86+i*.079;
      line(iron,x,1.087,s*(.56-.0075*i),x+.027,1.22,s*(.557-.0075*i),.013);
    }
    for(const x of [-.443,.444])line(dark,x,.703,s*.768,x,1.321,s*.775,.011);
    bar(chrome,-.311,1.244,s*.782,.162,.028,.028);
    line(ivory,-.474,1.353,s*.779,.497,1.353,s*.779,.012);
    bar(iron,-.018,.519,s*.811,1.953,.061,.345);
    for(const z of [.761,.83,.902])bar(0x645e52,-.023,.555,s*z,1.838,.016,.022);
    box(paint,-1.774,1.073,s*.63,2.107,.503,.059);
    line(light,-2.888,1.348,s*.635,-.702,1.348,s*.635,.041);
    for(const x of [-2.717,-1.752,-.812]){
      box(iron,x,1.221,s*.686,.089,.224,.058);
      box(wood,x,1.515,s*.686,.068,.611,.051);
      for(const y of [1.458,1.699])line(iron,x,y,s*.749,x,y,s*.765,.015);
    }
    for(const y of [1.458,1.699]){
      box(shade(wood,y>1.5?1.19:1.03),-1.766,y,s*.733,2.129,.163,.039);
      line(0x685338,-2.544,y+.031,s*.756,-1.85,y+.025,s*.756,.006);
    }
    line(chrome,-2.914,.871,s*.286,-2.914,.871,s*.499,.029);
    line(iron,-2.794,.877,s*.713,-2.871,.877,s*.713,.083);
    line(0x992e22,-2.873,.877,s*.713,-2.895,.877,s*.713,.068);
    line(iron,-2.760,1.329,s*.69,-2.897,1.165,s*.591,.012);
    line(iron,-2.897,1.165,s*.591,-2.911,1.276,s*.526,.012);
  }
  line(iron,.385,1.372,.774,.405,1.619,.978,.015);
  parts.push(LOOSE(P('cyl12',chrome,.406,1.623,.978,.086,.039,.086,0,0,Math.PI/2)));
  parts.push(LOOSE(P('box',0xbca879,2.444,.495,0,.012,.13,.277)));
  // Rear apron and frame horns tie the deep bed and bumpers to the chassis.
  box(dark,-2.815,.732,0,.112,.179,1.284);
  box(iron,-2.778,.585,0,.123,.206,1.205);
  box(dark,2.212,.64,0,.119,.127,.881);
  for (const s of [-1,1]) {
    box(iron,-2.834,.54,s*.548,.233,.091,.093);
    box(iron,2.246,.501,s*.563,.213,.077,.117);
    line(chrome,-2.934,.534,s*.735,-2.839,.537,s*.923,.057);
    line(chrome,2.365,.501,s*.802,2.241,.501,s*.972,.061);
  }
  farmWheels(parts);
  return parts;
}



// Narrow bias-ply tires on recessed stamped steel rims, with a rolled lip
// and a shallow convex cap. Radius and section width are in metres.
function farmWheels(parts) {
  const key = shape('farmBiasPly', () => {
    const b = new Builder(), V = THREE.Vector3, N = 24, step = 2*Math.PI/N;
    const at = (r,a,z) => new V(r*Math.cos(a),r*Math.sin(a),z);
    // [radius, lateral offset, colour going to the next ring]
    const profile = [
      [0,-.067,0x352e27],[.227,-.087,0x252422],[.314,-.115,0x2c2a27],
      [.374,-.092,0x302d28],[.4,-.066,0x262523],[.405,-.023,0x22221f],
      [.405,.023,0x262523],[.4,.066,0x302d28],[.374,.092,0x252421],
      [.323,.114,0x302e2a],[.304,.117,0xbab192],[.278,.115,0x282621],
      [.248,.106,0x37312a],[.232,.096,0x766351],[.224,.102,0x968772],
      [.212,.101,0x695444],[.195,.065,0x5c4c3d],[.167,.063,0x7e7056],
      [.142,.084,0x4a3e32],[.127,.08,0x766b56],[.117,.087,0x847b68],
      [.115,.094,0xada895],[.098,.105,0xbdb5a1],[.066,.113,0xc8beaa],
      [0,.117,0]
    ];
    const point = (j,i) => {
      let [r,z] = profile[j];
      if (j>=4 && j<=7 && i%2===0) r-=.005;
      return at(r,step*(i+(j===5 || j===6 ? .24 : 0)),z);
    };
    for(let j=0;j<profile.length-1;j++) {
      const [r,z,paint] = profile[j], [nextR,nextZ] = profile[j+1];
      for(let i=0;i<N;i++) {
        const outward = at(nextZ-z,step*(i+.5),r-nextR);
        const a=point(j,i), c=point(j+1,i), d=point(j+1,i+1), e=point(j,i+1);
        const age=(i*7+j*13)%23;
        let col=paint;
        if (j>=13 && j<20 && age<4) col=age===1 ? 0x6f4130 : 0x855538;
        if (j===16 && i%3===0) col=0x2f2823; // cooling slots
        if (j>=4 && j<=6 && (i+j)%2) col=0x191918;
        const tint=new THREE.Color(col).multiplyScalar(j===10 ? .72+age*.012 : .94+age*.005).toArray();
        if(r) b.tri(a,c,e,tint,outward);
        if(nextR) b.tri(e,c,d,tint,outward);
      }
    }
    return b.geometry();
  });
  for (const x of [-1.68,1.49]) for (const s of [-1,1]) {
    parts.push(P(key,0xffffff,x,.405,s*.775,1,1,1,s<0?Math.PI:0));
  }
}

// Flaking enamel leaves a broken oxide edge around a darker centre.
function patina(parts,x,y,z,w,h,side,seed) {
  const key=shape('oxide'+seed,()=>{
    const b=new Builder(),r=mrng(5113+seed*57), V=THREE.Vector3, up=new V(0,0,1);
    const loop=Array.from({length:23},(_,i)=>{
      const a=i*Math.PI*2/23,l=.28+r()*.25;
      return new V(Math.cos(a)*l,Math.sin(a)*l,0);
    });
    for(let i=0;i<loop.length;i++){
      const a=loop[i],c=loop[(i+1)%loop.length],p=a.clone().multiplyScalar(.72),q=c.clone().multiplyScalar(.72);
      b.quad(a,c,q,p,1.15+r()*.32,up);
      b.tri(new V(),p,q,.52+r()*.38,up);
    }
    return b.geometry();
  });
  parts.push(P(key,0x874925,x,y,z,w,h,1,0,side<0?Math.PI:0));
}

function rollAxles(joints,radius,distance) {
  const angle=(joints.front.rotation.z-distance/radius)%(2*Math.PI);
  joints.front.rotation.z=joints.rear.rotation.z=angle;
}

// A wheel in axle space (+z out). Turn the opposite wheel over about X so the
// sidewalls face outwards without introducing a negative scale in the bake.
function highwayWheels(parts, truck, compact=false) {
  const radius = truck ? .395 : .325, axial = truck ? .136 : .112;
  const track = truck ? .865 : compact ? .737 : .775, axle = truck ? 1.77 : compact ? 1.305 : 1.405;
  const key = shape(truck ? 'steelTruckWheel' : compact ? 'compactWheel' : 'slottedWheel', () => {
    const b = new Builder(), V = THREE.Vector3, front = new V(0, 0, 1);
    const tint = hex => new THREE.Color(hex).toArray();
    const at = (r, a, z) => new V(r * Math.cos(a), r * Math.sin(a), z);
    const step = 2 * Math.PI / 20, bead = truck ? .505 : compact ? .529 : .566;
    const alloy = tint(truck ? 0xaba99f : 0xc3c4be), recess = tint(0x383938);
    // Revolve the shoulders, raised bead, machined rim and inset brake disc.
    // Two offset tread seams break up the highlights across the contact patch.
    const profile = [
      [0, -.78, 0x262522], [bead, -.84, 0x191918], [.86, -1, 0x272624],
      [.965, -.84, 0x212120], [1, -.66, 0x282826], [1, 0, 0x252524],
      [1, .66, 0x242423], [.965, .84, 0x292928], [.865, 1, 0x20201f],
      [bead + .065, .98, 0x2b2a29], [bead, .9, 0x171717],
      [bead - .012, .948, 0xb3b0a8], [bead - .069, .948, 0x74736f],
      [bead - .092, .58, 0x2f302f], [bead - .16, .58, 0x686761], [0,.58,0]
    ];
    const point = (j, i) => {
      const [r,z] = profile[j];
      return at(r,step * (i + (j === 5 ? .29 : 0)),z);
    };
    for (let j=0; j<profile.length-1; j++) {
      const [r,z,hex] = profile[j], [rr,zz] = profile[j+1];
      const tone = tint(hex);
      for (let i=0; i<20; i++) {
        const normal = at(zz-z,step*(i+.5),r-rr);
        const a=point(j,i), c=point(j+1,i), d=point(j+1,i+1), e=point(j,i+1);
        const col = (j===4 || j===5) && (i+j)%2 ? tint(0x181817) : tone;
        if (r) b.tri(a,c,e,col,normal);
        if (rr) b.tri(e,c,d,col,normal);
      }
    }
    // Slotted wheel covers on the car, deep pressed-steel centres on the truck.
    const count = truck ? 8 : compact ? 6 : 12, hub = truck ? .207 : compact ? .233 : .18;
    for (let i=0; i<count; i++) {
      const a=i*2*Math.PI/count, end=a+(truck ? 0:.065);
      const l=at(hub*.91,a-.21,.89), r=at(hub*.91,a+.21,.89);
      const w=truck ? .191:compact ? .287:.102;
      const p=at(bead-.048,end-w,.917), q=at(bead-.048,end+w,.917);
      const mid=at(hub*.92,a+.07,.979), tip=at(bead-.048,end+.04,.945);
      b.quad(l,p,tip,mid,alloy,front);
      b.quad(mid,tip,q,r,tint(truck ? 0x75766e : 0x899194),front);
      for (const [inner,outer,dir] of [[l,p,-1],[r,q,1]]) {
        b.quad(inner,outer,outer.clone().setZ(.63),inner.clone().setZ(.63),recess,at(dir,a+Math.PI/2,0));
      }
    }
    function boss(cx,cy,r,base,top,n,hex) {
      const center = new V(cx,cy,top), tone=tint(hex);
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n, d=(i+1)*2*Math.PI/n;
        const l=at(r,a,0).add(center), p=at(r,d,0).add(center);
        b.tri(center,l,p,tone,front);
        b.quad(l,p,p.clone().setZ(base),l.clone().setZ(base),recess,at(1,(a+d)/2,0));
      }
    }
    boss(0,0,hub,.57,.982,12,truck ? 0x51524e : 0x969993);
    boss(0,0,hub*.45,.981,1,8,truck ? 0xc2bdb4 : 0x343e47);
    for(let i=0;i<count;i++) {
      const p=at(hub*.71,(i+.5)*2*Math.PI/count,0);
      boss(p.x,p.y,.025,.982,1,5,truck ? 0xb9b6ac : 0x434542);
    }
    return b.geometry();
  });
  for (const sign of [-1,1]) for (const side of [-1,1]) {
    const p = P(key,0xffffff,truck && sign<0 ? -2.07 : sign*axle,radius,side*track,radius,radius,axial,side<0 ? Math.PI : 0);
    p.pivot = sign>0 ? 'front' : 'rear';
    if(compact) p.axleOrigin=[sign*axle,radius,0];
    parts.push(p);
  }
}

// Highway vehicles, nose +X. Form each side around the wheel cutouts, with
// continuous bumper skins and a separate set of cross sections for the glass.
function periodBody(truck, paint, compact=false) {
  return shape('countyRoad'+paint,()=>{
    const b=new Builder(), V=THREE.Vector3, up=new V(0,1,0), down=new V(0,-1,0);
    const rgb=(hex,l=1)=>new THREE.Color(hex).multiplyScalar(l).toArray();
    const coat=(l=1)=>rgb(paint,l), dark=rgb(0x232427), rubber=rgb(0x343537), silver=rgb(0xb0ad9f);
    const stripe=rgb(paint===0x963e31?0xdba044:0x9baeb8), liner=rgb(0x444543);
    // Position, half-width and crown height. The car narrows and rolls down
    // at both ends. The pickup has a straight box and a break behind the cab.
    const keys=compact?[
      [-2.286,.716,.928],[-2.237,.827,.956],[-2.102,.873,.966],[-1.305,.892,.984],[-.83,.882,.976],
      [.88,.882,.963],[1.305,.891,.913],[1.847,.873,.859],[2.149,.838,.826],[2.284,.767,.798]
    ]:truck?[
      [-3.10,.89,1.32],[-3.045,.975,1.335],[-2.94,.998,1.335],[-.56,.998,1.335],
      [-.51,.974,1.331],[-.485,.968,1.327],[-.46,.975,1.317],[-.39,.99,1.309],
      [1.06,.99,1.309],[1.18,1.005,1.306],[2.42,.996,1.254],[2.572,.963,1.233],[2.635,.897,1.207]
    ]:[
      [-2.542,.622,.909],[-2.523,.718,.942],[-2.461,.819,.987],[-2.371,.877,1.002],[-2.11,.902,1.01],
      [-1.81,.927,1.005],[-1.405,.936,1.008],[-1.07,.931,.996],[-.32,.92,.983],[.64,.919,.967],
      [1.09,.925,.952],[1.405,.927,.929],[1.73,.915,.894],[1.956,.891,.87],[2.102,.86,.848],
      [2.235,.819,.829],[2.338,.769,.809],[2.405,.673,.787],[2.442,.462,.771],[2.449,.204,.768]
    ];
    const wheels=truck?[-2.07,1.77]:compact?[-1.305,1.305]:[-1.405,1.405], radius=truck ? .395:.325, cut=radius+(truck ? .066:.047);
    const xs=keys.map(p=>p[0]);
    for(const ax of wheels) {
      for(let i=0;i<=16;i++) xs.push(ax-cut*Math.cos(i*Math.PI/16));
      xs.push(ax-cut-.034,ax+cut+.034);
    }
    xs.sort((a,c)=>a-c);
    function profile(x){
      let i=1;
      while(i<keys.length-1 && keys[i][0]<x)i++;
      const a=keys[i-1],c=keys[i],t=(x-a[0])/(c[0]-a[0]);
      return [a[1]+t*(c[1]-a[1]),a[2]+t*(c[2]-a[2])];
    }
    for(const s of [-1,1]){
      const side=new V(0,0,s), at=(x,y,z)=>new V(x,y,z*s);
      const section=x=>{
        const [w,h]=profile(x), d=Math.min(...wheels.map(a=>Math.abs(x-a)));
        const arch=d<cut+.00001, floor=truck ? .354:.199;
        const bottom=arch?radius+Math.sqrt(Math.max(0,cut*cut-d*d)):floor+Math.max(0,Math.abs(x)-1.92)*.067;
        const pt=(y,z)=>at(x,y,z);
        const seam=truck ? 1.013 : .489, y=Math.max(Math.min(seam,h-.245),bottom+.037);
        const lip=arch ? .012:0;
        return [pt(bottom,Math.min(.619,w*.79)),pt(bottom,w-(arch ? .016:.09)),pt(bottom+.029,w-.026+lip),
          pt(y,w-.008),pt(y+.034,w+.003),pt(y+.062,w-.002),
          pt(Math.max(y+.065,h-(truck ? .146:.167)),w),pt(h-(truck ? .075:.106),w-.009),
          pt(h-(truck ? .024:.059),w-(truck ? .032:.04)),pt(h-.02,w*(truck ? .884:.877)),pt(h-.005,w*.637),pt(h,0)];
      };
      for(let i=1;i<xs.length;i++){
        const x=xs[i-1],z=xs[i],mid=(x+z)/2,a=section(x),c=section(z);
        const arch=wheels.some(ax=>Math.abs(mid-ax)<=cut), bed=truck&&mid<-.485;
        const seam=truck&&mid>-.51&&mid<-.46;
        const colors=truck?[dark,arch?rubber:coat(.61),coat(.86),stripe,coat(.91),coat(.93),coat(1.15),coat(.97),coat(),coat(1.14),coat()]:
          [dark,coat(.63),compact?coat(.81):rgb(0x57595a),rubber,compact?rubber:silver,coat(),coat(1.04),coat(1.07),coat(),coat(),coat()];
        for(let j=0;j<(bed?9:11);j++){
          const col=seam?dark:arch&&!truck&&j<5&&j>0?(j===1?coat(.69):coat()):colors[j];
          b.quad(a[j],a[j+1],c[j+1],c[j],col,j===0?down:j>=8?up:side);
        }
        if(bed) {
          const inner=p=>at(p.x,p.y,.834);
          b.quad(a[9],inner(a[9]),inner(c[9]),c[9],liner,up);
          b.quad(inner(a[9]),at(x,.88,.834),at(z,.88,.834),inner(c[9]),liner,side.clone().negate());
        }
        if(arch) b.quad(at(x,.28,.619),at(z,.28,.619),at(z,truck?1:.78,.619),at(x,truck?1:.78,.619),dark,side);
      }
      // Rounded end panels and factory wraparound corner lenses.
      for(const sign of [-1,1]){
        const end=sign<0?xs[0]:xs[xs.length-1],p=section(end),n=new V(sign,0,0);
        const flat=q=>new V(q.x,q.y,0);
        for(let j=1;j<9;j++)b.quad(p[j],p[j+1],flat(p[j+1]),flat(p[j]),j===3?rubber:coat(),n);
        if(!truck||sign>0){
          const foot=q=>at(end,p[9].y,Math.abs(q.z));
          b.tri(p[9],p[10],foot(p[10]),coat(),n);
          b.quad(p[10],p[11],foot(p[11]),foot(p[10]),coat(),n);
        }
      }
      if(!truck&&!compact){
        for(const front of [false,true]){
          const path=front?[[2.459,.359,.63],[2.436,.581,.638],[2.389,.731,.65],[2.269,.825,.667],[2.135,.872,.68]]:
            [[-2.551,.292,.744],[-2.551,.603,.745],[-2.535,.727,.745],[-2.47,.831,.753],[-2.375,.892,.769],[-2.155,.914,.784]];
          for(let k=1;k<path.length;k++){
            const pt=(i,t)=>{const [x,z,y]=path[i];return at(x,y+t*(front ? .144:.153)*(i===path.length-1 ? .55:1),z)};
            const dir=new V(front?1:-1,0,s);
            for(const [l,h,col] of [[-.52,-.31,front?0x646157:0x651e20],[-.31,.36,front?(k===4?0xc88b39:0xe6e1c8):0x9c302b],[.36,.5,front?0xb6b5a4:0x64191a]])
              b.quad(pt(k-1,l),pt(k,l),pt(k,h),pt(k-1,h),rgb(col),dir);
          }
        }
      }
      // Each station follows one pillar line up from the belt to the roof.
      // The outer pillars lean into a compound curve on the sedan.
      const rails=compact?[[-1.476,-.971],[-1.265,-.844],[-.168,-.177],[-.093,-.081],[1.006,.358],[1.121,.458]]:truck?[[-.425,-.36],[-.279,-.248],[.702,.471],[.748,.513],[1.077,.613],[1.17,.712]]:
        [[-1.605,-.894],[-1.393,-.796],[-1.121,-.741],[-1.077,-.702],[-.27,-.22],[-.177,-.126],[.912,.312],[1.092,.427]];
      const point=(i,t)=>{
        const [lo,hi]=rails[i], x=lo+(hi-lo)*t;
        const y=compact ? .931-.01*lo+.458*t:truck?1.247+.56*t:.943-.014*lo+.486*t;
        const edge=compact ? .8-.13*t : truck ? .939-.123*t:.849-.209*t+.034*Math.sin(Math.PI*t);
        return at(x,y,edge);
      };
      const levels=[0,.09,.13,.18,.74,.852,.9,1];
      for(let k=1;k<rails.length;k++)for(let j=1;j<levels.length;j++){
        const low=levels[j-1],high=levels[j];
        const post=truck||compact?k===3:k===3||k===5;
        let color=coat();
        if(k!==1&&k!==rails.length-1&&j>1&&j<7)color=post||j===3||j===6?dark:j===2?silver:j===5?rgb(0x50616a):rgb(k<4?0x293a44:0x374952);
        b.quad(point(k-1,low),point(k,low),point(k,high),point(k-1,high),color,side);
      }
      const widths=[0,.37,.72,.882,.945,1];
      for(const front of [false,true]){
        const i=front?rails.length-1:0, dir=new V(front?1:-1,1,0);
        const pane=(t,u)=>{
          const p=point(i,t); p.z*=u;
          p.x+=(front?1:-1)*(truck||compact ? .025:.134)*(1-u*u)*(1-t);
          p.y+=(truck||compact ? .012:.062)*(1-u*u)*t;
          return p;
        };
        const levels=[0,.154,.184,.74,.88,.91,1];
        for(let j=1;j<levels.length;j++)for(let k=1;k<widths.length;k++){
          const a=levels[j-1],c=levels[j],u=widths[k-1],v=widths[k];
          const color=k===5||j===1||j===6?coat():k===4||j===2||j===5?dark:rgb(j===4?0x536675:front?0x394d58:0x324047);
          b.quad(pane(a,u),pane(a,v),pane(c,v),pane(c,u),color,dir);
        }
      }
      const roof=(t,u)=>{
        const a=point(0,1),c=point(rails.length-1,1),p=a.lerp(c,t);
        p.z*=u;
        p.y+=(1-u*u)*(truck||compact ? .012:.062)+Math.sin(Math.PI*t)*(compact ? .016 : truck ? .038:.037);
        return p;
      };
      for(let i=1;i<=8;i++)for(let j=1;j<widths.length;j++){
        const t=(i-1)/8,u=i/8,l=widths[j-1],r=widths[j];
        b.quad(roof(t,l),roof(t,r),roof(u,r),roof(u,l),coat(),up);
      }
    }
    return b.geometry();
  });
}

// Compact front-drive family sedan: short deck, upright sail panels,
// black impact strips, split grille and a full-width rear light panel.
function highwayCompact(variant) {
  const paint=variant===3?0x883633:0xccc5b2, trim=0x2b2a28;
  const parts=[P(periodBody(false,paint,true),0xffffff,0,0,0,1,1,1)];
  const bar=(color,x,y,z,w,h,d)=>parts.push(P(RR(w,h,Math.min(w,h)*.2),color,x,y,z,1,1,d));
  bar(trim,0,.27,0,4.23,.142,1.24);
  for(const s of [-1,1]) {
    bar(paint,s*2.257,.417,0,.185,.195,1.641);
    bar(trim,s*2.299,.443,0,.132,.073,1.66);
    bar(0x242222,s*2.222,.295,0,.165,.061,1.505);
    bar(trim,.005,.245,s*.798,1.849,.073,.082);
    bar(trim,-.002,.524,s*.879,1.816,.054,.03);
    for(const x of [-.9,-.132,.873]){
      bar(shade(paint,.34),x,.72,s*.879,.014,.338,.014);
      bar(shade(paint,.42),x,.408,s*.854,.014,.193,.024);
    }
    for(const x of [-.771,.039]){
      bar(trim,x,.81,s*.889,.164,.052,.024);
      bar(0x97968d,x,.818,s*.902,.124,.016,.009);
    }
    bar(trim,.794,1.017,s*.819,.103,.087,.138);
    parts.push(LOOSE(P(RR(.142,.108,.032),trim,.739,1.047,s*.924,1,1,.163)));
    bar(0x566068,.664,1.047,s*.93,.011,.073,.118);
    bar(trim,2.282,.681,s*.585,.065,.183,.446);
    bar(0xe0dccb,2.319,.688,s*.552,.02,.135,.348);
    bar(0xc98337,2.323,.676,s*.769,.023,.136,.069);
    bar(0xb86e2e,2.193,.671,s*.832,.148,.114,.037);
    bar(0x9f2c24,-2.195,.762,s*.839,.159,.134,.032);
    bar(0x464341,2.373,.44,s*.524,.025,.066,.254);
    bar(0xd7ceb4,2.388,.44,s*.524,.014,.042,.163);
  }
  bar(0x9a998d,2.299,.687,0,.055,.217,.734);
  bar(0x212224,2.333,.688,0,.027,.171,.692);
  for(let i=-5;i<=5;i++)bar(0x54534d,2.351,.686,i*.059,.015,.154,.012);
  bar(paint,2.367,.687,0,.028,.204,.053);
  bar(paint,2.367,.686,0,.029,.037,.739);
  bar(trim,-2.281,.732,0,.072,.21,1.542);
  bar(0x7c211e,-2.324,.747,0,.024,.147,1.503);
  for(const s of [-1,1]){
    bar(0xbd3929,-2.343,.762,s*.584,.016,.112,.283);
    bar(0xe3cba2,-2.343,.755,s*.352,.016,.079,.122);
  }
  bar(0x3b3230,-2.326,.532,0,.04,.158,.398);
  bar(0xcbbea0,-2.353,.534,0,.015,.124,.321);
  highwayWheels(parts,false,true);
  return parts;
}

function highwaySedan(variant) {
  if(variant>=3)return highwayCompact(variant);
  const paint=[0x43586b,0x662d34,0x1b282b][variant%3], trim=0x29292b, parts=[P(periodBody(false,paint),0xffffff,0,0,0,1,1,1)];
  const bar=(color,x,y,z,w,h,d)=>parts.push(P(RR(w,h,Math.min(w,h)*.4),color,x,y,z,1,1,d));
  bar(trim,0,.246,0,4.146,.096,1.236);
  // Chrome surround and horizontal grille vanes between the rectangular lamps.
  bar(0xa7aba8,2.453,.631,0,.04,.224,.75);
  bar(0x202427,2.479,.631,0,.021,.182,.686);
  for(let j=0;j<5;j++) bar(0x747978,2.494,.561+j*.035,0,.013,.012,.676);
  parts.push(P('ico',0xbfbeb1,2.509,.632,0,.019,.042,.047));
  bar(0x525658,2.416,.408,0,.158,.167,1.25);
  bar(0x525658,-2.50,.394,0,.156,.18,1.43);
  bar(0xbdb599,2.512,.413,0,.027,.121,.321);
  for(const s of [-1,1]){
    bar(trim,2.496,.39,s*.381,.026,.064,.301);
    bar(0x762424,-2.55,.756,s*.185,.023,.083,.218);
    bar(0xb5a78c,-2.566,.765,s*.193,.017,.064,.118);
    bar(0x484c4c,-.02,.245,s*.857,1.965,.056,.062);
    for(const x of [-.89,.01]){
      const z=s*(x<0 ? .931:.922);
      bar(shade(paint,.46),x,.808,z,.188,.052,.023);
      bar(shade(paint,1.16),x,.818,z+s*.013,.152,.028,.018);
    }
    for(const x of [-.984,-.251,.903]){
      const z=s*(x<-.9 ? .931:x>.8 ? .926:.92);
      bar(shade(paint,.49),x,.723,z,.011,.276,.006);
      if(Math.abs(x)<.95) bar(shade(paint,.49),x,.437,z-s*.018,.011,.228,.012);
    }
    bar(trim,.852,.994,s*.839,.115,.076,.136);
    parts.push(LOOSE(P('ico',paint,.817,1.027,s*.975,.108,.076,.132)));
    bar(0x536068,.737,1.036,s*.985,.021,.067,.147);
  }
  bar(trim,-2.55,.61,0,.031,.17,.412);
  bar(0xd3c6a9,-2.574,.609,0,.016,.118,.317);
  bar(0x423e39,-2.311,.238,.512,.344,.065,.117);
  highwayWheels(parts,false);
  return parts;
}

// Late-eighties long-bed half-ton. Stamped sides, framed vent windows,
// stacked sealed beams and a bright horizontal grille.
// A fabric shell stretched over four bows. Slight dips between the bows,
// folded hems and a clear panel in the rear flap.
function canvasTop(parts) {
  const key=shape('canvasShell',()=>{
    const b=new Builder(),V=THREE.Vector3,up=new V(0,1,0);
    const rgb=h=>new THREE.Color(h).toArray(), cloth=rgb(0x6c6759), hem=rgb(0x48463e);
    const rows=[[-3.077,0],[-3.04,.001],[-2.711,.034],[-2.279,0],[-1.88,.031],[-1.426,0],[-.999,.029],[-.611,0],[-.551,.004]];
    for(const s of [-1,1]){
      const point=([x,sag],k)=>{
        const [y,z]=[[1.338,.966],[1.384,.979],[1.658,.903-sag],[1.822-sag,.846],[1.897-sag,.779],[1.925-sag,.667],[1.945-sag,0]][k];
        return new V(x+Math.max(0,-2.3-x)*.24*(y-1.338),y,s*z);
      };
      for(let j=1;j<rows.length;j++)for(let k=0;k<6;k++){
        const a=rows[j-1],c=rows[j];
        b.quad(point(a,k),point(c,k),point(c,k+1),point(a,k+1),k===0||j===1||j===8?hem:cloth,k>=4?up:new V(0,0,s));
      }
      for(const i of [0,8]){
        const p=k=>point(rows[i],k),dir=new V(i?1:-1,0,0);
        for(let k=0;k<5;k++)b.quad(p(k),p(k+1),p(k+1).setZ(0),p(k).setZ(0),cloth,dir);
        b.tri(p(5),p(6),p(5).setZ(0),cloth,dir);
      }
    }
    return b.geometry();
  });
  parts.push(P(key,0xffffff,0,0,0,1,1,1));
  const tilt=-Math.atan(.1865);
  for(const [x,y,h,w,c] of [[-3.027,1.654,.397,1.38,0x34332e],[-3.044,1.654,.346,1.32,0x344047],[-3.044,1.76,.068,1.294,0x4b585b]])
    parts.push(P(RR(.026,h,.012),c,x,y,0,1,1,w,0,0,tilt));
  for (const s of [-1,1]){
    for(let j=0;j<=9;j++)parts.push(P('ico',0x2e2c27,-3+j*.264,1.361,s*.979,.018,.019,.018));
    if(s===1) for(const x of [-2.28,-1.426])parts.push(P('box',0x49473f,x,1.92,0,.024,.018,1.28));
    parts.push(P('box',0x37372f,-2.993,1.898,s*.455,.09,.043,.065,0,0,tilt));
  }
}

function highwayTruck({variant=0}={}) {
  const covered=variant===1;
  const paint=covered?0x3c6086:0x963e31, trim=0x292b29, chrome=0xb2afa1, black=0x1d1e1f;
  const parts=[P(periodBody(true,paint),0xffffff,0,0,0,1,1,1)];
  const box=(c,x,y,z,w,h,d)=>parts.push(P('box',c,x,y,z,w,h,d));
  const bar=(c,x,y,z,w,h,d)=>parts.push(P(RR(w,h,Math.min(w,h)*.32),c,x,y,z,1,1,d));
  box(black,-.22,.479,0,5.53,.252,1.253);
  box(trim,-1.8,.873,0,2.55,.089,1.693);
  for(let i=-6;i<=6;i++)box(0x454744,-1.8,.923,i*.116,2.421,.024,.044);
  box(trim,-.541,1.095,0,.107,.421,1.686);
  box(trim,-3.043,1.088,0,.092,.448,1.684);
  box(paint,-3.064,1.319,0,.091,.037,1.793);
  bar(chrome,-3.115,.704,0,.036,.252,1.578);
  bar(0x484b47,-3.141,.714,0,.019,.161,1.494);
  box(chrome,-3.124,1.158,0,.052,.075,.304);
  bar(chrome,-3.132,.451,0,.226,.149,1.947);
  box(trim,-3.192,.532,0,.134,.021,1.689);
  box(0xd2c6a7,-3.249,.448,0,.014,.112,.315);
  bar(chrome,2.654,.941,0,.077,.434,1.84);
  box(black,2.701,.944,0,.031,.37,1.041);
  for(let i=-2;i<=2;i++)box(chrome,2.725,.943+i*.068,0,.022,.018,1.036);
  box(chrome,2.742,.943,0,.028,.122,.224);
  bar(0x363e45,2.766,.943,0,.021,.081,.166);
  bar(chrome,2.656,.601,0,.184,.157,1.974);
  bar(black,2.751,.594,0,.034,.052,1.792);
  box(0xc4b695,2.783,.6,0,.022,.14,.324);
  for(const s of [-1,1]){
    bar(black,-2.07,.967,s*.739,.91,.219,.194);
    box(chrome,-1.828,1.343,s*.951,2.45,.027,.056);
    bar(0x932821,-3.119,1.017,s*.817,.052,.38,.146);
    box(0xcfbd94,-3.15,.926,s*.817,.015,.059,.123);
    box(0x91261f,-3.003,1.012,s*.996,.155,.348,.024);
    box(black,2.712,.951,s*.719,.052,.331,.343);
    bar(0xe1dac3,2.747,1.014,s*.719,.031,.164,.305);
    box(0xc48031,2.748,.851,s*.719,.028,.073,.302);
    box(0xb16e2e,2.416,.997,s*.999,.159,.077,.025);
    box(chrome,1.4,1.131,s*1.001,.202,.051,.02);
    for(const x of [-.347,1.006]){
      box(black,x,1.059,s*.99,.014,.29,.011);
      box(0x6c6758,x,.682,s*.96,.013,.312,.019);
    }
    bar(trim,-.144,1.115,s*.996,.206,.06,.026);
    bar(chrome,-.144,1.128,s*1.014,.176,.031,.026);
    for(const y of [1.159,1.344])parts.push(rod('cyl6',chrome,new THREE.Vector3(.773,y,s*.94),new THREE.Vector3(.754,1.339,s*1.122),.019));
    parts.push(LOOSE(P(RR(.084,.194,.032),chrome,.761,1.392,s*1.125,1,1,.153)));
    box(0x445053,.71,1.392,s*1.125,.019,.146,.117);
    box(trim,-2.609,.363,s*.858,.054,.46,.232);
  }
  if(covered) canvasTop(parts);
  else for(const sign of [-1,1]){
    for(const x of [-2.91,-1.88,-.732]) box(chrome,x,1.401,sign*.938,.049,.122,.046);
    parts.push(rod('cyl8',chrome,new THREE.Vector3(-2.992,1.459,sign*.938),new THREE.Vector3(-.648,1.459,sign*.938),.022));
  }
  highwayWheels(parts,true);
  return parts;
}

// Barns and fences are destructible structures (destruct.js, structures.js): built from pieces that tear off one by one.
// the motel rooms' furniture, handed over as shapes before anything is built (furnish() in motel.js)
MOTEL.furnish(Object.fromEntries([['bed', 3], ['tv', 2], ['armchair', 2], ['nightstand', 2], ['dresser', 2], ['roundtable', 1], ['woodchair', 1], ['painting', MOTEL.PAINTINGS]].map(([type, n]) => [type, Array.from({ length: n }, (_, variant) => bake(TYPES[type].build({ variant })))])));
for (const s of SHAPES) if (!BASE[s.base]) BASE[s.base] = s.make();
const D = createDestruction({
  scene, CELL,
  pos: () => st.p, vel: () => st.v, level: () => st.vis, H: () => H, W: () => W, funnelR: (h) => funnelR(h), axisAt,
  mph: (l) => mph(l) * (1 - 0.5 * st.weak),   // a weakened storm's wind is softer
  base: () => st.base, groundY: heightAt, slope: slopeAt, seaDepth, waterY: WATER_Y,
  started: () => started, audio: () => actx,
  grow, destroyed: (type) => { if (!WRECK_MSG[type] && type !== 'post' && type !== 'scrap') tally.razed++; collected(type); },   // (those with a WRECKED message count when it shows; a fence post isn't a structure)
  wrecked: (type) => { if (WRECK_MSG[type] && started) { wrecked(WRECK_MSG[type]); tally.razed++; } },   // at 75% gone (destruct.js)
  // planks and logs from a building: into the storm if it's there tearing the building apart; broken off from afar
  // (by a throw) they land on the ground by the building, to be picked up by going there
  salvage: (type, at, S, extra) => (Math.hypot(at.x - st.p.x, at.z - st.p.z) > W * 1.3 + 6 ? toss(type, at) : gather(type, at, undefined, extra ? 0 : undefined)),   // (extra: no growth from it)
  loose: (name, at) => {   // (name: a type, or type:look)
    const [type, look] = name.split(':'), variant = look && +look, gain = TYPES[type].gain * (look ? ROOM_GAIN : 1);
    if (Math.hypot(at.x - st.p.x, at.z - st.p.z) > W * 1.3 + 6 || (TYPES[type].large && bigAboard() >= bigMax())) toss(type, at, variant, gain); else gather(type, at, TYPES[type].build({ variant }), gain);
  },   // hay bales from inside a barn, scrap off its metal roof
  shake: (a) => { st.shake = Math.max(st.shake, a); },
  impact: (pos, res) => showImpact(pos, res.hit, res.n),
  tooBig: () => {},   // (nothing is said about things too heavy to lift)
});
const ONE = new THREE.Vector3(1, 1, 1);
function buildBarn(x, z, ry, abandoned=false) {
  if (building) [x, z] = offRoad(x, z, 10);
  let s = 0;
  for (let k = 0; k < 15; k++) s = rand();   // the same draws the old one-piece barn made, so the rest of the world stays where it was
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(_e.set(0, ry, 0)), ONE);
  const brng = seeded(Math.floor(s * 2147483645) + 1), decay = abandoned ? 1 : brng();   // each barn gets its own level of decay
  D.add(STRUCT.barn(brng, decay), m, { gain: 20, name: 'barn', decay, planks: 15, origin: new THREE.Vector3(x, 0, z) });   // (its spot, not its middle: other things keep clear of it)
  placed.push({ x, z, r: 7.5 });
  barnSpots.push({ x, z, ry });   // (its doors face (sin ry, cos ry): the farmhouses are set to face the same yard)
}
const barnSpots = [];
const chimneys = [];   // lived-in cabins: their capstones, which puff smoke while they stand (updateSmoke)

const things = [], placed = [];
const WORLD_SEED = seed;   // the world is built from here, so a rebuild comes out the same
// where things may be placed: the open plains by default; beach and foothill props set their own strip
let area = PLAINS;
function free(x, z, r, gap = 2) {
  if (x < area.x0 || x > area.x1 || z < area.z0 || z > area.z1 || Math.hypot(x, z) < 5 + r) return false;
  for (const o of placed) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r + gap) ** 2) return false;
  return true;
}
function spawn(type, x, z, ry = rand() * Math.PI * 2, opt = {}) {
  const T = TYPES[type];
  if (building && type!=='orecart') [x, z] = offRoad(x, z, T.r ?? 0.5);
  if (building && type==='boulder') [x,z]=offRail(x,z,T.r);
  if (building && T.structure) { [x, z] = offRail(x, z, T.r ?? 0.5); [x, z] = offRoad(x, z, (T.r ?? 0.5) + (T.roadGap ?? 0)); }   // (buildings kept off the tracks too; roadGap: extra room from the road)
  if (T.structure) return buildTall(type, x, z, ry, opt);
  const parts = opt.mapParts ?? T.build(opt);
  const hasLegs = parts.some((p) => p.leg), hasPivots = parts.some((p) => p.pivot);
  const standing=planting && (type==='pine'||type==='berrybush');
  const m = new THREE.Mesh(standing ? BASE[parts[0].geo] : bake(parts.filter((p) => !p.leg && !p.pivot)), objMat);
  m.castShadow = !['bone', 'debris'].includes(type);   // too flat to need one
  if (hasLegs) m.userData.legs = hangLegs(m, parts);
  if (hasPivots) m.userData.pivots = hinge(m, parts, T.pivots);
  m.receiveShadow = true;
  const gy = Math.max(0, heightAt(x, z));   // (0 on the plains)
  m.position.set(x, (opt.y || 0) + gy, z);
  m.rotation.set(opt.rx || 0, ry, opt.rz || 0);
  m.userData = { type, parts, standing, req: T.req, gain: T.gain, r: T.r, large: !!T.large, rx: opt.rx || 0, rz: opt.rz || 0, y0: (opt.y || 0) + gy, roll: opt.roll || 0, ph: rand() * 6, legs: m.userData.legs, pivots: m.userData.pivots, scrap: T.scrap || 0 };
  scene.add(m);
  things.push(m);
  placed.push({ x, z, r: T.r });
  return m;
}
// Each leg (its parts marked leg: 1..4) becomes its own little mesh hanging from a hip joint on the body, so it can swing.
// The body mesh has no legs baked in; userData.parts still has them, for anything that rebuilds or smashes the whole animal.
const HIP_Y = 0.78 + LONGHORN_LIFT;   // (the steer's body is lifted that much in models.js, for longer legs)
function hangLegs(m, parts) {
  const legs = [];
  for (let k = 1; k <= 4; k++) {
    const mine = parts.filter((p) => p.leg === k);
    const hip = new THREE.Object3D();
    hip.position.set(mine[0].pos.x, HIP_Y, mine[0].pos.z);
    const leg = new THREE.Mesh(bake(mine.map((p) => ({ ...p, pos: p.pos.clone().sub(hip.position) }))), objMat);
    leg.castShadow = true;
    hip.add(leg);
    m.add(hip);
    legs.push(hip);
  }
  return legs;
}
// moving machinery: parts marked pivot: 'name' are baked into their own mesh, hung from the joint at pivots[name]
function hinge(m, parts, pivots) {
  const out = {};
  for (const name in pivots) {
    const joint = new THREE.Object3D();
    const mine = parts.filter((p) => p.pivot === name);
    joint.position.fromArray(mine[0]?.axleOrigin ?? pivots[name]);
    const mesh = new THREE.Mesh(bake(mine.map((p) => ({ ...p, pos: p.pos.clone().sub(joint.position) }))), objMat);
    mesh.castShadow = true;
    joint.add(mesh);
    m.add(joint);
    out[name] = joint;
  }
  return out;
}
// a pumpjack nods, about one stroke in 4 s: the cranks go round, the pitman arms pull the beam's tail after the
// crank pins (where the circle the tail swings on meets the circle the arm can reach), and the rod rides the head
function pump(u, dt) {
  const { pivots: v } = u, { bx, by, cx, cy, R, L, Rh, tail, tailA } = PJ;
  u.stroke = (u.stroke ?? u.ph) + dt * (1.19 + .14*Math.cos(u.ph));
  const th = u.stroke + .041*Math.sin(2*u.stroke), px = cx + R * Math.cos(th), py = cy + R * Math.sin(th);
  const dx = px - bx, dy = py - by, d = Math.hypot(dx, dy);
  const a = (tail * tail - L * L + d * d) / (2 * d), h = Math.sqrt(Math.max(0, tail * tail - a * a));
  const mx = bx + (a * dx) / d, my = by + (a * dy) / d;
  const ex = mx + (h * dy) / d, ey = my - (h * dx) / d;   // the meeting point on the beam's tail side
  const raw = Math.atan2(ey - by, ex - bx) - tailA, phi = Math.atan2(Math.sin(raw), Math.cos(raw));   // (the tail points back past ±180°)
  v.beam.rotation.z = phi;
  v.crank.rotation.z = th;
  v.pulley.rotation.z = th*2;
  v.pitman.position.set(ex, ey, 0);
  v.pitman.rotation.z = Math.atan2(px - ex, ey - py);
  v.rod.position.y = Rh * phi;
  v.bridle.scale.y = by - (PJ.carrier + Rh * phi);
}
// Animate the baked cattle without changing the shared model or adding draw calls.
// Keep rest coordinates for every pose so there is no drift after long walks.
const cattleSkin = new WeakMap();
function cattleWeights(mesh, body) {
  let skin = cattleSkin.get(mesh);
  if (skin) return skin;
  const attr = mesh.geometry.attributes.position;
  const rest = attr.array.slice(), weights = new Float32Array(rest.length), active = [];
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i+1];
    if (body) {
      const head = smooth(x, .79, 1.12);
      const tail = x < -1.116 ? smooth(1.52 - y, 0, 1.03) : 0;
      if (!head && !tail) continue;
      active.push(i);
      weights[i] = head;
      weights[i+1] = tail;
    } else {
      // Blend the upper and lower leg around the carpus or hock. The hoof
      // and pastern get the full foot translation, the shoulder stays put.
      const h = y + HIP_Y;
      const lower = clamp((.48-h)/.33, 0, 1), upper = clamp((1.17-h)/.69, 0, 1);
      weights[i] = .67*upper + .33*lower;
      weights[i+1] = upper - lower;
      weights[i+2] = smooth(.27-h,0,.15);
    }
  }
  attr.setUsage(THREE.DynamicDrawUsage);
  skin = {attr, rest, weights, active};
  cattleSkin.set(mesh, skin);
  return skin;
}
function cattleFoot(hip, x, lift, bend, roll) {
  const leg = hip.children[0];
  const {attr,rest,weights:w} = cattleWeights(leg,false);
  const a = attr.array, sn = Math.sin(roll), cs = Math.cos(roll)-1;
  for (let i = 0; i < a.length; i += 3) {
    const dx = rest[i]-.025, dy = rest[i+1]+HIP_Y-.09;
    a[i] = rest[i]+w[i]*x+w[i+1]*bend+w[i+2]*(cs*dx-sn*dy);
    a[i+1] = rest[i+1]+w[i]*lift+w[i+1]*.19*bend+w[i+2]*(sn*dx+cs*dy);
  }
  attr.needsUpdate = true;
  // Both game and viewer use flat shading from the deformed triangles.
}
function cattleGesture(m, nod, swish) {
  const {attr,rest,weights:w,active} = cattleWeights(m,true);
  const a = attr.array, sn = Math.sin(nod), cs = Math.cos(nod)-1;
  for (let j=0; j<active.length; j++) {
    const i = active[j], dx = rest[i]-.91, dy = rest[i+1]-1.49;
    a[i] = rest[i]+w[i]*(cs*dx-sn*dy)-w[i+1]*.24*Math.abs(swish);
    a[i+1] = rest[i+1]+w[i]*(sn*dx+cs*dy)+w[i+1]*.43*swish*swish;
    a[i+2] = rest[i+2]+w[i+1]*swish;
  }
  attr.needsUpdate = true;
}
// Four evenly spaced hoof falls at a walk. At speed, the hind pair push off
// first and the front pair land in succession, leaving a brief suspension.
const WALK_BEATS = [.25,.75,0,.5], RUN_BEATS = [.38,.53,0,.15];
function stride(u, swing, dt) {
  const c = u.cow, m = u.legs[0].parent;
  const speed = swing*COW_RUN, phase = u.ph || 0;
  c.time = (c.time || 0) + dt;
  const ease = 1-Math.exp(-11*dt);
  c.move = (c.move || 0) + ((speed>0 ? 1:0)-(c.move || 0))*ease;
  c.fast = (c.fast || 0) + (smooth(speed,1.45,4.8)-(c.fast || 0))*ease;
  const run = c.fast, move = c.move<.001 ? 0 : c.move;
  const hz = .49+.36*Math.min(speed,1.3)+1.14*run;
  c.gait = ((c.gait ?? phase/(2*Math.PI)) + hz*dt*(speed>0 ? 1 : move))%1;
  const angle = c.gait*Math.PI*2, duty = .64-.31*run;
  if (speed>0) {
    const target = Math.min(.46,speed*duty/(2*hz));
    c.reach = (c.reach ?? target) + (target-(c.reach ?? target))*ease;
  }
  const reach = (c.reach || 0)*move;
  const walkBob = .012*Math.cos(2*angle-1.2);
  const bound = .042*Math.cos(angle+.48);
  const bob = move*(walkBob*(1-run)+bound*run);
  m.position.y = (u.y0 || 0)+bob;
  // Distant herds keep their clocks in sync without skinning hidden legs.
  if ((c.pen || c.free) && m.position.distanceToSquared(camera.position)>100*100) return;
  const idle = c.time+phase;
  const flick = Math.pow(Math.max(0,Math.sin(idle*1.54)),8)*Math.sin(idle*8.5);
  cattleGesture(m, .018*Math.sin(idle*2.1) + move*(.04*Math.sin(2*angle)*(1-run)
    +run*(.064*Math.cos(angle-.4)-.055)) - (1-move)*.135*Math.pow(Math.max(0,Math.sin(idle*1.18)),4),
    .25*flick + move*(.063+.05*run)*Math.sin(angle+.75));
  // Avoid updating four stationary meshes while the steer stands breathing.
  if (!move && c.parked) return;
  c.parked = !move;
  for (let i=0;i<4;i++) {
    const offset = WALK_BEATS[i]+run*(RUN_BEATS[i]-WALK_BEATS[i]);
    const t = (1+c.gait-offset)%1;
    const f = Math.max(0,(t-duty)/(1-duty));
    const arc = Math.sin(Math.PI*f), high = arc*arc*move;
    // Linear travel during contact cancels the body's forward motion. A
    // smooth return with matching end velocities avoids snapping at toe-off.
    const x = reach*(1-2*t/duty+2*f*f*(3-2*f)/duty);
    const hind = i>=2;
    const lift = high*((hind ? .112 : .136)+.125*run);
    const bend = (hind ? -.086:.109)*high*(1+.52*run);
    const roll = -high*(1-f)*(.56+.45*run);
    cattleFoot(u.legs[i],x,lift-bob,bend,roll);
  }
}
// Silos and water towers are destructible structures, standing (and leaning) where the one-piece ones stood.
// The one-piece model is still built and thrown away, so the random numbers, and the rest of the map, come out
// exactly as before. Each gets its own random numbers for its pieces, from where it stands.
const TOWER_AGES = [0, .52, .97];
// The world's random draws the old one-piece water tower and silo made when the world was laid out. The structures
// are built from their own seeds, but these draws still happen, so everything placed after them stays where it was.
function towerDraws({ decay = rand() }) {
  pick(WOOD3); pick(WOOD3);
  for (let k = 0; k < 8; k++) if (rand() > 0.05 + decay * 0.55 && rand() < decay * 0.5) rand();   // braces (kept, hanging)
  rand(); rand();                                       // diagonals
  if (decay > 0.6) rand();                              // rotted gap
  rand(); rand();                                       // hoops
  rand(); rand();                                       // roof slump
  for (let k = Math.round(decay * 3); k > 0; k--) rand();   // holes
  if (decay > 0.75) rand();                             // rusted-through panel
  for (let k = 2 + Math.round(decay * 8); k > 0; k--) { rand(); rand(); rand(); rand(); }   // streaks
  for (let y = 0.5; y < 6; y += 0.6) rand();            // rungs
}
function siloDraws({ decay = rand() }) {
  pick(WOOD3); pick(WOOD3);
  const h = rr(9, 11.5);
  for (let y = 1.2; y < h; y += 1.1) rand();            // ribs
  for (let k = 2 + Math.round(decay * 9); k > 0; k--) { rand(); rand(); rand(); rand(); }   // streaks
  for (let k = Math.round(decay * 4); k > 0; k--) { rand(); rand(); rand(); rand(); }       // missing panels
  if (decay < 0.8) { rand(); rand(); } else for (let k = 0; k < 6; k++) rand();               // roof
  for (let y = 0.6; y < h; y += 0.6) rand();            // rungs
}
const WOOD3 = [0, 0, 0];   // (any three-way pick draws once)
function buildTall(type, x, z, ry, opt) {
  const T = TYPES[type];
  (T.draws || T.build)(opt);
  rand();   // (and the wobble phase it drew)
  const gy = opt.y ?? Math.max(0, heightAt(x, z));   // (0 on the plains)
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, gy, z), new THREE.Quaternion().setFromEuler(_e.set(opt.rx || 0, ry, opt.rz || 0)), ONE);
  const brng = seeded(1 + (Math.floor(Math.abs(x * 7919.3 + z * 104729.7)) % 2147483640));
  // Apply zone wear after the original random draws to preserve world placement.
  const decay = opt.decay ?? 0.3;
  const defs = STRUCT[T.structure](brng, Math.max(decay, opt.minDecay ?? 0), opt);
  if (T.strMult) for (const d of defs) { const s = d.str ?? PIECES[d.kind]?.str ?? 1; if (s !== Infinity) d.str = s * T.strMult; }
  const S = D.add(defs, m, { gain: T.gain, name: type, tall: true, planks: T.planks || 0, salvType: T.salvType, whole: T.whole, origin: new THREE.Vector3(x, gy, z) });
  if (opt.smoke) { const k = defs.findIndex((d) => d.name === 'chimTop'); if (k >= 0) chimneys.push({ pc: S.pieces[k], next: Math.random() }); }
  placed.push({ x, z, r: T.r });
}
let centre = { x: 0, z: 0 };   // the middle of the tile being filled
let DENSITY = 1;   // a fraction of a tile being filled (the east strip) gets that fraction of each count
const many = (n) => Math.max(1, Math.round(n * DENSITY));
const manyTries = (n) => many(n) * (DENSITY < 1 ? 3 : 1);   // (for groups placed without retrying: most tries miss a narrow strip)
function scatter(type, count, dMin, dMax, gap = 3, opt) {
  count = many(count);
  for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rr(dMin * dMin, dMax * dMax));
    const x = centre.x + Math.cos(a) * d, z = centre.z + Math.sin(a) * d;
    if (!free(x, z, TYPES[type].r, gap)) continue;
    spawn(type, x, z, undefined, typeof opt === 'function' ? opt() : opt);
    i++;
  }
}
// barbed-wire fence lines with old posts, some missing (check: keep clear of other things)
function fenceLine(x0, z0, ang, n, check = true) {
  const span = 3.2, dx = Math.cos(ang), dz = Math.sin(ang);
  const there = Array.from({ length: n }, () => rand() > 0.12);
  // a fence never crosses a road: where the line meets one, keep only the longer side, ending well short of the edge
  const onRoad = Array.from({ length: n }, (_, i) => roadDist(x0 + dx * span * i, z0 + dz * span * i) < ROAD_HALF + 2.5);
  const first = onRoad.indexOf(true), last = onRoad.lastIndexOf(true);
  if (first >= 0) for (let i = 0; i < n; i++) if (first >= n - 1 - last ? i >= first : i <= last) there[i] = false;
  const posts = [], q = new THREE.Quaternion(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (!there[i]) continue;
    const x = x0 + dx * span * i, z = z0 + dz * span * i;
    if (check && !free(x, z, 0.4, 0.3)) { there[i] = false; continue; }
    // same random draws, in the same order, as the old one-piece posts
    const wire = i < n - 1 && there[i + 1], rz = rr(-0.08, 0.08), wood = pick(WOOD);
    const ys = wire ? [0.45, 0.8, 1.12].map((y) => y - rr(0, 0.06)) : [];
    rand();
    placed.push({ x, z, r: 0.4 });
    posts.push({ i, wood, ys, m: new THREE.Matrix4().compose(p.set(x, Math.max(0, heightAt(x, z)), z), q.setFromEuler(_e.set(0, -ang, rz)), ONE) });
  }
  const defs = fencePosts(posts, span);
  if (defs.length) D.add(defs, null, { units: true, name: 'fence', unitType: 'post' });
}

// The posts of a fence, placed: each one's wire runs to the face of the next post along (by number), wherever it is
// and however it leans; with no next post (it fell to a clear-out), straight on for a span.
function fencePosts(posts, span, rails = false) {
  const at = new Map(posts.map((P) => [P.i, P])), inv = new THREE.Matrix4(), defs = [];
  for (const P of posts) {
    const N = at.get(P.i + 1) || (P.loop != null ? at.get(P.loop) : null);
    inv.copy(P.m).invert();
    const toNext = N ? (y, z = STRUCT.FENCE_FACE + STRUCT.FENCE_WIRE / 2) => new THREE.Vector3(0, y, z).applyMatrix4(N.m).applyMatrix4(inv) : undefined;
    const start=P.corner || !at.has(P.i-1);
    const ys=N ? P.ys : [];
    defs.push(...placeDefs(STRUCT.fencePost(P.i,P.wood,ys,span,toNext,start||!N,rails,P.core,[P,N].map(p=>p?.core?1.285:1.37)),P.m));
  }
  return defs;
}

// The old wood fence (woodfence.js), placed the same way, or one gate between two posts.
function woodDefs(posts, seed, gate = false) {
  const inv = new THREE.Matrix4(), lean = new THREE.Matrix4(), defs = [];
  if (!gate) for (const P of posts) { const [x, z] = P.core ? [0, 0] : FENCE.woodLean(P.i, seed); P.m.multiply(lean.makeRotationFromEuler(_e.set(x, 0, z))); }
  posts.forEach((P, k) => {
    const N = posts[k + 1] || (P.loop != null ? posts[P.loop] : null);
    inv.copy(P.m).invert();
    const next = N && ((y) => new THREE.Vector3(0, y, 0).applyMatrix4(N.m).applyMatrix4(inv));
    if (gate) defs.push(...placeDefs([FENCE.gatePost(P.i, seed, P.core), ...(N ? FENCE.gateLeaf(seed, next) : [])], P.m));
    else defs.push(...placeDefs(FENCE.woodPost(P.i, seed, next, P.core), P.m));
  });
  return defs;
}

// The steel fences (chainfence.js), placed the same way, or (look 'slide') the gate between two posts, rolling back past the first.
// ground(x, z): how high the ground is there, for the gate's track.
function steelDefs(posts, look, ground = () => 0) {
  const inv = new THREE.Matrix4(), v = new THREE.Vector3();
  if (look === 'slide') {
    const [A, B] = posts, next = v.setFromMatrixPosition(B.m).applyMatrix4(inv.copy(A.m).invert()).clone();
    const { defs, travel } = STEEL.slideGate(next, (x) => { v.set(x, 0, -STEEL.GATE.behind).applyMatrix4(A.m); return ground(v.x, v.z) - A.m.elements[13]; }, [A.core, B.core]);
    placeDefs(defs, A.m);
    defs.travel = travel.applyMatrix3(new THREE.Matrix3().setFromMatrix4(A.m));
    return defs;
  }
  return posts.flatMap((P, k) => {
    const N = posts[k + 1] || (P.loop != null ? posts[P.loop] : null);
    const next = N && new THREE.Vector3().setFromMatrixPosition(N.m).applyMatrix4(inv.copy(P.m).invert());
    return placeDefs(STEEL.steelPost(look, P.i, next, { heavy: P.corner || !N || !k, core: P.core }), P.m);
  });
}
// A drawn fence or gate goes into the world. A steel post comes away as scrap metal.
const isSteel = (look) => look === 'slide' || look in STEEL.FENCES;
function addFence(defs, m, look) {
  const S = D.add(defs, m, { units: true, name: 'fence', unitType: isSteel(look) ? 'scrap' : 'post' });
  fenceSrc = null;
  if (defs.travel) {
    const travel = defs.travel.clone(); if (m) travel.applyMatrix3(new THREE.Matrix3().setFromMatrix4(m));
    S.radius += travel.length();
    gates.push({ S, travel, axle: new THREE.Vector3(-travel.z, 0, travel.x).normalize(), at: 0, open: false, rolls: defs.flatMap((d, i) => d.rolls ? [{ pc: S.pieces[i], p: S.pieces[i].p.clone(), q: S.pieces[i].q.clone(), wheel: d.wheel }] : []) });
  }
  return S;
}
// The retractable gates in the world. setGate(gate, true) starts one opening, false closing, even halfway; what does that is still to be decided.
const gates = [], _gq = new THREE.Quaternion();
function setGate(gate, open) { gate.open = open; }
function rollGate(rolls, travel, axle, at, put) {
  const k = STEEL.gateEase(at), far = travel.length() * k;
  for (const r of rolls) put(r, r.p, travel, k, r.wheel ? _gq.setFromAxisAngle(axle, far / r.wheel) : null);
}
function updateGates(dt) {
  for (const G of gates) {
    const to = +G.open; if (G.at === to) continue;
    G.at = clamp(G.at + Math.sign(to - G.at) * dt / STEEL.GATE.time, 0, 1);
    rollGate(G.rolls, G.travel, G.axle, G.at, ({ pc }, p, d, k, turn) => {
      if (pc.state) return;   // (torn off)
      pc.p.copy(p).addScaledVector(d, k);
      if (turn) pc.q.copy(turn).multiply(G.rolls.find((r) => r.pc === pc).q);
      D.redraw(pc);
    });
    if (G.at === to) { G.S.turn = (G.S.turn || 0) + 1; fenceSrc = null; }   // (cattle and people find it moved)
  }
}

const WIND = new THREE.Vector3(1, 0, 0.35).normalize();
const ROLL_AXIS = new THREE.Vector3(WIND.z, 0, -WIND.x).normalize();

// Local +z faces the approach. Reserve whole sites before adding any loose scenery.
const FARM_R = 6.2;
const FARM_STYLES = ['farmhouse', 'farmhouse2', 'farmhouse3', 'farmhouse5'];
function plotPoint({x,z,ry},u,v) {
  const c=Math.cos(ry), s=Math.sin(ry);
  return [x+c*u+s*v,z-s*u+c*v];
}
function plotFits(x,z,r,roadGap=6) {
  return x>PLAINS.x0+r && x<PLAINS.x1-r && z>PLAINS.z0+r && z<PLAINS.z1-r &&
    Math.hypot(x,z)>r+36 && !GAS.onApron(x,z,r+8) && !heightAt(x,z) &&
    railDist(x,z)>Math.min(32,r+7) && roadDist(x,z)>r+roadGap && free(x,z,r,3);
}

// One continuous property line with braced corners. Leave the approach open.
function yardFence(plot,corners,broken=false) {
  const posts=[], span=3.2;
  for(let k=1;k<corners.length;k++){
    const [ax,az]=plotPoint(plot,...corners[k-1]), [bx,bz]=plotPoint(plot,...corners[k]);
    const n=Math.round(Math.hypot(bx-ax,bz-az)/span), yaw=Math.atan2(az-bz,bx-ax);
    for(let j=0;j<n || (j===n && k===corners.length-1);j++){
      const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n;
      if(!free(x,z,.45,.5) || railDist(x,z)<7 || roadDist(x,z)<9 || GAS.onApron(x,z,4))return;
      if(broken && ((k===2 && j===1) || (k===4 && j<=1)))continue;
      const m=new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),
        new THREE.Quaternion().setFromEuler(_e.set(0,yaw,broken && j===2 ? .52 : rr(-.045,.045))),ONE);
      posts.push({i:posts.length,m,corner:j===0,wood:pick(WOOD),ys:[.45,.8,1.12].map(y=>y-rr(0,.05))});
    }
  }
  // Gaps have no wire or support references spanning the missing posts.
  let index=0;
  for(let i=0;i<posts.length;i++){
    const p=posts[i],next=posts[i+1];
    p.i=index++;
    if(!next || new THREE.Vector3().setFromMatrixPosition(p.m).distanceTo(new THREE.Vector3().setFromMatrixPosition(next.m))>4.6){
      p.ys=[];index++;
    }
  }
  for(const {m} of posts)placed.push({x:m.elements[12],z:m.elements[14],r:.4});
  D.add(fencePosts(posts,span),null,{units:true,name:'fence',unitType:'post'});
}

function settlePlains(){
  const sites=[], towers=[], mills=[];
  const apart=(list,x,z,d)=>list.every(p=>Math.hypot(p.x-x,p.z-z)>=d);
  const sample=()=>[rr(PLAINS.x0+32,PLAINS.x1-32),rr(PLAINS.z0+32,PLAINS.z1-32)];
  // Isolated homesteads and occasional pairs. Reserve the truck before scattering clutter.
  for(let i=0,tries=0;i<12 && tries<1200;tries++){
    const [x,z]=sample(), lot={x,z,ry:rr(0,2*Math.PI)};
    const pair=i===3 || i===9;
    if(z>SHORE_Z-145 || !apart(sites,x,z,128) || !plotFits(x,z,pair?23:13,10))continue;
    sites.push(lot);
    for(const u of pair?[-11,11]:[0]){
      const [px,pz]=plotPoint(lot,u,rr(-1,1)), ry=lot.ry+rr(-.23,.23);
      spawn('mobilehome',px,pz,ry);
      const pad={x:px,z:pz,ry};
      spawn('pickup',...plotPoint(pad,3.6,7.4),ry+Math.PI/2+rr(-.35,.35),{tone:rand()<.5?'green':'red'});
      placed.push({x:px,z:pz,r:8,trailerYard:pad});
    }
    i++;
  }
  trailerJunk();

  buildPaddocks();
  let houses=0;
  function farm(lot,ranch){
    const {x,z,ry}=lot, at=(u,v)=>plotPoint(lot,u,v);
    const side=rand()<.5?-1:1, grain=!ranch && rand()<.43;
    sites.push(lot);
    const abandoned=barnSpots.length===6 || barnSpots.length===14;
    buildBarn(x,z,ry,abandoned);
    {
      const [hx,hz]=at(side*rr(18,21),rr(12,17)), [ax,az]=at(0,12);
      buildFarmhouse(hx,hz,Math.atan2(ax-hx,az-hz),seeded(Math.floor(rr(1,2147483640))),
        abandoned ? 1 : rr(.1,.75),FARM_STYLES[houses++%FARM_STYLES.length]);
    }
    function put(type,u,v,angle=ry,opt={}){
      const [px,pz]=at(u,v);
      if(placed.some(o=>!(ranch && o.pen?.farm===lot) && Math.hypot(o.x-px,o.z-pz)<o.r+TYPES[type].r+1))return false;
      spawn(type,px,pz,angle,opt);
      return true;
    }
    function storage(type,u,v,lean){
      const decay=rand();
      return put(type,u,v,ry,{decay,minDecay:.28,rx:rr(-lean,lean)*decay,rz:rr(-lean,lean)*decay});
    }
    if(abandoned){
      yardFence(lot,[[-10,8],[-18,9],[-24,4],[-23,-9],[-17,-16],[-9,-14],[-9,5]].map(([u,v])=>[u*side,v]),true);
      put('skull',side*-16,-4);
      put('ribs',side*-14,-3);
      put('bone',side*-17,-2);
      put('bone',side*-15,-6);
      put('trough',side*-20,3,ry+.35);
      put('wheel',side*9,4);
      return;
    }
    if(grain)storage('silo',side*12,-5,.04);
    if(!grain || rand()<.86){
      put('trough',-side*13,3);
      if((ranch || rand()<.78) && apart(mills,x,z,92) && put('windmill',-side*14,-5,ry+.3))mills.push(lot);
    }
    if(towers.length<4 && rand()<.35){
      const [tx,tz]=at(side*16,-9);
      if(apart(towers,tx,tz,235) && roadDist(tx,tz)>36 && storage('watertower',side*16,-9,.07))towers.push({x:tx,z:tz});
    }
    if(rand()<.85)put('tractor',-side*rr(10,16),rr(10,15),ry+pick([0,Math.PI/2])+rr(-.3,.3),{rz:rr(-.04,.04)});
    for(let j=0;j<(grain?5:3);j++)put('hay',-side*(11+j%3*3),-12-3*Math.floor(j/3),ry);
    put('crate',side*9,5);
    if(rand()<.65)put('wheel',side*10,2);
    if(!ranch){
      const end=rr(11,19), back=rr(19,22);
      const edge=[[-19,end],[-23,end-6],[-24,-9],[-20,-back+3],[-12,-back],[rr(7,14),-back+rr(-1,2)]];
      if(grain)edge.push([21,-15],[23,-4]);
      yardFence(lot,edge.map(([u,v])=>[u*side,v]));
    }
    // Keep the shared entrance and turning space clear of scattered objects.
    for(const v of [12,21]){const [x,z]=at(0,v);placed.push({x,z,r:5});}
  }
  for(const P of pens)farm(P.farm,true);
  for(let i=pens.length,tries=0;i<20 && tries<1600;tries++){
    const [x,z]=sample();
    if(z>SHORE_Z-220 || !apart(sites,x,z,112) || !plotFits(x,z,32))continue;
    inlandFarm(x,z);
    i++;
  }
  function inlandFarm(x,z){
    let near=Infinity,ry=0;
    for(const p of ROAD_PTS){
      const d=(p.x-x)**2+(p.z-z)**2;
      if(d<near){near=d;ry=Math.atan2(p.x-x,p.z-z);}
    }
    farm({x,z,ry:ry+rr(-.25,.25)},false);
  }
  // Compact leases with parallel pump rows and a service aisle.
  for(let i=0,tries=0;i<5 && tries<1200;tries++){
    const [x,z]=sample();
    if(!apart(sites,x,z,88) || !plotFits(x,z,26,12))continue;
    const lot={x,z,ry:rr(-.5,.5)+pick([0,Math.PI/2])};
    sites.push(lot);
    const pads=[['derrick',-10,-10],['derrick',10,-10],['pumpjack',-15,9],['pumpjack',0,9],['pumpjack',15,9]];
    for(const [type,u,v] of pads){
      if((u===10 || u===-15) && rand()<.4)continue;
      spawn(type,...plotPoint(lot,u+rr(-1,1),v+rr(-1,1)),lot.ry);
    }
    i++;
  }
  // A few isolated wells beyond the larger oil leases.
  for(let i=0,tries=0;i<6 && tries<500;tries++){
    const [x,z]=sample();
    if(!apart(sites,x,z,55) || !plotFits(x,z,6,10))continue;
    spawn('derrick',x,z,rr(0,Math.PI));
    sites.push({x,z});i++;
  }
  // Preserve existing properties and leases. Rank vacant inland plots by distance to housing.
  const saved=seed;
  seed=77441;
  for(let i=0;i<3;i++){
    let best=null,score=0;
    for(let j=0;j<420;j++){
      const [x,z]=sample();
      if(z>SHORE_Z-220 || !apart(sites,x,z,92) || !plotFits(x,z,32))continue;
      const d=Math.min(...barnSpots.map(b=>Math.hypot(x-b.x,z-b.z)));
      if(d>score && d>112){best={x,z};score=d;}
    }
    if(best)inlandFarm(best.x,best.z);
  }
  seed=saved;
}

// Loose prairie scenery comes after all properties have been reserved.
function populatePlains() {
  const cx = centre.x, cz = centre.z;
  // dead trees anywhere on the map; a tree never stands near another of the same style
  const TREE_SAME_GAP = 45, treesAt = [[], [], []];
  for (let i = 0, tries = 0, n = many(30); i < n && tries < 3000; tries++) {
    const x = cx + rr(-LIMIT + 8, LIMIT - 8), z = cz + rr(-LIMIT + 8, LIMIT - 8);
    if (Math.hypot(x - cx, z - cz) < 20 || !free(x, z, TYPES.deadtree.r, 10)) continue;
    const ok = [0, 1, 2].filter((s) => treesAt[s].every(([tx, tz]) => Math.hypot(tx - x, tz - z) >= TREE_SAME_GAP));
    if (!ok.length) continue;
    const style = pick(ok);
    spawn('deadtree', x, z, undefined, { style });
    treesAt[style].push([x, z]);
    i++;
  }
  scatter('crate', 34, 14, 270, 6);
  scatter('wheel', 18, 18, 270, 6);
  for (let i = 0, n = manyTries(46); i < n; i++) {               // skulls with a few scattered bones
    const a = rand() * Math.PI * 2, d = Math.sqrt(rr(8 * 8, 270 * 270)), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (!free(x, z, 0.5, 3)) continue;
    spawn('skull', x, z);
    for (let k = 0; k < 2 + Math.floor(rand() * 3); k++) { const bx = x + rr(-2.5, 2.5), bz = z + rr(-2.5, 2.5); if (free(bx, bz, 0.4, 0.2)) spawn('bone', bx, bz); }
  }
  scatter('debris', 90, 6, 275, 3);
  scatter('tumbleweed', 150, 6, 275, 3, () => ({ y: 0.45, roll: rand() < 0.4 ? rr(0.8, 2.2) : 0 }));
}
// The edges of the plains: driftwood, rowboats, docks and fishing shacks on the south beach, buoys in the shallows;
// pines, boulders, cabins, fence lines and mines in the foothills along the north and west.
const mineSpots = [];   // where the mine mouths are (their rock faces are scenery, built once)
function onHill(x, z, lo, hi, steep = 0.6) {
  const s = hillDepth(x, z), g = slopeAt(x, z);
  return s > lo && s < hi && Math.hypot(g.x, g.z) < steep;
}
// a spot in the foothill band: along the north edge or down the west one, `lo`..`hi` metres into the rise
function hillSpot(lo, hi) {
  const into = rr(lo, hi);
  return rand() < 0.4 ? { x: rr(HILL - 20, PLAINS.x1 - 10), z: HILL - into } : { x: HILL - into, z: rr(HILL - 20, SHORE_Z - 30) };
}
const HILL = PLAINS.x0 - 15;   // where the rise begins (the same on the north and the west)
// Offsets measured from the portal, looking out along the tramway.
// Keep the middle clear for the ore skip and mirror the work areas at shaft two.
function yardLayout(index){
  const side=index%2?-1:1;
  return [
    ['toolbench',-3.86,2.3,.13],['worklight',-1.82,2.29,.23],
    ['crate',-5.66,2.24,-.12,0],['crate',-5.61,3.55,.09,1],
    ['crate',-4.27,3.92,-.14,0],['cablereel',-2.78,5.84,.21],
    ['timberpile',4.45,2.47,-.13],['crate',1.87,2.66,.14,0],
    ['drumpallet',6.31,4.51,-.29],['compressor',2.78,5.69,-.36],
    ['crate',-5.93,4.94,.2,2]
  ].map(([type,u,f,yaw,variant])=>[type,u*side,f+(index%2 && Math.abs(u)>4?.31:0),yaw*side+(side<0 && type==='compressor'?Math.PI:0),variant]);
}

function stockMine(m,index){
  const c=Math.cos(m.ry),s=Math.sin(m.ry),old=seed;
  seed=97013+index*417;
  for(const [type,u,f,yaw,variant] of yardLayout(index)){
    const x=m.x+c*u+s*f,z=m.z-s*u+c*f, r=TYPES[type].r;
    if(railDist(x,z)<r+2.6 || roadDist(x,z)<ROAD_HALF+r+.5) continue;
    // Pitch and roll with the ground, preserving the direction of the equipment.
    const slope=slopeAt(x,z), normal=new THREE.Vector3(-slope.x,1,-slope.z).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),m.ry+yaw));
    const e=new THREE.Euler().setFromQuaternion(q);
    spawn(type,x,z,e.y,{variant,site:index,rx:e.x,rz:e.z});
  }
  seed=old;
}

function populateEdges() {
  area = { x0: -2000, x1: PLAINS.x1, z0: -2000, z1: SHORE_Z + 120 };
  centre = { x: 0, z: 0 };
  const shoreX = () => rr(-220, PLAINS.x1 - 15);
  // beach
  for (let i = 0, tries = 0; i < 3 && tries < 200; tries++) {   // docks, each with a fishing shack behind it
    const x = shoreX(), z0 = SHORE_Z - 5;
    if (!free(x, z0 + 8, 4, 30) || !free(x + 5, z0 - 12, 3.5, 2)) continue;
    const piles = [];
    for (let k = 0; k < 7; k++) piles.push(1.0 - heightAt(x, z0 + k * 3) + 0.4);
    // (the third laid out is the middle one along the beach: a long pier with a T at its end, out in deeper water)
    spawn('dock', x, z0, 0, { y: 0, piles, land: heightAt(x, z0 - 3.5), decay: rr(0.2, 0.7), bed: i === 2 && ((u, w) => heightAt(x + u, z0 + w)) });
    for (let k = 1; k < 8; k++) placed.push({ x, z: z0 + k * 2.6, r: 2 });
    spawn('shack', x + 5, z0 - 12, rr(-0.3, 0.3), { decay: rr(0.3, 0.8) });
    i++;
  }
  for (let i = 0, tries = 0; i < 26 && tries < 600; tries++) {
    const x = shoreX(), z = rr(SHORE_Z - 40, SHORE_Z - 2);
    if (!free(x, z, 1.2, 2)) continue;
    spawn('driftwood', x, z, undefined, { y: Math.min(0, heightAt(x, z)) }); i++;   // (spawn sets nothing below 0 itself)
  }
  for (let i = 0, tries = 0; i < 9 && tries < 300; tries++) {
    const x = shoreX(), z = rr(SHORE_Z - 30, SHORE_Z - 6);
    if (!free(x, z, 1.6, 4)) continue;
    spawn('rowboat', x, z, undefined, { rz: rr(-0.25, 0.25), y: Math.min(0, heightAt(x, z)) - 0.05 }); i++;
  }
  for (let i = 0, tries = 0; i < 10 && tries < 300; tries++) {
    const x = shoreX(), z = rr(SHORE_Z + 15, SHORE_Z + 55);
    if (!free(x, z, 0.5, 10)) continue;
    spawn('buoy', x, z, undefined, { y: WATER_Y - 0.25, float: true }); i++;
  }
  // foothills: buildings first, spread well apart, then the trees and boulders around them
  const farAt = [];
  for (let i = 0, tries = 0; i < 3 && tries < 500; tries++) {
    const { x, z } = hillSpot(4, 14);
    if (!onHill(x, z, 3, 16, 0.3) || !free(x, z, 4, 8) || farAt.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 120)) continue;
    farAt.push([x, z]);
    const north = z < HILL - 2, ry = north ? rr(-0.3, 0.3) : Math.PI / 2 + rr(-0.3, 0.3), dc = rr(0.1, 0.5);
    spawn('cabin', x, z, ry, north ? { decay: 0, smoke: true } : { decay: dc }); i++;   // the ones up north are lived in
  }
  // Shelves in the north and west ranges. Each has an open downhill
  // approach and a rock slope meeting the back of the mine ridge.
  mineSpots.length = 0;
  const sites=[[-64,-376,0],[-388,356,Math.PI/2]];
  for(const [i,[x,z,ry]] of sites.entries()){
    const fx=Math.sin(ry),fz=Math.cos(ry);
    const gy = heightAt(x, z);
    spawn('mine', x, z, ry, { y: gy - 0.1, decay: rr(0.3, 0.6) });
    mineSpots.push({ x, z, ry, y: gy });
    const cx=x+fx*2.82, cz=z+fz*2.82;
    const cartSeed=seed;
    spawn('orecart',cx,cz,ry,{y:gy+.18-Math.max(0,heightAt(cx,cz))});
    seed=cartSeed;
    stockMine(mineSpots[i],i);
    placed.push({x:x+fx*4,z:z+fz*4,r:8});
    for(const [back,r] of [[7,8],[15,12],[23,9],[28,5]])
      placed.push({x:x-fx*back,z:z-fz*back,r});
  }
  for (let i = 0, tries = 0; i < 150 && tries < 3000; tries++) {
    const { x, z } = hillSpot(2, 44);
    if (!onHill(x, z, 1, 46, 1.4) || !free(x, z, 1.4, 3)) continue;
    spawn('pine', x, z); i++;
  }
  for (let i = 0, tries = 0; i < 60 && tries < 2000; tries++) {
    const { x, z } = hillSpot(0, 40);
    if (!onHill(x, z, -2, 42, 1.2) || !free(x, z, 1.3, 3)) continue;
    spawn('boulder', x, z); i++;
  }
}

// Build every object in the world. Runs again (same seeds) to reset it.
const SOUTH_SEED = 777001, EAST_SEED = 913007;
// While the world is laid out, anything that would stand on the road is slid straight out from it until it's clear
// (a little more than its own radius from the edge), so the rest of the layout stays where it always was.
let building = false;
// Slide a building standing on the railway straight off it, clear of the track bed, the way it was already off-centre.
function offRail(x, z, r) {
  const need = 2.4 + r * 1.7 + 2;   // (the track bed, the building's legs or walls, and a few metres between)
  for (let k = 0; k < 6; k++) {
    const d = railDist(x, z);
    if (!(d < need - 0.01)) break;
    let gx = railDist(x + 0.5, z) - railDist(x - 0.5, z), gz = railDist(x, z + 0.5) - railDist(x, z - 0.5), l = Math.hypot(gx, gz);
    if (!(l > 1e-3)) { gx = 1; gz = 0; l = 1; }
    x += (gx / l) * (need - d + 0.2); z += (gz / l) * (need - d + 0.2);
  }
  return [x, z];
}
function offRoad(x, z, r) {
  const need = ROAD_HALF + r + 1.5;
  for (let k = 0; k < 8; k++) {   // (again if that lands it on another stretch, inside a bend)
    const { d, p } = roadNear(x, z);
    if (!p || d >= need - 0.01) break;
    let nx = x - p.x, nz = z - p.z, l = Math.hypot(nx, nz);
    if (l < 0.01) { nx = -p.dz; nz = p.dx; l = 1; }
    x = p.x + (nx / l) * need; z = p.z + (nz / l) * need;
  }
  return [x, z];
}
const bearSpot=[], routeSpot=[], privySpot=[];
function placeWildlifeAndSigns(){
  // Distribute three bears across the northern timberline. Prefer level
  // clearings with trees around them and room for a short circuit.
  const woods=things.filter(g=>g.userData.type==='pine' && g.position.z<HILL+20);
  const sites=placed.filter(o=>o.z<HILL+o.r+20);
  for(const [index,center] of [0,-165,165].entries()){
    let best=-Infinity, site;
    for(let x=center-58;x<=center+58;x+=4) for(let z=HILL-8;z>HILL-65;z-=4){
      if(rockAt(x,z)>.7 || railDist(x,z)<9 || roadDist(x,z)<12)continue;
      if(sites.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+2.5)**2))continue;
      const nearby=woods.filter(g=>Math.hypot(x-g.position.x,z-g.position.z)<22).length;
      const score=nearby-2*Math.abs(heightAt(x,z+3)-heightAt(x,z-3))-.03*Math.abs(center-x);
      if(score>best){best=score;site={x,z};}
    }
    if(!site)continue;
    const {x,z}=site, bear=spawn('bear',x,z,Math.PI/2,{variant:index===1?1:0});
    bear.userData.home={x:x-4,z};
    if(!index) {bearSpot[0]=x;bearSpot[1]=z+15;}
  }
  // Space the signs by distance along the road. Face approaching traffic
  // in the near lane, and skip the railway, gas station and tunnel mouth.
  const used=[];
  for(const [i,f] of [.106,.295,.49,.68,.86].entries()){
    const dir=[1,-1,1,1,-1][i], target=Math.round(f*(ROAD_PTS.length-1));
    for(let j=0;j<90;j++){
      const p=ROAD_PTS[target+(j%2?-1:1)*Math.ceil(j/2)];
      const x=p.x-p.dz*dir*(ROAD_HALF+1.37), z=p.z+p.dx*dir*(ROAD_HALF+1.37);
      if(Math.abs(p.s-crossing.road)<35 || railDist(x,z)<18 || roadDist(x,z)<ROAD_HALF+1 || Math.hypot(x-218,z-258)<48)continue;
      if(used.some(q=>Math.hypot(q.x-x,q.z-z)<150 || Math.abs(q.s-p.s)<176))continue;
      if(placed.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.73))continue;
      const route=i===2;
      spawn(route?'route90':'speedlimit',x,z,Math.atan2(-p.dx*dir,-p.dz*dir),
        {variant:i===1?1:i===3?2:0,rz:[.018,-.053,.012,.041,-.022][i]});
      used.push({x,z,s:p.s});
      if(route) routeSpot.splice(0,3,x-p.dx*dir*9,z-p.dz*dir*9,Math.atan2(-p.dx*dir,-p.dz*dir));
      break;
    }
  }
  // Walk around the sides and rear of different barns until a clear
  // patch is found. Face the privy door back towards the yard.
  const huts=[];
  for(const barn of barnSpots){
    if(huts.length===5)break;
    for(let n=0;n<32;n++){
      const angle=barn.ry+(n%2?-1:1)*(1.15+(n%16)*.12),r=n<16?12:16;
      const x=barn.x+Math.sin(angle)*r,z=barn.z+Math.cos(angle)*r;
      if(roadDist(x,z)<10 || railDist(x,z)<8 || heightAt(x,z)!==0)continue;
      if(huts.some(q=>Math.hypot(x-q.x,z-q.z)<95))continue;
      if(placed.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+1.75))continue;
      buildTall('outhouse',x,z,angle+Math.PI,{decay:.28+.09*huts.length});
      if(!huts.length) privySpot.splice(0,3,x-7*Math.sin(angle),z-7*Math.cos(angle),angle+Math.PI);
      huts.push({x,z});
      break;
    }
  }
}

// Shared canopy geometry while standing. Release an individual tree into
// the regular physics system the first time it comes within wind range.
const stands=[];
function groupStands(){
  const groups=new Map(), matrix=new THREE.Matrix4(), local=new THREE.Matrix4();
  for(const g of things){
    const u=g.userData;
    if(!u.standing)continue;
    const key=u.parts[0].geo+':'+Math.floor(g.position.x/165)+':'+Math.floor(g.position.z/165);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(g);
  }
  for(const trees of groups.values()){
    const mesh=new THREE.InstancedMesh(trees[0].geometry,objMat,trees.length);
    if(trees[0].userData.type==='berrybush')mesh.userData.bush=+trees[0].userData.parts[0].geo.slice(7);
    trees.forEach((g,i)=>{
      const u=g.userData,p=u.parts[0];
      g.updateMatrix();
      matrix.multiplyMatrices(g.matrix,local.compose(p.pos,p.quat,p.scale));
      mesh.setMatrixAt(i,matrix);
      u.stand=mesh;u.slot=i;
      g.layers.disableAll();
    });
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh); stands.push(mesh);
  }
}
// Berry bushes are fine work close to; a stand of them that is wholly some way off is drawn from the plainer bush
const BUSH_FAR=55, _bush=new THREE.Vector3();
let bushAt=0;
function thinBushes(){
  if(bushAt++%15)return;
  for(const m of stands){
    const v=m.userData.bush; if(v===undefined)continue;
    if(!m.boundingSphere)m.computeBoundingSphere();
    const far=_bush.copy(m.boundingSphere.center).applyMatrix4(m.matrixWorld).distanceTo(camera.position)-m.boundingSphere.radius>BUSH_FAR;
    m.geometry=BASE[far?shape('berriesfar'+v,()=>berryGeometry(v,true)):'berries'+v];
  }
}
function releaseTree(g){
  const u=g.userData;
  u.stand.setMatrixAt(u.slot,new THREE.Matrix4().makeScale(0,0,0));
  u.stand.instanceMatrix.needsUpdate=true;
  u.stand=null;u.standing=false;
  g.geometry=bake(u.parts);g.layers.enable(0);g.visible=true;
}

const berrySpot=[];
function dressForest(){
  const rand=seeded(832987), range=(lo,hi)=>lo+rand()*(hi-lo);
  const forest=things.filter(g=>g.userData.type==='pine');
  const original=forest.length;
  const busy=new Map();
  const key=(i,j)=>i*2048+j;
  function reserve(o){
    const k=key(Math.floor(o.x/10),Math.floor(o.z/10));
    if(!busy.has(k))busy.set(k,[]);
    busy.get(k).push(o);
  }
  placed.forEach(reserve);
  function clear(x,z,r){
    const density=mountainDensity(x,z);
    if(density<.02 || rand()>density)return false;
    if(Math.hypot(x-lookoutSpot[0],z-lookoutSpot[1]+18)<13 ||
       (Math.abs(x-lookoutSpot[0])<6 && Math.abs(z-lookoutSpot[1])<17))return false;
    for(const m of mineSpots){
      const dx=x-m.x,dz=z-m.z;
      if(dx*dx+dz*dz<19**2 || Math.hypot(dx-17*Math.sin(m.ry),dz-17*Math.cos(m.ry))<10)return false;
    }
    if(railDist(x,z)<5+r || roadDist(x,z)<ROAD_HALF+2+r || z>SHORE_Z-40 || x>PLAINS.x1-7)return false;
    const a=Math.floor(x/10),b=Math.floor(z/10);
    for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
      const cells=busy.get(key(i,j));
      if(cells)for(const o of cells)if((o.x-x)**2+(o.z-z)**2<(o.r+r)**2)return false;
    }
    return true;
  }
  // Clusters follow existing stands. A local random stream keeps landmarks
  // fixed even when the number of plants changes.
  function scatterAround(type,count,minDepth,maxRock,gap){
    let added=0;
    for(let tries=0;added<count && tries<count*55;tries++){
      const anchor=forest[Math.floor(rand()*original)].position;
      const a=rand()*Math.PI*2,d=range(3,22);
      const x=anchor.x+d*Math.cos(a),z=anchor.z+d*Math.sin(a);
      const depth=hillDepth(x,z);
      if(depth<minDepth||depth>227||!clear(x,z,gap)||rockAt(x,z)>maxRock)continue;
      const opt=type==='pine'?{variant:rand()<.29?9+Math.floor(rand()*3):Math.floor(rand()*9)}:{};
      spawn(type,x,z,rand()*6.283,opt);
      reserve(placed[placed.length-1]);
      if(type==='berrybush' && (!berrySpot.length || Math.abs(x)+Math.abs(z-HILL)<Math.abs(berrySpot[0])+Math.abs(berrySpot[1]-8-HILL)))
        berrySpot.splice(0,3,x,z+8,0);
      added++;
    }
  }
  berrySpot.length=0;
  const treeTarget=2*1413; // twice the original forest on the two plains tiles
  scatterAround('pine',treeTarget-original,1,.88,1.89);
  scatterAround('boulder',148,6,1.1,1.95);
  scatterAround('fieldstone',386,2,1.12,.55);
  scatterAround('berrybush',173,2,.73,.99);
  groupStands();
}

// The grass/stone boundary is irregular. Sample the actual exposure there,
// then fan smaller fragments out downhill from each larger stone.
const screeRoots=[];
function scatterScree(block) {
  const rand=seeded(93317);
  let count=0;
  for(let i=0;i<4400 && count<260;i++){
    const north=rand()<.39, d=67+rand()*152;
    const x=north?HILL-80+rand()*(PLAINS.x1-HILL+70):HILL-d;
    const z=north?HILL-d:HILL-80+rand()*(SHORE_Z-HILL+20);
    if(mountainDensity(x,z)<.38 || roadDist(x,z)<17 || railDist(x,z)<16)continue;
    if(mineSpots.some(o=>Math.hypot(o.x-x,o.z-z)<40) ||
       Math.hypot(x-lookoutSpot[0],z-lookoutSpot[1]+18)<24)continue;
    const exposure=rockAt(x,z);
    if(exposure<.61 || exposure>1.19 || heightAt(x,z)<1)continue;
    const slope=slopeAt(x,z), down=Math.atan2(slope.z,slope.x)+Math.PI;
    const size=.48+rand()**2*1.58, yaw=down+Math.PI*.5;
    block(x,z,size,size*(.67+rand()*.53),size*.83,yaw);
    screeRoots.push({x,z,size});
    const pieces=3+Math.floor(rand()*6);
    for(let j=0;j<pieces;j++){
      const a=down+(rand()-.5)*3.84;
      const t=rand(), length=size*(1.05+2*t)+t*2.4;
      const w=(.14+rand()*.54)*size*(1-.72*t);
      block(x+length*Math.cos(a),z+length*Math.sin(a),w,w*(.5+rand()*.7),w*.89,a);
    }
    count++;
  }
}

// Fixed ground cover stays behind when the tornado pulls out a tree.
// Tapered bent blades, dark at the roots with straw-coloured tips.
const grassMeshes=[];   // the foothills' clumps (land.cover moves them with the ground)
function forestGrass(){
  const rand=seeded(823551), b=new Builder(), V=THREE.Vector3;
  for(let i=0;i<9;i++){
    const a=i*2.4, dx=Math.cos(a),dz=Math.sin(a), radius=.13*rand();
    const h=.24+rand()*.32, lean=.04+rand()*.24, w=.026+rand()*.037;
    const p=(t,side)=>new V(dx*(radius+lean*t*t)-dz*side*w,t*h, dz*(radius+lean*t*t)+dx*side*w);
    const l=p(.48,-.65), r=p(.48,.65);
    b.quad(p(-.34,-1),p(-.34,1),r,l,[.55,.58,.45]);
    b.tri(l,r,p(1,0),[1.14,1.08,.92]);
  }
  const geo=b.geometry(), mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  grassMeshes.geo=geo;grassMeshes.mat=mat;
  const patches=new Map(), dummy=new THREE.Object3D();
  function patch(x,z,radius,number){
    if(hillDepth(x,z)<1 || mountainDensity(x,z)<.05 || rockAt(x,z)>.88)return;
    const a=rand()*6.283, tint=rand();
    const col=new THREE.Color(tint<.36?0x7e843e:tint<.79?0x949249:0xb09c59);
    for(let j=0;j<number;j++){
      const angle=a+(rand()-.5)*2.9, d=radius*(.86+rand()*.42)+rand()*.29;
      const px=x+Math.cos(angle)*d, pz=z+Math.sin(angle)*d;
      if(roadDist(px,pz)<ROAD_HALF+.55 || railDist(px,pz)<2.6)continue;
      const s=.55+.78*rand();
      dummy.position.set(px,land.surfaceY(px,pz)-.027,pz);
      dummy.rotation.set(0,rand()*6.283,0);
      dummy.scale.set(s,s*(.72+.46*rand()),s);dummy.updateMatrix();
      const key=Math.floor(px/140)*100+Math.floor(pz/140);
      if(!patches.has(key))patches.set(key,[]);
      patches.get(key).push([dummy.matrix.clone(),col]);
    }
  }
  for(const g of things){
    const {type,parts}=g.userData, {x,z}=g.position;
    if(type==='pine' && rand()<.72)patch(x,z,.42,2+Math.floor(rand()*4));
    if(type==='boulder'||type==='fieldstone')patch(x,z,parts[0].scale.x,3+Math.floor(rand()*4));
    if(type==='berrybush')patch(x,z,.73,3);
  }
  for(const {x,z,size} of screeRoots)patch(x,z,size,4);
  for(const clump of patches.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,clump.length);
    clump.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=true;
    scene.add(mesh);grassMeshes.push(mesh);
  }
}

// The grass on the ground (the prairie's tufts and the foothills' clumps) under World Builder edits: it rides up and down
// with the terrain, hides under lakes, goes where it is erased or cleared, and can be planted. Everything is worked out
// from the strokes alone, so undo, reloading and the other player's screen all end up with the same grass.
const tall=makeTallGrass({scene,camera,land,bare:(x,z)=>seaDepth(x,z)>0||ponds.some(o=>inPond(o,x,z,.5))||!!land.ponds?.near(x,z)||pavedAt(x,z)||tilled(x,z)||roadDist(x,z)<ROAD_HALF+.6||railDist(x,z)<2.6});
land.cover=(()=>{
  const CELL=.8,CAP=9000,m=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),s=new THREE.Vector3(),c=new THREE.Color(),up=new THREE.Vector3(0,1,0);
  const planted=new Map(),tints=[0x7e843e,0x949249,0xb09c59,0xb89a4a];
  const hash=(i,j,k)=>{const v=Math.sin(i*127.1+j*311.7+k*74.7)*43758.5453;return v-Math.floor(v);};
  const GRID=16,cells=new Map();   // the tufts by where they stand, so a brush only looks at those near it
  let list=null,mesh=null,box=null,replant=false;
  let paved=()=>false;   // under a road drawn in the World Builder
  function collect(){   // before the first edit, while everything stands where it was built
    if(list)return;
    list=[];
    for(const g of [tuftMesh,...grassMeshes])for(let i=0;i<g.count;i++){
      g.getMatrixAt(i,m);
      if(!m.elements[5]&&!m.elements[0])continue;
      const x=m.elements[12],z=m.elements[14];
      const t={g,i,x,z,m:m.clone(),y:m.elements[13]-land.surfaceY(x,z),cut:false,paved:false,hidden:false,moved:false},k=Math.floor(x/GRID)+','+Math.floor(z/GRID);
      list.push(t);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(t);
    }
  }
  const touch=(x,z,r)=>{
    box=box?[Math.min(box[0],x-r),Math.min(box[1],z-r),Math.max(box[2],x+r),Math.max(box[3],z+r)]:[x-r,z-r,x+r,z+r];
  };
  function plant(x,z,r,density){
    let near=null,best=Infinity,hit=false;
    for(let i=Math.floor((x-r)/CELL);i<=(x+r)/CELL;i++)for(let j=Math.floor((z-r)/CELL);j<=(z+r)/CELL;j++){
      const px=(i+hash(i,j,1))*CELL,pz=(j+hash(i,j,2))*CELL,d=Math.hypot(px-x,pz-z);
      if(d<best){best=d;near=[i,j,px,pz];}
      if(d<=r&&hash(i,j,3)<density){add(i,j,px,pz);hit=true;}
    }
    if(hit||!near||r>2)return;
    const gap=.5*CELL/Math.sqrt(density);   // a brush smaller than the spacing still plants one, but never in a row
    for(const t of planted.values())if(Math.hypot(t.x-near[2],t.z-near[3])<gap)return;
    add(...near);
  }
  function add(i,j,x,z){
    const k=i+'/'+j;
    if(!planted.has(k)&&planted.size<CAP)land.keepIn(planted,k),planted.set(k,{i,j,x,z});
  }
  return {
    collect,
    roads(test){
      if(!test&&!list)return;
      collect();paved=test||(()=>false);
      for(const t of list)t.paved=paved(t.x,t.z);
      box=[-1e5,-1e5,1e5,1e5];this.flush();
    },
    reset(){
      collect();
      for(const t of list)t.cut=false;
      tall.reset();planted.clear();replant=true;box=[-1e5,-1e5,1e5,1e5];
    },
    stamp([tool,x,z,r,strength,tint]){
      collect();touch(x,z,r+16);tall.stamp([tool,x,z,r,strength]);
      if(tool==='tallgrass')return;
      if(tool==='tufts'){plant(x,z,r,tint?Math.min(1,.06+strength*.22):.015+.705*((strength-1)/11)**1.3);   // (a tint: strokes from before density 1 was sparse)
       replant=true;return;}
      if(!['mow','erase','restore'].includes(tool))return;
      for(let i=Math.floor((x-r)/GRID);i<=(x+r)/GRID;i++)for(let j=Math.floor((z-r)/GRID);j<=(z+r)/GRID;j++)
        for(const t of cells.get(i+','+j)||[])if(Math.hypot(t.x-x,t.z-z)<=r){land.keep(t,'cut',()=>{const was=t.cut;return()=>{t.cut=was}});t.cut=tool!=='restore';}
      for(const [k,t] of planted)if(Math.hypot(t.x-x,t.z-z)<=r){land.keepIn(planted,k);planted.delete(k);replant=true;}
    },
    moved(spots){for(const [x,z,r] of spots){touch(x,z,r+16);tall.touch(x,z,r+14);}replant=true;},   // a stroke was undone here
    flush(){
      tall.flush();
      if(!box||!list)return;
      const [x0,z0,x1,z1]=box,dirty=new Set();box=null;
      for(const t of list){
        if(t.x<x0||t.x>x1||t.z<z0||t.z>z1)continue;
        const hidden=t.cut||t.paved||!!land.ponds?.near(t.x,t.z),y=land.surfaceY(t.x,t.z)+t.y,moved=Math.abs(y-t.m.elements[13])>1e-4;
        if(hidden===t.hidden&&!moved&&!t.moved)continue;
        m.copy(t.m);m.elements[13]=y;
        if(hidden)m.makeScale(0,0,0);
        t.hidden=hidden;t.moved=moved;t.g.setMatrixAt(t.i,m);dirty.add(t.g);
      }
      for(const g of dirty){g.instanceMatrix.needsUpdate=true;g.boundingSphere=null;}
      if(!mesh&&!planted.size){replant=false;return;}
      if(!mesh){
        mesh=new THREE.InstancedMesh(grassMeshes.geo,grassMeshes.mat,CAP);
        mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
      }
      let n=0;
      for(const {i,j,x,z} of planted.values()){
        if(land.ponds?.near(x,z)||paved(x,z))continue;
        const w=.85+.8*hash(i,j,4);
        mesh.setMatrixAt(n,m.compose(p.set(x,land.surfaceY(x,z)-.027,z),q.setFromAxisAngle(up,hash(i,j,5)*6.283),s.set(w,w*(.75+.5*hash(i,j,6)),w)));
        mesh.setColorAt(n,c.setHex(tints[Math.floor(hash(i,j,7)*tints.length)]));
        n++;
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      replant=false;
    },
    count:()=>({all:list?.length||0,cut:list?.filter(t=>t.hidden).length||0,planted:planted.size})
  };
})();

// Use the material values of the rendered triangles, including their
// corners. Random circles in the foothills can miss a narrow exposed band.
function fillRockEdge(block){
  const rand=seeded(92773), candidates=[];
  for(const mesh of land.tiles.concat(land.ranges)){
    const {landKind:k,position:p}=mesh.geometry.attributes;
    for(let i=0;i<k.count;i+=3){
      const a=k.getX(i),b=k.getX(i+1),c=k.getX(i+2);
      if(Math.min(a,b,c)<4.5 || Math.max(a,b,c)>5)continue;
      const cover=(a+b+c)/1.5-9;
      if(cover<.09 || cover>.92)continue;
      const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3;
      const z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
      if(mountainDensity(x,z)<.38 || z>SHORE_Z-32 || roadDist(x,z)<16 || railDist(x,z)<14 ||
        mineSpots.some(m=>Math.hypot(m.x-x,m.z-z)<37) ||
        Math.hypot(x-lookoutSpot[0],z-lookoutSpot[1]+18)<26)continue;
      candidates.push({x,z,cover,priority:rand()-.48*Math.abs(.46-cover)});
    }
  }
  candidates.sort((a,b)=>b.priority-a.priority);
  for(const {x,z,cover} of candidates){
    const gap=8+rand()*7;
    if(screeRoots.some(o=>(o.x-x)**2+(o.z-z)**2<gap*gap))continue;
    const slope=slopeAt(x,z), down=Math.atan2(-slope.z,-slope.x);
    const size=.95+cover*.78+rand()**2*2.15;
    screeRoots.push({x,z,size});
    block(x,z,size,size*(.81+rand()*.72),size*.84,1.57-down);
    // A few fractured slabs along the contour and a diminishing fan below.
    for(const side of [-1,1]){
      const w=size*(.36+.43*rand()), a=down+side*(1.15+.71*rand());
      block(x+Math.cos(a)*size*1.24,z+Math.sin(a)*size*1.24,w,w*(.75+rand()),w*.88,-a);
    }
    const chips=3+Math.floor(rand()*5);
    for(let j=0;j<chips;j++){
      const t=(j+rand())/chips, d=size*.88+t*(3.2+size), a=down+(rand()-.5)*2.7;
      const w=.17+size*(.13+.39*rand())*(1-.84*t);
      block(x+Math.cos(a)*d,z+Math.sin(a)*d,w,w*(.67+rand()*.68),w*.82,-a);
    }
  }
}

// Fill gaps in the existing skyline with staggered groups of buttresses.
// Sample several spots within a sector, favouring a crest or a steep face.
function fillRidges(block,centres,formation){
  const rand=seeded(79645), roll=(lo,hi)=>lo+rand()*(hi-lo);
  for(const north of [true,false]){
    for(let depth=132;depth<726;depth+=depth<290?71:110){
      const spacing=depth<290?74:108;
      for(let u=HILL-depth;u<(north?PLAINS.x1:SHORE_Z-63);u+=spacing){
        let site, best=-Infinity;
        for(let sample=0;sample<9;sample++){
          const v=u+roll(-.42,.42)*spacing, d=depth+roll(-.34,.34)*spacing;
          const x=north?v:HILL-d,z=north?HILL-d:v;
          if(x>PLAINS.x1-20 || z>SHORE_Z-50 || mountainDensity(x,z)<.6 ||
             roadDist(x,z)<47 || railDist(x,z)<48 || (d<240 && rockAt(x,z)<1.03))continue;
          const y=land.surfaceY(x,z);
          if(y<9 || centres.some(q=>(x-q.x)**2+(z-q.z)**2<(spacing*.61)**2)) continue;
          const score=y*.36+Math.abs(land.surfaceY(x+9,z)-land.surfaceY(x-9,z))*.45+rand()*8;
          if(score>best){best=score;site={x,z};}
        }
        if(!site)continue;
        centres.push(site);
        const {x,z}=site, angle=(north?0:Math.PI*.5)+roll(-.65,.65);
        const size=depth<200?roll(4.5,8.3):roll(6.8,13.4);
        formation(x,z,size);
        const cs=Math.cos(angle), sn=Math.sin(angle);
        const n=5+Math.floor(rand()*5);
        for(let j=0;j<n;j++){
          const f=j/(n-1), side=roll(-.76,.76)*size, along=(f-.5)*size*n*.93;
          const px=x+cs*along-sn*side, pz=z+sn*along+cs*side;
          if(mountainDensity(px,pz)<.24 || railDist(px,pz)<32 || roadDist(px,pz)<32 ||
            (hillDepth(px,pz)<230 && rockAt(px,pz)<.86))continue;
          const w=size*roll(.76,1.22)*(.62+.51*Math.sin(f*Math.PI));
          block(px,pz,w,w*roll(1.13,2.07),w*roll(.72,1.11),-angle+roll(-.25,.25));
          for(let k=0;k<2;k++){
            const a=roll(0,6.283),r=w*roll(.32,.74);
            block(px+w*Math.cos(a),pz+w*Math.sin(a),r,r*roll(.86,1.55),r*.89,-a);
          }
        }
      }
    }
  }
}

// Scenery beyond the tree line. Unequal lengths of broken ledge follow
// individual spurs, separated by open saddles and long slopes of bare rock.
const crags=[];
let cragMat;   // the cliffs' stone, for outcrops added in the World Builder
// Set one bedrock block (foothillRock(v, true)) into the ground at (x, z) and return its matrix. Its foot reaches below the
// lowest ground under it, however steep. crest: a height for its top to reach, tipped toward the valley.
function plantBedrock(x,z,w,h,d,yaw,v,crest=null){
  const m=new THREE.Object3D();
  const base=Math.min(land.surfaceY(x,z),land.surfaceY(x+w*.48,z),land.surfaceY(x-w*.48,z),
    land.surfaceY(x,z+d*.48),land.surfaceY(x,z-d*.48));
  // Fit each rotated foundation beneath the lowest terrain triangle
  // under it. Stretch down on steep slopes, keeping the crest in place.
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  const rx=1.36*w*c+1.1*d*s, rz=1.36*w*s+1.1*d*c;
  let low=land.surfaceFloor(x,z,rx,rz)-.08;
  // Tip the bedding planes toward the valley. The uphill edge disappears
  // into the bank while a short, fractured lip stays exposed downhill.
  let gx=0,gz=0;
  if(crest!==null){
    gx=.46*clamp((land.surfaceY(x+rx,z)-land.surfaceY(x-rx,z))/(2*rx),-1,1);
    gz=.46*clamp((land.surfaceY(x,z+rz)-land.surfaceY(x,z-rz))/(2*rz),-1,1);
    low-=Math.abs(gx)*rx+Math.abs(gz)*rz;
  }
  const peak=[.83,1.29,1.05,1.5,.74,1.21][v];
  if(crest!==null)h=Math.max(2,(crest-base)/(peak-.16));
  const level=base-h*.16;
  const stretch=Math.max(0,(level-h-low)/(1+peak));
  m.position.set(x,level-peak*stretch,z);
  m.rotation.set(0,yaw,0);m.scale.set(w,h+stretch,d);m.updateMatrix();
  if(crest!==null){
    const e=m.matrix.elements;
    e[1]=gx*e[0]+gz*e[2];
    e[9]=gx*e[8]+gz*e[10];
  }
  return m.matrix;
}
// An outcrop from the World Builder: a run of ledges along its own x axis with rubble at their feet, every block planted
// separately like the cliffs above. key changes when the ground under it (or its place) does; geometry is made on demand.
function mapOutcrop({x=0,z=0,yaw=0,seed:sd}){
  const rnd=seeded(sd*7907+13), roll=(a,b)=>a+rnd()*(b-a);
  const turn=yaw*Math.PI/180, cs=Math.cos(turn), sn=Math.sin(turn), size=roll(3.4,6.6), n=3+Math.floor(rnd()*4);
  const home=new THREE.Matrix4().makeRotationY(turn).setPosition(x,land.surfaceY(x,z),z).invert();
  const blocks=[];
  const add=(u,f,w,h,d,a)=>{
    const wx=x+u*cs+f*sn, wz=z-u*sn+f*cs, v=Math.floor(rnd()*6);
    blocks.push({v,m:plantBedrock(wx,wz,w,h,d,turn+a,v).premultiply(home),
      color:stoneColour(wx,wz).multiplyScalar(.96+.08*rnd())});
  };
  for(let i=0;i<n;i++){
    const w=i?size*roll(.42,.82):size, u=i?(i%2?1:-1)*size*(.2+.78*Math.ceil(i/2)):0, f=i?size*roll(-.42,.42):0;
    // taller on a slope, where its uphill side is buried
    const px=x+u*cs+f*sn, pz=z-u*sn+f*cs, steep=Math.hypot(land.surfaceY(px+w,pz)-land.surfaceY(px-w,pz),land.surfaceY(px,pz+w)-land.surfaceY(px,pz-w))/(2*w);
    add(u,f,w,w*(roll(.8,1.6)+.45*Math.min(1.2,steep)),w*roll(.68,.95),roll(-.3,.3));
    for(let k=0;k<2;k++){
      const a=roll(0,6.283), s=w*roll(.14,.36);
      add(u+w*1.15*Math.cos(a),f+w*1.05*Math.sin(a),s,s*roll(.56,1.1),s*.85,a);
    }
  }
  return {key:[x,z,...blocks.flatMap(b=>b.m.elements.map(e=>e.toFixed(2)))].join(),get geometry(){
    return bake(blocks.map(b=>({geo:shape('bedrock'+b.v,()=>foothillRock(b.v,true)),m:b.m,color:b.color,plain:true})));
  }};
}
function buildCrags(){
  const rand=seeded(54376), roll=(a,b)=>a+rand()*(b-a);
  const groups=new Map();

  // Thin whole formations, keeping the broken slabs and their rubble together.
  // Keep the layout RNG advancing identically for the remaining groups.
  const retained=[], variation=seeded(32611);
  let bank=1;
  function region(x,z){
    if(x<HILL+48 && z<HILL+48)return .21;
    return z<x ? .45 : .94;
  }
  function formation(x,z,size){
    const keep=region(x,z);
    const crowded=retained.some(q=>(q.x-x)**2+(q.z-z)**2<((q.size+size)*(keep<.5?3.1:2.05))**2);
    bank=variation()<keep && !crowded ? .63+.37*Math.sqrt(keep) : 0;
    if(bank)retained.push({x,z,size});
  }
  function block(x,z,w,h,d,yaw,crest=null){
    if(bank===0){rand();rand();rand();rand();return;}
    const scale=bank===null ? (.46+.42*region(x,z)) : bank;
    w*=scale;h*=scale*scale;d*=scale;
    const v=Math.floor(rand()*6), id=v+':'+Math.floor(x/330)+':'+Math.floor(z/330);
    if(!groups.has(id))groups.set(id,{v,blocks:[]});
    rand();rand(); // retain the existing positions of the other formations
    groups.get(id).blocks.push([plantBedrock(x,z,w,h,d,yaw,v,crest),stoneColour(x,z).multiplyScalar(.96+.08*rand())]);
  }
  const centres=[];
  for(let i=0;i<235;i++){
    const north=rand()<.41, far=i%3===0, depth=far?roll(245,665):roll(85,233);
    const x=north?roll(HILL-depth,PLAINS.x1):HILL-depth;
    const z=north?HILL-depth:roll(HILL-depth,SHORE_Z-38);
    const y=land.surfaceY(x,z);
    if(mountainDensity(x,z)<.2||rand()>mountainDensity(x,z)||y<4||roadDist(x,z)<42||railDist(x,z)<45||(!far&&rockAt(x,z)<.85))continue;
    centres.push({x,z});
    const angle=(north?0:Math.PI*.5)+roll(-.67,.67), cs=Math.cos(angle),sn=Math.sin(angle);
    const size=far?roll(6,14):roll(1.8,5.1), count=3+Math.floor(rand()*6);
    formation(x,z,size);
    for(let j=0;j<count;j++){
      const offset=(j-(count-1)/2)*size*1.12, side=roll(-.45,.45)*size;
      const px=x+offset*cs-side*sn,pz=z+offset*sn+side*cs;
      if(mountainDensity(px,pz)<.15||railDist(px,pz)<size*2+8||roadDist(px,pz)<size*2+10||
         (!far&&(rockAt(px,pz)<.74||mineSpots.some(o=>Math.hypot(o.x-px,o.z-pz)<34))))continue;
      const w=size*roll(.73,1.33);
      block(px,pz,w,w*roll(.94,2.25),w*.82,-angle+roll(-.28,.28));
      for(let k=0;k<3;k++){
        const a=roll(0,6.283),s=w*roll(.14,.56);
        block(px+w*1.1*Math.sin(a),pz+w*1.1*Math.cos(a),s,s*roll(.56,1.18),s*.85,a);
      }
    }
  }
  bank=null;
  scatterScree(block);
  fillRockEdge(block);
  fillRidges(block,centres,formation);
  // Low shelves follow the lower flank. Taper each end into the slope
  // and expose soil between ledges, leaving the summit to the terrain.
  bank=1;
  for(const [cx,cz,width,rise] of [[-65,-451,39,8],[43,-456,46,13],
      [89,-481,32,6],[153,-450,29,9],[217,-464,49,10]]){
    for(let u=-width;u<=width;u+=roll(9,15)){
      const x=cx+u,z=cz+u*.19+roll(-6,6);
      const strength=.18+.82*(1-(u/width)**2);
      const y=land.surfaceY(x,z),w=roll(7,12);
      const seam=.66+.34*Math.sin(x*.17+z*.08);
      const lip=rise*strength*seam*roll(.8,1.14);
      const top=Math.min(y+lip,land.surfaceY(x,z-10)+2);
      block(x,z,w,1,w*roll(.64,.96),roll(-.42,.16),top);
      const foot=land.surfaceY(x,z+w);
      block(x+roll(-4,4),z+w,w*.66,1,w*.59,roll(-.5,.12),foot+Math.min(w,lip+2)*roll(.39,.69));
    }
  }
  // Instance colours come from the terrain itself. Ignore the dark baked
  // mine-rock bands and soften the lighting on the nearly vertical sides.
  const mat=new THREE.MeshLambertMaterial();
  cragMat=new THREE.MeshLambertMaterial({vertexColors:true});   // (one mesh an outcrop, not instanced)
  mat.userData.outcrop=cragMat.userData.outcrop=true;
  land.mats.push(mat,cragMat);
  mat.onBeforeCompile=cragMat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        objectNormal.y+=.36*length(objectNormal.xz);
      #else   // (baked blocks: their normals already have the blocks' height in them)
        objectNormal.y+=.2*length(objectNormal.xz);
      #endif`);
    sh.vertexShader='varying vec2 vDrift;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vDrift=(instanceMatrix*vec4(position,1.)).xz;
      #else
        vDrift=(modelMatrix*vec4(position,1.)).xz;
      #endif`);
    sh.fragmentShader='varying vec2 vDrift;\n'+sh.fragmentShader;
    mountainFog(sh);
  };
  for(const {v,blocks} of groups.values()){
    const geo=shape('bedrock'+v,()=>foothillRock(v,true));
    const mesh=new THREE.InstancedMesh(BASE[geo],mat,blocks.length);
    blocks.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c);});
    crags.push(mesh);
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  }
}

const lookoutSpot = [0,0];
// Select an existing opening, favouring pines around the clearing and a
// clear approach from the south. Keep world generation independent of it.
function placeLookout() {
  const woods=things.filter(g=>g.userData.type==='pine' && g.position.z<HILL+5);
  const nearby=placed.filter(o=>o.z<HILL+o.r+10);
  let best=-Infinity, site;
  for(let z=HILL-18;z>=HILL-66;z-=4) for(let x=-230;x<=230;x+=5){
    if(roadDist(x,z)<ROAD_HALF+9 || railDist(x,z)<11 || rockAt(x,z)>.72) continue;
    if(nearby.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+5.2)**2)) continue;
    const heights=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>heightAt(x+a*2.83,z+b*2.83));
    const relief=Math.max(...heights)-Math.min(...heights);
    let score=-relief*5-Math.abs(x)*.007;
    for(const {position:p} of woods){
      if(Math.abs(p.x-x)<4 && p.z>z && p.z<z+21) score-=5;
      else if((p.x-x)**2+(p.z-z)**2<25**2) score++;
    }
    if(score>best){ best=score; site={x,z,heights}; }
  }
  if(!site) return;
  const {x,z,heights}=site, y=Math.max(...heights,heightAt(x,z));
  buildTall('lookout',x,z,0,{y,feet:heights.map(h=>h-y),decay:.12});
  lookoutSpot[0]=x; lookoutSpot[1]=z+18;
}
let planting=false;
function buildWorld() {
  Object.assign(LOOKS, WORLD_LOOKS);   // the same looks every time the world is rebuilt
  for(const stand of stands){scene.remove(stand);stand.dispose();}
  stands.length=0;
  planting=true;
  things.length = placed.length = barnSpots.length = chimneys.length = 0;
  building = true;   // (things placed on the road are slid off it: offRoad)
  seed = WORLD_SEED; area = PLAINS; centre = { x: 0, z: 0 };
  settlePlains();
  populatePlains();
  // the south tile: the same kinds of things, laid out from its own seed; it starts where the north tile's things stop
  seed = SOUTH_SEED; area = { ...PLAINS, z0: LIMIT + 5 }; centre = { x: 0, z: TILE * 0.9 };
  populatePlains();
  // the strip along the east edge (the map 25% wider): the same kinds of things at the same density, north and
  // south halves, from its own seed
  seed = EAST_SEED; DENSITY = EAST_EXTRA / TILE;
  for (const cz of [0, TILE * 0.9]) {
    area = { ...PLAINS, x0: LIMIT + 5, ...(cz ? { z0: LIMIT + 5 } : { z1: LIMIT + 5 }) };
    centre = { x: (LIMIT + 5 + PLAINS.x1) / 2, z: cz };
    populatePlains();
  }
  DENSITY = 1; area = PLAINS;
  seed = SOUTH_SEED + 1;
  populateEdges();
  land.setDrifts(mineSpots);
  northWoods();
  upperWoods();
  moreWoods();
  clearRailway();
  buildTrain();   // (after everything else, from its own numbers)
  gasStation();   // (from its own numbers too)
  area = PLAINS; centre = { x: 0, z: 0 };
  building = false;
  // Use a separate seed after world placement so adding ribs cannot move the farms.
  const savedSeed=seed;
  seed=69133;
  for(const skull of things.filter(g=>g.userData.type==='skull')){
    if(rand()>.46)continue;
    const {x,z}=skull.position;
    for(let k=0;k<8;k++){
      const a=rand()*Math.PI*2,d=rr(1.62,2.46),rx=x+Math.cos(a)*d,rz=z+Math.sin(a)*d;
      if(roadDist(rx,rz)<ROAD_HALF+1 || railDist(rx,rz)<3.5 || placed.some(o=>Math.hypot(rx-o.x,rz-o.z)<o.r+.94))continue;
      spawn('ribs',rx,rz,-a+rr(-.41,.41));
      break;
    }
  }
  // Keep even the outer edge of the patrol clear of the starting funnel.
  let den = {x:18, z:0};
  for (const radius of [18, 22, 26]) {
    let found=false;
    for (let i=0;i<32;i++) {
      const angle=Math.ceil(i/2)*(i%2 ? -1 : 1)*Math.PI/16;
      const x=radius*Math.cos(angle), z=radius*Math.sin(angle);
      if (!free(x,z,5,0) || roadDist(x,z)<ROAD_HALF+5 || railDist(x,z)<7) continue;
      den={x,z};
      found=true;
      break;
    }
    if (found) break;
  }
  const coyote=spawn('coyote',den.x+4,den.z,Math.PI/2);
  coyote.userData.home=den;
  placeLookout();
  placeWildlifeAndSigns();
  dressForest();
  populateCoyotes(coyote);
  planting=false;
  seed=savedSeed;
  D.finalize();
  prepareBirds();
  things.forEach((g,i)=>{g.userData.mapId="t"+i+":"+g.userData.type;g.userData.grewAt=[g.position.x,g.position.z];});
  placeRoughneck();
}

// The old gas station by the highway (gasstation.js has the models and the layout): the store facing the road, the
// pumps under their canopy in front of it, the ice freezer against one side, old tires stacked and leaning against
// the other, the tall GAS sign to the south-west. Laid out from its own numbers; anything already standing on the
// pull-off is taken away first.
const GAS_TIRES = [   // [out from the store's side, along it, height]: two stacks against the wall (two more lean beside them)
  [.855,-.68,0], [.855,-.68,.36], [.855,-.68,.72], [.855,.68,0], [.855,.68,.36],
];
function gasStation() {
  const keep = seed;
  seed = 60607;
  const S = GAS.SITE, at = (u, v) => S.at(u, v), wasBuilding = building;
  building = false;   // (placed exactly: nothing here is on the road)
  for (let i = things.length - 1; i >= 0; i--) {
    const g = things[i];
    if (GAS.onApron(g.position.x, g.position.z, 1)) { dropMesh(g); things.splice(i, 1); }
  }
  GAS.TRUCK_BAYS.forEach(([u,v],variant) => spawn('semi', ...at(u,v), S.ry - Math.PI/2 - .073, {variant,y:.036}));
  spawn('gasstore', ...at(...S.store), S.ry, { decay: 0.45 });
  spawn('gascanopy', ...at(...S.canopy), S.ry, { decay: 0.45 });
  spawn('gassign', ...at(...S.sign), S.along, { decay: 0.4 });
  for (const x of GAS.CANOPY.pumps) spawn('gaspump', ...at(x, S.canopy[1]), S.ry, { y: GAS.CANOPY.island[1] });
  // the freezer, its back against the store's north-east side, its doors facing away from the wall
  const side = GAS.STORE.hw + 0.06;
  spawn('icebox', ...at(-(side + 0.4), S.store[1] - 1.2), S.along + Math.PI, { y: 0.03 });
  // the tires against the south-west side
  for (const [du, dv, y] of GAS_TIRES) spawn('tire', ...at(side + du, S.store[1] + dv), rand() * 6.3, { y: 0.03 + y });
  for (const dv of [-2.02, 2.02]) spawn('tire', ...at(side + .192, S.store[1] + dv), S.along + Math.PI / 2, { y: .579, rz: Math.PI / 2 - .34 });
  building = wasBuilding;
  seed = keep;
}

// nothing is left standing or lying on the railway, nor small things on the roads (cars and trailers may stand by them)
function clearRailway() {
  for (let i = things.length - 1; i >= 0; i--) {
    const g = things[i];
    const u = g.userData;
    if (u.train || u.type==='orecart' || (railDist(g.position.x, g.position.z) > 2.4 + u.r && (u.large || roadDist(g.position.x, g.position.z) > ROAD_HALF + u.r))) continue;
    scene.remove(g); things.splice(i, 1);
  }
}
// ---------- The train: a diesel locomotive pulling seven open-top freight cars of coal and grain ----------
// It comes out of one tunnel, runs the length of the line and goes into the other; a while later it comes back the
// other way. Nothing breaks it: thrown things bounce off. From EF1 the storm sucks the coal and grain out of the cars
// as it passes over them (CARGO each); from EF4 it can carry off the cars and the engine themselves, which derails
// the rest of the train where it stands.
const TRAIN_SPEED = 9, TRAIN_GAP = 1.2, TRAIN_WAIT = 25;   // m/s; metres between cars; seconds between runs
const CAR_COLOURS = [0x63594d, 0xb19e7d, 0x774a36, 0x948c77, 0x514c43, 0xa68a64, 0x665448];   // faded greens, faded reds, rust
const CARGO = 12, CARGO_LVL = 2, CARGO_EVERY = 0.3;   // loads in a car; EF1; seconds between loads sucked out
const MOOSE = mooseTexture();
let train = null;
// the moose herald on both sides of a freight car, nearer the front, facing forward
function addMoose(g) {
  const m = new THREE.MeshLambertMaterial({ map: MOOSE, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const z of [1.619, -1.619]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), m);
    d.position.set(3.18, 2.65, z);
    if (z < 0) d.rotation.y = Math.PI; else d.scale.x = -1;
    g.add(d);
  }
}
function cargoParts(kind){
  const grain=kind==='grain',p=[],rnd=seeded(grain?772:771);
  // Inner faces are at x ±5.259 and z ±1.338. Leave room under the rolled lips.
  if(grain){
    p.push(P('box',0x947549,0,.875,0,10.22,1.75,2.41));
    for(let row=0;row<4;row++){
      const n=row%2?12:13;
      for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*.786,z=(row-1.5)*.61;
        p.push(P(freightShape(true,i%3),[0xb29462,0xc5aa7b,0xa98c5c][Math.floor(rnd()*3)],
          x,1.727,z,.786,.482+rnd()*.05,.623,0,(i%2?Math.PI:0)+(rnd()-.5)*.041));
      }
    }
  }else{
    const height=(x,z)=>1.585+.47*(1-(x/5.2)**4)*(1-(z/1.28)**2);
    p.push(P(shape('coalBed',()=>{
      const b=new Builder(),point=(i,j)=>{
        const x=i*.515,z=j*.315;
        return new THREE.Vector3(x,height(x,z),z);
      };
      for(let i=-10;i<10;i++)for(let j=-4;j<4;j++)
        b.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),.7+((i*j+80)%7)*.07);
      return b.geometry();
    }),0x272628,0,0,0,1,1,1));
    p.push(P('box',0x29282a,0,.792,0,10.3,1.584,2.52));
    for(let i=-9;i<=9;i++)for(let j=-2;j<=2;j++){
      const x=i*.535+(rnd()-.5)*.083,z=j*.48+(rnd()-.5)*.051;
      p.push(P(freightShape(false,(i+j+12)%3),rnd()<.4?0x373638:0x2a292b,x,height(x,z)-.186,z,.633,.307+rnd()*.17,.52,0,rnd()*.82-.41));
    }
  }
  return p;
}
function addCargo(g, kind) {
  const heap = new THREE.Mesh(bake(cargoParts(kind)), objMat);
  heap.position.y = 1.62;   // on the car's floor
  heap.castShadow = true;
  g.add(heap);
  Object.assign(g.userData, { cargo: CARGO, cargoKind: kind, heap });
}
function buildTrain() {
  train = null;
  if (!RAIL.len) return;
  const cars = [];
  let back = 0;
  for (const [type, colour, k] of [['locomotive'], ...CAR_COLOURS.map((c, i) => ['freightcar', c, i])]) {
    const g = spawn(type, 0, 0, 0, { colour, grain: k%2===1 });
    const u = g.userData;
    u.train = true;
    g.receiveShadow = false;   // (its long flat sides flicker with shadow speckle otherwise)
    u.len = type === 'locomotive' ? 12.5 : 11;
    u.off = back + u.len / 2;
    back += u.len + TRAIN_GAP;
    if (type === 'freightcar') { addMoose(g); addCargo(g, k % 2 ? 'grain' : 'coal'); }
    cars.push(g);
  }
  // under way part of the way down the line, heading south, so there's a train to see from the start
  train = { cars, len: back - TRAIN_GAP, dir: 1, pos: RAIL.len * 0.3, wait: 0, puffT: 0, off: false };
  updateTrain(0);
  crossing.angle=1; crossing.warning=0; signal(crossing,train,0,()=>true);
}
// The storm over a freight car, EF1 and up: its coal or grain is sucked out a load at a time, up into the swirl
// (and so into the pickup list, the makeup and the Fling ammo).
function drawCargo(g, t) {
  const u = g.userData;
  if (!u.cargo || st.lvl < CARGO_LVL || t - (u.cargoAt || 0) < CARGO_EVERY) return;
  u.cargoAt = t;
  u.cargo--;
  g.updateMatrixWorld();
  gather(u.cargoKind, new THREE.Vector3(rr(-4, 4), 1.62+2.16*u.heap.scale.y, rr(-0.8, 0.8)).applyMatrix4(g.matrixWorld));
  u.heap.scale.y = Math.max(0.02, u.cargo / CARGO);
  u.heap.visible = u.cargo > 0;
}
function derail() {
  train.off = true;
  for (const g of train.cars) {
    if (!things.includes(g)) continue;
    const u = g.userData, k = g === train.cars[0] ? 1.6 : 1;
    u.rx = (rand() < 0.5 ? -1 : 1) * rr(0.05, 0.13) * k;
    g.rotation.x = u.rx;
    g.rotation.y += rr(-0.1, 0.1) * k;
    g.position.x += rr(-0.6, 0.6); g.position.z += rr(-0.6, 0.6);
    g.visible = true;
  }
  if (started) wrecked('TRAIN DERAILED!');
}
const _ra = {}, _rb = {}, _stack = new THREE.Vector3();
const trainPuffs = [];
function updateTrain(dt) {
  const T = train;
  if (!T) return;
  updatePuffs(dt);
  if (T.off) return;
  // a car (or the engine) carried off: the rest stop dead
  if (T.cars.some((g) => !things.includes(g))) { derail(); return; }
  if (T.wait > 0) { T.wait -= dt; return; }
  T.pos += TRAIN_SPEED * dt;   // where the front of the train is, from the end it set out from
  if (T.pos > RAIL.len + T.len + RAIL.depth + 6) { T.pos = -RAIL.depth; T.dir = -T.dir; T.wait = TRAIN_WAIT; }   // gone in: back the other way later
  for (const g of T.cars) {
    const u = g.userData, s0 = T.pos - u.off, s = T.dir > 0 ? s0 : RAIL.len - s0, half = u.len / 2 - 1.5;
    g.visible = s > -RAIL.depth - u.len && s < RAIL.len + RAIL.depth + u.len;   // out of sight inside a tunnel
    // sat on its two trucks, so it turns with the line
    railAt(s + T.dir * half, _ra); railAt(s - T.dir * half, _rb);
    g.position.set((_ra.x + _rb.x) / 2, u.y0, (_ra.z + _rb.z) / 2);
    g.rotation.set(0,Math.atan2(-(_ra.z - _rb.z), _ra.x - _rb.x),0);
    rollTrain(u.pivots,s0);
    // The two trucks hit rail joints in succession. The body settles between hits.
    const bump=d=>Math.exp(-4*(1-Math.cos(d*Math.PI/6)));
    const lead=bump(s0+3.38), trail=bump(s0-3.38);
    g.position.y+=.026*(lead+trail);
    g.rotateZ(.004*(lead-trail));
    g.rotateX(.009*Math.sin(s0*.85+u.off*.14));

  }
  // smoke from the stack while the engine is out in the open
  const loco = T.cars[0];
  T.puffT -= dt;
  if (T.pos > 6 && T.pos < RAIL.len && T.puffT <= 0) {
    T.puffT = .16;
    let p = trainPuffs.find((q) => q.userData.t >= 3);
    if (!p && trainPuffs.length < 18) {
      p = new THREE.Mesh(BASE.ico, new THREE.MeshLambertMaterial({ color: 0x8a8680, transparent: true, opacity: 0, depthWrite: false, flatShading: true }));
      p.userData.t = 3; scene.add(p); trainPuffs.push(p);
    }
    if (p) {
      loco.localToWorld(_stack.set(.12, 4.52, 0));
      p.position.copy(_stack);
      p.userData.t = 0; p.visible = true;
      p.userData.v = new THREE.Vector3(rr(-0.3, 0.3), 2.2, rr(-0.3, 0.3));
    }
  }
}
function updatePuffs(dt) {
  for (const p of trainPuffs) {
    if (p.userData.t >= 3) continue;
    const t = (p.userData.t += dt);
    p.position.addScaledVector(p.userData.v, dt);
    p.scale.setScalar(0.23 * (1 + t * 1.95));
    p.material.opacity = 0.31 * (1 - t / 3);
    if (t >= 3) p.visible = false;
  }
}
// ---------- Paddocks: three big fenced rectangles a third of the way round the map from each other, 10 longhorns in each ----------
// Reserve a neighboring barn site for every herd before placing the other farms.
const PADDOCKS = 3, HERD = 10, PEN_HW = 20.8, PEN_HD = 12.8;   // half width and half depth, metres
const CLEARABLE = new Set(['tumbleweed', 'debris', 'bone', 'ribs', 'skull', 'deerskull', 'crate', 'wheel', 'hay']);
const pens = [];
function buildPaddocks() {
  pens.length = 0;
  const prng = seeded(90121), prr = (a, b) => a + prng() * (b - a);
  const reach = Math.hypot(PEN_HW, PEN_HD), a0 = prng() * Math.PI * 2;
  for (let k = 0; k < PADDOCKS; k++) {
    for (let tries = 0; tries < 400; tries++) {
      const a = a0 + k * Math.PI * 2 / PADDOCKS + prr(-0.35, 0.35), d = prr(120, 230);
      const x = Math.cos(a) * d, z = Math.sin(a) * d, ang = prng() * Math.PI;
      if (Math.abs(x) > LIMIT - reach - 6 || Math.abs(z) > LIMIT - reach - 6) continue;
      if (D.structures.some((S) => Math.hypot(S.center.x - x, S.center.z - z) < reach + S.radius + 4)) continue;
      if (things.some((g) => !CLEARABLE.has(g.userData.type) && Math.hypot(g.position.x - x, g.position.z - z) < reach + g.userData.r + 3)) continue;
      if (pens.some((p) => Math.hypot(p.x - x, p.z - z) < reach * 2 + 20)) continue;
      // Check the cattle enclosure and its associated farm as a pair.
      const ry=-ang+(prng()<.5?Math.PI:0);
      const farm={x:x+35*Math.sin(ry),z:z+35*Math.cos(ry),ry};
      if(!plotFits(x,z,reach) || !plotFits(farm.x,farm.z,32))continue;
      if(things.some(g=>g.userData.type==='mobilehome' && Math.hypot(g.position.x-farm.x,g.position.z-farm.z)<90))continue;
      if(pens.some(p=>Math.hypot(p.farm.x-farm.x,p.farm.z-farm.z)<106 ||
        Math.hypot(p.farm.x-x,p.farm.z-z)<65))continue;
      buildPen({ x, z, c: Math.cos(ang), s: Math.sin(ang), hw: PEN_HW, hd: PEN_HD, farm });
      break;
    }
  }
}
// Scatter loose parts around the trailer steps before general scenery.
function trailerJunk() {
  const keep = seed;
  seed = 60607;
  let n = 0;
  for (const g of things.filter((o) => o.userData.type === 'mobilehome')) {
    const own = o => o.x===g.position.x && o.z===g.position.z;
    const ry = g.rotation.y, c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx, lz) => [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c];
    const clear = (x, z, r) => hillDepth(x, z) <= 0 && seaDepth(x, z) <= 0 && x > -LIMIT + 4 && x < EAST_X - 4
      && placed.every((o) => own(o) || (o.x - x) ** 2 + (o.z - z) ** 2 >= (o.r + r + 0.6) ** 2);
    const put = (type, lx, lz, turn, opt = {}) => {
      const [x, z] = at(lx, lz);
      if (!opt.y && !clear(x, z, TYPES[type].r)) return null;
      return spawn(type, x, z, ry + turn, opt);
    };
    // the cinder blocks: two side by side by the steps, one stacked on them, and a couple more lying about
    const bx = rr(0.2, 0.9);
    put('cinderblock', bx, 3.1, rr(-0.1, 0.1));
    put('cinderblock', bx + 0.44, 3.1, rr(-0.1, 0.1));
    put('cinderblock', bx + 0.22, 3.1, rr(-0.3, 0.3), { y: 0.2 });
    for (let k = 0, extra = 1 + Math.floor(rand() * 3); k < extra; k++) put('cinderblock', rr(-4.5, 4.5), rr(2.8, 4.2), rand() * Math.PI);
    if (rand() < 0.6) put('engine', rr(-4.2, -3), rr(3.2, 4), rand() * Math.PI);
    // half get a junk car, parked along the yard (or round the back if the front is taken)
    if (n % 2 === 0 && !put('junkcar', -2.6, 7, rr(-0.25, 0.25))) put('junkcar', -2, -7, rr(-0.25, 0.25));
    n++;
  }
  seed = keep;
}
// The northern edge: an evergreen wood along the foot of the mountains, thick on the slope and thinning out onto
// the plain, with two more log cabins (and their woodpiles) in among the trees. From its own random numbers.
function northWoods() {
  const keep = seed, keepArea = area;
  seed = 41011;
  area = { x0: -2000, x1: PLAINS.x1 - 6, z0: -2000, z1: PLAINS.z0 + 40 };
  const x = () => rr(HILL - 10, PLAINS.x1 - 12);
  const shacks = D.structures.filter((S) => S.name === 'cabin' || S.name === 'mine');
  for (let i = 0, tries = 0; i < 2 && tries < 600; tries++) {   // the cabins first, so the trees keep clear of them
    const cx = x(), cz = HILL - rr(2, 12);
    if (!onHill(cx, cz, 0.5, 14, 0.35) || !free(cx, cz, 5, 6)) continue;
    if (shacks.some((S) => Math.hypot(S.origin.x - cx, S.origin.z - cz) < 80)) continue;
    const ry = rr(-0.3, 0.3); rr(0.15, 0.6);
    spawn('cabin', cx, cz, ry, { decay: 0, smoke: true });   // lived in: kept up, a fire going
    shacks.push({ origin: { x: cx, z: cz } });
    i++;
  }
  for (let i = 0, tries = 0; i < 120 && tries < 4000; tries++) {   // up the slope
    const px = x(), pz = HILL - rr(0, 40);
    if (!onHill(px, pz, 0, 42, 1.4) || !free(px, pz, 1.4, 2.5)) continue;
    spawn('pine', px, pz); i++;
  }
  for (let i = 0, tries = 0; i < 45 && tries < 2000; tries++) {   // straggling out onto the plain, fewer the further out
    const px = x(), pz = HILL + 15 * rand() ** 1.6 * 2;
    if (hillDepth(px, pz) > 1 || !free(px, pz, 1.4, 4)) continue;
    spawn('pine', px, pz); i++;
  }
  seed = keep; area = keepArea;
}
// Pines up the grassy valleys between the spurs, beyond the old foothill band, where the storm can now go: in loose
// stands (a few trees round each of a scattering of spots), never on the rock. From their own numbers, last of the
// scenery, so everything else stays where it was.
function upperWoods() {
  const keep = seed, keepArea = area;
  seed = 52711;
  area = { x0: -2000, x1: PLAINS.x1 - 6, z0: -2000, z1: SHORE_Z - 30 };
  const grass = (x, z, lo) => { const s = hillDepth(x, z); return s > lo && s < HILL_MAX - 10 && rockAt(x, z) < 0.85 && z < SHORE_Z - 30 && x < PLAINS.x1 - 10; };
  for (let stand = 0, tries = 0; stand < 60 && tries < 6000; tries++) {
    const cx = rr(BOUNDS.x0 - HILL_MAX, PLAINS.x1 - 10), cz = rr(BOUNDS.z0 - HILL_MAX, SHORE_Z - 30);
    if (!grass(cx, cz, 36)) continue;
    const n = 2 + Math.floor(rand() * 4);
    for (let k = 0, kt = 0; k < n && kt < 30; kt++) {
      const a = rand() * Math.PI * 2, d = rr(0, 14), px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
      if (!grass(px, pz, 30) || !free(px, pz, 1.4, 2.5)) continue;
      spawn('pine', px, pz); k++;
    }
    stand++;
  }
  seed = keep; area = keepArea;
}
// Twice as many pines again over the whole grassy foothill band (so three times the trees there), in loose stands
// like the rest: counted from the ones already up there, from their own numbers, so everything else stays put.
function moreWoods() {
  const keep = seed, keepArea = area;
  seed = 77213;
  area = { x0: -2000, x1: PLAINS.x1 - 6, z0: -2000, z1: SHORE_Z - 30 };
  const grass = (x, z) => { const s = hillDepth(x, z); return s > 0 && s < HILL_MAX - 10 && rockAt(x, z) < 0.85 && z < SHORE_Z - 30 && x < PLAINS.x1 - 10; };
  const want = 2 * things.filter((o) => o.userData.type === 'pine' && hillDepth(o.position.x, o.position.z) > 0).length;
  for (let n = 0, tries = 0; n < want && tries < 40000; tries++) {
    const cx = rr(BOUNDS.x0 - HILL_MAX, PLAINS.x1 - 10), cz = rr(BOUNDS.z0 - HILL_MAX, SHORE_Z - 30);
    if (!grass(cx, cz)) continue;
    for (let k = 0, kt = 0, m = 2 + Math.floor(rand() * 5); k < m && kt < 30 && n < want; kt++) {
      const a = rand() * Math.PI * 2, d = rr(0, 16), px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
      if (!grass(px, pz) || !free(px, pz, 1.4, 2.2)) continue;
      spawn('pine', px, pz); k++; n++;
    }
  }
  seed = keep; area = keepArea;
}
function buildFarmhouse(x, z, ry,hrng = seeded(1 + Math.floor(rand() * 2147483640)), decay = rand(), style = pick(FARM_STYLES)) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(_e.set(0, ry, 0)), ONE);
  D.add(STRUCT[style](hrng, decay), m, { gain: 15, name: 'farmhouse', style, decay, planks: HOUSE.planks, wreckAt: 0.6, origin: new THREE.Vector3(x, 0, z) });
  placed.push({ x, z, r: FARM_R });
}
const penToWorld = (P, lx, lz) => [P.x + lx * P.c - lz * P.s, P.z + lx * P.s + lz * P.c];
function buildPen(P) {
  pens.push(P);
  // clear the small stuff off the ground inside (and just outside) the fence
  for (let i = things.length - 1; i >= 0; i--) {
    const g = things[i], dx = g.position.x - P.x, dz = g.position.z - P.z;
    if (!CLEARABLE.has(g.userData.type)) continue;
    if (Math.abs(dx * P.c + dz * P.s) < P.hw + 2 && Math.abs(-dx * P.s + dz * P.c) < P.hd + 2) { scene.remove(g); g.geometry.dispose(); things.splice(i, 1); }
  }
  // the fence: barbed wire all the way round on posts about 3.2 m apart, every post standing
  const corners = [[-P.hw, -P.hd], [P.hw, -P.hd], [P.hw, P.hd], [-P.hw, P.hd]];
  const posts = [], q = new THREE.Quaternion(), v = new THREE.Vector3();
  let i = 0, span = 3.2;
  for (let side = 0; side < 4; side++) {
    const [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 4];
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 3.2);
    span = len / n;
    const [wax, waz] = penToWorld(P, ax, az), [wbx, wbz] = penToWorld(P, bx, bz), ang = Math.atan2(wbz - waz, wbx - wax);
    for (let j = 0; j < n; j++, i++) {
      const x = wax + Math.cos(ang) * span * j, z = waz + Math.sin(ang) * span * j;
      const m = new THREE.Matrix4().compose(v.set(x, 0, z), q.setFromEuler(_e.set(0, -ang, rr(-0.05, 0.05))), ONE);
      posts.push({ i, m, corner:j===0, wood: pick(WOOD), ys: [0.45, 0.8, 1.12].map((y) => y - rr(0, 0.05)) });
    }
  }
  posts[posts.length - 1].loop = 0;   // the last span closes the loop
  const defs = fencePosts(posts, span);
  for (const d of defs) if (d.sup) d.sup = d.sup.map((s) => (s === `p${i}` ? 'p0' : s));
  P.S = D.add(defs, null, { units: true, name: 'fence', unitType: 'post' }); P.open = false;   // (open: a post or wire gone, the herd goes free)
  placed.push({ x: P.x, z: P.z, r: Math.hypot(P.hw, P.hd), pen:P });
  // the herd, each standing somewhere inside, facing any way
  for (let n = 0; n < HERD; n++) {
    const [x, z] = penToWorld(P, rr(-P.hw + 3, P.hw - 3), rr(-P.hd + 3, P.hd - 3));
    const g = spawn('cow', x, z, rand() * Math.PI * 2);
    g.userData.cow = { pen: P, tx: x, tz: z, wait: rr(0, 5), spd: rr(0.7, 1.2) };
  }
}
// cattle amble about their paddock: pick a spot, turn, walk there, stand a while, repeat.
// When the storm comes close they bolt away from it, as far as the paddock lets them.
// Once a post or wire of their fence is gone the herd is free: each beast wanders off over the open plains on
// its own (keeping out of ponds and out of any paddock still fenced), and is never held to its old paddock again.
const COW_RUN = 5.5;   // m/s at a run
const fleeRange = () => 14 + W * 2.5;
const COW_ROAM = [12, 42], COW_AMBLE = 15, COW_GAP = [5, 10], COW_ELBOW = [3.5, 6];   // a free beast's next spot this far off (m), a penned one's at most this; the room each wants from the rest, and how close one may stand before it moves off (in a paddock, free)
const penHolds = (P, x, z, pad) => { const dx = x - P.x, dz = z - P.z; return Math.abs(dx * P.c + dz * P.s) < P.hw + pad && Math.abs(-dx * P.s + dz * P.c) < P.hd + pad; };
function roamOk(x, z) {   // somewhere a free beast may head for: on the open plains, out of ponds and paddocks (broken or not)
  return x > PLAINS.x0 + 12 && x < PLAINS.x1 - 12 && z > PLAINS.z0 + 12 && z < PLAINS.z1 - 12
    && !pens.some((P) => penHolds(P, x, z, 1.5)) && !ponds.some((p) => inPond(p, x, z, 2));
}
const crowded = (g, c) => {   // another beast of its herd (or, free, any free one) standing too close
  const lim = c.pen ? COW_ELBOW[0] : COW_ELBOW[1];
  return herd.some((o) => o !== g && o.userData.cow.pen === c.pen && Math.abs(o.position.x - g.position.x) < lim && Math.abs(o.position.z - g.position.z) < lim && Math.hypot(o.position.x - g.position.x, o.position.z - g.position.z) < lim);
};
// Cattle and fences: every fence piece still standing (posts, wires, caps, on paddocks and fence lines alike) is a
// line in plan view, and no beast (penned or free; its body and the bar across its horns, as herdApart uses) may come
// within COW_FENCE of one.
// So cattle only get through where a fence is actually broken. The pieces are sorted into a grid once per map.
const COW_FENCE = 0.3, FENCE_CELL = 8, fenceGrid = new Map(), _fenceAway = [0, 0];
let fenceSrc = null;
function fenceCells() {
  const fs = D.structures.filter((S) => S.name === 'fence');
  if (fenceSrc === (fs[0] || null) && fenceGrid.size) return fenceGrid;
  fenceGrid.clear(); fenceSrc = fs[0] || null;
  const xa = new THREE.Vector3(), za = new THREE.Vector3();
  for (const S of fs) for (const pc of S.pieces) {
    if (pc.p.y + pc.dims.y / 2 < 0.15) continue;   // footings in the ground
    xa.set(1, 0, 0).applyQuaternion(pc.q); za.set(0, 0, 1).applyQuaternion(pc.q);
    const hx = [xa.x * pc.dims.x / 2, xa.z * pc.dims.x / 2], hz = [za.x * pc.dims.z / 2, za.z * pc.dims.z / 2];
    const lx = Math.hypot(hx[0], hx[1]), lz = Math.hypot(hz[0], hz[1]), h = lx >= lz ? hx : hz;
    const f = { pc, ax: pc.p.x - h[0], az: pc.p.z - h[1], bx: pc.p.x + h[0], bz: pc.p.z + h[1], r: Math.min(lx, lz) };
    for (let i = Math.floor(Math.min(f.ax, f.bx) / FENCE_CELL); i <= Math.floor(Math.max(f.ax, f.bx) / FENCE_CELL); i++)
      for (let j = Math.floor(Math.min(f.az, f.bz) / FENCE_CELL); j <= Math.floor(Math.max(f.az, f.bz) / FENCE_CELL); j++) {
        const k = i * 100003 + j;
        if (!fenceGrid.has(k)) fenceGrid.set(k, []);
        fenceGrid.get(k).push(f);
      }
  }
  return fenceGrid;
}
function fenceGap(ax, az, bx, bz) {   // how far the segment a-b stays from the nearest standing fence piece (m)
  const grid = fenceCells();
  let best = Infinity;
  for (let i = Math.floor((Math.min(ax, bx) - 1) / FENCE_CELL); i <= Math.floor((Math.max(ax, bx) + 1) / FENCE_CELL); i++)
    for (let j = Math.floor((Math.min(az, bz) - 1) / FENCE_CELL); j <= Math.floor((Math.max(az, bz) + 1) / FENCE_CELL); j++) {
      const list = grid.get(i * 100003 + j);
      if (list) for (const f of list) {
        if (f.pc.state !== 0) continue;   // knocked out: no longer in the way
        segSeg(ax, az, bx, bz, f.ax, f.az, f.bx, f.bz);
        const d = Math.hypot(_cp[0] - _cp[2], _cp[1] - _cp[3]) - f.r;
        if (d < best) { best = d; _fenceAway[0] = _cp[0] - _cp[2]; _fenceAway[1] = _cp[1] - _cp[3]; }   // (and which way is away from it)
      }
    }
  return best;
}
function cowFence(g, x, z, ry = g.rotation.y) {   // the same for a beast standing at x, z: its body, and the wide horns too
  const fx = Math.cos(ry), fz = -Math.sin(ry), hx = x + fx * COW_HORN[0], hz = z + fz * COW_HORN[0];
  const body = fenceGap(x + fx * COW_BODY[0], z + fz * COW_BODY[0], x + fx * COW_BODY[1], z + fz * COW_BODY[1]) - COW_BODY[2], ba = [_fenceAway[0], _fenceAway[1]];
  const horns = fenceGap(hx + fz * COW_HORN[1], hz - fx * COW_HORN[1], hx - fz * COW_HORN[1], hz + fx * COW_HORN[1]) - COW_HORN[2];
  if (body < horns) { _fenceAway[0] = ba[0]; _fenceAway[1] = ba[1]; return body; }
  return horns;
}
// Where a broken paddock can be walked out of: points along its fence with room for a beast to pass straight
// through, each as a spot just inside and one just outside. Looked over again every second or so.
function penGaps(P) {
  const now = performance.now();
  if (P.gaps && now - P.gapT < 1000) return P.gaps;
  const gaps = [], sides = [[P.hw, P.hd, 1, 0], [P.hd, P.hw, 0, 1]];
  for (const [half, off, ax, az] of sides) for (const sgn of [-1, 1]) for (let s = -half + 1.2; s <= half - 1.2; s += 0.5) {
    // a point on this side, and the way out of the paddock there
    const lx = ax ? s : sgn * off, lz = ax ? sgn * off : s, nlx = ax ? 0 : sgn, nlz = ax ? sgn : 0;
    const [ox, oz] = penToWorld(P, lx + nlx * 2.6, lz + nlz * 2.6);
    const [ix, iz] = penToWorld(P, clamp(lx - nlx * 3.5, -P.hw + 3.5, P.hw - 3.5), clamp(lz - nlz * 3.5, -P.hd + 3.5, P.hd - 3.5));   // (well in, clear of the next side too)
    if (fenceGap(ix, iz, ox, oz) > COW_HORN[1] + COW_HORN[2] + COW_FENCE + 0.1) gaps.push([ix, iz, ox, oz]);   // (room for the horns)
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {   // a corner gone: out across it, on the slant
    const [ix, iz] = penToWorld(P, sx * (P.hw - 3.5), sz * (P.hd - 3.5)), [ox, oz] = penToWorld(P, sx * (P.hw + 2), sz * (P.hd + 2));
    if (fenceGap(ix, iz, ox, oz) > COW_HORN[1] + COW_HORN[2] + COW_FENCE + 0.1) gaps.push([ix, iz, ox, oz]);
  }
  P.gaps = gaps; P.gapT = now;
  return gaps;
}
// The fence is broken: the whole herd is free. Each beast picks a direction of its own at random and, once it has
// found its way out through a gap (see penGaps), keeps heading roughly that way for a while (COW_SPREAD s) with
// hardly a pause; some trot (for COW_TROT s), the rest walk on at their own pace.
const COW_SPREAD = [15, 40], COW_TROT = [0.45, 3, 9, 0.7], COW_DRIFT = 0.8;   // seconds spreading; chance to trot, for how long, at what share of a run; m/s a free beast eases away from one too close
function freeHerd(P) {
  const h = things.filter((o) => o.userData.cow?.pen === P);
  h.forEach((o) => {
    const c = o.userData.cow;
    c.pen = null; c.free = true; c.home = P; c.pick = false; c.stuck = 0; c.route = null;
    c.dir = Math.random() * Math.PI * 2;
    c.spread = COW_SPREAD[0] + Math.random() * (COW_SPREAD[1] - COW_SPREAD[0]);
    c.trot = Math.random() < COW_TROT[0] ? COW_TROT[1] + Math.random() * (COW_TROT[2] - COW_TROT[1]) : 0;
    c.wait = Math.random() * 0.8;
  });
  for (const o of h) cowSpot(o, o.userData.cow);
}
function wander(g, u, dt, t) {
  const c = u.cow;
  let P = c.pen;
  if (P && !penHolds(P, g.position.x, g.position.z, -0.5)) { c.pen = P = null; c.free = true; c.home = null; c.route = null; c.dir = Math.random() * Math.PI * 2; c.wait = 0; cowSpot(g, c); }   // left outside its paddock by the storm: free out here, never put back through the fence
  if (P && !P.open && P.S && P.S.attached < P.S.pieces.length) { P.open = true; freeHerd(P); P = null; }   // the fence has a gap
  if (c.spread > 0) c.spread -= dt;
  if (c.trot > 0) c.trot -= dt;
  c.fan ??= (Math.random() * 2 - 1) * 0.9;   // which way, off straight away from the storm, this one bolts
  const sx = g.position.x - st.p.x, sz = g.position.z - st.p.z, sd = Math.hypot(sx, sz);
  const fleeing = started && sd < fleeRange();
  if (fleeing) {
    // aim for a spot well away from the storm, each beast a little to one side, so the herd scatters
    const cf = Math.cos(c.fan), sf = Math.sin(c.fan), ux = sx / (sd || 1), uz = sz / (sd || 1);
    const ax = g.position.x + (ux * cf - uz * sf) * 10, az = g.position.z + (ux * sf + uz * cf) * 10;
    if (P) {   // kept inside the fence; a corner just makes them slide along it
      const dx = ax - P.x, dz = az - P.z;
      const lx = clamp(dx * P.c + dz * P.s, -P.hw + 1.5, P.hw - 1.5), lz = clamp(-dx * P.s + dz * P.c, -P.hd + 1.5, P.hd - 1.5);
      [c.tx, c.tz] = penToWorld(P, lx, lz);
    } else { c.tx = ax; c.tz = az; }
    c.wait = 0;
    c.scared = 2 + Math.random() * 2;   // keeps running a little after the storm has passed
  } else if (c.scared > 0) c.scared -= dt;
  // Free but still inside its broken paddock, and wanting to be out: through a gap in the fence first, walking up to
  // a spot just inside it, then straight out to one just outside (a gap near where it is, or for a fleeing beast,
  // one away from the storm). With no gap wide enough it stays in and ambles about (cowSpot).
  const H = c.home;
  if (H && !c.route && penHolds(H, g.position.x, g.position.z, 0.3) && (fleeing || !penHolds(H, c.tx, c.tz, 0.3))) {
    let best = null, score = Infinity;
    for (const gp of penGaps(H)) {
      const s = Math.hypot(gp[0] - g.position.x, gp[1] - g.position.z) - (fleeing ? Math.hypot(gp[2] - st.p.x, gp[3] - st.p.z) : 0) + Math.random() * 6
        + 8 * herd.filter((o) => o !== g && o.userData.cow.route?.length === 2 && Math.hypot(o.userData.cow.route[0][0] - gp[0], o.userData.cow.route[0][1] - gp[1]) < 1.6).length;   // (one others are already making for: less inviting, so they spread along the gap)
      if (s < score) { score = s; best = gp; }
    }
    if (best) { c.route = [[best[0], best[1]], [best[2], best[3]]]; c.wait = 0; }
    else if (!fleeing) { c.wait = 0.5 + Math.random() * 2; cowSpot(g, c); }
    else {   // no way out, and the storm coming: as far from it as the paddock lets it, like a penned one
      const qx = c.tx - H.x, qz = c.tz - H.z;
      [c.tx, c.tz] = penToWorld(H, clamp(qx * H.c + qz * H.s, -H.hw + 1.5, H.hw - 1.5), clamp(-qx * H.s + qz * H.c, -H.hd + 1.5, H.hd - 1.5));
    }
  }
  if (c.route && c.route.length > 1 && !penHolds(H, g.position.x, g.position.z, 0)) c.route.shift();   // jostled through already: on to the far side
  if (c.route) {
    [c.tx, c.tz] = c.route[0];
    if (Math.hypot(c.tx - g.position.x, c.tz - g.position.z) < (c.route.length > 1 ? 1.2 : 1.5) || (c.route.length === 1 && !penHolds(H, g.position.x, g.position.z, 1.4))) {   // (once clear of the fence, it is out)
      c.route.shift();
      if (c.route.length) [c.tx, c.tz] = c.route[0];
      else {   // out: on its way, somewhere away from the paddock (any direction on that side)
        c.route = null; c.wait = 0;
        if (H) { const out = Math.atan2(g.position.z - H.z, g.position.x - H.x), d = Math.atan2(Math.sin(c.dir - out), Math.cos(c.dir - out)); if (Math.abs(d) > 1.3) c.dir = out + (Math.random() * 2 - 1) * 1.3; }
        cowSpot(g, c);
      }
    }
  }
  const running = fleeing || c.scared > 0, quick = running || c.trot > 0;
  if (c.wait > 0) {
    c.wait -= dt;
    if (c.wait > 0.5 && !running && crowded(g, c)) c.wait = 0.5;   // another stands too close: move off soon, somewhere roomier
    if (c.wait <= 0 && c.pick) { c.pick = false; cowSpot(g, c); }   // rested: choose where next, from where the others are now
    stride(u, 0, dt);
    return;
  }
  const dx = c.tx - g.position.x, dz = c.tz - g.position.z;
  if (dx * dx + dz * dz < (running ? 1 : 0.25)) {
    if (running) { stride(u, 0, dt); return; }   // backed into the fence: stand and tremble there
    c.wait = c.spread > 0 ? 0.2 + Math.random() * 0.8 : 1.5 + Math.random() * 6;
    c.pick = true;
    g.position.y = u.y0;
    stride(u, 0, dt);
    return;
  }
  let da = Math.atan2(-dz, dx) - g.rotation.y;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  const turn = clamp(da, -(quick ? 4 : 1.5) * dt, (quick ? 4 : 1.5) * dt);
  if (turn !== 0) {   // never swing head, horns or rump into a fence; too close to turn, first step back off it
    const now = cowFence(g, g.position.x, g.position.z), then = cowFence(g, g.position.x, g.position.z, g.rotation.y + turn);
    if (then < COW_FENCE * 0.5 && then < now) {   // (turning, a closer brush is let go)
      cowFence(g, g.position.x, g.position.z, g.rotation.y + turn);   // (where the swing would touch, into _fenceAway)
      const al = Math.hypot(_fenceAway[0], _fenceAway[1]) || 1, s = 1.2 * dt / al;
      const px = g.position.x + _fenceAway[0] * s, pz = g.position.z + _fenceAway[1] * s;
      if (cowFence(g, px, pz) >= now) { g.position.x = px; g.position.z = pz; }
      if ((c.fstuck = (c.fstuck || 0) + dt) > 2.5) { c.fstuck = 0; c.route = null; if (!running) { c.wait = 0.3 + Math.random(); cowSpot(g, c); } }   // wedged: try somewhere else
      c.lastStep = 0;
      stride(u, 0.15, dt);
      return;
    }
  }
  c.fstuck = 0;
  g.rotation.y += turn;
  if (Math.abs(da) > (quick ? 1.4 : 0.6)) { c.lastStep = 0; stride(u, 0.15, dt); return; }   // turning on the spot first
  const v = running ? COW_RUN : c.trot > 0 ? COW_RUN * COW_TROT[3] : c.spd, step = v * dt;
  // another beast in the way: herdApart pushed it back, so last frame's step got it (almost) nowhere.
  // Walking, give up on that spot and pick another; bolting, stand a moment instead of shoving, then try again.
  const blocked = c.lastStep > 0 && Math.hypot(g.position.x - c.lx, g.position.z - c.lz) < c.lastStep * 0.25;
  c.stuck = blocked ? (c.stuck || 0) + dt : 0;
  if (c.stuck > 1.2 && !running) { c.stuck = 0; c.lastStep = 0; c.wait = c.route ? 0.1 + Math.random() * 0.4 : 0.5 + Math.random() * 2; if (!c.route) cowSpot(g, c); stride(u, 0, dt); return; }   // (one queueing at a gap just waits its turn)
  if (c.stuck > 0.8 && running) { c.lastStep = 0; if ((c.stuck += dt) > 1.3) c.stuck = 0; stride(u, 0, dt); return; }
  c.lx = g.position.x; c.lz = g.position.z; c.lastStep = step;
  let nx = g.position.x + Math.cos(g.rotation.y) * step, nz = g.position.z - Math.sin(g.rotation.y) * step;
  if (P) {   // stay inside the fence whatever happens, horns and all
    const qx = nx - P.x, qz = nz - P.z;
    [nx, nz] = penToWorld(P, clamp(qx * P.c + qz * P.s, -P.hw + 1, P.hw - 1), clamp(-qx * P.s + qz * P.c, -P.hd + 1, P.hd - 1));
  }
  if ((!P && !c.route && !roamOk(nx, nz) && roamOk(g.position.x, g.position.z))   // free, at a pond, a paddock or the plains' edge
    || cowFence(g, nx, nz) < Math.min(COW_FENCE, cowFence(g, g.position.x, g.position.z))) {   // or a standing fence in the way
    c.lastStep = 0; c.route = null;   // turn off another way (a beast heading for a gap looks again)
    if (!running) { c.wait = 0.3 + Math.random(); cowSpot(g, c); }
    stride(u, 0, dt);
    return;
  }
  const travel = Math.hypot(nx-g.position.x,nz-g.position.z);
  if (!P) {   // free and walking alongside another: drift apart, so two never go on side by side
    let ax = 0, az = 0;
    for (const o of herd) {
      if (o === g || o.userData.cow.pen) continue;
      const ox = nx - o.position.x, oz = nz - o.position.z, d2 = ox * ox + oz * oz;
      if (d2 > 0.01 && d2 < COW_ELBOW[1] * COW_ELBOW[1]) { const d = Math.sqrt(d2), k = (COW_ELBOW[1] - d) / COW_ELBOW[1] / d; ax += ox * k; az += oz * k; }
    }
    const al = Math.hypot(ax, az);
    if (al > 0) { const s = Math.min(1, al) * COW_DRIFT * dt / al, px = nx + ax * s, pz = nz + az * s; if (roamOk(px, pz) && cowFence(g, px, pz) >= COW_FENCE) { nx = px; nz = pz; } }
  }
  g.position.x = nx; g.position.z = nz;
  stride(u, dt>0 ? travel/(dt*COW_RUN) : 0, dt);
}
// Cattle never walk into each other. In plan view each beast is a capsule from rump to poll plus a thin bar
// across its horns (measured off the model, which faces +x); every frame overlapping
// pairs in a paddock (or both free) are eased apart, mostly the one that is walking, and kept inside the fence (run after they move).
const COW_BODY = [-0.85, 1.15, 0.48], COW_HORN = [1.05, 1.18, 0.12];   // [from, to, radius] / [x, half span, radius]
const herd = [], _cs = new Float32Array(8 * 64), _cp = [0, 0, 0, 0], _push = new Float32Array(2 * 64);
function cowSegs(g, k) {   // body and horn segments of cow k into _cs
  const fx = Math.cos(g.rotation.y), fz = -Math.sin(g.rotation.y), sx = -fz, sz = fx, x = g.position.x, z = g.position.z, o = k * 8;
  _cs[o] = x + fx * COW_BODY[0]; _cs[o + 1] = z + fz * COW_BODY[0]; _cs[o + 2] = x + fx * COW_BODY[1]; _cs[o + 3] = z + fz * COW_BODY[1];
  const hx = x + fx * COW_HORN[0], hz = z + fz * COW_HORN[0];
  _cs[o + 4] = hx - sx * COW_HORN[1]; _cs[o + 5] = hz - sz * COW_HORN[1]; _cs[o + 6] = hx + sx * COW_HORN[1]; _cs[o + 7] = hz + sz * COW_HORN[1];
}
function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {   // closest points of two segments, into _cp
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz, rx = ax - cx, rz = az - cz;
  const a = ux * ux + uz * uz, e = vx * vx + vz * vz, f = vx * rx + vz * rz, c = ux * rx + uz * rz, b = ux * vx + uz * vz, den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
  _cp[0] = ax + ux * s; _cp[1] = az + uz * s; _cp[2] = cx + vx * t; _cp[3] = cz + vz * t;
}
function herdApart() {
  herd.length = 0;
  for (const g of things) if ((g.userData.cow?.pen || g.userData.cow?.free) && herd.length < 64) herd.push(g);
  // a few quick rounds, so a crowd pressed into a corner of the fence settles too
  for (let round = 0; round < 4; round++) if (!herdRound()) break;
}
function herdRound() {
  let any = false;
  for (let k = 0; k < herd.length; k++) { cowSegs(herd[k], k); _push[2 * k] = _push[2 * k + 1] = 0; }
  const R = [COW_BODY[2], COW_HORN[2]];
  for (let i = 0; i < herd.length; i++) for (let j = i + 1; j < herd.length; j++) {
    const gi = herd[i], gj = herd[j], ci = gi.userData.cow, cj = gj.userData.cow;
    if (ci.pen !== cj.pen || ci.route || cj.route) continue;   // (one squeezing through a gap in a fence is let by)
    const ddx = gi.position.x - gj.position.x, ddz = gi.position.z - gj.position.z;
    if (ddx * ddx + ddz * ddz > 4.4 * 4.4) continue;
    // the walker gives way to one standing still
    const mi = ci.wait > 0 ? 0 : 1, mj = cj.wait > 0 ? 0 : 1, wi = mi === mj ? 0.5 : mi ? 0.85 : 0.15;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const oi = i * 8 + a * 4, oj = j * 8 + b * 4;
      segSeg(_cs[oi], _cs[oi + 1], _cs[oi + 2], _cs[oi + 3], _cs[oj], _cs[oj + 1], _cs[oj + 2], _cs[oj + 3]);
      let nx = _cp[0] - _cp[2], nz = _cp[1] - _cp[3];
      const d = Math.hypot(nx, nz), lim = R[a] + R[b];
      if (d >= lim) continue;
      let push = lim - d; any = true;
      if (d > 1e-4) { nx /= d; nz /= d; }
      else {   // crossed (horns through horns): push square off the other segment, towards this one's side
        let vx = -(_cs[oj + 3] - _cs[oj + 1]), vz = _cs[oj + 2] - _cs[oj];
        const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
        if (vx * ddx + vz * ddz < 0) { vx = -vx; vz = -vz; }
        nx = vx; nz = vz; push += 0.1;
      }
      _push[2 * i] += nx * push * wi; _push[2 * i + 1] += nz * push * wi;
      _push[2 * j] -= nx * push * (1 - wi); _push[2 * j + 1] -= nz * push * (1 - wi);
    }
  }
  for (let k = 0; k < herd.length; k++) {
    let px = _push[2 * k], pz = _push[2 * k + 1];
    if (px === 0 && pz === 0) continue;
    const m = Math.hypot(px, pz); if (m > 0.3) { px *= 0.3 / m; pz *= 0.3 / m; }   // ease apart, never jump
    const g = herd[k], P = g.userData.cow.pen;
    let nx = g.position.x + px, nz = g.position.z + pz;
    if (P) {   // penned: kept inside
      const qx = nx - P.x, qz = nz - P.z;
      [nx, nz] = penToWorld(P, clamp(qx * P.c + qz * P.s, -P.hw + 1, P.hw - 1), clamp(-qx * P.s + qz * P.c, -P.hd + 1, P.hd - 1));
    }
    // eased apart, but never into a fence
    if (cowFence(g, nx, nz) >= Math.min(COW_FENCE, cowFence(g, g.position.x, g.position.z))) { g.position.x = nx; g.position.z = nz; }
  }
  return any;
}
// whether the straight way from one spot to another runs through a paddock (outside one, a beast goes round it)
function crossesPen(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (pens.some((P) => penHolds(P, x, z, 1) && !penHolds(P, x0, z0, 1))) return true; }   // (not the one it starts in: it leaves that by a gap)
  return false;
}
// somewhere to amble to, well clear of where the others stand and of where they are heading, so the herd spreads
// out instead of trailing after one another. In a paddock, anywhere inside; free, a spot some way off in any direction.
// Of twenty tries it takes the first with room enough, or else the roomiest.
function cowSpot(g, c) {
  // (free, but still shut in a broken paddock with no gap wide enough to leave by: amble about in it as before)
  const P = c.pen || (c.home && penHolds(c.home, g.position.x, g.position.z, 0.3) && !penGaps(c.home).length ? c.home : null), gap = P ? COW_GAP[0] : COW_GAP[1];
  let bx = c.tx, bz = c.tz, best = -1;
  for (let k = 0; k < 20; k++) {
    let x, z;
    if (P) {   // a short amble, not across the whole paddock, so paths cross less
      [x, z] = penToWorld(P, (Math.random() * 2 - 1) * (P.hw - 2.5), (Math.random() * 2 - 1) * (P.hd - 2.5));
      if (Math.hypot(x - g.position.x, z - g.position.z) > COW_AMBLE) continue;
    }
    else {   // free: some way off in any direction; while spreading, farther, and out along its own way
      const sp = c.spread > 0, a = sp ? c.dir + (Math.random() * 2 - 1) * 0.6 : Math.random() * Math.PI * 2;
      const d = sp ? 22 + Math.random() * 22 : COW_ROAM[0] + Math.random() * (COW_ROAM[1] - COW_ROAM[0]);
      x = g.position.x + Math.cos(a) * d; z = g.position.z + Math.sin(a) * d;
      if (!roamOk(x, z) || crossesPen(g.position.x, g.position.z, x, z)) continue;
    }
    let room = Infinity;
    const head = Math.atan2(z - g.position.z, x - g.position.x);
    for (const o of herd) {
      const oc = o.userData.cow;
      if (o === g || oc.pen !== P) continue;
      room = Math.min(room, Math.hypot(o.position.x - x, o.position.z - z), Math.hypot(oc.tx - x, oc.tz - z));
      // one walking close by the same way: going along with it would be following it, so count that as no room
      const ox = o.position.x - g.position.x, oz = o.position.z - g.position.z;
      if (oc.wait <= 0 && ox * ox + oz * oz < 12 * 12) {
        const dh = Math.atan2(oc.tz - o.position.z, oc.tx - o.position.x) - head;
        if (Math.cos(dh) > 0.9) room = Math.min(room, gap * 0.4);
      }
    }
    if (room >= gap) { c.tx = x; c.tz = z; return; }
    if (room > best) { best = room; bx = x; bz = z; }
  }
  c.tx = bx; c.tz = bz;
  if (best < 0 && c.spread > 0) c.dir += Math.PI / 2;   // that way is blocked (the edge, a pond, a fence): try off to the side next
}
buildWorld();
buildCrags();
forestGrass();

function mineScenery(style,x=0,y=0,z=0,ry=0,terrain=false){
  const parts=[P(shape('cut'+style,()=>mineCut(style)),0x928679,x,y,z,1,1,1,0,ry,0)];
  const c=Math.cos(ry),s=Math.sin(ry);
  for(const side of [-1,1]){
    for(const [offset,f,w,h,d] of [[2.94,.37,.68,.86,.76],[3.75,-.69,1.15,1.76,1.4],[4.83,-2.79,1.48,2.12,1.64],[3.48,-5.4,1.62,1.48,1.38],[1.26,1.17,.21,.19,.21]]){
      const u=side*offset,v=(Math.floor(offset*9)+style+side+1)%6;
      parts.push(P(shape('outcrop'+v,()=>foothillRock(v)),side>0?0x897d6f:0x94887a,
        x+c*u+s*f,y,z-s*u+c*f,w,h,d,0,ry+side*offset,0));
    }
  }
  // Shale shelf below the movable tramway, also visible if the track is lost.
  parts.push(P('box',0x382e25,x-s*1.24,y-.396,z-c*1.24,2.36,.19,5.58,-Math.atan(.105),0,0));
  parts[parts.length-1].quat.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),ry));
  // Overlapping ledges extend uphill. Follow the ground under each mass and
  // bury the downhill edge so the outcrop stays planted on steeper slopes.
  const rnd=seeded(19843+style*977), mirror=style%2?-1:1;
  function ledge(u,back,w,h,d,v,angle){
    u*=mirror;
    const wx=x+c*u-s*back,wz=z-s*u-c*back;
    if(terrain && (railDist(wx,wz)<w+3 || roadDist(wx,wz)<w+ROAD_HALF+1)) return;
    const base=terrain?heightAt(wx,wz):y;
    const slope=terrain?slopeAt(wx,wz):{x:0,z:0};
    const depth=Math.min(1.5,Math.hypot(slope.x,slope.z)*Math.max(w,d)*.75);
    const rock=P(shape('outcrop'+v,()=>foothillRock(v)),[0x887d70,0x968a78,0x82796e,0x766e63][Math.floor(rnd()*4)],
      wx,base-.06-depth,wz,w,h+depth,d,0,ry+angle*mirror,0);
    parts.push(rock);
  }
  for(const [u,b,w,h,d,v,a] of [
    [-2,8,4.6,5.4,3.9,1,.19],[3.4,8.4,4.1,5.1,3.6,5,-.24],
    [-6.8,7.6,3.4,3.3,3.1,2,.58],[7.8,9,3.8,3.3,3.4,0,-.42],
    [1,13.2,5.9,6.2,5.1,3,.27],[-5.6,13.9,4.9,5.6,4.6,5,-.39],
    [6.6,14.2,4.6,4.1,4.9,1,.72],[-9.3,12.1,3.4,3.1,3.6,4,.41],
    [-2.3,19.7,5.3,5.7,4.5,1,-.47],[4.8,20,5.2,4.6,4.3,2,.21],
    [-7.7,19.2,3.4,3.3,3.9,0,.32],[.8,25,4.5,3.5,3.7,5,.45],
    [-4.6,24.8,3.7,2.6,3.3,4,-.12],[4.5,27.7,2.7,1.9,2.8,2,-.36]
  ]) ledge(u,b,w,h*(.91+rnd()*.18),d,v,a+rnd()*.17);
  for(const sign of [-1,1]) for(let i=0;i<15;i++){
    const b=3.8+i*1.69+rnd()*1.7, span=5.4+6*Math.sin((b-3)*Math.PI/28);
    const r=.74+rnd()*1.58;
    ledge(sign*(span+rnd()*2.5),b,r,r*(.56+rnd()*.74),r*.89,Math.floor(rnd()*6),rnd()*6);
  }
  return parts;
}
// ---------- Rocks: outcrops in the foothills, and the faces the mines are cut into (scenery only) ----------
{
  const r0 = seeded(5150), r = (a, b) => a + r0() * (b - a), parts = [];
  const ROCK = [0x8a8278, 0x7a746c, 0x968c80, 0x6e6860];
  const rock = (x,z,s) => {
    const c=ROCK[Math.floor(r0()*4)], w=r(1,1.5), h=r(.7,1.1), d=r(.9,1.3);
    const v=Math.floor(r0()*6), yaw=r(0,3), tilt=r(-.08,.08);
    parts.push(P(shape('outcrop'+v,()=>foothillRock(v)),c,x,heightAt(x,z)-.08*s,z,
      s*w*.88,s*h*1.08,s*d*.9,tilt,yaw,0));
  };
  mineSpots.forEach((m,i)=>{
    parts.push(...mineScenery(i%4,m.x,m.y-.1,m.z,m.ry,true));
    for(let j=0;j<49;j++) r0(); // Preserve the standalone outcrop layout.
  });
  for (let i = 0, tries = 0; i < 12 && tries < 600; tries++) {   // outcrops: a few big rocks huddled together
    const into = r(6, 36), north = r0() < 0.4;
    let x = north ? r(HILL - 20, PLAINS.x1 - 10) : HILL - into, z = north ? HILL - into : r(HILL - 20, SHORE_Z - 40);
    [x, z] = offRoad(x, z, 7);   // (an outcrop is up to about 7 m across its rocks: keep all of it off the road)
    if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 6)) continue;
    const n = 3 + Math.floor(r0() * 3);
    // Generate the entire cluster before rejecting it so later rocks keep their positions.
    const start=parts.length;
    for (let k = 0; k < n; k++) rock(x + r(-3, 3), z + r(-3, 3), r(1.6, 3.6));
    if(parts.slice(start).some(p=>{
      const geo=BASE[p.geo];
      if(!geo.boundingSphere) geo.computeBoundingSphere();
      const bounds=geo.boundingSphere.clone().applyMatrix4(new THREE.Matrix4().compose(p.pos,p.quat,p.scale));
      return railDist(bounds.center.x,bounds.center.z)<bounds.radius+3.5;
    })) parts.length=start;
    i++;
  }
  const rocks = new THREE.Mesh(bake(parts), objMat);
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);
}

// ---------- Ponds: murky stock ponds with muddy banks and reeds (scenery only) ----------
// Placed once, after the first build, into open ground; their own random numbers keep the rest of the map unchanged.
const ponds = [];
// Sample a warped, smoothly joined set of basins. The same triangular grid drives
// the visible waterline, both maps, grazing exclusions and storm pickups.
const pondMaterial=new THREE.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:40,specular:0x2a2a1e});
function lakeBed(blobs, ext, rnd, water, patch=null) {
  const phase=rnd()*6.28, phi=rnd()*6.28, scale=Math.min(1.6,ext/10);
  const count=Math.ceil(2*ext/.64), stride=count+1, step=2*ext/count;
  const field=new Float32Array(stride*stride), points=[];
  const clamp=t=>Math.min(1,Math.max(0,t));
  const deep=new THREE.Color(water), shoal=new THREE.Color(0x868356);
  const wet=new THREE.Color(0x594b37), dry=new THREE.Color(0xa68a5a);
  for (let j=0;j<=count;j++) for (let i=0;i<=count;i++) {
    const x=i*step-ext+(patch?.x??0), z=j*step-ext+(patch?.z??0);
    const u=x+scale*(.68*Math.sin(.47*z/scale+phi)+.27*Math.sin(.96*z+.43*x+phase));
    const v=z+scale*(.73*Math.sin(.53*x/scale+phase)+.28*Math.sin(1.17*x-.4*z+phi));
    // a drawn lake keeps its field from one update to the next, and only works in the dabs added since
    const f=patch?.field,at3=(i+j*stride)*3;
    let d=f?f.v[at3]:1e3,pool=f?f.v[at3+1]:1e3,channel=f?f.v[at3+2]:1e3;
    for (let n=f?f.n:0;n<blobs.length;n++) {
      const blob=blobs[n],[cx,cz,w,h,erase]=blob;
      if(blob[10])continue;
      const q=(Math.sqrt(((u-cx)/w)**2+((v-cz)/h)**2)-1)*Math.min(w,h);
      if(erase){
        const cut=w-Math.hypot(x-cx,z-cz);
        d=Math.max(d,cut);pool=Math.max(pool,cut);channel=Math.max(channel,cut);continue;
      }
      if(patch){if(blob[9])channel=Math.min(channel,q);else pool=Math.min(pool,q);}
      const blend=Math.max(0,1-Math.abs(q-d)/1.16);
      d=Math.min(q,d)-.29*blend*blend;
    }
    if(f){f.v[at3]=d;f.v[at3+1]=pool;f.v[at3+2]=channel;}
    d+=.14*Math.sin(2.52*x+phase)*Math.cos(2.23*z+phi)+.075*(patch?Math.sin(x*93+z*43)*.5:rnd()-.5);
    const width=.87+.33*Math.cos(.62*x+.41*z+phase)+.18*Math.sin(z*1.24+phi);
    if(!patch)d=Math.max(d,Math.hypot(x,z)-ext+1.43);
    if(pool<3&&channel<3){
      const blend=Math.max(0,1-Math.abs(pool-channel)/5);
      d=Math.min(d,Math.min(pool,channel)-1.25*blend*blend);
    }
    if(patch?.native)for(const b of patch.native){
      const lake=b[10](x,z);
      // Round off the stream mouth and generate a single bank around the union.
      const blend=Math.max(0,1-Math.abs(lake-d)/5);
      d=Math.min(lake,d)-1.25*blend*blend;
    }
    const idx=points.length;
    field[idx]=d;
    points.push({x,z,d:field[idx],width});
  }
  if(patch?.field)patch.field.n=blobs.length;
  function distance(x,z) {
    const u=(x+ext-(patch?.x??0))/step,v=(z+ext-(patch?.z??0))/step,i=Math.floor(u),j=Math.floor(v);
    if (i<0 || j<0 || i>=count || j>=count) return Infinity;
    const k=i+j*stride, a=u-i,b=v-j;
    return a+b<=1 ? field[k]*(1-a-b)+field[k+1]*a+field[k+stride]*b :
      field[k+stride+1]*(a+b-1)+field[k+1]*(1-b)+field[k+stride]*(1-a);
  }
  const pos=[],col=[],edge=[], map=new Path2D(),bank=new Path2D();
  function clip(poly, value) {
    const out=[];
    let a=poly[poly.length-1], da=value(a);
    for (const b of poly) {
      const db=value(b);
      if ((da<0)!==(db<0)) {
        const t=da/(da-db);
        out.push({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),d:a.d+t*(b.d-a.d),width:a.width+t*(b.width-a.width)});
      }
      if(db<0) out.push(b);
      a=b;da=db;
    }
    return out;
  }
  function surface(poly, land) {
    if(poly.length<3) return;
    const path=land?bank:map;
    if(!patch){   // (the outline for the map: only the ponds that came with the world use it)
      path.moveTo(poly[0].x,poly[0].z);
      for(let i=1;i<poly.length;i++) path.lineTo(poly[i].x,poly[i].z);
      path.closePath();
    }
    const vertices=poly.map(p=>{
      const t=clamp(p.d/p.width), depth=clamp(-p.d/2.15);
      const sample=patch?.surface(p.x,p.z);
      if(sample)deep.copy(sample.color);
      const color=land ? wet.clone().lerp(dry,t) : shoal.clone().lerp(deep,Math.sqrt(depth));
      color.multiplyScalar(1+(land ? .095 : .046)*Math.sin(p.x*1.36+phi)*Math.cos(p.z*1.89+phase));
      const y=land ? .07+.085*Math.sin(t*Math.PI)-.058*t : .07;
      return [p.x,y+(sample?sample.y-.07:0),p.z,color.r,color.g,color.b];
    });
    for(let i=1;i<vertices.length-1;i++) for(const v of [vertices[0],vertices[i],vertices[i+1]]) {
      pos.push(v[0],v[1],v[2]); col.push(v[3],v[4],v[5]);
    }
  }
  function cell(a,b,c) {
    if(a.d>a.width && b.d>b.width && c.d>c.width) return;
    const tri=[a,b,c];
    if(Math.min(a.d,b.d,c.d)<0) {
      const pool=clip(tri,p=>p.d);
      if(Math.max(a.d,b.d,c.d)>0) for(const p of pool) if(Math.abs(p.d)<1e-6) edge.push(p);
      surface(pool,false);
    }
    if(Math.max(a.d,b.d,c.d)>0) {
      const strip=clip(clip(tri,p=>-p.d),p=>p.d-p.width);
      if(strip.length) {
        surface(clip(strip,p=>p.d-.45*p.width),true);
        surface(clip(strip,p=>.45*p.width-p.d),true);
      }
    }
  }
  for(let j=0;j<count;j++) for(let i=0;i<count;i++) {
    const k=i+j*stride;
    cell(points[k],points[k+stride],points[k+1]);
    cell(points[k+1],points[k+stride],points[k+stride+1]);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  return {geo,map,bank,distance,edge};
}

function lakePlants(bed,k,rnd) {
  const pads=[], loose=[],land=[], banks=[];
  const pick=a=>a[Math.floor(rnd()*a.length)];
  // Root colonies at the waterline; keep the tall spikes together with shorter
  // rushes at their edges. Some banks stay open except for water-worn stones.
  for (let j=0;j<Math.round(5*k);j++) {
    const c=pick(bed.edge);
    if(banks.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<2.35)) continue;
    banks.push(c);
    const clump=[];
    const size=.9+rnd()*.65;
    for(let i=0;i<16;i++) {
      const x=c.x+(rnd()-.5)*3.7, z=c.z+(rnd()-.5)*3.7,d=bed.distance(x,z);
      if(d<-.6 || d>.46) continue;
      const h=size*(.77+rnd()*.48)*(1-.21*Math.hypot(x-c.x,z-c.z));
      clump.push(...cattail(rnd,x,z,h,i===0 || rnd()<.57));
    }
    if(clump.length) loose.push(['cattail',c.x,c.z,clump]);
  }
  for(let j=0;j<Math.ceil(4*k);j++) {
    const c=pick(bed.edge);
    for(let i=0;i<6;i++) {
      const x=c.x+rnd()*2-1,z=c.z+rnd()*2-1,d=bed.distance(x,z);
      if(d<-.28 || d>.78) continue;
      const r=.058+rnd()**2*.25;
      land.push(P('ico',pick([0x817664,0x675b4a,0x978568]),x,d>.05 ? .11 : .066,z,r,.49*r,.73*r,0,rnd()*6.28,.18));
    }
  }
  for (let j=0;j<Math.ceil(2.2*k);j++) {
    let c;
    for(let attempt=0;attempt<30;attempt++) {
      const e=pick(bed.edge), x=e.x+5*(rnd()-.5),z=e.z+5*(rnd()-.5);
      if(bed.distance(x,z)<-1.15) {c={x,z};break;}
    }
    if(!c) continue;
    for(let i=0;i<24;i++) {
      const a=rnd()*6.28, radius=Math.sqrt(rnd())*1.85;
      const x=c.x+Math.cos(a)*radius,z=c.z+Math.sin(a)*radius,r=.2+.35*rnd();
      if(bed.distance(x,z)>-r-.29 || pads.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+r+.035)) continue;
      let safe=true;
      for(let q=0;q<10;q++) if(bed.distance(x+r*Math.cos(q*.628),z+r*Math.sin(q*.628))>-.06) safe=false;
      if(!safe) continue;
      pads.push({x,z,r});
      loose.push(['lilypad',x,z,lilyPad(rnd,x,.083,z,r,rnd()*6.28,pick([0x697f43,0x708342,0x526e3d,0x82904b,0x61763c]))]);
    }
  }
  return {land,loose};
}

// Use the stock pond mesher in fixed patches. Adjacent patches sample the same world coordinates.
{
  const flowTime={value:0};
  const streamMat=pondMaterial.clone();
  streamMat.onBeforeCompile=sh=>{
    sh.uniforms.flowTime=flowTime;
    sh.vertexShader='attribute vec3 current; varying vec3 flow;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n flow=current;');
    sh.fragmentShader='uniform float flowTime; varying vec3 flow;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(flow.z>.001){
        // The texture travels in metres along the stroke, even as the banks bend.
        float u=flow.x-flowTime*1.65;
        float v=flow.y+.085*sin(1.4*u+flow.y*.85)+.06*sin(.8*u-1.9*flow.y);
        float a=sin(v*5.2+.7*sin(u*1.25))+sin(v*8.7+u*.48);
        float b=sin(u*2.35+v*.9)+.65*sin(u*4.1-v*2.2);
        float glint=smoothstep(.84,1.84,a)*smoothstep(-.45,1.35,b);
        diffuseColor.rgb+=flow.z*vec3(.74,.91,.89)*(.011*a+.009*b+.118*glint);
      }`);
  };
  let tail=null;
  land.animateCurrent=t=>flowTime.value=t;
  const chunks=new Map(),dirty=new Set(),bare=new Set(),size=32;   // bare: drawn mid-stroke, their plants still to come
  const key=(i,j)=>i*10000+j;
  function clear(c){
    for(const m of c.meshes){scene.remove(m);m.geometry.dispose();}
    c.meshes.length=0;
  }
  const joined=new Set();
  function addBasin(b,path){
    const [x,z,r]=b;
    for(let i=Math.floor((x-r-5)/size);i<=Math.floor((x+r+5)/size);i++)
    for(let j=Math.floor((z-r-5)/size);j<=Math.floor((z+r+5)/size);j++){
      const id=key(i,j);
      if(!chunks.has(id)){
        if(b[4])continue;
        chunks.set(id,{x:(i+.5)*size,z:(j+.5)*size,blobs:[],meshes:[]});
      }
      const c=chunks.get(id);c.blobs.push(b);dirty.add(c);
      if(path&&path.s===0)path.group.start.push(c);
    }
  }
  function joinStock(x,z,r){
    for(const p of ponds){
      if(joined.has(p)||Math.hypot(x-p.x,z-p.z)>r+p.R+2)continue;
      const cos=Math.cos(p.g.rotation.y),sin=Math.sin(p.g.rotation.y);
      const distance=(a,b)=>p.distance((a-p.x)*cos-(b-p.z)*sin,(a-p.x)*sin+(b-p.z)*cos);
      // The pond field only exists inside its original bounds. Check the perimeter too.
      let contact=distance(x,z)<=r+1;
      for(let i=0;!contact&&i<32;i++){
        const angle=i*Math.PI/16;
        contact=distance(x+Math.cos(angle)*r,z+Math.sin(angle)*r)<1.2;
      }
      if(!contact)continue;
      joined.add(p);p.g.visible=false;
      addBasin([p.x,p.z,p.R,p.R,false,.07,p.water,0,0,null,distance]);
    }
  }
  function clearMouthPlants(){
    for(const p of joined)for(const m of p.plants||[]){
      const {x,z}=m.position;
      const c=chunks.get(key(Math.floor(x/size),Math.floor(z/size)));
      const hidden=c?.blobs.some(b=>!b[4]&&!b[10]&&Math.hypot(b[0]-x,b[1]-z)<b[2]+.8);
      m.userData.editorHidden=!!hidden||!inPond(p,x,z,m.userData.type==='cattail'?.5:0);
      m.visible=!m.userData.editorHidden;
    }
  }
  land.ponds={
    clearMouthPlants,
    reset(){
      for(const p of joined){
        p.g.visible=true;
        for(const m of p.plants||[]){m.userData.editorHidden=false;m.visible=true;}
      }
      joined.clear();
      for(const c of chunks.values())clear(c);
      chunks.clear();dirty.clear();bare.clear();tail=null;
    },
    mark(){   // for undoing a stroke: how much water there was
      const was=new Map([...chunks].map(([id,c])=>[id,c.blobs.length])),with_=new Set(joined),end=tail;
      return()=>{
        for(const [id,c] of chunks){
          const n=was.get(id);
          if(n===undefined){clear(c);chunks.delete(id);dirty.delete(c);bare.delete(c);}
          else if(c.blobs.length>n){c.blobs.length=n;c.field=null;dirty.add(c);}
        }
        for(const p of [...joined])if(!with_.has(p)){
          joined.delete(p);p.g.visible=true;
          for(const m of p.plants||[]){m.userData.editorHidden=false;m.visible=true;}
          if(p.cuts.length)land.stockCuts.recheck(p);
        }
        tail=end;
      };
    },
    stamp(tool,x,z,r,y,tint,fx,fz,stream){
      // First dab of each stroke stores a zero direction. Carry distance across chunk boundaries.
      let path=null;
      if(stream){
        const prev=(fx||fz)?tail:null;
        const length=prev?Math.hypot(x-prev.x,z-prev.z):0;
        const dx=length?(x-prev.x)/length:fx,dz=length?(z-prev.z)/length:fz;
        path={x,z,s:(prev?.s||0)+length,dx,dz,group:prev?.group||{}};
        if(prev){
          const ax=prev.dx+dx,az=prev.dz+dz,n=Math.hypot(ax,az);
          if(n>.001){prev.dx=ax/n;prev.dz=az/n;}
          if(prev.s===0)for(const patch of prev.group.start)dirty.add(patch);
        }else path.group.start=[];
      }
      tail=path;
      if(tool==='lake')joinStock(x,z,r);
      addBasin([x,z,r,r,tool==='restore',y,tint,fx,fz,path],path);
    },
    flush(live=false){
      if(!live){for(const c of bare)dirty.add(c);bare.clear();}
      if(!dirty.size)return;
      for(const c of dirty){
        clear(c);
        if(live)bare.add(c);
        c.field||={n:0,v:new Float64Array(3*51*51).fill(1e3)};
        c.native=c.blobs.filter(b=>b[10]);
        c.at=(x,z)=>{
          let best=-Infinity,which;
          for(const b of c.blobs)if(!b[4]){
            const d=b[10]?-b[10](x,z):b[2]-Math.hypot(b[0]-x,b[1]-z);
            if(d>=best){which=b;best=d;}
          }
          return which||c.native[0];
        };
        // Blend by distance to the two shorelines, independently of stroke sampling density.
        const color=new THREE.Color(),other=new THREE.Color();
        const wet=c.blobs.filter(b=>!b[4]),same=wet.length&&wet.every(b=>b[5]===wet[0][5]&&b[6]===wet[0][6])?{y:wet[0][5],color:color.setHex(wet[0][6])}:null;
        c.surface=(x,z)=>{
          if(same)return same;
          let pool,river,pd=-Infinity,rd=-Infinity;
          for(const b of c.blobs)if(!b[4]){
            const d=b[10]?-b[10](x,z):b[2]-Math.hypot(b[0]-x,b[1]-z);
            if(b[9]){if(d>=rd){rd=d;river=b;}}
            else if(d>=pd){pd=d;pool=b;}
          }
          const a=pool||river,b=river||pool;
          const t=pool&&river?Math.max(0,Math.min(1,.5+(rd-pd)/7)):0;
          const f=t*t*(3-2*t);
          return {y:a[5]+(b[5]-a[5])*f,color:color.setHex(a[6]).lerp(other.setHex(b[6]),f)};
        };
        const bed=lakeBed(c.blobs,size/2,seeded(9001),0x425951,c);
        c.distance=bed.distance;
        const flowing=c.blobs.some(b=>b[9]);
        if(flowing){
          const pos=bed.geo.attributes.position,uv=new Float32Array(pos.count*3);
          for(let i=0;i<pos.count;i++){
            const x=pos.getX(i),z=pos.getZ(i),near=c.at(x,z),axis=near[9];
            if(!axis||!(axis.dx||axis.dz))continue;
            const bank=-bed.distance(Math.min(x,c.x+15.9999),Math.min(z,c.z+15.9999));
            // Keep the longitudinal coordinate continuous even where flow fades at the bank.
            const span=Math.min(5,near[2]*.62+1);
            let sum=0,along=0,across=0;
            for(const b of c.blobs){
              const p=b[9];
              if(!p||p.group!==axis.group||Math.abs(p.s-axis.s)>span)continue;
              const dx=x-p.x,dz=z-p.z;
              const w=(1-Math.abs(p.s-axis.s)/span)**2/(1+dx*dx+dz*dz);
              along+=w*(p.s+dx*p.dx+dz*p.dz);
              across+=w*(dz*p.dx-dx*p.dz);
              sum+=w;
            }
            uv.set([along/sum,across/sum,Math.max(0,Math.min(1,bank/1.25))],3*i);
          }
          bed.geo.setAttribute('current',new THREE.BufferAttribute(uv,3));
        }
        const m=new THREE.Mesh(bed.geo,flowing?streamMat:pondMaterial);m.receiveShadow=true;scene.add(m);c.meshes.push(m);
        if(!live&&bed.edge.length){
          const plants=lakePlants(bed,Math.min(4,bed.edge.length/300),seeded(7811+Math.abs(c.x*123+c.z)));
          const parts=plants.land.concat(...plants.loose.filter(([type,x,z])=>
            !c.at(x,z)[10]&&(type!=='lilypad'||!c.blobs.some(b=>b[9]&&Math.hypot(x-b[0],z-b[1])<b[2]+1.5))
          ).map(a=>a[3]));
          for(const p of parts)p.pos.y+=c.surface(p.pos.x,p.pos.z).y-.07;
          if(parts.length){
            const mesh=new THREE.Mesh(bake(parts),objMat);mesh.castShadow=mesh.receiveShadow=true;
            scene.add(mesh);c.meshes.push(mesh);
          }
        }
      }
      clearMouthPlants();dirty.clear();
    },
    near(x,z){return chunks.get(key(Math.floor(x/size),Math.floor(z/size)))?.distance?.(x,z)<1.4;},   // in the water or on its bank
    level(x,z){
      const c=chunks.get(key(Math.floor(x/size),Math.floor(z/size)));
      return c?.distance?.(x,z)<0?c.surface(x,z).y:-Infinity;
    }
  };
}
const _pondV = new THREE.Vector3();
function inPond(p, x, z, margin = 0) {
  if (Math.hypot(x - p.x, z - p.z) > p.R + margin) return false;
  p.g.worldToLocal(_pondV.set(x, 0, z));
  return p.distance(_pondV.x, _pondV.z) <= margin;
}
{
  let pr = seeded(48271);
  const prr = (a, b) => a + pr() * (b - a), ppick = (a) => a[Math.floor(pr() * a.length)];
  const cr = seeded(70913);   // pond contents, kept apart so the ponds themselves stay where they are
  const waterMat = pondMaterial;
  // 7 shapes x 5 sizes, mixed: every pair at most once, in a shuffled list the ponds take in turn.
  // Sizes are water areas, as multiples of the old average pond (about 170 m²), from a puddle-sized half
  // up to 4x; each pond's outline is scaled until its water covers its size's area (give or take 8%).
  const POND_COUNT = 18, OLD_POND_AREA = 170;
  const SIZES = { tiny: 0.5, small: 1, medium: 1.7, large: 2.5, huge: 4 };
  const waterArea = (blobs) => {   // area of the union of the ovals, by sampling a grid over it
    const ext = Math.max(...blobs.map(([bx, bz, sx, sz]) => Math.hypot(bx, bz) + Math.max(sx, sz))), step = ext / 60;
    // (thousands of ponds are measured before all have found room, so each oval's distances across the grid are worked out
    // once. The sums must stay exactly these: a different last digit would move the ponds, and the map edits by them.)
    const at = []; for (let v = -ext; v <= ext; v += step) at.push(v);
    const m = at.length, inside = (v, b, s) => ((v - b) / s) ** 2;
    let n = 0;
    for (let i = 0; i < m; i++) {
      // each oval covers one unbroken run of this row: find its two ends, then count what the runs cover together
      const runs = [];
      for (const [bx, bz, sx, sz] of blobs) {
        const X = inside(at[i], bx, sx);
        if (X > 1) continue;
        const wet = (j) => j >= 0 && j < m && X + inside(at[j], bz, sz) <= 1, half = Math.sqrt(1 - X) * sz;
        let a = Math.max(0, Math.floor((bz - half + ext) / step) - 1), b = Math.min(m - 1, Math.ceil((bz + half + ext) / step) + 1);
        while (a <= b && !wet(a)) a++;
        while (b >= a && !wet(b)) b--;
        if (a <= b) runs.push([a, b]);
      }
      runs.sort((p, q) => p[0] - q[0]);
      let end = -1;
      for (const [a, b] of runs) if (b > end) { n += b - Math.max(a, end + 1) + 1; end = b; }
    }
    return n * step * step;
  };
  const SHAPES = {
    // nearly round, with a couple of soft bulges
    round: (R) => { const b = [[0, 0, R, R * prr(0.85, 0.95)]]; for (let k = 0; k < 2; k++) { const a = pr() * Math.PI * 2; b.push([Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45, R * 0.55, R * 0.5]); } return b; },
    // a bean: two ovals side by side with a dent on one side
    kidney: (R) => [[-0.5 * R, 0, 0.62 * R, 0.6 * R], [0.5 * R, 0, 0.62 * R, 0.58 * R], [0, 0.28 * R, 0.5 * R, 0.4 * R]],
    // long and narrow, with a slight bend
    long: (R) => [[-0.85 * R, -0.12 * R, 0.55 * R, 0.38 * R], [0, 0.08 * R, 0.65 * R, 0.42 * R], [0.82 * R, -0.02 * R, 0.55 * R, 0.36 * R]],
    // a stretched oval with one soft bulge
    oval: (R) => [[0, 0, 1.35 * R, prr(0.65, 0.8) * R], [prr(-0.5, 0.5) * R, 0.25 * R, 0.6 * R, 0.5 * R]],
    // a teardrop: round at one end, narrowing to a point
    teardrop: (R) => [[0, 0, 0.8 * R, 0.75 * R], [0.75 * R, 0, 0.5 * R, 0.42 * R], [1.25 * R, 0, 0.32 * R, 0.24 * R], [1.6 * R, 0, 0.18 * R, 0.13 * R]],
    // a crescent: a curved arc of water
    crescent: (R) => { const b = []; for (let k = 0; k < 11; k++) { const a = -1.9 + k * 0.38, w = 0.2 + 0.2 * Math.sin((k / 10) * Math.PI); b.push([Math.cos(a) * R, Math.sin(a) * R, w * R, w * R]); } return b; },
    // a dog-leg: a long arm that bends off at a corner
    dogleg: (R) => [[-0.75 * R, 0, 0.7 * R, 0.4 * R], [0.1 * R, 0.05 * R, 0.5 * R, 0.42 * R], [0.5 * R, 0.55 * R, 0.42 * R, 0.6 * R], [0.55 * R, 1.1 * R, 0.36 * R, 0.5 * R]],
    // irregular: a main pool with a few random overlapping lobes, no two alike
    irregular: (R) => { const b = [[0, 0, R, prr(0.7, 0.9) * R]]; for (let k = 0; k < 2 + Math.floor(pr() * 3); k++) { const a = pr() * Math.PI * 2, d = prr(0.4, 0.8) * R; b.push([Math.cos(a) * d, Math.sin(a) * d, prr(0.4, 0.7) * R, prr(0.35, 0.6) * R]); } return b; },
  };
  const combos = [];
  for (const shape in SHAPES) for (const size in SIZES) combos.push([shape, size]);
  for (let k = combos.length - 1; k > 0; k--) { const j = Math.floor(pr() * (k + 1)); [combos[k], combos[j]] = [combos[j], combos[k]]; }
  // the north tile's ponds first (as they always were), then the south tile's from their own numbers
  // ...and then the east strip's, a few in each half, from their own numbers
  for (const [oz, south, count, xa, xb, ps] of [[0, 20, POND_COUNT, -LIMIT, LIMIT], [TILE, 75, 14, -LIMIT, LIMIT, 48271 + 7],
    [0, 20, 4, LIMIT + 5, EAST_X, 48271 + 13], [TILE, 75, 4, LIMIT + 5, EAST_X, 48271 + 19]]) {
  if (ps) pr = seeded(ps);
  for (let i = 0, tries = 0; i < count && tries < 4000; tries++) {
    const [shape, size] = combos[(i + (oz ? 11 : 0)) % combos.length];
    const unit = SHAPES[shape](1), want = OLD_POND_AREA * SIZES[size] * prr(0.92, 1.08);
    const R = Math.sqrt(want / waterArea(unit));
    const blobs = unit.map(([bx, bz, sx, sz]) => [bx * R, bz * R, sx * R, sz * R]);
    const ext = Math.max(...blobs.map(([bx, bz, sx, sz]) => Math.hypot(bx, bz) + Math.max(sx, sz))) + 1.4;   // to the edge of the mud bank
    let x = prr(xa + 20 + ext, xb - 20 - ext), z = oz + prr(-LIMIT + 20 + ext, LIMIT - south - ext);
    [x, z] = offRoad(x, z, ext);   // a pond on the road slides off it
    if (Math.hypot(x, z - oz) < 30 + ext || !free(x, z, ext, 3) || ponds.some((p) => Math.hypot(p.x - x, p.z - z) < p.R + ext + 20)) continue;
    const k = Math.sqrt(SIZES[size]);   // how much wider than a small pond: more scum and reeds to go round
    const water = ppick([0x425951,0x45584a,0x465952,0x40534b]);
    // Keep later lakes at their saved coordinates and headings. The old generator
    // consumed seven random values per pad and a variable count per reed head.
    for(let n=0;n<Math.round(5*k)*7;n++) pr();
    for(let c=0;c<Math.round(4*k);c++) {
      pr(); pr();
      for(let i=0;i<6;i++) {
        for(let j=0;j<6;j++) pr();
        if(pr()<.4) pr();
      }
    }
    const lr=seeded(9001+ponds.length*131), bed=lakeBed(blobs,ext,lr,water);
    const {land,loose}=lakePlants(bed,k,lr);
    const ry = pr() * Math.PI * 2;
    const g = new THREE.Group();
    const lm = new THREE.Mesh(bake(land), objMat), wm = new THREE.Mesh(bed.geo, waterMat);
    lm.receiveShadow = wm.receiveShadow = true; lm.castShadow = true;
    g.add(lm, wm);
    g.position.set(x, 0, z); g.rotation.y = ry;
    scene.add(g);
    g.updateMatrixWorld();
    // each pad and clump, recentred on its own spot, to be placed as a thing (pondThings, again on every reset)
    const loosen = loose.map(([type, lx, lz, parts]) => {
      const c = new THREE.Vector3(lx, 0, lz);
      return { type, parts: parts.map((p) => ({ ...p, pos: p.pos.clone().sub(c) })), at: g.localToWorld(c.clone()), ry, ph: Math.abs(lx * 7.3 + lz * 3.1) % 6 };
    });
    // what's in it: 1-5 fish; in some ponds 1-3 frogs and in some 1-2 turtles; maybe one each of a soggy boot, a rusty bike, a rusty shopping cart
    const stock = Array(1 + Math.floor(cr() * 5)).fill('fish');
    for (const junk of ['boot', 'bike', 'cart']) if (cr() < 0.4) stock.push(junk);
    if (cr() < 0.6) stock.push(...Array(1 + Math.floor(cr() * 3)).fill('frog'));
    if (cr() < 0.45) stock.push(...Array(1 + Math.floor(cr() * 2)).fill('turtle'));
    ponds.push({ blobs,cuts:[],wm,lm,water,originalBed:bed,bedSeed:9001+ponds.length*131,x, z, R: ext, shape, size, g, distance: bed.distance, bank: bed.bank, map: bed.map, stock, items: [...stock], timer: 0, loose: loosen, pads: [] });
    pondThings(ponds[ponds.length - 1]);
    i++;
  }
  }
  // clear the grass tufts that would poke up through the water or the mud
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < tuftMesh.count; i++) {
    tuftMesh.getMatrixAt(i, m); m.decompose(p, q, s);
    if (ponds.some((o) => inPond(o, p.x, p.z, 1.4))) { s.setScalar(0); tuftMesh.setMatrixAt(i, m.compose(p, q, s)); }
  }
  tuftMesh.instanceMatrix.needsUpdate = true;
}

// A pond's lily pads and reed clumps, each a thing of its own the storm can pick up (growth only), placed where
// the pond's builder put them (no draws from the map's random numbers). Built again when the zone is reset.
// Preserve the stock pond's seed and original meshes across editor replay.
{
  const dirty=new Set();
  function update(p){
    const bed=p.cuts.length?lakeBed([...p.blobs,...p.cuts],p.R,seeded(p.bedSeed),p.water):p.originalBed;
    if(p.wm.geometry!==p.originalBed.geo)p.wm.geometry.dispose();
    p.wm.geometry=bed.geo;p.distance=bed.distance;p.map=bed.map;p.bank=bed.bank;
    if(!p.stones)p.stones=p.lm.geometry;
    if(p.lm.geometry!==p.stones)p.lm.geometry.dispose();
    if(!p.cuts.length)p.lm.geometry=p.stones;
    else{
      const copy=p.stones.clone(),pos=copy.attributes.position;
      for(let i=0;i<pos.count;i+=3)if(p.cuts.some(([x,z,r])=>Math.hypot(pos.getX(i)-x,pos.getZ(i)-z)<r)){
        for(let j=i;j<i+3;j++)pos.setXYZ(j,0,0,0);
      }
      p.lm.geometry=copy;
    }
    for(const m of p.plants||[]){
      m.userData.editorHidden=!inPond(p,m.position.x,m.position.z,m.userData.type==='cattail'?.5:0);
      m.visible=!m.userData.editorHidden;
    }
  }
  land.stockCuts={
    mark(){const was=ponds.map(p=>p.cuts.length);return()=>ponds.forEach((p,i)=>{if(p.cuts.length>was[i]){p.cuts.length=was[i];dirty.add(p);}});},   // for undoing a stroke
    recheck:p=>dirty.add(p),
    cut(x,z,r){
      for(const p of ponds)if(Math.hypot(x-p.x,z-p.z)<p.R+r){
        const v=p.g.worldToLocal(new THREE.Vector3(x,0,z));
        p.cuts.push([v.x,v.z,r,r,true]);dirty.add(p);
      }
    },
    flush(){for(const p of dirty)update(p);dirty.clear();},
    reset(){for(const p of ponds)if(p.cuts.length){p.cuts=[];dirty.add(p);}}
  };
}
function pondThings(p) {
  p.plants=[];
  p.pads = [];
  for (const { type, parts, at, ry, ph } of p.loose) {
    const T = TYPES[type], m = new THREE.Mesh(bake(parts), objMat);
    m.castShadow = type === 'cattail'; m.receiveShadow = true;
    m.position.set(at.x, 0, at.z); m.rotation.y = ry;
    m.userData = { type, parts, req: T.req, gain: T.gain, r: T.r, large: false, rx: 0, rz: 0, y0: 0, roll: 0, ph, scrap: 0 };
    scene.add(m);
    things.push(m);
    p.plants.push(m);
    if(p.cuts.length&&!inPond(p,at.x,at.z,type==='cattail'?.5:0)){m.visible=false;m.userData.editorHidden=true;}
    if (type === 'lilypad') p.pads.push(m);
  }
}

// ---------- Tornado ----------
const st = { p: new THREE.Vector3(), v: new THREE.Vector3(), mass: 0, lvl: 0, vis: 0, destroyed: 0, shake: 0, weak: 0, wet: 0, base: 0 };
const DUST_OUT = SWIRL.reach;   // how far the dust round its foot reaches, in funnel widths
for (let i = 0; i < 8600; i++) rand();   // (numbers the first funnel drew: everything placed after it stays where it is)
const storm = createFunnel(scene, { sunDir: () => SUN_DIR, sun, hemi }), stormTint = new THREE.Color(), stormDust = new THREE.Color(), stormCloud = new THREE.Color();   // what it looks like: funnel.js

// colours by level, dust devil then EF0 to EF5: the funnel goes from earthy tan to charcoal, the dust round its foot from tan to a dull brown, the
// cloud from pale to slate. (All a touch warmer than they look: the picture's grade cools the shade, and true greys come out purple.)
const TINT = [0xcda468, 0xa98a62, 0x92877c, 0x7c7872, 0x676562, 0x545351, 0x434342].map((c) => new THREE.Color(c));
const DUST_TINT = [0xa97e46, 0xa07a48, 0x967650, 0x8b7152, 0x7f6a50, 0x73614b, 0x675845].map((c) => new THREE.Color(c));
const CLOUD_TINT = [0xa6a39d, 0xa6a39d, 0xa09d98, 0x918f8b, 0x81807d, 0x727170, 0x646463].map((c) => new THREE.Color(c));
const OPAC = [0.4, 0.66, 0.9, 1];
const tintAt = (l, out, from = TINT) => { const i = clamp(Math.floor(l), 0, from.length - 2); return out.copy(from[i]).lerp(from[i + 1], clamp(l - i, 0, 1)); };

// shape helpers, refreshed each frame from the visible level
let H = HEIGHT[0], W = WIDTH[0], kT = 0;
const funnelR = (h) => W * (0.55 + 0.9 * h + kT * 4 * h * h * h);
const lean = { x: 0, z: 0 };
function axisAt(h, t, out) {
  const k = h * h;
  const wob = 0.06 * (1 + 2.5 * st.weak);   // a weakened storm wobbles about
  out.x = st.p.x + lean.x * k + Math.sin(t * 1.3 + h * 4) * wob * H * h;
  out.z = st.p.z + lean.z * k + Math.cos(t * 1.1 + h * 3) * wob * H * h;
  return out;
}

// ---------- Breaking things apart ----------
const pieces = [];
const _o = { x: 0, z: 0 };
// ---------- Pickups: dragged in, lifted, swirled, then counted ----------
// Nothing vanishes when the storm touches it. It's dragged across the ground toward the funnel (tipping and hopping;
// the heavier, the slower), lifts off, spirals up to its orbit, and only once it has gone round a moment does it
// count as collected: growth, the pickup list, the DESTROYED count and Fling/Hurl ammo. Heavy things orbit low and
// slow at full size. Weights, weight classes and lift thresholds: PHYS in config.js.
PHYS.weight.frog ??= 0.1; PHYS.weight.turtle ??= 0.4;   // (pond animals: light, like the fish)
const weightOf = (type) => PHYS.weight[type] ?? 1;
const classOf = (type) => { const w = weightOf(type); return PHYS.classes.find((c) => w < c.max) || PHYS.classes.at(-1); };
const liftLevel = (type) => Math.max((PHYS.lift[type] ?? 0) * PHYS.liftMult, FRIENDS[type] ? 1 : 0);   // (nothing smaller than an EF0 ever takes the Dusty Drifter or the Lonely Lookout)
const pulled = [];                    // being dragged along the ground toward the funnel
const CATCH_AFTER = 0.5, DRAG_MAX = 2;   // s after lift-off it counts; most s a heavy thing is dragged before it lifts
const held = [], HELD_SHOWN = 60;     // swirling; past this many light ones, the oldest fade out (they stay in the inventory)
// large storage spoken for: stored, swirling, or on the way in
const bigAboard = () => big.length + pulled.filter((g) => g.userData.large).length + held.filter((g) => g.userData.large && !g.userData.caught).length;
const _qt = new THREE.Quaternion();

// the storm has hold of a thing standing on the map
function pullIn(g) {
  if(g.userData.mapId)hooks.room?.removed(g.userData.mapId);
  const u = g.userData;
  u.cls = classOf(u.type);
  u.pull = { t: 0, v: new THREE.Vector3(), axis: new THREE.Vector3() };
  u.rot0 = g.quaternion.clone();
  u.yaw = g.rotation.y;   // (which way it faced, for fences while it is dragged)
  delete u.car;   // (a car taken off the road stays off it)
  delete u.from;
  u.y0 = u.y0 ?? g.position.y;
  u.roll = 0;
  u.shaking = false;
  pulled.push(g);
}
function updatePulled(dt, t) {
  for (let i = pulled.length - 1; i >= 0; i--) {
    const g = pulled[i], u = g.userData, p = u.pull, c = u.cls;
    p.t += dt;
    const dx = st.p.x - g.position.x, dz = st.p.z - g.position.z, d = Math.hypot(dx, dz) + 1e-6;
    const reach = W * 1.3 + 0.35 + CELL + u.r * 0.6;
    if (d > reach * 1.8) {   // the storm moved off: it settles where it is
      pulled.splice(i, 1);
      g.quaternion.copy(u.rot0);
      g.position.y = u.y0;
      things.push(g);
      continue;
    }
    // dragged toward the funnel and a little way round it
    const inx = dx / d, inz = dz / d, acc = (8 + st.vis * 4) * c.drag;
    p.v.x += (inx + inz * 0.5) * acc * dt;
    p.v.z += (inz - inx * 0.5) * acc * dt;
    p.v.multiplyScalar(Math.exp(-1.5 * dt));
    const nx = g.position.x + p.v.x * dt, nz = g.position.z + p.v.z * dt;
    // cattle dragged over the ground stop at a standing fence (they strain against it until it gives, or they are
    // lifted clear over it)
    if (u.cow && cowFence(g, nx, nz, u.yaw) < Math.min(COW_FENCE, cowFence(g, g.position.x, g.position.z, u.yaw))) p.v.set(0, 0, 0);
    else { g.position.x = nx; g.position.z = nz; }
    // tipping toward the funnel as it goes, and hopping over the ground
    const ramp = Math.min(1, p.t * 1.5);
    p.axis.set(inz, 0, -inx);
    _qt.setFromAxisAngle(p.axis, c.tip * ramp + Math.sin(t * 13 + u.ph) * 0.06 * c.drag);
    g.quaternion.copy(u.rot0).premultiply(_qt);
    g.position.y = u.y0 + Math.abs(Math.sin(t * (6 + 6 * c.drag) + u.ph)) * 0.25 * c.drag * ramp;
    // at the core (or after being dragged long enough) it lifts off and starts to swirl
    if (d < funnelR(0) * 0.9 + 0.3 + u.r * 0.5 || p.t > (whisked(u.type) ? .15 : Math.min(1.6 / c.drag, DRAG_MAX))) {
      pulled.splice(i, 1);
      hold(g, true);
    }
  }
}
// start a thing swirling up the funnel from where it is; `count`: it counts toward DESTROYED once caught
function hold(g, count) {
  const u = g.userData, c = u.cls || (u.cls = classOf(u.type));
  const dx = g.position.x - st.p.x, dz = g.position.z - st.p.z;
  u.held = { a: Math.atan2(dz, dx), r: Math.hypot(dx, dz), t: 0, rise: rr(...c.rise), top: rr(...c.top), y0: g.position.y, s: rr(0.8, 1.3),
    spin: new THREE.Vector3(rr(-4, 4), rr(-4, 4), rr(-4, 4)).multiplyScalar(c.spin / (1 + u.r)) };
  u.count = count;
  u.caught = false;
  u.fading = 0;
  held.push(g);
  knockOut(g);
  // cattails are whisked straight in and out of sight: never left swirling
  if (QUICK.has(u.type)) { Object.assign(u.held, { rise: QUICK_TIME, top: 0.35, quick: true }); u.fading = QUICK_TIME; return; }
  // what can't be flung or hurled is drawn into the vortex and is gone: only its place in the inventory is left
  if (whisked(u.type)) { Object.assign(u.held, { quick: true, whisk: WHISK_TIME, rise: WHISK_TIME, top: 0.35 }); u.fading = WHISK_TIME; return; }   // (as tall as the dust devil itself)
  if (neverThrown(u.type)) { u.held.absorb = true; u.fading = ABSORB_TIME; return; }
  // only so many of each kind swirl in view (dust devil 1, EF0 2, EF1 and up 3): the oldest of its kind fades out
  const same = held.filter((h) => h.userData.type === u.type && !h.userData.fading);
  for (let k = 0; k < same.length - shownPerType(); k++) same[k].userData.fading = PHYS.fadeTime;
  let shown = 0;
  for (const h of held) if (!h.userData.large && !h.userData.fading) shown++;
  if (shown > HELD_SHOWN) held.find((h) => !h.userData.large && !h.userData.fading).userData.fading = PHYS.fadeTime;
}
const QUICK = new Set(['cattail']), QUICK_TIME = 0.35;   // seconds from the ground to gone
const whisked = (type) => type === 'scarecrow' && st.lvl < 1, WHISK_TIME = 0.4;   // the same for something far too big to be seen in so small a storm, shrinking all the way
const ABSORB_TIME = 0.8;   // seconds from the ground to gone, shrinking away over the last PHYS.fadeTime of them
const neverThrown = (type) => NO_AMMO.has(type) || NOT_HELD.has(type) || SPECIAL_ITEMS.has(type);
const shownPerType = () => Math.min(3, Math.floor(st.lvl) + 1);
// Structures that go whole once the storm is big enough (water towers, from EF1): below that the wind strips them
// piece by piece; from then on it leaves them standing and carries the lot off into large storage. Thrown things
// still break them at any size, and one that's been knocked over is just wreckage for the wind again.
function liftWhole(t, reach0) {
  for (const S of D.structures) {
    if (!S.keyPc || S.done) continue;
    const T = TYPES[S.name];
    S.calm = st.lvl >= liftLevel(S.name) && D.intact(S);
    if (!S.calm || !started) continue;
    const dx = S.origin.x - st.p.x, dz = S.origin.z - st.p.z, reach = reach0 + T.r * 0.6;
    if (dx * dx + dz * dz > reach * reach) continue;
    if (bigAboard() >= bigMax()) { storageFull(t); continue; }   // (Hurl full: it stays standing)
    const { parts, gain } = D.takeWhole(S, S.origin);
    const g = new THREE.Mesh(bake(parts), objMat);
    g.castShadow = true;
    g.position.copy(S.origin);
    g.userData = { type: S.name, parts, req: T.req, gain, r: T.r, large: true, rx: 0, rz: 0, y0: S.origin.y, roll: 0, ph: Math.random() * 6 };
    scene.add(g);
    D.fx('dust', S.origin, 6);
    D.fx('crunch', S.origin, 0.8);
    st.shake = Math.max(st.shake, 0.4);
    pullIn(g);
  }
}
// it has gone round long enough: now it counts, grows the storm, and can be thrown
function caught(g) {
  const u = g.userData;
  u.caught = true;
  grow(u.gain || 0);
  const entry = { type: u.type, mesh: g, large: !!u.large };
  u.entry = entry;
  if (NOT_HELD.has(u.type)) { if (u.count) collected(u.type, entry); return; }   // never stored
  if (u.large) big.push(entry);
  if (u.count) { collected(u.type, entry); return; }
  pickup(u.type, !!u.large);
  if (SPECIAL_ITEMS.has(u.type)) specials.push(entry);
  else if (NO_AMMO.has(u.type)) kept.push(entry);
  else if (!u.large) ammo.push(entry);
  updateBar();
}
// While the storm is over a pond it has a chance, every half second, of sucking up one thing still in it.
const POND_TRY = 0.5, POND_CHANCE = 0.45;
function fishPonds(dt) {
  if (!started) return;
  for (const p of ponds) {
    if (!p.items.length) continue;
    if (!inPond(p, st.p.x, st.p.z, W * 1.3)) { p.timer = 0; continue; }
    p.timer += dt;
    if (p.timer < POND_TRY) continue;
    p.timer = 0;
    if (Math.random() > POND_CHANCE) continue;
    const type = p.items.splice(Math.floor(Math.random() * p.items.length), 1)[0];
    gather(type, new THREE.Vector3(st.p.x + rr(-1, 1), 0.1, st.p.z + rr(-1, 1)));
  }
}
// something the storm picks up that isn't standing on the map (a plank off a barn, a fish from a pond):
// it joins the swirl where it is, and once caught the pickup list and the Fling ammo, but not the DESTROYED count
function gather(type, at, parts = TYPES[type].build({}), gain = TYPES[type].gain) {
  const T = TYPES[type];
  const g = new THREE.Mesh(bake(parts), objMat);
  g.castShadow = true;
  g.userData = { type, parts, r: T.r, gain, large: !!T.large };
  g.position.copy(at).setY(Math.min(at.y, H * 0.5));
  scene.add(g);
  hold(g, false);
}
// A clump of cattails: each stalk within reach is pulled out on its own; the clump is redrawn without it.
// Returns false once the last one is gone.
function pluck(g, reach) {
  const u = g.userData, plants = new Map(), gone = new Set();
  g.updateMatrixWorld();
  for (const p of u.parts) { if (!plants.has(p.stalk)) plants.set(p.stalk, []); plants.get(p.stalk).push(p); }
  for (const [id, parts] of plants) {
    const root = parts[0].pos, at = root.clone().applyMatrix4(g.matrixWorld);
    if (Math.hypot(at.x - st.p.x, at.z - st.p.z) > reach) continue;
    gone.add(id);
    gather(u.type, at, parts.map((p) => ({ ...p, pos: p.pos.clone().sub(root) })));
  }
  if (!gone.size) return true;
  u.parts = u.parts.filter((p) => !gone.has(p.stalk));
  if (!u.parts.length) return false;
  g.geometry.dispose();
  g.geometry = bake(u.parts);
  return true;
}
// counts toward DESTROYED, shows in the pickup list and becomes something to Fling
// (barns and the like only count: the storm keeps their planks, never the building itself, so they can't be flung or hurled)
const NOT_HELD = new Set(['barn', 'farmhouse', 'cabin', 'lookout', 'derrick', 'windmill', 'pumpjack', 'gasstore', 'gascanopy', 'gassign', 'motel', 'motelsign', 'diner', 'lodge', 'bikerbar', 'dock', 'mine']);
// small stuff that only feeds the storm: it grows you, vanishes into the vortex, is counted in the statistics and is part of
// the storm's makeup (in `kept`, listed in the inventory), but never becomes ammo
const NO_AMMO = new Set(['tumbleweed', 'bone', 'meat', 'ribs', 'debris', 'fish', 'frog', 'turtle', 'lilypad', 'cattail']);
const kept = [];
function collected(type, entry) {
  if (entry && NOT_HELD.has(type)) tally.razed++;   // (swallowed whole; what's built of pieces is counted when it's wrecked)
  if (STRUCTURES.has(type)) stat(type);   // (everything else is counted by pickup())
  st.destroyed++;
  if (NOT_HELD.has(type) || (!entry && (type === 'silo' || type === 'watertower' || type === 'outhouse'))) return;   // (torn down by the wind: counted, not kept; carried off whole, it's for Hurl)
  pickup(type, !!entry?.large);
  if (SPECIAL_ITEMS.has(type)) specials.push(entry || { type, mesh: null });
  else if (NO_AMMO.has(type)) kept.push(entry || { type, mesh: null });
  else if (!entry?.large) ammo.push(entry || { type, mesh: null });
  updateBar();
}
function updateHeld(dt, t) {
  for (let i = held.length - 1; i >= 0; i--) {
    const g = held[i], q = g.userData.held, u = g.userData, c = u.cls;
    q.t += dt;
    const f = clamp(q.t / q.rise, 0, 1), e = 1 - (1 - f) ** 2;
    const top = Math.max(q.top, u.large ? (u.r * 0.6 + 0.6) / H : 0);   // heavy things clear the ground by their own size
    const hf = clamp(q.y0 / H + (top - q.y0 / H) * e, 0, 1);
    const fr = funnelR(hf);
    // light things ride in the funnel; bigger ones go round its outside at full size instead of squeezing in
    const want = q.quick || q.absorb ? fr * (q.quick ? 0.4 : 0.25) : fr * 0.85 + 0.2 + (c.name === 'light' ? 0 : u.r * 0.7);
    q.r += (want - q.r) * Math.min(1, dt * (q.quick ? 10 : q.absorb ? 6 : 3));
    q.a += dt * c.spin * (5 + 3 * q.s) / (0.5 + q.r * 0.3);
    axisAt(hf, t, _o);
    g.position.set(_o.x + Math.cos(q.a) * q.r, hf * H + st.base, _o.z + Math.sin(q.a) * q.r);
    if (st.slope && hf < 0.5) g.position.y = Math.max(g.position.y, groundTop(g.position.x, g.position.z) + 0.3);
    g.rotation.x += q.spin.x * dt; g.rotation.y += q.spin.y * dt; g.rotation.z += q.spin.z * dt;
    // it counts (growth, pickup list, ready to Fling or Hurl) a moment after it leaves the ground, not once it has
    // finished climbing the funnel
    if (!u.caught && q.t >= CATCH_AFTER) caught(g);
    if (u.fading) {   // one too many to draw: it fades out, still in the inventory
      u.fading -= dt;
      if (u.fading > 0) { g.scale.setScalar(Math.min(1, u.fading / (q.whisk ?? (q.quick ? QUICK_TIME : PHYS.fadeTime)))); continue; }
      if (!u.caught) caught(g);
      held.splice(i, 1);
      if (u.entry) { u.entry.mesh = null; if (TYPES[u.type].structure) u.entry.parts = u.parts; }   // (a building carried off whole is thrown as the same one)
      scene.remove(g); g.geometry.dispose();
    }
  }
}
// break a whole object into pieces that burst away from `center`
function shatter(g, center, power) {
  g.updateMatrixWorld();
  for (const p of g.userData.parts) {
    const m = new THREE.Mesh(bake([{ ...p, pos: ZERO, quat: IDQ }]), objMat);
    m.castShadow = true;
    m.position.copy(p.pos).applyMatrix4(g.matrixWorld);
    m.quaternion.copy(g.quaternion).multiply(p.quat);
    const out = m.position.clone().sub(center).setY(0);
    if (out.lengthSq() < 0.01) out.set(rr(-1, 1), 0, rr(-1, 1));
    out.normalize().multiplyScalar(power * rr(0.6, 1.2));
    const big = Math.max(p.scale.x, p.scale.y, p.scale.z);
    m.userData = { t: 0, fly: true, v: out.setY(power * rr(0.5, 1)),
      spin: new THREE.Vector3(rr(-8, 8), rr(-8, 8), rr(-8, 8)).multiplyScalar(1 / (1 + big * 0.4)) };
    scene.add(m);
    pieces.push(m);
  }
  scene.remove(g);
  g.geometry.dispose();
}
function grow(g) {
  if (TUNE.lockSize) return;
  g *= (ZONE.yield.find(([l]) => st.lvl >= l) ?? [0, 1])[1];   // (outgrowing this zone: its things give less)
  st.mass = Math.max(st.mass, Math.min(MASS_CAP, st.mass + g * TUNE.growth));   // (never shrinks a storm set above the zone cap)
  st.lvl = massToLvl(st.mass);
}
// lose growth (down to a fresh dust devil): the storm shrinks back, a category at a time if it comes to that
function shrink(g) {
  if (TUNE.lockSize || g <= 0) return;
  st.mass = Math.max(0, st.mass - g);
  st.lvl = massToLvl(st.mass);
}
// jump straight to a size (0 = fresh dust devil ... 6.999 = top of EF5)
function setLevel(l) {
  l = clamp(l, 0, MAX_LVL);
  st.mass = tbl(MASS, l); st.lvl = st.vis = l;
}
function updatePieces(dt, t) {
  for (let i = pieces.length - 1; i >= 0; i--) {
    const m = pieces[i], q = m.userData;
    q.t += dt;
    m.rotation.x += q.spin.x * dt; m.rotation.y += q.spin.y * dt; m.rotation.z += q.spin.z * dt;
    if (!q.fly) {
      const f = clamp(q.t / q.life, 0, 1);
      const y = q.y0 + (q.top - q.y0) * (1 - (1 - f) ** 2);
      const hf = clamp(y / H, 0, 1);
      q.r += (funnelR(hf) * 0.9 + 0.2 - q.r) * Math.min(1, dt * 3);
      q.a += dt * (5 + 3 * q.s) / (0.5 + q.r * 0.3);
      axisAt(hf, t, _o);
      m.position.set(_o.x + Math.cos(q.a) * q.r, y + st.base, _o.z + Math.sin(q.a) * q.r);
      if (q.t >= q.life) {
        q.fly = true;
        const tang = ((5 + 3 * q.s) / (0.5 + q.r * 0.3)) * q.r * 0.7;
        const out = 3 + H * 0.25;
        q.v.set(-Math.sin(q.a) * tang + Math.cos(q.a) * out, rr(1, 4) + H * 0.1, Math.cos(q.a) * tang + Math.sin(q.a) * out).add(st.v);
        q.t = 0;
      }
    } else {
      q.v.y -= 18 * dt;
      m.position.addScaledVector(q.v, dt);
      const floor = landTop(m.position.x, m.position.z);
      if (q.sunk) { q.v.set(0, -0.8, 0); q.t += dt; }
      else if (m.position.y < floor + 0.05) {
        if (floor <= WATER_Y + 1e-3) { q.sunk = true; D.fx('splash', m.position.setY(WATER_Y), 0.4); }   // into the sea
        else { m.position.y = floor + 0.05; q.v.multiplyScalar(0.6); q.v.y = Math.abs(q.v.y) * 0.3; }
      }
      const k = 1 - smooth(q.t, 0.9, 1.6);
      m.scale.setScalar(Math.max(0.001, k));
      if (k <= 0) { scene.remove(m); m.geometry.dispose(); pieces.splice(i, 1); }
    }
  }
}

// ---------- Input ----------
const keys = new Set();
let camYaw = 0, started = false;
const $ = (id) => document.getElementById(id);
const startEl = $('start');
function start() {
  if (started) return;
  started = true;
  startEl.remove();
  $('minimap').hidden = false;   // the minimap only appears once the game is on
  document.body.classList.add('playing');   // and so do the action bar, statistics and inventory buttons
  initAudio();
  toast('ZONE 1 · ' + ZONE.name, '', 'zonetoast');
}
const typing = (e) => e.target instanceof Element && e.target.closest('input:not([type=range]):not([type=checkbox]), select, textarea');   // dev-menu fields
addEventListener('keydown', (e) => {
  if (typing(e) || e.target.closest?.('dialog[open]')) return;
  if (e.target.closest?.('.dev button,.dev summary,input') && ['Space','Enter','NumpadEnter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) return;
  if (e.code === 'F3') { e.preventDefault(); D.toggleDebug(); return; }
  const playing = started;   // (the key that starts the game doesn't also Surge)
  start(); keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  // 1, 2 and 3 only ever arm Fling, Hurl or Special (pressing the key again keeps it armed); clicking the button still toggles
  if (e.code === 'Digit1' && !e.repeat) { setArmed('fling'); relock('fling'); }
  if (e.code === 'Digit2' && !e.repeat) { setArmed('hurl'); relock('hurl'); }
  if (e.code === 'Digit3' && !e.repeat) { setArmed('special'); relock('special'); }
  if (e.code === 'KeyR' && !e.repeat) discharge();
  if (e.code === 'KeyC' && !e.repeat) setInventory(!invOpen);
  if (e.code === 'KeyI' && !e.repeat) setInfo(!infoOpen);
  if (e.code === 'KeyM' && !e.repeat) setMap(!mapOpen);   // the zone map
  if (e.code === 'KeyO' && !e.repeat) setOptions(!optsOpen);
  if (e.code === 'Space' && playing && !e.repeat && !TUNE.freeCam) surge();
  if (e.code === 'Escape') { setInventory(false); setInfo(false); setOptions(false); setMap(false); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
startEl.addEventListener('pointerdown', start);

// mouse: hold right button and drag to turn the camera
let rmb = false, rmbX = 0;
function rightDrag(e) {
  if (e.pointerType !== 'mouse') return;
  const held = started && (e.buttons & 2) !== 0;
  if (held && rmb && !TUNE.freeCam) camYaw -= (e.clientX - rmbX) * 0.008;
  rmb = held; rmbX = e.clientX;
}
addEventListener('pointermove', rightDrag);
for (const type of ['pointermove', 'pointerdown']) addEventListener(type, (e) => { Object.assign(cursor, { x: e.clientX, y: e.clientY, on: e.target === renderer.domElement }); });
document.addEventListener('pointerleave', () => { cursor.on = false; });
addEventListener('pointerup', rightDrag);
addEventListener('contextmenu', (e) => e.preventDefault());
// mouse wheel (and trackpad scroll or pinch): zoom in and out; panels on top keep their own scrolling
addEventListener('wheel', (e) => {
  if (e.target.closest && e.target.closest('.dev, .inv')) return;
  for (const R of reels) if (R.btn.contains(e.target)) { e.preventDefault(); R.wheel(e); return; }   // over Fling or Hurl it turns the button's item picker
  e.preventDefault();   // no page scroll, and no browser zoom on a trackpad pinch
  if (!started || TUNE.freeCam) return;
  const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1);
  zoomWant = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomWant * Math.exp(Math.max(-0.5, Math.min(0.5, dy * 0.0015)))));
}, { passive: false });
addEventListener('blur', () => { rmb = false; });
addEventListener('pointerdown', (e) => {
  rightDrag(e);
  if (!started || e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;   // (a finger throws on a tap: touch.js)
  if (armed) fireAt(e.clientX, e.clientY, armed);
});

// ---------- Sound: category-up sting (made on the fly, no files) ----------
// SOUND: false = the game is silent. Every sound (the level-up sting here, the creaks, crashes and clangs in
// destruct.js) plays through actx, which is never made while this is off. Set it to true to bring them all back.
const SOUND = false;
let actx = null;
function initAudio() {
  if (!SOUND) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state !== 'running') {
      actx.resume();
      // iOS only unlocks audio when something plays inside the gesture
      const s = actx.createBufferSource();
      s.buffer = actx.createBuffer(1, 1, 22050);
      s.connect(actx.destination);
      s.start(0);
    }
  } catch { actx = null; }
}
// Safari unlocks audio on the end of a tap, not its start, so keep trying until it runs
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { if (started && (!actx || actx.state !== 'running')) initAudio(); });
function sting(level) {
  if (!actx) return;
  const t0 = actx.currentTime;
  // rumble: filtered noise that sweeps down
  const len = actx.sampleRate * 1.6, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = actx.createBufferSource(); src.buffer = buf;
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t0); lp.frequency.exponentialRampToValueAtTime(70, t0 + 1.5);
  const g = actx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.7, t0 + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
  src.connect(lp).connect(g).connect(actx.destination); src.start(t0);
  // chunky square-wave fanfare, a step higher for each category
  const root = 110 * 2 ** (level / 6);
  [1, 1.5, 2, 3].forEach((mul, i) => {
    const o = actx.createOscillator(), og = actx.createGain();
    o.type = 'square'; o.frequency.value = root * mul;
    const s = t0 + i * 0.09;
    og.gain.setValueAtTime(0.0001, s); og.gain.exponentialRampToValueAtTime(0.09, s + 0.02); og.gain.exponentialRampToValueAtTime(0.0001, s + (i === 3 ? 0.9 : 0.3));
    o.connect(og).connect(actx.destination); o.start(s); o.stop(s + 1);
  });
}

// ---------- HUD ----------
let fullAt = -99;
// The alert list above the storm: every alert (warnings, "now armed", ENGAGED) in one scrolling list, newest at the
// bottom, never more than TOAST_MAX at once. A new one past that fades the top one out, and the rest slide up into
// its place (#toast .toast.leaving in index.html); each also fades on its own after `hold` ms. The same alert again
// (its numbers aside) refreshes its own line where it is rather than taking another. (SURGE! has its own place.)
const TOAST_MAX = 3;
function dropToast(el) {
  clearTimeout(el.fadeT); clearTimeout(el.goneT);
  el.classList.add('leaving'); el.style.opacity = 0;
  el.goneT = setTimeout(() => el.remove(), 700);
}
function toast(msg, cls = '', boxId = 'toast', hold = 2200, fresh = false) {   // boxId 'zonetoast': the zone title; fresh: always a new line at the bottom (the old one fades out)
  const box = $(boxId), key = cls + '|' + msg.replace(/[0-9]+/g, '#'), zone = boxId === 'zonetoast';
  let el = [...box.children].find((e) => e.dataset.key === key && !e.classList.contains('leaving'));
  if (el && fresh) { dropToast(el); el = null; }
  if (!el) {
    el = document.createElement('div'); el.dataset.key = key; el.className = 'toast ' + cls;
    box.appendChild(el);
    const live = [...box.children].filter((e) => !e.classList.contains('leaving'));
    for (let i = 0; i < live.length - (zone ? 1 : TOAST_MAX); i++) dropToast(live[i]);   // the oldest make room
    void el.offsetWidth;   // (so it fades in)
  }
  el.textContent = msg; el.style.opacity = 1;
  clearTimeout(el.fadeT); clearTimeout(el.goneT);
  // the zone title stays a second longer and fades out slower (see #zonetoast in index.html)
  if (zone) el.fadeT = setTimeout(() => { el.style.opacity = 0; el.goneT = setTimeout(() => el.remove(), 1250); }, 3200);
  else el.fadeT = setTimeout(() => dropToast(el), hold);
}

// ---------- Pickup list: red names beside the funnel, max 3 kinds, fade after 3s ----------
const NAMES = { locomotive: 'Locomotive', freightcar: 'Freight Car', coal: 'Coal', grain: 'Grain Sack', tumbleweed: 'Tumbleweed', bone: 'Bone', ribs: 'Cow ribs', skull: 'Cow Skull', deerskull: 'Deer Skull', debris: 'Debris', crate: 'Crate', wheel: 'Wagon Wheel',
  post: 'Fence Post', hay: 'Hay Bale', trough: 'Water Trough', deadtree: 'Dead Tree', barn: 'Barn', farmhouse: 'Farmhouse',
  semi: 'Semi truck', tractor: 'Rusty Tractor', mobilehome: 'Mobile Home', watertower: 'Water Tower', silo: 'Grain Silo', plank: 'Wood Plank',
  windmill: 'Windmill', derrick: 'Oil Derrick', pumpjack: 'Oil Pump', scrap: 'Scrap Metal',
  fish: 'Fish', frog: 'Frog', turtle: 'Turtle', lilypad: 'Lily Pad', cattail: 'Cattail', meat: 'Meat', boot: 'Soggy Boot', bike: 'Rusty Bike', cart: 'Rusty Shopping Cart',
  tv: 'Television', sofa: 'Sofa', bed: 'Bed', armchair: 'Armchair', nightstand: 'Bedside Table', dresser: 'Dresser', roundtable: 'Round Table', woodchair: 'Wooden Chair', painting: 'Painting', greasebucket: 'Heavy-Duty Grease', fridge: 'Refrigerator', microwave: 'Microwave', camcorder: 'Camcorder',
  tire: 'Tire', engine: 'Engine', log: 'Log', cinderblock: 'Cinder Block', junkcar: 'Junk Car', pickup: 'Vintage Pickup', sedan: 'Sedan', chopper: 'Chopper', chopper2: 'Chopper 2', chopper3: 'Chopper 3', truck: 'Pickup Truck', branch: 'Dead Branch', driftwood: 'Driftwood', rowboat: 'Rowboat', lobsterboat: 'Lobster Boat', trawler: 'Trawler', lobstertrap: 'Lobster Trap', buoy: 'Buoy',
  roughneck: 'Raging Roughneck', hayseed: 'Hysterical Hayseed', trailertrash: 'Trailer Trash', bumpkin: 'Backwoods Bumpkin', miner: 'Malevolent Miner', drifter: 'Dusty Drifter', ranger: 'Lonely Lookout', biker: 'Biker', biker2: 'Biker 2', biker3: 'Biker 3', sasquatch: 'Sasquatch', scarecrow: 'Scarecrow', stormchaser: 'Stormchaser', bear: 'Black Bear', coyote: 'Coyote', cow: 'Longhorn', speedlimit: 'Speed Limit Sign', route90: 'Route 90 Sign', outhouse: 'Outhouse',
  pine: 'Evergreen', berrybush:'Berry Bush', fieldstone:'Fieldstone', boulder: 'Boulder', orecart: 'Ore Cart', compressor: 'Air compressor', cablereel: 'Cable reel', timberpile: 'Pit timbers', drumpallet: 'Fuel drums', worklight: 'Work light', toolbench: 'Tool bench', tnt: 'TNT', plunger: 'Plunger', shack: 'Fishing Shack', cabin: 'Log Cabin', mine: 'Mine Entrance', dock: 'Dock', cow: 'Longhorn',
  gasstore: 'Gas Station', gascanopy: 'Pump Canopy', gassign: 'Gas Sign', gaspump: 'Gas Pump', icebox: 'Ice Freezer',
  flagpole: 'Flagpole', lodge: 'Lodge', bikerbar: 'The Greasy Gear', lawnchair: 'Lawn Chair', diner: "Bob's Good Grub", motel: 'Motel', motelsign: 'Motel Sign', vending: 'Vending Machine', bench: 'Bench', picnictable: 'Picnic Table', dumpster: 'Dumpster', parkstone: 'Parking Stone' };
const pickEl = $('pickups'), picks = new Map();
function dropPick(type) {
  const e = picks.get(type);
  if (!e) return;
  clearTimeout(e.fade); clearTimeout(e.gone);
  e.el.remove();
  picks.delete(type);
}
// pickup list colours: green can be flung, blue can be hurled, hot pink is a special item, grey only feeds the storm
function pickup(type, large = false) {
  if (!STRUCTURES.has(type)) stat(type);
  tally.collected++;
  if (SPECIAL_ITEMS.has(type)) meet(type);
  const use = SPECIAL_ITEMS.has(type) ? 'special' : large ? 'hurl' : NO_AMMO.has(type) ? 'feed' : 'fling';
  let e = picks.get(type);
  if (e) {
    e.n++;
    e.el.classList.remove('out', 'pulse');
    void e.el.offsetWidth;   // restart the pulse animation
    e.el.classList.add('pulse');
  } else {
    if (picks.size >= 3) dropPick(picks.keys().next().value);   // oldest kind makes room
    e = { n: 1, el: document.createElement('div') };
    picks.set(type, e);
    pickEl.appendChild(e.el);
  }
  e.el.textContent = `${NAMES[type] || type} x${e.n}`;
  e.el.className = e.el.className.replace(/\buse-\w+/g, '').trim();
  e.el.classList.add('use-' + use);
  clearTimeout(e.fade); clearTimeout(e.gone);
  e.fade = setTimeout(() => { e.el.classList.add('out'); e.gone = setTimeout(() => dropPick(type), 1500); }, 4000);
}
// Destruction announcements: bright orange, on the left of the funnel, mirroring the pickup list
// (max 3 at once, a repeat pulses and counts up, each fades 4 s after its last bump)
const wreckEl = $('wrecks'), wrecks = new Map();
// structures that announce their fall (torn down by the storm, finished off by a throw, or hurled and smashed)
const WRECK_MSG = { shack: 'FISHING SHACK WRECKED!', barn: 'BARN WRECKED!', farmhouse: 'FARMHOUSE WRECKED!', cabin: 'CABIN WRECKED!', silo: 'SILO WRECKED!', watertower: 'WATER TOWER WRECKED!', gasstore: 'GAS STATION WRECKED!', motel: 'MOTEL WRECKED!', diner: 'DINER WRECKED!', lodge: 'LODGE WRECKED!', bikerbar: 'BIKER BAR WRECKED!' };
function dropWreck(msg) {
  const e = wrecks.get(msg);
  if (!e) return;
  clearTimeout(e.fade); clearTimeout(e.gone);
  e.el.remove();
  wrecks.delete(msg);
}
function wrecked(msg) {
  let e = wrecks.get(msg);
  if (e) {
    e.n++;
    e.el.classList.remove('out', 'pulse');
    void e.el.offsetWidth;   // restart the pulse animation
    e.el.classList.add('pulse');
  } else {
    if (wrecks.size >= 3) dropWreck(wrecks.keys().next().value);
    e = { n: 1, el: document.createElement('div') };
    wrecks.set(msg, e);
    wreckEl.appendChild(e.el);
  }
  e.el.textContent = e.n > 1 ? `${msg} x${e.n}` : msg;
  clearTimeout(e.fade); clearTimeout(e.gone);
  e.fade = setTimeout(() => { e.el.classList.add('out'); e.gone = setTimeout(() => dropWreck(msg), 1500); }, 4000);
}
const _pv = new THREE.Vector3(), _pr = new THREE.Vector3();
// The pickup and wrecked lists sit at a fixed spot on the screen (where they sat beside a dust devil), whatever the
// storm's size: first lines LIST_TOP of the way down, LIST_GAP × the screen's height either side of its centre
const LIST_TOP = 0.42, LIST_GAP = 1 / 6;
function placePickups() {
  if (!picks.size && !wrecks.size) return;
  const cx = innerWidth / 2, gap = innerHeight * LIST_GAP, y = Math.round(innerHeight * LIST_TOP);
  if (picks.size) {
    const x = Math.min(cx + gap, innerWidth - pickEl.offsetWidth - 8);
    pickEl.style.transform = `translate(${Math.round(x)}px,${y}px)`;
  }
  if (wrecks.size) {   // mirrored on the left, right-aligned, row for row with the pickups
    const x = Math.max(cx - gap, wreckEl.offsetWidth + 8);
    wreckEl.style.transform = `translate(${Math.round(x)}px,${y}px) translateX(-100%)`;
  }
}

// ---------- Action bar: Fling throws collected things, newest first, toward the mouse ----------
const FLING_FROM = .5;   // how far up the storm flung things come out: half way
const ammo = [], shots = [], SHOT_SPEED = 80;   // ammo: everything small collected, newest last
// Hurl: tractors, mobile homes and the like, stored out of sight, as many as the storm's size allows
const big = [];
// how many large things the storm can carry, by size: dust devil, EF0 ... EF5
const BIG_BY_LVL = [10, 16, 20, 32, 40, 50, 64];
const bigMax = () => BIG_BY_LVL[Math.min(6, Math.floor(st.lvl))];
let bigShown = 3;
const flingBtn = $('fling'), ammoEl = $('ammo'), hurlBtn = $('hurl'), bigEl = $('bigCount');
// a mouse click on a button never leaves keyboard focus on it (so no focus box, and Space/Enter don't re-press it)
for (const b of document.querySelectorAll('.slot')) b.addEventListener('mousedown', (e) => e.preventDefault());
let armed = '', flingCd = 0;   // armed: '' | 'fling' | 'hurl'
// Hurl recharges for 3 s after each throw: a shade drains off the button with the seconds left on it
const HURL_COOLDOWN = 3;
let hurlCd = 0;
// Discharge (key 3): it throws anything the storm holds; recharges like Hurl, with the same draining shade
const DISCHARGE = {
  count: 16,          // things thrown at once, evenly round the circle (fewer if the storm holds fewer)
  range: 13.4,         // how far out they land (metres from the middle of the storm), whatever the size below `big`: it is for clearing what crowds the storm
  big: { lvl: 3, count: 24, range: 26.8 },   // from EF2 up: more things, twice as far
  ring: 4,            // the blast ring round the storm: this far past the funnel's foot (it spreads to twice that)
  cooldown: 5,        // seconds
};
let dischargeCd = 0;
function updateHurlCd(dt) {
  hurlCd = Math.max(0, hurlCd - dt);
  $('hurlCd').style.height = hurlCd > 0 ? (hurlCd / HURL_COOLDOWN * 100).toFixed(1) + '%' : '0';
  $('hurlCdTxt').textContent = hurlCd > 0 ? Math.ceil(hurlCd) : '';
  dischargeCd = Math.max(0, dischargeCd - dt);
  $('dischargeCd').style.height = dischargeCd > 0 ? (dischargeCd / DISCHARGE.cooldown * 100).toFixed(1) + '%' : '0';
  $('dischargeCdTxt').textContent = dischargeCd > 0 ? Math.ceil(dischargeCd) : '';
}
// Each time Fling ammo goes from empty to one: a green "Fling is now armed" in the alert list (toast), for 3 s.
// (Hurl the same, in blue, each time its storage goes from empty to one.)
const ARMED_SHOW = 3;
let armedReadyShown = false;

let bigWas = 0;
function announceArmed() {
  armedReadyShown = true;
  toast('Fling is now armed', 'arm-fling', 'toast', ARMED_SHOW * 1000);
}
// Where in `pool` the thing to throw next is. Until something is picked it's the newest thing collected; when that kind
// runs out, the next kind in alphabetical order takes over, wrapping.
function chamberIdx(C, pool) {
  if (!pool.length) return -1;
  const last = (t) => { for (let i = pool.length - 1; i >= 0; i--) if (pool[i].type === t) return i; return -1; };
  if (!C.kind) C.kind = pool[pool.length - 1].type;
  let i = last(C.kind);
  if (i < 0) {
    const kinds = [...new Set(pool.map((e) => e.type))].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    C.kind = kinds.find((t) => nameOf(t).localeCompare(nameOf(C.kind)) > 0) || kinds[0];
    i = last(C.kind);
  }
  return i;
}
// The item picker on Fling, Hurl and Special: hovering shows a wheel of tiles with the button at its middle, the next kind it
// holds above and the one before below, a little smaller (each with its picture, icons.js, and how many of it are held;
// the label above says what the middle one is). The mouse wheel turns it up or down through the button; the tile in the button is what gets
// thrown next, and it stays there (chamberIdx picks the first). Holding nothing, the button shows an empty slot (.hole) and a 0.
const REEL = { off: 65, small: 0.84, notch: 60, wait: 90, ms: 190 };   // off: a neighbour's distance from the middle (px), small: its size; notch: wheel travel for a step; wait: ms between steps; ms: a step's turn
const reels = [];
const reelInk = document.createElement('canvas').getContext('2d');
function itemReel(btn, pool, title, noteText) {
  const R = { btn, kind: '', open: false, count: 0 };   // count: how many are held of the kind in the button
  const hole = btn.querySelector('.hole'), el = document.createElement('span'), tip = document.createElement('span');
  el.className = 'reel'; tip.className = 'reeltip';
  tip.innerHTML = `${title}<small></small>`;
  const note = tip.querySelector('small');
  hole.after(tip, el);
  R.idx = () => chamberIdx(R, pool);
  const counts = new Map();
  const face = (type) => {
    const t = document.createElement('span');
    t.className = 'rtile';
    t.dataset.type = type;
    if (!type) { t.append(hole.cloneNode()); return t; }
    // its picture (or, should that fail, its name in plain letters, one word a line, as large as its longest word allows)
    const from = itemIcon(type);
    let name;
    if (from) {
      t.style.background = iconBack(type);
      name = document.createElement('canvas'); name.width = from.width; name.height = from.height;
      name.getContext('2d').drawImage(from, 0, 0);
    } else {
      t.style.background = SWATCH[type] || '#fff';
      const words = nameOf(type).split(' ');
      name = document.createElement('span');
      reelInk.font = '700 100px Arial, sans-serif';
      name.style.fontSize = Math.min(12, 5400 / Math.max(...words.map((w) => reelInk.measureText(w).width))).toFixed(1) + 'px';
      name.className = 'rname';
      name.textContent = words.join('\n');
    }
    const num = document.createElement('b');
    num.textContent = counts.get(type) || 0;
    t.append(name, num);
    return t;
  };
  const kindsOf = () => [...new Set(pool.map((e) => e.type))].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  // a tile k places above the middle (below if negative); two places off is round the back of the wheel
  const pose = (k) => {
    const a = Math.abs(k), y = Math.sign(k) * (a > 1 ? REEL.off + 26 * (a - 1) : REEL.off * a), s = a > 1 ? REEL.small - 0.3 * (a - 1) : 1 - (1 - REEL.small) * a;
    return { transform: `translateY(${-y}px) scale(${s})`, opacity: a > 1 ? 2 - a : 1 };
  };
  let shown = '', key = '', spin = 0;
  // show what's picked and its neighbours; `step` turns the wheel to it: 1 down, -1 up
  R.update = (step = 0, opening = false) => {
    counts.clear();
    for (const e of pool) counts.set(e.type, (counts.get(e.type) || 0) + 1);
    if (!pool.length) R.kind = '';
    const now = pool.length ? pool[R.idx()].type : '', kinds = R.open && pool.length ? kindsOf() : [now], n = kinds.length, at = Math.max(0, kinds.indexOf(now));
    const kind = (k) => kinds[(((at + k) % n) + n) % n], wheel = R.open && n > 1;
    if (now) {   // what's chambered
      const label = document.createElement('b');
      label.textContent = 'Chambered:';
      note.replaceChildren(label, ' ' + nameOf(now));
    } else note.textContent = noteText();
    btn.classList.toggle('wheeling', wheel);
    const k2 = wheel ? [kind(-1), now, kind(1)].join('|') : now;
    R.count = counts.get(now) || 0;
    for (const t of el.children) if (t.dataset.type) t.querySelector('b').textContent = counts.get(t.dataset.type) || 0;
    if (k2 === key && !step) return;
    const was = shown;
    if (!step && now !== shown) step = 1;   // (the picked kind ran out: the next one rolls in)
    key = k2; shown = now;
    clearTimeout(spin);
    const settle = () => { el.classList.remove('turning'); for (const t of [...el.children]) { const k = +t.dataset.k; if (Math.abs(k) > (wheel ? 1 : 0) || (!k && !t.dataset.type)) t.remove(); } };   // (empty: the button's own icon)
    const reach = wheel ? 2 : step ? 1 : 0;
    el.replaceChildren();
    for (let k = -reach; k <= reach; k++) {
      if (!wheel && k && k !== -step) continue;   // (closed: only the old face going out)
      const t = face(wheel || !k ? kind(k) : was), to = pose(k);
      t.dataset.k = k;
      t.style.zIndex = 3 - Math.abs(k);
      if (!wheel && k) to.opacity = 0;
      Object.assign(t.style, to);
      el.append(t);
      if (step) t.animate([pose(clamp(k + step, -2, 2)), to], { duration: REEL.ms, easing: 'ease-out' });
      else if (opening && k) t.animate([{ ...pose(k * 0.4), opacity: 0 }, to], { duration: 120, easing: 'ease-out' });
    }
    if (step) { el.classList.add('turning'); spin = setTimeout(settle, REEL.ms); } else settle();
  };
  R.turn = (step) => {
    const kinds = kindsOf(), n = kinds.length;
    if (n < 2 || !step) return;
    R.kind = kinds[(kinds.indexOf(pool[R.idx()].type) + step + n) % n];
    updateBar(step, R);
  };
  let roll = 0, last = 0, hide = 0;
  R.wheel = (e) => {
    if (!started) return;
    open();
    const now = performance.now();
    if (now - last > 400) roll = 0;
    roll += e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (Math.abs(roll) < REEL.notch || now - last < REEL.wait) { if (Math.abs(roll) < REEL.notch) last = Math.max(last, now - REEL.wait); return; }
    R.turn(Math.sign(roll));   // scrolling down turns the wheel down, bringing the next kind in from the top
    roll = 0; last = now;
  };
  R.close = () => { clearTimeout(hide); R.open = false; btn.classList.remove('reeling'); R.update(); };
  R.reset = () => { R.kind = ''; R.update(); };
  const open = () => {
    clearTimeout(hide);
    for (const other of reels) if (other !== R && other.open) other.close();   // one at a time
    if (R.open) return;
    R.open = true;
    btn.classList.add('reeling');
    R.update(0, true);
  };
  R.show = open;
  btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && started) open(); });
  btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { clearTimeout(hide); hide = setTimeout(R.close, 140); } });   // (time to cross the gap to a tile)
  // a click on the tile above or below turns to it; only the button itself engages the ability
  el.addEventListener('pointerdown', (e) => {
    const k = +(e.target.closest('.rtile')?.dataset.k || 0);
    if (!k) return;
    e.stopPropagation();
    if (e.button === 0) R.turn(Math.sign(k));
  });
  reels.push(R);
  return R;
}
const flingMenu = itemReel(flingBtn, ammo, '<em>Fling:</em> Fire small objects at a target', () => 'Nothing to fling yet');
const hurlMenu = itemReel(hurlBtn, big, '<em>Hurl:</em> Launch heavy objects at a target', () => 'Nothing to hurl yet');

// Special (key 3) works like Fling and Hurl: special items (SPECIAL_ITEMS) load into it and one is chambered. Discharge
// never throws them. The scarecrow is set down as a decoy (DECOY); what the others do is still to come, so for now a click says so and keeps them.
const specials = [], specialBtn = $('special');
const specialMenu = itemReel(specialBtn, specials, '<em>Special:</em> Rare and temporary abilities', () => 'No special items yet');
let specialWas = 0;
function useSpecial(cx, cy) {
  if (!specials.length) { toast('No special', 'cooldown'); return; }
  kickSlot('special');
  if (decoyNext()) { placeDecoy(cx, cy); return; }
  toast(`${nameOf(specials[specialMenu.idx()].type).toUpperCase()} CAN'T BE USED YET`, 'cooldown');
}
specialBtn.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.pointerType !== 'touch') { start(); toggleArmed('special'); } });   // (a finger: touch.js)
specialBtn.addEventListener('click', (e) => { if (e.detail === 0) toggleArmed('special'); });
// a Discharge or Surge tooltip shuts any open list at once (instead of after the usual short pause), so they never overlap
for (const id of ['discharge', 'surge']) $(id).addEventListener('pointerenter', () => { for (const c of reels) if (c.open) c.close(); });
// Discharge (key 3, or a click): throws at once, no aiming (discharge())
function kickSlot(id) { const b = $(id); b.classList.remove('kick'); void b.offsetWidth; b.classList.add('kick'); }
$('discharge').addEventListener('pointerdown', (e) => { if (e.button === 0) { e.stopPropagation(); start(); discharge(); } });
$('discharge').addEventListener('click', (e) => { if (e.detail === 0) discharge(); });
const updateFlingMenu = (step, turned) => { for (const R of reels) R.update(R === turned ? step : 0); };
function updateBar(step = 0, turned = null) {   // (turned: the item picker being turned, by `step`)
  if (ammo.length && !armedReadyShown) announceArmed();   // Fling went from empty to holding something: say so, every time
  armedReadyShown = ammo.length > 0;
  if (big.length && !bigWas) toast('Hurl is now armed', 'arm-hurl', 'toast', ARMED_SHOW * 1000);   // Hurl went from empty to holding something: say so, every time
  bigWas = big.length;
  if (specials.length && !specialWas) toast('Special is now armed', 'arm-special', 'toast', ARMED_SHOW * 1000);   // Special the same
  specialWas = specials.length;
  flingBtn.classList.toggle('empty', !ammo.length);
  flingBtn.classList.toggle('armed', armed === 'fling');
  flingBtn.title = '';   // (the hover list shows what's loaded instead)
  updateFlingMenu(step, turned);
  ammoEl.textContent = flingMenu.count;   // how many of the kind that's next, not of everything
  bigEl.textContent = hurlMenu.count;
  $('specialCount').textContent = specialMenu.count;
  specialBtn.classList.toggle('empty', !specials.length);
  hurlBtn.classList.toggle('empty', !big.length);
  $('discharge').classList.toggle('empty', !(ammo.length + big.length + kept.length));
  hurlBtn.classList.toggle('armed', armed === 'hurl');
  $('special').classList.toggle('armed', armed === 'special');
  hurlBtn.title = '';
  document.body.classList.toggle('aiming', !!armed);
  document.body.classList.toggle('aimfling', armed === 'fling'); document.body.classList.toggle('aimhurl', armed === 'hurl');   // (the crosshair in the ability's colour, index.html)
  updateInventory();
}
for (const [type, ch] of Object.entries(DINER.LETTERS)) NAMES[type] = ch === "'" ? 'Apostrophe' : 'Letter ' + ch;
const nameOf = (type) => NAMES[type] || type;

// ---------- Surge (Shift): 50% faster for 5 seconds, usable once every 10 seconds ----------
const SURGE_BOOST = 1.5, SURGE_TIME = 5, SURGE_COOLDOWN = 10;
const surgeBtn = $('surge'), surgeCd = $('surgeCd'), surgeCdTxt = $('surgeCdTxt'), surgeDur = $('surgeDur');
const clockNow = () => performance.now() / 1000;   // (cooldowns, Surge, alerts)
let surgeEnd = -1, surgeReady = 0;
const surging = () => clockNow() < surgeEnd;
function surge() {
  if (!started) return;
  kickSlot('surge');   // the button presses in on every press, cooldown or not
  const now = clockNow();
  if (now < surgeReady) { toast(`SURGE READY IN ${Math.ceil(surgeReady - now)}S`, 'cooldown'); return; }
  surgeEnd = now + SURGE_TIME;
  surgeReady = now + SURGE_COOLDOWN;
}
surgeBtn.addEventListener('pointerdown', (e) => { if (e.button === 0) { start(); surge(); } });
surgeBtn.addEventListener('click', (e) => { if (e.detail === 0) surge(); });   // keyboard Enter/Space on the button
function updateSurgeUI() {
  const now = clockNow(), left = Math.max(0, surgeReady - now), on = now < surgeEnd;
  surgeBtn.classList.toggle('active', on);
  surgeBtn.classList.toggle('cooling', left > 0 && !on);
  surgeDur.style.backgroundSize = (on ? ((surgeEnd - now) / SURGE_TIME * 100).toFixed(1) : 0) + '% 7px';
  if (on) surgeBar.style.width = ((surgeEnd - now) / SURGE_TIME * 100).toFixed(1) + '%';   // the bar under SURGE!
  surgeCd.style.height = left > 0 && !on ? (left / (SURGE_COOLDOWN - SURGE_TIME) * 100).toFixed(1) + '%' : '0';
  surgeCdTxt.textContent = left > 0 && !on ? Math.ceil(left) : '';
  updateModes(on);
}
// SURGE! keeps its own fixed place, just above the alert list, with its draining bar for as long as it runs;
// neither moves the other (.modes and #toast in index.html). Slowed, from Trailer Trash's gas, counts down the same way: in that
// place, or just above SURGE! if both are on
const modeSurge = $('modeSurge'), surgeBar = $('surgeBar'), modeSlow = $('modeSlow'), slowBar = $('slowBar');
const ARM_SHOW = 3;   // seconds an ENGAGED note stays
let modesKey = '';
function updateModes(surgeOn) {
  const slow = st.gassed > 0;
  if (slow) slowBar.style.width = (st.gassed / TRAILERTRASH.gas.hold * 100).toFixed(1) + '%';
  const key = (surgeOn ? 'S' : '') + (slow ? 'G' : '');
  if (key === modesKey) return;
  modesKey = key;
  modeSurge.hidden = !surgeOn;
  modeSlow.hidden = !slow;
}

// ---------- Inventory window (I): everything the storm is holding ----------
const SWATCH = { locomotive: '#2c2a28', freightcar: '#8a5634', coal: '#26221e', grain: '#c8a868', tumbleweed: '#b08a52', bone: '#ece4d2', ribs:'#ded1ae', skull: '#e2d8c2', deerskull: '#d8c4a0', debris: '#8a8e90', crate: '#9a7a4e', wheel: '#6e5238',
  post: '#8a7862', hay: '#c9a64e', trough: '#8c4a2a', deadtree: '#6e6258', barn: '#8a7866', farmhouse: '#b4aa98',
  semi: '#56616a', tractor: '#8a4a2a', mobilehome: '#e8e2d0', watertower: '#8a8478', silo: '#9a9a94', plank: '#8a7862', scrap: '#7a4a2a',
  fish: '#7a8a6a', frog: '#5e7a3a', turtle: '#5a5a32', lilypad: '#6a7240', cattail: '#5a3a24', boot: '#4a3a2a', bike: '#8a4a3a', cart: '#8a8478',
  tv: '#3a3a3e', sofa: '#8a6a4a', bed: '#d8d0c0', armchair: '#a8823a', nightstand: '#7a5434', dresser: '#7a5434', roundtable: '#8a6240', woodchair: '#9a6e42', painting: '#b08a3c', greasebucket: '#e0a814', fridge: '#e8e2d0', microwave: '#d8d2c4', camcorder: '#4a4d52',
  tire: '#2a2622', engine: '#5a4e48', log: '#7a5a3e', cinderblock: '#8a8680', junkcar: '#6a7480', pickup: '#7a3a30', sedan: '#2f5fb8', chopper: '#4b4b52', chopper2: '#7d7c80', chopper3: '#54262a', truck: '#2e4a32', branch: '#7a6c60', driftwood: '#b8ab98', rowboat: '#5e7a8a', lobsterboat: '#1f63c4', trawler: '#a32823', lobstertrap: '#9c7d52', buoy: '#c0482d',
  pine: '#3e5a3a', boulder: '#8a8278', fieldstone: '#8f8778', berrybush: '#5f7a3a', orecart: '#6e4a32', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', tnt:'#c8261c', plunger:'#a67c4b', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', compressor:'#ad7031', cablereel:'#93734e', worklight:'#c18536', drumpallet:'#894636', timberpile:'#947551', toolbench:'#79583e', shack: '#8a7866', cabin: '#7a5a3e', mine: '#5e4c3c', dock: '#8a7862', cow: '#7a4a2a',
  roughneck: '#777b7f', hayseed: '#718eaa', trailertrash: '#2f8048', bumpkin: '#a8241f', miner: '#ff6a14', drifter: '#d96a1a', ranger: '#a4a8ad', biker: '#2456a6', biker2: '#a8451f', biker3: '#d9c67e', sasquatch: '#6a3720', scarecrow: '#c9a24a', stormchaser: '#e9e7df', meat: '#9c3530', bear: '#2e2824', coyote: '#a08560', outhouse: '#85634b', gasstore: '#ba5840', gascanopy: '#aa4337', gassign: '#a8443a', gaspump: '#9a3a2e', icebox: '#e4e0d4',
  flagpole: '#9c9484', lodge: '#8a4a30', bikerbar: '#8a6a4c', lawnchair: '#c0342c', diner: '#e07a2a', motel: '#f3bcc3', motelsign: '#1f9148', vending: '#a8453c', bench: '#9a7c5a', dumpster: '#a5342a', picnictable: '#9a8468', parkstone: '#a39d92',
  ...Object.fromEntries(Object.keys(DINER.LETTERS).map((type) => [type, '#a8392f'])) };
// ---------- Running totals of everything collected or destroyed this game ----------
// (not shown for now: kept for achievements, and `tally` for the Composition window's Stats, which are to be decided)
const STRUCTURES = new Set(['barn', 'farmhouse', 'mobilehome', 'shack', 'cabin', 'silo', 'watertower', 'derrick', 'windmill', 'pumpjack', 'mine',
  'dock', 'gasstore', 'gascanopy', 'gassign', 'motel', 'motelsign', 'diner', 'lodge', 'bikerbar']);   // counted when wrecked rather than when picked up
const stats = new Map(), tally = { collected: 0, thrown: 0, razed: 0 };   // razed: structures destroyed
function stat(type) {
  stats.set(type, (stats.get(type) || 0) + 1);
}
// ---------- Info window (I): the controls and what each ability does ----------
const infoEl = $('info'), infoBtn = $('infoBtn');
let infoOpen = false;
function setInfo(open) {
  if (open && mapOpen) setMap(false);
  infoOpen = open;
  infoEl.hidden = !open;
  infoBtn.setAttribute('aria-expanded', open);
  infoBtn.classList.toggle('armed', open);
  if (open && invOpen) setInventory(false);   // one window at a time, they share a spot
  if (open && optsOpen) setOptions(false);
}
infoBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) setInfo(!infoOpen); });
infoBtn.addEventListener('click', (e) => { if (e.detail === 0) setInfo(!infoOpen); });   // keyboard
$('infoClose').addEventListener('click', () => { setInfo(false); infoBtn.focus(); });
infoEl.addEventListener('pointerdown', (e) => e.stopPropagation());
// ---------- Options window (O): empty until the options are decided; shares the Info window's spot ----------
const optsEl = $('opts'), optBtn = $('optBtn');
let optsOpen = false;
function setOptions(open) {
  if (open && mapOpen) setMap(false);
  optsOpen = open;
  optsEl.hidden = !open;
  optBtn.setAttribute('aria-expanded', open);
  optBtn.classList.toggle('armed', open);
  if (open && invOpen) setInventory(false);   // one window at a time
  if (open && infoOpen) setInfo(false);
}
optBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) setOptions(!optsOpen); });
optBtn.addEventListener('click', (e) => { if (e.detail === 0) setOptions(!optsOpen); });   // keyboard
$('optsClose').addEventListener('click', () => { setOptions(false); optBtn.focus(); });
optsEl.addEventListener('pointerdown', (e) => e.stopPropagation());
// The groove the storm digs as it goes: a shallow trough of dark earth between two low banks of clods, with fresh dirt still being
// thrown out to the sides. Each patch of it settles in its own time where it lies,
// so the old end breaks up into scuffs instead of following the storm like a tail.
// It only scars soil: roads, lots, rails and water break it. One mesh for the groove, one for the clods.
// wide: half its width, against the funnel's (never under min metres); bank: how high the banks stand, against that half width
// life: seconds a patch lasts, give or take ragged of that, the last fade of them fading; squares: about the furthest back it reaches, in ground squares, however fast the storm
// strong: how solid it is at its freshest; rough: how uneven its edges are (0: clean);
// broken: how far it breaks up into separate scuffs along its length (0: one ribbon, which looks like a tail being dragged); settle: seconds before a mark shows, so nothing is joined to the funnel; toss: the chance of a clod at each cut
const TRAIL = { squares: 20, life: 4.5, ragged: .5, fade: 2.6, strong: .62, rough: .8, broken: .75, settle: .3, wide: 1.35, min: .7, bank: .04, clods: 90, toss: .45, clodLife: 1.3 };
const TRAIL_CUTS = 260, TRAIL_ACROSS = [-1.5, -1.05, -.68, -.3, .3, .68, 1.05, 1.5], TRAIL_RISE = [-.1, .6, 1, 0, 0, 1, .6, -.1];   // the groove's cross-section
const trailPts = [], trailClods = [], trailGeo = new THREE.BufferGeometry(), trailAt = { n: 0 };
{
  const A = TRAIL_ACROSS.length, idx = [];
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_CUTS * A * 3), 3).setUsage(THREE.DynamicDrawUsage));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_CUTS * A * 4), 4).setUsage(THREE.DynamicDrawUsage));
  for (let i = 0; i < TRAIL_CUTS - 1; i++) for (let j = 0; j < A - 1; j++) { const a = i * A + j, b = a + A; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  trailGeo.setIndex(idx); trailGeo.setDrawRange(0, 0);
}
const trailMesh = new THREE.Mesh(trailGeo, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, alphaTest: .03, flatShading: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
trailMesh.frustumCulled = false; trailMesh.receiveShadow = true; trailMesh.visible = false; trailMesh.renderOrder = -1; trailMesh.raycast = () => {};
const clodMesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), TRAIL.clods);
clodMesh.frustumCulled = false; clodMesh.receiveShadow = true; clodMesh.count = 0; clodMesh.raycast = () => {}; clodMesh.setColorAt(0, new THREE.Color());
scene.add(trailMesh, clodMesh);
let fields = [];   // the furrowed strips on the map (furrows.js), as meshes
const tilled = (x, z, pad = 0) => fields.some((m) => { const b = m.geometry.boundingSphere, { S, rows } = m.geometry.userData.strip; return Math.hypot(b.center.x - x, b.center.z - z) < b.radius + pad && onStrip(S, rows, x, z, pad); });
let pavedAt = () => false;   // under a road drawn in the World Builder, or a parking lot
const _tc = new THREE.Color(), _soil = new THREE.Color(0x6b4a2c), _bank = new THREE.Color(0x96703f);
const soilAt = (x, z) => !(seaDepth(x, z) > 0 || land.lakeY(x, z) > land.surfaceY(x, z) || roadDist(x, z) < ROAD_HALF + .3 || railDist(x, z) < 2 || pavedAt(x, z) || ponds.some((o) => inPond(o, x, z, .4)));
function clearTrail() { trailPts.length = trailClods.length = 0; trailMesh.visible = false; clodMesh.count = 0; }
// one cut across the groove, square to the way the storm was heading
const patchy = (n, k) => { const i = Math.floor(n), f = n - i, h = (m) => { const s = Math.sin(m * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };   // 0 to 1, wandering along the groove
function trailCut(x, z, dx, dz, w, life = TRAIL.life) {
  const n = trailAt.n++, r = seeded(n * 7919 + 11), dug = soilAt(x, z), P = [], C = [], L = [];
  const spill = [patchy(n / 2.3, 3), patchy(n / 2.3, 4)];   // where dirt has spilled wide of each bank, and where hardly any has
  const scuff = 1 - TRAIL.broken * (1 - clamp(patchy(n / 4.5, 5) * 2 - .45, 0, 1));   // scoured hard here, barely touched there
  const field = tilled(x, z); if (field) _tc.setHex(0x5c3f2a); else dugColour(x, z, _tc);
  TRAIL_ACROSS.forEach((a, j) => {
    const s = spill[j < 4 ? 0 : 1], outer = j === 0 || j === 7, rim = j === 1 || j === 6, out = outer ? s * .9 + r() * .3 - .35 : rim ? s * .4 + r() * .16 - .28 : (r() - .5) * .12;
    const o = w * (a + Math.sign(a) * out * (outer || rim ? TRAIL.rough : 1)), X = x - dz * o, Z = z + dx * o, k = TRAIL_RISE[j];
    P.push([X, land.surfaceY(X, Z) + (tilled(X, Z) ? .17 : 0) + (k > 0 ? w * TRAIL.bank * k * (.55 + .8 * r()) + .05 : k < 0 ? -.03 : .05), Z]);
    const c = _tc.clone().lerp(k === 0 ? _soil : _bank, (k === 0 ? .82 : k > .9 ? .6 : k > 0 ? .5 : .15) * (field ? .35 : 1)).multiplyScalar(.88 + .24 * r());
    C.push([c.r, c.g, c.b, outer ? 0 : scuff * (rim ? 1 - TRAIL.rough * (1 - clamp(s * 1.3 - .1 + (r() - .5) * .5, 0, 1)) : k > .9 ? 1 - TRAIL.rough * .45 * r() : 1)]);   // (and how solid: thin and broken towards the edges)
    const m = .55 * patchy(n / 3.5, j < 4 ? 1 : 2) + .45 * r();   // the banks go before the groove
    L.push(life * (1 + TRAIL.ragged * (m * 2 - 1)) * (k === 0 ? 1 : .8));
  });
  return { x, z, t: 0, w, dug, P, C, L, end: Math.max(...L) };
}
function throwClod(q, dx, dz) {
  const side = Math.random() < .5 ? -1 : 1, w = q.w, X = q.x, Z = q.z, out = (.9 + Math.random() * 1.1) * Math.sqrt(w), c = q.C[Math.random() < .4 ? 3 : 1];
  if (trailClods.length >= TRAIL.clods) trailClods.shift();
  trailClods.push({ t: 0, x: X - dz * side * w * .6, y: land.surfaceY(X, Z) + .1, z: Z + dx * side * w * .6, vx: -dz * side * out * 1.6 + dx * .6, vz: dx * side * out * 1.6 + dz * .6, vy: 2.2 + Math.random() * 2.2 * Math.sqrt(w),
    size: (.05 + Math.random() ** 2 * .13) * Math.sqrt(w), a: Math.random() * 6.28, spin: 4 + Math.random() * 6, down: false, c });
}
function updateTrail(dt) {
  if (!started) { if (trailPts.length || clodMesh.count) clearTrail(); return; }
  const x = st.p.x, z = st.p.z, w = Math.max(TRAIL.min, funnelR(0) * TRAIL.wide), last = trailPts[trailPts.length - 1];
  const foot = DUST_OUT * W, full = foot + TRAIL.squares * CELL * (1 + TRAIL.ragged), speed = Math.max(1, Math.hypot(st.v.x, st.v.z)), life = Math.min(TRAIL.life, TRAIL.squares * CELL / speed) + Math.min(1, foot / speed), gap = Math.max(.45, w * .4, (full + 3) / (TRAIL_CUTS - 6));
  if (!last || Math.hypot(x - last.x, z - last.z) > 25) {   // a fresh start, or it was put somewhere else
    clearTrail(); trailPts.push(trailCut(x, z, 0, 1, w)); return;
  }
  // cuts at even steps along the way it came
  const D0 = Math.hypot(x - last.x, z - last.z), dx = (x - last.x) / (D0 || 1), dz = (z - last.z) / (D0 || 1);
  for (let d = gap; d <= D0; d += gap) {
    const prev = trailPts[trailPts.length - 2], bx = prev ? last.x - prev.x : dx, bz = prev ? last.z - prev.z : dz, bl = Math.hypot(bx, bz) || 1;
    let hx = dx + bx / bl * .6, hz = dz + bz / bl * .6; const hl = Math.hypot(hx, hz);   // turning gently from one heading to the next
    if (hl < .3) { hx = dx; hz = dz; } else { hx /= hl; hz /= hl; }
    const q = trailCut(last.x + dx * d, last.z + dz * d, hx, hz, w, life); trailPts.push(q);
    if (q.dug && Math.random() < TRAIL.toss) throwClod(q, hx, hz);
  }
  const tip = trailPts[trailPts.length - 1];
  for (const q of trailPts) q.t += dt;
  while (trailPts.length > TRAIL_CUTS - 1 || (trailPts.length > 2 && trailPts[0].t > trailPts[0].end && trailPts[1].t > trailPts[1].end)) trailPts.shift();
  const lift = land.surfaceY(x, z) - land.surfaceY(tip.x, tip.z), live = { ...tip, P: tip.P.map((p) => [p[0] + x - tip.x, p[1] + lift, p[2] + z - tip.z]) };   // it always starts right under the funnel
  const cuts = [...trailPts, live];
  const P = trailGeo.attributes.position, C = trailGeo.attributes.color, A = TRAIL_ACROSS.length;
  cuts.forEach((q, i) => {
    const near = q.dug && (cuts[i - 1]?.dug ?? true) && (cuts[i + 1]?.dug ?? true);
    for (let j = 0; j < A; j++) {
      const v = i * A + j, p = q.P[j], c = q.C[j];
      P.setXYZ(v, p[0], p[1], p[2]); C.setXYZW(v, c[0], c[1], c[2], !near ? 0 : c[3] * TRAIL.strong * clamp(q.t / TRAIL.settle, 0, 1) * clamp((q.L[j] - q.t) / Math.min(TRAIL.fade, q.L[j] * .6), 0, 1));
    }
  });
  trailMesh.visible = true; trailGeo.setDrawRange(0, (cuts.length - 1) * (A - 1) * 6);
  P.needsUpdate = C.needsUpdate = true;
  // the clods: up and out, down on the banks, then gone
  let n = 0;
  for (let i = trailClods.length - 1; i >= 0; i--) {
    const c = trailClods[i], k = clamp((TRAIL.clodLife - (c.t += dt)) / .4, 0, 1);
    if (k <= 0) { trailClods.splice(i, 1); continue; }
    if (!c.down) {
      c.vy -= 14 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.spin * dt;
      const g = land.surfaceY(c.x, c.z) + c.size * .3;
      if (c.vy < 0 && c.y <= g) { c.y = g; c.down = true; }
    }
    _go.position.set(c.x, c.y, c.z); _go.rotation.set(c.a, c.a * 1.7, 0); _go.scale.set(c.size * k, c.size * .75 * k, c.size * k); _go.updateMatrix();
    clodMesh.setMatrixAt(n, _go.matrix); clodMesh.setColorAt(n++, _gc.setRGB(c.c[0], c.c[1], c.c[2]));
  }
  clodMesh.count = n;
  if (n) clodMesh.instanceMatrix.needsUpdate = clodMesh.instanceColor.needsUpdate = true;
}

// ---------- Map window (M): the whole zone from above, in the middle of the screen ----------
const zoneMapEl = $('zoneMap'), mapBtn = $('mapBtn');
let mapOpen = false;
function setMap(open) {
  if (open) {
    if (invOpen) setInventory(false);
    if (infoOpen) setInfo(false);
    if (optsOpen) setOptions(false);
  }
  mapOpen = open;
  zoneMapEl.hidden = !open;
  mapBtn.setAttribute('aria-expanded', open);
  mapBtn.classList.toggle('armed', open);
  if (open) { $('zoneMapTitle').textContent = 'MAP · ZONE 1 · ' + ZONE.name; drawZoneMap(1); }
}
mapBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) setMap(!mapOpen); });
mapBtn.addEventListener('click', (e) => { if (e.detail === 0) setMap(!mapOpen); });   // keyboard
$('zoneMapClose').addEventListener('click', () => { setMap(false); mapBtn.focus(); });
zoneMapEl.addEventListener('pointerdown', (e) => e.stopPropagation());

const invEl = $('inv'), invBtn = $('invBtn');
let invOpen = false;
function setInventory(open) {
  if (open && mapOpen) setMap(false);
  invOpen = open;
  if (open && infoOpen) setInfo(false);
  if (open && optsOpen) setOptions(false);
  invEl.hidden = !open;
  invBtn.setAttribute('aria-expanded', open);
  invBtn.classList.toggle('armed', open);
  if (open) { updateInventory(); if (compTab === 'makeup') stormGif.play(); } else { stormGif.stop(); ringMouse.on = false; ringTip(); }
}
// the clip in the middle of the ring: things the storm picks up, from the game's own models (gauge.js)
const stormGif = stormClip($('compStorm'), () => [
  ['cow', 1.25, 0.6, 1, 1], ['crate', 0.62, 0.3, 2, 2], ['tire', 0.55, 0.16, 2, 3], ['hay', 0.7, 0.86, 1, 2], ['wheel', 0.65, 0.46, 2, 1],
  ['junkcar', 1.15, 0.78, 1, 1], ['plank', 0.7, 0.08, 2, 2], ['fridge', 0.65, 0.7, 2, 1]
].map(([type, size, h, turns, spin]) => ({ geo: bake(modelBuild('type:' + type, { variant: 0 }).parts), size, h, turns, spin })));
// The inventory is the storm's makeup: everything it's holding, grouped by what it's made of, each group's
// share of the total weight beside its header. (Throwing things away takes them out of the makeup.)
const MAKEUP = [
  ['Wood', ['crate', 'wheel', 'post', 'plank', 'log', 'deadtree', 'branch', 'trough', 'driftwood', 'rowboat', 'lobsterboat', 'trawler', 'lobstertrap', 'pine', 'toolbench', 'timberpile', 'tnt', 'plunger', 'outhouse', 'bench', 'picnictable', 'lawnchair', 'nightstand', 'dresser', 'roundtable', 'woodchair', 'painting']],
  ['Metal', ['scrap', 'engine', 'bike', 'cart', 'tv', 'fridge', 'microwave', 'orecart', 'worklight', 'compressor', 'drumpallet', 'cablereel', 'gaspump', 'icebox', 'vending', 'dumpster', 'greasebucket', ...Object.keys(DINER.LETTERS),
    'semi', 'tractor', 'junkcar', 'pickup', 'sedan', 'chopper', 'chopper2', 'chopper3', 'truck', 'stormchaser', 'mobilehome', 'watertower', 'silo', 'locomotive', 'freightcar']],
  ['Rubber', ['tire']],
  ['Plastic', ['buoy', 'camcorder']],
  ['Bone', ['bone', 'skull', 'deerskull', 'ribs']],
  ['Organic', ['tumbleweed', 'hay', 'berrybush', 'fish', 'frog', 'turtle', 'lilypad', 'cattail', 'boot', 'scarecrow', 'cow', 'bear', 'coyote', 'roughneck', 'hayseed', 'trailertrash', 'bumpkin', 'miner', 'drifter', 'ranger', 'biker', 'biker2', 'biker3', 'sasquatch', 'meat', 'grain']],
  ['Stone', ['flagpole', 'boulder', 'fieldstone', 'cinderblock', 'parkstone', 'coal']],
  ['Junk', ['debris', 'sofa', 'bed', 'armchair']],
];
const MAT_OF = new Map(MAKEUP.flatMap(([cat, types]) => types.map((t) => [t, cat])));
function updateInventory() {
  const all = [...ammo, ...big, ...kept], total = all.length;   // (special items aren't part of the makeup: they have a tab of their own)
  if (!invOpen) return;
  if (compTab === 'special') { showSpecials(); return; }
  // every category is listed from the start (at 0% until something of it is caught)
  const cats = new Map(MAKEUP.map(([cat]) => [cat, { w: 0, items: new Map() }]));   // category -> { w: its weight, items: Map(type -> count) }
  let wSum = 0;
  for (const e of all) {
    const cat = MAT_OF.get(e.type) || 'Junk', w = weightOf(e.type);
    const c = cats.get(cat);
    c.w += w; wSum += w;
    c.items.set(e.type, (c.items.get(e.type) || 0) + 1);
  }
  $('invEmpty').hidden = total > 0;
  const pct = (w) => { if (!wSum) return '0%'; const v = w / wSum * 100; return v > 0 && v < 1 ? '<1%' : Math.round(v) + '%'; };
  const grid = $('invGrid');
  grid.textContent = '';
  const order = [...cats].sort((a, b) => b[1].w - a[1].w);
  const ring = order.filter(([, c]) => c.w > 0).map(([cat, c]) => ({ cat, pct: pct(c.w), share: c.w / wSum, color: catColor(cat) })), look = JSON.stringify(ring);
  if (look !== ringShown) { ringShown = look; ringSlices = ring; ringAt = drawRing($('compRing'), ring); ringTip(); }   // the ring's slices, in the list's order
  for (const [cat, c] of order) {
    const shut = compClosed.has(cat);
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'compsec cat-' + cat.toLowerCase() + (c.w ? '' : ' none');
    head.dataset.cat = cat;
    head.setAttribute('aria-expanded', String(!shut));
    head.innerHTML = `<em>${shut ? '+' : '-'}</em>${cat.toUpperCase()}<span>${pct(c.w)}</span>`;
    grid.append(head);
    if (shut) continue;
    for (const [type, n] of [...c.items].sort((a, b) => b[1] - a[1] || nameOf(a[0]).localeCompare(nameOf(b[0])))) {
      const row = document.createElement('div');
      row.className = 'compitem';
      row.innerHTML = `<i style="background:${SWATCH[type] || '#fff'}"></i><span>${nameOf(type)}</span><b>x${n}</b>`;
      grid.append(row);
    }
  }
}
// The window's tabs: the makeup, and the special items held (each with its picture from the "Special Item" alert)
let compTab = 'makeup';
const itemPics = new Map();
function setCompTab(tab) {
  compTab = tab;
  for (const b of $('compTabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  $('compBody').hidden = tab !== 'makeup'; $('compSpecial').hidden = tab !== 'special';
  if (!invOpen) return;
  updateInventory();
  if (tab === 'makeup') stormGif.play(); else { stormGif.stop(); ringMouse.on = false; ringTip(); }
}
function showSpecials() {
  const counts = new Map();
  for (const e of specials) counts.set(e.type, (counts.get(e.type) || 0) + 1);
  $('specialEmpty').hidden = counts.size > 0;
  $('specialGrid').replaceChildren(...[...counts].sort((a, b) => nameOf(a[0]).localeCompare(nameOf(b[0]))).map(([type, n]) => {
    const card = document.createElement('div');
    card.className = 'speccard';
    if (!itemPics.has(type)) {
      const from = [...(portraits[type]?.querySelectorAll('canvas') || [])].find((c) => !c.classList.contains('glow'));
      if (from) { const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); itemPics.set(type, c); }
    }
    const name = document.createElement('span'), num = document.createElement('b');
    name.textContent = nameOf(type); num.textContent = 'x' + n;
    card.append(...(itemPics.has(type) ? [itemPics.get(type)] : []), name, num);
    return card;
  }));
}
$('compTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setCompTab(b.dataset.tab); });
let ringShown = '', ringSlices = [], ringAt = () => -1;
// the ring's tooltip: the item type under the cursor, moving with it (and kept right while the slices change under it)
const ringTipEl = $('ringTip'), ringMouse = { x: 0, y: 0, on: false };
function ringTip() {
  const b = $('compRing').getBoundingClientRect(), s = ringMouse.on && invOpen && b.width ? ringSlices[ringAt((ringMouse.x - b.left) / b.width, (ringMouse.y - b.top) / b.height)] : null;
  ringTipEl.hidden = !s;
  if (!s) return;
  ringTipEl.innerHTML = `<b class="cat-${s.cat.toLowerCase()}">${s.cat.toUpperCase()}</b> ${s.pct}`;
  ringTipEl.style.left = Math.min(ringMouse.x + 16, innerWidth - ringTipEl.offsetWidth - 6) + 'px';
  ringTipEl.style.top = Math.max(6, ringMouse.y - ringTipEl.offsetHeight - 8) + 'px';
}
for (const type of ['pointermove', 'pointerdown', 'pointerleave']) $('compRing').parentElement.addEventListener(type, (e) => { Object.assign(ringMouse, { x: e.clientX, y: e.clientY, on: type !== 'pointerleave' }); ringTip(); });
const catColors = new Map();
function catColor(cat) {   // a category's colour, from its header's style (.cat-... in index.html)
  if (!catColors.has(cat)) {
    const e = document.createElement('i');
    e.className = 'cat-' + cat.toLowerCase();
    invEl.append(e);
    catColors.set(cat, getComputedStyle(e).color);
    e.remove();
  }
  return catColors.get(cat);
}
// category headers fold and unfold their lists (and stay that way while the window is rebuilt)
const compClosed = new Set();
$('invGrid').addEventListener('click', (e) => {
  const head = e.target.closest('.compsec');
  if (!head) return;
  const cat = head.dataset.cat;
  if (compClosed.has(cat)) compClosed.delete(cat); else compClosed.add(cat);
  updateInventory();
  $('invGrid').querySelector(`.compsec[data-cat="${cat}"]`)?.focus();
});
invBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.button === 0) setInventory(!invOpen); });
invBtn.addEventListener('click', (e) => { if (e.detail === 0) setInventory(!invOpen); });   // keyboard
$('invClose').addEventListener('click', () => { setInventory(false); invBtn.focus(); });
invEl.addEventListener('pointerdown', (e) => e.stopPropagation());   // clicks in the window never steer or throw
function setArmed(mode) {
  if (mode && mode !== armed) toast(mode.toUpperCase() + ' ENGAGED', 'arm-' + mode, 'toast', ARM_SHOW * 1000, true);   // FLING / HURL / SPECIAL ENGAGED, a new line on every swap
  armed = mode || ''; updateBar();
}
const toggleArmed = (mode) => setArmed(armed === mode ? '' : mode);
// replays the lock-on snap on an engaged button (Fling, Hurl, Special), on every press of its key
function relock(mode) { const b = $(mode); b.classList.remove('relock'); void b.offsetWidth; b.classList.add('relock'); }
flingBtn.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.pointerType !== 'touch') { start(); toggleArmed('fling'); } });   // (a finger: touch.js)
hurlBtn.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.pointerType !== 'touch') { start(); toggleArmed('hurl'); } });   // (a finger: touch.js)
$('actionbar').addEventListener('pointerdown', (e) => e.stopPropagation());   // clicks on the bar never steer or throw
flingBtn.addEventListener('click', (e) => { if (e.detail === 0) toggleArmed('fling'); });   // keyboard Enter/Space on the button
hurlBtn.addEventListener('click', (e) => { if (e.detail === 0) toggleArmed('hurl'); });

// a phone or tablet: thumbs move and look, a pinch zooms, a tap throws (touch.js)
const touchStick = createTouch({
  start, arm: toggleArmed, reels: { fling: flingMenu, hurl: hurlMenu, special: specialMenu },
  canPlay: () => started && !document.body.classList.contains('editing-map'),
  flying: () => TUNE.freeCam, exitFly: () => hooks.exitFly?.(),   // (the free camera, dev.js)
  turn: (dx, dy) => { if (TUNE.freeCam) hooks.flyLook?.(dx, dy); else camYaw -= dx * 0.008; },
  zoom: (k) => { if (TUNE.freeCam) hooks.flyPush?.(-Math.log(k) * 40); else zoomWant = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomWant * k)); },
  tap: (x, y) => { if (armed) fireAt(x, y, armed); },
});

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
// the point on the ground under screen point (cx, cy); null if that's sky
function groundAt(cx, cy, out = new THREE.Vector3()) {
  camera.updateMatrixWorld();
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  // walk the ray to the ground itself, so aiming works up on the hills as it does on the plains
  const { origin: a, direction: d } = ray.ray, under = (k) => a.y + d.y * k <= groundTop(a.x + d.x * k, a.z + d.z * k);
  for (let k = 0, step = 1; k < 2500; k += step, step = Math.max(1, k * 0.02)) if (under(k + step)) {
    let lo = k, hi = k + step;
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (under(mid)) hi = mid; else lo = mid; }
    return out.copy(a).addScaledVector(d, hi);
  }
  return null;
}
// How high a thing stands above its own spot (worked out once, when a shot first comes near it)
const tops = new WeakMap(), _box = new THREE.Box3(), _pick = new THREE.Mesh(new THREE.BufferGeometry(), objMat);
function standingMatrix(o, out) { const p = o.userData.parts[0]; o.updateMatrix(); return out.compose(p.pos, p.quat, p.scale).premultiply(o.matrix); }   // (a tree drawn with the rest of its stand)
function topOf(o) {
  const u = o.userData;
  if (GUARDS[u.type] || FRIENDS[u.type]) return 1.9;
  let top = tops.get(o);
  if (top === undefined) {
    if (u.standing) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _box.copy(o.geometry.boundingBox).applyMatrix4(standingMatrix(o, _pick.matrixWorld)); }
    else { o.updateMatrixWorld(true); _box.setFromObject(o); }
    tops.set(o, top = Math.max(.1, _box.max.y - o.position.y));
  }
  return top;
}
// What the cursor is on, at whatever height: a building's wall or roof, a derrick, an enemy, or the ground. Puts the spot in `out` and
// returns { thing, building }, whichever it's on (neither for the ground); null if it's only sky
const _a0 = new THREE.Vector3(), _a1 = new THREE.Vector3(), _a2 = new THREE.Vector3(), _a3 = new THREE.Vector3(), _am = new THREE.Matrix4(), _ar = new THREE.Ray();
function aimAt(cx, cy, out) {
  const onGround = groundAt(cx, cy, out), { origin: a, direction: d } = ray.ray, flat = d.x * d.x + d.z * d.z || 1e-9;
  let best = onGround ? a.distanceTo(out) : 2500, thing = null, building = null, found = !!onGround;
  const passes = (x, z, r) => {   // does it go within r of there, seen from above, before what's been found?
    const k = clamp(((x - a.x) * d.x + (z - a.z) * d.z) / flat, 0, best);
    return Math.hypot(a.x + d.x * k - x, a.z + d.z * k - z) < r;
  };
  for (const S of D.structures) {
    if (!S.attached || !passes(S.center.x, S.center.z, S.radius + 1)) continue;
    for (const pc of S.pieces) {
      if (pc.state !== 0 || ray.ray.distanceSqToPoint(pc.p) > pc.bigDim * pc.bigDim) continue;
      _ar.copy(ray.ray).applyMatrix4(_am.makeRotationFromQuaternion(pc.q).setPosition(pc.p).invert());
      _box.min.copy(pc.he).negate(); _box.max.copy(pc.he);
      if (!_ar.intersectBox(_box, _a0)) continue;
      const k = _a0.distanceTo(_ar.origin);
      if (k < best) { best = k; found = true; building = S; out.copy(d).multiplyScalar(k).add(a); }
    }
  }
  for (const o of things) {
    const u = o.userData, p = o.position;
    if (u.editorHidden || !passes(p.x, p.z, u.r * 1.6 + 2)) continue;
    if (GUARDS[u.type] || FRIENDS[u.type]) {   // (a little leeway round someone on foot)
      if (ray.ray.distanceSqToSegment(_a0.copy(p).setY(p.y + .3), _a1.copy(p).setY(p.y + 1.7), _a2, _a3) > .5 * .5) continue;
      const k = _a2.distanceTo(a);
      if (k < best) { best = k; thing = o; building = null; found = true; out.copy(_a3); }
      continue;
    }
    let on = o;
    if (u.standing) { on = _pick; on.geometry = o.geometry; standingMatrix(o, on.matrixWorld); } else o.updateMatrixWorld();
    const h = ray.intersectObject(on, true)[0];
    if (h && h.distance < best) { best = h.distance; thing = o; building = null; found = true; out.copy(h.point); }
  }
  return found ? { thing, building } : null;
}
function fireAt(cx, cy, mode = 'fling') {
  if (mode === 'special') { useSpecial(cx, cy); return; }
  if (flingCd > 0) return;
  const hurl = mode === 'hurl', pool = hurl ? big : ammo;
  if (hurl && hurlCd > 0) { toast(`HURL READY IN ${Math.ceil(hurlCd)}S`, 'cooldown'); return; }
  if (!pool.length) { toast(hurl ? 'Nothing to hurl' : 'Nothing to fling', 'cooldown'); return; }
  const tgt = new THREE.Vector3();
  const aim = hurl ? groundAt(cx, cy, tgt) : aimAt(cx, cy, tgt), spot = tgt.clone();
  if (!aim) tgt.copy(ray.ray.direction).setY(0).multiplyScalar(1e3).add(st.p);   // aimed at the sky: go that way
  const dir = tgt.sub(st.p).setY(0);
  let d = dir.length();
  if (d < 0.01) { dir.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); d = 0; }
  dir.normalize();
  const far = d;
  d = clamp(d, 5, tbl(THROW_RANGE, st.vis));   // range grows with the storm
  if (!aim || far !== d) { spot.copy(st.p).addScaledVector(dir, d); spot.y = groundTop(spot.x, spot.z); }   // out of range: the ground as far that way as it goes

  // what's chambered goes first (else the newest thing in the storm), straight out of the funnel where it was swirling
  { const i = (hurl ? hurlMenu : flingMenu).idx(); if (i >= 0 && i !== pool.length - 1) pool.push(pool.splice(i, 1)[0]); }
  launchShot(pool.pop(), dir, d, hurl, false, hurl ? null : { spot, ...(far === d && aim) });
  flingCd = hurl ? 0.4 : 0.18;
  if (hurl) hurlCd = HURL_COOLDOWN;
  const btn = hurl ? hurlBtn : flingBtn;
  btn.classList.remove('kick'); void btn.offsetWidth; btn.classList.add('kick');
  updateBar();
}
// One thing out of the storm (an ammo or big entry, already taken out of its pool), thrown along dir to land d metres out
function launchShot(entry, dir, d, hurl, low = false, aim = null) {   // low: from the foot of the storm, not from up in the swirl (Discharge); aim: the very spot a Fling is for, and the thing or building it's on
  tally.thrown++;
  const type = entry.type, T = TYPES[type];
  let m = entry.mesh;
  if (m) {   // straight out of the swirl, from where it is
    const k = held.indexOf(m);
    if (k >= 0) held.splice(k, 1);
    m.userData.fading = 0;
  } else {
    const parts = entry.parts || T.build({});   // not drawn any more: rebuild it at the funnel's edge
    m = new THREE.Mesh(bake(parts), objMat);
    m.castShadow = true;
    m.userData = { type, parts, r: T.r };
    m.position.copy(st.p).addScaledVector(dir, funnelR(0.55) + 0.6).setY(H * 0.55);
    scene.add(m);
  }
  m.scale.setScalar(1);
  const land = st.p.clone().addScaledVector(dir, d).setY(0);
  if (low) {
    m.position.copy(st.p).addScaledVector(dir, funnelR(0) + 0.6);
    m.position.y = landTop(m.position.x, m.position.z) + Math.max(1, m.userData.r * 0.6);
    land.y = landTop(land.x, land.z);
  }
  if (aim) {   // Fling: always out of the same place, FLING_FROM of the way up the storm on the side it's aimed
    m.position.copy(st.p).addScaledVector(dir, Math.min(funnelR(FLING_FROM) + .3, d / 2)).setY(Math.max(groundTop(st.p.x, st.p.z), st.deck ?? -Infinity) + H * FLING_FROM);
    land.copy(aim.spot);
  }
  const u = m.userData;
  u.hurl = hurl; u.flung = !hurl && !low; u.aimed = aim?.thing; u.into = aim?.building;
  u.arc = weightOf(type) >= PHYS.heavyShot.min;
  if (u.arc) {   // heavy: a slower launch on a big arc that comes down where you aimed
    const g = PHYS.heavyShot.gravity, T2 = Math.max(0.8, Math.hypot(land.x - m.position.x, land.z - m.position.z) / PHYS.heavyShot.speed);
    // it counts as landed half its size above the ground (updateShots), so aim the arc to reach that height right over
    // the target, or a low, flat throw touches down metres short
    const touchY = (aim ? land.y : landTop(land.x, land.z)) + Math.max(0.3, u.r * 0.6) * 0.5;
    u.vel = new THREE.Vector3((land.x - m.position.x) / T2, (touchY + 0.5 * g * T2 * T2 - m.position.y) / T2, (land.z - m.position.z) / T2);
  } else {       // light: constant speed, straight line
    const path = land.sub(m.position);
    u.len = path.length();
    u.vel = path.normalize().multiplyScalar(SHOT_SPEED);
    u.gone = 0;
  }
  u.spin = u.arc ? new THREE.Vector3(rr(-2, 2), rr(-1.5, 1.5), rr(-2, 2)) : new THREE.Vector3(rr(-10, 10), rr(-10, 10), rr(-10, 10));   // heavy things tumble slowly
  addOutline(m);   // white edge while it flies, so you can follow it
  shots.push(m);
}
// Discharge (key R): an area attack. Up to DISCHARGE.count things from everything the storm holds (all that counts in
// the Composition window: Fling ammo, Hurl's large things and the growth-only bits) burst out of the storm at once,
// evenly round a circle (each a different way, the circle turned at random each time), with a blast ring on the
// ground round the storm. No chamber: each pick is whatever the storm holds most of at that moment.
function discharge() {
  kickSlot('discharge');   // the button presses in on every press, cooldown or not
  if (dischargeCd > 0) { toast(`DISCHARGE READY IN ${Math.ceil(dischargeCd)}S`, 'cooldown'); return; }
  const pools = [ammo, big, kept], total = ammo.length + big.length + kept.length;
  if (!total) { toast('Nothing to discharge', 'cooldown'); return; }
  const { count, range: d } = st.lvl >= DISCHARGE.big.lvl ? DISCHARGE.big : DISCHARGE, n = Math.min(count, total), turn = Math.random() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const counts = new Map();
    for (const pool of pools) for (const e of pool) counts.set(e.type, (counts.get(e.type) || 0) + 1);
    let most = null;
    for (const [t, c] of counts) if (!most || c > counts.get(most)) most = t;
    const from = pools.find((pool) => pool.some((e) => e.type === most));
    let i = from.length - 1;
    while (from[i].type !== most) i--;   // (the newest of that kind)
    const a = turn + (k / n) * Math.PI * 2;
    launchShot(from.splice(i, 1)[0], new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), d, false, true);
  }
  impactBurst(st.p.clone().setY(0), funnelR(0) + DISCHARGE.ring);   // the blast round the storm itself
  dischargeCd = DISCHARGE.cooldown;
  updateBar();
}
// A storm too small to take a dead tree tears its branches off one at a time, leaving stubs on the trunk.
// Returns false once there's nothing left to take (then a dust devil just shakes the bare trunk; EF0 pulls it out).
const STRIP_EVERY = 0.35, STUMP_LVL = 1;   // EF0 and up can pull out a bare stump
function stripBranch(g, t) {
  const u = g.userData, tree = u.parts.tree;
  const left = tree.groups.filter((b) => !b.gone);
  if (!left.length) return false;
  if (t - (u.stripAt || 0) < STRIP_EVERY) { shakeThing(g, t); return true; }
  u.stripAt = t;
  const b = pick(left);
  b.gone = true;
  tree.taken++;
  const parts = treeParts(tree);
  parts.style = u.parts.style; parts.tree = tree;
  u.parts = parts;
  g.geometry.dispose();
  g.geometry = bake(parts);
  u.gain = Math.max(1, u.gain - TYPES.branch.gain);   // what's left is worth a bit less
  // the branch flies off from where it joined the tree
  const at = b.stub.pos.clone().applyQuaternion(g.quaternion).add(g.position);
  gather('branch', at);
  return true;
}
// Before a thing starts to rock: note how it stands, so rocking it never turns it. (A thing turned by a quaternion, as the
// saved map's are, can have its heading stored mirrored: x and z half a turn round, y the rest. Setting x and z back near
// 0 would then swing it to another heading, so it's rewritten the plain way first; it's the same pose.)
function steady(g) {
  const u = g.userData, r = g.rotation;
  if (u.shaking) return;
  if (Math.abs(r.x) > Math.PI / 2) r.set(r.x - Math.sign(r.x) * Math.PI, Math.PI - r.y, r.z - (Math.sign(r.z) || 1) * Math.PI);
  u.rx = r.x; u.rz = r.z;
}
const ANCHORED = new Set(['gaspump', 'mobilehome', 'lobsterboat', 'trawler']);   // these rock where they stand; the rest creep toward the funnel
const VEHICLES = new Set(['tractor', 'junkcar', 'pickup', 'sedan', 'truck', 'semi', 'stormchaser', 'chopper', 'chopper2', 'chopper3']);   // these creep only a little way (PHYS.nudge)
// A storm too small to budge it, passing over: it only sways on its springs, more the nearer the storm, and settles again
const _swayQ = new THREE.Quaternion(), _swayX = new THREE.Vector3(1, 0, 0), _swayP = new THREE.Vector3();
function sway(g, t, dt) {
  const u = g.userData, over = started && !u.car ? clamp(1.3 - offFrom(g, _swayP.copy(st.p).setY(g.position.y + 1)) / 2.5, 0, 1) : 0;
  if (!over && !u.sway) return;
  if (!u.stood) { if (u.shaking) { g.rotation.x = u.rx; g.rotation.z = u.rz; g.position.y = u.y0; u.shaking = false; } u.stood = g.rotation.clone(); }
  u.sway = (u.sway || 0) + (over - (u.sway || 0)) * (1 - Math.exp(-(over > (u.sway || 0) ? 4 : 1.5) * dt));
  if (!over && u.sway < .02) { steadied(g); return; }
  g.quaternion.setFromEuler(u.stood).multiply(_swayQ.setFromAxisAngle(_swayX, PHYS.sway[u.type] * u.sway * (Math.sin(t * 4.6 + u.ph) + .35 * Math.sin(t * 7.9))));
}
function steadied(g) { g.rotation.copy(g.userData.stood); g.userData.stood = null; g.userData.sway = 0; }
// Too heavy to lift yet: it rocks and bounces on its springs, creeps toward the funnel (never into it), and now
// and then a loose part shakes off and blows away. The closer the storm is to lifting it, the harder it strains.
function strain(g, t, dt, need, dx, dz) {
  if (st.lvl < PHYS.still[g.userData.type]) {
    const u = g.userData;
    if (u.shaking) { g.rotation.x = u.rx; g.rotation.z = u.rz; g.position.y = u.y0; u.shaking = false; }
    return;
  }
  const u = g.userData, d = Math.hypot(dx, dz) + 1e-6, k = clamp(1 - (need - st.lvl) / 2, 0.15, 1);
  const amp = 0.02 + 0.04 * k;
  if (!u.from || (u.run && !u.shaking)) u.from = { x: g.position.x, z: g.position.z };   // where it stood
  steady(g);
  g.rotation.x = u.rx + Math.sin(t * 9 + u.ph) * amp;
  g.rotation.z = u.rz + Math.cos(t * 7.3 + u.ph) * amp;
  g.position.y = u.y0 + Math.abs(Math.sin(t * 11 + u.ph)) * 0.07 * k;
  u.shaking = true;
  if (!started) return;
  if (d > funnelR(0) + u.r && !ANCHORED.has(u.type)) { const s = (VEHICLES.has(u.type) ? 0.9 : 0.5) * k * dt; g.position.x -= (dx / d) * s; g.position.z -= (dz / d) * s;
    if (VEHICLES.has(u.type)) { const ox = g.position.x - u.from.x, oz = g.position.z - u.from.z, o = Math.hypot(ox, oz); if (o > PHYS.nudge) { g.position.x = u.from.x + ox * PHYS.nudge / o; g.position.z = u.from.z + oz * PHYS.nudge / o; } }
  }
  u.shedT = (u.shedT ?? rr(0.3, 1)) - dt * k;
  if (u.shedT <= 0) { u.shedT = rr(0.7, 1.5); shedPart(g); }
}
// something it could lift is in reach, but Hurl holds all it can: a line in the alert list, at most every 4 s
function storageFull(t) {
  if (t - fullAt > 4 && started) { fullAt = t; toast(`LARGE STORAGE FULL (${bigMax()}/${bigMax()}) — HURL ONE FIRST`, 'cooldown'); }
}
// one of a vehicle's loose parts tears off: it becomes a free piece for the wind (destruct.js) and is gone from the vehicle
function shedPart(g) {
  const u = g.userData, loose = u.parts.filter((p) => p.loose);
  if (!loose.length) return;
  const p = pick(loose);
  g.updateMatrixWorld();
  const pos = p.pos.clone().applyMatrix4(g.matrixWorld), quat = g.quaternion.clone().multiply(p.quat);
  const v = new THREE.Vector3(st.p.x - pos.x, 0, st.p.z - pos.z).setLength(3);
  if (!D.debris([{ geo: p.geo === 'box' || p.slab ? 'box' : 'cyl8', hex: p.color.getHex(), pos, quat, scale: p.scale.clone(), kind: p.loose, v, gain: 0.3 }])) return;
  u.parts.splice(u.parts.indexOf(p), 1);
  g.geometry.dispose();
  g.geometry = bake(u.parts.filter(p => !p.pivot && !p.leg));
  u.gain = Math.max(1, u.gain - 0.3);
}
// Oil derricks and pumpjacks: from EF0 the storm tears them apart bit by bit, each bit coming away as scrap metal.
// With the last piece of scrap the rest of the wreck falls apart. The machine itself never goes into the inventory.
const TEAR_EVERY = 0.22, _pt = new THREE.Vector3();
// how high a part reaches, give or take a metre
function partTop(p) {
  if (p.reach === undefined) {
    let top = 0;
    for (let i = 0; i < 8; i++) top = Math.max(top, _pt.set(i & 1 ? .5 : -.5, i & 2 ? .5 : -.5, i & 4 ? .5 : -.5).multiply(p.scale).applyQuaternion(p.quat).y);
    p.reach = p.pos.y + top + Math.random();
  }
  return p.reach;
}
function tearScrap(g, t, i) {
  const u = g.userData;
  if (t - (u.tearAt || 0) < TEAR_EVERY || u.type === 'derrick' && st.lvl < RIG_STRIP.below && (u.torn || 0) >= Math.floor(u.scrap * (1 - RIG_STRIP.keep))) { shakeThing(g, t); return; }
  u.tearAt = t;
  u.torn = (u.torn || 0) + 1;
  g.updateMatrixWorld();
  const left = u.scrap - u.torn;
  if (left <= 0) {   // the last of it
    things.splice(i, 1);
    const c = g.position.clone();
    gather('scrap', c.clone().setY(1.5));
    shatter(g, c.setY(-1), 4);
    collected(u.type);
    grow(u.gain || 0);
    st.shake = Math.max(st.shake, 0.25);
    return;
  }
  // the moving parts of a pumpjack go about halfway through
  if (u.pivots && u.scrap && u.torn >= u.scrap / 2) {
    for (const name in u.pivots) g.remove(u.pivots[name]);
    u.parts = u.parts.filter((p) => !p.pivot);
    u.pivots = null;
  }
  const body = u.parts.filter((p) => !p.pivot);
  const n = Math.max(1, Math.ceil(body.length / (left + 1)));
  if (u.type === 'derrick') body.sort((a, b) => partTop(a) - partTop(b));   // (the top goes first, a little raggedly, so what's left still stands on its feet)
  let at = null;
  for (let k = 0; k < n && body.length > 1; k++) {
    const j = Math.floor(rand() * body.length), p = body.splice(u.type === 'derrick' ? body.length - 1 : j, 1)[0];
    u.parts.splice(u.parts.indexOf(p), 1);
    at = p.pos.clone().applyMatrix4(g.matrixWorld);
  }
  g.geometry.dispose();
  g.geometry = bake(body); tops.delete(g);
  gather('scrap', at || g.position.clone().setY(1.5));
}
function shakeThing(g, t) {
  const u = g.userData, amp = 0.035 + 0.02 * Math.sin(t * 3);
  steady(g);
  g.rotation.x = u.rx + Math.sin(t * 31) * amp;
  g.rotation.z = u.rz + Math.cos(t * 27) * amp;
  u.shaking = true;
}
// Mobile homes: hits from thrown things before one breaks open, and what's inside (more to come).
// Tractors the same way: wrecked by thrown things, they come apart into tires and an engine.
// (Sucked up whole instead, they stay in one piece for Hurl.)
const BREAKS = {
  // a longhorn goes down to its third direct Fling (or Discharge) hit, whatever is thrown (hits), or to one Hurl
  cow: { hits: 3, contents: ['meat', 'meat', 'meat', 'bone', 'bone'] },
  // each takes hp of damage: a thrown thing does its load / 3.5 (heavier ammo, fewer hits); a Hurl always at least 1
  mobilehome: { hp: 3, contents: ['tv', 'sofa', 'bed', 'fridge', 'microwave'], msg: 'TRAILER WRECKED!' },
  semi: { hp: 5, contents: ['tire','tire','tire','tire','engine','scrap'], msg: 'SEMI WRECKED!' },
  lobsterboat: { hp: 4, contents: ['engine', 'plank', 'plank', 'scrap', 'lobstertrap', 'buoy'], msg: 'LOBSTER BOAT WRECKED!' },
  trawler: { hp: 7, contents: ['engine', 'scrap', 'scrap', 'plank', 'plank', 'tire', 'lobstertrap'], msg: 'TRAWLER WRECKED!' },
  tractor: { hp: 3, contents: ['tire', 'tire', 'tire', 'tire', 'engine'], msg: 'TRACTOR WRECKED!' },
  junkcar: { hp: 3, contents: ['engine', 'scrap', 'scrap', 'scrap'], msg: 'JUNK CAR WRECKED!' },
  pickup: { hp: 3, contents: ['tire', 'tire', 'tire', 'tire', 'engine'], msg: 'PICKUP WRECKED!' },
  sedan: { hp: 3, contents: ['tire', 'tire', 'tire', 'tire', 'engine'], msg: 'CAR WRECKED!' },
  chopper: { hp: 2, contents: ['tire', 'tire', 'engine', 'scrap'], msg: 'CHOPPER WRECKED!' },
  chopper2: { hp: 2, contents: ['tire', 'tire', 'engine', 'scrap'], msg: 'CHOPPER WRECKED!' },
  chopper3: { hp: 2, contents: ['tire', 'tire', 'engine', 'scrap'], msg: 'CHOPPER WRECKED!' },
  stormchaser: { hp: 4, contents: ['tire', 'tire', 'tire', 'tire', 'engine', 'camcorder'], msg: 'Stormchasers Knocked Out!' },
  truck: { hp: 3, contents: ['tire', 'tire', 'tire', 'tire', 'engine'], msg: 'TRUCK WRECKED!' },
  // an oil pump knocked down by thrown things comes apart into 5 scrap metal, lying there for the storm to come and take
  pumpjack: { hp: 3, contents: ['scrap', 'scrap', 'scrap', 'scrap', 'scrap'], msg: 'OIL PUMP WRECKED!' },
  // and an oil derrick into its 8
  flagpole: { hp: 3, contents: Array(6).fill('fieldstone'), msg: 'FLAGPOLE WRECKED!' },
  windmill: { hp:3, contents:Array(6).fill('scrap'), msg:'WINDMILL WRECKED!' },
  derrick: { hp: 3, contents: Array(8).fill('scrap'), msg: 'OIL DERRICK WRECKED!' },
};
function breakOpen(o) {
  if (STRUCTURES.has(o.userData.type)) tally.razed++;
  stat(o.userData.type);   // a trailer broken open or a tractor wrecked
  const c = o.position.clone();
  shatter(o, c.clone().setY(-1), 6);
  spill(c, o.userData.type, Math.min(BREAKS[o.userData.type].contents.length - 1, o.userData.torn || 0));   // (less what the storm already tore off it)
}
// Everything inside bursts out, tumbles through the air and lands strewn about at odd angles.
// Once down it's an ordinary thing on the ground for the storm to collect.
const tossed = [];
// one thing thrown out of a wreck at `c`: it flies off and lands scattered on the ground, there to be picked up
function toss(type, c, variant, gain = TYPES[type].gain) {
  const T = TYPES[type], parts = T.build({ variant });
  const m = new THREE.Mesh(bake(parts), objMat);
  m.castShadow = m.receiveShadow = true;
  const a = rand() * Math.PI * 2, out = rr(3, 7);
  m.position.set(c.x + Math.cos(a) * 1.5, Math.max(1.2, (c.y || 0) + 0.5), c.z + Math.sin(a) * 1.5);
  m.rotation.set(rr(-1, 1), rand() * Math.PI * 2, rr(-1, 1));
  m.userData = { type, parts, req: T.req, gain, r: T.r, large: !!T.large, rx: 0, rz: 0, roll: 0, ph: rand() * 6,
    fly: new THREE.Vector3(Math.cos(a) * out, rr(4, 7), Math.sin(a) * out), spin: new THREE.Vector3(rr(-5, 5), rr(-5, 5), rr(-5, 5)) };
  scene.add(m);
  tossed.push(m);
}
function spill(c, from, skip = 0) {
  const B = BREAKS[from];
  st.shake = Math.max(st.shake, 0.4);
  for (const type of B.contents.slice(skip)) toss(type, c);
  if (B.msg) wrecked(B.msg);
}
// the top of the land, or the sea's surface over the sea
const _sea = new THREE.Vector3();
const landTop = (x, z) => Math.max(heightAt(x, z), land.lakeY(x,z), seaDepth(x, z) > 0 ? WATER_Y : -Infinity);
// ...and never under the ground as it's drawn (its cells cut across the hollows)
const groundTop = (x, z) => Math.max(landTop(x, z), land.surfaceY(x, z));
// something falls in the sea: a splash, then the light and wooden float off bobbing, the rest sinks out of sight
const FLOATS = new Set(['tumbleweed', 'crate', 'hay', 'plank', 'branch', 'debris', 'driftwood', 'rowboat', 'lobsterboat', 'trawler', 'lobstertrap', 'buoy', 'wheel', 'deadtree', 'pine']);
const afloat = [];
function intoSea(m) {
  const u = m.userData;
  D.fx('splash', _sea.set(m.position.x, WATER_Y, m.position.z), Math.min(2.5, 0.4 + (u.r || 0.5) * 0.6));
  u.sea = { t: 0, sink: !FLOATS.has(u.type), ph: Math.random() * 6 };
  m.position.y = WATER_Y;
  afloat.push(m);
}
function updateAfloat(dt, t) {
  for (let i = afloat.length - 1; i >= 0; i--) {
    const m = afloat[i], s = m.userData.sea;
    s.t += dt;
    if (s.sink) {
      m.position.y -= dt * (0.4 + s.t * 0.6);
      m.rotation.x += dt * 0.3;
      if (s.t > 4) { afloat.splice(i, 1); dropMesh(m); }
      continue;
    }
    // bobbing, drifting slowly toward the shore; after a while it washes up and can be picked up again
    m.position.y = WATER_Y + 0.05 - (BOAT.BOATS[m.userData.type]?.draft || 0) + Math.sin(t * 2 + s.ph) * 0.08;
    m.rotation.z = Math.sin(t * 1.3 + s.ph) * 0.15;
    m.position.z -= dt * 0.6;
    if (seaDepth(m.position.x, m.position.z) < 0.02) {
      afloat.splice(i, 1);
      m.position.y = landTop(m.position.x, m.position.z) + 0.04;
      m.userData.y0 = m.position.y;
      delete m.userData.sea;
      things.push(m);
    }
  }
}
// ---------- Boats (boats.js): afloat, tied up at a dock, their gear on deck ----------
// Each rides the swell with its gear, which is loose for the storm to take. Its ropes run to the nearest cleats on the dock;
// one goes when the boat or its cleat does. When the storm takes the boat, whatever's left aboard drops in the water.
const boats = [], SWELL = { up: .035, roll: .014, pitch: .005 };   // how far they lift (metres) and rock (radians)
let ropes = null;
const _bt = new THREE.Vector3(), _bq = new THREE.Vector3();
// where a boat sits at (x, z): on the water if there's enough, else on the ground
const boatY = (type, x, z) => Math.max(land.surfaceY(x, z), (seaDepth(x, z) > 0 ? WATER_Y : land.lakeY(x, z)) - BOAT.BOATS[type].draft);
function setBoat(g, item) {
  const B = BOAT.BOATS[item.type], a = g.rotation.y, c = Math.cos(a), s = Math.sin(a), { x, z } = g.position;
  const load = B.load.map(([type, u, v, turn, up], i) => {
    const m = spawn(type, x + u * c + v * s, z - u * s + v * c, a + turn, { variant: i });
    m.position.y = m.userData.y0 = item.y + B.deck(u) + up + .015;
    if (item.uid) m.userData.mapId = 'a' + item.uid + ':' + i;
    return m;
  });
  boats.push({ g, B, load, floats: item.y > land.surfaceY(x, z) + .02 && Math.abs(item.y - boatY(item.type, x, z)) < .1, ph: x * .7 + z, ties: [] });
}
function tieUp() {   // once the docks and boats are all in place
  const posts = D.structures.filter((S) => S.name === 'dock').flatMap((S) => S.pieces.filter((pc) => !pc.state && pc.kind.name === 'rail' && Math.abs(pc.size.y - .065) < .001));   // (the cleats' bars)
  let n = 0;
  for (const b of boats) {
    if (!b.floats) continue;
    b.g.updateMatrixWorld();
    for (const [x, y, w] of b.B.ties) {
      let best = 6.5, tie = null;
      for (const pc of posts) for (const q of [-1, 1]) {
        const d = _bt.set(x, y, q * w).applyMatrix4(b.g.matrixWorld).distanceTo(pc.p) + (b.ties.some((o) => o.pc === pc) ? 1.5 : 0);
        if (d < best) { best = d; tie = { a: new THREE.Vector3(x, y, q * w), pc, d, slack: Math.min(.3, .06 + d * .05) }; }
      }
      if (tie) { b.ties.push(tie); n++; }
    }
  }
  if (!n) return;
  const { cuts, sides } = BOAT.ROPE, geo = new THREE.BufferGeometry(), idx = [];
  for (let r = 0; r < n; r++) for (let i = 0; i < cuts - 1; i++) for (let k = 0; k < sides; k++) { const o = (r * cuts + i) * sides, l = (k + 1) % sides; idx.push(o + k, o + sides + k, o + l, o + l, o + sides + k, o + sides + l); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * cuts * sides * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  ropes = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xb09a6c, flatShading: true, side: THREE.DoubleSide }));
  ropes.frustumCulled = false; ropes.castShadow = true; ropes.raycast = () => {};
  scene.add(ropes);
}
function clearBoats() { boats.length = 0; if (ropes) { scene.remove(ropes); ropes.geometry.dispose(); ropes.material.dispose(); ropes = null; } }
function updateBoats(t) {
  if (!boats.length) return;
  let at = 0;
  const near = boats.some(({ g }) => camera.position.distanceToSquared(g.position) < 260 ** 2);
  for (const b of boats) {
    const { g, load } = b, u = g.userData;
    if (!b.gone && (!g.parent || u.held)) {   // taken or wrecked
      b.gone = true;
      for (const m of load) {
        const i = m.parent && !m.userData.held ? things.indexOf(m) : -1;
        if (i < 0) continue;
        if (b.floats) { things.splice(i, 1); intoSea(m); } else m.position.y = m.userData.y0 = land.surfaceY(m.position.x, m.position.z) + .02;
      }
    }
    if (b.gone || !b.floats || !near) continue;
    const up = Math.sin(t * .9 + b.ph) * SWELL.up;
    if (!u.shaking) { g.position.y = u.y0 + up; g.rotation.x = u.rx + Math.sin(t * .7 + b.ph) * SWELL.roll; g.rotation.z = u.rz + Math.cos(t * .53 + b.ph) * SWELL.pitch; }
    for (const m of load) if (m.parent && !m.userData.held && !m.userData.shaking && !m.userData.sea) m.position.y = m.userData.y0 + up;
  }
  if (!ropes) return;
  ropes.visible = near;
  if (!near) return;
  const pos = ropes.geometry.attributes.position;
  for (const b of boats) {
    if (b.ties.length && !b.gone) b.g.updateMatrixWorld();
    for (const tie of b.ties) {
      if (b.gone || tie.pc.state) { pos.array.fill(0, at, at += BOAT.ROPE.cuts * BOAT.ROPE.sides * 3); continue; }
      at = BOAT.hangRope(pos.array, at, _bt.copy(tie.a).applyMatrix4(b.g.matrixWorld), _bq.copy(tie.pc.p), tie.slack);
    }
  }
  pos.needsUpdate = true;
}
function updateTossed(dt) {
  for (let i = tossed.length - 1; i >= 0; i--) {
    const m = tossed[i], u = m.userData;
    u.fly.y -= 18 * dt;
    m.position.addScaledVector(u.fly, dt);
    m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt; m.rotation.z += u.spin.z * dt;
    const floor = landTop(m.position.x, m.position.z);
    if (m.position.y > floor || u.fly.y > 0) continue;
    tossed.splice(i, 1);
    if (floor <= WATER_Y + 1e-3) { intoSea(m); continue; }
    // landed: settle askew where it fell
    m.position.y = floor + 0.04;
    u.rx = rr(-0.35, 0.35); u.rz = rr(-0.35, 0.35);
    m.rotation.set(u.rx, m.rotation.y, u.rz);
    delete u.fly; delete u.spin;
    u.y0 = m.position.y;
    things.push(m);
  }
}
// Thrown things get a soft glow only while they're in the air: the same mesh drawn again from its back faces,
// pushed out a little in screen space, in a warm translucent white: a thin core and a fainter, wider halo,
// so it reads as a bloom rather than a hard line. Off again the moment they land.
const glowMat = (px, opacity) => new THREE.ShaderMaterial({
  uniforms: { res: { value: new THREE.Vector2(1, 1) }, px: { value: px }, col: { value: new THREE.Color(0xfff3dc) }, a: { value: opacity } },
  side: THREE.BackSide, transparent: true, depthWrite: false,
  vertexShader: `uniform vec2 res; uniform float px;
    void main() {
      vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec2 n = (projectionMatrix * vec4(normalMatrix * normal, 0.0)).xy;
      c.xy += normalize(n + 1e-6) * px * 2.0 / res * c.w;
      gl_Position = c;
    }`,
  fragmentShader: 'uniform vec3 col; uniform float a; void main() { gl_FragColor = vec4(col, a); }',
});
const glowCore = glowMat(1.0, 0.55), glowHalo = glowMat(2.2, 0.16);
function addOutline(m) {
  const glow = new THREE.Group();
  for (const mat of [glowHalo, glowCore]) {
    mat.uniforms.res.value.set(rt.width, rt.height);
    const o = new THREE.Mesh(m.geometry, mat);
    o.raycast = () => {};
    o.renderOrder = 1;
    glow.add(o);
  }
  m.add(glow);
  m.userData.outline = glow;
}
function dropOutline(m) {
  if (m.userData.outline) { m.remove(m.userData.outline); m.userData.outline = null; }
}
// ...and where one lands, a soft flash and two thin rings of shock spreading over the ground
const bursts = [];
const ringGeo = new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), flashGeo = new THREE.IcosahedronGeometry(1, 0);
function impactBurst(p, size) {
  const y = Math.max(landTop(p.x, p.z), p.y - 1) + 0.08;
  const mk = (geo, color) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, fog: false }));
    m.position.set(p.x, y, p.z);
    m.renderOrder = 5;
    scene.add(m);
    return m;
  };
  bursts.push({ ring: mk(ringGeo, 0xfff3dc), ring2: mk(ringGeo, 0xffe6a0), flash: mk(flashGeo, 0xfff3dc), size, t: 0 });
}
// Chimney smoke: small pale puffs rise from every lived-in cabin's capstone, swell, drift downwind and fade.
// A shared pool of faceted puffs (the game's chunky look); a chimney stops smoking once its capstone is knocked off.
const SMOKE_POOL = 48, SMOKE_LIFE = 3.6, SMOKE_RANGE = 320;
const smokeGeo = new THREE.IcosahedronGeometry(1, 0), puffs = [];
for (let i = 0; i < SMOKE_POOL; i++) {
  const m = new THREE.Mesh(smokeGeo, new THREE.MeshBasicMaterial({ color: 0xdcd8d0, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; m.userData.life = 0;
  scene.add(m); puffs.push(m);
}
function updateSmoke(dt) {
  for (const c of chimneys) {
    if (c.pc.state !== 0 || c.pc.p.distanceTo(camera.position) > SMOKE_RANGE) continue;
    c.next -= dt;
    if (c.next > 0) continue;
    c.next = 0.55 + Math.random() * 0.4;
    const m = puffs.find((p) => !p.visible);
    if (!m) continue;
    m.position.set(c.pc.p.x + (Math.random() - 0.5) * 0.2, c.pc.p.y + 0.2, c.pc.p.z + (Math.random() - 0.5) * 0.2);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    m.userData.life = SMOKE_LIFE * (0.85 + Math.random() * 0.3); m.userData.age = 0;
    m.visible = true;
  }
  for (const m of puffs) {
    if (!m.visible) continue;
    const u = m.userData;
    u.age += dt;
    const k = u.age / u.life;
    if (k >= 1) { m.visible = false; continue; }
    m.position.y += dt * (1.1 - k * 0.5);
    m.position.addScaledVector(WIND, dt * (0.3 + k * 0.9));
    m.scale.setScalar(0.22 + k * 0.85);
    m.rotation.y += dt * 0.4;
    m.material.opacity = 0.6 * Math.min(1, u.age * 4) * (1 - k);
  }
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.t += dt;
    const k = b.t / 0.55;
    if (k >= 1) {
      for (const m of [b.ring, b.ring2, b.flash]) { scene.remove(m); m.material.dispose(); }
      bursts.splice(i, 1);
      continue;
    }
    const e = 1 - (1 - k) ** 3;   // fast out, easing to a stop
    b.ring.scale.setScalar(b.size * (0.3 + 1.7 * e));
    b.ring.material.opacity = 0.5 * (1 - k);
    b.ring2.scale.setScalar(b.size * (0.2 + 1.1 * e));
    b.ring2.material.opacity = 0.35 * (1 - k) ** 2;
    b.flash.scale.setScalar(b.size * 0.5 * (1 - k) * (0.6 + 0.4 * Math.min(1, k * 6)));
    b.flash.material.opacity = Math.max(0, 0.4 - k * 0.9);
  }
}
// How far a flung thing is from something, over the ground. An 18-wheeler is far longer than it is wide, so it's measured from its real
// sides: a circle round one takes in the truck parked beside it too.
const LONG = new Set(['semi', 'lobsterboat', 'trawler']), _lp = new THREE.Vector3();
function offFrom(o, p) {
  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox, l = o.worldToLocal(_lp.copy(p));
  return Math.hypot(Math.max(b.min.x - l.x, 0, l.x - b.max.x), Math.max(b.min.z - l.z, 0, l.z - b.max.z));
}
function updateShots(dt) {
  flingCd = Math.max(0, flingCd - dt);
  updateHurlCd(dt);
  updateBursts(dt);
  updateFire(dt);
  for (let i = shots.length - 1; i >= 0; i--) {
    const m = shots[i], u = m.userData;
    m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt; m.rotation.z += u.spin.z * dt;
    // this frame's flight, in steps no longer than half a metre so it can't skip through a thin wall
    let move;
    // gravity half before the move and half after, so the arc follows the exact curve fireAt aimed (else it dips early)
    if (u.arc) { u.vel.y -= PHYS.heavyShot.gravity * dt / 2; move = u.vel.length() * dt; }
    else move = Math.min(SHOT_SPEED * dt, u.len - u.gone);
    const n = Math.max(1, Math.ceil(move / 0.5)), rad = Math.max(0.3, u.r * 0.6);
    let hit = false;
    for (let k = 0; k < n && !hit; k++) {
      if (u.arc) m.position.addScaledVector(u.vel, dt / n);
      else { m.position.addScaledVector(u.vel, move / n / SHOT_SPEED); u.gone += move / n; }
      // it stops where it was aimed, or early if it slams into something standing in the way: a thing or a structure
      if (u.flung) {
        const y = m.position.y;
        for (const o of things) {   // (as tall as each thing really is, and tall ones narrower toward the top)
          const ou = o.userData, dx = Math.abs(o.position.x - m.position.x), dz = Math.abs(o.position.z - m.position.z);
          if (dx > 8 || dz > 8 || ou.post) continue;
          const long = LONG.has(ou.type), wide = (long ? 0 : ou.r) + u.r * .6, off = long ? offFrom(o, m.position) : Math.hypot(dx, dz);
          if (off >= wide) continue;
          const top = topOf(o), up = y - o.position.y;
          if (up - rad * .5 > top || top > 4 && (o === u.aimed || off > wide * (1 - .6 * clamp(up / top, 0, 1)))) continue;   // (one it's aimed at, it goes all the way to the spot)
          hit = true; break;
        }
        if (y < landTop(m.position.x, m.position.z) - .2) hit = true;   // (a rise in the way)
      } else if (m.position.y < 3) for (const o of things) {
        if (o.userData.post) continue;   // (high over its head)
        if (Math.abs(o.position.x - m.position.x) > 8 || Math.abs(o.position.z - m.position.z) > 8) continue;
        if (Math.hypot(o.position.x - m.position.x, o.position.z - m.position.z) < o.userData.r + u.r * 0.6 && m.position.y < 0.6 + o.userData.r * 1.6) { hit = true; break; }
      }
      if (!hit && D.blocks(m.position, rad, u.into)) hit = true;   // (into: the building it's aimed at, which it hits at the very spot)
      if (!hit) hit = u.arc ? m.position.y <= landTop(m.position.x, m.position.z) + rad * 0.5 && u.vel.y < 0 : u.gone >= u.len - 1e-3;
    }
    if (u.arc) u.vel.y -= PHYS.heavyShot.gravity * dt / 2;
    if (!hit) continue;
    smash(m, u);
    shots.splice(i, 1);
  }
}
// A thrown thing hits: the load is its weight times its speed (PHYS in config.js). It breaks structure pieces
// (destruct.js) and things standing nearby; tractors and mobile homes take a few light hits or one heavy one.
const HURL_BLAST = 8;   // metres: two ground squares every way from where a hurled thing lands
const FRAGILE = new Set(['hay', 'trough', 'driftwood', 'roughneck', 'hayseed', 'trailertrash', 'bumpkin', 'miner', 'drifter', 'ranger', 'biker', 'biker2', 'biker3']);   // for Hurl, but light enough for a throw to smash
const CABIN_HP = 3;   // a log cabin's damage before it comes down, taken like a tractor's (load / 3.5 a Fling hit)
// TNT thrown with Fling explodes (TNT in config.js): a ball of fire that rolls up into black smoke, one mesh for all of it.
const FIRE_MAX = 240, fires = [], fireMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), FIRE_MAX);
fireMesh.frustumCulled = false; fireMesh.count = 0; fireMesh.setColorAt(0, new THREE.Color(1, 1, 1));
scene.add(fireMesh);
const FIRE_TONES = [[0, 0xfff6c8], [.1, 0xffc93a], [.24, 0xff7a1a], [.4, 0xa8321a], [.55, 0x3a2f2b], [1, 0x57504a]].map(([t, c]) => [t, new THREE.Color(c)]), _fc = new THREE.Color();
function explode(p, size) {
  const y = Math.max(p.y, landTop(p.x, p.z)) + .4;
  for (let i = 0; i < 80 && fires.length < FIRE_MAX; i++) {
    const low = i < 26, a = Math.random() * 6.283, up = low ? .06 : Math.random(), s = size * (low ? 3.4 + Math.random() * 2 : .5 + Math.random() * 3.6);   // a skirt of it along the ground, the rest up
    fires.push({ x: p.x, y, z: p.z, vx: Math.cos(a) * s * Math.sqrt(1 - up * up), vz: Math.sin(a) * s * Math.sqrt(1 - up * up), vy: s * up * 1.3, rise: low ? .4 : 1.2 + Math.random() * 1.6,
      r: size * (low ? .08 + Math.random() * .07 : .12 + Math.random() * .17), t: 0, life: (low ? .7 : 1.1) + Math.random() * .9, heat: .7 + Math.random() * .7, spin: Math.random() * 6 });
  }
  D.fx('sparks', p, 24); D.fx('splinters', p, 16); D.fx('dust', p, 10);
  D.fx('boom', p, clamp(1.15 - p.distanceTo(camera.position) / 320, .25, 1));
}
function updateFire(dt) {
  if (!fires.length && !fireMesh.count) return;
  let n = 0;
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i], k = (f.t += dt) / f.life;
    if (k >= 1) { fires.splice(i, 1); continue; }
    const e = Math.exp(-4.2 * dt);
    f.vx *= e; f.vz *= e; f.vy = f.vy * e + f.rise * dt * 3;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    _po.position.set(f.x, f.y, f.z); _po.rotation.set(f.spin, f.spin * 2 + k, 0);
    _po.scale.setScalar(f.r * Math.min(1, .35 + k * 7) * (1 + k * .7) * (1 - k ** 4));
    _po.updateMatrix(); fireMesh.setMatrixAt(n, _po.matrix);
    const w = Math.min(1, k * f.heat); let j = 1; while (w > FIRE_TONES[j][0]) j++;
    const [t0, c0] = FIRE_TONES[j - 1], [t1, c1] = FIRE_TONES[j];
    fireMesh.setColorAt(n++, _fc.copy(c0).lerp(c1, (w - t0) / (t1 - t0)));
  }
  fireMesh.count = n; fireMesh.instanceMatrix.needsUpdate = true; fireMesh.instanceColor.needsUpdate = true;
}
function smash(m, u) {
  const boom = u.type === 'tnt' && u.flung, wide = u.hurl || boom, reach = HURL_BLAST * (boom ? TNT.blast : 1);
  m.position.y = Math.max(m.position.y, 0.2);
  dropOutline(m);
  if (boom) explode(m.position, reach / 2);
  impactBurst(m.position, wide ? reach / 2 : 1.8 + u.r * 2);   // the ring grows to twice its size
  const speed = u.vel.length(), dir = u.vel.clone().divideScalar(speed || 1);
  const load = PHYS.impactK * PHYS.impactMult * (boom ? TNT.damage * weightOf(TNT.heaviest) * TNT.speed : weightOf(u.type) * speed);
  // a hurled thing hits everything within HURL_BLAST of where it lands: full force in the middle, less further out
  const R = wide ? reach / PHYS.near : 0.8 + u.r * 0.8, far = R * PHYS.near, metal = PHYS.metal.includes(u.type);
  const res = D.hit(m.position, dir, load, R, metal ? 'metal' : 'wood', null, boom ? TNT.damage : u.hurl);
  // a log cabin comes down once its Fling hits add up to CABIN_HP, the same damage a tractor or trailer takes
  if (!wide) for (const S of D.structures) {
    if (S.name !== 'cabin' || !S.attached || S.done) continue;
    if (Math.hypot(S.center.x - m.position.x, S.center.z - m.position.z) > S.radius + u.r + 0.5) continue;
    S.hp = (S.hp ?? CABIN_HP) - load / 3.5;
    if (S.hp <= 0) D.blast(S.center, Math.hypot(S.radius, S.top - S.center.y) + 0.5, 1e9);   // (every piece of it, chimney and all)
  }
  let hits = 0;
  for (let k = things.length - 1; k >= 0; k--) {
    const o = things[k], ou = o.userData;
    const long = u.flung && !boom && LONG.has(ou.type);
    let d = long ? offFrom(o, m.position) : Math.hypot(o.position.x - m.position.x, o.position.z - m.position.z) - ou.r;
    if (long && d > R) continue;   // (only the truck it hits)
    if (u.flung && !boom && d <= far) { const over = m.position.y - o.position.y - topOf(o); if (over > 0) d = Math.hypot(Math.max(d, 0), over); }   // (it hit something up above this)
    if (d > far || ou.post && Math.abs(o.position.y + 1 - m.position.y) > far) continue;   // (post: the Lonely Lookout, up on her tower)
    const L = load * (d <= R ? 1 : PHYS.nearShare);
    const B = BREAKS[ou.type];
    if (B?.hits) {
      if (!wide && d > R) continue;   // (a near miss doesn't count)
      ou.hp = wide ? 0 : (ou.hp ?? B.hits) - 1;
      if (ou.hp > 0) { if (ou.cow) { ou.cow.trot = Math.max(ou.cow.trot || 0, 2); ou.cow.wait = 0; } continue; }   // stung: it trots off
      things.splice(k, 1);
      breakOpen(o);
      hits++;
      continue;
    }
    if (B) {   // mobile homes and tractors: dented and knocked askew, until enough hits break them open
      ou.hp = (ou.hp ?? B.hp) - (wide ? Math.max(1, L / 3.5) : L / 3.5);   // in a hurl's blast it always takes a hit
      if (ou.hp > 0) {
        if (L > 0.5) { ou.rx += rr(-0.03, 0.03); ou.rz += rr(-0.04, 0.04); o.rotation.x = ou.rx; o.rotation.z = ou.rz; D.fx('clang', o.position, Math.min(1, L / 4)); }
        continue;
      }
      things.splice(k, 1);
      breakOpen(o);
      hits++;
      continue;
    }
    if (ou.type === 'sasquatch') spook(o);
    if (ou.large && !FRAGILE.has(ou.type)) continue;
    if (!wide && L < 2 * weightOf(ou.type) + 0.3) {   // too light a hit to smash it (a hurl smashes all of them)...
      if (!GUARDS[ou.type] || d > R) continue;
      enrage(o);
      ou.hp = (ou.hp ?? KNOCKED_OUT.hits) - 1;   // ...but on an enemy, direct hits add up
      if (ou.hp > 0) continue;
    }
    if (GUARDS[ou.type]) enrage(o);   // (the rest of his crew)
    things.splice(k, 1);
    knockOut(o);
    shatter(o, m.position, 7);
    hits++;
  }
  if (hits) st.destroyed += hits;
  st.shake = Math.max(st.shake, Math.min(0.9, 0.12 + load * 0.04));
  const wet = seaDepth(m.position.x, m.position.z) > 0 && m.position.y < WATER_Y + 1.5;
  if (wet) D.fx('splash', _sea.set(m.position.x, WATER_Y, m.position.z), Math.min(3, 0.6 + load * 0.15));
  else if (load > 1) D.fx('dust', m.position, Math.min(8, 2 + load * 0.4));
  showImpact(m.position, load, res.n + hits);
  if (BREAKS[u.type]) spill(m.position.clone().setY(0), u.type);   // a hurled trailer or tractor bursts open where it lands
  else if (u.type === 'silo') {   // a hurled silo bursts into a pile of scrap metal (SILO_SCRAP), there to be picked up
    const c = m.position.clone().setY(0);
    for (let k = SILO_SCRAP[0] + Math.floor(Math.random() * (SILO_SCRAP[1] - SILO_SCRAP[0] + 1)); k > 0; k--) toss('scrap', c);
    wrecked(WRECK_MSG.silo);
  }
  else if (WRECK_MSG[u.type]) wrecked(WRECK_MSG[u.type]);   // a hurled silo or water tower smashes
  if (boom) { scene.remove(m); m.geometry.dispose(); }   // (nothing left of it)
  else shatter(m, m.position.clone().setY(-1), 6);
}

// ---------- Impact numbers (dev menu): how hard each hit was, and how many pieces and things it broke ----------
const impactNums = { on: false, list: [] };
const numLayer = document.createElement('div');
numLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden';
document.body.append(numLayer);
function showImpact(pos, load, n) {
  if (!impactNums.on || !(load > 0.05)) return;
  const el = document.createElement('div');
  el.textContent = load.toFixed(1) + (n ? ` · ${n} BROKEN` : '');
  el.style.cssText = `position:absolute;left:0;top:0;font:bold 11px/1 ui-monospace,Menlo,monospace;white-space:nowrap;text-shadow:1px 1px 0 #000,-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000;color:${load > 8 ? '#ff6a4a' : load > 3 ? '#ffd23a' : '#fff'}`;
  numLayer.append(el);
  impactNums.list.push({ el, p: pos.clone(), t: 0 });
  if (impactNums.list.length > 40) impactNums.list.shift().el.remove();
}
function placeImpacts(dt) {
  const L = impactNums.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const n = L[i];
    n.t += dt;
    if (n.t > 1.6 || !impactNums.on) { n.el.remove(); L.splice(i, 1); continue; }
    _pv.copy(n.p).setY(n.p.y + 1 + n.t * 1.5).project(camera);
    n.el.style.visibility = _pv.z > 1 ? 'hidden' : '';
    n.el.style.opacity = 1 - smooth(n.t, 1.1, 1.6);
    n.el.style.transform = `translate(${((_pv.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-_pv.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-50%)`;
  }
}

// A new category: in one swift motion the old name above the growth bar flies off to the left and the new one swoops in
// from the right (index.html). Dropping back a category just changes the name.
let catNow = 0;
function swoop(i) {
  const el = $('cat'), old = document.createElement('span'), name = document.createElement('span');
  old.className = 'catout'; name.className = 'catin';
  old.textContent = CATS[catNow].name; name.textContent = CATS[i].name;
  old.style.color = CATS[catNow].color;   // (it leaves in its own colour)
  old.addEventListener('animationend', () => old.remove());
  el.replaceChildren(old, name);
  st.shake = 1;
  sting(i);
}
function hud() {
  const l = Math.min(st.vis, MAX_LVL), ci = Math.floor(Math.min(l + 0.002, MAX_LVL));
  if (ci !== catNow) {   // the name only: no wind speed on the HUD
    if (ci > catNow && started) swoop(ci); else $('cat').textContent = CATS[ci].name;
    $('cat').parentElement.style.setProperty('--lvl', CATS[ci].color); $('cat').classList.toggle('dark', ci === 6);
    catNow = ci;
  }
  $('bar').style.width = (ci < 6 ? Math.max(0, l - ci) * 100 : 100).toFixed(1) + '%';
}

// ---------- Traffic: cars on the highway ----------
// Sedans (blue and red) and dark green pickups come out of the tunnel at the road's west end and in off the east
// edge, drive the right-hand lane to the far end and are gone (into the dark of the tunnel, or off the map). Each
// end sends one now and then, on its own uneven timer, and never more than MAX on the road at once. They keep their
// distance from the car ahead. A storm too small to lift them tugs them off their line toward it as they pass, and they
// steer back to their lane (tugCar). From EF1 it takes them: then each is an ordinary heavy thing, hurled.
// Its own random numbers, never the map's.
const TRAFFIC = {
  max: 4,                     // cars on the road at once
  every: [9, 26],             // seconds between cars from each end (picked afresh each time)
  speed: [11, 15],            // each driver's cruising speed, m/s
  mix: [['sedan', 0, .12], ['sedan', 1, .09], ['sedan', 2, .22], ['sedan', 3, .18], ['sedan', 4, .14], ['truck', 0, .14], ['truck', 1, .11]],   // type, look, share
  lane: 1.8,                  // the middle of the lane from the road's middle line
  gap: 9,                     // metres a driver keeps behind the car ahead
  tug: { reach: 14, force: 11, off: 4, back: 3.2, small: .35 },   // the storm's pull on a passing car: metres from its edge it's felt, how hard (m/s2), the furthest it takes a car off its line, how fast the driver steers back (m/s), and the share of it a dust devil has
};
const trng = seeded(732101);
const cars = [];
let carSerial=0;
const ROAD_LEN = ROAD_PTS[ROAD_PTS.length - 1].s;
const ROAD_IN = ROAD_LEN + ROAD_TUNNEL.depth - 1, ROAD_OFF = -24;   // (s) deep in the tunnel; past the east edge
const trafficT = { east: 3 + trng() * 6, west: 8 + trng() * 10 };   // the first cars come soon after the start
// the point and the way along the road at s metres from its east end (straight on past either end)
function roadAt(s) {
  const n = ROAD_PTS.length - 1, f = s / ROAD_PTS[1].s;
  if (s <= 0 || s >= ROAD_LEN) {
    const P = s <= 0 ? ROAD_PTS[0] : ROAD_PTS[n], k = s <= 0 ? s : s - ROAD_LEN;
    return { x: P.x + P.dx * k, z: P.z + P.dz * k, dx: P.dx, dz: P.dz };
  }
  const i = Math.min(n - 1, Math.floor(f)), t = f - i, A = ROAD_PTS[i], B = ROAD_PTS[i + 1];
  const dx = A.dx + (B.dx - A.dx) * t, dz = A.dz + (B.dz - A.dz) * t, l = Math.hypot(dx, dz) || 1;
  return { x: A.x + (B.x - A.x) * t, z: A.z + (B.z - A.z) * t, dx: dx / l, dz: dz / l };
}
// put a car at its place on the road: in its lane, facing the way it drives, on the blacktop
function placeCar(g) {
  const c = g.userData.car, R = roadAt(c.s), tx = R.dx * c.dir, tz = R.dz * c.dir;
  const off = TRAFFIC.lane + (c.side ?? 0), x = R.x - tz * off, z = R.z + tx * off;   // (the right of the way it's going)
  g.position.set(x, Math.max(heightAt(x, z), 0) + 0.07 * clamp(ROAD_HALF + 1 - Math.abs(off), 0, 1) + (Math.abs(c.s-crossing.road)<10 ? crossing.height(x,z) : 0), z);
  const slip = clamp((c.sideV ?? 0) / Math.max(c.v, 4), -.5, .5), sway = c.sway ?? 0;   // (nose turned the way it's being drawn, or steered)
  g.rotation.set(sway * .035 * Math.sin(c.s * 1.9), Math.atan2(-tz, tx) - Math.atan(slip), sway * .02 * Math.sin(c.s * 1.3 + 1));
  g.userData.y0 = g.position.y;
}
// The storm's pull on a car going by: drawn sideways toward it, and slowed, while it's near; then the driver steers back into lane.
// c.side: metres off its line (+ to its right), c.sideV: how fast that's changing, c.sway: how much it's being shaken, 0-1.
function tugCar(g, c, dt) {
  const K = TRAFFIC.tug, p = g.position, dx = st.p.x - p.x, dz = st.p.z - p.z, d = Math.hypot(dx, dz);
  const open = c.s > 8 && c.s < ROAD_LEN - 18 && Math.abs(c.s - crossing.road) > 18;   // (not in the tunnel, nor on the rails)
  const k = open ? smooth(1 - (d - W * 1.3) / K.reach, 0, .8) * (st.lvl >= 1 ? 1 : K.small) : 0;
  c.side ??= 0; c.sideV ??= 0; c.sway = (c.sway ?? 0) + (k - (c.sway ?? 0)) * Math.min(1, dt * 4);
  if (!k && Math.abs(c.side) < .02 && Math.abs(c.sideV) < .05) { c.side = c.sideV = 0; c.room = null; return k; }
  const R = roadAt(c.s), tx = R.dx * c.dir, tz = R.dz * c.dir, near = Math.max(d, 3);
  if ((c.look = (c.look ?? 0) - dt) <= 0 || !c.room) { c.look = .15; c.room = roomBeside(g, c); }
  const home = clamp(-c.side * 1.3, -K.back, K.back);
  c.sideV += ((dz * tx - dx * tz) / near * K.force * k + clamp((home - c.sideV) * 4, -8, 8) * (1 - .75 * k)) * dt;
  c.sideV = clamp(c.sideV, -4.5, 4.5);
  c.v = Math.max(0, c.v + (dx * tx + dz * tz) / near * K.force * .25 * k * dt);
  const [lo, hi] = c.room, was = c.side;
  c.side += c.sideV * dt;
  if (c.side < lo || c.side > hi) { const to = clamp(c.side, lo, hi); c.side = was + clamp(to - was, -5 * dt, 5 * dt); c.sideV = (c.side - was) / dt; }   // (something in the way there: held off it)
  return k;
}
// how far a car can go to its left (-) and right (+) from here and for the next few metres, clear of whatever stands by the road
function roomBeside(g, c) {
  const max = TRAFFIC.tug.off, ahead = [0, 4, 8, 12, 16].map((k) => roadAt(c.s + k * c.dir)), mid = ahead[2];
  const solid = things.filter((o) => o !== g && !o.userData.car && o.userData.r >= .3 && Math.hypot(o.position.x - mid.x, o.position.z - mid.z) < 16 + o.userData.r), room = [0, 0];
  for (const [i, way] of [[0, -1], [1, 1]]) for (let o = .5; o <= max; o += .5) {
    const off = TRAFFIC.lane + o * way;
    if (!ahead.every((A) => {
      const x = A.x - A.dz * c.dir * off, z = A.z + A.dx * c.dir * off, y = heightAt(x, z);
      return Math.abs(y - heightAt(A.x, A.z)) < 1.2 && !solid.some((q) => Math.hypot(q.position.x - x, q.position.z - z) < q.userData.r * .8 + 1.1) && !D.blocks(_sv2.set(x, Math.max(0, y) + 1, z), 1.1) && !ponds.some((q) => inPond(q, x, z, 1.2));
    })) break;
    room[i] = o * way;
  }
  if (cars.some((o) => { const q = o.userData.car, gap = q ? (q.s - c.s) * c.dir : -99; return q && q.dir !== c.dir && gap > -6 && gap < 50; })) room[0] = Math.max(room[0], -.6);   // (one coming the other way)
  return room;
}
function sendCar(from) {
  const dir = from === 'east' ? 1 : -1, s = dir > 0 ? ROAD_OFF : ROAD_IN;
  if (cars.some((g) => g.userData.car.dir === dir && Math.abs(g.userData.car.s - s) < 20)) return false;   // its lane is still busy
  let r = trng(), k = 0;
  while (k < TRAFFIC.mix.length - 1 && r >= TRAFFIC.mix[k][2]) r -= TRAFFIC.mix[k++][2];
  const [type, variant] = TRAFFIC.mix[k], g = spawn(type, 0, 0, 0, { variant });
  placed.pop();   // (spawn noted its spot for the map's layout: a car on the move has none)
  const v = TRAFFIC.speed[0] + trng() * (TRAFFIC.speed[1] - TRAFFIC.speed[0]);
  g.userData.mapId='car'+(++carSerial);
  g.userData.car = { s, dir, v, vmax: v, variant };
  placeCar(g);
  cars.push(g);
  return true;
}
function updateTraffic(dt) {
  if (!started) return;
  if(!hooks.room?.guest)for (const end of ['east', 'west']) {
    if ((trafficT[end] -= dt) > 0) continue;
    if (cars.length < TRAFFIC.max && sendCar(end)) trafficT[end] = TRAFFIC.every[0] + trng() * (TRAFFIC.every[1] - TRAFFIC.every[0]);
    else trafficT[end] = 1 + trng() * 2;   // full up, or its lane busy: try again shortly
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const g = cars[i], u = g.userData, c = u.car;
    if (!c || !g.parent || !things.includes(g)) { cars.splice(i, 1); if (u.car && !g.parent) delete u.car; continue; }   // taken by the storm, or wrecked
    // the car ahead in this lane: keep back from it, no faster than it
    let want = c.vmax, limit=Infinity;
    for (const o of cars) {
      const d = o.userData.car;
      if (o === g || !d || d.dir !== c.dir) continue;
      const gap = (d.s - c.s) * c.dir;
      if(gap>0) limit=Math.min(limit,Math.max(0,gap-TRAFFIC.gap));
      if (gap > 0) want = Math.min(want, Math.sqrt(d.v*d.v + 12*Math.max(0,gap-TRAFFIC.gap)));
    }
    // Hold the bumper clear of the stop line. A driver too close to brake
    // when the lights first flash clears the crossing during the warning.
    const toLine=(crossing.road-c.s)*c.dir-11;
    if(!crossing.blocked) c.committed=false;
    else if(crossing.warning<=dt && crossing.angle===1 && toLine<c.v*c.v/18) c.committed=true;
    if(crossing.blocked && !c.committed && toLine>=0) {
      limit=Math.min(limit,toLine);
      want=Math.min(want,Math.sqrt(12*toLine));
    }
    if (dt > 0) want *= 1 - .35 * tugCar(g, c, dt);
    c.v += clamp(want - c.v, -9 * dt, 3 * dt);   // brakes hard, pulls away gently
    if(dt>0) c.v=Math.min(c.v,limit/dt);
    rollAxles(u.pivots, TYPES[u.type].pivots.front[1], c.v * dt);
    c.s += c.v * c.dir * dt;
    if (c.s > ROAD_IN + 0.5 || c.s < ROAD_OFF - 1) {   // through the tunnel or off the map: gone
      cars.splice(i, 1);
      things.splice(things.indexOf(g), 1);
      scene.remove(g); g.traverse(child => child.geometry?.dispose());
      continue;
    }
    placeCar(g);
  }
}

// ---------- The Lonely Lookout: a ranger up on each fire lookout (her shape and moves: ranger.js; numbers: RANGER in config.js) ----------
// She strolls back and forth round three sides of the deck and the far corners (the stairs come up through the back of it), and stops to look
// about, now and then through her binoculars. When there's a storm about she goes to the side nearest it and keeps them on it. If the
// boards go from under her she drops to the ground, unhurt, and watches from there. One set down anywhere else (World Builder, dev menu)
// has no `post`: she stands where she is.
const keepers = new Map();   // each lookout, and who's on it: { g, wait: seconds till she's back }
const DECK = 10.2, ROUND = [[-2.43, -2.72], [-2.43, 2.58], [2.43, 2.58], [2.43, -2.72]], LAPS = [0, 5.3, 10.16, 15.46];   // the deck's height, her way round it, and how far along that each corner is (structures.js: lookout)
const roundAt = (s) => { let i = 1; while (i < 3 && LAPS[i] < s) i++; const k = (s - LAPS[i - 1]) / (LAPS[i] - LAPS[i - 1]), [a, c] = [ROUND[i - 1], ROUND[i]]; return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k]; };
const onDeck = (S, x, z) => [S.origin.x + x * Math.cos(S.yaw) + z * Math.sin(S.yaw), S.origin.z - x * Math.sin(S.yaw) + z * Math.cos(S.yaw)];
const boards = (S) => S.floor ??= S.pieces.filter((p) => p.kind.name === 'deck' && Math.abs(p.p.y - S.origin.y - DECK) < .3);
// is there a board under this spot of the deck?
const footing = (S, x, z) => boards(S).some((p) => p.state === 0 && Math.abs((p.p.x - x) * Math.cos(S.yaw) - (p.p.z - z) * Math.sin(S.yaw)) < p.dims.x / 2 + .1 && Math.abs((p.p.x - x) * Math.sin(S.yaw) + (p.p.z - z) * Math.cos(S.yaw)) < p.dims.z / 2 + .1);
function updateKeepers(dt) {
  if (!started) return;
  for (const S of D.structures) {
    if (S.name !== 'lookout') continue;
    const K = keepers.get(S) ?? { g: null, wait: 0, n: 0 };
    keepers.set(S, K);
    if (K.g && !things.includes(K.g)) { K.g = null; K.wait = RANGER.back; }   // the storm has her, or something hit her
    if (K.g || S.done || (K.wait -= dt) > 0) continue;
    const s = 7.7, [x, z] = onDeck(S, ...roundAt(s));
    if (!footing(S, x, z)) { K.wait = 5; continue; }
    const keep = seed, m = K.g = spawn('ranger', x, z, 0);
    seed = keep; placed.pop();
    m.userData.mapId = 'ranger' + [...keepers.keys()].indexOf(S) + '-' + (++K.n);
    m.userData.post = { S, s, to: s, wait: 3 };
    m.position.set(x, m.userData.y0 = S.origin.y + DECK, z);
    m.rotation.y = S.yaw - Math.PI / 2;
  }
}
function moveRanger(g, u, dt, t) {
  const p = g.position, post = u.post, far = Math.hypot(st.p.x - p.x, st.p.z - p.z), storm = started && far < RANGER.watch;
  u.skin ??= BASE.ranger.userData.skin;
  if (started && far - W * 1.3 <= RANGER.portrait * CELL) meet('ranger');
  const face = Math.atan2(p.z - st.p.z, st.p.x - p.x);
  let speed = 0, want = storm ? face : g.rotation.y, looking = storm;
  if (post && !footing(post.S, p.x, p.z)) { delete u.post; u.drop = 0; }
  else if (post) {
    if (storm && (post.look = (post.look ?? 0) - dt) <= 0) {   // the side nearest the storm
      post.look = 1.5;
      let best = Infinity, to = post.to;
      for (let s = .3; s < LAPS[3]; s += .7) { const [x, z] = onDeck(post.S, ...roundAt(s)), d = Math.hypot(x - st.p.x, z - st.p.z); if (d < best && footing(post.S, x, z)) { best = d; to = s; } }
      if (Math.abs(to - post.s) > 1.6) post.to = to;
    }
    const left = post.to - post.s;
    if (Math.abs(left) > .06) {
      const [x, z] = onDeck(post.S, ...roundAt(clamp(post.s + Math.sign(left) * .25, 0, LAPS[3])));
      if (footing(post.S, x, z)) { speed = RANGER.walk; looking = false; want = Math.atan2(p.z - z, x - p.x); }
      else post.to = post.s;   // (the boards ahead are gone)
    } else if (!storm) {
      if (post.out === undefined) { const [x, z] = roundAt(post.s), side = Math.abs(x) > 2.4 && z < 2.5 ? Math.sign(x) : 0; post.out = post.S.yaw + (side ? (side > 0 ? 0 : Math.PI) : -Math.PI / 2) + (Math.random() - .5) * .9; post.spy = Math.random() < .6; post.wait = RANGER.pause[0] + Math.random() * (RANGER.pause[1] - RANGER.pause[0]); }
      want = post.out; looking = post.spy && post.wait > 1.5;
      if ((post.wait -= dt) <= 0) post.to = Math.random() * LAPS[3];
    }
    if (speed) delete post.out;
  }
  if (u.drop !== undefined) {   // falling
    const land = Math.max(0, heightAt(p.x, p.z));
    u.drop += 14 * dt; p.y -= u.drop * dt; looking = false;
    if (p.y <= land) { p.y = land; if (u.drop > 2) D.fx('dust', p, 3); delete u.drop; }
    u.y0 = p.y;
  }
  const off = angleTo(g.rotation.y, want);
  g.rotation.y += clamp(off, -3 * dt, 3 * dt);
  u.speed = (u.speed ?? 0) + (speed * Math.max(0, Math.cos(off)) ** 2 - (u.speed ?? 0)) * (1 - Math.exp(-7 * dt));
  if (u.speed < .02) u.speed = 0;
  if (u.post && u.speed) {
    post.s = clamp(post.s + clamp(post.to - post.s, -u.speed * dt, u.speed * dt), 0, LAPS[3]);
    [p.x, p.z] = onDeck(post.S, ...roundAt(post.s));
    u.ph += u.speed * dt / ranger.STRIDE.walk;
  }
  u.move = (u.move ?? 0) + (Math.min(1, u.speed / RANGER.walk) - (u.move ?? 0)) * (1 - Math.exp(-6 * dt));
  u.look = clamp((u.look ?? 0) + (looking && Math.abs(off) < .6 ? dt : -dt) * 1.6, 0, 1);
  const away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  if (away > RANGER.drawn || away > RANGER.drawn * .4 && (u.skip = !u.skip)) return;   // too far off to see her move, or to see every frame of it
  u.up = (u.up ?? 0) + ((storm ? clamp(Math.atan2(st.base + H * .45 - p.y - 1.6, Math.max(far, 4)), -.45, .5) : 0) - (u.up ?? 0)) * (1 - Math.exp(-3 * dt));
  ranger.poseRanger(g, u, { t, moving: u.move, looking: u.look, up: u.up });
}

// ---------- The Sasquatch: now and then, somewhere in the mountain woods (his shape and walk: sasquatch.js; numbers: SASQUATCH in config.js) ----------
// Every so often he's there among the trees of one of his haunts: he strolls about, stops and looks round, and after a while he isn't there any more.
// He comes and goes only where you can't see it happen. When the storm comes near, or something thrown hits him, he stares at it a moment, strides off,
// and slips away behind a puff of dust. One set down anywhere else (World Builder, dev menu) has no `haunt`: he stands there looking about.
const pineAbout = (pines, x, z, r) => pines.filter((o) => Math.hypot(o.position.x - x, o.position.z - z) < r).length;
const steep = (x, z) => { const s = slopeAt(x, z, _g2); return Math.hypot(s.x, s.z); };
const TAU2 = Math.PI * 2, _g2 = { x: 0, z: 0 }, _seen = new THREE.Vector3();
// his haunts: clearings in the thick of the woods up in the foothills, well apart, away from the mines and buildings and off the rock
function findHaunts() {
  const out = [], pines = things.filter((o) => o.userData.type === 'pine' && hillDepth(o.position.x, o.position.z) > SASQUATCH.depth), shut = D.structures.map((S) => S.center);
  const rnd = seeded(40417), order = pines.map((o) => [rnd(), o]).sort((a, b) => a[0] - b[0]);
  for (const [, o] of order) {
    if (out.length >= SASQUATCH.haunts) break;
    const { x, z } = o.position;
    if (out.some((h) => Math.hypot(h.x - x, h.z - z) < SASQUATCH.apart) || shut.some((c) => Math.hypot(c.x - x, c.z - z) < 28) || pineAbout(pines, x, z, 16) < SASQUATCH.trees) continue;
    const spot = openSpot({ x, z }, 9);
    if (spot) out.push(spot);
  }
  return out;
}
// somewhere within r of here with room for him to stand, on ground he can walk
function openSpot(c, r) {
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, d = r * Math.sqrt((i + 1) / 24), x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    if (freeFor(x, z, giantWay(x, z, 6)) && steep(x, z) < SASQUATCH.steep) return { x, z };
  }
  return null;
}
const giantWay = (x, z, r) => things.filter((o) => { const u = o.userData; return u.r >= .3 && !MOVERS.has(u.type) && Math.hypot(o.position.x - x, o.position.z - z) < r + u.r; });
const freeFor = (x, z, list) => hillDepth(x, z) > 0 && !(seaDepth(x, z) > 0) && !list.some((o) => o.parent && Math.hypot(o.position.x - x, o.position.z - z) < (o.userData.type === 'pine' ? .55 : o.userData.r) + .5) && !D.blocks(_sv2.set(x, Math.max(0, heightAt(x, z)) + 1.2, z), .5);
// could you see him if he stood here?
function inSight(x, z) {
  const y = Math.max(0, heightAt(x, z)) + 1.4, far = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (far > SASQUATCH.hidden) return false;
  _seen.set(x, y, z).project(camera);
  return _seen.z < 1 && Math.abs(_seen.x) < 1.12 && Math.abs(_seen.y) < 1.2;
}
function updateGiant(dt) {
  if (!started) return;
  const g = giant.g;
  if (g && !things.includes(g)) { giant.g = null; giant.wait = SASQUATCH.back; }   // the storm has him
  else if (g) {
    const u = g.userData, way = u.haunt;
    way.stay -= dt;
    const flown = u.flee > 0 && (u.flee -= dt) <= 0;
    if (flown || way.stay < 0 && !inSight(g.position.x, g.position.z)) {
      if (flown && inSight(g.position.x, g.position.z)) D.fx('dust', _sv2.copy(g.position).setY(g.position.y + 1), 8);
      things.splice(things.indexOf(g), 1); dropMesh(g); giant.g = null; giant.wait = between2(SASQUATCH.away);
    }
    return;
  }
  if ((giant.wait -= dt) > 0) return;
  giant.wait = 2;   // (try again shortly if nowhere suits)
  giant.haunts ??= findHaunts();
  const gap = (h) => Math.hypot(h.x - st.p.x, h.z - st.p.z) - W * 1.3;
  let can = giant.haunts.filter((h) => h !== giant.last && gap(h) > SASQUATCH.near + 15 && !inSight(h.x, h.z));
  const by = can.filter((h) => gap(h) < SASQUATCH.local);
  if (by.length && Math.random() < SASQUATCH.nearby) can = by;
  if (!can.length) return;
  const h = can[Math.floor(Math.random() * can.length)], at = openSpot(h, 4) ?? h, keep = seed, m = giant.g = spawn('sasquatch', at.x, at.z, 0);
  seed = keep; placed.pop();
  giant.last = h;
  m.rotation.y = Math.random() * TAU2;
  m.userData.mapId = 'sasquatch' + (++giant.n);
  m.userData.haunt = { x: h.x, z: h.z, stay: between2(SASQUATCH.stay), to: null, wait: 2 };
}
// something's hit him
function spook(o) { const u = o.userData; if (u.haunt && !u.flee) { u.flee = SASQUATCH.slip; u.stare = 0; } }
function moveGiant(g, u, dt, t) {
  const p = g.position, way = u.haunt, far = Math.hypot(st.p.x - p.x, st.p.z - p.z) - W * 1.3, storm = Math.atan2(p.z - st.p.z, st.p.x - p.x);
  u.skin ??= BASE.sasquatch.userData.skin;
  if (started && far <= SASQUATCH.portrait * CELL) meet('sasquatch');
  let top = 0, want = g.rotation.y, look = 0;
  if (way) {
    if (started && !u.flee && far < SASQUATCH.near) { u.flee = SASQUATCH.slip + SASQUATCH.stares; u.stare = SASQUATCH.stares; }
    if (u.stare > 0) { u.stare -= dt; want = storm; }
    else if (u.flee > 0) { top = SASQUATCH.stride; want = storm + Math.PI; }
    else if (way.to) {
      const dx = way.to.x - p.x, dz = way.to.z - p.z;
      if (Math.hypot(dx, dz) < .8 || (way.give -= dt) < 0) { way.to = null; way.wait = between2(SASQUATCH.pause); }
      else { top = SASQUATCH.walk; want = Math.atan2(-dz, dx); }
    } else if ((way.wait -= dt) <= 0) {
      const a = Math.random() * TAU2, d = SASQUATCH.roam * Math.sqrt(Math.random()), x = way.x + Math.cos(a) * d, z = way.z + Math.sin(a) * d;
      if (steep(x, z) < SASQUATCH.steep && freeFor(x, z, giantWay(x, z, 1))) { way.to = { x, z }; way.give = 25; } else way.wait = .3;
    } else look = Math.sin(t * .9) * .75;
    if (top) {   // round the trees and rocks, and not up a cliff
      if ((u.think = (u.think ?? 0) - dt) <= 0) {
        u.think = .2; u.solid = giantWay(p.x, p.z, 5);
        let best = -9; u.aim = want;
        for (let i = 0; i < 20; i++) {
          const a = want + i * Math.PI / 10, c = Math.cos(a), s = -Math.sin(a), ok = [.9, 1.9].filter((d) => freeFor(p.x + c * d, p.z + s * d, u.solid)).length;
          const k = Math.cos(a - want) + .3 * Math.cos(a - g.rotation.y) + ok * 1.6 - 2 * Math.max(0, steep(p.x + c * 1.5, p.z + s * 1.5) - SASQUATCH.steep);
          if (k > best) { best = k; u.aim = a; }
        }
      }
      want = u.aim;
    }
  } else look = Math.sin(t * .9) * .75;
  const off = angleTo(g.rotation.y, want);
  g.rotation.y += clamp(off, -2.6 * dt, 2.6 * dt);
  u.speed = (u.speed ?? 0) + (top * Math.max(0, Math.cos(off)) ** 2 - (u.speed ?? 0)) * (1 - Math.exp(-4 * dt));
  if (u.speed < .03) u.speed = 0;
  if (u.speed) {
    const x = p.x + Math.cos(g.rotation.y) * u.speed * dt, z = p.z - Math.sin(g.rotation.y) * u.speed * dt;
    if (freeFor(x, z, u.solid ?? []) || !freeFor(p.x, p.z, u.solid ?? [])) { p.x = x; p.z = z; u.ph += u.speed * dt / sasquatch.STRIDE; } else u.speed = 0;
    p.y = u.y0 = Math.max(0, heightAt(p.x, p.z));
  }
  u.move = (u.move ?? 0) + (Math.min(1, u.speed / SASQUATCH.walk) - (u.move ?? 0)) * (1 - Math.exp(-5 * dt));
  u.gaze = (u.gaze ?? 0) + (look - (u.gaze ?? 0)) * (1 - Math.exp(-4 * dt));
  const away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  if (away > SASQUATCH.drawn || away > SASQUATCH.drawn * .4 && (u.skip = !u.skip)) return;   // too far off to see him move, or to see every frame of it
  sasquatch.poseSasquatch(g, u, { t, moving: u.move, look: u.gaze });
}

// ---------- The Dusty Drifter: a hitchhiker (his shape and moves: drifter.js; numbers: DRIFTER in config.js) ----------
// He comes out of the tunnel and walks east along the right-hand shoulder, `way.s` metres up the road and `way.off` out from its
// middle, waits for trains, stands with his thumb out just before the gas station, then goes on to the edge of the map; a while
// later he's back at the tunnel. Whenever the storm comes near he turns to it and asks for a lift, and
// if he hasn't got one a few seconds later he walks on (from the gas station too). One set down anywhere else
// (World Builder, dev menu) has no `way`: he stands where he is with his thumb out.
function updateHitcher(dt) {
  if (!started) return;
  const g = hitcher.g;
  if (g && g.userData.way.done) { things.splice(things.indexOf(g), 1); dropMesh(g); hitcher.g = null; hitcher.wait = DRIFTER.next; }
  else if (g && !things.includes(g)) { hitcher.g = null; hitcher.wait = DRIFTER.back; }   // the storm has him, or something hit him
  if (hitcher.g || (hitcher.wait -= dt) > 0) return;
  const keep = seed, m = hitcher.g = spawn('drifter', 0, 0, 0), s = ROAD_LEN + 6, R = roadAt(s);
  seed = keep; placed.pop();
  m.userData.mapId = 'drifter' + (++hitcher.n);
  m.userData.way = { s, off: 3.7, want: 3.7, wait: DRIFTER.stop[1], look: 0 };
  m.position.set(R.x + R.dz * 3.7, 0, R.z - R.dx * 3.7);   // (there from the first frame: made at the middle of the map, he'd be beside a storm that's just starting)
  m.rotation.y = Math.atan2(R.dz, -R.dx);
}
const HITCH_AT = roadNear(...GAS.SITE.at(0, 0)).p.s + DRIFTER.stop[0];
// a clear line along the shoulder for the next few metres, as near its usual place as can be
function shoulder(way) {
  if (Math.abs(way.s - crossing.road) < 14) return 3.25;       // (inside the signal posts)
  if (way.s > ROAD_LEN - 8) return 3.7;                     // (inside the tunnel mouth)
  const c = roadAt(way.s - 3), solid = things.filter((o) => o.userData.r >= .3 && !o.userData.car && !GUARDS[o.userData.type] && !FRIENDS[o.userData.type] && Math.hypot(o.position.x - c.x, o.position.z - c.z) < 14 + o.userData.r);
  const clear = (off) => { for (let k = 0; k <= 6; k++) {
    const R = roadAt(way.s - k), x = R.x + R.dz * off, z = R.z - R.dx * off;
    if (solid.some((o) => Math.hypot(o.position.x - x, o.position.z - z) < o.userData.r + .45) || D.blocks(_sv2.set(x, Math.max(0, heightAt(x, z)) + 1, z), .4) || ponds.some((o) => inPond(o, x, z, .4))) return false;
  } return true; };
  return [4.15, 3.4, 5.2, 6.2, 7.4].find(clear) ?? way.want;
}
function moveDrifter(g, u, dt, t) {
  const p = g.position, way = u.way, far = Math.hypot(st.p.x - p.x, st.p.z - p.z) - W * 1.3;
  u.skin ??= BASE.drifter.userData.skin;
  if (started && far < DRIFTER.near) {
    if (!u.asked && t - (u.left ?? -99) > DRIFTER.again) { shout(g, 'Can I catch a lift?', true); u.stand = DRIFTER.stands; }
    u.asked = true;
  } else if (u.asked && far > DRIFTER.near + 2 * CELL) { u.asked = false; u.left = t; }   // (well clear, so skirting the edge isn't leaving)
  if (started && far <= DRIFTER.portrait * CELL) meet('drifter');
  let speed = 0, face = null, thumb = !way;
  if (way) {
    const R = roadAt(way.s), ahead = Math.atan2(R.dz, -R.dx);   // (east is down the road's numbers)
    if (u.asked && !(u.stand > 0) && way.s <= HITCH_AT) way.wait = 0;   // (asked, and no lift: no more waiting by the gas station)
    if (u.stand > 0) { u.stand -= dt; thumb = true; face = Math.atan2(p.z - st.p.z, st.p.x - p.x); }
    else if (way.s <= HITCH_AT && way.wait > 0) { way.wait -= dt; thumb = true; face = ahead + Math.PI; }   // looking back at what's coming, his thumb out over the road
    else if (crossing.blocked && way.s > crossing.road + 8 && way.s < crossing.road + 12) face = ahead;     // a train
    else { speed = DRIFTER.walk; face = ahead; }
    const off = angleTo(g.rotation.y, face);
    g.rotation.y += clamp(off, -3.4 * dt, 3.4 * dt);
    speed *= Math.max(0, Math.cos(off)) ** 2;
    u.speed = (u.speed ?? 0) + (speed - (u.speed ?? 0)) * (1 - Math.exp(-7 * dt));
    if (u.speed < .02) u.speed = 0;
    way.s -= u.speed * dt;
    if (u.speed && (way.look -= dt) <= 0) { way.look = .7; way.want = shoulder(way); }
    way.off += clamp(way.want - way.off, -.7 * dt, .7 * dt) * u.speed / DRIFTER.walk;
    const N = roadAt(way.s);
    p.x = N.x + N.dz * way.off; p.z = N.z - N.dx * way.off;
    p.y = u.y0 = Math.max(0, heightAt(p.x, p.z)) + (way.off < 4.6 ? .105 - .012 * way.off : .03) + (Math.abs(way.s - crossing.road) < 10 ? crossing.height(p.x, p.z) : 0);
    if (way.s < ROAD_OFF) way.done = true;
    u.ph += u.speed * dt / drifter.STRIDE.walk;
  }
  const k = 1 - Math.exp(-6 * dt), away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  u.move = (u.move ?? 0) + (Math.min(1, (u.speed ?? 0) / DRIFTER.walk) - (u.move ?? 0)) * k;
  u.thumb = (u.thumb ?? 0) + (+thumb - (u.thumb ?? 0)) * k;
  if (away > DRIFTER.drawn || away > DRIFTER.drawn * .4 && (u.skip = !u.skip)) return;   // too far off to see him move, or to see every frame of it
  drifter.poseDrifter(g, u, { t, moving: u.move, thumb: u.thumb });
}

// ---------- The Stormchasers: a van with two men in it (their shapes: stormchaser.js; numbers: STORMCHASER in config.js) ----------
// Once the storm is an EF0 the van comes out of the tunnel or in off the east edge, whichever the toss gives, and drives the highway
// till it's near. Then it leaves the road and follows the storm across country at a distance, round whatever's in the way, keeping its
// passenger's side to it so he can film, and pulls up when it has a good view. When the storm heads at it, it flees; when the storm turns
// away again it goes back to following. chaser.footage counts the seconds they've filmed: the more they get, the tougher the buildings of
// Zone 2 are to be (Zone 2 isn't built yet, so nothing reads it so far). Catch the van and its footage is gone.
// One set down anywhere else (World Builder, dev menu) has no `run`: it stands parked with the two of them watching.
// the two men's own meshes, in place of the still ones baked with the van, so that they can move
function manVan(joints) {
  return Object.fromEntries(['driver', 'passenger'].map((who) => {
    const rest = BASE[shape('vanrest:' + who, () => chase.manGeometry(who))], m = joints[who].children[0];
    m.geometry.dispose(); m.geometry = rest.clone(); m.frustumCulled = false;
    return [who, { m, u: { skin: rest.userData.skin } }];
  }));
}
// one frame of the van's moving parts; v: metres a second, steer: radians
function runVan(joints, men, dt, { t, v, steer, yaw, up, jolt }) {
  const roll = v * dt / chase.TYRE_R;
  for (const n of ['front', 'frontL', 'rear']) joints[n].rotation.z = (joints[n].rotation.z - roll) % (2 * Math.PI);
  for (const n of ['front', 'frontL']) { joints[n].rotation.order = 'YXZ'; joints[n].rotation.y = steer; }
  joints.radar.rotation.y = (joints.radar.rotation.y + 2.2 * dt) % (2 * Math.PI);
  if (men) for (const who of men.now ?? ['driver', 'passenger']) chase.poseMan(men[who].m, men[who].u, who, { t, yaw, up, jolt, steer });
}
function updateChasers(dt) {
  if (!started) return;
  // (its shapes are made one at a time as the storm nears EF0, not all at once when it comes)
  if (chaser.warm < VAN_PARTS.length + 2 && st.lvl > .3) {
    const k = chaser.warm++;
    if (k < VAN_PARTS.length) shape(VAN_PARTS[k][0], VAN_PARTS[k][1]); else { const who = ['driver', 'passenger'][k - VAN_PARTS.length]; shape('vanrest:' + who, () => chase.manGeometry(who)); }
    return;
  }
  if (chaser.g && !things.includes(chaser.g)) { chaser.g = null; chaser.wait = STORMCHASER.back; chaser.footage = 0; }   // the storm has it, or it's been wrecked: its footage is lost with it
  if (chaser.g || st.lvl < 1 || (chaser.wait -= dt) > 0) return;
  const dir = Math.random() < .5 ? 1 : -1, s = dir > 0 ? ROAD_OFF : ROAD_IN;
  if (cars.some((g) => g.userData.car?.dir === dir && Math.abs(g.userData.car.s - s) < 25)) { chaser.wait = 1; return; }   // (a car's just come in there)
  const keep = seed, m = chaser.g = spawn('stormchaser', 0, 0, 0);
  seed = keep; placed.pop();
  m.userData.mapId = 'stormchaser' + (++chaser.n);
  m.userData.run = { s, dir, v: 14, field: false, steer: 0, want: 0, look: 0, room: 20, back: 0, stuck: 0, parked: false };
  m.rotation.order = 'YXZ';
  onRoad(m, m.userData.run);
}
function onRoad(g, c) {
  const R = roadAt(c.s), tx = R.dx * c.dir, tz = R.dz * c.dir, x = R.x - tz * TRAFFIC.lane, z = R.z + tx * TRAFFIC.lane;
  g.position.set(x, Math.max(heightAt(x, z), 0) + .07 + (Math.abs(c.s - crossing.road) < 10 ? crossing.height(x, z) : 0), z);
  g.rotation.set(0, Math.atan2(-tz, tx), 0); g.userData.y0 = g.position.y; g.userData.rx = g.userData.rz = 0;
}
// what's round the van to steer clear of: a test for a spot, true where it has room
function vanLand(g, x, z, reach, pad = 1.25, slim = 1.15, but = () => false) {   // (pad, slim: the room it needs from round things and from walls; but: things to take no notice of)
  const list = walls().near(x, z, reach);
  const rounds = things.filter((o) => { const u = o.userData; return o !== g && !but(u) && u.r >= .45 && !u.roll && !u.editorHidden && u.type !== 'lilypad' && Math.hypot(o.position.x - x, o.position.z - z) < reach + u.r; }).map((o) => [o.position.x, o.position.z, (o.userData.r + pad) ** 2]);
  const water = ponds.filter((o) => Math.hypot(o.x - x, o.z - z) < reach + 40);
  return (a, b) => a > PLAINS.x0 - 6 && a < PLAINS.x1 && b > PLAINS.z0 - 6 && b < SHORE_Z - 12 && hillDepth(a, b) < 4 && heightAt(a, b) < 3
    && !rounds.some((o) => (o[0] - a) ** 2 + (o[1] - b) ** 2 < o[2]) && !water.some((o) => inPond(o, a, b, 1.6)) && walls().open(list, a, b, slim);
}
const VEER = [0, .22, -.22, .45, -.45, .75, -.75, 1.1, -1.1, 1.5, -1.5, 2, -2, 2.6, -2.6];
function moveChaser(g, u, dt, t) {
  const p = g.position, K = STORMCHASER, c = u.run, dx = st.p.x - p.x, dz = st.p.z - p.z, d = Math.hypot(dx, dz) || .01, far = d - W * 1.3;
  let steer = 0;
  if (c && started && far <= K.portrait * CELL) meet('stormchaser');
  if (c && started && dt > 0 && !u.shaking) {
    if (!c.field) {   // ---- up the highway, behind whatever's ahead, stopping for trains ----
      let want = K.road, limit = Infinity;
      for (const o of cars) { const q = o.userData.car; if (!q || q.dir !== c.dir) continue; const gap = (q.s - c.s) * c.dir; if (gap > 0) { limit = Math.min(limit, Math.max(0, gap - TRAFFIC.gap)); want = Math.min(want, Math.sqrt(q.v * q.v + 12 * Math.max(0, gap - TRAFFIC.gap))); } }
      const line = (crossing.road - c.s) * c.dir - 11;
      if (crossing.blocked && line >= 0) { limit = Math.min(limit, line); want = Math.min(want, Math.sqrt(12 * line)); }
      c.v = Math.min(c.v + clamp(want - c.v, -9 * dt, 5 * dt), limit / dt);
      c.s += c.v * c.dir * dt;
      onRoad(g, c);
      const out = c.s > 6 && c.s < ROAD_LEN - 14 && Math.abs(c.s - crossing.road) > 16, near = ROAD_PTS.reduce((q, P) => { const k = (P.x - st.p.x) ** 2 + (P.z - st.p.z) ** 2; return k < q[0] ? [k, P.s] : q; }, [1e12, 0])[1];
      if (out && (d < K.leave || (near - c.s) * c.dir < 12) && vanLand(g, p.x, p.z, 6)(p.x, p.z)) c.field = true;   // near enough, or as near as the road goes
      else if (c.s < 3 && c.dir < 0 || c.s > ROAD_LEN - 10 && c.dir > 0) c.dir = -c.dir;   // (the end of the road and nowhere to leave it: round and back)
    } else {   // ---- across country ----
      const head = g.rotation.y, fx = Math.cos(head), fz = -Math.sin(head), tx = dx / d, tz = dz / d;
      const moving = Math.hypot(st.v.x, st.v.z), closing = -(st.v.x * tx + st.v.z * tz), heading = moving > 1.5 ? Math.acos(clamp(closing / moving, -1, 1)) : Math.PI;   // heading: how far off straight at them the storm is going
      // is it coming for them? (it has to mean it for a moment, and to have turned away for a moment before they come back)
      const after = far < K.scare && heading < K.aim || far < K.close, over = far > K.close * 1.4 && (heading > K.off || far > K.scare * 1.3);
      c.nerve = c.flee ? (over ? (c.nerve ?? 0) + dt : 0) : (after ? (c.nerve ?? 0) + dt : 0);
      if (c.nerve > (c.flee ? K.calm : K.sure)) { c.flee = !c.flee; c.nerve = 0; c.look = 0; if (c.flee) c.back = 0; }
      const off = (far - K.film) / 22, e = clamp(off, -1, 1), side = Math.sqrt(1 - e * e);   // e: 1 straight at it, 0 round it with it on the right, -1 straight away
      let wx = tx * e + tz * side, wz = tz * e - tx * side;
      if (c.flee) {   // straight away from it, bending inland from the edges of the plains so as not to be cornered there
        const M = 70, push = (v, lo, hi) => clamp((lo + M - v) / M, 0, 1) - clamp((v - hi + M) / M, 0, 1);
        wx = -tx + 1.3 * push(p.x, PLAINS.x0, PLAINS.x1); wz = -tz + 1.3 * push(p.z, PLAINS.z0, Math.min(PLAINS.z1, SHORE_Z - 12));
        const toward = wx * tx + wz * tz;   // (never back into it)
        if (toward > -.15) { wx -= tx * (toward + .15); wz -= tz * (toward + .15); }
        if (Math.hypot(wx, wz) < .3) { const s = c.v * (fx * tz - fz * tx) < 0 ? -1 : 1; wx = tz * s - tx * .2; wz = -tx * s - tz * .2; }   // (nowhere but sideways)
      }
      const bearing = angleTo(head, Math.atan2(-tz, tx));
      // pull up once it has its view, off the road and the rails; move again when the view's lost
      if (c.flee) c.parked = false;
      else if (c.parked) c.parked = Math.abs(far - K.film) < K.slack && bearing < .5 && bearing > -2.3 && moving < 7;
      else c.parked = Math.abs(far - K.film) < K.slack * .45 && bearing < -.35 && bearing > -2 && moving < 5 && roadNear(p.x, p.z).d > 6 && railDist(p.x, p.z) > 7;
      if ((c.look -= dt) <= 0) {   // look round for the clearest way
        c.look = .14;
        if ((c.see = (c.see ?? 0) - .14) <= 0 || !c.free) { c.see = .45; c.free = vanLand(g, p.x, p.z, 34); }
        const wish = Math.atan2(-wz, wx), reach = Math.max(c.flee ? 24 : 0, 8 + c.v * 1.2), clear = (a) => { const X = Math.cos(a), Z = -Math.sin(a); for (let s = 1.6; s < reach; s += 1.1) if (!c.free(p.x + X * s, p.z + Z * s)) return s; return reach; };
        let best = -9;
        for (const v of VEER) { const a = wish + v, r = clear(a), score = r / reach * 1.6 - Math.abs(v) * .42 - Math.abs(angleTo(head, a)) * .12 - Math.abs(angleTo(c.want, a)) * .06; if (score > best) { best = score; c.want = a; } }
        c.room = clear(head);
      }
      const turn = angleTo(head, c.want);
      let want = c.parked ? 0 : (c.flee ? K.flight : K.field) * (c.flee || e < -.15 ? 1 : clamp(.3 + Math.abs(off) + moving / K.field, 0, 1)) * (1 - (c.flee ? .45 : .6) * Math.min(1, Math.abs(turn) / 1.6));
      want = Math.min(want, Math.sqrt(2 * 9 * Math.max(0, c.room - 3.4)) + (c.room > 2.6 ? 1.2 : 0));
      if (c.free && !c.parked && !c.free(p.x, p.z)) { c.back = 0; want = 3; }   // (up against something: ease off it, whichever way it's facing)
      else if (c.back > 0) { c.back -= dt; want = c.free(p.x - fx * 3, p.z - fz * 3) ? -4.5 : 0; }
      else if (!c.parked && Math.abs(c.v) < .5 && want < 1.3) { if ((c.stuck += dt) > .35) { c.back = 1.1 + Math.random() * .9; c.stuck = 0; } } else c.stuck = 0;
      c.v += clamp(want - c.v, -13 * dt, (c.flee ? 15 : 7) * dt);   // (foot down when it's coming at them)
      if (!c.flee && far < K.shoot && bearing < .6 && bearing > -2.3) chaser.footage += dt;   // (his camera's on it)
      steer = clamp(turn * 1.4, -.6, .6) * (c.back > 0 ? -1 : 1) * (c.parked ? 0 : 1);
      c.steer += (steer - c.steer) * (1 - Math.exp(-7 * dt));
      const nh = head + clamp(c.v * Math.tan(c.steer) / 2.82, -1.5, 1.5) * dt, nx = p.x + Math.cos(nh) * c.v * dt, nz = p.z - Math.sin(nh) * c.v * dt;
      const ok = (x, z, h) => { const X = Math.cos(h) * 1.2, Z = -Math.sin(h) * 1.2; return c.free(x + X, z + Z) && c.free(x - X, z - Z); };
      if (c.free && c.v && !ok(nx, nz, nh) && ok(p.x, p.z, head)) {
        c.v *= Math.exp(-9 * dt); c.jam = (c.jam ?? 0) + dt;   // (up against something: its tail swings round toward the way out)
        const h = head + clamp(turn, -2.2 * dt, 2.2 * dt); if (ok(p.x, p.z, h)) g.rotation.y = h;
      } else { p.x = nx; p.z = nz; g.rotation.y = nh; }
      // it rides the ground: nose and side to the slope, and a bounce that grows with speed
      const y = (x, z) => Math.max(0, heightAt(x, z)), rough = Math.min(1, Math.abs(c.v) / K.field), H = Math.hypot, road = roadNear(p.x, p.z).d < 4 ? .06 : 0, h = g.rotation.y, a = Math.cos(h), b = -Math.sin(h);
      p.y = u.y0 = y(p.x, p.z) + road + rough * .018 * (1 + Math.sin(t * 17 + u.ph));
      u.rz = Math.atan2(y(p.x + a * 1.4, p.z + b * 1.4) - y(p.x - a * 1.4, p.z - b * 1.4), 2.8) + rough * .012 * Math.sin(t * 11.3);
      u.rx = Math.atan2(y(p.x + b * .8, p.z - a * .8) - y(p.x - b * .8, p.z + a * .8), 1.6) + rough * .014 * Math.sin(t * 8.1) + clamp(c.v * c.steer * .008, -.05, .05);
      g.rotation.x = u.rx; g.rotation.z = u.rz;
    }
  } else if (c && u.shaking) c.v = 0;   // the storm has hold of it
  const away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  u.men ??= manVan(u.pivots);
  // (one man at a time, turn about, and less often from far off: they move slowly, and there's a lot of each to move)
  const beat = u.beat = ((u.beat ?? 0) + 1) % (away > 40 ? 6 : 2), shown = away < K.drawn && beat < 2;
  u.men.now = [beat ? 'passenger' : 'driver'];
  runVan(u.pivots, shown ? u.men : null, dt, { t, v: c?.v ?? 0, steer: c?.steer ?? 0, yaw: angleTo(g.rotation.y, Math.atan2(-dz, dx)), up: .12, jolt: Math.min(1, Math.abs(c?.v ?? 0) / K.field) * (c?.field ? 1 : .3) });
}

// ---------- The biker gang ----------
// They stand round talking where they've been put (biker.js: the poses; numbers: BIKERS in config.js). When the storm comes near, each runs to
// his own chopper (or, without it, the nearest nobody has), gets on, and the three chase it, each riding round it at a distance of his own.
// If it gets right away from them they ride home, back their bikes into their places, and go on talking. One who loses his bike is left standing.
const CHOPPER_TYPES = ['chopper', 'chopper2', 'chopper3'], CHOPPER_OF = Object.fromEntries(CHOPPERS.map((L, i) => [L.rider, CHOPPER_TYPES[i]])), _yAxis = new THREE.Vector3(0, 1, 0);
const gone = (o) => !o.parent || !!o.userData.pull || !!o.userData.held;   // the storm has it, or it's in bits
const rides = (man, b) => !gone(man) && man.userData.gang?.bike === b;
const isGang = (u) => !!GANG[u.type] || !!u.ridden;
const BIKE_Y = .105;
const groundFor = (p, home) => { const y = Math.max(0, heightAt(p.x, p.z)), d = Math.hypot(p.x - home.x, p.z - home.z); return y + (d < 9 ? home.up : roadNear(p.x, p.z).d < 4 || pavedAt(p.x, p.z) ? BIKE_Y : 0) + crossingUp(p); };
const crossingUp = (p) => Math.hypot(p.x - crossRoad().x, p.z - crossRoad().z) < 10 ? crossing.height(p.x, p.z) : 0;
let _cr = null; const crossRoad = () => _cr ??= roadAt(crossing.road);
// off its stand and on to turning wheels, and back again
function unpark(b, man) {
  const u = b.userData, i = CHOPPER_TYPES.indexOf(u.type), parts = readyToRide(i, Object.fromEntries(['body', 'front', 'rear'].map((q) => [q, BASE[u.type + q]])));
  const wheels = {};
  for (const q of ['front', 'rear']) { const w = wheels[q] = new THREE.Mesh(parts[q], objMat); w.position.set(...(q === 'front' ? CHOPPERS[i].axle : CHOPPER_REAR)); w.castShadow = true; b.add(w); }
  b.geometry.dispose(); b.geometry = parts.body; b.rotation.order = 'YXZ'; b.rotation.x = -CHOPPER_LEAN;
  u.spot ??= { x: b.position.x, z: b.position.z, ry: b.rotation.y, up: b.position.y - Math.max(0, heightAt(b.position.x, b.position.z)) };   // (its place, to come home to)
  u.ridden = { man, wheels, v: 0, lean: 0, round: [CHOPPERS[i].axle[1], CHOPPER_REAR[1]], home: u.spot };
}
function park(b) {
  const u = b.userData;
  for (const w of Object.values(u.ridden.wheels)) { b.remove(w); w.geometry.dispose(); }
  b.geometry.dispose(); b.geometry = bake(u.parts);
  const ry = b.rotation.y; b.rotation.order = 'XYZ'; b.rotation.set(0, ry, 0); u.rx = u.rz = 0; delete u.ridden;
}
// one frame of a bike's way: turned toward `want` at up to `speed`; it leans into the bend and lies to the slope
function rideOn(b, u, dt, t, want, speed, grip = 1) {
  const c = u.ridden, p = b.position, off = angleTo(b.rotation.y, want), top = Math.min(2.8, 15 / Math.max(4, Math.abs(c.v))) * grip, rate = clamp(off * 3.2, -top, top) * Math.min(1, Math.abs(c.v) / 2);
  c.rate = (c.rate ?? 0) + (rate - (c.rate ?? 0)) * (1 - Math.exp(-8 * dt));
  c.v += clamp(speed - c.v, -15 * dt, 9 * dt);
  b.rotation.y += c.rate * dt;
  p.x += Math.cos(b.rotation.y) * c.v * dt; p.z -= Math.sin(b.rotation.y) * c.v * dt;
  settle(b, u, dt, t);
}
function settle(b, u, dt, t) {
  const c = u.ridden, p = b.position, a = Math.cos(b.rotation.y), s = -Math.sin(b.rotation.y), y = (k) => groundFor({ x: p.x + a * k, z: p.z + s * k }, c.home), y0 = y(-.8), y1 = y(1), k = 1 - Math.exp(-14 * dt), rough = Math.min(1, Math.abs(c.v) / BIKERS.speed);
  const lie = Math.atan2(y1 - y0, 1.8), base = Math.max(y(0), y0 + (y1 - y0) * .44);
  c.y = (c.y ?? p.y) + (base - (c.y ?? p.y)) * k; if (Math.abs(base - c.y) > .5) c.y = base;
  c.lie = (c.lie ?? 0) + (lie - (c.lie ?? 0)) * k;
  c.lean += (-clamp(Math.atan(c.v * (c.rate ?? 0) / 9.8) * .85, -.62, .62) - c.lean) * (1 - Math.exp(-6 * dt));
  p.y = u.y0 = c.y + rough * .014 * (1 + Math.sin(t * 19 + u.ph));
  u.rx = c.lean + rough * .008 * Math.sin(t * 9 + u.ph); u.rz = c.lie + rough * .008 * Math.sin(t * 13 + u.ph);
  b.rotation.x = u.rx; b.rotation.z = u.rz;
  c.wheels.front.rotation.z = (c.wheels.front.rotation.z - c.v * dt / c.round[0]) % (2 * Math.PI); c.wheels.rear.rotation.z = (c.wheels.rear.rotation.z - c.v * dt / c.round[1]) % (2 * Math.PI);
}
// a bike whose rider has gone runs on a little way and comes to rest on its stand
function coast(b, u, dt) {
  rideOn(b, u, dt, b.id, b.rotation.y, 0);
  if (Math.abs(u.ridden.v) < .3) { park(b); u.y0 = b.position.y; }
}
const _seat = new THREE.Vector3();
function moveBiker(g, u, dt, t) {
  const p = g.position, K = BIKERS;
  u.skin ??= BASE[u.type].userData.skin;
  const G = u.gang ??= { is: 'talk', move: 0, run: 0, alert: 0, gaze: 0, speak: 0, nod: 0, laugh: 0, on: 0, wait: 0, v: 0 };
  if (u.pull) {   // the storm had him and let him go
    delete u.pull; G.home ??= { x: p.x, z: p.z, ry: g.rotation.y, up: 0 }; G.is = 'foot'; G.bike = null; G.on = 0; u.ph ||= 1;
  }
  if (G.is === 'talk' && (!G.home || Math.hypot(p.x - G.at.x, p.z - G.at.z) > .02)) {   // where he's been put, and who's there to talk to
    G.home = { x: p.x, z: p.z, ry: g.rotation.y, up: p.y - Math.max(0, heightAt(p.x, p.z)) }; G.mates = null;
  }
  const dx = st.p.x - p.x, dz = st.p.z - p.z, d = Math.hypot(dx, dz) || .01, far = d - W * 1.3, stormAt = Math.atan2(-dz, dx);
  if (G.bike && gone(G.bike) && G.is !== 'talk') {   // his bike's gone from under him, or before he got to it
    const riding = G.is === 'ride' || G.is === 'back' || G.is === 'park';
    G.bike = null; G.is = 'foot'; G.on = 0;
    if (riding) { g.rotation.order = 'XYZ'; const y = G.yaw ?? 0; g.rotation.set(0, y, 0); p.y = u.y0 = groundFor(p, G.home); }
  }
  if (!G.bike && G.is === 'foot') { g.rotation.x = g.rotation.z = 0; u.rx = u.rz = 0; }
  let face = null, speed = 0, astride = false, gaze = 0, speak = 0, nod = 0, laugh = 0, alert = 0;
  const claim = () => {
    let best = null, bd = 1e9;
    for (const o of things) {
      if (!CHOPPER_TYPES.includes(o.userData.type) || o.userData.ridden || o.userData.editorHidden) continue;
      delete o.userData.pull;   // (the storm had it, and put it down)
      if (things.some((m) => m !== g && m.userData.gang?.bike === o && !gone(m))) continue;
      const q = Math.hypot(o.position.x - p.x, o.position.z - p.z), score = q + (o.userData.type === CHOPPER_OF[u.type] ? 0 : 100);
      if (q < K.bike && score < bd) { bd = score; best = o; }
    }
    return best;
  };
  const beside = (b, x, z) => _seat.set(x, 0, z).applyAxisAngle(_yAxis, b.rotation.y).add(b.position);
  const off = () => { G.is = 'walk'; G.way = [beside(G.bike, 1.9, -.85).clone(), new THREE.Vector3(G.home.x, 0, G.home.z)]; G.bike = null; };
  // ---- what he's up to ----
  if (G.is === 'talk') {
    G.mates ??= things.filter((o) => GANG[o.userData.type] && Math.hypot(o.position.x - p.x, o.position.z - p.z) < K.talk).sort((a, b) => a.userData.type < b.userData.type ? -1 : 1);
    const mates = G.mates.filter((o) => o === g || !gone(o) && (o.userData.gang?.is ?? 'talk') === 'talk');
    if (mates.length > 1) {   // they take turns; now and then the others laugh
      const turn = Math.floor(t / 3.4), who = mates[Math.floor(biker.hash(turn, 3) * mates.length) % mates.length], joke = biker.hash(turn, 7) < .3 && t / 3.4 % 1 > .55;
      const m = { x: 0, z: 0 }; for (const o of mates) { m.x += o.position.x / mates.length; m.z += o.position.z / mates.length; }
      const mid = Math.atan2(p.z - m.z, m.x - p.x), other = mates[(mates.indexOf(g) + 1 + turn % (mates.length - 1)) % mates.length], at = who === g ? other : who;
      face = mid;
      gaze = clamp(angleTo(g.rotation.y, Math.atan2(p.z - at.position.z, at.position.x - p.x)), -.9, .9);
      speak = who === g ? 1 : 0; laugh = joke ? who === g ? .4 : 1 : 0; nod = who !== g && !joke && biker.hash(turn, 11 + mates.indexOf(g)) < .55 ? 1 : 0;
    }
    if (started && dt > 0 && far < K.near) { G.is = 'look'; G.wait = .25 + Math.random() * K.late; }
  } else if (G.is === 'look') {   // he's seen it
    face = stormAt; alert = 1;
    if ((G.wait -= dt) <= 0) { if (G.bike = claim()) { G.is = 'run'; G.way = [beside(G.bike, 2, -.85).clone(), beside(G.bike, biker.ASIDE[0], biker.ASIDE[2]).clone()]; } else G.is = 'foot'; }
  } else if (G.is === 'run' || G.is === 'walk') {
    const q = G.way[0], ax = q.x - p.x, az = q.z - p.z, l = Math.hypot(ax, az), last = G.way.length === 1;
    if (G.is === 'walk' && far < K.near * .8) { G.is = 'look'; G.wait = .2; }
    else if (l < (last ? .12 : .45)) {
      G.way.shift();
      if (!G.way.length) { G.is = G.is === 'run' ? 'on' : 'talk'; G.at = { x: p.x, z: p.z }; if (G.is === 'talk') face = G.home.ry; else { G.on = 0; G.v = 0; } }
    } else { face = Math.atan2(-az, ax); speed = Math.min(G.is === 'run' ? K.run : K.walk, last ? .8 + l * 3 : 9); }
  } else if (G.is === 'on') {   // getting on
    if (Math.abs(angleTo(g.rotation.y, G.bike.rotation.y)) > .25 && G.on === 0) face = G.bike.rotation.y;
    else {
      if (!G.bike.userData.ridden) unpark(G.bike, g);
      astride = true; G.on = Math.min(1, G.on + dt / K.mount);
      const c = G.bike.userData; c.rx = G.bike.rotation.x = -CHOPPER_LEAN * (1 - G.on);
      if (G.on === 1) { G.is = 'ride'; G.calm = 0; }
    }
  } else if (G.is === 'off') {   // and off again
    astride = true; G.on = Math.max(0, G.on - dt / K.mount);
    G.bike.userData.rx = G.bike.rotation.x = -CHOPPER_LEAN * (1 - G.on);
    if (G.on === 0) { const b = G.bike; park(b); p.y = b.position.y; g.rotation.order = 'XYZ'; g.rotation.set(0, b.rotation.y, 0); astride = false; off(); }
  } else if (G.is === 'foot') {
    face = stormAt; alert = 1;
    if (far > 14 && (G.wait -= dt) <= 0) { G.wait = 1; if (G.home && far < K.lose && (G.bike = claim())) { G.is = 'run'; G.way = [beside(G.bike, biker.ASIDE[0], biker.ASIDE[2] - .5).clone(), beside(G.bike, biker.ASIDE[0], biker.ASIDE[2]).clone()]; } }
  } else if (dt > 0) {   // ---- riding: after it, home, or backing into his place ----
    astride = true;
    const b = G.bike, c = b.userData.ridden, q = b.position, H = c.home, n = u.type === 'biker' ? 0 : u.type === 'biker2' ? 1 : 2, tx = dx / d, tz = dz / d;
    if (G.is === 'park') {
      G.k = Math.min(1, G.k + dt / 2.4);
      const k = G.k * G.k * (3 - 2 * G.k), ox = q.x, oz = q.z;
      q.x = G.from.x + (H.x - G.from.x) * k; q.z = G.from.z + (H.z - G.from.z) * k; b.rotation.y = G.from.ry + angleTo(G.from.ry, H.ry) * k;
      c.v = ((q.x - ox) * Math.cos(b.rotation.y) - (q.z - oz) * Math.sin(b.rotation.y)) / dt; c.rate = 0;
      settle(b, b.userData, dt, t);
      if (G.k === 1) { c.v = 0; G.is = 'off'; }
    } else {
      G.calm = far > K.lose ? (G.calm ?? 0) + dt : 0;
      if (G.is === 'ride' && G.calm > K.calm) G.is = 'back';
      if (G.is === 'back' && far < K.near * 1.4) G.is = 'ride';
      let wx, wz, want;
      const fx = Math.cos(b.rotation.y), fz = -Math.sin(b.rotation.y), storm = Math.hypot(st.v.x, st.v.z);
      if (G.is === 'back') {
        const X = H.x + Math.cos(H.ry) * 3.6, Z = H.z - Math.sin(H.ry) * 3.6, l = Math.hypot(X - q.x, Z - q.z) || .01;
        wx = (X - q.x) / l; wz = (Z - q.z) / l; want = clamp(l * .75, 2.2, K.speed * .75);
        if (l < 1.8) { G.is = 'park'; G.k = 0; G.from = { x: q.x, z: q.z, ry: b.rotation.y }; }
      } else {   // straight at it from far off, round it when he's there, off to the side when it comes at him
        const e = clamp((far - K.ring[n]) / (far < K.ring[n] ? 5 : 13), -1, 1), side = Math.sqrt(1 - e * e);
        wx = tx * e + tz * side; wz = tz * e - tx * side;
        want = e > .9 || e < -.4 ? K.speed : Math.min(K.speed, Math.max(K.orbit, storm * 1.15) + 5 * Math.abs(e));
      }
      for (const o of things) if (o !== b && o.userData.ridden) { const ax = q.x - o.position.x, az = q.z - o.position.z, l = Math.hypot(ax, az) || .01; if (l < 4.5) { const k = (1 - l / 4.5) * 1.6; wx += ax / l * k; wz += az / l * k; } }
      if ((c.look = (c.look ?? 0) - dt) <= 0) {   // the clearest way near the one he wants
        c.look = .1;
        if ((c.see = (c.see ?? 0) - .1) <= 0 || !c.free) { c.see = .4; c.free = vanLand(b, q.x, q.z, 32, .6, .55, isGang); }
        const wish = Math.atan2(-wz, wx), reach = Math.min(28, 7 + Math.abs(c.v) * 1.1), clear = (a) => { const X = Math.cos(a), Z = -Math.sin(a); for (let s = 1; s < reach; s += .9) if (!c.free(q.x + X * s, q.z + Z * s)) return s; return reach; };
        let best = -9;
        for (const v of VEER) { const a = wish + v, r = clear(a), score = r / reach * 1.6 - Math.abs(v) * .42 - Math.abs(angleTo(b.rotation.y, a)) * .1 - Math.abs(angleTo(c.want ?? wish, a)) * .06; if (score > best) { best = score; c.want = a; } }
        c.room = clear(b.rotation.y);
      }
      const bend = Math.abs(angleTo(b.rotation.y, c.want));
      want *= 1 - .7 * Math.min(1, bend / 1.5);
      want = Math.max(2.4, Math.min(want, Math.sqrt(20 * Math.max(0, c.room - 1.8)) + 1));
      const x = q.x, z = q.z, in0 = c.free(x, z);
      rideOn(b, b.userData, dt, t, c.want, want);
      if (in0 && !c.free(q.x + fx * .7, q.z + fz * .7) && !c.free(q.x, q.z)) { q.x = x; q.z = z; c.v = Math.min(c.v, 2.4); b.rotation.y += clamp(angleTo(b.rotation.y, c.want), -2.6 * dt, 2.6 * dt); }   // (up against something: he walks it round)
    }
  } else astride = !!G.bike?.userData.ridden;
  // ---- on foot ----
  const ease1 = (r) => 1 - Math.exp(-r * dt);
  if (!astride) {
    if (face !== null) { const o = angleTo(g.rotation.y, face); g.rotation.y += clamp(o, -(speed ? 9 : 5) * dt, (speed ? 9 : 5) * dt); speed *= Math.max(0, Math.cos(o)); if (Math.abs(o) < .2 && !speed) speed = 0; }
    G.v += (speed - G.v) * ease1(9); if (G.v < .03) G.v = 0;
    if (G.v) {
      const l = G.v * dt, q = G.way?.[0], L = q ? Math.hypot(q.x - p.x, q.z - p.z) || 1 : 1, k = q ? Math.min(1, l / L) : 0;
      if (q) { p.x += (q.x - p.x) * k; p.z += (q.z - p.z) * k; }
      p.y = u.y0 = groundFor(p, G.home);
    }
    const run = clamp((G.v - 1.8) / 2, 0, 1);
    G.move += (Math.min(1, G.v / 1) - G.move) * ease1(9); G.run += (run - G.run) * ease1(9);
    u.ph += G.v * dt / (biker.STRIDE.walk + (biker.STRIDE.run - biker.STRIDE.walk) * G.run);
  }
  if (astride && G.is !== 'on' && G.is !== 'off') gaze = clamp(angleTo(G.bike.rotation.y, stormAt), -1.1, 1.1) * (G.is === 'ride' ? .8 : 0);
  for (const [k, v] of [['gaze', gaze], ['speak', speak], ['nod', nod], ['laugh', laugh], ['alert', alert]]) G[k] += (v - G[k]) * ease1(k === 'alert' ? 8 : 5);
  G.at = { x: p.x, z: p.z };
  if (astride) {   // he goes where it goes
    const b = G.bike;
    biker.intoSaddle(G.on, _seat); b.updateMatrix(); _seat.applyMatrix4(b.matrix); p.copy(_seat);
    g.quaternion.copy(b.quaternion); G.yaw = b.rotation.y; G.at = { x: p.x, z: p.z }; u.y0 = b.position.y;
  }
  const away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
  G.beat = ((G.beat ?? (u.ph * 7 | 0)) + 1) % 6;
  const settled = G.sat === astride; G.sat = astride;   // (once down off it, or up on it, he's posed at least once however far off he is)
  if (settled && away > K.drawn) return;
  if (settled && (away > 45 ? G.beat % 3 : G.is === 'ride' && G.beat % 2)) return;   // (in the saddle he moves little: every other frame will do)
  if (astride) biker.poseRider(g, u, { t: t + u.ph, on: G.on, gaze: G.gaze, v: Math.min(1, Math.abs(G.bike.userData.ridden?.v ?? 0) / K.speed), turn: clamp((G.bike.userData.ridden?.rate ?? 0), -1, 1) });
  else biker.poseBiker(g, u, { t: t + G.home.x, moving: G.move, run: G.run, alert: G.alert, wide: GANG[u.type].wide, speak: G.speak, nod: G.nod, laugh: G.laugh, gaze: G.is === 'talk' && !G.mates?.[1] ? undefined : G.gaze });
}

// ---------- Update ----------
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), want = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 30, 40), look3 = new THREE.Vector3();
let camD = 40, shadowExt = 0, snapCam = false;
// The camera trails the storm by easing the point it circles and the angle it sits at, never its position:
// easing the position straight towards a new angle cut across the circle and swung it over the funnel.
const camFocus = new THREE.Vector3();
let camYawCur = 0;
// scroll-wheel zoom: a factor on the automatic distance, so the camera still pulls back as the storm grows
let baseD = 40, zoomWant = 1, zoomCur = 1;
const ZOOM_MIN = 0.45, ZOOM_MAX = 2;

// ---------- The edges of the world: mountains north and west, the sea south, the open east edge ----------
// The storm can roam the grassy foothills, up the valleys, as far as the grey rock; it can wade into the shallows,
// though the sea weakens it (EDGES in
// config.js) and a headwind off it shoves it back. It never crosses the range or
// reaches deep water, and nothing ever kills or resets it. The east edge is a hard stop, as it always was.
let edgeWarnAt = -99, sprayT = 0;
const _ed = new THREE.Vector3(), _dq = new THREE.Quaternion();
// The top of a dock's boards at a spot, while they're still there: the storm rides along on them, clear of the water.
// DECK_EDGE: how far past a board still counts (metres), so one missing board or a step too near the edge doesn't drop it in the sea.
const DECK_EDGE = .5;
function deckAt(x, z) {
  let top = -Infinity;
  for (const { g, B, floats } of boats) {   // (and along the decks of the boats tied up there)
    if (!floats || !g.parent || g.userData.held) continue;
    const X = x - g.position.x, Z = z - g.position.z, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), u = X * c - Z * s;
    if (u > B.x0 - DECK_EDGE && u < B.x1 + DECK_EDGE && Math.abs(X * s + Z * c) < B.half(clamp(u, B.x0, B.x1)) + DECK_EDGE) top = Math.max(top, g.userData.y0 + B.deck(clamp(u, B.x0, B.x1)));
  }
  for (const S of D.structures) {
    if (S.name !== 'dock' || !S.attached || Math.hypot(S.center.x - x, S.center.z - z) > S.radius + 2) continue;
    for (const pc of S.pieces) {
      if (pc.state !== 0 || pc.kind.name !== 'plank') continue;
      _ed.set(x, pc.p.y, z).sub(pc.p).applyQuaternion(_dq.copy(pc.q).conjugate());
      if (Math.abs(_ed.x) < pc.size.x / 2 + DECK_EDGE && Math.abs(_ed.z) < pc.size.z / 2 + DECK_EDGE) top = Math.max(top, pc.p.y + pc.size.y / 2);
    }
  }
  return top;
}
function edges(dt, t) {
  const p = st.p, v = st.v;
  if (p.x > PLAINS.x1) { p.x = PLAINS.x1; v.x *= -0.5; }
  let weak = 0, why = '';
  const s = hillDepth(p.x, p.z);
  if (s > 0) {
    // The grassy foothills are open ground, up every valley between the spurs; the grey rock stops the storm dead.
    // Moving onto rock, it keeps whichever half of its move doesn't (so it slides along the rock face), else stays put.
    if (!passable(p.x, p.z)) {
      if (passable(p.x, lastFree.z)) { p.z = lastFree.z; v.z *= -0.2; }
      else if (passable(lastFree.x, p.z)) { p.x = lastFree.x; v.x *= -0.2; }
      else { p.x = lastFree.x; p.z = lastFree.z; v.multiplyScalar(-0.2); }
    }
    // right up against the rock, a gentle shove back downhill, and the climb is a little heavy going
    const rk = rockAt(p.x, p.z);
    if (rk > 0.85 && !inValley(p.x, p.z) && !carved(p.x, p.z)) {
      const g = slopeAt(p.x, p.z), l = Math.hypot(g.x, g.z) || 1;
      v.x -= (g.x / l) * 30 * smooth(rk, 0.85, 1) * dt; v.z -= (g.z / l) * 30 * smooth(rk, 0.85, 1) * dt;
    }
    v.multiplyScalar(Math.exp(-0.25 * smooth(s, 0, 60) * dt));
  }
  if (passable(p.x, p.z)) lastFree.copy(p);
  const lake = land.lakeY(p.x, p.z);
  const dep = Math.max(seaDepth(p.x, p.z), lake > -Infinity ? Math.max(0.1, lake - heightAt(p.x, p.z)) : 0), out = p.z - SHORE_Z;
  const deck = deckAt(p.x, p.z), dry = deck > groundTop(p.x, p.z) - .05;   // up on a dock: no wading, no headwind, nothing lost
  st.deck = dry ? deck : -Infinity;
  if (!dry && (dep > 0 || out > 0)) {
    const k = EDGES.water.push;
    v.z -= k * 45 * (out > 0 ? 0.15 + smooth(out, 0, 70) ** 1.5 : 0) * dt;   // the headwind off the sea, always some, back to the beach
    if (out > SEA_MAX) { p.z = SHORE_Z + SEA_MAX; if (v.z > 0) v.z *= -0.3; }
    const w = EDGES.water.weaken * 0.9 * smooth(dep, 0, 1.2);
    if (w > weak) { weak = w; why = 'OVER WATER'; }
    // out at sea the storm wastes away: nothing for the first SEA_GRACE squares past the waterline, then SEA_DRAIN
    // growth a second for each square further out (the last rate from there on)
    const sq = out / CELL - SEA_GRACE;
    if (sq >= 0 && started) shrink(SEA_DRAIN[Math.min(SEA_DRAIN.length - 1, Math.floor(sq))] * dt);
  }
  // it weakens slowly, and gets its strength back a little faster on the plains
  st.weak += (weak - st.weak) * (1 - Math.exp(-(weak > st.weak ? 0.35 : 0.6) * dt));
  if (weak > 0.25 && st.weak > 0.1 && started && t - edgeWarnAt > 6) { edgeWarnAt = t; toast('WEAKENING ' + why, 'cooldown'); }
  // the funnel's foot rides up the hills, and on the water's surface at sea
  const gy = Math.max(groundTop(p.x, p.z), st.deck), wide = W * 3;
  st.base += (gy - st.base) * (1 - Math.exp(-(gy > st.base ? 22 : 9) * dt));   // (quick to climb, or its foot is buried)
  st.slope = [[wide, 0], [-wide, 0], [0, wide], [0, -wide]].some(([x, z]) => Math.abs(groundTop(p.x + x, p.z + z) - gy) > 0.1);
  st.wet += ((dep > 0.05 && !dry ? 1 : 0) - st.wet) * (1 - Math.exp(-3 * dt));
  // over the water: a ring of spray at its foot, mist hanging round it, sea water drawn up the funnel
  if (st.wet > 0.3 && started && (sprayT -= dt) <= 0) {
    sprayT = 0.12;
    const a = Math.random() * Math.PI * 2, r = W * (1.2 + Math.random() * 1.2);
    _ed.set(p.x + Math.cos(a) * r, WATER_Y + 0.1, p.z + Math.sin(a) * r);
    if (Math.random() < 0.5) D.fx('splash', _ed, 0.3 + W * 0.08);
    D.fx('mist', _ed.setY(WATER_Y + 0.3 + Math.random() * W), 1 + Math.round(W * 0.4));
  }
}
let cullAt = 0;
const SPRAY = new THREE.Color(0xe4ecee), SPOUT = new THREE.Color(0x92a4b0);
const MOVERS = new Set(['coyote', 'bear', 'drifter', 'ranger', 'biker', 'biker2', 'biker3', 'sasquatch', ...Object.keys(GUARDS)]);   // who moves about by themselves (with the cattle: u.cow)
let lazyTurn = 0, lazyNext = 0;
function step(dt, t) {
  const dt0 = dt;
  // smooth growth: the visible level eases toward the real one
  st.vis += (st.lvl - st.vis) * (1 - Math.exp(-1.6 * dt));
  if (Math.abs(st.lvl - st.vis) < 1e-3) st.vis = st.lvl;   // (arrive, so a storm held at the start of a category shows that category)
  const L = st.vis;
  H = tbl(HEIGHT, L); W = tbl(WIDTH, L) * (1 - 0.3 * st.weak); kT = smooth(L, 0.6, 2.2);
  hud();
  if (bigMax() !== bigShown) { bigShown = bigMax(); updateBar(); updateInventory(); }   // Hurl holds more as the storm grows

  // movement relative to the camera
  fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  right.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  ix += touchStick.x; iz -= touchStick.y;   // (a thumb: touch.js)
  if (TUNE.freeCam) ix = iz = 0;   // WASD flies the camera instead
  want.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix);
  if (want.lengthSq() > 1) want.normalize();
  const wading = !(st.deck > -Infinity) && ponds.some((o) => inPond(o, st.p.x, st.p.z));   // the middle of its foot is over a pond
  if (st.wading && !wading) st.v.divideScalar(POND_SPEED);   // off the water: straight back to full speed
  st.wading = wading;
  const top = SPEED_BY_LVL[Math.min(6, Math.floor(st.lvl + 0.002))] * TUNE.speed * (surging() ? SURGE_BOOST : 1) * (st.gassed > 0 ? TRAILERTRASH.gas.slow : 1) * (wading ? POND_SPEED : 1) * (1 - 0.45 * st.weak);
  updateSurgeUI();
  st.v.addScaledVector(want, top * 3 * dt);
  st.v.multiplyScalar(Math.exp(-2.4 * dt));
  if (st.v.length() > top) st.v.setLength(top);
  if (started) { st.v.x += Math.sin(t * 0.7) * 0.6 * dt; st.v.z += Math.cos(t * 0.53) * 0.6 * dt; }
  st.p.addScaledVector(st.v, dt);
  edges(dt, t);
  waterClock.value = t;

  // what it looks like (funnel.js)
  lean.x = -st.v.x * H * 0.012; lean.z = -st.v.z * H * 0.012;
  const sw = W * 2, sx = st.slope ? (groundTop(st.p.x + sw, st.p.z) - groundTop(st.p.x - sw, st.p.z)) / (2 * sw) : 0, sz = st.slope ? (groundTop(st.p.x, st.p.z + sw) - groundTop(st.p.x, st.p.z - sw)) / (2 * sw) : 0;
  storm.update(dt, { t, x: st.p.x, z: st.p.z, base: st.base, H, W, kT, kc: smooth(L, 1.1, 2.6), lean, wob: 0.06 * (1 + 2.5 * st.weak), wet: st.wet, op: tbl(OPAC, L), slope: [sx, sz],
    tint: tintAt(L, stormTint).lerp(SPOUT, st.wet * 0.45), dust: tintAt(L, stormDust, DUST_TINT).lerp(SPRAY, st.wet), cloud: tintAt(L, stormCloud, CLOUD_TINT) });   // dust, or spray over water

  // things: roll, wobble if too big, break if strong enough
  const reach0 = W * 1.3 + 0.35 + CELL;   // sucks things in from one ground square away
  liftWhole(t, reach0);
  if(started)updateBirds(dt,t);
  updateBoats(t);
  for (const p of ponds) for (const m of p.pads) if (!m.userData.caught) m.position.y = Math.sin(t * 1.3 + p.x) * 0.006;   // lily pads bob (until the storm takes them)
  lazyTurn++;
  const calm = 100 + W * 2, still = (reach0 + 4) ** 2;
  for (let i = things.length - 1; i >= 0; i--) {
    const g = things[i], u = g.userData;
    if(u.editorHidden)continue;
    const away = (g.position.x - st.p.x) ** 2 + (g.position.z - st.p.z) ** 2;
    if (u.cow || MOVERS.has(u.type)) {   // those well away from the storm take their turn every few frames, and make up the time
      const every = away < calm * calm ? 1 : away < 4 * calm * calm ? 3 : 7;
      u.owed = (u.owed || 0) + dt0;
      if (every > 1 && (lazyTurn + (u.lazy ??= lazyNext++)) % every && u.owed < .15) continue;
      dt = u.owed; u.owed = 0;
    } else {
      dt = dt0;
      if (!u.pivots && !u.ridden && !u.roll && !u.shaking && !u.stood && away > (Math.sqrt(still) + u.r) ** 2) continue;   // (just lying there, out of reach)
    }
    if (u.type === "coyote" || u.type === "bear") moveWildlife(g,u,dt,t);
    if (GUARDS[u.type]) { moveGuard(g, u, dt, t); if (liftLevel(u.type) > st.lvl) continue; }   // (too small a storm doesn't budge him)
    if (u.type === 'drifter') { moveDrifter(g, u, dt, t); if (liftLevel(u.type) > st.lvl) continue; }
    if (u.type === 'ranger') { moveRanger(g, u, dt, t); if (u.post ? st.lvl < RANGER.reach : liftLevel(u.type) > st.lvl) continue; }   // (up on the lookout she's out of a small storm's reach)
    if (u.type === 'sasquatch') { moveGiant(g, u, dt, t); if (liftLevel(u.type) > st.lvl) continue; }
    if (GANG[u.type]) { moveBiker(g, u, dt, t); if (liftLevel(u.type) > st.lvl) continue; }
    if (u.ridden && (u.pull || !rides(u.ridden.man, g))) { delete u.pull; coast(g, u, dt); }   // (its rider's gone)
    if (u.type === 'stormchaser') moveChaser(g, u, dt, t);
    if (u.cow) wander(g, u, dt, t);
    if (u.pivots && u.type==='windmill') turnMill(u,dt);
    if (u.pivots && u.type === 'flagpole' && away < 220 ** 2) {   // in the breeze, or round and in toward the storm when it's close
      const d = Math.sqrt(away) || 1, k = 4 * clamp(1.3 - d / (W * 2 + 14), 0, 1), dx = (g.position.x - st.p.x) / d, dz = (g.position.z - st.p.z) / d;
      FLAG.flyFlag(u.pivots.flag, g.rotation.y, dt, WIND.x + k * (-dz - .5 * dx), WIND.z + k * (dx - .5 * dz));
    }
    if (u.pivots && u.type === 'pumpjack') pump(u, dt);
    if (u.roll) {
      g.position.addScaledVector(WIND, u.roll * dt);
      g.rotateOnWorldAxis(ROLL_AXIS, (u.roll / 0.45) * dt);
      g.position.y = 0.45 + Math.abs(Math.sin(t * 2.4 + u.ph)) * 0.25;
      if (g.position.x > PLAINS.x1) g.position.x -= PLAINS.x1 - PLAINS.x0;   // off the open plains: back in on the far side
      if (g.position.z > PLAINS.z1) g.position.z -= PLAINS.z1 - PLAINS.z0;
    }
    if (PHYS.sway[u.type]) {
      if (st.lvl < PHYS.still[u.type]) { sway(g, t, dt); continue; }
      if (u.stood) steadied(g);
    }
    const dx = g.position.x - st.p.x, dz = g.position.z - st.p.z;
    const reach = u.type === "coyote" ? .8 : reach0 + (u.type === 'cattail' ? 2.7 : u.r * 0.6);
    if (dx * dx + dz * dz > reach * reach) {
      if (u.shaking) { g.rotation.x = u.rx; g.rotation.z = u.rz; if (u.large && !u.cow) g.position.y = u.y0; u.shaking = false; }
      continue;
    }
    if (u.standing) releaseTree(g);
    if (u.type === 'cattail') {   // pulled out stalk by stalk
      if (started && !pluck(g, reach0)) { if (u.mapId) hooks.room?.removed(u.mapId); things.splice(i, 1); dropMesh(g); }
      continue;
    }
    if (u.large) {   // tractors and mobile homes: lifted whole once the storm is big enough, until then they strain
      const need = liftLevel(u.type);
      if (st.lvl >= need && started) {
        if (bigAboard() < bigMax()) { things.splice(i, 1); pullIn(g); continue; }
        storageFull(t);
      }
      if (u.car) continue;   // (one on the move is only tugged off its line: tugCar)
      if (GUARDS[u.type] || FRIENDS[u.type]) continue;   // (no room for him: he stands his ground)
      if (u.train) { if (started) drawCargo(g, t); continue; }   // the train: too heavy to rock; its load is sucked out
      if (u.parts.tree && started && st.lvl < need) {   // a dead tree too big to take whole: tear its branches off, then (from EF0) take the stump
        if (stripBranch(g, t)) continue;
        if (st.lvl >= STUMP_LVL) {
          if (bigAboard() < bigMax()) { things.splice(i, 1); pullIn(g); continue; }
          storageFull(t); shakeThing(g, t); continue;   // (light enough: just no room)
        }
      }
      if (u.cow) {   // a beast too heavy yet (or no room for it) only shudders: never dragged through its fence
        shakeThing(g, t);
      } else strain(g, t, dt, need, dx, dz);
      continue;
    }
    if (u.scrap && u.req <= st.lvl && started) { tearScrap(g, t, i); continue; }
    if (u.req <= st.lvl && started) { things.splice(i, 1); pullIn(g); continue; }
    if (u.parts.tree && started) {   // too small for the whole tree: tear its branches off, then (from EF0) take the stump
      if (stripBranch(g, t)) continue;
      if (st.lvl >= STUMP_LVL) { things.splice(i, 1); pullIn(g); continue; }
    }
    if (u.req > st.lvl) {
      const amp = 0.035 + 0.02 * Math.sin(t * 3);
      steady(g);
      g.rotation.x = u.rx + Math.sin(t * 31 + i) * amp;
      g.rotation.z = u.rz + Math.cos(t * 27 + i) * amp;
      u.shaking = true;
    }
  }
  dt = dt0;
  herdApart();   // after the cattle have moved, so none is drawn inside another
  updateGates(dt);
  D.update(dt, t);
  updatePulled(dt, t);
  updatePieces(dt, t);
  fishPonds(dt);
  updateHeld(dt, t);
  st.shake *= Math.exp(-3 * dt);
  updateShots(dt);
  updateDecoys(dt, t);
  updateWrenches(dt); updateTails(dt); updateTrail(dt);
  tall.update(dt, started && st.base < land.surfaceY(st.p.x, st.p.z) + 1 ? { x: st.p.x, z: st.p.z, r: funnelR(0) } : null);   // (up on a dock it passes over)
  updateGas(dt);
  updateBlasts(dt);
  updateKnocked(dt);
  if (!(++warmed % 6)) walls().warm();
  updateSmoke(dt);
  updateTrain(dt);
  signal(crossing,train,dt,g=>things.includes(g));
  updateTraffic(dt);
  updateHitcher(dt);
  updateGiant(dt);
  updateKeepers(dt);
  updateChasers(dt);
  updateTossed(dt);
  updateAfloat(dt, t);
}

// camera: far back and high, easing out as the storm grows (runs every frame, even when paused)
const focus = new THREE.Vector3();
// the sun's direction and its frame (for snapping the shadow map to texels)
const SUN_DIR = new THREE.Vector3(0.6, 1.6, 0.4);
const SUN_ROT = new THREE.Matrix4().lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), SUN_INV = SUN_ROT.clone().invert();
// the classic or the enhanced look (the dev menu switches; ?look=classic starts with the original)
land.useMask=true;
lookFx = createLook({ paintWeights:land.weights, renderer, scene, camera, rt, sun, hemi, sky, groundMats: land.mats, prairie: PRAIRIE, SUN_DIR,
  onSun: () => { SUN_ROT.lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); SUN_INV.copy(SUN_ROT).invert(); shadowExt = 0; } });
if (new URLSearchParams(location.search).get('look') === 'classic') lookFx.set({ enhanced: false });
resize();
lookFx.setDither(TUNE.pixel);
const setLook = (opts) => lookFx.set(opts);
const _sv = new THREE.Vector3();
const CAM_PITCH = 0.42, CAM_STEEP = 0.72, CAM_NEAR = 0.4;   // looking down at (radians); at most; and the closest it comes in
let camTip = CAM_PITCH, camPull = 1;
function updateCamera(dt) {
  const portrait = Math.max(1, 1 / camera.aspect) ** 0.6;
  const targetD = TUNE.zoom > 0 ? TUNE.zoom : (30 + H * 2.6) * portrait;
  baseD += (targetD - baseD) * (1 - Math.exp(-1.1 * dt));
  zoomCur += (zoomWant - zoomCur) * (1 - Math.exp(-9 * dt));
  camD = baseD * (TUNE.zoom > 0 ? 1 : zoomCur);
  const px = pixFor(camD);
  if (px !== pixShort) { pixShort = px; resize(); }
  if (TUNE.freeCam && hooks.freeCam) {
    hooks.freeCam(dt, focus);       // the dev menu flies the camera and says where it's looking
  } else {
    if (snapCam) { camFocus.set(st.p.x, Math.max(0, st.base), st.p.z); camYawCur = camYaw; }
    else {
      camFocus.lerp(_sv.set(st.p.x, Math.max(0, st.base), st.p.z), 1 - Math.exp(-3 * dt));
      camYawCur += Math.atan2(Math.sin(camYaw - camYawCur), Math.cos(camYaw - camYawCur)) * (1 - Math.exp(-10 * dt));
    }
    // With a hill behind it the camera tips up a little to see over; where that isn't enough it comes in closer.
    // It never climbs above the storm to look straight down.
    const sx = Math.sin(camYawCur), sz = Math.cos(camYawCur), reach = camD * Math.cos(CAM_PITCH), clear = (8 + camD * 0.08) / reach, top = Math.tan(CAM_STEEP);
    let rise = Math.tan(CAM_PITCH), pull = 1, last = 0;
    for (let i = 1; i <= 24; i++) {
      const r = reach * i / 24, t = (groundTop(camFocus.x + sx * r, camFocus.z + sz * r) - camFocus.y) / r + clear;
      if (t > top) { pull = Math.max(CAM_NEAR, (i - 1 + (i > 1 ? Math.max(0, top - last) / (t - last) : 0)) / 24); rise = top; break; }
      rise = Math.max(rise, t); last = t;
    }
    const ease = snapCam ? 1 : 1 - Math.exp(-4 * dt);
    camTip += (Math.atan(rise) - camTip) * ease; camPull += (pull - camPull) * ease;
    snapCam = false;
    const d = camD * camPull, ring = d * Math.cos(camTip);
    camPos.set(camFocus.x + sx * ring, camFocus.y + d * Math.sin(camTip), camFocus.z + sz * ring);
    camPos.y = Math.max(camPos.y, groundTop(camPos.x, camPos.z) + 2.5);   // (and never in the ground)
    camera.position.copy(camPos);
    if (TUNE.shake && st.shake > 0.01) {
      const a = st.shake * (0.25 + H * 0.02);
      camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; camera.position.z += (Math.random() - 0.5) * a;
    }
    look3.set(st.p.x, camFocus.y + H * 0.38, st.p.z);
    camera.lookAt(look3);
    focus.set(st.p.x, camFocus.y, st.p.z);
  }
  sky.position.copy(camera.position);
  // The near plane moves out with the camera: depth precision is spent where the ground is, not in the first metre,
  // or flat things lying on the ground (pond mud and water, debris) fight over which is in front from far away.
  const near = TUNE.freeCam ? 0.3 : Math.min(4, Math.max(0.3, camD * 0.03));
  if (Math.abs(near - camera.near) > 0.05) { camera.near = near; camera.updateProjectionMatrix(); }
  scene.fog.near = camD * 1.2;
  scene.fog.far = camD * 1.2 + 420;
  // with two tiles of things, skip drawing the ones lost in the haze anyway (a few each frame, round the list)
  const fogR2 = (scene.fog.far + 20) ** 2, cp = camera.position;
  for (let n = Math.min(things.length, 160); n > 0; n--) {
    const g = things[cullAt = (cullAt + 1) % things.length];
    const u = g.userData, d2 = (g.position.x - cp.x) ** 2 + (g.position.z - cp.z) ** 2;
    u.speck = d2 > Math.max(camD * 1.7, 110 + u.r * 260) ** 2 && !u.large && !TUNE.freeCam;   // (a small thing that far off is a dot or two in the haze)
    g.visible = !u.editorHidden && !u.speck && d2 < fogR2;
  }

  // shadows cover what the camera sees
  const ext = Math.ceil(camD * 1.1 / 10) * 10;
  if (ext !== shadowExt) {
    shadowExt = ext;
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 4 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  // centred on the focus, snapped to whole shadow-map texels across the light, so shadows don't crawl as the storm moves
  const texel = 2 * ext / sun.shadow.mapSize.x;
  _sv.set(focus.x, TUNE.freeCam ? 0 : focus.y, focus.z).applyMatrix4(SUN_INV);
  _sv.x = Math.round(_sv.x / texel) * texel; _sv.y = Math.round(_sv.y / texel) * texel;
  _sv.applyMatrix4(SUN_ROT);
  sun.target.position.copy(_sv);
  sun.position.copy(_sv).addScaledVector(SUN_DIR, ext);
}

// ---------- Minimap: north-up (north is -z, the way the camera faces at the start), centred on the storm ----------
const mmc = $('mmc'), mm = mmc.getContext('2d'), MM = mmc.width;
const MM_COL = { locomotive: '#1e1c1a', freightcar: '#7a4a36',
  barn: '#8a3a2a', farmhouse: '#c8bea8', silo: '#a8adb2', watertower: '#7d8a96', fence: '#5a3e26',
  deadtree: '#5a3a22', branch: '#5a3a22', semi: '#73878c', tractor: '#c0582d', junkcar: '#9aa4b0', pickup: '#c05040', sedan: '#4a7ad0', chopper: '#4b4b52', chopper2: '#7d7c80', chopper3: '#54262a', stormchaser: '#ffffff', truck: '#4a6a4c', mobilehome: '#f2eee2',
  pine: '#2e4a2e', boulder: '#6a645c', shack: '#8a3a2a', cabin: '#8a3a2a', lookout: '#df533b', dock: '#5a3e26', mine: '#3a2e26', rowboat: '#e8e2d0', lobsterboat: '#2f78dc', trawler: '#b8332c',
  cow: '#3a2418',
  windmill: '#756e60', derrick: '#2a2420', pumpjack: '#2a2420',
  gasstore: '#f0b414', gascanopy: '#8a8c88', gassign: '#a8322a', motel: '#e6b3b0', motelsign: '#2fae5c', diner: '#d9742f', lodge: '#8a3f2a', bikerbar: '#b5562f',
};
let mmT = 0;
const MM_RAIL = railPath(6);   // the railway, for the map
// the land under the map, drawn once at 4 m a pixel: prairie, foothills, rock, snow, sand, sea, and the black void east
const MMB = { x0: BOUNDS.x0 - 360, z0: BOUNDS.z0 - 360, m: 4 };
const mmBg = (() => {
  const w = Math.ceil((BOUNDS.x1 + 40 - MMB.x0) / MMB.m), h = Math.ceil((BOUNDS.z1 + 360 - MMB.z0) / MMB.m);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h), c = new THREE.Color();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = MMB.x0 + (i + 0.5) * MMB.m, z = MMB.z0 + (j + 0.5) * MMB.m, y = heightAt(x, z), o = (j * w + i) * 4;
    if (x > BOUNDS.x1) c.setHex(0x0c0a08);
    else if (y < WATER_Y) c.setHex(y < WATER_Y - 2 ? 0x2c5a72 : 0x4f8a92);
    else if (y > 110 * MTN) c.setHex(0xe8eaec);
    else if (y > 30 * MTN) c.setHex(0x8a8078);
    else if (hillDepth(x, z) > 0) c.setHex(0xa89a5a).lerp(new THREE.Color(0x8a8070), Math.min(1, y / (30 * MTN)));
    else if (z > SHORE_Z - EDGE.beach) c.setHex(0xe2cfa0);
    else c.setHex(0xc9a35a);
    img.data[o] = c.r * 255; img.data[o + 1] = c.g * 255; img.data[o + 2] = c.b * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
})();
// the dirt roads painted in the World Builder, on either map: 2 m a pixel, drawn again when the ground's been painted
const MMD = { m: 2, seen: -1, last: -1, cv: document.createElement('canvas') };
MMD.cv.width = Math.ceil((BOUNDS.x1 - MMB.x0) / MMD.m); MMD.cv.height = Math.ceil((BOUNDS.z1 - MMB.z0) / MMD.m);
function mapDirt(g) {   // (g: in world metres)
  if (land.painted !== MMD.seen && land.painted === MMD.last) {   // (once the brush has stopped)
    const { width: w, height: h } = MMD.cv, c = MMD.cv.getContext('2d'), img = c.createImageData(w, h), px = new Uint32Array(img.data.buffer);
    land.eachDirt((x, z) => { const i = Math.floor((x - MMB.x0) / MMD.m), j = Math.floor((z - MMB.z0) / MMD.m); if (i >= 0 && i < w && j >= 0 && j < h) px[j * w + i] = 0xff4376a8; });   // (#a87643: dusty brown)
    c.putImageData(img, 0, 0);
    MMD.seen = land.painted;
  }
  MMD.last = land.painted;
  g.drawImage(MMD.cv, MMB.x0, MMB.z0, MMD.cv.width * MMD.m, MMD.cv.height * MMD.m);
}
// the highway and any road drawn in the World Builder, on either map: grey blacktop, then a yellow dashed line down the middle
function mapRoads(g, wide, line, dash) {
  const paths = [ROAD_PTS, ...customRoads.map((r) => r.geometry.userData.route)];
  g.beginPath();
  for (const pts of paths) pts.forEach((p, i) => (i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)));
  g.strokeStyle = '#46423e'; g.lineWidth = wide; g.setLineDash([]); g.stroke();
  g.strokeStyle = '#d8b43a'; g.lineWidth = line; g.setLineDash(dash); g.stroke();
  g.setLineDash([]);
}
function drawMinimap(dt) {
  if ((mmT -= dt) > 0) return;
  mmT = 1 / 15;
  // metres from the storm to the rim: about 93 as a dust devil, widening gently as the storm grows (about 125 at EF5);
  // it follows the storm's size, not the wheel zoom
  const R = 93 + Math.max(0, baseD - 37) * 0.36;
  const k = (MM / 2) / R, cx = st.p.x, cz = st.p.z;
  const sx = (x) => Math.round(MM / 2 + (x - cx) * k), sy = (z) => Math.round(MM / 2 + (z - cz) * k);
  const near = (x, z, pad = 0) => (x - cx) ** 2 + (z - cz) ** 2 < (R + pad) ** 2;
  const dot = (x, z, s, col) => { mm.fillStyle = col; mm.fillRect(sx(x) - (s >> 1), sy(z) - (s >> 1), s, s); };
  mm.setTransform(1, 0, 0, 1, 0, 0);
  // the land: plains, foothills, beach and sea, and the black void to the east
  mm.fillStyle = '#5e5650'; mm.fillRect(0, 0, MM, MM);   // (only past the far mountains and the open sea)
  mm.imageSmoothingEnabled = false;
  mm.drawImage(mmBg, sx(MMB.x0), sy(MMB.z0), mmBg.width * MMB.m * k, mmBg.height * MMB.m * k);
  // ponds, drawn in their own shape and turn: a mud bank, then the murky water
  mm.save();
  mm.translate(MM / 2, MM / 2); mm.scale(k, k); mm.translate(-cx, -cz);
  mapDirt(mm);
  for (const p of ponds) {
    if (!near(p.x, p.z, p.R)) continue;
    const e = p.g.matrixWorld.elements;
    mm.save();
    mm.transform(e[0], e[2], e[8], e[10], e[12], e[14]);
    mm.fillStyle = '#886e48'; mm.fill(p.bank);
    mm.fillStyle = '#465b50'; mm.fill(p.map);
    mm.restore();
  }
  mapRoads(mm, ROAD_HALF * 2, 1 / k, [3 / k, 4 / k]);
  // the railway: a dark line with ties across it
  if (MM_RAIL.length) {
    mm.beginPath(); mm.moveTo(MM_RAIL[0].x, MM_RAIL[0].z);
    for (const p of MM_RAIL) mm.lineTo(p.x, p.z);
    mm.strokeStyle = '#8a7a66'; mm.lineWidth = 3.4 / k; mm.setLineDash([1.4 / k, 1.4 / k]); mm.stroke();
    mm.strokeStyle = '#3a2e26'; mm.lineWidth = 1.4 / k; mm.setLineDash([]); mm.stroke();
  }
  mm.restore();
  // structures: every piece still standing, so a barn wears away on the map as it does in the field
  for (const S of D.structures) {
    if (S.done || !near(S.center.x, S.center.z, S.radius)) continue;
    const col = MM_COL[S.name] || '#8a6a4a', s = S.name === 'fence' ? 2 : 3;
    for (const pc of S.pieces) if (pc.state === 0) dot(pc.p.x, pc.p.z, s, col);
  }
  // everything else lying about, big things bigger
  for (const g of things) {
    const p = g.position;
    if (!g.visible && !g.userData.speck || !near(p.x, p.z)) continue;   // (not the train while it's in a tunnel)
    const u = g.userData, col = MM_COL[u.type];
    dot(p.x, p.z, u.large && u.r >= 1.5 ? 5 : u.type === 'deadtree' ? 4 : col ? 3 : 2, col || '#f4ecd0');
  }
  // what the camera sees: a pale wedge from the storm
  const a = Math.atan2(-Math.cos(camYaw), -Math.sin(camYaw));
  mm.fillStyle = 'rgba(255,255,255,0.16)';
  mm.beginPath(); mm.moveTo(MM / 2, MM / 2); mm.arc(MM / 2, MM / 2, MM, a - 0.55, a + 0.55); mm.closePath(); mm.fill();
  // the storm: as wide as its funnel, never smaller than a few pixels
  const r = Math.max(3.5, W * 1.3 * k);
  mm.fillStyle = '#2a2238'; mm.beginPath(); mm.arc(MM / 2, MM / 2, r + 1.5, 0, Math.PI * 2); mm.fill();
  mm.fillStyle = '#ff3b3b'; mm.beginPath(); mm.arc(MM / 2, MM / 2, r, 0, Math.PI * 2); mm.fill();
  mm.fillStyle = '#fff'; mm.fillRect(MM / 2 - 1, MM / 2 - 1, 2, 2);
}

// The zone map (M): every tile of the zone, north up, at half a pixel a metre, redrawn a few times a second while open.
const zmc = $('zmc'), zm = zmc.getContext('2d');
const ZM = { x0: BOUNDS.x0, z0: BOUNDS.z0, w: BOUNDS.x1 - BOUNDS.x0, h: BOUNDS.z1 - BOUNDS.z0 };
let zmT = 0;
function drawZoneMap(dt) {
  if (!mapOpen || (zmT -= dt) > 0) return;
  zmT = 0.25;
  const k = zmc.width / ZM.w;
  zm.setTransform(1, 0, 0, 1, 0, 0);
  zm.imageSmoothingEnabled = false;
  zm.drawImage(mmBg, (ZM.x0 - MMB.x0) / MMB.m, (ZM.z0 - MMB.z0) / MMB.m, ZM.w / MMB.m, ZM.h / MMB.m, 0, 0, zmc.width, zmc.height);
  zm.setTransform(k, 0, 0, k, -ZM.x0 * k, -ZM.z0 * k);   // world metres from here on
  mapDirt(zm);
  for (const p of ponds) {   // ponds in their own shape: a mud bank, then the murky water
    const e = p.g.matrixWorld.elements;
    zm.save();
    zm.transform(e[0], e[2], e[8], e[10], e[12], e[14]);
    zm.fillStyle = '#886e48'; zm.fill(p.bank);
    zm.fillStyle = '#465b50'; zm.fill(p.map);
    zm.restore();
  }
  mapRoads(zm, ROAD_HALF * 2.4, 1.2, [6, 8]);
  if (MM_RAIL.length) {   // the railway
    zm.beginPath(); zm.moveTo(MM_RAIL[0].x, MM_RAIL[0].z);
    for (const p of MM_RAIL) zm.lineTo(p.x, p.z);
    zm.strokeStyle = '#8a7a66'; zm.lineWidth = 6; zm.setLineDash([2.5, 2.5]); zm.stroke();
    zm.strokeStyle = '#3a2e26'; zm.lineWidth = 2.6; zm.setLineDash([]); zm.stroke();
  }
  const dot = (x, z, s, col) => { zm.fillStyle = col; zm.fillRect(x - s / 2, z - s / 2, s, s); };
  for (const S of D.structures) {   // buildings and fences, as much of each as still stands
    if (S.done) continue;
    const col = MM_COL[S.name] || '#8a6a4a', s = S.name === 'fence' ? 2.4 : 3.6;
    for (const pc of S.pieces) if (pc.state === 0) dot(pc.p.x, pc.p.z, s, col);
  }
  for (const g of things) {   // the bigger things lying about (not the small stuff, which would only be noise)
    const u = g.userData, col = MM_COL[u.type];
    if (!g.visible || !(col || (u.large && u.r >= 1.5))) continue;   // (not a sofa or an engine: only the big ones)
    dot(g.position.x, g.position.z, u.large && u.r >= 1.5 ? 7 : u.type === 'deadtree' ? 4.5 : 3.6, col || '#f4ecd0');
  }
  // you: the storm, a red dot with a dark ring, and a pale wedge for where the camera looks
  zm.setTransform(1, 0, 0, 1, 0, 0);
  const px = (st.p.x - ZM.x0) * k, pz = (st.p.z - ZM.z0) * k, a = Math.atan2(-Math.cos(camYaw), -Math.sin(camYaw));
  zm.fillStyle = 'rgba(255,255,255,0.22)';
  zm.beginPath(); zm.moveTo(px, pz); zm.arc(px, pz, 28, a - 0.55, a + 0.55); zm.closePath(); zm.fill();
  const r = Math.max(4, W * 1.3 * k), pulse = 1 + 0.25 * Math.sin(clockNow() * 6);
  zm.fillStyle = '#2a2238'; zm.beginPath(); zm.arc(px, pz, r * pulse + 2, 0, Math.PI * 2); zm.fill();
  zm.fillStyle = '#ff3b3b'; zm.beginPath(); zm.arc(px, pz, r * pulse, 0, Math.PI * 2); zm.fill();
}

// ---------- Loop ----------
// Dev view of the layout: tile borders (white), where the plains end and the edges begin (yellow), how far into
// the hills and the sea the storm can go (red), and the waterline (blue). Built the first time it's shown.
let boundsLines = null;
function showBounds(on) {
  if (!boundsLines && on) {
    boundsLines = new THREE.Group();
    const line = (pts, col) => {
      const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, Math.max(heightAt(x, z), WATER_Y) + 0.4, z)));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: 0.85 }));
      l.renderOrder = 10; l.frustumCulled = false; boundsLines.add(l);
    };
    const path = (x0, z0, x1, z1, n = 120) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]);
    for (const T of TILES) {   // each tile's square
      const c = tileCentre(T), h = TILE / 2;
      line([...path(c.x - h, c.z - h, c.x + h, c.z - h), ...path(c.x + h, c.z - h, c.x + h, c.z + h), ...path(c.x + h, c.z + h, c.x - h, c.z + h), ...path(c.x - h, c.z + h, c.x - h, c.z - h)], 0xffffff);
    }
    // a line where the hills are `d` deep: along the north, round the corner, down the west
    const hillLine = (d, col) => {
      const pts = [];
      for (let x = PLAINS.x1; x >= PLAINS.x0 - 15 - d; x -= 4) pts.push([x, PLAINS.z0 - 15 - d]);
      for (let z = PLAINS.z0 - 15 - d; z <= SHORE_Z + 60; z += 4) pts.push([PLAINS.x0 - 15 - d, z]);
      line(pts, col);
    };
    hillLine(0, 0xffd23a); hillLine(HILL_MAX, 0xff4a3a);
    line(path(PLAINS.x0 - 15, SHORE_Z, PLAINS.x1, SHORE_Z), 0x5ab4ff);
    line(path(PLAINS.x0 - 15, SHORE_Z + SEA_MAX, PLAINS.x1, SHORE_Z + SEA_MAX), 0xff4a3a);
    line(path(PLAINS.x1, PLAINS.z0 - 80, PLAINS.x1, SHORE_Z + SEA_MAX), 0xff4a3a);   // the east stop
    scene.add(boundsLines);
  }
  if (boundsLines) boundsLines.visible = on;
}
const hooks = { freeCam: null, flyLook: null, flyPush: null, exitFly: null, frame: null };   // set by the dev menu
let shadowTurn = 0, shadowWas = -1;
let last = performance.now(), t = 0, stepOnce = false, framesDrawn = 0;
renderer.info.autoReset = false;   // count both render passes of a frame
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const real = Math.min(0.05, (now - last) / 1000);
  last = now;
  renderer.info.reset();
  // game time: paused, one step at a time, slowed down or sped up (in steps of at most 0.05 s)
  const dt = TUNE.paused ? (stepOnce ? 1 / 60 : 0) : real * TUNE.timeScale;
  stepOnce = false;
  for (let n = Math.ceil(dt / 0.05 - 1e-9), k = 0; k < n; k++) { t += dt / n; step(dt / n, t); }
  if (!dt) D.drawDebug();   // (paused: the debug views still show and follow their switches)
  updateCamera(real);
  camera.updateMatrixWorld();   // (what's pinned over the world below goes by where the camera is now, not a frame ago)
  hooks.mapFrame?.();hooks.room?.frame(real,now);
  land.animateCurrent(now*.001);
  placePickups();
  drawMinimap(real);
  drawZoneMap(real);
  if (impactNums.list.length) placeImpacts(real);
  if (marks.size) placeMarks(!dt);
  if (bubbles.length) placeBubbles();
  thinBushes();
  updateMeet(real);
  updateHurt(real);
  // the sun's shadows are drawn afresh every other frame (each time the pixel grid or their reach changes too)
  const S = renderer.shadowMap; S.autoUpdate = false; S.needsUpdate = ++shadowTurn % 2 === 0 || shadowExt !== shadowWas || !!snapCam; shadowWas = shadowExt;
  lookFx.render(camD);
  S.autoUpdate = true;   // (the icon and model pictures share the renderer)
  if (hooks.frame) hooks.frame(real, performance.now() - now);
  // the start screen only comes up once the world has been drawn behind it a few times (and smoothly)
  if (framesDrawn < 4 && ++framesDrawn === 4) { makePortraits(); startEl?.classList.add('ready'); }
  else if (framesDrawn >= 4 && (!iconQueue || iconQueue.length)) takeIcons();
});

// ---------- Dev menu hooks ----------
function dropMesh(m) { scene.remove(m); if(!m.userData.standing)m.geometry.dispose(); }
// every loose fragment and anything in flight
function clearDebris() {
  for (const m of pieces) dropMesh(m);
  pieces.length = 0;
  D.clearDebris();
}
// rebuild every object in the zone as it was at the start
function resetEnvironment() {
  junctions([highway]);
  for(const m of [...customRoads.splice(0),...fields.filter(m=>m.parent===scene),...lots.splice(0).map(l=>l.mesh)]){scene.remove(m);m.geometry.dispose();}
  clearBoats(); fields = []; land.cover.roads(null); pavedAt = () => false; clearTrail(); tall.regrow();
  for (const g of things) dropMesh(g);
  for (const g of pulled) dropMesh(g);
  pulled.length = 0;
  for (const m of shots) dropMesh(m);
  shots.length = 0;
  clearWrenches();
  for (const m of tossed) dropMesh(m);
  tossed.length = 0;
  clearDebris();
  D.reset(); gates.length = 0;
  hooks.beforeMapReset?.();
  buildWorld();
  hooks.reloadMap?.();
  for (const p of ponds) { p.items = [...p.stock]; p.timer = 0; pondThings(p); }
  land.ponds.clearMouthPlants();   // ponds restocked, their pads and reeds back
}
// world, tornado, counters and collected things back to the start
function resetAll() {
  resetEnvironment();
  st.p.set(hooks.mapSpawn?.[0]??0, 0, hooks.mapSpawn?.[1]??0); st.v.set(0, 0, 0); st.shake = 0;
  setLevel(0);
  forgetMet();
  st.destroyed = 0;
  ammo.length = 0;
  kept.length = 0;
  specials.length = 0; bands = [];
  flingMenu.reset(); hurlMenu.reset(); specialMenu.reset();
  armedReadyShown = false; bigWas = 0; specialWas = 0;
  stats.clear(); Object.assign(tally, { collected: 0, thrown: 0, razed: 0 });
  for (const g of held) dropMesh(g);   // (large things in storage swirl here too)
  held.length = 0;
  big.length = 0;
  for (const k of [...picks.keys()]) dropPick(k);
  setArmed(false);
  camYaw = 0;
  snapCam = true;
}
function teleport(x, z, yaw) {
  if (yaw !== undefined) camYaw = yaw;
  if (!inValley(x, z) && !carved(x, z)) { x = clamp(x, BOUNDS.x0, PLAINS.x1); z = clamp(z, BOUNDS.z0, SHORE_Z + SEA_MAX); }
  st.p.set(x, 0, z);
  st.base = groundTop(x, z);
  st.v.set(0, 0, 0);
  snapCam = true;
}
function nearestBarn() {
  let best = null, bd = Infinity;
  for (const S of D.structures) {
    if (S.name !== 'barn' || S.done) continue;
    const d = S.center.distanceToSquared(st.p);
    if (d < bd) { bd = d; best = S; }
  }
  return best && best.center;
}
// things the dev menu can drop into the world
const SPAWNABLE = {
  barn: 'Barn', farmhouse: 'Farmhouse', fence: 'Fence section', tumbleweed: 'Tumbleweed', hay: 'Hay bale', bones: 'Cow bones (skull + bones)', deerskull: 'Deer skull',
  crate: 'Crate', wheel: 'Wagon wheel', trough: 'Water trough', deadtree: 'Dead tree', debris: 'Debris',
  semi: 'Semi truck', tractor: 'Rusty tractor', junkcar: 'Junk car', pickup: 'Vintage pickup', sedan: 'Sedan', chopper: 'Chopper', chopper2: 'Chopper 2', chopper3: 'Chopper 3', truck: 'Pickup truck', mobilehome: 'Mobile home', watertower: 'Water tower', silo: 'Grain silo',
  driftwood: 'Driftwood', rowboat: 'Rowboat', lobsterboat: 'Lobster boat', trawler: 'Fishing trawler', lobstertrap: 'Lobster trap', buoy: 'Buoy', pine: 'Evergreen', berrybush:'Berry bush', fieldstone:'Fieldstone', boulder: 'Boulder', orecart: 'Ore cart', compressor: 'Air compressor', cablereel: 'Cable reel', timberpile: 'Pit timbers', drumpallet: 'Fuel drums', worklight: 'Work light', toolbench: 'Tool bench', tnt: 'TNT', plunger: 'Plunger',
  shack: 'Fishing shack', cabin: 'Log cabin', lookout: 'Fire lookout', outhouse: 'Outhouse', roughneck: 'Raging Roughneck', hayseed: 'Hysterical Hayseed', trailertrash: 'Trailer Trash', bumpkin: 'Backwoods Bumpkin', miner: 'Malevolent Miner', sasquatch: 'Sasquatch', scarecrow: 'Scarecrow', drifter: 'Dusty Drifter', ranger: 'Lonely Lookout', biker: 'Biker', biker2: 'Biker 2', biker3: 'Biker 3', stormchaser: 'Stormchaser', bear: 'Black bear', speedlimit: 'Speed limit', route90: 'Route 90',
  gaspump: 'Gas pump', icebox: 'Ice freezer', motel: 'Green Dolphin Motel', diner: "Bob's Good Grub", lodge: 'Lodge', bikerbar: 'The Greasy Gear', flagpole: 'Flagpole', lawnchair: 'Lawn chair', motelsign: 'Motel sign', vending: 'Vending machine', bench: 'Bench', picnictable: 'Picnic table', dumpster: 'Dumpster', parkstone: 'Parking stone',
  windmill: 'Windmill', derrick: 'Oil derrick', pumpjack: 'Oil pump', scrap: 'Scrap metal',
};
function spawnAt(type, x, z) {
  if (type === 'barn') return buildBarn(x, z, rand() * Math.PI * 2);
  if (type === 'farmhouse') return buildFarmhouse(x, z, rand() * Math.PI * 2);
  if (type === 'fence') return fenceLine(x, z, rand() * Math.PI, 6, false);
  if (type === 'bones') {
    spawn('skull', x, z);
    spawn('ribs',x+1.87,z,.12);
    for (let k = 0; k < 3; k++) spawn('bone', x + rr(-2, 2), z + rr(-2, 2));
    return;
  }
  spawn(type, x, z, undefined, type === 'tumbleweed' ? { y: 0.45 } : {});
}

// ---------- Models, for the dev menu's model viewer (modelviewer.js, registry.js) ----------
// Every model the game can draw, by id: 'thing:<type>' (one-piece objects, TYPES), 'struct:<name>' (destructible
// structures, structures.js), 'pad:lilypad' and 'scenery:portal' (the tunnel mouths). Each is built on its own random numbers (from `seed`), so looking
// at models never changes the game's.
const STRUCTS = { barn: [STRUCT.barn, TYPES.barn.gain], farmhouse: [STRUCT.farmhouse, 15], farmhouse2: [STRUCT.farmhouse2, 15], farmhouse3: [STRUCT.farmhouse3, 15], farmhouse4: [STRUCT.farmhouse4, 15], farmhouse5: [STRUCT.farmhouse5, 15], silo: [STRUCT.silo, TYPES.silo.gain],
  waterTower: [STRUCT.waterTower, TYPES.watertower.gain], shack: [STRUCT.shack, TYPES.shack.gain], cabin: [STRUCT.cabin, TYPES.cabin.gain], lookout: [STRUCT.lookout, TYPES.lookout.gain], outhouse: [STRUCT.outhouse, TYPES.outhouse.gain],
  mineFrame: [STRUCT.mineFrame, TYPES.mine.gain], dock: [STRUCT.dock, TYPES.dock.gain], pier: [STRUCT.pier, TYPES.dock.gain], fence: [null, 0], railfence: [null, 0], woodfence: [null, 0], woodgate: [null, 0], chainlink: [null, 0], barbedwire: [null, 0], slidegate: [null, 0],
  gasStore: [STRUCT.gasStore, TYPES.gasstore.gain], gasCanopy: [STRUCT.gasCanopy, TYPES.gascanopy.gain], gasSign: [STRUCT.gasSign, TYPES.gassign.gain],
  motel: [STRUCT.motel, TYPES.motel.gain], motelSign: [STRUCT.motelSign, TYPES.motelsign.gain], diner: [STRUCT.diner, TYPES.diner.gain], lodge: [STRUCT.lodge, TYPES.lodge.gain], bikerbar: [STRUCT.bikerbar, TYPES.bikerbar.gain] };
const STRUCT_SPAWN = { barn: 'barn', farmhouse: 'farmhouse', farmhouse2: 'farmhouse', farmhouse3: 'farmhouse', farmhouse4: 'farmhouse', farmhouse5: 'farmhouse', silo: 'silo', waterTower: 'watertower', shack: 'shack', cabin: 'cabin', lookout: 'lookout', outhouse: 'outhouse', mineFrame: 'mine', dock: 'dock', pier: 'dock', fence: 'fence', railfence: 'fence', woodfence: 'fence', woodgate: 'fence', chainlink: 'fence', barbedwire: 'fence', slidegate: 'fence',
  gasStore: 'gasstore', gasCanopy: 'gascanopy', gasSign: 'gassign', motel: 'motel', motelSign: 'motelsign', diner: 'diner', lodge: 'lodge', bikerbar: 'bikerbar' };
const MODEL_IDS = [
  ...Object.keys(TYPES).filter((k) => (!TYPES[k].structure || k === 'silo' || k === 'watertower') && k !== 'lilypad').map((k) => 'thing:' + k),   // (the lily pad is listed as pad:lilypad)
  ...Object.keys(STRUCTS).map((k) => 'struct:' + k), 'pad:lilypad', 'scenery:portal',
];
// piece definitions -> parts (the shapes bake() takes), in the structure's own space
function defsToParts(defs) {
  placeDefs(defs, new THREE.Matrix4());
  return defs.map((d) => ({ geo: SHAPES[shapeIndex(d.geo)].base, color: new THREE.Color(d.hex), pos: d.pos.clone(), quat: d.quat.clone(),
    scale: new THREE.Vector3(...(d.size.isVector3 ? d.size.toArray() : d.size)) }));
}
// build a model: { parts, defs (structures: their piece definitions, for support lines), drawCalls }
function modelBuild(id, { variant, seed: sd = 1 } = {}) {
  const [kind, name] = id.split(':'), s0 = seed, looks = { ...LOOKS };
  for (const k in LOOKS) LOOKS[k] = Math.abs(Math.floor(sd));   // a model's look comes from its own seed, never from what was built before it
  seed = 7919 + Math.abs(Math.floor(sd)) * 104729 % 2147483000;
  try {
    if (kind === 'pad') return { parts: lilyPad(seeded(5 + sd * 31), 0, 0, 0, 0.6, 0, 0x6a7240, variant), drawCalls: 1 };
    if (kind === 'scenery') {   // a tunnel mouth (railway.js): the railway's, or the road's wider one
      const which = (variant ?? 0) === 1 ? 'road' : 'rail';
      return { parts: [P(shape('portal:' + which, () => portalGeometry(PORTALS[which])), 0xffffff, 0, 0, 0, 1, 1, 1)], drawCalls: 1 };
    }
    if (kind === 'struct') {
      const rng = seeded(sd * 7907 + 13), decay = (name === 'waterTower' || name === 'silo') ? TOWER_AGES[variant ?? 1] : (variant ?? 1) * (name === 'barn' ? .16 : .3);
      let defs;
      if (name === 'fence' || name === 'railfence') {   // a short run of posts with their wire, as the game lays them
        defs = [];
        const posts = [];
        for (let i = 0; i < 4; i++) posts.push({ i, wood: pick(WOOD), ys: i < 3 ? [0.45, 0.8, 1.12] : [], m: new THREE.Matrix4().makeRotationZ((i % 2 ? 1 : -1) * 0.04).setPosition(i * 3.2 - 4.8, 0, 0) });
        defs.push(...fencePosts(posts, 3.2, name === 'railfence'));
      } else if (name === 'woodfence' || name === 'woodgate') {
        const n = name === 'woodgate' ? 2 : 4, gap = n === 2 ? 4 : 3.2;
        defs = woodDefs(Array.from({ length: n }, (_, i) => ({ i, m: new THREE.Matrix4().setPosition((i - (n - 1) / 2) * gap, 0, 0) })), Math.abs(Math.floor(sd)) + 1, n === 2);
      } else if (name === 'slidegate' || STEEL.FENCES[name]) {
        const n = name === 'slidegate' ? 2 : 4, gap = n === 2 ? 5 : 3.2;
        defs = steelDefs(Array.from({ length: n }, (_, i) => ({ i, m: new THREE.Matrix4().setPosition((i - (n - 1) / 2) * gap, 0, 0) })), n === 2 ? 'slide' : name);
      } else defs = STRUCTS[name][0](rng, decay, { land: 0, form: name === 'barn' ? variant : undefined });
      const parts=defsToParts(defs);
      if(name==='mineFrame'){
        parts.push(...mineScenery(sd%4));
        for(const p of TYPES.orecart.build()){p.pos.y+=.28;p.pos.z+=2.82;parts.push(p);}
      }
      if(SITES[name])parts.push(...siteGrounds(name));
      return { defs, parts, drawCalls: 0 };
    }
    const T = TYPES[name], parts = T.build({ wire: true, span: 2.4, variant });
    const all = parts.tree ? Object.assign(treeParts(parts.tree),{tree:parts.tree,style:parts.style}) : parts;
    return { parts: all, drawCalls: 1 + (all.some((p) => p.leg) ? 4 : 0) + (T.pivots ? Object.keys(T.pivots).length : 0) };
  } finally { seed = s0; Object.assign(LOOKS, looks); }
}
// the same model moving as the game moves it, for the viewer's Animate switch: { object, tick(dt), what, reach }, or
// null for one that never moves. It runs the game's own pump() and stride(), and rolls the way tumbleweeds do.
function modelRig(id, opt = {}) {
  const [kind, name] = id.split(':'), T = TYPES[name];
  if (id === 'struct:slidegate') {   // 1.5 s shut, opens, 1.5 s open, closes
    const { defs, parts } = modelBuild(id, opt), g = new THREE.Group(), G = STEEL.GATE, all = defs.map((d, i) => ({ d, part: parts[i] }));
    const mesh = (list) => { const m = new THREE.Mesh(bake(list.map((o) => o.part)), objMat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mesh(all.filter((o) => !o.d.rolls));
    const leaf = { p: new THREE.Vector3(), m: mesh(all.filter((o) => o.d.rolls && !o.d.wheel)) };
    const wheels = all.filter((o) => o.d.wheel).map((o) => { const p = o.part.pos.clone(); o.part.pos.set(0, 0, 0); return { p, m: mesh([o]), wheel: o.d.wheel }; });
    let time = 0;
    return { object: g, what: 'Rolls open along its track, then shut', tick: (dt) => {
      time = (time + dt) % (2 * G.time + 3);
      const at = time < G.time + 1.5 ? clamp((time - 1.5) / G.time, 0, 1) : 1 - clamp((time - G.time - 3) / G.time, 0, 1);
      rollGate([leaf, ...wheels], defs.travel, new THREE.Vector3(0, 0, 1), at, ({ m }, p, d, k, turn) => { m.position.copy(p).addScaledVector(d, k); if (turn) m.quaternion.copy(turn); });
    } };
  }
  if (kind !== 'thing' || !T) return null;
  const { parts } = modelBuild(id, opt);
  const hasLegs = parts.some((p) => p.leg), hasPivots = parts.some((p) => p.pivot);
  if (!hasLegs && !hasPivots && name !== 'tumbleweed' && !GUARDS[name] && !FRIENDS[name] && !GANG[name] && name !== 'scarecrow') return null;
  const m = new THREE.Mesh(bake(parts.filter((p) => !p.leg && !p.pivot)), objMat), u = { ph: 0 };
  if (name === 'stormchaser') {   // driving along with the storm going by on the passenger's side
    const joints = hinge(m, parts, T.pivots), men = manVan(joints);
    let time = 0;
    return { object: m, what: 'Rolling wheels, turning radar, both men filming and driving', tick: (dt) => { time += dt; runVan(joints, men, dt, { t: time, v: 4, steer: .25 * Math.sin(time * .7), yaw: -.8 + .7 * Math.sin(time * .5), up: .12, jolt: .3 }); } };
  }
  if (name === 'sedan' || name === 'truck') {
    const axles = hinge(m, parts, T.pivots);
    return { object: m, what: 'Rolling wheels', tick: dt => rollAxles(axles, T.pivots.front[1], dt * 1.65) };
  }
  if (hasPivots && (name==='locomotive'||name==='freightcar')) {
    const joints=hinge(m,parts,T.pivots);
    let metres=0;
    return {object:m,what:'Rolling axles and suspension',tick:dt=>{
      metres+=dt*3.5;
      rollTrain(joints,metres);
      m.rotation.x=.009*Math.sin(metres*1.43);
      m.position.y=.013*Math.sin(metres*2.11);
    }};
  }
  if (name === 'flagpole') {
    const j = hinge(m, parts, T.pivots);
    return { object: m, what: 'Flying flag', tick: (dt) => FLAG.flyFlag(j.flag, 0, dt, WIND.x, WIND.z) };
  }
  if (name==='windmill'){
    u.pivots=hinge(m,parts,T.pivots);
    return {object:m,what:'Turning wind wheel',tick:dt=>turnMill(u,dt)};
  }
  if (name === 'scarecrow') {   // 4 s on his post, then come to life: 5 s standing, 5 s walking, 4 s running
    const g = new THREE.Group(), man = new THREE.Mesh(BASE[shape('scarecrowman', scarecrow.scarecrowGeometry)].clone(), objMat);
    u.skin = BASE.scarecrowman.userData.skin; man.castShadow = m.castShadow = man.receiveShadow = m.receiveShadow = true; man.visible = false; g.add(m, man);
    let time = 0, moving = 0, run = 0;
    return { object: g, what: 'On his post, idle, walk, run', tick: (dt) => {
      time = (time + dt) % 18; m.visible = time < 4; man.visible = !m.visible;
      const k = 1 - Math.exp(-6 * dt);
      moving += (+(time > 9) - moving) * k; run += (+(time > 14) - run) * k;
      u.ph += dt * (1.5 + 4 * run) * moving / (scarecrow.STRIDE.walk + (scarecrow.STRIDE.run - scarecrow.STRIDE.walk) * run);
      if (man.visible) scarecrow.poseScarecrow(man, u, { t: time, moving, run });
    } };
  }
  if (name === 'sasquatch') {   // 4 s standing, looking about, 8 s walking
    u.skin = BASE[name].userData.skin;
    let time = 0, moving = 0;
    return { object: m, what: 'Idle, walk', tick: (dt) => {
      time = (time + dt) % 12;
      moving += clamp((time > 4 ? 1 : 0) - moving, -dt * 1.6, dt * 1.6);
      u.ph += dt * 1.9 * moving / sasquatch.STRIDE;
      sasquatch.poseSasquatch(m, u, { t: time, moving, look: .6 * Math.sin(time * 1.5) * (1 - moving) });
    } };
  }
  if (GANG[name]) {   // 5 s standing, 5 s walking, 4 s running
    u.skin = BASE[name].userData.skin;
    let time = 0, moving = 0, run = 0;
    return { object: m, what: 'Idle, walk, run', tick: (dt) => {
      time = (time + dt) % 14;
      const k = 1 - Math.exp(-6 * dt);
      moving += (+(time > 5) - moving) * k; run += (+(time > 10) - run) * k;
      u.ph += dt * (1.4 + 3.6 * run) * moving / (biker.STRIDE.walk + (biker.STRIDE.run - biker.STRIDE.walk) * run);
      biker.poseBiker(m, u, { t: time, moving, run, wide: GANG[name].wide });
    } };
  }
  if (name === 'ranger') {   // 5 s standing, 6 s walking, 6 s at her binoculars
    u.skin = BASE[name].userData.skin;
    let time = 0, moving = 0, looking = 0;
    return { object: m, what: 'Idle, walk, binoculars', tick: (dt) => {
      time = (time + dt) % 17;
      const k = 1 - Math.exp(-6 * dt);
      moving += (+(time > 5 && time < 11) - moving) * k; looking = clamp(looking + (time > 11.5 ? dt : -dt) * 1.5, 0, 1);
      u.ph += dt * RANGER.walk * moving / ranger.STRIDE.walk;
      ranger.poseRanger(m, u, { t: time, moving, looking });
    } };
  }
  if (name === 'drifter') {   // 6 s thumbing a lift, 2 s standing, 6 s walking
    u.skin = BASE[name].userData.skin;
    let time = 0, moving = 0, thumb = 0;
    return { object: m, what: 'Thumb out, idle, walk', tick: (dt) => {
      time = (time + dt) % 14;
      const k = 1 - Math.exp(-6 * dt);
      moving += (+(time > 8) - moving) * k; thumb += (+(time < 6) - thumb) * k;
      u.ph += dt * DRIFTER.walk * moving / drifter.STRIDE.walk;
      drifter.poseDrifter(m, u, { t: time, moving, thumb });
    } };
  }
  if (GUARDS[name]) {   // each animation in turn: 4 s idle, 4 s walk, 3 s run, two throws
    const { K, THROW, STRIDE, BELCH, pose } = GUARDS[name], round = BELCH ? 16.5 : 14;
    u.skin = BASE[name].userData.skin;
    let time = 0, moving = 0, run = 0;
    return { object: m, what: BELCH ? 'Idle, walk, run, throw, belch' : GUARDS[name].gun ? 'Idle, walk, run, shoot' : 'Idle, walk, run, throw', tick: (dt) => {
      time = (time + dt) % round;
      const k = 1 - Math.exp(-8 * dt), walks = time > 4 && time < 11, runs = time > 8 && time < 11, th = time > 11.3 && time < 14 ? (time - 11.3) % (THROW.time + .1) : -1;
      moving += (+walks - moving) * k; run += (+runs - run) * k;
      u.ph += dt * (K.walk + (K.run - K.walk) * run) * moving / (STRIDE.walk + (STRIDE.run - STRIDE.walk) * run);
      u.armed = !(th >= THROW.release && th < THROW.reload);
      pose(m, u, { t: time, moving, run, throwing: th > THROW.time ? -1 : th, belching: BELCH && time > 14.3 && time < 14.3 + BELCH.time ? time - 14.3 : -1, alert: time > 11 ? 1 : 0 });
    } };
  }
  if (name==='bear') {
    u.pivots=hinge(m,parts,T.pivots);
    let time=0;
    return {object:m,what:'Walk and bounding gallop',tick:dt=>{
      time=(time+dt)%8;
      const speed=time<5 ? .79 : 4.4;
      u.ph+=dt*speed/(.94+.95*(u.run??0));
      poseBear(u,time,speed,dt);
    }};
  }
  if (name==='coyote') {
    u.pivots=hinge(m,parts,T.pivots);
    u.ph=0;
    let time=0;
    return {object:m,what:'Trot and gallop',tick:dt=>{
      time=(time+dt)%6;
      const sprint=time>4;
      u.ph+=dt*(sprint ? COYOTE_SPRINT/COYOTE_STRIDE : .85/.68);
      poseCoyote(u,time,sprint,dt);
    }};
  }
  if (hasPivots) {   // a pumpjack nodding
    u.pivots = hinge(m, parts, T.pivots);
    return { object: m, what: 'Nods: cranks, arms, beam and rod', tick: (dt) => pump(u, dt) };
  }
  if (hasLegs) {   // the paddock cattle's walk and run, on the spot: amble 5 s, stand 2 s, run 3 s, stand 2 s
    u.legs = hangLegs(m, parts); u.cow = {};
    let clock = 0;
    return { object: m, what: 'Walks, stands, runs (loops every 12 s)', tick: (dt) => {
      clock = (clock + dt) % 12;
      const run = clock >= 7 && clock < 10, swing = clock < 5 ? 0.95 / COW_RUN : run ? 1 : 0;
      stride(u, swing, dt);
    } };
  }
  // a tumbleweed bowling along in gusts: back and forth across the grid, turning exactly as far as it rolls, bouncing
  const g = new THREE.Group(), R = 0.45, SPAN = 2.2;
  g.add(m);
  let t = 0;
  return { object: g, what: 'Rolls and bounces', reach: SPAN, tick: (dt) => {
    t += dt;
    const x = Math.sin(t * 0.55) * SPAN, speed = Math.abs(Math.cos(t * 0.55));
    m.position.set(x, Math.abs(Math.sin(t * 2.4)) * 0.25 * speed, 0);
    m.rotation.set(0, 0, -x / R);
  } };
}
const lvlName = (l) => (l < 1 ? 'Dust devil' : CATS[Math.min(CATS.length - 1, Math.floor(l))].name);
// what the game knows about a model: growth, weight, the size of storm that lifts it
function modelInfo(id) {
  const [kind, name] = id.split(':'), type = kind === 'struct' ? STRUCT_SPAWN[name] : name, T = TYPES[type] || {};
  const lift = PHYS.lift[type] ?? T.req;
  return {
    growth: kind === 'struct' ? STRUCTS[name][1] : T.gain, weight: PHYS.weight[type], pickupRadius: kind === 'thing' ? T.r : null,
    lift: lift == null ? null : `${lvlName(lift)} (level ${(+lift).toFixed(1)})`, material: kind === 'scenery' ? 'stone (scenery, never moves)' : PHYS.metal.includes(type) || name === 'slidegate' || STEEL.FENCES[name] ? 'metal' : 'wood',
    spawnable: kind !== 'pad' && kind !== 'scenery',
  };
}
// put one in the game just ahead of the storm
// the very model being looked at: the same variation and seed
function modelSpawn(id, { variant, seed: sd = 1 } = {}, at = [st.p.x - Math.sin(camYaw) * 14, st.p.z - Math.cos(camYaw) * 14, camYaw]) {
  const [kind, name] = id.split(':'), [x, z, yaw] = at;
  if (name === 'mineFrame') return spawnAt('mine', x, z);   // (comes with its yard and cart)
  if (kind === 'struct') {
    const { defs } = modelBuild(id, { variant, seed: sd }), pos = new THREE.Vector3(x, land.surfaceY(x, z), z), m = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos);
    if (STRUCT_SPAWN[name] === 'fence') return addFence(defs, m, name === 'slidegate' ? 'slide' : name);
    return SITES[name] ? setOutSite(name, defs, m, pos) : addStructure(STRUCT_SPAWN[name], defs, m, pos);
  }
  if (TYPES[name]?.structure) return modelSpawn('struct:' + TYPES[name].structure, { variant, seed: sd }, at);   // (a silo or water tower standing whole)
  if (kind === 'thing') return spawn(name, x, z, yaw, { variant, mapParts: modelBuild(id, { variant, seed: sd }).parts, ...(name === 'tumbleweed' ? { y: 0.45 } : {}) });
}
function addStructure(name, defs, m, origin) {
  const spec = TYPES[name] || {};
  if (spec.strMult) for (const d of defs) {
    const strength = d.str ?? PIECES[d.kind]?.str ?? 1;
    if (strength !== Infinity) d.str = strength * spec.strMult;
  }
  return D.add(defs, m, { name, origin, gain: spec.gain ?? 15, tall: !!spec.structure,
    whole: spec.whole, salvType: spec.salvType, planks: spec.planks ?? (name === 'farmhouse' ? HOUSE.planks : 15), wreckAt: name === 'farmhouse' ? 0.6 : 0.75 });
}
// The motel and the diner come with a lot, parking stones, bench and so on, laid out in motel.js and diner.js. siteGrounds: the parts of all that, for a
// picture of the whole place; setOutSite: the real thing, the lot draped over the ground and everything else its own object.
const SITES = { motel: MOTEL, diner: DINER, lodge: LODGE, bikerbar: BAR };
const lots = [];   // { mesh, back, covers }: back takes a spot on the map into the building's own metres
function siteGrounds(name) {
  const parts = [P(shape(name + 'Lot', () => SITES[name].lotGeometry()), 0xffffff, 0, 0, 0, 1, 1, 1)];
  const put = (list, x, y, z, ry) => { const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), q = new THREE.Quaternion().setFromRotationMatrix(m); for (const p of list) { p.pos.applyMatrix4(m); p.quat.premultiply(q); parts.push(p); } };
  for (const [type, x, z, ry, y, variant] of SITES[name].LAYOUT.things) put(TYPES[type].build({ variant }), x, y, z, ry);
  return parts;
}
function setOutSite(name, defs, m, pos, uid) {
  const yaw = Math.atan2(m.elements[8], m.elements[10]), flat = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos), back = flat.clone().invert(), v = new THREE.Vector3();
  const at = (x, z) => v.set(x, 0, z).applyMatrix4(flat), S = addStructure(name, defs, m, pos), { LAYOUT, lotGeometry, drivewayRoute } = SITES[name];
  LAYOUT.things.forEach(([type, x, z, ry, y, variant], i) => {
    const p = at(x, z), g = spawn(type, p.x, p.z, yaw + ry, { variant, mapParts: TYPES[type].build({ variant }) });
    g.position.y = g.userData.y0 = (type === 'parkstone' || type === 'lawnchair' ? land.surfaceY(p.x, p.z) : pos.y) + y;
    if (uid) g.userData.mapId = 'a' + uid + ':' + i;
  });
  S.pieces.forEach((pc, i) => { if (/^chimTop/.test(defs[i].name)) chimneys.push({ pc, next: Math.random() }); });   // (the lodge's fires are lit)
  const mesh = new THREE.Mesh(lotGeometry((x, z) => { const p = at(x, z); return land.surfaceY(p.x, p.z) - pos.y; }), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...(drivewayRoute && { polygonOffset: true, polygonOffsetFactor: -2 }) }));   // (over the end of its driveway)
  mesh.position.copy(pos); mesh.rotation.y = yaw; mesh.receiveShadow = true;
  scene.add(mesh); lots.push({ mesh, back, covers: LAYOUT.covers, rect: LAYOUT.lot, flat, drivewayRoute, plain: LAYOUT.plain, closeSpur: SITES[name].closeSpur });
  return S;
}
// Map additions use the same seeded geometry in the editor and in play.
function mapCrow(item,index){
  const p=new THREE.Vector3(item.x,item.y,item.z);
  const bird={index,p,phase:1,rate:23,rest:true,progress:1,bank:0,yaw:item.yaw*Math.PI/180,landed:-1};
  return {home:{x:p.x,z:p.z},birds:[bird],rng:seeded(item.seed),grounded:true,wait:4,age:0,duration:1};
}
const customRoads=[];
function tillGeometry(item){const g=furrowGeometry(item,land.surfaceY);g.computeBoundingSphere();return g;}
// no grass comes up through the World Builder's own picture of a field either
function showFields(views){fields=views;land.cover.roads(views.length?tilled:null);}
function mapModel(item){
  if(item.type==='road')return {geometry:roadGeometry(item,land.surfaceY)};
  if(item.type==='furrow')return {geometry:tillGeometry(item)};
  if(item.type==='mountainrock')return mapOutcrop(item);
  const {type,seed:sd}=item;
  if(type==='lilypad'||type==='cattail'){
    const rnd=seeded(sd*7907+13);
    if(type==='lilypad')return {parts:lilyPad(rnd,0,.014,0,.28+.32*rnd(),rnd()*Math.PI*2,
      [0x697f43,0x708342,0x526e3d,0x61763c][Math.floor(rnd()*4)],sd%4)};
    const parts=[],n=4+Math.floor(rnd()*6);
    for(let j=0;j<n;j++){
      const t=j*2.4,d=.63*Math.sqrt(j/n);
      parts.push(...cattail(rnd,d*Math.cos(t),d*Math.sin(t),(.95+.72*rnd())*(1-d*.32),j===0||rnd()<.57));
    }
    return {parts};
  }
  if(type==='crow'){
    const sets=crowParts();
    // Capture the resting pose using the same joints as the live birds.
    const targets=sets.map(parts=>({instanceMatrix:{},setMatrixAt(i,matrix){
      for(const p of parts){
        new THREE.Matrix4().compose(p.pos,p.quat,p.scale).premultiply(matrix).decompose(p.pos,p.quat,p.scale);
      }
    }}));
    drawBirds(0,[mapCrow({x:0,y:0,z:0,yaw:0,seed:sd},0)],targets);
    return {parts:sets.flat()};
  }
  if(type==='fence'){
    const posts=[], pts=item.points, cores=sharedPosts.get(item);
    for(let k=1;k<pts.length;k++){
      const [x,z]=pts[k-1],dx=pts[k][0]-x,dz=pts[k][1]-z;
      const n=item.look==='slide'?1:Math.max(1,Math.round(Math.hypot(dx,dz)/3.2)), ang=Math.atan2(-dz,dx);   // (a retractable gate is one span, however wide)
      for(let i=0;i<n || (i===n && k===pts.length-1);i++){
        const px=x+dx*i/n,pz=z+dz*i/n;
        const m=new THREE.Matrix4().makeRotationY(ang).setPosition(px,land.surfaceY(px,pz),pz);
        posts.push({i:posts.length,m,corner:i===0,wood:WOOD[(posts.length+sd)%WOOD.length],ys:[.45,.8,1.12]});
      }
    }
    const closed=pts.length>3 && pts[0].every((v,i)=>v===pts.at(-1)[i]);
    if(closed){posts.pop();posts.at(-1).loop=0;}
    else posts.at(-1).ys=[];
    if(cores)for(const i of cores)if(posts[i])posts[i].core=true;
    const defs=isSteel(item.look)?steelDefs(posts,item.look,(x,z)=>land.surfaceY(x,z)):item.look?woodDefs(posts,sd,item.look==='gate'):fencePosts(posts,3.2,!!item.rails);
    if(closed)for(const d of defs)if(d.sup)d.sup=d.sup.map(s=>s==='p'+posts.length?'p0':s);
    return {defs,parts:defsToParts(defs)};
  }
  const id=STRUCTS[type]?type:TYPES[type]?.structure;
  if(id){
    const defs=STRUCTS[id][0](seeded(sd*7907+13),item.wear,{land:0}),parts=defsToParts(defs);
    if(SITES[id])parts.push(...siteGrounds(id));
    return {defs,parts};
  }
  if(BOAT.BOATS[type]){   // show: with the gear on her deck, for the World Builder (in play each is a thing of its own)
    const {parts}=modelBuild('thing:'+type,{}),turn=new THREE.Quaternion(),B=BOAT.BOATS[type];
    return {parts,show:[...parts,...B.load.flatMap(([t,x,z,ry,up],i)=>{turn.setFromAxisAngle(UP,ry);
      return modelBuild('type:'+t,{variant:i}).parts.map(p=>({...p,pos:p.pos.clone().applyQuaternion(turn).add(new THREE.Vector3(x,B.deck(x)+up+.015,z)),quat:turn.clone().multiply(p.quat)}));})]};
  }
  return modelBuild('thing:'+type,{seed:sd});
}
// Where drawn fences meet (one snapped to another, or to one of the map's own), only the first keeps a full post there.
const sharedPosts=new WeakMap();   // fence item -> the posts it leaves to another fence
function shareFencePosts(items){
  const taken=new Map(),cell=v=>Math.floor(v),add=(x,z)=>{const k=cell(x)+','+cell(z);if(!taken.has(k))taken.set(k,[]);taken.get(k).push([x,z]);};
  const has=(x,z)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(taken.get((cell(x)+i)+','+(cell(z)+j))?.some(p=>Math.hypot(p[0]-x,p[1]-z)<.25))return true;return false;};
  for(const S of D.structures)if(S.name==='fence')for(const pc of S.pieces)if(!pc.state&&pc.ground&&pc.unit)add(pc.p.x,pc.p.z);
  const changed=[];
  const RANK={slide:0,gate:1,wood:2,barbedwire:5,chainlink:6}, rank=o=>o.look?RANK[o.look]:o.rails?3:4;   // (who keeps the full post: gates first, then the fences with the biggest)
  for(const item of [...items].sort((a,b)=>rank(a)-rank(b))){
    if(item.type!=='fence')continue;
    const at=[],pts=item.points;
    for(let k=1;k<pts.length;k++){
      const [x,z]=pts[k-1],dx=pts[k][0]-x,dz=pts[k][1]-z,n=item.look==='slide'?1:Math.max(1,Math.round(Math.hypot(dx,dz)/3.2));
      for(let i=0;i<n || (i===n && k===pts.length-1);i++)at.push([x+dx*i/n,z+dz*i/n]);
    }
    const cores=at.map((p,i)=>has(...p)?i:-1).filter(i=>i>=0);
    if(String(cores)!==String(sharedPosts.get(item)||[])){sharedPosts.set(item,cores);changed.push(item);}
    for(const p of at)add(...p);
  }
  return changed;
}
// Roads and furrowed fields drawn in the World Builder are kept clear like the highway: no grass comes up through them, and nothing the
// generated map scattered there stays. Anything put or moved there by hand does, and so do people, animals and vehicles.
const ROAD_LITTER=new Set(['deadtree','pine','boulder','fieldstone','hay']);   // (the large things that are only scenery)
function clearRoads(){
  if(!customRoads.length&&!lots.length&&!fields.length)return;
  const B=8,cells=new Map(),key=(i,j)=>i*10000+j;
  for(const r of customRoads)for(const p of r.geometry.userData.route){
    const k=key(Math.floor(p.x/B),Math.floor(p.z/B));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
  }
  const v=new THREE.Vector3(), onLot=(x,z,pad)=>lots.some(l=>{v.set(x,0,z).applyMatrix4(l.back);return l.covers(v.x,v.z,pad);});   // (nor through a motel's or diner's lot)
  const on=(x,z,gap)=>{
    if(onLot(x,z,gap-ROAD_HALF))return true;
    const i=Math.floor(x/B),j=Math.floor(z/B);
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const p of cells.get(key(i+a,j+b))||[])if(Math.hypot(p.x-x,p.z-z)<gap)return true;
    return false;
  };
  pavedAt=(x,z)=>on(x,z,ROAD_HALF+.4);
  land.cover.roads((x,z)=>pavedAt(x,z)||tilled(x,z,.15));
  for(let i=things.length-1;i>=0;i--){
    const g=things[i],u=g.userData,{x,z}=g.position;
    if(!u.grewAt||Math.hypot(u.grewAt[0]-x,u.grewAt[1]-z)>.01||u.home||(u.large&&!ROAD_LITTER.has(u.type))||!(on(x,z,ROAD_HALF+(u.large?0:Math.min(u.r,2)))||tilled(x,z,u.large?.3:Math.min(u.r,1))))continue;
    if(u.standing)releaseTree(g);
    dropMesh(g);things.splice(i,1);
  }
}
// The same driveways for the World Builder's picture of the map: one hung on each such building's view. Worked out again only when a building or a road changes.
let drives={key:'',meshes:[]};
function driveways(items,views){
  setRoadLots(items.filter(o=>SITES[o.type]).map(o=>({x:o.x,z:o.z,yaw:o.yaw*Math.PI/180,rect:SITES[o.type].LAYOUT.lot})));
  const roads=views.filter(m=>m.geometry.userData?.route),sites=items.map((o,i)=>[o,views[i]]).filter(([o])=>SITES[o.type]?.drivewayRoute);
  const key=sites.map(([o,m])=>[m.id,o.x,o.z,o.yaw]).join()+'/'+roads.map(m=>m.id);
  if(key===drives.key)return drives.meshes;
  for(const m of drives.meshes){m.removeFromParent();m.geometry.dispose();}
  drives={key,meshes:[]};
  for(const [o,view] of sites){
    const points=SITES[o.type].drivewayRoute(new THREE.Matrix4().makeRotationY(o.yaw*Math.PI/180).setPosition(o.x,0,o.z),[ROAD_PTS,...roads.map(m=>m.geometry.userData.route)]);
    if(!points)continue;
    const mesh=new THREE.Mesh(roadGeometry({points,plain:SITES[o.type].LAYOUT.plain},land.surfaceY),roadMat);
    view.updateMatrix();mesh.matrixAutoUpdate=false;mesh.matrix.copy(view.matrix).invert();   // (its points are the map's own)
    view.add(mesh);drives.meshes.push(mesh);
  }
  return drives.meshes;
}
function playMap(items){
  fields=fields.filter(m=>m.parent===scene);
  junctions([highway]);setRoadLots([]);
  if(!items.length)return;
  shareFencePosts(items);
  const oldSeed=seed;
  try{
    const birds=items.filter(o=>o.type==='crow');
    if(birds.length){
      let index=birdMeshes[0].count;
      for(const o of birds)birdGroups.push(mapCrow(o,index++));
      for(const m of birdMeshes){scene.remove(m);m.geometry.dispose();m.dispose();}
      birdMeshes.length=0;
      makeCrows(index);drawBirds(0);
    }
    D.batch(()=>{
      for(const item of items){
        const {type,x,y,z,yaw,pitch,roll}=item;
        if(type==='crow')continue;
        const source=mapModel(item),{defs,parts}=source;
        if(type==='road'){
          const geometry=source.geometry;
          const mesh=new THREE.Mesh(geometry,roadMat);mesh.receiveShadow=true;scene.add(mesh);customRoads.push(mesh);continue;
        }
        if(type==='furrow'){const mesh=new THREE.Mesh(source.geometry,furrowMat);mesh.receiveShadow=true;scene.add(mesh);fields.push(mesh);continue;}
        if(type==='fence'){
          addFence(defs,null,item.look);
          continue;
        }
        const rad=Math.PI/180, rot=new THREE.Euler(pitch*rad,yaw*rad,roll*rad,'YXZ');
        const pos=new THREE.Vector3(x,y,z);
        if(defs){
          const name=type.startsWith('farmhouse')?'farmhouse':type;
          const m=new THREE.Matrix4().makeRotationFromEuler(rot).setPosition(pos);
          if(SITES[type])setOutSite(type,defs,m,pos,item.uid);
          else addStructure(name,defs,m,pos);
        }else{
          const g=spawn(type,x,z,rot.y,{mapParts:parts??TYPES[type].build(),rx:rot.x,rz:rot.z});
          if(type==='mountainrock'){g.geometry.dispose();g.geometry=source.geometry;g.material=cragMat;}
          if(item.uid)g.userData.mapId='a'+item.uid;
          g.rotation.copy(rot);g.position.copy(pos);
          const u=g.userData;
          u.y0=y;
          if(BOAT.BOATS[type])setBoat(g,item);
          if(type==='cow')u.cow={pen:null,free:true,tx:x,tz:z,wait:2,spd:.96};
          if(type==='bear'||type==='coyote'){
            u.home={x,z};
            if(type==='coyote')coyotes.push(g);
          }
        }
      }
    });
    tieUp();
    setRoadLots(lots.map(l=>({x:l.mesh.position.x,z:l.mesh.position.z,yaw:l.mesh.rotation.y,rect:l.rect})));
    for(const l of lots){   // a driveway from the lot to the nearest road, once all the roads are down
      const points=l.drivewayRoute?.(l.flat,[ROAD_PTS,...customRoads.map(r=>r.geometry.userData.route)]);
      if(points){l.closeSpur?.(l.mesh.geometry);const mesh=new THREE.Mesh(roadGeometry({points,plain:l.plain},land.surfaceY),roadMat);mesh.receiveShadow=true;scene.add(mesh);customRoads.push(mesh);}
    }
    for(const l of lots)openLot(l.mesh,customRoads.concat(highway).map(r=>r.geometry.userData.route));
    junctions([highway,...customRoads]);
    clearRoads();
    tall.settle(makeCover({ THREE, structures: D.structures.filter((S) => S.name !== 'fence'), things, ground: (x, z) => land.surfaceY(x, z), skip: () => false, pond: () => false }));
  }finally{seed=oldSeed;}
}

// The dev menu lives in dev.js and only loads when enabled. For a release build set DEV_MENU = false;
// ?dev=0 hides it, ?dev=1 forces it on.
const DEV_MENU = true;
const devParam = new URLSearchParams(location.search).get('dev');
{
  // dev.js also holds the World Builder, which puts the game's own map (map.js) on the world, so it always loads;
  // with the dev menu off it just can't be opened.
  // To go back to the world as it was before the saved map, set SAVED_MAP = false (?map=original shows it once).
  const SAVED_MAP = true;
  const map = !SAVED_MAP || new URLSearchParams(location.search).get('map') === 'original' ? null
    : import('./map.js').then((m) => m.default).catch((e) => { console.error('map failed to load', e); return null; });
  Promise.all([import('./dev.js'), map]).then(([m, gameMap]) => m.initDev({ touch: touchStick,
    enabled: devParam === '1' || (DEV_MENU && devParam !== '0'), gameMap,
    TUNE, TUNE_DEFAULTS, D, D_TUNE, PHYS, PHYS_DEFAULTS, impactNums, st, CATS, ZONE, MAX_LVL, renderer, camera, keys, hooks, mph, groundAt,
    network:{
      activity(){
        const vehicles=cars.filter(g=>g.userData.car&&g.parent).map(({userData:u})=>[u.mapId,u.type,u.car.variant,u.car.s,u.car.dir,u.car.v,u.car.vmax]);
        return {rail:train&&!train.off?[train.pos,train.dir,train.wait]:null,vehicles};
      },
      follow({rail,vehicles},gone){
        if(train&&!train.off&&rail?.length===3&&rail.every(Number.isFinite)){
          const off=rail[0]-train.pos;
          if(Math.abs(off)>12||rail[1]!==train.dir){[train.pos,train.dir,train.wait]=rail;train.off2=0;}
          else{train.off2=off;train.wait=rail[2];}
        }
        if(!Array.isArray(vehicles)||vehicles.length>TRAFFIC.max)return;
        const ids=new Set();
        for(const [id,type,variant,s,dir,v,vmax] of vehicles){
          if(!/^car[0-9]+$/.test(id)||gone.has(id)||!TRAFFIC.mix.some(a=>a[0]===type&&a[1]===variant)||![s,dir,v,vmax].every(Number.isFinite))continue;
          ids.add(id);
          let g=cars.find(o=>o.userData.mapId===id&&o.userData.car&&o.parent);
          if(!g){g=spawn(type,0,0,0,{variant});placed.pop();g.userData.mapId=id;cars.push(g);}
          const c=g.userData.car,off=c?s-c.s:Infinity;
          if(Math.abs(off)<12&&c.dir===dir)Object.assign(c,{v,vmax,off});   // close enough: ease over to it (ease, below)
          else{g.userData.car={s,dir,v,vmax,variant};placeCar(g);}
        }
        for(let i=cars.length-1;i>=0;i--){
          const g=cars[i];if(ids.has(g.userData.mapId))continue;
          if(g.userData.car)this.remove(g);cars.splice(i,1);
        }
      },
      // a joined player's traffic drives itself between the host's reports; each report's difference is spread out, not jumped
      ease(dt){
        const f=1-Math.exp(-3*dt);
        for(const g of cars){const c=g.userData.car;if(c?.off){const d=c.off*f;c.s+=d;c.off-=d;}}
        if(train?.off2){const d=train.off2*f;train.pos+=d;train.off2-=d;}
      },
      dimensions:l=>[tbl(WIDTH,l),tbl(HEIGHT,l)],
      remove(g){const i=things.indexOf(g);if(i<0)return;knockOut(g,false);if(g.userData.standing)releaseTree(g);things.splice(i,1);dropMesh(g);},
      spawnModel(id,v,at,s){const prev=seed,n=things.length;seed=s;try{modelSpawn(id,v,at);}finally{seed=prev;}for(let i=n;i<things.length;i++)things[i].userData.mapId='d'+s+':'+(i-n);},
      modelSpot:()=>[st.p.x-Math.sin(camYaw)*14,st.p.z-Math.cos(camYaw)*14,camYaw],
      spawn(type,x,z,s){const prev=seed;seed=s;const n=things.length;try{spawnAt(type,x,z);for(let i=n;i<things.length;i++)things[i].userData.mapId='d'+s+':'+(i-n);}finally{seed=prev;}}
    },
    map: {shareFencePosts,boatY:(o)=>BOAT.BOATS[o.type]?boatY(o.type,o.x,o.z):undefined,showFields,furrowMat,structureParts:S=>S.pieces.map(pc=>({geo:SHAPES[pc.g].base,color:pc.color,pos:pc.p.clone().sub(S.origin),quat:pc.q,scale:pc.size})),pondHeight:(x,z)=>ponds.some(p=>inPond(p,x,z))?.07:-Infinity,highway,roadMat,crags,cragMat,joinRoads:roads=>junctions([highway,...roads]),scene,things,stands,birdMeshes,land,BOUNDS,mapModel,playMap,driveways,start,started:()=>started,disarm:()=>setArmed(false)},
    THREE, models: { ids: MODEL_IDS, build: modelBuild, rig: modelRig, info: modelInfo, spawn: modelSpawn, bake, objMat }, setLevel, setPixel, setLook, look: () => lookFx, resetEnvironment, resetAll, clearDebris, teleport, nearestBarn, spawnAt, SPAWNABLE, EDGE_TUNE, EDGE_DEFAULTS, showBounds,
    spots: { berries:berrySpot, bears: bearSpot, route90: routeSpot, outhouse: privySpot, lookout: lookoutSpot, north: [0, 0], south: [0, TILE], mountains: [40, PLAINS.z0 - 28], beach: [0, SHORE_Z - 12] },
    step: () => { stepOnce = true; },
    counts: () => ({ fragments: pieces.length, things: things.length, shots: shots.length, pulled: pulled.length, held: held.length }),
    get camYaw() { return camYaw; },
  })).catch((e) => {   // say so on screen: a silent failure looks like P doing nothing
    console.error('dev menu failed to load', e);
    const note = document.createElement('div');
    note.textContent = `Dev menu failed to load: ${e && e.message ? e.message : e}`;
    note.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:40;max-width:60vw;padding:6px 8px;font:11px/1.4 ui-monospace,monospace;color:#fff;background:rgba(140,30,30,.9);border-radius:4px;pointer-events:none';
    document.body.append(note);
    setTimeout(() => note.remove(), 15000);
  });
}

// test hook
window.__tor = { land, hooks, gates, setGate, addFence, mapModel, buildWorld, boats, deckAt, tilled, get fields() { return fields; }, decoys, setDecoy, cursor, specials, tall, passable, carved, giant, findHaunts, inSight, modelSpawn, modelBuild, playMap, icons, renderer, camera, chaser, setLook, setPixel, st, things, mineSpots, pieces, keys, ammo, big, shots, ponds, pulled, held, PHYS, impactNums, fireAt, setArmed, D, grow, TUNE, setLevel, resetEnvironment, resetAll, spawnAt, CATS, MASS_CAP, massToLvl, start, get H() { return H; }, get camD() { return camD; } };
