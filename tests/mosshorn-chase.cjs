'use strict';
// The chase (pass 389, js/story-chase.js; Mosshorn's big idea, docs/islands/mosshorn/sheet.md), in the engine as the game
// runs it, on Mosshorn's own data and floors, one leg played out per way of getting away:
// - the caps leg starts only once the cap bridges' fight is won; the Hunger shows (the tell), then hunts;
// - run: the player runs back up the shelf, it gives up: `run` seen, no blow taken;
// - hide: the player waits in a nook, it sniffs there and goes: `hide`, no blow;
// - roll: the player rolls through the charge (invulnerable as it meets them): `roll`; jump: off the floor: `jump`;
// - stand: caught, knocked down for CONFIG.chase.damage of the bar, nothing learned;
// - the boss's zone waits unseen and still until the last leg is run, or the player walks into the nave;
// - the boss starts its fight knowing what the legs saw (run -> its Thicket Charge, hide -> its Canopy Drop...), a new
//   body after a death again; the antlers' scene line says it in words; a save carries it.
// node tests/mosshorn-chase.cjs
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { engineContext, root } = require('../server/headless.cjs');

const ctx = engineContext({ seed: 7 });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), ctx, { filename: 'validate.js' });
const errors = vm.runInContext('validateData({ visual: false })', ctx);
assert.equal(errors.length, 0, `the game's data passes its check:\n${errors.join('\n')}`);
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'story-chase.js'), 'utf8'), ctx, { filename: 'story-chase.js' });
const run = code => { const v = vm.runInContext(code, ctx); return v === undefined || v === null || typeof v !== 'object' ? v : JSON.parse(JSON.stringify(v)); };   // this realm's arrays

// The level as the Story frame plays it: its floors, its zones (gates shut), a player body that reads like the game's.
run(`
  const T = terrainFor(MOSSHORN);
  world = { floorY: (x, z, y) => T.floorY(x, z, y), groundAt: (x, z, y) => T.floorY(x, z, y) };
  globalThis.__P = (th, r) => MOSSHORN_PLAN.P(th, r);
  globalThis.__fresh = (habits = []) => {
    Game.kind = 'level'; Game.level = MOSSHORN; Game.worldWaiting = false;
    Game.zones = MOSSHORN.gated.map(g => ({ id: g.id, trigger: g.trigger, gate: { open: false }, actors: [] }));
    const boss = new Enemy(ENEMY_BY_ID.antlered, Game.spawnSpec(MOSSHORN.gated.find(g => g.id === 'mh-hunger').enemies[0], 'gated'));
    Game.zones.find(z => z.id === 'mh-hunger').actors = [boss];
    const [x, z] = __P(44, 61);
    Game.player = { x, y: 38, z, hp: 100, maxHp: 100, hits: 0, iframes: false, air: false,
      alive() { return this.hp > 0; }, invulnerable() { return this.iframes; }, in(g) { return g === 'airborne' && this.air; },
      takeHit(s) { this.hp -= s.damage; this.hits++; this.knock = s.knock; return {}; } };
    storyChase.begin(MOSSHORN, { done: ['glimpse'], habits }, false);
    return boss;
  };
  globalThis.__step = (n, each) => { for (let i = 0; i < n; i++) { if (each) each(); storyChase.step(Game, CONFIG.step); } };
  globalThis.__win = id => { Game.zones.find(z => z.id === id).gate.open = true; };
`);
const K = run('CONFIG.chase'), dt = run('CONFIG.step');

