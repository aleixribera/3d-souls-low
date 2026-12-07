// Moved from js/helpers.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// Attack-wide parry rules shared by combat and presentation.
function canParryAttack(a) { return !!a && a.signal !== 'red' && !a.rollOnly && !a.projectile && !a.noParry; }   // (pass 408) a red signal: no counter turns it
// Hit i of it: a gilt echo (a hit's `echo`) cuts where the man is not, and a wall of fire (`erupt`) stands where the floor
// is cracked: neither can be parried, though the attack's other hits may be (pass 47); nor a hook's `pull` or a hit marked `noParry` (pass 63).
function canParryHit(a, i) { const h = a && a.hits && a.hits[i]; return canParryAttack(a) && !(h && (h.echo || h.erupt || h.bolt || h.pull || h.prismFire || h.noParry)); }

// Three.js addons, imported by the loader in combat-arena-3d.html.
import { EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, Pass, FullScreenQuad, mergeGeometries, mergeVertices } from './three-addons.js';

// ============================================================================
// 0. Shared helpers
// ============================================================================
// Defined before everything else so that any code, including level building, can use them.
const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A ship's hull (js/sea-dress.js draws it; a deck you board follows it, pass 364): her half-beam `t` of her length from
// the stern (0) to the bow (1).
const hullHalfBeam = (t, beam) => { const b = beam / 2; return t > 0.62 ? b * Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)) : b * (0.86 + 0.14 * Math.sin(t / 0.62 * Math.PI / 2)); };
// The deck of ship S ({ at, yaw, len, beam }, drawn bow along `yaw`) a body can stand on, as an outline [[x, z], ...]
// counter-clockwise: her hull less `inset` m, no wider than `half` m either side of her keel, from `t0` to `t1` of her
// length (stern to bow), a point every `step` m along her.
function hullDeckOutline(S, { inset = 0.25, half = Infinity, t0 = 0, t1 = 1, step = 2 } = {}) {
  const a = S.yaw + Math.PI, c = Math.cos(a), s = Math.sin(a), n = Math.max(1, Math.ceil((t1 - t0) * S.len / step));
  const at = (x, z) => [+(S.at[0] + x * c + z * s).toFixed(3), +(S.at[1] - x * s + z * c).toFixed(3)];
  const side = [];
  for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; side.push([Math.min(half, Math.max(0.05, hullHalfBeam(t, S.beam) - inset)), S.len / 2 - t * S.len]); }
  const out = [...side.map(([x, z]) => at(x, z)), ...side.reverse().map(([x, z]) => at(-x, z))];
  let area = 0; for (let i = 0; i < out.length; i++) { const [ax, az] = out[i], [bx, bz] = out[(i + 1) % out.length]; area += ax * bz - bx * az; }
  return area > 0 ? out : out.reverse();
}
// Keys' direction, eased like a thumb on a stick (CONFIG.input.keySteer, pass 326): `s` keeps { a (rad, null: none),
// idle (s) }; (ix, iy) the keys now (-1..1 each, 0 0: none). Returns the eased unit direction, or null when let go.
function steerKeys(s, ix, iy, dt) {
  const K = late.CONFIG.input.keySteer;
  if (!ix && !iy) { if ((s.idle = (s.idle || 0) + dt) > K.gap) s.a = null; return null; }
  const t = Math.atan2(ix, iy);
  s.idle = 0;
  if (s.a == null) s.a = t;
  else {
    const d = Math.atan2(Math.sin(t - s.a), Math.cos(t - s.a));
    s.a = Math.abs(d) > K.snap ? t : s.a + d * (1 - Math.exp(-dt / K.ease));
  }
  return { x: Math.sin(s.a), y: Math.cos(s.a) };
}
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const turnToward = (cur, target, maxStep) => cur + clamp(angDiff(target, cur), -maxStep, maxStep);
const isInFront = (b, x, z) => (x - b.x) * Math.sin(b.yaw) + (z - b.z) * Math.cos(b.yaw) > 0;
const BODY_HEIGHT = 1.8;   // a humanoid at scale 1; collision height = BODY_HEIGHT * scale, so it always matches the model
// (pass 328) a model's `stature` (js/bodykit.js) makes it taller by what its legs gain over the hips' 0.9 m
const statureHeight = model => {
  let M = model && typeof late.MODEL_DEFS !== 'undefined' ? late.MODEL_DEFS[model] : null;
  while (M && !M.stature && M.extends) M = late.MODEL_DEFS[M.extends];
  return BODY_HEIGHT + 0.9 * ((M && M.stature && M.stature.legs || 1) - 1);
};
// (pass 340) How high over a body's feet what floats over its head starts (its bar, lock mark, tells): its drawn figure's
// top (Rig.drawnTop) where it has one, never below its collision height.
const overheadY = b => Math.max(b.height || BODY_HEIGHT, b.rig && b.rig.tops ? b.rig.drawnTop() : 0);
const warned = new Set();
const warnOnce = msg => { if (!warned.has(msg)) { warned.add(msg); console.warn(msg); } };

