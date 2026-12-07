'use strict';
// The boss creation system's one-page designs (pass 123, docs/bosses/system.md step 1): every boss with a page,
// docs/bosses/<file>.md beside src/game/data/bosses/<file>.js, names every attack of its data on that page (by the attack's
// `name`), and the page keeps the system's headings. A boss built through the system can't grow a move its page lacks.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { root } = require('../server/headless.cjs');

const { shared } = require('../server/headless.cjs');
const DEFS = shared().ENEMY_DEFS, engine = fs.readFileSync(path.join(root, 'src', 'game', 'engine.js'), 'utf8');
const pages = fs.readdirSync(path.join(root, 'docs', 'bosses')).filter(f => f.endsWith('.md') && !['system.md', 'figure-method.md'].includes(f));   // (pass 442) the system and the figure method are no boss's page
assert.ok(pages.length >= 2, 'the Pillager Captain and a second boss have pages');
// the defs a data file declares: those whose id it writes
const byFile = {};
for (const f of fs.readdirSync(path.join(root, 'src', 'game', 'data', 'bosses'))) {
  const text = fs.readFileSync(path.join(root, 'src', 'game', 'data', 'bosses', f), 'utf8');
  if (engine.includes(`./data/bosses/${f}'`)) byFile[`data/bosses/${f}`] = DEFS.filter(d => text.includes(`id: '${d.id}'`) || text.includes(`id: "${d.id}"`));
}
for (const page of pages) {
  const stem = page.slice(0, -3), file = `data/bosses/${stem}.js`;
  assert.ok(byFile[file], `${page}: src/game/${file} is in the engine (src/game/engine.js)`);
  const text = fs.readFileSync(path.join(root, 'docs', 'bosses', page), 'utf8');
  for (const h of ['## Idea', '## Silhouette', '## Moveset', '## Signature moments', '## Phase two', '## Effects', '## Animation'])
    assert.ok(text.includes(h), `${page}: has the heading "${h}"`);
  const bosses = byFile[file].filter(d => d.attacks && d.phases);
  assert.ok(bosses.length, `${page}: src/game/${file} defines a boss`);
  for (const d of bosses) for (const a of d.attacks)
    assert.ok(text.includes(a.name), `${page}: names ${d.id}'s attack "${a.name}" (${a.id})`);
}
console.log(`boss pages: ${pages.join(', ')} name every attack in their data`);
