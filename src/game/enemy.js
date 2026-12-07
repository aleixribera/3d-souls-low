// Moved from js/enemy.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, canParryHit, clamp, ease, inArea, lerp, rand, statureHeight, turnToward } from './helpers.js';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { isBossDef } from './data/enemies.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { RUSH } from './data/rush.js';
import { BEHAVIORS, ENEMY_GROUPS, ES, HAFT_HELD, IDLE_BLEND, PHASE, POISE, PS } from './states.js';
import { IDLE_STYLES, lookup } from './registries.js';
import { events } from './events.js';
import { world } from './world.js';
import { phaseSpan, poseAttackKeys } from './attack-anim.js';
import { applyPoise, approachVel, attackTimeline, deathPose, downPose, fallDamage, flinchPose, gateBetween, integrateBody, poseAttack, sightLost, steerAroundProps, stunReelPose, tickPoise, trackingRange } from './character.js';
import { FoeMoves } from './foe-moves.js';
import { late } from './late.js';
// ============================================================================
// 6. Enemy
// ============================================================================
const STRONG_KINDS = ['projectile', 'dash', 'rollOnly', 'shove'];   // attack kinds with their own default chance
let heavyColor = null;   // a heavy's wind-up tint (CONFIG.VISUALS.heavyTell), made on first use: the server draws nothing
let finishColor = null;   // a Finishing Blow's red flash on the held foe (pass 103), made on first use
// An enemy attack's chance per second: its own `chance`, else CONFIG.ai.chance for its kind (the lowest of its kinds).
function attackChance(a) {
  if (a.chance !== undefined) return a.chance;
  const C = CONFIG.ai.chance, kinds = STRONG_KINDS.filter(k => a[k]);
  return kinds.length ? Math.min(...kinds.map(k => C[k])) : C.basic;
}
// A close attack reaches from the enemy itself: no `minRange`, not a gap closer or a shot.
const isClose = a => !a.minRange && !a.dash && !a.projectile;
// A basic close attack (no strong kind) never waits on its chance: it strikes as soon as the enemy may attack.
const strikesAtOnce = a => isClose(a) && !STRONG_KINDS.some(k => a[k]);
// Its attack reach: longest and shortest range, and the longest basic close attack. Reactions (`when`) don't count:
// they answer a situation, not a distance.
function reachOf(attacks) {
  const list = attacks.filter(a => !a.when), ranges = list.map(a => a.range);
  return { long: Math.max(...ranges), short: Math.min(...ranges), close: Math.max(...list.filter(strikesAtOnce).map(a => a.range)) };
}
// Reactions (an attack's `when`, v5.3): the situations an enemy answers at once, whatever its cooldown or facing.
//   behind: the player stands in its rear arc;  flank: close at its left (off-hand) side;
//   healing: the player is drinking a flask or using an item;  staggered: the player reels (a broken guard);
//   shielded: its shield took a blow within CONFIG.ai.reactions.shielded s (v5.5, a counter bash).
const REACTIONS = {
  behind: (e, p, rel) => Math.abs(rel) > CONFIG.ai.reactions.behind,
  flank: (e, p, rel) => rel > CONFIG.ai.reactions.flank[0] && rel < CONFIG.ai.reactions.flank[1],
  healing: (e, p) => p.state === PS.USE_ITEM,
  // pass 439 (Hollis, Aurel's rule): the player it fights has stood still for CONFIG.ai.reactions.still s (Enemy.step)
  still: (e, p) => e.prey === p && e.preyStill >= CONFIG.ai.reactions.still,
  staggered: (e, p) => p.state === PS.STAGGER || p.state === ES.STAGGER,
  shielded: e => e.blockTime < CONFIG.ai.reactions.shielded,
  struck: e => e.struckTime < CONFIG.ai.reactions.struck,   // v5.9: a blow landed on it just now (Malenia's counter-kick)
  seamed: e => e.seams.length >= CONFIG.seams.callAt,   // pass 47: enough of the floor cracked open to call it up (Oswin)
  prismed: e => e.prisms.length >= CONFIG.prisms.callAt,   // enough floating prisms planted to converge and fire
  resonant: e => !!e.def.resonance && e.resonance >= e.def.resonance.max,   // pass 68: its `resonance` is full (the Bell Warden)
  braced: e => !!e.bashDue,   // pass 327: a careless string spent on its shield (its guard's `bash`): the shield bash is due
  rally: e => !!e.def.rally && !(e.rallyRest > 0) && (e.kin || []).some(k => k !== e && k.alive() && !k.isBoss() && k.fightingPlayer() && !(k.rallyLeft > 0)
    && Math.hypot(k.x - e.x, k.z - e.z) <= e.def.rally.range),   // pass 327: a crewmate fighting near it to rally (its `rally`)
  // pass 402 (Hushfall's Echo): the string last landed on it has ended (`mimic.wait` s quiet, within `keep` s) and this
  // attack is its answer (Enemy.feed)
  mimic: (e, p, rel, a) => !!a && !!e.fed && e.fed.answer === a.id && e.struckTime >= e.def.mimic.wait && e.struckTime <= e.def.mimic.keep,
  // pass 402 (the Temple Dogs' Pincer): one of its own kind, free and in this attack's range, stands across the player
  // from it (at least `pincer` rad round); the attack's `cue` brings that one in with it
  pincer: (e, p, rel, a) => !!a && !!pincerMate(e, p, a),
  // pass 431 (Frostgate's ranks): never chosen by the foe itself; its rank's caller orders it on the count (js/drill.js)
  volley: () => false,
};
function pincerMate(e, p, a) {
  if (!p) return null;
  const me = Math.atan2(e.x - p.x, e.z - p.z);
  for (const k of e.kin || []) {
    if (k === e || !k.alive() || k.baseDef.id !== e.baseDef.id || k.state !== ES.CHASE || k.cued || !k.grounded) continue;
    const d = Math.hypot(k.x - p.x, k.z - p.z);
    if (d >= (a.minRange || 0) && d <= a.range && Math.abs(angDiff(Math.atan2(k.x - p.x, k.z - p.z), me)) >= a.pincer) return k;
  }
  return null;
}
// Follow-up conditions (an attack's `followUps[].if`): where the player is as the last hit's follow-through ends.
const FOLLOW_IF = {
  any: () => true,
  far: (e, dist) => dist > e.attack.range,
  near: (e, dist, rel, to = e.attack) => dist <= to.range && dist >= (to.minRange || 0),   // in reach of the follow-up itself (pass 508: harpLine's 8.5 m reach let harpJab2 start at 4.3 m)
  flank: (e, dist, rel) => REACTIONS.flank(e, null, rel) && dist <= e.attack.range + CONFIG.enemy.followReach,
  behind: (e, dist, rel) => REACTIONS.behind(e, null, rel) && dist <= e.attack.range + CONFIG.enemy.followReach,
};
// One of `attacks`, with odds in proportion to their chances (or `weight`; null if they are all 0).
function pickByChance(attacks, weight = attackChance) {
  const total = attacks.reduce((s, a) => s + weight(a), 0);
  let r = Math.random() * total;
  return total > 0 ? attacks.find(a => (r -= weight(a)) < 0) || attacks[attacks.length - 1] : null;
}
// An area attack (CONFIG.aggro, v7.35.0): a hit at least `areaWidth` m wide, or a ring round its owner. A boss facing a
// group standing together (`grouped`, set by the server) favours these.
const AREA_ATTACKS = new WeakMap();
function isAreaAttack(a) {
  if (!AREA_ATTACKS.has(a)) AREA_ATTACKS.set(a, (a.hits || []).some(h => { const b = h.box || a.box; return !!b && (!!b.ring || b.w >= CONFIG.aggro.areaWidth); }));
  return AREA_ATTACKS.get(a);
}
const groupedChance = a => attackChance(a) * (isAreaAttack(a) ? CONFIG.aggro.areaMul : 1);
// The ground hit hit `h` of attack `a` can make, about its box's centre (m): a ring's band from its first radius to the
// last it reaches before its strike ends (`inner`, `outer`), a round burst's disc (`outer`), or a box (`hw`, `hd`: half
// its width and depth). What js/area-marks.js draws and js/combat.js Hitbox.overlaps hits (pass 93). `out` is reused.
const AREA_SHAPE = { shape: 'box', inner: 0, outer: 0, hw: 0, hd: 0 };
function areaShape(a, h, out = AREA_SHAPE) {
  const b = h.box || a.box;
  out.inner = 0; out.hw = b.w / 2; out.hd = b.d / 2;
  if (b.ring) {
    const R = b.ring;
    const end = lerp(R.from, R.to, Math.min(1, h.active / R.time));   // (pass 320) a ring may close in (an echo): the band it sweeps either way
    out.shape = 'ring'; out.inner = Math.max(0, Math.min(R.from, end) - R.width / 2); out.outer = Math.max(R.from, end) + R.width / 2;
  } else if (b.round) { out.shape = 'round'; out.outer = b.w / 2; }
  else { out.shape = 'box'; out.outer = Math.hypot(b.w, b.d) / 2; }
  return out;
}
// How far from its owner hit `h` of attack `a` can reach (m): a ring's outer edge, a round burst's or a box's far corner.
function hitReach(a, h) {
  const b = h.box || a.box;
  if (!b) return 0;
  if (b.ring) return areaShape(a, h).outer;
  if (b.round) return Math.abs(b.fwd) + b.w / 2;
  return Math.hypot(b.w / 2, Math.abs(b.fwd) + b.d / 2);
}
// The longest a body `r` m across stands under box `b` while it strikes for `active` s (s): the whole strike for a box;
// for an expanding ring, the time its band takes to pass the worst-placed spot (it sits at its full size once spread).
function areaDwell(b, active, r) {
  if (!b.ring) return active;
  const R = b.ring, dt = 1 / 120;
  let worst = 0;
  for (let d = 0; d <= Math.max(R.from, R.to) + R.width + r; d += 0.05) {
    let under = 0;
    for (let t = 0; t < active; t += dt) if (Math.abs(d - lerp(R.from, R.to, Math.min(1, t / R.time))) <= R.width / 2 + r) under += dt;
    worst = Math.max(worst, under);
  }
  return worst;
}
// A ground area hit (CONFIG.area, pass 93): a ring, a `round` burst, a shockwave along the floor (`ground`) or any blow of
// a stomp, reaching CONFIG.area.reach m or more. Not the leap slams (Aleix: unchanged), a body that rushes in (`dash`),
// the seams' walls of fire (`erupt`: the open seams are their mark), the storm's bolts (`bolt`: their own mark), a gilt
// echo or a shot. A burrowing rise (`burrow`) is one, marked once it stops.
const AREA_HITS = new WeakMap();
function areaHit(a, i) {
  if (!a || !a.hits) return false;
  let marks = AREA_HITS.get(a);
  if (!marks) {
    const plain = !a.projectile && !a.dash && !a.hits.some(h => h.leap);
    marks = a.hits.map(h => {
      const b = h.box || a.box;
      return plain && !!b && !h.erupt && !h.bolt && !h.echo && !h.prismFire && (!!b.ring || !!b.round || !!b.ground || a.anim === 'stomp') && hitReach(a, h) >= CONFIG.area.reach;
    });
    AREA_HITS.set(a, marks);
  }
  return !!marks[i];
}
// Boss Rush's pace after `won` fights (CONFIG.pace): a warm-up under every boss's own pace for the first `warm` fights,
// then rising exponentially with the fights won past it up to `steady` won, and on from there at the rate it had reached,
// the same step every fight (pass 90: no wall, no ease; PLAN.md item 11).
function rushPace(won) {
  const P = CONFIG.pace, n = Math.max(0, Number(won) || 0);
  if (n < P.warm) return P.boss * (P.warmFrom + (1 - P.warmFrom) * n / P.warm);
  const k = Math.exp((Math.min(n, P.steady) - P.warm) / P.scale), past = Math.max(0, n - P.steady);
  return Math.min(P.max, P.boss * (1 + P.rise * (k - 1) + P.rise / P.scale * k * past));
}
// Boss Rush's par (CONFIG.swift): the target length in whole s of a fight after `won` fights won, against `bosses` at
// once, for a party of `might` (kitMight, js/abilities.js): shorter by the kit, longer by `grown`, what the bars grew by
// at the fight's start (rushGrowth, js/lobby-sim.js; pass 192). Never under the base pace's par for a weaker boss.
function rushPar(won, bosses = 1, might = 0, grown = 1) {
  const S = CONFIG.swift, base = won < CONFIG.pace.warm ? S.par : S.late, m = Math.max(0, might);
  return Math.min(S.max, Math.round(base * Math.max(1, rushPace(won) / CONFIG.pace.boss) * (1 + S.pair * (Math.max(1, bosses) - 1)) * (Number(grown) > 0 ? Number(grown) : 1) / (1 + m)));
}
// Boss Rush's health share for boss `id`: its RUSH.health share in every fight, times CONFIG.endless.pairHealth when
// `bosses` are fought at once, and CONFIG.endless.settle's shares in the fights right after the warm-up (the first
// CONFIG.pace.warm fights; pass 168); in the warm-up, CONFIG.endless.warmHealth's share for its fight, whatever boss came.
function rushHealth(bosses, won = Infinity, id = null) {
  const own = id && Object.hasOwn(RUSH.health, id) ? RUSH.health[id] : 1, W = CONFIG.pace.warm, settle = CONFIG.endless.settle;
  if (bosses > 1) return CONFIG.endless.pairHealth * own;
  if (won < W) return own * (CONFIG.endless.warmHealth[won] ?? 1);
  return own * (won - W < settle.length ? settle[won - W] : 1);
}
// A follow-up's chance at a pace (CONFIG.pace): a faster boss strings more of its moves together.
const pacedChance = (chance, pace) => chance >= 1 || pace === 1 ? chance : 1 - Math.pow(1 - chance, pace);

// A heavy-tier blow (pass 312b, 316): the player's heavy, finisher, charged or jump heavy, or a foe's `heavy` attack. It
// reels a foe further, and breaks through a committed swing's hyper-armour (CONFIG.enemy.armour).
function heavyBlow(strike) {
  const a = PLAYER_DEF.moveset.attacks[strike.attackId];
  return !!(a && (a.feel === 'heavy' || a.charge)) || strike.charge > 0 || !!strike.heavy;
}

