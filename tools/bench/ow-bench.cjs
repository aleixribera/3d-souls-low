'use strict';
// The open world's headless bench (no GPU, under 2 minutes, seeded): the numbers goal 1 is judged on, in one JSON.
//   node tools/bench/ow-bench.cjs [--out file] [--save] [--quick]
// prints the numbers and their change against docs/open-world/ow-baseline.json; --save writes them as the new baseline
// (a commit that moves them says why). Exits 1 when a check fails.
// What it measures:
//   generation  ms to generate each island of the sea (median of 5), the islands and foes per km2 of the sea and of
//               land, and a synthetic 16 km sea of 60 islands from the same recipes (all of it generated, every foe a
//               record): total ms and records.
//   density     per island, the most and mean seconds of walking at a run between places worth stopping for, along
//               the generated paths. Check: the most is at most 60 s (the target is 30 to 60; under 30 is noted).
//   fights      the test bot (src/ow/sim/bot.ts) in a crowd fight (16 foes of Palmrest's kinds) and the captain fight
//               (the first generated captain of the Shallows' islands, at his camp), and the Ash Belt boss's (Blackspire's fort, with a
//               player of seven skill points), TRIALS seeds each: wins and fight time; a skilled
//               bot and a new player's (its counters and dodges right 85% and 50% of the time).
//   sim         ms per sim step with 300 active foes all fighting the bot (the worst case: a brawl of all of them),
//               mean, p95 and max over 900 steps. Check: the mean and p95 within the step budget.
const fs = require('node:fs'), path = require('node:path');
const { readData } = require('./ow-data.cjs');
const root = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const quick = args.includes('--quick');
const baselineFile = path.join(root, 'docs/open-world/ow-baseline.json');
const TRIALS = quick ? 2 : 6;
/** The step budget (ms): a quarter of a 60 Hz frame, so the Worker keeps up with room to spare on a slower laptop. */
const STEP_BUDGET = 4;
const SEA_KM = 16;

