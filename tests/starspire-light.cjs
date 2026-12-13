'use strict';
// The light, Starspire's rule (pass 447; js/lamp-light.js, docs/story/starspire-progress.md "The one big idea"): a
// reflection (a def's `glass`) is hurt only where a lamp's beam falls on it. Out of every light a blow rings off it
// (blocked, no damage, no crack, no stun) and it still turns to fight; in the light the same blow lands. A lamp sweeps on
// one clock, so the same foe is lit and dark by turns; the Lamplighter carries his own lamp: he is solid only to a blow
// struck from inside it (his front), and lights the reflections it falls on. The server steps the clock and tells it to
// every browser (`lamps`); a browser takes it (`present`). Through the server's simulation, as online; Game.update alone.
// node tests/starspire-light.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 7 }), g = name => sim.inspect().fn('return ' + name)();
sim.start('level', 'starspire');
const Game = sim.inspect().Game, L = g('lampLight'), ES = g('ES'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events'), CONFIG = g('CONFIG');
const dt = 1 / 60;
const zone = Game.zones.find(z => z.id === 'ss-jetty'), foe = Game.enemies.find(e => e.zone === zone.id && e.def.glass);
assert.ok(zone.lamps && zone.lamps.length && foe, 'the jetty: a lamp and a reflection');
const p = new Player(PLAYER_DEF, foe.x, foe.z - 2, 0, foe.y); p.hp = p.maxHp = 1e9;
foe.wake(p);

// The lamp sweeps: over one turn the reflection is lit and dark by turns.
L.reset();
const seen = []; let tellings = 0; events.on('lamps', () => tellings++);
const turn = 2 * Math.PI / Math.abs(zone.lamps[0].turn);
for (let t = 0; t < turn; t += dt) { L.update(Game, dt, true); seen.push(L.lit(foe, Game, p)); }
const lit = seen.filter(Boolean).length;
assert.ok(lit > 0 && lit < seen.length, `the beam passes over it: lit ${(lit / seen.length * 100).toFixed(0)}% of a turn`);
assert.ok(tellings >= Math.floor(turn / CONFIG.lamps.sync) - 1, `the server tells its clock (${tellings} times in ${turn.toFixed(1)} s)`);

// A blow in the dark rings off; the same blow in the light lands.
const strike = { damage: 30, poise: 10, knock: 1, attackId: 'light1' };
const toDark = () => { for (let i = 0; i < 6000 && L.lit(foe, Game, p); i++) L.update(Game, dt); };
const toLight = () => { for (let i = 0; i < 6000 && !L.lit(foe, Game, p); i++) L.update(Game, dt); };
const glances = []; events.on('glassGlance', d => glances.push(d));
toDark(); foe.setState(ES.CHASE); let hp = foe.hp;
let r = foe.takeHit(strike, p);
assert.ok(r.blocked && r.glance && foe.hp === hp && glances.length === 1, 'in the dark: the blow rings off the glass, nothing lands');
r = foe.takeHit({ ...strike, stun: true }, p);
assert.ok(r.blocked && foe.state !== ES.STUN && foe.hp === hp, 'in the dark: a stun takes nothing');
r = foe.takeHit({ ...strike, riposte: true }, p);
assert.ok(r.blocked && !(foe.cracks > 0) && foe.hp === hp, 'in the dark: a counter cracks no guard');
toLight(); foe.setState(ES.CHASE); hp = foe.hp; foe.mash = 0;
r = foe.takeHit(strike, p);
assert.ok(!r.blocked && foe.hp < hp, `in the light: the blow lands (${hp} to ${foe.hp})`);
// Not glass: never asked (a boss, any other foe).
const vesper = Game.enemies.find(e => e.def.id === 'vesper' || (e.isBoss && e.isBoss()));
assert.ok(!vesper || L.lit(vesper, Game, p), 'a boss is never glass');

// The Lamplighter: solid to a blow from his front (inside his own beam), glass from behind; his light makes others real.
const oz = Game.zones.find(z => z.id === 'ss-orrery'), ll = Game.enemies.find(e => e.zone === oz.id && e.def.glass.carry);
assert.ok(ll && !oz.lamps, 'the orrery: the Lamplighter, and no lamp but his');
const ahead = (d, side = 0) => ({ x: ll.x + Math.sin(ll.yaw) * d + Math.cos(ll.yaw) * side, z: ll.z + Math.cos(ll.yaw) * d - Math.sin(ll.yaw) * side, y: ll.y });
assert.ok(L.lit(ll, Game, ahead(3)), 'struck from his front: real');
assert.ok(!L.lit(ll, Game, ahead(-3)), 'struck from behind: glass');
const gl = Game.enemies.find(e => e.zone === oz.id && e !== ll);
const at = ahead(5); gl.x = at.x; gl.z = at.z;
assert.ok(L.lit(gl, Game, null), 'a reflection his lamp falls on is real');
const back = ahead(-6); gl.x = back.x; gl.z = back.z;
assert.ok(!L.lit(gl, Game, null), 'one behind him is glass');
// With him down and no lamp in the court, nothing is left to light them: his glass is only glass, the fight can end.
const llState = ll.state; ll.state = ES.DEAD;
assert.ok(!ll.alive() && L.lit(gl, Game, null), 'his lamp out, the court reflections can be broken');
ll.state = llState;
// The server allows a claim the beam's turn over CONFIG.lamps.lag s: an edge the browser drew lit still lands.
assert.ok(CONFIG.lamps.lag > 0 && /lampLight\.slack = CONFIG\.lamps\.lag/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'game', 'lobby-sim.js'), 'utf8')), 'the server sets the slack');
{ const was = L.slack; assert.ok(was === CONFIG.lamps.lag, 'the server host judges with the slack'); L.slack = 0; L.reset(); toLight(); const edge = () => L.litNow(foe, Game, p); let n = 0; while (edge() && n < 6000) { L.update(Game, dt); n++; }
  L.slack = was; const kept = edge(); assert.ok(kept, 'just past the edge, the server still counts it lit'); }