// opts: x, y (the floor it stands on, default 0), z, yaw, behavior (a key of BEHAVIORS), notice, leash, homeLeash, path,
// zone (the gated zone it belongs to: an alert wakes the whole zone), key (its placement, for bonfire checkpoints)
class Enemy {
  constructor(def, opts) {
    const E = CONFIG.enemy, B = lookup(BEHAVIORS, opts.behavior, 'behaviour', 'gated');
    this.def = def;
    this.rig = new late.Rig({ scale: def.scale, bulk: def.bulk, color: def.color, weapon: def.weapon, offhand: def.offhand, visual: def.visual, model: def.model, variant: opts.variant });
    // `bodyRadius` (pass 219, opt-in): how near another body may stand (js/combat.js separatePair); blows still meet `radius`
    // `solidRadius` (pass 364, opt-in): how near a wall, rail or pillar it may stand (js/character.js), for a figure drawn
    // wider than its `radius`: Brann's bulk stood 0.5 m into his mast and over his gunwale
    this.radius = def.radius; this.bodyRadius = def.bodyRadius ?? def.radius; this.solidRadius = def.solidRadius; this.height = statureHeight(def.model) * def.scale;
    this.frameTop = this.height * (def.frameTop ?? 1);   // (pass 381) the top of its drawn figure the lock camera keeps in view (CONFIG.lock.top)
    this.behavior = opts.behavior; this.notice = opts.notice; this.wide = !!opts.wide;   // wide: sees all round even unaware (a lookout)
    this.drop = opts.drop || null;   // (pass 252) a zone's ambusher: the [x, z] it springs down onto when its zone wakes
    this.leash = opts.leash ?? Infinity; this.homeLeash = opts.homeLeash ?? Infinity;
    this.home = { x: opts.x, y: opts.y ?? 0, z: opts.z, yaw: opts.yaw, state: B.home };
    this.path = opts.path || null; this.pathZ = opts.z; this.pathDir = 1;
    this.zone = opts.zone ?? null; this.key = opts.key ?? null;
    this.rank = opts.rank ?? null; this.drillOrder = null;   // (pass 431) the rank it marches in, and its caller's order (js/drill.js)
    this.side = opts.side ?? null; this.riotPrey = null;   // (pass 387) its side in its zone's riot, and the foe it fights there (js/riot.js)
    this.arena = opts.arena ?? null;   // a zone member with `arena: true` (v5.1): sees the player only inside its zone's trigger
    this.hear = opts.hear || 0; this.still = !!opts.still;
    this.rise = opts.rise || null; this.mending = false; this.riseDue = false; this.raiseT = 0; this.raiseOf = null;   // (pass 436) its zone member's `rise` ({ time, hp }): beaten, it falls mending and stands again unless finished down (fallMending)
    this.line = opts.line || null;   // (pass 446) its zone member's `line`: the bodies of its zone it keeps breathing (js/airline.js)
    this.toll = opts.toll || 0;   // (pass 391) its zone member's `toll`: s a bell's toll downs it (js/game-level.js bells); 0 stands through it   // (pass 388) its zone's `hear` and `still`: a level's noise wakes it (js/game-level.js noise)
    this.hidden = !!opts.hidden;       // (pass 274) a zone member out of sight (`hidden: true`): no zone wake or alert stirs it through a wall
    this.lastSeen = null;                            // where it last saw the player: searching, it walks there
    this.x = opts.x; this.y = opts.y ?? 0; this.z = opts.z; this.yaw = opts.yaw;
    this.vx = this.vy = this.vz = 0; this.kx = this.kz = 0;
    this.grounded = true; this.peak = this.y; this.fallHeight = 0; this.inPit = false;   // see integrateBody
    this.unreachable = 0; this.reachable = true;    // time the player has been too far above or below to fight
    this.ranged = def.attacks.some(a => a.projectile);   // an archer: shoots from where it stands (js/projectiles.js)
    this.hp = def.hp; this.poise = def.poise; this.poiseTimer = 0; this.tint = 0; this.walkPhase = 0;
    this.chainTime = Infinity;                       // time since the last landed hit (a boss's anti-mash)
    this.cracks = 0; this.crackTime = 0; this.posture = 0;   // posture: a deflect's share of the next crack (pass 319)
               // its guard's cracks (js/finisher.js) and time since the last counter on it
    this.frozen = 0;   // s left stopped in time (Time Rift, js/abilities.js): no step, no blow, hit as it stands
    this.kneel = 0; this.kneelFor = 0;   // the Bell of Waking: s left of a hold spent on one knee (drawn as a kneel, not a bubble), of `kneelFor`
    this.pinned = 0;   // s left pinned where it stands (Heaven's Lance, Frozen Lotus: abilityPin): swings in place, never moved
    this.holdRest = 0;   // s left before a hold may stop it again (CONFIG.abilities.holdRest)
    this.blockTime = Infinity;                       // time since its shield last took a blow (the `shielded` reaction)
    this.guardHits = 0; this.bashDue = false;        // pass 327: blows its shield took in a run (its guard's `bash`)
    this.rallyLeft = 0; this.rallyRate = 1; this.rallyRest = 0;   // pass 327: rallied (s left, rest rate) and its own shout's rest (a def's `rally`)
    this.struckTime = Infinity;                      // time since a blow last landed on it (the `struck` reaction, v5.9)
    this.preyStill = 0; this.prey = null;            // s the player it fights (`prey`) has stood still (the `still` reaction, pass 439)
    this.fed = null;                                 // pass 402, a def's `mimic`: the string last landed on it ({ rank, n, answer })
    this.cut = [];                                   // pass 402, a def's `backBells`: the attacks whose bells are cut off (ids)
    this.resonance = 0;                              // a def's `resonance` (pass 68): how full of the blows it took it is
    this.resonanceRest = 0;                          // ... and how long after its answer before blows fill it again
    this.mendPool = 0;                               // a def's `mend` (pass 75): the open wounds the Ember will close, in hp
    this.wounds = [0, 1, 2, 3].map(() => ({ who: null, pool: 0, since: 0 }));   // ... one per attacker, so each closes on its own
    this.learned = [];                               // an attack's `learns` (pass 77): the ids of the attacks it has learned, in order
    this.landed = false;                             // ... and whether the current attack has landed a blow on anyone
    this.dashedThrough = false;                      // ... and whether its player dashed through it as it struck (CONFIG.bossMove)
    this.recoverMul = 1;                             // how many times as long its recovery plays (a dashed-through boss's, CONFIG.bossMove)
    // Binding Seal (js/abilities.js): s left in which the next attack it begins is sealed, who sealed it ({ power, holder,
    // v }), and the attack (attackNo) that is: it plays its wind-up in full and strikes nothing.
    this.sealed = 0; this.sealBy = null; this.sealNo = -1;
    this.circleDir = Math.random() < 0.5 ? 1 : -1; this.circleLeft = 0;   // a boss holding alone: which way it circles, and for how long
    this.respace = 0; this.sawDash = false;          // a boss: how long it still takes its distance again after its player's dash
    this.crack = 0;                                  // visual: a guard-crack flash
    this.recoil = 0; this.recoilF = 0; this.recoilS = 0;   // visual: knockback lean in local axes
    this.seed = rand(0, 1000); this.tempo = rand(0.85, 1.2);   // idle personality offsets
    this.rewarded = false;                           // death already announced
    this.training = !!B.training;                    // training dummy: rooted, never dies
    this.immovable = this.training;
    this.discovered = this.training;                 // has had its one-time auto lock-on (dummies never do)
    this.state = B.start; this.stateTime = 0; this.leanK = 0; this.reelK = 0;
    const fd = def.firstDelay || E.firstDelay;
    this.cooldown = rand(fd[0], fd[1]); this.attack = null; this.hitIndex = 0; this.hitbox = null;
    // Its longest and shortest attack range, and the longest of its basic close attacks (-Infinity if it has none).
    this.attackReach = reachOf(def.attacks);
    this.stepIn = false;                             // stepping in to its shortest reach, until it attacks
    this.stepInNearest = Infinity;                   // the closest it has come to the player while stepping in
    this.strikeFrom = 0;                             // stepping in, its close attacks wait until the player is this close
    this.backingOff = false;                         // too close: backing off to its hold distance
    this.slot = null;                                // its place around the player (js/crowd.js)
    // Attack turns (js/crowd.js assignTurns, CONFIG.turns): s since its last blow ended and since its last shot's flight,
    // whether the next turn is its own, whether it waits out of the fight (a group past `fighters`) or is engaged in it,
    // passed over for not taking its turn, how long it has held the turn unused, and a feint's time left.
    this.sinceStrike = Infinity; this.shotClock = Infinity; this.turnNext = false; this.reserve = false; this.engaged = false;
    this.turnSkip = false; this.turnWait = 0; this.feintLeft = 0;
    this.leaping = false;                            // airborne in a leaping strike (a hit's `leap`)
    this.attackNo = 0; this.cuts = [];               // attacks begun; where it stood for each hit of this one (`noteCut`, a hit's `echo`)
    this.seams = []; this.erupting = null; this.seamKey = -1; this.seamNo = 0;   // the floor it has cracked open (a hit's `seam` / `erupt`)
    this.prisms = []; this.prismBeams = null; this.prismKey = -1; this.prismNo = 0;   // floating prisms planted in the arena (a hit's `prism` / `prismFire`)
    this.fires = []; this.fireKey = -1; this.fireNo = 0;   // the fires it has left burning on the floor (a hit's `fire`, burnInFires)
    // Boss phases (v4.3): an enemy def with `phases` fights through the phase ids its placement lists (`boss.phases`,
    // else the def's `defaultPhases`), one full health bar each. `boss.retreat`: when the last bar empties it leaps
    // away instead of dying (the opening of Level 5).
    this.baseDef = def; this.boss = opts.boss || null;
    this.pace = this.isBoss() ? CONFIG.pace.boss : 1;   // CONFIG.pace: Boss Rush's curve raises it fight by fight
    this.turns = false;   // takes turns with the other bosses of a Boss Rush pair (js/crowd.js, CONFIG.endless.pairTurns)
    // Rests this many times faster, strings as if this much faster: a boss's CONFIG.enemy.press, times an Endless modifier's (RUSH.modifiers).
    const press = this.isBoss() ? CONFIG.enemy.press : null;
    this.rest = press ? press.rest : 1; this.chain = press ? press.chain : 1;
    this.health = 1;   // its bars' share of its own health (setHealth: Boss Rush's pairs, Story's chapters)
    this.blowCap = Infinity; this.fireless = false;   // Story's cap on a blow and no floor fires (setMight)
    this.damageMul = this.isBoss() ? E.bossDamage : 1;   // its blows' share of their own damage (CONFIG.enemy.bossDamage; setMight: Story's chapters)
    this.phaseIds = def.phases ? (this.boss && this.boss.phases) || def.defaultPhases || null : null;
    this.phase = -1;
    if (this.phaseIds) this.enterPhase(0);
    FoeMoves.setup(this);   // (pass 374) its `moves`: a hiding foe starts hidden (js/foe-moves.js)
    this.savePrev();
  }
  // A phase's definition: the base def with the phase's own fields over it (name, hp, cooldown, speed...) and its
  // attacks picked by id. Everything that reads `this.def` (AI, HUD, timings) sees the phase.
  enterPhase(i) {
    const base = this.baseDef, P = base.phases[this.phaseIds[i]];
    this.phase = i;
    this.def = { ...base, ...P, attacks: P.attacks ? P.attacks.map(id => base.attacks.find(a => a.id === id)) : base.attacks, phaseId: this.phaseIds[i] };
    if (this.health !== 1) this.def.hp = Math.round(this.def.hp * this.health);
    this.hp = this.def.hp; this.poise = this.def.poise; this.resonance = 0; this.clearWounds();   // a new phase rings from silence, unwounded
    this.ranged = this.def.attacks.some(a => a.projectile);
    this.attackReach = reachOf(this.def.attacks);
  }
  // Its bars at `share` of its own health (rushHealth): this bar and every later phase's, the health it has left kept in
  // proportion. Everything reading `def.hp` (the bar, the server's checks, phases' `at`) sees the share.
  setHealth(share) {
    const k = share > 0 ? share : 1, was = this.def.hp, B = this.baseDef;
    if (k === this.health) return;
    if (this.def === B) this.def = { ...B };   // a def without phases is shared: scale a copy
    this.health = k; this.def.hp = Math.round(((this.phaseIds && B.phases[this.def.phaseId].hp) ?? B.hp) * k);
    this.hp = Math.min(this.def.hp, this.hp * this.def.hp / was);
  }
  // Its strength on a chapter of Story's road (roadMight, js/game-level.js; null: as written): its pace times `pace`,
  // its bars at `health` of its own, its blows, bolts and fires at `damage` of theirs.
  // (pass 272, Story's) `cap`: no blow of its deals more damage than this; `fires: false`: its hits leave no fire on the floor;
  // `poise`: its poise at least this.
  setMight(m) {
    if (!m) return;
    this.pace *= m.pace; this.rest *= m.rest ?? 1; this.chain *= m.chain ?? 1; this.damageMul = m.damage * (this.isBoss() ? CONFIG.enemy.bossDamage : 1); this.setHealth(m.health);
    this.blowCap = m.cap ?? Infinity; this.fireless = m.fires === false;
    if (m.poise > this.def.poise) {   // (pass 272) a Story foe's poise floor: lights in a row no longer stagger it each time
      if (this.def === this.baseDef) this.def = { ...this.baseDef };
      this.def.poise = this.poise = m.poise;
    }
  }
  // A blow's damage from this enemy: its own times its share, at most its cap (setMight).
  blow(damage) { return Math.min(damage * this.damageMul, this.blowCap); }
  // A boss: a def with phases (isBossDef), or any `boss` placement. The one rule for the Finishing Blow (a boss's result
  // waits for the end of it), checkpoints and saves (a beaten boss stays beaten).
  // (pass 268, opt-in `lean`, js/combat.js separatePair) m his drawn figure reaches past his body in his run at a foe, a
  // wind-up and its blow, grown in as the player's (`CONFIG.player.ahead.ramp`): a body in front keeps that much further off.
  // (pass 330, opt-in `front`, m) what he carries before him in every state (the Brute's door): a body in front keeps that
  // much further off always, or by his lean if that is more (the judges on pass 321: "the door goes through the player").
  // (pass 393, the glitch sweep: Corvel's Harpooner and Hook Rock's foes pressed into the player in recovery, parried,
  // hurt) the lean holds through the whole exchange, not only the run and the blow: from a run or wind-up until it stands
  // down (idle, back to its post) or falls, grown in and let go over the ramp (`leanK`, Enemy.step), so a body standing its
  // ground (holdsGround) is never shoved inside by the player while its figure is still out before it.
  // (pass 397, opt-in `reel`, m; the glitch sweep: Hook Rock's Bolter, Chain Gang and Hound pressed into the player
  // while parried) how much further its figure reaches in a parried reel (the strike's reach blending into the stumble,
  // a wide figure's twist): on top of the rest while parried, grown in and let go over the same ramp (`reelK`).
  // Its figure is struck there too (reelOut, js/combat.js Hitbox.overlaps): a blow at the opening it gave still lands.
  // (pass 453, Batman parity: a countered foe is thrown clear, bodies never interpenetrate) every foe that is no boss
  // reels by CONFIG.enemy.reel unless its def sets its own: the islands each patched it foe by foe.
  reelReach() { return this.def.reel ?? (this.isBoss() ? 0 : CONFIG.enemy.reel); }
  reelOut() { const r = this.reelReach(); return r ? r * (this.reelK || 0) : 0; }
  // (pass 453, Arkham: a countered foe is thrown clear) countered while pressed against `from`, a foe that is no boss is
  // knocked back to where his reeling figure stands clear of `from`'s body (a knock: CONFIG.enemy.knockFriction).
  throwClear(from) {
    if (!from || this.isBoss() || this.def.rooted || !this.reelReach()) return;
    const dx = this.x - from.x, dz = this.z - from.z, d = Math.hypot(dx, dz);
    const short = (this.bodyRadius ?? this.radius) + this.reelReach() + (from.bodyRadius ?? from.radius) - d;
    if (short <= 0) return;
    const ux = d > 1e-6 ? dx / d : Math.sin(from.yaw || 0), uz = d > 1e-6 ? dz / d : Math.cos(from.yaw || 0), v = short * CONFIG.enemy.knockFriction;
    this.kx += ux * v; this.kz += uz * v;
  }
  // (pass 398) a boss's lean holds in a Story level's fight only (a zone's: the Bell Warden pressed into the rolling player,
  // Hushfall's sweep): in Boss Rush it would keep the player's dashes and blows off him, and its fights are tuned as they
  // stand (tools/rush-curve.cjs: the Warden's damage taken 77 -> 48 with it).
  bodyAhead() {
    const L = this.def.lean, F = this.def.front || 0;
    return Math.max(F, L && (this.zone || !this.isBoss()) ? L * this.leanK : 0) + this.reelOut();
  }
  isBoss() { return isBossDef(this.baseDef) || !!this.boss; }
  // How fast its wind-ups run at its pace (CONFIG.pace): 1 up to a boss's base pace, then gently quicker, to a floor.
  tellRate() {
    const P = CONFIG.pace;
    return this.pace <= P.boss ? 1 : Math.min(1 / P.tellFloor, Math.pow(this.pace / P.boss, P.tell));
  }
  // How fast its current wind-up's clock runs (stateTime a real second): a ground area hit keeps its own length.
  windupRate() { return areaHit(this.attack, this.hitIndex) ? 1 : this.tellRate(); }
  // How fast a boss walks, turns and tracks at its pace (CONFIG.bossMove): its own at a boss's base pace. Others: 1.
  moveRate() {
    if (!this.isBoss()) return 1;
    const M = CONFIG.bossMove;
    return clamp(Math.pow(this.pace / CONFIG.pace.boss, M.pace), M.floor, M.max);
  }
  lastPhase() { return !this.phaseIds || this.phase >= this.phaseIds.length - 1; }
  // A mid-bar phase (a phase with `at`, v5.3): once the health falls to `at` of the bar, the next phase begins at once,
  // on the same bar (no kneel, no refill). Its `opener` (an attack id) is the first thing it does.
  // An `alone` phase (v7.40.0, a pair of bosses) begins the same way once every other member of its group (`kin`, set
  // by Game.spawnZone and the Arena's group fight) has fallen; one fought on its own (no kin) begins it at once.
  checkPhaseAt() {
    if (!this.phaseIds || this.lastPhase() || !this.alive() || this.state === ES.PHASE || this.state === ES.EXECUTED) return;
    const next = this.baseDef.phases[this.phaseIds[this.phase + 1]];
    const due = next.alone ? (this.kin || [this]).every(k => k === this || !k.alive()) : next.at && this.hp <= this.def.hp * next.at;
    if (!due) return;
    const hp = this.hp, from = this.phase;
    this.enterPhase(this.phase + 1); this.hp = hp;
    // One fought on her own (no kin, v7.62.0) has nobody to grieve: the alone phase starts without its opener.
    const grieves = !next.alone || (this.kin && this.kin.length > 1);
    this.opener = next.opener && grieves ? this.def.attacks.find(a => a.id === next.opener) : null;
    events.emit('bossPhase', { enemy: this, from, to: this.phase, seamless: true });
  }
  // Its health ran out: a boss with another phase kneels into the transition, one set to retreat leaps away; both
  // stay alive (and untouchable). Returns true if it lives on.
  outlast() {
    if (this.rise && !this.mending && this.state !== ES.EXECUTED && !this.isBoss()) return this.fallMending();   // (pass 436) a Finishing Blow ends it for good
    this.mending = false;
    this.hp = 0; this.hitbox = null;
    const next = !this.lastPhase() && this.baseDef.phases[this.phaseIds[this.phase + 1]];
    if (next && !next.at && !next.alone) {   // a mid-bar phase never refills an empty bar (nor one that waits to be left alone)
      const from = this.phase;
      this.enterPhase(this.phase + 1); this.hp = 0;   // the new bar fills through the transition
      this.setState(ES.PHASE);
      events.emit('bossPhase', { enemy: this, from, to: this.phase });
      return true;
    }
    if (this.boss && this.boss.retreat) {
      this.retreatFrom = { x: this.x, y: this.y, z: this.z };
      const R = this.boss.retreat;   // a far leap takes longer: at most `speed` m/s (default 24)
      this.retreatHop = Math.max(R.hop, Math.hypot(R.to[0] - this.x, R.to[2] - this.z) / (R.speed || CONFIG.enemy.retreatSpeed));
      this.setState(ES.RETREAT);
      events.emit('bossRetreat', { enemy: this });
      return true;
    }
    return false;
  }
  // (pass 436, the Wreck Throne's rule: docs/story/wreckthrone-progress.md) A zone member's `rise`: its bar run out, it falls
  // to the floor mending for `rise.time` s (down: STAGGER with downFor, its pose and online frame the toll's), alive, so its
  // fight is not won; any blow that lands on it there finishes it (takeHit); left alone it stands with `rise.hp` of its
  // bar (the STAGGER step). A `raise` foe (js/foe-moves.js) stands it up at once (riseNow). True: it lives on.
  fallMending() {
    this.hitbox = null; this.hp = 0; this.kx = this.kz = 0;
    this.setState(ES.STAGGER); this.downFor = this.rise.time; this.mending = true; this.riseDue = false;
    events.emit('foeMending', { enemy: this, time: this.rise.time });
    return true;
  }
  riseNow() { if (this.mending && this.state === ES.STAGGER) this.riseDue = true; }   // (review) stands at its next step, its mend kept till then (the clock drawn)
  // Debug (Level 5 tools): empty the current health bar at once, as if the last blow landed.
  // Lifesteal (def `lifesteal: { flat, pct }`, v5.9, Malenia): each blow that connects heals `flat` + `pct` of the bar.
  lifesteal() {
    const L = this.def.lifesteal;
    if (!this.alive() || this.state === ES.PHASE || this.state === ES.EXECUTED) return;
    const heal = Math.min(this.def.hp - this.hp, L.flat + L.pct * this.def.hp);
    if (heal <= 0) return;
    this.hp += heal;
    events.emit('lifesteal', { enemy: this, amount: heal });
  }
  deplete() { if (this.alive() && !this.invulnerable()) { this.hp = 0; if (!this.outlast()) this.die(); } }
  // An attack with `invulnerable` (v5.4) is untouchable through its wind-ups and strikes, not its recovery.
  // Under the floor in a hit's `burrow` (pass 50): from its `from` of the wind-up until it rises (js/root-heave.js).
  burrowed() {
    const h = this.attack && this.state === ES.WINDUP ? this.attack.hits[this.hitIndex] : null;
    return !!(h && h.burrow && this.stateTime >= h.startup * h.burrow.from);
  }
  invulnerable() { return this.in('invulnerable') || FoeMoves.buried(this) || this.blinkLeft > 0 || this.burrowed() || (!!this.attack && !!this.attack.invulnerable && (this.state === ES.WINDUP || this.state === ES.ACTIVE)); }
  savePrev() { this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; }
  setState(s) { if ((this.state === ES.WINDUP || this.state === ES.ACTIVE) && s !== ES.WINDUP && s !== ES.ACTIVE) this.sinceStrike = 0; if (this.fleeLeft > 0) this.fleeRest = this.def.flee.rest; this.parriedFor = null; this.panicking = false; this.fleeLeft = 0; this.punishFor = null; this.state = s; this.stateTime = 0; this.downFor = 0; this.stunFor = 0; this.leaping = false; this.blinkLeft = 0; this.markerSeen = null; if (s !== ES.CHASE) this.cued = null; if (s !== ES.LEAP) this.pouncing = false; if (s === ES.STAGGER) this.stuns = (this.stuns || 0) + 1; }   // stuns: counted for a boss's opening heal (Player.rallyLanded)
  in(group) { return ENEMY_GROUPS[group].has(this.state); }
  alive() { return this.state !== ES.DEAD && this.state !== ES.GONE; }
  // (pass 463) Whether this body still blocks the living (js/combat.js separatePair): only while it is drawn. A corpse is
  // drawn only inside its death fade (pose: root.visible = stateTime < deathFade). A GONE foe is hidden (pose), a culled
  // foe is not drawn (js/game.js draw: asleep), and a buried foe lies under the floor (js/game.js draw: FoeMoves.buried).
  // Every other state is drawn by pose, so it still blocks (a hiding `still` foe stands visibly IDLE; RETREAT, LURK,
  // DORMANT and a blink are drawn too). tests/no-ghost-hitboxes.cjs checks this against pose for every state.
  solidBody() {
    if (this.state === ES.GONE || this.asleep) return false;
    if (this.state === ES.DEAD) return this.stateTime < (this.def.deathFade || CONFIG.enemy.deathFade);
    return !(this.def.moves && typeof FoeMoves !== 'undefined' && FoeMoves.buried(this));
  }
  isAttacking() { return this.in('attacking'); }
  awake() { return !this.in('hidden') && !this.hiding; }   // visible and engaged enough to be a target
  // Has noticed the player and is fighting it (alive, not a training dummy, not unaware or asleep).
  fightingPlayer() { return this.alive() && !this.training && !this.in('unaware') && this.state !== ES.DORMANT; }
  isCommitted() { return this.state === ES.ACTIVE; }
  // Hyper-armour (pass 316, CONFIG.enemy.armour): past `from` of a wind-up, and through the strike, light blows don't stop it.
  armoured() {
    if (this.attack && this.attack.open) return false;   // pass 327: a shout (`open`) is never armoured
    if (this.state === ES.ACTIVE) return true;
    if (this.state !== ES.WINDUP || !this.attack) return false;
    if (this.rallyLeft > 0) return true;   // pass 327: rallied (a crewmate's `rally`), its whole swing holds through a light
    if (this.hitIndex > 0) return true;   // a string's later blows: the swing is already out
    const h = this.attack.hits[this.hitIndex];
    return !!h && this.stateTime >= h.startup * CONFIG.enemy.armour.from;
  }
  // Whether its raised shield turns a blow of `attackId` from `from` (takeHit's guard and blockHit, as one answer): in
  // its arc, and not one of a soldier's breakers (a boss's shield holds those too). Online, the striker's client asks
  // this to show its own blow bouncing (multiplayer.hit) while the server decides the damage.
  shieldTurns(attackId, from) {
    if (!this.guarding() || Math.abs(angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.yaw)) >= this.def.guard.arc) return false;
    return this.isBoss() || !this.def.guard.breakers.includes(attackId);
  }
  // Shield up: guarding enemies hold it whenever they are not attacking, reeling or down.
  // The shield drops as it steps in to strike, once within a step of its shortest reach (and stays down through the swing).
  guarding() {
    if (!this.def.guard || !ENEMY_GROUPS.guarding.has(this.state)) return false;
    if (this.def.drill && typeof late.drill !== 'undefined' && !late.drill.holds(this, typeof late.Game !== 'undefined' ? late.Game : null)) return false;   // (pass 431) a rank's shield wall stands only while its rank does; a loose marine has none
    if (this.def.beat && this.def.beat.guard && !(this.fightingPlayer() && this.beatNear() <= this.def.beat.guard)) return false;   // (pass 395) a guard held only on its beat
    if (this.def.fireFed && !this.fed) return false;   // (pass 437) a guard held only while fire feeds it (js/ground-heat.js)
    return !(this.state === ES.CHASE && this.stepIn && this.playerDist <= this.attackReach.short + this.def.guard.lowerReach);
  }
  // (pass 395) A def's `beat` (Hushfall's Timekeeper; docs/islands/hushfall/sheet.md): while it fights and stands (not
  // reeling, not down) it keeps time, a tock every `every` s, quickening to `quicken` of that as its health runs out.
  // Each tock counts in `tocks` (js/game-level.js bells hears it: a noise, a blow toward the nearest bell) and emits `beat`.
  // With `guard` (s) its def's guard is up only that near a tock: blows on the beat are turned, blows between land.
  beatPeriod() { const B = this.def.beat; return B.every * (B.quicken + (1 - B.quicken) * clamp(this.hp / this.def.hp, 0, 1)); }
  keepBeat(dt) {
    const st = this.state;
    if (!this.fightingPlayer() || st === ES.STAGGER || st === ES.PARRIED || st === ES.EXECUTED) { this.beatT = 0; this.beatOn = false; return; }
    this.beatT = (this.beatT || 0) + dt;
    const T = this.beatPeriod();
    if (this.beatT >= T) { this.beatT -= T; this.beatOn = true; this.tocks = (this.tocks || 0) + 1; events.emit('beat', { enemy: this, x: this.x, y: this.y, z: this.z }); }
  }
  // Seconds from the nearest tock (the last one or the next), Infinity while it keeps no time.
  beatNear() {
    if (!this.def.beat || !this.beatOn) return Infinity;   // no guard until the first tock after each stop
    const t = this.beatT || 0; return Math.min(t, this.beatPeriod() - t);
  }
  // (pass 391) A bell's toll (js/game-level.js bells): down `t` s, no damage, its swing lost; awake after. True when it took.
  knockDown(t) {
    if (!this.alive() || this.mending || !this.grounded || [ES.EXECUTED, ES.PHASE, ES.RETREAT, ES.GONE, ES.LEAP].includes(this.state)) return false;
    if (this.hiding || (this.def.moves && typeof FoeMoves !== 'undefined' && FoeMoves.buried(this))) return false;   // (review, pass 391) out of reach under cover
    this.hitbox = null; this.setState(ES.STAGGER); this.downFor = t;
    events.emit('knockedDown', { body: this, time: t });
    return true;
  }
  // Woken by another enemy's alert (told where the player is). Returns true if this changed anything.
  wake(player) {
    if (this.training || !this.alive()) return false;
    if (this.hiding) return false;   // (pass 374) a hiding foe (`moves.hide`) comes out for the player near, not for an alert
    if (this.arena && player && !inArea(this.arena, player.x, player.z)) return false;   // an alert never draws it out of its arena
    // (pass 274, Aleix: "activates through walls, bad") a hidden one starts only once it and the player see each other
    if (this.hidden && player && player.height && this.in('unaware') && gateBetween(this, player)) return false;
    if (player) this.lastSeen = { x: player.x, z: player.z };
    const pounce = this.state === ES.LURK && this.behavior === 'perch' && this.def.attacks.find(a => a.hits[0].leap);
    if (pounce && player) { this.yaw = Math.atan2(player.x - this.x, player.z - this.z); this.beginAttack(pounce); return true; }   // a percher springs straight at them
    if (this.state === ES.LURK && this.drop && player) {   // (pass 252) a zone's ambusher, woken with its zone, springs out:
      const E = CONFIG.enemy, to = this.drop || [player.x, player.z], dx = to[0] - this.x, dz = to[1] - this.z, d = Math.hypot(dx, dz) || 1;   // down onto its `drop`
      const g = CONFIG.gravity, vy = this.drop ? Math.sqrt(2 * g * E.ambushHop) : E.leapVelocity;   // up over the cover it crouched behind
      const h = Math.max(0, this.y - world.floorY(to[0], to[1], this.y)), T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
      const v = this.drop ? d / T : E.leapSpeed;   // landing there, whatever the drop
      this.yaw = Math.atan2(player.x - this.x, player.z - this.z); this.vy = vy; this.vx = dx / d * v; this.vz = dz / d * v;
      this.setState(ES.LEAP); return true;
    }
    if (this.state === ES.SEARCH) { this.setState(ES.CHASE); return true; }
    if (this.state === ES.DORMANT) this.setState(ES.RISE);
    else if (this.in('unaware')) this.setState(ES.CHASE);
    else return false;
    return true;
  }

  // Local presentation timers also run when multiplayer owns the enemy simulation.
  updateFeedback(dt) {
    this.tint = Math.max(0, this.tint - dt / CONFIG.fx.tintTime);
    this.crack = Math.max(0, this.crack - dt / CONFIG.fx.crackTime);
    this.recoil = Math.max(0, this.recoil - dt / CONFIG.fx.recoilTime);
  }

  // Where it is in its attack's marker clock: the phase name, hit and seconds into that phase (null when not attacking).
  markerClock() {
    const a = this.attack;
    if (!a || !a.markers || !this.in('attacking')) return null;
    const h = a.hits[this.hitIndex], t = this.stateTime;
    if (this.state === ES.WINDUP) return { a, at: 'windup', hit: this.hitIndex, t };
    if (this.state === ES.ACTIVE) return t < h.active ? { a, at: 'active', hit: this.hitIndex, t } : { a, at: 'follow', hit: this.hitIndex, t: t - h.active };
    if (this.state === ES.RECOVER) return { a, at: 'recovery', hit: a.hits.length - 1, t };
    return null;
  }
  // Attack markers (`sound`, `shake`) crossed this step, as the player's attacks announce theirs (js/attack-anim.js):
  // the Bell Warden's tolls and the Toll Wisp's chime pace their roll-only moves. Glints are drawn, not announced.
  // `markerSeen`: the clock already announced up to (reset by every state change), so an attack begun outside the
  // enemy's own step (an alert's pounce, a test) still sounds its opening marker, and none sounds twice.
  emitMarkers() {
    const now = this.markerClock(), was = this.markerSeen;
    this.markerSeen = now;
    if (!now) return;
    const same = was && was.a === now.a && was.at === now.at && was.hit === now.hit;
    const len = now.at === 'windup' ? now.a.hits[now.hit].startup : now.at === 'active' ? now.a.hits[now.hit].active
      : now.at === 'follow' ? now.a.hits[now.hit].follow || 0 : now.a.recovery;
    for (const m of now.a.markers) {
      if (m.event === 'glint' || (m.at || 'windup') !== now.at || (m.hit ?? 0) !== now.hit) continue;
      const T = len * (m.t ?? 0);
      if (T <= now.t && (!same || T > was.t)) events.emit('attackMarker', { actor: this, attack: now.a, marker: m });
    }
  }
  update(dt, player) {
    if (this.frozen > 0) {   // let go, it rests CONFIG.abilities.holdRest s before a hold can stop it again
      this.frozen = Math.max(0, this.frozen - dt); if (this.frozen === 0) this.holdRest = CONFIG.abilities.holdRest;
      this.kneel = Math.min(this.kneel, this.frozen);
      this.updateFeedback(dt); return;
    }
    if (this.holdRest > 0) this.holdRest = Math.max(0, this.holdRest - dt);
    if (this.sealed > 0) this.sealed = Math.max(0, this.sealed - dt);
    if (this.pinned > 0 && (this.blinkLeft > 0 || this.state === ES.RETREAT)) this.pinned = 0;   // a blink or a retreat breaks the pin
    if (this.pinned > 0) {   // pinned: it steps and swings, but where it stands (a lunge's step, a leap's travel, a shove: none), turning slower
      const x = this.x, z = this.z, yaw = this.yaw;
      this.step(dt, player);
      this.x = x; this.z = z; this.vx = this.vz = this.kx = this.kz = 0;
      this.yaw = yaw + angDiff(this.yaw, yaw) * CONFIG.abilities.ult.pinTurn;
      this.pinned = Math.max(0, this.pinned - dt); if (this.pinned === 0) this.holdRest = CONFIG.abilities.holdRest;
    } else this.step(dt, player);
    this.emitMarkers();
  }
  step(dt, player) {
    this.checkPhaseAt();
    const d = this.def, E = CONFIG.enemy;
    // A faster pace (CONFIG.pace) cuts recoveries short and, past a boss's base pace, quickens its wind-ups a little.
    // A boss dashed through recovers `recoverMul` times as long (CONFIG.bossMove): the opening the dash earned.
    // A ground area hit's wind-up keeps its own length at any pace (CONFIG.area: its tell is a promise).
    this.stateTime += this.state === ES.RECOVER ? dt * this.pace / this.recoverMul : this.state === ES.WINDUP ? dt * this.windupRate() : dt;
    this.updateFeedback(dt);
    if (this.stunBrace > 0) this.stunBrace -= dt;   // (pass 458) braced against a new stun (Enemy.stunned)
    if (d.lean) { const st = this.state, out = st === ES.CHASE || st === ES.WINDUP || st === ES.ACTIVE || ((st === ES.RECOVER || st === ES.HURT || st === ES.PARRIED || st === ES.STAGGER) && this.leanK > 0);
      this.leanK = clamp(this.leanK + (out ? dt : -dt) / CONFIG.player.ahead.ramp, 0, 1); }
    if (this.reelReach()) this.reelK = clamp((this.reelK || 0) + (this.state === ES.PARRIED && !this.panicking ? dt : -dt) / CONFIG.player.ahead.ramp, 0, 1);
    this.chainTime += dt; this.blockTime += dt; this.struckTime += dt; this.shotClock += dt;
    if (player) {   // how long the player it fights has stood still (the `still` reaction): slower than `stillPace` m/s, on its feet
      const moved = this.preyX === undefined ? Infinity : Math.hypot(player.x - this.preyX, player.z - this.preyZ);
      this.preyX = player.x; this.preyZ = player.z; this.prey = player;
      // it counts only while it is not attacking itself: standing to wait out a blow is not standing still for it
      this.preyStill = moved > CONFIG.ai.reactions.stillPace * dt || player.grounded === false ? 0 : this.in('attacking') ? this.preyStill : this.preyStill + dt;
    }
    if (this.rallyLeft > 0) this.rallyLeft = Math.max(0, this.rallyLeft - dt);
    if (this.rallyRest > 0) this.rallyRest -= dt;
    if (this.bashDue && this.blockTime > (d.guard?.bash?.gap ?? 0)) { this.bashDue = false; this.guardHits = 0; }   // the string stopped: the bash stays in
    if (this.state !== ES.WINDUP && this.state !== ES.ACTIVE) this.sinceStrike += dt;
    if (this.feintLeft > 0) this.feintLeft -= dt;
    if (d.beat) this.keepBeat(dt);
    const held = this.state === ES.EXECUTED;   // through a Finishing Blow (js/finisher.js)
    // Cracks never fade with time; crackTime is retained for presentation/snapshots.
    if (this.cracks > 0 && !held) this.crackTime += dt;
    // A def's `resonance` (pass 68): it fades once no blow has landed for `delay` s, and a Finishing Blow empties it.
    if (this.resonanceRest > 0) this.resonanceRest -= dt;
    // Learned forms (pass 77): a Finishing Blow makes it forget everything it learned (a client's list is the server's).
    if (this.learned.length && held) this.learned.length = 0;
    if (d.resonance) this.resonance = held ? 0 : this.struckTime > d.resonance.delay ? Math.max(0, this.resonance - d.resonance.decay * dt) : this.resonance;
    // A def's `mend` (pass 75, Aldric): a Finishing Blow seals his open wounds; once the one who opened a wound has
    // landed no blow for `delay` s the Ember closes it again, `rate` of his bar a second in all. Each attacker's wound is
    // its own, so in co-op the one who stops pressing loses theirs while the others keep theirs open.
    const Mn = d.mend;
    if (Mn && this.mendPool > 0 && this.wounds.some(w => w.pool > 0)) {   // a client's pool comes from the server's snapshot
      if (held) this.clearWounds();
      else if (this.alive()) {
        let budget = Mn.rate * d.hp * dt, sum = 0;
        for (const w of this.wounds) {
          w.since += dt;
          if (w.pool > 0 && w.since > Mn.delay && budget > 0) { const h = Math.min(w.pool, budget, d.hp - this.hp); this.hp += h; w.pool -= h; budget -= h; }
          sum += w.pool;
        }
        this.mendPool = sum;
      }
    }
    if (held) { this.vx = this.vz = this.kx = this.kz = 0; return; }   // held in stopped time (js/finisher.js)
    if (this.training) { this.updateTraining(dt); return; }
    if (this.state === ES.GONE) return;
    if (this.state === ES.RETREAT) { this.updateRetreat(player); return; }   // scripted flight: no physics
    tickPoise(this, dt, E.poiseResetTime, d.poise);
    // (pass 387) a riot's prey is a foe's body, wider than a player's: measured to where a player's would stand (js/riot.js)
    const dx = player.x - this.x, dz = player.z - this.z, dist = Math.max(1e-6, Math.hypot(dx, dz) - (this.riotPrey === player ? late.riot.pad(player) : 0));
    this.playerDist = dist;
    this.huntTime = Math.max(0, (this.huntTime || 0) - dt);   // v7.0: woken into its own zone's fight (wakeZones): leashes wait
    const hunting = this.huntTime > 0 || this.paradeS !== undefined;   // (pass 440) a parader on its march: no leash to its spawn
    const toPlayer = Math.atan2(dx, dz);
    this.playerRel = angDiff(toPlayer, this.yaw);   // where the player stands round it (rad, + at its left)
    const playerAlive = player.alive();
    // Unaware, it sees only in a cone ahead (CONFIG.vision); fighting or searching, all round.
    const V = CONFIG.vision, inCone = late.Game.level?.fullTracking || this.wide || !this.in('narrowSight') || dist < V.near || Math.abs(angDiff(toPlayer, this.yaw)) <= V.cone;
    const inArena = !this.arena || inArea(this.arena, player.x, player.z);   // e.g. the Bell Warden: the bonfire before its arena is safe
    const sees = playerAlive && inArena && dist < trackingRange(this.notice) && inCone && !gateBetween(this, player);
    // Its leash is measured from home to the player, so chasing toward the line never flickers.
    const playerFromHome = Math.hypot(player.x - this.home.x, player.z - this.home.z);
    // Too far above or below to fight (a walkway, a drop): it notices but won't come for the player.
    const reach = this.reachable = Math.abs(player.y - this.y) <= CONFIG.height.reach;
    // An archer takes aim at a player it can't walk to. Never one past its leash: it would give up at once and flicker.
    const engage = sees && (reach || this.ranged) && dist <= this.leash;
    let tx = 0, tz = 0;
    // A boss sees its player's dash start and takes its distance again (CONFIG.bossMove.respace).
    if (this.prisms.length) {   // floating prisms age out cleanly if left unused
      const life = CONFIG.prisms.life;
      for (let i = this.prisms.length - 1; i >= 0; i--) {
        this.prisms[i].age += dt;
        if (this.prisms[i].age >= life && !(this.state === ES.WINDUP && this.attack?.hits[this.hitIndex]?.prismFire)) this.prisms.splice(i, 1);
      }
    }
    if (this.isBoss()) {
      const dashing = playerAlive && player.state === PS.ROLL;
      if (dashing && !this.sawDash) this.respace = CONFIG.bossMove.respace.time;
      this.sawDash = dashing; this.respace = Math.max(0, this.respace - dt);
    }

    // (pass 374) a hiding foe (`moves.hide`) stays still and hidden until the player comes near (js/foe-moves.js)
    // (review) only a player it could fight brings it out: on its level, in its arena, no wall between
    const hid = this.hiding && FoeMoves.keepHidden(this, dist <= this.def.moves.hide.near && playerAlive && reach && inArena && !gateBetween(this, player));
    // (pass 440) a parader on its march (js/parade.js): along its route unless the player is on it; no leash, no search
    const march = !hid && this.zone !== null && typeof late.parade !== 'undefined' && (this.state === ES.CHASE || this.state === ES.SEARCH || this.state === ES.RETURN || this.state === ES.IDLE)
      ? late.parade.order(this, typeof late.Game !== 'undefined' ? late.Game : null, player, dist, dt) : null;
    if (march) {
      if (this.state !== ES.CHASE && this.alive()) { this.stepIn = false; this.setState(ES.CHASE); }
      [tx, tz] = march.vel; this.yaw = turnToward(this.yaw, march.yaw, d.turnRate * dt);
    }
    switch (hid || march ? null : this.state) {
      case ES.IDLE:
        if (engage) this.setState(ES.CHASE);
        break;
      case ES.PATROL: {
        if (engage) { this.setState(ES.CHASE); break; }
        const goal = this.path[this.pathDir > 0 ? 1 : 0], gx = goal - this.x, gz = this.pathZ - this.z, gd = Math.hypot(gx, gz);
        if (gd < 0.3) this.pathDir *= -1;
        else {
          const sp = d.speed * E.patrolSpeedMul;
          tx = gx / gd * sp; tz = gz / gd * sp;
          this.yaw = turnToward(this.yaw, Math.atan2(gx, gz), d.turnRate * dt);
        }
        break;
      }
      case ES.LURK:   // hidden in an alcove (or perched) until the player passes close
        if (sees && dist <= this.leash && this.behavior === 'perch' && d.attacks.some(a => a.hits[0].leap)) {   // even down off its ledge   // a percher pounces with its leaping attack
          this.yaw = toPlayer; this.cooldown = 0; this.beginAttack(d.attacks.find(a => a.hits[0].leap)); break;
        }
        if (engage && this.drop) { this.wake(player); break; }   // a zone's ambusher springs onto its own spot
        if (engage) {
          this.yaw = toPlayer; this.vy = E.leapVelocity;
          this.vx = dx / dist * E.leapSpeed; this.vz = dz / dist * E.leapSpeed;
          this.setState(ES.LEAP);
        }
        break;
      case ES.LEAP:
        tx = this.vx; tz = this.vz;
        if ((this.stateTime >= E.leapTime || (this.pouncing && this.stateTime > 0.1)) && this.grounded) { this.cooldown = d.cooldown[0]; FoeMoves.landed(this); this.setState(ES.CHASE); }   // a pounce ends as it lands (pass 374)
        break;
      case ES.DORMANT:   // lying on the floor
        if (engage) this.setState(ES.RISE);
        break;
      case ES.RISE:
        if (this.stateTime >= FoeMoves.riseTime(this)) { this.cooldown = d.cooldown[0]; this.setState(ES.CHASE); }
        break;
      case ES.RETURN: {   // lost the player: walk back home, then resume the home behaviour
        if (d.moves && FoeMoves.stays(this)) { this.home.x = this.x; this.home.z = this.z; }   // (pass 374) a still one is home where it stands
        const hx = this.home.x - this.x, hz = this.home.z - this.z, hd = Math.hypot(hx, hz);
        // Back to the chase only well inside its leash (else it flickers in place, alerting every step).
        if (engage && playerFromHome <= this.homeLeash * CONFIG.ai.leashResume) { this.setState(ES.CHASE); break; }
        // (pass 457, note 5) never home past him: one he walks up to turns and fights a while, past its leash
        if (sees && reach && dist <= V.close && !this.arena) { this.huntTime = Math.max(this.huntTime, V.closeHunt); this.setState(ES.CHASE); break; }
        // (pass 407) No nearer home in E.returnGiveUp s (it walks straight: another floor or a wall between): set back home.
        if (this.stateTime <= dt || hd < this.homeBest - 0.3) { this.homeBest = hd; this.homeSince = this.stateTime; }
        const lost = this.stateTime - this.homeSince > E.returnGiveUp && !(this.pinned > 0);   // a pinned one has its place put back after its step
        // (pass 457, note 5: never "appearing out of nothing") set home only out of the player's sight range; near him, where
        // it stands becomes its post, so nobody sees it blink back
        const seen = lost && Math.hypot(player.x - this.x, player.z - this.z) < CONFIG.cull.enemyRange;
        if (seen) { this.home.x = this.x; this.home.z = this.z; this.home.y = this.y; }
        else if (lost) { this.x = this.px = this.home.x; this.z = this.pz = this.home.z; this.y = this.py = this.home.y; this.vx = this.vz = 0; }
        if (lost || hd < E.homeArrive) {   // home: the fight is over, its guard whole again (js/finisher.js)
          this.yaw = this.home.yaw; this.setState(this.home.state); FoeMoves.home(this);
          this.posture = 0;
          if (this.cracks > 0) { this.cracks = 0; events.emit('guardCrack', { enemy: this, cracks: 0 }); }
          break;
        }
        const sp = d.speed * E.returnSpeedMul;
        tx = hx / hd * sp; tz = hz / hd * sp;
        this.yaw = turnToward(this.yaw, Math.atan2(hx, hz), d.turnRate * dt);
        break;
      }
      case ES.SEARCH: {   // lost sight of the player: walk to where it was last seen, look round, then go home
        const S = CONFIG.ai.search;
        if (!playerAlive || (!hunting && playerFromHome > this.homeLeash) || this.stateTime > S.max) { this.setState(ES.RETURN); break; }
        if (!sightLost(this, player) && dist <= this.leash && (reach || this.ranged)) { this.setState(ES.CHASE); break; }
        const g = this.lastSeen || this.home, gx = g.x - this.x, gz = g.z - this.z, gd = Math.hypot(gx, gz);
        if (gd < S.arrive || this.searchLook > 0) {   // there: look about a while
          this.searchLook += dt;
          this.yaw += Math.sin(this.searchLook * S.lookRate) * d.turnRate * S.lookTurn * dt;
          if (this.searchLook > S.look) this.setState(ES.RETURN);
          break;
        }
        const sp = d.speed * (hunting ? 1 : S.speedMul);   // hunting in its own fight: at full pace, not a wary prowl
        tx = gx / gd * sp; tz = gz / gd * sp;
        this.yaw = turnToward(this.yaw, Math.atan2(gx, gz), d.turnRate * dt);
        break;
      }
      case ES.CHASE: {
        this.unreachable = reach || this.ranged ? 0 : this.unreachable + dt;
        if (!playerAlive || (!hunting && (dist > this.leash || playerFromHome > this.homeLeash)) || this.unreachable > CONFIG.height.giveUp) {
          this.unreachable = 0; this.stepIn = false; this.setState(ES.RETURN); break;
        }
        if (sightLost(this, player)) { this.stepIn = false; this.searchLook = 0; this.setState(ES.SEARCH); break; }
        this.lastSeen = { x: player.x, z: player.z };
        if (this.rank !== null && typeof late.drill !== 'undefined') {   // (pass 431) in its rank: its place in the line, the call's volley (js/drill.js)
          const o = late.drill.order(this, typeof late.Game !== 'undefined' ? late.Game : null, player, dist, dt);
          if (o && o.attack) { this.yaw = toPlayer; this.beginAttack(o.attack); break; }
          if (o) { [tx, tz] = o.vel; break; }
        }
        this.yaw = turnToward(this.yaw, toPlayer, d.turnRate * this.moveRate() * (this.respace > 0 ? CONFIG.bossMove.respace.turn : 1) * dt);
        this.cooldown -= dt * late.crowd.cooldownRate(this) * this.pace * this.rest * (this.rallyLeft > 0 ? this.rallyRate : 1) * (this.riotPrey === player ? CONFIG.riot.pace : 1);   // slower while other enemies are mid-attack; quicker rallied; (pass 387) quicker on a riot's prey
        if (!reach) {   // too far above or below: an archer shoots from where it stands, the rest go to the brink and wait
          this.cued = null;   // a kin's cue goes stale
          const shot = this.ranged && this.chooseAttack(dist, toPlayer, dt, true);
          if (shot) this.beginAttack(shot);
          else if (!this.ranged) { tx = dx / dist * d.speed; tz = dz / dist * d.speed; }
          break;
        }
        if (this.opener) { const o = this.opener; this.opener = null; this.yaw = toPlayer; this.beginAttack(o); break; }   // a mid-bar phase's first move
        { const b = this.breakOff(dist); if (b) { this.yaw = toPlayer; this.beginAttack(b); break; } }   // mashed: it breaks off (CONFIG.enemy.mash)
        if (!this.cued) { const p = this.punish(player, dist, toPlayer); if (p) { this.yaw = toPlayer; this.beginAttack(p); break; } }   // the player's recovery (CONFIG.enemy.punish)
        if (this.cued && (this.cued.left -= dt) <= 0) {   // a kin's `cue`: her answering move, if the player is still in its range
          const a = this.def.attacks.find(x => x.id === this.cued.attack); this.cued = null;
          if (a && dist >= (a.minRange || 0) && dist <= a.range) { this.beginAttack(a); break; }
        }
        if (d.flee && this.flees(dist, dt)) { [tx, tz] = this.fleeVelocity(player, dist, dt); break; }   // (S4) it runs off along the roof
        const a = !this.cued && (this.react(player, dist, toPlayer, dt) || this.chooseAttack(dist, toPlayer, dt));   // a cued one waits for her cue
        if (a) { this.beginAttack(a); break; }
        const T = late.crowd.rules(), waits = T && late.crowd.takesTurns(this) && !this.ranged && !this.turnNext;   // the turns (js/crowd.js): not its turn, it holds off
        if (T && this.turnNext) {   // its turn: it steps in to strike, or lets the turn pass if it can't take it in `hold` s
          if ((this.turnWait += dt) > T.hold) { this.turnSkip = true; this.turnWait = 0; }
          else if (!this.stepIn && this.cooldown <= 0) { this.stepIn = true; this.stepInNearest = dist; this.strikeFrom = this.attackReach.short; }
        } else this.turnWait = 0;
        if (waits) {   // waiting its turn: circling at its distance, now and then a feint in (CONFIG.turns.feint)
          this.stepIn = false;
          if (this.feintLeft <= 0 && !this.reserve && this.cooldown <= 0 && Math.random() < T.feint.chance * dt) this.feintLeft = T.feint.time;
        } else if (this.stepIn) {   // stepping in: back to holding at its longer range once the player gets well away
          this.stepInNearest = Math.min(this.stepInNearest, dist);
          if (dist > Math.max(this.stepInNearest, this.attackReach.short) + CONFIG.ai.stepOut) this.stepIn = false;
        } else if (this.cooldown <= 0 && dist <= this.attackReach.close + CONFIG.ai.commitReach) {
          this.stepIn = true; this.stepInNearest = dist; this.strikeFrom = this.attackReach.close;   // the player came just short of its close reach: commit
        } else if (this.cooldown <= 0 && dist <= this.holdReach() && Math.random() < (d.approach ?? CONFIG.ai.approach) * (this.isBoss() ? CONFIG.bossMove.close.approach * this.moveRate() : 1) * dt) {
          this.stepIn = true; this.stepInNearest = dist; this.strikeFrom = this.attackReach.short;   // holding, ready to strike: now and then it steps in
        }
        [tx, tz] = this.holdVelocity(player, dist, dt);
        if (d.moves) [tx, tz] = FoeMoves.chase(this, player, dist, dt, tx, tz);   // (pass 374) its approach, pounce, flank, pack (js/foe-moves.js)
        break;
      }
      case ES.WINDUP: {
        const a = this.attack, hit = a.hits[this.hitIndex];
        if (hit.bolt) this.noteBolt(player);
        if (hit.prismFire) this.notePrismAim(player);
        // Tracking attacks keep turning for the whole wind-up; others stop part way, so a late dodge works.
        // Delayed attack: at `hold.at` of the wind-up it may freeze, clearly still, for a while before carrying on.
        if (hit.hold && this.holdLeft === null && this.stateTime >= hit.startup * hit.hold.at)
          this.holdLeft = Math.random() < hit.hold.chance ? rand(hit.hold.time[0], hit.hold.time[1]) : 0;
        if (this.holdLeft > 0) { this.holdLeft -= dt; this.stateTime = Math.min(this.stateTime, hit.startup * hit.hold.at); }
        if (this.isTracking()) this.yaw = turnToward(this.yaw, toPlayer, ((a.tracking && a.tracking.rate) || a.track || d.trackRate) * (hit.leap ? 1 : this.moveRate()) * dt);   // a leap as it was (Aleix)
        // A hit's `step` (v5.4, a rampage): from `from` of its wind-up (not while held) it closes in at `speed` m/s
        // (stopping once the strike would reach) and drifts `side` m/s sideways (+ to its left): a stride into each cut.
        if (hit.step && this.stateTime >= hit.startup * hit.step.from && !(this.holdLeft > 0)) {
          const S = hit.step, fwd = dist > a.box.fwd + a.box.d * 0.25 + player.radius ? S.speed : 0;
          tx = Math.sin(this.yaw) * fwd + Math.cos(this.yaw) * S.side; tz = Math.cos(this.yaw) * fwd - Math.sin(this.yaw) * S.side;
        }
        // A hit's `abort` (v5.3): at `at` of the wind-up, a player who backed beyond `beyond` m turns it into `into`.
        if (hit.abort && this.stateTime >= hit.startup * hit.abort.at && !(this.holdLeft > 0) && dist > hit.abort.beyond) {
          this.beginAttack(this.attackById(hit.abort.into)); break;
        }
        // Gap closer: rush forward late in the wind-up, stopping once the strike would reach.
        if (a.dash && this.hitIndex === 0 && this.stateTime >= hit.startup * a.dash.from && dist > a.box.fwd + a.box.d * 0.25 + player.radius) {
          tx = this.vx = Math.sin(this.yaw) * a.dash.speed; tz = this.vz = Math.cos(this.yaw) * a.dash.speed;   // full speed at once
        }
        if (a.trample && this.hitIndex === 0 && this.stateTime >= hit.startup * a.dash.from) this.trampleKin();   // (S4) through its own crew
        // Leaping strike (a hit's `leap`): at `from` of the wind-up (after its aim has locked) it jumps along its facing
        // toward where the player stands then (at most `max` m, stopping `short` m short), landing as the strike opens.
        if (hit.leap && !this.leaping && this.leapHit !== this.hitIndex && this.stateTime >= hit.startup * hit.leap.from) this.launchLeap(hit, dist);
        if (this.leaping && this.grounded && this.vy <= 0 && this.stateTime > hit.startup * hit.leap.from + 0.1) { this.leaping = false; this.vx = this.vz = 0; }   // landed early
        if (this.leaping) { tx = this.vx; tz = this.vz; }
        // A hit's `blink` (v5.7, a teleport): at `from` of its wind-up it vanishes and rushes, unseen and untouchable,
        // in `time` s to `dist` m in front of the player (or `back` m away from them), facing them as it reappears.
        // A fast move, not a jump cut, so walls and ledges stop it like any step (integrateBody).
        if (hit.blink && this.blinkHit !== this.hitIndex && this.stateTime >= hit.startup * hit.blink.from) {
          const B = hit.blink, T = B.time ?? CONFIG.bossPowers.holy.blinkTime, far = B.back ? -B.back : Math.max(0, dist - B.dist);
          this.yaw = toPlayer; this.blinkHit = this.hitIndex; this.blinkLeft = T;
          this.vx = Math.sin(toPlayer) * far / T; this.vz = Math.cos(toPlayer) * far / T;
          events.emit('enemyBlink', { enemy: this, out: true });
        }
        if (this.blinkLeft > 0) {
          tx = this.vx; tz = this.vz; this.blinkLeft -= dt;
          if (this.blinkLeft <= 0) { this.blinkLeft = 0; this.vx = this.vz = 0; this.yaw = toPlayer; events.emit('enemyBlink', { enemy: this, out: false }); }
        }
        // A hit's `burrow` (pass 50, the Kindling Tree): from `from` of its wind-up it is under the floor and cannot be
        // touched; the heave of its root runs through the floor after the player at `speed` m/s, turning at most `turn`
        // rad/s, until `lock` of the wind-up. There it holds still while the floor swells over it (step off it), and it
        // rises as the hit strikes. A walk under the floor like any step, so walls and ledges stop it (integrateBody).
        if (hit.burrow && this.stateTime >= hit.startup * hit.burrow.from) {
          const B = hit.burrow;
          if (this.burrowHit !== this.hitIndex) { this.burrowHit = this.hitIndex; this.burrowYaw = toPlayer; }
          // Its own pace at once, and dead still once it stops: no run-up and no slide (the tell is where it stopped).
          // It stops `near` m short of the player's body, so it rises beside them (the ring still takes them), never in them.
          const sp = this.stateTime < hit.startup * B.lock && dist > this.radius + player.radius + CONFIG.burrow.near ? B.speed : 0;
          if (sp) this.burrowYaw = turnToward(this.burrowYaw, toPlayer, B.turn * dt);
          tx = this.vx = Math.sin(this.burrowYaw) * sp; tz = this.vz = Math.cos(this.burrowYaw) * sp;
          // (pass 149) under the floor nothing shows its facing: it rises facing the player, so a blow after the rise
          // (the Kindling Tree's boughs) is aimed at them and not where it faced as it went under.
          this.yaw = toPlayer;
        }
        if (this.stateTime >= hit.startup) this.strike(player);
        break;
      }
      case ES.ACTIVE: {   // the strike, then (hitbox closed) its follow-through
        if (this.isTracking()) this.yaw = turnToward(this.yaw, toPlayer, this.attack.track * this.moveRate() * dt);
        const striking = this.stateTime < this.attack.hits[this.hitIndex].active;
        if (!striking) this.hitbox = null;
        // A ground area hit stays where its mark lay (CONFIG.area): no lunge under it.
        if (striking && !this.attack.hits[this.hitIndex].echo && !areaHit(this.attack, this.hitIndex)) { tx = Math.sin(this.yaw) * this.attack.lunge; tz = Math.cos(this.yaw) * this.attack.lunge; }
        if (striking && this.attack.trample) this.trampleKin();
        this.endStrikeWhenDone();
        break;
      }
      case ES.RECOVER: {
        // Mashed through its recovery (CONFIG.enemy.mash): past `recoverCut` of it, it breaks off at once.
        const b = playerAlive && this.recoverMul === 1 && this.stateTime >= this.attack.recovery * E.mash.recoverCut && this.breakOff(dist);   // dashed through: no break-off
        if (b) { this.learn(); this.yaw = toPlayer; this.beginAttack(b); break; }
        if (this.stateTime >= this.attack.recovery) {   // attack over: cool down
          this.learn();
          this.cooldown = rand(d.cooldown[0], d.cooldown[1]); this.setState(ES.CHASE); this.regroup(dist);
        }
        break;
      }
      case ES.HURT:
        if (this.stateTime >= (this.flinchFor || d.flinchTime)) { this.cooldown = Math.max(this.cooldown, d.cooldown[0]); this.setState(ES.CHASE); this.regroup(dist); }
        break;
      case ES.STAGGER:
        if (this.riseDue || this.stateTime >= (this.downFor || this.stunFor || d.staggerTime)) {
          this.riseDue = false;
          if (this.mending) { this.mending = false; this.hp = Math.max(1, Math.round(d.hp * this.rise.hp)); events.emit('foeRose', { enemy: this }); }   // (pass 436) up again, mended
          this.poise = d.poise; this.cooldown = d.cooldown[0]; this.setState(ES.CHASE);
        }
        break;
      case ES.PARRIED:
        if (this.panicking && this.stateTime >= d.panic.after) { [tx, tz] = this.panicRun(player, dt); if (!this.alive()) break; }
        if (this.stateTime >= (this.parriedFor ?? d.parriedTime)) { this.poise = d.poise; this.cooldown = d.cooldown[0]; this.setState(ES.CHASE); }
        break;
      case ES.PHASE: {   // between two health bars: kneels, rises, the new bar fills; nothing it does can hurt
        const T = d.transition || CONFIG.enemy.transition;
        const top = d.hp * (d.fill ?? 1);   // a phase's `fill` (v5.9, Malenia): the new bar refills only to that fraction
        this.hp = top * clamp((this.stateTime - T * 0.35) / (T * 0.5), 0, 1);
        this.yaw = turnToward(this.yaw, toPlayer, d.turnRate * 0.25 * dt);
        if (this.stateTime >= T) {
          this.hp = top; this.cooldown = d.cooldown[0]; this.setState(ES.CHASE);
          if (d.opener) this.opener = d.attacks.find(a => a.id === d.opener) || null;   // a refilled phase may open with a move too
        }
        break;
      }
      case ES.DEAD: break;
    }

    if (d.moves && (this.state === ES.CHASE || this.state === ES.SEARCH) && FoeMoves.stays(this)) tx = tz = 0;   // (pass 374) `still`: never a step
    if (this.state === ES.CHASE) [tx, tz] = steerAroundProps(this, tx, tz, dist);
    else if (this.state === ES.RETURN) [tx, tz] = steerAroundProps(this, tx, tz, Math.hypot(this.home.x - this.x, this.home.z - this.z));
    else if (this.state === ES.SEARCH && this.lastSeen) [tx, tz] = steerAroundProps(this, tx, tz, Math.hypot(this.lastSeen.x - this.x, this.lastSeen.z - this.z));
    approachVel(this, tx, tz, E.accel * (this.state === ES.CHASE ? this.moveRate() : 1) * dt);   // a boss gets going at its pace too (CONFIG.bossMove)
    integrateBody(this, dt, E.knockFriction, true);   // never walks off an edge; knockback can still push it over
    if (d.tether) this.keepTether(d.tether);
    this.checkFall();
    this.walkPhase += Math.hypot(this.vx, this.vz) * dt * 2.6 / d.scale;
  }
  // A phase's `tether` (pass 42, the Ringer): it cannot go more than that many m from its home (where it was placed),
  // whatever moves it (steps, lunges, leaps, knockback); pressed against the edge it slides along it.
  keepTether(r) {
    const dx = this.x - this.home.x, dz = this.z - this.home.z, d = Math.hypot(dx, dz);
    if (d <= r) return;
    const nx = dx / d, nz = dz / d, out = this.vx * nx + this.vz * nz;
    this.x = this.home.x + nx * r; this.z = this.home.z + nz * r;
    if (out > 0) { this.vx -= out * nx; this.vz -= out * nz; }
  }
  // Still turning to follow the player (the F7 debug colours show it). With `tracking`, only until its commit point
  // in each wind-up, then locked: the strike goes where it was aimed. Legacy: the early wind-up, or all of a `track` attack.
  isTracking() {
    const a = this.attack;
    if (!a || (this.state !== ES.WINDUP && this.state !== ES.ACTIVE)) return false;
    if (a.hits[this.hitIndex].echo) return false;   // the gilt cuts where it hangs: he does not turn
    if (a.hits[this.hitIndex].still) return false;   // pass 50: a blow that falls where the last one was aimed (a mark that burns)
    if (a.tracking) return this.state === ES.WINDUP && this.stateTime < a.hits[this.hitIndex].startup * a.tracking.commit;
    if (a.track) return true;
    return this.state === ES.WINDUP && this.stateTime < a.hits[this.hitIndex].startup * CONFIG.enemy.windupTrack;
  }
  // A leaping strike leaves the ground: the speed that covers the distance in the rest of the wind-up, and the upward
  // speed that brings it down just as the strike opens.
  launchLeap(hit, dist) {
    const L = hit.leap, T = Math.max(0.2, hit.startup * (1 - L.from)), far = L.back ? -L.back : clamp(dist - (L.short || 0), 0, L.max);   // `back`: a leap away (m)
    this.vx = Math.sin(this.yaw) * far / T; this.vz = Math.cos(this.yaw) * far / T; this.vy = CONFIG.gravity * T / 2;
    this.leaping = true; this.leapHit = this.hitIndex;
    events.emit('bossLeap', { enemy: this, time: T });
  }
  // The retreat (`boss.retreat`): kneels for `kneel` s, leaps in an arc onto `to` [x, y, z] (`hop` s), stands there
  // `wait` s facing the player, then leaps on to `out` (`fly` s) and is gone. Positions are set outright, like a cutscene
  // the player keeps control through; it cannot be hit.
  updateRetreat(player) {
    const R = this.boss.retreat, t = this.stateTime, F = this.retreatFrom, top = { x: R.to[0], y: R.to[1], z: R.to[2] };
    const arc = (a, b, k, h) => {
      const e = ease(k);
      this.x = lerp(a.x, b.x, e); this.z = lerp(a.z, b.z, e); this.y = lerp(a.y, b.y, k) + h * 4 * k * (1 - k);
      if (Math.hypot(b.x - a.x, b.z - a.z) > 0.1) this.yaw = turnToward(this.yaw, Math.atan2(b.x - a.x, b.z - a.z), 0.3);
    };
    this.vx = this.vy = this.vz = this.kx = this.kz = 0; this.hitbox = null;
    const hop = this.retreatHop, t1 = R.kneel, t2 = t1 + hop, t3 = t2 + R.wait, t4 = t3 + R.fly;
    if (t < t1) return;
    if (t < t2) { arc(F, top, (t - t1) / hop, R.height + hop * 2); this.grounded = false; return; }
    if (t < t3) { this.x = top.x; this.y = top.y; this.z = top.z; this.grounded = true; this.yaw = turnToward(this.yaw, Math.atan2(player.x - this.x, player.z - this.z), 0.08); return; }
    if (t < t4) { arc(top, { x: R.out[0], y: R.out[1], z: R.out[2] }, (t - t3) / R.fly, R.height * 0.6); this.grounded = false; return; }
    this.rewarded = true;   // gone, not killed: no death to announce
    this.setState(ES.GONE);
    events.emit('bossGone', { enemy: this });
  }
  // Health lost to a blow, a fall or a fire. A def's `onlyFinisher` (pass 279, level 0's sparring partner: Aleix's note 17,
  // the Finishing Blow practised once) holds at 1 hp: only the Finishing Blow (js/finisher.js) empties the bar.
  loseHp(n) { this.hp = Math.max(this.def.onlyFinisher ? Math.min(this.hp, 1) : 0, this.hp - n); }
  die() { this.hitbox = null; this.seams.length = 0; this.erupting = null; this.prisms.length = 0; this.prismBeams = null; this.fires.length = 0; this.setState(ES.DEAD); }
  // After moving: death in a pit, or damage from a hard landing (same rule as the player).
  checkFall() {
    if (!this.alive()) return;
    if (this.inPit) { this.hp = 0; this.die(); events.emit('fell', { body: this }); return; }
    const leapt = (this.state === ES.LEAP && (this.drop || this.pouncing)) || (this.attack && this.in('attacking') && this.attack.hits.some(h => h.leap));   // a leap (an ambusher's too) lands on purpose
    const dmg = this.fallHeight > 0 && !leapt ? fallDamage(this.fallHeight) : 0;
    if (dmg <= 0) return;
    this.loseHp(dmg); this.tint = 1;
    events.emit('fallDamage', { body: this, height: this.fallHeight, damage: Math.min(dmg, this.def.hp) });
    if (this.hp <= 0) this.die();
  }
  // Back in the fight after an attack or a flinch with the player within its hold reach: keep its distance with chance
  // `kite` (CONFIG.ai), else step in to its shortest reach, so a ranged enemy or a boss doesn't always back away.
  regroup(dist) {
    if (dist > this.holdReach() || dist <= this.attackReach.short || Math.random() < (this.def.kite ?? CONFIG.ai.kite)) return;
    this.stepIn = true; this.stepInNearest = dist; this.strikeFrom = this.attackReach.short;
  }
  // The reach it holds at: its longest attack's, but never more than `holdMax` (an archer stays in the fight).
  holdReach() { return Math.min(this.attackReach.long, CONFIG.ai.holdMax); }
  // How far from the player it waits: `holdInset` inside its hold reach, or inside its shortest while stepping in.
  // Waiting its turn (js/crowd.js, CONFIG.turns): `wait` m out at least (`reserve` m out of the fight), a feint `depth` m
  // closer; the turn's holder comes in to strike.
  holdDistance() {
    const d = (this.stepIn ? this.attackReach.short : this.holdReach()) - CONFIG.ai.holdInset, T = late.crowd.rules();
    if (!T || !late.crowd.takesTurns(this) || this.ranged || this.turnNext) return d;
    const out = Math.max(d, this.reserve ? T.reserve : T.wait);
    return this.feintLeft > 0 && !this.reserve ? out - T.feint.depth : out;
  }
  // Close in at full speed to its hold distance; once more than `holdBand` closer, back off (slower) all the way to
  // it; and circle toward its place around the player (`slot`), still facing the player. A boss with no place circles
  // anyway, one way then the other, and moves at its pace (CONFIG.bossMove). Returns the wanted velocity [x, z].
  holdVelocity(player, dist, dt = CONFIG.step) {
    const A = CONFIG.ai, want = this.holdDistance();
    const ground = this.holdsGround(dist);   // (pass 364) pressed: it stands, and answers with its blows and guard
    if (dist < want - A.holdBand && !ground) this.backingOff = true; else if (dist >= want || ground) this.backingOff = false;
    const a = Math.atan2(this.x - player.x, this.z - player.z);   // bearing from the player
    const rx = Math.sin(a), rz = Math.cos(a), ux = Math.cos(a), uz = -Math.sin(a);   // outward and around (+angle)
    const out = dist > want ? -Math.min(1, (dist - want) * 1.2) : this.backingOff ? clamp((want - dist) * 1.2, 0, 1) * A.holdSpeedMul : 0;
    let along = this.slot === null ? 0 : clamp(angDiff(this.slot, a) * dist * 0.6, -1, 1) * A.holdSpeedMul;
    const boss = this.isBoss(), M = CONFIG.bossMove;
    if (boss && !late.crowd.enemies.some(o => o !== this && o.slot !== null) && !this.stepIn && Math.abs(dist - want) < A.holdBand + 1) {   // a boss holding alone circles its player
      if ((this.circleLeft -= dt) <= 0) { this.circleDir = -this.circleDir; this.circleLeft = rand(M.circle.flip[0], M.circle.flip[1]); }
      along = this.circleDir * M.circle.speed;
    }
    // (pass 488) a waiting foe in a turn-taking group drifts round its place, so it reads as waiting, not as stuck.
    if (!boss && this.orbitsWhileWaiting(dist, want)) {
      if ((this.orbitLeft = (this.orbitLeft ?? 0) - dt) <= 0) { this.orbitDir = -(this.orbitDir || 1); this.orbitLeft = rand(A.orbit.flip[0], A.orbit.flip[1]); }
      along += (this.orbitDir || 1) * A.orbit.speed;
    }
    let vx = rx * out + ux * along, vz = rz * out + uz * along;
    if (!boss) { const [sx, sz] = this.spacingSteer(ux, uz); vx += sx; vz += sz; }
    const l = Math.hypot(vx, vz);
    if (l < 0.1) return [0, 0];   // in place: stand and watch
    // A boss: at its pace (moveRate), running in from afar, quicker while it takes its distance after a dash.
    const mul = !boss ? 1 : this.moveRate() * (dist > want + M.close.beyond ? M.close.mul : 1) * (this.respace > 0 ? M.respace.mul : 1);
    const sp = this.def.speed * mul / Math.max(1, l);
    return [vx * sp, vz * sp];
  }
  // Waiting its turn in a turn-taking group, holding its distance and place (CONFIG.ai.orbit): not a boss, not stepping in,
  // not backing off, not the turn's holder nor mid-attack. Story rules only (crowd.rules); Boss Rush keeps its balance.
  orbitsWhileWaiting(dist, want) {
    return this.slot !== null && !!late.crowd.rules() && late.crowd.takesTurns(this) && !this.ranged && !this.turnNext && !this.stepIn && !this.backingOff
      && !late.crowd.holding(this) && Math.abs(dist - want) <= CONFIG.ai.holdBand;
  }
  // Holding its ground (pass 364, Aleix's note 12: "they should push you back through attacks, danger, them parrying,
  // blocking, not by moving centimeters out"): a melee foe (not a boss, not a ranged foe keeping its distance) never backs
  // off while the player stands within its close reach + `CONFIG.ai.holdGround.margin` m. It stands there (circling to its
  // place at most), and the pressure is answered by its blows: the turn goes to it first (js/crowd.js), its guard, its
  // break-off when mashed, its punish. Its attacks' own dashes and leaps still move it, on their tells. A def's
  // `holdGround: false` opts out.
  holdsGround(dist) {
    const G = CONFIG.ai.holdGround;
    return !!G && !this.ranged && !this.isBoss() && this.def.holdGround !== false && dist <= this.attackReach.close + G.margin;
  }
  // Spacing in a group (pass 347, BACKLOG: foes pressed into each other in Corvel's fights of 2-3): every foe but a boss
  // keeps `CONFIG.ai.spacing.gap` m of space between its body and each other foe's while it holds, waits its turn or
  // steps in, more by what either carries before it (bodyAhead: a Brute's door swings sideways too); a def's
  // `spacing: { gap }` sets its own (the larger of the two counts), `spacing: false` opts out. Nearer, it steers away at up to `push`
  // of its speed, stronger the deeper in, and slides round the player (`slide`, along `ux, uz`) on the side away from
  // the other, so a group fans out round the player instead of queueing behind one another; the bodies' hard push
  // (js/combat.js separatePair) stays the floor. Returns a velocity in units of its speed [x, z].
  spacingSteer(ux, uz) {
    const S = CONFIG.ai.spacing, own = this.def.spacing;
    if (own === false || !S) return [0, 0];
    const gap = (own && own.gap) ?? S.gap, r = this.bodyRadius ?? this.radius;
    let sx = 0, sz = 0;
    for (const o of late.crowd.enemies) {
      if (o === this || !o.alive() || o.figure || o.asleep || o.state === ES.EXECUTED || Math.abs(o.y - this.y) > 1.5) continue;
      const og = o.def.spacing === false ? 0 : (o.def.spacing && o.def.spacing.gap) ?? S.gap, ahead = (this.bodyAhead() || 0) + (o.bodyAhead ? o.bodyAhead() || 0 : 0);
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), want = r + (o.bodyRadius ?? o.radius) + Math.max(gap, og) + ahead;
      if (d >= want) continue;
      const k = (want - d) / Math.max(0.5, Math.max(gap, og)), nx = d > 1e-4 ? dx / d : ux, nz = d > 1e-4 ? dz / d : uz, side = Math.sign(nx * ux + nz * uz) || 1;
      const f = Math.min(1.5, k); sx += (nx * S.push + ux * side * S.slide) * f; sz += (nz * S.push + uz * side * S.slide) * f;
    }
    return [sx, sz];
  }
  // No attack is chosen in advance. Once the cooldown is over and it faces the player (and the crowd's gap after
  // another enemy's start has passed), the attacks whose range window (`minRange`, default 0, to `range`) holds the
  // player's distance decide, every step:
  //   - a basic close attack in reach means it strikes now, picking among its close attacks in reach by their
  //     chances (stepping in, only once the player is within `strikeFrom`: from holding it gets all the way in, so
  //     its longest swing doesn't always win);
  //   - otherwise each one rolls its chance per second (attackChance, times the crowd's damping, which shots ignore): gap closers,
  //     shots, and a roll-only attack or shove that reaches on its own. The first success starts.
  // Returns the attack to start now, or null. `shotsOnly`: projectiles only.
  chooseAttack(dist, toPlayer, dt, shotsOnly = false) {
    if (this.cooldown > 0 || Math.abs(angDiff(toPlayer, this.yaw)) >= CONFIG.enemy.attackFacing || !late.crowd.mayStart(this)) return null;
    const inReach = this.def.attacks.filter(a => !a.when && !a.learned && !this.spent(a) && (!shotsOnly || a.projectile) && dist >= (a.minRange || 0) && dist <= a.range
      && (!a.hpBelow || this.hp <= this.def.hp * a.hpBelow) && late.crowd.allows(this, a));   // `hpBelow` (v5.9): only once its health is that low; the turns (js/crowd.js)   // `hpBelow` (v5.9): only once its health is that low
    const close = inReach.filter(isClose);
    const chance = this.grouped ? groupedChance : attackChance;
    if (close.some(strikesAtOnce) && !(this.stepIn && dist > this.strikeFrom)) return pickByChance(close, chance);
    const mul = late.crowd.chanceMul(this);
    for (const a of inReach) if (!strikesAtOnce(a) && Math.random() < chance(a) * (a.projectile ? 1 : mul) * dt) return a;
    return null;
  }
  // Reactions (`when`, v5.3): an attack whose situation holds and whose range window holds the player rolls its chance
  // per second, cooldown and facing aside (a tail swipe at someone behind, a dagger at someone drinking). Null if none.
  react(player, dist, toPlayer, dt) {
    if (!late.crowd.mayStart(this)) return null;
    const rel = angDiff(toPlayer, this.yaw);
    for (const a of this.def.attacks) if (a.when && !a.learned && !this.spent(a) && dist >= (a.minRange || 0) && dist <= a.range && REACTIONS[a.when](this, player, rel, a)
      && late.crowd.allows(this, a) && Math.random() < attackChance(a) * dt) return a;
    return null;
  }
  // `noRepeat` (v7.20): after that many of the same move in a row, it must pick another.
  // (pass 387) not against a riot's prey (js/riot.js): a foe's body doesn't step off to let it vary, so it would stand stuck
  // (pass 402) an attack whose bell is cut off (`backBells`) is spent for good; with one plain attack left, `noRepeat` lets it repeat
  spent(a) {
    if (this.cut.length && this.cut.includes(a.id)) return true;
    // (pass 402) a `mimic` answer gives back whatever was fed it, the same string twice included
    return !!this.def.noRepeat && a.id === this.lastMove && this.moveRun >= this.def.noRepeat && !this.riotPrey && !(this.cut.length && this.plainLeft <= 1) && a.when !== 'mimic';
  }
  beginAttack(attack) {
    const base = attack;   // an attack it has learned comes as its learned form (`learns`), counted as the attack it learned
    if (attack.learns && this.learned.includes(attack.id)) attack = this.attackById(attack.learns);
    if (attack.cue) this.cueKin(attack.cue);
    this.moveRun = base.id === this.lastMove ? (this.moveRun || 0) + 1 : 1; this.lastMove = base.id; this.landed = false; this.dashedThrough = false; this.recoverMul = 1;
    this.attack = attack; this.hitIndex = 0; this.stepIn = false; this.holdLeft = null; this.holdH = this.holdC = 0; this.leapHit = -1; this.blinkHit = -1; this.burrowHit = -1; this.setState(ES.WINDUP);
    this.attackNo++;
    if (this.sealed > 0 && this.sealBy) { this.sealed = 0; this.sealNo = this.attackNo; }   // Binding Seal: this one is spent on nothing
    this.preyStill = 0;   // pass 439: any blow it starts answers your standing; it must see you stand still again
    if (attack.when === 'braced') { this.bashDue = false; this.guardHits = 0; }
    if (attack.when === 'mimic') { events.emit('foeMimic', { enemy: this, attack, string: this.fed }); this.fed = null; }   // pass 402: given back once
    if (attack.when === 'rally') this.rallyRest = this.def.rally.every;
    if (attack.when === 'resonant') { this.resonance = 0; this.resonanceRest = this.def.resonance ? this.def.resonance.rest || 0 : 0; }   // the answer gives the ringing back
    late.crowd.started(this);
    events.emit('attackStart', { enemy: this, attack: this.attack });
    if (this.attack.rollOnly) events.emit('perilous', { enemy: this, attack: this.attack });
  }
  // A cue (`cue: { attack, delay, chance, near }`, v7.62.0, a pair of bosses): as this attack starts, each other living
  // member of its group that is chasing within `near` m of its own target and has that attack in its current phase may
  // (`chance`) answer with it `delay` s later, cooldown and the crowd's gap aside: two bodies, one fight. The answer is
  // dropped if she leaves the chase first (any other move, a flinch), or if the player is out of its range by then.
  cueKin(c) {
    for (const k of this.kin || []) {
      if (k === this || !k.alive() || k.state !== ES.CHASE || k.cued || !(k.playerDist <= c.near) || !k.def.attacks.some(a => a.id === c.attack)) continue;
      if (Math.random() < c.chance) k.cued = { attack: c.attack, left: c.delay };
    }
  }
  // The strike timeline shared by all enemies: windup -> active (per hit) -> recover. A bow looses a bolt
  // at the target instead of opening a hitbox.
  strike(target) {
    if (this.sealNo === this.attackNo) { this.sealedStrike(); return; }
    // A hit may bring its own `box` (with `ring`: an expanding ring round the owner) and its own `impact`.
    const hit = this.attack.hits[this.hitIndex], box = hit.box || this.attack.box, impact = hit.impact || this.attack.impact;
    if (this.attack.projectile && target) {
      this.hitbox = null; late.projectiles.fire(this, this.attack, target);
      this.shotClock = -Math.hypot(target.x - this.x, target.z - this.z) / this.attack.projectile.speed;   // its shot in flight (CONFIG.turns.archerGap counts from its arrival)
    }
    else this.hitbox = hit.rally ? null : this.makeHitbox();
    if (hit.rally) this.rallyCrew();
    if (this.leaping) { this.vx = this.vz = 0; }
    this.setState(ES.ACTIVE);
    events.emit('attackPhase', { actor: this, attack: this.attack, phase: PHASE.ACTIVE, hitIndex: this.hitIndex });   // the swing sound
    // A blow that strikes the ground: a ring, a crack and a jolt where it lands, as the drawn blade meets the floor
    // (`impact.at`: that share of the hit's active; pass 116: the floor burst no longer erupts while the bill is still up).
    this.impactDue = impact ? (impact.at || 0) * hit.active : null;
    // where the hitbox is centred as it opens (the fallback if it has closed by the time the blade lands)
    if (impact) this.impactAt = this.hitbox ? this.hitbox.center() : { x: this.x + Math.sin(this.yaw) * box.fwd, z: this.z + Math.cos(this.yaw) * box.fwd };
    this.landImpact();
  }
  // A sealed attack's strike (Binding Seal): its moment comes, but no hitbox, bolt, mark or impact, for every hit. The first
  // tells the seal burning out (`sputter`), drawn and heard by everyone (the server sends it on).
  sealedStrike() {
    this.hitbox = null; this.impactDue = null;
    if (this.leaping) { this.vx = this.vz = 0; }
    this.setState(ES.ACTIVE);
    if (this.hitIndex === 0 && this.sealBy) {
      const S = this.sealBy;
      events.emit('abilityPower', { power: S.power, then: 'seal', holder: S.holder, body: null, enemy: this, x: this.x, y: this.y, z: this.z, v: S.v, sputter: true });
    }
  }
  landImpact() {
    if (this.impactDue == null || this.state !== ES.ACTIVE || this.stateTime < this.impactDue - 1e-9) return;
    const hit = this.attack.hits[this.hitIndex], impact = hit.impact || this.attack.impact;
    this.impactDue = null;
    const c = this.hitbox ? this.hitbox.center() : this.impactAt;
    events.emit('impact', { x: c.x, y: this.y, z: c.z, fx: impact, enemy: this });
  }
  // The current hit's hitbox (a hit's own `box` and `damage`, v5.9), as its strike opens: here, and on a client for the
  // server's enemies (js/multiplayer.js). Notes where it stands first (`noteCut`).
  // A hit's `echo` (pass 44, the Regent Hollis): the gilt his blade left in the air cuts again. Its box is placed where he
  // stood and faced as hit `echo.of` of this same attack struck, not where he is now (he neither turns nor lunges through
  // an echo); with `home` it is drawn back to him over its `active` s. js/gilt-echo.js draws it hanging there. An echo
  // whose cut was never seen (a client that missed it) cuts nothing: never an unwarned blow at his feet.
  makeHitbox() {
    const hit = this.attack.hits[this.hitIndex], box = hit.box || this.attack.box;
    this.noteCut();
    if (hit.erupt) {   // every seam it opened erupts at once; none open, nothing happens
      const lines = this.erupting && this.erupting.length ? this.erupting : null;
      if (!lines) return null;
      const hb = new late.Hitbox(this, box, { ...late.makeStrike(this.attack), ...(hit.damage ? { damage: hit.damage } : {}), rollOnly: true }, null, lines, CONFIG.seams);   // fire: no guard holds it
      hb.payload.damage = this.blow(hb.payload.damage);
      hb.near.x = this.x; hb.near.y = this.y; hb.near.z = this.z;   // until it finds someone: at his feet (where its impact lands)
      return hb;
    }
    if (hit.prismFire) {   // every planted prism fires along its locked sightline at once; none planted, nothing happens
      const lines = this.prismBeams && this.prismBeams.length ? this.prismBeams : null;
      if (!lines) return null;
      const hb = new late.Hitbox(this, box, { ...late.makeStrike(this.attack), ...(hit.damage ? { damage: hit.damage } : {}), rollOnly: true }, null, lines, CONFIG.prisms);
      hb.payload.damage = this.blow(hb.payload.damage);
      hb.near.x = this.x; hb.near.y = this.y + 1; hb.near.z = this.z;
      return hb;
    }
    const strike = late.makeStrike(this.attack);
    if (hit.damage) strike.damage = hit.damage;
    strike.damage = this.blow(strike.damage);
    if (hit.pull) { strike.pull = hit.pull; strike.rollOnly = true; }   // pass 63: the hook drags you in to this far from him (Player.takeHit); no guard holds it
    if (hit.hook) { strike.hook = hit.hook; strike.hookBy = this; }   // pass 327: a harpoon line that reels you in (Player.hookStep); a dash cuts it, a deflect or guard turns it
    if (hit.seize) { strike.seize = hit.seize; strike.seizeBy = this; strike.seizeAttack = this.attack.id; strike.rollOnly = true; }   // pass 72: a hand that closes on you (Player.seize); no guard holds it
    if (!this.attack.projectile && !canParryHit(this.attack, this.hitIndex)) strike.rollOnly = true;   // pass 96: a blow no deflect turns (a blue wind-up), no guard holds either
    if (hit.bolt) {   // the storm strikes where its mark lay; a mark never seen strikes nothing
      const B = this.bolt;
      if (!B || B.key !== this.attackNo * 64 + this.hitIndex) return null;
      return new late.Hitbox(this, box, { ...strike, rollOnly: true }, { cut: B, home: false, time: hit.active, bolt: true });
    }
    const cut = hit.echo && this.cutOf(hit.echo.of);
    if (hit.echo && !cut) return null;
    return new late.Hitbox(this, box, strike, cut ? { cut, home: !!hit.echo.home, time: hit.active } : null);
  }
  // A hit's `bolt` (pass 48, Mother Agathe's storm): lightning out of the storm onto the spot its target stands on. The mark
  // follows the target through the first `lock` of the wind-up (the attack's tracking commit, else CONFIG.storm.lock), then
  // holds still until the strike: step off it. Here on the server or alone, from the target it fights; on a client from
  // the target the snapshot names (js/multiplayer.js). Drawn by js/storm-rend.js.
  noteBolt(target) {
    const a = this.attack, hit = a && a.hits[this.hitIndex];
    if (!hit || !hit.bolt || this.state !== ES.WINDUP || !target) return;
    const key = this.attackNo * 64 + this.hitIndex, lock = hit.bolt.lock ?? (a.tracking ? a.tracking.commit : CONFIG.storm.lock);
    const B = this.bolt || (this.bolt = { x: 0, y: 0, z: 0, yaw: 0, key: -1, locked: false });
    if (B.key === key && this.stateTime >= hit.startup * lock) { B.locked = true; return; }
    B.x = target.x; B.y = this.y; B.z = target.z; B.yaw = this.yaw; B.key = key; B.locked = false;
  }
  noteCut() {
    const c = this.cuts[this.hitIndex] || (this.cuts[this.hitIndex] = { x: 0, y: 0, z: 0, yaw: 0, no: -1 });
    c.x = this.x; c.y = this.y; c.z = this.z; c.yaw = this.yaw; c.no = this.attackNo;
    this.noteSeams(); this.notePrisms(); this.noteFires();
  }
  // A hit's `prism` (floating crystal mirrors planted in the arena) and `prismFire` (every active prism fires a piercing
  // light-lance along its locked sightline). Clamped inside playable bounds so no prism spawns in a wall.
  notePrisms() {
    const hit = this.attack && this.attack.hits[this.hitIndex], key = this.attackNo * 64 + this.hitIndex;
    if (!hit || (!hit.prism && !hit.prismFire) || this.prismKey === key) return;
    this.prismKey = key;
    const P = CONFIG.prisms;
    if (hit.prism) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), fy = this.y + (hit.prism.height ?? P.flyHeight);
      for (const [fwd, side] of hit.prism.at) {
        let px = this.x + s * fwd + c * side, pz = this.z + c * fwd - s * side;
        if (typeof world !== 'undefined' && world && !world.solids && Number.isFinite(world.minX)) {
          const pad = 1.4;
          px = clamp(px, world.minX + pad, world.maxX - pad);
          pz = clamp(pz, -world.halfZ + pad, world.halfZ - pad);
        }
        const entry = { x: px, y: this.y, fy, z: pz, aimX: px + s * P.beamLen, aimZ: pz + c * P.beamLen,
          locked: false, aimKey: -1, age: 0, no: ++this.prismNo };
        this.prisms.push(entry);
        if (this.prisms.length > P.max) this.prisms.shift();
        events.emit('prismPlant', { enemy: this, at: { x: px, y: fy, z: pz } });
      }
    }
    if (hit.prismFire) {
      this.prismBeams = this.prismLines(hit.prismFire.len);
      const keep = hit.prismFire && typeof hit.prismFire === 'object' && hit.prismFire.keep;
      if (!keep) this.prisms.length = 0;
    }
  }
  // During a `prismFire` wind-up, each active prism tracks `target` until `lock` of the wind-up, then holds rigid.
  notePrismAim(target) {
    const a = this.attack, hit = a && a.hits[this.hitIndex];
    if (!hit || !hit.prismFire || this.state !== ES.WINDUP || !target || !this.prisms.length) return;
    const P = CONFIG.prisms, key = this.attackNo * 64 + this.hitIndex;
    const lock = (hit.prismFire && typeof hit.prismFire === 'object' ? hit.prismFire.lock : null) ?? P.lock;
    const len = (hit.prismFire && typeof hit.prismFire === 'object' ? hit.prismFire.len : null) ?? P.beamLen;
    for (const pr of this.prisms) {
      if (pr.aimKey === key && this.stateTime >= hit.startup * lock) { pr.locked = true; continue; }
      const dx = target.x - pr.x, dz = target.z - pr.z, d = Math.hypot(dx, dz) || 1;
      pr.aimX = pr.x + dx / d * len; pr.aimZ = pr.z + dz / d * len;
      pr.aimKey = key; pr.locked = false;
    }
  }
  prismLines(len) {
    const L = len ?? CONFIG.prisms.beamLen;
    return this.prisms.map(pr => {
      const dx = pr.aimX - pr.x, dz = pr.aimZ - pr.z, d = Math.hypot(dx, dz) || 1;
      return { x0: pr.x, z0: pr.z, x1: pr.x + dx / d * L, z1: pr.z + dz / d * L, y: pr.y, fy: pr.fy, no: pr.no };
    });
  }
  // Shatter all active floating prisms (called when a Counter or Finishing Blow lands!).
  shatterPrisms() {
    if (!this.prisms || !this.prisms.length) return;
    const list = this.prisms.map(p => ({ x: p.x, y: p.fy, z: p.z, no: p.no }));
    this.prisms.length = 0;
    events.emit('prismShatter', { enemy: this, list });
  }
  // A hit's `fire` (pass 63, the Pillager Captain): as it strikes it leaves fires burning on the floor, one per `at`
  // [fwd, side] (m ahead of him, m to his left) where he stands and faces, each `r` m across, for `time` s, burning
  // `dps` a second from anyone standing in it once it has caught (CONFIG.groundFire.kindle; burnInFires). The oldest goes out
  // past CONFIG.groundFire.max. Once per hit: a client lays them the first time it sees the hit strike. Drawn by
  // js/ground-fire.js.
  noteFires() {
    const hit = this.attack && this.attack.hits[this.hitIndex], key = this.attackNo * 64 + this.hitIndex;
    if (!hit || !hit.fire || this.fireless || this.fireKey === key) return;
    this.fireKey = key;
    const F = hit.fire, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (const [fwd, side] of F.at) {
      this.fires.push({ x: this.x + s * fwd + c * side, y: this.y, z: this.z + c * fwd - s * side, r: F.r, time: F.time, dps: F.dps * this.damageMul, age: 0, no: ++this.fireNo });
      if (this.fires.length > CONFIG.groundFire.max) this.fires.shift();
    }
  }
  // A hit's `seam` (pass 47, Oswin): as it strikes, the floor cracks open along a line ahead of it (`from` m out, `len` m
  // long, once per angle of `spread`), and stays open, glowing, the oldest closing past CONFIG.seams.max. A hit's `erupt`
  // takes every open seam (`keep`: leaves them open for another eruption) for its walls of fire (Enemy.makeHitbox,
  // Hitbox.lines); drawn by js/ember-seams.js. Once per hit: a client notes it the first time it sees the hit strike.
  noteSeams() {
    const hit = this.attack && this.attack.hits[this.hitIndex], key = this.attackNo * 64 + this.hitIndex;
    if (!hit || (!hit.seam && !hit.erupt) || this.seamKey === key) return;
    this.seamKey = key;
    if (hit.seam) for (const a of hit.seam.spread || [0]) {
      const s = Math.sin(this.yaw + a), c = Math.cos(this.yaw + a), F = hit.seam.from || 0, x0 = this.x + s * F, z0 = this.z + c * F;
      this.seams.push({ x0, z0, x1: x0 + s * hit.seam.len, z1: z0 + c * hit.seam.len, y: this.y, no: ++this.seamNo });
      if (this.seams.length > CONFIG.seams.max) this.seams.shift();
    }
    if (hit.erupt) { this.erupting = this.seams.slice(); if (!hit.erupt.keep) this.seams.length = 0; }
  }
  // Where hit i of the current attack struck, or null if it has not yet (this attack).
  cutOf(i) { const c = this.cuts[i]; return c && c.no === this.attackNo ? c : null; }
  endStrikeWhenDone() {
    this.landImpact();
    const h = this.attack.hits[this.hitIndex];
    if (this.stateTime < h.active + (h.follow || 0)) return;
    this.hitbox = null;
    if (this.hitIndex + 1 < this.attack.hits.length) { this.hitIndex++; this.holdLeft = null; this.holdH = this.holdC = 0; this.setState(ES.WINDUP); }
    else if (this.sealNo === this.attackNo) {   // a sealed attack: no follow-up, and CONFIG.abilities.seal.recover s longer to recover
      this.recoverMul = 1 + CONFIG.abilities.seal.recover * this.pace / Math.max(0.05, this.attack.recovery || 0.05); this.setState(ES.RECOVER);
    } else if (!this.followUp()) {
      this.recoverMul = 1; this.setState(ES.RECOVER);
      if (this.dashedThrough) this.dashedThroughBy();
    }
  }
  // A blow of its attack was dashed through (a perfect dodge: js/combat.js; online the server's `dodged` claim). A
  // boss's attack that has landed on no one recovers CONFIG.bossMove.dodged.recovery times as long, with no break-off,
  // from its recovery's start or from now if it is already recovering. Not a leap (Aleix: the leaps stay as they are).
  dashedThroughBy() {
    this.dashedThrough = true;
    const a = this.attack;   // a sealed attack keeps its seal's longer recovery (Binding Seal)
    if (this.state === ES.RECOVER && this.isBoss() && !this.landed && this.sealNo !== this.attackNo && a && !a.hits.some(h => h.leap)) this.recoverMul = CONFIG.bossMove.dodged.recovery;
  }
  // Its attack landed on someone (online: a teammate's browser says so, maybe after another's dodge was heard). A blow
  // that landed earns no long recovery (pass 203, PLAN R2): a recovery already lengthened by a dash goes back to its own.
  landedOn() {
    this.landed = true;
    if (this.dashedThrough && this.state === ES.RECOVER && this.recoverMul === CONFIG.bossMove.dodged.recovery) this.recoverMul = 1;
  }
  // Follow-ups (an attack's `followUps`, v5.3): as the last hit's follow-through ends, the first entry whose condition
  // (`if`, FOLLOW_IF) holds and whose `chance` rolls starts at once instead of the recovery: a combo that branches.
  followUp() {
    for (const f of this.attack.followUps || []) {
      if (!FOLLOW_IF[f.if || 'any'](this, this.playerDist, this.playerRel, this.attackById(f.attack)) || this.spent(this.attackById(f.attack)) || Math.random() >= pacedChance(f.chance, this.pace * this.chain)) continue;
      this.learn(); this.beginAttack(this.attackById(f.attack));   // the attack it chains from is over: escaped, it is learned
      return true;
    }
    return false;
  }
  // An attack's `learns` (pass 77, the Antlered Hunger): an attack that ends (or is parried) without landing a blow on
  // anyone (`landed`: js/combat.js, or a player's claim on the server) is learned, and from then on comes as the learned
  // form it names. A Finishing Blow makes it forget them all (Enemy.step). js/finale.js lights the model's `marks`.
  learn() {
    const a = this.attack;
    if (a && a.learns && !this.landed && this.sealNo !== this.attackNo && this.alive() && !this.learned.includes(a.id)) {   // (a sealed one never had a chance)
      this.learned.push(a.id);
      events.emit('enemyLearned', { enemy: this, attack: a });
    }
  }
  // An attack by id: the current phase's, else the base def's (a phase may branch into a move it doesn't choose itself).
  attackById(id) { return this.def.attacks.find(a => a.id === id) || this.baseDef.attacks.find(a => a.id === id); }
  // Training dummies stay rooted. The sparring variant loops one slow, telegraphed swing.
  updateTraining(dt) {
    const R = this.def.refill;   // emptied: it holds at nothing for `delay` s, then fills over `time` s
    if (R && this.emptyTime > 0) {
      this.emptyTime += dt;
      this.hp = Math.min(this.def.hp, Math.max(0, (this.emptyTime - R.delay) / R.time) * this.def.hp);
      if (this.hp >= this.def.hp) this.emptyTime = 0;
    }
    if (!this.def.attacks.length) return;
    switch (this.state) {
      case ES.IDLE: if (this.stateTime >= this.def.restTime) this.beginAttack(this.def.attacks[0]); break;
      case ES.WINDUP: if (this.stateTime >= this.attack.hits[this.hitIndex].startup) this.strike(); break;
      case ES.ACTIVE: this.endStrikeWhenDone(); break;
      case ES.RECOVER: if (this.stateTime >= this.attack.recovery) this.setState(ES.IDLE); break;
      case ES.PARRIED: if (this.stateTime >= (this.parriedFor ?? this.def.parriedTime)) this.setState(ES.IDLE); break;
    }
    if (this.state === ES.STAGGER && this.stateTime >= this.def.parriedTime) this.setState(ES.IDLE);   // a crackable dummy after its Finishing Blow
  }

  // A hit's `counter` (pass 55): what a blow from `from` with the player's attack `attackId` does to this wind-up:
  // 'turn' (turned and answered), 'break' (a breaker: the stance breaks) or null (no stance, or not from its front).
  // multiplayer.hit asks the same, so the striker's own client shows a turned blow as blocked.
  counterAgainst(from, attackId) {
    const W = this.state === ES.WINDUP && this.attack ? this.attack.hits[this.hitIndex] : null;
    if (!W || !W.counter || this.stateTime < W.startup * (W.counter.from || 0)
        || Math.abs(angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.yaw)) >= (W.counter.arc ?? CONFIG.enemy.counterArc)) return null;
    const G = this.def.guard || this.baseDef.guard;   // a phase that drops the guard mid-wind-up keeps its breakers
    return (W.counter.breakers || (G && G.breakers) || []).includes(attackId) ? 'break' : 'turn';
  }
  // Opened at once (a counter stance broken, a faltering wind-up; pass 100: the kneel went): it reels, open, as a
  // parried foe does, and the blow that did it opens a counter for its striker (resolveCombat, Simulation.hit).
  openNow() {
    this.hitbox = null; this.crack = 1; this.chainTime = 0; this.setState(ES.PARRIED);
    return true;
  }
  // A successful parry ends the current attack and leaves the enemy open. One with a `panic` catches fire (a parried
  // attack only: a counter's reel, which comes here too, passes `light` false).
  getParried(light = true) {
    const lights = light && this.def.panic && this.in('attacking');
    this.hitbox = null;
    this.learn();   // a parried attack was answered: it learns it
    this.chainTime = 0;
    this.setState(ES.PARRIED);
    if (lights) this.catchFire();
  }
  // ---- the Pillager Captain's crew (PLAN S4, js/data/corvel-crew.js): three fields any foe may opt into -------------------
  // A def's `panic` (the Torchboy): parried, his own torch sets his trousers alight. He reels open for `after` s, then
  // runs for `time` s at `speed` m/s, screaming, away from the player and into the nearest of his friends within `seek`
  // m; he burns `dps` a second and leaves a trail of fires (`trail`, as a hit's `fire`: they hurt the player who follows
  // through them). Any other foe within `burn.r` m of him burns `burn.dps` a second, and one with a `panic` of its own
  // catches fire too. A boss is never burned. Open all the while: a parry's counter still lands (it ends the run).
  catchFire() {
    const P = this.def.panic;
    this.hitbox = null; this.setState(ES.PARRIED); this.parriedFor = P.after + P.time; this.panicking = true; this.trailLeft = 0;
    events.emit('enemyPanic', { enemy: this });
  }
  panicRun(player, dt) {
    const P = this.def.panic, list = late.Game.enemies || [];
    let ax = this.x - player.x, az = this.z - player.z;
    const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    let kin = null, kd = P.seek;
    for (const e of list) {
      if (e === this || !e.alive() || e.training || e.isBoss()) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < kd) { kd = d; kin = e; }
    }
    if (kin) { kd = Math.max(kd, 1e-3); ax = ax * 0.35 + (kin.x - this.x) / kd; az = az * 0.35 + (kin.z - this.z) / kd; }
    const want = Math.atan2(ax, az) + Math.sin(this.stateTime * 6.5 + this.seed) * 0.55;   // a zig-zag, arms up
    this.yaw = turnToward(this.yaw, want, 12 * dt);   // he runs the way he wants at once; his body swings round after
    if ((this.trailLeft -= dt) <= 0) {
      const T = P.trail; this.trailLeft = T.every;
      this.fires.push({ x: this.x, y: this.y, z: this.z, r: T.r, time: T.time, dps: T.dps * this.damageMul, age: 0, no: ++this.fireNo });
      if (this.fires.length > CONFIG.groundFire.max) this.fires.shift();
    }
    // (pass 398) his flames reach `burn.r` past the foe's blows' radius, plus what either figure leans out toward the other
    // (bodyAhead, js/combat.js aheadInto): pass 393's lean, held through his reel, kept the bodies 0.35 m further apart than
    // the bare reach, so running into his friend no longer touched him (tests/corvel-crew.cjs).
    for (const e of list) {
      if (e === this || !e.alive() || e.training || e.isBoss() || e.invulnerable()) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d > P.burn.r + e.radius + late.aheadInto(this, dx, dz, d) + late.aheadInto(e, -dx, -dz, d)) continue;
      e.loseHp(P.burn.dps * dt); e.tint = Math.max(e.tint, 0.6);
      if (e.hp <= 0) { e.die(); events.emit('enemyBurned', { enemy: e, by: this }); }
      else if (e.def.panic && !e.panicking) e.catchFire();
    }
    this.loseHp(P.dps * dt);
    if (this.hp <= 0) { this.die(); events.emit('enemyBurned', { enemy: this, by: this }); return [0, 0]; }
    return [Math.sin(want) * P.speed, Math.cos(want) * P.speed];
  }
  // A def's `flee` (the Roof Rat): a player who comes within `reach` m makes it run, facing away, at `speed` times its own
  // pace for `time` s; then it turns to fight, and won't run again for `rest` s (cornered, it kicks).
  flees(dist, dt) {
    const F = this.def.flee;
    this.fleeRest = Math.max(0, (this.fleeRest || 0) - dt);
    if (this.fleeLeft > 0) { if ((this.fleeLeft -= dt) <= 0) { this.fleeLeft = 0; this.fleeRest = F.rest; return false; } return true; }
    if (dist >= F.reach || this.fleeRest > 0) return false;
    this.fleeLeft = F.time; this.stepIn = false;
    events.emit('enemyFlee', { enemy: this });
    return true;
  }
  fleeVelocity(player, dist, dt) {
    const sp = this.def.speed * this.def.flee.speed, ax = (this.x - player.x) / Math.max(dist, 1e-3), az = (this.z - player.z) / Math.max(dist, 1e-3);
    this.yaw = turnToward(this.yaw, Math.atan2(ax, az), this.def.turnRate * 2 * dt);
    return [Math.sin(this.yaw) * sp, Math.cos(this.yaw) * sp];
  }
  // An attack's `trample` (the Pillager Brute's charge): any other foe in its way as it dashes and strikes (ahead of it
  // within its radius plus `reach` m, and within the two bodies' width to either side) is bowled over: `damage`, `knock`
  // m/s, once an attack. A boss stands. The player is hit by the attack's own box as usual.
  trampleKin() {
    const T = this.attack.trample, s = Math.sin(this.yaw), c = Math.cos(this.yaw), key = this.attackNo;
    for (const e of late.Game.enemies || []) {
      if (e === this || !e.alive() || e.training || e.isBoss() || e.trampled === key + ':' + this.seed) continue;
      const dx = e.x - this.x, dz = e.z - this.z, fwd = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
      if (fwd < 0 || fwd > this.radius + e.radius + T.reach || side > this.radius + e.radius) continue;
      e.trampled = key + ':' + this.seed;
      const r = e.takeHit({ damage: T.damage, poise: T.poise, knock: T.knock, attackId: this.attack.id }, this);
      events.emit('enemyTrample', { enemy: this, victim: e, died: !!(r && r.died) });
    }
  }
  // A deflect (pass 85, CONFIG.parry): the last blow of its attack deflected ends it, open (getParried); an earlier blow
  // is turned aside and the string goes on. Every deflect opens the player counter.
  getDeflected() {
    const a = this.attack, last = !a || this.hitIndex >= a.hits.length - 1 || !this.isBoss();   // (pass 408) a counter opens a foe that is no boss at once
    if (last) this.getParried();
    return { opened: true, last };
  }
  // Anti-mash (pass 85, CONFIG.enemy.mash): the run of blows a boss has taken without a pause of `gap` s. Long enough,
  // and it answers with a break-off of its own (breakOff): its quickest attack that reaches, the widest first. The run
  // is one attacker's: a party taking turns is not one player mashing.
  noteMash(strike, from) {
    const M = CONFIG.enemy.mash;
    if (strike.riposte || !Object.hasOwn(PLAYER_DEF.moveset.attacks, strike.attackId)) return;   // a counter, or an ability's blow
    const by = from && from.id != null ? from.id : from;   // the server rebuilds a player's proxy each pose: by id
    const same = by === this.mashBy && this.chainTime <= M.gap;
    this.mashBy = by; this.mash = (same ? this.mash || 0 : 0) + 1;
  }
  // Mashed: a run of a player's blows long enough that it answers instead of flinching (a boss `hits`, a foe `foeHits`).
  // pass 402, a def's `mimic` (Hushfall's Echo; docs/islands/hushfall/sheet.md "Your Echo"): a player's blow landed on it
  // joins the string it is in (blows `gap` s apart or less), and the string's answer is the first of `strings` any of its
  // blows is `from` (a heavy outranks a light): one attack, or a list taken by how many of that rank's blows landed.
  feed(strike) {
    const M = this.def.mimic;
    if (strike.riposte || strike.power) return;
    const rank = M.strings.findIndex(s => s.from.includes(strike.attackId));
    if (rank < 0) return;
    const f = this.fed && this.struckTime <= M.gap ? this.fed : { rank: Infinity, n: 0, answer: null };
    if (rank < f.rank) { f.rank = rank; f.n = 0; }
    if (rank === f.rank) f.n++;
    const A = M.strings[f.rank].answer;
    f.answer = Array.isArray(A) ? A[Math.min(f.n, A.length) - 1] : A;
    this.fed = f;
  }
  // pass 402, a def's `backBells` (the Carillon; sheet "Five Bells, five moves"): a breaker (`breakers`) landed from behind
  // its `arc` (rad from its front) cuts off the bell on its back nearest the side it came from (`side` -1 its right to 1
  // its left, 0 behind) and that bell's attack is gone; each cut quickens its rest between attacks by `faster`.
  cutBell(strike, from) {
    const B = this.def.backBells;
    if (!from || this.hp <= 0 || !B.breakers.includes(strike.attackId)) return;
    const rel = angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.yaw);
    if (Math.abs(rel) < B.arc) return;
    const s = Math.sign(rel) * (Math.PI - Math.abs(rel)) / (Math.PI - B.arc);
    let bell = null;
    for (const b of B.bells) if (!this.cut.includes(b.attack) && (!bell || Math.abs(b.side - s) < Math.abs(bell.side - s))) bell = b;
    if (!bell) return;
    this.cut.push(bell.attack); this.rest *= 1 + B.faster;
    this.plainLeft = this.def.attacks.filter(a => !a.when && !this.cut.includes(a.id)).length;
    events.emit('bellCut', { enemy: this, slot: bell.slot, attack: bell.attack, x: this.x, y: this.y, z: this.z });
  }
  mashed() { const M = CONFIG.enemy.mash; return (this.mash || 0) >= (this.isBoss() ? M.hits : M.foeHits) && this.chainTime <= M.gap; }
  breakOff(dist) {
    if (!this.mashed() || (this.def.mimic && this.fed)) return null;   // (pass 402) a string fed to a `mimic` is given back, not broken off
    const pick = this.quickestReaching(dist, CONFIG.enemy.mash.reach);
    if (!pick || !late.crowd.allows(this, pick)) return null;   // not its turn (js/crowd.js): it answers once the turn comes (pass 311's group fights)
    this.mash = 0;
    events.emit('breakOff', { enemy: this, attack: pick });
    return pick;
  }

  // Its quickest plain blow (no reaction, shot, leap, bolt or prism fire, nor one its `noRepeat` has spent) that reaches `dist` within its range + `reach` m;
  // an area attack counts CONFIG.enemy.mash.areaBonus s quicker. Null if none.
  quickestReaching(dist, reach) {
    const bonus = CONFIG.enemy.mash.areaBonus;
    const fits = this.def.attacks.filter(a => !a.when && !a.learned && !a.projectile && !this.spent(a) && attackChance(a) > 0 && dist >= (a.minRange || 0) && dist <= a.range + reach
      && !a.hits[0].leap && !a.hits[0].bolt && !a.hits[0].prismFire && (!a.hpBelow || this.hp <= this.def.hp * a.hpBelow));
    if (!fits.length) return null;
    return fits.reduce((b, a) => {
      const sa = a.hits[0].startup - (isAreaAttack(a) ? bonus : 0), sb = b.hits[0].startup - (isAreaAttack(b) ? bonus : 0);
      return sa < sb ? a : b;
    });
  }
  // Punishing (pass 308, CONFIG.enemy.punish): a player's blow in its follow-through or recovery is an opening. Once per
  // blow, a free foe facing it (`arc`) rolls its `chance` (`bossChance` for a boss) and answers at once with its quickest
  // blow that reaches, cooldown aside; the turns (js/crowd.js) still hold. A proxy's `attack` is the attack's id (online).
  punish(player, dist, toPlayer) {
    const P = CONFIG.enemy.punish;
    const a = player.state === PS.ATTACK && player.attack ? (typeof player.attack === 'string' ? PLAYER_DEF.moveset.attacks[player.attack] : player.attack) : null;
    const tl = a ? attackTimeline(a, player.attackT || 0) : null;
    const open = tl && tl.hitIndex === a.hits.length - 1 && (tl.phase === PHASE.FOLLOW || tl.phase === PHASE.RECOVERY);
    if (!open) { this.punishFor = null; return null; }
    const Bs = this.def.guard && this.def.guard.bash;   // pass 327: a door that just took a blow holds behind it; its answer is the bash
    if (Bs && this.blockTime <= Bs.hold) return null;
    const key = a.id + ':' + (player.id ?? 'p');
    if (this.punishFor === key) return null;
    if (Math.abs(angDiff(toPlayer, this.yaw)) >= P.arc || !late.crowd.mayStart(this)) return null;   // still turning, or not its turn: it may yet
    this.punishFor = key;   // one roll per blow (cleared as the blow ends, or as the foe leaves the chase: setState)
    if (Math.random() >= (this.isBoss() ? P.bossChance : P.chance)) return null;
    const pick = this.quickestReaching(dist, P.reach);
    if (pick && !late.crowd.allows(this, pick)) return null;
    if (pick) events.emit('punish', { enemy: this, attack: pick });
    return pick;
  }

  // The stun (pass 420, the player's E; CONFIG.combo.stun): whatever it was doing (a raised shield, a counter stance, an
  // armoured swing), it reels open for `time` s, its run of blows taken forgotten. A boss takes it as any light blow.
  // (pass 458, Aleix: "Stun is way too OP"; Arkham's and Shadow of War's stun opens a foe once, never a lock) a foe stunned
  // stays braced through its reel and `brace` s after it: a stun then glances off it as off a guard (the striker rebounds,
  // open), so the stun opens a foe for the blows that follow and spamming it does not hold one down.
  stunned(strike, kx, kz) {
    if (this.stunBrace > 0) { this.kx += kx * 0.2; this.kz += kz * 0.2; this.clang(); this.blockTime = 0; events.emit('foeStunned', { enemy: this, time: 0, braced: true }); return { died: false, blocked: true }; }
    this.loseHp(strike.damage); this.struckTime = 0; this.mash = 0; this.guardHits = 0; this.bashDue = false;
    if (this.hp <= 0 && this.outlast()) return { died: false };
    if (this.hp <= 0) { this.hitbox = null; this.setState(ES.DEAD); return { died: true }; }
    // (pass 426) a def's own `stun` (docs/story/corvel-foes-freeflow.md): `time` s it reels (else CONFIG.combo.stun.time);
    // `after` (an elite): above that share of its bar the stun only stops the blow it is in; `burst` ({ range, time }):
    // the stun sets off what it carries (the Powder Monkey's horn), and its crew within `range` m reel `time` s too.
    const S = this.def.stun || {};
    if (S.after && this.hp > this.def.hp * S.after) {
      if (this.state === ES.WINDUP || this.state === ES.ACTIVE) { this.hitbox = null; this.cooldown = Math.max(this.cooldown, this.def.cooldown[0]); this.setState(ES.CHASE); }
      this.stunBrace = CONFIG.combo.stun.brace;
      events.emit('foeStunned', { enemy: this, time: 0 });
      return { died: false };
    }
    if (!this.def.rooted) { this.kx += kx; this.kz += kz; }
    this.hitbox = null; this.setState(ES.STAGGER); this.stunFor = S.time || CONFIG.combo.stun.time; this.stunBrace = this.stunFor + CONFIG.combo.stun.brace;
    events.emit('foeStunned', { enemy: this, time: this.stunFor });
    // the burst spares a foe held in a Finishing Blow (EXECUTED, netExec online), one that can't be hurt, and an elite above its `after`
    if (S.burst) for (const k of this.kin || []) if (k !== this && k.alive() && !k.mending && !k.isBoss() && !k.invulnerable() && !k.netExec && k.state !== ES.EXECUTED
      && !(k.def.stun && k.def.stun.after && k.hp > k.def.hp * k.def.stun.after) && Math.hypot(k.x - this.x, k.z - this.z) <= S.burst.range) {
      k.hitbox = null; k.setState(ES.STAGGER); k.stunFor = S.burst.time; k.stunBrace = k.stunFor + CONFIG.combo.stun.brace; events.emit('foeStunned', { enemy: k, time: k.stunFor });
    }
    return { died: false, stunned: true };
  }
  // Seal every open wound (a Finishing Blow, a new phase).
  clearWounds() { for (const w of this.wounds) { w.pool = 0; w.who = null; } this.mendPool = 0; }
  // A Finishing Blow's hold: learned forms forgotten, resonance emptied, wounds sealed (Enemy.step does it each held step
  // solo; the server, which skips a foe a person's blow holds, calls it once as it grants the blow).
  forgetAll() { this.learned.length = 0; this.resonance = 0; this.clearWounds(); this.shatterPrisms(); }

  // One strike from `from`. Returns { died, blocked?, opened? (it reels open: a counter for the striker), finisher? (this
  // blow was a counter on a guard already cracked CONFIG.finisher.cracks times: the Finishing Blow is due, js/finisher.js) }.
  takeHit(strike, from) {
    if (this.hiding) FoeMoves.reveal(this);   // (pass 374) struck where it hid: out it comes
    this.hitK = clamp(strike.damage / CONFIG.fx.flinchRef, 0.5, 1.6);   // how big the flinch looks
    const dx = this.x - from.x, dz = this.z - from.z, d = Math.hypot(dx, dz) || 1;
    const kx = dx / d * strike.knock, kz = dz / d * strike.knock;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.recoil = 1; this.recoilF = (dx * s + dz * c) / d; this.recoilS = (dz * s - dx * c) / d;
    this.recoilK = strike.riposte && !strike.power ? CONFIG.fx.counterRecoil : 1;   // a counter rocks it harder (pass 312b)
    // (pass 425, the combo's judges: "the target's white hit-flash covers the fight") a combo's plain blow flashes it less
    const fa = strike.attackId && !strike.riposte ? PLAYER_DEF.moveset.attacks[strike.attackId] : null;
    this.tint = fa && fa.flow ? CONFIG.fx.flowTint : 1;
    if (this.training) {   // flash and recoil only
      // A dummy with a `refill` runs down to empty and takes nothing more until it is full again (updateTraining).
      if (!this.emptyTime) this.hp = Math.max(this.def.refill ? 0 : 1, this.hp - strike.damage);
      if (this.def.refill && this.hp <= 0 && !this.emptyTime) this.emptyTime = 1e-6;
      // A `crackable` dummy (level 0's, pass 313): a counter cracks its guard and reels it as it would a foe, so the
      // Finishing Blow is practised on it (js/finisher.js; it is never lethal to a dummy).
      if (this.def.crackable && strike.riposte && !strike.power) {
        const finisher = late.crackGuard(this, from);
        this.getParried(false); this.parriedFor = CONFIG.parry.counterReel;
        return { died: false, finisher };
      }
      return { died: false };
    }
    if (this.invulnerable()) return { died: false };
    this.raiseT = 0;   // (pass 436) struck off the body it was raising (js/foe-moves.js raise)
    if (this.mending) {   // (pass 436) finished where it fell: it stays down
      this.mending = false; this.hitbox = null; this.setState(ES.DEAD);
      events.emit('foeFinished', { enemy: this, x: this.x, y: this.y, z: this.z });
      return { died: true };
    }
    if (this.gildedFor > 0 && typeof late.gilt !== 'undefined') return late.gilt.shatter(this, strike, from);   // (pass 433) a gilded statue: any blow shatters it (js/gilt.js)
    // (pass 447) a reflection out of every light (js/lamp-light.js): the blow rings off the glass, nothing lands (a
    // counter cracks no guard, a stun takes nothing); it still turns to fight
    if (this.def.glass && typeof late.lampLight !== 'undefined' && !late.lampLight.lit(this, typeof late.Game !== 'undefined' ? late.Game : null, from)) {
      this.kx += kx * 0.1; this.kz += kz * 0.1; this.clang(); this.blockTime = 0;
      if (this.in('unaware')) this.setState(ES.CHASE);
      events.emit('glassGlance', { enemy: this, x: this.x, y: this.y, z: this.z });
      return { died: false, blocked: true, glance: true };   // a glance: the blade passes through, no bounce (combat.js)
    }
    if (strike.stun && !this.isBoss()) return this.stunned(strike, kx, kz);   // (pass 420) the stun: through any guard or armour
    const def = this.def;
    // A hit's `counter` (pass 55, the King's Blade): through its wind-up (from `from` of it) it stands behind its shield;
    // a blow from within `arc` of its front is turned and answered at once with the attack `answer`, and a heavy blow
    // (the guard's breakers) breaks the stance: the blow lands and it reels open (openNow). Behind its arc, blows land.
    const W = this.state === ES.WINDUP ? this.attack.hits[this.hitIndex] : null, C = this.counterAgainst(from, strike.attackId);
    if (C === 'break') {
      this.loseHp(strike.damage); this.struckTime = 0;
      if (this.hp <= 0 && this.outlast()) return { died: false };
      if (this.hp <= 0) { this.hitbox = null; this.setState(ES.DEAD); return { died: true }; }
      return { died: false, opened: this.openNow() };
    }
    if (C === 'turn') {
      this.kx += kx * 0.2; this.kz += kz * 0.2; this.clang(); this.blockTime = 0;
      events.emit('enemyCounter', { enemy: this, attack: this.attack });
      this.beginAttack(this.attackById(W.counter.answer));
      return { died: false, blocked: true };
    }
    if (this.guarding() && Math.abs(angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.yaw)) < def.guard.arc) {
      this.lastFrom = { x: from.x, z: from.z };
      return this.blockHit(strike, kx, kz);
    }
    // Mashed (CONFIG.enemy.mash.foeHits; Aleix, 2026-12-04: "Repeated attacks should be punished"): a foe that has taken
    // `foeHits` of one player's blows in a run turns the next, as a blocked blow (its clang the tell), and answers at once
    // with its quickest attack that reaches. A pause of `gap` s, a heavy, a counter or a blow from behind still lands.
    // Pass 316: never while its own swing is out (its blade is busy: the blow lands, and its armour keeps the swing going).
    if (!this.isBoss() && from) {
      this.noteMash(strike, from); this.chainTime = 0;
      if (this.mash > CONFIG.enemy.mash.foeHits && !strike.heavy && !strike.power && !this.in('unaware') && this.state !== ES.PARRIED
        && this.state !== ES.WINDUP && this.state !== ES.ACTIVE
        && Math.abs(angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.yaw)) < CONFIG.enemy.counterArc) {
        this.kx += kx * 0.2; this.kz += kz * 0.2; this.clang(); this.blockTime = 0;
        this.yaw = Math.atan2(from.x - this.x, from.z - this.z);
        const b = this.breakOff(Math.hypot(from.x - this.x, from.z - this.z));
        if (b) { this.poise = def.poise; this.beginAttack(b); }
        return { died: false, blocked: true };
      }
    }
    this.loseHp(strike.damage);
    if (def.mimic) this.feed(strike);   // pass 402 (before struckTime restarts: it measures the pause before this blow)
    this.struckTime = 0;   // the `struck` reaction (v5.9)
    if (def.backBells) this.cutBell(strike, from);   // pass 402
    // A def's `resonance` (pass 68): each blow that lands fills it (a heavy one more), except while it lies open
    // (parried: the counter is yours). Full, its `when: 'resonant'` answer is due (REACTIONS).
    const R = def.resonance;
    if (R && this.state !== ES.PARRIED && !(this.resonanceRest > 0)) this.resonance = Math.min(R.max, this.resonance + (R.breakers.includes(strike.attackId) ? R.heavy : R.light));
    // A def's `mend` (pass 75): `share` of the blow opens a wound the Ember will close (at most `cap` of the bar open at
    // once), except while he lies open (parried): the counter stays.
    const Mn = def.mend;
    // Whose wound: a body's own, by its id where it has one (the server rebuilds a player's proxy at every pose), else the
    // body itself (the solo player); a bolt's or a power's `from` is a new point each time, so those share one wound.
    const who = !Mn || !from ? null : from.id != null ? from.id : 'hp' in from ? from : null;
    if (Mn && this.state !== ES.PARRIED && this.hp > 0) {
      let w = this.wounds.find(o => o.who === who && o.pool > 0) || this.wounds.find(o => o.pool <= 0);
      if (!w) w = this.wounds.reduce((a, b) => (b.since > a.since ? b : a));   // all four open: the one left alone longest
      const add = Math.max(0, Math.min(Mn.cap * def.hp, this.mendPool + strike.damage * Mn.share, def.hp - this.hp) - this.mendPool);
      w.who = who; w.pool += add; w.since = 0; this.mendPool += add;
    } else if (Mn) {   // a riposte opens none but keeps the striker's own wound open
      const w = this.wounds.find(o => o.who === who && o.pool > 0); if (w) w.since = 0;
    }
    if (!this.def.rooted) { this.kx += kx; this.kz += kz; }   // a rooted phase (pass 50) is not knocked back either
    if (this.hp <= 0 && this.outlast()) return { died: false };   // a boss with another bar, or retreating
    if (this.hp <= 0) { this.hitbox = null; this.prisms.length = 0; this.prismBeams = null; this.setState(ES.DEAD); return { died: true }; }
    // A counter (a riposte's blow; a power's blow never) cracks the guard; one on a guard cracked CONFIG.finisher.cracks
    // times is the Finishing Blow (js/finisher.js: the striker runs it).
    const counter = !!strike.riposte && !strike.power;
    const finisher = counter && late.crackGuard(this, from);
    if (counter) {
      this.tint = CONFIG.fx.counterTint;   // (pass 312b) the counter's mark is its spark and flinch, not a whole-body flash
      this.shatterPrisms();
      this.getParried(false); this.parriedFor = CONFIG.parry.counterReel;
      return { died: false, finisher };
    }
    if (this.isBoss()) {
      // Ordinary hits do not interrupt bosses.
      this.noteMash(strike, from);   // before chainTime restarts: it measures the pause before this blow
      this.chainTime = 0;
      // A hit's `falter` (pass 55, the King's Blade): `hits` blows landed through its wind-up and it breaks off, open.
      if (W && W.falter) {
        const key = this.attackNo * 64 + this.hitIndex;
        if (this.falterKey !== key) { this.falterKey = key; this.falterHits = 0; }
        if (++this.falterHits >= W.falter.hits) return { died: false, finisher, opened: this.openNow() };
      }
      if (this.in('unaware') || this.state === ES.DORMANT) this.setState(ES.CHASE);
      return { died: false, finisher };
    }
    if (this.state === ES.WINDUP && this.attack && this.attack.open) {   // pass 327: a shout (`open`) broken by any blow: it reels, open
      this.hitbox = null; this.setState(ES.STAGGER); events.emit('shoutBroken', { enemy: this });
      return { died: false, finisher };
    }
    if (this.in('shrugsHits')) return { died: false, finisher };
    if (this.state === ES.DORMANT) this.setState(ES.RISE);
    const unaware = this.in('unaware'), big = heavyBlow(strike), armoured = this.armoured();
    // Hyper-armour (pass 316): a committed swing goes on through a light blow; a heavy one breaks poise as ever. Early in
    // a wind-up (before armour.from) a blow flinches it out of the swing: hitting first wins, trading late is a choice.
    let r;
    if (armoured && !big) {   // poise untouched: lights neither wear it down nor bank a stagger for after the swing
      r = POISE.NONE; this.recoilK = CONFIG.enemy.armour.recoil;
    } else r = applyPoise(this, strike.poise, this.isCommitted() && !big, def.poise);
    if (r === POISE.STAGGER) { this.hitbox = null; this.setState(ES.STAGGER); }
    else if (r === POISE.FLINCH && def.flinchTime > 0 && (this.in('canFlinch') || (this.state === ES.WINDUP && !armoured))) {
      // Hit reactions by the blow's weight (pass 312b, CONFIG.enemy.react): a heavy one (a heavy, a finisher, a charged or
      // a jump heavy) reels it longer and drives it back out of reach, a light one only flinches it where it stands.
      const R = CONFIG.enemy.react;
      this.hitbox = null;
      this.flinchFor = def.flinchTime * (big ? R.heavyFlinch : 1);
      if (big && !this.def.rooted) { this.kx += kx * R.heavyPush; this.kz += kz * R.heavyPush; }
      this.setState(ES.HURT);
    }
    else if (unaware) this.setState(ES.CHASE);
    return { died: false, finisher };
  }

  // A blow turned (pass 316): the clang's look on the foe's side. Steel took it, not flesh: no warm flash on the body, and
  // it only rocks a little behind its guard (the striker's blade bounces: Player.rebound; the spark and ring: 'block').
  clang() { this.tint = 0; this.recoilK = CONFIG.fx.clangRecoil; }
  // A strike taken on the shield: reduced damage, little push. One of the guard's `breakers` knocks a soldier's shield
  // aside: it reels (staggerTime), open (pass 100: no guard meter). A boss's shield holds (its counter stance breaks).
  // A def's `rally` (pass 327, First Mate Odo; docs/level1-rebuild.md: foes do more than hit): the shout's strike rallies each
  // crewmate (its `kin`) fighting within `range` m for `time` s: it rests `rest` times as fast between attacks and its
  // swings hold through light blows from their first frame (armoured). The shout itself is `open`: a blow landed in its
  // wind-up breaks it (takeHit) and reels him, and no one is rallied. Here on the server or alone; the frames carry it.
  rallyCrew() {
    const R = this.def.rally, crew = [];
    for (const k of this.kin || []) if (k !== this && k.alive() && !k.isBoss() && Math.hypot(k.x - this.x, k.z - this.z) <= R.range) {
      k.rallyLeft = R.time; k.rallyRate = R.rest; crew.push(k);
    }
    events.emit('rally', { enemy: this, crew });
  }
  blockHit(strike, kx, kz) {
    const G = this.def.guard;
    // A guard's `bash` (pass 327, the Brute's door): `after` blows in a run on the shield (each within `gap` s of the last)
    // and it answers with its shield bash (a `when: 'braced'` attack) as soon as its turn allows; until then each blow keeps
    // it behind the door at least `hold` s (it doesn't step in to swing through the string). A breaker never counts.
    if (G.bash && !G.breakers.includes(strike.attackId) && !strike.power) {
      this.guardHits = this.blockTime <= G.bash.gap ? this.guardHits + 1 : 1;
      if (this.guardHits >= G.bash.after) this.bashDue = true;
      else { this.stepIn = false; this.cooldown = Math.max(this.cooldown, G.bash.hold); }   // it holds behind the door through the string
    }
    this.loseHp(strike.damage * G.damageMul);
    this.kx += kx * G.knockMul; this.kz += kz * G.knockMul;
    this.clang(); this.blockTime = 0;
    if (this.hp <= 0) { this.hitbox = null; this.setState(ES.DEAD); return { died: true }; }
    if (G.breakers.includes(strike.attackId) && !this.isBoss()) { this.hitbox = null; this.crack = 1; this.setState(ES.STAGGER); return { died: false }; }
    if (this.in('unaware')) this.setState(ES.CHASE);
    if (this.bashDue) {   // the bash answers at once when the crowd allows (else `braced` picks it as the turn comes)
      const b = this.def.attacks.find(a => a.when === 'braced');
      if (b && late.crowd.allows(this, b) && late.crowd.mayStart(this)) { this.yaw = Math.atan2(this.lastFrom.x - this.x, this.lastFrom.z - this.z); this.beginAttack(b); }
    }
    return { died: false, blocked: true };
  }

  // Idle personality layered on top of the base pose, weighted by how idle the enemy is.
  idleLayer(r, ctx, w) {
    if (w <= 0.001) return;
    const t = ctx.t * this.tempo + this.seed;
    // Head turns toward the player now and then.
    const look = ease((Math.sin(t * 0.37) - 0.2) * 1.5);
    const rel = angDiff(Math.atan2(ctx.px - this.x, ctx.pz - this.z), this.yaw);
    r.head.rotation.y += clamp(rel, -1.0, 1.0) * look * w;
    lookup(IDLE_STYLES, this.def.idle || 'none', 'idle style', 'none')(r, t, w);
  }

  // A held wind-up's drawn clock (pass 115, a hit's `hold.creep`): through the hold the body keeps creeping on through its
  // wind-up at `creep` times its pace (slowing to it over CONFIG.enemy.holdCreep.slow s), never frozen; after the hold the
  // rest of the wind-up is drawn over the time left, so the strike lands on the frame it always did. Without `creep` a held
  // wind-up is drawn perfectly still. Drawing only: the hold, the hitbox and the strike's timing are the simulation's.
  // holdH / holdC: seconds held so far and seconds of wind-up crept (cleared with each new hit, and on any client before the
  // hold point); dt is 0 through a hit-pause, as the player's visual clocks.
  creepTime(W, wt, dt) {
    const tH = W.startup * W.hold.at, C = CONFIG.enemy.holdCreep;
    if (!(this.holdLeft > 0) && this.stateTime < tH) { this.holdH = this.holdC = 0; return wt; }   // not there yet: reset
    if (this.holdLeft > 0 || (this.holdH > 0 && wt <= tH)) {   // (the hold's last step leaves the clock at tH once more)
      const rate = W.hold.creep + (1 - W.hold.creep) * Math.max(0, 1 - (this.holdH || 0) / C.slow);
      this.holdH = (this.holdH || 0) + dt; this.holdC = Math.min((this.holdC || 0) + rate * dt, (W.startup - tH) * C.cap);
      return tH + this.holdC;
    }
    const c = this.holdC || 0, left = W.startup - tH;
    return tH + c + (wt - tH) * (left - c) / left;
  }

  pose(tt, ctx) {
    const r = this.rig, d = this.def, E = CONFIG.enemy;
    r.reset(); r.setOpacity(1); r.root.visible = true;
    let warn = 0, glint = -1, heavy = 0;
    const a = this.attack;
    if (this.kneel > 0 && this.alive() && this.state !== ES.EXECUTED) {   // knelt by the Bell of Waking: down over 0.4 s, head bowed, up in the last 0.4 s
      const k = ease(clamp((this.kneelFor - this.kneel) / 0.4, 0, 1)) * ease(clamp(this.kneel / 0.4, 0, 1));
      r.kneel(k); r.lean(0.4 * k); r.head.rotation.x = 0.6 * k;
      r.armR.rotation.x = lerp(-0.4, 0.3, k); r.armL.rotation.x = lerp(-0.1, 0.4, k); r.weapon.rotation.x = lerp(0.5, 1.6, k);
    } else switch (this.state) {
      case ES.CHASE: case ES.PATROL: case ES.RETURN: case ES.SEARCH: r.walk(this.walkPhase, 0.5); r.weightLean(this.vx, this.vz, ctx.yaw, ctx.dt); break;
      case ES.LURK:
        r.crouch(0.38); r.tip.rotation.x = 0.3; r.armL.rotation.x = -0.9; r.armR.rotation.x = -0.7; break;
      case ES.LEAP: r.legL.rotation.x = -0.9; r.kneeL.rotation.x = 1.2; r.legR.rotation.x = 0.4; r.kneeR.rotation.x = 0.6; r.armR.rotation.x = -2.2; r.armL.rotation.x = -1.2; r.tip.rotation.x = 0.3; break;
      case ES.DORMANT: r.tip.rotation.x = -Math.PI / 2; r.armL.rotation.x = r.armR.rotation.x = -0.3; break;
      case ES.RISE: {
        const p = ease(tt / FoeMoves.riseTime(this));
        if (this.def.moves && this.def.moves.hide && this.def.moves.hide.as === 'buried') { r.crouch(0.5 * (1 - p)); r.armL.rotation.x = r.armR.rotation.x = -2.4 * (1 - p); break; }   // bursts up out of the floor, arms first
        r.tip.rotation.x = -Math.PI / 2 * (1 - p); r.legL.rotation.x = -1.2 * Math.sin(p * Math.PI);
        r.kneeL.rotation.x = 1.6 * Math.sin(p * Math.PI); r.armR.rotation.x = lerp(-0.3, -0.4, p); break;
      }
      case ES.WINDUP: case ES.ACTIVE: case ES.RECOVER: {
        // A ground area hit's wind-up (CONFIG.area): the body rises into its pose over the first `held` of it, then holds
        // there, trembling, until it lands, so the strike's moment reads from the body as well as from the floor.
        const W = this.state === ES.WINDUP ? a.hits[this.hitIndex] : null, held = W && !W.burrow && areaHit(a, this.hitIndex);
        const wt = held ? Math.min(W.startup, tt / CONFIG.area.held) : tt;
        if (a.pose) {   // four-phase key poses (js/attack-anim.js) on the attack's own clock
          const at = phaseSpan(a, this.state === ES.WINDUP ? 'windup' : this.state === ES.ACTIVE ? 'active' : 'recovery', this.hitIndex)[0] + (W && W.hold && W.hold.creep ? this.creepTime(W, wt, late.Game.hitstop > 0 ? 0 : Math.min(ctx.dt || 0, 0.1)) : wt);
          glint = poseAttackKeys(r, a, at);
        } else if (this.state === ES.WINDUP) poseAttack(r, a, PHASE.STARTUP, wt / W.startup, this.hitIndex);
        else if (this.state === ES.ACTIVE) poseAttack(r, a, PHASE.ACTIVE, tt / a.hits[this.hitIndex].active, this.hitIndex);
        else poseAttack(r, a, PHASE.RECOVERY, tt / a.recovery, this.hitIndex);
        if (held && wt >= W.startup) {   // the hold's tremble (small and fast; no flash)
          const k = clamp((tt - W.startup * CONFIG.area.held) / 0.15, 0, 1);
          r.spin.rotation.z += Math.sin(tt * 38) * 0.025 * k; r.tip.rotation.x += Math.sin(tt * 31) * 0.015 * k;
        }
        // (pass 453, Batman parity) a blue glow shows exactly while the counter key turns the blow (counterOpen: a boss's from
        // `lead` s before his strike, the one rule the counter reads); a red one through the wind-up, faded in
        if (a.hits[this.hitIndex].echo) { /* an echo's tell is the gilt's own (js/gilt-echo.js) */ }
        else if (canParryHit(a, this.hitIndex)) warn = late.counterOpen(this, late.counterWide(typeof late.Game !== 'undefined' ? late.Game.player : null)) ? 1 : 0;
        else if (this.state === ES.WINDUP) warn = clamp(tt / CONFIG.fx.windupGlowTime, 0, 1);
        if (this.state === ES.WINDUP && a.heavy) heavy = clamp(tt / Math.max(a.hits[this.hitIndex].startup, 0.01), 0, 1);   // pass 96: the body warms through a heavy's wind-up
        break;
      }
      case ES.HURT: flinchPose(r, false, tt / (this.flinchFor || d.flinchTime), tt, this.hitK || 1); break;
      case ES.STAGGER: if (this.gildedFor > 0) flinchPose(r, true, 0.2, 0.12);   // (pass 433) a gilded statue: its pose held (js/gilt.js)
        else if (this.downFor > 0) downPose(r, tt, this.downFor);   // (pass 391) downed by a bell's toll
        else if (this.stunFor > 0) stunReelPose(r, tt, this.stunFor, typeof late.reducedMotion === 'function' && late.reducedMotion());   // (pass 438) the stun: thrown back, then dazed
        else flinchPose(r, true, tt / d.staggerTime, tt);
        break;
      case ES.PARRIED: if (this.panicking && tt >= d.panic.after) {   // (S4) running, on fire: arms flung up and flailing, head back
        r.walk(this.walkPhase, 1); r.lean(0.25); r.head.rotation.x = -0.45 + Math.sin(tt * 17) * 0.12;
        r.armR.rotation.set(-2.7 + Math.sin(tt * 15) * 0.45, 0, -0.35); r.armL.rotation.set(-2.6 + Math.sin(tt * 15 + 2) * 0.45, 0, 0.35);
        break;
      } else {
        // Parried: the weapon flung up and wide, the torso thrown back over a stumbling back foot, wide open (riposte
        // window), then a slow haul back to guard.
        const k = ease(clamp(tt / 0.12, 0, 1)) * (1 - ease((tt - d.parriedTime * 0.6) / (d.parriedTime * 0.4)));
        r.tip.rotation.x = -0.5 * k; r.spin.rotation.y = 0.8 * k; r.spin.rotation.z = Math.sin(tt * 7) * 0.09 * k; r.crouch(0.12 * k);
        r.legR.rotation.x += 0.55 * k; r.kneeR.rotation.x += 0.4 * k; r.legL.rotation.x -= 0.25 * k;
        r.armR.rotation.set(lerp(-0.4, -2.8, k), 0, -1.1 * k); r.armL.rotation.set(lerp(-0.1, 0.6, k), 0, 0.6 * k); r.head.rotation.x = -0.4 * k; break;
      }
      case ES.PHASE: {   // sinks to a knee, head bowed, then rises as the new bar fills
        const T = d.transition || CONFIG.enemy.transition, k = ease(clamp(tt / 0.6, 0, 1)) * (1 - ease(clamp((tt - T * 0.62) / (T * 0.3), 0, 1)));
        r.kneel(k); r.lean(0.35 * k); r.head.rotation.x = 0.55 * k;
        r.armR.rotation.x = lerp(-0.4, 0.25, k); r.weapon.rotation.x = lerp(0.5, 1.5, k);
        r.spin.rotation.z = Math.sin(tt * 3) * 0.03 * k; break;
      }
      case ES.RETREAT: {   // staggers to a knee, then crouches and springs; airborne it tucks; on the wall it stands tall
        const R = this.boss.retreat, t1 = R.kneel, t2 = t1 + this.retreatHop, t3 = t2 + R.wait;
        if (tt < t1) { const k = ease(clamp(tt / 0.4, 0, 1)); r.kneel(k * (1 - ease(clamp((tt - t1 + 0.35) / 0.35, 0, 1)) * 0.5)); r.lean(0.4 * k); r.head.rotation.x = 0.5 * k; r.armR.rotation.x = lerp(-0.4, 0.1, k); }
        else if (tt < t2 || tt >= t3) { r.legL.rotation.x = -1.1; r.kneeL.rotation.x = 1.4; r.legR.rotation.x = 0.5; r.kneeR.rotation.x = 0.9; r.armR.rotation.x = -1.6; r.armL.rotation.x = -1.0; r.tip.rotation.x = 0.35; }
        else { r.head.rotation.x = -0.15; r.armR.rotation.x = -0.25; r.weapon.rotation.x = 0.9; }
        if (tt >= t3) r.setOpacity(1 - clamp((tt - t3) / R.fly, 0, 1));   // fades as it drops out of sight beyond the wall
        break;
      }
      case ES.EXECUTED: late.executedPose(r, this, tt); break;   // js/finisher.js
      case ES.GONE: r.setOpacity(0); r.root.visible = false; break;
      case ES.DEAD: { const fade = d.deathFade || E.deathFade; deathPose(r, tt, fade); r.root.visible = tt < fade; break; }
    }
    if (this.guarding()) {   // shield held up in front: a model's own `guardArm` (pass 55), or the old raised arm
      if (r.guardArm) for (const b in r.guardArm) { const g = r.guardArm[b], bone = r.bones ? r.bones[b] : r[b]; if (bone) bone.rotation.set(g[0], g[1], g[2]); }
      else { r.armL.rotation.x = -0.75; r.armL.rotation.z = -0.25; }
    }
    // Blend idle personality in and out so aggro never pops.
    r.idleW += ((IDLE_BLEND[this.state] || 0) - r.idleW) * (1 - Math.exp(-CONFIG.fx.idleBlendRate * ctx.dt));
    if (this.alive() && this.state !== ES.DORMANT && !this.training) this.idleLayer(r, ctx, r.idleW);
    if (this.recoil > 0) {
      const k = Math.sin(this.recoil * Math.PI) * CONFIG.fx.recoilLean * (this.recoilK || 1);
      r.tip.rotation.x += this.recoilF * k; r.tip.rotation.z += this.recoilS * k * 0.8;
      // A counter's flinch (pass 312b, the judges: "no flinch where the counter lands"): the chest twists off the cut and
      // the head snaps back, as big as the recoil.
      if (this.recoilK > 1) { if (r.chest) r.chest.rotation.y += this.recoilS * k * 0.9; r.head.rotation.x -= k * 0.6; }
    }
    // Turning (tracking the player): the feet lead, the hips and then the chest follow a beat behind.
    if (r.lastYaw !== null && ctx.dt > 0 && this.alive()) {
      const L = ANIM_SETTINGS.turnLag, w = angDiff(ctx.yaw, r.lastYaw) / ctx.dt;
      r.spin.rotation.y -= clamp(w * L.spin, -L.max, L.max);
      if (r.chest) r.chest.rotation.y -= clamp(w * (L.chest - L.spin), -L.max, L.max);
    }
    if (r.anim) r.anim.update(this, tt, ctx, glint);   // a modelled body's secondary motion (js/animator.js), visual only
    r.applyLag(ctx.yaw, Math.hypot(this.vx, this.vz), ctx.dt);
    if (r.grip) {   // a two-handed haft (pass 53): held as the key poses say while she stands, walks and fights; let go to the old pose when thrown about
      r.haftW += ((HAFT_HELD[this.state] ? 1 : 0) - r.haftW) * (1 - Math.exp(-CONFIG.fx.haftBlendRate * ctx.dt));
      r.floorY = this.leaping ? -Infinity : r.root.position.y; r.holdHaft(r.haftW);   // (pass 239) the floor a `weaponFloor` head rests on (the drawn body's, Rig.place); none in a leap's air
    }
    r.setWarning(warn, canParryHit(a, this.hitIndex) ? late.WARN_COLOR : late.ROLL_ONLY_COLOR, warn > 0 && a.hits[this.hitIndex].tell || null);   // blue: a counter turns it; red: none does (this hit; its `signal`, pass 408); on the shield, claw or foot when that strikes
    if (r.edgeTell) r.warnGlow.scale.setScalar(r.edgeTell.size * (1 + heavy * CONFIG.VISUALS.heavyTell.edge));   // (pass 113) a heavy's tell grows on the edge instead of warming the body
    const told = r.tellsGrow && warn > 0 && r.tellGlows[a.hits[this.hitIndex].tell];   // (pass 133) ...or on the claw, hoof or antlers that strike
    if (told) told.scale.setScalar(told.userData.size * (1 + heavy * CONFIG.VISUALS.heavyTell.edge));
    // Held in a Finishing Blow (pass 103): dark in the stopped time, a red flash as the cuts open (js/finisher-fx.js).
    if (this.state === ES.EXECUTED && this.exec) r.setTint((finishColor || (finishColor = new THREE.Color())).setHex(ANIM_SETTINGS.finisherFx.burst.color), this.exec.impact ? this.crack * this.crack * ANIM_SETTINGS.finisherFx.burst.tint : 0);
    // A guard crack's own light is its cracks (js/finisher-fx.js). Pass 312: the body only warms, briefly (it was a gold
    // flood of 1.6 that hid the blow that cracked it, the judges' "dash strike hidden under flashes").
    else if (this.crack > 0) r.setTint(late.CRACK_COLOR, this.crack * this.crack * (this.cracks > 0 ? 0.3 : 0.7));
    else if (heavy > this.tint && !r.edgeTell && !told) r.setTint(heavyColor || (heavyColor = new THREE.Color(CONFIG.VISUALS.heavyTell.color)), heavy * heavy * CONFIG.VISUALS.heavyTell.tint);   // a heavy coming: it will stagger
    else r.setTint(late.HIT_COLOR, this.tint * 0.8 * late.styleLab.hitFlash, true);   // the style's share of it (js/data/styles.js)
    if (r.hum) { const R = this.def.resonance, f = R && this.alive() ? Math.min(1, this.resonance / R.max) : 0;   // pass 68: his bronze glows as the blows fill it
      r.hum.opacity = f * f * (0.75 + 0.25 * Math.sin(ctx.t * (6 + 10 * f))); }
  }
}

