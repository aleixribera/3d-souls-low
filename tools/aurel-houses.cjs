'use strict';
// Aurel's houses, baked (pass 433): runs the layout in js/levels/aurel.js (AUREL_REBAKE) and writes its result to
// js/levels/aurel-houses.js, which the level reads instead of laying the city out in every simulation a test builds.
// Run it after changing the places, streets or the layout:   node tools/aurel-houses.cjs [--check]
// --check writes nothing and exits 1 when the baked file no longer matches (tests/aurel-blockout.cjs runs it).
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');
const file = path.join(__dirname, '..', 'js', 'levels', 'aurel-houses.js');

function bake() {
  const ctx = engineContext();
  // engineContext() has already run aurel.js once in this VM, so its top-level consts (AUREL_BACKDROP, ...) exist there:
  // wrap the copy run here in an IIFE so its declarations stay local instead of colliding with the first run's.
  const src = '(() => {\n' + fs.readFileSync(path.join(__dirname, '..', 'js', 'levels', 'aurel.js'), 'utf8')
    .replace(/^const AUREL =/m, 'globalThis.__aurel =').replace(/^STORY_LEVELS\.push.*$/m, '') + '\n})();';
  vm.runInContext('var AUREL_REBAKE = true;', ctx);
  vm.runInContext(src, ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'validate.js'), 'utf8'), ctx);
  // The game's own data check decides: every house it refuses (off a floor, over a room, over another house) is
  // dropped, and the check runs again until it refuses none. The layout offers more than stands; this keeps what does.
  let houses = vm.runInContext('__aurel.houses', ctx), dropped = 0;
  for (let round = 0; round < 8; round++) {
    vm.runInContext('(() => { const i = ALL_LEVELS.findIndex(l => l.id === "aurel"), j = STORY_LEVELS.findIndex(l => l.id === "aurel"); const L = { ...ALL_LEVELS[i], houses: __h }; ALL_LEVELS[i] = L; if (j >= 0) STORY_LEVELS[j] = L; })()',
      Object.assign(ctx, { __h: houses }));
    const errors = vm.runInContext('validateData({ visual: false })', ctx).filter(e => e.startsWith('Level "aurel" house at ['));
    if (!errors.length) break;
    const bad = new Set(errors.map(e => e.slice(e.indexOf('[') + 1, e.indexOf(']'))));
    const before = houses.length; houses = houses.filter(H => !bad.has(H.rect.join(', '))); dropped += before - houses.length;
    if (houses.length === before) throw new Error(`houses refused but none matched:\n${errors.slice(0, 5).join('\n')}`);
  }
  console.log(`aurel-houses: ${houses.length} houses stand (${dropped} of the layout's refused by the data check)`);
  houses = JSON.stringify(houses);
  const rows = JSON.parse(houses).map(H => '  ' + JSON.stringify(H)).join(',\n');
  return `'use strict';
// Aurel's houses, baked by tools/aurel-houses.cjs from the layout in js/levels/aurel.js: do not edit by hand.
// A function, so each build of the level gets its own objects (js/terrain.js and js/town.js read and mark them).
const AUREL_HOUSES = () => [
${rows},
];
`;
}
const text = bake();
if (process.argv.includes('--check')) {
  const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (now !== text) { console.error('js/levels/aurel-houses.js is stale: run node tools/aurel-houses.cjs'); process.exit(1); }
  console.log('aurel-houses: current');
} else { fs.writeFileSync(file, text); console.log(`wrote ${path.relative(process.cwd(), file)} (${(text.length / 1024).toFixed(0)} KB)`); }