// ---- waits for its fight; shows, then hunts ----
run('__fresh()');
run('__step(120)');
assert.equal(run('storyChase.leg'), null, 'the caps leg waits while the cap bridges are still fought');
run(`__win('mh-caps-a'); __step(1)`);
assert.equal(run('storyChase.leg && storyChase.leg.id'), 'caps-charge', 'the cap bridges won, the caps leg starts');
// (pass 456, Aleix: "I thought it was an enemy bug") it never pops in: the ground shakes first, then it leaps in
assert.equal(run('storyChase.leg.state'), 'arrive', 'the ground shakes before it comes');
run(`__step(${Math.ceil((K.arrive + K.burstTime) / dt) + 1})`);
assert.equal(run('storyChase.leg.state'), 'show', 'it bursts in, then shows and holds: the tell');
run(`__step(${Math.ceil(K.show / dt) + 2})`);
assert.notEqual(run('storyChase.leg.state'), 'show', 'after its show it comes');
// (pass 456, Aleix: "Player hides the sword???") the hunt is danger: the cutlass stays drawn through a leg
assert.ok(!run('Game.player.sheathed'), 'the sword stays in his hand while it hunts him');

// ---- run: back up the shelf toward Hat Hill, at a run ----
const runAway = `(() => { const p = Game.player, th = Math.atan2(p.x, p.z) * 180 / Math.PI - 6.8 * CONFIG.step / 64 * 180 / Math.PI, [x, z] = __P(th, 63);
  p.x = x; p.z = z; const g = world.floorY(x, z, p.y + 1); if (Number.isFinite(g)) p.y = g; })`;
run('__fresh()'); run(`__win('mh-caps-a')`);
run(`__step(60 * 30, ${runAway})`);
let r = run('({ leg: storyChase.leg, habits: storyChase.habits, done: storyChase.done, hits: Game.player.hits })');
assert.ok(r.done.includes('caps-charge') && !r.leg, `run: the leg ends (${JSON.stringify(r.leg)})`);
assert.deepEqual(r.habits, ['run'], 'run: it saw you run');
assert.equal(r.hits, 0, 'run: no blow taken');

// ---- hide: into the nook behind the fight, and wait ----
run('__fresh()'); run(`__win('mh-caps-a')`);
run(`(() => { const h = MOSSHORN.story.chase.legs.find(l => l.id === 'caps-charge').hide[1]; Game.player.x = h.at[0]; Game.player.z = h.at[2]; Game.player.y = h.at[1]; })()`);
run(`__step(60 * 20)`);
r = run('({ leg: storyChase.leg, habits: storyChase.habits, done: storyChase.done, hits: Game.player.hits })');
assert.deepEqual(r.habits, ['hide'], 'hide: it saw you hide');
assert.ok(r.done.includes('caps-charge'), 'hide: it gives up and the leg ends');
assert.equal(r.hits, 0, 'hide: no blow taken');

// ---- (pass 456) it goes by its own choice: a call, then bounds off, fading only once far off, never a pop ----
run('__fresh()'); run(`__win('mh-caps-a')`);
const gone = run(`(() => { let called = 0, bounds = 0, fadeAt = null, minFade = 1; const o1 = events.on('chaseCall', () => called++), o2 = events.on('chaseBound', () => bounds++);
  for (let i = 0; i < 60 * 40 && (storyChase.leg !== null || i === 0); i++) {
    const L = storyChase.leg, p = Game.player;
    if (L && L.state === 'leave' && fadeAt === null) { const c = storyChase.__leg(); if (c.fade < 1) fadeAt = Math.hypot(c.x - p.x, c.z - p.z); }
    if (L && L.state === 'aim') { storyChase.__leave(); }
    storyChase.step(Game, CONFIG.step);
  }
  return { called, bounds, fadeAt }; })()`);
assert.ok(gone.called >= 1, `it calls as it goes (${JSON.stringify(gone)})`);
assert.ok(gone.bounds >= 1, `it bounds off, landing by landing (${JSON.stringify(gone)})`);
assert.ok(gone.fadeAt !== null && gone.fadeAt >= K.goneAt - 0.5, `it fades only once far off (${JSON.stringify(gone)})`);

