'use strict';
// The Antlered Hunger's attacks re-skinned for Mosshorn, the jungle island (pass 257, PLAN S4b; STORY.md 2): each attack got
// an island name and island effects (js/data/boss-fx.js, the `moss` element) and kept its fight. Everything that plays is
// compared with the data before the re-skin (tests/data/hunger-attacks-before.json, written from v7.274.0's attacks):
// timings, hitboxes, damage, reach, tracking, phases. Only the names may change here; the look lives in BOSS_FX.
// Regenerate the snapshot only for a deliberate change to how it fights: SNAPSHOT=1 node tests/hunger-reskin.cjs. Pass 257 changed
// only its drawn width, by hand in the snapshot: the card's stag (bulk 1.2 to 1).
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

// What plays: the attack without its name (its hits' `impact` stays: it also shakes the camera and sounds a blow), and
// the boss without its idle style (pass 379: drawn only; 'sway' lifted a foreleg of the four-legged stance).
const LOOK = new Set(['name', 'idle']);
const plays = v => JSON.parse(JSON.stringify(v, (k, x) => (LOOK.has(k) ? undefined : x)));
const C = G.ENEMY_BY_ID.antlered;
const now = { attacks: Object.fromEntries(C.attacks.map(a => [a.id, plays(a)])),
  boss: plays({ ...C, attacks: undefined, description: undefined, phases: Object.fromEntries(Object.entries(C.phases).map(([k, P]) => [k, { ...P, name: undefined }])) }) };
const snap = path.join(__dirname, 'data', 'hunger-attacks-before.json');
if (process.env.SNAPSHOT) { fs.writeFileSync(snap, JSON.stringify(now, null, 1) + '\n'); console.log('wrote', snap); process.exit(0); }
const before = plays(JSON.parse(fs.readFileSync(snap, 'utf8')));
assert.deepEqual(Object.keys(now.attacks).sort(), Object.keys(before.attacks).sort(), 'the same attacks, by the same ids');
for (const id of Object.keys(before.attacks)) assert.deepEqual(now.attacks[id], before.attacks[id], `${id}: its timings, hitboxes and every number that plays are unchanged`);
assert.deepEqual(now.boss, before.boss, 'the boss plays as before (health, pace, phases, which attacks each phase uses)');

// The re-skin itself: the four kept attacks have island names, and the effects are the jungle's.
const old = ['Claw Rake', 'Antler Hook', 'Rearing Pound', 'Antler Charge'];
for (const a of C.attacks) assert.ok(!old.some(o => a.name.startsWith(o)), `${a.id}: renamed for Mosshorn (still "${a.name}")`);
const F = G.BOSS_FX.antlered;
assert.equal(F.element, 'moss', 'it fights with the jungle: moss, roots and spores');
assert.ok(!Object.values(F.phases || {}).includes('fire'), 'no embers left from the old story');
for (const id of ['slam', 'slamLearned', 'leap', 'leapLearned', 'frenzy']) assert.equal(F.attacks[id] && F.attacks[id].impact, 'spores', `${id}: the floor bursts into spores and moss`);
for (const id of ['rake', 'rakeLearned', 'hook', 'hookLearned', 'charge', 'chargeLearned']) assert.ok(F.attacks[id] && F.attacks[id].burst > 0, `${id}: its blows tear up the moss where they land`);
console.log(`hunger re-skin: ${C.attacks.length} attacks play as before, renamed and re-dressed`);
