// Moved from js/data/guststrait-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
import { late } from '../late.js';
// ============================================================================
// Gust Strait's own foes (pass 432; docs/story/guststrait-progress.md "Foes"): four kinds, each fighting its own way, and
// each taken by the island's wind its own way (a def's `wind`, js/wind.js). Placed by js/levels/guststrait-foes.js
// through GUSTSTRAIT_KINDS.
//   Toll Clerk   the crowd: a small clerk, a ledger and a rubber stamp. Quick, light, many; the wind throws him furthest.
//                Stamp and Ledger Swat (blue: counter), Charge the Toll (red: dodge).
//   Stiltman     a customs man on tall stilts with a boathook, reaching over the crowd. Tall, so the wind catches him: a
//                stun or knock in a gust topples him far and long (`topple`). Boathook Jab (blue), the Hook Sweep at
//                your legs (red: jump or dodge), the Gaff (blue, a long reach).
//   Kite Runner  the mover: a runner with a kite-sail on his back, darting side to side, riding the gusts (`ride`):
//                fastest with the wind behind him. Little health. Passing Cut (blue), the Dive (red: dodge).
//   Weathervane  the miniboss: the customs captain, a great vane on his back and a horn. The Horn (red: a blast that
//                throws you; its wind-up turns the wind to blow from him at you, `wind: 'call'`), the Vane Sweep and the
//                Vane Thrust (blue), the Spinning Vane (red, all round him: jump or dodge). Heavy, but his own gust
//                takes him when he reels.
// Pace as Corvel's: a quick wind-up readable (0.5 s or more), a heavy one clearly longer. None backs off (VISION note 12).
const GUSTSTRAIT_KINDS = { clerk: 'gsClerk', stilt: 'gsStilt', kite: 'gsKite', vane: 'gsVane' };
{
  // ---- the figures (tools/blender/gs_*.py on tools/blender/gs_kit.py, packed in js/baked/guststrait-foes.js; postures
  // as each script's POST) ------------------------------------------------------------------------------------------
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const soft = { chest: 0.3, neck: 0.1, armL: 0.15, armR: 0.15, elbowL: 0.12, elbowR: 0.12, legL: 0.15, legR: 0.15, kneeL: 0.12, kneeR: 0.12 };
  const anim = { attackMul: 1, idle: { breathRate: 1.5, breath: 0.03, headDrift: 0.12, sway: 0.04, twitch: 0.15 },
    walk: { twist: 0.2, roll: 0.08, headNod: 0.07, elbow: 0.45, drag: 0 }, flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 } };
  // Ostrey's customs blue, his brass and white: the island's colours (the harbourmaster's men)
  const EYE = flat('archerCanvas', 0xffffff), DARK = { tex: 'ashSoot', tint: 0x14100c, decay: 0.2 }, BOOTS = flat('ashSoot', 0x1a120e);
  const BRASS = { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 }, SHIRT = flat('abbeyLinen', 0xf4f0e4, 0.1);
  const SKIN = tint => ({ tex: 'paleSkin', tint, decay: 0.15 }), NAVY = flat('abbeyLinen', 0x24407a, 0.15), CAP = flat('ashSoot', 0x141c34, 0.05);
  const IRON = { tex: 'ashSoot', tint: 0x4a505c, decay: 0.05, steel: true, rim: 0.7 }, WOOD = flat('paviseWood', 0xa86a34, 0.15);
  MODEL_DEFS.gsClerk = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.22, torsoD: 0.18, armR: 0.07, legR: 0.1, headR: 0.15, handR: 0.08, footLen: 0.3 },
    posture: { chest: [0.3, 0, 0], neck: [0.05, 0, 0], head: [-0.3, 0, 0], armL: [-0.55, 0, -0.25], armR: [-0.5, 0, 0.25], elbowL: [-1.3, 0, 0], elbowR: [-1.4, 0, 0],
      legL: [-0.2, 0, 0.1], legR: [0.05, 0, -0.1], kneeL: [0.3, 0, 0], kneeR: [0.2, 0, 0] },
    // (pass 445, the readers: clerks read as generic guards) a white-topped customs cap over the navy: a clerk, not a soldier
    materials: { skin: SKIN(0xd89a78), eye: EYE, dark: DARK, cap: flat('abbeyLinen', 0xf2f0e8, 0.05), brass: BRASS, coat: NAVY, shirt: SHIRT, guard: flat('ashSoot', 0x101014, 0.1),
      trousers: flat('abbeyLinen', 0x2e2e36, 0.15), boots: BOOTS, ledger: flat('crackedLeather', 0x9a2414, 0.1), paper: flat('abbeyLinen', 0xf4e8c8, 0.1),
      wood: WOOD, ink: flat('abbeyLinen', 0xd01c14) },
    body: nobody,
    parts: parts('gsclerk:', { head: ['skin', 'eye', 'dark', 'cap', 'brass'], neck: ['skin'], chest: ['coat', 'brass', 'shirt'], spin: ['coat', 'dark'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'guard', 'shirt', 'skin', 'ledger', 'paper'], elbowR: ['coat', 'guard', 'shirt', 'skin'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['wood', 'ink'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'ink', size: 0.4, along: 1 }, anim,
    // a crowd of them isn't one copied model: `ink`, a senior clerk in grey with a red cap band
    looks: { ink: { coat: flat('abbeyLinen', 0x4a4c58, 0.15), cap: flat('abbeyLinen', 0x9a1c14, 0.1), skin: SKIN(0x9a5e3c), trousers: flat('abbeyLinen', 0x1a1a20, 0.15) } },
  };
  MODEL_DEFS.gsStilt = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.3, torsoW: 0.24, torsoD: 0.18, armR: 0.075, legR: 0.1, headR: 0.15, handR: 0.08, footLen: 0.3 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    // Call: legs 1.4, he stands a head over the crowd on his stilts. Override: a frame where he reads as a clerk, or his hook sits out of reach of his blows.
    // (pass 445) the readers could not tell him from a clerk at fight distance: taller on his stilts, a sea-green coat
    // and red-painted stilts. Call: his shoulders clear the crowd's heads by a head and more. Override: a fight frame
    // where he still reads as a clerk, or his blows land past where his hook is drawn.
    stature: { legs: 1.6 },   // the most a stature stretches (js/validate.js)
    posture: { chest: [0.15, 0, 0], head: [-0.15, 0, 0], armL: [-0.9, 0, -0.2], armR: [-0.6, 0, 0.35], elbowL: [-0.9, 0, 0], elbowR: [-1.2, 0, 0],
      legL: [-0.1, 0, 0.08], legR: [0.1, 0, -0.08], weapon: [1.35, 0, 0] },
    materials: { skin: SKIN(0xc88a68), eye: EYE, dark: DARK, cap: CAP, brass: BRASS, coat: flat('abbeyLinen', 0x1d5e52, 0.15), shirt: SHIRT,
      whisker: flat('abbeyLinen', 0xf2f0ea, 0.1), trousers: flat('abbeyLinen', 0x26262e, 0.15), boots: BOOTS, stilt: flat('paviseWood', 0xc8321e, 0.15),
      strap: flat('crackedLeather', 0x4a2410, 0.1), wood: WOOD, iron: IRON },
    body: nobody,
    parts: parts('gsstilt:', { head: ['skin', 'eye', 'dark', 'cap', 'brass', 'whisker'], neck: ['skin'], chest: ['coat', 'brass', 'shirt'], spin: ['coat', 'dark'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'shirt', 'skin'], elbowR: ['coat', 'shirt', 'skin'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['boots', 'stilt', 'strap'], kneeR: ['boots', 'stilt', 'strap'], weapon: ['wood', 'iron'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.5, along: 1 }, anim: { ...anim, walk: { ...anim.walk, roll: 0.14, elbow: 0.25 } },
  };
  MODEL_DEFS.gsKite = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.2, torsoD: 0.16, armR: 0.065, legR: 0.09, headR: 0.14, handR: 0.07, footLen: 0.28 },
    limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.45, 0, 0], neck: [-0.05, 0, 0], head: [-0.4, 0, 0], armL: [-0.4, 0, -0.5], armR: [-0.7, 0, 0.4], elbowL: [-0.9, 0, 0], elbowR: [-1.1, 0, 0],
      legL: [-0.45, 0, 0.12], legR: [0.2, 0, -0.12], kneeL: [0.6, 0, 0], kneeR: [0.25, 0, 0] },
    materials: { skin: SKIN(0xb07050), eye: EYE, dark: DARK, cap: flat('archerCanvas', 0xf2c020, 0.1), red: flat('abbeyLinen', 0xd02a1c, 0.1), shirt: SHIRT,
      trousers: flat('archerCanvas', 0xc8b890, 0.15), rope: flat('crackedLeather', 0x8a6030, 0.15), cane: flat('paviseWood', 0xb08a48, 0.15),
      sail: flat('archerCanvas', 0xf4c430, 0.1), iron: IRON, wood: WOOD },   // (pass 445) a yellow kite-sail: the one foe told by his back
    body: nobody,
    parts: parts('gskite:', { head: ['skin', 'eye', 'dark', 'cap', 'red'], neck: ['skin'], chest: ['red', 'shirt', 'cane', 'sail'], spin: ['trousers', 'rope'],
      armL: ['red'], armR: ['red'], elbowL: ['skin'], elbowR: ['skin'], legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'skin'], kneeR: ['trousers', 'skin'],
      weapon: ['wood', 'iron'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.4, along: 1 }, anim: { ...anim, walk: { ...anim.walk, twist: 0.28, headNod: 0.1 } },
  };
  MODEL_DEFS.gsVane = {
    faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss: a boss's budget
    proportions: { shoulderX: 0.38, torsoW: 0.3, torsoD: 0.24, armR: 0.085, legR: 0.12, headR: 0.15, handR: 0.09, footLen: 0.32 },
    limbs: { armL: { len: 1.1 }, armR: { len: 1.1 } },
    posture: { chest: [0.12, 0, 0], head: [-0.12, 0, 0], armL: [-0.7, 0, -0.35], armR: [-0.45, 0, 0.3], elbowL: [-1.2, 0, 0], elbowR: [-1.1, 0, 0],
      legL: [-0.15, 0, 0.15], legR: [0.1, 0, -0.15], kneeL: [0.15, 0, 0], weapon: [1.3, 0, 0] },
    materials: { skin: SKIN(0xd0907a), eye: EYE, dark: DARK, cap: CAP, brass: BRASS, coat: flat('abbeyLinen', 0x182c5c, 0.15), shirt: SHIRT,
      whisker: flat('abbeyLinen', 0xf4f2ec, 0.1), trousers: flat('abbeyLinen', 0x1e1e26, 0.15), boots: BOOTS, sash: flat('abbeyLinen', 0xc81c14, 0.1),
      gilt: { tex: 'wornGilt', tint: 0xf6c454, decay: 0, rim: 0.5 }, iron: IRON },
    body: nobody,
    parts: parts('gsvane:', { head: ['skin', 'eye', 'dark', 'cap', 'brass', 'whisker'], neck: ['skin'], chest: ['coat', 'brass', 'shirt', 'gilt', 'iron'], spin: ['coat', 'dark', 'sash'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'shirt', 'skin', 'brass'], elbowR: ['coat', 'shirt', 'skin'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['iron', 'gilt'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'gilt', size: 0.6, along: 1 }, anim: { ...anim, idle: { ...anim.idle, sway: 0.03 } },
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // The clerk: the Stamp raised high in his right fist, then brought down on you; the Ledger swung flat from his left
  const stampUp = { lean: -0.1, chest: [-0.15, 0, 0], armR: [-2.8, 0, 0.2], elbowR: [-0.9, 0, 0], armL: [-0.6, 0, -0.2], elbowL: [-1.1, 0, 0] };
  const stamped = { crouch: 0.2, lean: 0.4, chest: [0.3, 0, 0], armR: [-1.0, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.2], elbowL: [-1.0, 0, 0] };
  ATTACK_POSES.clerkStamp = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: stampUp, strike: stamped, follow: { ...stamped, crouch: 0.25 } }] };
  const ledgerBack = { spin: [0, -0.6, 0], armL: [-0.6, 0, -1.2], elbowL: [-0.4, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.0, 0, 0] };
  const ledgerOut = { lean: 0.25, spin: [0, 0.6, 0], armL: [-1.4, 0, 0.6], elbowL: [-0.1, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.0, 0, 0] };
  ATTACK_POSES.clerkSwat = { ease: E4, hits: [{ windup: ledgerBack, strike: ledgerOut }] };
  // The Stiltman: the boathook drawn back two-handed then driven; the Gaff, hoisted over and hooked down; the Hook Sweep low
  const hookBack = { spin: [0, 0.5, 0], armR: [-0.6, 0, 0.5], elbowR: [-1.4, 0, 0], armL: [-1.1, 0, -0.2], elbowL: [-1.0, 0, 0], weapon: [1.4, 0, 0] };
  const hookOut = { lean: 0.35, spin: [0, -0.2, 0], armR: [-1.5, 0, 0.1], elbowR: [-0.05, 0, 0], armL: [-1.4, 0, -0.1], elbowL: [-0.3, 0, 0], weapon: [1.5, 0, 0] };
  ATTACK_POSES.stiltJab = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: hookBack, strike: hookOut }] };
  const gaffUp = { lean: -0.15, chest: [-0.25, 0, 0], armL: [-2.9, 0, -0.2], elbowL: [-0.4, 0, 0], armR: [-2.9, 0, 0.2], elbowR: [-0.4, 0, 0] };
  const gaffDown = { crouch: 0.15, lean: 0.45, chest: [0.3, 0, 0], armL: [-1.0, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-1.0, 0, -0.1], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.stiltGaff = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: gaffUp, strike: gaffDown, follow: { ...gaffDown, lean: 0.5 } }] };
  const lowBack = { crouch: 0.3, spin: [0, 0.9, 0], armR: [-0.4, 0, 1.1], elbowR: [-0.4, 0, 0], armL: [-0.5, 0, -0.3], weapon: [1.6, 0, 0] };
  const lowRound = { crouch: 0.4, lean: 0.35, spin: [0, -0.9, 0], armR: [-0.5, 0, -0.9], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.4], weapon: [1.6, 0, 0] };
  ATTACK_POSES.stiltSweep = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: lowBack, strike: lowRound, follow: { ...lowRound, crouch: 0.42 } }] };
  // The Kite Runner: a cut as he passes; the Dive, crouched under his sail then flung at you
  const cutBack = { crouch: 0.2, spin: [0, 0.7, 0], armR: [-0.5, 0, 1.0], elbowR: [-0.6, 0, 0], armL: [-0.4, 0, -0.6] };
  const cutOut = { crouch: 0.25, lean: 0.4, spin: [0, -0.7, 0], armR: [-1.4, 0, -0.6], elbowR: [-0.1, 0, 0], armL: [0.3, 0, -0.6] };
  ATTACK_POSES.kiteCut = { ease: E4, hits: [{ windup: cutBack, strike: cutOut }] };
  const diveLow = { crouch: 0.5, lean: 0.2, armL: [0.6, 0, -0.5], armR: [0.6, 0, 0.5], legL: [-0.6, 0, 0], kneeL: [1.0, 0, 0], legR: [-0.6, 0, 0], kneeR: [1.0, 0, 0] };
  const dived = { crouch: 0.1, lean: 0.7, chest: [0.3, 0, 0], armL: [-2.2, 0, -0.3], armR: [-2.0, 0, 0.3], elbowR: [-0.1, 0, 0], legL: [0.5, 0, 0], legR: [0.7, 0, 0] };
  ATTACK_POSES.kiteDive = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: diveLow, strike: dived, follow: { ...dived, crouch: 0.3 } }] };
  // The Weathervane: the horn lifted to his mouth in his left hand, chest swelling, then the blast leaning in; the vane
  // (his polearm) swept, thrust, and spun right round him
  const hornUp = { lean: -0.2, chest: [-0.35, 0, 0], head: [-0.2, 0, 0], armL: [-1.9, 0, 0.6], elbowL: [-1.9, 0, 0], armR: [-0.4, 0, 0.3], elbowR: [-0.6, 0, 0] };
  const blast = { crouch: 0.2, lean: 0.4, chest: [0.25, 0, 0], head: [0.1, 0, 0], armL: [-1.6, 0, 0.4], elbowL: [-1.6, 0, 0], armR: [-0.3, 0, 0.4], elbowR: [-0.5, 0, 0] };
  ATTACK_POSES.vaneHorn = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'linear', recovery: 'inOutCubic' }, hits: [{ windup: hornUp, strike: blast, follow: { ...blast, lean: 0.45 } }] };
  const vBack = { spin: [0, 0.8, 0], armR: [-0.6, 0, 0.9], elbowR: [-0.8, 0, 0], armL: [-0.9, 0, -0.3], elbowL: [-0.9, 0, 0], weapon: [1.3, 0, 0] };
  const vRound = { lean: 0.3, spin: [0, -0.8, 0], armR: [-1.3, 0, -0.6], elbowR: [-0.1, 0, 0], armL: [-1.0, 0, -0.2], elbowL: [-0.6, 0, 0], weapon: [1.3, 0, 0] };
  ATTACK_POSES.vaneSweep = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: vBack, strike: vRound }] };
  ATTACK_POSES.vaneThrust = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: hookBack, strike: { ...hookOut, lean: 0.45 } }] };
  const twist = { crouch: 0.2, spin: [0, -1.0, 0], armL: [-0.6, 0, -1.2], armR: [-0.6, 0, 1.2] };
  const turned = { ...twist, crouch: 0.25, spin: [0, 4.2, 0] };
  ATTACK_POSES.vaneSpin = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' },
    hits: [{ windup: twist, strike: turned, follow: { ...turned, spin: [0, 2 * Math.PI, 0] } }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.6, noRepeat: 1 };
  const CLERK = { ...foe, id: 'gsClerk', model: 'gsClerk', name: 'Toll Clerk', crowdFoe: true,
    description: 'Ostrey\'s clerk: he charges for everything. Light: the wind throws him furthest. Counter the stamp, dodge his charge.',
    scale: 1.25, bulk: 1, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.35, color: 0x2a5a8a, weapon: 'club', idle: 'twitch',
    hp: 100, poise: 15, speed: 3.8, turnRate: 5, trackRate: 3, approach: 0.4, kite: 0, cooldown: [1.4, 2.6],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    wind: { catch: 1.6 },
    attacks: [
      { id: 'clerkStamp', signal: 'blue', name: 'Stamp', anim: 'chop', pose: 'clerkStamp', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 15, knock: 3, lunge: 1.4, range: 1.8, box: { w: 1.2, h: 1.2, d: 1.5, fwd: 1.0, y: 1.0 } },
      { id: 'clerkSwat', signal: 'blue', name: 'Ledger Swat', anim: 'sweep', pose: 'clerkSwat', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.5, active: 0.1, follow: 0.14 }], recovery: 0.6, damage: 5, poise: 12, knock: 4, lunge: 1.4, range: 1.9, box: { w: 1.7, h: 1.0, d: 1.5, fwd: 1.0, y: 1.1 } },
      { id: 'clerkCharge', signal: 'red', name: 'Charge the Toll', anim: 'bash', pose: 'doorCharge', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3, chance: 0.45,
        dash: { speed: 8, from: 0.4 }, hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9,
        damage: 7, poise: 30, knock: 8, lunge: 2.5, range: 7, box: { w: 1.2, h: 1.6, d: 1.4, fwd: 0.9, y: 0.9 } },
    ] };
  const STILT = { ...foe, id: 'gsStilt', model: 'gsStilt', name: 'Stiltman',
    description: 'A customs man on stilts with a boathook. Tall: knock him in a gust and he topples. Jump or dodge the sweep at your legs.',
    scale: 1.35, bulk: 1, radius: 0.55, bodyRadius: 0.8, front: 0.4, lean: 0.4, color: 0x1d5e52, weapon: 'spear', idle: 'still',
    hp: 220, poise: 90, speed: 2.6, turnRate: 3.2, trackRate: 1.8, approach: 0.5, kite: 0, cooldown: [1.3, 2.1],
    flinchTime: 0.15, staggerTime: 1.4, stun: { time: 1.5 },
    moves: { approach: { style: 'walk' }, flank: { at: Math.PI / 3, weight: 0.35 } },
    wind: { catch: 1.1, topple: 0.8 },
    attacks: [
      { id: 'stiltJab', signal: 'blue', name: 'Boathook Jab', anim: 'stab', pose: 'stiltJab', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.65, active: 0.12, follow: 0.18 }], recovery: 0.8, damage: 12, poise: 25, knock: 4, lunge: 0.8, range: 3.8, box: { w: 1.0, h: 1.2, d: 3.4, fwd: 2.0, y: 1.2 } },
      { id: 'stiltGaff', signal: 'blue', name: 'The Gaff', anim: 'chop', pose: 'stiltGaff', tracking: { rate: 2.4, commit: 0.6 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.8, active: 0.14, follow: 0.22 }], recovery: 0.9, damage: 14, poise: 30, knock: 5, lunge: 0.6, range: 4.2, box: { w: 1.6, h: 1.8, d: 3.0, fwd: 2.6, y: 1.0 } },
      { id: 'stiltSweep', signal: 'red', name: 'Hook Sweep', anim: 'sweep', pose: 'stiltSweep', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.7,
        hits: [{ startup: 0.95, active: 0.18, follow: 0.22 }], recovery: 1.1, damage: 16, heavy: true, poise: 40, knock: 6, lunge: 0.4, range: 3.6, box: { w: 4.6, h: 0.8, d: 3.0, fwd: 1.6, y: 0.4 } },
    ] };
  const KITE = { ...foe, id: 'gsKite', model: 'gsKite', name: 'Kite Runner',
    description: 'A runner with a kite-sail on his back: he darts side to side and rides the gusts in. Counter his cut; dodge his dive.',
    scale: 1.25, bulk: 0.95, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.45, color: 0xe8b830, weapon: 'sword', idle: 'twitch',
    hp: 110, poise: 25, speed: 5.4, turnRate: 6, trackRate: 2.8, approach: 0.3, kite: 0, cooldown: [1.0, 1.7],
    moves: { approach: { style: 'dart', speed: 8.5, time: 0.28, rest: [0.3, 0.7], side: 0.85 }, flank: { at: Math.PI / 2, weight: 0.5 }, pounce: { min: 4, max: 9, chance: 0.5, rest: 2.5 } },
    wind: { catch: 1.3, ride: 1.2 },
    attacks: [
      { id: 'kiteCut', signal: 'blue', name: 'Passing Cut', anim: 'sweep', pose: 'kiteCut', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.6, damage: 9, poise: 18, knock: 3, lunge: 2.2, range: 2.4, box: { w: 1.8, h: 1.2, d: 1.8, fwd: 1.1, y: 1.1 } },
      { id: 'kiteDive', signal: 'red', name: 'The Dive', anim: 'thrust', pose: 'kiteDive', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.8,
        hits: [{ startup: 0.7, active: 0.16, follow: 0.3, leap: { from: 0.45, max: 9, short: 1.6 } }], recovery: 1.1, damage: 14, poise: 35, knock: 6, lunge: 0, range: 9,
        box: { w: 1.4, h: 1.4, d: 2.0, fwd: 1.2, y: 0.9 } },
    ] };
  const VANE = { ...foe, id: 'gsVane', model: 'gsVane', name: 'the Weathervane', duel: true,
    description: 'The customs captain. His horn turns the wind on you: dodge past him as he blows it, and his own gust takes him.',
    scale: 1.6, bulk: 1.35, radius: 0.85, bodyRadius: 1.15, front: 0.5, lean: 0.5, color: 0x1e3a5a, weapon: 'spear', idle: 'still', flinchTime: 0, staggerTime: 1.4,
    hp: 650, poise: 180, speed: 2.4, turnRate: 3.0, trackRate: 1.6, approach: 0.6, kite: 0, cooldown: [1.3, 2.0], stun: { time: 1.4 },
    wind: { catch: 0.8, topple: 0.6 },
    attacks: [
      // the horn: lifted to his mouth (the wind-up, the gust's tell: the mills swing to blow from him at you), then a blast that
      // throws whoever it meets; dodge through it, and the gust that follows blows him where he faces
      { id: 'vaneHorn', signal: 'red', name: 'The Horn', anim: 'shove', pose: 'vaneHorn', wind: 'call', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 1.1,
        hits: [{ startup: 1.4, active: 0.3, follow: 0.4 }], recovery: 1.6, damage: 8, poise: 50, knock: 14, lunge: 0, range: 7, box: { w: 3.4, h: 2.0, d: 6.5, fwd: 3.4, y: 1.0 } },
      { id: 'vaneSweep', signal: 'blue', name: 'Vane Sweep', anim: 'sweep', pose: 'vaneSweep', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0),
        hits: [{ startup: 0.7, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 35, knock: 5, lunge: 0.8, range: 3.4, box: { w: 4.0, h: 1.6, d: 2.8, fwd: 1.4, y: 1.1 } },
      { id: 'vaneThrust', signal: 'blue', name: 'Vane Thrust', anim: 'stab', pose: 'vaneThrust', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(0), chance: 0.9,
        hits: [{ startup: 0.65, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 15, poise: 30, knock: 6, lunge: 1.6, range: 4.0, box: { w: 1.2, h: 1.4, d: 3.4, fwd: 2.0, y: 1.2 } },
      { id: 'vaneSpin', signal: 'red', name: 'Spinning Vane', anim: 'sweep', pose: 'vaneSpin', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.6,
        hits: [{ startup: 1.0, active: 0.24, follow: 0.2, box: { w: 6.4, h: 1.0, d: 6.4, fwd: 0, y: 0.6 } }], recovery: 1.3,
        damage: 20, poise: 45, knock: 7, lunge: 0, range: 3.2, box: { w: 6.4, h: 1.0, d: 6.4, fwd: 0, y: 0.6 } },
    ] };
  for (const d of [CLERK, STILT, KITE, VANE]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

late.register({ get GUSTSTRAIT_KINDS() { return GUSTSTRAIT_KINDS; } });
export { GUSTSTRAIT_KINDS };
