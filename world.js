// ---------- The world's layout: tiles, the shape of the land, mountains, ocean ----------
// The map is made of square tiles of one zone each. The Great Plains are two tiles, one north (centred on the
// origin) and one south of it. A mountain range runs along the north side and down the whole west side, the
// ocean along the south side, and the east side is an open edge into empty space.
//
// The east side reaches EAST_EXTRA past the tiles: a strip of the same plains along the whole east edge.
//
// To add a zone to the east later: add a tile to TILES (e.g. { ix: 1, iz: 0, zone: 'farmland' }), give the zone
// a ground colour in GROUND_COLOUR and objects in main.js, and the bounds, mountains, coast and east edge follow.
// (North is -z, east is +x.)
import * as THREE from 'three';
import { SHAPERS, reachOf, shape, erode } from './sculpt.js';

export const TILE = 680, CELLS = 170, CELL = TILE / CELLS;
export const EAST_EXTRA = TILE * 0.25;   // the plains run this much further east than the tiles (25% wider)
export const TILES = [
  { ix: 0, iz: 0, zone: 'plains', name: 'north' },
  { ix: 0, iz: 1, zone: 'plains', name: 'south' },
];
const minOf = (k) => Math.min(...TILES.map((t) => t[k])), maxOf = (k) => Math.max(...TILES.map((t) => t[k]));
// the outer edges of the tiles
export const BOUNDS = {
  x0: minOf('ix') * TILE - TILE / 2, x1: maxOf('ix') * TILE + TILE / 2 + EAST_EXTRA,
  z0: minOf('iz') * TILE - TILE / 2, z1: maxOf('iz') * TILE + TILE / 2,
};
export const tileCentre = (t) => ({ x: t.ix * TILE, z: t.iz * TILE });
const tileX1 = (t) => t.ix * TILE + TILE / 2 + (t.ix === maxOf('ix') ? EAST_EXTRA : 0);   // (the east-most tiles take in the strip)
export const tileAt = (x, z) => TILES.find((t) => x >= t.ix * TILE - TILE / 2 && x <= tileX1(t) && Math.abs(z - t.iz * TILE) <= TILE / 2);

// Where the land changes, in metres from the tile edges.
export const EDGE = {
  hills: 40,      // the foothills start this far inside the west and north edges
  coast: 40,      // the waterline is this far inside the south edge
  beach: 35,      // sand from here to the waterline
  dry: 75,        // dry grass from here to the sand
  east: 55,       // the storm stops this far inside the east edge (as before)
};
export const WATER_Y = -0.6;
const HILL_X = BOUNDS.x0 + EDGE.hills, HILL_Z = BOUNDS.z0 + EDGE.hills;   // foothills start west of / north of these
export const SHORE_Z = BOUNDS.z1 - EDGE.coast;                             // the waterline
const BEACH_Z = SHORE_Z - EDGE.beach, DRY_Z = SHORE_Z - EDGE.dry;
// the flat open plains where things are placed: inside the foothills, the dry grass and the east edge
export const PLAINS = { x0: HILL_X + 15, x1: BOUNDS.x1 - EDGE.east, z0: HILL_Z + 15, z1: DRY_Z - 10 };

const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);
const hash2 = (x, z) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
// smooth value noise, 0..1
const corners = new Float64Array(8192 * 6).fill(NaN);
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  // (neighbouring spots share the same four corners, so the last ones worked out are kept)
  const k = (Math.imul(xi, 73856093) ^ Math.imul(zi, 19349663)) & 8191, at = k * 6;
  if (corners[at] !== xi || corners[at + 1] !== zi) {
    corners[at] = xi; corners[at + 1] = zi;
    corners[at + 2] = hash2(xi, zi); corners[at + 3] = hash2(xi + 1, zi); corners[at + 4] = hash2(xi, zi + 1); corners[at + 5] = hash2(xi + 1, zi + 1);
  }
  const a = corners[at + 2], b = corners[at + 3], c = corners[at + 4], d = corners[at + 5];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const ridged = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);

// How far into the mountains (x, z) is, in metres (negative out on the plains). The west and north bands meet in a
// rounded corner.
export function hillDepth(x, z) {
  const a = HILL_X - x, b = HILL_Z - z, m = Math.max(a, b), k = 0.06;
  return m + Math.log(Math.exp(k * (a - m)) + Math.exp(k * (b - m))) / k - Math.log(2) / k * smooth(-m, 0, 40);
}
// Mountains: rolling foothills, rocky slopes, peaks, then ridge after ridge further out. MTN scales them all (and
// where the rock and the snow begin follows it).
export const MTN = 0.25;
// Reserved northwest basin. Fade its perimeter into the surrounding spurs.
export function mountainDensity(x,z) {
  return smooth(Math.hypot(x-HILL_X,z-HILL_Z),148,229);
}
// The valley in that corner is open ground right up to the foot of the peaks round it, rock or not (the storm can
// go anywhere in here): its outline, clockwise from the west side of the plains.
const VALLEY = [[-398, -180], [-440, -235], [-490, -262], [-560, -285], [-605, -300], [-618, -345], [-588, -378], [-582, -430],
  [-568, -480], [-592, -540], [-606, -590], [-608, -645], [-560, -662], [-515, -640], [-478, -608], [-445, -575], [-418, -545],
  [-410, -505], [-385, -478], [-330, -458], [-250, -446], [-205, -425], [-180, -396], [-180, -180]];
