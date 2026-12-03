'use strict';
// Boss Rush between fights (v7.69.0, PLAN.md track B item 2): each fight's par (CONFIG.swift), the server's fight clock,
// the kill moment's short wait before the ability pick opens in the arena, a swift kill's extra choice, the next boss
// dropping straight in (no loading card, a short grace), and each boss's time on the end screen. Pass 73: par follows
// the kit, and the free pick of rares before fight 1 holds the boss until it is taken.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { build } = require('../server/headless.cjs');
const { createServer } = require('../server/index.cjs');
const { WebSocket } = require('../server/node_modules/ws');
const { config: C } = require('../js/net-protocol.js');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function peer(origin, name) {
  const ws = new WebSocket(origin.replace('http', 'ws') + C.path, { origin }), queue = [];
  ws.on('message', data => queue.push(JSON.parse(data)));
  const next = async type => {
    for (let i = 0; i < 500; i++) {
      const at = queue.findIndex(m => m.type === type);
      if (at >= 0) return queue.splice(at, 1)[0];
      await wait(20);
    }
    throw new Error('Timed out: ' + type);
  };
  const send = m => ws.send(JSON.stringify(m));
  await once(ws, 'open'); send({ type: 'hello', protocol: C.protocol, build, name });
  return { ws, send, next, queue, id: (await next('welcome')).id };
}

