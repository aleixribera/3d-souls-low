// Moved from js/data/bosses/pillager-captain.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
import { POSE_LIBRARY, followOn } from '../pose-library.js';
// ============================================================================
// The Pillager Captain, Torch of Corvel (v7.41.0 figure; his own fight since pass 63), the boss of Level 3,
// js/levels/burning-town.js (STORY.md, part one)
// ============================================================================
// The Ashbound's commander, who put Corvel to the torch. He burns what he takes. He fights with a bill: a long haft with a
// cleaver's blade, a hook behind it and a spike on top, held in his right fist and his left hook. Cold, it teaches the town's lessons hard: a
// dashing thrust and three cuts to parry, an overhead cleave to roll, and the hook, swept low from his right, that does
// not knock you away but drags you in (a hit's `pull`) for the chop that follows (parry it). At half his strength he
// lights it: the cloth wrap under the head catches, the edge glows (the phase's `reveal`, `ignite: 'weapon'`: only
// the bill burns), and where the burning bill lands, fires stay on the floor and burn (a hit's `fire`,
// Enemy.noteFires, drawn by js/ground-fire.js). Step out of them; he fills his court with them.
//
// Every wind-up is his own. The haft levelled low at the hip, drawn back (the thrust); the bill drawn out level past his
// left shoulder, his weight back (three cuts, pass 349); the bill raised high off his right shoulder, his back arched (the
// cleave, pass 349); the bill laid out low on his right, the hook turned toward you (the hook); wound right round, his back
// half to you (the reaping wheel); sunk in a deep crouch, the bill held level across over his head (the boarding leap); the haft gripped short, a look back over his shoulder (haft
// back). Lit: the bill raised to the sky and the wrap catching (kindling); the bill swung back low on his right, burning
// (the firebrand). He holds the haft in his fist and hook (the model's `grip`, Rig.holdHaft): each key pose says where it
// points, `haft: [pitch, yaw, roll]` in his chest's heading (pitch 0 level ahead, -1.57 straight up, positive dips the
// head; yaw + to his left; roll turns the blade round the haft: 3.14 hangs it under a level haft and forward of an
// upright one, 4.7 to his left, 1.6 to his right; the hook is always on the other side).

