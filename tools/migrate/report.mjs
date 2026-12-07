// Cross-file picture of the legacy game for the module move: per name, who declares it, who reads/writes it, whether
// it is used while a file loads (order matters) and under typeof (optional). node tools/migrate/report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { analyze } from './scope.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const m = JSON.parse(fs.readFileSync(path.join(root, 'js/game-files.json'), 'utf8'));
const files = [...m.game.map(f => 'js/' + f), ...m.dev, 'js/lobby-sim.js', 'js/lobby-host.js'];
const owner = new Map(), info = {};
for (const f of files) {
  const a = analyze(fs.readFileSync(path.join(root, f), 'utf8'), f);
  info[f] = a;
  for (const n of a.top.keys()) { if (owner.has(n)) (info[f].dups ??= []).push(n + '@' + owner.get(n)); else owner.set(n, f); }
}
const order = new Map(files.map((f, i) => [f, i]));
const writes = {}, unknown = {}, early = [], dups = [];
for (const f of files) {
  const a = info[f];
  if (a.dups) dups.push(f + ': ' + a.dups.join(' '));
  for (const r of a.free) {
    const o = owner.get(r.name);
    if (!o) { (unknown[r.name] ??= new Set()).add(f); continue; }
    if (o === f) continue;
    if (r.write) (writes[r.name] ??= new Set()).add(f);
    if (r.topLevelEval && !r.typeof && order.get(o) > order.get(f)) early.push(`${f} uses ${r.name} (${o}) at load`);
  }
}
const out = [];
out.push(`files ${files.length}, top-level names ${owner.size}`);
out.push('\n## duplicate top-level names (a later file redeclares)'); out.push(...dups);
out.push('\n## written from another file'); for (const [n, s] of Object.entries(writes)) out.push(`${n} (${owner.get(n)}) <- ${[...s].join(', ')}`);
out.push('\n## forward refs evaluated at load'); out.push(...early);
out.push('\n## free names nobody declares (host globals)'); out.push(Object.keys(unknown).sort().join(' '));
fs.writeFileSync(path.join(root, '.scratch/migrate-report.txt'), out.join('\n'));
console.log(out.slice(0, 3).join('\n'), '\n(dups', dups.length, 'writes', Object.keys(writes).length, 'early', early.length, ') -> .scratch/migrate-report.txt');
