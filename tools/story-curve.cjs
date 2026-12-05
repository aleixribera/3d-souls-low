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
// LEVEL=corvel or --level=corvel (pass 217, PLAN S4): a Story run's level (js/story-run.js, a `story` block) instead of the old road: its
// boss zone (or with FOES its other zones) with that zone's own `might`, the run's flasks (CONFIG.storyRun.flasks), and
// the tries a fall costs (MIGHT='{"damage":1.5}' tries a might in place of the zone's): a new player should beat the boss in 2-4 tries (wins 25-50%), a skilled one in 1-2 (50%+).
// NO_TURNS=1 (pass 273): LEVEL's fights without its attack turns (js/crowd.js), which they otherwise fight with.
// CONF='{"storyRun":{"flasks":2,"foes":{"damage":1}}}' (pass 266) merges into CONFIG first, for a before-and-after.
// Each row's `lost`: the health the player lost in a fight (flasks drunk included), as a share of a full bar.
// CLIMB=1 (pass 272, Aleix's notes 1-6): LEVEL=gull-rock,corvel fights every gated zone of each level in its order, its
// boss's last, and prints the climb: the health each fight takes, its boss's toll, and the checks (no fight under a tenth
// of its boss's toll nor over it, the later half of the way at least the earlier, 1-3 tries at the last boss) plus the boss's blows
// as shares of a full bar (4-5 leave a full-health player one from death, none over a third). A level's boss: a boss def,
// a `boss` placement, or its `story.boss` (Gull Rock's Hob). Each fight's might is the game's own (levelMight).
// MASH=1 (pass 272, note 3): the player only mashes light attack at the nearest foe (no roll, guard or flask): it should
// lose real health (a fifth of a bar or more) in every fight.
const { createSimulation } = require('../server/headless.cjs');
const { fork } = require('child_process');
const os = require('os');
try { os.setPriority(0, os.constants.priority.PRIORITY_LOW); } catch (e) { /* not allowed: run as is */ }

