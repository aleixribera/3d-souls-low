'use strict';
// Typing guard: adding types to a file must not change what runs. Strips the types from a file as it is now and as it
// was at a commit, minifies both without renaming (comments and layout gone), and compares. Same output: the types
// changed nothing. `declare` fields and type-only imports vanish; a plain field declaration would not (it defines the
// field), nor would an `enum`, a parameter property or a reordered statement.
// node tools/emit-same.cjs <commit> <file...>     e.g. node tools/emit-same.cjs ad51db01 src/game/enemy.ts
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { transformSync, minifySync } = require('rolldown/experimental');

const [rev, ...files] = process.argv.slice(2);
if (!rev || !files.length) { console.error('usage: node tools/emit-same.cjs <commit> <file...>'); process.exit(2); }
const emit = (name, code) => {
  const js = transformSync(name, code, { lang: 'ts', typescript: { onlyRemoveTypeImports: false } }).code;
  return minifySync(name.replace(/\.ts$/, '.js'), js, { mangle: false, compress: false }).code;
};
let bad = 0;
for (const f of files) {
  const before = emit(f, execFileSync('git', ['show', `${rev}:${f}`], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  const after = emit(f, fs.readFileSync(f, 'utf8'));
  if (before === after) { console.log(`same: ${f}`); continue; }
  bad++;
  let i = 0; while (i < before.length && before[i] === after[i]) i++;
  console.log(`DIFFERENT: ${f} at char ${i}\n  was: ${before.slice(Math.max(0, i - 120), i + 120)}\n  now: ${after.slice(Math.max(0, i - 120), i + 120)}`);
}
process.exit(bad ? 1 : 0);
