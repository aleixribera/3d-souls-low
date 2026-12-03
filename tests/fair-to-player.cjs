'use strict';
// Fair to the player (pass 203, PLAN R2), each failing before its fix:
// 1. The parry lead is counted in real seconds: a fast Boss Rush boss's quicker wind-ups (Enemy.windupRate) never
//    shrink it (it fell to 0.078 s at fight 40). Online the browser learns its bosses' pace from the session
//    (js/multiplayer.js; the in-page side: tests/rush-alone-browser.cjs).
// 2. A pressed ability the server refuses for want of an enemy in its reach gives its browser back the charge it spent:
//    the server says so (`pressRefused`) and the body puts the charge back (Player.pressRefused).
// 3. Online, a blow that landed on a teammate gives the boss no long recovery, even when its target perfect-dodged it,
//    whichever claim the server hears first.
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const realm = sim => name => sim.inspect().Game.update.constructor('return ' + name)();

// ---- 1. The parry lead at fight 40 ------------------------------------------------------------------------------
{
  const sim = createSimulation({ seed: 7 }), g = realm(sim), spawn = sim.start('arena', 'pillagerCaptain').spawn;
  const CONFIG = g('CONFIG'), ES = g('ES'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), parryTiming = g('parryTiming'), canParryHit = g('canParryHit');
  sim.setRushFight(39);
  const e = sim.inspect().Game.enemies.find(e => e.isBoss());
  const a = e.baseDef.attacks.find(a => canParryHit(a, 0) && !a.hits[0].leap && a.hits[0].startup > 0.4);
  assert.ok(a, 'a parryable attack');
  e.beginAttack(a); e.frozen = 0;
  assert.equal(e.state, ES.WINDUP);
  const rate = e.windupRate(), lead = CONFIG.parry.lead;
  assert.ok(rate > 1.2, `fight 40's wind-ups run quicker: x${rate.toFixed(2)}`);
  // The player stands in front of the boss, in reach, facing it.
  const p = new Player(PLAYER_DEF, e.x + Math.sin(e.yaw) * (e.radius + 0.8), e.z + Math.cos(e.yaw) * (e.radius + 0.8), e.yaw + Math.PI, e.y);
  const h = a.hits[0], at = real => { e.stateTime = h.startup - real * rate; return parryTiming(p, e, 0); };
  const t = at(lead * 0.9);
  assert.ok(t !== null, `a deflect ${(lead * 0.9).toFixed(3)} s (real) before the blow is in the lead (${lead} s)`);
  assert.ok(Math.abs(t - lead * 0.9) < 1e-9, `the lead is told in real seconds: ${t}`);
  assert.equal(at(lead * 1.1), null, 'and one before the lead is not');
  console.log(`parry lead at fight 40: ${lead} s real (wind-ups x${rate.toFixed(2)})`);
}

// ---- 2. A refused press gives its charge back ------------------------------------------------------------------
{
  const sim = createSimulation({ seed: 7 }), g = realm(sim), spawn = sim.start('arena', 'pillagerCaptain').spawn;
  const Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), BY = g('ABILITY_BY_ID');
  sim.offerAbilities(['me'], false); sim.abilityOffer('me').splice(0, 1, 'fire-burst');
  assert.equal(sim.pickAbility('me', 'fire-burst'), true);
  const e = sim.inspect().Game.enemies.find(e => e.isBoss());
  sim.setPlayers([{ id: 'me', x: e.x, y: e.y, z: e.z + e.radius + 1, yaw: Math.PI, hp: 100, state: 'idle', poseAge: 0 }]);
  sim.frame(true);
  // The server's count says the key is empty: refused, and no charge is given back (else the browser could press again
  // at once, its own side of the power free each time).
  assert.equal(sim.abilityClaim('me', { when: 'press', key: 'strike', enemy: e.netId }), false, "no charge by the server's count");
  assert.equal(sim.frame(true).events.filter(d => d.type === 'pressRefused').length, 0, 'an empty key: nothing to give back');
  // Full by the server's count, but the boss out of its reach where the server sees the player: refused, and told.
  sim.inspect().holderOf('me').perk.charge.strike = BY['fire-burst'].levels[0].charge;
  sim.setPlayers([{ id: 'me', x: e.x, y: e.y, z: e.z + e.radius + 40, yaw: Math.PI, hp: 100, state: 'idle', poseAge: 0 }]);
  assert.equal(sim.abilityClaim('me', { when: 'press', key: 'strike', enemy: e.netId }), false, 'no boss in reach');
  const told = sim.frame(true).events.filter(d => d.type === 'pressRefused');
  assert.equal(JSON.stringify(told.map(d => [d.player, d.key])), '[["me","strike"]]', 'the browser hears its press was refused');
  // The browser's body: its press spent the charge; the refusal puts it back, on top of what it gained since.
  const body = new Player(PLAYER_DEF, e.x, e.z + e.radius + 1, Math.PI, e.y);
  body.grantAbilities(['fire-burst']);
  const full = body.kit.pressed.strike.v.charge;
  body.perk.charge.strike = full;
  body.ctl = { consume: action => action === 'ability1' };
  body.pressAbilities([e], e);
  assert.equal(body.perk.charge.strike, 0, 'the press spent the charge');
  body.perk.charge.strike = 2;
  body.pressRefused('strike');
  assert.equal(body.perk.charge.strike, full, 'refused: the charge comes back (capped at full)');
  body.pressRefused('strike');
  assert.equal(body.perk.charge.strike, full, 'only once');
  console.log('a refused press: its charge back');
}

