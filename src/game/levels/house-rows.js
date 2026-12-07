// Moved from js/levels/house-rows.js by tools/migrate/to-modules.mjs.
import { insideRooms, rectAnd, turnedCorners } from '../helpers.js';
import { CONFIG } from '../config.js';
import { late } from '../late.js';
// ============================================================================
// House rows: a town's houses laid along its places and streets (pass 433 for Aurel; shared from pass 460, Confetti Key)
// ============================================================================
// HOUSE_ROWS(solid, o) gives a level's layout code three tools over its floors (`solid`: { outline | rect, turn, y }):
//   lineOf(pts, side, depth, lots, eaves, extra)   houses fronting a polyline, `depth` m deep on its `side` (1 right of
//                                                  a to b, -1 left), cut into lots (cycled); each lot offers a few tries
//                                                  (a step in from its ends, a shallower depth)
//   around(pts, c, depth, lots, eaves, extra)      the same round a closed outline `pts` (its first point repeated at
//                                                  the end), each side's houses on the side away from c
//   fit(list, keep)                                keeps each lot's first try that stands on no floor, faces one, and
//                                                  meets no kept house (as Corvel's, pass 264/309); its `y` the lowest
//                                                  floor it faces less a hair
// o.ridge: which way the roofs run ('x' along the line, as Aurel's; 'z' gable to the street). o.each(k, i): extra fields
// for lot k of side i (Aurel's domes). Level code runs in every simulation a test builds: a level bakes the result
// (tools/bake-houses.cjs) and runs this only to rebake.
const HOUSE_ROWS = (solid, o = {}) => {
  const ridge = o.ridge || 'x', each = o.each || (() => ({}));
  const box4 = H => turnedCorners(H.rect, H.turn || 0);
  // (load cost: no allocation; every house is tested against its neighbours) two turned boxes are apart when one of
  // their eight sides separates them (to within 5 cm: L, in the units of a side's normal, its length)
  const sep = (P, A, B) => { for (let i = 0; i < 4; i++) {
    const p = P[i], q = P[(i + 1) & 3], ax = q[1] - p[1], az = p[0] - q[0], L = Math.hypot(ax, az) * 0.05;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < 4; k++) { const u = A[k][0] * ax + A[k][1] * az, v = B[k][0] * ax + B[k][1] * az;
      if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    if (a1 <= b0 + L || b1 <= a0 + L) return true; } return false; };
  const apart = (A, B) => sep(A, A, B) || sep(B, A, B);
  const pb = P => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, x1, z0, z1]; };
  // Kept houses by a coarse grid of cells (load cost: a house is tested only against the kept houses in its cells).
  const CELL = 24, grid = new Map(), cellsOf = B => { const out = []; for (let i = Math.floor(B[0] / CELL); i <= Math.floor(B[1] / CELL); i++) for (let j = Math.floor(B[2] / CELL); j <= Math.floor(B[3] / CELL); j++) out.push(i * 1000 + j); return out; };
  const keepQ = (Q, QB) => { for (const c of cellsOf(QB)) { if (!grid.has(c)) grid.set(c, []); grid.get(c).push([Q, QB]); } };
  const clash = (Q, QB) => { for (const c of cellsOf(QB)) for (const [K, KB] of grid.get(c) || []) if (KB[0] <= QB[1] && KB[1] >= QB[0] && KB[2] <= QB[3] && KB[3] >= QB[2] && !apart(K, Q)) return true; return false; };
  const bounds = solid.map(R => R.outline ? pb(R.outline) : R.turn ? pb(turnedCorners(R.rect, R.turn)) : R.rect);
  const fit = (list, keep = []) => {
    for (const K of keep) { const Q = box4(K); keepQ(Q, pb(Q)); }
    return list.flatMap(H0 => {
      for (const H of H0.tries || [H0]) {
        const Q = box4(H), [cx, cz] = [(H.rect[0] + H.rect[1]) / 2, (H.rect[2] + H.rect[3]) / 2];
        const pts = [...Q.map(([x, z]) => [x + (cx - x) * 0.04, z + (cz - z) * 0.04]), ...Q.map(([x, z], i) => [(x + Q[(i + 1) % 4][0]) / 2 * 0.96 + cx * 0.04, (z + Q[(i + 1) % 4][1]) / 2 * 0.96 + cz * 0.04]), [cx, cz]];
        const f = CONFIG.houses.face, grown = [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f];
        const faces = solid.filter((R, i) => rectAnd(bounds[i], grown));
        if (!faces.length) continue;
        const P = pb(pts), QB = pb(Q), e = 1e-6, meets = (b, B) => b[0] <= B[1] + e && b[1] >= B[0] - e && b[2] <= B[3] + e && b[3] >= B[2] - e;
        const under = solid.filter((R, i) => meets(bounds[i], P));
        if (!pts.some(([x, z]) => insideRooms(under, x, z, 0)) && !clash(Q, QB)) {
          if (H.y === undefined) H.y = Math.min(...faces.map(R => R.y || 0)) - 0.1;
          keep.push(H); keepQ(Q, QB); return [H];
        }
      }
      return [];
    });
  };
  const lineOf = (pts, side, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = uz * side, nz = -ux * side;
    const turn = Math.atan2(uz, ux), out = [];
    for (let s0 = 0, k = 0; s0 < len - 1.5; k++) {
      const w = Math.min(lots[k % lots.length], len - s0), tries = [];
      // (load cost: level code runs in every simulation a test builds) a few tries a lot, not Corvel's every metre
      for (const [t0, t1] of [[0, 0], [1.5, 1.5]]) {
        if (w - t0 - t1 < 3) continue;
        for (const d of [depth, depth - 5, 5]) {
          const m = s0 + t0 + (w - t0 - t1) / 2, cx = a[0] + ux * m + nx * d / 2, cz = a[1] + uz * m + nz * d / 2, hw = (w - t0 - t1) / 2;
          tries.push({ rect: [cx - hw, cx + hw, cz - d / 2, cz + d / 2], turn, eaves: eaves[k % eaves.length], ridge, ...each(k, i), ...extra });
        }
      }
      out.push({ tries }); s0 += w;
    }
    return out;
  });
  const around = (pts, c, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], ux = b[0] - a[0], uz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - c[0], mz = (a[1] + b[1]) / 2 - c[1];
    return lineOf([a, b], uz * mx - ux * mz >= 0 ? 1 : -1, depth, lots, eaves, extra);
  });
  return { fit, lineOf, around };
};

late.register({ get HOUSE_ROWS() { return HOUSE_ROWS; } });
export { HOUSE_ROWS };
