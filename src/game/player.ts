// Moved from js/player.js by tools/migrate/to-modules.mjs.
import * as ArenaSim from '../sim/index.ts';
import { BODY_HEIGHT, angDiff, clamp, inRect, isInFront, lerp, turnToward } from './helpers.js';
import { CONFIG } from './config.js';
import { ITEMS } from './data/player.js';
import { STORY_ABILITY_BY_ID } from './data/abilities.js';
import { PROP_KINDS } from './data/props.js';
import { ES, PHASE, PLAYER_GROUPS, PS } from './states.js';
import { events } from './events.js';
// @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
import { world } from './world.js';
import { EASE, attackEndPose, emitAttackEvents, phaseSpan } from './attack-anim.js';
import { approachVel, attackTimeline, clampToWorld, closedGateBetween, fallDamage, findEnemies, gateBetween, integrateBody } from './character.js';
import { late } from './late.js';
import type { Rig } from './rig.js';
import type {
  Blink, Buffered, Climb, ClimbSpot, Controls, Dive, Held, Hooked, Incoming, Inventory, Item, Kit, Move, PerkState, PlayerAttack,
  PlayerDef, PlayerFoe, PressSlot, Rewind, Seize, Spot, StoryAbility, StruckBy, Trail, TrailPlace, Zip,
} from './player-types.ts';

/** A player state's name (PS). */
type PlayerState = typeof PS[keyof typeof PS];
/** A state group's name (PLAYER_GROUPS). */
type PlayerGroup = keyof typeof PLAYER_GROUPS;
// ============================================================================
// 5. Player
// ============================================================================
// Inventory: { itemId: { count, max } }, created from the player definition.
// Counterstep's probe of the spot behind a foe (Player.flashBehind): one body, reused.
const FLASH_PROBE = { x: 0, y: 0, z: 0, px: 0, pz: 0, radius: 0.5, height: 1.8, grounded: true };
const DIVE_AT = { x: 0, z: 0 }, DIVE_FROM = { x: 0, z: 0 };   // Phoenix Dive's points, reused (diveStep)
const diveEase = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const makeInventory = (list: PlayerDef['inventory']): Inventory => Object.fromEntries(list.map(it => [it.item, { count: it.count, max: it.max }]));
// Vanishing Step ends on these: an attack begun or a drink.
const VANISH_ENDS: ReadonlySet<string> = new Set([PS.ATTACK, PS.JUMP_ATTACK, PS.USE_ITEM]);
const RUN_KEEPS: ReadonlySet<string> = new Set([PS.IDLE, PS.WALK, PS.ROLL, PS.JUMP, PS.FALL, PS.CLIMB]);   // (pass 454) a vault keeps the run   // states the run survives (setState, pass 326)

// How far a body's combo has climbed toward its flashiest, 0 to 1 (pass 420's marks and blade, pass 428's moves): full at a
// couple of takedowns' worth of blows. Drawing reads it; the fight never does.
function comboFlow(p: { combo?: number } | null | undefined) { return Math.min(1, ((p && p.combo) || 0) / (2.5 * CONFIG.combo.takedown)); }

// The states the counter key cuts short at once (Player.counterPress): free, mid-blow, mid-dash, landing, a bot's guard.
const COUNTER_FROM: ReadonlySet<string> = new Set([PS.IDLE, PS.WALK, PS.ATTACK, PS.ROLL, PS.LAND, PS.BLOCK]);
// Story's permanent abilities held by these ids (pass 513): the STORY_ABILITIES entries, in the order given, each once.
// Unknown or repeated ids are dropped. Pure: the save's list and the game's both read through it.
function storyAbilitiesOf(ids: unknown): StoryAbility[] {
  const out: StoryAbility[] = [];
  if (!Array.isArray(ids)) return out;
  for (const id of ids) {
    const b = typeof id === 'string' && Object.hasOwn(STORY_ABILITY_BY_ID, id) ? STORY_ABILITY_BY_ID[id] : null;
    if (b && !out.includes(b)) out.push(b);
  }
  return out;
}
class Player {
  // The fields, declared only (`declare`: no field is defined by the class body; the constructor and the methods set them).
  declare def: PlayerDef;
  /** Where presses come from: the keyboard/pad (late.input), or a bot's hands, set before the body steps where there is no input. */
  declare ctl: Controls;
  declare rig: Rig;
  declare radius: number; declare height: number; declare maxHp: number;
  declare inventory: Inventory;
  declare x: number; declare y: number; declare z: number; declare yaw: number;
  declare vx: number; declare vy: number; declare vz: number; declare kx: number; declare kz: number;
  declare grounded: boolean; declare peak: number; declare fallHeight: number; declare inPit: boolean;
  /** Where the body stood the step before (savePrev). */
  declare px: number; declare py: number; declare pz: number; declare pyaw: number;
  declare hp: number;
  declare tint: number; declare flash: number; declare brace: number; declare walkPhase: number;
  declare reboundK: number; declare rebounded: boolean;
  /** (pass 438, drawing only) where in the swing the blade met a guard. */
  declare reboundAt?: number | null;
  declare root: number; declare rootKind: string | null; declare rootT: number;
  declare riposte: number; declare flashDist: number; declare phasing: boolean;
  declare dashes: number;
  declare deflect: number; declare deflectLock: number;
  declare deflectedBlow: { enemy: PlayerFoe; key: number } | null;
  declare state: PlayerState; declare stateTime: number;
  /** s down on the ground (a bell's toll), drawing only. */
  declare downFor?: number;
  declare attack: PlayerAttack | null;
  declare payload: ArenaSim.Strike | null;
  declare hitbox: ArenaSim.Hitbox | null;
  declare stunTime: number;
  declare usingItem: Item | null;
  declare activeAt: number; declare landTime: number; declare landHit: boolean;
  declare attackT: number; declare chargeT: number;
  /** 0 not yet, 1 holding, 2 released (or none). */
  declare charge: number;
  /** Set at every blow's start (beginAttack): whether its hitbox met anyone, and whether it missed. */
  declare blowTouched: boolean; declare whiffed: boolean;
  /** The run's speed carried into a blow (beginAttack). */
  declare carry?: number;
  declare lungeTuning?: ArenaSim.LungeTuning;
  declare buffer: Buffered | null;
  declare comboFrom: PlayerAttack | null; declare comboTimer: number;
  /** The key pose a chained blow starts from (drawing). */
  declare chainPose?: ReturnType<typeof attackEndPose>;
  /** A running Finishing Blow's state: src/game/finisher.js owns its shape. */
  declare exec: unknown;
  declare execGrace: number;
  declare doomTime: number; declare doomDrain: number;
  declare kit: Kit;
  declare perk: PerkState;
  /** Settles this body's powers at once (a server bot's own); unset, abilityReport finds who does. */
  declare onAbility: ((when: string, ctx: unknown) => void) | null;
  declare lastHp: number; declare lowReported: boolean;
  declare huntArmed?: boolean;
  declare storyHeld?: StoryAbility[];
  /** Charge spent by a press, given back if the server refuses it (pressRefused). */
  declare pressSpent?: Record<string, number>;
  declare blink: Blink | null; declare breathLow: boolean;
  declare dive: Dive | null; declare diveGrace: number;
  declare trail: Trail | null; declare rewind: Rewind | null;
  declare climb?: Climb | null;
  /** s pushed into something a context move may clear (climbCheck). */
  declare pressT: number;
  declare rally: number; declare rallyHold: number; declare rallyHp: number;
  declare regenCalm: number; declare regenHp: number;
  declare lastChanceFrom: PlayerFoe | null;
  declare combo: number; declare comboIdle: number; declare comboSpent: number; declare flowSince: number;
  declare flowLast: string[]; declare flowSeed: number;
  declare mightMeter: ArenaSim.MightMeter;
  /** The run (src/sim/player/move.ts Runner) and the plant-and-pivot. */
  declare runK?: number; declare runLeft?: number; declare stillFor?: number; declare pivot?: number;
  declare dropped?: boolean;
  declare zip?: Zip | null;
  declare autoCounter?: PlayerFoe | null;
  declare counterFoe?: PlayerFoe | null;
  declare vault?: { e: PlayerFoe; d: number } | null;
  declare dashNo?: number; declare dashFromX?: number; declare dashFromZ?: number;
  declare held?: Held | null;
  declare hooked?: Hooked | null;
  /** How big the last flinch looks (drawing). */
  declare hitK?: number;
  /** Reused outs of the defence's rules (src/sim/combat/defence.ts). */
  declare takenOut?: ArenaSim.Taken; declare flooredOut?: ArenaSim.Floored;
  /** A lobby's id for a body that is someone's (unset: this browser's own player). */
  declare id?: string;
  /** Vanishing Step's time left on a teammate's body (src/game/net-view.js). */
  declare vanishLeft?: number;
  /** The figure's body radius, where it differs from the feet's. */
  declare bodyRadius?: number;
  /** How the body looks each frame (src/game/player-pose.js installs it). */
  declare pose: (tt: number, ctx: unknown) => void;

