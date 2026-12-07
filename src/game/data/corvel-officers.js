// Moved from js/data/corvel-officers.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
import { MODEL_DEFS } from './models.js';
import { ATTACK_POSES } from './attack-poses.js';
// ============================================================================
// Corvel's special foes (pass 311; docs/level1-rebuild.md, Aleix 2026-12-04: "2 special enemy types (across some
// battles), then 1 more special elite enemy, then repeat the 2 special enemy types ..., then the boss"; "few special
// enemy types, and repeat them ... they take from the boss"; "spamming special enemies that just have the same attacks
// over and over again can feel boring"). Two types fought all over the island and one elite, each with a kit of
// smaller versions of Captain Brann's moves (js/data/bosses/pillager-captain.js), different between them:
//   Harpooner        lanky, reach. Jab (quick), Harpoon Charge (from afar; parry), Reel In (roll the low hook, parry
//                    the chop), Off My Deck! (at his back), No Drinking on Deck! (heal in his sight). A jab branches:
//                    a late second jab, the charge if you backed off, the butt if you went round him.
//   Pillager Brute   a wall behind a house door (corvel-crew.js's figure). Door Bash (quick; parry), a second bash
//                    late, Door Charge (Brann's charge; parry), Door Slam (Drop Anchor!, held at random; roll), Swing
//                    the Door (Hard to Port!: one full turn; roll or jump), and the door swung round at his back.
//   First Mate Odo   the elite: a broad bosun of a man with a boarding axe, Brann's own first mate but not his double.
//                    Chop (quick), its late second, Cut the Rigging (three, the third held), Hard to Port! (both ways),
//                    Boarding Leap (roll it late), String Him Up! (the free hand: roll it), Off My Deck!.
// Pace by pass 308's numbers (2026-12-04): a quick attack's wind-up 0.45-0.6 s, recovery 0.6-0.8; a heavy's 0.9-1.3,
// recovery 1.0-1.4; 1.2-2 s between attacks; each follow-up's wind-up 0.35 s or more. `noRepeat: 1`: never the same
// move twice in a row. Placed by js/levels/corvel-foes.js. Loaded after the Captain's file (his poses) and the crew's.
{
  const flat = (tex, tint) => ({ tex, tint, decay: 0 });
  const RED = 0xd8402a, GOLD = 0xf2c45a, BLACK = 0x1c2029, WHITE = 0xf4ecd8, NAVY = 0x23407a;

  // (pass 314, BACKLOG pass 311: the duelist's frame recoloured, a judge's "stick-figure mannequin", 4/10) The Harpooner,
  // his own Blender figure (tools/blender/harpooner.py, js/baked/corvel-foes.js) built as Brann's crew are: lanky, a gaunt
  // hooked-nose face and a drooping moustache under a black whaler's cap, a long queue, a striped shirt under a short red
  // jacket, Brann's gold sash, a coil of line across his chest, sea-green sailor's trousers; the harpoon in both hands
  // (`grip`, Rig.holdHaft; `held`: in his guard too), the butt behind his right fist, his left hand well up the shaft
  // (a judge: "held in one hand near the butt" when the left could take the shaft beside the right).
  const harp = (bone, list) => list.map(s => ({ use: 'baked', mesh: `harp:${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) }));
  MODEL_DEFS.crewHarpooner = {
    faction: 'ashen', budget: 'enemy', fit: 1.0,
    proportions: { shoulderX: 0.3, torsoW: 0.18, torsoD: 0.13, armR: 0.05, legR: 0.08, headR: 0.1, handR: 0.05, footLen: 0.28 },
    // (pass 334, the judges on pass 330: "a stiff mannequin near the player's size", "placeholder") rebuilt as a whaler in
    // yellow oilskins (tools/blender/harpooner.py) on long legs and arms: tall and lean, not a big man scaled up
    stature: { legs: 1.38, arms: 1.22, shoulders: 1.06, waist: 0.84, head: 1.0,   /* (pass 337) head 0.84 to 1: his face read as a blob */ hem: 0.75, thighs: 0.95, neck: 0.07 },
    posture: { chest: [0.05, 0, 0], neck: [0.06, 0, 0], head: [-0.18, 0, 0], elbowL: [-0.5, 0, 0], elbowR: [-0.6, 0, 0] },   // upright, a lean forward of the neck only (the stoop read as a crouch)   // a whaler's stoop, chin up so his face meets the camera (pass 321: -0.06 hid it under the cap)
    materials: {
      skin: { tex: 'paleSkin', tint: 0xb87650, decay: 0.15 },   // (pass 337) a darker weathered face apart from the yellow coat in the town's warm light; (pass 340, the judges on 337: "a dark blob under his hat") a lighter weathered skin (the crew's paleSkin, darker), so his features read in the hat's shadow
      eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
      cap: flat('ashSoot', 0x2a2622),   /* (pass 337, the judges on pass 334: one flat yellow, the face a blob) a black tarred hat over the yellow coat: his face framed between it and the coat */ hair: flat('ashSoot', 0x1a1210),   /* (pass 321) a texture keeps its own brightness and takes only the tint's hue (js/textures.js bake): black on linen drew pale orange */ jacket: flat('abbeyLinen', 0xf0b818), shirt: flat('ashSoot', 0x202a3c), stripe: flat('abbeyLinen', RED),   /* (pass 334) yellow oilskins over a dark jersey */
      sash: flat('abbeyLinen', RED), brass: { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 }, trousers: flat('ashSoot', 0x24303a)   /* (pass 330, both judges: the bright green hip patch pulled the eye off the harpoon) */, boots: flat('ashSoot', 0x1a120e),
      rope: { tex: 'crackedLeather', tint: 0x6a4020, decay: 0.1 }, wood: { tex: 'paviseWood', tint: 0xd8a860, decay: 0.1 },
      iron: { tex: 'dentedSteel', tint: 0xd0d4dc, decay: 0.1, steel: true }, rag: flat('abbeyLinen', RED),
      belt: { tex: 'crackedLeather', tint: 0x3a2214, decay: 0.2 }, collar: flat('abbeyLinen', WHITE),   // (pass 337) the belt, cuffs and quiver; the shirt's collar
    },
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    parts: Object.entries({
      head: ['skin', 'eye', 'dark', 'hair', 'cap', 'brass'], neck: ['skin'], chest: ['shirt', 'jacket', 'brass', 'rope', 'rag', 'stripe', 'collar', 'belt', 'wood', 'iron'],
      spin: ['shirt', 'jacket', 'sash', 'trousers', 'wood', 'iron', 'rope', 'belt', 'brass'], armL: ['jacket'], armR: ['jacket'], elbowL: ['jacket', 'skin', 'belt'], elbowR: ['jacket', 'skin', 'belt'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['trousers', 'boots'], kneeR: ['trousers', 'boots'], weapon: ['wood', 'iron', 'rope', 'rag'],
    }).flatMap(([bone, list]) => harp(bone, list)),
    softJoints: { chest: 0.3, neck: 0.1, armL: 0.15, armR: 0.15, elbowL: 0.12, elbowR: 0.12, legL: 0.15, legR: 0.15, kneeL: 0.12, kneeR: 0.12 },
    skirt: { from: 0.68, to: 0.3, take: 0.85, width: 0.12 },   // (pass 334) to the coat's new hem   // (pass 330) his long coat's tails move as cloth over his thighs (bodykit, as the Roof Rat's), from below the reel (rigid, 0.71 m up)
    weapon: null, eyes: null,
    grip: { span: [0.3, 0.75], gap: 0.3, held: true, rest: [-0.7, 0.75, 0] },   // at rest the head raised high before him and across, so it reads past his body from behind you
    weaponRest: -0.4,
    weaponFloor: { at: 1.86, r: 0.05 },   // (pass 334) the longer harpoon's head   // the barbed head comes down on the stones in the Reel In's reap and rests there (tools/weapon-probe.cjs: it sank 0.43 m)
    edgeTell: { slot: 'iron', size: 0.55, along: 0.95 },   // the wind-up glints on the barbed head
    anim: { attackMul: 1, idle: { breathRate: 1.3, breath: 0.025, headDrift: 0.08, sway: 0.03, twitch: 0.1 },
      walk: { twist: 0.18, roll: 0.06, headNod: 0.06, elbow: 0.3, drag: 0 }, flinch: { head: 1, chest: 1, arms: 0.6 }, death: { buckle: 1, slump: 1 } },
  };
  // First Mate Odo: the executioner's broad bare-armed frame as a bosun: navy breeches and sleeves, a white shirt, Brann's
  // red sash and gold trim, a black beard and hair; a boarding axe. Bigger than the two types, smaller than his Captain,
  // and nothing of the Captain's coat, hat or bill, so he reads as his own man. (pass 314, BACKLOG pass 311: "his one-handed
  // grip at the haft's end reads weightless") The axe is Blender's now (tools/blender/mate_axe.py), long-hafted and
  // bearded, held in both hands as Brann holds his bill (`grip`), in his guard too.
  const X = MODEL_DEFS.ashExecutioner;
  const ODO_DROP = new Set(['chest__plumage.1', 'chest__plumage.2', 'cloakB__plumage', 'spin__plumage', 'armL__plumage', 'armR__plumage',
    'legL__darkLeather', 'legR__darkLeather', 'kneeL__darkLeather', 'kneeR__darkLeather', 'kneeL__darkLeather.1', 'kneeR__darkLeather.1',
    'kneeL__iron', 'kneeR__iron'].map(n => 'exec:' + n));
  const ODO_BODY = [['chest', 'coat'], ['chest', 'trim'], ['chest', 'trim.1'], ['armL', 'coat'], ['armL', 'trim'], ['armR', 'coat'], ['armR', 'trim'],
    ['spin', 'coat'], ['spin', 'trim'], ['legL', 'sleeve'], ['legR', 'sleeve'], ['kneeL', 'darkLeather'], ['kneeR', 'darkLeather']];
  MODEL_DEFS.crewMate = {
    extends: 'ashExecutioner',
    materials: { ...X.materials,
      skin: { tex: 'rotSkin', tint: 0x8a5034, decay: 0.15 }, scarf: flat('abbeyLinen', RED), hair: flat('ashSoot', BLACK), plumage: flat('abbeyLinen', 0x2c58c0), coat: { tex: 'abbeyLinen', tint: 0x2c58c0, decay: 0.2 },   // (pass 334, the judges on pass 330: "a dark lump", the kerchief and beard unread) a bright red kerchief over a cobalt mantle: three bold blocks, apart from the yellow Harpooner and the striped Brute
     
      // (pass 321, the judge: "a flat royal-blue blob") a texture keeps its own brightness and takes the tint's hue only
      // (js/textures.js bake): navy on pale linen drew cobalt; on the darker leather it is navy
      sleeve: flat('crackedLeather', NAVY), sash: flat('abbeyLinen', RED), cord: flat('wornGilt', GOLD), skirt: flat('crackedLeather', NAVY),
      trim: flat('wornGilt', GOLD), leather: flat('crackedLeather', 0x3a2214), darkLeather: flat('ashSoot', 0x1a120e),
      blade: { tex: 'dentedSteel', tint: 0xdde2ea, decay: 0.1, steel: true }, haft: { tex: 'paviseWood', tint: 0x7a4a26, decay: 0.15 }, iron: flat('ashSoot', 0x24262c),
    // (pass 321, the judges on pass 314: "faces remain the giveaway") his own head (tools/blender/odo.py) for the
    // executioner's patched one: a bald dome, big white eyes glaring under heavy black brows, a braided black beard.
    // (pass 330, the judges on pass 321: "an orange ball") a carved head under a red kerchief, the skin a darker value
    // (a texture keeps its own brightness: the pale execSkin drew orange; rotSkin is darker), the beard black below.
    eye: { tex: 'archerCanvas', tint: 0xffffff, decay: 0 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 }, brass: { tex: 'wornGilt', tint: 0xf2b040, decay: 0, rim: 0.4 } },
    // (pass 337, the judges on pass 334: "the fringe looks noisy", "legs too thin") the executioner's feathered leaf-scales
    // (hauberk rows, lapels, mantle, peplum, pauldrons) and his thin cuisses and boots give way to Odo's own clean cobalt
    // coat, gold-edged shoulder caps, a short coat skirt, thick breeches and heavy cuffed boots (tools/blender/odo_body.py)
    parts: [...X.parts.filter(p => p.bone !== 'head' && !ODO_DROP.has(p.mesh)),
      ...ODO_BODY.map(([bone, s]) => ({ use: 'baked', mesh: `odob:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 })),
      ...['skin', 'eye', 'dark', 'hair', 'trim', 'scarf'].map(s => ({ use: 'baked', mesh: `odo:head__${s}`, bone: 'head', slot: s === 'trim' ? 'brass' : s, tile: 0.42 })),
      ...['blade', 'haft', 'iron', 'leather', 'sash'].map(s => ({ use: 'baked', mesh: `mateaxe:weapon__${s}`, bone: 'weapon', slot: s, tile: 0.42, weapon: true }))],
    weapon: null, eyes: null,
    posture: { ...X.posture, head: [-0.12, -0.05, 0] },   // chin up: his face to the camera
    stature: { head: 1.32, shoulders: 1.1, arms: 1.04 },   // (pass 334) a big head on a broad frame: his face, kerchief and beard read at the game camera
    grip: { span: [0.2, 0.44], gap: 0.2, held: true, rest: [-0.6, 0.95, 3.14] },   // the right fist low by the knob, the left up the haft; at rest slanted up across him, the head out past his left shoulder
    weaponRest: -0.9,
    weaponFloor: { at: 0.72, r: 0.1 },   // the head's root stays on the stones when the leap lands; the edge may bite (it sank 0.52 m)
    edgeTell: { slot: 'blade', size: 0.6, along: 0.85 },
  };

  // (pass 321, the judges on pass 314: 4-5/10, "a hunched lump the player's height", the face unread, the door "a flat
  // board") Corvel's Brute in his own figure (tools/blender/door_brute.py): the plain Brute's (Old Hob's and the crew
  // yard's) grown to a gorilla's frame, a spiked iron pauldron, glaring eyes, and a bigger door ringed in iron and
  // spiked through. The game scales him past the Harpooner (DOOR_BRUTE.scale).
  const PB = MODEL_DEFS.pillagerBrute;
  MODEL_DEFS.crewDoorBrute = { ...PB,
    posture: { ...PB.posture, head: [-0.32, 0, 0] },
    stature: { head: 1.15, shoulders: 1.1 },   // (pass 334) his face bigger over the door, the hulk's shoulders broader   // the hunch kept, the chin up: the plain Brute's head looks at the floor and hides his face from the camera
    // (pass 321) a texture keeps its own brightness and takes only the tint's hue (js/textures.js bake): the plain Brute's
    // dark tints on pale linen and pale skin drew a salmon body and a skin-coloured beard ("an orange lump"). Dark bases.
    // (pass 334, the judges on pass 330: "a red mass behind a flat door") white bands on his red waistcoat; the door painted
    // a brighter blue (a texture keeps its own brightness: the dark wood drew navy), five planks over a dark backing, an arched top, a barred window
    materials: { ...PB.materials, skin: { tex: 'rotSkin', tint: 0x9a6040, decay: 0.15 }, beard: { tex: 'ashSoot', tint: 0x2a1a12, decay: 0 },
      stripe: flat('abbeyLinen', WHITE),
      // (pass 337, the judges on pass 334: "a flat, overly bright blue door, no grain") weathered grained wood: faded blue-grey
      // paint on some planks, bare grey-brown on the others; the bands dark iron with a steel glint
      door: { tex: 'paviseWood', tint: 0x8ea2b4, decay: 0.45 }, door2: { tex: 'churchPlank', tint: 0xb4a490, decay: 0.45 },
      iron: { tex: 'ashSoot', tint: 0x3a3e46, decay: 0.1, steel: true, rim: 0.35 } },
    parts: PB.parts.map(p => ({ ...p, mesh: p.mesh.replace(/^brute:/, 'dbrute:') })).concat([{ use: 'baked', mesh: 'dbrute:armR__iron', bone: 'armR', slot: 'iron', tile: 0.42 },
      { use: 'baked', mesh: 'dbrute:chest__stripe', bone: 'chest', slot: 'stripe', tile: 0.42 }, { use: 'baked', mesh: 'dbrute:elbowL__door2', bone: 'elbowL', slot: 'door2', tile: 0.42 }]),
  };

  // The Harpooner's jab: the shaft drawn back low at his hip, then both arms driven out straight, the head at your chest.
  const drawn = { crouch: 0.18, legL: [-0.45, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.5, 0], chest: [0, -0.25, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
    armR: [-0.3, 0, -0.2], elbowR: [-1.3, 0, 0], armL: [-0.9, 0, -0.3], elbowL: [-0.8, 0, 0], haft: [0.12, 0.6, 0] };
  const jabbed = { crouch: 0.16, lean: 0.22, legL: [-0.75, 0, 0], kneeL: [0.4, 0, 0], legR: [0.55, 0, 0], spin: [0, 0.35, 0], chest: [0.05, 0.1, 0], neck: [0, -0.2, 0], head: [0, -0.2, 0],
    armR: [-1.3, 0, 0.1], elbowR: [-0.2, 0, 0], armL: [-1.35, 0, -0.2], elbowL: [-0.25, 0, 0], haft: [0.14, -0.6, 0] };
  // (pass 314, the judge: "the harpoon becomes a stub", "the thrust points off to the side") the haft's yaw is in the chest's
  // heading, which the hips' and chest's twist turn: each key turns it back by that twist, so the head drives at you.
  ATTACK_POSES.harpoonJab = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.05 },
    hits: [{ windup: drawn, strike: jabbed, follow: { ...jabbed, lean: 0.26, crouch: 0.18 } }] };
  // The Harpoon Charge: drawn right back, low over his back foot, then the whole reach of him behind the head as he runs in.
  const cocked = { ...drawn, crouch: 0.26, lean: -0.05, legL: [-0.55, 0, 0], legR: [0.6, 0, 0], spin: [0, -0.7, 0], chest: [-0.05, -0.3, 0],
    armR: [0.1, 0, -0.25], elbowR: [-1.4, 0, 0], armL: [-1.1, 0, -0.35], elbowL: [-0.6, 0, 0], haft: [-0.05, 0.85, 0] };
  const lunged = { ...jabbed, crouch: 0.2, lean: 0.3, legL: [-0.9, 0, 0], kneeL: [0.55, 0, 0], legR: [0.65, 0, 0], spin: [0, 0.45, 0], chest: [0.08, 0.15, 0],
    armR: [-1.45, 0, 0.15], elbowR: [-0.05, 0, 0], armL: [-1.5, 0, -0.2], elbowL: [-0.1, 0, 0], haft: [0.12, -0.8, 0] };
  // Reel In: the harpoon laid out low on his right, the barbs at your shins, swept across before him (the reap); then
  // heaved up over his head and driven down where it leaves you. (a judge, on Agathe's scythe keys: "the harpoon points away")
  const laidLow = { crouch: 0.34, lean: 0.25, legL: [-0.4, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.7, 0], chest: [0.15, -0.25, 0], neck: [0, 0.35, 0], head: [0.1, 0.4, 0],
    armR: [-0.5, 0, -0.5], elbowR: [-0.3, 0, 0], armL: [-0.8, 0, -0.2], elbowL: [-0.6, 0, 0], haft: [0.35, 0.35, 0] };
  const reaped = { crouch: 0.4, lean: 0.35, legL: [-0.7, 0, 0], kneeL: [0.4, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.5, 0], chest: [0.3, 0.2, 0], neck: [0, -0.2, 0], head: [0.1, -0.25, 0],
    armR: [-1.0, 0, 0.4], elbowR: [-0.1, 0, 0], armL: [-0.7, 0, 0.4], elbowL: [-0.4, 0, 0], haft: [0.4, -0.55, 0] };
  const reelUp = { crouch: 0.1, lean: -0.15, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], chest: [-0.25, 0, 0], head: [-0.05, 0, 0],
    armR: [-2.7, 0, 0.1], elbowR: [-0.7, 0, 0], armL: [-2.5, 0, -0.15], elbowL: [-0.8, 0, 0], haft: [-1.9, 0, 0] };
  const speared = { crouch: 0.3, lean: 0.45, legL: [-0.8, 0, 0], legR: [0.5, 0, 0], chest: [0.35, 0, 0], head: [0.1, 0, 0],
    armR: [-1.1, 0, 0], elbowR: [-0.05, 0, 0], armL: [-1.0, 0, -0.1], elbowL: [-0.2, 0, 0], haft: [0.45, 0, 0] };
  ATTACK_POSES.harpoonReel = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08 },
    hits: [{ windup: laidLow, strike: reaped, follow: { ...reaped, spin: [0, 0.65, 0] } }, { windup: reelUp, strike: speared, follow: { ...speared, crouch: 0.34 } }] };
  ATTACK_POSES.harpoonCharge = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: cocked, strike: lunged, follow: { ...lunged, lean: 0.34 } }] };
  // Odo's chop: the axe swung up over his right shoulder in both hands, then down across you to his left knee.
  const shouldered = { crouch: 0.12, lean: -0.08, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.5, 0], chest: [-0.1, -0.25, 0], neck: [0, 0.25, 0], head: [0, 0.3, 0],
    armR: [-2.4, 0, -0.4], elbowR: [-0.9, 0, 0], armL: [-1.9, 0, -0.3], elbowL: [-1.0, 0, 0], haft: [-1.4, -0.4, 3.14] };
  const chopped = { crouch: 0.2, lean: 0.3, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, 0.3, 0], chest: [0.25, 0.2, 0], neck: [0, -0.15, 0], head: [0, -0.2, 0],
    armR: [-1.0, 0, 0.3], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, 0.2], elbowL: [-0.3, 0, 0], haft: [0.3, -0.42, 3.14] };   // (a judge: the blade landed beside you) turned back by his twist
  ATTACK_POSES.mateChopPose = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.07 },
    hits: [{ windup: shouldered, strike: chopped, follow: { ...chopped, crouch: 0.24, lean: 0.34 } }] };
  // ... and again, straight overhead: heaved up behind his head, brought down square before him.
  const heaved = { crouch: 0.1, lean: -0.2, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], chest: [-0.3, 0, 0], head: [-0.05, 0, 0],
    armR: [-2.9, 0, 0.1], elbowR: [-0.9, 0, 0], armL: [-2.7, 0, -0.15], elbowL: [-1.0, 0, 0], haft: [-2.4, 0, 3.14] };
  const split = { crouch: 0.26, lean: 0.4, legL: [-0.7, 0, 0], legR: [0.5, 0, 0], chest: [0.35, 0, 0], head: [0.1, 0, 0],
    armR: [-1.0, 0, 0.05], elbowR: [-0.1, 0, 0], armL: [-0.95, 0, -0.05], elbowL: [-0.3, 0, 0], haft: [0.3, 0, 3.14] };
  ATTACK_POSES.mateOverheadPose = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.07 },
    hits: [{ windup: heaved, strike: split, follow: { ...split, crouch: 0.3 } }] };
  // Cut the Rigging, his way: down across you from his right shoulder to his left knee, back up across, then heaved overhead
  // and straight down. (pass 314, the judge: on the Captain's bill keys "the axe sticks out sideways") Each strike's haft
  // is turned back by his twist, so the head crosses before him, at you, not out behind his hip.
  const acrossLow = { crouch: 0.16, lean: 0.2, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.6, 0], chest: [0.15, 0.3, 0], neck: [0, -0.25, 0], head: [0, -0.3, 0],
    armR: [-0.9, 0, 0.7], elbowR: [-0.1, 0, 0], armL: [-0.5, 0, 0.5], elbowL: [-0.6, 0, 0], haft: [0.35, -0.8, 3.9] };
  const acrossUp = { crouch: 0.12, lean: 0.05, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.6, 0], chest: [-0.05, -0.3, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
    armR: [-1.9, 0, -0.6], elbowR: [-0.2, 0, 0], armL: [-1.4, 0, -0.4], elbowL: [-0.6, 0, 0], haft: [-0.6, 0.55, 0.8] };
  ATTACK_POSES.mateCutsPose = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.07 },
    hits: [{ windup: shouldered, strike: acrossLow, follow: { ...acrossLow, crouch: 0.2 } }, { windup: { ...acrossLow, crouch: 0.2 }, strike: acrossUp, follow: { ...acrossUp, crouch: 0.14 } },
      { windup: heaved, strike: split, follow: { ...split, crouch: 0.3 } }] };

  // The Brute's door swung right round: the door arm out flat at his side, wound back, then one whole turn of him.
  // (pass 327) Odo's rally, "All Hands!": the axe hauled up over his head and his chest drawn in (the tell), then flung wide,
  // chest out and head thrown back in the bellow.
  const drawIn = { ...heaved, crouch: 0.22, lean: 0.12, chest: [0.2, 0, 0], head: [0.25, 0, 0] };
  const bellow = { crouch: 0.05, lean: -0.3, legL: [-0.4, 0, 0], legR: [0.35, 0, 0], chest: [-0.45, 0, 0], neck: [-0.2, 0, 0], head: [-0.45, 0, 0],
    armR: [-2.2, 0, 1.1], elbowR: [-0.3, 0, 0], armL: [-2.0, 0, -1.2], elbowL: [-0.4, 0, 0], haft: [-2.2, 0, 3.14] };
  ATTACK_POSES.mateShoutPose = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.08 },
    hits: [{ windup: drawIn, strike: bellow, follow: { ...bellow, lean: -0.34 } }] };

  const doorOut = { crouch: 0.2, lean: 0.1, legL: [-0.3, 0, 0], legR: [0.35, 0, 0], spin: [0, -1.1, 0], chest: [0.1, -0.3, 0], neck: [0, 0.6, 0], head: [0, 0.5, 0],
    armL: [-0.4, 0, -1.25], elbowL: [-0.1, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.0, 0, 0] };
  const doorRound = { ...doorOut, crouch: 0.24, lean: 0.15, spin: [0, 4.2, 0], chest: [0.12, 0.3, 0], neck: [0, 0, 0], head: [0, 0, 0], legL: [0.3, 0, 0], legR: [-0.3, 0, 0] };
  // (pass 330, the judges on pass 321: "a swing stalls") The turn ends on a whole one (2 pi, the guard's own heading), its
  // follow slowing out of the strike's speed: it stopped at 5.2 and the recovery crept 1.1 rad back round over 1.3 s, a
  // stall. The recovery plants him at once (outCubic) and he stands there open, instead of drifting back to his guard.
  ATTACK_POSES.doorWheel = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outQuad', recovery: 'outCubic' },
    hits: [{ windup: doorOut, strike: doorRound, follow: { ...doorRound, spin: [0, 2 * Math.PI, 0] } }] };
  // (pass 386) The Powder Monkey (js/data below): the Torchboy's figure, powder-black where the Torchboy is teal.
  MODEL_DEFS.crewPowderMonkey = { ...MODEL_DEFS.torchboy, materials: { ...MODEL_DEFS.torchboy.materials,
    trousers: flat('ashSoot', 0x2b2f38), shirt: flat('abbeyLinen', RED), pot: flat('ashSoot', 0x5a3a22) } };
}
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const officer = { flinchTime: 0, staggerTime: 1.2, parriedTime: 1.8, noRepeat: 1 };

  const HARPOONER = { ...officer,
    id: 'harpooner', model: 'crewHarpooner', name: 'Harpooner',
    description: 'Brann\'s harpooner. Counter his jabs and charge; jump his low hook, dodge his thrown line. Weak up close.',
    scale: 1.45, bulk: 1.15, radius: 0.52, bodyRadius: 0.68, lean: 0.85, front: 0.3, color: 0xd8402a, weapon: 'spear', idle: 'guard',   // (pass 321, the judge: "the same size as the player") 1.32 to 1.45; (pass 330: "barely taller than the player") 1.48 with a tall hat and a long coat: 3.1 to his hat's crown, the player's figure 1.95 (measured in the game), so 2.8 m to a 1.8 m player; the frames' distance shrank him; (pass 334) 1.45 on his stature's long legs: 3.05 m of body, the tallest of the crew (the Brute is the widest)
    // (pass 393) lean, front: his arms and the harpoon's haft held out before him stood 0.65-0.95 m past his body in the
    // exchange, 0.2-0.4 m at rest (tools/glitch-sweep.cjs --level=corvel, `figure past body`): the player pressed into him
    hp: 200, poise: 100, speed: 3.0, turnRate: 4.5,   // (pass 426) 260 to 200: one special among a crowd now, not a duel
    trackRate: 2.0, approach: 0.3, kite: 0.35,
    cooldown: [1.2, 2.0],
    attacks: [
      // Jab: quick, at reach. It branches: a late second jab, the charge if you backed off, the butt if you went round.
      { id: 'harpJab', signal: 'blue', name: 'Jab', anim: 'stab', pose: 'harpoonJab', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.7, damage: 15, poise: 18, knock: 3, lunge: 2.0, range: 2.9, box: { w: 0.8, h: 1.1, d: 2.6, fwd: 1.5, y: 1.1 },
        followUps: [{ attack: 'harpCharge', if: 'far', chance: 0.45 }, { attack: 'harpJab2', if: 'near', chance: 0.4 }] },
      // The second jab, held a beat longer: it comes only after a jab.
      { id: 'harpJab2', signal: 'blue', name: 'Jab, Again', anim: 'stab', pose: 'harpoonJab', tracking: { rate: 3, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.62, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 17, poise: 20, knock: 4, lunge: 2.2, range: 3.0, box: { w: 0.8, h: 1.1, d: 2.6, fwd: 1.5, y: 1.1 } },
      // Harpoon Charge, smaller: the dash and the spike at full reach. Parry it. (pass 430) From the jab's reach out: it follows
      // a jab you backed out of (`far`), and from 2.9 to 4 m it started outside its own window (the attack-chance test).
      { id: 'harpCharge', signal: 'blue', name: 'Harpoon Charge', anim: 'thrust', pose: 'harpoonCharge', tracking: { rate: 2.6, commit: 0.4 }, markers: glint(0), minRange: 2.9, dash: { speed: 10, from: 0.45 }, chance: 1.4,
        hits: [{ startup: 1.0, active: 0.16, follow: 0.2 }], recovery: 1.1, damage: 20, poise: 40, knock: 6, lunge: 2.5, range: 9, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.7, y: 1.1 } },   // (pass 426) 26 to 20: it took a third of a bar in a crowd
      // (pass 426, freeflow: docs/story/corvel-foes-freeflow.md) Reel In, red and low: the hook laid out behind him, then swept
      // flat through your shins and hauled in. Jump it (shin high, brief); caught, you are dragged to him. Its old parried chop
      // folds into the long recovery: dodged or jumped, he stands there coiling the line, open.
      { id: 'harpReel', signal: 'red', name: 'Reel In', anim: 'sweep', pose: 'harpoonReel', noParry: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.8,
        hits: [{ startup: 0.95, active: 0.16, follow: 0.3, pull: 1.2 }], recovery: 1.6,
        damage: 16, poise: 36, knock: 4, lunge: 0.8, range: 3.6, box: { w: 4.2, h: 0.5, d: 3.0, fwd: 1.8, y: 0.25 } },
      // (pass 327, Aleix: "foes do more than hit") Harpoon Line: from afar, the harpoon cocked back (0.85 s), thrown on its
      // line. (pass 426) Red: dodge it. Caught, you are hauled in to him (`hook`, Player.hookStep) for his jab: a dash or the
      // zip to him cuts the line while he hauls.
      { id: 'harpLine', signal: 'red', name: 'Harpoon Line', anim: 'thrust', pose: 'harpoonCharge', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, minRange: 3.5, chance: 1.1,
        hits: [{ startup: 0.85, active: 0.14, follow: 1.0, hook: { time: 1.2, speed: 6.5, stop: 2.0 } }], recovery: 0.9, damage: 8, poise: 20, knock: 0, lunge: 0, range: 8.5,
        box: { w: 1.0, h: 1.6, d: 7.4, fwd: 4.6, y: 1.1 }, followUps: [{ attack: 'harpJab2', if: 'near', chance: 0.8 }] },
      // (pass 426) his Off My Deck! (the butt at your back: the vault is a verb now) and No Drinking on Deck! (flasks are gone) went.
    ],
  };

  // The Pillager Brute as Corvel's second type: his figure and his door, his old bash, charge and slam, and two more of
  // the Captain's moves done with a door. Old Hob (Gull Rock) and the crew yard keep the plain Brute.
  const BRUTE = ENEMY_BY_ID.pillagerBrute;
  // (pass 327) The door really blocks from the front (the clang, pass 316) and a careless string of `after` blows into it
  // is answered with the Shield Bash: the door drawn back (0.6 s, a glint), driven into you (a stagger); its long recovery
  // with the door down is the punish. Answers: go round it, break it with a heavy, or bait the bash, deflect or roll it, and hit.
  const DOOR_BRUTE = { ...BRUTE, ...officer, guard: { ...BRUTE.guard, bash: { after: 3, gap: 2.0, hold: 2.0 } },
    id: 'doorBrute', model: 'crewDoorBrute', name: 'Pillager Brute',
    description: 'A wall behind a house door: blows clang off it, and three earn a bash. Go round it or heavy it; roll the slam.',
    scale: 1.8, radius: 0.8, bodyRadius: 1.24, lean: 0.8, front: 0.5,   // (pass 393) lean 0.52 -> 0.8: the door's swing pressed into a rolling player. (pass 330) front: the door before him stops at the player in every state (tools/door-probe.cjs)
      // (pass 321) a head over the Harpooner (his figure stands 1.87 m at scale 1, the Harpooner's 2.11 at 1.45): the plain Brute's 1.38, 0.62, 0.95, 0.4 grown with him
    hp: 250, poise: 140, speed: 2.2, cooldown: [1.3, 2.0], flinchTime: 0.2, staggerTime: 1.3,
    attacks: [
      // Door Bash: quick, square into you. A late second if you stayed, the charge if you backed off, the door round at his back.
      { id: 'bruteBash', signal: 'blue', name: 'Door Bash', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.14, follow: 0.18 }], recovery: 0.75, damage: 16, poise: 30, knock: 8, lunge: 2.6, range: 2.3, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 },
        followUps: [{ attack: 'bruteTurn', if: 'behind', chance: 0.7 }, { attack: 'bruteCharge', if: 'far', chance: 0.4 }, { attack: 'bruteBash2', if: 'near', chance: 0.4 }] },
      { id: 'bruteBash2', signal: 'blue', name: 'Door Bash, Again', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.2 }], recovery: 0.85, damage: 18, poise: 34, knock: 9, lunge: 2.6, range: 2.3, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 } },
      // Door Charge (Brann's Harpoon Charge, behind a door): from afar he runs at you, bowling over his own crew. Parry it.
      { id: 'bruteCharge', signal: 'blue', name: 'Door Charge', anim: 'bash', pose: 'doorCharge', tracking: { rate: 2.0, commit: 0.5 }, markers: glint(0), minRange: 4, chance: 1.0,
        dash: { speed: 8.5, from: 0.45 }, trample: { damage: 30, knock: 14, poise: 200, reach: 0.8 },
        hits: [{ startup: 1.05, active: 0.16, follow: 0.25 }], recovery: 1.1, damage: 24, poise: 50, knock: 12, lunge: 3, range: 9, box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
      // Door Slam (Brann's Drop Anchor!): hoisted overhead, held a moment or not, and down flat. Roll it.
      { id: 'bruteSlam', signal: 'red', name: 'Door Slam', anim: 'overhead', pose: 'doorDrop', tracking: { rate: 1.8, commit: 0.55 }, rollOnly: true, chance: 0.7,
        hits: [{ startup: 1.2, active: 0.14, follow: 0.35, hold: { at: 0.55, time: [0.25, 0.7], chance: 0.5, creep: 0.2 }, impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.08, at: 0.85 } }],
        recovery: 1.2, damage: 34, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 2.6, box: { w: 1.6, h: 2.2, d: 2.6, fwd: 1.6, y: 0.9 } },
      // Swing the Door (Brann's Hard to Port!, one turn): the door out at his side, wound back, and one whole turn of him. Roll or jump it.
      { id: 'bruteWheel', signal: 'red', name: 'Swing the Door', anim: 'sweep', pose: 'doorWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.6,
        hits: [{ startup: 1.1, active: 0.22, follow: 0.2, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } }], recovery: 1.3,
        damage: 24, poise: 45, knock: 8, lunge: 0.4, range: 2.6, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } },
      // Off My Deck!, his way: at his back, the door swung round into you, sooner.
      { id: 'bruteShieldBash', signal: 'blue', name: 'Shield Bash', anim: 'bash', pose: 'doorShove', when: 'braced', chance: 40, tracking: { rate: 2.6, commit: 0.6 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.14, follow: 0.25 }], recovery: 1.5, damage: 18, heavy: true, poise: 60, knock: 11, lunge: 2.0, range: 3.2, box: { w: 1.9, h: 2.0, d: 1.8, fwd: 1.3, y: 1.2 } },
      { id: 'bruteTurn', signal: 'red', name: 'Off My Deck!', anim: 'sweep', pose: 'doorWheel', when: 'behind', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 3,
        hits: [{ startup: 0.75, active: 0.2, follow: 0.2, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } }], recovery: 1.2,
        damage: 18, poise: 40, knock: 9, lunge: 0, range: 2.4, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } },
    ],
  };

  const AXE_CUT = { w: 3.0, h: 1.6, d: 2.6, fwd: 1.5, y: 1.1 }, AXE_CHOP = { w: 1.5, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 };
  // (pass 327) Odo rallies the crewmate he fights beside (`rally`): "All Hands!", the axe hauled overhead (0.9 s), then a
  // bellow that rallies them for `time` s (they rest less and their swings hold through light blows). The shout is `open`:
  // land any blow in its wind-up and it breaks, he reels and no one is rallied. At most once every `every` s.
  // (pass 426, freeflow) An elite, adjusted: the stun staggers him only once his bar is a third down (`stun.after`); before,
  // it only stops the cut he is in. His shout rallies every crew foe of his fight in range (his zone's `kin`): the thugs too.
  const MATE = { ...officer, duel: true, rally: { range: 14, time: 7, rest: 1.6, every: 12 }, stun: { after: 0.67, time: 1.6 },
    id: 'firstMate', model: 'crewMate', name: 'First Mate Odo',
    description: 'Brann\'s first mate. His shout rallies his crew: hit him as he draws breath. Counter his cuts, dodge the rest.',
    scale: 1.6, bulk: 1.4, radius: 0.72, bodyRadius: 0.92, lean: 0.7, color: 0x23407a,   /* (pass 393) lean: his arms and the axe's haft 0.45-0.65 m past his body in the exchange (glitch-sweep `figure past body`) */ weapon: 'greataxe', idle: 'still',
    hp: 700, poise: 170, speed: 2.6,   // (pass 426) 820 to 700: his fight is a crowd now
    turnRate: 3.6, trackRate: 1.8, approach: 0.6, kite: 0.1,
    cooldown: [1.2, 1.8], staggerTime: 1.3,
    attacks: [
      // Chop: quick, the axe swung in both hands. A late second, the wheel if you went round him, the leap if you ran.
      { id: 'mateChop', signal: 'blue', name: 'Chop', anim: 'chop', pose: 'mateChopPose', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 16, poise: 24, knock: 4, lunge: 1.8, range: 2.5, box: { w: 1.8, h: 1.6, d: 2.2, fwd: 1.3, y: 1.0 },
        followUps: [{ attack: 'mateWheel', if: 'flank', chance: 0.5 }, { attack: 'mateChop2', if: 'near', chance: 0.45 }] },
      { id: 'mateChop2', signal: 'blue', name: 'Chop, Again', anim: 'chop', pose: 'mateOverheadPose', tracking: { rate: 3, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.65, active: 0.12, follow: 0.2 }], recovery: 0.85, damage: 20, poise: 30, knock: 5, lunge: 1.8, range: 2.6, box: AXE_CHOP },
      // Cut the Rigging: down across, back up across, then a held beat and straight down. Parry all three.
      { id: 'mateCuts', signal: 'blue', name: 'Cut the Rigging', anim: 'sweep', pose: 'mateCutsPose', tracking: { rate: 3.2, commit: 0.75 }, markers: glint(0, 1, 2),
        hits: [{ startup: 0.75, active: 0.14, follow: 0.18 }, { startup: 0.45, active: 0.14, follow: 0.18 },
               { startup: 0.85, active: 0.16, follow: 0.3, box: AXE_CHOP, damage: 24, hold: { at: 0.6, time: [0.2, 0.55], chance: 0.5, creep: 0.25 } }],
        recovery: 1.0, damage: 18, poise: 28, knock: 5, lunge: 1.6, range: 2.8, box: AXE_CUT },
      // Hard to Port!: wound round, a full turn at reach, then back the other way, low. Roll the first; jump or roll the second.
      { id: 'mateWheel', signal: 'red', name: 'Hard to Port!', anim: 'sweep', pose: 'pillagerWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 1.1, active: 0.2, follow: 0.1, box: { w: 5.0, h: 1.6, d: 5.0, fwd: 0, y: 1.1 } }, { startup: 0.5, active: 0.2, follow: 0.35, damage: 18, box: { w: 5.0, h: 0.9, d: 5.0, fwd: 0, y: 0.45 } }], recovery: 1.4,
        damage: 22, poise: 45, knock: 6, lunge: 0.5, range: 3.0, box: { w: 5.0, h: 1.6, d: 5.0, fwd: 0, y: 1.1 } },
      // Boarding Leap: from afar a crouch, a high leap and the axe driven down where you stood. Roll it late.
      { id: 'mateBoard', signal: 'red', name: 'Boarding Leap', anim: 'chop', pose: 'pillagerCleave', rollOnly: true, tracking: { rate: 2.2, commit: 0.45 }, minRange: 4.5, chance: 0.8,
        hits: [{ startup: 1.25, active: 0.14, follow: 0.4, leap: { from: 0.45, max: 11, short: 1.4 }, impact: { ring: 2.4, crack: 1.4, dust: 14, shake: 0.1 } }],
        recovery: 1.4, damage: 34, heavy: true, poise: 70, knock: 8, lunge: 0, range: 11, box: { w: 2.2, h: 2.4, d: 2.6, fwd: 1.2, y: 1.0 } },
      // String Him Up!: the free hand driven at your collar; caught, hoisted and flung. Roll it; caught, struggle.
      { id: 'mateGrab', signal: 'red', name: 'String Him Up!', anim: 'thrust', pose: 'pillagerGaff', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.45,
        hits: [{ startup: 1.15, active: 0.16, follow: 1.9, seize: { at: [0.5, 2.2, 1.4], lift: 0.4, time: 1.6, dps: 7, escape: 0.22, throw: 10 } }], recovery: 0.9,
        damage: 6, poise: 40, knock: 0, lunge: 2.0, range: 2.8, box: { w: 1.4, h: 1.8, d: 2.4, fwd: 1.5, y: 1.2 } },
      { id: 'mateRally', signal: 'blue', name: 'All Hands!', anim: 'overhead', pose: 'mateShoutPose', when: 'rally', open: true, chance: 0.5, tracking: { rate: 1.5, commit: 0.3 },
        hits: [{ startup: 0.9, active: 0.2, follow: 0.35, rally: true }], recovery: 1.3, damage: 1, poise: 1, knock: 0, lunge: 0, range: 14,
        box: { w: 0.1, h: 0.1, d: 0.1, fwd: 0, y: 1 } },
      // (pass 426) his Off My Deck! went: a vault to his back is a verb now, and he turns quicker than the Hauler instead.
    ],
  };
  // (pass 386, Aleix's note 9: "some should have crazy movement, fast, side to side") The Powder Monkey: the gun crews'
  // boy who runs the powder, Corvel's mover. His threat is his feet, not his health: he darts in zig-zag bursts
  // (js/foe-moves.js `dart`, the recipe's numbers: 9 m/s for 0.25 s, 0.35-0.8 s between, 0.85 of each burst sideways)
  // and works round to your side (`flank`), so he is rarely where you swung. Up close he holds his ground: a quick jab,
  // a powder flash that leaves fire where it bursts, and his slow match held up as a guard from the front (a heavy
  // breaks it; his side and back are open). From afar he darts straight in on a lunge (parry it). The Torchboy's figure
  // (tools/blender/torchboy.py), powder-black where the Torchboy is teal: a smaller, quicker body than the other two.
  const POWDER_MONKEY = { ...officer,
    id: 'powderMonkey', model: 'crewPowderMonkey', name: 'Powder Monkey',
    description: 'Brann\'s powder boy: fast, side to side. Zip to him mid-dart; stun him and his powder horn bursts.',
    scale: 0.8, bulk: 0.8, radius: 0.38, bodyRadius: 0.6, lean: 0.4, color: 0x2b2f38, weapon: 'club', idle: 'twitch',   // body and lean past the Torchboy's (the glitch sweep pressed the player into him at 0.52)
    hp: 120, poise: 40, speed: 4.4, turnRate: 7, trackRate: 3.2, approach: 0.2,
    cooldown: [1.2, 1.7],
    moves: { approach: { style: 'dart', speed: 9, time: 0.25, rest: [0.35, 0.8], side: 0.85 }, flank: { at: Math.PI / 2, weight: 0.6 } },
    // (pass 426, freeflow) no guard (his match held up was a small wall): the zip catches him mid-dart. The stun knocks his
    // powder horn: it bursts round him and the crew beside him reel too.
    stun: { burst: { range: 3.5, time: 1.2 } },
    attacks: [
      // Match Jab: quick, close. Parry it.
      { id: 'monkeyJab', signal: 'blue', name: 'Match Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.45, active: 0.12, follow: 0.12 }], recovery: 0.65, damage: 11, poise: 14, knock: 3, lunge: 2.0, range: 1.8,
        box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 0.7 }, followUps: [{ attack: 'monkeyFlash', if: 'near', chance: 0.35 }] },
      // Powder Flash: a pinch of powder flung on the match; it bursts where it lands and burns there. (pass 426) Red: dodge out.
      { id: 'monkeyFlash', signal: 'red', name: 'Powder Flash', anim: 'sweep', pose: 'hollowSwing', noParry: true, rollOnly: true, tracking: { rate: 3, commit: 0.65 }, chance: 0.7,
        hits: [{ startup: 0.6, active: 0.14, follow: 0.18, fire: { at: [[1.4, 0]], r: 0.9, time: 2.5, dps: 7 } }], recovery: 0.8,
        damage: 13, poise: 18, knock: 4, lunge: 1.4, range: 1.9, box: { w: 1.7, h: 1.1, d: 1.7, fwd: 1.0, y: 0.7 } },
      // (pass 426) Powder Trail (the doc's Powder Keg, done with the island's ground fire, no new prop): from a few metres a
      // line of powder flung along the planks at your feet and the match touched to it; it bursts along the line. Red: dodge
      // out of the line, sideways.
      { id: 'monkeyTrail', signal: 'red', name: 'Powder Trail', anim: 'sweep', pose: 'hollowSwing', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 2.5, chance: 0.6,
        hits: [{ startup: 0.8, active: 0.16, follow: 0.25, fire: { at: [[1.6, 0], [3.0, 0], [4.4, 0]], r: 0.8, time: 2.2, dps: 6 } }], recovery: 1.3,
        damage: 12, poise: 20, knock: 4, lunge: 0.6, range: 5, box: { w: 1.4, h: 1.0, d: 4.4, fwd: 2.6, y: 0.4 } },
      // Dart In: from afar, a burst straight at you and the match driven in at the end of it. Counter it; he is open after.
      { id: 'monkeyDart', signal: 'blue', name: 'Dart In', anim: 'stab', pose: 'enemyStab', tracking: { rate: 2.8, commit: 0.5 }, markers: glint(0), minRange: 3.5, chance: 1.1,
        dash: { speed: 11, from: 0.4 }, hits: [{ startup: 0.6, active: 0.14, follow: 0.18 }], recovery: 0.95,
        damage: 15, poise: 24, knock: 5, lunge: 2.4, range: 7, box: { w: 0.9, h: 1.0, d: 1.8, fwd: 1.1, y: 0.7 } },
    ],
  };
  for (const d of [HARPOONER, DOOR_BRUTE, MATE, POWDER_MONKEY]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

