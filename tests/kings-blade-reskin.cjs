'use strict';
// The King's Blade's attacks re-skinned for Frostgate, the navy's winter fortress (pass 269, PLAN S4b; STORY.md 5; he
// was the champion's burned-out memory): each attack got a navy name and Frostgate's effects (js/data/boss-fx.js, the
// `parade` and `frost` elements) and kept his fight. Everything that plays is compared with the data before the re-skin
// (tests/data/kings-blade-attacks-before.json, written from v7.284.0's attacks): timings, hitboxes, damage, reach,
// tracking, phases. Only names, what a phase reveals and whether it burns may change; the look lives in BOSS_FX.
// Regenerate the snapshot only for a deliberate change to how he fights: SNAPSHOT=1 node tests/kings-blade-reskin.cjs.
// Pass 269 changed by hand in the snapshot: his size (scale 1.4 to the player's, the one boss your size: STORY.md 5).
// Pass 291 regenerated it for the rework: Parade Drill's first cut and Count of Three's third held (`hold`), the Long Lunge
// running on into the drill (`followUps`), scale 1.05 (a tall man, still the one boss near your size).
// Pass 434 regenerated it for Frostgate: Running the Ice (skateCut) added to both phases, scale 1.2 and radius 0.66 (a big
// man), the Salute's blade lifted (pitches through tools/weapon-probe.cjs).
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'combat-arena-3d.html'), 'utf8');
const files = [...html.match(/const GAME_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+\.js)'/g)].map(m => m[1]);
const engine = new Set(['config.js', 'net-protocol.js', 'helpers.js', 'terrain.js', 'states.js', 'registries.js', 'events.js', 'world.js', 'character.js', 'player.js', 'enemy.js', 'crowd.js', 'combat.js', 'finisher.js', 'abilities.js', 'bot-navigation.js', 'bot.js', 'game.js', 'game-menus.js', 'game-view.js', 'game-level.js', 'attack-anim.js']);
const V = vm.createContext(vm.constants.DONT_CONTEXTIFY);
Object.assign(V, { console, performance, THREE: { Vector3: class { constructor() { this.x = this.y = this.z = 0; } } }, THREE_ADDONS: {}, Rig: class { dispose() {} },
  location: { hash: '' }, window: { addEventListener() {} }, projectiles: { fire() {} }, bindLabel: () => '' });
for (const f of files.filter(f => engine.has(f) || f.startsWith('data/') || f.startsWith('levels/'))) vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), V, { filename: f });
vm.runInContext(fs.readFileSync(path.join(root, 'js', 'validate.js'), 'utf8'), V, { filename: 'validate.js' });
const G = vm.runInContext('({ ENEMY_BY_ID, ATTACK_POSES, BOSS_FX, FX_ELEMENTS, validateData })', V);
assert.deepEqual([...G.validateData({ visual: false })], [], 'the data passes the server\'s validation');

// What plays: the attack without its name (its hits' `impact` stays: it also shakes the camera and sounds a blow).
const LOOK = new Set(['name', 'reveal', 'revealBurst', 'ignite', 'color', 'visual']);
const plays = v => JSON.parse(JSON.stringify(v, (k, x) => (LOOK.has(k) ? undefined : x)));
const C = G.ENEMY_BY_ID.kingsBlade;
const now = { attacks: Object.fromEntries(C.attacks.map(a => [a.id, plays(a)])),
  boss: plays({ ...C, attacks: undefined, description: undefined, phases: Object.fromEntries(Object.entries(C.phases).map(([k, P]) => [k, { ...P, name: undefined }])) }) };
const snap = path.join(__dirname, 'data', 'kings-blade-attacks-before.json');
if (process.env.SNAPSHOT) { fs.writeFileSync(snap, JSON.stringify(now, null, 1) + '\n'); console.log('wrote', snap); process.exit(0); }
const before = JSON.parse(fs.readFileSync(snap, 'utf8'));
assert.deepEqual(Object.keys(now.attacks).sort(), Object.keys(before.attacks).sort(), 'the same attacks, by the same ids');
for (const id of Object.keys(before.attacks)) assert.deepEqual(now.attacks[id], before.attacks[id], `${id}: its timings, hitboxes and every number that plays are unchanged`);
assert.deepEqual(now.boss, before.boss, 'the boss plays as before (health, pace, phases, which attacks each phase uses)');

// The re-skin itself: every attack has a navy name, the effects are Frostgate's, and the figure is the navy ace's.
const old = ['The Oath Guard', 'The Answer', 'Keeping the River', "The King's Reach", 'The Shield Wall', "The Crown's Weight", 'Gives Ground', 'The Turn',
  "The Shield's Rim", 'The Torch Taken Up', 'Corvel Burns', "The Hunger's Cuts", 'The Ember Leaps', 'The Shield Burns'];
for (const a of C.attacks) assert.ok(!old.includes(a.name), `${a.id}: renamed for Frostgate (still "${a.name}")`);
assert.ok(!/\b(ember|hunger|torch|burn\w*|ash)\b/i.test(C.name + C.description + Object.values(C.phases).map(P => P.name || '').join()), 'no fire or hunger left in his name, description or phases');
assert.ok(!Object.values(C.phases).some(P => P.ignite), 'he never burns: Frostgate freezes');
assert.equal(JSON.stringify(C.phases.emberWorn.reveal), '["frost"]', 'his second phase grows the rime over his shield');
assert.ok(C.scale >= 0.9 && C.scale <= 1.3, `a man's shape, never a giant: the duel stays a duel (scale ${C.scale})`);   // (pass 434) 1.2: big, not a giant
const F = G.BOSS_FX.kingsBlade;
assert.equal(F.element, 'parade', 'he fights with the fortress: cold steel and snow');
assert.equal(F.phases.emberWorn, 'frost', 'past half, the frost');
for (const [id, fx] of Object.entries(F.attacks)) assert.ok(!['fire', 'blaze', 'ember'].includes(fx.element) && fx.impact !== 'blaze', `${id}: no fire left`);
for (const id of ['crownsWeight', 'torchTaken', 'corvel', 'emberLeap', 'shieldBurns']) assert.equal(F.attacks[id].impact, 'rime', `${id}: the ice breaks into rime`);
console.log(`king's blade re-skin: ${C.attacks.length} attacks play as before, renamed and re-dressed for Frostgate`);
