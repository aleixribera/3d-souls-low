'use strict';
// Boss Rush's difficulty, measured alone with the test bot as the person stand-in (pass 54, PLAN.md track B item 10).
//   node tools/rush-curve.cjs bosses [trials] [fight]   each boss alone at the pace of `fight` fights won (default 0, 1x)
//   node tools/rush-curve.cjs runs [runs]                whole Endless runs (sim.calling: its draw, pairs and modifiers), fight n
//                                                        at the curve's pace for n - 1 won, a fresh body each fight (as Boss
//                                                        Rush), until the first fall; prints the fight reached. MODS=0: no modifiers
//   node tools/rush-curve.cjs pairs [trials] [fight]     two different random bosses at once, as Endless's pairs, at the pace of
//                                                        `fight` fights won; ENDLESS='{"pairRest":0.4}' merges into CONFIG.endless
// One body, its bot brain playing the person (no allied bot, item 9). A fight ends at a win, a fall or `LIMIT` s (a loss).
// No abilities unless KIT (below): the no-ability target. ONLY=a,b limits the bosses (bosses mode). JOBS=n splits the work over n child processes, each at
// idle priority (default: half the threads, coach 200; any JOBS gives the same numbers). CURVE='{"rise":0.3}' merges into CONFIG.pace, to try a curve without editing js/config.js.
// ABILITIES='{"pickTime":20}' merges into CONFIG.abilities. PRESS='{"rest":1.3}' merges into CONFIG.enemy.press (pass 96).
// MOOD='{"spacing":[0.2,0.4]}' merges into every BOT_MOODS entry (pass 189).
// BOT='{"aggression":0.1}' merges into every BOT_PROFILES entry (pass 173: a bot that presses every opening against one
// that waits to deflect). BOTCFG='{"parryChanceScale":1,"tempo":{"comboBase":0.5}}' merges into CONFIG.bot (one level deep).
// HITS=1.5 scales every player attack's damage; FINISHER='{"bossMul":12}' merges into CONFIG.finisher.damage (pass 173).
// ENEMY='{"bossDamage":1.2}' merges into CONFIG.enemy (pass 173). COUNTER=3 sets the counter's worth in lights;
// PARRY='{"counterReel":0.6}' merges into CONFIG.parry (pass 174). RALLY='{"bossCounter":0}' into CONFIG.rally (pass 458).
// SHARES='{"vesper":0.7}' merges into RUSH.health, a boss's Boss Rush share of its health (pass 168).
//   node tools/rush-curve.cjs replay <run.ndjson> [trials]   (pass 189, PLAN Now 6) a recorded run's fights, each as he
//                                                        fought it (boss, partners, modifiers, his kit, the recorded pace,
//                                                        blows and health), `trials` bot fights each (default 4); prints
//                                                        his time beside the bot's, and both players' deflects, counters
//                                                        and Finishing Blows a minute. The file: a replay's stream
//                                                        (ssh homelab "curl -s http://127.0.0.1:3082/api/runs/<id>/stream").
// DUMP=file (runs mode) writes each run's fights (number, time, win, breaks, par, might) as JSON.
// SPLIT=1 (bosses mode) prints each boss's damage by source (plain blows, counters, Finishing Blows, powers, other); the
// TOTAL line always does (pass 173).
// BY=1 adds the damage taken by what dealt it, and the last blow and time of each fall (BY=2: by blow of a string).
// SLOW='{"oswin":[1.2,1.1,0.8,0.2]}' scales a boss's idle gaps (every `cooldown`), recoveries and follow-up chances, and adds
// seconds to the beat between the blows of each string (every hit's `follow` but the last), to try a
// pace before writing it into the boss's own data. PATCH='{"varn":{"lastToll":{"chance":0.1,"beat":0.3,"hold":0.5},
// "phase:knell":{"cooldown":[2,3.6]}}}' sets one attack's fields (beat: added to its string's beats; hold: every hold's
// chance) or one phase's.
const { createSimulation } = require('../server/headless.cjs');
const { fork } = require('child_process');
const { skilled } = require('./skilled-bot.cjs');
const os = require('os');
try { os.setPriority(0, os.constants.priority.PRIORITY_LOW); } catch (e) { /* not allowed: run as is */ }

