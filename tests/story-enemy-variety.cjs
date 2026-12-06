'use strict';
// Enemy variety between the Story's islands (Aleix, 2026-12-06: "and more enemy variety between islands"): walking the
// linear Story from island to island, each built island has a foe mix of its own, and no two consecutive islands read as
// the same encounter pack. Read from the live game data (ALL_LEVELS, ENEMY_BY_ID), so a change to a level or a kind is
// seen here at once. Checked, per built island (the Story doors from gull-rock; "(stand-in)" rooms and the tutorial course
// excluded; the boss's own id is not counted as a foe):
//   - at least three distinct foe kinds (a crowd may stay mostly one kind; concentration is reported, not capped);
//   - the primary foe's signature (its weapon and idle style) differs from the next island's primary's, and the two
//     islands' foe-kind sets overlap by at most a third (Jaccard);
//   - the primary foes have different models (the silhouette a player reads first).
// And validateData({ visual: false }) reports no errors. Fast: no browser, no simulation.
// node tests/story-enemy-variety.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const context = engineContext({ seed: 1, maxBots: 0 });
const levels = vm.runInContext('ALL_LEVELS', context);
const DEFS = vm.runInContext('ENEMY_BY_ID', context);
const byId = new Map(levels.map(l => [l.id, l]));

// The validation the server and the browser run (js/validate.js, loaded as server/headless.cjs loads it): no errors.
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'validate.js'), 'utf8'), context, { filename: 'validate.js' });
const errors = vm.runInContext('validateData({ visual: false })', context);
assert.equal(errors.length, 0, `validateData({ visual: false }) has ${errors.length} error(s):\n- ${errors.join('\n- ')}`);

// The built Story islands in door order, from the first island (the tutorial course, not an island of the Story).
const first = 'gull-rock';
assert.ok(byId.has(first), `the first island "${first}" is a level`);
const seen = new Set(), queue = [first], order = [];
while (queue.length) {
  const id = queue.shift();
  if (seen.has(id)) continue;
  seen.add(id);
  const L = byId.get(id);
  assert.ok(L, `a Story door leads to "${id}", which is no level`);
  if (id !== first && !/\(stand-in\)/i.test(L.name || '')) order.push(id);
  for (const d of (L.story && L.story.doors) || []) queue.push(d.to);
}
assert.ok(order.length >= 10, `the Story reaches ${order.length} built islands: at least ten`);

// Every enemy placed in a level (`enemy: id`), counted.
const placements = (node, out = []) => {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { node.forEach(n => placements(n, out)); return out; }
  if (typeof node.enemy === 'string') out.push(node.enemy);
  for (const k of Object.keys(node)) if (k !== 'enemy') placements(node[k], out);
  return out;
};

// The island's foes: its placements minus its boss (the boss is not one of the island's crowd).
const profiles = order.map(id => {
  const L = byId.get(id), boss = L.story && L.story.boss;
  const count = new Map();
  for (const e of placements(L)) if (e !== boss) count.set(e, (count.get(e) || 0) + 1);
  const total = [...count.values()].reduce((a, b) => a + b, 0);
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const [primary] = ranked[0] || [null];
  const def = DEFS[primary] || {};
  return {
    id, name: L.name, kinds: new Set(count.keys()), total, primary,
    share: total ? ranked[0][1] / total : 0,
    signature: `${def.weapon || 'none'}/${def.idle || 'still'}`,
    model: def.model,
  };
});

for (const p of profiles) {
  assert.ok(p.kinds.size >= 3, `${p.id} (${p.name}): a meaningful mix of foe kinds, at least 3 (has ${p.kinds.size}: ${[...p.kinds].join(', ')})`);
  assert.ok(DEFS[p.primary], `${p.id}: its primary foe "${p.primary}" is a registered enemy`);
}

const jaccard = (a, b) => {
  const inter = [...a].filter(x => b.has(x)).length;
  return inter / new Set([...a, ...b]).size;
};
for (let i = 1; i < profiles.length; i++) {
  const a = profiles[i - 1], b = profiles[i];
  const pair = `${a.id} -> ${b.id}`;
  assert.notEqual(a.signature, b.signature, `${pair}: primary foes read alike ("${a.signature}" for both: ${a.primary}, ${b.primary})`);
  assert.notEqual(a.model, b.model, `${pair}: primary foes share the model "${a.model}"`);
  const j = jaccard(a.kinds, b.kinds);
  assert.ok(j <= 1 / 3 + 1e-9, `${pair}: the foe rosters overlap by ${Math.round(j * 100)}% (at most a third)`);
}

console.log(`story-enemy-variety: ${profiles.length} built islands, every pair of neighbours distinct`);
for (const p of profiles) console.log(`  ${p.id.padEnd(12)} ${p.primary.padEnd(16)} ${p.signature.padEnd(14)} ${p.kinds.size} kinds`);
