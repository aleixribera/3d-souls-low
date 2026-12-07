// Moved from js/data/brassdeep-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Brassdeep's own foes (pass 446; docs/story/brassdeep-progress.md "The foes"): Hale and Harrow's salvage town. Five
// kinds, five builds, each its own Blender figure (tools/blender/bd_*.py on tools/blender/brassdeep_kit.py, packed in
// js/baked/brassdeep-foes.js), placed by js/levels/brassdeep-foes.js through KIND in js/levels/brassdeep.js. Every one of
// them fights on an air line (js/airline.js): a wound on one sticks only once his partner is struck too.
//   Mudlark     the crowd: a salvage diver in patched canvas and a brass bonnet, one lead boot, a boat hook. Weak alone,
//               in pairs and packs of pairs. Hook Jab (blue: counter), Hook Swing (blue), Ballast Drop (red: dodge).
//   Bellhead    a special, the heavy: the whole riveted helmet, lead boots, a rivet hammer. Planted, never flinches.
//               Rivet Hammer (blue), Lead Stamp (red, a ring along the boards: jump or dodge), Helm Butt (blue).
//   Tender      the mover: the line-tender, darting side to side, round to your flank, springing in. Hook Knife (blue),
//               Line Lash (red, low: jump), Tender's Spring (red: dodge). His partner's wounds wait on him.
//   Craneman    a special, from far: drops the load where you stand (a mark follows you, holds, falls: step off);
//               close, the spanner (blue). Never walks off his gantry or barge.
//   Old Ironlung  the miniboss: every hose of his fight runs to his pump. Crank the Pump (blue: counter it, or every loose
//               wound on his line comes back at once), Anchor Sweep (red, wide: dodge), Anchor Fall (red: dodge).
// Pace as the other islands' crowds: a quick wind-up readable, a heavy one clearly longer, a breather after each,
// `noRepeat: 1`; none backs off (kite 0).
{
  const flat = (tex, tint, decay = 0, o = {}) => ({ tex, tint, decay, ...o });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.1, breath: 0.025, headDrift: 0.05, sway: 0.02, twitch: 0.04 },
    walk: { twist: 0.12, roll: 0.06, headNod: 0.05, elbow: 0.3, drag: 0.05 }, flinch: { head: 1, chest: 1, arms: 0.7 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.22, neck: 0.1, armL: 0.13, armR: 0.13, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // A white overcast noon over sea-green water: a warm rim off the brass, canvas and brass bright against the sea.
  const NOON = { rim: 1.0, rimColor: 0xfff0d0 };
  const KIT = { canvas: flat('abbeyLinen', 0xc89a52, 0.2, { lift: 0.15 }), patch: flat('rottenCloth', 0x2a9a88, 0.05), skin: flat('paleSkin', 0xc8906c, 0.25, { lift: 0.15 }),
    eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 }, dark: flat('ashSoot', 0x0c0c10, 0.1), brass: flat('abbeyLinen', 0xf0a020, 0.1, { rim: 0.5 }),
    verd: flat('abbeyLinen', 0x2cc0a0, 0.15), glass: { tex: 'ashSoot', tint: 0x08201c, decay: 0, rim: 0.6 }, glow: { glow: 0xc8ff70 },
    lead: { tex: 'knightPlate', tint: 0x5a626e, decay: 0.2, rim: 0.4 }, rubber: flat('ashSoot', 0x141214, 0, { rim: 0.4 }), hose: flat('crackedLeather', 0xe8461c, 0.05, { lift: 0.2 }),
    glove: flat('crackedLeather', 0x2a2018, 0.2), wood: flat('paviseWood', 0x9a6a3a, 0.3), iron: { tex: 'rustedIron', tint: 0x3a3a40, decay: 0.4, rim: 0.5 },
    steel: { tex: 'dentedSteel', tint: 0xc8ccd2, decay: 0.3, steel: true, rim: 0.6 }, cap: flat('midnightCloth', 0x7a2e38, 0.15), rust: flat('crackedLeather', 0xc0582a, 0.25, { lift: 0.15 }) };
  const BODY = { shoulderX: 0.3, torsoW: 0.21, torsoD: 0.16, armR: 0.058, legR: 0.075, headR: 0.13, handR: 0.06, footLen: 0.28 };
  MODEL_DEFS.bdMudlark = { ...NOON, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { armL: [-0.7, 0, -0.15], elbowL: [-1.1, 0, 0], armR: [-0.35, 0, 0.15], elbowR: [-0.7, 0, 0] }, materials: KIT, body: nobody,
    parts: parts('bdmud:', { armL: ['canvas'], armR: ['canvas'], chest: ['canvas', 'hose', 'patch', 'rubber'], elbowL: ['canvas', 'glove'], elbowR: ['canvas', 'glove'],
      head: ['brass', 'dark', 'eye', 'skin', 'verd'], kneeL: ['brass', 'canvas', 'lead'], kneeR: ['canvas', 'rubber'], legL: ['canvas'], legR: ['canvas'], neck: ['skin'], spin: ['canvas'], weapon: ['iron', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.45, along: 1 }, anim };
  MODEL_DEFS.bdBellhead = { ...NOON, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.42, torsoW: 0.3, torsoD: 0.24, armR: 0.085, legR: 0.1, headR: 0.2 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    posture: { armL: [-0.3, 0, -0.35], elbowL: [-0.6, 0, 0], armR: [-0.35, 0, 0.3], elbowR: [-0.9, 0, 0] }, materials: { ...KIT, canvas: flat('abbeyLinen', 0x5c7262, 0.2, { lift: 0.1 }) }, body: nobody,
    parts: parts('bdbell:', { armL: ['canvas'], armR: ['canvas'], chest: ['brass', 'canvas', 'hose', 'lead', 'patch', 'rubber'], elbowL: ['canvas', 'glove'], elbowR: ['canvas', 'glove'],
      head: ['brass', 'glass', 'glow', 'iron', 'verd'], kneeL: ['brass', 'canvas', 'lead'], kneeR: ['brass', 'canvas', 'lead'], legL: ['canvas'], legR: ['canvas'], spin: ['canvas'], weapon: ['iron', 'steel'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.6, along: 1 }, anim: { ...anim, walk: { ...anim.walk, roll: 0.1, twist: 0.08, drag: 0.15 } } };
  MODEL_DEFS.bdTender = { ...NOON, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.26, torsoW: 0.17, torsoD: 0.13, armR: 0.045, legR: 0.06 },
    limbs: { armL: { len: 1.08 }, armR: { len: 1.08 } },
    posture: { chest: [0.2, 0, 0], head: [-0.15, 0, 0], armL: [0.2, 0, -0.5], elbowL: [-0.6, 0, 0], armR: [-0.6, 0, 0.35], elbowR: [-0.7, 0, 0], legL: [-0.3, 0, 0.1], kneeL: [0.4, 0, 0] },
    materials: { ...KIT, canvas: flat('abbeyLinen', 0x3a3430, 0.2) }, body: nobody,
    parts: parts('bdtend:', { armL: ['cap'], armR: ['cap'], chest: ['cap', 'hose', 'rubber'], elbowL: ['cap', 'skin'], elbowR: ['cap', 'skin'], head: ['brass', 'cap', 'dark', 'eye', 'skin'],
      kneeL: ['canvas', 'rubber'], kneeR: ['canvas', 'rubber'], legL: ['canvas'], legR: ['canvas'], neck: ['skin'], spin: ['cap'], weapon: ['iron', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.4, along: 1 }, anim: { ...anim, idle: { ...anim.idle, twitch: 0.2, sway: 0.06 } } };
  MODEL_DEFS.bdCraneman = { ...NOON, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.36, torsoW: 0.25, torsoD: 0.2, armR: 0.07, legR: 0.088, headR: 0.14 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    posture: { armL: [-0.2, 0, -0.3], elbowL: [-0.5, 0, 0], armR: [-0.5, 0, 0.25], elbowR: [-0.8, 0, 0] }, materials: KIT, body: nobody,
    parts: parts('bdcrane:', { armL: ['rust'], armR: ['rust'], chest: ['iron', 'rubber', 'rust'], elbowL: ['glove', 'rust'], elbowR: ['glove', 'rust'], head: ['cap', 'dark', 'eye', 'skin'],
      kneeL: ['rubber', 'rust'], kneeR: ['rubber', 'rust'], legL: ['rust'], legR: ['rust'], neck: ['skin'], spin: ['rust'], weapon: ['steel'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.55, along: 1 }, anim };
  MODEL_DEFS.bdIronlung = { ...NOON, faction: 'ashen', budget: 'boss', fit: 1.0, proportions: { ...BODY, shoulderX: 0.48, torsoW: 0.34, torsoD: 0.28, armR: 0.095, legR: 0.11, headR: 0.22 },
    limbs: { armL: { len: 1.18 }, armR: { len: 1.18 } },
    posture: { armL: [-0.25, 0, -0.45], elbowL: [-0.8, 0, 0], armR: [-0.25, 0, 0.3], elbowR: [-0.6, 0, 0] },
    materials: { ...KIT, canvas: flat('abbeyLinen', 0x806a50, 0.25, { lift: 0.1 }), wood: flat('paviseWood', 0x6a4626, 0.3) }, body: nobody,
    parts: parts('bdiron:', { armL: ['canvas'], armR: ['canvas'], chest: ['brass', 'canvas', 'hose', 'iron', 'lead', 'patch', 'rubber', 'verd', 'wood'], elbowL: ['canvas', 'glove'], elbowR: ['canvas', 'glove'],
      head: ['brass', 'glass', 'glow', 'iron', 'verd'], kneeL: ['brass', 'canvas', 'lead'], kneeR: ['brass', 'canvas', 'lead'], legL: ['canvas'], legR: ['canvas'], spin: ['canvas'], weapon: ['iron'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.8, along: 1 }, anim: { ...anim, walk: { ...anim.walk, roll: 0.1, twist: 0.08, drag: 0.15 } } };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  const poleBack = { spin: [0, 0.7, 0], armR: [-2.0, 0, 0.8], elbowR: [-1.0, 0, 0], armL: [-1.4, 0, 0.3], elbowL: [-1.2, 0, 0] };
  const poleAcross = { lean: 0.3, spin: [0, -0.6, 0], armR: [-1.2, 0, -0.5], elbowR: [-0.2, 0, 0], armL: [-1.0, 0, -0.4], elbowL: [-0.5, 0, 0] };
  ATTACK_POSES.bdSwing = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: poleBack, strike: poleAcross }] };
  const jabBack = { spin: [0, 0.4, 0], armR: [0.1, 0, 0.3], elbowR: [-1.5, 0, 0], armL: [-0.8, 0, -0.1], elbowL: [-1.3, 0, 0] };
  const jabOut = { lean: 0.35, crouch: 0.1, spin: [0, -0.2, 0], armR: [-1.5, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-1.3, 0, 0.1], elbowL: [-0.4, 0, 0] };
  ATTACK_POSES.bdJab = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: jabBack, strike: jabOut }] };
  // the ballast drop: his lead weight heaved up over his head in both hands, then thrown down at your feet
  const heave = { lean: -0.25, chest: [-0.3, 0, 0], armR: [-2.9, 0, 0.25], elbowR: [-0.5, 0, 0], armL: [-2.9, 0, -0.25], elbowL: [-0.5, 0, 0] };
  const thrown = { crouch: 0.35, lean: 0.55, chest: [0.3, 0, 0], armR: [-0.9, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.1, 0, 0] };
  ATTACK_POSES.bdDrop = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: heave, strike: thrown, follow: { ...thrown, crouch: 0.4 } }] };
  // the rivet hammer: brought up over the right shoulder, down in front of him
  const hamUp = { lean: -0.15, spin: [0, 0.4, 0], armR: [-2.8, 0, 0.4], elbowR: [-1.0, 0, 0], armL: [-0.6, 0, -0.4] };
  const hamDown = { crouch: 0.25, lean: 0.45, spin: [0, -0.1, 0], armR: [-1.0, 0, 0.05], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.4] };
  ATTACK_POSES.bdHammer = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: hamUp, strike: hamDown, follow: { ...hamDown, crouch: 0.3 } }] };
  // the helm butt: head drawn back, then driven forward
  const buttBack = { lean: -0.3, chest: [-0.3, 0, 0], head: [-0.4, 0, 0], armR: [-0.2, 0, 0.5], armL: [-0.2, 0, -0.5] };
  const buttIn = { lean: 0.55, crouch: 0.1, chest: [0.35, 0, 0], head: [0.4, 0, 0], armR: [0.2, 0, 0.6], armL: [0.2, 0, -0.6] };
  ATTACK_POSES.bdButt = { ease: E4, hits: [{ windup: buttBack, strike: buttIn }] };
  // the lead stamp: one lead boot raised high, then down
  const stampUp = { crouch: 0.05, lean: -0.1, legR: [-1.4, 0, 0], kneeR: [1.3, 0, 0], armR: [-0.7, 0, 0.8], armL: [-0.7, 0, -0.8] };
  const stamped = { crouch: 0.4, lean: 0.3, legR: [-0.2, 0, 0], kneeR: [0.2, 0, 0], armR: [-0.6, 0, 0.6], armL: [-0.6, 0, -0.6] };
  ATTACK_POSES.bdStamp = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: stampUp, strike: stamped, follow: { ...stamped, crouch: 0.45 } }] };
  // the tender's spring: crouched to spring, the knife up, then down as he lands
  const spring = { crouch: 0.5, lean: 0.2, armR: [-2.9, 0, 0.3], elbowR: [-0.4, 0, 0], armL: [-0.6, 0, -0.8] };
  const landed = { crouch: 0.45, lean: 0.5, armR: [-0.7, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.2, 0, -0.9] };
  ATTACK_POSES.bdSpring = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: spring, strike: landed, follow: { ...landed, crouch: 0.5 } }] };
  // the line lash: crouched, the arm swung round low as if cracking the hose along the boards
  const lashBack = { crouch: 0.4, spin: [0, 0.9, 0], armR: [-0.4, 0, 1.2], elbowR: [-0.3, 0, 0], armL: [-0.6, 0, -0.5] };
  const lashRound = { crouch: 0.5, lean: 0.3, spin: [0, -1.0, 0], armR: [-0.5, 0, -1.1], elbowR: [-0.1, 0, 0], armL: [-0.6, 0, -0.5] };
  ATTACK_POSES.bdLash = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.06 }, hits: [{ windup: lashBack, strike: lashRound, follow: { ...lashRound, spin: [0, -1.3, 0] } }] };
  // the craneman's signal: the spanner raised to the gantry, his free hand pointing down at you
  const signalUp = { lean: -0.25, chest: [-0.35, 0, 0], head: [-0.4, 0, 0], armR: [-3.0, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-1.4, 0, -0.4], elbowL: [-0.2, 0, 0] };
  const signalDown = { lean: 0.2, chest: [0.1, 0, 0], head: [0.1, 0, 0], armR: [-2.6, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.05, 0, 0] };
  ATTACK_POSES.bdSignal = { ease: E4, hits: [{ windup: signalUp, strike: signalDown, follow: signalDown }] };
  // the anchor's sweep: his whole weight round at chest height
  const anchorBack = { crouch: 0.15, spin: [0, 1.0, 0], chest: [0.1, 0.3, 0], armR: [-1.4, 0, 1.2], elbowR: [-0.3, 0, 0], armL: [-1.2, 0, 0.8], elbowL: [-0.5, 0, 0] };
  const anchorRound = { crouch: 0.2, lean: 0.2, spin: [0, -1.1, 0], chest: [0.1, -0.3, 0], armR: [-1.5, 0, -1.1], elbowR: [-0.1, 0, 0], armL: [-1.4, 0, -0.9], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.bdAnchor = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.08 }, hits: [{ windup: anchorBack, strike: anchorRound, follow: { ...anchorRound, spin: [0, -1.4, 0] } }] };
  // the crank: both fists back at his hip on the pump's handle, then a great turn forward that shoves whoever is close
  const crankBack = { crouch: 0.2, lean: -0.15, spin: [0, 0.5, 0], armR: [0.6, 0, 0.4], elbowR: [-1.2, 0, 0], armL: [0.5, 0, -0.2], elbowL: [-1.2, 0, 0] };
  const crankFwd = { crouch: 0.25, lean: 0.45, spin: [0, -0.3, 0], armR: [-1.4, 0, 0.1], elbowR: [-0.3, 0, 0], armL: [-1.3, 0, -0.1], elbowL: [-0.3, 0, 0] };
  ATTACK_POSES.bdCrank = { ease: E4, hits: [{ windup: crankBack, strike: crankFwd, follow: crankFwd }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { noRepeat: 1, flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.6, kite: 0, idle: 'still' };
  const RING = (from, to, width, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });
  const MUDLARK = { ...foe, id: 'bdMudlark', model: 'bdMudlark', name: 'Mudlark', crowdFoe: true,
    description: 'A salvage diver of Brassdeep, never alone: strike his partner too, or his wounds pump back.',
    scale: 1.35, bulk: 1, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.3, color: 0xc89a52, weapon: 'spear', idle: 'sway',
    hp: 100, poise: 18, speed: 3.3, turnRate: 4.5, trackRate: 2.8, approach: 0.4, cooldown: [1.5, 2.6],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    attacks: [
      { id: 'bdmJab', signal: 'blue', name: 'Hook Jab', anim: 'stab', pose: 'bdJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 6, poise: 12, knock: 2, lunge: 1.5, range: 2.6, box: { w: 0.9, h: 1.0, d: 2.2, fwd: 1.3, y: 1.0 } },
      { id: 'bdmSwing', signal: 'blue', name: 'Hook Swing', anim: 'sweep', pose: 'bdSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0), chance: 0.7,
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.75, damage: 7, poise: 15, knock: 3, lunge: 1.3, range: 2.4, box: { w: 2.0, h: 1.0, d: 1.8, fwd: 1.2, y: 1.0 } },
      { id: 'bdmDrop', signal: 'red', name: 'Ballast Drop', anim: 'overhead', pose: 'bdDrop', noParry: true, rollOnly: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 0.9, active: 0.12, follow: 0.25, impact: { ring: 1.4, crack: 0.5, dust: 8, shake: 0.03 } }],
        recovery: 1.0, damage: 9, heavy: true, poise: 30, knock: 5, lunge: 0.6, range: 2.4, box: { w: 1.8, h: 1.2, d: 1.8, fwd: 1.2, y: 0.5 } },
    ] };
  const BELLHEAD = { ...foe, id: 'bdBellhead', model: 'bdBellhead', name: 'Bellhead', flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0,
    description: 'A diver in the whole helmet and lead boots. Never flinches. Jump his stamp; strike his tender too.',
    scale: 1.6, bulk: 1.3, radius: 0.85, bodyRadius: 1.3, front: 0.6, lean: 0.3, color: 0xf0a020, weapon: 'club',
    hp: 280, poise: 130, speed: 2.1, turnRate: 2.0, trackRate: 1.5, approach: 0.5, cooldown: [1.4, 2.3], stun: { time: 2.0 },
    moves: { approach: { style: 'walk' } },
    attacks: [
      { id: 'bdbHammer', signal: 'blue', name: 'Rivet Hammer', anim: 'overhead', pose: 'bdHammer', tracking: { rate: 2.4, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.7, active: 0.12, follow: 0.2 }], recovery: 0.9, damage: 12, poise: 35, knock: 6, lunge: 1.1, range: 3.0, box: { w: 1.4, h: 1.4, d: 2.4, fwd: 1.6, y: 1.0 } },
      { id: 'bdbButt', signal: 'blue', name: 'Helm Butt', anim: 'shove', pose: 'bdButt', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 0.7,
        hits: [{ startup: 0.6, active: 0.1, follow: 0.16 }], recovery: 0.8, damage: 9, poise: 30, knock: 7, lunge: 1.4, range: 2.6, box: { w: 1.4, h: 1.4, d: 1.8, fwd: 1.3, y: 1.6 } },
      { id: 'bdbStamp', signal: 'red', name: 'Lead Stamp', anim: 'stomp', pose: 'bdStamp', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.7,
        hits: [{ startup: 1.1, active: 0.4, follow: 0.3, box: RING(0.6, 4.2, 1.1, 0.4), impact: { ring: 4.0, crack: 1.0, dust: 14, shake: 0.08 } }],
        recovery: 1.5, damage: 16, heavy: true, poise: 50, knock: 7, lunge: 0, range: 3.6, box: RING(0.6, 4.2, 1.1, 0.4) },
    ] };
  const TENDER = { ...foe, id: 'bdTender', model: 'bdTender', name: 'Tender',
    description: 'The line-tender. Jump his lash, dodge his spring; catch him, or his diver\'s wounds pump back.',
    scale: 1.22, bulk: 0.85, radius: 0.46, bodyRadius: 0.66, front: 0.3, lean: 0.35, color: 0xe8461c, weapon: 'spear',
    hp: 100, poise: 25, speed: 4.6, turnRate: 6, trackRate: 3.2, approach: 0.35, cooldown: [1.2, 2.0],
    moves: { approach: { style: 'dart', speed: 8.5, time: 0.26, rest: [0.35, 0.8], side: 0.85 }, flank: { at: 1.6, weight: 0.6 }, pounce: { min: 4, max: 9, chance: 0.6, rest: 3 } },
    attacks: [
      { id: 'bdtKnife', signal: 'blue', name: 'Hook Knife', anim: 'stab', pose: 'bdJab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.45, active: 0.1, follow: 0.14 }], recovery: 0.6, damage: 7, poise: 14, knock: 3, lunge: 1.8, range: 2.2, box: { w: 0.9, h: 1.0, d: 1.8, fwd: 1.1, y: 1.0 } },
      { id: 'bdtLash', signal: 'red', name: 'Line Lash', anim: 'sweep', pose: 'bdLash', noParry: true, tracking: { rate: 2.2, commit: 0.55 }, chance: 0.6,
        hits: [{ startup: 0.8, active: 0.2, follow: 0.2 }], recovery: 0.9, damage: 9, poise: 30, knock: 5, lunge: 0.8, range: 3.6, box: { w: 5.0, h: 0.5, d: 3.4, fwd: 1.4, y: 0.25 } },
      { id: 'bdtSpring', signal: 'red', name: 'Tender\'s Spring', anim: 'overhead', pose: 'bdSpring', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.7,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.4 }, impact: { ring: 1.6, crack: 0.5, dust: 8, shake: 0.04 } }],
        recovery: 1.1, damage: 11, heavy: true, poise: 40, knock: 6, lunge: 0, range: 9, box: { w: 1.6, h: 1.6, d: 2.0, fwd: 1.0, y: 0.8 } },
    ] };
  const CRANEMAN = { ...foe, id: 'bdCraneman', model: 'bdCraneman', name: 'Craneman', flinchTime: 0.2,
    description: 'A crane hand. He drops the load where you stand: step off the mark. Reach him: he is somebody\'s partner.',
    scale: 1.45, bulk: 1.1, radius: 0.55, bodyRadius: 0.8, front: 0.35, lean: 0.3, color: 0xc0582a, weapon: 'club',
    hp: 150, poise: 45, speed: 2.2, turnRate: 3.5, trackRate: 2.4, approach: 0.45, cooldown: [1.7, 2.8],
    moves: { approach: { style: 'still' } },
    attacks: [
      // the load: a mark on the boards follows you through his signal and holds; it falls there (Enemy.noteBolt)
      { id: 'bdcLoad', signal: 'red', name: 'Drop the Load', anim: 'overhead', pose: 'bdSignal', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, minRange: 3, chance: 0.9,
        hits: [{ startup: 1.25, active: 0.18, follow: 0.3, bolt: { look: 'load' }, box: { w: 2.6, h: 6.0, d: 2.6, fwd: 0, y: 3.0 }, impact: { ring: 2.2, crack: 0.8, dust: 14, shake: 0.07 } }],
        recovery: 1.2, damage: 14, poise: 40, knock: 6, lunge: 0, range: 16, box: { w: 2.6, h: 6.0, d: 2.6, fwd: 0, y: 3.0 } },
      { id: 'bdcSpanner', signal: 'blue', name: 'Spanner', anim: 'sweep', pose: 'bdSwing', tracking: { rate: 2.8, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 9, poise: 20, knock: 4, lunge: 0, range: 2.8, box: { w: 2.2, h: 1.2, d: 2.2, fwd: 1.3, y: 1.1 } },
    ] };
  const IRONLUNG = { ...foe, id: 'bdIronlung', model: 'bdIronlung', name: 'Old Ironlung', duel: true, flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0,
    description: 'The salvage master. Every hose in the yard runs to his pump: counter his crank, or every wound comes back.',
    scale: 1.95, bulk: 1.4, radius: 0.85, bodyRadius: 1.15, front: 0.5, lean: 0.35, color: 0xf0a020, weapon: 'club',
    hp: 600, poise: 170, speed: 2.6, turnRate: 2.6, trackRate: 1.8, approach: 0.55, cooldown: [1.3, 2.1],
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.4 } },
    attacks: [
      { id: 'bdiCrank', signal: 'blue', name: 'Crank the Pump', anim: 'shove', pose: 'bdCrank', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0), chance: 0.9,
        hits: [{ startup: 0.9, active: 0.14, follow: 0.3, pump: true }], recovery: 0.9, damage: 8, poise: 30, knock: 6, lunge: 0.6, range: 3.4,
        box: { w: 2.4, h: 1.6, d: 2.0, fwd: 1.6, y: 1.0 } },
      { id: 'bdiSweep', signal: 'red', name: 'Anchor Sweep', anim: 'sweep', pose: 'bdAnchor', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.2, follow: 0.3 }], recovery: 1.3, damage: 17, heavy: true, poise: 50, knock: 9, lunge: 0.6, range: 4.6, box: { w: 7.6, h: 1.4, d: 4.0, fwd: 2.0, y: 1.0 } },
      { id: 'bdiFall', signal: 'red', name: 'Anchor Fall', anim: 'overhead', pose: 'bdHammer', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.6,
        hits: [{ startup: 1.2, active: 0.14, follow: 0.4, impact: { ring: 3.0, crack: 1.2, dust: 16, shake: 0.1 } }],
        recovery: 1.6, damage: 20, heavy: true, poise: 60, knock: 8, lunge: 1.0, range: 3.8, box: { w: 2.4, h: 2.2, d: 3.2, fwd: 2.0, y: 0.9 } },
    ] };
  for (const d of [MUDLARK, BELLHEAD, TENDER, CRANEMAN, IRONLUNG]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

