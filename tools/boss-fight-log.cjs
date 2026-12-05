'use strict';
// What a boss does in a fight, move by move (pass 346, Captain Brann's fight at the slower pace): the test bot (a friend
// new to the genre; SKILLED=1 the skilled one) fights him alone in the arena, as strong as his Story zone makes him
// (LEVEL=corvel: levelMight of the zone he stands in, the run's flasks), and the log answers "does he ever feel dumb or
// unfair?":
//   node tools/boss-fight-log.cjs [bossId=pillagerCaptain] [fights=8]
// Per attack: how often he starts it, how often it lands, the share of a full bar a landing takes, how often it lands on
// a drink or through a deflect press. Per fight: the longest stretch he stands in reach without swinging (idle), the
// longest run of one attack, the time he spends reeling (stagger, parried, hurt) and its longest chain, the shortest gap
// between his attack starts, drinks and drinks cut short by a blow, fire's share of the damage, wins and time.
// Exits 1 when a check fails: a drink can never finish (every drink cut short), a single landing over a third of a bar,
// or one attack started 4 times in a row.
const { createSimulation } = require('../server/headless.cjs');
try { require('os').setPriority(0, require('os').constants.priority.PRIORITY_LOW); } catch (e) { /* as is */ }
const BOSS = process.argv[2] || 'pillagerCaptain', N = Number(process.argv[3] || 8), LEVEL = process.env.LEVEL || 'corvel', LIMIT = 400;
const G = (sim, n) => sim.inspect().Game.update.constructor('return ' + n)();
const REEL = new Set(['stagger', 'parried', 'hurt']), SWING = new Set(['windup', 'active', 'recover']);
const per = {}, fights = [];
const row = id => per[id] || (per[id] = { starts: 0, landed: 0, hits: 0, dmg: 0, onDrink: 0, throughDeflect: 0, top: 0 });

function one(seed) {
  const sim = createSimulation({ seed, maxBots: 1 });
  if (process.env.SKILLED) require('./skilled-bot.cjs').skilled(n => G(sim, n));
  if (process.env.DEFS) for (const [id, set] of Object.entries(JSON.parse(process.env.DEFS))) Object.assign(G(sim, 'ENEMY_BY_ID')[id], set);
  sim.addBot(); sim.start('arena', BOSS); sim.setPlayers([]);
  const { Game, players } = sim.inspect(), body = players[0], events = G(sim, 'events'), CONFIG = G(sim, 'CONFIG');
  delete body.botId;
  const L = G(sim, 'ALL_LEVELS').find(l => l.id === LEVEL), zone = L && (L.gated || []).find(z => (z.enemies || []).some(m => m.enemy === BOSS));
  const it = body.inventory.flask; it.max = it.count = CONFIG.storyRun.flasks;
  if (zone) for (const e of Game.enemies) e.setMight(G(sim, 'levelMight')(L, e, zone.might || {}));
  const boss = Game.enemies[0], full = body.maxHp;
  const f = { result: 'loss', time: 0, chip: 0, idleMax: 0, idleSum: 0, runMax: 1, runId: '', reel: 0, reelMax: 0, gapMin: 99, drinks: 0, drinksCut: 0, fire: 0, hit: 0, attacks: 0 };
  let t = 0, chip = false, landedNo = -1, idle = 0, reelRun = 0, lastStart = -99, last = '', run = 0, pending = null, drinking = false, drinkHit = false, deflectAt = -99;
  events.on('deflectPress', d => { if (d.player === body) deflectAt = t; });
  events.on('attackStart', d => {
    if (d.enemy !== boss) return;
    const id = d.attack.id; row(id).starts++; f.attacks++;
    f.gapMin = Math.min(f.gapMin, t - lastStart); lastStart = t;
    run = id === last ? run + 1 : 1; last = id; if (run > f.runMax) { f.runMax = run; f.runId = id; }
  });
  events.on('strike', d => {
    if (d.attacker !== boss || d.target !== body) return;
    if (d.blocked) { chip = true; return; }   // a guarded blow's chip: its own bucket
    // the hit has already knocked the body out of its drink: whether it was drinking is the last step's state
    pending = { id: boss.attack ? boss.attack.id : '?', no: boss.attackNo, drink: drinking, deflect: t - deflectAt < 0.4 };
  });
  let hp = body.hp;
  for (; t < LIMIT; t += 1 / 60) {
    sim.setPlayers([]); sim.tick(1 / 60);
    if (pending) {   // the hit's damage is applied in the step it lands
      const r = row(pending.id), loss = Math.max(0, hp - body.hp) / full;
      r.hits++; if (pending.no !== landedNo) { r.landed++; landedNo = pending.no; }   // landed: attacks that hit at least once
      r.dmg += loss; r.top = Math.max(r.top, loss); f.hit += loss;
      if (pending.drink) { r.onDrink++; drinkHit = true; }
      if (pending.deflect) r.throughDeflect++;
      hp = body.hp; pending = null;
    }
    if (body.hp < hp) f[chip ? 'chip' : 'fire'] += (hp - body.hp) / full;
    chip = false;
    hp = body.hp;
    const isDrinking = body.state === 'useItem';
    if (isDrinking && !drinking) { f.drinks++; drinkHit = false; }
    if (!isDrinking && drinking && drinkHit) f.drinksCut++;
    drinking = isDrinking;
    const dist = Math.hypot(boss.x - body.x, boss.z - body.z);
    if (boss.state === 'chase' && dist < 5 && body.alive()) { idle += 1 / 60; f.idleMax = Math.max(f.idleMax, idle); f.idleSum += 1 / 60; } else idle = 0;
    if (REEL.has(boss.state)) { f.reel += 1 / 60; reelRun += 1 / 60; f.reelMax = Math.max(f.reelMax, reelRun); } else if (SWING.has(boss.state) || boss.state === 'chase') reelRun = 0;
    if (!boss.alive()) { f.result = 'win'; break; }
    if (sim.botsDown()) { f.result = 'fell'; break; }
  }
  f.time = t; return f;
}

