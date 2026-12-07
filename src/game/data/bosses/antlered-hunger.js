// Moved from js/data/bosses/antlered-hunger.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
import { followOn } from '../pose-library.js';
// ============================================================================
// The Antlered Hunger of Mosshorn, the jungle island (STORY.md 2; its own fight since pass 77, re-skinned for the island
// in pass 257, PLAN S4b)
// ============================================================================
// A starving stag the size of a house that ate the island's star and is still hungry: pirates are what it eats, and the
// hats of the crews that came for the star hang on its antlers. Silent and curious: every move of its own that you
// escape (rolled, parried, stepped out of: any that ends without landing a blow) it learns (an attack's `learns`,
// Enemy.learn), and from then on that move comes as its learned form, made to catch the way you got out: a third rake
// held back for your roll, a hook back the other way, a second stamp, a charge that turns, a kick that wheels into a
// sweep, a drop that drops again. A glowing mushroom sprouts on its antlers for each one (the model's `marks`,
// js/finale.js), from the skull out to the tips, and spores stream off them through a learned move's wind-up. Break its
// guard (a Finishing Blow) and it forgets them all: the mushrooms go dark together, and every move is plain again. So
// the fight is a race: the longer you only dodge, the more of you it knows; press it, parry it, break it. At half its
// health it throws back its skull and bellows (a ring of force through the floor, jumped or rolled), and goes on
// starving: it drops on you from the canopy and tears at you four times running.
// Its attacks are Mosshorn's (js/data/boss-fx.js `moss`): its claw-hooves tear up the moss where they rake, its antlers
// rack you like a hat, its stamps and drops burst the floor into roots and spores. Timings and hitboxes are the old
// fight's (tests/hunger-reskin.cjs).
//
// Every wind-up is its own, and glows on what strikes (a claw, the antlers or a hind foot: the model's `tells`). Rearing
// back with the right claw high beside its skull, its body turned right (the rake; the left mirrors it); its skull
// dipped low and turned to its left, the antlers raking the floor (the hook); up on its hind legs, both claws high, the
// skull looking down at you (the rearing pound); its head down and its right fist pawing back along the floor (the charge);
// its weight thrown on its fists and its hind legs drawn up under it, the skull low looking back between its forelegs
// (the kick, only at someone behind it). Starving: its skull thrown back and its arms flung wide (the roar); both fists
// flung up over its skull as it springs (the leap); and a run of rakes, right, left, right, then its right claw straight up over its
// skull, chopped down one-handed (the frenzy). A learned form's added blow has its own wind-up too: both claws drawn back low and wide at its
// sides (the held third rake, scissored shut at waist height), the skull dipped to its right (the hook back), the rear
// again (the second fall), a quick crouch round on its haunches (the turn), the right claw thrown out wide (the wheel),
// the pounce again (the second leap). Every heavy blow strikes in its own shape: fists driven into the floor with its
// rump thrown up (the leap), a straight-down pound, squatting upright with its skull and antlers held high (the rearing pound), head down with the antlers levelled and its arms swept back (the charge),
// both hind legs straight out behind (the kick).

// ---- its figure: the world card's moss stag (docs/story/world/02-antlered_hunger.png), built in Blender ----------------------
// tools/blender/hunger.py, packed as js/baked/hunger.js (pass 257, PLAN S4b): sculpted in its stance (this posture), one
// piece per bone. A brown hide, its ribs pale down each flank, a bright moss mantle over the back, a bare white skull with
// big yellow eyes, two long white antlers spread wide with a red and a blue pirate hat hung on them. Its weapons: the
// bone-white claw-hooves of its forefeet and the antlers.
{
  const flat = (tint, decay = 0) => ({ tex: 'abbeyLinen', tint, decay });
  const mark = { glow: 0xc8ff4a };   // a glowing mushroom on each antler for each move it has learned (pass 77's marks)
  const bonesOf = {
    spin: ['hide', 'mane', 'moss'], chest: ['hide', 'rib', 'mane', 'moss'], neck: ['hide'],
    head: ['hide', 'mane', 'bone', 'antler', 'maw', 'moss', 'eye', 'dark', 'hatRed', 'hatBlue', 'mark1', 'mark2', 'mark3', 'mark4', 'mark5', 'mark6'],
    armL: ['shank'], elbowL: ['shank', 'bone'], legL: ['shank', 'mane'], kneeL: ['shank', 'hoof'],
    armR: ['shank'], elbowR: ['shank', 'bone'], legR: ['shank', 'mane'], kneeR: ['shank', 'hoof'],
  };
  MODEL_DEFS.antleredHunger = {
    faction: 'hunger', budget: 'boss', fit: 1, limbSides: 8, rim: 0.3, front: 0.45,   // (pass 404) Mosshorn's light from the player's side (atmosphere.front; Rush's arenas have none)
    proportions: { shoulderX: 0.4, torsoW: 0.3, torsoD: 0.22, armR: 0.07, legR: 0.09, headR: 0.13, handR: 0.08, footLen: 0.4 },
    limbs: { armL: { len: 1.35 }, armR: { len: 1.35 } },
    // (pass 379) its stance on four legs, a stag's: the barrel level from the rump to the withers, the forelegs straight
    // columns under the shoulders set wide, the neck and skull turned back up so the face looks ahead (hunger.py FOUR)
    posture: { chest: [1.17, 0, 0], neck: [-0.25, 0, 0], head: [-0.82, 0, 0], armL: [-1.05, 0, -0.1], armR: [-1.05, 0, 0.1], elbowL: [-0.22, 0, 0], elbowR: [-0.22, 0, 0] },
    gait: 'four',   // (pass 257) its walk swings the forelegs about this stance, a trot's diagonal pairs (Rig.walk)
    // (pass 375, Mosshorn's sheet) a rust hide, near-black quills, bone and antler cream, a red maw, yellow eyes, lime moss
    // (pass 379) the legs the hide's leather without its grime streaks (they read as striped tights); the maw a dark throat, not a red ball
    materials: { hide: { tex: 'crackedLeather', tint: 0x8c5a40, decay: 0.15 }, shank: { tex: 'crackedLeather', tint: 0x8c5a40, decay: 0 }, mane: { tex: 'ashSoot', tint: 0x2a1c18, decay: 0 }, rib: flat(0xe8d8b8), moss: flat(0x6ad03a),
      bone: { tex: 'abbeyLinen', tint: 0xf4eedc, decay: 0, rim: 0.5 }, antler: { tex: 'abbeyLinen', tint: 0xe8dcc0, decay: 0.05, rim: 0.5 }, maw: flat(0x4a0e0a),
      hoof: { tex: 'ashSoot', tint: 0x2a1a12, decay: 0 }, eye: { glow: 0xffd400 }, dark: { tex: 'ashSoot', tint: 0x1a100c, decay: 0 },
      hatRed: flat(0xd8402a), hatBlue: flat(0x2a62d8),
      mark1: mark, mark2: mark, mark3: mark, mark4: mark, mark5: mark, mark6: mark },
    marks: ['mark1', 'mark2', 'mark3', 'mark4', 'mark5', 'mark6'],
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    bones: {},
    parts: Object.entries(bonesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `hunger:${bone}__${s}`, bone, slot: s.split('.')[0], tile: 0.42 }))),
    // Where a blow shows its wind-up glow (a hit's `tell`): each claw-hoof, the antlers, a hind hoof (bone frames, from hunger.py's stance).
    tells: { clawR: { bone: 'elbowR', at: [-0.03, -0.75, 0.15], size: 0.55 }, clawL: { bone: 'elbowL', at: [0.03, -0.75, 0.15], size: 0.55 },   // (pass 379) the claws of the forelegs sculpted standing
      antlers: { bone: 'head', at: [0, 0.5, 0.2], size: 0.8 }, hind: { bone: 'kneeR', at: [-0.02, -0.39, -0.05], size: 0.5 } },
    tellsGrow: true,   // (pass 133) a heavy's wind-up grows the halo on what strikes; its body is never washed orange (system.md section 4)
    eyes: null,        // its eyes are the skull's own yellow glow (the `eye` slot)
    anim: { idle: { breathRate: 1.1, breath: 0.03, headDrift: 0.08, sway: 0.03, twitch: 0.02 }, walk: { twist: 0.12, roll: 0.05, headNod: 0.07, elbow: 0.2, drag: 0.05 },
            flinch: { head: 0.35, chest: 0.35, arms: 0.35 }, death: { buckle: 1.2, slump: 1 } },
  };
}