export function inValley(x, z) {
  if (x > -180 || z > -180 || x < -618 || z < -662) return false;
  let inside = false;
  for (let i = 0, j = VALLEY.length - 1; i < VALLEY.length; j = i++) {
    const [ax, az] = VALLEY[i], [bx, bz] = VALLEY[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
function mountain(s, x, z) {
  if (s <= 0) return 0;
  return MTN * mountainFull(s, x, z);
}
// Profile of the north ridge viewed from the plains. A broad ledge breaks
// the climb on the left and the longer eastern shoulder drops in stages.
const northRidge=[[-170,0],[-94,48],[-46,46],[4,56],[49,85],[88,126],
  [119,103],[172,81],[219,77],[280,59],[340,49],[411,0]];
function northRelief(x,z,peak){
  if(x<=-170 || x>=411 || z>=-412 || z<=-705)return 0;
  let i=1;
  while(x>northRidge[i][0])i++;
  const [a,h]=northRidge[i-1],[b,k]=northRidge[i];
  const profile=h+(k-h)*(x-a)/(b-a);
  const axis=-521+16*Math.sin(x/47)+14*(noise(x/59,3)-.5);
  const relief=1-Math.abs(z-axis)/(z>axis?112:160);
  return Math.max(0,relief)*profile*(.92+.16*peak+.09*(noise(x/26,z/24)-.5))
    *smooth(-z,412,442)*(1-smooth(-z,654,705));
}
function mountainFull(s, x, z) {
  const along = x - z;   // runs along the range, round the north-west corner
  // the foothills rise into the range
  const rise = smooth(s, 6, 170);
  // along the range: big massifs with high saddles between them, each its own height
  const massif = 0.3 + 0.7 * smooth(noise(along / 230, 4.1) * 0.75 + noise(along / 90, 9.7) * 0.25, 0.18, 0.82);
  // valleys running down out of the range between the spurs, deepest where they open onto the plains
  const sp = Math.abs(Math.sin(along / 75 + (noise(along / 260, s / 170) - 0.5) * 5));
  const spur = 1 - (1 - sp ** 0.8) * 0.6 * (1 - smooth(s, 160, 320));
  // sharp summits and the ridgelines between them
  const peak = ridged(x / 130 + 3, z / 130 - 2) ** 3 * 0.8 + ridged(x / 45, z / 45) ** 2 * 0.2;
  const roll = (noise(x / 38, z / 38) - 0.5) * 3 * smooth(s, 0, 30);
  const body = 140 * rise * massif * spur;
  const summits = 300 * peak * massif * spur * smooth(s, 50, 210);
  const far = 70 * Math.sin(s / 95 + noise(x / 300, z / 300) * 3) ** 2 * smooth(s, 300, 480);   // ranges beyond
  // Broken escarpments follow the spurs. Their fronts rise in a few
  // metres and their backs recede slowly, leaving shelves between them.
  let cliffs=0;
  if(s>106){
    const line=s+27*(noise(along/86,3.7)-.5)+9*(noise(along/27,8)-.5);
    const rough=ridged(along/53,s/134);
    for(let k=0;k<4;k++){
      const depth=line-[131,196,307,481][k];
      const spur=smooth(noise(along/75,14+k*2.7),.46,.81);
      cliffs+=spur*(28+53*rough)*smooth(depth,0,7+k*1.6)*(1-smooth(depth,14,68+k*15));
    }
    cliffs*=smooth(s,106,130)*mountainDensity(x,z);
  }
  // Two low stretches of skyline. Taper the new shoulders above the tree
  // line so the forest, railway cuts and the northwest basin stay intact.
  let uplift=0;
  if(s>119 && s<395){
    const dx=x+528,dz=z-149;
    const west=Math.hypot(dx/126,(dz+.42*dx)/167);

    const ridge=Math.max(0,1-west)**1.14*316;
    uplift=ridge*(.84+.33*peak+.15*sp)*smooth(s,119,169)*(1-smooth(s,348,395));
  }
  const base=body+summits+roll+far+cliffs+uplift;
  const crest=northRelief(x,z,peak)/MTN;
  return base+Math.max(0,crest-base)*.96;
}
// The sea floor: sand down to the waterline, a shallow shelf, then deep water.
function sea(z) {
  const d = z - BEACH_Z;
  if (d <= 0) return 0;
  if (d < EDGE.beach) return WATER_Y * (d / EDGE.beach) ** 1.3;
  if (d < EDGE.beach + 75) return WATER_Y - (d - EDGE.beach) * 0.03;
  return Math.max(-30, WATER_Y - 2.25 - (d - EDGE.beach - 75) * 0.12);
}
// Ground height anywhere in the world, before the railway cutting is dug.
function landHeight(x, z) {
  const s = hillDepth(x, z);
  let h = sea(z);
  if (s > 0) {
    // where the range meets the sea it ends in a rocky headland and sea cliffs
    const end = SHORE_Z + 40 + (noise(x / 50, 3) - 0.5) * 60;
    h += mountain(s, x, z) * (1 - smooth(z, end - 25, end + 15));
  }
  return h;
}

// ---------- The railway ----------
// One track down the west side of the plains, 6 squares in from where the foothills start. It comes out of a tunnel
// in the northern range, runs south the length of the map, bends west short of the coast and goes into a tunnel in
// the western range. Through the foothills it runs in a cutting dug out of the hill, so it stays level.
const RAIL_X = HILL_X + 6 * CELL;              // the straight run south
const RAIL_TURN_Z = SHORE_Z - 175, RAIL_R = 40; // where it bends west, and how sharply
const RAIL_CX = RAIL_X - RAIL_R, RAIL_WEST_Z = RAIL_TURN_Z + RAIL_R;   // the bend's centre (x), and the run west (z)
const PORTAL_H = 9;                             // a tunnel goes in where the hill has risen this high
const CUT_FLAT = 3.4, CUT_SLOPE = 1.3;          // the cutting: half its flat floor, and how steep its sides are
const PORTAL_DEPTH = 8;                         // the stone tunnel mouth reaches this far into the hill (railway.js)
const CUT_IN = PORTAL_DEPTH - 1;                // the cutting goes on under it, so the hill never falls in front of the arch
let RAIL_N = -Infinity, RAIL_S = -Infinity;     // the two tunnel mouths: z of the north one, x of the west one
for (let z = HILL_Z; z > HILL_Z - 400; z -= 0.5) if (landHeight(RAIL_X, z) >= PORTAL_H) { RAIL_N = z; break; }
for (let x = RAIL_CX; x > HILL_X - 400; x -= 0.5) if (landHeight(x, RAIL_WEST_Z) >= PORTAL_H) { RAIL_S = x; break; }
// The line wanders: straight out of each tunnel, then winding gently east and back across the plains on the way south
// (never west of the straight line, so it stays off the foothills), straight again into the bend.
function meander(z) {
  const w = smooth(z, HILL_Z + 20, HILL_Z + 110) * (1 - smooth(z, RAIL_TURN_Z - 150, RAIL_TURN_Z - 30));
  return w * Math.max(0, 16 + 11 * Math.sin(z / 110 + 0.9) + 6 * Math.sin(z / 47 + 2.1));
}
// The middle of the track, a point every RAIL_STEP metres from the north tunnel mouth (s = 0) to the west one
// (s = RAIL_LEN), each with the way the line runs there.
const RAIL_STEP = 0.5, RAIL_PTS = [];
let RAIL_LEN = 0;
{
  const raw = [];
  for (let z = RAIL_N; z < RAIL_TURN_Z; z += 0.25) raw.push([RAIL_X + meander(z), z]);
  const n = Math.ceil(RAIL_R * Math.PI / 2 / 0.25);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI / 2; raw.push([RAIL_CX + Math.cos(a) * RAIL_R, RAIL_TURN_Z + Math.sin(a) * RAIL_R]); }
  for (let x = RAIL_CX; x >= RAIL_S - 1e-6; x -= 0.25) raw.push([x, RAIL_WEST_Z]);
  // spaced evenly along the line
  let s = 0, next = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i) s += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
    while (s >= next && i) {
      const [x0, z0] = raw[i - 1], [x1, z1] = raw[i], seg = Math.hypot(x1 - x0, z1 - z0) || 1, f = 1 - (s - next) / seg;
      RAIL_PTS.push({ x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, dx: (x1 - x0) / seg, dz: (z1 - z0) / seg, s: next });
      next += RAIL_STEP;
    }
    if (!i) { RAIL_PTS.push({ x: raw[0][0], z: raw[0][1], dx: 0, dz: 1, s: 0 }); next = RAIL_STEP; }
  }
  RAIL_LEN = RAIL_PTS[RAIL_PTS.length - 1].s;
}
export const RAIL = { depth: PORTAL_DEPTH, x: RAIL_X, north: RAIL_N, west: RAIL_S, westZ: RAIL_WEST_Z, len: RAIL_LEN };
// the middle of the track at s metres along it (past either end, straight on into the tunnel), and the way it runs
export function railAt(s, out = {}) {
  const last = RAIL_PTS.length - 1;
  if (s <= 0 || s >= RAIL_LEN) {
    const P = s <= 0 ? RAIL_PTS[0] : RAIL_PTS[last], k = s <= 0 ? s : s - RAIL_LEN;
    out.x = P.x + P.dx * k; out.z = P.z + P.dz * k; out.dx = P.dx; out.dz = P.dz;
    return out;
  }
  const i = Math.min(last - 1, Math.floor(s / RAIL_STEP)), f = (s - RAIL_PTS[i].s) / RAIL_STEP, a = RAIL_PTS[i], b = RAIL_PTS[i + 1];
  out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f;
  const dx = a.dx + (b.dx - a.dx) * f, dz = a.dz + (b.dz - a.dz) * f, l = Math.hypot(dx, dz) || 1;
  out.dx = dx / l; out.dz = dz / l;
  return out;
}
// points along the track every `step` metres, from the north tunnel to the west one
export function railPath(step = 1) {
  const pts = [];
  for (let s = 0; s <= RAIL_LEN; s += step) pts.push(railAt(s));
  return pts;
}
// How far (x, z) is from the middle of the track, between the two tunnel mouths and a little way into each (for the
// cutting); Infinity past that, or more than RAIL_FAR metres off. Found from the nearby points in an 8 m grid.
const RAIL_FAR = 32, RG = 8, railGrid = new Map();
const RAIL_BOX = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
for (let s = -CUT_IN; s <= RAIL_LEN + CUT_IN; s += RAIL_STEP) {
  const p = railAt(s), key = Math.floor(p.x / RG) * 4096 + Math.floor(p.z / RG);
  if (!railGrid.has(key)) railGrid.set(key, []);
  railGrid.get(key).push(p.x, p.z);
  RAIL_BOX.x0 = Math.min(RAIL_BOX.x0, p.x); RAIL_BOX.x1 = Math.max(RAIL_BOX.x1, p.x);
  RAIL_BOX.z0 = Math.min(RAIL_BOX.z0, p.z); RAIL_BOX.z1 = Math.max(RAIL_BOX.z1, p.z);
}
// (the points round each square, gathered the first time it's asked about, in the order the grid gives them)
const railNearby = new Map();
function railPoints(cx, cz) {
  const key = cx * 4096 + cz;
  let near = railNearby.get(key);
  if (near === undefined) {
    const r = Math.ceil(RAIL_FAR / RG), all = [];
    for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) { const pts = railGrid.get(i * 4096 + j); if (pts) for (const v of pts) all.push(v); }
    railNearby.set(key, near = all.length ? Float64Array.from(all) : null);
  }
  return near;
}
export function railDist(x, z) {
  if (x < RAIL_BOX.x0 - RAIL_FAR || x > RAIL_BOX.x1 + RAIL_FAR || z < RAIL_BOX.z0 - RAIL_FAR || z > RAIL_BOX.z1 + RAIL_FAR) return Infinity;
  const pts = railPoints(Math.floor(x / RG), Math.floor(z / RG));
  if (!pts) return Infinity;
  let best = RAIL_FAR * RAIL_FAR;
  for (let k = 0; k < pts.length; k += 2) { const d = (pts[k] - x) ** 2 + (pts[k + 1] - z) ** 2; if (d < best) best = d; }
  return best < RAIL_FAR * RAIL_FAR ? Math.sqrt(best) : Infinity;
}
// Ground height anywhere in the world (with the cuttings dug where the railway and the road run into the hills).
let editedHeight=null;
export function heightAt(x,z){return editedHeight?.(x,z)??baseHeight(x,z);}
function baseHeight(x, z) {
  const h = landHeight(x, z);
  if (h <= 0) return h;
  let out = h;
  const d = railDist(x, z);
  if (d < CUT_FLAT + h / CUT_SLOPE) out = Math.min(out, Math.max(0, d - CUT_FLAT) * CUT_SLOPE);
  const e = roadCutDist(x, z);
  if (e < ROAD_CUT_FLAT + h / CUT_SLOPE) out = Math.min(out, Math.max(0, e - ROAD_CUT_FLAT) * CUT_SLOPE);
  return out;
}
const _g = { x: 0, z: 0 };
// downhill slope (rise per metre) at (x, z)
export function slopeAt(x, z, out = _g) {
  out.x = (heightAt(x + 1, z) - heightAt(x - 1, z)) / 2;
  out.z = (heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
  return out;
}
// Where the foothills turn to grey rock (the land is coloured rock where it is steeper or higher than these, judged at
// full mountain size). rockAt is how close (x, z) is to that, as a fraction: under 1 it's grass, 1 or more it's rock.
// It reads the slope over 4 m, as the land's triangles do.
export const ROCK_STEEP = 0.75, ROCK_H = 55;
// The first stretch of the foothills is always open grass: rock there would need to be several times steeper, easing
// to the full rule from ROCK_NEAR to ROCK_FAR metres in, so the rock face starts well back from the plains everywhere.
const ROCK_NEAR = 90, ROCK_FAR = 130, ROCK_EASE = 0.2;
const rockEase = (s) => ROCK_EASE + (1 - ROCK_EASE) * smooth(s, ROCK_NEAR, ROCK_FAR);
function rockRaw(x, z) {
  if (hillDepth(x, z) <= 0) return 0;
  const h = heightAt(x, z) / MTN;
  const gx = (heightAt(x + 2, z) - heightAt(x - 2, z)) / 4, gz = (heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
  return Math.max(h / ROCK_H, Math.hypot(gx, gz) / MTN / ROCK_STEEP) * rockEase(hillDepth(x, z));
}
// Thin rock: a strip of rock with open grass both sides of it within THIN metres (along x, z or a diagonal) is
// grass too, so no narrow ridge fences the storm into a corridor. The cuttings by the railway and the road keep
// their rock walls. Worked out once, on a THIN_CELL grid over the foothills, the first time it's asked.
const THIN = 14, THIN_CELL = 3, THIN_BOX = { x0: HILL_X - 260, x1: BOUNDS.x1, z0: HILL_Z - 260, z1: SHORE_Z + 60 };
let thinMask = null, thinNx = 0, thinNz = 0;
function buildThinMask() {
  const B = THIN_BOX, S = THIN_CELL;
  thinNx = Math.ceil((B.x1 - B.x0) / S); thinNz = Math.ceil((B.z1 - B.z0) / S);
  const n = thinNx * thinNz, kind = new Uint8Array(n);   // 0 open (plains or grass), 1 rock, 2 too far in (never cleared)
  for (let j = 0; j < thinNz; j++) for (let i = 0; i < thinNx; i++) {
    const x = B.x0 + (i + 0.5) * S, z = B.z0 + (j + 0.5) * S, s = hillDepth(x, z);
    kind[j * thinNx + i] = s <= 0 ? 0 : s > 250 ? 2 : rockRaw(x, z) >= 1 ? 1 : 0;
  }
  thinMask = new Uint8Array(n);
  const K = Math.round(THIN / S), dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const open = (i, j) => i >= 0 && j >= 0 && i < thinNx && j < thinNz && kind[j * thinNx + i] === 0;
  // a few rounds: once a strip's edges are grass, what's left of it may be thin too (a wide rock face never is)
  for (let round = 0; round < 12; round++) {
    const now = [];
    for (let j = 0; j < thinNz; j++) for (let i = 0; i < thinNx; i++) {
      if (kind[j * thinNx + i] !== 1) continue;
      const x = B.x0 + (i + 0.5) * S, z = B.z0 + (j + 0.5) * S;
      if (railDist(x, z) < 25 || roadCutDist(x, z) < 25) continue;
      for (const [di, dj] of dirs) {
        let a = false, b = false;
        for (let k = 1; k <= K && !a; k++) a = open(i + di * k, j + dj * k);
        for (let k = 1; k <= K && !b; k++) b = open(i - di * k, j - dj * k);
        if (a && b) { now.push(j * thinNx + i); break; }
      }
    }
    if (!now.length) break;
    for (const c of now) { thinMask[c] = 1; kind[c] = 0; }
  }
}
function thinRock(x, z) {
  if (x < THIN_BOX.x0 || x >= THIN_BOX.x1 || z < THIN_BOX.z0 || z >= THIN_BOX.z1) return false;
  if (!thinMask) buildThinMask();
  const i = Math.floor((x - THIN_BOX.x0) / THIN_CELL), j = Math.floor((z - THIN_BOX.z0) / THIN_CELL);
  return thinMask[j * thinNx + i] === 1;
}
export function rockAt(x, z) {
  const r = rockRaw(x, z);
  return r >= 0.8 && thinRock(x, z) ? 0.8 : r;   // (cleared thin rock reads as steep grass)
}
export const isSea = (x, z) => baseHeight(x, z) < WATER_Y;
export const seaDepth = (x, z) => Math.max(0, WATER_Y - baseHeight(x, z));

// ---------- The road: one old two-lane highway across the zone (roads.js builds it) ----------
// It comes in off the east edge, swings south through the middle of the plains and runs out west into the foothills,
// crossing the railway on the way. A curve through these points (x, z), smoothed, sampled every ROAD_STEP metres.
export const ROAD_HALF = 3.6;   // half the width of the blacktop
// Its west end runs straight into the foothills in a cutting and goes into a tunnel where the hill has risen
// ROAD_PORTAL_H (the stone mouth is built in roads.js).
const ROAD_Z = 614, ROAD_PORTAL_H = 13;
let ROAD_IN = -360;
for (let x = -330; x > HILL_X - 300; x -= 0.5) if (landHeight(x, ROAD_Z) >= ROAD_PORTAL_H) { ROAD_IN = x; break; }
const ROAD_CTRL = [[EAST_EXTRA + 360, 50], [EAST_EXTRA + 270, 55], [360, 60], [291, 70], [257, 104], [243, 154], [227, 214], [197, 264], [126, 290], [46, 304], [-24, 344],
  [-75, 404], [-85, 454], [-62, 514], [-75, 564], [-115, 598], [-175, 614], [-260, 616], [-320, ROAD_Z], [ROAD_IN, ROAD_Z]];
const ROAD_STEP = 1.5, ROAD_SMOOTH = 30;   // metres between points; how far either side each point is averaged over
export const ROAD_PTS = (() => {
  // evenly spaced points along a polyline of [x, z]
  const resample = (line) => {
    const pts = [{ x: line[0][0], z: line[0][1], s: 0 }];
    let s = 0, next = ROAD_STEP;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az);
      while (s + l >= next) { const f = (next - s) / l; pts.push({ x: ax + (bx - ax) * f, z: az + (bz - az) * f, s: next }); next += ROAD_STEP; }
      s += l;
    }
    return pts;
  };
  // Catmull-Rom through the points, finely
  const fine = [], P = ROAD_CTRL, n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.02) {
      const t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      fine.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  fine.push(P[n - 1]);
  // then smoothed: each point moved to the average of those up to ROAD_SMOOTH metres either side, a few times over,
  // so the bends ease in and out instead of kinking (the two ends stay put)
  let line = resample(fine).map((p) => [p.x, p.z]);
  const w = Math.round(ROAD_SMOOTH / ROAD_STEP);
  for (let pass = 0; pass < 4; pass++) {
    const src = line.map((p) => [...p]);
    for (let i = 1; i < line.length - 1; i++) {
      const k = Math.min(w, i, line.length - 1 - i);
      let sx = 0, sz = 0;
      for (let j = -k; j <= k; j++) { sx += src[i + j][0]; sz += src[i + j][1]; }
      line[i] = [sx / (2 * k + 1), sz / (2 * k + 1)];
    }
  }
  const pts = resample(line);
  pts.forEach((p, i) => {   // the way along the road at each point
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    p.dx = (b.x - a.x) / l; p.dz = (b.z - a.z) / l;
  });
  return pts;
})();
// The nearest point of the road to (x, z) and how far it is (Infinity if more than ROAD_FAR off), from an 8 m grid.
const ROAD_FAR = 40, RDG = 8, roadGrid = new Map();
ROAD_PTS.forEach((p, i) => {
  const key = Math.floor(p.x / RDG) * 4096 + Math.floor(p.z / RDG);
  if (!roadGrid.has(key)) roadGrid.set(key, []);
  roadGrid.get(key).push(i);
});
// (the points round each square are gathered the first time it's asked about, in the order the grid gives them)
const roadNearby = new Map();
export function roadNear(x, z) {
  const cx = Math.floor(x / RDG), cz = Math.floor(z / RDG), key = cx * 4096 + cz;
  let ids = roadNearby.get(key);
  if (ids === undefined) {
    const r = Math.ceil(ROAD_FAR / RDG), all = [];
    for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) { const some = roadGrid.get(i * 4096 + j); if (some) all.push(...some); }
    roadNearby.set(key, ids = all.length ? all : null);
  }
  let best = ROAD_FAR * ROAD_FAR, bi = -1;
  if (ids) for (const k of ids) { const p = ROAD_PTS[k], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = k; } }
  return bi < 0 ? { d: Infinity, p: null } : { d: Math.sqrt(best), p: ROAD_PTS[bi] };
}
export const roadDist = (x, z) => roadNear(x, z).d;
// The tunnel mouth at the road's west end, facing out of the hill, and the cutting dug for the road on the way in
// (going on under the mouth, as the railway's does). roadCutDist: how far (x, z) is from the road there, else Infinity.
const ROAD_END = ROAD_PTS[ROAD_PTS.length - 1];
export const ROAD_TUNNEL = { x: ROAD_END.x, z: ROAD_END.z, fx: -ROAD_END.dx, fz: -ROAD_END.dz, depth: PORTAL_DEPTH };
const ROAD_CUT_FLAT = ROAD_HALF + 2.2, ROAD_CUT = [];
for (const p of ROAD_PTS) if (landHeight(p.x, p.z) > 0) ROAD_CUT.push(p.x, p.z);
for (let k = ROAD_STEP; k <= CUT_IN; k += ROAD_STEP) ROAD_CUT.push(ROAD_END.x + ROAD_END.dx * k, ROAD_END.z + ROAD_END.dz * k);
const RCB = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
for (let i = 0; i < ROAD_CUT.length; i += 2) {
  RCB.x0 = Math.min(RCB.x0, ROAD_CUT[i]); RCB.x1 = Math.max(RCB.x1, ROAD_CUT[i]);
  RCB.z0 = Math.min(RCB.z0, ROAD_CUT[i + 1]); RCB.z1 = Math.max(RCB.z1, ROAD_CUT[i + 1]);
}
function roadCutDist(x, z) {
  const m = 40;
  if (x < RCB.x0 - m || x > RCB.x1 + m || z < RCB.z0 - m || z > RCB.z1 + m) return Infinity;
  let best = Infinity;
  for (let i = 0; i < ROAD_CUT.length; i += 2) { const d = (ROAD_CUT[i] - x) ** 2 + (ROAD_CUT[i + 1] - z) ** 2; if (d < best) best = d; }
  return Math.sqrt(best);
}

