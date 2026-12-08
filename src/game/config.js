// Moved from js/config.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// =====================================================================// 1. CONFIG
// =====================================================================// Shared tuning. Per-character data (player, enemies, items) and level layouts live in section 2.
const VERSION = 'v7.345.0';   // shown in the footer of the title and the pause menu; each release is tagged with the same name
const CONFIG = {
  step: 1 / 60,          // fixed simulation timestep (s)
  maxSteps: 5,           // max simulation steps per rendered frame
  // Practice: `maxGroup`, the most opponents in one 'several at once' group; `fights`, the Boss Rush fights its Speed
  // setting offers, a boss fought at that fight's pace (CONFIG.pace) to learn it slow or rehearse a late run.
  // Past fight 1 (the boss as written), only fights past Boss Rush's warm-up (CONFIG.pace.warm): none slower than 1x;
  // 25 and 30 for a long run's late fights (no wall since pass 90: the curve climbs the same step every fight).
  practice: { maxGroup: 6, fights: [1, 6, 8, 10, 12, 15, 18, 20, 25, 30] },
  bossBattle: {
    maxTeam: 6, notice: 100, spacing: 4, startX: 7, rowWidth: 20,
    victoryTime: 2.5,
    camera: { rate: 4, margin: 5, minDistance: 16, elevation: 0.85, lookHeight: 1.5 },
  },
  gravity: 30,
  input: { buffer: 0.2,   // seconds a press is remembered; the clock stops during hit-pauses
    // (pass 326, Aleix: "the movement feels too robotic with wasd") Keys steer like a stick: the direction swings to a
    // new key's over about `ease` s (time constant) instead of jumping 45 or 90 degrees; past `snap` rad (a turn back) it
    // goes at once, and a gap with no key under `gap` s keeps it (steerKeys, js/helpers.js).
    keySteer: { ease: 0.06, snap: 2.4, gap: 0.15 } },
  camera: {
    fov: 50, lookHeight: 1.5,   // (pass 325, docs/camera.md) vertical deg; was 55 (the references: 43-48)
    lead: 0.45,           // m the aim leads ahead of the player at full speed (unlocked), so the view opens where they go
    leadRate: 2.5,        // (pass 361) 1/s the lead eases at: a quick left-right tap no longer swings the aim (Aleix: "this whole shaking")
    lookRate: 11,         // aim smoothing (1/s): quicker than the position, so the player never drifts out of frame
    lookRateEase: 6,      // (pass 412) 1/s that smoothing eases at between its rates (a sidestep's is followRate's, js/game-view.js lookRate)
    followRate: 7,        // position smoothing (1/s)
    fitRate: 1.6,         // (pass 264) how fast (1/s) the camera eases to a fight's own distance (a zone's `view`) and back
    // (pass 361, Aleix: "The mouse is meant to never be used, so the player will never rotate the camera by themselves";
    // js/game-view.js followRun, docs/camera.md) Unlocked, the camera turns itself behind the run, at any heading (back
    // toward it and sideways too): toward the run's heading smoothed over `heading` s (a quick tap barely moves it), at up
    // to `rate` rad/s (full from `full` rad off, none inside `dead`; eased in over a run's first `start` s), its turn speed springing at `respond` (1/s) and capped
    // at `accel` rad/s2, so it never whips. Running straight at it, it keeps the side it started turning past `back` rad.
    // After a won fight or a scene with a goal it turns to the way on and holds there softly (`way`: at up to `rate` rad/s,
    // full from `full` rad off; held keys take the view while it is over `steer` rad off; let go once he runs within
    // `along` rad of it for `release` s, or elsewhere for `away` s, or after `hold` s). Each
    // pair's gain (rate / full) stays near `respond` / 4, critical damping, so a turn lands without overshoot (pass 361:
    // the way turn at 5.2 against 5 overshot by 21 degrees).
    follow: { heading: 0.45, rate: 1.5, full: 0.8, dead: 0.1, respond: 6, accel: 3.5, back: 2.6, minSpeed: 1.5, start: 0.5,
              way: { hold: 30, rate: 2.6, full: 1, respond: 10, accel: 6, steer: 0.15, along: 0.6, release: 0.5, away: 1.5 },
              // (pass 392, Game.nearSight) a level's sight: stopped `still` s within its `r` (and `near` m or more off it), the view
              // `min` rad or more off it, the camera turns to it at up to `rate` rad/s and holds `hold` s at most; `release` s
              // walking toward it (within `along`) or `away` s elsewhere lets go; again once he is `rearm` x r off
              sight: { rate: 1.1, full: 1, respond: 6, accel: 3, along: 0.5, release: 0.8, away: 0.8, still: 0.4, near: 2, min: 0.25, steer: 0.15, hold: 8, rearm: 1.3 },
              // (pass 406, Aleix: "it should straighten to where the character is looking as well") standing (a run's end, a turn
              // on the spot, a swing that turned him), `delay` s still and his facing `dead` rad or more off the view, the camera
              // settles behind his facing: at up to `rate` rad/s, full from `full` rad off; a camera key (U, O, I) disarms it until he moves or turns.
              // A foe within `threat.range` m winding up or striking at him (facing him within `threat.cone` rad) is turned to instead,
              // `threat.side` rad off it so his body never hides it, and held `threat.hold` s past its last swing
              settle: { delay: 0.03, rate: 2.4, full: 1, dead: 0.08, respond: 9, accel: 5, turn: 0.1, threat: { range: 4, cone: 0.7, side: 0.6, hold: 2.5 } },
              // (pass 392, Game.wallYield) a free turn slows where the boom `probe` rad on fits under `high`, stops by `low`
              wall: { probe: 0.4, low: 0.4, high: 0.8 } },
    // (pass 325) the camera key (js/game-view.js keyLook): I (pad R3) swings it behind the player on a spring of `recenter`
    // (1/s) and holds the auto swing off `hold` s. (pass 412: U and O, which turned it, went with freeflow's inputs.)
    keys: { recenter: 7, hold: 1.2 },
    // (pass 412, js/game-view.js moveInput, docs/combat-freeflow.md "Camera") a sideways push (a stick `lateral` or more of
    // its way across) is a sidestep for its first `hold` s: he keeps his facing, the camera holds; held longer, a run.
    sidestep: { hold: 0.7, lateral: 0.7 },
    moveSpeed: 3,         // planar speed (m/s) at which the follow and the auto-levelling reach full strength; none standing still
    levelPitch: 0, levelRate: 1.4,   // auto-levelling: the camera height eases back to this pitch (1/s) while the player moves
    leanRange: 11, leanAmount: 0.38, leanPullback: 1.4, leanRaise: 0.5, leanRate: 4,   // leanRate (pass 325): 1/s the lean eases at
    wallMargin: 0.3, gateMargin: 0.6, closeRaise: 1.6, floor: 0.6, ceilingMargin: 0.7,
    railTop: 0.3,         // (pass 343, js/game-view.js boomFit) m a rail is drawn over its box (posts, rope, the stone's cap): the camera counts it
    // (pass 345, js/foe-fade.js, docs/camera.md) a foe that stands between the camera and the player thins to
    // `amount` (drawn see-through, drawing only), eased at `rate` (1/s); its body counts `margin` m wider
    // (a shield, a swung arm)
    // (pass 348) drawn as a halftone: `amount` of the screen kept in dots on a `cell` px grid, its edge (past `edge` of
    // turned away) in flat `ink` (linear RGB), the dots `tone` of the way to ink, so it keeps a crisp outline and the player shows clean between the dots
    see: { amount: 0.12, margin: 0.25, rate: 9, cell: 4, edge: 0.8, ink: [0.2, 0.22, 0.26], tone: 1 },
    propMargin: 0.2,      // (pass 268) m the camera keeps off a prop (was 0: it stood 0.3 m from a beach rack, its near plane cutting it)
    refRate: 8,           // how fast the camera's ground height follows stairs and drops (1/s)
    // (pass 278, pass 412, js/game-view.js frameFight) The foes fighting him within `range` m. Unlocked, the camera turns to
    // keep each (its body `margin` m wider) inside `edge` of the half width (a crowd too wide: centred on it), against one
    // foe round behind him to within `duelDead` rad of the line to it: its turn speed eases at `turnEase` (1/s) toward `gain` x the shift, at most
    // `turnRate` rad/s. A crowd (`crowd` foes; two weigh `pair`, its weight eased at `wideRate`): the aim goes `centre` of the
    // way to their middle, the boom back `wide` m more and as far as fits them (or `pull` m per m the farthest stands past
    // `near`), at most `maxPull`, eased at `pullRate`; the view `raise` higher. A boss framed (lock): pulled back by the
    // spread up to `lockPull`; the foe whose turn it is moves the lock's rest at up to `lockTurn` rad/s, at most `maxYaw`,
    // easing back at `backRate`.
    group: { range: 10, near: 3, pull: 0.45, maxPull: 6, lockPull: 3, pullRate: 1.2, edge: 0.75, margin: 0.3, gain: 2, turnRate: 1.1, turnEase: 3,
             flankFov: 2.5, flankN: 2,   // (pass 485) foes engaged behind the player (past 90 deg) widen the view by up to flankFov deg, full at flankN of them (eased at wideRate)
             duelDead: 0.22, crowd: 3, pair: 0.6, wideRate: 1.2, centre: 0.4, wide: 1.6, raise: 0.12, lockTurn: 2.4, maxYaw: 0.9, backRate: 0.8,
             // (pass 429, js/game-view.js placeBoom) in a fight the view looks at most `down` rad under level: a boom crushed
             // short slides the aim ahead along the view, at most `reach` m, so the crowd before him stays in the frame; the
             // view widens by up to `fov` deg as the camera comes nearer him than `near` m, eased at `fovRate` (1/s).
             // `search` (Game.tightFrame): crushed under `below` of its boom in a fight, the camera turns toward the heading
             // that frames most of the fight from where its boom really fits (eased in at `ease` 1/s)
             tight: { down: 0.7, reach: 6, fov: 18, near: 4, fovRate: 3,
                      search: { below: 0.6, step: 0.25, n: 6, strike: 3, boom: 2, turn: 0.5, rate: 1.6, ease: 4, soft: 2 } } },   // soft: (pass 462c) 1/s at which the heading it turns to glides to the best one (a discrete argmax jumped the turn)
    // (pass 278, js/game-view.js placeBoom, docs/story/camera.md) Room levels: the boom eases in at `inRate` and out at
    // `outRate` (1/s) toward what fits now and from where the player will be `ahead` s on (that one `aheadSlack` looser);
    // only `hardMargin` m from a wall, or `hardFloor` m from a floor or roof, moves it at once. Its height eases at `heightRate`.
    // Where the boom raised `lift` m fits `liftGain` further (clutter behind the player), it rises over it.
    boom: { inRate: 14, outRate: 3.5,   // (pass 325) now spring rates (1/s), critically damped
            slew: 7,   // (pass 404) the most the share it wants moves in a second, so the spring never starts with a jump
            ahead: 0.35, aheadSlack: 0.15, hardMargin: 0.2, hardFloor: 0.25, heightRate: 6, lift: 1.6, liftGain: 0.25,
            pivotRate: 14,   // how fast (1/s) the trailing pivot closes on the player while something stands between them
            uphill: 0.7,   // (pass 392) the share of a stair's rise from him to the camera that it climbs over him
            thin: 1.2,   // (pass 450) m: in a fight, a solid its line passes through in less is let be (js/game-view.js boomFit)
            cutRate: 9 },   // (pass 462) m/s at most the drawn camera follows a wall that cut its boom (js/game-view.js placeBoom)
    // (pass 227, js/game-view.js clearView) the camera swings off a boss's body (at least `minHeight` m tall, `margin` m past its
    // body) standing between it and the player, and off a wall that cuts its boom below `wall` of its length (testing
    // 1-3 `probe` rad to each side): unlocked at up to `rate` rad/s (not while the player turns it); locked, the lock rests
    // on the other side when that side's boom fits `flip` further, held `hold` s while the camera swings over. In a fight
    // (pass 450) the unlocked swing is at most `fightRate` rad/s.
    shake: { scale: 0.6, hz: 7 },   // (pass 325, js/game.js render) a shake's tremor: its amp x `scale`, at about `hz`
    clear: { minHeight: 2.2, margin: 0.35, wall: 0.7, probe: 0.5, rate: 2.2, fightRate: 0.9, flip: 0.15, hold: 1.2, ease: 6, accel: 5 },   // ease (pass 325): 1/s the unlocked swing's speed eases at; accel (pass 421): rad/s2 at most
    // Camera feel (js/camera-feel.js, drawing only; the "Camera motion" option turns it off): critically damped springs
    // of stiffness `omega` (1/s). Offsets in m, rolls in rad, fov in degrees. A swing nudges forward (`swing`, heavies
    // `heavy` and dip), a roll widens and dips, a blow taken pushes away from the attacker (scaled by damage over
    // `hurtRef`, blocked x `blockMul`), parries / heavy hits (from `punchFrom` damage) / cracks / Finishing Blows punch the
    // view in; sideways movement leans the horizon by `strafeRoll` at `moveRef` m/s. A power (its `then`, a lightning
    // bolt `strike`, a twin's blow `echo`, a hound's `bite`, a summon drawing the boss `draw`) kicks [fov, dip] in `powers`, in full for its holder, fading out to
    // `powerNear` m for the rest; a rare's perk acting kicks the holder's view by `perkFov`. Never past `maxRoll` / `maxFov`.
    // Pass 312: the counter's kicks halved (the judges: its blow hidden under "a camera swoop").
    feel: { omega: 13, swing: 0.05, heavy: 0.1, heavyDip: 0.04, swingRoll: 0.006, rollFov: 3, rollDip: 0.06,
            hurtRef: 40, hurtPush: 0.14, hurtRoll: 0.02, hurtFov: 1.2, blockMul: 0.45, punchFrom: 40, hitFov: -1.4, heavyHitFov: -2.2, counterFov: -1.2, counterHitFov: -2, counterRoll: 0.02, counterSwing: 0.07, flashPush: 0.15,
            parryFov: -3, parryPush: 0.06, breakFov: -1.8, executeFov: -2.2, phaseFov: 2.5, landDip: 0.1,
            strafeRoll: 0.012, moveFov: 1.2, moveRef: 5, maxRoll: 0.05, maxFov: 6, powerNear: 26, perkFov: -0.9,
            powers: { blast: [4, 0.24], dragon: [2.4, 0.08], quake: [4, 0.24], beam: [-2.8, 0.1], iceLotus: [-2.2, 0.06], lotusBreak: [1.4, 0.04], tempest: [2.2, 0.08], greatWave: [3.6, 0.2], skyBlade: [4.6, 0.26], phoenix: [3.2, 0.1], blackStar: [-3, 0.04], starPull: [-1, 0],
              scarfBlade: [-1.6, 0.05], oathShield: [-1.2, 0.04], seven: [3.0, 0.12], bellCall: [-2.0, 0.08], bellToll: [5.0, 0.3],
              inkWorld: [-2.6, 0.06], worldCut: [-3.4, 0.04], colossus: [4.4, 0.18], colossusRise: [1.2, 0], legion: [2.8, 0.12], legionRumble: [0.8, 0.02], strike: [-1.8, 0.06], freeze: [-3.2, 0.05], blades: [-1.4, 0.04], bloodMoon: [3, 0.12],
              twin: [2.6, 0.1], echo: [-0.6, 0.02], sunLines: [3.4, 0.1], lightningDash: [-1.2, 0.03], shadeClone: [1.4, 0.03], gale: [-2.4, 0.05], boltCrown: [-2.4, 0.08], bladeCage: [-1.6, 0.03], pyre: [3.2, 0.16], flare: [-1.1, 0.03], spark: [-0.8, 0.02],
              hound: [1.4, 0.05], bite: [-0.5, 0.02], draw: [1.2, 0.03], guardian: [2.2, 0.1], lancer: [1.2, 0.04], fox: [1, 0.03], lantern: [0.6, 0],
              crows: [0.8, 0.02], archer: [0.8, 0.02], hawk: [1.2, 0.04], stoop: [-0.6, 0.02], owl: [0.6, 0], owlBurst: [-0.4, 0.02],
              ronin: [1.4, 0.04], serpent: [1.6, 0.06], puppet: [1.4, 0.05], bear: [2, 0.08], maul: [-0.8, 0.03], mantis: [1, 0.03],
              wave: [0.8, 0], crescent: [-1.4, 0.06], cyclone: [1.2, 0.04], petals: [1.4, 0.04],
              spikes: [-1.2, 0.04], fist: [2.4, 0.12], risingFire: [1.6, 0.05], clap: [2.0, 0.08],
              flurry: [-0.8, 0.02], drill: [-1.0, 0.02], stitch: [-1.0, 0.03], boomerang: [-0.8, 0.02], clones: [-1.6, 0.04], iai: [-2.2, 0.05],
              undying: [2, 0.08], ward: [-1.2, 0.03], answer: [-2, 0.06], husk: [1.6, 0.05], seal: [0.8, 0] } },
  },
  zoom: { min: 2.6, max: 12, default: 4.2, rate: 7,   // (pass 325, docs/camera.md) default was 4.6 (the references: 4.0)
          heightRatio: 0.45 },   // camera height = distance * heightRatio (pass 325: was 0.5, a little lower; 0.42 hid the player behind deck edges)
  mouse: { yawPerPx: 0.0006, pitchPerPx: 0.0005, holdTime: 1.6, pitchMin: -0.3, pitchMax: 0.7,
           unlock: 60, unlockFade: 4 },   // (pass 410) px of mouse travel (fading at unlockFade 1/s) that let a lock go: looking round by hand takes the camera
  // Gamepad (standard layout). Sticks: dead zone, then rescaled to 0..1. Camera speeds are rad/s at full
  // tilt and sensitivity 5 (the Options value scales them like the mouse). A flick switches lock-on target
  // when the right stick passes `flick` sideways after resting below `flickReset`. Menus repeat a held
  // direction after `menuDelay`, then every `menuRepeat` s.
  gamepad: { deadzone: 0.2, chordWindow: 0.1, trigger: 0.35, unlock: 0.9, unlockHold: 0.3,   // (pass 410) a right stick held past `unlock` for `unlockHold` s lets a lock go and turns the camera (a flick is quicker)
              lookYaw: 2.6, lookPitch: 1.4, flick: 0.75, flickReset: 0.35,
             menuStick: 0.6, menuDelay: 0.35, menuRepeat: 0.12,
             scroll: 900,               // a list's scroll at full right-stick tilt (px/s)
             // (pass 410) rumble, light: [seconds, strong motor, weak motor] for a landed blow, a counter, a takedown
             rumble: { hit: [0.06, 0, 0.35], counter: [0.12, 0.3, 0.5], takedown: [0.25, 0.6, 0.6] } },
  // Touch (js/touch.js, PLAN.md item 9): a floating stick on the left half, the right half drags the camera (px times
  // `lookScale` of a mouse's turn) and a tap on a foe (shorter than `tap.time` s, moving under `tap.move` px, within
  // `tap.radius` px of it) locks on. The right thumb's buttons sit round the light attack, whose centre is `anchor`
  // [right, bottom] px in from the corner: each at `r` px and `a` degrees (0 right, 90 up), `size` px across; `top`
  // buttons sit in a row at the top right. A phone shorter than `refHeight` px scales them all down.
  touch: { stick: { radius: 52, dead: 0.1 }, lookScale: 2.6, tap: { time: 0.25, move: 12, radius: 80 },
           anchor: [92, 80], refHeight: 390, minScale: 0.75,
           buttons: [
             { id: 'light', code: 'TouchLight', r: 0, a: 0, size: 76 },
             { id: 'dodge', code: 'TouchDodge', r: 94, a: 132, size: 58 },
             { id: 'deflect', code: 'TouchBlock', r: 94, a: 84, size: 58 },
             { id: 'ability1', code: 'TouchAbility1', r: 166, a: 192, size: 48 },
             { id: 'ability2', code: 'TouchAbility2', r: 166, a: 162, size: 48 },
             { id: 'ability3', code: 'TouchAbility3', r: 166, a: 132, size: 48 },
             { id: 'ability4', code: 'TouchAbility4', r: 166, a: 102, size: 48 },
             { id: 'jump', code: 'TouchJump', r: 166, a: 74, size: 44 },
             { id: 'interact', code: 'TouchInteract', top: 1, size: 44 },   // talk, read (pass 458: no lantern, they light by themselves)
             { id: 'pause', code: null, top: 0, size: 44 },
           ] },
  // (pass 408, freeflow) No lock-on: `lock` is the boss the camera frames by itself (Game.updateLock), taken within `range`
  // m and let go past `breakRange`; a bot's body turns to its target at `turnRate`.
  lock: { range: 16, breakRange: 21, turnRate: 12, frame: 0.45,
          // (pass 325, docs/camera.md) The locked camera sits `side` rad off the player-target line, `raise` higher (a share of its distance), and slides `shoulder` m
          // sideways (its side kept until carried `sideFlip` past it), turned by a critically damped spring of `yawOmega`
          // (1/s) that carries the line's own turn (smoothed at `rateSmooth`), at most `maxTurn` rad/s and `maxAccel` rad/s2;
          // a lock let go eases its turn out at `releaseDamp`. Its framing (aim, pull-back, pitch, shoulder) springs at
          // `frameOmega` between targets. A target taller than 2 m tilts the view up `lookUp` per m, at most `lookUpMax`.
          side: 0.15, sideFlip: 0.2, shoulder: 0.9, raise: 0.08, yawOmega: 6, rateSmooth: 12, maxTurn: 4, maxAccel: 14, releaseDamp: 5,
          frameOmega: 7, lookUp: 0.04, lookUpMax: 0.12,
          // (pass 335, js/game-view.js lockClear) the foe's chest (`chest` of its height) kept clear of the player's head
          // (`head` m up) and body (`body` m half width; the foe's `foeBody` of its radius) by `margin` rad: the camera
          // slides out up to `side` m more, then rises up to `up` m
          clear: { head: 1.95, body: 0.45, chest: 0.72, foeBody: 0.7, margin: 0.03, side: 1.1, up: 1.2 },
          // A blow from outside the view (js/hud.js edge marks): a mark at the screen's edge on its side, `inset` design px
          // in, `size` px, with a sound, from its wind-up's start to its strike.
          edge: { inset: 34, size: 38 },
          sizeDist: 0.6, sepDist: 0.28, maxExtra: 6, markerGap: 0.45,
          // (pass 353, judges 349: Brann's Boarding Leap rose out of the shot under the boss bar) a foe in a leaping strike
          // lifts the aim by `leapFrame` of its arc's top over the player (on top of `frame`'s share) and pulls back `leapDist` m per m.
          leapFrame: 0.6, leapDist: 0.5,
          // (pass 381, BACKLOG: at fight range the Bell Warden's head and bell sat behind the boss bar) a locked foe stays whole:
          // its top (`height` x its `frameTop`, js/enemy.js) under `room` of the screen's upper half (the bar above it), the
          // player's feet above `feet` of its lower half. The view tilts up first; when both can't fit, it pulls back, up
          // to `pull` m more (js/game-view.js lockTop). (pass 450) Its weapon's highest point counts too, `weapon` m over it
          // (held toward the camera, it stands nearer than the body the framing measures), and a boss framed after a look by hand.
          top: { room: 0.58, feet: 0.88, pull: 6, weapon: 0.5 } },
  player: {
    // The player rework (pass 85, PLAN.md "First, urgent"): no stamina for anything. Pass 96 (PLAN.md "No hidden
    // meters"): no guard bar and no poise either; a blow flinches for `hurtTime`, an attack marked `heavy` staggers for
    // `staggerTime`.
    // (pass 268) m the figure leans ahead of its body in the dash and in a blow: bodies keep that much further off what is
    // in front (js/combat.js separatePair; tools/glitch-sweep.cjs fights measures the drawn figures' gap), grown in over
    // `ramp` s from the move's start, as the lean grows (all at once, a blow from contact hopped back).
    ahead: { roll: 0.5, attack: 0.3, ramp: 0.12 },
    // Natural regeneration (pass 464, Player.regenStep; pass 476, Aleix, 2026-12-06: "make the auto-heal work even when on
    // combat, but paused when attacking or taking damage ... an enemy engaged should not matter"): `delay` s with no attack
    // (a swing, parry, jump attack or takedown) and no health lost, then `rate` of the max health a second. A foe targeting
    // or chasing the player does not stop it. Call: 1.25% a second is a slow drip (about 80 s from empty to full), so a
    // kite or a step back reads as health seeping up while enemies still press in; a fight that is engaged stays a fight.
    regen: { delay: 6, rate: 0.0125 },
    walkSpeed: 4.3, accel: 26, decel: 30, turnRate: 11,   // pass 90: decel 30 (a run stops in about 9 frames, was 12); pass 282: turnRate 14 -> 11, a turn that leans round instead of snapping
    // The run (pass 282, Aleix's notes 10 and 18: "dashes to move faster ... cut you short"; "the player walk is exactly
    // the same as when the game was just boxes"): dash held, or a dash pressed with no charge left while moving, runs at
    // `speed` for as long as it is held, or `hold` s after the last press. No i-frames, no dash attack out of it: in a
    // fight it gives nothing a dodge doesn't. `stride`: the gait (js/player-pose.js playerGait): leg swing in rad by
    // speed (`swing` + `perSpeed` m/s, at most `max`); feet planted (the stride matches the speed: Player.gaitRate).
    // (pass 326, Aleix: "the run mechanic is kind of broken, doesn't feel nice"; was: a run 1.2 s into a walk, switched
    // on in 6 frames, lost to a dash, a jump or one empty input frame) A full push (stick past `push`, or a key) builds
    // from walk into run over `build` s at once, out of a fight (no awake foe within `calm` m, nothing locked on); a dash
    // held builds it in `quick` s anywhere; a lighter push or a fight eases it back over `ease` s; an input gap under `gap`
    // s keeps it. Like God of War's: full push runs out of a fight, a fight is walked; Player.runSpeed. `start`: out of a
    // fight, a step off from standing pushes at that share of `accel`, the whole of it by walking pace (judges: "standing to full
    // stride in one frame").
    run: { speed: 6.8, hold: 0.5, push: 0.75, build: 0.75, quick: 0.15, ease: 0.5, gap: 0.15, calm: 16, start: 0.55 },
    // (pass 305) a run's stride on top (`runSwing`), its chest pitched forward (`runLean` rad; pass 326: 0.55 -> 0.38, judges 2/3: "a deep crouch" once the run came at once); a turn banks `bank` rad per
    // (rad/s x m/s), at most `bankMax`; a stop's braking step and a start's push-off, `time` s long, strongest at `peak`.
    gait: { swing: 0.12, perSpeed: 0.09, max: 0.86, leg: 0.9, runSwing: 0.16, runLean: 0.38, bank: 0.006, bankMax: 0.28,
      brake: { time: 0.34, peak: 0.07 }, push: { time: 0.24, peak: 0.06 },
      // (pass 378) the free arm at a full run (js/player-pose.js playerGait): swings `swing` rad each way, held `out` rad
      // from his side and `outBack` more at the back of its swing (clear of the coat from behind), the elbow bent `bend`
      // rad, `bendFwd` more as it comes forward
      arm: { swing: 1.3, out: 0.22, outBack: 0.4, bend: 0.75, bendFwd: 0.45 } },
    // (pass 454, Arkham's plant-and-pivot; Player.update) a push more than `angle` rad off a body moving faster than
    // `speed` m/s holds his facing while he brakes; below it he swings round at `spin` x turnRate until within `done` rad.
    pivot: { speed: 1.6, angle: 2.0, spin: 3, done: 0.25 },
    airTurnMul: 0.4,       // turning while airborne, as a fraction of turnRate
    blockSpeedMul: 0.45,   // guarded shuffle: facing stays fixed (or on the lock target) while moving
    jumpVelocity: 8.2, airControl: 9,
    jumpAttackAirControl: 0.6,   // multiplier on air control during a jump attack
    landKeep: 0.35,              // horizontal speed kept on a jump-attack landing
    // The dash (the action and state keep the old name, `roll`): `rollTime` s long, untouchable for its first
    // `rollIFrames` s only, so a mistimed dash ends open. `dashCharges` dashes held at most, each coming back over
    // `dashRefill` s, one at a time. A blow slipped inside the i-frames is a perfect dodge (the `dodge` event): the next
    // blow within `counterTime` s is a counter (a riposte strike), drawn with a beat of slow motion (js/dodge-moment.js).
    rollTime: 0.36, rollIFrames: 0.3, rollSpeed: 13.5, rollSlow: 0.62,   // i-frames kept (PLAN.md): every boss strike was timed to 0.3 s
    // Speed kept when a dash ends (pass 282, Aleix's note 18, "janky"): all of it. The old 0.35 dropped the body from
    // about 5 m/s to 1.8 in one frame at every dash's end, below walking pace even with movement held (v7.108.0's roll
    // never jolted: tools/feel-compare.cjs `dashCuts` 6 to 0); now the run or the stop's `decel` takes it from there.
    rollExitKeep: 1,
    dashCharges: 3, dashRefill: 1.3, counterTime: 0.8,
    // A dash attack: a light or heavy pressed from `dashAttackFrom` s into a dash (or buffered in it) comes out as the
    // moveset's `dash` attack instead of waiting for the dash to end.
    dashAttackFrom: 0.14,
    // Input buffer (one slot, latest press wins): a dash or attack pressed while busy is kept only if the action becomes
    // possible within bufferWindow s; it then waits that long plus bufferGrace before being dropped.
    bufferWindow: 0.4, bufferGrace: 0.1,
    lungeStart: 0.55,            // ground attacks lunge from this fraction of the wind-up
    attackSteer: 3.2,            // rad/s the player may turn during an attack's wind-up (none once the strike is out)
    // Momentum through attacks (pass 94, PLAN.md "Next, small" 5; Aleix: "static attacks break the flow too much"): an
    // attack started on the move keeps that speed forward and eases off over `carryTime` s (full walking speed); a
    // `flow` attack (the light string) steers at `flowSteer` rad/s through every phase, and with movement held its
    // recovery gives way to the run once `flowOut` of the recovery has passed.
    // Pass 308 (Aleix, 2026-12-04, the combat rework: "slower, committed attacks ... make the player question their
    // actions"): the string flows out into the run only near the end of its recovery (was 0.3) and steers less (was 4.5).
    momentum: { carryTime: 0.22, flowSteer: 3, flowOut: 0.8 },
    // Commitment without stamina (pass 308, docs/combat-freeflow.md "Kept from the Souls rework"): a blow can be taken back into a dash or a deflect only
    // in the first `feint` of its wind-up; past that its strike and follow-through are thrown, and the body is free again
    // from `cancelFrom` of its recovery (Aleix: responsive, no locked recovery; a dash or deflect pressed sooner is kept
    // and fires there). Bailing out of a recovery loses the string and an open counter, and a dash costs `bailCost` of a
    // charge more. A blow that touched nothing over-swings: its follow-through and recovery run `whiffMul` times as long.
    // Foes punish the recovery (CONFIG.enemy.punish).
    // (pass 453, Batman parity: "same rhythm, same rules, same forgiveness") A dodge cuts a blow short at once too, as
    // Arkham's evade does: any wind-up (`feint` 1, was 0.25), the follow-through (`follow`) and the recovery; only the
    // strike's own frames hold, and a dodge pressed in them comes out as they end. Bailing loses the string only (no
    // `bailCost`, was 0.5 of a charge).
    // `active` (pass 465, ON): a dodge cuts the strike's own frames too, so the live hitbox goes at once (Shadow of War's
    // "always answers"). With it on, Corvel's cv-elite rose from 92% to 107% of a bar lost, past the boss's 103%; retuned
    // with the non-boss punish chance (punish.chance 0.6 to 0.5, boss untouched) to 101%, under the boss's 103%
    // (tools/story-curve.cjs 6 --level=corvel: CHECKS ok).
    commit: { feint: 1, follow: true, active: true, cancelFrom: 0, whiffMul: 1.3, bailCost: 0,
      armour: 0.3 },   // (pass 453) a heavy's wind-up keeps its armour from this share of it (pass 316; was the feint, now 1)
    // The clang (pass 316): a blow a guard turns (a shield, a mashed foe, a boss's counter stance) bounces the blade off.
    // The swing ends at once into its recovery, the string with it (no chain out of it, so a swing into a guard is the
    // thing to stop doing), the body is pushed back `push` m/s and the game holds `hitstop` s. A dash or a deflect still
    // comes out at once (cancelFrom), so defence stays reachable; `time` s is the visual bounce.
    // Pass 319 (fault 9, the judges: "not thrown back"): push 11 (was 8), about 1.6 m of ground given under a step back.
    rebound: { push: 11, hitstop: 0.09, time: 0.45 },
    comboGrace: 0.35,            // after an attack ends, a press this soon still continues its string
    // Drinking on the move (the old flask's state, PS.USE_ITEM: no item uses it since pass 409): walked at `drinkSpeedMul`.
    drinkSpeedMul: 0.55,
    chargeTremble: 0.025,        // rad the body shakes at full heavy charge (visual)
    chargeShake: { time: 0.14, amp: 0.035 },   // camera jolt when a heavy reaches full charge
    hurtTime: 0.34, staggerTime: 0.9, knockFriction: 7, braceTime: 0.25, deathFade: 3.5,
    knockCap: 12,                // most knockback a hit gives (a `shove` ignores it)
    // Soft auto-aim when not locked on: swings snap to a nearby enemy roughly in the intended direction.
    autoTarget: { range: 3.6, cone: 1.75, angleWeight: 1.5 },
    // The zip (pass 408, freeflow: docs/combat-freeflow.md "J, attack"): a ground blow with a foe in reach carries the body
    // into him with the swing and lands on him, whatever the angle ("no empty hits at a crowd"). Pushing a direction, the
    // foe within `range` m (to his body) and `cone` rad of it, scored by distance plus `angleWeight` m a rad (enough that the foe the push points at wins over a nearer one beside
    // it: pass 422's dummy at hand drew the swing off the thug pushed toward); with nothing
    // pushed, the nearest within `range` all round. Only foes within `levelGap` m up or down. The body runs to him at up
    // to `speed` m/s, turned straight at him, and stops `gap` m from his body (or where the blade's box centres, if
    // further); the wind-up's clock waits at its last step until the body arrives, for at most `wait` s. Arrived, it
    // stays put: no slide past him.
    // (pass 453, Batman parity; Aleix: "the reach of the attack is too far, a bit unrealistic, turn it down a little
    // bit") `range` 5.5, was 7.5: still into a foe a few steps off, no longer across half a street.
    // (pass 453, Aleix: "if any enemy is inside my attack range, target it") no cone: every foe within `range` is a
    // target whatever the facing; the push only picks which (`angleWeight`).
    // heldReach / heldCone (pass 485, Shadow of War's magnet): with a direction held and no foe in `range`, a foe up to `heldReach` m
    // further out inside `heldCone` rad of that direction is zipped to, so a gap between two foes is crossed, not walked.
    zip: { range: 5.5, angleWeight: 12, levelGap: 1.6, speed: 20, gap: 0.1, arrive: 0.12, wait: 0.42, heldReach: 1.6, heldCone: 0.5 },
    // The vault (pass 408, docs/combat-freeflow.md "Inputs"): a dash pushed toward a foe whose body is within `range` m and
    // `cone` rad of the push goes over him: the dash passes through his body and the figure arcs `lift` m over it (drawn only).
    vault: { range: 2.6, cone: 0.6, lift: 1.25 },
    // Context moves (pass 454, docs/combat-freeflow.md "Batman parity": Arkham's run-into vault and climb, no key of their
    // own). Pushing into something for `dwell` s that the move clears: low cover (its top no more than `vaultMax` m up,
    // no deeper than `depth` m, our own floor beyond) is vaulted over in at least `vaultTime` s, arcing `clear` m over its
    // top; a ledge with a floor on it up to `climbMax` m is climbed in `climbTime` s plus `climbPerM` s a metre, the pull
    // up taking `pull` of it. The run's speed carries out of a vault, `keep` of the walk out of a climb.
    climb: { dwell: 0.08, vaultMax: 1.35, depth: 1.65, clear: 0.12, vaultTime: 0.4, climbMax: 2.05, climbTime: 0.42, climbPerM: 0.16,
             pull: 0.58, keep: 0.7 },
  },
  // Ground pound visuals (no gameplay effect). Pools are fixed; the oldest effect is reused first.
  groundPound: { maxRings: 6, maxCracks: 6, maxDust: 60, ringTime: 0.45, crackTime: 4, crackFade: 1.5,
                 dustLife: 0.9, shakeTime: 0.2 },
  // Blocking (pass 96): a blow the guard faces does `damageMul` of its damage (chip damage) and `knockMul` of its knock; the
  // guard never breaks, and holds nothing that can't be deflected (a blue wind-up).
  block: { damageMul: 0.15, knockMul: 0.35, hitstop: 0.05 },
  // The deflect (pass 85; it replaced the parry, and keeps its name in code, events and claims): block pressed as a
  // blow lands. The window is anchored to the enemy's swing: it opens `lead` s before the active phase and closes
  // `grace` s into it. A press stays armed for `arm` s, so a press succeeds in [active - lead - arm, active + grace],
  // about a third of a second. Spamming: a press that deflects nothing locks the next `spamLock` s of presses out (a
  // deflect clears it, so a string can be deflected blow by blow). Every deflect opens a light counter;
  // a landed counter ends the string and reels the foe for `counterReel` s.
  // (pass 408, freeflow) The counter: on a foe that is no boss, a tap of the counter key turns a blue blow any time its
  // sign shows (its whole wind-up, `grace` s into the strike), from any side, within `counterRange` m of its body; the
  // foe reels open and the counter strike goes to it at once. A boss keeps the timed deflect (`lead`, `grace`, front only).
  // (pass 453, Batman parity; js/combat.js counterOpen) The counter window is the sign: a person's press counters a
  // blow whose sign shows at that moment and nothing else (no `arm`, no `spamLock`: those stay for a bot's hands and
  // Iron Stance). A foe's sign shows from his wind-up's first frame until `hold` s into the strike; a boss's blue glow
  // from `lead` s before his strike (was 0.13, plus the 0.17 a press stayed armed) until `grace` s into it.
  parry: { arm: 0.17, lead: 0.35, hold: 0.12, grace: 0.05, spamLock: 0.5, reach: 0.6, hitstop: 0.12, counterRange: 5,
           counterReel: 0.5, riposteTime: 1.1, riposteHitstop: 1.6, flashTime: 0.4, shakeTime: 0.22, shakeAmp: 0.08 },
  // The Finishing Blow (pass 100, js/finisher.js; it replaced the posture bar and executions). Each counter that lands
  // cracks the foe's guard, and the cracks stay until the Finishing Blow spends them (or the foe gives up the fight and
  // walks home; Aleix: no timer). The counter that lands on a guard with `cracks` cracks is the Finishing Blow (one
  // crack per accepted counter): the striker runs
  // the `finisher` attack (js/data/player.js), `steps` flash steps through the held foe through its wind-up, each ending `past` m beyond the far edge of its body,
  // then every cut opens at once. Every number of the system is here.
  finisher: {
    // Pass 312 (the combat rework; Aleix: "a timed deflect that breaks posture"): a string deflected to its last blow cracks
    // the guard too, so two whole exchanges (deflect and counter, twice) break it, not three; three cracks (was two,
    // counters alone).
    // Pass 319 (docs/combat-freeflow.md "Kept from the Souls rework" fault 6): every deflect builds posture. A deflected blow fills `deflect` of a crack
    // (the string's last blow a whole one, as before), and a full share cracks the guard. A long string deflected blow by
    // blow breaks a guard sooner than one blow deflected; mashing the guard key gains nothing (the deflect's spamLock).
    deflect: 0.35,
    cracks: 3, steps: 3, past: 1.4,   // the cracks' look: ANIM_SETTINGS.finisherFx (js/finisher-fx.js)
    // Damage: `mul` times `base` for normal enemies (90); `bossMul` times `base` for bosses (24 x 11 = 264, about 8% of a
    // boss's bar, about 9 light blows; was 480, a seventh of a bar: pass 173, PLAN "Last", attacking pays), never above
    // `bossCap` of a boss's bar. A blow that would empty a bar leaves 1 hp until the attack ends; the death, phase change
    // or retreat follows it.
    damage: { base: 24, mul: 3.75, bossMul: 11, bossCap: 0.5 },
    heal: 0.2,           // share of the striker's max health the cuts opening heal (capped at hpCap); (pass 409) 0.2, was 0.08: a takedown heals a chunk
    hitstop: 0.14,       // s the world freezes as the cuts open (with the `finisher` attack's 1.06 s: about 1.2 s in all)
    grace: 0.25,         // s the player stays untouchable after the attack ends
    push: 5,             // knockback (m/s) on a survivor as it is let go
    shake: { time: 0.32, amp: 0.13 },
    camera: { push: 0.32, lower: 0.25, rate: 6 },   // camera moves in by `push` of its distance and looks `lower` m lower
    bursts: { enter: { color: 0x8a1010, count: 26, speed: 5 }, exit: { color: 0xff9040, count: 30, speed: 7 },
              step: { color: 0xffd0a0, count: 10, speed: 3 } },
  },
  // Bonfires are checkpoints: resting keeps dead every enemy killed before it (until the level restarts); everything
  // else, including enemies killed since the last rest, comes back at full health on a rest or a death.
  rest: { range: 2.4, time: 1.6, blockRange: 10, messageTime: 2.0, respawnOffset: 1.2 },
  // Healing with no magic (pass 409, docs/combat-freeflow.md "Healing, no magic"; Aleix: "a heal-by-fighting system"):
  // no flasks. `rally`: health a blow takes stays on the bar as a grey part `hold` s (each new loss adds to it and starts
  // the hold again), then drains at `drain` of the bar a s; each blow the player lands meanwhile wins back `light` of the
  // bar (`heavy` for a heavy, `counter` for a counter), never more than the grey part. `opening`: the first blow landed on
  // a boss reeling from a stun (ES.STAGGER) heals that share of the bar, once a stun. The Finishing Blow's heal:
  // CONFIG.finisher.heal. The one full refill is a lantern (`lantern`).
  // (pass 458, Aleix: "Bosses are too hard ... I cannot keep up with only the passive heal"; docs/combat-freeflow.md
  // "Healing, no magic") each blow landed while grey shows holds it `hold` s again; `bossCounter`: a counter (a parry's
  // answer) landed on a boss heals that share of the bar past the grey; `lastChance`: a boss's killing blow, once a boss
  // (a lantern gives it back), leaves `left` of the bar, the rest grey, the body kneeling and untouchable `grace` s.
  rally: { hold: 4, drain: 0.12, light: 0.05, heavy: 0.09, counter: 0.12, opening: 0.15, bossCounter: 0.05,
           lastChance: { left: 0.1, grace: 1.2 } },
  // The combo (pass 420, docs/combat-freeflow.md "Combo"; Player.comboLanded, js/data/player.js `combo`): each blow the
  // player lands counts, on any foe; a blow taken breaks it, and so does `keep` s with nothing landed. The strikes
  // widen and grow flashier as it climbs (each move's `flow.from`), a finisher comes in by itself after `finisherEvery`
  // plain strikes, and a zip longer than `far` m takes a move made for the distance. `takedown` blows landed since the
  // last takedown ready the stun key's takedown (E: the Finishing Blow on the foe it picks, a crowd foe downed at once).
  // `stun`: s a foe the stun lands on reels open (a shield or an armoured swing no bar to it). `serverSlack`: blows the
  // server may have refused (a lost claim) that it still lets a takedown count. Picked by play (pass 420's Call lines).
  // (pass 458) `stun.brace`: s after its reel a stunned foe stays braced, a new stun glancing off it (Enemy.stunned); the
  // stun counts nothing toward the takedown and wins no health back (resolveCombat).
  combo: { keep: 2.4, finisherEvery: 4, far: 3.2, takedown: 8, stun: { time: 1.5, brace: 2.5 }, serverSlack: 2 },
  // Might (pass 531, Shadow of War's Might meter): 0 to max. Built by landed blows (strike), counters and perfect dodges;
  // spent whole on the Execution (F, Player.takedown) and the Might Blast (G, Player.mightBlast). Unused, it drains at
  // decay a second after decayWait s with no gain; a blow taken costs hurt. blastRadius: the Might Blast's reach (m).
  might: { max: 100, strike: 3, counter: 12, dodge: 10, hurt: 8, decayWait: 6, decay: 4, blastRadius: 6,
    blastDamage: 14, blastPoise: 60, blastKnock: 7 },
  // Lanterns (pass 409, js/lanterns.js): a level's checkpoints. A zone's `lantern` ({ x, z, yaw }: where a death brings the
  // player back) has its post `ahead` m on along its yaw, on the way. (pass 458, Aleix 2026-12-06: no F: it lights by itself
  // once its zone is clear and the player walks up to it, Game.passLantern) it refills health and becomes the checkpoint,
  // with a short camera glide to its flame (`scene`: `time` s, `side` m to the player's flank, `up` m above him, `near` m in
  // toward the lamp, `lamp` m above its floor). `range` (the old F reach) is no longer read. Its look is the
  // level's `story.lantern`, one of `looks` (drawn by js/lantern-view.js): `post` a harbour lamp on a timber post (Corvel),
  // `stone` a moss-grown stone lamp (Mosshorn), `buoy` a striped buoy lamp on a pile (Hook Rock), `bell` a lamp hung
  // under a small bronze bell (Hushfall). `glass`: the flame's colour; `dim` its brightness unlit (seen from afar all the
  // same), 1 lit; `glow` the halo's size (m) lit.
  // (pass 457, note 6: "Lanterns are easy to miss") `far`: its halo never looks smaller than at this many m per m of
  // distance, so an unlit one reads from the approach as a warm point down the way; `pass`: m from its post an unlit one
  // catches as the player walks by (Game.passLantern)
  lantern: { ahead: 1.8, range: 2.6, dim: 0.5, glow: 3.2, flicker: 0.08, far: 0.07, pass: 6,
    scene: { time: 2.2, side: 2.6, up: 2.2, near: 1.2, lamp: 1.2 },
    looks: { post: { wood: 0x4a3222, iron: 0x24221f, glass: 0xffb24a },
             stone: { stone: 0x7c7a6c, moss: 0x4e6a3a, glass: 0xffc05a },
             buoy: { buoy: 0xb8312a, band: 0xe8e0cc, iron: 0x24221f, wood: 0x3e2a1c, glass: 0xffa840 },
             bell: { wood: 0x3a2a1e, bronze: 0x9a7030, iron: 0x24221f, glass: 0xffc870 } } },
  // Loading screen (js/game.js): `time` includes work behind the title card, with at least `readyTime` after preparation,
  // fades out over `fade` s. It carries a level tip and the controller note. (pass 451) `settle`: past its time it stays
  // until `frames` frames in a row have each taken at most `frame` s, at most `max` s more: the first full-size draws of a
  // new level (the GPU's first sight of it) land under the card, not in play.
  loading: { time: 1.4, readyTime: 0.1, fade: 0.6, settle: { frame: 0.022, frames: 3, max: 1 } },
  // Hazard floors (v7.0, a level's `hazards`, js/game.js): the `hazard` event (sound, a flash of the health bar) every `tick` s.
  hazards: { tick: 0.5 },
  // The arena kit (PLAN S3, js/arena-kit.js): walls closing in slide over `close` s unless a shift says; the view's colours.
  // Pass 211: props (r m, kicked at `kick` m/s, slowing by `drag`, still under `stop`, striking at `hitSpeed` or more for
  // `damage`, back `back` s after breaking; drawn as the 'barrel' prop, its look built `lookR` m round), pads (`r` m, `rest` s between throws), traps (`warn` s), ropes (ridden at
  // `speed` m/s, hanging `hang` m under).
  arenaKit: { close: 4, resync: 0.25,
    props: { r: 0.55, lookR: 0.4, kick: 16, drag: 1.4, stop: 0.6, bounce: 0.5, hitSpeed: 4, damage: 90, back: 6 },
    pads: { r: 1.1, rest: 0.6 }, traps: { warn: 0.8 }, ropes: { r: 1.1, speed: 8, hang: 1.9 }, knock: 4,   // knock: a kit blow's shove on a foe
    view: { warn: 0xffd23a, fire: 0xff5a1f, ink: 0x1a1210, wall: 0x1f8f8a, pulse: 1.5, wallH: 1.3, wallT: 0.7,
            prop: 0xc8641e, band: 0x2a1c14, pad: 0x26c6e8, plate: 0x6a2a2a, spike: 0xe8e2d0, belt: 0x3a3f4a, stripe: 0xffd23a,
            rope: 0xe8c890, post: 0x5a4030, beltStripes: 1.5,
            // A burning floor (pass 237): its char's colour and opacity, reaching `spill` m past the rule's edge; its
            // cracks' glow, tiled every `crackTile` m; flames `density` a square metre (at most `maxFlames` a floor) in
            // clumps of `clump` within `clumpR` m, `flameW` x `flameH` m at their full size, `bright`; through the
            // warning up to `warnCatch` of them catch, at `warnH` of their height.
            burn: { char: 0x1a120e, charA: 0.95, spill: 0.8, ember: 0xff6a1c, glow: 0.9, crackTile: 6, density: 0.45, maxFlames: 150,
                    clump: 5, clumpR: 0.9, flameW: 0.8, flameH: 2.4, bright: 0.9, warnCatch: 0.35, warnH: 0.4 } } },
  // The Story frame (PLAN S2, js/story-run.js), the title's Story since pass 262: its own save and the cutscenes seen on
  // this device; New starts `first`. saveVersion 2 (pass 262): saves of the greybox frame, and the old road's
  // (its own key, combatArena.story, unread since pass 373), are dropped as the old Story left the title (PLAN S4). saveVersion 3
  // (pass 409, freeflow): the checkpoint is the last lantern lit, no flasks (docs/combat-freeflow.md "Healing, no magic"). `foes` (pass 266, Aleix: the foes "are flies ... make
  // all enemies way harder overall, don't touch the boss"): every foe of a Story level but its boss (a boss def, a `boss`
  // placement, or the level's `story.boss`) fights at these shares on top of its zone's `might`: its blows' damage, its
  // pace (recoveries, idle gaps, a little of its wind-ups), its idle gaps' speed (`rest`) and its health. Story's alone:
  // Boss Rush never meets it (Game.onRoad, storyFoeMight). Pass 272 (Aleix: "don't nerf the player, give the normal enemies a
  // way higher minimum hp"; "too easy to just spam attack"): a foe's bar is at least `foes.minHp` (5 of the player's lights)
  // and its poise at least `foes.minPoise` (4 lights in a row to stagger it, not each one), and no blow in a Story level
  // takes more than `blowCap` of a full player bar ("a forward thrust ... does more than half my health"). The result shows `resultDelay` s after the last zone falls; its rank scores time and damage
  // against the level's par (1 at or under par, 0 at `parSpan` times it), averaged, then the first of `ranks` reached.
  // saveVersion 5 (darkening, 2026-12-09, docs/darkening/PLAN.md): the story's text darkened (STORY.md, the scene lines,
  // the lessons), so saves and seen-cuts are dropped with the old tone.
  storyRun: { saveKey: 'combatArena.storyRun', seenKey: 'combatArena.storyRun.seen', saveVersion: 5, abilityToast: 4, first: 'gull-rock',
              foes: { damage: 1.3, pace: 1.25, rest: 1.4, health: 1.25, minHp: 150, minPoise: 80 }, blowCap: 1 / 3, resultDelay: 1.6, glide: 1.1, parSpan: 2, goalLock: 3, wayRise: 4, skipBeat: 0.6,   // glide: a cutscene's camera back to play (pass 283); goalLock (pass 392): m a scene's goal may lie from the foe locked on and keep the lock; wayRise (pass 455): m above the player wayOn looks for the way on's floor; skipBeat (pass 455): s before interact skips a first viewing
              ranks: [['S', 0.9], ['A', 0.72], ['B', 0.52], ['C', 0.3]], fallback: 'D' },
  // (pass 389) A level's chase (js/story-chase.js, its `story.chase`): its hunter shows and holds `show` s (the tell), lowers
  // its head `windup` s before each charge, charges at the chase's `burst` m/s `overshoot` m past where you stood (at most
  // `rushTime` s), and catches you within `reach` m (x its scale share of `reach`) and `high` m up, for `damage` of your bar
  // and a `knock`; it turns `turn` s between charges, gives up once you have opened `lose` m on it (since it came closest) or after hunting `hunt` s, sniffs `sniff`
  // s at a hiding place, and fades over `fade` s as it leaves. A jump escapes a charge once `clear` m off the floor.
  // (pass 394) A player's blow within `glance` m of it glances (`glanceBurst` sparks, a guard's clang): it is not fought
  // in a leg. Each escape leaves a lime print on the floor, the newest `prints` kept.
  // (pass 396) Its notices (warn, glance, hidden) hold `told` s on screen: read while running.
  chase: { show: 1.4, windup: 0.75, overshoot: 7, rushTime: 2.4, reach: 2.2, high: 2.6, damage: 0.3, knock: 9, turn: 0.9,
           lose: 12, hunt: 16, sniff: 1.8, fade: 1.2, clear: 0.35, glance: 4.2, prints: 12, told: 5,
           glanceBurst: { color: 0xf4f8ff, count: 26, speed: 6.5 },
           // (pass 456) its comings and goings (js/story-chase.js): quake s unseen, a leap in from burstFrom m over burstTime s;
           // call s turned away, then bounds at bound m/s, hop m high every boundLen m, fading once goneAt m off
           // its quake and landing shake the screen in full at its side, fading to nothing `shakeNear` m off
           arrive: 1.3, burstFrom: 9, burstTime: 0.55, call: 0.9, bound: 12, hop: 1.1, boundLen: 5, goneAt: 44, shakeNear: 40,
           shake: { quake: 0.1, land: [0.3, 0.14] }, quakeBurst: { color: 0x6a5a40, count: 18, speed: 3 }, landBurst: { color: 0x7a6a48, count: 34, speed: 5 } },
  // Bolts (js/projectiles.js): a pool of `max`, each `length` m, leaving the bow at `muzzle` of the archer's
  // height and aimed at `aimAt` of the target's; gone after `life` s. Speed, arc and size are per attack.
  projectile: { max: 24, length: 0.7, color: 0x8a7458, glow: 0xffd8a0, glowSize: 0.6, muzzle: 0.72, aimAt: 0.6, life: 4 },
  // Death: the world slows to a stop, YOU DIED fades in, then the player returns to the last bonfire.
  // The overlay's CSS timings are set from these numbers at load, so they always line up.
  death: { slowTime: 1.4, respawnDelay: 4.8, textDelay: 0.6, textFade: 2.2, hintDelay: 2.6 },
  debug: { slowMo: 0.25 },   // developer builds (#dev): F6 runs the game at this speed
  restartConfirmTime: 2.2,   // R must be pressed twice within this time to restart mid-fight
  // `reel` (pass 453): m a countered foe that is no boss reels clear of the player (Enemy.reelReach), unless its def
  // sets its own: its figure thrown back never draws inside the one who countered it.
  // `lightHitstop` (pass 523): a light blow that lands in solo play pauses only its attacker and the body it struck, for at
  // most this long (s); the world, bystanders, particles and the camera keep moving. Heavies, parries, counters, finishers
  // and blocked blows keep the whole-world pause.
  enemy: { reel: 0.6, hitstopScale: 0.0022, hitstopBase: 0.05, hitstopMax: 0.16, lightHitstop: 0.04, knockFriction: 7, accel: 14,
           windupTrack: 0.7,   // fraction of the wind-up during which the enemy still turns
           counterArc: 1.0,    // a counter stance (a hit's `counter`, pass 55) turns blows from within this many rad of its front
           firstDelay: [0.6, 1.0],   // delay before a fresh enemy's first attack (an enemy can override)
           // Anti-mash (pass 85): `hits` player blows each within `gap` s of the last and a boss breaks off with its
           // quickest attack that reaches within its range + `reach` m (an area attack counts `areaBonus` s quicker), even
           // from `recoverCut` of the way through a recovery.
           // Every other foe too (Aleix, 2026-12-04: "Repeated attacks should be punished, enemies should not ... just let
           // themselves get cooked"): `foeHits` such blows land, the next from its front is turned like a guarded blow (the
           // clang the tell) and it answers at once with its quickest attack. A pause, a heavy or a counter still lands.
           mash: { hits: 6, foeHits: 3, gap: 1.0, reach: 0.5, areaBonus: 0.15, recoverCut: 0.35 },
           // Punishing (pass 308, the combat rework): a free foe (chasing, facing the player within `arc` rad, the turns
           // allowing it) whose quickest attack reaches within its range + `reach` m answers a player's blow in its
           // follow-through or recovery at once, cooldown aside: `chance` per blow for a foe, `bossChance` for a boss.
           punish: { chance: 0.5, bossChance: 0.4, reach: 0.6, arc: 1.0 },
           // Hit reactions (pass 312b): a heavy-tier blow that leaves a foe's poise whole reels it `heavyFlinch` x its
           // flinchTime and adds `heavyPush` x the blow's knock (spacing); a light one is the plain flinch.
           react: { heavyFlinch: 1.8, heavyPush: 0.6 },
           // Hyper-armour on a committed swing (pass 316; Aleix: "foes not dumb"): from `from` of a wind-up and through the
           // strike (a string's later blows throughout), a light blow lands its damage but neither flinches, staggers nor wears
           // its poise: it keeps its swing, so trading blows is a choice. A heavy-tier blow that breaks its poise staggers it,
           // and before `from` any blow flinches it out of its wind-up (hitting first wins). Its body only rocks `recoil` x.
           armour: { from: 0.3, recoil: 0.35 },
           // The bosses answer the new moveset (pass 90, PLAN.md rework item 4), every boss everywhere: its idle gaps run
           // `rest` times as fast and its follow-ups come as at `chain` times its pace (Enemy.rest / chain, which Boss
           // Rush's modifiers multiply). Wind-ups, strikes and recoveries keep their own timing: every tell stays as told.
           // Pass 96: 1.3 and 1.4 (were 1.15 and 1.25), as only heavy blows stagger the player now and a block never breaks.
           // Pass 319 (the combat rework, fault 7): 1.15 and 1.25 again, as the player's blows are slower (a string's hit every
           // 0.58 s, was 0.38): the duel's gaps breathe at the player's new pace; foes still punish a recovery (CONFIG.enemy.punish).
           press: { rest: 1.15, chain: 1.25 },
           // Every boss's blows, bolts and fires deal this share of their own damage, everywhere (pass 173, PLAN "Last": a
           // full-health player falls to 3-4 clean boss hits early in a run; as the player's own blows rose 1.9x).
           bossDamage: 1.25,
           attackFacing: 0.4,        // must face the player within this angle (rad) to start an attack
           deathFade: 2.0, poiseResetTime: 5,
           riseTime: 1.5, leapVelocity: 6.5, leapSpeed: 6.5, leapTime: 0.5,
           raiseReach: 1.8,     // (pass 436) m from a mending body a `raise` foe stands over it to raise it (js/foe-moves.js)
           ambushHop: 2.4,      // (pass 252) a zone's ambusher springing down onto its `drop` rises this many m first, over its cover
           patrolSpeedMul: 0.42, returnSpeedMul: 0.8, homeArrive: 0.6,
           // (pass 407) a foe walking home that gets no nearer for this many s (it walks straight, so another floor or a wall
           // between holds it forever and its fight is never won) is set back at home
           returnGiveUp: 4,
           transition: 3,       // a refilled boss phase's kneel (s) when its phase sets no `transition`
           retreatSpeed: 24,    // a `boss.retreat` leap's top speed (m/s) when it sets no `speed`
           followReach: 1,      // `flank` / `behind` follow-ups reach this many m past the attack's range
           // A ground ring after a leap's landing (v7.51.1): it opens at least a roll (`player.rollTime`) plus this many s
           // after the landing opens, so a roll through the landing ends in time for a second roll through the ring.
           ringAfterLanding: 0.14,
           // A ground ring's hit is active as long as the ring spreads, but the blow that starts it lands at once: its
           // strike pose plays over the first this many s of the active phase (js/attack-anim.js, v7.64.0).
           ringStrike: 0.1,
           holdCreep: { slow: 0.25, cap: 0.6 },   // a hit's hold.creep (js/enemy.js creepTime): s to slow to the creep; most of the wind-up's rest it may creep through
         },
  // Seams in the floor (pass 47, Oswin; a hit's `seam` / `erupt`, js/enemy.js noteSeams): at most `max` stay open (the
  // oldest closes); each erupts as a wall of fire `width` m wide and `height` m tall along it; `callAt` open seams let an
  // attack with `when: 'seamed'` be chosen; an erupting hit's wind-up (the seams' tell, js/ember-seams.js) is at least
  // `minTell` s.
  seams: { max: 6, width: 1.4, height: 3.2, callAt: 3, minTell: 1.1 },
  // Fires on the floor (pass 63, the Pillager Captain; a hit's `fire`, js/enemy.js noteFires and burnInFires): at most
  // `max` burn per enemy (the oldest goes out); each hurts only once it has caught, `kindle` s after it is laid (time to
  // roll out of one laid under you); one may burn at most `maxTime` s and `maxDps` a second.
  groundFire: { max: 14, kindle: 0.35, maxTime: 12, maxDps: 30 },
  // The storm (pass 48, Mother Agathe; a hit's `bolt`, Enemy.noteBolt): its mark follows the target for the first `lock`
  // of the wind-up (unless the attack's tracking says otherwise), and a bolt's wind-up is at least `minTell` s (validated).
  storm: { lock: 0.55, minTell: 0.9 },
  // Astral prisms (a hit's `prism` / `prismFire`, js/enemy.js notePrisms & notePrismAim): at most `max` float in the
  // arena at `flyHeight` m (oldest shatters past `max` or `life` s). A `prismFire` hit tracks the target for `lock` of
  // its wind-up (at least `minTell` s total) then locks rigid and fires piercing lances `width` m wide, `height` m tall,
  // `beamLen` m long. `callAt` active prisms unlock `when: 'prismed'`. Landing a Counter shatters all active prisms.
  prisms: { max: 4, width: 0.95, height: 3.0, beamLen: 24, callAt: 2, lock: 0.46, minTell: 1.05, flyHeight: 1.55, life: 24 },
  // A hit's `burrow` (pass 50, the Kindling Tree): its heave stops `near` m short of the player's body (it rises beside
  // them, not in them), and holds still over the spot it will rise from for at least `minTell` s before the rise (validated).
  burrow: { near: 2.0, minTell: 0.6 },
  // Every area attack fair on its own (pass 93, PLAN.md rework item 4; areaHit in js/enemy.js, checked by js/validate.js,
  // drawn by js/area-marks.js). A ground area hit reaching `reach` m or more from its owner: the floor shows its whole
  // reach from the start of its wind-up (a later hit's from the strike before it), at least `tell` s before it strikes
  // (its wind-up never quickens with Boss Rush's pace);
  // the body rises into its wind-up pose over the first `held` of the wind-up and holds it, shaking, until the strike;
  // any but a ring or a disc centred within `offset` m of the body stops turning at least `locked` s before it strikes; it never
  // moves under its mark (no step, blink or lunge); and no spot stays under it longer than `dash` of a dash's i-frames,
  // so a dash on it always gets through. The leap slams keep their own rules (Aleix: unchanged).
  area: { reach: 3, tell: 0.9, held: 0.5, offset: 1, locked: 0.4, dash: 0.75 },
  // Deflecting (pass 93, PLAN.md 248e544): a boss's attack that no guard press deflects (`noParry` or `rollOnly`) is a
  // ground area hit, a grab (`seize`, `pull`), a leap, a shot, a wall of fire, or one of at most `bigMoments` moves (by
  // name, its learned form included) in each phase: everything else can be deflected. Its wind-up glows blue (js/rig.js).
  undeflectable: { bigMoments: 2 },
  // How a boss moves (pass 93, PLAN.md rework item 4, js/enemy.js): on one pace with its timings. Its walk, turns and
  // tracking run at (pace / CONFIG.pace.boss)^`pace` times its own, from `floor` to `max` (Enemy.moveRate). More than
  // `close.beyond` m past where it holds, it runs in at `close.mul` times its walk, and holding, it steps in to strike
  // `close.approach` times as often (and at its move rate). Holding alone (no place in a crowd),
  // it circles the player at `circle.speed` of its walk, turning back every `circle.flip` s. When its player dashes, for
  // `respace.time` s it walks `respace.mul` times as fast and turns `respace.turn` times as fast to take its distance
  // again. An attack with a blow dashed through (a perfect dodge) that landed on no one: its recovery plays
  // `dodged.recovery` times as long, and it breaks off no mashing until it is over. Not the leaps (Aleix: as they are).
  bossMove: { pace: 0.5, floor: 0.8, max: 1.6, close: { beyond: 3, mul: 1.5, approach: 1.6 }, circle: { speed: 0.45, flip: [1.6, 3.2] },
              respace: { time: 0.7, mul: 1.4, turn: 2 }, dodged: { recovery: 1.35 } },
  // Pace (v7.65.0): no enemy or boss scales with the number of players, anywhere; a group of four meets the boss a solo
  // player does. What a boss changes is its pace (Enemy.pace, 1 = its own data): its recoveries play and its idle gaps
  // run out `pace` times as fast, and each follow-up's chance becomes 1 - (1 - chance)^pace, so strings run longer.
  // Strikes keep their own timing. Wind-ups quicken only past the base pace and only gently, (pace / boss)^`tell`, and
  // never below `tellFloor` of their own length: the same tell, a little sooner (10% by fight 10, 20% by 15, 27% by 20,
  // the floor only from about fight 40).
  // `boss` is 1: since pass 54 every boss's own data is its 1x (PLAN.md track B item 10), tuned so the test bot alone
  // finds each about as hard as the rest (tools/rush-curve.cjs bosses), and Story and Practice fight it there too, with CONFIG.enemy.press.
  // Boss Rush's curve (pass 90; settled in pass 168, PLAN.md Later: no wall, ever, slowly harder every fight): the warm-up's
  // first `warm` fights run from `warmFrom` up toward `boss`, reached at fight `warm` + 1; after `won` fights from there,
  // pace = boss x (1 + rise x (e^((min(won, steady) - warm) / scale) - 1)), and past `steady` fights won the same step
  // every fight (the curve's slope there), at most `max`, which no run reaches: x1.2 by fight 10, x1.6 by 15, x2.5 by 20,
  // +0.3 a fight after, x8.4 at fight 40; never more than 11% faster than the fight before. Measured alone (tools/rush-curve.cjs
  // runs, 24 runs each, docs/scorecard/now/rush-curve.md): a new player (the default bot) falls around fight 5, a skilled
  // one with no abilities around 11 (was 9), with a strong kit around 22 (was 17), none past 34. Pass 90's curve (x2.8 by
  // fight 15) was a wall for a strong kit at fights 13-15. It depends on the fights won alone: never on health, damage or
  // the team's size.
  // Pass 173 (PLAN "Last", the balance pass): rise 0.2 (was 0.165) and the warm-up from 0.9 (was 0.85), with the
  // player's blows 1.9x and the bosses' 1.25x (CONFIG.enemy.bossDamage): docs/balance/README.md.
  pace: { boss: 1, rise: 0.2, scale: 6.5, steady: 20, max: 12, tell: 0.25, tellFloor: 0.6, warm: 4, warmFrom: 0.9 },
  // Swift kill (v7.69.0): each Boss Rush fight has a par, the fight-length target: `par` s at the base pace, growing with
  // the curve's pace and by `pair` for each boss past the first, at most `max` s. The HUD shows it beside the fight's
  // clock. A fight won under par adds `extra` choices to that fight's ability offer.
  // The run's shape (pass 73, PLAN.md item 11): `par` is the warm-up's (CONFIG.pace.warm fights, a little slower);
  // after it, `late` s, for every boss at its whole health. And par follows the kit: it is divided by 1 + the party's
  // might, each ability held adding `might[rarity]` for each of its levels (the mean over the party), so every kit has
  // to fight for a swift kill (the test bot alone: about one fight in three, tools/rush-curve.cjs runs). Pass 76: a
  // legendary weighs 0.18 (was 0.12): the kits that kill fastest hold two. Pass 174: `late` 80 (was 100), as blows
  // and counters that pay (passes 173-174) made the skilled bot swift in 9 fights of 10 after the warm-up.
  swift: { par: 45, late: 80, pair: 0.5, max: 120, extra: 1, might: { common: 0.03, rare: 0.06, legendary: 0.18 } },
  // Endless (pass 65, PLAN.md track B item 5): a Boss Rush run goes on until everyone falls. Every fight draws from every
  // boss (since 2026-11-21, Aleix). `warmHealth`: any boss's share of its health in the warm-up's fights (CONFIG.pace.warm),
  // one entry a fight, climbing to whole (Aleix: "making the very first few bosses have lesser stats"; pass 458: raised from 0.55-0.85 as the boss heals eased the warm-up; it was 0.45 to 0.7
  // for five easier bosses only). No boss comes back until every boss has come,
  // and never twice in a row. Every `crowned`th fight is Crowned (its win offers `crownedOffer` abilities, one of them a
  // legendary); from fight `pairFrom`, every `pairEvery`th fight brings two bosses at once (never a Crowned one). From fight
  // `mods[0]` a fight carries one modifier (RUSH.modifiers), one more from each later entry; a Crowned fight one more still.
  // `pairRest`: two bosses at once rest this much as fast between attacks as one alone (below 1: longer rests), so a pair
  // is a step up, not a wall (tools/rush-curve.cjs pairs). `pairHealth` (pass 67): each boss of a pair has this share of
  // its own health, every bar of it: at 0.5 a pair holds about one boss's health between two sets of blows.
  // Measured alone (SKILLED, docs/scorecard/endless-pass67.txt): a skilled bot's median run went from fight 7 to 12.
  // `pairTurns` (pass 168): a pair's bosses take turns, neither starting an attack while the other winds up or strikes
  // (js/crowd.js): Aleix fell in a pair in 7 of his 10 recorded runs, 29% of pair fights against 2% of the rest. Taking
  // turns, a pair rests at `pairRest` 0.5 (was 0.35): the skilled bot falls in about one pair in eight, as in the fights
  // beside it. `mods` 8, 16, 26 (were 8, 14, 20): the third modifier no longer lands with fight 20's pace (pass 168,
  // docs/scorecard/now/rush-curve.md). `settle` (pass 168): each boss's share of its health in the fights right after the
  // warm-up, one entry a fight (fights 5, 6, 7), so health climbs to whole: the default bot fell at fight 5 in half its
  // runs, against one in ten at fight 4. `longest`: a bound on a run's fights for the draw; the curve makes it unreachable.
  // Pass 173: `settle` emptied (whole health from fight 5): with fights half as long, the new player no longer fell there.
  // `mightBlows` (pass 174, PLAN "Last": the curve rises to meet a strong kit): a boss's blows grow by this much for each
  // point of the party's might (kitMight, CONFIG.swift.might): a skilled bot with two legendaries reached the 40-fight
  // cap in 38 runs of 60 without it. No kit, no change.
  // `mightHealth` (pass 191, PLAN Now 6): a boss's bars grow by this much for each point of the party's might (rushBars),
  // and its par with them (rushPar): with a grown kit, the skilled bot fitted to Aleix's replay won fights past 10 in
  // 32-44 s (his: about 36 s), under the 45-90 s target. Sweep, 30 runs each, KIT=strong: 0.4 gave 48-56 s and 3 runs
  // of 30 at the 40-fight cap, 0.6 gave 56-62 s with a median of 26, 0.8 gave 61-68 s and a median of 22.
  // `mightStep`, `mightCap` (pass 192, Aleix: "fairly gradual and not very noticeable"): the bars move toward that goal
  // at most `mightStep` a fight (rushGrowth) and never past `mightCap`: a legendary had grown them 8-10% at one pick.
  // The blows took up some of it: `mightBlows` 0.25 -> 0.35, the strong kit's median 25 (docs/balance/README.md).
  // `mightLate`, `mightLateFrom` (pass 193, backlog cut of pass 174): past `mightLateFrom` fights won, the kit's share
  // of the blows grows by `mightLate` more each fight (rushBlows), so a strong kit's long runs end before the 40-fight
  // cap while its middle stays as it was; `mightBlows` back to 0.25. Strong kit, 60 runs: median 25 -> 28, at the cap
  // 3 -> 1 (docs/balance/README.md).
  endless: { warmHealth: [0.8, 0.9, 1, 1], crowned: 5, crownedOffer: 4, pairFrom: 9, pairEvery: 5, pairRest: 0.5, pairTurns: true, pairHealth: 0.5, settle: [], mods: [8, 16, 26], longest: 999,
             mightBlows: 0.25, mightHealth: 0.6, mightStep: 0.03, mightCap: 1.35, mightLate: 0.15, mightLateFrom: 25 },
  // The kill moment (v7.69.0), drawn only: when a Boss Rush fight's last boss falls, its death and the effects play at
  // `slow` of their speed for `time` s (the simulation and the other players run on), `embers` embers burst from it
  // (a third as many under reduced motion, which also skips the slow), and "Boss n down" stands until the pick.
  killMoment: { slow: 0.3, time: 1.1, embers: 70, emberSpeed: 7 },
  // A perfect dodge alone (pass 85, js/dodge-moment.js): the world runs at `slow` for `time` real s; `burst` sparks.
  dodgeMoment: { slow: 0.35, time: 0.35, burst: 14 },
  // Boss Rush's abilities (v7.75.0, `ABILITIES` in js/data/abilities.js, js/abilities.js): after each fight but the
  // last, every player is offered `offer` abilities and keeps one for the rest of the run. One already held comes back
  // as its next level; one at its last level never comes back. The next fight waits until everyone has chosen, or
  // `pickTime` s; a player who hasn't chosen by then gets the first offered. Each card's rarity is drawn by `weight`,
  // plus `grow` for each fight won (rarer as the run goes on); a rarity with nothing left to offer gives way to the
  // others. `levels`: how many levels an ability of that rarity has (a legendary one: Aleix). Any number of legendaries, by anyone (v7.160.0).
  // A swift kill's extra card (CONFIG.swift) is never common. Once everyone has chosen, the pick stays up `pickHold` s
  // after the last choice (Aleix, 2026-11-14: see what you took, and read the others), never past `pickTime`.
  // Pass 73 (PLAN.md item 11): every run opens with one free pick of `first` (rarities) before fight 1: rares since pass
  // 96 (Aleix: the start was a struggle until the abilities came).
  abilities: { offer: 3, pickTime: 30, pickHold: 2, first: ['rare'],
    // The number keys' abilities (js/abilities.js ABILITY_KEYS): the points each landed blow gives every key (`hit`,
    // `skill` more for a finisher, a full charge or a riposte), each deflect, perfect dodge and Finishing Blow. A press
    // strikes the locked enemy, else the nearest, within `range` m of its holder's body. The server takes a press with
    // at least 1 - `slack` of the charge it counted (a claim it refused is a point the browser still counted). A bot
    // presses a full key with its foe within `botReach` m (Guard's heal under `botHeal` of its bar, its stance at a wind-up).
    press: { gain: { hit: 1, skill: 2, deflect: 3, dodge: 3, finisher: 6 }, range: 18, slack: 0.25, reachSlack: 1.5, botReach: 6, botHeal: 0.6 },
    // `story` (pass 159, Story's four): given on the road in Story, never offered in a pick nor held in a crate.
    rarity: { common: { levels: 4, weight: 75, grow: 0 }, rare: { levels: 3, weight: 22, grow: 1.2 }, legendary: { levels: 1, weight: 3, grow: 0.25 },
      story: { levels: 1, weight: 0, grow: 0, given: true } },   // `given`: never in a pick, a crate or the Abilities page
    // A plain common (a bare number, `plain: true`) is drawn at `plainWeight` of another common's chance (PLAN.md item 6).
    plainWeight: 0.5,
    // The effect commons (design/abilities, batch 2): a dash passes an enemy when its path comes within `pastGap` m of
    // the body's edge between its ends (Spark Step); a dash attack's cut opens again `lateCut` s later (Petal Cut); a
    // perfect dodge's afterimage strikes `imageDelay` s after it, if the enemy is within `imageReach` m of where the
    // holder stood (Echo Step); a jump with an enemy within `whirlRadius` m whirls dust round the take-off (Dust Devil).
    // Batch 3: thorns prick an enemy whose blow on the guard came from within `thornReach` m of its body (Thorn Guard);
    // a cracked guard's shards cut `shardDelay` s after the crack (Shatter Guard).
    // Mirror Shard: a deflected bolt's way back takes its distance / its speed, at most `reflectMax` s.
    commons: { pastGap: 1.2, lateCut: 0.35, imageDelay: 0.15, imageReach: 2.8, whirlRadius: 2.4, thornReach: 3.5, shardDelay: 0.12, reflectMax: 1.5 },
    // Counterstep (Player.flashBehind): a perfect dodge of an attacker within `range` m of its body steps its holder to
    // `gap` m behind that body, round it in `time` s, untouchable.
    flashBehind: { range: 6, gap: 1.2, time: 0.12 },
    // Legendaries I (pass 151): Storm King's bolts fall on a ring `gap` m off the crowned enemy's body, each hitting all
    // within `reach` m of its point; Gale Crescent's cage cuts first `lead` s after its blow, everything within `reach` m
    // of the caged body's edge. An enemy a hold has just let go (Time Rift) rests `holdRest` s before another can stop it.
    crown: { gap: 1.5, reach: 2 }, cage: { lead: 0.2, reach: 1.2 }, holdRest: 3,
    // Ultimates I (pass 156): s from the press to each one's first blow (Cataclysm's burst, the Lance landing, the first
    // petal, the storm's first tick); the storm's middle follows its enemy at up to `follow` m/s; a pinned enemy turns
    // at `pinTurn` of its own rate.
    // Ultimates II (pass 157): Great Wave crashes `wave` s on, Sky Blade drops `sky` s on and hits all within `skyRadius` m
    // of its point, Black Star flies `star` s and draws small enemies in at `pull` m/s, a Phoenix Dive pass burns all
    // within `diveReach` m of the boss's edge.
    // Ultimates III (pass 158): World of Ink's echo lands `inkDelay` s after the blow; Severance cuts `cut` s on, a line
    // `cutLength` m each way of its holder, `cutWidth` m either side; Colossus swings `giant` s on over a `giantArc` degree
    // arc; Ash Legion's lane starts `legionBack` m behind its holder, `legionLength` long and `legionWidth` wide, its
    // first blow `legion` s on.
    ult: { quake: 0.45, beam: 0.55, lotus: 0.45, tempest: 0.5, follow: 8, pinTurn: 0.5, wave: 0.95, sky: 1.1, skyRadius: 3, star: 0.35, pull: 3, diveReach: 1.5,
      inkDelay: 0.25, cut: 0.75, cutLength: 40, cutWidth: 1.2, giant: 1.15, giantArc: 150, legion: 0.55, legionBack: 6, legionLength: 26, legionWidth: 6 },
    // Story's four (pass 159): Scarlet Draw's band opens `scarf` s after the press, `scarfWidth` m wide; the Bell of
    // Waking's first toll (the kneel) `bell` s after it; the Seven strike all together for `together` times a founder's blow.
    story: { scarf: 0.55, scarfWidth: 1.6, bell: 1.0, together: 3 },
    // Phoenix Dive's flight (Player.diveStart), s and m: a crouch of `burst`, up `rise` m in `up`, then each dive `dive`
    // long through the boss from `past` m beyond its far edge, a turn of `gap` between, the landing `land`; untouchable
    // from the burst to `grace` after the landing. The server's passes keep the same clock.
    phoenix: { burst: 0.25, up: 0.2, rise: 4, dive: 0.3, gap: 0.12, past: 3, land: 0.21, grace: 0.2 },
    // Legendaries II (pass 154): Hundred Suns' sheets run `length` m out of the finished body's edge, `width` m either side
    // of their cut; Fourfold's threads reach the other keys `delay` s after the Ultimate's press.
    suns: { length: 8, width: 0.75 }, refill: { delay: 0.3 },
    // Batch 5's rares: Moonfall Cut's crescent cuts `reach` m ahead of its holder, `width` m either side of their facing;
    // the server takes Iron Cyclone's string heavy no sooner than `gap` s after the last (the shortest string); Hunting
    // Call's mark waits `keep` s for its holder's blow.
    crescent: { reach: 3.5, width: 1.2 }, cyclone: { gap: 1.2 }, mark: { keep: 4 },
    // Echoing Blade's echoes wait `keep` s for their blows and each lands `delay` s after its blow; Overcharge's key fills
    // on past full up to `most` of its charge more.
    echo: { keep: 6, delay: 0.15 }, overcharge: { most: 1 },
    // Batch 6's strikes: Frost Spike's line is `width` m either side, its front running at `speed` m/s; Stone Fist and
    // Rising Fang erupt `delay` s after the press at the spot their enemy stood, wounding what is within `radius` m of it;
    // Thunderclap's cone is `angle` degrees wide.
    spikes: { width: 1.2, speed: 24 }, fist: { delay: 0.3, radius: 1.8 }, risingFire: { delay: 0.25, radius: 1.5 }, clap: { angle: 70 },
    // Batch 7's strikes: Sparrow Flurry's thrusts spread over `time` s at an enemy within `reach` m; Whirl Drill's first
    // grind `lead` s on; Shadow Stitch's first stab `lead` s on, then every `every` s; Spinning Blade flies `past` m beyond
    // its enemy and back in `time` s, cutting `width` m either side of its path; Three Shadows cut `lead` s on; Quick Draw's
    // stance lasts `stance` s, its line `width` m either side opening `beat` s after the draw. A held strike (the flurry, the
    // stance) ends when its holder moves more than `rootSlip` m from where it pressed (a dash) or is hurt.
    flurry: { reach: 3.5, time: 1 }, drill: { lead: 0.15 }, stitch: { lead: 0.2, every: 0.15 }, boomerang: { time: 0.8, past: 2, width: 1 },
    clones: { lead: 0.3 }, iai: { stance: 0.5, beat: 0.35, width: 1.2 }, rootSlip: 0.8,
    // Guard I (batch 8): Unbroken holds its holder's health at `undying.floor` at least; a teammate standing in another's
    // Still Water heals `shared.pool` of the holder's rate; at most `pools` pools at once (one a player); the server takes a
    // vanish or a pool pressed on `slack` s more than its time (a pose's lag).
    undying: { floor: 1 }, shared: { pool: 0.33 }, pools: 4, guardSlack: 0.5,
    // Guard II (batch 9): Mirror Ward bounces `share` of the blow times `reflect.mul`; Ash Husk steps its holder `husk.step`
    // m back (a knock, CONFIG.player.knockFriction) and leaves a husk `husk.body` m round and `husk.height` m tall that bursts on
    // every enemy within `husk.radius` m; at most `domes` Moon Domes at once (one a player); Hourglass keeps a place every
    // `rewind.every` s, `rewind.slots` of them, and glides back over `rewind.glide` s; Binding Seal's attack recovers
    // `seal.recover` s longer.
    reflect: { mul: 3 }, husk: { step: 1.6, body: 0.5, height: 1.8, radius: 2.5 }, domes: 4,
    rewind: { every: 0.1, slots: 41, glide: 0.35 }, seal: { recover: 0.4 },
    // Summons (js/abilities.js summonStep): each kind stands `gap` m off its enemy's body, `flank` rad round from the
    // side away from its holder (+ toward the enemy's left), and runs there at up to `speed` m/s. It has arrived
    // `arrive` s after it is called (one that `rises` comes up where it will stand; the others run there); a hound,
    // a guardian or a lancer strikes from `reach` m off the enemy's body. With no enemy within `near` m
    // of its holder it stands `side` m to their right. While it draws an enemy, that enemy fights a body of `radius` m
    // and its kind's `height` m (sight lines, shots aimed at it). Batch 10: a kind's own `arrive` overrides the shared one;
    // `from` (the lancer): it starts `from` m off the enemy on its holder's side, `fromTurn` rad round, stands `hold` s as it
    // forms, then charges in; `orbit` (the fox): its flank turns on at that many rad/s, so it circles the enemy; `perch`
    // (the lantern): it floats `side` m to its holder's left and `lift` m up, and shoots from up to `reach` m, each
    // fireball flying at `shot` m/s.
    // `spread` (PLAN R3): turns (rad) added to a kind's flank for a second, third and fourth holder's summon of that kind,
    // so two players' hounds never stand in one spot (abilities.js spreadFor); the first is 0.
    summons: { arrive: 0.7, near: 16, side: 1.4, radius: 0.5, spread: [0, 1.6, -1.6, 3.1],
      twin: { gap: 1.1, flank: 0.85, speed: 14, height: 1.8, rises: true }, hound: { gap: 0.6, flank: -1.25, speed: 10, height: 1, reach: 1.3 },
      guardian: { gap: 0.7, flank: 1.75, speed: 4, height: 2.3, reach: 1.5, rises: true },
      lancer: { gap: 1.3, flank: -0.4, speed: 16, height: 1.9, reach: 2.2, arrive: 1.1, from: 12, fromTurn: 0.6, hold: 0.4 },
      fox: { gap: 1.4, flank: 0, speed: 12, height: 0.6, reach: 1.6, orbit: 2.2 },
      lantern: { gap: 0, flank: 0, speed: 9, height: 0.6, reach: 18, perch: true, side: 0.7, lift: 1.9, shot: 14 },
      // Batch 11 (pass 144): `head` (the crows): drawn round the enemy's head; `alt` (the hawk, the owl): drawn circling
      // that many m over its place; `dive` (the hawk): each strike flies that many s from its circle before it lands;
      // the owl's mark lasts `markLife` s unburst. The archer rises where it stands and shoots at `shot` m/s.
      crows: { gap: 0, flank: 0, speed: 16, height: 0.6, reach: 1.5, orbit: 1.4, head: true },
      archer: { gap: 8, flank: 2.5, speed: 6, height: 2.1, reach: 20, rises: true, shot: 40 },
      hawk: { gap: 1, flank: -0.8, speed: 18, height: 0.8, reach: 2, alt: 7, orbit: 1.2, dive: 0.35 },
      owl: { gap: 0, flank: 0, speed: 10, height: 0.6, reach: 30, alt: 6, orbit: 0.8, markLife: 4 },
      // Batch 12 (pass 147): `coil` (the serpent): drawn wound round its enemy's body, its head where it stands; `drop` (the
      // puppet): it falls into place from that many m up as it arrives; the bear's `dive` is its rear before a swipe lands.
      ronin: { gap: 1.2, flank: 0.6, speed: 11, height: 1.8, reach: 2 },
      serpent: { gap: 0.8, flank: 1.2, speed: 40, height: 1.6, reach: 3, rises: true, coil: true },
      puppet: { gap: 1.2, flank: 1, speed: 7, height: 2, reach: 1.8, rises: true, drop: 6 },
      bear: { gap: 1.4, flank: 1.3, speed: 6, height: 2.4, reach: 2.2, rises: true, dive: 0.6 },
      // Batch 14 (pass 154): Shade Host's clones, clone n at `flanks[n]` rad round from the holder's side (two pincer, the
      // third from behind), flash-stepping there at `speed` m/s; each lands its echo `delay` s after its holder's blow.
      shadeClone: { gap: 1.0, flank: 1.3, flanks: [1.3, -1.3, 3.14], speed: 18, height: 1.8, delay: 0.08 },
      // Story's four (pass 159): The Seven stand in a ring of `count` round the enemy, `gap` m off its body, founder 1
      // opposite the holder; they rise where they stand (`arrive`: the 0.6 s pose and their rise) and keep the ring as it moves.
      seven: { gap: 2.4, flank: 0, speed: 30, height: 2.6, rises: true, count: 7, arrive: 1.3 },
      mantis: { gap: 1.3, flank: 1.1, speed: 9, height: 2.4, reach: 2, rises: true } } },
  // A boss fights the group (v7.35.0, the server's targeting): anyone drinking a flask within `healReach` m of its
  // body draws it at once (the closest drinker); otherwise it turns on whoever hurt it most lately, else on the closest.
  // Each player's score is their distance in m, less `damage` m per 1% of its bar they dealt lately (fading with a time
  // constant of `memory` s); the lowest wins. It keeps a target at least `hold` s and changes only for one `margin` m
  // better. It never turns mid-attack. With two or more players within `crowd` m of its body, its area attacks (a hit `areaWidth` m wide or more, or a
  // ring round it) are `areaMul` times as likely. Ordinary enemies keep the closest player; one player sees no change.
  // Whoever is reviving a teammate (CONFIG.revive) scores `revive` m lower and draws it without waiting out `hold`.
  aggro: { damage: 1.5, memory: 8, healReach: 10, hold: 3, margin: 1.5, crowd: 4, areaWidth: 4.5, areaMul: 3, revive: 14 },
  // Revive (Boss Rush's co-op moment, the server's `reviveStep`): in a party, a fallen player leaves an ember where
  // they fell. A living teammate within `range` m of it (and `height` m of its floor) for `time` s straight brings them
  // back with `health` of their bar and `grace` s untouchable; stepping off or losing health starts it over. Each fall
  // leaves one ember. Alone, a fall ends the run.
  revive: { time: 3, range: 1.5, height: 1.5, health: 1 / 3, grace: 1.2 },
  // How far each placement behaviour notices the player. The one place notice ranges are set.
  notice: { arena: 30, gated: 14, ambush: 7.8, patrol: 9, slumber: 5.5, sentry: 26, perch: 15, dummy: 0, sparring: 0 },
  // Levels with `alert`: an enemy that notices the player wakes unaware enemies within `radius` (with a clear line
  // between them; props don't block it) and every other enemy of its zone, and those pass it on in turn.
  alert: { radius: 14 },
  // (pass 388) A level's `noise` (js/game-level.js): a run is heard once it is past `runAbove` x walking pace, every
  // `runEvery` s (a move faster than `runBelow` m/s is a respawn or a checkpoint, not a run); the view draws each noise as a faint ring as wide as it carries (`ring`: its colour and opacity).
  noise: { runAbove: 1.12, runBelow: 30, runEvery: 0.5, ring: { color: 0xf4ecd8, peak: 0.16 },
    // (pass 457) a Story level without its own `noise` hears this (m as a level's; `hear`: every foe's share of it):
    // a run heard close by, a fight's blows a little further, a foe's cry as it notices calling its friends round it
    story: { run: 7, roll: 5, blow: 12, shout: 16, hunt: 6, hear: 1 } },
  // (pass 431) the drill's count, seen (js/drill.js, js/boot.js): a ring at the caller's feet each beat, `r` m; the count's last beat, the call, wider and gold
  drill: { ring: { r: 2.2, call: 4.5, color: 0xf2e6c8, callColor: 0xffc850, peak: 0.2 } },
  // (pass 447) a level's lamps (js/lamp-light.js): the server tells its lamp clock to every browser each `sync` s
  // `lag`: s of a lamp's turn the server gives a browser's claim (the clock's trip and the claim's)
  lamps: { sync: 2, lag: 0.25 },
  // (pass 391) A level's `bells` (js/game-level.js bells; Hushfall's sheet "The bells fight on your side, fairly"): a bell
  // hums from blows landed within `fill` m of it (`blows` a step, `steps` to full, one a foe each `gap` s; `fade` s with no
  // blow drops a step).
  // Full, it shakes `shake` s (the tell, CONFIG.area.tell or more), then tolls: a wave along the ground from the bell out to
  // `ring` m in `wave` s, `width` m deep. It downs every body the front meets on the ground: the player for `down` s, a
  // foe that opts in for its own `toll` s; no damage. A dash's i-frames, a jump or standing past `ring` let it by (the
  // front stays on any spot at most CONFIG.area.dash of a dash's i-frames; a walk from the bell's foot started a reaction
  // late gets past the ring before the wave does). It rests `rest` s, empty, then hums again. The toll is a noise as far as the level's `noise.toll`.
  // (pass 395) A foe's blow with `bell: 'toll'` fills and shakes a bell at once, at most once each `strike` s per bell.
  // (pass 437) Ground heat (js/ground-heat.js, a level's `heat`; Ember Isle): while a fight is awake within `wake` m, the
  // mountain floods one lava channel near it every `beat` s, the next in turn: a row of vents `gap` rings apart down it.
  // A vent `ring` m round shakes `shake` s (a foe's blow's `vent`: `foeShake`), then bursts:
  // the player loses `burst.damage` of his bar and is down `burst.down` s; a foe `burst.foe` and down `burst.foeDown` s;
  // `burst.reach` m up or down. Then the ground burns `patch.time` s, `patch.of` the vent's width: `patch.dps` a second off
  // the player, `patch.foeDps` off a foe that is not fireproof. At most `max` vents and `max` patches.
  heat: { wake: 22, beat: 8, gap: 1.5, ring: 2.4, shake: 1.1, foeShake: 1.0, max: 36,
    burst: { damage: 0.16, down: 0.6, foe: 70, foeDown: 1.2, reach: 1.6 },
    patch: { time: 6, of: 1, dps: 9, foeDps: 16 },
    view: { lit: 0xff3a1c, burst: 0xffc060, spring: 0x9ef0e0 } },
  bells: { fill: 6, blows: 2, gap: 0.3, steps: 3, fade: 8, shake: 1.1, ring: 6, wave: 0.5, width: 1.2, down: 0.8, rest: 4, reach: 1.5, strike: 20,
    // (pass 423) the frames a bell may hang in (its `frame`, js/bell-view.js FRAMES): each its own outline and colour
    frames: ['beam', 'torii', 'lantern', 'roof', 'stone', 'aframe', 'strips', 'tower', 'iron', 'gold'],
    view: { glow: 0x9ef0c8, ring: 0xc8f0dc, wave: 0xf0fff4, bronze: 0x8a6a3a, wrap: 0xe8dcc4, timber: 0x4e3c2a,
      // (pass 402) a bell cut off the Carillon's back (js/bell-view.js): m/s out from him and up, rad/s of tumble, the bounce
      // kept, its size against the hung bell, how far under the sea it is dropped, and how many fall at once
      loose: { speed: 6.5, lift: 4, spin: 5, bounce: 0.45, size: 0.9, sink: -6, pool: 5 } } },
  // (pass 432) A level's wind (js/wind.js; the level's `wind` sets when and how hard): each gust told `tell` s first (a
  // heavy blow's tell or longer: the windmills swing round, streaks run), rising over `rise` s and falling over its last
  // `fall`; the player takes `player` of the level's push (a foe its def's `wind.catch`). `view`: js/wind-view.js.
  wind: { tell: 1.6, rise: 0.5, fall: 0.8, player: 0.7, sync: 1,
    view: { streaks: 110, box: 30, length: [1.8, 3.8], width: 0.12, speed: 18, color: 0xffffff, opacity: 0.7, sails: 5.5, idle: 0.35, turn: 2.2,
      // (pass 445) read mid-fight: the streaks' share in a calm (the last wind, faint) and at the tell's end; how far
      // bodies lean (rad at a full gust: into it on their feet, away with it when loose); the flags at the places
      // (pole m, flag m, pieces, how far a slack one hangs, its lift in a calm and at the tell's end, how fast it
      // lifts and turns, its wave's speed calm to gust and its swing); the chevrons from a loose foe downwind
      calm: 0.16, tellShare: 0.7, lean: { brace: 0.3, thrown: 0.45 },
      flag: { pole: 7, length: 2.8, height: 1.3, segs: 4, hang: 1.25, calm: 0.25, tell: 0.7, rate: 3, turn: 2.6, hz: [2.5, 11], amp: 0.32 },
      chevron: { count: 48, per: 4, from: 1.1, gap: 1.2, size: 1.15, speed: 1.6, opacity: 0.95, color: 0x6ad4ff } } },
  // (pass 387) A zone's `riot` (js/riot.js), each field a default its zone may set: it starts when the player comes
  // within `start` m on its floor (inside the foes' notice, so it is under way when they could see him), and its sides
  // fight each other until the player stays within `near` m of one for `notice` s (walks in) or strikes one. Till then a
  // blow between them does `brawl` of its damage and never takes a foe below `floor` of its bar; once broken, `harm` of it.
  // (pass 456, Aleix: "The fights between them are pathetic, they don't deal enough damage to each other") A riot is a
  // real fight: their blows land on each other harder than on the player, and they kill each other, so a riot left alone
  // thins out and turning the sides on each other is a tactic (Shadow of War's rivalries). Call in the commit.
  // `padSlack` (m): added to a prey's body when a foe measures its reach to it (riot.pad). `pace`: how many times as fast
  // a foe's cooldown runs on a riot's prey (a brawl reads by its blows: one every few seconds didn't).
  // Call: (pass 456) brawl and harm 1.6 -> 2.4: riots now land real blows on both sides (riot-stand: 13-48 a blow). Not yet
  // enough: at 2.4 and at 3 the prisoners fall and the warders (Turnkey 300 hp, Hound 238) never do in riot-stand's 30 s zones;
  // the gap is the warders' heavier blows (44-48 vs 13-15), which live in the enemy data, not here.
  riot: { start: 22, near: 6, notice: 1.6, brawl: 2.4, floor: 0, harm: 2.4, padSlack: 0.25, pace: 2.5 },
  // Unaware enemies (idle, patrolling or walking home) see the player only within `cone` rad either side of their
  // facing (or within `near` m, bumping into them). Once fighting, or searching, they see all round.
  // (pass 457, note 5) `close`: m within which a foe walking home turns on a player it sees, past its leash too, and
  // hunts him `closeHunt` s (no foe walks home past him); a fresh-play counted foes on their way home ignoring him at arm's length
  vision: { cone: 1.1, near: 1.2, close: 5, closeHunt: 5 },
  // Enemy attack choice (js/enemy.js). An attack's chance is its own `chance` per second, else the default for its
  // kind below (an attack of several kinds takes the lowest). Once its cooldown is over, an enemy facing the player
  // strikes at once if a basic close attack (no `minRange`, no kind below) reaches, picking among its close attacks in
  // reach with odds in proportion to their chances. Otherwise, every step, each attack whose range window (`minRange`,
  // default 0, to `range`) holds the player's distance starts with probability chance x step length.
  // Crowds (js/crowd.js): every enemy may attack, but for each other enemy mid-attack its cooldown runs slower (at
  // 1 / (1 + `busyCooldown` x their number)) and its chance rolls, shots aside, are multiplied by `busyMul`; no enemy
  // starts an attack within `gap` s of another starting one.
  // Holding: an enemy closes in at full speed until its longest-reaching attack can reach, and holds `holdInset` m
  // inside that reach (never more than `holdMax` m away). Once more than `holdBand` m closer it backs off, at
  // `holdSpeedMul` of its speed, all the way out again, and it circles at that speed toward its place around the
  // player. While holding with its cooldown over, it rolls its `approach` chance per second (this default unless
  // it sets its own) to step in to its shortest reach, where it stays until it attacks, unless the player gets
  // `stepOut` m further away than both that reach and the closest it has come: then it goes back to holding.
  // Whatever it was doing, once its cooldown is over a player within `commitReach` m beyond its basic close reach
  // makes it step in and strike as soon as that reaches (no chance roll): hovering just out of reach is not safe.
  // After an attack or a flinch, an enemy with the player within its hold reach keeps its distance with chance `kite`
  // (its own `kite` if set), else steps in to its shortest reach: ranged enemies and bosses no longer always back off.
  // Losing sight of the player, a fighting enemy searches: it walks to where it last saw the player at `search.speedMul`
  // of its speed, looks round for `search.look` s once within `search.arrive` m, and gives up after `search.max` s.
  // Leashes: it gives up once the player is more than its homeLeash from its home, and takes the chase up again on
  // the way home only once the player is within `leashResume` of that (no flicker at the line).
  ai: { chance: { basic: 0.9, dash: 0.3, rollOnly: 0.22, shove: 0.26, projectile: 0.6 }, busyMul: 0.4, busyCooldown: 0.5, gap: 0.3,
        approach: 0.3, holdInset: 0.5, holdMax: 10, holdBand: 1, holdSpeedMul: 0.62, stepOut: 2, commitReach: 1,
        // (pass 488, Shadow of War's readable crowd) a waiting foe in a turn-taking group (CONFIG.turns) drifts round its place at
        // `orbit.speed` of its speed, turning its way every `orbit.flip` s, instead of standing stiff while its turn is out.
        kite: 0.35, leashResume: 0.85, orbit: { speed: 0.3, flip: [2.5, 4.5] }, search: { speedMul: 0.55, arrive: 0.8, look: 2.2, max: 9, lookRate: 1.6, lookTurn: 0.25 },
        // v7.0: while the player stands in a woken zone (wakeZones), its members hunt: no leash for `huntTime` s, renewed each step.
        huntTime: 0.25,
        // Spacing (pass 347, Enemy.spacingSteer): a foe (not a boss) keeps `gap` m between its body and each other foe's
        // (plus what either carries before it, Enemy.bodyAhead), steering off at up to `push` of its speed and round the
        // player at `slide`.
        spacing: { gap: 1.1, push: 1.6, slide: 0.7 },
        // Holding ground (pass 364, Aleix's note 12, Enemy.holdsGround): a melee foe never backs off from a player within its
        // close reach + `margin` m; it answers with blows (the turn goes to it first, js/crowd.js) and its guard.
        holdGround: { margin: 1.5 },
        // Reactions (an attack's `when`, v5.3): `behind` past this angle (rad) from its facing; `flank` between these
        // angles at its left (rad, + is left).
        reactions: { behind: 2.2, flank: [0.6, 1.9], shielded: 0.8, struck: 0.6, still: 2.0, stillPace: 0.5 } },   // still (pass 439): s stood still, slower than stillPace m/s
  // Fights with several (pass 273, Aleix's note 7, docs/story/aleix-play-2026-12-04.md: "they overwhelm the player"):
  // attack turns (js/crowd.js) in every Story level and any level with `turns`, whose own `turns` overrides these (the
  // first island one turn and three fighters). `at` turns at once per player; `gap` s from a blow's end to the next
  // turn; a foe waiting its turn circles `wait` m out; at most `fighters` foes engaged per player (the rest wait `reserve` m out); a turn not taken in `hold` s
  // passes on; archers shoot `archerGap` s after the last shot's arrival; a foe waiting its turn feints in `depth` m
  // for `time` s at `chance` a second. A foe with `turns: false` breaks the rule: every attack of its wind-up at least
  // `breakerTell` s (its tell). Boss Rush has none (tools/rush-curve.cjs keeps its balance).
  turns: { at: 2, gap: 0.5, fighters: 4, wait: 3.2, reserve: 6.5, hold: 2.5, archerGap: 1.2, breakerTell: 0.7, feint: { chance: 0.35, depth: 1.4, time: 0.45 } },
  // Boss powers: the tuning of the opt-in powers some bosses' attacks carry (`destined`, `spectral`, `breath`, `blink`,
  // `sigil`). Spectral (golden) weapons: `fadeIn` / `fadeOut` s as they appear and vanish, their `color`, `glow` and light
  // `intensity`. Flame breath (v5.4, js/flame.js, drawing only): jet colours (outer, middle, core), `opacity`, `flicker`
  // (0..1 of the width), fades (s), the light, embers per second along it, and the bursts as the jet burns and a head appears.
  bossPowers: {
           // Destined Death (v5.8; an attack's `destined`, js/player.js): an unblocked hit cuts the player's maximum
           // health by `cut` for `time` s (a new hit restarts it, never stacks) and drains `drain` of the maximum over `drainTime` s.
           destined: { cut: 0.12, time: 15, drain: 0.04, drainTime: 3 },
           // Its drawing (js/blackblade.js): the Destined Death sphere (`color`, `core`, `opacity`, `spin` rad/s)
           // and the blasts along a hit's box (`line`: `bursts` bursts of `burst`, or `rock` for a stone one); `doom` off a cursed
           // player, `shed` as the robes tear away.
           blackBlade: { color: 0xc01828, core: 0xff6070, opacity: 0.55, spin: 7,
                         line: { bursts: 7, burst: { color: 0xffd36a, count: 10, speed: 5 }, rock: { color: 0x6a5a48, count: 8, speed: 4 } },
                         doom: { color: 0xc01828, count: 18, speed: 3 }, shed: { color: 0x2a2420, count: 50, speed: 6 } },
           spectral: { fadeIn: 0.22, fadeOut: 0.35, color: 0xffd36a, glow: 0xffc040, emissive: 1.6, light: 2.2, lightRange: 5 },
           flame: { outer: 0xff4a10, color: 0xff8a20, core: 0xffe2a0, opacity: 0.75, flicker: 0.12, fadeIn: 0.08, fadeOut: 0.25,
                    light: 4, lightRange: 9, embers: 30, emberBurst: { color: 0xff7a28, count: 3, speed: 3 },
                    revealBurst: { color: 0xff6a20, count: 40, speed: 6 },
                    concealBurst: { color: 0xc8b890, count: 50, speed: 5 } },   // a phase's `conceal` (v5.5)
           // Holy light (v5.7, js/holy.js): `blinkTime` s a teleport (a hit's `blink`) takes unseen; its flash (`burst`,
           // a ring `ring` m wide that fades in `ringTime` s); a hit's `sigil` rune glows on the floor through its wind-up,
           // brightening to `sigilPeak` as it nears the strike, then erupts in a pillar `pillar` m tall for `pillarTime` s.
           holy: { blinkTime: 0.16, color: 0xffd36a, core: 0xfff4c8, burst: { color: 0xffd36a, count: 26, speed: 6 }, ring: 2.6, ringTime: 0.45,
                   sigilBase: 0.25, sigilPeak: 0.9, pillar: 7, pillarTime: 0.5, light: 5, lightRange: 10 } },
  // Room-style levels: wall thickness, and the size of the stone pillars (solid) and braziers.
  rooms: { wallThickness: 1, pillarSize: 1.2, roomLight: 9, dimLight: 3.5, brazierSize: 0.7, lampLight: 5, lampRange: 14,
           // (pass 283) a zone's way on: a fire bowl on a post `post` m tall either side, `inset` m in from its mouth's ends (low:
           // a taller one put its flame at the camera's height, and the camera passing through it washed the screen orange)
           way: { post: 1.4, inset: 0.5, flame: 0.8, color: 0xffb040 },   // flame as a brazier's: the procedural fire stretches a bigger one into a pillar
           // (pass 268) two rooms' floors meeting on one height, overlapping (a shaped room's outline over its neighbour's):
           // each drawn on its own step of `floorLift` m (three at most), so they never flicker through each other (drawing only)
           floorLift: 0.012,
           // A barricade gate: `depth` m deep (its collision too); opening, it tips over by `topple` rad, and once `sinkFrom`
           // of the way open it sinks `sink` m out of sight.
           barricade: { depth: 1.0, topple: 1.4, sinkFrom: 0.7, sink: 1.5 },
           // A 'rock' side (pass 254, js/scene.js buildRockFaces). A face over `tall` m: a column every `step` m, a row every
           // `row` m up, `foot` m sunk under the floor; its crest varies by `ragged` of its height, it leans back `lean` of
           // its height at the top, each point juts up to `jag` m out of it, a ledge `ledge` m deep along half of it, its
           // foot up to `intrude` m onto the way, scree every `scree` m, a lip of land `land` m deep behind it, then
           // its far side falling `fall` m out per metre down. A lower one:
           // boulders up to `boulder` m across, up to `gap` m between them. Colours `shade` of the land's.
           rock: { step: 1.1, row: 0.9, foot: 0.6, ragged: 0.5, lean: 0.35, jag: 0.8, ledge: 0.7, intrude: 0.25, scree: 0.7, land: 3, fall: 0.8,
                   tall: 1.8, boulder: 1.6, gap: 0.6, shade: 0.72 } },
  // Houses (a level's `houses`, js/terrain.js): a gable roof rises `pitch` m per metre to its ridge, a tower's spire is
  // `spire` times its width; a house faces the regions within `face` m of its walls (and stands on the lowest of them).
  houses: { pitch: 0.85, spire: 1.1, face: 1.2 },
  // Props (a level's `props`, js/data/props.js): a chasing or homing enemy looks `lookahead` m ahead for one in its
  // way and heads round it, `clearance` m clear of its corners.
  props: { lookahead: 4, clearance: 0.3 },
  // Culling (levels with `cull`): a pool of `maxLights` real lights follows the nearest light sources within
  // `lightRange` of the player, each fading out over `fadeBand` m before it is dropped. Unaware enemies more than
  // `enemyRange` m away sleep (no update, no AI); a sleeper within `drawRange` m (the camera's far plane) still stands
  // drawn in its idle pose, so a foe is seen from far off. Fighting enemies always run.
  cull: { maxLights: 8, lightRange: 45, fadeBand: 8, enemyRange: 40, noticeMargin: 6, drawRange: 200 },   // a far-sighted enemy stays awake within its notice + margin
  // Heights (room levels, js/terrain.js). A body walks up onto anything within `stepUp` of its feet and
  // stays on floors that drop away by at most `stepDown` per step (stairs, ramps); a bigger drop is a fall.
  // `slab`: floor and roof thickness (blocks sight and the camera). `rail`: parapet height and thickness.
  // `segment`: wall pieces along a slope are this long. `maxSlope`: steepest ramp (rise per metre).
  // Falling `killDepth` m below the lowest floor of the level is death (a pit).
  // Enemies: `edgeProbe` (fraction of the radius) is how far ahead they look for a drop; they chase only
  // within `reach` m of height, and give up after `giveUp` s of a target they cannot reach.
  height: { stepUp: 0.45, stepDown: 0.6, slab: 0.5, rail: 1.2, railThickness: 0.35, segment: 1, maxSlope: 0.6,
            stairStep: 0.3, killDepth: 12, edgeProbe: 0.8, reach: 2.5, giveUp: 4 },
  // Fall damage: a landing more than `safe` m below the highest point of the fall costs (h - safe) *
  // `perMetre` HP; `lethal` m or more kills. A plain jump never reaches `safe`.
  fall: { safe: 4.5, perMetre: 9, lethal: 14, hurtTime: 0.5 },
  level: { leash: 28,        // give up the chase when the player is this far away (v4.2.4: was 22)...
           homeLeash: 40,    // ...or this far from its home (was 30, and measured from the enemy); then walk back home
           gateLiftTime: 1.6, gateLiftGap: 0.3, targetRange: 14, ambushDepth: 0.55,
           zoneFloorSlack: 1,   // a zone counts someone as inside within the height reach + this many m of its floor
           fightHold: 12 },     // (pass 341) a zone's started fight holds its foes while the player stays within this many m of its place
  // Lesson cards (v7.19.0, js/lessons.js, a level's `lessons`). Times in s, ranges in m. `show`: a card waits this long
  // for its action, then steps aside unlearned; `done`: the seal holds; `gap`: quiet between two cards; `hintTime`: a
  // wrong try's line; `stale`: a calm card still waiting its turn this long is dropped, its moment passed (v7.19.1).
  // A trigger sees foes within `seeRange`, a bonfire within `nearRange`, a kneeling foe within `kneelRange`.
  // `restArrow`: the arrow over the bonfire while its card is up (drawing only).
  // Level 0's course (js/course.js, pass 313): a done step's seal `done` s; a swinging dummy's blows every `gap` s once
  // its last is over; `farHint` s out of reach before the card says to step up; health never below `floor` of the bar.
  course: { done: 1.0, gap: 0.6, farHint: 3, floor: 0.35, view: 0.55 },   // view (pass 422; 430: seen from the camera, the screen's edge 0.69): rad off its centre a dummy may swing from
  lessons: { show: 10, done: 1.2, gap: 0.7, hintTime: 2.5, stale: 30, seeRange: 9, fightRange: 14, calm: 1.5, nearRange: 7, kneelRange: 5, storageKey: 'combatArena.lessons',
             restArrow: { color: 0xffc860, size: 0.28, height: 2.6, bob: 0.25, bobSpeed: 3 } },
  // Button hints in the world (js/world-hints.js, pass 86): the player's own key beside the foe at the moment it is
  // needed: strike a foe in `reach` m, deflect a red blow or dodge a blue one in its last `lead` s of wind-up from a foe
  // within `range` m (online, one facing the player within `facing` rad); a finisher, dash or jump attack with a foe in
  // `near` m (pass 89). Each goes once the player has done it `learn` times (kept per player); the Lessons option and
  // "Show lessons again" govern them too. Drawn `side` m past the foe's flank on the camera's right, at `height` x its
  // height.
  hints: { reach: 3.2, range: 7, near: 6, lead: 0.6, facing: 0.8, learn: 3, side: 0.35, height: 0.6, storageKey: 'combatArena.hints' },
  // The sparring scene (js/sparring.js, pass 97): `well` s of a drill's seal before the next, `gap` s between the
  // partner's swings at the player (`reach` m: it waits until the player is that close), `ready` s on the last seal
  // before the scene hands on; `stepIn` m/s the partner closes in at. A player from before it (any save kept here) is offered it at launch up to `offers` times.
  sparring: { well: 1.0, gap: 1.6, reach: 2.5, stepIn: 2.4, ready: 1.6, offers: 3, storageKey: 'combatArena.sparring' },
  // The title screen's look at the public lobby (js/multiplayer.js peek): every `interval` s while the title shows,
  // giving up on one request after `timeout` s.
  titleLobby: { interval: 8, timeout: 4 },
  // A newer version on the server (js/version-check.js): asked every `interval` s off the title (the title's own look
  // at the lobby asks more often), giving up on one request after `timeout` s.
  versionCheck: { interval: 180, timeout: 6 },
  nextLevel: { delay: 4.5, fadeTime: 1.2 },   // level with `next`: wait after LEVEL COMPLETE, then fade to black and load it
  // js/finale.js: the bosses' burning look, pulse, mending and learning marks; a level's fog gates and throne room.
  finale: {
    pulse: { calm: 2.4, hot: 1.2 },          // s between beats of the boss pulse: his first bars / the Ember-Crowned
    grit: { range: 4, every: 0.7, dust: 6 },  // a perched enemy's warning: within its notice + `range` m, grit and a grind every `every` s
    fogClose: 0.7,                            // s for the throne room portcullis to drop behind the player
    // A boss's fog gate (js/fog-gate.js, pass 169): `layers` sheets of drifting fog spread `depth` m through the doorway,
    // `overlap` m wider than it and `rise` m taller (their soft edges sit in the wall); `opacity` at the thickest; the
    // base `color` taken `tintMoon` of the way to the level's moon light; `fade` s to thin away once the fight is won.
    fogGate: { layers: 3, depth: 0.9, overlap: 0.8, rise: 0.6, opacity: 0.42, color: 0xd0d0cc, tintMoon: 0.35, fade: 1.4 },
    // The transition into the Ember-Crowned (s into it; the phase's own `transition` is its length). Nothing here can hurt.
    timeline: [{ at: 0.15, act: 'toll' }, { at: 0.65, act: 'shatter' }, { at: 1.3, act: 'toll' }, { at: 1.75, act: 'pillar', i: 0 },
               { at: 2.25, act: 'pillar', i: 1 }, { at: 2.7, act: 'toll' }, { at: 3.1, act: 'ignite' }, { at: 3.6, act: 'roar' }],
    igniteAt: 3.1,                            // when his armour catches (the visual change)
    glow: { color: 0xff5a18, base: 0.1, pulse: 0.06, rate: 3.2 },   // the burning armour's emissive glow
    embers: 30,                               // embers rising off him per second, burning
    mend: { lit: 0.5, embers: 24, from: [1.3, 2.3], life: 0.7, chest: 1.35 },   // pass 75: a closing wound draws embers in from `from` m to his chest (× scale) over `life` s; lit `lit` s after it last shrank
    // pass 77: an attack's `learns` (the Antlered Hunger). Each learnable move has its own mark (ember collar): a move
    // learned lights its mark with `burst`; a learned form's wind-up flares its mark (`flare`) and streams `embers` a
    // second off it (within `spread` m); a break's forgetting bursts `forget` from `above` m (× scale) over the head bone.
    learn: { above: 0.45, spread: 0.18, embers: 30, color: 0xb8ff50, burst: { color: 0xc8ff5a, count: 22, speed: 3.5 }, flare: { color: 0xd8ff7a, count: 16, speed: 2.5 },
             forget: { color: 0xe8ffb0, count: 40, speed: 6 } },   // (pass 257) Mosshorn's glowing spores, the mushrooms' green
    pillarFall: 1.6,                          // s a toppling pillar takes to land
    roomLight: 3.2,                           // the throne room's fire light once he burns
  },
  // HUD (js/hud.js): everything is laid out on a stage of design pixels scaled by min(width / refWidth, height / refHeight),
  // kept within minScale..maxScale, times the player's HUD scale setting. Below `narrowWidth` design px wide it
  // switches to the compact layout. Times are seconds. Calm: after `calmDelay` s without a threat the vitals dim
  // (by `calmDim`) over `calmFadeOut` s; any threat brings them back over `calmFadeIn` s.
  hud: { fps: { interval: 0.5 },   // FPS counter refresh (s)
         refWidth: 1280, refHeight: 720, minScale: 0.7, maxScale: 2, narrowWidth: 1180, couchMax: 1.5,
         trailHold: 0.45, healFlash: 0.9, hitShake: 0.3,
         lowHp: 0.3, heartRate: 6.5, critVignette: 0.5, hurtVignette: 0.4, hurtTime: 0.5,
         calmDelay: 4, calmDim: 0.5, calmFadeOut: 1.6, calmFadeIn: 0.25,
         tallyHold: 1.4, mendLit: 0.3,   // mendLit (pass 75): s a closing wound stays lit after it last shrank
         // Damage numbers (only on a level with `damageNumbers`, the Ability Grounds): each rises `rise` px over `life` s.
         damageNumbers: { pool: 16, life: 0.9, rise: 54, spread: 58, lanes: [0, 1, -1, 0.5, -0.5], big: 120 },
         toastTime: 3.2, maxToasts: 3, controlsTipsTime: 30,
         controlsTipsFights: 2,   // pass 183: the controls panel shows in a player's first this-many fights, then steps aside
         online: { noticeTime: 7 },
         text: { restBlocked: 'Enemies too close to rest', controller: 'Keyboard or controller',
                 // One shows under YOU DIED, at random.
                 deathTips: ['Tip: you have three dashes. Spent, they come back one at a time.',
                             'Tip: dash through a strike as it lands, not before, and counter while time slows.',
                             'Tip: tap block as a red attack lands to deflect it. Dash through blue attacks.',
                             'Tip: a heavy pressed in a string of lights ends it with a finisher.',
                             'Tip: resting at a bonfire keeps every enemy you have beaten dead.',
                             'Tip: a boss that glows amber as it winds up will knock you down. Dash it.'] },
         toasts: { portcullis: 'The gate opens', barricade: 'The barricade falls', shortcut: 'A shortcut opens', trapWarning: 'The floor trembles…',
                   saveFailed: 'Progress could not be saved. Closing this page may lose progress.', abilityGiven: '{name}: key {key}' } },
  fx: { tintTime: 0.22, particleLife: 0.5, particleCount: 180, particleGravity: 12,
        recoilTime: 0.25, recoilLean: 0.26, counterRecoil: 2.2, clangRecoil: 0.45, counterTint: 0.35, flowTint: 0.4, windupGlowTime: 0.08, crackTime: 0.5, idleBlendRate: 5, haftBlendRate: 9,
        trailDrain: 0.22, deadTargetTime: 1.5,
        tagRange: 22, tagGap: 0.22,   // overhead enemy health bars: max distance, height above the head
        // (pass 351) the share of a figure's resting top its idle (breath, nod, an animator's random phase) may lift it by:
        // the Antlered Hunger's antlers rose 2.2% (0.16 m) over rest and its bar's middle met them on CI (Rig.drawnTop)
        topSway: 0.03,
        bursts: {   // colour, particle count and speed of every combat burst
          hit: { color: 0xe8d8a0, count: 12, speed: 4.5 },
          riposte: { color: 0xffffff, count: 22, speed: 6.5 },
          block: { color: 0xff9a3c, count: 26, speed: 9.5 },   // (pass 316) hot orange steel sparks, fast: a clang, apart from the pale cut and the counter's cold white
          hurt: { color: 0xb01818, count: 14, speed: 4.5 },
          parry: { color: 0xfff6d0, count: 26, speed: 7.5 },
          guardCrack: { color: 0xffc060, count: 30, speed: 8 },
          alert: { color: 0xff6a30, count: 10, speed: 2.5 },
          bolt: { color: 0xb8a888, count: 6, speed: 2.5 },   // a bolt stopped by a wall
        },
        guardCrackShake: { time: 0.22, amp: 0.04 },
        // Impact feel (js/impact.js), visual only. A landed hit shakes the camera by its damage: none below `from`, the
        // full `amp` at `full` (so light cuts stay steady and heavy blows and slams jolt). The struck body shudders
        // `jitter` m during the hit-pause. Enemies' active swings leave a trail too (at most `trails` at once). A player's
        // blow counts its damage over `player` (pass 174: the 1.9x of pass 173, so a light cut stays steady).
        strikeShake: { from: 25, full: 70, time: 0.2, amp: 0.1, player: 1.9 },
        hitJitter: { amp: 0.045, rate: 95 },
        flinchRef: 30,   // damage that gives a full-size flinch (smaller hits flinch less, bigger ones more)
        enemyTrail: { trails: 6, color: 0xffd0b0, opacity: 0.22 },
        hardLanding: { ring: 1.4, crack: 0.9, dust: 10, shake: 0.09 },   // dust and jolt when a fall hurts
        // Traps (rendering only): the collapse area is cut into pieces about `piece` m across. Through the warning
        // cracks spread over them (each fully drawn `crackSpread` of the way after its turn, at `crackOpacity`); the
        // warning starts with a `jolt` that rumbles on for `rumble` s past it, and `puffs` puffs of `dust` rise from the
        // floor; when it springs the pieces drop, spreading outward over `dropSpread` s, with a little `spin` (rad/s).
        trap: { piece: 1.6, crackSpread: 0.7, crackOpacity: 0.85, jolt: 0.1, rumble: 0.35, puffs: 6, dust: 4, dropSpread: 0.06, spin: 0.8 } },
  // Rendering only (section 9b). Nothing here changes how the game plays. Per-level looks are optional
  // fields in a level's `atmosphere`; these are the defaults and the shared tuning.
  VISUALS: {
    defaultQuality: 'normal',
    // Reduced motion (the Camera motion option off, or the OS asking for less motion): full-screen flash and hurt pulses
    // are scaled to these shares (a subtle cue stays), refraction shockwaves stop and the lightning flash is capped here.
    reducedMotion: { flash: 0.3, hurt: 0.45, lightning: 0.35 },
    // The menus' scene (js/lobby-scene.js; what stands in it: js/data/menu-scenes.js), drawn at `fps` behind the title,
    // Boss Rush's lobby and the Story menu on screens at least `minWidth` px wide.
    lobbyScene: { fps: 30, minWidth: 0, bloomThreshold: 2.2 },   // bloomThreshold: the menus' noon scene's (js/lobby-scene.js)
    // The one frame clock of drawn effects (js/effect-slots.js): the render delta capped at `maxDt` s (a test's hand-stepped
    // frame is one fixed step), slowed to `hitstop` of itself through a blow's hit-pause.
    effectClock: { maxDt: 0.1, hitstop: 0.12 },
    // The graphics presets. Every preset lists the same keys (checked at load).
    denseScreen: 2,   // a screen with this pixel ratio or more is dense (each preset's `denseMsaa`)
    quality: {
      // Every preset draws the scene at the screen's own resolution: none caps the pixel ratio (Aleix, 2026-11-13).
      // softRatio: the pixel ratio the soft buffers (bloom, ambient occlusion, light) stop at, so a dense screen costs
      // them nothing more. denseMsaa: the post target's MSAA on a dense screen (pixel ratio >= `denseScreen`), whose
      // small pixels need fewer samples. antialias: the canvas's own MSAA, fixed when the page loads (the post presets smooth edges in their own target, so they need none).
      // fxaa: smooth edges in the grade instead, where the post target has no MSAA (Normal: four samples cost the laptop
      // about a tenth of its frame, pass 57). lights: point lights lit at
      // once (the nearest; the rest are switched off). simpleSurfaces: one texture read per pixel for the weathered
      // stone instead of three. glows: flame halos and light pools on the floor. bloomScale: bloom drawn at this fraction of the screen.
      // One preset for players, Normal (Aleix, 2026-12-05: "Make normal the only quality preset available, and it should run at
      // a locked 60 fps on the laptop"): the best of the old Ultra's effects that hold PLAN P1 on his laptop
      // (`tools/bench/effect-cost.sh`, docs/speed.md), lit from baked light (`baked`, js/baked-light.js), the moon's
      // shade too. `bare` is not a player's preset: the browser tests draw with it under software GL (`hidden`).
      // A preset's key is its label in lower case (the per-preset budgets below are keyed by it).
      normal: { label: 'Normal', hidden: false, post: true, bloom: true, vignette: true, grain: true, softRatio: 1, msaa: 0, denseMsaa: 0, fxaa: true, antialias: false, bloomScale: 0.5,
              lights: 8, simpleSurfaces: false, glows: true, particles: 1, shafts: true, debris: true, grass: 1, embers: 1,
              modelDetail: { geo: { enemy: 1.25, player: 1.6, boss: 1.6 }, tex: 1, anatomy: true }, combatFx: true, fxBudget: 'normal', proceduralFire: true,
              reflections: true, ao: true, volumetrics: true, refraction: true, baked: true, warmupSize: 32 },
      bare: { label: 'Bare', hidden: true, post: false, bloom: false, vignette: false, grain: false, softRatio: 1, msaa: 0, denseMsaa: 0, fxaa: false, antialias: false, bloomScale: 1,
              lights: 3, simpleSurfaces: true, glows: false, particles: 0.25, shafts: false, debris: false, grass: 0.25, embers: 0.5,
              modelDetail: { geo: 1, tex: 1, anatomy: false }, combatFx: false, fxBudget: 'bare', proceduralFire: false,
              reflections: false, ao: false, volumetrics: false, refraction: false, baked: false, warmupSize: 32 },
    },
    // Baked light (js/baked-light.js), on presets with `baked`: a level's fixed point lights and the moon's visibility
    // baked into a grid of `cell` m cells (coarser on a level that would need more than `maxVolume` cells), each light
    // reaching at most `range` m (`openRange` for a light with no range of its own, a bonfire) and `maxCells` cells,
    // stopped by walls, floors and houses grown by `pad` m. A surface reads the grid `offset` m out along its normal;
    // the share of the light with no main direction lights it as fill at `fill`. Colours are stored as
    // sqrt(c / (c + encode)), so dim light keeps its precision.
    baked: { cell: 1, maxVolume: 1500000, cacheCells: 3000000, range: 30, openRange: 24, maxCells: 30, pad: 0.3, offset: 0.5, fill: 0.4, encode: 4 },
    // A fallen teammate's ember (js/revive.js): `sparks` rising `rise` m over `life` s (`fast` times as quick while
    // someone revives), a ring at the reach to stand in that fills as the revive runs; `near` m: the cue to stand in it.
    revive: { sparks: 22, rise: 1.6, life: 1.8, fast: 2.6, size: 0.11, maxPx: 16, color: 0xff7a32, hot: 0xffd890,
              ring: 0.07, near: 7, burst: 46, burstSpeed: 4.5 },
    // A fixed pool, with one/two shadowless lights reserved from the local-light budget.
    effectLight: { counts: { normal: 2, bare: 1 }, range: 8, intensity: 9, decay: 7,
                   floor: 0.65, fade: 12, maxDistance: 38, windup: 0.25, active: 1,
                   sourceRetention: 1.15, minPower: 0.01, tip: 0.8, maxDt: 0.1,
                   projectile: 0.65, breath: 1.4, sigil: 1.5, pulseSlots: 6,
                   elements: ['holy', 'fire', 'blood', 'rot', 'black', 'storm', 'toll', 'lunar', 'eclipse'],
                   storm: { intensity: 1.8, ambient: 0.24, direction: [0.7, 1, -0.45] } },
    // Foes far from the camera (js/ultra-post.js farFoes, pass 418): past `plain` m no ink shell; past `hide` m not
    // drawn (0: always drawn).
    farFoes: { plain: 30, hide: 0 },
    // Tone-mapping exposure unless a level sets its own. (pass 263) 1.1 to 0.9, the bloom's threshold 1.0 to 1.5 and the
    // mist halved: Aleix found Corvel "way way way too bright, overexposed" (v7.275.0); under the cel style's own x1.4
    // its sunlit plaster bloomed into a cream glare and the white mist washed the colour out. tools/brightness-check.cjs.
    exposure: 0.9,
    hemi: { sky: 0x000000, ground: 0x000000, intensity: 0 },  // sky/ground fill; off unless a level sets `hemi`
    // Shared art direction; expensive screen lighting remains strictly tiered. scatterLights: how many lights glow in
    // the fog (volumetrics, at most ultra.scatter.lights);
    // weatheredEnv: weathered stone and wood reflect the level too, not only metal (about 5% of the laptop's frame).
    cinematic: {
      bare: { cloudLayers: 1, aoScale: 0.25, aoSamples: 8, mist: 0, scatterLights: 1, weatheredEnv: false },
      normal: { cloudLayers: 5, aoScale: 0.35, aoSamples: 8, mist: 0.011, scatterLights: 4, weatheredEnv: false },
      clouds: { size: 256, scale: 0.65, speed: 0.003, cover: 0.48, opacity: 0.8, silver: 1.3 },
      mist: { height: 3.2, distance: 65, max: 0.32 },
      stone: { variation: 0.22, cavity: 0.24, mineral: [0.78, 0.86, 0.94] },
      surface: { macroScale: 0.065, variation: 0.24, damp: 0.38, roughness: 0.27, environment: 0.65, floorSeams: false },
      foliage: { segments: 3, bend: 0.38, rootShade: 0.38, tipShade: 1.18 },
    },
    bloom: { strength: 0.35, radius: 0.65, threshold: 1.5 },   // (pass 263) only what glows blooms (fire, sparks), not a sunlit wall
    // Colour grade (after tone mapping): cool shadows, warm highlights, a little desaturation.
    // Strongly red pixels skip the desaturation so the wind-up telegraph never dulls.
    grade: { shadowTint: [0.9, 0.96, 1.08], highlightTint: [1.07, 1.0, 0.9], saturation: 0.8, contrast: 1.05 },
    vignette: { strength: 0.3, softness: 0.65, lowHealthAt: 0.3, lowHealthRate: 3 },   // darker, redder edges below lowHealthAt
    grain: { amount: 0.006 },   // fine dithering without obscuring material detail
    rim: { strength: 0.32, power: 3.0, mixWhite: 0.45 },     // silhouette light on characters; colour from the level
    // Procedural surfaces. Patterns build the canvas textures (fractions of the texture size); kinds say how
    // each material family weathers (tile sizes in metres; colours multiply the base colour; `relief`: how deep joints
    // and cracks look to the light, fading out by `reliefFade` m; not with simpleSurfaces).
    surfaces: {
      texSize: 512, reliefFade: [4, 16],
      patterns: {
        wall:  { rows: [1 / 6, 1 / 6], slab: [0.22, 0.4], shade: [0.88, 1.08], joint: 2.2, cracks: 5, freq: 8 },
        floor: { rows: [0.14, 0.32], slab: [0.16, 0.4], shade: [0.78, 1.12], joint: 2, cracks: 7, freq: 16 },
        metal: { rows: null, cracks: 0, streaks: 50, freq: 18 },
        plaster: { rows: null, cracks: 14, freq: 9 },
        tiles: { rows: [1 / 16, 1 / 16], slab: [0.06, 0.1], shade: [0.82, 1.12], joint: 1.6, cracks: 2, freq: 12 },
        sand: { rows: null, cracks: 0, freq: 28 },   // (pass 329) fine grain, no joints: a beach (a room's `ground: 'sand'`)
        rock: { rows: null, cracks: 11, freq: 5 },   // (pass 427) weathered bedrock: broad mottling and cracks, no joints (Hushfall's pillar tops)
        planks: { rows: [1 / 8, 1 / 8], slab: [0.55, 1.1], shade: [0.68, 1.16], joint: 2.6, cracks: 0, freq: 22 },   // (pass 441) a boardwalk: long planks side by side, each its own shade (Stormhold's stilt-walks)
      },
      kinds: {
        stone: { side: 'wall', top: 'floor', tileSide: 3, tileTop: 4, detail: 0.5, crack: 0.3, grimeColor: 0x9a9286,
                 grimeHeight: 1.5, mossColor: 0x5a6448, moss: 0.5, roughVar: 0.35, rustColor: 0x000000, rust: 0, relief: 0.055 },
        metal: { side: 'metal', top: 'metal', tileSide: 1.2, tileTop: 1.2, detail: 0.5, crack: 0.2, grimeColor: 0x8a8278,
                 grimeHeight: 1.0, mossColor: 0x000000, moss: 0, roughVar: 0.3, rustColor: 0x5a4030, rust: 0.35, relief: 0 },
        wood:  { side: 'metal', top: 'metal', tileSide: 0.6, tileTop: 0.6, detail: 0.55, crack: 0.2, grimeColor: 0x7a7268,
                 grimeHeight: 0.3, mossColor: 0x000000, moss: 0, roughVar: 0.2, rustColor: 0x000000, rust: 0, relief: 0.2 },
        plaster: { side: 'plaster', top: 'plaster', tileSide: 2.5, tileTop: 2.5, detail: 0.4, crack: 0.25, grimeColor: 0x8a7e6c,
                   grimeHeight: 1.4, mossColor: 0x5a6448, moss: 0.12, roughVar: 0.25, rustColor: 0x000000, rust: 0, relief: 0.2 },
        sand:  { side: 'sand', top: 'sand', tileSide: 3, tileTop: 6, detail: 0.45, crack: 0, grimeColor: 0xc8b48a,
                 grimeHeight: 0.4, mossColor: 0x000000, moss: 0, roughVar: 0.15, rustColor: 0x000000, rust: 0, relief: 0 },
        basalt: { side: 'rock', top: 'rock', tileSide: 4, tileTop: 7, detail: 0.8, crack: 0.6, grimeColor: 0x8a8478,
                  grimeHeight: 0.5, mossColor: 0x6a7058, moss: 0.25, roughVar: 0.3, rustColor: 0x000000, rust: 0, relief: 0 },
        boards: { side: 'planks', top: 'planks', tileSide: 2.4, tileTop: 2.4, detail: 0.6, crack: 0, grimeColor: 0x3a342c,
                  grimeHeight: 0.3, mossColor: 0x3a4a3a, moss: 0.2, roughVar: 0.25, rustColor: 0x000000, rust: 0, relief: 0.2 },   // (pass 441) a room's `ground: 'boards'`
        roof:  { side: 'tiles', top: 'tiles', tileSide: 2.2, tileTop: 2.2, detail: 0.6, crack: 0.2, grimeColor: 0x6a6058,
                 grimeHeight: 0.01, mossColor: 0x4a5438, moss: 0.3, roughVar: 0.3, rustColor: 0x000000, rust: 0, relief: 0.25 },
      },
      materials: { stone: 'stone', edge: 'stone', wall: 'stone', dark: 'stone', ceiling: 'stone',   // MAT entry -> kind
                   iron: 'metal', bonfireSword: 'metal', log: 'wood' },
    },
    // Characters: cloth desaturated toward grey, a separate (pale) skin or helmet material.
    enemy: { desaturate: 0.3, darkMul: 0.6, skin: 0xa8a294, skinRoughness: 0.75 },
    windupGlow: { color: 0x2f8fff, boost: 2.6, opacity: 0.85, size: 1.5, along: 0.6, backing: { dim: 0.75, opacity: 0.6, size: 0.75 } },   // additive halo on the blade, blue: a counter turns it (freeflow's signal, pass 408; it was red); ignores fog; (pass 276) boost 2.2 to 2.6: it washed out on the daylight levels; `backing` (pass 284): a deep disc of its colour drawn under it, size a share of the halo's, so it reads on a pale floor too
    weaponEmbers: { color: 0xff7a30, boost: 1.6, size: 1.1, opacity: 0.55, pierce: 0.6, edge: 2.2 },   // a weapon glowing with embers
    // Every attack no counter turns (a red `signal`, pass 408: freeflow's colours, Aleix 2026-12-05; it was a cold blue
    // until then) has a red blade: dodge it or jump it. Roll-only attacks also show a faint ground ring as the wind-up
    // starts (`ring`: size, `opacity`: its peak).
    rollOnlyGlow: { color: 0xff2a10, boost: 2.6, ring: 2.4, opacity: 0.45 },
    // A `heavy` attack's wind-up (pass 96, the only blows that stagger the player): the whole body warms to amber as it
    // winds up, up to `tint` (emissive) at the strike; a steady rise, no flash.
    // A model with an `edgeTell` (pass 113) keeps its body clear: its edge halo grows by `edge` of its size instead.
    heavyTell: { color: 0xff8a1a, tint: 0.7, edge: 0.8 },
    // A body in a boss's grip (a hit's `seize`, pass 72): bone splinters as the hand closes, white-hot embers off it every
    // `every` s while it burns, a spray at each struggle, and a last one when it is thrown or tears loose.
    grip: { seize: { color: 0xe8e0cc, count: 22, speed: 5 }, burn: { color: 0xffb060, count: 3, speed: 2.2 }, every: 0.09,
            struggle: { color: 0xfff0d8, count: 7, speed: 3.5 }, free: { color: 0xffa040, count: 18, speed: 5 } },
    // A ring hitbox (a knell along the floor) drawn where it is, as wide as it hits, on every preset (js/ring-waves.js);
    // `fade` s after it closes. A boss's binding circle (a phase's `tether`, js/tether.js): its line `width` m, the
    // flash and `dust` when it breaks.
    ringWave: { color: 0xf0e2c0, opacity: 0.8, fade: 0.3, pool: 6 },
    stormMark: { color: 0xbfe0ff, warnColor: 0xff4a3a, warn: 1.2, bolt: 0xd8ecff, crown: 0.7, lift: 0.45, spin: 2.2, floor: 0.45, floorWarn: 0.8,   // (pass 441) the storm's mark (js/storm-mark-view.js): its crown, its splash ring, its bolt
      height: 22, jitter: 2.2, width: 0.22, life: 0.3 },
    // (pass 447) the lamps' beams (js/lamp-light-view.js): `range` m from the player a beam is drawn; the floor's wedge and the
    // air's cone (colour, opacity at the lens and at the reach's end), the lens' glow; a lit reflection's flare (gold, `flare` opacity, eased at `rate`)
    lampBeam: { range: 60, pool: 10, color: 0xffc860, floor: [0.62, 0.2], air: [0.1, 0.0], lens: 0xfff0c0, lensSize: 0.9, flare: 0.85, flareColor: 0xffd060, rate: 10, glassColor: 0x9ab8ff },
    airLine: { hose: 0xe8461c, air: 0xe8fbff, ring: 0x6af0e0, pumpRing: 0xe8fbff, seal: 0xf0a020, opacity: 0.9, pumpOpacity: 1, ringWidth: 0.2, pad: 0.5,   // (pass 446) the air line (js/airline-view.js): the hoses, a loose wound's clock, the air pumping back
      hoses: [0xe8461c, 0x24c8b0, 0xb05cff, 0xf4f0e0], strike: 0xf0a020,   // each line of a fight its own hose colour (pairs read apart in a crowd); `strike`: the ring on a wounded body's partners (strike here now)
      width: 0.07, segments: 10, pool: 20, sag: 0.25, high: 0.62, pulses: 3, flow: 9, near: 70 },
    ringRopes: { heights: [0.8, 1.15, 1.5], strand: 0.055, red: 0xd8281e, white: 0xfff4e0, post: 0x6a1a10, postR: 0.13, postH: 1.75, straight: 0.97, bow: 1.1, spring: 5, trail: 0.05, trailDust: 2, hitRing: 1.6, hitDust: 10, tilt: 1.15, lift: 0.7, ease: 9 },   // (pass 444) the ring's ropes (js/ring-ropes-view.js): three strands, posts where they turn, a bow where a body met them
    mendRing: { color: 0xffc860, opacity: 0.85, width: 0.16, pad: 0.45, pool: 8, glow: [0.45, 0.9], glowColor: 0xfff2c0, glowH: 2.8, glowW: 0.6, thread: 0.08 },   // (pass 436) a foe falling mending (js/mend-view.js): a gold clock round it, closing as it mends, a glow rising off it (dim to bright as it nears standing; a reader: "make a mending body loud from across the deck"), a thread from a raiser's lantern
    // A ground area attack's whole reach on the floor from the start of its wind-up (js/area-marks.js, CONFIG.area, pass 93):
    // its line and fill at `opacity`, gone `fade` s after its strike; `pool` marks at once. Its colour is its own (PLAN R4):
    // an acid yellow-green, away from the wind-up glow's blue (windupGlow), the heavy's amber, the unparryable's red and
    // the ring waves' cream, so the floor's "get out" never reads as the blade's "deflect now".
    areaMark: { color: 0xc8f03c, opacity: 0.85, fade: 0.25, pool: 8 },
    // Boss Rush's legendaries drawn (js/ability-fx.js). `near`: within this many m of the player a power shakes
    // the camera; `cool`: the colour a meteor's crater cools to. Meteor: its column of fire `column` m tall falls
    // in `fall` s, `width` m wide, the shock ring spreads in `ring` s, the crater (`glow` times as bright) cools by
    // `crater` s. Storm: a bolt from `height` m above the boss, `jitter` m jagged, `width` m wide, gone in `life`
    // s, its scorch `scorch` m across; first its dragon, `dragon`: glowing `color`, a body `length` of its path long, `width` m thick,
    // `jitter` m crackling, rising `rise` m and coiling `coil` m out and `turns` times round the boss, writhing `wave` m,
    // a head `head` m with open jaws, gone `linger` s after it lands. Rift: the wave spreads in `wave` s, the clock turns `turn` rad/s, a stopped
    // enemy is tinted `tint`. Blades: `per` ghost swords a blow (`glow` times as bright), `stagger` s apart,
    // `length` m long, falling `height` m in `fall` s to stand `sink` m deep up to `spread` m out from the boss,
    // gone `linger` s later, `pool` of them. Moon: `size` m across, `height` m over a teammate holding it (the
    // holder's own: `skySize` m, `distance` m off where their camera looked, `up` of the way to the top of the view
    // and `right` of the way across), red motes rising round them every `motes` s, fading in and out over `fade` s,
    // its holder tinted `tint`; each blow's slash `slashSize` m, gone in `slash` s, and their blade trail (Ultra)
    // red at `trail` times its glow. Perks: the rares' small cues; `picked`: the ring round the player as a pick is made, in
    // its rarity's colour. Twin (Ember Twin): its embers' `color` and white-hot `core`, how bright its edges (`rim`)
    // and middle (`body`) burn and how much they `flicker`; it stands where the engine puts it (CONFIG.abilities.summons:
    // off the boss's far flank, so the boss never hides it from its holder's camera), turning at `turn` (1/s); it rises in `rise`
    // s and burns away in `fade` s, sheds a mote every `motes` s, glows `strikeBoost` brighter for `strikeGlow` s as
    // it strikes, and its slash is `slashSize` m, gone in `slash` s. Hound (Grave Hound, js/summon-beasts.js): its
    // fire's `color`, `core` and `eye`, `flicker`; turning at
    // `turn`, up in `rise` s, gone in `fade` s; a full gallop from `gallopAt` m/s, `strideRate` strides a second at it and
    // `prowlRate` while it waits; a bite's lunge `lunge` s with the jaws closing `snapAt` of the way in, glowing
    // `biteBoost` brighter; a howl `howlTime` s; pulled straight to the engine's place past `snap` m off; a mote every
    // `motes` s. Gale: the crescent `size` m across (at a `width`
    // of 1.6 m), flying `lift` m up at `speed` m/s, tilted up to `roll` rad, gone `fade` s after its reach. Pyre: the
    // pillar `height` m tall and `pad` m wider than the boss, up in `rise` s, out in `fade` s, motes every `motes` s and
    // a light every `lightEvery` s. Flare (Counterflame): its flare `size`. Spark (Static Edge): a bolt from `height`
    // m over the boss, `width` times the storm's. `shake`: [time, amplitude]; `burst`: the Low
    // preset's particles (js/fx.js).
    // A legendary's impact frame (design/abilities/STYLE.md rule 8, js/impact-frame.js): the screen inverted to two tones
    // for `time` s at its peak, `gap` s at least between two (under 3 Hz), only within `near` m of the player; reduced
    // motion: darkened to `darken` for `calm` s instead. An Ultimate's anticipation dims the world up to `dim` darker, in
    // `dimSteps` steps (Ultimates I).
    impactFrame: { time: 0.06, calm: 0.15, darken: 0.7, gap: 1, near: 30, filter: 'grayscale(1) invert(1) contrast(6)', dim: 0.2, dimSteps: 10 },
    abilityFx: {
      near: 14, cool: 0x2a0c06,
      // The plain commons' touches (js/ability-touch.js), seconds of real time and metres. Keen Edge (`edge`): the glint
      // runs hilt to tip in `run`, gone in `fade`, at `bright` by level (a level each `step` of the damage mod). Iron
      // Blood: `sparks` off the forearm. Light Step (`feather`): it flicks `lift` m back and up in `flick`, fading from
      // `fadeAt` to `life`. Quick Draught (`flask`): held `hold`, gone in `fade`. Keen Eye (`ring`): `radius` m, one
      // every `gap` s at most (under 3 Hz). Cold Riposte (`frost`): the crust `length` m, grown in `grow`, `flakes` off
      // at `flakeAt`. Headsman (`ink`): the stroke `length` by `width` m at `tilt` rad, wiped on in `sweep`.
      touch: {
        edge: { run: 0.18, fade: 0.08, size: 0.32, color: 0xf4f1e8, bright: [0.4, 0.55, 0.7, 0.85], step: 0.08 },
        iron: { sparks: 6, color: 0xf4f1e8 },
        feather: { flick: 0.3, fadeAt: 0.2, life: 0.45, lift: 0.4, size: 0.45 },
        flask: { hold: 0.06, fade: 0.08, size: 0.5, color: 0xe8b56a },
        ring: { radius: 0.9, gap: 0.4, color: 0xf4f1e8, peak: 0.7 },
        frost: { length: 1.5, grow: 0.25, flakeAt: 0.25, fadeAt: 0.3, life: 0.55, flakes: 10, color: 0xe8ecea },
        ink: { length: 4, width: 0.5, tilt: 0.52, sweep: 0.08, fadeAt: 0.2, life: 0.5 },
      },
      // The blade's commons (js/common-fx.js), each in s and m: Spark Step's line `draw`s on, its star snaps `snapAt` s
      // after; Ember Lick's tongue `sweep`s out `length` m; Petal Cut's line hangs `thin` m wide (up to `wait` s for its
      // opening), `widen`s to `wide` and is gone at `show`; Echo Step's crescent is `size` m at `height` m; Dust Devil's
      // band turns `turns` times in `spin` s to `reach` of the whirl radius, `height` m tall. Counts are on Ultra.
      common: {
        spark: { width: 0.45, draw: 0.08, snapAt: 0.08, star: 0.6, sparks: 12, fadeAt: 0.2, life: 0.5 },
        lick: { length: 1.4, sweep: 0.1, life: 0.25, embers: 8 },
        molten: { star: 0.5, drops: 20 },
        cut: { length: 1.6, thin: 0.03, wide: 0.14, widen: 0.06, show: 0.25, wait: 1, petals: 6 },
        image: { size: 1.4, height: 1.1, life: 0.4, flakes: 16 },
        whirl: { reach: 0.75, height: 1.2, turns: 1.5, spin: 0.35, life: 0.55, grit: 14 },
        // Batch 3 (the guard and the run): a ring on the ground grows from `from` to `to` m across in `life` s; the
        // thorns pop to `size` m and are gone by `life`; the veil stands `height` m round its holder, `width` m across;
        // the shards burst `count` flakes; `motes` rise off the holder as the keys fill.
        ring: { ringFrom: 0.6, ringTo: 2.2, dash: 0.25, start: 0.6, kindred: 3.2, life: 0.45 },
        thorns: { size: 1.1, life: 0.32, flakes: 8 },
        veil: { height: 2.1, width: 1.5, turn: 0.5, opacity: 0.55, ash: 18 },
        shards: { count: 14, star: 0.75 },
        // Mirror Shard's returning bolt: `length` m, an ink outline `ink` times its size, `shards` shed along its way
        // (each living `shardLife` s), a `star` m across at the clash and on the shooter.
        mirror: { length: 1.2, width: 0.1, ink: 1.6, shards: 14, shardLife: 0.5, star: 0.6 },
        motes: 10, burn: 6, iron: 0.35,   // `iron`: Grit's grey on the body (emissive)
      },
      // The rares' perks (js/rare-fx.js, design/abilities batch 4), in blue cel ink, each in s and m. `crack`: a cracked
      // guard's glow on an Opportunist holder's screen (js/finisher-fx.js). Counterstep's ribbon is `band` m tall and
      // `draw`s on, its ring waits `land` s; the blade's light (Vengeance's flame, Bastion's hum, Patience's still edge) is
      // `width` m across and dims over the last `dim` s; Bloodthirst's motes orbit `orbit` m out, spiral in over `spiral`
      // s; Last Breath breathes every `breath` s; Patience's stroke is `stroke` m long; Grave Feast's droplets fly `feed` s.
      rare: {
        crack: 0x8fb8dc, band: 0.32, draw: 0.12, land: 0.12, ribbonLife: 0.45, flakes: 10,
        width: 0.2, dim: 0.5, orbit: 0.6, spin: 2.4, spiral: 0.4, breath: 1.2, puff: 0.6,
        answer: 1.2, chip: 0.5, star: 0.9, glint: 0.6, stroke: 4, strokeLife: 0.6, tongue: 1.4, flameLife: 0.5, feed: 0.5,
        ring: { from: 0.5, to: 1.6, life: 0.5 },
        afterimage: 0x8fb8dc,   // Counterstep's step and a dash in Last Breath's band leave blue copies (js/afterimage.js)
      },
      // The rares' new triggers (js/rare-strike-fx.js, batch 5), in m and s: Riptide's crest stands `crest` m tall; Moonfall's
      // crescent is `moon` m tall, formed `moonLift` m up, its floor cut `cutWidth` m wide; Iron Cyclone's blades turn at
      // `waist` m, its dust ring lives `dustLife` s; Petal Storm's star is `burst` m, its petals `petal` m, whirling `whirl`
      // rad; Ironclad's shell is `shell` m across; Hunting Call's chevron `mark` m.
      // Strike I (js/strike-fx.js, batch 6), in m: Fire Burst's petals stand `petal` tall, `petalGap` off the boss's body, its
      // burst `burst` across; slash arcs `sweep`; Wind Blade's crescent `crescent` across at `waist` up, a cut's star
      // `cutStar`; Frost Spike's tallest spike `spike`; Stone Fist `fist` tall; Rising Fang `fang` tall; Thunderclap's star `clapStar`.
      // Strike II (js/strike-fx-2.js, batch 7), in m: the flurry's fan `fan` long; the drill's cone `drill` long; a stitch
      // spike `spike` tall; the spinning blade's disc `disc` across at `waist` up; a clone `clone` m off the boss's body;
      // Quick Draw's line at `waist` up.
      // Guard I (js/guard-fx.js, batch 8), in m: Mending's ring `mend` across rising `mendRise` up in `mendTime` s; Iron
      // Stance's shell `shell` out from the body and its star `star`; Iron Root's roots `roots` across; Unbroken's flame
      // `flame` tall (`flare` at a blow held) and its ring `flareRing`; Ember Mail's plates `plate` across.
      // Guard II (js/guard-fx-2.js, batch 9), in m: Mirror Ward's pane `pane` across, `paneOff` before the body; a burst's
      // star `star`; Ash Husk's ring `huskRing` and scorch `scorch`; Waiting Blade's dial `dial` and answering arc `answer` at
      // `waist` up; Hourglass's ring `rewindRing`; Binding Seal's strip `seal` tall, hung at `sealUp` of the boss's height.
      // Legendaries II (js/legend-fx-2.js, batch 14), in m and s: Hundred Suns' sheets `sunHeight` tall at their root,
      // erupting in `sunOpen`, burning `sunBurn` then shrinking into the boss over `sunFade`; Thunder God Step's line
      // `line` wide (its ink `lineInk`), held `lineHold` then burning from both ends over `lineBurn`, `lineUp` above the
      // feet, its scorch fading over `scorch`, the impact frame at most one per `lineFrame`; Fourfold's waist ring
      // `waist` up and `waistRing` across, its threads `threads` s; a shade clone's eyes open at `eyes`, sinks over `sink`,
      // its ink slash `slash` across for `slashLife`.
      // Ultimates I (js/legend-fx-3.js, batch 15), in m and s. Thunder Call: its sky slit `sky` m over the boss, `slit`
      // across; the dragon `dragon` m thick at its head, coiling `coil` m out from the boss at `coilUp` m; each bolt
      // gone in `bolt`. Cataclysm: its cracks `crack` wide, the dome to `dome` m in `domeTime`, the shock ring out in
      // `ring`; slabs thrown `slabUp` m/s up and `slabOut` out, gone after `slabLife`. Heaven's Lance: the sigil
      // `sigil` across, a column `column` m round to `columnTop` m up, `see` see-through within `seeNear` m of the
      // player. Frozen Lotus: the frost ring `frost` across; each spear holds `spearLife`. Tempest: a funnel `funnel`
      // m tall from `funnelBase` to `funnelTop` m round, turning `spin` rad/s, `rain` drops; after `full` s, half
      // (the long-aura budget). Each fades out over `fade`.
      ults1: { sky: 14, slit: 7, dragon: 0.8, coil: 2.6, coilUp: 3.4, bolt: 0.16, crack: 0.55, dome: 3, domeTime: 0.5, ring: 0.4, slabUp: 8, slabOut: 4,
        slabLife: 1.5, sigil: 4.2, column: 1.5, columnTop: 18, see: 0.35, seeNear: 3, frost: 5, spearLife: 0.45, funnel: 14, funnelBase: 1.4,
        funnelTop: 6, spin: 2.6, rain: 60, full: 2, fade: 0.4 },
      // Ultimates II (pass 157, js/legend-fx-4.js), m and s: the wave rises `waveAhead` in front of its holder (behind, it
      // filled the camera) at `waveHeight` of
      // its model's 9 m and crashes over `waveCrash`; the sword (its model 31 m) at `sword` scale forms `skyHigh` over the
      // boss in `form`, drops in the last `drop` of its lead, stands `bury` deep for `planted` (edges cooling over `cool`),
      // then sinks `sink`; see-through (`see`) within `seeNear` of its reach; the bird at `bird` scale `birdUp` over its
      // body's feet, `flap` rad/s, its trail `trail` wide, a `landRing` ring; the star `kindle` in the hand, a `sphere`
      // in a `corona` held `starUp` up, a `scorch` left; `crater` the sword's.
      ults2: { waveAhead: 2.5, waveHeight: 0.42, waveCrash: 0.45, sword: 0.3, skyHigh: 11, form: 0.4, drop: 0.16, bury: 1.2, planted: 1.3, cool: 1.1, sink: 2.5,
        see: 0.4, seeNear: 2, markSize: 4, crater: 6, bird: 0.5, birdUp: 0.9, flap: 16, trail: 0.9, landRing: 2.2, kindle: 0.9, sphere: 1.4, corona: 4.2,
        starUp: 1.6, scorch: 7, fade: 0.4 },
      // Ultimates III (pass 158, js/legend-fx-5.js), m and s: the ink circle `enso` m across, closing `close` s after the
      // press, its grade `half` as strong for a viewer who isn't its holder, fading over `inkFade`; each echo a brush stroke
      // `stroke` m long; Severance's line `cutUp` off the floor, its split `split` px for
      // `splitTime` s; the giant `giantAhead` before its holder and `giantSide` to its left (in the chase camera's sight),
      // its arms `chest` up its body, see-through (`see`) while an enemy in its reach winds up, its arc's smear `smearUp` off the floor; the legion `riders` and `spearmen` strong,
      // charging at `speed` m/s, `ranks` deep in `rankGap` m rows.
      ults3: { enso: 14, close: 0.7, half: 0.5, inkFade: 0.5, stroke: 2.4, cutUp: 1.2, split: 6, splitTime: 0.15,
        giantAhead: 10, giantSide: 6, chest: 8.5, see: 0.35, smearUp: 2.2, riders: 8, spearmen: 10, speed: 10, ranks: 6, rankGap: 2.2 },
      // Story's four (pass 159, js/story-fx.js), m and s: the scarf `scarfUp` off the floor; the shield `shield` m tall,
      // `shieldOut` before its holder; the Seven sinking over `sevenSink`; the bell hung `bellHigh` over the boss's head,
      // never smaller than `bellMin` of its model, its shards for `shardLife`, a toll's ring `tollRing` m across, its ink
      // `inkReach` m round the boss and `half` as strong for a viewer who isn't its holder.
      story: { scarfUp: 1.3, shield: 2.4, shieldOut: 1.0, sevenSink: 0.8, bellHigh: 3, bellMin: 0.4, shardLife: 1.4, tollRing: 9, inkReach: 10, half: 0.5 },
      legends2: { sunHeight: 2.2, sunOpen: 0.08, sunBurn: 0.6, sunFade: 0.7, line: 0.26, lineInk: 0.44, lineHold: 0.14, lineBurn: 0.5, lineUp: 0.9,
        scorch: 1.6, lineFrame: 3, waist: 1.0, waistRing: 1.4, threads: 0.3, eyes: 0.15, sink: 0.4, slash: 2.2, slashLife: 0.28 },
      guard2: { pane: 1.3, paneOff: 0.75, star: 1, huskRing: 1.3, scorch: 2.6, dial: 1.8, answer: 4, waist: 1.1, rewindRing: 1.6, seal: 1.2, sealUp: 0.85 },
      guard: { faint: 0.2, mend: 1.1, mendRise: 1.9, mendTime: 0.5, shell: 0.04, star: 0.9, roots: 2.4, flame: 1.2, flare: 2.2, flareRing: 3, plate: 0.55 },
      strike2: { fan: 2.6, drill: 1.4, drillTurn: 0.9, drillPitch: 0.35, spike: 2.5, disc: 1.4, waist: 1.1, clone: 2.2 },
      strike: { petal: 2.4, petalGap: 0.5, burst: 2.2, sweep: 2.4, crescent: 3.2, waist: 1, cutStar: 1.1, spike: 2.4, fist: 3, fang: 4, clapStar: 0.9 },
      rareStrike: { tide: 3, crest: 1.6, moon: 3.2, moonLift: 1.6, cutWidth: 0.5, waist: 1, dustLife: 0.45, burst: 1.4, petal: 0.32, whirl: 3.5, shell: 1.9, mark: 0.75 },
      meteor: { color: 0xff7a2a, core: 0xffe6b8, column: 22, width: 1.8, glow: 1.8, fall: 0.5, ring: 0.55, crater: 3.2, shake: [0.45, 0.35],
        burst: { count: 40, speed: 9, color: 0xff8a3a } },
      // Storm King's crown (batch 13): ember `points` on the floor where the bolts will fall, each bolt white-violet in a
      // black ink stroke standing `after` s, all bending in over `converge` s into one bolt of `fall` width into the boss;
      // `shards` ember shards, a crown scorch `scorch` m out cooling over `cool` s.
      crown: { color: 0x8f7cf0, core: 0xece6ff, edge: 0xe59a5c, ink: 0x0b0b0f, fall: 0.4, height: 14, jitter: 1.8, width: 0.12,
        after: 0.3, converge: 0.15, cool: 0.8, scorch: 1.15, shake: [0.3, 0.2], arcs: 20,
        shards: { count: 24, speed: 9, color: 0xe59a5c }, burst: { count: 10, speed: 5, color: 0xece6ff } },
      // Gale Crescent's cage (batch 13): `n` crescents `size` m in three tiers round the boss, turning `spin` rad/s (half
      // under reduced motion), a floor ring; open in `close` s, flung `out` m in `burst` s at its end. `see`: a crescent
      // on the camera's side, this opaque.
      cage: { color: 0xe8eef4, edge: 0xe59a5c, ink: 0x0b0b0f, n: 12, size: 2.3, pad: 0.7, spin: 7, climb: 0.6, close: 0.1, burst: 0.4, out: 3, see: 0.4,
        slivers: 4, light: 4, shake: [0.14, 0.06] },
      storm: { color: 0xa9c9ff, core: 0xffffff, height: 16, jitter: 2.4, width: 0.14, life: 0.32, scorch: 1.6, shake: [0.18, 0.12],
        dragon: { color: 0x3d6dff, length: 0.5, width: 0.2, rise: 3, coil: 2.8, turns: 1.5, wave: 0.45, head: 0.5, linger: 0.22, jitter: 0.28 },
        burst: { count: 24, speed: 7, color: 0xbcd6ff } },
      rift: { color: 0xb48cff, core: 0xe6dcff, wave: 0.45, turn: -0.9, tint: 0.65, shake: [0.2, 0.12],
        burst: { count: 26, speed: 5, color: 0xcbb4ff } },
      blades: { color: 0xfff0c8, glow: 1.6, length: 3.2, sink: 0.6, spread: 1.6, height: 8, fall: 0.22, linger: 0.5, per: 3, stagger: 0.07, pool: 18,
        burst: { count: 8, speed: 4, color: 0xffe2a0 } },
      moon: { color: 0xff2a3a, height: 9, size: 4.5, distance: 90, up: 0.62, right: 0.28, skySize: 22, fade: 0.6, tint: 0.12, motes: 0.12, slash: 0.36, slashSize: 3.2, trail: 1.3,
        burst: { count: 30, speed: 5, color: 0xff3a48 } },
      // The Ember Twin (batch 13, its own model `emberTwin`): cel ink, each slot flat (`slots`, lit in two bands), a hard
      // `color` rim inside a black ink edge, its cracks and eyes (`glows`) white-hot `core`.
      twin: { color: 0xe59a5c, core: 0xfff3dc, ink: 0x0b0b0f, model: 'emberTwin', glows: ['crack', 'eye'],
        slots: { ash: 0x3a302a, scarf: 0x7a2416, blade: 0x4a3e36, strap: 0x3a302a, iron: 0x3a302a }, rim: 2.4, body: 0.3, flicker: 0.22, turn: 10,
        rise: 0.5, fade: 0.8, motes: 0.06, strikeBoost: 0.8, strikeGlow: 0.25, slash: 0.3, slashSize: 2.6, shake: [0.16, 0.08],
        burst: { count: 30, speed: 5, color: 0xff8a3a }, hitBurst: { count: 10, speed: 4, color: 0xffa050 } },
      // The beasts (js/summon-beasts.js, pass 141): cel ink with a hard `color` rim, lit in two bands (`ink` in shade, `lit`
      // in the light), their bright slot (the hound's bone, the fox's flame) `color` at its edges and `core` inside, an ink
      // outline `outline` m thick. `size`: the gait's lifts and reaches next to the hound's; `climb`: s before it moves. `pool`: the ink pool it climbs
      // out of, m across. Fox: its flame `ring` on the floor, a tongue every `every` s, each `width` m and burning `life` s.
      hound: { color: 0x8fb8dc, core: 0xf2f6fa, eye: 0xf2f6fa, ink: 0x0b0d12, lit: 0x26303e, bright: 'bone', outline: 0.012, size: 1, climb: 0.35, flicker: 0.12, turn: 9, rise: 0.55, fade: 0.7,
        gallopAt: 5, strideRate: 2.6, prowlRate: 0.7, lunge: 0.42, snapAt: 0.3, howlTime: 1.1, biteBoost: 0.9, snap: 2.5, motes: 0.09, pool: 1.8,
        shake: [0.12, 0.06], burst: { count: 24, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 8, speed: 4, color: 0xcfe4f2 } },
      fox: { color: 0x8fb8dc, core: 0xf2f6fa, eye: 0xf2f6fa, ink: 0x0b0d12, lit: 0x3a5068, bright: 'flame', outline: 0.01, size: 0.7, climb: 0, flicker: 0.3, turn: 14, rise: 0.4, fade: 0.6,
        gallopAt: 3, strideRate: 3.6, prowlRate: 3.6, lunge: 0.25, snapAt: 0.45, howlTime: 0.8, biteBoost: 0.8, snap: 2.5, motes: 0.06, pool: 1.1,
        ring: { every: 0.07, width: 0.3, life: 1.5 },
        shake: [0.08, 0.04], burst: { count: 20, speed: 5, color: 0x8fb8dc }, hitBurst: { count: 6, speed: 5, color: 0xf2f6fa } },
      // The Lantern Spirit (js/summon-lantern.js): its paper `color` lit from inside, the eye's `core`, ribs `ink`; it bobs
      // `bob` m every `bobTime` s; it unfolds in `rise` s and folds in `fade` s; a fireball `ball` m across, its burst `burst`
      // m on the boss; the warm line runs to its holder in `warm` s.
      lantern: { color: 0x8fb8dc, core: 0xf2f6fa, deep: 0x2c5f8a, ink: 0x0b0d12, outline: 0.006, bob: 0.08, bobTime: 2.2, rise: 0.5, fade: 0.6, ball: 0.3, burstSize: 0.8,
        warm: 0.25, puff: 0.2, sway: 0.35, turn: 8, motes: 0.5,
        burst: { count: 8, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 8, speed: 4, color: 0xf2f6fa } },
      // The birds (js/summon-birds.js, pass 144): the beasts' cel bands (`ink`, `lit`, a `color` rim; `light` the slot drawn
      // bright: the hawk's bolts, the owl's eyes; the owl's `bar` slot in its own bands `bar`/`barLit`), at `size`. They
      // beat `flap` times a second, `wing` rad, gliding at `glide` of a beat; `turn` how fast they head round; `rise` s to
      // form as they leave their holder, `fade` s to burn away. A strike lights them `glowBoost` for `glowTime` s. Hawk:
      // `climb` s back up after a dive, its star `star` m and scorch ring `scorch` m. Owl: its rune `rune` m on the boss's
      // back at `runeUp` of its height, pulsing `pulse` Hz (under 1), bursting in `burstTime` s with a ring `burstRing` m.
      hawk: { ink: 0x0b0d12, lit: 0x2a3646, color: 0x8fb8dc, core: 0xf2f6fa, eye: 0xf2f6fa, light: 'bolt', outline: 0.012, size: 1.3, flicker: 0.25,
        flap: 2.6, wing: 0.45, glide: 0.25, turn: 6, rise: 0.6, fade: 0.6, glowBoost: 1, glowTime: 0.4, motes: 0.08, climb: 0.7, star: 1.4, scorch: 1.8,
        shake: [0.14, 0.08], burst: { count: 18, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 14, speed: 6, color: 0xf2f6fa } },
      owl: { ink: 0x4a505c, lit: 0xc9ced8, bar: 0x0b0d12, barLit: 0x1e2430, color: 0x8fb8dc, core: 0xf2f6fa, eye: 0xf2f6fa, light: 'eye', outline: 0.012, size: 1.2, flicker: 0,
        flap: 1.4, wing: 0.55, glide: 0.6, turn: 4, rise: 0.6, fade: 0.7, glowBoost: 1.4, glowTime: 0.5, motes: 0.15,
        rune: 0.75, runeUp: 0.6, pulse: 0.8, burstTime: 0.3, burstRing: 2.2, burst: { count: 16, speed: 3, color: 0xc9ced8 } },
      // The Ink Crows (js/summon-crows.js): `count` crows a swarm at `size`, in cel bands with a `color` rim and an ink
      // outline; they pour off their holder `stagger` s apart, each in `pour` s, and ring the boss's head (at `head` of its
      // height) `ring` m out, turning `spin` rad/s, `spread` m of height between them, catching their slot at `follow`;
      // a peck's dart in and back takes `dart` s; they beat `flap` times a second, `flapAmp` of the wing; the draw's
      // tightening lasts `cryTime` s; they scatter in `fade` s.
      crows: { ink: 0x0b0d12, lit: 0x232a36, color: 0x8fb8dc, eye: 0xf2f6fa, outline: 0.008, count: 8, size: 1, stagger: 0.06, pour: 0.6, head: 0.9,
        ring: 0.8, spin: 2.4, spread: 0.7, follow: 6, dart: 0.25, flap: 7, flapAmp: 0.9, cryTime: 0.7, fade: 0.6,
        burst: { count: 16, speed: 4, color: 0x8fb8dc } },
      // The Stone Guardian and the Lancer of Ash (js/summon-figures.js). Each is its own `model` (the guardian's since
      // pass 78, the lancer's since pass 80) at `scale` and `bulk`, each material slot drawn in its `slots` colour and its
      // `glows` lit, standing in the `idle` style. `solid`: lit (`stone`, or the slot's colour) with a glowing rim; else a
      // ghost of light. `floor`: it rises out of the floor; else it forms from the feet up. `guard`: a key pose held while
      // it isn't striking; `cry`: the one it strikes, `cryTime` s, as it draws the boss's eye.
      // `moves` (pass 81): its own blows, taken in turn, one per blow the engine lands. Each is drawn from its key poses
      // (`pose`, js/data/attack-poses.js; no enemy strikes with them) on the timeline of its `hits` and `recovery`, its
      // wind-up played before the blow is due. `hop`: m it leaps through the wind-up and falls through the strike;
      // `impact`: where the blow meets the floor, `ahead` m before it (a ring, a crack, dust, stone chunks, `shake` x the
      // kind's shake if the player is near).
      guardian: { model: 'stoneGuardian', idle: 'still', scale: 1.37, bulk: 1.06, floor: true,
        slots: { stone: 0x8e897e, worn: 0x504d47 }, glows: ['rune'], solid: true, stone: 0x6e6a62, color: 0x8fb8dc, core: 0xf2f6fa, rim: 0.9, body: 0.25,
        flicker: 0.08, turn: 6, rise: 0.9, fade: 0.9, strikeBoost: 0.9, strikeGlow: 0.3, motes: 0.14, cryTime: 1.2, shake: [0.22, 0.16],
        guard: { armL: [-0.75, 0, -0.25] },
        // The brace (pass 141): the shield planted before it, the right fist struck against its face.
        cry: { armL: [-0.5, 0, -0.2], elbowL: [-0.25, 0, 0], armR: [-1.25, 0, -0.45], elbowR: [-0.7, 0, 0], chest: [0.22, 0, 0], head: [0.12, 0, 0] },
        moves: [
          { name: 'Shield Bash', pose: 'guardianBash', hits: [{ startup: 0.5, active: 0.12, follow: 0.16 }], recovery: 0.55,
            impact: { ahead: 1.3, ring: 1.6, crack: 0, dust: 6, chunks: 0, shake: 0.6 } },
          { name: 'Shield Slam', pose: 'guardianSlam', hits: [{ startup: 0.55, active: 0.14, follow: 0.2 }], recovery: 0.6,
            impact: { ahead: 1.1, ring: 2.6, crack: 2, dust: 12, chunks: 8, shake: 1 } },
        ],
        burst: { count: 34, speed: 5, color: 0x9a9284 }, hitBurst: { count: 12, speed: 4, color: 0xcfe4f2 } },
      // The Bone Archer (pass 144): bone lit cold with a blue rim, its eyes, string and arrows of light; it climbs out of
      // the floor at range (`floor`) and looses (`shoots`: its blow is an arrow, js/summon-figures.js `arrows`), each arrow
      // `arrow` m long with a trail of motes every `trail` s, a star `star` m on the boss where it lands.
      seeWidth: 1.3,   // m: a large summon (its `see`) this near the line from the camera to its boss thins (summonBeasts.see)
      // Summons III (pass 147), the large beasts (js/summon-brutes.js), cel-shaded like the hound: `lights` its slots of
      // light, `tones` [ink, lit] for another slot's two bands, `see` how much shows between the camera and its boss.
      // (The bear's embers are a blue tone, not light: lit white they read as a cracked marble statue.)
      // The Ash Bear: rears through its swipe's wind-up (the engine's `dive`), slams down in `swipeTime` s (`impact` before
      // it), roars for `cryTime` s.
      bear: { brute: true, color: 0x8fb8dc, core: 0xf2f6fa, ink: 0x0e0f12, lit: 0x3a3a3e, lights: [], tones: { char: [0x050506, 0x16171a], ember: [0x2c5878, 0x8fb8dc] },
        outline: 0.016, size: 1, flicker: 0.15, turn: 7, rise: 0.8, fade: 0.9, strideRate: 1.1, swipeTime: 0.55, cryTime: 1.2, boost: 0.9, motes: 0.08,
        see: 0.4, impact: { ahead: 1.6, ring: 1.6, crack: 1, dust: 10, chunks: 6, shake: 1 }, shake: [0.18, 0.1],
        burst: { count: 30, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 10, speed: 5, color: 0xcfe4f2 } },
      // The Glass Mantis: pale glass in two bands (`tones`), its edges and eyes light; its scythes open and scissor shut
      // in `cutTime` s, its wings fan for `cryTime` s, and it goes in `shatter` glints.
      mantis: { brute: true, color: 0x8fb8dc, core: 0xf2f6fa, ink: 0x2a3e4c, lit: 0x8fb0c2, lights: ['edge', 'eye'], tones: { glass: [0x2a3e4c, 0x9cc2d6] },
        outline: 0.01, size: 1, flicker: 0.08, turn: 10, rise: 0.6, fade: 0.5, strideRate: 1.4, cutTime: 0.5, cryTime: 1.1, boost: 1, motes: 0.1,
        see: 0.4, shatter: 30, shake: [0.1, 0.05],
        burst: { count: 26, speed: 5, color: 0xcfe4f2 }, hitBurst: { count: 10, speed: 6, color: 0xf2f6fa } },
      // The Mire Serpent (js/summon-coil.js): `segs` body segments `thick` times the model's, `turns` turns round its enemy
      // `gap` m off its side up to `climb` of its height, turning `spin` rad/s; the head `head` times the model's. Each
      // squeeze tightens it by `squeeze` over `squeezeTime` s; the hiss lasts `hissTime` s.
      serpent: { color: 0x8fb8dc, core: 0xf2f6fa, ink: 0x0b0d12, lit: 0x24303e, lights: ['spine', 'tooth'], outline: 0.012, flicker: 0.12,
        segs: 18, thick: 1.1, turns: 2.5, gap: 0.45, climb: 0.7, spin: 0.35, head: 1.5, squeeze: 0.15, squeezeTime: 0.35, hissTime: 1, boost: 0.9,
        rise: 0.7, fade: 0.7, motes: 0.1, shake: [0.1, 0.05],
        burst: { count: 26, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 8, speed: 4, color: 0xcfe4f2 } },
      archer: { model: 'boneArcher', idle: 'still', scale: 1.15, floor: true, shoots: true,
        slots: { bone: 0xc8ccc8, cloth: 0x1c1d24, wood: 0x4a3a30 }, glows: ['light'], solid: true, stone: 0x9a9c98, color: 0x8fb8dc, core: 0xf2f6fa, rim: 1.1, body: 0.25,
        flicker: 0.1, turn: 8, rise: 0.8, fade: 0.7, strikeBoost: 0.8, strikeGlow: 0.25, motes: 0.12, cryTime: 1, shake: [0.12, 0.08],
        arrow: 0.9, trail: 0.03, star: 0.6,
        guard: {}, cry: { armL: [-0.7, 0, 0.1], elbowL: [-0.7, 0, 0], armR: [-2.6, 0, 0.3], elbowR: [-0.3, 0, 0], chest: [-0.2, 0, 0], head: [-0.3, 0, 0] },
        moves: [
          { name: 'Loose', pose: 'archerLoose', hits: [{ startup: 0.4, active: 0.06, follow: 0.1 }], recovery: 0.2 },
        ],
        burst: { count: 30, speed: 5, color: 0xc8ccc8 }, hitBurst: { count: 8, speed: 4, color: 0xcfe4f2 } },
      // Summons III (pass 147). The Ronin Shade: an ink ghost (`ink`: dark and see-through, a hard blue rim; its blade
      // and hat rim of light), forming from the feet up; on the first blow its drawn boss aims at it, the `deflect` key
      // pose for `deflectTime` s and a star of light `star` m at its blade.
      ronin: { model: 'roninShade', idle: 'still', scale: 1.05, ink: true,
        slots: { cloth: 0x10131a, straw: 0x2a2a30 }, glows: ['steel'], solid: false, color: 0x8fb8dc, core: 0xf2f6fa, rim: 1, body: 0.7,
        flicker: 0.05, turn: 12, rise: 0.5, fade: 0.6, strikeBoost: 0.9, strikeGlow: 0.2, motes: 0.1, cryTime: 1, shake: [0.1, 0.06],
        star: 1.1, deflectTime: 0.45,
        guard: {}, cry: { armR: [-1.1, 0, 0.1], elbowR: [-0.1, 0, 0], chest: [0.05, -0.2, 0], head: [0.1, 0.15, 0] },
        deflect: { armR: [-1.7, 0, 0.55], elbowR: [-0.9, 0, 0], chest: [-0.05, 0.35, 0], spin: [0, 0.3, 0], head: [-0.05, -0.2, 0] },
        moves: [
          { name: 'Ronin Draw', pose: 'roninDraw', hits: [{ startup: 0.45, active: 0.08, follow: 0.18 }], recovery: 0.35 },
          { name: 'Ronin Cross', pose: 'roninCross', hits: [{ startup: 0.4, active: 0.08, follow: 0.18 }], recovery: 0.35 },
        ],
        burst: { count: 24, speed: 4, color: 0x8fb8dc }, hitBurst: { count: 8, speed: 5, color: 0xf2f6fa } },
      // The Puppet Knight: lit wood (`solid`) with its ball joints of blue light; it drops from the dark on `strings` (five
      // lines of light up `strings` m, a sixth to its holder's hand while it arrives), its moves snapped through (outBack).
      // `see`: a large summon thins to this much when it stands between the camera and its boss (a dither, drawing only).
      puppet: { model: 'puppetKnight', idle: 'still', scale: 1.0, see: 0.4, strings: 12,
        slots: { wood: 0x4a3a2a, paint: 0x7a4436 }, glows: ['joint', 'crack'], solid: true, stone: 0x4a3a2a, color: 0x8fb8dc, core: 0xf2f6fa, rim: 0.9, body: 0.25,
        flicker: 0.05, turn: 10, rise: 0.7, fade: 0.8, strikeBoost: 0.8, strikeGlow: 0.25, motes: 0.2, cryTime: 1, shake: [0.14, 0.08],
        guard: { armR: [-0.5, 0, 0], elbowR: [-0.8, 0, 0], head: [0.1, 0, -0.1] },
        cry: { armL: [0.1, 0, 1.4], elbowL: [-0.2, 0, 0], armR: [0.1, 0, -1.4], elbowR: [-0.2, 0, 0], head: [-0.6, 0, 0.25], chest: [-0.15, 0, 0] },
        moves: [
          { name: 'Puppet Chop', pose: 'puppetChop', hits: [{ startup: 0.4, active: 0.1, follow: 0.15 }], recovery: 0.3,
            impact: { ahead: 1.1, ring: 1.2, crack: 0, dust: 6, chunks: 0, shake: 0.4 } },
          { name: 'Puppet Spin', pose: 'puppetSpin', hits: [{ startup: 0.4, active: 0.12, follow: 0.15 }], recovery: 0.3 },
        ],
        burst: { count: 20, speed: 4, color: 0x9a958c }, hitBurst: { count: 8, speed: 4, color: 0xcfe4f2 } },
      lancer: { model: 'lancerOfAsh', idle: 'guard', scale: 1.1, slots: { ash: 0xaaa59e, char: 0x3a3534 }, glows: ['cinder'],
        solid: true, stone: 0x4a4644, color: 0x8fb8dc, core: 0xf2f6fa, rim: 1.25, body: 0.26,
        flicker: 0.2, turn: 11, rise: 0.4, fade: 0.6, strikeBoost: 0.9, strikeGlow: 0.22, motes: 0.07, cryTime: 0.9, shake: [0.14, 0.08],
        guard: {}, cry: { armR: [-2.6, 0, 0.2], chest: [-0.2, 0, 0], head: [-0.35, 0, 0] },
        moves: [
          { name: 'Cinder Thrust', pose: 'lancerThrust', hits: [{ startup: 0.28, active: 0.08, follow: 0.1 }], recovery: 0.22 },
          { name: 'Falling Pike', pose: 'lancerPike', hits: [{ startup: 0.32, active: 0.1, follow: 0.1 }], recovery: 0.18, hop: 0.9,
            impact: { ahead: 1.2, ring: 1.6, crack: 1.2, dust: 8, chunks: 0, shake: 0.7 } },
        ],
        burst: { count: 26, speed: 6, color: 0x9fc4e2 }, hitBurst: { count: 10, speed: 5, color: 0xcfe4f2 } },
      gale: { color: 0xc8fff0, core: 0xffffff, size: 5.2, lift: 1.3, speed: 34, roll: 0.9, fade: 0.18, shake: [0.14, 0.08],
        burst: { count: 26, speed: 8, color: 0xdafff6 } },
      pyre: { color: 0xff5a14, core: 0xffd890, height: 9, pad: 0.5, rise: 0.18, fade: 0.45, motes: 0.05, lightEvery: 0.8, shake: [0.3, 0.2],
        burst: { count: 34, speed: 7, color: 0xff7a2a } },
      flare: { color: 0xff8a2a, size: 2.4, burst: { count: 18, speed: 5, color: 0xff9a40 } },
      spark: { height: 3.2, width: 0.6, burst: { count: 10, speed: 5, color: 0xbcd6ff } },
      perks: { empower: 0xffc070, empowerBurst: { count: 14, speed: 5, color: 0xffc070 }, heal: 0x8fe08a,
        riposte: 0xdfe6f0, charge: 0xd9b56b, picked: { common: 0xcfc8b6, rare: 0x8fb8dc, legendary: 0xe59a5c } },
    },
    // The Regent Hollis's hanging cuts (js/gilt-echo.js): leaves per cut, seam motes, pooled cuts, leaf size (m), how long
    // they fall once let go (s), the tell before the echo strikes (s), the seam's brightness, opacities, fling speed, fall pull.
    // `dark` and `glint`: a leaf's brightness edge-on and face-on (it shimmers as it turns); `fieldSize`: leaves scattered
    // through a whole box (`field`) are this much larger.
    giltEcho: { color: 0xf0b030, flakes: 48, seam: 26, pool: 4, size: 0.15, fieldSize: 1.6, fade: 0.7, warn: 0.4, boost: 1.4,
      dark: 0.35, glint: 1.15, opacity: 1, seamOpacity: 0.6, fling: 3.2, fall: 2.4 },
    // Oswin's seams (js/ember-seams.js): the crack's colour and glow at rest and at the tell, how long one takes to run
    // open (s), its jag (m), the fire wall's colour, height (m), how long it burns and fades (s), flames per seam.
    emberSeams: { color: 0xff6a20, hot: 0xffc070, rest: 0.55, tell: 1.6, open: 0.3, jag: 0.22, crack: 14, width: 0.32,
      fire: 0xff7a28, flames: 14, flameW: 1.3, flameH: 3.2, burn: 0.55, fade: 0.6, close: 0.8, pool: 12 },
    // The Pillager Captain's fires on the floor (js/ground-fire.js): flames per fire, their width and height (m, times its
    // `r`), the scorch under it (its colour and glow), how long one takes to flare up and to die down (s), fires drawn at once.
    groundFire: { fire: 0xff6a1c, hot: 0xffc070, flames: 9, flameW: 0.5, flameH: 1.15, scorch: 0xff5a18, glow: 0.55, flare: 0.3, fade: 0.8, pool: 30,
      bill: { flames: 6, w: 0.3, h: 0.8, spread: 0.1, drop: 0.25, bright: 1.1 },   // a burning weapon's flames (scaled by the boss)
      // (pass 185) a tongue over its boss on screen (his body `body` x his radius wide) draws at `seeThrough` of its
      // light (the scorch beneath stays full: the hazard still reads), back to full `soft` m off him
      veil: { body: 1.3, seeThrough: 0.3, soft: 0.8 } },
    // Mother Agathe's storm (js/storm-rend.js): the bolt's mark on the floor (`mark` m across), the bolt (`height` m of
    // jagged light in `segs` pieces, `width` m wide, lit `flash` s), the sparks off the hook.
    // (pass 396) `root`: a bolt's look 'root' (the Capman's Root Burst): its mark, colours, a short thick root, little jag
    stormRend: { mark: 2.6, markColor: 0x9fc4ff, boltColor: 0xd8e8ff, height: 26, segs: 12, width: 0.32, jag: 1.5, flash: 0.28,
      root: { mark: 1.8, markColor: 0x6ae8e0, color: 0xb0f0c8, height: 2.2, width: 0.9, jag: 0.25 },
      // (pass 446) `look: 'load'` (Brassdeep's craneman, js/load-drop.js): an amber mark, then a salvage load on its rope
      // drops onto it from `height` m: no column of light. `size` m the load, `sway` m its swing while it hangs.
      load: { mark: 2.6, markColor: 0xffa424, height: 4.5, size: 1.2, sway: 0.35, body: 0x7a4a2c, top: 0xb07040, rope: 0x24180f, ink: 0x120c08 },
      stormColor: 0xa8ccff },
    // Freeflow's sign over a foe's head (pass 408, js/signal-signs.js): `size` m across, `lift` m over its drawn top,
    // swelling `grow` of its size by the strike; it stays `hold` s into the strike. Blue: countered; red: dodge or jump.
    signalSign: { size: 0.55, lift: 0.3, grow: 0.35, pool: 12, blue: 0x3aa0ff, red: 0xff2a14 },
    // Floating astral prisms & light-lances (js/astral-prisms.js): pooled crystal diamonds, spinning rings, sightlines,
    // and firing lances. `eclipseColor` takes over once the caster enters a revealed/eclipse phase.
    astralPrisms: { pool: 16, color: 0x2cb4ff, core: 0xe6f8ff, eclipseColor: 0x9c46ff, eclipseCore: 0xf8e4ff,
      crystalR: 0.34, crystalH: 0.68, ringR: 0.74, floorR: 0.88, bob: 0.14, spin: 1.8,
      aimW: 0.08, lockW: 0.14, beamW: 0.44, coreW: 0.12, flash: 0.34, fade: 0.38, spawn: 0.24 },
    // The Kindling Tree's burrow (js/root-heave.js): it sinks `depth` of its height and rises in `rise` s; clods of root and
    // earth heave up behind the head every `step` m and settle in `life` s; the spot it rises from shows its reach as a
    // ring (`ring` colour) that brightens and tightens once it holds still.
    rootHeave: { depth: 1.05, rise: 0.32, step: 0.55, life: 1.8, clod: 0.42, clodColor: 0x3a1a0e, glowColor: 0xff7a24, ring: 0xffa040 },
    tether: { color: 0xb8c8ff, opacity: 0.7, width: 0.28, fadeIn: 1.5, fadeOut: 1.4, flash: 2.5, dust: 4, links: 72 },
    // Level 1's foe mechanics (passes 327, 331; js/foe-kit-fx.js): the harpoon's rope (width m, its barb's length m, its cut
    // ends' life s) and its bursts; Odo's shout rings (the tell's and the rally's, m), its beams to the crew, bursts and the
    // broken chevrons' life (s) and how far their halves burst apart (m); a rallied crewmate's glow (tint, breathing Hz), embers every `every` s and ring; the
    // Brute's bash tell (a steel ring, m, and dust); icons over heads (size m, lift m above the head, sprites in the pool).
    foeKit: { rope: { color: 0xe8c27a, width: 0.075, barb: 0xc8d0d8, barbSize: 0.34, cutLife: 0.6, snap: 0.9,
        catch: { color: 0xffd8a0, count: 14, speed: 3 }, cut: { color: 0xfff0c8, count: 24, speed: 5 } },
      shout: { color: 0xff5a2a, tellRing: 1.6, ring: 4.5, beam: 0xff7a2a, beamWidth: 0.06, beamLife: 0.5, brokenLife: 1.0,
        burst: { color: 0xff7a3a, count: 18, speed: 4 }, broken: { color: 0xfff0d8, count: 20, speed: 4.5 },
        shards: { color: 0xff8a2a, count: 24, speed: 5 }, shatter: 0.55 },
      rallied: { every: 0.15, burst: { color: 0xff4a1a, count: 3, speed: 2 }, ring: 1.3, ringEvery: 0.9, tintColor: 0xff5a10, tint: 0.45, breathe: 0.8 },
      bash: { color: 0xdfe8ff, ring: 2.8, dust: 10 },
      icon: { rally: 0.75, pip: 0.4, hunt: 0.6, lift: 0.66, pool: 12 } },   // (pass 340) lift: the icons' foot over the figure's top, clear of its bar (fx.tagGap) and the lock mark (lock.markerGap)
    flameGlow: { size: 4.2, opacity: 0.55, hdr: 2.4, pierce: 0.6 },   // halo around every flame; flames get brighter for bloom (over its threshold)
    pools: { torch: { radius: 3.2, k: 0.18 }, brazier: { radius: 2.4, k: 0.14 }, bonfire: { radius: 3.8, k: 0.26 },
             shaft: { k: 0.22 } },   // warm (or pale) light pools on the floor
    // Floating ash (falls) and dust motes (drift) in a box that follows the camera. Levels set `ash` and `dust` 0..2.
    particles: { max: 1600, box: [34, 12, 34], size: 0.06, maxPx: 6, opacity: 0.5,
                 ashColor: 0x8a8580, dustColor: 0xffd6a0 },
    shafts: { radius: 1.6, topRatio: 0.55, tilt: 0.12, nearFade: [1.5, 5] },
    bonfire: { coreColor: 0xff6a1c, coreBoost: 3, coreSize: 0.2, embers: 40, rise: 2.6, emberColor: 0xff8a30,
               pulsePeriod: 3.2, pulse: 0.12, flareTime: 2.2, flareLight: 1.6, flareCore: 0.8 },
    blood: { decals: 28, life: 16, fade: 4, size: [0.35, 0.75], deathSize: 2.2, spread: 0.5,
             burst: { color: 0x5a0606, count: 10, speed: 3.5 } },
    rubble: { spacing: [1.6, 3.4], cluster: 3, size: [0.12, 0.42] },
    arches: { spring: 2.6, tube: 0.24, every: 2 },   // hall ribs: spring this far below the ceiling, on every 2nd pillar pair
    // (pass 283) The objective's glow after a Story cutscene (js/story-goal.js): `size` m, breathing round `opacity`; gone
    // within `near` m of it, or once a foe within `fight` m is awake (not before `least` s).
    markLines: { least: 2.5, hold: 5, side: 1.0, top: 0.16, storageKey: 'combatArena.markLines' },   // (pass 362) js/mark-lines.js
    helmRing: { every: 1.4, color: 0xffd27a, peak: 0.9 },   // (pass 362) a helm's `ring` on the deck (js/sea-dress.js)
    helmBeam: { radius: 0.7, color: 0xff9a20, opacity: 0.95, wheel: 0.9 },   // its `beam` of light; `wheel`: the lit wheel's glow
    storyGoal: { color: 0xffd27a, boost: 1.5, size: 1.8, opacity: 0.75, breathe: 0.2, pulse: 3, fadeIn: 0.5, near: 3, fight: 14, least: 1.5, rise: 1.2 },   // rise (pass 455): m over the floor a goal set with no scene glows (js/story-run.js wayOn)
    banners: { width: 1.15, height: 3.0, topGap: 1.0, every: 2, sway: 0.07, swaySpeed: 1.1, colors: [0x4a1c1a, 0x2a2a30] },
    debris: { max: 36, interval: 2.4, radius: 8, gateBurst: 10 },   // a level's `debris` scales how often pieces fall
    // Grass: `count` clumps around the arena; in room levels `perSquareMetre` over open rooms with `grass: true`
    // (at most `maxRoom`), kept `margin` m from their edges and `roomSize` times as tall (seen up close).
    grass: { count: 3200, extent: 46, height: 0.7, color: 0x8a7a48, perSquareMetre: 0.45, maxRoom: 9000, margin: 0.8, roomSize: 0.6 },
    // Distant ruins: rings at `radii` around the arena; around a room level, pushed out by `roomSpread` times its half size.
    silhouettes: { radii: [135, 100, 70], mix: [0.2, 0.34, 0.5], dark: 0x0c0b0d, roomSpread: 1.0 },
    farPlane: 200,   // camera draw distance (further when a room level's ruins need it)
    // Houses (js/town.js): a stone ground storey `groundFloor` m tall, timber-framed storeys of `storey` m above it,
    // jutting `jetty` m over the street on their fronts, framing posts about every `post` m, roofs overhanging by
    // `overhang` m; `lit` of the windows glow (unless a house sets its own); a burning house's `fireLight`.
    town: { groundFloor: 3.0, storey: 2.6, jetty: 0.25, post: 1.5, overhang: 0.45, lit: 0.3,
            fireLight: { color: 0xff7028, intensity: 7, range: 20 },
            // Street clutter along the house fronts (no collision): something every `clutter` m, a hanging sign about
            // every `sign` m and a lantern every `lantern` m; banners hang `bannerOut` m out from the wall.
            clutter: [3.5, 7], sign: 15, lantern: 11, bannerOut: 0.55, lanternColor: 0xffb060,
            clutterClear: { flames: 1.6, props: 0.8 },   // clutter stays this far from gates, bonfires and flames; from props and ramps
            beam: 1.6, table: { area: 30, clear: 3.5 },   // inside an enterable house: a ceiling beam every `beam` m; a table in a room
                                                          // of `area` m2 or more, unless a bonfire is within `clear` m of it
            stoneStorey: 3.6, windows: 0.7,   // a stone front's storeys; the share of a timber front's bays with a window
            // Burning houses: the share of upper windows on fire, flames out of `flames` of them (`windowFlame` big) and one
            // over the roof (`roofFlame`); a ruin smokes `ruinSmoke` as much as a fire.
            fireWindows: 0.65, fire: { flames: 3, windowFlame: 1.5, roofFlame: 3.2, ruinSmoke: 0.45 } },
    // The far castle (atmosphere `landmark`): its dark colour, how far it fades toward the horizon colour, the strength
    // and tightness of the sunlit rim, and how far past it the camera's far plane reaches.
    landmark: { dark: 0x120d10, haze: 0.38, rim: 1.6, rimPower: 2.4, margin: 60 },
    // Smoke over burning houses (js/town.js): `puffs` per column rising `rise` m, growing from size[0] to size[1] m, a
    // full rise every 1 / `speed` s, drifting `wind` m per metre of rise; dark `color`, fire-lit `light` at the foot.
    smoke: { puffs: 40, rise: 34, size: [2.5, 11], speed: 0.06, wind: [0.45, 0, 0.18], color: 0x262020, light: 0x9a5434, opacity: 0.55 },
    // Embers (atmosphere `embers` 0..2): at most `max` sparks in a box round the camera.
    embers: { max: 700, box: [32, 16, 32], size: 0.06, maxPx: 5, color: 0xff7a30, boost: 2.4 },
    // The rendering passes (js/ultra-post.js) and combat effects (js/ultra-fx.js), drawing only: the old Ultra preset's,
    // named for it still; the presets switch them (quality's flags and budgets).
    // A level's set pieces (v7.0, its `realm`, js/realms.js; drawing only). Counts follow the preset:
    // particles x `particles`, scenery x `lowShare` without post-processing (`bare`).
    // `coverRate`: how fast weather fades under a roof. tree: per kind its bark, crown and glow colours, its haze, the
    // trunk's share of the height, boughs and crown blobs per bough, the cap over the top, veins of light in the bark.
    // js/scenery.js (a level drawn from Blender models). paintGlow: how much of the painted walls shows in the dark; density:
    // the share of a level's trees each preset draws; tracks: prints in the snow (sizes in m across and along a foot, for a
    // body of scale 1), interiorRate: how fast the look changes through a door.
    scenery: { paintGlow: 0.16, interiorRate: 3, density: { normal: 1, bare: 0.45 },
               tracks: { count: 240, stride: 0.72, spread: 0.11, size: [0.2, 0.36], lift: 0.02, airborne: 0.3, opacity: 0.32, color: 0x5a6a80 } },
    realms: {
      lowShare: 0.6, coverRate: 3, hazardPuff: 6,
      tree: {
        rim: 0.5,
        golden: { bark: 0x8a6a34, crown: 0xffc24a, crown2: 0xffe6a0, mix: 0.3, glowColor: 0xffb030, glowAmt: 1.5, glow: 0.65, haze: 0.26, trunk: 0.5, boughs: 16, crownBlobs: 9, cap: 40, vein: 0.6, halo: 0.22 },
        burnt: { bark: 0x1c1614, crown: 0, crown2: 0, mix: 0, glowColor: 0xff5a10, glowAmt: 2.4, glow: 0, haze: 0.3, trunk: 0.62, boughs: 14, crownBlobs: 0, cap: 0, vein: 0.35, embers: 10, emberColor: 0xff6a20, halo: 0.1, droop: true },
        haligtree: { bark: 0xd2cabc, crown: 0xffd890, crown2: 0xd84030, mix: 0.25, glowColor: 0xffc070, glowAmt: 0.85, glow: 0.4, haze: 0.3, trunk: 0.55, boughs: 18, crownBlobs: 8, cap: 34, vein: 0.2, halo: 0.12 },
      },
      pillarHaze: 0.35,
      stars: { count: 1800, band: 600, radius: 160 },
      weather: {
        rain: { count: 1400, box: [36, 22, 36], size: [0.022, 0.95], fall: 16, sway: 0.2, spin: 0, wind: [2, 0, 0.6], opacity: 0.32, shape: 0, color: 0xa8b8c8 },
        snow: { count: 1100, box: [34, 20, 34], size: [0.07, 0.07], fall: 0.9, sway: 0.8, spin: 0, wind: [0.4, 0, 0.2], opacity: 0.8, shape: 1, color: 0xf0f4ff },
        leaves: { count: 520, box: [36, 22, 36], size: [0.12, 0.2], fall: 0.9, sway: 1.4, spin: 1.6, wind: [0.5, 0, 0.3], opacity: 0.9, shape: 2, color: 0xffc040 },
        motes: { count: 600, box: [30, 14, 30], size: [0.06, 0.06], fall: -0.25, sway: 0.6, spin: 0, wind: [0, 0, 0], opacity: 0.9, shape: 1, additive: true, grow: 1, color: 0xffd880 },
        spores: { count: 700, box: [30, 14, 30], size: [0.05, 0.05], fall: -0.15, sway: 0.5, spin: 0, wind: [0.1, 0, 0.1], opacity: 0.75, shape: 1, additive: true, grow: 1, color: 0xff5a40 },
        ash: { count: 1200, box: [34, 20, 34], size: [0.06, 0.06], fall: 0.7, sway: 0.9, spin: 0, wind: [0.6, 0, 0.2], opacity: 0.85, shape: 1, color: 0x3a3634 },
        petals: { count: 400, box: [34, 20, 34], size: [0.09, 0.14], fall: 0.8, sway: 1.2, spin: 2.0, wind: [0.4, 0, 0.2], opacity: 0.95, shape: 2, color: 0xd8302a },
      },
      clouds: { scale: 0.004, opacity: 0.95, gap: 14 },
      dragon: { scale: 2.4 },
      halo: { thick: 0.012, boost: 1.6, opacity: 0.55, spin: 0.05 },
      rune: { opacity: 0.85 },
      beam: { r0: 0.6, r1: 1.4, height: 70, opacity: 0.45, hideNear: 6 },
      pool: { lift: 0.04, rot: { deep: 0x3a0606, bright: 0xff4a2a, glow: 0.25 }, gold: { deep: 0x5a3a08, bright: 0xffd860, glow: 0.3 }, water: { deep: 0x0a1418, bright: 0x4a6a78, glow: 0 } },
      bloom: { count: 40 },
      // Natural ground over a room's floor (a realm's `grounds`): painted once per kind at `size` px, tiling every `tile` m,
      // laid `lift` m over the floor (over its seams, under blood and cracks). `grain`: bark rings across the long way;
      // `ember`: glowing specks in the ash (emissive).
      ground: { lift: 0.014,
        earth: { size: 256, tile: 7, base: 0x74684e, alt: 0x7e8c50, accent: 0x9a9486, accentMix: 0.7, rough: 1 },
        snow: { size: 256, tile: 6, base: 0xc8ced8, alt: 0xe4e8ee, accent: 0x9aa2b0, accentMix: 0.35, rough: 0.85 },
        bark: { size: 256, tile: 5, base: 0x6e5840, alt: 0x957a5a, accent: 0x3a2e22, accentMix: 0.5, rough: 0.95, grain: 9 },
        goldbark: { size: 256, tile: 5, base: 0x8a6628, alt: 0xb08a42, accent: 0xe8bc64, accentMix: 0.25, rough: 0.7, grain: 9 },
        emberbark: { size: 256, tile: 5, base: 0x5a3422, alt: 0x8a5a3a, accent: 0xc87a3a, accentMix: 0.3, rough: 0.8, grain: 9, ember: 0.3 },
        palebark: { size: 256, tile: 5, base: 0x9a8e7e, alt: 0xd0c4b0, accent: 0x6a5e50, accentMix: 0.45, rough: 0.9, grain: 9 },
        ash: { size: 256, tile: 6, base: 0x5a544e, alt: 0x7a726a, accent: 0x262220, accentMix: 0.6, rough: 1, ember: 0.9 },
        // `cracks`: thin pale lines through it (pass 55, the frozen mere), that much of the accent.
        ice: { size: 512, tile: 14, base: 0x3e5260, alt: 0x6a8494, accent: 0xc8dae6, accentMix: 0.15, rough: 0.22, cracks: 0.75 } },
      // Distant bolt geometry/lifetime. Shared surface lighting is tuned in effectLight.storm.
      // `pool` bolts are built with the realm and reused. The flash is `pulses` [[start s, strength]], each fading at `decay`/s:
      // two distinct pulses 0.4 s apart (under 3 Hz, never a rapid flicker); reduced motion keeps the first, capped.
      lightning: { dist: 150, height: 120, width: 0.9, boost: 3, glow: 120, life: 0.45, decay: 2.6, pool: 3, pulses: [[0, 1], [0.4, 0.55]] },
    },
    // Decorative budgets never reduce attack rings, sigils, flame jets or warning shapes.
    fxBudgets: {
      bare: { density: 0, capacity: 0, ribbons: 0, ribbonSub: 1, light: 0 },
      normal: { density: 1, capacity: 1, ribbons: 8, ribbonSub: 4, light: 1 },   // the old Ultra's: free on the laptop (pass 411)
    },
    ultra: {
      // Screen-space ambient occlusion, worked out at `scale` of the screen: `samples` taps within `radius` m.
      ao: { scale: 0.5, samples: 12, radius: 0.85, bias: 0.035, strength: 0.85, power: 1.5, keepBright: [1.2, 3.5] },
      // Volumetric light in the fog, analytic: the nearest `lights` point lights glow in the air out to `reach` of their
      // range (`light` scales it, by the level's fog density over `fogRef`).
      // `offscreen`: the glow of a light out of view; `minH`: closest approach (m) used, so no light burns white.
      scatter: { lights: 4, light: 0.0035, reach: 0.75, minH: 0.6, fogRef: 0.022, offscreen: 0.55, maxDist: 80 },
      // Reflections on metal (metalness >= `metalFrom`): a small environment built per level from its fog, moon and fire light.
      env: { intensity: 1.0, metalFrom: 0.25, fire: 0xff8a3c },
      // Flash and hurt feedback share the existing colour grade. No full-screen chromatic aberration / zoom blur.
      lens: { decay: { flash: 6, hurt: 2.2 } },
      // Shockwaves: rings of refraction spreading over the screen from a blow (`max` at once).
      waves: { max: 6, time: 0.6, size: 0.42, width: 0.05, strength: 0.03 },
      // ---- effects (js/ultra-fx.js) ----
      // Streaks: sparks (additive, bloom-bright) and blood drops (opaque), drawn as stretched quads along their flight.
      sparks: { max: 1200, life: [0.25, 0.7], speed: [4, 13], width: 0.034, stretch: 0.06, gravity: 14, bounce: 0.35, drag: 1.4,
                colors: { clash: [0xfff2c0, 0xffb040], parry: [0xffffff, 0xfff0a0], gold: [0xffe08a, 0xffa020], ember: [0xffa040, 0xff4010], holy: [0xfff6d0, 0xffd060],
                          blood: [0xff6a40, 0xc00808], rot: [0xffa080, 0xff2a20], storm: [0xffffff, 0x9ec0ff],
                          lunar: [0xf4fbff, 0x70c4ff], eclipse: [0xfff0ff, 0x9c54ff], bone: [0xf4f1e8, 0xcfc8b6], frost: [0xffffff, 0xe8ecea],
                          moss: [0xe8ff9a, 0x4aa828] },
                boost: 4.5 },
      blood: { max: 900, life: [0.5, 1.1], speed: [2.5, 7.5], width: 0.065, stretch: 0.04, gravity: 13, color: 0xb01010, dark: 0x5a0404,
               splats: 0.3, mist: 4, mistColor: 0x6a0808, sawdust: 0xa08a60 },
      // Motes: soft glowing points (souls, auras, embers, holy dust). Puffs: soft smoke and dust that grow and fade.
      motes: { max: 2600, size: 0.09, maxPx: 42 },
      puffs: { max: 360, size: [0.6, 2.2], life: 1.3, dust: 0x8a8070, smoke: 0x2a2624 },
      chunks: { max: 120, size: [0.06, 0.2], speed: [3, 8], life: 2.6 },
      // Impact lights: `lights` point lights flashed by clashes, parries, Finishing Blows and boss moments (fixed count).
      flash: { lights: 1, decay: 7, range: 9 },
      // (pass 341) A deflect's and a guard crack's light: `pulse` the whole screen's flash (0..1), `light` and `range` its
      // impact light, `flare` its star (m). Gentle: the tutorial's counter and finishing-blow steps went white at 0.12 and
      // 18 (a mean brightness rise of 37-47 of 255 on Ultra, tools/flash-meter.cjs).
      deflect: { pulse: 0.035, light: 8, range: 8, flare: 1.8 }, crack: { light: 7, range: 8, flare: 2.6 },
      flares: { max: 10, time: 0.28 },
      // Weapon trails: a smooth ribbon (Catmull-Rom, `sub` points between samples) that fades over `life` s; HDR so bloom
      // catches it. Enemy trails take their boss colour from `trailColors` (by enemy id), else `enemy` / roll-only red.
      trails: { samples: 26, sub: 4, life: 0.16, player: 0xfff0d0, playerBoost: 1.3, enemy: 0xff9a6a, enemyBoost: 1.5, rollOnly: 0xff4a2a, opacity: 0.85,
                max: 8,
                // (pass 121) a boss's swing smear (BOSS_FX `trail.smear`): flat steel over the blade's last `life` s, `opacity` at most
                smear: { color: 0x9aa0a8, opacity: 0.85, life: 0.07, max: 5 },
                // (pass 187, PLAN Now 5: 5 of 5 judges saw no smear or trail on the player's blows) the player's ribbon lasts
                // `playerLife` s, and each blow drags a smear over that share of the blade (`playerSmear`, from the tip). Pass 259:
                // playerBoost 1.8 -> 0.8 and playerSmear 0.7 -> 0.3, so the cutlass shows inside its own trail; `playerFrom`: the
                // ribbon only over the blade's outer part (0.25 the hilt, 1.2 the tip), a streak behind the point, not a wedge
                // (pass 259, the judges: "the white flare covers the blade") `playerLead`: that share of a player ribbon's and
                // smear's life, the stretch still over the blade, fades in from clear, so the cutlass shows through its own trail
                // (pass 425, the combo's judges: "the blade is a thin line" on the plain cuts) a longer, brighter ribbon over
                // more of the blade, in sooner; `playerFlow`: up to that many times brighter deep in a combo, warming to `playerFlowColor`
                // and lasting up to `playerFlowLife` longer (the recheck: "counts 4, 13 and 24 look alike")
                playerLife: 0.34, playerSmear: 0.3, playerLead: 0.45, playerFrom: 0.45, playerFlow: 0.9, playerFlowColor: 0xffb02a, playerFlowLife: 0.9,
                playerHeavy: 0xffc878 },   // (pass 202) a heavy blow's ribbon, warm: each hit lands its own way
      trailColors: { varn: 0xff7a3a },
      // Boss auras: motes per second round a living boss, in its colour (`auraColors` by enemy id, else `aura`); a burning
      // (`ignite`) phase adds rising embers. `stepDust`: big bodies (scale >= `from`) kick dust as they move fast.
      aura: { rate: 22, color: 0xffd8a0, ember: 0xff6a20, igniteRate: 55, size: 1.1 },
      auraColors: { varn: 0xff8040 },
      stepDust: { from: 1.4, speed: 2.2, every: 0.32 },
      // Fire: torches, braziers and bonfires drawn as rising procedural flame instead of cones.
      fire: { width: 2.2, height: 1.5, boost: 2.6, core: 0xffe6a0, mid: 0xff8a2a, edge: 0xb02a08 },
      // Boss attacks (js/ultra-boss.js with js/data/boss-fx.js): a heavy wind-up (from `heavy` damage, or held, leaping,
      // ringing or striking the ground) gathers `gather` motes/s into the weapon; a swing sheds `shed` motes per frame;
      // impact rings are `ringWidth` m wide (ring hitboxes: js/ring-waves.js); impacts scale with the blow's ring size.
      boss: { heavy: 40, gather: 55, gatherGlow: 1.5, shed: 3, trailBoost: 1.4, ringWidth: 0.55, rings: 12, pillars: 6, fires: 28,
              pillar: { time: 1.0, height: 11, radius: 0.9 }, fireTime: [0.6, 1.3],
              // (pass 185) a blaze's fire standing between the camera and the boss who struck burns at `veil` of its
              // size, none on his body (`body` x his radius): it whited him out (3 of 5 judges, review 2026-12-02)
              blazeVeil: { size: 0.3, body: 1.3, margin: 0.6 },   // `margin`: m beyond his body a fire still counts as over him
              phaseFlare: [1.8, 0.3] },   // (pass 185) a phase change's star on his chest: size (m), time (s)
      // What each blow looks like. Damage scales a hit's spray between `light` and `heavy` damage.
      hits: { light: 15, heavy: 55, drops: [10, 46], wave: 40 },
      // (pass 438) a player's clang (js/ultra-fx.js clangSpot): sought along his blade from `blade[0]` to `blade[1]` m up it, and
      // drawn `onGuard` of the way from that point onto the face of the guard that turned it (`face` m out from its forearm)
      clang: { blade: [0.25, 0.95], onGuard: 0.35, face: 0.25 },
    },
  },
  // Friendly bots (v7.11, js/bot.js): a bot presses the same actions a player does. Times in s, distances in m
  // (between body edges unless named otherwise). Nothing here is tuned for one enemy: every read comes from attack data.
  bot: {
    jumpRest: 6,                 // s between two leaping heavies of a bot's own choosing (pass 85: jumps cost nothing now)
    notice: [0.1, 0.26],         // a new wind-up is seen this long after it starts (v7.69.0: slower, less even)
    rollLead: [0.05, 0.12],     // a roll starts this long before the strike opens (its i-frames last CONFIG.player.rollIFrames)
    parryLead: [0.02, 0.07],    // a parry is pressed this long before the strike opens (inside CONFIG.parry.lead)
    threatMargin: 0.7,          // m added to a strike's reach before it counts as a threat
    lungeShare: 0.4,            // share of an enemy attack's lunge speed (m/s) added to its reach
    dashShare: 0.55,            // s of an enemy dash added to its reach
    windowTrust: 0.7,           // share of an enemy's remaining cooldown counted as safe
    safety: 0.12,               // s spare left after its own swing before an enemy strike may open
    counterReach: 0.8,          // share of the counter's flash-step range (edge to edge) it takes an open counter from (pass 174)
    closeGap: 0.5,              // edge gap it closes to before striking
    reach: 1.55,                // edge gap a light attack still connects from
    spacing: 2.2,               // edge gap it keeps while waiting out an enemy
    strafe: 0.55, strafeSwitch: [1.2, 3.4],   // sideways share of its walk, and how often it changes side
    roll: { margin: 0.15, reverseChance: 0.35, ringAngle: [0.15, 0.45], retreatAngle: [0.2, 0.7] },
    parryChanceScale: 0.1,      // one tenth of each companion's former parry preference
    cancelDeflect: false,       // pass 189: a planned deflect cuts its own swing's recovery short, as a skilled player does
    // finisher / finisherOpening (pass 88): times its taste for heavies, the chance it ends a string with that point's
    // finisher (a real opening: the second); after the last light it always does.
    tempo: { comboBase: 0.12, comboAggression: 0.45, punishCombo: 0.9, punishWindow: 1.3,
      punishRecovery: 0.9, punishCommit: 1.2, finishBelow: 0.16, finisher: 0.8, finisherOpening: 1.6 },
    // Pass 88, a dash attack: from `gap` m (edge to edge) out, with every dash charge in hand, it dashes in at about `rate`
    // a second (scaled by its aggression), at most once every `rest` s, striking out of the dash (a heavy by `heavy` times
    // its taste for them). A dash that slips a blow comes out as the counter while the foe is within `counterReach` m
    // past its reach. An open counter always uses light.
    dashIn: { gap: [1.8, 3.4], rate: 0.6, rest: 5, heavy: 0.8, counterReach: 1.2 },
    // Risk is chosen on a clock, never re-rolled every frame.
    // minWindow 0.28 -> 0.4 (pass 308): a light's wind-up is 0.34 s now (was 0.2); a trade begun with less is cut off.
    risk: { interval: [2.5, 4], duration: [1.3, 2.1], windowSlack: 0.5, minWindow: 0.4,
      combo: 0.9, earlyRollChance: 0.35, rollLead: [0.12, 0.22] },
    // Caution: under `below` of its health (`dry` with no flask left) a bot takes no greedy trade, goes in only for a
    // real opening with `safety` s more to spare, keeps `spacing` m more room and waits `patience` times as long before
    // forcing an exchange. With the enemy on it and someone else close enough to fight (`company` m from the enemy), it
    // gives `hunted` m more room and forces nothing, so the enemy's attention lands where it can be hit from behind.
    // Hurt, its rolls slip `slip` times as often (1 since v7.69.0: a decent friend is no steadier when hurt).
    caution: { below: 0.2, dry: 0.35, spacing: 0.6, hunted: 0.8, company: 8, safety: 0.25, patience: 2, slip: 1 },
    // Room: it keeps `player` m from a person and `bot` m from another bot, and out of a person's lane (within `lane`
    // rad of the line from them to the enemy they face, when it is no farther out than they are plus `laneDepth` m);
    // `push` weighs this against where it was walking.
    room: { player: 2.4, bot: 1.6, lane: 0.65, laneDepth: 1.5, push: 1.8 },
    // Fire on the floor (pass 66; bot.offFires): it keeps `margin` m out of a burning fire, weighing that by `push`
    // against where it was walking, walks straight out of one it stands in, and lets be one with under `ending` s left.
    fire: { margin: 0.5, push: 2.5, ending: 0.4 },
    // Support (pass 35): a bot is a normal player, with a player's full stats; it helps rather than carries by how it
    // plays. With a person within yieldTo.range m of its enemy: a stagger or a long recovery the person stands in
    // reach of (`near` m past a light's reach) is theirs for its first `first` s, or until they swing, and the bot never
    // fills it with a charged heavy; its greed is scaled by `greed`, its patience before forcing an exchange by
    // `patience` (the person sets the tempo), and it does not rush the kill.
    // Backup: with the enemy after someone else, it fights from that one's far side: the first of the `behind` spots
    // (rad off straight behind the enemy, on the nearer side) where none of the enemy's counters behind or at its flank would
    // fire, circling there when more than `slack` rad off, and starts no swing but a real opening's while more
    // than `reposition` rad off (for `settle` s in reach at most); when that one is hurt (under caution.below) or drinking, it presses to draw the enemy
    // off them, unless it is hurt itself.
    support: { first: 0.7, near: 1, greed: 0.6, patience: 1.25, behind: [0.5, 1.1, 1.5], slack: 0.3, reposition: 0.6, settle: 1.5 },
    // clear: m more than `margin` outside a blow's box (swept as far as the enemy can still carry and turn it) to let it go by.
    defence: { walkMargin: 0.18, walkLead: 0.45, margin: 0.2, clear: 0.35 },
    jumpDodge: { lead: [0.16, 0.28], clearance: 0.12, timingMargin: 0.02, followMargin: 0.2, maxSpeed: 1.2 },
    tacticTime: [2, 4],         // commit to a movement pattern before choosing another
    probeDelay: 1.2,            // after its patience runs out, close in before trying a light to start an exchange
    healRetreatTime: 3,         // seek space briefly; if no safe drink appears, fight for an opening instead (unless the enemy is on someone else)
    healBelow: 0.25, healWindow: 1.6, healGap: 6,   // drinks under this health share when this safe, backing off to this gap (v7.69.0: later)
    engageRange: 16, wakeRange: 9,             // fights awake enemies within, sleeping ones only this close
    darkGlass: 8,                              // (pass 447) m a reflection out of every light counts as further off: it goes for a lit one
    follow: [2.5, 5.5],                       // start following outside the outer gap, walk down to the inner gap
    // Floor routes avoid walls, gates, pits and rot. Required drops keep ordinary falling/damage.
    // Searches advance in small batches; eight seconds of failed movement permits a 1–3 m unstick.
    navigation: { cell: 1, sample: 0.25, tile: 6, clearance: 0.08, heightTolerance: 0.2, maxDrop: 8,
      anchor: 2, anchors: 4, maxNodes: 24000, searchSteps: 96, waypoint: 0.4, lookAhead: 4,
      goalMoved: 1.5, replan: 1.2, retry: 3, directionEpsilon: 0.01,
      progressTime: 1, progressDistance: 0.5, stuckTime: 8, recoverMin: 1, recoverMax: 3,
      // Server cost caps: geometry samples per tick across all bots, and how often an idle follower re-checks the
      // straight line (s) and looks ahead along its route (s).
      tickSamples: 1500, directTime: 0.25, lookTime: 0.2 },
    respawnDelay: 4.8,
    chargeWindow: 2.2,          // a long opening it fills with a charged heavy
    // An enemy's string (v7.52.0): the hits left in its attack and the follow-ups it may chain. A bot backs out past
    // the string's reach (plus its mood's spacing) when that is at most `outrun` m of edge gap, and rolls away
    // from a string with more to come rather than across it.
    string: { outrun: 5.5 },
    moodJitter: [0.6, 1.4],     // each fight scales its movement plans' weights by this much
    behindMargin: 0.25,         // rad past square behind an enemy where a blow aimed at someone else is let go
    slip: { early: [0.3, 0.45], late: [0.04, 0.1], lateShare: 0.75 },   // s a slipped roll goes before (or after, `lateShare` of slips) the strike opens: BOT_MOODS[].slip
    fightGap: 3,                // s with no opponent before the next one starts a new fight (and a new mood)
    // An opening is a person's first: with a living person within `range` m of an enemy, a bot leaves a parried enemy's
    // counter to them until `late` s of the opening remain.
    yieldTo: { range: 9, late: 0.6 },
  },
};

late.register({ get VERSION() { return VERSION; }, get CONFIG() { return CONFIG; } });
export { VERSION, CONFIG };
