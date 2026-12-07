// Moved from js/data/stormhold-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Stormhold's own foes (pass 441; docs/story/stormhold-progress.md "Foes"): Mother Agathe's whaling village. Five kinds,
// five builds, each its own Blender figure (tools/blender/sh_*.py on tools/blender/stormhold_kit.py, packed in
// js/baked/stormhold-foes.js), placed by js/levels/stormhold-foes.js through KIND in js/levels/stormhold.js. Every fight
// they stand in is under the storm (js/storm-mark.js): a landed blow hands the storm's mark on, so each kind's blows
// decide how fast a marked foe gives it back.
//   Flenser      the crowd: a stocky flenser in her storm-yellow oilskin and a sou'wester, a long flensing spade. Weak
//                alone, walks in as a pack. Spade Cut, Spade Jab (blue: counter), Spade Sweep (red, low: jump).
//   Whaler       a special, one of her sons: enormous and well-mannered, an oar. Slow and planted, never flinches; he
//                bows before his heavy blows (the tell). Oar Butt (blue), Oar Sweep (red, wide: dodge), Bow and Smash (red:
//                dodge). The bolt does what three blows would: hand him the storm.
//   Gull         the mover: a lad who runs the stilt-walks, darting side to side, round to your flank, springing in from
//                across the boards. Hook Jab (blue), Running Slide (red, low: jump), Gull Leap (red: dodge).
//   Storm Wife   a special: an old widow with a lantern on an iron pole, who calls her mother's storm down where you
//                stand (a `bolt`: a mark on the boards follows you, holds, falls: step off). Lantern Swing (blue) close.
//   the Rending Brother  the miniboss, the eldest son: Never Lets Go (red: dodge it, or he holds you and no blow of yours
//                lands while the storm counts on whoever wears it), Hook Rend (blue, two cuts), Bow and Stamp (red: the
//                boards ring round him).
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
  // The village at night in the storm: a cold blue rim off the lightning; her yellow oilskins bright against the black
  // sea, the widows' black, weathered skin.
  const STORM = { rim: 1.2, rimColor: 0xb8d0ff };
  const KIT = { oil: flat('crackedLeather', 0xf0b414, 0.15, { lift: 0.25 }), toggle: flat('paviseWood', 0x2a1a10, 0.2), skin: flat('paleSkin', 0xc8906c, 0.25, { lift: 0.15 }),
    eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 }, dark: flat('ashSoot', 0x0c0c10, 0.1), trousers: flat('ashSoot', 0x1a1e2a, 0.15),
    boots: flat('ashSoot', 0x0e0e10, 0, { rim: 0.4 }), hat: flat('crackedLeather', 0xe8a812, 0.15, { lift: 0.2 }), beard: flat('ashSoot', 0x5a3a22, 0.1),
    wood: flat('paviseWood', 0x9a6a3a, 0.3), steel: { tex: 'dentedSteel', tint: 0xc8ccd2, decay: 0.3, steel: true, rim: 0.6 }, iron: { tex: 'rustedIron', tint: 0x3a3a40, decay: 0.4, rim: 0.5 },
    rope: flat('crackedLeather', 0xb89a62, 0.2) };
  const BODY = { shoulderX: 0.3, torsoW: 0.21, torsoD: 0.16, armR: 0.058, legR: 0.075, headR: 0.13, handR: 0.06, footLen: 0.28 };
  const skirt = { from: 0.95, to: 0.36, take: 0.6, width: 0.14 };
  MODEL_DEFS.shFlenser = { ...STORM, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { armL: [-0.7, 0, -0.15], elbowL: [-1.1, 0, 0], armR: [-0.35, 0, 0.15], elbowR: [-0.7, 0, 0] }, materials: KIT, body: nobody,
    parts: parts('shflen:', { armL: ['oil'], armR: ['oil'], chest: ['oil', 'toggle'], elbowL: ['oil', 'skin'], elbowR: ['oil', 'skin'], head: ['beard', 'dark', 'eye', 'hat', 'skin'],
      kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['oil'], weapon: ['steel', 'wood'] }),
    softJoints: soft, skirt, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.45, along: 0.95 }, anim };
  MODEL_DEFS.shWhaler = { ...STORM, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.42, torsoW: 0.3, torsoD: 0.24, armR: 0.085, legR: 0.1, headR: 0.14 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { armL: [-0.3, 0, -0.3], elbowL: [-0.7, 0, 0], armR: [-0.2, 0, 0.25], elbowR: [-0.5, 0, 0] }, materials: KIT, body: nobody,
    parts: parts('shwhale:', { armL: ['oil'], armR: ['oil'], chest: ['oil', 'rope', 'toggle'], elbowL: ['oil', 'skin'], elbowR: ['oil', 'skin'], head: ['dark', 'eye', 'hat', 'skin'],
      kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['oil'], weapon: ['wood'] }),
    softJoints: soft, skirt: { ...skirt, width: 0.2 }, weapon: null, eyes: null, edgeTell: { slot: 'wood', size: 0.7, along: 0.95 }, anim: { ...anim, walk: { ...anim.walk, roll: 0.1, twist: 0.08 } } };
  MODEL_DEFS.shGull = { ...STORM, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.26, torsoW: 0.17, torsoD: 0.13, armR: 0.045, legR: 0.06 },
    limbs: { armL: { len: 1.08 }, armR: { len: 1.08 } },
    posture: { chest: [0.2, 0, 0], head: [-0.15, 0, 0], armL: [0.2, 0, -0.5], elbowL: [-0.6, 0, 0], armR: [-0.6, 0, 0.35], elbowR: [-0.7, 0, 0], legL: [-0.3, 0, 0.1], kneeL: [0.4, 0, 0] },
    materials: { ...KIT, jersey: flat('abbeyLinen', 0xeeeae0, 0.1, { lift: 0.2 }), stripe: flat('rottenCloth', 0x223a8a, 0.05), cap: flat('rottenCloth', 0xd0301e, 0.05, { lift: 0.3 }) }, body: nobody,
    parts: parts('shgull:', { armL: ['jersey'], armR: ['jersey'], chest: ['jersey', 'stripe'], elbowL: ['skin'], elbowR: ['skin'], head: ['cap', 'dark', 'eye', 'skin'],
      kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['oil'], weapon: ['iron', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.4, along: 1 }, anim: { ...anim, idle: { ...anim.idle, twitch: 0.2, sway: 0.06 } } };
  MODEL_DEFS.shStormWife = { ...STORM, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.27, torsoW: 0.18, headR: 0.125 },
    limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.25, 0, 0], head: [-0.15, 0, 0], armL: [-0.3, 0, -0.2], elbowL: [-1.2, 0, 0], armR: [-0.9, 0, 0.2], elbowR: [-0.6, 0, 0] },
    materials: { ...KIT, shawl: flat('midnightCloth', 0x18161e, 0.2, { rim: 0.6 }), skirt: flat('midnightCloth', 0x14121a, 0.25, { rim: 0.5 }), hair: flat('abbeyLinen', 0xe0ddd4, 0.05),
      skin: flat('paleSkin', 0xb8a090, 0.3), lamp: { glow: 0xffc860 } }, body: nobody,
    parts: parts('shwife:', { armL: ['shawl'], armR: ['shawl'], chest: ['shawl'], elbowL: ['shawl', 'skin'], elbowR: ['shawl', 'skin'], head: ['dark', 'eye', 'hair', 'shawl', 'skin'],
      kneeL: ['boots'], kneeR: ['boots'], neck: ['skin'], spin: ['skirt'], weapon: ['iron', 'lamp'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.5, along: 1 }, anim: { ...anim, walk: { ...anim.walk, drag: 0.2 } } };
  MODEL_DEFS.shBrother = { ...STORM, faction: 'ashen', budget: 'boss', fit: 1.0, proportions: { ...BODY, shoulderX: 0.46, torsoW: 0.32, torsoD: 0.26, armR: 0.09, legR: 0.11, headR: 0.145 },
    limbs: { armL: { len: 1.2 }, armR: { len: 1.2 } },
    posture: { armL: [-0.25, 0, -0.45], elbowL: [-0.9, 0, 0], armR: [-0.25, 0, 0.3], elbowR: [-0.6, 0, 0] },
    materials: { ...KIT, apron: flat('crackedLeather', 0x5a3a22, 0.4), stain: flat('rottenCloth', 0x6a1612, 0.2), beard: flat('ashSoot', 0x6a4022, 0.1) }, body: nobody,
    parts: parts('shbro:', { armL: ['oil'], armR: ['oil'], chest: ['apron', 'oil', 'stain', 'toggle'], elbowL: ['oil', 'skin'], elbowR: ['oil', 'skin'], head: ['beard', 'dark', 'eye', 'skin'],
      kneeL: ['boots'], kneeR: ['boots'], legL: ['trousers'], legR: ['trousers'], neck: ['skin'], spin: ['oil'], weapon: ['iron', 'wood'] }),
    softJoints: soft, skirt: { ...skirt, width: 0.22 }, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.7, along: 1 }, anim };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // a two-handed pole cut: drawn back over the right shoulder, then across
  const poleBack = { spin: [0, 0.7, 0], armR: [-2.0, 0, 0.8], elbowR: [-1.0, 0, 0], armL: [-1.4, 0, 0.3], elbowL: [-1.2, 0, 0] };
  const poleAcross = { lean: 0.3, spin: [0, -0.6, 0], armR: [-1.2, 0, -0.5], elbowR: [-0.2, 0, 0], armL: [-1.0, 0, -0.4], elbowL: [-0.5, 0, 0] };
  ATTACK_POSES.shCut = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: poleBack, strike: poleAcross }] };
  // a jab: the pole drawn back to the hip, then driven straight out
  const jabBack = { spin: [0, 0.4, 0], armR: [0.1, 0, 0.3], elbowR: [-1.5, 0, 0], armL: [-0.8, 0, -0.1], elbowL: [-1.3, 0, 0] };
  const jabOut = { lean: 0.35, crouch: 0.1, spin: [0, -0.2, 0], armR: [-1.5, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-1.3, 0, 0.1], elbowL: [-0.4, 0, 0] };
  ATTACK_POSES.shJab = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: jabBack, strike: jabOut }] };
  // the low sweep: crouched, the pole swept round at shin height
  const lowBack = { crouch: 0.4, spin: [0, 0.9, 0], armR: [-0.5, 0, 1.1], elbowR: [-0.3, 0, 0], armL: [-0.7, 0, 0.6], elbowL: [-0.6, 0, 0] };
  const lowRound = { crouch: 0.45, lean: 0.3, spin: [0, -1.0, 0], armR: [-0.6, 0, -1.0], elbowR: [-0.1, 0, 0], armL: [-0.6, 0, -0.8], elbowL: [-0.3, 0, 0] };
  ATTACK_POSES.shSweep = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.06 }, hits: [{ windup: lowBack, strike: lowRound, follow: { ...lowRound, spin: [0, -1.3, 0] } }] };
  // the oar's wide sweep at chest height, his whole weight round
  const oarBack = { crouch: 0.15, spin: [0, 1.0, 0], chest: [0.1, 0.3, 0], armR: [-1.4, 0, 1.2], elbowR: [-0.3, 0, 0], armL: [-1.2, 0, 0.8], elbowL: [-0.5, 0, 0] };
  const oarRound = { crouch: 0.2, lean: 0.2, spin: [0, -1.1, 0], chest: [0.1, -0.3, 0], armR: [-1.5, 0, -1.1], elbowR: [-0.1, 0, 0], armL: [-1.4, 0, -0.9], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.shOar = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.08 }, hits: [{ windup: oarBack, strike: oarRound, follow: { ...oarRound, spin: [0, -1.4, 0] } }] };
  // the bow and smash: a deep polite bow, the pole held up behind his back, then brought down over his head
  const bow = { crouch: 0.1, lean: 0.75, chest: [0.4, 0, 0], head: [0.3, 0, 0], armR: [0.6, 0, 0.3], elbowR: [-0.3, 0, 0], armL: [0.5, 0, -0.3], elbowL: [-0.3, 0, 0] };
  const raised = { lean: -0.3, chest: [-0.4, 0, 0], armR: [-3.0, 0, 0.2], elbowR: [-0.4, 0, 0], armL: [-2.9, 0, -0.2], elbowL: [-0.5, 0, 0] };
  const smashed = { crouch: 0.35, lean: 0.5, chest: [0.25, 0, 0], armR: [-1.0, 0, 0.05], elbowR: [-0.1, 0, 0], armL: [-1.0, 0, -0.05], elbowL: [-0.2, 0, 0] };
    ATTACK_POSES.shSmash = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: { ...bow, armR: [-3.0, 0, 0.2], armL: [-2.9, 0, -0.2] }, strike: smashed, follow: { ...smashed, crouch: 0.4 } }] };
  // the gull's leap: crouched to spring, the hook up, then down as he lands
  const spring = { crouch: 0.5, lean: 0.2, armR: [-2.9, 0, 0.3], elbowR: [-0.4, 0, 0], armL: [-0.6, 0, -0.8] };
  const landed = { crouch: 0.45, lean: 0.5, armR: [-0.7, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.2, 0, -0.9] };
  ATTACK_POSES.shLeap = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: spring, strike: landed, follow: { ...landed, crouch: 0.5 } }] };
  // the running slide: low, a leg out, the hook trailing
  const slideSet = { crouch: 0.4, lean: 0.4, armR: [-0.2, 0, 0.6], armL: [-0.9, 0, -0.6] };
  const slid = { crouch: 0.7, lean: -0.3, legL: [-1.3, 0, 0], kneeL: [0.1, 0, 0], legR: [0.2, 0, 0], kneeR: [1.4, 0, 0], armR: [0.4, 0, 0.8], armL: [-0.4, 0, -1.0] };
  ATTACK_POSES.shSlide = { ease: E4, hits: [{ windup: slideSet, strike: slid, follow: slid }] };
  // the storm wife's call: the lantern pole raised to the sky, her free hand pointing down at you
  const callUp = { lean: -0.25, chest: [-0.35, 0, 0], head: [-0.4, 0, 0], armR: [-3.0, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-1.4, 0, -0.4], elbowL: [-0.2, 0, 0] };
  const callDown = { lean: 0.2, chest: [0.1, 0, 0], head: [0.1, 0, 0], armR: [-2.6, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.05, 0, 0] };
  ATTACK_POSES.shCall = { ease: E4, hits: [{ windup: callUp, strike: callDown, follow: callDown }] };
  const lampBack = { crouch: 0.2, spin: [0, 0.9, 0], armR: [-1.6, 0, 1.1], elbowR: [-0.2, 0, 0], armL: [-0.5, 0, -0.3] };
  const lampRound = { crouch: 0.25, lean: 0.3, spin: [0, -0.9, 0], armR: [-1.4, 0, -0.9], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.3] };
  ATTACK_POSES.shLamp = { ease: E4, lag: { weapon: 0.08 }, hits: [{ windup: lampBack, strike: lampRound, follow: lampRound }] };
  // the brother's hug: arms flung wide, then closed round you
  const wide = { crouch: 0.25, lean: 0.25, armL: [-1.4, 0, -1.3], elbowL: [-0.3, 0, 0], armR: [-1.4, 0, 1.3], elbowR: [-0.3, 0, 0] };
  const hug = { crouch: 0.2, lean: 0.4, armL: [-1.4, 0, 0.3], elbowL: [-1.4, 0, 0], armR: [-1.4, 0, -0.3], elbowR: [-1.4, 0, 0] };
  ATTACK_POSES.shHug = { ease: E4, hits: [{ windup: wide, strike: hug, follow: { ...hug, lean: -0.1 } }] };
  const rendBack = { spin: [0, 0.7, 0], armR: [-2.4, 0, 0.9], elbowR: [-0.9, 0, 0], armL: [-0.6, 0, -0.5] };
  const rendDown = { lean: 0.35, crouch: 0.2, spin: [0, -0.4, 0], armR: [-0.9, 0, -0.3], elbowR: [-0.1, 0, 0], armL: [-0.6, 0, -0.5] };
  const rendBack2 = { lean: 0.2, spin: [0, -0.5, 0], armR: [-1.2, 0, -0.8], elbowR: [-0.6, 0, 0] };
  const rendUp = { lean: 0.25, spin: [0, 0.5, 0], armR: [-1.6, 0, 0.7], elbowR: [-0.2, 0, 0] };
  ATTACK_POSES.shRend = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: rendBack, strike: rendDown }, { windup: rendBack2, strike: rendUp }] };
  const stampUp = { ...bow, legR: [-1.2, 0, 0], kneeR: [1.2, 0, 0] };
  const stamped = { crouch: 0.4, lean: 0.3, legR: [-0.2, 0, 0], kneeR: [0.2, 0, 0], armR: [-0.6, 0, 0.6], armL: [-0.6, 0, -0.6] };
  ATTACK_POSES.shStamp = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: stampUp, strike: stamped, follow: { ...stamped, crouch: 0.45 } }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { noRepeat: 1, flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.6, kite: 0, idle: 'still' };
  const RING = (from, to, width, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });   // a ring along the boards (as Agathe's)
  const FLENSER = { ...foe, id: 'shFlenser', model: 'shFlenser', name: 'Flenser', crowdFoe: true,
    description: 'A flenser of Stormhold. Counter the spade; jump the low sweep.',
    scale: 1.35, bulk: 1, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.3, reel: 1, color: 0xf0b414, weapon: 'spear',
    hp: 110, poise: 18, speed: 3.3, turnRate: 4.5, trackRate: 2.8, approach: 0.4, cooldown: [1.5, 2.6],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    attacks: [
      { id: 'shfCut', signal: 'blue', name: 'Spade Cut', anim: 'sweep', pose: 'shCut', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.75, damage: 7, poise: 15, knock: 3, lunge: 1.3, range: 2.4, box: { w: 2.0, h: 1.0, d: 1.8, fwd: 1.2, y: 1.0 } },
      { id: 'shfJab', signal: 'blue', name: 'Spade Jab', anim: 'stab', pose: 'shJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0), chance: 0.7,
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 6, poise: 12, knock: 2, lunge: 1.5, range: 2.6, box: { w: 0.9, h: 1.0, d: 2.2, fwd: 1.3, y: 1.0 } },
      // red, low: shin high, a jump clears it
      { id: 'shfSweep', signal: 'red', name: 'Spade Sweep', anim: 'sweep', pose: 'shSweep', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 0.85, active: 0.18, follow: 0.2 }], recovery: 1.0, damage: 9, poise: 30, knock: 5, lunge: 0.5, range: 3.2, box: { w: 4.4, h: 0.5, d: 3.2, fwd: 1.3, y: 0.25 } },
    ] };
  const WHALER = { ...foe, id: 'shWhaler', model: 'shWhaler', name: 'Whaler', flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0,
    description: 'One of Mother Agathe\'s sons, enormous and polite. He bows before he smashes: dodge it. Hand him the storm.',
    scale: 1.6, bulk: 1.3, radius: 0.8, bodyRadius: 1.25, front: 0.5, lean: 0.3, reel: 1, color: 0xf0b414, weapon: 'club',
    hp: 300, poise: 130, speed: 2.2, turnRate: 2.0, trackRate: 1.5, approach: 0.5, cooldown: [1.4, 2.3], stun: { time: 2.0 },
    moves: { approach: { style: 'walk' } },
    attacks: [
      { id: 'shwButt', signal: 'blue', name: 'Oar Butt', anim: 'stab', pose: 'shJab', tracking: { rate: 2.4, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.65, active: 0.12, follow: 0.18 }], recovery: 0.85, damage: 11, poise: 35, knock: 6, lunge: 1.2, range: 3.0, box: { w: 1.2, h: 1.4, d: 2.4, fwd: 1.6, y: 1.1 } },
      { id: 'shwSweep', signal: 'red', name: 'Oar Sweep', anim: 'sweep', pose: 'shOar', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.2, follow: 0.3 }], recovery: 1.3, damage: 16, heavy: true, poise: 50, knock: 9, lunge: 0.6, range: 4.2, box: { w: 7.0, h: 1.4, d: 3.8, fwd: 1.8, y: 1.0 } },
      { id: 'shwSmash', signal: 'red', name: 'Bow and Smash', anim: 'overhead', pose: 'shSmash', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.7,
        hits: [{ startup: 1.25, active: 0.14, follow: 0.4, impact: { ring: 2.2, crack: 1.0, dust: 12, shake: 0.07 } }],
        recovery: 1.7, damage: 20, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 3.4, box: { w: 2.2, h: 2.2, d: 3.0, fwd: 1.8, y: 0.9 } },
    ] };
  const GULL = { ...foe, id: 'shGull', model: 'shGull', name: 'Gull',
    description: 'A lad who runs the stilt-walks. Jump his slide, dodge his leap; he hands the storm back fastest.',
    scale: 1.25, bulk: 0.85, radius: 0.46, bodyRadius: 0.66, front: 0.3, lean: 0.35, color: 0xd0301e, weapon: 'spear',
    hp: 110, poise: 25, speed: 4.6, turnRate: 6, trackRate: 3.2, approach: 0.35, cooldown: [1.2, 2.0],
    moves: { approach: { style: 'dart', speed: 8.5, time: 0.26, rest: [0.35, 0.8], side: 0.85 }, flank: { at: 1.6, weight: 0.6 }, pounce: { min: 4, max: 9, chance: 0.6, rest: 3 } },
    attacks: [
      { id: 'shgJab', signal: 'blue', name: 'Hook Jab', anim: 'stab', pose: 'shJab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.48, active: 0.1, follow: 0.14 }], recovery: 0.6, damage: 7, poise: 14, knock: 3, lunge: 1.8, range: 2.4, box: { w: 0.9, h: 1.0, d: 2.0, fwd: 1.2, y: 1.0 } },
      { id: 'shgSlide', signal: 'red', name: 'Running Slide', anim: 'bash', pose: 'shSlide', noParry: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3, chance: 0.6,
        dash: { speed: 9, from: 0.35 }, hits: [{ startup: 0.75, active: 0.22, follow: 0.25 }], recovery: 0.9,
        damage: 9, poise: 30, knock: 6, lunge: 2.5, range: 7, box: { w: 1.4, h: 0.5, d: 1.6, fwd: 0.9, y: 0.25 } },
      { id: 'shgLeap', signal: 'red', name: 'Gull Leap', anim: 'overhead', pose: 'shLeap', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.7,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.4 }, impact: { ring: 1.6, crack: 0.5, dust: 8, shake: 0.04 } }],
        recovery: 1.1, damage: 11, heavy: true, poise: 40, knock: 6, lunge: 0, range: 9, box: { w: 1.6, h: 1.6, d: 2.0, fwd: 1.0, y: 0.8 } },
    ] };
  const WIFE = { ...foe, id: 'shStormWife', model: 'shStormWife', name: 'Storm Wife', flinchTime: 0.2,
    description: 'A widow who calls the storm down where you stand. Step off the mark before it falls.',
    scale: 1.3, bulk: 0.9, radius: 0.55, bodyRadius: 0.85, front: 0.3, lean: 0.35, reel: 0.9, color: 0x18161e, weapon: 'spear',
    hp: 150, poise: 40, speed: 2.4, turnRate: 3.5, trackRate: 2.4, approach: 0.45, cooldown: [1.6, 2.6],
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.2 } },
    attacks: [
      // her mother's storm: the mark follows you through the call and holds; the bolt falls there (Enemy.noteBolt)
      { id: 'shsCall', signal: 'red', name: 'Call the Storm', anim: 'overhead', pose: 'shCall', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, minRange: 3, chance: 0.9,
        hits: [{ startup: 1.2, active: 0.18, follow: 0.3, bolt: true, box: { w: 2.4, h: 6.0, d: 2.4, fwd: 0, y: 3.0 }, impact: { ring: 2.0, crack: 0.6, dust: 10, shake: 0.06 } }],
        recovery: 1.2, damage: 13, poise: 40, knock: 6, lunge: 0, range: 14, box: { w: 2.4, h: 6.0, d: 2.4, fwd: 0, y: 3.0 } },
      { id: 'shsLamp', signal: 'blue', name: 'Lantern Swing', anim: 'sweep', pose: 'shLamp', tracking: { rate: 2.8, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 8, poise: 20, knock: 4, lunge: 1.0, range: 2.8, box: { w: 2.2, h: 1.2, d: 2.2, fwd: 1.3, y: 1.1 } },
    ] };
  const BROTHER = { ...foe, id: 'shBrother', model: 'shBrother', name: 'the Rending Brother', duel: true, flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0,
    description: 'Mother Agathe\'s eldest. Dodge his hug: once he holds you, he never lets go. Hand him the storm.',
    scale: 1.85, bulk: 1.35, radius: 0.8, bodyRadius: 1.1, front: 0.5, lean: 0.35, reel: 1, color: 0xf0b414, weapon: 'club',
    hp: 620, poise: 170, speed: 2.8, turnRate: 2.6, trackRate: 1.8, approach: 0.55, cooldown: [1.2, 2.0],
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.5 } },
    attacks: [
      { id: 'shbHug', signal: 'red', name: 'Never Lets Go', anim: 'shove', pose: 'shHug', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.8,
        hits: [{ startup: 0.95, active: 0.16, follow: 2.2, seize: { at: [0, 1.0, 1.5], lift: 0.3, time: 2.2, dps: 7, escape: 0.25, throw: 8 } }], recovery: 0.6,
        damage: 6, poise: 40, knock: 0, lunge: 1.6, range: 3.2, box: { w: 1.8, h: 1.8, d: 1.8, fwd: 1.6, y: 1.0 } },
      { id: 'shbRend', signal: 'blue', name: 'Hook Rend', anim: 'sweep', pose: 'shRend', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0, 1),
        hits: [{ startup: 0.62, active: 0.12, follow: 0.08 }, { startup: 0.45, active: 0.12, follow: 0.2 }], recovery: 0.9, damage: 13, poise: 30, knock: 4, lunge: 1.2, range: 3.4,
        box: { w: 2.6, h: 1.8, d: 2.6, fwd: 1.6, y: 1.2 } },
      { id: 'shbStamp', signal: 'red', name: 'Bow and Stamp', anim: 'stomp', pose: 'shStamp', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.6,
        hits: [{ startup: 1.05, active: 0.45, follow: 0.3, box: RING(0.6, 4.6, 1.2, 0.45), impact: { ring: 4.2, crack: 1.2, dust: 16, shake: 0.1 } }],
        recovery: 1.5, damage: 18, heavy: true, poise: 55, knock: 8, lunge: 0, range: 3.8, box: RING(0.6, 4.6, 1.2, 0.45) },
    ] };
  for (const d of [FLENSER, WHALER, GULL, WIFE, BROTHER]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

