'use strict';
// The Bell Warden re-skinned for Hushfall, the silent monastery (pass 236, PLAN S4b; tests/captain-reskin.cjs is the
// pattern): a monk who can't stand noise, his attacks renamed for the cloister and the bell, new effects
// (js/data/boss-fx.js: element `hush`), his fight kept. Everything that plays is compared with the data before the re-skin
// (tests/data/warden-attacks-before.json, written from v7.258.0's attacks): timings, hitboxes, damage, reach, tracking,
// resonance, phases. Only names, the description and the colours (`color`, `visual`, the woken phase's `revealBurst`) may change here.
// Regenerate the snapshot only for a deliberate change to how he fights: SNAPSHOT=1 node tests/warden-reskin.cjs.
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
const C = G.ENEMY_BY_ID.bellWarden;
const now = { attacks: Object.fromEntries(C.attacks.map(a => [a.id, plays(a)])),
  boss: plays({ ...C, attacks: undefined, description: undefined, color: undefined, visual: undefined,
    phases: Object.fromEntries(Object.entries(C.phases).map(([k, P]) => [k, { ...P, name: undefined, revealBurst: undefined }])) }) };
const snap = path.join(__dirname, 'data', 'warden-attacks-before.json');
if (process.env.SNAPSHOT) { fs.writeFileSync(snap, JSON.stringify(now, null, 1) + '\n'); console.log('wrote', snap); process.exit(0); }
const before = JSON.parse(fs.readFileSync(snap, 'utf8'));
assert.deepEqual(Object.keys(now.attacks).sort(), Object.keys(before.attacks).sort(), 'the same attacks, by the same ids');
for (const id of Object.keys(before.attacks)) assert.deepEqual(now.attacks[id], before.attacks[id], `${id}: its timings, hitboxes and every number that plays are unchanged`);
assert.deepEqual(now.boss, before.boss, 'the boss plays as before (health, pace, resonance, phases, which attacks each phase uses)');

// The re-skin itself: every attack has a Hushfall name, and the effects are the monastery's.
const old = ['Bronze Sweep', 'The Hammerfall', 'The Ward Push', 'Rampart Charge', 'Backhand and Hammer', 'Sweep and Return', 'The Upswing',
  'The Answering Toll', 'The Waking', 'The Bronze Fall', 'Three Tolls', 'The Answering Peal'];
for (const a of C.attacks) assert.ok(!old.includes(a.name), `${a.id}: renamed for Hushfall (still "${a.name}")`);
const F = G.BOSS_FX.bellWarden;
assert.equal(F.element, 'hush', 'he fights with the monastery\'s muffled bronze');
assert.ok(G.FX_ELEMENTS.hush, 'the element is defined');
for (const id of ['wardenSweep', 'wardenSweepReturn', 'wardenUpswing', 'wardenPush', 'wardenCharge'])
  assert.ok(F.attacks[id] && F.attacks[id].burst > 0, `${id}: its blows ring out where they land`);
console.log(`warden re-skin: ${C.attacks.length} attacks play as before, renamed and re-dressed`);
