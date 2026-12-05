# The King's Blade, the navy's finest (Frostgate)

**Pass 442 (S4b, his figure, 2 of 2):** rebuilt on the shared figure kit (`docs/bosses/figure-method.md`,
`tools/blender/figure_kit.py`), his design kept. A shaped torso under the greatcoat (chest, waist, traps sloping to the
shoulders), sleeves over muscled arms creased at the elbow, gloved hands closed round the hilt and the shield's grip,
riding boots with a heel, instep and toe; the skirt hangs from the belt in folds that deepen to a torn hem at mid-calf;
the fur mantle one roll broken into locks; a coat front (red revers, gold frogging, a steel gorget) where the flat
cuirass was; a heater shield, its face bowed, a raised gold rim, the star on it, where the disc was. Every piece shades
from its smooth sculpt (custom normals), so the cel bands follow the form at the boss budget. The mask is plainer and a
value step darker with a nose and jaw, the coat a step lighter so its folds read at dusk. The Long Lunge's white bloom
was the heavy gather on its held wind-up (`js/ultra-boss.js`), not the blade's glint: the lunge is no heavy now
(`boss-fx.js` `windup: 'none'`; its blue edge is its tell).
- Checks (`docs/bosses/kings-blade-442/`): 13,673 triangles (40 pieces, every piece shaded from its
  sculpt); weapon probe as pass 434's within a few cm on every blow (the Salute's plant and the Ice Leap's landing sink
  by design); in-page `signal|Blade|model|fair` 7/7; Boss Rush alone passes; Rush curve alone 22/24, 68 s a win (as
  434); the Long Lunge strip before and after (`lunge-before.jpg`, `lunge-after.jpg`).
- Blind figure judge against the Guilty Gear figure: 0/3 every round (six rounds). The giveaways moved, which is the
  kit working: slab torso, tube arms and mitten fists (round d), then faceted shoulders and a blotchy face (g), then the
  face alone (h: "flat featureless slab"), then the face and a doll-like body (j). A duelling mask is featureless by
  design; the next step is in BACKLOG.

**Pass 434 (S4b, Frostgate):** rebuilt for the island and the freeflow fight. The figure (`tools/blender/kings_blade.py`):
broader and taller (scale 1.2, shoulders 0.39), a winter greatcoat to the ankle in navy, a shaggy grey fur mantle round
his shoulders and back, a long torn red cape with folds, a gunmetal duelling mask with black sockets round bigger lit
ice-blue slits (the pass 291 judges: the pale mask read as a blank and the figure as small and slim), a gunmetal cuirass
and pauldron so the blade stays the brightest thing on him; the rime is lit ice, not a glow (it whitened him), and his
gather wind-ups carry a third of their light. The moves:
- **Running the Ice** (new, both phases, red): sunk low on his back leg like a skater, the sword trailed low behind,
  point back; he kicks off and skims the frozen parade ground, the blade low across your shins. Jump it or dodge it; if
  you dodge behind him, About Turn. The fight's only red blow before Hard Frost: freeflow wants both colours.