  constructor(def: PlayerDef, x: number, z: number, yaw: number, y = 0) {
    this.def = def;
    this.ctl = typeof late.input !== 'undefined' ? late.input : null;   // where presses come from: the keyboard/pad, or a bot's hands (js/bot.js)
    this.rig = new late.Rig(def.look);
    this.radius = def.radius; this.height = BODY_HEIGHT * def.look.scale;
    this.maxHp = def.stats.maxHp;
    this.inventory = makeInventory(def.inventory);
    this.x = x; this.y = y; this.z = z; this.yaw = yaw;
    this.vx = this.vy = this.vz = 0; this.kx = this.kz = 0;
    this.grounded = true; this.peak = y; this.fallHeight = 0; this.inPit = false;   // see integrateBody
    // No stamina, guard bar or poise (pass 96, PLAN.md "No hidden meters"): health and the dashes are the only meters.
    this.hp = this.maxHp;
    this.tint = 0; this.flash = 0; this.brace = 0; this.walkPhase = 0;
    this.reboundK = 0; this.rebounded = false;   // the clang (pass 316): the blade's bounce off a guard (visual), and whether this blow bounced
    this.root = 0; this.rootKind = null; this.rootT = 0;   // a held strike's s left planted (pressRoot), which, and since when
    this.riposte = 0; this.flashDist = 0; this.phasing = false;      // riposte: timer: > 0 while the next blow is a riposte (after a deflect that opened a foe, or a perfect dodge)
    this.dashes = CONFIG.player.dashCharges;   // dash charges held (fractional while one comes back)
    // The deflect (CONFIG.parry): s left of an armed press, s of the spam lock, and the blow deflected last ({ enemy, key }):
    // a deflected blow whose hitbox opens a moment later never lands.
    this.deflect = 0; this.deflectLock = 0; this.deflectedBlow = null;
    this.state = PS.IDLE; this.stateTime = 0;
    this.attack = null; this.payload = null; this.hitbox = null; this.stunTime = 0; this.usingItem = null;
    this.activeAt = Infinity; this.landTime = 0; this.landHit = false;
    // Ground attacks run on their own clock (attackT), which stops while a heavy is held to charge (chargeT s so far).
    this.attackT = 0; this.chargeT = 0; this.charge = 0;   // charge: 0 not yet, 1 holding, 2 released (or none)
    this.buffer = null;   // { action, time }: the one remembered press (Souls-style; see bufferInputs)
    this.comboFrom = null; this.comboTimer = 0;   // the attack just finished, whose `next` a quick press still follows
    this.exec = null; this.execGrace = 0;   // a running Finishing Blow (js/finisher.js), and the untouchable time after one
    this.doomTime = 0; this.doomDrain = 0;   // Destined Death (v5.8): s left of the health cut, and HP still to drain
    // Boss Rush's abilities (js/abilities.js): the kit they make, its perks' clocks, and who settles its powers (a
    // server bot's own; unset, abilityReport finds it). lastHp: the health last step, so losing any is noticed.
    this.kit = late.NO_KIT; this.perk = late.abilityPerkState(); this.onAbility = null; this.lastHp = this.hp; this.lowReported = false;
    this.blink = null; this.breathLow = false;   // Counterstep's step under way; Last Breath's band entered
    this.dive = null; this.diveGrace = 0;   // Phoenix Dive's flight under way (diveStart), and its untouchable s after landing
    // Hourglass (press/rewind): the places it keeps (a ring, made with a kit that holds it), and its glide back under way.
    this.trail = null; this.rewind = null;
    // Rally (pass 409, CONFIG.rally): health a blow took that landing blows can still win back, the s it holds before it
    // drains, and the health seen last step (so any loss is noticed, whatever took it).
    this.rally = 0; this.rallyHold = 0; this.rallyHp = this.hp;
    // Natural regeneration (pass 464, CONFIG.player.regen): the calm seconds so far, and the health seen last step (a loss resets the calm).
    this.regenCalm = 0; this.regenHp = this.hp;
    this.lastChanceFrom = null;   // (pass 458) the boss this body's last chance was spent on (takeHit; a lantern gives it back)
    // The combo (pass 420, CONFIG.combo): blows landed in a run (`combo`), s since the last (`comboIdle`), the count the
    // last takedown spent (`comboSpent`), plain strikes since the last finisher (`flowSince`), the moves picked lately
    // (`flowLast`, so the next one differs) and the picks' own seed (the same presses pick the same moves).
    this.combo = 0; this.comboIdle = 0; this.comboSpent = 0; this.flowSince = 0; this.flowLast = []; this.flowSeed = 420;
    // Might (pass 531, CONFIG.might): the meter (0 to max), and s since it last rose (`mightIdle`, which drains it after decayWait).
    this.mightMeter = new ArenaSim.MightMeter(() => CONFIG.might);   // src/sim/combat/might.ts
    this.savePrev();
  }
  // Story's permanent abilities (pass 513, STORY_ABILITIES): their `mods` added to this body's kit. Story only (Game.spawnPlayer
  // and js/story-run.js call it); a body takes them once, so a second call is a no-op. Health is not touched.
  grantStoryAbilities(ids: readonly string[] | null | undefined) {
    if (this.storyHeld || !ids || !ids.length) return;
    const held = storyAbilitiesOf(ids);
    if (!held.length) return;
    this.storyHeld = held;
    const mods = { ...this.kit.mods };
    for (const b of held) for (const k in b.mods) mods[k] = (mods[k] || 0) + b.mods[k]!;
    this.kit = Object.freeze({ ...this.kit, mods: Object.freeze(mods) });
  }
  // Boss Rush's abilities (ABILITIES): the kit of the ids held (one per pick, repeated by upgrades), with the health
  // it gives, full. Called once, on a fresh body.
  grantAbilities(ids: readonly string[]) {
    this.kit = late.abilityKit(ids);
    this.huntArmed = !!this.kit.perks['fightStart/freeDash'];   // Hunter's Pace: waits for this body's first move
    const S = this.def.stats, m = this.kit.mods;
    this.maxHp = S.maxHp * (1 + m.maxHp);
    this.hp = this.lastHp = this.rallyHp = this.maxHp; this.rally = 0;
    const R = CONFIG.abilities.rewind;   // Hourglass: a place every `every` s, made once (nothing allocated as it records)
    this.trail = Object.values(this.kit.pressed).some(s => s.then === 'rewind')
      ? { list: Array.from({ length: R.slots }, () => ({ x: 0, y: 0, z: 0, yaw: 0, hp: 0, safe: false })), i: 0, n: 0, acc: 0 } : null;
  }
  // Hourglass's place `k` steps back (1: the newest).
  trailAt(k: number): TrailPlace { const T = this.trail!; return T.list[(T.i - k + T.list.length * 2) % T.list.length]; }
  // A place every CONFIG.abilities.rewind.every s: where it stands, faces and its health; safe only on the ground, free.
  trailStep(dt: number) {
    const T = this.trail!, R = CONFIG.abilities.rewind;
    if ((T.acc += dt) < R.every) return;
    T.acc -= R.every;
    const q = T.list[T.i];
    q.x = this.x; q.y = this.y; q.z = this.z; q.yaw = this.yaw; q.hp = this.hp;
    q.safe = this.alive() && this.grounded && !this.inPit && this.state !== PS.HELD && this.state !== PS.EXECUTE;
    T.i = (T.i + 1) % T.list.length; T.n = Math.min(T.list.length, T.n + 1);
  }
  // Hourglass: back along its own way to where it stood `time` s ago (the nearest safe place to then, toward now), over
  // CONFIG.abilities.rewind.glide s, untouchable; there its health is the greater of now and then. Returns where it goes
  // ({ x, y, z }), or null with nothing to go back to (the press is spent all the same).
  startRewind(time: number) {
    this.climb = null;   // (pass 454) a power's move takes the body from a vault or a climb
    const T = this.trail, R = CONFIG.abilities.rewind;
    if (!T || !this.alive() || this.state === PS.HELD || this.state === PS.EXECUTE) return null;
    let k = Math.min(T.n, Math.round(time / R.every));
    while (k >= 1 && !this.trailAt(k).safe) k--;
    if (k < 1) return null;
    const to = this.trailAt(k);
    this.rewind = { k, t: 0, time: R.glide, x0: this.x, y0: this.y, z0: this.z, hp: to.hp };
    this.hitbox = null; this.vx = this.vy = this.vz = this.kx = this.kz = 0; this.root = 0; this.hooked = null;
    if (this.state !== PS.IDLE) this.setState(PS.IDLE);
    return { x: to.x, y: to.y, z: to.z };
  }
  // One step of the glide: along the kept places, eased; at its end, there, its health set and the trail begun afresh.
  rewindStep(dt: number) {
    const W = this.rewind!;
    W.t = Math.min(W.time, W.t + dt);
    const k = W.t / W.time, f = k * k * (3 - 2 * k) * W.k, j = Math.min(W.k - 1, Math.floor(f)), u = f - j;
    const a = j === 0 ? null : this.trailAt(j), b = this.trailAt(j + 1);
    const ax = a ? a.x : W.x0, ay = a ? a.y : W.y0, az = a ? a.z : W.z0;
    this.x = lerp(ax, b.x, u); this.y = lerp(ay, b.y, u); this.z = lerp(az, b.z, u);
    this.vx = this.vy = this.vz = this.kx = this.kz = 0;
    if (k < 1) return;
    const to = this.trailAt(W.k), was = this.hp;
    this.x = to.x; this.y = to.y; this.z = to.z; this.yaw = to.yaw; this.grounded = true; this.peak = this.y; this.fallHeight = 0;
    this.hp = Math.max(this.hp, Math.min(W.hp, this.hpCap()));
    this.rewind = null; this.trail!.n = 0; this.trail!.acc = 0;
    events.emit('abilityPerk', { body: this, perk: 'rewind/end', healed: this.hp - was, at: { x: this.x, y: this.y, z: this.z } });
  }
  // Ash Husk: a step back as it is pressed, away from `e` (else from its facing), CONFIG.abilities.husk.step m (a knock).
  huskStep(e: Spot | null) {
    const k = CONFIG.abilities.husk.step * CONFIG.player.knockFriction;
    let dx = -Math.sin(this.yaw), dz = -Math.cos(this.yaw);
    if (e) { const l = Math.hypot(this.x - e.x, this.z - e.z); if (l > 1e-3) { dx = (this.x - e.x) / l; dz = (this.z - e.z) / l; } }
    this.kx = dx * k; this.kz = dz * k;
  }
  // Last Breath (a `low/freeDash` perk): this low, dashes cost no charge; Hunter's Pace's first seconds of a fight too.
  freeDash() {
    if (this.perk.hunt > 0) return true;
    const v = this.kit.perks['low/freeDash']; return !!v && this.hp > 0 && this.hp <= this.maxHp * v.below;
  }
  // An item used this many times as fast (none since pass 409; Quick Draught sped the flask).
  drinkRate() { return 1; }
  alive() { return this.state !== PS.DEAD; }
  in(group: PlayerGroup) { return (PLAYER_GROUPS[group] as ReadonlySet<string>).has(this.state); }
  isFree() { return this.in('free'); }
  isAttacking() { return this.in('attacking'); }
  // (pass 268, js/combat.js separatePair) m the drawn figure reaches ahead of the feet in this move: the dash's long lean, a blow's step in.
  bodyAhead() {
    const A = CONFIG.player.ahead, k = this.state === PS.ROLL ? A.roll : this.state === PS.ATTACK || this.state === PS.JUMP_ATTACK ? A.attack : 0;
    return k && k * Math.min(1, this.stateTime / A.ramp);
  }
  // (pass 305, js/combat.js blowLean) a blow's lean only stops the closing, it never hops the striker back.
  leanShoves() { return this.state === PS.ATTACK || this.state === PS.JUMP_ATTACK; }
  // (pass 282) rad of gait phase per m travelled: a step as long as the legs' swing reaches (CONFIG.player.gait), so the
  // feet stay planted at any speed (it was a fixed 2.6 rad/m, the feet skating at a run).
  static gaitRate(speed: number) { return Math.PI / (2 * CONFIG.player.gait.leg * Math.sin(Player.gaitSwing(speed))); }
  // (pass 305) rad the legs swing at this speed: more with speed, and a run's longer stride on top (CONFIG.player.gait).
  static gaitSwing(speed: number) {
    const C = CONFIG.player, G = C.gait, run = clamp((speed - C.walkSpeed) / (C.run.speed - C.walkSpeed), 0, 1);
    return Math.min(G.max, G.swing + G.perSpeed * speed + G.runSwing * run);
  }
  savePrev() { this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; }
  // The feet's pace on a full push now: walk, run, or between while the run builds or eases (CONFIG.player.run, pass 326).
  runSpeed() { return ArenaSim.runSpeed(this.runK, CONFIG.player.walkSpeed, CONFIG.player.run); }   // src/sim/player/move.ts
  setState(s: PlayerState) {
    if (s !== PS.FALL) this.dropped = false;
    if (this.perk && this.perk.vanish > 0 && VANISH_ENDS.has(s)) { this.perk.vanish = 0; events.emit('abilityPerk', { body: this, perk: 'vanish/end' }); }   // Vanishing Step: an attack or a drink ends it
    if (!RUN_KEEPS.has(s)) this.runLeft = this.runK = this.stillFor = 0;   // a flinch, a blow, a drink or a death ends the run; a dash or a jump carries it (pass 326)
    // (pass 408) a blow left before its zip ends (a dash out, a flinch) leaves the zip's speed behind, never slides on it
    if (this.zip && s !== PS.ATTACK) { this.zip = null; const v = Math.hypot(this.vx, this.vz), cap = CONFIG.player.walkSpeed; if (v > cap) { this.vx *= cap / v; this.vz *= cap / v; } }
    this.state = s; this.stateTime = 0; this.downFor = 0;
  }
  // (pass 391) A bell's toll (js/game-level.js bells): down on the ground `t` s, no damage. Not while untouchable (a
  // dash's i-frames), in the air, dead, held or in a Finishing Blow. True when it took.
  knockDown(t: number) {
    if (!this.alive() || this.invulnerable() || !this.grounded || this.state === PS.HELD || this.state === PS.EXECUTE) return false;
    this.hitbox = null; this.usingItem = null; this.stunTime = t; this.setState(PS.STAGGER); this.downFor = t;
    events.emit('knockedDown', { body: this, time: t });
    return true;
  }
  // Vanishing Step's untouchable, unseen time: the owner's perk clock, else a teammate's pose (`vanishLeft`).
  vanished() { return (this.perk ? this.perk.vanish : 0) > 0 || this.vanishLeft! > 0; }
  // Unbroken: the least health this body keeps now (0: none).
  floorHp() { return this.perk && this.perk.undying > 0 && this.alive() ? CONFIG.abilities.undying.floor : 0; }
  // Health lost to anything but a blow (a burn, a drain, a hazard, a grip, a hard landing): Unbroken holds it at its floor.
  loseHp(n: number) { this.hp = Math.max(Math.min(this.hp, this.floorHp()), this.hp - n); }
  attackPhase() { return attackTimeline(this.attack!, this.attackT).phase; }
  // Rolling (its i-frames), or executing and just after (every source: blows, bolts, shockwaves).
  // The health ceiling: the maximum, less Destined Death's cut while it lasts (CONFIG.bossPowers.destined).
  hpCap() {
    const doom = this.doomTime > 0 ? CONFIG.bossPowers.destined.cut : 0;
    return this.maxHp * Math.max(0.05, 1 - doom);
  }
  invulnerable() { return this.iFramesLeft() > 0 || this.state === PS.EXECUTE || this.execGrace > 0 || !!this.blink || !!this.rewind || !!this.dive || this.diveGrace > 0 || this.vanished(); }
  // Seconds of the dash's i-frames still to come (0 out of a dash; never past the dash's end, however long Long Shadow
  // makes them).
  iFramesLeft() {
    if (this.state !== PS.ROLL) return 0;
    const C = CONFIG.player;
    return Math.min(C.rollIFrames * (1 + (this.kit?.mods.rollIFrames || 0)), C.rollTime) - this.stateTime;
  }
  // A swing already out is not interrupted by hits. Pass 316: nor a heavy-tier blow's wind-up past the feint (a held
  // charge too): the big swing keeps its armour through a light hit, as a foe's committed swing does (CONFIG.enemy.armour);
  // a heavy blow still staggers it (takeHit). The lights stay quick and breakable.
  isCommitted() {
    if (this.state === PS.ATTACK) {
      const tl = attackTimeline(this.attack!, this.attackT), a = this.attack!;
      return tl.phase === PHASE.ACTIVE || (tl.phase === PHASE.STARTUP && (a.feel === 'heavy' || !!a.charge) && (this.charge === 1 || tl.p >= CONFIG.player.commit.armour));
    }
    return this.state === PS.JUMP_ATTACK && !!this.hitbox;
  }
  item(id: string) { return this.inventory[id] || { count: 0, max: 0 }; }
  // Rally (pass 409, CONFIG.rally; docs/combat-freeflow.md "Healing, no magic"): health lost shows as a grey part of the
  // bar for `hold` s, then drains; any health gained fills it back first. Every loss is seen, whatever took it.
  rallyStep(dt: number) { ArenaSim.rallyStep(this, CONFIG.rally, dt); }   // src/sim/combat/health.ts
  // Natural regeneration (pass 464, CONFIG.player.regen; pass 476: slower, and foes no longer hold it off): after `delay` s
  // with no attack and no damage, health comes back at `rate` of the max a second, up to the ceiling. Attacking is a swing,
  // a jump attack, a parry or a takedown (the Finishing Blow); taking damage is any health lost. A foe that is targeting or
  // chasing the player does not pause it. Dead bodies never regenerate.
  regenStep(dt: number) {   // src/sim/combat/health.ts
    ArenaSim.regenStep(this, CONFIG.player.regen, this.state === PS.ATTACK || this.state === PS.JUMP_ATTACK || this.state === PS.PARRY || this.state === PS.EXECUTE, dt);
  }
  // A blow this body landed on foe `e` (not blocked): it wins back some of the grey part (a counter and a heavy more), and
  // the first one on a boss reeling from a stun (`stunned`: it was in ES.STAGGER as the blow met it) heals a chunk.
  rallyLanded(strike: ArenaSim.Landed, e: PlayerFoe | null, stunned: boolean) {   // src/sim/combat/health.ts
    if (!this.alive()) return 0;
    const opening = !!(stunned && e && e.stunHealed !== e.stuns);
    if (opening) e.stunHealed = e.stuns;
    const won = ArenaSim.rallyLanded(this, CONFIG.rally, strike, this.kit ? this.kit.mods.rally || 0 : 0, !!(e && e.isBoss && e.isBoss()), opening);   // Second Wind's bonus
    if (opening) events.emit('openingHeal', { player: this, enemy: e });
    if (won > 0) events.emit('rallied', { player: this, amount: won });
    return won;
  }
  // A full refill (a lantern): health to the top, nothing left grey.
  refill() { this.hp = this.lastHp = this.rallyHp = this.hpCap(); this.rally = 0; this.rallyHold = 0; this.lastChanceFrom = null; }
  refillItems() { for (const [id, it] of Object.entries(this.inventory)) if ((ITEMS as Record<string, Item>)[id].refillOnRest) it.count = it.max; }
  // ---- The combo (pass 420, docs/combat-freeflow.md "Combo"; CONFIG.combo) ----------------------------------------------
  // A blow of this body's landed on a foe (resolveCombat; not turned by a guard): the count climbs, on any foe.
  comboLanded(e: PlayerFoe) {
    if (!this.alive()) return;
    this.combo++; this.comboIdle = 0;
    this.gainMight(CONFIG.might.strike);
    events.emit('combo', { player: this, n: this.combo, enemy: e, ready: this.takedownReady() });
  }
  // The combo is lost: a blow taken (`hit`), nothing landed for CONFIG.combo.keep s (`time`), a death or a rest.
  breakCombo(why: string) {
    if (this.combo > 0) events.emit('comboBreak', { player: this, n: this.combo, why });
    this.combo = 0; this.comboIdle = 0; this.comboSpent = 0; this.flowSince = 0; this.flowLast.length = 0;
  }
  // Blows landed since the last takedown, toward the next (CONFIG.combo.takedown).
  comboToward() { return Math.max(0, this.combo - this.comboSpent); }
  takedownReady() { return this.mightFull(); }   // Shadow of War: the Execution needs a full Might meter (pass 531)
  // Might (pass 531, CONFIG.might): the meter rises on landed blows, counters, perfect dodges and blows taken; it drains
  // once `decayWait` s pass with no gain. A full meter is spent whole on the Execution (F) or the Might Blast (G).
  // The meter itself is the simulation's (src/sim/combat/might.ts); `might` and `mightIdle` read and write it.
  get might() { return this.mightMeter.value; }
  set might(v: number) { this.mightMeter.value = v; }
  get mightIdle() { return this.mightMeter.idle; }
  set mightIdle(v: number) { this.mightMeter.idle = v; }
  mightFull() { return this.mightMeter.full; }
  gainMight(n: number) {
    if (!this.alive()) return;
    const g = this.mightMeter.gain(n);
    if (!g) return;
    events.emit('might', { player: this, n: g.value });
    if (g.filled) events.emit('mightFull', { player: this });
  }
  mightStep(dt: number) { this.mightMeter.step(dt); }
  // The Might Blast (G, full Might): a shockwave round the body that stuns every foe in `blastRadius` m, and spends the meter.
  // Online the blast is local only for now (the server does not check it yet).
  mightBlast(enemies: readonly PlayerFoe[]) {
    if (!this.alive() || !this.mightMeter.spend()) return false;
    const M = CONFIG.might;
    events.emit('mightBlast', { player: this });
    for (const e of enemies || []) {   // src/sim/combat/targets.ts
      if (!ArenaSim.takeable(e, ES.EXECUTED) || !ArenaSim.withinReach(this, e, M.blastRadius, CONFIG.player.zip.levelGap)) continue;
      const strike = late.makeStrike({ id: 'mightBlast', damage: M.blastDamage, poise: M.blastPoise, knock: M.blastKnock, stun: true });
      e.takeHit(strike, this);
    }
    return true;
  }
  // A step of the combo's clock: it holds through a blow under way or a takedown, then breaks after `keep` s with none landed.
  comboStep(dt: number) {
    if (!(this.combo > 0)) return;
    this.comboIdle += dt;
    if (this.comboIdle > CONFIG.combo.keep && this.state !== PS.ATTACK && this.state !== PS.EXECUTE) this.breakCombo('time');
  }
  // The next strike of the combo (CONFIG.combo; each attack's `combo`): the moves its count has opened, the far ones when
  // the zip is long, never the one just thrown; every `finisherEvery` plain strikes a finisher comes in by itself, the
  // flashiest the count allows more often than not. Picked by the body's own seed, so the same play picks the same moves.
  flowPick(dist: number) { return ArenaSim.flowPick(this, Object.values(this.def.moveset.attacks), CONFIG.combo, dist); }   // src/sim/combat/freeflow.ts
  // A strike the combo picked has started: it counts toward the next finisher (a finisher starts the count again).
  flowStarted(a: PlayerAttack) { ArenaSim.flowStarted(this, a); }
  // The foe the stun key's takedown goes to, with the combo ready (the zip's pick: the pushed direction, else the nearest),
  // or null. Never a foe already held, untouchable, or one no blow can hurt (a dummy).
  takedownTarget(mv: Move, enemies: readonly PlayerFoe[]) {
    if (!this.takedownReady()) return null;   // (the first eligible one: a dummy nearer than the foe is passed over)
    return this.zipTarget(mv, enemies, e => e.alive() && !e.training && !e.invulnerable() && e.state !== ES.EXECUTED);
  }
  // (pass 438) Whether the stun key would be the takedown now, with any push: the combo ready and a foe it can take within
  // the zip's reach (a full combo with none at hand is the plain stun). The HUD names the takedown only then. Allocates nothing.
  takedownInReach(enemies: readonly PlayerFoe[]) {
    if (!this.takedownReady()) return false;
    const Z = CONFIG.player.zip;
    for (const e of enemies || []) {
      if ((e.awake && !e.awake()) || !ArenaSim.takeable(e, ES.EXECUTED)) continue;
      if (ArenaSim.withinReach(this, e, Z.range, Z.levelGap) && !gateBetween(this, e)) return true;   // as findEnemies reaches (zipTarget); src/sim/combat/targets.ts
    }
    return false;
  }
  // The takedown (pass 420): the Finishing Blow on `e` (js/finisher.js), a crowd foe downed by it; it spends the combo's
  // count toward the next. Online the server checks the claim and grants it (Simulation.takedown).
  takedown(e: PlayerFoe) {
    this.comboSpent = this.combo; this.mightMeter.reset(); this.buffer = null;
    events.emit('takedown', { player: this, enemy: e });
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) { late.multiplayer.takedown(e); return; }
    late.finisher.start(this, e, { takedown: true });
  }

  // A dash needs a whole charge (Last Breath, Hunter's Pace: none; Ringing Steel's banked dash: that).
  canRoll() { return this.dashes >= 1 || this.freeDash() || this.perk.bank > 0; }
  // A dash is wanted now: a queued press, or a fresh one (only consumed if a dash is possible).
  // A queued dash that can't happen the moment it's allowed (no charge) is dropped, never held.
  wantsRoll() {
    const buffered = this.buffer && this.buffer.action === 'roll';
    if (!this.canRoll()) { if (buffered) this.buffer = null; return false; }
    return buffered || this.ctl.consume('roll');
  }
  // Seconds until `action` (roll or a ground attack) could come out of the current state; Infinity if it cannot.
  untilAllowed(action: string) {
    const C = CONFIG.player, t = this.stateTime;
    switch (this.state) {
      case PS.ATTACK: {
        if (this.charge === 1) return Infinity;
        const [r0, r] = phaseSpan(this.attack, 'recovery');
        if (action !== 'roll') return this.rebounded ? Math.max(0, r0 + r - this.attackT) : Math.max(0, r0 - this.attackT);   // the string chains as the recovery begins (a bounced blow: none)
        if (this.cancellable()) return 0;
        // A dash: from `cancelFrom` of the recovery (pass 308); a whiff draws the follow-through out.
        const K = C.commit, mul = this.whiffed ? K.whiffMul : 1;
        return this.attackT < r0 ? (r0 - this.attackT) * (this.attackPhase() === PHASE.FOLLOW ? mul : 1) + r * K.cancelFrom * mul : Math.max(0, r0 + r * K.cancelFrom - this.attackT) * mul;
      }
      case PS.ROLL: return C.rollTime - t;
      case PS.LAND: return action === 'roll' ? Math.max(0, this.attack!.air!.impactTime - t) : this.landTime - t;
      case PS.HURT: case PS.STAGGER: return this.stunTime - t;
      case PS.USE_ITEM: return !this.usingItem ? 0 : (this.usingItem.useTime - t * this.drinkRate()) / this.drinkRate();
      default: return Infinity;
    }
  }
  // Cancels (pass 308, the combat rework; CONFIG.player.commit): a dash or a deflect takes a blow back only in the first
  // `feint` of its wind-up; once thrown, its strike and follow-through are committed, and the body is free again from
  // `cancelFrom` of its recovery (it was from the follow-through on, pass 85). Aleix: "don't force the player to a slow
  // locked recovery, and allow input queuing": a dash or a deflect pressed before then is kept (bufferInputs) and comes
  // out at that point, at a cost (bailCost). Never while a heavy's charge is held.
  cancellable() {
    if (this.state !== PS.ATTACK || this.charge === 1) return false;
    const K = CONFIG.player.commit, tl = attackTimeline(this.attack!, this.attackT);
    if (tl.phase === PHASE.STARTUP) return K.feint >= 1 || tl.hitIndex === 0 && tl.p < K.feint;
    if (tl.phase === PHASE.FOLLOW) return !!K.follow;   // (pass 453) Arkham's evade: the follow-through gives way too
    if (tl.phase === PHASE.ACTIVE) return !!K.active;   // (pass 465) the strike's own frames: a dodge or a deflect answers at once too
    return tl.phase === PHASE.RECOVERY && tl.p >= K.cancelFrom;
  }
  // A deflect press (block, or the old parry action a bot's hands still press): armed for CONFIG.parry.arm s, unless a
  // press that deflected nothing came within `spamLock` s before it. Returns true if a press was taken.
  pressDeflect() {
    const pressed = (this.ctl.consume('block') as unknown as number) | (this.ctl.consume('parry') as unknown as number);   // both consumed, whichever was pressed
    if (!pressed) return false;
    this.armDeflect();
    return true;
  }
  armDeflect() {
    if (this.deflectLock <= 0) { this.deflect = CONFIG.parry.arm; events.emit('deflectPress', { player: this }); }
    this.deflectLock = CONFIG.parry.spamLock;
  }
  // The counter is instant (pass 453, Batman parity; Aleix: "pressing the counter automatically counters, no delay, no
  // matter if the player is doing the attack animation"). The counter key pressed while a blow's blue sign shows
  // (counterTarget: the sign is the window, js/combat.js counterOpen) turns it at once, whatever the body is doing (a
  // strike, a combo move, its recovery, a dash, a landing): no queue, no cancel point. A foe that is no boss reels and
  // the counter strike goes to him in this same step; a boss's blow is parried, and the last of his string opens him to
  // the same counter strike.
  // A person's press with no sign showing does nothing (the sign is the whole window); a bot's hands still arm a
  // deflect (pressDeflect). True when the counter took this step.
  counterPress(mv: Move, enemies: readonly PlayerFoe[]) {
    if (!this.ctl || !this.ctl.peek || !(this.ctl.peek('block') || this.ctl.peek('parry')) || !this.alive() || !COUNTER_FROM.has(this.state) || this.blink || this.rewind || this.dive) return false;
    const person = typeof late.input !== 'undefined' && this.ctl === late.input;
    if (!person && !this.isFree() && this.state !== PS.BLOCK) return false;   // a bot's hands keep their old reach (the balance tools' players)
    const target = typeof late.Game !== 'undefined' && enemies ? late.counterTarget(this, enemies) : null;
    if (!target) { if (person) { this.ctl.consume('block'); this.ctl.consume('parry'); events.emit('deflectPress', { player: this, miss: true }); } return false; }
    this.ctl.consume('block'); this.ctl.consume('parry');
    if (this.state === PS.ATTACK && this.attackPhase() !== PHASE.RECOVERY) this.comboFrom = null;   // a blow cut short chains nothing
    this.hitbox = null; this.zip = null; this.buffer = null; this.chainPose = null; this.charge = 2;
    if (this.state !== PS.IDLE && this.state !== PS.WALK) this.setState(PS.IDLE);
    const opened = late.deflectBlow(late.Game, this, target, true), M = this.def.moveset; this.autoCounter = null;
    // the counter strike, a boss's too once his string is open (Arkham: the counter press is the blow): no second press.
    // A boss's blow turned mid-string leaves the string going: the counter waits, open, so the next blow is turned too.
    if (opened && target.alive() && this.riposte > 0 && M.counter && M.counter.light && (!target.isBoss() || target.state === ES.PARRIED))
      this.startAttack(M.attacks[M.counter.light], mv, null, enemies);
    return true;
  }
  // A blow bailed out of into a dash or a deflect (pass 308, CONFIG.player.commit.bailCost): the string is lost, an open
  // counter with it, and a dash spends `bailCost` of a charge on top. Desperate defence always works, at that cost.
  bail(dash: boolean) {
    this.comboFrom = null; this.closeCounter();
    if (dash) this.dashes = Math.max(0, this.dashes - CONFIG.player.commit.bailCost);
  }
  // The clang (pass 316, CONFIG.player.rebound): this blow met a guard (a shield, a mashed foe's turn, a counter stance)
  // and the blade bounces off `from`. The swing ends into its recovery at once and the string is lost (no chain out of
  // it), the body is pushed back. The recovery is free as ever: a dash or a deflect pressed or queued comes out now.
  rebound(from: Spot | null) {
    if (this.state !== PS.ATTACK || this.charge === 1 || this.rebounded) return;
    const R = CONFIG.player.rebound, a = this.attack!;
    let r0 = 0; for (const h of a.hits) r0 += h.startup + h.active + (h.follow || 0);
    this.reboundAt = this.attackT < r0 ? this.attackT : null;   // (pass 438, drawing only) where in the swing the blade met the guard (js/player-pose.js); none when it comes late (online, past the blow)
    this.attackT = Math.max(this.attackT, r0); this.hitbox = null;
    this.rebounded = true; this.reboundK = 1; this.blowTouched = true; this.whiffed = false;
    this.comboFrom = null; this.closeCounter();
    if (this.buffer && this.buffer.action !== 'roll' && this.buffer.action !== 'block') this.buffer = null;   // a queued blow is dropped
    if (from) {
      const dx = this.x - from.x, dz = this.z - from.z, d = Math.hypot(dx, dz) || 1;
      this.kx += dx / d * R.push; this.kz += dz / d * R.push;
    }
  }
  // The deflect worked (resolveCombat): the lock clears, so the next blow of a string can be deflected too.
  deflected(enemy: PlayerFoe, key: number, opened: boolean) {
    this.deflect = 0; this.deflectLock = 0; this.flash = 1;
    this.deflectedBlow = { enemy, key };
    if (opened) this.openCounter(CONFIG.parry.riposteTime, 'deflect', enemy);
    if (opened && !enemy.isBoss()) this.autoCounter = enemy;   // (pass 408) a foe's counter strikes at once (tryGroundAction)
  }
  // A counter opens (pass 95): after a perfect dodge or a deflect that left the foe open, the next blow within `time` s is
  // the counter. A window opened fresh is announced once (`counterOpen`: its sound, slow beat, marks and key hint);
  // one opened again while open only runs longer. Breaker makes it longer (kit.mods.counterWindow, pass 100).
  openCounter(time: number, from: string, foe: PlayerFoe | null) {
    const was = this.riposte;
    this.riposte = Math.max(this.riposte, time * (1 + (this.kit.mods.counterWindow || 0)));
    if (foe) this.counterFoe = foe;   // the counter turns on the foe it answers, whatever the lock (Aleix's bug, pass 305)
    if (!(was > 0)) events.emit('counterOpen', { player: this, from, foe, time: this.riposte });
  }
  // A blow that lands closes an open counter at once (pass 98, Aleix's bug): its cues end with it (`counterClose`; the
  // glow and the hint follow `riposte`).
  closeCounter() {
    if (!(this.riposte > 0)) return;
    this.riposte = 0;
    events.emit('counterClose', { player: this });
  }
  // Souls-style input buffer: while busy, a roll or attack press is remembered only if it comes within bufferWindow s
  // of the moment that action becomes possible (earlier presses, mashing, are dropped). One slot: the latest press
  // replaces the one before. It comes out at the first frame the action is allowed.
  bufferInputs() {
    const C = CONFIG.player;
    if (this.buffer && (this.buffer.time -= CONFIG.step) <= 0) this.buffer = null;
    if (!this.in('buffers')) return;
    for (const action of ['roll', ...Object.keys(this.def.moveset.ground)]) {
      if (!this.ctl.consume(action)) continue;
      const wait = this.untilAllowed(action);
      if (wait <= C.bufferWindow) this.buffer = { action, time: wait + C.bufferGrace };
    }
    // A deflect pressed in a blow too (pass 308): kept for the cancel point, as a dash is.
    if (this.state === PS.ATTACK && !this.cancellable() && ((this.ctl.consume('block') as unknown as number) | (this.ctl.consume('parry') as unknown as number))) {
      const wait = this.untilAllowed('roll');
      if (wait <= C.bufferWindow) this.buffer = { action: 'block', time: wait + C.bufferGrace };
    }
  }
  startRoll(mv: Move) {
    this.buffer = null;
    if (mv.has) this.yaw = Math.atan2(mv.x, mv.z);
    if (this.freeDash()) { /* free */ }
    else if (this.perk.bank > 0) { this.perk.bank = 0; events.emit('abilityPerk', { body: this, perk: 'freeDash/spent' }); }   // Ringing Steel's
    else this.dashes = Math.max(0, this.dashes - 1);
    this.hitbox = null; this.chainPose = null; this.setState(PS.ROLL);
    // (pass 408) a dash pushed toward a foe close by vaults over him (CONFIG.player.vault)
    const V = CONFIG.player.vault;
    this.vault = null;
    if (mv.has && typeof late.Game !== 'undefined' && late.Game.enemies) for (const c of findEnemies(this, late.Game.enemies, { range: V.range, cone: V.cone, yaw: this.yaw, surface: true }))
      if (!c.e.npc && !c.e.isBoss() && Math.abs((c.e.y || 0) - this.y) < 1 && (!this.vault || c.d < this.vault.d)) this.vault = { e: c.e, d: c.d };
    if (this.vault) events.emit('vault', { player: this, enemy: this.vault.e });
    this.dashNo = (this.dashNo || 0) + 1;   // which dash this is: a blow is weighed for a perfect dodge once per dash (js/combat.js)
    this.dashFromX = this.x; this.dashFromZ = this.z;   // where it began (Spark Step's path)
    if (this.hooked) { events.emit('hookCut', { body: this, enemy: this.hooked.by }); this.hooked = null; }   // pass 327: a dash cuts the harpoon line
    events.emit('dash', { player: this });
  }
  // Counterstep (`dodge/flashBehind`): from the perfect dodge of `e`'s blow, a step round its body to `gap` m behind
  // it (CONFIG.abilities.flashBehind), in `time` s along an arc round it, untouchable, then facing its back. No step
  // (false) when `e` is out of `range`, or the spot behind is a wall, a drop or out of the arena: the plain counter.
  flashBehind(e: PlayerFoe) {
    const F = CONFIG.abilities.flashBehind, H = CONFIG.height, r0 = Math.hypot(this.x - e.x, this.z - e.z);
    if (!e.alive() || r0 - (e.radius || 0) > F.range) return false;
    const back = (e.yaw || 0) + Math.PI, r1 = (e.bodyRadius ?? e.radius ?? 0.6) + F.gap + this.radius;   // (pass 268) his body's edge: past it, never inside (a pop out)
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    const tx = e.x + Math.sin(back) * r1, tz = e.z + Math.cos(back) * r1, floor = world.groundAt(tx, tz, this.y);
    if (!(floor >= this.y - H.stepDown && floor <= this.y + H.stepUp)) return false;
    const probe = FLASH_PROBE; probe.x = probe.px = tx; probe.z = probe.pz = tz; probe.y = floor; probe.radius = this.radius; probe.height = this.height; probe.grounded = true;
    clampToWorld(probe);
    if (Math.hypot(probe.x - tx, probe.z - tz) > 0.05) return false;
    const a0 = Math.atan2(this.x - e.x, this.z - e.z), turn = angDiff(back, a0);
    this.blink = { cx: e.x, cz: e.z, a0, turn, r0: Math.max(r0, (e.bodyRadius ?? e.radius ?? 0.6) + this.radius), r1, y: floor, t: 0, time: F.time, foe: e };
    this.vx = this.vz = 0; this.hitbox = null;
    events.emit('abilityPerk', { body: this, perk: 'dodge/flashBehind', target: e, from: { x: this.x, y: this.y, z: this.z }, to: { x: tx, y: floor, z: tz } });
    return true;
  }
  // One step of the flash step: along the arc, facing the foe's centre; at its end the dash is over and the counter waits.
  blinkStep(dt: number) {
    const B = this.blink!;
    B.t = Math.min(B.time, B.t + dt);
    const k = B.t / B.time, s = k * k * (3 - 2 * k), a = B.a0 + B.turn * s, r = lerp(B.r0, B.r1, s);
    this.x = B.cx + Math.sin(a) * r; this.z = B.cz + Math.cos(a) * r; this.vx = this.vz = this.kx = this.kz = 0;
    this.yaw = Math.atan2(B.cx - this.x, B.cz - this.z);
    if (k >= 1) { this.y = B.y; this.vy = 0; this.grounded = true; this.blink = null; this.setState(PS.IDLE); }
  }
  // Phoenix Dive (press/phoenix): this browser flies its own body as the bird, on the clock the server times the passes
  // by (CONFIG.abilities.phoenix): a crouch of `burst`, up `rise` m in `up`, then `strikes` dives through `e`, each a
  // straight line through its middle from `past` m beyond its edge to as far beyond the other side, turned 120 degrees
  // from the last, dipping to its chest halfway, a `gap` between; then down where the last ended in `land`. Untouchable
  // all the way and `grace` s after.
  diveStart(e: PlayerFoe, v: PressSlot['v']) {
    this.climb = null;   // (pass 454) a power's move takes the body from a vault or a climb
    const P = CONFIG.abilities.phoenix;
    this.dive = { foe: e, cx: e.x, cz: e.z, a0: Math.atan2(e.x - this.x, e.z - this.z), r: (e.radius || 1) + P.past, n: Math.max(1, v.strikes! | 0),
      x0: this.x, z0: this.z, y0: this.y, t: 0, lx: this.x, lz: this.z };
    this.vx = this.vz = this.kx = this.kz = this.vy = 0; this.hitbox = null; this.root = 0; this.hooked = null;
    if (this.state !== PS.IDLE) this.setState(PS.IDLE);
  }
  // The point dive `k` is `f` of the way along (heading a0 + k * 120 degrees, through the boss's middle), into `out`.
  diveAt(D: Dive, k: number, f: number, out: { x: number; z: number }) {
    const a = D.a0 + k * Math.PI * 2 / 3, s = (f * 2 - 1) * D.r;
    out.x = D.cx + Math.sin(a) * s; out.z = D.cz + Math.cos(a) * s;
    return out;
  }
  diveStep(dt: number) {
    const D = this.dive!, P = CONFIG.abilities.phoenix, top = D.y0 + P.rise, o = DIVE_AT, ease = diveEase;
    D.t += dt;
    if (D.foe.alive()) { D.cx = D.foe.x; D.cz = D.foe.z; }   // the boss's middle, where it is now
    const t0 = P.burst + P.up, each = P.dive + P.gap, end = t0 + D.n * P.dive + (D.n - 1) * P.gap;
    let y = D.y0;
    if (D.t < P.burst) { o.x = D.x0; o.z = D.z0; }
    else if (D.t < t0) {   // up, toward the first dive's start
      const f = ease((D.t - P.burst) / P.up);
      this.diveAt(D, 0, 0, o); o.x = lerp(D.x0, o.x, f); o.z = lerp(D.z0, o.z, f); y = lerp(D.y0, top, f);
    } else if (D.t < end) {
      const k = Math.min(D.n - 1, Math.floor((D.t - t0) / each)), f = (D.t - t0 - k * each) / P.dive;
      if (f <= 1) { this.diveAt(D, k, f, o); y = top - P.rise * 0.75 * Math.sin(Math.PI * f); }   // through the boss, dipping to its chest
      else {   // the turn to the next dive's start, high
        const g = ease((f - 1) * P.dive / P.gap);
        this.diveAt(D, k, 1, DIVE_FROM); this.diveAt(D, k + 1, 0, o); o.x = lerp(DIVE_FROM.x, o.x, g); o.z = lerp(DIVE_FROM.z, o.z, g); y = top;
      }
    } else {   // the landing where the last dive ended
      this.diveAt(D, D.n - 1, 1, o);
      // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
      const f = Math.min(1, (D.t - end) / P.land), floor = world.groundAt(o.x, o.z, D.y0);
      y = lerp(top, Number.isFinite(floor) ? floor : D.y0, f * f);
      if (f >= 1) {
        this.px = D.lx; this.pz = D.lz; this.x = o.x; this.z = o.z; clampToWorld(this); this.y = y;
        this.vy = 0; this.grounded = true; this.dive = null; this.diveGrace = P.grace; this.setState(PS.IDLE);
        return;
      }
    }
    if (Math.hypot(o.x - D.lx, o.z - D.lz) > 1e-4) this.yaw = Math.atan2(o.x - D.lx, o.z - D.lz);
    this.px = D.lx; this.pz = D.lz; this.x = o.x; this.z = o.z; clampToWorld(this); this.y = y;
    D.lx = this.x; D.lz = this.z;
    this.vx = this.vz = this.kx = this.kz = this.vy = 0; this.grounded = false;
  }
  // A dash that went past an enemy (Spark Step's `dashPast`, js/abilities.js dashPastOf): told once, as it ends.
  // Every dash, with its path (Thunder God Step's `dash`): the enemies it crossed are found where they are owned.
  dashEnded(enemies: readonly PlayerFoe[]) {
    if (this.dashFromX === undefined) return;
    const from = { x: this.dashFromX, z: this.dashFromZ }, to = { x: this.x, z: this.z };
    if (this.kit.whens.has('dash')) late.abilityReport(this, 'dash', { from, to, x: this.x, y: this.y, z: this.z });
    if (!this.kit.whens.has('dashPast')) return;
    const e = late.dashPastOf(from, to, enemies || []);
    if (e) late.abilityReport(this, 'dashPast', { enemy: e, from, to, x: this.x, y: this.y, z: this.z });
  }
  // A jump off the ground with an enemy close by (Dust Devil's `jump`).
  tookOff(enemies: readonly PlayerFoe[]) {
    if (!this.kit.whens.has('jump')) return;
    const e = late.enemyNear(enemies || [], this.x, this.y, this.z, CONFIG.abilities.commons.whirlRadius);
    if (e) late.abilityReport(this, 'jump', { enemy: e, x: this.x, y: this.y, z: this.z });
  }
  // Dash charges come back one at a time (Light Step: faster).
  refillDashes(dt: number) {
    const C = CONFIG.player;
    if (!(this.dashes < C.dashCharges)) return;
    const was = this.dashes, more = this.kit.mods.dashRefill || 0;
    this.dashes = Math.min(C.dashCharges, this.dashes + dt * (1 + more) / C.dashRefill);
    // A whole charge back, with Light Step held: its chime and feather listen (js/audio.js, js/ability-touch.js).
    if (more > 0 && Math.floor(this.dashes) > Math.floor(was)) events.emit('dashReady', { body: this });
  }
  // Heading toward the best nearby enemy in the direction the player means to swing, or null.
  autoAim(mv: Move, enemies: readonly PlayerFoe[]) { return ArenaSim.autoAim(this, enemies, mv, CONFIG.player.autoTarget, gateBetween); }   // src/sim/combat/targets.ts
  // The foe a ground blow zips to (CONFIG.player.zip; pass 408, freeflow's "the direction picks the target"), or null.
  // (pass 453) every foe in reach is a target; (pass 485, Shadow of War's magnet) a held direction reaches a little further.
  zipTarget(mv: Move, enemies: readonly PlayerFoe[], ok: ((e: PlayerFoe) => boolean) | null = null) { return ArenaSim.zipTarget(this, enemies || [], mv, CONFIG.player.zip, gateBetween, ok); }   // `ok`: only foes it passes (the takedown's)
  // Where the zip stops: `gap` m off the foe's body, or where the blade's box centres if that is further.
  zipStand(a: PlayerAttack, e: PlayerFoe) { return Math.max((e.bodyRadius ?? e.radius) + (e.reelOut ? e.reelOut() : 0) + (this.bodyRadius ?? this.radius) + CONFIG.player.zip.gap,   // (pass 453) a reeling foe's figure thrown back: stop short of it
    Math.min(a.box.fwd, a.box.fwd + a.box.d / 2 + e.radius - 0.3)); }
  // Shared by ground and jump attacks: aim and the riposte bonus. Attacks cost nothing.
  beginAttack(a: PlayerAttack, mv: Move, face: number | null, enemies: readonly PlayerFoe[]) {
    // A counter goes to the foe whose blow opened it (a deflect, a perfect dodge), not to the lock's target or the facing
    // (Aleix: "The deflect/parry counter should go to the enemy that you countered"); the lock stays where it was.
    const cf = this.counterFoe;
    if (this.riposte > 0 && cf && cf.alive() && Object.values(this.def.moveset.counter || {}).includes(a.id))
      face = Math.atan2(cf.x - this.x, cf.z - this.z);
    const auto = face === null ? this.autoAim(mv, enemies) : null;
    if (face !== null) this.yaw = face;                // locked on: always aim at the target
    else if (auto !== null) this.yaw = auto;           // near an enemy: aim at it
    else if (mv.has) this.yaw = Math.atan2(mv.x, mv.z);
    this.attack = a; this.attackT = 0; this.chargeT = 0; this.charge = a.charge ? 0 : 2;
    this.rebounded = false;
    this.blowTouched = false; this.whiffed = false;   // whether its hitbox met anyone; a whiff's recovery runs long (pass 308)
    // The run's speed, carried forward (momentum); never more than a run, so an attack out of a dash keeps its own reach.
    this.carry = clamp(this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw), 0, CONFIG.player.walkSpeed);
    this.payload = late.makeStrike(a, this.riposte > 0 && a.id === this.def.moveset.counter.light, 0);
    if (a.charge && this.perk.bastion > 0) {   // Bastion: a blocked blow readied this heavy, fully charged at once
      this.perk.bastion = 0; this.chargeT = a.charge.hold; this.charge = 2; this.payload = late.makeStrike(a, this.payload!.riposte, 1);
      events.emit('chargeFull', { actor: this, attack: a }); events.emit('abilityPerk', { body: this, perk: 'block/charge' });
    }
    this.riposte = 0; this.counterFoe = null;
    this.hitbox = null;
    // A flash step (the light counter, pass 95: `flashStep`): its blow carries the body through or past the foe ahead,
    // to `past` m beyond its far side (min..max m in all). Aimed at the locked foe, else the nearest in front.
    // Pass 312 (`side`, the judges: "the dash strike hidden under flashes and a camera swoop"): the step runs past the
    // foe's flank, `side` m clear of its body, not through its middle, so the cut lands beside it where the camera sees
    // it and the view turns a little after the body instead of swinging round a foe it has just passed through.
    const F = a.flashStep;
    if (F) {
      let best = null;
      for (const c of findEnemies(this, enemies, { range: F.range, cone: F.cone, yaw: this.yaw, surface: true })) if (!best || c.d < best.d) best = c;
      const R = best ? best.e.radius + (best.e.reelOut ? best.e.reelOut() : 0) : 0,   // (pass 453) clear of a reeling figure too
            D = best ? best.d + R : 0, lat = R + this.radius + (F.side || 0);
      if (best && F.side !== undefined && D > lat) {
        const off = Math.asin(lat / D), side = angDiff(this.yaw, best.dir) < 0 ? -1 : 1;
        this.yaw = best.dir + side * off;
        this.flashDist = clamp(Math.sqrt(D * D - lat * lat) + F.past, F.min, F.max);
      } else this.flashDist = best ? clamp(best.d + 2 * R + this.radius + F.past, F.min, F.max) : F.min;
    }
  }
  // The attack an input starts: with a riposte open (a perfect dodge, an opening deflect), the counter; else the
  // follow-up of a combo still running (or just ended), else the opener.
  // (pass 420) The attack key in freeflow: the combo picks each strike (flowPick) from the distance to the foe it zips to.
  nextAttack(action: string, mv: Move | null = null, enemies: readonly PlayerFoe[] | null = null) {
    const M = this.def.moveset, from = this.comboFrom;
    if (this.riposte > 0 && M.counter && M.counter[action]) return M.attacks[M.counter[action]];
    if (action === 'light' && M.attacks[M.ground.light].combo) {
      const e = mv && enemies ? this.zipTarget(mv, enemies) : null;
      return this.flowPick(e ? Math.hypot(e.x - this.x, e.z - this.z) - (e.bodyRadius ?? e.radius ?? 0) : 0);
    }
    return M.attacks[(from && from.next && from.next[action]) || M.ground[action]];
  }
  // An attack key pressed (or kept in the buffer) now: the stun key with the combo ready is the takedown; else the blow it
  // picks. True when a blow started here (a takedown online waits for the server's grant).
  pressAttack(action: string, mv: Move, face: number | null, enemies: readonly PlayerFoe[]) {
    this.startAttack(this.nextAttack(action, mv, enemies), mv, face, enemies);
    return true;
  }
  // The flash step's motion: across the active phase at the one speed that covers flashDist, passing through bodies
  // (`phasing`: no body push); then out of it at no more than `exit` m/s, a skid to a stop through the follow-through.
  // The whole attack stops at a ledge (update's integrateBody).
  flashMove(F: NonNullable<PlayerAttack['flashStep']>, tl: ArenaSim.Moment, fx: number, fz: number, dt: number) {
    const a = this.attack!;
    if (tl.phase === PHASE.ACTIVE) {
      const sp = this.flashDist / a.hits[0].active;
      this.vx = fx * sp; this.vz = fz * sp; this.phasing = sp > 0;   // (pass 453) a step of none passes through no one
    } else if (tl.phase === PHASE.FOLLOW || tl.phase === PHASE.RECOVERY) {
      const v = Math.hypot(this.vx, this.vz);
      if (v > F.exit) { this.vx *= F.exit / v; this.vz *= F.exit / v; }
      if (tl.phase === PHASE.FOLLOW) approachVel(this, 0, 0, F.brake * dt);
    }
  }
  startAttack(a: PlayerAttack, mv: Move, face: number | null, enemies: readonly PlayerFoe[]) {
    const cf = this.riposte > 0 && this.counterFoe && this.counterFoe.alive() ? this.counterFoe : null;   // a counter zips to the foe it answers
    this.beginAttack(a, mv, face, enemies); this.setState(PS.ATTACK);
    // The zip (pass 408): a ground blow carries the body into the foe it picks; a counter into the foe it answers (its
    // flash step then runs from there); any other flash step keeps its own path.
    // (pass 453) a counter on a boss strikes where he stands: a parried boss's figure reaches ~2 m past his body, and the
    // zip stops at the body (zipStand), so the lunge put the player inside the figure (glitch sweep, ei-tree).
    const ze = a.air ? null : cf ? (cf.isBoss() ? null : cf) : (a.flashStep ? null : this.zipTarget(mv, enemies));
    // (pass 453, Batman parity: a countered foe is thrown clear, bodies never interpenetrate) a counter on a foe that is
    // no boss strikes where the zip brings it, no flash step past his flank through his reeling figure
    if (cf && !cf.isBoss() && a.flashStep) this.flashDist = 0;
    this.zip = ze ? { e: ze, t: 0, arrived: false, from: Math.hypot(ze.x - this.x, ze.z - this.z) } : null;
    if (ze) { this.yaw = Math.atan2(ze.x - this.x, ze.z - this.z); events.emit('zip', { player: this, enemy: ze, dist: this.zip!.from }); }
    this.buffer = null; this.comboFrom = null; this.chainPose = null;
    this.flowStarted(a);
  }
  // The zip's motion (CONFIG.player.zip): straight at the foe, turned to him, fast enough to meet him as the blow comes
  // out (at most `speed`); arrived, it follows him through the wind-up, then holds its ground: no slide past him.
  // @ts-expect-error TS6133: `dt` is unused here, kept as every move step's last argument
  zipMove(a: PlayerAttack, Z: Zip, tl: ArenaSim.Moment, dt: number) {
    const S = CONFIG.player.zip, e = Z.e, dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz) || 1e-6;
    const need = d - this.zipStand(a, e);
    if (this.charge !== 1) this.yaw = Math.atan2(dx, dz);
    if (need <= S.arrive) Z.arrived = true;
    const sp = need <= 0 || (Z.arrived && tl.phase !== PHASE.STARTUP) ? 0 : Math.min(S.speed, need / CONFIG.step);   // the blow out, it holds its ground
    this.vx = dx / d * sp; this.vz = dz / d * sp;
    if (!Z.arrived) this.phasing = true;   // through the crowd between, not round it
    if (tl.done || tl.phase === PHASE.RECOVERY) { this.zip = null; this.vx = this.vz = 0; }
  }
  // Into the guard with a deflect armed (a tap: released at once, it is only the deflect).
  // Freeflow has no block (pass 408, docs/combat-freeflow.md "Inputs": "L only counters"): the tap arms the counter and
  // the body stays free; nothing holds a guard up. PS.BLOCK stays for a bot's hands (their guard is the server's).
  startGuard() { this.hitbox = null; this.buffer = null; this.comboFrom = null; this.chainPose = null; this.setState(this.ctl === (typeof late.input !== 'undefined' ? late.input : null) ? PS.IDLE : PS.BLOCK); }
  useItem(id: string) {
    this.inventory[id].count--;
    this.usingItem = (ITEMS as Record<string, Item>)[id];
    this.setState(PS.USE_ITEM);
    events.emit('itemUsed', { item: id, player: this });
  }
  // Free on the ground: start the first action whose input is pressed. Returns true if one started.
  tryGroundAction(mv: Move, face: number | null, enemies: readonly PlayerFoe[]) {
    const C = CONFIG.player, M = this.def.moveset;
    // (pass 408, freeflow's counter) a foe's blue blow turned: the counter strike goes to him with no second press
    const ac = this.autoCounter; this.autoCounter = null;
    if (ac && ac.alive() && this.riposte > 0 && M.counter && M.counter.light) { this.startAttack(M.attacks[M.counter.light], mv, null, enemies); return true; }
    if (this.wantsRoll()) { this.startRoll(mv); return true; }
    if (this.pressDeflect()) { this.startGuard(); return true; }
    const queued = this.buffer && this.buffer.action;
    for (const action of Object.keys(M.ground)) {
      if (queued === action || this.ctl.consume(action)) { this.pressAttack(action, mv, face, enemies); return true; }
    }
    for (const [id, item] of Object.entries(ITEMS as Record<string, Item>)) {
      if (this.item(id).count > 0 && this.ctl.consume(item.action)) { this.useItem(id); return true; }
    }
    // Shadow of War's keys (pass 531): F Execution and Shift+J ground execution spend a full Might on the foe in reach;
    // G Might Blast spends it on the foes round the body.
    if (this.ctl.consume('execute') || this.ctl.consume('groundExec')) { const e = this.takedownTarget(mv, enemies); if (e) { this.takedown(e); return true; } }
    if (this.ctl.consume('blast') && this.mightBlast(enemies)) return true;
    if (this.ctl.consume('jump')) { this.vy = C.jumpVelocity; this.setState(PS.JUMP); this.tookOff(enemies); return true; }
    if (this.ctl.isHeld('block') && this.ctl !== (typeof late.input !== 'undefined' ? late.input : null)) { this.setState(PS.BLOCK); return true; }   // (pass 408) a bot's held guard; the player's L only counters
    return false;
  }

  // lock: the locked-on enemy or null.
  // ---- Context moves (pass 454, CONFIG.player.climb; docs/combat-freeflow.md "Batman parity"): as in Arkham, running
  // into low cover vaults it and running into a ledge climbs it, with no key of their own. Only what the level built to
  // walk on is climbed onto (its terrain's floors, never a wall's or a prop's top), and nothing a level holds the player
  // with (`lets`, `noClimb`) is crossed.
  // The top of the highest solid standing at (x, z) across this body's height band, or -Infinity.
  solidTopAt(x: number, z: number, lo = this.y + CONFIG.height.stepUp, hi = this.y + this.height) {
    let top = -Infinity;
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    for (const s of world.solids) {
      const t = s.bodyTop ?? s.y1;
      if (t <= lo || s.y0 >= hi || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      if (s.ob) { const o = s.ob, ex = x - o.cx, ez = z - o.cz; if (Math.abs(ex * o.c + ez * o.s) > o.hx || Math.abs(-ex * o.s + ez * o.c) > o.hz) continue; }
      top = Math.max(top, s.lets || s.noClimb || (s.prop && (PROP_KINDS as Record<string, { noClimb?: boolean }>)[s.prop.kind] && (PROP_KINDS as Record<string, { noClimb?: boolean }>)[s.prop.kind].noClimb) ? Infinity : t);
    }
    return top;
  }
  // A body stands at (x, f, z) untouched by any wall or gate, and no closed gate or wall lies between here and there.
  standsAt(x: number, f: number, z: number) {
    const P = FLASH_PROBE; P.x = P.px = x; P.z = P.pz = z; P.y = f; P.radius = this.radius; P.height = this.height; P.grounded = true;
    clampToWorld(P);
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    return Math.hypot(P.x - x, P.z - z) < 0.05 && !closedGateBetween(this, P) && world.ceilingAt(x, z, f) > f + this.height;
  }
  // What pushing along (ux, uz) runs into: { kind: 'vault' | 'climb', x, y, z, top } or null.
  climbProbe(ux: number, uz: number): ClimbSpot | null {
    const K = CONFIG.player.climb, H = CONFIG.height, r = this.radius, y = this.y;
    const ax = this.x + ux * (r + 0.15), az = this.z + uz * (r + 0.15);
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    const top = this.solidTopAt(ax, az), ground = world.groundAt(ax, az, y + K.climbMax + 0.05), ledge = Math.max(top, ground);
    if (!(ledge - y > H.stepUp && ledge - y <= K.climbMax)) return null;
    const o = r * 0.7;   // square on to it, both shoulders: not a corner clipped
    if (top >= ground && top - y <= K.vaultMax && this.solidTopAt(ax + uz * o, az - ux * o) === top && this.solidTopAt(ax - uz * o, az + ux * o) === top) {   // low cover: over it, to our own floor beyond
      for (let d = r + 0.25; d <= r + 0.15 + K.depth; d += 0.1) {
        const cx = this.x + ux * d, cz = this.z + uz * d;
        // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
        if (this.solidTopAt(cx, cz, top + 0.05, top + this.height) > -Infinity || world.ceilingAt(cx, cz, y) <= top + this.height * 0.6) break;   // something over it (a stall's awning): no room to pass
        if (this.solidTopAt(cx, cz) > -Infinity) continue;   // still over it
        // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
        const lx = this.x + ux * (d + r + 0.1), lz = this.z + uz * (d + r + 0.1), f = world.groundAt(lx, lz, y + H.stepUp);
        // (no higher floor there: the face of a raised floor is no cover to vault into)
        // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
        if (Number.isFinite(f) && Math.abs(f - y) <= H.stepDown && world.groundAt(lx, lz, top + 0.05) <= f + 0.05 && this.solidTopAt(lx, lz) === -Infinity && this.standsAt(lx, f, lz)
          && this.standsAt(lx + ux * r * 2, f, lz + uz * r * 2))   // room to land running, not boxed in behind it
          return { kind: 'vault', x: lx, y: f, z: lz, top };
        break;
      }
    }
    if (ground < top || !Number.isFinite(ground)) return null;   // a wall's top or a prop's: not built to stand on
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    const mx = this.x + ux * (r * 2 + 0.25), mz = this.z + uz * (r * 2 + 0.25), f = world.groundAt(mx, mz, ledge + 0.05);
    if (Math.abs(f - ledge) < 0.1 && this.standsAt(mx, f, mz) && this.solidTopAt(ax, az, f + 0.05, f + this.height) === -Infinity
      // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
      && world.ceilingAt(this.x, this.z, y) > f + this.height && world.ceilingAt(ax, az, f) > f + this.height) return { kind: 'climb', x: mx, y: f, z: mz, top: f };   // (review) the head clears any ceiling all the way up
    return null;
  }
  // Run into it: a free body pushing into something for `dwell` s that a context move clears starts that move.
  climbCheck(dt: number, mv: Move) {
    const K = CONFIG.player.climb, want = Math.hypot(this.vx, this.vz) * dt;
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    const blocked = mv.has && this.grounded && this.state === PS.WALK && world.solids && want > 1e-4 && Math.hypot(this.x - this.px, this.z - this.pz) < want * 0.5;
    this.pressT = blocked ? (this.pressT || 0) + dt : 0;
    if (this.pressT < K.dwell) return;
    const l = Math.hypot(mv.x, mv.z) || 1, C = this.climbProbe(mv.x / l, mv.z / l);
    if (!C) { this.pressT = -Infinity; return; }   // nothing to clear here: asked once a push, not every step (review)
    const ws = Math.max(CONFIG.player.walkSpeed, this.runSpeed()), d = Math.hypot(C.x - this.x, C.z - this.z);
    this.climb = { ...C, x0: this.x, y0: this.y, z0: this.z, t: 0, sp: ws, lx: this.x, lz: this.z,
      time: C.kind === 'vault' ? Math.max(K.vaultTime, d / ws) : K.climbTime + K.climbPerM * (C.y - this.y) };
    this.pressT = 0; this.yaw = Math.atan2(mv.x, mv.z); this.hitbox = null;
    this.setState(PS.CLIMB);
    events.emit('climb', { player: this, kind: C.kind, x: C.x, y: C.y, z: C.z });
  }
  // One step of a vault or a climb: the body follows its path (set outright: walls and bodies never turn it), then runs or walks on.
  climbStep(dt: number) {
    const Cl = this.climb!, K = CONFIG.player.climb;
    if (this.state === PS.CLIMB && Math.hypot(this.x - Cl.lx, this.z - Cl.lz) > 0.5) this.setState(PS.IDLE);   // (review) placed elsewhere mid-move (a scene's `then.at`), not a brush with a body: the move ends where it was put
    if (this.state !== PS.CLIMB) { this.climb = null; this.grounded = false; this.peak = this.y; this.fallHeight = 0; clampToWorld(this); return; }   // knocked out of it: falls from here (review: not from an old peak)
    Cl.t = Math.min(Cl.time, Cl.t + dt);
    const u = Cl.t / Cl.time;
    let f: number, y: number;
    if (Cl.kind === 'vault') {   // straight over at the run's pace, the hips arcing over the top
      f = u; y = lerp(Cl.y0, Cl.y, u) + Math.max(0, Cl.top + K.clear - Math.max(Cl.y0, Cl.y)) * Math.sin(Math.PI * u) * 0.9;
    } else {   // the pull up to the lip, then the step on over it
      const a = clamp(u / K.pull, 0, 1), b = clamp((u - K.pull) / (1 - K.pull), 0, 1);
      y = lerp(Cl.y0, Cl.y, EASE.outCubic(a)); f = 0.15 * a + 0.85 * EASE.inOutSine(b);
    }
    this.x = lerp(Cl.x0, Cl.x, f); this.z = lerp(Cl.z0, Cl.z, f); this.y = y;
    this.vx = (this.x - Cl.lx) / dt; this.vz = (this.z - Cl.lz) / dt; Cl.lx = this.x; Cl.lz = this.z;
    this.kx = this.kz = this.vy = 0; this.grounded = false;   // (no `phasing`: it draws a flash step's copies; the path is set each step anyway)
    if (u >= 1) {
      const sp = Cl.kind === 'vault' ? Cl.sp : CONFIG.player.walkSpeed * K.keep, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      this.y = Cl.y; this.grounded = true; this.peak = Cl.y; this.climb = null;
      this.vx = fx * sp; this.vz = fz * sp; this.setState(PS.WALK);
      if (Cl.kind === 'climb') this.runK = 0;   // a climb ends at a walk; a vault runs on
    }
    { const sp = Math.hypot(this.vx, this.vz); this.walkPhase += sp * dt * Player.gaitRate(sp); }
  }
  update(dt: number, mv: Move, enemies: readonly PlayerFoe[], lock: PlayerFoe | null) {
    const C = CONFIG.player, M = this.def.moveset;
    this.stateTime += dt; this.phasing = false;
    this.tint = Math.max(0, this.tint - dt / CONFIG.fx.tintTime);
    this.flash = Math.max(0, this.flash - dt / CONFIG.parry.flashTime);
    this.brace = Math.max(0, this.brace - dt / C.braceTime);
    this.reboundK = Math.max(0, this.reboundK - dt / C.rebound.time);
    this.riposte = Math.max(0, this.riposte - dt); if (!(this.riposte > 0)) this.counterFoe = null;
    if (this.root > 0) { this.root -= dt; this.rootT += dt; }
    this.deflect = Math.max(0, this.deflect - dt); this.deflectLock = Math.max(0, this.deflectLock - dt);
    this.execGrace = Math.max(0, this.execGrace - dt);
    if (this.doomTime > 0) this.updateDoom(dt);
    if ((this.comboTimer -= dt) <= 0) this.comboFrom = null;
    this.counterPress(mv, enemies);   // (pass 453) before the buffer: a counter press is never queued
    this.bufferInputs();
    this.refillDashes(dt);
    this.poolStep(dt);
    this.regenStep(dt);
    this.rallyStep(dt);
    this.comboStep(dt);
    this.mightStep(dt);
    if (this.rewind && this.alive()) { if (this.kit !== late.NO_KIT) this.abilityStep(dt); this.rewindStep(dt); return; }   // Hourglass's glide: nothing else moves the body
    if (this.trail) this.trailStep(dt);
    if (this.blink && this.alive()) { if (this.kit !== late.NO_KIT) this.abilityStep(dt); this.blinkStep(dt); return; }   // Counterstep's step: nothing else moves the body
    this.diveGrace = Math.max(0, this.diveGrace - dt);
    if (this.dive && this.alive()) { if (this.kit !== late.NO_KIT) this.abilityStep(dt); this.diveStep(dt); return; }   // Phoenix Dive: the bird's flight moves the body
    if (this.climb && this.alive()) { if (this.kit !== late.NO_KIT) this.abilityStep(dt); this.climbStep(dt); return; }   // (pass 454) a vault or a climb moves the body
    if (this.kit !== late.NO_KIT) { this.abilityStep(dt); this.pressAbilities(enemies, lock); }
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    // A person's body never turns to a lock (pass 408, freeflow: the direction picks the foe; a boss's `lock` only frames
    // the camera); a bot's hands still face their target.
    const face = lock && !(typeof late.input !== 'undefined' && this.ctl === late.input) ? Math.atan2(lock.x - this.x, lock.z - this.z) : null;

    switch (this.state) {
      case PS.IDLE:
      case PS.WALK: {
        if (this.root > 0) {   // a held strike (pressRoot): planted, no attack; a dash cuts it short
          if (this.rootKind === 'wait' && this.tryGroundAction(mv, face, enemies)) {   // Waiting Blade: any action ends the stance
            this.root = 0; this.perk.wait = 0; events.emit('abilityPerk', { body: this, perk: 'wait/end' }); break;
          }
          if (this.wantsRoll()) { this.root = 0; this.startRoll(mv); break; }
          approachVel(this, 0, 0, C.decel * dt);
          if (this.state !== PS.IDLE) this.setState(PS.IDLE);
          break;
        }
        // The run (CONFIG.player.run; pass 326, Aleix: "the run mechanic is kind of broken"): a full push builds from the
        // walk into the run over `build` s, with no wait, as long as no awake foe is within `calm` m and nothing is locked
        // on (a fight is fought at walking pace). Dash held, or a dash pressed with no charge left, runs anywhere, built in
        // `quick` s; its press stays live, so a charge back within the input buffer still dashes (review, pass 282). A
        // lighter push or a fight eases back down over `ease` s; a gap in the input under `gap` s (a key swapped, a stick
        // through its centre) keeps it. Speed: walk + (run - walk) x smoothstep(runK).
        if (mv.has && !this.canRoll() && ((this.buffer && this.buffer.action === 'roll') || this.ctl.peek!('roll'))) this.runLeft = C.run.hold;
        if (this.tryGroundAction(mv, face, enemies)) break;
        const dashHeld = mv.has && this.ctl.isHeld('roll');
        let calm = false;   // out of a fight: no lock, no awake foe within run.calm m
        if (mv.has) {
          calm = !lock;
          if (calm) for (const e of enemies) if (e.alive() && !e.figure && !e.offstage && !e.in('unaware') && Math.hypot(e.x - this.x, e.z - this.z) < C.run.calm) { calm = false; break; }
          // (pass 388) a level's `noise.creep`: near a still fight's foe that has not noticed, a push creeps (a walk is silent)
          const creep = typeof late.Game !== 'undefined' && late.Game.level && late.Game.level.noise && late.Game.level.noise.creep;
          if (calm && creep) for (const e of enemies) if (e.still && e.alive() && late.noise.unaware(e) && Math.hypot(e.x - this.x, e.z - this.z) < creep) { calm = false; break; }
        }
        ArenaSim.runStep(this, mv.has, mv.x * mv.x + mv.z * mv.z, dashHeld, calm, dt, C.run);   // src/sim/player/move.ts
        const ws = this.runSpeed();
        // (pass 454, Arkham's plant-and-pivot, CONFIG.player.pivot) a push turned sharply back against a run plants him: he
        // brakes facing the way he ran, then swings round fast at the low point and pushes off, never sliding backwards
        // facing the new way. Gentler turns arc as before.
        if (mv.has && face === null && !mv.side) {
          this.yaw = ArenaSim.pivotStep(this, Math.atan2(mv.x, mv.z), C.turnRate, dt, C.pivot);   // (pass 412) a sidestep keeps his facing (Game.moveInput)
        } else this.pivot = 0;
        // Out of a fight a step off from standing eases in; in one it stays sharp, and so does the step out of a blow's
        // recovery (comboTimer: a blow just ended), which flows straight into the walk (pass 333: it crept out at 2.2 m/s).
        const push = ArenaSim.stepOffPush(calm, this.comboTimer, Math.hypot(this.vx, this.vz), C.walkSpeed, C.run);
        approachVel(this, mv.x * ws, mv.z * ws, (mv.has ? C.accel * push : C.decel) * dt);
        const next = mv.has ? PS.WALK : PS.IDLE;
        if (next !== this.state) this.setState(next);
        break;
      }
      case PS.JUMP:
      case PS.FALL: {
        if (this.dropped) for (const a in M.air) this.ctl.consume(a);   // a fall from a grip: struggle presses are not plunges
        else {
          const action = Object.keys(M.air).find(a => this.ctl.consume(a));
          if (action) {
            this.beginAttack(M.attacks[M.air[action]], mv, face, enemies);
            this.activeAt = Infinity;   // stateTime when the hitbox opened
            this.setState(PS.JUMP_ATTACK);
            break;
          }
        }
        if (mv.has) {
          if (face === null) this.yaw = turnToward(this.yaw, Math.atan2(mv.x, mv.z), C.turnRate * C.airTurnMul * dt);
          const as = this.runSpeed();   // a running jump keeps the run's pace (pass 326: it fell to a walk in the air)
          approachVel(this, mv.x * as, mv.z * as, C.airControl * dt);
        }
        if (this.state === PS.JUMP && this.vy <= 0) this.setState(PS.FALL);
        break;
      }
      case PS.JUMP_ATTACK: {
        // Momentum carries; steering is weaker than a normal jump.
        if (mv.has) approachVel(this, mv.x * C.walkSpeed, mv.z * C.walkSpeed, C.airControl * C.jumpAttackAirControl * dt);
        const a = this.attack!;
        if (!this.hitbox && this.stateTime >= a.hits[0].startup && this.vy <= 0) {
          this.hitbox = new late.Hitbox(this, a.box, this.payload); this.activeAt = this.stateTime;
          events.emit('attackPhase', { actor: this, attack: a, phase: PHASE.ACTIVE, hitIndex: 0 });   // driving down: the swing sound
        }
        break;
      }
      case PS.LAND: {
        // Committed landing: no block, parry or attack until it ends. Once the impact is over and the
        // feet are down, it can be rolled out of (like a ground attack's recovery).
        const a = this.attack!, air = a.air!;
        approachVel(this, 0, 0, C.decel * dt);
        if (this.hitbox && this.hitbox.hit.size > 0 && !this.landHit) {   // connected: hop and recover a bit sooner
          this.landHit = true; this.vy = air.hop; this.landTime = a.recovery * air.hitRecoveryMul;
        }
        if (this.hitbox && this.stateTime >= air.impactTime) this.hitbox = null;
        if (!this.hitbox && this.grounded && this.wantsRoll()) { this.startRoll(mv); break; }
        if (this.stateTime >= this.landTime && this.grounded) this.setState(PS.IDLE);
        break;
      }
      case PS.ROLL: {
        if (this.vault) this.phasing = true;   // over the foe, not into him
        const sp = ArenaSim.dashSpeed(this.stateTime, C.rollTime, C.rollSpeed, C.rollSlow);   // src/sim/player/actions.ts
        this.vx = fx * sp; this.vz = fz * sp;
        // A dash attack: an attack pressed in the dash (held in the buffer) comes out of it once past dashAttackFrom;
        // after a perfect dodge in this dash, the counter instead.
        const dashAttack = this.buffer && ((this.riposte > 0 && M.counter && M.counter[this.buffer.action]) || M.dash[this.buffer.action]);
        if (dashAttack && this.stateTime >= C.dashAttackFrom) { this.dashEnded(enemies); this.startAttack(M.attacks[dashAttack], mv, face, enemies); break; }
        if (this.stateTime >= C.rollTime) { this.dashEnded(enemies); this.vx *= C.rollExitKeep; this.vz *= C.rollExitKeep; this.setState(PS.IDLE); }
        break;
      }
      case PS.ATTACK: {
        const a = this.attack!, t0 = this.attackT, ch = a.charge;
        // Heavy charge: held at `at` of the wind-up for up to `hold` s while the button stays down; released, it
        // carries on, harder by how long it was held.
        if (ch && this.charge === 1) {
          if (this.ctl.isHeld(ch.action) && this.chargeT < ch.hold) {
            this.chargeT = Math.min(ch.hold, this.chargeT + dt * (1 + this.kit.mods.chargeSpeed));   // Swift Charge
            if (this.chargeT >= ch.hold) events.emit('chargeFull', { actor: this, attack: a });
          } else { this.charge = 2; this.payload = late.makeStrike(a, this.payload!.riposte, this.chargeT / ch.hold); }
        }
        const Z = this.zip && this.zip.e.alive() ? this.zip : this.zip ? (this.zip = null, this.vx = this.vz = 0, null) : null;   // its foe fell mid-zip: stop there
        if (Z) Z.t += dt;
        // (pass 408) the zip: the wind-up's clock waits a step short of the blow until the body has reached the foe
        const waitAt = Z && !Z.arrived && Z.t < C.zip.wait ? a.hits[0].startup - 1e-4 : Infinity;
        this.attackT = ArenaSim.blowClock(t0, this.attackT, dt, this.charge === 1, waitAt, this.whiffed, C.commit.whiffMul);   // a whiff over-swings (pass 308)
        if (ch && this.charge === 0 && this.attackT >= a.hits[0].startup * ch.at) {
          if (this.ctl.isHeld(ch.action)) { this.attackT = a.hits[0].startup * ch.at; this.charge = 1; } else this.charge = 2;
        }
        const tl = attackTimeline(a, this.attackT), prev = attackTimeline(a, t0);
        emitAttackEvents(this, a, t0, this.attackT);
        // Commitment: only a slight steer during the wind-up (locked on, it turns as slowly), none once the swing is out;
        // the light string (`flow`) steers through every phase.
        if ((a.flow || tl.phase === PHASE.STARTUP) && face === null && mv.has) this.yaw = turnToward(this.yaw, Math.atan2(mv.x, mv.z), (a.flow ? C.momentum.flowSteer : C.attackSteer) * dt);
        // A fresh hitbox (and hit list) for each strike of the attack. One that met anyone (a hit, a guard, a turned blow)
        // is a touch; a blow whose last strike is out with none is a whiff (CONFIG.player.commit.whiffMul).
        if (this.hitbox && this.hitbox.hit.size) this.blowTouched = true;
        if (ArenaSim.whiffs(tl, a.hits.length, this.blowTouched, this.whiffed)) this.whiffed = true;
        if (ArenaSim.strikeOpens(tl, prev)) {
          this.hitbox = new late.Hitbox(this, a.box, this.payload);
          if (prev.phase !== PHASE.ACTIVE && tl.hitIndex === 0 && late.isComboHeavy(a)) late.abilityReport(this, 'comboHeavy', { x: this.x, y: this.y, z: this.z });   // Iron Cyclone
        }
        if (tl.phase !== PHASE.ACTIVE) this.hitbox = null;
        // A chargeable swing lunges only after its charge point, and a held charge plants the feet.
        // The run carried in eases off over momentum.carryTime; the lunge takes over when it is the faster.
        const sp = ArenaSim.blowSpeed(this, tl, a.lunge, ch ? ch.at : null, this.charge === 1, dt, this.lungeTuning || (this.lungeTuning = {
          get lungeStart() { return CONFIG.player.lungeStart; }, get walkSpeed() { return CONFIG.player.walkSpeed; }, get carryTime() { return CONFIG.player.momentum.carryTime; } }));
        if (Z) this.zipMove(a, Z, tl, dt);
        else approachVel(this, fx * sp, fz * sp, C.accel * dt);
        if (a.flashStep) this.flashMove(a.flashStep, tl, fx, fz, dt);
        // Cancels: once the blow has landed (or missed), a dash or a deflect cuts the rest short. Recovery is where a buffered attack
        // chains the string (or a heavy ends it with that point's finisher).
        if (this.cancellable() && this.wantsRoll()) {
          const bailed = tl.phase !== PHASE.STARTUP || tl.hitIndex > 0, had = this.dashes;   // (pass 453) a blow cut after it came out
          this.startRoll(mv); if (bailed) this.bail(this.dashes < had);   // a free dash (a perk's) costs no more
          break;
        }
        if (this.cancellable() && (this.buffer && this.buffer.action === 'block' ? (this.armDeflect(), true) : this.pressDeflect())) { if (tl.phase === PHASE.RECOVERY) this.bail(false); this.startGuard(); break; }
        if (tl.phase === PHASE.RECOVERY && !this.rebounded && this.buffer && this.buffer.action !== 'roll' && this.buffer.action !== 'block') {
          this.comboFrom = a; if (this.pressAttack(this.buffer.action, mv, face, enemies)) this.chainPose = attackEndPose(a); else this.comboFrom = null; break;
        }
        // A string let go with movement held flows straight into the run (it can still be picked up: comboGrace).
        const flowOut = a.flow && mv.has && !this.buffer && tl.phase === PHASE.RECOVERY && tl.p >= C.momentum.flowOut;
        if (tl.done || flowOut) { this.comboFrom = this.rebounded ? null : a; this.comboTimer = C.comboGrace; this.setState(PS.IDLE); }
        break;
      }
      case PS.BLOCK: {
        const bs = C.walkSpeed * C.blockSpeedMul;
        approachVel(this, mv.x * bs, mv.z * bs, (mv.has ? C.accel : C.decel) * dt);
        if (this.wantsRoll()) { this.startRoll(mv); break; }   // dash straight out of a guard
        this.pressDeflect();   // a bot's parry press while guarding (a person's block press starts the guard)
        if (!this.ctl.isHeld('block')) this.setState(PS.IDLE);
        break;
      }
      case PS.USE_ITEM: {
        // Drunk on the move (pass 85): walking at drinkSpeedMul, turning as on foot; a landed blow ends it (takeHit).
        const I = this.usingItem!, rate = this.drinkRate(), ds = C.walkSpeed * C.drinkSpeedMul;   // Quick Draught: the whole drink runs faster
        if (mv.has && face === null) this.yaw = turnToward(this.yaw, Math.atan2(mv.x, mv.z), C.turnRate * dt);
        approachVel(this, mv.x * ds, mv.z * ds, (mv.has ? C.accel : C.decel) * dt);
        if (I.heal) this.hp = Math.min(this.hpCap(), this.hp + ArenaSim.drinkHeal(this.stateTime, dt, rate, I));   // heal spread over [healStart, healStart + healDuration]
        if (this.stateTime * rate >= I.useTime) this.setState(PS.IDLE);
        break;
      }
      case PS.REST: {
        approachVel(this, 0, 0, C.decel * dt);
        if (this.stateTime >= CONFIG.rest.time) this.setState(PS.IDLE);
        break;
      }
      case PS.HURT:
      case PS.STAGGER: {
        approachVel(this, 0, 0, C.decel * dt);
        if (this.stateTime >= this.stunTime) this.setState(PS.IDLE);
        break;
      }
      case PS.EXECUTE: late.finisher.update(this, dt); break;
      case PS.HELD: this.updateHeld(dt); break;
      case PS.DEAD: approachVel(this, 0, 0, C.decel * dt); break;
    }
    if (this.state === PS.HELD) { this.walkPhase = 0; return; }   // carried: no physics of its own
    // Locked on: keep facing the target, except while committed to a roll or a swing already released.
    const released = (this.state === PS.ATTACK && this.attackPhase() !== PHASE.STARTUP) || (this.state === PS.JUMP_ATTACK && this.hitbox);
    if (face !== null && !this.in('noLockFacing') && !released)
      this.yaw = turnToward(this.yaw, Math.atan2(lock!.x - this.x, lock!.z - this.z), (this.state === PS.ATTACK ? C.attackSteer : CONFIG.lock.turnRate) * dt);

    if (this.hooked) this.hookStep(dt);
    integrateBody(this, dt, C.knockFriction, this.state === PS.EXECUTE || (this.state === PS.ATTACK && (!!this.attack!.flashStep || !!this.zip)));   // a Finishing Blow, a flash step or a zip never slides off a ledge
    if (!this.grounded && this.in('falls')) this.setState(PS.FALL);   // walked (or was knocked) off an edge
    if (this.grounded && this.in('airborne') && this.stateTime > 0) this.setState(PS.IDLE);
    this.climbCheck(dt, mv);
    if (this.grounded && this.state === PS.JUMP_ATTACK && this.stateTime > 0) {
      // Touchdown: a swing still in wind-up strikes on impact; the hitbox lingers for impactTime.
      const a = this.attack!;
      if (!this.hitbox) this.hitbox = new late.Hitbox(this, a.box, this.payload);
      this.landHit = false; this.landTime = a.recovery;
      this.vx *= C.landKeep; this.vz *= C.landKeep;
      this.setState(PS.LAND);
      events.emit('land', { player: this, x: this.x, y: this.y, z: this.z, fx: a.air!.fx });
      late.abilityReport(this, 'land', { x: this.x, y: this.y, z: this.z, action: Object.keys(M.air).find(k => M.air[k] === a.id) });   // Meteor Fall
    }
    this.checkFall();
    { const sp = Math.hypot(this.vx, this.vz); this.walkPhase += sp * dt * Player.gaitRate(sp); }
  }
  // Still Water: standing in a pool heals (the best one; anyone's, a teammate's at its shared rate). The browser's own
  // player runs its realm's pool clocks; the server runs its own (js/lobby-sim.js).
  poolStep(dt: number) {
    if (typeof late.Game !== 'undefined' && this === late.Game.player && !this.id) { late.abilityPools.tick(dt); late.abilityDomes.tick(dt); }   // Moon Dome's domes too
    if (!late.abilityPools.list.length || !this.alive()) return;
    const rate = late.abilityPools.rate(this, this.id || 'self');
    if (rate > 0 && this.hp < this.hpCap()) { this.hp = Math.min(this.hpCap(), this.hp + this.maxHp * rate * dt); this.lastHp = Math.max(this.lastHp, this.hp); }
  }
  // A step of the kit's perks: health lost wakes Vengeance and resets the calm and the streak, the clocks run, and a
  // body this low first reports it (Blood Moon).
  abilityStep(dt: number) {
    const st = this.perk;
    const hurt = this.hp < this.lastHp - 1e-9, P = this.kit.perks;
    if (hurt) late.abilityHurt(this.kit, st, this);
    this.lastHp = this.hp;
    const calmWas = st.calm;
    late.abilityClocks(st, dt);
    if (!this.alive()) return;
    const calm = P['unhurt/empower'];   // Patience: the blade stills as the calm comes due
    if (calm && calmWas < calm.after && st.calm >= calm.after) events.emit('abilityPerk', { body: this, perk: 'unhurt/ready' });
    const breath = P['low/freeDash'], low = !!breath && this.hp > 0 && this.hp <= this.maxHp * breath.below;   // Last Breath's band
    if (low && !this.breathLow) events.emit('abilityPerk', { body: this, perk: 'low/freeDash' });
    this.breathLow = low;
    const grit = P['hurt/ironSkin'];   // Grit: losing health sets the skin to iron (not renewed while it holds)
    if (grit && hurt && st.iron <= 0) { st.iron = grit.time; events.emit('abilityPerk', { body: this, perk: 'hurt/ironSkin' }); }
    const veil = P['low/veil'];   // Ash Veil: once a fight, this low
    if (veil && st.veil === 0 && this.hp <= this.maxHp * veil.below) { st.veil = 1; events.emit('abilityPerk', { body: this, perk: 'low/veil' }); }
    if (this.huntArmed && this.state !== PS.IDLE) {   // Hunter's Pace: the fight begins as this body first moves or acts
      this.huntArmed = false; st.hunt = P['fightStart/freeDash']!.time;
      events.emit('abilityPerk', { body: this, perk: 'fightStart/freeDash' });
    }
    if (!this.lowReported && this.alive()) for (const pw of this.kit.powers) {
      if (pw.when === 'low' && this.hp <= this.maxHp * pw.v.below) { this.lowReported = true; late.abilityReport(this, 'low', {}); }
    }
  }
  // The number keys (pass 87, ABILITY_KEYS): a key's ability fires when its key is pressed with its charge full, in
  // any state but held or executing. A power needing an enemy keeps its charge while none is in reach. Pressed early,
  // the key only says so (`abilityNotReady`, the HUD's slot).
  pressAbilities(enemies: readonly PlayerFoe[], lock: PlayerFoe | null) {
    for (let n = 0; n < late.ABILITY_KEYS.length; n++) {
      if (!this.ctl.consume(late.ABILITY_ACTIONS[n])) continue;
      const key = late.ABILITY_KEYS[n], slot = this.kit.pressed[key];
      if (!slot || !this.alive() || this.state === PS.HELD || this.state === PS.EXECUTE) continue;
      if (this.perk.charge[key] < slot.v.charge) { events.emit('abilityNotReady', { body: this, key }); continue; }
      const e = late.pressTarget(this, enemies, lock);
      // A rooting strike only from the feet: never mid-dash, mid-swing or in the air (it would be cut short at once).
      const planted = !((slot.power && late.pressRoot(slot.then) > 0) || (!slot.power && slot.then === 'wait')) || this.state === PS.IDLE || this.state === PS.WALK;   // Waiting Blade's stance too
      if (!planted || !late.pressOpen(slot, this, e)) { events.emit('abilityNotReady', { body: this, key }); continue; }
      if (slot.power && late.PRESS_TURN.has(slot.then)) this.yaw = Math.atan2(e.x - this.x, e.z - this.z);   // Thunderclap turns to its enemy
      if (slot.power && late.pressRoot(slot.then) > 0) {   // Sparrow Flurry, Quick Draw: rooted on its feet (a dash gets out)
        this.root = late.pressRoot(slot.then); this.rootKind = slot.then; this.rootT = 0;
        if (this.state === PS.WALK) this.setState(PS.IDLE);
      }
      const over = late.abilityOver(this.kit, this.perk, key);   // Overcharge: the share filled past full
      (this.pressSpent ||= {})[key] = this.perk.charge[key];   // given back if the server refuses it (pressRefused)
      this.perk.charge[key] = 0;
      events.emit('abilityPress', { body: this, key, ability: slot.id, over: over > 0 ? over : undefined });
      if (slot.power) {
        late.abilityReport(this, 'press', { key, enemy: e, over });
        if (slot.then === 'husk') this.huskStep(e);   // Ash Husk: its husk is left where it stood
        if (slot.then === 'phoenix') this.diveStart(e, slot.v);   // Phoenix Dive: this body becomes the bird
        if (slot.then === 'oathShield') this.perk.oath = slot.v.time!;   // Oath Guard: this body deflects from any side (online too: the browser owns its defence)
      } else { late.abilityPressPerk(this, slot, over, this.id || 'self'); late.abilityReport(this, 'press', { key, over }); }   // a Guard's press arms Echoing Blade too
    }
  }
  // Online, the server refused this body's press of `key` (no enemy in its reach by its own view): nothing came of it,
  // so the charge it spent comes back on top of what the key gained since (pass 203, PLAN R2). Not a power that acted
  // in this browser already (PRESS_HERE): pressed again at once, its own side would be free (pass 209).
  pressRefused(key: string) {
    const slot = this.kit.pressed[key], spent = this.pressSpent && this.pressSpent[key];
    if (!slot || !slot.power || late.PRESS_HERE.has(slot.then) || !(spent! > 0)) return;
    this.pressSpent![key] = 0;
    const most = this.kit.perks['ready/overcharge'] ? 1 + CONFIG.abilities.overcharge.most : 1;
    this.perk.charge[key] = Math.min(slot.v.charge * most, this.perk.charge[key] + spent!);
  }
  // Points toward the number keys (CONFIG.abilities.press.gain): a landed blow's, a deflect's, a dodge's, a Finishing Blow's.
  // `skip`: a key that gets nothing (an untimed deflect in Iron Stance: the Guard key).
  gainCharge(n: number, skip: string | null = null) {
    if (this.kit === late.NO_KIT) return;
    const P = this.kit.perks['ready/overcharge'], st = this.perk;
    let was = 0;   // Overcharge: the fifths past full before, to hear each new one
    if (P) for (const key in this.kit.pressed) was = Math.max(was, Math.floor(late.abilityOver(this.kit, st, key) * 5 + 1e-9));
    if (late.abilityGain(this.kit, st, n, skip)) events.emit('abilityPerk', { body: this, perk: 'ready/empower' });   // Glint wakes
    if (!P) return;
    let now = 0;
    for (const key in this.kit.pressed) now = Math.max(now, Math.floor(late.abilityOver(this.kit, st, key) * 5 + 1e-9));
    if (now > was) events.emit('abilityPerk', { body: this, perk: 'overcharge/step', n: now });
  }
  // Hazard floors (v7.0, a level's `hazards`: the Haligtree's scarlet rot): standing in one, on its floor, costs `dps`
  // health a second; untouchable frames (a Finishing Blow, a roll's i-frames) keep it off. `timers` (a Map per body) paces
  // the `hazard` tick event. Returns true if it killed this body (`hazardDeath` then).
  standInHazards(dt: number, timers: Map<unknown, number>) {
    let died = false;
    // @ts-expect-error TS7005: world.js's `let world = null` reads as an implicit any until world.js is typed
    for (const h of world.hazards) {
      const on = this.alive() && this.grounded && !this.invulnerable() && inRect(h.rect, this.x, this.z) && Math.abs(this.y - h.y) < CONFIG.height.stepUp;
      let timer = on ? (timers.get(h) || 0) + dt : 0;
      if (on) {
        this.loseHp(h.dps * dt);
        if (timer >= CONFIG.hazards.tick) { timer -= CONFIG.hazards.tick; this.tint = Math.max(this.tint, 0.5); events.emit('hazard', { hazard: h, player: this }); }
        if (this.hp <= 0) { this.die(); died = true; events.emit('hazardDeath', { hazard: h, player: this }); }
      }
      timers.set(h, timer);
    }
    return died;
  }
  // Every way of dying ends here (blows, falls, pits, Destined Death's drain, hazard floors): no health, no hitbox,
  // the death state. The mode that owns this body notices the change (Game.update: onPlayerDeath).
  die() {
    if (this.exec) late.finisher.abandon(this); if (this.held) this.releaseHold(false); this.blink = null; this.rewind = null; this.dive = null;
    if (this.trail) { this.trail.n = 0; this.trail.acc = 0; }   // Hourglass never reaches back past a death
    this.hp = 0; this.hitbox = null; this.climb = null; this.breakCombo('death'); this.mightMeter.reset(); this.setState(PS.DEAD);
  }
  // After moving: death in a pit, or damage from a hard landing (a brief stumble if it doesn't kill).
  checkFall() {
    if (!this.alive()) return;
    if (this.inPit) { this.die(); events.emit('fell', { body: this }); return; }
    const dmg = this.fallHeight > 0 ? fallDamage(this.fallHeight) : 0;
    if (dmg <= 0) return;
    this.loseHp(dmg); this.tint = 1; this.hitbox = null;
    events.emit('fallDamage', { body: this, height: this.fallHeight, damage: Math.min(dmg, this.maxHp) });
    if (this.hp <= 0) { this.die(); return; }
    this.stunTime = CONFIG.fall.hurtTime; this.setState(PS.HURT);
  }

  // Destined Death (v5.8): the health ceiling stays cut while it lasts, and the drain runs out over `drainTime`.
  updateDoom(dt: number) {
    const D = CONFIG.bossPowers.destined;
    this.doomTime = Math.max(0, this.doomTime - dt);
    if (!this.alive()) return;
    if (this.doomDrain > 0) {
      const d = Math.min(this.doomDrain, this.maxHp * D.drain / D.drainTime * dt);
      this.doomDrain -= d; this.loseHp(d);
    }
    this.hp = Math.min(this.hp, this.hpCap());
    if (this.hp <= 0) this.die();
  }
  // A seize (pass 72, the Giant Skeleton's hand; a hit's `seize`): caught, you are carried from where you stood to `at`
  // ([side, up, fwd] m from him, along his facing) over `lift` s and held there, burning `dps` a second, for at most `time`
  // s. Every strike, roll or parry pressed in his grip wins back `escape` s. The grip breaks too when he stops the attack
  // that holds you (a parry, a Finishing Blow, a phase, his death): a friend can free you. Out of it, you are flung
  // `throw` m/s away from him and fall.
  seize(by: PlayerFoe, S: Seize, attackId: string | undefined) {
    if (this.exec) late.finisher.abandon(this);
    const yaw = by.yaw, s = Math.sin(yaw), c = Math.cos(yaw), dx = this.x - by.x, dz = this.z - by.z;
    // Where you were caught, in his frame: the carry starts there.
    this.held = { by, S, attackId, left: S.time, from: [dx * c - dz * s, this.y - by.y, dx * s + dz * c] };
    this.hitbox = null; this.buffer = null; this.vx = this.vy = this.vz = 0; this.kx = this.kz = 0;
    this.setState(PS.HELD);
    events.emit('seized', { body: this, enemy: by });
  }
  // The hold, one step: carried, burned and struggling; out of it once the time is up or his attack ends.
  updateHeld(dt: number) {
    const H = this.held;
    if (!H) { this.setState(PS.FALL); return; }   // a body told it is held with no grip on it (a stale frame)
    const by = H.by, S = H.S;
    for (const a of ['light', 'heavy', 'roll', 'parry']) if (this.ctl && this.ctl.consume(a)) { H.left -= S.escape; events.emit('struggle', { body: this, enemy: by }); }
    H.left -= dt;
    this.loseHp(S.dps * (by.damageMul || 1) * dt);
    if (this.hp <= 0) { this.held = null; this.die(); return; }
    const gripping = by.alive() && (by.state === ES.ACTIVE || by.state === ES.RECOVER) && by.attack && by.attack.id === H.attackId;
    if (H.left <= 0 || !gripping) { this.releaseHold(gripping && this.stateTime >= S.time - 1e-6); return; }   // thrown only when he lets go himself
    const k = S.lift > 0 ? Math.min(1, this.stateTime / S.lift) : 1, e = 1 - (1 - k) * (1 - k) * (1 - k);   // out-cubic
    const lx = H.from[0] + (S.at[0] - H.from[0]) * e, ly = H.from[1] + (S.at[1] - H.from[1]) * e, lz = H.from[2] + (S.at[2] - H.from[2]) * e;
    const s = Math.sin(by.yaw), c = Math.cos(by.yaw);
    this.x = by.x + lx * c + lz * s; this.z = by.z - lx * s + lz * c; this.y = by.y + ly;
    this.clampFrom(by);
    this.yaw = by.yaw + Math.PI;   // facing him
    this.vx = this.vy = this.vz = 0; this.kx = this.kz = 0; this.grounded = false; this.peak = this.y;
  }
  // Kept in the world as if moved there from his body: his hand never carries you through a closed gate or a wall
  // (the world's clamp decides the side of a gate from where you were).
  clampFrom(by: Spot) {
    const ox = this.px, oz = this.pz; this.px = by.x; this.pz = by.z;
    clampToWorld(this);
    this.px = ox; this.pz = oz;
  }
  // Out of a grip, falling from where he held you: `thrown` (he let go himself) flung away from him, else only dropped.
  releaseHold(thrown: boolean | null | undefined) {
    const H = this.held; this.held = null;
    if (!H) return;
    const dx = this.x - H.by.x, dz = this.z - H.by.z, d = Math.hypot(dx, dz) || 1, t = thrown ? H.S.throw : 0;
    this.kx = dx / d * t; this.kz = dz / d * t;
    this.clampFrom(H.by);
    this.grounded = false; this.peak = this.y; this.vy = 0;
    this.setState(PS.FALL); this.dropped = true;
    events.emit('seizeEnd', { body: this, enemy: H.by, thrown });
  }
  // Damage, block, hurt and stagger from one strike. Returns { blocked, died }. No hidden meters (pass 96, PLAN.md):
  // a guard facing the blow takes CONFIG.block's chip damage and never breaks, but holds nothing that can't be deflected
  // (a strike's `rollOnly`: a blue wind-up). An unblocked blow flinches a body that isn't mid-swing; only an attack
  // marked `heavy` (its wind-up shows it, Enemy.drawWindup) staggers, mid-swing too.
  // `by` (an enemy's blow: js/combat.js, js/projectiles.js): { enemy, shot (a bolt), area (a blast, a wall of fire, a
  // storm's bolt) }, for the Guards that answer the one who struck: Mirror Ward and Waiting Blade.
  takeHit(strike: Incoming, from: Spot, by: StruckBy | null = null) {
    const B = CONFIG.block, C = CONFIG.player;
    this.hitK = clamp(strike.damage / CONFIG.fx.flinchRef, 0.5, 1.6);   // how big the flinch looks
    const dx = this.x - from.x, dz = this.z - from.z, d = Math.hypot(dx, dz) || 1;
    let damage = strike.damage, knock = strike.shove ? strike.knock : Math.min(strike.knock, C.knockCap);
    const st = this.perk, P = this.kit.perks;
    const drinking = this.state === PS.USE_ITEM;
    const foe = by && by.enemy && typeof by.enemy.alive === 'function' && by.enemy.alive() ? by.enemy : null;
    if (st.ward > 0 && foe && !by!.shot && damage > 0 && isInFront(this, from.x, from.z)) {   // Mirror Ward: the pane takes it whole, a grab too
      st.ward = 0; this.brace = 1;
      events.emit('abilityPerk', { body: this, perk: 'ward/bounce', target: foe, at: { x: from.x, y: from.y ?? this.y, z: from.z } });
      late.abilityReport(this, 'ward', { enemy: foe, damage: strike.damage });
      return { blocked: false, warded: true };
    }
    if (st.wait > 0 && this.root > 0 && this.rootKind === 'wait' && foe && !by!.shot && !by!.area && !strike.seize && !strike.pull && damage > 0) {   // Waiting Blade
      st.wait = 0; this.root = 0;
      events.emit('abilityPerk', { body: this, perk: 'wait/answer', target: foe });
      late.abilityReport(this, 'answer', { enemy: foe });
      return { blocked: false, answered: true };
    }
    const blocked = this.state === PS.BLOCK && !strike.rollOnly && isInFront(this, from.x, from.z);
    if (st.plates > 0 && !blocked && damage > 0) {   // Ember Mail: a plate takes the blow whole (a grab breaks them all, and takes you)
      const grab = !!(strike.seize || strike.pull);
      st.plates = grab ? 0 : st.plates - 1; if (!st.plates) st.mail = 0;
      events.emit('abilityPerk', { body: this, perk: grab ? 'armour/broken' : 'armour/crack', left: st.plates, at: { x: from.x, y: from.y, z: from.z } });
      if (!grab) { this.brace = 1; return { blocked: false, plated: true }; }
    }
    // Ash Veil takes this blow's edge, once (a guard's chip doesn't spend it); Grit; the guard; Iron Root: less from it, and
    // nothing moves the body (src/sim/combat/defence.ts)
    const cut = ArenaSim.guardCut(damage, knock, blocked, !!(strike.seize || strike.pull), st, { veil: P['low/veil'], ironSkin: P['hurt/ironSkin'] }, B, this.takenOut || (this.takenOut = {} as ArenaSim.Taken));
    if (cut.veiled) events.emit('abilityPerk', { body: this, perk: 'veil/spent' });
    if (cut.gritted) events.emit('abilityPerk', { body: this, perk: 'ironSkin/glance' });
    if (!blocked) this.closeCounter();   // the counter (a dodge's or a deflect's) is lost to any blow that lands
    const rooted = cut.rooted;
    damage = cut.damage; knock = cut.knock;
    // Unbroken: no blow takes you below its floor. (pass 458) Last chance (CONFIG.rally.lastChance; Shadow of War's): a
    // boss's killing blow, once a boss, leaves a sliver and the blow's health grey, the body down on a knee and untouchable
    // a moment: landing blows wins it back (rally). A grip's death stays its own.
    const lastFrom = !!(foe && foe.isBoss && foe.isBoss() && this.lastChanceFrom !== foe && this.state !== PS.HELD);
    const fl = ArenaSim.floorBlow(damage, blocked, this.hp, this.maxHp, this.floorHp(), lastFrom, CONFIG.rally.lastChance, this.flooredOut || (this.flooredOut = {} as ArenaSim.Floored));
    const saved = fl.saved, last = fl.last;
    damage = fl.damage;
    if (last) this.lastChanceFrom = foe;
    this.hp = fl.hp;
    if (last) { this.hitbox = null; this.execGrace = Math.max(this.execGrace, CONFIG.rally.lastChance.grace); this.stunTime = C.staggerTime; this.setState(PS.STAGGER);
      events.emit('lastChance', { body: this, enemy: foe }); this.breakCombo('hit'); return { blocked: false, saved: true, lastChance: true }; }
    if (!blocked && damage > 0) { this.breakCombo('hit'); this.gainMight(CONFIG.might.hurt); }   // (pass 420) a blow taken breaks the combo; (pass 531) and fills Might
    if (saved) events.emit('abilityPerk', { body: this, perk: 'press/undying', saved: true });
    if (damage > 0) this.root = 0;   // a blow taken ends a held strike (js/abilities.js ends its thrusts too)
    if (this.state === PS.HELD) {   // already in a grip: the blow hurts, but nothing throws you out of it
      this.tint = 1;
      if (this.hp <= 0) { this.die(); return { blocked: false, died: true }; }
      return { blocked: false };
    }
    if (strike.seize && !blocked && strike.seizeBy && this.hp > 0) { this.tint = 1; this.seize(strike.seizeBy, strike.seize, strike.seizeAttack); return { blocked: false }; }
    if (rooted && !blocked && !saved) {   // planted: the blow bites, the body keeps doing what it did (a drink too)
      this.tint = 1;
      if (this.hp <= 0) { this.die(); return { blocked: false, died: true }; }
      events.emit('abilityPerk', { body: this, perk: 'root/bite', at: { x: from.x, y: from.y, z: from.z } });
      if (strike.destined) {
        const D = CONFIG.bossPowers.destined;
        this.doomTime = D.time; this.doomDrain = this.maxHp * D.drain; this.hp = Math.min(this.hp, this.hpCap());
        events.emit('destinedDeath', { body: this });
      }
      return { blocked: false, rooted: true };
    }
    if (!blocked && st.unshaken > 0 && P['finisher/unshaken']) {   // Ironclad: the blow glances off, its damage taken; no knock, no flinch
      this.tint = 1;
      events.emit('abilityPerk', { body: this, perk: 'unshaken/glance', at: { x: from.x, y: from.y, z: from.z } });
      if (this.hp <= 0) { this.die(); return { blocked: false, died: true }; }
      if (strike.destined) {
        const D = CONFIG.bossPowers.destined;
        this.doomTime = D.time; this.doomDrain = this.maxHp * D.drain; this.hp = Math.min(this.hp, this.hpCap());
        events.emit('destinedDeath', { body: this });
      }
      return { blocked: false };
    }
    if (strike.hook && !blocked && strike.hookBy && this.hp > 0) {   // pass 327: hooked on a harpoon line (Player.hookStep)
      knock = 0; this.hooked = { by: strike.hookBy, left: strike.hook.time, speed: strike.hook.speed, stop: strike.hook.stop };
      events.emit('hooked', { body: this, enemy: strike.hookBy });
    }
    if (strike.pull && !blocked) {   // pass 63, a hook: dragged in to `pull` m from him instead of thrown back (the knock glides knock / friction m)
      const k = Math.max(0, d - strike.pull) * C.knockFriction;
      this.kx = -dx / d * k; this.kz = -dz / d * k;
    } else { this.kx += dx / d * knock; this.kz += dz / d * knock; }
    if (blocked) this.brace = 1; else this.tint = 1;
    if (this.hp <= 0) { this.die(); return { blocked, died: true }; }
    if (strike.destined && !blocked) {   // a new hit restarts the cut (it never stacks) and the drain
      const D = CONFIG.bossPowers.destined;
      this.doomTime = D.time; this.doomDrain = this.maxHp * D.drain; this.hp = Math.min(this.hp, this.hpCap());
      events.emit('destinedDeath', { body: this });
    }
    if (blocked) {
      const bastion = this.kit.perks['block/charge'];
      if (bastion) { this.perk.bastion = bastion.window; events.emit('abilityPerk', { body: this, perk: 'block/armed' }); }   // Bastion armed
      return { blocked: true };
    }
    if (saved) { this.hitbox = null; this.stunTime = C.staggerTime; this.setState(PS.STAGGER); return { blocked: false, saved: true }; }   // Unbroken's kneel
    if (strike.heavy || !this.isCommitted()) {   // a jump attack still in its air wind-up is cancelled too
      this.hitbox = null;
      this.stunTime = strike.heavy ? C.staggerTime : C.hurtTime;
      this.setState(strike.heavy ? PS.STAGGER : PS.HURT);
    } else if (drinking) { this.stunTime = C.hurtTime; this.setState(PS.HURT); }   // a blow cuts a drink short
    return { blocked: false };
  }

  // A harpoon line (pass 327, a hit's `hook`; the Harpooner): for `time` s you are hauled toward him at `speed` m/s, your
  // own steps held to a fraction of their pace, until you are `stop` m from him. A dash cuts it (startRoll); it goes slack if he
  // reels, is parried or falls. Your own body, so online it runs on your client, as your movement does.
  hookStep(dt: number) {
    const H = this.hooked!, e = H.by, dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz) || 1;
    H.left -= dt;
    const slack = !e.alive() || e.state === ES.STAGGER || e.state === ES.PARRIED || e.state === ES.HURT || e.state === ES.EXECUTED || !late.Game.enemies.includes(e);
    if (H.left <= 0 || d <= H.stop || slack || this.state === PS.HELD || this.state === PS.DEAD || this.state === PS.ROLL) {
      this.hooked = null; events.emit('hookEnd', { body: this, enemy: e }); return;
    }
    this.kx = dx / d * H.speed; this.kz = dz / d * H.speed; this.vx *= 0.35; this.vz *= 0.35;
  }

  // pose(tt, ctx): how the body looks each frame, drawing only, lives in js/player-pose.js (track A, PLAN.md item 3c).
}

// @ts-expect-error TS2630: the register's setters write the module's own function names (src/game/late.js), as every moved file's do
late.register({ get FLASH_PROBE() { return FLASH_PROBE; }, get DIVE_AT() { return DIVE_AT; }, get DIVE_FROM() { return DIVE_FROM; }, get diveEase() { return diveEase; }, get makeInventory() { return makeInventory; }, get VANISH_ENDS() { return VANISH_ENDS; }, get RUN_KEEPS() { return RUN_KEEPS; }, get comboFlow() { return comboFlow; }, set comboFlow(v) { comboFlow = v; }, get COUNTER_FROM() { return COUNTER_FROM; }, get storyAbilitiesOf() { return storyAbilitiesOf; }, set storyAbilitiesOf(v) { storyAbilitiesOf = v; }, get Player() { return Player; } });
export { FLASH_PROBE, DIVE_AT, DIVE_FROM, diveEase, makeInventory, VANISH_ENDS, RUN_KEEPS, comboFlow, COUNTER_FROM, storyAbilitiesOf, Player };
