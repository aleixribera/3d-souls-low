// Moved from js/data/hushfall-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Hushfall's own foes (pass 395; docs/islands/hushfall/sheet.md "Foes", all taken from the Bell Warden): four kinds,
// four builds, each its own Blender figure (tools/blender/hf_*.py on tools/blender/hookrock_kit.py, packed in
// js/baked/hushfall-foes.js), placed by js/levels/hushfall-foes.js through HUSHFALL_KINDS in js/levels/hushfall.js.
//   Echo        the novice, sworn to silence: 2.4 m, slim, a white painted face with no mouth, a rust robe and a saffron
//               sash, a bronze-capped staff. Stalks in, then comes fast. Staff Pair (two quick blows, deflect the
//               second), Hushing Palm (palm raised flat, a shove that throws you: deflect), Staff Vault (the staff
//               planted, over you and down: roll).
//   Timekeeper  the old monk who is noise: stooped in a black robe and rust stole, a red wooden-fish drum at his chest,
//               a beater in each hand, a white beard. Keeps a beat (`beat`): each tock is heard and fills the nearest
//               bell, so his fights grow loud on their own; his guard is up only on the tock (blows on the beat are
//               turned, two of them earn the Answering Rap; between tocks they land). Never steps back (kite 0).
//               Drumroll (five raps walking in, deflect the last), the Long Rest (both beaters up in silence, roll).
//   Temple Dog  the mover, always two: verdigris bronze lion-dogs with curled gold manes and cold eyes. They circle you in
//               opposite directions (`circle`, `pack`), and spring from the circle (`pounce`). Snap (quick, deflect),
//               Pounce (a crouch, a leap: deflect or roll), Pinning Bite (jaws wide, holds you down: roll).
//   Carillon    the miniboss, the heavy: a broad bell-ringer, five bronze bells in a frame on his back, a mallet. Bell
//               Strike tolls the bell he strikes beside (a hit's `bell: 'toll'`: the bell's full shake is the tell);
//               Toll Ring (his great bell swings, a ring 6 m round him: jump or roll), Two Strikes (deflect the
//               second), Bronze Palm (a shove: deflect). His cut-off bells are a later pass (sheet "Build first" 3).
// Pace as Corvel's: a quick wind-up 0.45-0.6 s, a heavy one 0.9-1.3 s, `noRepeat: 1`. None backs off (VISION note 12):
// they hold ground with blows, a guard and leaps in.
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf, weaponBones = ['weapon']) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(weaponBones.includes(bone) ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.0, breath: 0.02, headDrift: 0.05, sway: 0.02, twitch: 0.05 },
    walk: { twist: 0.12, roll: 0.04, headNod: 0.05, elbow: 0.3, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  const soft = { chest: 0.2, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  // The island's palette (sheet "Look"): the monks' rust robes and gold rope (their master's), verdigris skin, bell
  // bronze, temple-dog bronze; a gold dawn rim to part them from the pale fog.
  const DAWN = { rim: 1.2, rimColor: 0xffe0b0 };
  const ROBE = { tex: 'rottenCloth', tint: 0xc83c24, decay: 0.35, double: true };
  const GOLD = { tex: 'bellBronze', tint: 0xf2c060, decay: 0.3, steel: true };
  const VERD = { tex: 'paleSkin', tint: 0x62a088, decay: 0.4 };
  const DARK = flat('ashSoot', 0x1a1416, 0.3), EYE = { glow: 0xd8ffe8 };
  const WOOD = { tex: 'paviseWood', tint: 0x7a5232, decay: 0.4 };
  const BRONZE = { tex: 'bellBronze', tint: 0xb07830, decay: 0.35, rim: 0.3 };   // no `steel`: the dawn sun blew it to white

  // ---- the figures ------------------------------------------------------------------------------------------------
  MODEL_DEFS.hfEcho = {
    ...DAWN, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.24, torsoW: 0.16, torsoD: 0.12, armR: 0.045, legR: 0.06, headR: 0.12, handR: 0.05, footLen: 0.24 },
    limbs: { armL: { len: 1.1 }, armR: { len: 1.1 } },
    posture: { chest: [0.02, 0, 0], head: [-0.05, 0, 0], elbowL: [-0.3, 0, 0], elbowR: [-0.45, 0, 0] },
    materials: { mask: { tex: 'bone', tint: 0xf4f6f2, decay: 0.2 }, dark: DARK, skin: { tex: 'paleSkin', tint: 0xe8b898, decay: 0.2, lift: 0.25 },
      robe: ROBE, sash: { tex: 'rottenCloth', tint: 0xf0a020, decay: 0.2, lift: 0.3 }, wood: WOOD, bronze: BRONZE, beads: { tex: 'paviseWood', tint: 0xd02a20, decay: 0.1, lift: 0.3 } },
    body: nobody,
    parts: parts('hfecho:', { head: ['mask', 'dark'], neck: ['skin'], chest: ['robe', 'sash', 'skin', 'beads'], spin: ['robe', 'sash'], armL: ['robe'], armR: ['robe'],
      elbowL: ['robe', 'skin'], elbowR: ['robe', 'skin'], kneeL: ['skin', 'dark'], kneeR: ['skin', 'dark'], weapon: ['wood', 'bronze'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.28, take: 0.85, width: 0.14 }, weapon: null, eyes: null, edgeTell: { slot: 'bronze', size: 0.5, along: 1 }, anim,
  };
  MODEL_DEFS.hfTimekeeper = {
    ...DAWN, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.22, torsoD: 0.18, armR: 0.06, legR: 0.08, headR: 0.13, handR: 0.06, footLen: 0.26 },
    limbs: { armL: { len: 1.0 }, armR: { len: 1.0 } },
    posture: { chest: [0.3, 0, 0], neck: [-0.05, 0, 0], head: [-0.3, 0, 0], armL: [-0.35, 0, -0.15], armR: [-0.35, 0, 0.15], elbowL: [-0.9, 0, 0], elbowR: [-0.9, 0, 0] },
    materials: { skin: VERD, eye: EYE, dark: DARK, beard: flat('abbeyLinen', 0xf2eee4, 0.1), gold: GOLD,
      robe: flat('ashSoot', 0x2a2230, 0.25), stole: ROBE, drum: { tex: 'paviseWood', tint: 0xf0301c, decay: 0.1, lift: 0.5 }, cord: GOLD, wood: WOOD,
      straw: { tex: 'paviseWood', tint: 0xd8b878, decay: 0.25, lift: 0.2 } },
    body: nobody,
    parts: parts('hftime:', { head: ['skin', 'eye', 'dark', 'beard', 'gold', 'straw'], neck: ['skin'], chest: ['robe', 'stole', 'drum', 'cord', 'dark'], spin: ['robe', 'stole'],
      armL: ['robe'], armR: ['robe'], elbowL: ['robe', 'skin', 'wood'], elbowR: ['robe', 'skin'], kneeL: ['beard', 'dark'], kneeR: ['beard', 'dark'], weapon: ['wood', 'gold'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.26, take: 0.85, width: 0.2 }, weapon: null, eyes: null, edgeTell: { slot: 'gold', size: 0.4, along: 1 }, anim,
  };
  // The Temple Dog on four legs, as Hook Rock's Hound stands (`gait: 'four'`): the chest pitched level, the arms its forelegs
  MODEL_DEFS.hfDog = {
    ...DAWN, faction: 'ashen', budget: 'enemy', fit: 1.0, gait: 'four',
    proportions: { shoulderX: 0.21, torsoW: 0.24, torsoD: 0.3, armR: 0.08, legR: 0.09, headR: 0.2, handR: 0.08, footLen: 0.25 },
    limbs: { armL: { len: 1.72 }, armR: { len: 1.72 } },
    posture: { chest: [1.38, 0, 0], neck: [-0.75, 0, 0], head: [-0.65, 0, 0], armL: [-1.36, 0, 0], armR: [-1.36, 0, 0], elbowL: [0.12, 0, 0], elbowR: [0.12, 0, 0] },
    // (pass 402, the judges' "the dog's green is flat") verdigris on the body, the legs and paws dark old bronze, as a
    // weathered temple bronze greens on top and stays dark below
    // (pass 405, "green like paint") a deeper, worn verdigris; the mane's curls gilt bronze, carved, not fur
    materials: { bronze: { tex: 'bellBronze', tint: 0x5a9480, decay: 0.95, rim: 0.5 }, patina: { tex: 'bellBronze', tint: 0x5e4428, decay: 0.6, rim: 0.3 },
      mane: { tex: 'bellBronze', tint: 0xf2c060, decay: 0.3, lift: 0.25 },
      deep: { tex: 'bellBronze', tint: 0x5a3010, decay: 0.7 },   // (pass 405) the hollows behind the mane's carved curls
      eye: EYE, dark: DARK, teeth: flat('abbeyLinen', 0xf4eedc), gold: GOLD },
    body: nobody,
    parts: parts('hfdog:', { chest: ['bronze', 'mane', 'deep'], spin: ['bronze', 'mane'], neck: ['bronze', 'gold'], head: ['bronze', 'mane', 'deep', 'eye', 'dark', 'teeth'],
      armL: ['bronze'], armR: ['bronze'], elbowL: ['bronze', 'dark'], elbowR: ['bronze', 'dark'], legL: ['bronze'], legR: ['bronze'], kneeL: ['bronze'], kneeR: ['bronze'] }, [])
      .map(p => (p.slot === 'bronze' && /^(arm|elbow|leg|knee)/.test(p.bone) ? { ...p, slot: 'patina' } : p)),   // the legs' bronze drawn dark
    softJoints: { neck: 0.12, armL: 0.12, armR: 0.12, legL: 0.12, legR: 0.12 }, weapon: null, eyes: null, anim,
  };
  MODEL_DEFS.hfCarillon = {
    ...DAWN, faction: 'ashen', budget: 'boss', fit: 1.0,   // a miniboss: a boss's budget (models.js triBudget)
    proportions: { shoulderX: 0.42, torsoW: 0.36, torsoD: 0.3, armR: 0.11, legR: 0.13, headR: 0.12, handR: 0.11, footLen: 0.32 },
    limbs: { armL: { len: 1.2 }, armR: { len: 1.2 } },
    posture: { chest: [0.15, 0, 0], head: [-0.1, 0, 0], armL: [-0.1, 0, -0.2], armR: [-0.1, 0, 0.2], elbowL: [-0.3, 0, 0], elbowR: [-0.5, 0, 0] },
    materials: { skin: VERD, eye: EYE, dark: DARK, gold: GOLD, robe: { ...ROBE, value: 1.25 }, timber: WOOD, bell: BRONZE,   // (pass 405) his robe a step lighter, so its folds band in the light
      rope: GOLD, iron: flat('ashSoot', 0x2a2a30, 0.3),
      bellA: BRONZE, bellB: BRONZE, bellC: BRONZE, bellD: BRONZE, bellE: BRONZE },   // pass 402: each back bell its own slot, hidden once cut
    body: nobody,
    parts: parts('hfcar:', { head: ['skin', 'eye', 'dark', 'gold'], neck: ['skin'], chest: ['skin', 'robe', 'timber', 'bellA', 'bellB', 'bellC', 'bellD', 'bellE', 'rope'], spin: ['robe', 'rope', 'gold'],
      armL: ['skin', 'dark'], armR: ['skin', 'dark'], elbowL: ['skin', 'gold'], elbowR: ['skin', 'gold'], kneeL: ['skin', 'dark'], kneeR: ['skin', 'dark'], weapon: ['timber', 'bell', 'iron', 'rope'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.32, take: 0.85, width: 0.22 }, weapon: null, eyes: null, edgeTell: { slot: 'bell', size: 0.7, along: 1 }, anim,
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // The Echo: Staff Pair, the staff drawn back across him then two swings, right to left and back
  const staffBack = { spin: [0, 0.5, 0], armR: [-0.4, 0, 0.6], elbowR: [-1.2, 0, 0], armL: [-0.5, 0, -0.3], elbowL: [-1.0, 0, 0] };
  const swingL = { lean: 0.2, spin: [0, -0.5, 0], armR: [-1.3, 0, -0.5], elbowR: [-0.2, 0, 0], armL: [-0.6, 0, -0.2], elbowL: [-0.9, 0, 0] };
  const swingR = { lean: 0.25, spin: [0, 0.45, 0], armR: [-1.2, 0, 0.5], elbowR: [-0.2, 0, 0], armL: [-0.6, 0, -0.2], elbowL: [-0.9, 0, 0] };
  ATTACK_POSES.echoPair = { ease: E4, lag: { weapon: 0.05 }, hits: [{ windup: staffBack, strike: swingL }, { windup: swingL, strike: swingR }] };
  // Hushing Palm: the left palm raised flat before his white face (the tell), then thrust
  const palmUp = { lean: -0.05, armL: [-2.2, 0, 0.2], elbowL: [-1.2, 0, 0], armR: [-0.2, 0, 0.2] };
  const palmOut = { lean: 0.3, crouch: 0.1, armL: [-1.55, 0, 0.1], elbowL: [-0.05, 0, 0], spin: [0, -0.3, 0], armR: [-0.2, 0, 0.2] };
  ATTACK_POSES.echoPalm = { ease: E4, hits: [{ windup: palmUp, strike: palmOut, follow: { ...palmOut, lean: 0.35 } }] };
  // Staff Vault: the staff planted ahead, crouched to spring, then over and down with a sweep
  const planted = { crouch: 0.35, armR: [-1.3, 0, 0.2], elbowR: [-0.3, 0, 0], armL: [-1.3, 0, -0.2], elbowL: [-0.3, 0, 0], weapon: [1.3, 0, 0] };
  const vaulted = { crouch: 0.3, lean: 0.3, spin: [0, 0.9, 0], armR: [-1.0, 0, 1.2], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, -0.4] };
  // pass 402, his Echo of your string: the staff swung once, twice or three times (the third a thrust); a heavy, the staff
  // lifted over his head in both hands and brought down; a dash's lunge, the staff couched low and driven in. Each first
  // wind-up mimes it slowly in silence (0.7 s or more).
  const thrust = { lean: 0.35, crouch: 0.1, spin: [0, -0.2, 0], armR: [-1.5, 0, 0.1], elbowR: [-0.05, 0, 0], armL: [-1.3, 0, -0.1], elbowL: [-0.4, 0, 0], weapon: [1.4, 0, 0] };
  ATTACK_POSES.echoOne = { ease: E4, lag: { weapon: 0.05 }, hits: [{ windup: staffBack, strike: swingL }] };
  ATTACK_POSES.echoThree = { ease: E4, lag: { weapon: 0.05 }, hits: [{ windup: staffBack, strike: swingL }, { windup: swingL, strike: swingR }, { windup: { ...swingR, lean: 0.1 }, strike: thrust }] };
  const staffHigh = { lean: -0.15, chest: [-0.25, 0, 0], armL: [-2.9, 0, -0.2], elbowL: [-0.4, 0, 0], armR: [-2.9, 0, 0.2], elbowR: [-0.4, 0, 0] };
  const staffDown = { crouch: 0.3, lean: 0.4, chest: [0.25, 0, 0], armL: [-0.9, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-0.9, 0, -0.1], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.echoHeavy = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: staffHigh, strike: staffDown, follow: { ...staffDown, crouch: 0.35 } }] };
  const couched = { crouch: 0.35, lean: 0.15, spin: [0, 0.4, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.2, 0, 0], armL: [-0.9, 0, -0.2], elbowL: [-0.8, 0, 0], weapon: [1.5, 0, 0] };
  ATTACK_POSES.echoLunge = { ease: { ...E4, active: 'outExpo' }, lag: { weapon: 0.04 }, hits: [{ windup: couched, strike: { ...thrust, lean: 0.45, crouch: 0.2 } }] };
  ATTACK_POSES.echoVault = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: planted, strike: vaulted, follow: { ...vaulted, crouch: 0.35 } }] };
  // The Timekeeper: Drumroll, beaters raised over the drum, then raps right, left, right, left, right
  const beatersUp = { lean: 0.05, armL: [-1.6, 0, -0.1], elbowL: [-1.3, 0, 0], armR: [-1.6, 0, 0.1], elbowR: [-1.3, 0, 0] };
  const rapR = { lean: 0.2, armR: [-1.3, 0, -0.1], elbowR: [-0.3, 0, 0], armL: [-1.7, 0, -0.1], elbowL: [-1.4, 0, 0] };
  const rapL = { lean: 0.2, armL: [-1.3, 0, 0.1], elbowL: [-0.3, 0, 0], armR: [-1.7, 0, 0.1], elbowR: [-1.4, 0, 0] };
  ATTACK_POSES.tkRoll = { ease: E4, hits: [{ windup: beatersUp, strike: rapR }, { windup: rapR, strike: rapL }, { windup: rapL, strike: rapR }, { windup: rapR, strike: rapL }, { windup: { ...beatersUp, lean: 0.1 }, strike: { ...rapR, lean: 0.3 } }] };
  // The Answering Rap: one quick rap off his turned guard
  ATTACK_POSES.tkAnswer = { ease: E4, hits: [{ windup: { ...rapL, lean: 0 }, strike: { ...rapR, lean: 0.3 } }] };
  // The Long Rest: the drum stops; both beaters lifted high over his head in the silence, then brought down together
  const lifted = { lean: -0.15, chest: [-0.3, 0, 0], armL: [-2.9, 0, -0.2], elbowL: [-0.5, 0, 0], armR: [-2.9, 0, 0.2], elbowR: [-0.5, 0, 0] };
  const brought = { crouch: 0.3, lean: 0.4, chest: [0.25, 0, 0], armL: [-0.8, 0, 0.1], elbowL: [-0.1, 0, 0], armR: [-0.8, 0, -0.1], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.tkRest = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: lifted, strike: brought, follow: { ...brought, crouch: 0.35 } }] };
  // The Temple Dog (on its stance): Snap, the head drawn up then snapped; Pounce, haunches down then flung; the Pinning
  // Bite, jaws wide and head low, then driven in
  const reared = { crouch: 0.15, neck: [-0.35, 0, 0], head: [-0.25, 0, 0], lean: -0.1 };
  const snapped = { crouch: 0.1, neck: [0.4, 0, 0], head: [0.3, 0, 0], lean: 0.2 };
  ATTACK_POSES.dogSnap = { ease: E4, hits: [{ windup: reared, strike: snapped }] };
  const haunches = { crouch: 0.45, lean: -0.2, neck: [0.2, 0, 0], head: [0.1, 0, 0], armL: [-0.2, 0, 0], armR: [-0.2, 0, 0], legL: [-0.5, 0, 0], kneeL: [0.9, 0, 0], legR: [-0.5, 0, 0], kneeR: [0.9, 0, 0] };
  const pounced = { crouch: 0.1, lean: 0.25, neck: [0.1, 0, 0], head: [0.15, 0, 0], armL: [-0.9, 0, 0], elbowL: [0.3, 0, 0], armR: [-0.9, 0, 0], elbowR: [0.3, 0, 0], legL: [0.6, 0, 0], legR: [0.6, 0, 0] };
  ATTACK_POSES.dogPounce = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: haunches, strike: pounced, follow: { ...pounced, crouch: 0.3 } }] };
  const jawsWide = { crouch: 0.3, neck: [0.35, 0, 0], head: [-0.4, 0, 0], armL: [0.2, 0, 0], armR: [0.2, 0, 0] };
  const bitten = { crouch: 0.2, lean: 0.35, neck: [0.5, 0, 0], head: [0.3, 0, 0], armL: [-0.5, 0, 0], armR: [-0.5, 0, 0] };
  ATTACK_POSES.dogBite = { ease: E4, hits: [{ windup: jawsWide, strike: bitten, follow: { ...bitten, lean: 0.4 } }] };
  // The Carillon: Bell Strike, the mallet hoisted high in both hands, then down beside the bell; Two Strikes, the
  // mallet back over his right shoulder, then forehand and backhand; Toll Ring, a twist that swings the bells on his back
  // round him; Bronze Palm, the free palm drawn back, then thrust
  const hoist = { lean: -0.15, chest: [-0.2, 0, 0], armR: [-3.0, 0, 0.1], elbowR: [-0.5, 0, 0], armL: [-2.8, 0, -0.3], elbowL: [-0.7, 0, 0] };
  const driven = { crouch: 0.35, lean: 0.45, chest: [0.3, 0, 0], armR: [-0.8, 0, 0.1], elbowR: [-0.05, 0, 0], armL: [-0.8, 0, -0.3], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.carStrike = { ease: { ...E4, active: 'inQuad' }, lag: { weapon: 0.08 }, hits: [{ windup: hoist, strike: driven, follow: { ...driven, crouch: 0.4 } }] };
  const shoulder = { spin: [0, 0.6, 0], armR: [-2.2, 0, 0.9], elbowR: [-1.3, 0, 0] };
  const fore = { lean: 0.25, spin: [0, -0.5, 0], armR: [-1.3, 0, -0.4], elbowR: [-0.2, 0, 0] };
  const back = { lean: 0.25, spin: [0, 0.5, 0], armR: [-1.2, 0, 0.6], elbowR: [-0.2, 0, 0] };
  ATTACK_POSES.carTwo = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: shoulder, strike: fore }, { windup: fore, strike: back }] };
  const twist = { crouch: 0.2, spin: [0, -1.0, 0], armL: [-0.6, 0, -1.2], armR: [-0.6, 0, 1.2] };
  const turned = { ...twist, crouch: 0.25, spin: [0, 4.2, 0] };
  ATTACK_POSES.carRing = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' },
    hits: [{ windup: twist, strike: turned, follow: { ...turned, spin: [0, 2 * Math.PI, 0] } }] };
  const palmsBack = { crouch: 0.15, armL: [0.5, 0, -0.3], elbowL: [-1.5, 0, 0], spin: [0, 0.3, 0] };
  const shoved = { crouch: 0.1, lean: 0.35, armL: [-1.5, 0, 0.2], elbowL: [-0.1, 0, 0], spin: [0, -0.3, 0] };
  ATTACK_POSES.carPalm = { ease: E4, hits: [{ windup: palmsBack, strike: shoved, follow: { ...shoved, lean: 0.4 } }] };
  // pass 402: the Low Sweep, the mallet drawn back low at his right then swung round at the ankles; the Rapid Strikes,
  // Two Strikes and a third forehand
  const lowBack = { crouch: 0.35, spin: [0, 0.8, 0], armR: [-0.5, 0, 1.1], elbowR: [-0.4, 0, 0], armL: [-0.4, 0, -0.4] };
  const lowRound = { crouch: 0.45, lean: 0.35, spin: [0, -0.9, 0], armR: [-0.6, 0, -0.9], elbowR: [-0.1, 0, 0], armL: [-0.4, 0, -0.4] };
  ATTACK_POSES.carSweep = { ease: E4, lag: { weapon: 0.06 }, hits: [{ windup: lowBack, strike: lowRound, follow: { ...lowRound, crouch: 0.4 } }] };
  ATTACK_POSES.carRush = { ease: E4, lag: { weapon: 0.05 }, hits: [{ windup: shoulder, strike: fore }, { windup: fore, strike: back }, { windup: back, strike: { ...fore, lean: 0.35 } }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.2, staggerTime: 1.2, parriedTime: 1.8, noRepeat: 1 };
  const ECHO = { ...foe, id: 'hfEcho', model: 'hfEcho', name: 'Echo',
    description: 'A novice sworn to silence: he gives back the string you last landed on him. Deflect the second blow of his staff and his raised palm; roll his vault.',
    scale: 1.3, bulk: 1, radius: 0.6, bodyRadius: 0.95, front: 0.4, lean: 0.4, color: 0xc83c24, weapon: 'club', idle: 'sway',
    hp: 200, poise: 70, speed: 3.0, turnRate: 5, trackRate: 2.4, approach: 0.3, kite: 0, cooldown: [1.1, 1.7],
    moves: { approach: { style: 'stalk', speed: 0.6, burst: 1.8 } },
    // pass 402, Your Echo (sheet "Foes"): once your string on him ends, his next blow is that string given back, slowed
    // in mime first: a heavy (or any heavy in the string) comes back as a heavy, a dash attack as a lunge, lights by count
    mimic: { gap: 1.2, wait: 0.35, keep: 5, strings: [
      { from: ['dashLight', 'dashHeavy'], answer: 'echoLunge' },
      { from: ['heavy', 'finisher1', 'finisher2', 'finisher3', 'finisher4', 'jumpHeavy'], answer: 'echoHeavy' },
      { from: ['light', 'light2', 'light3', 'light4', 'jumpLight'], answer: ['echoOne', 'echoTwo', 'echoThree'] }] },
    attacks: [
      { id: 'echoOne', signal: 'blue', name: 'Echo', anim: 'sweep', pose: 'echoOne', when: 'mimic', chance: 30, tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.75, active: 0.12, follow: 0.18 }], recovery: 0.8, damage: 12, poise: 20, knock: 3, lunge: 1.2, range: 3.2, box: { w: 2.2, h: 1.4, d: 2.2, fwd: 1.4, y: 1.1 } },
      { id: 'echoTwo', signal: 'blue', name: 'Echo', anim: 'sweep', pose: 'echoPair', when: 'mimic', chance: 30, tracking: { rate: 2.6, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.75, active: 0.12, follow: 0.08 }, { startup: 0.35, active: 0.12, follow: 0.18 }],
        recovery: 0.8, damage: 12, poise: 20, knock: 3, lunge: 1.2, range: 3.2, box: { w: 2.2, h: 1.4, d: 2.2, fwd: 1.4, y: 1.1 } },
      { id: 'echoThree', signal: 'blue', name: 'Echo', anim: 'sweep', pose: 'echoThree', when: 'mimic', chance: 30, tracking: { rate: 2.6, commit: 0.7 }, markers: glint(2),
        hits: [{ startup: 0.75, active: 0.12, follow: 0.08 }, { startup: 0.35, active: 0.12, follow: 0.08 }, { startup: 0.4, active: 0.12, follow: 0.2 }],
        recovery: 0.9, damage: 12, poise: 20, knock: 3, lunge: 1.2, range: 3.2, box: { w: 2.0, h: 1.4, d: 2.6, fwd: 1.5, y: 1.1 } },
      { id: 'echoHeavy', signal: 'red', name: 'Echo', anim: 'overhead', pose: 'echoHeavy', when: 'mimic', chance: 30, rollOnly: true, tracking: { rate: 2.0, commit: 0.5 },
        hits: [{ startup: 1.0, active: 0.14, follow: 0.3, impact: { ring: 1.6, crack: 0.6, dust: 8, shake: 0.05 } }],
        recovery: 1.2, damage: 24, heavy: true, poise: 50, knock: 6, lunge: 1.0, range: 3.2, box: { w: 1.4, h: 2.0, d: 2.6, fwd: 1.5, y: 1.0 } },
      { id: 'echoLunge', signal: 'blue', name: 'Echo', anim: 'stab', pose: 'echoLunge', when: 'mimic', chance: 30, tracking: { rate: 2.4, commit: 0.6 }, markers: glint(0),
        hits: [{ startup: 0.75, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 30, knock: 5, lunge: 5.5, range: 6, box: { w: 1.2, h: 1.4, d: 2.8, fwd: 1.6, y: 1.1 } },
      { id: 'echoPair', signal: 'blue', name: 'Staff Pair', anim: 'sweep', pose: 'echoPair', tracking: { rate: 2.8, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.08 }, { startup: 0.4, active: 0.12, follow: 0.18 }],
        recovery: 0.8, damage: 12, poise: 20, knock: 3, lunge: 1.0, range: 2.8, box: { w: 2.2, h: 1.4, d: 2.2, fwd: 1.4, y: 1.1 } },
      { id: 'echoPalm', signal: 'blue', name: 'Hushing Palm', anim: 'shove', pose: 'echoPalm', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.5, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 8, poise: 40, knock: 13, lunge: 1.2, range: 2.2, box: { w: 1.4, h: 1.8, d: 1.6, fwd: 1.1, y: 1.2 } },
      { id: 'echoVault', signal: 'red', name: 'Staff Vault', anim: 'overhead', pose: 'echoVault', rollOnly: true, tracking: { rate: 2.2, commit: 0.45 }, minRange: 3.5, chance: 0.8,
        hits: [{ startup: 0.9, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 8, short: 1.2 }, impact: { ring: 1.6, crack: 0.6, dust: 8, shake: 0.05 } }],
        recovery: 1.3, damage: 20, heavy: true, poise: 45, knock: 6, lunge: 0, range: 8, box: { w: 2.4, h: 1.4, d: 2.4, fwd: 0.6, y: 0.6 } },
    ] };
  const TIMEKEEPER = { ...foe, id: 'hfTimekeeper', model: 'hfTimekeeper', name: 'Timekeeper',
    description: 'An old monk keeping time on his drum; the bells keep it with him. Strike between the beats; roll the Long Rest.',
    scale: 1.45, bulk: 1.1, radius: 0.62, bodyRadius: 0.95, front: 0.45, lean: 0.4, color: 0x2a2230, weapon: 'club', idle: 'still',
    hp: 300, poise: 120, speed: 1.9, turnRate: 3.6, trackRate: 1.8, approach: 0.5, kite: 0, cooldown: [1.2, 1.9],
    beat: { every: 0.8, quicken: 0.6, blows: 0.34, reach: 14, ring: 7, guard: 0.14 },
    guard: { arc: 1.2, damageMul: 0.2, knockMul: 0.2, lowerReach: 0.6, breakers: ['heavy', 'jumpHeavy'], bash: { after: 2, gap: 1.6, hold: 0.4 } },
    attacks: [
      { id: 'tkRoll', signal: 'blue', name: 'Drumroll', anim: 'chop', pose: 'tkRoll', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(4),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.05 }, { startup: 0.3, active: 0.1, follow: 0.05 }, { startup: 0.3, active: 0.1, follow: 0.05 }, { startup: 0.3, active: 0.1, follow: 0.05 }, { startup: 0.45, active: 0.12, follow: 0.2 }],
        recovery: 1.0, damage: 9, poise: 10, knock: 2, lunge: 0.6, range: 2.2, box: { w: 1.4, h: 1.4, d: 1.8, fwd: 1.2, y: 1.1 } },
      { id: 'tkAnswer', signal: 'blue', name: 'Answering Rap', anim: 'chop', pose: 'tkAnswer', when: 'braced', chance: 40, tracking: { rate: 2.8, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.18 }], recovery: 1.1, damage: 18, poise: 30, knock: 6, lunge: 1.0, range: 2.4, box: { w: 1.4, h: 1.6, d: 1.8, fwd: 1.2, y: 1.1 } },
      { id: 'tkRest', signal: 'red', name: 'The Long Rest', anim: 'overhead', pose: 'tkRest', rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.7,
        hits: [{ startup: 1.1, active: 0.14, follow: 0.35, impact: { ring: 1.8, crack: 0.8, dust: 10, shake: 0.06 } }],
        recovery: 1.3, damage: 32, heavy: true, poise: 55, knock: 7, lunge: 0.8, range: 2.6, box: { w: 1.8, h: 1.8, d: 2.4, fwd: 1.4, y: 0.9 } },
    ] };
  const DOG = { ...foe, id: 'hfDog', model: 'hfDog', name: 'Temple Dog',
    description: 'A bronze lion-dog; they hunt in pairs, circling. Watch the one that stops: deflect or roll its pounce; roll the bite; when both stop across you, roll forward or back.',
    scale: 1.45, bulk: 1, radius: 0.75, bodyRadius: 1.2, front: 0.6, lean: 0.55, color: 0x5ab08a, weapon: 'none', idle: 'still',
    hp: 170, poise: 60, speed: 4.4, turnRate: 6, trackRate: 2.6, approach: 0.2, kite: 0, cooldown: [1.1, 1.8],
    moves: { approach: { style: 'circle', speed: 1.3, flip: [1.4, 2.6] }, pack: { weight: 0.8 }, pounce: { min: 3.5, max: 8, chance: 0.6, rest: 2.5 } },
    attacks: [
      // pass 402, the Pincer (sheet "The Pair"): across the player from its mate, both stop dead and crouch (0.75 s), then
      // leap at once from opposite sides: roll forward or back, never sideways
      { id: 'dogPincer', signal: 'red', name: 'Pincer', anim: 'thrust', pose: 'dogPounce', when: 'pincer', pincer: 2.3, cue: { attack: 'dogPincer', delay: 0, chance: 1, near: 9 },
        rollOnly: true, noParry: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 1.8, chance: 0.7,
        hits: [{ startup: 0.75, active: 0.16, follow: 0.3, leap: { from: 0.45, max: 9, short: 1.7 } }], recovery: 1.3, damage: 16, poise: 40, knock: 6, lunge: 0, range: 8,
        box: { w: 1.2, h: 1.4, d: 2.0, fwd: 1.4, y: 0.8 } },
      { id: 'dogSnap', signal: 'blue', name: 'Snap', anim: 'thrust', pose: 'dogSnap', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.45, active: 0.12, follow: 0.14 }], recovery: 0.7, damage: 12, poise: 20, knock: 3, lunge: 1.6, range: 2.4, box: { w: 1.0, h: 1.2, d: 1.8, fwd: 1.7, y: 1.0 } },
      { id: 'dogPounce', signal: 'blue', name: 'Pounce', anim: 'thrust', pose: 'dogPounce', tracking: { rate: 2.4, commit: 0.5 }, markers: glint(0), minRange: 3.5, chance: 0.9,
        hits: [{ startup: 0.55, active: 0.16, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.7 } }], recovery: 1.2, damage: 18, poise: 40, knock: 6, lunge: 0, range: 9,
        box: { w: 1.4, h: 1.4, d: 2.0, fwd: 1.4, y: 0.8 } },
      { id: 'dogBite', signal: 'red', name: 'Pinning Bite', anim: 'thrust', pose: 'dogBite', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.6,
        hits: [{ startup: 0.6, active: 0.16, follow: 1.2, seize: { at: [0, 0.3, 1.5], lift: 0, time: 1.0, dps: 8, escape: 0.22, throw: 4 } }], recovery: 0.9,
        damage: 8, poise: 30, knock: 0, lunge: 1.4, range: 2.4, box: { w: 1.2, h: 1.2, d: 1.8, fwd: 1.4, y: 0.8 } },
    ] };
  const CARILLON = { ...foe, id: 'hfCarillon', model: 'hfCarillon', name: 'the Carillon', duel: true,
    description: 'A bell-ringer with five bells on his back, a move on each: a heavy blow from behind cuts the nearest bell off, and its move with it. Roll the strike that tolls the bell; jump his ring; deflect the rest.',
    scale: 1.5, bulk: 1.4, radius: 0.85, bodyRadius: 1.2, front: 0.5, lean: 0.5, color: 0xc83c24, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    hp: 600, poise: 180, speed: 2.2, turnRate: 3.0, trackRate: 1.6, approach: 0.6, kite: 0, cooldown: [1.3, 2.0],
    // pass 402, Five Bells (sheet "Miniboss"): a heavy from behind him cuts the bell nearest that side off his back (its rope
    // parts, it falls and rolls into the sea), and the move it rang is gone; each cut quickens him. The Bell Strike is his
    // mallet's own and stays. `side`: the bell's place across his back (+1 his left as the model is built).
    backBells: { arc: 1.75, faster: 0.15, breakers: ['heavy', 'jumpHeavy', 'dashHeavy', 'finisher1', 'finisher2', 'finisher3', 'finisher4'],
      bells: [{ slot: 'bellA', side: 0, attack: 'carRing' }, { slot: 'bellB', side: 0.55, attack: 'carTwo' }, { slot: 'bellC', side: -0.55, attack: 'carPalm' },
        { slot: 'bellD', side: 1, attack: 'carSweep' }, { slot: 'bellE', side: -1, attack: 'carRush' }] },
    attacks: [
      { id: 'carSweep', signal: 'blue', name: 'Low Sweep', anim: 'sweep', pose: 'carSweep', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.65, active: 0.16, follow: 0.2 }], recovery: 1.1, damage: 16, poise: 35, knock: 5, lunge: 0.8, range: 3.2, box: { w: 4.0, h: 0.9, d: 2.6, fwd: 1.2, y: 0.45 } },
      { id: 'carRush', signal: 'blue', name: 'Rapid Strikes', anim: 'sweep', pose: 'carRush', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(2), chance: 0.8,
        hits: [{ startup: 0.55, active: 0.12, follow: 0.06 }, { startup: 0.35, active: 0.12, follow: 0.06 }, { startup: 0.4, active: 0.12, follow: 0.2 }], recovery: 1.0, damage: 13, poise: 25, knock: 4, lunge: 1.0, range: 3.0,
        box: { w: 2.6, h: 1.8, d: 2.4, fwd: 1.5, y: 1.2 } },
      { id: 'carStrike', signal: 'red', name: 'Bell Strike', anim: 'overhead', pose: 'carStrike', rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.9,
        hits: [{ startup: 1.1, active: 0.14, follow: 0.35, bell: 'toll', impact: { ring: 2.2, crack: 1.2, dust: 14, shake: 0.08 } }],
        recovery: 1.4, damage: 30, heavy: true, poise: 60, knock: 7, lunge: 0.8, range: 3.0, box: { w: 1.8, h: 2.0, d: 2.8, fwd: 1.7, y: 0.9 } },
      { id: 'carTwo', signal: 'blue', name: 'Two Strikes', anim: 'sweep', pose: 'carTwo', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.55, active: 0.14, follow: 0.1 }, { startup: 0.45, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 16, poise: 30, knock: 5, lunge: 1.2, range: 3.0,
        box: { w: 2.6, h: 1.8, d: 2.4, fwd: 1.5, y: 1.2 } },
      { id: 'carRing', signal: 'red', name: 'Toll Ring', anim: 'sweep', pose: 'carRing', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.7,
        hits: [{ startup: 1.0, active: 0.22, follow: 0.2, box: { w: 6.0, h: 0.9, d: 6.0, fwd: 0, y: 0.45 }, impact: { ring: 3.0, crack: 0, dust: 8, shake: 0.05 } }], recovery: 1.3,
        damage: 22, poise: 45, knock: 7, lunge: 0, range: 3.0, box: { w: 6.0, h: 0.9, d: 6.0, fwd: 0, y: 0.45 } },
      { id: 'carPalm', signal: 'blue', name: 'Bronze Palm', anim: 'shove', pose: 'carPalm', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 0.9,
        hits: [{ startup: 0.6, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 16, poise: 40, knock: 12, lunge: 1.4, range: 2.6, box: { w: 1.8, h: 2.0, d: 1.8, fwd: 1.3, y: 1.2 } },
    ] };
  for (const d of [ECHO, TIMEKEEPER, DOG, CARILLON]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

