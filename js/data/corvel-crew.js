'use strict';
// ============================================================================
// The Pillager Captain's crew (PLAN S4; STORY.md "The first level: Corvel, burning"; docs/story/storyboard.md)
// ============================================================================
// The foes of the Story's first level, made for this combat, some absurd. Each is a Blender figure
// (tools/blender/<name>.py, packed into js/baked/corvel-crew.js) in Aleix's picked look C, bright and bold: flat
// saturated fills, the Captain's red sash on every one of them (they are his).
//   Torchboy        small, fast, comic. A torch jab and a burning swing that leaves fire where it lands. Parry him and
//                   his own torch sets his trousers alight: he runs off screaming into his friends (`panic`).
//   Pillager Brute  a wall of a man behind a house door. Blows from the front land on the door; a heavy knocks it
//                   aside. A door bash to parry, the door brought down flat (roll), and a charge that bowls over his
//                   own crew to get at you (`trample`). The level's ambush.
//   Roof Rat        a sling-thrower from the ridges. Stones from afar; come close and he runs (`flee`), then turns and
//                   slings again; cornered, he kicks.
// Loaded after data/pose-library.js: it adds the foes to ENEMY_DEFS (Practice, "Fight an enemy") and its key poses to
// ATTACK_POSES. js/levels/crew-yard.js puts them in a yard together (Test Grounds).
{
  const crewAnim = { attackMul: 1, idle: { breathRate: 1.6, breath: 0.03, headDrift: 0.14, sway: 0.04, twitch: 0.2 },
    walk: { twist: 0.22, roll: 0.08, headNod: 0.08, elbow: 0.5, drag: 0 }, flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 } };
  const joints = { chest: 0.12, neck: 0.06, armL: 0.1, armR: 0.1, elbowL: 0.08, elbowR: 0.08, legL: 0.11, legR: 0.11, kneeL: 0.08, kneeR: 0.08 };
  const baked = (prefix, piecesOf) => Object.entries(piecesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `${prefix}:${bone}__${s}`, bone,
    slot: s.split('.')[0], tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const noBody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };

  // The Torchboy (tools/blender/torchboy.py): an upturned cooking pot for a helmet, a grin, balloon trousers in teal.
  MODEL_DEFS.torchboy = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.29, torsoW: 0.18, torsoD: 0.13, armR: 0.045, legR: 0.1, headR: 0.15, handR: 0.05, footLen: 0.3 },
    posture: { chest: [0.1, 0, 0], neck: [0.06, 0, 0], head: [0.04, 0, 0.06], elbowL: [-0.2, 0, 0], elbowR: [-0.5, 0, 0] },
    materials: {
      skin: { tex: 'paleSkin', tint: 0xf0b48c, decay: 0.2 },
      pot: { tex: 'rustedIron', tint: 0x34343a, decay: 0.3 },   // dark iron: as steel its glint drew it white
      jerkin: { tex: 'crackedLeather', tint: 0xf0b030, decay: 0.2 },
      shirt: { tex: 'archerCanvas', tint: 0xf4ecd8, decay: 0.15 },
      trousers: { tex: 'rottenCloth', tint: 0x20a8b4, decay: 0.15 },
      patch: { tex: 'rottenCloth', tint: 0xf0b030, decay: 0.15, double: true },
      sash: { tex: 'rottenCloth', tint: 0xd83a20, decay: 0.15, double: true },
      boot: { tex: 'crackedLeather', tint: 0x4a2c1c, decay: 0.3 },
      white: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 },
      mouth: { tex: 'ashSoot', tint: 0x2a0c08, decay: 0.2 },
      wood: { tex: 'paviseWood', tint: 0x8a5a30, decay: 0.3 },
      pitch: { tex: 'ashSoot', tint: 0x2a221c, decay: 0.5 },
      burn: { glow: 0xff8a20 },
    },
    body: noBody,
    parts: baked('torchboy', {
      spin: ['trousers', 'sash', 'sash.1'], chest: ['shirt', 'jerkin', 'boot'], neck: ['skin'], head: ['skin', 'mouth', 'white', 'mouth.1', 'pot'],
      armL: ['shirt'], armR: ['shirt'], elbowL: ['skin'], elbowR: ['skin'],
      legL: ['trousers', 'patch'], legR: ['trousers', 'patch'], kneeL: ['trousers', 'boot'], kneeR: ['trousers', 'boot'],
      weapon: ['wood', 'pitch', 'burn'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: crewAnim,
    edgeTell: { slot: 'pitch', size: 0.35, along: 0.8 },   // the wind-up glows on the torch's head, not over his body
  };

  // The Pillager Brute (tools/blender/pillager_brute.py): a bare barrel of a man, a ginger beard, a blue house door.
  MODEL_DEFS.pillagerBrute = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.42, torsoW: 0.3, torsoD: 0.24, armR: 0.1, legR: 0.13, headR: 0.1, handR: 0.08, footLen: 0.3 },
    posture: { chest: [0.18, 0, 0], neck: [0.12, 0, 0], head: [-0.02, 0, 0], elbowL: [-0.1, 0, 0], elbowR: [-0.35, 0, 0] },   // the door rides on his forearm: these keep it upright
    materials: {
      skin: { tex: 'paleSkin', tint: 0xd89c7c, decay: 0.2 },   // sunburnt, not orange: 0xe89070 read as clay
      beard: { tex: 'rottenCloth', tint: 0xe86a18, decay: 0.15 },
      iron: { tex: 'rustedIron', tint: 0x40424a, decay: 0.3 },
      leather: { tex: 'crackedLeather', tint: 0x5a3018, decay: 0.3 },
      sash: { tex: 'rottenCloth', tint: 0xd83a20, decay: 0.15, double: true },
      breeches: { tex: 'rottenCloth', tint: 0x7a5434, decay: 0.25 },
      boot: { tex: 'crackedLeather', tint: 0x3a2418, decay: 0.3 },
      door: { tex: 'paviseWood', tint: 0x2a6ad8, decay: 0.2 },
      wood: { tex: 'paviseWood', tint: 0xc89a60, decay: 0.3 },
      void: { tex: 'ashSoot', tint: 0x0a0808, decay: 0.3 },
    },
    body: noBody,
    parts: baked('brute', {
      spin: ['breeches', 'sash', 'sash.1'], chest: ['skin', 'leather', 'iron'], neck: ['skin'], head: ['skin', 'void', 'beard', 'iron'],
      armL: ['skin'], armR: ['skin'], elbowL: ['skin', 'leather', 'door', 'wood', 'iron', 'void'], elbowR: ['skin', 'leather'],
      legL: ['breeches'], legR: ['breeches'], kneeL: ['boot', 'iron'], kneeR: ['boot', 'iron'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: { ...crewAnim, walk: { twist: 0.12, roll: 0.1, headNod: 0.05, elbow: 0.3, drag: 0 } },
    guardArm: { armL: [-0.2, 0, -0.2], elbowL: [-0.02, 0, 0] },   // guarding: the door upright, square before him (the x angles down his arm sum to ~0)
  };

  // The Roof Rat (tools/blender/roof_rat.py): a violet hood with felt rat's ears, goggles, a yellow scarf, a rope tail.
  MODEL_DEFS.roofRat = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.28, torsoW: 0.17, torsoD: 0.12, armR: 0.05, legR: 0.08, headR: 0.11, handR: 0.045, footLen: 0.26 },
    posture: { chest: [0.32, 0, 0], neck: [0.2, 0, 0], head: [-0.15, 0, 0], elbowL: [-0.5, 0, 0], elbowR: [-0.4, 0, 0] },   // hunched, nose up
    materials: {
      jacket: { tex: 'archerCanvas', tint: 0x7a52c8, decay: 0.15, double: true },
      felt: { tex: 'archerCanvas', tint: 0xf4a0a0, decay: 0.1, double: true },
      scarf: { tex: 'rottenCloth', tint: 0xf8c418, decay: 0.15, double: true },
      skin: { tex: 'paleSkin', tint: 0xe8a888, decay: 0.2 },
      glass: { tex: 'ashSoot', tint: 0x101418, decay: 0.1 },
      brass: { tex: 'wornGilt', tint: 0xe0b050, decay: 0.2 },
      breeches: { tex: 'rottenCloth', tint: 0x3a7a30, decay: 0.2 },
      rags: { tex: 'archerCanvas', tint: 0xf0e4c8, decay: 0.2 },
      rope: { tex: 'crackedLeather', tint: 0xb08a50, decay: 0.2 },
      leather: { tex: 'crackedLeather', tint: 0x5a3418, decay: 0.3 },
      sash: { tex: 'rottenCloth', tint: 0xd83a20, decay: 0.15, double: true },
      stone: { tex: 'dentedSteel', tint: 0x9a9aa0, decay: 0.3 },
    },
    body: noBody,
    parts: baked('roofrat', {
      spin: ['breeches', 'jacket', 'leather', 'leather.1', 'rope'], chest: ['jacket', 'scarf'], neck: ['skin'],
      head: ['skin', 'brass', 'glass', 'jacket', 'felt'], armL: ['jacket', 'sash', 'sash.1'], armR: ['jacket'], elbowL: ['jacket'], elbowR: ['jacket'],
      legL: ['breeches'], legR: ['breeches'], kneeL: ['rags'], kneeR: ['rags'], weapon: ['rope', 'leather', 'stone'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: crewAnim,
  };

  // ---- key poses (js/data/attack-poses.js format) -----------------------------------------------------------------------
  // The sling: the arm whirled up over his head, side-on, then whipped forward and down as the stone goes.
  ATTACK_POSES.slingWhirl = {
    ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{
      windup: { crouch: 0.08, lean: -0.1, legR: [0.25, 0, 0], spin: [0, -0.6, 0], chest: [-0.15, -0.3, 0], neck: [0, 0.4, 0], head: [0, 0.45, 0],
                armR: [-2.9, 0, -0.3], elbowR: [-0.6, 0, 0], weapon: [-1.2, 0, 0], armL: [-1.1, 0, 0.6], elbowL: [-0.4, 0, 0] },
      strike: { crouch: 0.14, lean: 0.3, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.5, 0], chest: [0.3, 0.3, 0], neck: [0.05, -0.2, 0], head: [0, -0.2, 0],
                armR: [-1.4, 0, 0.2], elbowR: [-0.05, 0, 0], weapon: [0.8, 0, 0], armL: [0.3, 0, 0.3], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.16, lean: 0.35, legL: [-0.52, 0, 0], legR: [0.36, 0, 0], spin: [0, 0.6, 0], chest: [0.35, 0.35, 0], neck: [0.05, -0.25, 0], head: [0, -0.25, 0],
                armR: [-0.6, 0, 0.3], elbowR: [-0.1, 0, 0], weapon: [1.2, 0, 0], armL: [0.35, 0, 0.3], elbowL: [-0.2, 0, 0] },
    }],
  };
  // The Brute's door rides on his left forearm, so its tilt is the sum of the x angles from the hips down that arm (lean,
  // chest, armL, elbowL; + tips its top forward). A generic pose lifts the arm and lays the door flat like a blade: his own
  // poses keep that sum near 0 (upright) and lay it down only for the slam.
  // The charge: head down like a bull, shoulder behind the door, then the whole weight run into it.
  ATTACK_POSES.doorCharge = {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutSine' },
    hits: [{
      windup: { crouch: 0.22, lean: 0.2, legL: [-0.3, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.3, 0], chest: [0.15, 0.25, 0], neck: [-0.2, -0.2, 0], head: [-0.15, -0.2, 0],
                armL: [-0.3, 0, -0.25], elbowL: [-0.05, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.2, 0, 0] },
      strike: { crouch: 0.16, lean: 0.3, legL: [-0.8, 0, 0], legR: [0.55, 0, 0], spin: [0, 0.15, 0], chest: [0.2, 0.1, 0], neck: [-0.3, -0.1, 0], head: [-0.15, -0.1, 0],
                armL: [-0.45, 0, -0.15], elbowL: [-0.05, 0, 0], armR: [-0.7, 0, 0.2], elbowR: [-1.1, 0, 0] },
      follow: { crouch: 0.2, lean: 0.28, legL: [-0.7, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.1, 0], chest: [0.18, 0.05, 0], neck: [-0.25, 0, 0], head: [-0.1, 0, 0],
                armL: [-0.42, 0, -0.15], elbowL: [-0.04, 0, 0], armR: [-0.6, 0, 0.2], elbowR: [-1.0, 0, 0] },
    }],
  };
  // The bash: the door drawn in, his side turned, then shoved square into you.
  ATTACK_POSES.doorShove = {
    hits: [{
      windup: { crouch: 0.14, legR: [-0.2, 0, 0], legL: [0.15, 0, 0], spin: [0, 0.5, 0], chest: [-0.05, 0.25, 0], neck: [0, -0.2, 0], head: [0, -0.25, 0],
                armL: [0.15, 0, -0.3], elbowL: [-0.3, 0, 0], armR: [-0.4, 0, 0.3], elbowR: [-1.0, 0, 0] },
      strike: { crouch: 0.18, lean: 0.3, legL: [-0.55, 0, 0], legR: [0.38, 0, 0], spin: [0, -0.4, 0], chest: [0.2, -0.3, 0], neck: [0.05, 0.15, 0], head: [0, 0.2, 0],
                armL: [-0.55, 0, -0.1], elbowL: [-0.02, 0, 0], armR: [0.2, 0, -0.2], elbowR: [-0.4, 0, 0] },
      follow: { crouch: 0.2, lean: 0.34, legL: [-0.58, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.5, 0], chest: [0.24, -0.35, 0], neck: [0.05, 0.2, 0], head: [0, 0.25, 0],
                armL: [-0.6, 0, -0.05], elbowL: [-0.02, 0, 0], armR: [0.25, 0, -0.25], elbowR: [-0.4, 0, 0] },
    }],
  };
  // The slam: the door hoisted high over his head in both hands, then brought down flat before him.
  ATTACK_POSES.doorDrop = {
    ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutSine' },
    hits: [{
      windup: { crouch: 0.12, lean: -0.2, legL: [-0.3, 0, 0], legR: [0.28, 0, 0], chest: [-0.35, 0, 0], neck: [-0.15, 0, 0], head: [0.1, 0, 0],
                armL: [-2.3, 0, -0.3], elbowL: [-0.3, 0, 0], armR: [-2.5, 0, 0.35], elbowR: [-0.6, 0, 0] },
      strike: { crouch: 0.26, lean: 0.35, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], chest: [0.4, 0, 0], neck: [0.15, 0, 0], head: [0.05, 0, 0],
                armL: [-1.9, 0, -0.2], elbowL: [-0.1, 0, 0], armR: [-1.4, 0, 0.25], elbowR: [-0.3, 0, 0] },
      follow: { crouch: 0.3, lean: 0.38, legL: [-0.6, 0, 0], legR: [0.42, 0, 0], chest: [0.42, 0, 0], neck: [0.15, 0, 0], head: [0.05, 0, 0],
                armL: [-1.9, 0, -0.2], elbowL: [-0.1, 0, 0], armR: [-1.35, 0, 0.25], elbowR: [-0.3, 0, 0] },
    }],
  };

  const glint = [{ event: 'glint', parry: true }];
  const TORCHBOY = {
    id: 'torchboy', model: 'torchboy', name: 'Torchboy', description: 'A little arsonist of the Captain\'s crew. Parry him and his own torch sets his trousers alight.',
    scale: 0.74, bulk: 0.8, radius: 0.32, color: 0x20a8b4, weapon: 'club', idle: 'twitch',
    hp: 55, poise: 18, speed: 3.8, turnRate: 6, trackRate: 3, kite: 0.2,
    cooldown: [0.7, 1.5], flinchTime: 0.26, staggerTime: 1.0, parriedTime: 1.4,
    // Parried: he reels a moment, then runs 3.2 s, burning, into whoever of his crew is nearest; the fire spreads.
    panic: { after: 0.35, time: 3.2, speed: 6.2, dps: 9, seek: 9, burn: { r: 0.7, dps: 28 }, trail: { every: 0.22, r: 0.55, time: 1.4, dps: 8 } },
    attacks: [
      { id: 'torchJab', name: 'Torch Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.55, active: 0.12, follow: 0.12 }], recovery: 0.5,
        damage: 12, poise: 14, knock: 3, lunge: 2.2, range: 1.7, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 0.8 } },
      // A wide swing that leaves a fire where the torch lands.
      { id: 'torchSwing', name: 'Burning Swing', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.65 }, markers: glint, chance: 0.6,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.18, fire: { at: [[1.3, 0]], r: 0.8, time: 3, dps: 7 } }], recovery: 0.7,
        damage: 15, poise: 18, knock: 4, lunge: 1.6, range: 1.8, box: { w: 1.8, h: 1.1, d: 1.7, fwd: 1.0, y: 0.8 } },
    ],
  };
  const BRUTE = {
    id: 'pillagerBrute', model: 'pillagerBrute', name: 'Pillager Brute', description: 'A wall of a man behind a house door. Flank him or knock the door aside; roll the slam.',
    scale: 1.38, bulk: 1.5, radius: 0.62, color: 0x2a6ad8, weapon: 'none', idle: 'still',
    hp: 300, poise: 140, speed: 2.1, turnRate: 2.6, trackRate: 1.3, approach: 0.4,
    cooldown: [1.1, 2.0], flinchTime: 0.2, staggerTime: 1.3, parriedTime: 1.8,
    // The door: blows from the front land on it; a heavy knocks it aside and he reels, open.
    guard: { arc: 1.0, damageMul: 0.25, knockMul: 0.2, lowerReach: 1.0, breakers: ['heavy', 'jumpHeavy'] },
    attacks: [
      { id: 'doorBash', name: 'Door Bash', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.18 }], recovery: 0.7,
        damage: 22, poise: 34, knock: 9, lunge: 2.8, range: 2.2, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 } },
      // The door hoisted overhead and brought down flat: roll it.
      { id: 'doorSlam', name: 'Door Slam', anim: 'overhead', pose: 'doorDrop', tracking: { rate: 1.8, commit: 0.55 }, rollOnly: true, chance: 0.4,
        hits: [{ startup: 1.35, active: 0.14, follow: 0.35 }], recovery: 1.1,
        damage: 40, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 2.6, box: { w: 1.6, h: 2.2, d: 2.6, fwd: 1.6, y: 0.9 },
        impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.08 } },
      // The charge: from afar he runs at you behind the door, and anything of his own crew in the way is bowled over.
      { id: 'doorCharge', name: 'Door Charge', anim: 'bash', pose: 'doorCharge', tracking: { rate: 2.0, commit: 0.5 }, markers: glint, minRange: 4, chance: 0.6,
        dash: { speed: 8.5, from: 0.45 }, trample: { damage: 30, knock: 14, poise: 200, reach: 0.8 },
        hits: [{ startup: 1.1, active: 0.16, follow: 0.25 }], recovery: 1.0,
        damage: 28, poise: 50, knock: 12, lunge: 3, range: 9, box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
    ],
  };
  const ROOF_RAT = {
    id: 'roofRat', model: 'roofRat', name: 'Roof Rat', description: 'A sling-thrower of the Captain\'s crew. Runs when you close in, then slings again. Corner him.',
    scale: 0.86, bulk: 0.8, radius: 0.34, color: 0x7a52c8, weapon: 'none', idle: 'twitch', autoLock: false,
    hp: 70, poise: 22, speed: 3.4, turnRate: 6, trackRate: 2.6, approach: 0, kite: 0.7,
    cooldown: [0.9, 1.8], flinchTime: 0.26, staggerTime: 1.0, parriedTime: 1.5,
    flee: { reach: 3.2, time: 1.4, rest: 3.5, speed: 1.25 },
    attacks: [
      { id: 'slingShot', name: 'Sling Stone', anim: 'draw', pose: 'slingWhirl', tracking: { rate: 2.6, commit: 0.8 },
        projectile: { speed: 20, gravity: 7, size: 0.1, look: 'rock' }, minRange: 3.5, range: 22,
        hits: [{ startup: 1.0, active: 0.1, follow: 0.12 }], recovery: 0.55, damage: 14, poise: 18, knock: 3, lunge: 0,
        box: { w: 0.4, h: 0.4, d: 0.4, fwd: 0.5, y: 1.5 } },
      { id: 'ratKick', name: 'Kick', anim: 'kick', pose: 'enemyKick', tracking: { rate: 3, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.42, active: 0.12, follow: 0.12 }], recovery: 0.45,
        damage: 10, poise: 26, knock: 8, lunge: 2, range: 1.6, box: { w: 1.0, h: 1.0, d: 1.4, fwd: 0.9, y: 0.5 } },
    ],
  };
  for (const d of [TORCHBOY, BRUTE, ROOF_RAT]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}