// Geometry for room-style levels. A rect is [x0, x1, z0, z1]; a box is { x0, x1, z0, z1 } plus, in 3D, y0 and y1.
const inRect = (r, x, z) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
// ---- Any outline at any angle (PLAN S4, "A more organic world") ----
// A polygon is a list of points [[x, z], ...] (a simple polygon, either winding). A turned box is a box whose `ob`
// ({ cx, cz, c, s, hx, hz }: its centre, the cos and sin of its turn, half its size along its own x and z) is the
// truth; its x0..z1 only bound it. A polygon slab carries `poly`, its x0..z1 bounding it too. A turn `a` takes the box's
// own x axis to (cos a, sin a) in the world's x and z (so a mesh drawing it turns by rotation.y = -a).
const isPoly = a => Array.isArray(a) && a.length >= 3 && a.every(p => Array.isArray(p) && p.length === 2);
function inPoly(P, x, z) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const polyBounds = P => [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1]))];
// The corners of rect r turned by `a` about its centre (or about `pivot` [x, z]), in order s, e, n, w side.
function turnedCorners(r, a, pivot) {
  const [px, pz] = pivot || [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2], c = Math.cos(a), s = Math.sin(a);
  return [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([x, z]) => { const dx = x - px, dz = z - pz; return [px + dx * c - dz * s, pz + dx * s + dz * c]; });
}
// Points along an ellipse's arc round (cx, cz), radii rx and rz, from angle a0 to a1 (angles from +x toward +z), n steps.
const arcPoints = (cx, cz, rx, rz, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]; });
// A turned box from its centre, turn and half sizes (and y0, y1), bounded by x0..z1.
function turnedBox(cx, cz, a, hx, hz, y0, y1, extra) {
  const c = Math.cos(a), s = Math.sin(a), ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
  return { x0: cx - ex, x1: cx + ex, z0: cz - ez, z1: cz + ez, y0, y1, ob: { cx, cz, c, s, hx, hz }, ...extra };
}
const obLocal = (o, x, z) => { const dx = x - o.cx, dz = z - o.cz; return [dx * o.c + dz * o.s, -dx * o.s + dz * o.c]; };
const obWorld = (o, lx, lz) => [o.cx + lx * o.c - lz * o.s, o.cz + lx * o.s + lz * o.c];
// Whether (x, z) lies in box b's footprint grown by m (a turned box in its own frame; a polygon slab within m of it).
function boxHas(b, x, z, m = 0) {
  if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) return false;
  if (b.ob) { const o = b.ob, ex = x - o.cx, ez = z - o.cz; return Math.abs(ex * o.c + ez * o.s) <= o.hx + m && Math.abs(-ex * o.s + ez * o.c) <= o.hz + m; }
  if (b.poly) return inPoly(b.poly, x, z) || (m > 0 && polyDist(b.poly, x, z) <= m);
  return true;
}
// The distance from (x, z) to box b's footprint (0 inside it).
function boxDist(b, x, z) {
  if (b.ob) { const o = b.ob, ex = x - o.cx, ez = z - o.cz; return Math.hypot(Math.max(0, Math.abs(ex * o.c + ez * o.s) - o.hx), Math.max(0, Math.abs(-ex * o.s + ez * o.c) - o.hz)); }
  if (b.poly) return inPoly(b.poly, x, z) ? 0 : polyDist(b.poly, x, z);
  return Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1));
}
// The distance from (x, z) to a polygon's outline.
function polyDist(P, x, z) {
  let best = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
// The first fraction t in [t0, t1] of the segment from (x, z) by (dx, dz) inside polygon P, or Infinity.
function segPolyFrom(P, x, z, dx, dz, t0, t1) {
  if (inPoly(P, x + dx * t0, z + dz * t0)) return t0;
  let best = Infinity;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * dz - (az - z) * dx) / den;
    if (u >= 0 && u <= 1 && t >= t0 && t <= t1 && t < best) best = t;
  }
  return best;
}
// An area: a rect, a list of rects (a zone's trigger can be several rooms), or a polygon [[x, z], ...].
const inArea = (a, x, z) => isPoly(a) ? inPoly(a, x, z) : Array.isArray(a[0]) ? a.some(r => inRect(r, x, z)) : inRect(a, x, z);
// How far (x, z) lies outside an area (0 inside it); a number is a line along x, its inside past it.
const rectDist = (r, x, z) => Math.hypot(x - clamp(x, r[0], r[1]), z - clamp(z, r[2], r[3]));
const areaDist = (a, x, z) => typeof a === 'number' ? Math.max(0, a - x) : inArea(a, x, z) ? 0
  : isPoly(a) ? polyDist(a, x, z) : Array.isArray(a[0]) ? Math.min(...a.map(r => rectDist(r, x, z))) : rectDist(a, x, z);
