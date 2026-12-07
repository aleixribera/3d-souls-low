// Moved from js/data/models-enemies.js by tools/migrate/to-modules.mjs.
import { MODEL_DEFS } from './models.js';
import { late } from '../late.js';
// Phase 5: models for the remaining normal enemies (the format is explained in js/data/models.js).
// A model that has an `extends` entry starts from another one: anything listed replaces the parent's entry,
// while `proportions` and `anim` merge key by key.
// Factions (Phase 0 audit):
//   HOLLOWED    hoods, rags, rope and leather, amber eyes     (Hollow Soldier, Rogue)
//   IRONBOUND   plate and mail, faded slate tabard with an ochre stripe, pale blue eyes   (the Undead Knight)
//   ASHEN HOST  soot mail, peaked hoods, scorched cloth, one red sash, ember eyes          (the Executioner)
const HOLLOWED_CLOTH = { tex: 'rottenCloth', decay: 0.8, double: true };

MODEL_DEFS.rogue = {   // (v5.5; v7.25.0 built in Blender, after the reference art) a deep charcoal hood and black mask, layered belted leather over blue-black
  // scale, blackened steel greaves, a broad iron scimitar and a dagger in the off hand
  extends: 'hollowBase', fit: 1.08,
  proportions: { torsoW: 0.17, torsoD: 0.11, armR: 0.045, legR: 0.065, headR: 0.112, handR: 0.045, footLen: 0.26 },
  limbs: { armL: { len: 1.08, thick: 0.95 } },
  posture: { chest: [0.4, 0, 0.06], neck: [0.3, 0, -0.08], head: [0.12, 0, 0.1], elbowL: [-0.4, 0, 0], elbowR: [-0.5, 0, 0] },
  materials: {
    skin: { tex: 'paleSkin', tint: 0x8a8274, decay: 0.55 },
    scales: { tex: 'rogueScales', decay: 0.4 },
    leather: { tex: 'rogueLeather', decay: 0.6 },
    hood: { tex: 'rogueHood', decay: 0.55, double: true },
    mask: { tex: 'rogueHood', tint: 0x2a2a2a, decay: 0.4, double: true },
    steel: { tex: 'rogueSteel', decay: 0.5 },
    strap: { tex: 'rogueLeather', tint: 0x8a7a66, decay: 0.6 },
    blade: { tex: 'dentedSteel', tint: 0xb8b8b4, decay: 0.3, steel: true },   // (pass 162) banded as steel with a glint in cel
    eye: { glow: 0x8a5a28 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: { loinF: { parent: 'spin', at: [0.02, -0.02, 0.12] }, loinB: { parent: 'spin', at: [-0.03, -0.02, -0.12] }, hoodTail: { parent: 'neck', at: [0, 0.04, -0.1] } },
  // v7.25.0: built in Blender (tools/blender/rogue.py), one piece per bone; the kit still builds the dagger and the scimitar
  parts: [
    ...Object.entries({
      head: ['mask', 'hood'], hoodTail: ['hood'], neck: ['mask'], chest: ['scales', 'leather', 'strap', 'steel'], spin: ['scales', 'leather', 'strap'],
      loinF: ['leather'], loinB: ['leather'], armL: ['scales'], armR: ['scales', 'leather'], elbowL: ['scales', 'strap', 'leather', 'steel'],
      elbowR: ['scales', 'strap', 'leather'], legL: ['scales', 'leather'], legR: ['scales', 'leather'], kneeL: ['steel', 'leather'], kneeR: ['steel', 'leather'],
    }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `rogue:${bone}__${s}`, bone, slot: s, tile: 0.42 }))),
    { use: 'dagger', slot: 'blade', guardSlot: 'steel', bone: 'elbowL' },
  ],
  weapon: { use: 'scimitar', slots: { blade: 'blade', grip: 'leather', guard: 'steel' } },
  edgeTell: { slot: 'blade', size: 0.4, along: 0.75 },   // (pass 162) the wind-up glows on the edge, not over the body
  eyes: { color: 0x8a5a28, size: 0.01, spread: 0.044, at: [0, 0.095, 0.1] },   // a dim glint in the mask's slit
  anim: {
    idle: { breathRate: 2.2, breath: 0.03, headDrift: 0.14, sway: 0.03, twitch: 1.0 }, walk: { twist: 0.26, roll: 0.09, headNod: 0.09, elbow: 0.7, drag: 0.2 },
    cloth: [{ bone: 'loinF', gain: 0.14, k: 60, damp: 5, flutter: 0.04 }, { bone: 'loinB', gain: 0.18, k: 50, damp: 4.5, flutter: 0.05 },
            { bone: 'hoodTail', gain: 0.2, k: 40, damp: 3.5, flutter: 0.06 }],
  },
};

