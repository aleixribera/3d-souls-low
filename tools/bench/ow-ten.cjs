'use strict';
// The first ten minutes of a new game, played by the new-player bot (src/ow/sim/bot.ts NewPlayer), headless and seeded.
//   node tools/bench/ow-ten.cjs [--seeds 3] [--minutes 10] [--skill 0.6 (runs at it, 0.15 below and 0.15 above)] [--out .scratch/ow-ten.json] [--trace]
// For each seed, a fresh world from the start island, the bot following the HUD's objective line as a first-time
// player would. Numbers (finish-line.md row 1 and others):
//   firstFight   seconds until the first blow lands either way
//   quietMost    the longest stretch with nothing happening to the player: no blow, kill, chest, island found,
//                landing, level, loot or captain (sailing with nothing on the water counts as quiet)
//   stallMost    the longest stretch where the bot, out of a fight, got no closer to its objective (stuck)
//   deaths, captains met and beaten, islands landed, level reached, foes killed
//   timeline     what happened when (with --trace, every objective change too)
// Exits 1 when a seed misses the row-1 targets: first fight within 60 s, never 60 s quiet, no stall over 20 s.
const fs = require('node:fs'), path = require('node:path');
const { readData } = require('./ow-data.cjs');
const root = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const SEEDS = Number(opt('seeds', 3)), MINUTES = Number(opt('minutes', 10)), SKILL = Number(opt('skill', 0.6));
const TRACE = args.includes('--trace');
const TARGET = { firstFight: 60, quietMost: 60, stallMost: 20 };

