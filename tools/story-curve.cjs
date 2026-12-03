'use strict';
// Story's climb (pass 79, PLAN.md track A item 5), measured with the test bot as a friend new to the genre.
//   node tools/story-curve.cjs [trials]   each chapter's boss fight alone, in the arena, as strong as its chapter of the
//                                         road (roadMight) and with the flasks of one who found every flask so far
//                                         (roadFlasks); prints wins, falls and fight times per chapter.
// The stand-in is the default bot (BOT_MOODS' slips: a decent friend new to the genre), its body the person (no allied bot,
// no abilities). A fight ends at a win, a fall or LIMIT s (a loss). BASE=1: every boss as written (1x, 4 flasks), the
// road off, for a before-and-after. ROAD='{"bosses":{"pace":[0.75,1]}}' merges into CONFIG.story.road to try a climb.
// ONLY=giant,varn limits the bosses (by the first boss's id; with FOES, by level id: ONLY=ember-root). JOBS=n splits the work over n child processes (idle priority; default: half the threads, coach 200).
// The boss fight is its level's last zone with a boss in it; a pair (Saltgrave's castellans) is fought together.
// FOES=1 (pass 196): the ordinary foes instead ("they kill only the careless", PLAN "Story"): each chapter's gated fight
// without a boss, its whole group at once in the arena (all awake from the start: harsher than the level, where some
// sleep or come later), as strong as the chapter's foes (roadMight) with the flasks found before the chapter, each at
// full health (a bonfire before it). Prints falls per fight and per chapter's walk (the sum: falls expected on the way
// to the boss). Loose foes (`dispersed`) are not fought.
// LEVEL=corvel (pass 217, PLAN S4): a Story run's level (js/story-run.js, a `story` block) instead of the old road: its
// boss zone (or with FOES its other zones) with that zone's own `might`, the run's flasks (CONFIG.storyRun.flasks), and
// the tries a fall costs (MIGHT='{"damage":1.5}' tries a might in place of the zone's): a new player should beat the boss in 2-4 tries (wins 25-50%), a skilled one in 1-2 (50%+).
// CONF='{"storyRun":{"flasks":2,"foes":{"damage":1}}}' (pass 266) merges into CONFIG first, for a before-and-after.
// Each row's `lost`: the health the player lost in a fight (flasks drunk included), as a share of a full bar.
const { createSimulation } = require('../server/headless.cjs');
const { fork } = require('child_process');
const os = require('os');
try { os.setPriority(0, os.constants.priority.PRIORITY_LOW); } catch (e) { /* not allowed: run as is */ }

const trials = Number(process.argv[2] || 8), LIMIT = Number(process.env.LIMIT || 400), base = !!process.env.BASE, foes = !!process.env.FOES;
const road = process.env.ROAD ? JSON.parse(process.env.ROAD) : null;
const global = (sim, name) => sim.inspect().Game.update.constructor('return ' + name)();
// SKILLED=1 (pass 174): the skilled player, as tools/rush-curve.cjs's (tools/skilled-bot.cjs: fitted to Aleix's replay, pass 189).
function setup(sim) {
  if (process.env.SKILLED) require('./skilled-bot.cjs').skilled(name => global(sim, name));   // fitted to Aleix's replay (pass 189)
  if (process.env.CONF) {
    const merge = (to, from) => { for (const [k, v] of Object.entries(from)) if (v && typeof v === 'object' && !Array.isArray(v) && to[k]) merge(to[k], v); else to[k] = v; };
    merge(global(sim, 'CONFIG'), JSON.parse(process.env.CONF));
  }
  // DEFS='{"torchboy":{"hp":70,"cooldown":[0.4,1]}}' (pass 266): an enemy's own top-level fields, to try a def's change.
  if (process.env.DEFS) for (const [id, set] of Object.entries(JSON.parse(process.env.DEFS))) Object.assign(global(sim, 'ENEMY_BY_ID')[id], set);
  if (road) for (const [who, set] of Object.entries(road)) Object.assign(global(sim, 'CONFIG').story.road[who], set);
}
const probe = createSimulation(); setup(probe);
// Each fight: [chapter number, level id, enemy ids, label]: the chapter's boss fight, or with FOES its ordinary gated fights.
const LEVEL = process.env.LEVEL || null;
const roadOf = () => LEVEL ? [{ level: LEVEL }] : global(probe, 'STORY').chapters;
const chapters = roadOf().flatMap((c, i) => {
  const L = global(probe, 'ALL_LEVELS').find(l => l.id === c.level), byId = global(probe, 'ENEMY_BY_ID'), isBoss = global(probe, 'isBossDef');
  const groups = (L.gated || []).map(z => ({ id: z.id, list: z.enemies || [{ enemy: z.enemy, boss: z.boss }] }));
  if (foes) return groups.filter(g => g.list.length && !g.list.some(m => m.boss || isBoss(byId[m.enemy])))
    .map((g, k) => [i + 1, c.level, g.list.map(m => m.enemy), g.id, k]);
  const zones = groups.map(g => g.list.filter(m => m.boss || isBoss(byId[m.enemy])).map(m => m.enemy)).filter(b => b.length);
  return zones.length ? [[i + 1, c.level, zones[zones.length - 1], zones[zones.length - 1].join('+'), 0]] : [];
}).filter(c => !process.env.ONLY || process.env.ONLY.split(',').includes(foes ? c[1] : c[2][0]));

