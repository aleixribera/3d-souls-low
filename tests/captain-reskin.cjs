'use strict';
// Captain Brann's attacks re-skinned for Corvel (pass 231, PLAN S4b's split for the Captain; VISION "The world"): each
// attack got a new name and new effects (js/data/boss-fx.js) and kept its fight. Everything that plays is compared with
// the data before the re-skin (tests/data/captain-attacks-before.json, written from v7.255.0's attacks): timings,
// hitboxes, damage, reach, tracking, pulls, fires, phases. Only the names may change here; the look lives in BOSS_FX.
// Regenerate the snapshot only for a deliberate change to how he fights: SNAPSHOT=1 node tests/captain-reskin.cjs. Pass 242
// changed only his size, by hand in the snapshot: the world card's model (scale 1.45 to 1.6, bulk 1.25 to 1, bodyRadius 0.9).
// Pass 303: a hunched giant (scale 1.6 to 2.25, bodyRadius 1.05); the Keelhaul gave way to the Boarding Leap (regenerated).
// Pass 336: his `stature` (long legs, arms 1.12) with scale 2.25 to 2.05, by hand: as tall as before, the same reach.
// Pass 346 (regenerated): Cut the Rigging's chance .6, the Cleave and the Leap's hitstop .22 and bigger shakes, noRepeat 2.
// Pass 353 (regenerated): scale 2.05 to 2.5, every box, range, lunge, pull, grab, fire place and body radius x 2.5/2.05.
// Pass 364: his solidRadius (1.28, his bodyRadius: kept off his mast and gunwale), by hand.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'combat-arena-3d.html'), 'utf8');
const files = [...html.match(/const GAME_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const engine = new Set(['config.js', 'net-protocol.js', 'helpers.js', 'terrain.js', 'states.js', 'registries.js', 'events.js', 'world.js', 'character.js', 'player.js', 'enemy.js', 'crowd.js', 'combat.js', 'finisher.js', 'abilities.js', 'bot-navigation.js', 'bot.js', 'companions.js', 'game.js', 'game-menus.js', 'game-view.js', 'game-level.js', 'attack-anim.js']);
const V = vm.createContext(vm.constants.DONT_CONTEXTIFY);
Object.assign(V, { console, performance, THREE: { Vector3: class { constructor() { this.x = this.y = this.z = 0; } } }, THREE_ADDONS: {}, Rig: class { dispose() {} },
  location: { hash: '' }, window: { addEventListener() {} }, projectiles: { fire() {} }, bindLabel: () => '' });
for (const f of files.filter(f => engine.has(f) || f.startsWith('data/') || f.startsWith('levels/'))) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), V, { filename: f });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), V, { filename: 'validate.js' });
const G = vm.runInContext('({ ENEMY_BY_ID, ATTACK_POSES, BOSS_FX, FX_ELEMENTS, validateData })', V);
assert.deepEqual([...G.validateData({ visual: false })], [], 'the data passes the server\'s validation');

// What plays: the attack without its name (its hits' `impact` stays: it also shakes the camera and sounds a blow).
const LOOK = new Set(['name']);
const plays = v => JSON.parse(JSON.stringify(v, (k, x) => (LOOK.has(k) ? undefined : x)));
const C = G.ENEMY_BY_ID.pillagerCaptain;
const now = { attacks: Object.fromEntries(C.attacks.map(a => [a.id, plays(a)])),
  boss: plays({ ...C, attacks: undefined, description: undefined, phases: Object.fromEntries(Object.entries(C.phases).map(([k, P]) => [k, { ...P, name: undefined }])) }) };
const snap = path.join(__dirname, 'data', 'captain-attacks-before.json');
if (process.env.SNAPSHOT) { fs.writeFileSync(snap, JSON.stringify(now, null, 1) + '\n'); console.log('wrote', snap); process.exit(0); }
const before = JSON.parse(fs.readFileSync(snap, 'utf8'));
assert.deepEqual(Object.keys(now.attacks).sort(), Object.keys(before.attacks).sort(), 'the same attacks, by the same ids');
for (const id of Object.keys(before.attacks)) assert.deepEqual(now.attacks[id], before.attacks[id], `${id}: its timings, hitboxes and every number that plays are unchanged`);
assert.deepEqual(now.boss, before.boss, 'the boss plays as before (health, pace, phases, which attacks each phase uses)');

// The re-skin itself: every attack has an island name, and the effects name the island's looks.
const old = ['Dashing Thrust', 'Three Cuts', 'Overhead Cleave', 'The Hook', 'The Reaping Wheel', 'The Furrow', 'Haft Back', 'Kindling', 'The Firebrand',
  'Three Burning Cuts', 'Burning Cleave', 'Burning Furrow'];
for (const a of C.attacks) assert.ok(!old.includes(a.name), `${a.id}: renamed for Corvel (still "${a.name}")`);
const F = G.BOSS_FX.pillagerCaptain;
assert.equal(F.element, 'harbour', 'cold, he fights with the harbour\'s water');
assert.equal(F.phases.lit, 'fire', 'lit, with fire');
assert.ok(F.attacks.captainHook.rope, 'the hook hauls you in on a rope');
assert.equal(F.attacks.captainOverhead.impact, 'splash', 'the anchor drops into a splash');
assert.equal(F.attacks.captainBoard.impact, 'splash', 'the boarding leap throws up the sea where he lands');
for (const id of ['captainThrust', 'captainThrustPunish', 'captainCombo', 'captainWheel', 'captainHaftBack'])
  assert.ok(F.attacks[id] && F.attacks[id].burst > 0, `${id}: its blows throw the sea where they land`);
for (const id of ['captainKindling', 'captainFirebrand', 'captainOverheadLit', 'captainComboLit', 'captainBoardLit'])
  assert.ok((F.attacks[id] && F.attacks[id].element) === 'fire' || F.phases.lit === 'fire', `${id} burns`);
console.log(`captain re-skin: ${C.attacks.length} attacks play as before, renamed and re-dressed`);
