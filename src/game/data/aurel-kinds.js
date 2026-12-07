// Moved from js/data/aurel-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
// ============================================================================
// Aurel's own foes (pass 433; docs/story/aurel-progress.md "The foes"), all built on the island's one idea, the gilt
// (js/gilt.js: what holds still turns to gold, a gilded foe shatters at the next blow). Placed by js/levels/aurel-foes.js.
//   Hireling       the crowd: one of the pirates Hollis pays, a curved blade, gold in his ears. Quick to beat, packs round
//                  you; stunned he gilds at once, so a stunned crowd is a row of statues to shatter. Slash and Two Cuts
//                  (blue: counter), the Running Lunge (red: dodge).
//   Gilded Guard   the special: a palace guard in creaking gold plate who moves only while you stand still (`moves.watch`):
//                  keep moving and he creaks; stop and he rushes. No guard to chip: the stun or a counter holds him and the
//                  plate gilds in a breath. Halberd Sweep and the Long Thrust (blue), the Gilt Slam (red, then he is open).
//   Gilt Dancer    the mover: a court dancer with two gilded fan blades, darting side to side round you (`dart`, `flank`);
//                  her cuts hang in the air as gold leaf and cut again a beat later (a hit's `echo`, Hollis's own trick
//                  in small): step out of the line. Fan Cut (blue, its echo after), the Whirl (red: dodge out).
//   Coin Merchant  at range: a fat merchant who throws a fistful of gold coin at where you stand; the coins gild what they
//                  land on (a hit's `gild`). Leave the spot, then get to him: up close he is soft. Coin Toss (red),
//                  the Purse (blue).
//   Mint-Master    the miniboss: a giant coiner with the mint's stamping die on a pole. His Stamp gilds everything in a wide
//                  ring, his own Hirelings too (bait it onto them, shatter them); the Die Swing (blue), the Low Press (red,
//                  low: jump), the Stamp (red: dodge out of the ring).
// Pace as Corvel's freeflow foes: a quick wind-up 0.5-0.75 s, a heavy one 0.9 s and more; crowd blows small, the specials'
// big. None backs off (note 12): they hold ground with blows, the Merchant alone keeps his distance (a thrower).
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const echo = (of, line) => ({ echo: { of, line } });
  const foe = { flinchTime: 0.25, staggerTime: 1.2, parriedTime: 1.6, noRepeat: 1, idle: 'still' };

  const HIRELING = { ...foe, id: 'auHireling', model: 'auHireling', name: 'Hireling', crowdFoe: true,
    description: 'A pirate in the Governor\'s pay. Counter his cuts, dodge his lunge; stun him and the gold takes him.',
    scale: 1.35, bulk: 1.0, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.35, color: 0x2a6ab0, weapon: 'sword', idle: 'twitch',
    hp: 110, poise: 18, speed: 3.8, turnRate: 5, trackRate: 3, approach: 0.4, kite: 0, cooldown: [1.4, 2.5], flinchTime: 0.3,
    gilt: { rate: 1.6 },
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    attacks: [
      { id: 'hlSlash', signal: 'blue', name: 'Slash', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 15, knock: 3, lunge: 1.4, range: 1.9, box: { w: 1.8, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      { id: 'hlTwo', signal: 'blue', name: 'Two Cuts', anim: 'sweep', pose: 'enemyDoubleSlash', tracking: { rate: 3, commit: 0.7 }, markers: glint(1), chance: 0.7,
        hits: [{ startup: 0.55, active: 0.12, follow: 0.08 }, { startup: 0.45, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 5, poise: 12, knock: 2, lunge: 1.2, range: 1.9,
        box: { w: 1.8, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      { id: 'hlLunge', signal: 'red', name: 'Running Lunge', anim: 'stab', pose: 'enemyStab', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3, chance: 0.45,
        dash: { speed: 8, from: 0.45 }, hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9,
        damage: 8, poise: 30, knock: 7, lunge: 2.5, range: 7, box: { w: 1.1, h: 1.4, d: 1.6, fwd: 1.0, y: 1.0 } },
    ] };

  const GUARD = { ...foe, id: 'auGuard', model: 'auGuard', name: 'Gilded Guard',
    description: 'A palace guard in gold plate. He moves only while you stand still: keep moving. Stun or counter him and the gold takes him; shatter him.',
    scale: 1.6, bulk: 1.4, radius: 0.62, bodyRadius: 0.95, front: 0.4, lean: 0.45, color: 0xd8a640, weapon: 'spear', idle: 'still',
    hp: 240, poise: 220, speed: 3.2, turnRate: 2.4, trackRate: 1.6, approach: 0.4, kite: 0, cooldown: [1.3, 2.1],
    flinchTime: 0, staggerTime: 1.6, parriedTime: 2.2, stun: { time: 1.8 },
    gilt: { rate: 3, statue: 4 },   // gold plate: held still a breath, he is a statue
    moves: { approach: { style: 'walk' }, watch: { below: 1.2, still: 2.2, moving: 0.35 } },
    attacks: [
      { id: 'gdSweep', signal: 'blue', name: 'Halberd Sweep', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 40, knock: 6, lunge: 1.0, range: 3.4, box: { w: 3.6, h: 1.4, d: 3.0, fwd: 1.6, y: 1.0 } },
      { id: 'gdThrust', signal: 'blue', name: 'Long Thrust', anim: 'thrust', pose: 'enemyStab', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), minRange: 2.5, chance: 0.8,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 18, poise: 45, knock: 8, lunge: 3.0, range: 5.0, box: { w: 1.2, h: 1.4, d: 4.0, fwd: 2.4, y: 1.2 } },
      { id: 'gdSlam', signal: 'red', name: 'Gilt Slam', anim: 'overhead', pose: 'anchorDrop', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.1, active: 0.14, follow: 0.4, impact: { ring: 2.2, crack: 1.2, dust: 12, shake: 0.07 } }], recovery: 2.0, damage: 26, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 3.4,
        box: { w: 1.8, h: 2.2, d: 3.0, fwd: 1.8, y: 0.9 } },
    ] };

  const DANCER = { ...foe, id: 'auDancer', model: 'auDancer', name: 'Gilt Dancer', echoColor: 0xf0b030,
    description: 'A court dancer with gilded fan blades, never still. Her cuts hang in the air and cut again: step out of the line.',
    scale: 1.35, bulk: 0.9, radius: 0.48, bodyRadius: 0.7, front: 0.3, lean: 0.35, color: 0xc0302a, weapon: 'sword', idle: 'twitch',
    hp: 150, poise: 30, speed: 4.6, turnRate: 6, trackRate: 3.2, approach: 0.3, kite: 0, cooldown: [1.2, 2.0],
    gilt: { rate: 1.2 },
    moves: { approach: { style: 'dart', speed: 9, time: 0.25, rest: [0.35, 0.8], side: 0.85 }, flank: { at: Math.PI / 2, weight: 0.6 } },
    attacks: [
      { id: 'dnFan', signal: 'blue', name: 'Fan Cut', anim: 'sweep', pose: 'echoPair', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.12, follow: 0.4 }, { startup: 0.55, active: 0.14, follow: 0.2, damage: 9, ...echo(0, 'sweep') }], recovery: 0.9,
        damage: 10, poise: 20, knock: 3, lunge: 1.6, range: 2.4, box: { w: 2.4, h: 1.2, d: 2.0, fwd: 1.2, y: 1.1 } },
      { id: 'dnCross', signal: 'blue', name: 'Crossed Fans', anim: 'sweep', pose: 'echoThree', tracking: { rate: 3, commit: 0.7 }, markers: glint(1), chance: 0.7,
        hits: [{ startup: 0.5, active: 0.12, follow: 0.08 }, { startup: 0.4, active: 0.12, follow: 0.35 }, { startup: 0.5, active: 0.14, follow: 0.2, damage: 8, ...echo(1, 'sweep') }], recovery: 0.9,
        damage: 9, poise: 18, knock: 3, lunge: 1.4, range: 2.4, box: { w: 2.4, h: 1.2, d: 2.0, fwd: 1.2, y: 1.1 } },
      { id: 'dnWhirl', signal: 'red', name: 'The Whirl', anim: 'sweep', pose: 'echoVault', noParry: true, rollOnly: true, tracking: { rate: 2, commit: 0.4 }, chance: 0.6,
        hits: [{ startup: 0.75, active: 0.24, follow: 0.2, box: { w: 4.6, h: 1.4, d: 4.6, fwd: 0, y: 1.0 } }], recovery: 1.2,
        damage: 14, poise: 30, knock: 6, lunge: 0, range: 2.6, box: { w: 4.6, h: 1.4, d: 4.6, fwd: 0, y: 1.0 } },
    ] };

  const MERCHANT = { ...foe, id: 'auMerchant', model: 'auMerchant', name: 'Coin Merchant',
    description: 'A fat merchant who throws gold coin where you stand; the coins gild what they land on. Leave the spot, then get to him.',
    scale: 1.45, bulk: 1.5, radius: 0.62, bodyRadius: 0.95, front: 0.4, lean: 0.35, color: 0x7a2a8a, weapon: 'club', idle: 'still',
    hp: 160, poise: 40, speed: 2.4, turnRate: 3.2, trackRate: 2.0, approach: 0.7, kite: 0.6, cooldown: [1.5, 2.3],
    gilt: { rate: 1.2 },
    moves: { approach: { style: 'still' } },   // he keeps his stall: the coin comes to you, you go to him
    attacks: [
      { id: 'mcToss', signal: 'red', name: 'Coin Toss', anim: 'overhead', pose: 'echoVault', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.95 }, minRange: 3.5,
        hits: [{ startup: 0.95, active: 0.18, follow: 0.3, gild: { ring: 2.4, add: 0.6 } }], recovery: 1.3,
        damage: 6, poise: 20, knock: 3, lunge: 0, range: 10, box: { w: 3.2, h: 2.2, d: 3.2, fwd: 7.0, y: 1.0 } },
      { id: 'mcPurse', signal: 'blue', name: 'The Purse', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 10, poise: 30, knock: 8, lunge: 1.0, range: 2.4, box: { w: 2.0, h: 1.4, d: 1.8, fwd: 1.1, y: 1.0 } },
    ] };

  const MINT = { ...foe, id: 'auMintMaster', model: 'auMintMaster', name: 'the Mint-Master',
    description: 'The Governor\'s coiner, with the mint\'s stamping die on a pole. His Stamp gilds everything in its ring, his own crew too. Keep out of it; bait it onto them.',
    scale: 1.75, bulk: 1.6, radius: 0.85, bodyRadius: 1.2, front: 0.5, lean: 0.5, color: 0xb07830, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.4,
    hp: 620, poise: 200, speed: 2.3, turnRate: 2.6, trackRate: 1.6, approach: 0.6, kite: 0, cooldown: [1.3, 2.0],
    stun: { time: 1.6, after: 0.5 },
    gilt: { rate: 0.6, statue: 2.5, shatter: 0.2 },
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.8 } },   // a slow tread, then the step in under the Stamp
    attacks: [
      { id: 'mmStamp', signal: 'red', name: 'The Stamp', anim: 'overhead', pose: 'anchorDrop', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 1.2,
        hits: [{ startup: 1.2, active: 0.16, follow: 0.4, gild: { ring: 5.5, add: 1 }, impact: { ring: 5.5, crack: 2, dust: 18, shake: 0.12 } }], recovery: 2.0,
        damage: 20, heavy: true, poise: 60, knock: 8, lunge: 1.0, range: 4.0, box: { w: 2.4, h: 2.2, d: 3.0, fwd: 1.8, y: 0.9 } },
      { id: 'mmSwing', signal: 'blue', name: 'Die Swing', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 18, poise: 45, knock: 7, lunge: 1.0, range: 3.4, box: { w: 3.6, h: 1.4, d: 3.0, fwd: 1.6, y: 1.1 } },
      { id: 'mmPress', signal: 'red', name: 'Low Press', anim: 'sweep', pose: 'anchorSweep', noParry: true, tracking: { rate: 1.8, commit: 0.55 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.18, follow: 0.2 }], recovery: 1.2, damage: 18, poise: 45, knock: 6, lunge: 0.5, range: 3.6, box: { w: 5.0, h: 0.5, d: 3.4, fwd: 1.5, y: 0.25 } },
    ] };

  for (const d of [HIRELING, GUARD, DANCER, MERCHANT, MINT]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}
