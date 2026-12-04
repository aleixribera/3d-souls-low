'use strict';
// Attack turns (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md; js/crowd.js, CONFIG.turns): on the first
// island one foe attacks at a time, never two melee blows of different foes within CONFIG.turns.gap s, at most three
// engaged (the rest wait out), a masher still gets hit; two players in a Story fight each have their own turn; Boss
// Rush has no turns. node tests/attack-turns.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const G = (sim, n) => sim.inspect().Game.update.constructor('return ' + n)();

// One fight in the arena as Corvel's (crowd.forLevel), `bots` bodies; per player id, blows and the most mid-attack at once.
function fight(ids, { bots = 1, level = 'corvel', seconds = 30, seed = 4100, mash = false, idle = false, each = null } = {}) {
  const sim = createSimulation({ seed, maxBots: bots });
  if (mash || idle) {   // the masher: at the nearest foe, light attack again and again, no block, no dodge (idle: stands still)
    const bot = G(sim, 'bot'), make = bot.create;
    bot.create = (...a) => { const b = make(...a); b.think = (dt, me, enemies) => {
      b.hands.tick(dt);
      const e = enemies.filter(o => o.alive()).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0];
      if (!e || !me.alive() || idle) return { mv: { x: 0, z: 0, has: false }, lock: null };
      const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < 2.2) b.hands.press('light');
      return { mv: d > 1.6 ? { x: (e.x - me.x) / d, z: (e.z - me.z) / d, has: true } : { x: 0, z: 0, has: false }, lock: e };
    }; return b; };
  }
  for (let i = 0; i < bots; i++) sim.addBot();
  sim.start('arena', ids[0], ids.slice(1)); sim.setPlayers([]);
  const { Game, players } = sim.inspect(), crowd = G(sim, 'crowd'), ES = G(sim, 'ES');
  if (mash || idle) for (const p of players) p.inventory.flask.max = p.inventory.flask.count = 0;
  crowd.forLevel = level ? G(sim, 'ALL_LEVELS').find(l => l.id === level) : null; crowd.ruleLevel = undefined;
  const out = { late: 0, minGap: Infinity, busy: 0, busyEach: 0, engaged: 0, lost: 0, blows: 0, targets: new Set() }, was = new Map(), last = new Map();
  const hp = new Map(players.map(p => [p, p.hp]));
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (each) each(t, Game);
    sim.setPlayers([]); sim.tick(1 / 60);
    const busy = new Map(); let all = 0, engaged = 0;
    for (const e of Game.enemies) {
      if (!e.alive()) continue;
      const melee = e.attack && !e.attack.projectile, who = e.netTarget;
      if ((e.state === ES.WINDUP || e.state === ES.ACTIVE) && melee) { busy.set(who, (busy.get(who) || 0) + 1); all++; out.targets.add(who); }
      if (e.engaged) engaged++;
      if (e.state === ES.ACTIVE && was.get(e) !== ES.ACTIVE && melee) {
        const prev = last.get(who);
        if (prev && prev.e !== e) out.minGap = Math.min(out.minGap, t - prev.t);
        last.set(who, { e, t }); out.blows++; if (t > 3) out.late++;
      }
      was.set(e, e.state);
    }
    out.busy = Math.max(out.busy, all); out.busyEach = Math.max(out.busyEach, ...busy.values(), 0); out.engaged = Math.max(out.engaged, engaged);
    for (const p of players) { if (p.hp < hp.get(p)) out.lost += (hp.get(p) - p.hp) / p.maxHp; hp.set(p, p.hp); }
    if (Game.enemies.every(e => !e.alive()) || sim.botsDown()) break;
  }
  return out;
}
const T = ['torchboy', 'torchboy', 'torchboy'];
const one = fight(T, { seconds: 25 });
assert.ok(one.blows >= 3, `the foes attack (${one.blows} blows)`);
assert.equal(one.busyEach, 1, 'one turn at a time on the first island');
assert.ok(one.minGap >= 0.5 - 1e-6, `no two foes' blows within half a second (closest ${one.minGap.toFixed(2)} s)`);
const four = fight([...T, 'torchboy', 'torchboy'], { seconds: 6 });
assert.ok(four.engaged <= 3, `at most three engaged of five (${four.engaged})`);
// (pass 305) The masher's foes take four times the blows: three Torchboys die in two each, so a masher mostly won the
// kill race before any foe had a turn (10%, 0%, 0% over three seeds), and the check read luck, not the answer. Pooled
// over three seeds.
const tough = () => { let done = false; return (t, Game) => { if (!done && Game.enemies.length) { done = true; for (const e of Game.enemies) e.hp *= 4; } }; };
const mashes = [4100, 4101, 4102].map(seed => fight(T, { mash: true, seconds: 40, seed, each: tough() }).lost);
const mash = { lost: mashes.reduce((a, b) => a + b, 0) / mashes.length };
assert.ok(mash.lost >= 0.1, `a masher still loses real health (${mashes.map(l => (l * 100).toFixed(0) + '%').join(', ')})`);
// A lone foe passed over (knocked out of its turn, or outwaited) still gets the next one: the turns never stall.
const lone = fight(['torchboy'], { seconds: 8, idle: true, each: (t, Game) => { if (t < 3) for (const e of Game.enemies) e.turnSkip = true; } });
assert.ok(lone.late >= 1, `a lone foe passed over attacks again (${lone.late} blows after the skips)`);
const off = fight(T, { level: null, seconds: 25 });
assert.ok(off.busyEach >= 2, `outside Story (Boss Rush's arena) no turns: ${off.busyEach} at once`);
const two = fight([...T, 'torchboy', 'torchboy', 'torchboy'], { bots: 2, seconds: 25 });
assert.equal(two.busyEach, 1, 'two players: one turn each');
console.log(`attack-turns: ok (closest blows ${one.minGap.toFixed(2)} s, ${four.engaged} of 5 engaged, masher lost ${(mash.lost * 100).toFixed(0)}%, two players ${two.busy} at once at most, ${two.targets.size} targets)`);
