'use strict';
// Every island the Story reaches has music of its own (Aleix, 2026-12-05): from the first island, along every door
// to the next, each level that is built (not a "(stand-in)" room) names its track in js/data/music.js (`levels`) or
// in its own `music`. A new island without one fails here: its track is made by a music pass of its own
// (.claude/iterate.md "Music"; tools/music/make-music.py).
// node tests/music-islands.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const context = engineContext({ seed: 1, maxBots: 0 });
const [levels, M] = vm.runInContext('[ALL_LEVELS, MUSIC]', context);
const byId = new Map(levels.map(l => [l.id, l]));
const first = 'gull-rock';
assert.ok(byId.has(first), `the first island "${first}" is a level`);

const seen = new Set(), queue = [first], missing = [], reached = [];
while (queue.length) {
  const id = queue.shift();
  if (seen.has(id)) continue;
  seen.add(id);
  const L = byId.get(id);
  assert.ok(L, `a story door leads to "${id}", which is no level`);
  const standIn = /\(stand-in\)/i.test(L.name || '');
  if (!standIn) {
    reached.push(id);
    const track = L.music || M.levels[id];
    if (!track) missing.push(`${id} (${L.name})`);
    else assert.ok(M.tracks[track], `${id}: its track "${track}" is in MUSIC.tracks`);
  }
  for (const d of (L.story && L.story.doors) || []) queue.push(d.to);
}
// Every island with a sheet (docs/islands/<level id>/), built ahead of the Story's doors (a #dev block-out), too.
const fs = require('node:fs'), path = require('node:path');
for (const id of fs.readdirSync(path.join(__dirname, '..', 'docs', 'islands'))) {
  const L = byId.get(id);
  if (!L || seen.has(id)) continue;
  reached.push(id);
  const track = L.music || M.levels[id];
  if (!track) missing.push(`${id} (${L.name})`);
  else assert.ok(M.tracks[track], `${id}: its track "${track}" is in MUSIC.tracks`);
}
assert.deepEqual(missing, [], `Islands with no music of their own (they would play "${M.cues.level}"): ${missing.join(', ')}.\n`
  + 'Make their tracks in a music pass (tools/music/make-music.py) and name them in js/data/music.js `levels`.');
console.log(`Music: ${reached.length} built islands each have their own track (${reached.join(', ')}).`);