// ---- stand: caught; roll and jump through the charge ----
function meet(how) {
  run('__fresh()'); run(`__win('mh-caps-a')`);
  const out = run(`(() => { let rushes = 0, was = null, hp0 = Game.player.hp;
    for (let i = 0; i < 60 * 30 && storyChase.leg !== null || i === 0; i++) {
      const L = storyChase.leg, p = Game.player;
      if (L && L.state === 'rush' && was !== 'rush') rushes++;
      const d = L ? Math.hypot(L.x - p.x, L.z - p.z) : 99;
      p.iframes = '${how}' === 'roll' && L && L.state === 'rush' && d < 4;
      p.air = '${how}' === 'jump' && L && L.state === 'rush' && d < 4;
      if (p.air) p.y = 38 + 1; else p.y = world.floorY(p.x, p.z, 39);
      was = L && L.state;
      storyChase.step(Game, CONFIG.step);
    }
    return { rushes, habits: storyChase.habits, hits: Game.player.hits, lost: hp0 - Game.player.hp, done: storyChase.done };
  })()`);
  return out;
}
r = meet('stand');
assert.equal(r.hits, 1, `stand: the charge meets you once (${JSON.stringify(r)})`);
assert.ok(Math.abs(r.lost - 100 * K.damage) < 1e-6, `stand: it takes ${K.damage} of the bar`);
assert.deepEqual(r.habits, [], 'stand: caught, it learned no way out');
r = meet('roll');
assert.equal(r.hits, 0, `roll: no blow (${JSON.stringify(r)})`);
assert.equal(r.rushes, 2, 'roll: it charges its two charges');
assert.deepEqual(r.habits, ['roll'], 'roll: it saw you roll');
r = meet('jump');
assert.equal(r.hits, 0, `jump: no blow (${JSON.stringify(r)})`);
assert.deepEqual(r.habits, ['jump'], 'jump: it saw you jump');

// ---- (pass 394) a blow at it glances, once a swing, while it is near; never from afar ----
const glance = run(`(() => { __fresh(); __win('mh-caps-a'); __step(${Math.ceil((K.arrive + K.burstTime + K.show) / dt) + 2}); let n = 0; const off = events.on('chaseGlance', () => n++);
  const L = storyChase.leg, p = Game.player, out = {};
  p.hitbox = { a: 1 }; __step(1); out.far = n;
  p.x = L.x + 2; p.z = L.z; p.y = L.y; __step(1); __step(1); out.near = n;
  p.hitbox = { b: 1 }; __step(1); out.next = n;
  if (typeof off === 'function') off(); p.hitbox = null; return out; })()`);
assert.deepEqual(glance, { far: 0, near: 1, next: 2 }, `a swing near it glances once, a far one never (${JSON.stringify(glance)})`);
assert.ok(run(`(() => { const T = MOSSHORN.story.chase.told; return T.warn.length <= 40 && T.glance.length <= 40; })()`), 'the notices are short');

// ---- the boss waits unseen; then starts knowing what the legs fed it ----
// Before its antlers scene its caps are dark; in it they light one each `gap` s from `at` s; once played, a body knows it all.
run(`storyRun = { run: { played: new Set() } }`);
const reveal = run(`(() => { const b = __fresh(['run', 'hide']), R = MOSSHORN.story.chase.reveal, o = [];
  __step(2); o.push(b.learned.length);
  const cut = { id: R.scene };
  for (let t = 0; t < R.at + R.gap * 2.5; t += CONFIG.step) { storyChase.scene(cut, CONFIG.step); o.push(b.learned.length); }
  return { before: o[0], first: o.indexOf(1) * CONFIG.step, second: o.indexOf(2) * CONFIG.step, end: o[o.length - 1], R }; })()`);
