// Moved from js/combat.js by tools/migrate/to-modules.mjs.
import { canParryHit, clamp, isInFront, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { clampToWorld, gateBetween } from './character.js';
import { late } from './late.js';
// ============================================================================
// 7. Hitbox helper
// ============================================================================
// What a landed attack carries, built the same way for both sides.
// charge: 0..1 of a held heavy's `charge.hold`, scaling damage and poise up to `charge.mul`.
// A riposte (after a deflect that opened the foe, or a perfect dodge's counter) is a counter: it cracks the foe's guard
// (js/finisher.js).
// An ability's bonus is added when it lands, by whoever owns the enemy (abilityStrike, js/abilities.js).
function makeStrike(attack, riposte = false, charge = 0) {
  const E = CONFIG.enemy, R = (riposte && attack.riposte) || {}, Ch = attack.charge;
  const hitstop = attack.hitstop ?? clamp(E.hitstopBase + attack.damage * E.hitstopScale, 0, E.hitstopMax);
  const mul = Ch ? lerp(1, Ch.mul, charge) : 1, hsMul = Ch ? lerp(1, Ch.hitstopMul, charge) : 1;
  return {
    attackId: attack.id, air: !!attack.air, riposte, rollOnly: !!attack.rollOnly, shove: !!attack.shove, charge,
    damage: attack.damage * (R.damage || 1) * mul, poise: attack.poise * (R.poise || 1) * mul,
    knock: attack.knock, destined: !!attack.destined, heavy: !!attack.heavy, stun: !!attack.stun,
    hitstop: hitstop * (riposte ? CONFIG.parry.riposteHitstop : 1) * hsMul,
    light: !riposte && !attack.heavy && !Ch && attack.feel !== 'heavy' && !(attack.combo && attack.combo.finisher),   // (pass 523) a light blow: its landing pauses only its pair (hitPause)
  };
}
// (pass 523) A hit-pause. A light blow that lands in solo play pauses only its attacker and the body it struck, for at most
// CONFIG.enemy.lightHitstop s; everything else (a heavy, a parry, a counter, a finisher, a blocked blow, a boss's team, online)
// holds the whole world for `time` s, as before. A bot's own world passes no `localHits`, so it keeps the world pause too.
function hitPause(game, time, light, attacker, target) {
  const net = typeof late.multiplayer !== 'undefined' && late.multiplayer.active();
  if (light && game.localHits && !net) {
    const t = Math.min(time, CONFIG.enemy.lightHitstop);
    attacker.localHit = Math.max(attacker.localHit || 0, t); target.localHit = Math.max(target.localHit || 0, t);
    return;
  }
  game.hitstop = Math.max(game.hitstop, time);
}
// A body in its own local hit-pause this step: it holds still (its update is skipped) and the pause runs down. True if held.
function localPause(b, dt) {
  if (!(b.localHit > 0)) return false;
  b.localHit = Math.max(0, b.localHit - dt);
  return true;
}
// An oriented box in the owner's frame, tested against a target's upright body cylinder.
// `anchor` (a hit's `echo`, Enemy.makeHitbox): { cut, home, time } places the box where the owner stood and faced at `cut`
// instead of where it is now; with `home` it slides from there back to the owner over `time` s of the strike.
// A `bolt` anchor (pass 48) is the same, a spot the storm strikes (Enemy.noteBolt).
// `lines` (a hit's `erupt`, Enemy.makeHitbox): the floor's open seams [{ x0, z0, x1, z1, y }], each a wall of fire
// CONFIG.seams.width wide and `height` tall along it, instead of the box.
class Hitbox {
  constructor(owner, box, payload, anchor = null, lines = null, lineSpec = null) {
    this.owner = owner; this.box = box; this.payload = payload; this.hit = new Set(); this.anchor = anchor; this.lines = lines; this.lineSpec = lineSpec;
    this.weighed = null; this.dodged = false;   // the dash it was last weighed against (Player.dashNo), and whether it was dodged (resolveCombat)
    this.no = owner.attackNo; this.hitNo = owner.hitIndex;   // the blow it was made for (online, attackNo is the server's serial: js/net-view.js)
    this.x = 0; this.y = 0; this.z = 0; this.yaw = 0; this.near = { x: 0, y: 0, z: 0 };
  }
  // The frame the box sits in this step (no allocation: it is read on every step).
  place() {
    const o = this.owner, A = this.anchor;
    if (!A) { this.x = o.x; this.y = o.y; this.z = o.z; this.yaw = o.yaw; return this; }
    const k = A.home ? clamp(o.stateTime / Math.max(0.01, A.time), 0, 1) : 0;
    this.x = lerp(A.cut.x, o.x, k); this.y = lerp(A.cut.y, o.y, k); this.z = lerp(A.cut.z, o.z, k); this.yaw = A.cut.yaw;
    return this;
  }
  center() {
    if (this.lines) return this.near;   // where the last seam it was tested against came nearest
    const f = this.place(), b = this.box;
    return { x: f.x + Math.sin(f.yaw) * b.fwd, y: f.y + b.y, z: f.z + Math.cos(f.yaw) * b.fwd };
  }
  // `extra` (m): how much further off the target's body is kept than its radius says (a riot's foe on a foe, js/riot.js reach).
  overlaps(target, extra = 0) {
    if (this.hit.has(target)) return false;
    if (this.box.ground && !target.grounded) return false;   // a shockwave along the floor (`ground`): anyone in the air is clear of it
    if (this.lines) return this.overlapsSeams(target, extra);
    const o = this.place(), b = this.box, s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    const dx = target.x - o.x, dz = target.z - o.z;
    const lz = dx * s + dz * c - b.fwd, lx = dz * s - dx * c;
    if (b.ring) {   // an expanding ring round the box's centre: from `from` to `to` m over `time` s of the strike, `width` m thick
      const R = b.ring, r = lerp(R.from, R.to, clamp(this.owner.stateTime / R.time, 0, 1));
      if (Math.abs(Math.hypot(lx, lz) - r) > R.width / 2 + target.radius + extra) return false;
    } else if (b.round) {   // a round burst (pass 93): a disc `w` m across round the box's centre
      if (Math.hypot(lx, lz) > b.w / 2 + target.radius + extra) return false;
    } else {
      // (pass 397) a parried foe's reel (`reel`, Enemy.reelOut) keeps bodies that much further off: its figure is hit there
      const ex = lx - clamp(lx, -b.w / 2, b.w / 2), ez = lz - clamp(lz, -b.d / 2, b.d / 2), tr = target.radius + (target.reelOut ? target.reelOut() : 0) + extra;
      if (ex * ex + ez * ez > tr * tr) return false;
    }
    const y0 = o.y + b.y - b.h / 2, y1 = o.y + b.y + b.h / 2;
    return y1 > target.y && y0 < target.y + target.height;
  }
  // Any open seam or prism beam whose volume holds the target's body: within half its width of the line, above its floor.
  overlapsSeams(target, extra = 0) {
    const S = this.lineSpec || CONFIG.seams, reach = S.width / 2 + target.radius + extra;
    for (const L of this.lines) {
      const ax = L.x1 - L.x0, az = L.z1 - L.z0, len2 = ax * ax + az * az || 1;
      const t = clamp(((target.x - L.x0) * ax + (target.z - L.z0) * az) / len2, 0, 1), px = L.x0 + ax * t, pz = L.z0 + az * t;
      if (Math.hypot(target.x - px, target.z - pz) > reach || target.y > L.y + S.height || target.y + target.height < L.y - 0.3) continue;
      this.near.x = px; this.near.y = L.y + 1; this.near.z = pz;
      return true;
    }
    return false;
  }
  markHit(target) { this.hit.add(target); }
}

// ============================================================================
// 8. resolveCombat
// ============================================================================
// The counter window is the blue sign (pass 453, Batman parity: "the counter window is literally as long as the
// indicator is visible"). True while e's blow can be countered by its timing alone, the one rule the sign over a foe's
// head (js/signal-signs.js), a boss's blue weapon glow (Enemy render) and the counter itself (parryTiming) all read: a
// foe that is no boss from the wind-up's first frame until `hold` s into its strike; a boss from `lead` s before
// the strike (real seconds: a fast boss's wind-up clock runs quicker) until `grace` s into it. `wide`: Keen Eye.
function counterOpen(e, wide = 1) {
  if (!e.attack || !canParryHit(e.attack, e.hitIndex)) return false;
  const P = CONFIG.parry;
  if (!e.isBoss()) return e.state === ES.WINDUP || e.state === ES.ACTIVE && e.stateTime < P.hold * wide;
  if (e.state === ES.WINDUP) return (e.attack.hits[e.hitIndex].startup - e.stateTime) / e.windupRate() <= P.lead * wide;
  return e.state === ES.ACTIVE && e.stateTime <= P.grace * wide;
}
const counterWide = p => 1 + (p && p.kit && p.kit.mods && p.kit.mods.parryWindow || 0);   // Keen Eye widens both edges

// Seconds until enemy e's current strike goes active (negative once active) if the player could parry
// it now, allowing `extra` s of look-ahead; null if the strike is not parryable from here.
function parryTiming(p, e, extra) {
  const P = CONFIG.parry, wide = counterWide(p);
  let rem;
  if (!canParryHit(e.attack, e.hitIndex)) return null;   // roll-only, bolts, `noParry` (blockable), a gilt echo or a wall of fire: cannot be parried
  // (pass 408, freeflow) a foe that is no boss: a tapped counter turns his blue sign any time it shows, from any side,
  // in reach. (pass 453) A boss the same while his blue glow shows, in front and in his blow's reach. Iron Stance's and
  // Oath Guard's untimed deflects, and Keen Eye's ring, look ahead by `extra` on a boss too.
  if (!e.isBoss()) {
    if (gateBetween(p, e) || Math.hypot(e.x - p.x, e.z - p.z) - e.radius > P.counterRange) return null;
    if (!counterOpen(e, wide)) return null;
    return e.state === ES.WINDUP ? (e.attack.hits[e.hitIndex].startup - e.stateTime) / e.windupRate() : -e.stateTime;
  }
  // In real seconds: a fast boss's wind-up clock runs quicker (Enemy.windupRate), and the lead must not shrink with it
  // (pass 203, PLAN R2: it fell to 0.078 s at fight 40).
  if (e.state === ES.WINDUP) rem = (e.attack.hits[e.hitIndex].startup - e.stateTime) / e.windupRate();
  else if (e.state === ES.ACTIVE) rem = -e.stateTime;
  else return null;
  if (rem > P.lead * wide + extra || rem < -P.grace * wide) return null;
  if (!(p.perk && p.perk.oath > 0) && !isInFront(p, e.x, e.z) || gateBetween(p, e)) return null;   // same front rule as blocking (Oath Guard turns blows from any side)
  // Its reach either way (pass 133: a kick behind, `fwd` below 0, is parried from behind).
  const b = e.attack.box;
  if (Math.hypot(e.x - p.x, e.z - p.z) > Math.abs(b.fwd) + b.d / 2 + p.radius + P.reach) return null;
  return rem;
}
// The blow the counter key turns now, or null: of every blow p could counter at this moment (parryTiming), the one
// that lands first.
function counterTarget(p, enemies) {
  let target = null, soonest = Infinity;
  for (const e of enemies) { if (!e.alive()) continue; const t = parryTiming(p, e, 0); if (t !== null && t < soonest) { soonest = t; target = e; } }
  return target;
}

// Which blow of an enemy's is under way: its attack's number (online, the server's serial) and the hit within it.
const blowKey = e => (e.attackNo || 0) * 64 + (e.hitIndex || 0);
// A deflect can come from the guard or from standing free (a tap already released). Iron Stance (a pressed Guard,
// `perk.stance` s left) deflects every blow a guard could, untimed, mid-swing or drinking too.
const STANCE_STATES = new Set([PS.BLOCK, PS.ATTACK, PS.USE_ITEM]);
const canDeflectNow = p => p.alive() && (p.deflect > 0 && (p.state === PS.BLOCK || p.isFree()) ||
  p.perk && (p.perk.stance > 0 || p.perk.oath > 0) && (p.isFree() || STANCE_STATES.has(p.state)));   // Oath Guard: the same, from any side

// A perfect dodge (pass 85; pass 98, Aleix's bug: the cue fired, then the blow it announced landed). Decided on the
// first frame the dash's i-frames meet a blow, so the cue is instant: a dodge only if the blow ends no later than the
// i-frames (sim time on both sides; hitstop and slow motion pause both). Else nothing is cued: the blow lands when the
// i-frames run out, or misses plainly if the dash carries out of its reach first.
function dashOutlasts(p, hb) {
  const e = hb.owner, h = e.hitbox === hb && e.state === ES.ACTIVE && e.attack ? e.attack.hits[e.hitIndex] : null;
  if (!h) return true;   // a blow of no known length: as before, dodged
  // Counted in whole steps, as both live: the blow is out on the next `more` steps (while stateTime < active), and the
  // dash must still be untouchable on the last of them.
  const S = CONFIG.step, more = Math.max(0, Math.ceil((h.active - e.stateTime) / S - 1e-6) - 1);
  return p.iFramesLeft() - more * S > 1e-6;
}
// The dodge counts: the blow is marked as having missed this player, so it can never land on them afterwards (what the
// cue promised holds, even past the i-frames), and the next blow within CONFIG.player.counterTime s is a counter (a
// riposte), drawn with a beat of slow motion.
function perfectDodge(p, hb) {
  hb.dodged = true; hb.markHit(p);
  p.openCounter(CONFIG.player.counterTime, 'dodge', hb.owner);
  p.gainMight(CONFIG.might.dodge);   // (pass 531) a perfect dodge fills Might
  if (hb.owner.dashedThroughBy) hb.owner.dashedThroughBy();   // a boss recovers longer from it (CONFIG.bossMove.dodged)
  const no = hb.owner.attackNo || 0;   // the number keys fill once an attack dodged, as the server counts it online
  if (p.dodgeGainBy !== hb.owner || p.dodgeGainNo !== no) { p.dodgeGainBy = hb.owner; p.dodgeGainNo = no; p.gainCharge(CONFIG.abilities.press.gain.dodge); }
  events.emit('dodge', { attacker: hb.owner, strike: hb.payload, player: p });
  if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) late.multiplayer.dodged(hb.owner);   // the server allows the counter (still mid-dash)
  // Counterstep: once a cooldown, the counter longer (as the server grants it: js/lobby-sim.js stepDodge) and a step
  // round the attacker's back where there is room for one.
  const step = p.kit.perks['dodge/flashBehind'];
  if (step && p.perk.step <= 0) { p.perk.step = step.cooldown; p.riposte = Math.max(p.riposte, step.window); p.flashBehind(hb.owner); }
  late.abilityReport(p, 'dodge', { enemy: hb.owner });
}