// ---- Ironbound: the fallen garrison ---------------------------------------------------------------------------------
const IRONBOUND_MATS = {
  skin: { tex: 'paleSkin', tint: 0x7a7468, decay: 0.8 },
  plate: { tex: 'dentedSteel', tint: 0x7a7e86, decay: 0.65 },
  rust: { tex: 'rustedIron', tint: 0x8a7a6a, decay: 0.75 },
  mail: { tex: 'dentedSteel', tint: 0x5a5e66, decay: 0.85 },
  cloth: { tex: 'rottenCloth', tint: 0x6a6a62, decay: 0.75, double: true },
  tabard: { tex: 'rottenCloth', tint: 0x5a6a78, decay: 0.7, double: true },
  stripe: { tex: 'rottenCloth', tint: 0xa07a3a, decay: 0.6, double: true },
  leather: { tex: 'crackedLeather', tint: 0x5e6860, decay: 0.7 },
  blade: { tex: 'dentedSteel', tint: 0x8a8e94, decay: 0.6 },
  eye: { glow: 0x9ab8ff },
};
const IRONBOUND_ANIM = {
  idle: { breathRate: 1.1, breath: 0.012, headDrift: 0.03, sway: 0.01, twitch: 0 }, walk: { twist: 0.08, roll: 0.03, headNod: 0.03, elbow: 0.25, drag: 0 },
  flinch: { head: 0.5, chest: 0.5, arms: 0.5 }, death: { buckle: 1, slump: 0.7 },
  cloth: [{ bone: 'loinF', gain: 0.1, k: 70, damp: 6, flutter: 0.03 }, { bone: 'loinB', gain: 0.14, k: 60, damp: 5.5, flutter: 0.04 }],
};
const IRONBOUND_BODY = { torso: 'mail', pelvis: 'mail', arms: 'mail', legs: 'mail', head: null, neck: 'mail', hands: 'plate', feet: 'plate' };
const IRONBOUND_BONES = { loinF: { parent: 'spin', at: [0.0, -0.02, 0.16] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.16] } };
const IRONBOUND_PROPS = { shoulderX: 0.37, torsoW: 0.25, torsoD: 0.17, armR: 0.066, legR: 0.088, headR: 0.13, handR: 0.06, footLen: 0.31 };
const tabardParts = (w, len) => [
  { use: 'clothStrip', slot: 'tabard', bone: 'loinF', w, len, seed: 3 }, { use: 'clothStrip', slot: 'stripe', bone: 'loinF', w: 0.05, len: len - 0.05, seed: 3, dz: 0.012 },
  { use: 'clothStrip', slot: 'tabard', bone: 'loinB', w: w + 0.02, len: len + 0.1, seed: 6 },
];

MODEL_DEFS.ironKnight = {   // broad, upright, heavy: a cracked great helm, one pauldron gone, a greatsword
  extends: 'hollowBase', faction: 'ironbound', fit: 1.0,
  proportions: IRONBOUND_PROPS, limbs: {},
  posture: { chest: [0.04, 0, 0], neck: [0.05, 0, 0], head: [0, 0, 0.04], elbowL: [-0.25, 0, 0], elbowR: [-0.3, 0, 0] },
  materials: IRONBOUND_MATS, body: IRONBOUND_BODY, bones: IRONBOUND_BONES,
  parts: [
    { use: 'jerkin', slot: 'plate', bone: 'chest' }, { use: 'mailSkirt', slot: 'mail', bone: 'spin' }, { use: 'belt', slot: 'leather', bone: 'spin' },
    { use: 'greatHelm', slot: 'plate', bone: 'head', size: 1.2 },
    { use: 'pauldron', slot: 'plate', bone: 'armL', size: 1.6 },
    { use: 'wraps', slot: 'rust', bone: 'elbowL', from: 0.06, to: 0.28, radius: 0.058, count: 2 }, { use: 'wraps', slot: 'plate', bone: 'elbowR', from: 0.06, to: 0.28, radius: 0.058, count: 1 },
    { use: 'wraps', slot: 'rust', bone: 'kneeL', from: 0.05, to: 0.32, radius: 0.08, count: 2 }, { use: 'wraps', slot: 'plate', bone: 'kneeR', from: 0.05, to: 0.32, radius: 0.08, count: 2 },
    ...tabardParts(0.3, 0.7),
    { use: 'roundShield', slot: 'plate', face: 'plate', metal: 'rust', bone: 'elbowL', r: 0.3, at: [0.07, -0.18, 0.17], rot: [Math.PI / 2, 0, 0] },
  ],
  weapon: { use: 'greatSword', slots: { blade: 'blade', grip: 'leather', guard: 'rust' } },
  eyes: { color: 0x9ab8ff, size: 0.017, spread: 0.06, at: [0, 0.135, 0.17] },
  anim: IRONBOUND_ANIM,
};

// The Undead Knight (v7.24.0, built in Blender: tools/blender/knight.py): full worn plate, mottled grey with rivets. A
// rounded close helm with a beaked visor and a dark eye slit over a broad gorget, a swelling ridged breastplate, great
// three-lamed pauldrons (the left the larger), mail at the joints, banded vambraces, dark gauntlets and sabatons,
// tassets and knee cops over dark brown trousers, and a long greatsword whose blade hooks up into a cleaver tip (the kit
// still builds the sword). No shield, no tabard. ironKnight stays as the base of the other Ironbound.
MODEL_DEFS.undeadKnight = {
  extends: 'ironKnight', fit: 1.0,
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.39, torsoW: 0.27, torsoD: 0.19, armR: 0.07, legR: 0.092 },
  posture: { chest: [0.06, 0, 0], neck: [0.1, 0, 0], head: [0.04, 0, 0.03], elbowL: [-0.3, 0, 0], elbowR: [-0.35, 0, 0] },
  materials: {
    ...IRONBOUND_MATS,
    // (pass 162) three values, as the bosses have: pale plate, dark iron at the joints, near-black cloth; it read one beige
    plate: { tex: 'knightPlate', tint: 0xc8cad0, decay: 0.35 },
    gauntlet: { tex: 'knightPlate', tint: 0x55575e, decay: 0.45 },
    mail: { tex: 'knightMail', tint: 0x5c5c62, decay: 0.5 },
    trousers: { tex: 'rottenCloth', tint: 0x3a2a22, decay: 0.45 },
    leather: { tex: 'crackedLeather', tint: 0x3e2a1e, decay: 0.45 },
    dark: { tex: 'ashSoot', tint: 0x0c0c0e, decay: 0.9 },
    blade: { tex: 'knightPlate', tint: 0xb8babe, decay: 0.35, steel: true },   // (pass 162) banded as steel with a glint in cel
    guard: { tex: 'knightPlate', tint: 0x8a8c90, decay: 0.6 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  parts: Object.entries({
    head: ['plate', 'dark'], neck: ['mail'], chest: ['plate'], spin: ['plate', 'leather', 'mail', 'trousers'],
    armL: ['mail', 'plate'], armR: ['mail', 'plate'], elbowL: ['plate', 'gauntlet'], elbowR: ['plate', 'gauntlet'],
    legL: ['trousers', 'plate'], legR: ['trousers', 'plate'], kneeL: ['plate', 'gauntlet'], kneeR: ['plate', 'gauntlet'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `knight:${bone}__${s}`, bone, slot: s, tile: 0.42 }))),
  weapon: { use: 'knightGreatsword', slots: { blade: 'blade', grip: 'leather', guard: 'guard' } },
  edgeTell: { slot: 'blade', size: 0.55, along: 0.75 },   // (pass 162) the wind-up glows on the edge, not over the body
  eyes: { color: 0x9ab8ff, size: 0.014, spread: 0.055, at: [0, 0.183, 0.18] },
  anim: { ...IRONBOUND_ANIM, cloth: [] },
};

