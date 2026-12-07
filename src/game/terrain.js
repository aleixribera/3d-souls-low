// Moved from js/terrain.js by tools/migrate/to-modules.mjs.
import { boxHas, clamp, inPoly, lerp, polyBounds, rectAnd, turnedBox, turnedCorners } from './helpers.js';
import { CONFIG } from './config.js';
import { late } from './late.js';
// ============================================================================
// 2a. Terrain: floors at heights, ramps and stairs, edges (room-style levels)
// ============================================================================
// A room is a box: its rect [x0, x1, z0, z1] times [y, y + height]. A ramp is a rect whose floor rises
// in a straight line along `axis` ('x' or 'z') from `from` (at the low-coordinate end) to `to`. Rooms and
// ramps together are the level's regions: every place a body can stand. Regions may overlap in x/z when
// their height bands don't (a walkway over a courtyard). Everything else is derived here, once per level:
//   groundAt(x, z, y)   the highest floor at or below y + stepUp, or -Infinity over a pit,
//   ceilingAt(x, z, y)  the lowest floor underside or roof above y (Infinity under open sky),
//   solids              boxes bodies collide with: walls, rails, ledge faces, lintels, corner posts, pillars, blocks,
//   slabs               floors and roofs: they block sight and the camera, never bodies (landing is groundAt's job).
// Every box is { x0, x1, z0, z1, y0, y1 }; solids and slabs also carry `kind` and the `region` that owns them (for
// its colours), and rails are `low` (they stop walking, not sight or the camera).
// A region's roof (`roof`, a list of rects) leaves out wherever it would lie inside another room's floor slab: that
// floor is already the ceiling there (it would only flicker against it), and holes cut in it show the room below.
// Room edges: n = +z (rect[3]), s = -z (rect[2]), e = +x (rect[1]), w = -x (rect[0]). Each is 'wall' (the
// default), 'rail', 'open' or (pass 254) 'rock': a wall to bodies and the camera (a `wall` solid with `rock: true`,
// `rockHeight` m over the floor if the region sets it, else its full height; `rockHeight` may be one number, or one per
// side: an object of n, s, e, w (a rect, turned or not) or a list, one per side of an outline), drawn as an uneven face of the island's
// rock rising from the floor (js/scene.js buildRockFaces), never as built stone. Where another region touches an edge at the same floor height it is a doorway;
// where a lower region touches it, a ledge face fills the drop below the floor.
const EDGE_KINDS = ['wall', 'rail', 'open', 'rock'];
// A side's solid: a rock side collides as a wall, marked so it is drawn as rock.
const edgeSolidKind = k => k === 'rock' ? 'wall' : k;
// (pass 386) A region's `railGuard` (m): bodies meet its rails that much higher than they are drawn (`bodyTop`), an unseen
// wall no jump or knock clears; the camera and sight still look over the rail as drawn (it stays `low`).
// (pass 427) `rockGuard` (m) does the same for a region's low 'rock' sides (a rim of boulders at a drop, rockHeight just
// over a step): bodies meet them that much higher, and the camera and sight look over them as drawn (`low`).
// (pass 432) `railLets: 'foes'`: the rail and its guard hold every body but a loose foe (knocked, staggered, reeling;
// never a boss: `overKerb`, set by js/wind.js), who goes over the kerb into the water (Gust Strait's wind)
const railGuardOf = (R, p) => p.kind === 'rail' && R.src.railGuard ? { bodyTop: p.y1 + R.src.railGuard, ...(R.src.railLets === 'foes' ? { lets: true } : {}) }
  : p.kind === 'rock' && R.src.rockGuard ? { bodyTop: p.y1 + R.src.rockGuard, low: true } : null;
const rockTop = (R, hAx, side) => { const h = R.src.rockHeight, v = typeof h === 'number' ? h : h && h[side]; return hAx + Math.min(R.height, v ?? R.height); };
const EDGES = {   // fixed coordinate (rect index), outward sign, the axis the edge runs along (rect indices lo/hi)
  n: { at: 3, out: 1, along: 'x', lo: 0, hi: 1, opp: 's' },
  s: { at: 2, out: -1, along: 'x', lo: 0, hi: 1, opp: 'n' },
  e: { at: 1, out: 1, along: 'z', lo: 2, hi: 3, opp: 'w' },
  w: { at: 0, out: -1, along: 'z', lo: 2, hi: 3, opp: 'e' },
};

// Level layouts (each has a stage builder in js/scene.js's BUILDERS; validated).
const LEVEL_LAYOUTS = ['arena', 'hall', 'rooms'];
// Every entry of a room level with a gate: its zones, shortcuts and sealed gates.
const gatedEntries = L => [...L.gated, ...(L.shortcuts || []), ...(L.sealed || [])].filter(e => e.gate);
// A zone with no `gate` (pass 283, Aleix's note 13: "the enemies are the roadblocks"): nothing stands across its way on;
// whether it is won rides on a gate of its own that no body, sight, bolt or camera meets (it is in no world's `gates`).
const zoneGateOf = (gates, z) => gates.find(w => w.id === z.id) || { id: z.id, open: false, lift: 0, none: true };
// A level is won when every zone is, or (a Story level, whose ways stand open) when its boss's zone is: foes run past stay.
const levelWon = (L, zones) => zones.length > 0 && (zones.every(z => z.gate.open)
  || !!(L.story && zones.some(z => z.gate.open && z.members.some(m => m.enemy === L.story.boss))));
