'use strict';
// Big Bertil's attacks re-skinned for Hook Rock, the prison island (pass 261, PLAN S4b; STORY.md 3; he was the Giant
// Skeleton): each attack got an island name and island effects (js/data/boss-fx.js, the `gaol` and `lamp` elements) and
// kept his fight. Everything that plays is compared with the data before the re-skin (tests/data/bertil-attacks-before.json,
// written from v7.278.0's attacks): timings, hitboxes, damage, reach, tracking, phases. Only names and what a phase reveals
// may change; the look lives in BOSS_FX. Regenerate the snapshot only for a deliberate change to how he fights:
// SNAPSHOT=1 node tests/bertil-reskin.cjs. Pass 261 changed by hand in the snapshot: his model (bigBertil), his body's room (bodyRadius 1.4: his belly, so you stand beside him, not in him), his drawn width (bulk 1.2 to 1, the
// card's) and the grip's lift (the cage hand lifts you to his face, 5 m up: GRIP.at).
// Pass 289 (the boss rework) added his own thrust, giantKeyhole (Through the Keyhole), to both phases.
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
const LOOK = new Set(['name', 'reveal', 'revealBurst']);
const plays = v => JSON.parse(JSON.stringify(v, (k, x) => (LOOK.has(k) ? undefined : x)));
const C = G.ENEMY_BY_ID.giant;
const now = { attacks: Object.fromEntries(C.attacks.map(a => [a.id, plays(a)])),
  boss: plays({ ...C, attacks: undefined, description: undefined, phases: Object.fromEntries(Object.entries(C.phases).map(([k, P]) => [k, { ...P, name: undefined }])) }) };
const snap = path.join(__dirname, 'data', 'bertil-attacks-before.json');
if (process.env.SNAPSHOT) { fs.writeFileSync(snap, JSON.stringify(now, null, 1) + '\n'); console.log('wrote', snap); process.exit(0); }
const before = JSON.parse(fs.readFileSync(snap, 'utf8'));
assert.deepEqual(Object.keys(now.attacks).sort(), Object.keys(before.attacks).sort(), 'the same attacks, by the same ids');
for (const id of Object.keys(before.attacks)) assert.deepEqual(now.attacks[id], before.attacks[id], `${id}: its timings, hitboxes and every number that plays are unchanged`);
assert.deepEqual(now.boss, before.boss, 'the boss plays as before (health, pace, phases, which attacks each phase uses)');

// The re-skin itself: every attack has a Hook Rock name, the effects are the prison yard's, and the figure is the gaoler's.
const old = ['Club Sweep', 'Stomp', 'The Long Claw', 'Gaol Slam', 'The Taking', 'Club and Claw', 'Claw and Taking', 'The Gathering', 'The Reaching Hand', 'The Bonewheel', 'Pit Stomps'];
for (const a of C.attacks) assert.ok(!old.includes(a.name), `${a.id}: renamed for Hook Rock (still "${a.name}")`);
assert.ok(!/skeleton|dead|bone/i.test(C.name + C.description + Object.values(C.phases).map(P => P.name || '').join()), 'no undead left in his name, description or phases');
assert.equal(C.model, 'bigBertil');
const F = G.BOSS_FX.giant;
assert.equal(F.element, 'gaol', 'he fights with the prison yard: lime-white whitewash and iron');
assert.equal(F.phases.gathered, 'lamp', 'lit, the lighthouse lamp');
for (const id of ['stomp', 'giantSlam', 'giantGathering', 'giantPitStomps', 'giantReach']) assert.equal(F.attacks[id].impact, 'lime', `${id}: the flagstones break into lime dust`);
for (const id of ['sweep', 'giantClaw', 'giantWheel']) assert.ok(F.attacks[id].burst > 0, `${id}: knocks lime off where it lands`);
console.log(`bertil re-skin: ${C.attacks.length} attacks play as before, renamed and re-dressed for Hook Rock`);