(async () => {
  const t0 = Date.now();
  const { loadData } = await import('../../src/ow/sim/data.ts');
  const { World, PS, FS, OBJ } = await import('../../src/ow/sim/world.ts');
  const { NewPlayer } = await import('../../src/ow/sim/bot.ts');
  const d = loadData(readData());
  const OBJN = Object.fromEntries(Object.entries(OBJ).map(([k, v]) => [v, k.toLowerCase()]));
  const LIVELY = new Set(['hit', 'kill', 'hurt', 'chest', 'found', 'land', 'level', 'loot', 'captain', 'captainDown', 'recruited', 'perfect', 'deflect', 'board', 'ring', 'upgraded', 'mark']);
  const runs = [];
  for (let s = 0; s < SEEDS; s++) {
    const seed = 1 + s * 977;
    const skill = Math.round(Math.max(0.1, Math.min(1, SKILL + [0, -0.15, 0.15][s % 3])) * 100) / 100;   // three kinds of new player, not one
    const w = new World(d, { seed }), bot = new NewPlayer(11 + s * 31, skill);
    const r = { seed, skill, firstFight: null, quietMost: 0, quietAt: 0, stallMost: 0, stallAt: 0, stallWhat: '', deaths: 0, kills: 0, captains: 0, captainsBeaten: 0,
      chests: 0, landed: [], level: 0, xp: 0, timeline: [], hurt: 0, counters: 0, fightS: 0 };
    let lastLively = 0, stallFrom = 0, bestD = Infinity, objKey = '';
    const note = (t, what) => r.timeline.push(`${t.toFixed(0).padStart(4)}s ${what}`);
    const steps = MINUTES * 60 * 60;
    for (let i = 0; i < steps; i++) {
      w.tick(bot.think(w));
      const t = w.step / 60, p = w.p;
      for (const e of w.events) {
        if (LIVELY.has(e.type)) {
          if (t - lastLively > r.quietMost) { r.quietMost = +(t - lastLively).toFixed(1); r.quietAt = +lastLively.toFixed(0); }
          lastLively = t;
        }
        if ((e.type === 'hit' || e.type === 'hurt') && r.firstFight === null) { r.firstFight = +t.toFixed(1); note(t, 'first blow'); }
        if (e.type === 'died') { r.deaths++; note(t, `died on ${p.home}`); }
        if (e.type === 'kill') r.kills++;
        if (e.type === 'hurt') r.hurt++;
        if (e.type === 'hit' && e.kind === 'counter') r.counters++;
        if (e.type === 'chest') r.chests++;
        if (e.type === 'captain') { r.captains++; note(t, `captain ${e.name} (level ${e.level})`); }
        if (e.type === 'captainDown') { r.captainsBeaten++; note(t, `captain ${e.id} down`); }
        if (e.type === 'recruited') note(t, `recruited ${e.name}`);
        if (e.type === 'land') { r.landed.push(e.island); note(t, `landed on ${e.island}`); }
        if (e.type === 'board') note(t, 'aboard');
        if (e.type === 'level') { r.level = e.level; note(t, `level ${e.level}`); }
        if (e.type === 'storm') note(t, `storm: ring ${e.ring} needs ${e.need}`);
      }
      w.events.length = 0;
      // the stall: out of a fight, alive, ashore or afloat, no nearer the objective
      const o = w.objective(), key = `${o.kind}:${o.at}:${Math.round(o.x)}:${Math.round(o.z)}`;
      if (key !== objKey) { if (TRACE) note(t, `objective ${OBJN[o.kind]} ${o.at >= 0 ? d.islands[o.at].id : ''}`); objKey = key; bestD = Infinity; stallFrom = t; }
      const fighting = w.active.some(e => e.alive() && e.alert && Math.hypot(e.x - p.x, e.z - p.z) < 25);
      if (fighting) r.fightS += 1 / 60;
      const od = p.st === PS.SAIL && o.at >= 0 ? Math.hypot(d.islands[o.at].x - p.x, d.islands[o.at].z - p.z) : Math.hypot(o.x - p.x, o.z - p.z);
      if (fighting || p.st === PS.DEAD || o.kind === OBJ.NONE || od < bestD - 0.5) { if (od < bestD - 0.5) bestD = od; stallFrom = t; }
      else if (t - stallFrom > r.stallMost) {
        r.stallMost = +(t - stallFrom).toFixed(1); r.stallAt = +stallFrom.toFixed(0);
        const near = w.active.filter(e => e.alive() && Math.hypot(e.x - p.x, e.z - p.z) < 30).map(e => `${Object.keys(FS)[e.st]}${e.alert ? '!' : ''}`).join(' ');
        r.stallWhat = `${OBJN[o.kind]} ${od.toFixed(0)} m away on ${p.st === PS.SAIL ? 'the sea' : p.home}, player ${Object.keys(PS)[p.st]}; foes near: ${near || 'none'}`;
      }
    }
    const t = w.step / 60;
    if (t - lastLively > r.quietMost) { r.quietMost = +(t - lastLively).toFixed(1); r.quietAt = +lastLively.toFixed(0); }
    r.xp = Math.round(w.save.xp);
    r.met = { firstFight: r.firstFight !== null && r.firstFight <= TARGET.firstFight, quiet: r.quietMost <= TARGET.quietMost, stall: r.stallMost <= TARGET.stallMost };
    runs.push(r);
  }
  const out = { at: new Date().toISOString(), minutes: MINUTES, skill: SKILL, target: TARGET, seconds: Math.round((Date.now() - t0) / 1000), runs,
    met: runs.every(r => r.met.firstFight && r.met.quiet && r.met.stall) };
  const file = path.resolve(root, opt('out', '.scratch/ow-ten.json'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  console.log(`ow-ten: ${SEEDS} new players, ${MINUTES} min each, skill ${SKILL} ± 0.15 (${out.seconds}s)`);
  for (const r of runs) {
    console.log(`  seed ${r.seed} (skill ${r.skill}): first fight ${r.firstFight ?? 'never'} s, most quiet ${r.quietMost} s (from ${r.quietAt} s), most stuck ${r.stallMost} s (from ${r.stallAt} s${r.stallWhat ? ': ' + r.stallWhat : ''})`);
    console.log(`           fighting ${r.fightS.toFixed(0)} s: blows taken ${r.hurt} (${(r.hurt / Math.max(1, r.fightS) * 60).toFixed(1)}/min), counters ${r.counters} (${(r.counters / Math.max(1, r.fightS) * 60).toFixed(1)}/min)`);
    console.log(`           deaths ${r.deaths}, kills ${r.kills}, chests ${r.chests}, captains ${r.captainsBeaten}/${r.captains}, level ${r.level}, landed ${r.landed.join(' ') || 'nowhere'}`);
    if (TRACE || !(r.met.firstFight && r.met.quiet && r.met.stall)) for (const l of r.timeline) console.log('           ' + l);
  }
  console.log(`  row 1 numbers: ${out.met ? 'met' : 'NOT met'}`);
  process.exit(out.met ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