// (pass 366) --level=<id>[,<id>] (or --level <id>) is LEVEL=: any Story level, its fights and boss read from its data.
const argv = require('./level-way.cjs').args(process.argv.slice(2), ['level']), levelFlag = (argv.find(a => a.startsWith('--level=')) || '').slice(8);
const trials = Number(argv.find(a => !a.startsWith('--')) || 8), LIMIT = Number(process.env.LIMIT || 400), base = !!process.env.BASE, climb = !!process.env.CLIMB, foes = !!process.env.FOES && !climb;
const road = null;   // ROAD (the old road's climb, CONFIG.story.road) left with pass 373
const global = (sim, name) => sim.inspect().Game.update.constructor('return ' + name)();
// SKILLED=1 (pass 174): the skilled player, as tools/rush-curve.cjs's (tools/skilled-bot.cjs: fitted to Aleix's replay, pass 189).
// The masher (MASH=1): walks at the nearest live foe, locked on, and presses light whenever it is within reach.
function masher(global) {
  const bot = global('bot'), Hands = global('BotHands');
  bot.create = () => {
    const hands = new Hands(), brain = { hands, target: null, think(dt, me, enemies) {
      hands.tick(dt);
      const t = enemies.filter(e => e.alive()).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] || null;
      brain.target = t;
      if (!t || !me.alive()) return { mv: { x: 0, z: 0, has: false }, lock: null };
      const dx = t.x - me.x, dz = t.z - me.z, d = Math.hypot(dx, dz) || 1, edge = d - me.radius - t.radius;
      if (edge < 1.3) hands.press('light');
      return { mv: edge > 0.6 ? { x: dx / d, z: dz / d, has: true } : { x: 0, z: 0, has: false }, lock: t };
    } };
    return brain;
  };
}
function setup(sim) {
  if (process.env.MASH) masher(name => global(sim, name));
  if (process.env.SKILLED) require('./skilled-bot.cjs').skilled(name => global(sim, name));   // fitted to Aleix's replay (pass 189)
  if (process.env.CONF) {
    const merge = (to, from) => { for (const [k, v] of Object.entries(from)) if (v && typeof v === 'object' && !Array.isArray(v) && to[k]) merge(to[k], v); else to[k] = v; };
    merge(global(sim, 'CONFIG'), JSON.parse(process.env.CONF));
  }
  // DEFS='{"torchboy":{"hp":70,"cooldown":[0.4,1]}}' (pass 266): an enemy's own top-level fields, to try a def's change.
  if (process.env.DEFS) for (const [id, set] of Object.entries(JSON.parse(process.env.DEFS))) Object.assign(global(sim, 'ENEMY_BY_ID')[id], set);
}
const probe = createSimulation(); setup(probe);
// Each fight: [chapter number, level id, enemy ids, label]: the chapter's boss fight, or with FOES its ordinary gated fights.
const LEVEL = levelFlag || process.env.LEVEL || 'gull-rock,corvel';   // the old road (no LEVEL) left with pass 373
const roadOf = () => LEVEL ? LEVEL.split(',').map(level => ({ level })) : global(probe, 'STORY').chapters;
// Each fight: [chapter, level, enemy ids, label, its place among the level's fights, a boss fight].
const chapters = roadOf().flatMap((c, i) => {
  const L = global(probe, 'ALL_LEVELS').find(l => l.id === c.level), byId = global(probe, 'ENEMY_BY_ID'), isBossDef = global(probe, 'isBossDef');
  const isBoss = m => m.boss || isBossDef(byId[m.enemy]) || (L.story && m.enemy === L.story.boss);
  const groups = (L.gated || []).map(z => ({ id: z.id, list: z.enemies || [{ enemy: z.enemy, boss: z.boss }] }));
  const foeFights = groups.filter(g => g.list.length && !g.list.some(isBoss)).map((g, k) => [i + 1, c.level, g.list.map(m => m.enemy), g.id, k, false]);
  if (foes) return foeFights;
  const zones = groups.map(g => g.list.filter(isBoss).map(m => m.enemy)).filter(b => b.length);
  const boss = zones.length ? [[i + 1, c.level, zones[zones.length - 1], zones[zones.length - 1].join('+'), foeFights.length, true]] : [];
  return climb ? [...foeFights, ...boss] : boss;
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
  if (LEVEL) {   // the game's own might for the zone (levelMight: its `might`, the frame's foe share, the floor and the cap)
    const L = global(sim, 'ALL_LEVELS').find(l => l.id === level), m = (process.env.MIGHT ? JSON.parse(process.env.MIGHT) : zoneOf(sim, level, label).might) || {};
    for (const e of Game.enemies) e.setMight(global(sim, 'levelMight')(L, e, m));
    if (!process.env.NO_TURNS) { const crowd = global(sim, 'crowd'); crowd.forLevel = L; crowd.ruleLevel = undefined; }   // (pass 273) the level's attack turns, as played (NO_TURNS=1: without)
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
  return job.map(([n, level, bosses, label, k, isBoss, from, to]) => {
    const r = { n, level, label, k, isBoss, boss: label, wins: 0, fell: 0, fights: 0, time: 0, winTime: 0, drunk: 0, lost: 0, flasks: 0, pace: 0, hp: 0 };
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
  for (const [n, level, bosses, label, k, isBoss] of chapters) for (let t = 0; t < trials; t += 4) slices.push([n, level, bosses, label, k, isBoss, t, Math.min(trials, t + 4)]);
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
    if (climb) return printClimb(rows);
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

// The climb (CLIMB=1): each level's fights in order, then its boss, and the checks of Aleix's notes 1-6 (pass 272).
function printClimb(rows) {
  const pct = v => (v * 100).toFixed(0).padStart(3) + '%', fails = [];
  const judged = !process.env.MASH && !process.env.SKILLED;   // the climb's checks are the new player's (note 1); the masher's its own
  console.log(`# Story's climb, every zone in order, ${trials} fights each, ${process.env.MASH ? 'MASH (light attack only)' : process.env.SKILLED ? 'SKILLED' : 'the default bot (a friend new to the genre)'}`);
  const levels = [...new Set(rows.map(r => r.level))];
  for (const level of levels) {
    const list = rows.filter(r => r.level === level), boss = list.find(r => r.isBoss), way = list.filter(r => !r.isBoss);
    const toll = boss ? boss.lost / boss.fights : null;
    for (const r of list) {
      const lost = r.lost / r.fights;
      console.log(`${level.padEnd(10)} ${r.label.padEnd(16)} lost ${pct(lost)}  falls ${String(r.fell).padStart(2)}/${r.fights}  hp ${String(r.hp).padStart(4)}  time ${(r.time / r.fights).toFixed(0)}s${r.isBoss ? `  wins ${r.wins}/${r.fights}  tries ${r.wins ? (r.fights / r.wins).toFixed(1) : 'never'}` : toll ? `  ${(lost / toll).toFixed(2)} of the boss's` : ''}`);
      if (process.env.MASH && lost < 0.2) fails.push(`${level} ${r.label}: the masher lost only ${pct(lost)}`);
      if (judged && toll && !r.isBoss && lost < toll / 10) fails.push(`${level} ${r.label}: ${pct(lost)}, under a tenth of the boss's ${pct(toll)}`);
      if (judged && toll && !r.isBoss && lost > toll) fails.push(`${level} ${r.label}: ${pct(lost)}, more than the boss's ${pct(toll)}`);
    }
    if (judged && way.length >= 2) {
      const half = Math.floor(way.length / 2), mean = l => l.reduce((s, r) => s + r.lost / r.fights, 0) / l.length;
      const early = mean(way.slice(0, half)), late = mean(way.slice(half));
      console.log(`${level.padEnd(10)} the way: first half ${pct(early)}, second half ${pct(late)}${toll ? `, boss ${pct(toll)}` : ''}`);
      if (late < early) fails.push(`${level}: the second half of the way (${pct(late)}) is easier than the first (${pct(early)})`);
    }
  }
  const last = rows.filter(r => r.isBoss).pop();
  if (last && !process.env.MASH && !process.env.SKILLED) {
    const tries = last.wins ? last.fights / last.wins : Infinity;
    // (pass 400) its level's own band (`story.tries`, PLAN S5: later islands 3-6), else 1-3
    const LV = global(probe, 'ALL_LEVELS').find(l => l.id === last.level), [lo, hi] = (LV && LV.story && LV.story.tries) || [1, 3];
    if (tries < lo || tries > hi) fails.push(`${last.label}: a new player's tries ${tries.toFixed(1)}, not ${lo}-${hi}`);
  }
  if (last) blows(last, fails);
  console.log(fails.length ? 'CHECKS FAIL:\n  ' + fails.join('\n  ') : 'CHECKS: ok');
}
// The last boss's blows in Story, each hit as a share of a full player bar (the game's might for his zone; fires apart).
function blows(r, fails) {
  const sim = createSimulation(); setup(sim);
  const L = global(sim, 'ALL_LEVELS').find(l => l.id === r.level), z = zoneOf(sim, r.level, r.label), id = r.label.split('+')[0];
  sim.start('arena', id); const e = sim.inspect().Game.enemies[0];
  e.setMight(global(sim, 'levelMight')(L, e, z.might));
  const full = global(sim, 'PLAYER_DEF').stats.maxHp, def = e.baseDef, list = [];
  for (const a of def.attacks) for (const h of a.hits) if (h.damage || a.damage) list.push([a.id, e.blow(h.damage || a.damage) / full]);
  const shares = list.map(b => b[1]).sort((a, b) => a - b), median = shares[Math.floor(shares.length / 2)], top = list.reduce((a, b) => (b[1] > a[1] ? b : a));
  const toDeath = Math.ceil(1 / median - 1e-9);
  console.log(`${id}: his blows take ${pct2(shares[0])}-${pct2(top[1])} of a full bar (median ${pct2(median)}, the most: ${top[0]}); ${toDeath - 1} median blows leave a full player one from death; fires ${e.fireless ? 'none' : 'on'}`);
  if (top[1] > 1 / 3 + 1e-9) fails.push(`${id}: ${top[0]} takes ${pct2(top[1])}, over a third`);
  if (toDeath - 1 < 4 || toDeath - 1 > 5) fails.push(`${id}: ${toDeath - 1} median blows leave one from death, not 4-5`);
}
function pct2(v) { return (v * 100).toFixed(0) + '%'; }
