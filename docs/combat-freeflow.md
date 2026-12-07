# Freeflow: the game's one combat system (Aleix, 2026-12-05)

Set with Aleix in a grilling session on 2026-12-05, after v7.307.0 ("Corvel, finished"). His opening: "I think the
combat and camera should be more like the batman and shadow of war games". It replaces the Souls duel as the game's
combat; VISION carries the rules, this file the whole design. His answers are quoted; the rest is Main's proposal,
which he confirmed. It holds no numbers on purpose: the pass that builds a piece knows more and picks them by play. Like everything we write, it is a reference: the Loop may change the details if play proves a
better way, never the goals (one system, no magic healing, fair signals, keyboard only).

## Batman parity (Aleix, 2026-12-05 night, after playing v7.309.0)

His words: "Make all combat and movement feel more like Batman. Some previous rules set by me might be holding it
back, don't stop until the movement and combat are the same, not batman weapons of course, but the core gameplay."
The goal: a player who knows the Arkham games feels at home in our moment-to-moment fighting and moving within a
minute: same rhythm, same rules, same forgiveness. Our weapons, world, foes and bosses stay ours. Where an older rule
here, in VISION or in any doc gets in the way of that feel, the feel wins and the rule goes to BACKLOG with a `Call:`
line. The work keeps going until that check passes, not until a list is done.

