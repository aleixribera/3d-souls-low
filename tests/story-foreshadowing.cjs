'use strict';
// Future-island foreshadowing in the Story levels built before the finale (pass 479; Aleix: "we need more future island
// foreshadowing inside the other levels"). The far horizon is the only diegetic place for it: a harbour's `islands` (unfogged
// silhouettes) and `fires` (a glow plume or beacon) sit out past the walkable ground, where no wall, prop or arena can
// reach. This test keeps the table below honest against the level data: every listed element must really be in that level's
// harbour, sit at least 300 m from the island's origin (out of the walk, the arenas and the sea's fog), and the data must
// still pass validateData. The table is the record of what each level foreshadows; gull-rock (the course) and starspire (the
// finale, where the future is reached) are left out on purpose.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'combat-arena-3d.html'), 'utf8');
const files = [...html.match(/const GAME_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const engine = new Set(['config.js', 'net-protocol.js', 'helpers.js', 'terrain.js', 'states.js', 'registries.js', 'events.js', 'world.js', 'character.js', 'player.js', 'enemy.js', 'crowd.js', 'combat.js', 'finisher.js', 'abilities.js', 'bot-navigation.js', 'bot.js', 'game.js', 'game-menus.js', 'game-view.js', 'game-level.js', 'attack-anim.js']);
const V = vm.createContext(vm.constants.DONT_CONTEXTIFY);
Object.assign(V, { console, performance, THREE: { Vector3: class { constructor() { this.x = this.y = this.z = 0; } } }, THREE_ADDONS: {}, Rig: class { dispose() {} },
  location: { hash: '' }, window: { addEventListener() {} }, projectiles: { fire() {} }, bindLabel: () => '' });
for (const f of files.filter(f => engine.has(f) || f.startsWith('data/') || f.startsWith('levels/') || f === 'levels/story-greybox.js')) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), V, { filename: f });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), V, { filename: 'validate.js' });
const G = vm.runInContext('({ STORY_LEVELS, validateData })', V);

// The record: per level id, the far-horizon elements it must show. islands: [x, z]; fires: [x, z]. Each entry names the
// harbour array element by its position (x, z) so a moved or deleted element fails the audit.
const FORESHADOW = {
  corvel: { islands: [[-330, -200]], fires: [[-430, 60]] },
  mosshorn: { islands: [[-340, -260], [360, 200]], fires: [[-380, 120]] },
  hookrock: { fires: [[-360, -260]] },
  hushfall: { islands: [[-360, 240]], fires: [[400, -260]] },
  frostgate: { fires: [[-420, -60]] },
  guststrait: { fires: [[-440, 300]] },
  aurel: { fires: [[420, 140]] },
  'wreckthrone': { fires: [[-380, -260]] },
  'emberisle': { fires: [[380, -260]] },
  'confettikey': { fires: [[-400, -200]] },
  stormhold: { fires: [[-420, -200]] },
  bellbrawl: { fires: [[420, -200]] },
  brassdeep: { fires: [[-380, -340]] },
};
const OUT_OF_AUDIT = new Set(['gull-rock', 'starspire']);
const MIN_DISTANCE = 300;

// The harbour of a level: its islands and fires arrays, found by id in STORY_LEVELS.
const stories = G.STORY_LEVELS.filter(L => L.layout === 'rooms' && L.harbour && !OUT_OF_AUDIT.has(L.id));
const ids = stories.map(L => L.id);
const missing = Object.keys(FORESHADOW).filter(id => !ids.includes(id));
assert.deepEqual(missing, [], `foreshadow table names levels that are not Story levels: ${missing.join(', ')} (have: ${ids.join(', ')})`);
const unrecorded = ids.filter(id => !(id in FORESHADOW)); assert.ok(unrecorded.length === 0, 'every Story level but the course and the finale has a foreshadow record: ' + JSON.stringify(unrecorded));

// The whole data passes the server's validation (the new story keys are not rejected).
assert.deepEqual([...G.validateData({ visual: false })], [], 'the data passes the server\'s validation');

const near = (a, b) => a[0] === b[0] && a[1] === b[1];
let checked = 0;
for (const [id, want] of Object.entries(FORESHADOW)) {
  const L = stories.find(s => s.id === id);
  const harbour = L.harbour || {};
  for (const kind of ['islands', 'fires']) {
    for (const p of want[kind] || []) {
      const row = (harbour[kind] || []).find(r => near(r, p));
      assert.ok(row, `${id}: no ${kind} element at (${p[0]}, ${p[1]}) in its harbour`);
      const d = Math.hypot(p[0], p[1]);
      assert.ok(d >= MIN_DISTANCE, `${id}: ${kind} at (${p[0]}, ${p[1]}) is ${d.toFixed(0)} m out; the foreshadow must sit at least ${MIN_DISTANCE} m off, past the walk`);
      checked++;
    }
  }
}
console.log(`story foreshadowing: ${checked} far-horizon elements across ${Object.keys(FORESHADOW).length} levels, all at least ${MIN_DISTANCE} m out, all in the harbour data`);
console.log('ok');
