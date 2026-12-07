// Moved from js/net-view.js by tools/migrate/to-modules.mjs.
import { angDiff, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { ArenaNet } from './net-protocol.js';
import { PLAYER_DEF } from './data/player.js';
import { ABILITY_BY_ID } from './data/abilities.js';
import { ES, PHASE, PS } from './states.js';
import { events } from './events.js';
import { ABILITY_KEYS, abilityDomes, abilityPools } from './abilities.js';
import { projectiles } from './projectiles.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The server's state put on bodies (drawing only)
// ============================================================================
// One place that turns a snapshot's enemy and a teammate's pose into what the renderer draws, shared by the online
// client (js/multiplayer.js) and the replay viewer (js/replay.js), so a replay looks exactly like the match.
// `ctx`: { self (this browser's player id, or null), bodyOf(id) (a player's body, or null) }.
// Boss Rush's fight as the HUD and the kill moment see it: the replay's while one plays, else the online run's.
const rushNow = () => (typeof late.replayView !== 'undefined' && late.replayView.rush) || (typeof late.multiplayer !== 'undefined' && late.multiplayer.rush) || null;
// The powers whose word reaches browsers with no live enemy to name: a stance's draw, a husk, a dash's line, a finished
// enemy's suns, Fourfold's keys, a shade clone called on no one.
// The Ultimates told with no enemy: Cataclysm and Great Wave always (they strike a place), Sky Blade and Black Star when
// their enemy died before they landed (pass 157: Cataclysm was never drawn online, its test calling netView.ability).
const NET_FREE_POWERS = new Set(['iai', 'husk', 'lightningDash', 'sunLines', 'refillKeys', 'shadeClone', 'quake', 'greatWave', 'skyBlade', 'blackStar', 'inkWorld', 'worldCut', 'colossus', 'legion', 'scarfBlade', 'oathShield']);
const netView = {
  // One enemy at `alpha` between snapshot values `s` and `q`; `since` s after `s` was taken (its clock runs on).
  enemy(e, s, q, alpha, since, ctx) {
    const priorState = e.state;
    if (e.phase !== s.phase && s.phase >= 0 && e.phaseIds && s.phase < e.phaseIds.length) e.enterPhase(s.phase);   // a stand-in (an old replay) has fewer
    e.x = lerp(s.x, q.x, alpha); e.y = lerp(s.y, q.y, alpha); e.z = lerp(s.z, q.z, alpha);
    e.yaw = s.yaw + angDiff(q.yaw, s.yaw) * alpha;
    e.state = s.state;
    if (s.state === ES.STAGGER && priorState !== ES.STAGGER) e.stuns = (e.stuns || 0) + 1;   // (pass 409) a stun's opening heals once (Player.rallyLanded)
    e.stateTime = s.state === q.state && s.serial === q.serial && s.hitIndex === q.hitIndex
      ? lerp(s.stateTime, q.stateTime, alpha) : s.stateTime + Math.max(0, since);
    e.holdLeft = s.holdLeft; e.retreatHop = s.retreatHop; e.blinkLeft = s.blinkLeft;
    e.vx = s.vx; e.vy = s.vy; e.vz = s.vz;
    e.hp = s.hp; e.poise = s.poise; e.frozen = s.frozen || 0; if ((s.kneel || 0) > (e.kneel || 0)) e.kneelFor = s.kneel; e.kneel = s.kneel || 0;
    e.downFor = s.down || 0;   // (pass 391) a bell's toll: drawn down
    e.mending = !!s.mending;   // (pass 436) fallen mending (js/mend-view.js)
    e.stunFor = s.stun || 0;   // (pass 425) the stun: its sway and ring of stars (js/hit-marks.js)
    e.stunBrace = s.brace || 0;   // (pass 458) braced against a new stun: it glances off (multiplayer.hit)
    e.gilt = s.gilt || 0; e.gildedFor = s.gilded || 0;   // (pass 433) Aurel's gilt: its gold and its statue (js/gilt-view.js)
    if (s.cut ? s.cut.length !== e.cut.length : e.cut.length) e.cut = s.cut ? s.cut.slice() : [];   // (pass 402) the Carillon's cut bells (js/bell-view.js draws them gone)
    e.sealed = s.sealed || 0; e.sealNo = s.seal ? s.serial : -1;   // Binding Seal: its strip, and the attack it spends
    if (e.postureSeen && (s.posture || 0) > (e.posture || 0) + 1e-6 && (s.cracks || 0) === e.cracks)   // pass 319: a deflect's share of a crack
      events.emit('guardStrain', { enemy: e, posture: s.posture, by: 'server' });
    e.posture = s.posture || 0; e.postureSeen = true;   // a fight joined part way: its share shows with no flare
    if ((s.cracks || 0) !== e.cracks) {   // pass 100: the server's cracks; `by` the striker (this player, or another's id)
      const grew = (s.cracks || 0) > e.cracks;
      e.cracks = s.cracks || 0; e.crack = e.cracks ? 1 : 0;
      if (grew && e.shatterPrisms) e.shatterPrisms();
      events.emit('guardCrack', { enemy: e, cracks: e.cracks, by: s.crackBy && s.crackBy === ctx.self ? Game.player : s.crackBy ?? 'server' });
    }
    e.resonance = s.resonance || 0;   // pass 68 (the Bell Warden)
    e.rallyLeft = s.rally || 0;   // pass 327: rallied by a crewmate (its glow; the server's armour and rest)
    e.mendPool = s.mend || 0;   // pass 75 (Aldric)
    if (s.learned) { e.learned.length = 0; e.learned.push(...s.learned); } else if (e.learned.length) e.learned.length = 0;   // pass 77 (the Antlered Hunger)
    // An attack id this release no longer has plays as no attack (an old replay), never as an error.
    e.attack = s.attack ? e.baseDef.attacks.find(x => x.id === s.attack) || null : null;
    if (s.attack && !e.attack && (e.state === ES.WINDUP || e.state === ES.ACTIVE || e.state === ES.RECOVER || e.state === ES.PARRIED)) e.state = ES.CHASE;
    e.hitIndex = s.hitIndex; e.netSerial = s.serial; e.attackNo = s.serial; e.netTarget = s.target; e.netLure = s.lure || null; e.grounded = s.grounded;
    e.walkPhase = s.walkPhase; e.leaping = s.leaping; e.asleep = false;
    if (e.hiding) e.hiding = e.state === ES.DORMANT || e.state === ES.IDLE;   // (pass 374) a client runs no step: out of hiding with the server's state
    // (pass 393) a client runs no step: its figure's lean (Enemy.bodyAhead) as Enemy.step grows it, from the server's state:
    // out from a run or blow (grown in over its state's time), kept through the recovery, reel or flinch that follows one
    const S = e.state, out = S === ES.CHASE || S === ES.WINDUP || S === ES.ACTIVE || ((S === ES.RECOVER || S === ES.HURT || S === ES.PARRIED || S === ES.STAGGER) && e.leanK > 0);
    e.leanK = out ? Math.min(1, Math.max(e.leanK || 0, e.stateTime / CONFIG.player.ahead.ramp)) : 0;
    e.reelK = S === ES.PARRIED ? Math.min(1, e.stateTime / CONFIG.player.ahead.ramp) : 0;   // (pass 397) its parried reel's reach (`reel`)
    // A bolt's mark (pass 48): noted from the target the snapshot names, as the server notes it from the same body.
    const wh = e.state === ES.WINDUP && e.attack && e.attack.hits[e.hitIndex];
    if (wh && wh.bolt) e.noteBolt(s.lure || ctx.bodyOf(s.target));   // `lure`: a summon draws it
    if (wh && wh.prismFire) e.notePrismAim(s.lure || ctx.bodyOf(s.target));
    if ((e.state === ES.EXECUTED || e.state === ES.DEAD) && e.prisms && e.prisms.length) e.shatterPrisms();
    // A counter predicts only a short reel. If the server rejects it, its live string becomes authoritative again
    // when that prediction expires; an accepted interruption arrives as PARRIED/EXECUTED or a new serial.
    const counterPending = e.netCounterSerial === s.serial && performance.now() / 1000 < e.netCounterUntil;
    if ((e.netParried === s.serial || counterPending) && [ES.WINDUP, ES.ACTIVE].includes(s.state)) { e.state = ES.PARRIED; e.stateTime = 0; }
    const boxKey = `${s.serial}/${s.hitIndex}`;
    // Each cut is noted where it was first seen striking, hitbox or not, so that a later `echo` of it hangs there.
    // A sealed attack (Binding Seal) cuts nothing: no fire, seam or prism is laid, as on the server.
    if (e.state === ES.ACTIVE && e.attack && e.netCutKey !== boxKey && !s.seal) { e.netCutKey = boxKey; e.noteCut(); }
    if (s.hitbox && !s.seal && e.state === ES.ACTIVE && e.attack && e.netParried !== s.serial && e.netJoinSerial !== s.serial) {
      if (e.netBoxKey !== boxKey || !e.hitbox) {
        e.hitbox = e.makeHitbox(); e.netBoxKey = boxKey;   // notes where it stands for a later `echo` too
      }
    } else e.hitbox = null;
    if (e.state === ES.DEAD && priorState !== ES.DEAD && !e.rewarded) { e.rewarded = true; events.emit('enemyDeath', { enemy: e }); }
  },
  // A teammate's body between their poses `a` and `b` at `f`, `since` s after `a` (its clocks run on).
  body(p, a, b, f, since) {
    p.x = lerp(a.x, b.x, f); p.y = lerp(a.y, b.y, f); p.z = lerp(a.z, b.z, f); p.yaw = a.yaw + angDiff(b.yaw, a.yaw) * f;
    p.state = a.state; p.stateTime = a.stateTime + Math.max(0, since); p.hp = a.hp; p.attackT = a.attackT + (a.charge === 1 ? 0 : Math.max(0, since));
    p.attack = ArenaNet.own(PLAYER_DEF.moveset.attacks, a.attack) || null; p.charge = a.charge; p.chargeT = a.chargeT + (a.charge === 1 ? Math.max(0, since) : 0); p.walkPhase = lerp(a.walkPhase, b.walkPhase, f);
    p.vx = a.vx; p.vy = a.vy; p.vz = a.vz;
    p.usingItem = null; p.landTime = a.landTime; p.stunTime = a.stunTime; p.vanishLeft = Math.max(0, (a.vanish || 0) - Math.max(0, since));
    p.activeAt = a.activeAt < 0 ? Infinity : a.activeAt;
    p.climbLen = a.climbLen || 0; p.climbUp = a.climbUp || 0;   // (pass 454) a vault or a climb, drawn only (js/player-pose.js)
    p.exec = a.execEnemy ? { enemy: Game.enemies.find(e => e.netId === a.execEnemy), aim: 0 } : null;
    if ([PS.ATTACK, PS.JUMP_ATTACK, PS.LAND, PS.EXECUTE].includes(p.state) && !p.attack) p.state = PS.IDLE;
  },
  // Another's Still Water (the server's word): it heals this browser's player at the shared rate, and is drawn
  // (js/guard-fx.js) at its holder's body when this browser has one, else where it was laid.
  guardPool(d, ctx) {
    if (![d.x, d.y, d.z, d.radius, d.rate, d.time].every(Number.isFinite) || d.radius <= 0 || d.time <= 0 || typeof d.holder !== 'string') return;
    const v = ArenaNet.own(ABILITY_BY_ID, d.ability)?.levels?.[0] || null;
    const pool = abilityPools.place(d.holder, d.x, d.y, d.z, d.radius, Math.max(0, d.rate), d.time);
    events.emit('abilityPerk', { body: ctx.bodyOf(d.holder) || null, perk: 'press/pool', v, pool, remote: true });
  },
  // Another's Moon Dome (the server's word): it shelters this browser's player too, and is drawn (js/guard-fx-2.js).
  guardDome(d, ctx) {
    if (![d.x, d.y, d.z, d.radius, d.time].every(Number.isFinite) || d.radius <= 0 || d.time <= 0 || typeof d.holder !== 'string') return;
    const v = ArenaNet.own(ABILITY_BY_ID, d.ability)?.levels?.[0] || null;
    const dome = abilityDomes.place(d.holder, d.x, d.y, d.z, Math.min(d.radius, 8), Math.min(d.time, 10));
    events.emit('abilityPerk', { body: ctx.bodyOf(d.holder) || null, perk: 'press/dome', v, dome, remote: true });
  },
  // A legendary, anyone's (js/ability-fx.js draws it).
  ability(d, e, ctx) {
    if (d.then === 'refillKeys' && d.strike && Array.isArray(d.keys) && d.holder === ctx.self && Game.player && Game.player.perk && Game.player.kit) {
      const st = Game.player.perk, share = Math.min(1, Math.max(0, +d.v.share || 0));   // Fourfold: the server refilled this browser's keys
      for (const key of d.keys) {
        const slot = ABILITY_KEYS.includes(key) && key !== 'ultimate' ? Game.player.kit.pressed[key] : null;
        if (slot && st.charge) st.charge[key] = Math.max(st.charge[key] || 0, slot.v.charge * share);
      }
    }
    if (!ArenaNet.own(ABILITY_BY_ID, d.power) || !d.v || typeof d.v !== 'object') return;
    const body = d.holder === ctx.self ? Game.player : ctx.bodyOf(d.holder);
    if (d.then === 'bloodMoon' && body === Game.player && ctx.self) { body.perk.moon = d.v.time; body.perk.moonV = d.v; }
    // A lantern's fireball landed: its holder's browser heals its own body (the client owns its health), held to the
    // ability's own top share; the server told it with the shot.
    if (d.then === 'lantern' && Number.isFinite(d.heal) && d.heal > 0 && body === Game.player && ctx.self && body.alive()) {
      const top = Math.max(...ABILITY_BY_ID[d.power].levels.map(v => v.heal || 0));
      body.hp = Math.min(body.hpCap(), body.hp + body.maxHp * Math.min(d.heal, top));
    }
    if (d.end && d.end !== 'crumble' && body === Game.player && ctx.self) {   // (an Ash Husk crumbling leaves its holder be)   // a flurry or a stance the server cut short: off its feet at once
      body.root = 0;
      if (d.end === 'cancel' && Number.isFinite(d.v.charge)) {   // Quick Draw cut short: the key's charge back, as on the server
        const key = ABILITY_BY_ID[d.power].key; if (key && body.perk.charge) body.perk.charge[key] = Math.max(body.perk.charge[key] || 0, d.v.charge);
      }
    }
    events.emit('abilityPower', { ...d, body, enemy: e });
  },
  // The events and bolts an enemy's sample carries: others' blows and parries, its own attacks' moments.
  events(sample, ctx) {
    for (const d of sample.events) {
      const e = Game.enemies.find(e => e.netId === d.enemy);
      if (d.type === 'strike' && d.player !== ctx.self && e) {
        const attacker = ctx.bodyOf(d.player);
        if (attacker) events.emit('strike', { ...d, attacker, player: attacker, target: e });
      // Our own blow the server turned that we showed landing (a mashed foe's turn, pass 316): the blade bounces late
      // rather than never, so the string still ends there (Player.rebound; it does nothing once the swing is over).
      } else if (d.type === 'strike' && d.player === ctx.self && d.blocked && e && Game.player && Game.player.state === PS.ATTACK && d.strike && Game.player.attack.id === d.strike.attackId) {
        Game.player.rebound(e);
      // A teammate's parry names its body (or id), so camera feedback for the local player's own parries stays theirs.
      } else if (d.type === 'parry' && d.player !== ctx.self && e) events.emit('parry', { target: e, player: ctx.bodyOf(d.player) || d.player });
      else if (d.type === 'abilityPower' && (e || d.end || NET_FREE_POWERS.has(d.then))) netView.ability(d, e || null, ctx);   // a stance's or a cut's word, even past its enemy
      if (['attackStart', 'attackPhase', 'bossPhase', 'bossRetreat', 'bossGone', 'enemyBlink'].includes(d.type) && e) {
        const attack = sample.value.attack ? e.baseDef.attacks.find(a => a.id === sample.value.attack) : e.attack;
        events.emit(d.type, { enemy: e, actor: e, attack, phase: PHASE.ACTIVE, hitIndex: d.hitIndex, seamless: d.seamless, out: d.out });
      } else if (d.type === 'impact') events.emit('impact', { ...d, enemy: e });
      else if ((d.type === 'rally' || d.type === 'shoutBroken') && e)   // pass 327: Odo's shout (drawing only)
        events.emit(d.type, { enemy: e, crew: Array.isArray(d.crew) ? Game.enemies.filter(o => d.crew.includes(o.netId)) : [] });
      else if (d.type === 'attackMarker' && e) {
        // Wire values: the attack by id from this enemy's own data, the marker index bounds-checked.
        const attack = e.baseDef.attacks.find(a => a.id === d.attackId) || e.def.attacks?.find(a => a.id === d.attackId);
        const marker = attack && Array.isArray(attack.markers) && Number.isInteger(d.marker) && d.marker >= 0 && d.marker < attack.markers.length ? attack.markers[d.marker] : null;
        if (marker) events.emit('attackMarker', { actor: e, attack, marker });
      }
    }
    for (const shot of sample.shots) {
      const e = Game.enemies.find(e => e.netId === shot.enemy), attack = e?.baseDef.attacks.find(a => a.id === shot.attack);
      if (e && attack) projectiles.fire(e, attack, shot.target);
    }
  },
};

late.register({ get rushNow() { return rushNow; }, get NET_FREE_POWERS() { return NET_FREE_POWERS; }, get netView() { return netView; } });
export { rushNow, NET_FREE_POWERS, netView };
