'use strict';
// The crowd rebuilt as a typed instance (src/sim/crowd.ts): places spread round the player, one turn at a time, a beat
// between starts, bosses never wait. node tests/sim-crowd.cjs
const assert = require('node:assert/strict');

(async () => {
  const { Crowd } = await import('../src/sim/index.ts');
  const RULES = { fighters: 2, at: 1, gap: 0.5, archerGap: 1 }, AI = { gap: 0.3, busyMul: 0.5, busyCooldown: 1 };
  let level = { story: true };
  const crowd = new Crowd({ level: () => level, rulesFor: L => L && L.story ? RULES : null, ai: () => AI, sees: () => true });
  const GROUPS = { fighting: ['chase', 'windup', 'active', 'recover'], attacking: ['windup', 'active', 'recover'] };
  const foe = (id, x, z, more = {}) => ({ id, x, z, state: 'chase', cooldown: 0, sinceStrike: Infinity, reachable: true, def: { hp: 100 },
    alive: () => true, isBoss: () => false, in(g) { return GROUPS[g].includes(this.state); }, ...more });
  const p = { x: 0, z: 0, yaw: 0 };
  const foes = [foe('a', 0, 3), foe('b', 3, 0), foe('c', 0, -3, { def: { hp: 300 } }), foe('d', -3, 0)];
  crowd.update({ enemies: foes, player: p }, 1 / 60);
  const slots = foes.map(e => e.slot).sort((x, y) => x - y);
  for (let i = 1; i < slots.length; i++) assert.ok(Math.abs(slots[i] - slots[i - 1] - Math.PI / 2) < 1e-9, 'places spread evenly round the player');
  assert.equal(foes.filter(e => e.engaged).length, 2, 'only so many engaged');
  assert.ok(foes[2].engaged, 'the strongest first');
  assert.equal(foes.filter(e => e.turnNext).length, 1, 'one turn at a time');
  const holder = foes.find(e => e.turnNext), other = foes.find(e => e.engaged && !e.turnNext);
  assert.ok(crowd.allows(holder, {}) && !crowd.allows(other, {}), 'only the turn holder may start');
  crowd.started(holder); assert.equal(crowd.mayStart(), false, 'a beat between starts');
  crowd.update({ enemies: foes, player: p }, AI.gap); assert.equal(crowd.mayStart(), true, 'then free');
  holder.state = 'windup';
  assert.equal(crowd.busy(other), 1); assert.equal(crowd.chanceMul(other), 0.5, 'a busy crowd shrinks the others\' chances');
  const boss = foe('boss', 5, 5, { isBoss: () => true });
  assert.ok(crowd.allows(boss, {}), 'a boss never waits');
  level = null; crowd.ruleLevel = undefined;
  assert.ok(crowd.allows(other, {}), 'with no turn rules, anyone may start');
  console.log('sim-crowd: places, engagement, turns, the beat between starts and the busy crowd passed.');
})().catch(e => { console.error(e); process.exit(1); });
