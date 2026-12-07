// Moved from js/data/bosses/giant-skeleton.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from '../enemies.js';
import { MODEL_DEFS } from '../models.js';
import { ATTACK_POSES } from '../attack-poses.js';
import { followOn } from '../pose-library.js';
// ============================================================================
// Big Bertil, the Gaoler of Hook Rock (STORY.md 3; the Giant Skeleton until pass 261, PLAN S4b; his id stays `giant` for
// saves and the network)
// ============================================================================
// The navy's gaoler on its prison rock: a gentle giant, childlike and proud of his collection of prisoners, who carries
// them in a birdcage on his left hand. He collects the living: his open hand closes on you (a hit's `seize`,
// Player.seize), lifts you up to his face to have a good look at you, and squeezes while you wriggle (strike or roll,
// again and again) to get loose; a parry or a Finishing Blow opens the hand too. The rest is his key, swung as a club,
// and that hand: a key swing and a cage swipe to parry, a lock-down and a bootstomp to roll. At half his strength he
// lights the lighthouse lamp on his cap (`reveal`) and comes for the ones who got away: he leaps on you hand first,
// turns the key round like a lock, and marches you down in lockstep.
// His attacks are Hook Rock's (js/data/boss-fx.js `gaol`): the whitewashed flagstones of the exercise yard break into
// lime dust and white chips under his key and boots; lit, the lighthouse's yellow. Timings and hitboxes are the old
// fight's (tests/bertil-reskin.cjs).
//
// Every wind-up is his own, and glows on what strikes (the key's bit, the cage hand or the raised boot: `tells`). The key
// hauled back low behind his right hip, his face turned to you over his left shoulder (the swing); one knee raised to
// his hip, both arms spread (the stomp); the cage hand drawn up over his left shoulder (the swipe); the key raised high
// on the right while the cage hand points at you (the lock-down); crouched and twisted to his left, the open hand held
// out wide and low (the collecting); the key cocked across his chest to the left (key and cage). Lit: both hands
// raised high and driven into the floor (the lamp lit); crouched on his haunches, the hand stretched back (the big
// catch); the key held straight out to his right, coiled left (the turnkey); stamping forward, boot over boot (lockstep).

// ---- his figure: built in Blender (tools/blender/giant.py, packed as js/baked/giant.js; pass 289's rework) ---------------
// A hunched prison giant: a ragged navy greatcoat, the shoulders a hump of coat and leather mantle risen above his head,
// the head sunk forward in a dented, rusted bucket helm with two eye slits and a child's smile painted across it, a tiny
// navy gaoler's cap perched on top. Pallid forearms locked in his own manacles, a brass padlock for a buckle, a ring of
// keys and an iron lantern at his hips, iron-shod boots, a shackle and chain on one ankle. His right fist round a giant
// rusted key (a spiked bow, a toothed bit like a jaw); on his left palm a rusted gibbet cage of thin prisoners in stripes.
// Lit (his second phase's `reveal`): his eye slits, the cap's badge and the lantern burn lamp-yellow.
{
  const flat = (tint, decay = 0) => ({ tex: 'abbeyLinen', tint, decay });
  const bonesOf = {
    head: ['helm', 'iron', 'dark', 'paint', 'navy', 'brass', 'lamp'], neck: ['skin'],
    chest: ['coat', 'fur', 'brass', 'iron'], spin: ['coat', 'apron', 'leather', 'brass', 'iron', 'dark', 'lamp', 'navy'],
    armL: ['coat'], armR: ['coat', 'iron'], elbowL: ['skin', 'iron', 'brass', 'stripeW', 'stripeB'], elbowR: ['skin', 'iron'],
    legL: ['navy'], legR: ['navy'], kneeL: ['leather', 'boots', 'iron'], kneeR: ['leather', 'boots', 'iron'],
    weapon: ['key', 'iron', 'brass'],
  };
  MODEL_DEFS.bigBertil = {
    extends: 'hollowBase', faction: 'hookRock', budget: 'boss', fit: 1, limbSides: 8, rim: 0.3,
    proportions: { shoulderX: 0.48, torsoW: 0.4, torsoD: 0.36, armR: 0.12, legR: 0.12, headR: 0.26, handR: 0.1, footLen: 0.4 },
    // hunched (pass 289): his chest bowed, the helm low and pushed at you; the cage held out on his open left palm (`holdArmL`);
    // the right forearm raised, the key standing up before his shoulder (the key poses unbend it: see below)
    posture: { chest: [0.16, 0, 0], neck: [0.1, 0, 0], head: [-0.12, 0, 0], armL: [-0.1, 0, 0.38], elbowL: [-1.1, 0, 0], elbowR: [-1.1, 0, 0] },
    holdArmL: true,
    stature: { legs: 1.5, arms: 1.1, shoulders: 1.22, waist: 0.92, head: 1.2, hem: 0.2, thighs: 1.15, neck: 0 },   // (pass 358) towering: long legs and long arms under the hump, the helm bigger (judges 289: 4/10, "short and round")
    materials: {
      skin: { tex: 'rotSkin', tint: 0x8a8068, decay: 0.3 }, dark: { glow: 0xff6a28 },   // his eye slits and the lantern's banked fire: embers you see from across the yard
      helm: { tex: 'rustedIron', tint: 0xb8743c, decay: 0.2, rim: 0.4 },   // the rusted bucket helm: a bold warm orange, not mud
      paint: flat(0xf6f2e0),                                               // the whitewash smile
      coat: { tex: 'ashSoot', tint: 0x3a4664, decay: 0.15, rim: 0.4 }, navy: { tex: 'ashSoot', tint: 0x1e2234, decay: 0.05 },   // a dark texture: in cel a tint sets hue only
      leather: { tex: 'crackedLeather', tint: 0x4a2010, decay: 0.2 }, boots: { tex: 'ashSoot', tint: 0x1a1412, decay: 0 },
      fur: { tex: 'margitFur', tint: 0x8a7458, decay: 0.15, rim: 0.4 }, apron: { tex: 'margitBurlap', tint: 0x9a7048, decay: 0.2 },   // (pass 358) mid tones against the dark coat
      brass: { tex: 'wornGilt', tint: 0xffc840, decay: 0.1, rim: 0.5 },
      key: { tex: 'rustedIron', tint: 0xa8642c, decay: 0.2, rim: 0.4 },     // his club: dark rusted iron, its bit the tell
      iron: { tex: 'ashSoot', tint: 0x2a2e36, decay: 0, rim: 0.4 },
      stripeW: flat(0xf4f2ea), stripeB: { tex: 'ashSoot', tint: 0x15151a, decay: 0 },
      lamp: { glow: 0xffd860 },   // his eye slits, the cap's badge and the lantern lit (his second phase's `reveal`)
    },
    body: { torso: null, pelvis: null, arms: null, legs: null, head: null, neck: null, hands: null, feet: null },
    bones: {},   // no loincloths (the base's loin bones)
    parts: Object.entries(bonesOf).flatMap(([bone, list]) => list.map(s => ({ use: 'baked', mesh: `giant:${bone}__${s}`, bone, slot: s, tile: 0.42,
      ...(bone === 'weapon' ? { weapon: true } : {}) }))),
    weapon: null,            // the key is part of the figure (the `weapon: true` piece above)
    weaponRest: 0.5,
    hidden: ['lamp'],        // the lit eyes, badge and lantern: shown by his second phase's `reveal`
    // Where a blow that is not the key's shows its wind-up glow (a hit's `tell`): the cage hand, and each boot.
    tells: { claw: { bone: 'elbowL', at: [0, -0.36, 0.3], size: 0.6 }, footL: { bone: 'kneeL', at: [0, -0.4, 0.08], size: 0.5 }, footR: { bone: 'kneeR', at: [0, -0.4, 0.08], size: 0.5 } },
    edgeTell: { slot: 'key', size: 0.32, along: 0.88 },   // the key's wind-ups glow on its bit, not over his hand and body
    softJoints: { chest: 0.4, neck: 0.12, armL: 0.2, armR: 0.2, elbowL: 0.14, elbowR: 0.14, legL: 0.2, legR: 0.2, kneeL: 0.12, kneeR: 0.12 },
    skirt: { from: 0.9, to: 0.42, take: 0.5, width: 0.2 },   // the tunic's hem and the shorts move over his thighs
    eyes: null,
    anim: {
      idle: { breathRate: 0.9, breath: 0.022, headDrift: 0.05, sway: 0.02, twitch: 0 }, walk: { twist: 0.1, roll: 0.07, headNod: 0.05, elbow: 0.15, drag: 0 },
      flinch: { head: 0.4, chest: 0.4, arms: 0.4 }, death: { buckle: 1.1, slump: 1 }, cloth: [],
    },
  };
}

