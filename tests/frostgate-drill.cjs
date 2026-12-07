'use strict';
// The drill, Frostgate's rule (pass 431; js/drill.js, docs/story/frostgate-progress.md "The big idea"): a rank of marines
// forms a line facing the player, marches on its drummer's count, and on the count's last beat every marine in reach
// strikes the same volley at once (one tell, one answer for the line); its shield wall holds while the rank stands; its
// drummer down, the rank breaks: every marine reels and fights on loose, unguarded.
// Through the server's simulation (js/lobby-sim.js steps the drill for a party); Game.update steps it alone.
// node tests/frostgate-drill.cjs
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation({ seed: 5 }), g = name => sim.inspect().Game.update.constructor('return ' + name)();
sim.start('level', 'frostgate');
const Game = sim.inspect().Game, drill = g('drill'), ES = g('ES'), Player = g('Player'), PLAYER_DEF = g('PLAYER_DEF'), events = g('events');
const dt = 1 / 60, zone = Game.zones.find(z => z.id === 'fg-landing'), D = zone.drill;
const foes = Game.enemies.filter(e => e.zone === zone.id), M = foes.filter(e => e.def.drill.role === 'rank'), C = foes.find(e => e.def.drill.role === 'caller');
assert.ok(M.length >= 2 && C && M.every(e => e.rank === C.rank), 'the landing: a rank of marines and its drummer');

// The player stands still in front of the line, on the far side from its drummer.
const ax = M.reduce((s, e) => s + e.x, 0) / M.length, az = M.reduce((s, e) => s + e.z, 0) / M.length;
const ux = (ax - C.x) / Math.hypot(ax - C.x, az - C.z), uz = (az - C.z) / Math.hypot(ax - C.x, az - C.z);
const p = new Player(PLAYER_DEF, ax + ux * 8, az + uz * 8, 0, M[0].y); p.hp = p.maxHp = 1e9;
const heard = { drillBeat: [], drillVolley: [], drillBroken: [] };
for (const k of Object.keys(heard)) events.on(k, q => heard[k].push({ ...q, t }));
let t = 0;
const step = n => { for (let i = 0; i < n; i++) { t += dt; for (const e of foes) if (e.alive()) e.update(dt, p); drill.update(Game, dt, p); } };
for (const e of foes) e.wake(p);
step(Math.ceil((D.beat * D.count * 3) / dt));

const R = drill.rankState(Game, zone.id, C.rank);
assert.ok(R && R.on && !R.broken, 'the rank formed up');
const beats = heard.drillBeat.filter(b => b.rank === C.rank);
assert.ok(beats.length >= D.count * 2, `it keeps its drummer's count (${beats.length} beats)`);
const gaps = beats.slice(1).map((b, i) => b.t - beats[i].t);
assert.ok(gaps.every(x => Math.abs(x - D.beat) < 2 * dt), 'on an even beat');
const d0 = Math.hypot(p.x - ax, p.z - az), d1 = Math.hypot(p.x - R.ax, p.z - R.az);
assert.ok(d1 < d0 - D.step && d1 >= D.hold - 0.01, `it marched up to him and held (${d0.toFixed(1)} m to ${d1.toFixed(1)} m)`);
assert.ok(heard.drillVolley.length >= 1, 'the count called a volley');
const v = heard.drillVolley[0];
assert.ok(v.enemies.length >= 2, `the whole line strikes at once (${v.enemies.length} marines)`);
assert.ok(beats.some(b => b.count === D.count && Math.abs(b.t - v.t) < dt / 2), 'the volley falls on the count\'s last beat');
assert.ok(heard.drillVolley.length >= 2 ? heard.drillVolley[1].attack !== v.attack : true, 'the next volley is the other one');
assert.ok(M.every(e => drill.holds(e, Game)), 'the shield wall holds while the rank stands');