// An enemy's blow met this player (pass 77: an attack's `learns`; pass 203: no long recovery for a blow that landed).
// Online the server hears it from this player, whatever the attack: a teammate's perfect dodge of the same blow
// must not give the boss the long recovery. A bolt, seam or fire that lands after its owner moved on to its next blow
// says nothing of that blow (pass 209).
function blowLanded(hb) {
  const e = hb.owner;
  if (hb.no !== e.attackNo || hb.hitNo !== e.hitIndex) return;
  e.landedOn();
  if (e.attack && typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) late.multiplayer.landed(e);
}

// A blow turned: by the counter key (Player.counterPress, instant) or an armed deflect (a bot's hands, Iron Stance, Oath
// Guard; resolveCombat). The deflect and its counter's opening, its posture, its points and its events.
function deflectBlow(game, p, target, tapped = false) {
  const P = CONFIG.parry;
  const key = blowKey(target);
  // Iron Stance's own deflect (not blocking or tapping): the Guard key gets nothing from it, or the stance refills itself.
  const untimed = !tapped && !(p.deflect > 0 && (p.state === PS.BLOCK || p.isFree()));
  const net = typeof late.multiplayer !== 'undefined' && late.multiplayer.active(), db = p.deflectedBlow;
  const again = !!db && db.enemy === target && db.key === key;   // a stance deflecting the same blow step after step
  const res = net ? late.multiplayer.parry(target, untimed) : target.getDeflected();
  if (!net && res.opened && target.state === ES.PARRIED) target.throwClear(p);   // (pass 453) thrown clear (the server's own: Simulation.parry)
  // Every deflect builds posture (pass 319; pass 312: a string deflected to its last blow cracks the guard), once a
  // blow; online the server does (Simulation.parry).
  if (!net && !again) late.deflectPosture(target, p, res.last);
  p.deflected(target, key, res.opened);
  p.gainCharge(CONFIG.abilities.press.gain.deflect + late.abilityKeysFor(p.kit, 'parry'), untimed ? 'guard' : null);   // Kindling's too
  if (untimed && p.perk.stance > 0) events.emit('abilityPerk', { body: p, perk: 'stance/deflect', target });   // Oath Guard's answers are its own
  game.hitstop = Math.max(game.hitstop, P.hitstop * (res.opened ? 1.3 : 1));
  events.emit('parry', { target, player: p, opened: res.opened });
  if (p.perk) late.abilityParried(p, target);   // Iron Mercy, Ringing Steel, Kindling
  late.abilityReport(p, 'parry', { enemy: target });
  return res.opened;
}

