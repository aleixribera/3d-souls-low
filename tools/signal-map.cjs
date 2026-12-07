'use strict';
// Freeflow's signals (pass 408, docs/combat-freeflow.md "Signals"): every foe and boss attack carries `signal`, blue
// (counter it with L) or red (it can't be countered: dodge with Shift, or jump a sweep with Space). This proposes each
// attack's colour from what the attack already does, and with --write puts `signal: '<colour>'` into its definition
// in js/data/ (after its `id`). js/validate.js refuses an attack without one, or a blue one no counter can turn.
//   node tools/signal-map.cjs            the proposal, one line per attack, and what differs from the data
//   node tools/signal-map.cjs --write    add the missing signals to the data files
// The rule: red when no deflect can turn it as a whole (`rollOnly`, `noParry`, a projectile, or every hit one that
// can't be turned: a hook's pull, a bolt, fire from the ground); blue otherwise. A blue attack with a hit no
// deflect turns (a bolt mid-string) shows that hit red by itself (canParryHit).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'combat-arena-3d.html'), 'utf8');
const files = require('../tests/classic.cjs').engineFiles();
const V = vm.createContext(vm.constants.DONT_CONTEXTIFY);
Object.assign(V, { console, performance, THREE: { Vector3: class { constructor() { this.x = this.y = this.z = 0; } } }, THREE_ADDONS: {}, Rig: class { dispose() {} },
  location: { hash: '' }, window: { addEventListener() {} }, projectiles: { fire() {} }, bindLabel: () => '' });
for (const f of files) vm.runInContext(require('../tests/classic.cjs').classic(path.join(root, 'src', 'game', f)), V, { filename: f });
const G = vm.runInContext('({ ENEMY_DEFS, isBossDef, canParryHit })', V);
const hitTurns = (a, i) => { const h = a.hits[i]; return !(h.echo || h.erupt || h.bolt || h.pull || h.prismFire || h.noParry); };
const propose = a => (a.rollOnly || a.noParry || a.projectile || !a.hits.some((h, i) => hitTurns(a, i))) ? 'red' : 'blue';
const seen = new Set(), rows = [];
for (const d of G.ENEMY_DEFS) for (const a of d.attacks || []) {
  if (seen.has(a)) continue; seen.add(a);
  rows.push({ def: d.id, boss: G.isBossDef(d), id: a.id, name: a.name, now: a.signal || null, want: propose(a) });
}
const write = process.argv.includes('--write');
const dataFiles = [];
const walk = dir => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) dataFiles.push(p); } };
walk(path.join(root, 'src', 'game', 'data')); walk(path.join(root, 'src', 'game', 'levels'));
const text = new Map(dataFiles.map(f => [f, fs.readFileSync(f, 'utf8')]));
let missing = 0, differ = 0, wrote = 0, unplaced = [];
for (const r of rows) {
  console.log(`${r.want.padEnd(4)} ${r.boss ? 'boss' : 'foe '} ${r.def}.${r.id} (${r.name})${r.now && r.now !== r.want ? `  data: ${r.now}` : ''}${r.now ? '' : '  (none yet)'}`);
  if (!r.now) missing++; else if (r.now !== r.want) differ++;
  if (!write || r.now) continue;
  const re = new RegExp(String.raw`(\bid: '${r.id}',)(?! signal)`, 'g');
  const hits = [...text].filter(([, t]) => (t.match(re) || []).length);
  const count = hits.reduce((n, [, t]) => n + t.match(re).length, 0);
  if (count !== 1) { unplaced.push(`${r.def}.${r.id} (${count} places)`); continue; }
  const [f, t] = hits[0];
  text.set(f, t.replace(re, `$1 signal: '${r.want}',`)); wrote++;
}
if (write) for (const [f, t] of text) if (t !== fs.readFileSync(f, 'utf8')) fs.writeFileSync(f, t);
const n = c => rows.filter(r => (r.now || r.want) === c).length;
console.log(`\n${rows.length} attacks: ${n('blue')} blue, ${n('red')} red; ${missing} had no signal, ${differ} differ from the proposal${write ? `; wrote ${wrote}` : ''}`);
if (unplaced.length) { console.log('not placed (add by hand):', unplaced.join(', ')); process.exitCode = 1; }
if (!write && (missing || differ)) { console.log('an attack lacks its signal or differs from the proposal: run with --write, or set it by hand where the proposal is wrong'); process.exitCode = 1; }
