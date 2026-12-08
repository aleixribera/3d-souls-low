// An island, generated from its seed and recipe (No Man's Sky style): the coastline, the land's height, the places
// worth stopping for (camps, chests, landmarks, the dock, a fort), the paths between them, and every foe's record
// (who it is: archetype, region, seed, home; never a finished copy). The same seed and recipe give the same island.
// A new island is a new file in src/ow/data/islands; a new kind of island is a new recipe file.
//
// Simulation code: no DOM, no Three. Pure.
import { Rng, derive, ringNoise, sampleRing } from './rng.ts';
import type { OwData, IslandDef, Recipe, Modifier, Weights, CaptainDef } from './data.ts';
import { makeCaptain } from './captain.ts';

export type PoiKind = 'dock' | 'camp' | 'chest' | 'landmark' | 'fort' | 'tower' | 'wreck' | 'ruin' | 'totem' | 'town';
export interface Poi { id: string; kind: PoiKind; x: number; z: number; /** worth stopping for (the density check) */ worth: boolean; camp?: number }
export interface FoeRecord {
  id: string; island: string; archetype: string; region: string; seed: number; x: number; z: number; camp: number; captain?: string;
  /** a patrol's trail (an index into the island's paths), its start along it (m) and its place beside the leader (m) */
  patrol?: number; phase?: number; side?: number;
  /** a bodyguard of this warchief or overlord: tougher, and never waits his turn */
  guard?: string;
}
export interface Path { a: number; b: number; pts: number[]; length: number }
export interface Prop { kind: string; x: number; z: number; yaw: number; s: number }
/** A building: an upright box (centre, turn, half width along its local x, half depth along z, wall height) a body
 *  cannot walk through. `town` is the index of its town in `Island.towns`. */
export interface Block { x: number; z: number; yaw: number; hw: number; hd: number; h: number; town: number; colour: number; roof: number }
/** A town: its plaza (centre, turn, half sizes) and how far its houses reach. */
export interface Town { x: number; z: number; yaw: number; pw: number; pd: number; reach: number; streets: number[][] }

export interface Island {
  id: string; name: string; recipe: string; seed: number; x: number; z: number;
  placeholder: boolean;
  radius: number; height: number;
  coast: Float32Array;
  bumps: Float32Array;
  modifiers: string[];
  look: Recipe['look'] & { fog: number };
  sight: number; attackRate: number;
  /** Trait weights every foe here gets on top (from the modifiers). */
  traits: Weights;
  pois: Poi[];
  paths: Path[];
  foes: FoeRecord[];
  props: Prop[];
  dock: { x: number; z: number; yaw: number };
  captain?: string;
  /** captains generated for this island (their memories are in the save by id) */
  captains: CaptainDef[];
  /** A fort's walled yard: centre, wall radius, the gate's bearing (atan2(dx, dz) from the centre) and the yard's level. */
  fort?: { x: number; z: number; r: number; gate: number; h: number };
  /** the biome the island drew from its recipe (its own colours and trees), if the recipe has biomes */
  biome?: string;
  /** towns and their buildings (walls the player and foes go round) */
  towns: Town[]; blocks: Block[];
}

/** The fort's walls: radius (m) and the gate's half-width as an angle (tools/blender/ow_parts.py's poi-fort). */
export const FORT_R = 15, FORT_GATE = 0.27;

const TAU = Math.PI * 2;
const PLACEHOLDER_R = 14;

/** The placeholder start at sea: a raft. */
function placeholder(def: IslandDef): Island {
  return {
    id: def.id, name: def.name, recipe: '', seed: 0, x: def.x, z: def.z, placeholder: true, radius: PLACEHOLDER_R, height: 0.4,
    coast: new Float32Array([0]), bumps: new Float32Array(8), modifiers: [], sight: 1, attackRate: 1, traits: {},
    look: { grass: '#8a6a44', sand: '#8a6a44', rock: '#6a5a44', trees: 0, rocks: 0, tree: '', fog: 0 },
    pois: [], paths: [], foes: [], props: [], captains: [], towns: [], blocks: [], dock: { x: def.x, z: def.z + PLACEHOLDER_R + 4, yaw: 0 },
  };
}

