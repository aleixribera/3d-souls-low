// Moved from js/data/bellbrawl-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Bellbrawl's own foes (pass 444; docs/story/bellbrawl-progress.md "The foes"): the tournament's fighters. Four kinds,
// four builds, each its own Blender figure (tools/blender/bb_*.py on tools/blender/bellbrawl_kit.py, packed in
// js/baked/bellbrawl-foes.js), placed by js/levels/bellbrawl-foes.js through KIND in js/levels/bellbrawl.js. Every fight
// they stand in is in a ring (js/ring-ropes.js): a heavy blow, a counter or a finisher throws one into the ropes, and he
// comes back off them through his own side.
//   Challenger    the crowd: a tournament scrapper, taped fists, a topknot, bare-chested in wide trousers and a sash.
//                 Light enough to throw with any big blow. Jab (blue), One-Two (blue, two), Haymaker (red: dodge).
//   Kicker        the mover: a lithe boxer who never stands square, darting side to side, round to your flank, springing
//                 in. Snap Kick (blue), Sweep (red, low: jump), Flying Kick (red: dodge).
//   Heavyweight   the special: a huge belted wrestler. Too heavy to throw until stunned (`stunToThrow`). Open Hand (blue),
//                 Belly Bump (red: dodge, it sends you into the ropes), the Hurl (red: dodge, or he lifts you and throws
//                 you into the ropes).
//   the Cannonball  the miniboss: a round giant in a barrel-belt who fights with the ropes. Off the Ropes (red: he backs
//                 into the ropes and comes off them across the ring, bowling his own seconds: get out of his line),
//                 Belly Flop (red: a leap, the deck rings round him), Slap (blue).
// Pace as the other islands' crowds: a quick wind-up readable, a heavy one clearly longer, a breather after each,
// `noRepeat: 1`; none backs off (kite 0).
{
  const flat = (tex, tint, decay = 0, o = {}) => ({ tex, tint, decay, ...o });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.3, breath: 0.03, headDrift: 0.05, sway: 0.05, twitch: 0.08 },
    walk: { twist: 0.14, roll: 0.07, headNod: 0.05, elbow: 0.2, drag: 0.04 }, flinch: { head: 1, chest: 1, arms: 0.7 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.22, neck: 0.1, armL: 0.13, armR: 0.13, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // Lantern light: a warm rim off the paper lanterns; tanned skin, white tape, red and indigo cloth, gold belts.
  const LAMP = { rim: 1.1, rimColor: 0xffc890 };
  const KIT = { skin: flat('paleSkin', 0xc88a5c, 0.2, { lift: 0.15 }), eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 }, dark: flat('ashSoot', 0x0c0a0a, 0.1),
    hair: flat('ashSoot', 0x141010, 0.05), tape: flat('abbeyLinen', 0xf2ece0, 0.1, { lift: 0.2 }), pants: flat('oathLinen', 0x22306a, 0.15),
    sash: flat('abbeyLinen', 0xc8221a, 0.05, { lift: 0.2 }), belt: flat('crackedLeather', 0x3a2214, 0.2), gold: { tex: 'dentedSteel', tint: 0xd8a83a, decay: 0.1, steel: true, rim: 0.7 },
    shoe: flat('ashSoot', 0x1a1412, 0.1) };
  const BODY = { shoulderX: 0.3, torsoW: 0.21, torsoD: 0.16, armR: 0.06, legR: 0.075, headR: 0.13, handR: 0.07, footLen: 0.28 };
  const guardUp = { armL: [-1.2, 0, -0.25], elbowL: [-1.8, 0, 0], armR: [-1.0, 0, 0.3], elbowR: [-1.9, 0, 0] };   // fists up before the face
  MODEL_DEFS.bbChallenger = { ...LAMP, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: BODY, limbs: { armL: { len: 1.05 }, armR: { len: 1.05 } },
    posture: { chest: [0.15, 0, 0], ...guardUp }, materials: KIT, body: nobody,
    parts: parts('bbchal:', { armL: ['skin'], armR: ['skin'], chest: ['skin'], elbowL: ['skin', 'tape'], elbowR: ['skin', 'tape'], head: ['dark', 'eye', 'hair', 'skin'],
      kneeL: ['pants', 'shoe'], kneeR: ['pants', 'shoe'], legL: ['pants'], legR: ['pants'], neck: ['skin'], spin: ['pants', 'sash'] }),
    softJoints: soft, weapon: null, eyes: null, tells: { fistR: { bone: 'elbowR', at: [0, -0.3, 0.04], size: 0.5 }, fistL: { bone: 'elbowL', at: [0, -0.3, 0.04], size: 0.5 } }, anim };
  MODEL_DEFS.bbKicker = { ...LAMP, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.26, torsoW: 0.17, torsoD: 0.13, armR: 0.05, legR: 0.065 },
    limbs: { armL: { len: 1.05 }, armR: { len: 1.05 }, legL: { len: 1.08 }, legR: { len: 1.08 } },
    posture: { chest: [0.1, 0.3, 0], head: [-0.05, -0.3, 0], armL: [-1.0, 0, -0.4], elbowL: [-1.7, 0, 0], armR: [-0.6, 0, 0.3], elbowR: [-1.6, 0, 0], legL: [-0.25, 0, 0.12], kneeL: [0.35, 0, 0] },
    materials: { ...KIT, vest: flat('abbeyLinen', 0xe8a828, 0.1, { lift: 0.2 }), pants: flat('oathLinen', 0x1a1a1e, 0.15), sash: flat('abbeyLinen', 0x2a8a6a, 0.05, { lift: 0.2 }) }, body: nobody,
    parts: parts('bbkick:', { armL: ['skin'], armR: ['skin'], chest: ['skin', 'vest'], elbowL: ['skin', 'tape'], elbowR: ['skin', 'tape'], head: ['dark', 'eye', 'hair', 'skin', 'sash'],
      kneeL: ['pants', 'tape'], kneeR: ['pants', 'tape'], legL: ['pants'], legR: ['pants'], neck: ['skin'], spin: ['pants', 'sash'] }),
    softJoints: soft, weapon: null, eyes: null, tells: { footR: { bone: 'kneeR', at: [0, -0.42, 0.08], size: 0.55 }, fistR: { bone: 'elbowR', at: [0, -0.28, 0.04], size: 0.45 } },
    anim: { ...anim, idle: { ...anim.idle, twitch: 0.2, sway: 0.08 } } };
  MODEL_DEFS.bbHeavy = { ...LAMP, faction: 'ashen', budget: 'enemy', fit: 1.0, proportions: { ...BODY, shoulderX: 0.44, torsoW: 0.34, torsoD: 0.3, armR: 0.095, legR: 0.12, headR: 0.13 },
    limbs: { armL: { len: 1.1 }, armR: { len: 1.1 } },
    posture: { chest: [0.2, 0, 0], armL: [-0.5, 0, -0.55], elbowL: [-0.8, 0, 0], armR: [-0.5, 0, 0.55], elbowR: [-0.8, 0, 0], legL: [0, 0, 0.18], legR: [0, 0, -0.18], kneeL: [0.25, 0, 0], kneeR: [0.25, 0, 0] },
    materials: { ...KIT, skin: flat('paleSkin', 0xd09a6a, 0.15, { lift: 0.15 }), mawashi: flat('crackedLeather', 0x1a2a5a, 0.1, { lift: 0.15 }) }, body: nobody,
    parts: parts('bbheavy:', { armL: ['skin'], armR: ['skin'], chest: ['skin'], elbowL: ['skin', 'tape'], elbowR: ['skin', 'tape'], head: ['dark', 'eye', 'hair', 'skin'],
      kneeL: ['skin'], kneeR: ['skin'], legL: ['skin'], legR: ['skin'], neck: ['skin'], spin: ['mawashi', 'gold'] }),
    softJoints: soft, weapon: null, eyes: null, tells: { handR: { bone: 'elbowR', at: [0, -0.32, 0.04], size: 0.7 }, belly: { bone: 'chest', at: [0, -0.1, 0.3], size: 0.9 } },
    anim: { ...anim, walk: { ...anim.walk, roll: 0.12, twist: 0.06 } } };
  MODEL_DEFS.bbCannonball = { ...LAMP, faction: 'ashen', budget: 'boss', fit: 1.0, proportions: { ...BODY, shoulderX: 0.5, torsoW: 0.42, torsoD: 0.4, armR: 0.1, legR: 0.13, headR: 0.14 },
    limbs: { armL: { len: 1.1 }, armR: { len: 1.1 } },
    posture: { chest: [0.1, 0, 0], armL: [-0.4, 0, -0.75], elbowL: [-0.6, 0, 0], armR: [-0.4, 0, 0.75], elbowR: [-0.6, 0, 0], legL: [0, 0, 0.2], legR: [0, 0, -0.2] },
    materials: { ...KIT, skin: flat('paleSkin', 0xc08458, 0.15, { lift: 0.15 }), barrel: flat('paviseWood', 0x8a5a2a, 0.3), hoop: { tex: 'rustedIron', tint: 0x2a2a30, decay: 0.3, rim: 0.6 },
      beard: flat('ashSoot', 0x2a1a12, 0.05) }, body: nobody,
    parts: parts('bbcannon:', { armL: ['skin'], armR: ['skin'], chest: ['skin', 'barrel', 'hoop'], elbowL: ['skin', 'tape'], elbowR: ['skin', 'tape'], head: ['beard', 'dark', 'eye', 'hair', 'skin'],
      kneeL: ['pants', 'shoe'], kneeR: ['pants', 'shoe'], legL: ['pants'], legR: ['pants'], neck: ['skin'], spin: ['belt', 'pants'] }),
    softJoints: soft, weapon: null, eyes: null, tells: { handR: { bone: 'elbowR', at: [0, -0.3, 0.04], size: 0.8 }, belly: { bone: 'chest', at: [0, -0.05, 0.4], size: 1.1 } },
    anim: { ...anim, walk: { ...anim.walk, roll: 0.14, twist: 0.05 } } };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // the jab: the lead fist drawn in, then snapped straight out
  const jabSet = { spin: [0, 0.25, 0], armL: [-1.1, 0, -0.1], elbowL: [-2.0, 0, 0] };
  const jabOut = { lean: 0.25, spin: [0, -0.35, 0], armL: [-1.55, 0, 0.1], elbowL: [-0.05, 0, 0] };
  ATTACK_POSES.bbJab = { ease: E4, hits: [{ windup: jabSet, strike: jabOut }] };
  // the one-two: the jab, then the rear hand across
  const crossSet = { spin: [0, -0.3, 0], armR: [-1.0, 0, 0.4], elbowR: [-2.0, 0, 0] };
  const crossOut = { lean: 0.35, spin: [0, 0.55, 0], armR: [-1.55, 0, -0.15], elbowR: [-0.05, 0, 0] };
  ATTACK_POSES.bbOneTwo = { ease: E4, hits: [{ windup: jabSet, strike: jabOut }, { windup: crossSet, strike: crossOut }] };
  // the haymaker: the rear fist wound right back over the shoulder, then swung round wide
  const hayBack = { crouch: 0.15, spin: [0, 1.0, 0], chest: [0.05, 0.3, 0], armR: [-1.4, 0, 1.4], elbowR: [-1.2, 0, 0] };
  const hayRound = { crouch: 0.1, lean: 0.4, spin: [0, -0.9, 0], armR: [-1.5, 0, -0.6], elbowR: [-0.4, 0, 0] };
  ATTACK_POSES.bbHaymaker = { ease: { ...E4, active: 'linear' }, hits: [{ windup: hayBack, strike: hayRound, follow: { ...hayRound, spin: [0, -1.2, 0] } }] };
  // the snap kick: the knee chambered, the foot snapped out
  const kneeUp = { lean: -0.15, legR: [-1.5, 0, 0], kneeR: [1.9, 0, 0], armL: [-1.2, 0, -0.3], elbowL: [-1.6, 0, 0] };
  const kickOut = { lean: -0.3, legR: [-1.55, 0, 0], kneeR: [0.05, 0, 0], armL: [-0.6, 0, -0.6], armR: [-0.3, 0, 0.7] };
  ATTACK_POSES.bbSnapKick = { ease: E4, hits: [{ windup: kneeUp, strike: kickOut }] };
  // the sweep: down low, the leg swept round at the shins
  const sweepSet = { crouch: 0.55, lean: 0.3, spin: [0, 0.8, 0], legR: [-0.3, 0, 0.6], kneeR: [0.3, 0, 0] };
  const swept = { crouch: 0.65, lean: 0.35, spin: [0, -1.1, 0], legR: [-0.6, 0, 1.2], kneeR: [0.05, 0, 0], armL: [-0.3, 0, -0.9] };
  ATTACK_POSES.bbSweep = { ease: { ...E4, active: 'linear' }, hits: [{ windup: sweepSet, strike: swept, follow: swept }] };
  // the flying kick: crouched to spring, then both feet out as he lands on you
  const springSet = { crouch: 0.55, lean: 0.25, armL: [-1.4, 0, -0.6], armR: [-1.4, 0, 0.6], elbowL: [-1.2, 0, 0], elbowR: [-1.2, 0, 0] };
  const flying = { lean: -0.45, legR: [-1.5, 0, 0], kneeR: [0.1, 0, 0], legL: [-0.6, 0, 0], kneeL: [1.6, 0, 0], armL: [-0.3, 0, -1.2], armR: [-0.3, 0, 1.2] };
  ATTACK_POSES.bbFlyingKick = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: springSet, strike: flying, follow: { ...flying, lean: -0.2 } }] };
  // the open hand: a big palm drawn back, slapped across
  const palmBack = { spin: [0, 0.7, 0], armR: [-1.3, 0, 1.3], elbowR: [-0.8, 0, 0] };
  const palmAcross = { lean: 0.3, spin: [0, -0.6, 0], armR: [-1.4, 0, -0.5], elbowR: [-0.2, 0, 0] };
  ATTACK_POSES.bbPalm = { ease: E4, hits: [{ windup: palmBack, strike: palmAcross }] };
  // the belly bump: leant back, arms flung wide, then the whole belly driven forward
  const bumpBack = { lean: -0.45, crouch: 0.2, chest: [-0.35, 0, 0], armL: [-0.6, 0, -1.4], armR: [-0.6, 0, 1.4] };
  const bumped = { lean: 0.15, crouch: 0.1, chest: [0.1, 0, 0], armL: [0.3, 0, -0.9], armR: [0.3, 0, 0.9] };
  ATTACK_POSES.bbBump = { ease: { ...E4, active: 'outExpo' }, hits: [{ windup: bumpBack, strike: bumped, follow: bumped }] };
  // the hurl: arms wide to catch you, closed round you, then up and over
  const hugWide = { crouch: 0.3, lean: 0.3, armL: [-1.3, 0, -1.4], elbowL: [-0.3, 0, 0], armR: [-1.3, 0, 1.4], elbowR: [-0.3, 0, 0] };
  const hugShut = { crouch: 0.2, lean: 0.35, armL: [-1.4, 0, 0.3], elbowL: [-1.4, 0, 0], armR: [-1.4, 0, -0.3], elbowR: [-1.4, 0, 0] };
  const hurled = { lean: -0.35, chest: [-0.4, 0.5, 0], armL: [-2.6, 0, 0.2], elbowL: [-0.6, 0, 0], armR: [-2.6, 0, -0.2], elbowR: [-0.6, 0, 0] };
  ATTACK_POSES.bbHurl = { ease: E4, hits: [{ windup: hugWide, strike: hugShut, follow: hurled }] };
  // off the ropes: leant right back (into the ropes behind him), then thrown forward head first, arms out
  const ropesBack = { lean: -0.5, crouch: 0.3, chest: [-0.4, 0, 0], armL: [0.6, 0, -0.9], armR: [0.6, 0, 0.9], elbowL: [-0.4, 0, 0], elbowR: [-0.4, 0, 0] };
  const cannon = { lean: 0.8, crouch: 0.2, chest: [0.5, 0, 0], head: [-0.4, 0, 0], armL: [-2.4, 0, -0.5], armR: [-2.4, 0, 0.5], elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0] };
  ATTACK_POSES.bbOffRopes = { ease: { ...E4, active: 'linear' }, hits: [{ windup: ropesBack, strike: cannon, follow: cannon }] };
  // the belly flop: up and arms wide, then down flat on you
  const flopUp = { crouch: 0.4, lean: -0.2, armL: [-2.8, 0, -0.4], armR: [-2.8, 0, 0.4] };
  const flopped = { crouch: 0.55, lean: 0.9, chest: [0.4, 0, 0], armL: [-1.6, 0, -1.2], armR: [-1.6, 0, 1.2] };
  ATTACK_POSES.bbFlop = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: flopUp, strike: flopped, follow: flopped }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { noRepeat: 1, flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.6, kite: 0, idle: 'still' };
  const RING = (from, to, width, time) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });
  const CHALLENGER = { ...foe, id: 'bbChallenger', model: 'bbChallenger', name: 'Challenger', crowdFoe: true,
    description: 'A tournament scrapper of Bellbrawl. Counter his jabs, dodge his haymaker; throw him into the ropes.',
    scale: 1.3, bulk: 1, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.3, color: 0xc8221a, weapon: 'none',
    hp: 120, poise: 18, speed: 3.4, turnRate: 4.5, trackRate: 2.8, approach: 0.4, cooldown: [1.4, 2.5],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    attacks: [
      { id: 'bbcJab', signal: 'blue', name: 'Jab', anim: 'stab', pose: 'bbJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12, tell: 'fistL' }], recovery: 0.6, damage: 6, poise: 12, knock: 2, lunge: 1.4, range: 2.2, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 1.3 } },
      { id: 'bbcOneTwo', signal: 'blue', name: 'One-Two', anim: 'stab', pose: 'bbOneTwo', tracking: { rate: 3.0, commit: 0.7 }, markers: glint(0, 1), chance: 0.7,
        hits: [{ startup: 0.55, active: 0.1, follow: 0.08, tell: 'fistL' }, { startup: 0.35, active: 0.1, follow: 0.14, tell: 'fistR' }], recovery: 0.7, damage: 6, poise: 12, knock: 2, lunge: 1.2, range: 2.3,
        box: { w: 1.0, h: 1.0, d: 1.7, fwd: 1.0, y: 1.3 } },
      { id: 'bbcHay', signal: 'red', name: 'Haymaker', anim: 'sweep', pose: 'bbHaymaker', noParry: true, tracking: { rate: 2.2, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 0.9, active: 0.16, follow: 0.22, tell: 'fistR' }], recovery: 1.0, damage: 10, heavy: true, poise: 30, knock: 6, lunge: 1.0, range: 2.6, box: { w: 2.6, h: 1.2, d: 2.0, fwd: 1.0, y: 1.2 } },
    ] };
  const KICKER = { ...foe, id: 'bbKicker', model: 'bbKicker', name: 'Kicker',
    description: 'A boxer who never stands square. Jump his sweep, dodge his flying kick; he darts round you.',
    scale: 1.25, bulk: 0.85, radius: 0.46, bodyRadius: 0.66, front: 0.3, lean: 0.3, color: 0xe8a828, weapon: 'none',
    hp: 120, poise: 24, speed: 4.6, turnRate: 6, trackRate: 3.2, approach: 0.35, cooldown: [1.2, 2.0],
    moves: { approach: { style: 'dart', speed: 8.5, time: 0.26, rest: [0.35, 0.8], side: 0.85 }, flank: { at: 1.6, weight: 0.6 }, pounce: { min: 4, max: 9, chance: 0.6, rest: 3 } },
    attacks: [
      { id: 'bbkSnap', signal: 'blue', name: 'Snap Kick', anim: 'stab', pose: 'bbSnapKick', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.48, active: 0.1, follow: 0.14, tell: 'footR' }], recovery: 0.6, damage: 7, poise: 14, knock: 3, lunge: 1.6, range: 2.4, box: { w: 0.9, h: 1.0, d: 2.0, fwd: 1.2, y: 1.0 } },
      { id: 'bbkSweep', signal: 'red', name: 'Sweep', anim: 'sweep', pose: 'bbSweep', noParry: true, tracking: { rate: 2.4, commit: 0.5 }, chance: 0.6,
        hits: [{ startup: 0.72, active: 0.18, follow: 0.2, tell: 'footR' }], recovery: 0.9, damage: 8, poise: 30, knock: 5, lunge: 1.2, range: 2.6, box: { w: 3.4, h: 0.5, d: 2.6, fwd: 0.9, y: 0.25 } },
      { id: 'bbkFly', signal: 'red', name: 'Flying Kick', anim: 'overhead', pose: 'bbFlyingKick', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.7,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.3, tell: 'footR', leap: { from: 0.4, max: 9, short: 1.4 }, impact: { ring: 1.6, crack: 0.5, dust: 8, shake: 0.04 } }],
        recovery: 1.1, damage: 11, heavy: true, poise: 40, knock: 8, lunge: 0, range: 9, box: { w: 1.6, h: 1.6, d: 2.0, fwd: 1.0, y: 0.8 } },
    ] };
  const HEAVY = { ...foe, id: 'bbHeavy', model: 'bbHeavy', name: 'Heavyweight', flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0, stunToThrow: true,
    description: 'A belted wrestler too heavy to throw until you stun him. Counter his open hand; dodge his bump and his hurl.',
    scale: 1.6, bulk: 1.35, radius: 0.75, bodyRadius: 1.05, front: 0.5, lean: 0.3, color: 0x1a2a5a, weapon: 'none',
    hp: 320, poise: 130, speed: 2.4, turnRate: 2.2, trackRate: 1.6, approach: 0.5, cooldown: [1.4, 2.3], stun: { time: 2.0 },
    moves: { approach: { style: 'walk' } },
    attacks: [
      { id: 'bbhPalm', signal: 'blue', name: 'Open Hand', anim: 'sweep', pose: 'bbPalm', tracking: { rate: 2.4, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.65, active: 0.12, follow: 0.18, tell: 'handR' }], recovery: 0.85, damage: 11, poise: 35, knock: 6, lunge: 1.0, range: 2.8, box: { w: 2.0, h: 1.4, d: 2.2, fwd: 1.4, y: 1.3 } },
      { id: 'bbhBump', signal: 'red', name: 'Belly Bump', anim: 'shove', pose: 'bbBump', noParry: true, rollOnly: true, shove: true, tracking: { rate: 2.0, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 0.95, active: 0.16, follow: 0.3, tell: 'belly' }], recovery: 1.2, damage: 12, heavy: true, poise: 50, knock: 14, lunge: 1.6, range: 3.0, box: { w: 2.2, h: 1.6, d: 2.0, fwd: 1.2, y: 1.0 } },
      { id: 'bbhHurl', signal: 'red', name: 'The Hurl', anim: 'shove', pose: 'bbHurl', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.6,
        hits: [{ startup: 1.0, active: 0.16, follow: 1.0, tell: 'handR', seize: { at: [0, 1.4, 1.2], lift: 0.3, time: 1.0, dps: 4, escape: 0.3, throw: 16 } }], recovery: 0.4,
        damage: 6, poise: 40, knock: 0, lunge: 1.4, range: 3.0, box: { w: 1.8, h: 1.8, d: 1.8, fwd: 1.4, y: 1.0 } },
    ] };
  const CANNONBALL = { ...foe, id: 'bbCannonball', model: 'bbCannonball', name: 'the Cannonball', duel: true, flinchTime: 0, staggerTime: 1.6, parriedTime: 2.0, stunToThrow: true,
    description: 'A round giant who fights with the ropes. When he backs into them, get out of his line, or put his seconds in it.',
    scale: 1.9, bulk: 1.5, radius: 0.85, bodyRadius: 1.15, front: 0.5, lean: 0.3, color: 0x8a5a2a, weapon: 'none',
    hp: 700, poise: 170, speed: 2.6, turnRate: 2.4, trackRate: 1.8, approach: 0.55, cooldown: [1.2, 2.0], stun: { time: 1.6 },
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.5 } },
    attacks: [
      // off the ropes (js/ring-ropes.js ropeRun): through the wind-up he backs into the ropes behind him; as he strikes he
      // comes off them at you, a flying body that bowls whatever is in his line; on nothing, he lies dizzy
      { id: 'bbbRopes', signal: 'red', name: 'Off the Ropes', anim: 'shove', pose: 'bbOffRopes', noParry: true, rollOnly: true, tracking: { rate: 3.0, commit: 0.92 }, minRange: 3, chance: 0.9,
        ropeRun: { speed: 7, fly: 15, dizzy: 1.8 },
        hits: [{ startup: 1.5, active: 1.1, follow: 0.2, tell: 'belly', box: { w: 2.4, h: 2.0, d: 2.4, fwd: 0.3, y: 1.0 } }], recovery: 0.8,
        damage: 18, heavy: true, poise: 60, knock: 10, lunge: 0, range: 24, box: { w: 2.4, h: 2.0, d: 2.4, fwd: 0.3, y: 1.0 } },
      { id: 'bbbFlop', signal: 'red', name: 'Full Drop.', anim: 'overhead', pose: 'bbFlop', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.6,
        hits: [{ startup: 1.1, active: 0.4, follow: 0.4, tell: 'belly', leap: { from: 0.45, max: 7, short: 1.8 }, box: RING(0.4, 4.4, 1.4, 0.4), impact: { ring: 4.2, crack: 1.2, dust: 16, shake: 0.1 } }],
        recovery: 1.5, damage: 16, heavy: true, poise: 55, knock: 8, lunge: 0, range: 7, box: RING(0.4, 4.4, 1.4, 0.4) },
      { id: 'bbbSlap', signal: 'blue', name: 'Slap', anim: 'sweep', pose: 'bbPalm', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.62, active: 0.12, follow: 0.18, tell: 'handR' }], recovery: 0.9, damage: 13, poise: 30, knock: 5, lunge: 1.2, range: 3.0, box: { w: 2.4, h: 1.6, d: 2.4, fwd: 1.4, y: 1.3 } },
    ] };
  for (const d of [CHALLENGER, KICKER, HEAVY, CANNONBALL]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

