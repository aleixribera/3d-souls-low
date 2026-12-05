'use strict';
// Entity model definitions: what a character LOOKS like (js/bodykit.js turns one into a model).
// An enemy opts in with `model: '<id>'` in js/data/enemies.js; enemies without it keep the old box body.
// Hitboxes, timings and AI never read anything here: the model only dresses the existing skeleton.
//
//   faction        design family (see the Phase 0 audit); shared motifs live in the faction's part choices
//   fit            multiplies the model's height so a hunched body still fills its collision height (hitbox untouched)
//   proportions    widths and lengths of the body parts (metres at scale 1); the bone positions are fixed
//   limbs          per-bone size tweaks for asymmetry: { armL: { len: 1.12, thick: 0.9 } }
//   posture        rest rotations [x, y, z] (radians) of bones: hunch, hanging head, bent elbows
//   materials      named slots -> { tex, tint, decay } (a texture from js/data/textures.js) or { glow: colour }
//   body           which slot dresses each core body piece
//   bones          extra bones for hanging cloth etc.: name -> { parent, at: [x, y, z] }
//   parts          accessories from the KIT_PARTS list in js/bodykit.js: { use, slot, bone, ...options }
//   weapon         { use, slots } a weapon from KIT_WEAPONS (replaces the box weapon; same size and grip)
//   (proportions.shoulderX: half the shoulder width, where the arms hang from)
//   anim           secondary motion (js/animator.js): idle breathing, walk follow-through, flinch, death, cloth springs;
//                  attack weight shifts come from ANIM_SECONDARY in js/data/animations.js
//   eyes           { color, size, spread, at }: small glowing eyes, the first thing seen in the dark
const MODEL_SETTINGS = {
  texMeters: 0.6,       // how many metres one texture tile covers on a surface
  texSize: 256,         // enemy textures; the player and bosses may use up to TEXTURE_SETTINGS.maxSize
  limbSides: 6,         // radial segments of limbs
  triBudget: { enemy: 3000, player: 12000, boss: 14000 },   // checked by the model lab; the builder warns when over (not at Ultra detail: no limit there)
};
const MODEL_DEFS = {
  // The original Hollow Soldier look (before v5.5): the hollowed models in models-enemies.js / models-bosses.js start from it.
  hollowBase: {
    faction: 'hollowed', budget: 'enemy', fit: 1.07,
    proportions: { shoulderX: 0.31, torsoW: 0.2, torsoD: 0.13, armR: 0.052, legR: 0.08, headR: 0.125, handR: 0.05, footLen: 0.27 },
    limbs: { armL: { len: 1.14, thick: 0.9 }, armR: { thick: 1.0 }, legL: { thick: 0.95 } },   // the left arm hangs too long
    posture: { chest: [0.42, 0, 0.05], neck: [0.34, 0, -0.1], head: [0.1, 0, 0.12], elbowL: [-0.12, 0, 0], elbowR: [-0.3, 0, 0] },
    materials: {
      skin: { tex: 'paleSkin', tint: 0xa39d8f, decay: 0.75 },
      cloth: { tex: 'rottenCloth', tint: 0x8a7a62, decay: 0.8, double: true },
      wrap: { tex: 'rottenCloth', tint: 0xb0a690, decay: 0.9, double: true },
      leather: { tex: 'crackedLeather', tint: 0x7a6650, decay: 0.7 },
      iron: { tex: 'rustedIron', tint: 0x8a7a6a, decay: 0.7 },
      blade: { tex: 'rustedIron', tint: 0x9a9a98, decay: 0.55 },
      wood: { tex: 'barkMoss', tint: 0x8a7a6a, decay: 0.2 },
      eye: { glow: 0xd89a50 },
    },
    body: { torso: 'skin', pelvis: 'cloth', arms: 'skin', legs: 'cloth', head: 'skin', neck: 'skin', hands: 'skin', feet: 'leather' },
    bones: {
      loinF: { parent: 'spin', at: [0.02, -0.02, 0.13] },
      loinB: { parent: 'spin', at: [-0.03, -0.02, -0.13] },
      loinS: { parent: 'spin', at: [0.2, -0.02, 0.02] },
    },
    parts: [
      { use: 'tunic', slot: 'cloth', bone: 'spin' },
      { use: 'spineBumps', slot: 'skin', bone: 'chest' },
      { use: 'hood', slot: 'cloth', bone: 'head' },
      { use: 'pauldron', slot: 'iron', bone: 'armL', size: 1.0 },
      { use: 'breastHalf', slot: 'iron', bone: 'chest', side: -1 },
      { use: 'belt', slot: 'leather', bone: 'spin' },
      { use: 'pouch', slot: 'leather', bone: 'spin', x: -0.2, z: 0.1 },
      { use: 'wraps', slot: 'wrap', bone: 'elbowR', from: 0.02, to: 0.28, radius: 0.052, count: 4 },
      { use: 'wraps', slot: 'wrap', bone: 'kneeR', from: 0.04, to: 0.36, radius: 0.07, count: 4 },
      { use: 'clothStrip', slot: 'cloth', bone: 'loinF', w: 0.2, len: 0.46, seed: 3 },
      { use: 'clothStrip', slot: 'cloth', bone: 'loinB', w: 0.22, len: 0.55, seed: 7 },
      { use: 'clothStrip', slot: 'cloth', bone: 'loinS', w: 0.12, len: 0.3, seed: 11, turn: Math.PI / 2 },
      { use: 'arrowBroken', slot: 'wood', bone: 'chest' },
    ],
    weapon: { use: 'ruinedSword', slots: { blade: 'blade', grip: 'leather', guard: 'iron' } },
    anim: {
      attackMul: 1,
      idle: { breathRate: 1.3, breath: 0.03, headDrift: 0.12, sway: 0.03, twitch: 0.5 },
      walk: { twist: 0.2, roll: 0.07, headNod: 0.07, elbow: 0.6, drag: 0.55 },
      flinch: { head: 1, chest: 1, arms: 1 },
      death: { buckle: 1, slump: 1 },
      cloth: [{ bone: 'loinF', gain: 0.16, k: 60, damp: 5, flutter: 0.05 }, { bone: 'loinB', gain: 0.2, k: 50, damp: 4.5, flutter: 0.07 },
              { bone: 'loinS', gain: 0.1, k: 55, damp: 5, flutter: 0.05, sideways: 0.6 }],
    },
    eyes: { color: 0xd89a50, size: 0.016, spread: 0.05, at: [0, 0.085, 0.105] },
  },
};
// The Hollow Soldier (v5.5, after the reference art): a dead conscript still in his kit. A quilted, ochre-olive padded
// gambeson to mid-thigh with puffed quilted sleeves, two leather straps crossed over the chest, a big pouch at the
// hip, rust-red trousers, leather gloves and forearm cuffs, iron knee cops over turned-down boot cuffs, a dented
// morion helmet (crested, brim up front and back) over a sunken, rotted face. Upright but slack.
// v7.22: built in Blender (tools/blender/hollow.py, packed into js/baked/hollow.js), one rigid piece per bone named
// hollow:<bone>__<material slot>[.n]; the gambeson's skirt is split in three (the back on the hips, a front half on each
// thigh) so it follows the legs. Only the sword is still built here.
{
  const piecesOf = {
    spin: ['trousers', 'quilt', 'strap', 'leather'], chest: ['quilt', 'strap'], neck: ['skin'], head: ['skin', 'iron'],
    armL: ['quilt'], armR: ['quilt'], elbowL: ['quilt', 'leather', 'leather.2'], elbowR: ['quilt', 'leather', 'leather.2'],
    legL: ['trousers', 'quilt'], legR: ['trousers', 'quilt'], kneeL: ['trousers', 'leather', 'iron'], kneeR: ['trousers', 'leather', 'iron'],
  };
MODEL_DEFS.hollowSoldier = {
  faction: 'hollowed', budget: 'enemy', fit: 1.04,
  proportions: { shoulderX: 0.32, torsoW: 0.21, torsoD: 0.14, armR: 0.06, legR: 0.092, headR: 0.118, handR: 0.052, footLen: 0.28 },
  limbs: { armL: { len: 1.04 }, legL: { thick: 0.97 } },
  posture: { chest: [0.16, 0, 0.03], neck: [0.22, 0, -0.04], head: [0.0, 0, 0.08], elbowL: [-0.14, 0, 0], elbowR: [-0.3, 0, 0] },
  // (pass 162, the cel look carried to the enemies) bold flat colour in three values, as the bosses have: the gambeson
  // the light mass (ochre-olive), the trousers a deep madder, the leather near-black accents; the helm, cops and sword
  // banded as steel with a glint. Low decay: the grime broke the flat fills into mud, and the whole figure read as one
  // rust-brown beside the bosses' black-and-red and black-and-white (audit frames, pass 162).
  materials: {
    skin: { tex: 'rotSkin', tint: 0xa49a7c, decay: 0.45 },
    quilt: { tex: 'quiltedGambeson', tint: 0xb4b06c, decay: 0.3 },
    trousers: { tex: 'rottenCloth', tint: 0x8c2c22, decay: 0.35 },
    leather: { tex: 'crackedLeather', tint: 0x3a2a20, decay: 0.4 },
    strap: { tex: 'crackedLeather', tint: 0x4a3426, decay: 0.4 },
    iron: { tex: 'dentedSteel', tint: 0xb4b8be, decay: 0.35, double: true, steel: true },
    blade: { tex: 'dentedSteel', tint: 0xc8ccd2, decay: 0.3, steel: true },
    eye: { glow: 0xffb050 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  parts: Object.entries(piecesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `hollow:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 }))),
  weapon: { use: 'ruinedSword', slots: { blade: 'blade', grip: 'leather', guard: 'iron' } },
  edgeTell: { slot: 'blade', size: 0.45, along: 0.75 },   // (pass 162) the wind-up glows on the sword's edge, not over the body
  // (pass 162) waist, neck, shoulders, elbows, hips and knees bend as one body, not as a doll's parts (the Captain's, pass 118)
  softJoints: { chest: 0.12, neck: 0.06, armL: 0.1, armR: 0.1, elbowL: 0.08, elbowR: 0.08, legL: 0.11, legR: 0.11, kneeL: 0.08, kneeR: 0.08 },
  anim: {
    attackMul: 1,
    idle: { breathRate: 1.3, breath: 0.025, headDrift: 0.1, sway: 0.03, twitch: 0.4 },
    walk: { twist: 0.18, roll: 0.06, headNod: 0.06, elbow: 0.5, drag: 0.35 },
    flinch: { head: 1, chest: 1, arms: 1 },
    death: { buckle: 1, slump: 1 },
  },
  eyes: { color: 0xffb050, size: 0.013, spread: 0.048, at: [0, 0.095, 0.1] },
};
}

// The player: a worn wanderer, not a hero. Practical layers (cloth, leather jerkin, a mail skirt, one steel pauldron),
// a hood, a long cape that reacts to movement, a round shield slung on the back, and one faded-red scarf as the accent.
// Reading at the game's camera (PLAN R1; the judges: "a small brown cloaked blob"): pass 202 dyed hood and cape cobalt,
// and Aleix turned it down ("Why the player blue though? I think it looks weird."). Pass 206 keeps him in earth tones and
// makes him read by value and light instead: an undyed bone-wool hood and mantle (the lightest thing on him, and what the
// camera sees first, from behind and above), a sand cape a step darker with a dark umber hem as its edge, a rust scarf,
// a plain wood shield, and the rim light at 1.8x (`rim`): the old dark browns sat in the arenas' own floor values.
// The back view matters most: hood, cape and the round shield make the silhouette from behind.
// v7.21: built in Blender (tools/blender/wanderer.py, packed into js/baked/wanderer.js), one rigid piece per bone named
// <bone>__<material slot>[.n]: a deep hood and shoulder mantle, the wound scarf drawn over the face, a quilted gambeson
// under a leather cuirass, a mail skirt under a split coat, a domed iron pauldron with lames, vambraces, tall boots, the
// cape in three bands on the cloth springs and the planked shield. Only the longsword is still built here.
{
  const piecesOf = {
    spin: ['cloth', 'mail', 'coat', 'strap', 'leather', 'iron'], chest: ['cloth', 'leather', 'hood', 'strap', 'strap.2', 'wood', 'iron'],
    neck: ['scarf'], head: ['skin', 'scarf', 'hood'], armL: ['cloth', 'iron', 'iron.2'], armR: ['cloth', 'leather'],
    elbowL: ['cloth', 'leather', 'strap', 'leather.2'], elbowR: ['cloth', 'leather', 'strap', 'leather.2'],
    legL: ['cloth', 'coat'], legR: ['cloth', 'coat'], kneeL: ['cloth', 'leather', 'strap'], kneeR: ['cloth', 'leather', 'strap'],
    capeA: ['cape'], capeB: ['cape'], capeC: ['capeHem'], scarfTail: ['scarf'],
  };
MODEL_DEFS.wanderer = {
  faction: 'wanderer', budget: 'player', fit: 1.0, limbSides: 8, rim: 1.8,
  proportions: { shoulderX: 0.3, torsoW: 0.19, torsoD: 0.12, armR: 0.054, legR: 0.075, headR: 0.118, handR: 0.05, footLen: 0.28 },
  limbs: { armR: { thick: 1.0 }, armL: { thick: 1.05 } },
  posture: { chest: [0.14, 0, 0], neck: [0.1, 0, 0], head: [0.04, 0, 0], elbowL: [-0.15, 0, 0], elbowR: [-0.28, 0, 0] },
  materials: {
    skin: { tex: 'paleSkin', tint: 0x8f867a, decay: 0.4, size: 512 },
    cloth: { tex: 'rottenCloth', tint: 0x6a6252, decay: 0.45, size: 512 },
    hood: { tex: 'archerCanvas', tint: 0xc0ae88, decay: 0.35, double: true },
    cape: { tex: 'archerCanvas', tint: 0x9a8462, decay: 0.4, size: 512, double: true },
    capeHem: { tex: 'tatteredFabric', tint: 0x4a3628, decay: 0.5, size: 512, double: true },
    leather: { tex: 'crackedLeather', tint: 0x5e6860, decay: 0.5, size: 512 },
    mail: { tex: 'dentedSteel', tint: 0x6c7078, decay: 0.7 },
    iron: { tex: 'dentedSteel', tint: 0x8a8e94, decay: 0.55 },
    wood: { tex: 'barkMoss', tint: 0x9a7a52, decay: 0.15 },
    blade: { tex: 'dentedSteel', tint: 0xa0a4aa, decay: 0.4, size: 512 },
    scarf: { tex: 'rottenCloth', tint: 0xa83a22, decay: 0.4, double: true },
    coat: { tex: 'rottenCloth', tint: 0x5c5646, decay: 0.5, size: 512, double: true },
    strap: { tex: 'crackedLeather', tint: 0x3e3428, decay: 0.55 },
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  bones: {
    capeA: { parent: 'chest', at: [0, 0.55, -0.235] },
    capeB: { parent: 'capeA', at: [0, -0.4, 0] },
    capeC: { parent: 'capeB', at: [0, -0.4, 0] },
    scarfTail: { parent: 'neck', at: [0.04, 0.0, -0.09] },
  },
  parts: Object.entries(piecesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.28 }))),
  weapon: { use: 'wandererLongsword', slots: { blade: 'blade', grip: 'strap', guard: 'iron' } },
  anim: {
    idle: { breathRate: 1.6, breath: 0.018, headDrift: 0.04, sway: 0.015, twitch: 0 },
    walk: { twist: 0.12, roll: 0.04, headNod: 0.03, elbow: 0.3, drag: 0 },
    flinch: { head: 1, chest: 1, arms: 1 },
    death: { buckle: 1, slump: 1 },
    // Damped harder since pass 92: out of a dash the cape falls back in a beat instead of flying like a flag. Pass 94:
    // the long cape swings out at most `max` rad from the back all told (more toward its hem, so it curves), so a
    // dash trails it instead of holding it out like a board.
    cloth: [{ bone: 'capeA', gain: 0.09, k: 38, damp: 7, flutter: 0.035, max: 0.25 }, { bone: 'capeB', gain: 0.07, k: 34, damp: 6.4, flutter: 0.05, max: 0.4 },
            { bone: 'capeC', gain: 0.06, k: 30, damp: 5.8, flutter: 0.07, sideways: 1.2, max: 0.55 },
            { bone: 'scarfTail', gain: 0.14, k: 55, damp: 4, flutter: 0.08 }],
  },
};
}

// The young pirate (pass 246, PLAN S4): the player in Story and Boss Rush, the world card's figure
// (docs/story/world/00-player.png) built in Blender (tools/blender/young_pirate.py, packed into js/baked/young-pirate.js),
// one piece per bone named pirate:<bone>__<slot>. His dad's coat too big for him, to the shins, in a muted tan with dark cuffs (earth
// tones: Aleix turned the blue down, docs/rejected.csv 202), a cream shirt in its open front, a broad belt with a big gold
// buckle, a black-brown tricorn too big for him, knee boots; the cutlass in his right fist (a kit weapon from its baked
// pieces, js/baked.js `pirateCutlass`), the dented pot-lid on his left. Flat bold fills, the player's edge light (`rim`).
// The wanderer stays above for the figures built on it (the Ember Twin, the shade clone, Ysolde).
{
  const piecesOf = {
    head: ['skin', 'eye', 'dark', 'hair', 'hat'], neck: ['skin'], chest: ['coat', 'trim', 'shirt'], spin: ['coat', 'trim', 'trousers', 'belt', 'gold'],
    armL: ['coat'], armR: ['coat'], elbowL: ['coat', 'trim', 'skin', 'lid', 'strap'], elbowR: ['coat', 'trim', 'skin'],
    legL: ['trousers'], legR: ['trousers'], kneeL: ['boots'], kneeR: ['boots'],
  };
  MODEL_DEFS.youngPirate = {
    // `rim` 1.1: the edge light that finds him from behind (pass 246's judges; 2.4 washed his colours grey, pass 253)
    // `ink` (pass 324): his own heavier ink line, and the coat a value step darker, so he stands off the decks and sand
    // (4 of 5 judges: the brown coat sank into them); tools/player-contrast-check.cjs
    ink: { width: 0.016, slots: ['coat', 'trim', 'trousers', 'boots', 'hat', 'hair', 'skin', 'shirt', 'belt'] },
    faction: 'pirate', budget: 'player', fit: 1.0, limbSides: 8, rim: 1.1, weaponGlow: 0xc8ccd4,   // (pass 253) the cutlass silver from behind too; brighter (pass 259): edge-on it read as a dark line
    proportions: MODEL_DEFS.wanderer.proportions, limbs: MODEL_DEFS.wanderer.limbs,
    posture: { chest: [0.1, 0, 0], neck: [0.06, 0, 0], head: [0.02, 0, 0], elbowL: [-0.15, 0, 0], elbowR: [-0.28, 0, 0] },
    materials: {
      // (pass 253) one clean saddle brown (Aleix: "keep the current brownish color"): a tint gives the hue only, the
      // texture's base the value (js/textures.js); the old olive tint on dark leather read muddy. The card's blue: tint 0x2f6fd6.
      coat: { tex: 'rottenCloth', tint: 0xc08a58, decay: 0, value: 0.4 },
      trim: { tex: 'crackedLeather', tint: 0x3a2010, decay: 0 },
      shirt: { tex: 'abbeyLinen', tint: 0xfff2d8, decay: 0 },
      trousers: { tex: 'oathLinen', tint: 0xc08a4c, decay: 0, value: 0.45 },   // (pass 253) the card's tan, lighter than the coat
      belt: { tex: 'crackedLeather', tint: 0x241410, decay: 0 },
      gold: { tex: 'wornGilt', tint: 0xf6c850, decay: 0 },
      boots: { tex: 'ashSoot', tint: 0x3a2214, decay: 0 },
      skin: { tex: 'paleSkin', tint: 0xffb486, decay: 0 },
      eye: { tex: 'abbeyLinen', tint: 0xffffff, decay: 0 },   // (pass 253) white, as the card's: grey canvas read as a dark mask in the hat's shade
      dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
      hair: { tex: 'ashSoot', tint: 0x6e3a1a, decay: 0 },
      hat: { tex: 'ashSoot', tint: 0x221610, decay: 0, rim: 0.3 },   // (pass 253) dark as the card's: the edge light greyed it
      lid: { tex: 'abbeyLinen', tint: 0xf4f6fa, decay: 0, rim: 0.5, steel: true, lift: 0.35 },   // (pass 253) the card's big white lid
      strap: { tex: 'crackedLeather', tint: 0x5a321c, decay: 0.2 },
      blade: { tex: 'dentedSteel', tint: 0xdce0e8, decay: 0.1, rim: 1.2, steel: true },   // the brightest thing on him; (pass 253) a full edge light and steel's glint, so it reads silver from behind him, not a black stick
      brass: { tex: 'wornGilt', tint: 0xe0a848, decay: 0 },
      grip: { tex: 'crackedLeather', tint: 0x4a2a18, decay: 0.2 },
    },
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    bones: {},
    parts: Object.entries(piecesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `pirate:${bone}__${s}`, bone, slot: s, tile: 0.3 }))),
    softJoints: { chest: 0.3, neck: 0.08, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.16, legR: 0.16, kneeL: 0.12, kneeR: 0.12 },
    skirt: { from: 0.86, to: 0.1, take: 0.85, width: 0.1 },   // the long coat moves as cloth over his legs (bodykit, pass 239)
    weapon: { use: 'pirateCutlass', slots: { blade: 'blade', grip: 'grip', guard: 'brass' } },
    eyes: null,
    anim: {
      idle: { breathRate: 1.6, breath: 0.018, headDrift: 0.04, sway: 0.015, twitch: 0 },
      walk: { twist: 0.12, roll: 0.04, headNod: 0.03, elbow: 0.3, drag: 0 },
      flinch: { head: 1, chest: 1, arms: 1 }, death: { buckle: 1, slump: 1 }, cloth: [],
    },
  };
}

// Ysolde of Corvel (v5.1, js/lore.js): the one friendly soul. Unarmed and slight, a long blue-grey shawl worn as a
// hood and trailing down the back, a bellwright's leather apron, rope still round both wrists. No eyes glow: she is
// the only figure in the game whose face is just a face. Built on the wanderer so the shawl moves like the cape.
MODEL_DEFS.ysolde = {
  extends: 'wanderer', faction: 'wanderer', budget: 'enemy', limbSides: 6, rim: 1,   // the wanderer's 1.8 is his alone
  proportions: { shoulderX: 0.27, torsoW: 0.165, torsoD: 0.11, armR: 0.044, legR: 0.066, headR: 0.112, handR: 0.044, footLen: 0.25 },
  limbs: {},
  posture: { chest: [0.2, 0, 0], neck: [0.16, 0, 0], head: [0.06, 0, 0], elbowL: [-0.5, 0, 0], elbowR: [-0.5, 0, 0] },
  materials: {
    skin: { tex: 'paleSkin', tint: 0xb8a690, decay: 0.3 },
    dress: { tex: 'rottenCloth', tint: 0x5a5048, decay: 0.5 },
    shawl: { tex: 'rottenCloth', tint: 0x5a6a7a, decay: 0.45, double: true },
    shawlHem: { tex: 'tatteredFabric', tint: 0x52606e, decay: 0.55, double: true },
    leather: { tex: 'crackedLeather', tint: 0x7a5a3e, decay: 0.45 },
    rope: { tex: 'rottenCloth', tint: 0xa89870, decay: 0.6 },
    iron: { tex: 'rustedIron', tint: 0x8a7a6a, decay: 0.5 },
  },
  body: { torso: 'dress', pelvis: 'dress', arms: 'dress', legs: 'dress', head: 'skin', neck: 'skin', hands: 'skin', feet: 'leather' },
  bones: {
    capeA: { parent: 'chest', at: [0, 0.5, -0.2] },
    capeB: { parent: 'capeA', at: [0, -0.38, 0] },
    capeC: { parent: 'capeB', at: [0, -0.38, 0] },
  },
  parts: [
    { use: 'tunic', slot: 'dress', bone: 'spin' },
    { use: 'jerkin', slot: 'leather', bone: 'chest' },
    { use: 'belt', slot: 'leather', bone: 'spin' },
    { use: 'pouch', slot: 'leather', bone: 'spin', x: 0.18, z: 0.08 },
    { use: 'flask', slot: 'iron', bone: 'spin', x: -0.19, z: 0.07 },   // a small hand-bell at her belt
    { use: 'hood', slot: 'shawl', bone: 'head', size: 1.08, tail: 0.5, close: 0.1 },
    { use: 'scarf', slot: 'shawl', bone: 'neck' },
    { use: 'wraps', slot: 'rope', bone: 'elbowL', from: 0.2, to: 0.27, radius: 0.04, count: 2 },
    { use: 'wraps', slot: 'rope', bone: 'elbowR', from: 0.2, to: 0.27, radius: 0.04, count: 2 },
    { use: 'capeSegment', slot: 'shawl', bone: 'capeA', w0: 0.46, w1: 0.56, len: 0.38, bow: 1.0 },
    { use: 'capeSegment', slot: 'shawl', bone: 'capeB', w0: 0.56, w1: 0.6, len: 0.38, bow: 0.8 },
    { use: 'capeSegment', slot: 'shawlHem', bone: 'capeC', w0: 0.6, w1: 0.62, len: 0.3, bow: 0.7, ragged: true, seed: 8 },
  ],
  weapon: null,
  anim: {
    idle: { breathRate: 1.4, breath: 0.022, headDrift: 0.06, sway: 0.02, twitch: 0 },
    cloth: [{ bone: 'capeA', gain: 0.08, k: 38, damp: 4.2, flutter: 0.03 }, { bone: 'capeB', gain: 0.07, k: 34, damp: 3.6, flutter: 0.05 },
            { bone: 'capeC', gain: 0.06, k: 30, damp: 3.2, flutter: 0.07, sideways: 1.0 }],
  },
};

// Variants: a stronger version of any model, chosen per placement in a level ({ enemy: 'knight', variant: 'elite', ... }).
// Visibly different, not just a recolour: darker and more worn materials, spikes on both shoulders and horns on the head
// (on the model's first metal slot), brighter eyes, a slightly larger frame and a faint pulsing aura.
const MODEL_VARIANTS = {
  elite: {
    darken: 0.72, decayAdd: 0.1, eyeBoost: 1.5, scale: 1.06,
    metalSlots: ['plate', 'iron', 'bronze', 'mail', 'rust', 'bone'],
    parts: [{ use: 'spikes', bone: 'armL', size: 1.2 }, { use: 'spikes', bone: 'armR', size: 1.2, side: -1 }, { use: 'horns', bone: 'head', size: 0.8 }],
    aura: { color: null, size: 2.8, opacity: 0.2 },   // colour: the model's eye colour unless set
  },
};