/** The coast's distance from the centre at bearing `a` (radians, atan2(dx, dz)). */
export function coastAt(I: Island, a: number): number {
  if (I.placeholder) return I.radius;
  return I.radius * (1 + sampleRing(I.coast, a / TAU));
}

// A cheap, smooth 2-D value noise from the island's bump table (no allocation).
function bump(I: Island, x: number, z: number): number {
  const b = I.bumps;
  return (Math.sin(x * 0.021 + b[0] * 6) * Math.cos(z * 0.017 + b[1] * 6) + Math.sin((x + z) * 0.043 + b[2] * 6) * 0.5
    + Math.cos((x - z) * 0.009 + b[3] * 6) * 0.8) / 2.3;
}

/** The ground's height (m, sea level 0) at world (x, z), on or near `I`. Below the sea past the coast. */
export function heightAt(I: Island, x: number, z: number): number {
  const dx = x - I.x, dz = z - I.z, r = Math.hypot(dx, dz);
  if (I.placeholder) return r <= I.radius ? 0.4 : -3;
  const c = coastAt(I, Math.atan2(dx, dz)), s = r / c;
  if (s >= 1) return -0.4 - (s - 1) * 30;
  const F = I.fort;
  if (F) {
    const fd = Math.hypot(x - F.x, z - F.z);
    if (fd < F.r + 10) { const w = Math.min(1, (F.r + 10 - fd) / 6), k = w * w * (3 - 2 * w); return land(I, x, z, s, c) * (1 - k) + F.h * k; }
  }
  return land(I, x, z, s, c);
}

function land(I: Island, x: number, z: number, s: number, c: number): number {
  // a beach about 14 m wide whatever the island's size, then the land rises toward the middle with rolling bumps
  const beach = 1 - 14 / c;
  if (s > beach) return 0.6 - (s - beach) / (1 - beach);
  const inland = Math.min(1, (beach - s) / 0.75), rise = inland * inland * (3 - 2 * inland), b = bump(I, x, z);
  return 0.6 + rise * (I.height * (0.8 + 0.2 * b) + b * 1.5);
}

/** A body of radius `rad` at (x, z) pushed out of the island's walls (the fort's ring, all but its gate): writes the
 *  pushed position into `out`. Returns whether it was pushed. */
export function wallPush(I: Island, x: number, z: number, rad: number, out: { x: number; z: number }): boolean {
  out.x = x; out.z = z;
  if (I.blocks.length && blockPush(I, x, z, rad, out)) return true;
  const F = I.fort;
  if (!F) return false;
  const dx = x - F.x, dz = z - F.z, d = Math.hypot(dx, dz), half = 0.8 + rad;
  if (Math.abs(d - F.r) >= half || d < 1e-6) return false;
  const a = Math.atan2(dx, dz), off = Math.atan2(Math.sin(a - F.gate), Math.cos(a - F.gate));
  if (Math.abs(off) < FORT_GATE) return false;
  const to = d < F.r ? F.r - half : F.r + half;
  out.x = F.x + dx / d * to; out.z = F.z + dz / d * to;
  return true;
}

/** Whether (x, z) is a town's paved ground: its plaza or one of its streets (about 5 m wide), or under a house. */
export function townGround(I: Island, x: number, z: number): boolean {
  for (const T of I.towns) {
    if (Math.abs(x - T.x) > T.reach + 4 || Math.abs(z - T.z) > T.reach + 4) continue;
    const dx = x - T.x, dz = z - T.z, c = Math.cos(T.yaw), s = Math.sin(T.yaw);
    if (Math.abs(dx * c - dz * s) < T.pw + 1 && Math.abs(dx * s + dz * c) < T.pd + 1) return true;
    for (const st of T.streets) for (let k = 2; k < st.length; k += 2) {
      const ax = st[k - 2], az = st[k - 1], ex = st[k] - ax, ez = st[k + 1] - az, l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
      if (Math.hypot(x - ax - ex * t, z - az - ez * t) < 2.6) return true;
    }
    for (const b of I.blocks) {
      if (b.town !== I.towns.indexOf(T)) continue;
      const bx = x - b.x, bz = z - b.z, bc = Math.cos(b.yaw), bs = Math.sin(b.yaw);
      if (Math.abs(bx * bc - bz * bs) < b.hw + 0.5 && Math.abs(bx * bs + bz * bc) < b.hd + 0.5) return true;
    }
  }
  return false;
}

