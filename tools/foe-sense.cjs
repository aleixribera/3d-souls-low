'use strict';
// Foe sense per island (pass 457, Aleix's note 5 of 2026-12-05 night): every Story island played by tools/fresh-play.cjs
// (walked and fought by the bot, no forced death), each counting foes that noticed the player late, stood idle while a
// friend was hit, or popped in (tools/foe-sense.js); and note 6: lanterns lit only as the walk passes them (`--pass-by`). Prints one line per island and exits 1 unless every count is none.
// Islands run side by side (PAR at once, default 6): on the Fedora laptop, `remote-test --pull .scratch/sense node tools/foe-sense.cjs`.
// Usage: node tools/foe-sense.cjs [<level id> ...]   (default: every Story island with a boss); OUT dir .scratch/sense/<id>/
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ALL = ['corvel', 'mosshorn', 'hookrock', 'hushfall', 'frostgate', 'guststrait', 'aurel', 'emberisle', 'wreckthrone', 'confettikey', 'stormhold', 'brassdeep', 'bellbrawl', 'starspire'];
const ids = process.argv.slice(2).filter(a => !a.startsWith('-')), list = ids.length ? ids : ALL, PAR = +process.env.PAR || 6;
const root = path.join(__dirname, '..', '.scratch', 'sense');
fs.mkdirSync(root, { recursive: true });
const rows = new Map();
const one = id => new Promise(done => {
  const out = path.join(root, id), log = fs.openSync(path.join(root, `${id}.log`), 'w'), t0 = Date.now();
  const c = spawn(process.execPath, [path.join(__dirname, 'fresh-play.cjs'), `--level=${id}`, '--no-death', '--pass-by'], { env: { ...process.env, OUT: out, ARENA_VIEW: process.env.ARENA_VIEW || 'small' }, stdio: ['ignore', log, log] });
  c.on('exit', code => {
    let s = null; try { s = JSON.parse(fs.readFileSync(path.join(out, `foe-sense-${id}.json`), 'utf8')); } catch { /* the play broke before its end */ }
    let l = null; try { l = JSON.parse(fs.readFileSync(path.join(out, `lanterns-${id}.json`), 'utf8')); } catch { /* none */ }
    if (s && l) s.lanterns = { lit: l.lit, of: l.of };
    rows.set(id, { code, s, secs: (Date.now() - t0) / 1000 });
    console.log(`${id.padEnd(12)} ${s ? `late ${s.late}, idle ${s.idle}, popped ${s.popped}; lanterns lit on the way ${l ? `${l.lit} of ${l.of}` : '?'}` : 'no count (see its log)'}  (play exit ${code}, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    done();
  });
});
(async () => {
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(PAR, queue.length) }, async () => { while (queue.length) await one(queue.shift()); }));
  const all = list.map(id => rows.get(id)), bad = all.filter(r => !r.s || r.s.late + r.s.idle + r.s.popped > 0 || !r.s.lanterns || r.s.lanterns.lit < r.s.lanterns.of).length;
  const sum = k => all.reduce((n, r) => n + (r.s ? r.s[k] : 0), 0);
  console.log(`foe-sense: ${list.length} islands, late ${sum('late')}, idle ${sum('idle')}, popped ${sum('popped')}; ${bad ? `${bad} not clean` : 'all clean'}`);
  fs.writeFileSync(path.join(root, 'summary.json'), JSON.stringify(Object.fromEntries(list.map(id => [id, rows.get(id).s && { late: rows.get(id).s.late, idle: rows.get(id).s.idle, popped: rows.get(id).s.popped, lanterns: rows.get(id).s.lanterns }])), null, 1));
  process.exit(bad ? 1 : 0);
})();
