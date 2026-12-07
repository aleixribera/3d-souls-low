# Frostgate: plan and progress (the King's Blade's island)

STORY.md 5: the navy's winter fortress on an ice island, ships locked in a frozen harbour, the frozen parade ground,
marines in drill who stay comic in their discipline. Tier 3, reached from Hushfall's bell court. This file is the
island's plan (pass 431) and its build log, kept current by each pass on it (PLAN S5, `docs/story/island-recipe.md`).

## The big idea: the drill

**The navy fights in step.** Frostgate's marines fight as ranks: a line of shields that marches on a drummer's count and
strikes together on its last beat. The count is heard (the drum, the shouted numbers) and drawn (a mark over each
marine fills beat by beat, blue for a cut you counter, red for a shield rush you dodge), so a player reads one count for
the whole rank instead of five foes. A rank turns every blow on its front; it is beaten three ways:
- **round it:** zip to its end or its back, where the shields don't face;
- **through its call:** counter the volley on its count (every marine in it opens at once) or dodge the rush;
- **at its caller:** take down the drummer behind it, and the rank breaks: the marines stagger, lose their shield
  wall and fight as a loose, weak crowd.

So every fight on Frostgate starts with a question no other island asks: where is the caller, and can I get to him
before the count? It changes play, not looks: the player stops answering foes one by one and starts answering a
formation (its front, its ends, its beat).

**Built around its boss.** The King's Blade is the navy's best swordsman, the one boss your size, who waits behind his
shield and answers (`js/data/bosses/kings-blade.js`: a guard that turns blows from the front, a counter, "Parade
Drill", "Count of Three", "About Turn"). His marines are his drill made into a crowd: the island teaches the player
his fight a rank at a time (don't strike a raised shield from the front; go round, or answer the count), so the duel
on the parade ground is the exam the island set. The boss himself is used as he is (model, moves) until a Bosses pass
reworks him.

**Not Mosshorn** (a chase: one hunter learning you), **not Hook Rock** (a riot: two sides to turn on each other), **not
Hushfall** (a silence: noise draws foes). Frostgate's foes are neither hunting, nor at war with each other, nor asleep:
they are organised, and the organisation itself is the enemy.

## What it does that no island before it did

- **A foe idea:** formations as data (`js/drill.js`): a fight's `drill` (its beat, its count, how far a rank steps per
  beat), each foe's place in a named rank, a def's role (`caller` or `rank`) and its volleys.
- **A way to move:** the frozen harbour is ice the Skaters own: a mover who darts side to side across it in long fast
  zig-zags and slides in low; on stone he is just a marine.
- **A place shape:** a star fort, angles not curves: the way crosses open ice between ships locked in it, boards a
  frigate, climbs the glacis to a pointed outwork, drops into the frozen moat, runs the narrow angled rampart and comes
  down into the fort's heart. Direction: **in** (from the widest open sea of any island to a closed square at its
  centre). Light: a low winter sun, white snow, blue ice, navy blue and red coats. Ground: ice, then cut stone.
- **A miniboss trick:** the Drum Major, a caller you can't simply take down: a giant with a bass drum, whose rank
  marches to his beat, and whose beat quickens as he weakens.
- **How fights start:** in formation, already marching at you, the count audible before you reach them.

## Foes (kinds by the design, counts by testing)

- **Marine** (the crowd foe): navy coat, white cross-belts, a round shield and a cutlass. In a rank: shield up to the
  front, marches on the beat, strikes on the count (the Present, a cutlass thrust: blue; the Shield Rush: red). Loose
  (no rank, or his caller down): a weak crowd foe with a quick cut (blue).
- **Drummer** (a special, the caller): a small boy-sailor with a snare drum, behind his rank. Weak, quick to fall, hard
  to reach: the rank stands between. His drumstick jab is blue.
- **Skater** (the mover): a marine on blades, on the ice only: darts side to side (`moves.approach: dart`, `flank`),
  a quick slash (blue) and a low sliding kick (red: jump or dodge).
- **The Drum Major** (the miniboss): a giant with a bass drum on his chest and a long mace; the caller of the ravelin's
  rank. His Drum Stomp rings the ground (red); his mace swings are blue; his beat quickens as he weakens.
- **The King's Blade** (the boss): as the game draws him now.

## The road (one way, no loops)

The frozen harbour (ice) -> the ice lanes between locked ships -> the frigate's deck -> the quay under the walls ->
the glacis up to the ravelin (the miniboss; a lantern) -> down into the frozen moat -> up onto the rampart walk -> the
bastion's point -> down into the barracks yard (a lantern right before the boss) -> the parade ground: the King's Blade.

Fights grow toward the boss: one rank first, alone, to learn it; then a rank with loose foes; two ranks crossing;
a rank on a walk too narrow to go round (counter the count, or vault through); the biggest crowd last, in the yard.
Foes in all: more than Hushfall's, as the trend wants (VISION), the exact counts picked by play (`Call:` lines).

## Steps (pass 431, each pushed as it is done)

1. This plan.
2. Block-out and places, read from the game camera (`js/levels/frostgate.js`, `js/levels/frostgate-foes.js`).
3. Foes: `js/data/frostgate-kinds.js`, the drill (`js/drill.js`), Blender figures (`tools/blender/fg_*.py`).
4. The door: Hushfall's bell court sails here (as Hook Rock's yard door led to Hushfall, pass 415).
5. Playable: fresh-play shore to the boss's fall, camera walk and glitch sweep clean, a fresh reader.

## Fight spots

The block-out (`js/levels/frostgate.js` SPOTS; who stands there: `js/levels/frostgate-foes.js`). Frames at the game
camera: `docs/islands/frostgate/blockout/` (places), `docs/islands/frostgate/foes/` (the figures in their fights).