// A gate's line: `along` 'x' or 'z', or (pass 241) any angle in radians from +x toward +z.
const gateAngle = g => g.along === 'x' ? 0 : g.along === 'z' ? Math.PI / 2 : g.along;
// A closed gate's box: `th` thick across its line, standing on gy, gh tall.
function gateBox(g, gy, gh, th) {
  if (g.along === 'x') return { x0: g.x - g.width / 2, x1: g.x + g.width / 2, z0: g.z - th / 2, z1: g.z + th / 2, y0: gy, y1: gy + gh };
  if (g.along === 'z') return { x0: g.x - th / 2, x1: g.x + th / 2, z0: g.z - g.width / 2, z1: g.z + g.width / 2, y0: gy, y1: gy + gh };
  return turnedBox(g.x, g.z, g.along, g.width / 2, th / 2, gy, gy + gh);
}
// The two ends of a gate, `half` m either way along its line.
const gateEnds = (g, half) => { const a = gateAngle(g), c = Math.cos(a), s = Math.sin(a); return [[g.x - c * half, g.z - s * half], [g.x + c * half, g.z + s * half]]; };
// Whether a gate `g` (standing on the floor at `gy`, `gh` m tall) has a wall at both ends reaching over its top, so a
// lintel over it joins them. In an open place (a walkway, a court with open edges) it does not: the lintel would hang
// in the air, and the gate lifts out of sight instead (js/scene.js; pass 163, the Story audit: 14 floating lintels).
function gateWalled(T, g, gy, gh) {
  const half = g.width / 2 + 0.35, top = gy + gh + 0.3, e = 0.05;
  const wall = (x, z) => T.solids.some(s => !s.low && s.kind !== 'prop' && boxHas(s, x, z, e) && s.y1 >= top && s.y0 <= gy + 1);
  const [[ax, az], [bx, bz]] = gateEnds(g, half);
  return wall(ax, az) && wall(bx, bz);
}
// (pass 167) The top of the lower of the two walls beside a gate (Infinity with none): a lifted portcullis taller than
// it showed its bars over a low wall (docs/story/audit.md), so it lifts out of sight instead (js/scene.js placeGate).
function gateWallTop(T, g, gy) {
  const half = g.width / 2 + 0.35, e = 0.05;
  const top = (x, z) => T.solids.reduce((m, s) => !s.low && s.kind !== 'prop' && boxHas(s, x, z, e) &&
    s.y0 <= gy + 1 && s.y1 > gy + 1 ? Math.max(m, s.y1) : m, -Infinity);
  const [[ax, az], [bx, bz]] = gateEnds(g, half), a = top(ax, az), b = top(bx, bz);
  const t = Math.min(a, b);
  return t > -Infinity ? t : Infinity;
}
// Whether an open portcullis lifts right out of sight: with no wall at an end (pass 163), or when lifted it would stand
// over the walls beside it (pass 167). Otherwise it stays lifted in its doorway.
function gateLiftsAway(T, g, gy, gh) {
  if (!gateWalled(T, g, gy, gh)) return true;
  return gy + gh * 2 - CONFIG.level.gateLiftGap > gateWallTop(T, g, gy) + 0.02;
}

