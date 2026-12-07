// Moved from js/data/bosses/castellans.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
// ============================================================================
// Hale and Harrow, the Castellans (v7.40.0; their own since v7.62.0), the bosses of Level 8, js/levels/saltgrave.js (STORY.md 10d)
// ============================================================================
// Twin sisters who split the one suit of armour that came back gilded from Aurel, fought as a pair on the tower roof. The
// suit decides their fighting: Hale has its top half (the helm, the breastplate, the bearded axe) and fights with the axe;
// Harrow has its bottom half (the gauntlets, the greaves) and fights with fists and feet. They fight as one castellan in
// two bodies: some of their blows call the other's (`cue`, js/enemy.js): Harrow's stamps send you jumping and Hale's
// cleave comes down where you land; Hale's turning axe sends you back and Harrow slides in at your feet. While both stand
// each waits longer between blows. When one falls, the other kneels by her, rises in her sister's half of the suit too
// (an `alone` phase on the same bar; its `reveal` puts the hidden half on), and fights on with the axe and the greaves, faster.
//
// Every wind-up is its own. Hale: the axe high behind her head (the cleave), low behind her right hip (the hook), upright
// before her face (the salute), yoked across her shoulders (the turn), trailing as she crouches (the leap), held out flat
// at her right (the wind). Harrow: a knee raised high (the stamps), both fists over her left shoulder (the hammer), fists
// at her chin (the jab), a sprinter's crouch (the falling weight), a run-up (the slide). Axe angles below: the haft's pitch
// is about armR.x + elbowR.x + weapon.x - 0.25 (0 level ahead, -1.57 straight up, positive dips the head).

// ---- their figures: the salvage sisters of Brassdeep (STORY.md 13), built in Blender (tools/blender/castellans.py) -----
// The boss rework (pass 299, Aleix: scary, like the old souls bosses): one script builds both, one piece per bone,
// named castellans:<sister>_<bone>__<slot>. Hale wears the diving suit: a hulking corroded brass helmet, one barred port
// with two eyes burning in its dark, a bolted corselet hung with lead weights, patched orange canvas, the air hose, the
// salvage axe (a crescent blade, a gaff hook on its back). Harrow wears her own clothes and the suit's lead boots: a wild
// red mane and braid, a manic grin, a torn teal shirt, a belt of diving weights, chain round her forearms and lead knuckle
// blocks. Each carries the other's half hidden (`hidden`), for the `whole` phase to put on.
{
  const flat = (tint, decay = 0, more = {}) => ({ tex: 'abbeyLinen', tint, decay, ...more });
  const KIT = {
    brass: flat(0xf0a020, 0.1, { rim: 0.5 }), verd: flat(0x2cc0a0, 0.15), glass: { tex: 'ashSoot', tint: 0x08201c, decay: 0, rim: 0.6 },
    glow: { glow: 0xc8ff70 }, shell: flat(0xf0ead8, 0.1), lead: { tex: 'knightPlate', tint: 0x48505c, decay: 0.2, rim: 0.4 },
    haft: { tex: 'churchOak', tint: 0x6a3a1a, decay: 0.2, rim: 0.3 }, steel: flat(0xe8eef4, 0, { rim: 1.2, steel: true }),
  };
  const HELM = Object.fromEntries(['brass', 'verd', 'glass', 'glow', 'shell', 'lead'].map(k => [`helm${k[0].toUpperCase()}${k.slice(1)}`, KIT[k]]));
  const ANIM = {
    idle: { breathRate: 0.7, breath: 0.022, headDrift: 0.04, sway: 0.016, twitch: 0.2 }, walk: { twist: 0.1, roll: 0.06, headNod: 0.04, elbow: 0.2, drag: 0.12 },
    flinch: { head: 0.35, chest: 0.35, arms: 0.3 }, death: { buckle: 1, slump: 0.7 }, cloth: [],   // no loincloths (the base's loin bones)
  };
  const parts = (sis, bones) => Object.entries(bones).flatMap(([bone, list]) => list.map(slot =>
    ({ use: 'baked', mesh: `castellans:${sis}_${bone}__${slot}`, bone, slot, tile: 0.42, ...(bone === 'weapon' ? { weapon: true } : {}) })));
  const base = { extends: 'ironKnight', faction: 'brassdeep', budget: 'boss', fit: 1.0, limbSides: 8, rim: 0.5, limbs: {},
    proportions: { shoulderX: 0.38, torsoW: 0.27, torsoD: 0.21, armR: 0.08, legR: 0.1, headR: 0.15, handR: 0.08, footLen: 0.36 },
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null }, weapon: null,
    softJoints: { chest: 0.3, neck: 0.08, armL: 0.12, armR: 0.12, elbowL: 0.1, elbowR: 0.1, legL: 0.16, legR: 0.16, kneeL: 0.12, kneeR: 0.12 },
    // (pass 139, docs/bosses/system.md 4) the wind-up's tell sits on what strikes, never over the body: the axe's head
    // (each model's `edgeTell`), the butt of the haft, a fist, the right elbow or knee, a lead boot's toe (a hit's `tell`).
    // A heavy's halo grows there instead of washing the whole figure (`tellsGrow`). Both carry every tell: alone, either
    // sister makes the other's blows. Positions are bone-local at rest.
    tells: { fistL: { bone: 'elbowL', at: [0, -0.34, 0.02], size: 0.7 }, fistR: { bone: 'elbowR', at: [0, -0.34, 0.02], size: 0.7 },
      elbow: { bone: 'elbowR', at: [0, 0.02, -0.07], size: 0.65 }, knee: { bone: 'kneeR', at: [0, 0.02, 0.09], size: 0.65 },
      footL: { bone: 'kneeL', at: [0, -0.37, 0.14], size: 0.65 }, footR: { bone: 'kneeR', at: [0, -0.37, 0.14], size: 0.65 },
      butt: { bone: 'weapon', at: [0, -0.045, -0.38], size: 0.55 } },
    tellsGrow: true };

  // Hale: the suit, the helmet, the axe; hidden, Harrow's lead boots (`pairLead`, `pairBrass`), over her suit boots.
  MODEL_DEFS.castellanHale = { ...base,
    posture: { chest: [0.1, 0, 0], neck: [0.08, 0, 0], head: [-0.06, 0, 0], armL: [0, 0, -0.08], armR: [0, 0, 0.06], elbowL: [-0.35, 0, 0], elbowR: [-0.55, 0, 0] },   // hunched, the helmet low between her shoulders
    materials: { ...KIT, pairLead: KIT.lead, pairBrass: KIT.brass,
      canvas: flat(0xf07a18, 0.15), patch: flat(0xa04010, 0.15), hose: { tex: 'ashSoot', tint: 0x201a18, decay: 0.1, rim: 0.3 },
      glove: { tex: 'crackedLeather', tint: 0x5a3018, decay: 0.2 }, boots: { tex: 'crackedLeather', tint: 0x3a2214, decay: 0.2 } },
    bones: {},
    parts: parts('hale', {
      head: ['brass', 'glass', 'glow', 'verd', 'shell'], chest: ['canvas', 'patch', 'brass', 'lead', 'shell', 'hose'], spin: ['canvas', 'glove', 'lead'],
      armL: ['canvas'], armR: ['canvas'], elbowL: ['canvas', 'glove', 'brass'], elbowR: ['canvas', 'glove', 'brass'],
      legL: ['canvas'], legR: ['canvas'], kneeL: ['boots', 'pairLead', 'pairBrass'], kneeR: ['boots', 'pairLead', 'pairBrass'],
      weapon: ['haft', 'brass', 'lead', 'steel'] }),
    hidden: ['pairLead', 'pairBrass'],
    edgeTell: { slot: 'steel', size: 0.55, along: 0.85 },   // the crescent blade, not the haft in her hands
    eyes: { color: 0xc8ff70, size: 0.03, spread: 0.065, at: [0, 0.03, 0.27] },   // two eyes burning in the port's dark, read from the game camera (pass 287's lesson)
    anim: ANIM,
  };

  // Harrow: her own clothes, the lead boots, chained fists; hidden, Hale's helmet, corselet and axe (`helm*`, `haft`),
  // put on in the `whole` phase (her face and hair go under the helmet).
  MODEL_DEFS.castellanHarrow = { ...base,
    posture: { chest: [0.14, 0, 0], neck: [0.06, 0, 0], head: [-0.08, 0, 0], armL: [0, 0, -0.12], armR: [0, 0, 0.12], elbowL: [-0.8, 0, 0], elbowR: [-0.8, 0, 0] },   // fists up, leaning in
    materials: { ...KIT, ...HELM, helmAxe: KIT.steel,
      face: { tex: 'paleSkin', tint: 0xffc8a0, decay: 0 }, skin: { tex: 'paleSkin', tint: 0xffc8a0, decay: 0 },
      eye: flat(0xffffff), dark: { tex: 'ashSoot', tint: 0x1a0c08, decay: 0.2 }, hair: flat(0xf05a14, 0.1),
      shirt: flat(0x1aa8a0, 0.15), trousers: flat(0x283070, 0.15), chain: { tex: 'knightPlate', tint: 0x8a929c, decay: 0.2, rim: 0.6 },
      hose: { tex: 'crackedLeather', tint: 0x3a2214, decay: 0.2 } },
    bones: { braid: { parent: 'head', at: [0, 0.03, -0.2] } },
    parts: parts('harrow', {
      head: ['face', 'eye', 'dark', 'hair', 'helmBrass', 'helmGlass', 'helmGlow', 'helmVerd', 'helmShell'], braid: ['hair', 'lead'], neck: ['skin'],
      chest: ['shirt', 'helmBrass', 'helmLead', 'helmShell'], spin: ['shirt', 'trousers', 'hose', 'lead'],
      armL: ['shirt', 'skin'], armR: ['shirt', 'skin'], elbowL: ['skin', 'chain', 'lead', 'brass'], elbowR: ['skin', 'chain', 'lead', 'brass'],
      legL: ['trousers'], legR: ['trousers'], kneeL: ['lead', 'brass'], kneeR: ['lead', 'brass'],
      weapon: ['haft', 'helmBrass', 'helmLead', 'helmAxe'] }),
    hidden: ['helmBrass', 'helmGlass', 'helmGlow', 'helmVerd', 'helmShell', 'helmLead', 'helmAxe', 'haft'],
    edgeTell: { slot: 'helmAxe', size: 0.55, along: 0.85 },   // the axe's blade, once the whole phase puts it in her hands
    eyes: null,
    anim: { ...ANIM, hang: [{ bone: 'braid', k: 16, damp: 2.4, gain: 0.05 }] },
  };
}