// ---- the figures (tools/blender/au_*.py on tools/blender/hookrock_kit.py, packed in js/baked/aurel-foes.js; postures
// as each script's POST). Built by pass 433 (judged on their Blender stance sheets: tools/blender/out/previews/au_*).
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.5, breath: 0.03, headDrift: 0.12, sway: 0.04, twitch: 0.15 },
    walk: { twist: 0.2, roll: 0.08, headNod: 0.07, elbow: 0.45, drag: 0 }, flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.3, neck: 0.1, armL: 0.15, armR: 0.15, elbowL: 0.12, elbowR: 0.12, legL: 0.15, legR: 0.15, kneeL: 0.12, kneeR: 0.12 };
  const EYE = flat('archerCanvas', 0xffffff), DARK = { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 }, TEETH = flat('abbeyLinen', 0xf0e8d0);
  const GOLD = { tex: 'wornGilt', tint: 0xf2c45a, decay: 0 };

  // The Hireling: lean, a white-and-indigo head wrap, a short blue vest over a bare chest, a gold sash, a cutlass.
  MODEL_DEFS.auHireling = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.3, torsoW: 0.2, torsoD: 0.16, armR: 0.065, legR: 0.15, headR: 0.15, handR: 0.07, footLen: 0.3 },
    posture: { chest: [0.26, 0.12, 0], neck: [0.04, 0, 0], head: [-0.26, -0.12, 0], armL: [-0.45, 0, 0.55], armR: [-0.75, 0, 0.32], elbowL: [-0.7, 0, 0], elbowR: [-0.95, 0, 0],
      legL: [-0.5, 0, 0.2], legR: [0.12, 0, -0.22], kneeL: [0.6, 0, 0], kneeR: [0.35, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0x7a4628, decay: 0.15 }, eye: EYE, dark: DARK, teeth: TEETH,
      wrap: flat('abbeyLinen', 0xf2ece0), indigo: flat('abbeyLinen', 0x1e2a6a), vest: flat('abbeyLinen', 0x1c3a9a, 0.1),
      gold: { tex: 'wornGilt', tint: 0xf2c45a, decay: 0, rim: 0.4 }, sash: flat('abbeyLinen', 0xf0c030),
      trousers: flat('abbeyLinen', 0xe8dcc0, 0.15), boots: flat('crackedLeather', 0x3a1c10, 0.1), leather: flat('crackedLeather', 0x3a2010, 0.1),
      steel: { tex: 'ashSoot', tint: 0xdce2ea, decay: 0.05, steel: true, rim: 0.7 } },
    body: nobody,
    parts: parts('auhire:', { head: ['skin', 'eye', 'dark', 'teeth', 'wrap', 'indigo', 'gold'], neck: ['skin'], chest: ['skin', 'vest', 'gold'], spin: ['trousers', 'sash'],
      armL: ['skin'], armR: ['skin'], elbowL: ['skin', 'gold'], elbowR: ['skin', 'gold'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['leather', 'steel', 'gold'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.5, along: 0.9 }, anim,
    looks: {   // a crowd isn't one copied model: some in madder red (js/levels/aurel-foes.js `variant`)
      red: { vest: flat('abbeyLinen', 0xa8301c, 0.1), indigo: flat('abbeyLinen', 0x5a140e), wrap: flat('abbeyLinen', 0xe6d8b8),
        skin: { tex: 'paleSkin', tint: 0x8a5232, decay: 0.15 } },
    },
  };
  // The Gilded Guard: nearly all gold plate, a bucket helm with a dark slit and a blue crest, a blue skirt, a halberd.
  MODEL_DEFS.auGuard = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.46, torsoW: 0.4, torsoD: 0.3, armR: 0.12, legR: 0.16, headR: 0.18, handR: 0.11, footLen: 0.38 },
    limbs: { armL: { len: 1.1 }, armR: { len: 1.1 } },
    posture: { chest: [0.12, 0, 0], neck: [0.05, 0, 0], head: [-0.12, 0, 0], armL: [-0.9, 0, -0.8], armR: [-0.22, 0, 0.44], elbowL: [-0.68, 0, 0], elbowR: [-0.58, 0, 0],
      legL: [-0.12, 0, 0.13], legR: [0.06, 0, -0.13], kneeL: [0.16, 0, 0], kneeR: [0.08, 0, 0] },
    materials: { gold: { tex: 'wornGilt', tint: 0xf2c04a, decay: 0, rim: 0.5 }, trim: { tex: 'bellBronze', tint: 0xa8641c, decay: 0.05, rim: 0.3 },
      dark: DARK, blue: flat('abbeyLinen', 0x2456c0), plume: { tex: 'margitFur', tint: 0x2a62d8, decay: 0.05 }, wood: flat('paviseWood', 0x6a3c1c, 0.15) },
    body: nobody,
    parts: parts('auguard:', { head: ['gold', 'dark', 'trim', 'plume'], neck: ['dark'], chest: ['gold', 'trim'], spin: ['trim', 'blue', 'gold'],
      armL: ['gold', 'trim'], armR: ['gold', 'trim'], elbowL: ['gold', 'trim'], elbowR: ['gold', 'trim'], legL: ['gold'], legR: ['gold'],
      kneeL: ['gold', 'trim'], kneeR: ['gold', 'trim'], weapon: ['wood', 'gold', 'blue'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.8, along: 0.95 },
    anim: { ...anim, idle: { ...anim.idle, sway: 0.02, twitch: 0.03 }, walk: { ...anim.walk, twist: 0.1, roll: 0.06, elbow: 0.15 } },
  };
  // The Coin Merchant: a great round belly in purple and gold stripes, a red turban, a curled moustache, a purse of coin.
  MODEL_DEFS.auMerchant = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.42, torsoW: 0.5, torsoD: 0.5, armR: 0.13, legR: 0.16, headR: 0.17, handR: 0.11, footLen: 0.36 },
    posture: { chest: [-0.1, 0, 0], neck: [0.05, 0, 0], head: [0.08, 0, 0], armL: [-1.33, 0, -0.04], armR: [0.05, 0, -0.32], elbowL: [-0.94, 0, 0], elbowR: [-0.3, 0, 0],
      legL: [-0.05, 0, 0.2], legR: [0.05, 0, -0.2], kneeL: [0.1, 0, 0], kneeR: [0.05, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xc88860, decay: 0.15 }, eye: EYE, dark: DARK, teeth: TEETH, hair: flat('ashSoot', 0x1a1210, 0.1),
      robe: flat('abbeyLinen', 0x6a2a8a), stripe: GOLD, red: { tex: 'abbeyLinen', tint: 0xd8402a, decay: 0 }, gold: { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 },
      gem: flat('abbeyLinen', 0x1aa060), cream: flat('abbeyLinen', 0xf0e4c8), sack: flat('crackedLeather', 0x8a4a28, 0.15) },
    body: nobody,
    parts: parts('aumerch:', { head: ['skin', 'eye', 'dark', 'teeth', 'hair', 'red', 'gold', 'gem', 'cream'], neck: ['skin'], chest: ['robe', 'stripe', 'gold'],
      spin: ['robe', 'stripe'], armL: ['robe'], armR: ['robe'], elbowL: ['robe', 'gold', 'skin'], elbowR: ['robe', 'gold', 'skin'], legL: ['cream'], legR: ['cream'],
      kneeL: ['cream', 'red', 'gold'], kneeR: ['cream', 'red', 'gold'], weapon: ['sack', 'gold'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'sack', size: 0.6, along: 0.9 },
    anim: { ...anim, idle: { ...anim.idle, breath: 0.045, sway: 0.05 }, walk: { ...anim.walk, twist: 0.15, roll: 0.14, elbow: 0.3 } },
  };
  // The Gilt Dancer: slim, a crimson veil and kohl eyes, crimson and gold, a gilded fan blade in each hand.
  MODEL_DEFS.auDancer = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.235, torsoW: 0.15, torsoD: 0.11, armR: 0.045, legR: 0.1, headR: 0.12, handR: 0.04, footLen: 0.22 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    posture: { spin: [0, -0.15, 0], chest: [0.02, 0.3, 0.04], neck: [0, -0.15, 0], head: [-0.08, -0.15, 0.06], armL: [-0.35, 0, 1.05], armR: [-2.5, 0, -0.45],
      elbowL: [-0.7, 0, 0], elbowR: [-0.55, 0, 0], legL: [-0.45, 0, 0.12], legR: [0.2, 0, -0.14], kneeL: [0.55, 0, 0], kneeR: [0.45, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xc88058, decay: 0.15 }, eye: EYE, dark: DARK, hair: flat('ashSoot', 0x161014, 0.05), red: flat('abbeyLinen', 0xb8142a, 0.1),
      veil: flat('abbeyLinen', 0xe0402c, 0.05), gold: GOLD, fan: { tex: 'wornGilt', tint: 0xffd870, decay: 0, rim: 0.5 } },
    body: nobody,
    parts: parts('audance:', { head: ['skin', 'eye', 'dark', 'hair', 'gold', 'veil'], neck: ['skin', 'gold'], chest: ['skin', 'red', 'gold'], spin: ['red', 'gold', 'veil'],
      armL: ['skin', 'gold'], armR: ['skin', 'gold'], elbowL: ['skin', 'gold', 'fan', 'red'], elbowR: ['skin', 'gold'], legL: ['red'], legR: ['red'],
      kneeL: ['red', 'gold', 'skin'], kneeR: ['red', 'gold', 'skin'], weapon: ['fan', 'red'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'fan', size: 0.5, along: 0.9 },
    anim: { ...anim, idle: { ...anim.idle, sway: 0.06, twitch: 0.2 }, walk: { ...anim.walk, twist: 0.28, roll: 0.06, elbow: 0.3 } },
  };
  // The Mint-Master: the miniboss, a giant coiner; goggles, a bound black beard, sooty forearms, a coin-studded apron, the die.
  MODEL_DEFS.auMintMaster = {
    faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss's budget, as Hushfall's Carillon
    proportions: { shoulderX: 0.52, torsoW: 0.42, torsoD: 0.32, armR: 0.14, legR: 0.18, headR: 0.17, handR: 0.13, footLen: 0.38 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { chest: [0.3, 0, 0], neck: [0.1, 0, 0], head: [-0.35, 0, 0], armL: [-0.65, 0, -0.8], armR: [-0.35, 0.3, 0.6], elbowL: [-0.35, 0, 0], elbowR: [-1.65, 0, 0],
      legL: [-0.15, 0, 0.16], legR: [0.1, 0, -0.16], kneeL: [0.25, 0, 0], kneeR: [0.2, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xb07048, decay: 0.15 }, eye: EYE, dark: DARK, teeth: TEETH, beard: { tex: 'margitFur', tint: 0x1c1410, decay: 0.05 },
      scar: { tex: 'paleSkin', tint: 0xf0a890, decay: 0.05 }, soot: flat('ashSoot', 0x1a1616, 0.3), leather: flat('crackedLeather', 0x6a3a1a, 0.15),
      gold: { tex: 'wornGilt', tint: 0xf2c45a, decay: 0, rim: 0.4 }, bronze: { tex: 'bellBronze', tint: 0xa86a2a, decay: 0.2, steel: true, rim: 0.4 },
      iron: { tex: 'ashSoot', tint: 0x4a505c, decay: 0.05, steel: true, rim: 0.7 }, wood: flat('paviseWood', 0x6a4424, 0.2), trousers: flat('abbeyLinen', 0x3a2c24, 0.15),
      boots: flat('ashSoot', 0x1a120e), glass: flat('abbeyLinen', 0x3ab8a8) },
    body: nobody,
    parts: parts('aumint:', { head: ['skin', 'eye', 'dark', 'teeth', 'beard', 'gold', 'bronze', 'glass'], neck: ['skin', 'bronze', 'gold'], chest: ['skin', 'scar'],
      spin: ['trousers', 'leather', 'gold'], armL: ['skin'], armR: ['skin'], elbowL: ['soot', 'skin', 'iron'], elbowR: ['soot', 'skin', 'iron'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['wood', 'iron', 'bronze', 'gold'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'bronze', size: 0.8, along: 0.95 },
    anim: { ...anim, idle: { ...anim.idle, sway: 0.03, twitch: 0.05 }, walk: { ...anim.walk, twist: 0.12, roll: 0.12, elbow: 0.2 } },
  };
}