- **The counter window is the signal** ("in Batman and Shadow of war the counter window is literally as long as the
  indicator is visible, whereas for us, it's still only the older window, the actual attack, which can be
  confusing"). While the blue sign shows, L counters, for its whole time on screen; the sign appears exactly when the
  window opens and goes exactly when it closes. Bosses' blue glow the same.
- **The counter is instant** ("pressing the counter automatically counters, no delay, no matter if the player is
  doing the attack animation"). L on a live blue cancels whatever the player is doing (a strike, a combo move, a
  recovery) and counters at once. No queue, no wait for a cancel point.
- **Shorter zip** ("the reach of the attack is too far, a bit unrealistic, turn it down a little bit"): a little
  shorter than now, still carrying the player into foes a few steps off. The pass picks the distance by play.
- **Any foe in reach is a target** (Aleix: "Even if I'm not looking at an enemy, if any enemy is inside my attack
  range, target it"). An attack press with any foe within the zip's reach strikes one, whichever way the player or
  camera faces: behind, beside, off screen. A held direction only picks which; with none, the nearest. A swing at air
  happens only when no foe is in reach. Check: scripted presses facing away from a lone foe in reach all land.
- **Normal, understandable mechanics** ("I don't really understand all combat mechanics, revise them and make them
  more normal"). Revise every combat mechanic against Arkham's core set (strike, counter, evade and vault, stun,
  combo takedown, ground finish): keep what maps onto it, reshape what is close, cut what a newcomer can't explain
  after the tutorial. Check: a fresh reader who just finished the tutorial explains every mechanic they met in
  Corvel in a plain sentence, and none surprises them.
- **No three-counter finisher** (Aleix: "I think the 3 deflects/breaking for the attack that now has its own "E"
  letter isn't needed anymore"). The old path to the Finishing Blow (three deflects or counters break a foe, then
  the finisher) goes; the takedown on E is its only way in. Its tutorial step, HUD marks and tests go with it.
- **Teach E, not the middle button** ("Don't teach middle mouse, teach E"): the tutorial and every prompt show E for
  the stun and takedown, mouse or not; the middle button still works, untaught.
- **A held key survives a scene** (Aleix: "Maintaining a movement key, showing the cutscene, then resuming, the key
  should still move the character"): a key, stick or button held through a cutscene, pause or menu moves the player
  the moment play resumes, no release and re-press. Check: a scripted play holds W through a scene and moves at once.
- **Movement like Arkham:** running, turning, stopping, vaulting low cover, dropping and climbing ledges, the dodge
  and the vault over foes, all with Arkham's momentum and flow; the camera follows it the same way.
- **Built (pass 453, combat):**
  - The sign is the window: one rule, `counterOpen` (`js/combat.js`), read by the sign over a foe's head
    (`js/signal-signs.js`), a boss's blue weapon glow (`Enemy` render) and the counter itself. A foe's sign shows from
    his wind-up's first frame to a beat into the strike; a boss's blue glow comes on `CONFIG.parry.lead` before his
    strike (red glows stay through the wind-up: dodge it). A person's press with no sign does nothing: no arming, no
    spam lock (those stay for a bot's hands and Iron Stance).
  - Instant: `Player.counterPress` runs before the input buffer; L on a live sign cuts a strike, a combo move, its
    follow-through or recovery, a dash or a landing short and counters in the same step. A boss's string opened by
    it gets the counter strike with no second press too.
  - The dodge is Arkham's evade: it cuts a blow short at once too, except the strike's own frames (`CONFIG.player.commit`).
  - Zip reach shortened (`CONFIG.player.zip.range`), and no cone: any foe in reach is a target whatever the facing
    (`tests/freeflow-zip.cjs` presses facing away). A countered foe reels clear of the player, every foe that is no
    boss (`CONFIG.enemy.reel`, a def's `reel` overrides), and the counter's zip stops short of the reel. Prompts and the help panel teach E for the stun, never the middle
    button (`TAUGHT_MOUSE`, `js/input.js`); it still works.
  - The three-counter route to the Finishing Blow: Main's own trial, apart from this work; pass 453 left it as it was.
  - The tutorial teaches the stun on its own (a STUN step on the thug before TAKEDOWN): a post-tutorial reader knew E
    only as the takedown, so the Powder Monkey's horn, Odo's cut swing and a low-combo E were guesses. The counter card
    says it works mid-attack.
  - Tests: in-page `pass 453`, `pass 85 deflect`, `counter:`, `Gull Rock course`, `Showcase`; `tests/input-schemes-browser.cjs`.
- **The mechanics against Arkham's core set (pass 453):**

  | Arkham | Ours | Call |
  |---|---|---|
  | Strike, freeflow between foes | J zips into the foe pushed toward; the combo picks each move | keep |
  | Counter on the sign | L while blue shows, instant, any time | reshaped (453) |
  | Evade, vault over a foe | Shift dodges (cuts a blow short); toward a foe vaults him | reshaped (453) |
  | Can't-counter attacks | red: dodge or jump | keep |
  | Cape stun | E | keep |
  | Combo takedown | E with the combo ready | keep |
  | Ground takedown | none yet | BACKLOG |
  | (none) | rally: hitting back wins lost health back | keep (VISION: no magic healing) |
  | (none) | lanterns, the bosses' Finishing Blow | keep (checkpoints; a boss's payoff) |
  | (none) | a perfect dodge opens a J "counter"; dash charges | to the reader's check (BACKLOG) |

- **Check:** the pass records the same scenes (a crowd fight with counters mid-combo, a run across a level) in our
  game, and a blind judge given reference clips or descriptions of Arkham's combat and movement names nothing that
  plays differently in the core loop (weapons and looks aside). Its worst gap is the next pass's first job.

## One system for every foe

- "Don't change the combat between different enemy types, one single combat system, and the bosses also follow it,
  but they get adjusted." Crowd foes, special foes, minibosses and bosses all fight under the same rules and keys.
- **Fights:** a few special foes (the island's real threats), with more crowd foes around them: "normal enemies
  accompany the special enemies, more overall enemies on each level, weaker than the special ones". Each island has
  its own crowd foe that fits it (dock thugs, prisoners, novices), quick to beat, still a finished model; it counts as
  one of the island's foe kinds.
- **Danger:** a crowd foe's hit is small; a flow broken by many hits hurts. The specials and bosses are the threat.
  The player rarely dies to the crowd alone.

## The keys (full table under Inputs)

- **J (or left mouse button), attack:** fast strikes that chain. Push toward a foe and attack: the player zips to him across several metres.
  No lock-on ("YES. Biggest change probably"): the direction picks the target; against a boss the camera frames him
  by itself. Q, Tab and the lock code go.
- **Every strike lands on a foe, never on air** (Aleix, 2026-12-05: "Combat should feel more dynamic aswell, no empty
  hits at a crowd that maybe collide with an enemy, both batman and shadow of war move the charcter with the attack
  animation to impact the enemy, even if it isn't right in front of the player"). An attack with a foe in reach
  (pushed toward, or the nearest when no direction is held) carries the player into him with the swing itself: the
  animation travels, turns and lands the blow on his body, whatever the angle. Only with no foe in reach does a swing
  hit air. Check: scripted presses in a crowd with random directions: every press with a foe in reach
  lands, the player's body travels with the strike (no slide after it), frames of three long zips.
- **Animations that look superb** (Aleix, 2026-12-05: "the player animations should be super cool and well built,
  striking between different enemies, the combo gets longer"). The combo is not a fixed 3-hit string: it keeps going as
  long as the player keeps landing, each strike a different move (spins, kicks, elbows, leaping cuts, a slide under
  one foe into the next), chosen by the distance and angle to the next foe so the chain flows from one foe to another.
  The longer the combo, the wider the set of moves and the flashier the finishers. Built and judged at the game camera
  beside the reference games' feel; each move a hand-keyed or Blender animation, never a stretched pose.
- **No heavy attack: K goes** (Aleix, 2026-12-05: "I am thinking about removing the "K" heavy attack aswell" ... "Yes").
  One attack key; weight comes from finishers the combo throws in by itself every few strikes; stuns and knockdowns
  move to the E special; tough or shielded foes break to a counter, a dodge to their back, or the special.
- **L (or right mouse button):** tapped while a **blue** signal shows, counters at once, mid-strike too (on a boss
  the same tap is the parry). No block.
- **Shift:** dash/roll, the dodge for **red** attacks. **Space:** jump, also clears a red sweep.
- **E:** the stun, any time; with a high combo, the takedown (freed by removing manual heals).
- **F:** light and rest at a lantern, talk, read.

## Inputs (Aleix's input grilling, 2026-12-05)

Compared with the Batman and Shadow of War layouts; his answers decided each row. Three ways, all always on, no
setting to switch: keyboard alone, keyboard and mouse, controller ("keep both systems working always"; "controller
should be very well supported, copy Batman and Shadow of War inputs").

| Action | Keyboard | Mouse | Pad (Xbox / PlayStation) |
|---|---|---|---|
| Move | WASD | | left stick |
| Attack (zips into the foe) | J | left button | X / Square |
| Counter (blue; a boss's parry) | L | right button | Y / Triangle |
| Dodge (red); toward a foe vaults over him | Shift | | B / Circle |
| Jump | Space | | A / Cross |
| Stun any time; with a high combo, the takedown | E | middle button | RT / R2 |
| Interact, light a lantern | F | | RB / R1 |
| Abilities | 1-4 | | D-pad |
| Camera | turns itself; I brings it behind | the mouse | right stick; R3 behind |
| Pause | Esc | | Start / Options |

- **No block** (Q1): L only counters; red is dodged. Neither reference game blocks.
- **No heavy** (K removed): weight comes from finishers the combo throws in by itself.
- **Stun** (Q2): any time, opens shielded and armoured foes; pressed with a high combo it is the takedown (Q3: one
  key, no chords). Pad: on a trigger ("Can we use Circle (B) to dodge? We don't need the stun, or we can have it on
  one of the triggers", Q4; "Stun into R2 maybe"), so jump and dodge never wait on a double tap.
- **Vault** (Q6): a dodge toward a foe in reach vaults over him.
- **Camera keys** (Q5): U and O go; I stays as "camera behind". Mouse look and the right stick take the camera while
  they move; when they rest the automatic camera eases back in, never a snap; a fight's framing keeps
  every foe in view. Pointer lock on a click in play (the scripted page keeps its fake lock, `js/boot.js`).
- **Lock-on and flask keys** go (Q, Tab, R3 lock, E flask).
- Prompts and the tutorial show the keys of whatever the player last used. Pad rumble on landed hits, counters and
  takedowns (light, off with reduced motion). Phone touch controls follow the same actions.
- Check: the tutorial and Corvel played start to finish three times, on the keyboard alone, with the mouse, on a pad
  alone; no step asks for another device; the key-binding menu lists exactly these actions.
- Built (pass 410): the named actions are `js/data/actions.js` (older names alias them); `js/input.js` binds every
  device to them; retired moves (heavy, block, lock-on) keep only their touch buttons, and their lessons, tutorial
  steps and drills are passed over until the rework removes them. Moving the mouse or holding the right stick lets a
  lock go. Proof: `node tests/input-schemes-browser.cjs` (each scheme alone in Corvel's first fight). Still to do
  elsewhere: the stun itself (pass 408), and the automatic lock on a foe's first sight (the camera item).

## Signals: one colour language, taught

- Aleix: "there is nothing that teaches the dodge/block colors red/blue. I think we should get rid of this mechanic,
  or repurpose it like in Shadow of War or Sekiro."
- **Blue:** counter it with L. **Red:** it can't be countered: dodge (Shift) or jump (Space).
- Crowd and special foes show the colour over the head as the attack winds up (the Arkham counter sign).
- Bosses show it only as their weapon glow, no head sign: "keep the bosses weapon glows as the only signals". Every
  boss attack still has its glow and its wind-up, so it stays fair ("not signaling every attack ... doesn't stay
  fair").

## Combo

- Clean hits build a combo count on the HUD; a hit taken breaks it. At a set count E unlocks the special: a takedown
  of one foe or a throw that downs several. The existing executions are its payoff.
- Built (pass 420): `CONFIG.combo`, `Player.comboLanded / flowPick / pressAttack` (`js/player.js`). The attack key's
  light picks from a pool tagged `combo: { from, reach }` in `js/data/player.js` (kick, rising cut, leap, slide join
  as the count climbs; far foes get the leap and slide), never the same move twice running; every few strikes a
  finisher comes by itself (`combo.finisher`), the leaping spin once the count is high. Marks, sparks and the zip's
  afterimage grow with the count. E is the stun (`stun: true`, `Enemy.stunned`): through any guard or armour on a
  foe that is no boss, which reels; on a boss it is a heavy blow. With the count ready E is the takedown: the
  Finishing Blow, lethal on a crowd foe, a boss's finisher damage on a boss, healing as executions do. Online the
  server counts accepted hits itself (`Simulation.takedown`, range and level checked). Frames:
  `node tools/combo-sheet.cjs <dir> moves|flow` (`docs/scorecard/now/combo-*.jpg`); test `tests/combo.cjs`.
- Its figure (pass 428): every move keyed upright, the sword arm and blade thrown out in one line away from the body
  (`combo*` poses, `js/data/attack-poses.js`); the count draws them small and clean on a fresh combo and wide on a long
  one (`ANIM_SETTINGS.comboGrowth`, drawing only); finishers turn (one spin, then two), leap and lunge in the air. The
  young pirate's sleeves cut close, his fists a person's size, his cutlass longer (`tools/blender/young_pirate.py`).
- The stun seen from behind (pass 438): a shoulder barge (`playerStun`), the body tipped hard into the foe with the blade
  flung out behind; the foe is thrown back with its arms (and shield or door) flung wide, then slumps dazed
  (`stunReelPose`, `ANIM_SETTINGS.stunReel`), a shock and dust at contact. A cut turned by a guard holds the blade where it
  met it (`rebound.cut`) and the spark sits on the blade at the guard's face (`CONFIG.VISUALS.ultra.clang`). The kick,
  leap, slide and leaping spin end on tall shapes of their own. The HUD names the takedown only with a foe in reach
  (`Player.takedownInReach`); E with none is the plain stun. Frames: `node tools/combo-sheet.cjs <dir> stun`.

- **The stun is a tool, not the answer** (pass 458; Aleix: "Stun is way too OP right? Rework it."). As Arkham's cape
  stun and Shadow of War's: it opens one foe for the blows that follow and never wins a fight alone. A stunned foe stays
  braced through its reel and a while after, so a second stun glances off him as off a guard (the player rebounds,
  open); the stun keeps the combo going but counts nothing toward the takedown and wins no health back; on a boss it is
  a small blow. Proof: `STUN=1 tools/story-curve.cjs` (a bot that only spams E) against the default bot, crowds and
  bosses; `tests/foe-mechanics.cjs`. The barge and the reel's look (pass 438) are unchanged.

## Healing, no magic

- Aleix: "health magically restores to full and heals aswell. Let's make it no magic." And: "a heal-by-fighting
  system would be good, not just waiting, breaking the flow, and coming back in." Manual heals (flasks) are removed.
- **Rally:** health lost shows as a grey part of the bar for a few seconds; hitting back wins it back.
- **Takedowns and executions** heal a chunk; so does landing the opening after a boss's stun.
- **Lanterns** are the only full refill. Nothing else refills health: no refill between fights or on passing a spot.
- Boss Rush follows the same rules.
- **Boss fights: health won by fighting well** (pass 458; Aleix after v7.309.0: "Bosses are too hard compared to
  everything else, I cannot keep up with only the passive heal, solve that"). How the references do it: Arkham has no
  heal inside a fight and keeps its bosses short and readable; Shadow of War gives health back for skill inside the fight
  (draining a beaten foe, executions) and, when a killing blow lands, a Last Chance to get back up. We take Shadow of
  War's answer, still with no manual heal (no flask, no key that only heals: the fight is the heal):
  - **The grey holds while you fight:** each blow landed while the grey part shows holds it again, so a player trading
    blows with a boss keeps winning back what his last mistake cost; only standing off lets it drain.
  - **A counter drains the boss:** a counter (the parry's answer) landed on a boss heals a little past the grey. The
    best read of the fight is the best heal.
  - **Last chance:** a boss's killing blow, once per boss (a lantern gives it back), leaves a sliver and the rest of the
    blow grey; the player drops to a knee, untouchable a moment, and must win it back by landing blows. Never just
    waiting to die: a run that goes wrong late gets one turn to fight back.
  Why not a flask: it breaks the flow Aleix asked for ("not just waiting, breaking the flow, and coming back in") and
  rewards nothing. Measured (`tools/story-curve.cjs` on every built boss, the new-player bot): wins rose from about a
  quarter of fights to most of them, each piece adding its share, while the skilled bot still wins all and foes'
  fights still cost far less than a boss's. Each piece's size is a `Call:` in the commit; play may move them.
  Boss Rush takes the same heals; its warm-up's boss health (`CONFIG.endless.warmHealth`) was raised to keep the run's
  curve near where it was (`tools/rush-curve.cjs runs`, `bosses`): the first fights still easier than before, as VISION
  asks ("fairly easy at first").

## Checkpoints: lanterns

- A lantern on a post (each island gives it its own look: a buoy lamp, a bell lamp), lit with F. Lighting or resting
  refills health and is where a death brings the player back.
- "Make it hard to skip": it stands on the path itself, seen from afar by its light, so the way walks into it.
- The first one gets a short scene and a small in-game lesson ("a short cinematic works for the first introduced one
  and a small tutorial (in-game, not on the tutorial island)").

## Camera

- Wide in a crowd, framing the fight; close behind the player against one foe or a boss. Always glides, never cuts.
- Aleix: "I also don't like how the current camera always tends to turn as soon as you move left, even if you wanted
  to keep looking straight". A tap of A or D is a sidestep: the player moves sideways still facing on, the camera
  holds. Only a held direction or a real turn swings it, slowly. In a fight it frames the crowd and
  never chases the player's facing. When he stops or turns on the spot, it straightens behind where he faces (note 13).
  Main and the Loop work out the exact rule ("figure it out"); the check is in `docs/story/aleix-play-2026-12-05.md`.
- **The whole boss in view** (Aleix, 2026-12-05 night, v7.309.0: "Boss not visible when playing", his shot
  `docs/story/aleix-shots/2026-12-05-brann-offscreen.webp`: Brann close in front, only his legs and boots seen, his
  head and weapon off the top of the frame behind the boss bar). Against a boss the camera sits back and high enough
  that his whole body, head and weapon glow stay in frame with the player, at every distance, on a phone's shape too;
  a big boss pulls it further. The boss bar never covers him. Check: frames of every boss fight at close, mid and
  far range, on desktop and phone shapes; in each the boss's head, weapon and glow are on screen and uncovered.
- **Calm in combat** (Aleix, 2026-12-05 night, on v7.309.0: "Camera when on combat still moves crazily sometimes"). As
  in Arkham, the fight camera is steady: it settles on a framing and stays, easing only when the fight really moves.
  Zips, counters, vaults, takedowns, foes crossing or dying, a foe joining or leaving never jerk, spin or swing it.
  Check: recorded crowd fights (counters mid-combo, long zips, vaults, takedowns) at 1x, the camera's turn and move
  per frame logged; the worst moments go to a fresh judge who calls none of them jumpy or disorienting.

## The tutorial, redone on the built island

- "With everything about this, re-do the whole tutorial. We already have the tutorial island built, so don't remake
  that." The tutorial island's place stays; its lessons, foes and scenes are redone for freeflow.
- It teaches, one thing at a time: moving and the sidestep camera, attack and the zip between foes, the blue counter
  (one blue foe), the red dodge and jump (one red foe), the combo and its special, rally and takedown healing ("The
  tutorial should show that as well"), and reaching the ship. The lantern's lesson stays on Corvel, at the first one.
- Check: a fresh reader who never played plays it on the keyboard alone, finishes every task with no help, and then
  uses the zip, a counter, a dodge on red and a takedown unprompted in Corvel's first crowd fight.

## Corvel's foes, reworked (Aleix, 2026-12-05)

- "Make sure the enemies in Corvel get reworked too, especially the door shield, I hate that enemy." Every Corvel foe
  is redone for freeflow, not only re-tuned: its moves, its signals, its place in a crowd. The Brute with the plank
  door goes as he is: whatever comes in his place must be fun to beat in a crowd, opened by the stun, a counter or a
  vault to his back in a moment, never a wall the player hits for ages. Check: a fresh reader plays each Corvel foe
  in a crowd and names none as a chore; the door Brute's replacement gets three fresh judges asked "fun or annoying?".
- Built (pass 426): `docs/story/corvel-foes-freeflow.md` "As built"; Corvel's nine fights are crowds of Dock Thugs round
  the Harpooner, the Anchor Hauler, the Powder Monkey and Odo; no Corvel foe has a guard or punishes the back.

## Kept from the Souls rework (passes 308-331)

The rework before freeflow (`git show e990e54b:docs/combat-rework.md`) left these in the code, still live:
- Foes' wind-ups always readable: no blow under a clear warning (`tests/corvel-kinds.cjs` and the islands' figure tests).
- A foe's committed swing holds through light blows (hyper-armour, `CONFIG.enemy.armour`, `tests/foe-armour.cjs`).
- Hit reactions by a blow's weight (`CONFIG.enemy.react`, `tests/hit-reactions.cjs`); a guard turns a blow with a
  clang and the blade bounces (`CONFIG.player.rebound`).
- Every counter builds a foe's posture; three cracks and the next counter is the Finishing Blow
  (`CONFIG.finisher`, `tests/deflect-posture.cjs`).
- Whiffs over-swing (`CONFIG.player.commit.whiffMul`); foes punish a recovery (`CONFIG.enemy.punish`).

## Order

1. The core on Corvel first: zip, signals, combo, healing, lanterns, camera; Corvel's fights re-tuned to it (more
   crowd foes with its specials); the tutorial redone.
2. Meanwhile the islands keep building places and bosses; each tunes its fights to freeflow once the core lands.
3. Boss Rush gets the same system, its balance re-checked.
4. Later, not now: a small Nemesis (a special foe who killed you returns named and stronger).