/** Out of a building: the nearest point outside any block (grown by `rad`) that (x, z) stands in. */
function blockPush(I: Island, x: number, z: number, rad: number, out: { x: number; z: number }): boolean {
  let near = false;
  for (const T of I.towns) if (Math.abs(x - T.x) < T.reach + 6 && Math.abs(z - T.z) < T.reach + 6) { near = true; break; }
  if (!near) return false;
  let moved = false;
  for (const b of I.blocks) {
    const dx = out.x - b.x, dz = out.z - b.z;
    if (Math.abs(dx) > b.hw + b.hd + rad + 1 || Math.abs(dz) > b.hw + b.hd + rad + 1) continue;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c;
    const ex = b.hw + rad - Math.abs(lx), ez = b.hd + rad - Math.abs(lz);
    if (ex <= 0 || ez <= 0) continue;
    let nx = lx, nz = lz;
    if (ex < ez) nx = Math.sign(lx || 1) * (b.hw + rad); else nz = Math.sign(lz || 1) * (b.hd + rad);
    out.x = b.x + nx * c + nz * s; out.z = b.z - nx * s + nz * c; moved = true;
  }
  return moved;
}

/** The way from (ax, az) toward (bx, bz) round the island's walls: the point to head for now, written into `out` (the
 *  gate when the two are on either side of the fort's wall, else the goal itself). */
export function route(I: Island, ax: number, az: number, bx: number, bz: number, out: { x: number; z: number }): void {
  out.x = bx; out.z = bz;
  const F = I.fort;
  if (!F) return;
  const da = Math.hypot(ax - F.x, az - F.z), db = Math.hypot(bx - F.x, bz - F.z);
  if ((da < F.r) === (db < F.r)) return;
  const gx = F.x + Math.sin(F.gate) * F.r, gz = F.z + Math.cos(F.gate) * F.r;
  if (Math.hypot(ax - gx, az - gz) < 2.5) return;   // in the gateway: straight on
  // the gate's near side first, then through
  const side = da < F.r ? -3 : 3;
  out.x = F.x + Math.sin(F.gate) * (F.r + side); out.z = F.z + Math.cos(F.gate) * (F.r + side);
  if (Math.hypot(ax - out.x, az - out.z) < 1.5) { out.x = gx; out.z = gz; }
}

/** Whether (x, z) is land a body can stand on (inside the coast). */
export function onLand(I: Island, x: number, z: number, margin = 0): boolean {
  const dx = x - I.x, dz = z - I.z;
  return Math.hypot(dx, dz) <= coastAt(I, Math.atan2(dx, dz)) - margin;
}

function modsOf(d: OwData, R: Recipe, rng: Rng): Modifier[] {
  const n = rng.int(R.modifiers.count[0], R.modifiers.count[1]), pool = [...R.modifiers.pool].sort(), out: Modifier[] = [];
  for (let i = 0; i < n && pool.length; i++) out.push(d.modifiers.get(pool.splice(Math.floor(rng.next() * pool.length), 1)[0])!);
  return out.sort((a, b) => a.id < b.id ? -1 : 1);
}