// ---------- Colours ----------
const C = (hex) => new THREE.Color(hex);
const GRASS = [0xc9a85a, 0xc6a456, 0xcdac5e, 0xc3a253, 0xc9a85a];
// The prairie: golden grass, dirt patches and greener draws. (A road draws its own dirt shoulder: roads.js.)
// Per-face material codes for the detail masks in look.js. The base
// colours are also used by the classic renderer and remain unchanged.
let plainsKind = 0, landKind = 0; // 0 dirt, 1 prairie, 2 dry grass, 3 sand, 4 hill grass, 5 stone, 6 snow
function plainsColour(x, z, tile) {
  plainsKind = 0;
  const cx = Math.floor((x + TILE / 2) / CELL), cz = Math.floor((z + TILE / 2) / CELL);
  const big = hash2(Math.floor(cx / 3), Math.floor(cz / 3)), small = hash2(cx, cz);
  plainsKind = 1;   // (dirt patches and draws too: the enhanced look paints its own)
  if ((big < 0.07 && small < 0.6) || small < 0.025) return small < 0.3 ? 0x9a7850 : 0xa58458;   // dirt patch
  if (big > 0.9 && small < 0.6) return 0xbaa556;                                                // greener draw
  return GRASS[Math.floor(small * GRASS.length)];
}
const GROUND_COLOUR = { plains: plainsColour };
// the prairie's palette, for the enhanced look's own painting of it (look.js)
export const PRAIRIE = { dryZ: DRY_Z, beachZ: BEACH_Z, grass: GRASS, dirt: [0x9a7850, 0xa58458], green: 0xbaa556 };
const _c = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();
// colour of the land at a triangle's centre, from what's there: prairie, foothills, rock, snow, dry grass, sand
function landColour(x, z, h, steep, tile) {
  const s = hillDepth(x, z), n = hash2(Math.floor(x / 4), Math.floor(z / 4));
  landKind = 0;
  if (h < WATER_Y - 0.05) { landKind=3; return _c.setHex(n < 0.5 ? 0x9a8a62 : 0x8e7e58); } // sea floor
  if (s > 0) {
    h /= MTN; steep /= MTN;   // (judged as if full size)
    // snow: a gently wandering snowline; just above it snow only lies on the flatter faces, the steep rock shows
    // through, and higher up it covers everything but the sheerest cliffs
    const line = 135 + (noise(x / 170, z / 170) - 0.5) * 40, above = h - line;
    if (above > 0 && steep < 0.45 + above / 30 && steep < 2.4) { landKind=6; return _c.setHex(steep < 0.5 ? 0xf2f2ee : 0xe2e6ea); }
    landKind=4;
    return _c.setHex(GRASS[0]); // the mesh colours wooded slopes at shared corners
  }
  // sand: drifting between two tones on a soft noise (never cell by cell, which left a sawtooth of light and dark
  // triangles), darkening smoothly to wet sand as it nears the water
  const drift = smooth(noise(x / 22, z / 22), 0.3, 0.7);
  if (z > BEACH_Z) { landKind=3; return _c.setHex(0xe2cfa0).lerp(_c2.setHex(0xd8c493), drift).lerp(_c2.setHex(0xb8a47a), 1 - smooth(h, WATER_Y + 0.05, WATER_Y + 0.5)); }
  const base = _c.setHex(tile ? GROUND_COLOUR[tile.zone](x, z, tile) : GRASS[0]);
  if (z > DRY_Z) { landKind=2; return base.lerp(_c2.setHex(0xdcc79a).lerp(_c3.setHex(0xd4bc88), drift), smooth(z, DRY_Z, BEACH_Z) * 0.85); } // dry grass to the sand
  landKind = plainsKind;
  return base;
}

