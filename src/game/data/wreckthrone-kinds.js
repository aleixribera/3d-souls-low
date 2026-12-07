// Moved from js/data/wreckthrone-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// The Wreck Throne's own foes (pass 436; docs/story/wreckthrone-progress.md "The foes"): Aldric's old crew, as old as he is
// and still boarding. Four kinds, four builds, each its own Blender figure (tools/blender/wt_*.py on
// tools/blender/hookrock_kit.py, packed in js/baked/wreckthrone-foes.js), placed by js/levels/wreckthrone-foes.js through
// KIND in js/levels/wreckthrone.js. Every crewman but the Surgeon carries the star's gold in his stitches (a lit `glow`
// slot): the light that will not let him stay down (the level's `rise`, js/enemy.js fallMending).
//   Deckhand   the crowd: a stooped old boarder, a white beard, a faded blue coat, a red headscarf, a notched cutlass, a
//              peg leg. Weak alone; walks in as a pack. Cutlass Cut, Pommel Jab (blue: counter), Boarding Rush (red: dodge).
//   Topman     the mover: a wiry, bare-chested old rigger, a grey queue, tarred rope across his chest, a boat hook. Darts
//              side to side, works round to your back, springs at you from across the deck. Hook Jab (blue), Swing
//              Down (red, a leap: dodge), Rope Lash (red, low: jump).
//   Elder      the walking frame: the oldest, bent double over a frame of ship's-rail timber, a beard to his knees, a
//              tricorn. Slow and planted; the frame is his guard (front blows turned; the stun or a blow from behind gets
//              through). Frame Shove (blue), Cane Poke (blue), Frame Slam (red: dodge).
//   Surgeon    the miniboss: the Ship's Surgeon, tall and gaunt in a long black coat and a stained apron, round
//              spectacles, a lantern in his left hand and a bone saw in his right. He mends nobody himself: while one of
//              his crew lies mending he goes to the body and raises it (`moves.raise`). Saw Cuts (blue), the Lantern
//              Swing (red, low: jump), Amputation (red: dodge), Lancet Lunge (blue).
// Signals: every attack blue (a counter) or red (a dodge or a jump). Pace as Corvel's crowd: a quick wind-up readable, a
// heavy one clearly longer, a breather after each, `noRepeat: 1`; none backs off (kite 0).
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.2, breath: 0.03, headDrift: 0.08, sway: 0.03, twitch: 0.08 },
    walk: { twist: 0.14, roll: 0.08, headNod: 0.06, elbow: 0.35, drag: 0.1 }, flinch: { head: 1, chest: 1, arms: 0.8 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.25, neck: 0.1, armL: 0.14, armR: 0.14, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // The island's palette: sunset rim on old salt-faded cloth, the star's gold in their stitches, Aldric's purple on the
  // Elder's coat; skin weathered grey-brown (the drowned king's crew).
  const DUSK = { rim: 1.1, rimColor: 0xffc070 };
  const SKIN = { tex: 'paleSkin', tint: 0xb08a70, decay: 0.35 }, EYE = flat('archerCanvas', 0xffffff), DARK = { tex: 'ashSoot', tint: 0x140e0c, decay: 0.2 };
  const BEARD = { tex: 'abbeyLinen', tint: 0xf0ece2, decay: 0.05, rim: 0.3 }, STAR = { glow: 0xffc860 };
  const BOOTS = flat('ashSoot', 0x1e1612, 0.3), WOOD = { tex: 'paviseWood', tint: 0x7a5436, decay: 0.45 }, IRON = { tex: 'rustedIron', tint: 0x6a5a4e, decay: 0.6 };
  const STEEL = { tex: 'dentedSteel', tint: 0xc0c4c8, decay: 0.45, steel: true };

  // ---- the figures (postures as tools/blender/wt_*.py POST) ---------------------------------------------------------
  MODEL_DEFS.wtDeckhand = {
    ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.3, torsoW: 0.22, torsoD: 0.19, armR: 0.065, legR: 0.09, headR: 0.15, handR: 0.065, footLen: 0.28 },
    posture: { chest: [0.42, 0, 0], neck: [0.1, 0, 0], head: [-0.45, 0, 0], armL: [-0.5, 0, -0.3], armR: [-0.45, 0, 0.3], elbowL: [-1.0, 0, 0], elbowR: [-0.9, 0, 0],
      legL: [-0.3, 0, 0.12], legR: [-0.05, 0, -0.12], kneeL: [0.4, 0, 0], kneeR: [0.25, 0, 0] },
    materials: { skin: SKIN, eye: EYE, dark: DARK, beard: BEARD, scarf: { tex: 'abbeyLinen', tint: 0xc8382a, decay: 0.2 },
      coat: { tex: 'rottenCloth', tint: 0x3a5a86, decay: 0.45, double: true }, shirt: flat('abbeyLinen', 0xd8ccb0, 0.25), star: STAR,
      trousers: flat('crackedLeather', 0x8a7a5a, 0.3), sash: flat('abbeyLinen', 0xd89a30, 0.2), boots: BOOTS, wood: WOOD, steel: STEEL },
    body: nobody,
    parts: parts('wtdeck:', { head: ['skin', 'eye', 'dark', 'beard', 'scarf'], neck: ['skin'], chest: ['coat', 'shirt', 'star'], spin: ['trousers', 'sash', 'coat'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'skin'], elbowR: ['coat', 'skin'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'wood'], weapon: ['steel', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.6, along: 0.95 }, anim,
  };
  MODEL_DEFS.wtTopman = {
    ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.17, torsoD: 0.14, armR: 0.05, legR: 0.07, headR: 0.13, handR: 0.06, footLen: 0.27 },
    limbs: { armL: { len: 1.15 }, armR: { len: 1.15 } },
    posture: { chest: [0.25, 0, 0], neck: [0.05, 0, 0], head: [-0.25, 0, 0], armL: [-0.9, 0, -0.5], armR: [-0.6, 0, 0.4], elbowL: [-0.8, 0, 0], elbowR: [-1.1, 0, 0],
      legL: [-0.55, 0, 0.2], legR: [0.1, 0, -0.2], kneeL: [0.8, 0, 0], kneeR: [0.6, 0, 0] },
    materials: { skin: { ...SKIN, tint: 0xa87a5a }, eye: EYE, dark: DARK, hair: { tex: 'abbeyLinen', tint: 0xb8b4ac, decay: 0.1 }, beard: BEARD, star: STAR,
      rope: { tex: 'crackedLeather', tint: 0x9a7a4a, decay: 0.3 }, trousers: flat('abbeyLinen', 0xe0d4bc, 0.25), stripe: flat('abbeyLinen', 0x2a3a5a, 0.2),
      sash: flat('abbeyLinen', 0x3a8a7a, 0.2), wood: WOOD, iron: IRON },
    body: nobody,
    parts: parts('wttop:', { head: ['skin', 'eye', 'dark', 'hair', 'beard'], neck: ['skin'], chest: ['skin', 'star', 'rope'], spin: ['trousers', 'sash'],
      armL: ['skin'], armR: ['skin'], elbowL: ['skin'], elbowR: ['skin'], legL: ['trousers', 'stripe'], legR: ['trousers', 'stripe'],
      kneeL: ['trousers', 'skin'], kneeR: ['trousers', 'skin'], weapon: ['wood', 'iron'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.5, along: 1 }, anim: { ...anim, idle: { ...anim.idle, twitch: 0.2, sway: 0.06 } },
  };
  MODEL_DEFS.wtElder = {
    ...DUSK, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.29, torsoW: 0.2, torsoD: 0.18, armR: 0.055, legR: 0.07, headR: 0.15, handR: 0.06, footLen: 0.28 },
    posture: { chest: [0.85, 0, 0], neck: [-0.2, 0, 0], head: [-0.6, 0, 0], armL: [-0.7, 0, -0.1], armR: [-0.7, 0, 0.1], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0],
      legL: [-0.15, 0, 0.1], legR: [-0.15, 0, -0.1], kneeL: [0.35, 0, 0], kneeR: [0.35, 0, 0] },
    materials: { skin: { ...SKIN, tint: 0xa89480 }, eye: EYE, dark: DARK, beard: BEARD, hat: flat('ashSoot', 0x1c1620, 0.3), gold: { tex: 'wornGilt', tint: 0xf0c060, decay: 0.3 },
      coat: { tex: 'abbeyLinen', tint: 0x5a2a7a, decay: 0.55, double: true }, star: STAR, trousers: flat('midnightCloth', 0x3a3040, 0.4), boots: BOOTS, wood: WOOD, iron: IRON },
    body: nobody,
    parts: parts('wtelder:', { head: ['skin', 'eye', 'dark', 'beard', 'hat', 'gold'], neck: ['skin'], chest: ['coat', 'star'], spin: ['coat'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'skin'], elbowR: ['coat', 'skin'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['wood', 'iron'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.6, along: 0.9 }, anim: { ...anim, walk: { ...anim.walk, drag: 0.3, twist: 0.08 } },
  };
  MODEL_DEFS.wtSurgeon = {
    ...DUSK, faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss: a boss's budget (models.js triBudget)
    proportions: { shoulderX: 0.3, torsoW: 0.19, torsoD: 0.15, armR: 0.055, legR: 0.075, headR: 0.13, handR: 0.06, footLen: 0.3 },
    limbs: { armL: { len: 1.2 }, armR: { len: 1.2 } },
    posture: { chest: [0.2, 0, 0], neck: [0.1, 0, 0], head: [-0.2, 0, 0], armL: [-0.35, 0, -0.25], armR: [-0.5, 0, 0.25], elbowL: [-0.7, 0, 0], elbowR: [-0.9, 0, 0] },
    materials: { skin: { ...SKIN, tint: 0xc0aa98 }, eye: EYE, dark: DARK, hair: { tex: 'abbeyLinen', tint: 0xd8d4cc, decay: 0.1 }, glass: { glow: 0xfff0c0 },
      hat: flat('ashSoot', 0x141216, 0.3), coat: { tex: 'midnightCloth', tint: 0x22202a, decay: 0.45, double: true, rim: 0.4 },
      apron: { tex: 'crackedLeather', tint: 0xc8b48a, decay: 0.5 }, stain: flat('abbeyLinen', 0x6a1a14, 0.3), trousers: flat('midnightCloth', 0x2e2a30, 0.4), boots: BOOTS,
      lamp: { glow: 0xffb050 }, brass: { tex: 'wornGilt', tint: 0xd8a040, decay: 0.4 }, steel: STEEL, wood: WOOD },
    body: nobody,
    parts: parts('wtsurg:', { head: ['skin', 'eye', 'dark', 'hair', 'glass', 'hat'], neck: ['skin'], chest: ['coat', 'apron', 'stain'], spin: ['coat', 'apron'],
      armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'skin', 'brass', 'lamp'], elbowR: ['coat', 'skin'], legL: ['trousers'], legR: ['trousers'],
      kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['steel', 'wood'] }),
    softJoints: soft, weapon: null, eyes: null, edgeTell: { slot: 'steel', size: 0.7, along: 0.95 }, anim,
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // a one-handed cut: the blade drawn back over the right shoulder, then across
  const cutBack = { spin: [0, 0.6, 0], armR: [-2.0, 0, 0.9], elbowR: [-1.2, 0, 0], armL: [-0.4, 0, -0.3] };
  const cutAcross = { lean: 0.25, spin: [0, -0.55, 0], armR: [-1.2, 0, -0.6], elbowR: [-0.15, 0, 0], armL: [-0.4, 0, -0.3] };
  const cutBack2 = { lean: 0.2, spin: [0, -0.5, 0], armR: [-1.0, 0, -0.8], elbowR: [-0.6, 0, 0] };
  const cutReturn = { lean: 0.25, spin: [0, 0.5, 0], armR: [-1.3, 0, 0.6], elbowR: [-0.15, 0, 0] };
  ATTACK_POSES.wtCut = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: cutBack, strike: cutAcross }] };
  ATTACK_POSES.wtTwoCuts = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: cutBack, strike: cutAcross }, { windup: cutBack2, strike: cutReturn }] };
  // a jab: the fist or the hook drawn back to the hip, then driven straight out
  const jabBack = { spin: [0, 0.4, 0], armR: [0.2, 0, 0.3], elbowR: [-1.6, 0, 0], armL: [-0.6, 0, -0.3] };
  const jabOut = { lean: 0.3, crouch: 0.1, spin: [0, -0.3, 0], armR: [-1.5, 0, 0.05], elbowR: [-0.05, 0, 0], armL: [-0.3, 0, -0.3] };
  ATTACK_POSES.wtJab = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: jabBack, strike: jabOut }] };
  // the boarding rush: head down, the blade held low and out, the shoulder leading
  const rushSet = { crouch: 0.35, lean: 0.35, spin: [0, 0.5, 0], armR: [-0.4, 0, 0.6], elbowR: [-0.8, 0, 0], armL: [-0.9, 0, -0.5], elbowL: [-1.2, 0, 0] };
  const rushHit = { crouch: 0.2, lean: 0.5, spin: [0, -0.2, 0], armR: [-1.3, 0, 0.2], elbowR: [-0.2, 0, 0], armL: [-1.2, 0, -0.3], elbowL: [-0.6, 0, 0] };
  ATTACK_POSES.wtRush = { ease: E4, hits: [{ windup: rushSet, strike: rushHit, follow: { ...rushHit, lean: 0.4 } }] };
  // the topman's swing down: crouched to spring, the hook up over his head, then down as he lands
  const spring = { crouch: 0.5, lean: 0.2, armR: [-2.9, 0, 0.3], elbowR: [-0.4, 0, 0], armL: [-0.6, 0, -0.8] };
  const landed = { crouch: 0.45, lean: 0.5, armR: [-0.7, 0, 0.1], elbowR: [-0.1, 0, 0], armL: [-0.2, 0, -0.9] };
  ATTACK_POSES.wtSwingDown = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: spring, strike: landed, follow: { ...landed, crouch: 0.5 } }] };
  // the rope lash: crouched low, the line whirled round at shin height
  const lashBack = { crouch: 0.4, spin: [0, 0.9, 0], armR: [-0.4, 0, 1.2], elbowR: [-0.3, 0, 0], armL: [-0.5, 0, -0.4] };
  const lashRound = { crouch: 0.45, lean: 0.3, spin: [0, -1.0, 0], armR: [-0.5, 0, -1.1], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.4] };
  ATTACK_POSES.wtLash = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.06 }, hits: [{ windup: lashBack, strike: lashRound, follow: { ...lashRound, spin: [0, -1.3, 0] } }] };
  // the Elder's frame, held before him in both hands: the shove (pulled in, then thrust out), the slam (hoisted over his
  // bent back, then brought down), the poke (one hand, a quick prod)
  const frameIn = { crouch: 0.15, lean: -0.1, armL: [-0.4, 0, -0.1], elbowL: [-1.3, 0, 0], armR: [-0.4, 0, 0.1], elbowR: [-1.3, 0, 0] };
  const frameOut = { lean: 0.35, armL: [-1.4, 0, -0.1], elbowL: [-0.05, 0, 0], armR: [-1.4, 0, 0.1], elbowR: [-0.05, 0, 0] };
  ATTACK_POSES.wtShove = { ease: E4, hits: [{ windup: frameIn, strike: frameOut, follow: { ...frameOut, lean: 0.4 } }] };
  const frameUp = { lean: -0.45, chest: [-0.5, 0, 0], armL: [-2.8, 0, -0.2], elbowL: [-0.4, 0, 0], armR: [-2.8, 0, 0.2], elbowR: [-0.4, 0, 0] };
  const frameDown = { crouch: 0.3, lean: 0.4, chest: [0.15, 0, 0], armL: [-1.0, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-1.0, 0, -0.1], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.wtSlam = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: frameUp, strike: frameDown, follow: { ...frameDown, crouch: 0.35 } }] };
  ATTACK_POSES.wtPoke = { ease: E4, hits: [{ windup: { ...jabBack, armL: [-0.7, 0, -0.1] }, strike: { ...jabOut, armL: [-0.7, 0, -0.1] } }] };
  // the Surgeon: the lantern swung low round at your shins (his left), the saw brought down overhead, the lancet lunge
  const lampBack = { crouch: 0.3, spin: [0, -0.9, 0], armL: [-0.3, 0, -1.2], elbowL: [-0.3, 0, 0], armR: [-0.5, 0, 0.4] };
  const lampRound = { crouch: 0.4, lean: 0.3, spin: [0, 1.0, 0], armL: [-0.6, 0, 1.0], elbowL: [-0.1, 0, 0], armR: [-0.5, 0, 0.4] };
  ATTACK_POSES.wtLamp = { ease: { ...E4, active: 'linear' }, hits: [{ windup: lampBack, strike: lampRound, follow: { ...lampRound, spin: [0, 1.3, 0] } }] };
  const sawUp = { lean: -0.2, chest: [-0.3, 0, 0], armR: [-3.0, 0, 0.2], elbowR: [-0.5, 0, 0], armL: [-0.5, 0, -0.4] };
  const sawDown = { crouch: 0.35, lean: 0.45, chest: [0.25, 0, 0], armR: [-0.8, 0, 0.0], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.4] };
  ATTACK_POSES.wtAmputate = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: sawUp, strike: sawDown, follow: { ...sawDown, crouch: 0.4 } }] };
  const lunge = { crouch: 0.3, lean: 0.5, spin: [0, -0.2, 0], armR: [-1.6, 0, 0.0], elbowR: [-0.05, 0, 0], armL: [-0.2, 0, -0.6] };
  ATTACK_POSES.wtLunge = { ease: E4, lag: { weapon: 0.04 }, hits: [{ windup: { ...jabBack, crouch: 0.25 }, strike: lunge }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { noRepeat: 1, flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.6, kite: 0, idle: 'still' };
  const DECKHAND = { ...foe, id: 'wtDeckhand', model: 'wtDeckhand', name: 'Deckhand', crowdFoe: true,
    description: 'One of Aldric\'s old crew. Down, he mends: strike him again where he lies.',
    scale: 1.3, bulk: 1, radius: 0.5, bodyRadius: 0.8, front: 0.35, lean: 0.35, color: 0x3a5a86, weapon: 'sword',
    hp: 110, poise: 18, speed: 3.2, turnRate: 4.5, trackRate: 2.8, approach: 0.4, cooldown: [1.5, 2.6],
    moves: { approach: { style: 'walk' }, pack: { weight: 0.45 } },
    attacks: [
      { id: 'wtdCut', signal: 'blue', name: 'Cutlass Cut', anim: 'sweep', pose: 'wtCut', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.75, damage: 7, poise: 15, knock: 3, lunge: 1.3, range: 2.0, box: { w: 1.8, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      { id: 'wtdJab', signal: 'blue', name: 'Pommel Jab', anim: 'stab', pose: 'wtJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0), chance: 0.7,
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 5, poise: 12, knock: 2, lunge: 1.5, range: 1.8, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      { id: 'wtdRush', signal: 'red', name: 'Boarding Rush', anim: 'bash', pose: 'wtRush', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 3, chance: 0.4,
        dash: { speed: 7.5, from: 0.4 }, hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 0.9,
        damage: 8, poise: 30, knock: 7, lunge: 2.5, range: 7, box: { w: 1.2, h: 1.6, d: 1.4, fwd: 0.9, y: 0.9 } },
    ] };
  const TOPMAN = { ...foe, id: 'wtTopman', model: 'wtTopman', name: 'Topman',
    description: 'An old rigger who never stays put. Dodge his leap; jump the rope; finish him the moment he drops.',
    scale: 1.3, bulk: 0.9, radius: 0.56, bodyRadius: 0.88, front: 0.45, lean: 0.35, color: 0x3a8a7a, weapon: 'spear',
    hp: 130, poise: 30, speed: 4.4, turnRate: 6, trackRate: 3, approach: 0.35, cooldown: [1.3, 2.2],
    moves: { approach: { style: 'dart', speed: 8, time: 0.28, rest: [0.4, 0.9], side: 0.85 }, flank: { at: 2.4, weight: 0.6 }, pounce: { min: 4, max: 10, chance: 0.7, rest: 3 } },
    attacks: [
      { id: 'wttJab', signal: 'blue', name: 'Hook Jab', anim: 'stab', pose: 'wtJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.14 }], recovery: 0.65, damage: 8, poise: 15, knock: 3, lunge: 1.8, range: 2.4, box: { w: 0.9, h: 1.0, d: 2.0, fwd: 1.2, y: 1.0 } },
      { id: 'wttSwing', signal: 'red', name: 'Swing Down', anim: 'overhead', pose: 'wtSwingDown', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.8,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.4 }, impact: { ring: 1.6, crack: 0.5, dust: 8, shake: 0.04 } }],
        recovery: 1.1, damage: 12, heavy: true, poise: 40, knock: 6, lunge: 0, range: 9, box: { w: 1.6, h: 1.6, d: 2.0, fwd: 1.0, y: 0.8 } },
      // red, low: shin high, a jump clears it
      { id: 'wttLash', signal: 'red', name: 'Rope Lash', anim: 'sweep', pose: 'wtLash', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.7,
        hits: [{ startup: 0.85, active: 0.18, follow: 0.2 }], recovery: 1.0, damage: 10, poise: 30, knock: 5, lunge: 0.5, range: 3.4, box: { w: 4.6, h: 0.5, d: 3.4, fwd: 1.4, y: 0.25 } },
    ] };
  const ELDER = { ...foe, id: 'wtElder', model: 'wtElder', name: 'Elder', flinchTime: 0, staggerTime: 1.5, parriedTime: 2.2,
    description: 'The oldest of the crew, behind his walking frame. Stun him or get behind him; dodge the slam.',
    scale: 1.35, bulk: 1.15, radius: 0.6, bodyRadius: 0.9, front: 0.6, lean: 0.5, color: 0x5a2a7a, weapon: 'club',
    hp: 200, poise: 140, speed: 1.6, turnRate: 1.6, trackRate: 1.2, approach: 0.5, cooldown: [1.4, 2.2], stun: { time: 2.0 },
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.3 } },
    guard: { arc: 1.1, damageMul: 0.15, knockMul: 0.2, lowerReach: 0.4, breakers: ['heavy', 'jumpHeavy'] },
    attacks: [
      { id: 'wteShove', signal: 'blue', name: 'Frame Shove', anim: 'shove', pose: 'wtShove', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.7, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 10, poise: 40, knock: 12, lunge: 1.2, range: 2.4, box: { w: 1.8, h: 1.6, d: 1.8, fwd: 1.2, y: 1.0 } },
      { id: 'wtePoke', signal: 'blue', name: 'Cane Poke', anim: 'stab', pose: 'wtPoke', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.55, active: 0.1, follow: 0.14 }], recovery: 0.7, damage: 7, poise: 15, knock: 3, lunge: 1.0, range: 2.4, box: { w: 0.9, h: 1.0, d: 2.0, fwd: 1.2, y: 1.0 } },
      { id: 'wteSlam', signal: 'red', name: 'Frame Slam', anim: 'overhead', pose: 'wtSlam', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.15, active: 0.14, follow: 0.4, impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.07 } }],
        recovery: 1.8, damage: 18, heavy: true, poise: 55, knock: 7, lunge: 0.8, range: 2.8, box: { w: 2.2, h: 2.0, d: 2.4, fwd: 1.4, y: 0.9 } },
    ] };
  const SURGEON = { ...foe, id: 'wtSurgeon', model: 'wtSurgeon', name: 'the Ship\'s Surgeon', duel: true, flinchTime: 0, staggerTime: 1.3,
    description: 'He raises whoever falls near him. Finish the fallen first, or strike him off the body; jump the lantern, dodge the saw.',
    scale: 1.6, bulk: 1.1, radius: 0.62, bodyRadius: 0.9, front: 0.4, lean: 0.45, color: 0x22202a, weapon: 'sword',
    hp: 560, poise: 160, speed: 3.0, turnRate: 3.4, trackRate: 2.0, approach: 0.55, cooldown: [1.2, 2.0],
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.6 }, raise: { range: 16, speed: 1.6, time: 1.6 } },
    attacks: [
      { id: 'wtsCuts', signal: 'blue', name: 'Saw Cuts', anim: 'sweep', pose: 'wtTwoCuts', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.08 }, { startup: 0.45, active: 0.12, follow: 0.2 }], recovery: 0.9, damage: 14, poise: 30, knock: 4, lunge: 1.2, range: 3.0,
        box: { w: 2.4, h: 1.6, d: 2.2, fwd: 1.4, y: 1.2 } },
      { id: 'wtsLamp', signal: 'red', name: 'Lantern Swing', anim: 'sweep', pose: 'wtLamp', noParry: true, tracking: { rate: 1.8, commit: 0.55 }, chance: 0.8,
        hits: [{ startup: 0.95, active: 0.18, follow: 0.2 }], recovery: 1.1, damage: 16, poise: 40, knock: 6, lunge: 0.5, range: 3.4, box: { w: 5.0, h: 0.5, d: 3.4, fwd: 1.4, y: 0.25 } },
      { id: 'wtsAmputate', signal: 'red', name: 'Amputation', anim: 'overhead', pose: 'wtAmputate', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.1, active: 0.14, follow: 0.4, impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.07 } }],
        recovery: 1.6, damage: 26, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 3.2, box: { w: 1.8, h: 2.2, d: 2.8, fwd: 1.6, y: 0.9 } },
      { id: 'wtsLunge', signal: 'blue', name: 'Lancet Lunge', anim: 'stab', pose: 'wtLunge', tracking: { rate: 2.4, commit: 0.55 }, markers: glint(0), minRange: 3.5, chance: 0.8,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 14, poise: 30, knock: 5, lunge: 5, range: 6, box: { w: 1.2, h: 1.4, d: 2.8, fwd: 1.6, y: 1.1 } },
    ] };
  for (const d of [DECKHAND, TOPMAN, ELDER, SURGEON]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

