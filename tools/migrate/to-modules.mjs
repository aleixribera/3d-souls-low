// The module move: every legacy classic script in js/ (one shared global scope) becomes an ES module under src/game/
// with the same relative path. Run once; kept for the record and for re-running on a fresh checkout of the old tree.
//   node tools/migrate/to-modules.mjs [--out src/game] [--check]
//
// How a name another file declares is reached:
//   - import: the owner loads earlier (a true dependency; evaluation order stays the old load order), the reader is
//     not an engine file reaching into a view file, and the reader never assigns it;
//   - late.X: everything else (a cycle: the owner loads later; an engine file reaching a view-only name, so the
//     engine's import graph holds only engine files; a write). `late` (src/game/late.js) holds a live getter (and
//     setter for var/let/function) for every top-level name of every module, registered as the module loads.
// Each `late.X` is a cycle or a seam to cut as the code moves into typed modules.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { analyze } from './scope.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const require = createRequire(import.meta.url);
const outArg = process.argv.indexOf('--out');
const OUT = path.join(root, outArg > 0 ? process.argv[outArg + 1] : 'src/game');
const fromArg = process.argv.indexOf('--from');
const JS = fromArg > 0 ? path.resolve(process.argv[fromArg + 1]) : path.join(root, 'js');   // --from: an old tree's js/ (git archive HEAD~ js)
const manifest = JSON.parse(fs.readFileSync(path.join(JS, 'game-files.json'), 'utf8'));
const net = require(path.join(JS, 'net-protocol.js'));

const devJs = manifest.dev.filter(f => f.startsWith('js/')).map(f => f.slice(3));
const files = [...manifest.game, ...net.hostFiles, ...devJs];
const engine = new Set([...manifest.game.filter(net.engineScript), 'validate.js', ...net.hostFiles]);
const order = new Map(files.map((f, i) => [f, i]));

// ---- per-file source fixes before analysis (UMD wrappers, the baked store, the lobby's global `host`)
const pre = (f, s) => {
  s = s.replace(/\r\n/g, '\n').replace(/^'use strict';\n/, '');
  if (f === 'net-protocol.js') {
    s = s.replace('(function (root) {', 'const ArenaNet = (function () {')
      .replace(/\n\s*if \(typeof module === 'object' && module\.exports\) module\.exports = api;\n\s*else root\.ArenaNet = api;\n\}\)\(globalThis\);/, '\n  return api;\n})();');
  }
  if (f === 'lobby-host.js') {
    s = s.replace('(function (root) {', 'const ArenaLobby = (function () {')
      .replace("const net = typeof module === 'object' && module.exports ? require('./net-protocol.js') : root.ArenaNet;", 'const net = ArenaNet;')
      .replace(/\n\s*if \(typeof module === 'object' && module\.exports\) module\.exports = api;\n\s*else root\.ArenaLobby = api;\n\}\)\(globalThis\);/, '\n  return api;\n})();');
  }
  if (f === 'data/levels.js') s = s.replace("const DEV = location.hash === '#dev';", "const DEV = typeof location !== 'undefined' && location.hash === '#dev';");
  if (f === 'lobby-sim.js') s = s.replace('globalThis.host = (() => {', 'const host = (() => {')
    .replace("fn: (...args) => { const body = args.pop(); return eval(`(function (${args.join(', ')}) {\n${body}\n})`); } }),",
      "// a test's function, seeing every game name (late.js) and the simulation's own state above\n"
      + "      fn: (...args) => { const body = args.pop(), own = { players, crowd, bot, bots, abilityPowers, holderOf, beginFinisher };\n"
      + "        const scope = Object.create(late, Object.fromEntries(Object.entries(own).map(([k, value]) => [k, { value }])));\n"
      + "        return new Function('scope', `with (scope) return function (${args.join(', ')}) {\\n${body}\\n};`)(scope); } }),");
  if (f.startsWith('baked/')) s = s.replace(/^var BAKED = BAKED \|\| \{\};\r?\n/m, '');
  return s;
};