// The ground's own colour at a spot, for the groove the storm digs in it.
export function dugColour(x, z, out) {
  const h = heightAt(x, z);
  return out.copy(hillDepth(x, z) > 0 && h / MTN < 115 ? woodlandColour(x, z, h) : landColour(x, z, h, .3, tileAt(x, z)));
}

// Shared, continuous samples on both sides of the tile edges. Avoid
// selecting a random grass or dirt colour for an entire four-metre cell.
const WOOD=[0xa09a58,0x8a8a4e,0x8e8452,0x84784a].map((h)=>new THREE.Color(h));   // dry and mossy grass, low down then high up
function woodlandColour(x,z,h,s=hillDepth(x,z)){
  const warp=noise(x/31,z/31)-.5;
  const shade=noise((x+9*warp)/19,(z-7*warp)/23)*.68+noise(x/8,z/11)*.32;
  const moss=smooth(shade,.28,.78);
  const high=smooth(h/MTN+warp*5,9,20);
  _c.copy(WOOD[0]).lerp(WOOD[1],moss);
  _c2.copy(WOOD[2]).lerp(WOOD[3],moss);
  _c.lerp(_c2,high);
  return s>=47 ? _c : _c.lerp(_c2.setHex(GRASS[0]),1-smooth(s,0,47));
}

// The fractional part of kind 4 carries a continuous forest-edge blend.
// A half unit keeps the entire range inside the forest shader branch.
const FOREST_BLEND=.5;
// Keep the grass/rock boundary continuous across all grid and tile edges.
// The lower half of the material range measures woodland cover, the
// upper half measures exposed stone. Both are interpolated across faces.
export function stoneColour(x,z,out=new THREE.Color()){
  const tone=noise(x/62,z/62)*.73+noise(x/17,z/17)*.27;
  return out.setHex(0x685e57).lerp(_c3.setHex(0x998874),smooth(tone,.14,.83));
}
function hillside(x,z,h) {
  const depth=hillDepth(x,z), slope=slopeAt(x,z);
  const normal=new THREE.Vector3(-slope.x,1,-slope.z).normalize();
  const exposure=depth<36 ? 0 : depth>260 ? 1 :
    smooth(rockAt(x,z)+.23*(noise(x/13,z/13)-.5),.48,1.4);
  const colour=woodlandColour(x,z,h).clone();
  const stone=stoneColour(x,z,_c2);
  const exposed=exposure*(.2+.8*mountainDensity(x,z));
  colour.lerp(stone,exposed);
  const kind=4+FOREST_BLEND*(smooth(depth,3,37)+exposed);
  return {colour,kind,normal};
}