(async () => {
  const t0 = Date.now();
  const { loadData } = await import('../../src/ow/sim/data.ts');
  const { generateIsland, density } = await import('../../src/ow/sim/island.ts');
  const { World, PS, FS } = await import('../../src/ow/sim/world.ts');
  const { Bot } = await import('../../src/ow/sim/bot.ts');
  const files = readData();
  const tLoad = performance.now(), d = loadData(files), loadMs = performance.now() - tLoad;
  const out = { at: new Date().toISOString().slice(0, 10), loadMs: +loadMs.toFixed(2), generation: {}, density: {}, fights: {}, sim: {}, checks: {} };

  // ---- generation -----------------------------------------------------------------------------------------------------
  let landKm2 = 0, foes = 0;
  for (const def of d.islands) {
    const times = [];
    let I;
    for (let k = 0; k < 5; k++) { const t = performance.now(); I = generateIsland(d, def); times.push(performance.now() - t); }
    times.sort((a, b) => a - b);
    const area = I.placeholder ? 0 : Math.PI * I.radius * I.radius / 1e6;
    landKm2 += area; foes += I.foes.length;
    out.generation[def.id] = { ms: +times[2].toFixed(2), radius: Math.round(I.radius), foes: I.foes.length, pois: I.pois.length, props: I.props.length,
      modifiers: I.modifiers, foesPerLandKm2: area ? Math.round(I.foes.length / area) : 0 };
    if (!I.placeholder) {
      const g = density(I, d.tuning.player.run);
      out.density[def.id] = { maxGap: +g.maxGap.toFixed(1), meanGap: +g.meanGap.toFixed(1), legs: g.legs };
    }
  }
  out.generation.sea = { km2: SEA_KM * SEA_KM, islands: d.islands.length, islandsPerKm2: +(d.islands.length / SEA_KM ** 2).toFixed(3),
    foesPerKm2: +(foes / SEA_KM ** 2).toFixed(2), landKm2: +landKm2.toFixed(3) };
  {
    // the scale PLAN.md designs for: 60 islands on a jittered grid over the 16 km sea, every one generated
    const recipes = [...d.recipes.keys()].sort(), defs = [];
    for (let i = 0; i < 60; i++) {
      const gx = i % 8, gz = Math.floor(i / 8), s = 1000 + i * 7919;
      defs.push({ id: 'sea' + i, name: 'Sea ' + i, recipe: recipes[i % recipes.length], seed: s, x: (gx - 3.5) * 2000 + ((s * 13) % 600) - 300, z: (gz - 3.5) * 2000 + ((s * 29) % 600) - 300 });
    }
    const t = performance.now(); let recs = 0, worst = 0;
    for (const def of defs) { const a = performance.now(); recs += generateIsland(d, def).foes.length; worst = Math.max(worst, performance.now() - a); }
    out.generation.bigSea = { islands: defs.length, ms: Math.round(performance.now() - t), worstIslandMs: +worst.toFixed(2), records: recs };
  }

  // ---- fights ---------------------------------------------------------------------------------------------------------
  const fight = (setup, done, limit, skill = 0.85) => {
    const rows = [], moves = {};
    for (let k = 0; k < TRIALS; k++) {
      const w = new World(d, { seed: 77 + k * 131 }), bot = new Bot(5 + k * 17, skill);
      const foesOf = setup(w, k);
      let steps = 0, won = false;
      for (; steps < limit * 60; steps++) {
        w.tick(bot.think(w));
        // what the fight used: every move of Shadow of War's set should show up in a skilled fight
        for (const ev of w.events) {
          const k = ev.type === 'hit' ? ev.kind : ev.type === 'stun' ? (ev.outcome === 'reel' || ev.outcome === 'down' ? 'stun' : '') : ['perfect', 'deflect', 'fear', 'vault', 'enraged'].includes(ev.type) ? ev.type : '';
          if (k) moves[k] = (moves[k] || 0) + 1;
        }
        w.events.length = 0;
        if (w.p.st === PS.DEAD) break;
        if (done(w, foesOf)) { won = true; break; }
      }
      rows.push({ won, time: steps / 60, hp: Math.round(w.p.hp) });
    }
    const wins = rows.filter(r => r.won);
    return { trials: rows.length, wins: wins.length, winRate: +(wins.length / rows.length).toFixed(2),
      time: wins.length ? +(wins.reduce((s, r) => s + r.time, 0) / wins.length).toFixed(1) : null, hpLeft: wins.length ? Math.round(wins.reduce((s, r) => s + r.hp, 0) / wins.length) : 0,
      moves: Object.fromEntries(Object.keys(moves).sort().map(k => [k, +(moves[k] / rows.length).toFixed(1)])) };
  };
  const crowdOf = n => w => {
    // an open spot well away from the island's camps, so the fight is the 16 alone
    const I = w.island('palmrest'), spot = I.pois.filter(p => p.kind !== 'camp' && p.kind !== 'dock')
      .find(p => I.pois.every(c => c.kind !== 'camp' || Math.hypot(c.x - p.x, c.z - p.z) > w.d.tuning.world.activateAt * 0.4));
    w.teleport('palmrest', spot.x, spot.z);
    return w.spawnCrowd(n, 'palmrest', 3);
  }, crowdDone = (w, list) => list.every(e => !e.live || e.st === FS.DEAD || (e.st === FS.FLEE && !(e.scared > 0)) || !e.alert);
  const fortFight = (island, kit, warded = false) => w => {
    if (kit) { w.save.xp = 1e4; for (const n of kit) w.learn(n); w.p.hp = w.p.maxHp; }
    // an overlord is fought after his warchiefs (the siege): a player who has come that far has beaten them
    if (!warded) for (const g of w.d.rings) for (let n = 0; n < (g.warchiefs || 0); n++) w.ws.captains[`${g.id}-wc${n}`] = { meetings: 1, last: 'lost', scars: 1, wins: 0, losses: 1, level: 1 };
    const I = w.island(island), fort = I.pois.find(p => p.kind === 'fort');
    w.teleport(island, fort.x + Math.sin(I.fort.gate) * 9, fort.z + Math.cos(I.fort.gate) * 9);   // in the yard, by the gate
    for (let i = 0; i < 20; i++) w.tick({ mx: 0, mz: 0, press: 0, hold: 0 });
    const cap = w.active.filter(e => e.captain && (!kit || e.captain.id === I.captain));   // the boss fight ends when the boss falls
    if (!cap.length) throw new Error('the captain did not wake at the fort');
    return cap;
  };
  // a captain of the rank and file (not a ring's boss: those are fought below): the first generated captain of the
  // Shallows' islands, at his camp
  // a different generated captain each trial (whatever the library drew: strength, weakness, level), his camp around him
  const captainSetup = (w, k) => {
    const bosses = new Set(w.d.rings.map(g => g.boss)), all = [];
    for (const id of ['palmrest', 'thornkey', 'grimhold']) for (const r of w.island(id).foes) if (r.captain && !bosses.has(r.captain) && r.camp >= 0) all.push([id, r]);
    if (!all.length) throw new Error('no rank-and-file captain on the Shallows islands');
    const [id, r] = all[k % all.length];
    w.teleport(id, r.x + 9, r.z);
    for (let i = 0; i < 20; i++) w.tick({ mx: 0, mz: 0, press: 0, hold: 0 });
    const cap = w.active.filter(e => e.captain && e.captain.id === r.captain);
    if (!cap.length) throw new Error(`captain ${r.captain} did not wake`);
    return cap;
  }, captainDone = (w, list) => list.length > 0 && list.every(e => e.st === FS.DEAD);
  // the skilled bot (85% of counters and dodges right) and a new player's (50%)
  out.fights.crowd = fight(crowdOf(16), crowdDone, 300);
  out.fights.horde = fight(crowdOf(40), crowdDone, 400);
  out.fights.captain = fight(captainSetup, captainDone, 300);
  out.fights.crowdNovice = fight(crowdOf(16), crowdDone, 300, 0.5);
  out.fights.captainNovice = fight(captainSetup, captainDone, 300, 0.5);
  // the Ash Belt's boss (goal 4), against a player who has come that far: seven skill points spent
  const bossKit = ['brutal-counter', 'quick-execution', 'long-flurry', 'iron-will', 'second-wind', 'might-surge'];
  out.fights.boss = fight(fortFight('blackspire', bossKit), captainDone, 400);
  out.fights.bossNovice = fight(fortFight('blackspire', bossKit), captainDone, 400, 0.5);
  // every ring's boss (the overlord drawn from the library, boss.ts) in his fortress, against a player of that ring:
  // the Shallows' with three skills, the Deep's with ten, the Stormcrown's with thirteen
  const ringKits = { shallows: ['brutal-counter', 'iron-will', 'might-surge'], deep: [...bossKit, 'heavy-hand', 'swift-finisher', 'dread', 'wide-blast'],
    stormcrown: [...bossKit, 'heavy-hand', 'swift-finisher', 'dread', 'wide-blast', 'light-feet', 'long-vault', 'sea-legs'] };
  const keyOf = { shallows: 'bossShallows', deep: 'bossDeep', stormcrown: 'bossStorm' };
  // a warchief of the Ash Belt in his fort with his bodyguards, and its overlord still warded by all his warchiefs
  { const home = d.islands.find(i => i.captain === 'ashbelt-wc0'); if (home) out.fights.warchief = fight(fortFight(home.id, bossKit), captainDone, 400); }
  out.fights.siegeWarded = fight(fortFight('blackspire', bossKit, true), captainDone, 400);
  for (const [ring, kit] of Object.entries(ringKits)) {
    const g = d.rings.find(r => r.id === ring), home = g && d.islands.find(i => i.captain === g.boss);
    if (home) out.fights[keyOf[ring]] = fight(fortFight(home.id, kit), captainDone, 400);
  }

  // ---- sim cost ------------------------------------------------------------------------------------------------------
  {
    const w = new World(d, { seed: 9 }), bot = new Bot(9);
    const I = w.island('palmrest');
    w.teleport('palmrest', I.x, I.z);
    w.p.maxHp = w.p.hp = 1e9;   // the bot must live through the whole measure
    const spawned = w.spawnCrowd(300, 'palmrest', 11, 8);
    for (let i = 0; i < 120; i++) { w.tick(bot.think(w)); w.events.length = 0; }   // warm up (JIT)
    const ms = [];
    const buf = new Float32Array(w.bufferSize());
    for (let i = 0; i < 900; i++) {
      const t = performance.now();
      w.tick(bot.think(w)); w.snapshot(buf);
      ms.push(performance.now() - t);
      w.events.length = 0;
    }
    ms.sort((a, b) => a - b);
    const mean = ms.reduce((s, x) => s + x, 0) / ms.length;
    out.sim = { foes: spawned.length, active: w.active.length, alive: w.active.filter(e => e.alive()).length, meanMs: +mean.toFixed(3), p95Ms: +ms[Math.floor(ms.length * 0.95)].toFixed(3),
      maxMs: +ms[ms.length - 1].toFixed(3), budgetMs: STEP_BUDGET };
  }

  // ---- checks --------------------------------------------------------------------------------------------------------
  out.checks.sim300 = out.sim.foes >= 300 && out.sim.meanMs <= STEP_BUDGET && out.sim.p95Ms <= STEP_BUDGET;
  out.checks.density = Object.values(out.density).every(g => g.maxGap <= 60);
  out.checks.densityNotes = Object.entries(out.density).filter(([, g]) => g.maxGap < 30).map(([id, g]) => `${id}: denser than the target (${g.maxGap} s)`);
  out.checks.fights = out.fights.crowd.wins > 0 && out.fights.captain.wins > 0 && out.fights.boss.wins > 0;
  // combat parity (goal 2): a skilled crowd fight uses every move at least once on average
  const PARITY = ['strike', 'counter', 'perfect', 'vault', 'stun', 'flurry', 'execute', 'ground', 'blast', 'fear'];
  out.checks.parityMissing = PARITY.filter(k => !((out.fights.crowd.moves[k] || 0) + (out.fights.horde.moves[k] || 0) >= 1));
  out.checks.parity = !out.checks.parityMissing.length;
  out.seconds = Math.round((Date.now() - t0) / 1000);

  const file = path.resolve(root, opt('out', '.scratch/ow-bench.json'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  if (args.includes('--save')) fs.writeFileSync(baselineFile, JSON.stringify(out, null, 2) + '\n');
  const base = fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')) : null;
  const vs = (a, b) => b === undefined || b === null ? '' : ` (was ${b})`;
  console.log(`ow-bench (${out.seconds}s)`);
  for (const [id, g] of Object.entries(out.generation)) if (g.ms !== undefined && id !== 'bigSea') console.log(`  generate ${id.padEnd(10)} ${String(g.ms).padStart(6)} ms${vs(g.ms, base?.generation?.[id]?.ms)}  r ${g.radius} m, ${g.foes} foes, ${g.pois} places, ${(g.modifiers || []).join(', ') || 'no modifiers'}`);
  console.log(`  sea: ${out.generation.sea.islandsPerKm2} islands/km2, ${out.generation.sea.foesPerKm2} foes/km2; big sea: ${out.generation.bigSea.islands} islands in ${out.generation.bigSea.ms} ms${vs(0, base?.generation?.bigSea?.ms)}, ${out.generation.bigSea.records} records`);
  for (const [id, g] of Object.entries(out.density)) console.log(`  density  ${id.padEnd(10)} most ${g.maxGap} s${vs(0, base?.density?.[id]?.maxGap)}, mean ${g.meanGap} s over ${g.legs} legs`);
  for (const [id, f] of Object.entries(out.fights)) console.log(`  fight    ${id.padEnd(10)} wins ${f.wins}/${f.trials}${vs(0, base?.fights?.[id] && base.fights[id].wins + '/' + base.fights[id].trials)}, time ${f.time} s${vs(0, base?.fights?.[id]?.time)}, hp left ${f.hpLeft}; ${Object.entries(f.moves).map(([k, v]) => k + ' ' + v).join(', ')}`);
  console.log(`  sim      ${out.sim.foes} foes: mean ${out.sim.meanMs} ms${vs(0, base?.sim?.meanMs)}, p95 ${out.sim.p95Ms} ms, max ${out.sim.maxMs} ms (budget ${STEP_BUDGET} ms)`);
  console.log(`  checks   sim300 ${out.checks.sim300 ? 'ok' : 'FAIL'}, density ${out.checks.density ? 'ok' : 'FAIL'}, fights ${out.checks.fights ? 'ok' : 'FAIL'}, parity ${out.checks.parity ? 'ok' : 'missing ' + out.checks.parityMissing.join(' ')}${out.checks.densityNotes.length ? '; ' + out.checks.densityNotes.join('; ') : ''}`);
  process.exit(out.checks.sim300 && out.checks.density && out.checks.fights && out.checks.parity ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
