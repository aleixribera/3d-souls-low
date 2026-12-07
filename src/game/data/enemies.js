// Moved from js/data/enemies.js by tools/migrate/to-modules.mjs.
import { TEST_DEFS } from './test-enemies.js';
import { SPARRING_PARTNER } from './sparring.js';
import { late } from '../late.js';
// Arena menu order. New enemies can go anywhere: levels refer to them by id.
// Attacks are four-phase (js/attack-anim.js; format in js/data/player.js): `pose` key poses, `tracking` (turn rate and
// the share of each wind-up spent turning before the aim locks), parry glints at the window, and optional `hold` on a
// hit: a delayed attack that freezes, clearly still, at `at` of its wind-up for `time` s with `chance`.
const ENEMY_DEFS = [
  {
    id: 'hollow', name: 'Hollow Soldier', description: 'A shambling swordsman. Readable, honest, a fair first duel.',
    scale: 1.0, bulk: 1.0, radius: 0.4, color: 0x8a6a45, weapon: 'sword', idle: 'guard', model: 'hollowSoldier',
    visual: { skin: 0xa39d8f, bareArms: true, roughness: 0.85 },   // ashen, leathery
    hp: 110, poise: 50, speed: 2.7, turnRate: 5, trackRate: 2.2,
    cooldown: [0.63, 1.4], flinchTime: 0.24, staggerTime: 1.1, parriedTime: 1.7,
    attacks: [
      // Four-phase (js/attack-anim.js): tracks the player for `tracking.commit` of the wind-up, then locks its aim;
      // the blade glints as the parry window opens. Was 0.62 / 0.14, recovery 0.65.
      { id: 'swing', signal: 'blue', name: 'Sword Swing', anim: 'sweep', pose: 'hollowSwing', hits: [{ startup: 0.75, active: 0.12, follow: 0.18 }], recovery: 0.55,
        tracking: { rate: 3.0, commit: 0.7 }, markers: [{ event: 'glint', parry: true }],
        damage: 20, poise: 20, knock: 4, lunge: 1.6, range: 1.9,
        box: { w: 2.0, h: 1.4, d: 2.0, fwd: 1.3, y: 1.1 } },
      // The big one: a long, arched wind-up, then the blade buried in the floor for a punishable recovery.
      // Was 1.0 / 0.14, recovery 1.05.
      { id: 'overhead', signal: 'blue', name: 'Overhead Strike', anim: 'overhead', pose: 'hollowOverhead', hits: [{ startup: 1.15, active: 0.14, follow: 0.26 }], recovery: 0.9,
        tracking: { rate: 2.4, commit: 0.65 }, markers: [{ event: 'glint', parry: true }],
        damage: 34, poise: 40, knock: 6, lunge: 2.0, range: 2.0,
        box: { w: 0.9, h: 2.4, d: 2.3, fwd: 1.4, y: 1.2 } },
    ],
  },
  {
    id: 'rogue', model: 'rogue', name: 'Fast Rogue', description: 'Quick and fragile. Blink and it has already cut you twice.',
    scale: 0.85, bulk: 0.8, radius: 0.32, color: 0x2f5234, weapon: 'sword', idle: 'twitch',
    visual: { skin: 0xbab29e, roughness: 0.8 },   // pale face, dark cloth
    // v4.2.4: speed 4.7 -> 4.2, cooldown [0.42, 1.05] -> [0.55, 1.2], and it takes turns when others fight the player too.
    hp: 65, poise: 25, speed: 4.2, turnRate: 9, trackRate: 4,
    cooldown: [0.55, 1.2], crowd: { groupCooldown: 1.8 }, flinchTime: 0.26, staggerTime: 1.0, parriedTime: 1.6,
    attacks: [
      { id: 'stab', signal: 'blue', name: 'Quick Stab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 6, commit: 0.75 }, markers: [{ event: 'glint', parry: true }], hits: [{ startup: 0.4, active: 0.1, follow: 0.12 }], recovery: 0.4,
        damage: 13, poise: 12, knock: 3, lunge: 5.0, range: 2.1,
        box: { w: 0.7, h: 1.2, d: 2.0, fwd: 1.3, y: 1.0 } },
      { id: 'doubleSlash', signal: 'blue', name: 'Double Slash', anim: 'sweep', pose: 'enemyDoubleSlash', tracking: { rate: 6, commit: 0.75 }, markers: [{ event: 'glint', parry: true }, { event: 'glint', parry: true, hit: 1 }], hits: [{ startup: 0.42, active: 0.09, follow: 0.08 }, { startup: 0.3, active: 0.09, follow: 0.14 }],
        recovery: 0.55, damage: 10, poise: 11, knock: 2.5, lunge: 2.6, range: 1.7,
        box: { w: 1.7, h: 1.2, d: 1.7, fwd: 1.1, y: 1.0 } },
    ],
  },
  // The bosses have a file each (js/data/bosses/); Corvel's and Hook Rock's foes add themselves (js/data/corvel-*.js,
  // js/data/hookrock-kinds.js). The old road's foes went with the clean slate (pass 385, docs/clean-slate.md).
];