// ---- Ashen Host: the invaders -----------------------------------------------------------------------------------------
const ASHEN_MATS = {
  skin: { tex: 'paleSkin', tint: 0x6a5e58, decay: 0.85 },
  cloth: { tex: 'rottenCloth', tint: 0x7a4a3c, decay: 0.85, double: true },
  soot: { tex: 'ashSoot', tint: 0x8a8480, decay: 0.7, double: true },
  mail: { tex: 'dentedSteel', tint: 0x4a4644, decay: 0.9 },
  iron: { tex: 'rustedIron', tint: 0x7a6a62, decay: 0.8 },
  leather: { tex: 'crackedLeather', tint: 0x5a5a56, decay: 0.8 },
  sash: { tex: 'rottenCloth', tint: 0xb03a22, decay: 0.5, double: true },
  blade: { tex: 'dentedSteel', tint: 0x7a7470, decay: 0.8 },
  wood: { tex: 'barkMoss', tint: 0x6a5a50, decay: 0.3 },
  eye: { glow: 0xff7a30 },
};
MODEL_DEFS.ashBase = {   // base template for the Ashen Pillager faction
  extends: 'hollowBase', faction: 'ashen', fit: 1.03,
  proportions: { shoulderX: 0.32, torsoW: 0.2, torsoD: 0.13, armR: 0.054, legR: 0.075, headR: 0.12 },
  limbs: {},
  posture: { chest: [0.2, 0, 0], neck: [0.1, 0, 0], head: [0.04, 0, 0], elbowL: [-0.4, 0, 0], elbowR: [-0.4, 0, 0] },
  materials: ASHEN_MATS,
  body: { torso: 'mail', pelvis: 'cloth', arms: 'mail', legs: 'cloth', head: 'skin', neck: 'skin', hands: 'leather', feet: 'leather' },
  bones: {
    loinF: { parent: 'spin', at: [0.0, -0.02, 0.13] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.13] },
    capeA: { parent: 'chest', at: [0, 0.55, -0.21] }, capeB: { parent: 'capeA', at: [0, -0.4, 0] }, capeC: { parent: 'capeB', at: [0, -0.4, 0] },
  },
  parts: [
    { use: 'tunic', slot: 'cloth', bone: 'spin' }, { use: 'jerkin', slot: 'mail', bone: 'chest' },
    { use: 'hood', slot: 'soot', bone: 'head', close: 0.4 }, { use: 'hoodPeak', slot: 'soot', bone: 'head', size: 0.9 },
    { use: 'belt', slot: 'leather', bone: 'spin' }, { use: 'clothStrip', slot: 'sash', bone: 'loinF', w: 0.12, len: 0.6, seed: 3, dx: 0.1, dz: 0.01 },
    { use: 'pauldron', slot: 'iron', bone: 'armR', size: 1.1, side: -1 },
    { use: 'wraps', slot: 'leather', bone: 'elbowL', from: 0.06, to: 0.28, radius: 0.047, count: 3 }, { use: 'wraps', slot: 'leather', bone: 'elbowR', from: 0.06, to: 0.28, radius: 0.047, count: 3 },
    { use: 'wraps', slot: 'leather', bone: 'kneeL', from: 0.05, to: 0.32, radius: 0.06, count: 3 }, { use: 'wraps', slot: 'leather', bone: 'kneeR', from: 0.05, to: 0.32, radius: 0.06, count: 3 },
    { use: 'clothStrip', slot: 'cloth', bone: 'loinB', w: 0.22, len: 0.5, seed: 7 },
    { use: 'capeSegment', slot: 'soot', bone: 'capeA', w0: 0.42, w1: 0.48, len: 0.4, bow: 1.0 }, { use: 'capeSegment', slot: 'soot', bone: 'capeB', w0: 0.48, w1: 0.56, len: 0.4, bow: 0.8 },
    { use: 'capeSegment', slot: 'soot', bone: 'capeC', w0: 0.56, w1: 0.62, len: 0.3, bow: 0.7 },
  ],
  weapon: { use: 'spear', slots: { blade: 'blade', grip: 'wood', guard: 'iron' } },
  eyes: { color: 0xff7a30, size: 0.014, spread: 0.045, at: [0, 0.09, 0.115] },
  anim: {
    idle: { breathRate: 1.4, breath: 0.02, headDrift: 0.05, sway: 0.02, twitch: 0 }, walk: { twist: 0.14, roll: 0.05, headNod: 0.05, elbow: 0.35, drag: 0 },
    cloth: [{ bone: 'loinF', gain: 0.16, k: 60, damp: 5, flutter: 0.05 }, { bone: 'loinB', gain: 0.2, k: 50, damp: 4.5, flutter: 0.07 },
            { bone: 'capeA', gain: 0.08, k: 38, damp: 4.2, flutter: 0.03 }, { bone: 'capeB', gain: 0.07, k: 34, damp: 3.6, flutter: 0.05 },
            { bone: 'capeC', gain: 0.06, k: 30, damp: 3.2, flutter: 0.07, sideways: 1.2 }],
  },
};

