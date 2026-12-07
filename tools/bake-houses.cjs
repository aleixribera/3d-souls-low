'use strict';
// A town's houses, baked (pass 433 for Aurel; every town since pass 460): runs the layout in js/levels/<level>.js (its
// <NAME>_REBAKE flag set) and writes the result to js/levels/<level>-houses.js, which the level reads instead of laying
// the town out in every simulation a test builds (AGENTS.md "Test time budget").
// Run it after changing the level's places, streets or layout:   node tools/bake-houses.cjs <level> [--check]
// --check writes nothing and exits 1 when the baked file no longer matches (each level's *-blockout test runs it).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const TOWNS = { aurel: 'AUREL', confettikey: 'CONFETTIKEY' };   // level id: the level's const (its houses are <NAME>_HOUSES)
const id = process.argv.slice(2).find(a => !a.startsWith('--')), NAME = TOWNS[id];
if (!NAME) { console.error(`usage: node tools/bake-houses.cjs <${Object.keys(TOWNS).join('|')}> [--check]`); process.exit(2); }
const file = path.join(__dirname, '..', 'js', 'levels', `${id}-houses.js`);

function bake() {
  const ctx = engineContext();
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', `${id}.js`), 'utf8')
    .replace(new RegExp(`^const ${NAME} =`, 'm'), 'globalThis.__town =').replace(/^STORY_LEVELS\.push.*$/m, '');
  // The engine context already loaded this level file (its top-level consts exist): run it inside a function so its
  // declarations (AUREL_BACKDROP and the like) do not collide with those.
  const wrapped = `(() => {\n${src}\n})();`;
  vm.runInContext(`var ${NAME}_REBAKE = true;`, ctx);
  vm.runInContext(wrapped, ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'validate.js'), 'utf8'), ctx);
  // The game's own data check decides: every house it refuses (off a floor, over a room, over another house) is
  // dropped, and the check runs again until it refuses none. The layout offers more than stands; this keeps what does.
  let houses = vm.runInContext('__town.houses', ctx), dropped = 0;
  for (let round = 0; round < 8; round++) {
    vm.runInContext(`(() => { const i = ALL_LEVELS.findIndex(l => l.id === "${id}"), j = STORY_LEVELS.findIndex(l => l.id === "${id}"); const L = { ...ALL_LEVELS[i], houses: __h }; ALL_LEVELS[i] = L; if (j >= 0) STORY_LEVELS[j] = L; })()`,
      Object.assign(ctx, { __h: houses }));
    const errors = vm.runInContext('validateData({ visual: false })', ctx).filter(e => e.startsWith(`Level "${id}" house at [`));
    if (!errors.length) break;
    const bad = new Set(errors.map(e => e.slice(e.indexOf('[') + 1, e.indexOf(']'))));
    const before = houses.length; houses = houses.filter(H => !bad.has(H.rect.join(', '))); dropped += before - houses.length;
    if (houses.length === before) throw new Error(`houses refused but none matched:\n${errors.slice(0, 5).join('\n')}`);
  }
  console.log(`${id}-houses: ${houses.length} houses stand (${dropped} of the layout's refused by the data check)`);
  houses = JSON.stringify(houses);
  const rows = JSON.parse(houses).map(H => '  ' + JSON.stringify(H)).join(',\n');
  const title = id === 'aurel' ? 'Aurel\'s' : `${vm.runInContext('__town.name', ctx)}'s`;
  return `'use strict';
// ${title} houses, baked by tools/bake-houses.cjs from the layout in js/levels/${id}.js: do not edit by hand.
// A function, so each build of the level gets its own objects (js/terrain.js and js/town.js read and mark them).
const ${NAME}_HOUSES = () => [
${rows},
];
`;
}
const text = bake();
if (process.argv.includes('--check')) {
  const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (now !== text) { console.error(`js/levels/${id}-houses.js is stale: run node tools/bake-houses.cjs ${id}`); process.exit(1); }
  console.log(`${id}-houses: current`);
} else { fs.writeFileSync(file, text); console.log(`wrote ${path.relative(process.cwd(), file)} (${(text.length / 1024).toFixed(0)} KB)`); }