// Order each step: deflect, then player hitboxes against enemies, then enemy hitboxes against the player.
// Damage itself lives in Player.takeHit / Enemy.takeHit; effects listen to the events.
function resolveCombat(game) {
  const p = game.player, P = CONFIG.parry;
  const live = game.enemies.filter(e => e.alive());
  const contact = (hb, target) => {
    const c = hb.center();
    return { x: (c.x + target.x) / 2, y: clamp(c.y, target.y + 0.3, target.y + target.height - 0.2), z: (c.z + target.z) / 2 };
  };
  // 0. Deflect (the `parry` event and claim keep the old name), before any damage: only the blow that lands first.
  // A deflected blow never lands, and every deflect opens a counter (the last blow of a string also leaves the foe open).
  if (canDeflectNow(p)) { const target = counterTarget(p, live); if (target) deflectBlow(game, p, target); }
  // 1. Player hitboxes against enemy bodies.
  const playerHits = p.hitbox && !(p.localHit > 0) ? live.filter(e => !e.invulnerable() && p.hitbox.overlaps(e) && !gateBetween(p, e)) : [];   // a boss between phases: blows pass through
  // 2. Enemy hitboxes against the player's body.
  const enemyHits = p.alive() ? live.filter(e => e.hitbox && !(e.frozen > 0) && !(e.localHit > 0) &&e.hitbox.overlaps(p) && !gateBetween(e, p)).map(e => e.hitbox) : [];   // stopped in time: harmless
  // 3. Apply damage, knockback and stagger (an enemy's poise; the player's flinch or a heavy's stagger).
  let bounced = null;
  for (const e of playerHits) {
    if (!p.hitbox) break;   // the blow ended on an earlier foe (a Finishing Blow began on one of a pair, pass 168)
    const net = typeof late.multiplayer !== 'undefined' && late.multiplayer.active(), base = p.hitbox.payload;
    const strike = late.abilityStrike(p.kit, p.perk, e, net ? base : late.abilityOwlStrike(e, base));   // the kit's bonus and an owl's mark (online: the server's own)
    p.hitbox.markHit(e);
    const cracks = e.cracks, stunned = e.isBoss() && e.state === ES.STAGGER;   // a boss reeling from a stun: the opening heals (pass 409)
    const res = net ? late.multiplayer.hit(e, base) : e.takeHit(strike, p);
    // rally: landing blows wins back lost health (CONFIG.rally); (pass 420) the combo climbs. (pass 458) The stun only keeps
    // the combo going: it wins no health back and counts nothing toward the takedown, so it opens a fight and never carries it.
    if (!res.blocked && strike.stun) p.comboIdle = 0;
    else if (!res.blocked) { p.rallyLanded(strike, e, stunned); p.comboLanded(e); }
    if (!net) late.abilityOwlLanded(e, strike, res);
    // Enemy contacts were captured before this hit. A landed counter cancels that blow even in this same step;
    // ordinary simultaneous swings still trade. The server also cancels the string for every teammate.
    if (strike.riposte && !strike.power && !res.blocked)
      for (let i = enemyHits.length - 1; i >= 0; i--) if (enemyHits[i].owner === e) enemyHits.splice(i, 1);
    hitPause(game, res.blocked ? CONFIG.player.rebound.hitstop : strike.hitstop, !res.blocked && strike.light, p, e);
    if (res.blocked) late.abilityBlocked(p.perk, e, strike);
    events.emit('strike', { strike, attacker: p, target: e, at: contact(p.hitbox, e), blocked: !!res.blocked });
    if (strike.venge) events.emit('abilityPerk', { body: p, perk: 'empower', target: e });   // Vengeance
    if (strike.calm) events.emit('abilityPerk', { body: p, perk: 'unhurt/empower', target: e });   // Patience
    if (strike.cracked && !res.blocked) events.emit('abilityPerk', { body: p, perk: 'cracked/damage', target: e });   // Opportunist
    if (strike.glint) events.emit('abilityPerk', { body: p, perk: 'glint/spent', target: e });   // Glint (a common's: no camera kick)
    if (!res.blocked && !strike.stun && p.kit !== late.NO_KIT) {   // (pass 458) the stun feeds no kit: no charge, no perk's heal
      p.gainCharge(late.pressGain(strike));
      late.abilityLanded(p, strike);
      if (strike.charge >= 1 && !strike.air) late.abilityReport(p, 'fullHeavy', { enemy: e });   // Storm King
      late.abilityReport(p, 'hits', { enemy: e, strike });   // Static Edge, Gale Crescent, an Ember Twin's echo
      const a = PLAYER_DEF.moveset.attacks[strike.attackId];
      if (a && a.stringEnd) late.abilityReport(p, 'stringEnd', { enemy: e, strike });   // Ember Lick
      if (a && (a.id === PLAYER_DEF.moveset.dash.light || a.id === PLAYER_DEF.moveset.dash.heavy)) late.abilityReport(p, 'dashStrike', { enemy: e, strike });   // Petal Cut
    }
    if (strike.riposte && !res.blocked) { late.abilityReport(p, 'counter', { enemy: e }); if (p.gainMight) p.gainMight(CONFIG.might.counter); }   // a counter landed (Pyre, Breaker's mark); (pass 531) and fills Might
    if (!net && e.cracks > cracks) late.abilityReport(p, 'crack', { enemy: e });   // Shatter Guard (online: the server sees the crack)
    if (res.opened) p.openCounter(CONFIG.parry.riposteTime, 'break', e);   // a stance broken, a wind-up faltered: open
    if (res.finisher) late.finisher.start(p, e);   // the counter on a guard cracked to the last (online: the server grants it)
    if (res.blocked && !res.opened && !res.glance) bounced = e;   // (pass 447) through glass in the dark: no bounce
  }
  // The clang (pass 316): a blow a guard turned bounces off it, once every body it met this step has been struck.
  if (bounced && p.hitbox) p.rebound(bounced);
  for (const hb of enemyHits) {
    if (!p.alive()) continue;
    const db = p.deflectedBlow;
    if (db && db.enemy === hb.owner && db.key === blowKey(hb.owner)) { hb.markHit(p); continue; }   // turned aside by a deflect
    if (p.invulnerable()) {   // dashed through: the hitbox stays live (it can catch the end of the dash)
      // Weighed once, on the first frame they meet. A Finishing Blow's untouchable time, or Counterstep's step, is no dodge.
      if (p.state === PS.ROLL && !p.blink && !p.vanished() && hb.weighed !== p.dashNo) { hb.weighed = p.dashNo; if (dashOutlasts(p, hb)) perfectDodge(p, hb); }
      continue;
    }
    // Moon Dome: a blast whose origin is outside a dome breaks on its skin before it reaches a body inside (a blow struck
    // from inside lands). Its origin: where a wall of fire came nearest, where a storm's bolt fell, else the striker.
    const area = isAreaHitbox(hb);
    if (area && late.abilityDomes.list.length) {
      const o = hb.lines ? hb.near : hb.anchor && hb.anchor.bolt ? hb.anchor.cut : hb.owner, dome = late.abilityDomes.shelter(p, o.x, o.y ?? p.y, o.z);
      if (dome) { hb.markHit(p); blowLanded(hb); events.emit('abilityPerk', { body: p, perk: 'dome/stop', dome, at: { x: o.x, y: p.y + 1, z: o.z } }); continue; }   // (met, as a guard: nothing escaped to learn from)
    }
    hb.markHit(p);   // (a blow dodged is marked too, so the counter out of it is never caught by it: perfectDodge)
    blowLanded(hb);
    // A wall of fire pushes away from its seam, a bolt from where it fell, not from him.
    const res = p.takeHit(hb.payload, hb.lines ? hb.near : hb.anchor && hb.anchor.bolt ? hb.anchor.cut : hb.owner, { enemy: hb.owner, shot: false, area });
    if (res.warded || res.answered) continue;   // Mirror Ward, Waiting Blade: nothing reached the body (no blood, lifesteal or hurt; their own cues)
    // Thorn Guard: a blow on the raised guard from an enemy close enough to be pricked (not a bolt or a wall of fire).
    if (res.blocked && !hb.lines && !(hb.anchor && hb.anchor.bolt) && hb.owner.alive && hb.owner.alive()
      && Math.hypot(hb.owner.x - p.x, hb.owner.z - p.z) - (hb.owner.radius || 0) <= CONFIG.abilities.commons.thornReach)
      late.abilityReport(p, 'block', { enemy: hb.owner });
    if (hb.owner.def && hb.owner.def.lifesteal) {
      if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) late.multiplayer.lifesteal(hb.owner);
      else hb.owner.lifesteal();
    }
    hitPause(game, res.blocked ? CONFIG.block.hitstop : hb.payload.hitstop, !area && !res.blocked && hb.payload.light, hb.owner, p);
    events.emit('strike', { strike: hb.payload, attacker: hb.owner, target: p, at: contact(hb, p), blocked: res.blocked, plated: res.plated, rooted: res.rooted });
  }
}

