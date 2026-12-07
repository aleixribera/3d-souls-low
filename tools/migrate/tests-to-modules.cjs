'use strict';
// One-time move of the Node tests off js/ (rebuild stage 7): paths to src/game, the baked table from the binary packs
// (tests/baked-data.cjs), and game data from the engine (server/headless.cjs: shared()) instead of evaluating a module's
// text in a bare VM. node tools/migrate/tests-to-modules.cjs tests/<name>.cjs...
const fs = require('node:fs');

for (const file of process.argv.slice(2)) {
  let s = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const before = s;
  // paths
  s = s.replace(/path\.join\((\w+), 'js', /g, "path.join($1, 'src', 'game', ").replace(/'\.\.', 'js'/g, "'..', 'src', 'game'")
    .replace(/`(\.\.\/)?js\/\$\{/g, '`$1src/game/${')
    .replace(/'js\//g, "'src/game/").replace(/'\.\.\/js\//g, "'../src/game/").replace(/"js\//g, '"src/game/');
  // A: a bare context holding one baked file -> the table from the packs
  s = s.replace(/const (\w+) = vm\.createContext\(\{\}\);\nvm\.runInContext\(fs\.readFileSync\(path\.join\(\w+, 'src', 'game', 'baked', '([\w-]+)\.js'\), 'utf8'\), \1\);\nconst BAKED = vm\.runInContext\('BAKED', \1\);/g,
    "const BAKED = require('./baked-data.cjs').bakedTable('$2');   // the packs the page fetches (assets/baked)");
  // B: a context filled with baked + data files -> the engine's names, and the baked table
  const baked = [];
  s = s.replace(/^ *(?:for \(const f of \[([^\]]*)\]\) )?vm\.runInContext\(fs\.readFileSync\(path\.join\([^)]*?baked\/([\w-]+)\.js'\), 'utf8'\), (\w+)(?:, \{[^}]*\})?\);\n/gm, (m, list, f) => { baked.push(f); return ''; });
  s = s.replace(/^for \(const f of \['\.\.\/src\/game\/baked\/([\w-]+)\.js'\]\) vm\.runInContext\(fs\.readFileSync\(path\.join\(__dirname, f\), 'utf8'\), ctx\);\n/gm, (m, f) => { baked.push(f); return ''; });
  if (baked.length) {
    s = s.replace(/^( *)const ctx = \{[^\n]*\};( vm\.createContext\(ctx\);)?\n/m, "$1const ctx = require('../server/headless.cjs').shared();   // the engine's names, live (src/game/late.js)\n");
    s = s.replace(/^ *vm\.createContext\(ctx\);\n/m, '');
    s = s.replace(/^ *vm\.runInContext\(fs\.readFileSync\(path\.join\([^\n]*(?:data|levels)\/[\w-]+\.js'\), 'utf8'\), ctx(?:, \{[^}]*\})?\);\n/gm, '');
    s = s.replace(/vm\.runInContext\('BAKED', ctx\)/g, `require('./baked-data.cjs').bakedTable(${JSON.stringify(baked)})`);
    s = s.replace(/const BAKED = vm\.runInContext\('BAKED', ctx\)/g, `const BAKED = require('./baked-data.cjs').bakedTable(${JSON.stringify(baked)})`);
    s = s.replace(/ctx\.BAKED\b/g, 'BAKED');
    if (!/const BAKED = /.test(s)) s = s.replace(/^( *)(const ctx = require\('\.\.\/server\/headless\.cjs'\)\.shared\(\);[^\n]*\n)/m, `$1$2$1const BAKED = require('./baked-data.cjs').bakedTable(${JSON.stringify(baked)});\n`);
  }
  // C: a level module's text run in a new context for one of its names -> that name from the engine
  s = s.replace(/vm\.runInNewContext\(fs\.readFileSync\(path\.join\(\w+, 'src\/game\/levels\/[\w-]+\.js'\), 'utf8'\) \+ ';(\w+)'\)/g, "require('../server/headless.cjs').shared().$1");
  if (s !== before) fs.writeFileSync(file, s);
  const left = (s.match(/runInContext\(fs\.readFileSync|runInNewContext\(fs\.readFileSync\([^)]*\.js'\), 'utf8'\)(?! *\.match)/g) || []).length;
  console.log(`${s === before ? 'same   ' : 'changed'} ${file}${left ? `  (${left} module texts still run in a VM)` : ''}`);
}
