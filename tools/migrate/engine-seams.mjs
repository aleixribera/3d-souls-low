// Which names the engine files (what the server runs) take from view-only files: the seams to cut before the engine
// can be its own module graph. node tools/migrate/engine-seams.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { analyze } from './scope.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const net = require('../../js/net-protocol.js');
const m = JSON.parse(fs.readFileSync(path.join(root, 'js/game-files.json'), 'utf8'));
const all = [...m.game, 'lobby-sim.js', 'lobby-host.js'];
const engine = new Set([...m.game.filter(net.engineScript), 'validate.js', ...net.hostFiles]);
const owner = new Map(), A = {};
for (const f of all) { A[f] = analyze(fs.readFileSync(path.join(root, 'js', f), 'utf8'), f); for (const n of A[f].top.keys()) if (!owner.has(n)) owner.set(n, f); }
const seams = {};
for (const f of engine) for (const r of A[f].free) { const o = owner.get(r.name); if (o && !engine.has(o)) { const k = `${r.name} (${o})`; (seams[k] ??= { files: new Set(), guarded: 0, plain: 0 }); seams[k].files.add(f); r.typeof ? seams[k].guarded++ : seams[k].plain++; } }
console.log('engine files', engine.size, [...engine].filter(f => !f.startsWith('data/') && !f.startsWith('levels/')).join(' '));
for (const [k, v] of Object.entries(seams).sort((a, b) => b[1].plain - a[1].plain)) console.log(k, 'plain', v.plain, 'typeof', v.guarded, '<-', [...v.files].join(','));