// The line bends round him but never wraps (pass 486, Frostgate's "call wrap"): every marine's place in the line stands no
// nearer him than 0.75 of the hold, measured along the line's own depth (uncapped, the ends' places stood 2.8 m off at 4.5 m).
{
  const depth = (x, z) => { const a = R.ax - p.x, b = R.az - p.z, L = Math.hypot(a, b) || 1; return ((x - p.x) * a + (z - p.z) * b) / L; };
  let nearest = Infinity, checked = 0;
  for (const e of M) {
    const at = drill.placeOf(Game, e);
    if (!at) continue;
    nearest = Math.min(nearest, depth(at[0], at[1])); checked++;
  }
  assert.ok(checked >= 2 && nearest >= D.hold * 0.75 - 1e-6, `the line's ends never wrap round him (nearest place ${nearest.toFixed(2)} m, hold ${D.hold} m, ${checked} marines)`);
}
// The landing's line is three marines, its ends never bent far enough to meet the cap: so the same rule on a fight with a
// rank of four (its ends stand 4.2 m out, a 1.68 m bend uncapped), a player stood in front of it on the far side from its drummer.
{
  const marinesOf = (z, name) => z.actors.filter(a => a.def.drill && a.def.drill.role === 'rank' && a.rank === name).length;
  const Z = Game.zones.find(z => z.drill && z.actors.some(a => a.rank != null && marinesOf(z, a.rank) >= 4));
  assert.ok(Z, 'a fight with a rank of four marines');
  const name = Z.actors.find(a => a.rank != null && marinesOf(Z, a.rank) >= 4).rank;
  const Fs = Z.actors.filter(e => e.alive()), MR = Fs.filter(e => e.def.drill.role === 'rank' && e.rank === name), CR = Fs.find(e => e.def.drill.role === 'caller' && e.rank === name);
  const cx = MR.reduce((s, e) => s + e.x, 0) / MR.length, cz = MR.reduce((s, e) => s + e.z, 0) / MR.length, ul = Math.hypot(cx - CR.x, cz - CR.z);
  const q = new Player(PLAYER_DEF, cx + (cx - CR.x) / ul * 8, cz + (cz - CR.z) / ul * 8, 0, MR[0].y); q.hp = q.maxHp = 1e9;
  for (const e of Fs) e.wake(q);
  for (let i = 0; i < Math.ceil(Z.drill.beat * Z.drill.count * 3 / dt); i++) {
    for (const e of Fs) if (e.alive()) e.update(dt, q);
    drill.update(Game, dt, q);
  }
  const RR = drill.rankState(Game, Z.id, MR[0].rank);
  assert.ok(RR && RR.on, 'the four-marine rank formed up');
  const a = RR.ax - q.x, b = RR.az - q.z, L = Math.hypot(a, b) || 1;
  const places = MR.map(e => drill.placeOf(Game, e)).filter(Boolean);
  const near = Math.min(...places.map(([x, z]) => ((x - q.x) * a + (z - q.z) * b) / L));
  assert.ok(places.length >= 4 && near >= Z.drill.hold * 0.75 - 1e-6, `a four-marine line's ends never wrap round him (nearest place ${near.toFixed(2)} m, hold ${Z.drill.hold} m, ${places.length} marines)`);
}

// Its drummer down: the rank breaks.
C.hp = 0; C.setState(ES.DEAD);

// Its drummer down: the rank breaks.
C.hp = 0; C.setState(ES.DEAD);
step(1);
assert.equal(heard.drillBroken.length, 1, 'the rank breaks once');
assert.ok(drill.rankState(Game, zone.id, C.rank).broken && M.every(e => !drill.holds(e, Game)), 'its shield wall gone');
assert.ok(M.filter(e => e.alive()).every(e => e.state === ES.STAGGER || e.state === ES.ACTIVE || e.state === ES.RECOVER), 'its marines reel, a volley winding up dropped (a blow already loosed lands)');
const beatsOf = () => heard.drillBeat.filter(b => b.zone === zone.id && b.rank === C.rank).length;
const before = beatsOf(); step(Math.ceil(D.beat * D.count / dt));
assert.equal(beatsOf(), before, 'no count without its drummer');

// A marine placed loose (no rank) has no shield wall: the weak crowd foe.
const loose = Game.enemies.find(e => e.def.drill && e.def.drill.role === 'rank' && e.rank == null);
assert.ok(loose && !drill.holds(loose, Game), 'a loose marine fights unguarded');
// A rank respawned without its drummer (he stayed down: a lantern rest, a rejoin) stands broken, not walled for good.
{
  const zb = Game.zones.find(z => z.id === 'fg-bastion'), caller = zb.actors.find(e => e.def.drill.role === 'caller');
  zb.actors = zb.actors.filter(e => e !== caller);
  const was = heard.drillBroken.length; drill.update(Game, dt, p);
  assert.ok(drill.rankState(Game, zb.id, caller.rank).broken && zb.actors.filter(e => e.rank === caller.rank).every(e => !drill.holds(e, Game)), 'a rank back without its drummer stands broken');
  assert.equal(heard.drillBroken.length, was, 'quietly: nobody saw it break');
}
console.log(`frostgate-drill: ${beats.length} beats, ${heard.drillVolley.length} volleys (${heard.drillVolley.map(q => `${q.attack} x${q.enemies.length}`).join(', ')}), marched ${d0.toFixed(1)} to ${d1.toFixed(1)} m, broke on its drummer: ok`);