const src = {}, A = {}, owner = new Map();
for (const f of files) {
  src[f] = pre(f, fs.readFileSync(path.join(JS, f), 'utf8'));
  if (/\bmodule\.exports\b|\brequire\(/.test(src[f])) throw new Error(`${f}: CommonJS left after the UMD fix`);
  A[f] = analyze(src[f], f);
  if (A[f].top.has('late')) throw new Error(`${f} declares "late"`);
  for (const n of A[f].top.keys()) if (!owner.has(n)) owner.set(n, f);
}
owner.set('BAKED', 'baked/store.js');   // one shared store the baked files fill (was `var BAKED = BAKED || {}` in each)

// Host globals that become imports of real modules.
const HOST = {
  THREE: { from: 'three', star: true },
  THREE_ADDONS: { from: 'three-addons.js', star: true, local: true },
  ArenaSim: { from: '../sim/index.ts', star: true, local: true },
};

const rel = (from, to) => { let r = path.posix.relative(path.posix.dirname(from), to); if (!r.startsWith('.')) r = './' + r; return r; };
const stats = { imports: 0, late: 0, lateNames: new Set() };

for (const f of files) {
  const a = A[f], s = src[f];
  const writes = new Set(a.free.filter(r => r.write).map(r => r.name));
  const imports = new Map(), host = new Set(), edits = [];
  let usesLate = false;
  for (const r of a.free) {
    if (HOST[r.name]) { host.add(r.name); continue; }
    const o = owner.get(r.name);
    if (!o || o === f) continue;
    const viaImport = o === 'baked/store.js' || (order.get(o) < order.get(f) && !(engine.has(f) && !engine.has(o)) && !writes.has(r.name));
    if (viaImport) { (imports.get(o) ?? imports.set(o, new Set()).get(o)).add(r.name); continue; }
    usesLate = true; stats.late++; stats.lateNames.add(r.name);
    const shorthand = s.slice(r.start, r.end) === r.name && isShorthand(a.ast, r.start);
    edits.push({ start: r.start, end: r.end, text: shorthand ? `${r.name}: late.${r.name}` : `late.${r.name}` });
  }
  edits.sort((x, y) => y.start - x.start);
  let body = s;
  for (const e of edits) body = body.slice(0, e.start) + e.text + body.slice(e.end);
  if (f === 'helpers.js') body = body.replace(/^const \{ EffectComposer[^\n]*= THREE_ADDONS;\r?\n/m, m => m.replace('const {', 'import {').replace('} = THREE_ADDONS;', `} from './three-addons.js';`));

  const head = [];
  for (const h of host) {
    if (f === 'helpers.js' && h === 'THREE_ADDONS') continue;
    const spec = HOST[h].local ? rel(f, HOST[h].from) : HOST[h].from;
    head.push(`import * as ${h} from '${spec}';`);
  }
  for (const [o, names] of [...imports].sort((x, y) => order.get(x[0]) - order.get(y[0]) || x[0].localeCompare(y[0]))) {
    head.push(`import { ${[...names].sort().join(', ')} } from '${rel(f, o)}';`); stats.imports++;
  }
  if (usesLate || a.top.size) head.push(`import { late } from '${rel(f, 'late.js')}';`);

  const names = [...a.top.keys()];
  const tail = [];
  if (names.length) {
    const acc = names.map(n => {
      const k = a.top.get(n).kind;
      return k === 'const' || k === 'class' ? `get ${n}() { return ${n}; }` : `get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; }`;
    });
    tail.push('', `late.register({ ${acc.join(', ')} });`, `export { ${names.join(', ')} };`);
  }
  if (f === 'net-protocol.js') tail.push('export default ArenaNet;');
  if (f === 'lobby-host.js') tail.push('export default ArenaLobby;');
  const header = `// Moved from js/${f} by tools/migrate/to-modules.mjs.\n`;
  const text = header + head.join('\n') + (head.length ? '\n' : '') + body.replace(/\s*$/, '\n') + tail.join('\n') + '\n';
  const out = path.join(OUT, f);
  if (!process.argv.includes('--check')) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); }
}

function isShorthand(ast, start) {
  let found = false;
  const walk = n => {
    if (found || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) { for (const c of n) walk(c); return; }
    if (n.start > start || n.end < start) return;
    if (n.type === 'Property' && n.shorthand && n.value && n.value.start === start) { found = true; return; }
    for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k]);
  };
  walk(ast);
  return found;
}

// ---- support modules and entries
if (!process.argv.includes('--check')) {
  const w = (f, t) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), t); };
  w('late.js', `// Every top-level name of every game module, as live getters (and setters where the name can be reassigned), filled as
// each module loads. Modules reach a name through \`late.X\` where a static import cannot be used: a cycle (the owner
// loads later), an engine module reaching a view-only name (the engine's import graph holds engine files only), or an
// assignment from another module. Dev tools and the in-page tests read the whole registry (src/game/dev-globals.js).
export const late = Object.create(null);
Object.defineProperty(late, 'register', { value(accessors) { Object.defineProperties(late, Object.getOwnPropertyDescriptors(accessors)); } });
`);
  w('three-addons.js', `// The three.js add-ons the game uses, in one module (was the THREE_ADDONS global).
export { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
export { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
export { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
export { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
`);
  w('baked/store.js', `// The baked models and placements (tools/pack-baked.cjs), filled by each baked module as it loads.
export const BAKED = {};
`);
  w('engine-host.js', `// What the engine alone (no page around it: a server lobby, Boss Rush alone's hidden frame, a test) gets in place of
// the view-only names it reaches: no projectiles drawn, no key labels, no rigs.
import { late } from './late.js';
late.register({ projectiles: { fire() {} }, bindLabel: () => '', Rig: class Rig { dispose() {} } });
`);
  const imp = list => list.map(f => `import './${f}';`).join('\n');
  w('index.js', `// The whole game (page), every module in the old load order. Generated by tools/migrate/to-modules.mjs.\n${imp(manifest.game)}\nexport { late } from './late.js';\n`);
  w('engine.js', `// The simulation alone (server lobbies, Boss Rush alone): engine modules only. Generated by tools/migrate/to-modules.mjs.\nimport './engine-host.js';\n${imp([...engine].filter(f => manifest.game.includes(f) || net.hostFiles.includes(f)).sort((x, y) => order.get(x) - order.get(y)))}\nexport { late } from './late.js';\nexport { host } from './lobby-sim.js';
export { ArenaLobby } from './lobby-host.js';\n`);
  w('dev.js', `// #dev extras (labs). Generated by tools/migrate/to-modules.mjs.\n${imp(devJs)}\n`);
}
console.log(`${files.length} modules -> ${path.relative(root, OUT)}; ${stats.imports} import lines, ${stats.late} late references over ${stats.lateNames.size} names`);