// A room or ramp as a region: floorAt(x, z), its floor range lo..hi, and `top` (lo..hi plus headroom).
// (pass 241, "A more organic world") A room may have an `outline` (a polygon [[x, z], ...]) in place of its rect, and a
// room or ramp a `turn` (radians: its rect turned about its centre, as turnedCorners). Either is a shaped region:
// `poly` its outline, `rect` only its bounds; its edges are drawn piece by piece along each side (polyEdgeSolids), with
// `edges` one kind for every side or a list of them, one per side (side i from point i to i + 1; a turned rect's sides
// are s, e, n, w in that order, so its `edges` object keeps its meaning). A shaped region joins its neighbours by
// overlapping them at the same floor height: wherever another region lies just past a side, that side opens.
function makeRegion(src, kind, L) {
  const height = src.height ?? L.wallHeight, shaped = !!src.outline || !!src.turn;
  const poly = src.outline ? src.outline.map(p => [p[0], p[1]]) : src.turn ? turnedCorners(src.rect, src.turn) : null;
  const r = poly ? polyBounds(poly) : src.rect;
  const sideKinds = !shaped ? null : typeof src.edges === 'string' ? poly.map(() => src.edges) : Array.isArray(src.edges) ? src.edges.slice()
    : src.turn ? ['s', 'e', 'n', 'w'].map(k => (src.edges || {})[k] || 'wall') : poly.map(() => 'wall');
  const edges = shaped ? {} : { n: 'wall', s: 'wall', e: 'wall', w: 'wall', ...(src.edges || {}) };
  // a turned ramp's floor, read in its own (unturned) frame
  const c = Math.cos(src.turn || 0), s = Math.sin(src.turn || 0), cx = src.rect ? (src.rect[0] + src.rect[1]) / 2 : 0, cz = src.rect ? (src.rect[2] + src.rect[3]) / 2 : 0;
  const unturn = src.turn ? (x, z) => { const dx = x - cx, dz = z - cz; return [cx + dx * c + dz * s, cz - dx * s + dz * c]; } : null;
  if (kind === 'ramp') {
    const R0 = src.rect, i = src.axis === 'x' ? 0 : 2, len = R0[i + 1] - R0[i];
    const flat = src.axis === 'x' ? (x) => lerp(src.from, src.to, clamp((x - R0[0]) / len, 0, 1))
                                  : (x, z) => lerp(src.from, src.to, clamp((z - R0[2]) / len, 0, 1));
    const floorAt = unturn ? (x, z) => flat(...unturn(x, z)) : flat;
    const lo = Math.min(src.from, src.to), hi = Math.max(src.from, src.to);
    return { id: src.id, kind, src, rect: r, poly, sideKinds, unturn, axis: src.axis, floorAt, lo, hi, height, top: hi + height, open: true, edges, pits: [] };
  }
  const y = src.y ?? 0;
  return { id: src.id, kind, src, rect: r, poly, sideKinds, axis: null, floorAt: () => y, lo: y, hi: y, height, top: y + height,
           open: !!src.open, edges, pits: src.pits || [] };
}
// Whether (x, z) lies on region R's ground (its rect, or its outline).
const inRegion = (R, x, z) => x >= R.rect[0] && x <= R.rect[1] && z >= R.rect[2] && z <= R.rect[3] && (!R.poly || inPoly(R.poly, x, z));

// The parts of rect r not covered by any of the holes (axis-aligned rects).
function rectMinus(r, holes) {
  let parts = [r];
  for (const h of holes) {
    parts = parts.flatMap(p => {
      if (h[0] >= p[1] || h[1] <= p[0] || h[2] >= p[3] || h[3] <= p[2]) return [p];
      const x0 = Math.max(p[0], h[0]), x1 = Math.min(p[1], h[1]), out = [];
      if (h[0] > p[0]) out.push([p[0], h[0], p[2], p[3]]);
      if (h[1] < p[1]) out.push([h[1], p[1], p[2], p[3]]);
      if (h[2] > p[2]) out.push([x0, x1, p[2], h[2]]);
      if (h[3] < p[3]) out.push([x0, x1, h[3], p[3]]);
      return out;
    });
  }
  return parts;
}

// A hole in region R's floor at (x, z): one of its pits, or one opened since the level started (`holes`, a world's
// list of { region, rect }: sprung traps).
const NO_HOLES = [];
const inHole = (r, x, z) => x > r[0] && x < r[1] && z > r[2] && z < r[3];
const inPit = (R, x, z, holes = NO_HOLES) => (R.pits.length > 0 && R.pits.some(p => inHole(p, x, z)))
  || (holes.length > 0 && holes.some(h => h.region === R && inHole(h.rect, x, z)));

// The highest floor at (x, z) that a body with its feet at y can stand on (within stepUp above), or -Infinity.
function groundIn(regions, x, z, y, holes) {
  const lim = y + CONFIG.height.stepUp;
  let best = -Infinity;
  for (const R of regions) {
    const r = R.rect;
    if (x < r[0] || x > r[1] || z < r[2] || z > r[3] || (R.poly && !inPoly(R.poly, x, z))) continue;
    const h = R.floorAt(x, z);
    if (h > lim || h <= best || inPit(R, x, z, holes)) continue;
    best = h;
  }
  return best;
}
// The lowest floor underside or roof above height y at (x, z), or Infinity.
function ceilingIn(regions, x, z, y, holes) {
  const slab = CONFIG.height.slab;
  let best = Infinity;
  for (const R of regions) {
    const r = R.rect;
    if (x < r[0] || x > r[1] || z < r[2] || z > r[3] || (R.poly && !inPoly(R.poly, x, z))) continue;
    const under = R.floorAt(x, z) - slab;
    if (under >= y && under < best && !inPit(R, x, z, holes)) best = under;
    if (!R.open && R.top >= y && R.top < best) best = R.top;
  }
  return best;
}

// The room a trap's collapse area lies in, on its floor (the one at the trap's `y`, or the top-most there), or null.
function trapRoom(TR, t) {
  const c = t.collapse, y = TR.floorY((c[0] + c[1]) / 2, (c[2] + c[3]) / 2, t.y);
  return TR.regions.find(R => R.kind === 'room' && !R.poly && Math.abs(R.lo - y) < 1e-6   // a shaped room has no pits
    && c[0] >= R.rect[0] && c[1] <= R.rect[1] && c[2] >= R.rect[2] && c[3] <= R.rect[3]) || null;
}

