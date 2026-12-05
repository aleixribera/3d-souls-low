'use strict';
// Foes hold their ground (pass 364, Aleix's note 12, docs/story/aleix-play-2026-12-05.md: "I don't like how some enemies
// just walk slightly back and then you can't hit them, they should push you back through attacks, danger, them parrying,
// blocking, not by moving centimeters out"). Each of Corvel's foe types (CORVEL_FOES) alone in the arena against a
// presser: the player walks at it and swings whenever it is within reach, never blocking or rolling, unkillable; in for 1.6 s, then standing 1.2 s to watch, as a player does.
// A step back: the foe, in its own walk (CHASE, not a blow's knock, not an attack's dash), leaves the player's reach
// (REACH m, the light's) moving away from him. A ranged foe keeping its distance is exempt (none on Corvel).
// Fails when any type steps back out of reach more than once per 10 s, or never answers the pressure with an attack.
// Prints each type's answers: attacks begun, blows taken on a guard, break-offs (mashed), punishes, step-backs.
// Usage: node tests/foe-hold-ground.cjs [seconds=40]
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const G = (sim, n) => sim.inspect().Game.update.constructor('return ' + n)();
const SECS = Number(process.argv[2] || 40), REACH = 2.4, DT = 1 / 60, PRESS = 1.6, WAIT = 1.2;
const probe = createSimulation(), byId = G(probe, 'ENEMY_BY_ID'), isBoss = G(probe, 'isBossDef');
const types = [...new Set(Object.values(G(probe, 'CORVEL_FOES')).flatMap(f => f.foes.map(m => m.enemy)))].filter(id => !isBoss(byId[id]));
const problems = [], corvel = G(probe, 'ALL_LEVELS').find(l => l.id === 'corvel');
for (const id of types) {
  const row = { worst: 0, attacks: 0, guarded: 0, breakOffs: 0, punishes: 0, backs: 0, time: 0 };
  for (const [seed, pair] of [[11, null], [12, null], [13, 'harpooner'], [14, 'doorBrute']]) {
    const sim = createSimulation({ seed: 6400 + seed, maxBots: 1 });
    const bot = G(sim, 'bot'), make = bot.create;
    bot.create = (...args) => {   // the presser: at the foe, a light swing whenever it is in reach
      const b = make(...args);
      let clock = 0;
      b.think = (dt, me, enemies) => {
        b.hands.tick(dt);
        const e = enemies[0].alive() ? enemies[0] : null;   // the type under test
        if (!e) return { mv: { x: 0, z: 0, has: false }, lock: null };
        const d = Math.hypot(e.x - me.x, e.z - me.z);
        // as a player does: in and swinging for PRESS s, then standing a WAIT s, watching
        if ((clock = (clock + dt) % (PRESS + WAIT)) > PRESS) return { mv: { x: 0, z: 0, has: false }, lock: e };
        if (d < REACH - 0.2) b.hands.press('light');
        return { mv: d > 1.4 ? { x: (e.x - me.x) / d, z: (e.z - me.z) / d, has: true } : { x: 0, z: 0, has: false }, lock: e };
      };
      return b;
    };
    sim.addBot();
    // alone, and with a crewmate under Corvel's turns (the one waiting its turn is the one he presses)
    sim.start('arena', id, pair ? [pair] : []); sim.setPlayers([]);
    const { Game, players } = sim.inspect(), body = players[0], ES = G(sim, 'ES'), events = G(sim, 'events'), crowd = G(sim, 'crowd');
    crowd.forLevel = corvel; crowd.ruleLevel = undefined;
    for (const o of Game.enemies.slice(1)) { o.hp = o.def.hp * 1e3; }
    delete body.botId;
    const e = Game.enemies[0], block = e.blockHit.bind(e), mine = f => x => { if (x.enemy === e) f(); }, backs0 = row.backs;
    events.on('attackStart', mine(() => row.attacks++)); events.on('breakOff', mine(() => row.breakOffs++)); events.on('punish', mine(() => row.punishes++));
    e.blockHit = (...a) => { row.guarded++; return block(...a); };
    e.hp = e.def.hp * 1e3;   // a long fight: the behaviour, not the kill
    let inReach = false, struck = Infinity;
    for (let t = 0; t < SECS; t += DT) {
      body.hp = body.maxHp;   // unkillable
      const px = e.x, pz = e.z, hp = e.hp;
      sim.setPlayers([]); sim.tick(DT);
      if (e.hp < hp || e.state !== ES.CHASE) struck = 0; else struck += DT;
      const d = Math.hypot(e.x - body.x, e.z - body.z), away = ((e.x - px) * (e.x - body.x) + (e.z - pz) * (e.z - body.z)) / Math.max(d, 1e-6) / DT;
      if (d <= REACH) inReach = true;
      else if (inReach) {   // it just left his reach: by its own walk, away from him?
        if (e.state === ES.CHASE && struck > 0.5 && away > 0.3) { row.backs++; if (process.env.DEBUG) console.log(`${id} steps back at ${t.toFixed(2)} s, ${away.toFixed(2)} m/s, stepIn ${e.stepIn}, backing ${e.backingOff}, turn ${e.turnNext}`); }
        inReach = false;
      }
    }
    row.time += SECS; row.worst = Math.max(row.worst, (row.backs - backs0) / SECS * 10);
  }
  const per10 = row.worst;
  console.log(`${id.padEnd(12)} attacks ${row.attacks}  guarded ${row.guarded}  break-offs ${row.breakOffs}  punishes ${row.punishes}  step-backs ${row.backs} (at most ${per10.toFixed(2)} per 10 s in a fight)`);
  if (per10 > 1) problems.push(`${id} stepped back out of reach ${per10.toFixed(2)} times per 10 s`);
  if (!row.attacks) problems.push(`${id} never answered the pressure with an attack`);
}
assert.deepEqual(problems, [], `Foes hold their ground:\n  ${problems.join('\n  ')}`);