// The Executioner (v5.5, after the reference art): unhelmed with swept-back auburn hair and a black diagonal eyepatch,
// a silver-grey feathered scale hauberk with layered leaf-scale plumage over the chest, shoulders and hips, an open
// collar over a dark undertunic, a multi-band amber sash and diagonal strap with red-white cord tassels, a beige-olive
// skirt bordered in geometric embroidery, a heavy scaled left gauntlet and smooth leather right bracer, dark banded
// knee-guards and boots, and a blood-stained crescent greataxe on a gnarled, red-wrapped haft. v7.32 rebuilt the body in
// Blender after the same brief (the skirt now hangs in four swinging panels); the greataxe is still the kit's.
MODEL_DEFS.ashExecutioner = {
  extends: 'ashBase', faction: 'ashen', budget: 'enemy', fit: 1.02,
  proportions: { shoulderX: 0.37, torsoW: 0.25, torsoD: 0.17, armR: 0.072, legR: 0.088, headR: 0.122, handR: 0.062, footLen: 0.3 },
  limbs: { armL: { len: 1.04, thick: 1.06 }, armR: { len: 1.02, thick: 1.0 } },
  posture: { chest: [0.06, 0, 0], neck: [0.04, 0, 0], head: [0.02, -0.05, 0], elbowL: [-0.28, 0, 0.06], elbowR: [-0.38, 0, -0.04] },
  materials: {
    skin: { tex: 'execSkin', tint: 0xdca07c, decay: 0.35 },
    hair: { tex: 'margitFur', tint: 0x9e4828, decay: 0.35 },
    patch: { tex: 'crackedLeather', tint: 0x201c1a, decay: 0.4 },
    plumage: { tex: 'execPlumage', tint: 0xd0cac2, decay: 0.45, double: true },
    sleeve: { tex: 'rottenCloth', tint: 0x9e4224, decay: 0.5, double: true },
    sash: { tex: 'rottenCloth', tint: 0xc89658, decay: 0.45, double: true },
    cord: { tex: 'rottenCloth', tint: 0xb83824, decay: 0.4, double: true },
    skirt: { tex: 'execSkirt', tint: 0x9a8c68, decay: 0.5, double: true },
    trim: { tex: 'execTrim', tint: 0xd0c294, decay: 0.35, double: true },
    leather: { tex: 'crackedLeather', tint: 0x5c3828, decay: 0.55 },
    darkLeather: { tex: 'crackedLeather', tint: 0x282422, decay: 0.6 },
    gauntlet: { tex: 'rogueScales', tint: 0x7c7e86, decay: 0.45 },
    iron: { tex: 'dentedSteel', tint: 0x5a5856, decay: 0.65 },
    blade: { tex: 'execBlade', tint: 0xa89e9a, decay: 0.45, steel: true },   // (pass 162) banded as steel with a glint in cel
    haft: { tex: 'bone', tint: 0x9a8878, decay: 0.6 },
    eye: { glow: 0xffe0b8 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: {
    tasselL: { parent: 'chest', at: [0.06, 0.38, 0.19] },
    tasselR: { parent: 'chest', at: [-0.07, 0.36, 0.19] },
    cloakB: { parent: 'chest', at: [0, 0.52, -0.2] },
    loinF: { parent: 'spin', at: [0, -0.13, 0.19] }, loinB: { parent: 'spin', at: [0, -0.13, -0.19] },
    loinL: { parent: 'spin', at: [0.2, -0.13, 0] }, loinR: { parent: 'spin', at: [-0.2, -0.13, 0] },
  },
  // v7.32.0: built in Blender (tools/blender/executioner.py), one piece per bone; the kit still builds the greataxe
  parts: Object.entries({
    head: ['skin', 'hair', 'patch'], neck: ['skin'],
    chest: ['plumage', 'plumage.1', 'plumage.2', 'darkLeather', 'leather'], cloakB: ['plumage'],
    tasselL: ['cord', 'trim'], tasselR: ['cord', 'trim'],
    spin: ['sash', 'plumage', 'skirt', 'leather'],
    loinF: ['skirt', 'trim'], loinB: ['skirt', 'trim'], loinL: ['skirt', 'trim'], loinR: ['skirt', 'trim'],
    armL: ['plumage', 'sleeve'], armR: ['plumage', 'sleeve'],
    elbowL: ['sleeve', 'gauntlet', 'gauntlet.1', 'iron'], elbowR: ['sleeve', 'leather', 'darkLeather'],
    legL: ['darkLeather'], legR: ['darkLeather'],
    kneeL: ['darkLeather', 'darkLeather.1', 'iron'], kneeR: ['darkLeather', 'darkLeather.1', 'iron'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `exec:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 }))),
  weapon: { use: 'executionerAxe', slots: { blade: 'blade', grip: 'haft', guard: 'iron', wrap: 'cord' } },
  edgeTell: { slot: 'blade', size: 0.6, along: 0.85 },   // (pass 162) the wind-up glows on the edge, not over the body
  eyes: { color: 0xffe0b8, size: 0.011, spread: 0.042, at: [0, 0.12, 0.108] },
  anim: {
    idle: { breathRate: 1.1, breath: 0.016, headDrift: 0.04, sway: 0.015, twitch: 0 },
    walk: { twist: 0.12, roll: 0.04, headNod: 0.04, elbow: 0.3, drag: 0 },
    death: { buckle: 1, slump: 0.8 }, flinch: { head: 0.5, chest: 0.5, arms: 0.5 },
    cloth: [
      { bone: 'tasselL', gain: 0.14, k: 58, damp: 4.8, flutter: 0.05 },
      { bone: 'tasselR', gain: 0.16, k: 54, damp: 4.5, flutter: 0.06 },
      { bone: 'cloakB', gain: 0.09, k: 42, damp: 4.2, flutter: 0.04 },
      { bone: 'loinF', gain: 0.13, k: 60, damp: 5, flutter: 0.04 }, { bone: 'loinB', gain: 0.15, k: 54, damp: 4.8, flutter: 0.05 },
      { bone: 'loinL', gain: 0.12, k: 58, damp: 5, flutter: 0.04, sideways: 0.8 }, { bone: 'loinR', gain: 0.12, k: 58, damp: 5, flutter: 0.04, sideways: 0.8 },
    ],
  },
};

// ---- Summons ----------------------------------------------------------------------------------------------------------
// The Stone Guardian (pass 78, built in Blender: tools/blender/guardian.py): the Stone Guardian ability's summon, a tomb
// effigy come awake. A deep hood over a dark face with two slits of light, carved pauldrons, a faceted breast split by a
// glowing crack, a tabard carved in folds, rings of light at the elbows and knees, and (pass 141) no sword: a tower shield
// of cut stone on its left arm, carved with a ring-cross, is its weapon. No enemy wears it. In a fight the summon draws it in its own shader, slot by slot
// (VIS.abilityFx.guardian.slots, js/summon-figures.js); these materials are what the model lab shows.
MODEL_DEFS.stoneGuardian = {
  extends: 'ironKnight', fit: 1.0, budget: 'enemy',
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.38, torsoW: 0.26, torsoD: 0.19, armR: 0.08, legR: 0.1 },
  posture: { chest: [0.04, 0, 0], neck: [0.06, 0, 0], head: [0.02, 0, 0], elbowL: [-0.3, 0, 0], elbowR: [-0.35, 0, 0] },
  materials: {
    stone: { tex: 'stone', tint: 0xc8c2b4, decay: 0.55 },
    worn: { tex: 'stone', tint: 0x6e6a62, decay: 0.75 },
    rune: { glow: 0xbfe0ff },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: { loinF: { parent: 'spin', at: [0.0, -0.02, 0.16] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.16] } },
  parts: Object.entries({
    head: ['stone', 'worn', 'rune'], neck: ['worn'], chest: ['stone', 'worn', 'rune'], spin: ['worn', 'stone'],
    loinF: ['worn'], loinB: ['worn'],
    armL: ['worn', 'stone'], armR: ['worn', 'stone'],
    elbowL: ['stone', 'rune', 'worn', 'stone.1', 'worn.1', 'stone.2', 'rune.1'], elbowR: ['stone', 'rune', 'worn'],
    legL: ['stone'], legR: ['stone'], kneeL: ['rune', 'stone', 'worn'], kneeR: ['rune', 'stone', 'worn'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `guardian:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 }))),
  weapon: null,   // no sword: the shield on elbowL is its weapon
  eyes: null,     // its eyes are the hood's two slits of light (the `rune` slot)
  anim: { ...IRONBOUND_ANIM, cloth: [{ bone: 'loinF', gain: 0.04, k: 120, damp: 10, flutter: 0 }, { bone: 'loinB', gain: 0.05, k: 110, damp: 10, flutter: 0 }] },
};

// The Lancer of Ash (pass 80, built in Blender: tools/blender/lancer_of_ash.py): the Lancer of Ash ability's summon, a
// knight burnt down to ash that still holds its charge. A tall keeled helm with one slit of cinder light and a plume of
// charred strands, a narrow cuirass with a hole burnt through the breast and cinder cracking out of it, one great layered
// pauldron on the guard side, ash plate over a charred body, a torn cape and ragged tassets, and a spear longer than
// itself whose leaf blade burns along its edges. No enemy wears it. In a fight the summon draws it in its own shader, slot
// by slot (VIS.abilityFx.lancer.slots, js/summon-figures.js); these materials are what the model lab shows.
// The Bone Archer summon (pass 144, tools/blender/bone_archer.py): a tall skeleton in a torn hooded mantle, its great bow
// on the left forearm and an arrow of light in the right fist. Its arms at x +-.30; the bow held up before it (the
// left arm forward, turned over, the forearm raised), so the bow stands upright, its back to the boss.
MODEL_DEFS.boneArcher = {
  extends: 'ironKnight', fit: 1.0, budget: 'player',   // an ally like the player (3,588 triangles with its great bow; an enemy's budget is 3,000)
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.30, torsoW: 0.19, torsoD: 0.13, armR: 0.04, legR: 0.05 },
  posture: { chest: [0.06, 0, 0], neck: [0.05, 0, 0], head: [0.04, 0, 0], armL: [-0.9, Math.PI, 0.12], elbowL: [2.1, 0, 0],
    armR: [-0.2, 0, -0.1], elbowR: [-0.5, 0, 0] },
  materials: {
    bone: { tex: 'bone', tint: 0xc8ccc8, decay: 0.4 },
    cloth: { tex: 'ashSoot', tint: 0x16171c, decay: 0.85 },
    wood: { tex: 'ashSoot', tint: 0x3a2e26, decay: 0.7 },
    light: { glow: 0x8fb8dc },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: {
    loinF: { parent: 'spin', at: [0.0, -0.02, 0.14] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.14] },
    capeA: { parent: 'chest', at: [0, 0.54, -0.14] }, capeB: { parent: 'capeA', at: [0, -0.42, 0] },
  },
  parts: Object.entries({
    head: ['bone', 'cloth', 'light'], neck: ['bone'], chest: ['bone', 'cloth', 'wood', 'light'], spin: ['bone'],
    loinF: ['cloth'], loinB: ['cloth'], capeA: ['cloth'], capeB: ['cloth'],
    armL: ['bone'], armR: ['bone'], elbowL: ['bone', 'wood', 'light'], elbowR: ['bone', 'light'],
    legL: ['bone'], legR: ['bone'], kneeL: ['bone'], kneeR: ['bone'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `bonearcher:${bone}__${s}`, bone, slot: s, tile: 0.42 }))),
  weapon: null,   // the bow and the arrow are part of the figure (elbowL, elbowR)
  eyes: null,     // its eyes are points of light in the hood (the `light` slot)
  anim: { ...IRONBOUND_ANIM, cloth: [
    { bone: 'loinF', gain: 0.14, k: 50, damp: 4.5, flutter: 0.07 }, { bone: 'loinB', gain: 0.16, k: 46, damp: 4.2, flutter: 0.08 },
    { bone: 'capeA', gain: 0.1, k: 36, damp: 4, flutter: 0.05 }, { bone: 'capeB', gain: 0.12, k: 30, damp: 3.4, flutter: 0.09, sideways: 1.2 },
  ] },
};
MODEL_DEFS.lancerOfAsh = {
  extends: 'ironKnight', fit: 1.0, budget: 'enemy',
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.33, torsoW: 0.22, torsoD: 0.15, armR: 0.05, legR: 0.075 },
  // The spear held level at the hip, the off hand forward on the shaft (the Ashen Lancer's guard).
  posture: { chest: [0.12, 0, 0], neck: [0.04, 0, 0], head: [-0.08, 0, 0], armL: [0.18, 0, 0.12], elbowL: [-0.48, 0, 0.18],
    armR: [-0.12, 0, -0.14], elbowR: [-0.62, 0, -0.05] },
  materials: {
    ash: { tex: 'stone', tint: 0xb4b0aa, decay: 0.6 },
    char: { tex: 'ashSoot', tint: 0x4a4644, decay: 0.85 },
    cinder: { glow: 0x8fb8dc },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: {
    loinF: { parent: 'spin', at: [0.0, -0.02, 0.15] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.15] },
    capeA: { parent: 'chest', at: [0, 0.54, -0.16] }, capeB: { parent: 'capeA', at: [0, -0.42, 0] },
  },
  parts: Object.entries({
    head: ['ash', 'char', 'cinder'], neck: ['char'], chest: ['ash', 'char', 'cinder'], spin: ['char', 'ash', 'cinder'],
    loinF: ['char'], loinB: ['char'], capeA: ['char'], capeB: ['char'],
    armL: ['char', 'ash'], armR: ['char', 'ash'], elbowL: ['ash', 'cinder', 'char'], elbowR: ['ash', 'cinder', 'char'],
    legL: ['char', 'ash'], legR: ['char', 'ash'], kneeL: ['ash', 'char'], kneeR: ['ash', 'char'],
    weapon: ['char', 'ash', 'cinder'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `ashlancer:${bone}__${s}`, bone, slot: s, tile: 0.42,
    ...(bone === 'weapon' ? { weapon: true } : {}) }))),
  weapon: null,   // the spear is part of the figure (the `weapon: true` pieces above)
  eyes: null,     // its eyes are the visor's slit of light (the `cinder` slot)
  anim: { ...IRONBOUND_ANIM, cloth: [
    { bone: 'loinF', gain: 0.12, k: 60, damp: 5, flutter: 0.05 }, { bone: 'loinB', gain: 0.16, k: 52, damp: 4.6, flutter: 0.06 },
    { bone: 'capeA', gain: 0.09, k: 38, damp: 4.2, flutter: 0.04 }, { bone: 'capeB', gain: 0.1, k: 34, damp: 3.6, flutter: 0.07, sideways: 1.1 },
  ] },
};

