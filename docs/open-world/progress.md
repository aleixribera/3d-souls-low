# Open World progress

Goal 1 (the foundation slice, `goal-1.md`) is on main. Aleix played it (2026-12-07: "the thing opens and it is playable").

## What to try in 10 minutes

1. On the title, pick **Open World**. You stand on the pier of Firstlight Isle. Explore it, or press **T** by the ship
   to board.
2. Hold **W** and steer with A and D. The compass at the top points to the three islands. Sail to **Palmrest**
   (about 45 s away) and press **T** at its pier to land.
3. Walk inland to a camp. Fight the crowd: **J** attacks and zips to the next foe, **L** counters on a blue sign,
   **Space** dodges a red sign (toward a foe it vaults), **E** stuns a shield, and with full Might **F** executes or
   **G** blasts.
4. Sail on to **Thornkey** (fog bank, old ruins) and then to **Grimhold**, the fort. Its gate faces the pier. Inside
   waits the captain, **Skarn Brinetooth**: strong against blows (iron hide), weak to stuns.
5. Win or lose against Skarn, then meet him again. He remembers the last fight: stronger if he won, scarred and taunting
   if you won. The memory is in the save.
6. Things to judge: the zip and counter timing, how fast a crowd falls (about 18 s for the bot), the camera in the fort
   yard, and whether sailing between islands feels too long or too short.

Frames: [sailing](frames/0-sailing.jpg) ·
[Palmrest landing](frames/palmrest-landing.jpg), [fight](frames/palmrest-fight.jpg) ·
[Thornkey landing](frames/thornkey-landing.jpg), [fight](frames/thornkey-fight.jpg) ·
[Grimhold landing](frames/grimhold-landing.jpg), [fight](frames/grimhold-fight.jpg).
They come from `node tools/ow-frames.cjs` on software GL, so the look is placeholder: mannequin-like figures and flat
colours. Goal 1 is about mechanics.

## Pass 2: the first minutes (2026-12-08)

- A gold line under the compass says what to do next, with a matching mark on the compass. Ashore it points at the
  nearest camp with foes standing, then an unopened chest, then back to the ship. At sea it points at the nearest island
  not yet found, then the ring's boss, then the hull upgrade. The sim picks it (`World.objective`).
- A new game no longer opens with the camera inside the moored ship. The player starts six metres up the pier, and the
  camera boom stops at the ship ashore. ow-sim checks the gap.
- The compass no longer lists the island you stand on.
- Two other threads now own the look (terrain, sea, sky, light, props) and fight feel (figures, hits, sound).

![Inland on Firstlight Isle](frames/0-start-inland.jpg)

## Goal 6: hand-made core islands

- **Hand-made layouts:** an island file can carry a `layout`: its radius, height, coast, the pier's bearing, each
  place where it stands (camps with their size and kinds, chests, towers, ruins, a wreck, the fort), its modifiers,
  captains and colours. The recipe still gives its foes and props. The validator checks every place is on the land.
- **Firstlight Isle** replaces the raft as the start: off the pier a chest on the beach, the old ruin on the hill, a
  camp of three raiders to the west for the first fight, a lookout tower, a wreck on the far beach. The pier faces
  Palmrest. A new game says where to go first.
- **Blackspire**, the Ash Belt's boss island, is laid out by hand: a black crag, two war camps and a lieutenant on
  the climb, two towers, Vorga's fort on the summit.

