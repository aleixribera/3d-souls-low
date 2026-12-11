// The open world's simulation: one sea, its islands, the ship, the player and every foe near the player, stepped at a
// fixed 1/60 s. Deterministic given its seed, its data and the inputs; no DOM, no Three, no clock of its own, so it
// runs the same in the page's Worker (src/ow/sim/worker.ts), in Node (the bench and the tests) and later on a server.
// Rendering only reads it: `snapshot` packs what a frame needs into one Float32Array, and `events` says what happened.
//
// Scale (PLAN decision 3): islands are generated only when the ship comes near, and their foes are records (who each
// one is, never a finished copy) until the player is close: then a record wakes into one of a fixed pool of active
// foes, built from its archetype, region variant and seed. Far records cost nothing per step.
import { Rng, derive } from './rng.ts';
import { reachOf, type IslandDef, type OwData, type Moveset, type AttackDef, type CaptainDef, type ShipPart } from './data.ts';
import { generateIsland, heightAt, onLand, coastAt, density, wallPush, route, patrolAt, PATROL_SPEED, type Island, type FoeRecord } from './island.ts';
import { buildFoe, type FoeBuild } from './foes.ts';
import { levelOf, rollGear, applySkills, cannotLearn, cannotUpgrade, type GearItem, type TreePoints, type Worn, type ShipLevels } from './progress.ts';
import { bountyTier, risenDef, riseSeed, type Risen } from './nemesis.ts';
import { makeBoss } from './boss.ts';
import { freshMemory, greeting, remember, captainRules, captainHp, type CaptainMemory, type CaptainRules, type Outcome } from './captain.ts';
import { MightMeter } from '../../sim/combat/might.ts';
import { stunLanded, stunReel, braceStep, type StunDef } from '../../sim/combat/stun.ts';
import { zipTarget, angDiff } from '../../sim/combat/targets.ts';

export const DT = 1 / 60;
/** places found by walking up to them */
const MARKS = new Set(['landmark', 'tower', 'wreck', 'ruin', 'totem', 'town']);

/** Buttons, as edges this step (`press`) and held (`hold`). The page maps the bind table's actions onto these. */
export const BTN = { attack: 1, counter: 2, dodge: 4, stun: 8, execute: 16, blast: 32, interact: 64, jump: 128 } as const;
export interface Input { mx: number; mz: number; press: number; hold: number }

/** A foe's state. */
export const FS = { IDLE: 0, CIRCLE: 1, WINDUP: 2, ACTIVE: 3, FOLLOW: 4, RECOVER: 5, STAGGER: 6, STUN: 7, DOWN: 8, FLEE: 9, DEAD: 10, HOME: 11 } as const;
/** The player's state. */
export const PS = { FREE: 0, ZIP: 1, STRIKE: 2, COUNTER: 3, DODGE: 4, VAULT: 5, STUN: 6, EXECUTE: 7, BLAST: 8, HURT: 9, DEAD: 10, SAIL: 11, WHIFF: 12, GLANCE: 13, FLURRY: 14, GROUND: 15 } as const;
/** The sign over a foe's head: none, blue (counter it), red (dodge it). */
export const SIGN = { NONE: 0, BLUE: 1, RED: 2 } as const;

export interface Save {
  v: 1;
  xp: number;
  captains: Record<string, CaptainMemory>;
  chests: string[];
  found: string[];
  gear: GearItem[];
  trees: TreePoints;
  /** gear worn, by slot (added after v1's first saves: may be missing) */
  wear?: Worn;
  /** recruited captains: they sail and fight with the player (may be missing in older saves) */
  crew?: { id: string; island: string }[];
  /** salvage to upgrade the ship with, and its upgrade levels (goal 4: may be missing in older saves) */
  salvage?: number;
  ship?: ShipLevels;
  /** landmarks the player has walked up to (may be missing in older saves) */
  seen?: string[];
  /** the nemesis system (milestone 4; may be missing in older saves): captains risen from the ranks, islands held by a
   *  recruit (island -> captain), the player's bounty, and the step each held island last paid its tribute */
  risen?: Risen[];
  held?: Record<string, string>;
  bounty?: number;
  tribute?: Record<string, number>;
}
export const freshSave = (): Save => ({ v: 1, xp: 0, captains: {}, chests: [], found: [], gear: [], trees: { combat: [], will: [], sea: [] } });

export type WorldEvent = ({ h?: number }) & (
  | { type: 'build'; slot: number; build: FoeBuild; captain?: string; /** a boss's attacks (drawn from the library), and his name for the entrance */ moves?: Moveset; name?: string }
  | { type: 'free'; slot: number }
  | { type: 'hit'; slot: number; dmg: number; kind: HitKind | 'glance' }
  | { type: 'kill'; slot: number }
  | { type: 'hurt'; dmg: number; slot: number }
  | { type: 'stun'; slot: number; outcome: string }
  | { type: 'perfect' } | { type: 'deflect' }
  | { type: 'captain'; id: string; name: string; line: string; mood: string; strength: string; weakness: string; level: number; scars: number; /** an overlord's entrance title */ title?: string }
  | { type: 'captainDown'; id: string }
  | { type: 'enraged'; id: string; line: string }
  | { type: 'fear'; slot: number }
  | { type: 'vault'; slot: number }
  | { type: 'learned'; id: string }
  | { type: 'worn'; wear: Worn }
  | { type: 'loot'; gear: GearItem }
  | { type: 'broken'; slot: number; id: string }
  | { type: 'recruited'; id: string; name: string }
  | { type: 'xp'; amount: number; why: string }
  | { type: 'level'; level: number }
  | { type: 'found'; island: string; name: string; modifiers: string[] }
  | { type: 'chest'; poi: string; gear: GearItem }
  | { type: 'mark'; poi: string; kind: string }
  | { type: 'ambush'; n: number }
  | { type: 'alarm'; n: number }
  | { type: 'promoted'; id: string; name: string; island: string; why: Risen['why'] }
  | { type: 'bounty'; bounty: number; tier: string }
  | { type: 'held'; island: string; id: string; name: string }
  | { type: 'band'; kind: 'hunter' | 'rival'; n: number; id: string; name: string }
  | { type: 'tribute'; island: string; salvage: number }
  | { type: 'duel'; winner: string; winnerName: string; loser: string; loserName: string; island: string }
  | { type: 'betrayed'; id: string; name: string }
  | { type: 'board' } | { type: 'land'; island: string }
  | { type: 'died' } | { type: 'respawn' }
  | { type: 'storm'; ring: number; need: 'boss' | 'hull' }
  | { type: 'ring'; ring: number }
  | { type: 'tail'; def: IslandDef }
  | { type: 'upgraded'; part: ShipPart; level: number }
  | { type: 'save' });

/** Events about one hero (whose screen shows them): tagged with its index `h` in co-op. */
const HERO_EVENTS = new Set(['hurt', 'died', 'respawn', 'perfect', 'deflect', 'xp', 'level', 'learned', 'worn', 'loot', 'chest', 'mark', 'ambush', 'alarm', 'bounty', 'tribute', 'board', 'land', 'storm', 'ring', 'save']);

/** How a blow landed: a plain strike, a counter, a flurry hit on a stunned foe, an Execution (by Might or by combo), a
 *  Might Blast, or a ground execution on a foe that is down. */
export type HitKind = 'strike' | 'counter' | 'flurry' | 'execute' | 'blast' | 'ground' | 'ally';

/** An active foe: one of the pool's fixed slots, reused as records wake and sleep. */
export class Foe {
  readonly slot: number;
  live = false;
  rec: FoeRecord | null = null; recIndex = -1;
  b!: FoeBuild; moves!: Moveset; island!: Island;
  captain: CaptainDef | null = null; rules: CaptainRules | null = null;
  x = 0; y = 0; z = 0; yaw = 0; vx = 0; vz = 0; radius = 0.5;
  hp = 0; maxHp = 0;
  st: number = FS.IDLE; t = 0; stateTime = 0;
  atk: AttackDef | null = null; hit = 0; landed = false; red = false; blows = 0;
  cd = 0; alert = false; calm = 0;
  ang = 0; ring = 3; engaged = false;
  stunBrace = 0; stunFor = 0;
  /** flurry hits taken in this stun; s its shield stays turned after a vault; s left terrified; enraged once (captains) */
  flurried = 0; guardOff = 0; scared = 0; enraged = false;
  /** a coward that has run once and been caught or come back: it fights to the end now */
  nerve = false;
  /** a captain's run of plain strikes taken, and the step of the last */
  runHits = 0; runAt = 0;
  /** a captain beaten to his knees (recruit him or finish him); an ally fights for the player */
  broken = false; ally = false; foeOf: Foe | null = null;
  /** the hero it fights (co-op: the one it noticed; alone, always the player) */
  tgt: Hero | null = null;
  def: { hp: number; stun?: StunDef } = { hp: 1 };
  sinceStrike = 99;
  constructor(slot: number) { this.slot = slot; }
  alive(): boolean { return this.live && this.st !== FS.DEAD; }
  /** A target for the player's blows: any living foe, so a blow on one that has not seen him lands (and wakes it). */
  awake(): boolean { return this.alive(); }
  /** The blue sign shows: from the wind-up's start until `hold` s into the strike (counter.ts's rule for a foe that
   *  is no boss), on a blow that is not red. */
  sign(hold: number): number {
    if (this.st !== FS.WINDUP && !(this.st === FS.ACTIVE && this.t < hold * (this.rules?.counterWide ?? 1))) return SIGN.NONE;
    return this.red ? SIGN.RED : SIGN.BLUE;
  }
}

export interface Projectile { live: boolean; x: number; y: number; z: number; vx: number; vz: number; t: number; dmg: number; from: number }

/** A player in the world: their body, Might and tuning, and their own progression (xp, trees, gear). In co-op the
 *  world (islands, captains, chests, the ship) is the host's: hero 0's save. */
export class Hero {
  readonly i: number;
  save: Save;
  T!: OwData['tuning'];
  readonly might: MightMeter;
  input: Input = { mx: 0, mz: 0, press: 0, hold: 0 };
  /** the crowd's turn-taking round this hero: blows under way, and time since the last began */
  attackers = 0; sinceStart = 99;
  /** seconds ashore with no foe after this hero: a patrol comes looking past `world.ambushAfter` */
  quiet = 0;
  /** seconds ashore since the bounty's hunters last came */
  hunt = 0;
  /** seconds the current fight has gone on, and whether it has called for help yet */
  fightT = 0; called = false;
  readonly p = {
    x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, hp: 0, maxHp: 0, st: PS.FREE as number, t: 0, dur: 0,
    target: null as Foe | null, dirX: 0, dirZ: 1, combo: 0, sinceLanded: 99, landedThis: false, iframes: 0, sinceHurt: 99, stunCd: 0, dodgeCd: 0,
    queued: 0, queuedT: 0, comboSpent: 0, home: '' as string, island: null as Island | null, fromX: 0, fromZ: 0, toX: 0, toZ: 0,
    /** the strike under way: its index in `strike.moves`, its length, contact time and damage share (combo-ramped) */
    strike: 0, sTime: 0.32, sHit: 0.14, sDmg: 1,
  };
  constructor(i: number, save: Save) { this.i = i; this.save = save; this.might = new MightMeter(() => this.T.might); }
}

/** Snapshot layout (Float32Array): a header, then FOE_STRIDE floats per active foe, then the projectiles. */
/** what the HUD's objective line points at (snapshot out[32]) */
export const OBJ = { NONE: 0, CAMP: 1, CAPTAIN: 2, CHEST: 3, SHIP: 4, SAIL: 5, BOSS: 6, HULL: 7, MARK: 8 } as const;
/** s an overlord's entrance plays before his first blow (the page lets the player skip it) */
export const ENTRANCE = 2.5;
export const HEAD = 38, FOE_STRIDE = 14, PROJ_STRIDE = 4, MAX_PROJ = 32, MAX_HEROES = 4, HERO_STRIDE = 10;

export interface WorldOptions { seed: number; save?: Save | null; /** where the player starts, by island id (default: the placeholder) */ start?: string }

export class World {
  readonly d: OwData;
  /** The fight's tuning for this player: the data's, with the skills he has learned on it. */
  /** the players: hero 0 is the host, whose save is the world's; `h` is the one being stepped or viewed */
  readonly heroes: Hero[] = [];
  h!: Hero;
  get T(): OwData['tuning'] { return this.h.T; }
  set T(t: OwData['tuning']) { this.h.T = t; }
  get p(): Hero['p'] { return this.h.p; }
  get might(): MightMeter { return this.h.might; }
  /** the current hero's save (their xp, trees and gear) */
  get save(): Save { return this.h.save; }
  /** the world's save (captains, chests, islands found, the crew and the ship): the host's */
  get ws(): Save { return this.heroes[0].save; }
  readonly seed: number;
  readonly rng: Rng;
  step = 0;
  events: WorldEvent[] = [];
  // the sea
  readonly islands: Island[] = [];
  /** the sea's islands: the data's, then those the long tail has generated past the last ring (same order as `islands`) */
  readonly defs: IslandDef[] = [];
  /** the long tail's cells already generated, and the bosses rising there */
  private readonly tailDone = new Set<string>();
  private readonly tailBosses = new Map<string, CaptainDef>();
  private readonly made = new Map<string, Island>();
  readonly records: FoeRecord[] = [];
  /** per record: step it died at (-1 alive), slot it is active in (-1 asleep) */
  recDead: Int32Array = new Int32Array(0);
  recSlot: Int16Array = new Int16Array(0);
  /** per record: beaten at least once (a camp that refills is not the objective again) */
  recBeaten: Uint8Array = new Uint8Array(0);
  readonly ship = { x: 0, z: 0, yaw: 0, speed: 0, moored: '' as string };
  private stormAt = -1e9;
  private ringNow = 0;
  // the active foes
  readonly pool: Foe[] = [];
  readonly active: Foe[] = [];
  /** the player's crew on land: recruited captains, from the same pool, never in `active` (no one targets them) */
  readonly allies: Foe[] = [];
  private readonly free: number[] = [];
  private readonly proj: Projectile[] = [];
  // a uniform grid for body separation, rebuilt each step (no allocation)
  private readonly gHead = new Int32Array(1024);
  private readonly gNext: Int32Array;
  // the crowd's ring, sorted by bearing every few steps
  private readonly ringIdx: Int32Array;
  /** the captains fighting the player now (a risen one can join his old captain); the first has the health bar */
  private readonly fights: { foe: Foe; id: string }[] = [];
  private get captainFight(): { foe: Foe; id: string } | null { return this.fights[0] ?? null; }

  constructor(d: OwData, o: WorldOptions) {
    this.d = d; this.seed = o.seed; this.rng = new Rng(derive(o.seed, 'world'));
    this.h = new Hero(0, o.save ? structuredClone(o.save) : freshSave());
    this.heroes.push(this.h);
    this.T = this.tuned();
    const T = this.T;
    const N = T.world.maxActive;
    for (let i = 0; i < N; i++) { this.pool.push(new Foe(i)); this.free.push(N - 1 - i); }
    for (let i = 0; i < MAX_PROJ; i++) this.proj.push({ live: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, t: 0, dmg: 0, from: -1 });
    this.gNext = new Int32Array(N);
    this.ringIdx = new Int32Array(N);
    for (const def of d.islands) { this.defs.push(def); this.islands.push(this.islandStub(def.id)); }
    const start = d.islands.find(i => i.id === (o.start || '')) || d.islands.find(i => i.start) || d.islands.find(i => i.placeholder) || d.islands[0];
    const s = this.island(start.id);
    this.p.hp = this.p.maxHp = T.player.hp;
    this.spawnAt(s);
    this.ship.x = s.dock.x; this.ship.z = s.dock.z; this.ship.yaw = s.dock.yaw; this.ship.moored = s.id;
  }

  /** Pushes events, each about the current hero tagged with its index (co-op screens show only their own). */
  private ev(...es: WorldEvent[]): void {
    for (const e of es) { if (HERO_EVENTS.has(e.type)) e.h = this.h.i; this.events.push(e); }
  }