// (pass 341) Who holds a `wakeZones` zone's fight: one of `party` standing in its place (its trigger, on its floor) starts
// it; once started it holds while one of them stays within CONFIG.level.fightHold m of that place, so a player who backs
// out of its gate or onto a stair mid-fight keeps its foes on him (the fort's walked home up to 3 times a run: their posts
// stand past their homeLeash from its gate, tools/fresh-play.cjs). Null once all are further, or dead; `z.fight` keeps it.
function zoneFighter(z, party) {
  const floor = z.floor ?? (z.actors.length ? z.actors[0].home.y : null), reach = late.CONFIG.height.reach + late.CONFIG.level.zoneFloorSlack;
  const inside = party.find(a => (typeof z.trigger === 'number' ? a.x > z.trigger : inArea(z.trigger, a.x, a.z)) && (floor === null || Math.abs(a.y - floor) <= reach));
  if (inside || !z.fight) return (z.fight = inside || null);
  // within reach of its floor, give or take a stair: a player dropped out of its foes' reach is out of the fight
  return (z.fight = party.find(a => areaDist(z.trigger, a.x, a.z) <= late.CONFIG.level.fightHold && (floor === null || Math.abs(a.y - floor) <= 2 * reach)) || null);
}
// The rect bounding an area.
const areaBounds = a => isPoly(a) ? polyBounds(a) : Array.isArray(a[0]) ? [Math.min(...a.map(r => r[0])), Math.max(...a.map(r => r[1])), Math.min(...a.map(r => r[2])), Math.max(...a.map(r => r[3]))] : a;
// The overlap of two rects, or null.
const rectAnd = (a, b) => {
  const r = [Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])];
  return r[0] < r[1] && r[2] < r[3] ? r : null;
};
// A row of houses filling rect r (a level's `houses`), cut across `along` ('x' or 'z') into lots of the given widths,
// each with the next eaves height from `eaves` (cycled) and any extra fields; their ridges run along the row.
// (pass 241) Houses fronting a line from a to b at its own angle (a street's or square's side), `depth` m deep on its
// right-hand side going from a to b (`side` -1: its left), cut into lots of the given widths (cycled to fill the line),
// each with the next eaves height (cycled): turned houses whose ridges run along the line.
const houseLine = (a, b, depth, lots, eaves, extra = {}, side = 1) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = uz * side, nz = -ux * side;
  const out = [], turn = Math.atan2(uz, ux);
  for (let s = 0, i = 0; s < len - 1.5; i++) {
    const w = Math.min(lots[i % lots.length], len - s), m = s + w / 2, cx = a[0] + ux * m + nx * depth / 2, cz = a[1] + uz * m + nz * depth / 2;
    out.push({ rect: [cx - w / 2, cx + w / 2, cz - depth / 2, cz + depth / 2], turn, eaves: eaves[i % eaves.length], ridge: 'x', ...extra });
    s += w;
  }
  return out;
};
const houseRow = (r, along, lots, eaves, extra = {}) => {
  let a = along === 'x' ? r[0] : r[2];
  return lots.map((w, i) => {
    const rect = along === 'x' ? [a, a + w, r[2], r[3]] : [r[0], r[1], a, a + w];
    a += w;
    return { rect, eaves: eaves[i % eaves.length], ridge: along, ...extra };
  });
};
// Whether (x, z) lies m or more inside one of the rooms: a rect, a turned rect or an outline (pass 241).
const insideRooms = (rooms, x, z, m = 0) => rooms.some(({ rect: r, outline, turn }) => {
  if (outline) return inPoly(outline, x, z) && polyDist(outline, x, z) >= m;
  let lx = x, lz = z;   // the point in a turned room's own frame
  if (turn) { const cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, c = Math.cos(turn), s = Math.sin(turn), dx = x - cx, dz = z - cz; lx = cx + dx * c + dz * s; lz = cz - dx * s + dz * c; }
  return lx >= r[0] + m && lx <= r[1] - m && lz >= r[2] + m && lz <= r[3] - m;
});
// A polygon slab's outline grown by m (mitred), kept on the slab per margin: the camera's boom asks every frame.
function grownPoly(b, m) {
  if (!(m > 0)) return b.poly;
  const cache = b.grown || (b.grown = new Map());
  let G = cache.get(m);
  if (G) return G;
  const P = b.poly, n = P.length;
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  const k = area > 0 ? 1 : -1, nrm = (a, c) => { const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l * k, -dx / l * k]; };
  G = P.map((p, i) => {
    const a = nrm(P[(i + n - 1) % n], p), c = nrm(p, P[(i + 1) % n]), d = Math.max(0.25, 1 + a[0] * c[0] + a[1] * c[1]);
    return [p[0] + (a[0] + c[0]) / d * m, p[1] + (a[1] + c[1]) / d * m];
  });
  cache.set(m, G);
  return G;
}
// A turned box's footprint in its own frame, for the segment tests (reused: they run per solid every frame).
const OB_SEG = { x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0 };
// Fraction (0..1) along the segment from (x, z) by (dx, dz) where it first enters box b grown by m; Infinity if never.
function segBox(x, z, dx, dz, b, m = 0) {
  if (b.ob) {
    const o = b.ob, ex = x - o.cx, ez = z - o.cz;
    OB_SEG.x0 = -o.hx; OB_SEG.x1 = o.hx; OB_SEG.z0 = -o.hz; OB_SEG.z1 = o.hz;
    return segBox(ex * o.c + ez * o.s, -ex * o.s + ez * o.c, dx * o.c + dz * o.s, -dx * o.s + dz * o.c, OB_SEG, m);
  }
  if (b.poly) return segPolyFrom(grownPoly(b, m), x, z, dx, dz, 0, 1);
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[x, dx, b.x0 - m, b.x1 + m], [z, dz, b.z0 - m, b.z1 + m]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    let a = (lo - p) / d, c = (hi - p) / d;
    if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c);
    if (t0 > t1) return Infinity;
  }
  return t0;
}
// The same in 3D: from (x, y, z) by (dx, dy, dz). A box without y0/y1 spans every height.
function segBox3(x, y, z, dx, dy, dz, b, m = 0) {
  if (b.ob) {   // in the turned box's own frame
    const o = b.ob, ex = x - o.cx, ez = z - o.cz;
    OB_SEG.x0 = -o.hx; OB_SEG.x1 = o.hx; OB_SEG.z0 = -o.hz; OB_SEG.z1 = o.hz; OB_SEG.y0 = b.y0; OB_SEG.y1 = b.y1;
    return segBox3(ex * o.c + ez * o.s, y, -ex * o.s + ez * o.c, dx * o.c + dz * o.s, dy, -dx * o.s + dz * o.c, OB_SEG, m);
  }
  if (b.poly) {   // a polygon slab: its height band, then the first point in that band inside the polygon
    let t0 = 0, t1 = 1;
    if (Math.abs(dy) < 1e-9) { if (y < b.y0 - m || y > b.y1 + m) return Infinity; }
    else { let a = (b.y0 - m - y) / dy, c = (b.y1 + m - y) / dy; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return Infinity; }
    return segPolyFrom(grownPoly(b, m), x, z, dx, dz, t0, t1);
  }
  let t0 = 0, t1 = 1, lo, hi, a, c;
  for (let i = 0; i < 3; i++) {
    let p, d;
    if (i === 0) { p = x; d = dx; lo = b.x0 - m; hi = b.x1 + m; }
    else if (i === 1) { p = z; d = dz; lo = b.z0 - m; hi = b.z1 + m; }
    else { if (b.y0 === undefined) break; p = y; d = dy; lo = b.y0 - m; hi = b.y1 + m; }
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    a = (lo - p) / d; c = (hi - p) / d;
    if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return Infinity;
  }
  return t0;
}