// A blast rather than a blow (Moon Dome stops it from outside; Waiting Blade never answers it): a wall of fire, a storm's
// bolt, a ring or a round burst, or a box at least CONFIG.aggro.areaWidth wide.
function isAreaHitbox(hb) {
  const b = hb.box;
  return !!(hb.lines || (hb.anchor && hb.anchor.bolt) || (b && (b.ring || b.round || b.w >= CONFIG.aggro.areaWidth)));
}
// Boss team combat uses the same hitboxes, shields, damage and phase transitions as a duel.
// Capture active hitboxes before applying damage so simultaneous opposing swings can trade.
function applyEnemyStrike(game, strike, attacker, target, at, projectile = false, from = attacker) {
  const res = target.takeHit(strike, from);
  if (attacker.def.lifesteal) attacker.lifesteal();
  game.hitstop = Math.max(game.hitstop, res.blocked ? CONFIG.block.hitstop : strike.hitstop);
  events.emit('strike', { strike, attacker, target, at, blocked: !!res.blocked, plated: res.plated, rooted: res.rooted, projectile });
  return res;
}
function resolveTeamCombat(game) {
  const hits = [];
  for (const e of game.enemies) if (e.alive() && e.hitbox) {
    const hb = e.hitbox;
    for (const target of game.enemies) if (target !== e && target.team !== e.team && target.alive() &&
      !target.invulnerable() && hb.overlaps(target) && !gateBetween(e, target)) hits.push({ hb, target });
  }
  for (const { hb, target } of hits) {
    if (!target.alive() || target.invulnerable()) continue;
    hb.markHit(target); hb.owner.landed = true;
    const c = hb.center(), at = { x: (c.x + target.x) / 2, y: clamp(c.y, target.y + 0.3, target.y + target.height - 0.2), z: (c.z + target.z) / 2 };
    applyEnemyStrike(game, hb.payload, hb.owner, target, at);
  }
}