function gridMesh(xs, zs, colourAt, material, surfaces) {
  const nx = xs.length, nz = zs.length, hs = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hs[j * nx + i] = heightAt(xs[i], zs[j]);
  const surface={xs,zs,hs};surfaces.push(surface);
  const tris = (nx - 1) * (nz - 1) * 2, pos = new Float32Array(tris * 9), col = new Float32Array(tris * 9), kind = new Float32Array(tris * 3);
  let o = 0;
  const samples=new Array(nx*nz), hillVertices=[];
  const put = (i, j) => { pos[o] = xs[i]; pos[o + 1] = hs[j * nx + i]; pos[o + 2] = zs[j]; o += 3; };
  const tri = (a, b, cc) => {
    const s = o;
    put(...a); put(...b); put(...cc);
    const cx = (pos[s] + pos[s + 3] + pos[s + 6]) / 3, cy = (pos[s + 1] + pos[s + 4] + pos[s + 7]) / 3, cz = (pos[s + 2] + pos[s + 5] + pos[s + 8]) / 3;
    const span = Math.max(Math.abs(pos[s] - pos[s + 3]), Math.abs(pos[s] - pos[s + 6]), Math.abs(pos[s + 2] - pos[s + 5]), Math.abs(pos[s + 2] - pos[s + 8]), 0.1);
    const steep = (Math.max(pos[s + 1], pos[s + 4], pos[s + 7]) - Math.min(pos[s + 1], pos[s + 4], pos[s + 7])) / span;
    const c = colourAt(cx, cz, cy, steep);
    for (let k=0;k<3;k++){
      const v=s+3*k;
      let shade=c;
      kind[v/3]=landKind;
      if(landKind===4){
        const [i,j]=k===0?a:k===1?b:cc;
        const index=i+j*nx;
        const sample=samples[index]??=hillside(xs[i],zs[j],hs[index]);
        shade=sample.colour;
        kind[v/3]=sample.kind;
        hillVertices.push(v/3,index);
      }
      col[v]=shade.r; col[v+1]=shade.g; col[v+2]=shade.b;
    }
  };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    // the same diagonal as three's PlaneGeometry, so the tiles look as they always did
    tri([i, j], [i, j + 1], [i + 1, j]);
    tri([i, j + 1], [i + 1, j + 1], [i + 1, j]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('landKind', new THREE.BufferAttribute(kind, 1));
  geo.computeVertexNormals();
  // Share the light direction across the two triangles of each woodland
  // cell, including cells bordering a different mesh. Keep cliffs faceted.
  const normal=geo.attributes.normal;
  const face=new THREE.Vector3();
  for(let i=0;i<hillVertices.length;i+=2){
    const v=hillVertices[i],sample=samples[hillVertices[i+1]];
    face.fromBufferAttribute(normal,v);
    const n=sample.kind<=4.74 ? sample.normal : face.lerp(sample.normal,1-.64*smooth(sample.kind,4.74,5)).normalize();
    normal.setXYZ(v,n.x,n.y,n.z);
  }
  geo.computeBoundingSphere();
  surface.geo=geo;return new THREE.Mesh(geo, material);
}
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-6; v += step) out.push(v); return out; };
// rows reaching out from an edge: 4 m apart as far as the storm can go up the valleys (FINE), then wider and wider
// further out (to about 1 km)
const FINE = 260;
function outward(edge, dir) {
  const out = [edge];
  for (let d = 0, step = CELL; d < 1060; step *= d > FINE ? 1.035 : 1) { d += step; out.push(edge + dir * d); }
  return out;
}

// Use the same haze on the ridge meshes and the outcrops standing on them.
export function mountainFog(sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
      // At either tile boundary use the same fog as the plain and its
      // props. Rounded distance outside both edges avoids a corner seam.
      vec2 beyond = max(vec2(${BOUNDS.x0.toFixed(1)}, ${BOUNDS.z0.toFixed(1)}) - vDrift, vec2(0.));
      float alpine = smoothstep(35., 245., length(beyond));
      float fogFactor = smoothstep(fogNear * (1. + .6 * alpine),
                                   fogFar * (1. + 1.6 * alpine), vFogDepth) * (1. - .04 * alpine);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
    #endif`);
}