// Houses (a level's `houses`): { rect, eaves, ridge: 'x' | 'z', kind: 'house' | 'tower', y, rooms, ... }. A house's
// regions are those it faces: the ones (not inside it) within `CONFIG.houses.face` m of its walls. It stands on `y`,
// else on the lowest floor it faces; it reaches its ridge (a gable roof rising `pitch` m per metre from the eaves to
// the middle of its narrow side) or the tip of its spire (a tower's pyramid roof, `spire` times its width).
function houseFaces(H, regions) {
  const f = CONFIG.houses.face, r = H.rect, grown = [r[0] - f, r[1] + f, r[2] - f, r[3] + f];
  return regions.filter(R => !(H.rooms || []).includes(R.id) && rectAnd(R.rect, grown));
}
function houseBase(H, regions) {
  if (H.y !== undefined) return H.y;
  const floors = houseFaces(H, regions).map(R => R.lo);
  return floors.length ? Math.min(...floors) : 0;
}
function houseRoof(H) {
  const C = CONFIG.houses, w = H.rect[1] - H.rect[0], d = H.rect[3] - H.rect[2];
  if (H.flat) return H.kind === 'tower' ? Math.min(w, d) * 0.32 * 1.15 + 4.8 : flatDome(H) ? flatDome(H) * 1.15 + 1.6 : 0.8;   // (pass 433) js/town.js flatRoof
  if (H.kind === 'tower') return Math.max(w, d) * C.spire;
  return (H.ridge === 'x' ? d : w) / 2 * C.pitch;
}
// A flat-roofed house's dome radius (0: none): most of its smaller side (pass 433, js/town.js flatRoof).
const flatDome = H => H.dome ? Math.min(H.rect[1] - H.rect[0], H.rect[3] - H.rect[2]) * 0.4 : 0;
const houseHeight = H => H.eaves + houseRoof(H);