Frames: [Firstlight Isle's pier](frames/0-start.jpg), [inland](frames/0-start-inland.jpg).

## Goal 5: co-op

- **Friends join a world:** on the game's server, the pause screen's **Play with friends** opens the world to others
  and shows a link (`open-world.html?join=CODE`). Up to four heroes. The static preview has no server, so the button
  hides there.
- **Whose world:** the host's save is the world (islands found, captains, chests, the crew, the ship). Each friend
  brings their own level, skills and gear, and keeps what they earn.
- **How it runs:** `server/ow-worlds.mjs` steps each shared world at 60 Hz with the same `src/ow/sim/world.ts`, and
  sends each client a packed snapshot from their own hero's side 30 times a second. `src/ow/net.ts` smooths between
  snapshots and stands in for the Worker, so the page draws a shared world as it draws its own.
- **In the world:** foes turn on the hero they notice, and onto another when theirs leaves. Everyone aboard sails
  with the host at the helm and lands together. Friends wear the player's parts in another coat.
- **Checks:** `tests/ow-sim.cjs` (two heroes clear a crowd, deterministic, board and land together) and
  `tests/ow-coop.cjs` (host, join by code, each sees the other, leaving). The solo bench is unchanged to the decimal.

## Goal 4: the ship and the rings

- **Rings** (`rings.json`): the Shallows (to 3.2 km), the Ash Belt (to 6 km) and the Deep (to 9 km). Each outer ring
  generates its islands from its seed and recipes (6 and 8 islands, named from `names.json`), and its foes come from
  the ring's region: the Ash Belt's are 35% tougher, with berserkers and plate; the Deep's 75%.
- **The storm wall:** a ring of squalls and lightning marks the edge the ship may sail. Rough water turns the ship back
  and says why: beat the ring's boss, or upgrade the hull. The sea darkens ring by ring.
- **The Ash Belt boss:** Vorga Ashmantle holds Blackspire's fort, 4.9 km out. Counter-proof, hard-hitting, and a
  warlord (Executions and finishers take a fifth of what they take from other captains). Beating or recruiting him
  opens the Deep, with the second hull level.
- **Ship upgrades** (pause screen, Ship column): hull (2 levels, each opens a ring), sails (3, speed and turning),
  crew (2, more of the crew ashore and harder hitting). Paid in salvage, which chests, foes, captains and new islands
  give.
- **Bench:** a boss fight with a seven-point player. The skilled bot wins 6/6 in about 42 s; a new player's about half.

Frames: [the storm](frames/ring-storm.jpg) · [Blackspire landing](frames/blackspire-landing.jpg),
[fight](frames/blackspire-fight.jpg) · [an Ash Belt island](frames/ashbelt-0-landing.jpg),
[fight](frames/ashbelt-0-fight.jpg).

## Look and feel pass 1 (after Aleix: "the current state of the game is terrible")

- Light: one sun shadow map following the player (Normal and High), a sky dome with a sun glow, ACES tone mapping.
- Ground: meadow colour patches, and a ring of swaying grass round the player (`src/ow/view/grass.ts`).
- Figures: rebuilt chunkier in `tools/blender/ow_parts.py` (shoulders, fists, boots, jaw, brow, hair, sleeves).
  Camp tents smaller. The camera sits closer (4.6 m boom).
- Impact: sparks coloured by the blow, a white flash on the figure hit, hitstop on heavy blows (the sim's clock waits,
  so it stays deterministic), and sound made in Web Audio (`src/ow/view/sfx.ts`): thuds, a ringing counter, the sea.
- Signs: a glowing blue lozenge to counter, a red spike to dodge.

## Goal 3: progression, first layer

- **Skill trees:** Combat, Will, and Sea and traversal hold 15 skills in `progression.json`. Each level gives a point,
  spent on the pause screen (Esc). A skill is an effect on the player's own copy of the tuning, such as
  `flurry.hits +3`. The validator checks that every path exists.
- **Gear:** chests, foes (4%) and beaten captains drop parts. A beaten captain drops his own weapon, at legendary
  rarity. Wearing a part changes the look; its perks change the tuning, and armour turns a share of each blow.
- **Generated captains:** a recipe with `captains: [min, max]` gives each island captains made from its seed. Each
  gets a name and lines from `names.json` and a strength and a weakness from `powers.json`. Their memories are saved by id.
- **Recruiting:** a captain beaten under 15% kneels. T recruits him, and he leaves his island for good. Up to two of
  the crew come ashore with the player and fight at his side (they cannot fall yet).

## Goal 2: Shadow of War combat parity

New moves, all numbers in `src/ow/data/tuning.json`:
- **Flurry:** attack a stunned foe for quick blows that keep him reeling, up to 7, the last knocking him clear.
- **Execution by combo:** 8 hits in a row ready an Execution without Might (F). On a captain it takes less.
- **Ground execution:** attack beside a foe that is down to finish him there. It is slow and leaves you open.
- **Vault over a shield:** landing behind a shielded foe leaves his back open for 1.6 s.
- **Fear:** an Execution, a Might Blast or a fallen captain can terrify the foes near it. Each trait sets how readily
  (cowards 2.5x, brutes 0.3x, berserkers never). A terrified foe runs for 3 to 6 s, then comes back.
- **Enraged captain:** under half health he fights faster and hits harder, and says so.

ow-bench now counts every move the bot uses per fight and checks that a skilled crowd fight uses them all (parity
ok). It adds a 40-foe horde: won 6/6 in 53 s. The 16-foe crowd takes 22 s (was 18), the captain 25 s (was 32).

## Done conditions

| # | Condition | State |
|---|---|---|
| 1 | Starts from the menu, sail to all three islands, fight on each, clean console | Done. `tests/built-browser.cjs` plays it from the built title. |
| 2 | A new island is a new seed or recipe file; one change reaches every user | Done. `tests/ow-data.cjs`. |
| 3 | ow-bench: 300 foes within the step budget, density on all three islands | Done. 0.41 ms a step against 4 ms. |
| 4 | 60 fps on Normal on the Fedora laptop, 1% lows 57+, loads under 3 s | Sailing passes, loads pass, the fight is 1.7 fps short of the machine's floor (below). |
| 5 | Typecheck, the Node group and smoke tests green | Done. Node group 155/155. |
| 6 | This note | Done. |

## Bench numbers (`node tools/bench/ow-bench.cjs`, baseline in `ow-baseline.json`)

- Generation: 0.4 to 0.5 ms an island. A 60-island 16 km sea generates in 13 ms with about 2,000 foe records.
- Density, longest walk between places: Grimhold 39.6 s, Palmrest 38.4 s, Thornkey 28.7 s (a little denser than the
  30 to 60 s target, which is fine for a first island).
- Bot fights, 6 seeds each: crowd 6/6 in 18 s, captain 6/6 in 32 s. A weaker bot: crowd 6/6, captain 3/6.
- Sim with 300 active foes: 0.41 ms mean, 0.58 ms p95 a step.
- Page (SwiftShader, not meaningful for fps): 0.5 ms of JS a frame, 35 draw calls, about 133k triangles.

## On the Fedora laptop (`tools/perf-headed.sh --only ow`, Normal, 5374e04)

| | mean fps | 1% low | slowest frame |
|---|---|---|---|
| Blank WebGL page (the machine's floor, same run) | 60 | 55.9 | 24.1 ms |
| Sailing to the islands | 60.0 | 57.2 | 18.4 ms |
| Fort fight, 44 foes, bot playing | 60.0 | 54.2 | 25.3 ms |

Cold loads 121 to 185 ms; islands build in 0.2 to 0.3 s, in pieces of at most 4.8 ms. The first run had sailing at a
1% low of 43 with 66 ms spikes: each island was built in one go (up to 151 ms). Islands now build in 3 ms pieces and
their shaders compile at load. In the fight's slow frames the page's own JS and draw calls take under 4.5 ms, so the
rest of the frame is spent outside the game's code (GPU or compositor), as on the blank page. The 1% low target is 57
or the floor's if lower, as the tour's P1 gate uses (`docs/speed.md`).

## How it is built

- `src/ow/sim`: the Worker sim, deterministic at a fixed 1/60 s step with no DOM or Three. `world.ts` is the core,
  `island.ts` generates islands, `foes.ts` builds foes from archetype → region → seed, `captain.ts` holds the memory.
- `src/ow/data`: every piece of content as JSON, checked by the validator in `sim/data.ts` at load.
- `src/ow/view`: draws the snapshot. Figures are instanced per part on the shared skeleton, from the pack that
  `tools/blender/ow_parts.py` and `tools/ow-pack.cjs` bake.

## Salvage review

- `src/sim/combat`: `zipTarget`, the stun rules (`stunLanded`, `stunReel`, `braceStep`) and `MightMeter` are used as
  they are. They are small, pure and tested.
- `src/sim/crowd.ts`: its ring slots and the cap of two attackers are kept. The open world sorts slots every 6 steps
  and keeps only the nearest 6 engaged, so 300 foes stay cheap.
- The camera rig and island streamer are reused with a terrain and wall check added in the open world's own code.

## Next

The finish line is `finish-line.md`; each pass is picked as `PLAN.md` says, its reason written here first.
First up: milestone 1, the measuring kit (`ow-ten.cjs`, `finish-line.cjs`, the reviewer's first run).

## Pass 1 (2026-12-08): the measuring kit

Pass 1: the first ten minutes could not be measured, because nothing played them; done when `ow-ten.cjs` and
`finish-line.cjs` run. Built: `tools/bench/ow-ten.cjs` (headless, the new-player bot from a fresh save, three runs in
two seconds), `tools/bench/ow-ten-page.cjs` (the built page, sped up four times: frames, a contact sheet, console
errors, load time and the camera's numbers) and `tools/finish-line.cjs`.

Its first run found the first ten minutes broken on Palmrest: 364 s with nothing happening, a coward that ran and came
back for ever, blows at foes that had not seen the player swinging at the air, and the objective line sending the
player back across the island to camps that had refilled. Fixed in the same pass: a coward run down turns at bay;
any living foe takes a blow; a beaten camp leaves the line; patrols walk the long trails and one comes looking after
30 s of quiet ashore; landmarks are found by walking up to them; the generator fills empty middles. After: first
fight 33 s, most quiet 39 s, never stuck over 5 s. Finish line after the pass: 3/20 rows Met.

## Pass 2 (2026-12-08): the nemesis and the crew (milestone 4)

Pass 2: finish-line row 6 was Not met (no promotions, no held islands, no bounty), because nothing in the sim did
them; done when `tests/ow-nemesis.cjs` proves each. Built in `src/ow/sim/nemesis.ts` with its numbers in
`data/nemesis.json`, all procedural (a risen captain is made from his island's recipe and a seed, like any generated
captain): a foe who kills the player rises to captain and greets him by his new name; a camp whose captain fell raises
a camp-mate while the player sails; an island whose captains are all beaten is held by a recruit who holds none yet
(its camps stay empty, it pays tribute on landing, its holder meets the player); the bounty grows with kills,
captains and held islands, and its tiers send hunter bands ashore and rival crews to the islands the player lands on;
the crew aboard works the sails. Several captains can fight at once now (a risen grunt beside his old captain), each
remembering his own outcome.

## Pass 3 (2026-12-08): the first review's worst three

Pass 3: the first fresh review (`reviews/2026-12-08-a.md`) named a hero drawn half missing, a camera inside tents and
bushes while its check said it never was, and fights that never push back; follows Shadow of War's camera (it never
sits inside the world), its captains (who turn button-mashing aside and take real work to bring down) and its alarm
(a fight that drags on brings the next band in); done when the page bench's camera counts props and a captain fight
takes 30 to 60 s for the skilled bot.
- The half-missing hero was the bench's own doing: the page ran four times faster than real, so the camera's springs
  fell tens of metres behind. The page bench now runs at real speed.
- The camera's boom stops at tents, towers, ruins, wrecks, totems, trunks and rocks (`view/solids.ts`); bushes
  dissolve near the camera and the player. The camera numbers now count those too.
- Captains: twice the health, a run of three plain strikes and the fourth is turned aside and answered (stun him,
  vault him, counter or execute instead); an Execution takes 12% of a captain (his weakness can raise it). Grunts take
  half again as many blows; Palmrest's camps hold 4 to 7; a fight that lasts 7 s sounds the horn and the nearest band
  comes running; the player has 150 health.
- Bench after: skilled crowd 31 s, captain (Skarn's fort) 49 s, Ash Belt boss 75 s (was 40.5, now inside 45 to 90);
  the new player wins every crowd and 2 of 6 fort captains. Ten minutes: fighting 108 to 157 s (was 79 to 113).

## Pass 4 (2026-12-08): four rings and their overlords (milestone 5)

Pass 4: finish-line rows 7 and 8 were Not met (three rings, about 22 islands, the Deep had no boss, Skarn and Vorga
were captains written by hand), because the sea had no fourth ring and bosses were not drawn from the library; done
when the finish line's row 7 reads Met and row 8's automated half does, and every ring boss fight takes 45 to 90 s for
the skilled bot. Aleix, 2026-12-08: "not standalone bosses ... bosses just grab some to be a cool new boss, without
needing to write a new one". Built:
- **The boss library** (`data/bosses.json`, `src/ow/sim/boss.ts`): boss recipes (size, health, how many attacks,
  strengths and weaknesses) and 27 attacks any boss can draw (seven each for blades, heavy weapons and polearms, six
  for any weapon), with new moves every foe can use: `leap` (closes the gap in the wind-up), `volley` (a fan of
  throws) and `summon` (a war cry that calls the island's foes). A captain with `boss` set is drawn at load: the
  `warlord` archetype's big pools, his pinned look, a weapon no ring boss before him holds, attacks no ring boss
  before him drew, two strengths and a weakness they do not cancel. Overlords stand their ground: an Execution or a
  Might Blast staggers them instead of flooring them, a counter only rocks them, and finishers take a fifth of a
  captain's share. Their entrance ("Overlord of The Ash Belt") holds the first blow for 2.5 s; any key skips it.
- **The library grows** (`tools/blender/ow_parts.py`): a cape, a fur mantle, a robe; a horned helm, a war plate, a
  crown, coral crust, a whale-rib cage, spiked pauldrons; an anchor maul, a great axe, a war hammer, a glaive, a
  trident, a great sword, a hooked sword. The Deep's and the Stormcrown's foes wear some of them too, and all are
  loot.
- **The sea:** a fourth ring, the Stormcrown (its own region and `storm-isle` recipe), a hull level for it, the Deep's
  overlord Ulmora and the Stormcrown's Harrowgale, each in a fortress island the ring generates (`bossIsland`); every
  ring generates more islands (54 in all). Past the Stormcrown's overlord the sea goes on for ever
  (`tuning.world.longTail`): islands rise by cell as the ship sails, the same in every world, and every few holds a
  boss drawn from the library, stronger further out.
- **The bench:** every ring's overlord in his fortress (skilled bot, after pass 3's tougher captains: Skarn
  63 s, Vorga 68 s, Ulmora 79 s, Harrowgale 65 s; the bot no longer vaults for ever over a stale run of strikes); the rank-and-file captain fight is now a generated Shallows captain at his camp (Skarn is a ring boss).
  `tests/ow-bosses.cjs` proves the draws, the entrance, the new moves and the long tail.

## Pass 5 (2026-12-08): the phone (milestone 7)

Pass 5: finish-line row 16 was Not met (no touch controls), because the Open World page read only keys, mouse and a
pad; done when `ow-ten-page.cjs --phone` drives it by real touch with 0 errors and the row's checks pass. Shadow of War
has no phone version, so the touch layout is its controller's: the left stick moves (past a short throw at full speed,
as a held key), the right half turns the camera, and the right thumb holds strike, counter, dodge/vault, stun and jump,
with the Execution and the Might Blast lit at full Might and the hand shown only when there is something to do. The
HUD names the keys of the hands in use (none on touch). Landscape with a turn-your-phone screen; installs to the home
screen as its own full-screen app. After: phone run 0 errors, 43 blows landed, touch drive ok (16.8 m walked, 0.82 rad
turned, 4 presses, menu by touch, every button on screen and 44 px or more). Row 16 waits on the reviewer.

## Pass 6 (2026-12-08): the hero whole, islands of their own, towns (milestones 3 and 6)

Pass 6: the second fresh review (`reviews/2026-12-08-v7.338.0.md`) graded rows 4 and 11 Fails, worst the hero drawn as
legs only and both islands the same field; done when a page run shows the hero whole after his first hit, and each
generated island draws its own biome and its towns. Shadow of War's regions each have their own ground, plants and
settlements (Nurnen's farms, Minas Ithil's streets) and its strongholds sit in towns; ours in a One Piece harbour-town
style, drawn from data.
- **The hero:** the figures' recoil spring was stepped at the frame's dt; at 10 fps it blew up to NaN after the first
  hit and the spine, chest, head and arms were never drawn again. Now stepped at 1/120 s and reset if non-finite. The
  hero's coat is blue (no foe region uses blue); Greenreach raiders wear rust, mustard and olive.
- **Biomes:** a recipe lists biomes (`biomes` in recipes/*.json), each its own grass, sand, rock and tree mix; every
  island draws one (green isles: meadow, jungle with broadleaf trees, dunes, pine highland; rock forts: crags, heath,
  pinewood; scorched isles: ashfield, cinder).
- **Towns:** `towns`, `townSize` and `townHeld` in a recipe; a town is a plaza of its own shape with three to five
  streets leaving it at uneven angles, houses along both sides at their own small turns (pastel walls, roofs of mixed
  colours, door to the street). Houses are walls the player and foes go round (`wallPush`), the camera too (`Solids`).
  Raiders hold most towns: their camp sits in the plaza. Entering a town is a find (`mark`).
- **Lively:** when no patrol of two or more is left, the nearest camp out of sight sends a party of three to ambush the
  player after 30 quiet seconds.
- **Bench:** the captain fight meets a different generated captain each trial: 32 s skilled 6/6, 31 s new player 6/6.
  First ten minutes: most quiet 32.7 s in all three runs (target 60).

## Pass 7 (2026-12-08): warchiefs, bodyguards and the siege (milestone 5)

Pass 7: finish-line row 8 read Partly because an overlord was fought with no warchiefs or siege, and row 6 had no
warchiefs with bodyguards; done when each ring has warchiefs drawn from the library into its forts, they and the
overlord keep bodyguards, and the overlord is warded until his warchiefs fall, all proved in `tests/ow-bosses.cjs`.
Shadow of War: warchiefs sit between captains and the overlord, each with bodyguards; killing them before the siege
weakens the fortress. Ours: `rings.json` gives each ring a warchief count (2, 3, 3, 3); `bosses.json`'s `warchief`
recipe draws each from the shared library (a size between captain and overlord, two kind attacks and one shared);
they take random forts of their ring. A warchief or overlord keeps `tuning.siege.guards` hardy bodyguards who never
flee. The overlord takes `1 - ward x warchiefs standing` of his damage (never below `floor`), his entrance says how
many still stand, and the objective line sends the player to the warchiefs first. Captain memory carries `rank` so the
nemesis' promotions can feed it. After: warchief 57.5 s 6/6, siege with every warchief standing 143 s (beaten first:
72.4 s), every ring boss 72 to 85 s.
## Pass 8 (2026-12-08): controller first, on PC (milestone 7, was the phone)

Aleix: "Make the game controller first, PS4 or XBOX, and built for a PC, with keyboard and mouse also working like in
Shadow of War, drop every other thing (phone)". Finish-line row 16 is now Controller first. Shadow of War's layout on a
pad (X/□ strike, Y/△ counter, A/✕ evade and vault, B/○ stun, Y+B Execution, X+A Might Blast, RB/R1 interact, R3 camera
behind, Start/Options menu) and its PC keys (left click strike, right click counter, Space evade, E stun, F Execution,
R Might Blast, T interact). Every word on screen names the buttons of the hands in use, Xbox or PlayStation by the
pad's id; the menu works on a pad (D-pad or stick, A/✕ choose, B/○ back); the pad rumbles on a blow taken, an
Execution, a counter and a captain's fall; the left stick has a radial dead zone and the right a response curve.
The touch pad is switched off (its code stays). `tests/ow-input.cjs` proves it on a fake page.

## Pass 9 (2026-12-10): the camera behind the run (row 12)

The reviews' worst problem: the camera looked back at the player's face while he ran, the way ahead off screen, and lost
him in a crowd. The cause: foes chasing within 14 m counted as "fighting", and the rig's framing held the view on them,
so a break-away run went straight at the lens. Shadow of War follows the run and looks over the crowd. Now a sustained
run (over 3 m/s for 0.4 s) heading away from the foes' middle is followed, not framed; a foe standing on the boom between
the lens and the player cranes the camera up over its head (up to 1 rad down); the boom is 5.4 m (was 4.6), so his feet
stay in frame; the grass is ankle-high (it stood knee-high and hid feet and fights). `tests/camera-rig.cjs` proves the
break-away and the crane; the page run measures a new number, the share of running time the camera faces him.
Page run (3 min): player hidden 0.2% of frames (was 2.0%), longest 0.4 s (was 3.7 s), biggest jump 0.7 m, facing him
1.4% of running. Before and after: `docs/open-world/frames/pass9/`.

## Pass 10 (2026-12-10): mixed crowds on the first ring (row 5)

The reviews: every crowd foe on both islands was the same raider. Shadow of War's camps mix shields, spears, brutes and
throwers. The first ring's islands (green-isle) now draw raiders 4, soldiers 2 (coat or tunic, shield, spear, helm) and
hulks 1; Greenreach raiders weigh in helms, pauldrons and javelins. Data only: every foe is still drawn from the one
library. Benches unchanged in kind: ow-ten 0 deaths in three runs, quiet at most 32.7 s; ow-bench every fight 6/6 except
the boss novice rows (as before).

## Pass 11 (2026-12-10): heads that read apart (rows 5 and 11)

A crowd of pirates reads by its hats. The library gains a look slot, `head` (src/ow/data/parts.json): a bandana and a
head-cloth in the region's tint, a tricorn, a straw hat with a red band, a mohawk, cropped hair, and a topknot with a
beard. Every archetype weighs its own (raiders mostly cloth and hats, soldiers tricorns and crops, hulks mohawks and
topknots); a helm covers it. It is drawn from a seed of its own, so no foe's other draws moved, and it has no fight
numbers. Made in `tools/blender/ow_parts.py` (run with the `bpy` wheel), baked by `tools/ow-pack.cjs`; the old meshes
are byte-identical in size and bounds. `tools/ow-heads` lines them up (`node tools/ow-cloth-sheet.cjs --page ow-heads`):
`docs/open-world/frames/pass11/heads.jpg`.

## Pass 12 (2026-12-10): faces, rocks and the wreck (row 11)

The fourth review's look notes, in `tools/blender/ow_parts.py`. The face: two drawn brows instead of a slab, a small
wedge nose, dark eyes with a glint set flush to the skull (so the ink outline never rings them like spectacles), a
rounder skull. The boulder: a dark weathered base, a paler rounded top with moss on its crown, stones at its foot, in
the same footprint. The wreck: a hull run aground on its side with a keel, a pointed bow and stern, planked sides, ribs
standing where the deck broke away, a snapped mast and a torn three-cornered rag. `tools/ow-props` shows props on their
own (`node tools/ow-cloth-sheet.cjs --page ow-props`). Frames: `docs/open-world/frames/pass12/`.

## Pass 13 (2026-12-10): fights that read and land (rows 4, 12, 17)

The fifth review (`reviews/2026-12-10-v7.348.0.md`): fights don't read or land, the camera sits low so the crowd queues
up behind the foe struck, hits are small sparks, and the Story fights beat it on all three counts. Now in a fight the
view rises to a three-quarter look down on the ring (rest pitch 0.22, a crowd adds 0.2, a foe on the boom at most 0.8
rad down) and stays close (the crowd lets the boom out 0.6 m, at most 2.2). A landed blow throws dark grit with its
sparks, its slash is half again as big and lives longer, and hitstop is longer (a strike 0.07 s, a counter 0.11, an
Execution 0.16). The page run's 8.1 m camera jump was a captain's entrance whipping the camera 30 m and more in half a
second: the entrance is now a clean cut in and out, as Shadow of War's introductions are. The captain card shows 4 s at
the bottom (was 7 s over the fight) and the captain's bar carries his name. The page run now names the biggest jump's
cause (`maxJumpWhy`).

## Pass 14 (2026-12-10): the camp, the chest, the ruin, rocks, bushes, ground (row 11)

The fifth review's crude primitives. Tents are A-frames (two canvas sheets on a ridge pole and uprights, a dark
doorway, a patch, guy lines and pegs, three canvas shades). The chest is a sea chest (planked body, rounded lid, iron
bands, brass corners, hasp and lock, rope handles). The ruin is a fallen shrine (a stepped floor, columns on bases with
capitals, one snapped, a mossy lintel, a fallen drum, blocks in the grass). Rocks and bushes in the game are the code
ones (src/ow/view/props.ts, which replace the baked `prop-rock`): now rounded and soft-shaded (normals shared before the
faces split), finer meshes, five lumps to a bush. The ground swings wider (sun-dried straw, deep green, a warm clover
band), and the dunes biome is greener. Frames: `docs/open-world/frames/pass14/`.

## Pass 15 (2026-12-10): a camp lived in, ground broken up (row 9)

The fifth review: "Palmrest is an empty slope with one camp repeated". A raiders' camp now keeps crates of plunder,
barrels, a rack of spears and blades, logs round the fire and a spit. Bushes grow in thickets of one to three (up to 420
thickets an island, was 500 lone bushes) and flower patches are nearly twice as many, so the open ground breaks up.

## Pass 16 (2026-12-11): fights that land, the camera out of the tents (rows 4, 12, 21)

The sixth review (`reviews/2026-12-11-v7.349.0.md`): the Story fight has afterimages and our blows don't land; the
camera was buried in a camp. The hero now leaves fading rim-lit afterimages on vaults, dodges, zips, fast strikes,
counters (blue) and executions (ember), eight at a time, each fading over 0.28 s (`figures.ts`, `afterimage`). Slash
trails linger a little longer (0.26 s). The camp's collision is no longer one ring round the fire that pulled the boom
into the hero's head: each tent, the crates, the barrels and the rack are their own solids (`solids.ts`, shapes with an
offset turned by the camp's yaw). Frames: `docs/open-world/frames/pass16/` (before: `before-*`, after: `after-*`).

## Pass 17 (2026-12-11): the camp's look, rounder figures, bushes with depth (row 11)

The sixth review's blocks. The fire is a ring of rounded stones on ash, a teepee of charred sticks and five tongues of
flame (was a cone on a disc). Crates are planked with corner posts and a lid batten, logs are rounder with a band of
pale bark and cut ends. Every body and outfit piece is 12-sided with more rings (was 8 to 10), so limbs read round
under the toon ramp. Bushes shade from a dark, cool heart at the foot to sunlit tops. `tools/ow-props` now also draws
the code props (bush, rock, palm). Frames: `docs/open-world/frames/pass17/`.

## Pass 18 (2026-12-11): fights that land, take two (rows 4, 21)

The seventh review (`reviews/2026-12-11-v7.350.0.md`): the Story fight still wins on "a red glow on the wind-up, an
orange slash arc, a fire trail, smoke", and the afterimage turned the hero to glass. Every landed blow now throws a wide
crescent across it (orange for a strike, blue for a counter, red for an Execution) and kicks up smoke off the body and
the ground (more for heavy blows, a cloud on a kill), drawn as soft billows blended over the scene, not added light. A
foe winding up a signed blow charges with a glow that swells to the swing (red or blue) and follows him. Afterimages dim
where they still overlap the hero. `tools/ow-fx` draws each effect alone. Frames: `docs/open-world/frames/pass18/`.

## Pass 19 (2026-12-11): each island its own light (row 11)

The seventh review: "every frame is noon on the same yellow-green field, with none of the vision's darker mood". An
island's look now carries a `sky`, drawn from its recipe and biome like its colours: green isles stand in a late
golden afternoon (a lower, warmer sun and long shadows), their jungles at dusk, their highlands and the storm isles in
storm-light, rock forts at dusk, scorched isles under ash, Blackspire by moonlight. The air eases to an island's sky as
the hero lands and back to the ring's at sea, the sun's direction with it (the shadows and the sea's glint follow). Hit
smoke is thinner, so the struck foe stays readable. Frames: `docs/open-world/frames/pass19/`.

## Pass 20 (2026-12-11): the crowd spread round the hero (rows 3, 4)

The seventh review: "foes pile into knots". The crowd (Shadow of War's: places all round the player, a couple of blows
at a time) spread every alert foe evenly together, so the nearest six, who close in and who mostly come from one side,
stood a couple of metres apart in a wedge. Now the engaged foes have their own ring, spread evenly all round, and the
waiting ones theirs, between them. Fights against a crowd take longer (crowd 39.7 s, was 32.5; horde 85.7 s, was 69.9)
and the novice bot now loses one crowd fight in six; the rest of the bench holds (sim300 0.56 ms). Frames:
`docs/open-world/frames/pass20/`.

## Pass 21 (2026-12-11): the camp fire burns (row 11)

The seventh review: "the fire still reads as a cone on a grey disc during play". Each camp's fire near the hero now
glows and flickers (a warm light laid over it ten times a second) and throws embers up, so it reads as fire from the
game's camera, and lights the camp at dusk and by moonlight. Frames: `docs/open-world/frames/pass21/`.

## Pass 22 (2026-12-11): a beaten island's roads walk again (rows 1, 9)

The seventh review's third worst problem: "long empty runs after far goals ... the chest stays 130 to 145 m away for a
full minute". Pointing a beaten island's objective at the ship instead was tried and made it worse (the walk back and
the sail were 71 to 86 s of quiet). Instead a beaten patrol walks again after 150 s once the hero is 90 m from its post
and out of sight (a camp still waits until he is 290 m off), so the ambush that comes after 30 s of quiet still has a
band to send late in an island, as Shadow of War's roaming bands keep its roads busy. ow-ten: row 1 met, fighting time
168 / 180 / 171 s (was 168 / 173 / 170).

## Pass 23 (2026-12-11): fights you can read (rows 4, 12, 17, 21)

The eighth review (`reviews/2026-12-11-v7.352.0.md`): "fights are an unreadable knot ... the new effects land inside
the pile", "grey fog over the knot", outlines thin next to the Story fight's heavy ink, and "the captain card sits on
top of the fight". The ink round every figure is about half again as thick. Four foes close in at once, not six, on a
ring 3.8 m out (was 3.2) and the waiting ones 7.5 m out (was 6.5), so the hero stands clear in the middle. Hit smoke is
thrown out past the foe, away from the hero, smaller and shorter-lived. The captain's card stands at the screen's left
edge, Shadow of War's way, sliding in, never over the middle. Bench: all checks ok, crowd 39.7 s, horde 93.4 s; ow-ten
row 1 met. Frames: `docs/open-world/frames/pass23/`.

## Pass 24 (2026-12-11): a landmark worth the walk, a ship with a hull (row 11)

The eighth review: "a landmark is a pole, the ship is a box". The green isles' landmark is a raiders' warning post: a
cairn of stones, three carved faces stacked up a rounded trunk (painted brows, glaring eyes, a beak, teeth), carved
wings edged with teeth, a skull and crossed bones on top and a ragged flag. The ship's hull is lofted: sections from a
sharp bow to a broad transom, round below, a sheer that rises fore and aft, a tarred bottom, a painted band, a planked
deck closing it, bulwarks with gilded caps and a figurehead (one closed solid; `Piece.quads` shares the points where
faces meet). Frames: `docs/open-world/frames/pass24/`.

## Pass 25 (2026-12-11): tents of canvas, not slabs (row 11)

The eighth review: "the tents are slabs". Each tent's canvas now sags between the ridge and the eaves, most in the
middle of its span (so the cel bands break across it), is drawn on both faces, has a darker hem along the ground, a
closed back and the door's two flaps tied back to the sides (`Piece.quads(..., keep=True)` keeps hand-wound thin
faces as given). Frames: `docs/open-world/frames/pass25/`.

## Pass 26 (2026-12-11): Firstlight at noon (row 11)

The eighth review: "Firstlight's sky looks nearly the same" as Palmrest's golden afternoon. The hand-made start keeps
the vision's Bright and Bold noon (its layout's look sets `sky: noon`, validated), so the first crossing goes from
noon on Firstlight into Palmrest's late gold, and the mood darkens island by island from there.

## Pass 27 (2026-12-11): hands, not balls (row 11)

The eighth review: "limbs read as tubes with ball wrists". Every figure's hand is a fist: a squared palm, a ridge of
knuckles and a thumb wrapped across, so it reads as a hand at the game's camera (the weapon still hangs from the same
bone). Frames: `docs/open-world/frames/pass27/`.

## Pass 28 (2026-12-11): room between the waiting foes, a kinder afternoon sun (rows 4, 11)

The ninth review (`reviews/2026-12-11-v7.354.0.md`): "the foes still form a line or a knot on the hero", "Palmrest's
ground goes olive-yellow, and the shadows are bigger than the fighters". Bodies only pushed apart once they touched,
so the crowd could stand shoulder to shoulder; now two foes waiting their turn ease apart until a metre of room is
between them (tuning `crowd.space`), so each reads on its own. Palmrest's golden sun stands higher and less yellow, with
a bluer sky light, so the shadows shorten and the grass keeps its green. Bench: all checks ok (crowd 36.2 s, horde
91 s, crowdNovice 5/6); ow-ten row 1 met. Frames: `docs/open-world/frames/pass28/`.

## Pass 29 (2026-12-11): round things shade round (rows 11, 21)

The ninth review: "faceted skull and rocks", "a faceted hull", "faceted props". Every baked piece was exported with
flat faces, so each ball and cylinder showed its facets under the cel ramp. Now a ball's faces and a cylinder's sides
shade smooth (their caps and every box stay crisp), and so does the ship's lofted hull, its deck a flat surface of its
own: skulls, stones, trunks, barrels, logs, limbs and heads read as rounded forms. The pack shrank from 559 KB to
334 KB, smooth faces sharing their points. `tools/ow-props` draws pack meshes as shaded. Frames:
`docs/open-world/frames/pass29/`.

## Pass 30 (2026-12-11): a stern cabin, not a box (row 11)

The ninth review: "the box-cabin ship". The stern cabin has planked walls narrowing aft, a door forward under a gilt
lintel, gilt-framed stern windows lit warm from within, a gilt-trimmed roof railed as a quarterdeck, and a lantern at
each aft corner. Frame: `docs/open-world/frames/pass29/after-ship-cabin.png`.

## Pass 31 (2026-12-11): the ground between camps (row 9, look)

The ninth review: "long empty runs over bare grass". The open ground now carries drifts of knee-high grass (a dozen
bent blades per tuft, a few hundred drifts an island, tinted by the island's grass), clusters of half-buried mossy
stones, and now and then a fallen log beside its stump. All are seeded per island like the thickets and kept off
paths, camps, towns, beaches and steep ground. Frames: `docs/open-world/frames/pass31/` (before, after, the props).

## Pass 32 (2026-12-11): blows throw foes back (row 4, row 21)

The reviews: "fights are a knot". As in Shadow of War, a blow that staggers a foe now throws it back about 0.7 m
(`tuning.foe.knockback`, 2.8 m/s easing out over the stagger), and a knockdown throws it a little further, so the ring
opens out as the hero fights instead of closing into a knot. Captains stand their ground. ow-bench: every check ok;
crowd 40.5 s, horde 94.7 s (the hero walks a step more between blows); new player crowd 5/6, captain 5/6.
Frames: `docs/open-world/frames/pass32/after-knockback.jpg`.

## Pass 33 (2026-12-11): the open world opens in under 1.5 s (row 15)

The page run measured the open world's load at 3069 ms against a 3000 ms bound. Timed by stage (software GL, here):
data and the parts pack 40 ms, the scene 250 ms, then about 2 s building the first island in 3 ms pieces with a frame
drawn between each. Under the loading screen nobody is sailing, so a build started there now works in 60 ms pieces:
the first island builds in 45 ms and the open world is ready in 1.35 to 1.65 s (was 3.3 to 3.9 s on the same runs).
Islands built once play starts still yield every 3 ms.

Also: on a slow machine (software GL, 10 fps here) an island the player stood on took many seconds to build in 3 ms
pieces, one a frame, and the fight frames showed the crew fighting on bare sea. While the player stands on an island
not built yet, it now builds in 20 ms pieces (a dropped frame at most, inside the 50 ms bound of built-browser); Palmrest stands within 3 s of landing in the frames, Thornkey and Grimhold build in about 1 s.

## Pass 34 (2026-12-11): a green island reads green (row 11)

The ninth review: "golden light washes it out". Half of every meadow was lerped 60% toward straw, which under the
golden sky read as olive. The straw patches are now a tint (36% toward a greener straw) and the lush patches a little
deeper, so Palmrest reads green under the warm sun. Frames: `docs/open-world/frames/pass34/` (before, after).

## Pass 35 (2026-12-11): softer shadows, a higher sun, words that leave on time (rows 11, 17)

The tenth review (`reviews/2026-12-11-v7.356.0.md`): "black shadows bigger than the fighters", "olive ground", and "the
captain card covers the left third of the screen for the whole fight". The golden sun stands higher (its shadows about
as long as the fighters are tall) and shadows are a shade of the ground (`shadow.intensity` 0.7), not black. The HUD's
timers (captain card, banner, toasts) ran on the game's step, capped at 0.1 s a frame, so at 10 fps a 4 s card stayed
up for most of a fight; they run on the wall clock now. Frames: `docs/open-world/frames/pass35/` (before, after).

## Pass 36 (2026-12-11): the camp wears the fighters' ink (row 11, row 21)

The tenth review: "the props have no outlines" beside the inked fighters. The islands' made things and stones (tents,
barrels, crates, fires, logs, stone clusters, rocks, the places) now wear the same inverted-hull ink as the figures,
drawn on each prop's own instance matrices, thinning with distance and gone past about 90 m. Trees, grass, bushes and
flowers stay soft. A probe of the camp fight's spacing (foes' distance to the hero against their ring, every 2 s) found
the waiting foes holding their places; the knot in the frames is the hero chasing into them, so that is left for a
camera pass. Frames: `docs/open-world/frames/pass36/` (before, after).

## Pass 37 (2026-12-11): the fight camera looks down on the crowd (row 12, row 21)

The tenth review: "foes line up into the hero". From a boom about 24 degrees above level in a full crowd, foes
coming from the camp stacked into one column behind the foe struck. The crowd now raises the look about 33 degrees
(`crowdRaise` 0.2 to 0.36, near the Story fights' 35), with a little more room (`crowdWide` 0.9, `maxPull` 2.4),
so the ring reads as a ring. Frames: `docs/open-world/frames/pass37/` (before, after).

## Pass 38 (2026-12-11): no running at the lens; banners under the captain's bar (rows 12, 17)

The v7.358.0 page run held the view on the player's face for 22.1 s of running (27% of all running; v7.356.0: 1.1 s,
3.5%). The rig frames a captain in focus even with no crowd round the player, and its break-away (a run away from the
fight is followed, not framed) only looked at the crowd, so with the crowd empty a run away from a far captain kept the
camera on him and the player ran at the lens. A lone focus now counts as the crowd for the break-away. The banner moved
from 18% to 25% of the screen's height, below the captain's health bar (the tenth review: "drawn over the captain's
health bar"). camera-rig and camera-motion pass.

## Feel foundation, step 1 (2026-12-11): an animation core and a run with weight

Aleix, 2026-12-11: "a fixed walk animation, a fixed swing ... no weight, no responsiveness ... just a fictional arm
that moves"; the game needs deep core systems, AAA, built the way Arkham, Shadow of War and Red Dead build theirs. The
foundation plan (posted in the thread): an animation core, locomotion with weight, a combat controller, then the foes
on the same system. Step 1:

- **Animation core** (`src/ow/view/anim.ts`): a clip is many key poses on their own times, sampled along a
  Catmull-Rom curve (a move flows through its keys instead of stopping at each), with overlapping action: the chest,
  head, arms, forearms and hands sample a little behind the hips, so a swing whips out from the body to the blade.
  Every swing is now one clip of eight keys: guard, an anticipation (the weight sinks and the body turns away), the
  coil, the blow in a snap, carried on past the target, the follow-through, a settle, the guard.
- **Locomotion** (`Figures.locomotion`): walk and run cycles built from a contact and a passing key, mirrored for the
  other foot, blended by speed; the gait's phase moves with the ground covered (about 1.5 m a cycle at a walk, 2.8 m at
  a run) so the feet do not skate; the body leans into its acceleration and banks into turns; a hard stop sinks into
  the knees; standing, the weight drifts from foot to foot. In a fight the arms keep the guard over the gait.
- **Momentum** (sim, `tuning.player`): the run speeds up at 30 m/s² and brakes at 38 (0 to a full run in about 0.25 s),
  the body turns at 16 rad/s standing and 7.5 at a full run and moves the way it faces, a wide turn gives up a little
  speed, and a reversal at speed brakes to a plant and turns (a pivot). Every ow-bench check stays ok.

Strips (`tools/ow-motion`, a row per move, a column every few frames): `docs/open-world/frames/feel1/`. The old run's
phase came from the caller, so its strip stands still; in the game it cycled with one fixed stride at every speed.

## Feel foundation, step 2: the combat controller (2026-12-11)

- The hero's strike is now drawn from a library (`tuning.strike.moves`): forehand and backhand alternate up close, a
  thrust across a step, a leaping strike from afar, and every fourth hit a finisher (a heavy overhead, or a spin that
  sweeps every foe in reach when he is ringed). Each has its own timing, contact time and weight.
- Motion warping replaces most of the zip: the blow's wind-up carries him from where it began to reach of the target
  (eased so contact lands as the swing does); the zip only runs when the gap is longer than the lunge can cover.
- The combo quickens each blow (`ramp` 2.2% per hit, up to 45%), as freeflow does.
- A finisher staggers any small foe it lands on.
- The view plays each blow's own swing and timing (snapshot out[36] the pose, out[37] the contact time).
- Frames: docs/open-world/frames/feel2/strikes.png. Bench: all checks ok; captain 19 s (was 32), boss 61.8 s (was 72.4).
- Reactions read the blow's side: struck from the front a figure is thrown back, from behind it pitches forward.
- Look-at: the hero's head and chest lead toward his target (or the nearest foe after him); an alerted foe watches him.

## Feel foundation, step 3: feet on the ground (2026-12-11)

- The skeleton has ankles (footL, footR): the baked shin is split at the ankle when the figures load, so every body
  gets a foot on its own bone with no new art.
- The planted foot (the lower ankle) stays flat on the ground whatever the leg and the body's pitch do; a lifted foot
  points its toe as the leg swings through. Dodges, vaults and falls let the feet hang with the shin.
- Frames: docs/open-world/frames/feel2/feet.png (run and set-off, the trailing foot's toe pointing).

## Feel foundation, step 4: foes on the same footing (2026-12-11)

- Foes carry momentum on their feet (`foe.accel` 16/s): they ease into a run and out of it instead of snapping to speed;
  blows, lunges and knock-backs still move them at once.
- The heavy finisher floors a small foe for `foe.floored` 1.1 s (open to a ground blow); the other finishers stagger.
- Each blow of the library lands with its own weight on the page: sparks, recoil and hitstop scale from the forehand
  (1) through the thrust (1.1), leap (1.3) and spin (1.4) to the heavy (1.7).
- Bench: all checks ok; crowd 37.4 s, horde 94.6 s, captain 19.3 s.

## Feel pass: reactions that read the blow (2026-12-11)

- Fresh look at v7.361.0's fight frames: the swings and lunges read, but every foe reacted and died the same way (one
  recoil pose, one fall on the back), whatever hit it and from where. Shadow of War's reactions sell the blow.
- Each figure keeps its last blow's side and weight. A stagger is thrown back from the front, pitched forward from
  behind, twisted toward a side blow, and stumbles two steps to keep its feet. A fall goes the way the blow sent it: on
  the back from the front, face down from behind, spun by a side blow (further the heavier it was).
- tools/ow-motion `?set=react` shows them; frames docs/open-world/frames/feel2/reactions.png.