  /** A friend joins (co-op): a new hero with their own progression, beside the host (or aboard with them). */
  join(save: Save | null): Hero {
    if (this.heroes.length >= MAX_HEROES) throw new Error('the world is full');
    const host = this.heroes[0], h = new Hero(this.heroes.length, save ? structuredClone(save) : freshSave()), was = this.h;
    this.heroes.push(h); this.h = h;
    this.T = this.tuned();
    h.p.hp = h.p.maxHp = this.T.player.hp;
    const hp = host.p;
    if (hp.st === PS.SAIL) { Object.assign(h.p, { x: hp.x, z: hp.z, y: hp.y, yaw: hp.yaw, st: PS.SAIL, island: hp.island, home: hp.home }); }
    else { h.p.island = hp.island; h.p.home = hp.home; h.p.x = hp.x - Math.sin(hp.yaw) * 2; h.p.z = hp.z - Math.cos(hp.yaw) * 2; h.p.yaw = hp.yaw;
      h.p.y = hp.island ? heightAt(hp.island, h.p.x, h.p.z) : hp.y; }
    this.h = was;
    return h;
  }

  /** A friend leaves: their hero goes, the foes that fought them turn to another. Later heroes keep their order. */
  leave(i: number): void {
    if (i <= 0 || i >= this.heroes.length) return;
    const gone = this.heroes.splice(i, 1)[0];
    this.heroes.forEach((h, k) => { (h as { i: number }).i = k; });
    for (const e of this.active) if (e.tgt === gone) e.tgt = this.heroes[0];
    this.h = this.heroes[0];
  }

  // ---- islands and records ------------------------------------------------------------------------------------------

  /** A cheap stand-in until the island is generated (its centre and an outer bound), for the streamer and the map. */
  private islandStub(id: string): Island {
    const def = this.defs.find(i => i.id === id)!;
    const R = def.placeholder ? 14 : reachOf(this.d, def) * 1.35;
    return { id, name: def.name, recipe: def.recipe || '', seed: def.seed || 0, x: def.x, z: def.z, placeholder: !!def.placeholder, radius: R, height: 0,
      coast: new Float32Array(0), bumps: new Float32Array(8), modifiers: [], look: { grass: '', sand: '', rock: '', trees: 0, rocks: 0, tree: '', fog: 0 },
      sight: 1, attackRate: 1, traits: {}, pois: [], paths: [], foes: [], props: [], captains: [], towns: [], blocks: [], dock: { x: def.x, z: def.z, yaw: 0 } };
  }

  /** Island `id`, generated on first need. Its foes join the records. */
  island(id: string): Island {
    let I = this.made.get(id);
    if (I) return I;
    I = generateIsland(this.d, this.defs.find(i => i.id === id)!);
    this.made.set(id, I);
    const k = this.islands.findIndex(x => x.id === id);
    this.islands[k] = I;
    const base = this.records.length;
    for (const r of I.foes) this.records.push(r);
    const dead = new Int32Array(this.records.length).fill(-1), slot = new Int16Array(this.records.length).fill(-1);
    const beaten = new Uint8Array(this.records.length);
    dead.set(this.recDead); slot.set(this.recSlot); beaten.set(this.recBeaten);
    this.recDead = dead; this.recSlot = slot; this.recBeaten = beaten;
    void base;
    return I;
  }
  generated(id: string): boolean { return this.made.has(id); }

  /** The island under or nearest (x, z): the one whose coast is closest. */
  nearestIsland(x: number, z: number): Island {
    let best = this.islands[0], bd = Infinity;
    for (const I of this.islands) {
      const dd = Math.hypot(I.x - x, I.z - z) - I.radius;
      if (dd < bd) { bd = dd; best = I; }
    }
    return best;
  }

  private spawnAt(I: Island): void {
    const p = this.p;
    if (I.placeholder) { p.x = I.x; p.z = I.z + I.radius * 0.6; }
    else {
      // a few steps up the pier from the moored ship, so the camera behind the player clears its hull
      const dock = I.pois.find(q => q.kind === 'dock')!, dx = I.x - dock.x, dz = I.z - dock.z, dl = Math.hypot(dx, dz) || 1;
      p.x = dock.x + dx / dl * 6; p.z = dock.z + dz / dl * 6;
    }
    p.island = I; p.home = I.id; p.y = heightAt(I, p.x, p.z); p.st = PS.FREE; p.t = 0;
    // facing inland, or on the raft toward the ship
    p.yaw = I.placeholder ? Math.atan2(I.dock.x - p.x, I.dock.z - p.z) : Math.atan2(I.x - p.x, I.z - p.z) || 0;
  }

  // ---- the step -----------------------------------------------------------------------------------------------------

  /** One fixed step with the host's input (and, in co-op, each other hero's: `others[i]` is hero i + 1's). */
  tick(input: Input, others?: readonly Input[]): void {
    this.step++;
    const H = this.heroes, host = H[0];
    host.input = input;
    if (others) for (let i = 1; i < H.length; i++) H[i].input = others[i - 1] || IDLE;
    // islands near any hero generate ahead of arrival (cheap: a few ms each)
    if (this.step % 30 === 1) for (const I of this.islands) if (!this.made.has(I.id) && H.some(h => Math.hypot(I.x - h.p.x, I.z - h.p.z) - I.radius < 1500)) this.island(I.id);
    this.h = host;
    if (this.step % 15 === 1) this.wake();
    for (const h of H) { this.h = h; this.might.step(DT); h.sinceStart += DT; this.player(h.input); }
    for (const h of H) { this.h = h; this.crowd(); }
    for (let i = 0; i < this.active.length; i++) { const e = this.active[i]; this.h = e.tgt || host; this.foe(e); }
    this.h = host;
    for (let i = 0; i < this.allies.length; i++) this.ally(this.allies[i]);
    this.separate();
    this.projectiles();
    for (const h of H) {
      // each hero's own regeneration out of a fight
      const p = h.p, T = h.T;
      p.sinceHurt += DT;
      if (p.st !== PS.DEAD && p.sinceHurt > T.player.regen.wait && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + T.player.regen.rate * DT);
      p.sinceLanded += DT;
      if (p.sinceLanded > T.strike.comboWindow) p.combo = p.comboSpent = 0;
    }
    if (this.step % 15 === 2) for (const h of H) { this.h = h; this.discover(); this.ambush(); this.hunt(); this.alarm(); }
    this.h = host;
    for (let i = this.active.length - 1; i >= 0; i--) { const e = this.active[i]; if (e.st === FS.DEAD && e.t > 6) this.sleep(e); }
    for (const e of this.reborn.splice(0)) if (e.live && !e.captain) this.sleep(e);   // he wakes again as a captain
  }

