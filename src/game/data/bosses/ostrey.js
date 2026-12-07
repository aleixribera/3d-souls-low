// Moved from js/data/bosses/ostrey.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
import { followOn } from '../pose-library.js';
// ============================================================================
// Old Ostrey, the Harbourmaster (STORY.md villain 6, Gust Strait; the Porter of Level 7 until pass 292's rework), js/levels/windward-moor.js
// ============================================================================
// The porter who let the Seven through. They paid his toll with a coal of the Ember, and it has burned in his lantern
// since; he keeps the gate the harder for having opened it once. He fights as a porter: the bar laid across the way, the
// gate dropped, three knocks at the door, the lantern held up to see who comes, coals for those who stand off. Hurt past
// bearing, he opens the lantern and what the Seven paid him with comes out (the second phase: fire).
//
// Every wind-up is his alone: the lantern goes high for the low sweep, to his chest for the drop, out ahead for the drive,
// down and back for the coals, out to the side for the knocks. Bar angles below: the bar's pitch is about
// armR.x + elbowR.x + weapon.x - 0.25 (0 level ahead, -1.57 straight up, positive dips the tip).

// ---- his figure: built in Blender (tools/blender/ostrey.py), one piece per bone ----------------------------------------
// (pass 292, the boss rework: his world card's harbourmaster made a giant to fear) A gaunt old face, long-jawed and
// hollow-cheeked, under a peaked cap whose black brim drops his eyes into shadow, two embers lit in it; a white walrus
// moustache hanging past his jaw like tusks, brows swept up like horns; a bottle-green greatcoat, collar turned up behind
// his head, brass buttons, a black oilskin shoulder cape and a long oilskin cape down his back; the toll chain across his
// chest hung with padlocks; lock keys at one hip, the toll ledger at the other; a dented iron cleat-plate on the bar arm
// only; tall sea boots. The iron mooring bar (a bollard knob and a cargo hook at its head) in his right fist; the star he
// stole burns in a big caged lantern hanging plumb from his left (anim.hang); its fire (`burn`) shown once he burns.
// (pass 435, S4b: his island on him) the back cape a windmill's sail on its lattice, its whip rising behind the cowl; an
// ochre muffler streaming in the strait's wind; the anchor's shank banded in the toll boom's ochre.
MODEL_DEFS.oldOstrey = {
  extends: 'ironKnight', faction: 'ironbound', budget: 'boss', fit: 1.0, limbSides: 8, rim: 0.45,
  stature: { legs: 1.4, arms: 1.15, shoulders: 1.15, waist: 0.8, head: 0.88, hem: 0.3, thighs: 1.15, neck: 0.1 },   // (pass 328) towering: long legs on the shared skeleton (judges 317, 320: "short squat legs")
  proportions: { shoulderX: 0.38, torsoW: 0.3, torsoD: 0.24, armR: 0.1, legR: 0.12, headR: 0.14, handR: 0.08, footLen: 0.34 },
  // hunched: his chest and head pushed forward and down, so the cap's brim shades his eyes from the player
  posture: { chest: [0.24, 0, 0], neck: [0.12, 0, 0], head: [-0.06, 0, 0], elbowL: [-0.45, 0, 0],
    // (pass 317) the anchor carried upright: every pose adds to this rest (js/attack-anim.js), so it also lifts the anchor out of
    // the floor through his swings (weapon-probe: worst sink 3.6 m with the old rest at 2.4x, 0.4 m with this one)
    armR: [-0.9, 0, -0.2], elbowR: [-2.2, 0, 0] },
  materials: {
    coat: { tex: 'rottenCloth', tint: 0x2c3a38, decay: 0.6 },           // (pass 317) sea-black, salt-stained: the base is dark, the accents bright
    oilskin: { tex: 'ashSoot', tint: 0x16181c, decay: 0.2, double: true, rim: 0.2 },
    cloth: { tex: 'ashSoot', tint: 0x16171a, decay: 0.2 },
    leather: { tex: 'crackedLeather', tint: 0x3a2418, decay: 0.3 },
    skin: { tex: 'abbeyLinen', tint: 0xa8a493, decay: 0.35 },          // (pass 317) drowned-grey, dead under the cowl
    whisker: { tex: 'abbeyLinen', tint: 0x7c7a70, decay: 0.3 },   // (pass 317) a lank grey beard
    cap: { tex: 'ashSoot', tint: 0x101214, decay: 0.15, double: true, rim: 0.35 },   // (pass 317) the black oilskin cowl
    brass: { tex: 'wornGilt', tint: 0xd8a040, decay: 0.25, rim: 0.5 },
    dark: { tex: 'ashSoot', tint: 0x0a0a0c, decay: 0 },
    plate: { tex: 'dentedSteel', tint: 0x3e4248, decay: 0.6, rim: 0.4 },
    iron: { tex: 'rustedIron', tint: 0x6a5a4e, decay: 0.6 },
    bar: { tex: 'ashSoot', tint: 0x3a3c44, decay: 0.2, rim: 0.2 },
    barHead: { tex: 'rustedIron', tint: 0x6a5a4e, decay: 0.6 },   // (pass 136) the bar's head: the wind-up's tell (edgeTell)
    glass: { glow: 0xffc860 },              // the horn panes, lit by the star inside
    burn: { glow: 0xff7a28, burn: true },   // the lantern opened: drawn only while he burns
    eye: { glow: 0xffa040 },
    // (pass 435, Gust Strait) the cape is a windmill's sail on its lattice; an ochre muffler streams in the strait's wind,
    // and the anchor's shank is painted in the toll boom's ochre bands
    sail: { tex: 'archerCanvas', tint: 0xb8ab8a, decay: 0.4, double: true },
    wood: { tex: 'paviseWood', tint: 0x5a3a22, decay: 0.3 },
    ochre: { tex: 'abbeyLinen', tint: 0xd89a24, decay: 0.25, double: true },
  },
  bones: {
    loinF: { parent: 'spin', at: [0, -0.02, 0.2] }, loinB: { parent: 'spin', at: [0, -0.02, -0.2] },
    capeA: { parent: 'chest', at: [0, 0.58, -0.27] }, capeB: { parent: 'capeA', at: [0, -0.44, -0.02] }, capeC: { parent: 'capeB', at: [0, -0.44, -0.01] },
    lantern: { parent: 'elbowL', at: [0, -0.34, 0] },   // the lantern's ring, under the fist: it hangs plumb from there
  },
  body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
  parts: Object.entries({
    head: ['skin', 'dark', 'whisker', 'cap', 'dark.1', 'brass'], neck: ['skin'],
    chest: ['coat', 'coat.1', 'oilskin', 'brass', 'oilskin.1', 'iron', 'ochre'], spin: ['coat', 'leather', 'brass', 'iron', 'leather.1', 'whisker'],
    loinF: ['coat.1', 'coat.2'], loinB: ['coat'], capeA: ['sail', 'wood', 'ochre'], capeB: ['sail', 'wood'], capeC: ['sail', 'wood'],
    armL: ['coat'], armR: ['coat', 'plate', 'iron'], elbowL: ['coat', 'oilskin', 'brass', 'leather'], elbowR: ['coat', 'oilskin', 'brass', 'leather'],
    lantern: ['iron', 'glass', 'burn'], weapon: ['bar', 'iron', 'iron.1', 'leather', 'ochre'],
    legL: ['cloth'], legR: ['cloth'], kneeL: ['leather', 'oilskin'], kneeR: ['leather', 'oilskin'],
}).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `ostrey:${bone}__${s}`, bone, slot: s === 'iron.1' && bone === 'weapon' ? 'barHead' : s.split('.')[0], tile: 0.42,
    ...(bone === 'weapon' ? { weapon: true } : {}) }))),
  weapon: null,             // the bar is part of the figure (the `weapon: true` pieces above)
  // (pass 136, docs/bosses/system.md 4) the wind-up's tell on the staple at the bar's end, small and growing through a heavy's
  // wind-up; the bar in his fist and his body keep their colour (the whole bar and his body washed red or blue before).
  edgeTell: { slot: 'barHead', size: 0.5, along: 0.95 },
  // ...and on the lantern for the lantern's blows (a hit's `tell: 'lantern'`)
  tells: { lantern: { bone: 'lantern', at: [0, -0.3, 0], size: 0.55 } },
  breathFrom: 'lantern',    // his fire comes out of the lantern
  halos: [{ bone: 'lantern', at: [0, -0.3, 0], color: 0xffb050, size: 0.55, opacity: 0.45 }],   // (pass 136) smaller: swung before him, a wider halo washed his body orange
  eyes: { color: 0xffb040, size: 0.036, spread: 0.044, at: [0, 0.148, 0.124] },   // (pass 292, 317 bigger) two embers in the shadow of his cowl
  anim: {
    idle: { breathRate: 0.8, breath: 0.016, headDrift: 0.03, sway: 0.012, twitch: 0 }, walk: { twist: 0.07, roll: 0.04, headNod: 0.03, elbow: 0.2, drag: 0.1 },
    flinch: { head: 0.35, chest: 0.35, arms: 0.3 }, death: { buckle: 1, slump: 0.7 },
    cloth: [{ bone: 'loinF', gain: 0.1, k: 66, damp: 5.6, flutter: 0.03 }, { bone: 'loinB', gain: 0.14, k: 56, damp: 5, flutter: 0.04 },
            { bone: 'capeA', gain: 0.08, k: 40, damp: 4.4, flutter: 0.03 }, { bone: 'capeB', gain: 0.08, k: 34, damp: 3.6, flutter: 0.05 },
            { bone: 'capeC', gain: 0.09, k: 28, damp: 3.0, flutter: 0.08, sideways: 1.3 }],
    hang: [{ bone: 'lantern', k: 18, damp: 2.5, gain: 0.03 }],
  },
};

