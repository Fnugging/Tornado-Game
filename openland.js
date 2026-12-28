// ---------- Open ground carved into the mountains ----------
// The storm is stopped where the grey rock begins (passable in main.js). A valley cut into the mountains in the World Builder is
// open to it as well: ground under those strokes, not too steep to cross, that joins up with ground it could already reach.
// Worked out from the map's own strokes the first time it's needed, and again after they change.
import { heightAt, hillDepth } from './world.js';

const CUTS = new Set(['valley', 'flatten', 'plateau']), SIZE = 4;   // the tools that make open ground; the grid's squares, metres
export const OPEN = { steep: 1.15, bump: 60 };   // the steepest it can cross (rise per metre); a steep patch of fewer squares than this inside the valley is crossed too

export function openLand(land, reachable) {   // reachable(x, z): where it could go anyway
  let ops = [], grid = null;
  const stamp = land.stamp, replay = land.replay;
  land.stamp = (op) => { stamp(op); ops.push(op); grid = null; };
  const revert = land.revert;
  land.revert = (log) => { revert(log); ops.length -= log.count; grid = null; };
  land.replay = (list) => { replay(list); ops = [...list]; grid = null; };
  function build() {
    const cuts = ops.filter(([tool, x, z, r]) => CUTS.has(tool) && hillDepth(x, z) > -r);
    if (!cuts.length) return grid = { nx: 0, nz: 0, x0: 0, z0: 0, on: null };
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [, x, z, r] of cuts) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); }
    x0 -= SIZE * 2; z0 -= SIZE * 2;
    const nx = Math.ceil((x1 - x0) / SIZE) + 3, nz = Math.ceil((z1 - z0) / SIZE) + 3, on = new Uint8Array(nx * nz), X = (i) => x0 + i * SIZE, Z = (j) => z0 + j * SIZE;   // 0: not cut, 1: too steep, 2: gentle, 3: open
    for (const [, x, z, r] of cuts) for (let j = Math.ceil((z - r - z0) / SIZE); Z(j) <= z + r; j++) for (let i = Math.ceil((x - r - x0) / SIZE); X(i) <= x + r; i++) if ((X(i) - x) ** 2 + (Z(j) - z) ** 2 < r * r) on[j * nx + i] = 1;
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i; if (!on[k]) continue;
      const x = X(i), z = Z(j), e = SIZE;
      if (Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e) <= OPEN.steep) on[k] = 2;
    }
    // everything joined to square k with the same mark
    const patch = (k, seen) => { const out = [k], mark = on[k]; seen[k] = 1; for (let n = 0; n < out.length; n++) for (const d of [1, -1, nx, -nx]) { const o = out[n] + d; if (!seen[o] && on[o] === mark) { seen[o] = 1; out.push(o); } } return out; };
    let seen = new Uint8Array(nx * nz);
    for (let k = 0; k < on.length; k++) if (on[k] === 1 && !seen[k]) {
      const p = patch(k, seen);
      if (p.length < OPEN.bump && !p.some((q) => [1, -1, nx, -nx].some((d) => on[q + d] === 0))) for (const q of p) on[q] = 2;   // (ringed by gentle ground: only a bump)
    }
    seen = new Uint8Array(nx * nz);
    for (let k = 0; k < on.length; k++) if (on[k] === 2 && !seen[k]) {
      const p = patch(k, seen);
      if (p.some((q) => [1, -1, nx, -nx, 0].some((d) => reachable(X((q + d) % nx), Z(Math.floor((q + d) / nx)))))) for (const q of p) on[q] = 3;
    }
    return grid = { nx, nz, x0, z0, on };
  }
  return (x, z) => {
    const g = grid ?? build(), i = Math.round((x - g.x0) / SIZE), j = Math.round((z - g.z0) / SIZE);
    return i >= 0 && j >= 0 && i < g.nx && j < g.nz && g.on[j * g.nx + i] === 3;
  };
}
