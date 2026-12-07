// Moved from js/data/corvel-crew.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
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
//   Roof Rat        a sling-thrower from the ridges. Live coals from afar; come close and he runs (`flee`), then turns and
//                   slings again; cornered, he kicks.
// Loaded after data/pose-library.js: it adds the foes to ENEMY_DEFS (Practice, "Fight an enemy") and its key poses to
// ATTACK_POSES. js/levels/crew-yard.js puts them in a yard together (Test Grounds).
{
  const crewAnim = { attackMul: 1, idle: { breathRate: 1.6, breath: 0.03, headDrift: 0.14, sway: 0.04, twitch: 0.2 },
    walk: { twist: 0.22, roll: 0.08, headNod: 0.08, elbow: 0.5, drag: 0 }, flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 } };
  // (pass 248) their joints bend as one body, as Brann's do: the sculpted pieces are cut at each joint
  const joints = { chest: 0.3, neck: 0.1, armL: 0.15, armR: 0.15, elbowL: 0.12, elbowR: 0.12, legL: 0.15, legR: 0.15, kneeL: 0.12, kneeR: 0.12 };
  const baked = (prefix, piecesOf) => Object.entries(piecesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `${prefix}:${bone}__${s}`, bone,
    slot: s.split('.')[0], tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const noBody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  // (pass 248) Brann's own fills (js/data/bosses/pillager-captain.js): his red, his gold, his black, flat (decay 0), so
  // the three read as his men beside him; each keeps one colour of its own (the teal trousers, the blue door, the green breeches).
  const CREW = {
    skin: { tex: 'paleSkin', tint: 0xe09a70, decay: 0.15 },
    eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 },
    dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
    red: { tex: 'abbeyLinen', tint: 0xd8402a, decay: 0 },
    sash: { tex: 'wornGilt', tint: 0xf2c45a, decay: 0 },
    boots: { tex: 'ashSoot', tint: 0x1a120e, decay: 0 },
    black: { tex: 'ashSoot', tint: 0x1c2029, decay: 0 },
    brass: { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 },
    rope: { tex: 'crackedLeather', tint: 0x8a5a2c, decay: 0.15 },
    white: { tex: 'abbeyLinen', tint: 0xf4ecd8, decay: 0 },   // a sailor's stripes (pass 248, judges: "nothing says pirate")
  };

  // The Torchboy (tools/blender/torchboy.py): a big head under an upturned black pot, its long handle out over his ear, a
  // grin, Brann's red in a striped shirt and his gold sash, huge teal balloon trousers, a torch with a big flame.
  MODEL_DEFS.torchboy = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.29, torsoW: 0.18, torsoD: 0.13, armR: 0.045, legR: 0.1, headR: 0.15, handR: 0.05, footLen: 0.3 },
    posture: { chest: [0.1, 0, 0], neck: [0.06, 0, 0], head: [0.04, 0, 0.06], elbowL: [-0.2, 0, 0], elbowR: [-0.5, 0, 0] },
    materials: {
      skin: CREW.skin, eye: CREW.eye, dark: CREW.dark, shirt: CREW.red, stripe: CREW.white, sash: CREW.sash, boots: CREW.boots,
      pot: CREW.black,
      trousers: { tex: 'abbeyLinen', tint: 0x20a8b4, decay: 0 },
      wood: { tex: 'paviseWood', tint: 0x8a5a30, decay: 0.2 },
      pitch: { tex: 'ashSoot', tint: 0x2a221c, decay: 0.3 },
      burn: { glow: 0xff8a20 },
    },
    body: noBody,
    parts: baked('torchboy', {
      head: ['skin', 'eye', 'dark', 'pot'], neck: ['skin'], chest: ['shirt', 'stripe'], spin: ['shirt', 'sash', 'trousers'],
      armL: ['shirt'], armR: ['shirt'], elbowL: ['shirt', 'skin'], elbowR: ['shirt', 'skin'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'],
      weapon: ['wood', 'pitch', 'burn'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: crewAnim,
    edgeTell: { slot: 'pitch', size: 0.75, along: 0.8 },   // the wind-up glows on the torch's head, not over his body; (pass 284) 0.35 to 0.75: a dot beside the flame, lost on Corvel's floors
  };

  // The Pillager Brute (tools/blender/pillager_brute.py): a bare barrel of a man in Brann's red waistcoat and gold sash,
  // a black beard, a black kerchief (Brann's black headwear) and a gold earring, and a blue house door still burning at its top corner, gripped by a brace on its back.
  MODEL_DEFS.pillagerBrute = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.42, torsoW: 0.3, torsoD: 0.24, armR: 0.1, legR: 0.13, headR: 0.1, handR: 0.08, footLen: 0.3 },
    posture: { chest: [0.18, 0, 0], neck: [0.12, 0, 0], head: [-0.02, 0, 0], elbowL: [-0.1, 0, 0], elbowR: [-0.35, 0, 0] },   // the door rides on his forearm: these keep it upright
    materials: {
      skin: CREW.skin, eye: CREW.eye, dark: CREW.dark, vest: CREW.red, sash: CREW.sash, boots: CREW.boots, cap: CREW.black, brass: CREW.brass, rope: CREW.rope,
      skin: { tex: 'paleSkin', tint: 0x5e3a2a, decay: 0.15 },   // (pass 248, judges twice: "an orange lump, melts into the flame") deep brown, apart from the door's fire and his red vest
      beard: { tex: 'abbeyLinen', tint: 0x2a1a12, decay: 0 },   // a black beard: his face apart from his skin at the game's camera (pass 248, judges)
      trousers: { tex: 'crackedLeather', tint: 0x4a2a18, decay: 0.2 },
      door: { tex: 'paviseWood', tint: 0x2a6ad8, decay: 0.15 },
      iron: { tex: 'ashSoot', tint: 0x24262c, decay: 0 },
      char: { tex: 'ashSoot', tint: 0x140c08, decay: 0.3 },
      burn: { glow: 0xff8a20 },
    },
    body: noBody,
    parts: baked('brute', {
      head: ['skin', 'eye', 'dark', 'beard', 'cap', 'brass'], neck: ['skin'], chest: ['skin', 'vest'], spin: ['skin', 'vest', 'sash', 'trousers'],
      armL: ['skin'], armR: ['skin'], elbowL: ['skin', 'door', 'char', 'iron', 'brass', 'rope', 'burn'], elbowR: ['skin'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: { ...crewAnim, walk: { twist: 0.12, roll: 0.1, headNod: 0.05, elbow: 0.3, drag: 0 } },
    guardArm: { armL: [-0.2, 0, -0.2], elbowL: [-0.02, 0, 0] },   // guarding: the door upright, square before him (the x angles down his arm sum to ~0)
  };

  // The Roof Rat (tools/blender/roof_rat.py): Brann's red bandana knotted behind, brass goggles, a long nose, a sailor's
  // striped shirt under a long black coat, Brann's gold sash, a rope tail, and a sling with a live coal in its cradle.
  MODEL_DEFS.roofRat = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.28, torsoW: 0.17, torsoD: 0.12, armR: 0.05, legR: 0.08, headR: 0.11, handR: 0.045, footLen: 0.26 },
    posture: { chest: [0.32, 0, 0], neck: [0.2, 0, 0], head: [-0.15, 0, 0], elbowL: [-0.5, 0, 0], elbowR: [-0.4, 0, 0] },   // hunched, nose up
    materials: {
      skin: CREW.skin, eye: CREW.eye, dark: CREW.dark, scarf: CREW.red, sash: CREW.sash, brass: CREW.brass, rope: CREW.rope,
      coat: CREW.black, shirt: CREW.white, stripe: CREW.red,
      cord: { tex: 'abbeyLinen', tint: 0xf0dca0, decay: 0, rim: 0.4 },   // the sling's cords, bright (pass 248, judges: "the sling never shows")
      glass: { tex: 'ashSoot', tint: 0x101418, decay: 0, rim: 0.5 },
      breeches: { tex: 'abbeyLinen', tint: 0x2a7a34, decay: 0 },
      rags: { tex: 'archerCanvas', tint: 0x9a7a58, decay: 0.2 },
      leather: { tex: 'crackedLeather', tint: 0x9a6a34, decay: 0.1 },   // the pouch, light tan against his black coat
      burn: { glow: 0xff6a20 },
    },
    body: noBody,
    parts: baked('roofrat', {
      head: ['skin', 'eye', 'dark', 'scarf', 'glass', 'brass'], neck: ['skin'], chest: ['coat', 'shirt', 'stripe'], spin: ['coat', 'shirt', 'sash', 'rope', 'breeches'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'skin'], elbowR: ['coat', 'skin'],
      legL: ['breeches'], legR: ['breeches'], kneeL: ['breeches', 'rags'], kneeR: ['breeches', 'rags'], weapon: ['cord', 'leather', 'burn'],
    }),
    softJoints: joints, weapon: null, eyes: null, anim: crewAnim,
    skirt: { from: 0.88, to: 0.44, take: 0.85, width: 0.1 },   // the coat's tails move as cloth over his thighs (bodykit, pass 239)
  };

  // ---- key poses (js/data/attack-poses.js format) -----------------------------------------------------------------------
  // The sling: the fist raised over his head whirls the cords flat round it, twice, the coal out wide at their end, then
  // the arm whips forward and down as the coal goes. (pass 256, BACKLOG pass 248, the judge: "a long bright cord whirled
  // wide") The weapon bone's z lays the cords out flat from the fist held up before him and its y then turns them round
  // the forearm (in the XYZ order z acts on the cords first, y after); the via keys spin y through two turns.
  // Strike and follow keep y at the last turn's 4 pi, so nothing unwinds: with z back at 0, y only rolls the cords.
  const TURN = Math.PI * 2, whirl = (t, k) => ({ t, armR: [-1.45, 0, -0.5], elbowR: [-0.1, 0, 0], weapon: [0, k * TURN, 1.57] });   // the fist up by 0.2 of the wind-up
  ATTACK_POSES.slingWhirl = {
    ease: { windup: 'linear', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{
      windup: { crouch: 0.08, lean: -0.1, legR: [0.25, 0, 0], spin: [0, -0.4, 0], chest: [-0.15, -0.2, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
                armR: [-1.45, 0, -0.5], elbowR: [-0.1, 0, 0], weapon: [0, 2 * TURN, 1.57], armL: [-1.1, 0, 0.6], elbowL: [-0.4, 0, 0] },
      strike: { crouch: 0.14, lean: 0.3, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.5, 0], chest: [0.3, 0.3, 0], neck: [0.05, -0.2, 0], head: [0, -0.2, 0],
                armR: [-1.4, 0, 0.2], elbowR: [-0.05, 0, 0], weapon: [0.8, 2 * TURN, 0], armL: [0.3, 0, 0.3], elbowL: [-0.2, 0, 0] },
      follow: { crouch: 0.16, lean: 0.35, legL: [-0.52, 0, 0], legR: [0.36, 0, 0], spin: [0, 0.6, 0], chest: [0.35, 0.35, 0], neck: [0.05, -0.25, 0], head: [0, -0.25, 0],
                armR: [-0.6, 0, 0.3], elbowR: [-0.1, 0, 0], weapon: [1.2, 2 * TURN, 0], armL: [0.35, 0, 0.3], elbowL: [-0.2, 0, 0] },
      via: { windup: [whirl(0.2, 0), whirl(0.3, 0.25), whirl(0.4, 0.5), whirl(0.5, 0.75), whirl(0.6, 1), whirl(0.7, 1.25), whirl(0.8, 1.5), whirl(0.9, 1.75)] },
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
    // (pass 268) his pot head stands past his 0.32 m (bodyRadius), and his run and wind-up throw it and the torch ~0.35 m
    // further (lean): a player in front stood in him
    scale: 0.74, bulk: 0.8, radius: 0.32, bodyRadius: 0.5, lean: 0.35, color: 0x20a8b4, weapon: 'club', idle: 'twitch',
    hp: 65, poise: 18, speed: 4.2, turnRate: 6, trackRate: 3, kite: 0.2,   // (pass 266, Aleix: "they are flies") tougher, quicker, at you sooner
    cooldown: [0.35, 0.9], flinchTime: 0.26, staggerTime: 1.0, parriedTime: 1.4,
    // Parried: he reels a moment, then runs 3.2 s, burning, into whoever of his crew is nearest; the fire spreads.
    panic: { after: 0.35, time: 3.2, speed: 6.2, dps: 9, seek: 9, burn: { r: 0.7, dps: 28 }, trail: { every: 0.22, r: 0.55, time: 1.4, dps: 8 } },
    attacks: [
      { id: 'torchJab', signal: 'blue', name: 'Torch Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.55, active: 0.12, follow: 0.12 }], recovery: 0.5,
        damage: 12, poise: 14, knock: 3, lunge: 2.2, range: 1.7, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 0.8 } },
      // A wide swing that leaves a fire where the torch lands.
      { id: 'torchSwing', signal: 'blue', name: 'Burning Swing', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.65 }, markers: glint, chance: 0.6,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.18, fire: { at: [[1.3, 0]], r: 0.8, time: 3, dps: 7 } }], recovery: 0.7,
        damage: 15, poise: 18, knock: 4, lunge: 1.6, range: 1.8, box: { w: 1.8, h: 1.1, d: 1.7, fwd: 1.0, y: 0.8 } },
    ],
  };
  const BRUTE = {
    id: 'pillagerBrute', model: 'pillagerBrute', name: 'Pillager Brute', description: 'A wall of a man behind a house door. Flank him or knock the door aside; roll the slam.',
    // (pass 268) bodyRadius: his drawn chest and door stand ~0.3 m past his radius; a player beside him stood inside him;
    // lean: his door goes ~0.4 m further out in his run and wind-up
    scale: 1.38, bulk: 1.5, radius: 0.62, bodyRadius: 0.95, lean: 0.4, color: 0x2a6ad8, weapon: 'none', idle: 'still',
    hp: 300, poise: 140, speed: 2.1, turnRate: 2.6, trackRate: 1.3, approach: 0.4,
    cooldown: [1.1, 2.0], flinchTime: 0.2, staggerTime: 1.3, parriedTime: 1.8,
    // The door: blows from the front land on it; a heavy knocks it aside and he reels, open.
    guard: { arc: 1.0, damageMul: 0.25, knockMul: 0.2, lowerReach: 1.0, breakers: ['heavy', 'jumpHeavy'] },
    attacks: [
      { id: 'doorBash', signal: 'blue', name: 'Door Bash', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.18 }], recovery: 0.7,
        damage: 22, poise: 34, knock: 9, lunge: 2.8, range: 2.2, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 } },
      // The door hoisted overhead and brought down flat: roll it.
      { id: 'doorSlam', signal: 'red', name: 'Door Slam', anim: 'overhead', pose: 'doorDrop', tracking: { rate: 1.8, commit: 0.55 }, rollOnly: true, chance: 0.4,
        hits: [{ startup: 1.35, active: 0.14, follow: 0.35 }], recovery: 1.1,
        damage: 40, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 2.6, box: { w: 1.6, h: 2.2, d: 2.6, fwd: 1.6, y: 0.9 },
        impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.08 } },
      // The charge: from afar he runs at you behind the door, and anything of his own crew in the way is bowled over.
      { id: 'doorCharge', signal: 'blue', name: 'Door Charge', anim: 'bash', pose: 'doorCharge', tracking: { rate: 2.0, commit: 0.5 }, markers: glint, minRange: 4, chance: 0.6,
        dash: { speed: 8.5, from: 0.45 }, trample: { damage: 30, knock: 14, poise: 200, reach: 0.8 },
        hits: [{ startup: 1.1, active: 0.16, follow: 0.25 }], recovery: 1.0,
        damage: 28, poise: 50, knock: 12, lunge: 3, range: 9, box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
    ],
  };
  const ROOF_RAT = {
    id: 'roofRat', model: 'roofRat', name: 'Roof Rat', description: 'A sling-thrower of the Captain\'s crew. Slings live coals from the roofs; runs when you close in. Corner him.',
    scale: 0.86, bulk: 0.8, radius: 0.34, color: 0x7a52c8, weapon: 'none', idle: 'twitch',   // (pass 273, Aleix's note 8) locked like any foe on the player's level (CONFIG.lock.levelGap)
    hp: 70, poise: 22, speed: 3.4, turnRate: 6, trackRate: 2.6, approach: 0, kite: 0.7,
    cooldown: [0.6, 1.3], flinchTime: 0.26, staggerTime: 1.0, parriedTime: 1.5,   // (pass 266) slings sooner
    flee: { reach: 3.2, time: 1.4, rest: 3.5, speed: 1.25 },
    attacks: [
      { id: 'slingShot', signal: 'red', name: 'Hot Coal',   // (pass 248) a live coal from the burning roofs, not a stone: Corvel burning
        anim: 'draw', pose: 'slingWhirl', tracking: { rate: 2.6, commit: 0.8 },
        windupTrail: { from: [0, -0.42, 0], to: [0, -0.84, 0], life: 0.26 },   // (pass 256) the whirled cords' outer half and the coal, a fan of fire
        projectile: { speed: 20, gravity: 7, size: 0.1, look: 'coal' }, minRange: 3.5, range: 22,
        hits: [{ startup: 1.0, active: 0.1, follow: 0.12 }], recovery: 0.55, damage: 14, poise: 18, knock: 3, lunge: 0,
        box: { w: 0.4, h: 0.4, d: 0.4, fwd: 0.5, y: 1.5 } },
      { id: 'ratKick', signal: 'blue', name: 'Kick', anim: 'kick', pose: 'enemyKick', tracking: { rate: 3, commit: 0.7 }, markers: glint,
        hits: [{ startup: 0.42, active: 0.12, follow: 0.12 }], recovery: 0.45,
        damage: 10, poise: 26, knock: 8, lunge: 2, range: 1.6, box: { w: 1.0, h: 1.0, d: 1.4, fwd: 0.9, y: 0.5 } },
    ],
  };
  for (const d of [TORCHBOY, BRUTE, ROOF_RAT]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