// The linger (owner, pass 447): a beam that leaves a foe keeps it real for L.linger s, then it glances in the dark again.
{ L.reset(); toLight(); let n = 0; while (L.litNow(foe, Game, p) && n < 6000) { L.update(Game, dt); n++; }
  const left = L.time;
  assert.ok(!L.litNow(foe, Game, p) && L.lit(foe, Game, p), 'the beam has left the foe: it is real still');
  while (L.time - left < L.linger - 2 * dt) { L.update(Game, dt); assert.ok(L.lit(foe, Game, p), `lingering ${(L.time - left).toFixed(2)} s after the beam: real`); }
  let m = 0; while (L.lit(foe, Game, p) && m < 600) { L.update(Game, dt); m++; }
  const gone = L.time - left;
  assert.ok(gone >= L.linger - 1e-6 && gone <= L.linger + 2 * dt, `the linger ends at ${L.linger} s (ended at ${gone.toFixed(2)} s)`);
  foe.setState(ES.CHASE); hp = foe.hp; glances.length = 0;
  r = foe.takeHit(strike, p);
  assert.ok(r.blocked && r.glance && foe.hp === hp && glances.length === 1, 'after the linger: the blow rings off the glass again');
}

// A browser takes the server's clock.
const was = L.time; L.present({ time: was + 3 }); assert.ok(Math.abs(L.time - was - 3) < 1e-9, 'a browser takes the server\'s lamp clock');
// Both hosts step it: alone (Game.update) and the server's level step (js/lobby-sim.js), and the browser between clocks.
const src = f => fs.readFileSync(path.join(__dirname, '..', 'src', 'game', f), 'utf8');
assert.ok(/lampLight\.update\(this, dt\)/.test(src('game.js')) && /lampLight\.update\(Game, CONFIG\.step, true\)/.test(src('lobby-sim.js'))
  && /lampLight\.present\(d\)/.test(src('multiplayer.js')), 'the lamps turn alone, on the server, and each browser takes its clock');
assert.ok(/bounces: res\.blocked && !res\.opened && !res\.glance \}/.test(src('combat.js')) && /if \(res\.bounces\) bounced = e/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'sim', 'combat', 'resolve.ts'), 'utf8')), 'a glance does not bounce the blade back');
assert.ok(/const dark = e\.def\.glass && typeof lampLight/.test(src('multiplayer.js')) && /'glassGlance' && Game\.kind/.test(src('lobby-sim.js')), 'a browser predicts the ring off the glass; the server sends it');
console.log(`starspire-light: lit ${(lit / seen.length * 100).toFixed(0)}% of a turn, a glance in the dark, a landed blow in the light, the Lamplighter real only before him: ok`);