// The fires enemies leave on the floor (a hit's `fire`, Enemy.noteFires), every step: here alone (burnInFires), on a client
// for its own body (js/multiplayer.js; each client owns its health), and on the server for its bots (ageFires + fireUnder,
// js/lobby-sim.js). They burn down; a body on the floor in one that has caught (and not untouchable: a roll's
// i-frames, an execution) loses its `dps` a second (the hottest it stands in, never the sum), with the `hazard` tick every
// CONFIG.hazards.tick s; a death in fire goes through Player.die() (`hazardDeath`).
function ageFires(game, dt) {
  for (const e of game.enemies) {
    const L = e.fires; if (!L || !L.length) continue;
    if (!e.alive()) { L.length = 0; continue; }
    for (let i = L.length - 1; i >= 0; i--) if ((L[i].age += dt) >= L[i].time) L.splice(i, 1);
  }
}
// The hottest caught fire this body stands in, or null.
function fireUnder(game, b) {
  if (!b || !b.alive() || !b.grounded || b.invulnerable()) return null;
  const G = CONFIG.groundFire; let hot = null;
  for (const e of game.enemies) {
    const L = e.fires; if (!L) continue;
    for (const f of L) {
      if (f.age < G.kindle || Math.abs(b.y - f.y) >= CONFIG.height.stepUp || Math.hypot(b.x - f.x, b.z - f.z) > f.r + b.radius * 0.5) continue;
      if (!hot || f.dps > hot.dps) hot = f;
    }
  }
  return hot;
}
function burnInFires(game, dt, body, other) {
  ageFires(game, dt);
  for (let k = 0; k < 2; k++) {
    const b = k ? other : body; if (!b) continue;
    const hot = fireUnder(game, b);
    if (!hot) { b.fireTick = 0; continue; }
    if (b.loseHp) b.loseHp(hot.dps * dt); else b.hp = Math.max(0, b.hp - hot.dps * dt);   // Unbroken holds a burn at its floor
    if ((b.fireTick = (b.fireTick || 0) + dt) >= CONFIG.hazards.tick) { b.fireTick -= CONFIG.hazards.tick; b.tint = Math.max(b.tint, 0.5); events.emit('hazard', { hazard: hot, player: b }); }
    if (b.hp <= 0) { b.die(); events.emit('hazardDeath', { hazard: hot, player: b }); }
  }
}

