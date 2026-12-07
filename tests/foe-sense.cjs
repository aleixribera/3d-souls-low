'use strict';
// Foes notice as people would (pass 457, Aleix's note 5 of 2026-12-05 night, docs/story/aleix-play-2026-12-05-night.md):
// every Story level hears by default (CONFIG.noise.story, js/game-level.js noise), with no level or zone opting in.
//  - Mosshorn has no `noise` of its own: it runs the default, and draws no rings (only a level's own noise is drawn).
//  - A run behind a foe that faces away (out of its sight) is heard; a walk there is not.
//  - A blow landed on one foe brings an unaware foe near it that saw nothing; one far off stays at its post.
//  - A level's own noise (Hushfall) keeps its own rules (the default never mixes in).
// Through the server's simulation (js/lobby-sim.js), as Story with friends runs it; Game.update runs the same step alone.
// node tests/foe-sense.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'mosshorn');
const Game = sim.inspect().Game, noise = g('noise'), ES = g('ES'), CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events');
const L = Game.level, N = CONFIG.noise.story, dt = 1 / 60;

assert.ok(!L.noise && L.story, 'Mosshorn brings no noise of its own');
assert.equal(noise.of(L), N, 'a Story level hears by default');
assert.equal(noise.of({ ...L, noise: false }), null, 'noise: false turns it off');
const shown = []; events.on('noise', d => shown.push(d.shown));

const body = (x, z, y) => { const p = new Player(PLAYER_DEF, x, z, 0, y); p.px = x; p.pz = z; return p; };
const move = (p, vx, steps = 1) => { for (let i = 0; i < steps; i++) { p.px = p.x; p.pz = p.z; p.x += vx * dt; noise.step(L, Game.enemies, [p], dt); } };
const fresh = () => { for (const e of Game.enemies) { e.setState(e.home.state); e.x = e.home.x; e.z = e.home.z; e.hp = e.def.hp; e.huntTime = 0; e.noiseHp = undefined; e.noiseUp = undefined; } };
// a foe alone (nobody else within the shout's reach), turned away from +x so the player behind it is out of its sight
const lone = Game.enemies.find(e => !e.isBoss() && Game.enemies.every(o => o === e || Math.hypot(o.x - e.x, o.z - e.z) > N.shout + 2));
assert.ok(lone, 'a foe standing alone');

// ---- A run behind it is heard; a walk is not
{
  fresh(); lone.yaw = -Math.PI / 2;   // facing -x
  const p = body(lone.x + 3.5, lone.z, lone.y);
  noise.step(L, Game.enemies, [p], dt);
  move(p, CONFIG.player.walkSpeed * 0.9, 90);
  assert.ok(noise.unaware(lone), 'a walk behind it is silent');
  fresh(); lone.yaw = -Math.PI / 2;
  const q = body(lone.x + N.run - 3, lone.z, lone.y);
  noise.step(L, Game.enemies, [q], dt);
  move(q, CONFIG.player.run.speed, 40);
  assert.ok(!noise.unaware(lone), 'a run behind it is heard: it turns to fight');
  assert.ok(shown.length && shown.every(s => s === false), 'the default noise draws no rings');
}

// ---- A friend struck: the foes near it come; one far off does not
{
  fresh();
  const pair = Game.enemies.map(a => [a, Game.enemies.find(b => b !== a && !b.hiding && !b.isBoss() && Math.hypot(b.x - a.x, b.z - a.z) > 5 && Math.hypot(b.x - a.x, b.z - a.z) < N.blow - 1 && Math.abs(b.y - a.y) < 1)]).find(([, b]) => b);
  assert.ok(pair, 'two foes a few metres apart');
  const [a, b] = pair, far = Game.enemies.find(e => Math.hypot(e.x - a.x, e.z - a.z) > N.blow + N.shout + 10);
  const p = body(a.x + 1, a.z, a.y);
  noise.step(L, Game.enemies, [p], dt);
  a.setState(ES.CHASE); a.noiseUp = true;   // already fighting the player (its cry long gone)
  a.hp -= 5;   // a blow lands on it
  noise.step(L, Game.enemies, [p], dt);
  assert.ok(!noise.unaware(b), `the foe ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m from its struck friend comes`);
  assert.ok(far && noise.unaware(far), 'a foe far off stays at its post');
}

// ---- A level's own noise keeps its rules: only its hearing zones hear
{
  const H = createSimulation({ seed: 7 }), hg = n => H.inspect().Game.update.constructor('return ' + n)();
  H.start('level', 'hushfall');
  const HG = H.inspect().Game, hn = hg('noise');
  assert.equal(hn.of(HG.level), HG.level.noise, 'Hushfall runs its own noise');
  const deaf = HG.enemies.filter(e => !(e.hear > 0));
  hn.step(HG.level, HG.enemies, [], dt);
  assert.ok(deaf.every(e => !(e.hear > 0)) && HG.level.noise.run !== CONFIG.noise.story.run, 'a zone with no hear stays deaf there: the default is only for a level without noise');
}
console.log('foe-sense: ok');
