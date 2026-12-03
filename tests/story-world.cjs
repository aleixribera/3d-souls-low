'use strict';
// The world sheet (PLAN S4a, STORY.md): every Story boss in js/data/bosses has its own section in STORY.md (who,
// island, crew, fight, directions), so a boss added without a place in the world fails here.
// node tests/story-world.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.join(__dirname, '..');
const story = fs.readFileSync(path.join(root, 'STORY.md'), 'utf8');

// boss id (js/data/bosses) -> [STORY.md section heading, its figure in tools/blender/toon_figures.py CAST]
const WORLD = {
  pillagerCaptain: ['Captain Brann', 'captain'], antlered: ['The Antlered Hunger', 'antlered_hunger'],
  giant: ['Big Bertil', 'bertil'], bellWarden: ['The Bell Warden', 'bell_warden'], kingsBlade: ["The King's Blade", 'kings_blade'],
  ostrey: ['Old Ostrey', 'ostrey'], hollis: ['Hollis', 'hollis'], varn: ['Aldric', 'aldric'],
  kindlingTree: ['The Kindling Tree', 'kindling_tree'], oswin: ['Oswin', 'oswin'], agathe: ['Mother Agathe', 'agathe'],
  ringer: ['The Ringer', 'ringer'], hale: ['Hale and Harrow', 'hale_harrow'], harrow: ['Hale and Harrow', 'hale_harrow'],
  vesper: ['Gemini', 'gemini'],
};
// every figure has its card: docs/story/world/<nn>-<name>.png, numbered as in STORY.md (00 the player)
const figs = fs.readFileSync(path.join(root, 'tools/blender/toon_figures.py'), 'utf8');
const cast = [...figs.matchAll(/^  '(\w+)': \((\d+), (\w+), /gm)].map(m => [m[1], +m[2]]);
const cards = fs.readdirSync(path.join(root, 'docs/story/world'));

const ids = [];
for (const f of fs.readdirSync(path.join(root, 'js/data/bosses'))) {
  const src = fs.readFileSync(path.join(root, 'js/data/bosses', f), 'utf8');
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
assert.equal(cast.length, 15, 'the player and fourteen villains in the cast');
for (const [name, n] of cast) assert.ok(cards.includes(`${String(n).padStart(2, '0')}-${name}.png`), `${name} has its card`);
for (const [, subject] of Object.values(WORLD)) assert.ok(cast.some(([name]) => name === subject), `${subject} is in the cast`);
for (const [heading, subject] of Object.values(WORLD)) {
  const n = cast.find(([name]) => name === subject)[1];
  assert.match(story, new RegExp(`^### ${n}\\. ${heading.replace(/[.*+?^${}()|[\]\\']/g, '\\$&')}`, 'm'), `${subject}'s card number is its STORY.md number`);
}
console.log(`story-world: ${ids.length} bosses placed`);