/** Generates island `def` from its recipe and seed. */
export function generateIsland(d: OwData, def: IslandDef): Island {
  if (def.placeholder) return placeholder(def);
  const R0 = d.recipes.get(def.recipe!)!, R = def.region ? { ...R0, region: def.region } : R0, seed = def.seed!;
  const shape = new Rng(derive(seed, 'shape')), place = new Rng(derive(seed, 'places'));
  const L = def.layout;
  const mods = L ? (L.modifiers || []).map(id => d.modifiers.get(id)!) : modsOf(d, R, new Rng(derive(seed, 'modifiers')));
  const mul = (k: 'camps' | 'chests' | 'landmarks') => mods.reduce((m, x) => m * (x[k] ?? 1), 1);
  const radius = L ? L.radius : shape.range(R.radius[0], R.radius[1]);
  const coast = ringNoise(shape, 9);
  for (let i = 0; i < coast.length; i++) coast[i] *= R.coastNoise;
  const handCoast = L?.coast ? Float32Array.from(L.coast) : null;
  const bumps = new Float32Array(8); for (let i = 0; i < 8; i++) bumps[i] = shape.next();
  // the biome: the recipe's look, varied (a hand-made island keeps its own)
  const B = !L && R.biomes?.length ? (() => { const br = new Rng(derive(seed, 'biome')), w: Weights = {}; for (const b of R.biomes!) w[b.id] = b.weight; const id = br.weighted(w); return R.biomes!.find(b => b.id === id)!; })() : undefined;
  const traits: Weights = {};
  for (const m of mods) for (const [t, w] of Object.entries(m.traits || {})) traits[t] = (traits[t] || 0) + w;
  const I: Island = {
    id: def.id, name: def.name, recipe: R.id, seed, x: def.x, z: def.z, placeholder: false, radius, height: L ? L.height : R.height, coast: handCoast || coast, bumps,
    modifiers: mods.map(m => m.id), traits,
    look: { ...R.look, ...B?.look, ...L?.look, fog: mods.reduce((f, m) => Math.max(f, m.fog ?? 0), 0) },
    sight: mods.reduce((s, m) => s * (m.sight ?? 1), 1), attackRate: mods.reduce((s, m) => s * (m.attackRate ?? 1), 1),
    pois: [], paths: [], foes: [], props: [], dock: { x: 0, z: 0, yaw: 0 }, captain: def.captain, captains: [], towns: [], blocks: [], biome: B?.id,
  };
  // The dock: on the coast facing the start of the sea (0, 0), so the first landfall is on the near side.
  const jitter = shape.range(-0.4, 0.4), toStart = L ? L.dock * Math.PI / 180 : Math.atan2(-def.x, -def.z) + jitter, dc = coastAt(I, toStart);
  I.dock = { x: def.x + Math.sin(toStart) * (dc + 4), z: def.z + Math.cos(toStart) * (dc + 4), yaw: toStart };
  const area = Math.PI * radius * radius / 1e6;
  const taken: { x: number; z: number }[] = [];
  const add = (kind: Poi['kind'], x: number, z: number, worth: boolean, camp?: number) => {
    const p: Poi = { id: `${def.id}:${kind}:${I.pois.length}`, kind, x, z, worth, camp };
    I.pois.push(p); taken.push(p); return p;
  };
  add('dock', def.x + Math.sin(toStart) * (dc - 6), def.z + Math.cos(toStart) * (dc - 6), true);
  // Dart throwing inside the land, never closer than the recipe's spacing to another place.
  const spot = (minS: number, maxS: number, gap: number): { x: number; z: number } | null => {
    for (let tries = 0; tries < 60; tries++) {
      const a = place.next() * TAU, s = Math.sqrt(place.range(minS * minS, maxS * maxS));
      const x = def.x + Math.sin(a) * s * coastAt(I, a), z = def.z + Math.cos(a) * s * coastAt(I, a);
      if (taken.every(t => Math.hypot(t.x - x, t.z - z) >= gap)) return { x, z };
    }
    return null;
  };
  const fortAt = L?.places.find(q => q.kind === 'fort');
  if (L ? fortAt : R.fort) {
    const f = fortAt ? add('fort', def.x + fortAt.at[0], def.z + fortAt.at[1], true) : add('fort', def.x + place.range(-20, 20), def.z + place.range(-20, 20), true);
    // a level yard, its gate toward the dock (the way the player comes)
    const dock = I.pois[0];
    I.fort = { x: f.x, z: f.z, r: FORT_R, gate: Math.atan2(dock.x - f.x, dock.z - f.z), h: heightAt(I, f.x, f.z) };
  }
  if (!L && R.towns) {
    const tr = new Rng(derive(seed, 'towns')), n = tr.int(R.towns[0], R.towns[1]);
    for (let t = 0; t < n; t++) {
      const p = spot(0.25, 0.7, R.spacing * 1.3);
      if (p) town(I, tr, add('town', p.x, p.z, true), R.townSize || [10, 16], taken);
    }
  }
  const camps = Math.max(1, Math.round(R.campsPerKm2 * area * mul('camps')));
  const chests = Math.round(R.chestsPerKm2 * area * mul('chests'));
  const marks = Math.round(R.landmarksPerKm2 * area * mul('landmarks'));
  const markKind = (mods.find(m => m.landmarkKind)?.landmarkKind || R.landmarkKind) as Poi['kind'];
  const extra: [Poi['kind'], number][] = [];
  for (const m of mods) for (const [k, n] of Object.entries(m.poi || {})) extra.push([k as Poi['kind'], n]);
  const campSize = mods.reduce((s, m) => s + (m.campSize ?? 0), 0);
  // a hand-made island's places are where its layout puts them; a generated one's are thrown like darts
  const handSize = new Map<number, { size?: number; archetypes?: Weights }>();
  if (L) {
    let camp = 0;
    for (const q of L.places) {
      if (q.kind === 'fort') continue;
      const p = add(q.kind === 'landmark' ? markKind : q.kind, def.x + q.at[0], def.z + q.at[1], true, q.kind === 'camp' ? camp : undefined);
      if (q.kind === 'camp') handSize.set(camp++, { size: q.size, archetypes: q.archetypes });
      void p;
    }
  } else {
    let ci = 0;
    for (let i = 0; i < camps; i++) { const p = spot(0.15, 0.8, R.spacing); if (p) add('camp', p.x, p.z, true, ci++); }
    // raiders hold some towns: their camp in the plaza ("a fight on the beach, then in the town centre")
    const hr = new Rng(derive(seed, 'held-towns'));
    for (const T of I.towns) if (hr.next() < (R.townHeld ?? 0.6)) { const c: Poi = { id: `${def.id}:camp:${I.pois.length}`, kind: 'camp', x: T.x, z: T.z, worth: true, camp: ci++ }; I.pois.push(c); }
    for (let i = 0; i < marks; i++) { const p = spot(0.1, 0.85, R.spacing * 0.8); if (p) add(markKind, p.x, p.z, true); }
    for (const [k, n] of extra) for (let i = 0; i < n; i++) {
      const p = k === 'wreck' ? spot(0.86, 0.95, R.spacing * 0.6) : spot(0.2, 0.85, R.spacing * 0.7);
      if (p) add(k, p.x, p.z, true);
    }
    for (let i = 0; i < chests; i++) { const p = spot(0.1, 0.88, R.spacing * 0.6); if (p) add('chest', p.x, p.z, true); }
    // fill the holes the darts left: no spot inland is further than `spacing` * 2 from a place, so a walk in any
    // direction meets something (a walk across Palmrest's empty middle was a minute of nothing, 2026-12-08)
    const hole = R.spacing * 2, step = 30;
    for (let k = 0, made = 0; k < 10 && made < 8; k++) {
      let bx = 0, bz = 0, bd = 0;
      for (let gx = -radius; gx <= radius; gx += step) for (let gz = -radius; gz <= radius; gz += step) {
        const x = def.x + gx, z = def.z + gz, a = Math.atan2(gx, gz);
        if (Math.hypot(gx, gz) > coastAt(I, a) * 0.85) continue;
        let nd = Infinity; for (const t of taken) { const dd = Math.hypot(t.x - x, t.z - z); if (dd < nd) nd = dd; }
        if (nd > bd) { bd = nd; bx = x; bz = z; }
      }
      if (bd <= hole) break;
      add(made % 3 === 1 ? 'chest' : markKind, bx, bz, true); made++;
    }
  }
  // Paths: a tree joining every place (Prim's), each leg bent a little so it reads as a trail.
  const P = I.pois, n = P.length, inTree = new Uint8Array(n), best = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1);
  best[0] = 0;
  for (let k = 0; k < n; k++) {
    let u = -1; for (let i = 0; i < n; i++) if (!inTree[i] && (u < 0 || best[i] < best[u])) u = i;
    inTree[u] = 1;
    if (from[u] >= 0) I.paths.push(trail(I, place, from[u], u));
    for (let v = 0; v < n; v++) if (!inTree[v]) { const dd = Math.hypot(P[u].x - P[v].x, P[u].z - P[v].z); if (dd < best[v]) { best[v] = dd; from[v] = u; } }
  }
  // Foes: each camp's crew round its fire; a fort's garrison and the island's captain.
  const archetypes = R.archetypes;
  const crew = (camp: number, cx: number, cz: number, size: number, ring: number) => {
    const rng = new Rng(derive(seed, 'camp', camp)), kinds = handSize.get(camp)?.archetypes || archetypes;
    for (let j = 0; j < size; j++) {
      const a = j / size * TAU + rng.range(-0.3, 0.3), rr = rng.range(ring * 0.6, ring);
      I.foes.push({ id: `${def.id}:c${camp}:${j}`, island: def.id, archetype: rng.weighted(kinds), region: R.region, seed: derive(seed, `foe${camp}`, j),
        x: cx + Math.sin(a) * rr, z: cz + Math.cos(a) * rr, camp });
    }
  };
  for (const p of P) if (p.kind === 'camp') {
    const rng = new Rng(derive(seed, 'campsize', p.camp!));
    const n = rng.int(R.campSize[0], R.campSize[1]);
    crew(p.camp!, p.x, p.z, (handSize.get(p.camp!)?.size ?? n) + campSize, 7);
  }
  const fort = P.find(p => p.kind === 'fort');
  if (fort) {
    crew(999, fort.x, fort.z, R.campSize[1] + 1 + campSize, 11);
    if (def.captain) {
      const C = d.captains.get(def.captain) || def.bossDef!;
      I.foes.push({ id: `${def.id}:captain:${C.id}`, island: def.id, archetype: C.archetype, region: C.region, seed: C.seed, x: fort.x, z: fort.z + 3, camp: 999, captain: C.id });
      // a warchief's or an overlord's bodyguards stand at his shoulders (Shadow of War's: they fight at his side)
      if (C.rank === 'warchief' || C.rank === 'overlord') {
        const gr = new Rng(derive(seed, 'guards')), kinds = Object.keys(R.archetypes).includes('hulk') ? { hulk: 2, soldier: 1 } : R.archetypes;
        for (let j = 0; j < d.tuning.siege.guards; j++) I.foes.push({ id: `${def.id}:guard:${j}`, island: def.id, archetype: gr.weighted(kinds), region: C.region,
          seed: derive(seed, 'guard', j), x: fort.x + (j ? 2.5 : -2.5), z: fort.z + 2, camp: 999, guard: C.id });
      }
    }
  }
  // Patrols: small bands walking the longest trails, so a long walk meets someone (2026-12-08: a 400 m walk on Palmrest
  // was a minute and a half with nothing happening)
  if (!L && R.patrolsPerKm2 > 0) {
    const pr = new Rng(derive(seed, 'patrols')), legs = I.paths.map((_q, i) => i).filter(i => I.paths[i].length > 90).sort((a, b) => I.paths[b].length - I.paths[a].length);
    const n = Math.min(legs.length, Math.round(R.patrolsPerKm2 * area));
    for (let k = 0; k < n; k++) {
      const leg = legs[k], size = pr.int(R.patrolSize[0], R.patrolSize[1]), phase = pr.range(0, I.paths[leg].length * 2);
      for (let j = 0; j < size; j++) {
        const r: FoeRecord = { id: `${def.id}:p${k}:${j}`, island: def.id, archetype: pr.weighted(archetypes), region: R.region, seed: derive(seed, `patrol${k}`, j),
          x: 0, z: 0, camp: 500 + k, patrol: leg, phase: phase - j * 1.6, side: (j % 2 ? 1 : -1) * (0.8 + j * 0.5) };
        const at = patrolAt(I, r, 0, { x: 0, z: 0 }); r.x = at.x; r.z = at.z;
        I.foes.push(r);
      }
    }
  }
  // Generated captains: each leads the biggest camps, one camp each
  const capRange = L ? L.captains : R.captains;
  if (capRange) {
    const cr = new Rng(derive(seed, 'captains')), n = cr.int(capRange[0], capRange[1]);
    const camps = P.filter(p => p.kind === 'camp').sort((a, b) => a.camp! - b.camp!);
    for (let k = 0; k < Math.min(n, camps.length); k++) {
      const c = camps[Math.floor(k * camps.length / Math.max(1, n))], C = makeCaptain(d, R, def.id, seed, k);
      I.captains.push(C);
      I.foes.push({ id: `${def.id}:captain:${C.id}`, island: def.id, archetype: C.archetype, region: C.region, seed: C.seed, x: c.x + 2, z: c.z + 2, camp: c.camp!, captain: C.id });
    }
  }
  // Props: trees and rocks scattered on the land, kept off the places and paths' ends.
  const pr = new Rng(derive(seed, 'props'));
  const trees = Math.round(area * 420 * I.look.trees), rocks = Math.round(area * 160 * I.look.rocks);
  for (let i = 0; i < trees + rocks; i++) {
    const a = pr.next() * TAU, s = Math.sqrt(pr.range(0.01, 0.86 * 0.86)), c = coastAt(I, a);
    const x = def.x + Math.sin(a) * s * c, z = def.z + Math.cos(a) * s * c;
    const yaw = pr.next() * TAU, sc = pr.range(0.8, 1.3);
    if (P.some(p => Math.hypot(p.x - x, p.z - z) < (p.kind === 'fort' ? FORT_R + 9 : 9))) continue;
    if (I.towns.some(T => Math.hypot(T.x - x, T.z - z) < T.reach + 4)) continue;
    const kind = i >= trees ? 'prop-rock' : I.look.tree2 && pr.next() < (I.look.treeMix ?? 0.5) ? I.look.tree2 : I.look.tree;
    I.props.push({ kind, x, z, yaw, s: sc });
  }
  for (const p of P) if (p.kind !== 'dock' && p.kind !== 'town') {
    const yaw = pr.next() * TAU;
    // the fort's model has its gate on its local -z: turned so the gate faces the dock
    I.props.push({ kind: 'poi-' + p.kind, x: p.x, z: p.z, yaw: p.kind === 'fort' && I.fort ? I.fort.gate + Math.PI : yaw, s: 1 });
  }
  return I;
}

