// What each terrain brush does to the ground. world.js digs with this, and the World Builder draws its tool
// pictures with it, so a picture always shows the real result.
//
// A stroke is a row of dabs. raise, lower, smooth and erode add up dab by dab. The rest shape the ground as it was
// when the stroke began: each point keeps its strongest dab, so overlapping dabs never pile up.

const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / ((b - a) || 1e-6))); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// The tools that shape the ground as the stroke found it.
export const SHAPERS = ['flatten', 'ramp', 'hill', 'plateau', 'crater', 'ridge', 'valley', 'terrace', 'roughen'];
export const SCULPT = ['raise', 'lower', 'smooth', 'erode', ...SHAPERS];

// How far each point is from the brush: a ramp's brush is the whole line from its foot to its head.
export function reachOf([tool, x, z, , , , , , dx, dz], px, pz) {
  if (tool !== 'ramp') return [Math.hypot(px - x, pz - z), 0];
  const t = Math.min(1, Math.max(0, ((px - x) * dx + (pz - z) * dz) / (dx * dx + dz * dz || 1)));
  return [Math.hypot(px - x - dx * t, pz - z - dz * t), t];
}

// How strongly a dab holds a point, 0..1.
function hold(tool, d, r, edge, s) {
  if (d >= r) return 0;
  const t = d / r;
  if (tool === 'hill') return (1 - t * t) ** (1 + edge * 1.4);                       // domed, or with a softer foot
  if (tool === 'crater') return 1 - t;
  if (tool === 'ridge' || tool === 'valley') return (1 - t) * (1 - edge) + (1 - smooth(t, 0, 1)) * edge;   // sharp, or rounded
  // a side narrower than two of the ground's 4 m cells would come out as a zigzag, and so would a tall one that's too steep
  const side = Math.min(.85, tool === 'plateau' ? Math.max(9 / r, s * 1.4 / r, edge * .7) : Math.max(9 / r, edge));
  return 1 - smooth(t, 1 - side, 1);
}

// The height a point goes to. `held` is that point's record for this stroke: [height it began at, strongest dab so far].
// Returns null where this dab changes nothing.
export function shape(op, px, pz, held) {
  const [tool, , , r, s, level, edge = 0, end = 0] = op, [d, t] = reachOf(op, px, pz), w = hold(tool, d, r, edge, s);
  if (w <= held[1]) return null;
  held[1] = w;
  const from = held[0];
  switch (tool) {
    case 'flatten': return from + (level - from) * w;
    case 'ramp': return from + (level + (end - level) * t - from) * w;
    case 'hill': return from + s * w * (.9 + .2 * noise(px * .07 + level, pz * .07));
    case 'plateau': return Math.max(from, from + (level + s - from) * w);
    case 'crater': {   // a bowl with a raised lip two thirds of the way out
      const u = 1 - w;
      return from + (u < .66 ? -s + s * 1.25 * smooth(u, .12, .66) : s * .25 * (1 - smooth(u, .66, 1)));
    }
    case 'ridge': return from + s * w * (.72 + .5 * noise(px * .06 + level, pz * .06));
    case 'valley': return from - s * Math.min(1, w * 1.25) * (.88 + .24 * noise(px * .05 + level, pz * .05));
    case 'terrace': {
      const n = from / s, i = Math.floor(n);
      return from + ((i + smooth(n - i, .62, 1)) * s - from) * w;
    }
    case 'roughen': return from + s * w * 1.3 * (noise(px * .16 + level * 3.7, pz * .16) + .5 * noise(px * .31, pz * .31 + level) - .75);
  }
  return null;
}

// One pass of weather, from the four neighbours' heights: steep ground is cut into gullies and slumps, hollows fill.
export function erode(px, pz, h, [e, w, s, n], gap, strength, f) {
  const steep = Math.min(1, Math.hypot(e - w, s - n) / (2 * gap) * 1.6), mean = (e + w + s + n) / 4;
  const gully = 1 - Math.abs(noise(px * .11, pz * .11) * 2 - 1);
  return h + f * ((mean - h) * Math.min(.5, .12 + strength * .1) - strength * .5 * steep * smooth(gully, .55, 1));
}
