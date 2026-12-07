'use strict';
// A foe's attacks read from their data (src/sim/enemy/attacks.ts) and Boss Rush's climb (src/sim/rush.ts), checked
// headless and against the old game's numbers. node tests/sim-enemy.cjs
const assert = require('node:assert/strict');

(async () => {
  const A = await import('../src/sim/enemy/attacks.ts');
  const R = await import('../src/sim/rush.ts');
  const SP = await import('../src/sim/enemy/spacing.ts');
  const GD = await import('../src/sim/enemy/guard.ts');
  const PH = await import('../src/sim/enemy/phases.ts');
  const CK = await import('../src/sim/enemy/clocks.ts');
  const AP = await import('../src/sim/enemy/approach.ts');
  const SG = await import('../src/sim/enemy/sight.ts');
  const HT = await import('../src/sim/enemy/hit.ts');
  const ST = await import('../src/sim/enemy/states.ts');
  const RM = await import('../src/sim/enemy/roam.ts');
  const AN = await import('../src/sim/enemy/answer.ts');
  const { CONFIG } = await import('../src/game/config.js');

  // --- Chances: an attack's own, else the lowest of its strong kinds', else the basic one.
  const C = { projectile: 0.2, dash: 0.4, rollOnly: 0.3, shove: 0.5, basic: 1 };
  assert.equal(A.attackChance({ range: 2, chance: 0.7 }, C), 0.7);
  assert.equal(A.attackChance({ range: 2, dash: true, shove: true }, C), 0.4, 'the lowest of its kinds');
  assert.equal(A.attackChance({ range: 2 }, C), 1, 'a basic one');
  assert.equal(A.strikesAtOnce({ range: 2 }), true); assert.equal(A.strikesAtOnce({ range: 2, shove: true }), false);
  assert.equal(A.isClose({ range: 8, minRange: 3 }), false, 'a gap closer reaches from afar');

  // --- Reach: reactions don't count.
  const set = [{ range: 2 }, { range: 3, shove: true }, { range: 9, projectile: true }, { range: 20, when: 'behind' }];
  assert.deepEqual(A.reachOf(set), { long: 9, short: 2, close: 2 });

  // --- The pick: odds by weight, from the random source given.
  const w = a => a.w;
  const opts = [{ w: 1 }, { w: 0 }, { w: 3 }];
  assert.equal(A.pickByChance(opts, w, () => 0), opts[0]);
  assert.equal(A.pickByChance(opts, w, () => 0.3), opts[2], 'a zero weight is never picked');
  assert.equal(A.pickByChance([{ w: 0 }], w, () => 0.5), null, 'all zero: none');
  { let draws = 0; A.pickByChance([{ w: 0 }], w, () => (draws++, 0.5)); assert.equal(draws, 1, 'one draw even then (seeded runs keep their order)'); }

  // --- Areas: a ring's band, a round burst, a box; which hits the floor marks.
  const out = { shape: 'box', inner: 0, outer: 0, hw: 0, hd: 0 };
  const ring = { fwd: 0, w: 0, d: 0, ring: { from: 1, to: 5, width: 1, time: 1 } };
  A.areaShape({ range: 5 }, { active: 0.5, box: ring }, out);
  assert.equal(out.shape, 'ring'); assert.equal(out.inner, 0.5); assert.equal(out.outer, 3.5, 'the band it reaches before the strike ends');
  assert.equal(A.hitReach({ range: 3 }, { active: 0.2, box: { fwd: 1, w: 2, d: 2, round: true } }, out), 2);
  assert.ok(Math.abs(A.hitReach({ range: 3 }, { active: 0.2, box: { fwd: 1, w: 2, d: 2 } }, out) - Math.hypot(1, 2)) < 1e-12);
  assert.equal(A.isAreaAttack({ range: 3, hits: [{ active: 1, box: { fwd: 1, w: 6, d: 1 } }] }, 5), true);
  assert.equal(A.isAreaAttack({ range: 3, hits: [{ active: 1, box: { fwd: 1, w: 2, d: 1 } }] }, 5), false);
  const stomp = { range: 4, anim: 'stomp', hits: [{ active: 0.2, box: { fwd: 0, w: 8, d: 8 } }, { active: 0.2, box: { fwd: 0, w: 8, d: 8 }, erupt: true }] };
  assert.deepEqual(A.areaHits(stomp, 3, out), [true, false], "a stomp's blow is marked, an eruption isn't");
  assert.deepEqual(A.areaHits({ ...stomp, dash: true }, 3, out), [false, false], 'nor a dash');
  assert.equal(A.areaDwell({ fwd: 0, w: 2, d: 2 }, 0.4, 0.5), 0.4, 'a box: the whole strike');
  assert.ok(A.areaDwell(ring.ring ? ring : ring, 1, 0.5) < 1, 'a ring passes over');

  // --- Boss Rush: the warm-up under the bosses' pace, then rising; par and bar shares.
  const P = CONFIG.pace;
  assert.ok(R.rushPace(0, P) < P.boss, 'the warm-up starts under the bosses own pace');
  let last = 0;
  for (let n = 0; n < 40; n++) { const v = R.rushPace(n, P); assert.ok(v >= last, `never falls (${n})`); last = v; }
  assert.ok(R.rushPace(1e6, P) <= P.max, 'capped');
  assert.equal(R.rushPar(0, P, CONFIG.swift), CONFIG.swift.par, 'the first fight: the base par');
  assert.ok(R.rushPar(0, P, CONFIG.swift, 2) > R.rushPar(0, P, CONFIG.swift, 1), 'two at once: longer');
  assert.ok(R.rushPar(0, P, CONFIG.swift, 1, 0.5) < R.rushPar(0, P, CONFIG.swift, 1), 'a stronger kit: shorter');
  const E = CONFIG.endless;
  assert.equal(R.rushHealth(1, P, E, 2), E.pairHealth, 'a pair: each its share');
  assert.equal(R.rushHealth(1, P, E, 1, 0), E.warmHealth[0] ?? 1, "the warm-up's share");
  assert.equal(R.rushHealth(0.5, P, E, 1), 0.5, 'its own share past the warm-up');
  assert.equal(R.pacedChance(0.5, 1), 0.5); assert.equal(R.pacedChance(1, 2), 1);
  assert.ok(R.pacedChance(0.5, 2) > 0.5, 'a faster boss strings more together');

  // --- Spacing: the distance held, holding ground, the fan-out steer.
  {
    const AT = { holdMax: 6, holdInset: 0.5 }, reach = { long: 9, short: 2, close: 2.5 };
    assert.equal(SP.holdReach(reach, AT), 6, 'an archer stays in the fight');
    assert.equal(SP.holdDistance({ attackReach: reach }, AT, null), 5.5);
    assert.equal(SP.holdDistance({ attackReach: reach, stepIn: true }, AT, null), 1.5, 'stepping in: inside its shortest');
    const TW = { wait: 7, reserve: 10, feint: { depth: 2 } };
    assert.equal(SP.holdDistance({ attackReach: reach }, AT, TW), 7, 'waiting its turn: further out');
    assert.equal(SP.holdDistance({ attackReach: reach, reserve: true, feintLeft: 1 }, AT, TW), 10, 'the reserve never feints');
    assert.equal(SP.holdDistance({ attackReach: reach, feintLeft: 1 }, AT, TW), 5, 'a feint comes closer');
    const G = { margin: 1 }, foe = { attackReach: reach, def: {} };
    assert.equal(SP.holdsGround(foe, false, G, 3), true); assert.equal(SP.holdsGround(foe, false, G, 4), false);
    assert.equal(SP.holdsGround(foe, true, G, 1), false, 'a boss moves'); assert.equal(SP.holdsGround({ ...foe, ranged: true }, false, G, 1), false);
    assert.equal(SP.holdsGround({ ...foe, def: { holdGround: false } }, false, G, 1), false, 'a def opts out');
    const S = { gap: 1, push: 0.6, slide: 0.4 }, out = [9, 9];
    const body = (x, z, o = {}) => ({ x, y: 0, z, radius: 0.5, def: {}, state: 'chase', alive: () => true, ...o });
    const me = body(0, 0);
    SP.spacingSteer(me, [me, body(5, 0)], S, 0, 1, 'executed', out); assert.deepEqual(out, [0, 0], 'none near: no steer');
    SP.spacingSteer(me, [body(1, 0)], S, 0, 1, 'executed', out);
    assert.ok(out[0] < 0, 'pushed away from the one beside it'); assert.ok(out[1] > 0, 'and slid round the player');
    SP.spacingSteer(me, [body(1, 0, { state: 'executed' }), body(1, 0, { asleep: true })], S, 0, 1, 'executed', out); assert.deepEqual(out, [0, 0], 'held or asleep: ignored');
    SP.spacingSteer({ ...me, def: { spacing: false } }, [body(1, 0)], S, 0, 1, 'executed', out); assert.deepEqual(out, [0, 0], 'a def opts out');
    const far = SP.spacingSteer(body(0, 0, { bodyAhead: () => 2 }), [body(3, 0)], S, 0, 1, 'executed', [0, 0]);
    assert.ok(far[0] < 0, 'what it carries before it counts');
  }
  // --- The choice: a basic close attack in reach strikes now; the rest roll their chance; reactions when their situation holds.
  {
    const jab = { id: 'jab', range: 2 }, lunge = { id: 'lunge', range: 6, minRange: 3, dash: true }, shot = { id: 'shot', range: 12, projectile: true };
    const late = { id: 'late', range: 2, hpBelow: 0.5 }, tail = { id: 'tail', range: 3, when: 'behind' };
    const e = { cooldown: 0, yaw: 0, hp: 100, def: { hp: 100, attacks: [jab, lunge, shot, late, tail] } };
    let rolls = 0;
    const H = { mayStart: () => true, allows: () => true, chanceMul: () => 1, spent: () => false, weight: a => a.dash ? 0.5 : a.projectile ? 0.3 : 1, rand: () => (rolls++, 0) };
    const S = { inReach: [], close: [] };
    assert.equal(A.chooseAttack(e, 1.5, 0, 1 / 60, 1, H, S), jab, 'a basic close attack in reach: now');
    assert.equal(A.chooseAttack({ ...e, hp: 40 }, 1.5, 0, 1 / 60, 1, H, S), jab, 'the pick weighs the close ones (rand 0: the first)');
    assert.equal(A.chooseAttack({ ...e, cooldown: 1 }, 1.5, 0, 1 / 60, 1, H, S), null, 'not while cooling down');
    assert.equal(A.chooseAttack(e, 1.5, 2, 1 / 60, 1, H, S), null, 'not facing away');
    assert.equal(A.chooseAttack(e, 4, 0, 1 / 60, 1, H, S), lunge, 'out of close reach: a gap closer rolls (rand 0 wins)');
    assert.equal(A.chooseAttack(e, 4, 0, 1 / 60, 1, H, S, true), shot, 'shots only');
    assert.equal(A.chooseAttack(e, 4, 0, 1 / 60, 1, { ...H, rand: () => 0.99 }, S), null, 'a roll lost: nothing');
    assert.equal(A.chooseAttack({ ...e, stepIn: true, strikeFrom: 1 }, 1.5, 0, 1 / 60, 1, H, S), shot, 'stepping in: no jab until within strikeFrom; the shot still rolls');
    assert.equal(A.chooseAttack(e, 1.5, 0, 1 / 60, 1, { ...H, spent: a => a === jab }, S), shot, 'a spent move is skipped: the shot rolls instead');
    assert.equal(A.chooseReaction(e, 2, 1 / 60, H, a => a.when === 'behind', a => 1), tail, 'a reaction whose situation holds');
    assert.equal(A.chooseReaction(e, 2, 1 / 60, H, () => false, a => 1), null);
    assert.equal(A.chooseReaction(e, 5, 1 / 60, H, () => true, a => 1), null, 'out of its range');
  }
  // --- The guard: hyper-armour, the shield, the beat.
  {
    const sw = { hits: [{ startup: 1 }, { startup: 0.5 }] };
    assert.equal(GD.armoured({ state: 'windup', stateTime: 0.2, hitIndex: 0, attack: sw }, 0.5), false, 'early in a wind-up: a light blow stops it');
    assert.equal(GD.armoured({ state: 'windup', stateTime: 0.6, hitIndex: 0, attack: sw }, 0.5), true, 'past `from`: armoured');
    assert.equal(GD.armoured({ state: 'windup', stateTime: 0, hitIndex: 1, attack: sw }, 0.5), true, "a string's later blow");
    assert.equal(GD.armoured({ state: 'active', stateTime: 0, hitIndex: 0, attack: { ...sw, open: true } }, 0.5), false, 'a shout never is');
    assert.equal(GD.armoured({ state: 'windup', stateTime: 0, hitIndex: 0, attack: sw, rallyLeft: 1 }, 0.5), true, 'rallied');
    const G = { arc: 1, breakers: ['heavy'], lowerReach: 1 };
    const foe = (o = {}) => ({ x: 0, z: 0, yaw: 0, state: 'chase', hp: 100, playerDist: 5, attackReach: { short: 2 }, def: { hp: 100, guard: G }, ...o });
    const W = { guardStates: new Set(['chase', 'idle']), fighting: () => true, rankHolds: () => true };
    assert.equal(GD.guarding(foe(), W), true);
    assert.equal(GD.guarding(foe({ state: 'windup' }), W), false, 'not while attacking');
    assert.equal(GD.guarding(foe({ stepIn: true, playerDist: 2.5 }), W), false, 'lowered stepping in to strike');
    assert.equal(GD.guarding(foe({ def: { hp: 100, guard: G, drill: true } }), { ...W, rankHolds: () => false }), false, 'a broken rank drops its wall');
    assert.equal(GD.guarding(foe({ def: { hp: 100, guard: G, fireFed: true } }), W), false, 'fire-fed: only while fed');
    assert.equal(GD.shieldTurns(foe(), true, false, 'light', { x: 0, z: 3 }), true, 'a blow from the front');
    assert.equal(GD.shieldTurns(foe(), true, false, 'light', { x: 0, z: -3 }), false, 'not from behind');
    assert.equal(GD.shieldTurns(foe(), true, false, 'heavy', { x: 0, z: 3 }), false, "a soldier's breaker");
    assert.equal(GD.shieldTurns(foe(), true, true, 'heavy', { x: 0, z: 3 }), true, "a boss's shield holds it");
    const B = { every: 2, quicken: 0.5, guard: 0.3 }, k = foe({ def: { hp: 100, guard: G, beat: B } });
    assert.equal(GD.beatPeriod(B, 100, 100), 2); assert.equal(GD.beatPeriod(B, 0, 100), 1, 'quickens as health runs out');
    assert.equal(GD.beatNear(k), Infinity, 'no time kept yet');
    let tocks = 0; for (let i = 0; i < 121; i++) if (GD.beatStep(k, true, 1 / 60)) tocks++;
    assert.equal(tocks, 1); assert.ok(GD.beatNear(k) < 0.05, 'just past a tock');
    assert.equal(GD.guarding(k, W), true, 'its guard is up near the tock');
    for (let i = 0; i < 50; i++) GD.beatStep(k, true, 1 / 60);
    assert.equal(GD.guarding(k, W), false, 'and down between tocks');
    GD.beatStep(k, false, 1 / 60); assert.equal(GD.beatNear(k), Infinity, 'a stop resets it');
  }
  // --- The break-off and punish answer: the quickest plain blow that reaches; mashed after a run of blows.
  {
    const hit = (startup, o = {}) => [{ startup, active: 0.1, ...o }];
    const slow = { id: 'slow', range: 2, hits: hit(0.8) }, quick = { id: 'quick', range: 2, hits: hit(0.4) }, quick2 = { id: 'quick2', range: 2, hits: hit(0.4) };
    const leap = { id: 'leap', range: 2, hits: hit(0.1, { leap: true }) }, shot = { id: 'shot', range: 9, projectile: true, hits: hit(0.05) };
    const area = { id: 'area', range: 2, hits: hit(0.6) };
    const e = { cooldown: 0, yaw: 0, hp: 100, def: { hp: 100, attacks: [slow, quick, quick2, leap, shot, area] } };
    const none = () => false, one = () => 1;
    assert.equal(A.quickestReaching(e, 2, 0, 0.3, none, one, none), quick, 'the quickest, the first of equals; never a leap or a shot');
    assert.equal(A.quickestReaching(e, 2, 0, 0.3, none, one, a => a === area), area, 'an area attack counts quicker');
    assert.equal(A.quickestReaching(e, 2.5, 0, 0.3, none, one, none), null, 'out of reach');
    assert.equal(A.quickestReaching(e, 2.5, 1, 0.3, none, one, none), quick, 'within reach + the margin');
    assert.equal(A.quickestReaching(e, 2, 0, 0.3, a => a === quick || a === quick2, one, none), area, 'spent ones skipped');
    assert.equal(A.quickestReaching(e, 2, 0, 0.3, none, a => a === slow ? 1 : 0, none), slow, 'only ones with a chance');
    const M = { hits: 6, foeHits: 3, gap: 0.5 };
    assert.equal(A.mashed({ mash: 3, chainTime: 0.2 }, M, false), true);
    assert.equal(A.mashed({ mash: 3, chainTime: 0.2 }, M, true), false, 'a boss takes more');
    assert.equal(A.mashed({ mash: 3, chainTime: 0.9 }, M, false), false, 'a gap ends the run');
  }
  // --- Moving while holding: close in, back off past the band, circle to its place; a lone boss circles.
  {
    const A = { holdBand: 1, holdSpeedMul: 0.6, orbit: { speed: 0.3, flip: [1, 2] } };
    const M = { circle: { speed: 0.45, flip: [1.6, 3.2] }, close: { beyond: 3, mul: 1.5 }, respace: { mul: 1.4 } };
    const W = (o = {}) => ({ want: 4, ground: false, boss: false, alone: () => true, orbits: () => false, steer: () => [0, 0], moveRate: () => 1, rand: () => 0.5, ...o });
    const mover = (x, z, o = {}) => ({ x, z, slot: null, circleLeft: 1, circleDir: 1, def: { speed: 5 }, ...o });
    const P = { x: 0, z: 0 }, out = [0, 0];
    SP.holdVelocity(mover(0, 8), P, 8, 1 / 60, A, M, W(), out); assert.ok(out[1] < 0 && Math.abs(out[0]) < 1e-9, 'too far: straight in');
    assert.ok(Math.abs(Math.hypot(...out) - 5) < 1e-9, 'at full speed');
    const close = mover(0, 2); SP.holdVelocity(close, P, 2, 1 / 60, A, M, W(), out);
    assert.equal(close.backingOff, true); assert.ok(out[1] > 0, 'too close: backs off');
    const held = mover(0, 2); SP.holdVelocity(held, P, 2, 1 / 60, A, M, W({ ground: true }), out);
    assert.deepEqual(out, [0, 0], 'holding its ground: it stands');
    SP.holdVelocity(mover(0, 4), P, 4, 1 / 60, A, M, W(), out); assert.deepEqual(out, [0, 0], 'at its distance: stands and watches');
    SP.holdVelocity(mover(0, 4, { slot: Math.PI / 2 }), P, 4, 1 / 60, A, M, W(), out); assert.ok(out[0] > 0, 'circles toward its place');
    const boss = mover(0, 4, { circleLeft: 0.001 }); SP.holdVelocity(boss, P, 4, 1 / 60, A, M, W({ boss: true }), out);
    assert.equal(boss.circleDir, -1, 'a lone boss flips its circling'); assert.ok(Math.abs(boss.circleLeft - 2.4) < 1e-9, 'for a while drawn from the flip range');
    assert.ok(out[0] < 0, 'and circles the other way');
  }
  // --- Bars: a phase's def, the health share, a blow's share and cap, a loss.
  {
    const a1 = { id: 'a' }, a2 = { id: 'b' };
    const base = { hp: 1000, poise: 50, attacks: [a1, a2], phases: { one: { hp: 800 }, two: { hp: 600, attacks: ['b'], poise: 90 } } };
    const two = PH.phaseDef(base, 'two', 1);
    assert.equal(two.hp, 600); assert.equal(two.poise, 90); assert.deepEqual(two.attacks, [a2], 'its attacks by id'); assert.equal(two.phaseId, 'two');
    assert.equal(PH.phaseDef(base, 'one', 0.5).hp, 400, 'at its share'); assert.equal(PH.phaseDef(base, 'one', 1).attacks, base.attacks);
    assert.equal(PH.sharedBar(base, 'two', 0.5), 300); assert.equal(PH.sharedBar(base, undefined, 0.5), 500, 'no phases: the base bar');
    assert.equal(PH.keptHealth(50, 100, 200), 100, 'kept in proportion'); assert.equal(PH.keptHealth(100, 100, 50), 50);
    assert.equal(PH.blowDamage(10, 1.5, Infinity), 15); assert.equal(PH.blowDamage(10, 1.5, 12), 12, 'capped');
    assert.equal(PH.afterLoss(10, 30, false), 0); assert.equal(PH.afterLoss(10, 30, true), 1, 'only the Finishing Blow fells it');
    assert.equal(PH.afterLoss(0.5, 30, true), 0.5);
  }
  // --- The clocks: its state's clock at its pace, the prey standing still, resonance, mending.
  {
    const T = { ramp: 0.5, stillPace: 0.5 };
    const foe = (o = {}) => ({ state: 'recover', stateTime: 0, pace: 2, recoverMul: 1, leanK: 0, chainTime: 0, blockTime: 0, struckTime: 0, shotClock: 0, preyStill: 0,
      sinceStrike: 0, cracks: 0, crackTime: 0, resonance: 0, learned: [], hp: 50, mendPool: 0, wounds: [], def: { hp: 100 }, ...o });
    const W = (o = {}) => ({ windupRate: () => 1.5, reels: false, attacking: () => false, held: false, alive: true, clearWounds() {}, ...o });
    const r = foe(); CK.stepClocks(r, null, 0.1, T, W()); assert.ok(Math.abs(r.stateTime - 0.2) < 1e-12, 'a recovery runs at its pace');
    const w = foe({ state: 'windup' }); CK.stepClocks(w, null, 0.1, T, W()); assert.ok(Math.abs(w.stateTime - 0.15) < 1e-12, 'a wind-up at its rate');
    const l = foe({ state: 'chase', def: { hp: 100, lean: 1 } }); CK.stepClocks(l, null, 0.1, T, W()); assert.ok(Math.abs(l.leanK - 0.2) < 1e-12, 'the lean grows in');
    const s = foe(), prey = { x: 0, z: 0 };
    for (let i = 0; i < 10; i++) CK.stepClocks(s, prey, 0.1, T, W());
    assert.ok(Math.abs(s.preyStill - 0.9) < 1e-9, 'its prey stood still (from the second step)');
    prey.x = 1; CK.stepClocks(s, prey, 0.1, T, W()); assert.equal(s.preyStill, 0, 'it moved');
    const rz = foe({ resonance: 5, struckTime: 3, def: { hp: 100, resonance: { delay: 2, decay: 10 } } });
    CK.stepClocks(rz, null, 0.1, T, W()); assert.ok(Math.abs(rz.resonance - 4) < 1e-9, 'resonance fades once no blow lands');
    CK.stepClocks(rz, null, 0.1, T, W({ held: true })); assert.equal(rz.resonance, 0, 'a Finishing Blow empties it');
    const m = foe({ mendPool: 20, wounds: [{ pool: 20, since: 0 }], def: { hp: 100, mend: { rate: 0.1, delay: 0.5 } } });
    for (let i = 0; i < 10; i++) CK.stepClocks(m, null, 0.1, T, W());
    assert.ok(m.hp > 50 && m.hp <= 56, `wounds mend after the delay (${m.hp})`); assert.ok(Math.abs(m.mendPool - (20 - (m.hp - 50))) < 1e-9);
  }
  // --- Stepping in: the turn's holder steps in, the others wait and feint; with no turns, commit or now and then step in.
  {
    const A = { commitReach: 1, approach: 0.3, stepOut: 2 }, T = { hold: 1, feint: { chance: 1, time: 0.5 } };
    const foe = (o = {}) => ({ stepIn: false, stepInNearest: 0, strikeFrom: 0, cooldown: 0, turnNext: false, turnWait: 0, turnSkip: false, reserve: false, feintLeft: 0,
      attackReach: { close: 2, short: 1.5 }, def: {}, ...o });
    const W = (o = {}) => ({ rules: null, takesTurns: () => true, holdReach: () => 6, approachMul: () => 1, rand: () => 0, ...o });
    const t = foe({ turnNext: true }); AP.approachStep(t, 5, 0.1, A, W({ rules: T }));
    assert.equal(t.stepIn, true, "the turn's holder steps in"); assert.equal(t.strikeFrom, 1.5);
    const slow = foe({ turnNext: true, turnWait: 0.95, stepIn: true }); AP.approachStep(slow, 5, 0.1, A, W({ rules: T }));
    assert.equal(slow.turnSkip, true, 'a turn it could not take passes');
    const w = foe({ stepIn: true }); AP.approachStep(w, 5, 0.1, A, W({ rules: T }));
    assert.equal(w.stepIn, false, 'waiting its turn: it holds off'); assert.equal(w.feintLeft, 0.5, 'and feints in now and then');
    const c = foe(); AP.approachStep(c, 2.5, 0.1, A, W()); assert.equal(c.stepIn, true, 'just short of its close reach: commits'); assert.equal(c.strikeFrom, 2);
    const h = foe(); AP.approachStep(h, 5, 0.1, A, W({ rand: () => 0.99 })); assert.equal(h.stepIn, false, 'holding: its roll lost');
    AP.approachStep(h, 5, 0.1, A, W()); assert.equal(h.stepIn, true, 'its roll won: steps in');
    AP.approachStep(h, 8, 0.1, A, W()); assert.equal(h.stepIn, false, 'the player got well away: back to holding');
  }
  // --- Sight: a cone ahead while unaware, all round otherwise; in range, in its arena, no wall; engage within its leash.
  {
    const V = { cone: 1, near: 1.2 }, out = {};
    const e = (o = {}) => ({ yaw: 0, notice: 10, leash: 15, ...o });
    const W = (o = {}) => ({ fullTracking: false, narrow: () => true, inArena: () => true, blocked: () => false, ...o });
    assert.equal(SG.sight(e(), true, 5, 0, 0, 2, V, W(), out).engage, true, 'ahead, in range: engages');
    assert.equal(SG.sight(e(), true, 5, Math.PI, 0, 2, V, W(), out).sees, false, 'unaware: not behind it');
    assert.equal(SG.sight(e(), true, 1, Math.PI, 0, 2, V, W(), out).sees, true, 'unless very near');
    assert.equal(SG.sight(e(), true, 5, Math.PI, 0, 2, V, W({ narrow: () => false }), out).sees, true, 'fighting: all round');
    assert.equal(SG.sight(e(), true, 12, 0, 0, 2, V, W(), out).sees, false, 'past its notice');
    assert.equal(SG.sight(e(), true, 12, 0, 0, 2, V, W({ fullTracking: true }), out).sees, true, 'a boss arena: any range');
    assert.equal(SG.sight(e(), true, 5, 0, 0, 2, V, W({ blocked: () => true }), out).sees, false, 'a wall between');
    assert.equal(SG.sight(e(), true, 5, 0, 0, 2, V, W({ inArena: () => false }), out).sees, false, 'outside its arena');
    const up = SG.sight(e(), true, 5, 0, 4, 2, V, W(), out); assert.equal(up.sees, true); assert.equal(up.engage, false, 'too far above: no way to it');
    assert.equal(SG.sight(e({ ranged: true }), true, 5, 0, 4, 2, V, W(), out).engage, true, 'an archer takes aim anyway');
    assert.equal(SG.sight(e({ notice: 30, leash: 8 }), true, 10, 0, 0, 2, V, W(), out).engage, false, 'never past its leash');
    assert.equal(SG.sight(e(), false, 5, 0, 0, 2, V, W(), out).sees, false, 'a fallen player is not seen');
  }
  // --- A landed blow: resonance, wounds, the reaction.
  {
    const R = { max: 10, light: 1, heavy: 3, breakers: ['heavy'] };
    assert.equal(HT.resonanceAfter(2, R, 'light', false, false), 3); assert.equal(HT.resonanceAfter(2, R, 'heavy', false, false), 5, 'a breaker fills more');
    assert.equal(HT.resonanceAfter(9, R, 'heavy', false, false), 10, 'capped'); assert.equal(HT.resonanceAfter(2, R, 'light', true, false), 2, 'not while it lies open');
    const me = { id: 'p1' }, solo = { hp: 10 };
    assert.equal(HT.woundOwner(me), 'p1'); assert.equal(HT.woundOwner(solo), solo); assert.equal(HT.woundOwner({ x: 1 }), null, "a bolt's point shares one");
    const wounds = [0, 1, 2, 3].map(() => ({ who: null, pool: 0, since: 0 }));
    const Mn = { share: 0.5, cap: 0.2 };
    let pool = HT.openWound(wounds, 'p1', 20, 0, 80, 100, Mn); assert.equal(pool, 10, 'half the blow opens');
    pool = HT.openWound(wounds, 'p1', 40, pool, 40, 100, Mn); assert.equal(pool, 20, 'at most the cap open at once');
    assert.equal(wounds[0].pool, 20, "its own wound widens"); wounds[0].since = 5; HT.keepWound(wounds, 'p1'); assert.equal(wounds[0].since, 0, 'a counter keeps it open');
    assert.equal(HT.hitReaction('poiseStagger', 0.3, false, false, false, false), 'stagger');
    assert.equal(HT.hitReaction('poiseFlinch', 0.3, true, false, false, false), 'hurt');
    assert.equal(HT.hitReaction('poiseFlinch', 0.3, false, true, true, false), null, 'its armour holds the wind-up');
    assert.equal(HT.hitReaction('poiseFlinch', 0.3, false, true, false, false), 'hurt', 'early in a wind-up it flinches');
    assert.equal(HT.hitReaction('poiseFlinch', 0, true, false, false, true), 'chase', 'no flinch time: an unaware one turns to fight');
    assert.equal(HT.hitReaction('poiseNone', 0.3, true, false, false, false), null);
  }
  // --- State timers and the wind-up's moves.
  {
    const def = { flinchTime: 0.4, staggerTime: 1, parriedTime: 1.2 };
    assert.equal(ST.hurtOver({ stateTime: 0.5, def }), true); assert.equal(ST.hurtOver({ stateTime: 0.5, flinchFor: 0.8, def }), false, "a heavy blow's longer flinch");
    assert.equal(ST.staggerOver({ stateTime: 0.5, stunFor: 0.4, def }), true, "a stun's reel"); assert.equal(ST.staggerOver({ stateTime: 0, riseDue: true, def }), true);
    assert.equal(ST.parriedOver({ stateTime: 1, parriedFor: 0.9, def }), true); assert.equal(ST.parriedOver({ stateTime: 1, parriedFor: null, def }), false, 'its def length');
    assert.equal(ST.phaseBar(0, 2, 100), 0, 'kneels empty'); assert.equal(ST.phaseBar(2, 2, 100), 100, 'whole at the end'); assert.ok(ST.phaseBar(1.2, 2, 100) > 0);
    const h = { stateTime: 0.3, holdLeft: null }, H = { at: 0.5, chance: 1, time: [0.4, 0.6] };
    ST.windupHold(h, 0.5, H, 0.1, () => 0); assert.ok(Math.abs(h.holdLeft - 0.3) < 1e-9, 'the freeze drawn once, at its point'); assert.equal(h.stateTime, 0.25, 'the clock held there');
    const n = { stateTime: 0.3, holdLeft: null }; ST.windupHold(n, 0.5, { ...H, chance: 0 }, 0.1, () => 0.5); assert.equal(n.holdLeft, 0, 'its roll lost: no freeze');
    const box = { fwd: 1, d: 2 }; assert.equal(ST.strikeReaches(box, 1.9, 0.4), true); assert.equal(ST.strikeReaches(box, 2, 0.4), false);
    const o = [0, 0]; ST.strideVelocity(0, { speed: 3, side: 1 }, false, o); assert.deepEqual(o, [1, 3], 'forward and drifting left');
    ST.strideVelocity(0, { speed: 3, side: 0 }, true, o); assert.deepEqual(o, [0, 0], 'stops once the strike reaches');
    ST.blinkVelocity(0, 10, { dist: 2 }, 0.5, o); assert.deepEqual(o, [0, 16], 'rushes to its spot before the player');
    ST.blinkVelocity(0, 10, { dist: 2, back: 3 }, 0.5, o); assert.deepEqual([o[0] + 0, o[1]], [0, -6], 'or away');
    assert.equal(ST.burrowSpeed(0.2, 1, { lock: 0.5, speed: 4 }, 5, 2), 4); assert.equal(ST.burrowSpeed(0.6, 1, { lock: 0.5, speed: 4 }, 5, 2), 0, 'locked');
    assert.equal(ST.burrowSpeed(0.2, 1, { lock: 0.5, speed: 4 }, 1.5, 2), 0, 'beside the player: still');
  }
  // --- A hit's strike: its own damage at the foe's share, pulls, lines, hands, unguardable blows.
  {
    const by = {}, half = n => n / 2;
    const s1 = A.hitStrike({ damage: 10 }, { id: 'jab' }, { damage: 30 }, true, half, by); assert.equal(s1.damage, 15); assert.equal(s1.rollOnly, undefined);
    const s2 = A.hitStrike({ damage: 10 }, { id: 'hook' }, { pull: 2, hook: { reel: 1 } }, true, half, by);
    assert.equal(s2.rollOnly, true, 'a pull: no guard holds it'); assert.equal(s2.hookBy, by);
    const s3 = A.hitStrike({ damage: 10 }, { id: 'grab' }, { seize: {} }, true, half, by); assert.equal(s3.seizeAttack, 'grab'); assert.equal(s3.seizeBy, by);
    assert.equal(A.hitStrike({ damage: 10 }, { id: 'red' }, {}, false, half, by).rollOnly, true, 'a blow no counter turns');
    assert.equal(A.hitStrike({ damage: 10 }, { id: 'shot', projectile: {} }, {}, false, half, by).rollOnly, undefined, 'a shot keeps its own rule');
  }
  // --- Out of the fight: searching, walking home, giving up.
  {
    const S = { speedMul: 0.5, arrive: 0.8, look: 2, max: 9, lookRate: 1.6, lookTurn: 0.25 }, out = [0, 0];
    const foe = (o = {}) => ({ x: 0, z: 0, yaw: 0, stateTime: 0, searchLook: 0, leash: 10, homeLeash: 20, home: { x: 0, z: -10 }, lastSeen: { x: 0, z: 5 }, def: { speed: 4, turnRate: 3 }, ...o });
    const W = (o = {}) => ({ playerAlive: true, hunting: false, playerFromHome: 12, dist: 8, reach: true, sightLost: () => true, ...o });
    assert.equal(RM.searchStep(foe(), W({ playerAlive: false }), S, 0.1, out), 'return');
    assert.equal(RM.searchStep(foe({ stateTime: 10 }), W(), S, 0.1, out), 'return', 'searched long enough');
    assert.equal(RM.searchStep(foe(), W({ sightLost: () => false }), S, 0.1, out), 'chase', 'seen again');
    const f = foe(); assert.equal(RM.searchStep(f, W(), S, 0.1, out), null); assert.deepEqual(out, [0, 2], 'walks warily to where it last saw them');
    assert.equal(RM.searchStep(foe(), W({ hunting: true }), S, 0.1, out), null); assert.deepEqual(out, [0, 4], 'hunting: at full pace');
    const there = foe({ lastSeen: { x: 0, z: 0.5 } }); RM.searchStep(there, W(), S, 0.1, out); assert.ok(there.searchLook > 0, 'there: it looks about');
    there.searchLook = 2; assert.equal(RM.searchStep(there, W(), S, 0.1, out), 'return', 'then goes home');
    const h = foe({ x: 0, z: 0 }); assert.equal(RM.homeStep(h, 0.5, 0.1, out), 10); assert.deepEqual([out[0] + 0, out[1]], [0, -2]);
    const lost = { stateTime: 0.05, homeBest: 0, homeSince: 0 };
    assert.equal(RM.homeLost(lost, 10, 0.1, 3), false); lost.stateTime = 3.2; assert.equal(RM.homeLost(lost, 10, 0.1, 3), true, 'no nearer home in a while');
    lost.pinned = 1; assert.equal(RM.homeLost(lost, 10, 0.1, 3), false, 'unless pinned');
    assert.ok(Math.abs(RM.turnToward(0, 3, 0.5) - 0.5) < 1e-12, 'turns at most its rate');
  }
  // --- Answers: the punish, the break-off, the regroup.
  {
    const blow = { hits: [{ startup: 0.2, active: 0.1, follow: 0.2 }], recovery: 0.3 };
    assert.ok(!AN.blowOpen(null, 0) && !AN.blowOpen(blow, 0.1) && !AN.blowOpen(blow, 0.25), 'wind-up and strike: shut');
    assert.ok(AN.blowOpen(blow, 0.4) && AN.blowOpen(blow, 0.7), 'follow-through and recovery: open');
    const P = { arc: 0.5, chance: 0.5, bossChance: 0.9, reach: 1 };
    let draws = 0; const r = v => () => (draws++, v);
    const W = { boss: false, mayStart: () => true, allows: () => true, quickest: () => 'jab' };
    const f = (o = {}) => ({ yaw: 0, punishFor: null, blockTime: 9, def: {}, ...o });
    const e = f(); assert.equal(AN.punish(e, 'cut:p', 2, 0, P, W, r(0.1)), 'jab'); assert.equal(e.punishFor, 'cut:p');
    assert.equal(AN.punish(e, 'cut:p', 2, 0, P, W, r(0.1)), null, 'one roll per blow');
    AN.punish(e, null, 2, 0, P, W, r(0.1)); assert.equal(e.punishFor, null, 'the blow over: forgotten');
    draws = 0; assert.equal(AN.punish(f(), 'cut:p', 2, 1, P, W, r(0.1)), null, 'not facing it'); assert.equal(draws, 0, 'and no roll');
    assert.equal(AN.punish(f(), 'cut:p', 2, 0, P, W, r(0.7)), null, 'the roll fails');
    assert.equal(AN.punish(f(), 'cut:p', 2, 0, P, { ...W, boss: true }, r(0.7)), 'jab', 'a boss punishes more often');
    assert.equal(AN.punish(f({ blockTime: 0.1, def: { guard: { bash: { hold: 0.5 } } } }), 'cut:p', 2, 0, P, W, r(0)), null, 'a door holds behind its guard');
    assert.equal(AN.punish(f(), 'cut:p', 2, 0, P, { ...W, allows: () => false }, r(0)), null, 'not its turn');
    const m = { mash: 3, def: {} };
    assert.equal(AN.breakOff(m, false, 2, 1, W), null); assert.equal(AN.breakOff({ mash: 3, fed: 1, def: { mimic: 1 } }, true, 2, 1, W), null, 'a fed mimic gives it back');
    assert.equal(AN.breakOff(m, true, 2, 1, W), 'jab'); assert.equal(m.mash, 0, 'its mash spent');
    assert.ok(AN.recoverBreaks(0.5, 1, 1, 0.4) && !AN.recoverBreaks(0.3, 1, 1, 0.4) && !AN.recoverBreaks(0.5, 1, 2, 0.4), 'break-off through recovery, never dashed through');
    const g = { stepIn: false, stepInNearest: 0, strikeFrom: 0, attackReach: { short: 1.5 } };
    AN.regroup(g, 5, 4, 0, () => 1); assert.ok(!g.stepIn, 'beyond its hold: no');
    AN.regroup(g, 3, 4, 0.5, () => 0.2); assert.ok(!g.stepIn, 'it kites');
    AN.regroup(g, 3, 4, 0.5, () => 0.8); assert.deepEqual([g.stepIn, g.stepInNearest, g.strikeFrom], [true, 3, 1.5], 'steps in again');
  }
  // --- The legacy names read the same rules: the engine's own copy against the typed one.
  const sim = require('../server/headless.cjs').shared();
  for (const won of [0, 2, 4, 9, 20, 33]) {
    assert.equal(sim.rushPace(won), R.rushPace(won, P), `rushPace(${won})`);
    assert.equal(sim.rushPar(won, 2, 0.1, 1.2), R.rushPar(won, P, CONFIG.swift, 2, 0.1, 1.2), `rushPar(${won})`);
  }
  console.log('sim-enemy: attack chances, reach, the pick, area shapes, Boss Rush pace, par and bar shares, spacing, the attack choice, the guard, the break-off answer, moving while holding, bars and phases, the clocks, stepping in, sight, a landed blow, state timers and wind-up moves, the hit strike, searching, walking home, the punish, break-off and regroup passed.');
})().catch(e => { console.error(e); process.exit(1); });