const mode = process.argv[2] || 'bosses', count = Number(process.argv[mode === 'replay' ? 4 : 3] || (mode === 'runs' ? 12 : mode === 'replay' ? 4 : 6)), fightArg = Number(process.argv[4] || 0);
const LIMIT = Number(process.env.LIMIT || 400);
const curve = process.env.CURVE ? JSON.parse(process.env.CURVE) : null;
const slow = process.env.SLOW ? JSON.parse(process.env.SLOW) : {};
const patch = process.env.PATCH ? JSON.parse(process.env.PATCH) : {};
// The stand-in's skill: SKILLED=1 is the skilled player of the plan's curve targets, fitted to Aleix's replay (pass 189,
// tools/skilled-bot.cjs); without it, the default bot (BOT_MOODS slip, 0.3 to 0.5: a decent friend new to the genre).
const skill = process.env.SKILLED ? 0.25 : 1;
// KIT (pass 56): the abilities held, the first the free pick before fight 1 (a rare since pass 96, CONFIG.abilities.first),
// then one picked after each fight won, in this order: fight n holds the first n. KIT=strong is item 10's "rare, great
// kit": a lucky run's best picks, two legendaries the bot can use (Time Rift on its dodges, Blood Moon when low) among
// health, damage and healing. KIT=max (pass 73, item 11's check) is the strongest kit the rules allow for the stagger
// meter: two legendaries that strike as the bot fights (Gale Crescent, Meteor Fall: pass 76, as the bot never holds a
// heavy to its full charge, so Storm King never fired) and the posture abilities, with no health until fight 13.
// KIT=best (pass 76) is a lucky run's great kit: those two legendaries with health, posture, damage and healing. Or a
// list of ability ids. No KIT: no abilities.
const KITS = {
  max: ['static-edge', 'gale-crescent', 'breaker', 'breaker', 'gale-crescent', 'breaker', 'opportunist', 'meteor-fall', 'keen-edge',
    'breaker', 'static-edge', 'meteor-fall', 'iron-blood', 'opportunist', 'keen-edge', 'static-edge', 'iron-blood', 'opportunist',
    'keen-edge', 'ash-lancer', 'iron-blood', 'ash-lancer', 'keen-edge', 'iron-blood', 'ash-lancer', 'bloodthirst', 'bloodthirst',
    'bloodthirst', 'light-step', 'light-step', 'light-step'],
  strong: ['bloodthirst', 'iron-blood', 'keen-edge', 'time-rift', 'keen-edge', 'iron-blood', 'keen-edge', 'keen-eye', 'time-rift',
    'iron-blood', 'bloodthirst', 'keen-edge', 'blood-moon', 'keen-eye', 'iron-blood', 'keen-edge', 'bloodthirst',
    'quick-draught', 'opportunist', 'blood-moon', 'keen-eye', 'quick-draught', 'opportunist', 'vengeance', 'vengeance',
    'opportunist', 'vengeance', 'quick-draught', 'quick-draught', 'light-step', 'light-step'],
  best: ['bloodthirst', 'gale-crescent', 'breaker', 'iron-blood', 'gale-crescent', 'keen-edge', 'meteor-fall', 'iron-blood',
    'iron-blood', 'breaker', 'meteor-fall', 'iron-blood', 'static-edge', 'keen-edge', 'bloodthirst', 'breaker', 'opportunist',
    'keen-edge', 'static-edge', 'bloodthirst', 'breaker', 'keen-edge', 'opportunist', 'static-edge', 'keen-eye', 'keen-eye',
    'opportunist', 'keen-eye', 'light-step', 'light-step', 'light-step'],
};
const kitList = process.env.KIT ? KITS[process.env.KIT] || process.env.KIT.split(',') : [];
const probe = createSimulation();
if (curve) Object.assign(global(probe, 'CONFIG').pace, curve);   // the printed pace follows CURVE too
if (process.env.ENDLESS) Object.assign(global(probe, 'CONFIG').endless, JSON.parse(process.env.ENDLESS));
const ALL = probe.catalog().bosses.map(b => b.id);
const only = process.env.ONLY ? process.env.ONLY.split(',') : ALL;

