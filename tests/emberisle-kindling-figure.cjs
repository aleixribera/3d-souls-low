'use strict';
// Pass 489: the Kindling Tree's drawn figure against its body (Ember Isle's open overlap in STATE.md: its boughs stand
// 2.2-2.4 m past its 1.0 m radius when it strikes, and the body let the player stand inside them). Its body is now
// declared past its radius, and it leans out while it strikes (js/enemy.js bodyAhead; js/combat.js separatePair keeps
// the player off). The declared envelope is checked here against the validator's caps (js/validate.js: bodyRadius from
// radius to 1.6x it; lean at most 1.5 m or 1.5x the radius). The figure-vs-body proof is the glitch sweep:
//   ARENA_FAST=8 node tools/glitch-sweep.cjs fights --level=emberisle --no-shots   (target: ei-tree 0 pressed frames; met at pass 493: 0, and every fight's overlap 0)
// node tests/emberisle-kindling-figure.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
// (the attack poses the file reads from other data files are stubbed with empty poses: this test checks the tree's
// envelope, not its pose data)
const emptyHit = () => ({ windup: {}, strike: {}, follow: {} });
const ctx = { MODEL_DEFS: new Proxy({}, { get: () => ({ materials: {} }) }), ENEMY_DEFS: [], ENEMY_BY_ID: {}, ATTACK_POSES: new Proxy({}, { get: () => ({ hits: [emptyHit()] }) }), Math };
vm.createContext(ctx);
vm.runInContext(require('./classic.cjs').classic(path.join(root, 'src/game/data/bosses/kindling-tree.js')), ctx, { filename: 'src/game/data/bosses/kindling-tree.js' });
const T = ctx.ENEMY_BY_ID.kindlingTree;
assert.ok(T && T.model === 'kindlingTree', 'kindlingTree is a foe with its model');
assert.ok(T.bodyRadius >= T.radius && T.bodyRadius <= T.radius * 1.6, `kindlingTree: bodyRadius ${T.bodyRadius} from its radius to 1.6x (${T.radius})`);
assert.ok(T.lean > 0 && T.lean <= Math.max(1, T.radius * 1.5), `kindlingTree: lean ${T.lean} m, a striking body leans out`);
// The bough reach the sweep measured past the trunk (2.2-2.4 m): the body and its lean stand between the player and it
assert.ok(T.bodyRadius + T.lean >= T.radius + 2.1, `kindlingTree: body and lean (${(T.bodyRadius + T.lean).toFixed(2)} m) cover its boughs' reach past the trunk`);
console.log(`emberisle-kindling-figure: ok (bodyRadius ${T.bodyRadius}, lean ${T.lean}, radius ${T.radius})`);