// Build the regions, solids and slabs of a room-style level (cached per level).
const terrainCache = new WeakMap();
function terrainFor(L) {
  if (!terrainCache.has(L)) terrainCache.set(L, buildTerrain(L));
  return terrainCache.get(L);
}
// A shaped region's sides are decided in pieces this long (m), probed this far past the side.
const PIECE = 0.5, PROBE = 0.05;
function buildTerrain(L) {
  const H = CONFIG.height, T = CONFIG.rooms.wallThickness, eps = 1e-6, tol = 0.05;
  const regions = [...L.rooms.map(R => makeRegion(R, 'room', L)), ...(L.ramps || []).map(R => makeRegion(R, 'ramp', L))];
  for (const R of regions) {
    const floorsOver = regions.filter(O => O !== R && O.kind === 'room' && Math.abs(O.lo - H.slab - R.top) < eps).map(O => O.rect);
    R.roof = R.open ? [] : rectMinus(R.rect, floorsOver);
  }
  const solids = [], slabs = [];
  const box = (x0, x1, z0, z1, y0, y1, extra) => (y1 - y0 > eps && x1 - x0 > eps && z1 - z0 > eps)
    ? { x0, x1, z0, z1, y0, y1, ...extra } : null;
  const push = (list, b) => { if (b) list.push(b); };

  // One edge of region R: split it where neighbours start and end (and every `segment` m along a slope),
  // decide each piece, merge runs of equal pieces, then turn them into boxes.
  function edgeSolids(R, k) {
    const E = EDGES[k], O_E = EDGES[E.opp], r = R.rect, at = r[E.at], lo = r[E.lo], hi = r[E.hi];
    const pt = s => E.along === 'x' ? [s, at] : [at, s];
    const ptOut = s => E.along === 'x' ? [s, at + E.out * T] : [at + E.out * T, s];   // a wall's depth into the neighbour
    const touching = regions.filter(O => O !== R && !O.poly && Math.abs(O.rect[O_E.at] - at) < eps
      && O.rect[O_E.lo] < hi - eps && O.rect[O_E.hi] > lo + eps);
    // Regions stacked under R along this edge (a walkway under a walkway): a ledge face stops at their top.
    const [s0, s1] = E.out > 0 ? [at - T, at] : [at, at + T], strip = E.along === 'x' ? [lo, hi, s0, s1] : [s0, s1, lo, hi];
    const stacked = regions.filter(O => O !== R && !O.poly && O.top <= R.lo - H.slab + eps && O.rect[0] < strip[1] - eps && O.rect[1] > strip[0] + eps
      && O.rect[2] < strip[3] - eps && O.rect[3] > strip[2] + eps);
    const span = O => E.along === 'x' ? [O.rect[0], O.rect[1]] : [O.rect[2], O.rect[3]];
    let cuts = [lo, hi];
    for (const O of touching) cuts.push(clamp(O.rect[O_E.lo], lo, hi), clamp(O.rect[O_E.hi], lo, hi));
    for (const O of stacked) cuts.push(...span(O).map(c => clamp(c, lo, hi)));
    if (R.axis === E.along || touching.some(O => O.axis === E.along))
      for (let s = lo + H.segment; s < hi - eps; s += H.segment) cuts.push(s);
    // Shaped regions (an outline, a turn) just past this edge: read piece by piece where they reach it.
    const ptOff = (s, d) => E.along === 'x' ? [s, at + E.out * d] : [at + E.out * d, s];
    const shapedNear = regions.filter(O => O !== R && O.poly && rectAnd(O.rect, E.along === 'x' ? [lo, hi, at - 0.2, at + 0.2] : [at - 0.2, at + 0.2, lo, hi]));
    if (shapedNear.length) for (let s = lo + PIECE; s < hi - eps; s += PIECE) cuts.push(s);
    cuts = cuts.sort((a, b) => a - b).filter((c, i, a) => i === 0 || c - a[i - 1] > eps);
    const pieces = [];
    const piece = (kind, a, b, y0, y1) => {
      const last = pieces[pieces.length - 1];
      if (last && last.kind === kind && Math.abs(last.b - a) < eps && Math.abs(last.y0 - y0) < eps && Math.abs(last.y1 - y1) < eps) last.b = b;
      else if (y1 - y0 > eps) pieces.push({ kind, a, b, y0, y1 });
    };
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2;
      const hA0 = R.floorAt(...pt(a)), hA1 = R.floorAt(...pt(b)), hA = Math.min(hA0, hA1), hAx = Math.max(hA0, hA1);
      const topA = hAx + R.height;
      let same = null, higher = false, lowest = Infinity;
      for (const O of touching) {
        if (O.rect[O_E.lo] > m || O.rect[O_E.hi] < m) continue;
        const n0 = O.floorAt(...pt(a)), n1 = O.floorAt(...pt(b));
        if (Math.abs(n0 - hA0) < tol && Math.abs(n1 - hA1) < tol) {   // a doorway; a lintel above it clears the neighbour's floor
          if (!same) same = { O, top: Math.max(n0, n1, O.floorAt(...ptOut(a)), O.floorAt(...ptOut(b))) + O.height };
        }
        else if (Math.max(n0, n1) < hA - tol) lowest = Math.min(lowest, n0, n1);
        else if (Math.max(n0, n1) > hA + tol) higher = true;   // even partly higher (a stair's side): it closes the gap
      }
      for (const O of shapedNear) {
        const q = ptOff(m, PROBE);
        if (!inRegion(O, ...q) || inPit(O, ...q)) continue;
        const n0 = O.floorAt(...ptOff(a, PROBE)), n1 = O.floorAt(...ptOff(b, PROBE));
        if (Math.abs(n0 - hA0) <= H.stepUp && Math.abs(n1 - hA1) <= H.stepUp) { if (!same) same = { O, top: R.open || O.open ? Infinity : Math.max(n0, n1) + O.height }; }
        else if (Math.max(n0, n1) < hA - tol) lowest = Math.min(lowest, n0, n1);
        else if (Math.max(n0, n1) > hA + tol && O.lo < R.top) higher = true;
      }
      const below = Math.max(-Infinity, ...stacked.filter(O => span(O)[0] <= m && span(O)[1] >= m).map(O => O.top));
      if (same) { if (topA > same.top + eps) piece('lintel', a, b, same.top, topA); }   // doorway
      else if (!higher) {   // a higher neighbour's own ledge face covers this stretch
        if (R.edges[k] === 'wall') piece('wall', a, b, hA, topA);
        else if (R.edges[k] === 'rock') piece('rock', a, b, hA, rockTop(R, hAx, k));
        else if (R.edges[k] === 'rail') piece('rail', a, b, hA, hAx + (R.src.railHeight ?? H.rail));   // a room may set a lower rail
      }
      if (lowest < Infinity) piece('face', a, b, Math.max(lowest, below), hA);
    }
    for (const p of pieces) {
      const rim = p.kind === 'rail' || (p.kind === 'rock' && !!R.src.rockGuard), inside = rim || p.kind === 'face', t = rim ? H.railThickness : T;   // (pass 427) a guarded rock rim stands as a rail does
      const [c0, c1] = inside ? (E.out > 0 ? [at - t, at] : [at, at + t]) : (E.out > 0 ? [at, at + t] : [at - t, at]);
      const b = E.along === 'x' ? box(p.a, p.b, c0, c1, p.y0, p.y1) : box(c0, c1, p.a, p.b, p.y0, p.y1);
      if (b) solids.push(Object.assign(b, { kind: edgeSolidKind(p.kind), region: R, edge: k, low: p.kind === 'rail', ...railGuardOf(R, p), ...(p.kind === 'rock' ? { rock: true,
        line: E.along === 'x' ? { x0: p.a, z0: at, x1: p.b, z1: at, nx: 0, nz: -E.out } : { x0: at, z0: p.a, x1: at, z1: p.b, nx: -E.out, nz: 0 } } : {}) }));
    }
  }

  // A shaped region's sides (pass 241): each cut into pieces of PIECE m, each piece decided by what lies just past it
  // (another region at the same floor: open; a lower one: a ledge face down to it; a higher one: its own face), runs of
  // equal pieces merged into one turned box: a wall outside the side, a rail or ledge face inside it. A wall reaches
  // past a convex corner by half its thickness, so the corner is closed. Each box keeps its `line` (the side's stretch,
  // with the normal into the region) for whatever is drawn along it.
  function polyEdgeSolids(R) {
    const P = R.poly, n = P.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n]; area += ax * bz - bx * az; }
    const dir = i => { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], l = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l, l]; };
    const outOf = (ux, uz) => area > 0 ? [uz, -ux] : [-uz, ux];
    const convex = i => { const [px, pz] = dir((i + n - 1) % n), [ux, uz] = dir(i), cr = px * uz - pz * ux; return area > 0 ? cr > 1e-6 : cr < -1e-6; };
    for (let i = 0; i < n; i++) {
      const [ux, uz, len] = dir(i), [ox, oz] = outOf(ux, uz), [sx, sz] = P[i], kind = R.sideKinds[i];
      const at = (a, d) => [sx + ux * a + ox * d, sz + uz * a + oz * d];
      const pieces = [], count = Math.max(1, Math.ceil(len / PIECE - 1e-6));
      const piece = (k, a, b, y0, y1) => {
        const last = pieces[pieces.length - 1];
        if (last && last.kind === k && Math.abs(last.b - a) < eps && Math.abs(last.y0 - y0) < tol && Math.abs(last.y1 - y1) < tol) { last.b = b; last.y0 = Math.min(last.y0, y0); last.y1 = Math.max(last.y1, y1); }
        else if (y1 - y0 > eps) pieces.push({ kind: k, a, b, y0, y1 });
      };
      for (let j = 0; j < count; j++) {
        const a = len * j / count, b = len * (j + 1) / count, m = (a + b) / 2;
        const hA0 = R.floorAt(...at(a, -PROBE)), hA1 = R.floorAt(...at(b, -PROBE)), hA = Math.min(hA0, hA1), hAx = Math.max(hA0, hA1);
        let same = false, higher = false, lowest = Infinity;
        for (const O of regions) {
          if (O === R) continue;
          const q = at(m, PROBE);
          if (!inRegion(O, ...q) || inPit(O, ...q)) continue;
          if (O.lo - H.slab >= R.top - eps) continue;   // a floor high over this one (a walkway above): no part of this side
          const n0 = O.floorAt(...at(a, PROBE)), n1 = O.floorAt(...at(b, PROBE));
          if (Math.abs(n0 - hA0) <= H.stepUp && Math.abs(n1 - hA1) <= H.stepUp) same = true;   // a join within a step: walked across
          else if (Math.max(n0, n1) < hA - tol) lowest = Math.min(lowest, n0, n1);
          else if (Math.max(n0, n1) > hA + tol) higher = true;
        }
        if (!same && !higher) {
          if (kind === 'wall') piece('wall', a, b, hA, hAx + R.height);
          else if (kind === 'rock') piece('rock', a, b, hA, rockTop(R, hAx, R.src.turn && !R.src.outline ? ['s', 'e', 'n', 'w'][i] : i));
          else if (kind === 'rail') piece('rail', a, b, hA, hAx + (R.src.railHeight ?? H.rail));
        }
        if (!same && lowest < Infinity) piece('face', a, b, lowest, hA);
      }
      for (const p of pieces) {
        const rim = p.kind === 'rail' || (p.kind === 'rock' && !!R.src.rockGuard), walled = !rim && (p.kind === 'wall' || p.kind === 'rock'), inside = !walled, t = rim ? H.railThickness : T;   // (pass 427) a guarded rock rim stands as a rail does
        // past a convex corner by T / 2, unless another region lies there (a join at the corner)
        const free = (along, out) => { const q = at(along, out); return !regions.some(O => O !== R && inRegion(O, ...q) && O.lo < R.top && O.top > R.lo); };
        const a = p.a - (walled && p.a < eps && convex(i) && free(-T / 2, T / 2) ? T / 2 : 0);
        const b = p.b + (walled && p.b > len - eps && convex((i + 1) % n) && free(len + T / 2, T / 2) ? T / 2 : 0);
        const [cx, cz] = at((a + b) / 2, (inside ? -1 : 1) * t / 2), [lx0, lz0] = at(p.a, 0), [lx1, lz1] = at(p.b, 0);
        solids.push(turnedBox(cx, cz, Math.atan2(uz, ux), (b - a) / 2, t / 2, p.y0, p.y1,
          { kind: edgeSolidKind(p.kind), region: R, edge: i, low: p.kind === 'rail', ...railGuardOf(R, p), ...(p.kind === 'rock' ? { rock: true } : {}), line: { x0: lx0, z0: lz0, x1: lx1, z1: lz1, nx: -ox, nz: -oz } }));
      }
    }
  }

  for (const R of regions) {
    if (R.poly) {
      polyEdgeSolids(R);
      if (R.kind === 'ramp') {   // a turned ramp: steps in its own frame, each a turned slab
        const r0 = R.src.rect, ax = R.axis === 'x', a0 = ax ? r0[0] : r0[2], a1 = ax ? r0[1] : r0[3], c = Math.cos(R.src.turn), s = Math.sin(R.src.turn);
        const rcx = (r0[0] + r0[1]) / 2, rcz = (r0[2] + r0[3]) / 2, fl = R.src.axis === 'x' ? v => lerp(R.src.from, R.src.to, clamp((v - r0[0]) / (r0[1] - r0[0]), 0, 1)) : v => lerp(R.src.from, R.src.to, clamp((v - r0[2]) / (r0[3] - r0[2]), 0, 1));
        for (let v = a0; v < a1 - eps; v += H.segment) {
          const v1 = Math.min(a1, v + H.segment), y = Math.min(fl(v), fl(v1));
          const lx = ax ? (v + v1) / 2 : rcx, lz = ax ? rcz : (v + v1) / 2, dx = lx - rcx, dz = lz - rcz;
          push(slabs, turnedBox(rcx + dx * c - dz * s, rcz + dx * s + dz * c, R.src.turn, ax ? (v1 - v) / 2 : (r0[1] - r0[0]) / 2, ax ? (r0[3] - r0[2]) / 2 : (v1 - v) / 2, y - H.slab, y, { kind: 'floor', region: R }));
        }
      } else {
        const [x0, x1, z0, z1] = R.rect;
        slabs.push({ x0, x1, z0, z1, y0: R.lo - H.slab, y1: R.lo, poly: R.poly, kind: 'floor', region: R });
      }
      for (const [px, pz, size, tall] of (R.src.pillars || [])) {   // (pass 364) a pillar's own height (a ship's wheel), else the room's
        const s = (size ?? R.src.pillarSize ?? CONFIG.rooms.pillarSize) / 2, h = tall ?? R.src.pillarHeight;
        solids.push(Object.assign(box(px - s, px + s, pz - s, pz + s, R.lo, h ? R.lo + h : R.top), { kind: 'pillar', region: R, low: false }));
      }
      continue;
    }
    for (const k of Object.keys(EDGES)) edgeSolids(R, k);
    const [x0, x1, z0, z1] = R.rect;
    // Corner posts outside the corners between two walls, unless another region (in the same height band) is there.
    for (const [cx, kx] of [[x0, 'w'], [x1, 'e']]) for (const [cz, kz] of [[z0, 's'], [z1, 'n']]) {
      if (R.edges[kx] !== 'wall' || R.edges[kz] !== 'wall') continue;   // (a rock side's face closes its own corner)
      const bx = cx === x0 ? x0 - T : x1, bz = cz === z0 ? z0 - T : z1, y0 = R.floorAt(cx, cz), y1 = y0 + R.height;
      const taken = regions.some(O => bx < O.rect[1] - eps && bx + T > O.rect[0] + eps && bz < O.rect[3] - eps && bz + T > O.rect[2] + eps
        && y0 < O.top && y1 > O.lo - H.slab);
      if (!taken) solids.push(Object.assign(box(bx, bx + T, bz, bz + T, y0, y1), { kind: 'post', region: R, low: false }));
    }
    // Floor slabs (with holes for pits), stepped under a ramp; a roof unless the region is open.
    if (R.kind === 'ramp') {
      const ax = R.axis === 'x', a0 = ax ? x0 : z0, a1 = ax ? x1 : z1;
      for (let s = a0; s < a1 - eps; s += H.segment) {
        const s1 = Math.min(a1, s + H.segment), y = Math.min(ax ? R.floorAt(s) : R.floorAt(0, s), ax ? R.floorAt(s1) : R.floorAt(0, s1));
        const floor = { kind: 'floor', region: R };
        push(slabs, ax ? box(s, s1, z0, z1, y - H.slab, y, floor) : box(x0, x1, s, s1, y - H.slab, y, floor));
      }
    } else for (const p of rectMinus(R.rect, R.pits)) push(slabs, box(p[0], p[1], p[2], p[3], R.lo - H.slab, R.lo, { kind: 'floor', region: R }));
    for (const p of R.roof) push(slabs, box(p[0], p[1], p[2], p[3], R.top, R.top + H.slab, { kind: 'roof', region: R }));
    // Pillars: stone columns from floor to roof (or, with the room's `pillarHeight`, v7.62.0, stumps that tall).
    for (const [px, pz, size, tall] of (R.src.pillars || [])) {
      const s = (size ?? R.src.pillarSize ?? CONFIG.rooms.pillarSize) / 2, h = tall ?? R.src.pillarHeight;
      solids.push(Object.assign(box(px - s, px + s, pz - s, pz + s, R.lo, h ? R.lo + h : R.top), { kind: 'pillar', region: R, low: false }));
    }
  }
  // Blocks: solid masses (a tower's core, a buttress) that are not rooms.
  for (const B of L.blocks || []) {
    const b = box(B.rect[0], B.rect[1], B.rect[2], B.rect[3], B.y0, B.y1);
    if (b) solids.push(Object.assign(b, { kind: 'block', region: null, block: B, low: false }));
  }
  // Houses (drawn by js/town.js): solid from their base to the ridge; an enterable house (`rooms`: the regions inside
  // it) is solid only around those rooms, and above the highest of them.
  for (const Hs of L.houses || []) {
    const y = houseBase(Hs, regions), top = y + houseHeight(Hs), inner = regions.filter(R => (Hs.rooms || []).includes(R.id));
    const solid = { kind: 'house', region: null, house: Hs, low: false };
    if (Hs.turn) {   // (pass 241) a house turned about its centre, to face a street at its own angle
      const r = Hs.rect;
      solids.push(turnedBox((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, Hs.turn, (r[1] - r[0]) / 2, (r[3] - r[2]) / 2, y, top, solid));
      continue;
    }
    for (const p of rectMinus(Hs.rect, inner.map(R => R.rect))) push(solids, box(p[0], p[1], p[2], p[3], y, top, solid));
    for (const R of inner) {
      const hi = Math.max(...inner.filter(O => rectAnd(O.rect, R.rect)).map(O => O.top));
      push(solids, box(R.rect[0], R.rect[1], R.rect[2], R.rect[3], hi, top, solid));
    }
  }
  // Props (js/data/props.js): their boxes, on the floor under them (the top-most, or the highest at or below their y).
  for (const P of L.props || []) {
    const y = groundIn(regions, P.x, P.z, P.y ?? Infinity);
    if (Number.isFinite(y)) for (const b of late.propBoxes(P, y)) solids.push(Object.assign(b, { kind: 'prop', region: null, prop: P, low: false }));
  }
  const lowest = Math.min(...regions.map(R => R.lo));
  return {
    // (pass 423) under a harbour's sea too: a body falling from Hushfall's pillars died hanging in the air over the water
    regions, solids, slabs, lowest, killY: Math.min(lowest - H.killDepth, L.harbour && L.harbour.sea ? L.harbour.sea.y - 3 : Infinity),
    groundAt: (x, z, y) => groundIn(regions, x, z, y),
    ceilingAt: (x, z, y) => ceilingIn(regions, x, z, y),
    // The floor a placement stands on: the highest floor at (x, z) at or below y (default: the top-most one).
    floorY: (x, z, y = Infinity) => groundIn(regions, x, z, y),
  };
}