- **The Salute** (Hard Frost's opener) and **Frostgate Holds**: the navy's sword salute (the hilt at his chin, the blade
  straight up before his mask), then driven point-down into the ice; it was the champion's raised torch.
- The blade's pitches lifted where the bigger body drove the sword into the floor (`tools/weapon-probe.cjs`); the Salute's
  plant keeps about a third of the blade in the ice, by design.
- Phase one: On Guard, The Riposte, Parade Drill, The Long Lunge, Boarding Rush, Icebreaker, Give Ground, About Turn,
  Rim Strike, Running the Ice. Hard Frost: The Salute, Frostgate Holds, Count of Three, Ice Leap, Rime Shield, Running
  the Ice, and four from the first phase. The guard holds against freeflow: a counter (L) turns his blue blows, a stun
  (E, a heavy blow on a boss) breaks his stance.
- Checks (`docs/bosses/kings-blade-434/`): 13,860 triangles; weapon probe floor within 0.11 m on every blow but the
  Salute's plant and the Ice Leap's landing; body check 25 hits, 0 flagged; Rush alone (`rush-curve bosses 24`) 22/24,
  68 s a win (before 24/24, 71 s); in-page `model|Blade|fair` 7/7. Judges: bars 1 round (wind-ups apart past their first
  frame, the Long Lunge's bloom open); the figure's blind judge against a Guilty Gear Strive figure failed 3/3 and the
  re-check 1/1 (boxy chest, column limbs, stump feet, a disc shield): BACKLOG.

**Pass 291 (the boss rework, Aleix 2026-12-04: "make them scary like the old elden ring bosses"):** the navy ace kept,
drawn as a duellist you fear. A pale steel duelling mask is his face: a long calm face with a cut across it, deep
sockets and ice-blue light in the slits. A tall bicorne with a white plume, a steel cuirass over the royal-blue coat, a
great layered steel pauldron and neck guard on the shield shoulder (a gold epaulette on the sword shoulder: lopsided on
purpose), a torn red cape off that shoulder, the coat long and torn at the hem, a steel vambrace and black gloves, steel
knee cops, a long sword with a swept gold hilt and knuckle bow, a big shield with a gold seven-pointed star round a
spiked boss. Scale 1.05 (2 m to the mask): still a man, a head over the player. Moves: Parade Drill's first cut and
Count of Three's third are delayed (`hold`, the blade creeping back); the Long Lunge runs on into the drill when it lands
close. A night-navy coat on a dark texture (in cel a tint sets hue only), old blood red, dull brass. Blind judges at the
game camera: new over pass 269's officer (scarier 7/10), but the burned champion before him still read scarier (8/10:
the mask reads as a pale blank at that distance, the figure small and slim; BACKLOG). Old and new:
`docs/bosses/kings-blade-final.jpg` (the old champion small, top left), a fight: `docs/bosses/kings-blade-final.mp4`.

**Pass 269 (PLAN S4b):** the world card's navy ace (`docs/story/world/05-kings_blade.png`, STORY.md 5), a new model
(`tools/blender/kings_blade.py`: a royal-blue coat with gold epaulettes and two rows of gold buttons, red collar, cuffs and
sash, dark trousers, black knee boots, a modest black bicorne over brown curls; a straight officer's sword and a big round
royal-blue shield, gold-rimmed and bossed, on a centre grip). He is drawn at the player's size (scale 0.97, about 1.9 m to
the bicorne): the one boss your size, on purpose. His attacks are re-skinned for Frostgate, the navy's winter fortress
(`js/data/boss-fx.js` `parade`, past half `frost`): the parade ground's ice breaks into rime and snow under his heavy blows,
his drill cuts kick snow, and past half rime grows over his shield and epaulettes (`reveal: ['frost']`). He never burns
any more. Timings and hitboxes are the old fight's (`tests/kings-blade-reskin.cjs`); the ids stay. The old names, for the
history below:

| Was | Now |
|---|---|
| The Oath Guard / The Answer | On Guard / The Riposte |
| Keeping the River | Parade Drill |
| The King's Reach | The Long Lunge |
| The Shield Wall | Boarding Rush |
| The Crown's Weight | Icebreaker |
| Gives Ground / The Turn / The Shield's Rim | Give Ground / About Turn / Rim Strike |
| Ember-Worn (phase) | Hard Frost |
| The Torch Taken Up / Corvel Burns | The Salute / Frostgate Holds |
| The Hunger's Cuts / The Ember Leaps / The Shield Burns | Count of Three / Ice Leap / Rime Shield |

The thirteenth boss through the system (`system.md`; PLAN item 6, the roster in the order players meet them). Data:
`js/data/bosses/kings-blade.js` (boss id `kingsBlade`, model `kingsBlade`); model: `tools/blender/kings_blade.py`; island:
Frostgate (STORY.md 5). Status: pass 152, the audit and the restyle (below); pass 153, its `bars-1` round (below); awaiting Aleix's fight.

## Moveset audit (pass 152): restyle, with three moves made fair