function global(sim, name) { return sim.inspect().Game.update.constructor('return ' + name)(); }
function setup(sim) {
  if (curve) Object.assign(global(sim, 'CONFIG').pace, curve);
  if (process.env.ENDLESS) Object.assign(global(sim, 'CONFIG').endless, JSON.parse(process.env.ENDLESS));
  if (process.env.ABILITIES) Object.assign(global(sim, 'CONFIG').abilities, JSON.parse(process.env.ABILITIES));
  if (process.env.ENEMY) Object.assign(global(sim, 'CONFIG').enemy, JSON.parse(process.env.ENEMY));
  if (process.env.PRESS) Object.assign(global(sim, 'CONFIG').enemy.press, JSON.parse(process.env.PRESS));
  if (process.env.SHARES) Object.assign(global(sim, 'RUSH').health, JSON.parse(process.env.SHARES));
  // SKILLED also deflects at its profile's own rate (CONFIG.bot.parryChanceScale 1, the companions' 0.1): pass 173, as
  // Aleix's recorded solo fights ran 2-2.5x quicker than the skilled bot's (node tools/replays.cjs).
  if (skill !== 1) skilled(name => global(sim, name));   // fitted to Aleix's replay (pass 189, tools/skilled-bot.cjs)
  if (process.env.COUNTER) global(sim, 'PLAYER_DEF').moveset.attacks.counter.riposte.damage = Number(process.env.COUNTER);
  if (process.env.PARRY) Object.assign(global(sim, 'CONFIG').parry, JSON.parse(process.env.PARRY));
  if (process.env.RALLY) Object.assign(global(sim, 'CONFIG').rally, JSON.parse(process.env.RALLY));   // (pass 458) RALLY='{"lastChance":null}': the boss heals, tried
  if (process.env.HITS) for (const a of Object.values(global(sim, 'PLAYER_DEF').moveset.attacks)) a.damage *= Number(process.env.HITS);
  if (process.env.FINISHER) Object.assign(global(sim, 'CONFIG').finisher.damage, JSON.parse(process.env.FINISHER));
  if (process.env.BOTCFG) for (const [k, v] of Object.entries(JSON.parse(process.env.BOTCFG))) { const B = global(sim, 'CONFIG').bot; B[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...B[k], ...v } : v; }
  if (process.env.BOT) for (const p of global(sim, 'BOT_PROFILES')) Object.assign(p, JSON.parse(process.env.BOT));
  if (process.env.MOOD) for (const m of Object.values(global(sim, 'BOT_MOODS'))) Object.assign(m, JSON.parse(process.env.MOOD));
  const byId = global(sim, 'ENEMY_BY_ID');
  for (const [id, [cd, rec, fu, beat = 0]] of Object.entries(slow)) {
    const d = byId[id]; if (!d) throw new Error('SLOW: no boss ' + id);
    const gap = c => c && [+(c[0] * cd).toFixed(2), +(c[1] * cd).toFixed(2)];
    d.cooldown = gap(d.cooldown);
    for (const p of Object.values(d.phases || {})) if (p.cooldown) p.cooldown = gap(p.cooldown);
    for (const a of d.attacks) {
      if (a.recovery !== undefined) a.recovery = +(a.recovery * rec).toFixed(2);
      for (const f of a.followUps || []) if (f.chance < 1) f.chance = Math.min(0.95, +(f.chance * fu).toFixed(2));
      if (beat) a.hits.slice(0, -1).forEach(h => { h.follow = +((h.follow || 0) + beat).toFixed(2); });   // a string's beat between blows
    }
  }
  for (const [id, parts] of Object.entries(patch)) {
    const d = byId[id]; if (!d) throw new Error('PATCH: no boss ' + id);
    for (const [key, set] of Object.entries(parts)) {
      if (key.startsWith('phase:')) { Object.assign(d.phases[key.slice(6)], set); continue; }
      const a = d.attacks.find(x => x.id === key); if (!a) throw new Error(`PATCH: ${id} has no attack ${key}`);
      const { beat = 0, hold, ...rest } = set;
      Object.assign(a, rest);
      if (beat) a.hits.slice(0, -1).forEach(h => { h.follow = +((h.follow || 0) + beat).toFixed(2); });
      if (hold !== undefined) a.hits.forEach(h => { if (h.hold) h.hold.chance = hold; });
    }
  }
}
// What the bars of fight `won` grew by (rushGrowth, pass 192), eased fight by fight as the server does: fight 1's at no
// kit (its free pick comes after), fight n's at the free pick and n - 1 picks.
function grownAt(sim, won) {
  let g = 1;
  for (let w = 0; w <= won; w++) g = sim.rushGrowth(g, w ? global(sim, 'kitMight')(kitList.slice(0, w + 1)) : 0);
  return g;
}
// One fight alone: { result: 'win' | 'loss', time, taken }. `partners`: bosses fought with it; `mods`: Endless modifiers.
// `as` (replay mode): the recorded fight's kit, pace, blows and health shares, in place of the curve's.
function fight(boss, won, seed, partners = [], mods = [], as = null) {
  const sim = createSimulation({ seed, maxBots: 1 }); setup(sim); sim.addBot();
  sim.start('arena', boss, partners); sim.setPlayers([]);
  const { Game, players } = sim.inspect(), body = players[0];
  delete body.botId;   // the person stand-in
  const kit = as ? as.kit : kitList.slice(0, won + 1);   // the free pick and one a fight won
  if (kit.length) sim.giveAbilities(body.id, kit);
  const grown = as ? 1 : grownAt(sim, won);   // a replayed fight takes its recorded bars (as.health) below
  sim.setRushFight(won, mods, global(sim, 'kitMight')(kit), grown);   // the kit's might grows the bosses' blows (pass 174) and bars (pass 191, eased since 192)
  if (as) for (const e of Game.enemies) if (e.isBoss()) { e.pace = as.pace; e.damageMul = as.blows; e.setHealth(as.health?.[e.baseDef.id] ?? 1); }
  const ES = global(sim, 'ES'), bosses = Game.enemies.filter(e => e.isBoss()), was = bosses.map(e => e.state);
  let time = 0, taken = 0, prev = body.hp, result = 'loss', blow = null, last = null, breaks = 0;   // last: what dealt the last damage (BY)
  const by = {};   // BY=1: the damage taken by what dealt it (an attack's id, or 'other' for fire, seams and the like)
  // The bosses' damage by what dealt it (pass 173, PLAN "Last": attacking pays): plain blows, counters, Finishing Blows,
  // the kit's powers, and the rest (burns, echoes and the like: whatever took health outside a blow).
  const split = { plain: 0, counter: 0, finisher: 0, power: 0, other: 0 }, Enemy = global(sim, 'Enemy'), take = Enemy.prototype.takeHit;
  let struck = 0;   // health a blow took this tick
  Enemy.prototype.takeHit = function (strike, from) {
    const hp = this.hp, res = take.call(this, strike, from), d = Math.max(0, hp - this.hp);
    if (this.isBoss()) { split[strike.power ? 'power' : strike.riposte ? 'counter' : 'plain'] += d; struck += d; }
    return res;
  };
  global(sim, 'events').on('finisher', d => { if (d.enemy.isBoss()) { split.finisher += d.damage; struck += d.damage; } });
  // How often the stand-in deflects, opens a counter and lands one (pass 174): counters' share is their count times their worth.
  const count = { deflects: 0, opens: 0, counters: 0, hits: 0, dodges: 0, dashes: 0 };
  global(sim, 'events').on('parry', d => { if (d.player === body) count.deflects++; });
  global(sim, 'events').on('dodge', d => { if (d.player === body) count.dodges++; });
  global(sim, 'events').on('dash', d => { if (d.player === body) count.dashes++; });
  global(sim, 'events').on('counterOpen', d => { if (d.player === body) count.opens++; });
  global(sim, 'events').on('strike', d => { if (d.attacker === body && !d.blocked && d.strike && d.strike.riposte && d.target && d.target.isBoss && d.target.isBoss()) count.counters++;
    if (d.attacker === body && !d.blocked && d.strike && !d.strike.power && d.target && d.target.isBoss && d.target.isBoss()) count.hits++; });
  const hpOf = () => bosses.reduce((n, e) => n + Math.max(0, e.hp), 0);
  if (process.env.BY) global(sim, 'events').on('strike', d => { if (d.target === body) blow = (d.attacker && d.attacker.attack && d.attacker.attack.id + (process.env.BY === '2' ? '#' + d.attacker.hitIndex + (d.attacker.state === 'recover' || d.attacker.state === 'chase' ? d.attacker.state : '') : '')) || 'blow'; });
  for (; time < LIMIT; time += 1 / 60) {
    sim.setPlayers([]); blow = null; struck = 0; const before = hpOf(); sim.tick(1 / 60);
    split.other += Math.max(0, before - hpOf() - struck);
    bosses.forEach((e, i) => { if (e.state === ES.EXECUTED && was[i] !== ES.EXECUTED) breaks++; was[i] = e.state; });   // Finishing Blows (pass 100; were posture breaks)
    if (body.hp < prev) { taken += prev - body.hp; const k = blow || 'other'; by[k] = (by[k] || 0) + prev - body.hp; last = k; }
    prev = body.hp;
    if (Game.enemies.every(e => !e.alive())) { result = 'win'; break; }
    if (sim.botsDown()) break;
  }
  const might = global(sim, 'kitMight')(kit), par = global(sim, 'rushPar')(won, 1 + partners.length, might, grown);
  Enemy.prototype.takeHit = take;
  return { result, time, taken, by, last: result === 'win' ? null : last, breaks, par, might, grown, split, count };
}
function work(job) {
  if (job.mode === 'bosses') {
    return job.bosses.map(([boss, from, to]) => {
      const r = { boss, wins: 0, time: 0, winTime: 0, taken: 0, fights: 0, by: {}, fell: {}, fellAt: [], breaks: 0, swift: 0, split: {}, count: {} };
      for (let t = from; t < to; t++) {
        const f = fight(boss, job.won, Number(process.env.SEED || 1000) + t);
        r.fights++; r.time += f.time; r.taken += f.taken; r.breaks += f.breaks; if (f.result === 'win' && f.time <= f.par) r.swift++;
        for (const [k, v] of Object.entries(f.by)) r.by[k] = (r.by[k] || 0) + v;
        for (const [k, v] of Object.entries(f.split)) r.split[k] = (r.split[k] || 0) + v;
        for (const [k, v] of Object.entries(f.count)) r.count[k] = (r.count[k] || 0) + v;
        if (f.result === 'win') { r.wins++; r.winTime += f.time; } else { r.fellAt.push(Math.round(f.time)); if (f.last) r.fell[f.last] = (r.fell[f.last] || 0) + 1; }
      }
      return r;
    });
  }
  if (job.mode === 'replay') {
    return job.items.map(([i, t]) => { const g = job.fights[i]; return { i, ...fight(g.boss, g.won, Number(process.env.SEED || 1000) + t * 31 + i, g.partners, g.mods, g) }; });
  }
  if (job.mode === 'pairs') {
    const r = { boss: 'pairs', wins: 0, time: 0, winTime: 0, taken: 0, fights: 0, by: {}, fell: {} };
    for (const t of job.trials) {
      let s = (777 + t * 7919) >>> 0; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 >>> 0; return s / 4294967296; };
      const a = only[Math.floor(rnd() * only.length)], rest = only.filter(b => b !== a), b = rest[Math.floor(rnd() * rest.length)];
      const f = fight(a, job.won, 9000 + t, [b]);
      r.fights++; r.time += f.time; r.taken += f.taken;
      if (f.result === 'win') { r.wins++; r.winTime += f.time; } else r.fell[a + '+' + b] = (r.fell[a + '+' + b] || 0) + 1;
    }
    return [r];
  }
  // Runs: each an Endless run of its own seed, drawn as the server draws it. `fights`: each fight's number, time,
  // result, Finishing Blows (`breaks`) and par.
  return job.runs.map(n => {
    const run = { seed: (5000 + n * 7919) >>> 0 }, fights = [];
    for (let won = 0; ; won++) {
      const g = probe.calling(run, won), mods = process.env.MODS === '0' ? [] : g.modifiers;
      const f = fight(g.boss, won, 9000 + n * 101 + won, g.partners, mods);
      fights.push({ number: won + 1, time: f.time, win: f.result === 'win', breaks: f.breaks, par: f.par, might: f.might, grown: f.grown, bosses: 1 + g.partners.length, split: f.split });
      if (f.result !== 'win' || won >= 40) return { run: n, reached: won + 1, fell: f.result !== 'win' ? [g.boss, ...g.partners].join('+') : null, pace: probe.inspect().Game.update.constructor('return rushPace')()(won), fights };
    }
  });
}
if (process.env.RUSH_CHILD) {
  process.on('message', job => { process.send(work(job)); process.exit(0); });
} else {
  const jobs = Math.max(1, Number(process.env.JOBS || Math.floor(require('os').cpus().length / 2)));
  // Bosses: each boss's fights in slices of at most 8, so one boss alone spreads over every job too.
  const slices = [];
  if (mode === 'bosses') for (const b of only) for (let t = 0; t < count; t += 8) slices.push([b, t, Math.min(count, t + 8)]);
  const recorded = mode === 'replay' ? readRun(process.argv[3]) : null;
  const items = mode === 'bosses' ? slices : mode === 'replay' ? recorded.flatMap((g, i) => Array.from({ length: count }, (_, t) => [i, t]))
    : Array.from({ length: count }, (_, i) => i);   // runs, or pairs' trials
  const parts = Array.from({ length: jobs }, (_, j) => items.filter((_, i) => i % jobs === j)).filter(p => p.length);
  const job = p => mode === 'bosses' ? { mode, bosses: p, count, won: fightArg } : mode === 'replay' ? { mode, items: p, fights: recorded } : mode === 'pairs' ? { mode, trials: p, won: fightArg } : { mode, runs: p };
  Promise.all(parts.map(p => new Promise((res, rej) => {
    const child = fork(__filename, process.argv.slice(2), { env: { ...process.env, RUSH_CHILD: '1' } });
    child.on('message', res); child.on('error', rej); child.on('exit', code => code !== 0 && rej(new Error('a worker failed (exit ' + code + ')'))); child.send(job(p));
  }))).then(out => {
    let rows = out.flat();
    if (mode === 'replay') return printReplay(recorded, rows);
    if (mode === 'pairs') {
      const m = rows.reduce((t, r) => { for (const k of ['wins', 'time', 'winTime', 'taken', 'fights']) t[k] += r[k]; Object.assign(t.fell, r.fell); return t; }, { wins: 0, time: 0, winTime: 0, taken: 0, fights: 0, fell: {} });
      console.log(`# pairs alone, ${count} fights at the pace for ${fightArg} won, pairRest ${global(probe, 'CONFIG').endless.pairRest}${process.env.ENDLESS ? ' (ENDLESS ' + process.env.ENDLESS + ')' : ''}, ${skill === 1 ? 'the default bot' : 'SKILLED'}`);
      console.log(`pairs  wins ${m.wins}/${m.fights}  falls ${((m.fights - m.wins) / m.fights).toFixed(2)}  time ${(m.time / m.fights).toFixed(0)}s  win time ${m.wins ? (m.winTime / m.wins).toFixed(0) + 's' : '-'}  taken ${(m.taken / m.fights).toFixed(0)}`);
    } else if (mode === 'bosses') {
      const merged = new Map();   // a boss's slices back into one row
      for (const r of rows) {
        const m = merged.get(r.boss);
        if (!m) { merged.set(r.boss, r); continue; }
        for (const k of ['wins', 'time', 'winTime', 'taken', 'fights', 'breaks', 'swift']) m[k] += r[k];
        for (const [k, v] of Object.entries(r.by)) m.by[k] = (m.by[k] || 0) + v;
        for (const [k, v] of Object.entries(r.split)) m.split[k] = (m.split[k] || 0) + v;
        for (const [k, v] of Object.entries(r.count)) m.count[k] = (m.count[k] || 0) + v;
        for (const [k, v] of Object.entries(r.fell)) m.fell[k] = (m.fell[k] || 0) + v;
        m.fellAt.push(...r.fellAt);
      }
      rows = [...merged.values()];
      rows.sort((a, b) => ALL.indexOf(a.boss) - ALL.indexOf(b.boss));
      console.log(`# alone, ${count} fights each at the pace for ${fightArg} won (x${probe.inspect().Game.update.constructor('return rushPace')()(fightArg).toFixed(2)}), ${kitList.length ? `KIT ${process.env.KIT} (the first ${fightArg})` : 'no abilities'}, ${skill === 1 ? 'the default bot' : 'SKILLED'}`);
      let w = 0, n = 0, wt = 0, ws = 0;
      const all = {}, counts = {};
      const perMin = (c, t) => Object.entries(c).map(([k, v]) => `${k} ${(v / (t / 60)).toFixed(1)}`).join(' ') + ' a minute';
      const shares = sp => { const t = Object.values(sp).reduce((a, b) => a + b, 0) || 1; return Object.entries(sp).map(([k, v]) => `${k} ${Math.round(v / t * 100)}%`).join(' '); };
      for (const r of rows) {
        w += r.wins; n += r.fights; wt += r.winTime; ws += r.wins;
        for (const [k, v] of Object.entries(r.split)) all[k] = (all[k] || 0) + v;
        for (const [k, v] of Object.entries(r.count)) counts[k] = (counts[k] || 0) + v;
        if (process.env.SPLIT) console.log(`${''.padEnd(14)} damage: ${shares(r.split)}  ${perMin(r.count, r.time)}`);
        console.log(`${r.boss.padEnd(14)} wins ${r.wins}/${r.fights}  falls ${((r.fights - r.wins) / r.fights).toFixed(2)}  time ${(r.time / r.fights).toFixed(0)}s  win time ${r.wins ? (r.winTime / r.wins).toFixed(0) + 's' : '-'}  taken ${(r.taken / r.fights).toFixed(0)}  swift ${r.swift}  s/break ${r.breaks ? (r.time / r.breaks).toFixed(0) : '-'}` +
          (process.env.BY ? '  by ' + Object.entries(r.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / r.fights).toFixed(0)}`).join(', ') +
            '  last blow ' + Object.entries(r.fell).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') +
            (r.fellAt.length ? '  fell at ' + r.fellAt.sort((a, b) => a - b).map(t => t + 's').join(' ') : '') : ''));
      }
      console.log(`TOTAL          wins ${w}/${n}  falls ${((n - w) / n).toFixed(2)}  win time ${ws ? (wt / ws).toFixed(0) + 's' : '-'}  damage: ${shares(all)}  ${perMin(counts, rows.reduce((t, r) => t + r.time, 0))}`);
    } else {
      rows.sort((a, b) => a.run - b.run);
      if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP, JSON.stringify(rows));   // each run's fights, to study offline
      for (const r of rows) console.log(`run ${r.run}  reached fight ${r.reached}  (x${r.pace.toFixed(2)})  fell to ${r.fell || '-'}`);
      const reached = rows.map(r => r.reached).sort((a, b) => a - b);
      console.log(`reached: median ${reached[Math.floor(reached.length / 2)]}  mean ${(reached.reduce((a, b) => a + b, 0) / reached.length).toFixed(1)}  range ${reached[0]}-${reached[reached.length - 1]}  ` +
        `share past 10 ${(reached.filter(n => n > 10).length / reached.length).toFixed(2)}, 15 ${(reached.filter(n => n > 15).length / reached.length).toFixed(2)}, 20 ${(reached.filter(n => n > 20).length / reached.length).toFixed(2)}`);
      // PLAN.md item 11's stages: each one's fights, falls, win time, swift kills and seconds between Finishing Blows.
      const all = rows.flatMap(r => r.fights);
      for (const [from, to] of [[1, 4], [5, 10], [11, 15], [16, 20], [21, 99]]) {
        const f = all.filter(x => x.number >= from && x.number <= to), won = f.filter(x => x.win);
        if (!f.length) continue;
        const t = f.reduce((n, x) => n + x.time, 0), b = f.reduce((n, x) => n + x.breaks, 0);
        console.log(`fights ${String(from).padStart(2)}-${String(to).padEnd(2)}  ${String(f.length).padStart(3)} fought  falls ${((f.length - won.length) / f.length).toFixed(2)}  win time ${won.length ? (won.reduce((n, x) => n + x.time, 0) / won.length).toFixed(0) + 's' : '-'}` +
          `  par ${(f.reduce((n, x) => n + x.par, 0) / f.length).toFixed(0)}s  swift ${won.length ? (won.filter(x => x.time <= x.par).length / won.length).toFixed(2) : '-'}  s/break ${b ? (t / b).toFixed(0) : '-'}`);
      }
    }
  });
}

// A recorded run (replay mode): each fight's setting as he fought it, and what he did in it.
function readRun(file) {
  const lines = require('fs').readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const starts = lines.filter(l => l.k === 'start'), out = [];
  const me = starts[0].roster.find(p => !p.bot).id, picks = lines.filter(l => l.k === 'mark' && l.type === 'pick' && l.player === me);
  starts.forEach((s, n) => {
    const end = n + 1 < starts.length ? starts[n + 1].t : Infinity, g = s.session.gauntlet;
    const won = lines.find(l => l.k === 'mark' && l.type === 'won' && l.t >= s.t && l.t < end);
    const mine = { deflects: 0, counters: 0, finishers: 0, hits: 0 };
    let last = s.t, fought = 0;
    for (const l of lines) {
      if (l.k !== 'f' || l.t < s.t || l.t >= end) continue;
      last = l.t; if (l.m.frame.fought !== undefined) fought = l.m.frame.fought;
      for (const e of l.m.frame.events || []) {
        if (e.player !== me) continue;
        if (e.type === 'parry') mine.deflects++;
        else if (e.type === 'finisher') mine.finishers++;
        else if (e.type === 'strike' && e.strike && !e.blocked && /^duel\//.test(e.enemy || '')) { mine.hits++; if (e.strike.riposte) mine.counters++; }   // on the fight's bosses, as the bot's
      }
    }
    out.push({ won: g.fight, boss: g.boss, partners: g.partners || [], mods: g.modifiers || [], pace: s.session.pace, blows: s.session.blows,
      health: s.session.health || null, kit: picks.filter(p => p.t < (won ? won.t : end)).map(p => p.ability),
      time: won ? fought : null, lasted: last - s.t, mine });
  });
  return out;
}
function printReplay(fights, rows) {
  const perMin = (c, t) => ['deflects', 'counters', 'finishers', 'hits'].map(k => `${k} ${(c[k] / (t / 60)).toFixed(1)}`).join('  ');
  console.log(`# a recorded run, ${fights.length} fights, ${count} bot fights each, ${skill === 1 ? 'the default bot' : 'SKILLED'}${process.env.BOT ? ' BOT ' + process.env.BOT : ''}${process.env.BOTCFG ? ' BOTCFG ' + process.env.BOTCFG : ''}`);
  const his = { deflects: 0, counters: 0, finishers: 0, hits: 0 }, bot = { deflects: 0, counters: 0, finishers: 0, hits: 0 };
  let hisT = 0, botT = 0, ratios = [];
  const byBoss = {};
  fights.forEach((g, i) => {
    const mine = rows.filter(r => r.i === i), wins = mine.filter(r => r.result === 'win');
    const bt = wins.length ? wins.reduce((n, r) => n + r.time, 0) / wins.length : null;
    const name = [g.boss, ...g.partners].join('+');
    console.log(`fight ${String(g.won + 1).padStart(2)} ${name.padEnd(22)} him ${g.time === null ? 'lost ' : (g.time.toFixed(0) + 's').padStart(5)}  bot ${bt === null ? '  -  ' : (bt.toFixed(0) + 's').padStart(5)} (${wins.length}/${mine.length} won)` +
      (bt !== null && g.time !== null ? `  bot/him ${(bt / g.time).toFixed(2)}` : ''));
    if (g.time === null) return;
    hisT += g.time; for (const k in his) his[k] += g.mine[k];
    // Its wins only, as his.
    for (const r of wins) { botT += r.time; bot.deflects += r.count.deflects; bot.counters += r.count.counters; bot.hits += r.count.hits; bot.finishers += r.breaks; }
    if (bt !== null) { ratios.push(bt / g.time); (byBoss[name] = byBoss[name] || []).push([g.time, bt]); }
  });
  ratios.sort((a, b) => a - b);
  const within = ratios.filter(r => r >= 0.8 && r <= 1.2).length;
  console.log(`him  ${perMin(his, hisT)} a minute, fights won ${(hisT / fights.filter(g => g.time !== null).length).toFixed(0)}s on average`);
  console.log(`bot  ${botT ? perMin(bot, botT) : '-'} a minute (its wins)`);
  const each = Object.entries(byBoss).map(([k, v]) => { const h = v.reduce((n, x) => n + x[0], 0), b = v.reduce((n, x) => n + x[1], 0); return [k, b / h]; });
  console.log('by boss, bot/him: ' + each.map(([k, r]) => `${k} ${r.toFixed(2)}`).join(', '));
  console.log(`bosses within 20%: ${each.filter(([, r]) => r >= 0.8 && r <= 1.2).length} of ${each.length}`);
  if (!ratios.length) { console.log('bot/him time: no fight won by both'); return; }
  console.log(`bot/him time: median ${ratios[Math.floor(ratios.length / 2)].toFixed(2)}, mean ${(ratios.reduce((a, b) => a + b, 0) / ratios.length).toFixed(2)}, within 20%: ${within} of ${ratios.length}`);
}