late.register({ get EDGE_KINDS() { return EDGE_KINDS; }, get edgeSolidKind() { return edgeSolidKind; }, get railGuardOf() { return railGuardOf; }, get rockTop() { return rockTop; }, get EDGES() { return EDGES; }, get LEVEL_LAYOUTS() { return LEVEL_LAYOUTS; }, get gatedEntries() { return gatedEntries; }, get zoneGateOf() { return zoneGateOf; }, get levelWon() { return levelWon; }, get gateAngle() { return gateAngle; }, get gateBox() { return gateBox; }, set gateBox(v) { gateBox = v; }, get gateEnds() { return gateEnds; }, get gateWalled() { return gateWalled; }, set gateWalled(v) { gateWalled = v; }, get gateWallTop() { return gateWallTop; }, set gateWallTop(v) { gateWallTop = v; }, get gateLiftsAway() { return gateLiftsAway; }, set gateLiftsAway(v) { gateLiftsAway = v; }, get makeRegion() { return makeRegion; }, set makeRegion(v) { makeRegion = v; }, get inRegion() { return inRegion; }, get rectMinus() { return rectMinus; }, set rectMinus(v) { rectMinus = v; }, get NO_HOLES() { return NO_HOLES; }, get inHole() { return inHole; }, get inPit() { return inPit; }, get groundIn() { return groundIn; }, set groundIn(v) { groundIn = v; }, get ceilingIn() { return ceilingIn; }, set ceilingIn(v) { ceilingIn = v; }, get trapRoom() { return trapRoom; }, set trapRoom(v) { trapRoom = v; }, get houseFaces() { return houseFaces; }, set houseFaces(v) { houseFaces = v; }, get houseBase() { return houseBase; }, set houseBase(v) { houseBase = v; }, get houseRoof() { return houseRoof; }, set houseRoof(v) { houseRoof = v; }, get flatDome() { return flatDome; }, get houseHeight() { return houseHeight; }, get terrainCache() { return terrainCache; }, get terrainFor() { return terrainFor; }, set terrainFor(v) { terrainFor = v; }, get PIECE() { return PIECE; }, get PROBE() { return PROBE; }, get buildTerrain() { return buildTerrain; }, set buildTerrain(v) { buildTerrain = v; } });
export { EDGE_KINDS, edgeSolidKind, railGuardOf, rockTop, EDGES, LEVEL_LAYOUTS, gatedEntries, zoneGateOf, levelWon, gateAngle, gateBox, gateEnds, gateWalled, gateWallTop, gateLiftsAway, makeRegion, inRegion, rectMinus, NO_HOLES, inHole, inPit, groundIn, ceilingIn, trapRoom, houseFaces, houseBase, houseRoof, flatDome, houseHeight, terrainCache, terrainFor, PIECE, PROBE, buildTerrain };