Against the system's bars (`system.md` section 0), with Aleix's word that some bosses need a rework, not a restyle:
- **8 to 12 attacks of its own: met.** Nine distinct moves a phase, all made for it in pass 55 (its own `kb*` key poses,
  no move sources, no other boss's names). Ten entries a phase; the King's Reach is listed twice (once as the drink punish).
- **3 or 4 combos: met.** Keeping the River (three blows), the Hunger's Cuts (three), the Shield Wall, the Answer and
  Gives Ground (two each); pass 152 makes the Shield Burns a string of two.
- **One or two signature moments a phase: met.** The blade: the Oath Guard, which turns a blow into its front and
  answers with the Answer. Ember-Worn: Corvel Burns, the torch held while three blows landed make the memory refuse and
  kneel, open (a hit's `falter`); and the Torch Taken Up, the change.
- **A real phase two: met.** The guard is gone, the moveset turns over (five new moves, the fire on the shield and the
  sword), and it runs at you faster and more often.
- **`noParry` on at most a quarter of moves: missed, fixed.** Ember-Worn had four of ten unparried (the Torch Taken Up,
  Corvel Burns, the Ember Leaps, the Shield Burns), and the Shield Wall was unparried whole. Now the Ember Leaps is
  parried as it lands, the Shield Burns opens with a parried shield swing before its rolled slam, and the Shield Wall's
  cut is parried after its rolled shield run: two of ten whole attacks unparried a phase (the change and Corvel Burns).
- **Every wind-up its own: one shared, fixed.** The Ember Leaps rose into the Crown's Weight's roof, the shield over its
  head, and one of the two was parried. It now sinks low to spring, the sword trailed low behind it, point back.
- **The body check: 13 of 23 hits flagged, fixed to 0 of 24.** Most stopped dead at the strike (`NO OVERSHOOT`); the
  Hunger's Cuts' thrust over the rim was all arm. The follow-throughs now carry past the strike and every hit has its
  in-between keys (as the Kindling Tree's, pass 149); the thrust over the rim leans and turns into it.

So the verdict is a restyle: the moves are its own and they meet the bars; what failed was fairness and the motion.

## Idea

The hunger, beaten in every body it wore, in the last one it kept: the champion's burned-out memory (`STORY.md`). The only
enemy that fights the way the player does: it waits behind the round shield and answers. Past half the hunger takes the
memory and does what the champion refused at Corvel: the sword becomes the torch, the shield burns and the guard is gone.

## Silhouette

The champion's statue in the castle chapel come down off its plinth in ash: deep hood and mantle, a surcoat with the
seven-pointed crown, a great pauldron on the shield side, a long cape, all charred black, only the scarf red. No face,
two embers in its cracks. A big round shield and the King's sword, long and bright. Read from far off: the round shield
held high with a long level blade over its rim.

## Moveset

The blade (patient, behind the shield; frontal blows glance off the guard, a heavy breaks it):
- **The Oath Guard**: the shield high, the sword over its rim; it waits. Strike its front and it answers; wait it out and
  the sword comes over the rim (parry).
- **The Answer**: only ever a blow turned on the Oath Guard: the shield into you, then the sword down across.
- **Keeping the River**: across at the waist, a step and up from low, the shield driven after it (three blows).
- **The King's Reach**: drawn back at the shoulder, held; a long lunge. Also its punish when you drink in its sight.
- **The Shield Wall**: from off, a run behind the shield (roll), then a cut over it (parry).
- **The Crown's Weight**: the shield a roof over its head, the sword laid back under it, held; straight down.
- **Gives Ground**: struck, it springs back with a parting cut, then comes again with the reach.
- **The Turn**: behind it, a look over its shoulder; the sword comes round.
- **The Shield's Rim**: at its shield side, the shield swung out at you, rim first.

Ember-Worn (no guard, faster):
- **The Torch Taken Up**: the change; raised like a torch, driven into the ice, the fire running out from it (roll).
- **Corvel Burns**: the torch raised and held; land three blows and it kneels, open; otherwise the fire runs out twice.
- **The Hunger's Cuts**: the burning shield driven in, the blade over its rim, then over the shield and down across.
- **The Ember Leaps**: sunk low to spring, a leap from far off, down where you were in fire (parry as it lands).
- **The Shield Burns**: at its shield side, the burning shield swung across into you (parry), then raised and slammed
  into the ice, the fire running out round it (roll).
- Kept from the blade: the King's Reach, the Crown's Weight, Keeping the River, the Turn.

## Signature moments

- **The Oath Guard and the Answer** (the blade): the boss that blocks like the player. Hit its front and you are
  answered; break it with a heavy or go round the shield.
- **Corvel Burns** (Ember-Worn): the torch held over its head; three blows landed through it and the memory refuses
  again and kneels, the image the story ends on (`brokenPose`, every Finishing Blow that leaves it standing).

## Phase two

At half, the Torch Taken Up (it cannot be hurt through it). The guard is gone, the shield and sword burn (`ignite`), it
closes faster (`approach`, `speed`) and swings sooner (`cooldown`). Five moves of its own in place of the blade's guard
game; four of the blade's carry over.

## Effects

Steel on the blade (`BOSS_FX.kingsBlade`, element `steel`; banded as steel in cel since pass 152) with a short trail;
fire past half (`phases.emberWorn: 'fire'`), the impact rings and cracks of the torch, the Ember Leaps and the Shield
Burns on the ice. Tells: a sword blow's wind-up is told on the blade's edge (`edgeTell`, pass 152; before it a heavy
tinted the whole body), a shield blow on the shield's face (`shieldTell`, a hit's `tell: 'shield'`).

## Animation

Key poses in `ATTACK_POSES.kb*`, with the blade's angle as a `pitch` and the shield's as a `face`, worked into bone
angles by the loop after the poses. Since pass 152 that loop first carries every follow-through a fifth past the strike
(lean, bend, turn) and settles a blow that neither drops nor leans, then adds in-between keys from each hit's own poses
(`via`, all `rel`). `node tools/body-check.cjs kingsBlade`: 24 hits, 0 flagged.

## `bars-1` round (pass 153)

Three of its strips (the Ember Leaps, the Shield Burns, the Crown's Weight) blind among Gemini's and five other bosses'
(`vesper.md`). The round's biggest problem was its: the Ember Leaps' landing blaze filled the frame and hid it whole for
half a second, and the red tell before a fire eruption read as "parry the fire". Its landing is now a `shatter` (the
Crown's Weight's, in fire), and the body reads through it (`docs/scorecard/now/kings-blade-emberLeap.jpg`). The Shield
Burns' red swing then blue slam read as contradictory to the judge: it is two blows, by design (pass 152's call).