// ---------- Building it ----------
export function buildLand(scene) {
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Small scenery follows the visible triangles even on the coarser
  // distant mesh. Use the same diagonal and vertex heights as gridMesh.
  const surfaces=[];
  function interval(axis,v){
    let a=0,b=axis.length-1;
    while(b-a>1){
      const mid=(a+b)>>1;
      if(axis[mid]<=v)a=mid;else b=mid;
    }
    return a;
  }
  function surfaceY(x,z,raw=false){
    for(const {xs,zs,hs} of surfaces){
      if(x<xs[0]||x>xs[xs.length-1]||z<zs[0]||z>zs[zs.length-1])continue;
      const i=interval(xs,x), j=interval(zs,z), n=xs.length, k=i+j*n;
      const u=(x-xs[i])/(xs[i+1]-xs[i]), v=(z-zs[j])/(zs[j+1]-zs[j]);
      return u+v<=1 ? hs[k]*(1-u-v)+hs[k+1]*u+hs[k+n]*v :
        hs[k+n+1]*(u+v-1)+hs[k+1]*(1-v)+hs[k+n]*(1-u);
    }
    return raw?baseHeight(x,z):heightAt(x,z);
  }
  // Every point of a terrain triangle is at least as high as its lowest
  // corner. Bound the full footprint, including coarse distant cells.
  function surfaceFloor(x,z,rx,rz){
    let low=Infinity;
    for(const {xs,zs,hs} of surfaces){
      if(x+rx<xs[0]||x-rx>xs[xs.length-1]||z+rz<zs[0]||z-rz>zs[zs.length-1])continue;
      const i0=interval(xs,x-rx),i1=interval(xs,x+rx)+1;
      const j0=interval(zs,z-rz),j1=interval(zs,z+rz)+1;
      for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++)low=Math.min(low,hs[i+xs.length*j]);
    }
    return Number.isFinite(low)?low:surfaceY(x,z);
  }
  const tiles = [];
  for (const t of TILES) {
    const { x, z } = tileCentre(t);
    const m = gridMesh(range(x - TILE / 2, tileX1(t), CELL), range(z - TILE / 2, z + TILE / 2, CELL),
      (cx, cz, h, steep) => landColour(cx, cz, h, steep, t), groundMat,surfaces);
    m.receiveShadow = true;
    scene.add(m);
    tiles.push(m);
  }
  // the mountain range: a band north of the tiles and a band west of them, meeting at the north-west corner,
  // with the same vertices as the tiles along their edges so there's no seam
  // Clip just the ground over each drift. The lined floor remains part of the
  // scenery when the storm breaks the rails and sleepers loose.
  const driftBounds=[new THREE.Vector4(),new THREE.Vector4()];
  function setDrifts(sites){
    driftBounds.forEach((rect,i)=>{
      const m=sites[i];
      if(!m){rect.set(0,0,0,0);return;}
      const sx=Math.abs(Math.sin(m.ry)),sz=Math.abs(Math.cos(m.ry));
      rect.set(m.x-1.24*sx,m.z-1.24*sz,sx*2.74+sz*1.01,sz*2.74+sx*1.01);
    });
  }
  const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  rockMat.onBeforeCompile = (sh) => {
    sh.uniforms.uDrift={value:driftBounds};
    sh.vertexShader='varying vec2 vDrift;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vDrift=position.xz;');
    sh.fragmentShader='varying vec2 vDrift; uniform vec4 uDrift[2];\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      for(int i=0;i<2;i++) {
        if(all(lessThan(abs(vDrift-uDrift[i].xy),uDrift[i].zw))) discard;
      }`);

    mountainFog(sh);
  };
  const colour = (cx, cz, h, steep) => landColour(cx, cz, h, steep, tileAt(cx, cz));
  const north = outward(BOUNDS.z0, -1).reverse(), west = outward(BOUNDS.x0, -1).reverse();
  const along = range(BOUNDS.x0, BOUNDS.x1, CELL);
  const down = [...north.slice(0, -1), ...range(BOUNDS.z0, BOUNDS.z1, CELL), ...range(BOUNDS.z1 + 8, BOUNDS.z1 + 200, 8)];
  const ranges=[gridMesh(along, north, colour, rockMat,surfaces), gridMesh(west, down, colour, rockMat,surfaces)];
  for (const m of ranges) { m.receiveShadow = true; scene.add(m); }
  // the east edge: the land just stops, a cut face of earth dropping away into nothing
  {
    const zs = range(north[0], BOUNDS.z1 + 200, CELL * 2), x = BOUNDS.x1, pos = [], col = [];
    const top = (z) => Math.max(heightAt(x, z), z > SHORE_Z ? WATER_Y : -Infinity);
    for (let j = 0; j < zs.length - 1; j++) {
      const z0 = zs[j], z1 = zs[j + 1], a = top(z0), b = top(z1), bot = -60;
      pos.push(x, a, z0, x, bot, z0, x, b, z1, x, b, z1, x, bot, z0, x, bot, z1);
      const sea = z0 > SHORE_Z + 2;
      for (const y of [a, bot, b, b, bot, bot]) { _c.setHex(sea ? 0x1e3a48 : 0x4a3a2a).lerp(_c2.setHex(0x000000), Math.min(1, Math.max(0, -y / 40))); col.push(_c.r, _c.g, _c.b); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  }
  const ocean = buildOcean(scene);
  // Undo for brush strokes. Between begin() and end() everything a stroke is about to change is kept first, once each, so
  // revert() can put just that back: replaying every stroke on a big map takes seconds. Anything new that a stroke changes
  // has to be kept too. (The World Builder falls back on replay when it has no log for a stroke.)
  let log=null;
  function keep(owner,key,undo){   // undo(): notes how it is now, and returns what puts it back
    if(!log)return;
    let seen=log.seen.get(owner);if(!seen)log.seen.set(owner,seen=new Set());
    if(seen.has(key))return;
    seen.add(key);log.undo.push(undo());
  }
  const keepIn=(map,k)=>keep(map,k,()=>{const had=map.has(k),v=map.get(k);return()=>{had?map.set(k,v):map.delete(k)}});
  const keepSpot=(s,k)=>keep(s,k,()=>{const y=s.hs[k],w=s.wet.get(k);return()=>{s.hs[k]=y;w===undefined?s.wet.delete(k):s.wet.set(k,w)}});
  // The paint in 64-wide squares, as many as a brush touches.
  const TILE_PX=64;
  function keepPaint(data,left,right,top,bottom,texture,whole){
    if(!log)return;
    for(let v=Math.floor(top/TILE_PX);v*TILE_PX<bottom;v++)for(let u=Math.floor(left/TILE_PX);u*TILE_PX<right;u++)keep(data,u+v*mw,()=>{
      const rows=[];for(let j=0;j<TILE_PX;j++){const at=((v*TILE_PX+j)*mw+u*TILE_PX)*4;rows.push([at,data.slice(at,at+TILE_PX*4)]);}
      return()=>{for(const [at,row] of rows){data.set(row,at);if(!whole())texture.addUpdateRange(at,TILE_PX*4);}texture.needsUpdate=true;};
    });
  }
  function begin(){
    log={count:0,era:api.era,shaping,undo:[],seen:new Map(),spots:[]};
    for(const part of [api.stockCuts,api.ponds])if(part)log.undo.push(part.mark());
  }
  function end(){const done=log;log=null;return done?.count?done:null;}
  function revert(done){   // only ever the newest stroke still on the ground
    for(let i=done.undo.length-1;i>=0;i--)done.undo[i]();
    shaping=done.shaping;api.painted++;
    api.cover?.moved(done.spots);
    flush();
  }
  // Edit the existing triangle grid, including shared edge vertices on adjacent tiles.
  // Only touched triangles need new normals or a copy of their original paint.
  // A filtered RGBA weight map, independent of the ground triangulation.
  // Two samples per metre, origin (-1000,-1000). Only touched rows are uploaded.
  const emptyPaint=new THREE.DataTexture(new Uint8Array(4),1,1);emptyPaint.needsUpdate=true;
  const hills={value:emptyPaint};let hillMask=null,hillFull=false;
  const weights={value:emptyPaint},mw=3072,mh=4096;
  let mask=null,fullUpload=false;
  // The spots a run of 'hills' dabs has covered. Dabs overlap a lot, and a spot's colour takes a while to work out,
  // so each is coloured once, before the ground next changes shape (its colour goes by its height).
  let bare=null;const uncoloured=[];
  function colourHills(){
    for(const at of uncoloured){
      const u=(at%mw+.5)/2-1000,v=(Math.floor(at/mw)+.5)/2-1000,c=woodlandColour(u,v,surfaceY(u,v,true),47),k=at*4;
      hillMask[k]=Math.round(c.r*255);hillMask[k+1]=Math.round(c.g*255);hillMask[k+2]=Math.round(c.b*255);
      bare[at]=0;
    }
    uncoloured.length=0;
  }
  function paintWeights(tool,x,z,r,edge){
    if(!mask){
      if(tool==='restore')return;
      mask=new Uint8Array(mw*mh*4);
      const tex=weights.value=new THREE.DataTexture(mask,mw,mh);fullUpload=true;tex.onUpdate=()=>{fullUpload=false};
      tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
    }
    if(tool==='hills'&&!hillMask){
      hillMask=new Uint8Array(mw*mh*4);bare=new Uint8Array(mw*mh);
      const tex=hills.value=new THREE.DataTexture(hillMask,mw,mh);
      tex.magFilter=tex.minFilter=THREE.LinearFilter;hillFull=true;
      tex.onUpdate=()=>{hillFull=false;};
    }
    const channel=['plains','grass','rock','snow'].indexOf(tool);
    const cx=(x+1000)*2,cz=(z+1000)*2,R=2*r;
    const left=Math.max(0,Math.floor(cx-R)),right=Math.min(mw,Math.ceil(cx+R));
    const top=Math.max(0,Math.floor(cz-R)),bottom=Math.min(mh,cz+R);
    keepPaint(mask,left,right,top,bottom,weights.value,()=>fullUpload);
    if(hillMask)keepPaint(hillMask,left,right,top,bottom,hills.value,()=>hillFull);
    for(let j=top;j<bottom;j++){
      for(let i=left;i<right;i++){
        const d=Math.hypot(i+.5-cx,j+.5-cz)/R;
        if(d>=1)continue;
        const alpha=edge>0?1-smooth(d,1-edge,1):1;
        const k=(i+j*mw)*4;
        if(hillMask){
          if(tool==='hills'&&!bare[k/4]){bare[k/4]=1;uncoloured.push(k/4);}
          hillMask[k+3]=Math.round(hillMask[k+3]*(1-alpha)+(tool==='hills'?255*alpha:0));
        }
        for(let q=0;q<4;q++)mask[k+q]=Math.round(mask[k+q]*(1-alpha)+(q===channel?255*alpha:0));
      }
      if(hillMask&&!hillFull)hills.value.addUpdateRange((j*mw+left)*4,(right-left)*4);
      if(!fullUpload)weights.value.addUpdateRange((j*mw+left)*4,(right-left)*4);
    }
    if(!later||surfaces.some(s=>s.wet?.size))colourHills();   // (painting live, or a lake's edge is about to be lifted)
    if(hillMask)hills.value.needsUpdate=true;
    weights.value.needsUpdate=true;
  }
  const palette={
    plains:[1,0xc9a85a],grass:[4.36,0x859452],hills:[4.5,0x958f53],rock:[5,0x897b70],snow:[6,0xe7eaef]
  };
  const water=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({
    vertexColors:true,side:THREE.DoubleSide   // (matte, like the ground: it's painted dirt; lakes and streams are drawn by api.ponds)
  }));
  water.visible=false;water.receiveShadow=true;scene.add(water);
  const changed=new Set();
  const key=(x,z)=>Math.floor(x/CELL)*10000+Math.floor(z/CELL);
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),tone=new THREE.Color();
  let later=null;
  function writeCell(s,i,j,paint,stroke){
    const {xs,zs,hs,geo}=s,n=xs.length,k=j*n+i,first=6*(j*(n-1)+i);
    const {position:p,normal,color,landKind}=geo.attributes;
    if(!s.before.has(first)){
      s.before.set(first,[normal.array.slice(first*3,first*3+18),color.array.slice(first*3,first*3+18),landKind.array.slice(first,first+6)]);
    }
    if(log)keep(s.before,first,()=>{
      const was=[[p,3],[normal,3],[color,3],[landKind,1]].map(([at,n])=>[at,first*n,at.array.slice(first*n,first*n+6*n)]);
      return()=>{for(const [at,from,v] of was){at.array.set(v,from);at.needsUpdate=true;}s.dirty=true;};
    });
    if(later&&!palette[paint]){   // replaying a whole map: each cell takes its final shape once, at the end
      if(paint==='restore'){const [,col,kinds]=s.before.get(first);color.array.set(col,first*3);landKind.array.set(kinds,first);}
      if(!later.has(s))later.set(s,new Set());
      later.get(s).add(k);return;
    }
    const ids=[k,k+n,k+1,k+n,k+n+1,k+1];
    const [norm,col,kinds]=s.before.get(first);
    const raised=ids.some(id=>hs[id]!==s.base[id]);
    if(raised)for(let u=Math.floor(xs[i]/CELL);u*CELL<xs[i+1]-1e-6;u++)for(let v=Math.floor(zs[j]/CELL);v*CELL<zs[j+1]-1e-6;v++){const id=u*10000+v;if(changed.has(id))continue;changed.add(id);log?.undo.push(()=>changed.delete(id));}   // (every square it covers: the far mountains' cells are bigger than one)
    for(let q=0;q<6;q++)p.setY(first+q,hs[ids[q]]);
    for(const t of [first,first+3]){
      if(raised){
        a.fromBufferAttribute(p,t);b.fromBufferAttribute(p,t+1);c.fromBufferAttribute(p,t+2);
        b.sub(a).cross(c.sub(a)).normalize();
        for(let q=t;q<t+3;q++)normal.setXYZ(q,b.x,b.y,b.z);
      }else normal.array.set(norm,first*3);
      if(paint==='restore'){
        color.array.set(col,first*3);landKind.array.set(kinds,first);
      }else if(palette[paint]){
        const [kind,hex]=palette[paint], [x,z,r,edge]=stroke;
        const cx=(p.getX(t)+p.getX(t+1)+p.getX(t+2))/3,cz=(p.getZ(t)+p.getZ(t+1)+p.getZ(t+2))/3;
        const jitter=hash2(Math.floor(cx*3),Math.floor(cz*3));
        const mix=edge?1-smooth(Math.hypot(cx-x,cz-z)/r,1-edge,1):1;
        if(paint==='plains')tone.setHex(plainsColour(cx,cz));
        else if(paint==='snow')tone.setHex(normal.getY(t)>.86?0xf2f2ee:0xdce3ec).multiplyScalar(.94+.06*jitter);
        else tone.setHex(hex).multiplyScalar(.91+.16*jitter);
        for(let q=t;q<t+3;q++){
          const v=new THREE.Color().fromBufferAttribute(color,q).lerp(tone,mix);
          color.setXYZ(q,v.r,v.g,v.b);if(jitter<mix)landKind.setX(q,paint==='plains'?plainsKind:kind);
        }
      }
    }
    for(const attr of [p,normal,color,landKind]){
      attr.needsUpdate=true;
    }
    s.dirty=true;
  }
  // A finer signed distance field keeps round banks and worn trail edges independent of terrain resolution.
  const detail=new Map();
  const address=(i,j)=>i*10000+j;
  // The ground as the current stroke of a shaping tool found it. Its dabs share a tool and a number.
  let shaping=null;
  function stamp(op){
    let [tool,x,z,r,strength,level,edge=.88,tint=0x425951,fx=0,fz=0]=op;
    api.painted++;
    if(log)log.count++;
    if(uncoloured.length&&!palette[tool])colourHills();
    const shaper=SHAPERS.includes(tool),brush=r;
    if(!shaper)shaping=null;
    else if(tool==='ramp'||shaping?.tool!==tool||shaping.level!==level)shaping={tool,level,held:new Map()};
    if(tool==='ramp'){x+=fx/2;z+=fz/2;r+=Math.hypot(fx,fz)/2;}   // (from here on, the circle round all of it)
    log?.spots.push([x,z,r]);
    api.cover?.stamp([tool,x,z,r,strength,tint]);
    if(tool==='tufts'||tool==='tallgrass'||tool==='mow')return;
    if(api.useMask&&(palette[tool]||tool==='restore'))paintWeights(tool,x,z,r,tool==='restore'?0:edge);
    const fill=!!palette[tool]||tool==='dirt'||tool==='erase';
    if(fill){
      api.stockCuts?.cut(x,z,r);
      api.ponds?.stamp('restore',x,z,r,level,tint,0,0,false);
    }
    const stream=tool==='stream';if(stream)tool='lake';
    if(api.ponds&&(tool==='lake'||tool==='restore'))api.ponds.stamp(tool,x,z,r,level,tint,fx,fz,stream);
    if(!(api.ponds&&tool==='lake')&&['lake','dirt','restore','grass','hills','plains','rock','snow'].includes(tool)&&
       (detail.size||tool==='lake'||tool==='dirt')){
      for(let j=Math.floor(z-r-2);j<=z+r+2;j++)for(let i=Math.floor(x-r-2);i<=x+r+2;i++){
        const id=address(i,j),old=detail.get(id),d=r-Math.hypot(i-x,j-z);
        if(d< -2&&tool!=='dirt')continue;
        if(tool==='restore'||!['lake','dirt'].includes(tool)){
          if(d>=0&&(tool==='restore'||old?.tool==='dirt')){keepIn(detail,id);detail.delete(id);}
          continue;
        }
        if(tool==='dirt'&&old?.tool==='lake'&&old.d>0)continue;
        if(old&&old.tool!==tool&&d<0)continue;
        const depth=tool==='dirt'?d+(hash2(i,j)-.5)*(1+edge*3):d;
        const cross=Math.abs((i-x)*fz-(j-z)*fx),rut=Math.max(0,1-Math.abs(cross-Math.min(1.35,r*.44))/.8);
        if(!old||old.tool!==tool||depth>=old.d||!old.rut&&rut>0)keepIn(detail,id),detail.set(id,{tool,d:old?.tool===tool?Math.max(old.d,depth):depth,level,tint,rut});
      }
    }
    if(fill){
      // Lift only submerged vertices. The outer band supports the new shoreline.
      for(const s of surfaces){
        if(!s.wet?.size)continue;
        const {xs,zs,hs,wet}=s,n=xs.length;
        const touched=new Set();
        for(let j=interval(zs,z-r-5);j<=interval(zs,z+r+5)+1;j++)for(let i=interval(xs,x-r-5);i<=interval(xs,x+r+5)+1;i++){
          const k=i+j*n,y=wet.get(k),d=Math.hypot(xs[i]-x,zs[j]-z);
          if(y===undefined||d>r+5)continue;
          keepSpot(s,k);
          const rise=Math.min(1,Math.max(0,(r-d-1)/4));
          hs[k]=Math.max(hs[k],y-.015+rise*(tool==='erase'?Math.max(.015,s.base[k]-y+.015):.38));
          if(d<r-1)wet.delete(k);
          for(const u of [i-1,i])for(const v of [j-1,j])if(u>=0&&u<n-1&&v>=0&&v<zs.length-1)touched.add(u+v*n);
        }
        for(const k of touched)writeCell(s,k%n,Math.floor(k/n),null);
      }
      if(tool==='erase'||api.useMask&&palette[tool])return;
    }
    // A lake's bank wanders a metre or two either side of the brush's circle, and one ground cell spans the gap between
    // two heights: so the bed only drops where every corner of its cells is well under water, and the ground stands
    // level with the water for a cell beyond the bank. Otherwise the hole shows past the water's edge.
    const span=(a,i)=>Math.max(a[i]-(a[i-1]??a[i]),(a[i+1]??a[i])-a[i]);
    const reach=(s,i,j)=>Math.hypot(span(s.xs,i),span(s.zs,j));
    const radius=tool==='lake'?r+12:tool==='restore'?r+8:r;
    const smoothValues=[];

    for(const s of surfaces){
      const {xs,zs,hs}=s,n=xs.length;
      if(x+radius<xs[0]||x-radius>xs.at(-1)||z+radius<zs[0]||z-radius>zs.at(-1))continue;
      if(!s.base){s.base=hs.slice();s.before=new Map();s.wet=new Map();}
      const i0=interval(xs,x-radius),i1=interval(xs,x+radius),j0=interval(zs,z-radius),j1=interval(zs,z+radius);
      const sculpt=shaper||['raise','lower','lake','restore','smooth','erode'].includes(tool);
      if(sculpt)for(let j=j0;j<=j1+1;j++)for(let i=i0;i<=i1+1;i++){
        const k=i+j*n,d=Math.hypot(xs[i]-x,zs[j]-z);
        if(d>=radius)continue;
        keepSpot(s,k);
        if(shaper){
          if(reachOf(op,xs[i],zs[j])[0]>=brush)continue;
          let mine=shaping.held.get(s);if(!mine)shaping.held.set(s,mine=new Map());
          if(log&&shaping===log.shaping)keep(mine,k,()=>{const was=mine.get(k)?.slice();return()=>{was?mine.set(k,was):mine.delete(k)}});   // (carrying on from the stroke before)
          let held=mine.get(k);if(!held)mine.set(k,held=[hs[k],0]);
          const y=shape(op,xs[i],zs[j],held),wet=s.wet.get(k);
          if(y===null)continue;
          hs[k]=Math.max(hs[k]>=wet-.1?hs[k]:-100,Math.min(800,y));   // (a lake's bank can't be dug out from under it)
          if(hs[k]>=wet)s.wet.delete(k);
          continue;
        }
        const f=edge?1-smooth(d/r,1-edge,1):1;
        if(tool==='erode'){
          const near=[[4,0],[-4,0],[0,4],[0,-4]].map(([dx,dz])=>surfaceY(xs[i]+dx,zs[j]+dz,true));
          smoothValues.push([s,k,erode(xs[i],zs[j],hs[k],near,4,strength,f),i,j]);continue;
        }
        if(tool==='smooth'){
          let sum=0;
          for(const [dx,dz] of [[4,0],[-4,0],[0,4],[0,-4]])sum+=surfaceY(xs[i]+dx,zs[j]+dz,true);
          smoothValues.push([s,k,hs[k]+(sum/4-hs[k])*f*Math.min(.85,strength*.5),i,j]);continue;
        }
        if(tool==='restore'){
          if(d<r){hs[k]=s.base[k];s.wet.delete(k);}
          else if(s.wet.has(k)&&d<r+reach(s,i,j)+2)hs[k]=Math.max(hs[k],s.wet.get(k)-.04);
        }
        else if(tool==='lake'){
          const plane=level;
          const cell=reach(s,i,j),deep=r-cell-2;
          if(d<deep)hs[k]=Math.min(s.wet.has(k)?hs[k]:Infinity,plane-.09-strength*(1-smooth(d/deep,.24,1)));
          else if(d>=r+4+cell||d>=r+5&&s.wet.has(k))continue;
          else if(d>=r+5)hs[k]=Math.max(hs[k],plane-.04);   // (further out, only fill hollows)
          else{   // what an earlier dab only filled round its edge still has to go under when the brush reaches it
            const y=plane-(d<r-2?.09:.04);
            hs[k]=s.wet.has(k)?Math.min(hs[k],y):y;
          }
          s.wet.set(k,Math.min(plane,s.wet.get(k)??Infinity));
        }else{
          const held=tool==='lower'&&hs[k]>=s.wet.get(k)-.1;   // the ground that holds up a lake's bank can't be dug out from under it
          hs[k]=Math.max(held?hs[k]:-100,Math.min(800,hs[k]+(tool==='raise'?1:-1)*strength*f));
          if(hs[k]>=s.wet.get(k))s.wet.delete(k);
        }
      }
      for(let j=Math.max(0,j0-1);j<=Math.min(zs.length-2,j1+1);j++)
        for(let i=Math.max(0,i0-1);i<=Math.min(n-2,i1+1);i++){
          const inside=Math.hypot((xs[i]+xs[i+1])/2-x,(zs[j]+zs[j+1])/2-z)<=r;
          if(sculpt||inside)writeCell(s,i,j,inside?tool:null,[x,z,r,edge]);
        }
    }
    for(const [s,k,y] of smoothValues)s.hs[k]=s.hs[k]>=s.wet.get(k)-.1?Math.max(s.hs[k],y):y;
    for(const [s,k,y,i,j] of smoothValues)for(const u of [i-1,i])for(const v of [j-1,j])
      if(u>=0&&u<s.xs.length-1&&v>=0&&v<s.zs.length-1)writeCell(s,u,v,null);
  }
  function flush(live=false){   // live: mid-stroke, when the water's plants can wait
    api.stockCuts?.flush();api.ponds?.flush(live);
    const pos=[],col=[];
    for(const s of surfaces){
      if(!s.base)continue;
      if(s.dirty){
        // Allow for sculpting without scanning every vertex on each pointer move.
        s.geo.boundingSphere.radius=Math.max(s.geo.boundingSphere.radius,3000);
        s.dirty=false;
      }
    }
    // Clip each metre triangle at the zero contour. Mud runs up the bank.
    const sample=(i,j,p)=>{
      const v=detail.get(address(i,j)),h=surfaceY(i,j,true);
      const d=v?.tool===p.tool?v.d:-2;
      const lake=p.tool==='lake', y=v?.tool===p.tool?v.level:p.level;
      const c=new THREE.Color();
      if(lake){
        if(d>=0)c.setHex(0x868356).lerp(deep.setHex(v?.tint??p.tint),Math.min(1,d*.55));
        else c.setHex(0x594b37).lerp(deep.setHex(0xa68a5a),Math.min(1,-d));
      }else c.setHex(hash2(i,j)<.2?0x95754e:0xae8b5e).multiplyScalar((.8+.36*hash2(j,i))*(1-.28*(v?.rut||0)));
      return [i,lake&&d>=0?Math.max(y,h)+.035:h+.04,j,d+(lake?1.25:0),c];
    };
    for(const [id,p] of detail){
      if(p.d< -1.99&&p.tool!=='dirt')continue;
      const i=Math.round(id/10000),j=id-i*10000;
      const A=sample(i,j,p),B=sample(i,j+1,p),C=sample(i+1,j,p),D=sample(i+1,j+1,p);
      for(const tri of [[A,B,C],[B,D,C]]){
        const poly=[];
        for(let k=0;k<3;k++){
          const a=tri[k],b=tri[(k+1)%3];
          if(a[3]>=0)poly.push(a);
          if((a[3]>=0)!==(b[3]>=0)){
            const t=a[3]/(a[3]-b[3]);
            poly.push([0,1,2].map(q=>a[q]+(b[q]-a[q])*t).concat([0,a[4].clone().lerp(b[4],t)]));
          }
        }
        for(let k=2;k<poly.length;k++)for(const [x,y,z,_,c] of [poly[0],poly[k-1],poly[k]]){
          pos.push(x,y,z);col.push(c.r,c.g,c.b);
        }
      }
    }
    water.visible=!!pos.length;
    water.geometry.dispose();water.geometry=new THREE.BufferGeometry();
    if(pos.length){
      water.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      water.geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      water.geometry.computeVertexNormals();
    }
    editedHeight=changed.size?(x,z)=>changed.has(key(x,z))?surfaceY(x,z,true):undefined:null;
    api.cover?.flush();
  }
  const deep=new THREE.Color(0x285769);
  function lakeY(x,z){
    if(api.ponds)return api.ponds.level(x,z);
    if(!detail.size)return -Infinity;
    const p=detail.get(address(Math.round(x),Math.round(z)));
    return p?.tool==='lake'&&p.d>=0&&p.level>=surfaceY(x,z,true)?p.level:-Infinity;
  }
  function replay(stamps){
    api.painted++;api.era++;log=null;
    if(hillMask){hillMask.fill(0);hillFull=true;hills.value.clearUpdateRanges();hills.value.needsUpdate=true;}
    if(mask){mask.fill(0);fullUpload=true;weights.value.clearUpdateRanges();weights.value.needsUpdate=true;}
    api.cover?.reset();
    api.stockCuts?.reset();api.ponds?.reset();detail.clear();
    for(const s of surfaces)if(s.base){
      s.hs.set(s.base);
      const width=s.xs.length-1;
      for(const first of s.before.keys())writeCell(s,first/6%width,Math.floor(first/6/width),'restore');
      s.wet.clear();s.before.clear();
    }
    changed.clear();shaping=null;
    later=new Map();
    try{for(const op of stamps)stamp(op);}
    finally{
      colourHills();
      const cells=later;later=null;
      for(const [s,ks] of cells)for(const k of ks)writeCell(s,k%s.xs.length,Math.floor(k/s.xs.length),null);
    }
    flush();
  }

  weights.hills=hills;
  // era: goes up with every replay, which makes the logs from before it useless.
  // painted: goes up with every brush mark. eachDirt: every square metre of painted dirt (tracks and bare patches), for the maps
  const eachDirt=f=>{for(const [id,p] of detail)if(p.tool==='dirt'&&p.d>0){const j=((id+5000)%10000+10000)%10000-5000;f((id-j)/10000,j);}};
  const api={ painted:0,era:0,begin,end,revert,keep,keepIn,eachDirt,weights,hillSample:(x,z)=>woodlandColour(x,z,0,47).getHexString(),stamp,flush,replay,lakeY,tiles, ranges, ocean, setDrifts, surfaceY, surfaceFloor, mats: [groundMat, rockMat] };return api;
}

// ---------- Ocean: low-poly waves, foam along the shore, out to the horizon ----------
export const waterClock = { value: 0 };
function buildOcean(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = waterClock;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDepth;\nuniform float uTime;\nvarying float vFoam;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        float amp = 0.03 + 0.3 * smoothstep(0.2, 6.0, aDepth);   // calm at the shore, rolling further out
        transformed.y += amp * (sin(wp.x * 0.11 + uTime * 1.3) * cos(wp.z * 0.13 + uTime * 0.9) + 0.6 * sin((wp.x + wp.z) * 0.07 - uTime * 1.1));
        transformed.y -= 3.0 * smoothstep(-0.02, -0.15, aDepth);   // under the sand: kept well below it
        // foam: a thin line at the waterline, and the odd line of it rolling in over the shallows
        float shore = 1.0 - smoothstep(0.03, 0.22, abs(aDepth - 0.05));
        float roll = smoothstep(0.95, 1.0, sin(aDepth * 4.0 + uTime * 1.6)) * (1.0 - smoothstep(0.4, 1.0, aDepth));
        vFoam = max(shore, roll * 0.7);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFoam;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.9), clamp(vFoam, 0.0, 1.0));');
  };
  const near = (x0, x1, z0, z1, step) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)).toNonIndexed();
    g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, WATER_Y, (z0 + z1) / 2);
    const p = g.attributes.position, depth = new Float32Array(p.count), col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const d = WATER_Y - heightAt(p.getX(i), p.getZ(i));
      depth[i] = d;
      // turquoise over the sand, darker blue-green further out
      _c.setHex(0x6c9c98).lerp(_c2.setHex(0x3f7a88), smooth(d, 0.3, 3)).lerp(_c2.setHex(0x2c5a72), smooth(d, 3, 14));
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    }
    // flat shading per triangle: give each triangle its middle colour
    for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) {
      const a = (col[i * 3 + k] + col[i * 3 + 3 + k] + col[i * 3 + 6 + k]) / 3;
      col[i * 3 + k] = col[i * 3 + 3 + k] = col[i * 3 + 6 + k] = a;
    }
    g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = new THREE.Mesh(near(-1400, BOUNDS.x1, BEACH_Z + 10, SHORE_Z + 420, 6), mat);
  m.receiveShadow = true;
  scene.add(m);
  // beyond: one flat sheet to the horizon, a little lower so the wave troughs never dip under it
  const farMat = new THREE.MeshLambertMaterial({ color: 0x2c5a72 });
  const far = new THREE.Group();
  for (const [x0, x1, z0, z1] of [[-4000, BOUNDS.x1, SHORE_Z + 420, 5000], [-4000, -1400, SHORE_Z + 120, SHORE_Z + 420]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, WATER_Y - 0.6, (z0 + z1) / 2);
    far.add(new THREE.Mesh(g, farMat));
  }
  scene.add(far);
  return m;
}