// ---- key poses (js/data/attack-poses.js format) -------------------------------------------------------------------------
{
  // ---- Hale: the axe ----
  // Crown Cleave: upright, back arched, the axe raised high over her head in both hands, its head standing up over her helm
  // (pass 139: it hung down her back, its halo hidden from the player); held; then brought straight down.
  const crown = {
    windup: { crouch: 0.08, lean: -0.22, legL: [-0.35, 0, 0], legR: [0.3, 0, 0], chest: [-0.4, 0, 0], neck: [-0.1, 0, 0], head: [0.1, 0, 0],
      armR: [-2.95, 0, -0.05], elbowR: [-0.6, 0, 0], weapon: [2.3, 0, 0], armL: [-2.8, 0, -0.35], elbowL: [-0.7, 0, 0] },
    strike: { crouch: 0.32, lean: 0.5, legL: [-0.7, 0, 0], legR: [0.45, 0, 0], chest: [0.45, 0, 0], neck: [0.15, 0, 0], head: [0.05, 0, 0],
      armR: [-0.85, 0, 0.05], elbowR: [0, 0, 0], weapon: [1.75, 0, 0], armL: [-0.95, 0, -0.35], elbowL: [-0.2, 0, 0] },
    follow: { crouch: 0.34, lean: 0.55, legL: [-0.72, 0, 0], legR: [0.47, 0, 0], chest: [0.5, 0, 0], neck: [0.2, 0, 0], head: [0.1, 0, 0],
      armR: [-0.75, 0, 0.05], elbowR: [0, 0, 0], weapon: [1.8, 0, 0], armL: [-0.85, 0, -0.35], elbowL: [-0.2, 0, 0] },
  };
  ATTACK_POSES.haleCrownCleave = { ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [crown] };

  // The Beard's Hook: the axe wound low behind her right hip, head down; a rising sweep up and across; then the beard
  // hooked back across at head height.
  const hook = {
    rise: {
      windup: { crouch: 0.32, lean: 0.25, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, -1.1, 0], chest: [0.2, -0.35, 0], neck: [0, 0.35, 0], head: [0.1, 0.45, 0],
        armR: [0.65, 0, -0.35], elbowR: [-0.2, 0, 0], weapon: [0.9, 0, 0], armL: [-0.4, 0, 0.3], elbowL: [-0.6, 0, 0] },
      strike: { crouch: 0.16, lean: 0.05, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.95, 0], chest: [-0.15, 0.4, 0], neck: [0, -0.3, 0], head: [-0.05, -0.4, 0],
        armR: [-2.2, 0, 0.55], elbowR: [-0.2, 0, 0], weapon: [0.6, 0, 0], armL: [-0.5, 0, 0.5], elbowL: [-0.5, 0, 0] },
      follow: { crouch: 0.15, lean: 0.02, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.1, 0], chest: [-0.2, 0.45, 0], neck: [0, -0.35, 0], head: [-0.05, -0.45, 0],
        armR: [-2.45, 0, 0.6], elbowR: [-0.4, 0, 0], weapon: [0.8, 0, 0], armL: [-0.5, 0, 0.5], elbowL: [-0.5, 0, 0] },
    },
    back: {
      windup: { crouch: 0.18, lean: 0.05, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.15, 0], chest: [-0.15, 0.45, 0], neck: [0, -0.4, 0], head: [0, -0.5, 0],
        armR: [-1.9, 0, 0.9], elbowR: [-0.6, 0, 0], weapon: [1.0, 0, 0], armL: [-0.5, 0, 0.5], elbowL: [-0.5, 0, 0] },
      strike: { crouch: 0.24, lean: 0.2, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.75, 0], chest: [0.1, -0.4, 0], neck: [0, 0.25, 0], head: [0, 0.4, 0],
        armR: [-1.45, 0, -0.7], elbowR: [-0.9, 0, 0], weapon: [1.2, 0, 0], armL: [-0.4, 0, 0.3], elbowL: [-0.5, 0, 0] },
      follow: { crouch: 0.26, lean: 0.22, legL: [-0.62, 0, 0], legR: [0.46, 0, 0], spin: [0, -0.95, 0], chest: [0.12, -0.45, 0], neck: [0, 0.3, 0], head: [0, 0.45, 0],
        armR: [-1.3, 0, -0.85], elbowR: [-1.1, 0, 0], weapon: [1.25, 0, 0], armL: [-0.4, 0, 0.3], elbowL: [-0.5, 0, 0] },
    },
  };
  ATTACK_POSES.haleBeardsHook = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
    lag: { weapon: 0.08, armR: 0.05, elbowR: 0.06 }, hits: [hook.rise, hook.back] };

  // The Helm's Salute: the haft raised upright before her face, the axe head over her helm, still; then the top spike
  // driven down and out at you in one long step.
  const salute = {
    windup: { crouch: 0.1, lean: -0.05, legL: [-0.25, 0, 0], legR: [0.25, 0, 0], chest: [-0.12, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
      armR: [-1.15, 0, 0.12], elbowR: [-1.1, 0, 0], weapon: [0.95, 0, 0], armL: [-1.0, 0, -0.45], elbowL: [-1.5, 0, 0] },
    strike: { crouch: 0.3, lean: 0.38, legL: [-0.9, 0, 0], legR: [0.6, 0, 0], spin: [0, 0.2, 0], chest: [0.3, 0.1, 0], neck: [0.05, -0.1, 0], head: [0.05, -0.1, 0],
      armR: [-1.45, 0, 0.05], elbowR: [0, 0, 0], weapon: [1.75, 0, 0], armL: [-1.2, 0, -0.35], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.32, lean: 0.42, legL: [-0.92, 0, 0], legR: [0.62, 0, 0], spin: [0, 0.22, 0], chest: [0.32, 0.1, 0], neck: [0.05, -0.1, 0], head: [0.05, -0.1, 0],
      armR: [-1.4, 0, 0.05], elbowR: [0, 0, 0], weapon: [1.8, 0, 0], armL: [-1.15, 0, -0.35], elbowL: [-0.45, 0, 0] },
  };
  ATTACK_POSES.haleHelmsSalute = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [salute] };

  // The Wall Turns: the axe yoked across her shoulders, wound to her left; she turns full round twice with it held out.
  const yoke = { crouch: 0.22, lean: 0.05, legL: [-0.4, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.0, 0], chest: [0, 0.45, 0], neck: [0, -0.5, 0], head: [0, -0.6, 0],
    armR: [-2.5, 0, -0.5], elbowR: [-1.9, 0, 0], weapon: [1.4, 0, 0], armL: [-2.2, 0, 0.7], elbowL: [-1.7, 0, 0] };
  const out = (turn, sink = 0) => ({ tip: [0, turn, 0], crouch: 0.26 + sink, lean: 0.1 + sink, legL: [-0.45, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.5, 0], chest: [0.05, -0.3, 0], neck: [0, 0.2, 0], head: [0, 0.3, 0],
    armR: [-1.45, 0, -0.95], elbowR: [0, 0, 0], weapon: [1.55, 0, 0], armL: [-0.5, 0, 0.9], elbowL: [-0.3, 0, 0] });
  // The two turns run on through the strikes and the steps between them (the boxes round her are short; the body keeps going).
  const T = Math.PI;
  ATTACK_POSES.haleWallTurns = { ease: { windup: 'inOutSine', active: 'linear', follow: 'linear', recovery: 'inOutCubic' }, lag: { tip: 0, spin: 0, chest: 0.05 }, hits: [
    { windup: yoke, strike: out(-1.1 * T), follow: out(-1.4 * T) },
    { windup: out(-1.8 * T), strike: out(-2.9 * T, 0.1), follow: out(-4 * T, 0.14),   // (pass 138, body check) she sinks into the second turn
      // (pass 139) dipping into it, the axe dragged behind her chest, then flung out wide as she comes round
      via: { windup: [{ t: 0.5, rel: true, crouch: 0.06, lean: 0.06, chest: [0.1, -0.12, 0], armR: [0.12, 0, 0.1] }],
             active: [{ t: 0.5, rel: true, lean: 0.05, chest: [0, -0.15, 0], armR: [0, 0, -0.15] }] } },
  ] };

  // Off the Rampart: down in a deep crouch, the axe trailing low behind her; she leaps and comes down axe first.
  ATTACK_POSES.haleOffTheRampart = { ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.48, lean: 0.4, legL: [-0.8, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.35, 0], chest: [0.35, -0.2, 0], neck: [-0.3, 0, 0], head: [-0.3, 0, 0],
      armR: [0.85, 0, -0.25], elbowR: [-0.1, 0, 0], weapon: [0.5, 0, 0], armL: [0.6, 0, 0.3], elbowL: [-0.2, 0, 0] },
    strike: { ...crown.strike, spin: [0, 0.15, 0] }, follow: { ...crown.follow, crouch: 0.4, lean: 0.62, spin: [0, 0.35, 0], chest: [0.55, 0.1, 0] } }] };

  // Salt Wind: the axe held out flat at her right, the head trailing; swept across her front, and the wind it raises flies on.
  const wind = {
    windup: { crouch: 0.22, lean: 0.05, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, -1.2, 0], chest: [0, -0.4, 0], neck: [0, 0.6, 0], head: [0, 0.7, 0],
      armR: [-1.3, 0, -1.2], elbowR: [-0.1, 0, 0], weapon: [1.5, 0, 0], armL: [-0.6, 0, 0.6], elbowL: [-0.4, 0, 0] },
    strike: { crouch: 0.24, lean: 0.12, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.9, 0], chest: [0.05, 0.4, 0], neck: [0, -0.4, 0], head: [0, -0.5, 0],
      armR: [-1.4, 0, 0.75], elbowR: [-0.1, 0, 0], weapon: [1.5, 0, 0], armL: [-0.3, 0, 0.3], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.24, lean: 0.12, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 1.05, 0], chest: [0.05, 0.45, 0], neck: [0, -0.45, 0], head: [0, -0.55, 0],
      armR: [-1.35, 0, 0.9], elbowR: [-0.15, 0, 0], weapon: [1.5, 0, 0], armL: [-0.3, 0, 0.3], elbowL: [-0.4, 0, 0] },
  };
  ATTACK_POSES.haleSaltWind = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutSine' }, lag: { weapon: 0.08, armR: 0.05 }, hits: [wind] };

  // The Haft's Heel: a look over her right shoulder, the haft slid through her hands; the butt driven back past her hip.
  ATTACK_POSES.haleHaftsHeel = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.14, spin: [0, 0.3, 0], chest: [0.05, 0.25, 0], neck: [0, -0.55, 0], head: [0.05, -1.05, 0],
      armR: [-1.0, 0, 0.1], elbowR: [-1.1, 0, 0], weapon: [1.7, 0, 0], armL: [-1.0, 0, -0.3], elbowL: [-0.9, 0, 0] },
    strike: { crouch: 0.22, lean: -0.15, legL: [-0.15, 0, 0], legR: [0.6, 0, 0], spin: [0, -0.55, 0], chest: [0.1, -0.4, 0], neck: [0, -0.4, 0], head: [0.05, -0.8, 0],
      armR: [0.85, 0, -0.1], elbowR: [-0.15, 0, 0], weapon: [0.55, 0, 0], armL: [0.6, 0, 0.2], elbowL: [-0.3, 0, 0] },
    follow: { crouch: 0.24, lean: -0.16, legL: [-0.17, 0, 0], legR: [0.62, 0, 0], spin: [0, -0.62, 0], chest: [0.12, -0.45, 0], neck: [0, -0.4, 0], head: [0.05, -0.8, 0],
      armR: [0.9, 0, -0.1], elbowR: [-0.1, 0, 0], weapon: [0.5, 0, 0], armL: [0.65, 0, 0.2], elbowL: [-0.3, 0, 0] } }] };

  // The Hewing (pass 138): the haft choked short and laid back over her left shoulder, the head behind her ear, left foot
  // forward, a woodcutter's grip; hewn down across to her right, then swung back over her right shoulder and hewn down
  // across to her left, a step in on each.
  ATTACK_POSES.haleHewing = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.07, armR: 0.04 }, hits: [
    { windup: { crouch: 0.18, lean: 0, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.7, 0], chest: [-0.1, 0.35, 0], neck: [0, -0.35, 0], head: [0, -0.4, 0],
        armR: [-2.4, 0, 0.6], elbowR: [-1.3, 0, 0], weapon: [0.6, 0, 0], armL: [-2.0, 0, 0.5], elbowL: [-1.4, 0, 0] },
      strike: { crouch: 0.3, lean: 0.35, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.55, 0], chest: [0.35, -0.35, 0], neck: [0, 0.3, 0], head: [0, 0.35, 0],
        armR: [-0.9, 0, -0.45], elbowR: [-0.1, 0, 0], weapon: [1.5, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.3, 0, 0] },
      follow: { crouch: 0.33, lean: 0.42, legL: [-0.62, 0, 0], legR: [0.47, 0, 0], spin: [0, -0.75, 0], chest: [0.42, -0.45, 0], neck: [0, 0.35, 0], head: [0, 0.4, 0],
        armR: [-0.7, 0, -0.6], elbowR: [-0.1, 0, 0], weapon: [1.6, 0, 0], armL: [-0.75, 0, -0.15], elbowL: [-0.3, 0, 0] } },
    { windup: { crouch: 0.16, lean: 0, legL: [0.4, 0, 0], legR: [-0.5, 0, 0], spin: [0, -0.8, 0], chest: [-0.15, -0.4, 0], neck: [0, 0.4, 0], head: [0, 0.45, 0],
        armR: [-2.6, 0, -0.5], elbowR: [-1.2, 0, 0], weapon: [0.7, 0, 0], armL: [-2.2, 0, -0.3], elbowL: [-1.3, 0, 0] },
      strike: { crouch: 0.34, lean: 0.4, legL: [0.45, 0, 0], legR: [-0.65, 0, 0], spin: [0, 0.6, 0], chest: [0.4, 0.35, 0], neck: [0, -0.3, 0], head: [0, -0.35, 0],
        armR: [-0.85, 0, 0.35], elbowR: [-0.1, 0, 0], weapon: [1.55, 0, 0], armL: [-0.8, 0, 0.3], elbowL: [-0.3, 0, 0] },
      follow: { crouch: 0.37, lean: 0.46, legL: [0.47, 0, 0], legR: [-0.67, 0, 0], spin: [0, 0.8, 0], chest: [0.48, 0.45, 0], neck: [0, -0.35, 0], head: [0, -0.4, 0],
        armR: [-0.65, 0, 0.5], elbowR: [-0.1, 0, 0], weapon: [1.65, 0, 0], armL: [-0.65, 0, 0.4], elbowL: [-0.3, 0, 0] } },
  ] };

  // ---- Harrow: fists and greaves ----
  // Stamp the Stones: a knee raised high, arms out for balance, held; the greave stamped down and the stones ring out;
  // the other knee, the other stamp, wider.
  const lift = side => ({ crouch: 0.04, lean: -0.12, chest: [-0.15, 0, side * 0.08], head: [0.15, 0, 0],
    ...(side < 0 ? { legL: [-1.55, 0, 0], kneeL: [1.45, 0, 0], legR: [0.05, 0, 0] } : { legR: [-1.55, 0, 0], kneeR: [1.45, 0, 0], legL: [0.05, 0, 0] }),
    armL: [-0.5, 0, 1.05], elbowL: [-0.3, 0, 0], armR: [-0.5, 0, -1.05], elbowR: [-0.3, 0, 0] });
  const stamp = side => ({ crouch: 0.36, lean: 0.32, chest: [0.3, 0, 0], head: [0.2, 0, 0],
    ...(side < 0 ? { legL: [-0.55, 0, 0], kneeL: [0.25, 0, 0], legR: [0.45, 0, 0] } : { legR: [-0.55, 0, 0], kneeR: [0.25, 0, 0], legL: [0.45, 0, 0] }),
    armL: [-0.2, 0, 0.55], elbowL: [-0.9, 0, 0], armR: [-0.2, 0, -0.55], elbowR: [-0.9, 0, 0] });
  const stampOn = side => ({ ...stamp(side), crouch: 0.44, lean: 0.42, chest: [0.42, 0, 0], head: [0.25, 0, 0] });   // (pass 138) her weight goes on down
  const stamps = { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' };
  ATTACK_POSES.harrowStamp = { ease: stamps, hits: [{ windup: lift(-1), strike: stamp(-1), follow: stampOn(-1) }, { windup: lift(1), strike: stamp(1), follow: stampOn(1) }] };

  // Hammer of Both Hands: the fists locked together and wound up over her left shoulder, held; then a diagonal smash
  // down across her body to the ground at her right.
  const hammer = {
    windup: { crouch: 0.12, lean: -0.12, legL: [-0.35, 0, 0], legR: [0.3, 0, 0], spin: [0, 0.85, 0], chest: [-0.3, 0.35, 0], neck: [0, -0.3, 0], head: [0.05, -0.3, 0],
      armR: [-2.75, 0, 0.75], elbowR: [-1.0, 0, 0], armL: [-2.75, 0, 0.05], elbowL: [-1.0, 0, 0] },
    strike: { crouch: 0.38, lean: 0.55, legL: [-0.75, 0, 0], legR: [0.5, 0, 0], spin: [0, -0.5, 0], chest: [0.5, -0.3, 0], neck: [0.15, 0.2, 0], head: [0.1, 0.2, 0],
      armR: [-0.6, 0, -0.35], elbowR: [-0.15, 0, 0], armL: [-0.75, 0, -0.55], elbowL: [-0.15, 0, 0] },
    follow: { crouch: 0.4, lean: 0.58, legL: [-0.77, 0, 0], legR: [0.52, 0, 0], spin: [0, -0.6, 0], chest: [0.52, -0.33, 0], neck: [0.15, 0.2, 0], head: [0.1, 0.2, 0],
      armR: [-0.5, 0, -0.4], elbowR: [-0.1, 0, 0], armL: [-0.65, 0, -0.6], elbowL: [-0.1, 0, 0] },
  };
  ATTACK_POSES.harrowHammer = { ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { armR: 0.06, armL: 0.06 }, hits: [hammer] };

  // Knuckle and Heel: fists at her chin; a left jab, a right hook swung round, a front kick with the greave's point.
  const guard = { armL: [-1.25, 0, 0.15], elbowL: [-2.0, 0, 0], armR: [-1.05, 0, -0.15], elbowR: [-2.1, 0, 0] };
  ATTACK_POSES.harrowKnuckleHeel = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [
    { windup: { ...guard, crouch: 0.18, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.35, 0], chest: [0.1, -0.2, 0], neck: [0, 0.2, 0], head: [0.1, 0.25, 0] },
      strike: { ...guard, crouch: 0.2, lean: 0.22, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, 0.4, 0], chest: [0.15, 0.25, 0], neck: [0, -0.2, 0], head: [0.05, -0.25, 0],
        armL: [-1.6, 0, -0.05], elbowL: [-0.05, 0, 0] },
      follow: { ...guard, crouch: 0.24, lean: 0.28, legL: [-0.58, 0, 0], legR: [0.42, 0, 0], spin: [0, 0.6, 0], chest: [0.2, 0.35, 0], neck: [0, -0.3, 0], head: [0.05, -0.35, 0],
        armL: [-1.55, 0, -0.1], elbowL: [-0.1, 0, 0] } },
    { windup: { ...guard, crouch: 0.2, lean: 0.1, legL: [-0.45, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.7, 0], chest: [0.1, -0.4, 0], neck: [0, 0.35, 0], head: [0.05, 0.4, 0],
        armR: [-1.25, 0, -1.0], elbowR: [-1.2, 0, 0] },
      strike: { ...guard, crouch: 0.22, lean: 0.2, legL: [-0.5, 0, 0], legR: [0.45, 0, 0], spin: [0, 0.85, 0], chest: [0.15, 0.4, 0], neck: [0, -0.35, 0], head: [0.05, -0.4, 0],
        armR: [-1.5, 0, 0.55], elbowR: [-1.25, 0, 0] },
      follow: { ...guard, crouch: 0.26, lean: 0.24, legL: [-0.52, 0, 0], legR: [0.47, 0, 0], spin: [0, 1.1, 0], chest: [0.2, 0.5, 0], neck: [0, -0.4, 0], head: [0.05, -0.45, 0],
        armR: [-1.45, 0, 0.75], elbowR: [-1.3, 0, 0] } },
    { windup: { ...guard, crouch: 0.08, lean: -0.22, legL: [0.1, 0, 0], legR: [-1.35, 0, 0], kneeR: [1.7, 0, 0], spin: [0, 0.1, 0], chest: [-0.15, 0, 0] },
      strike: { ...guard, crouch: 0.1, lean: -0.35, legL: [0.15, 0, 0], legR: [-1.55, 0, 0], kneeR: [0.05, 0, 0], spin: [0, 0.15, 0], chest: [-0.2, 0, 0] },
      follow: { ...guard, crouch: 0.1, lean: -0.32, legL: [0.15, 0, 0], legR: [-1.45, 0, 0], kneeR: [0.15, 0, 0], spin: [0, 0.15, 0], chest: [-0.2, 0, 0] } },
  ] };

  // The Falling Weight: a sprinter's crouch, both arms swung back; she leaps and comes down on both knees, greaves first,
  // and the stones ring out from where she lands.
  const kneesDown = { crouch: 0.6, lean: 0.25, legL: [-1.25, 0, 0], kneeL: [1.6, 0, 0], legR: [-1.15, 0, 0], kneeR: [1.65, 0, 0], chest: [0.3, 0, 0], head: [0.2, 0, 0],
    armL: [-0.4, 0, 0.5], elbowL: [-0.6, 0, 0], armR: [-0.4, 0, -0.5], elbowR: [-0.6, 0, 0] };
  ATTACK_POSES.harrowFallingWeight = { ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    { windup: { crouch: 0.5, lean: 0.65, legL: [-0.85, 0, 0], kneeL: [1.0, 0, 0], legR: [0.55, 0, 0], kneeR: [0.6, 0, 0], chest: [0.35, 0, 0], neck: [-0.4, 0, 0], head: [-0.35, 0, 0],
        armL: [0.95, 0, 0.25], elbowL: [-0.2, 0, 0], armR: [0.95, 0, -0.25], elbowR: [-0.2, 0, 0] },
      strike: kneesDown, follow: { ...kneesDown, crouch: 0.64, lean: 0.12, chest: [0.22, 0, 0] } },
    { windup: { ...kneesDown, crouch: 0.55 }, strike: { ...kneesDown, crouch: 0.45, lean: 0.1, chest: [-0.1, 0, 0], head: [-0.1, 0, 0], armL: [-0.2, 0, 1.1], armR: [-0.2, 0, -1.1] },
      follow: { ...kneesDown, crouch: 0.47, lean: 0.02, chest: [-0.2, 0, 0], head: [-0.15, 0, 0], armL: [-0.15, 0, 1.2], armR: [-0.15, 0, -1.2] },
      // (pass 139) the landing's weight goes on down into the stones before the ring breaks out of them
      via: { windup: [{ t: 0.5, rel: true, crouch: 0.08, lean: 0.12, chest: [0.18, 0, 0], head: [0.15, 0, 0], armL: [0.2, 0, -0.2], armR: [0.2, 0, 0.2] }] } },
  ] };

  // Greave Slide: a run-up, fists pumping; she drops and slides in feet first, the leading greave at your shins.
  ATTACK_POSES.harrowGreaveSlide = { ease: { windup: 'inOutSine', active: 'outCubic', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.22, lean: 0.45, legL: [-0.7, 0, 0], kneeL: [0.9, 0, 0], legR: [0.5, 0, 0], kneeR: [0.7, 0, 0], chest: [0.2, 0, 0],
      armL: [0.6, 0, 0.1], elbowL: [-1.4, 0, 0], armR: [-1.1, 0, -0.1], elbowR: [-1.4, 0, 0] },
    strike: { crouch: 0.55, lean: -0.75, legL: [-1.45, 0, 0], kneeL: [0.05, 0, 0], legR: [-0.35, 0, 0], kneeR: [1.7, 0, 0], chest: [0.35, 0, 0], neck: [0.3, 0, 0], head: [0.3, 0, 0],
      armR: [0.35, 0, -0.7], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, 0.5], elbowL: [-1.0, 0, 0] },
    follow: { crouch: 0.52, lean: -0.84, legL: [-1.4, 0, 0], kneeL: [0.1, 0, 0], legR: [-0.35, 0, 0], kneeR: [1.65, 0, 0], chest: [0.35, 0, 0], neck: [0.3, 0, 0], head: [0.3, 0, 0],
      armR: [0.3, 0, -0.7], elbowR: [-0.1, 0, 0], armL: [-0.9, 0, 0.5], elbowL: [-1.0, 0, 0] } }] };

  // Back Heel: a glance down past her hip, then the greave kicked straight back like a mule's.
  ATTACK_POSES.harrowBackHeel = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.2, lean: 0.25, legR: [-0.6, 0, 0], kneeR: [1.5, 0, 0], legL: [-0.1, 0, 0], neck: [0.2, -0.4, 0], head: [0.2, -0.6, 0], ...guard },
    strike: { crouch: 0.16, lean: 0.75, legR: [1.25, 0, 0], kneeR: [0.05, 0, 0], legL: [-0.15, 0, 0], chest: [0.25, 0, 0], neck: [-0.3, -0.2, 0], head: [-0.2, -0.3, 0],
      armL: [-0.9, 0, 0.3], elbowL: [-0.4, 0, 0], armR: [-0.9, 0, -0.3], elbowR: [-0.4, 0, 0] },
    follow: { crouch: 0.19, lean: 0.82, legR: [1.3, 0, 0], kneeR: [0.1, 0, 0], legL: [-0.15, 0, 0], chest: [0.32, 0, 0], neck: [-0.3, -0.2, 0], head: [-0.2, -0.3, 0],
      armL: [-0.9, 0, 0.3], elbowL: [-0.4, 0, 0], armR: [-0.9, 0, -0.3], elbowR: [-0.4, 0, 0] } }] };

  // Elbow and Knee (pass 138): ducked in low, her left shoulder at you, both fists up by her ears, the right elbow cocked
  // high; the elbow brought down through you, then both hands drag your head down onto a rising knee.
  ATTACK_POSES.harrowElbowKnee = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    { windup: { crouch: 0.3, lean: 0.35, legL: [-0.5, 0, 0], kneeL: [0.4, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.45, 0], chest: [0.25, -0.2, 0], neck: [0, 0.2, 0], head: [0.1, 0.25, 0],
        armL: [-2.2, 0, 0.35], elbowL: [-2.3, 0, 0], armR: [-2.7, 0, -0.5], elbowR: [-2.4, 0, 0] },
      strike: { crouch: 0.32, lean: 0.5, legL: [-0.6, 0, 0], kneeL: [0.45, 0, 0], legR: [0.45, 0, 0], spin: [0, 0.5, 0], chest: [0.5, 0.3, 0], neck: [0, -0.2, 0], head: [0.1, -0.2, 0],
        armL: [-1.9, 0, 0.3], elbowL: [-2.2, 0, 0], armR: [-1.1, 0, 0.35], elbowR: [-2.3, 0, 0] },
      follow: { crouch: 0.36, lean: 0.55, legL: [-0.62, 0, 0], kneeL: [0.5, 0, 0], legR: [0.47, 0, 0], spin: [0, 0.65, 0], chest: [0.56, 0.4, 0], neck: [0, -0.25, 0], head: [0.1, -0.25, 0],
        armL: [-1.8, 0, 0.3], elbowL: [-2.2, 0, 0], armR: [-0.9, 0, 0.45], elbowR: [-2.3, 0, 0] } },
    { windup: { crouch: 0.3, lean: 0.4, legL: [-0.4, 0, 0], kneeL: [0.4, 0, 0], legR: [0.55, 0, 0], kneeR: [0.6, 0, 0], spin: [0, 0.55, 0], chest: [0.45, 0.35, 0], head: [0.1, -0.2, 0],
        armL: [-1.6, 0, 0.2], elbowL: [-1.0, 0, 0], armR: [-1.6, 0, -0.2], elbowR: [-1.0, 0, 0] },
      strike: { crouch: 0.05, lean: 0.15, legL: [0.1, 0, 0], legR: [-1.6, 0, 0], kneeR: [1.6, 0, 0], spin: [0, 0.1, 0], chest: [0.55, 0, 0], head: [0.15, 0, 0],
        armL: [-0.9, 0, 0.15], elbowL: [-1.4, 0, 0], armR: [-0.9, 0, -0.15], elbowR: [-1.4, 0, 0] },
      follow: { crouch: 0.04, lean: 0.2, legL: [0.12, 0, 0], legR: [-1.75, 0, 0], kneeR: [1.7, 0, 0], spin: [0, 0, 0], chest: [0.64, 0, 0], head: [0.2, 0, 0],
        armL: [-0.75, 0, 0.15], elbowL: [-1.5, 0, 0], armR: [-0.75, 0, -0.15], elbowR: [-1.5, 0, 0] } },
  ] };

  // The Heel from Heaven (pass 138): she turns half away from you, arms low and wide, and her right leg swings up high,
  // straight, held there; then the heel comes down like an axe.
  ATTACK_POSES.harrowHeavenHeel = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [{
    // (pass 139) the leg high in front of her, the toe well over her head, not up behind it: she leaned back -0.4 on a
    // -2.85 thigh, which put the leg past upright and behind her helm from the side (it read as hip height, pass 138's
    // strip). Leaning back less, the thigh at -2.8 stands about 165 degrees up, ahead of her; the axe hangs straight down
    // at her right side, out of the leg's line (alone).
    windup: { crouch: 0.08, lean: -0.15, legL: [0.1, 0, 0], kneeL: [0.25, 0, 0], legR: [-2.8, 0, -0.12], kneeR: [0.05, 0, 0], spin: [0, 0.3, 0], chest: [-0.2, 0.1, 0], neck: [0, -0.1, 0],
      armL: [-0.6, 0, 1.0], elbowL: [-0.3, 0, 0], armR: [0.45, 0, -0.4], elbowR: [-0.2, 0, 0], weapon: [1.6, 0, 0] },
    strike: { crouch: 0.3, lean: 0.4, legL: [0.3, 0, 0], kneeL: [0.4, 0, 0], legR: [-0.5, 0, 0], kneeR: [0.1, 0, 0], spin: [0, -0.1, 0], chest: [0.4, 0, 0], head: [0.15, 0, 0],
      armL: [-0.3, 0, 0.5], elbowL: [-0.4, 0, 0], armR: [-0.3, 0, -0.5], elbowR: [-0.4, 0, 0], weapon: [1.3, 0, 0] },
    follow: { crouch: 0.36, lean: 0.48, legL: [0.32, 0, 0], kneeL: [0.45, 0, 0], legR: [-0.45, 0, 0], kneeR: [0.3, 0, 0], spin: [0, -0.15, 0], chest: [0.5, 0, 0], head: [0.2, 0, 0],
      armL: [-0.25, 0, 0.55], elbowL: [-0.4, 0, 0], armR: [-0.25, 0, -0.55], elbowR: [-0.4, 0, 0], weapon: [1.35, 0, 0] },
    // the turn away comes first, then the leg rises out of it
    // (pass 139) and whips up past the top before it settles there
    via: { windup: [{ t: 0.4, rel: true, spin: [0, 0.9, 0], chest: [0, 0.3, 0], neck: [0, -0.5, 0], head: [0, -0.6, 0], legR: [1.0, 0, 0] },
                    { t: 0.75, rel: true, legR: [-0.22, 0, 0], lean: -0.04 }] } }] };

  // ---- alone, in the whole suit ----
  // Her Sister's Half (the opener): she kneels on one knee, head bowed, both hands on her knee, a long while; then rises
  // with her arms flung wide, and the other half of the suit is on her.
  ATTACK_POSES.castellanSistersHalf = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.62, lean: 0.35, legL: [-1.3, 0, 0], kneeL: [1.35, 0, 0], legR: [0.25, 0, 0], kneeR: [1.95, 0, 0], chest: [0.4, 0, 0], neck: [0.35, 0, 0], head: [0.4, 0, 0],
      armL: [-0.7, 0, 0.1], elbowL: [-0.6, 0, 0], armR: [-0.6, 0, -0.1], elbowR: [-0.7, 0, 0], weapon: [1.6, 0, 0] },
    strike: { crouch: 0.08, lean: -0.15, legL: [-0.3, 0, 0], legR: [0.25, 0, 0], chest: [-0.35, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0, 0],
      armL: [-0.55, 0, 1.2], elbowL: [-0.2, 0, 0], armR: [-0.55, 0, -1.2], elbowR: [-0.2, 0, 0], weapon: [1.4, 0, 0] },
    follow: { crouch: 0.1, lean: -0.22, legL: [-0.3, 0, 0], legR: [0.25, 0, 0], chest: [-0.44, 0, 0], neck: [-0.15, 0, 0], head: [-0.25, 0, 0],
      armL: [-0.5, 0, 1.15], elbowL: [-0.25, 0, 0], armR: [-0.5, 0, -1.15], elbowR: [-0.25, 0, 0], weapon: [1.4, 0, 0] } }] };

  // Both Halves: the crown cleave, a stamp that rings out, then the beard brought rising up through you.
  ATTACK_POSES.castellanBothHalves = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    // its own opening, not Crown Cleave's: turned side-on and sunk low, the axe stood upright at her right shoulder;
    // then hewn down and across from her right
    { windup: { crouch: 0.4, lean: 0.12, spin: [0, -0.85, 0], legL: [-0.65, 0, 0], legR: [0.55, 0, 0], chest: [0.15, -0.45, 0], neck: [0, 0.4, 0], head: [0, 0.5, 0],
        armR: [-1.7, 0, -0.95], elbowR: [-1.0, 0, 0], weapon: [0.9, 0, 0], armL: [-1.5, 0, 0.35], elbowL: [-1.2, 0, 0] },
      strike: { ...crown.strike, spin: [0, 0.35, 0], chest: [0.45, 0.25, 0] }, follow: { ...crown.follow, spin: [0, 0.4, 0] } },
    { windup: { ...lift(1), armR: [-0.7, 0, -0.6], elbowR: [-0.4, 0, 0], weapon: [1.6, 0, 0] }, strike: { ...stamp(1), armR: [-0.5, 0, -0.4], elbowR: [-0.3, 0, 0], weapon: [1.7, 0, 0] },
      follow: { ...stampOn(1), armR: [-0.45, 0, -0.4], elbowR: [-0.3, 0, 0], weapon: [1.75, 0, 0] } },
    { windup: hook.rise.windup, strike: hook.rise.strike, follow: hook.rise.follow },
  ] };

  // Vault the Haft (pass 138, the whole castellan): the axe head driven down into the stones before her, both hands on
  // the haft, her knees bent under her; she swings full round the haft with both greaves out, then wrenches the axe up
  // out of the stones through you.
  const planted = { armR: [-0.9, 0, 0.1], elbowR: [-0.2, 0, 0], weapon: [2.6, 0, 0], armL: [-0.9, 0, -0.1], elbowL: [-0.2, 0, 0] };
  const wheel = (turn, sink) => ({ ...planted, tip: [0, turn, 0], crouch: 0.22 + sink, lean: -0.2 - sink, chest: [-0.1, 0, 0], head: [0.1, 0, 0],
    legL: [-1.4, 0, 0.6], kneeL: [0.1, 0, 0], legR: [-1.2, 0, -0.6], kneeR: [0.1, 0, 0] });
  ATTACK_POSES.castellanVaultHaft = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { tip: 0 }, hits: [
    { windup: { ...planted, crouch: 0.45, lean: 0.5, legL: [-0.9, 0, 0], kneeL: [1.2, 0, 0], legR: [0.2, 0, 0], kneeR: [1.3, 0, 0], chest: [0.4, 0, 0], head: [-0.1, 0, 0] },
      strike: wheel(-Math.PI, 0), follow: wheel(-1.9 * Math.PI, 0.06) },
    { windup: { ...planted, tip: [0, -2 * Math.PI, 0], crouch: 0.42, lean: 0.3, legL: [-0.6, 0, 0], kneeL: [0.9, 0, 0], legR: [0.4, 0, 0], kneeR: [0.7, 0, 0], chest: [0.35, 0, 0], weapon: [2.3, 0, 0], armR: [-0.6, 0, 0.1] },
      strike: { tip: [0, -2 * Math.PI, 0], crouch: 0.1, lean: -0.2, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], chest: [-0.3, 0, 0], head: [-0.15, 0, 0],
        armR: [-2.4, 0, 0.1], elbowR: [-0.3, 0, 0], weapon: [0.6, 0, 0], armL: [-2.1, 0, -0.2], elbowL: [-0.5, 0, 0] },
      follow: { tip: [0, -2 * Math.PI, 0], crouch: 0.08, lean: -0.28, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], chest: [-0.4, 0, 0], head: [-0.2, 0, 0],
        armR: [-2.7, 0, 0.1], elbowR: [-0.3, 0, 0], weapon: [0.5, 0, 0], armL: [-2.4, 0, -0.2], elbowL: [-0.5, 0, 0] } },
  ] };

  // The Gauntlet's Hold (pass 138, the whole castellan): sunk low, her left shoulder at you, the axe drawn back low in her
  // right hand and the open left gauntlet reaching; she lunges, takes you by the collar and lifts you, then throws you down.
  ATTACK_POSES.castellanGauntletHold = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.3, lean: 0.45, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.4, 0], chest: [0.3, -0.25, 0], head: [0.1, 0.25, 0],
      armL: [-0.8, 0, 0.5], elbowL: [-0.6, 0, 0], armR: [0.5, 0, -0.3], elbowR: [-0.3, 0, 0], weapon: [0.6, 0, 0] },
    strike: { crouch: 0.22, lean: 0.35, legL: [-0.8, 0, 0], legR: [0.6, 0, 0], spin: [0, 0.25, 0], chest: [0.2, 0.2, 0], head: [0.05, -0.2, 0],
      armL: [-1.75, 0, 0.05], elbowL: [-0.05, 0, 0], armR: [0.55, 0, -0.35], elbowR: [-0.3, 0, 0], weapon: [0.6, 0, 0] },
    follow: { crouch: 0.12, lean: -0.05, legL: [-0.6, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.4, 0], chest: [-0.15, 0.3, 0], head: [-0.1, -0.25, 0],
      armL: [-2.3, 0, 0.1], elbowL: [-0.15, 0, 0], armR: [0.6, 0, -0.4], elbowR: [-0.3, 0, 0], weapon: [0.6, 0, 0] } }] };

  // In-between keys (pass 139, docs/bosses/system.md 3; `via`, js/attack-anim.js), every one `rel` (an offset from the
  // straight blend), taken from each hit's own key poses so every blow moves the same way: a last hand's breadth of wind
  // just before the blow; the hips and chest lead the strike while the axe, the fist or the leg trails a beat behind and
  // then whips through; the weight sinks on and the swing carries on past the strike. A hit's own keys win (the Heel
  // from Heaven's turn away). `toward(a, b, k)`: k of the way from pose a to pose b, per channel, each at most 0.45 rad.
  const BODY = ['spin', 'chest'], LIMB = ['armR', 'elbowR', 'armL', 'elbowL', 'weapon', 'legL', 'legR', 'kneeL', 'kneeR'];
  const toward = (a, b, k, names) => Object.fromEntries(names.filter(n => a[n] && b[n])
    .map(n => [n, a[n].map((x, i) => Math.max(-0.45, Math.min(0.45, k * (b[n][i] - x))))]));
  const inBetween = h => ({
    windup: [{ t: 0.8, rel: true, crouch: 0.02, ...toward(h.strike, h.windup, 0.08, [...BODY, ...LIMB]) }],
    active: [{ t: 0.6, rel: true, crouch: 0.04, lean: 0.03, ...toward(h.windup, h.strike, 0.3, BODY), ...toward(h.windup, h.strike, -0.25, LIMB) }],
    follow: [{ t: 0.5, rel: true, crouch: 0.05, lean: 0.06, ...toward(h.strike, h.follow, 0.3, [...BODY, ...LIMB]) }],
  });
  for (const [id, P] of Object.entries(ATTACK_POSES)) if (/^(hale|harrow|castellan)[A-Z]/.test(id))
    P.hits = P.hits.map(h => ({ ...h, via: { ...inBetween(h), ...(h.via || {}) } }));
}