late.register({ get STRONG_KINDS() { return STRONG_KINDS; }, get heavyColor() { return heavyColor; }, set heavyColor(v) { heavyColor = v; }, get finishColor() { return finishColor; }, set finishColor(v) { finishColor = v; }, get attackChance() { return attackChance; }, set attackChance(v) { attackChance = v; }, get isClose() { return isClose; }, get strikesAtOnce() { return strikesAtOnce; }, get reachOf() { return reachOf; }, set reachOf(v) { reachOf = v; }, get REACTIONS() { return REACTIONS; }, get pincerMate() { return pincerMate; }, set pincerMate(v) { pincerMate = v; }, get FOLLOW_IF() { return FOLLOW_IF; }, get pickByChance() { return pickByChance; }, set pickByChance(v) { pickByChance = v; }, get AREA_ATTACKS() { return AREA_ATTACKS; }, get isAreaAttack() { return isAreaAttack; }, set isAreaAttack(v) { isAreaAttack = v; }, get groupedChance() { return groupedChance; }, get AREA_SHAPE() { return AREA_SHAPE; }, get areaShape() { return areaShape; }, set areaShape(v) { areaShape = v; }, get hitReach() { return hitReach; }, set hitReach(v) { hitReach = v; }, get areaDwell() { return areaDwell; }, set areaDwell(v) { areaDwell = v; }, get AREA_HITS() { return AREA_HITS; }, get areaHit() { return areaHit; }, set areaHit(v) { areaHit = v; }, get rushPace() { return rushPace; }, set rushPace(v) { rushPace = v; }, get rushPar() { return rushPar; }, set rushPar(v) { rushPar = v; }, get rushHealth() { return rushHealth; }, set rushHealth(v) { rushHealth = v; }, get pacedChance() { return pacedChance; }, get heavyBlow() { return heavyBlow; }, set heavyBlow(v) { heavyBlow = v; }, get Enemy() { return Enemy; }, get ageFires() { return ageFires; }, set ageFires(v) { ageFires = v; }, get fireUnder() { return fireUnder; }, set fireUnder(v) { fireUnder = v; }, get burnInFires() { return burnInFires; }, set burnInFires(v) { burnInFires = v; } });
export { STRONG_KINDS, heavyColor, finishColor, attackChance, isClose, strikesAtOnce, reachOf, REACTIONS, pincerMate, FOLLOW_IF, pickByChance, AREA_ATTACKS, isAreaAttack, groupedChance, AREA_SHAPE, areaShape, hitReach, areaDwell, AREA_HITS, areaHit, rushPace, rushPar, rushHealth, pacedChance, heavyBlow, Enemy, ageFires, fireUnder, burnInFires };