// ---- key poses (js/data/attack-poses.js format; added to his rest: upright, the cage held out on his left palm) ------------
// The key is in the right fist (`weapon`: + tips it forward and down); the cage hand is the left arm. (pass 261) His rest
// bends the left elbow 0.85 more than the old figure's to hold the cage out; the keys where the cage hand reaches, rakes or
// scoops unbend it again (each such key's elbowL is the old one's plus 0.85; raised, about half), so the hand goes where the
// old long claw went.
{
  const heavy = { windup: 'inOutSine', active: 'inQuad', follow: 'outCubic', recovery: 'inOutCubic' };   // a weight that gathers, then falls
  const swing = { windup: 'inOutCubic', active: 'outCubic', follow: 'outQuad', recovery: 'inOutCubic' };
  // (pass 132, tools/body-check.cjs) Follow-throughs below carry the body on past the strike (followOn, js/data/pose-library.js).
  // In-between keys (pass 127, docs/bosses/system.md "Animation"; `via`, js/attack-anim.js). His weight leads the club and
  // the claw: the hips and chest turn or drop first, the arm and the club trail a beat, then whip through; on a blow into
  // the floor his bones keep sinking a moment. Every key is `rel`: an offset from the straight blend between his poses.
  const loadUp = [{ t: 0.45, rel: true, crouch: 0.06, lean: 0.06, chest: [0.12, 0, 0] },   // a dip before the rise
    { t: 0.9, rel: true, crouch: 0.03, lean: -0.08, chest: [-0.12, 0, 0], head: [-0.08, 0, 0] }];   // a last arch: the load
  const clubDown = [{ t: 0.25, rel: true, crouch: 0.06, lean: 0.2, chest: [0.18, 0, 0], head: [0.12, 0, 0], armR: [-0.5, 0, 0], elbowR: [-0.45, 0, 0], weapon: [-0.4, 0, 0] },
    { t: 0.6, rel: true, weapon: [0.1, 0, 0] }];
  const sinkOn = [{ t: 0.25, rel: true, crouch: 0.06, lean: 0.04, kneeL: [0.15, 0, 0], kneeR: [0.1, 0, 0], armR: [-0.08, 0, 0] }];

  // Club Sweep: the club hauled back low behind its right hip, its back half turned, the skull on you over its left
  // shoulder; swung flat across at your hips, and the weight carries it round to its left.
  const hauled = { crouch: 0.2, lean: 0.05, legL: [-0.4, 0, 0], legR: [0.4, 0, 0], spin: [0, -1.0, 0], chest: [-0.2, -0.35, 0], neck: [0, 0.45, 0], head: [0.1, 0.6, 0],
    armR: [0.55, 0, -0.75], elbowR: [-0.2, 0, 0], weapon: [0.9, 0, 0.6], armL: [-0.9, 0, 0.6], elbowL: [-0.5, 0, 0] };
  const swept = { crouch: 0.22, lean: 0.12, legL: [-0.5, 0, -0.08], legR: [0.35, 0, 0.1], spin: [0, 0.9, 0], chest: [0.0, 0.45, 0], neck: [0, -0.3, 0], head: [0, -0.4, 0],
    armR: [-1.45, 0, 0.95], elbowR: [0.05, 0, 0], weapon: [0.6, 0, -0.5], armL: [0.2, 0, 0.5], elbowL: [-0.3, 0, 0] };
  ATTACK_POSES.giantSweep = { ease: { ...swing, active: 'inOutSine' }, lag: { weapon: 0.1 },
    hits: [{ windup: hauled, strike: swept, follow: { ...swept, crouch: 0.26, spin: [0, 1.2, 0], armR: [-1.1, 0, 1.2], weapon: [0.8, 0, -0.6] }, via: {
      // (pass 127) he winds past the haul and settles into it; his hips turn first and the club trails behind his heel till
      // it whips across; the weight carries him on round
      windup: [{ t: 0.55, rel: true, crouch: 0.03, spin: [0, -0.12, 0] }, { t: 0.85, rel: true, crouch: 0.05, spin: [0, -0.2, 0], chest: [0, -0.1, 0], weapon: [0.1, 0, 0.15] }],
      active: [{ t: 0.4, rel: true, crouch: 0.05, spin: [0, 0.4, 0], chest: [0, 0.2, 0], head: [0, -0.2, 0], armR: [0.25, 0, -0.3], weapon: [0, 0, 0.35] },
               { t: 0.75, rel: true, spin: [0, 0.1, 0], weapon: [0, 0, 0.1] }],
      follow: [{ t: 0.3, rel: true, crouch: 0.05, spin: [0, 0.12, 0], head: [0, -0.1, 0] }],
    } }] };

  // Stomp: one knee raised to its hip, both arms spread for balance, the skull bowed to look down between its feet; the foot
  // comes down and the floor jumps.
  const footUp = { crouch: 0.0, lean: -0.1, legL: [-2.2, 0, 0.1], kneeL: [1.9, 0, 0], legR: [0.1, 0, -0.08], chest: [-0.2, 0, 0], neck: [0.1, 0, 0], head: [0.35, 0, 0],
    armR: [-0.6, 0, -1.1], elbowR: [-0.4, 0, 0], weapon: [0.3, 0, 0.2], armL: [-0.6, 0, 1.1], elbowL: [-0.4, 0, 0] };
  const stamped = { crouch: 0.16, lean: 0.06, legL: [-0.45, 0, 0], kneeL: [0.25, 0, 0], legR: [0.3, 0, 0], chest: [0.05, 0, 0], neck: [0.1, 0, 0], head: [0.2, 0, 0],
    armR: [-0.3, 0, -0.5], elbowR: [-0.2, 0, 0], weapon: [0.5, 0, 0], armL: [-0.3, 0, 0.5], elbowL: [-0.2, 0, 0] };
  ATTACK_POSES.giantStomp = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    hits: [{ windup: footUp, strike: stamped, follow: followOn(footUp, stamped, { crouch: 0.2 }) }] };

  // The Long Claw: the claw drawn up over its left shoulder, fingers spread, its body turned to its left; raked down and
  // across before it to its right knee.
  const clawUp = { crouch: 0.12, lean: -0.05, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.7, 0], chest: [-0.3, 0.35, 0], neck: [0, -0.3, 0], head: [0, -0.35, 0],
    armL: [-2.6, 0, 0.7], elbowL: [-0.05, 0, 0], armR: [-0.3, 0, -0.35], elbowR: [-0.3, 0, 0], weapon: [0.4, 0, 0] };
  const raked = { crouch: 0.26, lean: 0.25, legL: [-0.55, 0, 0], legR: [0.4, 0, 0], spin: [0, -0.6, 0], chest: [0.15, -0.35, 0], neck: [0, 0.3, 0], head: [0, 0.3, 0],
    armL: [-0.7, 0, -0.75], elbowL: [0.75, 0, 0], armR: [-0.2, 0, -0.5], elbowR: [-0.2, 0, 0], weapon: [0.5, 0, 0] };
  ATTACK_POSES.giantClaw = { ease: swing, lag: { armL: 0.04, elbowL: 0.08 },
    hits: [{ windup: clawUp, strike: raked, follow: { ...raked, crouch: 0.3, spin: [0, -0.8, 0], armL: [-0.4, 0, -0.9] }, via: {
      // (pass 127) the shoulder lifts before the hand; on the rake his chest turns and drops first, the long arm trailing
      // bent, then flung straight across
      windup: [{ t: 0.5, rel: true, crouch: 0.04, chest: [0.1, 0, 0], armL: [0.4, 0, 0], elbowL: [-0.3, 0, 0] }],
      active: [{ t: 0.35, rel: true, crouch: 0.04, spin: [0, -0.3, 0], chest: [0.12, -0.15, 0], armL: [-0.35, 0, 0.35], elbowL: [-0.4, 0, 0] }],
      follow: [{ t: 0.3, rel: true, crouch: 0.04, spin: [0, -0.1, 0], armL: [0, 0, -0.1] }],
    } }] };

  // Gaol Slam: the club raised high over its right shoulder, the claw stretched out at you to take its aim; held; brought
  // down into the floor ahead with all its weight behind it.
  const clubHigh = { crouch: 0.06, lean: -0.2, legL: [-0.4, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.35, 0], chest: [-0.45, -0.2, 0], neck: [0, 0, 0], head: [0.1, 0.15, 0],
    armR: [-2.9, 0, -0.35], elbowR: [-0.6, 0, 0], weapon: [-0.7, 0, 0], armL: [-1.5, 0, 0.1], elbowL: [0.4, 0, 0] };
  const slammed = { crouch: 0.34, lean: 0.35, legL: [-0.75, 0, 0], kneeL: [0.4, 0, 0], legR: [0.5, 0, 0], spin: [0, 0.2, 0], chest: [0.35, 0.1, 0], neck: [-0.1, 0, 0], head: [-0.1, 0, 0],
    armR: [-1.1, 0, 0.05], elbowR: [0, 0, 0], weapon: [0.75, 0, 0], armL: [-0.2, 0, 0.5], elbowL: [-0.3, 0, 0] };
  // (pass 127) the club lands with him: his hips drop and his knees give under it after the blow, instead of rising off it
  const slamLanded = { ...slammed, crouch: 0.44, lean: 0.4, kneeL: [0.7, 0, 0], kneeR: [0.35, 0, 0], chest: [0.42, 0.1, 0], armR: [-1.2, 0, 0.05] };
  ATTACK_POSES.giantSlam = { ease: heavy, lag: { weapon: 0.08 },
    hits: [{ windup: clubHigh, strike: slammed, follow: slamLanded, via: { windup: loadUp, active: clubDown, follow: sinkOn } }] };

  // The Taking: crouched and twisted to its left, the open claw held out wide and low at its left, the skull lowered at
  // you; the hand scoops forward low across the floor and closes; it straightens and lifts you up before its skull (where
  // the grip's `at` holds you), the jaw at you; then it flings you down.
  const reachBack = { crouch: 0.4, lean: 0.25, legL: [-0.3, 0, -0.1], kneeL: [0.4, 0, 0], legR: [0.55, 0, 0.1], kneeR: [0.4, 0, 0], spin: [0, 0.9, 0], chest: [0.05, 0.35, 0], neck: [0, -0.4, 0], head: [0.1, -0.5, 0],
    armL: [-0.35, 0, 1.0], elbowL: [0.5, 0, 0], armR: [-0.5, 0, -0.4], elbowR: [-0.5, 0, 0], weapon: [0.6, 0, 0] };
  const scooped = { crouch: 0.3, lean: 0.25, legL: [-0.75, 0, 0], kneeL: [0.5, 0, 0], legR: [0.45, 0, 0], kneeR: [0.3, 0, 0], spin: [0, -0.15, 0], chest: [0.05, -0.1, 0], neck: [-0.1, 0, 0], head: [0, 0, 0],
    armL: [-1.25, 0, -0.5], elbowL: [0.75, 0, 0], armR: [0.15, 0, -0.3], elbowR: [-0.3, 0, 0], weapon: [1.1, 0, 0] };
  const lifted = { crouch: 0.12, lean: -0.05, legL: [-0.3, 0, -0.08], legR: [0.25, 0, 0.08], spin: [0, 0.1, 0], chest: [-0.15, 0.05, 0], neck: [-0.15, 0, 0], head: [0.2, -0.1, 0],
    armL: [-1.05, 0, -0.55], elbowL: [0.95, 0, 0], armR: [0.1, 0, -0.25], elbowR: [-0.3, 0, 0], weapon: [1.2, 0, 0] };
  // (pass 132) the scoop carries on across to its right a beat before it straightens and lifts you
  const scoopOn = [{ t: 0.2, rel: true, crouch: 0.04, spin: [0, -0.25, 0], chest: [0.08, -0.12, 0] }];
  ATTACK_POSES.giantTaking = { ease: { windup: 'inOutSine', active: 'outCubic', follow: 'outExpo', recovery: 'inOutCubic' }, lag: { armL: 0.04, elbowL: 0.06 },
    hits: [{ windup: reachBack, strike: scooped, follow: lifted, via: { follow: scoopOn } }] };

  // Claw and Taking (pass 125, the moveset audit: its gaol phase had one string): the Long Claw, and where the rake ends,
  // low at its right knee, the hand stays open and comes straight back along the floor for you. Parry the rake, then roll:
  // a second parry is a hand closing on you.
  const clawLow = { ...reachBack, spin: [0, -0.55, 0], chest: [0.15, -0.3, 0], neck: [0, 0.3, 0], head: [0.1, 0.35, 0], armL: [-0.55, 0, -0.85], elbowL: [0.6, 0, 0] };
  ATTACK_POSES.giantClawTaking = { ease: swing, lag: { armL: 0.04, elbowL: 0.08 },
    hits: [{ ...ATTACK_POSES.giantClaw.hits[0], follow: followOn(clawUp, raked, { crouch: 0.32, armL: [-0.5, 0, -0.85] }) },
      { windup: clawLow, strike: scooped, follow: lifted }] };   // coming from its right, the lift itself carries on

  // Club and Claw: the club cocked across its chest to its left; a backhand out to its right (parry it); the claw raked
  // across from its left (parry it); then the club high over its right shoulder and down (roll it).
  const cocked = { crouch: 0.15, lean: 0.0, legL: [-0.35, 0, 0], legR: [0.35, 0, 0], spin: [0, 0.8, 0], chest: [-0.2, 0.4, 0], neck: [0, -0.35, 0], head: [0, -0.4, 0],
    armR: [-1.3, 0, 1.15], elbowR: [-1.0, 0, 0], weapon: [0.2, 0, 0.8], armL: [-0.5, 0, 0.5], elbowL: [-0.5, 0, 0] };
  const backhanded = { crouch: 0.22, lean: 0.12, legL: [-0.45, 0, 0], legR: [0.35, 0, 0], spin: [0, -0.8, 0], chest: [0.05, -0.45, 0], neck: [0, 0.35, 0], head: [0, 0.4, 0],
    armR: [-1.4, 0, -0.9], elbowR: [0, 0, 0], weapon: [1.3, 0, 0.3], armL: [-0.6, 0, 0.6], elbowL: [-0.5, 0, 0] };
  ATTACK_POSES.giantClubClaw = { ease: swing, lag: { weapon: 0.08, armL: 0.03 },
    hits: [{ windup: cocked, strike: backhanded, follow: followOn(cocked, backhanded) },
      { windup: { ...clawUp, spin: [0, 0.2, 0] }, strike: raked, follow: followOn({ ...clawUp, spin: [0, 0.2, 0] }, raked) },
      { windup: clubHigh, strike: slammed, follow: slamLanded, via: { windup: loadUp, active: clubDown, follow: sinkOn } }] };

  // Through the Keyhole (pass 289): his own thrust. He turns his right side away, the key drawn back low at his hip and
  // aimed at you down its shaft, his helm low over it; he holds it, creeping on, then drives it straight through you
  // and turns it, as in a lock.
  const keyDrawn = { crouch: 0.3, lean: 0.15, legL: [-0.55, 0, 0], kneeL: [0.35, 0, 0], legR: [0.45, 0, 0], spin: [0, -0.75, 0], chest: [0.1, -0.3, 0], neck: [0, 0.4, 0], head: [0.05, 0.45, 0],
    armR: [0.55, 0, -0.35], elbowR: [-1.3, 0, 0], weapon: [1.0, 0, 0], armL: [-0.7, 0, 0.5], elbowL: [-0.3, 0, 0] };
  const thrust = { crouch: 0.32, lean: 0.4, legL: [-0.8, 0, 0], kneeL: [0.45, 0, 0], legR: [0.55, 0, 0], spin: [0, 0.35, 0], chest: [0.25, 0.2, 0], neck: [0, -0.15, 0], head: [-0.1, -0.2, 0],
    armR: [-1.45, 0, 0.1], elbowR: [0.3, 0, 0], weapon: [0.15, 0, 0], armL: [0.3, 0, 0.6], elbowL: [-0.3, 0, 0] };
  const turned = { ...thrust, crouch: 0.36, spin: [0, 0.45, 0], armR: [-1.4, 0.6, 0.15], weapon: [0.15, 0, 0.5] };   // the key turned in the lock
  ATTACK_POSES.giantKeyhole = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' }, lag: { weapon: 0.05 },
    hits: [{ windup: keyDrawn, strike: thrust, follow: turned, via: {
      windup: [{ t: 0.5, rel: true, crouch: 0.05, spin: [0, -0.15, 0], head: [0.1, 0, 0] }],
      active: [{ t: 0.4, rel: true, lean: 0.06, spin: [0, 0.15, 0], chest: [0.08, 0.1, 0] }],
    } }] };

  // ---- gathered (second phase) ----
  // The Gathering (the phase opener): both hands raised high over its skull; driven down into the floor before it, and the
  // pit's dead come up round it.
  const handsHigh = { crouch: 0.05, lean: -0.3, legL: [-0.3, 0, -0.15], legR: [0.25, 0, 0.15], chest: [-0.6, 0, 0], neck: [-0.2, 0, 0], head: [-0.1, 0, 0],
    armR: [-2.9, 0, -0.3], elbowR: [-0.3, 0, 0], weapon: [-0.4, 0, 0], armL: [-2.9, 0, 0.3], elbowL: [0.3, 0, 0] };
  const driven = { crouch: 0.55, lean: 0.55, legL: [-0.7, 0, -0.15], kneeL: [0.7, 0, 0], legR: [0.5, 0, 0.15], kneeR: [0.6, 0, 0], chest: [0.45, 0, 0], neck: [-0.2, 0, 0], head: [-0.15, 0, 0],
    armR: [-1.0, 0, -0.2], elbowR: [0, 0, 0], weapon: [-0.3, 0, 0], armL: [-0.75, 0, 0.2], elbowL: [0.6, 0, 0] };
  ATTACK_POSES.giantGathering = { ease: heavy, lag: { weapon: 0.08 },
    hits: [{ windup: handsHigh, strike: driven, follow: followOn(handsHigh, driven, { crouch: 0.6 }) }] };

  // The Reaching Hand: crouched on its haunches, the claw stretched back behind it; it leaps and comes down hand first on
  // you, closes it, and lifts you up as in the taking.
  const haunches = { crouch: 0.6, lean: 0.4, legL: [-0.9, 0, 0], kneeL: [0.9, 0, 0], legR: [0.5, 0, 0], kneeR: [0.8, 0, 0], spin: [0, 0.4, 0], chest: [0.25, 0.2, 0], neck: [-0.35, 0, 0], head: [-0.2, -0.2, 0],
    armL: [0.9, 0, 0.35], elbowL: [0.75, 0, 0], armR: [0.3, 0, -0.4], elbowR: [-0.3, 0, 0], weapon: [-0.6, 0, 0] };
  // landing: the claw driven straight down at you from the leap, fingers splayed on the floor, the club flung back for balance
  const handDown = { crouch: 0.38, lean: 0.45, legL: [-0.85, 0, -0.1], kneeL: [0.7, 0, 0], legR: [0.6, 0, 0.1], kneeR: [0.5, 0, 0], spin: [0, 0.25, 0], chest: [0.15, 0.15, 0], neck: [-0.25, 0, 0], head: [-0.1, -0.15, 0],
    armL: [-1.15, 0, 0.05], elbowL: [0.85, 0, 0], armR: [0.6, 0, -0.7], elbowR: [-0.2, 0, 0], weapon: [-0.5, 0, 0] };
  ATTACK_POSES.giantReach = { ease: { windup: 'inOutSine', active: 'outCubic', follow: 'outExpo', recovery: 'inOutCubic' }, lag: { armL: 0.04 },
    hits: [{ windup: haunches, strike: handDown, follow: lifted }] };

  // The Bonewheel: the club held straight out to its right, its body coiled to its left; whirled round twice.
  const coiled = { crouch: 0.25, spin: [0, -1.2, 0], chest: [-0.15, -0.35, 0], neck: [0, 0.5, 0], head: [0, 0.6, 0], armR: [-1.4, 0, -1.2], elbowR: [0, 0, 0], weapon: [0.9, 0, 0],
    armL: [-0.6, 0, 0.9], elbowL: [-0.3, 0, 0] };
  const whirled = { crouch: 0.28, lean: 0.1, spin: [0, 2.5, 0], chest: [-0.1, 0.3, 0], neck: [0, -0.2, 0], head: [0, -0.2, 0], armR: [-1.45, 0, -1.25], elbowR: [0, 0, 0], weapon: [0.9, 0, 0],
    armL: [-0.6, 0, 0.95], elbowL: [-0.3, 0, 0] };
  const whirled2 = { ...whirled, crouch: 0.36, spin: [0, 5.6, 0] };   // (pass 132) the second turn sinks lower, its weight in it
  const whirledOn = followOn(coiled, whirled);   // the second turn winds up from where the first carried on to, never back
  ATTACK_POSES.giantWheel = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutSine' }, lag: { weapon: 0.04, armR: 0.03 },
    hits: [{ windup: coiled, strike: whirled, follow: whirledOn }, { windup: whirledOn, strike: whirled2, follow: { ...whirled2, spin: [0, 6.1, 0] } }] };

  // Pit Stomps: a march, not a stomp. It hunches toward you with its skull up and its club dragged behind, and walks you
  // down right, left, right; the third stamp with both arms flung down. Stomp alone stands tall on its left foot.
  const marchR = { crouch: 0.12, lean: 0.35, legL: [0.2, 0, -0.08], kneeL: [0.15, 0, 0], legR: [-1.7, 0, -0.1], kneeR: [1.7, 0, 0], chest: [0.1, 0, 0], neck: [-0.2, 0, 0],
    head: [-0.35, 0, 0], armR: [0.25, 0, -0.35], elbowR: [-0.1, 0, 0], weapon: [-0.3, 0, 0.1], armL: [-0.5, 0, 0.9], elbowL: [-0.5, 0, 0] };
  const marchedR = { ...marchR, crouch: 0.2, lean: 0.4, legL: [0.35, 0, 0], kneeL: [0.2, 0, 0], legR: [-0.5, 0, 0], kneeR: [0.3, 0, 0], head: [-0.15, 0, 0] };
  const marchL = { ...marchR, legR: [0.2, 0, 0.08], kneeR: [0.15, 0, 0], legL: [-1.7, 0, 0.1], kneeL: [1.7, 0, 0] };
  const marchedL = { ...marchedR, legR: [0.35, 0, 0], kneeR: [0.2, 0, 0], legL: [-0.5, 0, 0], kneeL: [0.3, 0, 0] };
  // (pass 132) the third stamp rears back with the arms, then its whole back comes down with them
  const stampUp = { ...marchR, lean: 0.05, chest: [-0.2, 0, 0], armR: [-2.4, 0, -0.6], armL: [-2.4, 0, 0.6], weapon: [0.3, 0, 0.2], head: [-0.2, 0, 0] };
  const stampDown = { ...marchedR, crouch: 0.32, lean: 0.4, chest: [0.45, 0, 0], armR: [-0.4, 0, -0.3], armL: [-0.4, 0, 0.3], weapon: [-0.5, 0, 0] };
  ATTACK_POSES.giantPitStomps = { ease: { windup: 'inOutSine', active: 'outExpo', follow: 'outQuad', recovery: 'inOutCubic' },
    hits: [{ windup: marchR, strike: marchedR, follow: marchedR }, { windup: marchL, strike: marchedL, follow: marchedL },
      { windup: stampUp, strike: stampDown, follow: followOn(stampUp, stampDown, { crouch: 0.36 }) }] };
}