  /** Records near the player wake into the pool; active foes far away and calm go back to sleep. */
  private wake(): void {
    const W = this.T.world, H = this.heroes;
    const near = (x: number, z: number) => { let b = Infinity; for (const h of H) b = Math.min(b, Math.hypot(x - h.p.x, z - h.p.z)); return b; };
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      const far = near(e.x, e.z) > W.deactivateAt;
      if (far && (!e.alert || (e.tgt || H[0]).p.st === PS.SAIL)) {
        if (e.captain && e.alert) this.endCaptainFight('fled', e);
        this.sleep(e);
      }
    }
    for (const I of this.made.values()) {
      if (I.placeholder || near(I.x, I.z) - I.radius > W.activateAt) continue;
      for (const r of I.foes) {
        const k = this.recIndexOf(r);
        if (this.recSlot[k] >= 0) continue;
        if (this.recDead[k] >= 0) {
          if (this.ws.held?.[I.id]) continue;   // a held island stays taken
          const cid = this.capOf(r), cm = cid ? this.ws.captains[cid] : undefined;
          if (cm && (cm.dead || cm.last === 'recruited')) continue;   // dead for good, or in the crew
          // the dead come back once the player has been away a while (a camp refills; a beaten captain returns)
          // a patrol walks again sooner, from out of sight (Shadow of War's roaming bands: a beaten island still has
          // something on its roads; the seventh review: "the chest stays 130 to 145 m away for a full minute")
          if (this.step - this.recDead[k] < 60 * 150 || near(r.x, r.z) < (r.patrol !== undefined ? W.patrolBack : W.deactivateAt)) continue;
          this.recDead[k] = -1;
          if (cid) this.recBeaten[k] = 0;   // he cheated death (or turned on the player): he is the objective again
        }
        const at = patrolAt(I, r, this.step, this.tmp);
        if (near(at.x, at.z) > W.activateAt) continue;
        if (!this.free.length) return;
        this.activate(r, k);
      }
    }
  }

  private recIndexOf(r: FoeRecord): number {
    // records are appended per island in order; cache the index on the record itself
    const any = r as FoeRecord & { _k?: number };
    if (any._k === undefined) any._k = this.records.indexOf(r);
    return any._k;
  }

  /** A record wakes: its foe is built from the data now (never stored). */
  activate(r: FoeRecord, k: number): Foe {
    const e = this.pool[this.free.pop()!], I = this.made.get(r.island)!;
    const cid = this.capOf(r), C = cid ? this.captainDef(cid) : null;
    const mem = C ? this.memory(C) : null;
    e.b = buildFoe(this.d, C?.boss ? C.archetype : r.archetype, C?.boss ? C.region : r.region, C?.boss ? C.seed : r.seed, I.traits, C?.pin ? C.pin : C?.weapon ? { weapon: C.weapon } : undefined);
    // a boss: his size and his attacks, drawn from the library (boss.ts)
    if (C?.scale) e.b.scale = C.scale;
    // a bodyguard: tougher, presses in without waiting his turn, never runs
    if (r.guard) e.b = { ...e.b, hp: Math.round(e.b.hp * this.T.siege.guardHp), ignoresTurns: true, fleeBelow: 0, fleeWhenAlone: -1, scale: e.b.scale * 1.08 };
    e.moves = C?.moves || this.d.movesets.get(e.b.moveset)!;
    e.live = true; e.rec = r; e.recIndex = k; e.island = I; e.captain = C;
    e.rules = C && mem ? captainRules(this.d, C, mem) : null;
    // the siege: an overlord is warded by each warchief of his ring still standing
    if (C && e.rules && C.rank === 'overlord') { const n = this.wardens(C.id).length; if (n) e.rules = { ...e.rules, damageTaken: e.rules.damageTaken * Math.max(this.T.siege.floor, 1 - this.T.siege.ward * n) }; }
    patrolAt(I, r, this.step, this.tmp);
    e.x = this.tmp.x; e.z = this.tmp.z; e.y = heightAt(I, e.x, e.z); e.yaw = this.rng.next() * Math.PI * 2; e.vx = e.vz = 0;
    e.maxHp = e.hp = C && mem ? Math.round(captainHp(C, mem, e.b.hp) * this.T.captain.hp) : e.b.hp;
    e.radius = 0.45 * e.b.scale * (C ? 1.2 : 1);
    e.st = FS.IDLE; e.t = 0; e.atk = null; e.cd = this.rng.range(0.3, 1.5); e.alert = false; e.calm = 0; e.engaged = false;
    e.stunBrace = 0; e.stunFor = 0; e.def = { hp: e.maxHp, stun: C ? { after: 0.0001 } : e.b.hp >= 80 ? { after: 0.5 } : undefined }; e.blows = 0; e.sinceStrike = 99;
    e.flurried = 0; e.guardOff = 0; e.scared = 0; e.enraged = false; e.nerve = false; e.runHits = 0; e.broken = false; e.ally = false; e.foeOf = null;
    if (C) e.def.stun = undefined;
    if (k >= 0) this.recSlot[k] = e.slot;
    this.active.push(e);
    this.ev({ type: 'build', slot: e.slot, build: e.b, captain: C?.id, moves: C?.moves, name: C?.drawn ? C.name : undefined });
    return e;
  }

  /** A fight set up on the spot (the bench, the tests): `n` foes of island `id`'s kinds, woken round the player and
   *  alerted. Each is a record like any other, so it is built from the data the same way. */
  spawnCrowd(n: number, id: string, seed: number, ring = 9): Foe[] {
    const I = this.island(id), R = this.d.recipes.get(I.recipe)!, rng = new Rng(derive(seed, 'crowd')), out: Foe[] = [];
    const base = this.records.length;
    for (let j = 0; j < n; j++) {
      const a = j / n * Math.PI * 2, rr = ring + (j % 4) * 2.5;
      let x = this.p.x + Math.sin(a) * rr, z = this.p.z + Math.cos(a) * rr;
      if (!onLand(I, x, z, 2)) { x = this.p.x + Math.sin(a) * 3; z = this.p.z + Math.cos(a) * 3; }
      this.records.push({ id: `${id}:crowd${seed}:${j}`, island: id, archetype: rng.weighted(R.archetypes), region: R.region, seed: derive(seed, 'f', j), x, z, camp: -1 - (seed % 1000) });
    }
    const dead = new Int32Array(this.records.length).fill(-1), slot = new Int16Array(this.records.length).fill(-1);
    dead.set(this.recDead); slot.set(this.recSlot); this.recDead = dead; this.recSlot = slot;
    for (let k = base; k < this.records.length && this.free.length; k++) {
      const e = this.activate(this.records[k], k);
      (this.records[k] as FoeRecord & { _k?: number })._k = k;
      e.alert = true; e.st = FS.CIRCLE; out.push(e);
    }
    return out;
  }

  /** Puts the player at (x, z) on island `id` (the bench, the tests, the dev menu). */
  teleport(id: string, x: number, z: number): void {
    const I = this.island(id), p = this.p;
    p.island = I; p.home = I.id; p.x = x; p.z = z; p.y = heightAt(I, x, z); p.st = PS.FREE; p.t = 0;
    p.yaw = Math.atan2(I.x - x, I.z - z) || 0;   // facing inland
  }

  /** Puts the player aboard the ship at sea at (x, z), heading `yaw` (the frames tool, the dev menu). */
  sailAt(x: number, z: number, yaw: number): void {
    const p = this.p, s = this.ship;
    for (const a of [...this.allies]) this.sleep(a);
    s.x = x; s.z = z; s.yaw = yaw; s.speed = 0; s.moored = '';
    p.st = PS.SAIL; p.t = 0; p.x = x; p.z = z; p.y = 1.6; p.yaw = yaw; p.island = this.nearestIsland(x, z);
  }

  private sleep(e: Foe): void {
    if (e.rec && e.recIndex >= 0) this.recSlot[e.recIndex] = -1;
    if (e.ally) { const j = this.allies.indexOf(e); if (j >= 0) this.allies.splice(j, 1); }
    e.live = false; e.rec = null; e.alert = false;
    for (const h of this.heroes) if (h.p.target === e) h.p.target = null;
    const i = this.active.indexOf(e);
    if (i >= 0) { this.active[i] = this.active[this.active.length - 1]; this.active.pop(); }
    this.free.push(e.slot);
    this.ev({ type: 'free', slot: e.slot });
  }

  // ---- the player ---------------------------------------------------------------------------------------------------

  private player(input: Input): void {
    const T = this.T, p = this.p;
    p.t += DT;
    if (p.iframes > 0) p.iframes -= DT;
    if (p.stunCd > 0) p.stunCd -= DT;
    if (p.dodgeCd > 0) p.dodgeCd -= DT;
    const mlen = Math.min(1, Math.hypot(input.mx, input.mz)), has = mlen > 0.2;
    const dx = has ? input.mx / Math.hypot(input.mx, input.mz) : Math.sin(p.yaw), dz = has ? input.mz / Math.hypot(input.mx, input.mz) : Math.cos(p.yaw);
    p.dirX = dx; p.dirZ = dz;
    // a press made mid-move waits a moment for the move to end (freeflow's buffer)
    if (input.press) { p.queued = input.press; p.queuedT = 0.3; }
    else if (p.queuedT > 0 && (p.queuedT -= DT) <= 0) p.queued = 0;
    if (p.st === PS.SAIL) { this.sail(input, mlen, dx, dz); return; }
    if (p.st === PS.DEAD) {
      if (p.t > 3) this.respawn();
      return;
    }
    // a counter or a dodge cuts any blow short (Shadow of War's freeflow: the counter always comes first)
    if (p.queued & (BTN.counter | BTN.dodge) && (p.st === PS.ZIP || p.st === PS.STRIKE || p.st === PS.GLANCE || p.st === PS.STUN)) { p.st = PS.FREE; p.vx = p.vz = 0; }
    const busy = p.st !== PS.FREE;
    if (busy) this.playerMove(input);
    if (p.st === PS.FREE && p.queued) { const b = p.queued; p.queued = 0; p.queuedT = 0; this.act(b, has); }
    if (p.st === PS.FREE) {
      // Locomotion with weight (the Arkham / Red Dead way): the body turns toward the stick at a rate that falls as
      // speed rises, moves the way it faces, speeds up and slows down over a few frames instead of snapping, and on a
      // hard reversal at speed brakes and plants before it goes the other way (a pivot), so a run has momentum
      const P = T.player, s0 = Math.hypot(p.vx, p.vz), want = has ? P.run * mlen : 0;
      const k = Math.min(1, s0 / P.run), err = has ? Math.abs(angDiff(Math.atan2(dx, dz), p.yaw)) : 0;
      const pivoting = has && err > P.pivot && s0 > P.walk;
      if (has) p.yaw = turnTo(p.yaw, Math.atan2(dx, dz), (pivoting ? P.turn * 1.4 : P.turn + (P.turnRun - P.turn) * k) * DT);
      // off its heading the run gives way (a wide turn slows a little, a reversal brakes to a plant)
      const target = pivoting ? 0 : want * (0.55 + 0.45 * Math.max(0, Math.cos(Math.min(err, Math.PI / 2))));
      const s = target > s0 ? Math.min(target, s0 + P.accel * DT) : Math.max(target, s0 - P.decel * (pivoting ? 1.3 : 1) * DT);
      p.vx = Math.sin(p.yaw) * s; p.vz = Math.cos(p.yaw) * s;
    }
    this.walk(p.vx * DT, p.vz * DT);
  }

  /** The player moves by (mx, mz), kept on land (the player cannot swim; the ship crosses the sea). */
  private walk(mx: number, mz: number): void {
    const p = this.p;
    const I = p.island && Math.hypot(p.island.x - p.x, p.island.z - p.z) < p.island.radius * 1.5 ? p.island : (p.island = this.nearestIsland(p.x, p.z));
    let nx = p.x + mx, nz = p.z + mz;
    if (!onLand(I, nx, nz, 0.5)) {
      // slide along the coast: keep the move's part along the shore
      const a = Math.atan2(nx - I.x, nz - I.z), c = coastAt(I, a) - 0.6;
      nx = I.x + Math.sin(a) * Math.min(c, Math.hypot(nx - I.x, nz - I.z));
      nz = I.z + Math.cos(a) * Math.min(c, Math.hypot(nx - I.x, nz - I.z));
    }
    if (wallPush(I, nx, nz, this.T.player.radius, this.tmp)) { nx = this.tmp.x; nz = this.tmp.z; }
    p.x = nx; p.z = nz; p.y = heightAt(I, p.x, p.z);
  }
  private readonly tmp = { x: 0, z: 0 };
  private readonly home = { x: 0, z: 0 };

  /** A button pressed while free. */
  private act(b: number, has: boolean): void {
    const T = this.T, p = this.p;
    if (b & BTN.interact) { this.interact(); return; }
    if (b & BTN.counter) { this.counter(); return; }
    if (b & BTN.dodge && p.dodgeCd <= 0) { this.dodge(has); return; }
    if (b & BTN.execute) { if (this.execute()) return; }
    if (b & BTN.blast) { if (this.blast()) return; }
    if (b & BTN.stun && p.stunCd <= 0) { this.stun(); return; }
    if (b & BTN.attack) {
      if (this.groundExecute()) return;
      const t = zipTarget(p, this.active, { has, x: p.dirX, z: p.dirZ },
        { range: T.strike.range, angleWeight: T.strike.angleWeight, levelGap: 4, heldReach: 3, heldCone: 0.5 }, noWall);
      if (t && t.st === FS.STUN && t.flurried < T.flurry.hits && Math.hypot(t.x - p.x, t.z - p.z) < T.strike.reach + t.radius + 1.2) {
        // a stunned foe: a flurry of quick blows that keeps him reeling, up to `hits`
        p.target = t; p.st = PS.FLURRY; p.t = 0; p.landedThis = false; p.yaw = Math.atan2(t.x - p.x, t.z - p.z);
      } else if (t) { p.target = t; p.st = PS.ZIP; p.t = 0; p.landedThis = false; this.closeIn(t); }
      else { p.target = null; this.pickStrike(0, false); p.st = PS.STRIKE; p.t = p.sHit * 0.5; p.dur = p.sTime; p.landedThis = true; }   // a swing at the air
    }
  }

  /** Arkham's freeflow picks the blow from the library by the gap to the target and the combo: a jab or backhand close,
   *  a thrust across a step, a leaping strike from afar; every `finisherEvery`th hit a heavy blow, or a spin when he is
   *  ringed. The combo quickens each blow (`ramp`). */
  private pickStrike(gap: number, ringed: boolean): void {
    const S = this.T.strike, p = this.p, M = S.moves;
    const fin = p.combo > 0 && (p.combo + 1) % S.finisherEvery === 0;
    const fits = (m: (typeof M)[number]): boolean => !!m.finisher === fin && gap >= m.min && gap < m.max
      && (m.id !== 'spin' || ringed) && (m.id !== 'heavy' || !ringed || !M.some(o => o.id === 'spin' && gap < o.max))
      && (m.id !== 'fore' || p.combo % 2 === 0) && (m.id !== 'back' || p.combo % 2 === 1);
    let pick = M.findIndex(fits);
    if (pick < 0) pick = M.findIndex(m => !m.finisher && gap >= m.min && gap < m.max);
    if (pick < 0) pick = 0;
    const m = M[pick], k = 1 / (1 + Math.min(S.rampMax, p.combo * S.ramp));
    p.strike = pick; p.sTime = m.time * k; p.sHit = m.hitAt * k; p.sDmg = m.damage;
  }

  /** The zip ends once the strike's own lunge can carry the rest of the gap: the blow is warped so contact lands at reach. */
  private closeIn(e: Foe): boolean {
    const S = this.T.strike, p = this.p;
    const d = Math.hypot(e.x - p.x, e.z - p.z), gap = Math.max(0, d - S.reach - e.radius);
    let ringed = 0;
    for (const f of this.active) if (f !== e && f.alive() && !f.ally && Math.hypot(f.x - p.x, f.z - p.z) < 2.6 + f.radius) ringed++;
    this.pickStrike(gap, ringed >= 1);
    if (gap > S.zipSpeed * p.sHit * 0.9 && p.t < 0.6) return false;
    p.st = PS.STRIKE; p.t = 0; p.dur = p.sTime; p.fromX = p.x; p.fromZ = p.z; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    return true;
  }

  /** The move under way (zip, strike, counter, dodge, ...). */
  private playerMove(_input: Input): void {
    const T = this.T, p = this.p, e = p.target;
    switch (p.st) {
      case PS.ZIP: {
        if (!e || !e.alive()) { p.st = PS.FREE; break; }
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz), reach = T.strike.reach + e.radius;
        p.yaw = Math.atan2(dx, dz);
        if (this.closeIn(e)) break;
        const sp = Math.min(T.strike.zipSpeed, (d - reach) / DT);
        p.vx = dx / d * sp; p.vz = dz / d * sp;
        break;
      }
      case PS.STRIKE: {
        p.vx = p.vz = 0;
        if (!p.landedThis && e && e.alive()) {
          // motion warping: the lunge eases from where the blow began to reach of the target, landing as contact does
          const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1, stop = (T.strike.reach + e.radius) * 0.85;
          const f = Math.min(1, (p.t + DT) / p.sHit), s = f * f * (3 - 2 * f);
          const gx = e.x - dx / d * stop, gz = e.z - dz / d * stop;
          const wx = p.fromX + (gx - p.fromX) * s, wz = p.fromZ + (gz - p.fromZ) * s;
          if (d > stop) { p.vx = (wx - p.x) / DT; p.vz = (wz - p.z) / DT; }
          const want = Math.atan2(dx, dz); p.yaw += angDiff(want, p.yaw) * Math.min(1, 18 * DT);
        }
        if (!p.landedThis && p.t >= p.sHit) { p.landedThis = true; if (e && e.alive()) this.strike(e); }
        if (p.t >= p.sTime) p.st = PS.FREE;
        else if (p.t >= p.sHit && p.queued & BTN.attack) p.st = PS.FREE;   // freeflow: the next press chains now
        break;
      }
      case PS.FLURRY:
        p.vx = p.vz = 0;
        if (!p.landedThis && p.t >= T.flurry.hitAt) { p.landedThis = true; if (e && e.alive()) this.flurryHit(e); }
        if (p.t >= T.flurry.time) p.st = PS.FREE;
        break;
      case PS.COUNTER:
        p.vx = p.vz = 0;
        if (p.t >= T.counter.time) p.st = PS.FREE;
        break;
      case PS.DODGE: case PS.VAULT: {
        const dur = p.dur, f = Math.min(1, p.t / dur);
        if (p.st === PS.VAULT) {
          const s = f * f * (3 - 2 * f);
          this.p.vx = ((p.fromX + (p.toX - p.fromX) * s) - p.x) / DT; this.p.vz = ((p.fromZ + (p.toZ - p.fromZ) * s) - p.z) / DT;
        }
        if (p.t >= dur) { p.st = PS.FREE; p.vx = p.vz = 0; p.dodgeCd = T.player.dodge.cooldown; }
        break;
      }
      default:
        p.vx = p.vz = 0;
        if (p.t >= p.dur) p.st = PS.FREE;
    }
  }

  private gainMight(n: number): void { this.might.gain(n); }

  private landed(): void {
    const T = this.T, p = this.p;
    p.combo++; p.sinceLanded = 0;
    this.gainMight(T.might.perHit);
    if (p.combo % T.might.comboBonusEvery === 0) this.gainMight(T.might.max * 0.15);
  }

  /** Damage `dmg` to foe `e` (its guard and a captain's hide taken off). Returns whether it died. */
  private hurtFoe(e: Foe, dmg: number, kind: HitKind): boolean {
    const cut = kind === 'execute' || kind === 'ground' ? 0 : e.b.guard;
    const stunned = e.st === FS.STUN || e.st === FS.DOWN ? 1.3 : 1;
    const n = Math.max(1, Math.round(dmg * (1 - cut) * stunned * (e.rules?.damageTaken ?? 1)));
    e.hp -= n;
    this.ev({ type: 'hit', slot: e.slot, dmg: n, kind });
    e.calm = 0; this.alertFoe(e);   // a blow wakes anyone, calm or not
    if (e.hp <= 0) { this.kill(e, kind); return true; }
    // a captain beaten low drops to his knees: recruit him (T) or finish him
    const Rc = this.T.recruit;
    if (e.captain && !e.broken && e.hp <= e.maxHp * Rc.below) {
      e.broken = true; this.endAttack(e); e.st = FS.DOWN; e.t = 0; e.stunFor = Rc.time;
      this.ev({ type: 'broken', slot: e.slot, id: e.captain.id });
      return false;
    }
    // a captain pushed past half his health turns savage: faster, harder blows
    const R = this.T.enrage;
    if (e.captain && e.rules && !e.enraged && e.hp < e.maxHp * R.below) {
      e.enraged = true;
      e.b = { ...e.b, attackRate: e.b.attackRate * R.attackRate };
      e.rules = { ...e.rules, damageDealt: e.rules.damageDealt * R.damage };
      this.ev({ type: 'enraged', id: e.captain.id, line: e.captain.lines.enraged || e.captain.lines.first });
    }
    return false;
  }

  /** Foes near (x, z) may break and run: `chance` times each one's fearMul. Captains never do. */
  private terrify(x: number, z: number, chance: number, radius: number): void {
    const F = this.T.fear;
    for (const o of this.active) {
      if (!o.alive() || !o.alert || o.captain || o.st === FS.FLEE || Math.abs(o.x - x) > radius || Math.abs(o.z - z) > radius) continue;
      if (Math.hypot(o.x - x, o.z - z) > radius || this.rng.next() >= chance * o.b.fearMul) continue;
      this.endAttack(o); o.st = FS.FLEE; o.t = 0; o.scared = this.rng.range(F.time[0], F.time[1]);
      this.ev({ type: 'fear', slot: o.slot });
    }
  }

  /** One flurry blow on a stunned foe: it keeps him reeling until the flurry's last. */
  private flurryHit(e: Foe): void {
    const T = this.T;
    if (e.st !== FS.STUN) { this.strike(e); return; }
    e.flurried++;
    if (this.hurtFoe(e, T.flurry.damage, 'flurry')) { this.landed(); return; }
    this.landed();
    if (e.flurried >= T.flurry.hits) { e.st = FS.STAGGER; e.t = 0; }   // the last blow knocks him clear
    else e.stunFor = Math.max(e.stunFor, e.t + 0.45);
  }

  /** Attack beside a foe that is down: finish him on the ground (slow, and open to the rest). */
  private groundExecute(): boolean {
    const T = this.T, p = this.p;
    let best: Foe | null = null, bd = T.ground.reach;
    for (const e of this.active) {
      if (!e.alive() || e.st !== FS.DOWN) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return false;
    const e = best;
    p.target = e; p.st = PS.GROUND; p.t = 0; p.dur = T.ground.time; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    if (e.captain && !e.broken) this.hurtFoe(e, e.maxHp * T.ground.captainShare * (e.rules?.shareMul ?? 1) / (e.rules?.damageTaken ?? 1), 'ground');
    else if (e.captain) this.hurtFoe(e, e.hp + 1, 'ground');
    else if (this.hurtFoe(e, e.hp + 1, 'ground')) this.terrify(e.x, e.z, T.fear.execute * 0.5, T.fear.radius);
    this.landed();
    return true;
  }

  private kill(e: Foe, how: HitKind = 'strike'): void {
    const R = this.d.progression.rewards;
    e.hp = 0; e.st = FS.DEAD; e.t = 0; e.atk = null;
    if (e.rec) { this.recDead[e.recIndex] = this.step; this.recBeaten[e.recIndex] = 1; }
    this.ev({ type: 'kill', slot: e.slot });
    const Dr = this.d.progression.drops, parts = [e.b.parts.weapon, e.b.parts.armour, e.b.parts.outfit];
    if (e.captain) this.drop([e.b.parts.weapon], `${e.captain.id}:${this.memory(e.captain).losses}`, Dr.captainRarity);   // his weapon, legendary
    else if (this.rng.next() < Dr.foe) this.drop(parts, `foe:${this.step}:${e.slot}`);
    this.addBounty(e.captain ? this.d.nemesis.bounty.captain : this.d.nemesis.bounty.kill);
    if (e.captain && e.rec && e.rec.camp >= 0) this.fallen.push({ island: e.rec.island, camp: e.rec.camp });
    if (e.captain) {
      const m = this.memory(e.captain);
      this.xp(m.losses ? R.captainRepeat : R.captain, 'captain');
      this.endCaptainFight('lost', e);
      // Shadow of War: a captain cut down may cheat death and come back scarred; an Execution or a ground finish ends him
      const D = this.d.nemesis.death, mem = this.memory(e.captain);
      if (how !== 'execute' && how !== 'ground' && (mem.cheated || 0) < D.cheatMax && this.rng.next() < D.cheat) mem.cheated = (mem.cheated || 0) + 1;
      else { mem.dead = true; this.betrayal(e.captain.id); }
      this.terrify(e.x, e.z, this.T.fear.captain, this.T.fear.radius * 2);
    } else this.xp(R.kill, 'kill');
    if (this.p.target === e) this.p.target = null;
  }

  private strike(e: Foe): void {
    const T = this.T, p = this.p;
    if (this.guards(e)) {
      this.ev({ type: 'hit', slot: e.slot, dmg: 0, kind: 'glance' });
      p.st = PS.GLANCE; p.t = 0; p.dur = 0.3; this.alertFoe(e);
      return;
    }
    const m = T.strike.moves[p.strike];
    if (m && m.id === 'spin') {
      // the spin finisher sweeps every foe in arm's reach, the target last
      for (const f of this.active) if (f !== e && f.alive() && !f.ally && Math.hypot(f.x - p.x, f.z - p.z) < 2.6 + f.radius && !this.guards(f))
        if (!this.hurtFoe(f, T.strike.damage * p.sDmg * 0.7, 'strike') && !f.captain && f.b.hp < 80) { f.st = FS.STAGGER; f.t = 0; this.endAttack(f); }
    }
    if (this.hurtFoe(e, T.strike.damage * p.sDmg, 'strike')) { this.landed(); return; }
    this.landed();
    // a blow knocks a foe out of its wind-up, unless it is big (poise) or a captain; a finisher staggers any small foe
    if (e.st === FS.STUN || e.st === FS.DOWN || e.captain || e.b.hp >= 80) return;
    // the heavy finisher knocks a small foe off its feet (open to a ground blow); other finishers stagger it
    if (m?.id === 'heavy') { this.endAttack(e); e.st = FS.DOWN; e.t = 0; e.stunFor = this.T.foe.floored; }
    else if (m?.finisher || e.st === FS.WINDUP || e.st === FS.CIRCLE || e.st === FS.RECOVER) { e.st = FS.STAGGER; e.t = 0; this.endAttack(e); }
  }

  /** A shielded foe facing the player, steady on its feet, turns a blow; a captain turns a run of plain strikes. */
  private guards(e: Foe): boolean {
    if (e.captain && !e.ally && !e.broken && this.captainBlocks(e)) return true;
    if (!e.b.guardFront || e.guardOff > 0 || e.st === FS.STUN || e.st === FS.DOWN || e.st === FS.STAGGER || e.st === FS.ACTIVE) return false;
    const to = Math.atan2(this.p.x - e.x, this.p.z - e.z);
    return Math.abs(angDiff(to, e.yaw)) < 1.1;
  }

  /** Shadow of War's captains do not stand for button-mashing: after `blockAfter` plain strikes in a row he turns the
   *  next one aside (any other move resets the run) and swings back quickly. */
  private captainBlocks(e: Foe): boolean {
    const C = this.T.captain;
    if (e.st === FS.STUN || e.st === FS.DOWN || e.st === FS.STAGGER || e.st === FS.ACTIVE || e.st === FS.WINDUP) { e.runHits = 0; return false; }
    if (this.step - e.runAt > C.blockWindow * 60) e.runHits = 0;
    e.runAt = this.step;
    if (++e.runHits <= C.blockAfter) return false;
    e.runHits = 0;
    if (e.st === FS.CIRCLE || e.st === FS.RECOVER) { e.cd = Math.min(e.cd, C.riposte); e.st = FS.CIRCLE; }
    return true;
  }

  private counter(): void {
    const T = this.T, p = this.p;
    let best: Foe | null = null, bt = Infinity;
    for (const e of this.active) {
      if (!e.alive() || e.sign(T.counter.hold) !== SIGN.BLUE || e.atk?.projectile) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > e.atk!.hits[e.hit].reach + 2.0) continue;
      const left = e.st === FS.WINDUP ? e.atk!.hits[e.hit].startup / e.b.attackRate - e.t : -e.t;
      if (left < bt) { bt = left; best = e; }
    }
    if (!best) {
      // a thrown spear about to land: the counter knocks it from the air
      const q = this.incoming(0.35);
      if (q) { q.live = false; p.st = PS.COUNTER; p.t = 0; p.iframes = 0.25; p.yaw = Math.atan2(q.x - p.x, q.z - p.z); this.gainMight(T.might.perCounter * 0.5); this.ev({ type: 'deflect' }); return; }
      p.st = PS.WHIFF; p.t = 0; p.dur = 0.35; return;
    }
    const e = best;
    p.target = e; p.st = PS.COUNTER; p.t = 0; p.iframes = T.counter.time; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    this.gainMight(T.might.perCounter);
    this.endAttack(e);
    // a boss is only rocked by a counter (a short stagger), a captain or a grunt reels
    if (!this.hurtFoe(e, T.counter.damage, 'counter')) { e.st = FS.STAGGER; e.t = e.captain?.drawn ? this.T.foe.stagger * 0.5 : -T.counter.stagger + this.T.foe.stagger; }
    this.landed();
  }

  private dodge(has: boolean): void {
    const T = this.T, p = this.p;
    // toward a foe close by: vault over him (Shadow of War's vault), landing behind
    if (has) for (const e of this.active) {
      if (!e.alive() || e.st === FS.DEAD) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      if (d > T.player.vault.range || (dx * p.dirX + dz * p.dirZ) / (d || 1) < 0.7) continue;
      p.st = PS.VAULT; p.t = 0; p.dur = T.player.vault.time; p.iframes = T.player.vault.time;
      p.fromX = p.x; p.fromZ = p.z;
      let tx = e.x + dx / (d || 1) * (e.radius + 1.4), tz = e.z + dz / (d || 1) * (e.radius + 1.4);
      const I = this.p.island!;
      if (!onLand(I, tx, tz, 0.8)) { tx = p.x; tz = p.z; }
      p.toX = tx; p.toZ = tz; p.yaw = Math.atan2(e.x - tx, e.z - tz);
      if (e.b.guardFront) e.guardOff = T.player.vault.guardOff;   // landed behind: his shield is the wrong way round
      this.ev({ type: 'vault', slot: e.slot });
      if (e.rules?.vaultStuns && e.stunBrace <= 0) { stunReel(e, T.stun.time, T.stun); e.st = FS.STUN; e.t = 0; this.endAttack(e); this.ev({ type: 'stun', slot: e.slot, outcome: 'reel' }); }
      this.alertFoe(e);
      return;
    }
    p.st = PS.DODGE; p.t = 0; p.dur = T.player.dodge.time; p.iframes = T.player.dodge.iframes;
    const dx = has ? p.dirX : -Math.sin(p.yaw), dz = has ? p.dirZ : -Math.cos(p.yaw);
    p.vx = dx * T.player.dodge.speed; p.vz = dz * T.player.dodge.speed;
    // a perfect dodge: a blow was about to land
    for (const e of this.active) if (e.st === FS.ACTIVE || (e.st === FS.WINDUP && e.atk && e.atk.hits[e.hit].startup / e.b.attackRate - e.t < 0.15)) {
      if (Math.hypot(e.x - p.x, e.z - p.z) < (e.atk?.hits[e.hit].reach ?? 2) + 1) { this.gainMight(T.might.perDodge); this.ev({ type: 'perfect' }); break; }
    }
  }

  private stun(): void {
    const T = this.T, p = this.p;
    p.st = PS.STUN; p.t = 0; p.dur = 0.35; p.stunCd = T.stun.cooldown;
    const e = zipTarget(p, this.active, { has: true, x: p.dirX, z: p.dirZ }, { range: T.stun.range, angleWeight: 2, levelGap: 4, heldReach: 0, heldCone: 0 }, noWall);
    if (!e) return;
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    this.alertFoe(e);
    if (e.rules?.stunImmune || e.stunBrace > 0) { this.ev({ type: 'stun', slot: e.slot, outcome: 'braced' }); return; }
    if (e.rules?.stunKnocksDown) { stunReel(e, T.foe.knockdown, T.stun); e.st = FS.DOWN; e.t = 0; this.endAttack(e); this.ev({ type: 'stun', slot: e.slot, outcome: 'down' }); this.landed(); return; }
    const out = stunLanded(e, T.stun);
    this.ev({ type: 'stun', slot: e.slot, outcome: out });
    if (out === 'reel') { e.st = FS.STUN; e.t = 0; e.flurried = 0; this.endAttack(e); this.landed(); }
    else if (e.st === FS.WINDUP) { e.st = FS.STAGGER; e.t = 0; this.endAttack(e); }
  }

  /** An Execution is ready: full Might, or a combo of `execute.combo` hits since the last one by combo. */
  executeReady(): boolean { return this.might.full || this.p.combo - this.p.comboSpent >= this.T.execute.combo; }

  private execute(): boolean {
    const T = this.T, p = this.p;
    if (!this.executeReady()) return false;
    const e = zipTarget(p, this.active, { has: true, x: p.dirX, z: p.dirZ }, { range: T.execute.range, angleWeight: 2, levelGap: 4, heldReach: 1, heldCone: 0.6 }, noWall);
    if (!e) return false;
    const byCombo = p.combo - p.comboSpent >= T.execute.combo;
    if (byCombo) p.comboSpent = p.combo; else this.might.spend();   // the combo first: Might keeps
    p.target = e; p.st = PS.EXECUTE; p.t = 0; p.dur = T.execute.time; p.iframes = T.execute.time; p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
    this.endAttack(e);
    // a captain takes a share of his health (half of it from a combo's Execution); anyone else dies
    const share = (e.rules?.executeShare ?? this.T.execute.captainShare) * (e.rules?.shareMul ?? 1) * (byCombo ? T.execute.comboCaptainMul : 1);
    this.hurtFoe(e, e.captain ? e.maxHp * share / (e.rules?.damageTaken ?? 1) : e.hp + 1, 'execute');
    // a boss stands his ground: an Execution staggers him, never floors him
    if (e.alive()) { if (e.captain?.drawn) { e.st = FS.STAGGER; e.t = 0; } else { e.st = FS.DOWN; e.t = 0; e.stunFor = T.foe.knockdown; } }
    else this.terrify(e.x, e.z, T.fear.execute, T.fear.radius);
    this.landed();
    return true;
  }

  private blast(): boolean {
    const T = this.T, p = this.p;
    if (!this.might.full) return false;
    this.might.spend();
    p.st = PS.BLAST; p.t = 0; p.dur = 0.6; p.iframes = 0.6;
    for (const e of this.active) {
      if (!e.alive() || Math.hypot(e.x - p.x, e.z - p.z) > T.blast.range) continue;
      this.endAttack(e);
      if (!this.hurtFoe(e, T.blast.damage, 'blast')) { if (e.captain?.drawn) { e.st = FS.STAGGER; e.t = 0; } else { e.st = FS.DOWN; e.t = 0; e.stunFor = T.blast.knockdown; } }
    }
    this.terrify(p.x, p.z, T.fear.blast, T.fear.radius);
    return true;
  }

  /** The player takes a blow from `e` (or a thrown one). */
  private hurtPlayer(dmg: number, from: Foe | null): void {
    const T = this.T, p = this.p;
    // worn armour turns a share of every blow (the part's guard, as on a foe)
    const armour = this.save.wear?.armour ? this.d.parts.get(this.save.gear.find(g => g.id === this.save.wear!.armour)?.part ?? '') : undefined;
    const n = Math.round(dmg * (from?.rules?.damageDealt ?? 1) * (1 - (armour?.guard ?? 0)));
    p.hp -= n; p.sinceHurt = 0; p.combo = p.comboSpent = 0;
    this.gainMight(T.might.perTaken);
    this.ev({ type: 'hurt', dmg: n, slot: from ? from.slot : -1 });
    if (p.hp <= 0) {
      p.hp = 0; p.st = PS.DEAD; p.t = 0; p.target = null;
      this.ev({ type: 'died' });
      this.endCaptainFight('won');
      // the foe who killed him rises to captain (Shadow of War's nemesis, in mechanics only)
      if (from && !from.captain && !from.ally && from.rec && from.recIndex >= 0 && from.rec.camp >= 0 && this.d.nemesis.promote.onKill) { this.promote(from.rec, 'killed'); this.reborn.push(from); }
      return;
    }
    // knocked back a moment, and untouchable a moment longer, so a crowd cannot chain blows on a body that cannot answer
    p.iframes = Math.max(p.iframes, T.player.hurtGrace);
    if (p.st === PS.FREE || p.st === PS.WHIFF || p.st === PS.STUN || p.st === PS.GLANCE || p.st === PS.STRIKE || p.st === PS.ZIP) { p.st = PS.HURT; p.t = 0; p.dur = 0.4; }
  }

  private respawn(): void {
    const p = this.p, I = this.island(p.home);
    p.hp = p.maxHp; this.might.reset(); p.combo = 0;
    this.spawnAt(I);
    // the fight calms: everyone goes home
    for (const e of this.active) if (e.alert && (e.tgt || this.heroes[0]) === this.h) { e.alert = false; e.st = e.alive() ? FS.HOME : e.st; e.calm = 5; if (e.captain) e.hp = e.maxHp; }
    this.ev({ type: 'respawn' });
  }

  /** A long quiet ashore: the nearest patrol band still standing on this island comes at the player from off to the
   *  side, out of sight, and the fight finds him (a long walk with nothing happening, 2026-12-08). */
  private ambush(): void {
    const W = this.T.world, p = this.p, I = p.island, h = this.h;
    if (p.st === PS.SAIL || p.st === PS.DEAD || !I || I.placeholder) { h.quiet = 0; return; }
    for (const e of this.active) if (e.alert && e.alive() && (e.tgt || this.heroes[0]) === h) { h.quiet = 0; return; }
    if ((h.quiet += 15 * DT) < W.ambushAfter) return;
    // the band: the patrol nearest the player whose foes all sleep and stand
    let band = -1, bd = Infinity;
    const standing = new Map<number, number>();
    for (const r of I.foes) {
      if (r.patrol === undefined) continue;
      const k = this.recIndexOf(r);
      if (this.recDead[k] < 0 && this.recSlot[k] < 0) standing.set(r.camp, (standing.get(r.camp) || 0) + 1);
    }
    for (const r of I.foes) {
      if (r.patrol === undefined || (standing.get(r.camp) || 0) < 2) continue;   // one straggler is no ambush
      const k = this.recIndexOf(r);
      if (this.recDead[k] >= 0 || this.recSlot[k] >= 0) continue;
      const at = patrolAt(I, r, this.step, this.tmp), dd = Math.hypot(at.x - p.x, at.z - p.z);
      if (dd < bd) { bd = dd; band = r.camp; }
    }
    // no patrol left: the nearest camp out of sight sends a party of three (Shadow of War's orcs roam out to meet you)
    let party = 99;
    if (band < 0) {
      for (const r of I.foes) {
        if (r.patrol !== undefined || r.captain || r.camp >= 500 || r.camp < 0) continue;
        const k = this.recIndexOf(r);
        if (this.recDead[k] >= 0 || this.recSlot[k] >= 0) continue;
        const dd = Math.hypot(r.x - p.x, r.z - p.z);
        if (dd > 70 && dd < bd) { bd = dd; band = r.camp; }
      }
      party = 3;
    }
    h.quiet = 0;
    if (band < 0) return;
    // a spot on land ambushDist off, beside or behind where the player faces
    let sx = 0, sz = 0, ok = false;
    for (let tries = 0; tries < 12 && !ok; tries++) {
      const a = p.yaw + Math.PI * (0.5 + this.rng.next()), dd = W.ambushDist;
      sx = p.x + Math.sin(a) * dd; sz = p.z + Math.cos(a) * dd;
      ok = onLand(I, sx, sz, 4) && !wallPush(I, sx, sz, 1, this.home);
    }
    if (!ok) return;
    let n = 0;
    for (const r of I.foes) {
      if (r.camp !== band || r.captain || n >= party || !this.free.length) continue;
      const k = this.recIndexOf(r);
      if (this.recDead[k] >= 0 || this.recSlot[k] >= 0) continue;
      const e = this.activate(r, k);
      e.x = sx + (r.side ?? 0) * 1.5; e.z = sz + n * 1.2; e.y = heightAt(I, e.x, e.z);
      e.alert = true; e.tgt = h; e.st = FS.CIRCLE; e.t = 0; n++;
    }
    if (n) this.ev({ type: 'ambush', n });
  }

  /** Shadow of War's alarm: a fight that drags on calls the nearest band that has not joined (a camp or a patrol
   *  within reach), and it runs in. Once a fight. Fights were over in seconds and nothing pushed back (review, 2026-12-08). */
  private alarm(): void {
    const A = this.T.alarm, p = this.p, h = this.h;
    let n = 0, camp = -1;
    for (const e of this.active) if (e.alert && e.alive() && !e.ally && (e.tgt || this.heroes[0]) === h) { n++; if (e.rec && e.rec.camp >= 0) camp = e.rec.camp; }
    if (!n || p.st === PS.SAIL || p.st === PS.DEAD) { h.fightT = 0; h.called = false; return; }
    if ((h.fightT += 15 * DT) < A.after || h.called) return;
    h.called = true;
    let best = -1, bd = A.radius;
    for (const e of this.active) {
      if (e.alert || !e.alive() || e.ally || !e.rec || e.rec.camp < 0 || e.rec.camp === camp || e.island !== p.island || e.calm > 0) continue;
      const dd = Math.hypot(e.x - p.x, e.z - p.z);
      if (dd < bd) { bd = dd; best = e.rec.camp; }
    }
    if (best < 0) return;
    let k = 0;
    for (const e of this.active) if (!e.alert && e.alive() && e.rec && e.rec.camp === best && e.island === p.island) { e.tgt = h; this.alertFoe(e); k++; }
    if (k) this.ev({ type: 'alarm', n: k });
  }

  /** A landmark walked up to (a tower, a wreck, a ruin, a totem): found, with a little xp, once per world. */
  private discover(): void {
    const p = this.p, I = p.island;
    if (p.st === PS.SAIL || p.st === PS.DEAD || !I || I.placeholder) return;
    for (const q of I.pois) if (MARKS.has(q.kind) && Math.abs(q.x - p.x) < 9 && Math.abs(q.z - p.z) < 9 && Math.hypot(q.x - p.x, q.z - p.z) < 9) {
      const seen = this.ws.seen || (this.ws.seen = []);
      if (seen.includes(q.id)) continue;
      seen.push(q.id);
      this.ev({ type: 'mark', poi: q.id, kind: q.kind });
      this.xp(this.d.progression.rewards.landmark, 'landmark');
    }
  }

  // ---- interacting: the ship, chests, landfall -----------------------------------------------------------------------

  private interact(): void {
    const T = this.T, p = this.p, s = this.ship;
    if (Math.hypot(s.x - p.x, s.z - p.z) < T.ship.boardRange) {
      p.st = PS.SAIL; p.t = 0; s.moored = ''; this.ev({ type: 'board' });
      if (this.h.i === 0 && p.island) this.leaving(p.island);
      if (this.h.i === 0) for (const a of [...this.allies]) this.sleep(a);   // the crew is the host's
      for (const e of this.active) if (e.alert && !e.captain && (e.tgt || this.heroes[0]) === this.h) { e.alert = false; e.st = FS.HOME; e.calm = 4; }
      return;
    }
    const kneel = this.brokenNear();
    if (kneel) { this.recruit(kneel); return; }
    const I = p.island!;
    for (const q of I.pois) if (q.kind === 'chest' && Math.hypot(q.x - p.x, q.z - p.z) < 3 && !this.ws.chests.includes(q.id)) {
      this.ws.chests.push(q.id);
      const parts = [...this.d.parts.values()].filter(x => x.slot !== 'body' && x.pieces.length).map(x => x.id).sort();
      const gear = rollGear(this.d, new Rng(derive(this.seed, q.id)), parts, 'gear:' + q.id);
      this.save.gear.push(gear);
      this.ev({ type: 'chest', poi: q.id, gear });
      this.xp(this.d.progression.rewards.chest, 'chest');
      this.ev({ type: 'save' });
      return;
    }
  }

  /** Where the ship may moor near (x, z): the island whose dock is within reach. */
  dockNear(x: number, z: number): Island | null {
    const T = this.T;
    for (const I of this.islands) {
      if (!this.made.has(I.id)) continue;
      if (Math.hypot(I.dock.x - x, I.dock.z - z) < T.ship.dockRange) return I;
      if (!I.placeholder) { const a = Math.atan2(x - I.x, z - I.z); if (Math.hypot(x - I.x, z - I.z) < coastAt(I, a) + 22) return I; }
    }
    return null;
  }

  /** The hero at the helm: the first aboard (alone, always the player). The others aboard ride along. */
  helm(): Hero | null { return this.heroes.find(h => h.p.st === PS.SAIL) || null; }

  private sail(input: Input, mlen: number, dx: number, dz: number): void {
    const T = this.T.ship, p = this.p, s = this.ship;
    if (this.helm() !== this.h) { p.x = s.x; p.z = s.z; p.y = 1.6; p.yaw = s.yaw; p.vx = p.vz = 0; p.queued = 0; return; }
    if (p.queued & BTN.interact) {
      p.queued = 0;
      const I = this.dockNear(s.x, s.z);
      if (I) { this.land(I); return; }
    }
    p.queued &= ~(BTN.attack | BTN.counter | BTN.stun | BTN.execute | BTN.blast | BTN.dodge);
    const want = mlen > 0.2 ? Math.atan2(dx, dz) : s.yaw;
    s.yaw = turnTo(s.yaw, want, T.turn * DT * (0.4 + 0.6 * Math.min(1, s.speed / 8)) + (s.speed < 2 ? T.turn * DT * 0.5 : 0));
    const facing = Math.cos(angDiff(want, s.yaw));
    // the crew aboard (recruits who hold no island) work the sails
    const C = this.d.nemesis.crew, holding = new Set(Object.values(this.ws.held || {})), hands = (this.ws.crew || []).filter(c => !holding.has(c.id)).length;
    const target = mlen > 0.2 ? T.speed * mlen * Math.max(0.25, facing) * (1 + C.sail * Math.min(C.sailMax, hands)) : 0;
    s.speed += Math.sign(target - s.speed) * Math.min(Math.abs(target - s.speed), T.accel * DT * (target < s.speed ? 1.6 : 1));
    let nx = s.x + Math.sin(s.yaw) * s.speed * DT, nz = s.z + Math.cos(s.yaw) * s.speed * DT;
    // the hull never runs up a beach: it is held off each island's coast
    for (const I of this.islands) {
      if (!this.made.has(I.id)) continue;
      const a = Math.atan2(nx - I.x, nz - I.z), r = Math.hypot(nx - I.x, nz - I.z), keep = coastAt(I, a) + 7;
      if (r < keep) { nx = I.x + Math.sin(a) * keep; nz = I.z + Math.cos(a) * keep; s.speed *= 0.9; }
    }
    // the rings: rough water turns the ship back from a ring it may not sail yet; past the last ring's boss the sea goes
    // on for ever (the long tail), and without one the last ring is the sea's edge
    const open = this.ringOpen(), last = this.d.rings.length - 1, tail = this.d.tuning.world.longTail;
    const free = !!tail && open.ring === last && !open.need && this.bossBeaten(last);
    const edge = free ? Infinity : this.d.rings[open.ring].radius - 30, r = Math.hypot(nx, nz);
    if (free && this.step % 30 === 0 && r > this.d.rings[last].radius - tail!.near) this.growTail(nx, nz);
    if (r > edge) {
      nx *= edge / r; nz *= edge / r; s.speed *= 0.6;
      if (open.need && this.step - this.stormAt > 180) this.ev({ type: 'storm', ring: open.ring + 1, need: open.need });
      this.stormAt = this.step;
    }
    const ring = this.ringAt(Math.hypot(nx, nz));
    if (ring !== this.ringNow) { this.ringNow = ring; this.ev({ type: 'ring', ring }); }
    s.x = nx; s.z = nz;
    p.x = s.x; p.z = s.z; p.y = 1.6; p.yaw = s.yaw; p.vx = Math.sin(s.yaw) * s.speed; p.vz = Math.cos(s.yaw) * s.speed;
    p.island = this.nearestIsland(p.x, p.z);
    void input;
  }

  /**
   * The long tail (PLAN: "the sea is generated past the last ring for as long as anyone plays"): a grid of cells past
   * the last ring, each with an island by chance, made from the last ring's recipes and region by the cell's own seed,
   * so every world finds the same sea. Every few islands one holds a boss drawn from the library, stronger the further
   * out. A new island is announced with a `tail` event (the view adds it to its map and streamer).
   */
  growTail(x: number, z: number): void {
    const L = this.d.tuning.world.longTail, last = this.d.rings[this.d.rings.length - 1];
    if (!L || !last.islands) return;
    const c = L.cell, r0 = last.radius, n = Math.ceil(L.near / c);
    const ci = Math.floor(x / c), cj = Math.floor(z / c);
    for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) {
      const key = i + ':' + j;
      if (this.tailDone.has(key)) continue;
      const cx = (i + 0.5) * c, cz = (j + 0.5) * c;
      if (Math.hypot(cx - x, cz - z) > L.near + c) continue;
      this.tailDone.add(key);
      if (Math.hypot(cx, cz) < r0 + c * 0.6) continue;
      const rng = new Rng(derive(last.seed || 1, 'tail', (i * 92821) ^ (j * 68917)));
      if (rng.next() > L.chance) continue;
      const boss = rng.int(1, Math.max(1, L.bossEvery)) === 1;
      const recipes = boss ? Object.fromEntries(Object.entries(last.islands.recipes).filter(([id]) => this.d.recipes.get(id)?.fort)) : last.islands.recipes;
      const recipe = rng.weighted(Object.keys(recipes).length ? recipes : last.islands.recipes);
      const ix = Math.round(cx + rng.range(-0.25, 0.25) * c), iz = Math.round(cz + rng.range(-0.25, 0.25) * c);
      const N = this.d.names.islands, id = `tail-${i}-${j}`;
      const def: IslandDef = { id, name: rng.pick(N.head) + rng.pick(N.tail), recipe, seed: Math.floor(rng.next() * 1e9), x: ix, z: iz, region: last.region, ring: this.d.rings.length - 1 };
      if (boss && this.d.recipes.get(recipe)?.fort) {
        const km = (Math.hypot(ix, iz) - r0) / 1000, lastBoss = last.boss ? this.d.captains.get(last.boss) : undefined;
        const B = makeBoss(this.d, 'tail-boss', id, last.region || this.d.recipes.get(recipe)!.region, def.seed!, (lastBoss?.level ?? 10) + Math.round(km * L.dangerPerKm * 10));
        B.hpMul *= 1 + km * L.dangerPerKm;
        this.tailBosses.set(B.id, B); def.captain = B.id; def.bossDef = B;
      }
      this.defs.push(def); this.islands.push(this.islandStub(id));
      this.ev({ type: 'tail', def });
    }
  }

  private land(I: Island): void {
    const s = this.ship, R = this.d.progression.rewards;
    this.island(I.id);
    I = this.made.get(I.id)!;
    s.x = I.dock.x; s.z = I.dock.z; s.yaw = I.dock.yaw + Math.PI; s.speed = 0; s.moored = I.id;
    // everyone aboard goes ashore together, a step apart
    const helm = this.h;
    for (const h of this.heroes) {
      if (h.p.st !== PS.SAIL) continue;
      this.h = h; this.spawnAt(I);
      if (h !== helm) { h.p.x -= Math.sin(h.p.yaw + 1.2 * h.i) * 1.6; h.p.z -= Math.cos(h.p.yaw + 1.2 * h.i) * 1.6; h.p.y = heightAt(I, h.p.x, h.p.z); }
      this.ev({ type: 'land', island: I.id });
    }
    this.h = this.heroes[0];
    this.musterCrew();
    const N = this.d.nemesis, holder = this.ws.held?.[I.id], paid = this.ws.tribute || (this.ws.tribute = {});
    if (holder && this.step - (paid[I.id] ?? -1e9) >= N.held.tributeEvery * 60) {
      paid[I.id] = this.step; this.ws.salvage = (this.ws.salvage || 0) + N.held.tribute;
      this.ev({ type: 'tribute', island: I.id, salvage: N.held.tribute }, { type: 'save' });
    }
    // a rival crew got here first (the bounty's higher tiers)
    const tier = bountyTier(N, this.ws.bounty || 0);
    if (tier.rivals && !holder && !I.placeholder && this.step - this.rivalsAt >= N.rivals.cooldown * 60) {
      this.rivalsAt = this.step;
      this.band('rival', this.rng.int(N.rivals.size[0], N.rivals.size[1]), 40);
    }
    this.h = helm;
    if (!I.placeholder && !this.ws.found.includes(I.id)) {
      this.ws.found.push(I.id);
      this.ev({ type: 'found', island: I.id, name: I.name, modifiers: I.modifiers });
      this.xp(R.discover, 'discover');
      this.ev({ type: 'save' });
    }
  }

  /** The tuning with the learned skills and the worn gear's perks. */
  private tuned(): OwData['tuning'] {
    const perks = Object.values(this.save.wear || {}).flatMap(id => this.save.gear.find(g => g.id === id)?.perks || []);
    return applySkills(this.d.tuning, this.d.progression, this.save.trees, perks, this.ws.ship);
  }

  /** Puts on gear `id` (or takes off what is in `slot` when id is ''). */
  wear(id: string, slot?: 'outfit' | 'armour' | 'weapon'): boolean {
    const g = this.save.gear.find(x => x.id === id), part = g && this.d.parts.get(g.part);
    const at = (part?.slot ?? slot) as 'outfit' | 'armour' | 'weapon' | undefined;
    if (!at || (id && !g) || !['outfit', 'armour', 'weapon'].includes(at)) return false;
    const wear = { ...(this.save.wear || {}) };
    if (id) wear[at] = id; else delete wear[at];
    this.save.wear = wear;
    const hpWas = this.T.player.hp;
    this.T = this.tuned();
    this.p.maxHp = this.T.player.hp; this.p.hp = Math.min(this.p.maxHp, Math.max(1, this.p.hp + this.T.player.hp - hpWas));
    this.ev({ type: 'worn', wear }, { type: 'save' });
    return true;
  }

  /** A piece of `parts` drops (to the save at once): `force` sets its rarity. */
  private drop(parts: readonly string[], key: string, force?: string): void {
    const pool = parts.filter(id => { const P = this.d.parts.get(id); return P && P.slot !== 'body' && P.pieces.length; });
    if (!pool.length) return;
    const g = rollGear(this.d, new Rng(derive(this.seed, key)), pool, 'gear:' + key, force);
    if (this.save.gear.some(x => x.id === g.id)) return;
    this.save.gear.push(g);
    this.ev({ type: 'loot', gear: g }, { type: 'save' });
  }

  /** Spends points on skill `id`; false (and nothing changes) if it cannot be learned now. */
  learn(id: string): boolean {
    const P = this.d.progression;
    if (cannotLearn(P, this.save.xp, this.save.trees, id)) return false;
    const tree = P.trees.find(t => t.nodes.some(n => n.id === id))!.id as keyof TreePoints;
    this.save.trees[tree] = [...(this.save.trees[tree] || []), id];
    const hpWas = this.T.player.hp;
    this.T = this.tuned();
    this.p.maxHp = this.T.player.hp; this.p.hp += this.T.player.hp - hpWas;
    this.ev({ type: 'learned', id }, { type: 'save' });
    return true;
  }

  /** Upgrades part `part` of the ship with salvage, if there is enough. */
  upgrade(part: ShipPart): boolean {
    const P = this.d.progression, ship = { ...(this.ws.ship || {}) };
    if (cannotUpgrade(P, ship, this.ws.salvage || 0, part)) return false;
    this.ws.salvage = (this.ws.salvage || 0) - P.ship[part][ship[part] || 0].cost;
    ship[part] = (ship[part] || 0) + 1;
    this.ws.ship = ship;
    this.T = this.tuned();
    this.ev({ type: 'upgraded', part, level: ship[part]! }, { type: 'save' });
    if (part === 'crew') this.musterCrew();
    return true;
  }

  /** The ring at distance r from the start. */
  ringAt(r: number): number {
    const k = this.d.rings.findIndex(g => r < g.radius);
    return k < 0 ? this.d.rings.length - 1 : k;
  }

  /**
   * What to do next, for the HUD (snapshot out[32..35]: kind, x, z, island index) and the new-player bot. Ashore: the nearest camp with foes standing,
   * then the nearest unopened chest, then back to the ship. Afloat, or the island done: the nearest island not yet
   * found in the open rings, then the ring's boss, then the hull. The first minutes had nothing pulling you on (2026-12-08).
   */
  private readonly obj = { kind: 0 as number, x: 0, z: 0, at: -1 };

  // ---- the nemesis system (PLAN milestone 4; rules in nemesis.ts, numbers in nemesis.json) ---------------------------

  private readonly risenDefs = new Map<string, CaptainDef>();
  private risenRec = new Map<string, string>(); private risenN = -1;
  /** foes who killed the player this step: they sleep at the step's end and wake as captains */
  private readonly reborn: Foe[] = [];
  /** camps whose captain fell since the player came ashore (a camp-mate takes his place once the player sails) */
  private readonly fallen: { island: string; camp: number }[] = [];
  private rivalsAt = -1e9;

  /** The captain a record is: its own, or the one it rose to be. */
  capOf(r: FoeRecord): string | undefined {
    if (r.captain) return r.captain;
    const L = this.ws.risen;
    if (!L || !L.length) return undefined;
    if (this.risenN !== L.length) { this.risenRec = new Map(L.filter(x => x.rec).map(x => [x.rec, x.id])); this.risenN = L.length; }
    return this.risenRec.get(r.id);
  }

  /** A foe rises to captain: a name, a strength and a weakness of his own, and the memory of why. */
  private promote(r: FoeRecord, why: Risen['why']): void {
    const N = this.d.nemesis, L = this.ws.risen || (this.ws.risen = []);
    if (this.capOf(r) || L.filter(x => x.island === r.island && (x.why === 'killed' || x.why === 'succeeded')).length >= N.promote.perIsland) return;
    const x: Risen = { id: `risen:${r.id}`, rec: r.id, island: r.island, seed: riseSeed(this.seed, r.id, L.length), why };
    L.push(x);
    const C = this.captainDef(x.id);
    this.ev({ type: 'promoted', id: C.id, name: C.name, island: r.island, why }, { type: 'save' });
  }

  /** The bounty grows; a new tier is announced. */
  private addBounty(n: number): void {
    const N = this.d.nemesis, was = this.ws.bounty || 0, now = was + n, a = bountyTier(N, was), b = bountyTier(N, now);
    this.ws.bounty = now;
    if (a !== b) this.ev({ type: 'bounty', bounty: now, tier: b.name });
  }

  /** A band led by a captain of its own, set down `dist` m off the player where there is land, alert: the bounty's
   *  hunters, or a rival crew. Its records are made here and never wake again once they sleep. */
  private band(kind: 'hunter' | 'rival', n: number, dist: number): void {
    const p = this.p, I = p.island, h = this.h;
    if (!I || I.placeholder || !this.free.length) return;
    let sx = 0, sz = 0, ok = false;
    for (let tries = 0; tries < 16 && !ok; tries++) {
      const a = p.yaw + Math.PI * (kind === 'rival' ? this.rng.range(-0.6, 0.6) : 0.5 + this.rng.next());
      sx = p.x + Math.sin(a) * dist; sz = p.z + Math.cos(a) * dist;
      ok = onLand(I, sx, sz, 4) && !wallPush(I, sx, sz, 1, this.home);
    }
    if (!ok) return;
    const N = this.d.nemesis, L = this.ws.risen || (this.ws.risen = []), R = this.d.recipes.get(I.recipe)!;
    const lead: Risen = { id: `${kind}:${L.length}`, rec: '', island: I.id, seed: riseSeed(this.seed, kind, L.length), why: kind };
    L.push(lead);
    const C = this.captainDef(lead.id), region = kind === 'rival' ? N.rivals.region : R.region, rng = new Rng(lead.seed);
    const base = this.records.length;
    this.records.push({ id: lead.id + ':lead', island: I.id, archetype: C.archetype, region: C.region, seed: C.seed, x: sx, z: sz, camp: -900, captain: C.id });
    for (let j = 0; j < n; j++) {
      const archs = Object.keys(this.d.regions.get(region)!.archetypes).filter(a => this.d.archetypes.has(a)).sort();
      this.records.push({ id: `${lead.id}:${j}`, island: I.id, archetype: archs.length ? rng.pick(archs) : rng.weighted(R.archetypes), region, seed: derive(lead.seed, 'f', j),
        x: sx + Math.sin(j * 2.1) * 2.5, z: sz + Math.cos(j * 2.1) * 2.5, camp: -900 });
    }
    const dead = new Int32Array(this.records.length).fill(-1), slot = new Int16Array(this.records.length).fill(-1), beaten = new Uint8Array(this.records.length);
    dead.set(this.recDead); slot.set(this.recSlot); beaten.set(this.recBeaten); this.recDead = dead; this.recSlot = slot; this.recBeaten = beaten;
    let made = 0;
    for (let k = base; k < this.records.length && this.free.length; k++) {
      const e = this.activate(this.records[k], k);
      e.tgt = h; this.alertFoe(e); made++;   // the leader's greeting, as any captain's
    }
    this.ev({ type: 'band', kind, n: made, id: C.id, name: C.name }, { type: 'save' });
  }

  /** While the player sails: two captains of one island who still stand may fight it out (Shadow of War's power
   *  struggles). The winner rises a level; the loser is dead for good. */
  private duels(): void {
    const D = this.d.nemesis.duel;
    for (let n = 0; n < D.perSail; n++) {
      if (this.rng.next() >= D.chance) continue;
      const pairs: [FoeRecord, FoeRecord][] = [];
      for (const I of this.made.values()) {
        if (I.placeholder || this.ws.held?.[I.id]) continue;
        const caps = I.foes.filter(r => { const c = this.capOf(r), m = c ? this.ws.captains[c] : undefined; return c && !r.patrol && this.recSlot[this.recIndexOf(r)] < 0 && !(m && (m.dead || m.last === 'recruited')); });
        for (let i = 0; i < caps.length; i++) for (let j = i + 1; j < caps.length; j++) pairs.push([caps[i], caps[j]]);
      }
      if (!pairs.length) return;
      const [a, b] = pairs[this.rng.int(0, pairs.length - 1)];
      const A = this.captainDef(this.capOf(a)!), B = this.captainDef(this.capOf(b)!), ma = this.memory(A), mb = this.memory(B);
      const aWins = this.rng.next() < 0.5 + 0.1 * (ma.level - mb.level);
      const [W, L, mw, ml, lr] = aWins ? [A, B, ma, mb, b] : [B, A, mb, ma, a];
      mw.level++; mw.wins++; ml.dead = true;
      const k = this.recIndexOf(lr); this.recDead[k] = this.step; this.recBeaten[k] = 1;
      this.ev({ type: 'duel', winner: W.id, winnerName: W.name, loser: L.id, loserName: L.name, island: a.island }, { type: 'save' });
      this.betrayal(L.id);
    }
  }

  /** A recruit whose blood brother (another captain of his island) has died at the player's hand may turn on him. */
  private betrayal(deadId: string): void {
    const crew = this.ws.crew;
    if (!crew?.length) return;
    const isle = (id: string) => { for (const I of this.made.values()) if (I.captains.some(c => c.id === id)) return I.id; return this.ws.risen?.find(x => x.id === id)?.island ?? ''; };
    const home = isle(deadId);
    if (!home) return;
    for (const c of [...crew]) {
      if (c.id === deadId || c.island !== home || !c.id.startsWith(home + '-cap') || !deadId.startsWith(home + '-cap')) continue;
      if (this.rng.next() >= this.d.nemesis.betray.chance) continue;
      crew.splice(crew.indexOf(c), 1);
      for (const [k, v] of Object.entries(this.ws.held || {})) if (v === c.id) delete this.ws.held![k];
      const m = this.memory(this.captainDef(c.id)); m.last = 'betrayed'; m.level++;
      const ally = this.allies.find(a => a.captain?.id === c.id);
      if (ally) { this.allies.splice(this.allies.indexOf(ally), 1); ally.ally = false; ally.rules = captainRules(this.d, ally.captain!, m); this.active.push(ally); ally.alert = false; ally.calm = 0; this.alertFoe(ally); }
      this.ev({ type: 'betrayed', id: c.id, name: this.captainDef(c.id).name }, { type: 'save' });
    }
  }

  /** Every few steps for each hero ashore: the bounty's hunters come when their time is up and no fight is on. */
  private hunt(): void {
    const p = this.p, h = this.h, t = bountyTier(this.d.nemesis, this.ws.bounty || 0);
    if (h.i !== 0 || !t.hunters || !t.every || p.st === PS.SAIL || p.st === PS.DEAD || !p.island || p.island.placeholder) return;
    for (const e of this.active) if (e.alert && e.alive() && !e.ally) return;
    if ((h.hunt += 15 * DT) < t.every) return;
    h.hunt = 0;
    this.band('hunter', t.hunters, this.T.world.ambushDist + 6);
  }

  /** Leaving an island: a camp whose captain fell raises a camp-mate in his place, and an island whose captains are
   *  all beaten is held by a recruit who holds none yet. */
  private leaving(I: Island): void {
    const N = this.d.nemesis;
    if (N.promote.succession) for (const f of this.fallen.splice(0)) {
      const J = this.made.get(f.island);
      const next = J?.foes.find(r => r.camp === f.camp && !this.capOf(r) && this.recDead[this.recIndexOf(r)] < 0);
      if (next) this.promote(next, 'succeeded');
    }
    this.duels();
    if (I.placeholder || this.ws.held?.[I.id]) return;
    const caps = I.foes.filter(r => this.capOf(r));
    if (!caps.length || !caps.every(r => { const m = this.ws.captains[this.capOf(r)!]; return this.recBeaten[this.recIndexOf(r)] || (m && (m.dead || m.last === 'recruited')); })) return;
    const held = this.ws.held || (this.ws.held = {}), holding = new Set(Object.values(held));
    const who = (this.ws.crew || []).find(c => !holding.has(c.id));
    if (!who) return;
    held[I.id] = who.id;
    this.addBounty(N.bounty.held);
    this.ev({ type: 'held', island: I.id, id: who.id, name: this.captainDef(who.id).name }, { type: 'save' });
  }
  objective(): { readonly kind: number; readonly x: number; readonly z: number; readonly at: number } {
    const p = this.p, I = p.st === PS.SAIL ? null : p.island;
    let kind: number = OBJ.NONE, x = 0, z = 0, at = -1, best = Infinity;
    // a fight counts as nearer than it is: a new game's first pull is the camp, not the chest beside the pier
    const take = (k: number, qx: number, qz: number, i: number) => { const dd = Math.hypot(qx - p.x, qz - p.z) * (k === OBJ.CAMP || k === OBJ.CAPTAIN ? 0.6 : 1); if (dd < best) { best = dd; kind = k; x = qx; z = qz; at = i; } };
    if (I && !I.placeholder) {
      const ii = this.islands.indexOf(I);
      for (const r of I.foes) {
        const k = this.recIndexOf(r);
        if (this.recDead[k] >= 0 || this.recBeaten[k]) continue;
        const cid = this.capOf(r);
        if (cid) { const m = this.ws.captains[cid]; if (m && (m.dead || m.last === 'recruited')) continue; }
        if (r.patrol !== undefined || r.camp < 0) continue;   // a patrol or a band finds you; the line points at places
        // an awake foe where it stands (a sentry 30 m off its camp left the bot waiting at an empty fire, 2026-12-08);
        // an asleep one at its camp
        const slot = this.recSlot[k], e = slot >= 0 ? this.pool[slot] : null;
        if (e && e.st === FS.FLEE) continue;   // a foe running for the coast is beaten: the bot chased one into the sea
        const camp = e ? null : I.pois.find(q => q.camp === r.camp && (q.kind === 'camp' || q.kind === 'fort'));
        take(cid ? OBJ.CAPTAIN : OBJ.CAMP, e ? e.x : camp ? camp.x : r.x, e ? e.z : camp ? camp.z : r.z, ii);
      }
      // the nearest thing worth doing, not every camp first: a walk across the island past chests and towers was a
      // minute with nothing happening (2026-12-08)
      for (const q of I.pois) if (q.kind === 'chest' && !this.ws.chests.includes(q.id)) take(OBJ.CHEST, q.x, q.z, ii);
        else if (MARKS.has(q.kind) && !(this.ws.seen || []).includes(q.id)) take(OBJ.MARK, q.x, q.z, ii);
      if (kind === OBJ.NONE) take(OBJ.SHIP, this.ship.x, this.ship.z, ii);
    }
    if (kind === OBJ.NONE || kind === OBJ.SHIP) {
      const o = this.ringOpen(), sx = this.ship.x, sz = this.ship.z;
      let sail = -1, sd = Infinity;
      this.defs.forEach((D, i) => {
        if (D.placeholder || D.start || this.ws.found.includes(D.id) || (D.ring ?? 0) > o.ring) return;
        const dd = Math.hypot(D.x - sx, D.z - sz); if (dd < sd) { sd = dd; sail = i; }
      });
      // the ring's warchiefs first (the siege), then the overlord's fortress
      if (sail < 0 && o.need === 'boss') { const b = this.d.rings[o.ring].boss!, w = this.wardens(b); sail = this.defs.findIndex(D => D.captain === (w.length ? w[0] : b)); }
      if (kind === OBJ.NONE && sail >= 0) { const D = this.defs[sail]; kind = this.ws.found.includes(D.id) ? OBJ.BOSS : OBJ.SAIL; x = D.x; z = D.z; at = sail; }
      else if (kind === OBJ.NONE && o.need === 'hull') kind = OBJ.HULL;
      else if (kind === OBJ.SHIP) at = sail;   // back aboard, then on to that island (-1: nowhere new)
    }
    const o = this.obj; o.kind = kind; o.x = x; o.z = z; o.at = at;
    return o;
  }

  /** The warchiefs of overlord `boss`'s ring who still stand (not beaten, recruited or dead): his wards in the siege. */
  wardens(boss: string): string[] {
    const k = this.d.rings.findIndex(g => g.boss === boss);
    if (k < 0) return [];
    const out: string[] = [];
    for (let n = 0; n < (this.d.rings[k].warchiefs || 0); n++) {
      const id = `${this.d.rings[k].id}-wc${n}`, m = this.ws.captains[id];
      if (this.d.captains.has(id) && !(m && (m.losses > 0 || m.dead || m.last === 'recruited'))) out.push(id);
    }
    return out;
  }

  /** Whether ring k's boss is beaten (or recruited). */
  bossBeaten(k: number): boolean {
    const b = this.d.rings[k]?.boss, m = b ? this.ws.captains[b] : null;
    return !b || !!m && (m.losses > 0 || m.last === 'recruited');
  }

  /** The outermost ring the ship may sail in, and what keeps it out of the next one. */
  ringOpen(): { ring: number; need: 'boss' | 'hull' | null } {
    const G = this.d.rings;
    for (let k = 1; k < G.length; k++) {
      if (!this.bossBeaten(k - 1)) return { ring: k - 1, need: 'boss' };
      if (this.T.ship.hull < G[k].hull) return { ring: k - 1, need: 'hull' };
    }
    return { ring: G.length - 1, need: null };
  }

  private xp(n: number, why: string): void {
    const sv = this.d.progression.salvage[(why === 'recruited' ? 'captain' : why) as keyof OwData['progression']['salvage']];
    if (sv) this.ws.salvage = (this.ws.salvage || 0) + sv;
    const before = levelOf(this.d.progression, this.save.xp).level;
    this.save.xp += n;
    this.ev({ type: 'xp', amount: n, why });
    const after = levelOf(this.d.progression, this.save.xp).level;
    if (after > before) this.ev({ type: 'level', level: after });
  }

  // ---- captains -----------------------------------------------------------------------------------------------------

  /** A captain on his knees within reach, or null. */
  brokenNear(): Foe | null {
    const p = this.p;
    for (const e of this.active) if (e.captain && e.broken && e.st === FS.DOWN && e.alive() && Math.hypot(e.x - p.x, e.z - p.z) < 3.2) return e;
    return null;
  }

  /** The captain joins the player's crew: gone from his island for good, at the player's side from now on. */
  private recruit(e: Foe): void {
    const C = e.captain!, crew = this.ws.crew || (this.ws.crew = []);
    if (!crew.some(c => c.id === C.id)) crew.push({ id: C.id, island: e.island.id });
    if (e.rec && e.recIndex >= 0) this.recDead[e.recIndex] = this.step;
    this.endCaptainFight('recruited', e);
    this.xp(this.d.progression.rewards.captain, 'recruited');
    this.ev({ type: 'recruited', id: C.id, name: C.name }, { type: 'save' });
    this.sleep(e);
    this.musterCrew();
  }

  /** The crew comes ashore with the player (up to recruit.ashore of them), at his side. */
  musterCrew(): void {
    for (const a of [...this.allies]) this.sleep(a);
    const p = this.p, I = p.island;
    if (!I || I.placeholder || p.st === PS.SAIL) return;
    const held = this.ws.held || {}, holding = new Set(Object.values(held));
    const crew = (this.ws.crew || []).filter(c => !holding.has(c.id)).slice(-this.T.recruit.ashore);
    if (held[I.id]) crew.push({ id: held[I.id], island: I.id });
    crew.forEach((c, i) => {
      if (!this.free.length) return;
      this.island(c.island);
      const C = this.captainDef(c.id), a = p.yaw + Math.PI + (i - (crew.length - 1) / 2) * 1.2;
      const r: FoeRecord = { id: 'crew:' + c.id, island: I.id, archetype: C.archetype, region: C.region, seed: C.seed, x: p.x + Math.sin(a) * 3, z: p.z + Math.cos(a) * 3, camp: -1, captain: C.id };
      const e = this.activate(r, -1);
      this.active.splice(this.active.indexOf(e), 1);
      e.ally = true; e.alert = true; e.st = FS.CIRCLE; e.rules = null; e.maxHp = e.hp = e.maxHp * 2;
      this.allies.push(e);
    });
  }

  /** A crewman's step: to the nearest foe in a fight and at him, else at the player's heels. Nobody strikes back at
   *  him yet (goal 3's first layer): he cannot fall. */
  private ally(e: Foe): void {
    const p = this.p, T = this.T, F = T.foe;
    e.t += DT;
    if (e.island !== p.island && p.island) { e.island = p.island; e.x = p.x - Math.sin(p.yaw) * 3; e.z = p.z - Math.cos(p.yaw) * 3; }
    let t = e.foeOf && e.foeOf.alive() && e.foeOf.alert ? e.foeOf : null;
    if (!t && this.step % 20 === e.slot % 20) {
      let bd = 26;
      for (const o of this.active) { if (!o.alive() || !o.alert || o.st === FS.FLEE) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; t = o; } }
      e.foeOf = t;
    }
    let gx: number, gz: number, stop: number;
    if (t) { gx = t.x; gz = t.z; stop = 1.5 + t.radius; } else { gx = p.x - Math.sin(p.yaw + 0.6) * 2.6; gz = p.z - Math.cos(p.yaw + 0.6) * 2.6; stop = 1.2; }
    const dx = gx - e.x, dz = gz - e.z, d = Math.hypot(dx, dz);
    if (e.st === FS.ACTIVE) {
      if (e.t > 0.35) { e.st = FS.CIRCLE; e.t = 0; this.endAttack(e); }
    } else if (t && d <= stop + 0.3) {
      e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), F.turn * DT);
      if ((e.cd -= DT) <= 0) {
        e.cd = T.recruit.attackEvery * this.rng.range(0.8, 1.2); e.st = FS.ACTIVE; e.t = 0; e.atk = e.moves.attacks.find(a => !a.projectile) || e.moves.attacks[0]; e.hit = 0;
        this.hurtFoe(t, T.recruit.damage, 'ally');
      }
    }
    const sp = d > stop ? Math.min(e.b.speed * (d > 8 ? 1.25 : 1), (d - stop) / DT) : 0;
    e.vx = sp ? dx / d * sp : 0; e.vz = sp ? dz / d * sp : 0;
    if (sp) { e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), F.turn * DT); e.x += e.vx * DT; e.z += e.vz * DT; if (e.st !== FS.ACTIVE) e.st = FS.CIRCLE; }
    else if (e.st === FS.CIRCLE && !t) e.st = FS.IDLE;
    else if (e.st === FS.IDLE && t) e.st = FS.CIRCLE;
    if (p.island) e.y = heightAt(p.island, e.x, e.z);
  }

  /** A captain by id: hand-made (captains/*.json) or generated with an island already made. */
  captainDef(id: string): CaptainDef {
    const C = this.d.captains.get(id) || this.tailBosses.get(id);
    if (C) return C;
    const done = this.risenDefs.get(id);
    if (done) return done;
    const r = this.ws.risen?.find(x => x.id === id);
    if (r) {
      const R = this.d.recipes.get(this.island(r.island).recipe) || [...this.d.recipes.values()][0];
      const D = risenDef(this.d, R, r, r.why === 'rival' ? this.d.nemesis.rivals.region : undefined);
      this.risenDefs.set(id, D);
      return D;
    }
    for (const I of this.made.values()) { const G = I.captains.find(c => c.id === id); if (G) return G; }
    throw new Error('unknown captain ' + id);
  }

  memory(C: CaptainDef): CaptainMemory {
    return this.ws.captains[C.id] || (this.ws.captains[C.id] = freshMemory(C));
  }

  private alertFoe(e: Foe): void {
    if (e.alert || !e.alive() || e.calm > 0) return;
    e.alert = true; e.tgt = this.h; if (e.st === FS.IDLE || e.st === FS.HOME) { e.st = FS.CIRCLE; e.t = 0; }
    if (e.captain && !e.ally && !this.fights.some(f => f.foe === e)) {
      const C = e.captain, m = this.memory(C), g = greeting(C, m);
      this.fights.push({ foe: e, id: C.id });
      m.meetings++;
      const S = this.d.powers.get(C.strength)!, W = this.d.powers.get(C.weakness)!;
      // an overlord's entrance (Shadow of War's: a short reveal, skippable): he holds his first blow while it plays
      const ring = C.drawn ? this.d.rings.findIndex(g => g.boss === C.id || C.id.startsWith(g.id + '-wc')) : -1;
      const title = !C.drawn ? undefined : ring < 0 ? 'Overlord of the far sea' : C.rank === 'warchief' ? `Warchief of ${this.d.rings[ring].name}` : `Overlord of ${this.d.rings[ring].name}`;
      if (title) e.cd = Math.max(e.cd, ENTRANCE);
      this.ev({ type: 'captain', id: C.id, name: C.name, line: g.line, mood: g.mood, strength: [S, ...(C.also || []).map(id => this.d.powers.get(id)!)].map(x => x.desc).join(' ') + (C.rank === 'overlord' && this.wardens(C.id).length ? ` Warded: ${this.wardens(C.id).length} warchiefs still stand.` : ''), weakness: W.desc, level: m.level, scars: m.scars, title });
    }
    // the camp hears it
    for (const o of this.active) if (o !== e && !o.alert && o.alive() && o.calm <= 0 && o.rec && e.rec && o.rec.camp === e.rec.camp && o.island === e.island && Math.hypot(o.x - e.x, o.z - e.z) < 30) {
      if (o.captain) { this.alertFoe(o); continue; }
      o.alert = true; o.tgt = this.h; if (o.st === FS.IDLE || o.st === FS.HOME) { o.st = FS.CIRCLE; o.t = 0; }
    }
  }

  /** A captain's fight is over (`foe`; with none, every captain's: the player fell): he remembers how. */
  private endCaptainFight(o: Outcome, foe?: Foe): void {
    for (let i = this.fights.length - 1; i >= 0; i--) {
      const f = this.fights[i];
      if (foe && f.foe !== foe) continue;
      this.fights.splice(i, 1);
      this.ws.captains[f.id] = remember(this.memory(f.foe.captain!), o);
      if (o === 'lost') this.ev({ type: 'captainDown', id: f.id });
      this.ev({ type: 'save' });
    }
  }

  // ---- the crowd (Shadow of War's: places all round the player, a couple of blows at a time) -------------------------
  // Reviewed from src/sim/crowd.ts: the same rules (no foe starts within `gap` of another, at most `attackers` mid-blow,
  // the nearest `engaged` foes close in and the rest wait further out, a foe that ignores turns and a captain never
  // wait), rebuilt allocation-free for 300 foes: the ring is an index array sorted in place, re-placed every 6 steps.

  private crowd(): void {
    const C = this.T.crowd, p = this.p;
    let n = 0, held = 0;
    for (let i = 0; i < this.active.length; i++) {
      const e = this.active[i];
      if (!e.alive() || !e.alert || e.st === FS.FLEE || e.st === FS.HOME || (e.tgt || this.heroes[0]) !== this.h) continue;
      if ((e.st === FS.WINDUP || e.st === FS.ACTIVE) && !e.b.ignoresTurns && !e.captain && !e.atk?.projectile) held++;
      this.ringIdx[n++] = i;
    }
    this.h.attackers = held;
    if (this.step % 6 !== 0 || !n) return;
    const A = this.active, bearing = (e: Foe) => Math.atan2(e.x - p.x, e.z - p.z);
    const idx = this.ringIdx.subarray(0, n);
    // engaged: the nearest few melee foes; the rest wait on the outer ring
    idx.sort((a, b) => dist2(A[a], p) - dist2(A[b], p));
    let melee = 0;
    for (let k = 0; k < n; k++) { const e = A[idx[k]]; e.engaged = e.b.keepAway > 0 ? true : melee++ < C.engaged || !!e.captain; }
    // the engaged first, then the waiting: each set spread evenly all round on its own ring (the seventh review: "foes
    // pile into knots": spread together, the nearest few, who arrive from one side, stood a couple of metres apart)
    idx.sort((a, b) => (A[a].engaged === A[b].engaged ? 0 : A[a].engaged ? -1 : 1) || bearing(A[a]) - bearing(A[b]));
    let ne = 0;
    while (ne < n && A[idx[ne]].engaged) ne++;
    this.spread(idx, 0, ne, 0);
    this.spread(idx, ne, n, 1);
  }

  /** Places foes idx[from..to) (sorted by bearing) evenly round the player, turned to keep each nearest its bearing. */
  private spread(idx: Uint16Array | Int32Array | Uint32Array, from: number, to: number, outer: number): void {
    const n = to - from, C = this.T.crowd, A = this.active, p = this.p;
    if (n <= 0) return;
    const step = Math.PI * 2 / n;
    let sx = 0, sz = 0;
    for (let k = 0; k < n; k++) { const e = A[idx[from + k]], a = Math.atan2(e.x - p.x, e.z - p.z); sx += Math.sin(a - step * k); sz += Math.cos(a - step * k); }
    const base = Math.atan2(sx, sz);
    for (let k = 0; k < n; k++) {
      const e = A[idx[from + k]];
      e.ang = base + step * k + (outer ? step * 0.5 : 0);
      e.ring = e.b.keepAway > 0 ? e.b.keepAway : !outer ? C.ringNear + e.radius : C.ringFar + (k % 3) * 1.2;
    }
  }

  /** May `e` start a blow now? */
  private mayAttack(e: Foe): boolean {
    const C = this.T.crowd;
    if (e.captain || e.b.ignoresTurns) return true;
    if (e.moves.attacks.every(a => a.projectile || a.weight <= 0)) return this.h.sinceStart > C.gap * 0.5;
    return e.engaged && this.h.attackers < C.attackers && this.h.sinceStart >= C.gap;
  }

  // ---- a foe --------------------------------------------------------------------------------------------------------

  private endAttack(e: Foe): void { e.atk = null; e.hit = 0; }

  private foe(e: Foe): void {
    e.t += DT; e.stateTime = e.t; e.sinceStrike += DT;
    braceStep(e, DT);
    if (e.calm > 0) e.calm -= DT;
    if (e.guardOff > 0) e.guardOff -= DT;
    if (e.st === FS.DEAD) return;
    if (this.heroes.length > 1) this.pickTarget(e);
    this.foeStep(e);
  }

  /** Co-op: a foe turns to the nearest hero on its island when the one it fought has gone (aboard, fallen, away). */
  private pickTarget(e: Foe): void {
    const F = this.T.foe, cur = e.tgt || this.heroes[0];
    const here = (h: Hero) => h.p.st !== PS.SAIL && h.p.st !== PS.DEAD && h.p.island === e.island;
    if (e.alert && here(cur) && Math.hypot(cur.p.x - e.x, cur.p.z - e.z) < F.leash) return;
    let best: Hero | null = null, bd = Infinity;
    for (const h of this.heroes) if (here(h)) { const d = Math.hypot(h.p.x - e.x, h.p.z - e.z); if (d < bd) { bd = d; best = h; } }
    if (best && best !== cur && bd < (e.alert ? F.leash : F.sight * e.island.sight)) { e.tgt = best; this.h = best; }
  }

  private foeStep(e: Foe): void {
    const T = this.T, F = T.foe, p = this.p;
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    const playerHere = p.st !== PS.SAIL && p.st !== PS.DEAD && p.island === e.island;
    // noticing the player
    if (!e.alert && playerHere && e.calm <= 0 && d < F.sight * e.island.sight) this.alertFoe(e);
    if (e.alert && (!playerHere || d > F.leash)) { e.alert = false; e.st = FS.HOME; e.t = 0; this.endAttack(e); if (e.captain && p.st !== PS.DEAD) this.endCaptainFight('fled', e); }
    let mvx = 0, mvz = 0, sp = 0;
    switch (e.st) {
      case FS.IDLE: {
        // a patrol walks its trail; a camp's foe stands by its fire
        if (e.rec?.patrol === undefined) return;
        const at = patrolAt(e.island, e.rec, this.step, this.home), gx = at.x - e.x, gz = at.z - e.z, gd = Math.hypot(gx, gz);
        if (gd < 0.3) break;
        if (gd > 4) { e.st = FS.HOME; e.t = 0; break; }
        mvx = gx / gd; mvz = gz / gd; sp = Math.min(PATROL_SPEED * 1.1, gd / DT);
        break;
      }
      case FS.HOME: {
        const at = patrolAt(e.island, e.rec!, this.step, this.home);
        route(e.island, e.x, e.z, at.x, at.z, this.tmp);
        const hx = this.tmp.x - e.x, hz = this.tmp.z - e.z, hd = Math.hypot(hx, hz);
        if (Math.hypot(at.x - e.x, at.z - e.z) < 1) { e.st = FS.IDLE; e.t = 0; break; }
        mvx = hx / hd; mvz = hz / hd; sp = e.b.speed * 0.6;
        break;
      }
      case FS.FLEE: {
        // terrified (not a coward's flight): runs a few seconds, then its nerve comes back
        if (e.scared > 0) {
          if ((e.scared -= DT) <= 0) { e.st = FS.CIRCLE; e.t = 0; e.cd = Math.max(e.cd, 0.5); break; }
          if (d > 18) break;
        } else if (d > 32) { e.alert = false; e.st = FS.IDLE; e.calm = 12; e.nerve = true; break; }
        // a coward run down turns at bay and fights to the end (it looped between running and walking home, 2026-12-08)
        else if (d < 2.5 && e.t > 1) { e.nerve = true; e.st = FS.CIRCLE; e.t = 0; e.cd = Math.min(e.cd, 0.3); break; }
        mvx = -dx / (d || 1); mvz = -dz / (d || 1); sp = e.b.speed * 1.15;
        break;
      }
      case FS.CIRCLE: {
        if (e.cd > 0) e.cd -= DT * e.b.attackRate * e.island.attackRate;
        // a coward runs once hurt or left alone
        if (e.b.fleeBelow > 0 && !e.nerve && (e.hp < e.maxHp * e.b.fleeBelow || this.friendsNear(e) <= e.b.fleeWhenAlone)) { e.st = FS.FLEE; e.t = 0; break; }
        // to its place on the ring round the player
        route(e.island, e.x, e.z, p.x - Math.sin(e.ang) * e.ring, p.z - Math.cos(e.ang) * e.ring, this.tmp);
        const gx = this.tmp.x - e.x, gz = this.tmp.z - e.z, gd = Math.hypot(gx, gz);
        if (gd > 0.4) { mvx = gx / gd; mvz = gz / gd; sp = Math.min(e.b.speed * (gd > 6 ? 1 : T.crowd.slotSpeed), gd / DT); }
        const reach = e.moves.range + e.radius;
        const ranged = e.b.keepAway > 0;
        if (e.cd <= 0 && (ranged ? d < e.moves.range : d < reach + 2.5) && this.mayAttack(e)) {
          // a boss with something to throw throws it now and then when the player stands off
          const hurl = !ranged && !!e.captain?.drawn && d > 4.5 && e.moves.attacks.some(a => a.projectile) && this.rng.next() < 0.5;
          this.startAttack(e, (ranged && d > 3) || hurl);
        }
        break;
      }
      case FS.WINDUP: {
        const h = e.atk!.hits[e.hit], up = h.startup / e.b.attackRate;
        // tracks the player through most of the wind-up, then commits; steps in to reach
        if (e.t < up * 0.75) e.yaw = turnTo(e.yaw, toP, F.turn * DT);
        if (!e.atk!.projectile && d > h.reach * 0.8) { mvx = dx / d; mvz = dz / d; sp = Math.min(e.atk!.leap ?? e.b.speed * 1.2, (d - h.reach * 0.7) / Math.max(DT, up - e.t)); }
        if (e.t >= up) {
          e.st = FS.ACTIVE; e.t = 0; e.landed = false;
          if (e.atk!.projectile) for (let v = 0, n = e.atk!.volley ?? 1; v < n; v++) this.throwAt(e, (v - (n - 1) / 2) * 0.22);
          if (e.atk!.summon && e.hit === 0) this.summon(e, e.atk!.summon);
        }
        break;
      }
      case FS.ACTIVE: {
        const h = e.atk!.hits[e.hit];
        if (!e.landed && !e.atk!.projectile && d <= h.reach + T.player.radius && Math.abs(angDiff(toP, e.yaw)) <= h.arc / 2 + 0.25) {
          e.landed = true;
          if (p.iframes <= 0 && p.st !== PS.SAIL && p.st !== PS.DEAD) this.hurtPlayer(h.damage, e);
        }
        if (e.t >= h.active) { e.st = FS.FOLLOW; e.t = 0; e.sinceStrike = 0; }
        break;
      }
      case FS.FOLLOW: {
        const h = e.atk!.hits[e.hit];
        if (e.t >= (h.follow || 0)) {
          if (e.hit + 1 < e.atk!.hits.length) { e.hit++; e.st = FS.WINDUP; e.t = 0; }
          else { e.st = FS.RECOVER; e.t = 0; }
        }
        break;
      }
      case FS.RECOVER:
        if (e.t >= (e.atk?.recovery ?? 0.4)) { this.endAttack(e); e.st = FS.CIRCLE; e.t = 0; e.cd = this.rng.range(F.cooldown[0], F.cooldown[1]); }
        break;
      case FS.STAGGER:
        if (e.t >= F.stagger) { e.st = FS.CIRCLE; e.t = 0; e.cd = Math.max(e.cd, 0.3); break; }
        // (the reviews: "fights are a knot") Shadow of War's blows throw a foe back a step, so the fight opens out
        if (!e.captain && d > 0.01) { mvx = -dx / d; mvz = -dz / d; sp = F.knockback * (1 - e.t / F.stagger); }
        break;
      case FS.STUN: case FS.DOWN:
        if (e.t >= e.stunFor) { e.st = FS.CIRCLE; e.t = 0; e.cd = Math.max(e.cd, 0.4); break; }
        if (e.st === FS.DOWN && !e.captain && e.t < 0.5 && d > 0.01) { mvx = -dx / d; mvz = -dz / d; sp = F.knockback * 1.2 * (1 - e.t / 0.5); }
        break;
    }
    if (e.st === FS.CIRCLE || e.st === FS.FLEE || e.st === FS.HOME || (e.st === FS.IDLE && sp > 0)) {
      const face = e.st === FS.CIRCLE ? toP : Math.atan2(mvx, mvz);
      if (sp > 0.1 || e.st === FS.CIRCLE) e.yaw = turnTo(e.yaw, face, F.turn * DT * (e.b.guardFront ? 0.45 : 1));
    }
    // a foe on its feet carries momentum like the hero (it eases into a run and out of it); blows, lunges and
    // knock-backs move it at once
    const loco = e.st === FS.CIRCLE || e.st === FS.FLEE || e.st === FS.HOME || e.st === FS.IDLE;
    if (loco) { const k = Math.min(1, F.accel * DT); e.vx += (mvx * sp - e.vx) * k; e.vz += (mvz * sp - e.vz) * k; sp = Math.hypot(e.vx, e.vz); }
    else { e.vx = mvx * sp; e.vz = mvz * sp; }
    if (sp > 0.01) {
      let nx = e.x + e.vx * DT, nz = e.z + e.vz * DT;
      if (!onLand(e.island, nx, nz, 1.2)) { nx = e.x; nz = e.z; }
      if (wallPush(e.island, nx, nz, e.radius, this.tmp)) { nx = this.tmp.x; nz = this.tmp.z; }
      e.x = nx; e.z = nz; e.y = heightAt(e.island, e.x, e.z);
    }
  }

  private friendsNear(e: Foe): number {
    let n = 0;
    for (const o of this.active) if (o !== e && o.alive() && o.alert && Math.abs(o.x - e.x) < 15 && Math.abs(o.z - e.z) < 15) n++;
    return n;
  }

  private startAttack(e: Foe, ranged: boolean): void {
    const list = e.moves.attacks;
    let sum = 0;
    for (const a of list) if (a.weight > 0 && !!a.projectile === ranged) sum += a.weight;
    let r = this.rng.next() * sum, atk = list[0];
    if (sum <= 0) atk = list.find(a => !a.projectile) || list[0];
    else for (const a of list) if (a.weight > 0 && !!a.projectile === ranged && (r -= a.weight) <= 0) { atk = a; break; }
    e.atk = atk; e.hit = 0; e.st = FS.WINDUP; e.t = 0; e.blows++;
    e.red = !!atk.red || (e.b.redChance > 0 && this.rng.next() < e.b.redChance) || (!!e.rules?.redEvery && e.blows % e.rules.redEvery === 0);
    if (atk.projectile) e.red = false;
    if (!e.b.ignoresTurns && !e.captain && !atk.projectile) { this.h.sinceStart = 0; this.h.attackers++; }
  }

  /** A boss calls `n` of his island's foes to him (a war cry): records like any, woken at his side and alerted. At most
   *  `n` of his summoned stand at once. */
  private summon(e: Foe, n: number): void {
    const I = e.island, R = this.d.recipes.get(I.recipe);
    if (!R) return;
    const mine = this.active.filter(o => o.alive() && o.rec && o.rec.camp === -9000 - e.slot).length;
    const want = Math.min(n - mine, this.free.length);
    if (want <= 0) return;
    const rng = new Rng(derive(this.seed, 'summon', this.step)), base = this.records.length;
    for (let j = 0; j < want; j++) {
      const a = e.yaw + Math.PI + (j - (want - 1) / 2) * 0.9;
      let x = e.x + Math.sin(a) * 5, z = e.z + Math.cos(a) * 5;
      if (!onLand(I, x, z, 2)) { x = e.x; z = e.z; }
      this.records.push({ id: `${I.id}:summon${this.step}:${j}`, island: I.id, archetype: rng.weighted(R.archetypes), region: e.b.region, seed: derive(this.seed, 'summoned', this.step * 8 + j), x, z, camp: -9000 - e.slot });
    }
    const dead = new Int32Array(this.records.length).fill(-1), slot = new Int16Array(this.records.length).fill(-1), beaten = new Uint8Array(this.records.length);
    dead.set(this.recDead); slot.set(this.recSlot); beaten.set(this.recBeaten); this.recDead = dead; this.recSlot = slot; this.recBeaten = beaten;
    for (let k = base; k < this.records.length && this.free.length; k++) {
      const o = this.activate(this.records[k], k);
      (this.records[k] as FoeRecord & { _k?: number })._k = k;
      o.alert = true; o.tgt = e.tgt; o.st = FS.CIRCLE; o.cd = 1.0;
    }
  }

  private throwAt(e: Foe, spread = 0): void {
    const p = this.p, F = this.T.foe;
    const q = this.proj.find(x => !x.live);
    if (!q) return;
    // aimed where the player will be
    const d = Math.hypot(p.x - e.x, p.z - e.z), lead = d / F.projectileSpeed;
    const tx = p.x + p.vx * lead * 0.6, tz = p.z + p.vz * lead * 0.6, dd = Math.hypot(tx - e.x, tz - e.z) || 1;
    const ux = (tx - e.x) / dd, uz = (tz - e.z) / dd, c = Math.cos(spread), sn = Math.sin(spread);
    q.live = true; q.x = e.x; q.y = e.y + 1.6 * e.b.scale; q.z = e.z; q.vx = (ux * c + uz * sn) * F.projectileSpeed; q.vz = (uz * c - ux * sn) * F.projectileSpeed;
    q.t = 0; q.dmg = e.atk!.hits[e.hit].damage; q.from = e.slot;
  }

  /** A thrown blow that reaches the player within `within` s, or null. */
  incoming(within: number): Projectile | null {
    const p = this.p;
    for (const q of this.proj) {
      if (!q.live) continue;
      const dx = p.x - q.x, dz = p.z - q.z, sp = Math.hypot(q.vx, q.vz), along = (dx * q.vx + dz * q.vz) / sp;
      if (along > 0 && along / sp < within && Math.abs(dx * q.vz - dz * q.vx) / sp < 1.2) return q;
    }
    return null;
  }

  private projectiles(): void {
    for (const q of this.proj) {
      if (!q.live) continue;
      q.t += DT; q.x += q.vx * DT; q.z += q.vz * DT;
      if (q.t > 1.6) { q.live = false; continue; }
      for (const h of this.heroes) {
        const p = h.p;
        if (Math.hypot(q.x - p.x, q.z - p.z) < 0.8 && p.st !== PS.SAIL && p.st !== PS.DEAD) {
          q.live = false; this.h = h;
          if (p.iframes <= 0 && p.st !== PS.COUNTER) this.hurtPlayer(q.dmg, this.pool[q.from]);
          break;
        }
      }
    }
    this.h = this.heroes[0];
  }

  /** Bodies keep apart (foe from foe, the player pushes foes): a grid rebuilt each step, no allocation. */
  private separate(): void {
    const A = this.active, head = this.gHead, next = this.gNext, H = this.heroes;
    head.fill(-1);
    const space = this.T.crowd.space, cell = 2.5, key = (x: number, z: number) => ((Math.floor(x / cell) * 73856093) ^ (Math.floor(z / cell) * 19349663)) & 1023;
    for (let i = 0; i < A.length; i++) { const e = A[i]; if (!e.alive()) continue; const k = key(e.x, e.z); next[i] = head[k]; head[k] = i; }
    for (let i = 0; i < A.length; i++) {
      const e = A[i];
      if (!e.alive() || e.st === FS.IDLE) continue;
      const cx = Math.floor(e.x / cell), cz = Math.floor(e.z / cell);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        for (let j = head[((cx + ox) * 73856093 ^ (cz + oz) * 19349663) & 1023]; j >= 0; j = next[j]) {
          if (j === i) continue;
          const o = A[j], dx = e.x - o.x, dz = e.z - o.z, d2 = dx * dx + dz * dz, rr = e.radius + o.radius;
          // two foes waiting their turn keep a little room between them, eased apart (Shadow of War's ring of orcs, each
          // readable; the eighth and ninth reviews: "foes still form a line or a knot on the hero")
          const room = e.st === FS.CIRCLE && o.st === FS.CIRCLE ? rr + space : rr;
          if (d2 >= room * room || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), push = d < rr ? (rr - d) * 0.5 : (room - d) * 0.06;
          e.x += dx / d * push; e.z += dz / d * push;
        }
      }
      for (let hi = 0; hi < H.length; hi++) {
        const p = H[hi].p;
        if (p.st === PS.SAIL) continue;
        const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz), rr = e.radius + this.T.player.radius;
        if (d < rr && d > 1e-4 && p.st !== PS.VAULT) { e.x += dx / d * (rr - d); e.z += dz / d * (rr - d); }
      }
    }
  }

  // ---- reading the world -------------------------------------------------------------------------------------------

  /** What a frame needs, packed: returns the floats used. `out` must hold HEAD + maxActive * FOE_STRIDE + MAX_PROJ * PROJ_STRIDE. */
  snapshot(out: Float32Array, view = 0): number {
    this.h = this.heroes[view] || this.heroes[0];
    const p = this.p, s = this.ship, T = this.T;
    const lv = levelOf(this.d.progression, this.save.xp);
    out[0] = this.step; out[1] = p.x; out[2] = p.y; out[3] = p.z; out[4] = p.yaw; out[5] = p.st; out[6] = p.t; out[7] = p.hp; out[8] = p.maxHp;
    out[9] = this.might.value / T.might.max; out[10] = p.combo; out[11] = s.x; out[12] = s.z; out[13] = s.yaw; out[14] = s.speed;
    out[15] = lv.level; out[16] = lv.into; out[17] = lv.next; out[18] = p.target && p.target.alive() ? p.target.slot : -1;
    out[19] = Math.hypot(p.vx, p.vz); out[20] = this.islands.indexOf(p.island!);
    out[21] = this.captainFight ? this.captainFight.foe.slot : -1;
    out[22] = this.captainFight ? this.captainFight.foe.hp / this.captainFight.foe.maxHp : 0;
    out[23] = p.st === PS.SAIL ? (this.dockNear(s.x, s.z) ? 1 : 0) : (this.brokenNear() ? 4 : Math.hypot(s.x - p.x, s.z - p.z) < T.ship.boardRange ? 2 : this.chestNear() ? 3 : 0);
    out[24] = this.active.length; out[25] = p.dur;
    out[28] = this.executeReady() ? 1 : 0;
    { const o = this.ringOpen(); out[29] = this.ringAt(Math.hypot(p.x, p.z)); out[30] = o.ring; out[31] = o.need === 'boss' ? 1 : o.need === 'hull' ? 2 : 0; }
    { const o = this.objective(); out[32] = o.kind; out[33] = o.x; out[34] = o.z; out[35] = o.at; }
    out[36] = this.T.strike.moves[p.strike]?.pose ?? 0; out[37] = p.sHit;
    let k = HEAD, n = 0;
    const nA = this.active.length, nAll = Math.min(T.world.maxActive, nA + this.allies.length);
    for (let j = 0; j < nAll; j++) {
      const e = j < nA ? this.active[j] : this.allies[j - nA];
      out[k] = e.slot; out[k + 1] = e.x; out[k + 2] = e.y; out[k + 3] = e.z; out[k + 4] = e.yaw; out[k + 5] = e.st;
      out[k + 6] = e.t; out[k + 7] = e.hp / e.maxHp; out[k + 8] = e.alive() ? e.sign(T.counter.hold) : 0;
      out[k + 9] = Math.hypot(e.vx, e.vz); out[k + 10] = (e.alert ? 1 : 0) | (e.engaged ? 2 : 0) | (e.captain ? 4 : 0) | (e.ally ? 8 : 0);
      out[k + 11] = e.atk ? (e.st === FS.WINDUP ? e.t / (e.atk.hits[e.hit].startup / e.b.attackRate) : 1) : 0;
      out[k + 12] = e.atk ? e.moves.attacks.indexOf(e.atk) : -1; out[k + 13] = e.b.scale;
      k += FOE_STRIDE; n++;
    }
    out[26] = n;
    let m = 0;
    const pk = HEAD + T.world.maxActive * FOE_STRIDE;
    for (const q of this.proj) if (q.live) { out[pk + m * PROJ_STRIDE] = q.x; out[pk + m * PROJ_STRIDE + 1] = q.y; out[pk + m * PROJ_STRIDE + 2] = q.z; out[pk + m * PROJ_STRIDE + 3] = Math.atan2(q.vx, q.vz); m++; }
    out[27] = m;
    // the other heroes (co-op): their index, body and state
    const hk = pk + MAX_PROJ * PROJ_STRIDE;
    let o = 0;
    for (const h of this.heroes) {
      if (h === this.h) continue;
      const q = h.p, b = hk + 1 + o * HERO_STRIDE;
      out[b] = h.i; out[b + 1] = q.x; out[b + 2] = q.y; out[b + 3] = q.z; out[b + 4] = q.yaw; out[b + 5] = q.st; out[b + 6] = q.t;
      out[b + 7] = q.hp / (q.maxHp || 1); out[b + 8] = Math.hypot(q.vx, q.vz); out[b + 9] = q.target && q.target.alive() ? q.target.slot : -1;
      o++;
    }
    out[hk] = o;
    this.h = this.heroes[0];
    return hk + 1 + MAX_HEROES * HERO_STRIDE;
  }

  private chestNear(): boolean {
    const I = this.p.island, p = this.p;
    if (!I) return false;
    for (const q of I.pois) if (q.kind === 'chest' && !this.ws.chests.includes(q.id) && Math.hypot(q.x - p.x, q.z - p.z) < 3) return true;
    return false;
  }

  /** A hash of every body's state: the same seed, data and inputs give the same hash. */
  hash(): number {
    let h = 0x811c9dc5;
    const mix = (v: number) => { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 0x01000193); };
    const p = this.p;
    mix(this.step); mix(p.x); mix(p.z); mix(p.hp); mix(p.st); mix(this.might.value); mix(this.ship.x); mix(this.ship.z);
    for (const e of this.active) { mix(e.slot); mix(e.x); mix(e.z); mix(e.hp); mix(e.st); }
    for (let i = 1; i < this.heroes.length; i++) { const q = this.heroes[i].p; mix(q.x); mix(q.z); mix(q.hp); mix(q.st); }
    return h >>> 0;
  }

  /** Island stats for the bench and the map. */
  densityOf(id: string) { return density(this.island(id), this.T.player.run); }

  bufferSize(): number { return HEAD + this.T.world.maxActive * FOE_STRIDE + MAX_PROJ * PROJ_STRIDE + 1 + MAX_HEROES * HERO_STRIDE; }
}

const noWall = () => false;
const IDLE: Input = { mx: 0, mz: 0, press: 0, hold: 0 };
const dist2 = (e: { x: number; z: number }, p: { x: number; z: number }) => (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
export function turnTo(a: number, b: number, max: number): number {
  const d = angDiff(b, a);
  return a + Math.max(-max, Math.min(max, d));
}
