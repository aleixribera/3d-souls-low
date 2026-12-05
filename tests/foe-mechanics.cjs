'use strict';
// Level 1's foes do more than hit (pass 327; docs/level1-rebuild.md, Aleix 2026-12-05): each type has a mechanic the player
// reads and answers. Runs the shared simulation, so the server (which owns the foes online) gets the same.
//   - The Brute's door (`guard.bash`): blows clang off its front; three in a run earn the Shield Bash (a stagger, a long
//     recovery); a heavy breaks the guard instead; a pause resets the count.
//   - The Harpooner's line (a hit's `hook`): caught, you are hauled toward him; a dash cuts it. (pass 426) Red: no guard holds it.
//   - (pass 426) Each kind's own stun (`stun`): the Hauler reels at once, Odo only once his bar is a third down (before, it
//     stops his cut), the Powder Monkey's horn bursts and the thugs beside him reel too.
//   - Odo's rally (`rally`): with a crewmate near he shouts; the shout rallies it (armoured swings, quicker rests); a blow
//     in the shout's wind-up breaks it and no one is rallied.
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const PLAYER_DEF = g('PLAYER_DEF'), makeStrike = g('makeStrike'), ES = g('ES'), PS = g('PS'), Enemy = g('Enemy'), ENEMY_BY_ID = g('ENEMY_BY_ID'), crowd = g('crowd');
const strike = id => makeStrike(PLAYER_DEF.moveset.attacks[id], false, 0);
const foe = (id, x = 0, z = 0) => { const e = new Enemy(ENEMY_BY_ID[id], { x, y: 0, z, yaw: 0, behavior: 'gated' }); e.notice = 0; e.setState(ES.CHASE); e.cooldown = 5; return e; };
crowd.forLevel = null;

// ---- the Brute's door ----
{
  const b = foe('doorBrute'), front = { x: 0, y: 0, z: 2, id: 'a' };
  b.playerDist = 3; b.stepIn = false;
  assert.ok(b.guarding(), 'the door is up');
  let r = b.takeHit(strike('light'), front); b.blockTime = 0.5;
  assert.ok(r.blocked, 'a light clangs off the door');
  r = b.takeHit(strike('light'), front); b.blockTime = 0.5;
  assert.ok(r.blocked && b.state === ES.CHASE, 'two clangs: still behind it');
  r = b.takeHit(strike('light'), front);
  assert.ok(r.blocked && b.state === ES.WINDUP && b.attack.id === 'bruteShieldBash', `the third blow in a run earns the bash (${b.state} ${b.attack && b.attack.id})`);
  const bash = b.attack;
  assert.ok(bash.hits[0].startup >= 0.5 && bash.heavy && bash.recovery >= 1.2, 'a readable tell, a stagger, a long recovery to punish');
  // a pause between blows: the count starts again
  const c = foe('doorBrute'); c.playerDist = 3;
  c.takeHit(strike('light'), front); c.blockTime = 0.5; c.takeHit(strike('light'), front); c.blockTime = 3; c.takeHit(strike('light'), front);
  assert.equal(c.state, ES.CHASE, 'a pause resets the count: no bash');
  // a heavy breaks the guard
  const h = foe('doorBrute'); h.playerDist = 3;
  h.takeHit(strike('heavy'), front);
  assert.equal(h.state, ES.STAGGER, 'a heavy knocks the door aside');
  // from the side it lands
  const s = foe('doorBrute'); s.playerDist = 3;
  r = s.takeHit(strike('light'), { x: 2, y: 0, z: -0.5, id: 'a' });
  assert.ok(!r.blocked, 'round the door the blow lands');
}

// ---- the Harpooner's line ----
{
  sim.start('arena', 'harpooner');
  const e = sim.inspect().Game.duel, p = new (g('Player'))(PLAYER_DEF, e.x, e.z + 6, Math.PI);
  const line = e.def.attacks.find(a => a.id === 'harpLine');
  assert.ok(line && line.hits[0].startup >= 0.5 && line.hits[0].hook, 'a harpoon line with a readable tell');
  p.x = e.x; p.z = e.z + 6; p.setState(PS.IDLE);
  e.attack = line; e.hitIndex = 0; e.yaw = 0;
  const hb = e.makeHitbox();
  assert.ok(hb.payload.hook && hb.payload.hookBy === e, 'the strike carries the hook');
  p.takeHit(hb.payload, { x: e.x, y: e.y, z: e.z, enemy: e });
  assert.ok(p.hooked, 'caught on the line');
  e.setState(ES.ACTIVE);
  const d0 = Math.hypot(p.x - e.x, p.z - e.z);
  const integrateBody = g('integrateBody'), KF = g('CONFIG').player.knockFriction;
  for (let i = 0; i < 20; i++) { if (p.hooked) p.hookStep(1 / 60); integrateBody(p, 1 / 60, KF); }   // the two lines of Player.update that move a hooked body
  const d1 = Math.hypot(p.x - e.x, p.z - e.z);
  assert.ok(d1 < d0 - 1.2, `hauled in (${d0.toFixed(2)} -> ${d1.toFixed(2)} m)`);
  p.dashes = 3; p.startRoll({ x: 0, z: 1, has: true });
  assert.ok(!p.hooked, 'a dash cuts the line');
  // (pass 426, freeflow) red: a raised guard no longer holds it, only a dodge
  assert.ok(line.signal === 'red' && line.rollOnly, 'the line is red: dodge it');
  p.setState(PS.BLOCK); p.yaw = Math.PI; p.hooked = null;
  p.takeHit(e.makeHitbox().payload, { x: e.x, y: e.y, z: e.z, enemy: e });
  assert.ok(p.hooked, 'a guard does not turn the throw');
}

