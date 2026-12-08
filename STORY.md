# STORY: The Stolen Stars

The Story mode's story, rewritten to the pirate world (PLAN S4a, pass 221, 2026-12-03) and darkened (Aleix, 2026-12-09: "make the story and combat far more dark and obscure, not that family-friendy ... the game feels like it was made for children"; the plan is `docs/darkening/PLAN.md`, and its record in `VISION.md`). `VISION.md` binds it: islands
and pirates, the Souls gameplay without the Souls look, combat and bosses first, the story secondary and never forced,
told the way an action anime tells it. The castle draft before this is in git history (`git show 13bdb5b:STORY.md`);
its fights carry over, its places and looks don't.

What this file holds: the premise, the player, the 14 villains (who they are now, their island and crew, what their
fight keeps), who is met early, and the order. The characters' look is in the cards below (Bright and Bold);
each island's palette comes with its level.

Directions: 2-3 per character, named in each entry below; the one picked is marked "Picked". A character's look is
its reworked model as the game draws it (the old simple cards were removed in pass 373 so they steer nothing:
`docs/clean-slate.md`), held to VISION "Exceptional models".

The tone (Aleix, 2026-12-09): dark and obscure, never family-friendy. Dread over silliness — the comic register of
the old draft is gone and stays gone; big personalities remain, but menacing, not absurd. Implication over
explanation: a villain's line names what they want or what they paid, never the lore; the island's set dressing
answers what the scenes don't ask. One rule holds the whole story together and is never stated in words: **the star
does not grant the wanting — it spends the holder.** Every villain is what happens after the payment.

Sizes (Aleix, 2026-12-03: "bosses should be big almost always"): the player is 1.55 m. Every boss is big except the
King's Blade, the rival, who stays a man's size. Where a new size changes a fight (reach, hitbox, the camera on a
boss twice as tall as now), the bot that walks it is refitted in S4b, not before: the sizes are noted in each entry.

## How it is told

- **In scenes, short and loud.** An entrance, an ambush, a taunt: a moving camera, over before it drags, control back
  the instant it ends. No text screens, no lore to read. A villain says one or two lines in their own voice.