// Training dummies (developer rooms and tests; the Training Hall that used them is gone since v7.19.0): same humanoid primitives. They never move or aggro, never die,
// stagger or lose poise. The sparring dummy repeats one slow, telegraphed swing; the dodge dummy is the same
// dummy with exactly the same cadence, but its swing is roll-only (a blue glow and ring: roll through it).
const SPARRING_DUMMY = { id: 'sparringDummy', name: 'Sparring Dummy', scale: 1.0, bulk: 1.05, radius: 0.42, color: 0x6a5446, weapon: 'sword',
  visual: { skin: 0x8a7650, roughness: 0.95 }, hp: 300, poise: Infinity, flinchTime: 0, parriedTime: 1.6, restTime: 1.3,
  attacks: [
    { id: 'trainingSwing', name: 'Training Swing', anim: 'overhead', hits: [{ startup: 1.3, active: 0.16 }], recovery: 0.9,
      damage: 8, poise: 10, knock: 2, lunge: 0, range: 3, box: { w: 1.2, h: 2.4, d: 2.4, fwd: 1.4, y: 1.2 } },
  ] };
const TRAINING_DEFS = [
  { id: 'dummy', name: 'Training Dummy', scale: 1.0, bulk: 1.05, radius: 0.42, color: 0x7a6440, weapon: 'none', visual: { skin: 0x8a7650, roughness: 0.95 },
    hp: 300, poise: Infinity, flinchTime: 0, parriedTime: 1.6, attacks: [] },
  SPARRING_DUMMY,
  { ...SPARRING_DUMMY, id: 'dodgeDummy', name: 'Dodge Dummy',
    attacks: SPARRING_DUMMY.attacks.map(a => ({ ...a, id: 'dodgeSwing', name: 'Dodge Swing', rollOnly: true })) },
  // The Ability Grounds' great mannequins (v7.76.0): boss-sized, with a boss's health and the big bar at the top
  // (`bossBar`). The bar runs out like a boss's, holds empty for `refill.delay` s, then fills again over `refill.time` s.
  // The sparring one swings its slow, telegraphed blow at boss reach, for the abilities a parry or a dodge sets off.
  { id: 'greatDummy', name: 'Great Mannequin', scale: 2.1, bulk: 1.25, radius: 0.95, color: 0x7a6440, weapon: 'none', visual: { skin: 0x8a7650, roughness: 0.95 },
    hp: 3000, poise: Infinity, flinchTime: 0, parriedTime: 1.6, attacks: [], bossBar: true, refill: { delay: 1.5, time: 1.2 } },
  { ...SPARRING_DUMMY, id: 'greatSparringDummy', name: 'Great Sparring Mannequin', scale: 2.1, bulk: 1.25, radius: 0.95, hp: 3000,
    bossBar: true, refill: { delay: 1.5, time: 1.2 },
    attacks: SPARRING_DUMMY.attacks.map(a => ({ ...a, id: 'greatTrainingSwing', name: 'Great Training Swing', range: 5.5,
      box: { w: 2.4, h: 4.8, d: 4.6, fwd: 2.8, y: 2.4 } })) },
  SPARRING_PARTNER,   // the sparring scene's (js/data/sparring.js)
];
const ENEMY_BY_ID = Object.fromEntries([...ENEMY_DEFS, ...TRAINING_DEFS, ...TEST_DEFS].map(d => [d.id, d]));
// A boss (the big bar at the top, no overhead bar): a def with phases. Practice lists them apart from the enemies.
const isBossDef = d => !!d && !!d.phases;

late.register({ get ENEMY_DEFS() { return ENEMY_DEFS; }, get SPARRING_DUMMY() { return SPARRING_DUMMY; }, get TRAINING_DEFS() { return TRAINING_DEFS; }, get ENEMY_BY_ID() { return ENEMY_BY_ID; }, get isBossDef() { return isBossDef; } });
export { ENEMY_DEFS, SPARRING_DUMMY, TRAINING_DEFS, ENEMY_BY_ID, isBossDef };
