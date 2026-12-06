'use strict';
// Every island the Story reaches has music of its own (Aleix, 2026-12-05; tightened 2026-12-06, pass 443): from the
// first island, along every door to the next, each level that is built (not a "(stand-in)" room) names its own
// personalized track in js/data/music.js (`MUSIC.levels`), and each built island with a boss names its own boss track
// (`MUSIC.bossLevels`). Neither may be shared with another island or boss, nor fall back to `cues.level` / `cues.boss`.
// Every track named must exist in `MUSIC.tracks` and its .mp3 must be on disk in assets/music/.
// A new island without its own tracks fails here: make them in a music pass (tools/music/make-music.py).
// node tests/music-islands.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const context = engineContext({ seed: 1, maxBots: 0 });
const [levels, M] = vm.runInContext('[ALL_LEVELS, MUSIC]', context);
const byId = new Map(levels.map(l => [l.id, l]));
const first = 'gull-rock';
assert.ok(byId.has(first), `the first island "${first}" is a level`);

// The built Story islands: those the doors reach from the first island, plus every island with a sheet
// (docs/islands/<level id>/), built ahead of the Story's doors (a #dev block-out).
const seen = new Set(), queue = [first], built = [];
while (queue.length) {
  const id = queue.shift();
  if (seen.has(id)) continue;
  seen.add(id);
  const L = byId.get(id);
  assert.ok(L, `a story door leads to "${id}", which is no level`);
  if (!/\(stand-in\)/i.test(L.name || '')) built.push(id);
  for (const d of (L.story && L.story.doors) || []) queue.push(d.to);
}
for (const id of fs.readdirSync(path.join(__dirname, '..', 'docs', 'islands'))) {
  const L = byId.get(id);
  if (L && !seen.has(id) && !/\(stand-in\)/i.test(L.name || '')) built.push(id);
}

const missing = [], owners = new Map();   // track key -> who names it (for the "never shared" check)
const claim = (track, who) => {
  if (!owners.has(track)) owners.set(track, []);
  owners.get(track).push(who);
};
const bosses = [];
for (const id of built) {
  const L = byId.get(id), level = M.levels[id];
  if (!level) missing.push(`${id} (${L.name}): its level track`);
  else {
    assert.ok(M.tracks[level], `${id}: its level track "${level}" is in MUSIC.tracks`);
    // Named explicitly in MUSIC.levels (never left to the fallback "${M.cues.level}"); Gull Rock's track is that same
    // key, so no island's track is checked against the fallback here: uniqueness below is what keeps them apart.
    claim(level, `${id} level`);
  }
  if (L.story && L.story.boss) {
    bosses.push(id);
    const boss = M.bossLevels[id];
    if (!boss) missing.push(`${id} (${L.name}): its boss track (${L.story.boss})`);
    else {
      assert.ok(M.tracks[boss], `${id}: its boss track "${boss}" is in MUSIC.tracks`);
      assert.notEqual(boss, M.cues.boss, `${id}: its boss track is its own, not the fallback "${M.cues.boss}"`);
      claim(boss, `${id} boss`);
    }
  }
}
assert.deepEqual(missing, [], `Islands with no music of their own (they would play "${M.cues.level}" or "${M.cues.boss}"): ${missing.join(', ')}.\n`
  + 'Make their tracks in a music pass (tools/music/make-music.py) and name them in js/data/music.js `levels` and `bossLevels`.');
for (const [track, who] of owners) {
  assert.equal(who.length, 1, `track "${track}" is shared by ${who.join(', ')}: each island and boss needs its own`);
}
// Every track named (here or by a foe) exists on disk.
for (const track of [...owners.keys(), ...Object.values(M.foes)]) {
  const file = path.join(__dirname, '..', 'assets', 'music', M.tracks[track].file);
  assert.ok(fs.existsSync(file), `track "${track}": ${M.tracks[track].file} is on disk in assets/music/`);
}
console.log(`Music: ${built.length} built islands each have their own track (${built.join(', ')}); `
  + `${bosses.length} bosses each have their own track (${bosses.join(', ')}).`);