assert.equal(reveal.before, 0, 'its caps dark until its antlers scene');
assert.ok(Math.abs(reveal.first - reveal.R.at) < 0.05 && Math.abs(reveal.second - reveal.R.at - reveal.R.gap) < 0.05, `in it, one cap at ${reveal.first.toFixed(2)} s, the next at ${reveal.second.toFixed(2)} s`);
assert.equal(reveal.end, 2, 'both lit by the end of the scene');
run(`storyRun.run.played.add('mh-antlers')`);
const boss = run(`(() => { const b = __fresh(['run', 'hide']); __step(2); return { offstage: b.offstage, learned: [...b.learned] }; })()`);
assert.equal(boss.offstage, true, 'the boss waits (never acting) while legs are left');
assert.deepEqual(boss.learned.sort(), ['charge', 'leap'], 'run and hide: it knows its Thicket Charge and Canopy Drop from the start');
assert.equal(run('storyChase.told()'), 'It remembers how you got away: you ran and you hid.', 'the antlers scene says it');
assert.equal(run(`storyChase.fill('{chase}')`), run('storyChase.told()'), 'a line\'s {chase} is filled');
run(`(() => { Game.player.x = 10; Game.player.z = 0; Game.player.y = 1.2; __step(1); })()`);
assert.equal(run(`Game.zones.find(z => z.id === 'mh-hunger').actors[0].offstage`), false, 'the player in the nave: the boss acts');
// In the nave with a leg running (it hunts you to the temple): the leg ends there, every leg counted, no second hunter.
const cut = run(`(() => { __fresh(['run']); __win('mh-caps-a'); __step(10); const was = storyChase.leg && storyChase.leg.id;
  Game.player.x = 10; Game.player.z = 0; Game.player.y = 1.2; __win('mh-wreck'); __step(5);
  return { was, leg: storyChase.leg, done: storyChase.done.length, legs: MOSSHORN.story.chase.legs.length, off: Game.zones.find(z => z.id === 'mh-hunger').actors[0].offstage }; })()`);
assert.ok(cut.was === 'caps-charge' && cut.leg === null && cut.done === cut.legs && cut.off === false, `walking into the nave ends the chase: ${JSON.stringify(cut)}`);
run(`(() => { storyChase.begin(MOSSHORN, { done: MOSSHORN.story.chase.legs.map(l => l.id), habits: ['roll'] }, false); })()`);
assert.equal(run('storyChase.released'), true, 'every leg run (a save at the temple door): the boss stands free');
const again = run(`(() => { const z = Game.zones.find(z => z.id === 'mh-hunger'); z.actors = [new Enemy(ENEMY_BY_ID.antlered, Game.spawnSpec(MOSSHORN.gated.find(g => g.id === 'mh-hunger').enemies[0], 'gated'))]; __step(1); return [...z.actors[0].learned]; })()`);
assert.deepEqual(again, ['rake'], 'a fresh body (after a death) is fed again: roll -> its Moss Rake');
assert.deepEqual(run('storyChase.saved()'), { done: run('MOSSHORN.story.chase.legs.map(l => l.id)'), habits: ['roll'] }, 'the save carries the legs and habits');
run(`storyChase.begin(MOSSHORN, null, true)`);
run(`__win('mh-caps-a'); __step(10)`);
assert.equal(run('storyChase.leg'), null, 'online: no chase');

// ---- the validator refuses a broken chase ----
const broken = run(`(() => { const C = MOSSHORN.story.chase, keep = JSON.stringify(C), out = [];
  const tryIt = f => { f(C); out.push(validateData({ visual: false }).filter(e => /chase/.test(e)).length); Object.assign(C, JSON.parse(keep)); };
  tryIt(c => { c.boss = 'nowhere'; });
  tryIt(c => { c.learns = { swim: 'charge' }; });
  tryIt(c => { c.legs[1].path = [[0, 99, 0]]; });
  tryIt(c => { c.legs[1].after = 'mh-nope'; });
  tryIt(c => { c.stalk = { speed: 9, burst: 5, at: 9 }; });
  return out; })()`);
assert.ok(broken.every(n => n > 0), `the check refuses each broken chase: ${broken}`);
console.log('mosshorn-chase: ok');