| Spot | Floor | Who | What it asks |
|---|---|---|---|
| landing | the ice by your boat | one rank and its drummer | learn the rank: its front, its count, its drummer |
| lanes | ice lanes between the locked brig and cutter | Skaters, marines loose | the ice's mover: darting, a low slide to jump |
| frigate | her deck, up the stern gangplank | a rank across the deck, one loose | a rank where going round is tight |
| quay | the stone quay under the walls | two ranks, crossing counts | two counts at once |
| ravelin | the pointed outwork up the glacis (a lantern) | the Drum Major calling a rank | the miniboss: a caller who fights back, his beat quickening |
| moat | the frozen moat | Skaters, marines loose | the ice again, a breather of movers |
| rampart | the narrow angled wall walk | a rank filling it | no room to go round: answer the count, or reach the drummer |
| bastion | the bastion's point | two ranks | two counts, more room |
| yard | the barracks yard (a lantern before him) | two ranks and the loose men | the biggest crowd, everything at once |
| parade | the parade ground | the King's Blade | his duel: the drill's exam |

## Log

- **Pass 431, the plan.** The drill chosen over two others: ice that slides you (a ground hazard: a look and a feel more
  than a new question, and it would reach the player's movement on every island), and a siege of cannons firing on the
  beat (a hazard, not a foe idea, and Hook Rock's ground already pushes). Call: the drill, because it is the boss's own
  fight turned into a crowd, and it asks a question the earlier islands never asked. Override: if a reader finds the
  ranks read as "foes that block a lot" rather than one formation with a beat, the island needs a louder count.
- **Pass 431, built: block-out, the drill, four foes, the door.** Shore to the King's Blade's fall plays (island-walk,
  fresh-play: rank S, no stuck spot; island-door: Hushfall's bell court sails here and Frostgate's opening plays).
  - The drill (`js/drill.js`): a rank forms facing the player where its men stand, marches a step a beat, holds off and
    strikes one volley on the count (Present: blue; Shield Rush: red), its line a shallow crescent so every marine on it
    is in reach on the call; its drummer down, it breaks (each marine reels, a volley still winding up dropped, the
    shield wall gone). A ring at the drummer's feet each beat, wider and gold on the call. Steps in the server's
    simulation too (Story with friends: each rank keeps time on the player nearest its drummer).
  - Call: a rank holds well off the player between counts (first the hold was close and the ends curled round him: a
    fresh reader saw a mob, not a line). Override: if the line still reads as a crowd in play, hold it further and
    give the count a mark over each marine.
  - Call: ranks of three across most fights, the yard's of four, gaps wide enough that shields never cross (the glitch
    sweep's figures pressed together at the first, closer gap).
  - Call: the gangplank amidships, not at the stern (the camera walk lost the player behind her stern castle there; a
    gap of sea by the stern drowned the fresh player once).
  - Foes: Marine, Drummer, Skater, Drum Major built in Blender (`tools/blender/frostgate_kit.py`, `fg_*.py`), each under
    its triangle budget (`tests/frostgate-foe-figures.cjs`).
  - Open: the fights' fine tuning waits on the freeflow core; the places are a block-out (the yard and parade ground read
    as plain walled boxes to the reader); the King's Blade is drawn and fights as he is; the glitch sweep's player-foe
    `overlap` (the bot pressing in on the marines' shields) is over its bar.
  - Checks (laptop): island-walk shore to boss's fall, console clean; fresh-play all ok (rank S, no death, both
    lanterns); island-door ok; camera walk: hidden 33 (the plank-down by her hull), 2 stair jolts on it, over the bar;
    glitch sweep: zfight 3 (at its bar), player-foe overlap over its bar (the bot zipping into parried marines' shields).
  - A fresh reader (given Hook Rock's, Hushfall's and Mosshorn's frames): "not a reskin / idea changes play"; weakest:
    by the call the line closes round the player (the volley's lunge and rush carry the marines in) and the drummer is
    hard to find at the quay and in the yard. Next on it: keep the line's ends from wrapping round him, mark the caller.
- **Pass 459, the places (pass 2 of them).** The readers saw the yard and the parade ground as plain walled boxes and the
  walks as bare slabs. Each place now wears the fort in stone and snow, a Blender kit (`tools/blender/fg_places.py`,
  `js/baked/frostgate-places.js`) placed by `harbour.pieces`: the barracks block round the yard and the parade ground
  (bays laid along their walls, a door bay on each; a room's `wallsUnseen` lets the pieces draw walls that still
  collide), the parade gate's pylons and crest, the parapet with its embrasures along the ravelin, rampart and bastion,
  the scarp under them and on both sides of the moat (now a ditch between walls, not kerbs, so the camera stays in it as
  in the yard), sentry turrets on the points, guns in the embrasures, flags, stores under snow, and pack ice heaved up
  round the floe. Floors, rails, lanterns and fight spots unchanged; what stands on a floor collides (unseen pillars),
  clear of the foes, the lanterns and the way (`tests/frostgate-places.cjs`). A first reader still found the open ice
  bare near the player, so ridges of pack ice heave up on the floe and the moat near their edges, away from the fights
  and the way, each colliding.
  - Call: the moat's kerbs become walls drawn as the scarp. Override: a camera walk or a player finding the ditch
    cramped (then kerbs again, the scarp further out).


- Pass 459, verification round (branch haiku/pass-459): `tests/frostgate-places.cjs` ok (211 placed); `frostgate-blockout`
  passes; glitch sweep zfight 2, overlap 149, foeInside 114 (main: 3, 154, 186); fresh-play ok. Frames: `.scratch/p459/f4/fr-*.jpg`.
  The sweep's overlap FAIL is its absolute-0 bar, not a regression.