for (let k = 0; k < N; k++) fights.push(one(Number(process.env.SEED || 4600) + k));
const fails = [], pct = v => (v * 100).toFixed(0) + '%';
console.log(`${BOSS} x${N} (${process.env.SKILLED ? 'skilled' : 'new'} player, ${LEVEL}'s might)`);
console.log('attack                   starts  landed   per hit  top   on drink  thru deflect   (landed: attacks with a hit in; per hit: a bar share)');
for (const [id, r] of Object.entries(per).sort((a, b) => b[1].starts - a[1].starts)) {
  console.log(`${id.padEnd(24)} ${String(r.starts).padStart(5)}  ${String(r.landed).padStart(4)} ${pct(r.landed / Math.max(1, r.starts)).padStart(4)}  ${pct(r.dmg / Math.max(1, r.hits)).padStart(5)}  ${pct(r.top).padStart(4)}  ${String(r.onDrink).padStart(5)}  ${String(r.throughDeflect).padStart(8)}`);
  if (r.top > 1 / 3 + 0.005) fails.push(`${id}: one landing took ${pct(r.top)}, over a third`);
}
const avg = k => fights.reduce((n, f) => n + f[k], 0) / N, max = k => Math.max(...fights.map(f => f[k]));
const wins = fights.filter(f => f.result === 'win').length, drinks = avg('drinks') * N, cut = avg('drinksCut') * N;
console.log(`wins ${wins}/${N}  time ${avg('time').toFixed(0)} s  attacks/min ${(avg('attacks') / avg('time') * 60).toFixed(1)}`);
console.log(`idle in reach: longest ${max('idleMax').toFixed(1)} s (mean longest ${avg('idleMax').toFixed(1)}), ${pct(avg('idleSum') / avg('time'))} of the fight`);
console.log(`one attack in a row: most ${max('runMax')} (${fights.find(f => f.runMax === max('runMax')).runId})`);
console.log(`reeling: ${pct(avg('reel') / avg('time'))} of the fight, longest chain ${max('reelMax').toFixed(1)} s`);
console.log(`shortest gap between his starts ${Math.min(...fights.map(f => f.gapMin)).toFixed(2)} s; drinks ${drinks} (${cut} cut short); fire ${pct(avg('fire') / Math.max(1e-9, avg('fire') + avg('hit') + avg('chip')))}, guarded chip ${pct(avg('chip') / Math.max(1e-9, avg('fire') + avg('hit') + avg('chip')))} of his damage`);
if (drinks && cut === drinks) fails.push('every drink was cut short');
if (max('runMax') >= 4) fails.push(`one attack ${max('runMax')} times in a row`);
for (const m of fails) console.log('FAIL ' + m);
process.exit(fails.length ? 1 : 0);