// Bodies cannot overlap; enemies barely give way to the player, and dummies never do.
// (pass 268) A body in a move that throws its figure forward past its feet (the player's dash and blows, `bodyAhead`)
// stands that much further off what is in front of it, so the drawn figures never meet inside each other (the glitch
// sweep, tools/glitch-sweep.cjs: the player's dash drawn 0.4-1 m into a Torchboy's chest).
// (pass 499) a foe thrown off balance (parried, staggered, recovering, hurt) draws its figure round its whole body, not
// only the way it faces: a hound that had turned its back on the player still drew its lean 1.5 m into him, and its sim
// body let it stand at 0.
const OFF_BALANCE = [ES.PARRIED, ES.STAGGER, ES.RECOVER, ES.HURT];
function aheadInto(body, tx, tz, d) {
  const k = body.bodyAhead ? body.bodyAhead() : 0;
  if (!(k > 0) || !(d > 1e-4)) return 0;
  if (body.def && OFF_BALANCE.includes(body.state)) return k;
  return k * Math.max(0, (Math.sin(body.yaw) * tx + Math.cos(body.yaw) * tz) / d);
}
// (pass 305, docs/combat-feel-2026-12-04.md) A blow's lean only stops the striker closing: a swing begun in contact slid
// him back at 2 m/s, a hop at the moment of striking. It holds him where the step began (`px`, `pz`: Player.savePrev),
// so a blow begun further off still stands off by the whole lean, and nothing is shoved out of reach.
function blowLean(a, b, la, r) {
  if (!(la > 0) || !a.leanShoves || !a.leanShoves() || a.px === undefined) return la;
  return Math.max(0, Math.min(la, Math.hypot(a.px - b.x, a.pz - b.z) - r));
}
function separatePair(a, b, shareA) {
  if (b.immovable || (b.def && b.def.rooted) || b.pinned > 0) shareA = 1; else if (a.immovable || (a.def && a.def.rooted) || a.pinned > 0) shareA = 0;   // a rooted phase (pass 50) and a pinned enemy (abilityPin) are not shoved
  // (pass 453, Batman parity: bodies never overlap) a fallen foe is a corpse that the living give way to: it stays put and
  // a live body (the player too) is moved clear of it; two corpses are left to lie as they fell.
  const deadA = !a.alive(), deadB = !b.alive();
  // (pass 463) a body that is not drawn blocks nobody: a GONE foe, a corpse past its death fade, a culled or buried foe (solidBody)
  if (!(a.solidBody ? a.solidBody() : true) || !(b.solidBody ? b.solidBody() : true) || (deadA && deadB)) return;
  if (deadA) { if (shareA === 1) return; shareA = 0; } else if (deadB) { if (shareA === 0) return; shareA = 1; }
  if (Math.abs(a.y - b.y) >= Math.min(a.height, b.height)) return;
  if (a.phasing) return;   // a flash step passes through (Player.flashMove)
  if ((a.burrowed && a.burrowed()) || (b.burrowed && b.burrowed())) return;   // under the floor (a hit's `burrow`)
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), r = (a.bodyRadius ?? a.radius) + (b.bodyRadius ?? b.radius);
  const min = r + blowLean(a, b, aheadInto(a, -dx, -dz, d), r) + blowLean(b, a, aheadInto(b, dx, dz, d), r);
  if (d >= min) return;
  const nx = d > 1e-4 ? dx / d : Math.sin(b.yaw), nz = d > 1e-4 ? dz / d : Math.cos(b.yaw), push = min - d;
  // (pass 436) a big shove (a foe landing on you) goes in steps no longer than a rail is thick, each one collided: in one
  // jump it carried a body clean past a deck's rail into the sea (collideSolids only resolves an overlap)
  const n = Math.max(1, Math.ceil(push * Math.max(shareA, 1 - shareA) / CONFIG.height.railThickness)), k = push / n;
  for (let i = 0; i < n; i++) {
    a.x += nx * k * shareA; a.z += nz * k * shareA; b.x -= nx * k * (1 - shareA); b.z -= nz * k * (1 - shareA);
    clampToWorld(a); clampToWorld(b);
  }
}
function separateBodies(p, enemies) {
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].state !== ES.EXECUTED) separatePair(p, enemies[i], 0.85);   // held through a Finishing Blow: the striker steps through it
    for (let j = i + 1; j < enemies.length; j++) separatePair(enemies[i], enemies[j], 0.5);
  }
}