// ---- key poses (js/data/attack-poses.js format; added to its hunch: chest .72 forward, arms hanging before it) ----------
{
  // The same key pose for the other side: left and right swapped, every turn and roll the other way.
  const SWAP = { armL: 'armR', armR: 'armL', elbowL: 'elbowR', elbowR: 'elbowL', legL: 'legR', legR: 'legL', kneeL: 'kneeR', kneeR: 'kneeL' };
  const mirror = P => Object.fromEntries(Object.entries(P).map(([k, v]) => [SWAP[k] || k, Array.isArray(v) ? [v[0], -v[1], -v[2]] : v]));
  const claw = { windup: 'inOutCubic', active: 'outCubic', follow: 'outQuad', recovery: 'inOutCubic' };   // a swipe: drawn, then torn through
  const heavy = { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' };   // a weight that gathers, then falls
  // (pass 132, tools/body-check.cjs) Follow-throughs below carry the body on past the strike (followOn, js/data/pose-library.js).
  // In-between keys (pass 135, docs/bosses/system.md "Animation"; `via`, js/attack-anim.js), every one `rel` (an offset from
  // the straight blend between its poses): a beast's weight leads and its claws trail. The shoulder and the chest turn
  // first, the claw lags bent behind and then whips through; before the chop it sinks on its haunches (the load), and
  // after a blow into the floor its hips keep sinking a moment.
  const rakeVia = {
    // (bars-1 judge, pass 135: its three wind-ups opened on the same crouch) the claw is up and the body turned from the
    // first frames, the other fist planted; a last coil at the top
    windup: [{ t: 0.2, rel: true, spin: [0, -0.2, 0], chest: [-0.12, -0.12, 0], armR: [-0.6, 0, -0.25], elbowR: [-0.3, 0, 0], armL: [0.15, 0, 0] },
             { t: 0.85, rel: true, crouch: 0.03, spin: [0, -0.08, 0], chest: [-0.08, -0.05, 0], armR: [-0.12, 0, -0.1] }],
    active: [{ t: 0.35, rel: true, crouch: 0.05, spin: [0, 0.25, 0], chest: [0.1, 0.15, 0], head: [0, -0.15, 0], armR: [-0.45, 0, -0.35], elbowR: [-0.4, 0, 0] }],
    follow: [{ t: 0.3, rel: true, crouch: 0.04, spin: [0, 0.1, 0], armR: [0, 0, 0.12] }],
  };
  const mirrorVia = V => Object.fromEntries(Object.entries(V).map(([ph, L]) => [ph, L.map(mirror)]));
  const sinkOn = [{ t: 0.25, rel: true, crouch: 0.06, lean: 0.04, kneeL: [0.15, 0, 0], kneeR: [0.15, 0, 0] }];   // the weight goes on down after the floor blow

  // Claw Rake: rearing back with the right claw raised high beside its skull, its body turned right, the left fist planted;
  // torn down and across before it to its left. Then the left, the same the other way.
  const rakeRUp = { crouch: 0.12, lean: -0.05, legL: [-0.3, 0, 0], legR: [0.3, 0, 0], spin: [0, -0.55, 0], chest: [-0.35, -0.25, 0], neck: [0, 0.35, 0], head: [0.1, 0.35, 0],
    armR: [-2.0, 0, -0.9], elbowR: [-1.3, 0, 0], armL: [0.15, 0, 0.2], elbowL: [0.2, 0, 0] };
  const rakeRDown = { crouch: 0.22, lean: 0.2, legL: [-0.5, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.5, 0], chest: [0.15, 0.3, 0], neck: [0, -0.3, 0], head: [0, -0.3, 0],
    armR: [0.0, 0, 0.9], elbowR: [0.1, 0, 0], armL: [0.2, 0, 0.3], elbowL: [0.1, 0, 0] };
  const rakeRFollow = { ...rakeRDown, crouch: 0.25, spin: [0, 0.65, 0], armR: [0.25, 0, 1.0] };
  const rakeLUp = mirror(rakeRUp), rakeLDown = mirror(rakeRDown), rakeLFollow = mirror(rakeRFollow);
  const RAKE_R = { windup: rakeRUp, strike: rakeRDown, follow: rakeRFollow, via: rakeVia }, RAKE_L = { windup: rakeLUp, strike: rakeLDown, follow: rakeLFollow, via: mirrorVia(rakeVia) };
  ATTACK_POSES.hungerRake = { ease: claw, lag: { elbowR: 0.06, elbowL: 0.06 }, hits: [RAKE_R, RAKE_L] };
  // Learned: a third, held back for your roll. Both claws drawn back low and wide at its sides, its chest thrown open;
  // held; scissored shut across before it at waist height.
  const scissorUp = { crouch: 0.3, lean: -0.1, legL: [-0.45, 0, 0], kneeL: [0.3, 0, 0], legR: [0.4, 0, 0], kneeR: [0.3, 0, 0], chest: [-0.35, 0, 0], neck: [0.1, 0, 0], head: [0.2, 0, 0],
    armR: [0.45, 0, -1.35], elbowR: [-0.5, 0, 0], armL: [0.45, 0, 1.35], elbowL: [-0.5, 0, 0] };
  const scissorDown = { crouch: 0.3, lean: 0.3, legL: [-0.6, 0, 0], legR: [0.4, 0, 0], chest: [0.25, 0, 0], neck: [0, 0, 0], head: [-0.05, 0, 0],
    armR: [-1.35, 0, 0.75], elbowR: [-0.1, 0, 0], armL: [-1.35, 0, -0.75], elbowL: [-0.1, 0, 0] };
  const SCISSOR = { windup: scissorUp, strike: scissorDown, follow: followOn(scissorUp, scissorDown, { crouch: 0.34 }) };
  ATTACK_POSES.hungerRakeLearned = { ease: claw, lag: { elbowR: 0.06, elbowL: 0.06 }, hits: [RAKE_R, RAKE_L, SCISSOR] };

  // Antler Hook: its skull dipped low and turned to its left, the antler tines raking the floor, its weight back on its
  // haunches; heaved up and across to its right, the antlers sweeping up through you.
  const hookLow = { crouch: 0.35, lean: 0.1, legL: [-0.4, 0, 0], kneeL: [0.3, 0, 0], legR: [0.4, 0, 0], kneeR: [0.3, 0, 0], spin: [0, 0.45, 0], chest: [0.2, 0.25, 0.15],
    neck: [0.45, 0.35, 0.25], head: [0.4, 0.25, 0.55], armL: [0.1, 0, 0.45], elbowL: [0.1, 0, 0], armR: [0.0, 0, -0.2], elbowR: [-0.2, 0, 0] };
  const hookUp = { crouch: 0.15, lean: 0.05, legL: [-0.45, 0, 0], legR: [0.3, 0, 0], spin: [0, -0.55, 0], chest: [-0.45, -0.3, -0.1], neck: [-0.35, -0.45, -0.2],
    head: [-0.45, -0.4, -0.55], armL: [-0.7, 0, 0.5], elbowL: [-0.4, 0, 0], armR: [-0.4, 0, -0.6], elbowR: [-0.4, 0, 0] };
  // (pass 135) it sinks lower as the tines drag; then its shoulders heave round first and the skull comes up after them
  const hookVia = {
    windup: [{ t: 0.6, rel: true, crouch: 0.05, chest: [0.08, 0.05, 0], neck: [0.1, 0.05, 0], head: [0.1, 0.05, 0.08] }],
    active: [{ t: 0.35, rel: true, spin: [0, -0.22, 0], chest: [0, -0.12, 0], neck: [0.25, 0.25, 0.1], head: [0.25, 0.2, 0.2] }],
    follow: [{ t: 0.3, rel: true, crouch: 0.03, spin: [0, -0.08, 0] }],
  };
  const HOOK = { windup: hookLow, strike: hookUp, follow: { ...hookUp, spin: [0, -0.7, 0], chest: [-0.55, -0.35, -0.1] }, via: hookVia };
  ATTACK_POSES.hungerHook = { ease: { ...heavy, active: 'outCubic' }, lag: { head: 0.05, neck: 0.03 }, hits: [HOOK] };
  // Learned: the skull dipped to its right at once, and hooked back up across to its left.
  const hookBackUp = mirror(hookUp);
  ATTACK_POSES.hungerHookLearned = { ease: { ...heavy, active: 'outCubic' }, lag: { head: 0.05, neck: 0.03 },
    hits: [HOOK, { windup: mirror(hookLow), strike: hookBackUp, follow: { ...hookBackUp, spin: [0, 0.7, 0] }, via: mirrorVia(hookVia) }] };

  // Rearing Pound: up on its hind legs, both claws high over it, the skull bowed to look down at you; pounded straight down
  // before it, squatting upright, its skull and antlers held high over its fists (the Fall sprawls; this does not).
  const rear = { crouch: 0.0, lean: -0.4, legL: [-0.25, 0, 0], legR: [0.2, 0, 0], chest: [-1.05, 0, 0], neck: [-0.15, 0, 0], head: [0.75, 0, 0],
    armL: [-2.4, 0, 0.45], elbowL: [-0.8, 0, 0], armR: [-2.4, 0, -0.45], elbowR: [-0.8, 0, 0] };
  const crash = { crouch: 0.3, lean: 0.75, legL: [0.15, 0, 0.05], kneeL: [0.2, 0, 0], legR: [0.35, 0, -0.05], kneeR: [0.2, 0, 0], chest: [0.35, 0, 0], neck: [-0.35, 0, 0], head: [-0.25, 0, 0],
    armL: [-1.45, 0, 0.12], elbowL: [0.05, 0, 0], armR: [-1.45, 0, -0.12], elbowR: [0.05, 0, 0] };
  const pound = { crouch: 0.5, lean: 0.12, legL: [-0.7, 0, 0.2], kneeL: [0.9, 0, 0], legR: [-0.7, 0, -0.2], kneeR: [0.9, 0, 0], chest: [0.15, 0, 0], neck: [0.05, 0, 0], head: [-0.25, 0, 0],
    armL: [-0.55, 0, 0.08], elbowL: [0.1, 0, 0], armR: [-0.55, 0, -0.08], elbowR: [0.1, 0, 0] };
  // (pass 135) it rears at once and arches at the top; the body drops first and the fists
  // trail bent above it, then come down with it; on the floor its hips keep sinking
  const poundVia = {
    // (bars-1 judge, pass 135) up off its fists from the first frames: the rear shows before the rake's or the kick's would
    windup: [{ t: 0.2, rel: true, lean: -0.12, chest: [-0.35, 0, 0], head: [0.15, 0, 0], armL: [-0.6, 0, 0], armR: [-0.6, 0, 0] },
             { t: 0.85, rel: true, chest: [-0.12, 0, 0], head: [0.08, 0, 0], armL: [-0.15, 0, 0], armR: [-0.15, 0, 0] }],
    active: [{ t: 0.4, rel: true, crouch: 0.05, chest: [0.12, 0, 0], armL: [-0.45, 0, 0], armR: [-0.45, 0, 0], elbowL: [-0.4, 0, 0], elbowR: [-0.4, 0, 0] }],
    follow: sinkOn,
  };
  const POUND = { windup: rear, strike: pound, follow: followOn(rear, pound, { crouch: 0.56, head: [-0.15, 0, 0] }), via: poundVia };
  ATTACK_POSES.hungerHammer = { ease: heavy, hits: [POUND] };
  // Learned: up again at once, a stride on, and down again with the floor jumping round it.
  const rearAgain = { ...rear, lean: -0.3, chest: [-0.9, 0, 0] };
  ATTACK_POSES.hungerHammerLearned = { ease: heavy, hits: [POUND, { windup: rearAgain, strike: { ...pound, crouch: 0.56 }, follow: followOn(rearAgain, { ...pound, crouch: 0.56 }, { crouch: 0.6 }) }] };

  // Antler Charge: its head down, the antlers levelled at you, its hind legs bunched and its right fist pawing back along
  // the floor; it runs you down.
  const paw = { crouch: 0.4, lean: 0.25, legL: [-0.6, 0, 0], kneeL: [0.6, 0, 0], legR: [0.5, 0, 0], kneeR: [0.5, 0, 0], chest: [0.25, 0, 0], neck: [0.55, 0, 0], head: [0.45, 0, 0],
    armL: [-0.2, 0, 0.2], elbowL: [0.2, 0, 0], armR: [0.7, 0, -0.15], elbowR: [-0.2, 0, 0] };
  const ram = { crouch: 0.25, lean: 0.4, legL: [-0.95, 0, 0], kneeL: [0.35, 0, 0], legR: [0.95, 0, 0], kneeR: [0.5, 0, 0], chest: [0.2, 0, 0], neck: [0.45, 0, 0], head: [0.3, 0, 0],
    armL: [0.75, 0, 0.3], elbowL: [-0.7, 0, 0], armR: [0.75, 0, -0.3], elbowR: [-0.7, 0, 0] };
  // (pass 135) the right fist scrapes the floor twice before it goes; its head drives and the body follows
  const ramVia = {
    windup: [{ t: 0.3, rel: true, armR: [-0.5, 0, 0], elbowR: [-0.2, 0, 0] }, { t: 0.6, rel: true, crouch: 0.03, armR: [0.3, 0, 0] },
             { t: 0.8, rel: true, armR: [-0.3, 0, 0] }],
    active: [{ t: 0.3, rel: true, lean: 0.1, neck: [0.12, 0, 0], head: [0.1, 0, 0], legL: [0.3, 0, 0], legR: [-0.3, 0, 0] }],
  };
  const RAM = { windup: paw, strike: ram, follow: { ...ram, lean: 0.35 }, via: ramVia };
  ATTACK_POSES.hungerCharge = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [RAM] };
  // Learned: past you it drops low on its haunches, swings round and comes again.
  const turned = { ...paw, crouch: 0.5, armR: [-0.2, 0, -0.2], armL: [0.6, 0, 0.15], spin: [0, 0.3, 0] };
  ATTACK_POSES.hungerChargeLearned = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [RAM, { windup: turned, strike: ram, follow: { ...ram, lean: 0.35 } }] };

  // Hind Kick: its weight thrown onto its fists, its hind legs drawn up under it, the skull low looking back between its
  // forelegs; both hind legs kicked out behind it.
  const tucked = { crouch: 0.3, lean: 0.3, legL: [-0.9, 0, 0.1], kneeL: [1.2, 0, 0], legR: [-0.9, 0, -0.1], kneeR: [1.2, 0, 0], chest: [0.35, 0, 0], neck: [0.5, 0, 0], head: [0.9, 0, 0],
    armL: [-0.6, 0, 0.25], elbowL: [0.2, 0, 0], armR: [-0.6, 0, -0.25], elbowR: [0.2, 0, 0] };
  const kicked = { crouch: 0.4, lean: 0.7, legL: [2.6, 0, 0.12], kneeL: [-0.15, 0, 0], legR: [2.6, 0, -0.12], kneeR: [-0.15, 0, 0], chest: [0.45, 0, 0], neck: [-0.1, 0, 0], head: [-0.2, 0, 0],
    armL: [-1.25, 0, 0.3], elbowL: [0.05, 0, 0], armR: [-1.25, 0, -0.3], elbowR: [0.05, 0, 0] };
  // (pass 135) it bunches tighter on its fists before the kick; the hips fire first and the hooves trail, bent, then snap out
  const KICK = { windup: tucked, strike: kicked, follow: followOn(tucked, kicked), via: {
    // (bars-1 judge) its skull drops between its forelegs and the hind legs draw up from the first frames
    windup: [{ t: 0.2, rel: true, neck: [0.25, 0, 0], head: [0.35, 0, 0], legL: [-0.4, 0, 0], legR: [-0.4, 0, 0], kneeL: [0.5, 0, 0], kneeR: [0.5, 0, 0] },
             { t: 0.6, rel: true, crouch: 0.05, chest: [0.08, 0, 0], kneeL: [0.2, 0, 0], kneeR: [0.2, 0, 0] }],
    active: [{ t: 0.3, rel: true, lean: 0.08, legL: [-0.6, 0, 0], legR: [-0.6, 0, 0], kneeL: [0.5, 0, 0], kneeR: [0.5, 0, 0] }],
  } };
  ATTACK_POSES.hungerKick = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { kneeL: 0.05, kneeR: 0.05 }, hits: [KICK] };
  // Learned: down off the kick it throws its right claw out wide and wheels a whole turn round.
  const wheelOut = { crouch: 0.25, lean: 0.1, spin: [0, -1.1, 0], chest: [0, -0.3, 0], neck: [0, 0.5, 0], head: [0, 0.5, 0], armR: [-1.2, 0, -1.2], elbowR: [0, 0, 0],
    armL: [-0.5, 0, 0.8], elbowL: [-0.3, 0, 0] };
  const wheeled = { ...wheelOut, crouch: 0.3, spin: [0, 5.2, 0], chest: [0, 0.3, 0], neck: [0, -0.2, 0], head: [0, -0.2, 0] };
  ATTACK_POSES.hungerKickLearned = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { kneeL: 0.05, kneeR: 0.05 },
    hits: [KICK, { windup: wheelOut, strike: wheeled, follow: { ...wheeled, spin: [0, 5.7, 0] } }] };

  // ---- starving (second phase) ----
  // The Roar: its skull thrown back and its arms flung wide; the scream, crouched, the skull thrust at you.
  const throwBack = { crouch: 0.15, lean: -0.2, legL: [-0.3, 0, 0], legR: [0.25, 0, 0], chest: [-0.75, 0, 0], neck: [-0.6, 0, 0], head: [-0.5, 0, 0],
    armL: [-0.7, 0, 1.1], elbowL: [-0.4, 0, 0], armR: [-0.7, 0, -1.1], elbowR: [-0.4, 0, 0] };
  const screamed = { crouch: 0.35, lean: 0.1, legL: [-0.55, 0, -0.15], legR: [0.45, 0, 0.15], chest: [0.15, 0, 0], neck: [0.5, 0, 0], head: [0.35, 0, 0],
    armL: [-0.2, 0, 1.3], elbowL: [0, 0, 0], armR: [-0.2, 0, -1.3], elbowR: [0, 0, 0] };
  ATTACK_POSES.hungerRoar = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, hits: [{ windup: throwBack, strike: screamed, follow: followOn(throwBack, screamed) }] };

  // The Fall: it springs (`leap`) with both fists flung up over its skull and its hind legs tucked under it, a pounce through
  // the air; down on you fists first, and the floor jumps round it.
  const pounce = { crouch: 0.1, lean: -0.15, legL: [-1.2, 0, 0.1], kneeL: [1.5, 0, 0], legR: [-1.1, 0, -0.1], kneeR: [1.5, 0, 0], chest: [-0.5, 0, 0], neck: [0.1, 0, 0], head: [0.5, 0, 0],
    armL: [-2.6, 0, 0.35], elbowL: [-0.5, 0, 0], armR: [-2.6, 0, -0.35], elbowR: [-0.5, 0, 0] };
  const landed = { crouch: 0.48, lean: 0.45, legL: [-0.8, 0, 0], kneeL: [0.6, 0, 0], legR: [0.4, 0, 0], kneeR: [0.3, 0, 0], chest: [0.35, 0, 0], neck: [-0.1, 0, 0], head: [0, 0, 0],
    armL: [-0.95, 0, 0.35], elbowL: [0.2, 0, 0], armR: [-0.95, 0, -0.35], elbowR: [0.2, 0, 0] };
  const pressed = { ...landed, crouch: 0.55, chest: [0.45, 0, 0] };
  const landOn = followOn(pounce, crash, { crouch: 0.36 });
  const LAND = { windup: pounce, strike: crash, follow: landOn }, SHOCK = { windup: landOn, strike: pressed, follow: followOn(landOn, pressed) };
  ATTACK_POSES.hungerLeap = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [LAND, SHOCK] };
  // Learned: landed, it springs again at once and pounces on after you.
  ATTACK_POSES.hungerLeapLearned = { ease: { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' }, hits: [LAND, LAND, SHOCK] };

  // Starving Frenzy: right, left, right, each a stride on, and then its own finisher: the right claw straight up over its
  // skull, its body wound back to the right and the left fist planted; chopped down before it one-handed.
  const chopUp = { crouch: 0.1, lean: -0.25, legL: [-0.35, 0, 0], legR: [0.3, 0, 0], spin: [0, -0.4, 0], chest: [-0.7, -0.2, 0], neck: [-0.1, 0.2, 0], head: [0.4, 0.2, 0],
    armR: [-2.9, 0, -0.15], elbowR: [-0.25, 0, 0], armL: [-0.35, 0, 0.35], elbowL: [0.2, 0, 0] };
  const chopDown = { crouch: 0.38, lean: 0.45, legL: [-0.7, 0, 0], kneeL: [0.4, 0, 0], legR: [0.45, 0, 0], kneeR: [0.3, 0, 0], spin: [0, 0.25, 0], chest: [0.45, 0.15, 0], neck: [0.1, -0.1, 0], head: [0.1, -0.1, 0],
    armR: [-0.85, 0, 0.1], elbowR: [0.05, 0, 0], armL: [-0.35, 0, 0.45], elbowL: [0.2, 0, 0] };
  const CHOP = { windup: chopUp, strike: chopDown, follow: followOn(chopUp, chopDown, { crouch: 0.44, armR: [-0.6, 0, 0.15] }), via: {   // (pass 135) the load, and the claw trailing the body down
    windup: [{ t: 0.35, rel: true, crouch: 0.06, chest: [0.15, 0, 0], armR: [0.35, 0, 0] }],
    active: [{ t: 0.4, rel: true, crouch: 0.04, chest: [0.1, 0, 0], armR: [-0.4, 0, 0], elbowR: [-0.35, 0, 0] }],
    follow: sinkOn,
  } };
  ATTACK_POSES.hungerFrenzy = { ease: claw, lag: { elbowR: 0.06, elbowL: 0.06 }, hits: [RAKE_R, RAKE_L, RAKE_R, CHOP] };

  // (pass 379) On four legs. Its stance (the model's posture) pitches the barrel level, so the shoulders stand 0.45 lower
  // and further forward than the hunch these keys were made on. A key that bends it forward (a blow down to the floor,
  // the head-down charge, the tucked kick) is lifted back by that much at the chest, the forelegs, neck and skull turned back
  // to the hunch's rest (neck .35, skull .2), so the claws, skull and antlers land where they did and nothing sinks into the floor. A key that rears it up
  // (the rake's raised claw, the rear, the roar, the pounce, the chop) is kept, so it now rears up off four legs: the
  // tell grows out of the stance. Each key object is lifted once, however many moves share it.
  const LIFT = 0.45, lifted = new Map();
  const turn = (v, d, dz = 0) => [((v && v[0]) || 0) + d, (v && v[1]) || 0, ((v && v[2]) || 0) + dz];
  // and the forelegs' own stance turned back to the hunch's (elbows bent .2 more, the legs .16 further in), so a lifted
  // key is the old key exactly: its claws land where they did (tools/weapon-probe.cjs antlered 0.4)
  const lift = P => {
    if (!P || ((P.chest && P.chest[0]) || 0) + (P.lean || 0) <= 0.1) return P;
    if (!lifted.has(P)) lifted.set(P, { ...P, chest: turn(P.chest, -LIFT), neck: turn(P.neck, 0.35), head: turn(P.head, 0.2), armL: turn(P.armL, LIFT, -0.16), armR: turn(P.armR, LIFT, 0.16),
      elbowL: turn(P.elbowL, -0.2), elbowR: turn(P.elbowR, -0.2) });
    return lifted.get(P);
  };
  const liftHits = new Map();
  for (const id of Object.keys(ATTACK_POSES).filter(k => k.startsWith('hunger')))
    ATTACK_POSES[id].hits = ATTACK_POSES[id].hits.map(h => {
      if (!liftHits.has(h)) liftHits.set(h, { ...h, windup: lift(h.windup), strike: lift(h.strike), ...(h.follow ? { follow: lift(h.follow) } : {}) });
      return liftHits.get(h);
    });
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const RAKE = { w: 4.6, h: 2.6, d: 3.6, fwd: 2.0, y: 1.4 };
  const SCISSOR = { w: 5.2, h: 2.6, d: 3.8, fwd: 2.2, y: 1.3 };
  const HOOK = { w: 5.4, h: 3.0, d: 3.4, fwd: 1.8, y: 1.6 };
  const HAMMER = { w: 3.0, h: 3.2, d: 4.2, fwd: 2.4, y: 1.2 };
  const RAM = { w: 3.2, h: 2.6, d: 4.0, fwd: 2.2, y: 1.4 };
  const KICK = { w: 3.6, h: 1.8, d: 3.4, fwd: -2.3, y: 0.9 };   // behind it
  const WHEEL = { w: 7.0, h: 2.0, d: 7.0, fwd: 0, y: 1.0, round: true };   // a disc round it (pass 93)
  const LANDING = { w: 5.0, h: 2.6, d: 5.0, fwd: 0.8, y: 1.0 };
  const RING = (to, time = 0.18) => ({ w: 1, h: 0.6, d: 1, fwd: 0, y: 0.3, ground: true, ring: { from: 1, to, width: 1.6, time } });   // along the floor: jump it or roll it
  const SHATTER = { ring: 3.4, crack: 1.8, dust: 16, shake: 0.14 };

  // ---- what it knows from the start ----
  // Claw Rake: right, then left. Parry both. Learned: a third with both claws, held back for your roll (parry it).
  const rake = { id: 'rake', signal: 'blue', name: 'Moss Rake', anim: 'sweep', pose: 'hungerRake', tracking: { rate: 3.0, commit: 0.65 }, markers: glint(0, 1), learns: 'rakeLearned',
    hits: [{ startup: 0.75, active: 0.14, follow: 0.4, tell: 'clawR' }, { startup: 0.5, active: 0.14, follow: 0.35, tell: 'clawL' }], recovery: 1.3,
    followUps: [{ attack: 'slam', if: 'far', chance: 0.19 }],
    damage: 26, poise: 45, knock: 6, lunge: 2.2, range: 4.2, box: RAKE };
  const rakeLearned = { ...JSON.parse(JSON.stringify(rake)), id: 'rakeLearned', signal: 'blue', name: 'Moss Rake, Learned', pose: 'hungerRakeLearned', learned: true, learns: undefined, markers: glint(0, 1, 2),
    hits: [...rake.hits.map(h => ({ ...h })), { startup: 0.95, active: 0.15, follow: 0.45, tell: 'clawR', damage: 34, box: SCISSOR, hold: { at: 0.55, time: [0.25, 0.55], chance: 1 } }],
    recovery: 1.5 };
  delete rakeLearned.learns;
  // Antler Hook: the skull dipped low to its left; heaved up and across. Parry it or roll it (pass 93). Learned: hooked straight back the other way.
  const hook = { id: 'hook', signal: 'blue', name: 'Hat Rack', anim: 'sweep', pose: 'hungerHook', tracking: { rate: 2.4, commit: 0.6 }, learns: 'hookLearned', chance: 0.7,
    hits: [{ startup: 1.0, active: 0.16, follow: 0.45, tell: 'antlers' }], recovery: 1.4,
    damage: 32, heavy: true, poise: 60, knock: 9, lunge: 1.4, range: 3.8, box: HOOK };
  const hookLearned = { ...hook, id: 'hookLearned', signal: 'blue', name: 'Hat Rack, Learned', pose: 'hungerHookLearned', learned: true, learns: undefined,
    hits: [{ ...hook.hits[0], follow: 0.2 }, { startup: 0.6, active: 0.16, follow: 0.5, tell: 'antlers', damage: 30 }], recovery: 1.5 };
  delete hookLearned.learns;
  // Rearing Pound: up on its hind legs, both claws high; held; down onto its fists. Parry it as the fists come (pass 133:
  // its claws are its weapons) or roll it. Learned: up again and down again a stride on, the floor jumping round it (jump
  // that, or roll it: no guard turns the floor).
  const slam = { id: 'slam', signal: 'blue', name: 'Root Stamp', anim: 'chop', pose: 'hungerHammer', tracking: { rate: 2.2, commit: 0.55 }, markers: glint(0), learns: 'slamLearned', chance: 0.6,
    hits: [{ startup: 1.25, active: 0.14, follow: 0.5, tell: 'clawR', hold: { at: 0.6, time: [0.2, 0.6], chance: 0.5 }, impact: SHATTER }], recovery: 2.0,
    damage: 44, heavy: true, poise: 80, knock: 9, lunge: 1.4, range: 3.8, box: HAMMER };
  const slamLearned = { ...slam, id: 'slamLearned', signal: 'blue', name: 'Root Stamp, Learned', pose: 'hungerHammerLearned', learned: true, learns: undefined,
    hits: [{ ...slam.hits[0], follow: 0.2 }, { startup: 0.85, active: 0.18, follow: 0.6, tell: 'clawR', noParry: true, damage: 30, box: RING(6.5, 0.2), impact: { ring: 4.2, crack: 1.4, dust: 18, shake: 0.16 } }],
    recovery: 2.0 };
  delete slamLearned.learns;
  // Antler Charge: its head down, a fist pawing back; it runs you down. Parry the antlers, step aside or roll. Learned:
  // past you it turns on its haunches and comes again (parry that too).
  const charge = { id: 'charge', signal: 'blue', name: 'Thicket Charge', anim: 'thrust', pose: 'hungerCharge', tracking: { rate: 2.4, commit: 0.6 }, markers: glint(0), learns: 'chargeLearned', minRange: 5, chance: 0.45,
    dash: { speed: 13, from: 0.5 }, hits: [{ startup: 1.05, active: 0.16, follow: 0.45, tell: 'antlers' }], recovery: 1.7,
    damage: 40, heavy: true, poise: 70, knock: 10, lunge: 2.6, range: 15, box: RAM };
  const chargeLearned = { ...charge, id: 'chargeLearned', signal: 'blue', name: 'Thicket Charge, Learned', pose: 'hungerChargeLearned', learned: true, learns: undefined, markers: glint(0, 1),
    hits: [{ ...charge.hits[0], follow: 0.25 }, { startup: 0.85, active: 0.16, follow: 0.5, tell: 'antlers', damage: 36, step: { from: 0.4, speed: 12, side: 0 } }], recovery: 1.8 };
  delete chargeLearned.learns;
  // Hind Kick: only at someone behind it. Its weight on its fists, its hind legs drawn up; both kicked out behind. Parry
  // the hooves or roll. Learned: off the kick it wheels a whole turn round with its right claw out (parry that too, roll
  // it, or be out of reach).
  const hindKick = { id: 'hindKick', signal: 'blue', name: 'Hind Kick', anim: 'stomp', pose: 'hungerKick', markers: glint(0), when: 'behind', tracking: { rate: 1, commit: 0.3 }, learns: 'hindKickLearned', chance: 1.6,
    hits: [{ startup: 0.9, active: 0.14, follow: 0.35, tell: 'hind' }], recovery: 1.3,
    damage: 30, poise: 50, knock: 10, lunge: 0, range: 4.2, box: KICK };
  const hindKickLearned = { ...hindKick, id: 'hindKickLearned', signal: 'blue', name: 'Hind Kick, Learned', pose: 'hungerKickLearned', learned: true, learns: undefined, when: undefined, markers: glint(0, 1),
    hits: [{ ...hindKick.hits[0], follow: 0.15 }, { startup: 0.62, active: 0.16, follow: 0.4, tell: 'clawR', damage: 26, box: WHEEL }], recovery: 1.5 };
  delete hindKickLearned.learns; delete hindKickLearned.when;

  // ---- starving: the second half of its health ----
  // The Roar (the phase opener): its skull thrown back, its arms flung wide; a ring of force through the floor. Jump it or
  // roll it. The change itself hurts nobody.
  const roar = { id: 'roar', signal: 'red', name: 'The Bellow', anim: 'overhead', pose: 'hungerRoar', noParry: true, rollOnly: true, tracking: { rate: 1.6, commit: 0.4 }, minRange: 0.1, chance: 0.2,
    hits: [{ startup: 1.3, active: 0.18, follow: 0.5, tell: 'antlers', box: RING(10), impact: { ring: 4.0, crack: 0, dust: 14, shake: 0.22 } }], recovery: 1.62,
    damage: 24, heavy: true, poise: 60, knock: 8, lunge: 0, range: 8, box: RING(10) };
  // The Fall: crouched on its haunches; over the pillars and down on you, the floor jumping round it. Roll it. Learned: it
  // leaps on after you once more before the floor jumps.
  const LAND_HIT = { startup: 1.4, active: 0.16, follow: 0.7, tell: 'clawR', leap: { from: 0.4, max: 15, short: 1.4 }, impact: { ring: 6.0, crack: 2.8, dust: 26, shake: 0.2 } };
  const SHOCK_HIT = { startup: 0.3, active: 0.18, follow: 0.5, tell: 'clawR', box: { ...RING(8), ring: { from: 1.5, to: 8, width: 1.6, time: 0.18 } }, impact: { ring: 4.5, crack: 0, dust: 14, shake: 0.12 } };
  const leap = { id: 'leap', signal: 'red', name: 'Canopy Drop', anim: 'chop', pose: 'hungerLeap', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 5, chance: 0.5, learns: 'leapLearned',
    hits: [LAND_HIT, SHOCK_HIT], recovery: 2.7, damage: 50, heavy: true, poise: 90, knock: 10, lunge: 0, range: 16, box: LANDING };
  const leapLearned = { ...leap, id: 'leapLearned', signal: 'red', name: 'Canopy Drop, Learned', pose: 'hungerLeapLearned', learned: true, learns: undefined,
    hits: [{ ...LAND_HIT, follow: 0.3 }, { startup: 0.8, active: 0.16, follow: 0.6, tell: 'clawR', leap: { from: 0.3, max: 10, short: 1.2 }, damage: 40, impact: { ring: 5.0, crack: 2.2, dust: 22, shake: 0.18 } }, SHOCK_HIT],
    recovery: 2.7 };
  delete leapLearned.learns;
  // Starving Frenzy: right, left, right, a stride into each (parry them), then both fists down (roll that).
  const frenzy = { id: 'frenzy', signal: 'blue', name: 'Starving Frenzy', anim: 'sweep', pose: 'hungerFrenzy', tracking: { rate: 3.0, commit: 0.7 }, markers: glint(0, 1, 2), chance: 0.5,
    hits: [{ startup: 0.65, active: 0.13, follow: 0.3, tell: 'clawR', step: { from: 0.3, speed: 3, side: 0 } }, { startup: 0.42, active: 0.13, follow: 0.3, tell: 'clawL', step: { from: 0.2, speed: 3, side: 0 } },
           { startup: 0.45, active: 0.13, follow: 0.35, tell: 'clawR', step: { from: 0.2, speed: 3, side: 0 } },
           { startup: 0.9, active: 0.15, follow: 0.5, tell: 'clawR', noParry: true, damage: 40, box: HAMMER, hold: { at: 0.5, time: [0.15, 0.45], chance: 0.4 }, impact: SHATTER }],
    recovery: 1.9, damage: 22, poise: 35, knock: 4, lunge: 2.4, range: 4.0, box: RAKE };

  const ANTLERED_HUNGER = {
    id: 'antlered', model: 'antleredHunger', name: 'The Antlered Hunger',
    frameTop: 1.7,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: 'A starving stag the size of a house, the hats of the crews it ate hung on its antlers. Every move of its own you escape, it learns, and comes again changed: a mushroom lights on its antlers for each one. Break its guard and it forgets them all. Behind it, mind its kick.',
    // (pass 400) lean: its antlers and skull stand 1.3-2.2 m past its body in the exchange (tools/glitch-sweep.cjs
    // --zone=mh-hunger, `figure past body`): the attacking player pressed into it 27 frames. A Story fight's only (pass 398).
    lean: 1.4,
    scale: 2.3, bulk: 1, radius: 0.95, color: 0x4a3626, weapon: 'none', idle: 'none', noRepeat: 2,   // (pass 379) 'sway' set the right foreleg to a hanging arm's angle
    visual: { skin: 0x5a4632, roughness: 0.85, rim: 0.5 },
    hp: 2600, poise: 240, speed: 3.1, turnRate: 3.4, trackRate: 1.9, approach: 0.8, kite: 0.02,
    cooldown: [0.9, 1.98], flinchTime: 0, staggerTime: 1.4, parriedTime: 1.8, deathFade: 7,
    defaultPhases: ['stalk', 'gorge'],
    phases: {
      stalk: { hp: 2600, attacks: ['rake', 'hook', 'slam', 'charge', 'hindKick'] },
      gorge: { at: 0.5, opener: 'roar', cooldown: [0.54, 1.44], approach: 1.1, speed: 3.5, trackRate: 2.3, attacks: ['rake', 'hook', 'slam', 'charge', 'leap', 'roar', 'frenzy', 'hindKick'] },
    },
    attacks: [rake, rakeLearned, hook, hookLearned, slam, slamLearned, charge, chargeLearned, hindKick, hindKickLearned, roar, leap, leapLearned, frenzy],
  };
  ENEMY_DEFS.push(ANTLERED_HUNGER); ENEMY_BY_ID[ANTLERED_HUNGER.id] = ANTLERED_HUNGER;
}