function trail(I: Island, rng: Rng, a: number, b: number): Path {
  const A = I.pois[a], B = I.pois[b], pts = [A.x, A.z];
  const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), nx = -dz / (L || 1), nz = dx / (L || 1);
  const bends = Math.max(1, Math.floor(L / 60));
  for (let i = 1; i <= bends; i++) {
    const t = i / (bends + 1), off = rng.range(-0.12, 0.12) * L;
    let x = A.x + dx * t + nx * off, z = A.z + dz * t + nz * off;
    if (!onLand(I, x, z, 6)) { x = A.x + dx * t; z = A.z + dz * t; }
    pts.push(x, z);
  }
  pts.push(B.x, B.z);
  let length = 0;
  for (let i = 2; i < pts.length; i += 2) length += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return { a, b, pts, length };
}

/** The density check (PLAN decision 8): walking at a run along the paths, the most and the mean seconds between two
 *  places worth stopping for. */
/** Where a patrol's foe walks at sim step `step` (back and forth along its trail at a walk); a camp's foe stays put. */
export const PATROL_SPEED = 1.7;
export function patrolAt(I: Island, r: FoeRecord, step: number, out: { x: number; z: number }): { x: number; z: number } {
  if (r.patrol === undefined) { out.x = r.x; out.z = r.z; return out; }
  const P = I.paths[r.patrol], pts = P.pts, L = P.length;
  let s = ((step / 60) * PATROL_SPEED + (r.phase ?? 0)) % (2 * L);
  if (s < 0) s += 2 * L;
  if (s > L) s = 2 * L - s;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2], az = pts[i - 1], bx = pts[i], bz = pts[i + 1], seg = Math.hypot(bx - ax, bz - az);
    if (s <= seg || i === pts.length - 2) {
      const t = seg > 0 ? Math.min(1, s / seg) : 0, nx = seg > 0 ? -(bz - az) / seg : 0, nz = seg > 0 ? (bx - ax) / seg : 0, o = r.side ?? 0;
      out.x = ax + (bx - ax) * t + nx * o; out.z = az + (bz - az) * t + nz * o;
      if (!onLand(I, out.x, out.z, 1.5)) { out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t; }
      return out;
    }
    s -= seg;
  }
  out.x = r.x; out.z = r.z; return out;
}