// Summons III (pass 147). Each one rigid baked piece per bone, built at its bone's rest place (the Bone Archer's way):
// the piece names below are the Blender scripts' (tools/blender/ronin_shade.py, puppet_knight.py), `.n` its extra pieces.
const bakedParts = (prefix, list) => Object.entries(list).flatMap(([bone, names]) => names.map(n =>
  ({ use: 'baked', mesh: `${prefix}:${bone}__${n}`, bone, slot: n.split('.')[0], tile: 0.42 })));
// The Ronin Shade: a lean ghost swordsman in a wide straw hat, a tattered cloak, a long blade in the right fist. Its guard
// is its posture: the blade held forward and up before it.
MODEL_DEFS.roninShade = {
  extends: 'ironKnight', fit: 1.0, budget: 'player',
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.30, torsoW: 0.19, torsoD: 0.13, armR: 0.045, legR: 0.07 },
  posture: { chest: [0.06, 0.15, 0], head: [0.06, -0.1, 0], armR: [-0.35, 0, -0.05], elbowR: [-0.6, 0, 0.1],
    armL: [-0.1, 0, 0.1], elbowL: [-0.2, 0, 0] },
  materials: {
    cloth: { tex: 'ashSoot', tint: 0x1a1d26, decay: 0.85 },
    straw: { tex: 'ashSoot', tint: 0x8a7a58, decay: 0.6 },
    steel: { glow: 0x8fb8dc },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: {
    loinF: { parent: 'spin', at: [0.0, -0.02, 0.14] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.14] },
    capeA: { parent: 'chest', at: [0, 0.54, -0.14] }, capeB: { parent: 'capeA', at: [0, -0.42, 0] },
  },
  parts: bakedParts('ronin', {
    head: ['cloth', 'straw', 'steel'], neck: ['cloth'], chest: ['cloth', 'cloth.1', 'cloth.2'], spin: ['cloth', 'cloth.1'],
    loinF: ['cloth'], loinB: ['cloth'], capeA: ['cloth'], capeB: ['cloth'],
    armL: ['cloth'], armR: ['cloth'], elbowL: ['cloth'], elbowR: ['cloth', 'cloth.1', 'steel'],
    legL: ['cloth'], legR: ['cloth'], kneeL: ['cloth', 'straw'], kneeR: ['cloth', 'straw'],
  }),
  weapon: null,   // the blade is part of the figure (elbowR)
  eyes: null,     // the hat hides its face
  anim: { ...IRONBOUND_ANIM, cloth: [
    { bone: 'loinF', gain: 0.14, k: 50, damp: 4.5, flutter: 0.07 }, { bone: 'loinB', gain: 0.16, k: 46, damp: 4.2, flutter: 0.08 },
    { bone: 'capeA', gain: 0.12, k: 34, damp: 3.8, flutter: 0.06 }, { bone: 'capeB', gain: 0.16, k: 26, damp: 3, flutter: 0.12, sideways: 1.3 },
  ] },
};
// The Ember Twin (pass 151, design/abilities/ember-twin.md): the wanderer's silhouette in plates of ash split by ember
// cracks (tools/blender/ember_twin.py), on the wanderer's bones and cloth, so the player's own key poses drive it.
// Drawn in cel ink by js/ability-fx.js (`ash` dark under an ember rim; `crack` and `eye` white-hot).
MODEL_DEFS.emberTwin = {
  extends: 'wanderer', budget: 'player',
  materials: {
    ash: { tex: 'ashSoot', tint: 0x2a2420, decay: 0.8 },
    scarf: { tex: 'ashSoot', tint: 0x5a1a12, decay: 0.7 },
    crack: { glow: 0xfff3dc },
    eye: { glow: 0xe59a5c },
    blade: { tex: 'ashSoot', tint: 0x3a302a, decay: 0.6 }, strap: { tex: 'ashSoot', tint: 0x2a2420, decay: 0.8 },   // its sword (the wanderer's)
    iron: { tex: 'ashSoot', tint: 0x2a2420, decay: 0.8 },
  },
  parts: bakedParts('twin', {
    head: ['ash', 'crack', 'eye', 'scarf'], neck: ['scarf'], chest: ['ash', 'crack'], spin: ['ash', 'crack'],
    armL: ['ash', 'crack'], armR: ['ash', 'crack'], elbowL: ['ash', 'crack'], elbowR: ['ash', 'crack'],
    legL: ['ash', 'crack'], legR: ['ash', 'crack'], kneeL: ['ash', 'crack'], kneeR: ['ash', 'crack'],
    capeA: ['ash', 'crack'], capeB: ['ash', 'crack'], capeC: ['ash', 'crack'], scarfTail: ['scarf'],
  }),
  eyes: null,
};
// The shade clone (pass 154, design/abilities/shade-host.md): the wanderer's silhouette in flat planes of black ink
// with dry-brush splits and ember eyes (tools/blender/shade_clone.py), on the wanderer's bones and cloth, so the
// player's own key poses drive it. Drawn in cel ink by js/legend-fx-2.js (`ink` black under an ember rim, `eye` ember).
MODEL_DEFS.shadeClone = {
  extends: 'wanderer', budget: 'player',
  materials: {
    ink: { tex: 'ashSoot', tint: 0x0b0b0f, decay: 0.9 },
    split: { tex: 'ashSoot', tint: 0x4a4850, decay: 0.8 },
    eye: { glow: 0xe59a5c },
    blade: { tex: 'ashSoot', tint: 0x16151a, decay: 0.6 }, strap: { tex: 'ashSoot', tint: 0x0b0b0f, decay: 0.9 },   // its sword (the wanderer's)
    iron: { tex: 'ashSoot', tint: 0x0b0b0f, decay: 0.9 },
  },
  parts: bakedParts('shade', {
    head: ['ink', 'split', 'eye'], neck: ['ink'], chest: ['ink', 'split'], spin: ['ink', 'split'],
    armL: ['ink', 'split'], armR: ['ink', 'split'], elbowL: ['ink'], elbowR: ['ink'],
    legL: ['ink', 'split'], legR: ['ink', 'split'], kneeL: ['ink'], kneeR: ['ink'],
    capeA: ['ink', 'split'], capeB: ['ink', 'split'], capeC: ['ink', 'split'], scarfTail: ['ink'],
  }),
  eyes: null,
};
// The Puppet Knight: a life-size marionette of a knight in dark wood, ball joints, a cracked great helm, a wooden sword
// and buckler. Slack at rest: the limbs hang a little loose from their strings.
MODEL_DEFS.puppetKnight = {
  extends: 'ironKnight', fit: 1.0, budget: 'player',
  proportions: { ...IRONBOUND_PROPS, shoulderX: 0.32, torsoW: 0.2, torsoD: 0.14, armR: 0.05, legR: 0.065 },
  posture: { head: [0.18, 0, 0.12], armR: [-0.25, 0, -0.08], elbowR: [-0.5, 0, 0], armL: [-0.1, 0, 0.12], elbowL: [-0.35, 0, 0] },
  materials: {
    wood: { tex: 'ashSoot', tint: 0x3a2e22, decay: 0.6 },
    paint: { tex: 'ashSoot', tint: 0x6a3a30, decay: 0.7 },
    joint: { glow: 0x8fb8dc },
    crack: { glow: 0xf2f6fa },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: { loinF: { parent: 'spin', at: [0.0, -0.02, 0.14] }, loinB: { parent: 'spin', at: [0.0, -0.02, -0.14] } },
  parts: bakedParts('puppet', {
    head: ['wood', 'crack', 'joint'], neck: ['joint'], chest: ['wood', 'paint', 'joint'], spin: ['wood', 'joint'],
    loinF: ['paint'], loinB: ['paint'],
    armL: ['wood'], armR: ['wood'], elbowL: ['wood', 'wood.1', 'joint'], elbowR: ['wood', 'wood.1', 'joint'],
    legL: ['wood'], legR: ['wood'], kneeL: ['wood', 'joint'], kneeR: ['wood', 'joint'],
  }),
  weapon: null,   // the sword and the buckler are part of the figure (elbowR, elbowL)
  eyes: null,     // its eyes are the visor's slit (the `crack` slot)
  anim: { ...IRONBOUND_ANIM, cloth: [
    { bone: 'loinF', gain: 0.1, k: 70, damp: 6, flutter: 0.02 }, { bone: 'loinB', gain: 0.1, k: 70, damp: 6, flutter: 0.02 },
  ] },
};

// ---- The Gull Rock yard's straw dummy (pass 315; js/levels/gull-rock.js, the tutorial) ----------------------------------
// Built in Blender (tools/blender/straw_dummy.py, packed into js/baked/straw-dummy.js): a rough post in the sand, wedged
// with stakes and stones, a fat sheaf of straw bound with rope on it, a burlap sack for a head with a charcoal face, and
// on the right shoulder a wooden practice arm, its end padded in red cloth: the arm is what the `overhead` swing turns
// over the top and down, so the blow to read is the red end. The stakes and stones hang from `stand`, a bone on the
// root, and stay put while the post rocks on its foot with the blow. Flat fills in the crew's look C.
MODEL_DEFS.strawDummy = {
  faction: 'training', budget: 'enemy', fit: 1.0,
  proportions: { shoulderX: 0.36, torsoW: 0.25, torsoD: 0.2, armR: 0.05, legR: 0.06, headR: 0.16, handR: 0.05, footLen: 0.2 },
  posture: {},
  materials: {
    straw: { tex: 'abbeyLinen', tint: 0xf6dc90, decay: 0 },   // paler than the yard's deep yellow sand, still straw
    chaff: { tex: 'abbeyLinen', tint: 0xc8923a, decay: 0, double: true },
    rope: { tex: 'crackedLeather', tint: 0x6a3e1c, decay: 0.1 },
    wood: { tex: 'paviseWood', tint: 0xa8784a, decay: 0.15 },   // weathered, lighter than the ink: one post, not a figure's dark legs
    sack: { tex: 'abbeyLinen', tint: 0xd8c8a8, decay: 0.1 },
    dark: { tex: 'ashSoot', tint: 0x1a120e, decay: 0 },
    pad: { tex: 'abbeyLinen', tint: 0xc8321e, decay: 0 },
    stone: { tex: 'gargoyleStone', tint: 0xb0aca2, decay: 0.2 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: { stand: { parent: null, at: [0, 0, 0] } },
  parts: Object.entries({
    stand: ['wood', 'stone'], spin: ['wood'],
    chest: ['straw', 'straw.1', 'chaff', 'chaff.1', 'chaff.2', 'rope', 'rope.1', 'wood'], neck: ['rope'], head: ['sack', 'dark'],
    armR: ['wood', 'pad', 'rope'],
  }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `straw:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 }))),
  weapon: null, eyes: null,   // no edgeTell: the wind-up's halo on the rig's wrist (its `weapon` bone) sits in the red pad
  // A post does not breathe or walk; the body barely bends on the post (a quarter of a swordsman's lean), the hit shakes it.
  anim: {
    attackMul: 0.25,
    idle: { breathRate: 1, breath: 0, headDrift: 0, sway: 0, twitch: 0 }, walk: { twist: 0, roll: 0, headNod: 0, elbow: 0, drag: 0 },
    flinch: { head: 0.6, chest: 0.4, arms: 0.3 }, death: { buckle: 0.3, slump: 0.3 },
  },
};

late.register({ get HOLLOWED_CLOTH() { return HOLLOWED_CLOTH; }, get IRONBOUND_MATS() { return IRONBOUND_MATS; }, get IRONBOUND_ANIM() { return IRONBOUND_ANIM; }, get IRONBOUND_BODY() { return IRONBOUND_BODY; }, get IRONBOUND_BONES() { return IRONBOUND_BONES; }, get IRONBOUND_PROPS() { return IRONBOUND_PROPS; }, get tabardParts() { return tabardParts; }, get ASHEN_MATS() { return ASHEN_MATS; }, get bakedParts() { return bakedParts; } });
export { HOLLOWED_CLOTH, IRONBOUND_MATS, IRONBOUND_ANIM, IRONBOUND_BODY, IRONBOUND_BONES, IRONBOUND_PROPS, tabardParts, ASHEN_MATS, bakedParts };