// ---- his figure: the world card's (docs/story/world/01-captain.png, pass 232), built in Blender (tools/blender/brann.py,
// pass 242, PLAN S4), one piece per bone ------------------------------------------------------------------------------
// A laughing giant of a raider, twice the young pirate (scale 1.6: 3.1 m): a red coat over a barrel of a belly to the
// knees, open below a gold sash whose tail hangs on his left hip; a small head under a big black tricorn, a black beard in
// one mass with a curled moustache and four lit fuses in it; big black boots; a hook for a left hand. The bill: an ash
// haft, iron-shod, a broad cleaver with a back hook and a spike, a cloth wrap under the head; the old bill's reach in the
// world (every length along it x .906 for his new scale), so the hitboxes and key poses hold. Its `burn` slot (the edge
// red-hot, fire in the wrap and on the head) is hidden (`hidden`) until the lit phase reveals it. Flat bold fills, as the
// Corvel crew (Bright and Bold).
{
  const MATS = {
    coat: { tex: 'archerCanvas', tint: 0xff2a1c, decay: 0.3, value: 0.7 },   // (pass 303) oxblood (a texture's tint is its hue only: the darker cloth gives the value), so the brass, iron and edge separate from it
    skin: { tex: 'paleSkin', tint: 0xa87a62, decay: 0.3 },     // weathered, ash in it
    eye: { glow: 0xffd070 },   // two embers deep under the brow; (pass 342) white-hot, as his face now takes the deck's front light: orange read as skin
    teeth: { tex: 'archerCanvas', tint: 0xd8c27a, decay: 0.3 },
    iron: { tex: 'wardenPlate', tint: 0xc4c8d0, decay: 0.2, rim: 0.5 },   // the pauldron and buckle ((pass 344) the bracer is leather now). (pass 336) bright iron, not `steel`: its dark reflections drew the chest as a flat navy hole (judges 336)
    mantle: { tex: 'ashSoot', tint: 0x201a1a, decay: 0.2 },
    star: { tex: 'wornGilt', tint: 0xffd060, decay: 0, rim: 0.6 },          // Corvel's star, lashed under the bill's head
    dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0.2 },
    beard: { tex: 'crackedLeather', tint: 0x6a3a22, decay: 0.2 },   // (pass 339) a dark brown, not black: the spade and moustache take light bands
    hat: { tex: 'ashSoot', tint: 0x1c2029, decay: 0 },
    sash: { tex: 'wornGilt', tint: 0xf2c45a, decay: 0 },
    trousers: { tex: 'archerCanvas', tint: 0x6e4a32, decay: 0.2 },   // (pass 339) breeches that part the legs from the red coat and the black boots; (pass 344) a warm brown: the grey read lavender under the deck's cool front light (judges 342)
    // (pass 339) value between his parts (judges 336: "one flat dark red"): a buff waistcoat, gold trim and buttons, a tan baldric and boot cuffs
    vest: { tex: 'abbeyLinen', tint: 0xe8c890, decay: 0.2, value: 0.8 },
    gold: { tex: 'wornGilt', tint: 0xffc848, decay: 0, rim: 0.6 },
    tan: { tex: 'crackedLeather', tint: 0xd08848, decay: 0.15 },
    boots: { tex: 'ashSoot', tint: 0x1a120e, decay: 0 },
    leather: { tex: 'crackedLeather', tint: 0x5a321c, decay: 0.2 },
    metal: { tex: 'dentedSteel', tint: 0xc8ccd4, decay: 0.2, steel: true },
    hook: { tex: 'dentedSteel', tint: 0xf0f3f8, decay: 0, rim: 0.6 },   // his left hand, bright as the blade: the card's signature (pass 243: not `steel`, whose dark reflections hid it); (pass 344) thicker, off a dark leather cup and bracer
    fuse: { tex: 'ashSoot', tint: 0x2a1a12, decay: 0.2 },
    flame: { glow: 0xffb030 },
    // the bill
    wood: { tex: 'paviseWood', tint: 0x7a4a28, decay: 0.25 },
    blade: { tex: 'dentedSteel', tint: 0xdce0e8, decay: 0.15, rim: 0.5, steel: true },   // his reach: the brightest thing on him
    wrap: { tex: 'abbeyLinen', tint: 0xf4ecd8, decay: 0.1 },
    burn: { glow: 0xff6a20 },
  };
  MODEL_DEFS.pillagerCaptain = {
    extends: 'ashBase', faction: 'ashen', budget: 'boss', fit: 1.0, limbSides: 8, rim: 1.8, rimColor: 0xa8c8ff, front: 1.4,   // (pass 342) takes his deck's front light (atmosphere.front). (pass 353) a cold, strong rim: judges 349 saw him lit warm orange as his deck and sky
    proportions: { shoulderX: 0.46, torsoW: 0.3, torsoD: 0.26, armR: 0.1, legR: 0.1, headR: 0.15, handR: 0.08, footLen: 0.36 },
    // (pass 243, the card's) the hook held up by his shoulder at rest and in his walk (`holdArmL`: Rig.walk keeps it raised)
    stature: { legs: 1.3, arms: 1.12, shoulders: 1.25, waist: 0.82, head: 1.0, hem: 0.6, thighs: 1.1, neck: 0.05 },   // (pass 336) towering on long legs, broad over a narrow waist (js/bodykit.js statureOf)
    posture: { chest: [0.34, 0, 0], neck: [0.16, 0, 0], head: [-0.36, 0, 0.04],   // (pass 287; deeper, pass 303's judge: "upright") hunched over you, the head low, eyes up
               armL: [-1.1, 0, 0.2], elbowL: [-1.9, 0, 0], elbowR: [-0.4, 0, 0] },
    holdArmL: true,
    materials: MATS,
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    bones: {},               // no loincloths or cloak (the old figure's): the coat's skirt moves with his legs (`skirt`)
    parts: Object.entries({
      head: ['skin', 'eye', 'dark', 'beard', 'teeth', 'iron', 'fuse', 'flame', 'hat', 'gold'], neck: ['skin'],
      chest: ['coat', 'vest', 'gold', 'tan', 'sash', 'mantle'], spin: ['coat', 'vest', 'gold', 'trousers', 'leather', 'iron', 'sash'],
      armL: ['coat', 'iron'], armR: ['coat', 'sash'], elbowL: ['coat', 'leather', 'hook', 'gold'], elbowR: ['coat', 'tan', 'gold'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['boots', 'tan'], kneeR: ['boots', 'tan'],
      weapon: ['wood', 'metal', 'blade', 'wrap', 'star', 'burn'],
    }).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `brann:${bone}__${s}`, bone, slot: s, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) }))),
    // his joints bend as one body (the coat's waist is wide: its seam within reach)
    softJoints: { chest: 0.5, neck: 0.12, armL: 0.2, armR: 0.2, elbowL: 0.16, elbowR: 0.16, legL: 0.2, legR: 0.2, kneeL: 0.14, kneeR: 0.14 },
    skirt: { from: 0.88, to: 0.22, take: 0.85, width: 0.12 },   // the coat's skirt moves as cloth over his thighs (bodykit, pass 239)
    weaponFloor: { at: 0.775, r: 0.17 },   // the cleaver's root comes down on the stones (the anchor dropped, the kindling) and rests there; the spike may bite in
    weapon: null,          // the bill is part of the figure (the `weapon: true` pieces above)
    edgeTell: { slot: 'blade', size: 0.42, along: 0.9 },   // (pass 113) his wind-ups glow on the bill's edge, not over his hands and body
    hidden: ['burn'],      // the lit edge and the fire: shown by the lit phase's `reveal`
    grip: { span: [-0.45, 0.64], gap: 0.13,   // (pass 303) x .711 with the bill
            rest: [-0.95, 0.25, 3.14] },   // at rest the bill slants up across him, the blade toward you
    weaponRest: -1.0,      // where views that don't hold the haft (the codex, the finale) stand it
    embers: { head: [0, -0.045, 0.49] },   // the wrap burning under the head (shown only while he burns: js/finale.js)
    eyes: { color: 0xff8a2a, size: 0.021,   /* (pass 339) bigger: they read from behind the player */ spread: 0.061, at: [0, 0.118, 0.27], halo: 1, flare: 2 },   // (pass 303) two embers that read from the game camera, flaring in his wind-ups
    anim: {
      // (pass 287) a slow, heavy breath and a still, fixed stare; a rolling stomp; a giant's flinch; he goes down to his knees and folds
      idle: { breathRate: 0.8, breath: 0.03, headDrift: 0.012, sway: 0.02, twitch: 0 }, walk: { twist: 0.14, roll: 0.09, headNod: 0.03, elbow: 0.12, drag: 0.15 },
      flinch: { head: 0.3, chest: 0.35, arms: 0.5 }, death: { buckle: 1.2, slump: 1.1 }, cloth: [],
    },
  };
}
// ---- key poses (js/data/attack-poses.js format) -------------------------------------------------------------------------
{
  const swing = { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' };
  // (pass 132, tools/body-check.cjs) Follow-throughs below carry the body on past the strike (followOn, js/data/pose-library.js).

  // Dashing Thrust: the haft levelled low at his hip and drawn back, his weight on the back foot; he dashes and drives the
  // spike out at full reach.
  const hip = { crouch: 0.22, lean: 0.05, legL: [-0.5, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.45, 0], chest: [0, -0.2, 0], neck: [0, 0.25, 0], head: [0, 0.3, 0],
    armR: [-0.35, 0, -0.2], elbowR: [-1.2, 0, 0], haft: [0.08, 0.15, 1.6], armL: [-0.9, 0, -0.3], elbowL: [-0.7, 0, 0] };
  // (pass 66) It ends tall, a fencer's lunge: the front knee bent, the back leg straight out behind, his right shoulder
  // turned in and both arms at full reach, the spike a little up, at your chest. No other strike ends standing this long.
  const driven = { crouch: 0.2, lean: 0.28, legL: [-0.85, 0, 0], kneeL: [0.55, 0, 0], legR: [0.6, 0, 0], spin: [0, 0.55, 0], chest: [0.05, 0.15, 0], neck: [0, -0.3, 0], head: [-0.1, -0.3, 0],
    armR: [-1.5, 0, 0.15], elbowR: [-0.05, 0, 0], haft: [-0.08, 0.12, 1.6], armL: [-1.45, 0, -0.25], elbowL: [-0.15, 0, 0] };
  ATTACK_POSES.pillagerThrust = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.06 },
    hits: [{ windup: hip, strike: driven, follow: followOn(hip, driven, { legR: [0.65, 0, 0] }) }] };

  // Three Cuts: (pass 349) the bill drawn out level past his left shoulder; cut across and up to his right shoulder, cocked
  // out wide there and back down across to his left knee, then heaved overhead and brought straight down.
  // (pass 346) cocked out wide to his right at the game camera, the blade beside him, not behind his hat: from in front it
  // read as the Cleave's raise, a parry tell looking like a roll one
  const highRight = { crouch: 0.1, lean: -0.1, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.9, 0], chest: [-0.1, -0.45, 0], neck: [0, 0.3, 0], head: [0, 0.4, 0],
    armR: [-1.7, 0, -1.3], elbowR: [-0.3, 0, 0], haft: [-0.6, -1.5, 3.9], armL: [-1.4, 0, -0.6], elbowL: [-0.8, 0, 0] };
  // (pass 66) The first cut ends upright and wound to his left, the bill run down past his left hip behind him.
  const lowLeft = { crouch: 0.14, lean: 0.12, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.0, 0], chest: [0.1, 0.4, 0], neck: [0, -0.3, 0], head: [0, -0.45, 0],
    armR: [-0.7, 0, 1.0], elbowR: [-0.05, 0, 0], haft: [0.6, 1.7, 3.9], armL: [-0.3, 0, 0.6], elbowL: [-0.7, 0, 0] };
  const upRight = { crouch: 0.12, lean: 0.05, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.8, 0], chest: [-0.05, -0.35, 0], neck: [0, 0.3, 0], head: [0, 0.4, 0],
    armR: [-2.0, 0, -0.7], elbowR: [-0.2, 0, 0], haft: [-0.6, -0.8, 0.8], armL: [-1.3, 0, -0.5], elbowL: [-0.6, 0, 0] };
  const heave = { crouch: 0.08, lean: -0.2, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], chest: [-0.25, 0, 0], head: [-0.05, 0, 0],
    armR: [-2.9, 0, 0.1], elbowR: [-0.8, 0, 0], haft: [-2.4, 0, 3.14], armL: [-2.7, 0, -0.15], elbowL: [-0.9, 0, 0] };
  // (pass 66) The third cut ends square on, feet wide, the bill stopped at knee height straight ahead of him.
  const chopped = { crouch: 0.16, lean: 0.04, legL: [-0.6, 0, -0.12], legR: [0.45, 0, 0.12], chest: [0.08, 0, 0], neck: [-0.1, 0, 0], head: [0.05, 0, 0],
    armR: [-1.05, 0, 0.05], elbowR: [-0.1, 0, 0], haft: [0.26, 0, 3.14], armL: [-0.95, 0, -0.05], elbowL: [-0.3, 0, 0] };
  // (pass 349) It opens wound low and wide, not raised (judges 346: from behind the player the Cleave's raise and this
  // wind-up read alike): sunk on bent knees, his weight back, turned to his left with the bill drawn out level at his
  // shoulder past his left side, the blade clear of his body where the player doesn't cover him (a low coil at the hip read
  // small behind the player, judges 349); the first cut sweeps across and up to his right shoulder, the second back down.
  const drawnLeft = { crouch: 0.32, lean: -0.16, legL: [-0.55, 0, -0.15], kneeL: [0.5, 0, 0], legR: [0.7, 0, 0.18], kneeR: [0.3, 0, 0], spin: [0, 0.9, 0], chest: [-0.08, 0.5, 0], neck: [0, -0.55, 0], head: [-0.1, -0.65, 0],
    armR: [-1.4, 0, 1.1], elbowR: [-0.2, 0, 0], haft: [-0.25, 0.35, 3.9], armL: [-1.2, 0, 0.9], elbowL: [-0.5, 0, 0] };
  ATTACK_POSES.pillagerThreeCuts = { ease: { ...swing, windup: 'coil' }, lag: { weapon: 0.08, armR: 0.03 },
    hits: [{ windup: drawnLeft, strike: upRight, follow: followOn(drawnLeft, upRight) }, { windup: highRight, strike: lowLeft, follow: followOn(highRight, lowLeft, { crouch: 0.22 }) },
      { windup: heave, strike: chopped, follow: followOn(heave, chopped, { crouch: 0.2 }) }] };

  // Overhead Cleave: the bill heaved up high off his right shoulder, his back arched, held; brought down into the floor
  // ahead with all his weight.
  // (pass 115, the judge's round 2: "tips back from the ankles like a stiff plank") The hips stay over his feet and sink, the
  // knees bend, the hips and shoulders coil to the bill's side, and the arch is in his upper back: the blow unwinds from there.
  // (pass 349) raised high and wide off his right shoulder, clear of his hat (judges 346: straight up behind the hat it hid,
  // and read as the Cuts' wind-up)
  const arched = { crouch: 0.2, lean: -0.08, legL: [-0.6, 0, 0], kneeL: [0.35, 0, 0], legR: [0.45, 0, 0], kneeR: [0.3, 0, 0], spin: [0, -0.3, 0], chest: [-0.35, -0.2, 0], neck: [-0.1, 0.2, 0], head: [-0.05, 0.25, 0],
    armR: [-2.6, 0, -1.3], elbowR: [-0.25, 0, 0], haft: [-0.95, -1.2, 3.14], armL: [-2.1, 0, -0.5], elbowL: [-0.5, 0, 0] };
  // (pass 66) It ends with the blade buried in the floor ahead, his back bent over the haft and his eyes up at you; then he
  // wrenches it out, haft twisting.
  const cleft = { crouch: 0.3, lean: 0.62, legL: [-1.0, 0, 0], kneeL: [0.5, 0, 0], legR: [0.7, 0, 0], kneeR: [0.15, 0, 0], chest: [0.55, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0, 0],
    armR: [-0.55, 0, 0], elbowR: [0, 0, 0], haft: [0.18, 0, 3.14], armL: [-0.5, 0, -0.05], elbowL: [-0.1, 0, 0] };   // (pass 346) haft .58 sank the head 0.3-0.4 m into the deck (tools/weapon-probe.cjs): it rests on the boards
  const wrenched = { ...cleft, crouch: 0.34, lean: 0.4, spin: [0, -0.3, 0], chest: [0.4, -0.15, 0], elbowR: [-0.7, 0, 0], elbowL: [-0.6, 0, 0], haft: [0.34, -0.12, 2.7] };
  // (pass 113, the judge's round 0: "the strike has no in-betweens and little follow-through") The blow is thrown from the
  // hips: in the wind-up's last instant he arches a little deeper (the load); in the strike the chest and hips drive down
  // first while the arms and bill trail, elbows bent, and whip through at the end; on impact his weight keeps going, the
  // body sinking over the haft and the head dropping, before he wrenches the blade out.
  const load = { t: 0.9, rel: true, crouch: 0.04, lean: -0.08, chest: [-0.12, 0, 0], head: [-0.08, 0, 0] };
  // (pass 303) the Boarding Leap: from a deep crouch, the spring held; the landing buries him lower. (pass 349) the bill held
  // level across over his head in both hands, a bar, not the Cleave's raise off his shoulder (judges 349: its descent read
  // as the Cleave's).
  const sprung = { ...arched, crouch: 0.5, lean: 0.12, legL: [-1.0, 0, 0], kneeL: [1.0, 0, 0], legR: [0.2, 0, 0], kneeR: [0.9, 0, 0], spin: [0, 0, 0], chest: [-0.3, 0, 0], neck: [-0.1, 0, 0], head: [-0.1, 0, 0],
    armR: [-2.8, 0, 0.35], elbowR: [-0.5, 0, 0], haft: [-0.2, 1.45, 4.7], armL: [-2.8, 0, -0.35], elbowL: [-0.5, 0, 0] };
  const landed = { ...cleft, crouch: 0.42, lean: 0.7, kneeL: [0.8, 0, 0], kneeR: [0.5, 0, 0], haft: [0.02, 0, 3.14] };   // (pass 346) lower than the cleave's: the head on the deck, not through it
  ATTACK_POSES.pillagerBoard = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08, head: 0.05 },
    hits: [{ windup: sprung, strike: landed, follow: followOn(sprung, landed) }] };
  ATTACK_POSES.pillagerCleave = { ease: { windup: 'coil', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08, chest: 0.03, neck: 0.04, head: 0.05 },   // the follow-through carries the strike's speed on: a long chest lag stalled it a frame (tests/pose-via.cjs)
    hits: [{ windup: arched, strike: cleft, follow: wrenched, via: {
      windup: [...POSE_LIBRARY.haftOverheadRaise.keys, load],   // (pass 111) the raise as a person does it (js/data/pose-library.js)
      active: [{ t: 0.4, rel: true, crouch: 0.06, lean: 0.18, chest: [0.32, 0, 0], head: [0.12, 0, 0], armR: [-0.55, 0, 0], armL: [-0.5, 0, 0], elbowR: [-0.5, 0, 0], elbowL: [-0.45, 0, 0], haft: [-0.45, 0, 0] },
               { t: 0.75, rel: true, lean: 0.08, chest: [0.12, 0, 0], armR: [0.02, 0, 0], armL: [0.02, 0, 0], haft: [-0.06, 0, 0] }],   // (pass 346) the whip no longer overshoots the head into the deck
      follow: [{ t: 0.22, rel: true, crouch: 0.07, lean: 0.12, chest: [0.16, 0, 0], head: [0.18, 0, 0], kneeL: [0.12, 0, 0], haft: [-0.22, 0, 0] }],   // (pass 346) the haft lifts as his body sinks on, so the head stays on the deck
    } }] };

  // The Hook: the bill laid out low on his right, the hook turned toward you, his eyes on you over his left shoulder; swept
  // across at your shins and hauled in (you with it); then a short chop down.
  // (pass 243, the weapon judges: hidden behind him from his left) the wind-ups that lay the bill out on his right (the hook, the wheel,
  // the firebrand) lift its head or point it more ahead, so it shows past his body from either side
  const laidOut = { crouch: 0.3, lean: 0.2, legL: [-0.4, 0, 0], legR: [0.45, 0, 0], spin: [0, -1.0, 0], chest: [0.1, -0.3, 0], neck: [0, 0.4, 0], head: [0, 0.5, 0],
    armR: [-0.9, 0, -1.0], elbowR: [-0.1, 0, 0], haft: [0.3, 0.2, 1.6], armL: [-0.8, 0, -0.3], elbowL: [-0.8, 0, 0] };
  const hooked = { crouch: 0.32, lean: 0.25, legL: [-0.6, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.6, 0], chest: [0.15, 0.25, 0], neck: [0, -0.2, 0], head: [0, -0.3, 0],
    armR: [-1.1, 0, 0.4], elbowR: [-0.1, 0, 0], haft: [0.4, 0.5, 1.6], armL: [-0.7, 0, 0.4], elbowL: [-0.5, 0, 0] };
  // (pass 66) Hauled in: square in a wide horse stance, he leans away, both fists pulled to his right hip, the head trailing low across
  // to his left front where the hook has you.
  const hauledIn = { crouch: 0.34, lean: -0.3, legL: [0.05, 0, -0.42], kneeL: [0.35, 0, 0], legR: [0.1, 0, 0.42], kneeR: [0.35, 0, 0], spin: [0, -0.5, 0], chest: [-0.2, -0.3, 0], neck: [0, 0.2, 0], head: [0.05, 0.3, 0],
    armR: [0.2, 0, -0.3], elbowR: [-1.2, 0, 0], haft: [0.32, 0.6, 1.6], armL: [-0.4, 0, 0.3], elbowL: [-1.0, 0, 0] };
  const shortUp = { crouch: 0.12, lean: -0.05, legL: [-0.45, 0, 0], legR: [0.4, 0, 0], chest: [-0.15, 0, 0], head: [-0.05, 0, 0],
    armR: [-2.4, 0, 0.1], elbowR: [-1.0, 0, 0], haft: [-1.5, 0.05, 3.14], armL: [-2.1, 0, -0.1], elbowL: [-1.1, 0, 0] };
  // (pass 66) The chop after the hook is short and choked up, the haft angled across to his right, his weight back.
  const hookChop = { crouch: 0.2, lean: 0.12, legL: [-0.5, 0, 0], legR: [0.55, 0, 0], kneeR: [0.2, 0, 0], spin: [0, -0.3, 0], chest: [0.2, -0.15, 0], head: [0.1, 0.2, 0],
    armR: [-1.15, 0, -0.25], elbowR: [-0.6, 0, 0], haft: [0.5, -0.3, 3.14], armL: [-0.95, 0, 0.1], elbowL: [-1.0, 0, 0] };   // (pass 242) .66 drove the head at the camera below his feet
  ATTACK_POSES.pillagerHook = { ease: swing, lag: { weapon: 0.1 },
    hits: [{ windup: laidOut, strike: hooked, follow: hauledIn, via: {
      // (pass 132) the sweep carries him on round to his left before he hauls back
      follow: [{ t: 0.2, rel: true, crouch: 0.03, spin: [0, 0.3, 0], chest: [0.05, 0.15, 0] }] } },
      { windup: shortUp, strike: hookChop, follow: followOn(shortUp, hookChop, { crouch: 0.24 }) }] };

  // The Reaping Wheel: wound right round, his back half to you, looking over his left shoulder; he turns full round with
  // the bill at full reach, and back the other way, low.
  const wound = { crouch: 0.22, lean: 0.1, legL: [-0.3, 0, 0], legR: [0.45, 0, 0], spin: [0, -1.5, 0], chest: [0, -0.45, 0], neck: [0, 0.6, 0], head: [0, 0.9, 0],
    armR: [-1.2, 0, -1.2], elbowR: [-0.1, 0, 0], haft: [-0.45, -0.7, 4.7], armL: [-1.0, 0, -0.6], elbowL: [-0.6, 0, 0] };
  // (pass 66) The first turn ends tall, the bill at shoulder height and full reach.
  const wheeled = { crouch: 0.08, lean: -0.05, legL: [-0.45, 0, 0], legR: [0.4, 0, 0], spin: [0, 5.0, 0], chest: [-0.05, 0.4, 0], neck: [0, -0.3, 0], head: [0, -0.4, 0],
    armR: [-1.75, 0, 1.1], elbowR: [0, 0, 0], haft: [-0.2, 0.5, 4.7], armL: [-1.0, 0, 0.8], elbowL: [-0.4, 0, 0] };
  // (pass 243, the weapon judges: the bill vanished behind him) the reap ends with the bill out ahead of him at full reach, and the
  // second turn's wind-up carries it raised over his shoulder, not low behind his back
  const reapBack = { crouch: 0.42, lean: 0.3, legL: [-0.55, 0, 0], kneeL: [0.3, 0, 0], legR: [0.5, 0, 0], spin: [0, 2.6, 0], chest: [0.25, -0.5, 0], neck: [0, 0.4, 0], head: [0, 0.6, 0],
    armR: [-1.2, 0, -1.0], elbowR: [0, 0, 0], haft: [0.45, -1.2, 1.6], armL: [-0.8, 0, -0.5], elbowL: [-0.5, 0, 0] };
  ATTACK_POSES.pillagerWheel = { ease: { ...swing, active: 'linear' }, lag: { weapon: 0.08, armR: 0.04 },
    hits: [{ windup: wound, strike: wheeled, follow: { ...wheeled, spin: [0, 5.4, 0] } }, { windup: { ...wheeled, spin: [0, 5.6, 0], crouch: 0.35, haft: [-0.7, 0.5, 4.7] }, strike: reapBack, follow: { ...reapBack, spin: [0, 2.3, 0] } }] };

  // Haft Back: you are behind him; the haft gripped short in front of him, a look back over his right shoulder; the iron
  // shoe driven back into you.
  const gathered = { crouch: 0.15, spin: [0, -0.3, 0], chest: [0, -0.2, 0], neck: [0, -0.5, 0], head: [0, -1.0, 0],
    armR: [-1.1, 0, -0.1], elbowR: [-0.4, 0, 0], haft: [-0.1, 0.05, 3.14], armL: [-1.1, 0, -0.2], elbowL: [-0.3, 0, 0] };
  // (pass 66) He stands up tall, feet together, and leans back into you, turned half round, both fists pulled to his right hip so the shoe drives out behind.
  // (pass 243, the weapon judges: "the blade sits in his chest") the haft runs straight out ahead of his turned hips, the shoe behind
  const rammed = { crouch: 0.03, lean: -0.22, legL: [-0.05, 0, -0.05], legR: [0.12, 0, 0.05], spin: [0, -0.7, 0], chest: [-0.15, -0.35, 0], neck: [0, -0.6, 0], head: [0, -1.0, 0],
    armR: [0.5, 0, -0.25], elbowR: [-1.3, 0, 0], haft: [0.15, 1.2, 3.14], armL: [0.3, 0, -0.1], elbowL: [-1.4, 0, 0] };
  ATTACK_POSES.pillagerHaftBack = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.05 },
    hits: [{ windup: gathered, strike: rammed, follow: followOn(gathered, rammed) }] };

  // String Him Up! (pass 287, his signature): the bill planted upright in his right fist, the hook drawn back low on his
  // left, his body wound after it and his eyes on you; a lunge and the hook driven in; caught, you are hoisted up on it
  // before his face while he laughs, then flung.
  const gaffDrawn = { crouch: 0.26, lean: 0.08, legL: [0.3, 0, 0], legR: [-0.45, 0, 0], spin: [0, 0.55, 0], chest: [0.05, 0.35, 0], neck: [0, -0.3, 0], head: [-0.1, -0.45, 0],
    armL: [-0.3, 0, 0.55], elbowL: [-1.7, 0, 0], armR: [-0.45, 0, -0.25], elbowR: [-0.9, 0, 0], haft: [-1.3, -0.35, 1.6], grip: false };
  const gaffDriven = { crouch: 0.2, lean: 0.3, legL: [-0.85, 0, 0], kneeL: [0.5, 0, 0], legR: [0.55, 0, 0], spin: [0, -0.35, 0], chest: [0.12, -0.25, 0], neck: [0, 0.15, 0], head: [-0.05, 0.2, 0],
    armL: [-1.65, 0, -0.1], elbowL: [-0.15, 0, 0], armR: [-0.4, 0, -0.3], elbowR: [-0.85, 0, 0], haft: [-1.25, -0.3, 1.6], grip: false };
  const gaffHoist = { crouch: 0.06, lean: -0.12, legL: [-0.4, 0, 0], legR: [0.3, 0, 0], spin: [0, -0.5, 0], chest: [-0.22, -0.4, 0], neck: [-0.2, 0, 0], head: [-0.35, 0.15, 0],
    armL: [-2.55, 0, -0.1], elbowL: [-0.45, 0, 0], armR: [-0.5, 0, -0.25], elbowR: [-0.85, 0, 0], haft: [-1.4, -0.3, 1.6], grip: false };
  ATTACK_POSES.pillagerGaff = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { armL: 0.04 },
    hits: [{ windup: gaffDrawn, strike: gaffDriven, follow: gaffHoist }] };

  // ---- lit (second phase) ----
  // Kindling (the phase opener): the bill raised to the sky in fist and hook, the wrap catching; driven down head-first at
  // his feet, and the fire runs out round him.
  const skyward = { crouch: 0.25, lean: -0.25, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], chest: [-0.5, 0, 0], neck: [-0.3, 0, 0], head: [-0.55, 0, 0],
    armR: [-3.0, 0, 0.15], elbowR: [-0.2, 0, 0], haft: [-1.6, 0, 3.14], armL: [-2.9, 0, -0.15], elbowL: [-0.3, 0, 0] };
  // (pass 66) He ends on one knee, the bill planted head-first at his feet like a stake, his head bowed over it.
  // (pass 132) his whole back folds down over the stake with the blow, not only his arms
  // (pass 242) less deep for his new barrel of a body: at crouch .6 and lean .4 the belly lay on the stones, a judge saw him "sprawled"
  // (pass 243, the weapon judges: "he sprawls sideways") kneeling upright over the stake, his back no more than half bent
  const grounded = { crouch: 0.32, lean: 0.2, legL: [-1.25, 0, 0], kneeL: [1.2, 0, 0], legR: [0.35, 0, 0], kneeR: [1.4, 0, 0], chest: [0.32, 0, 0], neck: [0.1, 0, 0], head: [0.25, 0, 0],
    armR: [-1.7, 0, 0], elbowR: [-1.2, 0, 0], haft: [0.8, 0, 3.14], armL: [-1.75, 0, -0.1], elbowL: [-1.25, 0, 0] };   // (pass 346) 1.25 drove the stake 0.4 m through the deck
  ATTACK_POSES.pillagerKindling = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [{ windup: skyward, strike: grounded, follow: followOn(skyward, grounded) }] };

  // The Firebrand: the burning bill swung back low on his right; a wide sweep across in front of him that leaves a crescent
  // of fire, then the haft levelled and the spike driven through it at you.
  const brandBack = { crouch: 0.3, lean: 0.15, legL: [-0.4, 0, 0], legR: [0.5, 0, 0], spin: [0, -1.1, 0], chest: [0.05, -0.35, 0], neck: [0, 0.4, 0], head: [0, 0.55, 0],
    armR: [-1.0, 0, -1.1], elbowR: [-0.1, 0, 0], haft: [-0.2, -0.9, 4.7], armL: [-0.9, 0, -0.3], elbowL: [-0.8, 0, 0] };
  // (pass 66) The sweep ends side-on in a wide straddle, one-handed at full reach out to his left, the left hand let go and flung back.
  const brandAcross = { crouch: 0.3, lean: 0.12, legL: [-0.25, 0, -0.5], kneeL: [0.3, 0, 0], legR: [0.2, 0, 0.45], spin: [0, 1.3, 0], chest: [0.15, 0.45, 0], neck: [0, -0.4, 0], head: [0, -0.5, 0],
    armR: [-1.3, 0, 1.25], elbowR: [0, 0, 0], haft: [0.3, 1.4, 4.7], grip: false, armL: [-0.2, 0, -0.9], elbowL: [-0.3, 0, 0] };
  // (pass 66) Then the haft raised over his right shoulder, the spike down at you, and stabbed down through the flames.
  const overhand = { crouch: 0.14, lean: -0.05, legL: [-0.45, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.55, 0], chest: [-0.1, -0.25, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
    armR: [-2.4, 0, -0.35], elbowR: [-1.4, 0, 0], haft: [-0.3, 0.1, 1.6], armL: [-1.5, 0, -0.3], elbowL: [-0.7, 0, 0] };
  const stabbed = { crouch: 0.2, lean: 0.25, legL: [-0.85, 0, 0], kneeL: [0.45, 0, 0], legR: [0.55, 0, 0], spin: [0, 0.35, 0], chest: [0.25, 0.15, 0], head: [0.15, -0.15, 0],
    armR: [-1.35, 0, 0.1], elbowR: [-0.1, 0, 0], haft: [0.2, 0.06, 1.6], armL: [-0.95, 0, -0.1], elbowL: [-0.35, 0, 0] };
  ATTACK_POSES.pillagerFirebrand = { ease: swing, lag: { weapon: 0.1, armR: 0.04 },
    hits: [{ windup: brandBack, strike: brandAcross, follow: { ...brandAcross, spin: [0, 1.5, 0] } }, { windup: overhand, strike: stabbed, follow: followOn(overhand, stabbed, { crouch: 0.24 }) }] };
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  // (pass 353, judges 349: "only 1.3-1.5x the player on screen") his size: every length below that his body or bill reaches
  // (boxes, ranges, lunges, the grab, where fires stand) grows with him from pass 349's scale 2.05, so a box stays where the
  // bill is drawn. `G` (m): one length at his size.
  const SIZE = 2.5 / 2.05, G = m => +(m * SIZE).toFixed(2);
  const grow = b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'number' ? G(v) : v]));
  const RING = (from, to, width, time) => ({ ...grow({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3 }), ground: true, ring: { from: G(from), to: G(to), width: G(width), time } });
  const THRUST = grow({ w: 1.2, h: 1.6, d: 3.0, fwd: 1.8, y: 1.2 });
  const CUT = grow({ w: 3.4, h: 1.6, d: 2.8, fwd: 1.6, y: 1.2 });
  const CHOP = grow({ w: 1.6, h: 2.8, d: 3.4, fwd: 1.9, y: 1.1 });
  const CLEAVE = grow({ w: 1.8, h: 3.0, d: 3.8, fwd: 2.1, y: 1.2 });
  const HOOK = grow({ w: 5.4, h: 1.0, d: 3.2, fwd: 1.9, y: 0.55 });         // at the shins: roll it (it cannot be parried or blocked)
  const WHEEL = grow({ w: 6.6, h: 1.6, d: 6.6, fwd: 0, y: 1.1 }), WHEEL_LOW = { ...WHEEL, ...grow({ h: 0.9, y: 0.45 }) };
  const BUTT = grow({ w: 1.5, h: 1.6, d: 2.2, fwd: -1.3, y: 1.1 });
  const SWEEP = grow({ w: 6.6, h: 1.4, d: 3.6, fwd: 2.0, y: 1.0 });
  // Fires (a hit's `fire`): where they stand [m ahead, m to his left], how wide, how long, how hot.
  const arc = (R, angles) => angles.map(a => [G(R * Math.cos(a)), G(R * Math.sin(a))]);
  const FIRE = (at, r = 1.0, time = 6, dps = 12) => ({ at, r: G(r), time, dps });
  // Lit: the same attack, burning: an id, a name and fires laid by the hits named.
  const lit = (a, id, name, fires) => ({ ...JSON.parse(JSON.stringify(a)), id, name,
    hits: a.hits.map((h, i) => (fires[i] ? { ...JSON.parse(JSON.stringify(h)), fire: fires[i] } : JSON.parse(JSON.stringify(h)))) });

  // ---- cold: the harbour (pass 231) -----------------------------------------------------------------------------------
  // Captain Brann of Corvel (STORY.md) fights his harbour first: each blow re-skinned in its water (BOSS_FX.pillagerCaptain's
  // `harbour`), the anchor and the keel splashing the sea up out of the stones (`splash`), the hook hauling you in on a
  // rope; at half he torches the town and every blow burns. Ids, timings and hitboxes are the old ones
  // (tests/captain-reskin.cjs): only the names, said as he shouts them, and the look changed.
  // Harpoon Charge: levelled at the hip and drawn back; a dash and the spike at full reach, as a harpoon. Parry it.
  const thrust = { id: 'captainThrust', signal: 'blue', name: 'Harpoon Charge', anim: 'thrust', pose: 'pillagerThrust', tracking: { rate: 2.6, commit: 0.4 }, markers: glint(0), minRange: G(4.5), dash: { speed: 10.5, from: 0.45 },
    hits: [{ startup: 1.05, active: 0.16, follow: 0.2 }], recovery: 1.02, damage: 34, poise: 50, knock: 7, lunge: G(2.5), range: G(10), box: THRUST };
  // Cut the Rigging: down across, back up across, then straight down. Parry all three. (pass 346) chance .6: at the default .9
  // it was 43% of his starts.
  const threeCuts = { id: 'captainCombo', signal: 'blue', name: 'Cut the Rigging', anim: 'sweep', pose: 'pillagerThreeCuts', tracking: { rate: 3.2, commit: 0.75 }, markers: glint(0, 1, 2), chance: 0.6,
    hits: [{ startup: 0.75, active: 0.14, follow: 0.18 }, { startup: 0.45, active: 0.14, follow: 0.18 }, { startup: 0.85, active: 0.16, follow: 0.3, box: CHOP, damage: 28, hold: { at: 0.6, time: [0.25, 0.6], chance: 0.5, creep: 0.25 } }],
    followUps: [{ attack: 'captainHaftBack', if: 'behind', chance: 0.4 }],
    recovery: 0.95, damage: 22, poise: 30, knock: 5, lunge: G(1.8), range: G(2.8), box: CUT };
  // Drop Anchor!: heaved back behind his head, held; down into the floor like an anchor into the bay, the sea bursting up
  // round it. Roll it.
  const cleave = { id: 'captainOverhead', signal: 'red', name: 'Drop Anchor!', anim: 'chop', pose: 'pillagerCleave', tracking: { rate: 2.2, commit: 0.5 }, rollOnly: true, chance: 0.4,
    hits: [{ startup: 1.45, active: 0.14, follow: 0.4, hold: { at: 0.55, time: [0.4, 1], chance: 0.6, creep: 0.22 }, impact: { ring: 2.6, crack: 1.4, dust: 12, shake: 0.14, at: 0.85 } }],
    recovery: 1.32, damage: 58, heavy: true, hitstop: 0.22, poise: 80, knock: 8, lunge: G(1.4), range: G(3.2), box: CLEAVE };   // (pass 346) hitstop: his heaviest blow holds the world a beat past the formula's cap (.16)
  // Reel In: laid out low on his right; swept at your shins and hauled in on a rope like a catch, you with it (roll it:
  // nothing stops it but a roll); then a short chop where it landed you (parry it).
  const hook = { id: 'captainHook', signal: 'blue', name: 'Reel In', anim: 'sweep', pose: 'pillagerHook', tracking: { rate: 2.6, commit: 0.65 }, markers: glint(1), chance: 0.55,
    hits: [{ startup: 1.1, active: 0.16, follow: 0.3, pull: G(1.5), damage: 14, box: HOOK },
           { startup: 0.5, active: 0.14, follow: 0.3, still: true }], recovery: 1.5,
    damage: 30, poise: 50, knock: 6, lunge: G(0.8), range: G(4.0), box: CHOP };
  // Hard to Port!: wound right round like a helm; full round at full reach, then back the other way, low, a ring of spray
  // off the bill. Roll the first; jump or roll the second.
  const wheel = { id: 'captainWheel', signal: 'red', name: 'Hard to Port!', anim: 'sweep', pose: 'pillagerWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.45,
    hits: [{ startup: 1.15, active: 0.2, follow: 0.1, box: WHEEL }, { startup: 0.55, active: 0.2, follow: 0.35, damage: 22, box: WHEEL_LOW }], recovery: 1.92,
    damage: 26, poise: 45, knock: 7, lunge: G(0.5), range: G(3.6), box: WHEEL };
  // Off My Deck!: you are behind him; a look back over his shoulder and the iron shoe rammed into you.
  const haftBack = { id: 'captainHaftBack', signal: 'blue', name: 'Off My Deck!', anim: 'thrust', pose: 'pillagerHaftBack', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
    hits: [{ startup: 0.6, active: 0.14, follow: 0.25 }], recovery: 1.1, damage: 20, poise: 40, knock: 9, lunge: 0, range: G(2.6), box: BUTT };
  // No Drinking on Deck!: drinking where he can see it; the harpoon, sooner.
  const thrustPunish = { ...JSON.parse(JSON.stringify(thrust)), id: 'captainThrustPunish', signal: 'blue', name: 'No Drinking on Deck!', when: 'healing', minRange: 0, chance: 3,
    hits: [{ startup: 0.7, active: 0.16, follow: 0.2 }], tracking: { rate: 3.2, commit: 0.6 } };

  // String Him Up! (pass 287, his signature): the hook drawn back low on his left, the bill planted; a lunge and the hook
  // in; caught, hoisted up before his face and flung across the deck (Player.seize: struggle to cut it short). Roll it.
  const gaff = { id: 'captainGaff', signal: 'red', name: 'String Him Up!', anim: 'thrust', pose: 'pillagerGaff', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.45,
    hits: [{ startup: 1.2, active: 0.16, follow: 1.9, seize: { at: [G(0.6), G(2.9), G(1.6)], lift: 0.4, time: 1.8, dps: 9, escape: 0.22, throw: 12 } }], recovery: 0.9,
    damage: 8, poise: 40, knock: 0, lunge: G(2.0), range: G(3.0), box: grow({ w: 1.6, h: 1.8, d: 2.6, fwd: 1.6, y: 1.3 }) };
  // Boarding Leap! (pass 303, Aleix: "drop weak attacks and add new, better ones"; it replaces the Keelhaul): from
  // range he sinks into a deep crouch with the bill heaved behind his head, then all four metres of him leap at you
  // and come down blade first, the sea bursting up round it. Roll it late; he is stuck wrenching it out after.
  const board = { id: 'captainBoard', signal: 'red', name: 'Boarding Leap!', anim: 'chop', pose: 'pillagerBoard', tracking: { rate: 1.8, commit: 0.45 }, rollOnly: true, minRange: G(4.5), chance: 0.25,   // (pass 303) under the harpoon's 0.3: the leap is the rarer gap closer
   
    hits: [{ startup: 1.75, active: 0.16, follow: 0.5, leap: { from: 0.45, max: 11, short: G(2.0) }   /* (pass 353) lands 2.4 m short, not 1.7: the bigger body came down on the camera (judges 353) */, impact: { ring: 3.0, crack: 2.0, dust: 18, shake: 0.2 } }], recovery: 2.6,
    damage: 50, heavy: true, hitstop: 0.22, poise: 80, knock: 9, lunge: 0, range: 11, box: CLEAVE };

  // ---- lit: the fire -----------------------------------------------------------------------------------------------------
  // Torch the Harbour! (the phase opener): the bill raised to the sky, the wrap catches; driven down at his feet, a ring of fire runs
  // out along the floor (jump or roll it) and fires stand round him. He cannot be hurt through it (as every boss's change).
  const kindling = { id: 'captainKindling', signal: 'red', name: 'Torch the Harbour!', anim: 'stomp', pose: 'pillagerKindling', noParry: true, rollOnly: true, invulnerable: true, tracking: { rate: 1.6, commit: 0.5 }, chance: 0.1,
    hits: [{ startup: 1.6, active: 0.5, follow: 0.4, box: RING(0.6, 7.0, 1.3, 0.55), impact: { ring: 4.0, crack: 1.4, dust: 18, shake: 0.16 },
      fire: FIRE(arc(4.6, [0, 1.05, 2.1, 3.14, 4.19, 5.24]), 1.2, 9, 12) }], recovery: 2.1,
    damage: 28, poise: 50, knock: 8, lunge: 0, range: G(6), box: RING(0.6, 7.0, 1.3, 0.55) };
  // Fire Ship: swung back low and burning, as a fire ship sent into the harbour; a wide sweep that leaves a crescent of fire ahead of him (roll it), then
  // the spike driven through the flames at you (parry it).
  const firebrand = { id: 'captainFirebrand', signal: 'blue', name: 'Fire Ship', anim: 'sweep', pose: 'pillagerFirebrand', tracking: { rate: 2.4, commit: 0.6 }, markers: glint(1), chance: 0.6,
    hits: [{ startup: 1.15, active: 0.18, follow: 0.15, noParry: true, box: SWEEP, fire: FIRE(arc(3.3, [-1.0, -0.5, 0, 0.5, 1.0]), 0.95, 7, 12) },
           { startup: 0.6, active: 0.16, follow: 0.3, damage: 30, box: { ...THRUST, d: G(3.4), fwd: G(2.2) } }], recovery: 1.5,
    damage: 26, poise: 45, knock: 6, lunge: G(0.6), range: G(4.0), box: SWEEP };
  // Burning variants: the finishing chop, the cleave and the boarding leap leave fire where they land.
  const cutsLit = lit(threeCuts, 'captainComboLit', 'Burn the Rigging', { 2: FIRE([[G(2.2), 0]], 1.1, 6) });
  const cleaveLit = lit(cleave, 'captainOverheadLit', 'Red-Hot Anchor', { 0: FIRE([[2.6, 0], [4.1, 0.2], [5.6, -0.2]].map(p => p.map(G)), 1.0, 7) });
  const boardLit = lit(board, 'captainBoardLit', 'Boarding Ablaze', { 0: FIRE(arc(2.0, [0, 2.1, 4.19]), 1.1, 7) });

  const CAPTAIN = {
    id: 'pillagerCaptain', model: 'pillagerCaptain', name: 'Captain Brann',
    frameTop: 1.2,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: 'Captain Brann of Corvel, who burns what he can\'t carry. His bill harpoons you from afar, cuts the rigging three times (parry them), drops like an anchor (roll it), and its hook reels you in for the chop. At half his strength he torches the harbour: where the burning bill lands, fire stays on the floor. Step out of it.',
    scale: 2.5, bulk: 1.0, radius: G(0.66), bodyRadius: G(1.05), solidRadius: G(1.05),   // (pass 364) solidRadius: his bulk kept off his mast and gunwale, as off the player. (pass 353) 2.05 -> 2.5, every reach with him (`SIZE`): judges 349 saw him 1.3-1.5x the player from the game camera. (pass 303) a hunched giant, 2.2x the young pirate; his reach is the boxes', kept. (pass 336) 2.25 -> 2.05 with his `stature`: as tall as before, the height in his legs, the arms' 1.12 keeping the bill's reach
    color: 0x3a2c28, weapon: 'spear', idle: 'guard',
    visual: { skin: 0x4a4440, skinMetal: 0.4, metal: 0.35, roughness: 0.55, rim: 0.9, cloak: true },   // only the box rig's, drawn when the model is off: his look is MODEL_DEFS.pillagerCaptain's
    // hp: the old Captain's (v7.41.0), now over two phases on one bar.
    hp: 1800, poise: 200, noRepeat: 2, speed: 2.4,   // (pass 346) noRepeat: Cut the Rigging came 8 times running (tools/boss-fight-log.cjs)
    turnRate: 3.4, trackRate: 1.6, approach: 0.55, kite: 0.15,
    cooldown: [1.18, 2.35], flinchTime: 0, staggerTime: 1.4, parriedTime: 1.9,
    defaultPhases: ['cold', 'lit'],
    phases: {
      cold: { hp: 1800, attacks: ['captainThrust', 'captainCombo', 'captainOverhead', 'captainHook', 'captainWheel', 'captainBoard', 'captainHaftBack', 'captainThrustPunish', 'captainGaff'] },
      // At half his strength he lights the bill: only the bill burns (his armour stays cold), and it leaves fire behind.
      lit: { at: 0.5, name: 'Captain Brann, Corvel Ablaze', opener: 'captainKindling', ignite: 'weapon', reveal: ['burn'],
        revealBurst: { color: 0xff6a20, count: 40, speed: 6 },
        cooldown: [1.0, 2.1], approach: 0.75, kite: 0.05, speed: 2.7, trackRate: 1.9,
        attacks: ['captainKindling', 'captainThrust', 'captainComboLit', 'captainOverheadLit', 'captainHook', 'captainWheel', 'captainBoardLit', 'captainFirebrand',
                  'captainHaftBack', 'captainThrustPunish', 'captainGaff'] },
    },
    attacks: [thrust, threeCuts, cleave, hook, wheel, board, haftBack, thrustPunish, gaff, kindling, firebrand, cutsLit, cleaveLit, boardLit],
  };
  ENEMY_DEFS.push(CAPTAIN); ENEMY_BY_ID[CAPTAIN.id] = CAPTAIN;
}

