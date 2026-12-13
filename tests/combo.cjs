'use strict';
// The combo, the stun and the takedown (pass 420, docs/combat-freeflow.md "Combo" and "Inputs"; CONFIG.combo,
// Player.comboLanded / flowPick / pressAttack, Enemy.stunned, Simulation.takedown). In a crowd of 8, attack pressed
// over and over at random foes: every landed blow counts, on any foe; the strikes widen as the count climbs, with
// finishers thrown in by themselves; far foes get the far moves. A blow taken breaks the count, and so does a pause.
// The stun reels a shielded foe the attack only clangs on; with the combo ready the same key is the takedown, which
// downs a crowd foe and heals. Online the server counts the combo itself before it grants a takedown.
// node tests/combo.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 420 });
sim.start('arena', 'hollow', Array(7).fill('hollow'));
const g = name => sim.inspect().fn(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), PS = g('PS'), ES = g('ES'), events = g('events');
const K = CONFIG.combo, A = PLAYER_DEF.moveset.attacks, dt = CONFIG.step, Game = sim.inspect().Game, foes = Game.enemies;
let seed = 420; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pressed = new Set();
const body = () => { const p = new Player(PLAYER_DEF, 0, 0, 0); p.ctl = { consume: a => pressed.delete(a), isHeld: () => false, peek: a => pressed.has(a) }; return p; };
const still = foe => { foe.update = () => {}; foe.step = () => {}; };
foes.forEach(still);
const ring = (p, near = 2, far = 6) => (p.x = p.z = 0, foes).forEach((e, i) => {   // the crowd round the player (back in the middle, clear of the walls), each a little off its slot
  const a = i / foes.length * Math.PI * 2 + (rnd() - 0.5) * 0.5, r = near + rnd() * (far - near);
  e.x = p.x + Math.sin(a) * r; e.z = p.z + Math.cos(a) * r; e.y = p.y;
  if (!e.alive() || e.hp < e.def.hp / 2) { e.hp = e.def.hp; e.setState(ES.IDLE); }
});
// One press of `action` with a push toward a random foe, played out to the end of the blow; the blows landed are
// counted as the game's resolveCombat counts them.
function swing(p, action, mv = null) {
  swing.turned = 0;
  const a = rnd() * Math.PI * 2; mv = mv || { x: Math.sin(a), z: Math.cos(a), has: rnd() > 0.15 };
  pressed.add(action);
  let started = null;
  for (let i = 0; i < 240; i++) {
    p.savePrev(); p.update(dt, mv, foes, null);
    if (!started && (p.state === PS.ATTACK || p.state === PS.EXECUTE)) started = p.state === PS.ATTACK ? p.attack.id : 'takedown';
    if (p.hitbox) for (const e of foes) if (e.alive() && !p.hitbox.hit.has(e) && p.hitbox.overlaps(e)) {
      p.hitbox.markHit(e); const res = e.takeHit(p.hitbox.payload, p); if (!res.blocked) p.comboLanded(e); else swing.turned++;
    }
    if (started && p.state !== PS.ATTACK && p.state !== PS.EXECUTE) break;
  }
  p.vx = p.vz = 0;
  return started;
}