late.register({ get makeStrike() { return makeStrike; }, set makeStrike(v) { makeStrike = v; }, get hitPause() { return hitPause; }, set hitPause(v) { hitPause = v; }, get localPause() { return localPause; }, set localPause(v) { localPause = v; }, get Hitbox() { return Hitbox; }, get counterOpen() { return counterOpen; }, set counterOpen(v) { counterOpen = v; }, get counterWide() { return counterWide; }, get parryTiming() { return parryTiming; }, set parryTiming(v) { parryTiming = v; }, get counterTarget() { return counterTarget; }, set counterTarget(v) { counterTarget = v; }, get blowKey() { return blowKey; }, get STANCE_STATES() { return STANCE_STATES; }, get canDeflectNow() { return canDeflectNow; }, get dashOutlasts() { return dashOutlasts; }, set dashOutlasts(v) { dashOutlasts = v; }, get perfectDodge() { return perfectDodge; }, set perfectDodge(v) { perfectDodge = v; }, get blowLanded() { return blowLanded; }, set blowLanded(v) { blowLanded = v; }, get deflectBlow() { return deflectBlow; }, set deflectBlow(v) { deflectBlow = v; }, get resolveCombat() { return resolveCombat; }, set resolveCombat(v) { resolveCombat = v; }, get isAreaHitbox() { return isAreaHitbox; }, set isAreaHitbox(v) { isAreaHitbox = v; }, get applyEnemyStrike() { return applyEnemyStrike; }, set applyEnemyStrike(v) { applyEnemyStrike = v; }, get resolveTeamCombat() { return resolveTeamCombat; }, set resolveTeamCombat(v) { resolveTeamCombat = v; }, get OFF_BALANCE() { return OFF_BALANCE; }, get aheadInto() { return aheadInto; }, set aheadInto(v) { aheadInto = v; }, get blowLean() { return blowLean; }, set blowLean(v) { blowLean = v; }, get separatePair() { return separatePair; }, set separatePair(v) { separatePair = v; }, get separateBodies() { return separateBodies; }, set separateBodies(v) { separateBodies = v; } });
export { makeStrike, hitPause, localPause, Hitbox, counterOpen, counterWide, parryTiming, counterTarget, blowKey, STANCE_STATES, canDeflectNow, dashOutlasts, perfectDodge, blowLanded, deflectBlow, resolveCombat, isAreaHitbox, applyEnemyStrike, resolveTeamCombat, OFF_BALANCE, aheadInto, blowLean, separatePair, separateBodies };
