// Moved from js/data/mosshorn-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Mosshorn's own foes (pass 396; docs/islands/mosshorn/sheet.md "Foes", critique 367: "the kit is the most varied of the
// three. Keep it."): three kinds and the miniboss, four builds, each its own Blender figure (tools/blender/mh_*.py on
// tools/blender/hookrock_kit.py, packed in js/baked/mosshorn-foes.js), placed by js/levels/mosshorn-foes.js. All taken
// from the Hunger: they hunt, they hide, they learn.
//   Crew         the lost pirates hunting like the beast, holds its ground: hunched, a stag's skull mask under an antler
//                crown lit lime at the tips, a red coat in rags, a boathook in each fist held low like antlers. Learns
//                You: escape its Tine Sweep or its Fling and it has learned it (an attack's `learns`, pass 77): the next
//                one comes with a follow-up where you went. Deflects are never learned. Tine Sweep (low: jump or roll),
//                Fling (roll only), Snap (deflect).
//   Barrelback   the mover: a hermit crab in a rum cask, one great coral claw. Only moves sideways, fast
//                (`sidestep`), circling with its great claw toward you; stops dead to strike. Great Snap (deflect),
//                Claw Clamp (claw raised high: roll only), Burrow (into the mud, a ring of bubbles chasing you: leave it).
//   Capman       never takes a step (`still`), and stands as one cap among many until you come close (`hide`):
//                Root Burst (a glowing crack under you, 0.9 s: side-step), Cap Slam (the cap lifts and glows: roll out
//                of the ring), Spore Puff (the cap swells: side-step the cone).
//   the Yearling the miniboss on the wreck's deck: the Hunger's fattened calf on four legs, young antlers with pink
//                glow-caps. Snuffle and Snap (a sniff, then a bite: deflect), Tine Sweep (antlers low: jump), Ravening
//                (three bites walking in: deflect the third).
// Pace as Corvel's (corvel-officers.js): a quick wind-up 0.45-0.6 s, a heavy one 0.9-1.3 s, `noRepeat: 1`. Left for later
// passes (docs/story/mosshorn-progress.md): the Crew's crown tips lighting as it learns, the Barrelback's twice-deflected
// flip and its cask roll down a slope, the Spore Puff's blur, the Yearling eating the deck's lights to heal.
{
  const flat = (tex, tint, decay = 0) => ({ tex, tint, decay });
  const parts = (prefix, bonesOf, weaponBones = ['weapon']) => Object.entries(bonesOf).flatMap(([bone, list]) =>
    list.map(s => ({ use: 'baked', mesh: `${prefix}${bone}__${s}`, bone, slot: s, tile: 0.42, ...(weaponBones.includes(bone) ? { weapon: true } : {}) })));
  const nobody = { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null };
  const anim = { attackMul: 1, idle: { breathRate: 1.2, breath: 0.025, headDrift: 0.08, sway: 0.03, twitch: 0.1 },
    walk: { twist: 0.15, roll: 0.05, headNod: 0.06, elbow: 0.3, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } };
  // A cool teal rim off the hole's glow-caps, so each outline parts from the night (Hook Rock's lesson, pass 383)
  // (pass 404) `front` 0.45: the level's light from the player's side (atmosphere.front) finds them at night
  const CAPLIGHT = { rim: 1.5, rimColor: 0x9ff0e8, front: 0.45 };
  const soft = { chest: 0.25, neck: 0.1, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.12, legR: 0.12, kneeL: 0.1, kneeR: 0.1 };
  const BONE = { tex: 'abbeyLinen', tint: 0xeee4c8, decay: 0.15, rim: 0.4, lift: 0.25 };

  // ---- the figures (postures as tools/blender/mh_*.py POST) ---------------------------------------------------------
  MODEL_DEFS.mhCrew = {
    ...CAPLIGHT, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.25, torsoW: 0.18, torsoD: 0.14, armR: 0.05, legR: 0.07, headR: 0.12, handR: 0.05, footLen: 0.28 },
    limbs: { armL: { len: 1.2 }, armR: { len: 1.2 } },
    posture: { chest: [0.5, 0, 0], neck: [0.1, 0, 0], head: [-0.55, 0, 0], armL: [-0.75, 0, -0.25], armR: [-0.75, 0, 0.25], elbowL: [-0.55, 0, 0], elbowR: [-0.55, 0, 0],
      legL: [-0.25, 0, 0.05], legR: [-0.25, 0, -0.05], kneeL: [0.45, 0, 0], kneeR: [0.45, 0, 0] },
    materials: { bone: BONE, tip: { glow: 0xb8ff40 }, dark: flat('ashSoot', 0x0c0a08, 0.1), coat: { tex: 'rottenCloth', tint: 0xc8402c, decay: 0.2, lift: 0.3 },
      lining: flat('crackedLeather', 0x5a2018, 0.2), skin: { tex: 'rotSkin', tint: 0x9a9488, decay: 0.2 }, trousers: flat('ashSoot', 0x2a2622, 0.2),
      wood: flat('paviseWood', 0x9a6a3a, 0.15), iron: { tex: 'ashSoot', tint: 0x5a606a, decay: 0.1, steel: true, rim: 0.4 }, moss: flat('margitFur', 0x6a9a40, 0.1) },
    body: nobody,
    parts: parts('mhcrew:', { head: ['bone', 'dark', 'moss', 'tip'], neck: ['skin'], chest: ['coat', 'iron'], spin: ['coat', 'lining'], armL: ['coat'], armR: ['coat'],
      elbowL: ['coat', 'skin', 'wood', 'iron'], elbowR: ['coat', 'skin'], legL: ['trousers'], legR: ['trousers'], kneeL: ['skin'], kneeR: ['skin'], weapon: ['wood', 'iron'] }),
    softJoints: soft, skirt: { from: 0.95, to: 0.3, take: 0.85, width: 0.12 }, weapon: null, eyes: null, edgeTell: { slot: 'iron', size: 0.5, along: 0.95 }, anim,
  };
  MODEL_DEFS.mhBarrelback = {
    ...CAPLIGHT, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.5, torsoW: 0.5, torsoD: 0.55, armR: 0.09, legR: 0.06, headR: 0.12, handR: 0.1, footLen: 0.2 },
    limbs: { armL: { len: 1.3 }, armR: { len: 1.3 } },
    posture: { armR: [-0.55, 0, 0.35], elbowR: [-0.9, 0, 0], armL: [-0.7, 0, -0.25], elbowL: [-1.2, 0, 0] },
    materials: { wood: { tex: 'paviseWood', tint: 0xa8743c, decay: 0.15, lift: 0.2 }, hoop: { tex: 'ashSoot', tint: 0x4a4e58, decay: 0.1, steel: true, rim: 0.5 },
      barnacle: { glow: 0xff70c0 }, shell: { tex: 'margitFur', tint: 0xd8683a, decay: 0.1, value: 1.2 }, coral: { tex: 'rotSkin', tint: 0xff6a58, decay: 0.05, lift: 0.35, rim: 0.6 },
      belly: flat('abbeyLinen', 0xe8c8a0, 0.1), eye: flat('ashSoot', 0x080808), tip: flat('ashSoot', 0x2a1410, 0.1) },
    body: nobody,
    parts: parts('mhbarrel:', { chest: ['wood', 'hoop', 'barnacle', 'shell', 'belly'], spin: ['belly'], head: ['shell', 'eye'], armL: ['shell'], armR: ['shell'],
      elbowL: ['shell', 'coral', 'tip'], elbowR: ['shell'], legL: ['shell'], legR: ['shell'], kneeL: ['shell'], kneeR: ['shell'], weapon: ['coral', 'tip'] }),
    softJoints: { armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, head: 0.15 }, weapon: null, eyes: null, edgeTell: { slot: 'coral', size: 0.8, along: 0.9 },
    anim: { ...anim, walk: { ...anim.walk, twist: 0.05, roll: 0.02 } },
  };
  MODEL_DEFS.mhCapman = {
    ...CAPLIGHT, faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.27, torsoW: 0.3, torsoD: 0.3, armR: 0.08, legR: 0.1, headR: 0.3, handR: 0.07, footLen: 0.3 },
    limbs: { armL: { len: 1.35 }, armR: { len: 1.35 } },
    posture: { armL: [-0.35, 0, 0.55], armR: [-0.35, 0, -0.55], elbowL: [-0.5, 0, 0], elbowR: [-0.5, 0, 0] },
    materials: { stem: { tex: 'abbeyLinen', tint: 0xe8e2cc, decay: 0.2 }, gill: flat('abbeyLinen', 0x7a90a0, 0.15), cap: { tex: 'rotSkin', tint: 0x2a6a80, decay: 0.15, rim: 0.6 },
      spot: { glow: 0x6ae8e0 }, slit: { glow: 0x8af8f0 }, root: flat('crackedLeather', 0x6a4a30, 0.2), moss: flat('margitFur', 0x6a9a40, 0.1) },
    body: nobody,
    parts: parts('mhcap:', { spin: ['stem'], chest: ['stem', 'gill', 'slit'], head: ['cap', 'gill', 'spot'], armL: ['root'], armR: ['root'], elbowL: ['root'], elbowR: ['root'],
      kneeL: ['root', 'moss'], kneeR: ['root', 'moss'] }, []),
    softJoints: { armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1 }, weapon: null, eyes: null,
    anim: { ...anim, idle: { ...anim.idle, sway: 0.015, headDrift: 0.03 }, walk: { ...anim.walk, twist: 0, roll: 0 } },
  };
  MODEL_DEFS.mhYearling = {
    ...CAPLIGHT, faction: 'ashen', budget: 'boss', fit: 1.0, gait: 'four',   // a miniboss: a boss's budget (models.js triBudget)
    proportions: { shoulderX: 0.21, torsoW: 0.3, torsoD: 0.36, armR: 0.08, legR: 0.09, headR: 0.18, handR: 0.08, footLen: 0.25 },
    limbs: { armL: { len: 1.72 }, armR: { len: 1.72 } },
    posture: { chest: [1.38, 0, 0], neck: [-0.55, 0, 0], head: [-0.75, 0, 0], armL: [-1.36, 0, 0], armR: [-1.36, 0, 0], elbowL: [0.12, 0, 0], elbowR: [0.12, 0, 0] },
    materials: { fur: { tex: 'margitFur', tint: 0xc0683a, decay: 0.15, rim: 0.4, value: 1.4 }, ruff: { tex: 'margitFur', tint: 0x6aa040, decay: 0.1, rim: 0.4 },   // the Hunger's rust hide; a moss mane
      belly: { tex: 'margitFur', tint: 0xe8c8a0, decay: 0.15, value: 1.2 }, horn: BONE, glow: { glow: 0xff70c0 }, eye: { glow: 0xffd828 },
      dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0 }, teeth: flat('abbeyLinen', 0xf0e8d0), nose: flat('ashSoot', 0x101010) },
    body: nobody,
    parts: parts('mhyear:', { chest: ['fur', 'ruff', 'belly'], spin: ['fur'], neck: ['fur', 'ruff'], head: ['fur', 'eye', 'dark', 'teeth', 'nose', 'belly', 'horn', 'glow'],
      armL: ['fur'], armR: ['fur'], elbowL: ['fur', 'dark'], elbowR: ['fur', 'dark'], legL: ['fur'], legR: ['fur'], kneeL: ['fur'], kneeR: ['fur'] }, []),
    softJoints: { neck: 0.12, armL: 0.12, armR: 0.12, legL: 0.12, legR: 0.12 }, weapon: null, eyes: null, anim,
  };

  // ---- their wind-ups and blows (added to each figure's posture) -----------------------------------------------------
  const E4 = { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' };
  // The Crew: Tine Sweep, crouched with both hooks drawn back low (the tell), then swept through at your knees
  const lowBack = { crouch: 0.35, lean: 0.1, spin: [0, -0.7, 0], armL: [0.2, 0, -0.5], armR: [0.3, 0, 0.6], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
  const swept = { crouch: 0.4, lean: 0.25, spin: [0, 0.8, 0], armL: [-0.9, 0, 0.6], armR: [-0.8, 0, -0.4], elbowL: [-0.1, 0, 0], elbowR: [-0.1, 0, 0] };
  const sweptHigh = { crouch: 0.0, lean: -0.05, spin: [0, -0.7, 0], armL: [-2.2, 0, -0.3], armR: [-2.3, 0, 0.4], elbowL: [-0.3, 0, 0], elbowR: [-0.3, 0, 0] };
  ATTACK_POSES.crewSweep = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.08 }, hits: [{ windup: lowBack, strike: swept }] };
  ATTACK_POSES.crewSweepKnown = { ease: { ...E4, active: 'linear' }, lag: { weapon: 0.08 }, hits: [{ windup: lowBack, strike: swept }, { windup: swept, strike: sweptHigh }] };
  // Fling: both hooks pulled back past the hips (the tell), then thrust under your arms and heaved over its shoulder
  const pulled = { crouch: 0.25, lean: -0.1, armL: [0.7, 0, -0.2], armR: [0.7, 0, 0.2], elbowL: [-0.9, 0, 0], elbowR: [-0.9, 0, 0] };
  const hooked = { crouch: 0.15, lean: 0.35, armL: [-1.4, 0, 0.15], armR: [-1.4, 0, -0.15], elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0] };
  ATTACK_POSES.crewFling = { ease: E4, hits: [{ windup: pulled, strike: hooked, follow: { ...hooked, lean: -0.2, armL: [-2.6, 0, 0], armR: [-2.6, 0, 0] } }] };
  ATTACK_POSES.crewFlingKnown = { ease: E4, hits: [{ windup: { ...pulled, spin: [0, 0.5, 0] }, strike: { ...hooked, spin: [0, -0.5, 0] } }, { windup: pulled, strike: hooked, follow: { ...hooked, lean: -0.2, armL: [-2.6, 0, 0], armR: [-2.6, 0, 0] } }] };
  // Snap: the hooks opened wide like jaws, then closed on you
  const jaws = { crouch: 0.1, lean: 0.05, armL: [-1.1, 0, -0.9], armR: [-1.1, 0, 0.9], elbowL: [-0.2, 0, 0], elbowR: [-0.2, 0, 0], head: [-0.2, 0, 0] };
  const shut = { crouch: 0.15, lean: 0.3, armL: [-1.3, 0, 0.35], armR: [-1.3, 0, -0.35], elbowL: [-0.1, 0, 0], elbowR: [-0.1, 0, 0] };
  ATTACK_POSES.crewSnap = { ease: E4, hits: [{ windup: jaws, strike: shut }] };
  // The Barrelback: Great Snap, the great claw swung out wide and opened (the tell), then across; Claw Clamp, raised high
  // over the cask, then down and closed; Burrow, the cask tipped down into the mud
  const clawOut = { spin: [0, -0.6, 0], armR: [-0.6, 0, 1.0], elbowR: [-0.4, 0, 0], weapon: [0, 0.4, 0] };
  const clawAcross = { spin: [0, 0.6, 0], armR: [-1.3, 0, -0.5], elbowR: [-0.2, 0, 0], weapon: [0, -0.3, 0] };
  ATTACK_POSES.barrelSnap = { ease: E4, hits: [{ windup: clawOut, strike: clawAcross }] };
  const clawHigh = { lean: -0.15, armR: [-2.7, 0, 0.3], elbowR: [-0.6, 0, 0], armL: [-1.5, 0, -0.3] };
  const clawDown = { lean: 0.3, crouch: 0.15, armR: [-1.1, 0, 0.0], elbowR: [-0.1, 0, 0], armL: [-1.0, 0, 0] };
  ATTACK_POSES.barrelClamp = { ease: E4, hits: [{ windup: clawHigh, strike: clawDown, follow: { ...clawDown, spin: [0, 0.3, 0] } }] };
  const dug = { crouch: 0.5, lean: 0.4, armR: [-0.3, 0, 0.6], armL: [-0.3, 0, -0.6] };
  const burst = { crouch: 0.0, lean: -0.2, armR: [-2.4, 0, 0.6], elbowR: [-0.3, 0, 0], armL: [-2.2, 0, -0.6] };
  ATTACK_POSES.barrelBurrow = { ease: { ...E4, active: 'outBack' }, hits: [{ windup: dug, strike: burst }] };
  // The Capman: Root Burst, its root arms driven down into the floor; Cap Slam, the cap lifted high and brought down;
  // Spore Puff, the cap swelling back, then thrown forward
  const rootsDown = { crouch: 0.1, armL: [-0.6, 0, 0.2], armR: [-0.6, 0, -0.2], elbowL: [-0.1, 0, 0], elbowR: [-0.1, 0, 0] };
  const rootsIn = { crouch: 0.15, lean: 0.1, armL: [-0.2, 0, -0.1], armR: [-0.2, 0, 0.1], elbowL: [0, 0, 0], elbowR: [0, 0, 0] };
  ATTACK_POSES.capRoots = { ease: E4, hits: [{ windup: rootsDown, strike: rootsIn }] };
  const capUp = { lean: -0.12, neck: [-0.2, 0, 0], head: [-0.25, 0, 0], armL: [-2.4, 0, 0.3], armR: [-2.4, 0, -0.3] };
  const capDown = { crouch: 0.25, lean: 0.15, neck: [0.2, 0, 0], head: [0.25, 0, 0], armL: [-0.4, 0, 0.6], armR: [-0.4, 0, -0.6] };
  ATTACK_POSES.capSlam = { ease: { ...E4, active: 'inQuad' }, hits: [{ windup: capUp, strike: capDown }] };
  const swell = { lean: -0.2, head: [-0.35, 0, 0], armL: [0.3, 0, 0.8], armR: [0.3, 0, -0.8] };
  const puffed = { lean: 0.25, head: [0.35, 0, 0], armL: [-0.9, 0, 0.5], armR: [-0.9, 0, -0.5] };
  ATTACK_POSES.capPuff = { ease: E4, hits: [{ windup: swell, strike: puffed }] };
  // The Yearling (on its four-legged stance, as the Hound): Snuffle and Snap, the head down sniffing then flung up into a
  // bite; Tine Sweep, the antlers laid low and swung; Ravening, three bites walking in
  const sniff = { crouch: 0.2, neck: [0.5, 0, 0], head: [0.35, 0, 0], lean: 0.05 };
  const bit = { crouch: 0.05, neck: [-0.2, 0, 0], head: [-0.1, 0, 0], lean: 0.25 };
  ATTACK_POSES.yearSnap = { ease: E4, hits: [{ windup: sniff, strike: bit }] };
  const tinesLow = { crouch: 0.3, neck: [0.55, 0, 0], head: [0.5, 0, 0], spin: [0, -0.5, 0] };
  const tinesSwung = { crouch: 0.25, neck: [0.5, 0, 0], head: [0.45, 0, 0], spin: [0, 0.7, 0] };
  ATTACK_POSES.yearSweep = { ease: { ...E4, active: 'linear' }, hits: [{ windup: tinesLow, strike: tinesSwung }] };
  const reared = { crouch: 0.15, neck: [-0.35, 0, 0], head: [-0.25, 0, 0], lean: -0.1 };
  const snapped = { crouch: 0.1, neck: [0.4, 0, 0], head: [0.3, 0, 0], lean: 0.2 };
  ATTACK_POSES.yearRavening = { ease: E4, hits: [{ windup: reared, strike: snapped }, { windup: reared, strike: snapped }, { windup: { ...reared, neck: [-0.45, 0, 0] }, strike: { ...snapped, lean: 0.3 } }] };

  // ---- the foes ---------------------------------------------------------------------------------------------------
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.2, staggerTime: 1.2, parriedTime: 1.8, noRepeat: 1 };
  const SWEEP_BOX = { w: 4.2, h: 0.8, d: 3.0, fwd: 1.2, y: 0.35 };
  const FLING = { startup: 0.6, active: 0.16, follow: 1.5, seize: { at: [0, 1.6, 1.2], lift: 0.3, time: 1.2, dps: 6, escape: 0.22, throw: 9 } };
  const CREW = { ...foe, id: 'mhCrew', model: 'mhCrew', name: 'Antlered Crew',
    description: 'A lost pirate hunting like the beast. What you escape it learns: change how you escape, or deflect.',
    scale: 1.3, bulk: 1, radius: 0.6, bodyRadius: 0.85, front: 0.45, lean: 0.45, color: 0xc8402c, weapon: 'spear', idle: 'guard',
    hp: 200, poise: 80, speed: 2.8, turnRate: 4.5, trackRate: 2.2, approach: 0.4, kite: 0, cooldown: [1.2, 1.8],
    // it stalks in like the beast, then lunges; two take opposite sides of you
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.5 }, pack: { weight: 0.5 } },
    attacks: [
      { id: 'crewSweep', signal: 'red', name: 'Tine Sweep', anim: 'sweep', pose: 'crewSweep', noParry: true, learns: 'crewSweepKnown', tracking: { rate: 2.0, commit: 0.55 },
        hits: [{ startup: 0.9, active: 0.2, follow: 0.18 }], recovery: 1.1, damage: 18, poise: 35, knock: 5, lunge: 0.6, range: 3.0, box: SWEEP_BOX },
      // learned: the sweep, then its hooks swept back high through where your jump or roll took you
      { id: 'crewSweepKnown', signal: 'red', name: 'Tine Sweep, learned', anim: 'sweep', pose: 'crewSweepKnown', noParry: true, learned: true, tracking: { rate: 2.4, commit: 0.6 },
        hits: [{ startup: 0.9, active: 0.2, follow: 0.1 }, { startup: 0.45, active: 0.16, follow: 0.2, box: { w: 4.0, h: 1.4, d: 3.4, fwd: 1.6, y: 1.5 } }],
        recovery: 1.2, damage: 18, poise: 35, knock: 5, lunge: 1.2, range: 3.0, box: SWEEP_BOX },
      { id: 'crewFling', signal: 'red', name: 'Fling', anim: 'shove', pose: 'crewFling', noParry: true, rollOnly: true, learns: 'crewFlingKnown', tracking: { rate: 2.2, commit: 0.6 }, chance: 0.7,
        hits: [FLING], recovery: 0.9, damage: 8, poise: 40, knock: 0, lunge: 1.4, range: 2.6, box: { w: 1.8, h: 1.8, d: 1.8, fwd: 1.3, y: 1.1 } },
      // learned: a feint hook to the side you rolled to, then the fling, closer
      { id: 'crewFlingKnown', signal: 'red', name: 'Fling, learned', anim: 'shove', pose: 'crewFlingKnown', noParry: true, rollOnly: true, learned: true, tracking: { rate: 3.0, commit: 0.7 },
        hits: [{ startup: 0.5, active: 0.12, follow: 0.1, damage: 10 }, FLING], recovery: 1.0, damage: 8, poise: 40, knock: 0, lunge: 2.2, range: 2.8, box: { w: 2.2, h: 1.8, d: 2.0, fwd: 1.3, y: 1.1 } },
      { id: 'crewSnap', signal: 'blue', name: 'Snap', anim: 'thrust', pose: 'crewSnap', tracking: { rate: 3, commit: 0.7 }, markers: glint(0), chance: 1.1,
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.8, damage: 14, poise: 25, knock: 3, lunge: 1.2, range: 2.4, box: { w: 1.4, h: 1.4, d: 1.8, fwd: 1.4, y: 1.1 } },
    ] };
  const RISE = { w: 1, h: 1.0, d: 1, fwd: 0, y: 0.5, ring: { from: 0, to: 1.6, width: 2.4, time: 0.15 } };
  const BARRELBACK = { ...foe, id: 'mhBarrelback', model: 'mhBarrelback', name: 'Barrelback',
    description: 'A hermit crab in a rum cask that only moves sideways. Keep to its small claw; deflect the great one; leave the bubbles.',
    // (pass 400) reel: its claw swings 0.85-0.95 m past its body as it reels from a parry (glitch-sweep --zone=mh-fen-pools: 3-9 pressed)
    scale: 1.3, bulk: 1.2, radius: 1.0, bodyRadius: 1.5, front: 0.5, lean: 0.4, reel: 1.0, color: 0xd8683a, weapon: 'club', idle: 'still', flinchTime: 0,
    hp: 260, poise: 120, speed: 3.2, turnRate: 2.4, trackRate: 1.8, approach: 0.4, kite: 0, cooldown: [1.2, 1.9],
    // sideways only, fast, circling with its great claw toward you; it stops dead and squares up to strike
    moves: { approach: { style: 'sidestep', speed: 6 } },
    attacks: [
      { id: 'barrelSnap', signal: 'blue', name: 'Great Snap', anim: 'sweep', pose: 'barrelSnap', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.14, follow: 0.18 }], recovery: 0.9, damage: 18, poise: 40, knock: 5, lunge: 0.8, range: 2.8, box: { w: 2.6, h: 1.4, d: 2.2, fwd: 1.4, y: 1.0 } },
      { id: 'barrelClamp', signal: 'red', name: 'Claw Clamp', anim: 'overhead', pose: 'barrelClamp', noParry: true, rollOnly: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.7,
        hits: [{ startup: 1.2, active: 0.16, follow: 1.4, seize: { at: [-0.8, 1.2, 1.4], lift: 0.3, time: 1.2, dps: 10, escape: 0.22, throw: 6 } }], recovery: 1.0,
        damage: 8, poise: 40, knock: 0, lunge: 1.0, range: 2.8, box: { w: 1.8, h: 1.8, d: 1.8, fwd: 1.4, y: 1.0 } },
      { id: 'barrelBurrow', signal: 'red', name: 'Burrow', anim: 'stomp', pose: 'barrelBurrow', noParry: true, tracking: { rate: 2.0, commit: 0.3 }, minRange: 4, chance: 0.6,
        hits: [{ startup: 1.6, active: 0.2, follow: 0.3, burrow: { from: 0.15, lock: 0.6, speed: 8, turn: 2.4 }, impact: { ring: 2.4, crack: 1.4, dust: 18, shake: 0.08 } }],
        recovery: 1.4, damage: 20, heavy: true, poise: 50, knock: 7, lunge: 0, range: 14, box: RISE },
    ] };
  const CAPMAN = { ...foe, id: 'mhCapman', model: 'mhCapman', name: 'Capman',
    description: 'A glow-cap that never takes a step. Side-step the glowing crack; roll out of its slam; hit its stem, not its cap.',
    // (pass 400) reel: its cap tips out over the player as it reels from a parry (glitch-sweep --zone=mh-grotto: 6 pressed)
    scale: 1.35, bulk: 1.3, radius: 0.9, bodyRadius: 1.4, front: 0.2, reel: 0.5, color: 0x2a6a80, weapon: 'none', idle: 'still', flinchTime: 0, staggerTime: 1.4,
    hp: 230, poise: 140, speed: 2.0, turnRate: 2.2, trackRate: 1.6, approach: 0.5, kite: 0, cooldown: [1.3, 2.0],
    // rooted: never a step; one cap among many until you come within 5 m or strike it
    moves: { approach: { style: 'still' }, hide: { as: 'still', near: 5 } },
    attacks: [
      { id: 'capRoots', signal: 'red', name: 'Root Burst', anim: 'stomp', pose: 'capRoots', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 1.2,
        hits: [{ startup: 0.95, active: 0.18, follow: 0.25, bolt: { lock: 0.5, look: 'root' } }], recovery: 1.0, damage: 16, poise: 35, knock: 6, lunge: 0, range: 8,
        box: { w: 1.6, h: 1.8, d: 1.6, fwd: 0, y: 0.9 } },
      { id: 'capSlam', signal: 'red', name: 'Cap Slam', anim: 'overhead', pose: 'capSlam', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 1.1,
        hits: [{ startup: 1.1, active: 0.16, follow: 0.3, impact: { ring: 3.2, crack: 1.4, dust: 18, shake: 0.08 } }], recovery: 1.3,
        damage: 22, heavy: true, poise: 50, knock: 7, lunge: 0, range: 3.0, box: { w: 5.2, h: 1.2, d: 5.2, fwd: 0, y: 0.6 } },
      { id: 'capPuff', signal: 'red', name: 'Spore Puff', anim: 'shove', pose: 'capPuff', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.3, follow: 0.2 }], recovery: 1.1, damage: 12, poise: 20, knock: 3, lunge: 0, range: 4.5, box: { w: 2.4, h: 2.0, d: 3.6, fwd: 2.4, y: 1.2 } },
    ] };
  const YEARLING = { ...foe, id: 'mhYearling', model: 'mhYearling', name: 'the Yearling', duel: true,
    description: 'The Hunger\'s fattened calf. Deflect the bite after the sniff; jump its low antlers; deflect the third bite of its rush.',
    scale: 1.5, bulk: 1.4, radius: 0.9, bodyRadius: 1.35, front: 0.6, lean: 0.6, color: 0xc0683a, weapon: 'none', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    hp: 780, poise: 180, speed: 3.4, turnRate: 3.4, trackRate: 1.8, approach: 0.4, kite: 0, cooldown: [1.2, 1.8],
    // it circles its parent's way, sniffing, then rushes in
    moves: { approach: { style: 'stalk', speed: 0.6, burst: 1.7 } },
    attacks: [
      { id: 'yearSnap', signal: 'blue', name: 'Snuffle and Snap', anim: 'thrust', pose: 'yearSnap', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.9, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 20, poise: 40, knock: 4, lunge: 1.6, range: 3.0, box: { w: 1.6, h: 1.4, d: 2.0, fwd: 1.9, y: 1.1 } },
      { id: 'yearSweep', signal: 'red', name: 'Tine Sweep', anim: 'sweep', pose: 'yearSweep', noParry: true, tracking: { rate: 1.8, commit: 0.55 }, chance: 0.9,
        hits: [{ startup: 1.0, active: 0.22, follow: 0.2 }], recovery: 1.2, damage: 22, poise: 45, knock: 6, lunge: 0.4, range: 3.4, box: { w: 5.0, h: 0.8, d: 3.6, fwd: 1.4, y: 0.4 } },
      { id: 'yearRavening', signal: 'blue', name: 'Ravening', anim: 'thrust', pose: 'yearRavening', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(2), minRange: 2.5, chance: 0.8,
        hits: [{ startup: 0.6, active: 0.12, follow: 0.05, damage: 12 }, { startup: 0.43, active: 0.12, follow: 0.05, damage: 12 }, { startup: 0.43, active: 0.14, follow: 0.24 }],
        recovery: 1.1, damage: 18, poise: 40, knock: 5, lunge: 1.4, range: 5, box: { w: 1.6, h: 1.4, d: 2.0, fwd: 1.9, y: 1.1 } },
    ] };
  for (const d of [CREW, BARRELBACK, CAPMAN, YEARLING]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