// ---- key poses (js/data/attack-poses.js format) -------------------------------------------------------------------------
{
  const heavy = { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' };
  // In-between keys (pass 136, docs/bosses/system.md "Animation"; `via`, js/attack-anim.js), every one `rel` (an offset from
  // the straight blend between his poses). A giant's weight leads the bar: his hips and chest turn or drop first, the bar
  // trails his fist a beat behind and then comes through; after a blow into the floor his weight keeps sinking a moment.
  const barDown = [{ t: 0.3, rel: true, crouch: 0.05, lean: 0.15, chest: [0.15, 0, 0], armR: [-0.4, 0, 0], elbowR: [-0.35, 0, 0], weapon: [-0.35, 0, 0] },
    { t: 0.65, rel: true, weapon: [0.1, 0, 0] }];   // the chest falls first, the bar trailing up behind it, then whips down
  const sinkOn = [{ t: 0.3, rel: true, crouch: 0.05, lean: 0.04, chest: [0.05, 0, 0] }];
  // The low sweep: crouched, the bar trailing at his right, the lantern lifted high to light the way it will go.
  const lowSweep = {
    windup: { crouch: 0.3, lean: 0.12, legL: [-0.3, 0, 0], legR: [0.35, 0, 0], spin: [0, -1.25, 0], chest: [0.1, -0.4, 0], neck: [0, 0.35, 0], head: [0.1, 0.5, 0],
              armR: [0.2, 0, -0.45], elbowR: [0, 0, 0], weapon: [0.2, 0, 0], armL: [-2.7, 0, 0.35], elbowL: [-0.25, 0, 0] },
    strike: { crouch: 0.34, lean: 0.3, legL: [-0.6, 0, 0], legR: [0.45, 0, 0], spin: [0, 1.15, 0], chest: [0.25, 0.35, 0], neck: [0, -0.2, 0], head: [0.05, -0.3, 0],
              armR: [-0.35, 0, 0.5], elbowR: [0, 0, 0], weapon: [0.8, 0, 0], armL: [-2.2, 0, 0.3], elbowL: [-0.3, 0, 0] },
    follow: { crouch: 0.32, lean: 0.3, legL: [-0.62, 0, 0], legR: [0.46, 0, 0], spin: [0, 1.45, 0], chest: [0.28, 0.42, 0], neck: [0, -0.25, 0], head: [0.05, -0.4, 0],
              armR: [-0.3, 0, 0.75], elbowR: [0, 0, 0], weapon: [0.85, 0, 0], armL: [-1.6, 0, 0.3], elbowL: [-0.35, 0, 0] },
    // (pass 136) he sinks on into the crouch and winds a last turn; his hips swing round first, the bar dragged behind them
    // low at his heel, then flung across; his weight carries him round after it
    via: { windup: [{ t: 0.55, rel: true, crouch: 0.03, spin: [0, -0.1, 0] }, { t: 0.85, rel: true, crouch: 0.04, spin: [0, -0.15, 0], chest: [0, -0.08, 0] }],
           active: [{ t: 0.4, rel: true, crouch: 0.04, spin: [0, 0.35, 0], chest: [0, 0.18, 0], head: [0, -0.15, 0], armR: [0.15, 0, -0.35] },
                    { t: 0.75, rel: true, spin: [0, 0.08, 0], armR: [0, 0, -0.08] }],
           follow: [{ t: 0.3, rel: true, crouch: 0.03, spin: [0, 0.1, 0] }] },
  };
  ATTACK_POSES.ostreyBarTheWay = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutSine' },
    lag: { weapon: 0.08, armR: 0.05, elbowR: 0.06 }, hits: [lowSweep] };

  // The gate dropped: upright, the bar raised plumb overhead like a portcullis, the lantern drawn in to his chest; it falls
  // with gathering speed and stays in the ground.
  const gate = {
    windup: { crouch: 0.06, lean: -0.15, legL: [-0.3, 0, 0], legR: [0.25, 0, 0], chest: [-0.35, 0, 0], neck: [-0.1, 0, 0], head: [0.05, 0, 0],
              armR: [-2.75, 0, -0.1], elbowR: [0.2, 0, 0], weapon: [1.2, 0, 0], armL: [-0.7, 0, -0.35], elbowL: [-1.3, 0, 0] },
    strike: { crouch: 0.3, lean: 0.45, legL: [-0.65, 0, 0], legR: [0.45, 0, 0], chest: [0.45, 0, 0], neck: [0.15, 0, 0], head: [0.05, 0, 0],
              armR: [-1.0, 0, 0], elbowR: [0.1, 0, 0], weapon: [1.7, 0, 0], armL: [-0.5, 0, -0.2], elbowL: [-1.0, 0, 0] },
    follow: { crouch: 0.32, lean: 0.5, legL: [-0.68, 0, 0], legR: [0.47, 0, 0], chest: [0.5, 0, 0], neck: [0.2, 0, 0], head: [0.1, 0, 0],
              armR: [-0.9, 0, 0], elbowR: [0.1, 0, 0], weapon: [1.75, 0, 0], armL: [-0.4, 0, -0.15], elbowL: [-0.9, 0, 0] },
    // (pass 136) a dip on his knees before the bar goes up (the load), the bar trailing his fist as it rises; it falls with
    // his chest ahead of it, and his weight goes on down into the ground
    via: { windup: [{ t: 0.25, rel: true, crouch: 0.07, lean: 0.06, chest: [0.12, 0, 0], weapon: [0.25, 0, 0] }],
           active: barDown, follow: sinkOn },
  };
  ATTACK_POSES.ostreyGateDrop = { ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [gate] };

  // Behind him: a look over the right shoulder, the bar raised before him, then the butt driven back past his hip.
  ATTACK_POSES.ostreyButtBack = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [{
    windup: { crouch: 0.16, spin: [0, 0.25, 0], chest: [0.05, 0.2, 0], neck: [0, -0.5, 0], head: [0.05, -1.0, 0],
              armR: [-0.9, 0, 0], elbowR: [-1.0, 0, 0], weapon: [1.6, 0, 0], armL: [-0.3, 0, 0.3], elbowL: [-0.3, 0, 0] },
    strike: { crouch: 0.22, lean: -0.12, legL: [-0.2, 0, 0], legR: [0.55, 0, 0], spin: [0, -0.6, 0], chest: [0.1, -0.4, 0], neck: [0, -0.4, 0], head: [0.05, -0.8, 0],
              armR: [0.75, 0, -0.15], elbowR: [-0.2, 0, 0], weapon: [0.6, 0, 0], armL: [-1.0, 0, 0.2], elbowL: [-0.4, 0, 0] },
    follow: { crouch: 0.24, lean: -0.14, legL: [-0.22, 0, 0], legR: [0.58, 0, 0], spin: [0, -0.7, 0], chest: [0.12, -0.45, 0], neck: [0, -0.4, 0], head: [0.05, -0.8, 0],
              armR: [0.8, 0, -0.15], elbowR: [-0.15, 0, 0], weapon: [0.55, 0, 0], armL: [-1.05, 0, 0.2], elbowL: [-0.4, 0, 0] },
    // (pass 136) his hips turn back first, the bar after them
    via: { active: [{ t: 0.4, rel: true, crouch: 0.03, spin: [0, -0.25, 0], chest: [0, -0.12, 0], armR: [-0.3, 0, 0] }] },
  }] };

  // The gate on his shoulder: head down, both arms forward and the bar across his chest, he runs you down.
  const carry = (lean, push) => ({ crouch: 0.3, lean, legL: [-0.6, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.3, 0], chest: [0.35 + push * 0.2, -0.4, 0], neck: [0.15, 0.2, 0], head: [0.35, 0.2, 0],
    armR: [-1.2 - push * 0.3, 0, 0.85], elbowR: [-1.1 + push * 0.6, 0, 0], weapon: [1.4, 0, 0], armL: [-1.2 - push * 0.3, 0, -0.6], elbowL: [-1.2 + push * 0.7, 0, 0] });
  ATTACK_POSES.ostreyShoulderGate = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' },
    hits: [{ windup: carry(0.55, 0), strike: carry(0.68, 1), follow: followOn(carry(0.55, 0), carry(0.68, 1), { lean: 0.76 }) }] };   // (pass 135, body check) his weight carries on through you

  // The coals: the lantern swung low and back past his hip, then flung forward underarm, its door knocked open.
  const fling = {
    windup: { crouch: 0.25, legL: [-0.3, 0, 0], legR: [0.3, 0, 0], spin: [0, 0.45, 0], chest: [0.15, 0.3, 0], neck: [0, -0.2, 0], head: [0, -0.3, 0],
              armL: [0.75, 0, 0.25], elbowL: [-0.15, 0, 0], armR: [-0.3, 0, -0.1], elbowR: [-0.3, 0, 0], weapon: [1.0, 0, 0] },
    strike: { crouch: 0.16, lean: -0.05, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.3, 0], chest: [-0.1, -0.2, 0], neck: [0, 0.1, 0], head: [-0.05, 0.2, 0],
              armL: [-2.0, 0, -0.15], elbowL: [-0.1, 0, 0], armR: [-0.3, 0, -0.1], elbowR: [-0.3, 0, 0], weapon: [1.0, 0, 0] },
    follow: { crouch: 0.15, lean: -0.04, legL: [-0.46, 0, 0], legR: [0.36, 0, 0], spin: [0, -0.4, 0], chest: [-0.12, -0.25, 0], neck: [0, 0.12, 0], head: [-0.05, 0.25, 0],
              armL: [-2.2, 0, -0.2], elbowL: [-0.15, 0, 0], armR: [-0.3, 0, -0.1], elbowR: [-0.3, 0, 0], weapon: [1.0, 0, 0] },
    // (pass 136) he rises off his back leg first and the lantern comes after, low, then is flung up
    via: { active: [{ t: 0.4, rel: true, spin: [0, -0.15, 0], armL: [0.55, 0, 0], elbowL: [-0.25, 0, 0] }] },
  };
  ATTACK_POSES.ostreyCoals = { ease: { windup: 'inOutSine', active: 'outCubic', follow: 'outQuad', recovery: 'inOutSine' }, lag: { armL: 0.05, elbowL: 0.1 }, hits: [fling] };

  // ---- the lantern opened (second phase) ----
  // The opener: the lantern held up overhead, his face turned up to it, then dashed down into the ground; the fire spreads.
  const dashed = { crouch: 0.42, lean: 0.5, legL: [-0.7, 0, 0], legR: [0.5, 0, 0], chest: [0.5, 0, 0], neck: [0.15, 0, 0], head: [0.2, 0, 0],
    armL: [-0.9, 0, 0.05], elbowL: [-0.1, 0, 0], armR: [0.1, 0, -0.5], elbowR: [-0.2, 0, 0], weapon: [0.8, 0, 0] };
  ATTACK_POSES.ostreyLanternBursts = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    { windup: { crouch: 0.05, lean: -0.2, legL: [-0.25, 0, 0], legR: [0.25, 0, 0], chest: [-0.3, 0, 0], neck: [-0.2, 0, 0], head: [-0.35, 0, 0],
                armL: [-3.0, 0, 0.2], elbowL: [-0.1, 0, 0], armR: [0.1, 0, -0.5], elbowR: [-0.2, 0, 0], weapon: [0.8, 0, 0] },
      strike: dashed, follow: followOn({ lean: -0.2, chest: [-0.3, 0, 0] }, dashed, { crouch: 0.46 }),
      // (pass 136) he rises on his toes with it, then his whole body falls before the lantern does
      via: { windup: [{ t: 0.7, rel: true, crouch: -0.03, lean: -0.05, chest: [-0.1, 0, 0], head: [-0.1, 0, 0] }],
             active: [{ t: 0.35, rel: true, crouch: 0.05, lean: 0.15, chest: [0.15, 0, 0], armL: [-0.5, 0, 0], elbowL: [-0.3, 0, 0] }], follow: sinkOn } },   // (pass 135, body check) on down after the lantern
    { windup: { ...dashed, crouch: 0.4, lean: 0.4 }, strike: { ...dashed, crouch: 0.3, lean: 0.25, chest: [0.3, 0, 0], armL: [-1.3, 0, 0.3] },
      follow: { ...dashed, crouch: 0.26, lean: 0.2, chest: [0.25, 0, 0], armL: [-1.2, 0, 0.3] } },
  ] };

  // The breath: the lantern drawn in to his chest, his head bowed over it; then held out, its fire breathed across his front.
  const breath = side => ({ crouch: 0.2, lean: 0.15, legL: [-0.45, 0, 0], legR: [0.4, 0, 0], spin: [0, side, 0], chest: [0.1, side * 0.5, 0], neck: [0, 0, 0], head: [-0.05, 0, 0],
    armL: [-1.45, 0, -0.15], elbowL: [-0.25, 0, 0], armR: [-0.2, 0, -0.25], elbowR: [-0.3, 0, 0], weapon: [1.0, 0, 0] });
  const sweepAcross = [-0.35, -0.2, -0.05, 0.1, 0.25, 0.35];
  ATTACK_POSES.ostreyLanternBreath = { ease: { windup: 'inOutSine', active: 'linear', follow: 'linear', recovery: 'inOutCubic' }, hits: [
    { windup: { crouch: 0.22, lean: 0.2, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.4, 0], chest: [0.25, -0.2, 0], neck: [0.3, 0, 0], head: [0.55, 0, 0],
                armL: [-1.0, 0, -0.45], elbowL: [-1.5, 0, 0], armR: [-0.2, 0, -0.25], elbowR: [-0.3, 0, 0], weapon: [1.0, 0, 0] },
      strike: breath(-0.45), follow: breath(-0.42) },
    // (pass 135, body check) each breath out a heave: up a little, then down into it
    ...sweepAcross.map(s => ({ windup: { ...breath(s - 0.05), crouch: 0.15, lean: 0.1 }, strike: breath(s), follow: { ...breath(s + 0.03), crouch: 0.22 } })),
  ] };

  // The burning drop: down in a deep crouch, the bar raised plumb and the lantern swung back; he leaps and drops the gate,
  // and the fire runs out from where it lands.
  ATTACK_POSES.ostreyBurningDrop = { ease: { windup: 'inOutCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    { windup: { ...gate.windup, crouch: 0.4, lean: 0.1, legL: [-0.55, 0, 0], legR: [0.45, 0, 0], armL: [0.8, 0, 0.3], elbowL: [-0.2, 0, 0] },
      strike: gate.strike, follow: gate.follow,
      // (pass 136) a coil deeper before the leap; in the air the bar trails him, and on landing his weight sinks on
      via: { windup: [{ t: 0.3, rel: true, crouch: 0.06, lean: 0.05 }], active: barDown, follow: [{ t: 0.3, rel: true, crouch: 0.08, lean: 0.05, chest: [0.06, 0, 0] }] } },
    { windup: { ...gate.follow, crouch: 0.36 }, strike: { ...gate.follow, crouch: 0.22, lean: 0.3, chest: [0.3, 0, 0] }, follow: { ...gate.follow, crouch: 0.2, lean: 0.25, chest: [0.25, 0, 0] } },
  ] };

  // ---- pass 317, the second rework: four moves no other boss has ----
  // The Lure: side-on, the lantern held out ahead at the end of his arm and swayed, his face turned along it; the anchor
  // trails low behind his right heel, out of sight. He holds the light as long as he likes, then the anchor comes up out of
  // the dark on a rising diagonal.
  const lureHold = { crouch: 0.18, lean: 0.1, legL: [-0.45, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.55, 0], chest: [0.12, -0.25, 0], neck: [0, 0.3, 0], head: [0.05, 0.35, 0],
    armL: [-1.45, 0, -0.15], elbowL: [-0.15, 0, 0], armR: [0.55, 0, -0.35], elbowR: [-0.15, 0, 0], weapon: [1.0, 0, 0] };
  const lureRise = { crouch: 0.22, lean: 0.3, legL: [-0.7, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.65, 0], chest: [0.3, 0.4, 0], neck: [0, -0.2, 0], head: [0, -0.3, 0],
    armL: [-0.4, 0, 0.35], elbowL: [-0.4, 0, 0], armR: [-2.3, 0, 0.55], elbowR: [-0.1, 0, 0], weapon: [0.75, 0, 0] };
  ATTACK_POSES.ostreyLure = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.1, armR: 0.05 }, hits: [{
    windup: lureHold, strike: lureRise, follow: { ...lureRise, spin: [0, 0.8, 0], chest: [0.32, 0.48, 0], armR: [-2.5, 0, 0.7] },
    // the light sways out and back while he waits; then his hips turn first and the anchor is dragged up after them
    via: { windup: [{ t: 0.3, rel: true, spin: [0, 0.08, 0], armL: [0, 0, 0.25] }, { t: 0.7, rel: true, spin: [0, -0.05, 0], armL: [0, 0, -0.2] }],
           active: [{ t: 0.4, rel: true, crouch: 0.04, spin: [0, 0.3, 0], chest: [0, 0.15, 0], armR: [0.5, 0, -0.2] }] },
  }] };

  // Slam, then Rake: the anchor cocked back over his right shoulder (not plumb, as the Gate Drop), the lantern let swing
  // low, and slammed into the boards ahead, then dragged back towards him along the floor,
  // its flukes biting at whoever stepped in after the slam.
  const rakeIn = { crouch: 0.38, lean: 0.55, legL: [-0.68, 0, 0], legR: [0.47, 0, 0], chest: [0.55, 0, 0], neck: [0.2, 0, 0], head: [0.1, 0, 0],
    armR: [-0.95, 0, 0], elbowR: [0.1, 0, 0], weapon: [1.8, 0, 0], armL: [-0.4, 0, -0.15], elbowL: [-0.9, 0, 0] };
  const rakeOut = { crouch: 0.28, lean: 0.1, legL: [-0.4, 0, 0], legR: [0.55, 0, 0], chest: [0.1, 0, 0], neck: [0.05, 0, 0], head: [0, 0, 0],
    armR: [-0.15, 0, 0], elbowR: [-1.1, 0, 0], weapon: [1.85, 0, 0], armL: [-0.3, 0, -0.2], elbowL: [-0.8, 0, 0] };
  ATTACK_POSES.ostreySlamRake = { ease: { windup: 'outCubic', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [
    { windup: { ...gate.windup, crouch: 0.14, spin: [0, -0.45, 0], chest: [-0.25, -0.2, 0], armR: [-2.4, 0, -0.6], elbowR: [-0.3, 0, 0], armL: [-0.2, 0, 0.3], elbowL: [-0.4, 0, 0] },
      strike: gate.strike, follow: gate.follow, via: { active: barDown, follow: sinkOn } },
    { windup: rakeIn, strike: rakeOut, follow: { ...rakeOut, lean: 0.06, armR: [0.05, 0, 0], weapon: [1.9, 0, 0] },
      // his back straightens first and the anchor comes after, scraping
      via: { active: [{ t: 0.4, rel: true, lean: -0.1, chest: [-0.08, 0, 0], armR: [-0.2, 0, 0] }] } },
  ] };

  // The Toll (a grab): he rears back with the anchor swung up behind his head and the lantern raised, then claps the shank
  // flat down across you, pins you to the boards and lowers the lantern to your face while it burns.
  const pinDown = { crouch: 0.45, lean: 0.6, legL: [-0.8, 0, 0], legR: [0.55, 0, 0], spin: [0, -0.15, 0], chest: [0.55, -0.1, 0], neck: [0.2, 0, 0], head: [0.15, 0, 0],
    armR: [-1.15, 0, 0.15], elbowR: [0, 0, 0], weapon: [1.55, 0, 0], armL: [-0.9, 0, 0.1], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.ostreyToll = { ease: { windup: 'inOutCubic', active: 'outExpo', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08 }, hits: [{
    windup: { crouch: 0.1, lean: -0.15, legL: [-0.35, 0, 0], legR: [0.3, 0, 0], spin: [0, 0.35, 0], chest: [-0.3, 0.25, 0], neck: [-0.1, 0, 0], head: [-0.05, -0.2, 0],
              armR: [-2.7, 0, -0.5], elbowR: [-0.5, 0, 0], weapon: [0.85, 0, 0], armL: [-0.9, 0, 0.15], elbowL: [-0.5, 0, 0] },
    strike: pinDown, follow: { ...pinDown, crouch: 0.47, lean: 0.64, chest: [0.6, -0.1, 0], neck: [0.25, 0, 0], head: [0.25, 0, 0], armL: [-0.7, 0, 0], elbowL: [-0.1, 0, 0] },
    via: { windup: [{ t: 0.25, rel: true, crouch: 0.06, chest: [0.1, 0, 0] }], active: barDown },
  }] };

  // The Lantern Flail (second phase): the lantern let out on its chain and whirled round him at arm's length, spilling its
  // fire on the boards as it goes; then back the other way.
  const flailOut = { crouch: 0.2, lean: -0.05, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, 1.0, 0], chest: [-0.05, 0.45, 0], neck: [0, -0.3, 0], head: [0, -0.4, 0],
    armL: [-1.3, 0, 1.35], elbowL: [-0.1, 0, 0], armR: [-0.6, 0, -0.2], elbowR: [-0.8, 0, 0], weapon: [1.0, 0, 0] };
  const flailRound = { ...flailOut, crouch: 0.26, lean: 0.15, legL: [-0.5, 0, 0], legR: [0.4, 0, 0], spin: [0, -1.0, 0], chest: [0.1, -0.5, 0], neck: [0, 0.3, 0], head: [0, 0.4, 0], armL: [-1.5, 0, 1.4] };
  const flailBack = { ...flailRound, crouch: 0.14, lean: 0.02, spin: [0, -1.55, 0], chest: [0.02, -0.6, 0], armL: [-1.6, 0, 1.5] };   // he rises to let it round, then drops into the backhand
  ATTACK_POSES.ostreyFlail = { ease: { windup: 'inOutSine', active: 'linear', follow: 'outQuad', recovery: 'inOutSine' }, lag: { armL: 0.05, elbowL: 0.1 }, hits: [
    { windup: flailOut, strike: flailRound, follow: { ...flailRound, spin: [0, -1.4, 0], chest: [0.12, -0.6, 0] },
      via: { windup: [{ t: 0.5, rel: true, crouch: 0.04, spin: [0, 0.15, 0] }], active: [{ t: 0.4, rel: true, spin: [0, -0.2, 0], armL: [0, 0, -0.2] }] } },
    { windup: flailBack, strike: { ...flailOut, crouch: 0.34, lean: 0.2, chest: [0.15, 0.45, 0], spin: [0, 0.9, 0] }, follow: { ...flailOut, crouch: 0.36, lean: 0.2, chest: [0.15, 0.5, 0], spin: [0, 1.25, 0] },
      via: { active: [{ t: 0.4, rel: true, spin: [0, 0.2, 0], armL: [0, 0, -0.2] }] } },
  ] };

  // The Mill (pass 435, Gust Strait's windmills): he turns side-on and wide, the lantern flung out level to his left for
  // balance, the anchor swung up behind his right shoulder like a sail at the top of its turn; then the sail turns in his
  // right side's plane: down ahead into the boards, wrenched up out of them overhead, and down a last time. Every turn steps him on. Counter each sail, or step out to his lantern side, which the sails never cross.
  const millTop = { crouch: 0.16, lean: -0.1, legL: [-0.5, 0, 0.12], legR: [0.45, 0, -0.12], spin: [0, -0.7, 0], chest: [-0.2, -0.35, 0], neck: [0, 0.45, 0], head: [0.05, 0.5, 0],
    armR: [-2.9, 0, -0.25], elbowR: [-0.35, 0, 0], weapon: [0.55, 0, 0], armL: [-0.2, 0, 1.45], elbowL: [-0.1, 0, 0] };
  const millDown = { crouch: 0.32, lean: 0.4, legL: [-0.7, 0, 0.1], legR: [0.5, 0, -0.1], spin: [0, -0.2, 0], chest: [0.4, -0.15, 0], neck: [0.1, 0.2, 0], head: [0.05, 0.2, 0],
    armR: [-1.05, 0, 0.05], elbowR: [0.1, 0, 0], weapon: [1.65, 0, 0], armL: [-0.3, 0, 1.3], elbowL: [-0.15, 0, 0] };
  const millLow = { ...millDown, crouch: 0.38, lean: 0.5, chest: [0.5, -0.1, 0], neck: [0.15, 0.15, 0], weapon: [1.72, 0, 0] };   // bowed on over the sail in the boards
  const millRise = { crouch: 0.18, lean: 0.05, legL: [-0.6, 0, 0.1], legR: [0.5, 0, -0.1], spin: [0, -0.1, 0], chest: [0.0, -0.1, 0], neck: [0, 0.15, 0], head: [0, 0.15, 0],
    armR: [-2.2, 0, 0.1], elbowR: [-0.1, 0, 0], weapon: [0.95, 0, 0], armL: [-0.25, 0, 1.4], elbowL: [-0.1, 0, 0] };
  ATTACK_POSES.ostreyMill = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, lag: { weapon: 0.08, armR: 0.04 }, hits: [
    { windup: millTop, strike: millDown, follow: millLow,
      // his own opening (judges 435: the Gate Drop's raise read the same): first he turns side-on and levels the sail at
      // you at shoulder height, the lantern flung out the other way, and only then swings it up to the top
      via: { windup: [{ t: 0.4, crouch: 0.2, lean: 0.05, spin: [0, -0.85, 0], chest: [0, -0.4, 0], neck: [0, 0.5, 0], head: [0.05, 0.5, 0],
                        armR: [-1.35, 0, -0.15], elbowR: [-0.1, 0, 0], weapon: [1.7, 0, 0], armL: [-0.2, 0, 1.45], elbowL: [-0.1, 0, 0] }], active: barDown } },
    { windup: { ...millLow, crouch: 0.34, weapon: [1.68, 0, 0] }, strike: millRise, follow: { ...millTop, crouch: 0.2, lean: -0.05 },
      // his hips drive the rising sail; his back straightens under it
      via: { active: [{ t: 0.4, rel: true, crouch: 0.05, lean: -0.08, spin: [0, 0.15, 0], armR: [0.3, 0, 0] }] } },
    { windup: { ...millTop, crouch: 0.2, lean: -0.15, chest: [-0.28, -0.35, 0] }, strike: { ...millDown, crouch: 0.36, lean: 0.5, chest: [0.5, -0.1, 0], weapon: [1.72, 0, 0] },
      follow: { ...millDown, crouch: 0.38, lean: 0.52, chest: [0.52, -0.1, 0], weapon: [1.75, 0, 0] },
      via: { windup: [{ t: 0.5, rel: true, crouch: 0.04, lean: 0.05 }], active: barDown, follow: sinkOn } },
  ] };
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const COAL = { speed: 15, gravity: 9, size: 0.2, look: 'coal' };
  const OSTREY = {
    id: 'ostrey', model: 'oldOstrey', name: 'Old Ostrey, the Harbourmaster',
    frameTop: 1.17,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: 'The giant harbourmaster of Gust Strait, who charges for everything, breathing included. An iron mooring bar in one fist, and in the other a lantern with a stolen star burning in it.',
    scale: 2.4, bulk: 1.1, radius: 0.92,   // (pass 328: bulk 1.2 -> 1.1 with the long legs, towering not squat) (pass 317) 4.4 m -> 5 m: the judge's gap was "reads small at a distance"
    color: 0x5a564c, weapon: 'spear', idle: 'sway',
    visual: { skin: 0x8a8274, roughness: 0.8, rim: 0.9 },
    hp: 3500, poise: 240, speed: 2.5, turnRate: 3.0, trackRate: 1.6, approach: 0.5, kite: 0.15,
    cooldown: [1.87, 3.57], flinchTime: 0, staggerTime: 1.5, parriedTime: 1.9, deathFade: 6,
    defaultPhases: ['porter', 'kindled'],
    phases: {
      // The porter: the bar and the closed lantern.
      porter: { hp: 3500,
        attacks: ['lure', 'barTheWay', 'gateDrop', 'slamRake', 'toll', 'shoulderGate', 'lanternCoals', 'millSails', 'buttBack'] },
      // Hurt past bearing (at 55 %), he opens the lantern: it burns, and so does he. Sooner, closer, and fire.
      kindled: { at: 0.55, name: 'Old Ostrey, the Lantern Opened', opener: 'lanternBursts', ignite: true, cooldown: [1.27, 2.55], approach: 0.75, kite: 0.05, speed: 2.8, trackRate: 2.0,
        attacks: ['lure', 'barTheWay', 'gateDrop', 'slamRake', 'toll', 'shoulderGate', 'lanternCoals', 'millSails', 'buttBack',
                  'lanternBursts', 'lanternFlail', 'lanternBreath', 'burningDrop'] },
    },
    attacks: [
      // ---- the porter --------------------------------------------------------------------------------------------------
      // Bar the Way: a sweep at the knees, wide and late. Roll through it, not away.
      { id: 'barTheWay', signal: 'blue', name: 'Bar the Way', anim: 'sweep', pose: 'ostreyBarTheWay', tracking: { rate: 2.6, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 1.05, active: 0.16, follow: 0.3 }], recovery: 1.4,
        followUps: [{ attack: 'toll', if: 'near', chance: 0.2 }],
        damage: 26, poise: 45, knock: 6, lunge: 1.4, range: 3.6, box: { w: 7.0, h: 0.9, d: 3.6, fwd: 1.6, y: 0.45 } },
      // The Gate Drop: raised plumb, held (the delay is the point), dropped like a portcullis. Back off while it is up and
      // he lowers his head and runs at you instead.
      { id: 'gateDrop', signal: 'blue', name: 'The Gate Drop', anim: 'chop', pose: 'ostreyGateDrop', tracking: { rate: 2.0, commit: 0.55 }, markers: glint(0),
        hits: [{ startup: 1.5, active: 0.14, follow: 0.5, hold: { at: 0.55, time: [0.4, 1.1], chance: 0.7 }, abort: { at: 0.6, beyond: 6, into: 'shoulderGate' } }], recovery: 1.9,
        damage: 46, heavy: true, poise: 80, knock: 9, lunge: 1.2, range: 3.8, box: { w: 1.8, h: 3.0, d: 4.2, fwd: 2.4, y: 1.2 },
        impact: { ring: 2.8, crack: 1.5, dust: 14, shake: 0.12 } },
      // ---- pass 317, the second rework ----
      // The Lure: the lantern held out and swayed, as long as he likes (the delay is the point: watch the anchor, not the
      // light); then the anchor comes up from behind his heel on a rising diagonal. Parry it on the rise.
      { id: 'lure', signal: 'blue', name: 'The Lure', anim: 'sweep', pose: 'ostreyLure', tracking: { rate: 2.6, commit: 0.5 }, markers: glint(0),
        hits: [{ startup: 0.85, active: 0.14, follow: 0.35, hold: { at: 0.5, time: [0.35, 1.3], chance: 0.85 } }], recovery: 1.4,
        followUps: [{ attack: 'slamRake', if: 'near', chance: 0.3 }],
        damage: 34, poise: 50, knock: 7, lunge: 1.4, range: 3.8, box: { w: 2.6, h: 3.2, d: 3.6, fwd: 1.8, y: 1.4 } },
      // Slam, then Rake: the anchor slammed into the boards (parry it), then dragged back to him along the floor, its flukes
      // taking whoever stepped in to strike the planted shank. Roll the rake, or stay out past its reach.
      { id: 'slamRake', signal: 'blue', name: 'Slam, then Rake', anim: 'chop', pose: 'ostreySlamRake', tracking: { rate: 2.4, commit: 0.55 }, markers: glint(0),
        hits: [{ startup: 1.0, active: 0.14, follow: 0.35, impact: { ring: 2.6, crack: 1.4, dust: 14, shake: 0.12 } },
               { startup: 0.55, active: 0.2, follow: 0.3, still: true, noParry: true, damage: 24, box: { w: 2.4, h: 1.0, d: 4.5, fwd: 2.2, y: 0.4 } }], recovery: 1.6,
        damage: 44, heavy: true, poise: 70, knock: 8, lunge: 1.0, range: 3.8, box: { w: 1.8, h: 3.0, d: 4.2, fwd: 2.4, y: 1.2 } },
      // The Toll (a grab): reared back, the anchor swung up behind his head; it claps flat across you and pins you to the
      // boards while he lowers the lantern to your face (Player.seize: struggle to cut it short). Roll it.
      { id: 'toll', signal: 'red', name: 'The Toll', anim: 'chop', pose: 'ostreyToll', noParry: true, rollOnly: true, tracking: { rate: 2.2, commit: 0.55 }, chance: 0.4,
        hits: [{ startup: 1.25, active: 0.16, follow: 1.9, seize: { at: [0, 0.15, 2.4], lift: 0.25, time: 1.8, dps: 14, escape: 0.22, throw: 7 } }], recovery: 0.9,
        damage: 18, poise: 40, knock: 0, lunge: 1.2, range: 3.4, box: { w: 2.0, h: 1.4, d: 3.0, fwd: 1.8, y: 0.6 } },
      // Shoulder the Gate: from afar, the bar across his chest, head down, a run that bowls you over.
      { id: 'shoulderGate', signal: 'red', name: 'Shoulder the Gate', anim: 'bash', pose: 'ostreyShoulderGate', noParry: true, shove: true, tracking: { rate: 2.4, commit: 0.45 },
        minRange: 5, dash: { speed: 11, from: 0.35 }, chance: 0.35,
        hits: [{ startup: 1.0, active: 0.16, follow: 0.4 }], recovery: 1.6,
        damage: 34, heavy: true, poise: 60, knock: 10, lunge: 2.2, range: 12, box: { w: 3.4, h: 2.2, d: 2.4, fwd: 1.4, y: 1.1 },
        impact: { ring: 1.6, crack: 0, dust: 10, shake: 0.08 } },
      // Lantern Coals: swung low and back, then flung underarm: three coals lobbed in a fan. Blockable, not parryable.
      { id: 'lanternCoals', signal: 'red', name: 'Lantern Coals', anim: 'overhead', pose: 'ostreyCoals', tracking: { rate: 2.8, commit: 0.85 }, minRange: 4, chance: 0.3,
        projectile: { ...COAL, spread: [-0.14, 0, 0.14] },
        hits: [{ startup: 0.9, active: 0.06, follow: 0.2, tell: 'lantern' }], recovery: 0.94,
        followUps: [{ attack: 'shoulderGate', if: 'any', chance: 0.18 }],
        damage: 16, poise: 20, knock: 3, lunge: 0, range: 18, box: { w: 0.4, h: 0.4, d: 0.4, fwd: 0.5, y: 1.4 } },
      // The Mill (pass 435, Gust Strait): the anchor turned like a windmill's sail in his right side's plane, three blows on
      // three steps: down ahead, wrenched up out of the boards (sooner), and down again with a gust off it. Counter each sail
      // as it comes; the sails never cross his lantern side, so a step out to it lets the whole mill pass.
      { id: 'millSails', signal: 'blue', name: 'The Mill', anim: 'chop', pose: 'ostreyMill', tracking: { rate: 2.2, commit: 0.5 }, chance: 0.35, markers: glint(0, 1, 2),
        hits: [{ startup: 1.1, active: 0.14, follow: 0.3, impact: { ring: 1.8, crack: 0.8, dust: 10, shake: 0.08 } },
               { startup: 0.5, active: 0.16, follow: 0.2, box: { w: 1.8, h: 3.4, d: 4.0, fwd: 2.2, y: 1.6 } },
               { startup: 0.55, active: 0.14, follow: 0.5, damage: 40, knock: 11, impact: { ring: 3.2, crack: 1.4, dust: 20, shake: 0.14 } }], recovery: 1.8,
        damage: 30, heavy: true, poise: 60, knock: 7, lunge: 1.1, range: 4.0, box: { w: 1.8, h: 3.0, d: 4.2, fwd: 2.4, y: 1.2 } },
      // Behind him: he looks over his shoulder and drives the butt of the bar back.
      { id: 'buttBack', signal: 'blue', name: 'Butt of the Bar', anim: 'thrust', pose: 'ostreyButtBack', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.65, active: 0.12, follow: 0.3 }], recovery: 1.36,
        damage: 22, poise: 40, knock: 8, lunge: 0, range: 3.2, box: { w: 3.0, h: 1.8, d: 2.8, fwd: -1.6, y: 1.0 } },
      // ---- the lantern opened ------------------------------------------------------------------------------------------
      // The Lantern Opened (the phase opener): held up, dashed into the ground; the fire runs out in a ring.
      { id: 'lanternBursts', signal: 'red', name: 'The Lantern Opened', anim: 'chop', pose: 'ostreyLanternBursts', noParry: true, tracking: { rate: 2.0, commit: 0.6 }, chance: 0.12,
        hits: [{ startup: 1.4, active: 0.16, follow: 0.75, tell: 'lantern', box: { w: 3.6, h: 2.2, d: 3.6, fwd: 1.2, y: 1.0 }, impact: { ring: 3.4, crack: 1.6, dust: 18, shake: 0.16 } },
               { startup: 0.45, active: 0.18, follow: 0.4, tell: 'lantern', box: { w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from: 1.5, to: 8, width: 1.6, time: 0.18 } },
                 impact: { ring: 4.5, crack: 0, dust: 12, shake: 0.12 } }],
        recovery: 2.72, damage: 40, heavy: true, poise: 70, knock: 9, lunge: 0.8, range: 3.6, box: { w: 3.6, h: 2.2, d: 3.6, fwd: 1.2, y: 1.0 } },
      // The Lantern Flail (pass 317): let out on its chain and whirled round him, spilling fire on the boards; then back the
      // other way. Get out of its circle, or roll through it as it passes.
      { id: 'lanternFlail', signal: 'blue', name: 'The Lantern Flail', anim: 'sweep', pose: 'ostreyFlail', tracking: { rate: 2.2, commit: 0.6 }, chance: 0.35,
        hits: [{ startup: 1.1, active: 0.2, follow: 0.3, tell: 'lantern', fire: { at: [[3.2, 0], [0, 3.2], [-3.2, 0], [0, -3.2]], r: 1.1, time: 4, dps: 12 } },
               { startup: 0.65, active: 0.2, follow: 0.35, tell: 'lantern' }], recovery: 1.6,
        damage: 30, poise: 40, knock: 7, lunge: 0.6, range: 3.4, box: { w: 6.4, h: 2.2, d: 6.4, fwd: 0, y: 1.1 } },
      // The Ember's Breath: the lantern to his chest, head bowed over it; then its fire breathed across his front. His sides
      // and back are safe all the while.
      { id: 'lanternBreath', signal: 'red', name: 'The Ember\'s Breath', anim: 'bash', pose: 'ostreyLanternBreath', noParry: true, tracking: { rate: 0.4, commit: 1 }, chance: 0.18,
        breath: { len: 7, width: 2.2 },
        hits: [{ startup: 1.2, active: 0.14, follow: 0.41, tell: 'lantern' }, ...Array.from({ length: 6 }, () => ({ startup: 0.2, active: 0.14, follow: 0.06, tell: 'lantern' }))], recovery: 2.72,
        damage: 12, poise: 15, knock: 3, lunge: 0, range: 7, box: { w: 2.6, h: 2.0, d: 6.5, fwd: 4.0, y: 1.0 } },
      // The Burning Drop: a crouch, a leap, the gate dropped from the air, and the fire running out from where it lands.
      // (pass 136, docs/bosses/ostrey.md) the bar's blow on landing is the bar's, and parried like the Gate Drop; only the
      // fire ring that runs out after it is rolled (a hit's noParry, as the Hunger's learned pound).
      { id: 'burningDrop', signal: 'blue', name: 'The Burning Drop', anim: 'chop', pose: 'ostreyBurningDrop', tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.35, markers: glint(0),
        hits: [{ startup: 1.5, active: 0.16, follow: 0.65, leap: { from: 0.4, max: 12, short: 1.4 }, impact: { ring: 5.0, crack: 2.4, dust: 22, shake: 0.18 } },
               { startup: 0.3, active: 0.18, follow: 0.5, noParry: true, box: { w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from: 1.5, to: 7.5, width: 1.6, time: 0.18 } },
                 impact: { ring: 4.0, crack: 0, dust: 12, shake: 0.1 } }],
        recovery: 3.06, damage: 54, heavy: true, poise: 90, knock: 11, lunge: 0, range: 12, box: { w: 2.4, h: 2.6, d: 4.4, fwd: 2.4, y: 1.0 } },
    ],
  };
  ENEMY_DEFS.push(OSTREY); ENEMY_BY_ID[OSTREY.id] = OSTREY;
}

