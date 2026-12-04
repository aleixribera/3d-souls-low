'use strict';
// Fights with several (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md): each gated fight of a Story level
// without a boss, its whole group at once in the arena with the test bot (a friend new to the genre) and the level's
// attack turns (js/crowd.js, CONFIG.turns with the level's `turns`). Per fight: the closest two melee blows of different
// foes came (s, starts of their strikes), the most foes mid-attack at once, the most engaged at once, health lost.
//   node tools/fight-turns.cjs [level=corvel] [fights=4]    level `corvel-foes` (pass 311): the fights of
//   js/levels/corvel-foes.js (CORVEL_FOES, by spot) under Corvel's rules, with a fairness line per fight size and each
//   foe's longest run of one move.
//    TURNS=0: the turns off, for a before-and-after. MASH=1: the
//   player only walks at the nearest foe and mashes light attack (no block, no dodge, no flask): note 3's masher.
// Fails (exit 1) when, with one turn at a time, two foes' blows came within CONFIG.turns.gap s or two attacked at once.
const { createSimulation } = require('../server/headless.cjs');
const level = process.argv[2] || 'corvel', fights = Number(process.argv[3] || 4), off = process.env.TURNS === '0';
const G = (sim, n) => sim.inspect().Game.update.constructor('return ' + n)();
let bad = 0;
// The masher's brain in place of the bot's: to the nearest foe, light attack again and again.
function masher(sim) {
  const bot = G(sim, 'bot'), make = bot.create;
  bot.create = (...args) => {
    const b = make(...args);
    b.think = (dt, me, enemies) => {
      b.hands.tick(dt);
      let e = null, d = Infinity;
      for (const o of enemies) if (o.alive()) { const k = Math.hypot(o.x - me.x, o.z - me.z); if (k < d) { d = k; e = o; } }
      if (!e || !me.alive()) return { mv: { x: 0, z: 0, has: false }, lock: null };
      if (d < 2.2) b.hands.press('light');
      return { mv: d > 1.6 ? { x: (e.x - me.x) / d, z: (e.z - me.z) / d, has: true } : { x: 0, z: 0, has: false }, lock: e };
    };
    return b;
  };
}
const byFoes = level === 'corvel-foes', probe = createSimulation(), L = G(probe, 'ALL_LEVELS').find(l => l.id === (byFoes ? 'corvel' : level)), isBoss = G(probe, 'isBossDef'), byId = G(probe, 'ENEMY_BY_ID');
const R = { ...G(probe, 'CONFIG').turns, ...(L.turns || {}) };
console.log(`# ${level}: turns ${off ? 'OFF' : `at ${R.at}, fighters ${R.fighters}, gap ${R.gap} s`}, ${fights} fights per zone, ${process.env.MASH ? 'the masher' : 'the default bot'}`);
const sizes = {}, ZONES = byFoes ? Object.entries(G(probe, 'CORVEL_FOES')).map(([id, f]) => ({ id, might: f.might, enemies: f.foes })) : L.gated || [];
let worstRun = 0, worstId = '';
for (const z of ZONES) {
  const list = z.enemies || [{ enemy: z.enemy }];
  if (list.some(m => m.boss || isBoss(byId[m.enemy]))) continue;
  const row = { minGap: Infinity, maxBusy: 0, maxEngaged: 0, lost: 0, fell: 0, time: 0, blows: 0 };
  for (let f = 0; f < fights; f++) {
    const sim = createSimulation({ seed: 7300 + f, maxBots: 1 });
    if (process.env.MASH) masher(sim);
    sim.addBot();
    const ids = list.map(m => m.enemy);
    sim.start('arena', ids[0], ids.slice(1)); sim.setPlayers([]);
    const { Game, players } = sim.inspect(), body = players[0], crowd = G(sim, 'crowd'), ES = G(sim, 'ES'), storyFoeMight = G(sim, 'storyFoeMight');
    delete body.botId;
    body.inventory.flask.max = body.inventory.flask.count = process.env.MASH ? 0 : G(sim, 'CONFIG').storyRun.flasks;
    const m = z.might || {};
    for (const e of Game.enemies) { const s = storyFoeMight(L, e) || {}; e.setMight({ pace: (m.pace ?? 1) * (s.pace ?? 1), health: (m.health ?? 1) * (s.health ?? 1), damage: (m.damage ?? 1) * (s.damage ?? 1), rest: s.rest ?? 1 }); }
    crowd.forLevel = off ? null : L; crowd.ruleLevel = undefined;
    const was = new Map(), last = [], runs = new Map();
    let hp = body.hp, t = 0;
    for (; t < 240; t += 1 / 60) {
      sim.setPlayers([]); sim.tick(1 / 60);
      let busy = 0, engaged = 0;
      for (const e of Game.enemies) {
        if (!e.alive()) continue;
        const melee = e.attack && !e.attack.projectile;
        if ((e.state === ES.WINDUP || e.state === ES.ACTIVE) && melee) busy++;
        if (e.engaged) engaged++;
        if (e.state === ES.ACTIVE && was.get(e) !== ES.ACTIVE && melee) {   // a melee blow comes
          const prev = last.filter(b => b.e !== e).pop();
          if (prev) row.minGap = Math.min(row.minGap, t - prev.t);
          last.push({ e, t }); row.blows++;
          const r = runs.get(e) || { id: null, n: 0, no: -1 }; if (r.no !== e.attackNo) { r.n = r.id === e.attack.id ? r.n + 1 : 1; r.id = e.attack.id; r.no = e.attackNo; } runs.set(e, r); if (r.n > worstRun) { worstRun = r.n; worstId = r.id; }
        }
        was.set(e, e.state);
      }
      if (busy > 1 && process.env.DEBUG) console.log('busy', t.toFixed(2), Game.enemies.filter(e => e.alive() && (e.state === ES.WINDUP || e.state === ES.ACTIVE)).map(e => `${e.def.id}:${e.attack.id}:${e.state}:${e.stateTime.toFixed(2)}:turn${e.turnNext}`).join(' '));
      row.maxBusy = Math.max(row.maxBusy, busy); row.maxEngaged = Math.max(row.maxEngaged, engaged);
      if (body.hp < hp) row.lost += (hp - body.hp) / body.maxHp;
      hp = body.hp;
      if (Game.enemies.every(e => !e.alive())) break;
      if (sim.botsDown()) { row.fell++; break; }
    }
    row.time += t;
  }
  const S = sizes[list.length] = sizes[list.length] || { n: 0, lost: 0, fell: 0, fights: 0 };
  S.n++; S.lost += row.lost / fights; S.fell += row.fell; S.fights += fights;
  const fail = !off && R.at === 1 && (row.minGap < R.gap - 1e-6 || row.maxBusy > 1);
  if (fail) bad++;
  console.log(`${z.id.padEnd(12)} ${list.length} foes  closest blows ${row.minGap === Infinity ? '-' : row.minGap.toFixed(2) + ' s'}  most attacking ${row.maxBusy}  most engaged ${row.maxEngaged}  blows ${(row.blows / fights).toFixed(0)}  lost ${(row.lost / fights * 100).toFixed(0)}%  falls ${row.fell}/${fights}  time ${(row.time / fights).toFixed(0)} s${fail ? '  FAIL' : ''}`);
}
if (byFoes) {
  for (const [k, S] of Object.entries(sizes)) console.log(`fights of ${k}: ${S.n}  lost ${(S.lost / S.n * 100).toFixed(0)}% of a bar on average  falls ${S.fell}/${S.fights}`);
  console.log(`longest run of one move by one foe: ${worstRun} (${worstId})`);
}
process.exit(bad ? 1 : 0);