// (pass 261, tools/weapon-probe.cjs) The key's bit stays on or above the yard where it lands: in the lamp-lit blow, the
// catch, the lockstep and the lock-down it sat 0.7 to 2.9 m under the floor, so `driven`, `haunches`, `handDown`, `marchR`,
// `stampDown` and `slammed` tip the key less.
// (pass 261) His rest raises the right forearm 0.8 more than the old figure's (the key stands up before his shoulder, the
// card's); every key pose of his unbends it by as much, so each blow's arm and key are where the old club's were.
{
  const seen = new Set();
  for (const [id, A] of Object.entries(ATTACK_POSES)) if (/^giant[A-Z]/.test(id)) for (const hit of A.hits) for (const k of ['windup', 'strike', 'follow']) {
    const P = hit[k]; if (!P || seen.has(P)) continue; seen.add(P);
    const e = P.elbowR || [0, 0, 0]; P.elbowR = [e[0] + 0.8, e[1], e[2]];
  }
}

// ---- the boss -----------------------------------------------------------------------------------------------------------
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const BURST = r => ({ w: 2 * r, h: 2.4, d: 2 * r, fwd: 0, y: 1.2, round: true });   // a disc round him (pass 93)
  const SWEEP = { w: 7.0, h: 2.2, d: 4.6, fwd: 2.4, y: 1.3 };
  const STOMP = { w: 5.6, h: 0.8, d: 5.6, fwd: 0.6, y: 0.4, round: true };   // low: a jump clears it; a disc (pass 93)
  const CLAW = { w: 4.2, h: 2.2, d: 4.0, fwd: 2.4, y: 1.1 };
  const SLAM = { w: 2.6, h: 3.0, d: 4.4, fwd: 2.8, y: 1.0 };
  const SCOOP = { w: 3.0, h: 1.8, d: 3.0, fwd: 2.3, y: 0.9 };
  const WHEEL = { w: 8.4, h: 2.0, d: 8.4, fwd: 0, y: 1.2 };
  const BACKHAND = { w: 5.0, h: 2.0, d: 3.6, fwd: 2.0, y: 1.2 };
  // (pass 127, boss judge round 9: "the world does not react when it lands") wider cracks and more stone and dust
  const SHATTER = { ring: 3.6, crack: 2.6, dust: 24, shake: 0.18 };   // a blow into the floor
  // The grip: carried from where you stood up before his face (pass 261: 3.2 m up, his 5 m, on his cage hand's side; it was 2.8 m, the old skull's) over `lift` s, squeezed `dps` a second for at most `time`
  // s; a strike, roll or parry pressed wins back `escape` s; thrown `throw` m/s when it lets go (Player.seize).
  const GRIP = { at: [0.9, 2.9, 1.75], lift: 0.5, time: 2.4, dps: 11, escape: 0.22, throw: 12 };

  // ---- the gaoler --------------------------------------------------------------------------------------------------------
  // Club Sweep: hauled back low behind its right hip; flat across at your hips. Parry it.
  const sweep = { id: 'sweep', signal: 'blue', name: 'Key Swing', anim: 'sweep', pose: 'giantSweep', tracking: { rate: 1.6, commit: 0.6 }, markers: glint(0),
    hits: [{ startup: 1.45, active: 0.14, follow: 0.42 }], recovery: 1.3, damage: 32, heavy: true, poise: 70, knock: 10, lunge: 0.6, range: 3.6, box: SWEEP };
  // Stomp: a foot raised high over you; down. Its answer to standing under it. Roll it, or jump it.
  const stomp = { id: 'stomp', signal: 'red', name: 'Bootstomp', anim: 'stomp', pose: 'giantStomp', tracking: { rate: 1.2, commit: 0.5 }, rollOnly: true, chance: 0.5,
    hits: [{ startup: 1.25, active: 0.12, follow: 0.38, tell: 'footL', hold: { at: 0.55, time: [0.3, 0.8], chance: 0.5 }, impact: { ring: 2.8, crack: 1.2, dust: 12, shake: 0.12 } }], recovery: 1.05,
    damage: 24, heavy: true, poise: 60, knock: 8, lunge: 0, range: 2.6, box: STOMP };
  // The Long Claw: drawn up over its left shoulder; raked down across before it. Parry it.
  const claw = { id: 'giantClaw', signal: 'blue', name: 'Cage Swipe', anim: 'sweep', pose: 'giantClaw', tracking: { rate: 2.0, commit: 0.65 }, markers: glint(0), chance: 0.6,
    hits: [{ startup: 1.15, active: 0.14, follow: 0.35, tell: 'claw' }], recovery: 1.1, damage: 28, poise: 55, knock: 7, lunge: 1.2, range: 4.2, box: CLAW };
  // Gaol Slam: the club high on its right, the claw aimed at you; held; down into the floor. Roll it.
  const slam = { id: 'giantSlam', signal: 'red', name: 'Lock Down', anim: 'chop', pose: 'giantSlam', tracking: { rate: 1.8, commit: 0.5 }, rollOnly: true, chance: 0.45,
    hits: [{ startup: 1.5, active: 0.13, follow: 0.5, hold: { at: 0.6, time: [0.3, 0.9], chance: 0.55 }, impact: SHATTER }], recovery: 1.45,
    damage: 46, heavy: true, poise: 90, knock: 9, lunge: 1.0, range: 3.8, box: SLAM };
  // The Taking: crouched, the open hand held out wide and low; it scoops you off the floor and holds you up before
  // its skull. Roll it; caught, struggle.
  const taking = { id: 'giantTaking', signal: 'red', name: 'Into the Collection', anim: 'thrust', pose: 'giantTaking', tracking: { rate: 1.8, commit: 0.6 }, rollOnly: true, noParry: true, chance: 0.45,
    hits: [{ startup: 1.35, active: 0.16, follow: 2.4, tell: 'claw', seize: GRIP }], recovery: 1.1,
    damage: 8, poise: 40, knock: 0, lunge: 1.6, range: 3.6, box: SCOOP };
  // Club and Claw: the club cocked across to its left; a backhand (parry it), the claw (parry it), then the club high and
  // down (roll it).
  const clubClaw = { id: 'giantClubClaw', signal: 'blue', name: 'Key and Cage', anim: 'sweep', pose: 'giantClubClaw', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0, 1), chance: 0.5,
    hits: [{ startup: 1.05, active: 0.13, follow: 0.2, box: BACKHAND }, { startup: 0.85, active: 0.13, follow: 0.2, tell: 'claw', box: CLAW },
           { startup: 1.0, active: 0.13, follow: 0.45, noParry: true, damage: 42, hold: { at: 0.6, time: [0.2, 0.6], chance: 0.4 }, box: SLAM, impact: SHATTER }],
    recovery: 1.4, damage: 24, poise: 50, knock: 6, lunge: 1.0, range: 3.6, box: BACKHAND };
  // Claw and Taking (pass 125): the rake (parry it), then the open hand back along the floor (roll it; caught, struggle).
  const clawTaking = { id: 'giantClawTaking', signal: 'blue', name: 'Swipe and Collect', anim: 'sweep', pose: 'giantClawTaking', tracking: { rate: 2.0, commit: 0.65 }, markers: glint(0), chance: 0.45,
    hits: [{ startup: 1.15, active: 0.14, follow: 0.2, tell: 'claw', box: CLAW },
           { startup: 0.85, active: 0.16, follow: 2.4, tell: 'claw', noParry: true, damage: 8, box: SCOOP, seize: GRIP }],
    recovery: 1.1, damage: 28, poise: 55, knock: 7, lunge: 1.2, range: 4.0, box: CLAW };
  // Drinking where it can see you: the taking, sooner.
  const takingPunish = { ...JSON.parse(JSON.stringify(taking)), id: 'giantTakingPunish', signal: 'red', when: 'healing', chance: 3,
    hits: [{ startup: 1.0, active: 0.16, follow: 2.4, tell: 'claw', seize: GRIP }], tracking: { rate: 2.4, commit: 0.7 }, range: 4.5 };

  // Through the Keyhole (pass 289): the key drawn back low and aimed at you; held, creeping on; driven straight through.
  // Parry it, or roll through it late: the delay punishes an early roll.
  const keyhole = { id: 'giantKeyhole', signal: 'blue', name: 'Through the Keyhole', anim: 'thrust', pose: 'giantKeyhole', tracking: { rate: 1.6, commit: 0.75 }, markers: glint(0), chance: 0.5,
    hits: [{ startup: 1.55, active: 0.14, follow: 0.5, hold: { at: 0.7, time: [0.35, 0.9], chance: 0.6, creep: 0.3 } }], recovery: 1.4,
    damage: 34, heavy: true, poise: 70, knock: 9, lunge: 2.2, range: 5.0, box: { w: 1.8, h: 2.0, d: 5.4, fwd: 3.0, y: 1.4 } };

  // ---- lit: the lamp on his cap, the lighthouse's -------------------------------------------------------------------------------
  // The Gathering (the phase opener): both hands high, then driven into the floor; the dead come up all round it (roll it,
  // or be out of reach). It cannot be hurt through it (as every boss's change).
  const gathering = { id: 'giantGathering', signal: 'red', name: 'Lamp Lit', anim: 'stomp', pose: 'giantGathering', noParry: true, rollOnly: true, invulnerable: true, tracking: { rate: 1.0, commit: 0.5 }, chance: 0.1,
    hits: [{ startup: 1.6, active: 0.2, follow: 0.8, box: BURST(4.4), impact: { ring: 5.4, crack: 2.4, dust: 22, shake: 0.2 } }], recovery: 1.6,
    damage: 26, poise: 50, knock: 14, lunge: 0, range: 3.0, box: BURST(4.4) };   // range: chosen only close in (it is mostly its opener)
  // The Reaching Hand: crouched on its haunches, the claw stretched back; a leap, and the hand comes down on you. Roll it;
  // caught, struggle.
  const reach = { id: 'giantReach', signal: 'red', name: 'The Big Catch', anim: 'overhead', pose: 'giantReach', tracking: { rate: 2.2, commit: 0.45 }, rollOnly: true, noParry: true, minRange: 4.5, chance: 0.5,
    hits: [{ startup: 1.3, active: 0.18, follow: 2.4, tell: 'claw', leap: { from: 0.5, max: 11, short: 1.6 }, seize: GRIP, impact: { ring: 2.6, crack: 0.8, dust: 12, shake: 0.1 } }], recovery: 1.1,
    damage: 10, poise: 50, knock: 0, lunge: 0, range: 11, box: SCOOP };
  // The Bonewheel: the club straight out to its right, coiled to its left; whirled round twice. Parry the first turn (it
  // breaks the wheel, as a counter breaks any string); the second only rolls. (Pass 125, the moveset audit: unparryable
  // moves were 4 of his 10, over the system's quarter; the wheel's first turn is the club's, so it takes a parry.)
  const wheel = { id: 'giantWheel', signal: 'blue', name: 'Turnkey', anim: 'sweep', pose: 'giantWheel', tracking: { rate: 1.6, commit: 0.4 }, markers: glint(0), chance: 0.4,
    hits: [{ startup: 1.35, active: 0.2, follow: 0.12 }, { startup: 0.12, active: 0.2, follow: 0.55, noParry: true }], recovery: 1.5,
    damage: 26, heavy: true, poise: 60, knock: 10, lunge: 0.8, range: 3.8, box: WHEEL };
  // Pit Stomps: right, left, right toward you, hunched and marching, the third the hardest. Roll them, or jump them.
  const pitStomps = { id: 'giantPitStomps', signal: 'red', name: 'Lockstep', anim: 'stomp', pose: 'giantPitStomps', tracking: { rate: 2.0, commit: 0.7 }, rollOnly: true, chance: 0.4,
    hits: [{ startup: 1.0, active: 0.12, follow: 0.12, tell: 'footR', impact: { ring: 2.4, crack: 0.8, dust: 8, shake: 0.08 } },
           { startup: 0.66, active: 0.12, follow: 0.12, tell: 'footL', impact: { ring: 2.4, crack: 0.8, dust: 8, shake: 0.08 } },
           { startup: 0.85, active: 0.12, follow: 0.45, tell: 'footR', damage: 30, box: { ...STOMP, w: 7.0, d: 7.0 }, impact: { ring: 3.6, crack: 1.6, dust: 16, shake: 0.14 } }],
    recovery: 1.3, damage: 20, poise: 50, knock: 7, lunge: 1.4, range: 3.0, box: STOMP };

  const GIANT = {
    id: 'giant', model: 'bigBertil', name: 'Big Bertil, the Gaoler',
    frameTop: 1.15,   // (pass 381) its drawn figure's top over its height: the lock camera keeps it under the boss bar (CONFIG.lock.top)
    description: "The navy's gaoler on Hook Rock, a hunched giant in a rusted helm with a child's smile painted on it, proud of every prisoner in the cage on his hand. His open hand collects the living: roll away from it, and if it closes on you, strike or roll again and again to wriggle free. His key swing and cage swipe can be parried, his lock-down and stomp only rolled. At half his strength he lights the lighthouse lamp and comes for the ones who got away.",
    scale: 2.3, bulk: 1, radius: 0.95, bodyRadius: 1.4, color: 0xb9b3a0, weapon: 'club', idle: 'sway',
    visual: { skin: 0xcfc8b2, bareArms: true, roughness: 0.75, rim: 0.8 },   // bone
    hp: 1920, poise: 220, speed: 1.4, turnRate: 2.2, trackRate: 0.8, approach: 0.5, kite: 0.1,
    cooldown: [1.39, 2.62], flinchTime: 0, staggerTime: 1.5, parriedTime: 2.0,
    defaultPhases: ['gaol', 'gathered'],
    phases: {
      gaol: { hp: 1920, attacks: ['sweep', 'stomp', 'giantClaw', 'giantSlam', 'giantTaking', 'giantClubClaw', 'giantClawTaking', 'giantKeyhole', 'giantTakingPunish'] },
      // At half his strength he drives both hands into the floor and the badge on his cap lights as the lighthouse's lamp.
      gathered: { at: 0.5, name: 'Big Bertil, Lamp Lit', opener: 'giantGathering', reveal: ['lamp'],
        revealBurst: { color: 0xffd860, count: 44, speed: 6 },
        cooldown: [1.15, 2.2], approach: 0.7, speed: 1.7, trackRate: 1.1,
        attacks: ['giantGathering', 'sweep', 'stomp', 'giantClaw', 'giantSlam', 'giantTaking', 'giantClubClaw', 'giantClawTaking', 'giantReach', 'giantWheel', 'giantPitStomps', 'giantKeyhole', 'giantTakingPunish'] },
    },
    attacks: [sweep, stomp, claw, slam, taking, clubClaw, clawTaking, keyhole, takingPunish, gathering, reach, wheel, pitStomps],
  };
  ENEMY_DEFS.push(GIANT); ENEMY_BY_ID[GIANT.id] = GIANT;
}

