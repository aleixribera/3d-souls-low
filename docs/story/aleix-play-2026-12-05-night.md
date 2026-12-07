# Aleix's play of v7.309.0 (2026-12-05 night): Mosshorn and the whole game

His notes after playing level 2 (Mosshorn), quoted, each with what "fixed" means. No numbers: the pass that fixes a
note picks them by play. Combat and camera notes from the same night are in `docs/combat-freeflow.md`
("Batman parity", Camera).

## Freedom first

"Take all the freedom you want, skip preestablished rules, to achieve similar combat and feel to Shadow of War."
Any rule (VISION, PLAN, docs, tests) that stands between the game and Shadow of War's combat feel may go, with a
`Call:` line in BACKLOG saying which and why. The goals that stay: fun, fair signals, one system for every foe,
keyboard alone, mouse and pad all working.

## Mosshorn

1. **"Mushroom is crazy (weird spin instead of normal animations)."** The mushroom foe spins in place of its moves.
   Fixed: it walks, winds up and strikes with real keyed animations, no spin that isn't an attack.
2. **"Same weird movement for the crab."** Same fix for the crab.
3. **"Hunger enemy disappeared."** The Antlered Hunger vanishes. Then: **"Ahhh I get the hunger boss spawning
   randomly mechanic now, but execute it better hahaha, I thought it was an enemy bug lmao."** The chase idea stays;
   its look doesn't read. Fixed: every time the Hunger leaves or arrives, the player sees and hears it as a choice
   (it bounds off into the trees, a call, the ground shaking before it bursts back in), never a pop out of
   existence. A fresh player calls it a hunt, never a bug.
4. **"Miniboss is easily skippable and easy to pass by."** Fixed: the miniboss stands across the way, in an arena
   the path runs through, and the way on opens only when he falls.

## Hook Rock

- **"The fights between them are pathetic, they don't deal enough damage to each other."** The riot's two sides
  barely hurt each other. Fixed: when foes fight each other the blows are real, with real damage, hit reactions and
  falls, so the riot visibly thins out and turning one side on the other is a real tactic. Check: a recorded riot
  where the player stands back; bodies drop on both sides and a fresh viewer calls it a brawl, not a dance.

## Every level

0. **"Enemies from the Hook level are animated wrong, their bodies spin."** The same spin as Mosshorn's mushroom and
   crab, so likely one shared cause (the new islands' foes and the animation path they share). Fixed at the cause:
   every foe on every built island walks, winds up and strikes with keyed moves. Check: a frame strip of each foe
   kind on each island idling, walking and through each attack; no body turns except where a move says so.


5. **"Improve the detection areas for all enemies everywhere on all levels, and the group behaviours and spawns."**
   Foes notice the player as people would (sight and sound, a group alerting itself), groups fight as groups (as in
   Shadow of War: they surround, take turns, call others), and spawns sit where the place explains them, never
   popping in view. Check: a play of each island with no foe noticing the player late, standing idle while a
   friend is hit, or appearing out of nothing.
6. **"Lanterns are easy to miss and sometimes on weird places."** Each lantern sits on the path where the player
   must pass, lit up and seen from afar, in a place that makes sense (a camp, a gate, a shrine). Check: fresh-play
   of every island lights every lantern without looking for it.
7. **"Player hides the sword???"** The cutlass stays in the player's hand, seen, whenever he can fight (sheathed
   only in scenes or out of danger, if at all). Check: frames through moving, the combo, the stun, counters.

## Combat

8. **"Stun is way too OP right? Rework it."** Yes. The stun becomes a tool, not the answer: as Shadow of War's and
   Arkham's stuns, it opens a foe briefly and never wins a fight on its own; spamming it doesn't work.
9. **"Bosses are too hard compared to everything else, I cannot keep up with only the passive heal, solve that."**
   The climb from foes to boss stays smooth, and the player has a real way to get health back in a boss fight that
   rewards fighting well. The "no manual heals" rule may change if that's the best answer (freedom above). Check:
   a new-player bot and a skilled one on each built boss; the boss is the peak, but the player is never just
   waiting to die.