(async () => {
  const app = createServer(), peers = [];
  const CONFIG = app.sim.inspect().Game.update.constructor('return CONFIG')(), S = CONFIG.swift;
  // The par: S.par at the base pace, longer as the curve speeds the boss up, half again for a second boss, capped.
  assert.equal(app.sim.rushPar(0), S.par, 'fight 1 par is the fight-length target');
  const pars = [0, 5, 10, 20, 40].map(w => app.sim.rushPar(w));
  assert.ok(pars.every((p, i) => i === 0 || p >= pars[i - 1]) && pars[3] > pars[0], 'par grows with the curve: ' + pars.join(', '));
  assert.equal(pars[4], S.max, 'and stops at its cap');
  assert.equal(app.sim.rushPar(0, 2), Math.round(S.par * (1 + S.pair)), 'two bosses at once: a longer par');
  // Pass 73: par follows the kit too (CONFIG.swift.might), so a strong kit has to fight for a swift kill.
  const kit = ['keen-edge', 'keen-edge', 'static-edge', 'gale-crescent'], might = 2 * S.might.common + S.might.rare + S.might.legendary;
  assert.ok(Math.abs(app.sim.inspect().Game.update.constructor('return kitMight')()(kit) - might) < 1e-9, 'a kit weighs its rarities, level by level');
  const pace6 = app.sim.inspect().Game.update.constructor('return rushPace')()(6);   // fight 7: under the cap with no kit (CONFIG.swift.max)
  assert.equal(app.sim.rushPar(6, 1, might, 1.2), Math.min(S.max, Math.round(S.late * pace6 * 1.2 / (1 + might))), 'after the warm-up, the late par divided by 1 + the might, times what the bars grew by');
  assert.ok(app.sim.rushPar(6, 1, might) < app.sim.rushPar(6), 'a kit shortens the par');
  assert.equal(app.sim.rushPar(0, 1, 0), app.sim.rushPar(3, 1, 0), "the warm-up's par is the base pace's");
  // Pass 174: a boss's blows grow with the party's might (CONFIG.endless.mightBlows), not without a kit.
  const probe = createServer().sim; probe.start('arena', 'ostrey');
  const boss = () => probe.inspect().Game.enemies.find(e => e.isBoss());
  probe.setRushFight(6, [], 0); assert.equal(boss().damageMul, CONFIG.enemy.bossDamage, 'no kit: the bosses hit as ever');
  probe.setRushFight(6, [], might);
  assert.ok(Math.abs(boss().damageMul - CONFIG.enemy.bossDamage * (1 + CONFIG.endless.mightBlows * might)) < 1e-9, 'a kit: harder blows');
  // Pass 193: past mightLateFrom fights won, the kit's share grows a little more each fight; no kit, still no change.
  const L = CONFIG.endless.mightLateFrom, rb = app.sim.rushBlows;
  assert.equal(rb(might, L), rb(might, 0), 'until mightLateFrom, the blows wait');
  if (CONFIG.endless.mightLate > 0) assert.ok(rb(might, L + 5) > rb(might, L + 1) && rb(might, L + 1) > rb(might, L), 'past it, a strong kit meets harder blows each fight');
  assert.equal(rb(0, L + 10), CONFIG.enemy.bossDamage, 'no kit: no late growth');
  probe.setRushFight(L + 4, [], might); assert.ok(Math.abs(boss().damageMul - rb(might, L + 4)) < 1e-9, 'a fight takes its blows by its number');
  // Pass 191: and its bars (CONFIG.endless.mightHealth), so a grown kit's fights run longer; pass 192 (Aleix: "fairly
  // gradual and not very noticeable"): at most mightStep more a fight (rushGrowth), never past mightCap.
  const E = CONFIG.endless, grow = app.sim.rushGrowth;
  assert.ok(E.mightHealth > 0, 'a kit grows the bars');
  assert.equal(grow(1, 0), 1, 'no kit: whole bars');
  assert.equal(grow(1, S.might.legendary), 1 + E.mightStep, 'a legendary at once: one small step, not its whole growth');
  let g = 1; const steps = []; for (let n = 0; n < 40; n++) { const next = grow(g, 0.06 * n); steps.push(next - g); g = next; }
  assert.ok(steps.every(d => d <= E.mightStep + 1e-9), 'never more than a step a fight');
  assert.equal(g, E.mightCap, 'and never past the cap');
  assert.equal(grow(E.mightCap, 0), +(E.mightCap - E.mightStep).toFixed(6), 'a party that holds less: back down a step');
  probe.setRushFight(6, [], might, 1.2);
  assert.equal(boss().def.hp, Math.round(boss().baseDef.phases[boss().def.phaseId].hp * app.sim.rushHealth(1, 6, 'ostrey') * 1.2), 'a kit: longer bars, by what they grew');
  probe.setRushFight(6, [], 0); assert.equal(boss().def.hp, Math.round(boss().baseDef.phases[boss().def.phaseId].hp * app.sim.rushHealth(1, 6, 'ostrey')), 'no kit: its own bars again');

  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + app.server.address().port;
  let session;
  const pose = (p, dead = false) => p.send({ type: 'pose', epoch: session.epoch, pose: {
    ...session.spawn, hp: dead ? 0 : 120, state: dead ? 'dead' : 'idle', stateTime: 0, attackT: 0, chargeT: 0, walkPhase: 0, grounded: true } });
  const flush = async p => { p.send({ type: 'ping' }); await p.next('pong'); };
  const kill = () => { for (const e of app.sim.inspect().Game.enemies) { e.hp = 0; e.die(); } };
  const arrive = async p => { p.send({ type: 'ready', epoch: session.epoch }); pose(p); await flush(p); };
  try {
    const a = await peer(origin, 'Ash'); peers.push(a);
    app.sim.addBot();   // a test player beside Ash: since pass 52 no bot fills a party
    const bosses = app.sim.catalog().bosses.map(e => e.id), opening = [bosses[0], bosses[3], bosses[5], bosses[7]];
    a.send({ type: 'control', action: 'start', kind: 'calling', id: C.calling.id, opening });
    session = (await a.next('start')).session;
    assert.equal(session.par, S.par, 'the first fight carries its par');
    assert.ok(!session.drop, 'the first fight opens with its card');
    // Fight 1, won over par: the kill moment plays, then three choices and no swift kill.
    kill(); app.sim.tick(S.par + 5);
    await arrive(a);
    assert.equal(Math.round(app.sim.state.fought), S.par + 5, "the server's clock stops when the boss falls");
    const slow = await a.next('abilities');
    assert.equal(slow.offer.length, CONFIG.abilities.offer, 'no extra choice over par');
    assert.equal(slow.swift, false);
    a.send({ type: 'pickAbility', epoch: session.epoch, id: slow.offer[0] });
    assert.equal((await a.next('abilities')).offer, null, 'the pick is taken');
    const second = (await a.next('start')).session; session = second;
    assert.equal(second.gauntlet.number, 2);
    assert.equal(second.drop, true, 'the next boss drops straight in');
    const might = () => app.sim.partyMight([a.id, ...app.sim.botList().map(b => b.id)]);
    assert.ok(might() > 0);
    const grown1 = app.sim.rushGrowth(1, might());   // fight 1's bars were whole (no kit at its start); fight 2's a step on
    assert.equal(second.par, app.sim.rushPar(1, 1, might(), grown1), "its par follows the curve's pace and the party's kit");
    await arrive(a);

    // Fight 2, won under par: nothing until the kill moment has played, then one more choice, marked swift.
    kill(); app.sim.tick(C.rushKillTime - 0.5); await flush(a);
    assert.equal(a.queue.some(m => m.type === 'abilities'), false, 'the pick waits for the kill moment');
    app.sim.tick(1);
    const fast = await a.next('abilities');
    assert.equal(fast.offer.length, CONFIG.abilities.offer + S.extra, 'a swift kill: an extra choice');
    assert.equal(fast.swift, true);
    assert.equal(new Set(fast.offer).size, fast.offer.length, 'all different');
    const bot = app.sim.botList()[0].id;
    assert.equal(app.sim.abilities()[bot].length, 2, 'the bots chose too');
    a.send({ type: 'pickAbility', epoch: session.epoch, id: fast.offer[fast.offer.length - 1] });
    session = (await a.next('start')).session;
    const grown2 = app.sim.rushGrowth(grown1, might());
    assert.ok(grown2 > grown1 && grown2 - grown1 <= CONFIG.endless.mightStep + 1e-9, 'the bars grow a small step a fight (pass 192)');
    assert.equal(session.par, app.sim.rushPar(2, 1 + session.gauntlet.partners.length, might(), grown2));
    const met = [session.gauntlet.boss, ...session.gauntlet.partners], shares = met.map(id => app.sim.rushBars(met.length, 2, id, grown2));
    assert.ok(might() > 0 && shares.every((k, i) => k > app.sim.rushHealth(met.length, 2, met[i])), "the party's kit grows each boss's bars (pass 191)");
    assert.deepEqual(session.health, Object.fromEntries(met.map((id, i) => [id, shares[i]]).filter(([, k]) => k !== 1)),
      'each boss off its whole health gets its share');
    await arrive(a);
    assert.equal(app.session.gauntlet.number, 3);

    // Fight 3 won at once; in fight 4 everyone falls and the run ends: each boss's time against its par, on the end screen.
    kill(); app.sim.tick(C.rushKillTime + 0.5);
    let third = await a.next('abilities'); while (!third.offer) third = await a.next('abilities');   // past fight 2's taken pick
    a.send({ type: 'pickAbility', epoch: session.epoch, id: third.offer[0] });
    session = (await a.next('start')).session; await arrive(a);
    assert.equal(session.gauntlet.number, 4);
    app.sim.arenaWipeDelay = 0.1;
    for (const body of app.sim.inspect().players) if (body.botId) { body.hp = 0; body.die(); }
    pose(a, true); await flush(a);
    const stop = await a.next('stop');
    assert.equal(stop.reason, 'team-wipe');
    const times = stop.summary.times;
    assert.equal(times.length, 3, 'one row a fight won');
    assert.deepEqual(times.map(t => t.swift), [false, true, true]);
    assert.deepEqual(times[2].bosses, [opening[2]], 'the third fight boss in its row');
    assert.equal(times[0].time, S.par + 5); assert.equal(times[0].par, S.par);

    // A new run (pass 73): once the party has loaded, a free pick of rares; the boss waits for it, then the body
    // takes its kit and the par follows it.
    a.send({ type: 'control', action: 'start', kind: 'calling', id: C.calling.id });
    session = (await a.next('start')).session; await arrive(a);
    let first = await a.next('abilities'); while (!first.offer) first = await a.next('abilities');   // past fight 3's taken pick
    assert.equal(first.offer.length, CONFIG.abilities.offer);
    const BY = app.sim.inspect().Game.update.constructor('return ABILITY_BY_ID')();
    assert.ok(first.offer.every(id => CONFIG.abilities.first.includes(BY[id].rarity)), `the free pick is rares: ${first.offer}`);
    assert.deepEqual(first.held, [], 'it comes before anything is held');
    await wait(300); await flush(a);
    assert.equal(app.sim.state.fought, 0, 'the boss waits for the pick');
    a.send({ type: 'pickAbility', epoch: session.epoch, id: first.offer[1] });
    const taken = await a.next('firstPick');
    assert.deepEqual(taken.abilities[a.id], [first.offer[1]], 'the body takes the pick before fight 1');
    assert.equal(taken.par, app.sim.rushPar(0, 1, might(), 1), 'the par follows it, its bars as they were before the pick (pass 191)');
    assert.equal(app.session.par, taken.par);
    await wait(300); pose(a); await flush(a);
    assert.ok(app.sim.state.fought > 0, 'then the boss wakes');
    console.log('RUSH FLOW: par by the curve and the kit, the fight clock, the kill moment before the pick, the swift kill, the drop-in next boss, the end screen times and the free first pick passed.');
  } finally { for (const p of peers) p.ws.terminate(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
