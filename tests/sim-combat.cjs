'use strict';
// The combat rules rebuilt into the typed core (src/sim/combat/): a blow's reach (hitbox.ts), what it carries
// (strike.ts) and the counter's timing (counter.ts), checked headless. node tests/sim-combat.cjs
const assert = require('node:assert/strict');

(async () => {
  const { Hitbox, makeStrike, counterOpen, bossCounterIn, strikeIn, counterIn, earliest, canDeflect, PS, dashOutlasts, flowPick, flowStarted, findFoes, zipTarget, autoAim, takeable, withinReach, rallyStep, rallyLanded, regenStep, separatePair, separateBodies, attackTimeline, applyPoise, tickPoise, braceStep, stunBraced, stunLanded, stunReel, burstCatches, counterCrack, deflectShare, finisherDamage, blowDuration, stepPoints, finisherCut, sequenceTiming, flashStepAt, flashStepEase, cutsOpen, canParryAttack, canParryHit, signOf, guardCut, floorBlow, flinchSize, blowLook, knockBlow, staggerBlow, reelCut, isDown, blowDown, runSpeed, runStep, pivotStep, stepOffPush, dashSpeed, blowClock, whiffs, strikeOpens, blowSpeed, drinkHeal, resolveCombat, hitPause, localPause } = await import('../src/sim/index.ts');

  // --- Hitbox: a box ahead of its owner, a body cylinder, once per body.
  const owner = { x: 0, y: 0, z: 0, yaw: 0, stateTime: 0, attackNo: 4, hitIndex: 1 };
  const body = (x, z, y = 0) => ({ x, y, z, radius: 0.5, height: 2, grounded: true });
  const box = { fwd: 1.5, y: 1, w: 1, d: 2, h: 1.5 };
  const hb = new Hitbox(owner, box, { damage: 10 });
  assert.equal(hb.no, 4); assert.equal(hb.hitNo, 1);
  assert.ok(hb.overlaps(body(0, 2)), 'a body in front is struck');
  assert.ok(!hb.overlaps(body(0, -2)), 'a body behind is not');
  assert.ok(!hb.overlaps(body(2, 1.5)), 'nor one off to the side past its radius');
  assert.ok(!hb.overlaps(body(0, 2, 3)), 'nor one above the box');
  owner.yaw = Math.PI / 2;
  assert.ok(hb.overlaps(body(2, 0)), 'the box turns with its owner');
  owner.yaw = 0;
  const t = body(0, 2); hb.markHit(t);
  assert.ok(!hb.overlaps(t), 'a blow lands once on each body');
  assert.ok(!new Hitbox(owner, { ...box, ground: true }, null).overlaps({ ...body(0, 2), grounded: false }), 'a floor shockwave misses a body in the air');
  const reel = { ...body(1.4, 2), reelOut: () => 0.5 };
  assert.ok(!hb.overlaps(body(1.4, 2)) && hb.overlaps(reel), 'a reeling body is met further off');

  // A ring grows from `from` to `to` over its time.
  const ring = new Hitbox(owner, { fwd: 0, y: 1, w: 0, d: 0, h: 2, ring: { from: 1, to: 5, time: 1, width: 0.5 } }, null);
  owner.stateTime = 0; assert.ok(ring.overlaps(body(0, 1.5)) && !ring.overlaps(body(0, 4.5)), 'the ring starts small');
  owner.stateTime = 1; assert.ok(!ring.overlaps(body(0, 1.5)) && ring.overlaps(body(0, 4.5)), 'and ends wide');
  owner.stateTime = 0;

  // An anchored blow (an echo) stands where its owner was at the cut; with `home` it slides back to him.
  const cut = { x: 10, y: 0, z: 0, yaw: 0 };
  const echo = new Hitbox(owner, box, null, { cut, home: true, time: 1 });
  assert.ok(echo.overlaps(body(10, 2)) && !echo.overlaps(body(0, 2)), 'an echo cuts where he stood');
  owner.stateTime = 1; assert.ok(echo.overlaps(body(0, 2)), 'and comes home by the end of its time');
  owner.stateTime = 0;

  // Walls of fire along seams.
  assert.throws(() => new Hitbox(owner, box, null, null, [{ x0: 0, z0: 0, x1: 1, z1: 0, y: 0 }]), /seams/, 'seams need their size');
  const fire = new Hitbox(owner, box, null, null, [{ x0: -5, z0: 5, x1: 5, z1: 5, y: 0 }], { width: 1.4, height: 3 });
  assert.ok(fire.overlaps(body(3, 5.6)) && !fire.overlaps(body(3, 7)), 'a seam burns along its line only');
  assert.deepEqual(fire.center(), { x: 3, y: 1, z: 5 }, 'its contact is where the seam came nearest');

  // --- Strikes.
  const T = { hitstopBase: 0.05, hitstopScale: 0.002, hitstopMax: 0.16 };
  const light = makeStrike({ id: 'light', damage: 20, poise: 10 }, T, 1.6);
  assert.equal(light.light, true, 'a plain blow is light');
  assert.ok(Math.abs(light.hitstop - 0.09) < 1e-9, 'hitstop from damage');
  assert.equal(makeStrike({ id: 'big', damage: 500, poise: 1 }, T, 1.6).hitstop, 0.16, 'capped');
  const counter = makeStrike({ id: 'counter', damage: 20, poise: 10, riposte: { damage: 2 } }, T, 1.6, true);
  assert.equal(counter.damage, 40, 'a counter takes its riposte share');
  assert.equal(counter.light, false, 'and holds the whole world');
  assert.ok(Math.abs(counter.hitstop - 0.09 * 1.6) < 1e-9, 'for longer');
  const heavy = makeStrike({ id: 'heavy', damage: 30, poise: 20, charge: { mul: 2, hitstopMul: 1.5 } }, T, 1.6, false, 0.5);
  assert.equal(heavy.damage, 45, 'a half-charged heavy: half way to its multiplier');
  assert.equal(heavy.light, false);

  // --- The counter's window.
  const P = { lead: 0.35, hold: 0.12, grace: 0.05 };
  const foe = (state, stateTime, boss = false, rate = 1) => ({ state, stateTime, hitIndex: 0, attack: { hits: [{ startup: 1, active: 0.2 }] }, isBoss: () => boss, windupRate: () => rate });
  assert.ok(counterOpen(foe('windup', 0), P), 'a foe: open from the wind-up\'s first frame');
  assert.ok(counterOpen(foe('active', 0.1), P) && !counterOpen(foe('active', 0.13), P), 'until `hold` into the strike');
  assert.ok(counterOpen(foe('active', 0.13), P, 1.2), 'Keen Eye stretches it');
  assert.ok(!counterOpen(foe('recover', 0), P), 'never in recovery');
  assert.ok(!counterOpen({ ...foe('windup', 0), attack: null }, P), 'nor with no attack');
  assert.ok(!counterOpen(foe('windup', 0.5, true), P) && counterOpen(foe('windup', 0.7, true), P), 'a boss: only `lead` before the strike');
  assert.ok(counterOpen(foe('windup', 0.5, true, 2), P), 'in real seconds: a fast wind-up opens it sooner on its own clock');
  assert.ok(counterOpen(foe('active', 0.05, true), P) && !counterOpen(foe('active', 0.06, true), P), 'until `grace` in');
  assert.equal(strikeIn(foe('windup', 0.25)), 0.75); assert.equal(strikeIn(foe('active', 0.1)), -0.1); assert.equal(strikeIn(foe('chase', 0)), null);
  assert.equal(bossCounterIn(foe('windup', 0.5, true), P), null, 'a boss too early');
  assert.ok(Math.abs(bossCounterIn(foe('windup', 0.5, true), P, 1, 0.2) - 0.5) < 1e-9, 'unless looking ahead');
  assert.equal(bossCounterIn(foe('active', 0.1, true), P), null, 'and too late');

  // --- The parry's own query: the tap turns the sign any time it shows, the boss only inside its lead, looking ahead by `extra`.
  assert.equal(counterIn(foe('windup', 0.25), P), 0.75, 'a foe: seconds to the strike any time the sign shows');
  assert.equal(counterIn(foe('active', 0.1), P), -0.1, 'and once it is landing');
  assert.equal(counterIn(foe('active', 0.13), P), null, 'past the hold, no counter');
  assert.ok(Math.abs(counterIn(foe('active', 0.13), P, 1.2) + 0.13) < 1e-9, 'Keen Eye stretches the window');
  assert.equal(counterIn(foe('chase', 0), P), null, 'between blows, none');
  assert.equal(counterIn({ ...foe('windup', 0), attack: null }, P), null, 'nor with no attack');
  assert.equal(counterIn(foe('windup', 0.25), P, 1, 0.2), 0.75, 'the look-ahead is a boss\u0027s: extra ignored on a foe');
  assert.ok(Math.abs(counterIn(foe('active', 0.14), P, 1.2, 0.2) + 0.14) < 1e-9, 'Keen Eye still stretches it beside the look-ahead');
  assert.equal(counterIn(foe('windup', 0.5, true), P), null, 'a boss: only inside its lead');
  assert.ok(Math.abs(counterIn(foe('windup', 0.7, true), P) - 0.3) < 1e-9, 'inside: seconds until it lands');
  assert.equal(counterIn(foe('windup', 0.5, true, 2), P), 0.25, 'in real seconds: a fast wind-up');
  assert.ok(Math.abs(counterIn(foe('windup', 0.5, true), P, 1, 0.2) - 0.5) < 1e-9, 'unless looking ahead');
  assert.equal(counterIn(foe('active', 0.05, true), P), -0.05, 'a boss inside its grace');
  assert.equal(counterIn(foe('active', 0.06, true), P), null, 'past it');

  // --- The counter key turns the blow that lands first, and only of those it could turn.
  {
    const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' }, d = { id: 'd' };
    const at = { a: 0.3, b: 0.1, c: 0.2, d: null };
    assert.equal(earliest([a, b, c, d], e => at[e.id]), b, 'the soonest of the counterable');
    assert.equal(earliest([c, d], e => at[e.id]), c, 'a blow nothing turns is passed over');
    assert.equal(earliest([d], e => at[e.id]), null, 'nothing to turn, none');
    assert.equal(earliest([], e => 0.1), null, 'no blow at all');
    const x = { id: 'x' }, y = { id: 'y' };
    assert.equal(earliest([x, y], () => 0.1), x, 'a tie goes to the first');
    const n = { id: 'n' }, w = { id: 'w' };
    assert.equal(earliest([w, n], e => (e.id === 'n' ? -0.1 : 0.3)), n, 'a blow already landing beats one yet to come');
  }

  // --- Whether a blow met now can be deflected: an armed tap from the guard or standing free; Iron Stance and Oath
  // Guard's perks, untimed, from any free state or the guard's own.
  {
    const p = (o = {}) => ({ alive: () => true, deflect: 0, state: PS.IDLE, isFree: () => true, ...o });
    assert.equal(canDeflect(p()), false, 'free and nothing armed');
    assert.equal(canDeflect(p({ deflect: 0.2 })), true, 'a tap armed, from standing free');
    assert.equal(canDeflect(p({ deflect: 0.2, state: PS.BLOCK, isFree: () => false })), true, 'from the guard');
    assert.equal(canDeflect(p({ deflect: 0.2, state: PS.ATTACK, isFree: () => false })), false, 'not mid-swing without a press');
    assert.equal(canDeflect(p({ perk: { stance: 0.5 }, state: PS.ATTACK, isFree: () => false })), true, 'Iron Stance deflects mid-swing, untimed');
    assert.equal(canDeflect(p({ perk: { stance: 0.5 }, state: PS.USE_ITEM, isFree: () => false })), true, 'and drinking too');
    assert.equal(canDeflect(p({ perk: { stance: 0.5 }, state: PS.ROLL, isFree: () => false })), false, 'but not from a roll');
    assert.equal(canDeflect(p({ perk: { stance: 0 }, state: PS.ATTACK, isFree: () => false })), false, 'and not once it ended');
    assert.equal(canDeflect(p({ perk: { oath: 1 } })), true, 'Oath Guard: the same');
    assert.equal(canDeflect(p({ alive: () => false, deflect: 0.5 })), false, 'not once down');
  }

  // --- A perfect dodge: the blow must be over within the i-frames, in whole steps.
  const S = 1 / 60, striking = foe('active', 0);
  assert.equal(dashOutlasts(striking, true, 0.25, S), true, 'i-frames longer than the blow');
  assert.equal(dashOutlasts(striking, true, 0.1, S), false, 'shorter: no dodge');
  assert.equal(dashOutlasts(striking, false, 0, S), true, 'a blow left behind (a bolt): dodged');

  // --- Freeflow's picker: the same seed picks the same moves; never the last two; far moves when far; a finisher on time.
  const MOVES = [
    { id: 'a', combo: { from: 0, reach: 'near' } }, { id: 'b', combo: { from: 0, reach: 'near' } }, { id: 'c', combo: { from: 0, reach: 'any' } },
    { id: 'lunge', combo: { from: 0, reach: 'far' } }, { id: 'late', combo: { from: 10, reach: 'any' } },
    { id: 'fin1', combo: { from: 0, finisher: true } }, { id: 'fin2', combo: { from: 5, finisher: true } }, { id: 'plain' },
  ];
  const FT = { far: 3, finisherEvery: 4 };
  const flow = () => ({ combo: 6, flowSeed: 420, flowSince: 0, flowLast: [] });
  const run = (s, dist, n) => { const out = []; for (let i = 0; i < n; i++) { const m = flowPick(s, MOVES, FT, dist); flowStarted(s, m); out.push(m.id); } return out; };
  const seq = run(flow(), 1, 20);
  assert.deepEqual(run(flow(), 1, 20), seq, 'the same seed picks the same moves');
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], 'never the move just thrown');
  assert.ok(!seq.includes('late') && !seq.includes('plain') && !seq.includes('lunge'), 'only the moves the count has opened, near ones near');
  for (let i = 0; i < seq.length; i++) assert.equal(seq[i].startsWith('fin'), i % 5 === 4, `a finisher every ${FT.finisherEvery} plain strikes (${seq.join(' ')})`);
  assert.ok(run(flow(), 5, 3).includes('lunge'), 'a long zip opens the far moves');

  // --- Targets: every foe in reach is a target; a push picks which; with none in reach, a push reaches a little further.
  const F = (id, x, z, more = {}) => ({ id, x, z, y: 0, radius: 0.5, stateTime: 0, alive: () => true, awake: () => true, ...more });
  const me = { x: 0, y: 0, z: 0, yaw: 0 }, open = () => false, Z = { range: 5, angleWeight: 12, levelGap: 1.6, heldReach: 2, heldCone: 0.5 };
  const none = { has: false, x: 0, z: 0 }, east = { has: true, x: 1, z: 0 };
  const ahead = F('ahead', 0, 3), behind = F('behind', 0, -2), right = F('right', 4, 0);
  assert.equal(zipTarget(me, [ahead, behind, right], none, Z, open).id, 'behind', 'no push: the nearest, whichever way it stands');
  assert.equal(zipTarget(me, [ahead, behind, right], east, Z, open).id, 'right', 'a push picks the foe that way');
  assert.equal(zipTarget(me, [F('far', 6.5, 0)], none, Z, open), null, 'nothing in reach, no push: none');
  assert.equal(zipTarget(me, [F('far', 6.5, 0)], east, Z, open).id, 'far', 'a push reaches a little further');
  assert.equal(zipTarget(me, [F('wide', 4, 4.5)], east, Z, open), null, 'but only inside its cone');
  assert.equal(zipTarget(me, [F('up', 0, 2, { y: 3 })], none, Z, open), null, 'never a foe on another level');
  assert.equal(zipTarget(me, [F('npc', 0, 2, { npc: true })], none, Z, open), null, 'nor a bystander');
  assert.equal(zipTarget(me, [ahead, behind], none, Z, open, e => e !== behind).id, 'ahead', '`ok` passes over a foe');
  assert.equal(zipTarget(me, [ahead, behind], none, Z, (f, e) => e === behind).id, 'ahead', 'a wall between hides a foe');
  assert.equal(findFoes(me, [F('dead', 0, 2, { alive: () => false, stateTime: 0.2 })], { range: 5, deadFor: 0.5 }, open).length, 1, 'a foe just fallen still counts with deadFor');
  assert.equal(findFoes(me, [F('hid', 0, 2, { awake: () => false })], { range: 5 }, open).length, 0, 'a lurking foe is no target');
  const foeT = F('t', 0, 3, { state: 'chase', invulnerable: () => false });
  assert.ok(takeable(foeT, 'executed') && withinReach(me, foeT, 2.6, 1.6), 'a full Might takes a foe in reach');
  assert.ok(!withinReach(me, foeT, 2.4, 1.6), 'not one past it');
  assert.ok(!takeable({ ...foeT, state: 'executed' }, 'executed') && !takeable({ ...foeT, training: true }, 'executed'), 'nor one already held, nor a dummy');
  assert.ok(!withinReach(me, { ...foeT, y: 3 }, 5, 1.6), 'nor one on another level');
  const aim = autoAim(me, [ahead, right], none, { range: 4, cone: 1.75, angleWeight: 1.5 }, open);
  assert.ok(Math.abs(aim) < 1e-9, 'auto-aim: the foe ahead');
  assert.equal(autoAim(me, [behind], none, { range: 4, cone: 1.75, angleWeight: 1.5 }, open), null, 'never behind');

  // --- Healing with no magic: a loss turns grey, holds, then drains; landing blows win it back; a quiet spell regenerates.
  const RT = { hold: 4, drain: 0.1, light: 0.05, heavy: 0.1, counter: 0.2, bossCounter: 0.05, opening: 0.15 };
  const hero = () => ({ hp: 100, maxHp: 100, rally: 0, rallyHold: 0, rallyHp: 100, regenHp: 100, regenCalm: 0, alive: () => true, hpCap: () => 100 });
  const h = hero(); h.hp = 60; rallyStep(h, RT, 1 / 60);
  assert.equal(h.rally, 40, 'a loss turns grey'); assert.equal(h.rallyHold, 4, 'and holds');
  assert.equal(rallyLanded(h, RT, { riposte: false, heavy: false, charge: 0 }), 5, 'a light wins back its share');
  assert.equal(h.rally, 35); assert.equal(h.rallyHp, 65, 'what was won is no loss');
  rallyStep(h, RT, 1 / 60); assert.equal(h.rally, 35, 'a win is not a loss');
  assert.equal(rallyLanded(h, RT, { riposte: true, heavy: false, charge: 0 }, 0, true), 25, 'a counter on a boss: its share and the drain past the grey');
  assert.equal(rallyLanded(h, RT, { riposte: false, heavy: true, charge: 0 }, 0.5), 10, 'a heavy with a kit bonus, no higher than the cap');
  for (let i = 0; i < 4 * 60 + 1; i++) rallyStep(h, RT, 1 / 60);
  assert.ok(h.rallyHold <= 0, 'the hold runs out');
  const before = h.rally; rallyStep(h, RT, 1); assert.ok(h.rally < before || before === 0, 'then the grey drains');
  const k = hero(); k.hp = 90; assert.equal(rallyLanded(k, RT, { riposte: false, heavy: false, charge: 0 }, 0, false, true), 10, 'a stun opening heals, capped');
  const r = hero(); r.hp = 50; r.regenHp = 50;
  regenStep(r, { delay: 2, rate: 0.01 }, false, 1); assert.equal(r.hp, 50, 'regeneration waits for calm');
  regenStep(r, { delay: 2, rate: 0.01 }, false, 1); assert.equal(r.hp, 51, 'then heals slowly');
  regenStep(r, { delay: 2, rate: 0.01 }, true, 1); assert.equal(r.regenCalm, 0, 'an attack breaks the calm');
  r.hp = 40; regenStep(r, { delay: 2, rate: 0.01 }, false, 1); assert.equal(r.regenCalm, 0, 'and so does a loss');

  // --- Bodies never overlap: the player barely moves, a corpse stays put, a big shove goes in wall-checked steps.
  const BT = { railThickness: 0.1, offBalance: ['parried', 'stagger', 'recover', 'hurt'] };
  const B = (x, z, more = {}) => ({ x, y: 0, z, yaw: 0, radius: 0.5, height: 2, alive: () => true, ...more });
  let keeps = 0; const keep = () => { keeps++; };
  const pl = B(0, 0), fo = B(0, 0.6, { def: {} });
  separatePair(pl, fo, 0.85, BT, keep);
  assert.ok(Math.abs(Math.hypot(pl.x - fo.x, pl.z - fo.z) - 1) < 1e-9, 'pushed exactly apart');
  assert.ok(Math.abs(pl.z + 0.34) < 1e-9 && Math.abs(fo.z - 0.66) < 1e-9, 'the player takes his share of the push');
  assert.ok(keeps >= 2 * Math.ceil(0.4 * 0.85 / 0.1), 'in rail-thin steps, each kept inside the world');
  const corpse = B(0, 0.6, { def: {}, alive: () => false }), liv = B(0, 0);
  separatePair(liv, corpse, 0.85, BT, keep); assert.equal(corpse.z, 0.6, 'a corpse stays put');
  const rooted = B(0, 0.6, { def: { rooted: true } }), q = B(0, 0);
  separatePair(q, rooted, 0.5, BT, keep); assert.equal(rooted.z, 0.6, 'a rooted body is not shoved');
  const lunging = B(0, 0, { bodyAhead: () => 0.4 }), front = B(0, 1.2, { def: {} });
  separatePair(lunging, front, 0.5, BT, keep);
  assert.ok(Math.hypot(front.x - lunging.x, front.z - lunging.z) >= 1.4 - 1e-9, 'a figure thrown ahead stands further off');
  const held = B(0, 0.6, { def: {}, state: 'executed' }), striker = B(0, 0);
  separateBodies(striker, [held], BT, keep, 0.85, 'executed'); assert.equal(held.z, 0.6, 'a foe held through a Finishing Blow is stepped through');

  // --- An attack's phases and poise.
  const atk = { hits: [{ startup: 0.5, active: 0.1, follow: 0.2 }, { startup: 0.3, active: 0.1 }], recovery: 0.4 };
  assert.deepEqual(attackTimeline(atk, 0.25), { phase: 'startup', hitIndex: 0, p: 0.5 }, 'half way through the first wind-up');
  assert.equal(attackTimeline(atk, 0.55).phase, 'active');
  assert.equal(attackTimeline(atk, 0.7).phase, 'follow');
  const second = attackTimeline(atk, 0.85); assert.equal(second.hitIndex, 1); assert.equal(second.phase, 'startup');
  assert.equal(attackTimeline(atk, 1.25).phase, 'recovery'); assert.equal(attackTimeline(atk, 1.25).done, false);
  assert.equal(attackTimeline(atk, 1.6).done, true, 'over once its recovery is');
  const pb = { poise: 10, poiseTimer: 0 };
  assert.equal(applyPoise(pb, 4, false, 10), 'poiseFlinch', 'a blow short of the poise: a flinch');
  assert.equal(applyPoise(pb, 7, true, 10), 'poiseNone', 'a swing already out is not interrupted');
  assert.equal(pb.poise, 10, 'its poise refills instead');
  assert.equal(applyPoise(pb, 12, false, 10), 'poiseStagger', 'poise broken: a stagger');
  tickPoise(pb, 2, 3, 10); assert.equal(pb.poise, -2, 'refills only after its time');
  tickPoise(pb, 2, 3, 10); assert.equal(pb.poise, 10, 'then whole');

  {
  // --- The stun: opens a foe once (braced after), checks an elite above its share, its burst reaches the crew.
  const ST = { time: 1.5, brace: 2.5 };
  const grunt = { stunBrace: 0, stunFor: 0, hp: 50, def: { hp: 100 } };
  assert.equal(stunBraced(grunt), false);
  assert.equal(stunLanded(grunt, ST), 'reel', 'a grunt reels');
  assert.equal(grunt.stunFor, 1.5); assert.equal(grunt.stunBrace, 4, 'braced through the reel and after it');
  assert.equal(stunBraced(grunt), true, 'a second stun glances off');
  braceStep(grunt, 4); assert.equal(stunBraced(grunt), false, 'the brace runs out');
  const elite = { stunBrace: 0, stunFor: 0, hp: 90, def: { hp: 100, stun: { after: 0.5, time: 2 } } };
  assert.equal(stunLanded(elite, ST), 'checked', 'an elite above its share is only checked');
  assert.equal(elite.stunFor, 0); assert.equal(elite.stunBrace, 2.5);
  elite.hp = 40; elite.stunBrace = 0;
  assert.equal(stunLanded(elite, ST), 'reel', 'below its share it reels'); assert.equal(elite.stunFor, 2, 'for its own time');
  const crew = (x, o = {}) => ({ x, z: 0, stunBrace: 0, stunFor: 0, hp: 50, def: { hp: 100 }, state: 'chase', alive: () => true, isBoss: () => false, invulnerable: () => false, ...o });
  const from = { x: 0, z: 0 }, BU = { range: 4, time: 1 };
  assert.equal(burstCatches(from, crew(3), BU, 'executed'), true, 'a crewmate in range');
  assert.equal(burstCatches(from, crew(5), BU, 'executed'), false, 'out of range');
  assert.equal(burstCatches(from, crew(1, { isBoss: () => true }), BU, 'executed'), false, 'never a boss');
  assert.equal(burstCatches(from, crew(1, { state: 'executed' }), BU, 'executed'), false, 'not one held in a Finishing Blow');
  assert.equal(burstCatches(from, crew(1, { hp: 90, def: { hp: 100, stun: { after: 0.5 } } }), BU, 'executed'), false, 'not an elite above its share');
  const k = crew(1); stunReel(k, BU.time, ST); assert.equal(k.stunFor, 1); assert.equal(k.stunBrace, 3.5);
  }
  {
    // --- The Finishing Blow: counters crack the guard, a full guard's next counter is the blow.
    const FC = { cracks: 3, deflect: 0.5, steps: 3, past: 1, damage: { base: 100, mul: 1, bossMul: 0.5, bossCap: 0.25 } };
    const g = { cracks: 0, state: 'chase', def: {} };
    assert.equal(counterCrack(g, FC, 'executed'), 'cracked'); counterCrack(g, FC, 'executed'); counterCrack(g, FC, 'executed');
    assert.equal(g.cracks, 3); assert.equal(counterCrack(g, FC, 'executed'), 'due', 'a full guard: the blow is due');
    assert.equal(counterCrack({ cracks: 0, state: 'chase', training: true, def: {} }, FC, 'executed'), 'none', 'a plain dummy never cracks');
    assert.equal(counterCrack({ cracks: 0, state: 'chase', training: true, def: { crackable: true } }, FC, 'executed'), 'cracked', 'a crackable one does');
    assert.equal(counterCrack({ cracks: 0, state: 'executed', def: {} }, FC, 'executed'), 'none', 'not while held');
    const d = { cracks: 0, state: 'chase', def: {} };
    assert.equal(deflectShare(d, FC, 'executed', false), 'strain', 'half a crack');
    assert.equal(deflectShare(d, FC, 'executed', false), 'crack', 'two halves crack it'); assert.equal(d.posture, 0, 'the crack spent');
    assert.equal(deflectShare(d, FC, 'executed', true), 'crack', "the string's last blow fills a whole one");
    assert.equal(finisherDamage({ def: { hp: 1000 } }, false, FC), 100);
    assert.equal(finisherDamage({ def: { hp: 1000, critMul: 0.7 } }, false, FC, 0.5), 100 * 0.7 * 1.5, 'critMul and the kit');
    assert.equal(finisherDamage({ def: { hp: 100 } }, true, FC), 25, "a boss's share capped by its bar");
    assert.equal(blowDuration({ hits: [{ startup: 0.5, active: 0.1, follow: 0.2 }, { startup: 0.1, active: 0.1 }], recovery: 0.3 }), 1.3);
    const pts = stepPoints({ x: 0, z: -5, radius: 0.5 }, { x: 0, z: 0, radius: 1 }, FC);
    assert.equal(pts.length, 3);
    for (const q of pts) assert.ok(Math.abs(Math.hypot(q.x, q.z) - 2.5) < 1e-9, 'each step ends past the far edge');
    assert.ok(pts[0].z > 0, 'the first step goes through to the far side');
    const v = { hp: 50 };
    assert.equal(finisherCut(v, 80, true), true, 'lethal'); assert.equal(v.hp, 1, 'the bar holds at one until the blow ends');
    assert.equal(finisherCut({ hp: 50, training: true }, 80, true), false, 'a dummy never falls');
    const o = { hp: 50 }; finisherCut(o, 10, false); assert.equal(o.hp, 50, 'online the server owns the bar');
  }
  {
    // --- The Finishing Blow's sequence timing (src/sim/combat/finisher.ts), pinned to the numbers the old game
    // ran on: the `finisher` attack's clock (js/data/player.js) and the formulas the update read before the move.
    const FC = { cracks: 3, deflect: 0.5, steps: 3, past: 1, damage: { base: 100, mul: 1, bossMul: 0.5, bossCap: 0.25 } };
    const FA = { hits: [{ startup: 0.5, active: 0.08, follow: 0.2 }], recovery: 0.28 };
    const T = sequenceTiming(FA, FC), wind = FA.hits[0].startup;
    assert.equal(T.impact, wind, 'the cuts open where the first hit\u2019s wind-up ends');
    assert.equal(T.span, wind / FC.steps, 'each flash step a share of the wind-up');
    assert.equal(T.recovery, 0.5 + 0.08 + 0.2, 'the recovery starts after every phase of every hit');
    assert.equal(T.recovery, blowDuration(FA) - FA.recovery, 'and the blow ends one recovery past it');
    // The step index: the old game's min(steps - 1, floor(t0 / span)) over the whole wind-up, every step.
    for (let t0 = 0; t0 <= wind; t0 += 1 / 240)
      assert.equal(flashStepAt(t0, T.span, FC.steps), Math.min(FC.steps - 1, Math.floor(t0 / T.span)), `the step at ${t0.toFixed(4)} s`);
    assert.equal(flashStepAt(wind * 2, T.span, FC.steps), 2, 'the last step caps');
    // The eased travel: outCubic across each step's first 45% of its span, held after — the old inline formula.
    const ease = p => 1 - Math.pow(1 - p, 3);
    const w = at => { const i = Math.min(FC.steps - 1, Math.floor(at / T.span)); return ease(Math.min(1, (at - i * T.span) / (T.span * 0.45))); };
    for (let at = 0; at <= 1.06; at += 1 / 240)
      assert.equal(flashStepEase(at, Math.min(FC.steps - 1, Math.floor(at / T.span)), T.span), w(at), `the travel at ${at.toFixed(4)} s`);
    assert.equal(flashStepEase(0, 0, T.span), 0, 'a step starts where the striker stood');
    assert.ok(Math.abs(flashStepEase(T.span * 0.225, 0, T.span) - ease(0.5)) < 1e-12, 'half through the run is outCubic(0.5)');
    // The impact moment is the timeline leaving the first hit's wind-up, every step of a real run.
    for (let t = 0; t <= 1.06; t += 1 / 240)
      assert.equal(cutsOpen(attackTimeline(FA, t)), t >= T.impact, `the moment at ${t.toFixed(4)} s`);
    assert.equal(cutsOpen({ phase: 'startup' }), false, 'still winding up');
    assert.equal(cutsOpen({ phase: 'active' }), true, 'the strike is out');
    // A string of hits: every hit counts toward the recovery start; the first hit's wind-up opens the blow.
    const two = { hits: [{ startup: 0.3, active: 0.1, follow: 0.2 }, { startup: 0.4, active: 0.2 }], recovery: 0.5 };
    assert.equal(sequenceTiming(two, FC).recovery, 0.3 + 0.1 + 0.2 + 0.4 + 0.2, 'every hit counts');
    assert.equal(sequenceTiming(two, FC).impact, 0.3, 'the first hit opens it');
  }
  {
    // --- Signs: blue exactly while a counter turns the blow, red while nothing does.
    const T = { lead: 0.3, hold: 0.1, grace: 0.12 };
    const blue = { signal: 'blue', hits: [{ startup: 0.6, active: 0.2 }, { startup: 0.3, active: 0.2, erupt: true }] };
    const red = { signal: 'red', hits: [{ startup: 0.6, active: 0.2 }] };
    assert.equal(canParryAttack(blue), true); assert.equal(canParryAttack(red), false, 'red: no counter turns it');
    assert.equal(canParryAttack({ hits: [], projectile: {} }), false, 'nor a projectile'); assert.equal(canParryAttack(null), false);
    assert.equal(canParryHit(blue, 0), true); assert.equal(canParryHit(blue, 1), false, "an eruption can't be countered");
    const foe = (attack, state, stateTime, o = {}) => ({ attack, state, stateTime, hitIndex: 0, alive: () => true, isBoss: () => false, windupRate: () => 1, def: {}, ...o });
    assert.equal(signOf(foe(blue, 'windup', 0), T), 'blue', 'blue from the first frame of the wind-up');
    assert.equal(signOf(foe(blue, 'active', 0.05), T), 'blue');
    assert.equal(signOf(foe(blue, 'active', 0.15), T), null, 'gone past the hold');
    assert.equal(signOf(foe(blue, 'active', 0.15), T, 2), 'blue', 'Keen Eye widens it');
    assert.equal(signOf(foe(red, 'windup', 0.2), T), 'red'); assert.equal(signOf(foe(red, 'active', 0.15), T), null);
    assert.equal(signOf(foe(blue, 'chase', 0), T), null, 'no blow, no sign');
    assert.equal(signOf(foe(blue, 'windup', 0, { training: true }), T), null, 'a dummy shows none');
    assert.equal(signOf(foe(blue, 'windup', 0, { training: true, def: { signs: true } }), T), 'blue', 'unless it opts in');
    assert.equal(signOf(foe(blue, 'windup', 0, { isBoss: () => true }), T), null, 'a boss: not until its lead');
    assert.equal(signOf(foe(blue, 'windup', 0.4, { isBoss: () => true }), T), 'blue');
  }
  // --- Defence: the guard's and the worn perks' cuts, the floor, the last chance.
  {
    const B = { damageMul: 0.2, knockMul: 0.5 }, P = { veil: { cut: 0.5 }, ironSkin: { cut: 0.25 } }, o = {};
    const st = (x = {}) => ({ veil: 0, iron: 0, rooted: 0, rootV: null, ...x });
    assert.deepEqual({ ...guardCut(100, 4, false, false, st(), P, B, o) }, { damage: 100, knock: 4, veiled: false, gritted: false, rooted: false });
    assert.equal(guardCut(100, 4, true, false, st(), P, B, o).damage, 20, 'the guard takes most of it'); assert.equal(o.knock, 2);
    const v = st({ veil: 1, iron: 1 }); guardCut(100, 4, false, false, v, P, B, o);
    assert.equal(o.damage, 37.5); assert.ok(o.veiled && o.gritted); assert.equal(v.veil, 2, 'the veil is spent');
    const vb = st({ veil: 1 }); guardCut(100, 4, true, false, vb, P, B, o); assert.equal(vb.veil, 1, 'a guarded chip keeps the veil');
    guardCut(100, 4, false, false, st({ rooted: 1, rootV: { cut: 0.4 } }), P, B, o); assert.deepEqual([o.damage, o.knock, o.rooted], [60, 0, true]);
    guardCut(100, 4, false, true, st({ rooted: 1, rootV: { cut: 0.4 } }), P, B, o); assert.equal(o.rooted, false, 'a grab takes a rooted body');
    const f = {};
    assert.deepEqual({ ...floorBlow(30, false, 100, 100, 0, false, { left: 0.1 }, f) }, { damage: 30, saved: false, last: false, hp: 70 });
    floorBlow(120, false, 100, 100, 1, false, null, f); assert.deepEqual([f.saved, f.hp], [true, 1], 'Unbroken holds at its floor');
    floorBlow(120, true, 50, 100, 1, false, null, f); assert.deepEqual([f.saved, f.damage, f.hp], [false, 49, 1], 'a guarded chip holds at it, unsaid');
    floorBlow(120, false, 50, 100, 0, true, { left: 0.1 }, f); assert.deepEqual([f.last, f.damage, f.hp], [true, 40, 10], 'a boss leaves a sliver');
    floorBlow(120, false, 50, 100, 0, false, { left: 0.1 }, f); assert.deepEqual([f.last, f.hp], [false, 0], 'once a boss');
    floorBlow(120, true, 50, 100, 0, true, { left: 0.1 }, f); assert.equal(f.last, false, 'never through a guard');
  }
  // --- Taking a hit: the flinch's size, the look of a blow, the knock's vector, the stagger's cut, the reel and the death.
  {
    assert.equal(flinchSize(30, 30), 1, 'a full blow flinches full');
    assert.equal(flinchSize(9, 30), 0.5, 'a small one at half, no less');
    assert.equal(flinchSize(90, 30), 1.6, 'a big one never past 1.6');
    const LOOK = { counter: 2.2, flow: 0.4, clang: 0.45 }, l = {};
    assert.deepEqual({ ...blowLook(false, false, false, LOOK, l) }, { k: 1, tint: 1 });
    assert.deepEqual({ ...blowLook(false, true, false, LOOK, l) }, { k: 2.2, tint: 1 }, 'a counter rocks it harder');
    assert.deepEqual({ ...blowLook(false, false, true, LOOK, l) }, { k: 1, tint: 0.4 }, "a combo's flow blow flashes less");
    assert.deepEqual({ ...blowLook(true, true, true, LOOK, l) }, { k: 0.45, tint: 0 }, 'the clang rings off steel');
    const k = {};
    knockBlow(3, 4, 6, 0, 7, k); assert.ok(Math.abs(k.x - 3.6) < 1e-9 && Math.abs(k.z - 4.8) < 1e-9 && !k.pulled, 'away from the strike');
    knockBlow(-3, 0, 6, 1, 7, k); assert.ok(k.x === 14 && Object.is(k.z, -0) && k.pulled, 'a pull drags in to its metres');
    knockBlow(0.5, 0, 6, 1, 7, k); assert.ok(k.x === 0 && k.z === 0, 'already inside the pull');
    const T = { staggerTime: 0.9, hurtTime: 0.34 }, S = {};
    staggerBlow(true, true, false, T, S); assert.deepEqual({ ...S }, { clear: true, stop: true, stagger: true, time: 0.9 }, 'a heavy blows through any swing');
    staggerBlow(false, false, false, T, S); assert.deepEqual({ ...S }, { clear: true, stop: true, stagger: false, time: 0.34 }, 'a light one takes an uncommitted body');
    staggerBlow(false, true, true, T, S); assert.deepEqual({ ...S }, { clear: false, stop: true, stagger: false, time: 0.34 }, 'a blow cuts a drink short');
    staggerBlow(true, false, true, T, S); assert.deepEqual({ ...S }, { clear: true, stop: true, stagger: true, time: 0.9 }, 'a heavy one staggers even a drinking body');
    staggerBlow(false, true, false, T, S); assert.deepEqual({ ...S }, { clear: false, stop: false, stagger: false, time: 0 }, 'a committed swing goes on');
    const R = { heavyFlinch: 1.8, heavyPush: 0.6 }, F = {};
    reelCut(true, 0.5, R, F); assert.deepEqual([F.time, F.push], [0.9, 0.6], 'a heavy reels longer and further');
    reelCut(false, 0.5, R, F); assert.deepEqual([F.time, F.push], [0.5, 0], 'a light one only flinches');
    const D = {};
    assert.deepEqual({ ...blowDown(30, 30, 0, D) }, { hp: 0, dead: true }, 'a fatal blow');
    assert.deepEqual({ ...blowDown(30, 12, 0, D) }, { hp: 18, dead: false });
    assert.deepEqual({ ...blowDown(30, 99, 1, D) }, { hp: 1, dead: false }, 'only the Finishing Blow ends a sparring bar');
    assert.deepEqual({ ...blowDown(0.5, 10, 1, D) }, { hp: 0.5, dead: false }, 'a held bar holds where it is');
    assert.equal(isDown(0), true); assert.equal(isDown(0.5), false);
  }
  // --- On foot: the run, the pivot, the step off.
  {
    const R = { speed: 7, hold: 0.5, push: 0.75, build: 1, quick: 0.25, ease: 0.5, gap: 0.15, start: 0.5 };
    assert.equal(runSpeed(0, 3, R), 3); assert.equal(runSpeed(1, 3, R), 7); assert.equal(runSpeed(0.5, 3, R), 5); assert.equal(runSpeed(2, 3, R), 7);
    const p = {}; runStep(p, true, 1, false, true, 0.5, R); assert.equal(p.runK, 0.5, 'calm and pushed full: builds');
    runStep(p, true, 0.25, false, true, 0.25, R); assert.equal(p.runK, 0, 'a light tilt eases back');
    const q = {}; runStep(q, true, 1, false, false, 0.1, R); assert.equal(q.runK, 0, 'in a fight: a walk');
    runStep(q, true, 1, true, false, 0.1, R); assert.ok(Math.abs(q.runK - 0.4) < 1e-9 && q.runLeft > 0, 'dash held: runs anywhere, quickly');
    runStep(q, false, 0, false, false, 0.1, R); assert.ok(q.runK > 0, 'a short gap keeps it'); runStep(q, false, 0, false, false, 0.1, R); assert.equal(q.runK, 0, 'a longer one drops it');
    const P = { speed: 1.6, angle: 2, spin: 3, done: 0.25 };
    const b = { vx: 0, vz: 5, yaw: 0 }; assert.equal(pivotStep(b, Math.PI, 10, 0.01, P), 0); assert.equal(b.pivot, 1, 'turned back on a run: planted');
    b.vx = b.vz = 0; assert.ok(Math.abs(pivotStep(b, Math.PI, 10, 0.01, P) - 0.3) < 1e-9, 'then swings round fast');
    b.yaw = 3.0; pivotStep(b, Math.PI, 10, 0.01, P); assert.equal(b.pivot, 0, 'round: done');
    assert.equal(stepOffPush(false, 0, 0, 3, R), 1); assert.equal(stepOffPush(true, 0, 0, 3, R), 0.5); assert.equal(stepOffPush(true, 0.1, 0, 3, R), 1, 'out of a blow: sharp');
  }
  // --- The player's actions in time.
  {
    assert.equal(dashSpeed(0, 0.4, 10, 0.5), 10); assert.equal(dashSpeed(0.4, 0.4, 10, 0.5), 5);
    assert.equal(blowClock(0.1, 0.1, 0.1, true, Infinity, false, 2), 0.1, 'a held charge stands still');
    assert.ok(Math.abs(blowClock(0.1, 0.1, 0.1, false, Infinity, true, 2) - 0.15) < 1e-12, 'a whiff over-swings');
    assert.equal(blowClock(0.1, 0.1, 0.1, false, 0.15, false, 2), 0.15, 'a zip waits short of the blow');
    const at = (phase, hitIndex = 0, p = 0) => ({ phase, hitIndex, p });
    assert.ok(whiffs(at('follow', 1), 2, false, false) && !whiffs(at('follow', 0), 2, false, false) && !whiffs(at('recovery', 1), 2, true, false));
    assert.ok(strikeOpens(at('active', 0), at('startup', 0)) && strikeOpens(at('active', 1), at('active', 0)) && !strikeOpens(at('active', 0), at('active', 0)));
    const T = { lungeStart: 0.5, walkSpeed: 4, carryTime: 1 }, b = { carry: 6 };
    assert.equal(blowSpeed(b, at('startup', 0, 0.2), 3, null, false, 0.25, T), 5, 'the carried run, easing'); assert.equal(b.carry, 5);
    assert.equal(blowSpeed({ carry: 0 }, at('startup', 0, 0.6), 3, null, false, 0.25, T), 3, 'past its start: the lunge');
    assert.equal(blowSpeed({ carry: 0 }, at('startup', 0, 0.6), 3, 0.7, false, 0.25, T), 0, 'a chargeable one lunges past its charge point');
    assert.equal(blowSpeed({ carry: 9 }, at('active'), 3, null, true, 0.25, T), 0, 'a held charge plants the feet');
    const I = { heal: 100, healStart: 0.5, healDuration: 1 };
    assert.equal(drinkHeal(0.4, 0.1, 1, I), 0); assert.ok(Math.abs(drinkHeal(1, 0.5, 1, I) - 50) < 1e-9); assert.equal(drinkHeal(1, 0.5, 1, { healStart: 0, healDuration: 1 }), 0);
  }
  // --- The resolve order (src/sim/combat/resolve.ts): deflect before any damage, player hits, then the enemies'
  // captured blows; a landed counter cancels the struck foe's own captured blow in the same step, an ordinary swing
  // trades; the clang comes after every body it met. Read from the order the old resolveCombat ran.
  {
    const cast = (opts = {}) => {
      const log = [];
      const body = (tag) => {
        const b = { tag, x: 0, y: 0, z: 0, height: 2, radius: 0.5, frozen: 0, invulnerable: () => false, alive: () => true, hitbox: null, localHit: 0 };
        b.hitbox = { owner: b, overlaps: () => true, markHit() {} };
        return b;
      };
      const p = body('p'), a = body('a'), c = body('c');
      const order = {
        deflectTarget: () => opts.turn === false ? null : a,
        deflect: t => log.push('deflect ' + t.tag),
        playerHit: e => { log.push('hit ' + e.tag); return opts.onHit ? opts.onHit(e, p, log) : { cancels: null, bounces: false }; },
        rebound: e => log.push('rebound ' + e.tag),
        enemyHit: hb => log.push('enemy ' + hb.owner.tag),
      };
      const run = () => resolveCombat(p, [a, c], order, () => false);
      return { p, a, c, log, run };
    };
    // A simultaneous deflect and counter on one foe, a plain trade with another: the turn comes first, the counter
    // cancels the struck foe's own captured blow, the other foe's blow still lands.
    let s = cast({ onHit: (e, p) => ({ cancels: e.tag === 'a' ? e : null, bounces: false }) });
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'hit a', 'hit c', 'enemy c'], 'deflect, then the hits in order, the cancelled blow gone, the trade intact');
    // The turn is only of what can be deflected now: with none armed, no deflect runs.
    s = cast({ turn: false });
    s.run();
    assert.deepEqual(s.log, ['hit a', 'hit c', 'enemy a', 'enemy c'], 'no deflect: both blows still trade');
    // A blocked hit bounces off its guard, once every body it met this step has been struck; a plain one does not.
    s = cast({ onHit: e => ({ cancels: null, bounces: e.tag === 'a' }) });
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'hit a', 'hit c', 'rebound a', 'enemy a', 'enemy c'], 'the clang comes after every body, not inside the loop');
    // Pass 168: the blow ended on an earlier foe — the rest of the player's hits do not run, and neither does the clang.
    s = cast({ onHit: (e, p) => { p.hitbox = null; return { cancels: null, bounces: false }; } });
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'hit a', 'enemy a', 'enemy c'], 'the blow ended on the first foe');
    // A dead player is not met: their captured blow never lands (their own hits still run).
    s = cast(); s.p.alive = () => false;
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'hit a', 'hit c'], 'stopped in time: harmless');
    // A body in its own hit-pause takes no part in the step: its blows land on nobody and none land on it.
    s = cast(); s.p.localHit = 0.1;
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'enemy a', 'enemy c'], 'the struck body is held still: its blow does not land');
    s = cast(); s.c.localHit = 0.1;
    s.run();
    assert.deepEqual(s.log, ['deflect a', 'hit a', 'hit c', 'enemy a'], 'the pausing foe\u0027s blow is stopped in time');
    // A gate between bodies stops the hit through it, on both sides.
    s = cast();
    resolveCombat(s.p, [s.a, s.c], { deflectTarget: () => null, deflect() {}, playerHit: e => { s.log.push('hit ' + e.tag); return { cancels: null, bounces: false }; }, rebound() {}, enemyHit: hb => s.log.push('enemy ' + hb.owner.tag) }, (x, y) => (x === s.p && y === s.a) || (x === s.a && y === s.p));
    assert.deepEqual(s.log, ['hit c', 'enemy c'], 'a blow does not reach through a closed gate');
  }
  // --- The hit-pause (pass 523): a light blow in solo play pauses only the two bodies, capped; everything else,
  // and any online world, holds the whole world. The local pause then runs down, holding the body still.
  {
    const game = { hitstop: 0 }, att = {}, tgt = {};
    hitPause(game, 0.4, true, true, 0.2, att, tgt);
    assert.deepEqual([att.localHit, tgt.localHit, game.hitstop], [0.2, 0.2, 0], 'a light blow: the pair, capped, the world kept');
    hitPause(game, 0.4, true, false, 0.2, att, tgt);
    assert.equal(game.hitstop, 0.4, 'not solo (a bot\u0027s world, online): the whole world');
    hitPause(game, 0.1, false, true, 0.2, att, tgt);
    assert.equal(game.hitstop, 0.4, 'a heavy holds the world; a longer pause wins');
    hitPause(game, 0.9, false, true, 0.2, att, tgt);
    assert.equal(game.hitstop, 0.9, 'and the longest stands');
    const pa = { localHit: 0.15 }, pb = {};
    hitPause(game, 0.05, true, true, 0.2, pa, pb);
    assert.ok(pa.localHit === 0.15 && pb.localHit === 0.05, 'a longer pause stands, the shorter one joins');
    const held = { localHit: 0.2 };
    assert.ok(localPause(held, 1 / 60) && Math.abs(held.localHit - (0.2 - 1 / 60)) < 1e-12, 'held: it runs down');
    held.localHit = 0;
    assert.ok(!localPause(held, 1 / 60), 'free: it holds nothing');
  }
  console.log('sim-combat: hitbox reach, strikes, the counter window, the parry query, the counter key\u0027s pick, the deflect\u0027s availability, the freeflow picker, target picks, healing, body separation, phases and poise, the stun, the Finishing Blow, the signs, defence, the run and pivot, the actions in time, the resolve order and the hit-pauses passed.');
})().catch(e => { console.error(e); process.exit(1); });
