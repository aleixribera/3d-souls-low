// Moved from js/data/hookrock-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Hook Rock's own foes (pass 380; docs/islands/hookrock/sheet.md "Foes", critique 367: "four stocky striped men"): five
// kinds with five builds, each its own Blender figure (tools/blender/hr_*.py on tools/blender/hookrock_kit.py, packed in
// js/baked/hookrock-foes.js), placed by js/levels/hookrock-foes.js (HOOKROCK_KINDS[kind].enemy).
//   Bolter       prisoner, the mover: crouched and long-armed, a shiv in each fist, broken shackles. Shiv Flurry (four
//                cuts, deflect the last), the Lunge (low and fast), the Drop (a leap from afar, roll it).
//   Turnkey      warder, holds his ground: 2.6 m and gaunt in Bertil's slate coat and rust apron, a stovepipe, a giant
//                key and a lamp. Press and Strike (a palm, then the key: deflect the key), Key in the Floor (a line of
//                stones flipped toward you: side-step it).
//   Chain Gang   prisoners, one foe in two bodies: two big convicts chained ankle to ankle, an iron ball. Chain Sweep
//                (at the shins: jump it), Bear Hug (arms wide: roll sideways), Ball Lob (from afar: a thrown ball).
//   Hound        warder, the one that is not a man: Bertil's gaol mastiff on four legs in a rusted cage muzzle. Bite
//                (quick), Pounce (a crouch, a leap: roll sideways), Muzzle Butt (a head-down charge: side-step).
//   the Trusty   the miniboss: Bertil's favourite, a 2.9 m pear of a man in stripes and a tiny gaoler's cap, his doll in
//                a little cage on a chain. Lullaby Swing (the cage round him, low: jump or roll), Tantrum (three stamps:
//                roll out after the first), Shove Off (a two-handed push: deflect).
// (pass 387) Each kind's `moves` (js/foe-moves.js): its approach and, in a riot (js/riot.js), whom it goes for. The
// Bolter's climb, the manacles, the Chain Gang's snag and the hand are later passes' work (PLAN S5): these are simple attacks with fair tells on the fields that exist. Pace as Corvel's (corvel-officers.js):
// a quick wind-up 0.45-0.6 s, a heavy one 0.9-1.3 s, `noRepeat: 1`.
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const STRIPE = flat('abbeyLinen', 0xf4f2ea), BLACK = flat('ashSoot', 0x15151a);   // Bertil's own stripes (giant-skeleton.js)
  const IRON = { tex: 'ashSoot', tint: 0x3a3e46, decay: 0.1, steel: true, rim: 0.35 };
  const parts = (prefix, bonesOf, weaponBones = ['weapon']) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(weaponBones.includes(bone) ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.2, breath: 0.025, headDrift: 0.08, sway: 0.03, twitch: 0.1 },
    walk: { twist: 0.15, roll: 0.05, headNod: 0.06, elbow: 0.3, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  // (pass 383) a cold moon rim, so each figure's outline parts from the night yard at 10 m (judges 380: "small, dark")
  const MOON = { rim: 1.6, rimColor: 0xb8d0ff };
  const soft = { chest: 0.25, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };

  // ---- the figures ------------------------------------------------------------------------------------------------
  MODEL_DEFS.hrBolter = {
    ...MOON, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.32, torsoW: 0.26, torsoD: 0.2, armR: 0.07, legR: 0.08, headR: 0.13,   // (pass 401) burlier: judges 383 "thin beside Bertil"
     handR: 0.06, footLen: 0.26 },
    limbs: { armL: { len: 1.45 }, armR: { len: 1.45 } },   // arms to his knees (tools/blender/hr_bolter.py ARM)
    posture: { chest: [0.85, 0, 0], neck: [0.05, 0, 0], head: [-0.85, 0, 0], armL: [-0.25, 0, -0.12], armR: [-0.25, 0, 0.12], elbowL: [-0.35, 0, 0], elbowR: [-0.35, 0, 0] },
    // (pass 383) bare to the waist, a red rag bandana and the torn shirt knotted round him: told from the striped
    // Chain Gang and Trusty by his build and his skin, not his stripes
    materials: { skin: { tex: 'paleSkin', tint: 0xc8845a, decay: 0.15, value: 1.15 }, eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
      teeth: flat('abbeyLinen', 0xf0e8d0), stripe: STRIPE, black: BLACK, iron: IRON, blade: { tex: 'dentedSteel', tint: 0xdde2ea, decay: 0.1, steel: true, lift: 0.25 }, rag: flat('crackedLeather', 0x8a6a48, 0.2),
      band: { tex: 'rottenCloth', tint: 0xe8301c, decay: 0.1, lift: 0.35 } },
    body: nobody,
    parts: parts('hrbolt:', { head: ['skin', 'eye', 'dark', 'teeth', 'band'], neck: ['skin'], chest: ['skin', 'band'], spin: ['stripe', 'black'], armL: ['skin'], armR: ['skin'],
      elbowL: ['skin', 'iron', 'blade', 'rag'], elbowR: ['skin', 'iron'], legL: ['stripe', 'black'], legR: ['stripe', 'black'], kneeL: ['stripe', 'black', 'skin'], kneeR: ['stripe', 'black', 'skin'],
      weapon: ['blade', 'rag'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'blade', size: 0.4, along: 0.8 }, anim,
  };
  MODEL_DEFS.hrTurnkey = {
    ...MOON, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.31, torsoW: 0.25, torsoD: 0.18, armR: 0.08, legR: 0.08, headR: 0.12,   // (pass 401) a fuller greatcoat
     handR: 0.05, footLen: 0.28 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { head: [-0.1, 0, 0], elbowL: [-0.25, 0, 0], elbowR: [-0.4, 0, 0] },
    materials: { skin: { tex: 'rotSkin', tint: 0xb0a080, decay: 0.2 }, eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
      coat: { tex: 'abbeyLinen', tint: 0x5a7ad0, decay: 0.15, rim: 0.4 }, apron: { tex: 'crackedLeather', tint: 0xd8682a, decay: 0.2, lift: 0.3 },   // Bertil's slate coat and rust apron (giant-skeleton.js), (pass 383) brighter to read at night
      cap: flat('ashSoot', 0x1e2234), trousers: flat('ashSoot', 0x24283a), boots: flat('ashSoot', 0x1a1412), brass: { tex: 'wornGilt', tint: 0xffc840, decay: 0.1, rim: 0.5, lift: 0.3 },
      iron: IRON, key: { tex: 'wornGilt', tint: 0xffc850, decay: 0.1, rim: 0.6, lift: 0.4 }, lamp: { glow: 0xffb040 }, belt: { tex: 'crackedLeather', tint: 0xd8682a, decay: 0.1, lift: 0.35 } },   // (pass 401, judges) the key bright brass: in rust it read as a wooden club; the belt his apron's rust, so the coat breaks from behind
    body: nobody,
    parts: parts('hrturn:', { head: ['skin', 'eye', 'dark', 'cap', 'brass'], neck: ['skin'], chest: ['coat', 'brass'], spin: ['coat', 'apron', 'belt', 'iron'], armL: ['coat'], armR: ['coat'],
      elbowL: ['coat', 'skin', 'iron', 'lamp'], elbowR: ['coat', 'skin'], legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['key'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.3, take: 0.85, width: 0.12 }, weapon: null, eyes: null, edgeTell: { slot: 'key', size: 0.6, along: 0.9 }, anim,
  };
  // The Chain Gang: the arm bones at the two men's outer shoulders (tools/blender/hr_chaingang.py: SX 0.64)
  MODEL_DEFS.hrChainGang = {
    ...MOON, faction: 'ashen', budget: 'boss', fit: 1.0,   // two bodies: two enemies' 3,000 (tests/hookrock-foe-figures.cjs holds it there); the budget classes are enemy, player and boss
    proportions: { shoulderX: 0.64, torsoW: 0.5, torsoD: 0.2, armR: 0.08, legR: 0.1, headR: 0.13, handR: 0.08, footLen: 0.3 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { armL: [-0.25, 0, -0.1], armR: [-0.25, 0, 0.1], elbowL: [-0.35, 0, 0], elbowR: [-0.35, 0, 0] },   // tools/blender/hr_chaingang.py ARM and posture
    // (pass 383) one hunched mass under one wooden yoke: a fused striped back, two heads out front, a huge spiked ball
    materials: { skin: { tex: 'paleSkin', tint: 0xd09060, decay: 0.15, value: 1.1 }, skin2: { tex: 'rotSkin', tint: 0xa06038, decay: 0.15, value: 1.1 },
      eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 }, teeth: flat('abbeyLinen', 0xf0e8d0),
      hair: flat('ashSoot', 0x1a1210), stripe: STRIPE, black: BLACK, iron: IRON, ball: { tex: 'dentedSteel', tint: 0x8a94a4, decay: 0, steel: true, rim: 1, lift: 0.3 },
      wood: { tex: 'paviseWood', tint: 0xd8944a, decay: 0.1, lift: 0.3 }, wool: { tex: 'rottenCloth', tint: 0xe8301c, decay: 0.1, lift: 0.35 },
      brass: { tex: 'wornGilt', tint: 0xffc840, decay: 0.1, rim: 0.5, lift: 0.3 } },
    body: nobody,
    parts: parts('hrgang:', { chest: ['stripe', 'black', 'skin', 'skin2', 'eye', 'dark', 'teeth', 'hair', 'iron', 'wood', 'wool', 'brass'], spin: ['stripe', 'black', 'iron'], armL: ['skin', 'black'], armR: ['skin2', 'black'],
      elbowL: ['skin', 'iron'], elbowR: ['skin2', 'iron'], legL: ['black'], legR: ['black'], kneeL: ['black', 'iron'], kneeR: ['black', 'iron'], weapon: ['iron', 'ball'] }),
    softJoints: { armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.1, legR: 0.1, kneeL: 0.08, kneeR: 0.08 }, weapon: null, eyes: null,
    edgeTell: { slot: 'ball', size: 0.7, along: 1 }, anim: { ...anim, walk: { ...anim.walk, twist: 0.05, roll: 0.02 } },
  };
  // The Hound on four legs, as the Antlered Hunger stands (`gait: 'four'`): the chest pitched level, the arms its forelegs
  MODEL_DEFS.hrHound = {
    ...MOON, faction: 'ashen', budget: 'enemy', fit: 1.0, gait: 'four',
    proportions: { shoulderX: 0.21, torsoW: 0.24, torsoD: 0.3, armR: 0.08, legR: 0.09, headR: 0.18, handR: 0.08, footLen: 0.25 },
    limbs: { armL: { len: 1.72 }, armR: { len: 1.72 } },
    posture: { chest: [1.38, 0, 0], neck: [-0.55, 0, 0], head: [-0.75, 0, 0], armL: [-1.36, 0, 0], armR: [-1.36, 0, 0], elbowL: [0.12, 0, 0], elbowR: [0.12, 0, 0] },
    materials: { fur: { tex: 'margitFur', tint: 0xd09050, decay: 0.15, rim: 0.4, value: 1.5 }, ruff: { tex: 'abbeyLinen', tint: 0x8a7a6a, decay: 0.2, rim: 0.4 },   // Bertil's hump; (pass 383) a warm tan to read at night
      belly: { tex: 'margitFur', tint: 0xe0c098, decay: 0.15, value: 1.2 }, rust: { tex: 'dentedSteel', tint: 0xdfe4ec, decay: 0.05, steel: true, rim: 0.8, lift: 0.4 },   // (pass 401, judges: the rust cage did not read on the dark face) pale steel
      iron: { ...IRON, tint: 0x8a909c, lift: 0.2 }, collar: { tex: 'crackedLeather', tint: 0xd02818, decay: 0.15, lift: 0.35 }, eye: { glow: 0xff6a28 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0 }, teeth: flat('abbeyLinen', 0xf0e8d0), nose: flat('ashSoot', 0x101010) },
    body: nobody,
    parts: parts('hrhound:', { chest: ['fur', 'ruff', 'belly'], spin: ['fur', 'ruff'], neck: ['fur', 'iron', 'collar'], head: ['fur', 'eye', 'dark', 'teeth', 'nose', 'rust', 'belly'],
      armL: ['fur'], armR: ['fur'], elbowL: ['fur', 'dark'], elbowR: ['fur', 'dark'], legL: ['fur'], legR: ['fur'], kneeL: ['fur'], kneeR: ['fur'] }, []),
    softJoints: { neck: 0.12, armL: 0.12, armR: 0.12, legL: 0.12, legR: 0.12 }, weapon: null, eyes: null, anim,
  };
  MODEL_DEFS.hrTrusty = {
    ...MOON, faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss: a boss's budget (models.js triBudget)
    proportions: { shoulderX: 0.4, torsoW: 0.4, torsoD: 0.35, armR: 0.1, legR: 0.14, headR: 0.14, handR: 0.1, footLen: 0.32 },
    limbs: { armL: { len: 1.25 }, armR: { len: 1.25 } },
    posture: { chest: [0.12, 0, 0], head: [-0.15, 0, 0], elbowL: [-0.25, 0, 0], elbowR: [-0.4, 0, 0] },
    materials: { skin: { tex: 'paleSkin', tint: 0xe8a890, decay: 0.15, value: 1.1 }, eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
      teeth: flat('abbeyLinen', 0xf0e8d0), stripe: STRIPE, black: BLACK, iron: IRON, cap: { tex: 'ashSoot', tint: 0x4a68c8, decay: 0.1, lift: 0.3 }, brass: { tex: 'wornGilt', tint: 0xffc840, decay: 0.1, rim: 0.5, lift: 0.3 },
      belt: flat('crackedLeather', 0x7a3c1a, 0.2),
      doll: flat('abbeyLinen', 0xe8dcc0), dollStripe: BLACK, thread: flat('abbeyLinen', 0xc02018) },
    body: nobody,
    parts: parts('hrtrusty:', { head: ['skin', 'eye', 'dark', 'teeth', 'cap', 'brass'], chest: ['stripe', 'black', 'cap'], spin: ['stripe', 'black', 'belt', 'brass'], armL: ['skin'], armR: ['skin'],
      elbowL: ['skin'], elbowR: ['skin'], legL: ['stripe', 'black'], legR: ['stripe', 'black'], kneeL: ['stripe', 'black', 'skin'], kneeR: ['stripe', 'black', 'skin'],
      weapon: ['iron', 'doll', 'dollStripe', 'thread'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.7, along: 1 }, anim,
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // The Bolter's flurry: both shivs cocked back low (the tell), then four cuts, right, left, right, left
  const cocked = { crouch: 0.3, lean: 0.1, armL: [0.5, 0, -0.2], elbowL: [-1.4, 0, 0], armR: [0.5, 0, 0.2], elbowR: [-1.4, 0, 0], head: [-0.1, 0, 0] };
  const cutR = { crouch: 0.26, lean: 0.25, spin: [0, 0.35, 0], armR: [-1.3, 0, -0.4], elbowR: [-0.2, 0, 0], armL: [0.3, 0, -0.2], elbowL: [-1.2, 0, 0] };
  const cutL = { crouch: 0.26, lean: 0.25, spin: [0, -0.35, 0], armL: [-1.3, 0, 0.4], elbowL: [-0.2, 0, 0], armR: [0.3, 0, 0.2], elbowR: [-1.2, 0, 0] };
  ATTACK_POSES.bolterFlurry = { ease: E4, hits: [{ windup: cocked, strike: cutR }, { windup: cutR, strike: cutL }, { windup: cutL, strike: cutR }, { windup: { ...cutR, crouch: 0.34 }, strike: { ...cutL, lean: 0.35 } }] };
  // The Lunge: dropped low on his haunches, then both shivs driven out ahead of him
  const low = { crouch: 0.45, lean: 0.05, armL: [0.6, 0, -0.3], elbowL: [-0.9, 0, 0], armR: [0.6, 0, 0.3], elbowR: [-0.9, 0, 0] };
  const lunged = { crouch: 0.2, lean: 0.45, armL: [-1.4, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-1.4, 0, -0.1], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.bolterLunge = { ease: E4, hits: [{ windup: low, strike: lunged, follow: { ...lunged, lean: 0.5 } }] };
  // The Drop: crouched to spring, both shivs over his head, down on you from above
  const sprung = { crouch: 0.5, lean: 0.0, armL: [-2.6, 0, 0.3], elbowL: [-0.6, 0, 0], armR: [-2.6, 0, -0.3], elbowR: [-0.6, 0, 0] };
  const dropped = { crouch: 0.4, lean: 0.4, armL: [-0.9, 0, 0.2], elbowL: [-0.1, 0, 0], armR: [-0.9, 0, -0.2], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.bolterDrop = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: sprung, strike: dropped, follow: { ...dropped, crouch: 0.45 } }] };
  // The Turnkey's Press and Strike: the open left palm thrust at you, then the key raised over his head and brought down
  const palmBack = { armL: [0.3, 0, -0.2], elbowL: [-1.3, 0, 0], spin: [0, 0.3, 0], armR: [-0.3, 0, 0] };
  const palmOut = { lean: 0.15, armL: [-1.5, 0, 0.1], elbowL: [-0.05, 0, 0], spin: [0, -0.2, 0], armR: [-0.3, 0, 0] };
  const keyUp = { lean: -0.1, armL: [-1.2, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-2.9, 0, 0.1], elbowR: [-0.7, 0, 0], chest: [-0.12, 0, 0] };
  // (pass 401) his key comes down nearer him (lean 0.3 -> 0.2, `driven` 0.5 -> 0.25): in recovery it passed 0.59 m into a
  // Bolter in front of him (tools/glitch-sweep.cjs `figure past body`)
  const keyDown = { crouch: 0.2, lean: 0.2, armL: [-0.4, 0, 0], armR: [-1.0, 0, 0], elbowR: [-0.1, 0, 0], chest: [0.15, 0, 0] };
  ATTACK_POSES.turnkeyPress = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: palmBack, strike: palmOut }, { windup: keyUp, strike: keyDown, follow: { ...keyDown, crouch: 0.2 } }] };
  // Key in the Floor: the key hoisted high in both hands, then driven down into the stones before him and turned
  const hoist = { lean: -0.15, chest: [-0.2, 0, 0], armR: [-3.0, 0, 0.1], elbowR: [-0.5, 0, 0], armL: [-2.9, 0, -0.3], elbowL: [-0.7, 0, 0] };
  const driven = { crouch: 0.45, lean: 0.25, chest: [0.2, 0, 0], armR: [-0.7, 0, 0.1], elbowR: [-0.05, 0, 0], armL: [-0.7, 0, -0.3], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.turnkeyFloor = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: hoist, strike: driven, follow: { ...driven, spin: [0, 0.4, 0] } }] };
  // The Chain Gang's sweep: both lean back, the ball out wide and wound round, then swung through at the shins
  const wound = { lean: -0.15, spin: [0, -1.0, 0], armR: [-0.3, 0, 1.3], elbowR: [-0.1, 0, 0], weapon: [0, 0, 0.6] };
  const swept = { lean: -0.1, crouch: 0.1, spin: [0, 1.2, 0], armR: [-0.6, 0, 1.2], elbowR: [-0.1, 0, 0], weapon: [0, 0, 1.2] };
  ATTACK_POSES.gangSweep = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' }, lag: { weapon: 0.1 }, hits: [{ windup: wound, strike: swept }] };
  // Bear Hug: their outer arms thrown wide (the tell), then closed round you
  const wide = { lean: -0.05, armL: [-0.7, 0, -1.4], elbowL: [-0.2, 0, 0], armR: [-0.7, 0, 1.4], elbowR: [-0.2, 0, 0] };
  const hugged = { lean: 0.25, crouch: 0.1, armL: [-1.4, 0, 0.5], elbowL: [-0.6, 0, 0], armR: [-1.4, 0, -0.5], elbowR: [-0.6, 0, 0] };
  ATTACK_POSES.gangHug = { ease: E4, hits: [{ windup: wide, strike: hugged, follow: { ...hugged, crouch: 0.15 } }] };
  // Ball Lob: the ball whirled up behind the right-hand man's head, then flung
  const whirl = { lean: -0.2, spin: [0, -0.6, 0], armR: [-3.0, 0, 0.3], elbowR: [-0.4, 0, 0], weapon: [-1.5, 0, 0] };
  const flung = { lean: 0.3, spin: [0, 0.4, 0], armR: [-1.3, 0, 0], elbowR: [-0.05, 0, 0], weapon: [0.5, 0, 0] };
  ATTACK_POSES.gangLob = { ease: E4, lag: { weapon: 0.1 }, hits: [{ windup: whirl, strike: flung }] };
  // The Hound (on its stance): Bite, its head drawn up and back then snapped forward; Pounce, haunches down then flung
  // forward forelegs first; Muzzle Butt, the head dropped low with the cage levelled, then driven in
  const reared = { crouch: 0.15, neck: [-0.35, 0, 0], head: [-0.25, 0, 0], lean: -0.1 };
  const snapped = { crouch: 0.1, neck: [0.4, 0, 0], head: [0.3, 0, 0], lean: 0.2 };
  ATTACK_POSES.houndBite = { ease: E4, hits: [{ windup: reared, strike: snapped }] };
  const haunches = { crouch: 0.45, lean: -0.2, neck: [0.2, 0, 0], head: [0.1, 0, 0], armL: [-0.2, 0, 0], armR: [-0.2, 0, 0], legL: [-0.5, 0, 0], kneeL: [0.9, 0, 0], legR: [-0.5, 0, 0], kneeR: [0.9, 0, 0] };
  const pounced = { crouch: 0.1, lean: 0.25, neck: [0.1, 0, 0], head: [0.15, 0, 0], armL: [-0.9, 0, 0], elbowL: [0.3, 0, 0], armR: [-0.9, 0, 0], elbowR: [0.3, 0, 0], legL: [0.6, 0, 0], legR: [0.6, 0, 0] };
  ATTACK_POSES.houndPounce = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: haunches, strike: pounced, follow: { ...pounced, crouch: 0.3 } }] };
  const lowered = { crouch: 0.25, neck: [0.45, 0, 0], head: [0.35, 0, 0], armL: [0.3, 0, 0], armR: [0.3, 0, 0] };
  const butted = { crouch: 0.15, lean: 0.35, neck: [0.5, 0, 0], head: [0.2, 0, 0], legL: [0.5, 0, 0], legR: [-0.5, 0, 0], armL: [-0.5, 0, 0], armR: [0.4, 0, 0] };
  ATTACK_POSES.houndButt = { ease: E4, hits: [{ windup: lowered, strike: butted, follow: { ...butted, lean: 0.4 } }] };
  // The Trusty: Lullaby Swing, the little cage out wide on its chain, wound back, one whole turn of him; Tantrum, a
  // foot raised high and both fists up (the tell), three stamps, left, right, left; Shove Off, both palms drawn back, then thrust
  const swingOut = { crouch: 0.15, lean: 0.05, spin: [0, -1.1, 0], armR: [-0.3, 0, 1.3], elbowR: [-0.1, 0, 0], armL: [-0.4, 0, -0.4], weapon: [0, 0, 0.8] };
  const swungRound = { ...swingOut, crouch: 0.2, spin: [0, 4.2, 0], weapon: [0, 0, 1.3] };
  ATTACK_POSES.trustySwing = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' }, lag: { weapon: 0.12 },
    hits: [{ windup: swingOut, strike: swungRound, follow: { ...swungRound, spin: [0, 2 * Math.PI, 0] } }] };
  const footUp = side => ({ lean: -0.1, ['leg' + side]: [-1.1, 0, 0], ['knee' + side]: [1.3, 0, 0], armL: [-2.4, 0, -0.3], elbowL: [-0.6, 0, 0], armR: [-2.4, 0, 0.3], elbowR: [-0.6, 0, 0] });
  const stamped = { crouch: 0.25, lean: 0.15, armL: [-0.6, 0, -0.2], armR: [-0.6, 0, 0.2], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
  ATTACK_POSES.trustyTantrum = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: footUp('L'), strike: stamped }, { windup: footUp('R'), strike: stamped }, { windup: footUp('L'), strike: { ...stamped, crouch: 0.3 } }] };
  const palmsBack = { crouch: 0.15, spin: [0, 0, 0], armL: [0.5, 0, -0.3], elbowL: [-1.5, 0, 0], armR: [0.5, 0, 0.3], elbowR: [-1.5, 0, 0] };
  const shoved = { crouch: 0.1, lean: 0.35, armL: [-1.5, 0, 0.2], elbowL: [-0.1, 0, 0], armR: [-1.5, 0, -0.2], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.trustyShove = { ease: E4, hits: [{ windup: palmsBack, strike: shoved, follow: { ...shoved, lean: 0.4 } }] };
  // (pass 401) Calls for Bertil (the sheet's "Favourite"): the doll's cage held up high in both hands and his head thrown
  // back to scream at the storm (the tell, 1.5 s), then hunched over it as Bertil's blow falls on the marked spot
  const screaming = { lean: -0.2, chest: [-0.3, 0, 0], head: [-0.5, 0, 0], armR: [-3.0, 0, 0.15], elbowR: [-0.2, 0, 0], armL: [-2.7, 0, -0.35], elbowL: [-0.4, 0, 0], weapon: [-0.6, 0, 0] };
  const cradled = { crouch: 0.3, lean: 0.25, chest: [0.3, 0, 0], head: [0.2, 0, 0], armR: [-1.0, 0, 0.2], elbowR: [-0.9, 0, 0], armL: [-1.0, 0, -0.2], elbowL: [-1.2, 0, 0] };
  ATTACK_POSES.trustyCall = { ease: { ...E4, windup: 'outCubic' }, hits: [{ windup: screaming, strike: cradled, follow: { ...cradled, crouch: 0.35 } }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  // (pass 383) Each body fits its figure at its scale (tools/glitch-sweep.cjs --level=hookrock, `fights`: no figure pressed
  // into the player's): `bodyRadius` round it, `front` what it carries ahead of it always (the Hound's head, the
  // Bolter's crouch, the Turnkey's key), `lean` how much further its run and blows reach (js/enemy.js bodyAhead).
  // (pass 393) the Bolter's lean 0.5 -> 0.65, the Turnkey's 0.4 -> 0.9: their blows at a rioting foe reached 0.6-1.1 m past
  // (tools/glitch-sweep.cjs `figure past body`, at a foe).
  // (pass 397) `reel`: their parried reels reached past that (Bolter 0.56, Chain Gang 0.7, Hound 0.5 m, the same measure).
  // (pass 401) bodies kept as pass 397 left them: wider spacing for the fatter figures (leans 1.0) cut the riots' blows at
  // each other (in-page `Riot:` 1 blow in 12 s), as a foe's reach to a rival stops at its body, not its figure (BACKLOG).
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.2, staggerTime: 1.2, parriedTime: 1.8, noRepeat: 1 };
  const BOLTER = { ...foe, id: 'hrBolter', model: 'hrBolter', name: 'Bolter',
    description: 'An escaped convict who runs the bars. Deflect the last cut of his flurry; roll his drop and hit him as he rises.',
    scale: 1.6, bulk: 1, radius: 0.6, bodyRadius: 0.9, front: 0.45, lean: 0.8, reel: 0.6, color: 0xf4f2ea, weapon: 'sword', idle: 'guard',
    hp: 170, poise: 60, speed: 3.6, turnRate: 6, trackRate: 2.6, approach: 0.2, kite: 0.3, cooldown: [1.0, 1.6],
    // (pass 387) hard cuts left and right, working round your side; in a riot he goes for whoever is losing
    moves: { approach: { style: 'dart', speed: 7, time: 0.3, rest: [0.25, 0.7], side: 0.8 }, flank: { at: Math.PI / 2, weight: 0.3 }, riot: { prey: 'weakest', dmg: 1.6 } },
    attacks: [
      { id: 'boltFlurry', signal: 'blue', name: 'Shiv Flurry', anim: 'stab', pose: 'bolterFlurry', tracking: { rate: 3, commit: 0.7 }, markers: glint(3),
        hits: [{ startup: 0.45, active: 0.1, follow: 0.06 }, { startup: 0.35, active: 0.1, follow: 0.06 }, { startup: 0.35, active: 0.1, follow: 0.06 }, { startup: 0.45, active: 0.12, follow: 0.16 }],
        recovery: 0.8, damage: 7, poise: 10, knock: 2, lunge: 0.8, range: 2.2, box: { w: 1.2, h: 1.2, d: 1.8, fwd: 1.1, y: 1.0 } },
      { id: 'boltLunge', signal: 'blue', name: 'Lunge', anim: 'thrust', pose: 'bolterLunge', tracking: { rate: 2.6, commit: 0.5 }, markers: glint(0), minRange: 3, chance: 0.9,
        dash: { speed: 9, from: 0.5 }, hits: [{ startup: 0.5, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 30, knock: 5, lunge: 2.5, range: 8, box: { w: 1.0, h: 1.2, d: 1.8, fwd: 1.2, y: 0.9 } },
      { id: 'boltDrop', signal: 'red', name: 'The Drop', anim: 'overhead', pose: 'bolterDrop', rollOnly: true, tracking: { rate: 2.2, commit: 0.45 }, minRange: 4, chance: 0.7,
        hits: [{ startup: 0.9, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 10, short: 1.2 }, impact: { ring: 1.6, crack: 0.8, dust: 10, shake: 0.06 } }],
        recovery: 1.4, damage: 22, heavy: true, poise: 50, knock: 6, lunge: 0, range: 10, box: { w: 1.6, h: 1.8, d: 1.8, fwd: 0.8, y: 0.9 } },
    ] };
  const TURNKEY = { ...foe, id: 'hrTurnkey', model: 'hrTurnkey', name: 'Turnkey',
    description: 'Bertil\'s warder on his rounds. Deflect his key after the palm; side-step the stones his key flips.',
    scale: 1.55, bulk: 1, radius: 0.6, bodyRadius: 0.9, front: 0.35, lean: 1.0, color: 0x3a4664, weapon: 'club', idle: 'still',
    hp: 240, poise: 110, speed: 2.4, turnRate: 4, trackRate: 1.8, approach: 0.5, kite: 0.1, cooldown: [1.3, 2.0],
    // (pass 387) a slow measured walk, then a long stride in with the key; in a riot he takes the biggest convict
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.5 }, riot: { prey: 'strongest', dmg: 0.6 } },
    attacks: [
      { id: 'turnPress', signal: 'blue', name: 'Press and Strike', anim: 'chop', pose: 'turnkeyPress', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14, damage: 6 }, { startup: 0.9, active: 0.14, follow: 0.24 }],
        recovery: 0.9, damage: 20, poise: 34, knock: 5, lunge: 1.2, range: 2.8, box: { w: 1.4, h: 2.2, d: 2.6, fwd: 1.6, y: 1.1 } },
      { id: 'turnFloor', signal: 'red', name: 'Key in the Floor', anim: 'overhead', pose: 'turnkeyFloor', noParry: true, tracking: { rate: 2.0, commit: 0.5 }, chance: 0.8, minRange: 2.5,
        hits: [{ startup: 1.0, active: 0.25, follow: 0.4, impact: { ring: 1.2, crack: 1.6, dust: 14, shake: 0.08, at: 0.7 } }],
        recovery: 1.3, damage: 22, poise: 50, knock: 7, lunge: 0, range: 6.5, box: { w: 1.4, h: 1.2, d: 6.0, fwd: 3.4, y: 0.5 } },
    ] };
  const CHAIN_GANG = { ...foe, id: 'hrChainGang', model: 'hrChainGang', name: 'Chain Gang',
    description: 'Two convicts on one chain. Jump the chain at your shins; roll sideways from the hug; their thrown ball lands where its shadow is.',
    scale: 1.75, bulk: 1, radius: 1.1, bodyRadius: 1.65, front: 0.4, reel: 0.95, color: 0xf4f2ea, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    hp: 380, poise: 160, speed: 2.0, turnRate: 2.6, trackRate: 1.6, approach: 0.5, kite: 0, cooldown: [1.4, 2.1],
    // (pass 387) two men hauling one chain: a heavy shuffle, a lurch in; in a riot they fall on whoever is nearest
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.3 }, riot: { prey: 'nearest', dmg: 1.6 } },
    attacks: [
      { id: 'gangSweep', signal: 'red', name: 'Chain Sweep', anim: 'sweep', pose: 'gangSweep', noParry: true, tracking: { rate: 1.8, commit: 0.55 },
        hits: [{ startup: 1.0, active: 0.22, follow: 0.2 }], recovery: 1.2, damage: 20, poise: 40, knock: 6, lunge: 0.3, range: 3.2, box: { w: 5.0, h: 0.8, d: 4.0, fwd: 1.0, y: 0.35 } },
      { id: 'gangHug', signal: 'red', name: 'Bear Hug', anim: 'shove', pose: 'gangHug', noParry: true, rollOnly: true, tracking: { rate: 2.2, commit: 0.6 }, chance: 0.7,
        hits: [{ startup: 0.8, active: 0.16, follow: 1.7, seize: { at: [0, 1.4, 1.4], lift: 0.3, time: 1.4, dps: 9, escape: 0.22, throw: 8 } }], recovery: 0.9,
        damage: 6, poise: 40, knock: 0, lunge: 1.6, range: 2.6, box: { w: 2.2, h: 1.8, d: 1.8, fwd: 1.3, y: 1.1 } },
      { id: 'gangLob', signal: 'red', name: 'Ball Lob', anim: 'draw', pose: 'gangLob', tracking: { rate: 2.2, commit: 0.8 }, minRange: 4.5, range: 16, chance: 0.8,
        projectile: { speed: 13, gravity: 9, size: 0.35, look: 'rock' },
        hits: [{ startup: 1.1, active: 0.1, follow: 0.2 }], recovery: 1.0, damage: 22, poise: 40, knock: 7, lunge: 0, box: { w: 0.8, h: 0.8, d: 0.8, fwd: 0.6, y: 1.6 } },
    ] };
  const HOUND = { ...foe, id: 'hrHound', model: 'hrHound', name: 'Hound',
    description: 'Bertil\'s gaol mastiff. Roll sideways when it crouches to pounce; side-step its charge.',
    scale: 1.6, bulk: 1, radius: 0.75, bodyRadius: 1.1, front: 0.55, lean: 1.0, reel: 0.5, color: 0x8a7458, weapon: 'none', idle: 'still',
    hp: 190, poise: 70, speed: 4.2, turnRate: 6, trackRate: 2.6, approach: 0.2, kite: 0.1, cooldown: [1.0, 1.7],
    // (pass 387) it circles and works round to your back; in a riot it pins the prisoner nearest it
    moves: { approach: { style: 'circle', speed: 0.9, flip: [1.2, 2.6] }, flank: { at: Math.PI, weight: 0.4 }, riot: { prey: 'nearest', dmg: 0.6 } },
    attacks: [
      { id: 'houndBite', signal: 'blue', name: 'Bite', anim: 'thrust', pose: 'houndBite', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.7, damage: 14, poise: 20, knock: 3, lunge: 1.6, range: 2.4, box: { w: 1.0, h: 1.2, d: 1.8, fwd: 1.7, y: 1.0 } },
      { id: 'houndPounce', signal: 'red', name: 'Pounce', anim: 'thrust', pose: 'houndPounce', rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3.5, chance: 0.9,
        hits: [{ startup: 0.6, active: 0.16, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.2 } }], recovery: 1.2, damage: 20, poise: 40, knock: 6, lunge: 0, range: 9,
        box: { w: 1.4, h: 1.4, d: 2.0, fwd: 1.4, y: 0.8 } },
      { id: 'houndButt', signal: 'red', name: 'Muzzle Butt', anim: 'bash', pose: 'houndButt', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, minRange: 3, chance: 0.8,
        dash: { speed: 10, from: 0.5 }, hits: [{ startup: 0.5, active: 0.2, follow: 0.2 }], recovery: 1.1, damage: 16, poise: 40, knock: 9, lunge: 3, range: 9,
        box: { w: 1.2, h: 1.2, d: 1.8, fwd: 1.6, y: 0.9 } },
    ] };
  const TRUSTY = { ...foe, id: 'hrTrusty', model: 'hrTrusty', name: 'the Trusty', duel: true,
    description: 'Bertil\'s favourite prisoner, his doll in a cage. Jump or roll the cage swung round him; roll out of his stamps; deflect his shove. Hurt, he screams for Bertil: step off the mark.',
    scale: 1.85, bulk: 1.3, radius: 0.85, bodyRadius: 1.25, front: 0.45, lean: 0.5, color: 0xf4f2ea, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    // (pass 403) reel: parried, his cage arm swings 1.1 m into the player's blow (glitch-sweep hr-laundry, 19 frames); Chain Gang
    // reel 0.75 -> 0.95 (0.56 m in while parried). Leans: Turnkey and Hound 1.0, Bolter 0.8; his stays 0.5, as his Shove Off
    // (2.56 m) would miss a player held 2.61 m off at 1.0 (js/riot.js reach: riot blows reach past them)
    reel: 0.8,
    hp: 760, poise: 170, speed: 2.3, turnRate: 3.2, trackRate: 1.6, approach: 0.6, kite: 0, cooldown: [1.3, 2.0],
    // (pass 387) he stays by his doll: a slow waddle, then a rush at whoever steps near it (he fights alone, no riot)
    moves: { approach: { style: 'stalk', speed: 0.6, burst: 1.6 } },
    attacks: [
      { id: 'trustySwing', signal: 'red', name: 'Lullaby Swing', anim: 'sweep', pose: 'trustySwing', noParry: true, tracking: { rate: 2.0, commit: 0.55 },
        hits: [{ startup: 1.0, active: 0.22, follow: 0.2, box: { w: 5.4, h: 0.9, d: 5.4, fwd: 0, y: 0.45 } }], recovery: 1.3,
        damage: 22, poise: 45, knock: 7, lunge: 0.3, range: 2.8, box: { w: 5.4, h: 0.9, d: 5.4, fwd: 0, y: 0.45 } },
      { id: 'trustyTantrum', signal: 'red', name: 'Tantrum', anim: 'stomp', pose: 'trustyTantrum', rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.8,
        hits: [{ startup: 0.9, active: 0.12, follow: 0.12, impact: { ring: 2.2, crack: 1.0, dust: 10, shake: 0.06 } }, { startup: 0.9, active: 0.12, follow: 0.12, impact: { ring: 2.2, crack: 1.0, dust: 10, shake: 0.06 } },
               { startup: 0.9, active: 0.14, follow: 0.3, impact: { ring: 2.6, crack: 1.2, dust: 12, shake: 0.08 } }],
        recovery: 1.4, damage: 18, heavy: true, poise: 50, knock: 6, lunge: 0.4, range: 3.0, box: { w: 4.4, h: 1.0, d: 4.4, fwd: 0.4, y: 0.4 } },
      { id: 'trustyShove', signal: 'blue', name: 'Shove Off', anim: 'shove', pose: 'trustyShove', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 1.1,
        hits: [{ startup: 0.6, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 16, poise: 40, knock: 12, lunge: 1.4, range: 2.6, box: { w: 1.8, h: 2.0, d: 1.8, fwd: 1.3, y: 1.2 } },
      // (pass 401) the miniboss's own idea, the sheet's "Favourite": below half his bar he holds up the doll and screams
      // for Bertil, and Bertil's blow comes down out of the storm on the spot marked under his target (a bolt: the mark
      // follows, then holds; step off it).
      { id: 'trustyCall', signal: 'red', name: 'Calls for Bertil', anim: 'overhead', pose: 'trustyCall', hpBelow: 0.5, noParry: true, rollOnly: true, tracking: { rate: 1.4, commit: 0.4 }, chance: 0.9, range: 16,
        hits: [{ startup: 1.5, active: 0.2, follow: 0.4, bolt: { lock: 0.7 }, impact: { ring: 3.0, crack: 1.8, dust: 18, shake: 0.12 } }], recovery: 1.6,
        damage: 30, heavy: true, poise: 60, knock: 9, lunge: 0, box: { w: 3.2, h: 3.0, d: 3.2, fwd: 0, y: 1.5 } },
    ] };
  for (const d of [BOLTER, TURNKEY, CHAIN_GANG, HOUND, TRUSTY]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