// A Story run's zone: its own might and the run's flasks.
const zoneOf = (sim, level, label) => (global(sim, 'ALL_LEVELS').find(l => l.id === level).gated || []).find(z => z.id === label || (z.enemies || []).map(m => m.enemy).join('+') === label);
function fight(level, bosses, seed, label) {
  const sim = createSimulation({ seed, maxBots: 1 }); setup(sim); sim.addBot();
  sim.start('arena', bosses[0], bosses.slice(1)); sim.setPlayers([]);
  const { Game, players } = sim.inspect(), body = players[0];
  delete body.botId;   // the person stand-in
  const flasks = LEVEL ? global(sim, 'CONFIG').storyRun.flasks : base ? null : global(sim, 'roadFlasks')(level, !foes), it = body.inventory.flask;
  if (flasks) it.max = it.count = flasks;
  if (LEVEL) {   // the zone's might, times the frame's foe might (storyFoeMight, pass 266: never the level's boss)
    const L = global(sim, 'ALL_LEVELS').find(l => l.id === level), m = (process.env.MIGHT ? JSON.parse(process.env.MIGHT) : zoneOf(sim, level, label).might) || {};
    for (const e of Game.enemies) { const s = global(sim, 'storyFoeMight')(L, e) || {};
      e.setMight({ pace: (m.pace ?? 1) * (s.pace ?? 1), health: (m.health ?? 1) * (s.health ?? 1), damage: (m.damage ?? 1) * (s.damage ?? 1), rest: s.rest ?? 1 }); }
  }
  else if (!base) for (const e of Game.enemies) e.setMight(global(sim, 'roadMight')(level, e.isBoss()));
  let time = 0, result = 'loss', drunk = 0, was = it.count, lost = 0, hp = body.hp;
  for (; time < LIMIT; time += 1 / 60) {
    sim.setPlayers([]); sim.tick(1 / 60);
    if (it.count < was) drunk += was - it.count;
    was = it.count;
    if (body.hp < hp) lost += hp - body.hp;
    hp = body.hp;
    if (Game.enemies.every(e => !e.alive())) { result = 'win'; break; }
    if (sim.botsDown()) { result = 'fell'; break; }
  }
  return { result, time, drunk, lost: lost / body.maxHp, flasks: it.max, pace: Game.enemies[0].pace, hp: Game.enemies.reduce((n, e) => n + e.def.hp, 0) };
}
function work(job) {
  return job.map(([n, level, bosses, label, k, from, to]) => {
    const r = { n, level, label, boss: label, wins: 0, fell: 0, fights: 0, time: 0, winTime: 0, drunk: 0, lost: 0, flasks: 0, pace: 0, hp: 0 };
    for (let t = from; t < to; t++) {
      const f = fight(level, bosses, Number(process.env.SEED || 2000) + n * 97 + (foes ? 50000 + n * 1000 + k * 100 : 0) + t, label);
      r.fights++; r.time += f.time; r.drunk += f.drunk; r.lost += f.lost; r.flasks = f.flasks; r.pace = f.pace; r.hp = f.hp;
      if (f.result === 'win') { r.wins++; r.winTime += f.time; }
      if (f.result === 'fell') r.fell++;
    }
    return r;
  });
}
if (process.env.STORY_CHILD) {
  process.on('message', job => { process.send(work(job)); process.exit(0); });
} else {
  const slices = [];
  for (const [n, level, bosses, label, k] of chapters) for (let t = 0; t < trials; t += 4) slices.push([n, level, bosses, label, k, t, Math.min(trials, t + 4)]);
  const jobs = Math.max(1, Number(process.env.JOBS || Math.floor(require('os').cpus().length / 2)));
  const parts = Array.from({ length: jobs }, (_, j) => slices.filter((_, i) => i % jobs === j)).filter(p => p.length);
  Promise.all(parts.map(p => new Promise((res, rej) => {
    const child = fork(__filename, process.argv.slice(2), { env: { ...process.env, STORY_CHILD: '1' } });
    child.on('message', res); child.on('error', rej); child.send(p);
  }))).then(out => {
    const merged = new Map();
    for (const r of out.flat()) {
      const m = merged.get(r.n + ' ' + r.label);
      if (!m) { merged.set(r.n + ' ' + r.label, r); continue; }
      for (const k of ['wins', 'fell', 'fights', 'time', 'winTime', 'drunk', 'lost']) m[k] += r[k];
    }
    const rows = [...merged.values()].sort((a, b) => a.n - b.n || chapters.findIndex(c => c[3] === a.label) - chapters.findIndex(c => c[3] === b.label));
    if (foes) {
      console.log(`# Story's ordinary foes, each gated fight's group at once, ${trials} fights each, ${process.env.SKILLED ? 'SKILLED' : 'the default bot (a friend new to the genre)'}${road ? ' ROAD ' + process.env.ROAD : ''}`);
      let f = 0, n = 0, walks = 0, worst = 0;
      for (const r of rows) {
        f += r.fell; n += r.fights;
        console.log(`${String(r.n).padStart(2)} ${r.level.padEnd(14)} ${r.label.padEnd(20)} falls ${String(r.fell).padStart(2)}/${r.fights}  ${(r.fell / r.fights * 100).toFixed(0).padStart(3)}%  pace ${r.pace.toFixed(2)}  hp ${String(r.hp).padStart(4)}  drunk ${(r.drunk / r.fights).toFixed(1)}/${r.flasks}  lost ${(r.lost / r.fights * 100).toFixed(0).padStart(3)}%  time ${(r.time / r.fights).toFixed(0)}s`);
      }
      for (const c of new Set(rows.map(r => r.n))) {
        const walk = rows.filter(r => r.n === c).reduce((s, r) => s + r.fell / r.fights, 0);
        walks += walk; worst = Math.max(worst, walk);
      }
      const chs = Math.max(1, new Set(rows.map(r => r.n)).size);
      console.log(`TOTAL falls ${f}/${n} (${(f / n * 100).toFixed(0)}%)  per chapter's walk ${(walks / chs).toFixed(2)} (worst ${worst.toFixed(2)})`);
      return;
    }
    console.log(`# Story's bosses alone, ${trials} fights each, ${process.env.SKILLED ? 'SKILLED' : 'the default bot (a friend new to the genre)'}, ${base ? 'as written (BASE: 1x, 4 flasks)' : 'as strong as their chapter'}${road ? ' ROAD ' + process.env.ROAD : ''}`);
    let w = 0, n = 0;
    for (const r of rows) {
      w += r.wins; n += r.fights;
      console.log(`${String(r.n).padStart(2)} ${r.boss.padEnd(18)} wins ${String(r.wins).padStart(2)}/${r.fights}  ${(r.wins / r.fights * 100).toFixed(0).padStart(3)}%  pace ${r.pace.toFixed(2)}  hp ${r.hp}  flasks ${r.flasks}  drunk ${(r.drunk / r.fights).toFixed(1)}  lost ${(r.lost / r.fights * 100).toFixed(0)}%  time ${(r.time / r.fights).toFixed(0)}s  win time ${r.wins ? (r.winTime / r.wins).toFixed(0) + 's' : '-'}`);
    }
    console.log(`TOTAL wins ${w}/${n} (${(w / n * 100).toFixed(0)}%)${LEVEL ? `  tries to beat it ${w ? (n / w).toFixed(1) : 'never'}` : ''}`);
  });
}