// ---- (pass 426) each kind's own stun ----
{
  const stun = strike('stun'), at = { x: 0, y: 0, z: 2, id: 'a' };
  assert.ok(stun.stun, 'the player\'s stun strike');
  const h = foe('cvHauler'); h.beginAttack(h.def.attacks.find(a => a.id === 'haulSwing')); h.stateTime = 0.3;
  h.takeHit(stun, at);
  assert.ok(h.state === ES.STAGGER && h.stunFor === h.def.stun.time, `the Hauler reels at once (${h.stunFor} s)`);
  const o = foe('firstMate'); o.beginAttack(o.def.attacks.find(a => a.id === 'mateChop')); o.stateTime = 0.2;
  o.takeHit(stun, at);
  assert.ok(o.state === ES.CHASE && !o.hitbox, 'Odo with most of his bar: the stun only stops his cut');
  o.hp = o.def.hp * 0.6; let r = o.takeHit(stun, at);
  assert.ok(r.blocked && o.state === ES.CHASE, '(pass 458) braced from the last stun: this one glances off');
  o.stunBrace = 0; o.takeHit(stun, at);
  assert.equal(o.state, ES.STAGGER, 'a third down, the stun staggers him');
  // (pass 458, Aleix: "Stun is way too OP") a stunned foe is braced through its reel and a while after: no stun-lock
  r = o.takeHit(stun, at); assert.ok(r.blocked && o.state === ES.STAGGER, 'a second stun in the reel glances off');
  const C = g('CONFIG').combo.stun; for (let t = 0; t < o.stunFor + C.brace + 0.1; t += 1 / 60) o.stunBrace -= 1 / 60;
  o.setState(ES.CHASE); r = o.takeHit(stun, at); assert.ok(!r.blocked && o.state === ES.STAGGER, 'braced no more: the stun lands again');
  const m = foe('powderMonkey'), t1 = foe('cvThug', 2, 0), t2 = foe('cvThug', 9, 0);
  m.kin = t1.kin = t2.kin = [m, t1, t2];
  m.takeHit(stun, at);
  assert.ok(m.state === ES.STAGGER && t1.state === ES.STAGGER && t1.stunFor === m.def.stun.burst.time, 'his horn bursts: the thug beside him reels');
  assert.equal(t2.state, ES.CHASE, 'a thug far off does not');
}

// ---- Odo's rally ----
{
  const o = foe('firstMate'), mate = foe('harpooner', 4, 0);
  o.kin = mate.kin = [o, mate];
  const REACTIONS = g('REACTIONS');
  assert.ok(REACTIONS.rally(o), 'with a crewmate near, the shout is ready');
  const shout = o.def.attacks.find(a => a.when === 'rally');
  assert.ok(shout.open && shout.hits[0].startup >= 0.5, 'a readable, open shout');
  o.beginAttack(shout);
  assert.ok(!REACTIONS.rally(o), 'once shouted, it rests');
  o.stateTime = shout.hits[0].startup; o.strike(null);
  assert.ok(mate.rallyLeft > 0, 'the crewmate is rallied');
  mate.beginAttack(mate.def.attacks[0]); mate.stateTime = 0.01;
  assert.ok(mate.armoured(), 'a rallied swing holds from its first frame');
  // broken: a blow in the wind-up
  const o2 = foe('firstMate'), m2 = foe('harpooner', 4, 0); o2.kin = m2.kin = [o2, m2];
  o2.beginAttack(shout); o2.stateTime = 0.3;
  o2.takeHit(strike('light'), { x: 0, y: 0, z: 2, id: 'a' });
  assert.equal(o2.state, ES.STAGGER, 'a light in the shout breaks it: he reels');
  assert.ok(!(m2.rallyLeft > 0), 'and no one is rallied');
  // alone, no shout
  const o3 = foe('firstMate'); o3.kin = [o3];
  assert.ok(!REACTIONS.rally(o3), 'alone he has no one to rally');
}
// ---- (pass 426) Corvel's foes under freeflow: no walls, the back open, every blow blue or red, the crowd hitting small ----
{
  const CF = g('CORVEL_FOES'), kinds = [...new Set(Object.values(CF).flatMap(f => f.foes.map(m => m.enemy)))];
  assert.ok(!kinds.includes('doorBrute') && kinds.includes('cvThug') && kinds.includes('cvHauler'), `the door Brute out, the Thug and the Hauler in (${kinds.join(', ')})`);
  for (const id of kinds) {
    const d = ENEMY_BY_ID[id];
    assert.ok(!d.guard, `${id}: no guard to chip at`);
    assert.ok(!d.attacks.some(a => a.when === 'behind' || a.when === 'healing' || (a.followUps || []).some(f => f.if === 'behind')), `${id}: nothing punishes a vault to his back`);
    for (const a of d.attacks) assert.ok((a.signal === 'blue' || a.signal === 'red') && a.hits[0].startup >= 0.45, `${id} ${a.id}: blue or red, wound up 0.45 s or more`);
    if (d.crowdFoe) assert.ok(Math.max(...d.attacks.map(a => a.damage)) < Math.min(...kinds.filter(k => !ENEMY_BY_ID[k].crowdFoe).map(k => Math.max(...ENEMY_BY_ID[k].attacks.map(a => a.damage)))), `${id}: a crowd foe hits smaller than any special`);
  }
}
console.log('Foe mechanics: the door clangs and bashes a careless string, the line hauls you in and a dash cuts it, each kind\'s stun, Odo\'s shout rallies and breaks.');
