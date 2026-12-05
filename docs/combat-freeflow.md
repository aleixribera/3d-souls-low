# Freeflow: the game's one combat system (Aleix, 2026-12-05)

Set with Aleix in a grilling session on 2026-12-05, after v7.307.0 ("Corvel, finished"). His opening: "I think the
combat and camera should be more like the batman and shadow of war games". It replaces the Souls duel as the game's
combat; VISION carries the rules, this file the whole design. His answers are quoted; the rest is Main's proposal,
which he confirmed. Like everything we write, it is a reference: the Loop may change the details if play proves a
better way, never the goals (one system, no magic healing, fair signals, keyboard only).

## One system for every foe

- "Don't change the combat between different enemy types, one single combat system, and the bosses also follow it,
  but they get adjusted." Crowd foes, special foes, minibosses and bosses all fight under the same rules and keys.
- **Fights:** a few special foes (the island's real threats), with more crowd foes around them: "normal enemies
  accompany the special enemies, more overall enemies on each level, weaker than the special ones". Each island has
  its own crowd foe that fits it (dock thugs, prisoners, novices), quick to beat, still a finished model; it counts as
  one of the island's foe kinds. Crowd fights hold about 5-10 foes.
- **Danger:** a crowd foe's hit is small; a flow broken by many hits hurts. The specials and bosses are the threat.
  The player rarely dies to the crowd alone.

## The keys (two hands on the keyboard, little changes)

- **J (or left mouse button), attack:** fast strikes that chain. Push toward a foe and attack: the player zips to him across several metres.
  No lock-on ("YES. Biggest change probably"): the direction picks the target; against a boss the camera frames him
  by itself. Q, Tab and the lock code go.
- **Every strike lands on a foe, never on air** (Aleix, 2026-12-05: "Combat should feel more dynamic aswell, no empty
  hits at a crowd that maybe collide with an enemy, both batman and shadow of war move the charcter with the attack
  animation to impact the enemy, even if it isn't right in front of the player"). An attack with a foe in reach
  (pushed toward, or the nearest when no direction is held) carries the player into him with the swing itself: the
  animation travels, turns and lands the blow on his body, whatever the angle. Only with no foe in reach does a swing
  hit air. Check: in a crowd of 8, 50 scripted presses of J with random directions: every press with a foe in reach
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
- **L (or right mouse button):** tapped on a **blue** signal, counters (on a boss the same tap is the parry); held, blocks.
- **Shift:** dash/roll, the dodge for **red** attacks. **Space:** jump, also clears a red sweep.
- **E:** the combo special (a takedown or a throw that downs several), freed by removing manual heals.
- **F:** light and rest at a lantern, talk, read.

## Mouse and keyboard, both always (Aleix, 2026-12-05)

- "Also thinking about using the mouse as an input instead of 2 hands on the keyboard? ... "J" is LMB and "L" is RMB
  ... This also allows the player to move the camera, keep both systems working always."
- Two ways to play, both always on, no setting to switch: **keyboard alone** (J attack, L counter/block, the camera
  turns itself) and **keyboard and mouse** (left button attack, right button counter/block, the mouse turns the camera).
  Both: WASD move, Shift dodge, Space jump, E special, F interact.
- Mouse look takes the camera while the mouse moves; when it rests (about 1.5 s) the automatic camera eases back in,
  never with a snap; a fight's framing still keeps every foe in view. Pointer lock on a click in play (the scripted
  page keeps its fake lock, `js/boot.js`). Phone and pad keep their own controls.
- The tutorial shows the keys of whichever the player last used (a mouse click shows mouse prompts).

## Controller, as well supported as the keyboard (Aleix, 2026-12-05)

- "Also, controller should be very well supported, copy Batman and Shadow of War inputs." Their layout (Xbox names;
  the same buttons on a PlayStation pad):
  - **X** attack (zips, as J); **Y** counter (as L), held to block; **B** the combo special (as E: stun, takedown);
    **A** jump, and A twice quickly the dodge/roll (their evade), Shift's job; **left stick** move, **right stick**
    the camera (as the mouse: eases back to automatic when it rests); **RB** interact, light a lantern; **Start** pause.
  - The pad's current bindings in `js/input.js` move to this layout; no mouse or key needed anywhere, menus included.
- Prompts and the tutorial show pad buttons when a pad was last used; rumble on landed hits, counters and takedowns
  (light, off with reduced motion). Check: the tutorial and Corvel played start to finish on a pad alone.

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

## Healing, no magic

- Aleix: "health magically restores to full and heals aswell. Let's make it no magic." And: "a heal-by-fighting
  system would be good, not just waiting, breaking the flow, and coming back in." Manual heals (flasks) are removed.
- **Rally:** health lost shows as a grey part of the bar for a few seconds; hitting back wins it back.
- **Takedowns and executions** heal a chunk; so does landing the opening after a boss's stun.
- **Lanterns** are the only full refill. Nothing else refills health: no refill between fights or on passing a spot.
- Boss Rush follows the same rules.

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
  holds. Only a direction held for about 0.7 s, or a real turn, swings it, slowly. In a fight it frames the crowd and
  never chases the player's facing. When he stops or turns on the spot, it straightens behind where he faces (note 13).
  Main and the Loop work out the exact rule ("figure it out"); the check is in `docs/story/aleix-play-2026-12-05.md`.

## The tutorial, redone on the built island

- "With everything about this, re-do the whole tutorial. We already have the tutorial island built, so don't remake
  that." The tutorial island's place stays; its lessons, foes and scenes are redone for freeflow.
- It teaches, one thing at a time: moving and the sidestep camera, attack and the zip between foes, the blue counter
  (one blue foe), the red dodge and jump (one red foe), the combo and its special, rally and takedown healing ("The
  tutorial should show that as well"), and reaching the ship. The lantern's lesson stays on Corvel, at the first one.
- Check: a fresh reader who never played plays it on the keyboard alone, finishes every task with no help, and then
  uses the zip, a counter, a dodge on red and a takedown unprompted in Corvel's first crowd fight.

## Order

1. The core on Corvel first: zip, signals, combo, healing, lanterns, camera; Corvel's fights re-tuned to it (more
   crowd foes with its specials); the tutorial redone.
2. Meanwhile the islands keep building places and bosses; each tunes its fights to freeflow once the core lands.
3. Boss Rush gets the same system, its balance re-checked.
4. Later, not now: a small Nemesis (a special foe who killed you returns named and stronger).