// 1. A long run of attacks through the crowd: the count climbs on every landed blow, the moves widen, finishers come in.
{
  const p = body(), seen = [], byCount = [];
  let turned = 0;
  for (let n = 0; n < 48; n++) {
    ring(p);
    const before = p.combo, id = swing(p, 'light');
    assert.ok(id, `press ${n}: a blow was swung`);
    // a foe struck too often in a run turns the next blow (CONFIG.enemy.mash: switch foes); every other blow counts
    assert.ok(p.combo > before || swing.turned > 0, `press ${n}: the blow (${id}) landed and counted (${before} -> ${p.combo})`);
    if (p.combo === before) turned++;
    seen.push(id); byCount.push([before, id]);
  }
  assert.ok(turned <= 4, `few blows turned by a mashed foe (${turned})`);
  const early = new Set(byCount.filter(([c]) => c < 3).map(([, id]) => id)), late = new Set(byCount.filter(([c]) => c >= 16).map(([, id]) => id));
  const fins = seen.filter(id => A[id].combo && A[id].combo.finisher);
  console.log(`48 presses, combo ${p.combo}; moves under 3: ${[...early].join(' ')}; past 16: ${[...late].join(' ')}; finishers ${fins.length}: ${[...new Set(fins)].join(' ')}`);
  assert.ok(p.combo >= 44, `the landed presses counted (${p.combo})`);
  assert.ok(late.size > early.size + 2, `the set of moves widens as the combo climbs (${early.size} -> ${late.size})`);
  assert.ok(fins.length >= Math.floor(48 / (K.finisherEvery + 1)) - 1, `finishers come in by themselves (${fins.length})`);
  assert.ok(new Set(fins).size >= 3 && fins.includes('leapSpin'), 'the finishers grow: the leaping spin comes once the count is high');
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], `never the same move twice running (${seen[i]} at ${i})`);
  // far foes: a long zip takes a move made for the distance
  const farPicks = new Set();
  for (let n = 0; n < 8; n++) { ring(p, 5.5, 6.8); const id = swing(p, 'light', { x: 0, z: 0, has: false }); farPicks.add(id); }
  assert.ok([...farPicks].some(id => A[id].combo && A[id].combo.reach === 'far'), `a far foe gets a far move (${[...farPicks].join(' ')})`);
  // a blow taken breaks it
  let broke = null; const off = events.on ? null : null; void off;
  const hit = { damage: 5, knock: 0, attackId: 'x', heavy: false, poise: 0 };
  events.on('comboBreak', d => { if (d.player === p) broke = d.why; });
  p.takeHit(hit, foes[0]);
  assert.equal(p.combo, 0, 'a blow taken breaks the combo'); assert.equal(broke, 'hit');
  // a pause breaks it
  ring(p); swing(p, 'light'); assert.ok(p.combo > 0);
  for (let t = 0; t < K.keep + 0.2; t += dt) p.update(dt, { x: 0, z: 0, has: false }, foes, null);
  assert.equal(p.combo, 0, `nothing landed for ${K.keep} s: the combo is lost`);
}

// 2. The stun: a shielded foe turns a blow; the stun reels him open, through the shield.
{
  sim.start('arena', 'pillagerBrute');
  const e = sim.inspect().Game.enemies[0]; still(e);
  const p = new Player(PLAYER_DEF, e.x, e.z + e.radius + 1.2, Math.PI, e.y);
  e.yaw = Math.atan2(p.x - e.x, p.z - e.z); e.setState(ES.CHASE);
  assert.ok(e.guarding(), 'the Brute has his door up');
  const light = g('makeStrike')(A.light), stun = g('makeStrike')(A.stun);
  assert.equal(e.takeHit(light, p).blocked, true, 'a cut clangs off the door');
  const hp = e.hp, res = e.takeHit(stun, p);
  assert.ok(!res.blocked && res.stunned && e.state === ES.STAGGER, 'the stun reels him open through the door');
  assert.ok(hp - e.hp > 0 && hp - e.hp <= A.stun.damage, 'little damage');
  for (let t = 0; t < K.stun.time - 0.1; t += dt) e.stateTime += dt;
  assert.equal(e.state, ES.STAGGER, 'still reeling until the stun runs out');
  assert.equal(e.takeHit(light, p).blocked, undefined, 'reeling, the cut lands');
}