late.register({ get canParryAttack() { return canParryAttack; }, set canParryAttack(v) { canParryAttack = v; }, get canParryHit() { return canParryHit; }, set canParryHit(v) { canParryHit = v; }, get EffectComposer() { return EffectComposer; }, get RenderPass() { return RenderPass; }, get UnrealBloomPass() { return UnrealBloomPass; }, get ShaderPass() { return ShaderPass; }, get OutputPass() { return OutputPass; }, get Pass() { return Pass; }, get FullScreenQuad() { return FullScreenQuad; }, get mergeGeometries() { return mergeGeometries; }, get mergeVertices() { return mergeVertices; }, get rand() { return rand; }, get lerp() { return lerp; }, get clamp() { return clamp; }, get hullHalfBeam() { return hullHalfBeam; }, get hullDeckOutline() { return hullDeckOutline; }, set hullDeckOutline(v) { hullDeckOutline = v; }, get steerKeys() { return steerKeys; }, set steerKeys(v) { steerKeys = v; }, get ease() { return ease; }, get angDiff() { return angDiff; }, get turnToward() { return turnToward; }, get isInFront() { return isInFront; }, get BODY_HEIGHT() { return BODY_HEIGHT; }, get statureHeight() { return statureHeight; }, get overheadY() { return overheadY; }, get warned() { return warned; }, get warnOnce() { return warnOnce; }, get inRect() { return inRect; }, get isPoly() { return isPoly; }, get inPoly() { return inPoly; }, set inPoly(v) { inPoly = v; }, get polyBounds() { return polyBounds; }, get turnedCorners() { return turnedCorners; }, set turnedCorners(v) { turnedCorners = v; }, get arcPoints() { return arcPoints; }, get turnedBox() { return turnedBox; }, set turnedBox(v) { turnedBox = v; }, get obLocal() { return obLocal; }, get obWorld() { return obWorld; }, get boxHas() { return boxHas; }, set boxHas(v) { boxHas = v; }, get boxDist() { return boxDist; }, set boxDist(v) { boxDist = v; }, get polyDist() { return polyDist; }, set polyDist(v) { polyDist = v; }, get segPolyFrom() { return segPolyFrom; }, set segPolyFrom(v) { segPolyFrom = v; }, get inArea() { return inArea; }, get rectDist() { return rectDist; }, get areaDist() { return areaDist; }, get zoneFighter() { return zoneFighter; }, set zoneFighter(v) { zoneFighter = v; }, get areaBounds() { return areaBounds; }, get rectAnd() { return rectAnd; }, get houseLine() { return houseLine; }, get houseRow() { return houseRow; }, get insideRooms() { return insideRooms; }, get grownPoly() { return grownPoly; }, set grownPoly(v) { grownPoly = v; }, get OB_SEG() { return OB_SEG; }, get segBox() { return segBox; }, set segBox(v) { segBox = v; }, get segBox3() { return segBox3; }, set segBox3(v) { segBox3 = v; } });
export { canParryAttack, canParryHit, EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass, Pass, FullScreenQuad, mergeGeometries, mergeVertices, rand, lerp, clamp, hullHalfBeam, hullDeckOutline, steerKeys, ease, angDiff, turnToward, isInFront, BODY_HEIGHT, statureHeight, overheadY, warned, warnOnce, inRect, isPoly, inPoly, polyBounds, turnedCorners, arcPoints, turnedBox, obLocal, obWorld, boxHas, boxDist, polyDist, segPolyFrom, inArea, rectDist, areaDist, zoneFighter, areaBounds, rectAnd, houseLine, houseRow, insideRooms, grownPoly, OB_SEG, segBox, segBox3 };