// ---- the bosses -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const RING = (from, to, width, time = 0.3) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from, to, width, time } });
  const SALT_WIND = { speed: 16, gravity: 0, size: 0.65, look: 'slash', colors: [0xeef4f8, 0x5a7a88] };
  const attacks = [
    // ---- Hale: the axe -------------------------------------------------------------------------------------------------
    // Crown Cleave: raised high behind her head, held (the delay is the point), brought straight down.
    { id: 'crownCleave', signal: 'blue', name: 'Crown Cleave', anim: 'chop', pose: 'haleCrownCleave', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0),
      hits: [{ startup: 1.25, active: 0.14, follow: 0.45, hold: { at: 0.6, time: [0.3, 0.9], chance: 0.55 } }], recovery: 1.68,
      damage: 38, heavy: true, poise: 70, knock: 8, lunge: 1.2, range: 3.8, box: { w: 1.6, h: 3.0, d: 4.2, fwd: 2.3, y: 1.2 },
      impact: { ring: 2.4, crack: 1.4, dust: 12, shake: 0.1 } },
    // The Beard's Hook: up from her right hip, then the beard hooked back across. Roll the first toward her left.
    { id: 'beardsHook', signal: 'blue', name: 'The Beard\'s Hook', anim: 'sweep', pose: 'haleBeardsHook', tracking: { rate: 2.8, commit: 0.6 }, markers: glint(0),
      hits: [{ startup: 0.95, active: 0.14, follow: 0.2, box: { w: 3.6, h: 2.4, d: 3.2, fwd: 1.5, y: 1.1 } },
             { startup: 0.45, active: 0.14, follow: 0.35, box: { w: 3.8, h: 1.4, d: 3.0, fwd: 1.4, y: 1.7 } }], recovery: 1.2,
      followUps: [{ attack: 'haftsHeel', if: 'behind', chance: 0.5 }],
      damage: 28, poise: 45, knock: 6, lunge: 1.4, range: 3.4, box: { w: 3.6, h: 2.4, d: 3.2, fwd: 1.5, y: 1.1 } },
    // The Helm's Salute: the haft upright before her face, a stillness, then the top spike driven out a long step.
    { id: 'helmsSalute', signal: 'blue', name: 'The Helm\'s Salute', anim: 'thrust', pose: 'haleHelmsSalute', tracking: { rate: 3.0, commit: 0.75 }, markers: glint(0),
      hits: [{ startup: 1.05, active: 0.12, follow: 0.3 }], recovery: 1.2,
      followUps: [{ attack: 'beardsHook', if: 'near', chance: 0.25 }],
      damage: 30, poise: 50, knock: 7, lunge: 2.6, range: 4.6, box: { w: 1.0, h: 1.4, d: 4.6, fwd: 2.7, y: 1.2 } },
    // The Wall Turns: yoked across her shoulders, then two full turns with the axe held out. Parry the first turn, then get
    // out of reach or under the second with a roll (pass 138: the first is the blade's, and parried); Harrow slides in at
    // whoever backs away.
    { id: 'wallTurns', signal: 'blue', name: 'The Wall Turns', anim: 'sweep', pose: 'haleWallTurns', tracking: { rate: 1.6, commit: 0.4 }, chance: 0.5, markers: glint(0),
      cue: { attack: 'greaveSlide', delay: 0.9, chance: 0.6, near: 14 },
      hits: [{ startup: 1.2, active: 0.2, follow: 0.2 }, { startup: 0.15, active: 0.2, follow: 0.45, noParry: true }], recovery: 1.68,
      damage: 26, poise: 45, knock: 8, lunge: 0.6, range: 3.4, box: { w: 6.8, h: 1.8, d: 6.8, fwd: 0, y: 1.1 } },
    // The Hewing (pass 138): the haft choked over her left shoulder; hewn down across to her right, then back over her right
    // shoulder and down across to her left, a step in on each; the second may wait. Parry both.
    { id: 'hewing', signal: 'blue', name: 'The Hewing', anim: 'chop', pose: 'haleHewing', tracking: { rate: 2.6, commit: 0.65 }, markers: glint(0, 1), chance: 0.9,
      hits: [{ startup: 1.0, active: 0.14, follow: 0.22 }, { startup: 0.55, active: 0.14, follow: 0.4, hold: { at: 0.6, time: [0.2, 0.6], chance: 0.4 } }], recovery: 1.3,
      followUps: [{ attack: 'haftsHeel', if: 'behind', chance: 0.4 }],
      damage: 30, poise: 50, knock: 6, lunge: 1.3, range: 3.4, box: { w: 2.4, h: 2.6, d: 3.4, fwd: 1.8, y: 1.1 } },
    // Off the Rampart: from afar, a crouch with the axe trailing, a leap, the axe first on landing: parry the axe (pass 138).
    { id: 'offTheRampart', signal: 'blue', name: 'Off the Rampart', anim: 'chop', pose: 'haleOffTheRampart', markers: glint(0), tracking: { rate: 2.2, commit: 0.5 }, minRange: 5, chance: 0.35,
      hits: [{ startup: 1.3, active: 0.16, follow: 0.5, leap: { from: 0.4, max: 12, short: 1.4 } }], recovery: 1.92,
      damage: 40, heavy: true, poise: 75, knock: 9, lunge: 0, range: 12, box: { w: 2.2, h: 2.8, d: 4.2, fwd: 2.0, y: 1.0 },
      impact: { ring: 3.4, crack: 1.8, dust: 16, shake: 0.14 } },
    // Salt Wind: from afar, the flat of the axe swept across, and the sea wind it raises flies at you. Block it or step aside.
    { id: 'saltWind', signal: 'red', name: 'Salt Wind', anim: 'sweep', pose: 'haleSaltWind', tracking: { rate: 2.8, commit: 0.85 }, minRange: 6, chance: 0.35,
      projectile: SALT_WIND,
      hits: [{ startup: 0.9, active: 0.06, follow: 0.25 }], recovery: 0.96,
      damage: 22, poise: 25, knock: 4, lunge: 0, range: 18, box: { w: 0.5, h: 0.5, d: 0.5, fwd: 0.6, y: 1.3 } },
    // Behind her: the butt of the haft driven back past her hip.
    { id: 'haftsHeel', signal: 'blue', name: 'The Haft\'s Heel', anim: 'thrust', pose: 'haleHaftsHeel', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 3,
      hits: [{ tell: 'butt', startup: 0.6, active: 0.12, follow: 0.3 }], recovery: 0.96,
      damage: 20, poise: 35, knock: 8, lunge: 0, range: 3.0, box: { w: 2.6, h: 1.8, d: 2.6, fwd: -1.5, y: 1.0 } },
    // ---- Harrow: fists and greaves -------------------------------------------------------------------------------------
    // Stamp the Stones: a knee raised high, then the greave stamped: a ring along the floor; then the other, wider. Jump
    // them or roll them; Hale's cleave comes down where you land.
    { id: 'stampStones', signal: 'red', name: 'Stamp the Stones', anim: 'stomp', pose: 'harrowStamp', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.45,
      cue: { attack: 'crownCleave', delay: 0.35, chance: 0.7, near: 6 },
      hits: [{ tell: 'footL', startup: 1.05, active: 0.2, follow: 0.25, box: RING(0.8, 5, 1.4), impact: { ring: 2.6, crack: 1.2, dust: 12, shake: 0.1 } },
             { tell: 'footR', startup: 0.75, active: 0.2, follow: 0.4, box: RING(1.0, 8, 1.6), impact: { ring: 4.0, crack: 1.8, dust: 18, shake: 0.14 } }],
      recovery: 1.8, damage: 24, poise: 40, knock: 7, lunge: 0, range: 5, box: RING(0.8, 5, 1.4) },
    // Hammer of Both Hands: fists locked, wound over her left shoulder, held, smashed down across to her right.
    { id: 'hammerOfHands', signal: 'blue', name: 'Hammer of Both Hands', anim: 'chop', pose: 'harrowHammer', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0),
      hits: [{ tell: 'fistR', startup: 1.15, active: 0.14, follow: 0.4, hold: { at: 0.55, time: [0.25, 0.7], chance: 0.5 } }], recovery: 1.56,
      damage: 36, heavy: true, poise: 65, knock: 8, lunge: 1.4, range: 3.0, box: { w: 2.2, h: 2.6, d: 3.2, fwd: 1.6, y: 1.0 },
      impact: { ring: 2.0, crack: 1.0, dust: 10, shake: 0.1 } },
    // Knuckle and Heel: a jab, a hook, a front kick. Quick; parry each.
    { id: 'knuckleHeel', signal: 'blue', name: 'Knuckle and Heel', anim: 'thrust', pose: 'harrowKnuckleHeel', tracking: { rate: 3.2, commit: 0.65 }, markers: glint(0, 1, 2),
      hits: [{ tell: 'fistL', startup: 0.65, active: 0.1, follow: 0.18, box: { w: 1.0, h: 1.2, d: 2.6, fwd: 1.6, y: 1.6 } },
             { tell: 'fistR', startup: 0.38, active: 0.12, follow: 0.18, box: { w: 2.6, h: 1.2, d: 2.2, fwd: 1.2, y: 1.6 } },
             { tell: 'footR', startup: 0.6, active: 0.14, follow: 0.35, box: { w: 1.4, h: 1.2, d: 3.0, fwd: 1.8, y: 0.9 } }], recovery: 1.08,
      followUps: [{ attack: 'backHeel', if: 'behind', chance: 0.58 }],
      damage: 20, poise: 30, knock: 5, lunge: 1.4, range: 2.8, box: { w: 1.0, h: 1.2, d: 2.6, fwd: 1.6, y: 1.6 } },
    // The Elbow and Knee (pass 138): ducked in, fists by her ears; the elbow down through you, then your head dragged down
    // onto her knee. Parry both.
    { id: 'elbowKnee', signal: 'blue', name: 'Elbow and Knee', anim: 'thrust', pose: 'harrowElbowKnee', tracking: { rate: 3.0, commit: 0.65 }, markers: glint(0, 1), chance: 0.8,
      hits: [{ tell: 'elbow', startup: 0.75, active: 0.12, follow: 0.18, box: { w: 1.8, h: 1.4, d: 2.4, fwd: 1.4, y: 1.5 } },
             { tell: 'knee', startup: 0.45, active: 0.12, follow: 0.35, box: { w: 1.4, h: 1.2, d: 2.2, fwd: 1.2, y: 1.0 } }], recovery: 1.1,
      followUps: [{ attack: 'backHeel', if: 'behind', chance: 0.5 }],
      damage: 22, poise: 35, knock: 6, lunge: 1.6, range: 2.4, box: { w: 1.8, h: 1.4, d: 2.4, fwd: 1.4, y: 1.5 } },
    // The Heel from Heaven (pass 138): turned half away, her leg swung up high and held; the heel brought down like
    // an axe. Parry it.
    { id: 'heavenHeel', signal: 'blue', name: 'The Heel from Heaven', anim: 'chop', pose: 'harrowHeavenHeel', tracking: { rate: 2.2, commit: 0.6 }, markers: glint(0), chance: 0.6,
      hits: [{ tell: 'footR', startup: 1.05, active: 0.14, follow: 0.4, hold: { at: 0.9, time: [0.2, 0.5], chance: 0.45 } }], recovery: 1.3,
      damage: 32, heavy: true, poise: 60, knock: 8, lunge: 1.0, range: 2.8, box: { w: 1.4, h: 2.4, d: 2.6, fwd: 1.6, y: 1.0 },
      impact: { ring: 1.6, crack: 1.0, dust: 8, shake: 0.08 } },
    // The Falling Weight: a sprinter's crouch, a leap, both knees down on you (parry them, pass 138); the stones ring out a
    // moment after (jump or roll the ring).
    { id: 'fallingWeight', signal: 'blue', name: 'The Falling Weight', anim: 'chop', pose: 'harrowFallingWeight', markers: glint(0), tracking: { rate: 2.4, commit: 0.5 }, minRange: 5, chance: 0.4,
      hits: [{ tell: 'knee', startup: 1.3, active: 0.16, follow: 0.4, leap: { from: 0.45, max: 12, short: 1.2 }, box: { w: 3.0, h: 2.2, d: 3.0, fwd: 0.6, y: 0.8 },
               impact: { ring: 3.6, crack: 2.0, dust: 20, shake: 0.16 } },
             { tell: 'knee', startup: 0.32, active: 0.2, follow: 0.4, noParry: true, box: RING(1.4, 7, 1.6, 0.2), impact: { ring: 4.2, crack: 0, dust: 12, shake: 0.1 } }],
      recovery: 2.04, damage: 40, heavy: true, poise: 75, knock: 10, lunge: 0, range: 12, box: { w: 3.0, h: 2.2, d: 3.0, fwd: 0.6, y: 0.8 } },
    // Greave Slide: from afar, a run, then she drops and slides in feet first at your shins. Jump it.
    { id: 'greaveSlide', signal: 'red', name: 'Greave Slide', anim: 'bash', pose: 'harrowGreaveSlide', noParry: true, tracking: { rate: 2.6, commit: 0.5 },
      minRange: 4, dash: { speed: 12, from: 0.4 }, chance: 0.35,
      hits: [{ tell: 'footL', startup: 0.85, active: 0.2, follow: 0.4 }], recovery: 1.32,
      damage: 26, poise: 45, knock: 8, lunge: 2.4, range: 11, box: { w: 2.2, h: 0.8, d: 2.8, fwd: 1.2, y: 0.4, ground: true } },
    // Behind her: a greave kicked straight back.
    { id: 'backHeel', signal: 'blue', name: 'Back Heel', anim: 'thrust', pose: 'harrowBackHeel', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 3,
      hits: [{ tell: 'footR', startup: 0.55, active: 0.12, follow: 0.3 }], recovery: 0.96,
      damage: 20, poise: 35, knock: 9, lunge: 0, range: 3.0, box: { w: 2.0, h: 1.6, d: 2.8, fwd: -1.6, y: 0.8 } },
    // ---- alone, in the whole suit ---------------------------------------------------------------------------------------
    // Her Sister's Half (the opener): she kneels by her sister a long while, untouchable, then rises in the whole suit and
    // the stones ring out round her.
    { id: 'sistersHalf', signal: 'red', name: 'Her Sister\'s Half', anim: 'stomp', pose: 'castellanSistersHalf', noParry: true, invulnerable: true, tracking: { rate: 1.0, commit: 0.3 }, chance: 0,
      hits: [{ tell: 'knee', startup: 1.8, active: 0.2, follow: 0.6, box: RING(1.2, 7, 1.6), impact: { ring: 4.0, crack: 1.6, dust: 20, shake: 0.18 } }],
      recovery: 0.72, damage: 24, poise: 40, knock: 10, lunge: 0, range: 4, box: RING(1.2, 7, 1.6) },
    // Both Halves: the crown cleave, a stamp that rings out, the beard rising. Parry the first; jump or roll the ring; roll the third.
    { id: 'bothHalves', signal: 'blue', name: 'Both Halves', anim: 'chop', pose: 'castellanBothHalves', tracking: { rate: 2.4, commit: 0.6 }, markers: glint(0), chance: 0.35,
      hits: [{ startup: 1.1, active: 0.14, follow: 0.4, impact: { ring: 2.4, crack: 1.4, dust: 12, shake: 0.1 } },
             { tell: 'footR', startup: 0.7, active: 0.2, follow: 0.25, box: RING(1.0, 7, 1.6), impact: { ring: 3.6, crack: 1.6, dust: 16, shake: 0.12 } },
             { startup: 0.55, active: 0.14, follow: 0.4, box: { w: 3.6, h: 2.4, d: 3.2, fwd: 1.5, y: 1.1 } }],
      recovery: 1.92, damage: 34, heavy: true, poise: 60, knock: 8, lunge: 1.2, range: 3.8, box: { w: 1.6, h: 3.0, d: 4.2, fwd: 2.3, y: 1.2 } },
    // Vault the Haft (pass 138): the axe head driven into the stones, both hands on the haft; she swings full round it with
    // both greaves out (roll out of reach, or jump), then wrenches the axe up out of the stones through you (parry it).
    { id: 'vaultHaft', signal: 'blue', name: 'Vault the Haft', anim: 'sweep', pose: 'castellanVaultHaft', tracking: { rate: 1.8, commit: 0.45 }, markers: glint(1), chance: 0.5,
      hits: [{ tell: 'footR', startup: 1.15, active: 0.2, follow: 0.22, noParry: true, box: { w: 5.4, h: 1.2, d: 5.4, fwd: 0, y: 0.8 } },
             { startup: 0.5, active: 0.14, follow: 0.4, box: { w: 1.6, h: 3.0, d: 3.4, fwd: 1.8, y: 1.3 } }], recovery: 1.5,
      damage: 30, poise: 55, knock: 8, lunge: 0.8, range: 3.2, box: { w: 1.6, h: 3.0, d: 3.4, fwd: 1.8, y: 1.3 },
      impact: { ring: 2.2, crack: 1.4, dust: 14, shake: 0.1 } },
    // The Gauntlet's Hold (pass 138): sunk low, the open left gauntlet reaching; she takes you by the collar, lifts you and
    // throws you down. Roll it; caught, struggle.
    { id: 'gauntletHold', signal: 'red', name: 'The Gauntlet\'s Hold', anim: 'thrust', pose: 'castellanGauntletHold', noParry: true, rollOnly: true, tracking: { rate: 2.2, commit: 0.65 }, chance: 0.4,
      hits: [{ tell: 'fistL', startup: 1.1, active: 0.16, follow: 1.9, seize: { at: [0.25, 1.9, 1.4], lift: 0.4, time: 1.8, dps: 9, escape: 0.22, throw: 10 } }], recovery: 0.9,
      damage: 8, poise: 40, knock: 0, lunge: 1.8, range: 2.6, box: { w: 1.6, h: 1.8, d: 2.4, fwd: 1.4, y: 1.2 } },
  ];
  // Alone, what took two bodies takes one, with no gap (pass 138): the stamps bring her own cleave down where you land,
  // and backing off from the turns brings her knees down on you. The same moves, with the other sister's answer in them.
  const byId = id => attacks.find(a => a.id === id), solo = (id, then) => { const { cue, ...a } = byId(id); return { ...a, id: `${id}Alone`, followUps: [then] }; };
  attacks.push(solo('stampStones', { attack: 'crownCleave', if: 'near', chance: 0.7 }), solo('wallTurns', { attack: 'fallingWeight', if: 'far', chance: 0.6 }));
  const HALE = ['crownCleave', 'beardsHook', 'helmsSalute', 'wallTurns', 'hewing', 'offTheRampart', 'saltWind', 'haftsHeel'];
  const HARROW = ['stampStones', 'hammerOfHands', 'knuckleHeel', 'elbowKnee', 'heavenHeel', 'fallingWeight', 'greaveSlide', 'backHeel'];
  // Alone, in the whole suit (pass 138, a fight of its own): the axe and the greaves (the fists hold the axe now), the pair's
  // calls answered by one body, and what only the whole suit can do: vault the haft, and the gauntlet's hold.
  const WHOLE = ['sistersHalf', 'bothHalves', 'vaultHaft', 'gauntletHold', 'stampStonesAlone', 'wallTurnsAlone',
    'crownCleave', 'hewing', 'beardsHook', 'heavenHeel', 'fallingWeight', 'haftsHeel', 'backHeel'];
  const base = {
    scale: 2.05, bulk: 1.3, radius: 0.9,   // (pass 299's judge: they read no taller than the player) about 4 m, over twice the player
    weapon: 'greataxe', idle: 'sway',
    hp: 1700, poise: 220, speed: 2.3, turnRate: 3.0, trackRate: 1.5, approach: 0.45, kite: 0.15,
    flinchTime: 0, staggerTime: 1.5, parriedTime: 1.9, deathFade: 7,
    attacks,
  };
  // While her sister stands: her own half, and a longer breath between blows. Alone: the whole suit, sooner and closer;
  // the other half shown as she rises from the kneel (a gilt burst, not the fire of a grafting).
  const pair = own => ({ hp: 1700, cooldown: [2.04, 3.6], attacks: own });
  const whole = (name, reveal, conceal) => ({ alone: true, name, opener: 'sistersHalf', reveal, conceal, revealBurst: { color: 0xf0a020, count: 60, speed: 5 },
    cooldown: [1.08, 2.04], approach: 0.7, kite: 0, speed: 2.6, trackRate: 1.8, attacks: WHOLE });
  const defs = [
    { ...base, id: 'hale', model: 'castellanHale', name: 'Hale, the Brass Diver',
      frameTop: 1.15,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
      description: 'The elder salvage sister of Brassdeep, in the diving suit and its brass helmet she shares with her sister, and the salvage axe.',
      color: 0x8e908a, visual: { skin: 0x9a9890, skinMetal: 0.4, metal: 0.5, roughness: 0.55, rim: 0.9 },
      defaultPhases: ['helm', 'whole'],
      phases: { helm: pair(HALE), whole: whole('Hale, in the Whole Suit', ['pairLead', 'pairBrass'], ['boots']) } },
    { ...base, id: 'harrow', model: 'castellanHarrow', name: 'Harrow, of the Lead Boots',
      frameTop: 1.07,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
      description: 'The younger salvage sister, bare-headed, in the lead boots of the suit her sister wears, chain round her fists. Her stamps ring out along the deck: jump them or roll.',
      color: 0x6a726c, visual: { skin: 0xc09a84, skinMetal: 0.2, metal: 0.4, roughness: 0.6, rim: 0.9 },
      defaultPhases: ['greaves', 'whole'],
      phases: { greaves: pair(HARROW), whole: whole('Harrow, in the Whole Suit', ['helmBrass', 'helmGlass', 'helmGlow', 'helmVerd', 'helmShell', 'helmLead', 'helmAxe', 'haft'], ['face', 'eye', 'dark', 'hair']) } },
  ];
  for (const d of defs) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