// 3. The keys (pass 531, Shadow of War): E is always the stun, even with Might full; with Might full F (Execution) is the takedown, which downs a crowd foe and heals.
{
  sim.start('arena', 'hollow', Array(3).fill('hollow'));
  const crowd = sim.inspect().Game.enemies; crowd.forEach(still);
  const p = body(); p.x = crowd[0].x; p.z = crowd[0].z + crowd[0].radius + 2; p.y = crowd[0].y; p.yaw = Math.PI;
  crowd.slice(1).forEach((e, i) => { e.x = p.x + 30 + i * 3; e.z = p.z; });
  const e = crowd[0], toward = { x: 0, z: -1, has: true };
  pressed.add('stun'); p.update(dt, toward, crowd, null);
  assert.equal(p.state, PS.ATTACK, 'E alone swings the stun'); assert.equal(p.attack.id, 'stun');
  p.setState(PS.IDLE);
  p.combo = K.takedown; p.might = CONFIG.might.max; p.hp = p.maxHp / 2;
  pressed.add('stun'); p.update(dt, toward, crowd, null);
  assert.equal(p.state, PS.ATTACK, 'with Might full, E is still the stun');
  assert.equal(p.attack.id, 'stun'); p.setState(PS.IDLE);
  const hp0 = p.hp;
  pressed.add('execute'); p.update(dt, toward, crowd, null);
  assert.equal(p.state, PS.EXECUTE, 'with Might full, F is the takedown');
  for (let i = 0; i < 300 && p.state === PS.EXECUTE; i++) p.update(dt, toward, crowd, null);
  assert.ok(!e.alive(), 'the takedown downs the crowd foe');
  assert.ok(p.hp >= hp0 + p.maxHp * CONFIG.finisher.heal - 1e-6, 'and heals a chunk');
  assert.equal(p.takedownReady(), false, 'the takedown spends the Might');
  assert.equal(p.combo, K.takedown, 'the combo itself goes on');
}

