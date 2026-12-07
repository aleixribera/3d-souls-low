'use strict';
// The world sheet (PLAN S4a, STORY.md): every Story boss in js/data/bosses has its own section in STORY.md (who,
// island, crew, fight, directions), so a boss added without a place in the world fails here.
// node tests/story-world.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.join(__dirname, '..');
const story = fs.readFileSync(path.join(root, 'STORY.md'), 'utf8');

// boss id (js/data/bosses) -> [STORY.md section heading, its old figure name]
const WORLD = {
  pillagerCaptain: ['Captain Brann', 'captain'], antlered: ['The Antlered Hunger', 'antlered_hunger'],
  giant: ['Big Bertil', 'bertil'], bellWarden: ['The Bell Warden', 'bell_warden'], kingsBlade: ["The King's Blade", 'kings_blade'],
  ostrey: ['Old Ostrey', 'ostrey'], hollis: ['Hollis', 'hollis'], varn: ['Aldric', 'aldric'],
  kindlingTree: ['The Kindling Tree', 'kindling_tree'], oswin: ['Oswin', 'oswin'], agathe: ['Mother Agathe', 'agathe'],
  ringer: ['The Ringer', 'ringer'], hale: ['Hale and Harrow', 'hale_harrow'], harrow: ['Hale and Harrow', 'hale_harrow'],
  vesper: ['Gemini', 'gemini'],
};

const ids = [];
for (const f of fs.readdirSync(path.join(root, 'src/game/data/bosses'))) {
  const src = fs.readFileSync(path.join(root, 'src/game/data/bosses', f), 'utf8');
  for (const m of src.matchAll(/^\s*(?:\{ \.\.\.base, )?id: '(\w+)', model: '/gm)) ids.push(m[1]);
}
assert.ok(ids.length >= 14, `found the bosses (${ids.length})`);
for (const id of ids) {
  assert.ok(WORLD[id], `${id} has a place in the world (add it to STORY.md and this table)`);
  const [heading, subject] = WORLD[id];
  assert.match(story, new RegExp(`^### \\d+\\. ${heading.replace(/[.*+?^${}()|[\]\\']/g, '\\$&')}`, 'm'), `STORY.md has ${heading}'s section`);
  const sec = story.split(/^### /m).find(x => x.replace(/^\d+\. /, '').startsWith(heading));
  for (const k of ['**Who:**', '**Island:**', '**Crew:**', '**Fight', 'Directions:']) assert.ok(sec.includes(k), `${heading}: ${k}`);
}
assert.match(story, /^## The player\r?\n\r?\n\*\*The young pirate\.\*\*[^#]*Directions:/m, 'the young pirate has his entry');
assert.equal(new Set(Object.values(WORLD).map(w => w[1])).size, 14, 'fourteen villains');
console.log(`story-world: ${ids.length} bosses placed`);
