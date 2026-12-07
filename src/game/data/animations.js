// Moved from js/data/animations.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// Secondary animation data (read by js/animator.js). Bone rotations are [x, y, z] radians ADDED on top of the base
// pose, so every existing attack timing and animation is untouched; this only adds body weight and follow-through.
// Positive x tips a bone forward. Y and Z components flip on alternate strikes of a combo (like the base swing).
//   windup  the extra pose reached at the end of the wind-up (coil), strike  the extra pose reached by the end of
//   the swing. Recovery eases back to nothing. Bones: chest, neck, head, elbowL, elbowR, armL, armR.
const ANIM_SECONDARY = {
  sweep:    { windup: { chest: [-0.2, -0.45, 0.08], neck: [-0.08, 0.2, 0], head: [0, 0.25, 0], elbowR: [-0.45, 0, 0] },
              strike: { chest: [0.28, 0.5, -0.1], neck: [0.12, -0.25, 0], head: [0.05, -0.3, 0], elbowR: [0.45, 0, 0] } },
  overhead: { windup: { chest: [-0.55, 0, 0], neck: [-0.35, 0, 0], head: [-0.2, 0, 0], elbowR: [-0.4, 0, 0], elbowL: [-0.3, 0, 0] },
              strike: { chest: [0.5, 0, 0], neck: [0.3, 0, 0], head: [0.2, 0, 0], elbowR: [0.55, 0, 0], elbowL: [0.2, 0, 0] } },
  chop:     { windup: { chest: [-0.6, 0, 0], neck: [-0.4, 0, 0], head: [-0.2, 0, 0], elbowR: [-0.3, 0, 0], elbowL: [-0.3, 0, 0] },
              strike: { chest: [0.55, 0, 0], neck: [0.35, 0, 0], head: [0.2, 0, 0], elbowR: [0.5, 0, 0], elbowL: [0.5, 0, 0] } },
  stab:     { windup: { chest: [-0.12, -0.4, 0], neck: [0, 0.2, 0], head: [0, 0.2, 0], elbowR: [-0.95, 0, 0] },
              strike: { chest: [0.32, 0.35, 0], neck: [0.15, -0.15, 0], head: [0.1, -0.2, 0], elbowR: [0.9, 0, 0] } },
  thrust:   { windup: { chest: [-0.15, -0.5, 0], neck: [0, 0.25, 0], head: [0, 0.25, 0], elbowR: [-0.9, 0, 0], elbowL: [-0.4, 0, 0] },
              strike: { chest: [0.4, 0.4, 0], neck: [0.2, -0.2, 0], head: [0.1, -0.25, 0], elbowR: [0.85, 0, 0], elbowL: [0.3, 0, 0] } },
  bash:     { windup: { chest: [-0.1, 0.35, 0], head: [0, -0.2, 0], elbowL: [-0.7, 0, 0] },
              strike: { chest: [0.3, -0.4, 0], neck: [0.12, 0, 0], head: [0.05, 0.2, 0], elbowL: [0.6, 0, 0] } },
  spin:     { windup: { chest: [0, -0.5, 0], neck: [0, 0.3, 0], head: [0, 0.3, 0] },
              strike: { chest: [0.1, 0.4, 0], neck: [0, -0.2, 0] } },
  draw:     { windup: { chest: [0, 0.25, 0], head: [0, -0.2, 0], elbowL: [-0.8, 0, 0] },
              strike: { chest: [0, 0.2, 0], head: [0, -0.2, 0], elbowL: [0.4, 0, 0] } },
  shove:    { windup: { chest: [-0.3, 0, 0], neck: [-0.15, 0, 0], elbowR: [-0.5, 0, 0], elbowL: [-0.5, 0, 0] },
              strike: { chest: [0.45, 0, 0], neck: [0.2, 0, 0], elbowR: [0.5, 0, 0], elbowL: [0.5, 0, 0] } },
  kick:     { windup: { chest: [-0.2, 0, 0], head: [-0.1, 0, 0] },
              strike: { chest: [-0.1, 0, 0], head: [0.1, 0, 0] } },
  stomp:    { windup: { chest: [-0.35, 0, 0], neck: [-0.2, 0, 0], elbowR: [-0.4, 0, 0], elbowL: [-0.4, 0, 0] },
              strike: { chest: [0.5, 0, 0], neck: [0.25, 0, 0], elbowR: [0.4, 0, 0], elbowL: [0.4, 0, 0] } },
  default:  { windup: { chest: [-0.15, 0, 0], neck: [-0.05, 0, 0] }, strike: { chest: [0.2, 0, 0], neck: [0.1, 0, 0] } },
};
// (pass 428) the combo's own figures (js/data/attack-poses.js): each keys its own free arm and blade line, so the offHand
// guard and the blade's push out (ANIM_SETTINGS.offHand) leave them alone; (pass 438) so do the kick, leap, slide and
// leaping spin, whose endings key their own free arm.
const COMBO_POSES = ['playerStun', 'playerKick', 'playerLeap', 'playerSlide', 'playerLeapSpin', 'comboDiagonal', 'comboBackhand', 'comboOverhead', 'comboThrust', 'comboSpin', 'comboSpin2', 'comboLeapSmash'];
const ANIM_SETTINGS = {
  maxClothDt: 0.04,        // longest physics step of the cloth springs (s)
  clothClamp: 1.1,         // furthest a cloth strip may swing (rad), a chain of strips all told (pass 92)
  clothSpeed: 5,           // m/s past which moving faster swings the cloth no further (a dash streams it, not stands it on end)
  clothTwist: 0.6,         // how much the body's own twisting (attack coil and unwind) swings the cloth, like turning
  clothBend: 0.05,         // how much bending forward or back flicks the cloth
  // Enemies turning to track: the hips and then the chest lag behind the feet by this much per rad/s of turn (max rad).
  turnLag: { spin: 0.06, chest: 0.09, max: 0.45 },
  // Walking with weight (Rig.weightLean): rad of lean per m/s2 of acceleration, per m/s of speed, per (rad/s x m/s) of
  // turning; at most `max` rad, eased in at `rate`/s.
  weight: { accel: 0.006, speed: 0.012, turn: 0.012, max: 0.14, rate: 8 },
  // The player's moves blend (Rig.settle, pass 91, PLAN.md item 3c): when one move gives way to another (run into dash,
  // dash into an attack, a cancel, the guard), the body leaves the old pose over `time` s instead of snapping, on an
  // ease-out, so the new move still shows on the very next frame. `into`: a quicker blend into these states.
  settle: { time: 0.12, into: { idle: 0.18, walk: 0.08, roll: 0.1, attack: 0.1, block: 0.08, hurt: 0.05, stagger: 0.05, execute: 0.08 } },
  // The player's attacks snap into their wind-up and hold it (an anime key pose), whatever easing the pose's own data
  // gives an enemy that borrows it: a press shows at once. Names in EASE (js/attack-anim.js), by phase. Pass 312: `coil`
  // reaches the wind-up pose by half the wind-up and holds it, the readable beat before the strike.
  playerEase: { windup: 'coil' },
  // The deflect (pass 91): a press snaps the blade across the body in `rise` s, holds it `hold` s and lets it go over
  // `fall` s; a blow turned aside knocks the blade back (`clang`: rise, hold, fall). Bone targets per key pose.
  // Pass 92 (the blind judge: "only the sword arm moves"): the whole body takes it. The press braces, hips dropped
  // `drop` m in a split stance; a blow turned aside rocks the body back and off the line at the feet (`tip`), turns and
  // rolls the torso with the hit and steps the whole body `step` [side, back] m off its line, the off-hand braced by the
  // hilt (a fresh judge: a flared free arm read as a T-pose), then it settles. Holds are short (round 2: "frozen crouch").
  // Pass 94 (a fresh judge: "the blade sits straight up"): every guard pose holds the blade across the body, hilt in
  // front of the chest a little to the sword side, tip up toward the off side, the off-hand on the grip. Arm and blade
  // angles were solved on the wanderer's model for a hilt point and blade direction, then checked in frames.
  deflect: {
    rise: 0.045, hold: 0.07, fall: 0.16, drop: 0.15,
    // (pass 363, Aleix: "Remove the shield from the player, refine its animations") a two-handed guard, the free hand's
    // palm under the blade's spine (`offHand.guard`, reached by js/player-pose.js offHandReach). (pass 378, the blind
    // judge: "covering his head with his arms", the blade hidden behind his hat) an angled cross-guard held out in front
    // of him: the hilt before his breastbone at shoulder height, 0.45 m out, the blade rising at 40 degrees past his
    // left shoulder and tipped a little back, edge up and out to the blow, flat to the camera, so from the game camera
    // behind him the blade stands clear of his outline beside the head (its pixels seen there 44 -> 175 at 640x480:
    // tools/anim-strip.cjs states, "parry"). Arm and blade angles solved in the game for that hilt point and blade
    // frame, then checked in frames (docs/player-378/).
    pose: { armR: [-0.87, -0.03, 0.93], elbowR: [-0.89, 0, 0], weapon: [1.74, 1.09, -3.09], armL: [-1.2, 0, 0.4], elbowL: [-1.2, 0, 0],
            chest: [0.05, -0.15, 0], head: [0, 0.1, 0], spin: [0.05, -0.1, 0], legL: [-0.45, 0, 0.06], kneeL: [0.7, 0, 0], legR: [0.4, 0, -0.06], kneeR: [0.6, 0, 0] },   // knees braced (pass 94)
    // Pass 99 (two fresh judges, the Sekiro deflect as the reference): the blow knocks the sword arm and blade out and
    // aside (3 frames in) while the torso gives only a little, and `rebound` starts `delay` s after it, during the hold,
    // so the blade peaks for about a frame: the body comes back over the blade, chest forward and the hips staying `drop`
    // m down, then eases off at once into the guard
    // (no held crouch: a round-1 judge saw "one identical crouched pose").
    clang: { rise: 0.05, hold: 0.03, fall: 0.2, drop: 0.16, step: [0.26, 0.14],
             pose: { armR: [-2.2, 0, -0.7], elbowR: [-0.3, 0, 0], weapon: [0.3, -1.0, 0], chest: [-0.12, 0.25, 0], head: [0.05, -0.05, 0],   // (pass 246) the head kept level: thrown back, his big hat's brim filled the camera
                     tip: [-0.12, 0, 0.12], spin: [-0.2, -0.38, -0.12], armL: [0.55, 0, 0.95], elbowL: [-0.35, 0, 0],   // (pass 363) the free hand knocked off the blade, flung out behind at his left for balance; the cutlass knocked up and out wide over his right shoulder from the high guard
                     legL: [-0.12, 0, 0.06], kneeL: [0.2, 0, 0], legR: [0.62, 0, -0.1], kneeR: [0.5, 0, 0] },
             rebound: { delay: 0.06, rise: 0.07, hold: 0.01, fall: 0.3, drop: 0.07,
                        pose: { armR: [-0.87, -0.03, 0.93], elbowR: [-0.89, 0, 0], weapon: [1.74, 1.09, -3.09], armL: [-1.2, 0, 0.4], elbowL: [-1.2, 0, 0],
                                chest: [0.1, -0.15, 0], head: [0, 0.1, 0], tip: [0.03, 0, 0], spin: [0.05, -0.1, 0],   // back behind the guard (the hand finds the spine again)
                                legL: [-0.6, 0, 0.1], kneeL: [0.85, 0, 0], legR: [0.5, 0, -0.1], kneeR: [0.7, 0, 0] } } },   // wide and low
  },
  // The held guard (pass 94; a vertical high guard until then): the blade diagonal across the body, both hands on the
  // grip, the hips down `drop` m.
  // The fighting stance (pass 182, js/player-pose.js stancePose): with a foe within `near` m or locked on, at rest or
  // walking the hips drop `drop` m and the torso leans `lean` rad, the upper body takes `pose`; at rest the feet also
  // split into `legs`. Blended in and out over `ease` s.
  // The combo's moves drawn by its count (pass 428, js/player-pose.js; Aleix: "the combo gets longer" and flashier): each
  // move's key poses at `low` x their size on a fresh combo (clean and compact), up to `high` x once comboFlow is full;
  // a finisher `finisher` more on top. Drawing only.
  comboGrowth: { low: 0.8, high: 1.15, finisher: 0.1 },
  stance: { near: 12, ease: 0.18, drop: 0.13, lean: 0.14,
            pose: { spin: [0, 0.2, 0], chest: [0.12, 0.12, 0], neck: [0, -0.15, 0], head: [0.05, -0.2, 0],
                    // (pass 253) the cutlass forward at his right, its point up and out past his shoulder. (pass 363) The free
                    // hand up before his left side at the chest, elbow out, ready to brace the blade: a fencer's guard hand
                    armR: [-0.6, 0, -0.7], elbowR: [-0.4, 0, 0], weapon: [-0.6, -0.5, 0.5], armL: [-0.75, 0.2, 0.3], elbowL: [-1.25, 0, 0] },
            legs: { legL: [-0.4, 0, 0.12], kneeL: [0.2, 0, 0], legR: [0.38, 0, -0.1], kneeR: [0.35, 0, 0] } },
  guard: { drop: 0.05,
           pose: { armR: [-0.87, -0.03, 0.93], elbowR: [-0.89, 0, 0], weapon: [1.74, 1.09, -3.09], armL: [-1.2, 0, 0.4], elbowL: [-1.2, 0, 0] } },   // (pass 363, 378) the deflect's: the angled two-handed cross-guard
  // (pass 253, the young pirate) at rest and walking, added onto the pose (js/player-pose.js restPose): the cutlass low
  // and out from his right hip, clear of the coat from the camera behind him. (pass 363) The free arm hangs easy, a
  // little out from the coat, the forearm loose and forward.
  rest: { armR: [0, 0, -0.35], weapon: [0.5, -1.2, 0], armL: [-0.08, 0, 0.14], elbowL: [-0.32, 0, 0] },
  // The free hand (pass 363, Aleix: "Remove the shield from the player, refine its animations"; it held the pot-lid from
  // pass 246). Through every blow but the spins: the off arm drawn `k` of the way to `pose` (pulled in at his left
  // side, a counterweight to the cut) or the blow's own in `by`, and `blade` added to the sword arm (out to his right),
  // so an overhead no longer falls hidden in front of him (pass 253). `twoHand` blows instead reach the left hand to the
  // grip under the right (`grip`, the weapon's frame) from the wind-up to the end of the follow-through, letting go over
  // the recovery; the held guard and the deflect reach it to the blade's spine (`guard`). The reach is a two-bone solve
  // (js/player-pose.js offHandReach): `fist` is the fist's middle in the forearm's frame, `pole` where the elbow points
  // (the body's frame: left, up, forward).
  offHand: { k: 0.9, pose: { armL: [-0.25, 0, 0.3], elbowL: [-1.35, 0, 0] },
             blade: { armR: [0, 0, -0.5] }, skip: ['playerSpin', 'playerDiagonal', 'playerLunge', ...COMBO_POSES], bladeSkip: ['playerBackhand', 'playerDiagonal', 'playerLunge', ...COMBO_POSES, 'lightOverhead', 'heavyOverhead', 'finisherStrike'],
             // a thrust and the backhand turn his left side away: the free arm swings back and out behind him, a fencer's counterweight
             by: { playerBackhand: { armL: [0.7, 0, 0.75], elbowL: [-0.45, 0, 0] }, enemyStab: { armL: [0.8, 0, 0.55], elbowL: [-0.35, 0, 0] },
                   enemyThrust: { armL: [0.8, 0, 0.55], elbowL: [-0.35, 0, 0] } },
             twoHand: ['lightOverhead', 'heavyOverhead', 'finisherStrike'],
             fist: [-0.01, -0.28, 0.01], pole: [0.7, -1, -0.4], guard: [0, 0.1, 0.3], grip: [0, -0.02, -0.17] },
  // The dash's key pose (pass 92, the blind judge: "a long, low, leaning lunge"): in `rise` s the front leg reaches far
  // ahead, the back leg stretches out behind and the hips sink between them (as far as the front foot stays planted),
  // the torso pitches `lean` rad forward and the body `tip` rad at the feet, both arms and the blade trail; held to
  // `hold` of the dash, then eased out (Rig.settle carries it into the run). Leg and arm targets are [x, y, z] rad, knees
  // and elbows a bend; `head` lifts the eyes back to the path.
  // Pass 94 (a fresh judge: "the body locks into a single forward lean"): the dash steps through key poses instead of
  // holding one, on a smooth curve through each (`at`: share of the dash). `rise` s: when the push-off is struck (the
  // first afterimage waits for it).
  // Pass 99: two fresh judges, one round each with the Stellar Blade dodge as the reference, scored these keys 5 both
  // times and two new sets 4 (a lean in one line from the ankles: "the legs stay tucked"; a held wide split: "one frozen
  // lunge sliding"), so these stay. What changed: the hips now sit where the lower foot meets the floor with the tip
  // counted (the front foot sank into the floor before), rising at most `lift` m.
  dash: { rise: 0.05, lift: 0.12, keys: [
    { at: 0, lean: 0.5, tip: 0.06, head: -0.35,   // loaded: both knees bent, arms going back
      legL: [-0.5, 0, 0.06], kneeL: 1.2, legR: [0.45, 0, -0.06], kneeR: 0.7,
      armR: [0.5, 0.1, -0.3], elbowR: -0.3, weapon: [1.1, 0, 0], armL: [0.4, -0.1, 0.4], elbowL: -0.4 },
    { at: 0.16, lean: 0.72, tip: 0.14, head: -0.55,   // push-off: the back leg drives straight, arms swept back
      legL: [-1, 0, 0.08], kneeL: 1.35, legR: [0.95, 0, -0.06], kneeR: 0.05,
      armR: [1, 0.15, -0.4], elbowR: -0.15, weapon: [1.3, 0, 0], armL: [0.95, -0.1, 0.5], elbowL: -0.15 },
    { at: 0.42, lean: 0.55, tip: 0.1, head: -0.45,   // the stride: the back leg swung through and reaching, the old front leg behind, free arm swung through
      legL: [0.55, 0, 0.08], kneeL: 0.5, legR: [-1.15, 0, -0.06], kneeR: 1.3,
      armR: [1.1, 0.2, -0.45], elbowR: -0.2, weapon: [1.25, 0, 0], armL: [-0.5, -0.1, 0.35], elbowL: -0.9 },
    { at: 0.7, lean: 0.3, tip: -0.08, head: -0.2,   // the skid: the new front heel braking, back knee low, body rising, free arm bent out a little
      legL: [0.5, 0, 0.12], kneeL: 1.3, legR: [-1, 0, -0.08], kneeR: 0.3,
      armR: [0.35, 0.1, -0.6], elbowR: -0.5, weapon: [1, 0.2, 0], armL: [-0.45, 0, 0.45], elbowL: -0.8 },
    { at: 1, lean: 0.12, tip: 0, head: -0.05,   // up toward stance, blade forward again
      legL: [0.3, 0, 0.05], kneeL: 0.5, legR: [-0.45, 0, -0.03], kneeR: 0.5,
      armR: [-0.2, 0, -0.15], elbowR: -0.2, weapon: [0.6, 0, 0], armL: [-0.1, 0, 0.3], elbowL: -0.2 },
  ] },
  // Context moves (pass 454, js/player-pose.js climbPose; Player.climbStep moves the body, these draw it), hand-keyed
  // from Arkham's: `vault` the speed vault (the free hand planted on the cover, knees tucked, legs swung through to the
  // sword side, landing into the run); `climb` the ledge climb (both hands up on the lip, the pull, a knee up onto it,
  // the step on). `at` is the share of the move; `roll` tilts the body to its right, `crouch` drops the hips (m).
  climb: {
    vault: [
      { at: 0, lean: 0.35, tip: 0.08, head: -0.3, roll: 0, crouch: 0.05,   // the last stride, free hand reaching for the top
        legL: [-0.7, 0, 0.05], kneeL: 0.6, legR: [0.5, 0, -0.05], kneeR: 0.5,
        armL: [-0.9, 0, 0.2], elbowL: -0.3, armR: [0.6, 0.1, -0.3], elbowR: -0.3, weapon: [1.1, 0, 0] },
      { at: 0.3, lean: 0.45, tip: 0.1, head: -0.35, roll: 0.35, crouch: 0,   // planted: arm straight down on it, knees tucked high, blade out for balance
        legL: [-1.5, 0, 0.25], kneeL: 1.9, legR: [-1.2, 0, 0.15], kneeR: 2,
        armL: [-0.35, 0, 0.1], elbowL: -0.05, armR: [-0.2, 0.2, -1.1], elbowR: -0.4, weapon: [0.9, 0, 0] },
      { at: 0.55, lean: 0.25, tip: 0, head: -0.2, roll: 0.45, crouch: 0,   // over the top: legs swung through to the sword side
        legL: [-1.2, 0, -0.5], kneeL: 1.2, legR: [-0.9, 0, -0.6], kneeR: 1.3,
        armL: [-0.1, 0, 0.35], elbowL: -0.1, armR: [-0.4, 0.2, -1.3], elbowR: -0.4, weapon: [0.9, 0, 0] },
      { at: 0.8, lean: 0.3, tip: 0.06, head: -0.25, roll: 0.1, crouch: 0.1,   // reaching down for the floor
        legL: [-0.5, 0, -0.1], kneeL: 0.5, legR: [0.3, 0, -0.05], kneeR: 0.9,
        armL: [0.3, 0, 0.5], elbowL: -0.4, armR: [0.2, 0.1, -0.6], elbowR: -0.3, weapon: [1, 0, 0] },
      { at: 1, lean: 0.25, tip: 0.08, head: -0.2, roll: 0, crouch: 0.03,   // down into the run's stride
        legL: [0.4, 0, 0.05], kneeL: 0.6, legR: [-0.6, 0, -0.05], kneeR: 0.5,
        armL: [-0.5, 0, 0.3], elbowL: -0.8, armR: [0.7, 0.1, -0.25], elbowR: -0.3, weapon: [1.1, 0, 0] },
    ],
    climb: [
      { at: 0, lean: 0, tip: 0, head: -0.4, roll: 0, crouch: 0.15,   // the jump up, both hands to the lip
        legL: [-0.3, 0, 0.05], kneeL: 0.4, legR: [0.2, 0, -0.05], kneeR: 0.3,
        armL: [-2.9, 0, 0.25], elbowL: -0.2, armR: [-2.9, 0, -0.25], elbowR: -0.2, weapon: [0.4, 0, 0] },
      { at: 0.3, lean: 0.15, tip: 0.05, head: -0.3, roll: 0, crouch: 0,   // the pull: elbows bending, legs hanging
        legL: [0.15, 0, 0.05], kneeL: 0.6, legR: [0.3, 0, -0.05], kneeR: 0.4,
        armL: [-2.6, 0, 0.35], elbowL: -1.4, armR: [-2.6, 0, -0.35], elbowR: -1.4, weapon: [0.5, 0, 0] },
      { at: 0.55, lean: 0.7, tip: 0.15, head: -0.6, roll: 0, crouch: 0.2,   // chest over the lip, hands pressing down, a knee up onto it
        legL: [-1.6, 0, 0.1], kneeL: 2.1, legR: [0.4, 0, -0.05], kneeR: 0.7,
        armL: [-0.5, 0, 0.4], elbowL: -1.2, armR: [-0.5, 0, -0.4], elbowR: -1.2, weapon: [0.8, 0, 0] },
      { at: 0.8, lean: 0.45, tip: 0.1, head: -0.4, roll: 0, crouch: 0.25,   // the step up on the bent knee
        legL: [-0.9, 0, 0.05], kneeL: 1.2, legR: [0.5, 0, -0.05], kneeR: 0.6,
        armL: [0.2, 0, 0.4], elbowL: -0.5, armR: [0.3, 0.1, -0.5], elbowR: -0.4, weapon: [0.9, 0, 0] },
      { at: 1, lean: 0.15, tip: 0.03, head: -0.1, roll: 0, crouch: 0.05,   // up, walking on
        legL: [-0.3, 0, 0.05], kneeL: 0.4, legR: [0.3, 0, -0.05], kneeR: 0.4,
        armL: [-0.1, 0, 0.3], elbowL: -0.3, armR: [0.3, 0.1, -0.25], elbowR: -0.3, weapon: [0.9, 0, 0] },
    ],
  },
  // The counter window on the blade (pass 94, js/player-pose.js): `color` glowing at `emissive` times its strength,
  // which runs from 1 as the window opens down to `min` as it shuts; the blade's glint held at `glint` of that.
  // Pass 95: it flares as the window opens, `flare` times brighter on top, easing off over `flareTime` s.
  // The clang's bounce (pass 316, Player.rebound): out over `snap` of CONFIG.player.rebound.time, then eased home; rad.
  // step (pass 319, fault 9: "the body gives little ground"): the rear leg steps back `step` rad, its knee `knee`, the
  // front leg trails `trail`, the hips drop `crouch` to catch the push.
  // (pass 425, the combo's judges: "the clang has a spark but no recoil") thrown further: the arm and blade flung up and
  // back off the guard, the body rocked back a full step, so the bounce reads at the game camera
  // (pass 438) the blade held where it met the guard, `cut` of the strike on from the contact, let go as the bounce falls
  // below `release` of its strength (js/player-pose.js)
  rebound: { cut: 0.12, release: 0.5, snap: 0.14, lean: 0.45, arm: 1.75, armOut: 0.6, elbow: 0.6, head: 0.3, blade: 1.1, step: 0.7, knee: 0.5, trail: 0.3, crouch: 0.14 },
  // A foe reeling from the stun (pass 438, js/character.js stunReelPose): `back` (thrown back, arms flung wide), `pop` of it
  // at once and the rest in `snap` s,
  // held to `hold` s, then over `settle` s into `slump` (dazed, head lolling), swaying at `sway` rad/s by `swayAmp` rad,
  // up into its guard over the last `out` s of the stun.
  stunReel: { pop: 0.6, snap: 0.09, hold: 0.32, settle: 0.3, out: 0.22, sway: 6, swayAmp: 0.14,
              back: { tip: [-0.42, 0, 0], crouch: 0.06, chest: [-0.3, 0, 0], neck: [-0.2, 0, 0], head: [-0.55, 0, 0],
                      armL: [-1.3, 0, 1.25], elbowL: [-0.3, 0, 0], armR: [-1.3, 0, -1.25], elbowR: [-0.3, 0, 0],
                      legR: [0.45, 0, 0], kneeR: [0.35, 0, 0], legL: [-0.2, 0, 0] },
              slump: { crouch: 0.16, lean: 0.25, chest: [0.25, 0, 0], neck: [0.2, 0, 0], head: [0.45, 0, 0.2],
                       armL: [0.15, 0, 0.25], elbowL: [-0.2, 0, 0], armR: [0.15, 0, -0.25], elbowR: [-0.2, 0, 0],
                       kneeL: [0.25, 0, 0], kneeR: [0.25, 0, 0], weapon: [0.6, 0, 0] } },
  // The blade lit through a blow (pass 425, the combo's judges: "the blade is a thin line"): from `lead` of the wind-up's
  // end through the follow-through the cutlass burns `color` at `emissive`, fading over `fade` of the recovery; a combo
  // deep in its count burns up to `flow` times more (the same climb as the hit marks', js/hit-marks.js).
  bladeLit: { color: 0xfff4dc, emissive: 1.5, lead: 0.35, fade: 0.5, flow: 0.8 },
  counterGlow: { color: 0xcfe6ff, emissive: 2.4, min: 0.45, glint: 0.85, flare: 2.2, flareTime: 0.3, bone: 0xf0e2c4 },   // bone: Breaker's added time
  // The counter, impossible to miss (pass 95, js/counter-fx.js). As the window opens: the screen's edges dim (`dim`:
  // peak darkness, in and out s) while it lasts; the foe shows an open mark at its chest (`mark`: size m, s); the blade
  // leaves a trail (`trail`: colour, brightness, how much longer it lasts than a swing's). The counter's cut: a thin line
  // across the foe (`cut`: length m, width m thin and opened, s it shows after opening), sparks as it opens.
  // Each blow lands its own way (pass 202, PLAN R1, js/hit-marks.js): a light blow's mark and a heavy's (`length` m,
  // `width` m, shown `show` s, `boost` bright, `sparks` thrown), drawn in over `draw` s; an overhead throws `dust.puffs`
  // round the feet over `dust.radius` m, and a heavy one leaves a scorch `dust.scorch` m wide. Player attacks only.
  hitMarks: {
    light: { color: 0xe6f2ff, length: 1.6, width: 0.045, show: 0.2, boost: 1.6, sparks: 16 },
    heavy: { color: 0xffbe5a, length: 2.5, width: 0.08, show: 0.32, boost: 1.9, sparks: 34 },
    stunFlare: { color: 0xfff0d0, size: 1.4, wave: 0.7, dust: 8 },   // (pass 428) the stun's blunt star at contact (js/hit-marks.js stunBurst); (pass 438) its shock's strength and the dust puffs at the foe's feet
    draw: 0.04, dust: { puffs: 10, radius: 1.1, scorch: 2.2 },
    flatBelow: 0.04, flatTilt: 0.12,   // a thrust whose path spans less than that much of the screen's width is drawn at flatTilt rad
    // (pass 529, the combo's judges: "a plain hit grows little with the count") a plain blow's mark, its sparks and its
    // brightness climb with the combo: the sqrt of its flow (so the first few blows already show), `size` x more mark
    // and `sparks` x more sparks and `boost` x more bright at a full combo. A heavy blow climbs straight, as before.
    climb: { size: 0.8, sparks: 1.2, boost: 0.5 },
    // (pass 425, the combo's judges: "a stun the eye can see") a stunned foe wears a ring of `stars` small stars over its
    // head for its whole stun, `size` m each on a ring `radius` m (both grown with the body), `lift` m over the head,
    // turning `spin` rad/s (still under reduced motion), fading over the last `fade` s.
    stun: { color: 0xffe08a, stars: 5, size: 0.26, radius: 0.42, lift: 0.3, spin: 4, fade: 0.25, boost: 1.6 },
  },
  counterFx: {
    dim: { peak: 0.8, in: 0.1, out: 0.3 },
    mark: { size: 1.5, time: 0.5, color: 0xe8f4ff },
    trail: { color: 0x9cc6ff, boost: 1.1, life: 1.6 },   // (pass 341) 1.1, was 1.5: its sweep whited the dash-into step (tools/flash-meter.cjs)
    cut: { length: 2.6, thin: 0.035, wide: 0.1, show: 0.42, color: 0xf2f8ff, sparks: 46, arcSparks: 60, tilt: 0.38 },
    // Pass 97, the window's sign for all of it: a halo `size` m tall round the body (`boost` bright, from 1 as it
    // opens down to `min` as it shuts, breathing `breath` of that at `pulse` Hz, steady with reduced motion), the body
    // lit `body` of it, in and out over s; a ring on the floor closing from `from` to `to` m radius as the window runs.
    aura: { color: 0x9fd0ff, size: 2.8, boost: 0.9, min: 0.85, breath: 0.18, pulse: 1.6, body: 0.16, in: 0.06, out: 0.18,
            ring: { color: 0xd8ecff, from: 1.4, to: 0.5 } },
  },
  // The Finishing Blow's look (pass 103, js/finisher-fx.js).
  // crack: the glowing cracks on a foe's body, `size` m across for a 1.8 m body, `depth` of its radius toward the
  //   camera, `boost` bright in `color` (white-`hot` as one opens, growing over `pop` s), breathing `breath` at `pulse`
  //   Hz (steady with reduced motion); they crumble
  //   over `out` s, or burst over `burstTime` s as the cuts open.
  // freeze: time stopped: saturation down to `sat` of the level's (reds keep theirs), vignette + `vignette`, the world
  //   `dark` darker until the cuts open (then at once lit again), drifting dust at `hold` speed, in and out s; the
  //   colour comes back `kick` over; a `flash` as time stops.
  // streak: a flash step's blur, `width` m, fading over `life` s but held at `held` until the cuts open.
  // cut: each step's cut across the foe: `length` m for a 1.8 m body, `thin` and opened `wide` m, held at `held` of its
  //   brightness until all open at once, shown `show` s after
  //   opening, at `heights` (shares of the body's height) and `tilts` (rad), drawn `delay` s after the step.
  // burst: the star of light as the cuts open (`size` m, `time` s), `sparks`, a screen `flash`.
  // camera: a swing of `swing` rad round the foe through the steps, back over `back` s; a `punch` in as the cuts open.
  // Pass 171 adds: freeze `tint` (the stopped world's [r, g, b], 1 = as it was) and `flashColor`; burst `light` (the lit
  //   flash's strength, 0 none), `kind` (the sparks: parry or ember), `flashColor`, `tint` (how far the struck foe's body
  //   takes the burst's colour, js/enemy.js). Its look is ink (Aleix picked it over classic, ember and still, 2026-11-21):
  //   the world keeps its colour, a shade dimmer; each step leaves a hard black ink slash (`glow`) round a red core
  //   (`color`), as the cel style draws its outlines; they open red, with no white star and no screen flash.
  finisherFx: {
    crack: { size: 1.3, depth: 0.8, boost: 2.0, color: 0xff7a2a, hot: 0xfff2d8, pop: 0.18, breath: 0.12, pulse: 1.1,
             out: 0.45, burstTime: 0.3, strain: [0.55, 0.45] },   // strain (pass 319): a part-opened crack's size, [base, + per posture]
    freeze: { sat: 0.8, vignette: 0.18, dark: 0.15, hold: 0.06, in: 0.07, out: 0.4, kick: 0.12, flash: 0, tint: [1, 1, 1], flashColor: 0xdfe8ff },
    streak: { width: 0.1, color: 0xff5a3c, life: 0.2, held: 0.25 },
    cut: { length: 2.6, thin: 0.03, wide: 0.07, held: 0.9, show: 0.9, color: 0xff4a2a, glow: 0x0c0507, delay: 0.03,
           heights: [0.62, 0.5, 0.74], tilts: [0.6, -0.55, 0.12] },
    burst: { size: 1.2, time: 0.42, color: 0xd8261a, sparks: 40, flash: 0, light: 4, kind: 'ember', flashColor: 0xffe6dc, tint: 0.1 },
    camera: { swing: 0.3, back: 0.7, punch: 0.12, punchRate: 6 },
  },
  // A landing with weight (pass 92): the knees take it, `drop` m at most for a fall at `ref` m/s or faster.
  land: { rise: 0.04, hold: 0.05, fall: 0.22, drop: 0.2, min: 0.35, ref: 9, lean: 0.18 },
  // The swing's weight (pass 218, js/player-pose.js swingCarry): every player attack also leans `lean` rad into the blow,
  // after a counter-lean of `load` of that through the wind-up, and a cut carries `twist` rad further round the way it
  // went by the end of its follow-through (`reach` of that already as it lands), both settling through the recovery.
  // `sway` (pass 259): rad the body tips at the feet onto the leg on the side the cut went, with the twist.
  swing: { lean: 0.1, load: 0.35, twist: 0.32, reach: 0.4, sway: 0.08 },
  // The player seen through what covers them (pass 218, js/player-xray.js): where a boss or a wall hides the body, its
  // silhouette shows through in `core`, shading to `rim` at its edges (`edge`: from, to, of 1 - |normal . view|). Cool blue,
  // the dash afterimages' family, so it reads against the warm coats and stone of every boss (pass 251: brown vanished into Brann).
  // `bias` (pass 259): m something must stand in front of a part before it shows through, so soles that dip into the floor
  // in a crouch don't light up blue (the young pirate's shoes, every frame of his stance).
  xray: { on: true, core: 0x5a7cb8, rim: 0xd8ecff, edge: [0.35, 0.85], bias: 0.6 },
  // Dash afterimages (pass 91, js/afterimage.js): a pale copy of the body every `gap` m of a dash, frozen and fading over
  // `life` s, at most `perDash` per dash by effect budget (`pool` figures in all); a perfect dodge's are `dodge`. A copy
  // is lit at its edges and `core` of that across its middle, and fades in as the body leaves it (`clear`: from, to m);
  // one nearer the camera that covers the body on screen keeps `inLine` of its brightness (bodies `cover` m round).
  afterimage: { pool: 8, gap: 0.55, life: 0.28, opacity: 0.7, core: 0.2, clear: [0.35, 0.9], inLine: 0.12, cover: 0.5, color: 0x9cc8ff, perDash: { bare: 2, normal: 7 },
                // pass 319: a perfect dodge's copies 0.55 bright (was 0.8), and all clear 4x as fast once the counter swings
                // (`counterFade`): the judges saw the counter's first frames "washed out by the dodge's glow".
                // (pass 341) 0.3 and bluer (was 0.55, 0xd8ecff): a fresh play's dash-into step still went white round the body
                dodge: { life: 0.5, opacity: 0.3, color: 0xa8ccff }, counterFade: 4, stunFade: 14,   // (pass 425) the stun's: its hammer seen clean
                finisher: { life: 0.35, opacity: 0.45, color: 0xff3a22, perStep: 1 },   // pass 103: a Finishing Blow's flash steps, red to keep its colour in stopped time
                flow: { life: 0.26, opacity: 0.26, color: 0xffc860 } },   // pass 420: a zip with the combo past the takedown's count, gold; (pass 425, the judges: "gold ghosts bury him") fainter, shorter
  walkBlendRate: 8,        // how fast the walk layer fades in and out (1/s)
  deathBuckleTime: 0.45,   // s for the knees to give way
  walkStates: ['chase', 'patrol', 'return'],   // enemy states that count as walking
};

late.register({ get ANIM_SECONDARY() { return ANIM_SECONDARY; }, get COMBO_POSES() { return COMBO_POSES; }, get ANIM_SETTINGS() { return ANIM_SETTINGS; } });
export { ANIM_SECONDARY, COMBO_POSES, ANIM_SETTINGS };