// 4. Online: the server counts the combo itself; a takedown claim without it is refused, with it granted. Range- and
// level-checked as any contact.
{
  sim.start('arena', 'hollow', ['rogue']);   // (different kinds: an arena's partners share their kind's net id)
  const crowd = sim.inspect().Game.enemies, e = crowd[0];
  const pose = (x, z, y = e.y) => ({ id: 'a', x, z, y, yaw: 0, hp: 120, state: 'idle', stateTime: 0, grounded: true, attack: null, attackT: 0, charge: 0, chargeT: 0, walkPhase: 0 });
  const stand = () => { sim.setPlayers([pose(e.x - 1.2, e.z)]); sim.tick(1 / 60); };
  stand();
  assert.equal(sim.takedown('a', { enemy: e.netId }), false, 'no combo: no takedown');
  let landed = 0;
  for (let i = 0; i < 400 && landed < K.takedown; i++) { stand(); if (i % 12 === 0 && sim.hit('a', { enemy: e.netId, attack: 'light', charge: 0, swing: 's' + i })) { landed++; e.hp = e.def.hp; } }
  assert.equal(landed, K.takedown, 'blows landed at swing pace');
  sim.setPlayers([pose(e.x - 40, e.z)]); for (let i = 0; i < 40; i++) sim.tick(1 / 60);
  assert.equal(sim.takedown('a', { enemy: e.netId }), false, 'out of reach: refused');
  assert.equal(sim.takedown('a', { enemy: 'nobody' }), false, 'no such foe: refused');
  sim.setPlayers([pose(e.x - 3, e.z, e.y + CONFIG.player.zip.levelGap + 8)]); sim.tick(1 / 60);   // (past the contact slack lag allows)
  assert.equal(sim.takedown('a', { enemy: e.netId }), false, 'a foe on another level: refused');
  sim.setPlayers([pose(e.x - 3, e.z)]); sim.tick(1 / 60);
  assert.equal(sim.takedown('a', { enemy: e.netId }), true, 'in reach with the combo: granted');
  assert.equal(e.state, ES.EXECUTED, 'the foe is held for the blow');
  assert.equal(sim.takedown('a', { enemy: crowd[1].netId }), false, 'the count is spent: no second one');
  sim.endFinisher('a', e.netId);
  assert.ok(!e.alive(), 'the takedown downs a crowd foe');
}
// 5. A dummy at hand beside the thug pushed toward (pass 422's tutorial): the blow and the takedown go to the thug.
{
  sim.start('arena', 'hollow', ['rogue']);
  const [thug, dummy] = sim.inspect().Game.enemies; [thug, dummy].forEach(still); dummy.training = true;
  const p = body(); p.x = 0; p.z = 0; p.y = thug.y; p.yaw = 0;
  thug.x = 0; thug.z = 5; dummy.x = 1.4; dummy.z = 1.6; dummy.y = thug.y;   // the thug straight ahead and far, the dummy near, off to the side
  const push = { x: 0, z: 1, has: true };
  assert.equal(p.zipTarget(push, [thug, dummy]), thug, 'pushed at the thug, the blow goes to him, not the nearer dummy');
  p.might = CONFIG.might.max;
  assert.equal(p.takedownTarget(push, [thug, dummy]), thug, 'the takedown too');
  assert.equal(p.takedownTarget({ x: 0, z: 0, has: false }, [thug, dummy]), thug, 'nothing pushed: the nearest that can be taken down, past the dummy');
  pressed.add('execute'); p.update(dt, push, [thug, dummy], null);
  assert.equal(p.state, PS.EXECUTE, `Execution (F) is the takedown on the thug (${p.state})`);
}
// 6. The combo full with no foe to take down (pass 438; pass 430's fresh player believed a takedown had landed when the
// combo filled as the last foe fell): E is the plain stun, seen, and the HUD names the takedown only with a foe in reach.
{
  sim.start('arena', 'hollow', ['hollow', 'hollow']);
  const [a, b] = sim.inspect().Game.enemies; [a, b].forEach(still);
  const p = body(); p.x = 0; p.z = 0; p.y = a.y; p.yaw = 0; p.might = CONFIG.might.max;
  a.x = 0; a.z = 2; b.x = 40; b.z = 40;
  assert.equal(p.takedownInReach([a, b]), true, 'a foe at hand: the takedown is offered');
  a.hp = 0; a.setState(ES.DEAD);
  assert.equal(p.takedownInReach([a, b]), false, 'the last foe at hand fallen, the other far: no takedown offered');
  pressed.add('stun'); p.update(dt, { x: 0, z: 1, has: true }, [a, b], null);
  assert.equal(p.state, PS.ATTACK, `E with nothing to take down swings the stun (${p.state})`); assert.equal(p.attack.id, 'stun');
  assert.equal(p.takedownReady(), true, 'and the count is kept for the next foe');
}
// 7. The input buffer (src/sim/player/buffer.ts, CONFIG.player.bufferWindow / bufferGrace): while busy, a roll or
// attack press is remembered only within bufferWindow s of the moment it is allowed, for wait + bufferGrace s; one
// slot, the latest press replaces the one before. A queued dash is dropped, not chained, when the body has no charge.
{
  const C = CONFIG.player;
  const fresh = () => { pressed.clear(); const p = new Player(PLAYER_DEF, 0, 0, 0); p.ctl = { consume: a => pressed.delete(a), isHeld: () => false, peek: a => pressed.has(a) }; return p; };
  // The counter's reach (the old game's COUNTER_FROM, now COUNTER_FROM_STATES in the sim): free, mid-blow, mid-dash,
  // landing, a bot's guard — and nothing else.
  assert.deepEqual([...g('COUNTER_FROM_STATES')], [PS.IDLE, PS.WALK, PS.ATTACK, PS.ROLL, PS.LAND, PS.BLOCK], 'the counter cuts short exactly those states');
  // A roll pressed mid-dash is remembered and comes out at the dash's end.
  const p = fresh();
  p.perk.hunt = 1;   // Last Breath's free dash: the queued roll costs no charge when it comes out
  p.startRoll({ x: 0, z: 1, has: true });
  pressed.add('roll'); p.update(dt, { x: 0, z: 1, has: true }, [], null);
  assert.ok(p.buffer && p.buffer.action === 'roll', `mid-dash, the roll press is kept (${JSON.stringify(p.buffer)})`);
  const kept = p.buffer.time; p.update(dt, { x: 0, z: 1, has: true }, [], null);
  assert.ok(kept - p.buffer.time > 0 && Math.abs(kept - p.buffer.time - dt) < 1e-9, `the remembered press ages a step each step (${kept} -> ${p.buffer.time})`);
  p.dashes = 1;
  for (let i = 0; i < 6 && p.state === PS.ROLL; i++) { p.vx = p.vz = 0; p.update(dt, { x: 0, z: 0, has: false }, [], null); }
  assert.equal(p.state, PS.ROLL, `the queued dash comes out of the one before (one slot, one dash; t=${p.stateTime})`);
  // A fresh dash mid-dash on a spent body: the charge is not back by the dash's end, so wantsRoll drops the remembered
  // press — one slot, and the queued one never comes out.
  const q = fresh(); q.dashes = 1; q.startRoll({ x: 0, z: 1, has: true });   // one dash spent, none left
  pressed.add('roll'); q.update(dt, { x: 0, z: 0, has: false }, [], null);
  assert.ok(q.buffer && q.buffer.action === 'roll', `mid-dash the press is kept (t=${q.stateTime})`);
  let spent = 0;
  for (let i = 0; i < 60; i++) { q.vx = q.vz = 0; q.update(dt, { x: 0, z: 0, has: false }, [], null); if (!q.buffer) { spent = q.stateTime; break; } }
  assert.ok(q.buffer === null && spent > C.rollTime - C.bufferWindow, `the kept press is dropped, not queued into a second dash (t=${spent})`);
  // The grace: a remembered press lives wait + bufferGrace s. In a dash it comes out at the end (wantsRoll); a press
  // kept with no action due out ages away and is dropped once its time is spent.
  const r = fresh(); r.startRoll({ x: 0, z: 1, has: true });
  r.perk.hunt = 1;
  pressed.add('roll'); r.update(dt, { x: 0, z: 1, has: true }, [], null);
  const held = r.buffer.time;
  assert.ok(Math.abs(held - (C.rollTime - r.stateTime + C.bufferGrace)) < 1e-9, `kept for the wait plus the grace (${held})`);
  assert.equal(r.wantsRoll(), true, 'the queued dash is wanted the moment the body is free');
  assert.ok(r.buffer && r.buffer.action === 'roll', 'wantsRoll keeps the press: it is the dash coming out');
  // A busy state outside the group never buffers: a press in the air is the air's business.
  const s = fresh(); s.setState(PS.FALL);
  pressed.add('roll'); s.update(dt, { x: 0, z: 0, has: false }, [], null);
  assert.equal(s.buffer, null, 'a fall buffers nothing');
  // Both keys in one frame: in a blow that cannot be cancelled — a heavy held at its charge point — block and parry
  // are consumed together in that step (the old game's `|`). A short-circuit would leave the second press alive for
  // a later step; a bot's counterPress returns before consuming, so the press would linger past the frame.
  const holding = new Set();
  const heavy = () => {   // wind a heavy up until it is held at its charge point
    pressed.clear(); holding.add('heavy');
    const p = new Player(PLAYER_DEF, 0, 0, 0);
    p.ctl = { consume: a => pressed.delete(a), isHeld: a => holding.has(a), peek: a => pressed.has(a) };
    pressed.add('heavy'); p.update(dt, { x: 0, z: 1, has: true }, [], null);
    for (let i = 0; i < 60 && p.charge !== 1; i++) p.update(dt, { x: 0, z: 1, has: true }, [], null);
    return p;
  };
  const both = heavy();
  assert.equal(both.charge, 1, 'the heavy is held at its charge point');
  assert.equal(both.cancellable(), false, 'and the held blow cannot be cancelled');
  pressed.add('block'); pressed.add('parry'); both.update(dt, { x: 0, z: 1, has: true }, [], null);
  assert.equal(pressed.size, 0, `block and parry pressed in one frame are both consumed in that step (left: ${[...pressed]})`);
  assert.equal(both.buffer, null, 'no press is kept: a held heavy allows no dash');
  for (const only of ['block', 'parry']) {   // and each key alone is consumed the same way
    const p = heavy();
    pressed.add(only); p.update(dt, { x: 0, z: 1, has: true }, [], null);
    assert.equal(pressed.size, 0, `the ${only} press alone is consumed`);
  }
}
console.log('combo: ok');
