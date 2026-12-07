'use strict';
// A foe's attacks read from their data (src/sim/enemy/attacks.ts) and Boss Rush's climb (src/sim/rush.ts), checked
// headless and against the old game's numbers. node tests/sim-enemy.cjs
const assert = require('node:assert/strict');

(async () => {
  const A = await import('../src/sim/enemy/attacks.ts');
  const R = await import('../src/sim/rush.ts');
  const SP = await import('../src/sim/enemy/spacing.ts');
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
  // --- The legacy names read the same rules: the engine's own copy against the typed one.
  const sim = require('../server/headless.cjs').shared();
  for (const won of [0, 2, 4, 9, 20, 33]) {
    assert.equal(sim.rushPace(won), R.rushPace(won, P), `rushPace(${won})`);
    assert.equal(sim.rushPar(won, 2, 0.1, 1.2), R.rushPar(won, P, CONFIG.swift, 2, 0.1, 1.2), `rushPar(${won})`);
  }
  console.log('sim-enemy: attack chances, reach, the pick, area shapes, Boss Rush pace, par and bar shares, spacing, the attack choice passed.');
})().catch(e => { console.error(e); process.exit(1); });