- **Few scenes, each earning its place** (Aleix, 2026-12-05, after playing v7.309.0: "Don't spam cutscenes
  everywhere"). Every scene stops play, so a scene plays only when it tells the player something they need and can't
  get by playing, or it is a moment the story stands on: an island's opening (its name and its turn in the story),
  the voyage to a new island, a boss's first appearance, a boss's fall (and who was watching it), the first lantern
  (the one thing a player can't learn without dying first). Everything else goes: no scene before an ordinary fight,
  no pan over foes, no shot that only shows where the player is about to walk, no second glide over the same ground.
  The world shows the way on instead: a landmark in sight, lit ways, the camera turning by itself toward the goal and
  the goal's glow when a level is won with no closing scene. What stays is as short as its line allows, and every
  scene can be skipped from its first viewing on a deliberate skip (a strike pressed as it starts never eats it).
  Checked by `tests/way-finding.cjs` on every built island.
  Why: in v7.309.0 Corvel stopped play for a scene at nearly every fight, and the scenes that matter (Brann, Gemini)
  were lost among them; they land when they are rare.
- **The fight says the rest.** Each villain's moveset is their personality. A player who skips every scene still knows
  who they fought.
- **The tone is dark** (Aleix, 2026-12-09: "far more dark and obscure, not that family-friendy"). Big personalities,
  but menacing; high stakes, and they cost. The old draft's jokes ("some of it is funny", the absurd crews) are
  removed, not darkened: a removed comic line stays removed. What replaces them is dread — a villain whose laugh
  catches, a cage kept empty because there is nothing left inside to collect, a village that watches and does not
  help. Obscure: the story never states its rule in words; each island shows, in one detail, what its star took.
- **The sky is the map.** Sailors steer by the stars, and the stars are gone: nobody can sail past sight of their own
  island. Each villain beaten pays a star back — reclaimed, not restored: the prism dims, and the lamp Gemini keeps
  burns a little lower with every island cleared. The chart at your helm lights the islands it now reaches.

## The premise

One night the sky went out. Gemini, the Lightkeeper of Starspire, the lighthouse above the clouds, took the stars down
herself — thirteen of them — and gave each to someone who wanted it badly enough to pay for it: a raider who wanted
everything that shines, a governor who wanted to be gold, an old king who wanted never to die, two sisters who wanted
the same suit. That is the trick nobody says out loud: the star does not grant the wanting. It spends the holder.
Every villain on every island is what happens after the payment — Brann's greed burning him out from the inside,
Ostrey's town paying in something worse than coin, Aldric stitched together with the light he refused to let die —
and the sea went dark between them, because the dark between them is held: Gemini keeps the fourteenth, the last,
and it is the one that would light the way home. Why she did it is the one question the story keeps; she answers it
in her fight.

Call: the stars stay (they were the old draft's best idea) but now mean navigation and payment, so the ship's chart
(VISION: "a chart of the islands in reach") is the story's progress bar, and each victory dims instead of lighting.
Override: if the ship's chart should show every island from the start.

## The player

**The young pirate.** A kid with a cutlass and a boat, captain of a crew of one (friends who join are the crew). Few
words, no grin — the grin is gone (2026-12-09). He is not on a hero's errand: his home rock burned in the opening
scene and the debt it left is what he walks island by island to settle, ending at whoever ordered the dark. Home is a
fishing rock in sight of Corvel; the game starts the night Corvel burns across the water (level 0, the tutorial
island, S4c), and the smoke he sees is from his own rock, not Corvel's. What grows is skill and two or three Story
abilities won from bosses (S6). Directions: bandana kid / dad's coat / deckhand. Picked: dad's coat (a coat to his
ankles, a tricorn too big, a cutlass and a pot-lid for a buckler); of the three voice directions, Picked: **the
debt** (the run is what he owes, not what he chooses). Every direction keeps the round buckler, since parry is the
player's verb.

## The villains

A draft (Aleix, 2026-12-05: "The old boss/island list saying exactly what each island would look like can be
changed, it was just a draft"): an island, its look, crew and boss may change as it is built, with a `Call:` line.

Fourteen, one island each (Hale and Harrow are one villain in two bodies). Not every island is a pirate island:
pirate crews turn up across the world, but each island has its own people and its own style, built around its boss.
The fights stay; attacks and animations change only where the new look needs it (noted per boss).

### 1. Captain Brann, the Pillager: Corvel, the harbour town
- **Who:** a loud, greedy raider who burns what he can't carry. Took Corvel's star off its bell tower, and the town's
  bell has been dark ever since. The star is burning him out from the inside; he calls it winning, and the laugh
  catches now, halfway through.
- **Island:** Corvel, a harbour town of bells, stacked plaster houses round a horseshoe bay, quays, cranes, a bell
  tower over the square (Aleix: "like pirate town from blox fruits"). Burning the night you arrive; his ship burns in
  the harbour. His arena: the market square before the harbour gate.
- **Crew:** his torchboys — the boys who set his fires and mostly don't come back from them; the Pillager Brute (a
  door for a shield, smashes through his own crew), Roof Rats (sling-throwers on the roofs). Pass 212's models,
  refitted to the island.
- **Fight kept:** the hook drags you in to be chopped; the boarding bill cleaves; at half he lights it. Directions:
  bonfire belly / lanky torch / powder keg, all with the hook hand and the bill. Picked: bonfire
  belly, 3.1 m (twice the player; refit his reach and the hook's pull in S4b).

### 2. The Antlered Hunger: Mosshorn, the jungle island
- **Who:** a starving stag the size of a house that ate its star and is still hungry. Silent and curious: every move
  you escape it learns, and it gives your own move back to you. Not a pirate: pirates are what it eats (their hats
  hang on its antlers).
- **Island:** a jungle of giant mushrooms and roots over a drowned temple, shipwrecks in the trees from crews that
  came for the star. Arena: a clearing ringed by roots, the ground bones and hats.
- **Crew:** none of its own; the island's fauna that moves wrong (frogs that watch too long, crab-hermits that never
  leave their barrels) and a pirate crew that came for the star and is losing.
- **Fight kept:** claw rake, antler hook, rearing pound, antler charge, and its learning. Directions: moss stag /
  starved moose / shell-back. Picked: moss stag with a bare skull for a face, ribs showing, 5 m to the antler tips.

### 3. Big Bertil, the Gaoler: Hook Rock, the prison island
- **Who:** a giant gaoler of the navy's prison rock, gentle and possessive: he talks to his prisoners like children
  and means it kindly, which is worse. He carries them in a cage on his left hand. Was the Giant Skeleton; no undead
  in this world.
- **Island:** a whitewashed prison fortress on a sea stack, walkways and cell blocks round a lighthouse, the cells
  open now and the prisoners loose in it. Arena: the exercise yard.
- **Crew:** prisoners in stripes who fight anyone (each other first), and small navy warders hopelessly outnumbered.
  One cage holds someone from the player's rock (the scene before the arena; skippable).
- **Fight kept:** the cage-hand grab that lifts you to his face; the club (a giant key now). Directions: gentle
  gaoler / walking prison / giant boy. Picked: gentle gaoler, 5 m (the biggest man; refit the grab's lift in S4b).

### 4. The Bell Warden: Hushfall, the silent monastery
- **Who:** a monk who keeps one great bronze bell and can't stand noise. Every bell on the island is wrapped, and no
  living monk knows why: something answered the ringing, once. Shushes the player. Not a pirate.
- **Island:** a monastery on sea pillars linked by rope bridges, bells hung everywhere and wrapped so they can't ring.
  Arena: the bell court on the highest pillar.
- **Crew:** novice monks sworn to silence (they mime their threats — eerie, never comic), and their temple dogs.
- **Fight kept:** every blow you land makes him hum louder until he tolls it all back at once; two or three blows
  and away. Directions: bronze monk / bell-head / thin ascetic.
  Picked: bronze monk, 3.8 m, the bell in a frame on his back.

### 5. The King's Blade: Frostgate, the navy's winter fortress
- **Who:** the rival, the navy's best swordsman — and the navy harvests prisms from the fallen; he keeps the count.
  Sword and round shield, waits and answers, exactly as you do. Wants the one opponent who can beat him, and knows
  he has beaten the ones before you. Doesn't think it's you yet.
- **Island:** a navy fortress on an ice island, a frozen harbour with ships locked in the ice. Arena: the frozen
  parade ground.
- **Crew:** marines in drill, precise and cold (they fall in step even mid-fight).
- **Fight kept:** all of it. Directions: navy ace / bounty hunter / young lieutenant.
  Picked: navy ace, 1.85 m: the one boss your size, on purpose (a duel of equals — the one bright thing in the
  story, and it earns its place).

### 6. Old Ostrey, the Harbourmaster: Gust Strait, the toll town
- **Who:** a grumpy toll-keeper who charges for everything, breathing included. The town pays in more than coin: his
  ledger is a list of debts in years. His star burns in his lantern; hurt enough, he opens it and fights with the
  fire — and the fire is the town's own star, and the town's own years.
- **Island:** a town of windmills on stilts across a windy strait, locks and toll gates on every canal. Arena: the
  great lock gate, the wind changing across it.
- **Crew:** toll clerks with ledgers that are never finished; customs men on stilts who count you as you pass.
- **Fight kept:** the iron bar, the lantern's fire at half. Directions: harbourmaster / toll troll / windmill porter.
  Picked: harbourmaster, 3.2 m (refit the bar's reach in S4b).

### 7. Hollis, the Gilded Governor: Aurel, the golden port
- **Who:** gracious, vain and cruel. Gilds everything he owns, his cuts included: each one hangs in the air as gold
  leaf and cuts again a beat later. Bows while it falls, because he believes it is grace. The statues in his courtyard
  are his courtiers, gilded mid-gesture, hollow inside — the gold leaf is the last of them.
- **Island:** a domed trade port in the desert, markets, minarets, everything gilded that holds still. Arena: the
  governor's courtyard of fountains.
- **Crew:** gilded guards (they creak), merchants who throw coins, a pirate crew in his pay.
- **Fight kept:** the gold-leaf delayed cuts. Directions: gilded sultan / peacock governor / gilded man.
  Picked: gilded sultan, 3.5 m.

### 8. Aldric, the Wreck King: the Wreck Throne
- **Who:** an old pirate king terrified of dying, who traded for the star that mends him — the star stitching him
  with light and wreckage, and it holds. Every wound you open closes unless you keep at him. A fighter still: greed
  gets you shouldered off. His crew are as old as he is and stitched like him; one walks on a frame that is part of
  the throne.
- **Island:** a palace built of stacked shipwrecks in a ship graveyard, hulls for halls, masts for towers. Arena: the
  throne deck at the top of the stack.
- **Crew:** his old crew, stitched and patient, still boarding.
- **Fight kept:** the mending, the great cutlass, the shoulder charge. Directions: patchwork king / figurehead king /
  old admiral (B is BACKLOG's "board-like cape"). Picked: old admiral, made a crowned pirate king, 3.4 m, the great
  cutlass one-handed (refit the charge and the cutlass's reach in S4b).

### 9. The Kindling Tree: Ember Isle, the volcano
- **Who:** a burning tree on a volcano, older than anyone on the sea. The fire-walkers worship it because it keeps the
  crater's thing asleep. Never walks: it reaches you through the floor.
  At 60 % it tears itself out — hungry — and comes for you on fire; the village watches from the terraces and does
  not help.
- **Island:** a volcano with hot springs and fern terraces, a village of fire-walkers on its slope. Arena: the crater
  rim round the tree.
- **Crew:** fire-walkers who worship it; ember sprites from its leaves.
- **Fight kept:** roots through the floor, the uprooting. Directions: ember banyan / coal palm / lava baobab.
  Picked: ember banyan, about 7 m, its crown on fire (refit the uprooted phase in S4b).

### 10. Oswin, the Carnival King: Confetti Key
- **Who:** a deposed king who crowned himself again on the island that throws the biggest carnival on the sea — he
  crowned himself because the island would riot otherwise. The carnival never ends because no one is allowed to leave
  while the parade rolls, and the masks are the town's, worn since. Pompous, shouts "Long live the king!" — a chant
  with no king left in it — and every stamp cracks the parade floor until the cracks stand up as walls of
  fireworks. Was the First Crown, a dead king; no undead in this world.
- **Island:** a carnival town of floats, stilt-walkers and paper giants, the parade that never ends. Arena: the
  parade stage.
- **Crew:** drummers, masked dancers, a marching band that plays his entrance every time, whether it wants to or not.
- **Fight changed:** walls of fire become walls of fireworks (same hitboxes). Directions: parade king / ringmaster
  king / stilt king. Picked: parade king, 3.6 m, a firework for a sceptre.

### 11. Mother Agathe: Stormhold, the whaling village
- **Who:** the matriarch of a whaling island in an endless storm, with a great gaff hook. Holds on and never lets go.
  The flensing deck's timber is what the storm took. Her sons are enormous and well-mannered because the storm took
  the others first. At half the storm comes at her back — the sea collecting — and lightning falls where you stand.
- **Island:** a fishing village of steep-roofed houses on stilts, drying racks, a lighthouse in the rain. Arena: the
  flensing deck at the end of the pier.
- **Crew:** her sons, the whalers (the Rending Brother is the eldest; there were more).
- **Fight kept:** the hook and haul, the storm at half. Directions: whaling matron / storm abbess / harpoon granny.
  Picked: whaling matron, 3.4 m, the gaff in both hands (refit the hook's reach in S4b).

### 12. The Ringer: Bellbrawl, the fighting island
- **Who:** a ring fighter chained inside the ring for ringing the bell without leave. The circle is a cage she
  *keeps*, not one she lost — the chain broke long ago and she hasn't noticed. She fights inside its circle until,
  at half, she steps over the ropes for the first time: choosing the world outside, and it does not go well for it.
- **Island:** a tournament island of moored junks and lantern streets, a ring on every deck. Arena: the champion's
  ring, its bell overhead.
- **Crew:** challengers waiting their turn, a referee who keeps getting knocked out.
- **Fight kept:** the chain, the ring, the step over at half. Directions: ring champion / chained bell-girl / iron hoop.
  Picked: ring champion, 3.0 m, the broken chain trailing from one wrist (refit the chain's circle in S4b).

### 13. Hale and Harrow: Brassdeep, the salvage island
- **Who:** twin sisters who split one diving suit and bicker mid-fight — and one star between them, which is why they
  never split further. Hale has the helmet and the axe, Harrow the lead boots. When one falls the other puts on the
  whole suit: the survivor wears the other's half too.
- **Island:** a salvage town on pontoons and diving bells over a sunken city, cranes hauling up wrecks. Arena: the
  great diving bell's deck.
- **Crew:** salvage divers in mismatched suits, a crane crew that drops things.
- **Fight kept:** the pair's blows set each other up; the survivor in the full suit. Directions: split suit / stacked /
  twin divers. Picked: split suit, 3.3 and 3.1 m: Hale in the suit and helmet with the axe, Harrow in her own
  clothes and the lead boots (refit both bots in S4b).

### 14. Gemini, the Lightkeeper: Starspire
- **Who:** the one who took the sky. Poised, amused, always watching. The stars are not lights — they are
  marker-buoys of something that sails the dark between worlds, and she scattered them so nothing could ever light
  the beacon home. Plants crystal prisms round the arena and fires them all at once; past half she opens an eclipse
  and blinks through silver mist — and as you wear her down the sky begins to come back, and she fights the returning
  anyway. After her fall, the last scene is one short shot: the sea, lit at last, and the player's boat small on it.
- **Island:** a lighthouse and observatory on the highest island, above the clouds, the stars kept in its lens.
  Arena: the lamp room's gallery.
- **Crew:** none; her prisms and her reflections.
- **Fight kept:** the prisms, the eclipse. Directions: lightkeeper / two faces / astronomer.
  Picked: lightkeeper, 3.2 m, a crown of light and a prism over her palm.

## Met early

- **Gemini**, at the end of the first level: when Brann falls, Corvel's star lifts off his bill and stops in her hand
  on the bell tower. "One paid. Twelve to pay. Then me." She keeps it to the end: the reason to sail on.
- **The King's Blade**, at the start of the second island, whichever it is: he stands over its first crew, all of them
  down, crosses blades with you once (a scripted parry), nods and leaves. "Not yet." — a warning, not a promise: he
  has beaten the ones before, and he says so.
- **Captain Brann** in the first scene of the game, across the water from your home rock (level 0): the smoke he
  answers with is yours.
- The others are found and beaten on their own island, as most villains in a long anime are.

## The order

The player picks the next island at the helm, from the chart of islands in reach. The order is a set of **tiers**:
the chart offers the unbeaten islands of the lowest tier left; a tier opens when the one before is cleared. Within a
tier the player chooses; across tiers it gets harder. The Story road (`CONFIG.story.road`) scales bosses by how many
islands are cleared, not which. Measured in pass 199 (`tools/rush-curve.cjs bosses`; the table is in
`git show 13bdb5b:STORY.md`), refit per island by S5's `tools/story-curve.cjs` pass.

| Tier | Islands | Why here |
|---|---|---|
| 1 | Corvel (Brann) | The easiest fight measured and the clearest teacher. |
| 2 | Mosshorn, Hook Rock, Hushfall | Next easiest; each teaches one thing (escape well, break a grab, strike and leave). |
| 3 | Frostgate, Gust Strait, Aurel | Mid-field; the rival comes when the player can answer him. |
| 4 | Wreck Throne, Ember Isle, Confetti Key | Falls rise; the floor starts to fight. |
| 5 | Stormhold, Bellbrawl, Brassdeep | The hardest measured; the sisters together the hardest of all. |
| 6 | Starspire (Gemini) | The finale; her S5 check proves her the hardest fight of the Story. |

## Still to do

- Each island's palette and references (with its level, S4) — the darkening's per-island mood (dusk, storm, moon,
  ash) lands here, per `docs/darkening/PLAN.md` §5.4.

## Names

| Thing | Name |
|---|---|
| The story | The Stolen Stars |
| The player | the young pirate (never named on screen) |
| The first town | Corvel, a harbour town of bells |
| The thief of the sky | Gemini, the Lightkeeper of Starspire |
| What she handed out | the stars, each set in a crystal prism; each one spends the holder |