// Dependency map of the legacy classic scripts: each file's top-level names and the names it uses from other files,
// split into backward (an earlier file) and forward (a later file) references. node tools/migrate/deps.cjs [--json]
const fs = require('fs'), path = require('path');
const m = require('../../js/game-files.json');
const files = [...m.game];
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
  .replace(/`(?:\\[\s\S]|[^`\\])*`/g, t => t.replace(/[^\n]/g, ' '))
  .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');
const decl = new Map(), text = {};
files.forEach((f, i) => {
  const src = fs.readFileSync(path.join('js', f), 'utf8'); text[f] = strip(src);
  for (const mm of src.matchAll(/^(?:const|let|var|function\*?|async function|class)\s+([A-Za-z_$][\w$]*)/gm)) if (!decl.has(mm[1])) decl.set(mm[1], i);
  for (const mm of src.matchAll(/^(?:const|let|var)\s+\{([^}]*)\}\s*=/gm)) for (const n of mm[1].split(',')) { const k = n.split(':').pop().trim(); if (k && !decl.has(k)) decl.set(k, i); }
});
const out = files.map((f, i) => {
  const used = new Set();
  for (const mm of text[f].matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)/g)) { const j = decl.get(mm[1]); if (j !== undefined && j !== i) used.add(mm[1]); }
  const back = [...used].filter(n => decl.get(n) < i), fwd = [...used].filter(n => decl.get(n) > i);
  return { f, i, back, fwd };
});
if (process.argv.includes('--json')) { console.log(JSON.stringify({ files, decl: Object.fromEntries(decl), out })); process.exit(0); }
const totalFwd = out.reduce((a, o) => a + o.fwd.length, 0);
console.log('files', files.length, 'names', decl.size, 'forward refs', totalFwd, 'files with forward refs', out.filter(o => o.fwd.length).length);
for (const o of out.filter(o => o.fwd.length).sort((a, b) => b.fwd.length - a.fwd.length).slice(0, 25)) console.log(o.f, o.fwd.length, o.fwd.slice(0, 8).join(' '));
