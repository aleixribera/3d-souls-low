'use strict';
// Shadow of War freeflow, the node half (pass 485; docs/combat-freeflow.md "Camera", "Inputs"):
//  - the zip's magnet: with a direction held and no foe in reach, the foe up to `heldReach` m further out and inside
//    `heldCone` of that direction is the one the body carries to; with nothing held, or the foe off to the side, it is not;
//  - the flank count the camera widens for (crowd.flankCount): foes engaged behind the player, within range, only.
// The camera's own easing is in the browser (solo-browser "camera"). node tests/shadow-zip-camera.cjs
require('./low-priority.cjs');
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation();
sim.start('arena', 'hollow', Array(3).fill('hollow'));
const g = name => sim.inspect().Game.update.constructor(`return ${name}`)();
const CONFIG = g('CONFIG'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), crowd = g('crowd');
const Game = sim.inspect().Game, foes = Game.enemies;
const Z = CONFIG.player.zip;
assert.ok(Z.heldReach > 0 && Z.heldCone > 0 && Z.heldCone <= Math.PI, 'the magnet is tuned');

const p = new Player(PLAYER_DEF, 0, 0, 0); p.yaw = 0;
const place = (e, x, z) => { e.x = x; e.z = z; e.y = p.y; e.update = () => {}; e.step = () => {}; };
const ahead = { x: 0, z: 1, has: true }, none = { x: 0, z: 0, has: false };

// Held forward, a single foe 7 m ahead: out of `range` (5.5), inside `heldReach` - it is zipped to.
place(foes[0], 0, 7); const far = foes[0];
const e0 = p.zipTarget(ahead, [far]);
assert.equal(e0, far, 'a direction held carries the body across a gap to the foe at 7 m');
assert.equal(p.zipTarget(none, [far]), null, 'nothing held: a foe out of range is not zipped to');

// Off to the side at 6 m: the held cone (0.5 rad) does not reach it.
place(foes[0], 6, 0);
assert.equal(p.zipTarget(ahead, [foes[0]]), null, 'a foe to the side is outside the magnet cone');

// Past the magnet's reach: 9 m ahead is beyond range + heldReach.
place(foes[0], 0, 9);
assert.equal(p.zipTarget(ahead, [foes[0]]), null, 'a foe past range + heldReach is not zipped to');

// In reach beats the magnet: a foe at 3 m wins over one at 7 m.
place(foes[0], 0, 7); place(foes[1], 0, 3);
assert.equal(p.zipTarget(ahead, [foes[0], foes[1]]), foes[1], 'the foe in plain reach is the target');

// Flank count: engaged foes behind the player (within 10 m), none ahead, none far.
const engaged = (e) => { e.fightingPlayer = () => true; return e; };
place(foes[0], 0, -3); place(foes[1], 0, 3); place(foes[2], 0, -14);
foes.forEach(engaged);
assert.equal(crowd.flankCount(foes, p, 0, CONFIG.camera.group.range), 1, 'one foe behind within range is counted; ahead and far ones are not');
place(foes[2], 2, -3);   // behind and beside: counted too
assert.equal(crowd.flankCount(foes, p, 0, CONFIG.camera.group.range), 2, 'two foes behind: full flank');
assert.equal(crowd.flankCount(foes, p, Math.PI, CONFIG.camera.group.range), 1, 'the count follows the facing (the foe now ahead counts)');
console.log('shadow-zip-camera: ok');
