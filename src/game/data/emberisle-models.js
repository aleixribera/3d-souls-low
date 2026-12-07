// Moved from js/data/emberisle-models.js by tools/migrate/to-modules.mjs.
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Ember Isle's figures and blows (pass 437; docs/story/emberisle-progress.md "Foes"): the four Blender figures
// (tools/blender/ei_*.py on tools/blender/hookrock_kit.py, packed in js/baked/emberisle-foes.js) and the island's own
// wind-ups and blows. Each figure's `proportions.shoulderX`, arm length and `posture` are its script's SX, ARM and POST:
// the pieces were sculpted in that stance.
// ============================================================================
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf, weaponBones = ['weapon']) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(weaponBones.includes(bone) ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.0, breath: 0.02, headDrift: 0.05, sway: 0.02, twitch: 0.05 },
    walk: { twist: 0.12, roll: 0.04, headNod: 0.05, elbow: 0.3, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.2, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // The island's palette: dark skin banded in white ash, red cloth, an ochre wrap, black iron, and live coals that glow.
  const HOT = { rim: 1.1, rimColor: 0xffb070 };
  const SKIN = { tex: 'paleSkin', tint: 0x5a3422, decay: 0.3 };
  const ASH = { tex: 'abbeyLinen', tint: 0xf0ece4, decay: 0.15, lift: 0.2 };
  const CLOTH = { tex: 'rottenCloth', tint: 0xd02a14, decay: 0.2, lift: 0.25 };
  const WRAP = { tex: 'rottenCloth', tint: 0xe09a2a, decay: 0.3, lift: 0.15, double: true };
  const ROPE = flat('paviseWood', 0x8a5a30, 0.3), WOOD = { tex: 'paviseWood', tint: 0x6a4428, decay: 0.4 };
  const IRON = flat('ashSoot', 0x2a2628, 0.3), DARK = flat('ashSoot', 0x1a1416, 0.3), EYE = { glow: 0xfff0d0 };
  const COAL = { glow: 0xff8a2a };

  MODEL_DEFS.eiWalker = {
    ...HOT, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.18, torsoD: 0.14, armR: 0.05, legR: 0.07, headR: 0.12, handR: 0.05, footLen: 0.24 },
    limbs: { armL: { len: 1.08 }, armR: { len: 1.08 } },
    posture: { chest: [0.15, 0, 0], head: [-0.15, 0, 0], armL: [-0.5, 0, -0.3], armR: [-0.3, 0, 0.25], elbowL: [-1.1, 0, 0], elbowR: [-0.9, 0, 0],
      legL: [-0.3, 0, 0.12], legR: [-0.05, 0, -0.12], kneeL: [0.4, 0, 0], kneeR: [0.25, 0, 0] },
    materials: { skin: SKIN, ash: ASH, eye: EYE, dark: DARK, cloth: CLOTH, wrap: WRAP, rope: ROPE, wood: WOOD, iron: IRON, coal: COAL },
    body: nobody,
    parts: parts('eiwalk:', { head: ['skin', 'eye', 'dark', 'ash', 'cloth'], neck: ['skin'], chest: ['skin', 'ash'], spin: ['wrap', 'rope'],
      armL: ['skin', 'ash'], armR: ['skin', 'ash'], elbowL: ['skin', 'ash'], elbowR: ['skin', 'ash'], legL: ['skin'], legR: ['skin'],
      kneeL: ['skin', 'ash'], kneeR: ['skin', 'ash'], weapon: ['wood', 'iron', 'coal'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.4, take: 0.8, width: 0.16 }, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.5, along: 1 }, anim,
  };
  // The Ember Sprite on four legs, as Hushfall's Temple Dog stands (`gait: 'four'`): the chest pitched level, the arms its forelegs
  MODEL_DEFS.eiSprite = {
    ...HOT, faction: 'ashen', budget: 'enemy', fit: 1.0, gait: 'four',
    proportions: { shoulderX: 0.18, torsoW: 0.2, torsoD: 0.26, armR: 0.06, legR: 0.07, headR: 0.14, handR: 0.06, footLen: 0.2 },
    limbs: { armL: { len: 1.5 }, armR: { len: 1.5 } },
    posture: { chest: [1.38, 0, 0], neck: [-0.6, 0, 0], head: [-0.8, 0, 0], armL: [-1.36, 0, 0], armR: [-1.36, 0, 0], elbowL: [0.12, 0, 0], elbowR: [0.12, 0, 0] },
    materials: { char: { tex: 'ashSoot', tint: 0x2a1c18, decay: 0.5, rim: 0.4 }, leaf: { tex: 'rottenCloth', tint: 0xe0481a, decay: 0.2, lift: 0.4 },
      glow: { glow: 0xffb040 }, eye: { glow: 0xfff0a0 }, dark: DARK },
    body: nobody,
    parts: parts('eispr:', { chest: ['char', 'glow', 'leaf'], spin: ['char', 'leaf', 'glow'], neck: ['char'], head: ['char', 'eye', 'dark', 'leaf'],
      armL: ['char'], armR: ['char'], elbowL: ['char', 'glow'], elbowR: ['char', 'glow'], legL: ['char'], legR: ['char'], kneeL: ['char'], kneeR: ['char'] }, []),
    softJoints: { neck: 0.12, armL: 0.12, armR: 0.12, legL: 0.12, legR: 0.12 }, weapon: null, eyes: null, anim,
  };
  MODEL_DEFS.eiBearer = {
    ...HOT, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.36, torsoW: 0.3, torsoD: 0.24, armR: 0.09, legR: 0.11, headR: 0.12, handR: 0.08, footLen: 0.28 },
    limbs: { armL: { len: 1.0 }, armR: { len: 1.0 } },
    posture: { chest: [0.25, 0, 0], head: [-0.3, 0, 0], armL: [0, 0, 1.25], armR: [0, 0, -1.25], elbowL: [-1.9, 0, 0], elbowR: [-1.9, 0, 0],
      legL: [-0.15, 0, 0.18], legR: [-0.15, 0, -0.18], kneeL: [0.3, 0, 0], kneeR: [0.3, 0, 0] },
    materials: { skin: SKIN, ash: ASH, eye: EYE, dark: DARK, cloth: CLOTH, wrap: WRAP, rope: ROPE, wood: WOOD, iron: IRON, coal: COAL, pan: IRON },
    body: nobody,
    parts: parts('eibear:', { head: ['skin', 'eye', 'dark', 'ash', 'cloth'], neck: ['skin'], chest: ['skin', 'ash', 'wood', 'iron', 'pan', 'coal'], spin: ['wrap', 'rope'],
      armL: ['skin', 'ash'], armR: ['skin', 'ash'], elbowL: ['skin', 'ash'], elbowR: ['skin', 'ash'], legL: ['skin'], legR: ['skin'],
      kneeL: ['skin', 'ash'], kneeR: ['skin', 'ash'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.4, take: 0.8, width: 0.24 }, weapon: null, eyes: null, anim,
  };
  MODEL_DEFS.eiKeeper = {
    ...HOT, faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss: a boss's budget (models.js triBudget)
    proportions: { shoulderX: 0.3, torsoW: 0.22, torsoD: 0.18, armR: 0.06, legR: 0.08, headR: 0.12, handR: 0.06, footLen: 0.26 },
    limbs: { armL: { len: 1.12 }, armR: { len: 1.12 } },
    posture: { chest: [0.05, 0, 0], head: [-0.05, 0, 0], armL: [-0.3, 0, -0.35], armR: [-0.25, 0, 0.3], elbowL: [-0.9, 0, 0], elbowR: [-0.4, 0, 0],
      legL: [-0.05, 0, 0.08], legR: [0.05, 0, -0.08], kneeL: [0.1, 0, 0], kneeR: [0.05, 0, 0] },
    materials: { skin: SKIN, ash: ASH, eye: EYE, dark: DARK, cloth: CLOTH, wrap: WRAP, rope: ROPE, iron: IRON, coal: COAL,
      robe: { tex: 'rottenCloth', tint: 0xb01c10, decay: 0.3, lift: 0.15, double: true }, hair: { tex: 'abbeyLinen', tint: 0xf4f2ee, decay: 0.1, lift: 0.3 } },
    body: nobody,
    parts: parts('eikeep:', { head: ['skin', 'eye', 'dark', 'ash', 'hair', 'cloth'], neck: ['skin'], chest: ['skin', 'ash', 'coal'], spin: ['robe', 'wrap', 'rope'],
      armL: ['skin', 'ash'], armR: ['skin', 'ash'], elbowL: ['skin', 'ash'], elbowR: ['skin', 'ash'], legL: ['skin'], legR: ['skin'],
      kneeL: ['skin', 'ash'], kneeR: ['skin', 'ash'], weapon: ['iron', 'coal'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.2, take: 0.9, width: 0.26 }, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.7, along: 1 }, anim,
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  const A = ATTACK_POSES;
  // The Fire-walker. Rake Swing: the rake drawn back over his right shoulder, then raked down and across in front of him.
  const rakeBack = { lean: -0.1, spin: [0, -0.6, 0], chest: [0, -0.25, 0], armR: [-2.2, 0, 0.5], elbowR: [-0.6, 0, 0], armL: [-1.6, 0, 0.2], elbowL: [-0.8, 0, 0] };
  const rakeDown = { lean: 0.35, crouch: 0.15, spin: [0, 0.55, 0], chest: [0.2, 0.3, 0], armR: [-0.9, 0, -0.6], elbowR: [-0.1, 0, 0], armL: [-0.7, 0, -0.2], elbowL: [-0.5, 0, 0] };
  A.eiRakeSwing = { ease: E4, lag: { weapon: 0.07 }, hits: [{ windup: rakeBack, strike: rakeDown }] };
  // Rake Jab: the rake pulled back to his hip, both hands on the pole, then driven straight out at your chest.
  const jabBack = { crouch: 0.1, spin: [0, -0.35, 0], armR: [-0.3, 0, 0.4], elbowR: [-1.4, 0, 0], armL: [-0.9, 0, 0.1], elbowL: [-1.2, 0, 0] };
  const jabOut = { lean: 0.4, crouch: 0.12, spin: [0, 0.2, 0], armR: [-1.5, 0, 0.05], elbowR: [-0.1, 0, 0], armL: [-1.4, 0, -0.1], elbowL: [-0.2, 0, 0] };
  A.eiRakeJab = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: jabBack, strike: jabOut }] };
  // Coal Kick: he rocks back on his left foot, the right leg drawn up, then sweeps it low through the coals at your shins.
  const kickUp = { lean: -0.2, spin: [0, -0.4, 0], legR: [-1.1, 0, -0.3], kneeR: [1.3, 0, 0], armR: [-0.4, 0, 0.8], armL: [-0.5, 0, -0.7] };
  const kickLow = { lean: 0.15, crouch: 0.2, spin: [0, 0.6, 0], legR: [-0.7, 0, 0.5], kneeR: [0.2, 0, 0], armR: [-0.3, 0, 1.0], armL: [-0.4, 0, -0.9] };
  A.eiCoalKick = { ease: { ...E4, active: 'linear' }, hits: [{ windup: kickUp, strike: kickLow }] };
  // The Ember Sprite runs on the Temple Dog's frame: its snap and its leap are a four-legged body's, the dog's own.
  A.eiSpark = A.dogSnap; A.eiDive = A.dogPounce;
  // The Coal Bearer. Yoke Swing: the whole beam swung round on his shoulders, the pans flying out wide.
  const yokeBack = { crouch: 0.15, spin: [0, -0.9, 0], chest: [0, -0.4, 0] };
  const yokeRound = { crouch: 0.2, lean: 0.15, spin: [0, 0.9, 0], chest: [0.1, 0.45, 0] };
  A.eiYokeSwing = { ease: E4, hits: [{ windup: yokeBack, strike: yokeRound }] };
  // Shoulder: head down behind the beam, then the whole weight run into you.
  const hunch = { crouch: 0.3, lean: 0.45, chest: [0.25, 0, 0], head: [0.2, 0, 0] };
  const charge = { crouch: 0.2, lean: 0.65, chest: [0.3, 0.2, 0], head: [0.3, 0, 0] };
  A.eiShoulder = { ease: E4, hits: [{ windup: hunch, strike: charge }] };
  // Spill the Pans: the beam heaved up off his shoulders, then pitched forward so both pans tip their coals out in front of him.
  const heave = { crouch: 0.05, lean: -0.35, chest: [-0.45, 0, 0], head: [-0.2, 0, 0], armL: [-0.6, 0, 0], armR: [-0.6, 0, 0] };
  const tip = { crouch: 0.35, lean: 0.55, chest: [0.6, 0, 0], head: [0.2, 0, 0], armL: [0.4, 0, 0], armR: [0.4, 0, 0] };
  A.eiSpill = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: heave, strike: tip, follow: { ...tip, lean: 0.6 } }] };
  // The Firekeeper. Censer Swing: the censer swung forehand across her, then back.
  const cenRise = { lean: -0.05, spin: [0, -0.5, 0], armR: [-1.0, 0, 1.0], elbowR: [-0.2, 0, 0] };
  const cenFore = { lean: 0.25, spin: [0, 0.55, 0], armR: [-1.3, 0, -0.7], elbowR: [-0.1, 0, 0] };
  const cenBack = { lean: 0.25, spin: [0, -0.45, 0], armR: [-1.2, 0, 0.8], elbowR: [-0.15, 0, 0] };
  A.eiCenserSwing = { ease: E4, lag: { weapon: 0.12 }, hits: [{ windup: cenRise, strike: cenFore }, { windup: cenFore, strike: cenBack }] };
  // Cinder Palm: the left palm drawn back by her ear, then thrust out flat.
  const palmBack = { lean: -0.1, spin: [0, 0.4, 0], armL: [-1.8, 0, -0.6], elbowL: [-1.6, 0, 0] };
  const palmOut = { lean: 0.35, crouch: 0.1, spin: [0, -0.35, 0], armL: [-1.55, 0, 0.1], elbowL: [-0.05, 0, 0] };
  A.eiCinderPalm = { ease: E4, hits: [{ windup: palmBack, strike: palmOut }] };
  // Censer Round: the censer whirled on its chain over her head, then swung flat all the way round her.
  const whirl = { crouch: 0.15, spin: [0, -1.0, 0], armR: [-2.6, 0, 0.6], elbowR: [-0.2, 0, 0], armL: [-0.4, 0, -0.6] };
  const round = { ...whirl, crouch: 0.25, spin: [0, 4.2, 0], armR: [-1.4, 0, 1.3] };
  A.eiCenserRound = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' }, lag: { weapon: 0.12 }, hits: [{ windup: whirl, strike: round }] };
  // Censer Slam: the censer hauled high behind her on its chain, then brought down on the ground before her.
  const haul = { lean: -0.3, chest: [-0.35, 0, 0], armR: [-3.0, 0, 0.2], elbowR: [-0.3, 0, 0], armL: [-0.8, 0, -0.4] };
  const slam = { lean: 0.5, crouch: 0.35, chest: [0.3, 0, 0], armR: [-1.0, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-0.5, 0, -0.4] };
  A.eiCenserSlam = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.1 }, hits: [{ windup: haul, strike: slam, follow: { ...slam, crouch: 0.4 } }] };
}

