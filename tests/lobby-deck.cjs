'use strict';
// The ship's deck lobby scene (PLAN S2b, pass 514): MENU_SCENES.deck is data only, so this checks it without a browser:
// every piece names a prop the game draws, every number is finite, the party and the loose barrels and crates stand on
// the plank top (not in it), and every body stands on the deck inside its beam and length. The browser suite
// (tests/suite-menus.js) builds the scene and counts its pieces.
// node tests/lobby-deck.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const ctx = {};
vm.runInNewContext(read('src/game/data/menu-scenes.js') + '\n;globalThis.MENU_SCENES = MENU_SCENES;', ctx, { filename: 'menu-scenes.js' });
const S = ctx.MENU_SCENES.deck;
assert.ok(S, 'the deck scene exists');

// The ship's plank top, from its builder: planks are BoxGeometry(0.5, 0.05, …) translated up by 0.025 (js/props-world.js).
const world = read('src/game/props-world.js');
const plankH = Number(world.match(/BoxGeometry\(0\.5, ([\d.]+),/)[1]), plankY = Number(world.match(/q\.translate\(x, ([\d.]+),/)[1]);
const deckTop = plankY * 2;
assert.ok(Math.abs(deckTop - plankH) < 1e-9, 'the planks sit on y 0 (their top is their height)');

// Every piece names a prop the game draws (a builder in js/props-world.js or js/town.js), with finite numbers.
const sources = read('src/game/props-world.js') + read('src/game/town.js');
const pieces = S.pieces;
assert.ok(pieces.length > 0, 'the deck has pieces');
for (const P of pieces) {
  assert.equal(typeof P.prop, 'string', `a piece names its prop (${JSON.stringify(P)})`);
  assert.ok(new RegExp(`\\b${P.prop}\\s*\\(g|\\b${P.prop}\\s*:`).test(sources), `${P.prop} is a prop the game draws`);
  for (const k of ['x', 'y', 'z', 'yaw', 'scale']) if (P[k] !== undefined) assert.ok(Number.isFinite(P[k]), `${P.prop}.${k} is finite`);
}
assert.ok(pieces.some(P => P.prop === 'ship'), 'your ship is on the deck scene');
for (const P of pieces.filter(P => P.prop === 'barrel' || P.prop === 'crate')) {
  assert.ok(Math.abs(P.x) <= 2.9 && P.z >= -9 && P.z <= 10, `${P.prop} at (${P.x}, ${P.z}) is on the deck`);
  assert.ok((P.y || 0) >= deckTop - 1e-9, `${P.prop} at (${P.x}, ${P.z}) stands on the plank top, not in it`);
}

// The party stands on the plank top, and each body is on the deck within its beam and length (the ship's hull, 19.4 m from
// stern to bow, its beam 6.3 m, amidships at z 0.5: a body at most 3 m off the centre line, between the rails).
const P = S.party;
assert.ok(Number.isFinite(P.floor) && Math.abs(P.floor - deckTop) < 1e-9, `the party stands on the plank top (${P.floor} vs ${deckTop})`);
const fx = Math.sin(P.facing), fz = Math.cos(P.facing);
assert.ok(P.slots.length >= 6, 'the party has a slot for each of six players');
for (const [i, [side, back]] of P.slots.entries()) {
  assert.ok(Number.isFinite(side) && Number.isFinite(back), `slot ${i} is finite`);
  const x = P.at[0] - fz * side + fx * back, z = P.at[1] + fx * side + fz * back;
  assert.ok(Math.abs(x) <= 3 && z >= -9 && z <= 9.5, `slot ${i} stands on the deck at (${x.toFixed(2)}, ${z.toFixed(2)})`);
}
for (const k of ['distance', 'height', 'lookHeight', 'shift']) assert.ok(Number.isFinite(S.camera[k]), `camera.${k} is finite`);
console.log('lobby-deck: ok');