// ---- 3. A blow on a teammate: no long recovery -------------------------------------------------------------------
{
  const run = order => {
    const sim = createSimulation({ seed: 7 }), g = realm(sim); sim.start('arena', 'pillagerCaptain');
    const CONFIG = g('CONFIG'), ES = g('ES'), e = sim.inspect().Game.enemies.find(e => e.isBoss());
    const a = e.baseDef.attacks.find(a => !a.projectile && !a.rollOnly && !a.hits.some(h => h.leap) && !a.followUps?.length && a.hits.length === 1);
    assert.ok(a, 'a one-blow attack');
    const pose = (id, dx, state) => ({ id, x: e.x + Math.sin(e.yaw) * (e.radius + 0.6) + dx, y: e.y, z: e.z + Math.cos(e.yaw) * (e.radius + 0.6), yaw: e.yaw + Math.PI, hp: 100, state, poseAge: 0 });
    const place = () => sim.setPlayers([pose('dodger', -0.3, 'roll'), pose('mate', 0.3, 'idle')]);
    place(); e.frozen = 0; e.beginAttack(a);
    let guard = 0;
    while (e.state !== ES.ACTIVE && guard++ < 600) { place(); sim.tick(1 / 60); }
    assert.equal(e.state, ES.ACTIVE, 'the blow is out');
    const msg = { enemy: e.netId, serial: e.netAttack, hitIndex: e.hitIndex };
    const dodge = () => assert.equal(sim.dodged('dodger', msg), true, 'the dodge is heard');
    const land = () => sim.landed('mate', msg);
    if (order === 'dodge first') { dodge(); land(); }   // both heard mid-blow
    if (order === 'dodge only') dodge();
    while (e.state === ES.ACTIVE && guard++ < 1200) { place(); sim.tick(1 / 60); }
    if (order === 'land after recovery') { dodge(); land(); }   // the dodge heard first, the teammate's word late (its frames lag)
    assert.equal(e.state, ES.RECOVER, `${order}: recovering`);
    return { mul: e.recoverMul, long: CONFIG.bossMove.dodged.recovery };
  };
  const only = run('dodge only');
  assert.equal(only.mul, only.long, 'a dodge alone: the long recovery');
  for (const order of ['dodge first', 'land after recovery']) assert.equal(run(order).mul, 1, `${order}: a blow that landed on a teammate gives no long recovery`);
  console.log('a blow on a teammate: no long recovery, whichever claim comes first');
}

// ---- 4. The edges of 2 and 3 (pass 209's review) -------------------------------------------------------------------
{
  const sim = createSimulation({ seed: 7 }), g = realm(sim); sim.start('arena', 'pillagerCaptain');
  const ES = g('ES'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), Hitbox = g('Hitbox'), blowLanded = g('blowLanded');
  const e = sim.inspect().Game.enemies.find(e => e.isBoss());
  // A power that acted in this browser before the server refused it (Phoenix Dive: the dive began) keeps its charge
  // spent: refunded, it would dive again at once, free.
  const body = new Player(PLAYER_DEF, e.x, e.z + e.radius + 1, Math.PI, e.y);
  body.grantAbilities(['phoenix-dive']);
  body.perk.charge.ultimate = body.kit.pressed.ultimate.v.charge;
  body.ctl = { consume: action => action === 'ability4' };
  body.pressAbilities([e], e);
  assert.ok(body.dive, 'the dive began in the browser');
  body.pressRefused('ultimate');
  assert.equal(body.perk.charge.ultimate, 0, 'a refused dive: no charge back');
  // A bolt, seam or fire from an earlier blow that lands once its owner moved on says nothing of the new blow.
  const a = e.baseDef.attacks.find(a => !a.projectile && !a.hits.some(h => h.leap));
  e.frozen = 0; e.beginAttack(a);
  const late = new Hitbox(e, a.hits[0].box || a.box, {});
  e.beginAttack(a);
  blowLanded(late);
  assert.equal(e.landed, false, 'a late blow from the attack before: not this one landing');
  blowLanded(new Hitbox(e, a.hits[0].box || a.box, {}));
  assert.equal(e.landed, true, "this blow's own: landed");
  // A sealed attack (Binding Seal) keeps its seal's longer recovery through a dash.
  e.beginAttack(a); e.landed = false; e.sealNo = e.attackNo; e.state = ES.RECOVER; e.recoverMul = 3;
  e.dashedThroughBy();
  assert.equal(e.recoverMul, 3, "a dash through a sealed attack keeps the seal's recovery");
  console.log('a refused dive keeps its charge spent; a late blow lands on no new one; a seal keeps its recovery');
}