export function density(I: Island, run: number): { maxGap: number; meanGap: number; legs: number } {
  let max = 0, sum = 0;
  for (const p of I.paths) { const s = p.length / run; max = Math.max(max, s); sum += s; }
  return { maxGap: max, meanGap: I.paths.length ? sum / I.paths.length : 0, legs: I.paths.length };
}

/** House colours (walls, roofs): bright and mixed, as a harbour town of the Grand Line might be; never one tone. */
const WALLS = [0xf2ead8, 0xe8d6b0, 0xf0c9a0, 0xd9e6e8, 0xf4e3c3, 0xe7c7c7, 0xcfdcb8];
const ROOFS = [0xb5482e, 0x2f6fa8, 0x3a8a6a, 0xc0862a, 0x8a3a5a, 0xd06a3a, 0x40507a];

/** A town round its plaza at `p`: a plaza of its own shape, three to five streets leaving it at uneven angles, houses
 *  along both sides of each street at their own small turns, kept on land and off each other and the island's places. */
function town(I: Island, r: Rng, p: Poi, size: [number, number], taken: { x: number; z: number }[]): void {
  const yaw = r.next() * TAU, pw = r.range(7, 11), pd = r.range(6, 10), ti = I.towns.length;
  const T: Town = { x: p.x, z: p.z, yaw, pw, pd, reach: 0, streets: [] };
  I.towns.push(T);
  const want = r.int(size[0], size[1]), others = I.pois.filter(q => q !== p);
  const fits = (b: Block) => {
    if (!onLand(I, b.x, b.z, 6)) return false;
    // off the plaza (in its own frame) and off the streets' middles
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = b.x - T.x, dz = b.z - T.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < pw + b.hw + 1 && Math.abs(lz) < pd + b.hd + 1) return false;
    for (const q of others) if (Math.hypot(q.x - b.x, q.z - b.z) < 12) return false;
    for (const o of I.blocks) if (Math.hypot(o.x - b.x, o.z - b.z) < Math.max(o.hw, o.hd) + Math.max(b.hw, b.hd) + 1.2) return false;
    return true;
  };
  const streets = r.int(3, 5), made: Block[] = [];
  for (let k = 0; k < streets && made.length < want; k++) {
    const a = yaw + k * TAU / streets + r.range(-0.35, 0.35), len = r.range(26, 44), bend = r.range(-0.25, 0.25);
    const pts: number[] = [T.x, T.z];
    let x = T.x, z = T.z, h = a;
    for (let d = 0; d < len; d += 6) { h += bend / (len / 6); x += Math.sin(h) * 6; z += Math.cos(h) * 6; pts.push(x, z); }
    T.streets.push(pts);
    // houses both sides, every 8 to 11 m, set back from the street, each at its own small turn
    for (let j = 2; j < pts.length / 2 && made.length < want; j++) {
      const sx = pts[j * 2], sz = pts[j * 2 + 1], dir = Math.atan2(sx - pts[j * 2 - 2], sz - pts[j * 2 - 1]);
      for (const side of [-1, 1]) {
        if (r.next() < 0.25 || made.length >= want) continue;
        const hw = r.range(2.4, 3.8), hd = r.range(2.2, 3.4), off = 4 + hd + r.range(0, 1.2);
        const b: Block = { x: sx + Math.cos(dir) * side * off, z: sz - Math.sin(dir) * side * off, yaw: dir - side * Math.PI / 2 + r.range(-0.18, 0.18), hw, hd, h: r.range(3.2, 5.6), town: ti,
          colour: WALLS[r.int(0, WALLS.length - 1)], roof: ROOFS[r.int(0, ROOFS.length - 1)] };
        if (!fits(b)) continue;
        I.blocks.push(b); made.push(b);
        T.reach = Math.max(T.reach, Math.hypot(b.x - T.x, b.z - T.z) + Math.max(hw, hd));
      }
    }
  }
  T.reach = Math.max(T.reach, Math.hypot(pw, pd));
  // other places keep clear of the houses
  for (const b of made) taken.push({ x: b.x, z: b.z });
}
