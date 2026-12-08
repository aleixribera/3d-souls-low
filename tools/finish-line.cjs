'use strict';
// The finish line (docs/open-world/finish-line.md): runs every automated check and prints each row's state with its
// evidence. A row is Met only by its checks; a row that needs the fresh reviewer is Met only when the last two reviews
// in docs/open-world/reviews/ both grade it Met.
//   node tools/finish-line.cjs [--level 1] [--page] [--json out.json]
// Cheap by default (seconds): the headless benches and the Open World tests; the page runs are read from their last
// reports in .scratch. --page also runs them (a 3-minute page run and a 90-second phone run, about 5 minutes of a
// browser at full CPU): at most once per release, in the cloud container only (AGENTS.md, Bench budget).
// Needs `npm run build` for the page runs. Exits 0 only when every row of the level is Met.
// It also picks the next pass ("## Next pass"): while a foundation row (beating the bar, feel, look, camera) is not Met,
// breadth is frozen and the pass takes a foundation row (docs/open-world/PLAN.md, "Quality before breadth").
const fs = require('node:fs'), path = require('node:path'), { execFileSync, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const FAST = !args.includes('--page'), LEVEL = Number(opt('level', 1));
const S = p => path.join(root, '.scratch', p);
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const run = (cmd, a, timeout = 900000) => { const r = spawnSync(cmd, a, { cwd: root, encoding: 'utf8', timeout, env: process.env }); return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') }; };
const version = require(path.join(root, 'package.json')).version;

// The level's targets: level 1 is finish-line.md's; each later level tightens them (its reasons are in that file).
const LEVELS = {
  1: { firstFight: 60, quiet: 60, stall: 20, bossTime: [45, 90], noviceCrowd: 0.5, noviceCaptain: 0.01, islands: 50, rings: 4, density: 60, camHidden: 0.02, camHiddenS: 1, camJump: 3, loadMs: 3000 },
};
const L = LEVELS[LEVEL];
if (!L) { console.error(`no level ${LEVEL} yet: write it in finish-line.md and here`); process.exit(2); }

(async () => {
  // ---- the measures ----------------------------------------------------------------------------------------------------
  console.error('finish-line: measuring (ow-ten, ow-bench, the Node tests' + (FAST ? '' : ', the page and phone runs') + ')');
  run('node', ['tools/bench/ow-ten.cjs', '--seeds', '3']);
  const ten = readJson(S('ow-ten.json'));
  run('node', ['tools/bench/ow-bench.cjs']);
  const bench = readJson(S('ow-bench.json'));
  const tests = run('node', ['tests/run-all.cjs', 'ow-data', 'ow-sim', 'ow-coop', 'ow-nemesis', 'ow-bosses', 'input-binds', 'music-one-song']);
  const testOk = name => new RegExp(`(^|\\n)\\s*(ok|PASS)\\s+${name}\\b`).test(tests.out) || (tests.ok && tests.out.includes(name));
  if (!FAST) {
    run('node', ['tools/bench/ow-ten-page.cjs', '--minutes', '3'], 900000);
    run('node', ['tools/bench/ow-ten-page.cjs', '--minutes', '1.5', '--phone'], 600000);
  }
  const page = readJson(S('ow-ten-page/report.json')), phone = readJson(S('ow-ten-phone/report.json'));
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { readData } = require('./bench/ow-data.cjs');
  const d = loadData(readData());

  // ---- the reviewer's grades: the last two reviews -----------------------------------------------------------------------
  const revDir = path.join(root, 'docs/open-world/reviews');
  const reviews = fs.existsSync(revDir) ? fs.readdirSync(revDir).filter(f => f.endsWith('.md')).sort().slice(-2) : [];
  const grades = reviews.map(f => {
    const g = {};
    for (const line of fs.readFileSync(path.join(revDir, f), 'utf8').split('\n')) {
      const m = line.match(/^\|\s*(\d+)\s*\|[^|]*\|\s*\**(Met|Close|Fails)\**\s*\|/);
      if (m) g[+m[1]] = m[2];
    }
    return { file: f, g };
  });
  const reviewer = row => {
    if (grades.length < 2) return { met: false, why: `reviewer: ${grades.length} of 2 reviews` };
    const gs = grades.map(r => r.g[row] || 'not graded');
    return { met: gs.every(x => x === 'Met'), why: `reviewer: ${gs.join(', ')} (${grades.map(r => r.file.replace('.md', '')).join(', ')})` };
  };

  // ---- the rows ------------------------------------------------------------------------------------------------------
  const rows = [];
  const row = (n, name, parts) => {
    // parts: [{ met, why }]; a missing check is not met
    const met = parts.length > 0 && parts.every(p => p.met), some = parts.some(p => p.met);
    rows.push({ n, name, state: met ? 'Met' : some ? 'Partly' : 'Not met', evidence: parts.map(p => (p.met ? 'ok ' : 'NO ') + p.why) });
  };
  const F = bench?.fights || {};
  const fightRate = k => F[k] ? F[k].wins / F[k].trials : 0;
  const tenWorst = ten ? { first: Math.max(...ten.runs.map(r => r.firstFight ?? 1e9)), quiet: Math.max(...ten.runs.map(r => r.quietMost)), stall: Math.max(...ten.runs.map(r => r.stallMost)), deaths: ten.runs.reduce((s, r) => s + r.deaths, 0) } : null;

  row(1, 'The first ten minutes', [
    tenWorst ? { met: tenWorst.first <= L.firstFight, why: `first fight by ${tenWorst.first} s (at most ${L.firstFight})` } : { met: false, why: 'ow-ten did not run' },
    tenWorst ? { met: tenWorst.quiet <= L.quiet, why: `most quiet ${tenWorst.quiet} s (at most ${L.quiet})` } : { met: false, why: '' },
    tenWorst ? { met: tenWorst.stall <= L.stall, why: `most stuck ${tenWorst.stall} s (at most ${L.stall}); ${tenWorst.deaths} deaths in ${ten.runs.length} runs` } : { met: false, why: '' },
    page ? { met: page.errors.length === 0, why: `console errors on the page: ${page.errors.length}` } : { met: false, why: 'no page run' },
    reviewer(1),
  ]);
  row(2, 'Combat kit on every device', [
    bench ? { met: bench.checks.parity, why: `ow-bench parity ${bench.checks.parity ? 'ok' : 'missing ' + bench.checks.parityMissing.join(' ')}` } : { met: false, why: 'no bench' },
    fs.existsSync(path.join(root, 'tests/ow-input.cjs')) ? { met: testOk('ow-input'), why: 'ow-input: every move on keyboard alone, keyboard and mouse, controller, touch' } : { met: false, why: 'no per-device input test (tests/ow-input.cjs)' },
  ]);
  row(3, 'Fair but challenging', [
    { met: !!bench && fightRate('crowd') === 1 && fightRate('horde') === 1 && fightRate('captain') === 1, why: `skilled bot: crowd ${F.crowd?.wins}/${F.crowd?.trials}, horde ${F.horde?.wins}/${F.horde?.trials}, captain ${F.captain?.wins}/${F.captain?.trials}` },
    { met: fightRate('crowdNovice') >= L.noviceCrowd && fightRate('captainNovice') >= L.noviceCaptain, why: `new player: crowd ${F.crowdNovice?.wins}/${F.crowdNovice?.trials}, captain ${F.captainNovice?.wins}/${F.captainNovice?.trials}` },
    (() => { const bs = Object.entries(F).filter(([k]) => /^boss/.test(k) && !/Novice/.test(k)); return { met: bs.length > 0 && bs.every(([, f]) => f.time >= L.bossTime[0] && f.time <= L.bossTime[1]), why: `boss fights ${bs.map(([k, f]) => `${k} ${f.time} s`).join(', ') || 'none'} (${L.bossTime.join(' to ')} s)` }; })(),
    (() => { const unsigned = []; for (const [id, m] of d.movesets) for (const a of m.attacks) if (a.projectile ? false : a.unsigned) unsigned.push(`${id}/${a.id}`); return { met: unsigned.length === 0, why: unsigned.length ? `unsigned attacks: ${unsigned.join(' ')}` : 'every attack shows a blue or red sign (data)' }; })(),
  ]);
  row(4, 'Combat feel and look', [reviewer(4)]);
  row(5, 'Foes', [{ met: testOk('ow-sim'), why: 'ow-sim' }, reviewer(5)]);
  row(6, 'Nemesis and crew', [
    { met: testOk('ow-nemesis'), why: 'ow-nemesis: a killer rises to captain, a camp-mate succeeds a fallen captain, a recruit holds a beaten island, the bounty sends hunters and rival crews, the crew works the sails' },
    reviewer(6),
  ]);
  const ringBosses = d.rings.filter(g => g.boss).length;
  row(7, 'The sea', [
    { met: d.rings.length >= L.rings && ringBosses >= L.rings, why: `${d.rings.length} rings, ${ringBosses} with a boss (${L.rings} each)` },
    { met: d.islands.length >= L.islands, why: `${d.islands.length} islands (${L.islands}+)` },
    { met: !!d.tuning.world.longTail, why: d.tuning.world.longTail ? 'the long tail past the last ring' : 'no long tail' },
  ]);
  // a ring boss is a draw from the library (PLAN, "Shadow of War parity"): an overlord made from a seed and a recipe,
  // never a hand-written captain with attacks of his own
  const drawn = g => g.boss && (g.overlord || d.captains.get(g.boss)?.drawn);
  row(8, 'Bosses', [
    { met: ringBosses >= L.rings && d.rings.every(g => !g.boss || drawn(g)), why: `ring bosses drawn from the library as overlords: ${d.rings.filter(drawn).length}/${L.rings}` },
    reviewer(8),
  ]);
  row(9, 'Not empty', [bench ? { met: Object.values(bench.density).every(g => g.maxGap <= L.density) && Object.keys(bench.density).length >= d.islands.filter(i => !i.placeholder).length,
    why: `every island: most ${Math.max(...Object.values(bench.density).map(g => g.maxGap))} s between places (${L.density}), ${Object.keys(bench.density).length} islands checked` } : { met: false, why: 'no bench' },
    tenWorst ? { met: tenWorst.quiet <= L.quiet, why: `walked: most quiet ${tenWorst.quiet} s` } : { met: false, why: '' }]);
  row(10, 'Progression', [{ met: testOk('ow-sim') && testOk('ow-data'), why: 'ow-sim + ow-data' }, reviewer(10)]);
  row(11, 'Look', [reviewer(11)]);
  row(12, 'Camera', [
    page ? { met: page.cam.blockedShare <= L.camHidden && page.cam.blockedMostS <= L.camHiddenS && page.cam.maxJumpM <= L.camJump,
      why: `player hidden ${(page.cam.blockedShare * 100).toFixed(1)}% of frames (longest ${page.cam.blockedMostS} s), biggest jump ${page.cam.maxJumpM} m` } : { met: false, why: 'no page run' },
    reviewer(12),
  ]);
  const songs = d.rings.filter(g => g.song).length, bossSongs = d.rings.filter(g => g.boss && d.captains.get(g.boss)?.song).length;
  row(13, 'Music and story', [
    { met: songs >= d.rings.length && bossSongs >= ringBosses && ringBosses > 0, why: `songs: ${songs}/${d.rings.length} rings, ${bossSongs}/${ringBosses} bosses` },
    { met: testOk('music-one-song'), why: 'music-one-song' },
    reviewer(13),
  ]);
  row(14, 'Co-op', [{ met: testOk('ow-coop') && testOk('ow-sim'), why: 'ow-coop + ow-sim' }]);
  const perf = readJson(path.join(root, 'docs/open-world/perf-latest.json'));
  row(15, 'Speed', [
    perf ? { met: perf.version === version && perf.pass, why: `laptop ${perf.version}: ${perf.summary}` } : { met: false, why: 'no laptop run for this version (docs/open-world/perf-latest.json)' },
    page ? { met: page.loadMs <= L.loadMs, why: `open world load ${page.loadMs} ms (${L.loadMs})` } : { met: false, why: 'no page run' },
  ]);
  row(16, 'Phone', [
    phone ? { met: phone.errors.length === 0 && (phone.events.hit || 0) > 0, why: `phone run: ${phone.errors.length} errors, ${phone.events.hit || 0} blows landed` } : { met: false, why: 'no phone run' },
    phone && phone.touch ? { met: !!phone.touch.ok, why: `touch: walked ${phone.touch.walkedM} m, turned ${phone.touch.turnedRad} rad, ${phone.touch.presses} presses, menu ${phone.touch.menu ? 'ok' : 'failed'}, buttons ${phone.touch.buttonsFit ? 'fit' : 'do not fit'}` } : { met: false, why: 'no touch drive in the phone run' },
    { met: (() => { try { const m = JSON.parse(fs.readFileSync(path.join(root, 'assets/app/open-world.webmanifest'), 'utf8')); return m.orientation === 'landscape' && /open-world\.html/.test(m.start_url) && /open-world\.webmanifest/.test(fs.readFileSync(path.join(root, 'open-world.html'), 'utf8')); } catch { return false; } })(), why: 'home-screen app: its manifest, landscape' },
    reviewer(16),
  ]);
  row(17, 'UI', [reviewer(17)]);
  let ci = null;
  try { ci = JSON.parse(execFileSync('gh', ['api', `repos/aleixribera/3d-souls-low/commits/main/check-runs?per_page=100`], { encoding: 'utf8' })).check_runs; } catch { /* offline */ }
  row(18, 'Health of the code', [ci ? { met: ci.length > 0 && ci.every(c => c.conclusion === 'success' || c.conclusion === 'skipped'), why: `main CI: ${ci.filter(c => c.conclusion === 'success').length}/${ci.length} green` } : { met: false, why: 'CI not reachable' }]);
  const log = fs.readFileSync(path.join(root, 'docs/open-world/playtest-log.md'), 'utf8').split('\n').filter(l => /^\|\s*\d{4}-/.test(l));
  const open = log.filter(l => /\|\s*Open\b[^|]*\|\s*$/.test(l));
  const steering = open.filter(l => !/\|\s*Open:\s*general/.test(l));   // a general note steers the whole plan; it never takes a pass of its own
  row(19, "Aleix's notes", [{ met: open.length === 0, why: `${open.length} open of ${log.length}` }]);
  const live = readJson(path.join(root, 'docs/open-world/live.json'));
  row(20, 'Live', [live ? { met: live.image === version && live.preview === version, why: `image ${live.image}, preview ${live.preview}, this build ${version}` } : { met: false, why: 'no live record (docs/open-world/live.json)' }]);

  // Beats the bar (PLAN.md, "Quality before breadth"): the fresh reviewer's blind A/B of an Open World fight against a
  // Story fight, and its knowledge of Shadow of War; Met only when it picks the Open World in two reviews running.
  row(21, 'Beats the bar', [reviewer(21)]);

  // ---- the table -----------------------------------------------------------------------------------------------------
  const met = rows.filter(r => r.state === 'Met').length;
  console.log(`Finish line, level ${LEVEL}: ${met}/${rows.length} rows Met (v${version}, ${new Date().toISOString().slice(0, 16)}Z)\n`);
  console.log('| # | Row | State | Evidence |\n|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.n} | ${r.name} | ${r.state} | ${r.evidence.join('; ').replace(/\|/g, '/')} |`);
  // ---- the next pass ------------------------------------------------------------------------------------------------
  // Aleix's open notes first; then, while any foundation row is not Met, only foundation rows (breadth is frozen); then
  // the first row not Met. Bug fixes players hit are always allowed.
  const FOUNDATION = [21, 4, 11, 12];
  const openFound = FOUNDATION.map(n => rows.find(r => r.n === n)).filter(r => r && r.state !== 'Met');
  const frozen = openFound.length > 0;
  const firstOpen = rows.find(r => r.state !== 'Met');
  const pick = steering.length ? { n: 19, why: `Aleix's open note: ${steering[0].split('|')[3].trim()}` }
    : frozen ? { n: openFound[0].n, why: `${openFound[0].name}: ${openFound[0].evidence.join('; ')}` }
    : firstOpen ? { n: firstOpen.n, why: `${firstOpen.name}: ${firstOpen.evidence.join('; ')}` } : null;
  console.log('\n## Next pass\n');
  console.log(frozen ? `Breadth is frozen: ${openFound.map(r => `row ${r.n} (${r.name})`).join(', ')} not Met. No new rings, islands, bosses, captain ranks, nemesis events, progression or gear: only foundation rows, Aleix's notes and bug fixes players hit.`
    : 'Breadth is open: every foundation row is Met.');
  console.log(pick ? `Take row ${pick.n}. ${pick.why}` : 'Every row is Met: raise the bar (finish-line.md).');
  if (opt('json')) fs.writeFileSync(path.resolve(root, opt('json')), JSON.stringify({ level: LEVEL, version, rows, frozen, next: pick }, null, 2) + '\n');
  process.exit(met === rows.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
